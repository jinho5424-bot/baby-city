// Doors of cars other than the driver's own. In the models only the driver's door is a piece of its own, the others are part of the body.
// Here they are cut out of the body along their outline (cardoors.json, made by tools/cars/doors.mjs) at the moment they open, and the whole
// body comes back when they shut. A car with its doors shut therefore costs nothing extra, and dents, paint and stickers come along.
// Names: F or B (front, rear) + L or R (x > 0, x < 0); S = the sliding door of the van, on the right; T and U = the lid of the boot (cartrunk.js).
import * as THREE from 'three';
import { lazyModel } from './perf.js';
import OUT from './cardoors.json';
import { lidKeys, lidSkin, lidCut, lidTurn, kitCut, onLid } from './cartrunk.js';

const DEEP = .16, SLIM = .09, ROW = .025; // how thick a door is below and beside the window; height of the rows its skin is measured in
const lining = new THREE.MeshStandardMaterial({ color: 0x1b1c1f, roughness: .85, side: THREE.BackSide }); lining.name = 'door lining';
const shut = new Set(); // cars with a door that is moving by itself: { u, key, t, secs }

const outline = (u, key) => { const o = OUT[u.V.real]; if (!o) return null; return key === 'S' ? o.S : key[0] === 'F' ? o.F : o.R; };
const sideOf = key => key === 'S' || key[1] === 'R' ? -1 : 1;
const lampy = o => /tail|lens|head/.test(o.userData.key || ''), isLid = key => key === 'T' || key === 'U', cuttable = (u, key) => isLid(key) ? lidKeys(u).includes(key) : !!outline(u, key);
const own = (u, key) => !!u.parts?.door && key === (u.doorSide > 0 ? 'FL' : 'FR');
// the door that leads to a place in the car; at: [x, y, z] of the seat
export function doorOf(u, at) {
	const o = OUT[u.V.real], side = at[0] > 0 ? 'L' : 'R'; if (!o || !u.real) return u.parts?.door ? 'F' + (u.doorSide > 0 ? 'L' : 'R') : null;
	const rear = at[2] < u.seat[2] - .4; if (rear && o.S) return 'S'; return (rear && o.R ? 'B' : 'F') + side;
}
// where one stands to open it: [x, z] in the car's own space
export function besides(u, key, at) {
	const p = key && outline(u, key), s = key ? sideOf(key) : Math.sign(at[0]) || 1; return [s * (u.V.W / 2 + .42), p && (key[0] === 'B' || key === 'S') ? (Math.min(...p.map(q => q[0])) + Math.max(...p.map(q => q[0]))) / 2 : at[2] + .12];
}

