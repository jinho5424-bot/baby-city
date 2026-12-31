// The guns at home: every weapon the player owns, carried or stowed, hangs on the wall of the house (home.js: the pieces 'armory' and 'rack').
//   createGunWall(c)      c: { S, guns(): arms.js, fetch(types): asks for the real models }
//                         phone(): the pictures of the guns stay off the chip: their colours are read off a small copy, corner by corner
//     hang(kind, parent)  puts the wall of that kind (WALLS_OF) into a piece of furniture; what hangs on it follows by and by
//     steps()             the work in slices, for a room that is put up while one walks towards it
//     tick(ms)            a slice each frame while one is inside; looks once a second whether something was bought, swapped or has its real model now
// All guns together are one mesh per material (the parts of 35 guns would be over 300 draws), with their real outline as a soft shadow on the board,
// pegs exactly under the metal, and a name plate each: gold for what the player carries.
import * as THREE from 'three';
import { WEAPONS } from './models.js';
import { spent } from './stow.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// the part of the wall where things hang: x from -w/2 to w/2, y from y0 to y1, z = face of the board; counter: where bombs stand
export const WALLS_OF = {
	armory: { w: 3.12, y0: .9, y1: 2.38, z: -.17, counter: { y: .735, z: .07, w: 3.1 } },
	rack: { w: 2.2, y0: .72, y1: 2.1, z: -.135, counter: { y: .503, z: .02, w: 2.1 } },
};
const LABEL = .046, GAP = .022, PX = 1024, CELL = [256, 42];

