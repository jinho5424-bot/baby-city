// The sixth star: the army. Tanks roll in along the streets, an attack helicopter circles, fighter jets make runs. All of it exists only in this
// player's own game (like the police), hurts nobody else, and is gone when the stars are. The tank is a design of our own and nothing carries an insignia.
// The units stand beside the raid boss's parts in the lists of the weapons: { foe: true, pos, r, hp, maxHp, dead, threat } (see boss.js).
import * as THREE from 'three';
import { groundY, raySolids } from './world.js';
import { NODES, RX, RZ } from './land.js';
import { nextHop } from './world.js';
import { makeMilitary } from './military.js';
import { Parts, box, cyl, materials, meshes, createRaidFx } from './bosskit.js';
import { shapes } from './models.js';

const V3 = THREE.Vector3, R = Math.random, HALF = Math.PI / 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), turn = (v, to, s) => v + clamp(wrap(to - v), -s, s);
const rbox = (w, h, d, r = .06) => shapes.rbox(w, h, d, r, 1);

// ---------------------------------------------------------------- everything that sets how hard it is
// n: how many at once (computer, phone); hp; back: seconds until a new one comes for one that was destroyed
export const ARMY = {
	tank: { name: '전차', n: [3, 2], hp: 1300, r: 2.5, back: 16 },
	heli: { name: '공격 헬기', n: [1, 1], hp: 1000, r: 3.4, back: 26 },
	jet: { name: '전투기', n: [2, 1], hp: 700, r: 6, back: 18 },
};
const DMG = { shell: 46, mg: 5, rocket: 26, missile: 32, cannon: 11 };
const SUIT = [8, 3], KILLING = 1.8;   // the suit's shields and plates stop most of it, so it is hit harder: blasts, bullets
const TOUGH = 20, TOUGHER = 32;       // ...and its weapons count for less: 1/20, and 1/32 in the killing mode
const ARMOUR = .35;                   // of a rifle bullet, on a tank

export function tankModel(M) { // 7.4 m long, front towards +z, stands on y = 0
	const g = new THREE.Group(), h = new Parts(), t = new Parts(), b = new Parts();
	h.add('iron', rbox(2.5, .62, 6.2, .1), [0, 1.02, 0]); h.add('iron', rbox(2.46, .5, 1.6, .08), [0, 1.1, 2.75], [.42, 0, 0]); h.add('iron', rbox(3.7, .16, 6.7, .05), [0, 1.42, -.05]); h.add('rust', rbox(2.2, .3, 1.7, .05), [0, 1.52, -2.3]); for (let i = 0; i < 5; i++) h.add('dark', box(1.9, .05, .12), [0, 1.69, -1.65 - i * .32]);
	for (const s of [-1, 1]) {
		h.add('dark', rbox(.62, .92, 6.5, .3), [s * 1.52, .56, 0]); for (let i = 0; i < 6; i++) { h.add('rust', cyl(.4, .4, .16, 14), [s * 1.79, .46, -2.35 + i * .94], [0, 0, HALF]); h.add('dark', cyl(.14, .14, .2, 8), [s * 1.8, .46, -2.35 + i * .94], [0, 0, HALF]); }
		for (let i = 0; i < 5; i++) h.add('iron', rbox(.07, .5, 1.14, .03), [s * 1.88, 1.14, -2.5 + i * 1.22], [0, 0, s * .06]); // skirts
		h.add('fire', box(.26, .1, .05), [s * 1.2, 1.28, 3.42]); h.add('rust', rbox(.5, .3, .9, .06), [s * 1.45, 1.63, -.6]);
	}
	t.add('iron', rbox(2.5, .62, 2.7, .16), [0, .38, -.15]); for (const s of [-1, 1]) { t.add('iron', rbox(.75, .56, 1.7, .1), [s * .95, .37, .95], [0, s * -.42, 0]); t.add('rust', cyl(.07, .07, .34, 8), [s * 1.32, .6, .2], [-.7, 0, s * -.5]); t.add('rust', cyl(.07, .07, .34, 8), [s * 1.32, .6, -.05], [-.7, 0, s * -.5]); }
	t.add('rust', rbox(2.3, .44, .8, .08), [0, .4, -1.75]); t.add('dark', cyl(.36, .38, .14, 16), [-.55, .75, -.3]); t.add('dark', cyl(.3, .32, .1, 16), [.6, .73, -.2]); t.add('dark', rbox(.3, .26, .4, .05), [.62, .88, .35]); t.add('dark', cyl(.03, .035, 1.05, 8), [.62, .95, .95], [HALF, 0, 0]); t.add('dark', cyl(.012, .02, 1.7, 5), [-1, 1.5, -1.6], [-.12, 0, 0]);
	b.add('rust', rbox(.72, .46, .6, .1), [0, 0, 1.5]); b.add('iron', cyl(.1, .12, 4.1, 14), [0, 0, 3.7], [HALF, 0, 0]); b.add('iron', cyl(.17, .17, .6, 14), [0, 0, 3.6], [HALF, 0, 0]); b.add('dark', cyl(.15, .15, .34, 14), [0, 0, 5.75], [HALF, 0, 0]);
	const T = new THREE.Group(), B = new THREE.Group(); T.add(meshes(t, M), B); B.add(meshes(b, M)); B.position.y = .4; T.position.y = 1.5; g.add(meshes(h, M), T); g.userData = { T, B }; return g;
}

