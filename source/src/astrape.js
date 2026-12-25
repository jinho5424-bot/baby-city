// 아스트라페 (beta, super developer only): what the suit does. How it looks is in nanosuit.js, its lightning and grains in nanofx.js,
// the helmet view in astrahud.js. Two stores: energy drives flight and everything made of light, grains (GRAIN) are what shields, drones,
// blades and repairs are formed from; both come back by themselves.
// Other players without the code still see the suit: state in m.as (net()), attacks as events { t: 'av', k }.
import { SUITS } from './custom.js';
import * as THREE from 'three';
import { createSuit, NAME, CORE, GRAIN, ID, FULL } from './nanosuit.js';
import { createArcs, createGrains, createFlow, createKit, createTrails } from './nanofx.js';
import { createHelmet } from './astrahud.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), R = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, arr = p => [r1(p.x), r1(p.y), r1(p.z)];
const vec = a => { const q = Array.isArray(a) && a.length === 3 ? a.map(Number) : []; return q.length === 3 && q.every(Number.isFinite) ? new V3(...q) : null; };
const VIOLET = 0x9a5cff;

// every skill: key (as in the game's key set, '' for a mouse button), what the key is called, name, short name for a round button, energy, grains, seconds until it is ready again
export const SKILLS = {
	shot: ['', '좌클릭', '번개탄', '번개탄', 1.8, 0, .16], ray: ['', '우클릭', '합류 광선', '광선', 1.2, 0, .09], spear: ['e', 'E', '번개 창', '번개 창', 12, 6, 1.1], blade: ['q', 'Q', '입자 칼날', '칼날', 2, 2, .32],
	dash: ['x', 'X', '번개 대시', '대시', 9, 0, 1.8], rocket: ['1', '1', '플라즈마 로켓', '로켓', 8, 3, 1], swarm: ['2', '2', '유도탄 떼', '유도탄', 6, 9, 2.8], emp: ['3', '3', '전자기 파동', '전자기파', 14, 0, 3.5],
	chain: ['4', '4', '입자 사슬', '사슬', 3, 5, 1.6], sky: ['5', '5', '낙뢰', '낙뢰', 22, 0, 5], burst: ['6', '6', '충격 폭발', '폭발', 20, 0, 4.2],
	bubble: ['b', 'B', '전방위 방패', '전방위', 4, 16, 1], nano: ['n', 'N', '입자 방패', '입자 방패', 2, 20, 1], front: ['h', 'H', '전방 방패', '전방', 4, 18, 1],
	drone: ['7', '7', '드론 만들기', '드론+', 0, 22, .8], mode: ['8', '8', '드론 자동·원격', 'AI·원격', 0, 0, .4], repair: ['9', '9', '수리 (꾹)', '수리', 0, 5, .28],
};
const SHIELD = { bubble: 220, nano: 160, front: 280 };
// damage to other players: about what the town's guns do, so nobody is gone in one go
const PVP = { shot: 9, ray: 5, spear: 55, rocket: 42, swarm: 11, emp: 10, chain: 18, sky: 95, burst: 45, blade: 38, dash: 26, drone: 7, land: 15 };

