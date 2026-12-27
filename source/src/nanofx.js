// 아스트라페: everything that flies, flashes or grows around the suit. Lightning, loose nano grains, the spear, the shield, the darts,
// shock rings. Only pictures here; what they do to people and cars is in astrape.js, so the same pictures serve other players' suits.
import * as THREE from 'three';
import { gear } from './nanosuit.js';
import { nanoD, YEL_GLSL } from './nanoglsl.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), R = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
// adds light and leaves the picture's alpha alone (the ultra passes keep mirror strength there)
const LIGHT = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

// the colour of what is made next: 0 violet, 1 the yellow of the killing mode. Every effect keeps the colour it was made with
let TINT = 0; export const paint = v => { TINT = +v || 0; };
const yelU = () => ({ value: TINT }), Y = f => { const i = f.lastIndexOf('}'); return `uniform float uYel; ${YEL_GLSL} ${f.slice(0, i)} gl_FragColor.rgb = yel(gl_FragColor.rgb, uYel); }`; };

// ================================================================ lightning: ribbons that always face the camera, one draw call
export function createArcs(scene, N) {
	const g = new THREE.InstancedBufferGeometry(), A = new Float32Array(N * 4), B = new Float32Array(N * 4), C = new Float32Array(N * 3), attr = (n, a, s) => { const q = new THREE.InstancedBufferAttribute(a, s); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, q); return q; };
	g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 0], 3)); g.setIndex([0, 1, 2, 2, 1, 3]); const aA = attr('aA', A, 4), aB = attr('aB', B, 4), aC = attr('aC', C, 3), uT = { value: 0 }; C.fill(-9);
	const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uT },
		vertexShader: `attribute vec4 aA, aB; attribute vec3 aC; uniform float uT; varying vec2 vQ; varying float vK, vY;
			float h(float n) { return fract(sin(n * 91.7) * 43758.5); }
			void main() { vY = floor(aB.w / 100. + .001); float t = (uT - aC.x) / aC.y; if (t < 0. || t >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				vec3 a = (viewMatrix * vec4(aA.xyz, 1.)).xyz, b = (viewMatrix * vec4(aB.xyz, 1.)).xyz, d = b - a; vec3 s = cross(d, mix(a, b, .5)); s = length(s) > 1e-6 ? normalize(s) : vec3(1., 0., 0.);
				vec3 p = mix(a, b, position.y); float w = max(aA.w * 6., -p.z * .0042); p += s * position.x * w + normalize(d + 1e-5) * (position.y - .5) * w * .25;
				vQ = position.xy; vK = aC.z * (1. - t) * (.45 + .55 * step(.35, h(aB.w + floor(uT * 34.)))) * min(1., aA.w * 6. / w + .25); gl_Position = projectionMatrix * vec4(p, 1.); }`,
		fragmentShader: `varying vec2 vQ; varying float vK, vY; ${YEL_GLSL} void main() { float x = vQ.x * vQ.x, core = exp(-x * 46.), halo = exp(-x * 5.5) * (1. - x); gl_FragColor = vec4(yel(vec3(1., .86, 1.) * core * 7. + vec3(.36, .10, 1.) * halo * 1.5, vY) * vK, 0.); }`,
	})); m.frustumCulled = false; m.renderOrder = 7; m.userData.skip = true; m.visible = false; scene.add(m);
	let i = 0, last = -9, dirty = false;
	const seg = (a, b, w, life, k, delay) => { A.set([a.x, a.y, a.z, w], i * 4); B.set([b.x, b.y, b.z, R() * 50 + TINT * 100], i * 4); C.set([uT.value + delay, life, k], i * 3); i = (i + 1) % N; last = Math.max(last, uT.value + delay + life); dirty = true; };
	// from a to b: w half the width of the core in metres, jag how crooked, forks how many side branches
	function bolt(a, b, { w = .012, life = .16, k = 1, jag = .16, forks = 0, delay = 0, n = 0 } = {}) {
		const L = a.distanceTo(b); if (!(L > .01) || !(L < 3000)) return; n ||= clamp(Math.round(L / (w * 26)), 3, 18); const amp = L / n * jag * 3.2, pts = [a.clone()], d = b.clone().sub(a).divideScalar(L), o = new V3();
		for (let j = 1; j < n; j++) { const t = j / n; o.multiplyScalar(.55).add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(amp)); pts.push(a.clone().lerp(b, t).addScaledVector(o, Math.sin(t * Math.PI) ** .5)); } pts.push(b.clone());
		for (let j = 0; j < n; j++) seg(pts[j], pts[j + 1], w * (1 - .35 * j / n), life, k, delay);
		for (let f = 0; f < forks; f++) { const j = 1 + (R() * (n - 1) | 0), l = L * (.12 + R() * .22), e = pts[j].clone().addScaledVector(d, l * .7).add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(l * 1.1)); bolt(pts[j], e, { w: w * .5, life: life * .8, k: k * .6, jag, delay }); }
	}
	return { bolt, mesh: m, tick(dt) { uT.value += dt; if (uT.value > 5000) { uT.value -= 5000; last -= 5000; for (let j = 0; j < N; j++) C[j * 3] -= 5000; dirty = true; } m.visible = uT.value < last; if (dirty) { dirty = false; aA.needsUpdate = aB.needsUpdate = aC.needsUpdate = true; } } };
}

