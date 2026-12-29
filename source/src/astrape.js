// 아스트라페 (beta, super developer only): what the suit does. How it looks is in nanosuit.js, its lightning and grains in nanofx.js,
// the helmet view in astrahud.js. Two stores: energy drives flight and everything made of light, grains (GRAIN) are what shields, drones,
// blades and repairs are formed from; both come back by themselves.
// Other players without the code still see the suit: state in m.as (net()), attacks as events { t: 'av', k }.
import { SUITS } from './custom.js';
import * as THREE from 'three';
import { createSuit, NAME, CORE, GRAIN, ID, FULL } from './nanosuit.js';
import { createArcs, createGrains, createFlow, createKit, createTrails, paint, grainHue } from './nanofx.js';
import { createHelmet } from './astrahud.js';
import { createAide, AIDE } from './bronte.js';
import { TIERS, STATIC, CLOUD, isSuit } from './suits.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), R = Math.random;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const r1 = v => Math.round(v * 10) / 10, r2 = v => Math.round(v * 100) / 100, arr = p => [r1(p.x), r1(p.y), r1(p.z)];
const vec = a => { const q = Array.isArray(a) && a.length === 3 ? a.map(Number) : []; return q.length === 3 && q.every(Number.isFinite) ? new V3(...q) : null; };
let yl = 0; const tint = v => { yl = v === true ? 1 : clamp(v | 0, 0, 4); paint(yl); }, HUE = () => [0x9a5cff, 0xffc81e, 0x8fd0ff, 0x2fe6b0, 0xb880ff][yl], SC = [1, 1, .5, .75, 1]; // whose lightning is being made just now: violet, or yellow in the killing mode

// every skill: key (as in the game's key set, '' for a mouse button), what the key is called, name, short name for a round button, energy, grains, seconds until it is ready again
export const SKILLS = {
	shot: ['', '좌클릭', '번개탄', '번개탄', 1, 0, .14], ray: ['', '우클릭', '합류 광선', '광선', .8, 0, .09], spear: ['e', 'E', '번개 창', '번개 창', 8, 4, .9], blade: ['q', 'Q', '입자 칼날', '칼날', 1, 1, .28],
	dash: ['x', 'X', '번개 대시', '대시', 6, 0, 1.3], rocket: ['1', '1', '플라즈마 로켓', '로켓', 6, 2, .8], swarm: ['2', '2', '유도탄 떼', '유도탄', 5, 6, 2.2], emp: ['3', '3', '전자기 파동', '전자기파', 10, 0, 3],
	blink: ['y', 'Y', '순간이동', '순간이동', 7, 0, 1.6], slow: ['z', 'Z', '시간 감속', '감속', 0, 0, 10],
	chain: ['4', '4', '입자 사슬', '사슬', 3, 4, .5], sky: ['5', '5', '낙뢰', '낙뢰', 16, 0, 4], burst: ['6', '6', '충격 폭발', '폭발', 14, 0, 3.4], ult: ['r', 'R', '궁극기', '궁극기', 0, 0, 0],
	bubble: ['b', 'B', '전방위 방패', '전방위', 3, 12, 1], nano: ['n', 'N', '입자 방패', '입자 방패', 2, 14, 1], front: ['h', 'H', '전방 방패', '전방', 3, 13, 1],
	drone: ['7', '7', '드론 만들기', '드론+', 0, 10, .5], mode: ['8', '8', '드론 호위·원격', '호위·원격', 0, 0, .4], hunt: ['g', 'G', '드론 자유 사냥 켜기·끄기', '사냥', 0, 0, .4], auto: ['0', '0', '자동 모드 켜기·끄기', '자동', 0, 0, .4], kill: ['k', 'K', '킬링 모드 켜기·끄기', '킬링', 0, 0, 1.2], repair: ['9', '9', '수리 (꾹)', '수리', 0, 4, .24],
};
// 만뢰 개방: the ultimate's store at OPEN percent throws everything open. Every skill turns into a bigger, different one, costs nothing and never has to come back.
// It lasts until SHUT percent is left (an ultimate still takes 100). GAP: only so that one press is one skill and no device drowns; [name, on a round button]
const OPEN = 1000, SHUT = 500, GAP = { shot: .1, ray: .07 }, SURGE = '만뢰 개방', NAMES = {
	shot: ['갈래 번개탄', '갈래탄'], ray: ['관통 광선', '관통광'], spear: ['창 다발', '창 다발'], blade: ['칼날 파동', '칼날 파동'], dash: ['번개 질주', '질주'], rocket: ['플라즈마 태양', '태양'], swarm: ['유도탄 폭풍', '유도탄 폭풍'], emp: ['정지 파동', '정지 파동'],
	blink: ['잔상 난무', '잔상 난무'], slow: ['시간 정지', '시간 정지'], chain: ['사슬 그물', '그물'], sky: ['낙뢰 폭우', '낙뢰 폭우'], burst: ['번개 초신성', '초신성'], ult: ['만뢰 종언', '종언'], bubble: ['번개 요새', '요새'], nano: ['번개 갑옷', '번개 갑옷'], front: ['번개 성벽', '번개 성벽'], drone: ['드론 편대', '드론 편대'], repair: ['완전 수리', '완전 수리'],
};
const SHIELD = { bubble: 600, nano: 420, front: 800 };
const DRONES = 5, HUNT_ALL_PLAYERS = false; // free hunt: other players only once they have attacked the owner; true would take everybody (not friends)
const OVER = 3, ULT = ['뇌전 붕괴', '황뢰 종말']; // the killing mode: how far past the limit everything goes; what the two ultimates are called
const TOP = 1400, CRUISE = 48, MACH = 340; // metres a second: faster than anything else in the game
// damage to other players: strong, but only the ultimate ends it in one go
const PVP = { shot: 14, ray: 8, spear: 80, rocket: 65, swarm: 17, emp: 20, chain: 45, sky: 130, burst: 80, blade: 60, dash: 42, drone: 10, land: 30, ult: 400 };