export function createAstrape(c) {
	// c: boomCtx plus { mobile, free(): on foot and outdoors, move(): { f, s, run }, floorAt(x, z, y), roof(p, r), prepare(p), bounds: { x0, x1, z0, z1 }, impact(h, d, dmg), hitFx(kind), scare(p, r), noise(...), thunder(), body(p): avatar and vest, el: the layer the helmet draws on, thunder(), save() }
	const { S, keys, pressed, mouse, game, scene, camera, cars, npcs } = c, mob = c.mobile, me = () => c.player();
	const right = () => !!(S.admin && S.superDev), want = () => right() && S.devSuit === ID;
	if (S.devSuit && S.devSuit !== ID && !SUITS.some(q => q[0] === S.devSuit)) S.devSuit = ID; // a save from an earlier test version of the suit

	// ---------------------------------------------------------------- shared pictures, made the first time anybody wears one
	let arcs = null, kit = null, flow = null, helmet = null;
	const gfx = () => { if (!arcs) { arcs = createArcs(scene, mob ? 260 : 620); kit = createKit(scene, arcs, mob); flow = createFlow(scene, mob ? 170 : 520); } return kit; };
	const few = n => Math.round(mob ? n * .4 : n);

	// one body in the suit: the player, or somebody online
	function wearer(h) {
		gfx(); const w = { h, suit: createSuit(h, c.AS), front: 0, grains: null, disc: null, dome: null, trail: null, light: kit.pool(), kd: 0, kb: 0, drones: [] };
		w.bone = (n, o = new V3()) => w.suit.boneAt(n, o); w.spot = () => { const A = w.suit.body; if (!A) return h.position.clone().add(new V3((R() - .5) * .4, .3 + R() * 1.4, (R() - .5) * .3)); const t = A.all[R() * A.all.length | 0], m = new THREE.Matrix4(); return t[0].clone().applyMatrix4(w.suit.world(t[3], m)); }; // a place anywhere on the body
		// v: { on, fly, thrust, sweep, charge, shield, pos, yaw, pitch, bank, fp, seen }
		w.show = (v, time, dt) => {
			const f0 = w.front; w.front = v.on ? Math.min(FULL, w.front + dt * 1.15) : Math.max(0, w.front - dt * 1.5); const f = w.front;
			if (!h.userData.rig && (v.fly || w.tilted)) { // the simple body has no clips: it is laid into the air stream here, about its hips
				const u = h.userData, k = v.sweep || 0, a = v.fly ? v.lie || 0 : 0; w.tilted = v.fly; h.rotation.set(a, v.face, v.fly ? v.roll || 0 : 0, 'YXZ'); h.position.copy(v.pos); if (v.fly) { h.position.y += .98; h.position.sub(new V3(0, .98, 0).applyQuaternion(h.quaternion)); u.hips.rotation.set(0, 0, 0); u.spine.rotation.set(-.12 * k, 0, 0); u.head.rotation.set(-a * .6, 0, 0); for (const [x, S_] of [[1, 'L'], [-1, 'R']]) { u['hip' + S_].rotation.set(x > 0 ? -.35 * (1 - k) : .12, 0, 0); u['knee' + S_].rotation.set((x > 0 ? .6 : .2) * (1 - k) + .06, 0, 0); u['foot' + S_].rotation.set(.5, 0, 0); u['sh' + S_].rotation.set(lerp(.25, .5, k), 0, -x * lerp(.55, .22, k)); u['el' + S_].rotation.set(lerp(-.4, -.1, k), 0, 0); } h.updateMatrixWorld(true); }
			}
			if (v.seen) w.suit.update({ R: f, charge: v.charge, thrust: v.fly ? v.thrust : 0, open: v.fly ? 1 : v.ready || 0, sweep: v.sweep || 0, time, dt, bank: v.bank || 0, wet: c.rain() });
			const moving = f > 0 && (f !== f0) && v.seen && !v.fp; if (moving) (w.grains ||= createGrains(scene, mob ? 260 : 900)).show(w.suit, f, v.on, time); else w.grains?.hide();
			{ const g = c.floorAt(v.pos.x, v.pos.z, v.pos.y + .3), up = Math.max(0, v.pos.y - g), k = f / FULL * (.08 + .13 * v.charge + (v.fly ? .55 * v.thrust * Math.exp(-up * .35) : 0)) * (.45 + .35 * c.night()) * Math.exp(-up * .12); w.light.set(v.pos, g, v.seen || v.fp ? k : 0, 1.9 + (v.fly ? 1.2 + up * .25 : 0)); } // light on the ground
			if (v.fly && v.seen && v.thrust > .3) { w.trail ||= createTrails(scene, 4, mob ? 16 : 28); const q = new V3(); for (let i = 0; i < 4; i++) w.trail.add(i, w.suit.finTip(i, .98, q), clamp((v.thrust - .3) * 1.1, 0, 1)); } w.trail?.tick(dt, mob ? 3.4 : 2.5);
			if (v.seen && !v.fp && f > 1) { const rate = (v.shield === 'nano' ? 26 : 0) + (v.ready ? 5 : 0) + (v.fly ? 4 : .8); if (R() < dt * rate * (mob ? .5 : 1)) { const a = w.spot(); let b = w.spot(); for (let i = 0; i < 5 && b.distanceTo(a) > .42; i++) b = w.spot(); if (b.distanceTo(a) < .5) arcs.bolt(a, b, { w: .0032, life: .14 + R() * .1, jag: .28, k: .9, forks: R() < .3 ? 1 : 0 }); } } // sparks that creep over the plates
			w.kd = clamp(w.kd + (v.shield === 'front' ? 3.2 : -4.5) * dt, 0, 1); w.kb = clamp(w.kb + (v.shield === 'bubble' ? 2.2 : -4) * dt, 0, 1);
			if (w.kd > 0 || w.disc) { const D = w.disc ||= kit.shield(), y = v.yaw, p = v.pitch || 0, d = new V3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); if (v.fp) D.g.position.copy(camera.position).addScaledVector(d, .92).addScaledVector(rightOf(d), -.44).add(new V3(0, -.42, 0)); else D.g.position.copy(v.pos).add(new V3(0, 1.25, 0)).addScaledVector(d, .78); D.g.rotation.set(-p, y, 0, 'YXZ'); D.g.scale.setScalar(v.fp ? .52 : 1.25); D.set(w.kd, time); }
			if (w.kb > 0 || w.dome) { const D = w.dome ||= kit.dome(); D.o.position.copy(v.pos).y += 1; D.o.scale.set(1.5, 1.55, 1.5); D.set(w.kb, time, dt); if (v.fp) D.o.material.uniforms.uK.value *= .999; }
		};
		w.free = () => { w.suit.dispose(); w.disc?.free(); w.dome?.free(); w.trail?.free(); w.light.free(); if (w.grains) { w.grains.mesh.removeFromParent(); w.grains.mesh.dispose(); } for (const d of w.drones) d.o.removeFromParent(); };
		return w;
	}

	// ---------------------------------------------------------------- the player's own suit
	let W = null, energy = 100, grain = 100, grainT = 0, tired = false, time = 0, castT = 9, bladeT = 9, faceT = 0, side = 0, rayT = 0, zapT = 0, beamNet = 0, warnT = 0, told = false;
	const cool = {}, later = [], shots = [], pulls = [], drones = [], alerts = [], strikes = []; let droneAI = true, focus = null, scanT = 0, marks = [], count = { people: 0, cars: 0, police: 0, threat: 0 };
	const sh = { type: null, hp: 0, max: 1 }, fly = { on: false, thrust: 0, sweep: 0, bank: 0, pitch: 0, roll: 0, boom: 0, speed: 0 }, dashS = { t: 0, d: new V3(), hit: new Set() };
	const active = () => !!W && want() && W.front > FULL * .8 && !me().dead && c.free();
	const say = t => { if (time - warnT > 1.6 || !t.startsWith('!')) { warnT = time; c.toast(t.replace(/^!/, '')); } };
	const at = (t, f) => later.push({ t, f });
	const cost = id => [S.infSuitEnergy ? 0 : SKILLS[id][4], S.infNano ? 0 : SKILLS[id][5]];
	function use(id, quiet) { // ready and paid for?
		if (cool[id] > 0) return false; const [e, g] = cost(id); if (tired && e > 0 && energy < e + 4) { if (!quiet) say('!에너지가 부족해요'); return false; }
		if (energy < e) { if (!quiet) say('!에너지가 부족해요'); return false; } if (grain < g) { if (!quiet) say(`!${GRAIN}가 부족해요`); return false; }
		energy -= e; grain -= g; if (g) grainT = 1.1; cool[id] = SKILLS[id][6]; return true;
	}
	const emit = o => { if (c.online?.on) c.online.emit({ t: 'av', ...o }); };
	const near = p => p.distanceTo(camera.position), vol = (p, far = 180) => clamp(1 - near(p) / far, 0, 1);
	function crack(v, low = 1) { if (v < .02) return; c.noise(v * .16, 'highpass', 2600 * low, .09, .7); c.tone((150 + R() * 70) * low, .09, 'sawtooth', v * .045); c.tone((1900 + R() * 1200) * low, .04, 'square', v * .012); }
	function hum(v, f0) { c.tone(f0, .28, 'triangle', v * .08); c.tone(f0 * 1.5, .22, 'sine', v * .06); }

	// ---------------------------------------------------------------- aiming and hurting
	const look = () => camera.getWorldDirection(new V3()), rightOf = d => new V3(-d.z, 0, d.x).normalize();
	function aim(max) { // from the camera, but nothing between it and the player counts
		const p = me(), { o, d } = c.aimRay(), dir = d.clone(), skip = S.view === 'first' ? .3 : Math.max(0, p.pos.clone().setY(p.pos.y + 1.4).sub(o).dot(dir) - .1), from = o.clone().addScaledVector(dir, skip), h = c.shootRay(from, dir, max), t = Math.min(h.t, max);
		return { from, dir, h, hit: h.t < max, at: from.clone().addScaledVector(dir, t) };
	}
	// where shots leave: the tips of the two upper blades, over the shoulders. In first person beside the view
	function tip(i) { if (S.view === 'first') { const d = look(); return camera.position.clone().addScaledVector(d, .9).addScaledVector(rightOf(d), i % 2 ? -.62 : .62).add(new V3(0, .42, 0)); } return W.suit.finTip(i % 2, .96, new V3()); }
	const hand = () => { if (S.view === 'first') { const d = look(); return camera.position.clone().addScaledVector(d, .7).addScaledVector(rightOf(d), .32).add(new V3(0, -.22, 0)); } return W.bone('R Hand'); };
	const guarded = r => r.s?.sp === 1 || c.friendly(r);
	const chest = o => o.car || o.air ? o.pos.clone().setY(o.pos.y + .8) : o.pos.clone().setY(o.pos.y + 1.15);
	function hurtMan(n, dmg, dir, power = 5) {
		if (n.dead) return; n.hp -= dmg; c.knock(n, dir, power); c.spark(chest(n), new V3((R() - .5) * 3, 3, (R() - .5) * 3), VIOLET); game.hitMark = .15; focus = n;
		if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); c.hitFx('kill'); } else { if (n.armed && !n.armHurt || n.cop || n.boss) n.hostile = Math.max(n.hostile || 0, 20); else n.flee = 8; c.crime(.5); c.hitFx('body'); }
	}
	function hurtCar(o, dmg) { if (o.wrecked || o === me().car) return; o.health = Math.max(0, o.health - dmg * (o.V?.armorK || 1)); o.shotByPlayer = true; game.hitMark = .15; for (let i = 0; i < 4; i++) c.spark(o.pos.clone().add(new V3((R() - .5) * 2, 1, (R() - .5) * 2)), new V3(R() - .5, R(), R() - .5).multiplyScalar(6), VIOLET); c.crime(o.police ? 1 : .3); }
	function hurtMate(r, dmg) { if (r.s?.d || guarded(r)) return; c.online.hit(r, dmg, !!r.car); game.hitMark = .15; focus = r; c.hitFx(r.car ? 'car' : 'body'); }
	function strike(a, id, dmg, power) { // whatever the aim met
		const h = a.h; if (!a.hit) return; if (h.kind === 'npc') hurtMan(h.npc, dmg, a.dir, power); else if (h.kind === 'car') hurtCar(h.car, dmg); else if (h.kind === 'remote') hurtMate(h.remote, PVP[id]); else if (h.kind === 'heli' || h.kind === 'target' || h.kind === 'prop' || id === 'shot') c.impact(h, a.dir, dmg);
	}
	function area(p, r, id, dmg, carDmg = dmg * .6, spare = null) { // everybody round a point, less towards the edge
		let any = false; const k = d => 1 - .55 * d / r;
		for (const n of npcs) { if (n.dead || spare?.has(n)) continue; const d = n.pos.distanceTo(p); if (d < r) { spare?.add(n); hurtMan(n, dmg * k(d), n.pos.clone().sub(p).setY(.5), 11 * k(d)); any = true; } }
		for (const o of cars) { if (o.wrecked || spare?.has(o)) continue; const d = o.pos.distanceTo(p); if (d < r + 1.5) { spare?.add(o); hurtCar(o, carDmg * k(Math.min(d, r))); if (o.vel) { const f = (r + 2 - d) * .9 / Math.max(d, .8); o.vel.x += (o.pos.x - p.x) * f; o.vel.y += (o.pos.z - p.z) * f; } any = true; } }
		if (game.heli && game.heli.pos.distanceTo(p) < r + 2) game.heli.hp -= dmg;
		if (c.online?.on) for (const o of c.online.remotes()) { const d = o.pos.distanceTo(p) - (o.air ? 3 : 0); if (d < r && !spare?.has(o)) { spare?.add(o); hurtMate(o, PVP[id] * k(Math.max(0, d))); } }
		c.breakAt(p, r * .6); c.scare(p, r * 4); if (any) c.crime(1);
	}
	function boomAt(p, r, big = 1) { gfx(); const g0 = c.groundY(p.x, p.z), low = p.y - g0 < 2.6; kit.flash(p, r * .62, .16 + r * .012); if (low) { kit.crack(new V3(p.x, g0 + .03, p.z), r * .62); for (let i = 0, n = mob ? 4 : 9; i < n; i++) { const a = i / n * 6.28 + R(); c.smoke(new V3(p.x + Math.sin(a) * r * .28, g0 + .25, p.z + Math.cos(a) * r * .28), 0x8d8996, .7 + r * .09, 1.1 + R() * .8); } } else c.smoke(p, 0x6f6a7c, r * .16, 1.2); kit.burst(p, r * .75, c.groundY, big); kit.ring(p.clone().setY(Math.max(p.y, c.groundY(p.x, p.z) + .15)), r, { life: .45 + r * .012, b: 1.1 }); c.glow(p, VIOLET, 160 * big); const v = vol(p, 260); if (v > .03) { crack(v, .6); c.boom(v * .55 * Math.min(1.4, big), p); } c.shake(clamp(big * .34 * (1 - near(p) / 60), 0, .5)); for (let i = 0; i < (mob ? 6 : 16); i++) c.spark(p, new V3(R() - .5, .3 + R(), R() - .5).multiplyScalar(6 + R() * 9 * big), i % 2 ? VIOLET : 0xe8d8ff); }

	// ---------------------------------------------------------------- attacks
	const A = {
		shot() { const a = aim(110), m = tip(side ^= 1); arcs.bolt(m, a.at, { w: .021, life: .15, jag: .09, forks: 2 }); if (a.hit) kit.flash(a.at, .55, .12); if (near(a.at) > 1.5) for (let i = 0; i < 3; i++) c.spark(a.at, a.dir.clone().multiplyScalar(-3).add(new V3(R() - .5, R(), R() - .5).multiplyScalar(5)), VIOLET); c.glow(a.at, VIOLET, 40); strike(a, 'shot', 85, 4); crack(.8); faceT = .5; netShot('z', m, a.at); },
		ray() { const a = aim(120), w = .016; if (a.hit) kit.flash(a.at, .5 + R() * .25, .1); for (const i of [0, 1]) arcs.bolt(tip(i), a.at, { w, life: .11, jag: .012, k: 1.15, n: 4 }); if (R() < .5) arcs.bolt(a.at, a.at.clone().add(new V3(R() - .5, R(), R() - .5).multiplyScalar(1.6)), { w: .008, life: .16 }); c.glow(a.at, VIOLET, 60); strike(a, 'ray', 42, 1.5); if ((rayT += .09) > .18) { rayT = 0; c.tone(420 + R() * 30, .2, 'sawtooth', .018); c.tone(847, .2, 'sine', .02); } faceT = .4; netShot('l', tip(0), a.at); },
		spear() { castT = 0; faceT = .8; flow.to(() => W.spot(), o => o.copy(hand()), few(70), { life: .2, area: .1, delay: .08 }); hum(.8, 190); at(.23, () => { const a = aim(180), p = hand(); kit.flash(p, .7, .14); c.shake(.12); throwIt('spear', p, a.at.clone().sub(p).normalize(), a.at); netShot('sp', p, a.at, true); }); },
		rocket() { faceT = .6; const a = aim(240), p = tip(side ^= 1); flow.to(() => W.spot(), o => o.copy(p), few(30), { life: .16, delay: .05 }); throwIt('rocket', p, a.at.clone().sub(p).normalize(), a.at); c.noise(.22, 'bandpass', 700, .5, .6); c.tone(90, .35, 'sawtooth', .05); netShot('rk', p, a.at, true); },
		swarm() {
			faceT = .9; const a = aim(60), d = a.dir, list = marks.filter(m => m.o.pos.distanceTo(me().pos) < 60 && chest(m.o).sub(a.from).normalize().dot(d) > .78 && !(m.kind === 'player' && guarded(m.o)) && !(m.kind === 'npc' && m.threat < 1 && marks.some(q => q.threat >= 2))).slice(0, 6), ends = [];
			for (let i = 0; i < 8; i++) { const T = list.length ? list[i % list.length].o : null, e = T ? chest(T) : a.at.clone().add(new V3(R() - .5, 0, R() - .5).multiplyScalar(6)); ends.push(e); at(i * .06, () => { const s = i % 2 ? 1 : -1, p = tip(i); throwIt('dart', p, look().multiplyScalar(.6).addScaledVector(rightOf(d), s * (.3 + R() * .35)).add(new V3(0, .42 + R() * .25, 0)).normalize(), e, T); c.noise(.08, 'bandpass', 1500 + R() * 600, .16, .5); }); }
			flow.to(() => W.spot(), o => o.copy(tip(0)), few(60), { life: .3 }); emit({ k: 'sw', a: arr(tip(0)), b: ends.map(arr) });
		},
		emp() { const p = me().pos.clone().add(new V3(0, 1, 0)); pulse(p); hum(1, 70); c.shake(.35); emit({ k: 'em', a: arr(p) }); for (const o of cars) if (o.pos.distanceTo(p) < 22) { hurtCar(o, 80); o.vel?.multiplyScalar(.1); } for (const n of npcs) if (!n.dead && n.pos.distanceTo(p) < 18) hurtMan(n, 60, n.pos.clone().sub(p), 3); if (c.online?.on) for (const o of c.online.remotes()) if (o.pos.distanceTo(p) < 18) hurtMate(o, PVP.emp); c.scare(p, 50); },
		chain() {
			faceT = .6; const a = aim(27), p = S.view === 'first' ? hand() : W.bone('L Hand'), T = a.h.kind === 'npc' && a.hit ? a.h.npc : a.h.kind === 'car' && a.hit ? a.h.car : a.h.kind === 'remote' && a.hit ? a.h.remote : null;
			for (let i = 0; i < 5; i++) flow.to(p, o => o.copy(p).lerp(a.at, (i + 1) / 5), few(22), { life: .16 + i * .05, area: .05, delay: .03 }); arcs.bolt(p, a.at, { w: .016, life: .3, jag: .16 }); c.noise(.12, 'bandpass', 900, .25, .5); crack(.6, .7); netShot('z', p, a.at, true);
			if (!T) return; if (a.h.kind === 'npc') { pulls.push({ n: T, t: 0, from: T.pos.clone() }); say(`${SKILLS.chain[2]}로 끌어왔어요`); } else if (a.h.kind === 'car') { const v = me().pos.clone().sub(T.pos); v.y = 0; v.normalize().multiplyScalar(9); T.vel.x += v.x; T.vel.y += v.z; hurtCar(T, 15); } else hurtMate(T, PVP.chain);
		},
		sky() { const a = aim(200), p = a.at.clone(); if (!a.hit) p.copy(me().pos).addScaledVector(new V3(a.dir.x, 0, a.dir.z).normalize(), 60); p.y = Math.max(a.hit ? p.y : -9, c.groundY(p.x, p.z)); drop(p, true); emit({ k: 'sk', a: arr(p) }); hum(.8, 95); faceT = .6; },
		burst() { const p = me().pos.clone().add(new V3(0, .9, 0)); charge(p); emit({ k: 'bu', a: arr(p) }); at(.22, () => { const q = me().pos.clone().add(new V3(0, .9, 0)); boomAt(q, 14, 1.7); area(q, 14, 'burst', 380, 300); }); },
		blade() {
			faceT = .5; castT = .3; bladeT = bladeT > 1.3 ? 0 : .02; const p = me(), f = S.view === 'first' || fly.on ? look() : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)), r = rightOf(f), o = p.pos.clone().add(new V3(0, 1.25, 0)); if (bladeT === 0) flow.to(() => W.spot(), q => q.copy(hand()), few(60), { life: .22, area: .3 });
			kit.slash(o, f, side ? 1 : -1, side ? .62 : -.55, 2.7); const e0 = o.clone().addScaledVector(f, 2.2); arcs.bolt(e0.clone().addScaledVector(r, side ? 1.4 : -1.4), e0.clone().addScaledVector(r, side ? -1.2 : 1.2).add(new V3(0, .3, 0)), { w: .012, life: .2, jag: .2, forks: 2, delay: .05 }); side ^= 1; c.noise(.2, 'bandpass', 2400, .14, .5); crack(.6, 1.3); emit({ k: 'bl', a: arr(o), b: arr(o.clone().addScaledVector(f, 2.3)) });
			const inCone = (q, reach) => { const d = q.clone().sub(p.pos), l = d.length(); return l < reach && (l < 1 || d.divideScalar(l).dot(f) > .3); };
			for (const n of npcs) if (!n.dead && inCone(n.pos, 3.8)) hurtMan(n, 160, f, 9); for (const k of cars) if (inCone(k.pos, 4.6)) hurtCar(k, 40); if (c.online?.on) for (const q of c.online.remotes()) if (inCone(q.pos, q.car ? 4.6 : 3.8)) hurtMate(q, PVP.blade); c.breakAt(o.clone().addScaledVector(f, 1.6), 1.4);
		},
		dash() { const p = me(), L = look(), m = c.move(); let d = fly.on ? L : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)); if (Math.abs(m.s) > .5 && Math.abs(m.f) < .4) d = rightOf(d).multiplyScalar(Math.sign(m.s)); Object.assign(dashS, { t: .26, d: d.clone() }); dashS.hit = new Set(); const o = p.pos.clone().add(new V3(0, 1, 0)); kit.ring(o, 3.2, { life: .35, n: d }); arcs.bolt(o, o.clone().addScaledVector(d, 11), { w: .03, life: .3, forks: 3 }); c.noise(.25, 'lowpass', 900, .3, .5); crack(.9, .6); c.shake(.25); emit({ k: 'da', a: arr(o), b: arr(o.clone().addScaledVector(d, 11)) }); },
		bubble() { raise('bubble'); }, nano() { raise('nano'); }, front() { raise('front'); },
		drone() { const p = me(), d = { p: p.pos.clone().add(new V3((R() - .5) * 2, 2.1, (R() - .5) * 2)), v: new V3(), hp: 180, cool: .6, born: 0, o: kit.drone(), i: drones.length, f: new V3(0, 0, 1) }; drones.push(d); flow.to(() => W.spot(), o => o.copy(d.p), few(110), { life: .6, area: .2, bend: .6 }); hum(.7, 330); say(`드론을 만들었어요 (${drones.length}/3)`); },
		mode() { droneAI = !droneAI; say(droneAI ? '드론 자동: 위협을 스스로 막아요' : '드론 원격: 내가 겨누는 곳을 같이 쏴요'); hum(.5, droneAI ? 440 : 330); },
		repair() { if (S.health >= 100 && !W.suit.torn && (S.energy ?? 100) >= 99) { grain = Math.min(100, grain + cost('repair')[1]); cool.repair = .6; return; } S.health = Math.min(100, S.health + 8); S.energy = Math.min(100, (S.energy ?? 100) + 7); W.suit.mend(.55); const s = W.bone('Spine2'); for (let i = 0; i < few(26); i++) { const q = W.spot(), off = q.clone().sub(me().pos); flow.to(s, o => o.copy(me().pos).add(off), 1, { life: .4, area: .02, bend: .3, delay: .1 }); } c.tone(560 + R() * 60, .1, 'sine', .035); },
	};
	let netT = 0; function netShot(k, a, b, must) { if (!must && netT > 0) return; netT = .16; emit({ k, a: arr(a), b: arr(b) }); }
	function pulse(p) { gfx(); kit.ring(p, 22, { life: .8, b: 1.5 }); kit.ring(p, 13, { life: .55 }); for (let i = 0; i < (mob ? 5 : 10); i++) { const a = i / 10 * 6.28 * (mob ? 2 : 1), q = new V3(p.x + Math.sin(a) * 14, 0, p.z + Math.cos(a) * 14); q.y = c.groundY(q.x, q.z) + .1; arcs.bolt(p, q, { w: .018, life: .35, jag: .22, forks: 1, delay: R() * .15 }); } c.glow(p, VIOLET, 200); crack(vol(p), .5); }
	function charge(p) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; arcs.bolt(new V3(p.x + Math.sin(a) * 4, p.y + 2.4, p.z + Math.cos(a) * 4), p, { w: .012, life: .2, delay: i * .012 }); } }
	function drop(p, mine) { gfx(); strikes.push({ p, t: 0, mine }); kit.ring(p.clone().add(new V3(0, .2, 0)), 16, { life: .8, b: .7 }); }
	function sky(q) { const p = q.p; if (q.soft) { boomAt(p, 14, 1.7); return; } for (let i = 0; i < (mob ? 3 : 6); i++) { const a = new V3(p.x + (R() - .5) * 26, p.y + 110 + R() * 20, p.z + (R() - .5) * 26), b = i ? new V3(p.x + (R() - .5) * 14, p.y, p.z + (R() - .5) * 14) : p; if (i) b.y = c.groundY(b.x, b.z); arcs.bolt(a, b, { w: i ? .07 : .16, life: .32 + R() * .25, k: 1.3, jag: .12, forks: i ? 1 : 4, delay: i * .035 }); } if (near(p) < 400 && !c.thunder()) c.boom(vol(p, 400), p); boomAt(p, 16, 2); if (q.mine) area(p, 16, 'sky', 450, 340); }

	// ---------------------------------------------------------------- things that fly on their own
	const FLY = { spear: { v: 150, r: 9, dmg: 320, life: 1.6 }, rocket: { v: 85, r: 9, dmg: 250, life: 3.2 }, dart: { v: 30, r: 4.5, dmg: 90, life: 2.6 } };
	function throwIt(k, p, d, to, T = null, mine = true) { gfx(); const F = FLY[k], q = { k, p: p.clone(), d: d.clone(), to: to.clone(), T, mine, t: 0, F, o: k === 'spear' ? kit.spear() : null, last: p.clone(), left: p.distanceTo(to) + .5 }; if (q.o?.visible) { q.o = q.o.clone(); scene.add(q.o); } if (shots.length > 22) end(shots.shift(), false); shots.push(q); return q; }
	function end(q, boom = true) { q.o?.removeFromParent(); if (!boom) return; const B = q.k === 'dart' ? [3.2, .5] : [q.F.r, 1.2]; boomAt(q.p, B[0], B[1]); if (q.mine) area(q.p, q.F.r, q.k === 'dart' ? 'swarm' : q.k, q.F.dmg, q.F.dmg * .7); }
	function shotsTick(dt) {
		for (let i = shots.length - 1; i >= 0; i--) {
			const q = shots[i]; q.t += dt; let v = q.F.v; const step0 = q.p.clone();
			if (q.k === 'dart') { if (q.T) q.to.copy(q.T.dead ? q.to : chest(q.T)); v = Math.min(75, 22 + q.t * 70); const w = q.to.clone().sub(q.p), l = w.length(); q.d.lerp(w.divideScalar(l || 1), 1 - Math.exp(-(q.t < .22 ? .5 : 9 + q.t * 6) * dt)).normalize(); if (l < v * dt + .7) { q.p.copy(q.to); shots.splice(i, 1); end(q); continue; } }
			const l = v * dt; let t = q.k === 'dart' || !q.mine ? c.wall(q.p, q.d, l) : c.shootRay(q.p, q.d, l + .1).t; if (!q.mine && q.k !== 'dart') { q.left -= l; if (q.left <= 0) t = 0; } q.p.addScaledVector(q.d, Math.min(t, l)); const g = c.groundY(q.p.x, q.p.z);
			if (q.o) { q.o.visible = true; q.o.position.copy(q.p); q.o.quaternion.setFromUnitVectors(new V3(0, 0, 1), q.d); q.o.scale.setScalar(1.5); arcs.bolt(q.last, q.p, { w: .045, life: .34, jag: .07, n: 3, forks: R() < .5 ? 1 : 0 }); q.last.copy(q.p); if (R() < dt * 50) arcs.bolt(q.p, q.p.clone().add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.6)), { w: .01, life: .14 }); }
			else if (R() < dt * (mob ? 20 : 45)) { arcs.bolt(q.last, q.p, { w: q.k === 'rocket' ? .035 : .010, life: q.k === 'rocket' ? .28 : .17, jag: .1, n: 3 }); if (q.k === 'rocket') c.smoke(q.last, 0x77728a, .28, .9); q.last.copy(q.p); }
			if (t < l || q.p.y <= g + .05 || q.t > q.F.life) { if (q.p.y < g) q.p.y = g + .1; shots.splice(i, 1); end(q, q.t <= q.F.life || q.k !== 'spear'); }
		}
		kit?.darts(shots.filter(q => q.k !== 'spear').map(q => ({ p: q.p, d: q.d })));
	}

	// ---------------------------------------------------------------- shields. Every shield takes what it can and passes the rest on
	function raise(t) {
		const word = SKILLS[t][2]; if (sh.type === t) { sh.type = null; hum(.4, 160); say(`${word}를 거뒀어요`); return; }
		sh.type = t; sh.hp = sh.max = SHIELD[t]; hum(.8, 260); flow.to(() => W.spot(), t === 'nano' ? (o => o.copy(me().pos).add(new V3(0, 1, 0))) : t === 'front' ? (o => { const d = look(); return o.copy(me().pos).add(new V3(0, 1.25, 0)).addScaledVector(d, .8); }) : (o => o.copy(me().pos).add(new V3(0, 1, 0))), few(130), { life: .5, area: t === 'front' ? .45 : t === 'nano' ? .45 : 1.3, bend: .5 }); say(`${word}를 펼쳤어요`);
	}
	function crackShield() { hum(.7, 110); c.noise(.25, 'highpass', 3000, .3, .5); flow.off(me().pos.clone().add(new V3(0, 1.1, 0)), null, few(90), { speed: 5 }); kit.ring(me().pos.clone().add(new V3(0, 1, 0)), 3, { life: .4 }); sh.type = null; sh.hp = 0; say('방패가 깨졌어요'); }
	// d: the damage on its way to the player, from: where it comes from (or null). Returns what is left
	function absorb(d, from) {
		const p = me(); alerts.push({ from: from ? from.clone() : null, t: 0 }); if (alerts.length > 6) alerts.shift(); if (!W || !want() || W.front < .8 || !(d > 0)) return d;
		const o = p.pos.clone().add(new V3(0, 1.2, 0)), dir = from ? from.clone().sub(o).normalize() : null, pvp = c.online?.on && game.pvp && game.time - game.pvp.t < .3;
		if (drones.length && from && R() < .18) { const q = drones[R() * drones.length | 0]; q.hp -= d * 2; arcs.bolt(q.p, o, { w: .01, life: .15 }); return 0; } // one of them throws itself in the way
		if (sh.type && !(sh.type === 'front' && dir && dir.dot(new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw))) < .2)) {
			const take = Math.min(sh.hp, d); sh.hp -= take; d -= take; const q = dir ? o.clone().addScaledVector(dir, sh.type === 'bubble' ? 1.5 : .7) : o; if (sh.type === 'bubble') W.dome?.hit(q); for (let i = 0; i < 3; i++) c.spark(q, new V3(R() - .5, R(), R() - .5).multiplyScalar(4), VIOLET); c.tone(900 + R() * 300, .07, 'triangle', .04); if (sh.type === 'nano') flow.off(q, dir, few(10), { speed: 2.5, life: .5 });
			if (sh.hp <= 0) crackShield(); if (d <= .01) return 0;
		}
		const left = d * (pvp ? .55 : .25); if (!S.infSuitEnergy) energy = Math.max(0, energy - d * .12);
		const q = dir ? o.clone().addScaledVector(dir, .25) : W.spot(); if (S.view !== 'first') { W.suit.hole(q, clamp(.05 + d * .0016, .06, .16)); flow.off(q, dir, few(8 + Math.min(30, d * .5)), { speed: 3.2 }); } else flow.off(camera.position.clone().addScaledVector(look(), .8), null, few(8), { speed: 1.6, life: .5 });
		return left;
	}

	// ---------------------------------------------------------------- drones
	function dronesTick(dt) {
		const p = me(), on = active(), threats = droneAI ? marks.filter(m => m.threat >= 2 || m.o === focus && !m.o.dead && m.kind !== 'car') : [], a = !droneAI && on ? aim(90) : null, orb = S.view === 'first' ? 4.4 : 2.4;
		for (let i = drones.length - 1; i >= 0; i--) {
			const d = drones[i]; if (d.hp <= 0 || !want()) { flow.off(d.p, null, few(50), { speed: 4 }); if (d.hp <= 0) { kit.burst(d.p, 2, c.groundY, .5); crack(.6); say('드론이 부서졌어요'); } d.o.removeFromParent(); drones.splice(i, 1); continue; }
			d.born += dt; d.cool -= dt; const w = time * .9 + i * 2.1, L = look(), back = Math.max(0, -(Math.sin(w) * L.x + Math.cos(w) * L.z)), base = droneAI ? p.pos.clone().add(new V3(Math.sin(w) * orb, orb - .3 + back * 1.1 + Math.sin(time * 2 + i) * .25, Math.cos(w) * orb)) : p.pos.clone().add(new V3(0, 2.0, 0)).addScaledVector(L, 3).addScaledVector(rightOf(L), (i - 1) * 2.3 || .4);
			let T = null; if (droneAI && on) { let bd = 40; for (const m of threats) { const q = m.o.pos.distanceTo(p.pos) - m.threat * 6; if (q < bd && !(m.kind === 'player' && guarded(m.o))) { bd = q; T = m; } } if (T) base.lerp(chest(T.o).add(new V3(Math.sin(w) * 5, 3, Math.cos(w) * 5)), .55); }
			const to = base.sub(d.p), l = to.length(); if (l > 60) { d.p.copy(p.pos).y += 3; d.v.set(0, 0, 0); } else { d.v.lerp(to.multiplyScalar(3.2).addScaledVector(p.vel, fly.on ? .9 : .3), 1 - Math.exp(-5 * dt)); d.p.addScaledVector(d.v, dt); } d.p.y = Math.max(d.p.y, c.groundY(d.p.x, d.p.z) + .8);
			const e = T ? chest(T.o) : a ? a.at : null; d.f.lerp(e ? e.clone().sub(d.p).normalize() : L, 1 - Math.exp(-9 * dt)).normalize(); d.o.visible = true; d.o.position.copy(d.p); d.o.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.f); d.o.scale.setScalar(2 * smooth(.25, .8, d.born) * smooth(1.3, 2.6, d.p.distanceTo(camera.position))); // folds up small rather than fill the picture
			if (d.cool > 0 || d.born < .8 || !on) continue;
			if (T && d.p.distanceTo(e) < 26 && c.wall(d.p, d.f, 26) > d.p.distanceTo(e) - .5) { d.cool = .45; arcs.bolt(d.p, e, { w: .014, life: .14, jag: .1 }); kit.flash(e, .35, .1); crack(.25, 1.5); if (T.kind === 'npc') hurtMan(T.o, 28, d.f, 2); else if (T.kind === 'car') hurtCar(T.o, 12); else hurtMate(T.o, PVP.drone); netShot('z', d.p, e); }
			else if (a && mouse.left && a.hit) { d.cool = .45; arcs.bolt(d.p, a.at, { w: .014, life: .14, jag: .1 }); crack(.25, 1.5); if (a.h.kind === 'npc') hurtMan(a.h.npc, 28, d.f, 2); else if (a.h.kind === 'car') hurtCar(a.h.car, 18); else if (a.h.kind === 'remote') hurtMate(a.h.remote, PVP.drone); }
		}
	}

	// ---------------------------------------------------------------- what is round about, for the helmet, the darts and the drones; four times a second
	function scan() {
		const p = me(), eye = p.pos.clone().add(new V3(0, 1.5, 0)), L = [], far = 75; count = { people: 0, cars: 0, police: 0, threat: 0 }; const seen = o => { const q = chest(o).sub(eye), l = q.length(); return l < 2 || c.wall(eye, q.divideScalar(l), l) > l - 1; };
		for (const n of npcs) { if (n.dead || !n.model.visible) continue; const d = n.pos.distanceTo(p.pos); if (d > far) continue; count.people++; const th = n.hostile > 0 || n.boss ? 3 : n.cop ? game.wanted ? 2 : 1 : 0; if (th === 1 || th === 2 || n.cop) count.police++; if (th >= 2) count.threat++; L.push({ kind: 'npc', o: n, d, threat: th, name: n.boss ? '두목' : n.cop ? '경찰' : n.hostile > 0 ? '적' : '사람', hp: clamp(n.hp / (n.maxHp || Math.max(100, n.boss ? 400 : 100)), 0, 1) }); }
		for (const o of cars) { if (o.wrecked || o === p.car || o.obj.visible === false) continue; const d = o.pos.distanceTo(p.pos); if (d > far + 25) continue; count.cars++; if (o.police) { count.police++; } const th = o.police ? game.wanted ? 2 : 1 : 0; if (th >= 2) count.threat++; L.push({ kind: 'car', o, d, threat: th, name: o.police ? '경찰차' : '차', hp: clamp(o.health / 100, 0, 1) }); }
		if (c.online?.on) for (const r of c.online.remotes()) { const d = r.pos.distanceTo(p.pos); if (r.s?.d || d > 160) continue; const foe = game.pvp?.id === r.id && game.time - game.pvp.t < 12; if (foe) count.threat++; L.push({ kind: 'player', o: r, d, threat: foe ? 3 : 0, name: r.name, mate: c.friendly(r), hp: clamp((r.hp ?? 100) / 100, 0, 1) }); }
		L.sort((a, b) => b.threat * 40 - b.d - (a.threat * 40 - a.d)); marks = []; let look_ = 0; for (const m of L) { if (marks.length >= 14) break; if (m.threat < 2 && look_++ > 22) break; m.clear = seen(m.o); if (m.clear || m.threat >= 2) marks.push(m); }
	}

	// ---------------------------------------------------------------- flight. Takes over updatePlayerFoot() while in the air or dashing; true when it did
	const V = new V3();
	function foot(dt) {
		const p = me(); if (!active()) { if (fly.on) { fly.on = false; p.onGround = false; } dashS.t = 0; return false; }
		const m = c.move(), up = keys.has(' '), down = keys.has('c');
		if (!fly.on && pressed.has(' ')) { pressed.delete(' '); if (tired) { say('!에너지가 차면 다시 날 수 있어요'); return false; } fly.on = true; p.swim = false; p.vel.y = Math.max(p.vel.y, 7); p.pos.y += .06; kit.ring(p.pos.clone().add(new V3(0, .15, 0)), 3.4, { life: .45, b: .8 }); c.noise(.2, 'lowpass', 500, .5, .5); if (!told) { told = true; c.toast(c.touch() ? '상승·하강으로 높이를 바꾸고, 가속을 켜면 보는 쪽으로 빠르게 날아요' : 'SPACE 상승 · C 하강 · W로 보는 쪽으로 날기 · SHIFT 가속'); } }
		if (!fly.on && !(dashS.t > 0)) return false;
		c.prepare(p); const L = new V3(Math.sin(p.camYaw) * Math.cos(p.camPitch), Math.sin(p.camPitch), Math.cos(p.camYaw) * Math.cos(p.camPitch)), r = new V3(-Math.cos(p.camYaw), 0, Math.sin(p.camYaw)), boost = fly.on && m.run && m.f > .2 && !tired, v = p.vel;
		if (dashS.t > 0) { dashS.t -= dt; v.copy(dashS.d).multiplyScalar(dashS.t > 0 ? 44 : fly.on ? 22 : 7); if (!fly.on) v.y = Math.min(v.y, 0) - 3; area(p.pos.clone().add(new V3(0, 1, 0)), 2.6, 'dash', 140, 70, dashS.hit); }
		else {
			const top = boost ? mob ? 78 : 95 : 30, steep = boost ? 1 : smooth(.15, .45, Math.abs(p.camPitch)); V.set(L.x, L.y * steep, L.z).multiplyScalar(m.f * (m.f < 0 ? top * .6 : top)).addScaledVector(r, m.s * (boost ? 26 : 20)); V.y += (up ? 17 : 0) - (down ? 20 : 0); if (!up && !down && !m.f) V.y += Math.sin(time * 1.7) * .16;
			const idle = V.lengthSq() < 1; v.lerp(V, 1 - Math.exp(-(boost ? 1.7 : idle ? 2.6 : 3.2) * dt)); if (!S.infSuitEnergy) energy = Math.max(0, energy - (boost ? 13 : up ? 7 : 4) * dt);
		}
		// small steps, so that no wall is passed through
		const sp0 = v.length(), n = clamp(Math.ceil(sp0 * dt / .3), 1, 18), h = dt / n, was = new V3(), wantP = new V3(); let ground = false, slam = 0;
		for (let i = 0; i < n; i++) {
			was.copy(p.pos); p.pos.addScaledVector(v, h); wantP.copy(p.pos); const f = c.floorAt(p.pos.x, p.pos.z, was.y); if (p.pos.y <= f) { slam = Math.max(slam, -v.y); p.pos.y = f; wantP.y = f; if (v.y < 0) v.y = 0; ground = true; }
			p.collide(.38); c.roof(p.pos, .38); const push = p.pos.clone().sub(wantP), l = push.length(); if (l > .004) { push.divideScalar(l); const into = v.dot(push); if (into < 0) { v.addScaledVector(push, -into * 1.02); if (into < -30) { c.shake(.4); c.thud(.8); for (let k = 0; k < 8; k++) c.spark(p.pos.clone().add(new V3(0, 1.2, 0)), new V3(R() - .5, R(), R() - .5).multiplyScalar(7), VIOLET); } } }
		}
		const B = c.bounds; p.pos.x = clamp(p.pos.x, B.x0, B.x1); p.pos.z = clamp(p.pos.z, B.z0, B.z1); if (p.pos.y > 650) { p.pos.y = 650; v.y = Math.min(v.y, 0); }
		const sp = v.length(), hor = Math.hypot(v.x, v.z); fly.speed = sp; if (sp > 72 && fly.boom <= 0) { fly.boom = 6; kit.ring(p.pos.clone().add(new V3(0, 1, 0)), 9, { life: .5, n: v.clone().normalize(), b: .9 }); c.boom(.35, p.pos); emit({ k: 'so', a: arr(p.pos) }); }
		if (ground && fly.on && !up) { if (slam > 22) land(slam); if (hor < 10 || down || slam > 22) { fly.on = false; p.onGround = true; v.multiplyScalar(.35); v.y = 0; if (slam <= 22) { c.thud(.35); kit.ring(p.pos.clone().add(new V3(0, .12, 0)), 2.6, { life: .4, b: .6 }); } } else p.pos.y += .04; }
		if (energy <= 0 && fly.on) { fly.on = false; tired = true; p.onGround = false; say('에너지가 떨어졌어요 · 내려가요'); }
		if (dashS.t > 0 && !fly.on && ground) p.onGround = true; else if (fly.on) p.onGround = false;
		// how the body lies: upright when hovering, head first when fast
		const fast = smooth(9, 32, sp), f_ = V.set(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)).dot(v), climb = sp > 2 ? Math.asin(clamp(v.y / sp, -1, 1)) : 0, turn = wrap(p.camYaw - p.yaw); p.yaw += turn * Math.min(1, dt * 9); fly.sweep = lerp(fly.sweep, fast, 1 - Math.exp(-5 * dt)); fly.thrust = lerp(fly.thrust, clamp(.35 + sp / 60 + (up ? .3 : 0) + (boost ? .3 : 0), 0, 1.25), 1 - Math.exp(-6 * dt));
		fly.pitch = f_ > -2 ? clamp((1.38 - climb * .9) * fast + clamp(f_ / 34, 0, .3) * (1 - fast), -.2, 2.4) : -.22; fly.roll = clamp(-turn * 2.2 - m.s * .35 * (1 - fast * .4), -.9, .9); fly.bank = lerp(fly.bank, clamp(turn * 3, -1, 1), 1 - Math.exp(-6 * dt));
		p.k = p.run = p.aim = 0; p.punch = 0; p.reload = 0; for (const t in p.guns) p.guns[t].visible = false; p.model.userData.head.visible = S.view !== 'first'; p.model.visible = S.view !== 'first'; p.vm.group.visible = false; c.body(p); p.pose({ pitch: p.camPitch, look: S.view === 'first' ? undefined : p.camYaw, fly: { pitch: fly.pitch, roll: fly.roll, fast }, ...pose() });
		return true;
	}
	function land(v) { const p = me().pos.clone(); p.y += .2; c.thud(1); boomAt(p, 7, clamp(v / 32, .8, 1.5)); area(p, 7, 'land', 130, 60); emit({ k: 'ld', a: arr(p) }); }
	const pose = () => ({ cast: castT < 1 ? castT : 0, ward: sh.type === 'front' });

	// ---------------------------------------------------------------- once a step of the game
	function press(id) { if (cool[id] > 0) return; if (id === 'drone' && drones.length >= 3) { say('!드론은 세 대까지예요'); return; } if (sh.type === id) { cool[id] = .4; raise(id); return; } if (use(id)) A[id](); }
	function tick(dt) {
		time += dt; const p = me(); if (!p) return; if (pressed.has('u') && right() && !p.dead && !p.car && !game.ride && !game.fight) toggle();
		if (W || want()) gfx(); else return;
		for (const k in cool) if (cool[k] > 0) cool[k] -= dt; netT -= dt; fly.boom -= dt; faceT -= dt; bladeT += dt; if (castT < 1) castT += dt / .52; for (const a of alerts) a.t += dt; while (alerts[0]?.t > 1.8) alerts.shift();
		for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) { const f = later.splice(i, 1)[0].f; if (W) f(); }
		for (let i = strikes.length - 1; i >= 0; i--) { const q = strikes[i]; if ((q.t += dt) > .75) { strikes.splice(i, 1); sky(q); } else if (R() < dt * 14) arcs.bolt(q.p.clone().add(new V3((R() - .5) * 20, 26, (R() - .5) * 20)), q.p.clone().add(new V3((R() - .5) * 14, .1, (R() - .5) * 14)), { w: .012, life: .12, k: .7 }); }
		const on = active(); if (W && want()) {
			energy = S.infSuitEnergy ? 100 : Math.min(100, energy + (fly.on ? 3 : 7 + (Math.hypot(p.vel?.x || 0, p.vel?.z || 0) < .6 ? 4 : 0)) * dt); if (energy > 18) tired = false; grainT -= dt; grain = S.infNano ? 100 : grainT > 0 ? grain : Math.min(100, grain + 6 * dt); if (sh.type && !S.infNano) { sh.hp -= dt * 2.5; if (sh.hp <= 0) crackShield(); }
			if ((scanT -= dt) <= 0) { scanT = .25; if (!game.inside) scan(); else marks = []; }
			if (on) {
				for (const id in SKILLS) { const k = SKILLS[id][0]; if (k && (id === 'repair' ? keys.has(k) : pressed.has(k))) press(id); }
				if (mouse.locked || mouse.noLock || mouse.pad || c.touch()) { if (mouse.left && !(cool.shot > 0) && use('shot')) A.shot(); if (mouse.right && !(cool.ray > 0) && use('ray', true)) A.ray(); }
				c.attack(mouse.left || mouse.right);
			} else if (fly.on) fly.on = false;
			if (R() < dt * (fly.on ? 3 : 1.2) && !mob && S.view !== 'first') { const a = tip(R() * 2 | 0); arcs.bolt(a, a.clone().add(new V3(R() - .5, -R() * .6, R() - .5).multiplyScalar(.7)), { w: .004, life: .12, k: .7 }); } // a little discharge now and then
		}
		if (p.dead && !p.onGround && !p.swim) { const f = c.floorAt(p.pos.x, p.pos.z, p.pos.y); p.vel.y = Math.max(-40, (p.vel.y || 0) - 16 * dt); p.pos.y = Math.max(f, p.pos.y + p.vel.y * dt); if (p.pos.y <= f) { p.onGround = true; p.vel.set(0, 0, 0); } }
		for (let i = pulls.length - 1; i >= 0; i--) { const q = pulls[i], n = q.n; q.t += dt / .38; const d = n.pos.clone().sub(p.pos).setY(0).normalize(), to = p.pos.clone().addScaledVector(d, 2.2); n.pos.lerpVectors(q.from, to, smooth(0, 1, q.t)); n.pos.y = Math.max(c.groundY(n.pos.x, n.pos.z), n.pos.y) + Math.sin(clamp(q.t, 0, 1) * Math.PI) * .6; if (R() < dt * 40) arcs.bolt(W ? W.bone('L Hand') : p.pos, chest(n), { w: .012, life: .1 }); if (q.t >= 1 || n.dead) { n.pos.y = c.groundY(n.pos.x, n.pos.z); pulls.splice(i, 1); if (!n.dead) hurtMan(n, 70, d.negate(), 3); } }
		shotsTick(dt); if (W) dronesTick(dt); arcs.tick(dt); kit.tick(dt); flow.tick(dt);
	}
	function toggle() { if (!right()) return; const on = S.devSuit !== ID; S.devSuit = on ? ID : null; c.toast(on ? `${NAME} 장착 · ${CORE} 가동` : `${NAME} 해제`); c.save(); }

	// ---------------------------------------------------------------- once a picture, after every body has its pose
	let sword = null, hudT = 0, wornWas = false;
	function frame(dt, open) {
		const p = me(), on = want(), fp = S.view === 'first'; if (!p) return;
		if (on && !W) { W = wearer(p.model); energy = 100; grain = 100; } if (on !== wornWas) { wornWas = on; hum(1, on ? 130 : 180); if (on) hum(.8, 260); else { sh.type = null; if (W) flow.off(() => W.spot(), new V3(0, .3, 0), few(160), { speed: 2.2, life: 1.2 }); } }
		if (W) {
			const shown = p.model.visible && (!fp || !fly.on); if (shown) p.model.updateMatrixWorld(true); W.show({ on, fly: fly.on, thrust: fly.thrust, sweep: fly.sweep, ready: faceT > 0 ? 1 : 0, charge: clamp(.25 + energy / 200 + (faceT > 0 ? .4 : 0) + (sh.type === 'nano' ? .5 : 0), 0, 1.4), shield: on ? sh.type : null, pos: p.pos, yaw: p.camYaw, pitch: p.camPitch, bank: fly.bank, lie: fly.pitch, roll: fly.roll, face: p.yaw, fp, seen: shown }, time, dt);
			if (sh.type === 'nano' && on && !fp) for (let i = 0; i < (mob ? 1 : 2); i++) { const s = W.spot(), o = s.clone().sub(p.pos); flow.to(s, q => q.copy(p.pos).add(o), 1, { life: .7, area: .15, bend: .3, delay: 0 }); }
			const b = on && bladeT < 1.4 && active(); if (b) { sword ||= kit.spear(); const h = hand(), d = look(), k = smooth(0, .15, bladeT) * (1 - smooth(1.15, 1.4, bladeT)), sw = castT < 1 ? Math.sin(castT * Math.PI) : 0; sword.visible = k > .02; sword.position.copy(h); sword.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.addScaledVector(rightOf(d), .5 - sw).add(new V3(0, .55 - sw * .5, 0)).normalize()); sword.scale.setScalar(Math.max(.01, k)); } else if (sword) sword.visible = false;
			if (!on && W.front <= 0) { W.free(); W = null; }
		}
		if ((on || helmet) && c.el) { helmet ||= createHelmet({ el: c.el, camera, touch: c.touch, mobile: mob, NAME, CORE, GRAIN, SKILLS }); hudT += dt; if (hudT > (mob ? .033 : 0)) { helmet.draw({ on: on && !open && !p.dead && W?.front > 1, live: active(), fp, energy, grain, sh, health: S.health, alt: Math.max(0, p.pos.y - c.groundY(p.pos.x, p.pos.z)), speed: fly.on ? fly.speed : Math.hypot(p.vel.x, p.vel.z), flying: fly.on, drones, droneAI, cool, marks, count, alerts, pos: p.pos, yaw: p.camYaw, time, tired, wanted: game.wanted, hit: chest }, hudT); hudT = 0; } }
	}

	// ---------------------------------------------------------------- other players
	const net = () => W && want() ? [r1(Math.min(1, W.front / FULL)), r2(fly.on ? fly.pitch : 0), r2(fly.on ? fly.roll : 0), r1(fly.on ? fly.thrust : 0), (fly.on ? 1 : 0) | (sh.type === 'bubble' ? 2 : 0) | (sh.type === 'nano' ? 4 : 0) | (sh.type === 'front' ? 8 : 0) | (castT < 1 ? 16 : 0) | (faceT > 0 ? 128 : 0) | drones.length << 5] : undefined;
	const flags = m => Array.isArray(m?.as) ? m.as[4] | 0 : 0, num = (a, i, lo, hi) => clamp(Number(a?.[i]) || 0, lo, hi);
	const remotePose = (r, m) => { if (!Array.isArray(m.as) || !(m.as[0] > 0)) return null; const f = flags(m); r.avCast = f & 16 ? Math.min(.99, (r.avCast || 0) + .03) : 0; return { fly: f & 1 ? { pitch: num(m.as, 1, -.3, 2.5), roll: num(m.as, 2, -1, 1), fast: smooth(9, 32, r.vel.length()) } : null, cast: r.avCast, ward: !!(f & 8) }; };
	function remote(r, dt, dist) { // after his pose
		const m = r.s || {}, on = Array.isArray(m.as) && m.as[0] > 0 && !r.car && !r.air && !m.d, f = flags(m); if (!on && !r.ast) return; if (dist > 240 || !r.model.visible) { if (r.ast) { r.ast.free(); r.ast = null; } return; }
		r.ast ||= wearer(r.model); r.model.updateMatrixWorld(true); const sp = r.vel.length(); r.ast.show({ on, fly: on && !!(f & 1), thrust: num(m.as, 3, 0, 1.3), sweep: smooth(9, 32, sp), ready: f & 128 ? 1 : 0, charge: f & 128 ? 1 : .55, shield: !on ? null : f & 2 ? 'bubble' : f & 8 ? 'front' : f & 4 ? 'nano' : null, pos: r.pos, yaw: r.yaw, pitch: m.pc || 0, lie: num(m.as, 1, -.3, 2.5), roll: num(m.as, 2, -1, 1), face: r.yaw, seen: true }, time || performance.now() / 1000, dt);
		const n = on ? f >> 5 & 3 : 0, D = r.ast.drones; while (D.length > n) D.pop().o.removeFromParent(); while (D.length < n) D.push({ o: kit.drone(), p: r.pos.clone().add(new V3(0, 2, 0)) }); const t = performance.now() / 1000; D.forEach((d, i) => { const w = t * .9 + i * 2.1; d.p.lerp(new V3(r.pos.x + Math.sin(w) * 2.4, r.pos.y + 2.1, r.pos.z + Math.cos(w) * 2.4), 1 - Math.exp(-6 * dt)); d.o.visible = true; d.o.position.copy(d.p); d.o.scale.setScalar(2); d.o.rotation.y = w + 1.6; });
		if (!on && r.ast.front <= 0) { r.ast.free(); r.ast = null; } if (!W && !want()) idle(dt);
	}
	let idleAt = 0; function idle(dt) { const n = performance.now(); if (n - idleAt < 4) return; const k = Math.min(.05, (n - idleAt) / 1000); idleAt = n; time += k; for (let i = strikes.length - 1; i >= 0; i--) if ((strikes[i].t += k) > .75) sky(strikes.splice(i, 1)[0]); shotsTick(k); arcs.tick(k); kit.tick(k); flow.tick(k); } // nobody here wears one, but somebody else does
	const gone = r => { if (r.ast) { r.ast.free(); r.ast = null; } };
	function onEvent(m) {
		if (m.t !== 'av') return false; const a = vec(m.a), b = vec(m.b); if (!a || a.distanceTo(camera.position) > 420) return true; gfx();
		if (m.k === 'z' && b) { arcs.bolt(a, b, { w: .013, life: .15, forks: 1 }); crack(vol(a, 120) * .7); } else if (m.k === 'l' && b) { arcs.bolt(a, b, { w: .013, life: .2, jag: .012, n: 4 }); c.tone(420, .15, 'sawtooth', .012 * vol(a, 90)); }
		else if ((m.k === 'sp' || m.k === 'rk') && b) throwIt(m.k === 'sp' ? 'spear' : 'rocket', a, b.clone().sub(a).normalize(), b, null, false); else if (m.k === 'sw' && Array.isArray(m.b)) m.b.slice(0, 8).map(vec).forEach((e, i) => e && throwIt('dart', a, new V3(R() - .5, .8, R() - .5).normalize(), e, null, false));
		else if (m.k === 'em') pulse(a); else if (m.k === 'sk') drop(a, false); else if (m.k === 'bu') { charge(a); strikes.push({ t: .53, p: a, mine: false, soft: true }); } else if (m.k === 'ld') boomAt(a, 7, 1); else if (m.k === 'so') { kit.ring(a, 9, { life: .5 }); c.boom(.3 * vol(a, 300), a); }
		else if ((m.k === 'bl' || m.k === 'da') && b) arcs.bolt(a, b, { w: .03, life: .25, forks: 2 });
		return true;
	}

	return {
		SKILLS, tick, frame, foot, pose, absorb, onEvent, net, remote, remotePose, gone, toggle, press, active, want, right,
		get flying() { return fly.on && active(); }, get facing() { return faceT > 0 && active(); }, get speed() { return fly.speed; }, get mode() { return droneAI; }, get shield() { return sh.type; }, get state() { return { energy, grain, sh, drones, marks, count, shots, cool, fly, alerts }; },
		cd: id => { const s = SKILLS[id][6], v = Math.max(0, cool[id] || 0); return s > .5 ? v / s : 0; }, left: id => Math.max(0, cool[id] || 0), can: id => { const [e, g] = cost(id); return energy >= e && grain >= g; },
		sound: () => fly.on && active() ? { rpm: 62 + fly.speed * .9, cut: 320 + fly.speed * 16, gain: .035 + Math.min(.06, fly.speed * .0008) } : null,
	};
}
