// Car damage that works on any car model: metal near the hit is pushed in, long flat panels are cut finer first, windows break one
// side at a time. The first dent gives the car its own copy of just the meshes that were touched; repairing hands the shared ones back.
import * as THREE from 'three';
import { slam } from './cardoors.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Matrix4(), _inv = new THREE.Matrix4(), _s = new THREE.Sphere();
export const isGlass = m => !Array.isArray(m) && m.name !== 'car lens' && (m.transmission > 0 || m.transparent && m.opacity < .95 && m.opacity > .02) && !(m.emissiveIntensity > 0 && m.emissive?.getHex());

// every drawn body mesh except the people inside
function bodyMeshes(car) {
	const out = [], u = car.obj.userData;
	const walk = o => { if (!o.visible || o.userData.occ || o.userData.noDent) return; /* noDent: cabin.js parts that follow the glass themselves */ if (o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh) out.push(o); for (const c of o.children) walk(c); };
	const was = u.body.visible; u.body.visible = true; walk(u.body); u.body.visible = was;
	return out;
}
// mesh space -> body space
function toBody(car, mesh) {
	const b = car.obj.userData.body; b.updateWorldMatrix(true, false); mesh.updateWorldMatrix(true, false);
	return new THREE.Matrix4().multiplyMatrices(_inv.copy(b.matrixWorld).invert(), mesh.matrixWorld);
}
function floats(a) { // plain copy of any attribute (glTF ones can be packed)
	const n = a.itemSize, out = new Float32Array(a.count * n);
	if (!a.isInterleavedBufferAttribute && a.array instanceof Float32Array) out.set(a.array.subarray(0, out.length));
	else for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) out[i * n + k] = a.getComponent(i, k);
	return out;
}
export function own(mesh) {
	const src = mesh.userData.wearSrc; if (src) return mesh.geometry;
	const g = mesh.geometry, q = new THREE.BufferGeometry();
	for (const k in g.attributes) q.setAttribute(k, new THREE.BufferAttribute(floats(g.attributes[k]), g.attributes[k].itemSize));
	const n = g.attributes.position.count; let idx = g.index ? Uint32Array.from(g.index.array) : null;
	if (!idx) { idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; }
	q.setIndex(new THREE.BufferAttribute(idx, 1));
	if (!g.boundingSphere) g.computeBoundingSphere();
	q.boundingSphere = g.boundingSphere.clone(); q.boundingSphere.radius += .3;
	mesh.userData.wearSrc = g; mesh.geometry = q; // the shared one is kept, the far version is still built from it
	return q;
}

