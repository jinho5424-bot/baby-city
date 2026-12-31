// Level-of-detail helpers: far people become one skinned mesh, far cars a handful of meshes, far street props get
// automatically simplified geometry. The detailed models are untouched and come back when the camera is close.
import * as THREE from 'three';
import { toCreasedNormals, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';
import { lean } from './stow.js';

export const ready = MS.supported ? MS.ready.then(() => true, () => false) : Promise.resolve(false);
let ok = false; ready.then(v => ok = v);
export const enabled = () => ok;

// ---------------------------------------------------------------- matrices: skip work for things that are hidden or never move
function lazyUMW(force) {
	if (!this.visible) { this.matrixWorldNeedsUpdate = true; return; } // caught up as soon as it is shown again
	Object.getPrototypeOf(this).updateMatrixWorld.call(this, force); // the class's own version (skinned meshes have theirs)
}
export function lazy(root) { root.updateMatrixWorld = lazyUMW; return root; }
// a model whose meshes never move relative to their joint: only the joints are recomposed each frame
export function lazyModel(root) {
	lazy(root);
	root.traverse(o => { if (o.isMesh && !o.isSkinnedMesh) { o.updateMatrix(); o.matrixAutoUpdate = false; lazy(o); } });
	return root;
}
const noop = () => { };
export function freeze(o) { if (o.updateMatrixWorld === noop) return; o.updateMatrixWorld(true); o.matrixAutoUpdate = false; o.updateMatrixWorld = noop; }

// ---------------------------------------------------------------- simplification
// welds vertices on a grid (which also swallows buttons, laces and other specks), simplifies, returns plain triangles
const _v = new THREE.Vector3();
function reduce(list, grid, ratio, err) { // list: [{ geo, matrix }]
	const map = new Map(), pos = [], idx = [];
	for (const { geo, matrix } of list) {
		const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, flip = matrix && matrix.determinant() < 0;
		const t = [0, 0, 0];
		for (let i = 0; i < n; i += 3) {
			for (let k = 0; k < 3; k++) {
				const vi = I ? I.getX(i + k) : i + k;
				_v.fromBufferAttribute(P, vi); if (matrix) _v.applyMatrix4(matrix);
				const key = (Math.round(_v.x / grid) + 4096) * 67108864 + (Math.round(_v.y / grid) + 4096) * 8192 + (Math.round(_v.z / grid) + 4096);
				let id = map.get(key);
				if (id === undefined) { id = pos.length / 3; map.set(key, id); pos.push(_v.x, _v.y, _v.z); }
				t[k] = id;
			}
			if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
			if (flip) idx.push(t[0], t[2], t[1]); else idx.push(t[0], t[1], t[2]);
		}
	}
	if (!idx.length) return null;
	let index = new Uint32Array(idx); const P = new Float32Array(pos);
	const target = Math.max(12, Math.floor(index.length * ratio / 3) * 3);
	index = MS.simplify(index, P, 3, target, err, ['Prune'])[0];
	if (!index.length) return null;
	const out = new Float32Array(index.length * 3);
	for (let i = 0; i < index.length; i++) { const a = index[i] * 3; out[i * 3] = P[a]; out[i * 3 + 1] = P[a + 1]; out[i * 3 + 2] = P[a + 2]; }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(out, 3));
	return toCreasedNormals(g, .9);
}
// fewer triangles for an indexed glTF geometry, texture coordinates kept
const slimCache = new Map();
export function slim(geo, ratio, err = .05) {
	if (!ok || !geo.index || geo.index.count < 1200) return geo;
	const key = geo.uuid + ratio;
	if (slimCache.has(key)) return slimCache.get(key);
	const A = geo.attributes.position, P = new Float32Array(A.count * 3);
	for (let i = 0; i < A.count; i++) { P[i * 3] = A.getX(i); P[i * 3 + 1] = A.getY(i); P[i * 3 + 2] = A.getZ(i); }
	const g = new THREE.BufferGeometry();
	for (const k in geo.attributes) g.setAttribute(k, geo.attributes[k]);
	const [idx] = MS.simplify(Uint32Array.from(geo.index.array), P, 3, Math.floor(geo.index.count * ratio / 3) * 3, err);
	g.setIndex(new THREE.BufferAttribute(A.count < 65536 ? new Uint16Array(idx) : idx, 1));
	g.boundingSphere = geo.boundingSphere; g.boundingBox = geo.boundingBox;
	slimCache.set(key, g);
	return g;
}
// far version of a plain (colour only) prop geometry
export function farProp(geo, grid = .03, ratio = .3) {
	if (!ok) return geo;
	const g = reduce([{ geo }], grid, ratio, .05); if (!g) return geo;
	g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
	return g;
}

