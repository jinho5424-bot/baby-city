// Gestures on foot: throwing real money about, the middle finger, waving, dancing … B (or the 모션 button, or the phone) opens the
// list, a number picks one. The poses are in motion.js (GESTURES), the fingers in assets.js. Notes thrown away are gone for good:
// they fly as in cashrain.js, and the people who come for them are in cashmob.js. People who are shown the finger swear back (ai.js).
import * as THREE from 'three';
import { createCash } from './cashrain.js';
import { createCashMob } from './cashmob.js';
const V3 = THREE.Vector3, LIST = [['money', '💸', '돈 뿌리기'], ['fuck', '🖕', '뻐큐'], ['wave', '👋', '손 흔들기'], ['clap', '👏', '박수'], ['thumb', '👍', '엄지 척'], ['cheer', '🙌', '만세'], ['dance', '🕺', '춤'], ['bow', '🙇', '인사']];
const IDS = LIST.map(l => l[0]), SUMS = [1000, 10000, 100000, 1000000]; // dollars at a time, in 100-dollar notes: 10, 100, 1,000 and 10,000 of them, every single one
// how each sum is thrown: straps go up and burst in the air, the rest leaves the hand. r, R: how near and how far it comes down; up; wide; high: where the straps burst; life: seconds a note stays
const THROW = [
	{ straps: 0, foil: 4, r: 1.5, R: 7, up: 2, wide: .55, life: 26 },
	{ straps: 0, foil: 24, r: 1.5, R: 11, up: 3.2, wide: .75, life: 30 },
	{ straps: 5, foil: 120, r: 1.5, R: 15, up: 4.6, wide: 1, high: 5, ring: 4.5, life: 36 },
	{ straps: 64, foil: 500, r: 1, R: 22, up: 6.5, wide: 1.5, high: 9, ring: 6, life: 44 },
];

