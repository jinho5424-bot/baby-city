// The luggage space of cars: the lid is cut out of the body the moment it opens, like the doors in cardoors.js (which calls this for the keys T
// and U), and a lined box with a floor stands behind it. What lies on the floor comes from arms.js.
// Kinds: deck (a boot lid), gate (with the rear window, hinged at the roof), side (one door hinged at its right), barn (two halves), front
// (engine in the middle: the boot is under the bonnet), bed (an open load bed, nothing to cut).
// z: where the lid begins, w: half its width, y: its lower edge, r: how round the corners are, deep: how far the box goes on beyond z,
// floor: height of the floor. All in metres in the car's own space, +z forward.
import * as THREE from 'three';

const LIDS = {
	sedan: { t: 'deck', z: -1.9, w: .54, y: .72, floor: .42, deep: .45 }, sport: { t: 'deck', z: -1.75, w: .52, y: .72, floor: .42, deep: .3 }, luxury: { t: 'deck', z: -1.97, w: .5, y: .66, floor: .54, deep: .5 },
	retro: { t: 'deck', z: -1.56, w: .55, y: .74, floor: .4, deep: .2 }, roadster: { t: 'deck', z: -1.42, w: .5, y: .7, floor: .42, deep: .1 }, zcoupe: { t: 'deck', z: -1.6, w: .67, y: .72, floor: .42, deep: .2 },
	legend: { t: 'deck', z: -1.62, w: .67, y: .74, floor: .42, deep: .2, d: .13 }, haetae: { t: 'deck', z: -1.92, w: .6, y: .74, floor: .45, deep: .4 },
	hatch: { t: 'gate', z: -1.6, w: .6, y: .68, floor: .7 }, suv: { t: 'gate', z: -1.68, w: .67, y: .72 }, minivan: { t: 'gate', z: -1.86, w: .7, y: .62 }, outdoor: { t: 'gate', z: -1.66, w: .62, y: .72 }, citySuv: { t: 'gate', z: -1.68, w: .64, y: .72 },
	coupeSuv: { t: 'gate', z: -1.5, w: .6, y: .72 }, bigSuv: { t: 'gate', z: -1.8, w: .7, y: .76 }, rally: { t: 'gate', z: -1.6, w: .62, y: .74 }, patrol: { t: 'gate', z: -1.78, w: .62, y: .64 }, hyeonmu: { t: 'gate', z: -2.3, w: .8, y: .66 }, bulgasari: { t: 'gate', z: -2.6, w: .8, y: 1 },
	gwagon: { t: 'side', z: -1.86, w: .7, y: .66 }, van: { t: 'barn', z: -2.55, w: .84, y: .6, top: 2.36, d: .17, deep: 1.6 },
	kalsae: { t: 'front', z: 1.1, z1: 2, w: .56 }, solgae: { t: 'front', z: 1.12, z1: 1.9, w: .42 }, yunseul: { t: 'front', z: 1.14, z1: 1.9, w: .5 }, mir: { t: 'front', z: 1.26, z1: 2, w: .5 }, zudlic: { t: 'front', z: 1.31, z1: 2.1, w: .56 },
	afsona: { t: 'front', z: 1.6, z1: 2.25, w: .6 }, imag: { t: 'front', z: 1.4, z1: 2.1, w: .5 }, elec: { t: 'front', z: 1.48, z1: 1.95, w: .55 }, samjok: { t: 'front', z: 1.3, z1: 2, w: .5 },
	pickup: { t: 'bed' }, offroad: { t: 'bed' },
};
const OPEN = { deck: 1.12, gate: 1.3, front: 1, side: 1.75, barn: 1.95 }, DEEP = .07; // d: how thick the lid is, where it is not that
export const lid = u => u.real ? LIDS[u.V.real] || null : null;
export const lidKeys = u => { const L = lid(u); return !L || L.t === 'bed' ? [] : L.t === 'barn' ? ['T', 'U'] : ['T']; };
export const atFront = V => LIDS[V.real]?.t === 'front';

