// The boss raid. Every stage has a boss of its own (철옹 in bosskit.js, 너울 in boss2.js ...). What they share is here: while the four weak points run, the
// armour stops nearly everything; once they are broken the gate opens for a while and the big core can be hurt. Three phases, each with
// more attacks, and flying guards (서슬). A boss (a KIND) brings its shape, how it moves, what can be hit and its own attacks:
// { name, suit, words, node, bodyR, nodeR, coreR, make(), pos(R, v), balls(R, M, f), show(M, R, dt, A), think?(A, dt), move?(A, dt), pick(A, q), run?(A, o), phase?(A) }.
// Offline a raid is started by hand (beacon, phone, admin panel). Online one comes by itself every EVERY seconds: one player's game (the owner)
// runs its brain and sends snapshots and "casts" (attacks); the others show the same and report the damage they deal, as in mobs.js. If the owner goes quiet,
// somebody else takes over with a higher epoch, so there is never more than one boss on a server.
// Nobody loses anything here: owned cars and things are never touched, and all of it is gone when the raid is over.
import * as THREE from 'three';
import { solidsNear, groundY, raySolids } from './world.js';
import { SEOUL, famous, placeName, siteNear, fetchLand, sheltered, streetLevel, onLevel, inSeoul } from './bossseoul.js'; // where it stands in Seoul
import { NODES0 as NODES, RX, RZ, neighbors } from './land.js';
import { FORT, makeGuardKit, createRaidFx } from './bosskit.js';
import { RAY } from './boss2.js';
import { WYRM } from './boss3.js';
import { BELL } from './boss4.js';
import { NIGHT } from './boss5.js';
import { SUITS } from './custom.js';

const V3 = THREE.Vector3, R0 = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), r1 = v => Math.round(v * 10) / 10, r3 = v => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- everything that sets how hard it is, in one place
export const GUARD = '서슬';
const josa = (w, a, b) => w + ((w.charCodeAt(w.length - 1) - 0xAC00) % 28 ? a : b); // 철옹이, 이무쇠가
const EVERY = 1200, NOTICE = 30, BAN = 3600;     // online: seconds between two raids, how long before one everybody is told, and how long an admin can keep them away
const LEAVE = 90, LONGEST = 780;     // it goes when nobody was near for so long, or after this long in all
const OVER = .05, SPILL = .6, HOLD = 3; // the armour lets through cap damage a second (HOLD seconds' worth at once). Of what is beyond that OVER counts, at most SPILL times cap a second. So no single ultimate ends it, however strong the suit gets
const MORE = { hp: .35, cap: .7 };   // for every further player: more to break, and more damage let through
const SHUT = .04, HULL = .35;        // what hits on the hull count, gate shut and open
// cap: damage a second the armour lets through. The core has as many seconds' worth of it as long says, every knee 3
// hit: how hard it hits; suit: times that for whoever wears 아스트라페, whose plates stop most of it; help: what guns of people without the suit count
// gap: seconds between attacks; guards: how many come in phase 2 and 3; doom: does it load the great blast in phase 3
export const STAGES = [
	{ kind: FORT, name: '맨몸 작전', sub: '슈트 없이도 할 수 있어요', cap: 260, long: 48, hit: .5, suit: 2.2, help: 1, gap: 2.9, guards: [1, 2], guard: 420, doom: false, pay: 100000, open: 18 },
	{ kind: RAY, name: '하늘의 그림자', sub: '아스트라페로 맞서는 첫 단계', cap: 1100, long: 56, hit: 1.1, suit: 7, help: 3, gap: 2, guards: [2, 3], guard: 2200, doom: true, pay: 250000, open: 17 },
	{ kind: WYRM, name: '발밑의 천둥', sub: '방패와 드론이 필요해요', cap: 2300, long: 70, hit: 1.5, suit: 14, help: 6, gap: 1.7, guards: [3, 4], guard: 5200, doom: true, pay: 450000, open: 16 },
	{ kind: BELL, name: '밤을 여는 종', sub: '소리를 보고 피하는 단계', cap: 4600, long: 90, hit: 1.8, suit: 28, help: 12, gap: 1.35, guards: [4, 5], guard: 11000, doom: true, pay: 700000, open: 15 },
	{ kind: NIGHT, name: '마지막 자정', sub: '킬링 모드로 겨우 버티는 단계', cap: 6400, long: 90, hit: 1.9, suit: 21, help: 16, gap: 1.4, guards: [3, 5], guard: 13000, doom: true, pay: 1000000, open: 14 }
];
const LAST = STAGES.length - 1;
const KILLING = 1.8;                 // and in the killing mode, which halves everything again
export const DMG = { shell: 26, bomb: 20, mine: 18, swoop: 30, rocket: 15, beam: 9, stomp: 22, bolt: 6, slash: 17, doom: 95, land: 40 };
const CHANCE = [40, 27, 18, 10, 5];  // online, out of a hundred: how often each stage comes by itself
const AGAIN = .3;                    // of the prize for a stage won before
const hpOf = D => D.cap * D.long, nodeHp = D => D.cap * 3;
const BEACON = { x: 326, z: 99, name: '해오름 광장' }, NEAR = 320, IN = 260, MODEL = 1100;
export const BEACONS = [BEACON, ...SEOUL.filter(q => q.mark).map(q => ({ x: q.mark[0], z: q.mark[1], name: q.name, site: q }))]; // where one is called up by hand; site: where it then comes down
const X0 = -34000, X1 = 4500, Z0 = -33000, Z1 = 4500; // everything that others may send about a place lies in here

const ST = ['warn', 'drop', 'fight', 'leap', 'dying'];

