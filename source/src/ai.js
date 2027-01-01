// Everyday brains: what people notice, how they decide, how they get around. Fighters are in squad.js, drivers in traffic.js.
// Full thinking happens only near the camera; people further away run the same walk in bigger, rarer steps.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { solidsNear, raySolids, groundY, streetsAt, ROAD, nearestLine, walkable, surf, SURF } from './world.js';
import { settle } from './swim.js';
import { createSquad } from './squad.js';
import { createTraffic } from './traffic.js';

const V3 = THREE.Vector3, rand = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

const KERB = ROAD + .55; // where people stop to wait for the lights

export function createAI(c) {
	const { game, npcs, cars, camera } = c;
	const target = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };

	// ---------------------------------------------------------------- who is where: one grid per few frames, shared by everybody
	const CELL = 12, cells = new Map(), key = (x, z) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
	let gridT = 0;
	function regrid() {
		for (const l of cells.values()) l.length = 0;
		for (const n of npcs) { if (n.dead) continue; const k = key(n.pos.x, n.pos.z); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(n); }
	}
	function near(x, z, r, fn) {
		const x0 = Math.floor((x - r) / CELL), x1 = Math.floor((x + r) / CELL), z0 = Math.floor((z - r) / CELL), z1 = Math.floor((z + r) / CELL), r2 = r * r;
		for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) {
			const l = cells.get(i * 4096 + j);
			if (l) for (const n of l) { const dx = n.pos.x - x, dz = n.pos.z - z; if (dx * dx + dz * dz < r2 && !n.dead) fn(n, dx, dz); }
		}
	}

	// ---------------------------------------------------------------- senses
	const _o = new V3(), _d = new V3();
	function sees(ax, ay, az, bx, by, bz) { // is the straight line free of walls?
		_o.set(ax, ay, az); _d.set(bx - ax, by - ay, bz - az);
		if (SE.under.h && !SE.below(ax, az, ay) !== !SE.below(bx, bz, by)) return false; // through the street into the subway
		const d = _d.length(); if (d < .5) return true;
		return raySolids(_o, _d.multiplyScalar(1 / d), d) >= d - .5;
	}
	const eyeAt = (x, z, n) => { const t = target(); return (t && Math.hypot(t.x - x, t.z - z) < 4 ? t.y : n.pos.y) + 1; };
	const mind = n => n.mind ||= { t: rand() * .5, act: 'walk', actT: 0, off: (rand() - .5) * .5, brave: rand(), tx: 0, tz: 0 };
	const setAct = (n, act, sec) => { const m = mind(n); m.act = act; m.actT = sec; };
	const isGang = n => !!(n.gang || n.coopGang || n.robber);
	function relax(n) { n.crouch = 0; n.handsUp = 0; n.cower = 0; n.phone = 0; n.aim = 0; n.talk = 0; n.yield = 0; n.mad = n.glad = n.lean = 0; }
	function reset(n) { relax(n); n.ko = n.tied = n.sus = 0; if (n.captive?.move) n.captive = n.held = null; n.mind = null; n.squad = null; n.hw = null; n.hpSeen = undefined; }

	// ---------------------------------------------------------------- voices (sound.js plays them): never a choir
	let talk = 0;
	function say(n, kind, force) {
		if (!c.voice.fn || game.time < (n.sayT || 0) && !force) return;
		if (talk >= 2 && !force) return;
		const p = c.player(); if (!p || (n.pos.x - p.pos.x) ** 2 + (n.pos.z - p.pos.z) ** 2 > 1600) return;
		n.sayT = game.time + 2.5 + rand() * 2.5; talk++; if (kind === 'swear' && n.mind && !n.gest && !(n.aim > 0) && !n.gun?.visible && calm(n) && rand() < .3) n.gest = { id: 'fuck', at: game.time + .1 }; if (n.gest && game.time - n.gest.at > 5) n.gest = null;
		try { const w = c.voice.fn(n, kind); if (n.model) n.model.userData.talkT = performance.now() / 1000 + (typeof w === 'string' && w ? .5 + w.length * .11 : 1.3); /* a driver is heard, not seen */ return w; } catch (e) { console.warn('voice', e); }
	}
	const groan = (n, last) => say(n, last ? 'death' : 'hurt', true); // somebody dying slowly: moans, then the last breath
	// anything that cost health since the last look: bullets, fists, cars, blasts
	function feel(n) {
		const lost = (n.hpSeen ?? n.hp) - n.hp; n.hpSeen = n.hp;
		if (lost <= .5 || lost > 5000) return;
		if (n.dead) { say(n, n.wound?.fatal && n.wound.zone !== 'head' ? 'hurt' : 'death', true); n.groanT = game.time + .9; return; }
		say(n, lost > 45 || rand() < .25 ? 'hurt' : 'hit', true);
		if (rand() < .7) n.curse = game.time + 1 + rand(); // and once more when the first shock is over
		n.hitT = game.time;
		if (n.cop?.ems) return; // crews at an accident: hurting them counts as hurting anybody
		if (n.cop) c.addWanted(0, 'shoot-police');
		const m = mind(n), t = target(); m.tx = t.x; m.tz = t.z;
		if (!n.armed || n.armHurt) { relax(n); m.act = 'walk'; n.flee = Math.max(n.flee, 8); }
	}

	// wanted criminals, soldiers, guards, islanders (mobs.js): they think for themselves, but they feel and curse like anybody
	function feelMob(n) { feel(n); if (n.curse && game.time > n.curse) { n.curse = 0; if (!n.dead) say(n, 'swear'); } }

	// ---------------------------------------------------------------- noises: everybody in earshot decides for himself
	// kind: 'gun' | 'blast' | 'horn' | 'crash'
	let lastNoise = { t: -9, x: 0, z: 0, r: 0 };
	function noise(p, r = 30, kind = 'gun') {
		if (kind !== 'horn' && game.time - lastNoise.t < .35 && lastNoise.r >= r && Math.hypot(p.x - lastNoise.x, p.z - lastNoise.z) < 6) return; // the same burst of fire
		if (kind !== 'horn') lastNoise = { t: game.time, x: p.x, z: p.z, r, gun: kind !== 'crash' };
		near(p.x, p.z, r, (n, dx, dz) => {
			if (n.mob || n.cop || n.down || n.waitHelp) return;
			const d = Math.hypot(dx, dz), m = mind(n);
			if (kind === 'horn') { // a car behind you: step aside, don't panic
				if (d < 9 && !isGang(n)) { n.dir = (n.horiz ? dx : dz) >= 0 ? 1 : -1; m.hurry = game.time + 3; if (rand() < .2) say(n, 'driver'); }
				return;
			}
			m.tx = p.x; m.tz = p.z;
			if (isGang(n)) { if (n.armed && !n.armHurt && d < 26) n.hostile = Math.max(n.hostile || 0, 20); return; }
			if (n.thief) return;
			if (n.armed && !n.armHurt && d < 16 && kind === 'gun') { n.hostile = Math.max(n.hostile || 0, 14); return; } // too close to run
			if (n.flee > 2 || m.act === 'cower') { n.flee = Math.max(n.flee, m.act === 'cower' ? 0 : 5); return; }
			m.react = { t: .12 + rand() * .45, kind, d };
		});
	}
	function react(n, m, r) {
		if (kindFar(r) && m.brave > .45) { setAct(n, 'watch', 4 + rand() * 5); m.film = m.brave > .7; return; } // far enough to stare, some hold up a phone
		if (r.d < 7 && m.brave < .3) { setAct(n, 'cower', 5 + rand() * 4); say(n, 'surrender'); return; }
		runAway(n, m);
	}
	const kindFar = r => r.d > (r.kind === 'blast' ? 45 : 27);
	function runAway(n, m, sec = 7 + rand() * 5) {
		m.act = 'walk'; relax(n); n.flee = Math.max(n.flee, sec); m.ran = true;
		const away = Math.sign(n.horiz ? n.pos.x - m.tx : n.pos.z - m.tz); if (away) n.dir = away;
		if (rand() < .4) say(n, 'scream');
	}

	// ---------------------------------------------------------------- walking anywhere (off the pavement lines)
	function stand(n) { SE.level.y = n.pos.y; n.pos.y = groundY(n.pos.x, n.pos.z); n.swim = settle(n.pos) === 1; }
	// nobody reaches full speed, or stops, within one frame, and turning costs speed
	function pace(n, sp, dt, yaw) {
		if (game.time - (n.spT ?? -9) > .45) n.sp = 0; n.spT = game.time;
		n.sp += clamp(sp - n.sp, -7 * dt, (sp > 2.5 ? 8 : 3.2) * dt);
		return yaw === undefined ? n.sp : n.sp * Math.max(.15, Math.cos(wrapA(yaw - n.yaw)));
	}
	const twist = (n, yaw, dt, k) => { const max = (n.run ? 7 : 4.2) * dt; n.yaw += clamp(wrapA(yaw - n.yaw) * Math.min(1, dt * k), -max, max); };
	function step(n, x, z, sp, dt, face) {
		if (n.swim) sp = Math.min(sp, 1.5);
		const dx = x - n.pos.x, dz = z - n.pos.z, d = Math.hypot(dx, dz);
		const yaw = face ?? Math.atan2(dx, dz);
		if (d > .05 || face !== undefined) twist(n, yaw, dt, 9);
		if (d > .05) { sp = pace(n, sp, dt, face === undefined ? yaw : undefined); const s = Math.min(sp * dt, d); n.pos.x += dx / d * s; n.pos.z += dz / d * s; n.k = 1; n.walkT += dt * sp * 3.4; } else n.k = 0;
		n.collide(.34); stand(n);
		return d;
	}
	// towards a point that may be behind something: straight if free, round small things, along the streets if a block is in the way
	function go(n, x, z, sp, dt, face) {
		const m = n.nav ||= { t: 0 }, d = Math.hypot(x - n.pos.x, z - n.pos.z);
		if (Math.hypot(x - (m.gx ?? 1e9), z - (m.gz ?? 1e9)) > 3) { m.gx = x; m.gz = z; m.t = 0; }
		if ((m.t -= dt) <= 0) {
			m.t = .5 + rand() * .25;
			m.clear = d < 1.5 || d < 70 && sees(n.pos.x, n.pos.y + 1, n.pos.z, x, eyeAt(x, z, n), z);
			if (Math.hypot(n.pos.x - (m.lx ?? 1e9), n.pos.z - (m.lz ?? 1e9)) < sp * .15 && d > .6) {
				m.stuck = (m.stuck || 0) + 1; if (m.stuck % 3 === 1) m.way = rand() < .5 ? -1 : 1;
				m.side = m.way * (1.1 + rand() * .7); m.sideT = .4 + rand() * .3 + m.stuck * .1;
				if (m.stuck > 5) { m.node = null; m.stuck = 0; }
			} else if (!(m.sideT > 0)) m.stuck = 0;
			m.lx = n.pos.x; m.lz = n.pos.z;
		}
		if (SE.under.h && SE.inSeoul(n.pos.x, n.pos.z)) { // one is down in the subway, the other up in the street: to the nearest exit, and through it
			const A = SE.below(n.pos.x, n.pos.z, n.pos.y), B = SE.below(x, z, eyeAt(x, z, n) - 1); if (!A !== !B) { const o = c.stations?.doorway(A ? x : n.pos.x, A ? z : n.pos.z); if (o) { const from = A ? o.foot : o.street, to = A ? o.street : o.foot; if (Math.hypot(from.x - n.pos.x, from.z - n.pos.z) < 2) { n.pos.set(to.x + rand() - .5, to.y + .1, to.z + rand() - .5); SE.level.y = to.y + .1; n.hw = null; m.node = null; m.clear = false; return d; } if (A) { const w = c.halls.nav.step(A, n, from.x, from.z, from.y); if (w) step(n, w.x, w.z, sp, dt); else step(n, from.x, from.z, sp, dt); return d; } x = from.x; z = from.z; m.clear = Math.hypot(x - n.pos.x, z - n.pos.z) < 14; } }
		}
		if (m.sideT > 0) { m.sideT -= dt; const a = Math.atan2(x - n.pos.x, z - n.pos.z) + m.side; step(n, n.pos.x + Math.sin(a) * 3, n.pos.z + Math.cos(a) * 3, sp, dt, face); return d; }
		if (m.clear) { m.node = null; step(n, x, z, sp, dt, face); return d; }
		const V = c.halls?.nav; if (V && SE.inSeoul(n.pos.x, n.pos.z)) { // into, through and out of the big buildings
			const U = SE.below(n.pos.x, n.pos.z, n.pos.y), A = U || SE.hallAt(n.pos.x, n.pos.z, 5), B = U || SE.hallAt(x, z), A1 = A && !A.open ? A : null, B1 = B && !B.open ? B : null;
			if (A1 && A1 === B1) { const w = V.step(A1, n, x, z, eyeAt(x, z, n) - 1); if (w) { step(n, w.x, w.z, sp, dt); return d; } } else if (A1 && V.inside(n.pos)) { const o = V.door(A1, x, z), w = o && V.step(A1, n, o.x, o.z, o.y); if (w) { step(n, w.x, w.z, sp, dt); return d; } }
			else if (B1) { const o = V.door(B1, n.pos.x, n.pos.z), e = o && Math.hypot(o.x - n.pos.x, o.z - n.pos.z); if (o && e < 45) { step(n, o.x, o.z, sp, dt); return d; } }
		}
		if (!m.node) m.node = c.nearestNode(n.pos.x, n.pos.z);
		let N = c.nodeXZ(...m.node);
		if (Math.hypot(N.x - n.pos.x, N.y - n.pos.z) < 4) {
			const w = o => { const q = c.nodeXZ(...o); return Math.hypot(q.x - x, q.y - z); };
			m.node = c.neighbors(...m.node).reduce((b, o) => w(o) < w(b) ? o : b); N = c.nodeXZ(...m.node);
		}
		step(n, N.x, N.y, sp, dt); return d;
	}
	// back onto the pavement network after moving freely
	function rejoin(n) {
		if (SE.inSeoul(n.pos.x, n.pos.z)) { n.sw = null; return 0; }
		let best = 1e9; const { LX: LINES_X, LZ: LINES_Z } = streetsAt(n.pos.x, n.pos.z);
		for (const l of LINES_X) { const d = Math.abs(n.pos.x - l); if (d < best) { best = d; n.horiz = false; n.line = l; } }
		for (const l of LINES_Z) { const d = Math.abs(n.pos.z - l); if (d < best) { best = d; n.horiz = true; n.line = l; } }
		return best;
	}
	// may a pedestrian step onto this road now? cars on an x-road travel along z and the other way round
	const mayCross = n => c.signalGreen(n.horiz ? 'z' : 'x') === 'r' && c.signalGreen(n.horiz ? 'z' : 'x', 5) === 'r'; // and still will be in the time it takes to get across

	// Seoul: along the pavement of whatever street it is, in its own direction. n.sw: { e: street, w: its points, s: side, t: metres along it, d: which way }
	const strollable = e => SE.E.c[e] > 1 && SE.E.c[e] < 7 && !(SE.E.f[e] & SE.F.TUNNEL);
	function onto(n) { let b = null, bd = 1e9; SE.level.y = n.pos.y; for (const e of SE.edgesNear(n.pos.x, n.pos.z, 60)) { if (!strollable(e)) continue; const w = SE.rightWay(e), q = SE.project(w, n.pos.x, n.pos.z); if (q.d < bd) { bd = q.d; b = { e, w, s: q.side < 0 ? -1 : 1, t: q.s, d: rand() < .5 ? 1 : -1 }; } } return b; }
	// somebody shopping: from one place in the building to the next, with a look at things in between
	function walkHall(n, m, dt) {
		const h = n.hall.h, V = c.halls?.nav, fleeing = n.flee > 0; if (!V || !SE.room(n.pos.x, n.pos.z, 8, n.pos.y)) { n.hall = null; return; } let sp = n.speed * (n.legHits ? .45 : 1) * 1.15; n.run = 0;
		if (fleeing) { n.flee -= dt; sp = n.legHits ? 1.2 : 4.4; n.run = n.legHits ? 0 : 1; if (n.flee <= 0) calmDown(n, m); m.look = 0; }
		if (m.look > 0) { m.look -= dt; n.k = 0; twist(n, m.lookYaw, dt, 5); return; }
		const w = V.stroll(h, n, fleeing ? { x: m.tx, z: m.tz, y: n.pos.y } : null); if (!w) { n.k = 0; if (!fleeing) { m.look = 2 + rand() * 7; m.lookYaw = n.yaw + (rand() < .5 ? 1.57 : -1.57); } return; }
		const bx = n.pos.x, bz = n.pos.z; step(n, w.x + m.off, w.z + m.off, sp, dt); if (Math.hypot(n.pos.x - bx, n.pos.z - bz) < sp * dt * .25) { if ((m.jam = (m.jam || 0) + dt) > 1.6) { m.jam = 0; n.hw.at = -1; n.hw.goal = undefined; } } else m.jam = 0;
	}
	function walkSeoul(n, m, dt) {
		if (n.hall) return walkHall(n, m, dt);
		if (n.sw?.wait) { if (!(n.flee > 0)) { n.k = n.run = 0; twist(n, n.sw.yaw, dt, 3); return; } n.sw = null; } // waiting for the bus
		let k = n.sw; if (!k || !k.w) { k = n.sw = onto(n); if (!k) { n.k = 0; return; } }
		const fleeing = n.flee > 0; let sp = n.speed * (n.legHits ? .45 : 1) * (game.time < (m.hurry || 0) ? 2.4 : 1);
		const q = SE.along(k.w, k.t), qx = q.x, qz = q.z, dx = q.dx * k.d, dz = q.dz * k.d;
		if (fleeing) { n.flee -= dt; sp = n.legHits ? 1.2 : 4.6; n.run = n.legHits ? 0 : 1; if (n.thief) { const t = target(); m.tx = t.x; m.tz = t.z; } const ahead = (m.tx - n.pos.x) * dx + (m.tz - n.pos.z) * dz, off = Math.abs((m.tx - n.pos.x) * dz - (m.tz - n.pos.z) * dx); if (ahead > 0 && ahead < 28 && off < 14 && game.time > (m.turnT || 0)) { k.d *= -1; m.turnT = game.time + 2; } if (n.flee <= 0) calmDown(n, m); } else n.run = 0;
		const o = SE.walkOff(k.e) + clamp(m.off + (k.d > 0 ? .25 : -.25), -.6, .6), tx = qx - q.dz * k.s * o, tz = qz + q.dx * k.s * o, gap = Math.hypot(tx - n.pos.x, tz - n.pos.z);
		if (gap > 14) { n.sw = null; if (gap > 60) return; }
		if (gap < 3.2) k.t += k.d * sp * dt * (gap > 1.8 ? .5 : 1.15);
		const end = Math.min(k.w.len * .4, 4); if (k.d > 0 ? k.t > k.w.len - end : k.t < end) { // the corner: on into one of the streets here
			const K = k.d > 0 ? SE.E.b[k.e] : SE.E.a[k.e], L = []; for (let i = SE.N.first[K]; i < SE.N.first[K + 1]; i++) { const e = SE.N.list[i]; if (e !== k.e && strollable(e)) L.push(e); }
			if (!L.length) { k.d *= -1; k.s *= -1; k.t = k.d > 0 ? end : k.w.len - end; } else {
				let e = L[rand() * L.length | 0]; if (fleeing) { let bs = -1e9; for (const c0 of L) { const o2 = SE.E.a[c0] === K ? SE.E.b[c0] : SE.E.a[c0], d = Math.hypot(SE.N.x[o2] - m.tx, SE.N.z[o2] - m.tz); if (d > bs) { bs = d; e = c0; } } }
				const w = SE.rightWay(e), d = SE.E.a[e] === K ? 1 : -1, t = d > 0 ? Math.min(w.len * .4, 4) : w.len - Math.min(w.len * .4, 4), a = SE.along(w, t), f = SE.walkOff(e), P1 = Math.hypot(a.x - a.dz * f - n.pos.x, a.z + a.dx * f - n.pos.z), P2 = Math.hypot(a.x + a.dz * f - n.pos.x, a.z - a.dx * f - n.pos.z); n.sw = { e, w, d, t, s: SE.E.f[e] & SE.F.DUAL || (P1 < P2) === (rand() < .85) ? 1 : -1 }; }
			return;
		}
		n.dir = k.d; n.horiz = Math.abs(dx) > Math.abs(dz); n.line = n.horiz ? n.pos.z : n.pos.x; // for whoever still asks about lines
		let gx = tx + dx * 1.2, gz = tz + dz * 1.2; const p = c.player();
		if (!p.car && !fleeing) { const ax = (p.pos.x - n.pos.x) * dx + (p.pos.z - n.pos.z) * dz, s2 = -(p.pos.x - n.pos.x) * dz + (p.pos.z - n.pos.z) * dx; if (ax > -.3 && ax < 2.2 && Math.abs(s2) < .8 && Math.abs(p.pos.y - n.pos.y) < 1.5) { const r = s2 >= 0 ? -.9 : .9; gx += -dz * r; gz += dx * r; } }
		const bx = n.pos.x, bz = n.pos.z; step(n, gx, gz, sp, dt); if (Math.hypot(n.pos.x - bx, n.pos.z - bz) < sp * dt * .25) { if ((m.jam = (m.jam || 0) + dt) > 1.5) { m.jam = 0; k.d *= -1; } } else m.jam = 0;
	}
	function walk(n, m, dt) {
		if (SE.inSeoul(n.pos.x, n.pos.z)) return walkSeoul(n, m, dt);
		const fleeing = n.flee > 0, side = n.horiz ? n.pos.z : n.pos.x;
		const { RX, RZ, LX: LINES_X, LZ: LINES_Z } = streetsAt(n.pos.x, n.pos.z);
		const lane = n.line + (n.robber || n.thief ? 0 : m.off + (n.dir > 0 ? .25 : -.25));
		if (Math.abs(side - n.line) > 2.5) { // off the network: walk back to it first
			if (Math.abs(side - n.line) > 12 || !m.back) { rejoin(n); m.back = true; }
			const sp = fleeing ? 4.4 : 1.2; n.run = fleeing ? 1 : 0;
			go(n, n.horiz ? n.pos.x + n.dir * .5 : n.line, n.horiz ? n.line : n.pos.z + n.dir * .5, sp, dt); return;
		}
		m.back = false;
		let sp = n.speed * (n.legHits ? .45 : 1) * (game.time < (m.hurry || 0) ? 2.4 : 1);
		if (fleeing) {
			n.flee -= dt; sp = n.legHits ? 1.2 : 4.6; n.run = n.legHits ? 0 : 1;
			if (n.thief) { const t = target(); m.tx = t.x; m.tz = t.z; }
			// running into the danger instead of away from it? turn round
			const ahead = ((n.horiz ? m.tx - n.pos.x : m.tz - n.pos.z)) * n.dir, off = Math.abs(n.horiz ? m.tz - n.pos.z : m.tx - n.pos.x);
			if (ahead > 0 && ahead < 28 && off < 9 && game.time > (m.turnT || 0)) { n.dir *= -1; m.turnT = game.time + 2; }
			if (n.flee <= 0) calmDown(n, m);
		} else n.run = 0;
		sp = pace(n, sp, dt, n.horiz ? (n.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (n.dir > 0 ? 0 : Math.PI));
		const prev = n.horiz ? n.pos.x : n.pos.z;
		let cur = prev + n.dir * sp * dt;
		if (!fleeing && c.rescue.scenes.length) { // the police line: have a look, then turn back
			const s = c.rescue.taped(n, prev, cur);
			if (s) { n.dir *= -1; n.k = 0; if (m.lookedAt !== s && rand() < .6) { m.lookedAt = s; m.tx = s.x; m.tz = s.z; m.film = rand() < .3; setAct(n, 'watch', 8 + rand() * 14); } return; }
		}
		// kerb: wait for the lights (not when running for your life)
		if (!fleeing) {
			const roads = n.horiz ? RX : RZ, R = roads[nearestLine(roads, cur)];
			const a = Math.abs(prev - R), b = Math.abs(cur - R);
			if (b < KERB && surf(n.horiz ? R : n.line, n.horiz ? n.line : R) === SURF.ROAD) {
				if (a >= KERB && !mayCross(n) && (m.wait = (m.wait || 0) + dt) < 30) { n.k = 0; turn(n, dt); return; }
				m.wait = 0; cur = prev + n.dir * Math.max(sp, 1.35) * dt; // on the road nobody dawdles
			}
		}
		// crossings of two pavements: maybe turn. Someone running picks the way that leads furthest from the danger
		const cross = n.horiz ? LINES_X : LINES_Z;
		for (const l of cross) if ((prev - l) * (cur - l) <= 0 && prev !== l && (n.horiz ? walkable(l, n.line + 6) || walkable(l, n.line - 6) : walkable(n.line + 6, l) || walkable(n.line - 6, l))) {
			if (fleeing) {
				const far = (dx, dz) => Math.hypot(l0x + dx - m.tx, l0z + dz - m.tz) + rand() * 5;
				const l0x = n.horiz ? l : n.line, l0z = n.horiz ? n.line : l;
				const on = n.horiz ? far(n.dir * 15, 0) : far(0, n.dir * 15), A = n.horiz ? far(0, 15) : far(15, 0), B = n.horiz ? far(0, -15) : far(-15, 0);
				if (Math.max(A, B) <= on) break;
				n.dir = A > B ? 1 : -1;
			} else { if (rand() >= .35) break; n.dir = rand() > .5 ? 1 : -1; }
			n.horiz = !n.horiz; n.line = l;
			if (n.horiz) n.pos.z += clamp(l - n.pos.z, -.3, .3); else n.pos.x += clamp(l - n.pos.x, -.3, .3);
			turn(n, dt); n.k = 1; return;
		}
		// step round the player and keep to one side, so people pass each other instead of walking through
		let want = lane;
		const p = c.player();
		if (!p.car && !fleeing) {
			const ax = ((n.horiz ? p.pos.x : p.pos.z) - prev) * n.dir, s2 = (n.horiz ? p.pos.z : p.pos.x) - side;
			if (ax > -.3 && ax < 2.2 && Math.abs(s2) < .8 && Math.abs(p.pos.y - n.pos.y) < 1.5) want = side - (s2 >= 0 ? 1 : -1) * .9;
		}
		const ds = clamp(want - side, -sp * dt * .8, sp * dt * .8);
		if (n.horiz) { n.pos.x = cur; n.pos.z += ds; }
		else { n.pos.z = cur; n.pos.x += ds; }
		if (!walkable(n.horiz ? cur + n.dir * 1.5 : n.line, n.horiz ? n.line : cur + n.dir * 1.5)) n.dir = -n.dir; // the pavement ends here
		n.pos.y = groundY(n.pos.x, n.pos.z);
		turn(n, dt); n.k = 1; n.walkT += dt * sp * 3.6;
	}
	function turn(n, dt) {
		const yaw = n.horiz ? (n.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (n.dir > 0 ? 0 : Math.PI);
		twist(n, yaw, dt, 8);
	}
	const face = (n, x, z, dt) => { n.yaw += wrapA(Math.atan2(x - n.pos.x, z - n.pos.z) - n.yaw) * Math.min(1, dt * 7); };
	function calmDown(n, m) {
		n.flee = 0; n.run = 0;
		if (m.ran && rand() < .35 && !n.legHits) { setAct(n, 'call', 5 + rand() * 4); say(n, 'call'); }
		m.ran = false;
	}

	// ---------------------------------------------------------------- calm people look around a few times a second
	const wounded = [];
	function think(n, m) {
		const p = c.player(), t = target(), dx = t.x - n.pos.x, dz = t.z - n.pos.z, d = Math.hypot(dx, dz);
		if (!p.dead && !p.car && d < 13 && !game.inside && Math.abs(p.pos.y - n.pos.y) < 2.4 && c.gunOut() && p.aim > .5 && n.flee <= 0) {
			const off = Math.abs(wrapA(Math.atan2(-dx, -dz) - (c.firstPerson() ? p.camYaw : p.yaw)));
			if (off < .16 && sees(n.pos.x, n.pos.y + 1.4, n.pos.z, t.x, t.y + 1.4, t.z)) { // a gun pointed right at you
				if (m.act !== 'hands') { say(n, 'surrender'); m.up = 0; m.told = false; }
				m.tx = t.x; m.tz = t.z; m.gunT = game.time; setAct(n, 'hands', n.yield ? 4 + rand() * 2 : 1.6 + rand()); return; // on the knees nobody dares to get up at once
			}
		}
		if (m.act !== 'walk' || n.flee > 0 || n.waitHelp) return;
		// somebody is lying there: go and help, once it is quiet
		if (game.time - lastNoise.t > 6 && m.brave > .35) for (const w of wounded) {
			if (w === n || !(w.down || w.dead) || (w.aid || 0) >= 2 || w.mob || w.cop || w.medic || w.bed) continue;
			if (Math.hypot(w.pos.x - n.pos.x, w.pos.z - n.pos.z) < 13) { w.aid = (w.aid || 0) + 1; m.help = w; setAct(n, 'aid', 16); return; }
		}
	}
	// ---------------------------------------------------------------- weather and company
	const rainNow = () => game.inside ? 0 : c.rain?.() || 0;
	const hasBrolly = n => ((n.avSeed ?? n.id ?? 7) * 7919 % 100) < 58; // more than half the town carries an umbrella
	// rain: the umbrellas go up; without one, some hurry and some wait under the eaves on the building side of the pavement
	function weather(n, m) {
		const r = rainNow(), calm = m.act === 'walk' || m.act === 'chat' || m.act === 'shelter' || m.act === 'grab' && n.brolly;
		n.brolly = r > .12 && hasBrolly(n) && calm && !n.flee && !n.cop && !n.armed ? 1 : 0;
		if (r <= .12 || n.brolly || !calm || n.flee > 0) return;
		if (m.act === 'walk' && !(m.dry > game.time)) {
			m.dry = game.time + 20 + rand() * 25;
			if (rand() < .4 && !SE.inSeoul(n.pos.x, n.pos.z)) { const { RX, RZ } = streetsAt(n.pos.x, n.pos.z), roads = n.horiz ? RZ : RX, R = roads[nearestLine(roads, n.line)], s = Math.sign(n.line - R) || 1, tx = n.horiz ? n.pos.x : n.line + s * 1.9, tz = n.horiz ? n.line + s * 1.9 : n.pos.z;
				if (walkable(tx, tz)) { m.sx = tx; m.sz = tz; m.fx = n.horiz ? n.pos.x : R; m.fz = n.horiz ? R : n.pos.z; setAct(n, 'shelter', 40 + rand() * 50); return; } }
			m.hurry = game.time + 18; // no umbrella: walk fast
		}
	}
	// two or three people who stop to talk: the one who saw the other stays, the other comes over
	function chat(n, m) {
		if (rainNow() > .12 || m.act !== 'walk' || n.flee > 0 || n.cop || n.armed || isGang(n) || n.bike || n.held || n.bed || n.waitHelp || n.thief || game.time < (m.chatT || 0)) return;
		const cp = camera.position; if ((n.pos.x - cp.x) ** 2 + (n.pos.z - cp.z) ** 2 > 3600 || rand() > .03) return;
		m.chatT = game.time + 40 + rand() * 60;
		const mates = [];
		for (const o of c.npcs) { if (o === n || o.dead || o.down || o.cop || o.armed || o.flee > 0 || isGang(o) || o.bike || o.mob || o.held || o.bed || o.waitHelp || o.thief || o.fly || o.model.parent !== n.model.parent) continue; const q = o.mind; if (q && q.act !== 'walk') continue;
			if (Math.hypot(o.pos.x - n.pos.x, o.pos.z - n.pos.z) < 12) { mates.push(o); if (mates.length >= (rand() < .4 ? 2 : 1)) break; } }
		if (!mates.length) return;
		const T = 14 + rand() * 18, ring = mates.length + 1;
		setAct(n, 'chat', T); m.with = mates; m.host = n; m.seat = 0;
		mates.forEach((o, i) => { const q = mind(o); setAct(o, 'chat', T + 1); q.host = n; q.with = [n, ...mates.filter(x => x !== o)]; q.seat = i + 1; q.ring = ring; q.chatT = game.time + 60; });
		m.ring = ring; n.horizChat = n.yaw;
	}
	function act(n, m, dt) {
		m.actT -= dt;
		const done = m.actT <= 0;
		n.k = 0; n.run = 0;
		if (m.act === 'hands') { // hands up; whoever has the gun on him for longer goes down on his knees, but for the bravest
			if (game.time - (m.gunT || 0) < .5) m.up = (m.up || 0) + dt; if (!m.told && m.up > (c.firstPerson() ? 2.4 : 1)) { m.told = true; c.threatened?.(n); }
			if (m.up > 2.2 && m.brave < .8) n.yield = 1; n.handsUp = n.yield ? 0 : 1; if (!n.yield) face(n, m.tx, m.tz, dt); if (done) { relax(n); runAway(n, m); } return; }
		if (m.act === 'cower') {
			n.cower = 1; const t = target();
			if (done) { if (Math.hypot(t.x - n.pos.x, t.z - n.pos.z) < 9 && game.time - lastNoise.t < 5) m.actT = 1.5; else { relax(n); runAway(n, m); } }
			return;
		}
		if (m.act === 'watch') {
			n.phone = m.film ? .5 : 0; face(n, m.tx, m.tz, dt);
			const t = target(); if (Math.hypot(t.x - n.pos.x, t.z - n.pos.z) < 16 && game.time - lastNoise.t < 4) { runAway(n, m); return; }
			if (done) { relax(n); m.act = 'walk'; }
			return;
		}
		if (m.act === 'call') { n.phone = 1; if (done) { relax(n); m.act = 'walk'; } return; }
		if (m.act === 'shelter') { // under the eaves, looking out at the rain
			if (Math.hypot(m.sx - n.pos.x, m.sz - n.pos.z) > .35) { go(n, m.sx, m.sz, 1.5, dt); n.run = 0; } else face(n, m.fx, m.fz, dt);
			if (rainNow() < .08 && m.actT > 4) m.actT = 2 + rand() * 4; // it stopped: off again soon
			n.phone = m.actT % 30 < 6 ? .9 : 0; if (done) { relax(n); m.act = 'walk'; } return;
		}
		if (m.act === 'chat') { // standing round in a small circle, taking turns to talk
			const h = m.host, gone = !h || h.dead || h.down || h.flee > 0 || mind(h).act !== 'chat' || rainNow() > .12;
			if (gone || done) { relax(n); m.act = 'walk'; m.with = null; m.host = null; return; }
			if (h !== n) { // walk over and take a place round the one who stopped
				const a = (h.horizChat ?? h.yaw) + (m.seat / m.ring) * Math.PI * 2, r = m.ring > 2 ? .85 : .95, tx = h.pos.x + Math.sin(a) * r, tz = h.pos.z + Math.cos(a) * r;
				if (Math.hypot(tx - n.pos.x, tz - n.pos.z) > .25) { step(n, tx, tz, 1.3, dt); n.talk = 0; return; }
			}
			const others = (m.with || []).filter(o => o && !o.dead); let cx = 0, cz = 0; for (const o of others) { cx += o.pos.x; cz += o.pos.z; }
			if (others.length) face(n, cx / others.length, cz / others.length, dt);
			const turn = Math.floor((game.time + (h.avSeed || 0) * .37) / 3.5) % (m.ring || 2); n.talk = turn === (m.seat || 0) ? 1 : 0; n.phone = 0;
			return;
		}
		if (m.act === 'grab') { // free money (cashmob.js says what each of them does)
			if (done || !m.rush || !m.rush(n, m, dt, A)) { m.rush = null; relax(n); n.run = 0; m.act = 'walk'; } return;
		}
		if (m.act === 'aid') {
			const w = m.help, gone = !w || !(w.down || w.dead) || done;
			if (gone || game.time - lastNoise.t < 1) { if (w) w.aid = Math.max(0, (w.aid || 1) - 1); m.help = null; relax(n); m.act = 'walk'; return; }
			const d = Math.hypot(w.pos.x - n.pos.x, w.pos.z - n.pos.z);
			if (d > 1.3) { go(n, w.pos.x, w.pos.z, 2.6, dt); n.run = 1; m.actT = Math.min(m.actT, 12); m.kneel = 0; return; }
			face(n, w.pos.x, w.pos.z, dt); m.kneel = (m.kneel || 0) + dt;
			if (w.dead) { n.phone = 1; if (m.kneel > 7) m.actT = 0; }
			else { n.crouch = 1; if (m.kneel > 6 && !w.held) { w.down = false; w.legHits = w.ko ? w.legHits : 1; w.hp = Math.max(w.hp, 45); w.hpSeen = w.hp; w.fall = 0; w.deadT = 0; w.model.rotation.x = 0; } } // back on their feet, limping (not when the ambulance is on its way: rescue.js)
			return;
		}
		m.act = 'walk';
	}

	// ---------------------------------------------------------------- one person, called from updateNPC (alive, standing)
	function live(n, dt) {
		if (n.captive) { c.captive(n, dt); return; } // somebody's hostage (stickup.js)
		const m = mind(n);
		if (n.curse && game.time > n.curse) { n.curse = 0; if (n.hp > 0) say(n, 'swear'); }
		if (m.dodge) { // jumping out of a car's way
			m.dodge.t -= dt; n.run = 1; relax(n); step(n, n.pos.x + m.dodge.x * 3, n.pos.z + m.dodge.z * 3, 5.2, dt);
			if (m.dodge.t <= 0) { m.dodge = null; n.run = 0; }
			return;
		}
		if (n.cop) { if (n.cop.ems) c.rescue.crew(n, dt); else squad.cop(n, dt); return; }
		if (n.hostile > 0 && n.armed) {
			if (isGang(n) ? squad.fight(n, dt) : c.civFight(n, dt)) return;
			relax(n); n.squad = null; rejoin(n);
		}
		if (n.squad) squad.drop(n); // called off
		if (m.react) { if ((m.react.t -= dt) <= 0) { const r = m.react; m.react = null; if (!n.waitHelp) react(n, m, r); } }
		if ((m.t -= dt) <= 0) { const far = (n.pos.x - camera.position.x) ** 2 + (n.pos.z - camera.position.z) ** 2 > 1600; m.t = far ? 1.2 : .22 + rand() * .1; if (!isGang(n)) think(n, m); }
		if (n.flee > 0 && m.act !== 'walk' && m.act !== 'cower') { relax(n); m.act = 'walk'; }
		if (n.waitHelp) { n.k = 0; n.run = 0; const t = target(); if (Math.hypot(t.x - n.pos.x, t.z - n.pos.z) < 14) face(n, t.x, t.z, dt); return; }
		if (!isGang(n)) { weather(n, m); if (m.t > .2) chat(n, m); }
		if (m.act !== 'walk') act(n, m, dt); else walk(n, m, dt);
	}
	// how many frames this person may skip: everything within sight runs every frame, the unseen crowd in turns
	const stride = (n, dc) => n.cop || n.hostile > 0 || n.mind?.dodge || dc < 40 || n.model.visible ? 1 : dc < 110 ? 4 : 8;

	// ---------------------------------------------------------------- once per frame, before everybody moves
	function frame(dt) {
		if ((gridT -= dt) <= 0) { gridT = .12; regrid(); wounded.length = 0; for (const n of npcs) if ((n.down || n.dead && n.deadT < 60) && !n.mob) wounded.push(n); }
		talk = Math.max(0, talk - dt * 1.4);
		traffic.frame(dt);
		squad.frame(dt);
		// a fast car: whoever stands in its path and sees it coming jumps aside
		for (const k of cars) {
			const v = Math.hypot(k.vel.x, k.vel.y); if (v < 6 || k.wrecked) continue;
			if (k !== c.player().car && k.ai?.mode === 'traffic' && !(k.ai.panic > 0)) continue; // ordinary drivers brake for people
			if (Math.abs(k.pos.x - camera.position.x) > 90 || Math.abs(k.pos.z - camera.position.z) > 90) continue;
			const ux = k.vel.x / v, uz = k.vel.y / v, reach = Math.min(26, v * .95), w = k.V.W / 2 + .75;
			near(k.pos.x + ux * reach * .5, k.pos.z + uz * reach * .5, reach * .5 + 2, n => {
				if (n.mob || n.bike || n.down || n.fall > 0 || n.legHits) return;
				const dx = n.pos.x - k.pos.x, dz = n.pos.z - k.pos.z, along = dx * ux + dz * uz, side = dx * -uz + dz * ux;
				if (along < 1 || along > reach || Math.abs(side) > w) return;
				const m = mind(n); if (m.dodge || game.time < (m.dodgeT || 0)) return;
				m.dodgeT = game.time + 1.6;
				if (rand() > (v > 26 ? .4 : .75)) return; // froze
				const s = side >= 0 ? 1 : -1; m.dodge = { x: -uz * s, z: ux * s, t: .5 }; m.tx = k.pos.x; m.tz = k.pos.z;
				if (rand() < .6) say(n, 'swear'); if (k === c.player().car) c.provoked?.(n, 1.4, 'car');
			});
		}
	}

	// free money: whoever is calm goes for it. rush(n, m, dt, A) moves him, until it says false
	function grab(n, rush, sec) { const m = mind(n); if (!rush) return false; relax(n); m.rush = rush; setAct(n, 'grab', sec); return true; }
	const calm = (n, unseen) => !n.dead && !n.down && !(n.fall > 0) && !n.mob && !n.bike && !n.fly && !n.held && !n.bed && !n.waitHelp && !(n.flee > 0) && !(n.hostile > 0) && (unseen || n.model.visible);
	// shown the finger: turns round, swears, and may show it back
	function insulted(n, back) {
		if (n.mob) { say(n, 'swear', true); return; } // soldiers and the like stay at their post
		const m = mind(n), t = target(); m.tx = t.x; m.tz = t.z;
		if (isGang(n)) { if (n.armed && !n.armHurt && back) n.hostile = Math.max(n.hostile || 0, 14); }
		else if (!n.cop) { relax(n); m.film = false; setAct(n, 'watch', 2.6); }
		say(n, 'swear', true); if (back && !n.aim) n.gest = { id: 'fuck', at: game.time + .25 };
		if (!isGang(n)) c.provoked?.(n, 2, 'finger'); // talk.js: he can be calmed down
	}
	const A = { c, grab, calm, insulted, near, sees, say, setAct, go, step, face, relax, reset, rejoin, target, mind, noise, feel, feelMob, live, stride, frame, isGang, clamp, wrapA, rand, solidsNear, groan, lastNoise: () => lastNoise };
	const squad = A.squad = createSquad(A), traffic = A.traffic = createTraffic(A);
	return A;
}