// the lid as flat cuts [nx, ny, nz, d]: inside is n · p <= d
const plans = new Map();
function planOf(u, key) {
	const id = u.V.real + key; if (plans.has(id)) return plans.get(id); const L = LIDS[u.V.real], front = L.t === 'front', cuts = [], r = L.r ?? .09;
	const z0 = L.z, z1 = front ? L.z1 : 0, w = L.w; let x0 = -w, x1 = w; if (key === 'U') x1 = 0; else if (L.t === 'barn') x0 = 0;
	cuts.push([-1, 0, 0, -x0], [1, 0, 0, x1]);
	if (front) { cuts.push([0, 0, -1, -z0], [0, 0, 1, z1]); for (const [s, X] of [[1, x1], [-1, x0]]) for (const a of [.35, .8, 1.2]) cuts.push([s * Math.cos(a), 0, Math.sin(a), Math.cos(a) * (s * X - r) + Math.sin(a) * (z1 - r) + r]); }
	else { cuts.push([0, 0, 1, z0], [0, -1, 0, -L.y]); if (L.top) cuts.push([0, 1, 0, L.top]); for (const [s, X] of [[1, x1], [-1, x0]]) if (X) for (const a of [.35, .8, 1.2]) cuts.push([s * Math.cos(a), -Math.sin(a), 0, Math.cos(a) * (s * X - r) + Math.sin(a) * (r - L.y) + r]); }
	const q = { L, key, cuts, z0, z1, x0, x1, w, front }; plans.set(id, q); return q;
}
const inside = (cuts, x, y, z, e = 0) => { for (const c of cuts) if (c[0] * x + c[1] * y + c[2] * z > c[3] + e) return false; return true; };

// height of the skin from above and its place from behind (or in front), so that what is inside the car stays where it is
const N = 48, skins = new WeakMap();
function skinOf(u, meshes) {
	const at = meshes.find(o => /paint/.test(o.userData.key)) || meshes[0], geo = at.userData.wearSrc || at.geometry; if (skins.has(geo)) return skins.get(geo);
	const p = planOf(u, 'T'), X = Math.max(p.w, .3) + .06, s = p.front ? 1 : -1, zA = p.front ? p.z0 - .1 : -u.V.L / 2 - .2, zB = p.front ? u.V.L / 2 + .2 : p.z0 + .1, H = u.V.H + .1, top = new Float32Array(N * N).fill(-9), far = new Float32Array(N * N).fill(-9), odd = new Float32Array(N * N).fill(-9);
	const put = (G, a, b, c) => { const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) return;
		for (let j = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]))); j <= Math.min(N - 1, Math.max(a[1], b[1], c[1])); j++) for (let i = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]))); i <= Math.min(N - 1, Math.max(a[0], b[0], c[0])); i++) {
			const f = ((b[1] - c[1]) * (i - c[0]) + (c[0] - b[0]) * (j - c[1])) / d, g = ((c[1] - a[1]) * (i - c[0]) + (a[0] - c[0]) * (j - c[1])) / d, h = 1 - f - g; if (f < -1e-6 || g < -1e-6 || h < -1e-6) continue; const v = f * a[2] + g * b[2] + h * c[2]; if (v > G[j * N + i]) G[j * N + i] = v; } };
	const kx = (N - 1) / (2 * X), kz = (N - 1) / (zB - zA), ky = (N - 1) / H;
	for (const o of meshes) {
		const key = o.userData.key || ''; if (!key) continue; const skin = /paint|glass/.test(key), end = /trim/.test(key) ? odd : far, g = o.geometry, P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
		for (let t = 0; t < n; t += 3) { const v = [0, 1, 2].map(k => { const i = I ? I.getX(t + k) : t + k; return [(P.getX(i) + X) * kx, P.getY(i), P.getZ(i)]; }); if (p.front ? Math.max(v[0][2], v[1][2], v[2][2]) < zA : Math.min(v[0][2], v[1][2], v[2][2]) > zB) continue;
			if (skin) put(top, ...v.map(q => [q[0], (q[2] - zA) * kz, q[1]])); put(end, ...v.map(q => [q[0], q[1] * ky, q[2] * s])); }
	}
	for (let i = 0; i < N * N; i++) { const a = far[i]; if (a < -8) far[i] = odd[i]; odd[i] = Math.max(a, odd[i]); } // lamps count, trim only where there is nothing else
	const read = (G, a, b) => G[Math.max(0, Math.min(N - 1, Math.round(b))) * N + Math.max(0, Math.min(N - 1, Math.round(a)))];
	const q = { top: (x, z) => read(top, (x + X) * kx, (z - zA) * kz), end: (x, y) => read(far, (x + X) * kx, y * ky) * s, out: (x, y) => read(odd, (x + X) * kx, y * ky) * s, s };
	skins.set(geo, q); return q;
}
export function lidSkin(u, key, meshes) {
	const p = planOf(u, key), S = skinOf(u, meshes), up = (x, z) => { for (let k = 0; k < 6; k++) { const y = S.top(x, z + (p.front ? k : -k) * .03); if (y > -8) return y; } return u.V.H * .6; };
	const hinge = p.L.t === 'side' ? [p.x0, .9, S.end(p.x0 * .9, p.L.y + .3)] : p.L.t === 'barn' ? [key === 'U' ? p.x0 : p.x1, .9, S.end((key === 'U' ? p.x0 : p.x1) * .9, p.L.y + .3)] : [0, up(0, p.z0), p.z0];
	return { ...p, S, up, hinge };
}

