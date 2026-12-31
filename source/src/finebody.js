// Fine bodies: people close to the camera get a body and head with four times the triangles, so shoulders, elbows, knuckles,
// jaw and ears round off instead of showing their corners. Every edge is split once and the new point is pushed out onto the
// curve the two corner normals describe (Phong tessellation), skin weights mixed from both ends. Made once per body file,
// a little at a time, and only swapped in near the camera; the player's own body is left alone (the first-person arms are cut from it).
import { lean, discard } from './stow.js';
import * as THREE from 'three';

const ALPHA = .72; // how far the new points move onto the curve (1 = all the way)

export function subdivide(g) {
	const P = g.attributes.position, N = g.attributes.normal, UV = g.attributes.uv, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight;
	if (!P || !N || !SI || !SW || !g.index || Object.keys(g.morphAttributes || {}).length) return null;
	const n = P.count, I = g.index, tris = I.count / 3;
	// normals shared by every copy of a corner (copies along texture seams must bend the same way, or the skin cracks open)
	const key = i => Math.round(P.getX(i) * 4e4) + ',' + Math.round(P.getY(i) * 4e4) + ',' + Math.round(P.getZ(i) * 4e4);
	const weld = new Map(), wn = new Float32Array(n * 3), wk = new Array(n);
	for (let i = 0; i < n; i++) { const k = key(i); wk[i] = k; let a = weld.get(k); if (!a) weld.set(k, a = [0, 0, 0]); a[0] += N.getX(i); a[1] += N.getY(i); a[2] += N.getZ(i); }
	for (let i = 0; i < n; i++) { const a = weld.get(wk[i]), l = Math.hypot(...a) || 1; wn[i * 3] = a[0] / l; wn[i * 3 + 1] = a[1] / l; wn[i * 3 + 2] = a[2] / l; }
	const edges = new Map(); let m = n;
	for (let t = 0; t < tris; t++) for (let e = 0; e < 3; e++) { const a = I.getX(t * 3 + e), b = I.getX(t * 3 + (e + 1) % 3), k = a < b ? a * n + b : b * n + a; if (!edges.has(k)) edges.set(k, m++); }
	const pos = new Float32Array(m * 3), nor = new Float32Array(m * 3), uv = new Float32Array(m * 2), si = new Uint16Array(m * 4), sw = new Float32Array(m * 4);
	for (let i = 0; i < n; i++) {
		pos[i * 3] = P.getX(i); pos[i * 3 + 1] = P.getY(i); pos[i * 3 + 2] = P.getZ(i);
		nor[i * 3] = N.getX(i); nor[i * 3 + 1] = N.getY(i); nor[i * 3 + 2] = N.getZ(i);
		if (UV) { uv[i * 2] = UV.getX(i); uv[i * 2 + 1] = UV.getY(i); }
		for (let c = 0; c < 4; c++) { si[i * 4 + c] = SI.getComponent(i, c); sw[i * 4 + c] = SW.getComponent(i, c); }
	}
	const w = new Map();
	for (const [k, v] of edges) {
		const a = Math.floor(k / n), b = k % n;
		for (let c = 0; c < 3; c++) {
			const pa = pos[a * 3 + c], pb = pos[b * 3 + c], mid = (pa + pb) * .5;
			nor[v * 3 + c] = nor[a * 3 + c] + nor[b * 3 + c]; pos[v * 3 + c] = mid;
		}
		// Phong: project the midpoint onto the tangent plane of each end, take the mean, blend
		let da = 0, db = 0; for (let c = 0; c < 3; c++) { da += (pos[v * 3 + c] - pos[a * 3 + c]) * wn[a * 3 + c]; db += (pos[v * 3 + c] - pos[b * 3 + c]) * wn[b * 3 + c]; }
		for (let c = 0; c < 3; c++) pos[v * 3 + c] -= ALPHA * .5 * (da * wn[a * 3 + c] + db * wn[b * 3 + c]);
		const l = Math.hypot(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]) || 1; for (let c = 0; c < 3; c++) nor[v * 3 + c] /= l;
		if (UV) for (let c = 0; c < 2; c++) uv[v * 2 + c] = (uv[a * 2 + c] + uv[b * 2 + c]) * .5;
		w.clear(); for (const s of [a, b]) for (let c = 0; c < 4; c++) { const x = sw[s * 4 + c]; if (x > 0) w.set(si[s * 4 + c], (w.get(si[s * 4 + c]) || 0) + x * .5); }
		const top = [...w].sort((p, q) => q[1] - p[1]).slice(0, 4), sum = top.reduce((s, p) => s + p[1], 0) || 1;
		for (let c = 0; c < 4; c++) { si[v * 4 + c] = top[c] ? top[c][0] : 0; sw[v * 4 + c] = top[c] ? top[c][1] / sum : 0; }
	}
	const idx = new Uint32Array(tris * 12); let o = 0;
	const mid = (a, b) => edges.get(a < b ? a * n + b : b * n + a);
	for (let t = 0; t < tris; t++) {
		const a = I.getX(t * 3), b = I.getX(t * 3 + 1), c = I.getX(t * 3 + 2), ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
		idx.set([a, ab, ca, ab, b, bc, ca, bc, c, ab, bc, ca], o); o += 12;
	}
	const out = new THREE.BufferGeometry();
	// packed: sixteen bits for each direction and weight, eight for a bone; a body takes a third less, and nobody can see it
	const n4 = new Int16Array(m * 4), w4 = new Uint16Array(m * 4), few = si.every(v => v < 256); for (let i = 0; i < m; i++) { for (let c = 0; c < 3; c++) n4[i * 4 + c] = Math.round(nor[i * 3 + c] * 32767); let left = 65535; for (let c = 3; c > 0; c--) left -= w4[i * 4 + c] = Math.round(sw[i * 4 + c] * 65535); w4[i * 4] = left; }
	out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(n4, 4, true));
	if (UV) out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	out.setAttribute('skinIndex', new THREE.BufferAttribute(few ? new Uint8Array(si) : si, 4)); out.setAttribute('skinWeight', new THREE.BufferAttribute(w4, 4, true));
	out.setIndex(new THREE.BufferAttribute(m < 65536 ? new Uint16Array(idx) : idx, 1));
	out.boundingBox = g.boundingBox; out.boundingSphere = g.boundingSphere;
	out.userData.fine = true;
	return out;
}

