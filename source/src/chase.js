// 「서울 경찰과 도둑」: the third goal of together.js. Robbers grab money bags and reach the way out, the police stop them; then the sides
// swap in another part of the city. together.js calls the players, starts the game, sends the shared state and changes the host; here is what
// happens in a round. Cars are lent. Nobody can shoot anybody else of the game, and the city's own police stay out of it.
// Who is caught, who has a bag and who is out is decided by the game of the robber himself, where his place is exact; it goes with his report
// (tgme) and is repeated, so a lost message does no harm. The host adds the reports up and keeps the time.
// G.c = { r: round, from 1 on; s, j, e: start of the robbers, of the police (and jail), way out as [x, y, z]; l: the bags; m: taken bags as bits;
//         jail: [ids]; pt: rounds won and bg: bags taken by each team; w: who won this round, 1 robbers, 0 police }
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { foot, near } from './hoods.js';

export const RIDE = 9, HEAD = 15, ROUND = 300, REST = 8, ROUNDS = 2, CATCH = 2.5, FREE = 3; // seconds: on the way there, head start, chase, result, held until caught, at the jail until everybody is out
export const PRIZE = [80000, 50000, 25000]; // won, drawn, lost
const LOOT = 5, PING = 8, SEEN = 80, MOST = 1100; // bags lying about; seconds between two looks at the radar; metres within which a robber is always seen; how far a bag may lie
const TOWNS = [['강남', -350, 250], ['홍대입구', 150, 260], ['잠실', -300, 420], ['여의도', 200, 260], ['종로3가', 0, 120], ['신촌', 0, 200], ['건대입구', 200, -200], ['사당', 100, 260], ['성수', 0, 200], ['명동', 0, 100], ['이태원', 0, 80], ['노원', 100, 200]];
const COP = '#6ab0ff', ROB = '#ff7a5a', r1 = v => Math.round(v * 10) / 10, P = q => [r1(q.x), r1(q.y), r1(q.z)], flat = (a, b) => Math.hypot(a[0] - b[0], a[2] - b[2]);
export const need = n => Math.min(LOOT, 2 + n), bits = m => { let n = 0; for (let i = 0; i < LOOT; i++) n += m >> i & 1; return n; };

