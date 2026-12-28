// Gives every solid its real outline (hitbox.js) and finds what a bullet really hits: the triangles that are drawn.
//   attach()       after the world is built: which model stands in which solid; props without a solid become "soft" ones
//   partsOf(s)     the outline of a solid, worked out on first use; null = the plain box is right (or not known yet)
//   softNear()     soft solids: they stop the player (and big ones the player's car), but citizens and traffic don't need to know them
//   rayDrawn()     nearest triangle of the city along a ray: { t, n, key, x, z }
import { below } from './seoulland.js';
import * as THREE from 'three';
import { MeshBVH, CENTER } from 'three-mesh-bvh';
import * as HB from './hitbox.js';
import { groundY } from './land.js';

const V3 = THREE.Vector3, CELL = 16, ZONE_X = 5000;
const LEAFY = new Set(['leaves', 'pineLeaves', 'leafBlob', 'pineNeedle', 'fir', 'oak']); // walked and shot through
const FLAT = new Set(['crop', 'cabbage', 'bush', 'target', 'grave', 'rlight', 'golfflag', 'fence', 'milfence', 'woodfence', 'cup', 'can', 'bottle', 'paper', 'leaves', 'cone', 'carton', 'stool', 'ac', 'dish', 'surf', 'board']); // too small to stop anyone, or already covered by a long wall
let world = null, scene = null, ready = false;
const local = new Map(); // model name -> its parts in its own coordinates
const softGrid = new Map(), seen = new Set();

