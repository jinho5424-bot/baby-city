// 아스트라페 (beta): the suit itself. Black titanium plates over a dark undersuit, violet lightning in every gap, a bolt-shaped slit
// across the chest (the core), a smooth helmet with one bent line of light, and four blade thrusters on the back.
//  - The undersuit is the body's own surface, repainted by looks.js. The plates are cut from the same body: a radial measure of the
//    torso and of every limb gives a smooth hull, and each plate is an angular patch of that hull, lifted and bevelled. So it fits everybody.
//  - Nano: every point has a distance from the spine (nano()). A front runs over the body, ahead of it thin branches like lightning,
//    behind it the metal closes grain by grain. Taking it off runs the front back. Damage opens holes that close the same way.
// One skinned mesh holds all plates and the helmet, so the whole suit is a handful of draw calls.
import * as THREE from 'three';
import { restOf, headSize, bones } from './custom.js';
import { wearOnBack } from './armor.js';
import { YEL_GLSL, NANO_GLSL, nanoD } from './nanoglsl.js';

export const NAME = '아스트라페', CORE = '볼트 코어', GRAIN = '뇌전 입자', ID = 'astrape'; // every text of the game takes the names from here
export const FULL = 1.62; // the front has passed the last fingertip and toe
const V3 = THREE.Vector3, M4 = THREE.Matrix4, PI = Math.PI;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const VIOLET = new THREE.Color(.42, .13, 1);

