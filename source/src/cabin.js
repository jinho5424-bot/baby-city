// Inside a real car (v2.35): wipers that sweep the windscreen when it rains, raindrops that land on the glass, sit,
// grow, run down it (or are blown up it at speed) and are cleared where a blade passes; a lit instrument cluster whose
// needles follow the speed and the engine; the centre screen with the clock and the radio; and seats and trim that look
// like stitched leather and soft plastic from the driver's seat.
// Everything is fitted once per model from its own geometry: the windscreen is the forward-facing glass in front of the
// driver, the cluster is where a line from the eye over the wheel hub meets the dashboard, the screen where a line to the
// middle of the dash does. Costs: one draw call for the wipers of each nearby car while it rains, two for the cluster and
// the screen, one for the drops on your own car; nothing at all in dry weather beyond your own car's dashboard.
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const V3 = THREE.Vector3;
const types = new Map(); // model name -> what was measured (or null: nothing usable)

// ---------------------------------------------------------------- measuring a model
function eyeOf(I) { const e = I.eye; return e && e[1] > .5 ? new V3(e[0], e[1], e[2] - .06) : I.steer ? new V3(I.steer[0], I.steer[1] + .3, I.steer[2] - .52) : null; }
function tris(geo, fn) {
	const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, a = new V3(), b = new V3(), c = new V3();
	for (let i = 0; i < n; i += 3) { const ia = I ? I.getX(i) : i, ib = I ? I.getX(i + 1) : i + 1, ic = I ? I.getX(i + 2) : i + 2; a.fromBufferAttribute(P, ia); b.fromBufferAttribute(P, ib); c.fromBufferAttribute(P, ic); fn(a, b, c); }
}
// least squares h = c0 + c1 u + c2 v + c3 u² + c4 uv + c5 v²: the curve of the glass across and up
function fitQuad(pts) {
	const A = Array.from({ length: 6 }, () => new Float64Array(7));
	for (const [u, v, h] of pts) { const r = [1, u, v, u * u, u * v, v * v]; for (let i = 0; i < 6; i++) { for (let j = 0; j < 6; j++) A[i][j] += r[i] * r[j]; A[i][6] += r[i] * h; } }
	for (let i = 0; i < 6; i++) A[i][i] += 1e-6;
	for (let i = 0; i < 6; i++) { let m = i; for (let k = i + 1; k < 6; k++) if (Math.abs(A[k][i]) > Math.abs(A[m][i])) m = k; [A[i], A[m]] = [A[m], A[i]]; for (let k = 0; k < 6; k++) if (k !== i) { const f = A[k][i] / A[i][i]; for (let j = i; j < 7; j++) A[k][j] -= f * A[i][j]; } }
	return A.map((r, i) => r[6] / r[i]);
}
function windscreen(glass, I) {
	const eye = eyeOf(I); if (!eye || !glass) return null;
	const st = I.steer ? I.steer[1] : eye.y - .3, n = new V3(), cen = new V3(); let T = [];
	tris(glass, (a, b, c) => {
		n.subVectors(b, a).cross(cen.subVectors(c, a)); const ar = n.length() / 2; if (ar < 1e-7) return;
		n.normalize(); cen.copy(a).add(b).add(c).divideScalar(3); if (n.dot(cen.clone().sub(eye)) < 0) n.negate(); // outwards
		if (n.z < .25 || n.y < .12 || Math.abs(n.x) > .6 || cen.z < eye.z + .15 || cen.z > eye.z + 1.9 || cen.y < st - .05) return;
		T.push({ p: [a.clone(), b.clone(), c.clone()], n: n.clone(), c: cen.clone(), ar });
	});
	// keep the one big pane: drop bits that lie off its plane (mirror glass, lamps), twice
	const N = new V3(), O = new V3(); let area = 0;
	for (let pass = 0; pass < 3; pass++) {
		N.set(0, 0, 0); O.set(0, 0, 0); area = 0;
		for (const t of T) { N.addScaledVector(t.n, t.ar); O.addScaledVector(t.c, t.ar); area += t.ar; }
		if (area < .4) return null; // no windscreen of its own (a pickup's cab, or none in the model)
		N.normalize(); O.divideScalar(area);
		if (pass < 2) T = T.filter(t => Math.abs(t.c.clone().sub(O).dot(N)) < (pass ? .07 : .15) && t.n.dot(N) > .8);
	}
	const sel = T.flatMap(t => t.p);
	const E1 = new V3(1, 0, 0).addScaledVector(N, -N.x).normalize(), E2 = new V3().crossVectors(N, E1); if (E2.y < 0) E2.negate();
	const uv = sel.map(p => { const d = p.clone().sub(O); return [d.dot(E1), d.dot(E2), d.dot(N)]; });
	const q = fitQuad(uv), r = { u0: Infinity, u1: -Infinity, v0: Infinity, v1: -Infinity };
	for (const [u, v] of uv) { r.u0 = Math.min(r.u0, u); r.u1 = Math.max(r.u1, u); r.v0 = Math.min(r.v0, v); r.v1 = Math.max(r.v1, v); }
	// the drops' sheet: the same triangles 3 mm out, with their place on the glass in metres
	const pos = new Float32Array(sel.length * 3), uvs = new Float32Array(sel.length * 2);
	sel.forEach((p, i) => { p.addScaledVector(N, .003).toArray(pos, i * 3); uvs[i * 2] = uv[i][0]; uvs[i * 2 + 1] = uv[i][1]; });
	const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sheet.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); sheet.computeBoundingSphere();
	// two blades, LHD tandem: both pivots on the left of their blade, parked along the bottom pointing right, sweeping up to the left
	const hw = (r.u1 - r.u0) / 2, uc = (r.u0 + r.u1) / 2, H = r.v1 - r.v0, L = Math.min(.7 * hw, .56 * H), L2 = Math.min(L * .82, .62 * hw);
	const blades = [
		{ pu: uc + .45 * hw, pv: r.v0 - .03, L, b: L, sweep: .6 * Math.PI },
		{ pu: uc - .05 * hw, pv: r.v0 - .03, L: L2, b: L2, sweep: .52 * Math.PI },
	];
	return { O, N, E1, E2, q, r, sheet, blades };
}
// first triangle of geo hit by the ray o + t d beyond tMin, with its normal turned to face back along the ray
function rayHit(geo, o, d, tMin) {
	const e1 = new V3(), e2 = new V3(), h = new V3(), s = new V3(), q = new V3(); let best = Infinity; const bn = new V3();
	tris(geo, (a, b, c) => {
		e1.subVectors(b, a); e2.subVectors(c, a); h.crossVectors(d, e2); const det = e1.dot(h); if (Math.abs(det) < 1e-9) return;
		const f = 1 / det; s.subVectors(o, a); const u = f * s.dot(h); if (u < 0 || u > 1) return; q.crossVectors(s, e1); const v = f * d.dot(q); if (v < 0 || u + v > 1) return;
		const t = f * e2.dot(q); if (t > tMin && t < best) { best = t; bn.crossVectors(e1, e2).normalize(); }
	});
	if (best === Infinity) return null;
	if (bn.dot(d) > 0) bn.negate();
	return { p: o.clone().addScaledVector(d, best), n: bn, t: best };
}
// a flat face of the dash seen from the eye: the cluster (over the hub) or the centre screen
function dashSpot(trim, I, target, minBeyond) {
	const eye = eyeOf(I); if (!eye || !trim) return null;
	for (const dy of target.dys) {
		const aim = new V3(target.x, target.y + dy, target.z), d = aim.clone().sub(eye), L = d.length(); d.normalize();
		const h = rayHit(trim, eye, d, L + minBeyond); if (!h || h.t > L + .5) continue;
		if (h.n.dot(d) > -.55) continue; // a top surface, not a face turned to the driver
		return { p: h.p.addScaledVector(h.n, .004), eye, n: h.n };
	}
	return null;
}
function measure(name, G, I) {
	if (types.has(name)) return types.get(name);
	let m = null;
	try {
		const ws = windscreen(G['body.glass'], I), trim = G['body.trim'];
		const cl = I.steer ? dashSpot(trim, I, { x: I.steer[0], y: I.steer[1], z: I.steer[2], dys: [.12, .09, .15, .06] }, -.01) : null;
		const sc = I.screen ? { p: new THREE.Vector3(...I.screen), eye: new THREE.Vector3(I.screen[0] * .4 + I.eye[0] * .15, I.screen[1] + .04, I.screen[2] - 1) } : I.steer ? dashSpot(trim, I, { x: I.steer[0] * .02, y: I.steer[1] - .02, z: I.steer[2] + .05, dys: [0, .05, -.05, .1] }, .05) : null;
		if (sc?.n) sc.eye = sc.p.clone().add(sc.n).lerp(sc.eye, .12); // the screen lies in the face of the dashboard, turned a little to the driver
		const eye = eyeOf(I), F = I.fit;
		const cab = eye && F ? { b0: new V3(-(F.side || .8) + .06, (F.sill || .25) + .08, eye.z - 1.45), b1: new V3((F.side || .8) - .06, (F.roof || 1.5) - .03, (I.steer?.[2] ?? eye.z + .6) + .5), seat: new V3(Math.abs(eye.x), eye.y - .78, eye.z - .2) } : null;
		m = ws || cl || cab ? { ws, cl, sc, cab } : null;
	} catch (e) { console.warn('cabin', name, e); }
	types.set(name, m); return m;
}