// ---------------------------------------------------------------- outlines
function localParts(key) {
	if (local.has(key)) return local.get(key);
	const g = world.models[key]?.(); let out = null;
	if (g) { const t = []; for (const q of g) HB.trianglesOf(q, null, t); out = HB.decompose(t, key === 'c:container' ? 16 : 0); if (key === 'tree' || key === 'pine') out = out.filter(k => k.x1 - k.x0 < .6 && HB.edgeDist(k.p, 0, 0).d < 0); } // the trunk; branches give way
	else if (key === 'fir' || key === 'oak') out = [HB.prism(Array.from({ length: 8 }, (_, i) => [Math.cos(i * .785) * .2, Math.sin(i * .785) * .2]).flat(), 0, 4)]; // drawn on a card
	local.set(key, out); return out;
}
export function partsOf(s, look = false) {
	if (s.parts !== undefined) return s.parts;
	if (s.src) { const out = []; for (const [key, a, o] of s.src) { const l = localParts(key), q = l && HB.placed(l, a, o); if (q) out.push(...q); } return s.parts = out.length ? out : null; }
	if (s.box || s.x0 > ZONE_X && s.kind !== 'prop' || s.x1 - s.x0 > 90 || s.z1 - s.z0 > 90) return s.parts = null;
	if (!look) return null;
	const inside = s.x0 > ZONE_X, wide = Math.max(s.x1 - s.x0, s.z1 - s.z0), out0 = !inside && wide < 8 && wide < 1.3 * Math.min(s.x1 - s.x0, s.z1 - s.z0) ? .35 : .02; // chimneys and towers are often a little thicker than their box
	const R = { x0: s.x0 - out0, x1: s.x1 + out0, z0: s.z0 - out0, z1: s.z1 + out0 }, tris = inside ? roomTriangles(s) : cityTriangles(s, R); if (!tris) return null; // the piece of city is not indexed yet: ask again
	const base = inside ? 0 : groundY((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2), top = inside ? s.h : s.h + .15, full = (s.x1 - s.x0) * (s.z1 - s.z0), out = [];
	for (const [a, b] of [[.22, .7], [.7, 1.2], [1.2, 1.9], [1.9, 3], [3, 999]]) {
		const y0 = base + a, y1 = Math.min(base + b, top); if (y1 - y0 < .05) continue;
		const p = HB.slab(tris, y0, y1, R); if (!p) continue;
		out.push(HB.prism(p, y0 < base + .3 ? base - 5 : y0, y1));
	}
	// a wall or a platform fills its box anyway; almost nothing drawn means that the box is there on purpose
	const most = Math.max(0, ...out.map(k => HB.area(k.p))), low = out[0]?.y0 < base;
	return s.parts = most > full * .3 && low && out.some(k => HB.area(k.p) < Math.max(out0 > .1 ? 0 : full, (k.x1 - k.x0) * (k.z1 - k.z0)) * .94) ? out : null;
}

// ---------------------------------------------------------------- which model stands where
export function attach(w, sc) {
	world = w; scene = sc;
	const cells = new Map(), key = (x, z) => Math.floor(x / 8) * 10000 + Math.floor(z / 8);
	for (const s of world.solids) if (!s.box && (s.x1 - s.x0) < 60 && (s.z1 - s.z0) < 60) for (let i = Math.floor(s.x0 / 8); i <= Math.floor(s.x1 / 8); i++) for (let j = Math.floor(s.z0 / 8); j <= Math.floor(s.z1 / 8); j++) { const k = i * 10000 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); }
	const sizes = new Map(), size = k => { if (!sizes.has(k)) { const g = world.models[k]?.(), b = new THREE.Box3(); for (const q of g || []) { q.computeBoundingBox(); b.union(q.boundingBox); } sizes.set(k, g ? b : k === 'fir' || k === 'oak' ? new THREE.Box3(new V3(-.2, 0, -.2), new V3(.2, 4, .2)) : null); } return sizes.get(k); };
	const one = (k, a, o) => {
		const b = size(k); if (!b || b.isEmpty()) return;
		const x = a[o + 12], y = a[o + 13], z = a[o + 14], sc = Math.hypot(a[o], a[o + 2]), c = Math.abs(a[o]) / (sc || 1), n = Math.abs(a[o + 2]) / (sc || 1), hx = Math.max(-b.min.x, b.max.x) * sc, hz = Math.max(-b.min.z, b.max.z) * sc, X = hx * c + hz * n, Z = hx * n + hz * c;
		let covered = false;
		for (const s of cells.get(key(x, z)) || []) {
			if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1 || y > s.h + .5) continue; covered = true;
			if (s.kind === 'building' || k === 'bush' || (s.x1 - s.x0) * (s.z1 - s.z0) > 4 * Math.max(.1, (b.max.x - b.min.x) * (b.max.z - b.min.z) * sc * sc)) continue;
			(s.src ||= []).push([k, a, o]); s.bx0 = Math.min(s.bx0 ?? s.x0, x - X); s.bx1 = Math.max(s.bx1 ?? s.x1, x + X); s.bz0 = Math.min(s.bz0 ?? s.z0, z - Z); s.bz1 = Math.max(s.bz1 ?? s.z1, z + Z);
		}
		if (covered || FLAT.has(k.replace('c:', '')) || (b.max.y - b.min.y) * sc < .3) return;
		addSoft({ x0: x - X, x1: x + X, z0: z - Z, z1: z + Z, h: y + b.max.y * sc, kind: 'soft', big: Math.max(X, Z) > .7 && b.max.y * sc > .6 && !['laundry', 'swing', 'bike', 'umbrella', 'parasol', 'bags', 'cartons', 'scooter', 'pots', 'scarecrow', 'tent', 'flowers'].includes(k.replace('c:', '')), src: [[k, a, o]] });
	};
	for (const k in world.instanced) { const l = world.instanced[k]; if (!l.length) continue; const g0 = l[0].geometry; for (const im of l) if (im.geometry === g0) for (let i = 0; i < im.count; i++) one(k, im.instanceMatrix.array, i * 16); }
	for (const k in world.clutter.items) for (const m of world.clutter.items[k].m) if (Math.abs(m[1]) < .05 && Math.abs(m[5]) > .1) one('c:' + k, m, 0);
	refresh(); ready = true;
}
export function addSoft(s) { for (let i = Math.floor(s.x0 / CELL); i <= Math.floor(s.x1 / CELL); i++) for (let j = Math.floor(s.z0 / CELL); j <= Math.floor(s.z1 / CELL); j++) { const k = i * 10000 + j; if (!softGrid.has(k)) softGrid.set(k, []); softGrid.get(k).push(s); } return s; }
export function softNear(x, z, r = 1.5) {
	const out = []; seen.clear(); if (x > ZONE_X || below(x, z)) return out;
	for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) for (const s of softGrid.get(i * 10000 + j) || []) if (!s.off && !seen.has(s) && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) { seen.add(s); out.push(s); }
	for (const f of world?.movable || []) for (const s of f()) if (!s.off && x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) out.push(s);
	return out;
}
export const softCount = () => { const a = new Set(); for (const l of softGrid.values()) for (const s of l) a.add(s); return a.size; };