// halves every edge longer than `max` that comes near the hit. Neighbours cut a shared edge at the same point, so no gaps open.
const mids = new Map(), stack = [];
function refine(g, p, r, max, budget) {
	const idx = g.index.array, n0 = g.attributes.position.count, room = budget + 64;
	const names = Object.keys(g.attributes), sizes = names.map(k => g.attributes[k].itemSize), olds = names.map(k => g.attributes[k].array);
	const pos = olds[names.indexOf('position')], px = p.x, py = p.y, pz = p.z, r2 = r * r, max2 = max * max, x0 = px - r, x1 = px + r, y0 = py - r, y1 = py + r, z0 = pz - r, z1 = pz + r;
	let n = n0, news = null, np = null, extra = null, changed = null;
	const long = (i, j) => { // squared length of an edge that has to be cut, else 0
		let A = pos, B = pos; if (i >= n0) { A = np; i -= n0; } if (j >= n0) { B = np; j -= n0; } i *= 3; j *= 3;
		const ax = A[i], ay = A[i + 1], az = A[i + 2], dx = B[j] - ax, dy = B[j + 1] - ay, dz = B[j + 2] - az, l = dx * dx + dy * dy + dz * dz;
		if (l <= max2) return 0;
		let t = ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l; t = t < 0 ? 0 : t > 1 ? 1 : t;
		const ex = ax + dx * t - px, ey = ay + dy * t - py, ez = az + dz * t - pz;
		return ex * ex + ey * ey + ez * ez < r2 ? l : 0;
	};
	const mid = (i, j) => {
		const key = i < j ? i * 1048576 + j : j * 1048576 + i; let m = mids.get(key); if (m !== undefined) return m;
		for (let a = 0; a < names.length; a++) {
			const z = sizes[a], to = news[a], o = (n - n0) * z, A = i < n0 ? olds[a] : to, B = j < n0 ? olds[a] : to, ia = (i < n0 ? i : i - n0) * z, jb = (j < n0 ? j : j - n0) * z;
			for (let c = 0; c < z; c++) to[o + c] = (A[ia + c] + B[jb + c]) / 2;
			if (names[a] === 'normal') { const l = Math.sqrt(to[o] ** 2 + to[o + 1] ** 2 + to[o + 2] ** 2) || 1; to[o] /= l; to[o + 1] /= l; to[o + 2] /= l; }
		}
		mids.set(key, m = n++); return m;
	};
	for (let t = 0; t < idx.length && n - n0 < budget; t += 3) {
		const a = idx[t], b = idx[t + 1], c = idx[t + 2], A = a * 3, B = b * 3, C = c * 3;
		// almost every triangle ends here: outside the box around the hit
		if (pos[A] < x0 && pos[B] < x0 && pos[C] < x0 || pos[A] > x1 && pos[B] > x1 && pos[C] > x1 || pos[A + 2] < z0 && pos[B + 2] < z0 && pos[C + 2] < z0 || pos[A + 2] > z1 && pos[B + 2] > z1 && pos[C + 2] > z1 || pos[A + 1] < y0 && pos[B + 1] < y0 && pos[C + 1] < y0 || pos[A + 1] > y1 && pos[B + 1] > y1 && pos[C + 1] > y1) continue;
		if (!long(a, b) && !long(b, c) && !long(c, a)) continue;
		if (!news) { news = sizes.map(z => new Float32Array(room * z)); np = news[names.indexOf('position')]; changed = idx.slice(); extra = []; mids.clear(); }
		stack.length = 0; stack.push(a, b, c); let first = true;
		while (stack.length) {
			const w = stack.pop(), v = stack.pop(), u = stack.pop(), l0 = long(u, v), l1 = long(v, w), l2 = long(w, u);
			if (!l0 && !l1 && !l2 || n - n0 >= room - 1) { if (first) { changed[t] = u; changed[t + 1] = v; changed[t + 2] = w; first = false; } else extra.push(u, v, w); continue; }
			if (l0 >= l1 && l0 >= l2) { const m = mid(u, v); stack.push(u, m, w, m, v, w); } else if (l1 >= l2) { const m = mid(v, w); stack.push(v, m, u, m, w, u); } else { const m = mid(w, u); stack.push(w, m, v, m, u, v); }
		}
	}
	if (!news) return g;
	const q = new THREE.BufferGeometry();
	names.forEach((k, a) => { const z = sizes[a], o = new Float32Array(n * z); o.set(olds[a]); o.set(news[a].subarray(0, (n - n0) * z), n0 * z); q.setAttribute(k, new THREE.BufferAttribute(o, z)); });
	const ni = new Uint32Array(changed.length + extra.length); ni.set(changed); ni.set(extra, changed.length); q.setIndex(new THREE.BufferAttribute(ni, 1));
	q.boundingSphere = g.boundingSphere;
	g.dispose();
	return q;
}
// moves the vertices around p along d and tilts their normals by the exact slope of the dent
function push(g, p, d, r, depth, seed) {
	const P = g.attributes.position.array, N = g.attributes.normal?.array, r2 = r * r, k = 5.5 / r, cr = Math.min(.4, depth * 2.4);
	let any = false;
	for (let i = 0; i < P.length; i += 3) {
		const x = P[i] - p.x, y = P[i + 1] - p.y, z = P[i + 2] - p.z, q = x * x + y * y + z * z; if (q >= r2) continue;
		const t = 1 - q / r2, base = depth * t * t;
		// crumple: two crossing waves on top of the smooth dent
		const w1 = (x + y * 1.7 - z * .6) * k + seed, w2 = (z * 1.3 - y + x * .5) * k * 1.6 + seed * 2.1, f = base * (1 + cr * (Math.sin(w1) + Math.sin(w2)));
		P[i] += d.x * f; P[i + 1] += d.y * f; P[i + 2] += d.z * f; any = true;
		if (!N) continue;
		const s = -4 * depth * t / r2 * (1 + cr * (Math.sin(w1) + Math.sin(w2))), c1 = base * cr * Math.cos(w1) * k, c2 = base * cr * Math.cos(w2) * k * 1.6;
		const gx = s * x + c1 + c2 * .5, gy = s * y + c1 * 1.7 - c2, gz = s * z - c1 * .6 + c2 * 1.3;
		const dn = (d.x * N[i] + d.y * N[i + 1] + d.z * N[i + 2]) / Math.max(.35, 1 + d.x * gx + d.y * gy + d.z * gz);
		let nx = N[i] - gx * dn, ny = N[i + 1] - gy * dn, nz = N[i + 2] - gz * dn; const l = Math.hypot(nx, ny, nz) || 1;
		N[i] = nx / l; N[i + 1] = ny / l; N[i + 2] = nz / l;
	}
	if (any) { g.attributes.position.needsUpdate = true; if (N) g.attributes.normal.needsUpdate = true; }
	return any;
}
function applyDent(car, mesh, D, fine) {
	slam(car.obj.userData); // a door that stands open is cut out of the body: the body has to be whole again first
	const M = toBody(car, mesh), geo = mesh.geometry; if (!geo.attributes?.position) return false;
	if (!geo.boundingSphere) geo.computeBoundingSphere();
	_s.copy(geo.boundingSphere).applyMatrix4(M); if (_s.center.distanceTo(D.p) > _s.radius + D.r) return false;
	const s = Math.cbrt(Math.abs(M.determinant())) || 1; _m.copy(M).invert();
	const p = _a.copy(D.p).applyMatrix4(_m), d = _b.copy(D.d).transformDirection(_m);
	const g = own(mesh);
	const k = mesh.material === car.obj.userData.bodyMat ? 1 : 1.8; // trim strips bend well enough with fewer cuts
	const q = refine(g, p, D.r / s, fine * k / s, 2500); if (q !== g) mesh.geometry = q;
	return push(mesh.geometry, p, d, D.r / s, D.depth / s, D.seed);
}