// ================================================================ the metal
const METAL = (U, solid) => s => {
	Object.assign(s.uniforms, U);
	s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
		uniform vec4 uNano; attribute vec4 aS; varying vec4 vS; varying vec3 vP;`)
		.replace('#include <begin_vertex>', `#include <begin_vertex>
		vS = aS; vP = position; ${solid ? '' : 'float up_ = smoothstep(.02, .2, uNano.x - aS.x); transformed -= objectNormal * .02 * (1. - up_);'}`);
	s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
		varying vec4 vS; varying vec3 vP; uniform vec2 uSlit[6], uVis[6]; uniform vec3 uHeadC, uVio; uniform float uThr, uKil, uTier;
		${YEL_GLSL}
		${NANO_GLSL}
		float segD(vec2 p, vec2 a, vec2 b) { vec2 q = p - a, e = b - a; return length(q - e * clamp(dot(q, e) / dot(e, e), 0., 1.)); }
		float polyD(vec2 p, vec2 v[6]) { float d = dot(p - v[0], p - v[0]), s = 1.; for (int i = 0, j = 5; i < 6; j = i, i++) { vec2 e = v[j] - v[i], w = p - v[i], b = w - e * clamp(dot(w, e) / dot(e, e), 0., 1.); d = min(d, dot(b, b)); bvec3 c = bvec3(p.y >= v[i].y, p.y < v[j].y, e.x * w.y > e.y * w.x); if (all(c) || all(not(c))) s = -s; } return s * sqrt(d); } // < 0 inside
		float nS, nEdge, nLight = 0., nDark = 0., nYel = 0.; vec3 nEm = vec3(0.);`)
		.replace('#include <color_fragment>', `#include <color_fragment>
		nS = nCover(vP, vS.x, uNano.x); if (nS < 0.) discard;
		float near_ = 1. - smoothstep(3., 9., vViewPosition.z), pid = vS.z, kind = vS.w;
		// ---- black titanium: each plate its own shade, brushed along one direction, scratched, worn bright on the bevels
		vec3 q_ = vP * mat3(.8, .6, 0., -.6, .8, 0., 0., 0., 1.);
		float br = nN(vec3(q_.x * 26., q_.y * 620., q_.z * 26.)) * near_ + .5 * (1. - near_), cl = nN(vP * 7. + pid * 9.), sc = smoothstep(.9, .97, nN(vec3(q_.x * 9. + pid, q_.y * 900., q_.z * 9.))) * step(.52, cl) * near_;
		sc = max(sc, smoothstep(.93, .98, nN(vec3(vP.x * 640., vP.y * 14., vP.z * 14. + pid * 3.))) * step(cl, .45) * near_);
		float bev = smoothstep(.02, .3, vS.y) * (1. - smoothstep(1., 1.12, vS.y)), wear = bev * (.35 + .65 * smoothstep(.35, .7, nN(vP * 60.)));
		vec3 base = mix(vec3(.042, .041, .050), vec3(.17, .168, .19), step(.6, fract(pid * 7.31))) * (.8 + .4 * cl) * (.88 + .24 * br);
		base = mix(base, vec3(.42, .42, .47), clamp(wear * .75 + sc * .5, 0., 1.));
		if (uKil > 0.) { // the killing mode: yellow runs over the plates from the spine; the undersuit, the gaps and every fifth plate stay black
			nYel = smoothstep(0., .05, uKil - vS.x + .04 * nN(vP * 40.)); float pl = step(.2, fract(pid * 5.17)), crackle = smoothstep(.55, .9, nVein(vP * .55 + pid));
			vec3 ye = mix(vec3(.80, .53, .012), vec3(.98, .72, .035), .35 * br + .65 * cl); ye = mix(ye, vec3(1., .88, .45), wear * .6); ye = mix(ye, vec3(.03, .026, .01), crackle * .85 + sc * .25);
			base = mix(base, ye, nYel * pl); nLight += crackle * nYel * .5 * (.6 + .4 * sin(uNano.z * 6. - vS.x * 9.)); nLight += (1. - smoothstep(0., .07, abs(uKil - vS.x))) * 2.4; }
		if (uTier > 1.5 && uTier < 3.5) { // the two plainer suits: 정전기 in bare light steel, 뇌운 in dark sea-blue metal
			float t_ = step(.6, fract(pid * 7.31)), g_ = (.8 + .4 * cl) * (.88 + .24 * br); base = uTier < 2.5 ? mix(vec3(.30, .325, .355), vec3(.46, .49, .53), t_) * g_ : mix(vec3(.012, .052, .070), vec3(.045, .155, .175), t_) * g_;
			base = mix(base, uTier < 2.5 ? vec3(.68, .72, .76) : vec3(.30, .47, .50), clamp(wear * .6 + sc * .4, 0., 1.)); }
		nDark = 1. - smoothstep(-.6, .05, vS.y); base *= 1. - .85 * nDark;
		float rough = mix(.36, .24, wear) + (br - .5) * .16 + (cl - .5) * .12 - sc * .08;
		// ---- light out of the gaps under a plate, running outwards from the spine
		float run = .5 + .5 * sin(vS.x * 17. - uNano.z * (3. + 5. * uNano.y) + pid * 2.), pw = .35 + 1.5 * uNano.y;
		nLight += smoothstep(-.45, -1., vS.y) * (.35 + .65 * run) * pw * 1.6;
		if (kind > .5 && kind < 1.5) { // the core: a slit in the shape of a bolt, slanting across the chest
			float k = polyD(vP.xy, uSlit), fl = .7 + .3 * nN(vec3(vP.xy * 60., uNano.z * 9.));
			float arc = smoothstep(.35, 0., abs(nN(vec3(vP.xy * 95., uNano.z * 6.)) - .5) * 7.);
			float in_ = 1. - smoothstep(-.0012, .0004, k); nDark = max(nDark, (1. - smoothstep(.001, .0035, k)) * (1. - in_)); base *= 1. - .9 * nDark; base = mix(base, vec3(.45, .45, .5), smoothstep(.0058, .0048, k) * smoothstep(.0030, .0037, k) * .7);
			nLight += in_ * (1. + arc * 3.) * fl * (1.3 + 2.6 * uNano.y); nEm += vec3(1., .82, 1.) * in_ * smoothstep(-.001, -.007, k) * (1.1 + 3. * uNano.y) * fl;
			nLight += exp(-max(k, 0.) * 38.) * .05 * (.6 + uNano.y * 2.);
		}
		if (kind > 1.5 && kind < 2.5) { // the helmet: seamless black gloss and one bent line of light
			vec3 h_ = vP - uHeadC; float th = atan(h_.x, h_.z); vec2 f_ = vec2(th * .105, h_.y);
			float k = polyD(f_, uVis), in_ = 1. - smoothstep(-.0010, .0002, k), out_ = 1. - smoothstep(.0055, .0072, k);
			base = mix(base * .75, vec3(.012), out_); rough = mix(rough * .72, .1, out_);
			float g1 = min(segD(vec2(abs(f_.x), f_.y), vec2(.155, -.062), vec2(.062, -.082)), segD(vec2(abs(f_.x), f_.y), vec2(.062, -.082), vec2(.036, -.135))); // jaw line
			g1 = min(g1, segD(vec2(abs(f_.x), f_.y), vec2(.03, .16), vec2(.052, .083))); g1 = min(g1, segD(vec2(abs(f_.x), f_.y), vec2(.052, .083), vec2(.175, .062)));
			float gr = 1. - smoothstep(.0008, .0019, g1); base *= 1. - .85 * gr; nDark = max(nDark, gr); base += .22 * (1. - smoothstep(.0019, .0034, g1)) * (1. - gr);
			nLight += in_ * (2.1 + 1.6 * uNano.y) * (.86 + .14 * sin(uNano.z * 2.3 - th * 5.)); nEm += vec3(.95, .8, 1.) * in_ * 1.1; nLight += exp(-max(0., k) * 170.) * .16;
		}
		if (kind > 2.5) { nLight += uThr * (2.2 + 1.2 * nN(vec3(vP.xy * 40., uNano.z * 14.))) + .25 + uNano.y * .8; nEm += vec3(1., .85, 1.) * uThr * 1.6; base *= .3; } // where the thrust comes out
		// ---- the edge of the growing metal is still hot
		nEdge = 1. - smoothstep(0., .055, nS); float hot_ = nH(floor(vP * 330.) + floor(uNano.z * 18.)); nLight += nEdge * (.35 + 3. * step(.8, hot_)); base = mix(base, vec3(.2), nEdge * .5);
		diffuseColor.rgb = base;`)
		.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(rough * (1. - .45 * uNano.w) + nDark * .4, .06, 1.);')
		.replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = .96 * (1. - nDark * .5);')
		.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
		{ // rain: beads that stand on the metal and some that run
		float dr_ = uNano.w > .01 ? smoothstep(.60, .72, nN(vP * vec3(150., 95., 150.) + vec3(0., uNano.z * 1.6 * step(.55, cl), 0.))) * uNano.w : 0.; if (dr_ > 0.) normal = normalize(normal + (vec3(nN(vP * 210.), nN(vP * 210. + 5.1), nN(vP * 210. + 9.7)) - .5) * .7 * dr_); }
		if (near_ > 0.) normal = normalize(normal + (vec3(nN(vP * 55. + pid), nN(vP * 55. + 7.3), nN(vP * 55. + 13.1)) - .5) * .035 * near_);`)
		.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += yel(uVio * (nLight + pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * (.030 + .055 * uNano.y) * (1. - nDark)) + nEm, uTier > 1.5 ? uTier : nYel); // the seams light the edges of their neighbours');
};
const metal = (U, solid) => { const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .35, envMapIntensity: 1.25, side: THREE.DoubleSide }); m.name = 'nano'; m.userData.noMatFx = true; m.onBeforeCompile = METAL(U, solid); m.customProgramCacheKey = () => 'nano' + (solid ? 1 : 0); return m; };

// the same metal for things that are not worn: the spear, the darts, the shield (nanofx.js). Always closed, its light always on
export const gear = (k = 0) => metal({ uNano: { value: new THREE.Vector4(9, .5, 0, 0) }, uNanoH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSlit: { value: VISOR }, uVis: { value: VISOR }, uHeadC: { value: new V3() }, uVio: { value: VIOLET.clone().multiplyScalar(3.2) }, uThr: { value: .8 }, uKil: { value: k === 1 ? 9 : 0 }, uTier: { value: k > 1 ? k : 0 } }, true);

// ================================================================ measuring a body
const LIMBS = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' };
function measure(R) {
	const r = restOf(R.src), F = new M4().makeRotationY(r.fwd < 0 ? PI : 0).multiply(new M4().makeTranslation(-r.head.x, 0, -r.head.z)), tris = {}, all = [];
	const at = n => r.at(n).applyMatrix4(F), v = new V3(), w = new V3(), m = new M4();
	R.av.traverse(o => {
		if (!o.isSkinnedMesh || o.material.name !== 'body') return;
		const G = o.userData.full || o.userData.lo || o.geometry, P = G.attributes.position, I = G.attributes.skinIndex, Q = G.attributes.skinWeight, S = o.skeleton, names = S.bones.map(b => b.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' '));
		const M = names.map((n, i) => r.W[n] ? new M4().multiplyMatrices(F, r.W[n]).multiply(m.multiplyMatrices(S.boneInverses[i], o.bindMatrix)) : null), pos = [], bone = [];
		for (let i = 0; i < P.count; i++) { w.set(0, 0, 0); let bw = 0, b = '', sum = 0; for (let k = 0; k < 4; k++) { const q = Q.getComponent(i, k), j = I.getComponent(i, k); if (!(q > 0) || !M[j]) continue; w.addScaledVector(v.fromBufferAttribute(P, i).applyMatrix4(M[j]), q); sum += q; if (q > bw) { bw = q; b = names[j]; } } pos.push(sum ? w.clone().divideScalar(sum) : null); bone.push(b); }
		const X = G.index, n = X ? X.count : P.count;
		for (let i = 0; i < n; i += 3) { const a = X ? X.getX(i) : i, b = X ? X.getX(i + 1) : i + 1, c = X ? X.getX(i + 2) : i + 2; if (!pos[a] || !pos[b] || !pos[c]) continue; const t = [pos[a], pos[b], pos[c], bone[a]]; (tris[bone[a]] ||= []).push(t); all.push(t); }
	});
	return { r, F, at, tris, all };
}
// the hull round an axis a -> b: how far the surface reaches out at t along it (0-1) and the angle f round it. e1 is f = 0, e2 is f = 90 degrees
const NT = 13, NP = 24;
function hull(tris, a, b, up, t0, t1, least) {
	const A = b.clone().sub(a), len = A.length(); A.divideScalar(len); const e1 = up.clone().addScaledVector(A, -up.dot(A)).normalize(), e2 = new V3().crossVectors(A, e1), g = [], d = new V3(), ray = new THREE.Ray(), hit = new V3();
	const L = tris.map(t => { let lo = 9, hi = -9; for (let i = 0; i < 3; i++) { const s = d.copy(t[i]).sub(a).dot(A) / len; lo = Math.min(lo, s); hi = Math.max(hi, s); } return [t, lo, hi]; });
	for (let i = 0; i < NT; i++) {
		const t = lerp(t0, t1, i / (NT - 1)), row = [], near = L.filter(q => q[1] <= t && q[2] >= t); ray.origin.copy(a).addScaledVector(A, t * len);
		for (let j = 0; j < NP; j++) { const f = j / NP * 2 * PI; ray.direction.copy(e1).multiplyScalar(Math.cos(f)).addScaledVector(e2, Math.sin(f)); let far = 0; for (const [q] of near) if (ray.intersectTriangle(q[0], q[1], q[2], false, hit)) far = Math.max(far, hit.distanceTo(ray.origin)); row.push(far); }
		g.push(row);
	}
	const known = g.flat().filter(q => q > .01).sort((x, y) => x - y), mid = known[known.length >> 1] || least; // gaps and stray cloth are pulled towards the rest
	for (const row of g) for (let j = 0; j < NP; j++) row[j] = clamp(row[j] || mid, Math.max(least, mid * .55), mid * 1.7);
	for (let n = 0; n < 3; n++) { const c = g.map(q => q.slice()); for (let i = 0; i < NT; i++) for (let j = 0; j < NP; j++) { const u = c[Math.max(0, i - 1)][j], o = c[Math.min(NT - 1, i + 1)][j], l = c[i][(j + NP - 1) % NP], p = c[i][(j + 1) % NP], s = (u + o + l + p) / 4; g[i][j] = Math.max(s, lerp(c[i][j], s, .6)); } }
	const rad = (t, f) => { const x = clamp((t - t0) / (t1 - t0), 0, 1) * (NT - 1), i = Math.min(NT - 2, Math.floor(x)), y = ((f / (2 * PI) % 1) + 1) % 1 * NP, j = Math.floor(y) % NP, u = x - i, w = y - Math.floor(y), k = (j + 1) % NP; return lerp(lerp(g[i][j], g[i][k], w), lerp(g[i + 1][j], g[i + 1][k], w), u); };
	return { len, rad, at: (t, f, off, o = new V3()) => { const q = rad(t, f) + off; return o.copy(a).addScaledVector(A, t * len).addScaledVector(e1, Math.cos(f) * q).addScaledVector(e2, Math.sin(f) * q); } };
}

// ================================================================ building the plates
function builder(B, names) {
	const pos = [], S = [], si = [], bone = []; let id = 0;
	const nd = p => nanoD(p.x, p.y, p.z, B) + .1;
	const tri = (a, b, c, ea, eb, ec, pid, kind, bn) => { for (const [p, e] of [[a, ea], [b, eb], [c, ec]]) { pos.push(p.x, p.y, p.z); S.push(nd(p), e, pid, kind); si.push(bn); } };
	return {
		tri, get next() { return (id++ * .381966) % 1; },
		// one plate on a hull: four corners [t, f] going round. In metres: th thickness, lift gap below it, cut = how much is taken off the corners
		// (one number or one for each), rim = width of the bevel, ridge = height of a fold along the middle
		plate(H, bn, c, { th = .009, lift = .007, cut = .02, ridge = 0, nu = 3, nv = 2, kind = 0, rim = .006, taper = 0 } = {}) {
			const pid = this.next, r_ = H.rad((c[0][0] + c[2][0]) / 2, (c[0][1] + c[2][1]) / 2), LU = Math.max(.02, (Math.abs(c[1][0] - c[0][0]) + Math.abs(c[2][0] - c[3][0])) / 2 * H.len), LV = Math.max(.02, (Math.abs(c[3][1] - c[0][1]) + Math.abs(c[2][1] - c[1][1])) / 2 * r_), C = Array.isArray(cut) ? cut : [cut, cut, cut, cut], big = Math.min(Math.max(...C), LU * .45, LV * .45);
			const line = (n, L) => { const m = Math.min(rim / L, .3), k = Math.max(m * 1.4, big / L), o = [0, 0, m, k]; for (let i = 1; i < n; i++) o.push(k + (1 - 2 * k) * i / n); o.push(1 - k, 1 - m, 1, 1); return o; }, Us = line(nu, LU), Vs = line(nv, LV), P = [], E = [];
			for (let i = 0; i < Us.length; i++) for (let j = 0; j < Vs.length; j++) {
				let u = Us[i], v = Vs[j]; const ring = Math.min(i, j, Us.length - 1 - i, Vs.length - 1 - j), lo = u < .5, le = v < .5, q = Math.min(C[lo ? le ? 0 : 3 : le ? 1 : 2], LU * .45, LV * .45);
				if (q) { const miss = q + (ring > 1 ? rim * 1.4 : 0) - (lo ? u : 1 - u) * LU - (le ? v : 1 - v) * LV; if (miss > 0) { u += (lo ? 1 : -1) * miss / 2 / LU; v += (le ? 1 : -1) * miss / 2 / LV; } }
				const t = lerp(lerp(c[0][0], c[1][0], u), lerp(c[3][0], c[2][0], u), v), f = lerp(lerp(c[0][1], c[1][1], u), lerp(c[3][1], c[2][1], u), v);
				const h = ring === 0 ? -.006 : ring === 1 ? lift + th * .4 : lift + th + ridge * Math.max(0, 1 - Math.abs(2 * v - 1) * 1.15) * (1 - taper * u);
				P.push(H.at(t, f, h)); E.push(ring === 0 ? -1 : ring === 1 ? 0 : ring === 2 ? 1 : 2);
			}
			const n = Vs.length; for (let i = 0; i < Us.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, b = a + n, q = [a, b, b + 1, a, b + 1, a + 1]; for (let k = 0; k < 6; k += 3) { const [x, y, z] = [q[k], q[k + 1], q[k + 2]]; if (P[x].distanceToSquared(P[y]) < 1e-9 || P[y].distanceToSquared(P[z]) < 1e-9 || P[x].distanceToSquared(P[z]) < 1e-9) continue; tri(P[x], P[y], P[z], E[x], E[y], E[z], pid, kind, bn); } }
		},
		done(names) {
			const g = new THREE.BufferGeometry(), n = pos.length / 3, nor = new Float32Array(n * 3), a = new V3(), b = new V3(), c = new V3(), sw = new Float32Array(n * 4), ix = new Uint16Array(n * 4);
			for (let i = 0; i < n; i += 3) { a.fromArray(pos, i * 3); b.fromArray(pos, i * 3 + 3); c.fromArray(pos, i * 3 + 6); b.sub(a); c.sub(a); b.cross(c).normalize(); for (let k = 0; k < 3; k++) b.toArray(nor, (i + k) * 3); }
			for (let i = 0; i < n; i++) { const [p, q, w = 0] = si[i].split('|'), I = k => Math.max(0, names.indexOf(names.includes(k) ? k : 'Spine2')); ix[i * 4] = I(p); sw[i * 4] = 1 - w; if (q) { ix[i * 4 + 1] = I(q); sw[i * 4 + 1] = +w; } }
			g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.setAttribute('skinIndex', new THREE.BufferAttribute(ix, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); return g;
		},
	};
}

// the helmet: many flat faces, their edges rounded (a soft minimum of planes)
function helmetGeo(D, C) {
	const A = D.rx + .020, Fz = Math.max(D.rz, D.front - D.cz) + .030, Bz = D.rz + .026, T = D.top - D.eyeY + .022, J = .152, N = [];
	// planes that touch an egg with these half axes; k moves one in or out
	const add = (x, y, z, k = 1, two = 0) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; const d = Math.hypot(x * A, y * (y > 0 ? T : J), z * (z > 0 ? Fz : Bz)) * k; N.push([x, y, z, d]); if (two) N.push([-x, y, z, d]); };
	add(1, .06, -.05, 1, 1); add(.70, .72, -.04, .97, 1); add(0, 1, -.22, .985); add(0, .72, .62, .955); add(.42, .52, .62, .965, 1);
	add(.50, .04, .86, 1.02, 1); add(.86, .02, .48, .97, 1); add(.46, -.50, .74, 1.02, 1); add(.82, -.52, .28, .86, 1); add(0, -.70, .70, 1.07); add(.86, -.5, -.25, .88, 1);
	add(0, .15, -1, 1); add(.66, .12, -.72, .96, 1); add(0, -.62, -.78, .93); add(0, .74, -.68, .97); add(0, -1, 0, .98);
	const pow = 54, pos = [], nor = [], nx = 72, ny = 40, idx = [];
	for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
		const th = (i / nx * 2 - 1) * PI, ph = .02 + j / ny * 2.62, s = Math.sin(ph), x = Math.sin(th) * s, y = Math.cos(ph), z = Math.cos(th) * s; let sum = 0, gx = 0, gy = 0, gz = 0;
		for (const [a, b, c, d] of N) { const k = (a * x + b * y + c * z) / d; if (k <= 0) continue; const p = k ** pow, q = p / k / d; sum += p; gx += a * q; gy += b * q; gz += c * q; }
		const r = sum ** (-1 / pow), l = Math.hypot(gx, gy, gz); pos.push(x * r + C.x, y * r + C.y, z * r + C.z); nor.push(gx / l, gy / l, gz / l);
	}
	for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
	return { pos, nor, idx, A, Fz, Bz, T, J };
}

// a bolt of lightning as a shape with sharp corners: through a, b, c, d, w = half its width at the two bends, pointed at both ends
function boltShape(p, w) {
	const [a, b, c, d] = p.map(q => new THREE.Vector2(...q)), side = (u, v) => { const e = v.clone().sub(u).normalize(); return new THREE.Vector2(-e.y, e.x); }, mitre = (l, m, n) => { const x = side(l, m).add(side(m, n)), k = x.length(); return x.multiplyScalar(k > .01 ? w * Math.min(2 / (k * k), 2.4 / k) : 0); }, B = mitre(a, b, c), C = mitre(b, c, d);
	return [a, b.clone().add(B), c.clone().add(C), d, c.clone().sub(C), b.clone().sub(B)];
}
const VISOR = boltShape([[-.155, .043], [.034, .019], [-.030, -.003], [.155, -.032]], .0058);

// geometry for one body; shared by nobody else, thrown away with the suit
function armour(R) {
	const Q = measure(R), { r, at, tris } = Q, D = headSize(r), pel = at('Pelvis'), neck = at('Neck'), B = [pel.y + .02, neck.y - .02];
	const names = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', ...['L', 'R'].flatMap(s => ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot'].map(n => s + ' ' + n))].filter(n => r.W[n]);
	const G = builder(B, names), pick = (...n) => n.flatMap(k => tris[k] || []);
	// ---- torso: t 0 at the hips, 1 at the neck; f 0 in front, + to the body's left
	const T = hull(pick('Pelvis', 'Spine', 'Spine1', 'Spine2', 'L Clavicle', 'R Clavicle', 'Spine3'), new V3(0, pel.y, pel.z * .5), new V3(0, neck.y, neck.z), new V3(0, 0, 1), -.14, 1.04, .085);
	const tb = t => t < .1 ? 'Pelvis' : t < .36 ? 'Spine' : t < .6 ? 'Spine1' : 'Spine2', tp = (c, o) => G.plate(T, tb((c[0][0] + c[2][0]) / 2), c, o);
	const both = (c, o) => { tp(c, o); tp(c.map(([t, f]) => [t, -f]), o); };
	both([[.625, .022], [.925, .022], [.915, 1.0], [.665, 1.34]], { th: .012, lift: .010, ridge: .010, kind: 1, nu: 3, nv: 3, cut: [0, .045, 0, .05] }); // breast
	both([[.938, .06], [1.02, .10], [1.02, 1.0], [.930, .98]], { th: .010, lift: .011, cut: [.012, .02, .02, .012] }); // collar
	tp([[.455, -.30], [.610, -.40], [.610, .40], [.455, .30]], { th: .010, lift: .008, ridge: .005, kind: 1, cut: [.03, 0, 0, .03] }); // three of the belly
	tp([[.300, -.235], [.442, -.285], [.442, .285], [.300, .235]], { th: .009, lift: .007, ridge: .005, cut: [.026, 0, 0, .026] }); tp([[.145, -.18], [.287, -.225], [.287, .225], [.145, .18]], { th: .009, lift: .007, ridge: .005, cut: [.026, 0, 0, .026] });
	both([[.475, .355], [.612, .455], [.650, 1.44], [.525, 1.42]], { th: .009, lift: .008, kind: 1, nu: 2, nv: 3, cut: [0, .014, 0, .034] }); both([[.330, .30], [.462, .345], [.512, 1.42], [.385, 1.40]], { th: .008, lift: .007, nv: 3, cut: [0, .014, 0, .034] }); both([[.185, .245], [.317, .29], [.372, 1.40], [.245, 1.38]], { th: .008, lift: .007, nv: 3, cut: [0, .014, 0, .034] }); // ribs, slanting up to the side
	both([[.0, .235], [.150, .235], [.232, 1.38], [.03, 1.34]], { th: .010, lift: .009, nv: 3, cut: [.03, .015, .03, .02] }); tp([[-.12, -.13], [.132, -.205], [.132, .205], [-.12, .13]], { th: .011, lift: .010, ridge: .006, cut: [.02, .025, .025, .02] }); both([[.02, 1.385], [.225, 1.425], [.17, 2.85], [-.02, 2.85]], { th: .010, lift: .008, nv: 3, cut: .025 }); // belt
	both([[.640, 1.49], [.900, 1.60], [.955, 2.86], [.585, 2.86]], { th: .012, lift: .010, ridge: .007, nu: 3, nv: 4, cut: [0, .035, 0, .07] }); both([[.400, 1.46], [.625, 1.48], [.570, 2.86], [.385, 2.86]], { th: .010, lift: .008, ridge: .005, nv: 3, cut: [0, .02, 0, .04] }); both([[.243, 1.44], [.386, 1.45], [.372, 2.86], [.190, 2.86]], { th: .009, lift: .007, nv: 3, cut: .02 }); // back
	for (let i = 0; i < 9; i++) { const t = .045 + i * .104; tp([[t, PI - .17], [t + .094, PI - .235], [t + .094, PI + .235], [t, PI + .17]], { th: .010, lift: .010, ridge: .008, cut: [.012, .006, .006, .012], nu: 1, rim: .004 }); } // one for each step of the spine
	// ---- neck
	if (r.W.Neck) { const h = at('Head'), K = hull(pick('Neck'), new V3(0, neck.y - .01, neck.z), new V3(0, h.y, h.z), new V3(0, 0, 1), -.1, 1, .052); { const id = G.next, n = 28, ring = i => Array.from({ length: n + 1 }, (_, k) => K.at(lerp(-.35, 1.5, i / 5), k / n * 2 * PI, .004)); for (let i = 0; i < 5; i++) { const a = ring(i), b = ring(i + 1); for (let k = 0; k < n; k++) { G.tri(a[k], a[k + 1], b[k + 1], -.45, -.45, -.45, id, 0, 'Neck'); G.tri(a[k], b[k + 1], b[k], -.45, -.45, -.45, id, 0, 'Neck'); } } } for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const f = k * PI / 3 + (i % 2) * .5; G.plate(K, 'Neck', [[-.05 + i * .3, f - .46], [.2 + i * .3, f - .46], [.2 + i * .3, f + .46], [-.05 + i * .3, f + .46]], { th: .005, lift: .005, cut: .008, nu: 1, nv: 2, rim: .003 }); } }
	for (const s of ['L', 'R']) {
		const n = k => s + ' ' + k, sx = Math.sign(at(n('UpperArm')).x) || 1, both2 = (H, bn, c, o) => { G.plate(H, bn, c, o); G.plate(H, bn, c.map(([t, f]) => [t, -f]), o); };
		const limb = (k, up, t0, t1, least, more = []) => hull(pick(n(k), ...more.map(n)), at(n(k)), at(n(LIMBS[k])), up, t0, t1, least);
		// from the neck to the shoulder
		{ const a = new V3(sx * .035, neck.y - .035, neck.z + .005), H = hull(pick(n('Clavicle'), 'Spine2', 'Neck'), a, at(n('UpperArm')), new V3(0, 1, 0), 0, 1.05, .03); G.plate(H, n('Clavicle'), [[.14, -1.15], [.90, -1.0], [.90, 1.0], [.14, 1.15]], { th: .009, lift: .008, ridge: .004, nv: 4, cut: .02 }); }
		// arms lie sideways at rest: f 0 is the top, which hangs outside; + is the front on one arm and the back on the other
		const U = limb('UpperArm', new V3(0, 1, 0), -.1, 1.05, .044);
		G.plate(U, n('UpperArm') + '|' + n('Clavicle') + '|.68', [[-.30, -1.05], [.30, -1.28], [.30, 1.28], [-.30, 1.05]], { th: .012, lift: .017, ridge: .018, nv: 4, nu: 3, cut: [.0, .05, .0, .05] }); // shoulder, three deep
		G.plate(U, n('UpperArm') + '|' + n('Clavicle') + '|.32', [[.04, -1.2], [.50, -1.12], [.50, 1.12], [.04, 1.2]], { th: .010, lift: .013, ridge: .010, nv: 4, cut: [0, .04, 0, .04] }); G.plate(U, n('UpperArm'), [[.36, -1.0], [.80, -.80], [.80, .80], [.36, 1.0]], { th: .009, lift: .007, ridge: .007, nv: 3, cut: [.01, .03, .03, .01] });
		both2(U, n('UpperArm'), [[.40, 1.1], [.88, .92], [.88, 2.2], [.46, 2.2]], { th: .008, lift: .006, cut: .015 });
		const Fo = limb('Forearm', new V3(0, 1, 0), 0, 1, .034);
		G.plate(Fo, n('Forearm'), [[-.12, -.70], [.09, -.86], [.09, .86], [-.12, .70]], { th: .010, lift: .012, ridge: .010, nv: 2, cut: .02 }); // elbow
		G.plate(Fo, n('Forearm'), [[.115, -.95], [.95, -.74], [.95, .74], [.115, .95]], { th: .011, lift: .008, ridge: .015, taper: .4, nu: 4, nv: 4, cut: [.03, 0, .045, 0] }); both2(Fo, n('Forearm'), [[.12, 1.05], [.92, .86], [.92, 2.1], [.18, 2.1]], { th: .008, lift: .006, ridge: .003, cut: .02 }); G.plate(Fo, n('Forearm'), [[.2, PI - .92], [.90, PI - .92], [.90, PI + .92], [.2, PI + .92]], { th: .007, lift: .005, cut: .015 });
		// the back of the hand
		if (r.W[n('Hand')] && r.W[n('Finger2')]) { const a = at(n('Hand')), b = at(n('Finger2')), H = hull(pick(n('Hand'), n('Finger1'), n('Finger2'), n('Finger3')), a, b, new V3(0, 1, 0), 0, 1, .014); G.plate(H, n('Hand'), [[-.10, -1.0], [.98, -1.1], [.98, 1.1], [-.10, 1.0]], { th: .006, lift: .005, ridge: .005, cut: .012, nv: 3, rim: .004 }); }
		// legs: f 0 in front, + to the outside
		const out = c => sx > 0 ? c.map(([t, f]) => [t, -f]) : c; // hull()'s second axis for a downward axis points to the right
		const Th = limb('Thigh', new V3(0, 0, 1), -.02, 1, .062), th = (c, o) => G.plate(Th, n('Thigh'), out(c), o);
		th([[.10, -.60], [.84, -.52], [.84, .60], [.04, .70]], { th: .011, lift: .009, ridge: .010, nu: 4, nv: 3, cut: [.06, 0, .04, 0] }); th([[-.04, .80], [.74, .70], [.68, 2.05], [.0, 2.05]], { th: .011, lift: .010, ridge: .007, nu: 3, nv: 3, cut: [0, .04, 0, .06] }); th([[.12, 2.15], [.88, 2.13], [.88, 3.60], [.12, 3.60]], { th: .009, lift: .007, nu: 3, cut: .025 }); th([[.26, 3.7], [.88, 3.7], [.86, 5.68], [.30, 5.62]], { th: .007, lift: .005, nu: 3, nv: 3, cut: .025 }); th([[.76, .70], [.97, .78], [.95, 2.05], [.70, 2.05]], { th: .009, lift: .007, cut: .02 });
		const Ca = limb('Calf', new V3(0, 0, 1), -.12, 1, .044), ca = (c, o) => G.plate(Ca, n('Calf'), out(c), o);
		ca([[-.15, -.58], [.12, -.78], [.12, .78], [-.15, .58]], { th: .012, lift: .015, ridge: .014, nv: 2, cut: [.035, 0, 0, .035] }); // knee
		ca([[.10, -.80], [.93, -.58], [.93, .58], [.10, .80]], { th: .011, lift: .009, ridge: .015, taper: .3, nu: 4, nv: 4, cut: [0, .035, .035, 0] }); ca([[.10, .90], [.90, .68], [.86, 2.0], [.08, 2.04]], { th: .010, lift: .008, ridge: .005, nu: 3, cut: [0, .05, 0, .04] }); ca([[.10, -.90], [.90, -.68], [.86, -2.0], [.08, -2.04]], { th: .010, lift: .008, ridge: .004, nu: 3, cut: [0, .05, 0, .04] }); ca([[.06, 2.14], [.80, 2.10], [.80, 4.18], [.06, 4.14]], { th: .010, lift: .008, ridge: .008, nu: 3, nv: 4, cut: .03 });
		// boots
		if (r.W[n('Foot')]) { const a = at(n('Foot')), toe = r.W[n('Toe0')] ? at(n('Toe0')) : a.clone().add(new V3(0, -.07, .13)), b = toe.clone().add(new V3(0, -.01, .07)); a.y = Math.max(.05, a.y - .035); b.y = Math.max(.03, b.y); const H = hull(pick(n('Foot'), n('Toe0')), a, b, new V3(0, 1, 0), -.45, 1, .026), ft = (c, o) => G.plate(H, n('Foot'), c, { cut: .012, ...o }); ft([[-.10, -1.2], [.36, -1.3], [.36, 1.3], [-.10, 1.2]], { th: .009, lift: .007, ridge: .005, nv: 3 }); ft([[.385, -1.35], [.71, -1.4], [.71, 1.4], [.385, 1.35]], { th: .008, lift: .006, ridge: .005, nv: 3 }); ft([[.735, -1.45], [1.05, -1.2], [1.05, 1.2], [.735, 1.45]], { th: .009, lift: .007, ridge: .005, nv: 3, cut: [.01, .022, .022, .01] }); ft([[-.42, -1.5], [-.13, -1.35], [-.13, 1.35], [-.42, 1.5]], { th: .009, lift: .007, nv: 3 }); }
	}
	// ---- helmet, smooth-shaded, added behind the plates
	const C = new V3(0, r.eyeY - .008, D.cz + .004), H = helmetGeo(D, C);
	const g = G.done(names), n0 = g.attributes.position.count, iH = names.indexOf('Head'), join = (name, size, data) => { const o = g.attributes[name], a = new o.array.constructor(o.array.length + data.length); a.set(o.array); a.set(data, o.array.length); g.setAttribute(name, new THREE.BufferAttribute(a, size)); };
	const hs = [], hi = [], hw = []; for (let i = 0; i < H.pos.length; i += 3) { hs.push(nanoD(H.pos[i], H.pos[i + 1], H.pos[i + 2], B) + .12, 2, .1, 2); hi.push(iH, 0, 0, 0); hw.push(1, 0, 0, 0); }
	join('position', 3, H.pos); join('normal', 3, H.nor); join('aS', 4, hs); join('skinIndex', 4, hi); join('skinWeight', 4, hw); g.setIndex([...Array(n0).keys(), ...H.idx.map(i => i + n0)]);
	const Y = t => lerp(pel.y, neck.y, t), w = Math.abs(at('L UpperArm').x), slit = boltShape([[w * .74, Y(.90)], [-w * .16, Y(.745)], [w * .20, Y(.700)], [-w * .66, Y(.51)]], .0115);
	return { g, names, r, F: Q.F, B, slit, headC: C, all: Q.all, back: new V3(0, Y(.8), 0) };
}

// ================================================================ the four blades on the back
const FIN = [[.095, .06, .62, 1.02], [.085, -.06, 1.9, .84]]; // [out, up, resting angle, length] of the upper and the lower pair
function finGeo(len, low) {
	const sh = [[-.012, 0], [.05, .03], [.062, .16 * len], [.040, .62 * len], [-.006, len], [-.050, .70 * len], [-.040, .30 * len], [-.026, .05]], pos = [], S = [], tri = (a, b, c, ea, eb, ec, k = 0) => { for (const [p, e] of [[a, ea], [b, eb], [c, ec]]) { pos.push(...p); S.push(.16 + p[1] * .8, e, low ? .83 : .11, k); } };
	const n = sh.length, mid = [0, .42 * len], inset = ([x, y], k) => [x + (mid[0] - x) * k * 1.5, y + (mid[1] - y) * k];
	for (const z of [1, -1]) for (let i = 0; i < n; i++) { // a knife: thin edge, bevel, flat side with a raised spine
		const a = sh[i], b = sh[(i + 1) % n], a1 = inset(a, .16), b1 = inset(b, .16), A = [...a, 0], Bb = [...b, 0], A1 = [...a1, z * .010], B1 = [...b1, z * .010], M = [mid[0] + .004, mid[1], z * .015]; const f = (p, q, s, e, g, h) => z > 0 ? tri(p, q, s, e, g, h) : tri(p, s, q, e, h, g); f(A, Bb, B1, 0, 0, 1); f(A, B1, A1, 0, 1, 1); f(A1, B1, M, 1, 1, 2);
	}
	const e0 = [-.047, .34 * len], e1 = [-.049, .69 * len], e2 = [-.010, .955 * len]; for (const [p, q] of [[e0, e1], [e1, e2]]) for (const z of [1, -1]) { const a = [p[0] - .003, p[1], 0], b = [q[0] - .003, q[1], 0], c = [q[0] + .009, q[1], z * .0072], d = [p[0] + .009, p[1], z * .0072]; tri(a, b, c, 2, 2, 2, 3); tri(a, c, d, 2, 2, 2, 3); } // the slot the thrust leaves by
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.computeVertexNormals(); return g;
}
function flameGeo(len) { // a sheet behind the slot; x = away from the edge
	const g = new THREE.PlaneGeometry(1, 1, 6, 8), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) { const u = U.getX(i), v = U.getY(i), y = lerp(.33, .95, v) * len; P.setXYZ(i, -.048 + smooth(.72, 1, v) * .036 - u * (.62 - .3 * v), y - u * .10, 0); } return g;
}
const flameMs = []; const flameMat = (k = 0) => flameMs[k] ||= new THREE.ShaderMaterial({
	uniforms: { uT: { value: 0 }, uYel: { value: k } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
	vertexShader: 'varying vec2 vU; varying float vK; void main() { vU = uv; vK = length(modelMatrix[2].xyz); vec3 p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
	fragmentShader: `uniform float uT, uYel; varying vec2 vU; varying float vK; ${YEL_GLSL} float h(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
		void main() { float s = n(vec2(vU.y * 34., vU.x * 3. - uT * 9.)) * .6 + n(vec2(vU.y * 90., vU.x * 5. - uT * 16.)) * .4, a = pow(1. - vU.x, 2.2) * smoothstep(0., .1, vU.y) * smoothstep(1., .85, vU.y) * smoothstep(vU.x * .8, 1., s + .35) * vK; gl_FragColor = vec4((vec3(.34, .08, 1.) * 1.5 + vec3(1., .75, 1.) * 3.2 * pow(1. - vU.x, 16.)) * a, 0.); gl_FragColor.rgb = yel(gl_FragColor.rgb, uYel); }`,
});
function makeFins(U) {
	const root = new THREE.Group(), list = [], mat = metal(U, true); root.name = 'nanofins';
	FIN.forEach(([x, y, a, len], k) => { const g = finGeo(len, k), fg = flameGeo(len); for (const s of [1, -1]) { const arm = new THREE.Group(), turn = new THREE.Group(), m = new THREE.Mesh(g, mat), fl = new THREE.Mesh(fg, flameMat()); m.castShadow = true; m.frustumCulled = fl.frustumCulled = false; fl.userData.skip = m.userData.skip = true; fl.renderOrder = 5; m.scale.x = -1; /* the thrust leaves on the lower edge */ arm.position.set(s * x * .55, y, -.02); arm.scale.x = s; turn.add(m, fl); arm.add(turn); root.add(arm); list.push({ arm, turn, m, fl, s, k, a, len, rz: 0, ry: 0, rx: 0 }); } });
	return { root, list, mat, dispose() { for (const f of list) { f.m.geometry.dispose(); f.fl.geometry.dispose(); } mat.dispose(); } };
}

// ================================================================ the simple body of the low quality setting (and of people far away): the same suit as a few plates
// a bevelled slab: outline P in x, y (counter-clockwise), z where its face is, h thickness; bend: how far the sides fall back per metre squared
function slab(out, P, z, h, D, kind = 0, bend = 0, bev = .012) {
	const n = P.length, c = P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), at = (p, k, d) => { const x = c[0] + (p[0] - c[0]) * k, y = c[1] + (p[1] - c[1]) * k; return [x, y, z + d - bend * x * x * Math.sign(h)]; }, r = Math.max(...P.map(p => Math.hypot(p[0] - c[0], p[1] - c[1]))), k = 1 - bev / r;
	const tri = (a, b, d, e) => { for (const [q, ev] of [[a, e[0]], [b, e[1]], [d, e[2]]]) { out.pos.push(...q); out.s.push(D, ev, .37 + P.length * .11 + D, kind); } }, flip = h < 0;
	for (let i = 0; i < n; i++) { const p = P[i], q = P[(i + 1) % n], T = (a, b, d, e) => flip ? tri(a, d, b, [e[0], e[2], e[1]]) : tri(a, b, d, e); T(at(p, k, 0), at(q, k, 0), at(c, 1, 0), [.02, .02, 0]); T(at(p, 1, -h * .35), at(q, 1, -h * .35), at(q, k, 0), [.9, .9, .3]); T(at(p, 1, -h * .35), at(q, k, 0), at(p, k, 0), [.9, .3, .3]); T(at(p, 1, -h), at(q, 1, -h), at(q, 1, -h * .35), [-1, -1, .1]); T(at(p, 1, -h), at(q, 1, -h * .35), at(p, 1, -h * .35), [-1, .1, .1]); }
}
const slabs = L => { const o = { pos: [], s: [] }; for (const a of L) slab(o, ...a); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(o.pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(o.s, 4)); g.computeVertexNormals(); return g; };
const box4 = (w0, w1, y0, y1, c = .02) => [[-w0 / 2 + c, y0], [w0 / 2 - c, y0], [w0 / 2, y0 + c], [w1 / 2, y1 - c], [w1 / 2 - c, y1], [-w1 / 2 + c, y1], [-w1 / 2, y1 - c], [-w0 / 2, y0 + c]];
let SIMPLE = null;
function simple(h) {
	const u = h.userData; if (!SIMPLE) {
		let H = null; for (const m of u.head.children) if (m.isMesh && !H) { m.geometry.computeBoundingBox(); H = m.geometry.boundingBox; } const hw = Math.min(.10, (H.max.x - H.min.x) / 2), hy = lerp(H.min.y, H.max.y, .56), C = new V3(0, hy, 0);
		const e = helmetGeo({ rx: hw, rz: .105, front: .105, cz: 0, top: Math.min(H.max.y, hy + .13), eyeY: hy }, C), hg = new THREE.BufferGeometry(); hg.setAttribute('position', new THREE.Float32BufferAttribute(e.pos, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(e.nor, 3)); hg.setIndex(e.idx); hg.setAttribute('aS', new THREE.Float32BufferAttribute(Array.from({ length: e.pos.length / 3 }).flatMap(() => [.45, 2, .1, 2]), 4));
		const slit = boltShape([[.115, .475], [-.025, .385], [.032, .360], [-.095, .245]], .010);
		SIMPLE = { C, slit, parts: {
			head: hg,
			spine: slabs([[[[-.17, .33], [-.10, .27], [.10, .27], [.17, .33], [.165, .47], [.07, .50], [-.07, .50], [-.165, .47]], .150, .05, .06, 1, 1.4], [box4(.24, .27, .165, .255), .132, .05, .10, 0, 1.6], [box4(.22, .24, .075, .155), .126, .05, .14, 0, 1.6], [box4(.26, .33, .20, .47, .04), -.150, -.05, .02, 0, 1.2], [box4(.24, .25, .06, .18), -.128, -.05, .08, 0, 1.4]]),
			hips: slabs([[box4(.12, .24, -.13, .035), .132, .04, .20, 0, 1.5], [box4(.16, .25, -.10, .035), -.150, -.04, .20, 0, 1.4]]),
			sh: slabs([[box4(.13, .16, -.10, .075, .03), .085, .05, .38], [box4(.13, .16, -.10, .075, .03), -.085, -.05, .38], [box4(.09, .11, -.26, -.12), .068, .03, .50], [box4(.09, .11, -.26, -.12), -.068, -.03, .50]]), el: slabs([[box4(.075, .105, -.25, -.02), .062, .035, .68], [box4(.075, .105, -.25, -.02), -.062, -.035, .68]]),
			hip: slabs([[box4(.12, .16, -.36, -.06, .03), .098, .045, .42], [box4(.12, .16, -.36, -.06, .03), -.100, -.045, .44]]), knee: slabs([[box4(.10, .11, -.06, .06), .096, .05, .72], [box4(.085, .12, -.38, -.08, .025), .080, .04, .86], [box4(.085, .12, -.36, -.04, .025), -.088, -.04, .86]]), foot: slabs([[box4(.085, .095, -.055, .02), .175, .10, 1.05]]),
		} };
	}
	const U = { uNano: { value: new THREE.Vector4() }, uNanoH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSlit: { value: SIMPLE.slit }, uVis: { value: VISOR }, uHeadC: { value: SIMPLE.C }, uVio: { value: VIOLET.clone().multiplyScalar(3.2) }, uThr: { value: .8 }, uKil: { value: 0 }, uTier: { value: 0 } }, mat = metal(U, true), list = [];
	for (const [k, j] of [['head', 'head'], ['spine', 'spine'], ['hips', 'hips'], ['sh', 'shL'], ['sh', 'shR'], ['el', 'elL'], ['el', 'elR'], ['hip', 'hipL'], ['hip', 'hipR'], ['knee', 'kneeL'], ['knee', 'kneeR'], ['foot', 'footL'], ['foot', 'footR']]) { const m = new THREE.Mesh(SIMPLE.parts[k], mat); m.castShadow = k === 'spine' || k === 'head'; m.userData.skip = true; m.frustumCulled = false; if (k === 'sh') m.rotation.y = (j === 'shL' ? 1 : -1) * -.9; u[j].add(m); list.push(m); }
	const skull = u.head.children.filter(m => m.isMesh && !list.includes(m)); // ears and hair would show through the helmet
	return { U, shut(on) { for (const m of skull) m.layers.mask = on ? 0 : 1; }, free() { this.shut(false); for (const m of list) m.removeFromParent(); mat.dispose(); } };
}

// ================================================================ putting it together on a body (player or somebody online)
export function createSuit(h, AS) {
	const U = { uNano: { value: new THREE.Vector4(0, 0, 0, 0) }, uNanoH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, 0, 0, 0)) }, uSlit: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) }, uVis: { value: VISOR }, uHeadC: { value: new V3() }, uVio: { value: VIOLET.clone().multiplyScalar(3.2) }, uThr: { value: 0 }, uKil: { value: 0 }, uTier: { value: 0 } };
	const mat = metal(U, false), fins = makeFins(U); let R = null, A = null, mesh = null, plain = null, low = null, gone = false, thr = 0, wet = 0; const holes = U.uNanoH.value;
	function off() {
		if (mesh) { mesh.removeFromParent(); mesh.geometry.dispose(); mesh.skeleton.dispose(); mesh = null; }
		if (R) { R.wear.uNano.value.x = 0; if (h.userData.rig === R) AS.hideHair(h, false); if (R.worn) R.worn.visible = true; }
		if (plain) { for (const [o, m] of plain) o.material = m; plain = null; } low?.free(); low = null; R = A = null;
	}
	function on() {
		off(); R = h.userData.rig; fins.root.removeFromParent(); fins.root.userData.on = null;
		if (!R) { plain = []; h.traverse(o => { if (o.isMesh && o.material !== fins.mat && !o.userData.skip && !o.userData.gun) plain.push([o, o.material]); }); low = simple(h); return; }
		A = armour(R); const B = bones(R), F1 = A.F.clone().invert();
		const sk = new THREE.Skeleton(A.names.map(n => B[n]), A.names.map(n => A.r.inv[n].clone().multiply(F1)));
		mesh = new THREE.SkinnedMesh(A.g, mat); mesh.boundingSphere = new THREE.Sphere(new V3(0, 1, 0), 3); mesh.boundingBox = new THREE.Box3(new V3(-3, -2, -3), new V3(3, 4, 3)); mesh.frustumCulled = false; mesh.castShadow = mesh.receiveShadow = true; mesh.userData.skip = true; h.add(mesh); mesh.updateMatrixWorld(true); mesh.bind(sk, new M4());
		A.slit.forEach((q, i) => U.uSlit.value[i].copy(q)); U.uHeadC.value.copy(A.headC); const W = R.wear; W.uNanoB.value.set(...A.B); W.uNanoH.value = holes;
		const n = 'Spine1'; R.av.traverse(o => { if (!o.isSkinnedMesh || o.material.name !== 'body') return; const S = o.skeleton, i = S.bones.findIndex(b => /Spine1$/.test(b.name)); W.uNanoM.value.copy(A.F).multiply(A.r.W[n]).multiply((S.plainInverses || S.boneInverses)[i]).multiply(o.bindMatrix); });
	}
	const suit = {
		h, get mesh() { return mesh; }, get body() { return A; }, fins, U, thrust: 0,
		// call after the body has been posed. s: { R front 0..FULL, charge 0-1, thrust 0-1, open 0-1 blades spread, sweep 0-1 folded back for speed, time, dt, bank }
		update(s) {
			if (gone) return; if ((h.userData.rig || null) !== R || !A && !plain) on();
			U.uNano.value.set(s.R, s.charge, s.time, wet += ((s.wet || 0) - wet) * Math.min(1, s.dt * .4)); thr += ((s.thrust || 0) - thr) * (1 - Math.exp(-9 * s.dt)); U.uThr.value = thr; suit.thrust = thr; const kl = s.kill || 0, tr = s.tier || 0, yl = kl > .6 ? 1 : tr; U.uKil.value = kl; U.uTier.value = tr; flameMat(yl).uniforms.uT.value = s.time;
			for (const q of holes) if (q.w > 0) q.w = Math.max(0, q.w - s.dt * .055);
			if (R) { R.wear.uNano.value.copy(U.uNano.value).w = tr ? -tr : kl; const dark = s.R > .55; AS.hideHair(h, dark); if (R.worn) R.worn.visible = !dark; mesh.visible = s.R > .1; }
			else { low.U.uNano.value.copy(U.uNano.value); low.U.uKil.value = kl; low.U.uTier.value = tr; low.shut(s.R > .75); for (const [o, m] of plain) { const k = nanoD(o.position.x, .9, .1, [0, 2]) + (o.id % 7) * .12; const on_ = s.R > .3 + k, mine = o.material === plainM; if (on_ && !mine) { if (o.material !== m) for (const q of plain) if (q[0] === o) q[1] = o.material; o.material = plainMat(); } else if (!on_ && mine) o.material = m; } }
			wearOnBack(h, fins.root); const grow = smooth(.12, .95, s.R), op = s.open * grow;
			for (const f of fins.list) { // folded they lie along the back; spread they stand out like four knives; at speed they sweep down behind
				const up = f.k === 0, fold = up ? 2.72 : 2.95, open = lerp(f.a, up ? 1.75 : 2.45, s.sweep), a = lerp(fold, open, op) + Math.sin(s.time * 2.1 + f.k * 2 + f.s) * .018 * op + (s.bank || 0) * f.s * .22 * op, tw = lerp(.0, up ? .42 : .30, op) + s.sweep * .5 * op;
				f.arm.rotation.set(0, -f.s * tw, 0); f.turn.rotation.set(lerp(.04, up ? -.10 : .14, op), 0, -a); f.turn.scale.set(1, lerp(.42, 1, op) * Math.max(.01, grow) * (tr === 2 ? .72 : tr === 3 ? .88 : 1), 1); f.m.visible = grow > .01 && !(tr === 2 && f.k); // 정전기 has only two
				f.fl.visible = thr > .02 && op > .2 && f.m.visible; f.fl.material = flameMat(yl); f.fl.scale.set(-(.25 + thr * 1.1), 1, Math.max(.01, thr * op));
			}
		},
		// a hole where it was hit: p in the world, or nothing for a random place on the front
		hole(p, size = .09) {
			if (!A) return; let best = null, bd = 1e9; const q = new V3(), m = new M4();
			for (let i = 0; i < 40; i++) { const t = A.all[Math.random() * A.all.length | 0], c = q.copy(t[0]).add(t[1]).add(t[2]).divideScalar(3); let d = Math.random(); if (p) { d = c.clone().applyMatrix4(suit.world(t[3], m)).distanceTo(p); } if (d < bd && (p || c.y > .8 && c.z > 0)) { bd = d; best = c.clone(); } }
			if (!best) return; const o = holes.reduce((a, b) => b.w < a.w ? b : a); o.set(best.x, best.y, best.z, Math.min(.2, size));
		},
		mend(k) { for (const q of holes) q.w *= k; }, get torn() { return holes.some(q => q.w > .01); },
		// matrix that brings the resting body (body frame) to where this bone is now
		world(bone, m) { let n = bone; const B = A && bones(R); if (!A) return m.copy(h.matrixWorld); if (!B[n] || !A.r.inv[n]) n = 'Spine1'; return m.copy(B[n].matrixWorld).multiply(A.r.inv[n]).multiply(A.Fi ||= A.F.clone().invert()); },
		boneAt(n, out) { const B = R && bones(R)[n]; if (B) return out.setFromMatrixPosition(B.matrixWorld); const u = h.userData, k = { 'R Hand': 'handR', 'L Hand': 'handL', Head: 'head', Spine2: 'neck' }[n]; return out.setFromMatrixPosition((u[k] || h).matrixWorld); },
		finTip(i, k, out) { const f = fins.list[i]; return out.set(.01, f.len * k, 0).applyMatrix4(f.turn.matrixWorld); },
		dispose() { if (gone) return; gone = true; off(); fins.root.removeFromParent(); fins.dispose(); mat.dispose(); plainM?.dispose(); },
	};
	let plainM = null; const plainMat = () => plainM ||= new THREE.MeshStandardMaterial({ color: 0x111015, metalness: .85, roughness: .42, emissive: 0x1a0640, emissiveIntensity: .10 });
	return suit;
}
