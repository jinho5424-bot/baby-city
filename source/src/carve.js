// Cuts pieces out of the standing city. All scenery is merged into big meshes (world.js Batch), so nothing in it can simply be hidden:
// the triangles a cut touches are taken out of the mesh and what is left of them goes into a small patch that hangs on it. A cut is a
// list of convex bodies, each a list of planes [nx, ny, nz, d] with n·p <= d inside. Taking a cut back puts the old triangles back.
// It works on the processor, once per cut: the graphics card has nothing extra to do.
import * as THREE from 'three';

const EPS = 1e-4;
// a polygon is an array of vertices, a vertex an array of numbers that starts with x, y, z
export function split(poly, P) { // -> [inside, outside]
	const n = poly.length, d = new Array(n); let i0 = 0, o0 = 0;
	for (let i = 0; i < n; i++) { const v = poly[i], e = d[i] = P[0] * v[0] + P[1] * v[1] + P[2] * v[2] - P[3]; if (e > EPS) o0++; else if (e < -EPS) i0++; }
	if (!o0) return [poly, null]; if (!i0) return [null, poly];
	const A = [], B = [];
	for (let i = 0; i < n; i++) {
		const j = (i + 1) % n, v = poly[i], w = poly[j], a = d[i], b = d[j];
		if (a <= EPS) A.push(v); if (a >= -EPS) B.push(v);
		if (a > EPS && b < -EPS || a < -EPS && b > EPS) { const t = a / (a - b), m = v.map((q, k) => q + (w[k] - q) * t); A.push(m); B.push(m); }
	}
	return [A.length > 2 ? A : null, B.length > 2 ? B : null];
}
// what is left of the polygons outside a convex body; what lay inside goes to `got`
export function subtract(polys, body, got) {
	const out = [];
	for (const p of polys) {
		let rest = p; const bits = [];
		for (const P of body) { const [a, b] = split(rest, P); if (b) bits.push(b); rest = a; if (!rest) break; }
		if (rest) { got?.push(rest); out.push(...bits); } else out.push(p); // never met: stays in one piece
	}
	return out;
}
export const boxBody = b => [[-1, 0, 0, -b.x0], [1, 0, 0, b.x1], [0, -1, 0, -b.y0], [0, 1, 0, b.y1], [0, 0, -1, -b.z0], [0, 0, 1, b.z1]];
// a lump with flat sides around c
export function lumpBody(c, r, rnd = Math.random, n = 13) {
	const out = [], turn = rnd() * 6.28;
	for (let i = 0; i < n; i++) { const y = 1 - (i + .5) / n * 2, s = Math.sqrt(1 - y * y), a = i * 2.39996 + turn + (rnd() - .5) * .4, x = Math.cos(a) * s, z = Math.sin(a) * s; out.push([x, y, z, x * c.x + y * c.y + z * c.z + r * (.62 + rnd() * .34)]); }
	return out;
}
// an upright well with an uneven many-sided outline
export function wellBody(x, z, r, y0, y1, rnd = Math.random, n = 15) {
	const out = [[0, -1, 0, -y0], [0, 1, 0, y1]];
	for (let i = 0; i < n; i++) { const a = i / n * 6.2832, nx = Math.cos(a), nz = Math.sin(a); out.push([nx, 0, nz, nx * x + nz * z + r * (.9 + rnd() * .1)]); }
	return out;
}

const standing = (o, all) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && (all || o.userData.static || o.userData.ground) && !o.userData.proxy && !o.userData.water && !o.userData.skip && !Array.isArray(o.material) && o.geometry.attributes.position && !o.geometry.attributes.position.isInterleavedBufferAttribute;
export const isGround = o => o.userData.ground || o.renderOrder === .5 || !!o.material.polygonOffset;

