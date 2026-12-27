// reads one aircraft model and turns it into plain triangles in the game's space: nose +z, up +y, +x = left, metres
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import * as THREE from 'three';
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
export async function load(file, { yaw = 0, flip = false } = {}) {
	const doc = await io.read(file), out = [], v = new THREE.Vector3();
	for (const nd of doc.getRoot().listNodes()) {
		const mesh = nd.getMesh(); if (!mesh) continue; const M = new THREE.Matrix4().fromArray(nd.getWorldMatrix()), mir = M.determinant() < 0;
		for (const p of mesh.listPrimitives()) {
			const I = p.getIndices()?.getArray(), pos = p.getAttribute('POSITION'), nor = p.getAttribute('NORMAL'), uv = p.getAttribute('TEXCOORD_0'), n = I ? I.length : pos.getCount(), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), NM = new THREE.Matrix3().getNormalMatrix(M), m = p.getMaterial(), e = [];
			for (let i = 0; i < n; i++) { let k = i; if (mir) k = i % 3 === 1 ? i + 1 : i % 3 === 2 ? i - 1 : i; const s = I ? I[k] : k; v.fromArray(pos.getElement(s, e)).applyMatrix4(M).toArray(P, i * 3); if (nor) v.fromArray(nor.getElement(s, e)).applyMatrix3(NM).normalize().toArray(N, i * 3); if (uv) { uv.getElement(s, e); U[i * 2] = e[0]; U[i * 2 + 1] = e[1]; } }
			out.push({ node: nd.getName(), mat: m?.getName() || '', color: m?.getBaseColorFactor() || [1, 1, 1, 1], tex: m?.getBaseColorTexture() || null, P, N, U });
		}
	}
	// the length axis: the heading for which the model is the most symmetrical
	const all = out.reduce((a, p) => a + p.P.length, 0) / 3, step = Math.max(1, Math.floor(all / 9000)), pts = []; let q = 0; for (const p of out) for (let i = 0; i < p.P.length; i += 3) if (q++ % step === 0) pts.push([p.P[i], p.P[i + 1], p.P[i + 2]]);
	const score = a => { const c = Math.cos(a), s = Math.sin(a), H = new Map(), X = []; let lo = 1e9, hi = -1e9; const R = pts.map(([x, y, z]) => { const u = x * c - z * s, w = x * s + z * c; lo = Math.min(lo, u); hi = Math.max(hi, u); return [u, y, w]; }), mid = (lo + hi) / 2, g = (hi - lo) / 60; for (const [u, y, w] of R) for (const [k, sg] of [[u - mid, 1], [mid - u, -1]]) { const h = `${Math.round(k / g)},${Math.round(y / g)},${Math.round(w / g)}`; H.set(h, (H.get(h) || 0) + sg); } let d = 0; for (const x of H.values()) d += Math.abs(x); return d; };
	let best = yaw; if (yaw === null) { let b = 1e9; for (let a = 0; a < 180; a += 1) { const s = score(a * Math.PI / 180); if (s < b) { b = s; best = a; } } for (let a = best - 1; a <= best + 1; a += .1) { const s = score(a * Math.PI / 180); if (s < b) { b = s; best = a; } } }
	const a = (best + (flip ? 180 : 0)) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); for (const p of out) for (const A of [p.P, p.N]) for (let i = 0; i < A.length; i += 3) { const x = A[i], z = A[i + 2]; A[i] = x * c - z * s; A[i + 2] = x * s + z * c; }
	return { parts: out, yaw: best };
}
export const box = P => { const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { const k = i % 3; if (P[i] < lo[k]) lo[k] = P[i]; if (P[i] > hi[k]) hi[k] = P[i]; } return { lo, hi }; };