// ---------------------------------------------------------------- triangles
export function refit(geo) { const t = trees.get(geo); if (t) { t.refit(); } } // the triangles of a piece of city have moved (ruin.js)
const trees = new WeakMap(), ray = new THREE.Ray(), inv = new THREE.Matrix4(), mat = new THREE.Matrix4(), box = new THREE.Box3(), _c = new V3(), _n = new V3(), _p = new V3();
function treeOf(geo, make = true) { let t = trees.get(geo); if (!t && make) trees.set(geo, t = new MeshBVH(geo, { strategy: CENTER, maxLeafTris: 12, indirect: true })); return t; }
const through = m => { m = Array.isArray(m) ? m[0] : m; return m.transparent || m.alphaTest > 0 || m === world.glassMat || m.userData.pass; };
let still = [], copies = [];
export function refresh() { // the list of what stands still; again after the downloaded props have replaced the simple ones
	still = []; copies = []; done = null; const names = new Map(); for (const k in world.instanced) for (const im of world.instanced[k]) names.set(im, k);
	for (const k of ['wire', 'line', 'mark', 'pond', 'water', 'track', 'court', 'field', 'slab', 'base', 'floor']) if (world.materials[k]) world.materials[k].userData.pass = true;
	for (const o of scene.children) {
		const c = o.userData.chunk; if (!o.isMesh || !c || o.userData.proxy || o.userData.ground || o.userData.noTrace || o.userData.streamed || through(o.material)) continue;
		if (o.isInstancedMesh) { const geo = o.userData.lod?.near || o.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); copies.push({ o, c, geo, key: names.get(o) || null }); }
		else if (o.userData.static) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); still.push({ o, c, geo: o.geometry, b: o.geometry.boundingBox }); }
	}
}
// one piece of city per call, nearest first, so that the first shot does not have to wait for all of them. true = all done
let done = null;
export function prepare(x, z, r = 130) {
	if (!ready || done && done.r >= r && Math.hypot(done.x - x, done.z - z) < 12) return true; let best = null, bd = r;
	for (const q of still) { if (trees.has(q.geo)) continue; const d = Math.hypot(Math.max(q.b.min.x - x, 0, x - q.b.max.x), Math.max(q.b.min.z - z, 0, z - q.b.max.z)); if (d < bd) { bd = d; best = q; } }
	if (best) treeOf(best.geo); done = best ? null : { x, z, r }; return !best;
}
function cityTriangles(s, Q) {
	const out = [], R = new THREE.Box3(new V3(Q.x0, .2, Q.z0), new V3(Q.x1, s.h + .2, Q.z1)); if (!ready) return null;
	for (const q of still) {
		if (!q.b.intersectsBox(R)) continue; const t = treeOf(q.geo, false); if (!t) return null;
		t.shapecast({ intersectsBounds: b => b.intersectsBox(R), intersectsTriangle: k => { if (out.length < 9 * 6000) out.push(k.a.x, k.a.y, k.a.z, k.b.x, k.b.y, k.b.z, k.c.x, k.c.y, k.c.z); } });
	}
	return out;
}
function roomTriangles(s) { // furniture: rooms are small, so their meshes are simply looked through
	const g = world.zone?.group, out = []; if (!g) return null; if (s.geos) { for (const [geo, m] of s.geos()) HB.trianglesOf(geo, m, out); return out; } const R = new THREE.Box3(new V3(s.x0, .05, s.z0), new V3(s.x1, Math.min(3, s.h + .4), s.z1)), t = [];
	g.updateMatrixWorld(true);
	g.traverse(o => {
		if (!o.isMesh || !o.visible || o.isSkinnedMesh || !o.geometry.attributes.position) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
		for (let i = 0; i < (o.isInstancedMesh ? o.count : 1); i++) {
			if (o.isInstancedMesh) { o.getMatrixAt(i, mat); mat.premultiply(o.matrixWorld); } else mat.copy(o.matrixWorld); if (!box.copy(o.geometry.boundingBox).applyMatrix4(mat).intersectsBox(R)) continue;
			t.length = 0; HB.trianglesOf(o.geometry, mat, t);
			for (let k = 0; k < t.length; k += 9) if (Math.max(t[k], t[k + 3], t[k + 6]) > R.min.x && Math.min(t[k], t[k + 3], t[k + 6]) < R.max.x && Math.max(t[k + 2], t[k + 5], t[k + 8]) > R.min.z && Math.min(t[k + 2], t[k + 5], t[k + 8]) < R.max.z) for (let q = 0; q < 9; q++) out.push(t[k + q]);
		}
	});
	return out;
}
function rayGeo(geo, m, o, d, max) { // m: where the geometry stands. distance along the world ray, normal in _n
	inv.copy(m).invert(); ray.origin.copy(o).applyMatrix4(inv); _p.copy(d).transformDirection(inv); const k = _c.copy(d).applyMatrix4(mat3(inv)).length(); ray.direction.copy(_p);
	const h = treeOf(geo).raycastFirst(ray, THREE.DoubleSide, 0, max * k); if (!h) return Infinity;
	_n.copy(h.face.normal).transformDirection(m); if (_n.dot(d) > 0) _n.negate(); return h.distance / k;
}
const _m3 = new THREE.Matrix4(); const mat3 = m => { _m3.copy(m); _m3.elements[12] = _m3.elements[13] = _m3.elements[14] = 0; return _m3; };
export function rayDrawn(o, d, max) {
	if (!ready || o.x > ZONE_X) return null; let best = null, t = max;
	const near = (x, z, r) => { const k = Math.max(0, Math.min(t, (x - o.x) * d.x + (z - o.z) * d.z)); return Math.hypot(o.x + d.x * k - x, o.z + d.z * k - z) < r; };
	ray.origin.copy(o); ray.direction.copy(d);
	for (const q of still) {
		if (!near(q.c.x, q.c.z, 260)) continue; ray.origin.copy(o); ray.direction.copy(d); if (!q.b.containsPoint(o)) { const p = ray.intersectBox(q.b, _p); if (!p || p.distanceTo(o) > t) continue; }
		const h = treeOf(q.geo).raycastFirst(ray, THREE.DoubleSide, 0, t); if (h && h.distance < t) { t = h.distance; best = { t, n: h.face.normal.clone(), key: null }; if (best.n.dot(d) > 0) best.n.negate(); }
	}
	for (const { o: im, c, geo, key } of copies) {
		if (!near(c.x, c.z, 100)) continue; const A = im.instanceMatrix.array, S = geo.boundingSphere, r0 = S.center.length() + S.radius;
		for (let i = 0; i < im.count; i++) {
			const e = i * 16, s = Math.hypot(A[e], A[e + 1], A[e + 2]); if (s < 1e-3) continue; // snapped off
			const x = A[e + 12] - o.x, y = A[e + 13] - o.y, z = A[e + 14] - o.z, k = Math.max(0, Math.min(t, x * d.x + y * d.y + z * d.z)); if ((x - d.x * k) ** 2 + (y - d.y * k) ** 2 + (z - d.z * k) ** 2 > (r0 * s) ** 2) continue;
			mat.fromArray(A, e); const h = rayGeo(geo, mat, o, d, t); if (h < t) { t = h; best = { t, n: _n.clone(), key, m: A, o: e, x: A[e + 12], z: A[e + 14] }; }
		}
	}
	const C = world.clutter; for (const cell of C.cells.values()) {
		if (!near(cell.x, cell.z, 16)) continue;
		for (const kind in cell.by) {
			const im = C.meshes[kind]; if (!im?.castShadow) continue; const geo = im.geometry; if (!geo.boundingSphere) geo.computeBoundingSphere(); const S = geo.boundingSphere, r0 = S.center.length() + S.radius;
			for (const i of cell.by[kind]) { const A = C.items[kind].m[i], x = A[12] - o.x, y = A[13] - o.y, z = A[14] - o.z, k = Math.max(0, Math.min(t, x * d.x + y * d.y + z * d.z)); if ((x - d.x * k) ** 2 + (y - d.y * k) ** 2 + (z - d.z * k) ** 2 > (r0 * Math.hypot(A[0], A[1], A[2])) ** 2) continue; mat.fromArray(A); const h = rayGeo(geo, mat, o, d, t); if (h < t) { t = h; best = { t, n: _n.clone(), key: 'c:' + kind, m: A, i }; } }
		}
	}
	return best;
}
// anything that moves: every visible mesh under `root`. { t, n } or null
export function rayObject(root, o, d, max) {
	let best = null, t = max; root.updateWorldMatrix(true, false);
	const go = m => {
		if (!m.visible && !m.userData.hull || m.userData.fine) return; // aircraft: always the simple body
		if (m.isMesh && !m.isInstancedMesh && !m.isSkinnedMesh && m.geometry.attributes.position?.count > 2 && !(m.material.blending === THREE.AdditiveBlending) && !m.material.alphaTest) {
			m.updateWorldMatrix(false, false); const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const S = g.boundingSphere, s = m.matrixWorld.getMaxScaleOnAxis(); if (s > 1e-3) {
				_c.copy(S.center).applyMatrix4(m.matrixWorld).sub(o); const k = _c.dot(d), r = S.radius * s; if (k > -r && k < t + r && _c.lengthSq() - k * k < r * r) { const h = rayGeo(g, m.matrixWorld, o, d, t); if (h < t) { t = h; best = { t, n: _n.clone() }; } }
			}
		} else if (m.children.length) m.updateWorldMatrix(false, false);
		for (const q of m.children) go(q);
	};
	go(root); return best;
}