export function createCarver(scene, changed = () => { }, all = false) {
	const known = new Map(); // mesh -> { attrs, size, edits: Map(triangle -> { old, cuts, polys }), patch }
	const box = new THREE.Box3();
	function state(o) {
		let M = known.get(o); if (M) return M;
		const g = o.geometry, attrs = [['position', g.attributes.position], ...Object.entries(g.attributes).filter(([k]) => k !== 'position')];
		known.set(o, M = { o, g, attrs, edits: new Map(), patch: null, box: g.boundingBox.clone() }); return M;
	}
	const unmoved = o => { const p = o.position, s = o.scale, q = o.quaternion; return !p.x && !p.y && !p.z && s.x === 1 && s.y === 1 && s.z === 1 && Math.abs(q.w) === 1; };
	const straight = o => { const e = o.matrixWorld.elements; return e[0] === 1 && e[5] === 1 && e[10] === 1 && !e[1] && !e[2] && !e[4] && !e[6] && !e[8] && !e[9]; }; // only moved, not turned
	function corner(M, i, pos) { const v = []; for (const [k, a] of M.attrs) { if (k === 'position' && pos) { v.push(pos[0], pos[1], pos[2]); continue; } for (let c = 0; c < a.itemSize; c++) v.push(a.getComponent(i, c)); } return v; }
	const ids = (M, t) => { const I = M.g.index; return I ? [I.getX(t * 3), I.getX(t * 3 + 1), I.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2]; };
	function take(M, t) { // lift a triangle out of its mesh
		const I = M.g.index, [a, b, c] = ids(M, t), full = [a, b, c].map(i => corner(M, i));
		if (I) { I.setX(t * 3 + 1, a); I.setX(t * 3 + 2, a); touch(M, I, t * 3, 3); }
		else { const A = M.g.attributes.position; for (const i of [b, c]) A.setXYZ(i, full[0][0], full[0][1], full[0][2]); touch(M, A, a * 3, 9); }
		const e = { ids: [a, b, c], full, cuts: [], polys: [full] }; M.edits.set(t, e); return e;
	}
	function giveBack(M, t, e) {
		const I = M.g.index, [a, b, c] = e.ids;
		if (I) { I.setX(t * 3 + 1, b); I.setX(t * 3 + 2, c); touch(M, I, t * 3, 3); }
		else { const A = M.g.attributes.position; [b, c].forEach((i, k) => A.setXYZ(i, e.full[k + 1][0], e.full[k + 1][1], e.full[k + 1][2])); touch(M, A, a * 3, 9); }
		M.edits.delete(t);
	}
	function touch(M, attr, from, n) { (M.dirty ||= new Map()).set(attr, [Math.min(M.dirty.get(attr)?.[0] ?? 1e12, from), Math.max(M.dirty.get(attr)?.[1] ?? 0, from + n)]); }
	function finish(M) {
		if (M.dirty) { for (const [a, [f, t]] of M.dirty) { a.addUpdateRange(f, t - f); a.needsUpdate = true; } M.dirty = null; }
		if (M.patch) { M.patch.removeFromParent(); M.patch.geometry.dispose(); M.patch = null; }
		let n = 0; for (const e of M.edits.values()) for (const p of e.polys) n += (p.length - 2) * 3;
		if (n) {
			const g = new THREE.BufferGeometry(), arr = M.attrs.map(([, a]) => new Float32Array(n * a.itemSize)); let i = 0;
			const put = v => { let k = 0; M.attrs.forEach(([, a], q) => { for (let c = 0; c < a.itemSize; c++) arr[q][i * a.itemSize + c] = v[k++]; }); i++; };
			for (const e of M.edits.values()) for (const p of e.polys) for (let k = 1; k < p.length - 1; k++) { put(p[0]); put(p[k]); put(p[k + 1]); }
			M.attrs.forEach(([k, a], q) => g.setAttribute(k, new THREE.BufferAttribute(arr[q], a.itemSize)));
			const m = M.patch = new THREE.Mesh(g, M.o.material); m.castShadow = M.o.castShadow; m.receiveShadow = M.o.receiveShadow; m.renderOrder = M.o.renderOrder; m.matrixAutoUpdate = false; m.userData.patch = true; M.o.add(m);
		}
		changed(M.o); if (!M.edits.size) known.delete(M.o);
	}
	// cut: { bodies, box: Box3, ground: only ground (true) or only what stands on it (false) }. inside(mesh, polygons): gets what was cut out
	function cut(whole, inside = null) {
		let n = 0;
		const list = all ? [] : scene.children; if (all) scene.traverse(o => { if (o.isMesh && !o.userData.patch) list.push(o); }); // a room has its things in groups
		for (const o of list) {
			if (!standing(o, all)) continue; const ground = !all && isGround(o); if (whole.ground && !ground || !(all ? straight(o) : unmoved(o))) continue;
			let q = whole, shift = null; if (all) { const e = o.matrixWorld.elements; shift = [e[12], e[13], e[14]]; q = { ...whole, box: whole.box.clone().translate(new THREE.Vector3(-e[12], -e[13], -e[14])), bodies: whole.bodies.map(b => b.map(P => [P[0], P[1], P[2], P[3] - P[0] * e[12] - P[1] * e[13] - P[2] * e[14]])) }; }
			const g = o.geometry; let M = known.get(o); if (!M && !g.boundingBox) g.computeBoundingBox();
			if (!(M ? M.box : g.boundingBox).intersectsBox(q.box)) continue;
			const hit = [], A = g.attributes.position, P = A.array, I = g.index, S = A.itemSize, T = (I ? I.count : A.count) / 3, { min, max } = q.box, low = ground && !q.ground ? q.roof : min.y; // flat roofs are made of the same gravel as the ground
			for (let t = 0; t < T; t++) {
				const a = (I ? I.getX(t * 3) : t * 3) * S, b = (I ? I.getX(t * 3 + 1) : t * 3 + 1) * S, c = (I ? I.getX(t * 3 + 2) : t * 3 + 2) * S;
				const ax = P[a], bx = P[b], cx = P[c]; if (ax < min.x && bx < min.x && cx < min.x || ax > max.x && bx > max.x && cx > max.x) continue;
				const az = P[a + 2], bz = P[b + 2], cz = P[c + 2]; if (az < min.z && bz < min.z && cz < min.z || az > max.z && bz > max.z && cz > max.z) continue;
				const ay = P[a + 1], by = P[b + 1], cy = P[c + 1]; if (ay < low && by < low && cy < low || ay > max.y && by > max.y && cy > max.y) continue;
				if (ax === bx && bx === cx && ay === by && by === cy && az === bz && bz === cz) continue; // taken out before, or nothing
				hit.push(t);
			}
			if (!hit.length && !M?.edits.size) continue;
			M ||= state(o); M.shift = shift; const got = inside ? [] : null; let some = false;
			const work = (e, t) => {
				let polys = e ? e.polys : [ids(M, t).map(i => corner(M, i))], g0 = []; for (const b of q.bodies) polys = subtract(polys, b, g0);
				if (!g0.length) return; some = true; n += g0.length; e ||= take(M, t); e.polys = polys; e.cuts.push(q); if (got) for (const p of g0) got.push(p);
			};
			const before = [...M.edits], share = (whole.most || 1e9) / hit.length;
			for (const t of hit) { // in a room, what lies wholly inside goes at once: nothing there is ever put back. Full shelves are a million points, so past the limit whole goods are left out of the debris
				if (all) {
					const [i, j, k] = ids(M, t), at = (n, a) => P[n * S + a] + shift[a], in1 = (n, b) => at(n, 0) >= b.x0 && at(n, 0) <= b.x1 && at(n, 1) >= b.y0 && at(n, 1) <= b.y1 && at(n, 2) >= b.z0 && at(n, 2) <= b.z1;
					if (whole.boxes.some(b => in1(i, b) && in1(j, b) && in1(k, b))) {
						const h = Math.sin(Math.floor(at(i, 0) * 5) * 12.99 + Math.floor(at(i, 1) * 5) * 78.23 + Math.floor(at(i, 2) * 5) * 37.7) * 43758.5; if (got && h - Math.floor(h) < share) got.push([i, j, k].map(n => corner(M, n)));
						if (I) { I.setX(t * 3 + 1, i); I.setX(t * 3 + 2, i); touch(M, I, t * 3, 3); } else { for (const n of [j, k]) A.setXYZ(n, P[i * S], P[i * S + 1], P[i * S + 2]); touch(M, A, i * 3, 9); }
						some = true; n++; continue;
					}
				}
				work(null, t);
			} for (const [t, e] of before) work(e, t);
			if (some) { finish(M); if (got?.length) inside(M, got); } else if (!M.edits.size) known.delete(o);
		}
		return n;
	}
	function uncut(q) {
		for (const M of [...known.values()]) {
			if (!M.box.intersectsBox(q.box)) continue; let some = false;
			for (const [t, e] of [...M.edits]) { if (!e.cuts.includes(q)) continue; some = true; e.cuts = e.cuts.filter(c => c !== q); if (!e.cuts.length) { giveBack(M, t, e); continue; } e.polys = [e.full]; for (const c of e.cuts) for (const b of c.bodies) e.polys = subtract(e.polys, b); }
			if (some) finish(M);
		}
	}
	return {
		cut, uncut, known,
		sync() { for (const M of known.values()) { if (!M.o.parent) { known.delete(M.o); continue; } if (M.patch) M.patch.material = M.o.material; } }, // ultra swaps materials
		box: (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1)),
	};
}