// ================================================================ ribbons behind the blade tips in flight: n strips of K points, one draw call
export function createTrails(scene, n, K = 26) {
	const g = new THREE.BufferGeometry(), P = new Float32Array(n * K * 6), N = new Float32Array(n * K * 6), A = new Float32Array(n * K * 4), idx = []; for (let s = 0; s < n; s++) for (let i = 0; i < K - 1; i++) { const a = (s * K + i) * 2; idx.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
	const at = (k, a, z) => { const q = new THREE.BufferAttribute(a, z); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); return q; }, aP = at('position', P, 3), aN = at('aD', N, 3), aA = at('aA', A, 2); g.setIndex(idx);
	const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU() }, vertexShader: 'attribute vec3 aD; attribute vec2 aA; varying vec2 vA; void main() { vec4 q = viewMatrix * vec4(position, 1.); vec3 d = (viewMatrix * vec4(aD, 0.)).xyz, s = cross(d, q.xyz); float l = length(s); s = l > 1e-5 ? s / l : vec3(0.); float w = max(.055 * (1. - .5 * abs(aA.y)), -q.z * .0022); q.xyz += s * sign(aA.x) * w; vA = vec2(sign(aA.x), aA.y); gl_Position = projectionMatrix * q; }',
		fragmentShader: Y('varying vec2 vA; void main() { float x = vA.x * vA.x, k = max(0., vA.y); gl_FragColor = vec4((vec3(1., .88, 1.) * exp(-x * 26.) * 2.4 * k + vec3(.38, .12, 1.) * exp(-x * 4.) * (1. - x) * .9) * k * k, 0.); }') })); m.frustumCulled = false; m.renderOrder = 6; m.userData.skip = true; m.visible = false; scene.add(m);
	const pts = Array.from({ length: n }, () => []);
	return { mesh: m, hue(v) { m.material.uniforms.uYel.value = v; }, add(s, p, k) { const L = pts[s], a = L[0]; if (a && a.p.distanceToSquared(p) < .02) { a.k = Math.max(a.k, k); return; } L.unshift({ p: p.clone(), k }); if (L.length > K) L.pop(); }, tick(dt, fade = 2.6) {
		let any = false; pts.forEach((L, s) => { for (const q of L) q.k = Math.max(0, q.k - dt * fade); while (L.length && L[L.length - 1].k <= 0) L.pop(); if (L.length > 1) any = true; for (let i = 0; i < K; i++) { const q = L[Math.min(i, L.length - 1)], b = L[Math.min(i + 1, L.length - 1)], a = L[Math.max(0, Math.min(i, L.length - 1) - 1)], o = (s * K + i) * 2, k = q && i < L.length ? q.k : 0; for (const j of [0, 1]) { const e = (o + j) * 3; if (q) { P[e] = q.p.x; P[e + 1] = q.p.y; P[e + 2] = q.p.z; N[e] = a.p.x - b.p.x; N[e + 1] = a.p.y - b.p.y; N[e + 2] = a.p.z - b.p.z; } A[(o + j) * 2] = j ? 1 : -1; A[(o + j) * 2 + 1] = k; } } });
		m.visible = any; if (any) aP.needsUpdate = aN.needsUpdate = aA.needsUpdate = true; }, free() { m.removeFromParent(); g.dispose(); m.material.dispose(); } };
}

