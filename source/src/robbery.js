// Small shops can be robbed: every convenience store, café, eatery, clothes shop and corner shop on a street has a safe on its side wall, and
// above it a locked box with the recorder of the shop's camera. One place, one button, in this order:
//   1. lock of the box: a needle goes round, F in the green field is a hit
//   2. the recorder: off, and what the camera saw is gone
//   3. the safe: the dial turns under a mark, F where it glows; each number turns it the other way
//   4. the money comes by itself to whoever stands before the open safe
// Impatient people start with the safe (R), or put a bomb beside it: open at once, but a part of the money burns and the alarm rings.
// Who tells the police: the camera (as long as the recorder runs, CAM seconds after it saw the first move) and whoever is behind the counter.
// At night he sleeps on the counter, until somebody runs about, shoots or slips too often. A gun pointed at him keeps him from calling for a while.
// buildings.js calls build(), clerk() and interact(), living.js update(), main.js hold(), ray(), broke(), blast(), hud() and lose().
// S.robbed, by the place of the shop's door: { t: when the safe was opened (real time), c: bricks of money left }. Everything is local to one
// player's game, like the vaults of the banks (vault.js). Prices and times are here at the top.
import * as THREE from 'three';
import { kit, mat, slab, box, cyl } from './roomkit.js';
import { CASH, REFILL, brick } from './vault.js';

const V3 = THREE.Vector3, PI = Math.PI, TAU = PI * 2, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// bricks of notes in the safe (a brick is 2,500 dollars), hits at the lock, numbers of the safe
const KIND = { retail: [16, 22, 2, 3], food: [14, 20, 2, 3], cafe: [14, 20, 2, 3], shop: [18, 26, 3, 3], clothes: [24, 32, 3, 4] };
const NOT = new Set(['PX', '병영식당', '백화점', '마트', 'MARKET']); // soldiers, or too big for one little safe
const CAM = 28, CLERK = 9, NOTICE = 1.4, FEAR = 22, SLIPS = 3, STARS = 2, BOOM = 3, BURN = [.35, .3], TAKE = .09; // seconds; stars; the share that burns: at least, and up to so much more
const W = .62, H = .7, D = .5, UP = 1.32; // the safe: along the wall, height, depth; the foot of the box above it

export const robbable = (b, kind) => !!KIND[kind] && b.type === 'shop' && !b.school && !NOT.has(b.name);