// metres by street between two places, Infinity when there is no short way (a river, a railway)
function way(a, b) {
	const A = SE.nearest(a[0], a[2], 6), B = SE.nearest(b[0], b[2], 6), p = SE.path(A, B, 5000); if (p.at(-1) !== B[0] - SE.OFF) return Infinity;
	let len = 0; for (let j = 1; j < p.length; j++) len += Math.hypot(SE.N.x[p[j]] - SE.N.x[p[j - 1]], SE.N.z[p[j]] - SE.N.z[p[j - 1]]); return len;
}
// where a round is played: everything on real pavements, and the way there is never a long detour
export function plan(r, not) {
	for (let go = 0; go < 6; go++) {
		const L = TOWNS.filter(t => t[0] !== not), [name, dx, dz] = L[Math.random() * L.length | 0], q = near(name, dx, dz); if (!q || !q.w) continue; const s = P(q);
		const pick = (a, b, k, clear) => { for (let i = 0; i < 26; i++) { const u = Math.random() * 6.283, d = a + Math.random() * (b - a), f = foot(s[0] + Math.sin(u) * d, s[2] + Math.cos(u) * d); if (!f.w) continue; const p = P(f), h = flat(p, s); if (h < a * .8 || h > b * 1.2 || clear.some(o => flat(o, p) < k) || !SE.inSeoul(p[0], p[2]) || way(s, p) > h * 1.9 + 200) continue; return p; } return null; };
		const j = pick(150, 260, 100, []), l = []; if (!j) continue; for (let i = 0; i < LOOT; i++) { const p = pick(300, 900, 220, [...l, j]); if (p) l.push(p); } const e = l.length === LOOT && pick(700, 1300, 250, [...l, j]); if (e) return { r, at: name, s, j, l, e, m: 0, jail: [], pt: [0, 0], bg: [0, 0], w: -1 };
	}
	return null;
}
// the lane next to a place on the pavement, d metres further along the street: where a car stands
function lane(p, d) {
	const q = foot(p[0], p[2]); if (!q.w) return { x: p[0], z: p[2], y: p[1], a: 0 }; const w = q.w, end = w.s.at(-1), a = { ...SE.along(w, Math.max(6, Math.min(end - 6, q.s + d))) }, off = Math.max(1.6, (w.hw || 4) - 1.5) * q.side;
	return { x: a.x - a.dz * off, z: a.z + a.dx * off, y: a.y, a: Math.atan2(a.dx * q.side, a.dz * q.side) };
}
const okPlace = q => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite) && SE.inSeoul(q[0], q[2]) && Math.abs(q[1]) < 900;
const int = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, Math.round(+v))) : a;
// what came over the network, checked; null: not to be used
export function readChase(v, ids) {
	if (!v || ![v.s, v.j, v.e].every(okPlace) || !Array.isArray(v.l) || v.l.length !== LOOT || !v.l.every(okPlace) || [v.j, v.e, ...v.l].some(q => flat(q, v.s) > MOST * 2)) return null;
	const two = (L, m) => [int(L?.[0], 0, m), int(L?.[1], 0, m)];
	return { r: int(v.r, 1, ROUNDS), at: String(v.at ?? '').replace(/[<>&"'`]/g, '').slice(0, 12), s: v.s, j: v.j, l: v.l, e: v.e, m: int(v.m, 0, 31), jail: Array.isArray(v.jail) ? v.jail.filter(i => ids.includes(i)) : [], pt: two(v.pt, ROUNDS), bg: two(v.bg, LOOT * ROUNDS), w: int(v.w, -1, 1) };
}

// k: { c, me(): id, state(): G, people(), said: reports of the others, emit(event), at(): where I am, nameOf(id), report(): send mine now, mark(key, x, z, colour, y) }
export function createChase(k) {
	const { c, me, said, emit } = k, { game } = c, G = () => k.state();
	let m = null, bags = [], cage = null; const pings = new Map(); // m: my part in this round
	const robTeam = g => g.c.r % 2, isRob = (g, id) => { const w = g.who.find(w => w[0] === id); return !!w && w[2] === robTeam(g); }, robs = g => g.who.filter(w => w[2] === robTeam(g)), on = g => !!g && g.k === 'chase' && !!g.c;
	const goal = g => need(robs(g).length), rep = (g, id) => { if (id === me()) return m && m.r === g.c.r ? { m: m.mask, b: m.caught, w: m.out } : null; const s = said.get(id); return s && s.g === g.id && s.r === g.c.r ? s : null; };

	// ---------------------------------------------------------------- the host's part; true: something worth telling at once
	function begin(g) { g.c = plan(1); if (!g.c) return false; g.ph = 'ready'; g.t = RIDE; g.t0 = performance.now(); return true; }
	function decide(g, dt, L) {
		const C = g.c, was = g.ph + C.m + C.jail; g.t0 ||= performance.now();
		if (performance.now() - g.t0 > 14000) for (const w of g.who) if (w[0] !== me() && !(performance.now() - (said.get(w[0])?.t ?? -1e9) < 14000)) return { out: w[0] }; // an older version of the game knows nothing of this one
		const R = robs(g); if (g.ph !== 'done' && (!R.length || R.length === g.who.length)) { g.ph = 'done'; g.end = -1; g.t = 0; return { news: true }; }
		if (g.ph === 'ready') { if (g.t < 0) { g.ph = 'head'; g.t = HEAD; } }
		else if (g.ph === 'head' || g.ph === 'run') {
			if (g.ph === 'head' && g.t < 0) { g.ph = 'run'; g.t = ROUND; }
			const r = R.map(w => [w[0], rep(g, w[0]), L.find(p => p.id === w[0])]); for (const [, q] of r) if (q) C.m |= q.m; C.jail = r.filter(([, q, p]) => q?.b || p?.dead).map(q => q[0]);
			const w = r.some(([, q]) => q?.w) && bits(C.m) >= goal(g) ? 1 : C.jail.length === R.length || g.ph === 'run' && g.t < 0 ? 0 : -1;
			if (w >= 0) { const rt = robTeam(g); C.w = w; C.pt[w ? rt : 1 - rt]++; C.bg[rt] += bits(C.m); g.ph = 'res'; g.t = REST; }
		} else if (g.ph === 'res' && g.t < 0) {
			const next = C.r < ROUNDS && plan(C.r + 1, C.at); if (next) { g.c = { ...next, pt: C.pt, bg: C.bg }; g.ph = 'ready'; g.t = RIDE; }
			else { const d = C.pt[0] - C.pt[1] || C.bg[0] - C.bg[1]; g.ph = 'done'; g.end = d ? d > 0 ? 0 : 1 : 2; g.t = 0; }
		}
		return { news: was !== g.ph + C.m + C.jail };
	}

	// ---------------------------------------------------------------- a round in my own game
	const shape = () => { const p = c.player(), q = p.car || p; return { p, pos: q.pos, v: p.car ? p.car.vel.length() : Math.hypot(p.vel?.x || 0, p.vel?.z || 0) }; };
	function giveBack(car, now) { if (!car) return; if (c.player().car === car) c.leave(); const go = () => { if (c.cars.includes(car) && c.player().car !== car) car.remove(); }; car.siren = false; now ? go() : setTimeout(go, 1500); }
	function enter(g) {
		giveBack(m?.car, true); if (m?.van) giveBack(m.van, true); pings.clear();
		const rob = isRob(g, me()), side = g.who.filter(w => isRob(g, w[0]) === rob), i = Math.max(0, side.findIndex(w => w[0] === me())), my = m = { id: g.id, r: g.c.r, rob, mask: 0, caught: false, out: false, prog: 0, free: 0, safe: 0, car: null, van: null, hold: null, going: true, bagN: 0 };
		c.calm(); c.setWaypoint(null); const base = rob ? g.c.s : g.c.j, q = lane(base, 10 + i * 9);
		c.travel(q, rob ? `🦹 도둑 · ${g.c.at}` : `👮 경찰 · ${g.c.at}`, rob ? `돈가방 ${goal(g)}개를 챙겨 초록 표시로 탈출하세요` : '도둑 옆에 붙어서 멈춰 세우면 체포예요', () => {
			if (m !== my) return; my.going = false;
			for (const o of c.cars.slice()) if (!o.owned && !o.modeCar && Math.hypot(o.pos.x - q.x, o.pos.z - q.z) < 11) { if (o.ai?.mode === 'traffic') c.spawnTraffic(o, true); else if (o.oneOff) o.remove(); }
			const V = c.VEHICLES[rob ? 'sport' : 'police'], car = new c.Car(rob ? 'sport' : 'police', V.color, q.x, q.z, q.a, {}); car.owned = car.modeCar = true; car.fuel = 60; car.pos.y = q.y; car.V = { ...car.V, armorK: .4 }; c.board(car); car.a = q.a; car.siren = !rob; car.sync(); my.car = car; c.snap();
			c.toast(rob ? `🦹 도둑이에요! 노란 표시의 돈가방 ${goal(g)}개를 챙기세요` : `👮 경찰이에요! ${HEAD}초 뒤에 출동해요`); c.sfx(rob ? 440 : 990);
		});
	}
	function caught(g) {
		const my = m; if (!my || my.caught || my.out) return; my.caught = true; my.prog = 0; k.report(); c.toast('🚔 체포됐어요'); c.sfx(160);
		if (robs(g).some(w => w[0] !== me() && !rep(g, w[0])?.b)) { my.going = true; const [x, y, z] = g.c.j; c.travel({ x, y, z, a: 0 }, '🚔 체포됐어요', '남은 도둑이 유치장 앞에 3초 서 있으면 풀려나요', () => { if (m === my) my.going = false; }); } // the last one stays where he is: the round is over
	}
	function freed() { const my = m; if (!my?.caught) return; my.caught = false; my.hold = null; my.safe = game.time + 6; k.report(); c.toast('🔓 탈옥! 어서 달아나세요 · 차는 아무거나 타도 돼요'); c.sfx(1320); }
	function tick(g, dt) {
		if (!m || m.id !== g.id || m.r !== g.c.r) { if (g.ph === 'done' || g.ph === 'res') return; enter(g); }
		if (game.wanted) c.calm(); if (m.going) return; const { p, pos, v } = shape(), q = k.at(), live = g.ph === 'head' || g.ph === 'run';
		// the police wait for the head start, a caught robber in the jail
		if (!p.dead && (g.ph === 'ready' || g.ph === 'head' && !m.rob || live && (m.caught || m.out))) { m.hold ||= [pos.x, pos.z]; const [x, z] = m.hold; pos.x = x; pos.z = z; if (p.car) { p.car.vel.set(0, 0); p.car.vf = 0; p.car.throttle = 0; } else p.vel?.set(0, 0, 0); } else m.hold = null;
		if (!live) return; if (!m.rob) { watch(g, q); return; } if (p.dead) { caught(g); return; } if (m.caught || m.out) return;
		const mine = k.people().find(o => o.id === me()), to = L => Math.hypot(q.x - L[0], q.z - L[2]), here = (L, r) => !mine.off && to(L) < r && Math.abs(q.y - L[1]) < 6, all = g.c.m | m.mask;
		if (bits(all) < goal(g)) g.c.l.forEach((L, i) => { if (!((g.c.m | m.mask) >> i & 1) && here(L, p.car ? 7 : 3.5)) { m.mask |= 1 << i; k.report(); } });
		else if (here(g.c.e, p.car ? 9 : 6)) { m.out = true; k.report(); c.toast('🏁 탈출 성공!'); c.sfx(1560); return; }
		if (g.c.jail.length && !p.car && here(g.c.j, 5)) { if ((m.free += dt) > FREE) { m.free = 0; emit({ t: 'tgfree', id: g.id, r: g.c.r }); } } else m.free = 0;
		// an officer next to me: caught when I do not get away. On foot his hand on my shoulder is enough
		let hot = false; if (g.ph === 'run' && game.time > m.safe) for (const o of k.people()) { if (o.dead || !g.who.some(w => w[0] === o.id) || isRob(g, o.id) || Math.abs(o.y - q.y) > 4) continue; const d = Math.hypot(o.x - q.x, o.z - q.z); if (d < 6.5 && v < (p.car ? 3.5 : 4) || !p.car && !o.car && d < 2.4) hot = true; }
		m.prog = hot ? m.prog + dt : Math.max(0, m.prog - dt * .7); if (m.prog >= CATCH) caught(g);
	}
	// the radar of the police: every few seconds, when a bag goes, close by, and all the time for somebody who flies
	function watch(g, q) {
		for (const o of k.people()) {
			if (o.id === me() || !isRob(g, o.id)) continue; const w = pings.get(o.id), d = Math.hypot(o.x - q.x, o.z - q.z), s = rep(g, o.id), n = s?.m || 0, close = d < SEEN || o.air;
			if (w && !close && game.time - w.t < PING && w.n === n) { w.close = false; continue; }
			if (g.ph === 'head' && !w?.n && !n) continue; if (w && w.n !== n) { c.toast(`🚨 돈가방 절도 신고! ${k.nameOf(o.id)}님`); c.sfx(700); } pings.set(o.id, { x: o.x, z: o.z, t: game.time, n, close, name: k.nameOf(o.id) });
		}
		for (const i of pings.keys()) if (g.c.jail.includes(i)) pings.delete(i);
	}
	function onFree(g, id, r) { if (g.c.r === r && isRob(g, id) && m?.rob) freed(); }

	// ---------------------------------------------------------------- what one sees
	const mat = (color, o) => new THREE.MeshStandardMaterial({ color, roughness: .6, ...o }), box = (g, w, h, d, q, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), q); o.position.set(x, y, z); o.castShadow = true; g.add(o); return o; };
	function money() { // a gym bag, half open, notes showing
		const g = new THREE.Group(), a = mat(0x1d2126, { roughness: .85 }), s = mat(0x3a4048), y = mat(0x8fd08a, { emissive: 0x1a3a18 }), w = mat(0xf2ead0);
		const b = new THREE.Mesh(new THREE.CapsuleGeometry(.2, .46, 6, 16), a); b.rotation.z = Math.PI / 2; b.scale.set(1, 1, .92); b.position.y = .2; b.castShadow = true; g.add(b);
		for (const x of [-.2, .2]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.205, .014, 6, 24), s); t.rotation.y = Math.PI / 2; t.position.set(x, .2, 0); g.add(t); } for (const z of [-.1, .1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(.17, .013, 6, 18, Math.PI), s); t.position.set(0, .36, z); t.rotation.x = z * 3; g.add(t); }
		for (let i = 0; i < 5; i++) { const n = box(g, .17, .05, .09, y, -.22 + i * .11, .4 + (i % 2) * .03, (i % 3 - 1) * .035); n.rotation.set(.1 * (i - 2), .5 * (i % 3 - 1), .2 * (i % 2 ? 1 : -1)); const e = box(g, .035, .054, .094, w, 0, 0, 0); g.remove(e); n.add(e); } return g;
	}
	function jail() { // a holding pen of the police on the pavement: bars, a roof edge with a lamp, the sign
		const g = new THREE.Group(), dark = mat(0x2a3038, { metalness: .7, roughness: .35 }), blue = mat(0x1d4a9a), H = 2.3, W = 1.7; const bar = new THREE.CylinderGeometry(.022, .022, H, 8), L = []; for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) L.push([i * W / 6, s * W], [s * W, i * W / 6]);
		const I = new THREE.InstancedMesh(bar, dark, L.length), M = new THREE.Matrix4(); L.forEach(([x, z], i) => I.setMatrixAt(i, M.makeTranslation(x, H / 2, z))); I.castShadow = true; g.add(I);
		for (const y of [.05, 1.15, H]) for (const s of [-1, 1]) { box(g, W * 2 + .08, .07, .07, dark, 0, y, s * W); box(g, .07, .07, W * 2 + .08, dark, s * W, y, 0); }
		const cv = document.createElement('canvas'); cv.width = 512; cv.height = 96; const q = cv.getContext('2d'); q.fillStyle = '#14408a'; q.fillRect(0, 0, 512, 96); q.fillStyle = '#ffd23a'; q.fillRect(0, 84, 512, 12); q.fillStyle = '#fff'; q.textAlign = 'center'; q.font = '800 52px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText('응애경찰 유치장', 256, 60); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .35 });
		for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(2.6, .49), sign); o.position.set(0, H + .3, s * (W + .05)); if (s < 0) o.rotation.y = Math.PI; g.add(o); } box(g, 2.7, .55, W * 2 + .06, blue, 0, H + .3, 0).castShadow = true;
		g.userData.lamp = [[-.5, 0xff2020], [.5, 0x2040ff]].map(([x, col]) => box(g, .5, .16, .3, mat(col, { emissive: col, transparent: true, opacity: .9 }), x, H + .66, 0)); return g;
	}
	const wipe = o => { if (!o) return; c.scene.remove(o); o.traverse(q => { if (!q.isMesh) return; q.geometry.dispose(); for (const a of [q.material].flat()) { a.map?.dispose(); a.dispose(); } }); };
	function draw(g) {
		const live = g.ph === 'ready' || g.ph === 'head' || g.ph === 'run', C = g.c, full = bits(C.m) >= goal(g), rob = m?.rob && !m.caught;
		if (live && !bags.length) bags = C.l.map(q => { const o = money(); o.position.set(...q); o.userData.key = q; o.rotation.y = q[0]; c.scene.add(o); return o; });
		if (bags.length && (!live || bags[0].userData.key[0] !== C.l[0][0])) { bags.forEach(wipe); bags = []; } bags.forEach((o, i) => { o.visible = !(C.m >> i & 1); });
		if (live && robs(g).length > 1 && !cage) { cage = jail(); cage.position.set(...C.j); const q = foot(C.j[0], C.j[2]); cage.rotation.y = Math.atan2(q.dx, q.dz) + Math.PI / 2; cage.userData.key = C.j[0]; c.scene.add(cage); }
		if (cage && (!live || cage.userData.key !== C.j[0])) { wipe(cage); cage = null; } if (cage) cage.userData.lamp.forEach((o, i) => { o.material.emissiveIntensity = (game.time * 3 | 0) % 2 === i ? 6 : .4; });
		if (!live || !m || m.going) return; if (rob && !full) C.l.forEach((q, i) => { if (!(C.m >> i & 1)) k.mark('c' + i, q[0], q[2], 0xffd23a, q[1]); }); else if (rob) k.mark('ce', C.e[0], C.e[2], 0x5dff9a, C.e[1]);
		if (rob && C.jail.length) k.mark('cj', C.j[0], C.j[2], 0x6ab0ff, C.j[1]);
		if (full && !m.van && m.r === C.r) { const q = lane(C.e, 0), V = c.VEHICLES.van, v = m.van = new c.Car('van', '#23262b', q.x, q.z, q.a, {}); v.owned = v.modeCar = true; v.pos.y = q.y; v.hand = true; v.sync(); } // the getaway van waits there
	}
	function news(g) { // what changed since the last look; true: said
		const C = g.c, s = [g.ph, C.r, C.m, C.jail.join()].join('|'); if (s === g.seen) return; const [ph, r, bag, was] = (g.seen || '|||').split('|'), rob = m?.rob; g.seen = s;
		if (g.ph === 'run' && ph !== 'run') { c.toast(rob ? '🚓 경찰이 출동했어요! 멈추면 잡혀요' : '🚓 출동! 도둑을 쫓으세요'); c.sfx(1040); }
		if (+r === C.r && bag !== '' && bits(C.m) > bits(+bag)) { const n = bits(C.m), all = n >= goal(g); if (rob) { c.toast(all ? '💨 다 챙겼어요! 초록 표시로 탈출하세요' : `💰 돈가방 ${n} / ${goal(g)}`); c.sfx(1180); if (all && !m.caught) { c.setWaypoint(null); c.setWaypoint(C.e[0], C.e[2]); } } else if (all) { c.toast('🚨 도둑이 돈가방을 다 챙겼어요! 곧 달아나요!'); c.sfx(520); } }
		if (+r === C.r) { const a = was ? was.split(',') : []; for (const i of C.jail) if (!a.includes(i) && i !== me()) { c.toast(`🚔 ${k.nameOf(i)}님이 잡혔어요`); c.sfx(rob ? 300 : 1180); } for (const i of a) if (!C.jail.includes(i) && i !== me() && (g.ph === 'run' || g.ph === 'head')) c.toast(`🔓 ${k.nameOf(i)}님이 탈옥했어요!`); }
		if (g.ph === 'res' && ph !== 'res') { c.setWaypoint(null); const won = !!C.w === !!isRob(g, me()); c.toast(`${C.w ? '🦹 도둑이 탈출했어요' : '👮 경찰이 막았어요'} · ${won ? '이겼어요!' : '졌어요'}${C.r < ROUNDS ? ' · 이제 편을 바꿔요' : ''}`); c.sfx(won ? 1320 : 260); }
	}
	const clock = t => { const s = Math.max(0, Math.ceil(t)); return `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`; };
	function line(g) {
		const C = g.c, n = bits(C.m), all = goal(g), rob = isRob(g, me()), role = rob ? '🦹 도둑' : '👮 경찰';
		if (g.ph === 'ready') return `${role} · ${C.r}판 · ${C.at} · 곧 시작해요`; if (g.ph === 'res') return `${C.w ? '🦹 도둑' : '👮 경찰'} 승리 · 우리 팀 ${C.pt[g.mine]} : ${C.pt[1 - g.mine]}`; if (g.ph !== 'head' && g.ph !== 'run' || !m) return '';
		const time = clock(g.t), q = k.at();
		if (!rob) { if (g.ph === 'head') return `${role} · ${Math.max(1, Math.ceil(g.t))}초 뒤 출동`; let b = null; for (const p of pings.values()) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (!b || d < b) b = d; } return `${role} · ${time} · 💰 ${n}/${all} · ${b == null ? '도둑을 찾는 중' : `도둑 ${b < 1000 ? Math.round(b / 10) * 10 + 'm' : (b / 1000).toFixed(1) + 'km'} · 옆에 붙어 멈춰 세우세요`}`; }
		if (m.caught) return `🚔 유치장 · ${time} · 남은 도둑이 앞에 3초 서 있으면 풀려나요`; if (m.out) return '🏁 탈출했어요';
		if (m.prog > .15) return `🚨 체포되는 중 ${Math.round(m.prog / CATCH * 100)}% · 움직이세요!`; if (m.free > 0) return `🔓 문을 여는 중 ${Math.round(m.free / FREE * 100)}%`;
		return `${role} · ${g.ph === 'head' ? `경찰 출동까지 ${Math.max(1, Math.ceil(g.t))}초` : time} · 💰 ${n}/${all} · ${n >= all ? '초록 표시로 탈출!' : '노란 표시의 돈가방으로'}`;
	}
	function icons(g) {
		const C = g.c, out = [], live = g.ph === 'head' || g.ph === 'run'; if (!live || !m) return out; const full = bits(C.m) >= goal(g);
		if (!full) C.l.forEach((q, i) => { if (!(C.m >> i & 1)) out.push({ x: q[0], z: q[2], col: '#ffd23a', label: '돈가방', r: 8 }); }); else if (m.rob) out.push({ x: C.e[0], z: C.e[2], col: '#5dff9a', label: '탈출', r: 9 });
		if (robs(g).length > 1) out.push({ x: C.j[0], z: C.j[2], col: COP, label: '유치장', r: 7 });
		if (!m.rob) for (const p of pings.values()) out.push({ x: p.x, z: p.z, col: ROB, label: '🦹 ' + p.name, r: 9, area: p.close ? 0 : 45 }); return out;
	}
	const foe = (g, id) => !m?.rob && isRob(g, id), playing = (g, r) => on(g) && g.ph !== 'done' && g.who.some(w => w[0] === r.id);
	return {
		begin, decide, tick, draw, news, line, icons, onFree,
		off() { if (!m && !bags.length && !cage) return; giveBack(m?.car); giveBack(m?.van); m = null; pings.clear(); bags.forEach(wipe); bags = []; wipe(cage); cage = null; },
		report: g => ({ g: g.id, r: g.c.r, m: m?.r === g.c.r ? m.mask : 0, b: m?.r === g.c.r && m.caught ? 1 : 0, w: m?.r === g.c.r && m.out ? 1 : 0 }),
		mate: r => playing(G(), r), // nobody of the game is hurt by another of it
		hidden: r => { const g = G(); return playing(g, r) && foe(g, r.id) && g.ph !== 'res'; }, // the police only have their radar
		tint: r => { const g = G(); return playing(g, r) ? isRob(g, r.id) ? ROB : COP : null; },
		tag: r => { const g = G(); return playing(g, r) ? { text: (isRob(g, r.id) ? '🦹 ' : '👮 ') + r.name, color: isRob(g, r.id) ? ROB : COP, range: foe(g, r.id) ? SEEN : 260 } : null; },
		get my() { return m; }, pings,
	};
}
