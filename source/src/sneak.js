// Going unseen, and taking people out without killing them.
//  - crouching (C, ⋯ > 웅크리기, pad B): slow and low. People see one from much less far (eyes.js), so do officers (squad.js) and the soldiers of
//    the base (raid.js). Whoever has a crouching stranger right in front of him becomes suspicious: ? and then ! over the head, and he watches.
//  - from behind, unnoticed: F, an arm round the neck, and he sleeps for OUT seconds (n.ko, n.down). A passer-by who finds him wakes him up.
//  - a whistle (Y): the nearest one or two in earshot come to the place it came from and look round.
//  - somebody who lies there (asleep, shot in the leg), or kneels (threatened, shot in the arm): F ties his hands. n.tied, n.captive, n.held, so
//    nobody else moves him, and no bullet meets him. F again lets him go; else he works himself free after HOLD seconds.
// Every deed goes through c.deed (eyes.js): no stars unless somebody saw it. A new pose: n.tied (motion.js, models.js), n.ko lies still.
import * as THREE from 'three';
const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export const REACH = 1.5, BACK = 1.2, GRAB = 1.5, TIE = 1.7, OUT = 90, LONG = 600, HOLD = 240, HEAR = 18; // metres, radians off his nose, seconds, seconds, seconds asleep (gang members of a job: longer), seconds tied, metres
export const SIGHT = .55; // how far one is seen while crouching, compared with standing