const wearOf = car => car.wear ||= { dents: [], total: 0, zones: {}, out: new Set(), real: car.obj.userData.real, hits: {} };

// p, d in body space (metres; +z is the front). Returns true when something moved.
export function dent(car, p, d, depth, r, fine = .16) {
	slam(car.obj.userData);
	const w = wearOf(car), z = [p.x, p.y, p.z].map(v => Math.round(v / .7)).join();
	const left = .38 - (w.zones[z] || 0); depth = Math.min(depth, left); if (depth < .008 || w.dents.length > 40) return false; // a car does not get flatter forever
	w.zones[z] = (w.zones[z] || 0) + depth;
	const D = { p: p.clone(), d: d.clone().normalize(), r, depth, seed: Math.random() * 6, fine };
	w.dents.push(D);
	for (const o of bodyMeshes(car)) jobs.push({ car, w, o, D });
	return true;
}
// reshaping a few thousand points takes a moment, so it is shared out over the next frames instead of stopping one
const jobs = [];
export function work(ms = 2.5) {
	if (!jobs.length) return; const end = performance.now() + ms;
	do { const j = jobs.shift(); if (j.car.wear === j.w && j.o.visible) applyDent(j.car, j.o, j.D, j.D.fine); } while (jobs.length && performance.now() < end);
}
// the simple stand-in seen from far away gets the same dents
export function syncWear(car) {
	const w = car.wear, u = car.obj.userData; if (!w) return;
	if (w.real !== u.real) { w.real = u.real; for (let i = jobs.length - 1; i >= 0; i--) if (jobs[i].w === w) jobs.splice(i, 1); for (const D of w.dents) for (const o of bodyMeshes(car)) applyDent(car, o, D, D.fine); const z = [...w.out]; w.out.clear(); for (const k of z) breakGlass(car, k); } // the real model arrived after the crash
	syncFarGlass(car);
	if (!u.far || !u.isFar || w.far === u.far && w.farN === w.dents.length) return;
	if (w.far !== u.far) { w.far = u.far; w.farN = 0; }
	for (const o of u.far.children) {
		const d = w.dents.slice(w.farN); if (!d.length) break;
		if (!o.isMesh || Array.isArray(o.material) || o.position.lengthSq()) continue; // roof signs and body kits keep their shape
		const g = own(o); for (const D of d) push(g, D.p, D.d, D.r, D.depth, D.seed);
	}
	w.farN = w.dents.length;
}
// real models show their windows from far away too: take out the broken ones
function syncFarGlass(car) {
	const w = car.wear, u = car.obj.userData; if (!u.isFar || !u.far || !w.out.size || w.farOut === w.out.size && w.farGlass === u.far) return;
	w.farOut = w.out.size; w.farGlass = u.far;
	for (const o of u.far.children) if (o.isMesh && isGlass(o.userData.origMat || o.material)) {
		const g = o.geometry, n = count(g), keep = [];
		for (let i = 0; i < n; i += 3) { const z = tri(g, IDENT, i).zone; if (!w.out.has(z) && !w.out.has('all')) for (let k = 0; k < 3; k++) keep.push(g.index ? g.index.getX(i + k) : i + k); }
		if (keep.length < n) own(o).setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
	}
}
export function repair(car) {
	const w = car.wear; if (!w) return; car.wear = null;
	car.obj.traverse(o => { const s = o.userData.wearSrc; if (!s) return; o.geometry.dispose(); o.geometry = s; delete o.userData.wearSrc; });
}