// c: { scene, game, cars, player(), camera, phone, tracer, shot(kind, vol, pos), boom(p, r), hurt(d, shot, from), knock(t), suit(), toast, noise, smoke, flame, crime, blocked() }
export function createArmy(c) {
	const { scene, game, cars } = c, units = [], pool = { tank: [], heli: [], jet: [] }, shots = [], back = { tank: 0, heli: 0, jet: 0 }, few = n => Math.round(c.phone ? n * .5 : n);
	let on = false, fx = null, M = null, foes = [], seen = false, comeT = 0, crushT = 0, told = 0;
	const at = () => { const p = c.player(); return game.ride?.air ? game.ride.pos : p.car ? p.car.pos : p.pos; }, vel = () => { const p = c.player(); return game.ride?.air ? game.ride.vel || ZERO : p.car ? v5.set(p.car.vel.x, 0, p.car.vel.y) : p.vel || ZERO; };
	const ZERO = new V3(), v1 = new V3(), v2 = new V3(), v3 = new V3(), v4 = new V3(), v5 = new V3(), eye = new V3();
	const chest = () => eye.copy(at()).setY(at().y + (c.player().car || game.ride?.air ? .8 : 1.1)), high = () => { const p = at(); return p.y - groundY(p.x, p.z) > 14; };
	const clear = (a, b) => { v4.copy(b).sub(a); const l = v4.length(); return l < 3 || raySolids(a, v4.divideScalar(l), l) >= l - 2; };
	const near = p => clamp(1 - p.distanceTo(c.camera.position) / 420, 0, 1);

	// ---------------------------------------------------------------- coming and going
	function add(kind) {
		const K = ARMY[kind], p = at(), u = { kind, K, hp: K.hp, st: 'live', t: 0, cd: 2 + R() * 2, mg: 1, yaw: 0, v: 0, look: R() * .3, sees: false, vel: new V3() };
		if (kind === 'tank') {
			const L = []; for (const far of [230, 420]) if (!L.length) for (const [i, j] of NODES) { const d = Math.hypot(RX[i] - p.x, RZ[j] - p.z); if (d > 110 && d < far && Math.abs(groundY(RX[i], RZ[j])) < 1.5 && !units.some(q => q.kind === 'tank' && Math.hypot(q.pos.x - RX[i], q.pos.z - RZ[j]) < 25)) L.push([i, j]); }
			if (!L.length) return false; const n = L[R() * L.length | 0]; u.node = n; u.pos = new V3(RX[n[0]], 0, RZ[n[1]]); u.yaw = Math.atan2(p.x - u.pos.x, p.z - u.pos.z);
		} else { const a = R() * 6.28, d = kind === 'jet' ? 950 : 380; u.pos = new V3(p.x + Math.sin(a) * d, Math.max(p.y, 0) + (kind === 'jet' ? 150 : 60), p.z + Math.cos(a) * d); u.yaw = a + Math.PI; u.ang = a; u.mode = 'in'; }
		u.m = pool[kind].pop() || (kind === 'tank' ? tankModel(M ||= materials({ iron: 0x59613f, rust: 0x464c33, fire: [2.4, 2.1, 1.5] })) : makeMilitary(kind === 'jet' ? 'fa50' : 'ah64', kind === 'jet' ? '#5d6668' : '#4b5339'));
		const q = u.m.userData.parts; if (q) { for (const l of q.legs) l.visible = false; if (q.flame) q.flame.visible = true; } if (u.m.userData.T) { u.m.userData.T.position.set(0, 1.5, 0); u.m.userData.T.rotation.set(0, 0, 0); }
		u.m.rotation.set(0, 0, 0); u.m.rotation.order = 'YXZ'; scene.add(u.m);
		u.f = { foe: true, pos: new V3(), vel: u.vel, r: K.r, name: K.name, hp: K.hp, maxHp: K.hp, dead: false, mob: true, hostile: 99, threat: 3, fall: 0, unit: u, model: { visible: true, userData: {} } };
		units.push(u); place(u); return true;
	}
	function drop(u) { u.f.dead = true; u.m.removeFromParent(); pool[u.kind].push(u.m); if (u.line) { fx?.off(u.line); u.line = null; } units.splice(units.indexOf(u), 1); }
	function place(u) { u.m.position.copy(u.pos); u.m.rotation.y = u.yaw; u.f.pos.copy(u.pos); if (u.kind === 'tank') u.f.pos.y += 1.3; else if (u.kind === 'heli') u.f.pos.y += 1.6; }

	// ---------------------------------------------------------------- what they fire
	const suited = () => c.suit().on; // somebody that fast is met with faster shots that home in
	const strength = shot => { const s = c.suit(); return s.on ? SUIT[shot ? 1 : 0] * (s.kill ? KILLING : 1) : 1; };
	function hit(d, from, shot) { const p = c.player(); if (p.dead || game.hiding || game.inside) return; d *= strength(shot); if (p.car && !game.ride) { p.car.health = Math.max(0, p.car.health - d * .5 * (p.car.V.armorK || 1)); d *= .35; } c.hurt(d, shot && !p.car, from); }
	function fire(kind, p, dir, o) { const m = fx.thing('shell'); if (kind !== 'shell') m.scale.setScalar(.5); shots.push({ kind, m, p: p.clone(), v: dir.clone().multiplyScalar(o.sp), t: 0, last: 5, ...o, v0: o.sp, from: p.clone() }); fx.point(m, p, dir); }
	function burst(s) {
		c.boom(s.p.clone(), s.r); const q = chest(), d = Math.max(0, s.p.distanceTo(q) - 1); if (d < s.r) { hit(s.d * (1 - d / s.r * .75), s.from, false); if (!c.player().car && !game.ride && !c.suit().on && d < s.r * .6) c.knock(1.6); }
		for (const o of cars) if (o !== c.player().car && !o.wrecked && !o.owned && Math.abs(o.pos.x - s.p.x) < s.r && Math.abs(o.pos.z - s.p.z) < s.r) { o.health = Math.max(12, o.health - 40); const k = 5 / Math.max(1, o.pos.distanceTo(s.p)); o.vel.x += (o.pos.x - s.p.x) * k; o.vel.y += (o.pos.z - s.p.z) * k; }
		c.scare(s.p, s.r * 4);
	}
	function fly(dt) {
		for (let i = shots.length - 1; i >= 0; i--) {
			const s = shots[i]; s.t += dt; const q = chest();
			if (s.turn && s.t > .25 && !game.trail) { v1.copy(q).sub(s.p); const a = s.v.angleTo(v1); if (a > 1.5) s.turn = 0; else if (a > .002) s.v.normalize().lerp(v1.normalize(), Math.min(1, s.turn * dt / a)).normalize().multiplyScalar(s.v0); }
			const l = s.v.length() * dt; v2.copy(s.v).normalize(); let end = s.t > s.last;
			// the closest it comes to the player within this step
			v1.copy(q).sub(s.p); const k = clamp(v1.dot(v2), 0, l), close = v3.copy(s.p).addScaledVector(v2, k).distanceTo(q); if (close < (game.ride?.air || suited() && high() ? 5 : 1.8) && !game.hiding) { s.p.addScaledVector(v2, k); end = true; }
			else { const w = raySolids(s.p, v2, l + .2); if (w < l) { s.p.addScaledVector(v2, Math.max(0, w - .2)); end = true; } else { s.p.addScaledVector(v2, l); const y = groundY(s.p.x, s.p.z); if (s.p.y < y + .15) { s.p.y = y + .15; end = true; } } }
			if (end) { fx.off(s.m); shots.splice(i, 1); burst(s); continue; }
			fx.point(s.m, s.p, s.v); if ((s.puff = (s.puff || 0) - dt) <= 0) { s.puff = c.phone ? .07 : .035; c.smoke(s.p, 0x9a9890, .5, .5); }
		}
	}
	function gun(u, from, chance, d, vol) { const q = chest(); v1.copy(q).add(v2.set((R() - .5) * 1.4, (R() - .5) * 1.2, (R() - .5) * 1.4)); c.tracer(from, v1.clone()); c.shot('rifle', vol * near(from), from); if (R() < chance) hit(d, from, true); }

	// ---------------------------------------------------------------- tank
	function tank(u, dt, T, hot) {
		const D = u.m.userData, dx = T.x - u.pos.x, dz = T.z - u.pos.z, d = Math.hypot(dx, dz); let gx = T.x, gz = T.z, want = 13;
		if (on && u.sees && d < 48) want = d < 22 ? -5 : 0;
		else { let N = u.node; if (Math.hypot(RX[N[0]] - u.pos.x, RZ[N[1]] - u.pos.z) < 5) N = u.node = on ? nextHop(N, T.x, T.z) : nextHop(N, u.pos.x * 2 - T.x, u.pos.z * 2 - T.z); if (!(on && u.sees && d < 75)) { gx = RX[N[0]]; gz = RZ[N[1]]; } }
		const dir = Math.atan2(gx - u.pos.x, gz - u.pos.z), off = Math.abs(wrap(dir - u.yaw)); u.yaw = turn(u.yaw, dir, 1.3 * dt); if (off > .5 && want > 0) want = 2.5; u.v += clamp(want - u.v, -9 * dt, 6 * dt);
		const s = Math.sin(u.yaw), k = Math.cos(u.yaw); v1.set(s * Math.sign(u.v || 1), 0, k * Math.sign(u.v || 1)); v2.set(u.pos.x, u.pos.y + 1.6, u.pos.z);
		if (Math.abs(u.v) > .3 && raySolids(v2, v1, 5) < 4) { u.v = 0; if ((u.stuck = (u.stuck || 0) + dt) > 1.5) { u.stuck = 0; let b = 1e9; for (const n of NODES) { const q = Math.hypot(RX[n[0]] - u.pos.x, RZ[n[1]] - u.pos.z); if (q < b) { b = q; u.node = n; } } u.pos.set(u.pos.x + (RX[u.node[0]] - u.pos.x) * .2, u.pos.y, u.pos.z + (RZ[u.node[1]] - u.pos.z) * .2); } }
		for (const q of units) if (q !== u && q.kind === 'tank' && q.st === 'live') { const x = u.pos.x - q.pos.x, z = u.pos.z - q.pos.z, l = Math.hypot(x, z); if (l < 8 && l > .01) { u.pos.x += x / l * dt * 3; u.pos.z += z / l * dt * 3; } }
		u.pos.x += s * u.v * dt; u.pos.z += k * u.v * dt; const y0 = groundY(u.pos.x + s * 2.6, u.pos.z + k * 2.6), y1 = groundY(u.pos.x - s * 2.6, u.pos.z - k * 2.6); u.pos.y += ((y0 + y1) / 2 - u.pos.y) * Math.min(1, dt * 9); u.vel.set(s * u.v, 0, k * u.v);
		u.pitch = (u.pitch || 0) + (Math.atan2(y1 - y0, 5.2) - (u.kick || 0) * .05 - (u.pitch || 0)) * Math.min(1, dt * 8); u.kick = Math.max(0, (u.kick || 0) - dt * 3); place(u); u.m.rotation.x = u.pitch;
		// the turret and the barrel
		const q = chest(), Y = u.pos.y + 1.9, look = on && (u.sees || d < 90 && !game.trail) ? Math.atan2(q.x - u.pos.x, q.z - u.pos.z) : u.yaw; u.head = turn(u.head ?? u.yaw, look, 1.5 * dt); D.T.rotation.y = wrap(u.head - u.yaw);
		const up = on && u.sees ? Math.atan2(q.y - Y, Math.max(4, d)) : .03; u.up = turn(u.up || 0, clamp(up, -.14, 1.1), .9 * dt); D.B.rotation.x = -u.up; D.B.position.z = -(u.kick || 0) * .5;
		const ch = Math.cos(u.up), aim = v3.set(Math.sin(u.head) * ch, Math.sin(u.up), Math.cos(u.head) * ch), mouth = v2.set(u.pos.x, Y, u.pos.z).addScaledVector(aim, 6), ready = Math.abs(wrap(look - u.head)) < .06 && Math.abs(up - u.up) < .08;
		if (u.load > 0) { // aiming: a red line, then the shot
			u.load -= dt; if (u.line) fx.lay(u.line, mouth, aim, Math.min(d, 160), .035);
			if (u.load <= 0) { if (u.line) { fx.off(u.line); u.line = null; } if (hot) { const sp = suited() ? 280 : 150, w = v1.copy(vel()).multiplyScalar(Math.min(.8, q.distanceTo(mouth) / sp) * (suited() ? 1 : .7)).add(q).sub(mouth).normalize(); if (w.dot(aim) < .8) w.copy(aim); fire('shell', mouth, w, { sp, r: suited() ? 9 : 7, d: DMG.shell, turn: suited() ? .5 : 0 }); u.kick = 1; c.shot('tank', near(mouth), mouth); c.flame(mouth.clone(), 1.6, .25, aim.clone().multiplyScalar(4), 0xffb060); } }
		} else if (hot && u.sees && ready && d < 190 && (u.cd -= dt) <= 0) { u.cd = 3.8 + R() * 1.6; u.load = 1; u.line = fx.aimLine(); }
		if (hot && u.sees && d < 85 && (u.mg -= dt) <= 0) { u.n = ((u.n || 0) + 1) % 7; u.mg = u.n ? .13 : 1.8 + R(); gun(u, mouth.clone().setY(Y + .9), high() ? .1 : .2, DMG.mg, .7); }
		if (on && d > 460) drop(u);
	}
	function crush() { // nothing on the road stops a tank; whoever stands in its way is pushed aside
		const p = c.player();
		for (const u of units) if (u.kind === 'tank') {
			for (const o of cars) { const x = o.pos.x - u.pos.x, z = o.pos.z - u.pos.z, l = Math.hypot(x, z); if (l > 4.4 || Math.abs(o.pos.y - u.pos.y) > 3) continue; const k = (4.4 - l) / Math.max(l, .3); o.pos.x += x * k * .5; o.pos.z += z * k * .5; o.vel.x += x * k * 1.4; o.vel.y += z * k * 1.4; if (Math.abs(u.v) > 3 && u.st === 'live' && o !== p.car && !o.owned && !o.wrecked) o.health = Math.max(20, o.health - 25); }
			if (!p.car && !game.ride) { const x = p.pos.x - u.pos.x, z = p.pos.z - u.pos.z, s = Math.sin(u.yaw), k = Math.cos(u.yaw), a = x * s + z * k, b = x * k - z * s; if (Math.abs(a) < 3.9 && Math.abs(b) < 2.3 && p.pos.y < u.pos.y + 2.2) { const w = (b < 0 ? -2.3 : 2.3) - b; p.pos.x += k * w; p.pos.z -= s * w; if (u.v > 6) { hit(14, u.pos, false); if (!c.suit().on) c.knock(1.4); } } }
		}
	}

	// ---------------------------------------------------------------- attack helicopter
	function heli(u, dt, T, hot) {
		const w = u.m.userData; w.rotor.rotation.y += dt * 34; w.tail.rotation.x += dt * 44; u.ang += dt * .28 * (u.way ||= R() < .5 ? -1 : 1);
		const y = groundY(T.x, T.z) + 40, to = on ? v1.set(T.x + Math.sin(u.ang) * 62, Math.max(y, high() ? T.y + 6 : y), T.z + Math.cos(u.ang) * 62) : v1.set(u.pos.x + (u.pos.x - T.x), 150, u.pos.z + (u.pos.z - T.z));
		v2.copy(to).sub(u.pos); const far = v2.length(), sp = Math.min(on ? suited() ? 160 : 70 : 60, far * 1.1); v2.setLength(sp); u.vel.lerp(v2, 1 - Math.exp(-(suited() ? 3 : 1.6) * dt)); u.pos.addScaledVector(u.vel, dt); u.pos.y = Math.max(u.pos.y, groundY(u.pos.x, u.pos.z) + 12);
		const q = chest(), face = on && far < 260 ? Math.atan2(q.x - u.pos.x, q.z - u.pos.z) : Math.atan2(u.vel.x, u.vel.z); u.yaw = turn(u.yaw, face, 1.8 * dt); place(u);
		const f = u.vel.x * Math.sin(u.yaw) + u.vel.z * Math.cos(u.yaw), sd = u.vel.x * Math.cos(u.yaw) - u.vel.z * Math.sin(u.yaw); u.m.rotation.x = .1 + clamp(f * .006, -.25, .3); u.m.rotation.z = clamp(-sd * .008, -.35, .35);
		if (on && far > 700) { drop(u); return; }
		if (!hot || !u.sees || Math.abs(wrap(face - u.yaw)) > .25) return; const nose = v3.set(u.pos.x + Math.sin(u.yaw) * 4, u.pos.y + .8, u.pos.z + Math.cos(u.yaw) * 4);
		if ((u.mg -= dt) <= 0) { u.n = ((u.n || 0) + 1) % 11; u.mg = u.n ? .09 : 1.7 + R(); gun(u, nose.clone(), .2, DMG.mg, .8); }
		if ((u.cd -= dt) <= 0) { u.salvo = (u.salvo || 0) + 1; u.cd = u.salvo % 3 ? .28 : 5 + R() * 2; const s = u.salvo % 2 ? 1.6 : -1.6; nose.x += Math.cos(u.yaw) * s; nose.z -= Math.sin(u.yaw) * s; nose.y += .4; fire('rocket', nose, v1.copy(vel()).multiplyScalar(.45).add(q).sub(nose).add(v2.set((R() - .5) * 5, 0, (R() - .5) * 5)).normalize(), { sp: suited() ? 230 : 95, r: suited() ? 7 : 4.6, d: DMG.rocket, turn: suited() ? 1.6 : 0 }); c.shot('rocket', near(nose) * .7, nose); }
	}

	// ---------------------------------------------------------------- jets: a run at the player, straight on, a wide turn and back again
	function jet(u, dt, T, hot) {
		const q = chest(), d = Math.hypot(T.x - u.pos.x, T.z - u.pos.z), S = suited() && high(), V = S ? 250 : 165, to = Math.atan2(T.x - u.pos.x, T.z - u.pos.z), off = Math.abs(wrap(to - u.yaw)); let rate = 0;
		if (!on) u.mode = 'out'; else if (u.mode === 'in' && (d < 110 || d < 420 && off > 1.2)) { u.mode = 'out'; u.t = 3.2 + R() * 1.6; u.fired = 0; } else if (u.mode === 'out' && (u.t -= dt) <= 0) u.mode = 'in';
		if (u.mode === 'in') { const w = clamp(wrap(to - u.yaw), -(S ? 1.3 : .62) * dt, (S ? 1.3 : .62) * dt); u.yaw += w; rate = w / dt; }
		const low = high() ? Math.max(T.y + 12, groundY(T.x, T.z) + 70) : groundY(u.pos.x, u.pos.z) + (d < 500 ? 85 : 130), vy = clamp((low + (on ? 0 : 300) - u.pos.y) * (S ? 1 : .5), S ? -150 : -38, S ? 150 : 45);
		u.vel.set(Math.sin(u.yaw) * V, vy, Math.cos(u.yaw) * V); u.pos.addScaledVector(u.vel, dt); place(u); u.roll = (u.roll || 0) + (clamp(-rate * 1.9, -1.2, 1.2) - (u.roll || 0)) * Math.min(1, dt * 3); u.m.rotation.x = -Math.atan2(vy, V); u.m.rotation.z = u.roll;
		if (u.mode === 'in' && d < 420 && !u.roar) { u.roar = true; c.noise(.28, 'lowpass', 900, 2.6, .4); } if (u.mode === 'out') u.roar = false;
		if (!hot || u.mode !== 'in' || off > .3) return;
		if (d < 520 && u.sees && (u.fired || 0) < (suited() ? 4 : 2) && (u.cd -= dt) <= 0) { u.cd = .35; u.fired = (u.fired || 0) + 1; const m = v1.set(u.pos.x + Math.cos(u.yaw) * (u.fired % 2 ? 3 : -3), u.pos.y - 1.4, u.pos.z - Math.sin(u.yaw) * (u.fired % 2 ? 3 : -3)).clone(); fire('missile', m, v2.copy(q).sub(m).normalize(), { sp: suited() ? 300 + vel().length() * .8 : 175, r: suited() ? 9 : 6, d: DMG.missile, turn: (high() ? 1.1 : .55) * (suited() ? 3 : 1), last: 6 }); c.shot('rocket', near(m), m); if (!told) { told = 1; c.toast('✈️ 전투기가 미사일을 쐈어요! 급하게 꺾거나 건물 뒤로 피하세요'); } }
		if (d < 340 && d > 100) { // the cannon: hits walk up the ground and over the player
			if ((u.gunT = (u.gunT || 0) - dt) > 0) return; u.gunT = c.phone ? .1 : .07; const nose = v3.copy(u.pos).setY(u.pos.y - .5);
			if (high()) { c.tracer(nose.clone(), q.clone().add(v1.set((R() - .5) * 5, (R() - .5) * 5, (R() - .5) * 5))); if (u.sees && R() < .07) hit(DMG.cannon, u.pos, true); }
			else { const e = (d - 190) * .55, p = v1.set(q.x - Math.sin(to) * e + (R() - .5) * 3, 0, q.z - Math.cos(to) * e + (R() - .5) * 3); p.y = groundY(p.x, p.z) + .1; c.tracer(nose.clone(), p.clone()); c.spark(p, new V3((R() - .5) * 4, 5, (R() - .5) * 4)); if (u.sees && p.distanceTo(at()) < 2.6) hit(DMG.cannon, u.pos, true); }
			if ((u.sh = (u.sh || 0) + 1) % 2) c.shot('cannon', near(u.pos), u.pos);
		}
	}

	// ---------------------------------------------------------------- being hit
	const ball = (o, d, p, r, max) => { v1.copy(p).sub(o); const b = v1.dot(d), k = v1.lengthSq() - b * b; if (k > r * r) return max; const h = Math.sqrt(r * r - k), t = b - h; return t > 0 ? t : b + h > 0 ? 0 : max; };
	function ray(o, d, max) { let t = max, f = null; for (const q of foes) { const k = ball(o, d, q.pos, q.r, t); if (k < t) { t = k; f = q; } } return f ? { t, foe: f } : null; }
	function hurt(f, dmg) {
		const u = f.unit; if (!u || f.dead || !(dmg > 0)) return; const s = c.suit(); if (s.on) dmg /= s.kill ? TOUGHER : TOUGH; else if (u.kind === 'tank' && dmg < 90) dmg *= ARMOUR;
		f.hp = u.hp -= dmg; game.hitMark = .15; if (R() < .15) c.crime(.2);
		if (u.hp > 0) return; f.hp = 0; f.dead = true; u.st = 'dead'; u.t = 0; back[u.kind] = game.time + u.K.back * (s.on ? .5 : 1); if (u.line) { fx.off(u.line); u.line = null; } u.spin = (R() - .5) * 5; if (u.kind === 'tank') u.pop = 9; c.boom(f.pos.clone(), u.kind === 'tank' ? 9 : 7); c.toast(`💥 ${u.K.name} 격파!`);
	}
	function dying(u, dt) {
		u.t += dt; if ((u.puff = (u.puff || 0) - dt) <= 0) { u.puff = c.phone ? .16 : .08; v1.copy(u.pos).setY(u.pos.y + 1.6); c.smoke(v1, 0x2a2826, 1.6, 1.4); if (u.kind !== 'tank' || u.t < 4) c.flame(v1.clone(), 1.4, .5, new V3((R() - .5) * 2, 2.5, (R() - .5) * 2), 0xff8a2a); }
		if (u.kind === 'tank') { const T = u.m.userData.T; u.pop -= 20 * dt; T.position.y = Math.max(.7, T.position.y + u.pop * dt); if (T.position.y > .75) { T.rotation.x += u.spin * dt; T.rotation.z += u.spin * .6 * dt; T.position.x += dt * 1.6; } return u.t > 9; }
		u.vel.y -= 16 * dt; u.vel.x *= 1 - .25 * dt; u.vel.z *= 1 - .25 * dt; u.pos.addScaledVector(u.vel, dt); u.yaw += u.spin * dt * .6; place(u); u.m.rotation.z += u.spin * dt; u.m.rotation.x = clamp(u.m.rotation.x + dt * .5, -1, 1.2); const y = groundY(u.pos.x, u.pos.z); v2.copy(u.vel).normalize();
		if (u.pos.y <= y + 1 || raySolids(u.pos, v2, 6) < 5) { c.boom(u.pos.clone().setY(Math.max(u.pos.y, y + .5)), 9); return true; } return u.t > 12;
	}

	// ---------------------------------------------------------------- every step. stars: how many now. Says whether any of them sees the player
	function update(dt, stars) {
		const was = on; on = stars >= 6 && !c.blocked() && game.time > (game.dispatchAt || 0);
		if (on && !was) { fx ||= createRaidFx(scene, groundY, few); comeT = 7; c.toast('🪖 군대 출동! 전차와 공격 헬기, 전투기가 오고 있어요'); for (let i = 0; i < 3; i++) setTimeout(() => c.tone(330, .7, 'sawtooth', .05), i * 900); }
		if (!on && !units.length && !shots.length) { if (fx) { fx.free(); fx = null; foes = []; } return false; }
		if (on && (comeT -= dt) <= 0) { comeT = 1.6; for (const k in ARMY) if (units.filter(u => u.kind === k && u.st === 'live').length < ARMY[k].n[c.phone ? 1 : 0] && game.time > back[k] && add(k)) break; }
		const p = at(), T = v5b.copy(p); if (game.trail) T.set(game.trail.x, groundY(game.trail.x, game.trail.z), game.trail.z); const dead = c.player().dead, hot = on && !dead && !game.hiding && !game.inside; seen = false; foes = [];
		for (const u of [...units]) {
			if (u.st === 'dead') { if (dying(u, dt)) drop(u); continue; }
			if ((u.look -= dt) <= 0) { u.look = .3 + R() * .1; v3.copy(u.f.pos); if (u.kind === 'tank') v3.y += .9; const l = v3.distanceTo(p); u.sees = hot && l < (u.kind === 'tank' ? 190 : u.kind === 'heli' ? 230 : 560) && clear(v3, chest()); }
			if (u.sees && u.f.pos.distanceTo(p) < (u.kind === 'jet' ? 220 : 150)) seen = true;
			(u.kind === 'tank' ? tank : u.kind === 'heli' ? heli : jet)(u, dt, T, hot);
			if (!on && u.pos.distanceTo(c.camera.position) > (u.kind === 'tank' ? 90 : 420)) drop(u); else if (!u.f.dead) foes.push(u.f);
		}
		if ((crushT -= dt) <= 0) { crushT = .033; crush(); }
		fly(dt); fx?.tick(dt); return seen;
	}
	const v5b = new V3();
	function clearAll() { for (const u of [...units]) drop(u); for (const s of shots) fx?.off(s.m); shots.length = 0; foes = []; on = false; }
	return { update, ray, hurt, clear: clearAll, get foes() { return foes; }, get units() { return units; }, get shots() { return shots; } };
}