// c: { S, game, npcs, keys, pressed, mouse, touch, player(), ai(), armed(): a gun in the hand, busy(): a hostage or giving up, body(): on foot and able to, free(): and no window open, peace(), deed(v, n), toast, tone, whistle(),
//      say(key, tag): words over a head (names.js), snap(), attack(), bombs(): something to blow up by remote, talking(n): in a conversation with the player, keyName(k) }
export function createSneak(c) {
	const { S, game, npcs, pressed, keys } = c, P = () => c.player(), KO = { hold: true }, TIED = { tied: true };
	let low = false, k = 0, view = null, K = null, B = null, own = false, blowT = -9, shift = false, lookT = 0, seenBy = []; const outs = new Set(), tied = new Set(), beaten = new Set();
	const third = () => { if (S.view === 'first') { view = 'first'; S.view = 'third'; c.snap(); } }, back = () => { if (view && S.view === 'third') { S.view = view; c.snap(); } view = null; };
	const soldier = n => !!n.mob && /^(army|yard)$/.test(n.mob.g?.gid || ''), alive = n => !n.dead && npcs.includes(n);
	const flat = (n, p) => Math.hypot(n.pos.x - p.pos.x, n.pos.z - p.pos.z), ahead = (n, p) => Math.abs(wrapA(Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z) - (S.view === 'first' ? p.camYaw : p.yaw)));
	const facing = (n, p) => Math.abs(wrapA(Math.atan2(p.pos.x - n.pos.x, p.pos.z - n.pos.z) - n.yaw)); // 0: looks straight at him
	const grown = n => alive(n) && !n.down && !(n.fall > 0) && !n.bike && !n.fly && !n.bed && !n.held && !n.captive && !n.waitHelp && !n.pupil && !n.boss && !n.cop?.ems && !n.cop?.army && (!n.mob || soldier(n)) && n.model.visible;

	// ---------------------------------------------------------------- whom one can take
	function nearest(ok, r, off) { const p = P(); let b = null, bd = r; for (const n of npcs) { const d = flat(n, p); if (d < bd && Math.abs(n.pos.y - p.pos.y) < 1.3 && ok(n) && (ahead(n, p) < off || d < .7)) { bd = d; b = n; } } return b; }
	const unaware = n => facing(n, P()) > BACK && !(n.sus >= 1) && !(n.flee > 0) && !(n.squad?.sees) && !/hands|cower/.test(n.mind?.act || '') && !(soldier(n) && n.mob.g.meta.foe);
	const prey = () => !low || c.peace() ? null : nearest(n => grown(n) && unaware(n), REACH, 1.2);
	const kneels = n => n.mind?.act === 'hands' && n.yield > 0 && !n.captive && !n.held && !n.mob && !n.pupil && !n.boss;
	const bindable = () => c.peace() ? null : nearest(n => !n.dead && !n.tied && !n.mob && !n.bed && !n.medic && !n.cop?.ems && !n.cop?.army && (n.down && !(n.fall > 0) || kneels(n)), 1.7, 1.5);
	const bound = () => nearest(n => tied.has(n), 1.6, 1.4);

	function still_(n) { const A = c.ai(); if (n.squad) A.squad.drop(n); A.relax(n); const m = A.mind(n); m.react = m.dodge = m.rush = null; m.act = 'walk'; m.with = m.host = m.help = null; if (n.gun) n.gun.visible = false; n.hostile = n.flee = 0; n.gest = null; n.curse = 0; n.sw = null; n.punch = n.punchL = 0; if (!n.cop) n.armed = false; return m; }

	// ---------------------------------------------------------------- asleep
	function take(n) {
		still_(n); n.captive = n.held = KO; const p = P(); K = { n, t: 0, told: false }; p.yaw = n.yaw; p.clasp = 2; third(); c.attack(); c.tone(120, .1, 'triangle', .06);
	}
	function sleep(n) { // the weight goes, he slides to the ground
		n.captive = n.held = n.hands = null; n.lean = n.crouch = 0; n.k = n.run = 0; const T = n.gang || n.robber || n.coopGang || n.thief ? LONG : OUT; n.ko = game.time + T; n.fallDir = 1; n.aid = 0;
		if (n.mob) n.fall = T * 1.6; else n.down = true; // the soldiers' own loop counts faster (mobs.js)
		outs.add(n); c.tone(90, .16, 'sine', .08);
	}
	function wake(n, helped) {
		outs.delete(n); n.ko = 0; if (n.mob) { n.fall = 0; return; } n.down = false; if (n.dead || n.cop) return; const A = c.ai(); if (n.pos.x < 4900) A.rejoin(n);
		A.grab(n, dizzy, 6); A.mind(n).dizzy = helped ? 2.6 : 3.6; n.flee = 0;
	}
	function dizzy(n, m, dt, A) { // back on his feet, not quite there yet
		n.k = 0; n.lean = Math.sin(game.time * 2.3) * .12; n.phone = 0; if ((m.dizzy -= dt) > 0) return true; n.lean = 0; const p = P();
		if (flat(n, p) < 12 && !p.dead && facing(n, p) < 1.7) { m.tx = p.pos.x; m.tz = p.pos.z; n.flee = 9; m.ran = true; A.say(n, 'scream', true); } return false;
	}

	// ---------------------------------------------------------------- tied
	function bind(n) {
		still_(n); beaten.delete(n); outs.delete(n); n.ko = 0; n.down = false; n.fall = 0; n.captive = n.held = TIED; n.tied = 1; n.tiedAt = game.time; tied.add(n); B = { n, t: 0, ring: false }; third(); c.attack(); c.deed(.5, n); c.tone(420, .05, 'square', .03);
	}
	function loose(n, how) { // 'free': by the player, 'self': worked himself free, 'gone': nobody is looking any more
		tied.delete(n); n.cuff?.removeFromParent(); if (!n.tied) return; n.tied = 0; n.captive = n.held = null; n.lean = 0; if (n.dead || !npcs.includes(n)) return; const A = c.ai(), p = P(), m = A.mind(n);
		if (n.pos.x < 4900) A.rejoin(n); if (how === 'gone') return; m.act = 'walk'; m.tx = p.pos.x; m.tz = p.pos.z; n.flee = how === 'free' ? 5 : 10; m.ran = how === 'self'; if (how === 'free') c.toast('묶은 사람을 풀어 줬어요');
	}
	let strap = null; function ring(n) { // a cable tie round both wrists, with its lock and the loose end
		const hand = n.model.userData.handR; if (!hand) return; if (!strap) { const m = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: .45 }), a = new THREE.TorusGeometry(.043, .0055, 6, 22).rotateX(Math.PI / 2).scale(1.5, 1, 1), b = new THREE.BoxGeometry(.016, .014, .012), t = new THREE.BoxGeometry(.006, .002, .07); strap = [m, a, b, t]; }
		if (!n.cuff) { const [m, a, b, t] = strap, g = n.cuff = new THREE.Group(), l = new THREE.Mesh(b, m), e = new THREE.Mesh(t, m); l.position.set(0, 0, .046); e.position.set(.004, .004, .082); e.rotation.x = -.5; g.add(new THREE.Mesh(a, m), l, e); g.traverse(q => { q.castShadow = false; q.userData.noTrace = true; }); }
		n.cuff.position.set(.03, .035, 0); if (n.cuff.parent !== hand) hand.add(n.cuff);
	}
	// shot in the arm: down, and up onto the knees only, if the one with the gun is still there
	function beat(n) { if (!n.cop && !n.mob && !n.boss && !n.pupil) beaten.add(n); }
	function givesUp(n) {
		const p = P(); beaten.delete(n); if (!alive(n) || n.down || n.captive || p.dead || flat(n, p) > 30) return; const A = c.ai(), m = still_(n); m.tx = p.pos.x; m.tz = p.pos.z; A.setAct(n, 'hands', 14); n.yield = 1; m.told = true; m.up = 3; n.flee = 0; A.say(n, 'surrender', true);
	}

	// ---------------------------------------------------------------- instead of a life of their own (ai.js live, mobs.js tick)
	KO.move = TIED.move = (n, dt) => {
		const p = P(); n.k = n.run = n.aim = 0;
		if (n.captive === TIED) {
			if (!tied.has(n)) { n.captive = n.held = null; n.tied = 0; return; } n.held = TIED; const t = game.time - n.tiedAt, w = Math.max(0, Math.sin(game.time * .7 + (n.avSeed || 0))) ** 6; n.lean = .1 + Math.sin(game.time * 9) * .05 * w; // pulls at it now and then
			if (B?.n === n) { const a = Math.atan2(n.pos.x - p.pos.x, n.pos.z - p.pos.z); n.yaw += wrapA(a - n.yaw) * Math.min(1, dt * 7); }
			else { const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z, d = Math.hypot(dx, dz); if (d < .5 && d > .01 && !p.car && Math.abs(p.pos.y - n.pos.y) < 1.2) { p.pos.x += dx / d * (.5 - d); p.pos.z += dz / d * (.5 - d); } if (t > HOLD) loose(n, 'self'); }
			return;
		}
		if (!K || K.n !== n) { n.captive = n.held = null; n.hands = null; return; }
		const s = Math.sin(p.yaw), q = Math.cos(p.yaw), f = Math.min(1, dt * 16), t = K.t, fight = clamp(1.15 - t, 0, 1); // against the chest, like a hostage (stickup.js)
		n.pos.x += (p.pos.x + s * .28 + q * .02 - n.pos.x) * f; n.pos.z += (p.pos.z + q * .28 - s * .02 - n.pos.z) * f; n.pos.y = p.pos.y; n.yaw = p.yaw + Math.sin(game.time * 17) * .15 * fight;
		n.lean = fight > 0 ? .04 + Math.sin(game.time * 11) * .09 * fight : .16; n.crouch = clamp((t - .95) / .5, 0, 1) * .55; n.hands = t < 1.1 ? [.06, 1.4, .17, .1, 1.37, .16] : null;
	};

	// ---------------------------------------------------------------- the whistle
	const calm = n => c.ai().calm(n, true) && !n.cop && !n.thief && !n.pupil && !n.squad && !c.talking(n);
	function whistle() {
		if (game.time - blowT < 2.2) return; blowT = game.time; c.whistle(); const p = P(), at = { x: p.pos.x, z: p.pos.z }, L = [];
		for (const n of npcs) { const d = flat(n, p); if (d > HEAR || Math.abs(n.pos.y - p.pos.y) > 4) continue; if (n.cop && !n.cop.ems && n.squad?.st === 'search' && !n.down) { n.squad.spot = [at.x, at.z]; n.squad.spotT = 6; n.askT = game.time; } else if (soldier(n) ? grown(n) && !n.mob.g.meta.foe : grown(n) && calm(n) && !/talk|hands|cower|aid/.test(n.mind?.act || '')) L.push([d, n]); }
		L.sort((a, b) => a[0] - b[0]); for (const [, n] of L.slice(0, 2)) {
			n.askT = game.time; const q = { ...at, t: 0, look: 0, a: n.yaw, away: 1.2 + rand() * .4 }; if (n.mob) { n.mob.lure = (n, dt) => { const on = lured(n, q, dt, c.ai(), true); if (!on) n.mob.lure = null; return on; }; continue; }
			c.ai().grab(n, (n, m, dt, A) => lured(n, q, dt, A), 20);
		}
		if (!L.length && !c.touch()) c.toast('휘파람을 들은 사람이 없어요');
	}
	function lured(n, q, dt, A, own_) { // stops, turns to the sound, goes there, looks left and right, goes on
		q.t += dt; n.run = 0; if (q.t < .7) { n.k = 0; A.face(n, q.x, q.z, dt); return true; } const d = Math.hypot(q.x - n.pos.x, q.z - n.pos.z);
		if (!q.look && d > q.away && q.t < 14) { if (own_) A.step(n, q.x, q.z, 1.5, dt); else A.go(n, q.x, q.z, 1.5, dt); return true; } if (!q.look) { q.look = .001; q.a = n.yaw; }
		q.look += dt; n.k = 0; const to = q.a + Math.sin(q.look * 1.25) * 1.15; n.yaw += wrapA(to - n.yaw) * Math.min(1, dt * 4); return q.look < 5;
	}

	// ---------------------------------------------------------------- somebody creeping about right in front of one's nose
	function noticed(dt) {
		const p = P(), A = c.ai(); if ((lookT -= dt) > 0) return; const step = .2 - lookT; lookT = .2; seenBy.length = 0;
		for (const n of npcs) {
			if (!n.sus && (!low || Math.abs(n.pos.x - p.pos.x) > 9)) continue; const d = flat(n, p), on = low && d < 9 && grown(n) && !(n.flee > 0) && !(n.hostile > 0) && !n.cop && facing(n, p) < .95 && Math.abs(n.pos.y - p.pos.y) < 2.4 && A.sees(n.pos.x, n.pos.y + 1.5, n.pos.z, p.pos.x, p.pos.y + .9, p.pos.z), was = n.sus || 0;
			n.sus = clamp(was + (on ? step * (1.5 - d / 9) : -step * .16), 0, 1.2); if (n.sus >= 1 && was < 1 && !n.mob && A.calm(n)) { const m = A.mind(n); m.tx = p.pos.x; m.tz = p.pos.z; m.film = false; if (!c.talking(n)) { A.relax(n); m.rush = null; A.setAct(n, 'watch', 4 + rand() * 3); } }
			if (n.sus < .01) n.sus = 0; else if (on || n.sus >= 1) seenBy.push([d, n]);
		}
		seenBy.sort((a, b) => a[0] - b[0]);
	}
	function signs() {
		let i = 0; const put = (n, text, color) => c.say('snk' + i++, { text, color, cls: 'sus', ax: -50, x: n.pos.x, y: n.pos.y + 2.05 * (n.tall || 1), z: n.pos.z, range: 30 });
		if (low) for (const [, n] of seenBy) { if (i > 1) break; if (n.sus > .12 && !n.captive && !n.down && !n.dead) put(n, n.sus >= 1 ? '!' : '?', n.sus >= 1 ? '#ff6a4a' : '#ffd24a'); }
		for (const n of npcs) if (i < 4 && game.time - (n.askT ?? -9) < 1.6 && !n.captive && !n.down && !n.dead && !seenBy.some(q => q[1] === n)) put(n, '?', '#ffffff');
	}

	// ---------------------------------------------------------------- every frame, before the player moves
	function stand() { if (low) { low = false; } }
	function input(dt) {
		const p = P(); if (!p) return; const can = c.body(); if (!can) { if (K) { const n = K.n; K = null; p.clasp = 0; if (n.captive === KO) { n.captive = n.held = n.hands = null; n.lean = n.crouch = 0; if (alive(n)) { n.flee = 8; } } back(); } if (B) { B = null; back(); } low = false; }
		const run = keys.has('shift'), ran = run && !shift; shift = run;
		if (can && c.free() && !K && !B) {
			if (pressed.has('c') || c.mouse.pad && pressed.has('x') && !c.busy() && !c.wall()) { pressed.delete('c'); pressed.delete('x'); low = !low; if (low && !((S.lowHint = (S.lowHint || 0) + 1) > 3)) c.toast(c.touch() && !c.mouse.pad ? '🤫 뒤에서 다가가면 기절시킬 수 있어요 · 휘파람으로 꾀어 보세요' : c.mouse.pad ? '🤫 뒤에서 다가가면 기절시킬 수 있어요 · ▼ 휘파람' : `🤫 뒤에서 다가가면 기절시킬 수 있어요 · ${c.keyName('y')} 휘파람`); }
			else if (low && (ran || pressed.has(' ') && !c.rolls())) { stand(); pressed.delete(' '); }
			if (pressed.has('y') || c.mouse.pad && low && !c.bombs() && pressed.has('g')) { pressed.delete('y'); whistle(); }
			if (pressed.has('r') && c.armed() && !c.busy()) { const n = bindable(); if (n && kneels(n)) { pressed.delete('r'); bind(n); } } // F takes him hostage (stickup.js)
		}
		if (K) {
			K.t += dt; const n = K.n; if (!alive(n)) { K = null; p.clasp = 0; back(); }
			else { if (K.t < .22) { const s = Math.sin(p.yaw), q = Math.cos(p.yaw), f = Math.min(1, dt * 14); p.pos.x += (n.pos.x - s * .28 - p.pos.x) * f; p.pos.z += (n.pos.z - q * .28 - p.pos.z) * f; } if (!K.told && K.t > .4) { K.told = true; c.deed(1, n); } if (K.t >= GRAB) { K = null; p.clasp = 0; sleep(n); back(); } }
		}
		if (B) {
			B.t += dt; const n = B.n; if (!tied.has(n) || n.dead) { B = null; back(); } else { const dx = p.pos.x - n.pos.x, dz = p.pos.z - n.pos.z, d = Math.hypot(dx, dz) || 1, e = (d - .66) * Math.min(1, dt * 7); p.pos.x -= dx / d * e; p.pos.z -= dz / d * e; p.yaw += wrapA(Math.atan2(-dx, -dz) - p.yaw) * Math.min(1, dt * 10); if (!B.ring && B.t > 1.1) { B.ring = true; ring(n); c.tone(1500, .03, 'square', .035); c.tone(1100, .05, 'square', .03); } if (B.t >= TIE) { B = null; back(); if (!S.tieHint) { S.tieHint = 1; c.toast('손을 묶었어요 · 가까이 가서 다시 누르면 풀어 줘요'); } } }
		}
		if (K || B) for (const q of [' ', 'q', 'e', 'tab', 'b', 'h', 'g', 'c', 'f', 'r', 'v']) pressed.delete(q);
		k += ((low ? 1 : 0) - k) * (1 - Math.exp(-9 * dt)); if (k < .003 && !low) k = 0; game.low = low;
	}
	// the player's body: true while his hands are full and he does not walk
	function still() {
		const p = P(); if (low && !K || B) { p.crouch = 1; own = true; } else if (own) { p.crouch = 0; own = false; } if (!K && !B) return false;
		p.vel.set(0, 0, 0); p.k = p.run = p.aim = p.raise = p.punch = p.punchL = 0; p.reload = 0; p.onGround = true; return true;
	}
	const hands = () => B ? { hands: [.06 + Math.sin(B.t * 8) * .025, .62, .44, .06 - Math.sin(B.t * 8) * .025, .6, .44] } : undefined;

	function update(dt) { // once the people have moved
		const p = P(); noticed(dt); signs();
		for (const n of outs) { if (!alive(n)) { outs.delete(n); n.ko = 0; } else if (n.mob ? !(n.fall > 0) : !n.down) wake(n, true); else if (game.time > n.ko) wake(n); }
		for (const n of tied) { if (!alive(n) || !n.tied || n.captive !== TIED) loose(n, 'gone'); else if (flat(n, p) > 120) loose(n, 'gone'); }
		for (const n of beaten) if (!alive(n) || n.down || n.captive) beaten.delete(n); else if (!(n.fall > 0)) givesUp(n);
	}

	// ---------------------------------------------------------------- the hints (main.js interactions)
	function prompt() {
		if (K) return '조용히 재우는 중'; if (B) return '손을 묶는 중'; if (!c.body() || c.busy()) return ''; const f = pressed.has('f');
		let n = prey(); if (n) { if (f) { pressed.delete('f'); take(n); return ''; } return '<kbd>F</kbd> 기절시키기'; }
		n = bindable(); if (n) { if (f) { pressed.delete('f'); bind(n); return ''; } return '<kbd>F</kbd> 묶기'; }
		n = bound(); if (n) { if (f) { pressed.delete('f'); loose(n, 'free'); return ''; } return '<kbd>F</kbd> 풀어주기'; } return '';
	}
	const also = () => { if (c.busy() || !c.armed()) return ''; const n = bindable(); return n && kneels(n) ? ' · <kbd>R</kbd> 묶기' : ''; };
	return { input, still, hands, update, prompt, also, beat, whistle, net: () => ({ sn: low || B ? 1 : undefined }), remote: m => m.sn && !m.d && !m.c && !m.fl ? { crouch: 1 } : null, get low() { return low; }, get k() { return k; }, get busy() { return !!(K || B); }, get state() { return { K, B, outs, tied, beaten, seenBy }; }, set low(v) { low = v; } };
}