// ---------------------------------------------------------------- the wipers of one car: arm and blade, bent to the glass
const SEG = 8, RING = 4;
let wiperMat = null;
function wiperGeo() {
	const per = (SEG + 1 + 3) * RING, n = per * 2, idx = [];
	const chain = (s, k) => { for (let i = 0; i < k - 1; i++) for (let j = 0; j < RING; j++) { const a = s + i * RING + j, b = s + i * RING + (j + 1) % RING, c = a + RING, d = b + RING; idx.push(a, c, b, b, c, d); } };
	for (let w = 0; w < 2; w++) { chain(w * per, SEG + 1); chain(w * per + (SEG + 1) * RING, 3); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
	g.boundingSphere = new THREE.Sphere(new V3(), 4); return g;
}
const _p = new V3(), _t = new V3(), _w = new V3(), _a = new V3(), _b = new V3();
// point on the glass at (u, v), lifted off it by h
function onGlass(ws, u, v, h, out) { const q = ws.q, d = q[0] + q[1] * u + q[2] * v + q[3] * u * u + q[4] * u * v + q[5] * v * v; return out.copy(ws.O).addScaledVector(ws.E1, u).addScaledVector(ws.E2, v).addScaledVector(ws.N, d + h); }
function setChain(P, at, pts, wid, hi) {
	for (let i = 0; i < pts.length; i++) {
		_t.subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize();
		_w.crossVectors(_t, _a).normalize(); // across, in the glass
		const c = pts[i];
		[[-1, 0], [1, 0], [1, 1], [-1, 1]].forEach(([s, up], j) => { _b.copy(c).addScaledVector(_w, s * wid / 2).addScaledVector(_a, up * hi); P.setXYZ(at + i * RING + j, _b.x, _b.y, _b.z); });
	}
}
const bladePts = Array.from({ length: SEG + 1 }, () => new V3()), armPts = [new V3(), new V3(), new V3()];
function poseWipers(geo, ws, ang) {
	const P = geo.attributes.position, per = (SEG + 1 + 3) * RING; _a.copy(ws.N);
	ws.blades.forEach((B, w) => {
		const th = ang[w], cs = Math.cos(th), sn = Math.sin(th);
		for (let i = 0; i <= SEG; i++) { const r = B.L - B.b / 2 + B.b * i / SEG; onGlass(ws, B.pu + r * cs, B.pv + r * sn, .002, bladePts[i]); }
		onGlass(ws, B.pu, B.pv, .035, armPts[0]); onGlass(ws, B.pu + B.L * .55 * cs, B.pv + B.L * .55 * sn, .032, armPts[1]); onGlass(ws, B.pu + B.L * cs, B.pv + B.L * sn, .022, armPts[2]);
		setChain(P, w * per, bladePts, .016, .014); setChain(P, w * per + (SEG + 1) * RING, armPts, .013, .009);
	});
	P.needsUpdate = true; geo.computeVertexNormals();
}
// blade angle over one wipe: parked at π, up to π - sweep and back, eased at both ends like the real linkage
const PARK = Math.PI - .045;
const bladeAng = (B, s) => PARK - B.sweep * (1 - Math.cos(s * Math.PI * 2)) / 2;

// ---------------------------------------------------------------- raindrops on your own windscreen
const DROP_VS = /* glsl */`
varying vec2 vUV; varying vec3 vView;
void main() { vUV = uv; vec4 mv = modelViewMatrix * vec4(position, 1.); vView = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const DROP_FS = /* glsl */`
uniform float uT, uRain, uSpd, uNight, uWet; uniform vec3 uSky, uGnd, uLit; uniform sampler2D uWipe; uniform vec4 uRect;
varying vec2 vUV; varying vec3 vView;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 h2(vec2 p) { return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
float wiped(vec2 uv) { float a = texture2D(uWipe, (uv - uRect.xy) * uRect.zw).r; return a > .995 ? 1e4 : a * 10.2; } // seconds since a blade last passed
// small drops: land, sit, and at speed are pushed up the glass and stretched until they leave their spot
vec3 small(vec2 uv, float cell, float dens, float r0, float r1, float life) {
	vec2 g = uv / cell, id = floor(g), f = fract(g) - .5, r = h2(id);
	if (h1(id + 7.1) > dens) return vec3(0.);
	float P = life * (.6 + r.x * .9), age = mod(uT + r.y * P, P);
	if (age > wiped((id + .5) * cell)) return vec3(0.);
	vec2 c = (r - .5) * .45; float blow = max(0., uSpd - 9.) * .0018 * age / cell; c.y += blow;
	float rad = mix(r0, r1, h1(id + 3.3)) / cell * smoothstep(0., .12, age) * (1. - smoothstep(P * .85, P, age) * step(uRain, .01));
	vec2 q = (f - c) / max(rad, 1e-4); q.y /= 1. + min(2.5, blow * 5.);
	float d = dot(q, q); return d < 1. ? vec3(q, 1.) : vec3(0.);
}
// big drops: grow, then run down the glass (or up it at speed), leaving a wet trail
vec4 runners(vec2 uv, float cell, float dens) {
	vec2 g = uv / cell, id0 = floor(g); vec4 best = vec4(0.);
	float k = .012 * (1. - pow(uSpd / 17., 2.)); // metres per second², down the glass; negative: the wind wins
	for (int j = -3; j <= 3; j++) {
		vec2 id = id0 + vec2(0., float(j)), r = h2(id + 19.7);
		if (h1(id + 2.9) > dens) continue;
		float P = 5. + r.x * 7., age = mod(uT + r.y * P, P), wait = 1.2 + r.y * 2.5;
		if (age > wiped((id + .5) * cell)) continue;
		float run = max(0., age - wait), s = sign(k) * min(.6, abs(k) * run * run * 8.);
		vec2 c = (id + vec2(.5 + (r.x - .5) * .5, .5)) * cell; c.x += sin(run * 3. + r.y * 6.) * .002 * min(1., run); c.y -= s;
		float rad = mix(.0022, .0042, h1(id + 5.1)) * smoothstep(0., 1., age);
		vec2 q = (uv - c) / rad; q.y *= 1. + min(.6, abs(s) * 4.);
		float d = dot(q, q);
		if (d < 1.) return vec4(q, 1., 0.);
		// the trail: a thin wet line from where it started to where it is now
		float y0 = (id.y + .5) * cell, lo = min(y0, c.y), hi = max(y0, c.y);
		if (run > 0. && uv.y > lo && uv.y < hi && abs(uv.x - c.x) < rad * .3) best.w = max(best.w, .5 * exp(-run * .15));
	}
	return best;
}
void main() {
	float R = uRain;
	vec4 big = runners(vUV, .03, .16 + .22 * R);
	vec3 a = small(vUV, .011, .2 + .35 * R, .0007, .0019, 2.6 / (.4 + R));
	vec3 b = small(vUV + 7.3, .0065, .15 + .3 * R, .0004, .0009, 1.8 / (.4 + R));
	vec3 d = big.z > 0. ? vec3(big.xy, 1.) : a.z > 0. ? a : b;
	float film = uWet * .05 + big.w * .25; // the glass itself is wet; a trail is wetter
	if (d.z == 0. && film < .01) discard;
	vec3 col = mix(uSky, uGnd, .5); float alpha = film;
	if (d.z > 0.) {
		vec2 q = d.xy; float l = length(q);
		vec3 env = mix(uGnd, uSky, smoothstep(-.7, .7, -q.y)); // a lens: the sky shows in the bottom of the drop, the street in its top
		env += uLit * pow(max(0., 1. - length(q - vec2(-.32, .42)) * 2.4), 4.) * (1.2 + uNight * 2.); // a glint of the brightest light
		env += uLit * uNight * smoothstep(.75, 1., l) * .35 * h1(floor(vUV * 140.)); // city lights caught in the rim at night
		env += uNight * uLit * (.16 + .55 * smoothstep(.2, 1., -q.y)) * mix(vec3(1., .78, .55), vec3(.6, .8, 1.), h1(floor(vUV * 60.))); // lamps and signs, upside down in each drop
		float edge = smoothstep(.5, 1., l);
		col = mix(env, uGnd * .55, edge * .55); alpha = mix(.5, .85, edge);
	}
	gl_FragColor = vec4(col, alpha);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;

// ---------------------------------------------------------------- the cluster and the centre screen
const CL_W = .24, CL_H = .09, SC_W = .19, SC_H = .107;
function clusterFace(gear, fuel) {
	const c = document.createElement('canvas'); c.width = 1024; c.height = 384;
	const draw = (gear, fuel) => {
		const x = c.getContext('2d'); x.clearRect(0, 0, 1024, 384);
		const g = x.createLinearGradient(0, 0, 0, 384); g.addColorStop(0, '#0d0f12'); g.addColorStop(1, '#050607'); x.fillStyle = g; x.fillRect(0, 0, 1024, 384);
		const dial = (cx, max, step, red, unit, label) => {
			const R = 168; x.save(); x.translate(cx, 192);
			x.strokeStyle = '#2a2f36'; x.lineWidth = 6; x.beginPath(); x.arc(0, 0, R, 0, Math.PI * 2); x.stroke();
			for (let v = 0; v <= max + 1e-6; v += step / 2) {
				const a = Math.PI * .75 + v / max * Math.PI * 1.5, major = Math.abs(v / step - Math.round(v / step)) < 1e-6, rr = R - 8;
				x.strokeStyle = red != null && v >= red ? '#ff3b2f' : '#e8edf2'; x.lineWidth = major ? 5 : 2.5;
				x.beginPath(); x.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); x.lineTo(Math.cos(a) * (rr - (major ? 26 : 14)), Math.sin(a) * (rr - (major ? 26 : 14))); x.stroke();
				if (major) { x.fillStyle = x.strokeStyle; x.font = '600 30px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(Math.round(v / (unit === 'rpm' ? 1000 : 1))), Math.cos(a) * (rr - 54), Math.sin(a) * (rr - 54)); }
			}
			x.fillStyle = '#8f9aa6'; x.font = '500 22px system-ui, sans-serif'; x.textAlign = 'center'; x.fillText(label, 0, 82);
			x.restore();
		};
		dial(200, 260, 20, null, 'kmh', 'km/h'); dial(824, 8000, 1000, 6500, 'rpm', 'x1000 r/min');
		// middle: gear, fuel
		x.fillStyle = '#e8edf2'; x.font = '700 96px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(gear, 512, 168);
		x.strokeStyle = '#2a2f36'; x.lineWidth = 14; x.beginPath(); x.moveTo(432, 292); x.lineTo(592, 292); x.stroke();
		x.strokeStyle = fuel < .15 ? '#ff9f1a' : '#5fd0ff'; x.beginPath(); x.moveTo(432, 292); x.lineTo(432 + 160 * clamp(fuel, 0, 1), 292); x.stroke();
		x.fillStyle = '#8f9aa6'; x.font = '500 22px system-ui, sans-serif'; x.fillText('⛽', 404, 292);
	};
	draw(gear, fuel);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return { t, draw: (g, f) => { draw(g, f); t.needsUpdate = true; } };
}
const CL_FS = /* glsl */`
uniform sampler2D uFace; uniform float uSpd, uRpm, uGlow; varying vec2 vUv;
float needle(vec2 p, float a, float len) { vec2 d = vec2(cos(a), sin(a)); float t = clamp(dot(p, d), -.02, len); return smoothstep(.0045, .0015, length(p - d * t)); }
void main() {
	vec4 face = texture2D(uFace, vUv); vec2 m = (vUv - .5) * vec2(${CL_W.toFixed(3)}, ${CL_H.toFixed(3)}); // metres on the panel
	float R = ${(CL_H * .44).toFixed(4)};
	vec2 pl = m - vec2(${(-CL_W * .3047).toFixed(4)}, 0.), pr = m - vec2(${(CL_W * .3047).toFixed(4)}, 0.);
	// canvas angles run clockwise from +x with y down; here y is up
	float aL = -(3.14159 * .75 + uSpd * 3.14159 * 1.5), aR = -(3.14159 * .75 + uRpm * 3.14159 * 1.5);
	float n = max(needle(pl, aL, R * .92), needle(pr, aR, R * .92)), hub = max(smoothstep(.006, .004, length(pl)), smoothstep(.006, .004, length(pr)));
	vec3 col = face.rgb * uGlow + vec3(1., .28, .12) * n * (.6 + uGlow) + vec3(.2) * hub;
	gl_FragColor = vec4(col, 1.);
	#include <tonemapping_fragment>
	#include <colorspace_fragment>
}`;
function screenFace() {
	const c = document.createElement('canvas'); c.width = 512; c.height = 288;
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
	const draw = (clock, station, kmh) => {
		const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 512, 288); g.addColorStop(0, '#0e2338'); g.addColorStop(1, '#081420'); x.fillStyle = g; x.fillRect(0, 0, 512, 288);
		// a map: streets in a grid, the car in the middle
		x.strokeStyle = 'rgba(120,170,220,.25)'; x.lineWidth = 6; for (let i = -1; i < 6; i++) { x.beginPath(); x.moveTo(250 + i * 70 - 120, 60); x.lineTo(250 + i * 70 - 20, 288); x.stroke(); }
		for (let j = 0; j < 4; j++) { x.beginPath(); x.moveTo(230, 90 + j * 60); x.lineTo(512, 70 + j * 60); x.stroke(); }
		x.fillStyle = '#4fc3ff'; x.beginPath(); x.moveTo(372, 170); x.lineTo(386, 204); x.lineTo(372, 196); x.lineTo(358, 204); x.fill();
		x.fillStyle = 'rgba(0,0,0,.35)'; x.fillRect(0, 0, 230, 288);
		x.fillStyle = '#e8f1fa'; x.font = '600 52px system-ui, sans-serif'; x.textBaseline = 'top'; x.fillText(clock, 20, 22);
		x.fillStyle = '#9fb6cc'; x.font = '500 22px system-ui, sans-serif'; x.fillText('♪ 라디오', 20, 104);
		x.fillStyle = '#e8f1fa'; x.font = '600 24px system-ui, sans-serif'; x.fillText(station || '꺼짐', 20, 134, 200);
		x.fillStyle = '#9fb6cc'; x.font = '500 22px system-ui, sans-serif'; x.fillText(kmh + ' km/h', 20, 236);
		t.needsUpdate = true;
	};
	return { t, draw };
}

// ---------------------------------------------------------------- leather, stitching and soft plastic: your own car's trim
// The trim material is shared by every car. Your car gets its own copy that knows where the cabin is, and inside it adds
// a fine grain to every surface and, on the seats, fluted panels with tucked seams and a row of stitches either side.
const CAB_GLSL = /* glsl */`
uniform vec3 uCab0, uCab1, uSeat; varying vec3 vCab;
float cvh(float n) { return fract(sin(n) * 43758.5453); }
float cvn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
	float n = dot(i, vec3(1., 57., 113.));
	return mix(mix(mix(cvh(n), cvh(n + 1.), f.x), mix(cvh(n + 57.), cvh(n + 58.), f.x), f.y), mix(mix(cvh(n + 113.), cvh(n + 114.), f.x), mix(cvh(n + 170.), cvh(n + 171.), f.x), f.y), f.z);
}`;
function cabinMat(base, m) {
	const mat = base.clone(); mat.name = 'car cabin trim';
	const U = { uCab0: { value: m.cab.b0 }, uCab1: { value: m.cab.b1 }, uSeat: { value: m.cab.seat } };
	mat.onBeforeCompile = s => {
		Object.assign(s.uniforms, U);
		s.vertexShader = 'varying vec3 vCab;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCab = position;');
		s.fragmentShader = CAB_GLSL + "\n" + s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
		if (all(greaterThan(vCab, uCab0)) && all(lessThan(vCab, uCab1))) {
			float fw = length(fwidth(vCab)), H = (cvn(vCab * 700.) * .00012 + cvn(vCab * 210.) * .00022) * (1. - smoothstep(.0006, .002, fw));
			vec3 sp = vCab - vec3(sign(vCab.x) * uSeat.x, 0., uSeat.z);
			bool seat = abs(sp.x) < .25 && sp.z > -.85 && sp.z < .42 && vCab.y > uSeat.y - .22 && vCab.y < uSeat.y + .9;
			float rough = .8;
			if (seat) {
				float cx = abs(sp.x), ch = fract(cx / .058), toSeam = min(ch, 1. - ch) * .058;
				bool panel = cx < .175;
				if (panel) {
					H += smoothstep(0., .02, toSeam) * .004; // each flute rounds up between two tucked seams
					float st = step(abs(toSeam - .0065), .0011) * step(.42, fract((vCab.y + vCab.z) / .0072)); // stitches either side of a seam
					diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.9 + .03, st * (1. - smoothstep(.001, .003, fw)));
					H += st * .0004;
					if (cx < .058) H -= step(length(fract(vCab.zy / .009) - .5), .16) * .00035; // perforated middle flute
				}
				rough = .52; // worn leather keeps a soft sheen
			}
			roughnessFactor = mix(roughnessFactor, rough, .8);
			vec3 dpx = dFdx(-vViewPosition), dpy = dFdy(-vViewPosition), r1 = cross(dpy, normal), r2 = cross(normal, dpx);
			float det = dot(dpx, r1); vec3 grad = sign(det) * (dFdx(H) * r1 + dFdy(H) * r2);
			normal = normalize(abs(det) * normal - grad);
		}`);
	};
	mat.customProgramCacheKey = () => 'car-cabin';
	return mat;
}

// ---------------------------------------------------------------- the whole thing
export function createCabin(opt) {
	let own = null, ownMat = null, ownTrim = null; // the car you sit in and its trim's own material
	const sky = new THREE.Color(), gnd = new THREE.Color(), lit = new THREE.Color();
	// your windscreen
	const WT = { w: 64, h: 32 }, wipeData = new Uint8Array(WT.w * WT.h).fill(255), wipeTex = new THREE.DataTexture(wipeData, WT.w, WT.h, THREE.RedFormat);
	wipeTex.magFilter = wipeTex.minFilter = THREE.LinearFilter; wipeTex.needsUpdate = true;
	const DU = { uT: { value: 0 }, uRain: { value: 0 }, uSpd: { value: 0 }, uNight: { value: 0 }, uWet: { value: 0 }, uSky: { value: sky }, uGnd: { value: gnd }, uLit: { value: lit }, uWipe: { value: wipeTex }, uRect: { value: new THREE.Vector4() } };
	const dropMat = new THREE.ShaderMaterial({ uniforms: DU, vertexShader: DROP_VS, fragmentShader: DROP_FS, transparent: true, depthWrite: false, side: THREE.DoubleSide });
	dropMat.name = 'windscreen rain'; dropMat.userData.noMatFx = true;
	let drops = null, wipeAge = 0, polar = null;
	// cluster and screen
	let face = null, scr = null, clMesh = null, scMesh = null, clMat = null, scMat = null, lastGear = '', lastFuel = -1, scKey = '';

	// realcars.js leaves the model's geometry and its index entry on the car (cabG, cabI) when the real model goes on
	function fit(u) {
		const m = measure(u.V.real, u.cabG, u.cabI); u.cabG = null;
		u.cab = m ? { m, ang: [PARK, PARK], ph: 0, wipers: null } : false;
	}
	function wipers(u) {
		if (u.cab.wipers || !u.cab.m.ws) return u.cab.wipers;
		if (!wiperMat) { wiperMat = new THREE.MeshStandardMaterial({ color: 0x0d0e10, roughness: .42, metalness: .35 }); wiperMat.name = 'wiper'; }
		const o = new THREE.Mesh(wiperGeo(), wiperMat); o.castShadow = false; o.frustumCulled = false; o.visible = false; o.name = 'wipers'; o.userData.noDent = true;
		u.real.add(o); u.cab.wipers = o; poseWipers(o.geometry, u.cab.m.ws, u.cab.ang); return o;
	}
	// how a car's blades move: intermittent in light rain, steady in heavy rain; back to rest when it stops
	function runWipers(u, dt, rain, on, car) { // car: your own, with a wiper switch and a washer (carfeat.js): car.wipe undefined = automatic, 0 off, 1 slow, 2 fast
		const C = u.cab, ws = C.m.ws; if (!ws) return false;
		const W = car?.wipe, wash = car?.washT > 0, want = wash || (W === undefined ? on && rain > 0 : W > 0), fast = wash || (W === undefined ? rain > 1 : W > 1), per = fast ? (W > 1 ? .85 : 1.05) : 1.25, pause = fast ? 0 : W === 1 ? .7 : 1.6;
		if (C.ph === 0 && !want) return false; // parked
		C.ph += dt / per;
		if (C.ph >= 1) { C.ph = want ? -pause / per : 0; } // finished a wipe: wait, or stop at rest
		const s = Math.max(0, C.ph), a0 = C.ang[0], a1 = C.ang[1];
		C.prev = C.prev || [a0, a1]; C.prev[0] = a0; C.prev[1] = a1;
		C.ang[0] = bladeAng(ws.blades[0], s); C.ang[1] = bladeAng(ws.blades[1], s);
		return true;
	}
	function ownSheet(m) {
		const ws = m.ws; polar = [];
		const { u0, u1, v0, v1 } = ws.r;
		for (let j = 0; j < WT.h; j++) for (let i = 0; i < WT.w; i++) {
			const u = u0 + (i + .5) / WT.w * (u1 - u0), v = v0 + (j + .5) / WT.h * (v1 - v0);
			polar.push(ws.blades.map(B => [Math.hypot(u - B.pu, v - B.pv), Math.atan2(v - B.pv, u - B.pu)]));
		}
		DU.uRect.value.set(u0, v0, 1 / (u1 - u0), 1 / (v1 - v0));
		wipeData.fill(255); wipeTex.needsUpdate = true;
	}
	// the texels a blade passed over since the last frame count from zero again
	function sweep(C, dt) {
		const ws = C.m.ws, inc = Math.max(1, Math.round(dt * 25));
		for (let k = 0; k < polar.length; k++) {
			let hit = false;
			for (let w = 0; w < 2 && !hit; w++) {
				const B = ws.blades[w], [r, a] = polar[k][w]; if (r < B.L - B.b / 2 - .01 || r > B.L + B.b / 2 + .01) continue;
				const lo = Math.min(C.prev[w], C.ang[w]) - .015, hi = Math.max(C.prev[w], C.ang[w]) + .015; if (a >= lo && a <= hi) hit = true;
			}
			wipeData[k] = hit ? 0 : Math.min(254, wipeData[k] + inc); // 254: wiped once, long ago; 255: never
		}
		wipeTex.needsUpdate = true;
	}
	function setOwn(car) {
		const g = car?.obj, u = g?.userData;
		if (own && own !== g) { const ou = own.userData; if (ownTrim && ou.parts?.trim) ou.parts.trim.material = ownTrim; drops?.removeFromParent(); clMesh?.removeFromParent(); scMesh?.removeFromParent(); ownMat?.dispose(); ownMat = ownTrim = null; }
		own = u?.cab && u.real ? g : null; if (!own) return;
		const m = u.cab.m;
		if (m.cab && u.parts?.trim) { ownTrim = u.parts.trim.material; ownMat = cabinMat(ownTrim, m); u.parts.trim.material = ownMat; }
		if (m.ws) { if (!drops) { drops = new THREE.Mesh(m.ws.sheet, dropMat); drops.renderOrder = 3; drops.name = 'windscreen rain'; drops.userData.skip = drops.userData.noDent = true; /* not for the path tracer or the dents */ } drops.geometry = m.ws.sheet; u.real.add(drops); ownSheet(m); }
		if (m.cl) {
			if (!face) { face = clusterFace('P', 1); clMat = new THREE.ShaderMaterial({ uniforms: { uFace: { value: face.t }, uSpd: { value: 0 }, uRpm: { value: 0 }, uGlow: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: CL_FS }); clMat.name = 'cluster'; clMat.userData.noMatFx = true; clMesh = new THREE.Mesh(new THREE.PlaneGeometry(CL_W, CL_H), clMat); clMesh.name = 'cluster'; clMesh.userData.skip = clMesh.userData.noDent = true; }
			clMesh.position.copy(m.cl.p); clMesh.lookAt(m.cl.eye); u.real.add(clMesh); clMesh.updateMatrix();
		}
		if (m.sc) {
			if (!scr) { scr = screenFace(); scMat = new THREE.MeshBasicMaterial({ map: scr.t, toneMapped: true }); scMat.name = 'car screen'; scMat.userData.noMatFx = true; scMesh = new THREE.Mesh(new THREE.PlaneGeometry(SC_W, SC_H), scMat); scMesh.name = 'car screen'; scMesh.userData.noDent = true; }
			scMesh.position.copy(m.sc.p); scMesh.lookAt(m.sc.eye); u.real.add(scMesh); scKey = '';
		}
	}

	// c: { cars, player, camera, rain (0, 1, 2), night, fog (THREE.Color), time, rpm, gear, station, clock, fuel (0..1) }
	function update(dt, c) {
		const pc = c.player?.car, g = pc?.obj;
		if (g?.userData.real && g.userData.cab == null && g.userData.cabG) fit(g.userData);
		if ((g && g.userData.cab && g.userData.real ? g : null) !== own) setOwn(pc);
		const rain = c.rain || 0, isMobile = opt.isMobile, maxN = isMobile ? 4 : 8; let n = 0;
		// wipers of the cars round you
		for (const car of c.cars) {
			const g = car.obj, u = g?.userData; if (!u?.real) continue;
			if (u.cab == null && u.cabG) fit(u);
			if (!u.cab) continue;
			const mine = g === own, d = mine ? 0 : u.camD ?? 999, near = mine || (d < (isMobile ? 22 : 35) && !u.isFar && n < maxN);
			if (!near && !u.cab.wipers?.visible && u.cab.ph === 0) continue;
			const on = mine || !!(car.driver && !car.wrecked);
			const moving = near && runWipers(u, dt, rain, on, mine ? pc : null);
			const bare = u.V.real === 'citySuv'; // the one model without wipers of its own: these lie on the glass in dry weather too
			const o = near && (moving || u.cab.ph !== 0 || bare) ? wipers(u) : u.cab.wipers;
			if (o) { o.visible = near && (moving || rain > 0 || bare); if (o.visible) { n++; if (moving) poseWipers(o.geometry, u.cab.m.ws, u.cab.ang); } }
			if (mine && moving && polar) sweep(u.cab, dt);
			else if (mine && polar && (wipeAge += dt) > .2) { const inc = Math.round(wipeAge * 25); wipeAge = 0; for (let k = 0; k < wipeData.length; k++) if (wipeData[k] < 254) wipeData[k] = Math.min(254, wipeData[k] + inc); wipeTex.needsUpdate = true; }
		}
		if (!own) return;
		const u = own.userData, kmh = Math.abs(pc.vf || 0) * 3.6;
		// drops
		if (drops) {
			DU.uT.value = c.time; const wash = pc.washT > 1.6; DU.uRain.value += ((wash ? 1.4 : rain ? (rain > 1 ? 1.6 : 1) : 0) - DU.uRain.value) * Math.min(1, dt * (wash ? 5 : .5)); DU.uSpd.value = Math.abs(pc.vf || 0); DU.uNight.value = c.night;
			DU.uWet.value += ((rain || wash ? 1 : 0) - DU.uWet.value) * Math.min(1, dt * (wash ? 4 : rain ? .8 : pc.washT !== undefined ? .25 : .03)); // dries slowly
			sky.copy(c.fog).multiplyScalar(1.15); gnd.copy(c.fog).multiplyScalar(.32); lit.setRGB(1, .82, .55).multiplyScalar(.35 + c.night * .9);
			const out = pc.wear?.out; drops.visible = (DU.uRain.value > .01 || DU.uWet.value > .02) && !(out?.has('front') || out?.has('all')); // a smashed windscreen holds no drops
		}
		// cluster: needles, backlight; gear and fuel redrawn when they change
		if (clMesh) {
			const U = clMat.uniforms, on = !pc.wrecked && !(pc.fuel <= 0);
			U.uSpd.value += (clamp(kmh / 260, 0, 1) - U.uSpd.value) * Math.min(1, dt * 6); U.uRpm.value += ((on ? clamp(c.rpm / 8000, 0, 1) : 0) - U.uRpm.value) * Math.min(1, dt * 8);
			U.uGlow.value = on ? .55 + c.night * .65 : .08;
			const gear = !on ? '' : pc.gearN != null ? (pc.gearN < 0 ? 'R' : pc.gearN === 0 && Math.abs(pc.vf) < .3 ? 'N' : String(pc.gearN + 1)) : pc.vf < -.3 ? 'R' : Math.abs(pc.vf) < .3 && !pc.throttle ? 'P' : 'D' + (c.gear + 1), fuel = Math.round((c.fuel ?? 1) * 40) / 40;
			if (gear !== lastGear || fuel !== lastFuel) { lastGear = gear; lastFuel = fuel; face.draw(gear, fuel); }
		}
		if (scMesh) {
			const key = c.clock + '|' + (c.station || '') + '|' + Math.round(kmh / 5) * 5;
			if (key !== scKey) { scKey = key; scr.draw(c.clock, c.station, Math.round(kmh / 5) * 5); }
			scMat.color.setScalar(.6 + c.night * .5);
		}
	}
	return { update, debug: () => ({ wipe: wipeData, ws: own?.userData.cab.m.ws, ang: own?.userData.cab.ang }), info: () => ({ own: !!own, types: [...types].map(([k, v]) => k + ':' + (v ? [v.ws ? 'ws' : '', v.cl ? 'cl' : '', v.sc ? 'sc' : '', v.cab ? 'cab' : ''].filter(Boolean).join('+') : '-')) }) };
}
export const measured = types;
export { measure };
