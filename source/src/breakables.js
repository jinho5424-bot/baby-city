// Street props that snap off and tumble (lamps, signals, bins, benches, hydrants, crates, parasols) and windows that crack and fall out.
// Props stay in their instanced meshes until something hits them; only then one becomes a body of its own, and it returns once the player is away.
import * as THREE from 'three';
import { world, solidsNear, groundY } from './world.js';
import { softNear } from './shapes.js';
import { crackLines } from './debris.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = THREE.MathUtils.clamp;
// snap: speed (m/s) a car needs to break it off, slow: share of the car's speed it costs, m: mass against a car's 1300
const KIND = {
	lamp: { snap: 9, slow: .22, m: 160, r: .15, h: 6.2, solid: 'pole', mat: 'metal' }, signal: { snap: 9, slow: .22, m: 170, r: .15, h: 5.4, solid: 'pole', mat: 'metal' },
	hydrant: { snap: 5, slow: .1, m: 60, r: .2, h: .8, mat: 'metal' }, bin: { snap: 3, slow: .03, m: 25, r: .3, h: 1, solid: 'prop', mat: 'metal' },
	bench: { snap: 4, slow: .08, m: 45, r: .55, h: .9, solid: 'prop', mat: 'wood' }, crate: { snap: 3, slow: .06, m: 40, r: .6, h: 1.1, solid: 'prop', mat: 'wood', shatter: true },
	umbrella: { snap: 2, slow: .01, m: 8, r: .15, h: 2.6, mat: 'wood' },
};
// everything else that is drawn many times: how it breaks follows from what it is and how big it is
const TREE = /^(tree|pine|w?fir|w?oak|palm|cherry|maple|ginkgo|birch|bamboo|cypress|willow|xtree)/, PLANT = /bush|flower|crop|cabbage|hedge|reed|grass|vine|scarecrow/, WOODEN = /wood|pallet|picnic|stall|crate|goods|barrel|bench|table|sign|board|fence|carton|parasol|tent|boat|log|hay|laundry|surf|cart$/, STONE = /grave|stone|rock|planter|pots|statue|lantern|wall|barrier|jar/, LITTER = /^(cup|can|bottle|paper|leaves)$/;
function general(key, box) {
	const k = key.replace('c:', ''), h = Math.max(.05, box.max.y - box.min.y), w = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), size = Math.max(h, w), vol = h * (box.max.x - box.min.x) * (box.max.z - box.min.z);
	if (TREE.test(k)) return { snap: 8, slow: .34, m: 700, r: .3, h, mat: 'wood', tree: true, hp: 14 };
	if (PLANT.test(k)) return { snap: 1.5, slow: .01, m: 10, r: w / 2, h, mat: 'plant', shatter: true, hp: 1 };
	if (LITTER.test(k)) return { snap: 0, slow: 0, m: 1, r: .1, h, mat: 'metal', gone: true, hp: .1 };
	const m = clamp(vol * 60, 6, 4000), mat = WOODEN.test(k) ? 'wood' : STONE.test(k) ? 'stone' : 'metal';
	return { snap: clamp(3 + Math.sqrt(m) * .28, 3, 18), slow: clamp(m / 3500, .01, .5), m, r: Math.min(1.2, w / 2), h, mat, shatter: size > 7 && h < w * 2 || mat === 'wood' && size < 2.6 || mat === 'stone', big: size > 7, hp: clamp(m / 30, 1, 40) };
}
const CELL = 16, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _v = new V3(), _r = new V3(), _n = new V3(), _q = new THREE.Quaternion();

