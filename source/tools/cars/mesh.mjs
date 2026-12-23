// Welding and simplifying of textured triangle lists, shared by bikes.mjs and trucks.mjs.
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';
export const ready = MS.ready;

export function weld(parts, soft = 40) {
	const map = new Map(), pos = [], nor = [], uv = [], idx = [];
	for (const { n, P, N, U } of parts) for (let i = 0; i < n * 3; i++) {
		const key = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map(v => Math.round(v * 2e4)).concat([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]].map(v => Math.round(v * soft)), Math.round(U[i * 2] * 4096), Math.round(U[i * 2 + 1] * 4096)).join();
		let v = map.get(key);
		if (v === undefined) { v = map.size; map.set(key, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); }
		idx.push(v);
	}
	return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv, idx: new Uint32Array(idx) };
}
export function level(m, tris, err) {
	let idx = m.idx; const n = m.uv.length / 2, at = new Float32Array(n * 5);
	for (let i = 0; i < n; i++) at.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.uv[i * 2], m.uv[i * 2 + 1]], i * 5);
	for (let e = err; idx.length / 3 > tris * 1.1 && e < .12; e *= 1.5) idx = MS.simplifyWithAttributes(m.idx, m.pos, 3, at, 5, [.2, .2, .2, .5, .5], null, Math.floor(tris) * 3, e, ['Prune'])[0];
	const re = new Map(), o = { pos: [], nor: [], uv: [], idx: [] };
	for (const v of idx) { let k = re.get(v); if (k === undefined) { k = re.size; re.set(v, k); o.pos.push(...m.pos.slice(v * 3, v * 3 + 3)); o.nor.push(...m.nor.slice(v * 3, v * 3 + 3)); o.uv.push(m.uv[v * 2], m.uv[v * 2 + 1]); } o.idx.push(k); }
	return o;
}
export const join = (a, b) => { const k = a.uv.length / 2; for (const f of ['pos', 'nor', 'uv']) for (const v of b[f]) a[f].push(v); for (const i of b.idx) a.idx.push(i + k); return a; };
// front faces: turn every triangle to agree with its normals
export function outward(p) {
	for (let t = 0; t < p.n; t++) { const q = t * 9, a = [0, 1, 2].map(k => p.P[q + 3 + k] - p.P[q + k]), b = [0, 1, 2].map(k => p.P[q + 6 + k] - p.P[q + k]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
		if (c[0] * (p.N[q] + p.N[q + 3] + p.N[q + 6]) + c[1] * (p.N[q + 1] + p.N[q + 4] + p.N[q + 7]) + c[2] * (p.N[q + 2] + p.N[q + 5] + p.N[q + 8]) < 0) for (const [arr, w] of [[p.P, 3], [p.N, 3], [p.U, 2]]) for (let k = 0; k < w; k++) { const i = t * 3 * w + w + k, j = i + w, v = arr[i]; arr[i] = arr[j]; arr[j] = v; } }
}
