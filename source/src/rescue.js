// 119 and the police at an accident. report() opens a scene; an ambulance, a fire engine and a patrol car drive there with their sirens on,
// the medics treat and carry off the injured, the firefighters put the fire out, the officers close the street and look for evidence.
// Crews are people in the npcs list with n.cop = { ems: true, role, car }, so nothing that is meant for citizens touches them; each works
// through a script (a generator that goes on a little every frame). Everything here runs on this player's machine only.
import * as THREE from 'three';
import * as K from './rescuekit.js';
import * as TRUCKS from './realtrucks.js';
import * as HS from './shapes.js';
import * as HB from './hitbox.js';
import { nodesNear, edgesNear } from './land.js';
import { RX, RZ, EDGES, NODES, neighbors, nextHop, onStreet, groundY, solidsNear } from './world.js';

const V3 = THREE.Vector3, same = (a, b) => a[0] === b[0] && a[1] === b[1];
const TYPE = { medic: 'ambulance', fire: 'firetruck', police: 'police' };
export const HOW_OFTEN = { off: ['안 나옴', 0], normal: ['보통 (5분쯤에 한 번)', 1], many: ['자주 (1~2분에 한 번)', .3] };

export function createRescue(c) {
	const { game, cars, npcs, scene, camera, S, MO, AS, rand, clamp, wrapA } = c;
	const MAX = c.isMobile ? 1 : 2, scenes = [], leaving = new Set(), stray = new Set(), spare = { medic: [], fire: [], police: [] };
	const A = () => c.ai(), P = () => c.player(), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), seenBy = p => flat(p, camera.position);
	const fwd = new V3(), _a = new V3(), _b = new V3(), _d = new V3();
	let pollT = 0, nextT = 200 + rand() * 120, crashT = -99;
	const inView = (p, far = 150) => { const x = p.x - camera.position.x, z = p.z - camera.position.z, d = Math.hypot(x, z); return d < 14 || d < far && (x * fwd.x + z * fwd.z) / d > .3; };
	const want = () => !(S.accidents === 'off');

	// ================================================================ scenes
	// a line across the street: { a, b: ends of the street, h: runs along x?, dir: away from the scene, at: where on that axis, fix: the other axis }
	const line = (a, b, h, dir, at) => ({ a, b, h, dir, at, fix: h ? RZ[a[1]] : RX[a[0]], used: 0, back: 0 });
	const co = (p, h) => h ? p.x : p.z, onLine = (l, w, out = 0) => l.h ? [l.at + l.dir * out, l.fix + w] : [l.fix + w, l.at + l.dir * out];
	function linesFor(st) {
		const e = st.e, h = !!e.h, s = co(st, h), A0 = co({ x: RX[e.a[0]], z: RZ[e.a[1]] }, h), B0 = co({ x: RX[e.b[0]], z: RZ[e.b[1]] }, h), N = Math.abs(s - A0) < 16 ? e.a : Math.abs(s - B0) < 16 ? e.b : null;
		if (!N) { const d = Math.sign(B0 - A0); return [line(e.a, e.b, h, -d, s - d * 8), line(e.a, e.b, h, d, s + d * 8)]; }
		return neighbors(...N).map(o => { const h2 = o[1] === N[1], n = h2 ? RX[N[0]] : RZ[N[1]], dir = Math.sign((h2 ? RX[o[0]] : RZ[o[1]]) - n), off = h2 === h ? (s - n) * dir : 0; return line(N, o, h2, dir, n + dir * Math.max(10.5, off + 8)); }); // at a crossing: every street into it
	}
	function report(kind, pos, o = {}) {
		const p = P(); if (!p || !game.started || game.inside || c.inSpace(pos.x) || c.offshore(pos.x, pos.z) > 0) return null;
		const old = scenes.find(s => !s.over && Math.hypot(s.x - pos.x, s.z - pos.z) < 26); if (old) { old.kinds.add(kind); if (o.fire) old.fires.push(o.fire); return old; }
		if (scenes.length >= MAX || flat(pos, p.pos) > 260) return null;
		const st = onStreet(pos.x, pos.z), w = Math.hypot(st.x - pos.x, st.z - pos.z); if (w > 40) return null;
		const s = { kinds: new Set([kind]), x: pos.x, z: pos.z, st, road: w < 9.5, lines: linesFor(st), t: 0, call: o.delay ?? 6 + rand() * 6, units: [], fires: o.fire ? [o.fire] : [], victims: [], things: [], spots: [], tape: null, taped: false, closed: false, quiet: 0, wrecks: [] };
		scenes.push(s); TRUCKS.preload('ambulance').catch(() => { }); if (kind !== 'hurt') TRUCKS.preload('firetruck').catch(() => { });
		return s;
	}
	const spot = (s, p) => { if (s.spots.length < 5 && !s.spots.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < 1.4)) s.spots.push([p.x, p.z]); };
	const body = v => { const q = MO.restsAt(v); return q ? { x: q[0], z: q[2] } : v.pos; };
	const lies = v => (v.dead || v.down) && !v.bed && npcs.includes(v);
	const pending = s => s.victims.filter(v => lies(v));
	const lit = s => s.fires.filter(f => f.lit());
	const wreckFire = k => ({ car: k, pos: k.pos, lit: () => cars.includes(k) && (k.wrecked ? k.burn > 0 : k.fireT > 0), hold: () => { if (k.wrecked) k.burn = Math.max(k.burn, 9); }, put: dt => { if (k.wrecked) k.burn = Math.min(k.burn, 9) - dt * .2; else if ((k.fireT = Math.min(k.fireT, 7) - dt) <= 0) { k.fireT = 0; k.health = Math.max(k.health, 36); } } });

	// who lies there, what burns: looked up twice a second
	function poll() {
		const p = P().pos;
		for (const n of npcs) {
			if (!(n.dead || n.down) || n.ko && !n.dead) { n.lieT = 0; continue; } // only asleep (sneak.js)
			if (n.mob || n.held || n.bed || n.bike || n.cop?.ems || n.passBy > game.time || !n.model.visible && !n.lieT) continue;
			if ((n.lieT = (n.lieT || 0) + .5) < 3 || flat(n.pos, p) > 130) continue;
			const b = body(n), s = report('hurt', b); if (!s || s.victims.length >= 4) continue;
			n.held = s; s.victims.push(n); if (n.dead) s.kinds.add('dead'); spot(s, b);
		}
		for (const k of cars) if ((k.wrecked && k.burn > 1 || k.fireT > 0) && !k.scene && flat(k.pos, p) < 200) { const s = report('fire', k.pos); if (s) { k.scene = s; s.wrecks.push(k); s.fires.push(wreckFire(k)); spot(s, k.pos); } }
	}
	// a hard crash in the traffic (Car.crash)
	function crashed(k, v) {
		if (v < 12 || k.health > 45 || k.ai?.mode !== 'traffic' || k.police || k.V.ems || k.V.bike || k.scene || k.wrecked || game.time - crashT < 45 || !want()) return;
		const s = report('crash', k.pos); if (!s) return; crashT = game.time; stopHere(k, s); if (rand() < .6) driverHurt(k, s);
	}
	function stopHere(k, s) { k.scene = s; s.wrecks.push(k); k.ai = { mode: 'idle' }; k.throttle = 0; k.hand = true; spot(s, k.pos); }
	function driverHurt(k, s) {
		const p = P().pos, n = npcs.find(n => !n.mob && !n.cop && !n.waitHelp && !n.thief && !n.robber && !n.coopGang && !n.gang && !n.bike && !n.held && !n.bed && !n.fly && (n.dead ? n.deadT > 8 && !n.model.visible : flat(n.pos, p) > 110 && !n.down)); if (!n) return;
		c.placeNPC(n); const a = Math.sin(k.a), b = Math.cos(k.a), o = k.V.W / 2 + .9; MO.reset(n);
		n.pos.set(k.pos.x + b * o, 0, k.pos.z - a * o); n.collide(.34); n.pos.y = groundY(n.pos.x, n.pos.z); n.yaw = k.a + rand(); n.gang = null; n.armed = false; n.hp = 30; n.hpSeen = 30; n.down = true; n.near = true; n.model.visible = true; k.clearOcc();
		MO.bodyHit(n, null, new V3(b, 0, -a), 2.5); n.held = s; s.victims.push(n); spot(s, n.pos);
	}

	// ================================================================ the way there
	// where a street that is closed begins, in metres from `from`; null when it is open or the car is already past that point
	function bar(from, to, along = 0) {
		for (const s of scenes) if (s.closed) for (const l of s.lines) {
			if (!(same(l.a, from) && same(l.b, to) || same(l.b, from) && same(l.a, to))) continue;
			const f = l.h ? RX[from[0]] : RZ[from[1]], dir = Math.sign((l.h ? RX[to[0]] : RZ[to[1]]) - f); if (dir !== -l.dir) continue;
			const m = Math.max(2, Math.abs(l.at - f) - 2.5 - l.back); if (along < m + 1) return m;
		}
		return null;
	}
	const shut = (a, b) => scenes.length > 0 && bar(a, b) != null;
	// a citizen about to walk through the police line
	function taped(n, prev, cur) {
		for (const s of scenes) if (s.taped) for (const l of s.lines) if (l.h === !!n.horiz && !l.cut && (prev - l.at) * (cur - l.at) <= 0 && Math.sign(cur - prev) === -l.dir && Math.abs((n.horiz ? n.pos.z : n.pos.x) - l.fix) < 9) return s;
		return null;
	}
	function hop(N, R) {
		if (R.goal) return nextHop(N, R.goal.x, R.goal.z);
		const s = R.s, e = s.st.e, cross = s.lines.length !== 2 || !same(s.lines[0].a, s.lines[1].a) || !same(s.lines[0].b, s.lines[1].b);
		if (cross) return same(N, s.lines[0].a) ? s.lines[0].b : nextHop(N, RX[s.lines[0].a[0]], RZ[s.lines[0].a[1]]);
		if (same(N, e.a)) return e.b; if (same(N, e.b)) return e.a;
		const d = q => Math.hypot(RX[q[0]] - RX[N[0]], RZ[q[1]] - RZ[N[1]]), q = d(e.a) < d(e.b) ? e.a : e.b; return nextHop(N, RX[q[0]], RZ[q[1]]);
	}
	function send(s, role) {
		const type = TYPE[role], V = c.MD.VEHICLES[type], at = { x: s.x, z: s.z }, cand = [];
		for (const max of [210, 420]) if (!cand.length) for (const N of nodesNear(at.x, at.z, max)) { const q = { x: RX[N[0]], z: RZ[N[1]] }, d = flat(q, at); if (d > 80 && d < max && seenBy(q) > 65 && !inView(q)) cand.push([d + rand() * 40, N]); }
		cand.sort((a, b) => a[0] - b[0]);
		for (const [, N] of cand.slice(0, 12)) {
			const R = { s, role, t: 0, st: 'way', line: null, crew: [], home: N }, to = hop(N, R), x0 = RX[N[0]], z0 = RZ[N[1]], dx = Math.sign(RX[to[0]] - x0), dz = Math.sign(RZ[to[1]] - z0), x = x0 + dx * 10 - dz * 2, z = z0 + dz * 10 + dx * 2;
			if (s.lines.some(l => same(l.a, N) && same(l.b, to) || same(l.b, N) && same(l.a, to)) || cars.some(k => Math.hypot(k.pos.x - x, k.pos.z - z) < 11)) continue;
			const k = new c.Car(type, V.color, x, z, Math.atan2(dx, dz), { ai: { mode: 'rescue', from: N, to }, driver: 'npc' });
			k.pos.y = groundY(x, z); k.rescue = R; k.siren = true; k.hush = false; k.vel.set(dx * 11, dz * 11); s.units.push(k); return k;
		}
		return null;
	}
	// one unit on the road (called by traffic.js)
	function drive(k, dt) {
		const R = k.rescue, ai = k.ai; if (!R) { ai.mode = 'traffic'; return; }
		const px = k.pos.x, pz = k.pos.z, ax = RX[ai.from[0]], az = RZ[ai.from[1]], bx = RX[ai.to[0]], bz = RZ[ai.to[1]], len = Math.hypot(bx - ax, bz - az) || 1, dx = (bx - ax) / len, dz = (bz - az) / len, along = (px - ax) * dx + (pz - az) * dz, remain = len - along, sin = Math.sin(k.a), cos = Math.cos(k.a);
		R.t += dt; k.hand = false;
		if (R.st === 'back') { // out of the closed street the way they came: in reverse to the crossing
			const v = R.behind = Math.max(0, along - 1), busy = cars.some(o => { if (o === k) return false; const x = o.pos.x - px, z = o.pos.z - pz, a = -(x * dx + z * dz); return a > 0 && a < (k.V.L + o.V.L) / 2 + 3 && Math.abs(-x * dz + z * dx) < (k.V.W + o.V.W) / 2 + .2; });
			const goal = busy ? 0 : -Math.min(5.5, .8 + v * .7), side = -(px - ax) * dz + (pz - az) * dx, diff = wrapA(Math.atan2(dx, dz) - k.a);
			k.steer = clamp(diff * 2 - (side - clamp(R.lane, -2, 2)) * .25, -.6, .6); k.throttle = clamp((goal - k.vf) * .5, -1, 1);
			if (v < 1.5 || R.t > 25) { const opts = neighbors(...ai.from).filter(o => !same(o, ai.to) && !shut(ai.from, o)), a = opts.length ? opts.reduce((m, o) => R.goal && nextHop(ai.from, R.goal.x, R.goal.z, opts) === o ? o : m, opts[(rand() * opts.length) | 0]) : ai.to; ai.to = a; R.st = 'home'; R.t = 0; if (!R.goal) release(k); }
			return;
		}
		if (remain < 8 && !R.line) { ai.from = ai.to; ai.to = hop(ai.from, R); if (R.goal && Math.hypot(R.goal.x - px, R.goal.z - pz) < 45) release(k); else drive(k, 0); return; }
		const h = Math.abs(dx) > .5, dir = h ? Math.sign(dx) : Math.sign(dz); let v = R.goal ? 15 : 17, lane = R.goal ? 1.8 : 1.3, left = 1e9;
		if (!R.line && !R.goal) {
			const l = R.s.lines.find(l => (same(l.a, ai.from) && same(l.b, ai.to) || same(l.b, ai.from) && same(l.a, ai.to)) && l.dir === -dir);
			if (l) { const i = l.used++; R.line = l; R.lane = R.s.road && i % 2 ? -2 : 2; R.stop = k.V.L / 2 + 1 + (R.s.road ? i >> 1 : i) * 10; }
		}
		if (R.line) {
			left = (co(k.pos, h) - R.line.at) * R.line.dir - R.stop; v = Math.min(v, Math.sqrt(Math.max(0, left) * 7)); if (left < 26) lane = R.lane;
			if (left < .3 || left < 2.5 && Math.abs(k.vf) < .25) { arrive(k); return; }
		}
		if (remain < 20 && !R.line) v = Math.min(v, 9.5);
		// round whatever stands in the way: the lane with more room
		const room = w => {
			let g = 40, lv = 0; for (const o of cars) {
				if (o === k) continue; const x = o.pos.x - px, z = o.pos.z - pz, a = x * dx + z * dz; if (a < 1 || a > 44) continue;
				if (Math.abs(-x * dz + z * dx + side - w) > (k.V.W + o.V.W) / 2 + .3) continue; const q = a - (k.V.L + (Math.abs(Math.cos(o.a - k.a)) > .6 ? o.V.L : o.V.W + 1)) / 2; if (q < g) { g = q; lv = o.vel.x * dx + o.vel.y * dz; }
			}
			return [g + Math.min(0, lv) * 1.2, lv];
		}, side = -(px - ax) * dz + (pz - az) * dx;
		let [g, lv] = room(R.dodge ?? lane);
		if ((R.dodgeT = (R.dodgeT || 0) - dt) <= 0) {
			R.dodgeT = .5; const own = room(lane); if (own[0] > 14 || lv > 6) { R.dodge = null; [g, lv] = own; }
			else { let best = lane, bg = own; for (const w of [-lane, lane > 0 ? 3.1 : -3.1, lane > 0 ? -3.1 : 3.1]) { const q = room(w); if (q[0] > bg[0] + 5) { bg = q; best = w; } } R.dodge = best === lane ? null : best; [g, lv] = bg; }
		}
		if (g < 26) v = Math.min(v, Math.max(0, Math.max(0, lv) + (g - 1.6) * .8));
		if (R.dodge != null) { lane = R.dodge; v = Math.min(v, 8); }
		const p = P(), stopFor = (x, z) => { const ox = x - px, oz = z - pz, a = ox * sin + oz * cos - k.V.L / 2; if (a > -.5 && a < 12 && Math.abs(ox * cos - oz * sin) < k.V.W / 2 + .8) v = Math.min(v, Math.max(0, (a - 1.8) * 1.1)); };
		if (!p.car && !game.ride) stopFor(p.pos.x, p.pos.z); A().near(px + sin * 8, pz + cos * 8, 10, n => stopFor(n.pos.x, n.pos.z));
		const look = Math.min(len, along + Math.max(6.5, k.V.wb * 1.9)), tx = ax + dx * look - dz * lane, tz = az + dz * look + dx * lane, diff = wrapA(Math.atan2(tx - px, tz - pz) - k.a);
		k.steer = clamp(-diff * 2.2, -1, 1); if (Math.abs(diff) > .35) v = Math.min(v, 6.5);
		k.throttle = clamp((v - k.vf) * .4, -1, 1); if (v < .3 && k.vf < .5) k.throttle = k.vf > .05 ? -.3 : 0;
		if (Math.abs(k.vf) < .4 && v > 1.5) k.stuck += dt; else k.stuck = Math.max(0, k.stuck - dt);
		if (k.stuck > 3) { k.stuck = 0; k.vel.set(-sin * 3, -cos * 3); R.dodge = null; }
		if (R.t > (R.goal ? 70 : 45) && !inView(k.pos)) { if (R.goal) release(k); else warp(k); } // held up somewhere out of sight
	}
	function warp(k) {
		const R = k.rescue, s = R.s, l = R.line || s.lines.reduce((a, b) => b.used < a.used ? b : a); if (!R.line) { const i = l.used++; R.lane = s.road && i % 2 ? -2 : 2; R.stop = k.V.L / 2 + 1 + (s.road ? i >> 1 : i) * 10; }
		const [x, z] = l.h ? [l.at + l.dir * R.stop, l.fix - l.dir * R.lane] : [l.fix + l.dir * R.lane, l.at + l.dir * R.stop];
		if (inView({ x, z }) || cars.some(o => o !== k && Math.hypot(o.pos.x - x, o.pos.z - z) < 5)) { if (!R.line) l.used--; R.t -= 6; return; }
		R.line = l; k.pos.set(x, groundY(x, z), z); k.a = l.h ? -l.dir * Math.PI / 2 : l.dir > 0 ? Math.PI : 0; const n = co({ x: RX[l.a[0]], z: RZ[l.a[1]] }, l.h), m = co({ x: RX[l.b[0]], z: RZ[l.b[1]] }, l.h);
		[k.ai.from, k.ai.to] = (n - m) * l.dir > 0 ? [l.a, l.b] : [l.b, l.a]; k.vel.set(0, 0); arrive(k);
	}
	function arrive(k) {
		const R = k.rescue; R.st = 'there'; R.t = 0; k.parked = true; k.hush = true; k.throttle = 0; k.hand = true; k.steer = 0; k.vel.multiplyScalar(.2);
		if (R.s.road) { R.s.closed = true; R.line.back = Math.max(R.line.back, R.stop + k.V.L / 2 + 2); }
	}
	// back into ordinary traffic; taken away as soon as nobody sees it
	function release(k) {
		k.rescue = null; k.parked = false; k.siren = false; k.hush = false; k.stuck = 0; k.oneOff = true; k.ai = { mode: 'traffic', from: k.ai.from, to: k.ai.to }; if (!k.occ.length) k.addOccupants(); leaving.add(k);
	}
	function drop(k) { const s = k.rescue?.s; if (s) s.units = s.units.filter(o => o !== k); }

	// ================================================================ crews
	const LOOK = { medic: { shirt: '#d9512c', pants: '#c8492a', shoes: '#141416' }, fire: { shirt: '#a5743c', pants: '#96682f', shoes: '#141416', hat: 'cap', hatColor: '#d8d8d4' }, police: { shirt: '#1c2a44', pants: '#1a1d24', shoes: '#101114', hat: 'cap', hatColor: '#141f38' } };
	const TEAM = { medic: AS.MEDICS, fire: AS.FIREMEN, police: AS.POLICE };
	const door = (k, i) => { const s = i ? -1 : 1, f = k.V.ems ? k.V.L * .27 : .2, o = k.V.W / 2 + .5; return [k.pos.x + Math.cos(k.a) * s * o + Math.sin(k.a) * f, k.pos.z - Math.sin(k.a) * s * o + Math.cos(k.a) * f]; };
	function crewOut(k) {
		const R = k.rescue; k.clearOcc(); R.st = 'work'; R.work = 0;
		for (let i = 0; i < 2; i++) {
			const n = spare[R.role].pop() || c.newHuman({ skin: c.MD.SKINS[(rand() * 3) | 0], hair: c.MD.HAIRS[0], ...LOOK[R.role] });
			Object.assign(n, { dead: false, deadT: 0, fall: 0, fallDir: 1, down: false, legHits: 0, armHurt: false, armed: false, hostile: 0, flee: 0, gang: null, coopGang: null, off: false, k: 0, run: 0, hp: 100, horiz: false, dir: 1, line: 0, speed: 1.1, avSeed: R.role === 'medic' ? i : (rand() * 997) | 0, near: true, held: null, bed: null, hands: null, lean: 0, lieT: 0 });
			A().reset(n); const [x, z] = door(k, i); n.pos.set(x, 0, z); n.collide(.34); n.pos.y = groundY(n.pos.x, n.pos.z); n.yaw = k.a;
			n.cop = { ems: true, role: R.role, team: TEAM[R.role], car: k, i, s: R.s, job: null }; n.cop.job = SCRIPT[R.role][i](n, k, R.s);
			if (!npcs.includes(n)) { npcs.push(n); scene.add(n.model); } n.model.visible = true; n.model.rotation.x = 0; R.crew.push(n);
		}
	}
	function putAway(n) {
		const i = npcs.indexOf(n); if (i >= 0) npcs.splice(i, 1);
		n.model.visible = false; scene.remove(n.model); n.hands = null; n.lean = 0; if (n.gun) n.gun.visible = false; const o = n.cop; n.cop = null; stray.delete(n); MO.reset(n); A().reset(n); AS.wantAvatar(n.model, false); if (o) spare[o.role].push(n);
	}
	const fit = n => !n.dead && !n.down;
	function crew(n, dt) { // one member, every frame (ai.js)
		const o = n.cop; o.dt = dt; o.sp = 0; n.aim = 0;
		const N = A().lastNoise(), scared = N.gun && game.time - N.t < 3.5 && Math.hypot(N.x - n.pos.x, N.z - n.pos.z) < 38;
		if (scared) { n.crouch = 1; n.k = 0; n.run = 0; n.phone = 0; if (!o.duck) { o.duck = true; o.hold = n.hands; n.hands = null; } return; }
		if (o.duck) { o.duck = false; n.hands = o.hold; n.crouch = o.kneel ? 1 : 0; }
		if (!o.job || o.job.next().done) { o.job = null; n.k = 0; n.run = 0; }
		if (o.sp) round(n, dt);
		n.pos.y = groundY(n.pos.x, n.pos.z);
	}
	// people don't walk through cars: slide along the bodywork towards the goal
	function round(n, dt) {
		const o = n.cop;
		for (const k of cars) {
			const r = k.V.L / 2 + 1; if (Math.abs(k.pos.x - n.pos.x) > r || Math.abs(k.pos.z - n.pos.z) > r || k === o.pass) continue;
			const e = HB.edgeDist(HS.carPoly(k), n.pos.x, n.pos.z); if (e.d > .36) continue;
			const nx = e.nx, nz = e.nz; n.pos.x += nx * (.36 - e.d); n.pos.z += nz * (.36 - e.d);
			let gx = o.gx - n.pos.x, gz = o.gz - n.pos.z; const l = Math.hypot(gx, gz) || 1; if ((gx * nx + gz * nz) / l > .1) continue;
			const t = (gx * -nz + gz * nx) / l; if (Math.abs(t) > .3 && game.time > (o.slideT || 0)) o.slide = Math.sign(t); else if (!o.slide || game.time > (o.slideT || 0)) { o.slide = o.slide || (rand() < .5 ? 1 : -1); o.slideT = game.time + 2.5; }
			n.pos.x += -nz * o.slide * o.sp * dt; n.pos.z += nx * o.slide * o.sp * dt;
		}
	}

	// the next point on the way to (gx, gz): the goal itself, or the best corner of the car in between
	function via(n, gx, gz, r) {
		let hit = null, ht = 2; const x = n.pos.x, z = n.pos.z;
		const box = k => { const s = Math.sin(k.a), o = Math.cos(k.a), loc = (X, Z) => { const dx = X - k.pos.x, dz = Z - k.pos.z; return [dx * o - dz * s, dx * s + dz * o]; }; return { s, o, a: loc(x, z), b: loc(gx, gz) }; };
		for (const k of cars) {
			if (k === n.cop.pass || Math.abs(k.vf) > 4 || Math.abs(k.pos.x - x) > 26 || Math.abs(k.pos.z - z) > 26) continue;
			const B = box(k), out = Math.max(Math.abs(B.b[0]) - k.V.W / 2, Math.abs(B.b[1]) - k.V.L / 2), q = Math.max(.05, Math.min(r, out - .1)), hw = k.V.W / 2 + q, hl = k.V.L / 2 + q; let t0 = 0, t1 = 1;
			for (const [a, b, h] of [[B.a[0], B.b[0], hw], [B.a[1], B.b[1], hl]]) { const d = b - a; if (Math.abs(d) < 1e-6) { if (Math.abs(a) > h) t0 = 2; continue; } let u = (-h - a) / d, v = (h - a) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); }
			if (t0 < t1 - .01 && t0 < ht && t1 > .02) { ht = t0; hit = { k, B, hw: hw + .15, hl: hl + .15 }; }
		}
		if (!hit) return [gx, gz];
		const { B, k, hw, hl } = hit; let best = null, bd = 1e9;
		for (const [cx, cz] of [[hw, hl], [hw, -hl], [-hw, hl], [-hw, -hl]]) {
			// from here to the corner without cutting through the car
			const same = Math.abs(B.a[0]) >= hw - .3 && Math.sign(B.a[0]) === Math.sign(cx) || Math.abs(B.a[1]) >= hl - .3 && Math.sign(B.a[1]) === Math.sign(cz); if (!same) continue;
			const from = Math.hypot(cx - B.a[0], cz - B.a[1]); if (from < .35) continue; const d = from + Math.hypot(cx - B.b[0], cz - B.b[1]) + (Math.sign(B.b[0]) !== Math.sign(cx) && Math.sign(B.b[1]) !== Math.sign(cz) ? 4 : 0);
			if (d < bd) { bd = d; best = [cx, cz]; }
		}
		return best ? [k.pos.x + best[0] * B.o + best[1] * B.s, k.pos.z - best[0] * B.s + best[1] * B.o] : [gx, gz];
	}

	// ---------------------------------------------------------------- building blocks of the scripts
	const kneel = (n, on) => { n.crouch = on ? 1 : 0; n.cop.kneel = on; };
	const face = (n, x, z) => { n.k = 0; n.run = 0; A().face(n, x, z, n.cop.dt); };
	function* wait(n, sec, x, z) { for (let t = 0; t < sec; t += n.cop.dt) { if (x !== undefined) face(n, x, z); else { n.k = 0; n.run = 0; } yield; } }
	function* until(n, f, max = 60, look) { for (let t = 0; t < max && !f(); t += n.cop.dt) { const q = look?.(); if (q) face(n, q.x, q.z); else { n.k = 0; n.run = 0; } yield; } }
	// at: [x, z] or a function that gives it
	function* walk(n, at, sp = 4.3, r = .5, each, max = 24) {
		const o = n.cop; o.viaT = 0; kneel(n, false); n.phone = 0;
		for (let t = 0; t < max; t += o.dt) {
			const [x, z] = typeof at === 'function' ? at() : at; if (Math.hypot(x - n.pos.x, z - n.pos.z) < r) break;
			if ((o.viaT = (o.viaT || 0) - o.dt) <= 0 || Math.hypot(o.via[0] - n.pos.x, o.via[1] - n.pos.z) < .3) { o.viaT = .25; o.via = via(n, x, z, o.wide || .5); }
			o.gx = o.via[0]; o.gz = o.via[1]; o.sp = sp; n.run = sp > 2.6 ? 1 : 0; A().go(n, o.gx, o.gz, sp, o.dt); each?.(o.dt); yield;
		}
		n.k = 0; n.run = 0; o.sp = 0;
	}
	function* getIn(n, k) {
		n.hands = null; yield* walk(n, () => door(k, n.cop.i), 2.4, .7, null, 18); n.cop.in = true;
		for (; ;) { n.k = 0; yield; }
	}
	const prop = (s, o) => { scene.add(o); s.things.push(o); return o; }, unprop = (s, o) => { if (!o) return; scene.remove(o); s.things = s.things.filter(q => q !== o); };
	const put = (o, x, z, yaw = 0) => { o.position.set(x, groundY(x, z), z); o.rotation.set(0, yaw, 0); return o; };

	// ---------------------------------------------------------------- medics: one treats, the other brings the stretcher
	const nextVictim = s => pending(s).find(v => !v.medic);
	const rear = (k, d) => [k.pos.x - Math.sin(k.a) * (3.2 + d), k.pos.z - Math.cos(k.a) * (3.2 + d)];
	function* medic(n, k, s) {
		const R = k.rescue; yield* wait(n, .5);
		for (; ;) {
			yield* until(n, () => nextVictim(s) || R.empty > 5, 40); const v = nextVictim(s); if (!v) break;
			v.medic = k; R.patient = v; const b = body(v), a = Math.atan2(k.pos.x - b.x, k.pos.z - b.z) + 1.3;
			yield* walk(n, [b.x + Math.sin(a) * .72, b.z + Math.cos(a) * .72], 4.4, .35);
			const bag = put(prop(s, K.bag()), n.pos.x + Math.cos(a) * .55, n.pos.z - Math.sin(a) * .55, a);
			kneel(n, true); const died = v.dead;
			for (let t = 0, L = 7 + rand() * 2; t < L && lies(v); t += n.cop.dt) { // dressing a wound, or pumping the chest
				face(n, b.x, b.z); const q = died ? Math.abs(Math.sin(game.time * 5.8)) : Math.sin(game.time * 2.2);
				n.hands = died ? [.035, .44 - q * .06, .55] : [.1 + q * .03, .42 + q * .05, .5, .07, .46 - q * .05, .52]; n.lean = died ? .55 - q * .08 : .3; yield;
			}
			n.hands = null; n.lean = 0; kneel(n, false);
			if (!lies(v)) { unprop(s, bag); v.medic = null; v.held = null; R.patient = null; continue; } // back on their feet by themselves
			R.ready = v; yield* until(n, () => R.loaded === v || R.patient !== v, 30, () => b); unprop(s, bag);
			yield* walk(n, () => { const q = R.bed ? R.bed.position : n.pos; const y = R.bed ? R.bed.rotation.y : 0; return [q.x + Math.cos(y) * .85, q.z - Math.sin(y) * .85]; }, 2.6, .2, null, 1); // beside the stretcher
			for (let t = 0; t < 30 && R.patient === v; t += n.cop.dt) { const q = R.bed.position, y = R.bed.rotation.y, x = q.x + Math.cos(y) * .85, z = q.z - Math.sin(y) * .85, d = Math.hypot(x - n.pos.x, z - n.pos.z); if (d > .15) { n.cop.gx = x; n.cop.gz = z; n.cop.sp = 1.9; A().go(n, x, z, Math.min(2.4, d * 4), n.cop.dt); } else n.k = 0; yield; }
		}
		R.done = true; yield* getIn(n, k);
	}
	function* porter(n, k, s) {
		const R = k.rescue; k.open = K.rearDoors(-3.2); k.obj.userData.body.add(k.open); R.open = k.open;
		const hold = bed => { n.hands = [.25, .92, .4]; n.cop.wide = 1; const f = 1.38, y = bed.rotation.y + wrapA(n.yaw - bed.rotation.y) * Math.min(1, n.cop.dt * 6); bed.rotation.y = y; const x = n.pos.x + Math.sin(y) * f, z = n.pos.z + Math.cos(y) * f; bed.position.set(x, Math.max(groundY(x, z), groundY(n.pos.x, n.pos.z)), z); };
		yield* walk(n, () => rear(k, 1.4), 3.4, .4);
		for (; ;) {
			yield* until(n, () => R.patient || R.done, 60); if (R.done || !R.patient) break;
			const v = R.patient, bed = R.bed = prop(s, K.stretcher()); yield* wait(n, .3, ...rear(k, -2));
			for (let t = 0; t < 1.1; t += n.cop.dt) { const [x, z] = rear(k, -.9 + t * 1.6), [gx, gz] = rear(k, 2.1 + t * 1.2); put(bed, x, z, k.a + Math.PI); bed.position.y += .12 * (1 - t); n.hands = [.27, .9, .44]; n.yaw = k.a; n.pos.x += (gx - n.pos.x) * .2; n.pos.z += (gz - n.pos.z) * .2; yield; }
			n.yaw = k.a + Math.PI; n.pos.set(bed.position.x + Math.sin(k.a) * 1.38, n.pos.y, bed.position.z + Math.cos(k.a) * 1.38); n.cop.pass = k; let b = body(v);
			yield* walk(n, () => [b.x, b.z], 3, 2.3, () => { hold(bed); if (n.cop.pass && flat(n.pos, k.pos) > k.V.L / 2 + .7) n.cop.pass = null; });
			n.cop.pass = null; hold(bed); yield* until(n, () => R.ready === v || R.patient !== v, 25); if (R.patient !== v || !lies(v)) { unprop(s, bed); R.patient = null; R.bed = null; n.hands = null; n.cop.wide = 0; yield* walk(n, () => rear(k, 1.4), 2.6, .5); continue; }
			// both lift: the patient lies on the stretcher
			n.hands = null; n.cop.wide = 0; kneel(n, true); yield* wait(n, .9, b.x, b.z); kneel(n, false);
			const died = v.dead; bed.userData.full.visible = died; bed.userData.over.visible = !died; MO.reset(v); Object.assign(v, { dead: false, deadT: 0, down: false, fall: 0, k: 0, run: 0, bed, hid: died, posed: null }); R.loaded = v;
			yield* walk(n, () => rear(k, 3.4), 1.9, .5, () => hold(bed), 40); // to the back of the ambulance
			for (let t = 0; t < .6; t += n.cop.dt) { n.yaw += wrapA(k.a - n.yaw) * .15; hold(bed); yield; }
			const x0 = bed.position.x, z0 = bed.position.z; for (let t = 0; t < 1; t += n.cop.dt / 1.6) { const [x, z] = rear(k, -1.15), e = Math.min(1, t); bed.position.set(x0 + (x - x0) * e, groundY(x0, z0) + .16 * e, z0 + (z - z0) * e); bed.rotation.y += wrapA(k.a - bed.rotation.y) * .2; const [gx, gz] = rear(k, .75); n.k = 1; n.walkT += n.cop.dt * 4; n.pos.x += (gx - n.pos.x) * n.cop.dt * 1.8; n.pos.z += (gz - n.pos.z) * n.cop.dt * 1.8; n.yaw = k.a; yield; }
			unprop(s, bed); R.bed = null; n.hands = null; n.cop.wide = 0; gone(v, s); R.carried = (R.carried || 0) + 1; if (!died) R.urgent = true; R.loaded = null; R.ready = null; R.patient = null;
			yield* wait(n, .8);
		}
		k.open?.removeFromParent(); k.open = null; yield* getIn(n, k);
	}
	function gone(v, s) { // taken to hospital: somebody new walks the streets
		if (s) s.victims = s.victims.filter(o => o !== v); v.bed = v.held = v.medic = null; v.hid = false; v.lieT = 0; v.model.rotation.set(0, 0, 0); MO.reset(v); if (!npcs.includes(v)) return;
		if (v.cop) A().squad.recycle(v); else c.placeNPC(v, P().pos);
	}
	// a patient on a stretcher, once per frame (updateNPC). Posed standing once, then laid flat; the blanket hides the rest
	const LAID = new THREE.Quaternion(), Q = new THREE.Quaternion(), X = new V3(1, 0, 0), Y = new V3(0, 1, 0);
	function onBed(n) {
		const b = n.bed, m = n.model, vis = !n.hid && seenBy(b.position) < 60; m.visible = vis; if (!vis) return;
		AS.wantAvatar(m, true, n.avSeed, n.cop ? AS.POLICE : null);
		const y = b.rotation.y, s = Math.sin(y), k = Math.cos(y);
		if (n.posed !== !!m.userData.avOn || (n.poseN || 0) < 3) { if (n.posed !== !!m.userData.avOn) n.poseN = 0; n.posed = !!m.userData.avOn; n.poseN = (n.poseN || 0) + 1; n.pos.set(b.position.x, b.position.y, b.position.z); n.yaw = y; n.k = 0; n.crouch = 0; n.lean = 0; MO.reset(n); n.pose(); }
		c.humanLod(m, seenBy(b.position)); n.pos.set(b.position.x, b.position.y, b.position.z);
		m.position.set(b.position.x + s * .84, b.position.y + K.BED + .07, b.position.z + k * .84); m.quaternion.copy(Q.setFromAxisAngle(Y, y)).multiply(LAID.setFromAxisAngle(X, -Math.PI / 2));
	}

	// ---------------------------------------------------------------- firefighters: one at the nozzle, one behind him on the hose
	const outlet = k => { const s = Math.sin(k.a), o = Math.cos(k.a), w = k.V.W / 2 - .02, f = -.9; return _a.set(k.pos.x + o * w + s * f, k.pos.y + .95, k.pos.z - s * w + o * f); };
	const grip = n => _b.set(n.pos.x + Math.sin(n.yaw) * .5 - Math.cos(n.yaw) * .1, n.pos.y + 1.02, n.pos.z + Math.cos(n.yaw) * .5 + Math.sin(n.yaw) * .1);
	function* nozzle(n, k, s) {
		const R = k.rescue; yield* wait(n, .4); const q = outlet(k), at = [q.x + Math.cos(k.a) * .7, q.z - Math.sin(k.a) * .7];
		yield* walk(n, at, 4.2, .5); kneel(n, true); yield* wait(n, 1, q.x, q.z); kneel(n, false);
		R.hose = K.hose(scene); R.water = K.water(scene, !c.isMobile); R.lead = n; const HOLD = [.03, 1.02, .5, .16, .92, .24]; let laidT = 0;
		R.lay = dt => { if ((laidT -= dt) > 0 && !R.jet) return; laidT = .05; const o = outlet(k).clone(), g = grip(n).clone(); R.hose.set(o, g, _d.set(Math.sin(n.yaw), .12, Math.cos(n.yaw)), groundY); };
		for (; ;) {
			const f = lit(s).sort((a, b) => flat(a.pos, n.pos) - flat(b.pos, n.pos))[0]; if (!f) break;
			n.hands = HOLD; const a0 = Math.atan2(k.pos.x - f.pos.x, k.pos.z - f.pos.z), a = Math.atan2(n.pos.x - f.pos.x, n.pos.z - f.pos.z) * .5 + a0 * .5;
			yield* walk(n, [f.pos.x + Math.sin(Math.abs(wrapA(a - a0)) > 1 ? a0 : a) * 6.8, f.pos.z + Math.cos(Math.abs(wrapA(a - a0)) > 1 ? a0 : a) * 6.8], 3.2, .7, null, 14);
			for (let t = 0; t < 24 && f.lit(); t += n.cop.dt) {
				face(n, f.pos.x, f.pos.z); n.lean = .12; const w = game.time * 1.7; R.jet = { x: f.pos.x + Math.sin(w) * 1.1, y: f.pos.y + .7 + Math.sin(w * 2.3) * .3, z: f.pos.z + Math.cos(w * .8) * 1.1 };
				if (Math.abs(wrapA(Math.atan2(f.pos.x - n.pos.x, f.pos.z - n.pos.z) - n.yaw)) < .4) f.put(n.cop.dt); yield;
			}
			R.jet = null; n.lean = 0;
		}
		yield* wait(n, 2.5); s.doused = true; n.hands = null; R.lay = null; R.hose.remove(); R.water.remove(); R.hose = R.water = null;
		const w = s.wrecks[0]; if (w) { yield* walk(n, [w.pos.x + 2.2, w.pos.z + 1.2], 1.6, .6); kneel(n, true); yield* wait(n, 3, w.pos.x, w.pos.z); kneel(n, false); } // one more look at the wreck
		R.done = true; yield* getIn(n, k);
	}
	function* hoseman(n, k) {
		const R = k.rescue; yield* until(n, () => R.lead, 14);
		while (!R.done && R.lead) {
			if (R.lay) { const l = R.lead, x = l.pos.x - Math.sin(l.yaw) * 1.5 + Math.cos(l.yaw) * .2, z = l.pos.z - Math.cos(l.yaw) * 1.5 - Math.sin(l.yaw) * .2, d = Math.hypot(x - n.pos.x, z - n.pos.z); n.hands = [.1, .95, .42, .12, .88, .3]; if (d > .4) { n.cop.gx = x; n.cop.gz = z; n.cop.sp = 3; n.run = d > 3 ? 1 : 0; A().go(n, x, z, Math.min(3.8, d * 3), n.cop.dt); } else face(n, l.pos.x + Math.sin(l.yaw) * 5, l.pos.z + Math.cos(l.yaw) * 5); }
			else { n.hands = null; n.k = 0; n.run = 0; } yield;
		}
		yield* getIn(n, k);
	}

	// ---------------------------------------------------------------- officers: one closes the street and keeps watch, the other looks for evidence
	const W = 7.3;
	function* cordon(n, k, s) {
		yield* wait(n, .4); const T = s.tape ||= K.policeLine(scene, groundY);
		if (s.road) for (const l of [...s.lines].sort((a, b) => Math.hypot(...onLine(a, 0).map((v, i) => v - (i ? n.pos.z : n.pos.x))) - Math.hypot(...onLine(b, 0).map((v, i) => v - (i ? n.pos.z : n.pos.x))))) {
			const e = Math.sign((l.h ? n.pos.z : n.pos.x) - l.fix) || 1, seg = { posts: [], end: null, line: l }, hand = () => { seg.end = [n.pos.x, n.pos.z]; T.touch(); }; T.segs.push(seg); let first = true;
			for (const w of [W, W / 3, -W / 3, -W]) { yield* walk(n, onLine(l, w * e), first ? 4 : 2.6, .35, first ? null : hand, 14); n.hands = [.12, .8, .4]; yield* wait(n, .45); n.hands = null; seg.posts.push(onLine(l, w * e)); seg.end = null; first = false; T.touch(); }
			for (const w of [-3.4, 0, 3.4]) T.cones.push([...onLine(l, w, 2.2), 0]); T.touch(); s.taped = true;
		} else { // beside the street: a square round the place
			const r = 4.6, Q4 = [[-r, -r], [r, -r], [r, r], [-r, r], [-r, -r]].map(([x, z]) => [s.x + x, s.z + z]), seg = { posts: [], end: null }; T.segs.push(seg);
			for (const q of Q4) { yield* walk(n, q, seg.posts.length ? 2.6 : 4, .7, () => { if (seg.posts.length) { seg.end = [n.pos.x, n.pos.z]; T.touch(); } }, 9); yield* wait(n, .4); seg.posts.push([n.pos.x, n.pos.z]); seg.end = null; T.touch(); }
		}
		const g = s.lines.reduce((a, b) => a.used <= b.used ? a : b), post = s.road ? onLine(g, 1.5, 1) : [s.x + 5.6, s.z]; yield* walk(n, post, 2, .5);
		for (let t = 0; !s.pack; t += n.cop.dt) { const a = Math.sin(t * .35) * .9, o = s.road ? onLine(g, 1.5 + a * 6, 12) : [s.x + 15, s.z + a * 9]; face(n, ...o); yield; } // on guard
		for (const seg of [...T.segs]) { const q = seg.posts[0]; if (q) yield* walk(n, q, 3.4, .8, null, 12); if (seg.line) { seg.line.cut = true; const f = seg.line; for (let i = T.cones.length; i--;) if (Math.abs(T.cones[i][f.h ? 0 : 1] - f.at) < 3) T.cones.splice(i, 1); } T.segs.splice(T.segs.indexOf(seg), 1); T.touch(); yield* wait(n, .5); }
		s.taped = false; T.cones.length = 0; T.touch(); s.closed = false; k.rescue.done = true; yield* getIn(n, k);
	}
	const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: c.glow(), color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); let flashT = 0; flash.visible = false; flash.scale.setScalar(.9);
	function* detective(n, k, s) {
		yield* wait(n, .8); let no = 0; const signs = [], done = new Set();
		if (s.spots.length < 3) for (let i = 0; i < 3; i++) s.spots.push([s.x + (rand() - .5) * 7, s.z + (rand() - .5) * 5]);
		for (let t0 = game.time; game.time - t0 < 60 && !s.pack;) {
			const q = s.spots.find(q => !done.has(q)); if (!q) break; done.add(q);
			if (lit(s).some(f => Math.hypot(f.pos.x - q[0], f.pos.z - q[1]) < 7)) { yield* until(n, () => !lit(s).length || s.pack, 40, () => ({ x: q[0], z: q[1] })); }
			const a = Math.atan2(n.pos.x - q[0], n.pos.z - q[1]), blocked = cars.some(o => Math.hypot(o.pos.x - q[0], o.pos.z - q[1]) < 1.5), d = blocked ? 2.9 : 1.4, m = blocked ? 2.2 : .8;
			yield* walk(n, [q[0] + Math.sin(a) * d, q[1] + Math.cos(a) * d], 2.2, .4, null, 14); kneel(n, true);
			for (let t = 0; t < 2.6; t += n.cop.dt) { face(n, ...q); n.hands = [.1, .34 + Math.sin(game.time * 3) * .04, .52, .12, .5, .4]; n.lean = .25; yield; }
			n.hands = null; n.lean = 0; if (no < 5) signs.push(put(prop(s, K.marker(++no)), q[0] + Math.sin(a) * m, q[1] + Math.cos(a) * m, a)); kneel(n, false);
			yield* walk(n, [q[0] + Math.sin(a) * (d + 1), q[1] + Math.cos(a) * (d + 1)], 1.5, .3, null, 3);
			n.phone = .5; const eye = prop(s, K.camera()); for (let i = 0; i < 2; i++) { for (let t = 0; t < 1.1; t += n.cop.dt) { face(n, ...q); eye.visible = t > .3 || i > 0; eye.position.set(n.pos.x + Math.sin(n.yaw) * .46 - Math.cos(n.yaw) * .06, n.pos.y + 1.68, n.pos.z + Math.cos(n.yaw) * .46 + Math.sin(n.yaw) * .06); eye.rotation.set(.12, n.yaw, 0, 'YXZ'); yield; } flash.position.set(n.pos.x + Math.sin(n.yaw) * .55, n.pos.y + 1.6, n.pos.z + Math.cos(n.yaw) * .55); scene.add(flash); flash.visible = true; flashT = .07; } unprop(s, eye); n.phone = 0; // photographs
		}
		// somebody who saw it
		const w = npcs.filter(o => !o.dead && !o.down && !o.cop && !o.mob && !o.bike && !o.bed && !o.hostile && !(o.flee > 0) && o.model.visible && flat(o.pos, n.pos) < 32).sort((a, b) => flat(a.pos, n.pos) - flat(b.pos, n.pos))[0];
		if (w && !s.pack) {
			w.held = s; const m = A().mind(w), hold = () => { m.act = 'watch'; m.actT = 1; m.film = false; m.tx = n.pos.x; m.tz = n.pos.z; };
			yield* walk(n, () => { hold(); return [w.pos.x, w.pos.z]; }, 2.2, 1.35, null, 16);
			for (let t = 0; t < 9 && !w.dead && !s.pack; t += n.cop.dt) { hold(); face(n, w.pos.x, w.pos.z); n.hands = [.05, 1.14, .3, .09, 1.18 + Math.sin(game.time * 9) * .012, .3]; yield; } n.hands = null; w.held = null;
		}
		s.looked = true;
		while (!s.pack) { const a = rand() * 6.28; yield* walk(n, [s.x + Math.cos(a) * 3.6, s.z + Math.sin(a) * 3.6], 1.2, .6, null, 6); yield* wait(n, 2 + rand() * 2, s.x, s.z); }
		for (const o of signs) { yield* walk(n, [o.position.x, o.position.z], 2.4, 1, null, 8); kneel(n, true); yield* wait(n, .5); unprop(s, o); kneel(n, false); }
		yield* getIn(n, k);
	}
	const SCRIPT = { medic: [medic, porter], fire: [nozzle, hoseman], police: [cordon, detective] };

	// ================================================================ every frame
	function unit(k, s, dt) {
		const R = k.rescue; if (!R) return;
		if (!cars.includes(k) || k.wrecked || k === P().car || k.owned || !k.ai) { // stolen, burnt or taken off the map: the crew is on foot
			for (const n of R.crew) { n.cop.job = null; n.hands = null; stray.add(n); } clearKit(R, s); drop(k); k.rescue = null; k.parked = false; return;
		}
		if (R.st === 'there') {
			const N = A().lastNoise(); if (R.t === 0 && game.time - N.t < 9 && N.gun && Math.hypot(N.x - s.x, N.z - s.z) < 60 && (R.hold = (R.hold || 0) + dt) < 40) return; // shots are being fired: stay in the car
			if (Math.abs(k.vf) < .5) crewOut(k); return;
		}
		if (R.st !== 'work') return;
		R.work += dt; R.lay?.(dt); if (R.water) R.water.update(dt, R.jet ? grip(R.lead) : null, R.jet, steam);
		R.empty = nextVictim(s) || R.patient ? 0 : (R.empty || 0) + dt;
		const up = R.crew.filter(fit);
		if (R.role === 'police' && !R.recall && game.wanted && game.time > (game.dispatchAt || 0) && cars.filter(o => o.police && o.ai?.mode === 'chase' && !o.wrecked).length < (game.force?.cars || 4)) { R.recall = true; for (const n of up) n.cop.job = getIn(n, k); } // needed elsewhere, instead of another car
		if (!up.length) { clearKit(R, s); for (const n of R.crew) stray.add(n); R.crew = []; k.crewless = true; k.oneOff = true; k.siren = true; drop(k); k.rescue = null; return; }
		if (R.role === 'medic' && R.crew.some(n => !fit(n)) && !R.done) { R.done = true; const v = R.patient; if (v) { if (v.bed) gone(v, s); else { v.medic = null; } } clearKit(R, s); for (const n of up) n.cop.job = getIn(n, k); }
		if (R.role === 'fire' && R.lead && !fit(R.lead) && !R.done) { R.done = true; clearKit(R, s); }
		if (R.work > 170 && !R.late) { R.late = R.done = true; clearKit(R, s); if (R.role === 'police') s.pack = true; else for (const n of up) n.cop.job = getIn(n, k); }
		if (up.every(n => n.cop.in)) {
			for (const n of [...R.crew]) if (fit(n)) putAway(n); else stray.add(n); R.crew = []; k.addOccupants(); k.parked = false; clearKit(R, s); drop(k); leaving.add(k); k.hush = false; k.hand = false;
			if (R.recall) { leaving.delete(k); k.rescue = null; k.ai = { mode: 'chase' }; return; }
			k.siren = !!R.urgent; R.s = null; R.t = 0; R.goal = R.urgent ? c.hospital() : null;
			if (s.road) R.st = 'back'; else if (R.goal) { R.st = 'home'; R.line = null; } else release(k); R.line = null;
		}
	}
	function clearKit(R, s) { R.hose?.remove(); R.water?.remove(); R.hose = R.water = R.lay = R.jet = null; if (R.bed) { unprop(s, R.bed); R.bed = null; } R.open?.removeFromParent(); }
	let steamT = 0; const steam = (x, y, z) => { if (game.time > steamT) { steamT = game.time + .12; c.smoke(_a.set(x, y + .3, z).clone(), 0xd8dde0, 1.8, 1.6); } };
	function wipe(s) {
		s.over = true; for (const k of [...s.units]) { const R = k.rescue; clearKit(R, s); for (const n of R.crew) if (n.cop) putAway(n); k.rescue = null; if (cars.includes(k) && k !== P().car) k.remove(); }
		for (const v of s.victims) { if (v.bed) gone(v); v.held = v.medic = null; v.passBy = game.time + 90; } for (const o of s.things) scene.remove(o); s.tape?.remove();
		for (const k of s.wrecks) { k.scene = null; k.fireT = 0; if (k.ai?.mode === 'idle' && !k.wrecked) k.ai.left = game.time; }
		for (const n of npcs) if (n.held === s) n.held = null; scenes.splice(scenes.indexOf(s), 1);
	}
	function tick(s, dt) {
		s.t += dt; const far = Math.hypot(s.x - P().pos.x, s.z - P().pos.z); if (far > 330 || game.inside) { wipe(s); return; }
		if (s.t < s.call) return;
		if ((s.needT = (s.needT || 0) - dt) <= 0 && !s.pack) {
			s.needT = 1.5; const has = r => s.units.some(k => k.rescue.role === r), sick = pending(s).length, asked = s.asked ||= {};
			const need = r => { if (!has(r) && (asked[r] || 0) < (r === 'police' ? 1 : 2) && send(s, r)) { asked[r] = (asked[r] || 0) + 1; s.needT = .4 + rand() * 1.2; return true; } };
			if (sick || s.kinds.has('crash') && !asked.medic) need('medic') || lit(s).length && need('fire'); else if (lit(s).length) need('fire');
			if (!has('police') && !game.wanted && (s.kinds.has('crash') || s.kinds.has('fire') || s.kinds.has('dead'))) need('police');
		}
		for (const f of s.fires) if (f.lit() && s.t < 100) { if (!s.units.some(k => k.rescue.jet)) f.hold?.(); }
		for (const k of s.wrecks) if (k.fireT > 0 && !k.wrecked) { const q = _a.set(k.pos.x + Math.sin(k.a) * k.V.L * .33, k.pos.y + .95, k.pos.z + Math.cos(k.a) * k.V.L * .33); if (seenBy(q) < 150) { if (rand() < dt * 13) c.fireBlob(q.clone().add(_b.set((rand() - .5) * .9, rand() * .2, (rand() - .5) * .8)), .6 + rand() * .9, .45 + rand() * .3, new V3(0, 1.6 + rand(), 0)); if (rand() < dt * 5) c.smoke(q.clone().setY(q.y + .7), 0x1c1a18, 2.2, 3.5); } }
		for (const k of [...s.units]) unit(k, s, dt);
		s.victims = s.victims.filter(v => { if (v.bed || lies(v) || v.medic) return true; v.held = null; return false; });
		// people and cars at the police line
		if (s.tape) { for (const g of s.tape.segs) if (g.line && !g.cut && g.posts.length > 1) for (const k of cars) if (Math.abs(k.vf) > 2 && Math.abs(co(k.pos, g.line.h) - g.line.at) < k.V.L / 2 && Math.abs(co(k.pos, !g.line.h) - g.line.fix) < W) { g.cut = g.line.cut = true; for (const q of s.tape.cones) if (Math.hypot(q[0] - k.pos.x, q[1] - k.pos.z) < 5) q[2] = 1 + rand() * 5; s.tape.touch(); } s.tape.update(); }
		const busy = s.units.some(k => k.rescue.role !== 'police'), police = s.units.some(k => k.rescue.role === 'police');
		if (!s.pack && !busy && !lit(s).length && !pending(s).some(v => !v.medic) && s.t > s.call + 12 && (!police || s.looked)) { if ((s.quiet += dt) > 4) s.pack = true; } else s.quiet = 0;
		if (s.t > 260) s.pack = true;
		if (s.pack && !s.units.length || s.t > 340) wipe(s);
	}
	function update(dt) {
		if (!P()) return; camera.getWorldDirection(fwd);
		if (flashT > 0 && (flashT -= dt) <= 0) { flash.visible = false; scene.remove(flash); }
		if ((pollT -= dt) <= 0) { pollT = .5; if (!game.inside) poll(); ambient(.5); }
		for (const s of [...scenes]) try { tick(s, dt); } catch (e) { console.error('rescue scene', e); try { wipe(s); } catch { scenes.splice(scenes.indexOf(s), 1); } } // a scene that fails is cleared, not tried again every frame
		for (const k of [...leaving]) if (!cars.includes(k) || k === P().car || k.wrecked) leaving.delete(k); else if (seenBy(k.pos) > 95 && !inView(k.pos, 190)) { leaving.delete(k); k.rescue = null; k.remove(); }
		for (const n of [...stray]) { if (!n.cop) { stray.delete(n); continue; } const d = seenBy(n.pos); if (d > 60 && !inView(n.pos, 90) || d > 170) putAway(n); else if (fit(n) && !n.cop.job) n.cop.job = strayed(n); }
	}
	function* strayed(n) { const a = rand() * 6.28; yield* walk(n, [n.pos.x + Math.sin(a) * 60, n.pos.z + Math.cos(a) * 60], 1.4, 2, null, 40); }

	// ================================================================ accidents that simply happen: more or fewer with the real hour and weather of Seoul
	let stormy = null; // a disaster soon brings an accident with it
	function ambient(dt) {
		const ev = c.disaster?.() || null; if (ev !== stormy) { stormy = ev; if (['quake', 'tornado', 'typhoon', 'blizzard'].includes(ev)) nextT = Math.min(nextT, 40); }
		if (!want() || scenes.length || game.inside || game.ride || game.wanted || c.busy() || c.inSpace(P().pos.x)) return;
		if ((nextT -= dt * c.seoul.busy() / HOW_OFTEN[S.accidents || 'normal'][1]) > 0) return; nextT = accident(stormy === 'quake' ? 'fire' : undefined) ? 230 + rand() * 170 : 15;
	}
	// kind: 'crash' | 'fire' | undefined (either); near: metres from the player
	function accident(kind, near = [50, 125]) {
		const p = P().pos, burn = kind ? kind === 'fire' : rand() < c.seoul.fire();
		const free = cars.filter(k => k.ai?.mode === 'traffic' && !k.police && !k.oneOff && !k.modeCar && !k.owned && !k.scene && !k.V.light && !k.V.bike && !k.V.ems && !k.wrecked && k !== P().car && seenBy(k.pos) > 60 && !inView(k.pos)); if (free.length < 2) return null;
		const E = edgesNear(p.x, p.z, near[1], 4).filter(e => Math.abs(e.x1 - e.x0) + Math.abs(e.z1 - e.z0) > 44 && Math.hypot(clamp(p.x, e.x0, e.x1) - p.x, clamp(p.z, e.z0, e.z1) - p.z) < near[1]); if (!E.length) return null;
		for (let i = 0; i < 40; i++) {
			const e = E[(rand() * E.length) | 0], h = !!e.h, L = h ? e.x1 - e.x0 : e.z1 - e.z0, t = 20 + rand() * (L - 40), x = h ? e.x0 + t : e.x0, z = h ? e.z0 : e.z0 + t, d = Math.hypot(x - p.x, z - p.z);
			if (d < near[0] || d > near[1] || i < 32 && inView({ x, z }, 110) || cars.some(k => k !== free[0] && k !== free[1] && Math.hypot(k.pos.x - x, k.pos.z - z) < 12) || solidsNear(x, z, 3).some(s => s.h > .5 && x > s.x0 - 2 && x < s.x1 + 2 && z > s.z0 - 2 && z < s.z1 + 2)) continue;
			const a = (h ? Math.PI / 2 : 0) + (rand() < .5 ? Math.PI : 0), [A1, B1] = free, s = Math.sin(a), k = Math.cos(a), g = (A1.V.L + B1.V.L) / 2 * .93;
			const set = (q, o, w, yaw) => { q.pos.set(x + s * o - k * w, 0, z + k * o + s * w); q.pos.y = groundY(q.pos.x, q.pos.z); q.a = yaw; q.vel.set(0, 0); q.vf = q.steer = q.steerA = 0; q.health = 100; q.sync(); };
			set(A1, -g / 2, 1.5, a - .28); set(B1, g / 2, .7, a + Math.PI - .5); const hit = { x, z };
			A1.crash(13, hit, { x: -s, z: -k }); B1.crash(12, hit, { x: s, z: k }); A1.health = 24; B1.health = 40;
			const sc = report('crash', { x, z }, { delay: 5 + rand() * 4 }); if (!sc) return null; stopHere(A1, sc); stopHere(B1, sc); driverHurt(A1, sc); if (rand() < .5) driverHurt(B1, sc);
			if (burn) { A1.fireT = 200; sc.kinds.add('fire'); sc.fires.push(wreckFire(A1)); } spot(sc, { x: x + 1.6, z: z + 1.8 });
			A().noise({ x, z }, 30, 'crash'); c.toast('🚨 근처에서 교통사고가 났어요 · 119가 출동합니다'); return sc;
		}
		return null;
	}
	// a car the random events left broken down in the street
	const adopt = (k, delay) => { const s = report('crash', k.pos, { delay }); if (s) stopHere(k, s); };
	// admin: somebody lies hurt in front of the player
	function hurtHere() { const p = P(), n = npcs.filter(o => !o.dead && !o.down && !o.cop && !o.mob && !o.bike && !o.bed && !o.held).sort((a, b) => flat(b.pos, p.pos) - flat(a.pos, p.pos))[0]; if (!n) return; c.placeNPC(n); n.pos.set(p.pos.x + Math.sin(p.yaw) * 5, 0, p.pos.z + Math.cos(p.yaw) * 5); n.collide(.34); n.pos.y = groundY(n.pos.x, n.pos.z); n.hp = 30; n.hpSeen = 30; n.down = true; n.near = true; n.model.visible = true; MO.reset(n); MO.bodyHit(n, null, new V3(1, 0, 0), 2); n.lieT = 2; }
	const reset = () => { for (const s of [...scenes]) wipe(s); for (const k of [...leaving]) if (k !== P().car && cars.includes(k)) k.remove(); leaving.clear(); for (const n of [...stray]) if (n.cop) putAway(n); };
	return { report, update, drive, crew, onBed, bar, shut, taped, crashed, accident, adopt, hurtHere, reset, scenes, hosing: () => { for (const s of scenes) for (const k of s.units) if (k.rescue?.jet) return k.rescue.lead; return null; } };
}
