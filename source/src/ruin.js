// Everything in town can be broken: craters in asphalt and earth, holes blown into walls, buildings that come down in pieces and leave a
// heap of rubble, walls and fences with a gap in them. Props and trees are in breakables.js; carve.js does the cutting.
//   blast(p, r)          what an explosion does to the ground and to everything built
//   wave(p, r)           flattens the buildings round a very big one, outwards
//   ram(solid, car, v)   a car or tank drives into something. True when it gave way
//   forget(rect)         puts everything in { x0, z0, x1, z1 } back at once, without a show (a piece of map is about to be unloaded)
//   isRuined(solid)
// Damage belongs to a place in the world, never to an index or a mesh that has to live on. It is repaired by itself once nobody looks.
import * as THREE from 'three';
import { world, solidsNear, gridAdd, gridDrop } from './world.js';
import { relief, baseY, surf, SURF, CURB } from './land.js';
import { createCarver, boxBody, lumpBody, wellBody, split } from './carve.js';
import { massOf } from './drive.js';
import * as HS from './shapes.js';

const V3 = THREE.Vector3, R = Math.random, clamp = THREE.MathUtils.clamp, smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const wob = (x, z) => Math.sin(x * 1.9 + z * .7) * .5 + Math.sin(z * 2.3 - x * 1.1) * .3 + Math.sin(x * .6 + z * 3.7) * .2; // -1..1
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new V3(), _w = new V3(), _s = new V3(), _c = new THREE.Color();

