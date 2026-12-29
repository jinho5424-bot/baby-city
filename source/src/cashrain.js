// Money in the air and on the ground. Every note is a real one: a million dollars is ten thousand 100-dollar notes. A note is worked out
// once, when it leaves the hand (where it will come down, on what, and when), and from then on the graphics chip alone moves it: up,
// tumbling down through the air, flat on the ground, and up again into somebody's hand. So ten thousand cost the phone one drawing.
// Straps (a hundred notes in a paper band) are thrown high and burst; bits of gold foil fly with them.
import * as THREE from 'three';
const V3 = THREE.Vector3, rand = Math.random, KH = 1.1, KV = 1.6; // how fast the air stops a note, sideways and up/down
const TAU = Math.PI * 2;

const VERT = /* glsl */`
attribute vec4 aFrom, aVel, aLook; attribute float aGone; uniform float uNow; varying float vFoil, vAir;
vec3 nRx(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
vec3 nRy(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c + v.z * s, v.y, v.z * c - v.x * s); }
vec3 nRz(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x * c - v.y * s, v.x * s + v.y * c, v.z); }
// aFrom: where and when it starts. aVel: how it is thrown, and how long until it lies. aLook: a random number (1 more for foil), its falling speed, which way it lies, how crumpled
float nAge() { return min(uNow - aFrom.w, aVel.w); }
vec3 nTurn(vec3 v) { // turns that all come out at nothing on landing: it lies flat without a jump
	float r = fract(aLook.x), left = nAge() - aVel.w, r2 = fract(r * 37.7), r3 = fract(r * 91.3);
	v = nRz(v, aLook.w + left * (r2 - .5) * 7.); v = nRx(v, (r3 > .5 ? 3.14159 : 0.) + aLook.w * .7 + left * mix(5., 15., r) * (r2 > .5 ? 1. : -1.)); return nRy(v, aLook.z + left * (r3 - .5) * 5.); }
`;