// ================================================================ loose grains: where the front runs, a swarm of splinters flies in from the spine and settles
const GMAT = { m: null, y: { value: 0 } }, GGEO = { g: null };
function splinters(scene, N) { // black metal grains, three in ten carry a violet spark
	if (!GMAT.m) { const mat = GMAT.m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .95, roughness: .28 }); mat.userData.noMatFx = true;
		mat.onBeforeCompile = s => { s.uniforms.uYel = GMAT.y; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uYel; ' + YEL_GLSL).replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif (diffuseColor.b > 1.) { totalEmissiveRadiance += yel(diffuseColor.rgb, uYel); diffuseColor.rgb = vec3(.1); }'); }; mat.customProgramCacheKey = () => 'nanograin'; GGEO.g = new THREE.OctahedronGeometry(1, 0).scale(1, .32, .55); }
	const m = new THREE.InstancedMesh(GGEO.g, GMAT.m, N); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; m.userData.skip = true; scene.add(m);
	const c = new THREE.Color(); for (let i = 0; i < N; i++) m.setColorAt(i, R() < .3 ? c.setRGB(1.6, .5, 3.6) : c.setScalar(.12 + R() * .3)); return m;
}
export const grainHue = v => { GMAT.y.value = v; };
// grains on their way: to a shield, a weapon or a drone that forms, to a hole that closes, or thrown off by a hit
export function createFlow(scene, N) {
	const m = splinters(scene, N), L = [], M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(), to = new V3(); let time = 0;
	const jit = k => new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(k * 2), room = n => Math.max(0, Math.min(n, N - L.length));
	return {
		// from: a point or a function giving one per grain; to: a function writing where it is now into its argument (it may move); area: how far round that point they land
		to(from, to, n, { life = .45, area = .12, bend = .35, size = 1, delay = .25 } = {}) { for (let i = room(n); i--;) L.push({ a: typeof from === 'function' ? from() : from.clone().add(jit(.12)), to, o: jit(area), b: jit(bend), t: -R() * delay, life: life * (.7 + R() * .6), z: (.006 + R() * R() * .016) * size, r: R() * 6.28 }); },
		// thrown off, falling down
		off(at, dir, n, { speed = 4, size = 1, life = .9 } = {}) { for (let i = room(n); i--;) { const v = jit(1).normalize().multiplyScalar(speed * (.3 + R() * .8)); if (dir) v.addScaledVector(dir, speed * .7); L.push({ a: typeof at === 'function' ? at() : at.clone().add(jit(.08)), v, t: 0, life: life * (.6 + R() * .7), z: (.006 + R() * R() * .016) * size, r: R() * 6.28 }); } },
		get count() { return L.length; }, clear() { L.length = 0; m.visible = false; },
		tick(dt) {
			time += dt; let k = 0; for (let i = L.length - 1; i >= 0; i--) { const g = L[i]; if ((g.t += dt) >= g.life) { L[i] = L[L.length - 1]; L.pop(); } }
			for (const g of L) { if (g.t < 0) continue; const u = g.t / g.life; let z = g.z * Math.min(1, u * 8);
				if (g.to) { const f = u * u * (3 - 2 * u); p.copy(g.a).lerp(g.to(to).add(g.o), f).addScaledVector(g.b, Math.sin(u * Math.PI)); p.y += Math.sin(time * 9 + g.r) * .02 * (1 - f); z *= Math.min(1, (1 - u) * 6 + .15); }
				else { p.copy(g.a).addScaledVector(g.v, g.t); p.y -= 4.5 * g.t * g.t; z *= Math.min(1, (1 - u) * 3); }
				m.setMatrixAt(k++, M.compose(p, q.setFromEuler(e.set(time * 7 + g.r, time * 5 + g.r * 2, g.r)), s.setScalar(z)));
			}
			m.count = k; m.visible = k > 0; if (k) m.instanceMatrix.needsUpdate = true;
		},
	};
}
export function createGrains(scene, N) {
	const m = splinters(scene, N);
	const M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3(), n = new V3(), w = new V3(), bones = new Map(); let pts = null, of = null;
	function sample(suit) { // spots all over the body, spread by area
		const A = suit.body, T = A.all, cum = []; let sum = 0; const u = new V3(), v = new V3(); for (const t of T) cum.push(sum += u.subVectors(t[1], t[0]).cross(v.subVectors(t[2], t[0])).length());
		pts = []; of = A; for (let i = 0; i < N; i++) { const x = R() * sum; let a = 0, b = cum.length - 1; while (a < b) { const k = a + b >> 1; if (cum[k] < x) a = k + 1; else b = k; } const t = T[a]; let f = R(), h = R(); if (f + h > 1) { f = 1 - f; h = 1 - h; } const P = t[0].clone().addScaledVector(u.subVectors(t[1], t[0]), f).addScaledVector(v.subVectors(t[2], t[0]), h), nn = u.subVectors(t[1], t[0]).cross(v.subVectors(t[2], t[0])).normalize().clone(); if (nn.z * (P.z + .02) + nn.x * P.x < 0) nn.negate(); pts.push({ P, n: nn, b: t[3], d: nanoD(P.x, P.y, P.z, A.B) - .02 + R() * .16, r: R() * 6.28, z: .0035 + R() * R() * .010 }); }
	}
	return {
		mesh: m, hide() { m.visible = false; },
		// front: how far it is, into: true while the suit closes
		show(suit, front, into, time) {
			if (!suit.body) { m.visible = false; return; } if (of !== suit.body) sample(suit); bones.clear(); let k = 0;
			for (const o of pts) {
				const f = clamp((front - o.d + (into ? .22 : .03)) / (into ? .30 : .42), 0, 1); if (f <= 0 || f >= 1) continue; let B = bones.get(o.b); if (!B) bones.set(o.b, B = suit.world(o.b, new THREE.Matrix4()));
				const u = 1 - f, sw = Math.sin(f * Math.PI); p.copy(o.P).addScaledVector(o.n, .012 + (into ? .20 * u * u + .05 * sw : .42 * u + .05)); p.x *= 1 - (into ? .42 * u : 0); p.y += into ? (1.28 - o.P.y) * .22 * u : 0;
				p.applyMatrix4(B); w.set(Math.sin(time * 5 + o.r * 3), Math.cos(time * 4 + o.r * 5), Math.sin(time * 6 + o.r * 7)).multiplyScalar((into ? .05 : .13) * u); p.add(w); if (!into) p.y += u * u * .45;
				m.setMatrixAt(k++, M.compose(p, q.setFromEuler(e.set(time * 7 + o.r, time * 5 + o.r * 2, o.r)), s.setScalar(o.z * Math.min(1, sw * 2.2)))); // where it lands it has become part of the plate
			}
			m.count = k; m.visible = k > 0; if (k) m.instanceMatrix.needsUpdate = true;
		},
	};
}