// c: what trips.js gets from main.js, and boom: the explosives' set of effects, hurt(d, shot, from), knock(t), suit(): { on, kill }, tell(key, lines): the assistant says it, noise(...), fxBoom(p, r), wear(on)
export function createBoss(c) {
	const { S, game, online } = c, B = c.boom, mob = c.light, few = n => Math.round(mob ? n * .5 : n), save = () => (S.boss ||= { clear: 0, best: {}, wins: 0 });
	let R = null, M = null, kit = null, fx = null, time = 0, epoch = 0, acts = [], guards = new Map(), hits = new Map(), hitT = 0, sendT = 0, foes = [], bar = null, won = null, lastBoom = 0, sites = null, said = 0, bucket = 0, spill = 0;
	const P = () => c.player(), at = () => { const p = P(); return p.car ? p.car.pos : p.pos; }, D = () => STAGES[R.stage], K = () => STAGES[R.stage].kind, nm = () => K().name, myId = () => online.on ? online.id : 'me', mine = () => !!R && (!online.on || R.owner === online.id);
	const v1 = new V3(), v2 = new V3();
	const km = m => m < 1000 ? `${Math.round(m)}m` : `${(m / 1000).toFixed(1)}km`;
	const posOf = id => { if (id === myId() || id === 'me') return at(); const r = online.on && online.remotes().find(q => q.id === id); return r ? r.pos : null; };
	const alive = () => { const L = P().dead || game.inside || sheltered(at()) ? [] : [myId()]; if (online.on) for (const r of online.remotes()) if (!r.s?.d && !sheltered(r.pos)) L.push(r.id); return L; };
	const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), about = r => R ? alive().filter(id => flat(posOf(id), R) < r) : [], near = () => !!R && flat(at(), R) < NEAR, dist = p => p.distanceTo(c.camera.position);
	const loud = (p, far = 400) => clamp(1 - dist(p) / far, 0, 1);

	// ---------------------------------------------------------------- where it can stand: crossings with nothing tall round them, so that every leg has its street
	function spots() {
		if (sites) return sites; sites = [];
		for (const [i, j] of NODES) { const x = RX[i], z = RZ[j]; if (neighbors(i, j).length < 4 || groundY(x, z) > 1 || groundY(x, z) < -.2) continue; if (solidsNear(x, z, 9.5).some(s => s.h > 7.5 && s.x1 > x - 8.6 && s.x0 < x + 8.6 && s.z1 > z - 8.6 && s.z0 < z + 8.6)) continue; sites.push({ x, z }); }
		return sites;
	}
	const closest = (p, not) => inSeoul(p.x, p.z) ? siteNear(p, not) || not || famous(p) : spots().filter(q => !not || flat(q, not) > 20).sort((a, b) => flat(a, p) - flat(b, p))[0] || { x: 354, z: 122 };
	const PLACES = () => [['near', '내 근처', at()], ...SEOUL.map(q => [q.k, `서울 ${q.name}`, q]), ['plaza', '해오름 광장', BEACON], ['harbor', '하버 병원 앞', { x: 208, z: 95 }], ['south', '남쪽 호텔 거리', { x: 270, z: 304 }], ['east', '하버 경기장', { x: 550, z: 148 }]];
	const placeOf = k => { const q = SEOUL.find(q => q.k === k); return q || closest((PLACES().find(q => q[0] === k) || PLACES().at(-4))[2]); }; // the places in Seoul were looked at one by one, so they are taken as they are

	// ---------------------------------------------------------------- begin and end
	function spawn(stage, site, lead) { // nobody may call up a second one
		if (R) return false; begin({ stage: clamp(stage | 0, 0, LAST), x: site.x, z: site.z }); R.st = 'warn'; R.t = lead; R.owner = online.on ? online.id : 'me'; epoch++; sendT = 0; notice(); return true;
	}
	function begin(q) { const d = STAGES[q.stage]; R = { st: 'warn', t: 0, hp: hpOf(d), nodes: [0, 0, 0, 0].map(() => nodeHp(d)), ph: 1, open: 0, doom: 0, need: 0, age: 0, lone: 0, share: {}, to: null, cd: 2, stomp: 6, dying: 0, y: 0, yaw: 0, deaths: 0, owner: null, last: performance.now(), ...q }; R.g = onLevel(1e4, () => groundY(R.x, R.z)); fetchLand(R); bucket = d.cap * HOLD; acts = []; hits.clear(); won = null; d.kind.begin?.(R); build(); }
	function notice() { const far = Math.round(flat(at(), R)), site = placeName(R); c.toast(`👹 ${Math.max(1, Math.round(R.t))}초 뒤 ${site ? site + '에 ' : ''}${nm()} 강림 · ${R.stage + 1}단계 「${D().name}」${far > 60 ? ` · ${km(far)} · 지도에 표시했어요` : ''}`); c.tone(196, 1.2, 'sawtooth', .05); c.tone(147, 1.4, 'sawtooth', .05); c.tell('raidwarn', [`큰 게 와요. ${josa(nm(), '이에요', '예요')}.`]); }
	function stop(msg) { if (!R) return; const r = R; R = null; ended = epoch; clear(); if (msg && (flat(at(), r) < 900 || !online.on)) c.toast(msg); next = performance.now() + EVERY * 1000; } // the wait for the next one starts here
	function leave(msg = `${josa(nm(), '이', '가')} 물러갔어요`) { if (!R) return; if (online.on) online.sendGame('boss', { t: 'bye', e: epoch, x: msg }); stop(msg); }
	function clear() { for (const a of acts) a.end?.(); acts = []; for (const g of guards.values()) g.o?.removeFromParent(); guards.clear(); M?.free(); M = null; kit?.free(); kit = null; fx?.free(); fx = null; foes = []; if (bar) bar.hidden = true; }

	// ---------------------------------------------------------------- what can be hit. These stand beside the people in the lists of the weapons: { foe: true, pos, r: how big, hp, maxHp }
	const foe = (part, r, name, o = {}) => ({ foe: true, part, pos: new V3(0, -99, 0), vel: new V3(), r, name, hp: 1, maxHp: 1, dead: false, mob: true, hostile: 99, threat: 3, fall: 0, model: { visible: true, userData: {} }, ...o });
	let body = null, core = null, knees = [];
	function build() { const k = K(); body = foe('b', k.bodyR, `${k.name} 장갑`, { threat: 1, boss: true }); core = foe('c', k.coreR, `${k.name}의 심장`, { boss: true }); knees = [0, 1, 2, 3].map(i => foe('n' + i, k.nodeR, k.node, { boss: true })); }
	function refresh() { // twice as cheap as asking everywhere: the list the weapons see
		const L = []; if (R.st === 'fight' || R.st === 'leap') { const k = nodeHp(D()), kd = K();
			kd.pos(R, body.pos); body.hp = R.hp; body.maxHp = hpOf(D()); if (!R.under) L.push(body);
			for (let i = 0; i < 4; i++) { const n = knees[i]; n.dead = !(R.nodes[i] > 0) || R.open > 0; n.hp = R.nodes[i]; n.maxHp = k; if (M) M.nodeAt(i, n.pos); else n.pos.copy(body.pos).y += 3; if (!n.dead && !R.under && !(n.pos.y < groundY(n.pos.x, n.pos.z) - .5)) L.push(n); }
			core.dead = !(R.open > 0); core.hp = R.hp; core.maxHp = hpOf(D()); if (M) M.coreAt(core.pos); if (!core.dead) L.push(core);
		} else { body.dead = R.st === 'dying'; for (const n of [...knees, core]) n.dead = true; }
		for (const g of guards.values()) if (!g.f.dead) L.push(g.f); foes = L;
	}
	const ball = (o, d, p, r, max) => { v1.copy(p).sub(o); const b = v1.dot(d), k = v1.lengthSq() - b * b; if (k > r * r) return max; const h = Math.sqrt(r * r - k), t = b - h; return t > 0 ? t : b + h > 0 ? 0 : max; };
	function ray(o, d, max) { // the nearest of them on a line; null when there is none
		if (!foes.length) return null; let t = max, f = null; for (const q of foes) { if (q === body) continue; const k = ball(o, d, q.pos, q.r, t); if (k < t) { t = k; f = q; } }
		if (body && foes.includes(body)) K().balls(R, M, (x, y, z, w) => { const k = ball(o, d, v2.set(x, y, z), w, t); if (k < t) { t = k; f = body; } });
		return f ? { t, foe: f } : null;
	}
	// from every weapon of this player
	function hurt(f, dmg) {
		if (!R || f.dead || !(dmg > 0)) return; const s = c.suit(); dmg *= 1 + (D().help - 1) * (s.on ? s.help ?? 0 : 1); game.hitMark = .15; if (f === body && !(R.open > 0)) shutHint(); R.dealt = (R.dealt || 0) + dmg;
		if (mine()) apply(f.part, dmg, myId()); else hits.set(f.part, (hits.get(f.part) || 0) + dmg);
	}
	function shutHint() { if (time - (R.clang || 0) > .18) { R.clang = time; c.tone(520 + R0() * 200, .06, 'triangle', .05); } if (time - said > 14) { said = time; c.toast(`장갑이 막아요 · ${K().hint}`); c.tell('raidshut', [`장갑이 너무 두꺼워요. 빛나는 ${josa(K().node, '을', '를')} 노리세요.`]); } }
	function apply(part, dmg, by) { // only in the game that runs the boss
		if (!R || R.st !== 'fight' || !(dmg > 0)) return; const n = Math.max(1, R.n || 1), d0 = dmg; dmg /= 1 + MORE.hp * (n - 1);
		if (part[0] === 'g') { const g = guards.get(+part.slice(1)); if (g && g.hp > 0) { g.hp -= dmg; R.share[by] = (R.share[by] || 0) + Math.min(d0, D().guard) * .5; if (g.hp <= 0) cast({ k: 'gx', i: g.id }); } return; }
		if (part === 'b') dmg *= R.open > 0 ? HULL : SHUT; else if (part === 'c' ? !(R.open > 0) : R.open > 0 || !(R.nodes[+part[1]] > 0)) return;
		const full = Math.min(dmg, bucket), more = Math.min((dmg - full) * OVER, spill), eff = full + more; bucket -= full; spill -= more; R.share[by] = (R.share[by] || 0) + eff;
		if (part[0] === 'n') { const i = +part[1]; R.nodes[i] = Math.max(0, R.nodes[i] - eff); if (R.nodes.every(q => q <= 0)) { R.open = D().open; } return; }
		const H = hpOf(D()), floor = H * (3 - R.ph) / 3; R.hp = Math.max(floor, R.hp - eff); if (R.doom > 0) { R.need -= eff; if (R.need <= 0) { R.doom = 0; R.doomT = 32; R.open = Math.max(R.open, 9); cast({ k: 'dx' }); } }
		if (R.hp <= floor + H * 1e-4) { if (R.ph >= 3) die(); else phase(); }
	}
	function phase() { R.ph++; R.open = 0; R.doom = 0; R.nodes = R.nodes.map(() => nodeHp(D())); R.cd = 2.5; R.guardT = 1.5; R.doomT = 14; const T = target(), q = closest({ x: R.x + (R0() - .5) * 160, z: R.z + (R0() - .5) * 160 }, R), to = T && flat(posOf(T), R) < IN && R0() < .5 ? closest(posOf(T), R) : q, ok = flat(to, R) < 190; cast({ k: K().leaps && ok ? 'lp' : 'ph', x: ok ? to.x : R.x, z: ok ? to.z : R.z, p: R.ph }); }
	// the orbital cannon (cannon.js) ends any fight, whatever is still shut; by: who fired it, null for the player here
	function smite(by) { if (!R || !mine() || R.st === 'warn' || R.st === 'dying') return false; const id = by ?? myId(); R.share[id] = (R.share[id] || 0) + Math.max(1, R.hp); R.ph = 3; die(); return true; }
	function die() { R.hp = 0; const sum = Object.values(R.share).reduce((a, b) => a + b, 0) || 1, w = {}; for (const id in R.share) w[id] = r3(R.share[id] / sum); cast({ k: 'die', w }); R.sendNow = true; }

	// ---------------------------------------------------------------- its brain (owner only)
	const target = () => { const L = about(IN); return L.length ? L[R0() * L.length | 0] : null; };
	function cast(o) { if (online.on) online.sendGame('boss', { t: 'c', e: epoch, ...o }); run(o); }
	function think(dt) {
		const d = D(), L = about(IN); R.n = L.length; bucket = Math.min(d.cap * HOLD * (1 + MORE.cap * Math.max(0, L.length - 1)), bucket + d.cap * (1 + MORE.cap * Math.max(0, L.length - 1)) * dt); spill = Math.min(d.cap * SPILL * 2, spill + d.cap * SPILL * dt);
		if (!R.to || !L.includes(R.to) || (R.toT = (R.toT || 0) - dt) <= 0) { R.to = target(); R.toT = 5; }
		if (R.open > 0) { R.open -= dt; if (R.open <= 0 && !(R.doom > 0)) { R.open = 0; R.nodes = R.nodes.map((_, i) => i % 2 === R.ph % 2 ? nodeHp(d) : 0); } } // shut again: two of the knees have to go once more
		if (R.doom > 0) { R.doom -= dt; if (R.doom <= 0) { cast({ k: 'db' }); R.open = 0; R.nodes = R.nodes.map((_, i) => i % 2 ? nodeHp(d) : 0); R.doomT = 30; } return; }
		if (R.ph >= 2 && (R.guardT -= dt) <= 0) { R.guardT = 34; const want = Math.min(d.guards[R.ph - 2] + Math.min(2, L.length - 1), mob ? 4 : 6); for (let i = guards.size; i < want; i++) { const id = (R.gid = (R.gid || 0) + 1); addGuard(id, K().pos(R, new V3()).add(new V3((R0() - .5) * 8, 9, (R0() - .5) * 8))); } }
		if (R.ph === 3 && d.doom && (R.doomT -= dt) <= 0) { R.doom = 9; R.open = 9.5; R.need = hpOf(d) * .06; R.nodes = [0, 0, 0, 0]; cast({ k: 'dm' }); return; }
		for (const g of guards.values()) guardThink(g, dt);
		K().think?.(A, dt);
		const down = R.open > 0; if (down && !R.stage) return; // the first one lies still while its core is open; the others still shoot back, less often
		if ((R.cd -= dt * (down ? .6 : 1)) > 0 || !R.to) return; const T = R.to, p = posOf(T), up = p.y - groundY(p.x, p.z), far = flat(p, R), fast = R.ph === 3 ? .72 : R.ph === 2 ? .86 : 1; R.cd = d.gap * fast * (.85 + R0() * .4);
		R.stay = 0; const L2 = down ? ['rk', 'mn', up > 5 ? 'rk' : 'sv'] : K().pick(A, { T, p, up, far, L }); let k = L2[R0() * L2.length | 0]; if (k === R.was && k !== 'rk') k = L2[R0() * L2.length | 0]; if (k === 'bm' && acts.some(a => a.k === 'bm')) k = 'rk'; R.was = k;
		const own = K().cast?.(A, k, { T, p, up, far, L }); if (own) { cast(own); R.cd += own.cd || 0; return; }
		if (k === 'sv') { const n = 3 + R.stage + R.ph, q = []; const v = velOf(T); for (let i = 0; i < n; i++) { const s = i ? 5 + R0() * 15 : 0, a = R0() * 6.283, t = .16 * i; q.push([r1(p.x + v.x * (1 + t) + Math.sin(a) * s), r1(p.z + v.z * (1 + t) + Math.cos(a) * s), r1(t)]); } for (const o of L) if (o !== T) { const e = posOf(o); q.push([r1(e.x), r1(e.z), .3]); } cast({ k, p: q.slice(0, 14) }); }
		else if (k === 'mn') { const n = Math.min(mob ? 6 : 10, 4 + R.stage + R.ph), q = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R0(), s = 7 + R0() * 16; q.push([r1(p.x + Math.sin(a) * s), r1(Math.max(groundY(p.x, p.z) + 1.4, p.y + 1 + (R0() - .5) * (up > 5 ? 14 : 1))), r1(p.z + Math.cos(a) * s)]); } cast({ k, p: q }); }
		else if (k === 'bm') { cast({ k, to: T }); R.cd += 2.4; } else cast({ k: 'rk', to: L.slice(0, 4).sort(() => R0() - .5).slice(0, 2).concat(T).slice(-2), n: Math.min(mob ? 5 : 8, 2 + R.stage + R.ph) });
	}
	const velOf = id => { if (id === myId()) { const p = P(); return p.car ? { x: p.car.vel.x, z: p.car.vel.y } : { x: clamp(p.vel?.x || 0, -9, 9), z: clamp(p.vel?.z || 0, -9, 9) }; } const r = online.remotes().find(q => q.id === id); return { x: clamp(r?.vel.x || 0, -9, 9), z: clamp(r?.vel.z || 0, -9, 9) }; };

	// ---------------------------------------------------------------- the flying guards
	function addGuard(id, p) { if (guards.has(id)) return guards.get(id); const g = { id, hp: D().guard, f: foe('g' + id, 1.7, GUARD), p: p.clone(), v: new V3((R0() - .5) * 14, 14, (R0() - .5) * 14), to: null, tgt: null, cd: 1.6 + R0() * 2, a: R0() * 6.28, yaw: 0, tell: 0, dash: 0, o: null }; g.f.hp = g.f.maxHp = g.hp; guards.set(id, g); return g; }
	function guardThink(g, dt) {
		g.a += dt * .5; if (!g.to || !posOf(g.to) || R0() < dt * .08) g.to = target(); const p = g.to && posOf(g.to); if (!p || g.dash > 0 || g.tell > 0) return;
		const w = v1.set(p.x + Math.sin(g.a + g.id * 2.1) * 19, p.y + 5 + Math.sin(g.a * 1.7 + g.id) * 4, p.z + Math.cos(g.a + g.id * 2.1) * 19).sub(g.p), l = w.length(); w.multiplyScalar(Math.min(l * 1.6, l > 60 ? 150 : 30) / (l || 1)); g.v.lerp(w, 1 - Math.exp(-2.6 * dt));
		if (l > 4 && (g.look = (g.look || 0) - dt) <= 0) { g.look = .3; const d = v2.copy(g.v).normalize(); g.wall = raySolids(g.p, d, 14) < 13; } if (g.wall) g.v.y = Math.max(g.v.y, 18);
		if ((g.cd -= dt) <= 0 && l < 70) { g.cd = D().gap * 1.5 + R0() * 2; cast({ k: g.p.distanceTo(p) < 34 && R0() < .4 ? 'gd' : 'gb', i: g.id, to: g.to }); }
	}
	function guardTick(g, dt) {
		if (g.dash > 0) { g.dash -= dt; if (g.dash <= 0) g.v.multiplyScalar(.2); } if (g.tell > 0) g.v.multiplyScalar(Math.exp(-5 * dt));
		if (!mine() && g.net) { g.p.addScaledVector(g.net.v, dt); g.p.lerp(v1.copy(g.net.p).addScaledVector(g.net.v, (performance.now() - g.net.t) / 1000), 1 - Math.exp(-7 * dt)); } else g.p.addScaledVector(g.v, dt);
		g.p.y = Math.max(g.p.y, groundY(g.p.x, g.p.z) + 1.9); g.f.pos.copy(g.p); g.f.hp = Math.max(0, g.hp); g.f.maxHp = D().guard;
		if (kit && !g.o) { g.o = kit.make(); c.scene.add(g.o); } if (!g.o) return; const p = posOf(g.to) || R, y = Math.atan2(p.x - g.p.x, p.z - g.p.z); g.yaw += wrap(y - g.yaw) * (1 - Math.exp(-8 * dt)); const f = g.v.x * Math.sin(g.yaw) + g.v.z * Math.cos(g.yaw), s = g.v.x * Math.cos(g.yaw) - g.v.z * Math.sin(g.yaw);
		g.o.position.copy(g.p).y += Math.sin(time * 2.4 + g.id) * .12; g.o.rotation.set(clamp(f / 40, -.5, .9) + (g.tell > 0 ? -.3 : 0), g.yaw, clamp(-s / 40, -.6, .6), 'YXZ'); g.o.visible = dist(g.p) < 500; if (R0() < dt * (mob ? 4 : 12) && dist(g.p) < 120) B.flame(v1.copy(g.p).setY(g.p.y - 1.5).clone(), .5, .25, new V3(0, -3, 0));
	}

	// ---------------------------------------------------------------- hurting the player here. Every game looks only after its own
	function sting(d, from = null, knock = 0) {
		const p = P(); if (!R || p.dead || game.inside || sheltered(at())) return; const s = c.suit(); c.hurt(d * D().hit * (s.on ? 1 + (D().suit * (s.kill ? KILLING : 1) - 1) * (s.take ?? 1) : 1), false, from); if (knock && !s.on) c.knock(knock);
	}
	const chest = () => { const p = at(); return new V3(p.x, p.y + 1, p.z); };
	function bang(p, r, big) { // the full fireball only so often: many at once would stop a phone, and flicker
		const v = dist(p); if (v > 700) return; if (time - lastBoom > (mob ? .3 : .16) || big) { lastBoom = time; c.fxBoom(p, r); return; } B.flame(p, r * .6, .5, new V3(0, 3, 0)); B.smoke(p, 0x3a3532, r * .3, 1.6); for (let i = 0; i < few(8); i++) B.spark(p, new V3(R0() - .5, R0(), R0() - .5).multiplyScalar(14), 0xffb060); c.thud(loud(p, 160) * .7);
	}

	// ---------------------------------------------------------------- the attacks, the same in every game. Each is { k, t, tick(dt): true when over, end() }
	const act = a => { a.t = 0; acts.push(a); return a; };
	const later = (t, f) => act({ tick() { if (this.t < t) return false; f(); return true; } });
	function run(o) {
		if (!R) return; const see = !!M && !!fx; if (K().run?.(A, o)) return;
		if (o.k === 'sv') {
			if (see && M.muzzle) for (const i of [0, 1]) { const m = M.muzzle(i, new V3()); B.flame(m, 1.6, .3, new V3(0, 1, 0)); B.smoke(m, 0x4a4540, 1.1, 1.4); R.kick = .5; } if (see) c.thud(loud(R3(), 260));
			for (const q of (o.p || []).slice(0, 14)) { const x = +q[0], z = +q[1]; if (!Number.isFinite(x + z)) continue; const p = new V3(x, groundY(x, z), z), r = 6.4, T = 1.45; later(clamp(+q[2] || 0, 0, 3), () => { if (!fx) return; fx.warn(p, r, T); let s = null; act({ tick() { const u = this.t - (T - .5); if (u > 0) { s ||= fx.thing('shell'); s.position.set(p.x, p.y + 75 * (1 - u / .5), p.z); s.rotation.x = Math.PI / 2; } if (this.t < T) return false; const e = chest(), l = e.distanceTo(p); bang(p.clone().setY(p.y + .6), r); if (l < r + .6) sting(DMG.shell * (1 - .45 * l / r), null, 1.6); return true; }, end() { if (s) fx?.off(s); } }); }); }
		} else if (o.k === 'rk') {
			const to = [].concat(o.to || []); for (let i = 0; i < Math.min(12, o.n | 0); i++) later(i * .14, () => { if (!M || !fx) return; const id = to[i % to.length], m = fx.thing('rocket'), p = M.rack(new V3()), v = new V3((R0() - .5) * 14, 26 + R0() * 6, (R0() - .5) * 14); let puff = 0; if (i % 2 === 0) c.noise?.(.2 * loud(p, 200), 'bandpass', 700, .5, .7); if (i === 0 && to.includes(myId())) c.tell('raidrk', ['유도탄이 와요!', '로켓이에요. 흔들어서 따돌려요!']);
				act({ tick(dt) { const q = posOf(id); if (q && this.t > .5) { const e = v1.set(q.x, q.y + 1, q.z).sub(p).normalize(), s = Math.min(58 + R.stage * 12, 28 + this.t * (13 + R.stage * 4)), d = v.normalize(), ang = Math.acos(clamp(d.dot(e), -1, 1)), k = ang > .001 ? Math.min(1, (1.6 + R.stage * .45) * dt / ang) : 1; d.lerp(e, k).normalize(); v.multiplyScalar(s); } const l = v.length() * dt, w = this.t > .7 ? raySolids(p, v2.copy(v).normalize(), l) : 1e9; p.addScaledVector(v, dt); fx.point(m, p, v); if ((puff -= dt) <= 0 && dist(p) < 260) { puff = mob ? .09 : .045; B.smoke(p.clone(), 0x8a8580, .45, .8); } const e = chest(), hit = e.distanceTo(p) < 2.6; if (!hit && w >= l && p.y > groundY(p.x, p.z) + .1 && this.t < 6.5) return false; bang(p.clone(), 3.6); if (e.distanceTo(p) < 4) sting(DMG.rocket, p.clone(), 0); return true; }, end() { fx?.off(m); } }); });
		} else if (o.k === 'bm') {
			if (!see) return; const line = fx.aimLine(); let beam = null, dir = null, tickT = 0, say = false; const CH = 1.4, LAST = 2.6; c.tone(180, 1.4, 'sawtooth', .06 * loud(R3(), 300)); c.tone(360, 1.4, 'sine', .05 * loud(R3(), 300)); if (o.to === myId()) c.tell('raidbm', ['눈이 빛나요. 광선이에요!', '광선 충전 중. 건물 뒤로 가요!']);
			act({ k: 'bm', tick(dt) {
				if (!M || R.st !== 'fight' || R.open > 0) return true; const e = M.eyeAt(new V3()), q = posOf(o.to); if (!q) return true; const want = new V3(q.x, q.y + 1, q.z).sub(e).normalize(); dir ||= want.clone(); const ang = Math.acos(clamp(dir.dot(want), -1, 1)), sp = this.t < CH ? 1.6 : .34 + R.stage * .06; if (ang > 1e-3) dir.lerp(want, Math.min(1, sp * dt / ang)).normalize();
				let len = Math.min(300, raySolids(e, dir, 300)); if (dir.y < -.01) len = Math.min(len, (e.y - groundY(q.x, q.z)) / -dir.y); const end = e.clone().addScaledVector(dir, len);
				if (this.t < CH) { fx.lay(line, e, dir, len, .05 + .05 * Math.sin(this.t * 20) ** 2); M.eye.scale.y = 1 + this.t * .8; return false; } line.visible = false; if (!beam) { beam = fx.beam(); c.thud(loud(e, 300)); c.tone(70, 2.4, 'sawtooth', .09 * loud(e, 300)); c.shake(.3 * loud(e, 200)); }
				const w = .42 + Math.sin(this.t * 40) * .05, k = smooth(CH, CH + .15, this.t) * (1 - smooth(CH + LAST - .25, CH + LAST, this.t)); fx.lay(beam[0], e, dir, len, Math.max(.01, w * k)); fx.lay(beam[1], e, dir, len, Math.max(.01, w * 2.6 * k));
				if ((tickT -= dt) <= 0) { tickT = .15; const h = chest(), a = clamp(h.clone().sub(e).dot(dir), 0, len); if (h.distanceTo(e.clone().addScaledVector(dir, a)) < 1.9) sting(DMG.beam, null, 0); if (dist(end) < 260) { B.flame(end, 1.8, .5, new V3(0, 4, 0)); for (let i = 0; i < few(5); i++) B.spark(end, new V3(R0() - .5, R0(), R0() - .5).multiplyScalar(12), 0xffa040); } }
				return this.t > CH + LAST;
			}, end() { fx?.off(line); if (beam) for (const b of beam) fx?.off(b); if (M) M.eye.scale.y = 1; } });
		} else if (o.k === 'mn') { // mines that hang in the air for a while
			for (const q of (o.p || []).slice(0, 12)) { const p = new V3(+q[0], +q[1], +q[2]); if (!Number.isFinite(p.x + p.y + p.z) || !fx) continue; const m = fx.thing('mine'); m.position.copy(p); m.scale.setScalar(.01); const life = 7 + R0() * 2; let near_ = 0; act({ tick(dt) { const k = smooth(0, .7, this.t); m.scale.setScalar(Math.max(.01, k * (1 + Math.sin(this.t * 9) * .12 + near_ * .8))); m.rotation.y += dt * 2; const l = chest().distanceTo(p); if (near_ > 0 || this.t > 1 && l < 4.6) near_ += dt * 3; if (near_ < 1 && this.t < life) return false; bang(p, 4.5); if (l < 6.5) sting(DMG.mine * (1 - .5 * l / 6.5), null, 1.2); return true; }, end() { fx?.off(m); } }); }
		} else if (o.k === 'lp' || o.k === 'ph') { const x = +o.x, z = +o.z; if (!Number.isFinite(x + z)) return; R.ph = clamp(o.p | 0, 1, 3); if (o.k === 'ph') { R.x = x; R.z = z; c.toast(`${nm()} ${R.ph}국면 · 더 거세져요`); if (near()) c.tell('raidph', [`${R.ph}국면이에요. 공격이 거세져요.`]); const p = K().pos(R, new V3()); fx?.wave(p, 60, 1.2, 5); c.shake(.4 * loud(p, 200)); for (const a of [1, .75, .56]) c.tone(150 * a, 1.1, 'sawtooth', .06 * loud(p, 400)); return; } R.from = { x: R.x, z: R.z }; R.to2 = { x, z }; R.st = 'leap'; R.t = 0; if (fx) later(1.5, () => fx?.warn(new V3(x, 0, z), 17, 1.7)); c.toast(`${nm()} ${R.ph}국면 · 자리를 옮겨요`); if (near()) c.tell('raidph', [`${R.ph}국면이에요. 공격이 거세져요.`, '뛰어올랐어요. 떨어지는 자리를 피해요!']);
		} else if (o.k === 'dm') { R.doom = Math.max(R.doom, 9); R.doomShown = true; c.toast(`⚠️ ${josa(nm(), '이', '가')} 멸망포를 모아요 · 9초 안에 심장을 집중 공격하거나 건물 뒤로 숨으세요`); c.tell('raiddm', ['큰 게 와요! 심장을 쏴서 막아야 해요!']); c.tone(55, 8, 'sawtooth', .07 * loud(R3(), 400)); c.tone(110, 8, 'triangle', .06 * loud(R3(), 400)); if (M) R.loadFx = true;
		} else if (o.k === 'dx') { R.doom = 0; c.toast('멸망포를 막았어요! 지금 심장을 공격하세요'); const p = M ? M.coreAt(new V3()) : R3(); bang(p, 8, true); c.tell('raiddx', ['막았어요! 지금이에요!']);
		} else if (o.k === 'db') { R.doom = 0; const e = M ? M.coreAt(new V3()) : K().pos(R, new V3()), h = chest(), v = h.clone().sub(e), l = v.length(); bang(e, 20, true); fx?.wave(new V3(R.x, groundY(R.x, R.z), R.z), 170, 1.2, 14); c.shake(.9 * loud(e, 300)); if (l < 170) later(Math.min(1, l / 170), () => { if (raySolids(e, v.clone().normalize(), l) < l - 1.5) { c.toast('건물이 막아 줬어요'); return; } sting(DMG.doom * (1 - .4 * l / 170), null, 2.6); });
		} else if (o.k === 'gb' || o.k === 'gd') {
			const g = guards.get(o.i); if (!g) return; g.to = o.to; const T = o.k === 'gd' ? .75 : .5; g.tell = T; if (dist(g.p) < 200) c.tone(o.k === 'gd' ? 880 : 1240, .16, 'square', .03 * loud(g.p, 120));
			later(T, () => { const q = posOf(o.to); if (g.f.dead || !q || !R) return; g.tell = 0; const e = v1.set(q.x, q.y + 1, q.z).sub(g.p); if (o.k === 'gd') { g.v.copy(e.normalize()).multiplyScalar(58); g.dash = .62; let hit = false; act({ tick() { if (!hit && !g.f.dead && chest().distanceTo(g.p) < 2.6) { hit = true; sting(DMG.slash, g.p.clone(), 1.2); for (let i = 0; i < 8; i++) B.spark(chest(), new V3(R0() - .5, R0(), R0() - .5).multiplyScalar(8), 0xffa040); } return this.t > .62; } }); return; }
				for (let i = 0; i < 3; i++) later(i * .13, () => { const q = posOf(o.to); if (g.f.dead || !q || !fx) return; const m = fx.thing('bolt'), p = g.p.clone(), v = new V3(q.x, q.y + 1, q.z).addScaledVector(new V3(R0() - .5, R0() - .5, R0() - .5), 1.2).sub(p).normalize().multiplyScalar(64); c.noise?.(.07 * loud(p, 120), 'bandpass', 2200, .1, .6); act({ tick(dt) { const l = 64 * dt, d = v2.copy(v).normalize(), w = raySolids(p, d, l); p.addScaledVector(v, dt); fx.point(m, p, v); if (chest().distanceTo(p) < 1.5) { sting(DMG.bolt, p.clone()); return true; } if (w < l || p.y < groundY(p.x, p.z)) { if (dist(p) < 120) for (let i = 0; i < 4; i++) B.spark(p, new V3(R0() - .5, R0(), R0() - .5).multiplyScalar(6), 0xffa040); return true; } return this.t > 2.2; }, end() { fx?.off(m); } }); }); });
		} else if (o.k === 'gx') { const g = guards.get(o.i); if (!g) return; g.f.dead = true; bang(g.p.clone(), 3.4); g.o?.removeFromParent(); guards.delete(g.id); if (near()) c.tell('raidgx', ['근위병 하나 처리했어요.', '하나 떨어졌어요.']);
		} else if (o.k === 'die' && !R.over) { R.over = true; R.st = 'dying'; R.t = 0; R.hp = 0; for (const g of [...guards.values()]) run({ k: 'gx', i: g.id }); for (const a of acts) a.end?.(); acts = []; won = { w: o.w || {}, stage: R.stage, age: R.age, t: 2.6, got: flat(at(), R) < NEAR || R.dealt > 0 }; c.toast(`${josa(nm(), '이', '가')} 무너져요!`); c.tell('raidwin', ['끝났어요. 정말 대단해요!', '이겼어요! 멀리 떨어져요!']); }
	}
	const R3 = () => K().pos(R, new V3());
	function boomGround(p, r) { const q = p.clone().setY(p.y + .3); for (let i = 0; i < few(12); i++) { const a = i / few(12) * 6.283; B.smoke(new V3(p.x + Math.sin(a) * r * .8, p.y + .4, p.z + Math.cos(a) * r * .8), 0x8b857c, 1.6, 1.8); } c.thud(loud(q, 260)); B.boom(loud(q, 300) * .8, q); c.shake(.55 * loud(q, 170)); }

	// something heavy comes down at p after T seconds: hurts whoever is within r, then a wave runs over the ground, to be jumped over
	function quake(p, T, r) {
		fx?.warn(p, r, T); if (near() && flat(at(), p) < 60) c.tell('raidst', ['내리쳐요. 뛰어요!', '충격파가 와요. 위로!']); let down = false, hit = false;
		act({ tick() { if (this.t < T) return false; if (!down) { down = true; fx?.wave(p, 44, 1.35); boomGround(p, r); if (flat(at(), p) < r + .5 && at().y < p.y + 6) { hit = true; sting(DMG.stomp * 1.6, null, 2); } } const w = 44 * (this.t - T) / 1.35, q = at(), l = flat(q, p); if (!hit && l < w && l > w - 9 && q.y - groundY(q.x, q.z) < .45) { hit = true; sting(DMG.stomp * (1 - .5 * l / 44), null, 1.8); } return this.t > T + 1.35; } });
	}
	const A = { // what a boss of its own file works with
		quake,
		get R() { return R; }, get M() { return M; }, get fx() { return fx; }, get time() { return time; }, get stage() { return R.stage; }, get gap() { return D().gap; }, get mine() { return mine(); }, c, B, mob, few, DMG, groundY, raySolids, act: a => act(a), later: (t, f) => later(t, f), sting: (...a) => sting(...a), bang: (...a) => bang(...a), boomGround: (p, r) => boomGround(p, r), chest: () => chest(), at, posOf, velOf: id => velOf(id), near, flat, loud, dist, target: () => target(), cast: o => cast(o), about, closest,
	};
	// ---------------------------------------------------------------- the prize
	function prize() {
		const q = won; won = null; if (!q.got) return; const s = save(), d = STAGES[q.stage], got = (s.got ||= {}), key = d.kind.id + (q.stage + 1), first = !got[key] && !(q.stage === 0 && s.clear > 0), n = Math.max(1, Object.keys(q.w).length), part = online.on ? .6 + .4 * Math.min(1, (q.w[myId()] || 0) * n) : 1, pay = Math.round(d.pay * (first ? 1 : AGAIN) * part / 1000) * 1000; S.cash += pay; s.wins++; got[key] = 1; s.clear = Math.max(s.clear, q.stage + 1); if (!online.on && (s.best[q.stage] == null || q.age < s.best[q.stage])) s.best[q.stage] = Math.round(q.age);
		const sid = d.kind.suit, suit = !owns(sid); if (suit) { (s.suits ||= {})[sid] = 1; c.wear(true, sid); } for (let i = 0; i < 5; i++) c.paper?.burst(at().clone().add(new V3(R0() * 10 - 5, 5 + i, R0() * 10 - 5)), 80, 8, 4);
		card(`👹 ${d.kind.name} 격파!`, `${q.stage + 1}단계 「${d.name}」 · 상금 ${c.fmt(pay)}`, [suit ? `한정판 「${suitName(sid)}」 슈트 획득 · 옷가게와 폰 > 놀이 > 레이드에서 입고 벗어요` : '', first && q.stage < LAST ? `${q.stage + 2}단계 「${STAGES[q.stage + 1].name}」이 열렸어요` : '', online.on ? `내 기여 ${Math.round((q.w[myId()] || 0) * 100)}%` : ''].filter(Boolean).join(' · ')); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => c.tone(f, .4, 'sine', .1), i * 140)); c.save();
	}
	const suitName = id => SUITS.find(q => q[0] === id)?.[1] || '', owns = id => id === 'fort' && !!S.boss?.suit || !!S.boss?.suits?.[id];
	function card(a, b, d) { const e = document.createElement('div'); e.className = 'toast glass show'; e.style.cssText = 'top:30%;z-index:30;padding:18px 26px;pointer-events:none'; for (const [t, s] of [[a, 24], [b, 18], [d, 13]]) { const q = document.createElement('div'); q.textContent = t; q.style.cssText = `font-size:${s}px;margin:3px 0`; e.append(q); } document.getElementById('toast').parentElement.append(e); setTimeout(() => e.remove(), 8000); }

	// ---------------------------------------------------------------- once a step
	const update = dt => onLevel(streetLevel(at()), () => step(dt)); // in Seoul the ground depends on who asks
	function step(dt) {
		time += dt; schedule(dt); if (won && (won.t -= dt) <= 0) prize(); if (!R) return; const d0 = flat(at(), R); R.age += R.st === 'fight' || R.st === 'leap' ? dt : 0;
		if (d0 < MODEL && !game.inside) { if (!fx) fx = createRaidFx(c.scene, groundY, few); if (!M && R.st !== 'warn') { M = K().make(mob); kit ||= makeGuardKit(); c.scene.add(M.g); M.shown = R.nodes.map(v => v > 0 && !(R.open > 0)); M.shown.forEach((v, i) => M.setNode(i, v)); M.wasOpen = R.open > 0; M.gate = 0; } } else if (d0 > MODEL + 150 && M) { M.free(); M = null; for (const g of guards.values()) { g.o?.removeFromParent(); g.o = null; } kit?.free(); kit = null; }
		const gy = R.g = groundY(R.x, R.z); R.px = R.x; R.pz = R.z; if (R.st === 'fight' || R.st === 'dying') K().move?.(A, dt);
		if (R.st === 'warn') { const was = R.t; R.t -= dt; if (fx && was > 3 && R.t <= 3) fx.warn(new V3(R.x, gy, R.z), 17, 5.2); if (Math.ceil(R.t) !== Math.ceil(was) && R.t > 0 && R.t < 5 && d0 < 500) c.tone(440, .12, 'square', .04); if (R.t <= 0) { if (mine()) { R.st = 'drop'; R.t = 0; R.sendNow = true; } else R.t = 0; } }
		else if (R.st === 'drop') { R.t += dt; const k = clamp(R.t / 2.2, 0, 1); R.y = (K().rises ? -30 : 340) * (1 - k) ** 1.6; if (M && K().lands && R0() < dt * 40) for (let i = 0; i < 4; i++) B.flame(new V3(R.x + Math.sin(i * 1.57) * 5, gy + R.y + 10, R.z + Math.cos(i * 1.57) * 5), 3.5, .5, new V3(0, -12, 0)); if (k >= 1) { R.y = 0; if (K().lands) landed(); else { const p = K().pos(R, new V3()); boomGround(new V3(R.x, gy, R.z), 10); fx?.wave(p, 70, 1.5, 6); } R.st = 'fight'; R.cd = 3; if (near()) { c.toast(`👹 ${nm()} · ${R.stage + 1}단계 「${D().name}」 · ${K().hint}`); c.tell('raidin', [`${K().hint}. 다 부수면 심장이 열려요.`]); } } }
		else if (R.st === 'leap') { R.t += dt; const k = clamp((R.t - .6) / 2.6, 0, 1); R.y = Math.sin(k * Math.PI) * 90 - 2.4 * smooth(0, .5, R.t) * (1 - smooth(.6, .8, R.t)) + (groundY(R.to2.x, R.to2.z) - gy) * smooth(.1, .9, k); R.px = R.from.x + (R.to2.x - R.from.x) * smooth(.1, .9, k); R.pz = R.from.z + (R.to2.z - R.from.z) * smooth(.1, .9, k); if (M && k > 0 && k < .5 && R0() < dt * 30) for (let i = 0; i < 4; i++) B.flame(new V3(R.px + Math.sin(i * 1.57) * 9, gy + R.y + 1, R.pz + Math.cos(i * 1.57) * 9), 3, .5, new V3(0, -10, 0)); if (k >= 1) { R.x = R.px = R.to2.x; R.z = R.pz = R.to2.z; R.y = 0; R.g = groundY(R.x, R.z); R.st = 'fight'; landed(); } }
		else if (R.st === 'dying') { R.t += dt; if (M && (R.bt = (R.bt || 0) - dt) <= 0 && R.t < 4) { R.bt = .3; bang(K().pos(R, new V3()).add(new V3((R0() - .5) * 14, (R0() - .5) * 12, (R0() - .5) * 14)), 6 + R0() * 4); } if (R.t > 4.2 && !R.last_) { R.last_ = true; const e = K().pos(R, new V3()); bang(e.clone().setY(Math.max(e.y, gy + 5)), 22, true); boomGround(new V3(e.x, groundY(e.x, e.z), e.z), 14); } if (R.t > 6) { stop(''); if (online.on) next = performance.now() + EVERY * 1000; return; } }
		if (mine()) { if (R.st === 'fight') think(dt); const n = about(NEAR).length; R.lone = n || R.st !== 'fight' && R.st !== 'leap' ? 0 : R.lone + dt; if (R.lone > LEAVE || R.age > LONGEST) { leave(); return; } if (!online.on && P().dead && !R.wasDead) { R.deaths++; if (R.deaths >= 3) { leave('세 번 쓰러져서 레이드가 끝났어요 · 잃은 건 없어요. 다시 도전하세요'); return; } c.toast(`쓰러졌어요 · 병원에서 돌아가면 이어서 싸울 수 있어요 (${R.deaths}/3)`); } R.wasDead = P().dead; }
		for (const a of acts.slice()) { if (!acts.includes(a)) continue; a.t += dt; let over = true; try { over = a.tick(dt); } catch (e) { console.error('raid act', e); } if (!R) return; if (over) { a.end?.(); const i = acts.indexOf(a); if (i >= 0) acts.splice(i, 1); } }
		if (R.st === 'fight' || R.st === 'leap') for (const g of guards.values()) guardTick(g, dt); if (M) show(dt); refresh(); fx?.tick(dt); solid(); town(dt); net(dt); hud();
	}
	function landed() { const p = new V3(R.x, groundY(R.x, R.z), R.z); boomGround(p, 12); fx?.wave(p, 60, 1.4, 3); const l = flat(at(), p); if (l < 17 && at().y < p.y + 14) sting(DMG.land * (1 - .5 * l / 17), null, 2.6); if (l < 200) B.breakAt(p, 12); }
	function show(dt) {
		const gy = groundY(R.x, R.z), open = R.open > 0 && R.st === 'fight', dead = R.st === 'dying'; R.kick = Math.max(0, (R.kick || 0) - dt * 1.6); M.sag = (M.sag || 0) + ((open && !(R.doom > 0) || dead ? 1 : 0) - (M.sag || 0)) * (1 - Math.exp(-4 * dt)); M.gate += ((R.open > 0 ? 1 : 0) - M.gate) * (1 - Math.exp(-5 * dt));
		K().show(M, R, dt, A); M.core.scale.setScalar((.72 + .28 * M.gate) * (1 + Math.sin(time * 6) * .05 * M.gate + (R.doom > 0 ? (9 - R.doom) * .07 : 0)));
		M.nodes.forEach((n, i) => { const on = R.nodes[i] > 0 && !(R.open > 0) && !dead; n.rotation.y += dt * (on ? 1.4 : 0); if (on) n.core.scale.setScalar(1 + Math.sin(time * 5 + i) * .08); if (M.shown[i] !== on) { const p = M.nodeAt(i, new V3()); M.shown[i] = on; M.setNode(i, on); if (!on && R.st === 'fight') { bang(p, 4.5, true); c.tone(660, .2, 'square', .05); const left = R.nodes.filter(v => v > 0).length; if (near() && left) c.toast(`${K().node} 파괴 · ${left}개 남았어요`); } } });
		if (R.open > 0 && !M.wasOpen && !(R.doom > 0) && R.st === 'fight') { if (near()) c.toast(`심장이 열렸어요 · ${Math.round(R.open)}초 동안 집중 공격!`); c.tell('raidopen', ['심장이 열렸어요. 지금 쏟아부어요!', '열렸어요! 전부 쓰세요!']); if (K().lands) boomGround(new V3(R.x, gy, R.z), 9); } M.wasOpen = R.open > 0; if (R.open > 0 && R0() < dt * 8) B.smoke(M.rack(new V3()), 0x2a2826, 2, 2.4); if (R.doom > 0 && R0() < dt * 20) { const p = M.coreAt(new V3()), a = R0() * 6.28, b = R0() * 3; B.spark(p.clone().add(new V3(Math.sin(a) * 9, b * 3, Math.cos(a) * 9)), new V3(-Math.sin(a) * 14, -b * 4, -Math.cos(a) * 14), 0x80f0ff); }
	}
	function solid() { // nobody flies through it
		const p = P(); if (p.car || p.dead || game.inside || R.st === 'warn' || R.st === 'dying' || R.under) return;
		K().balls(R, M, (x, y, z, w) => { const q = v1.set(p.pos.x - x, p.pos.y + 1 - y, p.pos.z - z), l = q.length(), r = w + .5; if (l >= r || l < .01) return; if (p.pos.y < groundY(p.pos.x, p.pos.z) + 1) { q.y = 0; q.normalize(); } else q.divideScalar(l); p.pos.addScaledVector(q, Math.min(r - l, 3)); const v = p.vel.dot(q); if (v < 0) p.vel.addScaledVector(q, -v); });
	}
	let scareT = 0, carT = 0;
	function town(dt) { // people run, traffic takes another way; owned cars stay as they are
		if (R.st === 'warn' && R.t > 6 || flat(at(), R) > 500) return; if ((scareT -= dt) <= 0) { scareT = 3; c.scare(new V3(R.x, 0, R.z), 90); }
		if ((carT -= dt) <= 0) { carT = .35; for (const o of c.cars.slice()) if (!o.owned && !o.modeCar && !o.oneOff && !o.rescue && o !== P().car && o.ai?.mode === 'traffic' && flat(o.pos, R) < 19) c.spawnTraffic(o, true); }
	}
	const closed = (x, z) => !!R && Math.hypot(x - R.x, z - R.z) < 60;

	// ---------------------------------------------------------------- the bar at the top
	function hud() {
		const on = near() && !game.inside && R.st !== 'warn'; if (!on) { if (bar) bar.hidden = true; return; }
		if (!bar) { bar = document.createElement('div'); bar.id = 'bossHud'; bar.innerHTML = '<div class="bT"><b></b><span></span></div><div class="bB"><i></i><u></u><u></u></div><div class="bN"><i></i><i></i><i></i><i></i><em></em></div>'; const [t, b, n] = bar.children; bar.q = { name: t.children[0], sub: t.children[1], fill: b.children[0], nodes: [...n.children].slice(0, 4), say: n.children[4] }; (c.hudRoot || document.body).append(bar); }
		bar.hidden = false; const q = bar.q, k = R.hp / hpOf(D()), key = `${nm()}${Math.round(k * 500)}|${R.stage}|${R.ph}|${R.nodes.map(v => Math.ceil(v / nodeHp(D()) * 8)).join()}|${Math.ceil(R.open)}|${Math.ceil(R.doom)}|${R.n}|${R.st}`; if (key === bar.key) return; bar.key = key;
		q.name.textContent = nm(); q.sub.textContent = `${R.stage + 1}단계 · ${R.ph}국면${R.n > 1 ? ` · ${R.n}명` : ''}`; q.fill.style.width = `${k * 100}%`; bar.classList.toggle('open', R.open > 0); q.nodes.forEach((e, i) => { const v = R.open > 0 ? 0 : R.nodes[i] / nodeHp(D()); e.style.setProperty('--p', `${Math.round(v * 100)}%`); });
		q.say.textContent = R.st !== 'fight' ? '' : R.doom > 0 ? `멸망포 ${Math.ceil(R.doom)}초 · 심장을 쏴서 막으세요` : R.open > 0 ? `심장 노출 ${Math.ceil(R.open)}초` : `${josa(K().node, '을', '를')} 부수세요`;
	}

	// ---------------------------------------------------------------- online
	const draw = () => { let x = R0() * CHANCE.reduce((a, b) => a + b); for (let i = 0; i < CHANCE.length; i++) if ((x -= CHANCE[i]) < 0) return i; return 0; };
	// An admin can keep the bosses that come by themselves away from this server. What each game knows of it: { v: which decision (the newer wins), end: until when (Date.now) },
	// kept with the save, so that it outlasts a lost line. Games tell it along with the time; whoever hears an older decision answers with the newer one.
	const bans = () => (save().ban ||= {}), ban = () => bans()[online.server] || { v: 0, end: 0 }, banned = () => online.on ? clamp(Math.ceil((ban().end - Date.now()) / 1000), 0, BAN) : 0;
	const due = () => Math.max(next, banned() ? performance.now() + (banned() + NOTICE) * 1000 : 0); // the next one, at the earliest right after the ban
	const tellTime = t => online.sendGame('boss', { t, l: Math.round((next - performance.now()) / 1000), s: 0, e: epoch, v: ban().v, b: banned() });
	function hearBan(m) { const v = fin(m.v, 0, 1e15), o = ban(); if (v < o.v) { if (performance.now() - toldBan > 3000) { toldBan = performance.now(); tellTime('ban'); } return; } if (v === o.v) return; const was = banned(), l = fin(m.b, 0, BAN); bans()[online.server] = { v, end: Date.now() + l * 1000 }; c.save(); if (l && !was) c.toast(`🚫 관리자가 보스를 막았어요 · ${mmss(l)} 동안 저절로 나오지 않아요`); else if (!l && was) c.toast('✅ 보스 금지가 풀렸어요'); }
	function forbid(on) { // admins only (admin.js)
		if (!online.on) return false; bans()[online.server] = { v: Math.max(Date.now(), ban().v + 1), end: on ? Date.now() + BAN * 1000 : 0 }; c.save(); if (on && R?.st === 'warn') leave('관리자가 보스를 막았어요'); tellTime('ban'); c.toast(on ? '🚫 1시간 동안 보스가 저절로 나오지 않아요' : '✅ 보스 금지를 풀었어요'); return true;
	}
	let toldBan = -1e9, where = 0, ended = 0, next = 0, know = false, sub = false, joined = 0, quiet = 0, helloT = 0, tickT = 0, landT = 0; // next: when the next raid comes (performance.now), know: is that time agreed on
	const ids = () => [online.id, ...online.remotes().map(r => r.id)].sort(), first = () => ids()[0] === online.id;
	function schedule(dt) {
		const now = performance.now(); if (online.on && where !== online.server) { if (where) { if (R) stop(); epoch = ended = next = 0; sub = know = false; } where = online.server; } // every server has a raid and a count of its own
		if (!online.on) { if (sub) { sub = know = false; try { online.unsubGame('boss'); } catch { /* line is down */ } if (R && R.owner !== 'me') { R.owner = 'me'; } } return; }
		if (!sub) { sub = true; know = false; joined = now; online.subGame('boss'); if (R) { R.owner = online.id; epoch++; } helloT = 0; }
		if (!know && !R) { if ((helloT -= dt) <= 0) { helloT = 2; online.sendGame('boss', { t: 'hi' }); } if (now - joined > 7000) { know = true; if (!(next > now)) next = now + EVERY * 1000; } return; } // alone, and only the line was lost: the count goes on
		if (!R) { // whoever is first in the list keeps the time; if that game sleeps, the next one does
			const L = ids(), rank = L.indexOf(online.id); if ((tickT -= dt) <= 0) { tickT = 5; if (rank === 0) tellTime('q'); }
			if (now > due() - (NOTICE + 25) * 1000 && (landT -= dt) <= 0) { landT = 12; for (const id of L) { const p = posOf(id); if (p) fetchLand(p); } } // the houses where it may come down
			if (now > due() - NOTICE * 1000 + rank * 4000) spawn(draw(), pickSite(), NOTICE); return;
		}
		if (!mine() && now - R.last > 2800 + Math.max(0, ids().filter(id => id !== R.owner).indexOf(online.id)) * 1100) { R.owner = online.id; epoch++; sendT = 0; } // its game went quiet: this one carries on
	}
	function pickSite() { const L = ids(), id = L[R0() * L.length | 0], p = posOf(id) || BEACON; if (inSeoul(p.x, p.z)) { const f = famous(p); return flat(f, p) < 900 ? f : siteNear(p) || f; } const q = closest(p); return flat(q, p) < 700 ? q : closest(BEACON); } // near one of the players, else at the square
	function net(dt) {
		if (!online.on || !R) return; if (!mine()) { if (hits.size && (hitT -= dt) <= 0) { hitT = .15; online.sendGame('boss', { t: 'h', h: [...hits].map(([k, d]) => [k, Math.round(d)]) }); hits.clear(); } return; }
		if ((sendT -= dt) > 0 && !R.sendNow) return; R.sendNow = false; sendT = online.remotes().length ? .22 : 1; const D_ = D();
		online.sendGame('boss', { t: 's', e: epoch, q: [ST.indexOf(R.st), R.stage, R.x, R.z, r1(R.t), r3(R.hp / hpOf(D_)), R.nodes.map(v => r3(v / nodeHp(D_))), R.ph, r1(Math.max(0, R.open)), r1(Math.max(0, R.doom)), R.n || 1, Math.round(R.age)], b: R.b ? [r1(R.b.x), r1(R.b.y), r1(R.b.z), r3(R.b.yaw), r3(R.b.pitch || 0)] : 0, to: R.to, l: R.st === 'leap' ? [R.from.x, R.from.z, R.to2.x, R.to2.z] : 0, g: [...guards.values()].map(g => [g.id, r1(g.p.x), r1(g.p.y), r1(g.p.z), r3(Math.max(0, g.hp) / D_.guard)]) });
	}
	const fin = (v, a, b) => Number.isFinite(+v) ? clamp(+v, a, b) : a;
	const onNet = m => onLevel(streetLevel(at()), () => heard(m));
	function heard(m) {
		if (!sub || where !== online.server) return; const now = performance.now();
		if (m.t === 'hi') { if (know && !R) tellTime('q'); else if (know && banned()) tellTime('ban'); return; }
		if (m.t === 'ban') { hearBan(m); return; }
		if (m.t === 'q') { hearBan(m); epoch = Math.max(epoch, fin(m.e, 0, 1e9)); if (!know || m.i < online.id) { know = true; next = now + fin(m.l, 0, EVERY) * 1000; } return; }
		if (m.t === 'h') { if (mine()) for (const h of (Array.isArray(m.h) ? m.h : []).slice(0, 16)) if (Array.isArray(h) && /^(b|c|n[0-3]|g\d{1,4})$/.test(h[0]) && +h[1] > 0) apply(h[0], Math.min(+h[1], 3e5), m.i); return; }
		if (m.t === 'bye') { if (R && m.e >= epoch) { know = true; epoch = m.e; stop(String(m.x || '').slice(0, 60)); } return; }
		if (m.t !== 's' && m.t !== 'c' || !(m.e >= 0)) return; if (m.e < epoch || m.e <= ended || m.e === epoch && R && R.owner !== m.i && R.owner < m.i) return; // an older or losing one, or one that is over
		if (m.t === 'c') { if (R && m.i === R.owner) run(m); return; }
		const q = m.q; if (!Array.isArray(q) || q.length < 12) return; const st = ST[q[0]] || 'fight', stage = fin(q[1], 0, LAST) | 0, x = fin(q[2], X0, X1), z = fin(q[3], Z0, Z1), d = STAGES[stage]; if (won && st === 'dying' && !R) return;
		if (R && R.owner !== m.i && flat(R, { x, z }) > 5 && R.st === 'warn') { R.x = x; R.z = z; } const fresh = !R; if (fresh) { if (st === 'dying') return; begin({ stage, x, z }); } epoch = m.e; know = true; R.owner = m.i; R.last = now; if (R.stage !== stage) { clear(); begin({ stage, x, z }); R.owner = m.i; R.last = now; }
		if (fresh) { R.st = st; R.t = fin(q[4], 0, 60); if (st === 'warn') notice(); else if (near()) c.toast(`👹 ${josa(nm(), '과', '와')} 싸우는 중이에요`); } else if (R.st !== st && R.st !== 'dying') { if (st === 'leap' && Array.isArray(m.l)) { R.from = { x: fin(m.l[0], X0, X1), z: fin(m.l[1], Z0, Z1) }; R.to2 = { x: fin(m.l[2], X0, X1), z: fin(m.l[3], Z0, Z1) }; } if (!(R.st === 'fight' && st === 'drop')) { R.st = st; R.t = fin(q[4], 0, 60); } } else if (st === 'warn') R.t = fin(q[4], 0, 60);
		if (st === 'leap' && !R.to2 && Array.isArray(m.l)) { R.from = { x: +m.l[0], z: +m.l[1] }; R.to2 = { x: +m.l[2], z: +m.l[3] }; } if (st === 'fight') { R.x = x; R.z = z; R.y = 0; } if (R.b && Array.isArray(m.b)) { const b = m.b, o = R.b.net, k = o ? Math.max(.1, (now - o.t) / 1000) : 1, q = { x: fin(b[0], X0, X1), y: fin(b[1], -200, 2000), z: fin(b[2], Z0, Z1), yaw: fin(b[3], -99, 99), pitch: fin(b[4], -3, 3), t: now }; q.vx = o ? (q.x - o.x) / k : 0; q.vy = o ? (q.y - o.y) / k : 0; q.vz = o ? (q.z - o.z) / k : 0; if (Math.hypot(q.vx, q.vy, q.vz) > 150) q.vx = q.vy = q.vz = 0; R.b.net = q; if (fresh) Object.assign(R.b, { x: q.x, y: q.y, z: q.z, yaw: q.yaw }); }
		R.hp = fin(q[5], 0, 1) * hpOf(d); if (Array.isArray(q[6])) R.nodes = [0, 1, 2, 3].map(i => fin(q[6][i], 0, 1) * nodeHp(d)); R.ph = fin(q[7], 1, 3) | 0; R.open = fin(q[8], 0, 30); R.doom = fin(q[9], 0, 12); R.n = fin(q[10], 1, 40); R.age = fin(q[11], 0, 1e4); R.to = m.to;
		const seen = new Set(); for (const g of (Array.isArray(m.g) ? m.g : []).slice(0, 8)) { const id = g[0] | 0, p = new V3(fin(g[1], X0, X1), fin(g[2], -5, 2000), fin(g[3], Z0, Z1)); seen.add(id); const e = addGuard(id, p); e.hp = fin(g[4], 0, 1) * d.guard; const o = e.net, k = o ? Math.max(.1, (now - o.t) / 1000) : 1; e.net = { p, t: now, v: o ? p.clone().sub(o.p).divideScalar(k) : new V3() }; if (e.net.v.length() > 200) e.net.v.set(0, 0, 0); e.v.copy(e.net.v); } for (const [id, g] of guards) if (!seen.has(id)) { g.o?.removeFromParent(); guards.delete(id); }
	}
	const wait = () => Math.max(0, Math.ceil((due() - performance.now()) / 1000)), mmss = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;

	// ---------------------------------------------------------------- how one starts it
	const top = () => Math.min(LAST, save().clear);
	function start(stage, site) { // by hand, offline
		if (R) { c.toast(`${josa(nm(), '이', '가')} 이미 나와 있어요`); return false; } if (banned()) { c.toast(`관리자가 보스를 막았어요 · ${mmss(banned())} 남음`); return false; } if (online.on) { c.toast(`온라인에서는 ${EVERY / 60}분마다 저절로 나와요 · 다음 ${mmss(wait())}`); return false; } const why = c.blocked(); if (why) { c.toast(why); return false; } return spawn(stage, site || closest(at()), 6);
	}
	function summon(stage, place) { if (R) { c.toast(`${josa(nm(), '이', '가')} 이미 나와 있어요 · 한 번에 하나만 나와요`); return false; } know = true; return spawn(stage, placeOf(place), 6); } // admins, offline and online
	function dismiss() { if (!R) { c.toast('나와 있는 보스가 없어요'); return; } if (online.on) { R.owner = online.id; epoch++; } leave(`${josa(nm(), '을', '를')} 돌려보냈어요`); }
	return {
		smite, spot: () => R && { x: R.x, z: R.z, y: R.g },
		update, onNet, ray, hurt, closed, start, summon, dismiss, PLACES: () => PLACES().map(([k, n]) => [k, n]), BEACON, BEACONS, spots, owns, begin(q) { clear(); begin(q); },
		get foes() { return foes; }, get on() { return !!R && near() && R.st !== 'warn'; }, get state() { return R; }, forbid, get banned() { return banned(); }, mmss, get model() { return M; }, get acts() { return acts; }, get guards() { return guards; },
		text() { if (!R) return ''; if (R.st === 'warn') return `👹 ${nm()} 강림까지 ${Math.ceil(R.t)}초 · ${km(flat(at(), R))}`; return near() ? `👹 ${nm()} · ${R.doom > 0 ? '심장을 집중 공격하거나 건물 뒤로' : R.open > 0 ? '열린 심장을 공격하세요' : K().hint}` : ''; },
		icons: () => R ? [{ x: R.b && R.st === 'fight' ? R.b.x : R.x, z: R.b && R.st === 'fight' ? R.b.z : R.z, col: '#ff3a1c', label: nm(), r: 10, area: 17 }] : [],
		prompt() {
			if (R || game.inside) return ''; const p = P(); const b = p.car ? null : BEACONS.find(b => Math.hypot(p.pos.x - b.x, p.pos.z - b.z) < 3.6); if (!b || sheltered(p.pos)) return ''; if (online.on) return banned() ? `🚫 관리자가 보스를 막았어요 · ${mmss(banned())} 남음` : `👹 보스 레이드 · 다음 강림까지 ${mmss(wait())}`; const k = top();
			if (c.pressed.has('f')) { start(k, b.site || closest(b)); return ''; } return `<kbd>F</kbd> 👹 레이드 ${k + 1}단계 ${STAGES[k].kind.name} 「${STAGES[k].name}」 · 다른 단계는 폰 > 놀이 > 레이드`;
		},
		app() {
			const s = save(), sc = c.phonePage('보스 레이드', '단계마다 다른 보스가 나와요. 빛나는 약점 4개를 부수면 심장이 열려요. 져도 잃는 건 없어요.');
			if (R) c.phoneBtn(sc, `📍 ${josa(nm(), '이', '가')} 있는 곳`, `${placeName(R) ? placeName(R) + ' · ' : ''}${R.stage + 1}단계 · ${km(flat(at(), R))} · 길 표시`, null, true, () => { c.setWaypoint(null); c.setWaypoint(R.x, R.z); c.closePhone(); });
			else if (banned()) c.phoneBtn(sc, `🚫 보스 금지 중 · ${mmss(banned())} 남음`, '관리자가 막았어요 · 끝나면 다시 저절로 나와요', null, false, () => { });
			else if (online.on) c.phoneBtn(sc, `⏱ 다음 강림까지 ${mmss(wait())}`, `온라인에서는 ${EVERY / 60}분마다 나와요 · ${NOTICE}초 전에 알려 줘요`, null, false, () => { });
			STAGES.forEach((d, i) => { const ok = i <= s.clear; c.phoneBtn(sc, `${ok ? '👹' : '🔒'} ${i + 1}단계 ${d.kind.name} 「${d.name}」`, ok ? `${d.sub} · 상금 ${c.fmt(Math.round(d.pay * (s.got?.[d.kind.id + (i + 1)] || !i && s.clear ? AGAIN : 1)))}${s.best[i] != null ? ` · 최고 ${mmss(s.best[i])}` : ''}` : `${i}단계를 깨면 열려요`, null, ok && !R && !online.on, () => { c.closePhone(); start(i); }); });
for (const k of new Set(STAGES.map(d => d.kind))) { const id = k.suit, w = owns(id); c.phoneBtn(sc, `🛡 한정판 「${suitName(id)}」`, w ? S.eventSuit === id ? '입고 있어요 · 눌러서 벗기' : '눌러서 입기' : `🔒 ${josa(k.name, '을', '를')} 처음 이기면 받아요`, null, w, () => { c.wear(S.eventSuit !== id, id); if (sc.isConnected) this.app(); }); }
		},
	};
}