// ---------------------------------------------------------------- vehicles
const cars = new Map(), rect = V => HB.boxPoly(-V.W / 2, -V.L / 2, V.W / 2, V.L / 2);
// { p: outline of the body on the ground, tris: a light version of the model for bullets and feet } in the car's own axes
export function carShape(V, u) {
	const key = (V.real || u.type || '') + '|' + V.L + '|' + (u.far ? 1 : 0); let c = cars.get(key); if (c) return c;
	c = { p: rect(V), tris: null };
	if (u.far?.children.length) {
		const t = [], top = u.far.parent; for (const m of u.far.children) if (m.isMesh && !m.isSkinnedMesh) { m.updateMatrix(); HB.trianglesOf(m.geometry, m.matrix, t); }
		if (top) { const p = HB.slab(t, .18, V.bike ? .95 : .85, null, 12), q = p && HB.prism(p, 0, 1); c.tris = new Float32Array(t); if (q && Math.abs(q.x1 - q.x0 - V.W) < V.W * .3 && Math.abs(q.z1 - q.z0 - V.L) < V.L * .15) c.p = p; }
	}
	cars.set(key, c); return c;
}
export function carPoly(c) { // on the map
	const p = carShape(c.V, c.obj.userData).p, s = Math.sin(c.a), k = Math.cos(c.a), out = c._poly ||= []; out.length = p.length;
	for (let i = 0; i < p.length; i += 2) { out[i] = c.pos.x + p[i] * k + p[i + 1] * s; out[i + 1] = c.pos.z - p[i] * s + p[i + 1] * k; }
	return out;
}
const _o = new V3(), _d = new V3(), _x = new V3(), va = new V3(), vb = new V3(), vc = new V3();
function rayTris(T, o, d, max) { let t = Infinity; ray.origin.copy(o); ray.direction.copy(d); for (let i = 0; i < T.length; i += 9) { va.fromArray(T, i); vb.fromArray(T, i + 3); vc.fromArray(T, i + 6); if (ray.intersectTriangle(va, vb, vc, false, _x)) { const h = _x.distanceTo(o); if (h < t && h <= max) t = h; } } return t; }
// distance to the bodywork; Infinity when the bullet passes over the bonnet or under the car
export function rayCar(V, u, pos, a, o, d, max) {
	const s = Math.sin(a), c = Math.cos(a), x = o.x - pos.x, z = o.z - pos.z; _o.set(x * c - z * s, o.y - pos.y, x * s + z * c); _d.set(d.x * c - d.z * s, d.y, d.x * s + d.z * c);
	const S = carShape(V, u); if (!S.tris) return HB.rayParts([{ p: S.p, y0: .2, y1: V.H }], _o, _d, max);
	const b = HB.rayParts([{ p: HB.boxPoly(-V.W * .62, -V.L * .56, V.W * .62, V.L * .56), y0: 0, y1: V.H * 1.15 + .1 }], _o, _d, max); return b >= max ? Infinity : rayTris(S.tris, _o, _d, max);
}
// height of the roof, bonnet or bed under a point, above the wheels' ground; -1 beside the car
export function carTop(c, x, z) {
	const S = carShape(c.V, c.obj.userData), s = Math.sin(c.a), k = Math.cos(c.a), X = x - c.pos.x, Z = z - c.pos.z, lx = X * k - Z * s, lz = X * s + Z * k; if (HB.edgeDist(S.p, lx, lz).d > 0) return -1;
	if (!S.tris) return c.V.H; const q = Math.round(lx * 10) * 1000 + Math.round(lz * 10), M = S.top ||= new Map(); if (M.has(q)) return M.get(q);
	const t = rayTris(S.tris, _o.set(lx, 6, lz), _d.set(0, -1, 0), 9), y = t < 9 ? 6 - t : c.V.H * .5; M.set(q, y); return y;
}
export const _debug = { get still() { return still; }, get copies() { return copies; }, local, localParts, trees };
