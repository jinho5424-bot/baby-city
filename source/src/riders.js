// 킥라니 and 자라니: people on e-scooters and bicycles who ride through red lights, on the wrong side, two on one scooter,
// and shoot across the road right in front of a car, like a water deer. Also the shared bikes standing about for anyone to
// take, and what happens when somebody on two small wheels is hit.
// A rider is an ordinary pedestrian (npcs) with n.bike set: he can be shot, hit and heard like everyone else, and once he is
// off the bike he is a pedestrian again. The bike is an ordinary Car with V.light, car.riders and ai.mode 'rider'.
import { RX, RZ, TOWN, ROAD, EDGES, onStreet, surf, SURF } from './world.js';

const EDGE = 4.25, PAVE = 7.1; // distance from the middle of the road: along the kerb, on the pavement
const KICKS = ['#16b364', '#7b3ff2', '#f4c20d', '#e8e8e8', '#ff5a36', '#1b1d22'], BIKES = ['#1f9d55', '#e9ecef', '#2a62b0', '#b3121a', '#20242a'];
export const AMOUNT = { off: ['없음', 0, 0], few: ['가끔', 5, 34], normal: ['보통', 10, 17], many: ['바글바글', 18, 6] }; // name, how many, seconds between two dashes at the player

// c: { cars, npcs, game, S, Car, player(), rand, camera, V3, isMobile, quiet(), neighbors, placeNPC, killNPC, crime, solidsNear, groundY, MO, AS, humanLod, avDist,
//      poseRider(car, body, slot), ai(), snd, bell(pos), horn(v), toast, fmt, save, bloodPuff, thud, exitCar, knock(t), hurt(d), poi() }
export function createRiders(c) {
	const { game, cars, npcs, S, rand, MO, V3 } = c, slots = [], T = {};
	const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), pick = l => l[(rand() * l.length) | 0];
	let nextDash = 0, tick = 0, bonusT = 0;
	const amount = () => AMOUNT[S.riders] || AMOUNT.normal, here = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };
	const colour = kind => pick(kind === 'kick' ? KICKS : BIKES);

	// ------------------------------------------------------------ getting on and off
	const spare = () => { const p = here(); return npcs.find(n => !n.bike && !n.mob && !n.cop && !n.held && !n.bed && !n.waitHelp && !n.thief && !n.robber && !n.coopGang && !n.gang && !n.down && n.fall <= 0 && (n.dead ? n.deadT > 8 && !n.model.visible : Math.hypot(n.pos.x - p.x, n.pos.z - p.z) > 115)); };
	function seat(k) {
		k.riders = [];
		for (let i = 0, want = k.type === 'kick' && rand() < .3 ? 2 : 1; i < want; i++) {
			const n = spare(); if (!n) break;
			c.placeNPC(n); n.gang = null; n.armed = false; n.hostile = 0; n.flee = 0; n.bike = k; n.slot = i; n.bikeHp = n.hp; MO.reset(n); k.riders.push(n);
		}
		if (!k.riders.length) return false;
		k.driver = 'npc'; k.fallen = false; k.health = 100; return true;
	}
	const stow = k => { for (const n of k.riders || []) n.bike = null; free(k); k.pos.set(-400, 0, -400); k.vel.set(0, 0); k.fallen = false; k.obj.visible = false; };
	function free(k) { k.riders = null; k.freeT = game.time; if (k.driver === 'npc') k.driver = null; k.ai = null; k.throttle = 0; k.hand = true; }
	// everybody off. vel: which way they fly (metres per second), null = they just step down
	function unseat(k, vel, power = 0) {
		const l = k.riders || []; free(k);
		l.forEach((n, i) => {
			n.bike = null; n.model.rotation.set(0, k.a, 0); n.yaw = k.a;
			const s = i ? 1 : -1; n.pos.set(k.pos.x + Math.cos(k.a) * .3 * s, 0, k.pos.z - Math.sin(k.a) * .3 * s); n.pos.y = c.groundY(n.pos.x, n.pos.z);
			c.ai().rejoin(n); n.near = true; n.model.position.copy(n.pos); MO.reset(n);
			if (vel && !n.dead) { n.fall = Math.max(n.fall, 2.6); n.fallDir = 1; n.hitT = game.time; }
			if (vel) MO.bodyHit(n, null, new V3(vel.x, 0, vel.y), clamp(power, 3, 16));
		});
		if (vel) k.fallen = true;
		return l;
	}
	// one rider is taken away by another part of the game (placeNPC): the bike stays where it is
	function release(n) { const k = n.bike; n.bike = null; if (!k?.riders) return; k.riders = k.riders.filter(q => q !== n); if (!k.riders.length || n.slot === 0) { for (const q of k.riders) q.bike = null; free(k); } }

	// ------------------------------------------------------------ crashes
	const wild = k => k.ai?.dash || game.time - (k.dashT ?? -9) < 1.6 || k.ai?.side < 0; // his own fault: dashing out, or on the wrong side
	// something hit bike k with speed v; by = the other car, or null for a wall. vel = the way everybody is thrown
	function hit(k, v, by, vel) {
		const P = c.player(), mine = by && by === P.car && !by.V.light;
		if (k === P.car) {
			if (v < (by ? 3.2 : 6.5)) return false;
			k.fallen = true; k.health = 100; const d = new V3(vel.x, 0, vel.y), was = S.health;
			c.exitCar(true); P.pos.x += clamp(vel.x * .06, -.8, .8); P.pos.z += clamp(vel.y * .06, -.8, .8); P.vel.set(vel.x * .5, 3, vel.y * .5); P.onGround = false;
			MO.bodyHit(P, null, d, Math.min(14, v + 2)); c.knock(2.4); c.hurt(v * 1.8); c.thud(.8); game.shake = Math.max(game.shake || 0, Math.min(1, v / 14));
			if (S.health < was && S.health > 0) c.toast(k.type === 'kick' ? '🛴 킥보드에서 튕겨 나갔습니다' : '🚲 자전거에서 넘어졌습니다');
			return true;
		}
		if (!k.riders?.length) { if (v > 2) k.fallen = true; return false; }
		if (v < (by ? 2.6 : 6.4)) return false;
		const fault = wild(k), l = unseat(k, vel, v * 1.15); c.thud(.8);
		for (const n of l) {
			if (n.dead) continue;
			n.hp -= v * 5 * (by ? 1 : .35); c.bloodPuff(n.pos.clone().setY(n.pos.y + 1), 5);
			if (n.hp <= 0) { n.hp = 0; const g = game.noBlame; game.noBlame = !mine || fault; c.killNPC(n); game.noBlame = g; }
		}
		if (mine) { if (fault) c.toast(`📹 블랙박스 판정 · ${name(k)} 과실 100% · 수배 없음`); else c.crime(1.2); }
		return true;
	}
	const name = k => k.type === 'kick' ? '킥라니' : '자라니';

	// ------------------------------------------------------------ where they ride
	const nodeOf = (i, j) => [RX[i], RZ[j]];
	function place(k, near) { // onto a street 95 to 170 m away, sooner in front of a driver than behind
		const p = here(), P = c.player(), f = P.car && Math.abs(P.car.vf) > 5 ? P.car.fwd : null; let best = null, bs = -1e9; const E = EDGES.filter(e => Math.hypot(Math.max(e.x0 - p.x, 0, p.x - e.x1), Math.max(e.z0 - p.z, 0, p.z - e.z1)) < 260);
		for (let t = 0; t < 40 && E.length; t++) {
			const e = E[(rand() * E.length) | 0], [[i, j], o] = rand() < .5 ? [e.a, e.b] : [e.b, e.a];
			const [ax, az] = nodeOf(i, j), [bx, bz] = nodeOf(...o), q = .25 + rand() * .5, x = ax + (bx - ax) * q, z = az + (bz - az) * q, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
			if (d < (near || 95)) continue;
			const s = -Math.max(0, d - 170) + (f ? (dx * f.x + dz * f.y) / d * 60 - Math.abs(dx * f.y - dz * f.x) * .5 : 0) + rand() * 40;
			if (s > bs) { bs = s; best = { from: [i, j], to: o, x, z, a: Math.atan2(bx - ax, bz - az) }; }
		}
		if (best) put(k, best, rand() < .3 ? -1 : 1, rand() < .35 ? PAVE : EDGE);
		return !!best;
	}
	function put(k, b, side, off) { const dx = Math.sin(b.a), dz = Math.cos(b.a); k.pos.set(b.x - dz * side * off, 0, b.z + dx * side * off); k.pos.y = c.groundY(k.pos.x, k.pos.z); k.a = b.a; k.vel.set(dx * 4, dz * 4); k.vf = 4; k.steer = k.steerA = k.roll = 0; k.stuck = 0; k.ai = { mode: 'rider', from: b.from, to: b.to, side, off, v: cruise(k) }; k.obj.visible = false; }
	const cruise = k => k.type === 'kick' ? 5.4 + rand() * 2 : 4.4 + rand() * 2.4;

	// does car C come at bike k so that a dash now ends right in front of its nose? returns seconds to spare, or null
	function chance(k, C, vd) {
		const v = C.vel.length(); if (v < 6.5 || C.wrecked) return null;
		const fx = C.vel.x / v, fz = C.vel.y / v, rx = k.pos.x - C.pos.x, rz = k.pos.z - C.pos.z, ahead = rx * fx + rz * fz - C.V.L / 2, lat = Math.abs(rx * fz - rz * fx);
		if (ahead < 7 || ahead > 62 || lat < 1.1 || lat > 10) return null;
		return (ahead + (k.vel.x * fx + k.vel.y * fz) * .6) / v - (Math.max(lat, 3.4) / vd + .45); // .45 s to turn the handlebar
	}
	function dash(k, C) {
		const a = k.ai; a.dash = { t: 0, C, goal: -Math.sign(a.at || 1) * EDGE, freeze: rand() < .28, near: 99, mine: C === c.player().car }; k.dashT = game.time;
		if (k.type === 'bicycle' || rand() < .4) c.bell(k.pos);
	}
	function drive(k, dt) {
		const a = k.ai, px = k.pos.x, pz = k.pos.z, sin = Math.sin(k.a), cos = Math.cos(k.a), P = c.player(), kick = k.type === 'kick';
		if (!k.riders?.length) { free(k); return; }
		let [ax, az] = nodeOf(...a.from), [bx, bz] = nodeOf(...a.to), len = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / len, dz = (bz - az) / len, along = (px - ax) * dx + (pz - az) * dz;
		if (len - along < 2.5 && !a.dash) { // red light? what red light
			const o = c.neighbors(...a.to).filter(n => n[0] !== a.from[0] || n[1] !== a.from[1]), straight = o.find(n => Math.sign(n[0] - a.to[0]) === Math.sign(a.to[0] - a.from[0]) && Math.sign(n[1] - a.to[1]) === Math.sign(a.to[1] - a.from[1]));
			const n = straight && rand() < .6 ? straight : o.length ? pick(o) : a.from; a.from = a.to; a.to = n; if (rand() < .2) a.off = a.off === EDGE ? PAVE : EDGE;
			[ax, az] = nodeOf(...a.from); [bx, bz] = nodeOf(...a.to); len = Math.hypot(bx - ax, bz - az) || 1; dx = (bx - ax) / len; dz = (bz - az) / len; along = (px - ax) * dx + (pz - az) * dz;
		}
		a.at = -(px - ax) * dz + (pz - az) * dx; // right of the middle line is positive
		let v = a.v, tx, tz;
		const D = a.dash;
		if (D) {
			D.t += dt; const C = D.C; let gap = 99, lane = 99;
			if (C) { const f = C.fwd; lane = Math.abs((px - C.pos.x) * f.y - (pz - C.pos.z) * f.x); const cx = C.pos.x - px, cz = C.pos.z - pz; gap = Math.hypot(cx, cz) - C.V.L / 2; D.near = Math.min(D.near, gap); }
			v = kick ? 8.6 : 8; tx = px + dx * 1.6 - dz * (D.goal - a.at) * .9; tz = pz + dz * 1.6 + dx * (D.goal - a.at) * .9;
			if (Math.abs(D.goal - a.at) > 2) { const s = Math.sign(D.goal - a.at); tx = px + dx * 1.3 - dz * s * 4; tz = pz + dz * 1.3 + dx * s * 4; }
			// a deer in the headlights: stops dead in the middle and stares at the car
			if (D.freeze && (lane < 1 || D.hold) && (D.hold = (D.hold || 0) + dt) < 1.7) { v = 0; if (!D.said) { D.said = true; c.ai().say(k.riders[0], 'scream'); } }
			if (Math.abs(a.at - D.goal) < .9 || D.t > 5) {
				a.dash = null; k.dashT = game.time; a.off = EDGE; a.side = Math.sign(D.goal);
				if (a.side < 0 && rand() < .5) { [a.from, a.to] = [a.to, a.from]; a.side = 1; } // turns round to be on the right side for once
				if (D.mine && D.near < 9 && game.time > bonusT) { bonusT = game.time + 8; S.cash += 500; c.toast(`😮‍💨 ${name(k)} 회피! 안전운전 보너스 +${c.fmt(500)}`); }
				if (D.near < 6 && rand() < .6) c.ai().say(k.riders[0], 'swear', true);
			}
		} else {
			const look = clamp(along + 5, 0, len), lane = a.side * a.off; tx = ax + dx * look - dz * lane; tz = az + dz * look + dx * lane;
			// going to dash?
			const pc = P.car && !P.car.V.light ? P.car : null;
			if (len - along > 3.5) {
				if (pc && game.time > nextDash && amount()[2]) {
					const s = chance(k, pc, kick ? 7.4 : 6.8); a.margin ??= -.05 + rand() * .7;
					if (s != null && s > -.15 && s < a.margin + .1) { nextDash = game.time + amount()[2] * (.7 + rand() * .7); a.margin = null; dash(k, pc); }
				}
				if (!a.dash && (a.lookT = (a.lookT || rand()) - dt) <= 0) { // at other drivers too, now and then
					a.lookT = .2; if (rand() < .25) for (const o of cars) if (o !== pc && !o.V.light && Math.abs(o.pos.x - px) < 45 && Math.abs(o.pos.z - pz) < 45) { const s = chance(k, o, 7); if (s != null && s > .1 && s < .9) { dash(k, o); if (k.pos.distanceTo(c.camera.position) < 60) c.horn(.5, o.pos); break; } }
				}
			}
			// a car on the crossing street: he does not slow down, he times it
			if (len - along < 26 && len - along > 5 && pc && Math.abs(pc.vf) > 7) {
				const f = pc.fwd, cx = bx - pc.pos.x, cz = bz - pc.pos.z, d = cx * f.x + cz * f.y; if (Math.abs(f.x * dx + f.y * dz) < .3 && d > 5 && Math.abs(cx * f.y - cz * f.x) < 6) v = clamp((len - along) / Math.max(.4, d / pc.vf - .5), a.v * .7, 8.5);
			}
			// people and things straight ahead: go round
			let dodge = 0; c.ai().near(px + sin * 3, pz + cos * 3, 3.2, n => { if (n.bike === k) return; const ox = n.pos.x - px, oz = n.pos.z - pz, f = ox * sin + oz * cos, s = ox * cos - oz * sin; if (f > .2 && f < 5 && Math.abs(s) < .9) { dodge = s > 0 ? -1.3 : 1.3; v = Math.min(v, 3.4); if (f < 3 && game.time > (k.bellT || 0)) { k.bellT = game.time + 4; if (k.pos.distanceTo(c.camera.position) < 35) c.bell(k.pos); } } });
			for (const o of cars) { if (o === k) continue; const ox = o.pos.x - px, oz = o.pos.z - pz; if (Math.abs(ox) > 9 || Math.abs(oz) > 9) continue; const f = ox * sin + oz * cos, s = ox * cos - oz * sin, w = o.V.W / 2 + .55; if (f > .2 && f < o.V.L / 2 + 4.5 && Math.abs(s) < w) { dodge = (s > 0 ? -1 : 1) * (w - Math.abs(s) + .7); v = Math.min(v, Math.max(2.6, o.vf)); } }
			tx += cos * dodge; tz -= sin * dodge;
		}
		const diff = wrap(Math.atan2(tx - px, tz - pz) - k.a);
		k.steer = clamp(-diff * 1.9, -1, 1); if (!D && Math.abs(diff) > .7) v = Math.min(v, 3.6);
		k.throttle = clamp((v - k.vf) * .8, -1, 1); if (v < .1) { k.throttle = k.vf > .2 ? -1 : 0; if (k.vf < .3) k.vel.multiplyScalar(.5); } k.hand = false;
		if (Math.abs(k.vf) < .5 && v > 1) k.stuck += dt; else k.stuck = Math.max(0, k.stuck - dt);
		if (k.stuck > 1.6) { k.stuck = 0; if (k.pos.distanceTo(c.camera.position) > 70) place(k); else { a.off = EDGE; k.a += 2.2; k.vel.set(0, 0); } }
	}

	// ------------------------------------------------------------ the body on the bike, instead of the pedestrian's own step
	// false = no longer on it, treat him as a pedestrian again
	function body(n) {
		const k = n.bike; c.ai().feel(n);
		if (n.mob || n.cop || n.waitHelp || n.robber || n.thief) { release(n); return false; }
		if (n.dead || n.down || n.fall > 0 || n.hp < n.bikeHp - 1) { unseat(k, { x: k.vel.x, y: k.vel.y }, k.vel.length()); return false; } // shot, blown or beaten off it
		n.pos.set(k.pos.x, k.pos.y + (k.type === 'kick' ? .17 : .1), k.pos.z); n.yaw = k.a; n.flee = 0; n.hostile = 0;
		const d = n.pos.distanceTo(c.camera.position), vis = k.obj.visible && d < T.see; n.model.visible = vis; n.crouch = n.handsUp = n.cower = n.phone = n.aim = 0;
		c.AS.wantAvatar(n.model, vis && d < c.avDist(), n.avSeed);
		if (!vis) return true;
		c.humanLod(n.model, d); c.poseRider(k, n.model, n.slot);
		return true;
	}

	// ------------------------------------------------------------ all of them, once per step
	function update() {
		if (!slots.length && !T.on) return;
		if (++tick % 20) return;
		const p = here(), P = c.player(), want = Math.round(amount()[1] * (c.isMobile ? .6 : 1)), quiet = c.quiet(); let on = 0;
		for (const k of slots) {
			const d = Math.hypot(k.pos.x - p.x, k.pos.z - p.z), far = d > 125 || d > 60 && !k.obj.visible;
			if (k === P.car) continue;
			if (k.riders?.length) { if (quiet || on >= want && far) stow(k);
				else { on++; if (d > 215) place(k); } }
			else if (!quiet && on < want && far && game.time - (k.freeT ?? -99) > 12) { if (place(k) && seat(k)) on++; else stow(k); }
		}
		if (!quiet && amount()[2] && game.time > nextDash && P.car && !P.car.V.light && P.car.vf > 7 && !P.dead) ambush(P);
		if (!quiet && slots.length < want && !slots.some(k => !k.riders && k !== P.car)) make();
	}
	function make(kind = slots.length % 2 ? 'bicycle' : 'kick') { const k = new c.Car(kind, colour(kind), -400, -400, 0, {}); k.obj.visible = false; k.freeT = -99; k.hand = true; slots.push(k); return k; }
	// bikes for everyone, two by two on the pavement near the places people go to
	function start() {
		T.on = true; T.see = c.isMobile ? 60 : 105;
		const used = [], empty = (x, z) => !c.solidsNear(x, z, 1).some(s => x > s.x0 - .5 && x < s.x1 + .5 && z > s.z0 - .9 && z < s.z1 + .9);
		for (const q of c.poi()) {
			if (used.length >= (c.isMobile ? 5 : 9)) break; if (!q || used.some(u => Math.hypot(u.x - q.x, u.z - q.z) < 45)) continue;
			let best = null, bd = 60; // the nearest free piece of pavement along a street running north to south
			for (const x of TOWN.RX) for (const s of [-1, 1]) for (let t = -4; t <= 4; t++) { const px = x + s * (ROAD + 1.05), pz = q.z + t * 3.1, d = Math.hypot(px - q.x, pz - q.z); if (d < bd && d > 3 && surf(px, pz) === SURF.WALK && !TOWN.RZ.some(z => Math.abs(z - pz) < 13) && pz > TOWN.RZ[0] && pz < 1400 && empty(px, pz) && empty(px, pz + 1)) { bd = d; best = { x: px, z: pz, s }; } }
			if (!best) continue; used.push(q);
			['kick', 'bicycle'].forEach((kind, i) => { const k = new c.Car(kind, kind === 'kick' ? '#16b364' : '#e9ecef', best.x, best.z + i, best.s * Math.PI / 2 + .12, {}); k.pos.y = c.groundY(k.pos.x, k.pos.z); k.hand = true; k.shared = true; k.sync(); });
		}
		T.stands = used;
	}
	// one on the player's own street, D metres ahead
	function ahead(kind, D, side, off) {
		const P = c.player(), p = here(), f = P.car ? P.car.fwd : { x: Math.sin(P.camYaw), y: Math.cos(P.camYaw) }, X = Math.abs(f.x) > Math.abs(f.y), sg = Math.sign(X ? f.x : f.y) || 1;
		const line = onStreet(p.x, p.z), v = X ? line.z : line.x, near = (a, b, t) => Math.max(a - t, 0, t - b);
		let e = null, bd = 60, w = (X ? p.x : p.z) + sg * D; // the block of this street that lies D metres on
		for (const q of EDGES) if (q.h === X && (X ? q.z0 : q.x0) === v) { const d = X ? near(q.x0, q.x1, w) : near(q.z0, q.z1, w); if (d < bd) { bd = d; e = q; } } if (!e) return null;
		w = X ? clamp(w, e.x0 + 13, e.x1 - 13) : clamp(w, e.z0 + 13, e.z1 - 13); // not on a junction
		const k = slots.find(k => k.type === kind && k !== P.car && k.pos.distanceTo(p) > 85) || (slots.length < 26 ? make(kind) : null); if (!k) return null; stow(k);
		put(k, { from: sg > 0 ? e.a : e.b, to: sg > 0 ? e.b : e.a, x: X ? w : v, z: X ? v : w, a: X ? sg * Math.PI / 2 : sg > 0 ? 0 : Math.PI }, side, off);
		if (!seat(k)) { stow(k); return null; } k.ai.at = side * off; return k;
	}
	// nobody has crossed the driver's way for a while: somebody is waiting at the kerb further on
	function ambush(P) {
		const p = P.car.pos, f = P.car.fwd, v = P.car.vf;
		if (L0(p, f) > 4.6 || slots.some(k => k.riders?.length && k.ai && !k.ai.dash && (q => q > 15 && q < 90)((k.pos.x - p.x) * f.x + (k.pos.z - p.z) * f.y) && Math.abs((k.pos.x - p.x) * f.y - (k.pos.z - p.z) * f.x) < 9)) return;
		const k = ahead(rand() < .55 ? 'kick' : 'bicycle', clamp(v * 3.2 + 28, 62, 130), rand() < .5 ? 1 : -1, rand() < .5 ? PAVE : EDGE); if (k) { k.ai.v = 1.5 + rand() * 2.5; k.vf = 0; k.vel.set(0, 0); }
	}
	const L0 = (p, f) => { if (Math.max(f.x, f.y, -f.x, -f.y) < .95) return 99; const s = onStreet(p.x, p.z), X = Math.abs(f.x) > Math.abs(f.y); return s.e.h !== X ? 99 : Math.abs(X ? p.z - s.z : p.x - s.x); }; // how far off the middle of a street; 99 while turning
	// admin: one in front of the player, about to go
	function summon(kind) {
		const P = c.player(), fast = P.car && Math.abs(P.car.vf) > 6, k = ahead(kind, fast ? P.car.vf * 2.6 + 16 : 22, 1, EDGE); if (!k) return false;
		if (fast) { nextDash = 0; k.ai.margin = .35; } else dash(k, P.car); return true;
	}
	return { start, update, drive, body, hit, unseat, release, summon, wild, name, slots, stands: () => T.stands };
}
