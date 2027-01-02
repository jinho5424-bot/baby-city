// Drivers. They keep their distance, stop for people, drive round whatever blocks the lane, make room for sirens,
// flee from gunfire and get out of a car that is about to burn. Police drivers split up: some follow, some cut you off.
import * as SE from './seoulland.js';
import { hasLights } from './land.js';
import { RX, RZ, WALK, nextHop, neighbors, isHighway, isMid, laneFor, straightOn } from './world.js';
const LANE = 2.5, NONE = [];

export function createTraffic(A) {
	const { c, rand, clamp, wrapA } = A, { game, cars, S } = c;
	const sirens = [];
	const rx = i => RX[i], rz = j => RZ[j];
	const same = (a, b) => a[0] === b[0] && a[1] === b[1];

	// a getaway driver picks the street that leads away from everyone chasing; a scared one the street away from the shots
	function awayNode(k, opts) {
		const hs = k.fleeFrom?.().map(h => h.pos) || (k.ai.panic > 0 ? [{ x: k.ai.fx, z: k.ai.fz }] : []), f = k.fwd;
		const score = o => { const x = rx(o[0]), z = rz(o[1]), dx = x - k.pos.x, dz = z - k.pos.z; return Math.min(...hs.map(h => Math.hypot(x - h.x, z - h.z)), 400) + (dx * f.x + dz * f.y) / (Math.hypot(dx, dz) || 1) * 25 + rand() * 20; };
		let best = opts[0], bs = -Infinity; for (const o of opts) { const s = score(o); if (s > bs) { bs = s; best = o; } } return best;
	}
	function scare(p, r) {
		for (const k of cars) if (k.ai?.mode === 'traffic' && k.driver === 'npc' && !k.police && !k.V.ems) {
			const d = Math.hypot(k.pos.x - p.x, k.pos.z - p.z); if (d > r) continue;
			const was = k.ai.panic > 0; k.ai.panic = 5 + rand() * 3; k.ai.fx = p.x; k.ai.fz = p.z;
			if (!was) k.ai.panicIn = .2 + rand() * .5; // it takes a moment to react
		}
	}
	function bail(k) { // the car is done for: everybody out, the driver runs
		const p = c.player(), n = c.npcs.find(n => !n.mob && !n.cop && !n.waitHelp && !n.thief && !n.robber && !n.coopGang && !n.held && !n.bed && (n.dead ? n.deadT > 5 && !n.model.visible : Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z) > 110));
		if (n) { c.placeNPC(n); n.gang = null; n.armed = false; const s = Math.cos(k.a), t = -Math.sin(k.a), o = k.V.W / 2 + .6; n.pos.set(k.pos.x + s * o, 0, k.pos.z + t * o); n.collide(.34); A.rejoin(n); const m = A.mind(n); m.tx = k.pos.x; m.tz = k.pos.z; n.flee = 10; n.model.visible = true; A.say(n, 'swear', true); }
		k.clearOcc(); k.ai = { mode: 'idle', left: game.time }; k.throttle = 0; k.hand = true;
	}
	// is the oncoming lane free for the next stretch? (dx, dz: driving direction)
	function laneFree(k, dx, dz, skip) {
		if (k.ai.way?.one && k.ai.way.lanes < 2) return false; const other = k.ai.way ? k.ai.way.one ? k.ai.at > 0 ? k.ai.at - 3.1 : k.ai.at + 3.1 : -Math.max(1.4, k.ai.way.hw * .5) : -LANE;
		for (const o of cars) {
			if (o === k || o === skip) continue;
			const x = o.pos.x - k.pos.x, z = o.pos.z - k.pos.z, along = x * dx + z * dz, right = -x * dz + z * dx + (k.ai.at ?? LANE);
			if (along > -4 && along < 30 && Math.abs(right - other) < 1.9) return false;
		}
		return true;
	}

	// the turn signal (carctl.js): which way the road bends from a over b to n
	function turnSign(ai, a, b, n, sec) { const d = wrapA(Math.atan2(rx(n[0]) - rx(b[0]), rz(n[1]) - rz(b[1])) - Math.atan2(rx(b[0]) - rx(a[0]), rz(b[1]) - rz(a[1]))); if (Math.abs(d) > .5) { ai.bend = d < 0 ? 1 : -1; ai.bendT = game.time + sec; } else if (sec < 9) ai.bendT = Math.min(ai.bendT || 0, game.time + 1); }

	function drive(k, dt) {
		const ai = k.ai, px = k.pos.x, pz = k.pos.z, p = c.player(), mode = ai.mode, sin = Math.sin(k.a), cos = Math.cos(k.a);
		if (k.parked) { k.throttle = 0; k.brakeIn = 0; k.hand = true; k.steer = 0; if (k.crewless) { ai.mode = 'idle'; k.siren = true; } return; }
		if (mode === 'rescue') { try { c.rescue.drive(k, dt); } catch (e) { console.error('rescue drive', e); k.rescue = null; ai.mode = 'traffic'; } return; }
		let tx, tz, v = ai.cruise ||= 9.8 + rand() * 3.4; // everybody has their own pace
		const chase = mode === 'chase', deliver = mode === 'deliver', flee = mode === 'flee', auto = mode === 'auto', calm = mode === 'traffic' || auto;
		if (chase || deliver) {
			let goal = deliver ? ai.dest.pos : game.trail || A.target(); if (chase && !p.car && !game.masked && c.halls?.nav.inside(p.pos)) goal = p.hallDoor || goal; const dist = Math.hypot(goal.x - px, goal.z - pz), foot = !deliver && !p.car && !game.trail;
			if ((ai.lookT = (ai.lookT || 0) - dt) <= 0) { ai.lookT = .18; ai.clear = dist < 70 && A.sees(px, k.pos.y + 1, pz, goal.x, goal.y + 1, goal.z); }
			if (ai.clear) {
				tx = goal.x; tz = goal.z;
				if (game.trail && chase) v = 14; else if (deliver) v = dist < 11 ? 0 : Math.min(16, (dist - 9) * .8);
				else if (foot) v = clamp((dist - 15) * 1.1, 0, 22); // pull up at a distance and get out
				else { v = Math.max(22, Math.min(game.force?.drive || 26, p.car.vf + 9 + dist * .12)); const lead = Math.min(1.2, dist / 25); tx += p.car.vel.x * lead; tz += p.car.vel.y * lead; } // aim where the car is going to be
			} else {
				// along the streets; every second unit heads for where the player is going, to cut the way off
				let gx = goal.x, gz = goal.z;
				if (chase && p.car && !game.trail) { ai.cut ??= cars.filter(o => o.police && o.ai?.mode === 'chase').length % 2 === 0; if (ai.cut) { gx += p.car.vel.x * 4.5; gz += p.car.vel.y * 4.5; } }
				let N = ai.node || c.nearestNode(px, pz);
				if (Math.hypot(rx(N[0]) - px, rz(N[1]) - pz) < 9) N = nextHop(N, gx, gz);
				ai.node = N; tx = rx(N[0]); tz = rz(N[1]); v = deliver ? 17 : 26;
				if (chase) { // flat out along the street, and off the gas in time for the corner
					const nn = nextHop(N, gx, gz), dn = Math.hypot(tx - px, tz - pz), bend = Math.abs(wrapA(Math.atan2(rx(nn[0]) - tx, rz(nn[1]) - tz) - Math.atan2(tx - px, tz - pz)));
					v = Math.min(game.trail ? 20 : game.force?.drive || 26, bend > .35 ? 14 + Math.max(0, dn - 9) * .55 : 99); if (Math.abs(wrapA(Math.atan2(tx - px, tz - pz) - k.a)) > .5) v = Math.min(v, 13);
				}
			}
			if (chase) {
				k.siren = true; if (game.letGo) v = 0; // the bargain about the hostage: they stay where they are
				for (const o of cars) if (o !== k && o.police && o.ai?.mode === 'chase') { // units don't ram each other
					const dx = o.pos.x - px, dz = o.pos.z - pz, along = dx * sin + dz * cos; if (along > 0 && along < 13 && Math.abs(dx * cos - dz * sin) < 2.2) v = Math.min(v, Math.max(0, o.vf + (along - 7)));
				}
			}
		} else {
			if (flee && !ai.from) { ai.from = c.nearestNode(px, pz); ai.to = awayNode(k, c.neighbors(...ai.from)); }
			if (ai.panicIn > 0) ai.panicIn -= dt; else if (ai.panic > 0) ai.panic -= dt;
			const scared = mode === 'traffic' && ai.panic > 0 && !(ai.panicIn > 0);
			let ax = rx(ai.from[0]), az = rz(ai.from[1]), bx = rx(ai.to[0]), bz = rz(ai.to[1]), len = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / len, dz = (bz - az) / len;
			const way = ai.way = SE.isK(ai.from) && SE.isK(ai.to) ? SE.wayPoints(ai.from, ai.to) : null, pr = way && SE.project(way, px, pz); if (way) { len = way.len || 1; const q = SE.along(way, pr.s); dx = q.dx; dz = q.dz; } // Seoul: along the bends of the street
			if (pr && pr.d > 45 && Math.hypot(ax - px, az - pz) > 45) { ai.from = c.nearestNode(px, pz); const o = c.neighbors(...ai.from); ai.to = o[rand() * o.length | 0] || ai.from; ai.on = null; if (!o.length) { k.throttle = 0; return; } }
			const hw = isHighway(ai.from, ai.to), mid = isMid(ai.to); if (ai.on !== ai.from) { const go = hw && ai.lane && ai.straight; ai.on = ai.from; if (!go) ai.lane = laneFor(ai.from, ai.to, rand); } ai.straight = false; const home = way ? SE.shift(way.e, pr.s, ai.lane ?? 1.5) : ai.lane || LANE; if (hw) v *= way ? 1.6 : 2; else if (way) v *= way.c > 5 ? .62 : way.c > 4 ? .8 : 1.1;
			let along = way ? pr.s : (px - ax) * dx + (pz - az) * dz, remain = len - along; const near = way ? Math.min(8, len * .45) : 8;
			if (scared && !ai.turned && remain > 14 && along > 10) { // the shots come from ahead: turn round
				const fa = (ai.fx - px) * dx + (ai.fz - pz) * dz, fs = Math.abs((ai.fx - px) * dz - (ai.fz - pz) * dx);
				if (fa > 7 && fa < 45 && fs < 14 && laneFree(k, dx, dz)) { ai.turned = true; [ai.from, ai.to] = [ai.to, ai.from]; ai.pass = 0; return drive(k, 0); }
			}
			if (!(ai.panic > 0)) ai.turned = false;
			if (remain < (mid ? 3 : near)) {
				const was = ai.from, pre = ai.pre; ai.pre = null;
				let opts = c.neighbors(...ai.to).filter(o => !same(o, ai.from)); const open = opts.filter(o => !c.rescue.shut(ai.to, o)); if (open.length < opts.length) opts = open; // closed by the police
				let nx = opts.length ? (isHighway(ai.from, ai.to) && rand() < .7 && straightOn(ai.from, ai.to, opts)) || opts[(rand() * opts.length) | 0] : ai.from;
				if (auto && S.waypoint && opts.length) nx = nextHop(ai.to, S.waypoint.x, S.waypoint.z, opts);
				if (way && calm && !(auto && S.waypoint) && opts.length > 1) { const g = opts.filter(o => SE.wayPoints(ai.to, o).c < 7); if (g.length && !g.some(o => same(o, nx))) nx = g[rand() * g.length | 0]; if (rand() < .55) nx = g.concat(opts).reduce((b, o) => SE.wayPoints(ai.to, o).c < SE.wayPoints(ai.to, b).c ? o : b); } // mostly along the bigger streets
				if ((flee || scared) && opts.length) nx = awayNode(k, opts);
				if (pre && calm && !auto && !scared && same(pre.at, ai.to) && opts.some(o => same(o, pre.nx))) nx = pre.nx; // where he has been signalling to
				turnSign(ai, was, ai.to, nx, 3);
				ai.straight = hw && isHighway(ai.to, nx) && !!straightOn(ai.from, ai.to, [nx]); ai.from = ai.to; ai.to = nx; ai.pass = 0; ai.block = 0;
				return drive(k, dt);
			}
			if (remain < 30 && mode === 'traffic' && !way && !hw && !scared && !ai.pre) { const o = c.neighbors(...ai.to).filter(o => !same(o, ai.from)); if (o.length) { ai.pre = { at: ai.to, nx: o[rand() * o.length | 0] }; turnSign(ai, ai.from, ai.to, ai.pre.nx, 20); } } // he knows in time where to turn, and signals
			const bar = calm && !(auto && remain < 0) ? c.rescue.bar(ai.from, ai.to, along) : null; let shutV = 99;
			if (bar != null) { // the street is closed ahead: turn round
				const g = bar - along - k.V.L / 2; shutV = Math.max(0, (g - 1) * .9);
				if (g < 9 && along > 9 && laneFree(k, dx, dz)) { [ai.from, ai.to] = [ai.to, ai.from]; ai.pass = 0; ai.block = 0; ai.around = 4; return drive(k, 0); }
			}
			if (ai.around > 0) ai.around -= dt;
			ai.at = way ? pr.side : -(px - ax) * dz + (pz - az) * dx; // how far right of the centre line we are
			let lane = home; ai.queue = false;
			if (auto) v = (ai.speed || 16) * (hw ? 1.7 : 1); else if (flee) v = 24; else if (scared) v = 18;
			v = Math.min(v, shutV, ai.around > 0 ? 5 : 99); if (shutV < 2) ai.queue = true;
			if (!mid && hw) v = Math.min(v, 8 + Math.max(0, remain - 18) * .22);
			if (remain < 18 && !mid) v = Math.min(v, auto ? 9 : flee || scared ? 12 : 7);
			// traffic light
			const bar1 = way && SE.nextBar(way, along + k.V.L / 2 - 1.2); if (bar1) { const l = c.signalGreen(bar1[1]), r = bar1[0] - along - k.V.L / 2; if (l !== 'g' && !flee && !scared && r < (l === 'y' ? 6 : 16)) { v = Math.min(v, Math.max(0, r * 1.2)); ai.queue = true; } }
			const light = way || !hasLights(ai.to) ? 'g' : c.signalGreen(Math.abs(dx) > (way ? Math.abs(dz) : .5) ? 'x' : 'z'), wide = way ? 3 : az >= 2010 && (hw || neighbors(...ai.to).some(n => isHighway(ai.to, n))) ? 4 : 0;
			if (!mid && light !== 'g' && !flee && !scared && remain > WALK + 3.6 + wide && remain < WALK + 3.6 + wide + (light === 'y' ? 6 : 14)) { v = Math.max(0, (remain - (WALK + 4 + wide)) * 1.2); ai.queue = true; }
			if (calm) {
				// a siren close by: pull over to the right and let it through
				for (const o of sirens) if (o !== k) { const ox = o.pos.x - px, oz = o.pos.z - pz, a = ox * dx + oz * dz, s = Math.abs(ox * dz - oz * dx); if (s < 7 && a < 14 && a > -42 && Math.abs(o.vf) > 5 && remain > 16) { lane = 3.7; v = Math.min(v, 3); ai.queue = true; ai.pass = 0; } }
				// a madman at full speed (the player's 미친운전): hug the kerb, and don't pull out in front of it
				const W = p.car?.ap?.mode === 'wild' && p.car !== k && Math.abs(p.car.vf) > 9 ? p.car : null;
				if (W) {
					const f = W.fwd, sp = W.vf, wx = px - W.pos.x, wz = pz - W.pos.z, para = Math.abs(f.x * dx + f.y * dz), ahead = wx * f.x + wz * f.y;
					if (para > .85) { if (ahead > -8 && ahead < sp * 3.5 + 15 && Math.abs(wx * f.y - wz * f.x) < 9) { lane = 3.2; if (!(ai.pass > 0)) ai.block = 0; } }
					else if (para < .4 && remain > WALK + 1.5 && remain < 40) {
						const jx = bx - W.pos.x, jz = bz - W.pos.z, ja = jx * f.x + jz * f.y;
						if (ja > -6 && ja < sp * 3.5 + 15 && Math.abs(jx * f.y - jz * f.x) < 8) { v = Math.min(v, Math.max(0, (remain - (WALK + 3)) * 1.2)); ai.queue = true; }
					}
				}
				if (ai.yieldT > 0) { ai.yieldT -= dt; if (remain > 16 && !(ai.pass > 0)) { lane = Math.max(lane, 3.3); v *= .8; } } // somebody behind flashed his high beam: move over (carfeat.js)
				// whatever is in front
				let lead = null, gap = 1e9;
				for (const list of [cars, c.ghosts?.() || NONE, c.buses?.() || NONE]) for (const o of list) { // real cars, and the flow of cars further off (flow.js)
					if (o === k) continue;
					const ox = o.pos.x - px, oz = o.pos.z - pz; if (ox > 26 || ox < -26 || oz > 26 || oz < -26) continue;
					const a = ox * sin + oz * cos; if (a < .5) continue;
					if (remain < 24 && a < 15 && Math.abs(o.vf) > 1 && Math.abs(Math.cos(o.a - k.a)) < .85) { // paths cross at the junction: the one further away lets the other through
						const T = .9, cx = ox + (o.vel.x - k.vel.x) * T, cz = oz + (o.vel.y - k.vel.y) * T, C = ai.to, od = Math.hypot(o.pos.x - rx(C[0]), o.pos.z - rz(C[1])), kd = Math.hypot(px - rx(C[0]), pz - rz(C[1]));
						if (cx * cx + cz * cz < 25 && (kd > od + .5 || !o.ai)) v = Math.min(v, 1.5);
					}
					if (Math.abs(ox * cos - oz * sin) > (k.V.W + o.V.W) / 2 + .35) continue;
					const g = a - (k.V.L + o.V.L) / 2; if (g < gap) { gap = g; lead = o; }
				}
				ai.pass = Math.max(0, (ai.pass || 0) - dt);
				if (lead) {
					const lv = Math.max(0, lead.vel.x * sin + lead.vel.y * cos), still = lv < .6, waiting = lead.ai && lead.ai.queue && lead.driver === 'npc';
					if (ai.pass > 0) v = Math.min(v, Math.max(3.2, lv + (gap - 1)));
					else {
						v = Math.min(v, Math.max(0, lv + (gap - (still && !waiting ? 5 : 2.4)) * .9));
						if (waiting) { ai.queue = true; ai.block = 0; }
						else if (still && gap < 8) { // broken down, crashed, or just parked in the lane
							ai.block = (ai.block || 0) + dt;
							if (ai.block > 1.3 && remain > 20 && laneFree(k, dx, dz, lead)) { ai.pass = 5; ai.block = 0; }
							else if (ai.block > 2.5) honk(k, lead);
						}
					}
				} else ai.block = 0;
				if (ai.pass > 0) {
					lane = way ? way.one ? home > 0 ? home - 3.1 : home + 3.1 : -way.hw * .5 : hw ? (home > 4 ? 2.7 : 6.3) : -2.3; v = Math.min(v, hw ? 14 : 7);
					if (remain < 13 || ai.pass < 3.6 && !cars.some(o => { if (o === k) return false; const ox = o.pos.x - px, oz = o.pos.z - pz, a = ox * dx + oz * dz; return a > -5.5 && a < 9 && Math.abs(-ox * dz + oz * dx + ai.at - LANE) < 1.8; })) ai.pass = 0; // past it: back into our lane
				}
				// people on the road
				const hit = (hx, hz, me) => { const ox = hx - px, oz = hz - pz, a = ox * sin + oz * cos - k.V.L / 2; if (a < -.5 || a > 11 || Math.abs(ox * cos - oz * sin) > k.V.W / 2 + .75) return; const w = Math.max(0, (a - 1.8) * 1.1); if (scared && a > 2) return; if (w < v) v = w; if (me && a < 5) honk(k); };
				if (!p.car && !game.ride) hit(p.pos.x, p.pos.z, true);
				A.near(px + sin * 7, pz + cos * 7, 9, n => hit(n.pos.x, n.pos.z));
			}
			const look = Math.min(len, along + (ai.pass > 0 ? 6.5 : 9));
			if (way) { const q = SE.along(way, look), l = lane + 0; tx = q.x - q.dz * l; tz = q.z + q.dx * l; if (Math.abs(wrapA(Math.atan2(q.dx, q.dz) - Math.atan2(dx, dz))) > .3) v = Math.min(v, 9); } else
			{ tx = ax + dx * look - dz * lane; tz = az + dz * look + dx * lane; }
			if (mode === 'traffic' && !k.modeCar && !k.police && !k.V.ems && k.health < 32 && Math.abs(k.vf) < 5 && k.occ.length && !k.V.bike) { bail(k); return; }
			if (scared && Math.abs(wrapA(Math.atan2(tx - px, tz - pz) - k.a)) > 1.2) v = Math.min(v, 5); // tight turn
		}
		const diff = wrapA(Math.atan2(tx - px, tz - pz) - k.a);
		k.steer = clamp(-diff * 2.2, -1, 1);
			if (calm && Math.abs(diff) > .4) v = Math.min(v, auto ? 9 : 6.5); // no racing round corners
	k.throttle = clamp((v - k.vf) * .35, -1, 1);
		if (v < .3 && k.vf < .6 && calm) k.throttle = k.vf > .05 ? -.3 : 0; // stand still at the lights, don't creep or roll back
		k.hand = false;
		const rough = chase || deliver || flee;
		if (rough && Math.abs(diff) > 2 && k.vf < 4 && v > 1) { k.throttle = -1; k.steer = -k.steer; }
		if (Math.abs(k.vf) < .4 && v > 2) k.stuck += dt; else k.stuck = Math.max(0, k.stuck - dt);
		if (k.stuck > (rough ? 2.5 : 5)) {
			if (rough) { k.stuck = 0; k.vel.set(-sin * 5, -cos * 5); k.a += .6; ai.node = null; }
			else if (k.pos.distanceTo(c.camera.position) > 60) c.spawnTraffic(k);
			else { k.stuck = 3; k.vel.set(-sin * 2.5, -cos * 2.5); ai.pass = 0; } // back up a little and try again
		}
	}
	function honk(k, at) {
		if (game.time < (k.honkT || 0)) return; k.honkT = game.time + 2.5 + rand() * 4;
		const d = k.pos.distanceTo(c.camera.position); if (d > 45) return;
		c.horn(clamp(1 - d / 45, .1, 1));
		if ((at === c.player().car && at || !at) && rand() < .6) A.say(k, 'driver');
	}
	function frame() {
		sirens.length = 0; for (const k of cars) {
			if (k.siren && !k.parked && Math.abs(k.vf) > 5) sirens.push(k);
			if (k.ai?.left && k.ai.mode === 'idle' && !k.wrecked && game.time - k.ai.left > 25 && k !== c.player().car && k.pos.distanceTo(c.camera.position) > 110) { k.driver = 'npc'; if (c.spawnTraffic(k, true)) { k.clearOcc(); k.addOccupants(); } } // the abandoned car is cleared away
			// drivers feel it when somebody hits their car
			const h = k.hpSeen ?? k.health; k.hpSeen = k.health;
			if (h - k.health > 2 && k.driver === 'npc' && k.ai && k.occ.length && !k.wrecked) { if (rand() < .6) A.say(k, 'swear'); }
		}
	}
	return { drive, scare, frame };
}