// ---------------------------------------------------------------- cutting
const cells = new Map(); // outline -> triangles, all turning the same way
function cellsOf(p) {
	if (cells.has(p)) return cells.get(p); const v = p.map(q => new THREE.Vector2(q[0], q[1]));
	const c = THREE.ShapeUtils.triangulateShape(v, []).map(t => { const [a, b, d] = t.map(i => v[i]); return (b.x - a.x) * (d.y - a.y) - (b.y - a.y) * (d.x - a.x) > 0 ? [a, b, d] : [a, d, b]; });
	cells.set(p, c); return c;
}
// how far out the skin is at each height, from the whole row, so that a mirror does not count
const skins = new WeakMap();
function skinOf(u, key, meshes) {
	const at = meshes.find(o => /paint/.test(o.userData.key)) || meshes[0], geo = at.userData.wearSrc || at.geometry; let m = skins.get(geo); if (!m) skins.set(geo, m = {}); if (m[key]) return m[key];
	const poly = outline(u, key), s = sideOf(key), y0 = Math.min(...poly.map(q => q[1])), y1 = Math.max(...poly.map(q => q[1])), z0 = Math.min(...poly.map(q => q[0])), z1 = Math.max(...poly.map(q => q[0])), n = Math.ceil((y1 - y0) / ROW) + 1, W = 24, far = new Float32Array(n * W);
	const inside = (z, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [a, b] = poly[i], [d, e] = poly[j]; if (b > y !== e > y && z < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
	for (const o of meshes) {
		const P = o.geometry.attributes.position, I = o.geometry.index, N = I ? I.count : P.count;
		for (let t = 0; t < N; t += 3) {
			const [a, b, c] = [0, 1, 2].map(k => I ? I.getX(t + k) : t + k), ax = P.getX(a) * s, bx = P.getX(b) * s, cx = P.getX(c) * s; if (ax < .3 || bx < .3 || cx < .3) continue;
			const ay = (P.getY(a) - y0) / ROW, by = (P.getY(b) - y0) / ROW, cy = (P.getY(c) - y0) / ROW, k = W / (z1 - z0), az = (P.getZ(a) - z0) * k, bz = (P.getZ(b) - z0) * k, cz = (P.getZ(c) - z0) * k, d = (by - cy) * (az - cz) + (cz - bz) * (ay - cy); if (Math.abs(d) < 1e-9) continue;
			for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(n - 1, Math.max(ay, by, cy)); y++) for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz))); z <= Math.min(W - 1, Math.max(az, bz, cz)); z++) {
				const p = ((by - cy) * (z - cz) + (cz - bz) * (y - cy)) / d, q = ((cy - ay) * (z - cz) + (az - cz) * (y - cy)) / d, r = 1 - p - q; if (p < -1e-6 || q < -1e-6 || r < -1e-6) continue;
				const x = p * ax + q * bx + r * cx, i = y * W + z; if (x > far[i]) far[i] = x;
			}
		}
	}
	const row = [], wide = []; for (let y = 0; y < n; y++) { const v = []; for (let z = 0; z < W; z++) if (far[y * W + z] && inside(z0 + z / W * (z1 - z0), y0 + y * ROW)) v.push(far[y * W + z]); v.sort((a, b) => a - b); row.push(v.length ? v[v.length >> 1] : 0); wide.push(v.length); }
	for (let y = 1; y < n; y++) if (!row[y]) row[y] = row[y - 1]; for (let y = n - 2; y >= 0; y--) if (!row[y]) row[y] = row[y + 1];
	const most = Math.max(...row), belt = u.eye[1] - .3, mid = row[n >> 1] || most;
	return m[key] = { x: y => row[Math.max(0, Math.min(n - 1, Math.round((y - y0) / ROW)))], belt, hinge: [s * Math.min(mid, most), (y0 + y1) / 2, z1 - .01], box: [z0, z1, y0, y1] };
}
// geometry -> { door, rest }; shared by every car that wears the same geometry
const cuts = new WeakMap();
function cut(geo, u, key, skin) {
	let m = cuts.get(geo); if (!m) cuts.set(geo, m = {}); if (m[key] !== undefined) return m[key];
	const names = Object.keys(geo.attributes), A = names.map(k => geo.attributes[k]), P = geo.attributes.position, I = geo.index, N = I ? I.count : P.count, s = sideOf(key), C = cellsOf(outline(u, key)), [z0, z1, y0, y1] = skin.box, front = key[0] === 'F';
	const size = A.map(a => a.itemSize), W = size.reduce((a, b) => a + b, 0), at = names.indexOf('position'), po = size.slice(0, at).reduce((a, b) => a + b, 0), rest = [], add = [], door = [];
	const read = i => { const v = []; for (let a = 0; a < A.length; a++) for (let c = 0; c < size[a]; c++) v.push(A[a].getComponent(i, c)); return v; }, mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
	const thick = (x, y) => { const o = skin.x(y); return x > o - (y > skin.belt ? SLIM : DEEP); };
	// the part of polygon p to the left of a -> b, and what is left over
	const split = (p, a, b) => {
		const D = p.map(v => (b.x - a.x) * (v[po + 1] - a.y) - (b.y - a.y) * (v[po + 2] - a.x)), l = [], r = [];
		for (let i = 0; i < p.length; i++) { const j = (i + 1) % p.length, d = D[i], e = D[j]; if (d >= 0) l.push(p[i]); if (d <= 0) r.push(p[i]); if (d > 0 && e < 0 || d < 0 && e > 0) { const q = mix(p[i], p[j], d / (d - e)); l.push(q); r.push(q); } }
		return [l, r];
	};
	const fan = (p, to) => { for (let i = 2; i < p.length; i++) { const [a, b, c] = [p[0], p[i - 1], p[i]], ux = b[po] - a[po], uy = b[po + 1] - a[po + 1], uz = b[po + 2] - a[po + 2], vx = c[po] - a[po], vy = c[po + 1] - a[po + 1], vz = c[po + 2] - a[po + 2]; if (Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) > 1e-8) to.push(a, b, c); } };
	for (let t = 0; t < N; t += 3) {
		const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2, ya = P.getY(a), yb = P.getY(b), yc = P.getY(c), za = P.getZ(a), zb = P.getZ(b), zc = P.getZ(c), xa = P.getX(a) * s, xb = P.getX(b) * s, xc = P.getX(c) * s;
		if (Math.max(xa, xb, xc) < .3 || Math.max(ya, yb, yc) < y0 || Math.min(ya, yb, yc) > y1 || Math.max(za, zb, zc) < z0 || Math.min(za, zb, zc) > z1 + .3) { rest.push(a, b, c); continue; }
		const x = (xa + xb + xc) / 3, y = (ya + yb + yc) / 3; if (front && y > skin.belt - .15 && y < skin.belt + .45 && x > skin.x(y) + .07 && Math.min(za, zb, zc) > (z0 + z1) / 2 && Math.max(za, zb, zc) - Math.min(za, zb, zc) < .22) { door.push(read(a), read(b), read(c)); continue; } // the mirror goes with its door
		if (Math.min(za, zb, zc) > z1 || !thick(Math.max(xa, xb, xc), y)) { rest.push(a, b, c); continue; }
		let left = [[read(a), read(b), read(c)]], hit = false; const got = [];
		for (const T of C) {
			const next = []; for (const p of left) { let q = p; const off = []; for (let e = 0; e < 3 && q.length > 2; e++) { const [l, r] = split(q, T[e], T[(e + 1) % 3]); if (r.length > 2) off.push(r); q = l; }
				if (q.length > 2) { const n = q.length, mx = q.reduce((k, v) => k + v[po], 0) / n * s, my = q.reduce((k, v) => k + v[po + 1], 0) / n; if (thick(mx, my)) { got.push(q); hit = true; next.push(...off); continue; } } next.push(p); }
			left = next;
		}
		if (!hit) rest.push(a, b, c); else { for (const p of got) fan(p, door); for (const p of left) fan(p, add); }
	}
	if (!door.length) return m[key] = null;
	const build = (n0, list, index) => {
		const g = new THREE.BufferGeometry(); let o = 0;
		names.forEach((k, a) => { const w = size[a], d = new Float32Array((n0 + list.length) * w); if (n0 && !A[a].isInterleavedBufferAttribute && A[a].array instanceof Float32Array) d.set(A[a].array.subarray(0, n0 * w)); else for (let i = 0; i < n0; i++) for (let c = 0; c < w; c++) d[i * w + c] = A[a].getComponent(i, c); list.forEach((v, i) => { for (let c = 0; c < w; c++) d[(n0 + i) * w + c] = v[o + c]; }); o += w; g.setAttribute(k, new THREE.BufferAttribute(d, w)); });
		if (index) { list.forEach((_, i) => index.push(n0 + i)); g.setIndex(index); }
		return g;
	};
	const r = build(P.count, add, rest), d = build(0, door), D = d.attributes.position; for (let i = 0; i < D.count; i++) D.setXYZ(i, D.getX(i) - skin.hinge[0], D.getY(i) - skin.hinge[1], D.getZ(i) - skin.hinge[2]);
	if (!geo.boundingSphere) geo.computeBoundingSphere(); r.boundingSphere = geo.boundingSphere.clone(); d.computeBoundingSphere();
	return m[key] = { rest: r, door: d };
}