// geometry -> { rest, door }, shared by every car that wears it
const cuts = new WeakMap();
// what the model has where the box will stand (engine covers, inner skins, a shelf) is left out while the lid is up
function inBox(k, V, x, y, z) {
	const L = k.L; if (Math.abs(x) > k.w - .01) return false; const f = L.floor ?? (k.front ? Math.max(.3, k.up(0, k.z1 - .02) - .34) : L.y - .02); if (y < f - .015) return false;
	if (k.front) return z > k.z0 && z < k.z1; if (L.t === 'deck') return z < k.z0 + (L.deep || 0) && (z < k.z0 || y < k.up(0, k.z0) - .04) && z > (k.S.out(x, y) || 0) + .05 && y > L.y - .02; return y < f + .42 && z > k.S.out(x, y) + .05 && z < -V.L / 2 + (L.deep ?? .85);
}
export function lidCut(geo, u, key, k, lamp) {
	let m = cuts.get(geo); if (!m) cuts.set(geo, m = {}); if (m[key] !== undefined) return m[key];
	const names = Object.keys(geo.attributes), A = names.map(n => geo.attributes[n]), P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, size = A.map(a => a.itemSize), at = names.indexOf('position'), po = size.slice(0, at).reduce((a, b) => a + b, 0), rest = [], add = [], out = [], C = k.cuts, S = k.S, deep = lamp && !k.front ? .3 : k.L.d || DEEP; // lamps are taken whole, with what is behind the glass
	const read = i => { const v = []; for (let a = 0; a < A.length; a++) for (let c = 0; c < size[a]; c++) v.push(A[a].getComponent(i, c)); return v; }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
	const skin = (x, y, z) => { const t = S.top(x, z), e = S.end(x, y); return t > -8 && y > t - deep || !k.front && Math.abs(e) < 8 && (z - e) * S.s > -deep; };
	const fan = (p, to) => { for (let i = 2; i < p.length; i++) { const [a, b, c] = [p[0], p[i - 1], p[i]], q = [0, 1, 2].map(j => b[po + j] - a[po + j]), r = [0, 1, 2].map(j => c[po + j] - a[po + j]); if (Math.hypot(q[1] * r[2] - q[2] * r[1], q[2] * r[0] - q[0] * r[2], q[0] * r[1] - q[1] * r[0]) > 1e-8) to.push(a, b, c); } };
	for (let t = 0; t < n; t += 3) {
		const id = [0, 1, 2].map(j => I ? I.getX(t + j) : t + j), v = id.map(i => [P.getX(i), P.getY(i), P.getZ(i)]); let off = false;
		for (const c of C) if (v.every(q => c[0] * q[0] + c[1] * q[1] + c[2] * q[2] >= c[3])) { off = true; break; }
		if (!off || k.L.deep || !k.front) { const c = [0, 1, 2].map(j => (v[0][j] + v[1][j] + v[2][j]) / 3); if (inBox(k, u.V, ...c) && !(skin(...c) && !off)) continue; }
		if (off || !skin(...[0, 1, 2].map(j => (v[0][j] + v[1][j] + v[2][j]) / 3)) && Math.max(...[0, 1, 2].map(j => Math.max(v[0][j], v[1][j], v[2][j]) - Math.min(v[0][j], v[1][j], v[2][j]))) < .25) { rest.push(...id); continue; }
		let p = id.map(read); const left = [];
		for (const c of C) {
			const D = p.map(q => c[0] * q[po] + c[1] * q[po + 1] + c[2] * q[po + 2] - c[3]), l = [], r = [];
			for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, d = D[i], e = D[j]; if (d <= 0) l.push(p[i]); if (d >= 0) r.push(p[i]); if (d > 0 && e < 0 || d < 0 && e > 0) { const q = mix(p[i], p[j], d / (d - e)); l.push(q); r.push(q); } }
			if (r.length > 2) left.push(r); p = l; if (p.length < 3) break;
		}
		const c = p.length > 2 && [0, 1, 2].map(j => p.reduce((a, q) => a + q[po + j], 0) / p.length); if (!c || !skin(...c)) { if (!c || !inBox(k, u.V, ...c)) rest.push(...id); continue; }
		fan(p, out); for (const q of left) fan(q, add);
	}
	if (!out.length) return m[key] = null;
	const build = (n0, list, index) => {
		const g = new THREE.BufferGeometry(); let o = 0;
		names.forEach((k, a) => { const w = size[a], d = new Float32Array((n0 + list.length) * w); if (n0 && !A[a].isInterleavedBufferAttribute && A[a].array instanceof Float32Array) d.set(A[a].array.subarray(0, n0 * w)); else for (let i = 0; i < n0; i++) for (let c = 0; c < w; c++) d[i * w + c] = A[a].getComponent(i, c); list.forEach((v, i) => { for (let c = 0; c < w; c++) d[(n0 + i) * w + c] = v[o + c]; }); o += w; g.setAttribute(k, new THREE.BufferAttribute(d, w)); });
		if (index) { list.forEach((_, i) => index.push(n0 + i)); g.setIndex(index); } return g;
	};
	const r = build(P.count, add, rest), d = build(0, out), D = d.attributes.position, h = k.hinge; for (let i = 0; i < D.count; i++) D.setXYZ(i, D.getX(i) - h[0], D.getY(i) - h[1], D.getZ(i) - h[2]);
	if (!geo.boundingSphere) geo.computeBoundingSphere(); r.boundingSphere = geo.boundingSphere.clone(); d.computeBoundingSphere();
	return m[key] = { rest: r, door: d };
}
export function lidTurn(u, key, g, k) { const t = LIDS[u.V.real].t, a = OPEN[t] * (LIDS[u.V.real].k || 1); if (t === 'side') g.rotation.y = a * k; else if (t === 'barn') g.rotation.y = (key === 'U' ? 1 : -1) * a * k; else g.rotation.x = (t === 'front' ? -a : a) * k; }
// small things on the lid that are meshes of their own (the number plate)
export const onLid = (u, key, o) => inside(planOf(u, key).cuts, o.position.x, o.position.y, o.position.z, .06);
// a rear wing somebody bolted on goes up with the lid it stands on
const kits = new WeakMap();
export function kitCut(geo, u, key, k) {
	if (k.front || k.L.t !== 'deck') return null; const id = u.V.real, had = kits.get(geo); if (had !== undefined) return had;
	const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position, up = [], down = [];
	for (let t = 0; t < P.count; t += 3) { const [x, y, z] = ['getX', 'getY', 'getZ'].map(f => (P[f](t) + P[f](t + 1) + P[f](t + 2)) / 3); (z < k.z0 + .1 && y > k.up(Math.max(-k.w, Math.min(k.w, x)), z) - .03 ? up : down).push(t); }
	let r = null; if (up.length) { const pick = (list, h) => { const o = new THREE.BufferGeometry(); for (const n in g.attributes) { const a = g.attributes[n], w = a.itemSize, d = new Float32Array(list.length * 3 * w); list.forEach((t, i) => { for (let j = 0; j < 3; j++) for (let c = 0; c < w; c++) d[(i * 3 + j) * w + c] = a.getComponent(t + j, c) - (n === 'position' ? h[c] : 0); }); o.setAttribute(n, new THREE.BufferAttribute(d, w)); } o.computeBoundingSphere(); return o; }; r = { rest: pick(down, [0, 0, 0]), door: pick(up, k.hinge) }; }
	kits.set(geo, r); return r;
}

