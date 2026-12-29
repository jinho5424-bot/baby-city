// Goals that one player cannot reach alone. All start on the street: whoever stands in the ring of light calls the others on the server,
// and with two or more in the ring anybody may start.
//   vault  「쌍둥이 금고」 in 여의도: two locks a street apart must be held at the same time, then one carries the gold and the others keep the
//          police away; it only counts when two of the group are at the end
//   chase  「서울 경찰과 도둑」 at 서울역: robbers and police all over town, two rounds with the sides swapped: chase.js
//   bag    「돈가방 쟁탈전」 in 잠실: two teams, one bag; bring it to the own base. Touching the one who has it takes it away
// One player's game (the host) decides, from where everybody is; it sends the whole state twice a second, so a lost message does no harm.
// Everybody else only draws that state and reports once a second how he is (cops near, indoors, in the air). If the host goes, the first of
// those left takes over. Money is paid by each game to its own player.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { near, foot } from './hoods.js';
import { dayOf } from './daily.js';
import { createChase, readChase, PRIZE } from './chase.js';

export const VAULT = 600000, WIN = 50000, DRAW = 30000, LOSS = 15000, GOALS = 3, FULL = 3; // for each player; points to win; matches a day at the full prize
const RING = 9, BEAT = 1, SEND = .5, GONE = 8, HOLD = 10, LOCK = 5, KEEP = 60, MATCH = 300, LONG = 900, MOST = 8; // seconds: both locks held (metres round a lock: passers-by push one about), one match, one robbery
const uid = () => Math.random().toString(36).slice(2, 10), num = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : a, text = (v, n) => String(v ?? '').replace(/[<>&"'`]/g, '').slice(0, n);
const TEAM = [['빨강', '#ff5a4a', 0xff4a3a], ['파랑', '#5aa0ff', 0x3a8aff]];

export function createTogether(c) {
	const { S, game, online, fmt } = c, me = () => online.id;
	let G = null, asked = -1e9, sendT = 0, beatT = 0, places = null; const calls = new Map(), said = new Map(); // G: the state all share; said: player -> his last report
	const at = () => { const p = c.player(); return game.inside?.back || (p.car ? p.car.pos : p.pos); };
	const where = () => {
		if (places || !SE.S.ready) return places; const v = near('여의나루', -150, 60), b = near('잠실', -600, 200); if (!v || !b) return null; const h = near('서울', 70, 60);
		// the locks: along the street to both sides; the bases: the same, further
		const along = (q, d) => { const s = foot(q.x + q.dx * d, q.z + q.dz * d); return { x: s.x, z: s.z, y: s.y }; }; return places = { vault: { x: v.x, z: v.z, y: v.y, locks: [along(v, 110), along(v, -110)] }, bag: { x: b.x, z: b.z, y: b.y, bases: [along(b, 260), along(b, -260)] }, ...h && { chase: { x: h.x, z: h.z, y: h.y } } };
	};
	const KIND = { vault: { e: '🏦', name: '쌍둥이 금고', sub: `두 명 이상 · 한 사람마다 ${fmt(VAULT)}` }, bag: { e: '💼', name: '돈가방 쟁탈전', sub: `두 명 이상 팀 대결 · 이기면 ${fmt(WIN)}` }, chase: { e: '🚓', name: '서울 경찰과 도둑', sub: `두 명 이상 팀 대결 · 이기면 ${fmt(PRIZE[0])}` } }, AT = { vault: '여의도', bag: '잠실', chase: '서울역' };
	const chase = createChase(Object.assign(Object.create(null), { c, me, said, emit: m => online.emit(m), state: () => G, people: () => people(), at: () => at(), nameOf: id => nameOf(id), report: () => report(), mark: (...a) => mark(...a) }));
	const today = () => { const d = dayOf(), t = S.team && typeof S.team === 'object' ? S.team : S.team = {}; if (t.day !== d) { t.day = d; t.n = 0; t.c = 0; } return t; };

	// ---------------------------------------------------------------- who is where
	const people = () => { const L = [{ id: me(), name: online.name, x: at().x, z: at().z, y: at().y, car: !!c.player().car, ...mine() }]; for (const r of online.remotes()) { const s = said.get(r.id); L.push({ id: r.id, name: r.name, x: r.tgt.x, z: r.tgt.z, y: r.tgt.y, car: !!r.car, dead: !!r.s?.d, cops: !!s?.cops, off: !!s?.off || !!r.air, air: !!r.air || r.s?.as?.[4] & 1 }); } return L; };
	const mine = () => { const p = c.player(), q = at(); return { dead: !!p.dead, cops: c.copsNear(KEEP), off: !!game.inside || !!game.ride || q.y > c.groundY(q.x, q.z) + 7 }; }; // off: cannot carry anything there
	const inRing = (kind, L = people()) => { const q = where()[kind]; return !q ? [] : L.filter(p => !p.dead && Math.hypot(p.x - q.x, p.z - q.z) < RING); };
	const host = () => !!G && G.host === me(), member = id => !!G && G.who.some(w => w[0] === id), team = id => G.who.find(w => w[0] === id)?.[2] ?? 0, nameOf = id => id === me() ? '나' : text(G.who.find(w => w[0] === id)?.[1], 12);

	// ---------------------------------------------------------------- calling and starting
	function call(kind) { if (game.time - asked < 45) { c.toast(`${KIND[kind].e} 조금 전에 불렀어요 · 한 명만 더 오면 시작할 수 있어요`); return; } asked = game.time; online.emit({ t: 'tgask', k: kind }); c.toast(`${KIND[kind].e} 같은 서버의 ${online.remotes().length}명에게 알렸어요`); c.sfx(880); }
	function start(kind) {
		const why = c.blocked(); if (why) { c.toast(why); return; } const W = where()[kind], L = inRing(kind).slice(0, MOST); if (L.length < 2) { call(kind); return; }
		const who = L.map((p, i) => [p.id, text(p.name, 12), i % 2]); G = { id: uid(), k: kind, host: me(), who, ph: 'go', t: 4, n: 1, sc: [0, 0], p: 0, by: null, x: W.x, z: W.z, im: 0 }; if (kind === 'vault') { G.ph = 'lock'; G.t = LONG; G.to = drop(W); } if (kind === 'chase' && !chase.begin(G)) { G = null; c.toast('🚓 지금은 시작할 수 없어요 · 잠시 뒤에 다시 해 보세요'); return; } begun(); send();
	}
	function drop(W) { for (let i = 0; i < 30; i++) { const a = Math.random() * 6.283, d = 1700 + Math.random() * 900, q = foot(W.x + Math.sin(a) * d, W.z + Math.cos(a) * d), r = Math.hypot(q.x - W.x, q.z - W.z); if (r > 1400 && r < 3000) return [Math.round(q.x), Math.round(q.z)]; } const [x, z] = [W.x + 1800, W.z]; return [x, z]; }
	function begun() { G.heard = performance.now(); G.seen = ''; G.mine = team(me()); c.setWaypoint(null); if (G.k === 'chase') { c.closePhone?.(); return; } c.toast(G.k === 'vault' ? '🏦 자물쇠 두 개를 동시에 붙잡으세요! 한 곳에 한 명씩!' : `💼 나는 ${TEAM[G.mine][0]} 팀! 가방을 우리 기지로 가져가세요`); c.sfx(1040); }
	const pack = () => { const { id, k, host, who, ph, t, n, sc, p, by, x, z, im, to, end, c } = G; return { c, id, k, host, who, ph, t: Math.round(t * 10) / 10, n, sc, p: Math.round(p * 100) / 100, by, x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, im: im > 0 ? 1 : 0, to, end }; };
	const send = () => { sendT = SEND; online.emit({ t: 'tg', g: pack() }); };

	// ---------------------------------------------------------------- the network
	function read(m) { // what comes from others is checked before it is used
		const g = m.g; if (!g || typeof g.id !== 'string' || g.id.length > 12 || !KIND[g.k] || !Array.isArray(g.who) || g.who.length < 1 || g.who.length > MOST || !['go', 'lock', 'gold', 'play', 'done', 'ready', 'head', 'run', 'res'].includes(g.ph) || !where()?.[g.k]) return null; const W = where()[g.k], far = v => Math.abs(v) < 6000;
		const who = g.who.filter(w => Array.isArray(w) && typeof w[0] === 'string').map(w => [w[0].slice(0, 12), text(w[1], 12), w[2] ? 1 : 0]), x = +g.x, z = +g.z; if (!Number.isFinite(x) || !Number.isFinite(z) || !far(x - W.x) || !far(z - W.z)) return null;
		const to = Array.isArray(g.to) && far(g.to[0] - W.x) && far(g.to[1] - W.z) ? [+g.to[0], +g.to[1]] : undefined; if (g.k === 'vault' && !to) return null; const c = g.k === 'chase' ? readChase(g.c, who.map(w => w[0])) : undefined; if (c === null) return null;
		return { id: g.id, k: g.k, host: m.i, who, ph: g.ph, t: num(g.t, -1, LONG), n: num(g.n, 0, 1e6), sc: [num(g.sc?.[0], 0, GOALS), num(g.sc?.[1], 0, GOALS)], p: num(g.p, 0, 1), by: typeof g.by === 'string' && who.some(w => w[0] === g.by) ? g.by : null, x, z, im: g.im ? 1 : 0, to, end: num(g.end, -2, 2), c };
	}
	function onEvent(m) {
		if (typeof m.t !== 'string' || !m.t.startsWith('tg')) return false; const r = online.remotes().find(r => r.id === m.i); if (!r) return true;
		if (m.t === 'tgask') { if (!KIND[m.k] || game.time - (calls.get(m.i) ?? -1e9) < 30) return true; calls.set(m.i, game.time); const K = KIND[m.k], s = `${K.e} ${text(m.n, 12)}님이 같이 할 사람을 찾아요 · 「${K.name}」`; c.chat(s + ' · 폰 > 할 거리에서 길 안내'); if (!G) { c.toast(s); c.sfx(990); } return true; }
		if (m.t === 'tgme') { if (G && member(m.i)) said.set(m.i, { cops: !!m.c, off: !!m.o, t: performance.now(), ...m.k && { g: m.k.g, r: +m.k.r, m: m.k.m & 31, b: !!m.k.b, w: !!m.k.w } }); return true; }
		if (m.t === 'tgfree') { if (G?.k === 'chase' && m.id === G.id && member(m.i)) chase.onFree(G, m.i, m.r); return true; }
		if (m.t === 'tgout') { if (host() && m.id === G.id) out(m.i); return true; }
		if (m.t !== 'tg') return true; const g = read(m); if (!g || !g.who.some(w => w[0] === me())) { if (G && g?.id === G.id && !host()) stop('같이 하던 판에서 빠졌어요'); return true; }
		if (!G) { if (g.ph === 'done' || g.id === last || c.busy() || c.player().dead || Math.hypot(at().x - where()[g.k].x, at().z - where()[g.k].z) > 60) { if (g.id !== last && g.ph !== 'done') online.emit({ t: 'tgout', id: g.id }); return true; } G = g; begun(); return true; } // only somebody who stood in the ring is taken along
		if (g.id !== G.id || g.n < G.n || host() && m.i > me()) return true; const { heard, seen, mine: t } = G; G = { ...g, seen, mine: t, heard: performance.now() }; return true;
	}
	function out(id) { G.who = G.who.filter(w => w[0] !== id); if (G.by === id) G.by = null; G.n++; send(); }

	// ---------------------------------------------------------------- the host's part
	function decide(dt) {
		const W = where()[G.k], all = people(), L = all.filter(p => member(p.id)), close = (p, q, r) => !p.dead && Math.hypot(p.x - q.x, p.z - q.z) < r; for (const w of [...G.who]) if (!all.some(p => p.id === w[0])) out(w[0]);
		G.t -= dt; G.im = Math.max(0, G.im - dt); const was = G.ph + G.by + G.sc, own = L.find(p => p.id === G.by);
		if (G.k === 'vault') {
			if (G.ph !== 'done' && G.who.length < 2) end(-1); else if (G.ph !== 'done' && G.t < 0) end(-1);
			else if (G.ph === 'lock') { const n = W.locks.filter(q => L.some(p => !p.car && !p.off && close(p, q, LOCK))).length; G.on = n; G.p = num(G.p + (n === 2 ? dt / HOLD : n ? 0 : -dt / 30), 0, 1); if (G.p >= 1) { G.ph = 'gold'; G.x = W.x; G.z = W.z; } }
			else if (G.ph === 'gold') { carry(L, own); if (own && close(own, { x: G.to[0], z: G.to[1] }, 14) && !own.cops && L.filter(p => close(p, { x: G.to[0], z: G.to[1] }, 30)).length > 1) end(1); }
		} else if (G.k === 'chase') { const q = chase.decide(G, dt, L); if (q.out) { c.chat(`🚓 ${nameOf(q.out)}님의 게임이 예전 버전이라 빠졌어요 · 새로고침하면 같이 할 수 있어요`); out(q.out); return; } if (q.news) { G.n++; send(); } }
		else {
			if (G.ph === 'go' && G.t < 0) { G.ph = 'play'; G.t = MATCH; G.im = 0; }
			else if (G.ph === 'play') {
				if (!G.who.some(w => !w[2]) || !G.who.some(w => w[2])) end(-1); else if (G.t < 0) end(G.sc[0] === G.sc[1] ? 2 : G.sc[0] > G.sc[1] ? 0 : 1);
				else { carry(L, own); if (own && G.by === own.id && close(own, W.bases[team(own.id)], 8)) { const s = team(own.id); G.sc = G.sc.map((v, i) => v + (i === s)); G.by = null; G.x = W.x; G.z = W.z; G.im = 3; if (G.sc[s] >= GOALS) end(s); } }
			}
		}
		if (was !== G.ph + G.by + G.sc) G.n++, send(); else if ((sendT -= dt) < 0) { G.n++; send(); }
		if (G.ph === 'done' && G.t < -4) { last = G.id; G = null; hide(); }
	}
	function carry(L, own) { // who has the bag now
		if (own) { G.x = own.x; G.z = own.z; if (own.dead || own.off) { G.by = null; G.im = 1; const q = own.off ? foot(own.x, own.z) : own; G.x = q.x; G.z = q.z; return; } if (G.k === 'bag' && !G.im) { const th = L.find(p => !p.dead && !p.off && team(p.id) !== team(own.id) && Math.hypot(p.x - own.x, p.z - own.z) < (p.car || own.car ? 5.2 : 2.4)); if (th) { G.by = th.id; G.im = 2.5; } } return; }
		if (G.im) return; let b = null, bd = 1e9; for (const p of L) { const d = Math.hypot(p.x - G.x, p.z - G.z); if (!p.dead && !p.off && d < (p.car ? 5 : 2.6) && d < bd) { b = p; bd = d; } } if (b) { G.by = b.id; G.im = 2.5; }
	}
	function end(r) { G.ph = 'done'; G.end = r; G.t = 0; }
	let last = '', alarm = ''; // the robbery whose alarm has rung; the police only come when the vault opens, nobody can defend himself while holding a lock

	// ---------------------------------------------------------------- what one sees
	let bag = null, posts = []; const mk = {};
	const mark = (k, x, z, col, y) => { const m = mk[k] ||= c.marker(x, 0, z, col); m.group.position.set(x, y ?? c.groundY(x, z), z); m.group.visible = true; m.used = true; if (m.col !== col) { m.col = col; m.beamMat.color.setHex(col); m.ring.material.color.setHex(col); } };
	function hide() { for (const k in mk) mk[k].group.visible = false; if (bag) bag.visible = false; for (const p of posts) p.visible = false; }
	function draw() {
		for (const k in mk) mk[k].used = false; const W = where(); if (!W) return;
		if (!G) for (const k in KIND) { if (online.on && W[k] && Math.hypot(at().x - W[k].x, at().z - W[k].z) < 1500) mark('ring' + k, W[k].x, W[k].z, 0x5dff9a); }
		else if (G.k === 'chase') chase.draw(G);
		else if (G.ph === 'lock') W.vault.locks.forEach((q, i) => mark('a' + i, q.x, q.z, 0xffd23a)); else if (G.ph !== 'done') { if (G.k === 'bag') W.bag.bases.forEach((q, i) => mark('a' + i, q.x, q.z, TEAM[i][2])); else mark('a0', ...G.to, 0xd23cff); if (G.by !== me()) { const o = G.by && online.remotes().find(r => r.id === G.by); mark('bag', o ? o.pos.x : G.x, o ? o.pos.z : G.z, 0xffd23a); } }
		for (const k in mk) if (!mk[k].used) mk[k].group.visible = false;
		const show = G && G.k !== 'chase' && (G.ph === 'gold' || G.ph === 'play'); if (show && !bag) { bag = new THREE.Group(); const m = new THREE.MeshStandardMaterial({ color: 0x3a2a18, roughness: .8 }), y = new THREE.MeshStandardMaterial({ color: 0xffc83a, roughness: .3, metalness: .8, emissive: 0x6a4a00 }), add = (g, q, x, h, z) => { const o = new THREE.Mesh(g, q); o.position.set(x, h, z); o.castShadow = true; bag.add(o); }; add(new THREE.BoxGeometry(.78, .42, .4), m, 0, .21, 0); add(new THREE.TorusGeometry(.16, .025, 6, 16, Math.PI), m, 0, .42, 0); for (const x of [-.2, 0, .2]) add(new THREE.BoxGeometry(.15, .08, .3), y, x, .44, 0); c.scene.add(bag); }
		if (bag) { bag.visible = !!show; if (show) { const o = G.by === me() ? { pos: c.player().car?.pos || c.player().pos, car: c.player().car } : G.by && online.remotes().find(r => r.id === G.by); if (o) bag.position.set(o.pos.x, o.pos.y + (o.car ? (o.car.V?.H || 1.5) + 1.1 : 2.8), o.pos.z); else bag.position.set(G.x, c.groundY(G.x, G.z) + .1 + Math.abs(Math.sin(game.time * 2)) * .2, G.z); bag.rotation.y = game.time; } }
		const lock = G?.ph === 'lock'; if (lock && !posts.length) posts = W.vault.locks.map(q => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(.7, 1.15, .5), new THREE.MeshStandardMaterial({ color: 0x3a4248, roughness: .4, metalness: .7 })), b = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .08, 20), new THREE.MeshStandardMaterial({ color: 0xffc83a, metalness: .8, roughness: .3 })); a.position.y = .575; b.position.set(0, .8, .27); b.rotation.x = Math.PI / 2; a.castShadow = true; g.add(a, b); g.position.set(q.x + .9, c.groundY(q.x + .9, q.z), q.z); c.scene.add(g); return g; }); for (const p of posts) p.visible = lock;
	}
	function news() { // what changed since the last look: words, stars, money
		if (G.k === 'chase' && G.ph !== 'done') { chase.news(G); return; }
		const s = [G.ph, G.by, G.sc.join()].join('|'); if (s === G.seen) return; const [ph, by, sc] = (G.seen || '||').split('|'), first = !G.seen; G.seen = s;
		if (G.ph === 'gold' && ph !== 'gold') { c.crime(Math.max(0, 5 - game.wanted)); c.toast('🏦 금고가 열렸어요! 가운데 금괴 가방을 들고 보라색 표시까지!'); c.sfx(1320); c.setWaypoint(null); c.setWaypoint(...G.to); }
		if (G.ph === 'play' && ph !== 'play') { c.toast('💼 시작! 가방을 잡으세요'); c.sfx(1040); }
		if (!first && G.k !== 'chase' && G.sc.join() !== sc) { c.toast(`💼 ${TEAM[0][0]} ${G.sc[0]} : ${G.sc[1]} ${TEAM[1][0]}`); c.sfx(1180); }
		else if (G.by && G.by !== by && (G.ph === 'gold' || G.ph === 'play')) { const a = nameOf(G.by); c.toast(G.by === me() ? '💼 내가 가방을 들었어요!' : `💼 ${a}님이 가방을 들었어요${G.k === 'bag' ? team(G.by) === G.mine ? ' · 지켜 주세요' : ' · 부딪쳐서 뺏으세요' : ' · 지켜 주세요'}`); c.sfx(G.by === me() ? 1180 : 760); }
		if (G.ph === 'done' && ph !== 'done') {
			c.setWaypoint(null); if (G.k === 'vault') { if (G.end === 1) { S.cash += VAULT; S.twin = (S.twin || 0) + 1; c.did('heist'); c.toast(`🏦 함께 성공! 한 사람마다 +${fmt(VAULT)}`); c.sfx(1560); c.save(); } else c.toast('🏦 실패 · 혼자 남았거나 시간이 다 됐어요'); }
			else if (G.end === -1) c.toast(`${KIND[G.k].e} 상대 팀이 없어서 끝났어요`); else if (G.k === 'chase') { const t = today(), v = PRIZE[G.end === 2 ? 1 : G.end === G.mine ? 0 : 2] * ((t.c || 0) < FULL ? 1 : .2); t.c = (t.c || 0) + 1; S.cash += v; c.toast(`🚓 ${G.end === 2 ? '비겼어요' : G.end === G.mine ? '우리 팀 최종 승리!' : '졌어요'} · ${G.c.pt[G.mine]} : ${G.c.pt[1 - G.mine]} · +${fmt(v)}`); c.sfx(G.end === G.mine ? 1560 : 520); c.save(); } else { const t = today(), v = (G.end === 2 ? DRAW : G.end === G.mine ? WIN : LOSS) * (t.n < FULL ? 1 : .2); t.n++; S.cash += v; c.toast(`💼 ${G.end === 2 ? '비겼어요' : G.end === G.mine ? '우리 팀 승리!' : '졌어요'} · +${fmt(v)}`); c.sfx(G.end === G.mine ? 1560 : 520); c.save(); }
		}
	}
	function stop(msg) { if (!G) return; const g = G; G = null; last = g.id; hide(); c.setWaypoint(null); if (g.ph !== 'done') { if (g.host === me() && g.who.length > 1) { const n = g.who.filter(w => w[0] !== me()); G = { ...g, who: n, n: g.n + 1, by: g.by === me() ? null : g.by }; const p = pack(); G = null; online.emit({ t: 'tg', g: p }); } online.emit({ t: 'tgout', id: g.id }); } if (msg) c.toast(msg); }

	const report = () => { beatT = BEAT; const q = mine(); online.emit({ t: 'tgme', c: q.cops ? 1 : 0, o: q.off ? 1 : 0, ...G?.k === 'chase' && { k: chase.report(G) } }); };
	// every frame, also while a window is open: the others go on playing
	function frame(dt) {
		if (G?.k !== 'chase' || G.ph === 'done' || !online.on) chase.off();
		if (!online.on) { if (G) { G = null; hide(); c.toast('🌐 연결이 끊겨서 끝났어요'); } else if (Object.keys(mk).length) hide(); return; }
		if (G) {
			if ((beatT -= dt) < 0) report();
			if (host()) decide(dt); else { G.t -= dt; if (performance.now() - G.heard > GONE * 1000) { if (G.ph === 'done') { last = G.id; G = null; hide(); return; } const ids = online.remotes().map(r => r.id), rest = G.who.map(w => w[0]).filter(i => i !== G.host && (i === me() || ids.includes(i))).sort(); if (rest[0] === me()) { const old = G.host; G.host = me(); out(old); c.chat('🤝 진행하던 사람이 나가서 이어받았어요'); } else if (performance.now() - G.heard > GONE * 3000) { stop('연결이 끊겨서 끝났어요'); return; } } else if (G.ph === 'done' && G.t < -5) { last = G.id; G = null; hide(); return; } }
			if (G?.ph === 'lock' && G.p >= .5 && alarm !== G.id) { alarm = G.id; c.toast('🚨 경보가 울렸어요! 금고가 열리면 경찰이 몰려와요!'); c.sfx(520); }
			if (G?.k === 'chase' && G.ph !== 'done') chase.tick(G, dt);
			if (G) news();
		}
		draw();
	}
	function line() {
		if (!G) return ''; if (G.k === 'chase') return chase.line(G); const t = Math.max(0, Math.ceil(G.t)), clock = `${t / 60 | 0}:${String(t % 60).padStart(2, '0')}`;
		if (G.k === 'vault') { if (G.ph === 'lock') { const W = where().vault.locks, L = people().filter(p => member(p.id)), on = W.map(q => L.some(p => !p.dead && !p.car && Math.hypot(p.x - q.x, p.z - q.z) < LOCK)); return `🏦 자물쇠 ${on.map(v => v ? '🟢' : '⚪').join('')} ${Math.round(G.p * 100)}% · 두 곳을 동시에 붙잡으세요 · ${clock}`; } if (G.ph === 'gold') { const d = Math.hypot(at().x - G.to[0], at().z - G.to[1]); return !G.by ? `🏦 금괴 가방을 주우세요 · ${clock}` : d < 30 ? c.copsNear(KEEP) ? '🚨 추격을 떼어내야 끝나요' : '🏦 두 명이 모이면 끝나요' : `🏦 ${G.by === me() ? '가방을 옮기는 중' : `${nameOf(G.by)}님을 지키는 중`} · ${(d / 1000).toFixed(1)}km · ${clock}`; } return ''; }
		if (G.ph === 'go') return `💼 ${TEAM[G.mine][0]} 팀 · ${Math.max(1, t)}`; if (G.ph !== 'play') return ''; return `💼 ${TEAM[0][0]} ${G.sc[0]} : ${G.sc[1]} ${TEAM[1][0]} · ${clock} · ${G.by === me() ? `우리 기지(${TEAM[G.mine][0]})로!` : G.by ? team(G.by) === G.mine ? `${nameOf(G.by)}님을 지켜요` : `${nameOf(G.by)}님에게서 뺏어요` : '가방을 잡으세요'}`;
	}
	return {
		frame, onEvent, line, get on() { return !!G; }, get hot() { return !!G && G.k === 'vault' && (G.ph === 'gold' || G.ph === 'lock'); }, chase, get quiet() { return G?.k === 'chase' && G.ph !== 'done'; }, stop: () => stop(), get state() { return G; }, where, begin: start,
		prompt() {
			const W = where(); if (!W) return ''; const p = c.player(), q0 = at(); if (G) return ''; for (const k in KIND) { const q = W[k]; if (!q || Math.hypot(q0.x - q.x, q0.z - q.z) > RING || p.car && Math.abs(p.car.vf) > 6) continue; if (!online.on) return `${KIND[k].e} ${KIND[k].name} · 온라인에서 두 명 이상 모이면 할 수 있어요`; const n = inRing(k).length;
				if (c.pressed.has('r')) { c.pressed.delete('r'); start(k); return ''; } return n > 1 ? `<kbd>R</kbd> ${KIND[k].name} 시작 · ${n}명 모였어요` : `<kbd>R</kbd> 같이 할 친구 부르기 · ${KIND[k].name} (1/2명)`; } return '';
		},
		icons() { const W = where(); if (!W) return []; if (!G) return Object.entries(KIND).filter(([k]) => W[k]).map(([k, K]) => ({ x: W[k].x, z: W[k].z, col: '#5dff9a', label: `${K.e} ${K.name}`, r: 7 })); if (G.ph === 'lock') return W.vault.locks.map((q, i) => ({ x: q.x, z: q.z, col: '#ffd23a', label: `자물쇠 ${i + 1}`, r: 8 })); if (G.ph === 'done') return []; if (G.k === 'chase') return chase.icons(G); const o = G.by && G.by !== me() && online.remotes().find(r => r.id === G.by); return [...G.k === 'bag' ? W.bag.bases.map((q, i) => ({ x: q.x, z: q.z, col: TEAM[i][1], label: `${TEAM[i][0]} 기지`, r: 9 })) : [{ x: G.to[0], z: G.to[1], col: '#d23cff', label: '도착지', r: 9 }], ...G.by === me() ? [] : [{ x: o ? o.pos.x : G.x, z: o ? o.pos.z : G.z, col: '#ffd23a', label: '가방', r: 8 }]]; },
		todo: () => { const W = where(); return W ? Object.entries(KIND).filter(([k]) => W[k]).map(([k, K]) => [`${K.e} ${K.name}`, `${AT[k]} · ${K.sub}`, W[k]]) : []; },
	};
}