// ---------------------------------------------------------------- windows
const IDENT = new THREE.Matrix4();
const zoneOf = (nx, ny, nz, x, z) => Math.abs(nz) > .33 && Math.abs(nz) > Math.abs(nx) ? (nz > 0 ? 'front' : 'rear') : Math.abs(ny) > .8 ? 'top' : (x > 0 ? 'left' : 'right');
function eachGlass(car, f) { for (const o of bodyMeshes(car)) if (isGlass(o.userData.origMat || o.material)) f(o, toBody(car, o)); }
function tri(g, M, i) {
	const P = g.attributes.position, I = g.index, at = (k, v) => v.fromBufferAttribute(P, I ? I.getX(i + k) : i + k).applyMatrix4(M);
	at(0, _a); at(1, _b); at(2, _c);
	const ux = _b.x - _a.x, uy = _b.y - _a.y, uz = _b.z - _a.z, vx = _c.x - _a.x, vy = _c.y - _a.y, vz = _c.z - _a.z;
	let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
	const x = (_a.x + _b.x + _c.x) / 3, y = (_a.y + _b.y + _c.y) / 3, z = (_a.z + _b.z + _c.z) / 3;
	if (nz * z < 0 && Math.abs(nz) > Math.abs(nx)) nz = -nz; // winding does not matter, only which way the pane faces
	return { zone: zoneOf(nx, ny, nz, x, z), x, y, z, area: l / 2 };
}
const count = g => (g.index ? g.index.count : g.attributes.position.count);
// removes one side's glass. Returns the middle and size of what fell out (body space), or null when nothing was left there.
export function breakGlass(car, zone) {
	const w = wearOf(car); if (w.out.has(zone)) return null;
	w.out.add(zone);
	const mid = new THREE.Vector3(); let area = 0;
	eachGlass(car, (o, M) => {
		const g = o.geometry, n = count(g), keep = []; let cut = 0;
		for (let i = 0; i < n; i += 3) { const t = tri(g, M, i); if (t.zone === zone || zone === 'all') { mid.x += t.x * t.area; mid.y += t.y * t.area; mid.z += t.z * t.area; area += t.area; cut++; } else for (let k = 0; k < 3; k++) keep.push(g.index ? g.index.getX(i + k) : i + k); }
		if (cut) own(o).setIndex(new THREE.BufferAttribute(new Uint32Array(keep), 1));
	});
	return area > .001 ? { p: mid.divideScalar(area), area } : null;
}
// first window a bullet (body space ray) goes through: { t, zone, p, n }
export function rayGlass(car, o, d) {
	const ray = new THREE.Ray(o, d), hit = new THREE.Vector3(); let best = null;
	eachGlass(car, (m, M) => {
		const g = m.geometry, n = count(g);
		for (let i = 0; i < n; i += 3) {
			const T = tri(g, M, i); if (!ray.intersectTriangle(_a, _b, _c, false, hit)) continue;
			const t = hit.distanceTo(o); if (best && t >= best.t) continue;
			best = { t, zone: T.zone, p: hit.clone(), n: new THREE.Vector3().subVectors(_b, _a).cross(_c.clone().sub(_a)).normalize() };
			if (best.n.dot(d) > 0) best.n.negate();
		}
	});
	return best;
}
const caster = new THREE.Raycaster();
// where a bullet meets the paintwork (body space)
export function rayPaint(car, o, d) {
	const u = car.obj.userData, all = bodyMeshes(car).filter(m => !isGlass(m.material)), paint = all.filter(m => m.material === u.bodyMat || m.material === u.paintRef?.material);
	const b = u.body.matrixWorld; caster.ray.origin.copy(o).applyMatrix4(b); caster.ray.direction.copy(d).transformDirection(b); caster.far = 12;
	const cast = list => { for (const m of list) m.updateWorldMatrix(true, false); return caster.intersectObjects(list, false)[0]; };
	const h = cast(paint) || cast(all.filter(m => !paint.includes(m))); if (!h) return null; // bumpers and lamps only when the paint was missed
	const n = h.normal ? h.normal.clone().transformDirection(h.object.matrixWorld).transformDirection(_inv.copy(b).invert()) : d.clone().negate();
	if (n.dot(d) > 0) n.negate();
	return { t: h.distance, p: h.point.clone().applyMatrix4(_inv.copy(b).invert()), n };
}
