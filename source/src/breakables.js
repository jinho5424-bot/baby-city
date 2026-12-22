// Street props that snap off and tumble (lamps, signals, bins, benches, hydrants, crates, parasols) and windows that crack and fall out.
// Props stay in their instanced meshes until something hits them; only then one becomes a body of its own, and it returns once the player is away.
import * as THREE from 'three';
import { world, solidsNear, groundY } from './world.js';
import { crackLines } from './debris.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = THREE.MathUtils.clamp;
// snap: speed (m/s) a car needs to break it off, slow: share of the car's speed it costs, m: mass against a car's 1300
const KIND = {
	lamp: { snap: 9, slow: .22, m: 160, r: .15, h: 6.2, solid: 'pole', mat: 'metal' }, signal: { snap: 9, slow: .22, m: 170, r: .15, h: 5.4, solid: 'pole', mat: 'metal' },
	hydrant: { snap: 5, slow: .1, m: 60, r: .2, h: .8, mat: 'metal' }, bin: { snap: 3, slow: .03, m: 25, r: .3, h: 1, solid: 'prop', mat: 'metal' },
	bench: { snap: 4, slow: .08, m: 45, r: .55, h: .9, solid: 'prop', mat: 'wood' }, crate: { snap: 3, slow: .06, m: 40, r: .6, h: 1.1, solid: 'prop', mat: 'wood', shatter: true },
	umbrella: { snap: 2, slow: .01, m: 8, r: .15, h: 2.6, mat: 'wood' },
};
const CELL = 16, ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4(), _v = new V3(), _r = new V3(), _n = new V3(), _q = new THREE.Quaternion();

