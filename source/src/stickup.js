// At gunpoint: people who are threatened put their hands up and go down on their knees (ai.js), one of them can be taken hostage, and
// whoever is wanted can give himself up to the police instead of being shot.
//  - hostage: somebody with the hands up, a pistol in one's own hand. The police stop shooting and stand round at a distance, for as long as
//    the player does not fire. After a while they make an offer: let him go, and they look away for TRUCE seconds.
//  - giving up: down on the knees; one officer comes round behind with the others covering him, handcuffs, the police station, a fine.
//    Getting up again before that is a trick the police fall for once.
// Only grown-ups of the street can be taken: no pupils, nobody at a school or at the concert (c.peace), no crews, no wanted criminals.
// The hostage is n.captive and n.held, so nobody else moves him, hires him for something or sends him home. Others online see it, too (net, remote).
import * as THREE from 'three';
const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const REACH = 2.1, TRUCE = 20, OFFER = 14, FINE = 2000, TRUST = 40; // metres, seconds, seconds, dollars a star, seconds the police remember a trick
const TALK = ['인질을 풀어 주세요. 다친 사람 없이 끝낼 수 있어요.', '진정하세요. 원하는 걸 말해 보세요.', '아무도 쏘지 않습니다. 천천히 얘기합시다.'];

// c: { S, game, npcs, cars, keys, pressed, mouse, touchState, player(), ai(), guns, inHand(i), weapon(), selectWeapon(i), npcGun, crime, toast, tone, snap(), peace(), free(), no(): why one cannot give up now,
//      attack(), noise(p, r), book(fine, done), newHuman(look), wear(n, seed, near), undress(n), camera }
export function createStickup(c) {
	const { S, game, npcs, pressed, keys } = c, P = () => c.player(), MARK = { hostage: true };
	let H = null, Y = null, truceT = -1, lied = -1e9, view = null, talkT = 0;
	const others = new Map();
	const officers = r => { const p = P().pos; return npcs.filter(n => n.cop && !n.cop.ems && !n.dead && !n.down && !n.armHurt && n.pos.distanceTo(p) < r); };
	const copNear = r => { const p = P().pos; return officers(r).length > 0 || c.cars.some(k => k.police && k.occ?.length && !k.wrecked && k !== P().car && k.pos.distanceTo(p) < r); };
	const pistol = () => { const ok = i => S.weapons[i] && c.inHand(i) && c.guns[i]?.base === 'pistol' && !c.guns[i].season && !c.guns[i].cash, p = P(); if (ok(p.weapon)) return p.weapon; let best = -1; for (let i = 0; i < c.guns.length; i++) if (ok(i) && (best < 0 || S.ammo[i]?.mag > 0 && !(S.ammo[best]?.mag > 0))) best = i; return best; };
	const shotLately = () => { const L = c.ai().lastNoise(), p = P().pos; return L.gun && game.time - L.t < 5 && Math.hypot(L.x - p.x, L.z - p.z) < 3; };
	const third = () => { if (S.view === 'first') { view = 'first'; S.view = 'third'; c.snap(); } }, back = () => { if (view && S.view === 'third') { S.view = view; c.snap(); } view = null; };

	// ---------------------------------------------------------------- who can be taken
	const grown = n => !n.dead && !n.down && !(n.fall > 0) && !n.cop && !n.mob && !n.bike && !n.fly && !n.bed && !n.held && !n.waitHelp && !n.thief && !n.robber && !n.gang && !n.coopGang && !n.pupil && !(n.hostile > 0) && n.model.visible;
	function victim() {
		const p = P(), w = c.weapon(); if (['fist', 'melee', 'throw'].includes(w.base) || w.season || w.cash || c.peace() || !c.free()) return null; let best = null, bd = REACH;
		c.ai().near(p.pos.x, p.pos.z, REACH, (n, dx, dz) => { if (n.mind?.act !== 'hands' || !grown(n) || Math.abs(n.pos.y - p.pos.y) > 1.2) return; const d = Math.hypot(dx, dz), a = Math.abs(wrapA(Math.atan2(dx, dz) - (S.view === 'first' ? p.camYaw : p.yaw))); if (d < bd && (a < 1.2 || d < .8)) { bd = d; best = n; } });
		return best;
	}
	function take(n) {
		const g = pistol(), p = P(), A = c.ai(); if (g < 0) { c.toast('한 손으로 드는 권총이 있어야 인질을 잡을 수 있어요'); return; }
		if (p.weapon !== g) c.selectWeapon(g);
		A.relax(n); if (n.gun) n.gun.visible = false; const m = A.mind(n); m.react = m.dodge = null; m.act = 'walk'; m.with = m.host = null;
		n.armed = false; n.hostile = n.flee = 0; n.held = n.captive = MARK; n.gest = null; n.sw = null;
		H = { n, t: 0, next: 13 + rand() * 12, grip: 0, offer: false }; p.clasp = 1; truceT = -1; talkT = 0; third(); c.attack(); c.crime(1, n); c.tone(140, .12, 'triangle', .1);
		A.say(n, 'surrender', true); c.noise(p.pos, 16); c.toast('인질을 잡았어요 · 총을 쏘지 않으면 경찰도 쏘지 않아요');
	}
	// how: 'free' let go, 'broke' tore himself loose, 'lost' anything else
	function drop(how) {
		if (!H) return; const { n, offer } = H, p = P(), A = c.ai(); H = null; p.clasp = 0; n.captive = n.held = null; n.hands = null; n.lean = 0; n.crouch = 0; back();
		if (!n.dead && npcs.includes(n)) {
			const m = A.mind(n); m.tx = p.pos.x; m.tz = p.pos.z; m.act = 'walk'; m.ran = true; if (n.pos.x < 4900) A.rejoin(n); n.flee = 12; const s = Math.sign(n.horiz ? Math.sin(p.yaw) : Math.cos(p.yaw)); if (s) n.dir = s;
			if (how !== 'lost' || !(n.fall > 0)) A.say(n, 'scream', true);
		}
		if (how === 'broke') { p.vel.set(-Math.sin(p.yaw) * 2.4, 0, -Math.cos(p.yaw) * 2.4); c.toast('인질이 뿌리치고 달아났어요'); }
		else if (how === 'free' && offer && copNear(70)) { truceT = game.time + TRUCE; c.toast(`인질을 풀어 줬어요 · 경찰이 ${TRUCE}초 동안 쫓지 않아요`); }
		else if (how === 'free') c.toast('인질을 놓아줬어요');
	}
	// where the hostage is: held against the chest, a little to the left, so that the gun looks past him
	function put(n, pos, yaw) { const s = Math.sin(yaw), k = Math.cos(yaw); n.pos.set(pos.x + s * .37 + k * .15, pos.y, pos.z + k * .37 - s * .15); n.yaw = yaw; }
	function body(n, who, grip, dt) {
		put(n, who.pos, who.yaw + (grip > 0 ? Math.sin(game.time * 17) * .16 : Math.sin(game.time * 1.3 + (n.avSeed || 0)) * .03));
		n.k = who.k; n.run = 0; n.walkT += dt * who.k * 4; n.lean = grip > 0 ? .1 + Math.sin(game.time * 11) * .1 : -.05; n.crouch = .1; n.hands = [.02, 1.33, .19, .15, 1.29, .17]; // both hands on the arm across his chest
	}
	function captive(n, dt) { // instead of a life of his own (ai.js)
		if (!H || H.n !== n) { if (!Array.from(others.values()).some(q => q.n === n)) n.captive = n.held = null; return; }
		const p = P(); body(n, p, H.grip, dt); const x = n.pos.x, z = n.pos.z; n.collide(.28); const dx = n.pos.x - x, dz = n.pos.z - z; if (Math.abs(dx) + Math.abs(dz) > .001) { p.pos.x += dx; p.pos.z += dz; }
	}

	// ---------------------------------------------------------------- giving up
	function give() {
		const why = c.no(); if (why) { c.toast(why); return; } if (H) drop('free'); truceT = -1;
		const trust = game.time - lied > TRUST; Y = { st: 'wait', t: 0, by: null, near: 0, trust, calm: .6 }; const p = P(); p.yield = 1; p.gest = null; p.vel.set(0, 0, 0); c.seen(); third(); c.tone(300, .15, 'sine', .06);
		c.toast(trust ? '항복했어요 · 가만히 있으면 경찰이 와서 체포해요' : '아까 속은 경찰이 항복을 믿지 않아요');
	}
	function up(trick) { if (!Y) return; Y = null; P().yield = 0; back(); if (trick && copNear(60)) { lied = game.time; c.crime(.5, c.SEEN); c.toast('일어섰어요 · 경찰이 다시 공격해요'); } }
	const moves = () => { const t = c.touchState; return ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => keys.has(k)) || t.stickId !== null && Math.hypot(t.mx, t.my) > .45 || pressed.has(' ') || pressed.has('h') || c.mouse.clicked; };
	const canGive = () => game.wanted > 0 && !Y && !P().dead && c.free();
	function yielding(dt) {
		Y.t += dt; Y.calm -= dt; const p = P(); if (Y.st === 'gone') return;
		if (p.dead || p.fall > 0 || !c.free()) { up(false); return; } if (!game.wanted) { up(false); return; }
		if (Y.st === 'wait') {
			if (Y.calm < 0 && moves()) { pressed.delete(' '); pressed.delete('h'); c.mouse.clicked = false; up(true); return; }
			game.lastSeen = game.time; game.trail = game.scene = null; // he is not hiding: they know where he is
			if (Y.trust && Y.t > 45 && !officers(60).length) { book(); return; } // nobody can get here
			if (!Y.trust) return; if (Y.by && (Y.by.dead || Y.by.down || Y.by.armHurt || !npcs.includes(Y.by))) { Y.by = null; Y.near = 0; }
			if (!Y.by && Y.t > .8) { const L = officers(46).sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos)); if (L[0]) { Y.by = L[0]; c.ai().say(Y.by, 'cop_stop', true); } }
		} else if ((Y.ct += dt) > 2.3) book(); else if (Y.ct > 1.5 && !Y.click) { Y.click = 1; c.tone(1900, .03, 'square', .05); c.tone(1500, .04, 'square', .05); }
	}
	function book() { const w = game.wanted; Y.st = 'gone'; c.book(w * FINE, () => { Y = null; P().yield = 0; lied = -1e9; view = null; }); }

	// ---------------------------------------------------------------- what the police do meanwhile. true: this officer has been moved (squad.js)
	function standoff(n, dt, A, dP) {
		if (!game.truce || P().dead || P().car || dP > 60) return false;
		const p = P(), t = p.pos, o = n.cop, away = game.letGo, f = n.squad ||= { st: 'think', t: .3, g: o.army ? 'army' : 'cop', losT: 0, sees: false, gap: 1, cover: null, bold: rand() };
		A.squad.boards.get(f.g)?.shooters.delete(n); f.st = 'think'; f.t = .3; f.cover = null; n.crouch = 0; n.run = 0; n.hands = null;
		if ((f.losT -= dt) <= 0) { f.losT = .25; f.sees = !away && dP < 55 && A.sees(n.pos.x, n.pos.y + 1.5, n.pos.z, t.x, t.y + 1.2, t.z); }
		if (Y?.by === n && Y.st !== 'gone') {
			const bx = t.x - Math.sin(p.yaw) * .66, bz = t.z - Math.cos(p.yaw) * .66, d = Math.hypot(bx - n.pos.x, bz - n.pos.z), yaw = Math.atan2(t.x - n.pos.x, t.z - n.pos.z);
			if (Y.st === 'wait') {
				const last = dP < 2.6; if (n.gun) n.gun.visible = !last; if (!last) c.npcGun(n); n.aim = last ? 0 : 1; if (dP < 1.6) Y.near += dt;
				if (d < .22 || Y.near > 5) { Y.st = 'cuff'; Y.ct = 0; A.say(n, 'cop_stop', true); return true; }
				if (dP > 7) { n.run = dP > 14 ? 1 : 0; A.go(n, t.x, t.z, dP > 14 ? 4 : 1.7, dt); return true; }
				let x = bx, z = bz; const side = wrapA(Math.atan2(n.pos.x - t.x, n.pos.z - t.z) - p.yaw); if (Math.abs(side) < 2) { const a = p.yaw + (side < 0 ? -1 : 1) * Math.min(2.6, Math.abs(side) + .8); x = t.x + Math.sin(a) * 1.5; z = t.z + Math.cos(a) * 1.5; } // round him, not through him
				A.step(n, x, z, 1.5, dt, yaw); return true;
			}
			n.k = 0; n.aim = 0; if (n.gun) n.gun.visible = false; n.yaw += wrapA(p.yaw - n.yaw) * Math.min(1, dt * 8); const s = clamp(Y.ct / .5, 0, 1); n.lean = .35 * s; n.hands = [.07, 1.17 - .06 * s, .36, .07, 1.17 - .06 * s, .36]; return true; // the handcuffs
		}
		n.lean = 0; c.npcGun(n); if (away) { n.k = 0; n.aim = 0; if (n.gun) n.gun.visible = false; return true; } // as agreed
		n.aim = 1; const R = (Y ? 5 : 8.5) + (n.avSeed || 0) % 4, yaw = Math.atan2(t.x - n.pos.x, t.z - n.pos.z);
		if (dP > R + 9) { n.run = 1; n.aim = 0; A.go(n, t.x, t.z, 4.4, dt); return true; }
		o.ring ??= Math.atan2(n.pos.x - t.x, n.pos.z - t.z) + (rand() - .5) * 1.1; const x = t.x + Math.sin(o.ring) * R, z = t.z + Math.cos(o.ring) * R, d = Math.hypot(x - n.pos.x, z - n.pos.z);
		if (o.moving ? d > .5 : d > 1.8) { o.moving = true; if ((o.stuck = (o.stuck || 0) + dt) > 4) { o.stuck = 0; o.ring = Math.atan2(n.pos.x - t.x, n.pos.z - t.z); } A.step(n, x, z, 1.4, dt, yaw); } else { o.moving = false; o.stuck = 0; n.k = 0; A.face(n, t.x, t.z, dt); }
		if (rand() < dt * .05) A.say(n, 'cop_stop'); return true;
	}

	// ---------------------------------------------------------------- every frame, before the player moves
	let heldT = 0; const padHeld = dt => { heldT = c.mouse.pad && c.keys.has('x') ? heldT + dt : 0; return heldT > .7; }; // on a pad the button that takes cover, held down
	function input(dt) {
		for (const [id, q] of others) if (Math.abs(game.time - q.t) > .8) { c.undress(q.n); others.delete(id); }
		const p = P(); if (!p) return;
		if (Y) yielding(dt); else if (p.yield) p.yield = 0;
		if (H) {
			const n = H.n; H.t += dt; H.grip = Math.max(0, H.grip - dt);
			if (n.dead || n.down || n.fall > 0 || !npcs.includes(n) || p.fall > 0 || !c.free() || c.peace()) drop('lost');
			else {
				if (H.grip > 0 && pressed.has(' ')) { H.grip = 0; H.shaky = false; H.next = 13 + rand() * 14; c.tone(120, .1, 'triangle', .1); }
				else if (H.shaky && H.grip <= 0) { drop('broke'); return; }
				else if (!H.shaky && (H.next -= dt) <= 0) { H.shaky = true; H.grip = 2.6; c.ai().say(n, 'scream', true); c.tone(500, .08, 'square', .05); c.tone(620, .08, 'square', .05); }
				if (!H.offer && H.t > OFFER && game.wanted && officers(45).length) { H.offer = true; c.toast(`📢 협상가: 인질을 풀어 주면 ${TRUCE}초 동안 물러나겠습니다`); }
				else if (game.wanted && (talkT += dt) > 9 && officers(45).length && !(H.t > OFFER - 4 && !H.offer)) { talkT = -6 - rand() * 6; c.toast('📢 협상가: ' + TALK[(rand() * TALK.length) | 0]); }
				if (pressed.has('f')) { pressed.delete('f'); drop('free'); } else if (pressed.has('h') || c.mouse.pad && pressed.has('x')) { if (game.wanted) give(); pressed.delete('x'); }
				if (H || Y) for (const k of [' ', 'q', 'e', 'tab', 'b', 'h', 'g', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0']) pressed.delete(k); // one hand is busy
			}
		} else if (!Y) {
			if (pressed.has('f')) { const n = victim(); if (n) { pressed.delete('f'); take(n); } }
			else if (canGive() && (pressed.has('h') || padHeld(dt) && copNear(45))) { pressed.delete('h'); pressed.delete('x'); give(); }
		}
		if (truceT > 0 && (game.time > truceT || !game.wanted || shotLately())) { if (game.wanted) c.toast(game.time > truceT ? '약속한 시간이 끝났어요 · 경찰이 다시 쫓아와요' : '총을 쏴서 약속이 깨졌어요'); truceT = -1; }
		game.letGo = truceT > 0; game.truce = !!(Y ? Y.trust : H ? !shotLately() : game.letGo); // the police hold their fire
	}
	// on the knees: nothing else moves him. true: the player's body is done for this frame
	function still() { const p = P(); if (!Y) return false; p.vel.set(0, 0, 0); p.k = p.run = p.aim = p.raise = p.punch = p.punchL = 0; p.reload = 0; p.onGround = true; return true; }

	function prompt() {
		if (Y) return Y.st === 'wait' ? '항복 중 · 움직이면 다시 일어나요' : '체포되고 있어요';
		if (H) return H.grip > 0 ? '<kbd>SPACE</kbd> 꽉 잡기 · 인질이 뿌리치려고 해요!' : `<kbd>F</kbd> 놓아주기 · ${H.offer ? `경찰이 ${TRUCE}초 물러나기로 했어요` : '인질을 잡고 있어요'}`;
		return victim() ? '<kbd>F</kbd> 인질로 잡기' : '';
	}
	const hint = () => canGive() && !H && copNear(45) ? `<kbd>${c.mouse.pad ? 'X' : 'H'}</kbd> ${c.mouse.pad ? '꾹 눌러 ' : ''}항복하기` : '';

	// ---------------------------------------------------------------- others online: yl 1 on the knees, hg the hostage's looks
	const net = () => ({ yl: Y ? 1 : undefined, hg: H ? (H.n.avSeed || 0) % 9973 : undefined });
	function remote(r, m, dt) {
		if (Number.isInteger(m.hg) && m.hg >= 0 && !m.d && !m.c) {
			let q = others.get(r.id); if (q && q.seed !== m.hg) { c.undress(q.n); others.delete(r.id); q = null; }
			if (!q) { const n = c.newHuman(m.hg); n.avSeed = m.hg; n.captive = MARK; others.set(r.id, q = { n, seed: m.hg, t: 0 }); }
			q.t = game.time; const d = r.pos.distanceTo(c.camera.position); q.n.model.visible = d < 90 && !r.hid; if (q.n.model.visible) { c.wear(q.n, m.hg, d); body(q.n, r, 0, dt); q.n.pose(); } return { clasp: 1 };
		}
		return m.yl ? { yield: 1 } : null;
	}
	return { input, still, captive, standoff, prompt, hint, net, remote, give, oneHand: i => c.guns[i]?.base === 'pistol' && !c.guns[i].cash && !c.guns[i].season, get on() { return !!H; }, get busy() { return !!(H || Y); }, get grip() { return !!H && H.grip > 0; }, get canGive() { return !!H && game.wanted > 0 || canGive() && copNear(45); }, get state() { return { H, Y, truceT }; } };
}