// ================================================================ solid things made of the same metal. kind: 0 metal, 3 light
function solid(list) { // list of [a, b, c, edge a, edge b, edge c, kind], a b c = [x, y, z]
	const pos = [], S = []; for (const [a, b, c, ea, eb, ec, k = 0] of list) for (const [p, e] of [[a, ea], [b, eb], [c, ec]]) { pos.push(...p); S.push(.1, e, .83, k); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 4)); g.computeVertexNormals(); return g;
}
// a body of rings along z, each [z, half width, half height], as an eight-sided shape; light: rings from .. to glow
function lathe(rings, light = []) {
	const L = [], ring = ([z, w, h]) => Array.from({ length: 8 }, (_, i) => { const a = (i + .5) / 8 * 6.2832; return [Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.25) * w, Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.25) * h, z]; });
	for (let i = 0; i < rings.length - 1; i++) { const a = ring(rings[i]), b = ring(rings[i + 1]), k = light.includes(i) ? 3 : 0; for (let j = 0; j < 8; j++) { const n = (j + 1) % 8, e = j % 2 ? .22 : .0; L.push([a[j], a[n], b[n], e, e, e, k], [a[j], b[n], b[j], e, e, e, k]); } }
	return L;
}
function spearGeo() { // z ahead: a bent blade like a frozen stroke of lightning, a glowing split along it, a thin shaft
	const L = lathe([[-.95, .002, .002], [-.80, .013, .013], [-.10, .011, .011], [-.06, .024, .020], [.06, .028, .022], [.10, .012, .012]], [3]);
	const blade = (P, th) => { const c = P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]); for (const s of [1, -1]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], A = [a[0], 0, a[1]], B = [b[0], 0, b[1]], A1 = [lerp(a[0], c[0], .3), s * th, lerp(a[1], c[1], .3)], B1 = [lerp(b[0], c[0], .3), s * th, lerp(b[1], c[1], .3)], M = [c[0], s * th * 1.15, c[1]]; const f = (x, y, z, e) => L.push(s > 0 ? [x, z, y, ...e] : [x, y, z, ...e]); f(A, B, B1, [0, 0, 1, 0]); f(A, B1, A1, [0, 1, 1, 0]); f(A1, B1, M, [2, 2, 2, 0]); } };
	blade([[.012, .08], [.070, .20], [.028, .42], [.052, .47], [.006, .98], [.010, .50], [.004, .44]], .010); blade([[-.012, .08], [-.004, .44], [.0, .50], [-.0, .86], [-.046, .40], [-.026, .36], [-.060, .16]], .010);
	const slit = [[.003, .12], [.012, .30], [-.003, .44], [.008, .52], [.003, .80]]; for (let i = 0; i < slit.length - 1; i++) for (const s of [1, -1]) { const [a, b] = [slit[i], slit[i + 1]], w = .0045, y = s * .0135; L.push([[a[0] - w, y, a[1]], [a[0] + w, y, a[1]], [b[0] + w, y, b[1]], 2, 2, 2, 3], [[a[0] - w, y, a[1]], [b[0] + w, y, b[1]], [b[0] - w, y, b[1]], 2, 2, 2, 3]); }
	return solid(L);
}
function dartGeo() { const L = lathe([[-.13, .010, .010], [-.12, .018, .016], [.02, .021, .017], [.07, .014, .011], [.17, .001, .001]], [0]); for (const [x, y] of [[1, .5], [-1, .5], [1, -.5], [-1, -.5]]) L.push([[x * .012, y * .016, -.02], [x * .052, y * .070, -.13], [x * .014, y * .020, -.12], 0, .8, 0, 0]); return solid(L); }
// the shield: a frame of six-sided cells round an open middle one can look through
function cellGeo() {
	const L = [], P = (r, z) => Array.from({ length: 6 }, (_, i) => { const a = (i + .5) / 6 * 6.2832; return [Math.cos(a) * r, Math.sin(a) * r, z]; }), O = P(.150, 0), T = P(.143, .012), I = P(.112, .012), D = P(.106, .002), U = P(.150, -.010), G = P(.099, .002);
	for (let i = 0; i < 6; i++) { const n = (i + 1) % 6, quad = (A, B, a, b, k = 0) => L.push([A[i], A[n], B[n], a, a, b, k], [A[i], B[n], B[i], a, b, b, k]); quad(U, O, -.5, 0); quad(O, T, 0, 1); quad(T, I, 1.6, 1.6); quad(I, D, 1, .4); quad(D, G, 2, 2, 3); }
	return solid(L);
}
function droneGeo() { // z ahead: a flat splinter with a slit of light and two bent blades, no round eye
	const L = lathe([[-.20, .004, .004], [-.15, .045, .022], [.02, .070, .030], [.10, .050, .022], [.24, .003, .003]], [3]);
	for (const x of [1, -1]) for (const s of [1, -1]) { const y = s * .006; L.push([[x * .05, y, .04], [x * .25, 0, -.06], [x * .05, y, -.09], 0, .22, 0, 0], [[x * .25, 0, -.06], [x * .19, 0, -.26], [x * .15, y, -.075], .22, .22, 0, 0]); L.push([[x * .07, y * 1.6, -.035], [x * .20, y * 1.2, -.075], [x * .19, y * 1.2, -.10], 2, 2, 2, 3]); }
	return solid(L);
}
const CELLS = []; for (let q = -2; q <= 2; q++) for (let r = -2; r <= 2; r++) if (Math.abs(q + r) <= 2) { const x = .268 * (q + r / 2), y = .232 * r; CELLS.push([x, y, Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r))]); }
export function createKit(scene, arcs, mobile) {
	const mat = gear(), metals = [mat], mats = v => metals[+v || 0] ||= gear(+v || 0), once = {}, geo = (k, f) => once[k] ||= f(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new V3(), p = new V3();
	const mesh = (k, f) => { const o = new THREE.Mesh(geo(k, f), mats(TINT)); o.castShadow = true; o.frustumCulled = false; o.userData.skip = true; o.visible = false; scene.add(o); return o; };
	const veil = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uT: { value: 0 } }, vertexShader: 'varying vec2 vQ; varying float vI; void main() { vQ = position.xy / .106; vI = instanceMatrix[0].x; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: Y('uniform float uT; varying vec2 vQ; varying float vI; void main() { float r = length(vQ), k = .05 + .32 * pow(r, 5.) + .05 * sin(vQ.y * 40. - uT * 9.); gl_FragColor = vec4(vec3(.36, .12, 1.) * k * vI, 0.); }') });
	const ringG = new THREE.PlaneGeometry(2, 2), rings = Array.from({ length: 6 }, () => { const o = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uK: { value: 1 }, uB: { value: 1 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: Y('uniform float uK, uB; varying vec2 vQ; void main() { float r = length(vQ), a = atan(vQ.y, vQ.x), j = sin(a * 9. + uK * 8.) * sin(a * 23. - uK * 14.) * .03, w = .03 + .09 * uK, x = (r - .84 + j) / w, k = exp(-x * x) + exp(-x * x * 16.) * 1.6 + .13 * smoothstep(.2, .84, r) * step(r, .84); gl_FragColor = vec4(vec3(.40, .15, 1.) * k * (1. - uK) * uB * 2.2 * step(r, 1.), 0.); }') })); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; o.userData.skip = true; scene.add(o); return { o, t: 9, life: 1, r: 1 }; });
	// a flash that faces the camera; cracks in the ground that glow, cool down and stay a while as a scorch; the sweep of a blade
	const pool = (n, make) => Array.from({ length: n }, () => { const o = make(); o.frustumCulled = false; o.visible = false; o.userData.skip = true; scene.add(o); return { o, t: 9, life: 1, r: 1 }; }), next = L => L.reduce((a, c) => c.t / c.life > a.t / a.life ? c : a);
	const flashes = pool(mobile ? 6 : 12, () => { const o = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uK: { value: 0 }, uS: { value: 0 }, uR: { value: 1 } }, vertexShader: 'uniform float uR; varying vec2 vQ; varying float vN; void main() { vQ = position.xy; vec4 q = modelViewMatrix * vec4(0., 0., 0., 1.); float l = max(.1, length(q.xyz)), R = min(uR, l * .6); vN = mix(.16, 1., smoothstep(.6, 3., l / uR)); /* never a white screen from close by */ q.xy += position.xy * R; q.z += min(R * .5, -q.z * .4); gl_Position = projectionMatrix * q; }',
		fragmentShader: Y('uniform float uK, uS; varying vec2 vQ; varying float vN; float h(float n) { return fract(sin(n * 91.7 + uS) * 43758.5); } void main() { float r = length(vQ), a = atan(vQ.y, vQ.x) * 2.86, i = floor(a), s = mix(h(i), h(i + 1.), smoothstep(0., 1., fract(a))), k = 1. - uK; float core = exp(-r * r * (18. + 40. * uK)) * 5., ray = pow(max(0., 1. - r / (.35 + .65 * s)), 2.) * (.25 + s * s * 1.6), halo = exp(-r * r * 5.) * (1. - smoothstep(.8, 1., r)); gl_FragColor = vec4((vec3(1., .9, 1.) * core + vec3(.52, .20, 1.) * (ray * 1.8 + halo * .8)) * k * k * vN, 0.); }') })); o.renderOrder = 8; return o; });
	const GROUND = { ...LIGHT, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 };
	const cracks = pool(mobile ? 4 : 8, () => { const o = new THREE.Mesh(ringG, new THREE.ShaderMaterial({ ...GROUND, uniforms: { uYel: yelU(), uT: { value: 0 }, uS: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
		fragmentShader: Y(`uniform float uT, uS; varying vec2 vQ; vec2 h2(vec2 p) { p += uS; return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453); }
			vec2 hw(vec2 p) { return h2(vec2(mod(p.x, 13.), p.y)); } // round the circle without a seam
			float edge(vec2 x) { vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)), r = g + hw(n + g) - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(float(i), float(j)), r = g + hw(n + g) - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }
			void main() { float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x) + (abs(fract(r * 2.7 + uS * .37) - .5) - .25) * .30 + (abs(fract(r * 7.3) - .5) - .25) * .10; float e = edge(vec2(a * 2.069, r * 2.1)) * max(r, .05), w = .020 * (1.3 - r), reach = 1. - smoothstep(.35, .55 + .45 * h2(vec2(floor(a * 3.2), 3.)).x, r), run = smoothstep(r, r + .12, uT * 7.), line = (1. - smoothstep(w * .35, w, e)) * reach * run;
				float hot = exp(-uT * 1.7), fade = 1. - smoothstep(5., 8., uT), scorch = exp(-r * r * 5.) * .55 + exp(-pow(abs(r - .5) * 5., 2.)) * .12; float dark = clamp(max(scorch * min(1., uT * 5. + .2), line * .85), 0., 1.) * fade; vec3 glow = mix(vec3(.42, .13, 1.), vec3(1., .85, 1.), hot * line) * line * hot * 5. + vec3(.36, .10, 1.) * exp(-r * r * 7.) * hot * .8; gl_FragColor = vec4(vec3(.012, .010, .016) * dark + glow, dark * .82); }`) })); o.renderOrder = 2; o.rotation.x = -Math.PI / 2; return o; });
	const slashes = pool(3, () => { const g = new THREE.RingGeometry(.45, 1, 40, 1, -1.35, 2.7); const o = new THREE.Mesh(g, new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uK: { value: 0 }, uD: { value: 1 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: Y('uniform float uK, uD; varying vec2 vQ; void main() { float r = length(vQ), a = atan(vQ.y, vQ.x) * uD, head = mix(-1.5, 2.4, uK), t = (head - a) / 2.4, k = step(0., t) * pow(max(0., 1. - t), 2.), rim = smoothstep(.45, .98, r) * (1. - smoothstep(.985, 1., r)), line = exp(-pow(abs(r - .955) * 34., 2.)); gl_FragColor = vec4((vec3(.42, .14, 1.) * rim * rim * 1.3 + vec3(1., .88, 1.) * line * 3.2) * k * (1. - uK * uK), 0.); }') })); o.renderOrder = 7; return o; });
	const poolG = () => new THREE.ShaderMaterial({ ...LIGHT, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, uniforms: { uYel: yelU(), uB: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: Y('uniform float uB; varying vec2 vQ; void main() { float r = dot(vQ, vQ); gl_FragColor = vec4(vec3(.30, .10, .95) * (exp(-r * 5.) * (1. - smoothstep(.6, 1., r))) * uB, 0.); }') });
	let darts = null; const DN = 24;
	const dome = () => new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uT: { value: 0 }, uK: { value: 0 }, uHit: { value: new THREE.Vector4(0, 1, 0, 0) }, uTight: { value: 0 } },
		vertexShader: 'varying vec3 vN, vE; void main() { vN = normalize(position); vec4 q = modelViewMatrix * vec4(position, 1.); vE = normalize(-q.xyz); vN = normalize(position); gl_Position = projectionMatrix * q; vE = (inverse(modelViewMatrix) * vec4(vE, 0.)).xyz; }',
		fragmentShader: Y(`uniform float uT, uK, uTight; uniform vec4 uHit; varying vec3 vN, vE;
			float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(.5, .8660254)), p.x); }
			void main() { vec3 n = normalize(vN); vec2 u = vec2(atan(n.x, n.z) * 3.8197, asin(clamp(n.y, -1., 1.)) * 4.2), r = vec2(1., 1.7320508), a = mod(u, r) - r * .5, b = mod(u - r * .5, r) - r * .5, g = dot(a, a) < dot(b, b) ? a : b;
				float e = smoothstep(.40, .5, hex(g)), f = 1. - abs(dot(n, normalize(vE))), y = n.y * .5 + .5, on = smoothstep(uK * 1.2 - .02, uK * 1.2 - .10, y), rim = exp(-pow(abs(y - uK * 1.2 + .05) * 16., 2.)) * step(uK, .98), hit = exp(-pow(acos(clamp(dot(n, uHit.xyz), -1., 1.)) * 2.2, 2.)) * uHit.w;
				float k = on * (.02 + .50 * f * f * f + e * (.11 + .5 * f + 1.6 * hit) + .5 * hit) + rim * 1.4; gl_FragColor = vec4(vec3(.36, .12, 1.) * k, 0.); }`) });
	return {
		mat, mats, CELLS,
		// a lump torn out of the road for the chain to hold: rough stone with light in its cracks
		rock() { const o = new THREE.Mesh(geo('rock', () => { const g = new THREE.IcosahedronGeometry(.62, 1), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = .78 + .34 * Math.abs(Math.sin(x * 7.1 + y * 3.3) * Math.cos(z * 6.7 - y * 5.1)); P.setXYZ(i, x * k * 1.25, y * k * .85, z * k); } g.computeVertexNormals(); return g; }), once.rockM ||= new THREE.MeshStandardMaterial({ color: 0x4b484f, roughness: .95, metalness: 0, flatShading: true, emissive: 0x180a30, emissiveIntensity: .8 })); o.castShadow = true; scene.add(o); return o; },
		// a column of lightning from the sky, r wide; the storm that covers the sky, r wide. set(how bright, time)
		pillar(at, r) { const m = new THREE.ShaderMaterial({ ...LIGHT, uniforms: { uYel: yelU(), uB: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 vU; varying vec3 vN, vE; void main() { vU = uv; vN = normalize(normalMatrix * normal); vec4 q = modelViewMatrix * vec4(position, 1.); vE = normalize(-q.xyz); gl_Position = projectionMatrix * q; }', fragmentShader: Y('uniform float uB, uT; varying vec2 vU; varying vec3 vN, vE; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); } void main() { float f = abs(dot(normalize(vN), normalize(vE))), s = n(vec2(floor(vU.x * 18.) , vU.y * 9. + uT * 14.)) * .5 + n(vec2(vU.x * 40., vU.y * 30. + uT * 22.)) * .5, v = 1. - abs(n(vec2(vU.x * 9., vU.y * 14. + uT * 9.)) - .5) * 9.; float top = smoothstep(1., .72, vU.y); gl_FragColor = vec4((vec3(.40, .13, 1.) * (.25 + s) * f * 1.3 + vec3(1., .86, 1.) * (pow(f, 5.) * 1.6 + max(0., v) * .9)) * uB * top, 0.); }') });
			const H = 170, o = new THREE.Mesh(geo('pillar', () => new THREE.CylinderGeometry(1, 1, 1, 28, 1, true).translate(0, .5, 0)), m); o.position.copy(at); o.scale.set(r, H, r); o.frustumCulled = false; o.renderOrder = 6; o.userData.skip = true; scene.add(o); return { o, set(b, t, w = 1) { m.uniforms.uB.value = b; m.uniforms.uT.value = t; o.scale.set(r * w, H, r * w); o.visible = b > .01; }, free() { o.removeFromParent(); m.dispose(); } }; },
		storm(at, r) { const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uYel: yelU(), uB: { value: 0 }, uT: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y, -.16 * dot(position.xy, position.xy), 1.); }', fragmentShader: `uniform float uB, uT; varying vec2 vQ; ${YEL_GLSL} uniform float uYel; float h(vec2 p) { return fract(sin(dot(p, vec2(12.98, 78.23))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
			void main() { float r = length(vQ); if (r > 1.) discard; float a = atan(vQ.y, vQ.x), w = a + 1.6 * (1. - r) + uT * .12; vec2 q = vec2(cos(w), sin(w)) * r * 7.; float c = n(q) * .55 + n(q * 2.3 + uT * .2) * .3 + n(q * 5.1 - uT * .3) * .15, v = 1. - abs(n(q * 1.7 + uT * .35) - .5) * 14., g = smoothstep(.35, .75, n(q * .8 + floor(uT * 2.2) * 3.7)); vec3 glow = yel(vec3(.36, .12, 1.) * (max(0., v) * 1.5 * g + smoothstep(.45, .9, c) * g * .45), uYel); float al = smoothstep(1., .62, r) * uB; gl_FragColor = vec4(mix(vec3(.012), vec3(.05, .046, .05), c) + glow, al * (.55 + .45 * c)); }` });
			const o = new THREE.Mesh(geo('storm', () => new THREE.RingGeometry(.001, 1, 48, 8)), m); o.rotation.x = -Math.PI / 2; o.position.copy(at); o.scale.set(r, r, r); o.frustumCulled = false; o.renderOrder = 4; o.userData.skip = true; scene.add(o); return { o, set(b, t) { m.uniforms.uB.value = b; m.uniforms.uT.value = t; o.visible = b > .01; }, free() { o.removeFromParent(); m.dispose(); } }; },
		spear: () => mesh('spear', spearGeo),
		shield() {
			const g = new THREE.Group(), m = new THREE.InstancedMesh(geo('cell', cellGeo), mat, CELLS.length), v = new THREE.InstancedMesh(geo('veil', () => new THREE.CircleGeometry(.106, 6, Math.PI / 6)), veil, CELLS.length); for (const o of [m, v]) { o.frustumCulled = false; o.userData.skip = true; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(o); } v.renderOrder = 6; g.visible = false; scene.add(g);
			// k: 0 gone .. 1 closed; it grows cell by cell from the hand and is bent round its owner
			return { g, set(k, time) { g.visible = k > .01; if (!g.visible) return; veil.uniforms.uYel.value = TINT; m.material = mats(TINT); veil.uniforms.uT.value = time; CELLS.forEach(([x, y, r], i) => { const f = smooth(r * .24, r * .24 + .45, k), a = x * .62, b = -y * .5; m.setMatrixAt(i, M.compose(p.set(Math.sin(a) / .62, y, (Math.cos(a) - 1) / .62 - y * y * .25 + (1 - f) * -.12), q.setFromEuler(e.set(b, a, (1 - f) * 2)), s.setScalar(Math.max(.001, f)))); v.setMatrixAt(i, M); }); m.instanceMatrix.needsUpdate = v.instanceMatrix.needsUpdate = true; }, free() { g.removeFromParent(); m.dispose(); v.dispose(); } };
		},
		drone: () => { const o = mesh('drone', droneGeo); return o; },
		// all round the body. k: 0 gone .. 1 closed, it climbs from the feet
		dome() { const o = new THREE.Mesh(geo('dome', () => new THREE.SphereGeometry(1, 32, 20)), dome()), U = o.material.uniforms, n = new V3(); o.frustumCulled = false; o.visible = false; o.renderOrder = 6; o.userData.skip = true; scene.add(o); return { o, hit(at) { n.copy(at).sub(o.position).normalize(); U.uHit.value.set(n.x, n.y, n.z, 1); }, set(k, time, dt) { o.visible = k > .01; U.uK.value = k; U.uYel.value = TINT; U.uT.value = time; U.uHit.value.w *= Math.exp(-6 * dt); }, free() { o.removeFromParent(); o.material.dispose(); } }; },
		darts(list) { // list of { p, d }
			if (!darts) { if (!list.length) return; darts = new THREE.InstancedMesh(geo('dart', dartGeo), mat, DN); darts.frustumCulled = false; darts.userData.skip = true; scene.add(darts); }
			darts.material = mats(TINT); darts.count = Math.min(DN, list.length); darts.visible = darts.count > 0; for (let i = 0; i < darts.count; i++) darts.setMatrixAt(i, M.compose(list[i].p, q.setFromUnitVectors(s.set(0, 0, 1), list[i].d), p.set(1.6, 1.6, 1.6))); darts.instanceMatrix.needsUpdate = true;
		},
		ring(at, r, { life = .55, n = UP, b = 1 } = {}) { const o = rings.reduce((a, c) => c.t / c.life > a.t / a.life ? c : a); Object.assign(o, { t: 0, life, r }); o.o.position.copy(at); o.o.quaternion.setFromUnitVectors(s.set(0, 0, 1), n); o.o.material.uniforms.uB.value = b; o.o.material.uniforms.uYel.value = TINT; o.o.visible = true; o.o.scale.setScalar(.01); },
		flash(at, r, life = .22) { const q = next(flashes); Object.assign(q, { t: 0, life }); q.o.position.copy(at); const U = q.o.material.uniforms; U.uR.value = r; U.uS.value = R() * 60; U.uK.value = 0; U.uYel.value = TINT; q.o.visible = true; },
		crack(at, r) { const q = next(cracks); Object.assign(q, { t: 0, life: 8 }); q.o.position.copy(at); q.o.rotation.z = R() * 6.28; q.o.scale.setScalar(r); q.o.material.uniforms.uS.value = Math.floor(R() * 90); q.o.material.uniforms.uT.value = 0; q.o.material.uniforms.uYel.value = TINT; q.o.visible = true; },
		// f forwards, side 1 or -1: which way it is drawn; tilt: how steep
		slash(at, f, side, tilt, r = 2.5) { const q = next(slashes), x = new V3(f.x, f.y, f.z).normalize(), y = new V3(f.z, 0, -f.x).normalize().multiplyScalar(-1); y.applyAxisAngle(x, tilt); q.o.quaternion.setFromRotationMatrix(M.makeBasis(x, y, new V3().crossVectors(x, y))); Object.assign(q, { t: 0, life: .26 }); q.o.position.copy(at); q.o.scale.setScalar(r); q.o.material.uniforms.uD.value = side; q.o.material.uniforms.uK.value = 0; q.o.material.uniforms.uYel.value = TINT; q.o.visible = true; },
		// the violet light the seams throw on the ground
		pool() { const o = new THREE.Mesh(ringG, poolG()); o.rotation.x = -Math.PI / 2; o.frustumCulled = false; o.renderOrder = 2; o.userData.skip = true; o.visible = false; scene.add(o); return { o, hue(v) { o.material.uniforms.uYel.value = v; }, set(p, y, k, r) { o.visible = k > .01; o.position.set(p.x, y + .035, p.z); o.scale.setScalar(r); o.material.uniforms.uB.value = k; }, free() { o.removeFromParent(); o.material.dispose(); } }; },
		// lightning thrown out of one point over whatever is near: the picture of every hit
		burst(at, r, ground, big = 1) { const n = Math.round((mobile ? 5 : 9) * big); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R() * .6, l = r * (.45 + R() * .6), b = new V3(at.x + Math.cos(a) * l, at.y + R() * r * .5, at.z + Math.sin(a) * l); if (R() < .7) b.y = ground(b.x, b.z) + .05; arcs.bolt(at, b, { w: .014 * big, life: .18 + R() * .22, jag: .2, forks: 1, delay: R() * .09 }); } },
		tick(dt) {
			for (const [L, n] of [[flashes, 'uK'], [slashes, 'uK'], [cracks, 'uT']]) for (const q of L) if (q.o.visible) { q.t += dt; if (q.t >= q.life) { q.o.visible = false; continue; } q.o.material.uniforms[n].value = n === 'uT' ? q.t : q.t / q.life; }
			for (const q of rings) if (q.o.visible) { q.t += dt; const k = q.t / q.life; if (k >= 1) { q.o.visible = false; continue; } q.o.material.uniforms.uK.value = k; q.o.scale.setScalar(q.r * (1 - (1 - k) ** 2.6)); } },
	};
}