export function createAstrape(c) {
	// c: boomCtx plus { mobile, free(): on foot and outdoors, move(): { f, s, run }, floorAt(x, z, y), roof(p, r), prepare(p), bounds: { x0, x1, z0, z1 }, impact(h, d, dmg), hitFx(kind), scare(p, r), noise(...), thunder(), body(p): avatar and vest, el: the layer the helmet draws on, thunder(), save() }
	const indoor = () => !!c.game.inside, room = () => c.room?.() || [], folk = () => { const f = indoor() ? [] : c.foes?.() || [], q = room(); return indoor() ? q : f.length || q.length ? npcs.concat(f, q) : npcs; }, man = o => npcs.includes(o) || room().includes(o); // in a room: only who is in it. // the citizens, and with them the raid boss, its weak points and guards (boss.js: { foe: true, r: how big })
	const { S, keys, pressed, mouse, game, scene, camera, cars, npcs } = c, mob = c.mobile, me = () => c.player();
	const right = () => !!(S.admin && S.superDev), has = k => k === ID ? right() : k === CLOUD ? !!S.admin : k === STATIC ? !!S.suitStatic : false; // who may wear which: the super developer, an admin, whoever has bought it
	let T_ = TIERS[ID]; const want = () => { const k = S.devSuit; if (!isSuit(k) || !has(k)) return false; T_ = TIERS[k]; return true; }, own = () => kill.on ? 1 : over ? 4 : T_.y, infE = () => !!S.infSuitEnergy && right(), infG = () => !!S.infNano && right();
	if (S.devSuit && !isSuit(S.devSuit) && !SUITS.some(q => q[0] === S.devSuit)) S.devSuit = ID; // a save from an earlier test version of the suit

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
			w.kl = v.kill ? Math.min(FULL + .3, (w.kl || 0) + dt * 2.6) : Math.max(0, (w.kl || 0) - dt * 3.2); const wy = w.wy = w.kl > .9 ? 1 : v.tier || 0; w.light.hue(wy); w.trail?.hue(wy);
			if (v.seen) w.suit.update({ tier: v.tier || 0, kill: w.kl, R: f, charge: v.charge, thrust: v.fly ? v.thrust : 0, open: v.fly ? 1 : v.ready || 0, sweep: v.sweep || 0, time, dt, bank: v.bank || 0, wet: c.rain() });
			const moving = f > 0 && (f !== f0) && v.seen && !v.fp; if (moving) (w.grains ||= createGrains(scene, mob ? 260 : 900)).show(w.suit, f, v.on, time); else w.grains?.hide();
			{ const g = c.floorAt(v.pos.x, v.pos.z, v.pos.y + .3), up = Math.max(0, v.pos.y - g), k = f / FULL * (.08 + .13 * v.charge + (v.fly ? .55 * v.thrust * Math.exp(-up * .35) : 0)) * (.45 + .35 * c.night()) * Math.exp(-up * .12); w.light.set(v.pos, g, v.seen || v.fp ? k : 0, 1.9 + (v.fly ? 1.2 + up * .25 : 0)); } // light on the ground
			if (v.fly && v.seen && v.thrust > .3) { w.trail ||= createTrails(scene, 4, mob ? 16 : 28); const q = new V3(); for (let i = 0; i < (v.tier === 2 ? 2 : 4); i++) w.trail.add(i, w.suit.finTip(i, .98, q), clamp((v.thrust - .3) * 1.1, 0, 1)); w.trail.hue(wy); } w.trail?.tick(dt, mob ? 3.4 : 2.5);
			if (v.seen && !v.fp && f > 1) { const rate = (v.shield === 'nano' ? 26 : 0) + (v.ready ? 5 : 0) + (v.fly ? 4 : .8) + (v.kill ? 16 : 0); if (R() < dt * rate * (mob ? .5 : 1)) { const a = w.spot(); let b = w.spot(); for (let i = 0; i < 5 && b.distanceTo(a) > .42; i++) b = w.spot(); if (b.distanceTo(a) < .5) arcs.bolt(a, b, { w: .0032, life: .14 + R() * .1, jag: .28, k: .9, forks: R() < .3 ? 1 : 0 }); } } // sparks that creep over the plates
			w.kd = clamp(w.kd + (v.shield === 'front' ? 3.2 : -4.5) * dt, 0, 1); w.kb = clamp(w.kb + (v.shield === 'bubble' ? 2.2 : -4) * dt, 0, 1);
			if (w.kd > 0 || w.disc) { const D = w.disc ||= kit.shield(), y = v.yaw, p = v.pitch || 0, d = new V3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)); if (v.fp) D.g.position.copy(camera.position).addScaledVector(d, .92).addScaledVector(rightOf(d), -.44).add(new V3(0, -.42, 0)); else D.g.position.copy(v.pos).add(new V3(0, 1.25, 0)).addScaledVector(d, .78); D.g.rotation.set(-p, y, 0, 'YXZ'); D.g.scale.setScalar(v.fp ? .52 : 1.25); D.set(w.kd, time); }
			if (w.kb > 0 || w.dome) { const D = w.dome ||= kit.dome(); D.o.position.copy(v.pos).y += 1; D.o.scale.set(1.5, 1.55, 1.5); D.set(w.kb, time, dt); if (v.fp) D.o.material.uniforms.uK.value *= .999; }
		};
		w.free = () => { w.suit.dispose(); w.disc?.free(); w.dome?.free(); w.trail?.free(); w.light.free(); if (w.grains) { w.grains.mesh.removeFromParent(); w.grains.mesh.dispose(); } for (const d of w.drones) d.o.removeFromParent(); };
		return w;
	}

	// ---------------------------------------------------------------- the player's own suit
	let W = null, energy = 100, grain = 100, grainT = 0, tired = false, time = 0, castT = 9, bladeT = 9, faceT = 0, side = 0, rayT = 0, zapT = 0, beamNet = 0, warnT = 0, told = false, boomT = -9;
	const cool = {}, later = [], shots = [], pulls = [], drones = [], alerts = [], strikes = []; let droneMode = 0 /* 0 stays close, 1 shoots where the owner aims, 2 hunts by itself */, focus = null, scanT = 0, marks = [], count = { people: 0, cars: 0, police: 0, threat: 0 };
	const sh = { type: null, hp: 0, max: 1 }, fly = { on: false, thrust: 0, sweep: 0, bank: 0, pitch: 0, roll: 0, boom: 0, speed: 0, gas: 0, hold: 0, mach: 0, brake: 0, ram: 0 }, dashS = { t: 0, d: new V3(), hit: new Set() }, ev = { t: 0, d: new V3(), cool: 0 }, ramHit = new Set();
	let over = false, kept = false /* it was open when the suit came off */, overT = 0, heavy = 0, zapS = 0; const nameOf = id => over && NAMES[id] ? NAMES[id][0] : SKILLS[id][2];
	let ult = 0, ultS = null, grab = null, thrown = [], tgt = null; const wounds = new Map(); // ult: 0..100 charged; grab: what the chain holds; thrown: what it threw; tgt: who the assistant goes for
	const kill = { on: false, k: 0 }, auto = { on: false, m: { f: 0, s: 0, run: false }, up: false, down: false, yaw: null, pitch: 0, home: null, t: 0, side: 1, cd: 0 }, ults = [], top = () => T_.lite ? T_.top : kill.on ? TOP * 1.5 : TOP;
	const pw = () => T_.dmg * (1 + .2 * drones.length) * (kill.on ? OVER : 1) * (over ? 2.5 : 1), gain = v => { if (!ultS) { const a = Math.floor(ult / 100); ult += v; if (T_.lite) ult = Math.min(100, ult); if (ult >= 100 && Math.floor(ult / 100) > a) aide.say('ultready', a ? [`궁극기 ${a + 1}번 쓸 수 있어요.`, `궁극기 ${a + 1}발 장전.`] : ['궁극기 준비됐어요. R이에요.', '궁극기 충전 완료.'], { p: 2, gap: 8 }); } }; // each drone adds a fifth to everything
	let fell = 0; function took(o, v) { // a takedown gives strength back: at most a few a second count, and none that the ultimate itself brings down
		if (o.took_ === time || fell > 5) return; o.took_ = time; fell++; v *= T_.back; if (ultS) v *= .25; else gain(v); energy = Math.min(100, energy + v * 2.2); grain = Math.min(100, grain + v * 1.2); S.health = Math.min(100, S.health + v * 1.1); if (W && fell < 4) { const e = chest(o); flow.to(() => e, q => q.copy(me().pos).add(new V3(0, 1.1, 0)), few(16), { life: .35, area: .4, bend: .5 }); }
	}
	const aide = createAide({ S, right: () => right() && !(T_.lite && want()), touch: c.touch, tone: c.tone, lane: c.lane, el: c.el });
	const active = () => !!W && want() && W.front > FULL * .8 && !me().dead && c.free();
	const say = t => { if (time - warnT > 1.6 || !t.startsWith('!')) { warnT = time; c.toast(t.replace(/^!/, '')); } };
	const at = (t, f) => later.push({ t, f });
	const cost = id => over ? [0, 0] : [infE() ? 0 : SKILLS[id][4] * (kill.on ? .4 : T_.cost), infG() ? 0 : SKILLS[id][5] * (kill.on ? .5 : Math.min(1.4, T_.cost))];
	const HARMLESS = new Set(['repair', 'bubble', 'nano', 'front', 'blink', 'slow', 'dash', 'mode']);
	const QUIET = new Set(['drone', 'hunt', 'auto', 'kill']); // no attack: nobody in a room runs from these
	function use(id, quiet) { // ready and paid for?
		if (c.peace?.() && !HARMLESS.has(id)) { if (!quiet || c.mouse.left || c.mouse.right) c.provoke(); return false; }
		if (cool[id] > 0) return false; const [e, g] = cost(id); if (tired && e > 0 && energy < e + 4) { if (!quiet) say('!에너지가 부족해요'); return false; }
		if (energy < e) { if (!quiet) say('!에너지가 부족해요'); return false; } if (grain < g) { if (!quiet) say(`!${GRAIN}가 부족해요`); return false; }
		if (!HARMLESS.has(id) && !QUIET.has(id)) c.loud?.(); energy -= e; grain -= g; if (g) grainT = 1.1; cool[id] = over ? GAP[id] || (mob ? .12 : .08) : SKILLS[id][6] * (kill.on ? .35 : T_.cool); return true;
	}
	const emit = o => { if (c.online?.on && !indoor()) c.online.emit(own() ? { t: 'av', y: own(), ...o } : { t: 'av', ...o }); };
	const near = p => p.distanceTo(camera.position), vol = (p, far = 180) => clamp(1 - near(p) / far, 0, 1);
	function crack(v, low = 1) { if (v < .02) return; c.noise(v * .16, 'highpass', 2600 * low, .09, .7); c.tone((150 + R() * 70) * low, .09, 'sawtooth', v * .045); c.tone((1900 + R() * 1200) * low, .04, 'square', v * .012); }
	function hum(v, f0) { c.tone(f0, .28, 'triangle', v * .08); c.tone(f0 * 1.5, .22, 'sine', v * .06); }

	// ---------------------------------------------------------------- aiming and hurting
	const look = () => camera.getWorldDirection(new V3()), rightOf = d => new V3(-d.z, 0, d.x).normalize();
	// from the camera, but nothing between it and the player counts. When nobody is hit, the assistant takes whoever is meant
	function aim(max, snap = true) {
		const p = me(), { o, d } = c.aimRay(), dir = d.clone(), skip = S.view === 'first' ? .3 : Math.max(0, p.pos.clone().setY(p.pos.y + 1.4).sub(o).dot(dir) - .1), from = o.clone().addScaledVector(dir, skip), h = c.shootRay(from, dir, max), t = Math.min(h.t, max);
		const a = { from, dir, h, hit: h.t < max, at: from.clone().addScaledVector(dir, t) }; if (!snap || !aide.on() || S.aideAim === false || a.hit && (h.unit || h.kind === 'npc' && !(h.npc.foe && h.npc.threat < 2) || h.kind === 'car' && h.car !== grab?.o || h.kind === 'heli' || h.kind === 'target' || h.kind === 'remote' && !guarded(h.remote))) return a;
		const q = meant(from, dir, max); return q ? toward(from, q, max) : a;
	}
	const kindOf = m => m.kind === 'player' ? { kind: 'remote', remote: m.o } : m.kind === 'car' ? { kind: 'car', car: m.o } : m.kind === 'air' ? { kind: 'air', unit: m.o } : { kind: 'npc', npc: m.o };
	function toward(from, m) { const at = chest(m.o), dir = at.clone().sub(from), l = dir.length() || 1; dir.divideScalar(l); return { from, dir, h: { ...kindOf(m), t: l }, hit: true, at, auto: true }; }
	// the enemy the assistant goes for if he is in the picture, else whoever stands close to the middle of it (wide: how generous)
	function meant(from, dir, max, wide = 1, not = null) {
		const L = []; for (const m of marks) { if (gone_(m.o) || m.o === not || m.o.fly || m.kind === 'player' && guarded(m.o)) continue; const v = chest(m.o).sub(from), l = v.length(); if (l > max || l < .5) continue; const cos = v.dot(dir) / l, foe = m.threat >= 2, off = Math.acos(clamp(cos, -1, 1)); if (foe && cos > .5) L.push([m, off * .5 - (m.o === tgt ? 9 : 2), v, l]); else if (off < (.085 + Math.atan((m.kind === 'air' ? 3.5 : 1.3) / l)) * wide) L.push([m, off, v, l]); }
		L.sort((a, b) => a[1] - b[1]); for (const [m, , v, l] of L.slice(0, 4)) if (c.wall(from, v.divideScalar(l), l) > l - slack(m.o)) return m; return null;
	}
	// where shots leave: the tips of the two upper blades, over the shoulders. In first person beside the view
	function tip(i) { if (S.view === 'first') { const d = look(); return camera.position.clone().addScaledVector(d, .9).addScaledVector(rightOf(d), i % 2 ? -.62 : .62).add(new V3(0, .42, 0)); } return W.suit.finTip(i % 2, .96, new V3()); }
	const hand = () => { if (S.view === 'first') { const d = look(); return camera.position.clone().addScaledVector(d, .7).addScaledVector(rightOf(d), .32).add(new V3(0, -.22, 0)); } return W.bone('R Hand'); };
	// helicopters, planes and boats: the police helicopter and everything that stands or floats about. They are neither cars nor people
	const airs = () => c.airs ? c.airs() : [], isAir = o => !!o && (o === game.heli || !!o.D && !!o.obj && !o.V), AIR = 900, slack = o => isAir(o) ? 9 : 1.2; // slack: the line to its middle ends at its own hull
	function hurtAir(o, dmg) { if (!o || gone_(o) || o === grab?.o) return; dmg *= pw(); gain(Math.min(dmg, 200) * .03); wounds.set(o, time); focus = o; game.hitMark = .15; for (let i = 0; i < 5; i++) c.spark(chest(o).add(new V3((R() - .5) * 2.5, (R() - .5) * 1.5, (R() - .5) * 2.5)), new V3(R() - .5, R(), R() - .5).multiplyScalar(7), HUE()); c.hitFx('car'); if (o === game.heli) { o.hp -= dmg; if (o.hp <= 0) took(o, 20); c.crime(1); } else { o.sk = (o.sk ?? AIR) - dmg; c.crime(.3); if (o.sk <= 0) { o.sk = AIR; o.fly = false; c.airWreck(o); } } }
	const metOf = a => { const h = a.h; return h.npc || h.car || h.remote || h.unit || (h.kind === 'heli' ? game.heli : null); };
	const guarded = r => r.s?.sp === 1 || c.friendly(r), gone_ = o => o.dead || o.wrecked || o.s?.d || o.D && o.out > 0 || o === game.heli && o.hp <= 0;
	const chest = o => o.foe ? o.pos.clone() : o.car || o.air ? o.pos.clone().setY(o.pos.y + .8) : o.pos.clone().setY(o.pos.y + 1.15);
	function hurtMan(n, dmg, dir, power = 5) {
		if (n.safe || n.dead || !n.model) return; /* a car that was just taken away */ if (n.foe) { dmg *= pw(); gain(Math.min(dmg, 120) * .035); wounds.set(n, time); focus = n; game.hitMark = .15; c.hitFoe(n, dmg); if (n.dead) took(n, 12); return; } dmg *= pw(); gain(Math.min(dmg, 120) * .035); wounds.set(n, time); n.hp -= dmg; c.knock(n, dir, power); c.spark(chest(n), new V3((R() - .5) * 3, 3, (R() - .5) * 3), HUE()); game.hitMark = .15; focus = n;
		if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); c.hitFx('kill'); took(n, n.boss ? 30 : 5); } else { if (n.armed && !n.armHurt || n.cop || n.boss) n.hostile = Math.max(n.hostile || 0, 20); else n.flee = 8; c.crime(.5); c.hitFx('body'); }
	}
	function hurtCar(o, dmg) { if (c.safeAt?.(o.pos) || o.wrecked || o === me().car || o === grab?.o) return; dmg *= pw(); gain(Math.min(dmg, 100) * .02); wounds.set(o, time); const h0 = o.health; o.health = Math.max(0, o.health - dmg * (o.V?.armorK || 1)); if (h0 > 0 && o.health <= 0) took(o, o.police ? 9 : 5); o.shotByPlayer = true; game.hitMark = .15; for (let i = 0; i < 4; i++) c.spark(o.pos.clone().add(new V3((R() - .5) * 2, 1, (R() - .5) * 2)), new V3(R() - .5, R(), R() - .5).multiplyScalar(6), HUE()); c.crime(o.police ? 1 : .3); }
	function hurtMate(r, dmg) { if (c.safeAt?.(r.pos) || r.s?.d || guarded(r)) return; dmg = Math.min(T_.cap, dmg * T_.pvp * (1 + .1 * drones.length) * (kill.on ? 1.6 : 1)); gain(dmg * .12); wounds.set(r, time); c.online.hit(r, dmg, !!r.car); game.hitMark = .15; focus = r; c.hitFx(r.car ? 'car' : 'body'); }
	// from the one that was hit it leaps on to those round about, further in the rain and by the water. A leap never starts another; so many a moment and no more
	let sparks = 0, leapAt = 0; const wetAt = p => c.wet?.(p.x, p.z);
	function leap(from, o0, dmg, n = 3, id = 'leap') {
		if (time < leapAt || sparks <= 0) return; if (id === 'shot') leapAt = time + (kill.on ? .1 : .16); const wet = wetAt(from), reach = T_.area * (wet ? 24 : 12) * (kill.on ? 1.4 : 1), used = new Set([o0, me().car, grab?.o]); n = Math.min(T_.leap, Math.ceil((n + (wet ? 3 : 0)) * (kill.on ? 1.7 : 1)), mob ? 5 : 9); let at_ = from.clone();
		for (let i = 0; i < n && sparks > 0; i++) { let b = null, bd = reach; const go = o => { if (used.has(o) || gone_(o) || o.fly || o.owned) return; const d = o.pos.distanceTo(at_) - (isAir(o) ? 6 : o.r || 0); if (d < bd) { bd = d; b = o; } }; folk().forEach(go); cars.forEach(go); airs().forEach(go); if (c.online?.on) for (const r of c.online.remotes()) if (foePlayer(r)) go(r); if (!b) return;
			used.add(b); sparks--; const e = chest(b), a = at_, k = dmg * (1 - .08 * i); at(.045 * (i + 1), () => { if (gone_(b)) return; arcs.bolt(a, e, { w: .03, life: .2, jag: .16, forks: mob ? 0 : 1 }); if (i < 4) kit.flash(e, .7, .1); if (isAir(b)) hurtAir(b, k); else if (isCar(b)) hurtCar(b, k * .5); else if (isMate(b)) hurtMate(b, PVP.drone); else hurtMan(b, k, e.clone().sub(a).setY(.3), 4); }); at_ = e; } }
	function strike(a, id, dmg, power) { if (c.peace?.()) return; if (a.hit && c.safeAt?.(a.at)) { c.provoke?.(); return; } // whatever the aim met
		{ const o = a.hit && metOf(a); if (o) leap(a.at, o, dmg * .6, id === 'ray' ? 2 : 3, 'shot'); }
		const h = a.h; if (!a.hit) return; if (h.unit || h.kind === 'heli') hurtAir(h.unit || game.heli, dmg); else if (h.kind === 'npc') hurtMan(h.npc, dmg, a.dir, power); else if (h.kind === 'car') hurtCar(h.car, dmg); else if (h.kind === 'remote') hurtMate(h.remote, PVP[id]); else if (h.kind === 'target' || h.kind === 'prop' || id === 'shot') c.impact(h, a.dir, dmg);
	}
	function area(p, r, id, dmg, carDmg = dmg * .6, spare = null) { if (c.peace?.()) return; if (c.safeAt?.(p)) { if (id !== 'land' && id !== 'dash') c.provoke?.(); return; } // everybody round a point, less towards the edge
		r *= T_.area;
		let any = false; const k = d => 1 - .55 * d / r;
		for (const n of folk()) { if (n.dead || spare?.has(n)) continue; const d = Math.max(0, n.pos.distanceTo(p) - (n.r || 0)); if (d < r) { spare?.add(n); hurtMan(n, dmg * k(d), n.pos.clone().sub(p).setY(.5), 11 * k(d)); any = true; } }
		for (const o of cars) { if (o.wrecked || spare?.has(o)) continue; const d = o.pos.distanceTo(p); if (d < r + 1.5) { spare?.add(o); hurtCar(o, carDmg * k(Math.min(d, r))); if (o.vel) { const f = (r + 2 - d) * .9 / Math.max(d, .8); o.vel.x += (o.pos.x - p.x) * f; o.vel.y += (o.pos.z - p.z) * f; } any = true; } }
		for (const o of airs()) { if (gone_(o) || spare?.has(o)) continue; const d = o.pos.distanceTo(p); if (d < r + 4) { spare?.add(o); hurtAir(o, dmg * k(Math.min(d, r))); any = true; } }
		if (c.online?.on) for (const o of c.online.remotes()) { const d = o.pos.distanceTo(p) - (o.air ? 3 : 0); if (d < r && !spare?.has(o)) { spare?.add(o); hurtMate(o, PVP[id] * k(Math.max(0, d))); } }
		if (any && id !== 'dash' && id !== 'land') leap(p.clone().setY(p.y + .8), null, dmg * .45, id === 'swarm' || id === 'drone' ? 2 : 5);
		c.breakAt(p, r * .6); c.scare(p, r * 4); if (any) c.crime(1);
	}
	function boomAt(p, r, big = 1) { gfx(); if (++heavy > (mob ? 5 : 11)) { kit.flash(p, r * .55, .2); if (R() < .4) kit.ring(p.clone().setY(Math.max(p.y, c.groundY(p.x, p.z) + .15)), r, { life: .5 }); return; } // so many at once that nobody could tell them apart: only the light of it
		 r *= SC[yl]; big *= SC[yl]; const g0 = c.groundY(p.x, p.z), low = p.y - g0 < 2.6; kit.flash(p, Math.min(17, r * .62), .16 + Math.min(.4, r * .012)); if (low) { kit.crack(new V3(p.x, g0 + .03, p.z), r * .62); for (let i = 0, n = mob ? 4 : 9; i < n; i++) { const a = i / n * 6.28 + R(); c.smoke(new V3(p.x + Math.sin(a) * r * .28, g0 + .25, p.z + Math.cos(a) * r * .28), 0x8d8996, .7 + r * .09, 1.1 + R() * .8); } } else c.smoke(p, 0x6f6a7c, r * .16, 1.2); kit.burst(p, r * .75, c.groundY, big); kit.ring(p.clone().setY(Math.max(p.y, c.groundY(p.x, p.z) + .15)), r, { life: .45 + r * .012, b: 1.1 }); c.glow(p, HUE(), 160 * big); const v = vol(p, 260); if (v > .03) { crack(v, .6); c.boom(v * .55 * Math.min(1.4, big), p); } c.shake(clamp(big * .34 * (1 - near(p) / 60), 0, .5)); for (let i = 0; i < (mob ? 6 : 16); i++) c.spark(p, new V3(R() - .5, .3 + R(), R() - .5).multiplyScalar(6 + R() * 9 * big), i % 2 ? HUE() : 0xe8d8ff); }

	// anybody or anything, by what it is
	function hurtAny(o, dmg, pvp, dir, power = 6) { if (isAir(o)) hurtAir(o, dmg); else if (isCar(o)) hurtCar(o, dmg * .7); else if (isMate(o)) hurtMate(o, pvp); else hurtMan(o, dmg, dir, power); }
	// slow time: offline the world crawls and the player does not; online nobody else can be slowed, so only he gets faster
	const slowS = { t: 0, cd: 0, deep: false }, off_ = () => slowS.deep ? .07 : .24, net_ = () => !!c.online?.on, world = () => slowS.t > 0 && active() && !net_() ? off_() : 1, pace = () => slowS.t > 0 && active() ? net_() ? slowS.deep ? 2.2 : T_.pace : 1.15 / off_() : 1;
	function slowGo(t, auto_) { slowS.deep = over; slowS.t = Math.max(slowS.t, t); slowS.cd = 16; const o = me().pos.clone().add(new V3(0, 1, 0)); kit.ring(o, 9, { life: .7, b: .9 }); kit.ring(o, 5, { life: .5 }); c.tone(260, .5, 'sine', .07); c.tone(130, .8, 'triangle', .06); c.toast(net_() ? `${nameOf('slow')} · 내가 더 빨라져요` : nameOf('slow')); if (auto_) aide.say('slow', kill.on ? ['느리네요.'] : ['위험해서 시간을 늦췄어요.', '지금 피하세요. 천천히 보일 거예요.'], { p: 3, gap: 10 }); }
	// what the shield has stored goes back at those who sent it, or at whoever is meant
	function giveBack() {
		const n0 = sh.store; if (!(n0 >= 40)) return false; sh.store = 0; const o = me().pos.clone().add(new V3(0, 1.3, 0)), L = marks.filter(m => (m.threat >= 2 || m.o === focus) && !gone_(m.o) && m.d < 130 && (m.kind !== 'player' || foePlayer(m.o))).slice(0, mob ? 6 : 10), a = aim(130), T = metOf(a); if (T && !L.some(m => m.o === T)) L.unshift({ o: T }); const dmg = 180 + n0 * 5 / Math.max(1, L.length);
		kit.ring(o, 12, { life: .5, b: 1.6 }); kit.ring(o, 6, { life: .35 }); c.glow(o, HUE(), 180); c.boom(.4, o); crack(1, .6); c.shake(.35); faceT = .6; castT = 0; if (!L.length) { const g = a.at.clone(); arcs.bolt(o, g, { w: .09, life: .3, forks: 3 }); boomAt(g, 10, 1.5); area(g, 10, 'swarm', dmg); netShot('rk', o, g, true); }
		L.forEach((m, i) => at(i * .03, () => { if (gone_(m.o)) return; const e = chest(m.o); arcs.bolt(o, e, { w: .06, life: .26, forks: 1 }); kit.flash(e, 1.6, .14); hurtAny(m.o, dmg, Math.min(60, PVP.swarm + n0 * .05), e.clone().sub(o), 12); if (i < 4) netShot('z', o, e, true); })); c.toast('흡수한 공격을 되돌렸어요'); aide.say('back', kill.on ? ['돌려줬습니다.'] : ['받은 만큼 돌려줬어요.', '전부 되돌렸어요!'], { p: 2, gap: 8 }); return true;
	}
	// a place to stand (or hang) behind him: nothing solid between it and him, on the same floor, and nothing pushes one out of it
	function behind(o) {
		const p = me(), e = chest(o), r = isAir(o) ? 9 : isCar(o) ? 3.6 : 2 + (o.r || 0), yaw = isMate(o) || isCar(o) || isAir(o) ? null : o.yaw, d0 = yaw != null ? Math.atan2(-Math.sin(yaw), -Math.cos(yaw)) : Math.atan2(o.pos.x - p.pos.x, o.pos.z - p.pos.z), was = p.pos.clone(); let to = null;
		for (const t of [0, .6, -.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, 3.14]) { const a = d0 + t, d = new V3(Math.sin(a), 0, Math.cos(a)); if (c.wall(e, d, r + .7) < r + .6) continue; const q = o.pos.clone().addScaledVector(d, r), f = c.floorAt(q.x, q.z, q.y + .6), high = o.pos.y - c.groundY(o.pos.x, o.pos.z) > 3; if (high && (isAir(o) || o.foe)) q.y = Math.max(q.y, f + .1); else { if (Math.abs(f - o.pos.y) > 1.6) continue; q.y = f; }
			p.pos.copy(q); p.collide(.38); const off = p.pos.distanceTo(q); p.pos.copy(was); if (off < .25) { to = q; break; } } return to;
	}

	// ---------------------------------------------------------------- attacks
	const A = {
		shot() { const a = aim(110), m = tip(side ^= 1); arcs.bolt(m, a.at, { w: .021, life: .15, jag: .09, forks: 2 }); if (a.hit) kit.flash(a.at, .55, .12); if (near(a.at) > 1.5) for (let i = 0; i < 3; i++) c.spark(a.at, a.dir.clone().multiplyScalar(-3).add(new V3(R() - .5, R(), R() - .5).multiplyScalar(5)), HUE()); c.glow(a.at, HUE(), 40); strike(a, 'shot', 150, 5); crack(.8); faceT = .5; netShot('z', m, a.at); assist('shot', a); },
		ray() { const a = aim(120), w = .016; if (a.hit) kit.flash(a.at, .5 + R() * .25, .1); for (const i of [0, 1]) arcs.bolt(tip(i), a.at, { w, life: .11, jag: .012, k: 1.15, n: 4 }); if (R() < .5) arcs.bolt(a.at, a.at.clone().add(new V3(R() - .5, R(), R() - .5).multiplyScalar(1.6)), { w: .008, life: .16 }); c.glow(a.at, HUE(), 60); strike(a, 'ray', 80, 2); if ((rayT += .09) > .18) { rayT = 0; c.tone(420 + R() * 30, .2, 'sawtooth', .018); c.tone(847, .2, 'sine', .02); } faceT = .4; netShot('l', tip(0), a.at); if (R() < .4) assist('shot', a); },
		spear() { castT = 0; faceT = .8; flow.to(() => W.spot(), o => o.copy(hand()), few(70), { life: .2, area: .1, delay: .08 }); hum(.8, 190); at(.23, () => { const a = aim(180), p = hand(); kit.flash(p, .7, .14); c.shake(.12); throwIt('spear', p, a.at.clone().sub(p).normalize(), a.at, a.hit ? metOf(a) : null); netShot('sp', p, a.at, true); assist('dart', a); }); },
		rocket() { faceT = .6; const a = aim(240), p = tip(side ^= 1); flow.to(() => W.spot(), o => o.copy(p), few(30), { life: .16, delay: .05 }); throwIt('rocket', p, a.at.clone().sub(p).normalize(), a.at); c.noise(.22, 'bandpass', 700, .5, .6); c.tone(90, .35, 'sawtooth', .05); netShot('rk', p, a.at, true); assist('dart', a); },
		swarm() {
			faceT = .9; const a = aim(110), d = a.dir, list = marks.filter(m => !gone_(m.o) && m.o.pos.distanceTo(me().pos) < 110 && chest(m.o).sub(a.from).normalize().dot(d) > .78 && !(m.kind === 'player' && guarded(m.o)) && !(m.kind === 'npc' && m.threat < 1 && marks.some(q => q.threat >= 2))).slice(0, 6), ends = [];
			for (let i = 0; i < 10; i++) { const T = list.length ? list[i % list.length].o : null, e = T ? chest(T) : a.at.clone().add(new V3(R() - .5, 0, R() - .5).multiplyScalar(6)); ends.push(e); at(i * .06, () => { const s = i % 2 ? 1 : -1, p = tip(i); throwIt('dart', p, look().multiplyScalar(.6).addScaledVector(rightOf(d), s * (.3 + R() * .35)).add(new V3(0, .42 + R() * .25, 0)).normalize(), e, T); c.noise(.08, 'bandpass', 1500 + R() * 600, .16, .5); }); } assist('dart', a, list);
			flow.to(() => W.spot(), o => o.copy(tip(0)), few(60), { life: .3 }); emit({ k: 'sw', a: arr(tip(0)), b: ends.map(arr) });
		},
		emp() { const p = me().pos.clone().add(new V3(0, 1, 0)); pulse(p); hum(1, 70); c.shake(.35); emit({ k: 'em', a: arr(p) }); for (const o of cars) if (o.pos.distanceTo(p) < 28 * T_.area) { hurtCar(o, 120); o.vel?.multiplyScalar(.1); } for (const n of folk()) if (!n.dead && n.pos.distanceTo(p) < 26 * T_.area) hurtMan(n, 160, n.pos.clone().sub(p), 4); if (c.online?.on) for (const o of c.online.remotes()) if (o.pos.distanceTo(p) < 24 * T_.area) hurtMate(o, PVP.emp); for (const o of airs()) if (o.pos.distanceTo(p) < 60 * T_.area) hurtAir(o, 200); c.scare(p, 50); leap(p, null, 160, 6); assist('wave'); },
		// once: grabs a car or somebody and holds on; again: throws it at whoever the assistant picks. With nothing about, a lump of the road
		chain() {
			if (grab) { hurl(); return; } faceT = .8; const { o: eye, d } = c.aimRay(), p = S.view === 'first' ? hand() : W.bone('L Hand'), a = aim(45, false), ok = m => m.kind === 'air' ? !T_.lite && !m.o.fly : m.kind === 'car' ? !m.o.modeCar && !m.o.wrecked && !m.o.V.dev : m.kind === 'npc' && !m.o.mob && npcs.includes(m.o);
			const far_ = aim(110, false), sky_ = far_.h.unit || (far_.h.kind === 'heli' ? game.heli : null); let T = far_.hit && sky_ && !T_.lite ? { kind: 'air', o: sky_ } : a.hit && a.h.kind === 'car' ? { kind: 'car', o: a.h.car } : a.hit && a.h.kind === 'npc' ? { kind: 'npc', o: a.h.npc } : a.hit && a.h.kind === 'remote' ? { kind: 'player', o: a.h.remote } : null;
			if (!T || T.kind !== 'player' && !ok(T)) { let best = null, bs = 1e9; for (const m of near_(48, 110)) { if (!ok(m)) continue; const v = chest(m.o).sub(eye), l = v.length(), off = Math.acos(clamp(v.dot(d) / l, -1, 1)), sc = off * 40 + m.d * .6 - (m.kind === 'car' ? 6 : 0) - (m.kind === 'air' ? off < .3 ? 30 : -20 : 0); if (off < .75 && sc < bs && c.wall(eye, v.divideScalar(l), l) > l - (m.kind === 'air' ? 9 : 1.5)) { bs = sc; best = m; } } T = best || (T && !ok(T) ? null : T); }
			const e = T ? chest(T.o) : new V3(); if (!T) { const f = new V3(d.x, 0, d.z).normalize(); e.copy(me().pos).addScaledVector(f, 5); e.y = c.groundY(e.x, e.z) + .2; }
			for (let i = 0; i < 5; i++) flow.to(p, o => o.copy(p).lerp(e, (i + 1) / 5), few(22), { life: .16 + i * .05, area: .05, delay: .03 }); arcs.bolt(p, e, { w: .016, life: .3, jag: .16 }); c.noise(.12, 'bandpass', 900, .25, .5); crack(.6, .7); netShot('z', p, e, true);
			if (T?.kind === 'player') { hurtMate(T.o, PVP.chain); assist('shot', aim(45)); return; } // nobody can hold another player: a jolt instead
			if (T?.kind === 'air') { T.o.fly = true; T.o.ghost = 0; if (T.o === game.heli) c.crime(1); }
			grab = T ? { car: T.kind === 'car' || T.kind === 'air', air: T.kind === 'air', o: T.o, at: T.o.pos.clone(), t: 0 } : { rock: kit.rock(), car: false, o: null, at: e.clone(), t: 0 }; if (!T) { kit.crack(e.clone().setY(e.y - .15), 2.4); c.thud(.8); for (let i = 0; i < 4; i++) c.smoke(e, 0x8d8996, .8, .9); }
			aide.say('grab', ['잡았어요. 다시 누르면 던져요.', '묶었어요. 던질 때 말해 주세요.', '들었어요. 표적은 제가 볼게요.'], { gap: 14 });
		},
		sky() { const a = aim(200), p = a.at.clone(); if (!a.hit) p.copy(me().pos).addScaledVector(new V3(a.dir.x, 0, a.dir.z).normalize(), 60); p.y = Math.max(a.hit ? p.y : -9, c.groundY(p.x, p.z)); drop(p, true); emit({ k: 'sk', a: arr(p) }); hum(.8, 95); faceT = .6; drones.forEach((q, i) => at(.25 + i * .12, () => { const b = p.clone().add(new V3((R() - .5) * 22, 0, (R() - .5) * 22)); b.y = c.groundY(b.x, b.z); arcs.bolt(q.p, b, { w: .03, life: .3, forks: 2 }); boomAt(b, 7, 1); area(b, 7, 'sky', 260, 200); })); },
		burst() { const p = me().pos.clone().add(new V3(0, .9, 0)); charge(p); emit({ k: 'bu', a: arr(p) }); at(.22, () => { const q = me().pos.clone().add(new V3(0, .9, 0)); boomAt(q, 20, 1.9); area(q, 20, 'burst', 900, 600); }); at(.5, () => assist('wave')); },
		ult() { unleash(); },
		blade() {
			faceT = .5; castT = .3; bladeT = bladeT > 1.3 ? 0 : .02; const p = me(), f = S.view === 'first' || fly.on ? look() : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)), r = rightOf(f), o = p.pos.clone().add(new V3(0, 1.25, 0)); if (bladeT === 0) flow.to(() => W.spot(), q => q.copy(hand()), few(60), { life: .22, area: .3 });
			kit.slash(o, f, side ? 1 : -1, side ? .62 : -.55, 2.7); const e0 = o.clone().addScaledVector(f, 2.2); arcs.bolt(e0.clone().addScaledVector(r, side ? 1.4 : -1.4), e0.clone().addScaledVector(r, side ? -1.2 : 1.2).add(new V3(0, .3, 0)), { w: .012, life: .2, jag: .2, forks: 2, delay: .05 }); side ^= 1; c.noise(.2, 'bandpass', 2400, .14, .5); crack(.6, 1.3); emit({ k: 'bl', a: arr(o), b: arr(o.clone().addScaledVector(f, 2.3)) });
			const inCone = (q, reach) => { const d = q.clone().sub(p.pos), l = d.length(); return l < reach && (l < 1 || d.divideScalar(l).dot(f) > .3); };
			for (const n of folk()) if (!n.dead && inCone(n.pos, 5)) hurtMan(n, 320, f, 10); for (const k of cars) if (inCone(k.pos, 5.8)) hurtCar(k, 70); for (const k of airs()) if (inCone(k.pos, 9)) hurtAir(k, 320); if (c.online?.on) for (const q of c.online.remotes()) if (inCone(q.pos, q.car ? 5.8 : 5)) hurtMate(q, PVP.blade); c.breakAt(o.clone().addScaledVector(f, 1.6), 1.6); assist('shot', aim(9));
		},
		dash() { const p = me(), L = look(), m = c.move(); let d = fly.on ? L : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)); if (Math.abs(m.s) > .5 && Math.abs(m.f) < .4) d = rightOf(d).multiplyScalar(Math.sign(m.s)); Object.assign(dashS, { t: .26, d: d.clone() }); dashS.hit = new Set(); if (fly.on) fly.gas = Math.min(top(), Math.max(fly.gas, fly.speed) + 160 * T_.acc); for (const q of drones) arcs.bolt(q.p, p.pos.clone().add(new V3(0, 1, 0)), { w: .012, life: .25 }); const o = p.pos.clone().add(new V3(0, 1, 0)); kit.ring(o, 3.2, { life: .35, n: d }); arcs.bolt(o, o.clone().addScaledVector(d, 11), { w: .03, life: .3, forks: 3 }); c.noise(.25, 'lowpass', 900, .3, .5); crack(.9, .6); c.shake(.25); emit({ k: 'da', a: arr(o), b: arr(o.clone().addScaledVector(d, 11)) }); },
		blink() { // gone in a bolt, there behind him, and he is hit
			const p = me(), far = T_.blink * (over ? 2 : 1), { o: eye, d } = c.aimRay(), a = aim(far), T0 = metOf(a) || meant(eye, d, far, 4)?.o || (tgt && !gone_(tgt) && tgt.pos.distanceTo(p.pos) < 140 ? tgt : null), T = T0 && T0 !== grab?.o && !(isMate(T0) && guarded(T0)) ? T0 : null, from = p.pos.clone().add(new V3(0, 1.1, 0)); let q = T ? behind(T) : null;
			if (!q) { const f = fly.on ? look() : new V3(d.x, 0, d.z).normalize(), s = c.wall(from, f, 26), q0 = p.pos.clone().addScaledVector(f, Math.max(0, Math.min(24, T_.blink * .4, s - 1.2))), g = c.floorAt(q0.x, q0.z, Math.max(q0.y, p.pos.y) + .5); q0.y = fly.on ? Math.max(q0.y, g + .1) : g; const was = p.pos.clone(); p.pos.copy(q0); p.collide(.38); const off = p.pos.distanceTo(q0); p.pos.copy(was); if (off > .6 || s < 3) { cool.blink = .3; energy = Math.min(100, energy + cost('blink')[0]); say('!갈 자리가 없어요'); return; } q = q0; }
			kit.ring(from, 3, { life: .3 }); flow.off(from, null, few(50), { speed: 5, life: .5 }); p.pos.copy(q); const e = q.clone().add(new V3(0, 1.1, 0)); for (let i = 0; i < (mob ? 2 : 4); i++) arcs.bolt(from, e, { w: .05 + i * .02, life: .22 + i * .05, jag: .1, forks: 2 }); kit.flash(e, 1.8, .16); kit.ring(e, 4, { life: .35, b: 1.3 }); crack(1, .8); c.noise(.25, 'highpass', 1800, .2, .5); c.shake(.2); emit({ k: 'da', a: arr(from), b: arr(e) }); faceT = .6;
			if (!T) return; p.vel.set(0, 0, 0); fly.gas = 0; if (q.y - c.floorAt(q.x, q.z, q.y + .3) > 1.5) { fly.on = true; p.onGround = false; } const b = chest(T), v = b.clone().sub(e); p.camYaw = Math.atan2(v.x, v.z); p.camPitch = clamp(Math.atan2(v.y, Math.hypot(v.x, v.z)), -1, 1); p.yaw = p.camYaw; auto.yaw = null; c.snap?.(); castT = .3; at(.07, () => { if (gone_(T)) return; const g = chest(T); kit.slash(e, v.clone().normalize(), 1, .4, 2.9); kit.flash(g, 1.4, .14); hurtAny(T, 900, PVP.blade, v, 14); leap(g, T, 300, 4); });
		},
		slow() { slowGo((net_() ? 6 : over ? 8 : 5) * T_.slow); },
		bubble() { raise('bubble'); }, nano() { raise('nano'); }, front() { raise('front'); },
		drone() { // as many at once as the grains allow
			const g = cost('drone')[1]; let n = 0; do { const p = me(), d = { p: p.pos.clone().add(new V3((R() - .5) * 2, 2.1, (R() - .5) * 2)), v: new V3(), hp: 420, cool: .6 + R() * .3, born: -n * .14, o: kit.drone(), i: drones.length, f: new V3(0, 0, 1), T: null, seekT: 0 }; drones.push(d); flow.to(() => W.spot(), o => o.copy(d.p), few(80), { life: .6, area: .2, bend: .6, delay: .3 + n * .14 }); if (++n && drones.length < T_.drones && grain >= g + 6) grain -= g; else break; } while (drones.length < T_.drones);
			hum(.7, 330); say(`드론 ${drones.length}대 · 출력 +${drones.length * 20}%`); aide.say('drones', [`드론 ${drones.length}대, 대열에 붙였어요.`, `드론 ${drones.length}대가 모든 기술을 도와요.`], { gap: 10 });
		},
		mode() { droneMode = droneMode === 0 ? 1 : 0; say(droneMode ? '드론 원격 · 내가 겨누는 곳을 같이 쏴요' : '드론 호위 · 곁에서 위협을 막아요'); hum(.5, droneMode ? 330 : 440); },
		hunt() { droneMode = droneMode === 2 ? 0 : 2; for (const d of drones) d.T = null; hum(.6, droneMode === 2 ? 220 : 440); if (droneMode === 2 && !drones.length && grain >= cost('drone')[1]) { grain -= cost('drone')[1]; A.drone(); } say(droneMode === 2 ? '드론 자유 사냥 켜짐 · 주변을 모두 공격해요' : '드론 자유 사냥 꺼짐 · 돌아와요'); aide.say('hunt', droneMode === 2 ? ['드론을 풀었어요. 자유 사냥이에요.', '사냥 시작. 드론이 흩어져요.'] : ['드론을 불러들여요.', '사냥 끝. 드론 복귀.'], { gap: 2, p: 2 }); },
		auto() { autoSet(!auto.on); },
		repair() { if (S.health >= 100 && !W.suit.torn && (S.energy ?? 100) >= 99) { grain = Math.min(100, grain + cost('repair')[1]); cool.repair = .6; return; } S.health = over ? 100 : Math.min(100, S.health + (8 + drones.length * 2) * T_.heal); for (const q of drones) if (R() < .5) arcs.bolt(q.p, me().pos.clone().add(new V3(0, 1, 0)), { w: .006, life: .16 }); S.energy = Math.min(100, (S.energy ?? 100) + 7 * T_.heal); W.suit.mend(.55); const s = W.bone('Spine2'); for (let i = 0; i < few(26); i++) { const q = W.spot(), off = q.clone().sub(me().pos); flow.to(s, o => o.copy(me().pos).add(off), 1, { life: .4, area: .02, bend: .3, delay: .1 }); } c.tone(560 + R() * 60, .1, 'sine', .035); },
	};
	// ---------------------------------------------------------------- 만뢰 개방: what every skill turns into. Whoever is not here gets stronger where he stands (over)
	const many_ = (n, far, not = null, hot = false) => { const L = marks.filter(m => m.d < far && m.o !== not && !gone_(m.o) && !m.o.owned && !m.o.fly && (m.kind !== 'player' || foePlayer(m.o))), H = L.filter(m => m.threat >= 2); return (H.length || hot ? H : L).slice(0, n).map(m => m.o); }; // those who mean him harm; when there is none, whoever is near
	const go_ = id => (over && B[id] || A[id])();
	const B = {
		// one bolt at what is meant, two more at other enemies in sight
		shot() { A.shot(); const o0 = focus; let n = 0; for (const o of many_(5, 110, o0, true)) { if (n >= 2) break; const m = tip(n), e = chest(o), v = e.clone().sub(m), l = v.length(); if (c.wall(m, v.clone().divideScalar(l || 1), l) < l - slack(o)) continue; n++; arcs.bolt(m, e, { w: .026, life: .15, jag: .1, forks: 1 }); kit.flash(e, .7, .1); hurtAny(o, 150, PVP.shot, v, 5); } },
		// through everybody and everything on the line, as far as the first wall
		ray() {
			const { o: eye, d } = c.aimRay(), l = Math.min(170, c.wall(eye, d, 170)), e = eye.clone().addScaledVector(d, l); for (const i of [0, 1]) arcs.bolt(tip(i), e, { w: .05, life: .12, jag: .008, k: 1.2, n: 4 }); kit.flash(e, 1.4, .1); c.glow(e, HUE(), 80); faceT = .4;
			const go = (o, r) => { if (gone_(o) || o.owned || o === me().car || o === grab?.o) return; const v = chest(o).sub(eye), t = v.dot(d); if (t < 1 || t > l + 1.5 || v.lengthSq() - t * t > r * r) return; hurtAny(o, 110, PVP.ray, d, 2); if (R() < .3) kit.flash(chest(o), .8, .1); };
			for (const n of folk()) go(n, 1 + (n.r || 0)); for (const o of cars) go(o, 2.1); for (const o of airs()) go(o, 6); if (c.online?.on) for (const r of c.online.remotes()) if (!guarded(r)) go(r, r.car ? 2.1 : 1);
			if ((rayT += .07) > .18) { rayT = 0; c.tone(300 + R() * 20, .2, 'sawtooth', .024); c.tone(603, .2, 'sine', .022); } netShot('l', tip(0), e); if (R() < .3) assist('shot', aim(120)); },
		// a fan of them, each after somebody else
		spear() { castT = 0; faceT = .8; hum(.9, 150); at(.12, () => { const a = aim(200), p = hand(), T0 = a.hit ? metOf(a) : null, L = [T0, ...many_(mob ? 2 : 4, 170, T0)], r = rightOf(a.dir), n = mob ? 3 : 5; kit.flash(p, 1.1, .14); c.shake(.16); for (let i = 0; i < n; i++) { const T = L[i] || null, s = (i % 2 ? -1 : 1) * Math.ceil(i / 2), to = T ? chest(T) : a.at.clone().addScaledVector(r, s * a.at.distanceTo(p) * .09), q = p.clone().addScaledVector(r, s * .5); throwIt('spear', q, i && T ? a.dir.clone().addScaledVector(r, s * .22).normalize() : to.clone().sub(q).normalize(), to, T); if (i < 3) emit({ k: 'sp', a: arr(q), b: arr(to) }); } assist('dart', a); }); },
		// the cut leaves the hand and runs on by itself
		blade() {
			A.blade(); const p = me(), f = S.view === 'first' || fly.on ? look() : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)), o = p.pos.clone().add(new V3(0, 1.25, 0)), l = c.wall(o, f, 48), hit = new Set(), s = side ? 1 : -1; netShot('da', o, o.clone().addScaledVector(f, Math.min(l, 40)), true);
			for (let i = 1; i < 8 && i * 6 < l; i++) at(i * .045, () => { const q = o.clone().addScaledVector(f, i * 6), r = rightOf(f); q.y = Math.max(q.y, c.groundY(q.x, q.z) + 1); kit.slash(q, f, s, s * .2, 3.4 + i * .5); arcs.bolt(q.clone().addScaledVector(r, 2.4 + i * .4), q.clone().addScaledVector(r, -2.4 - i * .4), { w: .04, life: .2, jag: .12, forks: 1 }); area(q, 5.2, 'blade', 420, 260, hit); }); },
		// twice as long, and the way behind him blows up
		dash() { A.dash(); dashS.t = .5; for (let i = 1; i < 6; i++) at(i * .09, () => { const q = me().pos.clone().add(new V3(0, .8, 0)); boomAt(q, 8, 1); area(q, 9, 'dash', 520, 320); }); },
		// one small sun
		rocket() { faceT = .7; const a = aim(300), p = tip(side ^= 1); hum(1, 80); c.shake(.2); throwIt('rocket', p, a.at.clone().sub(p).normalize(), a.at, a.hit ? metOf(a) : null, true, { v: 95, r: 30, dmg: 2200, life: 4, sun: true }); c.noise(.3, 'bandpass', 420, .8, .6); netShot('rk', p, a.at, true); assist('dart', a); },
		// from both shoulders in every direction, all round
		swarm() {
			faceT = .9; const a = aim(130), d = a.dir, L = many_(12, 140), n = mob ? 12 : 22, F = { ...FLY.dart, r: 8, dmg: 300 }, ends = [];
			for (let i = 0; i < n; i++) { const T = L.length ? L[i % L.length] : null, e = T ? chest(T) : a.at.clone().add(new V3(R() - .5, 0, R() - .5).multiplyScalar(26)); if (!T) e.y = c.groundY(e.x, e.z) + .3; ends.push(e); at(i * .025, () => { const s = i % 2 ? 1 : -1, g = R() * 1.2 - .4; throwIt('dart', tip(i), look().multiplyScalar(g).addScaledVector(rightOf(d), s * (.4 + R() * .6)).add(new V3(0, .5 + R() * .5, 0)).normalize(), e, T, true, F); if (i % 3 === 0) c.noise(.08, 'bandpass', 1500 + R() * 600, .16, .5); }); } emit({ k: 'sw', a: arr(tip(0)), b: ends.slice(0, 8).map(arr) }); },
		// everything within sixty metres stands still
		emp() {
			const p = me().pos.clone().add(new V3(0, 1, 0)), r = 60; pulse(p); kit.ring(p, r, { life: .9, b: 1.7 }); kit.ring(p, r * .7, { life: .7, b: 1.2 }); hum(1, 52); c.boom(.5, p); c.shake(.5); emit({ k: 'em', a: arr(p) });
			for (const o of cars) if (!o.wrecked && o.pos.distanceTo(p) < r) { o.vel?.set(0, 0); hurtCar(o, 160); } let k = 0; for (const n of folk()) if (!n.dead && n.pos.distanceTo(p) < r) { hurtMan(n, 320, n.pos.clone().sub(p).setY(.6), 14); if (k++ < (mob ? 5 : 12)) arcs.bolt(p, chest(n), { w: .02, life: .3, forks: 1 }); } for (const o of airs()) if (!gone_(o) && o.pos.distanceTo(p) < 120) hurtAir(o, 700); if (c.online?.on) for (const o of c.online.remotes()) if (o.pos.distanceTo(p) < r) hurtMate(o, PVP.emp); c.scare(p, 110); assist('wave'); },
		// gone, there, and shadows of him strike everybody else at the same time
		blink() { const T0 = focus; A.blink(); at(.1, () => { const o = me().pos.clone().add(new V3(0, 1.2, 0)); many_(mob ? 4 : 8, 70, T0).forEach((T, i) => at(i * .045, () => { if (gone_(T)) return; const e = chest(T), a = R() * 6.28, q = e.clone().add(new V3(Math.sin(a) * 3.4, .6, Math.cos(a) * 3.4)); arcs.bolt(o, q, { w: .035, life: .22, forks: 1 }); kit.slash(q, e.clone().sub(q).normalize(), i % 2 ? 1 : -1, .4, 3); kit.flash(e, 1.5, .14); hurtAny(T, 800, PVP.blade, e.clone().sub(q), 13); if (i < 3) emit({ k: 'da', a: arr(o), b: arr(e) }); })); }); },
		// takes hold of one and drags in everybody round about
		chain() { const had = grab; A.chain(); if (had || !grab) return; const p = me(), g0 = grab.o; let n = 0; for (const o of many_(9, 34, g0)) { if (n >= (mob ? 4 : 7) || !man(o) || o.foe || pulls.some(q => q.n === o)) continue; n++; arcs.bolt(hand(), chest(o), { w: .022, life: .35, jag: .14 }); hurtMan(o, 60, p.pos.clone().sub(o.pos).setY(.4), 3); if (!o.dead) pulls.push({ n: o, from: o.pos.clone(), t: -.05 * n }); } },
		// a cloudburst: first where he points, then on every enemy, then anywhere about
		sky() { const a = aim(220), p = a.at.clone(), n = mob ? 5 : 10; if (!a.hit) p.copy(me().pos).addScaledVector(new V3(a.dir.x, 0, a.dir.z).normalize(), 60); const L = many_(n - 1, 200); hum(1, 70); faceT = .7; for (let i = 0; i < n; i++) at(i * .08, () => { const T = i ? L[i - 1] : null, r = 14 + R() * 34, w = R() * 6.28, q = i === 0 ? p.clone() : T && !gone_(T) ? T.pos.clone() : new V3(p.x + Math.sin(w) * r, -9, p.z + Math.cos(w) * r); q.y = Math.max(i === 0 && !a.hit || i && !T ? -9 : q.y, c.groundY(q.x, q.z)); if (strikes.length > (mob ? 9 : 20)) { kit.flash(q, 9, .2); area(q, 16, 'sky', 900, 700); } else drop(q, true); if (i < 4) emit({ k: 'sk', a: arr(q) }); }); },
		// three walls of it, one behind the other
		burst() { const p = me().pos.clone().add(new V3(0, .9, 0)); charge(p); emit({ k: 'bu', a: arr(p) }); [22, 36, 52].forEach((r, i) => at(.16 + i * .2, () => { const q = me().pos.clone().add(new V3(0, .9, 0)); heavy = Math.min(heavy, 3); boomAt(q, r, 1.5 + i * .2); kit.ring(q, r * 1.1, { life: .6, b: 1.6 }); area(q, r, 'burst', 950 - i * 150, 650); })); at(.7, () => assist('wave')); },
	};
	function surge(dt, on) { // opens, closes, and what it does by itself
		if (ult < SHUT) kept = false; if (!over && !T_.lite && on && (ult >= OPEN || kept)) {
			over = true; kept = false; tint(own()); grainHue(own()); for (const k in cool) if (k !== 'kill') cool[k] = 0; energy = grain = 100; tired = false; if (sh.type) { sh.max *= 4; sh.hp = sh.max; } castT = 0; faceT = 1.4; heavy = 0; hum(1, 48); c.shake(.6);
			for (let i = 0; i < 3; i++) at(i * .17, () => { const q = me().pos.clone().add(new V3(0, 1, 0)); kit.ring(q, 8 + i * 8, { life: .7, b: 1.8 }); for (let j = 0; j < (mob ? 3 : 7); j++) { const a = R() * 6.28, b = new V3(q.x + Math.sin(a) * (4 + R() * 9), 0, q.z + Math.cos(a) * (4 + R() * 9)); b.y = c.groundY(b.x, b.z); arcs.bolt(q, b, { w: .03, life: .4, forks: 2 }); } }); { const q = me().pos.clone().add(new V3(0, 1.2, 0)); for (let j = 0; j < (mob ? 2 : 4); j++) arcs.bolt(new V3(q.x + (R() - .5) * 24, q.y + 130, q.z + (R() - .5) * 24), q, { w: .16, life: .6, k: 1.3, forks: 3, delay: j * .06 }); kit.crack(new V3(q.x, c.groundY(q.x, q.z) + .03, q.z), 9); c.boom(1, q); c.glow(q, HUE(), 260); emit({ k: 'ld', a: arr(q), r: 14 }); }
			c.toast(`⚡ ${SURGE} · 스킬이 바뀌고 쿨타임이 사라졌어요`); aide.say('open', kill.on ? ['만뢰 개방. 막을 수 있는 건 없습니다.'] : ['만뢰 개방! 이제 쉬지 않고 쓸 수 있어요.', '게이지 천 퍼센트. 전부 열었어요!'], { p: 3, gap: 1 });
		} else if (over && (T_.lite || ult < SHUT)) { over = false; tint(own()); grainHue(own()); slowS.deep = false; if (sh.type) { sh.max /= 4; sh.hp = Math.min(sh.hp, sh.max); } for (const k in cool) cool[k] = Math.max(cool[k], .3); kit.ring(me().pos.clone().add(new V3(0, 1, 0)), 7, { life: .6 }); hum(.7, 120); c.toast(`${SURGE}이 닫혔어요 · 다시 ${OPEN}%를 모으세요`); aide.say('shut', ['만뢰가 닫혔어요. 다시 모아 봐요.'], { p: 3, gap: 1 }); }
		if (!over || !on) return; energy = grain = 100; const p = me(); if (S.health < 100) S.health = Math.min(100, S.health + 6 * dt);
		if ((overT -= dt) <= 0 && S.view !== 'first') { overT = mob ? .09 : .045; const a = time * 5, h = time * 1.1 % 1; for (const s of mob ? [0] : [0, 3.14]) { const q = k => new V3(p.pos.x + Math.sin(a + s + k) * .95, p.pos.y + .1 + ((h + k * .16) % 1) * 2.1, p.pos.z + Math.cos(a + s + k) * .95); arcs.bolt(q(0), q(.8), { w: .013, life: .2, jag: .22, forks: R() < .3 ? 1 : 0 }); } } // it climbs round him from the feet up
		if (sh.type && (zapS -= dt) <= 0) { zapS = .35; const o = p.pos.clone().add(new V3(0, 1.2, 0)); for (const T of many_(4, 15, null, true)) { const e = chest(T); arcs.bolt(o, e, { w: .03, life: .2, forks: 1 }); kit.flash(e, .8, .1); hurtAny(T, 260, PVP.drone, e.clone().sub(o), 9); } } // whoever comes near the shield
	}

	let netT = 0; function netShot(k, a, b, must) { if (!must && netT > 0) return; netT = .16; emit({ k, a: arr(a), b: arr(b) }); }
	function pulse(p) { gfx(); kit.ring(p, 22, { life: .8, b: 1.5 }); kit.ring(p, 13, { life: .55 }); for (let i = 0; i < (mob ? 5 : 10); i++) { const a = i / 10 * 6.28 * (mob ? 2 : 1), q = new V3(p.x + Math.sin(a) * 14, 0, p.z + Math.cos(a) * 14); q.y = c.groundY(q.x, q.z) + .1; arcs.bolt(p, q, { w: .018, life: .35, jag: .22, forks: 1, delay: R() * .15 }); } c.glow(p, HUE(), 200); crack(vol(p), .5); }
	function charge(p) { for (let i = 0; i < 8; i++) { const a = i / 8 * 6.28; arcs.bolt(new V3(p.x + Math.sin(a) * 4, p.y + 2.4, p.z + Math.cos(a) * 4), p, { w: .012, life: .2, delay: i * .012 }); } }
	function drop(p, mine) { gfx(); strikes.push({ y: yl, p, t: 0, mine }); kit.ring(p.clone().add(new V3(0, .2, 0)), 16, { life: .8, b: .7 }); }
	function sky(q) { const p = q.p; tint(q.y); if (q.soft) { boomAt(p, 14, 1.7); return; } for (let i = 0; i < (mob ? 3 : 6); i++) { const a = new V3(p.x + (R() - .5) * 26, p.y + 110 + R() * 20, p.z + (R() - .5) * 26), b = i ? new V3(p.x + (R() - .5) * 14, p.y, p.z + (R() - .5) * 14) : p; if (i) b.y = c.groundY(b.x, b.z); arcs.bolt(a, b, { w: i ? .07 : .16, life: .32 + R() * .25, k: 1.3, jag: .12, forks: i ? 1 : 4, delay: i * .035 }); } if (near(p) < 400 && !c.thunder()) c.boom(vol(p, 400), p); boomAt(p, 22, 2.2); if (q.mine) area(p, 22, 'sky', 1200, 800); }

	// ---------------------------------------------------------------- things that fly on their own
	const FLY = { spear: { v: 260, r: 13, dmg: 750, life: 1.4 }, rocket: { v: 140, r: 14, dmg: 600, life: 2.8 }, dart: { v: 30, r: 6.5, dmg: 220, life: 3 } };
	function throwIt(k, p, d, to, T = null, mine = true, F = FLY[k]) { gfx(); const q = { y: yl, k, p: p.clone(), d: d.clone(), to: to.clone(), T, mine, t: 0, F, o: k === 'spear' ? kit.spear() : null, last: p.clone(), left: p.distanceTo(to) + .5 }; if (q.o?.visible) { q.o = q.o.clone(); scene.add(q.o); } if (shots.length > (over ? mob ? 26 : 44 : mob ? 18 : 26)) end(shots.shift(), false); shots.push(q); return q; }
	function end(q, boom = true) { q.o?.removeFromParent(); if (!boom) return; const B = q.F.sun ? [q.F.r, 2.6] : q.k === 'dart' ? [4, .55] : [q.F.r, 1.35]; if (q.F.sun) heavy = 0; boomAt(q.p, B[0], B[1]); if (q.mine) area(q.p, q.F.r, q.k === 'dart' ? 'swarm' : q.k, q.F.dmg, q.F.dmg * .7); }
	function shotsTick(dt) {
		for (let i = shots.length - 1; i >= 0; i--) {
			const q = shots[i]; tint(q.y); q.t += dt; let v = q.F.v; const step0 = q.p.clone();
			if (q.k === 'dart') { if (q.T) q.to.copy(gone_(q.T) ? q.to : chest(q.T)); v = Math.min(120, 26 + q.t * 110); const w = q.to.clone().sub(q.p), l = w.length(); q.d.lerp(w.divideScalar(l || 1), 1 - Math.exp(-(q.t < .22 ? .5 : 9 + q.t * 6) * dt)).normalize(); if (l < v * dt + .7) { q.p.copy(q.to); shots.splice(i, 1); end(q); continue; } }
			else if (q.T && !gone_(q.T)) { const w = chest(q.T).sub(q.p), l = w.length(); if (w.dot(q.d) > 0) { q.d.lerp(w.divideScalar(l || 1), 1 - Math.exp(-14 * dt)).normalize(); if (l < v * dt + 2.5) { q.p.copy(chest(q.T)); shots.splice(i, 1); end(q); continue; } } } // spears and rockets bend after somebody who moves
			if (q.F.sun && R() < dt * 34) { kit.flash(q.p, 3.6, .12); const e = q.p.clone().add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(9)); arcs.bolt(q.p, e, { w: .03, life: .16, forks: 1 }); }
			const l = v * dt; let t = q.k === 'dart' || !q.mine ? c.wall(q.p, q.d, l) : c.shootRay(q.p, q.d, l + .1).t; if (!q.mine && q.k !== 'dart') { q.left -= l; if (q.left <= 0) t = 0; } q.p.addScaledVector(q.d, Math.min(t, l)); const g = c.groundY(q.p.x, q.p.z);
			if (q.o) { q.o.visible = true; q.o.position.copy(q.p); q.o.quaternion.setFromUnitVectors(new V3(0, 0, 1), q.d); q.o.scale.setScalar(1.5); arcs.bolt(q.last, q.p, { w: .045, life: .34, jag: .07, n: 3, forks: R() < .5 ? 1 : 0 }); q.last.copy(q.p); if (R() < dt * 50) arcs.bolt(q.p, q.p.clone().add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(1.6)), { w: .01, life: .14 }); }
			else if (R() < dt * (mob ? 20 : 45)) { arcs.bolt(q.last, q.p, { w: q.k === 'rocket' ? .035 : .010, life: q.k === 'rocket' ? .28 : .17, jag: .1, n: 3 }); if (q.k === 'rocket') c.smoke(q.last, 0x77728a, .28, .9); q.last.copy(q.p); }
			if (t < l || q.p.y <= g + .05 || q.t > q.F.life) { if (q.p.y < g) q.p.y = g + .1; shots.splice(i, 1); end(q, q.t <= q.F.life || q.k !== 'spear'); }
		} tint(own());
		kit?.darts(shots.filter(q => q.k !== 'spear').map(q => ({ p: q.p, d: q.d })));
	}

	// ---------------------------------------------------------------- shields. Every shield takes what it can and passes the rest on
	function raise(t) {
		const word = nameOf(t); if (sh.type === t) { if (giveBack()) return; sh.type = null; hum(.4, 160); say(`${word}를 거뒀어요`); return; }
		sh.type = t; sh.hp = sh.max = T_.shield * SHIELD[t] * (1 + .15 * drones.length) * (kill.on ? 2.5 : 1) * (over ? 4 : 1); for (const q of drones) arcs.bolt(q.p, me().pos.clone().add(new V3(0, 1, 0)), { w: .012, life: .3 }); hum(.8, 260); flow.to(() => W.spot(), t === 'nano' ? (o => o.copy(me().pos).add(new V3(0, 1, 0))) : t === 'front' ? (o => { const d = look(); return o.copy(me().pos).add(new V3(0, 1.25, 0)).addScaledVector(d, .8); }) : (o => o.copy(me().pos).add(new V3(0, 1, 0))), few(130), { life: .5, area: t === 'front' ? .45 : t === 'nano' ? .45 : 1.3, bend: .5 }); say(`${word}를 펼쳤어요`);
	}
	function crackShield() { hum(.7, 110); c.noise(.25, 'highpass', 3000, .3, .5); flow.off(me().pos.clone().add(new V3(0, 1.1, 0)), null, few(90), { speed: 5 }); kit.ring(me().pos.clone().add(new V3(0, 1, 0)), 3, { life: .4 }); sh.type = null; sh.hp = 0; giveBack(); say('방패가 깨졌어요'); aide.say('shieldgone', ['방패가 깨졌어요!', '방패 없음. 다시 펼치세요.'], { p: 3, gap: 6 }); }
	// d: the damage on its way to the player, from: where it comes from (or null). Returns what is left.
	// boom: an explosion. That is what every suit is weak against: it does T_.boom times the harm, shields included, and knocks the speed out of it
	function absorb(d, from, boom = false) {
		const p = me(); alerts.push({ from: from ? from.clone() : null, t: 0 }); if (alerts.length > 6) alerts.shift(); if (!W || !want() || W.front < .8 || !(d > 0)) return d; tint(own()); if (ults.some(u => u.mine)) return 0; warned(from, d); if (from && S.aideSlow !== false && aide.on() && slowS.t <= 0 && slowS.cd <= 0 && active() && (S.health < 45 && !S.god || d >= 14 || alerts.filter(a => a.t < 1).length >= 5)) slowGo(3, true);
		if (boom) { d *= T_.boom; if (d > 12) { fly.gas = Math.min(fly.gas, T_.cruise * .5); p.vel.multiplyScalar(.35); if (!infE()) energy = Math.max(0, energy - Math.min(35, d * .2)); if (time - boomT > 3) { boomT = time; say('!💥 폭발에 크게 당했어요 · 슈트는 폭발에 약해요'); } } }
		if (from && dodge(from, d)) return 0;
		const o = p.pos.clone().add(new V3(0, 1.2, 0)), dir = from ? from.clone().sub(o).normalize() : null, pvp = c.online?.on && game.pvp && game.time - game.pvp.t < .3;
		if (drones.length && from && R() < .18) { const q = drones[R() * drones.length | 0]; q.hp -= d * 2; arcs.bolt(q.p, o, { w: .01, life: .15 }); return 0; } // one of them throws itself in the way
		if (sh.type && !(sh.type === 'front' && dir && dir.dot(new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw))) < .2)) {
			const take = Math.min(sh.hp, d); sh.hp -= take; d -= take; sh.store = Math.min(2400, (sh.store || 0) + take * (pvp ? 1 : 3)); if (sh.store >= 900 && time - (sh.told || -99) > 12) { sh.told = time; aide.say('full', ['방패에 많이 모였어요. 방패를 한 번 더 눌러 되돌리세요.', '되돌릴 준비 됐어요. 방패를 한 번 더 누르세요.'], { p: 2, gap: 12 }); if (auto.on) giveBack(); } const q = dir ? o.clone().addScaledVector(dir, sh.type === 'bubble' ? 1.5 : .7) : o; if (sh.type === 'bubble') W.dome?.hit(q); for (let i = 0; i < 3; i++) c.spark(q, new V3(R() - .5, R(), R() - .5).multiplyScalar(4), HUE()); c.tone(900 + R() * 300, .07, 'triangle', .04); if (sh.type === 'nano') flow.off(q, dir, few(10), { speed: 2.5, life: .5 });
			if (sh.hp <= 0) crackShield(); if (d <= .01) return 0;
		}
		const left = d * (pvp ? T_.soakP : T_.soak) * (kill.on ? .4 : 1); if (!infE()) energy = Math.max(0, energy - d * .06);
		const q = dir ? o.clone().addScaledVector(dir, .25) : W.spot(); if (S.view !== 'first') { W.suit.hole(q, clamp(.05 + d * .0016, .06, .16)); flow.off(q, dir, few(8 + Math.min(30, d * .5)), { speed: 3.2 }); } else flow.off(camera.position.clone().addScaledVector(look(), .8), null, few(8), { speed: 1.6, life: .5 });
		return left;
	}

	// ---------------------------------------------------------------- drones
	// what each of them adds when the owner uses a skill (the extra damage itself is in pw())
	function assist(id, a, list) {
		drones.forEach((q, i) => { if (q.born < .8 || droneMode === 2 && q.T || id === 'shot' && i !== side % 2 + (time * 7 | 0) % Math.max(1, drones.length - 1)) return; at(.03 + i * .06, () => {
			if (q.hp <= 0 || !W) return; if (id === 'shot') { if (!a?.hit) return; arcs.bolt(q.p, a.at, { w: .012, life: .13, jag: .1 }); }
			else if (id === 'dart') { const T = list?.length ? list[(i + 3) % list.length].o : a?.h.npc || a?.h.car || a?.h.remote || a?.h.unit || (a?.h.kind === 'heli' ? game.heli : null), e = T ? chest(T) : a.at; throwIt('dart', q.p, new V3(R() - .5, .9, R() - .5).normalize(), e, T); }
			else { kit.ring(q.p, 9, { life: .5 }); const g = c.groundY(q.p.x, q.p.z); arcs.bolt(q.p, new V3(q.p.x, g, q.p.z), { w: .02, life: .25, forks: 2 }); area(new V3(q.p.x, g + .5, q.p.z), 9, 'drone', 160, 120); }
		}); });
	}
	const foePlayer = r => !guarded(r) && (HUNT_ALL_PLAYERS || !!(game.pvp?.id === r.id && game.time - game.pvp.t < 90)); // the one rule for everything that attacks by itself
	function prey(d) { // free hunt: the nearest one nobody else is after
		const p = me(), taken = new Set(drones.map(q => q.T).filter(Boolean)); let best = null, bs = 95;
		const go = (o, k) => { if (taken.has(o)) return; const l = o.pos.distanceTo(p.pos); if (l > 95) return; const v = o.pos.distanceTo(d.p) * .7 + k; if (v < bs) { bs = v; best = o; } };
		for (const n of folk()) if (!n.dead && !n.held && !n.fly) go(n, n.hostile > 0 || n.cop || n.boss ? -40 : 6); for (const o of cars) if (!o.wrecked && o !== p.car && !o.owned && !o.fly) go(o, o.police ? -25 : 12); for (const o of airs()) if (!gone_(o) && !o.owned && !o.fly) go(o, o === game.heli ? -45 : 20); if (c.online?.on) for (const r of c.online.remotes()) if (!gone_(r) && foePlayer(r)) go(r, -50); return best;
	}
	const isCar = o => cars.includes(o), isMate = o => !o.foe && !!o.s && !!o.id && !isCar(o) && !isAir(o);
	function zap(d, o, at_) { d.cool = (kill.on ? .14 : .3) * (over ? .45 : 1) + R() * .06; arcs.bolt(d.p, at_, { w: .015, life: .14, jag: .1, forks: 1 }); kit.flash(at_, .4, .1); crack(vol(d.p, 120) * .22, 1.5); if (isAir(o)) hurtAir(o, 60); else if (isMate(o)) hurtMate(o, PVP.drone); else if (isCar(o)) hurtCar(o, 26); else hurtMan(o, 70, d.f, 2.5); netShot('z', d.p, at_); }
	function dronesTick(dt) {
		const p = me(), on = active(), worn = want(), L = look(), rt = rightOf(L), threats = droneMode === 0 ? marks.filter(m => m.threat >= 2 && !gone_(m.o) || m.o === focus && !gone_(m.o) && m.kind !== 'car') : [], a = droneMode === 1 && on ? aim(110) : null, orb = S.view === 'first' ? 4.4 : 2.6, n = drones.length, fast = fly.on && fly.speed > 45;
		for (let i = n - 1; i >= 0; i--) {
			const d = drones[i]; d.born += dt; d.cool -= dt;
			if (!worn) { d.back = (d.back || 0) + dt; const e = p.pos.clone().add(new V3(0, 1.2, 0)); d.p.lerp(e, 1 - Math.exp(-(4 + d.back * 9) * dt)); if (d.p.distanceTo(e) < 1.1 || d.back > 1.3 || W.front <= .05) { flow.to(d.p, o => o.copy(e), few(40), { life: .3, area: .2 }); d.o.removeFromParent(); drones.splice(i, 1); continue; } }
			else if (d.hp <= 0) { flow.off(d.p, null, few(50), { speed: 4 }); kit.burst(d.p, 2, c.groundY, .5); crack(.6); say('드론이 부서졌어요'); aide.say('dronelost', ['드론 한 대를 잃었어요.', '드론이 부서졌어요.'], { p: 2, gap: 8 }); d.o.removeFromParent(); drones.splice(i, 1); continue; }
			else {
				d.hp = Math.min(420, d.hp + 6 * dt); const w = time * .9 + i * 6.283 / Math.max(3, n), back = Math.max(0, -(Math.sin(w) * L.x + Math.cos(w) * L.z)); let T = null, base;
				if (droneMode === 2 && on) { if ((d.seekT -= dt) <= 0 || d.T && gone_(d.T)) { d.seekT = .35 + R() * .2; if (!d.T || gone_(d.T) || d.T.pos.distanceTo(p.pos) > 110) d.T = prey(d); } T = d.T; } else d.T = null;
				if (droneMode === 0 && on) { let bd = 60; for (const m of threats) { const q = m.o.pos.distanceTo(p.pos) - m.threat * 6 - (m.o === tgt ? 25 : 0); if (q < bd && !(m.kind === 'player' && guarded(m.o))) { bd = q; T = m.o; } } }
				if (T && droneMode === 2) { const e = chest(T), z = time * 2.1 + i * 2; base = e.add(new V3(Math.sin(z) * 6, 3.5 + Math.sin(z * 1.7) * 1.5, Math.cos(z) * 6)); }
				else if (fast) { const row = Math.floor(i / 2) + 1, s = i % 2 ? -1 : 1; base = p.pos.clone().add(new V3(0, 1.5 + (i === 4 ? 1.4 : 0), 0)).addScaledVector(L, i === 4 ? -1.5 : -1.6 * row).addScaledVector(rt, i === 4 ? 0 : s * 2 * row); }
				else if (droneMode === 1) base = p.pos.clone().add(new V3(0, 2.0 + (i % 2) * .7, 0)).addScaledVector(L, 3).addScaledVector(rt, (i - (n - 1) / 2) * 1.9 || .4);
				else { base = p.pos.clone().add(new V3(Math.sin(w) * orb, orb - .4 + back * 1.1 + Math.sin(time * 2 + i) * .25, Math.cos(w) * orb)); if (T) base.lerp(chest(T).add(new V3(Math.sin(w) * 5, 3, Math.cos(w) * 5)), .55); }
				if (fast && !(droneMode === 2 && T)) { (d.rel ||= d.p.clone().sub(p.pos)).lerp(base.sub(p.pos), 1 - Math.exp(-7 * dt)); if (d.rel.length() > 14) d.rel.setLength(14); d.p.copy(p.pos).add(d.rel); d.v.copy(p.vel); } // in formation behind the blades, at any speed
				else { d.rel = null; const to = base.sub(d.p), l = to.length(); if (l > 160) { d.p.copy(p.pos).y += 3; d.v.set(0, 0, 0); } else { to.multiplyScalar(3.2); if (to.length() > 60) to.setLength(60); d.v.lerp(to.addScaledVector(p.vel, droneMode === 2 && T ? 0 : fly.on ? .9 : .3), 1 - Math.exp(-6 * dt)); d.p.addScaledVector(d.v, dt); } d.p.y = Math.max(d.p.y, c.groundY(d.p.x, d.p.z) + .8); }
				const e = T ? chest(T) : a ? a.at : null; d.f.lerp(e ? e.clone().sub(d.p).normalize() : L, 1 - Math.exp(-9 * dt)).normalize();
				if (d.cool <= 0 && d.born > .8 && on) { const l = T ? d.p.distanceTo(e) : 0; if (T && l < 34) { if (c.wall(d.p, e.clone().sub(d.p).normalize(), l) > l - slack(T)) zap(d, T, e); else d.cool = .2; } else if (a && mouse.left && a.hit) { d.cool = kill.on ? .15 : .32; const o = a.h.npc || a.h.car || a.h.remote || a.h.unit || (a.h.kind === 'heli' ? game.heli : null); if (o) zap(d, o, a.at); else arcs.bolt(d.p, a.at, { w: .014, life: .14, jag: .1 }); } }
			}
			d.o.visible = d.born > 0; d.o.material = kit.mats(W.wy || 0); d.o.position.copy(d.p); d.o.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.f); d.o.scale.setScalar(Math.max(.01, 2 * smooth(.25, .8, d.born) * smooth(1.3, 2.6, d.p.distanceTo(camera.position)))); // folds up small rather than fill the picture
			if (kill.on && R() < dt * 5) arcs.bolt(d.p, d.p.clone().add(new V3(R() - .5, R() - .5, R() - .5)), { w: .005, life: .12 });
		}
	}

	// ---------------------------------------------------------------- what is round about: for the helmet, the assistant, the darts and the drones; four times a second
	const stateOf = n => n.down ? '쓰러짐' : n.hostile > 0 ? '공격 중' : n.flee > 0 ? '도망 중' : n.phone ? '통화 중' : n.armed && !n.armHurt ? '무기 있음' : '';
	const near_ = (far, high = far) => { const p = me().pos, L = []; for (const n of folk()) if (!n.dead && !n.fly) { const d = n.pos.distanceTo(p); if (d < far) L.push({ kind: 'npc', o: n, d }); } for (const o of cars) if (!o.wrecked && !o.fly && o !== me().car) { const d = o.pos.distanceTo(p); if (d < far) L.push({ kind: 'car', o, d }); } for (const o of airs()) if (!gone_(o) && !o.fly) { const d = o.pos.distanceTo(p); if (d < high) L.push({ kind: 'air', o, d }); } return L; };
	function scan() {
		const p = me(), eye = p.pos.clone().add(new V3(0, 1.5, 0)), L = [], up = Math.max(0, eye.y - c.groundY(eye.x, eye.z)), far = 80 + Math.min(140, up * 1.4); count = { people: 0, cars: 0, police: 0, threat: 0, players: 0 }; const seen = o => { const q = chest(o).sub(eye), l = q.length(); return l < 2 || c.wall(eye, q.divideScalar(l), l) > l - Math.max(1.6, slack(o)); }; // the higher, the further it looks
		for (const n of folk()) { if (n.dead || !n.foe && n.model.parent !== scene && !indoor()) continue; const d = n.pos.distanceTo(p.pos); if (d > (n.foe ? 320 : far)) continue; count.people++; const th = n.foe ? n.threat : n.hostile > 0 || n.boss ? 3 : n.cop ? game.wanted ? 2 : 1 : 0; if (n.cop) count.police++; if (th >= 2) count.threat++; const full = n.maxHp || Math.max(100, n.full_ = Math.max(n.full_ || 0, n.hp)); L.push({ kind: 'npc', o: n, d, threat: th, name: n.foe ? n.name : n.boss ? '두목' : n.cop ? '경찰' : n.medic ? '구급대원' : n.gang ? '조직원' : n.hostile > 0 ? '적' : '시민', state: stateOf, full }); }
		for (const o of cars) { if (o.wrecked || o === p.car || o === grab?.o) continue; const d = o.pos.distanceTo(p.pos); if (d > far + 25) continue; count.cars++; if (o.police) count.police++; const th = o.police ? game.wanted ? 2 : 1 : 0; if (th >= 2) count.threat++; L.push({ kind: 'car', o, d, threat: th, name: o.police ? '경찰차' : o.V.name || '차', full: 100, state: q => `${Math.round(Math.hypot(q.vel?.x || 0, q.vel?.y || 0) * 3.6)} km/h · ${q.ownIdx != null ? '내 차' : q.driver ? '운전 중' : '빈 차'}` }); }
		for (const o of airs()) { if (gone_(o) || o === grab?.o) continue; const d = o.pos.distanceTo(p.pos), hc = o === game.heli; if (d > (hc ? 260 : far + 40)) continue; const th = hc ? game.wanted ? 3 : 1 : 0; if (hc) count.police++; if (th >= 2) count.threat++; L.push({ kind: 'air', o, d, threat: th, name: hc ? '경찰 헬기' : o.D.name, full: hc ? 400 : AIR, state: q => hc ? q.leave ? '돌아가는 중' : '추격 중' : q.owned ? '내 것' : '세워 둠' }); }
		if (c.online?.on) for (const r of c.online.remotes()) { const d = r.pos.distanceTo(p.pos); if (r.s?.d || d > 260) continue; count.players++; const foe = foePlayer(r) && game.pvp?.id === r.id && game.time - game.pvp.t < 20; if (foe) count.threat++; L.push({ kind: 'player', o: r, d, threat: foe ? 3 : 0, name: r.name, mate: c.friendly(r), full: 100 }); }
		for (const m of L) m.sc = m.d - m.threat * 40 - (m.kind === 'player' ? 60 : 0) - (time - (wounds.get(m.o) ?? -99) < 6 ? 30 : 0); L.sort((a, b) => a.sc - b.sc); marks = []; let tried = 0; for (const m of L) { if (marks.length >= 26 || tried > (mob ? 30 : 44)) break; if (m.threat < 2 && m.kind !== 'player') tried++; m.clear = seen(m.o); if (m.clear || m.threat >= 2 || m.kind === 'player') marks.push(m); }
		for (const [o, t] of wounds) if (time - t > 20 || gone_(o)) wounds.delete(o);
	}
	const hpOf = m => m.kind === 'air' ? m.o === game.heli || !m.o.D ? m.o.hp : m.o.sk ?? AIR : m.kind === 'car' ? m.o.health : m.kind === 'player' ? m.o.hp ?? 100 : m.o.hp;

	// ---------------------------------------------------------------- the assistant: picks the enemy, dodges, warns. Its voice is in bronte.js
	const SIDE = ['앞', '오른쪽 앞', '오른쪽', '오른쪽 뒤', '뒤', '왼쪽 뒤', '왼쪽', '왼쪽 앞'];
	const far = d => clamp(d > 100 ? Math.round(d / 10) * 10 : Math.round(d / 5) * 5, 5, 400); // the distances there is a recording of
	const sideOf = q => { const p = me(), w = p.camYaw - Math.atan2(q.x - p.pos.x, q.z - p.pos.z); return SIDE[Math.round((((w % 6.2832) + 6.2832) % 6.2832) / .7854) % 8]; };
	let wasT = null, low = 0, aideT = 0, lastHp = 100, lastWanted = 0, met = new Map(), hello = 0, attackT = -99;
	function assess() { // the most dangerous one; it stays with him until he is down
		if (!aide.on() || !active()) { tgt = null; return; } const cold = kill.on;
		if (tgt && gone_(tgt)) { aide.say('down', cold ? ['제거.', '다음.', '하나 지웠어요.'] : ['제압했어요. 다음으로 가요.', '한 명 끝났어요.', '표적 정리됐어요.'], { gap: 5 }); tgt = null; }
		const all = auto.on && kill.on; let best = null, bs = all ? -60 : 12; for (const m of marks) { if (gone_(m.o) || m.o.owned || m.threat < 2 && !(all && m.kind !== 'player') || m.kind === 'player' && !foePlayer(m.o)) continue; const v = m.threat * 22 - m.d * .45 + (m.o === tgt ? 16 : 0) + (m.o === focus ? 10 : 0) + (m.clear ? 12 : -14) + (m.kind === 'player' ? 14 : 0) + (m.o.boss ? 18 : 0) - (m.kind === 'car' ? 8 : 0); if (v > bs) { bs = v; best = m; } }
		const o = best?.o || null; if (o !== tgt) { tgt = o; if (o && o !== wasT) { const d = far(best.d), nm = { car: o.police ? best.name : '차량', player: '플레이어', air: o === game.heli ? best.name : '항공기' }[best.kind] || best.name, two = f => ({ t: f(best.name), v: f(nm) }); aide.say('target', cold ? [`표적. ${sideOf(o.pos)}, ${d}미터.`, `${sideOf(o.pos)}. 지웁니다.`] : [two(n => `${sideOf(o.pos)}, ${n}, ${d}미터.`), two(n => `${n} 조준했어요. ${sideOf(o.pos)}.`), two(n => `다음 표적, ${sideOf(o.pos)}, ${n}.`)], { p: 2, gap: 6 }); wasT = o; } }
	}
	function warned(from) { attackT = time; if (!from) return; const s = sideOf(from); if (s.includes('뒤')) aide.say('behind', kill.on ? ['뒤.', '등 뒤에 있어요.'] : ['뒤에서 공격해요!', '등 뒤 조심하세요!', `${s}에서 쏴요!`], { p: 3, gap: 7 }); }
	// a quick step to the side. Never into a wall or off a roof, and to the side the player is already going
	function dodge(from) {
		if (S.aideDodge === false || !aide.on() || ev.cool > 0 || ev.t > 0 || dashS.t > 0 || !active() || !infE() && energy < 6) return false; const p = me(), m = auto.on ? auto.m : c.move(), v = p.pos.clone().sub(from).setY(0); if (v.length() < .1) v.set(1, 0, 0); v.normalize();
		const s = new V3(-v.z, 0, v.x), rt = new V3(-Math.cos(p.camYaw), 0, Math.sin(p.camYaw)), f = new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)), way = rt.multiplyScalar(m.s).addScaledVector(f, m.f); let k = way.length() > .25 ? Math.sign(way.dot(s)) || 1 : R() < .5 ? 1 : -1; const LEN = 4.2;
		const free = d => { for (const h of [.5, 1.4]) if (c.wall(p.pos.clone().add(new V3(0, h, 0)), d, LEN + .8) < LEN + .7) return false; if (fly.on) return true; const e = p.pos.clone().addScaledVector(d, LEN); return Math.abs(c.floorAt(e.x, e.z, p.pos.y + .3) - p.pos.y) < 1; };
		let d = null; for (const q of [s.clone().multiplyScalar(k), s.clone().multiplyScalar(-k), fly.on ? new V3(0, 1, 0) : null]) if (q && free(q)) { d = q; break; } if (!d) return false; // nowhere to go: the shield and the plates take it
		ev.t = .16; ev.d = d; ev.cool = kill.on ? .45 : 1.1; if (!infE()) energy = Math.max(0, energy - 3); tint(own()); for (let i = 0; i < 3; i++) { const a = W.spot(); arcs.bolt(a, a.clone().addScaledVector(d, 3 + R()), { w: .014, life: .22, jag: .12 }); } if (S.view !== 'first') flow.off(() => W.spot(), d.clone().negate(), few(24), { speed: 2.4, life: .4 }); c.noise(.16, 'bandpass', 1300, .12, .5);
		aide.say('dodge', kill.on ? ['느려요.', '빗나갔어요.'] : ['피했어요.', '옆으로 비켰어요.', '스쳐 갔어요.', '제가 피했어요.'], { gap: 9 }); return true;
	}
	function foresee() { // cars that rush in, and what other players send this way
		if (ev.cool > 0 || S.aideDodge === false) return; const p = me(), low_ = p.pos.y - c.groundY(p.pos.x, p.pos.z) < 2.5;
		if (low_) for (const o of cars) { if (o === grab?.o || o.fly || o.wrecked || !o.vel) continue; const x = p.pos.x - o.pos.x, z = p.pos.z - o.pos.z, d = Math.hypot(x, z); if (d > 26) continue; const vx = o.vel.x - (p.vel.x || 0), vz = o.vel.y - (p.vel.z || 0), v = Math.hypot(vx, vz); if (v < 7) continue; const t = (x * vx + z * vz) / (v * v); if (t < 0 || t > .55) continue; if (Math.hypot(x - vx * t, z - vz * t) < (o.V.W || 2) / 2 + .7 && dodge(o.pos)) return; }
		for (const q of shots) if (!q.mine) { const v = p.pos.clone().setY(p.pos.y + 1).sub(q.p), d = v.length(); if (d < q.F.v * .28 && v.dot(q.d) / d > .94 && dodge(q.p)) return; }
	}
	function talk(dt) { // twice a second, with the suit or without: what is worth a word
		if ((aideT -= dt) > 0) return; aideT = .5; const p = me(); if (!aide.on() || p.dead || !game.started && game.started !== undefined) return; const on = active(), P = p.car?.pos || p.pos;
		if (!hello) { hello = 1; if (!want()) aide.say('hello', ['브론테예요. 옆에서 듣고 있을게요.', '브론테 연결됐어요. 오늘도 같이 가요.'], { gap: 1e9 }); }
		if (game.wanted > lastWanted) aide.say('wanted', game.wanted > 3 ? [`수배 ${game.wanted}단계예요. 크게 몰려와요.`] : [`경찰이 쫓아와요. 수배 ${game.wanted}단계예요.`, `수배 ${game.wanted}단계. 경찰을 조심하세요.`], { p: 2, gap: 14 }); else if (!game.wanted && lastWanted) aide.say('clear', ['수배가 풀렸어요.', '경찰을 따돌렸어요.'], { p: 2, gap: 10 }); lastWanted = game.wanted;
		if (S.health < 30 && lastHp >= 30) aide.say('hp', on ? ['체력이 위험해요. 9번으로 수리하세요.', '많이 다쳤어요. 수리가 필요해요.'] : ['체력이 얼마 없어요. 치료하세요.', '많이 다쳤어요. 병원에 들르세요.'], { p: 3, gap: 25 }); else if (!on && S.health < lastHp - 12) aide.say('hit', ['공격받고 있어요!', '누가 공격해요. 피하세요!'], { p: 3, gap: 20 }); lastHp = S.health;
		if (p.car && !p.car.V.dev && p.car.health < 35) aide.say('carhp', ['차가 곧 터져요. 내리세요!', '차가 많이 부서졌어요.'], { p: 3, gap: 30 }); if (p.car && p.car.fuel < 8) aide.say('fuel', ['연료가 얼마 안 남았어요.', '주유소에 들르는 게 좋겠어요.'], { gap: 120 });
		if (c.online?.on) for (const r of c.online.remotes()) { if (gone_(r)) continue; const d = r.pos.distanceTo(P); if (d < 70 && time - (met.get(r.id) ?? -1e9) > 180 && aide.say('player', [{ t: `근처에 ${r.name}님이 있어요. 체력 ${Math.round(r.hp ?? 100)}.`, v: `근처에 플레이어가 있어요. 체력 ${clamp(Math.round((r.hp ?? 100) / 5) * 5, 5, 100)}.` }, { t: `${sideOf(r.pos)}, ${far(d)}미터에 ${r.name}님이 있어요.`, v: `${sideOf(r.pos)}, ${far(d)}미터에 플레이어가 있어요.` }], { p: 2, gap: 20 })) { met.set(r.id, time); break; } }
		if (!on) { let b = null, bd = 40; for (const n of npcs) if (!n.dead && n.hostile > 0 && !n.cop) { const d = n.pos.distanceTo(P); if (d < bd) { bd = d; b = n; } } if (b) aide.say('foe', [`${sideOf(b.pos)}에 무장한 사람이 있어요.`, `조심하세요. ${sideOf(b.pos)}, ${Math.max(5, Math.round(bd / 5) * 5)}미터에 적이에요.`], { p: 2, gap: 30 }); return; }
		if (energy < 20 && !infE()) aide.say('energy', ['에너지가 부족해요.', '에너지 20퍼센트 아래예요. 잠깐 쉬어요.'], { p: 2, gap: 22 }); if (sh.type && sh.hp / sh.max < .25) aide.say('shield', ['방패가 곧 깨져요.', '방패가 얼마 못 버텨요.'], { p: 2, gap: 18 });
		if (ult >= 100 && !low) { low = 1; aide.say('ult', kill.on ? [`${ULT[1]}. 준비됐어요.`] : [`${ULT[0]}, 준비됐어요.`, '궁극기를 쓸 수 있어요.'], { p: 2, gap: 5 }); } else if (ult < 100) low = 0;
		if (count.threat > 4) aide.say('many', ['적이 많아요. 드론과 유도탄을 쓰세요.', { t: `적이 ${count.threat}명이에요. 넓게 쓸어요.`, v: count.threat > 40 ? '적이 아주 많아요. 넓게 쓸어요.' : null }], { p: 2, gap: 40 }); if (!count.threat && time - attackT > 8 && time - attackT < 9) aide.say('calm', ['주변이 조용해졌어요.', '더는 적이 없어요.'], { gap: 40 });
	}

	// ---------------------------------------------------------------- flight. Takes over updatePlayerFoot() while in the air or dashing; true when it did
	const V = new V3(), D_ = new V3();
	// far steps at jet speed: a ray looks for the first wall, so that nothing is flown through
	function sweep(p, v, len) { D_.copy(v).normalize(); const f = c.floorAt(p.pos.x, p.pos.z, p.pos.y + .3), room = p.pos.y - f; if (D_.y < 0 && -D_.y * len > room) { D_.y = -room / len; D_.normalize(); } let t = len; const s = new V3(-D_.z, 0, D_.x).normalize(); for (const [h, k] of mob ? [[1, 0]] : [[.3, 0], [1.6, 0], [1, .4], [1, -.4]]) t = Math.min(t, c.wall(p.pos.clone().addScaledVector(s, k).add(new V3(0, h, 0)), D_, len + 1) - .9); t = clamp(t, 0, len); p.pos.addScaledVector(D_, t); return t; }
	function foot(dt) { // dt: already at the player's own pace
		const p = me(); if (!active()) { if (fly.on) { fly.on = false; p.onGround = false; } dashS.t = ev.t = 0; fly.gas = 0; return false; } tint(own()); if (indoor() && fly.on) { fly.on = false; fly.gas = 0; p.onGround = false; } // no flying under a ceiling: SPACE jumps
		const m = auto.on ? auto.m : c.move(), up = auto.on ? auto.up : keys.has(' '), down = auto.on ? auto.down : keys.has('c');
		if (!fly.on && !indoor() && (auto.on ? auto.up : pressed.has(' '))) { pressed.delete(' '); if (tired) { say('!에너지가 차면 다시 날 수 있어요'); return false; } fly.on = true; fly.gas = fly.hold = 0; p.swim = false; p.vel.y = Math.max(p.vel.y, 9); p.pos.y += .06; kit.ring(p.pos.clone().add(new V3(0, .15, 0)), 3.4, { life: .45, b: .8 }); c.noise(.2, 'lowpass', 500, .5, .5); if (!told) { told = true; c.toast(c.touch() ? '가속을 켜고 스틱을 밀면 계속 빨라져요 · 당기면 바로 멈춰요' : 'SHIFT를 누르고 있으면 계속 빨라져요 · S 급정지 · SPACE 상승 · C 하강'); } }
		if (!fly.on && !(dashS.t > 0) && !(ev.t > 0)) return false;
		if (!indoor()) c.prepare(p); const L = new V3(Math.sin(p.camYaw) * Math.cos(p.camPitch), Math.sin(p.camPitch), Math.cos(p.camYaw) * Math.cos(p.camPitch)), r = new V3(-Math.cos(p.camYaw), 0, Math.sin(p.camYaw)), boost = fly.on && m.run && m.f > -.2 && !tired, v = p.vel, MAX = top(); let braking = false;
		if (dashS.t > 0) { dashS.t -= dt; v.copy(dashS.d).multiplyScalar(dashS.t > 0 ? Math.max(fly.on ? 90 : 56, fly.gas) : fly.on ? Math.max(24, fly.gas) : 7); if (!fly.on) v.y = Math.min(v.y, 0) - 3; area(p.pos.clone().add(new V3(0, 1, 0)), 3.2, 'dash', 300, 160, dashS.hit); }
		else if (!fly.on) v.y = Math.min(v.y, 0) - 8 * dt; // a side step on the ground
		else {
			// the throttle: every moment on it adds more than the last, letting go keeps the speed while flying on, S stops at once
			const sp = v.length(), far = fly.gas > T_.cruise + 12;
			if (boost) { fly.hold += dt; fly.gas = Math.min(MAX, Math.max(fly.gas, Math.min(sp, MAX), T_.cruise * .62) + T_.acc * (100 + 100 * Math.min(4, fly.hold)) * (kill.on ? 2 : 1) * (auto.on ? 2.5 : 1) * dt); }
			else { fly.hold = 0; if (m.f < -.2 && (far || sp > 60)) { braking = true; fly.gas *= Math.exp(-9 * dt); if (fly.gas < T_.cruise) fly.gas = 0; } else if (!(m.f > .2) && fly.gas > 0) { fly.gas *= Math.exp(-1.5 * dt); if (fly.gas < T_.cruise) fly.gas = 0; } }
			const jet = boost || far, side = Math.max(24, fly.gas * .32), lift = Math.max(20, fly.gas * .3, m.v ? 38 : 0);
			if (jet && !braking) V.copy(L).multiplyScalar(fly.gas).addScaledVector(r, m.s * side); else { const steep = smooth(.15, .45, Math.abs(p.camPitch)); V.set(L.x, L.y * steep, L.z).multiplyScalar(braking ? fly.gas : m.f * (m.f < 0 ? T_.cruise * .6 : T_.cruise)).addScaledVector(r, m.s * (m.v || 26)); }
			V.y += (up ? lift : 0) - (down ? lift * 1.15 : 0); if (!up && !down && !m.f && !jet) V.y += Math.sin(time * 1.7) * .16;
			v.lerp(V, 1 - Math.exp(-(braking ? 14 : jet ? 10 : V.lengthSq() < 1 ? 5 : 6) * dt)); // it goes where one looks, at once
			if (!infE()) energy = Math.max(0, energy - (boost ? 9 : up ? 4 : 2) * (kill.on ? .4 : 1) * dt);
		}
		if (braking && fly.brake <= 0 && v.length() > 90) { fly.brake = .8; kit.ring(p.pos.clone().add(new V3(0, 1, 0)).addScaledVector(L, 2), 7, { life: .4, n: L, b: 1.1 }); c.noise(.25, 'bandpass', 420, .35, .6); c.shake(.2); } fly.brake -= dt;
		const sp0 = v.length(); let left = sp0 * dt; if (left > 4.5) left -= sweep(p, v, left - 1.2);
		// small steps, so that no wall is passed through
		const step = sp0 > .01 ? Math.min(left, 5.4) / sp0 : 0, off = new V3(); if (ev.t > 0) { off.copy(ev.d).multiplyScalar(Math.min(dt, ev.t) / .16 * 4.2); ev.t -= dt; } const n = clamp(Math.ceil((step * sp0 + off.length()) / .3), 1, 20), h = step / n, was = new V3(), wantP = new V3(); off.divideScalar(n); let ground = false, slam = 0;
		for (let i = 0; i < n; i++) {
			was.copy(p.pos); p.pos.addScaledVector(v, h).add(off); wantP.copy(p.pos); const f = c.floorAt(p.pos.x, p.pos.z, was.y); if (p.pos.y <= f) { slam = Math.max(slam, -v.y); p.pos.y = f; wantP.y = f; if (v.y < 0) v.y = 0; ground = true; }
			p.collide(.38); c.roof(p.pos, .38); const push = p.pos.clone().sub(wantP), l = push.length(); if (l > .004) { push.divideScalar(l); const into = v.dot(push); if (into < 0) { v.addScaledVector(push, -into * 1.02); if (into < -45) { const at_ = p.pos.clone().add(new V3(0, 1.2, 0)); c.thud(.8); if (into < -140) { boomAt(at_, clamp(6 - into / 90, 7, 20), 1.2); area(at_, 8, 'land', 260, 160); } else for (let k = 0; k < 8; k++) c.spark(at_, new V3(R() - .5, R(), R() - .5).multiplyScalar(7), HUE()); c.shake(.35); fly.gas = Math.min(fly.gas, v.length() * .8); fly.hold = 0; } } }
		}
		const B = c.bounds; if (!indoor() && (p.pos.x < B.x0 || p.pos.x > B.x1 || p.pos.z < B.z0 || p.pos.z > B.z1)) { p.pos.x = clamp(p.pos.x, B.x0, B.x1); p.pos.z = clamp(p.pos.z, B.z0, B.z1); fly.gas = Math.min(fly.gas, 60); v.multiplyScalar(.2); say('!마을에서 너무 멀어졌어요 · 돌아가요'); } if (p.pos.y > 1500) { p.pos.y = 1500; v.y = Math.min(v.y, 0); }
		const sp = v.length(), hor = Math.hypot(v.x, v.z), dir_ = v.clone().normalize(), alt_ = p.pos.y - c.groundY(p.pos.x, p.pos.z); fly.speed = sp;
		{ const k = sp > MACH * .97 ? Math.floor(sp / (MACH * .97)) : sp > 95 ? .5 : 0; if (k > fly.mach && fly.boom <= 0) { fly.boom = .5; kit.ring(p.pos.clone().add(new V3(0, 1, 0)).addScaledVector(dir_, sp * .03), k < 1 ? 7 : 16, { life: .55, n: dir_, b: 1.1 }); c.boom(k < 1 ? .15 : .5, p.pos); if (k >= 1) { c.shake(.4); emit({ k: 'so', a: arr(p.pos) }); aide.say('mach', kill.on ? [`마하 ${k}.`] : k === 1 ? ['음속을 넘었어요.', '음속 돌파!'] : [`마하 ${k}예요.`], { p: 2, gap: 9 }); } } fly.mach = k; } // through the sound barrier, and once more at every further Mach
		// whoever is in the way of a flying suit of metal; low and faster than sound the shock wave does it
		if (sp > 40 && !(dashS.t > 0) && (fly.ram -= dt) <= 0) { fly.ram = .06; if (time - (ramHit.t || 0) > 1.2) { ramHit.clear(); ramHit.t = time; } if (alt_ < 5 || airs().some(o => !gone_(o) && o.pos.distanceTo(p.pos) < 12)) area(p.pos.clone().add(new V3(0, 1, 0)), sp > MACH ? 8 : 2.6, 'dash', sp > 200 ? 500 : 160, sp > 200 ? 260 : 60, ramHit); }
		const crash = sp0 > 60 ? Math.max(24, sp0 * .62) : 24; // a flat approach skims over the ground, a steep one is a landing
		if (ground && fly.on && !up) { if (slam > crash) land(slam); if (hor < 10 && !(m.run && m.f > .2) || down && hor < 60 || slam > crash) { fly.on = false; fly.gas = 0; p.onGround = true; v.multiplyScalar(slam > crash ? .05 : .35); v.y = 0; if (slam <= crash) { c.thud(.35); kit.ring(p.pos.clone().add(new V3(0, .12, 0)), 2.6, { life: .4, b: .6 }); } } else { p.pos.y += .04; if (sp > 40 && R() < .5) for (let k = 0; k < 2; k++) c.spark(p.pos, dir_.clone().multiplyScalar(-6).add(new V3((R() - .5) * 5, 2 + R() * 3, (R() - .5) * 5)), HUE()); } }
		if (energy <= 0 && fly.on) { fly.on = false; fly.gas = 0; tired = true; p.onGround = false; say('에너지가 떨어졌어요 · 내려가요'); }
		if (!fly.on && ground) p.onGround = true; else if (fly.on) p.onGround = false;
		// how the body lies: upright when hovering, head first when fast
		const fast = smooth(9, 32, sp), f_ = V.set(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)).dot(v), climb = sp > 2 ? Math.asin(clamp(v.y / sp, -1, 1)) : 0, turn = wrap(p.camYaw - p.yaw); p.yaw += turn * Math.min(1, dt * 14); fly.sweep = lerp(fly.sweep, fast, 1 - Math.exp(-5 * dt)); fly.thrust = lerp(fly.thrust, clamp(.35 + sp / 60 + (up ? .3 : 0) + (boost ? .3 : 0) + (kill.on ? .35 : 0), 0, 1.7), 1 - Math.exp(-6 * dt));
		fly.pitch = f_ > -2 ? clamp((1.38 - climb * .9) * fast + clamp(f_ / 34, 0, .3) * (1 - fast), -.2, 2.4) : -.22; fly.roll = clamp(-turn * 2.2 - m.s * .35 * (1 - fast * .4), -.9, .9); fly.bank = lerp(fly.bank, clamp(turn * 3, -1, 1), 1 - Math.exp(-6 * dt));
		p.k = p.run = p.aim = 0; p.punch = 0; p.reload = 0; for (const t in p.guns) p.guns[t].visible = false; p.model.userData.head.visible = S.view !== 'first'; p.model.visible = S.view !== 'first'; p.vm.group.visible = false; c.body(p); p.pose({ pitch: p.camPitch, look: S.view === 'first' ? undefined : p.camYaw, fly: { pitch: fly.pitch, roll: fly.roll, fast }, ...pose() });
		return true;
	}
	function land(v) { const p = me().pos.clone(), r = clamp(5 + v / 14, 7, 26); p.y += .2; c.thud(1); boomAt(p, r, clamp(v / 32, .8, 2)); area(p, r, 'land', 160 + v * 2, 90 + v); emit({ k: 'ld', a: arr(p), r: Math.round(r) }); }
	const pose = () => ({ cast: castT < 1 ? castT : 0, ward: sh.type === 'front' });

	// ---------------------------------------------------------------- once a step of the game
	function press(id) {
		if (T_.off.has(id)) return;
		if (cool[id] > 0) return; if (id === 'drone' && drones.length >= T_.drones) { say(`!드론은 ${T_.drones}대까지예요`); return; } if (sh.type === id) { cool[id] = .4; raise(id); return; }
		if (id === 'ult' && (over ? ults.filter(u => u.mine).length >= (mob ? 2 : 3) : ultS)) return; if (id === 'ult' && ult < 100) { say(`!궁극기 충전 ${Math.floor(ult)}% · 적을 공격하면 빨리 차요`); return; } if (id === 'chain' && grab) { cool.chain = .35; hurl(); return; } if (use(id)) go_(id);
	}
	function killSet(v) {
		if (kill.on === v || v && T_.lite) return; kill.on = v; document.body.classList.toggle('killing', v); tint(v); const o = me().pos.clone().add(new V3(0, 1, 0)); castT = 0; faceT = 1; for (const k in cool) if (v) cool[k] = Math.min(cool[k], .1);
		for (let i = 0; i < 3; i++) at(i * .16, () => { if (!W) return; const q = me().pos.clone().add(new V3(0, 1, 0)); kit.ring(q, 7 + i * 4, { life: .6, b: 1.4 }); for (let j = 0; j < (mob ? 5 : 10); j++) { const a = R() * 6.28, b = q.clone().add(new V3(Math.sin(a) * (4 + R() * 5), 0, Math.cos(a) * (4 + R() * 5))); b.y = c.groundY(b.x, b.z); arcs.bolt(W.spot(), b, { w: .016, life: .3 + R() * .2, forks: 1 }); } });
		flow.off(() => W.spot(), new V3(0, .5, 0), few(120), { speed: 4, life: 1 }); kit.crack(new V3(o.x, c.groundY(o.x, o.z) + .03, o.z), v ? 9 : 4); c.glow(o, HUE(), 200); c.shake(v ? .4 : .15); hum(1, v ? 62 : 200); if (v) { c.boom(.6, o); c.tone(48, 1.1, 'sawtooth', .06); at(.3, () => c.tone(96, .7, 'square', .03)); } if (sh.type) { sh.max *= v ? 2.5 : .4; sh.hp *= v ? 2.5 : .4; }
		say(v ? '킬링 모드 · 모든 출력 한계 초과' : '킬링 모드 해제'); aide.say('kill', v ? ['킬링 모드. 제한을 모두 풉니다.', '출력 한계 해제. 남기지 않습니다.', '킬링 모드. 전부 지웁니다.'] : ['출력을 되돌렸어요. 수고했어요.', '킬링 모드를 껐어요. 이제 진정해요.'], { p: 3, gap: 1 });
	}

	// ---------------------------------------------------------------- the chain: what it holds hangs in front, then flies at whoever is meant
	const heldPos = () => { const p = me(), L = look(), o = p.pos.clone().add(new V3(0, 1.5, 0)), d = grab.air ? 11 + Math.min(8, (grab.o.D?.L || 8) * .4) : grab.car ? 7.5 : grab.rock ? 4 : 4.5, w = c.wall(o, L, d + 2); const q = o.addScaledVector(L, Math.max(2.4, Math.min(d, w - (grab.car ? 1.6 : .6)))); q.y = Math.max(q.y + (grab.car ? .2 : -.6), c.groundY(q.x, q.z) + (grab.car ? .5 : .25)); return q; };
	function chainTick(dt) {
		if (grab) {
			const g = grab, o = g.o; g.t += dt; if (o && ((g.air ? gone_(o) || !isAir(o) : g.car ? !cars.includes(o) || o.wrecked || o === me().car : !man(o) || o.dead))) { grab = null; aide.say('lost', ['놓쳤어요.', '사라졌어요. 다시 잡으세요.'], { gap: 4 }); if (o) { if (g.air) o.fly = false; else c.free_(o, new V3()); } return; }
			if (!active()) { let_(); return; } const to = heldPos(), far = fly.on && fly.speed > 25; if (far) (g.rel ||= g.at.clone().sub(me().pos)).lerp(to.sub(me().pos), 1 - Math.exp(-10 * dt)), g.at.copy(me().pos).add(g.rel); else { g.rel = null; g.at.lerp(to, 1 - Math.exp(-(g.t < .4 ? 7 : 12) * dt)); }
			if (g.air) { o.pos.copy(g.at); if (o.D) { o.v = o.vy = 0; o.vel?.set(0, 0, 0); o.a += dt * .25; o.roll = Math.sin(time * 2) * .12; } } else if (o) { if (!c.carry(o, g.car, g.at)) { grab = null; return; } } else { g.rock.position.copy(g.at); g.rock.rotation.set(time * .7, time * .5, 0); }
			const s = S.view === 'first' ? hand() : W.bone('L Hand'), e = g.at.clone().setY(g.at.y + (g.car ? .8 : .5)); if ((g.b = (g.b || 0) - dt) <= 0) { g.b = .05; arcs.bolt(s, e, { w: .013, life: .1, jag: .1 }); if (R() < .4) arcs.bolt(e, e.clone().add(new V3(R() - .5, R() - .5, R() - .5).multiplyScalar(g.car ? 4 : 1.6)), { w: .01, life: .14 }); } if (R() < dt * 26) flow.to(s, q => q.copy(e), 1, { life: .25, area: .3, delay: 0 }); faceT = Math.max(faceT, .2);
		}
		for (let i = thrown.length - 1; i >= 0; i--) {
			const q = thrown[i], o = q.o; tint(q.y); q.t += dt; const pos = o ? o.pos : q.rock.position, was = q.was.clone(); let done = false; if (q.air) { if (gone_(o) || !isAir(o) || q.t > 6) done = true; else { q.v.y -= 11 * dt; const l = q.v.length() * dt, d = q.v.clone().normalize(), w = c.wall(pos, d, l + 2); pos.addScaledVector(d, Math.min(l, Math.max(0, w - 1.5))); if (o.D) { o.roll += dt * 2.4; o.a += dt * 1.6; } if (w < l + 2 || pos.y <= c.groundY(pos.x, pos.z) + 1.2) done = true; } } else
			
			if (!o) { q.v.y -= 9 * dt; const l = q.v.length() * dt, d = q.v.clone().normalize(), w = c.wall(pos, d, l + .6); pos.addScaledVector(d, Math.min(l, Math.max(0, w - .5))); q.rock.rotation.x += dt * 9; if (w < l + .6 || pos.y <= c.groundY(pos.x, pos.z) + .3) done = true; } else if (!o.fly || q.t > 5) done = true;
			if (q.T && !gone_(q.T) && q.t < 1.6) { const e = chest(q.T).sub(pos), l = e.length(), v = q.v, s = v.length(); v.lerp(e.divideScalar(l).multiplyScalar(s), 1 - Math.exp(-7 * dt)); if (q.t < 1) v.y += (o ? 15 : 9) * dt; } // it bends after its target
			const reach = q.air ? 6 : q.car ? 3.6 : 2.3, mid = was.clone().add(pos).multiplyScalar(.5), span = was.distanceTo(pos) / 2 + reach; if (!done && q.t > .04) { for (const k of [...folk(), ...cars, ...airs(), ...(c.online?.on ? c.online.remotes() : [])]) { if (k === o || gone_(k) || k.fly || q.hit.has(k) || k === me().car) continue; if (k.pos.distanceTo(mid) < span + (isAir(k) ? 3 : k.V ? 1.6 : k.r || 0)) { q.hit.add(k); done = true; } } }
			if (R() < dt * 60) arcs.bolt(was, pos, { w: .03, life: .25, n: 3 }); q.was.copy(pos);
			if (done) { thrown.splice(i, 1); const at_ = pos.clone().setY(pos.y + .6), r = (q.air ? 15 : q.car ? 9 : 6.5) * (q.over ? 2.2 : 1); boomAt(at_, r, q.car ? 1.6 : 1.1); area(at_, r, 'chain', q.car ? 700 : 420, q.car ? 500 : 260, new Set(o ? [o] : [])); if (q.rock) { q.rock.removeFromParent(); for (let k = 0; k < 6; k++) c.smoke(at_, 0x6f6a70, .8, 1.1); } if (q.air) { o.fly = false; hurtAir(o, 5e3); } else if (o && !gone_(o)) { if (q.car) hurtCar(o, 400); else hurtMan(o, 260, q.v.clone().normalize(), 9); c.free_(o, q.v.clone().multiplyScalar(.15)); } if (q.hit.size) aide.say('hit!', kill.on ? ['명중.'] : ['정확히 맞았어요.', '명중이에요!', '잘 맞았어요.'], { gap: 8 }); }
		} tint(own());
	}
	function let_() { if (!grab) return; const g = grab; grab = null; if (g.air) { g.o.fly = false; if (g.o.D) c.airDown(g.o); } else if (g.o) c.free_(g.o, new V3()); if (g.rock) g.rock.removeFromParent(); } // put down: the suit came off, or one got into a car
	function hurl() {
		const g = grab; if (!g) return; const { o: eye, d } = c.aimRay(), T = S.aideAim !== false && aide.on() ? meant(eye, d, 160, 3.2, g.o) : null, a = aim(160, false), to = T ? chest(T.o) : a.at, v = to.clone().sub(g.at), l = v.length() || 1, sp = 62 * (kill.on ? 1.5 : 1); v.divideScalar(l).multiplyScalar(sp).add(new V3(0, T ? 1 : 2.5, 0)); grab = null; faceT = .6; castT = 0;
		const q = { y: yl, over, o: g.o, car: g.car, air: g.air, rock: g.rock || null, T: T?.o || null, t: 0, v, was: g.at.clone(), hit: new Set() }; if (g.o && !g.air) { const e = c.free_(g.o, v); if (!e) return; q.v = e.v; g.o.shotByPlayer = true; } thrown.push(q); const s = S.view === 'first' ? hand() : W.bone('L Hand'); for (let i = 0; i < 3; i++) arcs.bolt(s, g.at, { w: .024, life: .25 }); kit.ring(g.at, 4, { life: .35, n: v.clone().normalize() }); c.noise(.25, 'lowpass', 800, .3, .5); crack(.8, .6); c.shake(.25); assist('dart', T ? toward(eye, T) : a); netShot('rk', g.at, to, true);
	}

	// ---------------------------------------------------------------- the two ultimates
	function unleash() {
		const a = aim(180 * T_.area), p = me(), y = kill.on, UN = over ? NAMES.ult[0] : y ? ULT[1] : T_.ult, q = y ? p.pos.clone() : a.at.clone(); if (!y && !a.hit) q.copy(p.pos).addScaledVector(new V3(a.dir.x, 0, a.dir.z).normalize(), 45); q.y = c.groundY(q.x, q.z); ult = Math.max(0, ult - 100); castT = 0; faceT = 3; c.toast(`⚡ ${UN}`); aide.say('unleash', y ? [`${ULT[1]}. 전부 쓸어버립니다.`, `${ULT[1]}. 하늘을 엽니다.`] : [`${ULT[0]}, 갑니다!`, `${ULT[0]}! 눈 감지 마세요.`], { p: 3, gap: 1 }); ultStart(q, own(), true, over); emit({ k: 'ul', a: arr(q) });
	}
	function ultStart(p, y, mine, big = y === 4) { gfx(); if (ults.length > 2) { const u = ults.shift(); u.end?.(); if (ultS === u) ultS = null; } const v = vol(p, 600), u = { p, y: y === 1 || y === true ? 1 : 0, c: y, k: y === 4 ? 1.7 : y > 1 ? SC[y] * .75 : 1, mine, t: 0, n: 0, next: .1, w: 0, hit: new Set(), v, R: (y === 1 || y === true) ? big ? 330 : 230 : y === 4 ? 150 : y > 1 ? 56 * SC[y] : 75, pillar: null, storm: null, end() { this.pillar?.free(); this.storm?.free(); } }; ults.push(u); if (mine) ultS = u; y = u.y; tint(u.c); if (y) u.storm = kit.storm(p.clone().setY(p.y + 175), 430); c.tone(y ? 41 : 55, 1.4, 'sawtooth', .07 * v); c.tone(y ? 62 : 82, 1.2, 'square', .025 * v); if (v > .1 && !c.thunder()) c.boom(v * .5, p); }
	const bang = (u, o) => { // what the wave or the storm does to one of them; far too many for the usual pictures each
		if (isAir(o)) hurtAir(o, T_.lite ? 1500 : 5e3); else if (o.V && cars.includes(o)) { gain(0); o.shotByPlayer = true; if (++u.n > 5 && !T_.lite) c.wreck(o, true); else hurtCar(o, T_.lite ? 1500 : 5e3); } else if (o.foe || man(o)) { if (o.fly) return; hurtMan(o, T_.lite ? 1500 : 5e3, o.pos.clone().sub(u.p).setY(2), u.n++ < 14 ? 13 : 2); } else hurtMate(o, PVP.ult); };
	const around = (u, r0, r1) => { const L = [], go = o => { if (u.hit.has(o) || gone_(o) || o.fly || o.owned || o === me().car) return; const d = Math.hypot(o.pos.x - u.p.x, o.pos.z - u.p.z); if (d >= r0 && d < r1 && Math.abs(o.pos.y - u.p.y) < (isAir(o) ? 170 : 60)) L.push(o); }; folk().forEach(go); cars.forEach(go); airs().forEach(go); if (c.online?.on) for (const r of c.online.remotes()) if (u.y ? foePlayer(r) : !guarded(r)) go(r); return L; };
	function ultTick(dt) {
		for (let i = ults.length - 1; i >= 0; i--) {
			const u = ults[i], p = u.p, few_ = mob ? .55 : 1; u.t += dt; tint(u.c);
			if (!u.y) { // 뇌전 붕괴: the ground is pulled together, a column of lightning falls, a wall of it runs outwards, then the sky keeps striking
				if (u.t < 1.25) { const k = u.t / 1.25; if ((u.next -= dt) <= 0) { u.next = .045 / few_; const a = R() * 6.28, r = 60 * u.k * (1 - k * .6), top_ = new V3(p.x, p.y + 60, p.z), b = new V3(p.x + Math.sin(a) * r, p.y + 100 + R() * 40, p.z + Math.cos(a) * r); arcs.bolt(b, top_, { w: .07, life: .22, forks: 1 }); const g = new V3(p.x + Math.cos(a) * r * .7, 0, p.z - Math.sin(a) * r * .7); g.y = c.groundY(g.x, g.z) + .1; arcs.bolt(g, new V3(p.x, p.y + .4, p.z), { w: .03, life: .25, jag: .2 }); kit.flash(top_, 5 + k * 10, .12); } if ((u.w -= dt) <= 0) { u.w = .3; kit.ring(new V3(p.x, p.y + .4, p.z), 55 * u.k * (1 - k * .5), { life: .5, b: .8 }); if (u.mine) for (const o of around(u, 4, 60 * u.k)) { const d = p.clone().sub(o.pos).setY(0), l = d.length(); if (o.V && cars.includes(o)) { o.vel.x += d.x / l * 5; o.vel.y += d.z / l * 5; } else if (man(o) && !mob) c.knock(o, d, 5); } } if (near(p) < 200) c.shake(.12 + k * .2); }
				else if (!u.pillar) { u.w = 0; u.pillar = kit.pillar(p, 7 * u.k); boomAt(p.clone().setY(p.y + .5), 30, 2.6); for (let j = 0; j < (mob ? 5 : 10); j++) arcs.bolt(new V3(p.x + (R() - .5) * 40, p.y + 150, p.z + (R() - .5) * 40), new V3(p.x + (R() - .5) * 8, p.y, p.z + (R() - .5) * 8), { w: .2, life: .4 + R() * .3, k: 1.3, forks: 2 }); for (const h of [.5, 9, 22]) kit.ring(new V3(p.x, p.y + h, p.z), u.R * (1 - h / 60), { life: 1.1, b: 2 }); c.boom(1.2 * u.v, p); c.noise(.5 * u.v, 'lowpass', 300, 1.6, .5); c.shake(.9 * clamp(1.4 - near(p) / 160, 0, 1)); if (u.mine) { c.breakAt(p, 40 * u.k); c.scare(p, 260 * u.k); c.crime(3); if (!T_.lite && game.heli && game.heli.pos.distanceTo(p) < 170) game.heli.hp = 0; } }
				if (u.pillar) { const q = u.t - 1.25; u.pillar.set(q < .1 ? q * 10 : Math.exp(-(q - .1) * 2.1), u.t, 1 + q * .5); if (u.w < u.R) { const r0 = u.w; u.w = Math.min(u.R, r0 + dt * 95); if (u.mine) for (const o of around(u, Math.max(0, r0 - 4), u.w)) { u.hit.add(o); if (u.hit.size < 26) arcs.bolt(new V3(p.x, p.y + 6, p.z), chest(o), { w: .03, life: .25, forks: 1 }); bang(u, o); } }
					if (q > .35 && q < 2.4 && (u.next -= dt) <= 0) { u.next = .13 / few_; const T = u.mine ? around(u, 0, 120 * u.k * u.k)[0] : null, a = R() * 6.28, r = (12 + R() * 80) * u.k, b = T ? T.pos.clone() : new V3(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); b.y = c.groundY(b.x, b.z); fall(b, 7, u.mine ? 1100 : 0, 'sky'); if (T) u.hit.add(T); } }
				if (u.t > 4.4) { u.end(); ults.splice(i, 1); if (ultS === u) ultS = null; }
			} else { // 황뢰 종말: the sky closes, yellow lightning falls on everyone in turn, then one wave clears what is left
				if (u.mine) { const q = me().pos; if (u.t < 5) p.set(q.x, c.groundY(q.x, q.z), q.z); u.storm.o.position.set(p.x, p.y + 175, p.z); } u.storm.set(smooth(0, .7, u.t) * (1 - smooth(6, 7.2, u.t)) * .95, u.t);
				if (u.t > .7 && u.t < 5.2 && (u.next -= dt) <= 0) { u.next = (mob ? .12 : .075); let T = null; if (u.mine) { const L = around(u, 0, u.R); if (L.length) { L.sort((a, b) => a.pos.distanceTo(p) - b.pos.distanceTo(p)); T = L[R() * Math.min(5, L.length) | 0]; u.hit.add(T); } } const a = R() * 6.28, r = 14 + R() * (T ? 0 : 120), b = T ? T.pos.clone() : new V3(p.x + Math.sin(a) * r, 0, p.z + Math.cos(a) * r); if (!T) b.y = c.groundY(b.x, b.z); fall(b, T ? 9 : 6, 0, 'sky', T ? .16 : .09); if (T) { bang(u, T); if (u.n < 40) for (const o of around(u, 0, u.R)) if (o.pos.distanceTo(b) < 9) { u.hit.add(o); bang(u, o); } } }
				if (u.t > .7 && (u.b_ = (u.b_ || 0) - dt) <= 0) { u.b_ = mob ? .3 : .16; const a = R() * 6.28, r = R() * 200, b = a + .4 + R() * .6, h = p.y + 165; arcs.bolt(new V3(p.x + Math.sin(a) * r, h - r * .12, p.z + Math.cos(a) * r), new V3(p.x + Math.sin(b) * (r + 50), h - 12 - r * .15, p.z + Math.cos(b) * (r + 50)), { w: .18, life: .4, forks: 1, k: .8 }); } // the clouds talk to each other
				if (u.t > 5.2 && !u.pillar) { u.pillar = kit.pillar(p, 10); u.w = 0; boomAt(p.clone().setY(p.y + .5), 34, 3); for (const h of [.5, 12, 30, 55]) kit.ring(new V3(p.x, p.y + h, p.z), u.R * (1 - h / 130), { life: 1.7, b: 2.4 }); c.boom(1.3 * u.v, p); c.noise(.5 * u.v, 'lowpass', 240, 2, .5); c.shake(.9 * clamp(1.5 - near(p) / 220, 0, 1)); if (u.mine) { c.breakAt(p, 60); c.scare(p, 400); c.crime(3); if (game.heli) game.heli.hp = 0; } }
				if (u.pillar) { const q = u.t - 5.2; u.pillar.set(q < .1 ? q * 10 : Math.exp(-(q - .1) * 1.6), u.t, 1 + q * .8); if (u.w < u.R) { const r0 = u.w; u.w = Math.min(u.R, r0 + dt * 190); if (u.mine) { u.hit.clear(); for (const o of around(u, Math.max(0, r0 - 8), u.w)) { u.hit.add(o); bang(u, o); } } } }
				if (u.t > 7.4) { u.end(); ults.splice(i, 1); if (ultS === u) { ultS = null; aide.say('swept', ['깨끗해졌습니다.', '남은 게 없습니다.', '정리 끝.'], { p: 2, gap: 5 }); } }
			}
		} tint(own());
	}
	function fall(b, r, dmg, id, w = .11) { arcs.bolt(new V3(b.x + (R() - .5) * 30, b.y + 150, b.z + (R() - .5) * 30), b, { w, life: .3 + R() * .15, k: 1.2, forks: mob ? 1 : 3 }); if (near(b) < 260) boomAt(b, r, .9); if (dmg) area(b, r, id, dmg, dmg * .7); }

	// ---------------------------------------------------------------- auto mode: the assistant flies and fights. Any touch of the controls takes it back
	function autoSet(v, why) { if (auto.on === v || v && T_.lite) return; if (v && indoor()) { say('!자동 모드는 밖에서만 돼요'); return; } auto.on = v; Object.assign(auto, { m: { f: 0, s: 0, run: false }, up: false, down: false, yaw: null, home: me().pos.clone(), t: 0, cd: 0, way: null, far: null, look: 0, over: 0 }); say(v ? '자동 모드 켜짐 · 아무 조작이나 하면 돌아와요' : '자동 모드 꺼짐'); aide.say('auto', v ? ['이제 제가 할게요.', '조종을 넘겨받았어요. 지켜보세요.'] : why === 'touch' ? ['조종을 돌려드려요.', '직접 하실 차례예요.'] : ['자동 모드를 껐어요.'], { p: 2, gap: 1 }); hum(.7, v ? 390 : 200); }
	function autoTick(dt) {
		const p = me(), m = c.move(); if (auto.yaw === null) { auto.yaw = p.camYaw; auto.pitch = p.camPitch; auto.t = 0; }
		if (auto.t > .35 && (Math.abs(m.f) + Math.abs(m.s) > .15 || keys.has(' ') || keys.has('c') || mouse.left || mouse.right || Math.abs(wrap(p.camYaw - auto.yaw)) > .02 || Math.abs(p.camPitch - auto.pitch) > .02 || Object.entries(SKILLS).some(([id, k]) => k[0] && id !== 'auto' && id !== 'kill' && pressed.has(k[0])))) { autoSet(false, 'touch'); return; }
		auto.t += dt; const T = tgt && !gone_(tgt) ? tgt : null, g = c.groundY(p.pos.x, p.pos.z), alt = p.pos.y - g, A_ = auto.m, v0 = fly.speed; auto.up = auto.down = false; let to; A_.v = 0; A_.s = 0;
		// where to: the enemy, else the nearest one anywhere about, else from one end of the city to the other
		if ((auto.look = (auto.look || 0) - dt) <= 0) { auto.look = .3; let b = 1e9; auto.far = null; const go = o => { if (gone_(o) || o.fly) return; const d = o.pos.distanceTo(p.pos); if (d < b && d < 1800) { b = d; auto.far = o; } }; if (!T) { for (const n of folk()) if (kill.on || n.hostile > 0 || n.boss || n.cop && game.wanted) go(n); if (game.wanted) for (const o of cars) if (o.police) go(o); if (game.heli && game.wanted) go(game.heli); if (c.online?.on) for (const r of c.online.remotes()) if (foePlayer(r)) go(r); } }
		const G_ = T || (auto.far && !gone_(auto.far) ? auto.far : null), B = c.bounds; if (!G_ && (!auto.way || Math.hypot(auto.way.x - p.pos.x, auto.way.z - p.pos.z) < 60 + v0 * .3)) { const x0 = B.x0 + 3400, x1 = B.x1 - 3400, z0 = B.z0 + 3400, z1 = B.z1 - 3400, fx = Math.sin(p.camYaw), fz = Math.cos(p.camYaw); let bs = -1e9; for (let i = 0; i < 10; i++) { const q = new V3(lerp(x0, x1, R()), 0, lerp(z0, z1, R())), x = q.x - p.pos.x, z = q.z - p.pos.z, l = Math.hypot(x, z) || 1, sc = Math.min(l, 1500) + 500 * (x * fx + z * fz) / l; if (sc > bs) { bs = sc; auto.way = q; } } } // a long way off, and rather ahead than behind
		const e = G_ ? chest(G_) : auto.way.clone(), d_ = Math.hypot(e.x - p.pos.x, e.z - p.pos.z), close = G_ && d_ < 55; if (!G_) e.y = c.groundY(p.pos.x, p.pos.z) + 150 - (Math.abs(alt - 150) < 25 ? alt - 150 : 0) * .5; else if (!close) e.y += Math.min(70, d_ * .3);
		{ const x = e.x - p.pos.x, z = e.z - p.pos.z, y = e.y - p.pos.y - 1.5; to = [Math.atan2(x, z), Math.atan2(y, G_ ? Math.hypot(x, z) : 60 + v0 * .7)]; }
		if (close) { if ((auto.cd -= dt) <= 0) { auto.cd = .9 + R() * 1.1; auto.side = -auto.side; } const d = e.distanceTo(p.pos), h = p.pos.y - G_.pos.y; A_.f = v0 > 95 ? -.7 : d > 26 ? 1 : d < 11 ? -.7 : .1; A_.s = auto.side; A_.v = 62; A_.run = false; auto.up = !fly.on || h < 6 || alt < 5; auto.down = !auto.up && h > 16; } // quick steps from side to side round him
		else { const ok = Math.abs(wrap(to[0] - p.camYaw)) < .5, max = G_ ? Math.max(70, (d_ - 40) * 5) : 1e9; A_.f = v0 > max * 1.2 ? -.7 : 1; A_.run = fly.on && ok && v0 < max; auto.up = !fly.on || alt < 6; if (!G_ && auto.t > 6) aide.say('patrol', ['주변에 적이 없어요. 도시를 훑을게요.', '조용하네요. 전속력으로 찾아볼게요.'], { gap: 45 }); } // the throttle stays open; it brakes just before he is reached
		// looks further ahead the faster it is: over whatever stands in the way, and brakes when it is too late for that
		const eye = p.pos.clone().add(new V3(0, 1, 0)), see = Math.max(14, v0 * .7), hd = v0 > 20 ? p.vel.clone().normalize() : new V3(Math.sin(p.camYaw), 0, Math.cos(p.camYaw)); if (hd.y < 0 && alt > 4) hd.setY(Math.max(hd.y, -alt / see)).normalize(); const w = c.wall(eye, hd, see), blocked = w < see - .5 && !(G_ && close && w > d_ - 3); if (blocked) { auto.up = true; auto.down = false; auto.over = .35; if (w < v0 * .16 + 5) { A_.f = -.7; A_.run = false; } } if ((auto.over = (auto.over || 0) - dt) > 0) { auto.up = true; auto.down = false; if (!close) to[1] = Math.max(to[1], v0 > 60 ? 1.05 : .6); }
		p.camYaw = wrap(p.camYaw + clamp(wrap(to[0] - p.camYaw), -1, 1) * (1 - Math.exp(-6 * dt))); p.camPitch = clamp(p.camPitch + (to[1] - p.camPitch) * (1 - Math.exp(-(auto.over > 0 ? 9 : 5) * dt)), -1.2, 1.2); auto.yaw = p.camYaw; auto.pitch = p.camPitch;
		if (!T || auto.t < .8 || !W || W.front < FULL * .9) { if (drones.length < 3 && grain > 60) press('drone'); return; } const d = T.pos.distanceTo(p.pos), many = marks.filter(q => q.threat >= 2 && !gone_(q.o) && q.o.pos.distanceTo(p.pos) < 45).length, faced = Math.abs(wrap(to[0] - p.camYaw)) < .25;
		if (S.health < 55 && grain > 12) press('repair'); if (!sh.type && many && grain > 35) press('bubble'); if (drones.length < T_.drones && grain > 45) press('drone'); if (energy < 22 && !infE()) return;
		if (kill.on) { // everything at once: an ultimate whenever there is one, bolts at up to five others, each skill the moment it is ready
			if (ult >= (over ? SHUT + 150 : 100) && !ultS) press('ult'); if ((auto.multi = (auto.multi || 0) - dt) <= 0) { auto.multi = mob ? .16 : .09; let n = 0; for (const q of marks) { if (n >= (mob ? 3 : 5)) break; if (q.o === T || gone_(q.o) || q.o.owned || q.o.pos.distanceTo(p.pos) > 100 || q.kind === 'player' && !foePlayer(q.o)) continue; n++; const e = chest(q.o), m_ = tip(side ^= 1); if (c.wall(m_, e.clone().sub(m_).normalize(), e.distanceTo(m_)) < e.distanceTo(m_) - slack(q.o)) continue; arcs.bolt(m_, e, { w: .026, life: .14, jag: .08 }); if (q.kind === 'air') hurtAir(q.o, 150); else if (q.kind === 'car') hurtCar(q.o, 90); else if (q.kind === 'player') hurtMate(q.o, PVP.shot); else hurtMan(q.o, 170, e.clone().sub(m_), 6); } }
			if (droneMode !== 2 && drones.length) press('hunt'); if (faced && !(cool.shot > 0) && use('shot', true)) go_('shot'); if (auto.pause > time) return; auto.pause = time + .12; const go = id => !(cool[id] > 0) && (press(id), true);
			if (d < 20 && go('burst') || d < 26 && go('emp') || d < 170 && go('sky') || faced && d > 8 && go('spear') || faced && d > 10 && go('rocket') || d < 100 && go('swarm') || faced && d < 6 && go('blade') || faced && d < 45 && d > 14 && go('dash')) return; return;
		}
		if (ult >= (over ? SHUT + 150 : 100) && (many >= 4 || T.boss)) press('ult'); if (!faced) return; if (!(cool.shot > 0) && use('shot', true)) go_('shot'); if (auto.pause > time) return; auto.pause = time + .45;
		if (many >= 3 && d < 60 && !(cool.swarm > 0) && grain > 25) press('swarm'); else if (many >= 3 && d < 16 && !(cool.burst > 0)) press('burst'); else if (d > 9 && !(cool.spear > 0) && grain > 15) press('spear'); else if (d > 12 && !(cool.rocket > 0) && grain > 15) press('rocket'); else if (many >= 4 && !(cool.sky > 0) && energy > 50) press('sky'); else if (d < 25 && !(cool.emp > 0) && many >= 2 && energy > 50) press('emp');
	}
	let assessT = 0;
	function tick(dt0) {
		const real = dt0 / world(), dt = dt0 * pace(); time += dt; const p = me(); if (!p) return; if (pressed.has('u') && (want() || best()) && !p.dead && !p.car && !game.ride && !game.fight) toggle(); aide.tick(dt); if (right()) talk(dt);
		if (W || want()) gfx(); else return; if (T_.lite) { droneMode = 1; if (kill.on) killSet(false); if (auto.on) autoSet(false); while (drones.length > T_.drones) drones.pop().o.removeFromParent(); } tint(own()); grainHue(own());
		for (const k in cool) if (cool[k] > 0) cool[k] -= dt; netT -= dt; fly.boom -= dt; faceT -= dt; sparks = Math.min(mob ? 6 : 14, sparks + (mob ? 16 : 40) * dt); fell = Math.max(0, fell - 6 * dt); heavy = Math.max(0, heavy - (mob ? 11 : 26) * real); ev.cool -= dt; slowS.t -= real; slowS.cd -= real; bladeT += dt; if (castT < 1) castT += dt / .52; for (const a of alerts) a.t += dt; while (alerts[0]?.t > 1.8) alerts.shift();
		for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) { const f = later.splice(i, 1)[0].f; if (W) f(); }
		for (let i = strikes.length - 1; i >= 0; i--) { const q = strikes[i]; tint(q.y); if ((q.t += dt) > .75) { strikes.splice(i, 1); sky(q); } else if (R() < dt * 14) arcs.bolt(q.p.clone().add(new V3((R() - .5) * 20, 26, (R() - .5) * 20)), q.p.clone().add(new V3((R() - .5) * 14, .1, (R() - .5) * 14)), { w: .012, life: .12, k: .7 }); } tint(own());
		const on = active(); if (W && want()) {
			energy = infE() ? 100 : Math.min(100, energy + (fly.on ? 5 : 10 + (Math.hypot(p.vel?.x || 0, p.vel?.z || 0) < .6 ? 5 : 0)) * (kill.on ? 3 : T_.regen) * dt); if (energy > 18) tired = false; grainT -= dt; grain = infG() ? 100 : grainT > 0 ? grain : Math.min(100, grain + 9 * (kill.on ? 2.5 : T_.regen) * dt); if (sh.type) sh.hp = Math.min(sh.max, sh.hp + (8 + drones.length * 6) * (kill.on ? 4 : 1) * dt); if (kill.on && S.health < 100) S.health = Math.min(100, S.health + 5 * dt);
			gain((infE() ? 10 : 1) * (kill.on ? 1.8 : 1) * dt); surge(dt, on);
			if ((scanT -= dt) <= 0) { scanT = .25; if (!game.inside) scan(); else marks = []; } if ((assessT -= dt) <= 0) { assessT = .2; assess(); if (on && aide.on()) foresee(); }
			if (auto.on && indoor()) autoSet(false); if (on && auto.on) autoTick(dt);
			if (on) {
				for (const id in SKILLS) { const k = SKILLS[id][0]; if (k && (id === 'repair' ? keys.has(k) : pressed.has(k))) { if (id === 'ult') pressed.delete(k); if (T_.off.has(id)) continue; if (id === 'kill') { if (!(cool.kill > 0)) { cool.kill = 1.2; killSet(!kill.on); } } else press(id); } }
				if (mouse.locked || mouse.noLock || mouse.pad || c.touch()) { if (mouse.left && !(cool.shot > 0) && use('shot')) go_('shot'); if (mouse.right && !(cool.ray > 0) && use('ray', true)) go_('ray'); }
				c.attack(mouse.left || mouse.right || auto.on);
			} else { if (fly.on) fly.on = false; if (auto.on) autoSet(false); }
			if (R() < dt * (fly.on ? 3 : 1.2) * (kill.on ? 5 : 1) && !mob && S.view !== 'first') { const a = tip(R() * 2 | 0); arcs.bolt(a, a.clone().add(new V3(R() - .5, -R() * .6, R() - .5).multiplyScalar(.7)), { w: .004, life: .12, k: .7 }); } // a little discharge now and then
		} else { if (over) kept = true; over = false; if (grab) let_(); if (auto.on) autoSet(false); if (kill.on) { kill.on = false; tint(0); document.body.classList.toggle('killing', false); } if (droneMode === 2) droneMode = 0; }
		if (p.dead && !p.onGround && !p.swim) { const f = c.floorAt(p.pos.x, p.pos.z, p.pos.y); p.vel.y = Math.max(-40, (p.vel.y || 0) - 16 * dt); p.pos.y = Math.max(f, p.pos.y + p.vel.y * dt); if (p.pos.y <= f) { p.onGround = true; p.vel.set(0, 0, 0); } }
		for (let i = pulls.length - 1; i >= 0; i--) { const q = pulls[i], n = q.n; q.t += dt / .38; const d = n.pos.clone().sub(p.pos).setY(0).normalize(), to = p.pos.clone().addScaledVector(d, 2.2); n.pos.lerpVectors(q.from, to, smooth(0, 1, q.t)); n.pos.y = Math.max(c.groundY(n.pos.x, n.pos.z), n.pos.y) + Math.sin(clamp(q.t, 0, 1) * Math.PI) * .6; if (R() < dt * 40) arcs.bolt(W ? W.bone('L Hand') : p.pos, chest(n), { w: .012, life: .1 }); if (q.t >= 1 || n.dead) { n.pos.y = c.groundY(n.pos.x, n.pos.z); pulls.splice(i, 1); if (!n.dead) hurtMan(n, 70, d.negate(), 3); } }
		chainTick(dt); shotsTick(dt); if (W) dronesTick(dt); ultTick(dt); arcs.tick(dt); kit.tick(dt); flow.tick(dt);
	}
	const best = () => [S.suitPick, ID, CLOUD, STATIC].find(k => isSuit(k) && has(k)); // the one last chosen, else the strongest there is
	function toggle(k) { // k: this one, or whichever was worn last
		const now = want() ? S.devSuit : null; k = k || now || best(); if (!isSuit(k) || !has(k)) return; const on = now !== k, T = TIERS[k]; S.devSuit = on ? k : null; if (on) { S.suitPick = k; if (now && W) { sh.type = null; ult = 0; energy = Math.min(energy, 60); } } want(); if (grab && T.lite) let_(); c.toast(on ? `${T.name} 장착 · ${T.core} 가동` : `${T.name} 해제`); aide.say('suit', on ? ['슈트 준비됐어요. 날아 볼까요?', '모든 장치 정상이에요.', '연결됐어요. 표적은 제가 볼게요.'] : ['슈트를 벗었어요. 저는 옆에 있을게요.', '수고했어요. 드론도 돌아왔어요.'], { p: 2, gap: 2 }); c.save(); }

	// ---------------------------------------------------------------- once a picture, after every body has its pose
	let sword = null, hudT = 0, wornWas = false;
	function frame(dt, open) {
		const p = me(), on = want(), fp = S.view === 'first'; if (!p) return; tint(own());
		if (on && !W) { W = wearer(p.model); energy = 100; grain = 100; } if (on !== wornWas) { wornWas = on; hum(1, on ? 130 : 180); if (on) hum(.8, 260); else { sh.type = null; if (W) flow.off(() => W.spot(), new V3(0, .3, 0), few(160), { speed: 2.2, life: 1.2 }); } }
		if (W) {
			const shown = p.model.visible && (!fp || !fly.on); if (shown) p.model.updateMatrixWorld(true); W.show({ on, fly: fly.on, thrust: fly.thrust, sweep: fly.sweep, ready: faceT > 0 ? 1 : 0, charge: clamp((over ? .75 : .25) + energy / 200 + (faceT > 0 ? .4 : 0) + (sh.type === 'nano' ? .5 : 0), 0, 1.4), shield: on ? sh.type : null, pos: p.pos, yaw: p.camYaw, pitch: p.camPitch, bank: fly.bank, lie: fly.pitch, roll: fly.roll, face: p.yaw, fp, seen: shown, kill: kill.on, tier: over && !kill.on ? 4 : T_.y }, time, dt);
			if (sh.type === 'nano' && on && !fp) for (let i = 0; i < (mob ? 1 : 2); i++) { const s = W.spot(), o = s.clone().sub(p.pos); flow.to(s, q => q.copy(p.pos).add(o), 1, { life: .7, area: .15, bend: .3, delay: 0 }); }
			const b = on && bladeT < 1.4 && active(); if (b) { sword ||= kit.spear(); sword.material = kit.mats(W.wy || 0); const h = hand(), d = look(), k = smooth(0, .15, bladeT) * (1 - smooth(1.15, 1.4, bladeT)), sw = castT < 1 ? Math.sin(castT * Math.PI) : 0; sword.visible = k > .02; sword.position.copy(h); sword.quaternion.setFromUnitVectors(new V3(0, 0, 1), d.addScaledVector(rightOf(d), .5 - sw).add(new V3(0, .55 - sw * .5, 0)).normalize()); sword.scale.setScalar(Math.max(.01, k)); } else if (sword) sword.visible = false;
			if (!on && W.front <= 0) { for (const d of drones.splice(0)) d.o.removeFromParent(); W.free(); W = null; }
		}
		if ((on || helmet) && c.el) { helmet ||= createHelmet({ info: c.info, el: c.el, camera, touch: c.touch, mobile: mob, NAME, CORE, GRAIN, SKILLS }); hudT += dt; if (hudT > (mob ? .033 : 0)) { helmet.draw({ name: T_.name, off: T_.off, over, names: over ? NAMES : null, open: OPEN, hue: own(), on: on && !open && !p.dead && W?.front > 1, live: active(), fp, energy, grain, sh, health: S.health, alt: Math.max(0, p.pos.y - c.groundY(p.pos.x, p.pos.z)), speed: fly.on ? fly.speed : Math.hypot(p.vel.x, p.vel.z), flying: fly.on, drones, droneMode, cool, marks, hpOf, tgt, focus, ult, ultS, ULT, kill: kill.on, auto: auto.on, grab: !!grab, pw: pw(), boost: fly.hold > 0, count, alerts, pos: p.pos, yaw: p.camYaw, time, tired, wanted: game.wanted, now: time, hit: chest }, hudT); hudT = 0; } }
	}

	// ---------------------------------------------------------------- other players
	const net = () => W && want() ? [r1(Math.min(1, W.front / FULL)), r2(fly.on ? fly.pitch : 0), r2(fly.on ? fly.roll : 0), r1(fly.on ? fly.thrust : 0), (fly.on ? 1 : 0) | (sh.type === 'bubble' ? 2 : 0) | (sh.type === 'nano' ? 4 : 0) | (sh.type === 'front' ? 8 : 0) | (castT < 1 ? 16 : 0) | (faceT > 0 ? 128 : 0) | Math.min(3, drones.length) << 5, drones.length, own()] : undefined;
	const flags = m => Array.isArray(m?.as) ? m.as[4] | 0 : 0, num = (a, i, lo, hi) => clamp(Number(a?.[i]) || 0, lo, hi);
	const remotePose = (r, m) => { if (!Array.isArray(m.as) || !(m.as[0] > 0)) return null; const f = flags(m); r.avCast = f & 16 ? Math.min(.99, (r.avCast || 0) + .03) : 0; return { fly: f & 1 ? { pitch: num(m.as, 1, -.3, 2.5), roll: num(m.as, 2, -1, 1), fast: smooth(9, 32, r.vel.length()) } : null, cast: r.avCast, ward: !!(f & 8) }; };
	function remote(r, dt, dist) { // after his pose
		remote_(r, dt, dist); tint(own());
	}
	function remote_(r, dt, dist) {
		const m = r.s || {}, on = Array.isArray(m.as) && m.as[0] > 0 && !r.car && !r.air && !m.d, f = flags(m); if (!on && !r.ast) return; if (dist > 240 || !r.model.visible) { if (r.ast) { r.ast.free(); r.ast = null; } return; }
		r.ast ||= wearer(r.model); const kt = num(m.as, 6, 0, 4) | 0, ky = kt === 1; tint(kt); r.model.updateMatrixWorld(true); const sp = r.vel.length(); r.ast.show({ on, fly: on && !!(f & 1), thrust: num(m.as, 3, 0, 1.3), sweep: smooth(9, 32, sp), ready: f & 128 ? 1 : 0, charge: f & 128 ? 1 : .55, shield: !on ? null : f & 2 ? 'bubble' : f & 8 ? 'front' : f & 4 ? 'nano' : null, pos: r.pos, yaw: r.yaw, pitch: m.pc || 0, lie: num(m.as, 1, -.3, 2.5), roll: num(m.as, 2, -1, 1), face: r.yaw, seen: true, kill: on && ky, tier: kt > 1 ? kt : 0 }, time || performance.now() / 1000, dt);
		const n = on ? Math.max(f >> 5 & 3, num(m.as, 5, 0, DRONES) | 0) : 0, D = r.ast.drones; while (D.length > n) D.pop().o.removeFromParent(); while (D.length < n) D.push({ o: kit.drone(), p: r.pos.clone().add(new V3(0, 2, 0)) }); const t = performance.now() / 1000; D.forEach((d, i) => { const w = t * .9 + i * 2.1; d.p.lerp(new V3(r.pos.x + Math.sin(w) * 2.4, r.pos.y + 2.1, r.pos.z + Math.cos(w) * 2.4), 1 - Math.exp(-6 * dt)); d.o.visible = true; d.o.material = kit.mats(kt); d.o.position.copy(d.p); d.o.scale.setScalar(2); d.o.rotation.y = w + 1.6; });
		if (!on && r.ast.front <= 0) { r.ast.free(); r.ast = null; } if (!W && !want()) idle(dt);
	}
	let idleAt = 0; function idle(dt) { const n = performance.now(); if (n - idleAt < 4) return; const k = Math.min(.05, (n - idleAt) / 1000); idleAt = n; time += k; for (let i = strikes.length - 1; i >= 0; i--) if ((strikes[i].t += k) > .75) sky(strikes.splice(i, 1)[0]); shotsTick(k); ultTick(k); arcs.tick(k); kit.tick(k); flow.tick(k); } // nobody here wears one, but somebody else does
	const gone = r => { if (r.ast) { r.ast.free(); r.ast = null; } };
	function onEvent(m) { if (m.t !== 'av') return false; onEvent_(m); tint(own()); return true; }
	function onEvent_(m) {
		m.y = clamp(Number(m.y) || 0, 0, 4) | 0; tint(m.y); const a = vec(m.a), b = vec(m.b); if (!a || a.distanceTo(camera.position) > (m.k === 'ul' ? 900 : 420)) return true; gfx();
		if (m.k === 'z' && b) { arcs.bolt(a, b, { w: .013, life: .15, forks: 1 }); crack(vol(a, 120) * .7); } else if (m.k === 'l' && b) { arcs.bolt(a, b, { w: .013, life: .2, jag: .012, n: 4 }); c.tone(420, .15, 'sawtooth', .012 * vol(a, 90)); }
		else if ((m.k === 'sp' || m.k === 'rk') && b) throwIt(m.k === 'sp' ? 'spear' : 'rocket', a, b.clone().sub(a).normalize(), b, null, false); else if (m.k === 'sw' && Array.isArray(m.b)) m.b.slice(0, 8).map(vec).forEach((e, i) => e && throwIt('dart', a, new V3(R() - .5, .8, R() - .5).normalize(), e, null, false));
		else if (m.k === 'em') pulse(a); else if (m.k === 'sk') drop(a, false); else if (m.k === 'bu') { charge(a); strikes.push({ y: yl, t: .53, p: a, mine: false, soft: true }); } else if (m.k === 'ld') boomAt(a, clamp(Number(m.r) || 7, 5, 26), 1); else if (m.k === 'ul') { if (!ults.some(u => !u.mine && u.t < 3)) ultStart(a, m.y, false); } else if (m.k === 'so') { kit.ring(a, 9, { life: .5 }); c.boom(.3 * vol(a, 300), a); }
		else if ((m.k === 'bl' || m.k === 'da') && b) arcs.bolt(a, b, { w: .03, life: .25, forks: 2 });
		return true;
	}

	return {
		SKILLS, tick, frame, foot, pose, absorb, onEvent, net, remote, remotePose, gone, toggle, press, active, want, right, any: () => !!best(),
		get flying() { return fly.on && active(); }, get facing() { return faceT > 0 && active(); }, get speed() { return fly.speed; }, get tier() { return T_; }, has, get mode() { return droneMode; }, get killing() { return kill.on; }, get over() { return over; }, label: (id, long) => over && NAMES[id] ? NAMES[id][long ? 0 : 1] : SKILLS[id][long ? 2 : 3], NAMES, OPEN, SHUT, get auto() { return auto.on; }, get holding() { return !!grab; }, aide, get shield() { return sh.type; }, get state() { return { energy, grain, sh, drones, marks, count, shots, cool, fly, alerts, ults, thrown, ev, slowS, get ult() { return ult; }, set ult(v) { ult = v; }, tgt, grab, auto }; },
		killSet, autoSet, slowTo: world, pace, badge: id => id === 'ult' ? ult >= 100 ? `${Math.floor(ult)}%·${Math.floor(ult / 100)}` : `${Math.floor(ult)}%` : (cool[id] || 0) > .95 ? String(Math.ceil(cool[id])) : '', lit: id => id === 'chain' ? !!grab : id === 'auto' ? auto.on : id === 'hunt' ? droneMode === 2 : id === 'mode' ? droneMode === 1 : id === 'kill' ? kill.on : id === 'slow' ? slowS.t > 0 : id === 'ult' ? ult >= 100 : sh.type === id,
		cd: id => { if (id === 'ult') return 1 - ult / 100; if (over) return 0; const s = SKILLS[id][6] * (kill.on ? .35 : T_.cool), v = Math.max(0, cool[id] || 0); return s > .5 ? v / s : 0; }, left: id => Math.max(0, cool[id] || 0), can: id => { if (id === 'ult') return ult >= 100; if (id === 'chain' && grab) return true; const [e, g] = cost(id); return energy >= e && grain >= g; },
		sound: () => fly.on && active() ? { rpm: (62 + Math.min(fly.speed, 90) * .9 + Math.sqrt(Math.max(0, fly.speed - 90)) * 4) * (kill.on ? .8 : 1), cut: 320 + Math.min(fly.speed, 90) * 16 + Math.sqrt(Math.max(0, fly.speed - 90)) * 60, gain: .035 + Math.min(.075, fly.speed * .0008) } : null,
	};
}