// ---------------------------------------------------------------- people: ~18-30 meshes / 48k triangles -> 1 skinned mesh / ~1k
const partCache = new Map(), farShapes = new Map(); let partNo = 0;
let humanMat = null;
const IDENT = new THREE.Matrix4();
function partGeo(o) {
	const m = o.matrix, head = o.parent.name === 'head' || o.userData.face, key = o.geometry.uuid + m.elements.map(e => Math.round(e * 1e3)).join();
	if (!partCache.has(key)) { const g = reduce([{ geo: o.geometry, matrix: m }], head ? .007 : .012, head ? .4 : .16, .06); partCache.set(key, g && mergeVertices(g, 1e-5)); } // corners that are the same are kept once
	return partCache.get(key);
}
function buildHumanFar(root) {
	const u = root.userData, joints = [], items = [];
	let n = 0;
	for (const o of [...u.all, ...u.det.filter(o => o.parent === u.head)]) { // with eyes, brows and lips: nobody is without a face
		if (o.parent === u.head) o.userData.face = true; const g = partGeo(o); if (!g) continue;
		let j = joints.indexOf(o.parent); if (j < 0) j = joints.push(o.parent) - 1;
		items.push([g, j, o.material.color]); n += g.attributes.position.count;
	}
	// people of the same build share one shape; only the colours are everybody's own (about 300 of them are alive)
	const key = items.map(([g, j]) => (g.userData.no ??= ++partNo) + ':' + j).join(); let S = farShapes.get(key);
	if (!S) {
		const pos = new Float32Array(n * 3), nor = new Int16Array(n * 4), si = new Uint8Array(n * 4), sw = new Uint8Array(n * 4), idx = []; let at = 0;
		for (const [g, j] of items) {
			const k = g.attributes.position.count, N = g.attributes.normal.array, I = g.index.array;
			pos.set(g.attributes.position.array, at * 3); for (let i = 0; i < I.length; i++) idx.push(I[i] + at);
			for (let i = at, q = 0; i < at + k; i++, q += 3) { for (let a = 0; a < 3; a++) nor[i * 4 + a] = Math.round(N[q + a] * 32767); si[i * 4] = j; sw[i * 4] = 255; }
			at += k;
		}
		S = new THREE.BufferGeometry(); S.setAttribute('position', new THREE.BufferAttribute(pos, 3)); S.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
		S.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); S.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); S.setIndex(new THREE.BufferAttribute(new Uint16Array(idx), 1)); farShapes.set(key, S);
	}
	const col = new Uint8Array(n * 4), geo = new THREE.BufferGeometry(); let at = 0;
	for (const [g, , c] of items) { const k = g.attributes.position.count; for (let i = at; i < at + k; i++) { col[i * 4] = c.r * 255; col[i * 4 + 1] = c.g * 255; col[i * 4 + 2] = c.b * 255; col[i * 4 + 3] = 255; } at += k; }
	for (const k in S.attributes) geo.setAttribute(k, S.attributes[k]); geo.setIndex(S.index); geo.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); lean(geo);
	humanMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .75 });
	const mesh = new THREE.SkinnedMesh(geo, humanMat);
	mesh.bind(new THREE.Skeleton(joints, joints.map(() => IDENT)), IDENT); // vertices are already in joint space
	mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.5); // fixed, so it is never re-measured from the skin
	mesh.boundingBox = new THREE.Box3(new THREE.Vector3(-1.2, -.6, -1.2), new THREE.Vector3(1.2, 2.2, 1.2));
	mesh.castShadow = false; mesh.receiveShadow = true; lazy(mesh);
	root.add(mesh); u.farMesh = mesh;
	return mesh;
}
// show exactly one representation of a person: 'near' (all parts), 'far' (one mesh) or 'none' (a real avatar stands in)
export function showHuman(root, mode) {
	const u = root.userData;
	if (mode === 'far' && !u.farMesh) { if (ok) buildHumanFar(root); else mode = 'near'; }
	if (u.show === mode) return;
	u.show = mode;
	for (const o of u.all) o.visible = mode === 'near';
	for (const o of u.det) o.visible = mode === 'near' && !!u.lodD;
	if (u.farMesh) u.farMesh.visible = mode === 'far';
}