// ---------------------------------------------------------------- opening
const bodyOf = u => u.real.children.filter(o => o.isMesh && o.userData.key || o.isMesh && o === u.parts.livery);
function whole(u) { const D = u.cutDoors; if (!D) return; for (const [o, p, x, y, z] of D.moved || []) { o.position.set(x, y, z); o.updateMatrix(); p.add(o); } D.moved = null; for (const [o, q] of D.base) if (o.geometry === q.rest) o.geometry = q.geo; D.base.clear(); for (const g of D.groups.values()) g.removeFromParent(); D.groups.clear(); }
function carve(u) {
	const D = u.cutDoors; whole(u);
	for (const key of [...D.open.keys()].sort()) {
		const lid = isLid(key), meshes = bodyOf(u), skin = lid ? lidSkin(u, key, meshes) : skinOf(u, key, meshes), g = new THREE.Group(); g.name = 'door ' + key; g.position.set(...skin.hinge); g.userData.x0 = skin.hinge[0]; g.userData.z0 = skin.hinge[2]; g.rotation.order = 'ZYX';
		if (lid) for (const o of [...u.real.children]) if (o.isMesh && !o.userData.key && o !== u.parts.livery && onLid(u, key, o)) { (D.moved ||= []).push([o, u.real, ...o.position.toArray()]); o.position.sub(g.position); g.add(o); }
		for (const o of lid && u.kitG ? [...meshes, ...u.kitG.children.filter(q => q.isMesh)] : meshes) {
			const q = lid ? (meshes.includes(o) ? lidCut : kitCut)(o.geometry, u, key, skin, lampy(o)) : cut(o.geometry, u, key, skin); if (!q) continue; const had = D.base.get(o); D.base.set(o, { geo: had ? had.geo : o.geometry, rest: q.rest }); o.geometry = q.rest;
			const d = new THREE.Mesh(q.door, o.material); d.castShadow = o.castShadow; d.receiveShadow = true; d.renderOrder = o.renderOrder; g.add(d);
			if (o === u.parts.paint) { const b = new THREE.Mesh(q.door, lining); if (lid) b.position.set(0, key === 'T' && skin.front ? -.02 : -.015, skin.front ? 0 : .015); else b.position.x = -Math.sign(skin.hinge[0]) * .02; g.add(b); }
		}
		lazyModel(g); u.real.add(g); D.groups.set(key, g);
	}
}
function turn(u, key, g, k) {
	if (isLid(key)) { lidTurn(u, key, g, k); return; }
	const s = sideOf(key); if (key === 'S') { g.position.x = g.userData.x0 + s * .13 * Math.min(1, k * 4); g.position.z = g.userData.z0 - 1.25 * Math.max(0, (k - .15) / .85); return; }
	const W = u.parts.door?.userData.swing; if (!W || key[0] === 'B') { g.rotation.y = -s * k * 1.1; return; }
	for (const [ax, a] of W) g.rotation[ax] = (ax === 'x' || s === (u.doorSide || 1) ? a : -a) * k; // doors that go up
}
// k: 0 shut .. 1 open
export function setDoor(u, key, k) {
	if (!key) return;
	if (own(u, key)) { const d = u.parts.door, W = d.userData.swing; if (W) { d.rotation.order = 'ZYX'; for (const [ax, a] of W) d.rotation[ax] = a * k; } else d.rotation.y = -(u.doorSide || 1) * k * 1.1; return; }
	if (!u.real || !cuttable(u, key)) return; const D = u.cutDoors ||= { open: new Map(), base: new Map(), groups: new Map() };
	if (k <= .001) { if (D.open.delete(key)) { if (D.open.size) carve(u); else whole(u); } return; }
	const fresh = !D.open.has(key); D.open.set(key, k); let stale = fresh; for (const [o, q] of D.base) if (o.geometry !== q.rest) stale = true; // the level of detail changed
	if (stale) carve(u);
	for (const [n, v] of D.open) turn(u, n, D.groups.get(n), v);
}
export const slam = u => { const D = u.cutDoors; if (D?.open.size) { D.open.clear(); whole(u); } for (const q of shut) if (q.u === u) shut.delete(q); };
// cuts ahead of time, one mesh a frame, so that the frame in which the door opens is not a long one
const ahead = [];
export function warm(u, key) { if (!key || !u.real || own(u, key) || !cuttable(u, key) || u.cutDoors?.open.size) return; const m = bodyOf(u), lid = isLid(key); let skin; for (const o of m) ahead.push(() => { if (!u.cutDoors?.open.size) { if (skin ||= lid ? lidSkin(u, key, m) : skinOf(u, key, m)) (lid ? lidCut : cut)(o.geometry, u, key, skin, lampy(o)); } }); }
// somebody gets in or out: opens and shuts by itself
export function swing(u, key, secs = 1.35, open = false) { // open: it stands open already
	if (!key) return; for (const q of shut) if (q.u === u && q.key === key) { q.t = Math.min(q.t, q.secs * .35); return; } shut.add({ u, key, t: open ? secs * .7 : 0, secs });
}
const ease = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export function update(dt) {
	ahead.shift()?.();
	 for (const q of shut) { q.t += dt; const k = q.t / q.secs; if (k >= 1) { shut.delete(q); setDoor(q.u, q.key, 0); } else setDoor(q.u, q.key, Math.min(ease(k / .28), ease((1 - k) / .3))); } }