export function createGunWall(c) {
	const { S } = c, walls = {}; let job = null, looked = 0;
	const own = () => WEAPONS.map((w, i) => i).filter(i => i && S.weapons[i]);
	const keyOf = L => { const A = c.guns(); return L.map(i => i + ':' + A.sign(i, A.model(i))).join('|'); }, marksOf = L => { const A = c.guns(); return L.filter(i => A.inHand(i)).join(); };

	// one gun as plain numbers per material: x along the gun (muzzle to the right), y up, z away from the board, middle at 0, back at z = 0
	const flat = new Map();
	function flatten(i) {
		const A = c.guns(), g = A.model(i), key = A.sign(i, g), old = flat.get(i); if (old?.key === key) return old;
		const by = new Map(), M = new THREE.Matrix4(), I = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), q = new THREE.Color(), B = new THREE.Box3(); g.updateMatrixWorld(true); I.makeRotationY(Math.PI / 2).multiply(new THREE.Matrix4().copy(g.matrixWorld).invert());
		g.traverse(o => {
			if (!o.isMesh || !A.shown(o, g) || Array.isArray(o.material)) return; const G = o.geometry, P = G.attributes.position, n = G.attributes.normal, u = G.attributes.uv, K = o.material.vertexColors && G.attributes.color, ix = G.index, count = ix ? ix.count : P.count; M.multiplyMatrices(I, o.matrixWorld); N.getNormalMatrix(M);
			const hue = c.phone?.() && !K && u && o.material.map?.userData.hue, m = hue ? plain() : o.material; let e = by.get(m); if (!e) by.set(m, e = { P: [], N: [], U: [], K: [], I: [] }); const at = new Map(), s = Math.max(0, G.drawRange.start), t = Math.min(count, s + G.drawRange.count);
			for (let k = s; k < t; k++) { const a = ix ? ix.getX(k) : k; let b = at.get(a); if (b === undefined) { b = e.P.length / 3; at.set(a, b); v.fromBufferAttribute(P, a).applyMatrix4(M); B.expandByPoint(v); e.P.push(v.x, v.y, v.z); if (n) v.fromBufferAttribute(n, a).applyMatrix3(N).normalize(); else v.set(0, 0, 1); e.N.push(v.x, v.y, v.z); e.U.push(u ? u.getX(a) : 0, u ? u.getY(a) : 0); if (K) { q.fromBufferAttribute(K, a); e.K.push(q.r, q.g, q.b); } else if (hue) { const f = v => (v - Math.floor(v)) * 95.99 | 0, h = (f(o.material.map.flipY ? 1 - u.getY(a) : u.getY(a)) * 96 + f(u.getX(a))) * 4; q.setRGB(hue[h] / 255, hue[h + 1] / 255, hue[h + 2] / 255, THREE.SRGBColorSpace).multiply(o.material.color); e.K.push(q.r, q.g, q.b); } } e.I.push(b); }
		});
		const cx = (B.min.x + B.max.x) / 2, cy = (B.min.y + B.max.y) / 2; for (const e of by.values()) for (let k = 0; k < e.P.length; k += 3) { e.P[k] -= cx; e.P[k + 1] -= cy; e.P[k + 2] -= B.min.z; }
		const r = { key, by, l: B.max.x - B.min.x, h: B.max.y - B.min.y, d: B.max.z - B.min.z }; flat.set(i, r); return r;
	}
	// rows from the top: long ones first fill a row, small ones the gaps; everything a little smaller only when the wall would not hold it all
	function plan(L, W) {
		const stands = i => WEAPONS[i].base === 'throw', up = [], all = L.filter(i => !stands(i)).map(i => ({ i, l: flat.get(i).l, h: flat.get(i).h })).sort((a, b) => b.h - a.h || b.l - a.l); let rows, s = 1, H = W.y1 - W.y0, full = .7;
		for (; ; full < 1 ? full += .15 : s -= .03) { // rows with air between the guns while there is room
			rows = []; for (const o of all) { const l = Math.max(o.l * s, .2) + .05, h = o.h * s + LABEL + GAP; let r = rows.find(r => r.l + l <= W.w * Math.min(1, full)); if (!r) rows.push(r = { l: 0, h: 0, list: [] }); r.list.push({ ...o, w: l }); r.l += l; r.h = Math.max(r.h, h); }
			if (rows.reduce((a, r) => a + r.h, 0) <= H || s < .5) break;
		}
		const used = rows.reduce((a, r) => a + r.h, 0), gap = Math.max(0, Math.min(.1, (H - used) / (rows.length + 1))), few = rows.length < 5; let y = W.y1 - (few ? gap : Math.max(0, (H - used - gap * (rows.length - 1)) / 2));
		rows.sort((a, b) => a.h - b.h); if (few) rows.reverse(); for (const r of rows) { const sp = Math.min(.3, (W.w - r.l) / r.list.length); let x = -(r.l + sp * r.list.length) / 2; r.list.forEach(o => { up.push({ i: o.i, x: x + (o.w + sp) / 2, y: y - (r.h - LABEL - GAP) / 2, s, ly: y - (r.h - LABEL - GAP) - LABEL * .55 }); x += o.w + sp; }); y -= r.h + gap; }
		const T = L.filter(stands), C = W.counter, st = Math.min(.36, C.w / Math.max(1, T.length)); T.forEach((i, k) => up.push({ i, x: (k - (T.length - 1) / 2) * st, y: C.y + flat.get(i).h / 2, s: 1, stand: true, ly: C.y + .024 }));
		return up;
	}
	function* build(kind) {
		const W = WALLS_OF[kind], wall = walls[kind], L = own(), key = keyOf(L); wall.want = key; if (c.fetch) c.fetch(L.map(i => WEAPONS[i].type));
		for (const i of L) { flatten(i); yield; }
		const at = plan(L, W), by = new Map(), pegs = [], out = new THREE.Group(), GW = 512, GH = Math.round(GW * (W.y1 - W.y0 + .1) / (W.w + .1)), px = GW / (W.w + .1), dark = new Uint8ClampedArray(GW * GH), X = x => (x + W.w / 2 + .05) * px, Y = y => (W.y1 + .05 - y) * px;
		for (const p of at) {
			const f = flat.get(p.i), z = p.stand ? W.counter.z - f.d / 2 : W.z + .024, low = [9, 9], lx = [-.27, .27].map(q => q * f.l);
			for (const [m, e] of f.by) {
				let b = by.get(m); if (!b) by.set(m, b = []); const n = e.P.length / 3, P = new Float32Array(n * 3); for (let k = 0; k < n * 3; k += 3) { P[k] = p.x + e.P[k] * p.s; P[k + 1] = p.y + e.P[k + 1] * p.s; P[k + 2] = z + e.P[k + 2] * p.s; for (const j of [0, 1]) if (Math.abs(e.P[k] - lx[j]) < .025 && e.P[k + 1] < low[j]) low[j] = e.P[k + 1]; }
				b.push({ P, N: e.N, U: e.U, K: e.K, I: e.I });
				if (!p.stand) for (let k = 0; k < e.I.length; k += 3) { const [a, q, r] = [e.I[k] * 3, e.I[k + 1] * 3, e.I[k + 2] * 3]; stamp(dark, GW, GH, X(P[a]), Y(P[a + 1]), X(P[q]), Y(P[q + 1]), X(P[r]), Y(P[r + 1])); }
			}
			if (!p.stand) for (const j of [0, 1]) if (low[j] < 9) { const r = .0055, D = .03 + f.d * p.s * .75, g = new THREE.CylinderGeometry(r, r, D, 6), t = new THREE.SphereGeometry(r * 1.7, 8, 6), y = p.y + low[j] * p.s - r; g.rotateX(Math.PI / 2); g.translate(p.x + lx[j] * p.s, y, W.z + D / 2); t.translate(p.x + lx[j] * p.s, y + r * .5, W.z + D); pegs.push(g, t); }
			yield;
		}
		for (const [m, l] of by) {
			const n = l.reduce((a, e) => a + e.P.length, 0) / 3, t = l.reduce((a, e) => a + e.I.length, 0), P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), K = m.vertexColors ? new Float32Array(n * 3).fill(1) : null, I = n > 65535 ? new Uint32Array(t) : new Uint16Array(t); let a = 0, b = 0;
			for (const e of l) { P.set(e.P, a * 3); N.set(e.N, a * 3); U.set(e.U, a * 2); if (K && e.K.length) K.set(e.K, a * 3); for (const i of e.I) I[b++] = i + a; a += e.P.length / 3; }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); if (K) g.setAttribute('color', new THREE.BufferAttribute(K, 3)); g.setIndex(new THREE.BufferAttribute(I, 1)); spent(g, true); const o = new THREE.Mesh(g, m); o.receiveShadow = true; out.add(o); yield;
		}
		if (pegs.length) out.add(new THREE.Mesh(mergeGeometries(pegs), peg())); if (at.length) out.add(shade(dark, GW, GH, W)); yield;
		clear(wall); wall.key = key; wall.when = performance.now(); wall.at = at; wall.marks = null; wall.guns = out; wall.group.add(out); plates(wall, W);
	}
	let _plain = null; const plain = () => _plain ||= new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .46, metalness: .35 });
	let _peg = null, _under = null; const peg = () => _peg ||= new THREE.MeshStandardMaterial({ color: 0x9a9fa4, roughness: .35, metalness: .8 }), under = () => _under ||= new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .6 });
	// a triangle into the coarse picture of what covers the board
	function stamp(D, w, h, ax, ay, bx, by, cx, cy) {
		const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(w - 1, Math.floor(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(h - 1, Math.floor(Math.max(ay, by, cy))); if (x1 - x0 < 2 && y1 - y0 < 2) { D[(y0 + y1 >> 1) * w + (x0 + x1 >> 1)] = 255; return; }
		const A = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax); if (!A) return; for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const X = x + .5, Y = y + .5, u = ((bx - X) * (cy - Y) - (by - Y) * (cx - X)) / A, v = ((cx - X) * (ay - Y) - (cy - Y) * (ax - X)) / A; if (u >= -.1 && v >= -.1 && u + v <= 1.1) D[y * w + x] = 255; }
	}
	function shade(D, w, h, W) {
		let a = new Float32Array(D), b = new Float32Array(w * h); const blur = (s, t, st, len, other, os) => { const r = 3; for (let o = 0; o < other; o++) { let sum = 0; for (let i = -r; i < len; i++) { if (i + r < len) sum += s[o * os + (i + r) * st]; if (i - r - 1 >= 0) sum -= s[o * os + (i - r - 1) * st]; if (i >= 0) t[o * os + i * st] = sum / (r * 2 + 1); } } };
		for (let k = 0; k < 2; k++) { blur(a, b, 1, w, h, w); blur(b, a, w, h, w, 1); } const px = new Uint8Array(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[((h - 1 - y) * w + x) * 4 + 3] = a[y * w + x] * .72;
		const t = new THREE.DataTexture(px, w, h); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; const o = new THREE.Mesh(new THREE.PlaneGeometry(W.w + .1, W.y1 - W.y0 + .1), new THREE.MeshBasicMaterial({ map: t, color: 0, transparent: true, depthWrite: false })); o.position.set(.008, (W.y0 + W.y1) / 2 - .028, W.z + .004); o.renderOrder = 1; return o; // the light comes from above
	}
	// name plates, all from one small picture
	function plates(wall, W) {
		const L = wall.at, key = marksOf(L.map(p => p.i)); if (wall.marks === key || !L.length) return; wall.marks = key; const A = c.guns(), n = L.length, cols = PX / CELL[0], H = 512, cv = wall.cv ||= Object.assign(document.createElement('canvas'), { width: PX, height: H }), x = cv.getContext('2d'), P = [], U = [], I = [], N = []; x.clearRect(0, 0, PX, H); x.textAlign = 'center'; x.textBaseline = 'middle';
		L.slice(0, cols * Math.floor(H / CELL[1])).forEach((p, k) => {
			const X = k % cols * CELL[0], Y = Math.floor(k / cols) * CELL[1], me = A.inHand(p.i), s = WEAPONS[p.i].name; x.font = '700 27px system-ui'; const w = Math.min(CELL[0] - 4, x.measureText(s).width + 26), r = p.stand ? .036 : .04, W2 = r * w / 38 / 2, z = p.stand ? W.counter.z + .152 : W.z + .012; x.fillStyle = me ? '#e7ca79' : '#e9e6dc'; x.fillRect(X + CELL[0] / 2 - w / 2, Y + 2, w, 38); x.strokeStyle = me ? '#8c6d1f' : '#8f8d86'; x.lineWidth = 2; x.strokeRect(X + CELL[0] / 2 - w / 2 + 2, Y + 4, w - 4, 34); x.fillStyle = '#1b1c1a'; x.fillText(s, X + CELL[0] / 2, Y + 22, w - 14);
			const u0 = (X + CELL[0] / 2 - w / 2) / PX, u1 = (X + CELL[0] / 2 + w / 2) / PX, v0 = 1 - (Y + 40) / H, v1 = 1 - (Y + 2) / H, a = P.length / 3; P.push(p.x - W2, p.ly - r / 2, z, p.x + W2, p.ly - r / 2, z, p.x + W2, p.ly + r / 2, z, p.x - W2, p.ly + r / 2, z); U.push(u0, v0, u1, v0, u1, v1, u0, v1); for (let j = 0; j < 4; j++) N.push(0, 0, 1); I.push(a, a + 1, a + 2, a, a + 2, a + 3);
		});
		if (!wall.tex) { wall.tex = new THREE.CanvasTexture(cv); wall.tex.colorSpace = THREE.SRGBColorSpace; wall.tex.anisotropy = 4; } wall.tex.needsUpdate = true;
		if (wall.plate) { wall.plate.removeFromParent(); wall.plate.geometry.dispose(); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); const m = wall.mat ||= under().clone(); m.map = wall.tex; wall.plate = new THREE.Mesh(g, m); wall.group.add(wall.plate);
	}
	function clear(wall) { if (!wall.guns) return; wall.guns.removeFromParent(); for (const o of wall.guns.children) { o.geometry.dispose(); if (o.material.map?.isDataTexture) { o.material.map.dispose(); o.material.dispose(); } } wall.guns = null; }

	function hang(kind, parent) { const w = walls[kind] ||= { group: Object.assign(new THREE.Group(), { userData: { shared: true } }), key: null }; parent.add(w.group); looked = 0; }
	const next = () => { for (const k in walls) { const w = walls[k]; if (!w.group.parent) continue; const L = own(); if (keyOf(L) !== w.key) return build(k); plates(w, WALLS_OF[k]); } return null; };
	function* steps() { for (let j; (j = next());) yield* j; }
	function tick(ms = 4) { const t = performance.now(); if (!job) { if (flat.size && Object.values(walls).every(w => t - (w.when || 0) > 8000)) flat.clear(); if (t - looked < 1000) return; looked = t; job = next(); if (!job) return; } while (performance.now() - t < ms) if (job.next().done) { job = null; looked = 0; return; } }
	// when home is left behind the numbers go, the finished wall stays for the next visit
	function rest() { job = null; flat.clear(); for (const k in walls) walls[k].group.removeFromParent(); }
	return { hang, steps, tick, rest, fresh() { looked = 0; }, walls };
}