// c: { S, $, game, scene, MO, save, toast, fmt, isMobile, player(), ai(), keymap, pressed, mouse, groundY, level(y), raySolids, phonePage, phoneBtn, closePhone, touch(), snap(), peace(), online(), clap(), free(), low(p): is there a ceiling, foot(): where the player, or his car, stands, noise(vol, type, f, q, sec), roar(vol, len), camera, npcs, placeNPC }
export function createGestures(c) {
	const { S, $, game, MO, pressed } = c, rand = Math.random;
	const sum = () => Math.min(SUMS.length - 1, Math.max(0, S.gestSum | 0)), later = [], givers = new Map();
	let open = false, count = 0, view = null, drawn = '', clapT = 0;
	const now = () => MO.gestNow(c.player()?.gest, game.time);

	// ---------------------------------------------------------------- the notes: a made-up banknote, all of them in one draw call
	const cash = createCash(c), mob = createCashMob(c, cash); let wads = null, popT = 0, wide = 0;

	// ---------------------------------------------------------------- the money gun (models.js: moneygun): streams of notes while the trigger is held
	const GUN = [{ rate: 40, R: 24, wide: .1 }, { rate: 250, R: 30, wide: .14 }, { rate: 1500, R: 38, wide: .19 }, { rate: 6000, R: 45, wide: .26 }], jets = new Map(); // notes a second
	let broke = 0;
	function jetOf(who, o, mine) { let J = jets.get(who); if (!J) jets.set(who, J = { o, mine, until: 0, acc: 0, spent: 0, call: .15, calls: 0, saved: 0, came: 0, at: new V3(), yaw: 0, pitch: 0, level: 0 }); return J; }
	function shoot(at, d) { // every few hundredths of a second while the trigger is held; false: out of money
		if (S.cash < 100) { if (game.time > broke) { broke = game.time + 1.5; c.toast('💸 돈이 다 떨어졌어요'); c.noise(.05, 'bandpass', 700, 2, .05); } return false; }
		const J = jetOf('me', c.player(), true); J.until = game.time + .11; J.at.copy(at); J.yaw = Math.atan2(d.x, d.z); J.pitch = Math.asin(Math.max(-1, Math.min(1, d.y))); J.level = sum(); return true;
	}
	function jet(dt) {
		for (const [who, J] of jets) {
			const G = GUN[J.level], on = game.time < J.until; if (!on) { if (game.time > J.until + .5) { if (J.mine && J.spent) { c.save(); c.toast(`🍼 ${c.fmt(J.spent)} 발사 · 지폐 ${(J.spent / 100).toLocaleString('en-US')}장${J.came > 3 ? ` · 시민 ${J.came}명이 달려와요!` : ''}`); } jets.delete(who); } continue; }
			const foot = J.mine ? c.foot() : J.o.pos, low = J.mine && !!game.inside || c.low(foot);
			if (!J.place || J.low !== low || J.place.at.distanceToSquared(J.at) > 1) { J.low = low; J.place = cash.place(J.at.clone(), foot.y, low, J.place); }
			J.acc += G.rate * Math.min(dt, .1); let n = Math.floor(J.acc); J.acc -= n; if (J.mine) { n = Math.min(n, Math.floor(S.cash / 100)); S.cash -= n * 100; J.spent += n * 100; if (game.time - J.saved > 3) { J.saved = game.time; c.save(); } }
			if (n) cash.jet(J.place, J.at, J.yaw, J.pitch, n, low ? Math.min(14, G.R) : G.R, G.wide, 24 + J.level * 5, dt);
			if ((J.hum = (J.hum || 0) - dt) <= 0) { const q = J.at.distanceTo(c.camera.position); J.hum = .07; if (q < 50) { const v = (.045 + J.level * .02) / (1 + q * .06); c.noise(v, 'highpass', 3000 + rand() * 1800, .7, .12); c.noise(v * 1.2, 'bandpass', 420 + J.level * 90 + rand() * 60, 5, .1); } } // paper, and the little motor
			if (!low && (J.call -= dt) <= 0) { J.call = 1.4; const l = Math.min(G.R * .5, J.place.reach(J.yaw)); J.came = Math.max(J.came, mob.call(foot, J.level, new V3(J.at.x + Math.sin(J.yaw) * l, foot.y, J.at.z + Math.cos(J.yaw) * l), !J.calls++)); }
		}
	}
	const power = () => { S.gestSum = (sum() + 1) % SUMS.length; c.save(); c.toast(`🍼 머니건 세기 · ${powerText()}`); }, powerText = () => `1초에 ${c.fmt(GUN[sum()].rate * 100)}`;

	// ---------------------------------------------------------------- somebody throws: { left: notes still in the hand, straps: still to go up, gap: seconds between two strokes }
	const STROKE = .24, STROKES = 11; // the right hand strokes off the wad this often (motion.js)
	function giver(who, o, level, mine) {
		const T = THROW[level], n = SUMS[level] / 100, low = mine && !!game.inside || c.low(o.pos);
		givers.set(who, { o, level, T: low ? { ...T, straps: 0, foil: Math.min(60, T.foil), R: Math.min(T.R, 6), up: 1.6, wide: 1.6 } : T, low, n, left: n - (low ? 0 : T.straps * 100), hand: n - (low ? 0 : T.straps * 100), straps: low ? 0 : T.straps, t: .5, st: .55, mine, calls: 0, k: 0 });
	}
	const pop = at => { const d = at.distanceTo(c.camera.position); if (popT > 0 || d > 60) return; popT = .07; const v = .16 / (1 + d * .08); c.noise(v, 'bandpass', 900 + rand() * 900, .9, .09); c.noise(v * .8, 'highpass', 5200, .6, .5); };
	function rain(dt) {
		let w = 0, big = 0; popT -= dt;
		for (const [who, G] of givers) {
			const g = MO.gestNow(G.o.gest, game.time), on = g?.id === 'money', h = on && MO.gestHands(G.o.model), p = G.o.pos, T = G.T, at = h ? new V3(h[3], h[4] + .05, h[5]) : p.clone().add(new V3(0, 1.3, 0)); G.place ||= cash.place(p.clone(), p.y, G.low);
			if (G.mine && on) big = G.level;
			if (h && w < 4 && G.left + G.straps > 0) { if (!wads) { const box = new THREE.BoxGeometry(.17, .022, .074); wads = [0, 1, 2, 3].map(() => { const q = new THREE.Mesh(box, cash.stack); q.visible = false; q.userData.skip = true; c.scene.add(q); return q; }); } const m = wads[w++], k = (G.left / G.hand + (G.straps ? .4 : 0)) * [.5, 1, 1.8, 3.4][G.level]; m.visible = true; m.scale.y = Math.max(.12, k); m.position.set(h[0], h[1] + .03 + .011 * m.scale.y, h[2]); m.rotation.set(0, G.o.model.rotation.y + 1.2, 0); m.translateX(-.05); }
			G.t -= dt; while (G.left > 0 && (G.t <= 0 || !on)) { // interrupted: the rest goes up at once
				G.t += STROKE; const n = on ? Math.min(G.left, Math.max(1, Math.ceil(G.hand / STROKES))) : G.left; G.left -= n; cash.fan(G.place, at, G.o.yaw, n, { ...T, over: STROKE }, T.life); if (T.foil) cash.foil(G.place, at, Math.ceil(T.foil / STROKES), Math.min(5, T.R * .4), T.up); c.noise(.05 + G.level * .02, 'highpass', 3600 + rand() * 1500, .7, .16);
			}
			if (G.straps > 0 && ((G.st -= dt) <= 0 || !on)) { const n = on ? Math.min(G.straps, Math.max(1, Math.round(T.straps / 26))) : G.straps; G.st = 2.6 / Math.max(1, T.straps / Math.max(1, Math.round(T.straps / 26))); for (let i = 0; i < n; i++) { const a = G.o.yaw + (rand() + rand() - 1) * T.wide * 1.1; cash.strap(G.place, at, a, 2 + Math.pow(rand(), .8) * (T.R - T.ring * .6), T.ring * (.7 + rand() * .5), T.high, T.life, pop); } G.straps -= n; }
			if (!G.low && (G.call = (G.call ?? .35) - dt) <= 0 && G.calls < 4) { // seen by everybody in the street, in each player's own game
				G.calls++; G.call = 1.3; const a = G.o.yaw, d = (T.r + T.R) * .42, l = Math.min(d, G.place.reach(a)); const n = mob.call(p, G.level, new V3(p.x + Math.sin(a) * l, p.y, p.z + Math.cos(a) * l), G.calls === 1); if (G.mine) G.came = Math.max(G.came || 0, n);
				if (G.calls === 4 && G.mine && G.came > 3) c.toast(`🏃 시민 ${G.came}명이 돈을 주우러 달려와요!`);
			}
			if (G.left <= 0 && G.straps <= 0 && (G.low || G.calls >= 4)) givers.delete(who);
		}
		for (; wads && w < 4; w++) wads[w].visible = false;
		wide += ((big > 1 && !game.inside ? big * 1.1 : 0) - wide) * (1 - Math.exp(-dt * (big ? 2.5 : 1.2))); if (wide < .01) wide = 0; // the camera steps back to take it all in
		jet(dt); mob.update(dt); cash.update(dt); const q = c.player(); if (q) c.level(q.pos.y);
	}

	// ---------------------------------------------------------------- what the player does
	function insult() {
		const p = c.player(), A = c.ai(); if (!A || game.inside) return; const L = [];
		A.near(p.pos.x, p.pos.z, 13, (n, dx, dz) => { if (!A.calm(n) && !n.cop && !n.mob || n.dead || !n.model.visible || n.down || n.fall > 0 || Math.abs(n.pos.y - p.pos.y) > 2) return; const d = Math.hypot(dx, dz), a = Math.abs(A.wrapA(Math.atan2(dx, dz) - p.yaw)); if (a < 1.2 || d < 3) L.push([d + a * 3, n]); });
		L.sort((a, b) => a[0] - b[0]); L.slice(0, 3).forEach(([, n], i) => later.push({ t: game.time + .5 + i * .8 + rand() * .3, f: () => { if (!n.dead && n.pos.distanceTo(p.pos) < 25 && A.sees(n.pos.x, n.pos.y + 1.4, n.pos.z, p.pos.x, p.pos.y + 1.4, p.pos.z)) A.insulted(n, !c.peace() && rand() < .7); } }));
	}
	function start(id) {
		const p = c.player(); if (!IDS.includes(id)) return false; if (!c.free()) { c.toast('지금은 모션을 쓸 수 없어요'); return false; }
		if (id === 'money') {
			if (now()?.id === 'money') return false; const n = SUMS[sum()]; if (S.cash < n) { c.toast(`돈이 모자라요 · 한 번에 ${c.fmt(n)}`); return false; }
			S.cash -= n; c.save(); c.toast(`💸 ${c.fmt(n)} · 100달러 지폐 ${(n / 100).toLocaleString('en-US')}장!`); giver('me', p, sum(), true);
		}
		p.gest = { id, at: game.time }; count = count % 90 + 1; p.aim = p.raise = 0; if (S.view === 'first') { view = 'first'; S.view = 'third'; c.snap(); } // seen from outside, or there would be nothing to see
		if (id === 'fuck') insult(); return true;
	}
	function stop() { const p = c.player(); if (p) p.gest = null; if (view) { if (S.view === 'third') { S.view = view; c.snap(); } view = null; } }

	// ---------------------------------------------------------------- the list
	const box = $('gestMenu'), more = () => { S.gestSum = (sum() + 1) % SUMS.length; c.save(); };
	function show(on) { open = on; paint(); }
	function paint() {
		const sig = open ? `${sum()}${c.touch()}${c.keymap.name('b', 'foot')}` : ''; if (sig === drawn) return; drawn = sig; box.hidden = !open; if (!open) return;
		box.replaceChildren(...LIST.map(([id, icon, name], i) => button(icon, name, c.touch() ? '' : i + 1, () => { show(false); start(id); })), button('💰', `한 번에 ${c.fmt(SUMS[sum()])}`, c.touch() ? '' : 9, () => { more(); paint(); }));
	}
	function button(icon, name, key, f) { const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'); i.textContent = icon; s.textContent = name; b.append(i, s); if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); } b.onclick = e => { e.stopPropagation(); f(); }; for (const t of ['touchstart', 'mousedown', 'pointerdown']) b.addEventListener(t, e => e.stopPropagation(), { passive: true }); return b; }
	function app() {
		const sc = c.phonePage('모션', '걸어 다닐 때 쓰는 동작이에요. 뿌린 돈은 돌아오지 않아요.');
		for (const [id, icon, name] of LIST) c.phoneBtn(sc, `${icon} ${name}`, id === 'money' ? `한 번에 ${c.fmt(SUMS[sum()])} · 시민들이 주워 가요` : '', null, true, () => { c.closePhone(); start(id); });
		c.phoneBtn(sc, '💰 한 번에 뿌릴 돈', `${c.fmt(SUMS[sum()])} · 머니건은 ${powerText()}`, null, true, () => { more(); app(); });
	}

	// every frame, before the player moves: keys, and whatever ends a gesture early
	function input(dt) {
		const p = c.player(); if (!p) return; const free = c.free(), g = now();
		if (open && !free) show(false);
		if (free && pressed.has('b')) { pressed.delete('b'); show(!open); }
		if (open) { paint(); for (let i = 1; i <= 9; i++) if (pressed.has(String(i))) { pressed.delete(String(i)); if (i === 9) more(); else { show(false); start(IDS[i - 1]); } } if (pressed.has('x')) { pressed.delete('x'); show(false); } }
		if (p.gest && (!g || !free || c.mouse.clicked || c.mouse.right || pressed.has(' ') || pressed.has('x') || p.punch > 0) && game.time > p.gest.at) stop();
		else if (g) {
			if (view && pressed.has('v')) view = null;
			if (p.k < .2 && g.id !== 'dance') p.yaw += Math.atan2(Math.sin(p.camYaw - p.yaw), Math.cos(p.camYaw - p.yaw)) * Math.min(1, dt * 9);
			if (g.id === 'clap' && (clapT -= dt) <= 0) { clapT = Math.PI / 9; c.clap(); }
		}
		for (let i = later.length - 1; i >= 0; i--) if (game.time >= later[i].t) later.splice(i, 1)[0].f();
		rain(dt);
	}

	// ---------------------------------------------------------------- other players: [which, a number that changes with each, sum]
	const net = () => { const g = now(), J = jets.get('me'); return J && game.time < J.until + .15 ? [20, 0, J.level, Math.round(J.pitch * 100) / 100] : g ? [IDS.indexOf(g.id), count, sum()] : undefined; };
	function remote(r, m) {
		const q = m.ge; if (Array.isArray(q) && q[0] === 20) { const J = jetOf(r.id, r, false), g = r.guns?.moneygun?.userData.muzzle; J.until = game.time + .3; J.level = Math.min(3, Math.max(0, q[2] | 0)); J.yaw = r.yaw; J.pitch = Math.max(-1.5, Math.min(1.5, +q[3] || 0)); if (g && r.model.visible) { g.updateWorldMatrix(true, false); J.at.setFromMatrixPosition(g.matrixWorld); } if (!g || J.at.distanceToSquared(r.pos) > 9) J.at.set(r.pos.x + Math.sin(r.yaw) * .6, r.pos.y + 1.35, r.pos.z + Math.cos(r.yaw) * .6); }
		if (Array.isArray(q) && IDS[q[0]]) { if (r.gestN !== q[1]) { r.gestN = q[1]; r.gest = { id: IDS[q[0]], at: game.time }; if (IDS[q[0]] === 'money') giver(r.id, r, Math.min(3, Math.max(0, q[2] | 0)), false); } } else { r.gestN = 0; if (r.gest) r.gest = null; }
		return MO.gestNow(r.gest, game.time);
	}
	return { input, app, start, stop, toss: (who, o, level) => giver(who, o, level, false), shoot, power, powerText, net, remote, get busy() { return !!now(); }, get wide() { return wide; }, get cash() { return cash; }, get mob() { return mob; }, get open() { return open; } };
}