export function createBreakables({ scene, fx, mobile, smoke, sound, player }) {
	const grid = new Map(), props = [], bodies = [], jets = [], live = new Map(), down = new Set(); let tick = 0;
	const MAX = mobile ? 12 : 28;
	const cellOf = (x, z) => Math.floor(x / CELL) * 10000 + Math.floor(z / CELL);
	const register = (key, im, tile = null) => {
		for (let i = 0; i < im.count; i++) {
			const m = new THREE.Matrix4(); im.getMatrixAt(i, m);
			const p = { key, K: KIND[key], tile, m, x: m.elements[12], z: m.elements[14], broken: false, hp: 3 };
			if (p.K.solid) p.solid = solidsNear(p.x, p.z, 1).find(s => s.kind === p.K.solid && Math.abs((s.x0 + s.x1) / 2 - p.x) < .06 && Math.abs((s.z0 + s.z1) / 2 - p.z) < .06);
			if (!p.solid) p.solid = softNear(p.x, p.z, .2).find(s => s.src?.[0][0] === key && Math.abs(s.src[0][1][s.src[0][2] + 12] - p.x) < .02 && Math.abs(s.src[0][1][s.src[0][2] + 14] - p.z) < .02); // hydrants, parasols
			props.push(p); const c = cellOf(p.x, p.z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(p);
		}
	};
	for (const key in KIND) { const list = world.instanced[key]; if (list?.length) for (const im of list) if (im.geometry === list[0].geometry) register(key, im); } // one part per prop is enough to know where they stand
	// ---- props that are only looked up when something hits them. n: the number in the clutter list (clutter.js)
	const kinds = new Map(), sizeOf = key => {
		let b = kinds.get(key); if (b) return b; b = new THREE.Box3(); const add = g => { if (!g.boundingBox) g.computeBoundingBox(); b.union(g.boundingBox); };
		if (key.startsWith('c:')) add(world.clutter.meshes[key.slice(2)].geometry); else for (const im of world.instanced[key]) add(im.userData.lod?.near || im.geometry);
		b.K = general(key, b); kinds.set(key, b); return b;
	};
	function place(key, a, o, n) { // a: matrices, o: where this one starts
		const x = a[o + 12], y = a[o + 13], z = a[o + 14]; if (KIND[key]) return api.at(key, x, z);
		const id = key + '|' + x.toFixed(2) + '|' + y.toFixed(1) + '|' + z.toFixed(2); let p = live.get(id); if (p) return p.broken ? null : p;
		if (!(a[o] || a[o + 1] || a[o + 2])) return null;
		const K = sizeOf(key).K; p = { key, K, m: new THREE.Matrix4().fromArray(a, o), x, y, z, n, broken: false, hp: K.hp, id }; live.set(id, p); return p;
	}
	const solidOf = p => solidsNear(p.x, p.z, 1.5).concat(softNear(p.x, p.z, 1.5)).filter(s => s.src?.some(([k, a, o]) => k === p.key && Math.abs(a[o + 12] - p.x) < .02 && Math.abs(a[o + 14] - p.z) < .02) || p.K.tree && s.kind === 'trunk' && Math.abs((s.x0 + s.x1) / 2 - p.x) < .3 && Math.abs((s.z0 + s.z1) / 2 - p.z) < .3);
	// every such prop round a point: f(prop, distance)
	function around(q, r, f) {
		for (const key in world.instanced) {
			if (KIND[key] || key === 'target' || !world.instanced[key].length) continue; const g0 = world.instanced[key][0].userData.part;
			for (const im of world.instanced[key]) { if (im.userData.part !== g0) continue; const c = im.userData.chunk; if (c && (Math.abs(c.x - q.x) > 62 + r || Math.abs(c.z - q.z) > 62 + r)) continue; const A = im.instanceMatrix.array; for (let i = 0; i < im.count; i++) { const o = i * 16, d = Math.hypot(A[o + 12] - q.x, Math.max(0, Math.abs(A[o + 13] - q.y) - 3), A[o + 14] - q.z); if (d < r && (A[o] || A[o + 1] || A[o + 2])) f(key, A, o, undefined, d); } }
		}
		const C = world.clutter; if (!C) return;
		for (let i = Math.floor((q.x - r) / CELL); i <= Math.floor((q.x + r) / CELL); i++) for (let j = Math.floor((q.z - r) / CELL); j <= Math.floor((q.z + r) / CELL); j++) { const cell = C.cells.get(i + ',' + j); if (cell) for (const k in cell.by) for (const n of cell.by[k]) { const m = C.items[k].m[n], d = Math.hypot(m[12] - q.x, Math.max(0, Math.abs(m[13] - q.y) - 2), m[14] - q.z); if (d < r && (m[0] || m[1] || m[2])) f('c:' + k, m, 0, n, d); } }
	}
	// stumps of trees
	const stumps = new THREE.InstancedMesh(new THREE.CylinderGeometry(.17, .27, .6, 9), new THREE.MeshStandardMaterial({ color: 0x8a6a48, roughness: .95 }), mobile ? 60 : 160); Object.assign(stumps, { count: 0, visible: false, frustumCulled: false, castShadow: true, receiveShadow: true }); scene.add(stumps);
	const drawStumps = () => { let n = 0; for (const p of down) if (p.K.tree && n < stumps.instanceMatrix.count) { const s = Math.hypot(p.m.elements[0], p.m.elements[2]); stumps.setMatrixAt(n++, _m.makeScale(s, s * (.7 + (p.x * 7 % 1 + 1) % 1 * .6), s).setPosition(p.x, p.y + .2, p.z)); } stumps.count = n; stumps.visible = n > 0; stumps.instanceMatrix.needsUpdate = true; };
	const near = (x, z, r, f) => { for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const l = grid.get(a * 10000 + b); if (l) for (const p of l) if (!p.broken && Math.abs(p.x - x) < r + 1 && Math.abs(p.z - z) < r + 1) f(p); } };
	// looked up by place, because the simple props are replaced by downloaded models a little later
	const instances = (p, f) => { if (p.n !== undefined) return; for (const im of world.instanced[p.key]) { const c = im.userData.chunk; if (c && (Math.abs(c.x - p.x) > 61 || Math.abs(c.z - p.z) > 61)) continue; const A = im.instanceMatrix.array; for (let i = 0; i < im.count; i++) if (Math.abs(A[i * 16 + 12] - p.x) < .02 && Math.abs(A[i * 16 + 14] - p.z) < .02 && (p.y === undefined || Math.abs(A[i * 16 + 13] - p.y) < .1)) f(im, i); } };
	const bulbs = (p, on) => { // the signal's three lamps hang from its arm
		if (p.key !== 'signal' || !world.signalBulbs) return;
		p.bulbs ||= []; if (on) { for (const [im, i, m] of p.bulbs) { m.toArray(im.userData.src, i * 16); im.userData.redraw(); } p.bulbs = []; return; }
		_v.set(.28, 4.8, 3.9).applyMatrix4(p.m);
		for (const im of world.signalBulbs) for (let i = 0, S = im.userData.src; i < S.length / 16; i++) { _m.fromArray(S, i * 16); if (Math.hypot(_m.elements[12] - _v.x, _m.elements[14] - _v.z) < .3) { p.bulbs.push([im, i, _m.clone()]); ZERO.toArray(im.userData.src, i * 16); im.userData.redraw(); } }
	};

	function snap(p, vel, speed, at = .5) { // vel: the hitting thing's velocity (x, y, z); at: height of the hit
		const K = p.K, base = p.y > .5 ? p.y : groundY(p.x, p.z); p.broken = true; p.t = 0; down.add(p); if (p.id) { p.solids = solidOf(p); for (const s of p.solids) s.off = true; } else if (p.solid) p.solid.off = true;
		const pos = new V3(p.x, base + at, p.z);
		sound(K.mat, clamp(speed / 16, .25, 1), pos);
		if (p.key === 'lamp') { p.lamps = world.lamps.filter(l => Math.hypot(l.x - p.x, l.z - p.z) < 1.7); for (const l of p.lamps) l.off = true; fx.shards(_v.set(p.x, 5.9, p.z).clone(), 1, 0, .5, .2, vel, 8, 0xfff1cc); }
		bulbs(p, false);
		const crowd = p.id && bodies.length >= MAX && !K.tree, shatter = K.shatter || crowd || p.key === 'bench' && speed > 13;
		const group = shatter ? null : new THREE.Group(), box = new THREE.Box3();
		instances(p, (im, i) => {
			if (group) { const g = im.userData.lod?.near || im.geometry; if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox); const me = new THREE.Mesh(g, im.material); me.castShadow = me.receiveShadow = true; group.add(me); }
			const e = im.instanceMatrix.array; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i * 16 + k] = 0; // the place stays readable
			im.instanceMatrix.needsUpdate = true;
		});
		if (p.n !== undefined) { // from the clutter list: its own copy with its own colour
			const C = world.clutter, L = C.items[p.key.slice(2)], a = L.m[p.n], im0 = C.meshes[p.key.slice(2)]; p.tint = new THREE.Color(...L.c[p.n].slice(0, 3)).getHex();
			if (group && !K.gone) { const g = im0.geometry; if (!g.boundingBox) g.computeBoundingBox(); box.copy(g.boundingBox); const me = new THREE.InstancedMesh(g, im0.material, 1); me.setMatrixAt(0, _m.identity()); me.setColorAt(0, new THREE.Color().setRGB(...L.c[p.n].slice(0, 3))); me.castShadow = me.receiveShadow = true; me.frustumCulled = false; group.add(me); }
			for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) a[k] = 0; C.touch();
		}
		if (K.tree) drawStumps();
		if (K.gone) { fx.board(pos, vel.clone().multiplyScalar(.5), 3, p.tint ?? 0xd8d4c8, .1, .02, .1, 8); return; }
		const v = _v.copy(vel).multiplyScalar(.7).clone();
		if (K.tree) { for (let i = 0; i < (mobile ? 8 : 18); i++) fx.board(_n.set(p.x + (rand() - .5) * 2, base + K.h * (.4 + rand() * .4), p.z + (rand() - .5) * 2), v.clone().multiplyScalar(.2), 4, [0x4a6a2c, 0x5c7a34, 0x3a5524][i % 3], .1 + rand() * .15, .01, .08 + rand() * .1, 14); fx.chip(pos, v, 3.5, 0xb08a5a, 14, .08); }
		else if (K.mat === 'plant') { for (let i = 0; i < 7; i++) fx.board(pos, v, 2.6, [0x4a6a2c, 0x5c7a34, 0x6a8a3c][i % 3], .08 + rand() * .14, .01, .06 + rand() * .1, 10); }
		else if (K.mat === 'stone') { fx.chip(pos, v, 3.5, 0x9a958c, 16, .16, 14); for (let i = 0; i < 5; i++) { const l = .15 + rand() * .3; fx.board(pos, v, 3.5, i % 2 ? 0x9a958c : 0x857f76, l, l * .6, l * .8, 20); } }
		else if (shatter && K.mat === 'metal') { const big = K.big ? 26 : 9; for (let i = 0; i < big; i++) { const l = .15 + rand() * (K.big ? 1.6 : .5); fx.board(_n.set(p.x + (rand() - .5) * K.r * 2, base + rand() * K.h, p.z + (rand() - .5) * K.r * 2), v, 5, p.tint ?? (i % 2 ? 0x7a8086 : 0x4a4e52), l, .03, l * (.4 + rand() * .5), 20); } }
		else if (K.mat === 'wood') {
			if (shatter) for (let i = 0; i < 14; i++) { const l = .35 + rand() * .75; fx.board(pos, v, 4.5, i % 3 ? 0x9a7448 : 0x6a5040, l, .03, .09 + rand() * .06); }
			fx.chip(pos, v, 3.5, 0xa98455, 10, .06);
		} else if (speed > 4) for (let i = 0; i < 12; i++) fx.spark(pos, new V3(v.x * .5 + (rand() - .5) * 6, rand() * 4, v.z * .5 + (rand() - .5) * 6), 0xffc070);
		if (p.key === 'bin') for (let i = 0; i < 14; i++) fx.board(pos, v, 4, [0xe8e4d8, 0xc9b48a, 0x8fb0c8, 0xb8433a, 0x3a3a3a][i % 5], .08 + rand() * .14, .01 + rand() * .05, .06 + rand() * .12, 20); // litter
		if (p.key === 'lamp' || p.key === 'signal') fx.chip(_n.set(p.x, base + .1, p.z), v, 3, 0x9a9488, 10, .09); // torn footing
		if (p.key === 'hydrant') { fx.chip(_n.set(p.x, base + .1, p.z), v, 2, 0x9a9488, 6, .08); jets.push({ x: p.x, y: base + .1, z: p.z, t: 25, a: 0 }); if (jets.length > 3) jets.shift(); }
		p.t = 0;
		if (!group || !group.children.length) return;
		// a rigid box turning about its middle
		const c = box.getCenter(new V3()), s = box.getSize(new V3()); for (const o of group.children) o.position.copy(c).negate();
		const B = { p, o: group, v: new V3(), w: new V3(), h: s.multiplyScalar(.5), q: new THREE.Quaternion(), sleep: 0, k: 0 };
		if (K.tree) { B.h.x *= .35; B.h.z *= .35; B.h.y *= .9; }
		p.m.decompose(group.position, B.q, group.scale); group.position.copy(c.applyMatrix4(p.m)); group.quaternion.copy(B.q); group.userData.skipFar = true;
		B.h.multiply(group.scale); B.k = (B.h.x ** 2 + B.h.y ** 2 + B.h.z ** 2) / 2.4;
		const light = K.m > 400 ? .3 : clamp(1.15 - K.m / 500, .6, 1.15);
		kick(B, _r.set(p.x, base + at, p.z), new V3(vel.x * light, (Math.min(4, speed * .16) + vel.y) * (K.m > 400 ? .3 : 1), vel.z * light));
		scene.add(group); bodies.push(B);
		if (bodies.length > MAX) { const old = bodies.shift(); scene.remove(old.o); }
	}
	// gives the point `at` of a body the velocity dv
	function kick(B, at, dv) {
		const r = _n.subVectors(at, B.o.position), f = 1 / (1 + r.lengthSq() / B.k * .5);
		B.v.addScaledVector(dv, f); B.w.add(r.clone().cross(dv).multiplyScalar(f / B.k)); const w = B.w.length(); if (w > 14) B.w.multiplyScalar(14 / w); B.sleep = 0;
	}
	const corner = new V3(), vc = new V3(), j = new V3(), rn = new V3();
	function moveBody(B, dt) {
		if (B.sleep > .6) return;
		B.v.y -= 9.8 * dt; B.o.position.addScaledVector(B.v, dt);
		const w = B.w.length(); if (w > 1e-4) { _q.setFromAxisAngle(_v.copy(B.w).divideScalar(w), w * dt); B.o.quaternion.premultiply(_q).normalize(); }
		const g = groundY(B.o.position.x, B.o.position.z); let touch = false;
		for (let it = 0; it < 8; it++) {
			corner.set(it & 1 ? B.h.x : -B.h.x, it & 2 ? B.h.y : -B.h.y, it & 4 ? B.h.z : -B.h.z).applyQuaternion(B.o.quaternion);
			const deep = g - (B.o.position.y + corner.y); if (deep <= 0) continue;
			touch = true; vc.copy(B.w).cross(corner).add(B.v);
			B.o.position.y += deep * .5;
			if (vc.y < 0) { // bounce and rub at this corner
				rn.crossVectors(corner, _n.set(0, 1, 0)); const jn = -vc.y * (vc.y < -2 ? 1.25 : 1) / (1 + rn.lengthSq() / B.k), t = Math.hypot(vc.x, vc.z), fr = Math.min(jn * .55, t / (1 + corner.lengthSq() / B.k));
				j.set(t > .01 ? -vc.x / t * fr : 0, jn, t > .01 ? -vc.z / t * fr : 0);
				if (jn > 2.5 && B.p.K.mat === 'metal' && !(B.clank > 0)) { B.clank = .25; sound('metal', clamp(jn / 12, .1, .6), B.o.position); }
				B.v.add(j); B.w.add(rn.crossVectors(corner, j).divideScalar(B.k));
			}
		}
		B.clank -= dt;
		if (touch) { B.v.multiplyScalar(Math.exp(-.6 * dt)); B.w.multiplyScalar(Math.exp(-2.2 * dt)); }
		for (const s of solidsNear(B.o.position.x, B.o.position.z, .3)) { // walls stop them
			const q = B.o.position; if (s.kind !== 'building' && s.kind !== 'wall' || q.y > s.h || q.x < s.x0 || q.x > s.x1 || q.z < s.z0 || q.z > s.z1) continue;
			const a = q.x - s.x0, b = s.x1 - q.x, c = q.z - s.z0, d = s.z1 - q.z, m = Math.min(a, b, c, d);
			if (m === a) { q.x = s.x0; B.v.x = -Math.abs(B.v.x) * .3; } else if (m === b) { q.x = s.x1; B.v.x = Math.abs(B.v.x) * .3; } else if (m === c) { q.z = s.z0; B.v.z = -Math.abs(B.v.z) * .3; } else { q.z = s.z1; B.v.z = Math.abs(B.v.z) * .3; }
		}
		B.sleep = touch && B.v.lengthSq() < .06 && B.w.lengthSq() < .08 ? B.sleep + dt : 0;
	}
	function restore(p) {
		p.broken = false; p.hp = p.K.hp || 3; down.delete(p); if (p.solid) p.solid.off = false; for (const s of p.solids || []) s.off = false; if (p.id) live.delete(p.id); if (p.K.tree) drawStumps();
		if (p.n !== undefined) { world.clutter.items[p.key.slice(2)].m[p.n].set(p.m.elements); world.clutter.touch(); return; }
		if (p.lamps) { for (const l of p.lamps) l.off = false; p.lamps = null; }
		bulbs(p, true);
		instances(p, (im, i) => { im.setMatrixAt(i, p.m); im.instanceMatrix.needsUpdate = true; });
	}

	// ---- windows
	const panes = new Map(), POOL = mobile ? 40 : 90, slots = []; let slot = 0;
	const tex = (() => { // what is left of a window: a dark room and a ragged edge of glass
		const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
		const bg = g.createLinearGradient(0, 0, 0, 256); bg.addColorStop(0, '#0b0d0f'); bg.addColorStop(.7, '#15171a'); bg.addColorStop(1, '#24211d'); g.fillStyle = bg; g.fillRect(0, 0, 256, 256);
		g.save(); g.beginPath(); g.rect(0, 0, 256, 256); const a = []; // long and short splinters at uneven steps
		for (let q = 0, out = false; q < 6.2; q += .06 + rand() * rand() * .5, out = !out) { const e = 128 / Math.max(Math.abs(Math.cos(q)), Math.abs(Math.sin(q))), k = out ? .96 : .97 - rand() * rand() * .75; a.push([128 + Math.cos(q) * e * k, 128 + Math.sin(q) * e * k]); }
		a.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.clip('evenodd'); g.fillStyle = 'rgba(52,70,78,.92)'; g.fillRect(0, 0, 256, 256); crackLines(g, 128, 128, 190, 18, .35); g.restore();
		g.strokeStyle = 'rgba(190,210,216,.7)'; g.lineWidth = 1.2; g.beginPath(); a.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.stroke();
		const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
	})();
	const gone = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: tex, roughness: .35, polygonOffset: true, polygonOffsetFactor: -3 }), POOL);
	gone.count = 0; gone.visible = false; gone.frustumCulled = false; scene.add(gone);
	const cc = new V3();
	// the pane at a point of a wall: { id, m (centre, facing), w, h }
	function paneAt(p, r = 0) {
		const out = [];
		for (const im of world.winGlass || []) {
			const c = im.userData.chunk; if (Math.abs(c.x - p.x) > 61 + r || Math.abs(c.z - p.z) > 61 + r) continue;
			const A = im.instanceMatrix.array;
			for (let i = 0; i < im.count; i++) {
				const o = i * 16, dx = p.x - A[o + 12], dy = p.y - A[o + 13], dz = p.z - A[o + 14]; if (Math.abs(dy) > .78 + r || Math.abs(dx) > .75 + r || Math.abs(dz) > .75 + r) continue;
				const nx = A[o + 8], nz = A[o + 10], along = dx * nz - dz * nx, off = dx * nx + dz * nz;
				if (r ? Math.hypot(dx, dy, dz) < r : Math.abs(along) < .7 && Math.abs(off) < .3) out.push({ id: im.id + ':' + i, x: A[o + 12], y: A[o + 13], z: A[o + 14], nx, nz, w: 1.36, h: 1.5, out: .014 });
			}
		}
		for (const s of world.panes || []) {
			const dx = p.x - s.x, dz = p.z - s.z, along = dx * s.nz - dz * s.nx, off = dx * s.nx + dz * s.nz, dy = p.y - s.y;
			if (Math.abs(off) > .4 + r || Math.abs(along) > s.w / 2 + r || Math.abs(dy) > 1.2 + r) continue;
			for (let k = 0; k * 2.2 < s.w - .3; k++) { const a0 = -s.w / 2 + k * 2.2, a1 = Math.min(s.w / 2, a0 + 2.2), mid = (a0 + a1) / 2; if (Math.abs(mid) < 1.1 && s.door) continue; if (along > a0 - r && along < a1 + r) out.push({ id: 's' + s.x + ',' + s.z + ',' + k, x: s.x + s.nz * mid, y: s.y, z: s.z - s.nx * mid, nx: s.nx, nz: s.nz, w: a1 - a0 - .1, h: 2.4, out: .045 }); }
		}
		return out;
	}
	function breakPane(q, v) {
		const st = panes.get(q.id); if (st?.gone) return false;
		const i = slots.length < POOL ? slots.length : slot++ % POOL; if (slots[i]) panes.delete(slots[i]); slots[i] = q.id; panes.set(q.id, { gone: true });
		_q.setFromAxisAngle(_n.set(0, 1, 0), Math.atan2(q.nx, q.nz)); gone.setMatrixAt(i, _m.compose(_v.set(q.x + q.nx * q.out, q.y, q.z + q.nz * q.out), _q.multiply(new THREE.Quaternion().setFromAxisAngle(_n.set(0, 0, 1), rand() < .5 ? Math.PI : 0)), _r.set(q.w, q.h, 1)));
		gone.count = slots.length; gone.visible = true; gone.instanceMatrix.needsUpdate = true;
		cc.set(q.x + q.nx * .1, q.y, q.z + q.nz * .1);
		fx.cracks.drop(t => !t.car && Math.hypot(t.m.elements[12] - q.x, t.m.elements[13] - q.y, t.m.elements[14] - q.z) < Math.max(q.w, q.h) * .6);
		fx.shards(cc.clone(), q.nx, q.nz, q.w, q.h, v, 16 * q.w * q.h / 2 | 0); sound('glass', .8, cc);
		return true;
	}

	const blow = (q, p, r, at) => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz), k = 14 * (1 - Math.min(1, d / r)) + 3; snap(q, new V3(dx / (d || 1) * k, 3, dz / (d || 1) * k), 14, at); };
	const api = {
		// a piece of the continent (continent.js) brings its props along, and takes them away again
		adopt(im, tile) { const key = im.userData.propKey; (world.instanced[key] ||= []).push(im); if (KIND[key] && im.userData.first) register(key, im, tile); },
		leave(tile) {
			const L = [...down].filter(p => p.tile === tile || p.id && p.x >= tile.x0 && p.x <= tile.x1 && p.z >= tile.z0 && p.z <= tile.z1), gone = new Set(L); for (const p of L) restore(p);
			for (let i = bodies.length - 1; i >= 0; i--) if (gone.has(bodies[i].p)) { scene.remove(bodies[i].o); bodies.splice(i, 1); }
			for (let i = props.length - 1; i >= 0; i--) if (props[i].tile === tile) { const p = props[i], c = cellOf(p.x, p.z), l = grid.get(c), n = l ? l.indexOf(p) : -1; if (n >= 0) l.splice(n, 1); if (l && !l.length) grid.delete(c); props.splice(i, 1); }
		},
		props, bodies, down, broken: () => down.size, breakPane, paneAt, snap, place,
		// the prop that a solid stands for
		ofSolid(s) { if (s.kind === 'trunk' || s.src?.length) { if (s.src) for (const [k, a, o] of s.src) { const n = k.startsWith('c:') ? world.clutter.items[k.slice(2)].m.indexOf(a) : undefined, p = place(k, a, o, n < 0 ? undefined : n); if (p) return p; } else { let best = null; around({ x: (s.x0 + s.x1) / 2, y: 0, z: (s.z0 + s.z1) / 2 }, .5, (k, a, o, n) => { if (!best && sizeOf(k).K.tree) best = place(k, a, o, n); }); return best; } } return null; },
		// broken window panes that lost their wall. b: only inside this box
		dropPanes(p, r, b) { let any = false; for (let i = 0; i < slots.length; i++) { gone.getMatrixAt(i, _m); const e = _m.elements; if (!(e[0] || e[2]) || (b ? e[12] < b.x0 || e[12] > b.x1 || e[14] < b.z0 || e[14] > b.z1 : Math.hypot(e[12] - p.x, e[13] - p.y, e[14] - p.z) > r)) continue; gone.setMatrixAt(i, _m.makeScale(0, 0, 0)); panes.delete(slots[i]); any = true; } if (any) gone.instanceMatrix.needsUpdate = true; },
		// a bullet on a wall. true when it met glass
		shotGlass(p, n, dir, dmg) {
			const q = paneAt(p)[0]; if (!q) return false;
			const st = panes.get(q.id); if (st?.gone) return true;
			if (st || dmg >= 55) { breakPane(q, _v.copy(dir).multiplyScalar(-1).clone()); return true; }
			panes.set(q.id, {}); _n.set(q.nx, 0, q.nz); const f = (q.x - p.x) * q.nx + (q.z - p.z) * q.nz + q.out + .004;
			fx.cracks.add(new V3(p.x + q.nx * f, p.y, p.z + q.nz * f), _n, .85); fx.shards(p, q.nx, q.nz, .1, .1, new V3(), 5); sound('glass', .3, p);
			return true;
		},
		// a car or a blast against a wall
		smashPanes(p, r, v, max = 6) { let n = 0; for (const q of paneAt(p, r)) if (n < max && breakPane(q, v)) n++; return n; },
		propAt(p, r = .12) { let best = null; near(p.x, p.z, 1, q => { const K = q.K, w = q.key === 'bench' ? 1 : K.r; if (p.y < K.h + .3 && Math.hypot(q.x - p.x, q.z - p.z) < w + r) best = q; }); return best; },
		// the prop whose model stands exactly here
		fallen: (x, z) => { for (const p of down) if (Math.abs(p.x - x) < .3 && Math.abs(p.z - z) < .3) return true; return false; },
		at(key, x, z) { let b = null; if (KIND[key]) near(x, z, .1, q => { if (q.key === key && Math.abs(q.x - x) < .02 && Math.abs(q.z - z) < .02) b = q; }); return b; },
		shot(p, point, dir, dmg) {
			p.hp -= dmg / 30; const wood = p.K.mat === 'wood';
			if (wood) fx.chip(point, _v.copy(dir).multiplyScalar(-1.5).clone(), 2.5, 0xa98455, 6, .05); else for (let i = 0; i < 5; i++) fx.spark(point, new V3(-dir.x * 2 + (rand() - .5) * 4, rand() * 3, -dir.z * 2 + (rand() - .5) * 4), 0xffd080);
			sound(wood ? 'wood' : 'metal', .25, point);
			if (p.hp <= 0 && p.K.solid !== 'pole') snap(p, _v.copy(dir).multiplyScalar(4).clone(), 5, clamp(point.y, .2, p.K.h));
		},
		// called for a moving car before it is stopped by solid things. Returns the prop's effect: { slow, snapped, at }
		car(c, dt, block) {
			const sp = c.vel.length(); if (sp < 2) return;
			const f = c.fwd, hl = c.V.L / 2, hw = c.V.W / 2, reach = sp * dt;
			near(c.pos.x, c.pos.z, hl + 1.5, p => {
				const dx = p.x - c.pos.x, dz = p.z - c.pos.z, z = dx * f.x + dz * f.y, x = dx * f.y - dz * f.x, r = p.key === 'bench' ? .5 : p.K.r;
				if (Math.abs(x) > hw + r || Math.abs(z) > hl + r + reach || (z * (c.vf < 0 ? -1 : 1)) < -hl * .5) return;
				if (sp < p.K.snap * (c.V.bike ? 1.6 : 1)) { if (p.K.solid === 'pole') block(p, x, z); return; }
				snap(p, new V3(c.vel.x, 0, c.vel.y), sp, clamp(.5, .1, p.K.h * .7));
				c.vel.multiplyScalar(1 - p.K.slow * clamp(14 / sp, .35, 1)); block(p, x, z, sp);
			});
			for (const B of bodies) { // plough through what already lies about
				const q = B.o.position; if (q.y > c.V.H + .4) continue; const dx = q.x - c.pos.x, dz = q.z - c.pos.z, z = dx * f.x + dz * f.y, x = dx * f.y - dz * f.x;
				if (Math.abs(x) < hw + .15 && Math.abs(z) < hl + .3 && B.v.x * c.vel.x + B.v.z * c.vel.y < sp * sp * .6) kick(B, _r.set(q.x, q.y - .15, q.z), new V3(c.vel.x * .8 - B.v.x + (rand() - .5) * 2, 1 + sp * .08, c.vel.y * .8 - B.v.z + (rand() - .5) * 2));
			}
		},
		blast(p, r) {
			near(p.x, p.z, r, q => { const dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz); if (d > r * (q.K.solid === 'pole' ? .6 : .9)) return; const k = 14 * (1 - d / r) + 3; snap(q, new V3(dx / (d || 1) * k, 3, dz / (d || 1) * k), 14, q.K.h * .4); });
			let some = 0; const hit = []; around(p, r * .85, (k, a, o, n, d) => hit.push([d, k, a, o, n])); hit.sort((a, b) => a[0] - b[0]);
			for (const [d, k, a, o, n] of hit) { const K = sizeOf(k).K; if (d > r * clamp(1.05 - K.m / 1500, .55, .85)) continue; if (some++ > (mobile ? 40 : 160)) break; const q = place(k, a, o, n); if (q) blow(q, p, r, K.tree ? .5 : K.h * .4); }
			for (const B of bodies) { const d = B.o.position.distanceTo(p); if (d < r) kick(B, _r.copy(B.o.position).setY(B.o.position.y - .3).clone(), B.o.position.clone().sub(p).setLength(12 * (1 - d / r)).setY(4)); }
			let n = 0; for (const q of paneAt(p, r * 1.4)) if (n < (mobile ? 12 : 26) && breakPane(q, new V3())) n++;
		},
		update(dt) {
			for (const B of bodies) moveBody(B, dt);
			const P = player().pos; tick += dt;
			for (let i = jets.length - 1; i >= 0; i--) { // a burst hydrant
				const J = jets[i]; if ((J.t -= dt) < 0) { jets.splice(i, 1); continue; }
				if (Math.hypot(J.x - P.x, J.z - P.z) > 90) continue;
				const k = Math.min(1, J.t / 5); J.a += dt * (mobile ? 45 : 90) * k;
				while (J.a > 1) { J.a--; const s = .04 + rand() * .06; fx.drops.add(J.x, J.y, J.z, (rand() - .5) * 1.6, (8 + rand() * 2.5) * (.35 + k * .65), (rand() - .5) * 1.6, s, s * 3, s, 2.4, 0xd8ecf6); }
				if (rand() < dt * 5) smoke(_v.set(J.x, J.y + 2.2 * k, J.z).clone(), 0xdfeaf0, .9, 1.2);
			}
			if (tick < 1) return; tick = 0;
			for (const p of [...down]) { p.t++; if (p.t > 40 && Math.hypot(p.x - P.x, p.z - P.z) > 130) { const i = bodies.findIndex(B => B.p === p); if (i >= 0) { if (bodies[i].o.position.distanceTo(P) < 110) continue; scene.remove(bodies[i].o); bodies.splice(i, 1); } restore(p); } }
		},
	};
	return api;
}