// one finer copy per body file geometry, made in the background one at a time
const fine = new WeakMap(), queue = []; let busy = false;
const pump = () => {
	if (busy || !queue.length) return; busy = true;
	const run = () => { const g = queue.shift(); if (g && !fine.has(g)) { try { fine.set(g, lean(subdivide(g))); all.add(g); } catch (e) { console.warn('fine body', e); fine.set(g, null); } } busy = false; if (queue.length) setTimeout(pump, 40); };
	(window.requestIdleCallback || (f => setTimeout(f, 16)))(run, { timeout: 400 });
};
export function fineOf(g) {
	if (fine.has(g)) return fine.get(g);
	if (!queue.includes(g)) { queue.push(g); pump(); }
	return null;
}
export const made = g => fine.get(g);
// phones: a finer copy that nobody wears (used: the shapes on the bodies now) goes at the second look
const all = new Set();
export function tidy(used) { for (const g of all) { const q = fine.get(g); if (!q) { all.delete(g); continue; } if (used.has(q)) q.userData.idle = false; else if (!q.userData.idle) q.userData.idle = true; else { discard(q); fine.delete(g); all.delete(g); } } }
// meshes of one avatar that get the finer copy: body and head. Hair cards and glasses stay as they are
export const wants = o => o.isSkinnedMesh && !o.userData.soft && !o.userData.full && /^(body|head)$/.test(o.material?.name || '');