// c: living.js ctx: { S, game, pressed, toast, fmt, save, tone, thud, boom, addWanted, robWhy(), biz, player(), night(), armed(), noise(): the last bang (ai.js), moving() }
export function createRobbery(c) {
	const { S, game, toast, fmt } = c, P = () => c.player();
	let cur = null, pk = null, call = null, dial = null, ash = null; // cur: the shop one is in; pk: the lock being worked on; call: { by, t, need, b }: somebody is telling the police
	const keyOf = b => Math.round(b.door.x) + ',' + Math.round(b.door.z);
	const left = b => { const r = S.robbed?.[keyOf(b)], age = r ? Date.now() - r.t : -1; return r && age >= 0 && age < REFILL ? r : null; };
	const inside = () => cur && game.inside?.of === cur.b && cur.room === c.floor();

	// ---------------------------------------------------------------- what stands in the shop
	let red = null, green = null, zed = null;
	const led = on => on ? red ||= new THREE.MeshBasicMaterial({ color: 0xff2a1c }) : green ||= new THREE.MeshBasicMaterial({ color: 0x39d06a });
	// room: x and z around its middle; k: the kit of the room; g: its group; cx: where the middle is in the world
	function build(room, { k, g, w, d, h, cx, solids, taken, seed, camera }) {
		const b = room.b, [lo, hi, locks, nums] = KIND[room.kind], rec = left(b), z = d / 2 - 2.42 - W / 2 - .12, x = w / 2, max = lo + seed % (hi - lo + 1), n = rec ? Math.min(max, rec.c) : max;
		// front of everything towards +z here, then turned to the wall on the right
		const q = kit(), T = .05, steel = 'gloss:#39424a';
		q.add(steel, slab(W, T, D), 0, T / 2, 0).add(steel, slab(W, T, D), 0, H - T / 2, 0).add(steel, slab(T, H - T * 2, D), -W / 2 + T / 2, H / 2, 0).add(steel, slab(T, H - T * 2, D), W / 2 - T / 2, H / 2, 0).add('gloss:#20262b', slab(W - T * 2, H - T * 2, .03), 0, H / 2, -D / 2 + .02);
		q.add('gloss:#d6a52a', slab(W, .02, .006), 0, .06, D / 2 + .002).add('metal', slab(W + .06, .02, D + .04), 0, .01, 0);
		const by = UP, bd = .17, bz = -D / 2; // the box on the wall
		q.add('gloss:#c9ced1', slab(W, .02, bd), 0, by + .01, bz + bd / 2).add('gloss:#c9ced1', slab(W, .02, bd), 0, by + .43, bz + bd / 2).add('gloss:#c9ced1', slab(.02, .42, bd), -W / 2 + .01, by + .22, bz + bd / 2).add('gloss:#c9ced1', slab(.02, .42, bd), W / 2 - .01, by + .22, bz + bd / 2).add('gloss:#8e979c', slab(W, .42, .01), 0, by + .22, bz + .006);
		q.add('black', box(.4, .09, .12, .008), -.04, by + .1, bz + .075).add('gloss:#2c3338', slab(.36, .05, .004), -.04, by + .1, bz + .137).add('black', box(.3, .19, .03, .008), -.04, by + .27, bz + .05).add('screen', slab(.27, .16, .004), -.04, by + .27, bz + .067); // the recorder and its little screen
		q.add('black', cyl(.008, .008, h - by - .45, 6), .2, (h + by + .43) / 2, bz + .03).add('metal', slab(.03, .02, .03), .2, by + .6, bz + .03);
		k.put(q, x - D / 2 - .02, 0, z, -PI / 2);
		const at = new THREE.Group(); at.position.set(cx + x - D / 2 - .02, 0, z); at.rotation.y = -PI / 2; g.add(at);
		const leaf = kit(), door = new THREE.Group(); // hinge on its left
		leaf.add('gloss:#4b565f', slab(W - T * 2 + .03, H - T * 2 + .03, .05), W / 2 - T, H / 2, 0).add('gloss:#39424a', slab(W - .2, H - .24, .012), W / 2 - T, H / 2, .03).add('chrome', cyl(.075, .08, .035, 28), W / 2 - T, H / 2 + .06, .05, PI / 2).add('black', cyl(.055, .06, .03, 28), W / 2 - T, H / 2 + .06, .075, PI / 2).add('chrome', slab(.13, .025, .025), W / 2 - T, H / 2 - .12, .065).add('chrome', cyl(.016, .016, .05, 10), W / 2 - T - .05, H / 2 - .12, .045, PI / 2).add('gold', slab(.12, .035, .004), W / 2 - T, H / 2 + .2, .04);
		door.add(leaf.build()); door.position.set(-W / 2 + T, 0, D / 2 - .025); at.add(door);
		const lk = kit(), lid = new THREE.Group(); lk.add('gloss:#6f8896', slab(W, .43, .014), W / 2, .215, 0).add('gloss:#b9402f', slab(W, .035, .003), W / 2, .36, .009).add('black', slab(.05, .07, .01), W - .06, .19, .011).add('gold', box(.055, .05, .025, .006), W - .06, .15, .027).add('chrome', new THREE.TorusGeometry(.018, .005, 6, 14, PI), W - .06, .175, .027); lid.add(lk.build()); lid.position.set(-W / 2, by + .005, bz + bd + .008); at.add(lid);
		const bulb = new THREE.SphereGeometry(.011, 8, 6), lampA = new THREE.Mesh(bulb, led(true)); lampA.position.set(.12, by + .1, bz + .142); at.add(lampA); // on the recorder
		// the camera in the corner by the door: shops with a service have the model already (interior.js fixtures)
		const cp = new V3(cx + w / 2 - .16, h - .36, -d / 2 + .34); if (!camera) k.put(kit().add('gloss:#e7e8e6', box(.11, .1, .22, .02), 0, 0, .06).add('black', cyl(.034, .034, .02, 16), 0, 0, .175, PI / 2).add('gloss:#c9ced1', slab(.03, .13, .03), 0, .1, 0), w / 2 - .16, h - .36, -d / 2 + .34, -PI * .22);
		const lampB = new THREE.Mesh(bulb, led(true)); lampB.scale.setScalar(1.5); lampB.position.set(cp.x - .09, cp.y - .075, cp.z + .12); g.add(lampB);
		// money: four to a layer
		const cash = new THREE.InstancedMesh(brick(), mat.gloss(), max), M = new THREE.Matrix4(); for (let i = 0; i < max; i++) { const l = i / 6 | 0, j = i % 6; M.makeRotationY(PI / 2 + Math.sin(i * 7.1) * .06).setPosition((j % 3 - 1) * .168, T + .065 + l * .124 * .8, (j / 3 | 0) * .2 - .13); M.scale(new V3(.62, .8, .95)); cash.setMatrixAt(i, M); }
		cash.count = n; cash.frustumCulled = false; cash.visible = !!rec; at.add(cash);
		solids.push({ x0: cx + x - D - .04, x1: cx + x, z0: z - W / 2 - .02, z1: z + W / 2 + .02, h: UP + .45, kind: 'prop' }); taken.push([x - D - .95, z - W / 2 - .1, x, z + W / 2 + .1]);
		cur = { b, room, x: cx + x - D - .04, z, n, max, locks, nums, box: !!rec, tape: !rec, cam: cp, eye: true, st: rec ? 'open' : 'shut', got: 0, acc: 0, door, lid, lampA, lampB, cash, g, at, open: rec ? 1 : 0, lift: rec ? 1 : 0, touched: false, slips: 0, seen: 0, fear: 0, noiseT: game.time, sleeps: null };
		show(); return cur;
	}
	function show() { cur.door.rotation.y = -1.9 * cur.open; cur.lid.rotation.y = -2.1 * cur.lift; const on = cur.tape && cur.eye; cur.lampA.material = led(cur.tape); cur.lampB.material = led(on); cur.lampB.visible = on && game.time % 1 < .6; }
	const witness = () => { if (!cur.saw || cur.told || cur.sleeps || !clerkOf()) return false; cur.fear = 0; return true; };
	function close() { if (cur && !call && !P().dead && witness()) tell('clerk', CLERK); if (zed) zed.removeFromParent(); clearAsh(); cur = pk = null; }

	// ---------------------------------------------------------------- the man behind the counter. true: he does nothing else now
	const clerkOf = () => { const s = cur?.room.staff; return s && !s.dead && !s.down && !s.gone && !(s.fall > 0) ? s : null; };
	const awake = () => { const s = clerkOf(); return s && !cur.sleeps ? s : null; };
	function wake(why) { if (!cur?.sleeps) return; cur.sleeps = false; cur.seen = NOTICE * .5; if (zed) zed.removeFromParent(); toast(`😳 ${why} · 점원이 깼어요`); c.tone(520, .12, 'triangle', .08); }
	function clerk(dt, s) {
		if (!cur || cur.room.staff !== s) return false; if (cur.sleeps === null) cur.sleeps = c.night() > .55 && !cur.touched;
		if (cur.fear > 0) cur.fear -= dt; s.handsUp = cur.fear > 0 ? 1 : 0; const phones = call?.by === 'clerk' && call.b === cur.b && !(cur.fear > 0); s.phone = phones ? 1 : 0;
		if (!cur.sleeps) { s.lean = 0; return false; }
		s.yaw += wrap(PI - s.yaw) * Math.min(1, dt * 3); s.lean = .5 + Math.sin(game.time * 1.5) * .035; s.pose({ hands: [.17, 1.09, .3] });
		if (!zed) { const k = document.createElement('canvas'); k.width = k.height = 64; const g = k.getContext('2d'); g.font = '900 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 8; g.strokeStyle = '#fff'; g.strokeText('Z', 32, 34); g.fillStyle = '#3d6fd0'; g.fillText('Z', 32, 34); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; zed = new THREE.Group(); for (let i = 0; i < 3; i++) zed.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false }))); }
		if (zed.parent !== cur.g) cur.g.add(zed); zed.position.set(s.pos.x, 1.62, s.pos.z - .25); zed.children.forEach((o, i) => { const u = (game.time * .33 + i / 3) % 1; o.position.set(.1 + u * .28 + Math.sin(u * 7 + i) * .04, u * .62, 0); o.scale.setScalar(.09 + u * .13); o.material.opacity = Math.min(1, u * 5, (1 - u) * 3); });
		return true;
	}
	// what he hears and sees, and what the camera sees. busy: hands on the lock or in the safe
	function watch(dt, p, busy) {
		const s = clerkOf(), L = c.noise(), bang = L && L.t > cur.noiseT && L.r > 12 && game.time - L.t < 2; if (bang) cur.noiseT = L.t;
		if (cur.sleeps) { if (!s) cur.sleeps = false; else if (bang) wake('큰 소리가 났어요'); else { const near = Math.hypot(p.pos.x - s.pos.x, p.pos.z - s.pos.z) < 6; cur.steps = near && p.run > .5 && p.k > .5 ? (cur.steps || 0) + dt : Math.max(0, (cur.steps || 0) - dt); if (cur.steps > .8) wake('뛰는 소리가 났어요'); } }
		const m = awake();
		if (m && c.armed()) { const dx = m.pos.x - p.pos.x, dz = m.pos.z - p.pos.z; if (Math.hypot(dx, dz) < 9 && Math.abs(wrap(Math.atan2(dx, dz) - p.camYaw)) < .3) { if (!(cur.fear > 0)) { toast('🙌 점원이 손을 들었어요 · 잠깐은 신고를 못 해요'); c.tone(300, .15, 'triangle', .07); } cur.fear = FEAR; cur.saw = true; if (call?.by === 'clerk') call = null; } }
		if (busy) {
			cur.touched = true;
			if (m && !(cur.fear > 0) && !call && (cur.seen += dt) > NOTICE) { cur.saw = true; tell('clerk', CLERK); }
			if (cur.tape && cur.eye && !cur.filmed) { cur.filmed = true; if (!call) tell('cam', CAM); }
		}
		if (cur.saw && m && !call && !(cur.fear > 0) && !game.wanted && !cur.told) tell('clerk', CLERK); // found his voice again
	}
	function tell(by, need) { if (game.wanted >= STARS || cur.told) return; call = { by, t: 0, need, b: cur.b }; c.tone(620, .09, 'sine', .06); toast(by === 'cam' ? `📹 CCTV에 찍혔어요 · ${need}초 안에 녹화기를 끄면 지워져요` : '📞 점원이 봤어요 · 총을 겨누면 신고를 멈춰요'); }
	function ring() { if (cur.rung) return; cur.rung = cur.told = true; call = null; c.addWanted(Math.max(0, BOOM - game.wanted)); toast('🚨 경보가 울렸어요 · 경찰이 오고 있어요'); }

	// ---------------------------------------------------------------- the two games
	function start(what) {
		const why = c.robWhy?.(); if (why) { toast(why); return; } const safe = what === 'safe'; if (cur.sleeps === null) cur.sleeps = false;
		pk = { what, need: safe ? cur.nums : cur.locks, i: 0, a: -PI / 2, z: 0, w: safe ? .56 : 1.12, v: safe ? TAU / 3 : TAU / 1.8, wait: .35, shake: 0, lit: 0, tick: 0, hp: S.health }; aim(); c.tone(240, .05, 'square', .04);
	}
	const aim = () => { pk.z = pk.a + Math.sign(pk.v) * (150 + R() * 150) * PI / 180; }, gap = () => Math.abs(wrap(pk.a - pk.z)); // never right under the mark
	function hit() {
		if (pk.wait > 0) return; pk.wait = .16; const safe = pk.what === 'safe';
		if (gap() < pk.w / 2 + .05) {
			pk.i++; pk.lit = .35; c.tone(safe ? 480 + pk.i * 120 : 720 + pk.i * 160, .1, 'sine', .09); c.thud(.12); if (pk.i < pk.need) { pk.v *= safe ? -1.08 : 1.06; aim(); return; }
			pk = null; if (safe) unlock(false); else { cur.box = true; c.thud(.25); toast('🔓 관리함이 열렸어요 · 이제 녹화기를 끄세요'); }
		} else { pk.shake = .3; c.tone(150, .16, 'square', .07); aim(); if (cur.sleeps && ++cur.slips >= SLIPS) wake('덜컹거리는 소리가 났어요'); else if (cur.sleeps) toast(`🤫 덜컹! ${SLIPS - cur.slips}번 더 틀리면 점원이 깨요`); }
	}
	function off() { cur.tape = false; cur.filmed = false; c.tone(700, .07, 'square', .05); c.tone(350, .16, 'square', .05); if (call?.by === 'cam' && call.b === cur.b) call = null; toast('📹 녹화기를 껐어요 · 찍힌 것도 지워졌어요'); }
	function unlock(blown) {
		cur.st = 'open'; cur.cash.visible = true; pk = null; if (blown) { const n = Math.round(cur.n * (BURN[0] + R() * BURN[1])); cur.n -= n; cur.cash.count = cur.n; burn(n); toast(`💥 금고가 터졌어요 · ${fmt(n * CASH)}이 불탔어요`); } else toast('💰 금고가 열렸어요 · 앞에 서 있으면 저절로 담겨요');
		cur.blown = blown; (S.robbed ||= {})[keyOf(cur.b)] = { t: Date.now(), c: cur.n }; for (const k in S.robbed) if (!(Date.now() - S.robbed[k].t < REFILL)) delete S.robbed[k]; c.thud(blown ? 1 : .5); c.save();
	}
	// an explosion in the shop
	function blast(p, r, power) {
		if (!cur || !inside() || power < 60 || c.robWhy?.()) return; const d = Math.hypot(p.x - cur.x, p.z - cur.z); if (cur.sleeps) wake('폭발이 났어요'); cur.noiseT = game.time; if (d > Math.min(3, r * .6)) return;
		cur.touched = true; if (cur.tape) { cur.tape = false; cur.box = true; } if (cur.st !== 'open') unlock(true); ring(); for (let i = 0; i < 4; i++) c.boom.smoke(new V3(cur.x - R() * .5, .4 + R(), cur.z + (R() - .5)), 0x55504a, 1.2, 2.6);
	}
	// burning notes drift up and turn to ash
	function burn(n) {
		clearAsh(); const N = Math.min(c.isMobile ? 26 : 44, n * 4), m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.155, .068), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), N), L = []; m.frustumCulled = false;
		for (let i = 0; i < N; i++) { L.push({ p: new V3(cur.x - .1 - R() * .3, .3 + R() * .5, cur.z + (R() - .5) * .5), v: new V3(-.5 - R() * 2.2, 1.2 + R() * 2.6, (R() - .5) * 2.4), a: R() * 6, b: R() * 6, w: 2 + R() * 5, t: 1.4 + R() * 2.4 }); m.setColorAt(i, new THREE.Color(0xffa030)); } cur.g.add(m); ash = { m, L, t: 0 };
	}
	const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new V3(1, 1, 1), C = new THREE.Color(), GLOW = new THREE.Color(0xffb040), SOOT = new THREE.Color(0x1b1815);
	function clearAsh() { if (!ash) return; ash.m.removeFromParent(); ash.m.geometry.dispose(); ash.m.material.dispose(); ash.m.dispose(); ash = null; }
	function drift(dt) {
		ash.t += dt; if (ash.t > 6) { clearAsh(); return; } ash.L.forEach((q, i) => { const k = clamp(ash.t / q.t, 0, 1); q.v.multiplyScalar(Math.exp(-1.7 * dt)); q.v.y += (k < 1 ? .5 : -.7) * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < .01) { q.p.y = .01; q.v.set(0, 0, 0); q.w = 0; } if (q.p.y > 2.9) q.p.y = 2.9; q.a += q.w * dt; q.b += q.w * .6 * dt; const s = 1 - k * .45; m1(q, s, i); const f = .75 + Math.sin(ash.t * 22 + i * 5) * .25; ash.m.setColorAt(i, C.copy(GLOW).multiplyScalar(f * 1.6).lerp(SOOT, Math.min(1, k * k * 1.15))); }); ash.m.instanceMatrix.needsUpdate = ash.m.instanceColor.needsUpdate = true;
	}
	const S1 = new V3(), m1 = (q, s, i) => ash.m.setMatrixAt(i, M4.compose(q.p, Q.setFromEuler(E.set(q.a, q.b, 0)), S1.copy(ONE).multiplyScalar(s)));

	// ---------------------------------------------------------------- the picture of the lock, above the hint like that of a car (theft.js)
	function draw(dt) {
		if (!pk) { if (dial && !dial.hidden) dial.hidden = true; return; }
		if (!dial) { dial = document.createElement('canvas'); dial.id = 'safeDial'; dial.width = dial.height = 264; document.getElementById('prompt').after(dial); } dial.hidden = false;
		const g = dial.getContext('2d'), r = 98, safe = pk.what === 'safe', near = gap(), ok = near < pk.w / 2, warm = clamp(1 - (near - pk.w / 2) / .75, 0, 1); pk.shake = Math.max(0, pk.shake - dt); pk.lit = Math.max(0, pk.lit - dt); const bad = pk.shake > 0;
		g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 264, 264); g.translate(132 + (bad ? Math.sin(pk.shake * 90) * 7 : 0), 132); g.lineCap = 'round'; g.fillStyle = 'rgba(16,18,22,.72)'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill();
		const icon = pk.lit > 0 ? '#8dffb0' : '#fff';
		if (safe) { // the dial turns, the mark at the top stands still and glows where the number is right
			g.save(); g.rotate(pk.a); for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, big = i % 5 === 0; g.strokeStyle = big ? 'rgba(255,255,255,.95)' : 'rgba(255,255,255,.42)'; g.lineWidth = big ? 5 : 3; g.beginPath(); g.moveTo(Math.cos(a) * (big ? 76 : 83), Math.sin(a) * (big ? 76 : 83)); g.lineTo(Math.cos(a) * 94, Math.sin(a) * 94); g.stroke(); } g.fillStyle = '#fff'; g.font = '700 17px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; g.save(); g.rotate(a); g.translate(0, -60); g.fillText(i * 5, 0, 0); g.restore(); } g.restore();
			g.strokeStyle = bad ? '#ff5a4d' : `rgba(${Math.round(255 - 114 * warm)},255,${Math.round(255 - 79 * warm)},${.18 + warm * .82})`; g.lineWidth = 9; g.beginPath(); g.arc(0, 0, 112, -PI / 2 - .12 - warm * .3, -PI / 2 + .12 + warm * .3); g.stroke(); g.fillStyle = bad ? '#ff5a4d' : ok ? '#8dffb0' : '#fff'; g.beginPath(); g.moveTo(0, -88); g.lineTo(-10, -108); g.lineTo(10, -108); g.closePath(); g.fill();
			g.fillStyle = 'rgba(255,255,255,.12)'; g.beginPath(); g.arc(0, 0, 40, 0, 7); g.fill();
		} else {
			g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); g.strokeStyle = bad ? '#ff5a4d' : ok ? '#8dffb0' : '#35d07a'; g.beginPath(); g.arc(0, 0, r, pk.z - pk.w / 2, pk.z + pk.w / 2); g.stroke();
			g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(pk.a) * 62, Math.sin(pk.a) * 62); g.lineTo(Math.cos(pk.a) * 114, Math.sin(pk.a) * 114); g.stroke(); g.strokeStyle = g.fillStyle = icon; g.beginPath(); g.arc(0, -20, 11, PI, 0); g.stroke(); g.fillRect(-18, -18, 36, 28);
		}
		for (let i = 0; i < pk.need; i++) { g.fillStyle = i < pk.i ? '#8dffb0' : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc((i - (pk.need - 1) / 2) * (safe ? 18 : 24), safe ? 0 : 38, safe ? 5.5 : 6, 0, 7); g.fill(); }
	}
	// hands on the lock: the player stands still. true while it has them
	function hold(dt) {
		if (!pk) return false; const p = P(); if (!inside() || p.dead || p.fall > 0 || S.health < pk.hp - .5) { pk = null; return false; }
		if (!c.moving()) pk.still = true; else if (pk.still) { pk = null; return false; } // the stick that brought him here may still be held
		pk.hp = Math.max(pk.hp, S.health); const safe = pk.what === 'safe', at = pk.at ||= new V3(cur.x - .02, safe ? .5 : UP + .2, cur.z + .05), want = Math.atan2(at.x - p.pos.x, at.z - p.pos.z);
		p.vel.set(0, 0, 0); p.onGround = true; p.aim = p.k = p.run = 0; p.reload = 0; p.yaw += wrap(want - p.yaw) * Math.min(1, dt * 9); if (S.view === 'first' && (pk.look = (pk.look || 0) + dt) < .7) { const e = Math.min(1, dt * 8); p.camYaw += wrap(want - p.camYaw) * e; p.camPitch += ((safe ? -.95 : 0) - p.camPitch) * e; } // the eyes go there, too
		p.model.userData.head.visible = S.view !== 'first'; for (const t in p.guns) p.guns[t].visible = false; p.pose({ grab: at, duck: .25, side: 1, crouch: safe ? .85 : 0 }); return true;
	}

	// ---------------------------------------------------------------- every frame in the shop: what the prompt says
	function interact(dt, p, F, room) {
		if (!cur || cur.room !== room || p.dead) return ''; const e = Math.hypot(Math.max(0, cur.x - p.pos.x - .55), Math.max(0, Math.abs(p.pos.z - cur.z) - .3)), near = e < .75 && p.pos.x < cur.x + .1, mine = !!c.biz?.sign(cur.b); let busy = !!pk, text = '';
		if (cur.lift < 1 && cur.box) cur.lift = Math.min(1, cur.lift + dt * 3); if (cur.open < 1 && cur.st === 'open') cur.open = Math.min(1, cur.open + dt * (cur.blown ? 6 : 1.8)); if (ash) drift(dt);
		if (!S.robHint && !mine && !c.robWhy?.()) { S.robHint = 1; toast('💰 옆벽에 금고가 있어요 · 위쪽 관리함에서 CCTV부터 끄면 조용히 털 수 있어요'); }
		if (pk) {
			if (F) hit(); if (pk) { const left = pk.need - pk.i, more = left > 1 ? ` · ${left}번` : ''; text = pk.what === 'safe' ? `<kbd>F</kbd> 다이얼 멈추기 · 위쪽이 초록으로 빛날 때 누르세요${more}` : `<kbd>F</kbd> 자물쇠 따기 · 바늘이 초록 칸에 올 때 누르세요${more}`; }
		} else if (mine) { if (near) text = '내 가게 금고 · 수익은 사장님 장부에서 받아요'; }
		else if (cur.st === 'open') {
			if (near && cur.n > 0) { const why = c.robWhy?.(); if (why) text = why; else { busy = true; text = take(dt); } } else { cur.acc = 0; if (near) { const r = left(cur.b); text = `빈 금고 · ${r ? Math.max(1, Math.ceil((REFILL - Date.now() + r.t) / 60e3)) : 1}분 뒤에 다시 채워져요`; } }
		} else if (near) {
			const r = c.pressed.has('r'), hasty = cur.tape ? ' · <kbd>R</kbd> 금고 열기' : ''; if (r && cur.tape) { p.reload = 0; start('safe'); }
			else if (F) { if (!cur.box) start('box'); else if (cur.tape) { const why = c.robWhy?.(); if (why) toast(why); else off(); } else start('safe'); }
			if (!pk) text = (!cur.box ? '<kbd>F</kbd> 자물쇠 따기 · CCTV 관리함' : cur.tape ? '<kbd>F</kbd> CCTV 끄기' : '<kbd>F</kbd> 금고 열기') + hasty; else busy = true;
		}
		watch(dt, p, busy); show(); return text;
	}
	function take(dt) {
		cur.acc += dt; let k = 0; const rec = (S.robbed ||= {})[keyOf(cur.b)] ||= { t: Date.now(), c: cur.n }; while (cur.acc > TAKE && cur.n > 0) { cur.acc -= TAKE; cur.n--; k++; S.cash += CASH; cur.got += CASH; rec.c = cur.n; } cur.cash.count = cur.n;
		if (k) c.tone(320 + R() * 120, .03, 'triangle', .04); if (!cur.n) { const quiet = !game.wanted && !call && !cur.told && !cur.saw; S.shopsRobbed = (S.shopsRobbed || 0) + 1; toast(`💵 가게 털이 +${fmt(cur.got)}${quiet ? ' · 아무도 몰라요' : ''}`); c.tone(880, .15, 'sine', .12); c.tone(1320, .25, 'sine', .1); c.save(); }
		return `💵 현금 담는 중 · +${fmt(cur.got)}`;
	}

	// indoors and out: calls go on after the player has left
	function update(dt) {
		if (pk) { if (!inside() || P().dead) pk = null; else { pk.wait = Math.max(0, pk.wait - dt); pk.a += pk.v * dt; if (pk.what === 'safe' && (pk.tick += Math.abs(pk.v) * dt) > TAU / 40) { pk.tick = 0; const near = gap() < pk.w / 2; c.tone(near ? 1500 : 900, .018, 'square', near ? .06 : .022); } } } draw(dt);
		if (cur && !call && !game.inside && witness()) tell('clerk', CLERK); // the gun is gone, and he finds his voice again
		if (!call) return; const here = inside() && call.b === cur.b; if (here && call.by === 'clerk' && !clerkOf()) { call = null; return; } if (P().dead) { call = null; return; }
		call.t += dt; if (call.t < call.need) return; const by = call.by; if (cur?.b === call.b) cur.told = true; call = null; c.addWanted(Math.max(0, STARS - game.wanted)); toast(by === 'cam' ? '📹 경비 회사가 CCTV를 보고 신고했어요' : '📞 점원이 경찰에 신고했어요');
	}
	function hud() {
		const s = call && Math.ceil(call.need - call.t); if (call) return call.by === 'cam' ? `<b>가게 털기</b>📹 CCTV에 찍혔어요. ${game.inside ? '녹화기를 끄면 지워져요' : '곧 신고돼요'} · ${s}초` : `<b>가게 털기</b>📞 점원이 신고하는 중 · ${s}초${game.inside ? '. 총을 겨누면 멈춰요.' : ''}`;
		if (!inside() || !cur.touched) return ''; if (cur.st === 'open') return cur.n ? '<b>가게 털기</b>금고 앞에 서서 돈을 담으세요.' : `<b>가게 털기</b>다 털었어요 · +${fmt(cur.got)}. 이제 나가세요.`;
		return `<b>가게 털기</b>${cur.tape ? 'CCTV 녹화기를 끄세요' : '금고를 여세요'}.${cur.sleeps ? ' 점원이 자고 있으니 뛰지 마세요.' : ''}`;
	}
	// a shot at the camera
	const _v = new V3(); function ray(o, d, max) { if (!inside() || !cur.eye) return null; _v.copy(cur.cam).sub(o); const t = _v.dot(d); return t > 0 && t < max + .4 && _v.addScaledVector(d, -t).length() < .2 ? { t: Math.min(t, max), cam: { shop: true } } : null; }
	function broke() { if (!inside() || !cur.eye) return; cur.eye = false; for (let i = 0; i < 8; i++) c.boom.spark(cur.cam.clone(), new V3((R() - .5) * 3, R() * 2, (R() - .5) * 3), 0xffd080); c.tone(1900, .06, 'square', .06); toast(cur.filmed ? '📹 CCTV를 부쉈어요 · 찍힌 건 녹화기에 남아 있어요' : '📹 CCTV를 부쉈어요'); }
	function lose() { call = null; pk = null; if (cur) cur.told = true; }
	return { build, close, clerk, interact, update, hold, blast, ray, broke, hud, lose, get busy() { return !!pk; }, get state() { return { cur, pk, call }; } };
}