// c: { scene, camera, mobile, fx, br, player(), inside(): where the player's room is or null, smoke(p, colour, size, life), rumble(p, volume 0..1), shake(v), crush(box, seconds) }
export function createRuin(c) {
	const { scene, camera, mobile, fx } = c, carver = createCarver(scene, o => HS.refit(o.geometry));
	const craters = [], holes = [], falls = [], gaps = [], queue = []; // falls: buildings in ruins, gaps: pieces out of long walls
	const MAX = { crater: mobile ? 16 : 44, hole: mobile ? 10 : 36, fall: mobile ? 10 : 46, bits: mobile ? 44 : 130, keep: mobile ? 9 : 24 };
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .97, transparent: true, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); // craters fade out into the street
	const heap = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
	const dressUp = () => { if (mat.normalMap || !world.materials) return; for (const m of [mat, heap]) { m.map = world.materials.gravel.map; m.normalMap = world.materials.gravel.normalMap; } };
	dressUp();
	const seedMesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); { const g = seedMesh.geometry; for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 4]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(3 * n), n)); } // so that the shader is ready before the first crater
	seedMesh.receiveShadow = true; seedMesh.frustumCulled = false; const seedHeap = seedMesh.clone(); seedHeap.geometry = seedMesh.geometry.clone(); seedHeap.geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(9), 3)); seedHeap.material = heap; scene.add(seedMesh, seedHeap); let warm = 20;
	const away = (x, z) => Math.hypot(x - c.player().pos.x, z - c.player().pos.z), fr = new THREE.Frustum(), ball = new THREE.Sphere();
	const seenNow = (x, y, z, r) => { ball.center.set(x, y, z); ball.radius = r; return fr.intersectsSphere(ball); };
	const colour = (h, k = 1) => { _c.set(h); return [_c.r * k, _c.g * k, _c.b * k]; };

	// ---------------------------------------------------------------- craters
	const OUT = 1.6; // the thrown-out earth reaches this many radii
	const profile = (q, d) => d < q.R ? -q.D + (q.D + q.rim) * smooth(d / q.R) ** 1.25 : d < q.R * OUT ? q.rim * (1 - (d - q.R) / (q.R * (OUT - 1))) ** 2 : 0;
	const underBuilding = (x, z) => solidsNear(x, z, 1).some(s => s.kind === 'building' && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1);
	function crater(x, z, rad) {
		if (world.holy?.(x - rad, z - rad, x + rad, z + rad)) return null;
		const s = surf(x, z); if (s === SURF.WATER || s === SURF.PIER || underBuilding(x, z)) return null;
		for (const q of craters) { // digging on in an old crater makes it wider and deeper
			const d = Math.hypot(q.x - x, q.z - z); if (d > Math.max(q.R, rad) * .8) continue;
			const k = rad * rad / (rad * rad + q.R * q.R); x = q.x + (x - q.x) * k; z = q.z + (z - q.z) * k; rad = Math.min(11, Math.sqrt(q.R * q.R + rad * rad * .7)); fill(q); break;
		}
		if (craters.length >= MAX.crater) fill(craters.reduce((a, b) => away(b.x, b.z) + b.t * .3 > away(a.x, a.z) + a.t * .3 ? b : a));
		const base = baseY(x, z), under = new Set(); // the sea lies under the town at -0.45: a crater must not reach it
		if (base < -.2) return null;
		const D = s === SURF.BRIDGE ? .22 : clamp(rad * .36, .12, Math.max(.16, Math.min(3, base + .4))), rim = clamp(Math.min(rad * .13, D * .75), .05, .75) * (s === SURF.BRIDGE ? .5 : 1), o = rad * OUT;
		const q = { x, z, R: rad, D, rim, t: 0, x0: x - o, x1: x + o, z0: z - o, z1: z + o, f: (a, b) => profile(q, Math.hypot(a - x, b - z)) };
		q.cut = { ground: true, bodies: [wellBody(x, z, rad * .95, base - 4, base + 4)], box: carver.box(x - rad, base - 4, z - rad, x + rad, base + (s === SURF.PATCH ? 4 : 1.2), z + rad) };
		carver.cut(q.cut, M => under.add(M.o.material.name)); relief.add(q); craters.push(q); q.mesh = bowl(q, ['road', 'walk', 'lot', 'track', 'court', 'slab', 'base', 'floor', 'concrete'].some(k => under.has(k)), under.has('walk') || under.has('lot') || under.has('slab')); scene.add(q.mesh); return q;
	}
	function bowl(q, hard, pale) {
		dressUp(); const A = mobile ? 26 : 40, rings = [0, .18, .36, .52, .66, .78, .88, .96, 1.02, 1.1, 1.22, 1.4, 1.75, 2.1], P = [], N = [], U = [], C = [], I = [], seed = R() * 90;
		const soil = colour(0x8a6b4c), deep = colour(0x5a432f), base = colour(hard ? 0x8d867c : 0x7a6044), top = colour(hard ? (pale ? 0x6f6a62 : 0x4a4948) : 0x65503a), y0 = baseY(q.x, q.z);
		rings.forEach((k, i) => {
			for (let j = 0; j < A; j++) {
				const a = j / A * 6.2832, n = wob(Math.cos(a) * 4 + seed, Math.sin(a) * 4 + k * 3), d = q.R * k * (1 + (i > 3 && i < 13 ? n * .05 : 0)), x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d;
				const flat = i > 11, y = baseY(x, z) + profile(q, d) + (flat ? .012 : i ? n * .045 * Math.min(1.5, q.R) : 0) + .012; P.push(x, Math.max(y, y0 - q.D - .02), z); U.push(x / 2, z / 2);
				const w = k < .35 ? k / .35 : 1, L = k < .35 ? deep : k < .72 ? soil : k < 1 ? base : top, M = k < .35 ? soil : L, g = .8 + n * .25; C.push(...[0, 1, 2].map(e => (L[e] * (1 - w) + M[e] * w) * g * (k > 1 ? .8 : 1)), k < 1.2 ? 1 : k < 1.35 ? .85 + n * .15 : k < 1.5 ? .5 + n * .3 : k < 1.9 ? .18 + n * .16 : 0);
				if (i) { const a0 = (i - 1) * A + j, a1 = (i - 1) * A + (j + 1) % A, b0 = i * A + j, b1 = i * A + (j + 1) % A; I.push(a0, a1, b0, a1, b1, b0); }
			}
		});
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 4)); g.setIndex(I); g.computeVertexNormals();
		const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = .6; m.userData.skip = false;
		if (hard) { // slabs of the broken surface, heaved up round the edge
			const B = new Blocks(), n = Math.round(clamp(q.R * 7, 6, mobile ? 18 : 40));
			for (let i = 0; i < n; i++) {
				const a = (i + R() * .7) / n * 6.2832, k = R() < .25 ? .5 + R() * .35 : .93 + R() * .3, d = q.R * k, x = q.x + Math.cos(a) * d, z = q.z + Math.sin(a) * d, w = Math.min(1.5, q.R * (.14 + R() * .24)), up = k > .9 ? .25 + R() * .5 : (R() - .5) * 1.2;
				B.slab(x, baseY(x, z) + profile(q, d) + .03, z, w * (1 + R() * .7), .1 + R() * .05, w, -a + Math.PI / 2, up, (R() - .5) * .4, pale && i % 2 ? 0x9a958c : i % 3 ? 0x3b3b3c : 0x4a4947);
			}
			const s = B.mesh(heap); s.castShadow = true; m.add(s);
		}
		return m;
	}
	function fill(q) { const i = craters.indexOf(q); if (i < 0) return; craters.splice(i, 1); relief.drop(q); carver.uncut(q.cut); drop(q.mesh); }
	function drop(o) { if (!o) return; o.removeFromParent(); o.traverse(m => m.geometry?.dispose()); }

	// ---------------------------------------------------------------- little builder for slabs, bars and heaps: one mesh for all of them
	class Blocks {
		constructor() { this.p = []; this.n = []; this.u = []; this.c = []; }
		quad(a, b, d, e, n, col) { for (const v of [a, b, d, a, d, e]) { this.p.push(v[0], v[1], v[2]); this.n.push(n[0], n[1], n[2]); const u = Math.abs(n[1]) > .6 ? [v[0], v[2]] : Math.abs(n[0]) > .6 ? [v[2], v[1]] : [v[0], v[1]]; this.u.push(u[0] / 2, u[1] / 2); this.c.push(...col); } }
		slab(x, y, z, w, h, d, ry, rx, rz, hex, k = 1) { // broken: its four corners are not square
			_q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); const col = colour(hex, k * (.85 + R() * .3)), j = () => .72 + R() * .28, F = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [a * w / 2 * j(), b * d / 2 * j()]);
			const at = (i, s) => { _v.set(F[i][0], s * h / 2, F[i][1]).applyQuaternion(_q); return [x + _v.x, y + _v.y, z + _v.z]; }, up = _w.set(0, 1, 0).applyQuaternion(_q).toArray();
			this.quad(at(0, 1), at(3, 1), at(2, 1), at(1, 1), up, col); this.quad(at(0, -1), at(1, -1), at(2, -1), at(3, -1), up.map(v => -v), col);
			for (let i = 0; i < 4; i++) { const e = (i + 1) % 4; _w.set((F[i][0] + F[e][0]), 0, (F[i][1] + F[e][1])).normalize().applyQuaternion(_q); this.quad(at(i, -1), at(i, 1), at(e, 1), at(e, -1), _w.toArray(), col.map(v => v * 1.15)); }
		}
		rod(x, y, z, l, ry, rx) { this.slab(x, y, z, .025, l, .025, ry, rx, 0, 0x5a3a26); }
		face(x0, y0, z0, x1, y1, z1, axis, dir, col) { // an upright or level rectangle that looks along +-axis
			const n = [0, 0, 0]; n[axis] = dir; let q = axis === 0 ? [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]] : axis === 1 ? [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]] : [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]];
			const a = q[1].map((v, i) => v - q[0][i]), b = q[2].map((v, i) => v - q[0][i]); if ((a[1] * b[2] - a[2] * b[1]) * n[0] + (a[2] * b[0] - a[0] * b[2]) * n[1] + (a[0] * b[1] - a[1] * b[0]) * n[2] < 0) q = q.reverse(); this.quad(...q, n, col);
		}
		mesh(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); const o = new THREE.Mesh(g, m); o.receiveShadow = true; return o; }
	}

	// ---------------------------------------------------------------- things that are drawn many times (windows, props, roof units): hidden one by one
	// the copies inside a box; got(im, i, matrix) sees each before it goes. Returns what is needed to bring them back
	function hideCopies(b, got, test = null) {
		const back = [], pad = 90;
		for (const im of scene.children) {
			const ch = im.userData.chunk; if (!im.isInstancedMesh || !ch || im.userData.streamed || ch.x + 60 + pad < b.min.x || ch.x - 60 - pad > b.max.x || ch.z + 60 + pad < b.min.z || ch.z - 60 - pad > b.max.z) continue;
			const A = im.instanceMatrix.array; let some = false;
			for (let i = 0; i < im.count; i++) {
				const e = i * 16, x = A[e + 12], y = A[e + 13], z = A[e + 14]; if (x < b.min.x || x > b.max.x || y < b.min.y || y > b.max.y || z < b.min.z || z > b.max.z || !(A[e] || A[e + 1] || A[e + 2]) || test && !test(x, y, z)) continue;
				got?.(im, i, _m.fromArray(A, e)); back.push([im, i, A.slice(e, e + 16)]); for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) A[e + k] = 0; some = true;
			}
			if (some) im.instanceMatrix.needsUpdate = true;
		}
		const C = world.clutter; let any = false;
		if (C) for (let i = Math.floor(b.min.x / 16); i <= Math.floor(b.max.x / 16); i++) for (let j = Math.floor(b.min.z / 16); j <= Math.floor(b.max.z / 16); j++) {
			const cell = C.cells.get(i + ',' + j); if (!cell) continue;
			for (const kind in cell.by) for (const n of cell.by[kind]) { const m = C.items[kind].m[n]; if (m[12] < b.min.x || m[12] > b.max.x || m[13] < b.min.y || m[13] > b.max.y || m[14] < b.min.z || m[14] > b.max.z || !(m[0] || m[1] || m[2]) || test && !test(m[12], m[13], m[14])) continue; back.push([null, m, m.slice()]); for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) m[k] = 0; any = true; }
		}
		if (any) C.touch(); return back;
	}
	function showCopies(back) {
		let any = false;
		for (const [im, i, old] of back) if (im) { im.instanceMatrix.array.set(old, i * 16); im.instanceMatrix.needsUpdate = true; } else { i.set(old); any = true; }
		if (any) world.clutter.touch();
	}

	// ---------------------------------------------------------------- holes: a bite out of whatever stands there; behind a wall one sees the room
	function bite(p, rad, s = null, n = null) {
		if (world.holy?.(p.x - rad, p.z - rad, p.x + rad, p.z + rad)) return null; if (world.giveWay && !world.giveWay(p.x - rad * 1.25, p.z - rad * 1.25, p.x + rad * 1.25, p.z + rad * 1.25)) return null;
		if (holes.length >= MAX.hole) mend(holes.reduce((a, b) => b.t + away(b.p.x, b.p.z) * .5 > a.t + away(a.p.x, a.p.z) * .5 ? b : a));
		const r = rad * 1.25, side = n ? [n.x, 0, n.z, n.x * p.x + n.z * p.z - .9] : null, bodies = [lumpBody(p, rad), lumpBody(_v.set(p.x + (R() - .5) * rad * .8, p.y + (R() - .5) * rad * .6, p.z + (R() - .5) * rad * .8), rad * .8)];
		const y0 = baseY(p.x, p.z) + .02; for (const b of bodies) { b.push([0, -1, 0, -y0]); if (side) b.push([-side[0], 0, -side[2], -side[3]]); } // a wall is opened, what lies far behind it is left alone
		const q = { p: p.clone(), s, t: 0, cut: { ground: false, roof: y0 + 1.5, bodies, box: carver.box(p.x - r, Math.max(y0, p.y - r), p.z - r, p.x + r, p.y + r, p.z + r) } };
		if (!carver.cut(q.cut)) return null;
		q.back = hideCopies(q.cut.box, null, (x, y, z) => Math.hypot(x - p.x, y - p.y, z - p.z) < rad * .95 + .35); c.br.dropPanes(p, rad + .5);
		if (s && n) { q.mesh = room(p, rad, s, n); if (q.mesh) scene.add(q.mesh); }
		holes.push(q); return q;
	}
	function mend(q) { const i = holes.indexOf(q); if (i < 0) return; holes.splice(i, 1); carver.uncut(q.cut); showCopies(q.back); drop(q.mesh); }
	// what the hole shows: floors, walls and a ceiling a few metres deep, with torn slabs and bars at the edge
	function room(p, rad, s, n) {
		dressUp(); const B = new Blocks(), ax = Math.abs(n.x) > .5, w = rad * 1.35 + .3, along = ax ? p.z : p.x, lo = Math.max((ax ? s.z0 : s.x0) + .05, along - w), hi = Math.min((ax ? s.z1 : s.x1) - .05, along + w), fh = 3.2, top = s.h + CURB, y0 = Math.max(CURB + .01, p.y - w), y1 = Math.min(top - .03, p.y + w); if (hi - lo < .3 || y1 - y0 < .3) return null;
		const face = ax ? (n.x > 0 ? s.x1 : s.x0) : n.z > 0 ? s.z1 : s.z0, dir = ax ? n.x : n.z, deep = Math.min(3.4, (ax ? s.x1 - s.x0 : s.z1 - s.z0) * .45), a = face - dir * .06, b = face - dir * deep, k = .42, wall = colour(0xa89a86, k), dark = colour(0x7a6e60, k * .7), roof = colour(0x8f8a82, k * .8);
		const put = (axis, u0, v0, d0, u1, v1, d1, way, col) => { const f = ax ? [d0, v0, u0, d1, v1, u1] : [u0, v0, d0, u1, v1, d1], A = axis === 'y' ? 1 : axis === 'd' ? (ax ? 0 : 2) : ax ? 2 : 0; B.face(...f, A, way, col); };
		put('d', lo, y0, b, hi, y1, b, Math.sign(dir), dark); put('u', lo, y0, Math.min(a, b), lo, y1, Math.max(a, b), 1, wall); put('u', hi, y0, Math.min(a, b), hi, y1, Math.max(a, b), -1, wall);
		put('y', lo, y0, Math.min(a, b), hi, y0, Math.max(a, b), 1, dark); put('y', lo, y1, Math.min(a, b), hi, y1, Math.max(a, b), -1, roof);
		for (let f = 1; CURB + f * fh < y1 - .3; f++) { const y = CURB + f * fh; if (y < y0 + .3) continue; // floors between
			put('y', lo, y, Math.min(a, b), hi, y, Math.max(a, b), 1, roof); put('y', lo, y - .24, Math.min(a, b), hi, y - .24, Math.max(a, b), -1, dark); put('d', lo, y - .24, a, hi, y, a, Math.sign(dir), colour(0xb0aaa0, .9)); }
		for (let i = 0, m = Math.round(4 + rad * 4); i < m; i++) { const t = i / m * 6.283 + R() * .5, u = clamp(along + Math.cos(t) * rad * .86, lo, hi), y = clamp(p.y + Math.sin(t) * rad * .86, y0, y1), d = face - dir * .08; // torn edge
			const x = ax ? d : u, z = ax ? u : d; B.slab(x, y, z, .2 + R() * .4, .15 + R() * .35, .12 + R() * .1, (ax ? Math.PI / 2 : 0) + (R() - .5) * .8, (R() - .5) * 1.1, R() * 3, 0x9d968a, .85); if (i % 2) B.rod(x + n.x * .1, y, z + n.z * .1, .35 + R() * .5, R() * 3, .8 + R()); }
		return B.mesh(heap);
	}

	// ---------------------------------------------------------------- collapse
	const strength = s => { const a = (s.x1 - s.x0) * (s.z1 - s.z0); return s.kind === 'building' ? 60 * Math.sqrt(a / 100) * Math.max(1, s.h / 3.2) ** .85 : 14 + a * Math.min(s.h, 20) * .9; };
	const isLong = s => { const a = s.x1 - s.x0, b = s.z1 - s.z0; return s.kind !== 'building' && Math.max(a, b) > 7 && Math.min(a, b) < 3 || Math.max(a, b) > 95; };
	const free = s => { const q = c.inside(); return (!q || q.x < s.x0 - 5 || q.x > s.x1 + 5 || q.z < s.z0 - 5 || q.z > s.z1 + 5) && (!world.giveWay || world.giveWay(s.x0, s.z0, s.x1, s.z1)) && !world.holy?.(s.x0, s.z0, s.x1, s.z1); }; // the building the player is in stands
	const distTo = (s, p) => Math.hypot(Math.max(s.x0 - p.x, 0, p.x - s.x1), Math.max(0, p.y - s.h - CURB), Math.max(s.z0 - p.z, 0, p.z - s.z1));
	function boxFor(s) { // the solid and what hangs on it, as far as no neighbour is there
		const grow = (dx0, dz0, dx1, dz1) => { for (const g of [2.1, 1.1, .4]) { const b = { x0: s.x0 - dx0 * g, x1: s.x1 + dx1 * g, z0: s.z0 - dz0 * g, z1: s.z1 + dz1 * g }; if (g === .4 || !solidsNear((s.x0 + s.x1) / 2, (s.z0 + s.z1) / 2, Math.max(s.x1 - s.x0, s.z1 - s.z0) / 2 + 3).some(o => o !== s && o.kind === 'building' && o.x1 > b.x0 && o.x0 < b.x1 && o.z1 > b.z0 && o.z0 < b.z1 && !(o.x0 >= s.x0 - .1 && o.x1 <= s.x1 + .1 && o.z0 >= s.z0 - .1 && o.z1 <= s.z1 + .1))) return g; } return .1; };
		const big = s.kind === 'building' && s.h > 2.5, g = big ? [grow(1, 0, 0, 0), grow(0, 1, 0, 0), grow(0, 0, 1, 0), grow(0, 0, 0, 1)] : [.12, .12, .12, .12], base = Math.min(baseY(s.x0, s.z0), baseY(s.x1, s.z1), baseY(s.x0, s.z1), baseY(s.x1, s.z0));
		return { x0: s.x0 - g[0], z0: s.z0 - g[1], x1: s.x1 + g[2], z1: s.z1 + g[3], y0: base + .012, y1: s.h + CURB + (big ? 9 : .6) };
	}
	// s: the solid that goes, b: the part of it, from: where it was hit, quick: without the show
	function raze(s, b, from, quick = false, owner = null) {
		dressUp(); if (falls.length >= MAX.fall) rebuild(falls.reduce((a, q) => away(q.cx, q.cz) + q.t * .2 > away(a.cx, a.cz) + a.t * .2 ? q : a));
		const w = b.x1 - b.x0, d = b.z1 - b.z0, h = Math.min(s.h + CURB, b.y1) - b.y0, building = s.kind === 'building' && w * d > 12, cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
		for (const q of [...holes]) if (q.s === s) mend(q);
		const q = { s, b, t: 0, cx, cz, h, building, owner, solids: [], recs: [], walls: [], x0: b.x0 - 2, x1: b.x1 + 2, z0: b.z0 - 2, z1: b.z1 + 2, k: quick ? 1 : 0 };
		const parts = new Map(), add = (key, m, polys) => { let l = parts.get(key); if (!l) parts.set(key, l = { m, polys: [] }); for (const p of polys) l.polys.push(p); };
		const body = { ground: false, roof: b.y0 + 1.5, bodies: [boxBody(b)], box: carver.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1) }; q.cut = body;
		carver.cut(body, quick ? null : (M, got) => { // vertices come as all their attributes in a row; keep position, normal, uv and colour
			const at = {}; let k = 0; for (const [name, a] of M.attrs) { at[name] = k; k += a.itemSize; } const u = at.uv, l = at.color, nn = at.normal;
			add(M.o.material.uuid, M.o.material, got.map(p => p.map(v => [v[0], v[1], v[2], nn === undefined ? 0 : v[nn], nn === undefined ? 1 : v[nn + 1], nn === undefined ? 0 : v[nn + 2], u === undefined ? 0 : v[u], u === undefined ? 0 : v[u + 1], l === undefined ? 1 : v[l], l === undefined ? 1 : v[l + 1], l === undefined ? 1 : v[l + 2]])));
		});
		let panes = 0; const paneLimit = mobile ? 60 : 220, metal = world.materials.metal;
		q.back = hideCopies(body.box, quick ? null : (im, i, m) => {
			const glass = world.winGlass?.includes(im); if (!glass || panes++ > paneLimit) return; // window panes fall with the wall
			const e = m.elements, o = [e[12] + e[8] * .02, e[13], e[14] + e[10] * .02], X = [e[0] * .68, e[1] * .68, e[2] * .68], Y = [0, .75, 0], N = [e[8], e[9], e[10]];
			add('glass', metal, [[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, t]) => [o[0] + X[0] * a + Y[0] * t, o[1] + X[1] * a + Y[1] * t, o[2] + X[2] * a + Y[2] * t, ...N, 0, 0, .05, .07, .085])]);
		});
		c.br.dropPanes(_v.set(cx, h / 2, cz), Math.hypot(w, d, h) / 2, b);
		for (const o of solidsNear(cx, cz, Math.max(w, d) / 2)) if (o === s || (o.x0 + o.x1) / 2 > b.x0 && (o.x0 + o.x1) / 2 < b.x1 && (o.z0 + o.z1) / 2 > b.z0 && (o.z0 + o.z1) / 2 < b.z1 && !owner) { o.off = true; q.solids.push(o); }
		for (const o of HS.softNear(cx, cz, Math.max(w, d) / 2)) if ((o.x0 + o.x1) / 2 > b.x0 && (o.x0 + o.x1) / 2 < b.x1 && (o.z0 + o.z1) / 2 > b.z0 && (o.z0 + o.z1) / 2 < b.z1) { o.off = true; q.solids.push(o); }
		for (const o of world.walls) if (!o.off && o.x1 > b.x0 && o.x0 < b.x1 && o.z1 > b.z0 && o.z0 < b.z1 && o.y1 > b.y0) { o.off = true; q.walls.push(o); }
		if (!owner) for (const o of world.buildings) if ((o.x0 + o.x1) / 2 > b.x0 && (o.x0 + o.x1) / 2 < b.x1 && (o.z0 + o.z1) / 2 > b.z0 && (o.z0 + o.z1) / 2 < b.z1) { o.razed = true; q.recs.push(o); }
		// the heap that is left: walked and driven over
		q.top = building ? clamp(.7 + Math.sqrt(h) * .42, .9, 3.6) : clamp(h * Math.min(w, d) * .12, 0, .8); q.base = b.y0;
		if (q.top > .15) { const soft = Math.min(w, d) * .36 + 1; q.f = (x, z) => { const e = Math.min(x - q.x0, q.x1 - x, z - q.z0, q.z1 - z); return e <= 0 ? 0 : q.k * q.top * smooth(e / (soft + 1)) * (.86 + .2 * wob(x * .5, z * .5)); }; relief.add(q); }
		q.pile = pile(q, building, w, d, s); if (q.pile) { q.pile.scale.y = Math.max(.001, q.k); scene.add(q.pile); }
		if (!quick) { if (building) stuffing(q, b, h, add); q.bits = chunks(q, parts, b, h, from, building); }
		falls.push(q);
		if (!quick) { const v = clamp(Math.cbrt(w * d * h) / 14, .15, 1); c.rumble(_v.set(cx, 1, cz).clone(), v); c.shake(clamp(v * 1.3 - away(cx, cz) / 90, 0, .9)); if (building) c.crush({ x0: b.x0 - 1, x1: b.x1 + 1, z0: b.z0 - 1, z1: b.z1 + 1, h: s.h + 4 }); }
		return q;
	}
	function pile(q, building, w, d, s) {
		const B = new Blocks(), n = Math.round(clamp(w * d * (building ? .28 : .7), 5, mobile ? 40 : 120)), tint = s.tint ?? 0xb9b2a6;
		if (q.f) { const N = mobile ? 9 : 13, k = q.k, Y = []; q.k = 1; for (let i = 0; i <= N; i++) for (let j = 0; j <= N; j++) { const x = q.x0 + (q.x1 - q.x0) * i / N, z = q.z0 + (q.z1 - q.z0) * j / N, e = i && j && i < N && j < N; Y.push([x, (e ? q.f(x, z) + .02 : -.08), z]); } q.k = k;
			for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const a = Y[i * (N + 1) + j], b = Y[i * (N + 1) + j + 1], e = Y[(i + 1) * (N + 1) + j + 1], f = Y[(i + 1) * (N + 1) + j]; _v.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(_w.set(f[0] - a[0], f[1] - a[1], f[2] - a[2])).normalize(); B.quad(a, b, e, f, _v.toArray(), colour([0x8d867b, 0x7a746b, 0x978c7c, 0x6e675e][(i * 7 + j * 5) % 4], .9)); } }
		q.k ||= 0; const k0 = q.k; q.k = 1;
		for (let i = 0; i < n; i++) { // slabs, lumps and bars lying about
			const x = q.x0 + 1 + R() * (w + 2), z = q.z0 + 1 + R() * (d + 2), y = q.f ? q.f(x, z) : 0, t = .3 + R() * R() * (building ? 2.2 : .9), thin = R() < .6;
			B.slab(x, y + (thin ? .08 : t * .16), z, t, thin ? .16 : t * .5, t * (.5 + R() * .5), R() * 6.3, (R() - .5) * (thin ? 1 : 2), (R() - .5) * .9, [0x9d968a, 0x8a847a, tint, 0xa79f92, 0x6d675f][i % 5], .95);
			if (building && i % 4 === 0) for (let e = 0; e < 3; e++) B.rod(x + R() * .4, y + .4, z + R() * .4, .6 + R(), R() * 6, .3 + R() * .9);
		}
		q.k = k0; const m = B.mesh(heap); m.castShadow = true; m.position.y = q.base; return m;
	}
	function stuffing(q, b, h, add) { // floors and inner walls, so that the pieces are not empty shells
		const grey = [.36, .34, .31], buff = [.42, .38, .32], P = [], X0 = q.s.x0 + .2, X1 = q.s.x1 - .2, Z0 = q.s.z0 + .2, Z1 = q.s.z1 - .2; if (X1 - X0 < 1 || Z1 - Z0 < 1) return;
		const quad = (a, n, col) => { P.push(a.map(v => [...v, ...n, (v[0] + v[1]) / 4, (v[2] + v[1]) / 4, ...col])); P.push([...a].reverse().map(v => [...v, ...n.map(e => -e), (v[0] + v[1]) / 4, (v[2] + v[1]) / 4, ...col])); };
		const step = Math.max(3.2, h / 14); for (let y = b.y0 + step; y < b.y0 + h; y += step) quad([[X0, y, Z0], [X0, y, Z1], [X1, y, Z1], [X1, y, Z0]], [0, 1, 0], grey);
		const y0 = b.y0, y1 = b.y0 + h - .05, mx = (X0 + X1) / 2 + .3, mz = (Z0 + Z1) / 2 - .3; quad([[mx, y0, Z0], [mx, y1, Z0], [mx, y1, Z1], [mx, y0, Z1]], [1, 0, 0], buff); quad([[X0, y0, mz], [X1, y0, mz], [X1, y1, mz], [X0, y1, mz]], [0, 0, 1], buff);
		add('inside', world.materials.concrete, P);
	}
	function chunks(q, parts, b, h, from, building, into = scene) {
		const w = b.x1 - b.x0, d = b.z1 - b.z0, room = MAX.bits / (falls.filter(o => o.bits?.live).length + 1); let small = w < 5 && d < 5 || b.x0 > 5000 ? 1.1 : 3.6, nx = clamp(Math.round(w / small), 1, building ? 6 : 9), nz = clamp(Math.round(d / small), 1, building ? 6 : 9), ny = clamp(Math.round(h / Math.min(3, small)), 1, 16);
		while (nx * nz * ny > room) { if (ny >= nx && ny >= nz && ny > 1) ny--; else if (nx >= nz && nx > 1) nx--; else if (nz > 1) nz--; else break; }
		const jag = n => Array.from({ length: n - 1 }, (_, i) => (i + 1 + (R() - .5) * .35) / n), xs = jag(nx).map(t => b.x0 + w * t), zs = jag(nz).map(t => b.z0 + d * t), ys = jag(ny).map(t => b.y0 + h * t);
		const slice = (polys, axis, at) => { const out = []; let rest = polys; for (const v of at) { const P = [0, 0, 0, v]; P[axis] = 1; const a = [], e = []; for (const p of rest) { const [i, o] = split(p, P); if (i) a.push(i); if (o) e.push(o); } out.push(a); rest = e; } out.push(rest); return out; };
		const cells = Array.from({ length: nx * ny * nz }, (_, i) => ({ i, tris: 0, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] })), G = new THREE.Group(), meshes = [], back = world.materials.concrete, inner = [];
		if (building) for (const { m, polys } of parts.values()) if (!m.transparent && m !== back && !m.userData.sign) for (const p of polys) { if (p.length === 3 && Math.abs((p[1][0] - p[0][0]) * (p[2][2] - p[0][2]) - (p[1][2] - p[0][2]) * (p[2][0] - p[0][0])) + Math.abs(p[1][1] - p[0][1]) + Math.abs(p[2][1] - p[0][1]) < .8) continue; inner.push([...p].reverse().map(v => [v[0] - v[3] * .02, v[1] - v[4] * .02, v[2] - v[5] * .02, -v[3], -v[4], -v[5], v[6], v[7], .4, .37, .33])); } // the back of every wall
		if (inner.length) { const l = parts.get('inside') || { m: back, polys: [] }; l.polys.push(...inner); parts.set('inside', l); }
		for (const { m, polys } of parts.values()) {
			const at = cells.map(() => null); slice(polys, 1, ys).forEach((A, y) => slice(A, 0, xs).forEach((B, x) => slice(B, 2, zs).forEach((C, z) => { if (C.length) at[(y * nx + x) * nz + z] = C; })));
			let n = 0; for (const l of at) if (l) for (const p of l) n += (p.length - 2) * 3; if (!n) continue;
			const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), col = new Float32Array(n * 3), range = []; let i = 0;
			at.forEach((l, k) => { if (!l) return; const C = cells[k], i0 = i; for (const p of l) for (let e = 1; e < p.length - 1; e++) for (const v of [p[0], p[e], p[e + 1]]) { pos.set([v[0], v[1], v[2]], i * 3); nor.set([v[3], v[4], v[5]], i * 3); uv.set([v[6], v[7]], i * 2); col.set([v[8], v[9], v[10]], i * 3); for (let a = 0; a < 3; a++) { if (v[a] < C.lo[a]) C.lo[a] = v[a]; if (v[a] > C.hi[a]) C.hi[a] = v[a]; } i++; } range.push([k, i0, i]); C.tris += i - i0; });
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos.slice(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
			const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.castShadow = !m.transparent; o.receiveShadow = true; G.add(o); meshes.push({ g, pos, nor, range });
		}
		const tall = h / Math.min(w, d), lean = building && tall > 1.6 ? clamp((tall - 1.2) * 1.1, 0, 3.2) : 0, a = Math.atan2(from.z - q.cz, from.x - q.cx), lx = Math.cos(a) * lean, lz = Math.sin(a) * lean, list = [];
		for (const C of cells) {
			if (!C.tris) { C.dead = true; continue; } const x = (C.lo[0] + C.hi[0]) / 2, y = (C.lo[1] + C.hi[1]) / 2, z = (C.lo[2] + C.hi[2]) / 2, f = (y - b.y0) / h, far = Math.hypot(x - from.x, z - from.z), kick = 7 / (1.5 + _v.set(x - from.x, y - from.y, z - from.z).length());
			Object.assign(C, { c: new V3(x, y, z), p: new V3(x, y, z), half: Math.min(C.hi[0] - C.lo[0], C.hi[1] - C.lo[1], C.hi[2] - C.lo[2]) / 2, size: Math.max(C.hi[0] - C.lo[0], C.hi[1] - C.lo[1], C.hi[2] - C.lo[2]), q: new THREE.Quaternion(), w: new V3((R() - .5) * 1.1 + lz * f * .25, (R() - .5) * .5, (R() - .5) * 1.1 - lx * f * .25), wait: far * .022 + f * .16 + R() * .16, s: 1 });
			C.v = new V3(lx * f + (x - q.cx) / w * 1.8 + (x - from.x) * kick * .16, 0, lz * f + (z - q.cz) / d * 1.8 + (z - from.z) * kick * .16); list.push(C);
		}
		list.sort(() => R() - .5).forEach((C, i) => C.stay = i < MAX.keep * (building || b.x0 > 5000 ? 1 : .5)); // the others crumble when they land
		into.add(G); return { G, meshes, cells, live: true, puff: 0 };
	}
	function fallOn(q, dt) {
		const F = q.bits; let live = 0;
		for (const C of F.cells) {
			if (C.dead || C.rest) continue; live++; if ((C.wait -= dt) > 0) continue;
			if (C.landed) { C.s -= dt * 2.4; if (C.s <= .02) { C.s = 0; C.dead = true; } continue; }
			C.v.y -= 9.8 * dt; C.p.addScaledVector(C.v, dt); const w = C.w.length(); if (w > 1e-3) C.q.premultiply(_q.setFromAxisAngle(_v.copy(C.w).divideScalar(w), w * dt)).normalize();
			const inside = C.p.x > q.x0 && C.p.x < q.x1 && C.p.z > q.z0 && C.p.z < q.z1, g = baseY(C.p.x, C.p.z) + (inside ? relief.at(C.p.x, C.p.z) : 0) + C.half * .55;
			if (C.p.y > g) continue;
			const hard = -C.v.y; C.p.y = g;
			if (hard > 2.5 && (F.puff += 1) % 2 < 1 + (hard > 9)) { _v.copy(C.p).setY(g); fx.chip(_v, _w.set(C.v.x * .4, 1.5, C.v.z * .4), Math.min(7, hard * .6), 0x9d968a, mobile ? 3 : 6, .14, 7); if (R() < .5) c.smoke(_v.clone(), 0xb3a898, 1.6 + C.size * .5, 2.6 + R() * 2); }
			if (C.stay && (inside || C.size < 4.5)) { if (hard > 3.5) { C.v.set(C.v.x * .4, hard * .12, C.v.z * .4); C.w.multiplyScalar(.5); } else C.rest = true; } else C.landed = true;
		}
		for (const M of F.meshes) {
			const P = M.g.attributes.position.array, N = M.g.attributes.normal.array, A = M.pos, B = M.nor; let some = false;
			for (const [k, a, b] of M.range) { const C = F.cells[k]; if (C.done || C.wait > 0) continue; some = true; if (C.rest || C.dead) C.done = (C.done || 0) + 1 > 0; _m.makeRotationFromQuaternion(C.q); const e = _m.elements, s = C.s, { x: cx, y: cy, z: cz } = C.c, { x, y, z } = C.p;
				for (let i = a * 3; i < b * 3; i += 3) { const u = (A[i] - cx) * s, v = (A[i + 1] - cy) * s, w = (A[i + 2] - cz) * s, l = B[i], m = B[i + 1], n = B[i + 2]; P[i] = x + e[0] * u + e[4] * v + e[8] * w; P[i + 1] = y + e[1] * u + e[5] * v + e[9] * w; P[i + 2] = z + e[2] * u + e[6] * v + e[10] * w; N[i] = e[0] * l + e[4] * m + e[8] * n; N[i + 1] = e[1] * l + e[5] * m + e[9] * n; N[i + 2] = e[2] * l + e[6] * m + e[10] * n; } }
			if (some) { M.g.attributes.position.needsUpdate = M.g.attributes.normal.needsUpdate = true; }
		}
		if (!live) settle(q);
	}
	function settle(q) { // only what still lies there is kept
		const F = q.bits; F.live = false;
		for (const M of F.meshes) { const keep = M.range.filter(([k]) => !F.cells[k].dead), o = F.G.children.find(m => m.geometry === M.g); if (!keep.length) { drop(o); continue; }
			const g = new THREE.BufferGeometry(); for (const k of ['position', 'normal', 'uv', 'color']) { const a = M.g.attributes[k], S = a.itemSize, out = new Float32Array(keep.reduce((n, [, i, j]) => n + j - i, 0) * S); let at = 0; for (const [, i, j] of keep) { out.set(a.array.subarray(i * S, j * S), at); at += (j - i) * S; } g.setAttribute(k, new THREE.BufferAttribute(out, S)); }
			M.g.dispose(); o.geometry = g; o.frustumCulled = true; }
		F.meshes = F.cells = null;
	}
	function rebuild(q) {
		const i = falls.indexOf(q); if (i < 0) return; falls.splice(i, 1); if (q.cut) carver.uncut(q.cut); showCopies(q.back); if (q.f) relief.drop(q); drop(q.pile); drop(q.bits?.G);
		for (const o of q.solids) o.off = false; for (const o of q.walls) o.off = false; for (const o of q.recs) o.razed = false; q.s.hurt = 0;
		if (q.mover) { q.mover.off = false; return; }
		if (q.owner) { gaps.splice(gaps.indexOf(q), 1); regap(q.owner); }
	}
	// ---- rides, turbines and whatever else moves as one object (world.regions.movers): it falls apart where it stands
	const B3 = new THREE.Box3();
	function polysOf(obj, add) {
		obj.updateWorldMatrix(true, true); let left = mobile ? 9000 : 36000;
		obj.traverseVisible(o => {
			if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.blending === THREE.AdditiveBlending || o.material.isShaderMaterial) return; const g = o.geometry, A = g.attributes, I = g.index, T = (I ? I.count : A.position?.count || 0) / 3, k = o.material.color || _c.set(0xffffff), kr = k.r, kg = k.g, kb = k.b, vc = o.material.vertexColors;
			for (let n = 0; n < (o.isInstancedMesh ? o.count : 1) && left > 0; n++) {
				const M = new THREE.Matrix4().copy(o.matrixWorld); if (o.isInstancedMesh) { o.getMatrixAt(n, _m); M.multiply(_m); } const N = new THREE.Matrix3().getNormalMatrix(M), out = [];
				for (let t = 0; t < T && left > 0; t++, left--) out.push([0, 1, 2].map(e => { const i = I ? I.getX(t * 3 + e) : t * 3 + e; _v.fromBufferAttribute(A.position, i).applyMatrix4(M); if (A.normal) _w.fromBufferAttribute(A.normal, i).applyMatrix3(N).normalize(); else _w.set(0, 1, 0); return [_v.x, _v.y, _v.z, _w.x, _w.y, _w.z, A.uv ? A.uv.getX(i) : 0, A.uv ? A.uv.getY(i) : 0, A.color && vc ? A.color.getX(i) : 1, A.color && vc ? A.color.getY(i) : 1, A.color && vc ? A.color.getZ(i) : 1]; }));
				if (vc || o.material.map || o.material.normalMap) add(o.material.uuid, o.material, out); else add('plain', world.materials.metal, out.map(p => p.map(v => [...v.slice(0, 8), kr, kg, kb])));
			}
		});
	}
	function breakMover(m, from) {
		const parts = new Map(), add = (key, mt, polys) => { let l = parts.get(key); if (!l) parts.set(key, l = { m: mt, polys: [] }); for (const p of polys) l.polys.push(p); };
		B3.setFromObject(m.obj); const { min, max } = B3, y0 = baseY(m.x, m.z), b = { x0: min.x, x1: max.x, y0: min.y, y1: max.y, z0: min.z, z1: max.z }, w = b.x1 - b.x0, d = b.z1 - b.z0, h = b.y1 - b.y0; polysOf(m.obj, add); if (!parts.size) return;
		m.off = true; m.obj.visible = false; const q = { s: m, b, t: 0, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, h, building: false, mover: m, solids: [], recs: (world.rides || []).filter(r => Math.hypot(r.x - m.x, r.z - m.z) < 14), walls: [], back: [], x0: b.x0 - 1, x1: b.x1 + 1, z0: b.z0 - 1, z1: b.z1 + 1, k: 1, top: 0, base: y0 };
		for (const r of q.recs) r.razed = true; q.bits = chunks(q, parts, b, Math.max(.5, h), from, false); falls.push(q);
		const v = clamp(Math.cbrt(w * d * h) / 22, .15, 1); c.rumble(from.clone(), v); c.shake(clamp(v - away(m.x, m.z) / 90, 0, .6)); for (let i = 0; i < 16; i++) fx.spark(from, _v.set((R() - .5) * 12, R() * 9, (R() - .5) * 12), 0xffc070);
	}
	function moversNear(p, r) {
		for (const m of world.regions?.movers || []) {
			if (m.off || !m.obj?.visible || m.obj.isInstancedMesh || m.obj.isPoints || Math.hypot(m.x - p.x, m.z - p.z) > 130) continue;
			B3.setFromObject(m.obj); if (B3.isEmpty() || B3.max.x - B3.min.x > 95 || B3.max.z - B3.min.z > 95 || B3.distanceToPoint(p) > r * .7) continue;
			if (B3.expandByScalar(1).containsPoint(c.player().pos) && c.player().pos.y > baseY(p.x, p.z) + .5) continue; // somebody is riding on it
			m.hurt = (m.hurt || 0) + r * r; if (m.hurt > 60 + B3.min.distanceTo(B3.max) * 3) breakMover(m, p);
		}
	}
	// ---- indoors: furniture and counters. The room is built anew each time one walks in, so nothing has to be put back
	let den = null;
	function indoors(p, r, z = world.zone) {
		 if (!z?.group) return; if (den?.group !== z.group) den = { group: z.group, carver: createCarver(z.group, () => { }, true), falls: [] };
		z.group.updateMatrixWorld(true); const hit = z.solids.filter(s => s.kind === 'prop' && !s.off && s.x1 - s.x0 < 9 && s.z1 - s.z0 < 9 && distTo(s, p) < r * .62).sort((a, b) => distTo(a, p) - distTo(b, p)).slice(0, mobile ? 6 : 14); if (!hit.length) return;
		const b = { x0: 1e9, z0: 1e9, x1: -1e9, z1: -1e9, y0: .012, y1: .3 }, bodies = hit.map(s => { s.off = true; const e = { x0: s.x0 - .025, x1: s.x1 + .025, z0: s.z0 - .025, z1: s.z1 + .025, y0: .012, y1: Math.max(.3, Math.min(z.h - .3, s.h + .55)) }; for (const k of ['x0', 'z0']) b[k] = Math.min(b[k], e[k]); for (const k of ['x1', 'z1', 'y1']) b[k] = Math.max(b[k], e[k]); return e; });
		const parts = new Map(), add = (key, m, polys) => { let l = parts.get(key); if (!l) parts.set(key, l = { m, polys: [] }); for (const q of polys) l.polys.push(q); }, holds = e => bodies.some(q => e[12] > q.x0 && e[12] < q.x1 && e[14] > q.z0 && e[14] < q.z1 && e[13] < q.y1), gone = [], M4 = new THREE.Matrix4();
		z.group.traverseVisible(o => { // copies (cups, jars) go one by one, single things that stand there as a whole
			if (!o.isMesh || o.isSkinnedMesh || o.userData.patch) return;
			if (o.isInstancedMesh) { const l = []; for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, _m); M4.multiplyMatrices(o.matrixWorld, _m); if (holds(M4.elements)) l.push(i); } if (!l.length || l.length === o.count && o.count === 1 && !o.geometry.boundingSphere) return; for (const i of l) { o.getMatrixAt(i, _m); if (l.length < 400) gone.push([o, _m.clone().premultiply(o.matrixWorld)]); o.setMatrixAt(i, _m.makeScale(0, 0, 0)); } o.instanceMatrix.needsUpdate = true; return; }
			const e = o.matrixWorld.elements; if (e[0] !== 1 || e[5] !== 1 || !(e[0] === 1 && !e[1] && !e[2])) { if (holds(e)) { gone.push([o, o.matrixWorld.clone()]); o.visible = false; } }
		});
		for (const [o, M] of gone.slice(0, 260)) { const g = new THREE.Mesh(o.geometry, o.material); g.matrixAutoUpdate = false; g.matrix.copy(M); g.matrixWorld.copy(M); polysOf(g, add); }
		den.carver.cut({ ground: false, boxes: bodies, most: mobile ? 2500 : 8000, bodies: bodies.map(boxBody), box: carver.box(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1) }, (M, got) => {
			const at = {}; let k = 0; for (const [name, a] of M.attrs) { at[name] = k; k += a.itemSize; } const u = at.uv, l = at.color, nn = at.normal, T = M.shift;
			add(M.o.material.uuid, M.o.material, got.map(q => q.map(v => [v[0] + T[0], v[1] + T[1], v[2] + T[2], v[nn] ?? 0, v[nn + 1] ?? 1, v[nn + 2] ?? 0, v[u] ?? 0, v[u + 1] ?? 0, v[l] ?? 1, v[l + 1] ?? 1, v[l + 2] ?? 1])));
		});
		if (z === world.zone) for (const e of bodies) for (let i = 0; i < 5; i++) fx.board(_v.set((e.x0 + e.x1) / 2, .5, (e.z0 + e.z1) / 2), _w.set(0, 2, 0), 4, i % 2 ? 0x9a7448 : 0x6d6a66, .1 + R() * .3, .03, .06 + R() * .12, 14);
		if (!parts.size) return; const q = { b, cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, building: false }; q.bits = chunks(q, parts, b, b.y1 - b.y0, p, false, z.group); q.bits.G.renderOrder = z.group.renderOrder; den.falls.push(q);
	}

	// ---- long walls, fences, quays and halls: only the stretch that was hit goes, the rest stays solid
	function regap(root) {
		for (const s of root.pieces || []) gridDrop(s); root.pieces = null; const mine = gaps.filter(q => q.owner === root); root.off = !!mine.length; if (!mine.length) return;
		const X = root.x1 - root.x0 >= root.z1 - root.z0, k0 = X ? 'x0' : 'z0', k1 = X ? 'x1' : 'z1'; let at = root[k0]; root.pieces = []; const piece = (a, b) => { if (b - a > .25) { const s = { x0: root.x0, z0: root.z0, x1: root.x1, z1: root.z1, h: root.h, kind: root.kind, box: root.box, root }; s[k0] = a; s[k1] = b; root.pieces.push(s); gridAdd(s); } };
		for (const q of mine.sort((a, b) => a.b[k0] - b.b[k0])) { piece(at, q.b[k0]); at = Math.max(at, q.b[k1]); } piece(at, root[k1]);
	}
	function breach(s, p, wide) {
		const root = s.root || s, X = root.x1 - root.x0 >= root.z1 - root.z0, b = boxFor(s), at = X ? p.x : p.z, k0 = X ? 'x0' : 'z0', k1 = X ? 'x1' : 'z1';
		b[k0] = Math.max(s[k0], at - wide); b[k1] = Math.min(s[k1], at + wide); if (s[k0] > b[k0] - 1.2) b[k0] = s[k0] - .05; if (s[k1] < b[k1] + 1.2) b[k1] = s[k1] + .05; if (b[k1] - b[k0] < .2) return;
		const q = raze({ ...root, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1 }, b, p, false, root); q.s = root; gaps.push(q); regap(root);
	}

	// ---------------------------------------------------------------- blows
	function hurt(s, force, p) {
		if (s.off || !free(s)) return false; s.hurt = (s.hurt || 0) + force; s.hurtT = clock; const root = s.root || s; if (isLong(root)) { if (force > 9 + Math.min(40, Math.min(s.x1 - s.x0, s.z1 - s.z0) * s.h * 2.2)) { breach(s, p, clamp(Math.sqrt(force) * .28, 1, 7)); return true; } return false; }
		if (s.hurt < strength(s)) return false; raze(s, boxFor(s), p.clone()); return true;
	}
	function blast(p, r) {
		if (world.inOpenRoom?.(p, (z, at) => indoors(at, r, z))) return;
		if (p.x > 5000) { indoors(p, r); return; } moversNear(p, r); const base = baseY(p.x, p.z);
		if (p.y - base < r * .45 && p.y > base - 2) crater(p.x, p.z, clamp(r * .3, .5, 9));
		let made = 0; const near = solidsNear(p.x, p.z, Math.min(r, 70)).map(s => [distTo(s, p), s]).filter(([d, s]) => d < r * .75 && !s.off && !s.room && !s.hall && s.h > .3).sort((a, b) => a[0] - b[0]);
		for (const [d, s] of near) {
			if (s.src && s.kind !== 'building') continue; // a prop: breakables.js
			if (s.off || hurt(s, r * r * 1.1 * (1 - d / r), p) || s.kind !== 'building' || made >= (mobile ? 1 : 2)) continue;
			const q = _s.set(clamp(p.x, s.x0, s.x1), p.y, clamp(p.z, s.z0, s.z1)), gaps4 = [[q.x - s.x0, -1, 0], [s.x1 - q.x, 1, 0], [q.z - s.z0, 0, -1], [s.z1 - q.z, 0, 1]].sort((a, b) => a[0] - b[0])[0]; if (gaps4[0] > 1.5) continue; // on the roof: only the bite below
			const n = { x: gaps4[1], z: gaps4[2] }; if (n.x) q.x = n.x > 0 ? s.x1 : s.x0; else q.z = n.z > 0 ? s.z1 : s.z0; const rad = clamp(r * .27 * (1 - d / r) + .4, .6, 4); q.y = clamp(q.y, CURB + rad * .5, Math.max(CURB + rad * .5, s.h - rad * .4)); const at = q.clone();
			if (bite(at, rad, s, n)) { made++; for (let i = 0; i < (mobile ? 6 : 14); i++) { const t = .12 + R() * .45; fx.board(at, _v.set(n.x * 5, 1.5, n.z * 5), 5, i % 3 ? s.tint ?? 0xb4aea2 : 0x8d867b, t, t * .5, t * .7, 14); } c.smoke(at.clone(), 0xb3a898, rad * 1.5, 3); }
		}
		if (!made && r > 3) bite(p, clamp(r * .24, .7, 6)); // signs, gantries, roofs, statues: whatever else is within reach
	}
	let clock = 0;
	function wave(p, r, speed = 90) { // many at once: the near ones in a run outwards, no more than the machine can take
		const list = []; for (const s of world.solids) { if (s.kind !== 'building' || s.off || s.x0 > 5000 || isLong(s)) continue; const d = Math.hypot((s.x0 + s.x1) / 2 - p.x, (s.z0 + s.z1) / 2 - p.z); if (d < r) list.push([d, s]); }
		list.sort((a, b) => a[0] - b[0]); for (const [d, s] of list.slice(0, MAX.fall - 4)) queue.push({ at: clock + d / speed, s, p: p.clone() });
	}
	let ramT = 0;
	function ram(s, car, v) {
		if (s.room || s.hall || s.src || !free(s)) return false; const E = v * Math.sqrt(massOf(car.V) / 1500), n = { x: 0, z: 0 }, p = _s.set(clamp(car.pos.x, s.x0, s.x1), car.pos.y + .9, clamp(car.pos.z, s.z0, s.z1)).clone(), root = s.root || s;
		if (s.kind !== 'building' && s.h < 9) { const thick = Math.min(root.x1 - root.x0, root.z1 - root.z0) * Math.min(s.h, 3); if (E < 9 + thick * 9) return false; if (isLong(root)) breach(s, p, car.V.W * .75 + .3); else if ((s.x1 - s.x0) * (s.z1 - s.z0) * s.h < E * 1.6) raze(s, boxFor(s), p); else return false; return true; }
		if (E < 20 || clock < ramT || s.kind !== 'building') return false; ramT = clock + .6; if (hurt(s, E * E * .07, p)) return false;
		if (Math.min(Math.abs(p.x - s.x0), Math.abs(p.x - s.x1)) < Math.min(Math.abs(p.z - s.z0), Math.abs(p.z - s.z1))) n.x = Math.abs(p.x - s.x0) < Math.abs(p.x - s.x1) ? -1 : 1; else n.z = Math.abs(p.z - s.z0) < Math.abs(p.z - s.z1) ? -1 : 1;
		if (!holes.some(h => h.s === s && h.p.distanceTo(p) < 1.4)) bite(p, clamp(E * .045, .9, 2.4), s, n); c.smoke(p.clone(), 0xb3a898, 2, 2.5); return false;
	}

	// ---------------------------------------------------------------- time
	let tick = 0;
	// far away, or long ago and out of sight, things are whole again
	const healed = (q, x, z, size, after) => { const d = away(x, z) - size; return q.t > after && d > 110 || q.t > after * 2.2 && d > 14 && !seenNow(x, 2, z, size + 2) || q.t > 900 && d > 5; };
	function update(dt) {
		clock += dt; if (warm && !--warm) { scene.remove(seedMesh, seedHeap); }
		for (const q of falls) {
			q.t += dt; if (q.k < 1 && q.t > .35) { q.k = Math.min(1, q.k + dt * (q.building ? 1 / (.7 + Math.sqrt(q.h) * .28) : 2)); if (q.pile) q.pile.scale.y = Math.max(.001, q.k); }
			if (!q.bits?.live) continue; fallOn(q, dt);
			if (q.building && q.t < 1 + Math.sqrt(q.h) * .55) { q.dust = (q.dust || 0) + dt * (mobile ? 7 : 16); while (q.dust > 1) { q.dust--; const a = R() * 6.283, x = q.cx + Math.cos(a) * (q.x1 - q.x0) * .55, z = q.cz + Math.sin(a) * (q.z1 - q.z0) * .55; c.smoke(new V3(x, q.base + .8 + R() * 2.5, z), R() < .5 ? 0xb8ad9c : 0xa1978a, 2.6 + Math.min(6, Math.sqrt(q.h) * .9) * (.6 + R() * .7), 4 + R() * 3.5); } }
		}
		if (queue.length && queue[0].at < clock) { const { s, p } = queue.shift(); if (!s.off && free(s)) { const x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2; raze(s, boxFor(s), p.setY(3), Math.hypot(x - camera.position.x, z - camera.position.z) > (mobile ? 90 : 260) || falls.filter(q => q.bits?.live).length > (mobile ? 1 : 6)); } }
		for (const q of craters) q.t += dt; for (const q of holes) q.t += dt;
		if ((tick += dt) < 1) return; tick = 0; carver.sync(); fr.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		// one repair of each kind a second at most, so that no frame is long
		let q = falls.find(q => !q.bits?.live && healed(q, q.cx, q.cz, Math.max(q.x1 - q.x0, q.z1 - q.z0) / 2, q.building ? 150 : 70)); if (q) rebuild(q);
		q = craters.find(q => healed(q, q.x, q.z, q.R * 2, 80)); if (q) fill(q); q = holes.find(q => healed(q, q.p.x, q.p.z, 4, 120)); if (q) mend(q);
	}
	function late(dt) { // the town stands still while one is indoors, so the pieces in a room fall here
		if (den) { if (den.group.parent) for (const q of den.falls) { if (q.bits.live) fallOn(q, dt); } else { for (const q of den.falls) drop(q.bits.G); den = null; } }
	}
	// buildings with holes, ruins and doors behind a crater: not to be walked into (doors.js)
	world.damaged = b => { const m = 1, hit = (x0, z0, x1, z1) => x1 > b.x0 - m && x0 < b.x1 + m && z1 > b.z0 - m && z0 < b.z1 + m; return b.razed || holes.some(q => hit(q.p.x - .5, q.p.z - .5, q.p.x + .5, q.p.z + .5)) || falls.some(q => hit(q.x0, q.z0, q.x1, q.z1)) || craters.some(q => b.door && Math.hypot(q.x - b.door.x, q.z - b.door.z) < q.R * 1.5 + 2); };
	const inRect = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
	return {
		blast, wave, ram, update, late, craters, holes, falls, carver, raze: s => raze(s, boxFor(s), new V3((s.x0 + s.x1) / 2, 2, s.z1)), isRuined: s => !!s.off,
		forget(r) { for (const q of [...falls]) if (inRect(q.cx, q.cz, r)) rebuild(q); for (const q of [...craters]) if (inRect(q.x, q.z, r)) fill(q); for (const q of [...holes]) if (inRect(q.p.x, q.p.z, r)) mend(q); },
	};
}