// c: { scene, isMobile, groundY(x, z), level(y), raySolids }
export function createCash(c) {
	const CAP = c.isMobile ? 26000 : 60000, uNow = { value: 0 }, from = new Float32Array(CAP * 4), vel = new Float32Array(CAP * 4), look = new Float32Array(CAP * 4), gone = new Float32Array(CAP), gen = new Uint16Array(CAP);
	const O = new V3(), piles = new Map(); let mesh = null, straps = null, A = null, head = 0, top = 0, busy = 0, clock = 0, epoch = 0; const flying = [];
	const DOWN = new V3(0, -1, 0), ray = new V3(), dir = new V3(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new V3(1, 1, 1), P = new V3();

	// a made-up banknote, printed on both sides
	function print() {
		const k = document.createElement('canvas'); k.width = 512; k.height = 224; const g = k.getContext('2d'); g.scale(2, 2);
		g.fillStyle = '#cfe0c0'; g.fillRect(0, 0, 256, 112); g.lineWidth = .5; g.strokeStyle = 'rgba(63,107,69,.35)';
		for (let i = 0; i < 26; i++) { g.beginPath(); for (let x = 14; x <= 242; x += 4) g.lineTo(x, 56 + Math.sin(x * .055 + i * .24) * (8 + i * 1.35)); g.stroke(); } // the fine wavy lines of real money
		g.strokeStyle = '#3f6b45'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 100); g.lineWidth = 2; g.strokeRect(14, 14, 228, 84);
		g.fillStyle = 'rgba(58,92,150,.55)'; g.fillRect(163, 15, 7, 82); // the security strip
		g.fillStyle = '#86ab7c'; g.beginPath(); g.ellipse(128, 56, 34, 38, 0, 0, 7); g.fill(); g.lineWidth = 1; g.strokeStyle = '#2f5a37'; g.beginPath(); g.ellipse(128, 56, 31, 35, 0, 0, 7); g.stroke();
		g.fillStyle = '#2f5a37'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '40px system-ui'; g.fillText('👶', 128, 58);
		g.font = '800 26px system-ui'; for (const [x, y] of [[44, 32], [212, 32], [44, 82], [212, 82]]) g.fillText('100', x, y); g.font = '700 11px system-ui'; g.fillText('응애은행', 128, 24);
		g.font = '600 7px system-ui'; g.fillText('EA 20261229 A', 60, 57); g.fillText('ONE HUNDRED', 128, 92);
		const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
	}
	function build() {
		const map = print(), sheet = new THREE.PlaneGeometry(.17, .074, 4, 1); sheet.rotateX(-Math.PI / 2);
		{ const p = sheet.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.cos(p.getX(i) / .085 * 1.4) * .012); sheet.computeVertexNormals(); } // paper is never quite flat
		const geo = new THREE.InstancedBufferGeometry().copy(sheet); geo.instanceCount = 0; A = { aFrom: [from, 4], aVel: [vel, 4], aLook: [look, 4], aGone: [gone, 1] };
		for (const k in A) { const a = A[k] = new THREE.InstancedBufferAttribute(...A[k]); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a); }
		const mat = new THREE.MeshStandardMaterial({ map, roughness: .82, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .13 });
		mat.onBeforeCompile = s => {
			s.uniforms.uNow = uNow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
				.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal = nTurn(objectNormal);')
				.replace('#include <begin_vertex>', `#include <begin_vertex>
				float nT = nAge(), nFoil = step(1., aLook.x), nUp = uNow - aGone, nR = fract(aLook.x), nL = aVel.w - nT, nSw = min(1., nT) * min(1., nL) * .22;
				vFoil = nFoil; vAir = step(.001, nL); transformed.y *= 1. + 1.6 * vAir * sin(uNow * 9. + nR * 50.); transformed *= mix(1., .32, nFoil);
				transformed = nTurn(transformed) * step(aFrom.w, uNow) * (1. - smoothstep(0., .3, nUp));
				transformed += aFrom.xyz + vec3(aVel.x, 0., aVel.z) * (1. - exp(-${KH} * nT)) / ${KH};
				transformed.y += (aVel.y + aLook.y) / ${KV} * (1. - exp(-${KV} * nT)) - aLook.y * nT + max(0., nUp) * 2.6; // picked up, it goes up into the hand
				transformed.xz += vec2(sin(nT * 4.2 + nR * 40.), cos(nT * 3.4 + nR * 77.)) * nSw;`);
			s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFoil, vAir;')
				.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .62, .13), vFoil);')
				.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .28, vFoil);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, .75, vFoil);')
				.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nfloat nGl = pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 24.); totalEmissiveRadiance += vFoil * vec3(1., .66, .2) * (.12 + 1.6 * nGl * vAir);'); // foil flashes as it turns
		};
		mat.customProgramCacheKey = () => 'cash'; mat.name = 'cash';
		mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.receiveShadow = true; mesh.userData.skip = true; mesh.name = 'cash'; c.scene.add(mesh);
		// a strap: notes from above and below, their edges at the sides, the mustard band round the middle
		const face = document.createElement('canvas'); face.width = 256; face.height = 112; { const g = face.getContext('2d'); g.drawImage(map.image, 0, 0, 256, 112); g.fillStyle = '#c99a2e'; g.fillRect(104, 0, 48, 112); g.fillStyle = '#5a4210'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 15px system-ui'; g.save(); g.translate(128, 56); g.rotate(-Math.PI / 2); g.fillText('$10,000', 0, 0); g.restore(); }
		const edge = document.createElement('canvas'); edge.width = 128; edge.height = 32; { const g = edge.getContext('2d'); g.fillStyle = '#d5dfca'; g.fillRect(0, 0, 128, 32); g.fillStyle = 'rgba(70,95,70,.4)'; for (let y = 1; y < 32; y += 2) g.fillRect(0, y, 128, .8); g.fillStyle = '#c99a2e'; g.fillRect(52, 0, 24, 32); }
		const tex = k => { const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ map: t, roughness: .85 }); }, end = new THREE.MeshStandardMaterial({ color: 0xc6d2bb, roughness: .9 }), flat = tex(face), side = tex(edge);
		straps = new THREE.InstancedMesh(new THREE.BoxGeometry(.17, .022, .074), [end, end, flat, flat, side, side], 96); straps.count = 0; straps.frustumCulled = false; straps.visible = false; straps.userData.skip = true; c.scene.add(straps);
		return { stack: [end, end, flat, flat, side, side] };
	}
	let kit = null; const ready = () => kit ||= build();
	const dirty = (k, i, n = 1) => { const a = A[k], s = a.itemSize; if (a.updateRanges.length > 400) { a.clearUpdateRanges(); a.addUpdateRange(0, CAP * s); } else a.addUpdateRange(i * s, n * s); a.needsUpdate = true; };

	// ---------------------------------------------------------------- the ground round one throw, measured once per half metre, and the walls round it
	// floor: how high the thrower stands. flat: indoors, everything lies on that floor
	// near: the last throw from about here; what was measured for it still holds
	function place(at, floor, flat, near) {
		const keep = near && !flat && !near.flat && Math.abs(near.floor - floor) < .25 && near.h.size < 30000, h = keep ? near.h : new Map(), W = 60, wall = new Float32Array(W).fill(-1);
		const exact = (x, z) => { if (flat) return floor; c.level(floor + 1); let g = c.groundY(x, z); if (!Number.isFinite(g)) g = floor; if (floor - g > .5) { ray.set(x, floor + .4, z); if (c.raySolids(ray, DOWN, 1) < .8) return floor; } return Math.min(g, floor + 2.2 + .3 * Math.hypot(x - at.x, z - at.z)); }; // on a roof it stays up there
		const at2 = (i, j) => { const k = i * 1e5 + j; let v = h.get(k); if (v === undefined) h.set(k, v = exact(i / 2, j / 2)); return v; };
		return {
			at, floor, flat, h,
			y(x, z) { if (flat) return floor; const X = x * 2, Z = z * 2, i = Math.floor(X), j = Math.floor(Z), a = at2(i, j), b = at2(i + 1, j), d = at2(i, j + 1), e = at2(i + 1, j + 1); if (Math.max(a, b, d, e) - Math.min(a, b, d, e) > .1) return exact(x, z); const u = X - i, v = Z - j; return (a * (1 - u) + b * u) * (1 - v) + (d * (1 - u) + e * u) * v; }, // a kerb is measured on the spot
			reach(a) { const i = (Math.floor(a / TAU * W) % W + W) % W; if (wall[i] < 0) { const q = (i + .5) / W * TAU; ray.set(at.x, floor + 1.1, at.z); dir.set(Math.sin(q), 0, Math.cos(q)); wall[i] = Math.max(.3, c.raySolids(ray, dir, 48) - .3); } return wall[i]; },
		};
	}

	// ---------------------------------------------------------------- one note: from p, up at vy, to lie at (x, z), or in front of the wall on the way there
	function note(G, p, vy, x, z, life, foil, later = 0) {
		const dx = x - G.at.x, dz = z - G.at.z, d = Math.hypot(dx, dz) || 1, k = Math.min(1, G.reach(Math.atan2(dx, dz)) / d), ex = G.at.x + dx * k, ez = G.at.z + dz * k, i = head; head = (head + 1) % CAP; top = Math.max(top, i + 1);
		const ck = Math.floor(ex) * 1e5 + Math.floor(ez); let C = piles.get(ck); if (!C) piles.set(ck, C = { x: Math.floor(ex) + .5, z: Math.floor(ez) + .5, y: 0, ids: [], n: 0, by: 0 });
		const y = G.y(ex, ez) + .008 + C.n * 2.2e-5 + rand() * (.006 + Math.min(.03, C.n * 1.2e-4)), vt = .8 + rand() * .75, h = p.y - y; C.y = y; // the more there are, the higher they lie on each other
		let lo = 0, hi = 3 + (h + vy) / vt * 1.3; const Y = t => h + (vy + vt) / KV * (1 - Math.exp(-KV * t)) - vt * t; for (let q = 0; q < 16; q++) { const m = (lo + hi) / 2; if (Y(m) > 0 || m < .12) lo = m; else hi = m; }
		const tl = hi, s = KH / (1 - Math.exp(-KH * tl)), j = i * 4;
		from[j] = p.x - O.x; from[j + 1] = p.y - O.y; from[j + 2] = p.z - O.z; from[j + 3] = clock + later; vel[j] = (ex - p.x) * s; vel[j + 1] = vy; vel[j + 2] = (ez - p.z) * s; vel[j + 3] = tl;
		look[j] = rand() * .999 + (foil ? 1 : 0); look[j + 1] = vt; look[j + 2] = rand() * TAU; look[j + 3] = (rand() - .5) * (rand() < .25 ? .7 : .14); gone[i] = clock + later + tl + life * (.7 + rand() * .6); gen[i]++; busy = Math.max(busy, gone[i] + .4);
		if (!foil) { C.ids.push(i, gen[i]); C.n++; } return i;
	}
	const upload = (i, n) => { if (!n) return; const a = Math.min(n, CAP - i); for (const k in A) { dirty(k, i, a); if (n > a) dirty(k, 0, n - a); } };
	function begin(at) { // the first throw after a while, or one far from the last: counted from here, so that big numbers do not make the notes shake
		ready(); if (clock < busy && O.distanceToSquared(at) < 640000) return; O.copy(at); epoch += clock; clock = 0; busy = 0; head = top = 0; piles.clear(); flying.length = 0; mesh.position.copy(O);
	}
	// n notes away from p in direction yaw. shape: { R how far, r how near, up, wide: how far to the sides, over: seconds they leave in }
	function fan(G, p, yaw, n, shape, life) {
		begin(p); const i = head; for (let k = 0; k < n; k++) { const a = yaw + (rand() + rand() - 1) * shape.wide, d = shape.r + (shape.R - shape.r) * Math.pow(rand(), .8); note(G, p, .9 + rand() * shape.up, G.at.x + Math.sin(a) * d, G.at.z + Math.cos(a) * d, life, false, rand() * (shape.over || .05)); } upload(i, n);
	}
	// the money gun: a tight stream in direction (yaw, pitch), notes leaving over the last dt seconds
	function jet(G, p, yaw, pitch, n, R, wide, life, dt) {
		begin(p); const i = head, far = R * Math.max(.25, Math.cos(pitch)), up = Math.sin(pitch), hit = up < -.15 ? Math.max(1, (p.y - G.floor) / (-up - .15)) : 1e9; // aimed at the ground, there it goes; a little downwards still carries far
		for (let k = 0; k < n; k++) { const a = yaw + (rand() + rand() - 1) * wide, d = Math.min(far * (.18 + .82 * Math.sqrt(rand())), hit + 1 + rand() * 9); note(G, p, Math.min(G.flat ? 1.5 : 30, up * 15 * (.7 + rand() * .3) + .6 + rand() * 2.6), G.at.x + Math.sin(a) * d, G.at.z + Math.cos(a) * d, life, rand() < .03, -rand() * dt); } upload(i, n);
	}
	const spot = (R, f) => { const a = rand() * TAU, d = Math.sqrt(rand()) * R; return f(Math.sin(a) * d, Math.cos(a) * d); };
	function foil(G, p, n, R, up, life = 3) { begin(p); const i = head; for (let k = 0; k < n; k++) spot(R, (x, z) => note(G, p, 1 + rand() * up, p.x + x, p.z + z, life, true)); upload(i, n); }
	// a strap flies high, dist metres in direction yaw, and bursts there: its hundred notes come down over a circle of R. hook(at) is called when it does
	function strap(G, p, yaw, dist, R, high, life, hook) {
		begin(p); if (flying.length >= 96) return burst({ G, R, life }, p); const d = Math.min(dist, Math.max(0, G.reach(yaw) - .5)), T = .42 + high * .03 + d * .022, y = p.y + high * (.6 + rand() * .4);
		flying.push({ G, R, life, hook, p: p.clone(), t: 0, T, vx: (G.at.x + Math.sin(yaw) * d - p.x) / T, vz: (G.at.z + Math.cos(yaw) * d - p.z) / T, vy: 2 * (y - p.y) / T, s: rand() * 6, w: [(rand() - .5) * 16, (rand() - .5) * 9, (rand() - .5) * 16] }); // slowing down all the way up: it hangs still when it bursts
	}
	const strapAt = (s, o = P) => o.set(s.p.x + s.vx * s.t, s.p.y + s.vy * s.t * (1 - s.t / s.T / 2), s.p.z + s.vz * s.t);
	function burst(s, p) { const i = head; for (let k = 0; k < 114; k++) spot(s.R, (x, z) => note(s.G, p, -.4 + rand() * 3.6, p.x + x, p.z + z, k < 100 ? s.life : 3, k >= 100)); upload(i, 114); s.hook?.(p.clone()); }

	// ---------------------------------------------------------------- picking them up
	const lies = (i, g) => gen[i] === g && gone[i] > clock && clock > from[i * 4 + 3] + vel[i * 4 + 3];
	// the pile somebody at (x, z) runs for: near, big, and not already full of people
	function pile(x, y, z, max = 14) { let b = null, bd = 1e9; for (const C of piles.values()) { if (!C.n || Math.abs(C.y - y) > 2.5) continue; const d = Math.hypot(C.x - x, C.z - z); if (d > max) continue; const v = d + C.by * 2.5 - Math.min(C.n, 60) * .05 + rand() * 1.5; if (v < bd) { bd = v; b = C; } } return b; }
	// up to n notes off a pile; how many it really was
	function take(C, n) { let got = 0; const L = C.ids; for (let k = L.length - 2; k >= 0 && got < n; k -= 2) { const i = L[k], ok = lies(i, L[k + 1]); if (!ok && gen[i] === L[k + 1] && gone[i] > clock) continue; if (ok) { gone[i] = clock + rand() * .15; dirty('aGone', i); got++; } L.splice(k, 2); C.n--; } return got; } // splice: from the end, short
	const left = () => { let n = 0; for (const C of piles.values()) n += C.n; return n; };

	function update(dt) {
		if (!mesh || !mesh.visible && clock >= busy && !flying.length) return; clock += dt; uNow.value = clock;
		for (let i = flying.length - 1; i >= 0; i--) { const s = flying[i]; s.t += dt; if (s.t >= s.T) { s.t = s.T; flying.splice(i, 1); burst(s, strapAt(s, new V3())); } }
		straps.count = flying.length; straps.visible = flying.length > 0; if (flying.length) { flying.forEach((s, i) => { M.compose(strapAt(s), Q.setFromEuler(E.set(s.s + s.w[0] * s.t, s.s + s.w[1] * s.t, s.w[2] * s.t)), ONE); straps.setMatrixAt(i, M); }); straps.instanceMatrix.needsUpdate = true; }
		const on = clock < busy; mesh.visible = on; mesh.geometry.instanceCount = on ? top : 0; if (!on) piles.clear(); else if ((sweep -= dt) <= 0) { sweep = 2; for (const [k, C] of piles) { const L = C.ids; let w = 0; for (let q = 0; q < L.length; q += 2) if (gen[L[q]] === L[q + 1] && gone[L[q]] > clock) { L[w++] = L[q]; L[w++] = L[q + 1]; } L.length = w; C.n = w / 2; if (!w) piles.delete(k); } }
	}
	let sweep = 2;
	return { place, fan, jet, foil, strap, pile, take, left, update, get stack() { return ready().stack; }, get on() { return !!mesh?.visible; }, get count() { return top; }, get cap() { return CAP; }, get clock() { return clock; }, get flying() { return flying.length; }, get mesh() { return mesh; }, get piles() { return piles; }, now: () => epoch + clock };
}