// ---------------------------------------------------------------- cars: ~40 meshes / 30-46k triangles -> 3-4 meshes / ~2k
const carCache = new Map();
let carMat = null;
const GLASS = new THREE.Color(0x0c1115), TYRE = new THREE.Color(0x17181a);
function shown(o, top) { while (o && o !== top) { if (!o.visible) return false; o = o.parent; } return true; }
function carKey(u, occ) { return [u.type, u.V.model || '', u.real ? 1 : 0, u.realWheels ? 1 : 0, u.siren ? 1 : 0, occ, u.kitKey || ''].join(); }
function buildCarFar(g, occ) {
	const u = g.userData, inv = new THREE.Matrix4();
	const br = u.body.rotation.clone(), spins = u.wheels.map(w => [w.spin.rotation.x, w.pivot.rotation.y]);
	u.body.rotation.set(0, 0, 0); for (const w of u.wheels) { w.spin.rotation.x = 0; w.pivot.rotation.y = 0; }
	g.updateWorldMatrix(true, false); inv.copy(g.matrixWorld).invert();
	const groups = { paint: [], head: [], tail: [], sr: [], sb: [] }, rest = new Map();
	const wheelSet = new Set(u.wheels.map(w => w.pivot));
	g.traverse(o => {
		if (!o.isMesh || !shown(o, g) || o.userData.noFar) return;
		let inOcc = false, wheel = false;
		for (let p = o; p && p !== g; p = p.parent) { if (p.userData.occ) inOcc = true; if (wheelSet.has(p)) wheel = true; }
		if (inOcc && !occ) return;
		o.updateWorldMatrix(true, false);
		const it = { geo: o.userData.wearSrc || o.geometry, matrix: new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld) }, m = o.material;
		const k = m === u.paintRef?.material || m === u.bodyMat ? 'paint' : m === u.head ? 'head' : m === u.tail ? 'tail' : m === u.siren?.r ? 'sr' : m === u.siren?.b ? 'sb' : null;
		if (k) { groups[k].push(it); return; }
		const c = m.transparent || m.transmission > 0 ? GLASS : m.map && wheel ? TYRE : m.color, h = c.getHex();
		if (!rest.has(h)) rest.set(h, { c, list: [] });
		rest.get(h).list.push(it);
	});
	u.body.rotation.copy(br); u.wheels.forEach((w, i) => { w.spin.rotation.x = spins[i][0]; w.pivot.rotation.y = spins[i][1]; });
	const uv = q => { q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); return q; };
	const out = {};
	for (const k in groups) if (groups[k].length) { const q = reduce(groups[k], .02, k === 'paint' ? .3 : .2, .012); if (q) out[k] = uv(q); }
	const parts = []; let n = 0;
	for (const { c, list } of rest.values()) { const q = reduce(list, .025, .2, .02); if (q) { parts.push([q, c]); n += q.attributes.position.count; } }
	const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Uint8Array(n * 3); let at = 0;
	for (const [q, c] of parts) {
		const k = q.attributes.position.count;
		pos.set(q.attributes.position.array, at * 3); nor.set(q.attributes.normal.array, at * 3);
		for (let i = at; i < at + k; i++) { col[i * 3] = Math.min(1, c.r) * 255; col[i * 3 + 1] = Math.min(1, c.g) * 255; col[i * 3 + 2] = Math.min(1, c.b) * 255; }
		at += k;
	}
	const r = new THREE.BufferGeometry();
	r.setAttribute('position', new THREE.BufferAttribute(pos, 3)); r.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); r.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
	out.rest = r;
	return out;
}
export function carLod(g, far) {
	const u = g.userData;
	if (u.lod) return u.lod(g, far); // real models bring their own levels (realcars.js)
	if (!ok || !u.wheels) return;
	if (!far && !u.isFar) return;
	if (far) {
		let occ = 0; if (u.V.bike) for (const c of u.body.children) if (c.userData.occ) occ++;
		const key = carKey(u, occ);
		if (u.farKey !== key) { // first time, or the car changed (real wheels arrived, rider left)
			if (u.isFar) setCar(u, false);
			if (!carCache.has(key)) { const G = buildCarFar(g, occ); for (const k in G) lean(G[k]); carCache.set(key, G); }
			const G = carCache.get(key);
			carMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .4, metalness: .25 });
			if (u.far) g.remove(u.far);
			u.far = lazy(new THREE.Group()); u.far.visible = false;
			for (const k in G) {
				const mat = { paint: u.bodyMat, head: u.head, tail: u.tail, sr: u.siren?.r, sb: u.siren?.b, rest: carMat }[k];
				const m = new THREE.Mesh(G[k], mat); m.castShadow = k === 'paint' || k === 'rest'; m.receiveShadow = true; m.matrixAutoUpdate = false;
				u.far.add(m); if (k === 'paint') u.farPaint = m;
			}
			g.add(u.far); u.farKey = key; u.isFar = false;
		}
		if (!u.isFar && u.farPaint && u.paintRef) u.farPaint.material = u.paintRef.material; // follows repaints
	}
	if (u.isFar !== far) setCar(u, far);
}
function setCar(u, far) { u.isFar = far; u.far.visible = far; u.body.visible = !far; for (const w of u.wheels) w.pivot.visible = !far; }

// radius of the biggest copy in an instanced mesh
export function biggest(im) {
	const g = im.geometry, m = new THREE.Matrix4(); if (!g.boundingSphere) g.computeBoundingSphere();
	let s = 0; for (let i = 0; i < im.count; i++) { im.getMatrixAt(i, m); s = Math.max(s, m.getMaxScaleOnAxis()); }
	return g.boundingSphere.radius * s;
}