// ---------------------------------------------------------------- the space behind the lid
let carpet, trim, lamp;
const mats = () => { if (carpet) return; carpet = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: .98, side: THREE.DoubleSide }); carpet.name = 'boot carpet'; trim = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: .7, side: THREE.DoubleSide }); trim.name = 'boot trim'; lamp = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff1d8, emissiveIntensity: 1.6 }); lamp.name = 'boot lamp'; };
// -> { group, floor: { y, x0, x1, z0, z1 } }; made when the lid opens, thrown away when it shuts
export function space(u) {
	const L = lid(u); if (!L) return null; mats(); const g = new THREE.Group(); g.name = 'boot'; const V = u.V;
	if (L.t === 'bed') { const b = BED[V.real]; return { group: g, floor: { y: b[0], x0: -b[1], x1: b[1], z0: b[2], z1: b[3] } }; }
	const meshes = u.real.children.filter(o => o.isMesh && o.userData.key), k = lidSkin(u, 'T', meshes), full = { ...k, x0: -k.w, x1: k.w }, S = k.S, pos = [], idx = [];
	const quad = (a, b, c, d) => { const n = pos.length / 3; pos.push(...a, ...b, ...c, ...d); idx.push(n, n + 1, n + 2, n, n + 2, n + 3); };
	const w = full.x1 - .012; let y, z0, z1, edge = null;
	if (k.front) {
		z0 = k.z0; z1 = k.z1 - .02; y = L.floor ?? Math.max(.3, k.up(0, z1) - .34); const at = (x, z) => Math.max(y + .02, k.up(x, z) - .02), n = 8;
		for (let i = 0; i < n; i++) { const a = z0 + (z1 - z0) * i / n, b = z0 + (z1 - z0) * (i + 1) / n; for (const s of [-1, 1]) quad([s * w, y, a], [s * w, y, b], [s * w, at(s * w, b), b], [s * w, at(s * w, a), a]); const p = -w + 2 * w * i / n, q = -w + 2 * w * (i + 1) / n; for (const z of [z0, z1]) quad([p, y, z], [q, y, z], [q, at(q, z), z], [p, at(p, z), z]); }
	} else {
		const deck = L.t === 'deck'; y = L.floor ?? L.y - .02; const rear = x => { let m = -V.L / 2; for (let h = y + .02; h < L.y + .04; h += .05) { const e = S.end(x, h); if (Math.abs(e) < 8 && e < k.z0) m = Math.max(m, e); } return m + .035; }, side = rear(w); edge = rear; z0 = rear(0); z1 = deck ? k.z0 + (L.deep || 0) : z0 + (L.deep ?? .85); const n = 8, top = deck ? k.up(0, k.z0) - .03 : k.up(0, k.z0) - .06, at = (x, z) => deck ? z > k.z0 ? top : Math.max(L.y, k.up(x, z) - .02) : Math.min(top, y + .42);
		const brim = x => Math.max(k.up(x, k.z0 + .03), k.up(x, k.z0 + .09)) - .012, hi = deck ? k.up(w, k.z0) : k.up(w * .8, k.z0) - .04, edgeAt = h => { const e = S.out(w + .02, h); return Math.min(z1, Math.abs(e) < 8 ? e + .02 : side); }, m = 12; // the sides, as far back as the skin goes at each height
		for (let i = 0; i < m; i++) { const a = y + (hi - y) * i / m, b = y + (hi - y) * (i + 1) / m, tall = !deck && a > y + .42, za = edgeAt(a), zb = edgeAt(b), ea = tall ? Math.min(z1, za + .16) : z1, eb = tall ? Math.min(z1, zb + .16) : z1; for (const s of [-1, 1]) quad([s * w, a, za], [s * w, a, ea], [s * w, b, eb], [s * w, b, zb]); }
		for (let i = 0; i < n; i++) { const p = -w + 2 * w * i / n, q = -w + 2 * w * (i + 1) / n; quad([p, y, z1], [q, y, z1], [q, at(0, z1), z1], [p, at(0, z1), z1]); if (y < L.y - .03) quad([p, y, rear(p)], [q, y, rear(q)], [q, L.y, rear(q)], [p, L.y, rear(p)]); if (deck) quad([p, top, k.z0 + .01], [q, top, k.z0 + .01], [q, Math.max(top, brim(q)), k.z0 + .01], [p, Math.max(top, brim(p)), k.z0 + .01]); }
		if (deck) quad([-w, top, k.z0], [w, top, k.z0], [w, top, z1], [-w, top, z1]);
	}
	const walls = new THREE.BufferGeometry(); walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); walls.setIndex(idx); walls.computeVertexNormals(); g.add(new THREE.Mesh(walls, trim));
	const fp = [], fi = []; for (let i = 0; i <= 8; i++) { const x = -w + 2 * w * i / 8; fp.push(x, y + .002, edge ? edge(x) : z0, x, y + .002, z1); if (i) fi.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); fg.setIndex(fi); fg.computeVertexNormals(); g.add(new THREE.Mesh(fg, carpet)); for (const o of g.children) o.receiveShadow = true;
	const tl = L.t === 'deck' || L.t === 'front', bulb = new THREE.Mesh(new THREE.BoxGeometry(.012, .03, .09), lamp); bulb.position.set(w - .008, y + .24, (z0 + z1) / 2); g.add(bulb); // the little lamp in the side wall
	return { group: g, lamp: [w * .35, tl ? .42 : .55], floor: { y: y + .004, x0: -w, x1: w, z0, z1 } };
}
const BED = { pickup: [.76, .7, -2.35, .8], offroad: [.95, .7, -2.5, -1.15] }; // floor height, half width, from, to
export const drop = g => { g.removeFromParent(); g.traverse(o => { if (o.isMesh && (o.material === carpet || o.material === trim || o.material === lamp)) o.geometry.dispose(); }); };