export function createBreakables({ scene, fx, mobile, smoke, sound, player }) {
	const grid = new Map(), props = [], bodies = [], jets = []; let tick = 0;
	const MAX = mobile ? 12 : 28;
	const cellOf = (x, z) => Math.floor(x / CELL) * 10000 + Math.floor(z / CELL);
	for (const key in KIND) {
		const list = world.instanced[key]; if (!list?.length) continue;
		const g0 = list[0].geometry; // one part per prop is enough to know where they stand
		for (const im of list) if (im.geometry === g0) for (let i = 0; i < im.count; i++) {
			const m = new THREE.Matrix4(); im.getMatrixAt(i, m);
			const p = { key, K: KIND[key], m, x: m.elements[12], z: m.elements[14], broken: false, hp: 3 };
			if (p.K.solid) p.solid = solidsNear(p.x, p.z, 1).find(s => s.kind === p.K.solid && Math.abs((s.x0 + s.x1) / 2 - p.x) < .06 && Math.abs((s.z0 + s.z1) / 2 - p.z) < .06);
			props.push(p); const c = cellOf(p.x, p.z); if (!grid.has(c)) grid.set(c, []); grid.get(c).push(p);
		}
	}
	const near = (x, z, r, f) => { for (let a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (let b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { const l = grid.get(a * 10000 + b); if (l) for (const p of l) if (!p.broken && Math.abs(p.x - x) < r + 1 && Math.abs(p.z - z) < r + 1) f(p); } };
	// looked up by place, because the simple props are replaced by downloaded models a little later
	const instances = (p, f) => { for (const im of world.instanced[p.key]) { const c = im.userData.chunk; if (c && (Math.abs(c.x - p.x) > 61 || Math.abs(c.z - p.z) > 61)) continue; const A = im.instanceMatrix.array; for (let i = 0; i < im.count; i++) if (Math.abs(A[i * 16 + 12] - p.x) < .02 && Math.abs(A[i * 16 + 14] - p.z) < .02) f(im, i); } };
	const bulbs = (p, on) => { // the signal's three lamps hang from its arm
		if (p.key !== 'signal' || !world.signalBulbs) return;
		p.bulbs ||= []; if (on) { for (const [im, i, m] of p.bulbs) { m.toArray(im.userData.src, i * 16); im.userData.redraw(); } p.bulbs = []; return; }
		_v.set(.28, 4.8, 3.9).applyMatrix4(p.m);
		for (const im of world.signalBulbs) for (let i = 0, S = im.userData.src; i < S.length / 16; i++) { _m.fromArray(S, i * 16); if (Math.hypot(_m.elements[12] - _v.x, _m.elements[14] - _v.z) < .3) { p.bulbs.push([im, i, _m.clone()]); ZERO.toArray(im.userData.src, i * 16); im.userData.redraw(); } }
	};

	function snap(p, vel, speed, at = .5) { // vel: the hitting thing's velocity (x, y, z); at: height of the hit
		const K = p.K, base = groundY(p.x, p.z); p.broken = true; if (p.solid) p.solid.off = true;
		const pos = new V3(p.x, base + at, p.z);
		sound(K.mat, clamp(speed / 16, .25, 1), pos);
		if (p.key === 'lamp') { p.lamps = world.lamps.filter(l => Math.hypot(l.x - p.x, l.z - p.z) < 1.7); for (const l of p.lamps) l.off = true; fx.shards(_v.set(p.x, 5.9, p.z).clone(), 1, 0, .5, .2, vel, 8, 0xfff1cc); }
		bulbs(p, false);
		const shatter = K.shatter || p.key === 'bench' && speed > 13;
		const group = shatter ? null : new THREE.Group(), box = new THREE.Box3();
		instances(p, (im, i) => {
			if (group) { const g = im.userData.lod?.near || im.geometry; if (!g.boundingBox) g.computeBoundingBox(); box.union(g.boundingBox); const me = new THREE.Mesh(g, im.material); me.castShadow = me.receiveShadow = true; group.add(me); }
			const e = im.instanceMatrix.array; for (const k of [0, 1, 2, 4, 5, 6, 8, 9, 10]) e[i * 16 + k] = 0; // the place stays readable
			im.instanceMatrix.needsUpdate = true;
		});
		const v = _v.copy(vel).multiplyScalar(.7).clone();
		if (K.mat === 'wood') {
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
		p.m.decompose(group.position, B.q, group.scale); group.position.copy(c.applyMatrix4(p.m)); group.quaternion.copy(B.q); group.userData.skipFar = true;
		B.h.multiply(group.scale); B.k = (B.h.x ** 2 + B.h.y ** 2 + B.h.z ** 2) / 2.4;
		const light = clamp(1.15 - K.m / 500, .6, 1.15);
		kick(B, _r.set(p.x, base + at, p.z), new V3(vel.x * light, Math.min(4, speed * .16) + vel.y, vel.z * light));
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
		p.broken = false; p.hp = 3; if (p.solid) p.solid.off = false;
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

	return {
		props, bodies, broken: () => props.filter(p => p.broken).length, breakPane, paneAt, snap,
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
		// props without a collision box (hydrants, parasols) can still be shot: distance along the ray
		ray(o, d, max) {
			let best = null, t = Math.min(max, 90);
			for (let s = 0; s <= t; s += CELL / 2) near(o.x + d.x * s, o.z + d.z * s, CELL / 2, p => { if (p.solid) return; const dx = p.x - o.x, dz = p.z - o.z, l2 = d.x * d.x + d.z * d.z, k = (dx * d.x + dz * d.z) / (l2 || 1); if (k < 0 || k > t) return; const y = o.y + d.y * k; if (y < 0 || y > p.K.h || Math.hypot(o.x + d.x * k - p.x, o.z + d.z * k - p.z) > p.K.r) return; t = k; best = { t: k, prop: p }; });
			return best;
		},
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
			for (const p of props) if (p.broken) { p.t++; if (p.t > 40 && Math.hypot(p.x - P.x, p.z - P.z) > 130) { const i = bodies.findIndex(B => B.p === p); if (i >= 0) { if (bodies[i].o.position.distanceTo(P) < 110) continue; scene.remove(bodies[i].o); bodies.splice(i, 1); } restore(p); } }
		},
	};
}
