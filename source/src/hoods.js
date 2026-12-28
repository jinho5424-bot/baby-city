// What only one neighbourhood of Seoul has: driving a guest home from 강남, busking in 홍대, a trading contest in 여의도, the fish auction of
// 노량진 and the race down 북악 스카이웨이. The first run of a day in each place pays more, from the fourth on half, and all five on one day
// give a bonus: a reason to go to the other side of town.
// S.hood = { day, n: { place: runs today }, all: bonus of the day paid, best: { place: record } }
import * as THREE from 'three';
import * as SE from './seoulland.js';
import * as MD from './models.js';
import { dayOf } from './daily.js';
import { openStage, closeStage, label, paint } from './stage.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), R = Math.random, pick = L => L[R() * L.length | 0];
export const FIRST = 10000, ROUND = 100000, FULL = 3; // for the first run of the day in a place; for all of them on one day; runs a day at the full pay
const GUESTS = ['응애그룹 회장님', '까꿍엔터 대표님', '옹알이 스튜디오 감독님', '쪽쪽이 치킨 사장님'], RIDES = ['hyper', 'hyperEV', 'haetae', 'sport'];
const SAY = { ok: ['역시 강남 대리는 다르네요.', '음~ 부드럽다, 부드러워.', '우리 기사님 하실래요?'], bump: ['어이쿠! 그거 할부 60개월 남았어요!', '방금 소리 났죠? 났죠?!', '커피 쏟았잖아요!'] };

// a place on a real pavement near x, z, from the map alone, so that it is the same on every screen
export function foot(x, z) {
	for (const r of [40, 120, 300, 800]) {
		let b = null, bd = 1e9; for (const e of SE.edgesNear(x, z, r)) { if (SE.E.c[e] < 2 || SE.E.c[e] > 6 || SE.E.walk[e] <= 1 || SE.E.len[e] < 40 || SE.E.f[e] & (SE.F.TUNNEL | SE.F.RAISED | SE.F.BRIDGE)) continue; const w = SE.rightWay(e), q = SE.project(w, x, z); if (q.d < bd) { bd = q.d; b = { w, e, s: clamp(q.s, 18, Math.max(18, SE.E.len[e] - 18)), side: SE.E.f[e] & SE.F.DUAL || q.side >= 0 ? 1 : -1 }; } }
		if (!b) continue; const q = SE.along(b.w, b.s), o = SE.walkOff(b.e) * b.side; return { x: q.x - q.dz * o, z: q.z + q.dx * o, y: q.y, dx: q.dx, dz: q.dz, side: b.side, w: b.w, s: b.s, e: b.e };
	}
	return { x, z, y: 0, dx: 1, dz: 0, side: 1 };
}
export const station = n => SE.PLACES.stations.find(s => s.name === n);
export const near = (n, dx, dz) => { const s = station(n); return s && foot(s.x + dx, s.z + dz); };

// 북악 스카이웨이: from its highest point down to 창의문, as [[x, z, y], ...]
let sky; function skyway() {
	if (sky !== undefined) return sky; const { E, N } = SE, to = new Map(), ids = new Set(SE.NAMES.flatMap((n, i) => /^(북악산로|북악스카이웨이\d교)$/.test(n) ? [i] : [])), put = (a, b, e) => to.has(a) ? to.get(a).push([b, e]) : to.set(a, [[b, e]]);
	for (let e = 0; e < E.n; e++) if (E.name[e] && ids.has(E.name[e]) && E.c[e] < 8) { put(E.a[e], E.b[e], e); put(E.b[e], E.a[e], e); }
	let main = []; const seen = new Set(); for (const k0 of to.keys()) if (!seen.has(k0)) { const L = [k0]; seen.add(k0); for (const k of L) for (const [o] of to.get(k)) if (!seen.has(o)) { seen.add(o); L.push(o); } if (L.length > main.length) main = L; } if (main.length < 9) return sky = null; const west = main.reduce((a, k) => N.x[k] < N.x[a] ? k : a); // stray pieces of the name lie elsewhere
	const d = new Map([[west, 0]]), prev = new Map(), open = [west]; while (open.length) { open.sort((a, b) => d.get(b) - d.get(a)); const k = open.pop(); for (const [o, e] of to.get(k)) { const l = d.get(k) + E.len[e]; if (!(d.get(o) <= l)) { d.set(o, l); prev.set(o, k); open.push(o); } } }
	const y = k => SE.terrain(N.x[k], N.z[k]); let k = west; for (const q of d.keys()) if (y(q) > y(k)) k = q;
	const P = []; while (k !== west) { const n = prev.get(k), w = SE.wayPoints(SE.pair(k), SE.pair(n)); for (const p of w.p) if (!P.length || Math.hypot(P.at(-1)[0] - p[0], P.at(-1)[1] - p[1]) > .5) P.push(p); k = n; }
	let len = 0; const at = [0]; for (let i = 1; i < P.length; i++) at.push(len += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
	const point = s => { let i = 1; while (i < P.length - 1 && at[i] < s) i++; const a = P[i - 1], b = P[i], t = clamp((s - at[i - 1]) / (at[i] - at[i - 1] || 1), 0, 1); return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, y: a[2] + (b[2] - a[2]) * t, a: Math.atan2(b[0] - a[0], b[1] - a[1]) }; };
	return sky = { len, point };
}

export function createHoods(c) {
	const { S, game, fmt } = c; let G = null; const spots = new Map();
	const body = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };
	const today = () => { const d = dayOf(), h = S.hood && typeof S.hood === 'object' ? S.hood : S.hood = {}; if (h.day !== d) { h.day = d; h.n = {}; h.all = 0; } h.n ||= {}; h.best ||= {}; return h; };
	const LIST = [
		{ id: 'drive', name: '강남 대리운전', e: '🚘', sub: '손님의 슈퍼카를 흠집 없이 모셔다드려요', most: 25000, at: () => near('강남', 30, 60), begin: driveBegin },
		{ id: 'busk', name: '홍대 버스킹', e: '🎸', sub: '박자에 맞춰 연주하고 팁을 받아요', most: 25000, at: () => near('홍대입구', -206, 194), begin: buskBegin, foot: true },
		{ id: 'stock', name: '여의도 단타 대회', e: '📈', sub: '75초 동안 가짜 돈 1억으로 수익률 겨루기', most: 25000, at: () => near('여의도', 90, -60), begin: stockBegin, foot: true },
		{ id: 'fish', name: '노량진 새벽 경매', e: '🐟', sub: '값이 떨어지는 생선을 남보다 먼저 낙찰받아요', most: 25000, at: () => near('노량진', -415, -52), begin: fishBegin, foot: true },
		{ id: 'sky', name: '북악 스카이웨이 다운힐', e: '⛰', sub: '팔각정에서 창의문까지 시간 재기', most: 25000, at: () => { const k = skyway(); return k && k.point(12); }, begin: skyBegin },
	];
	const spot = L => { if (!SE.S.ready) return null; if (!spots.has(L.id)) { let q = null; try { q = L.at(); } catch (e) { console.warn('hood', L.id, e); } spots.set(L.id, q || null); } return spots.get(L.id); };
	const rate = id => (today().n[id] || 0) < FULL ? 1 : .5;
	const info = L => { const h = today(), n = h.n[L.id] || 0; return n ? n < FULL ? `오늘 ${n}번 · 최대 ${fmt(L.most)}` : `오늘 ${n}번 · 이제 보수는 절반` : `최대 ${fmt(L.most)} · 오늘 첫 판 +${fmt(FIRST)}`; };
	function pay(id, sum, text) {
		const h = today(), first = !h.n[id], v = Math.round(sum * rate(id) / 100) * 100 + (first ? FIRST : 0); h.n[id] = (h.n[id] || 0) + 1; S.cash += v; const done = LIST.filter(L => h.n[L.id]).length;
		c.toast(`${text} · +${fmt(v)}${first ? ' (첫 판 보너스 포함)' : ''}`); c.sfx(1320);
		if (done === LIST.length && !h.all) { h.all = 1; S.cash += ROUND; setTimeout(() => { c.toast(`🗺 오늘 서울 한 바퀴 완성! 다섯 동네를 모두 돌았어요 · +${fmt(ROUND)}`); c.sfx(1560); }, 3200); } else if (first && done < LIST.length) setTimeout(() => { if (!G) c.toast(`🗺 서울 한 바퀴 ${done}/${LIST.length} · 다 돌면 +${fmt(ROUND)}`); }, 3200);
		c.save();
	}
	const best = (id, v, less) => { const b = today().best; if (b[id] == null || (less ? v < b[id] : v > b[id])) { const had = b[id] != null; b[id] = v; return had; } return false; };
	const stage = o => openStage({ off: () => !!c.ui(), quit: () => stop('그만뒀어요'), ...o });
	function stop(msg) { const g = G; if (!g) return; G = null; closeStage(); g.end?.(); gate(null); if (msg) c.toast(`${g.L.e} ${msg}`); }

	// ---------------------------------------------------------------- 강남: somebody else's supercar
	function driveBegin(L, q) {
		const why = goal(q); if (!why) { c.toast('지금은 손님이 없어요'); return; } const p = c.player(); if (p.car) c.leave();
		const type = pick(RIDES.filter(t => MD.VEHICLES[t])), w = q.w, a = SE.along(w, q.s), off = Math.max(1.6, (w.hw || 4) - 1.5) * q.side, x = a.x - a.dz * off, z = a.z + a.dx * off, yaw = Math.atan2(a.dx * q.side, a.dz * q.side);
		for (const o of c.cars.slice()) if (!o.owned && !o.modeCar && Math.hypot(o.pos.x - x, o.pos.z - z) < 9) { if (o.ai?.mode === 'traffic') c.spawnTraffic(o, true); else if (o.oneOff) o.remove(); }
		const k = new c.Car(type, MD.VEHICLES[type].color, x, z, yaw, {}); k.oneOff = true; k.pos.y = c.groundY(x, z); c.board(k); k.a = yaw; k.gear = 'D'; k.sync();
		try { const o = MD.makeOccupant({ skin: MD.SKINS[1], hair: MD.HAIRS[0], shirt: '#1d2230', pants: '#15171c' }), [sx, sy, sz] = k.obj.userData.seat; o.position.set(-sx, sy - .05, sz); k.obj.userData.body.add(o); k.occ.push(o); } catch (e) { console.warn(e); }
		const far = why.len, limit = Math.round(far / 13 + 45); G = { L, car: k, to: why, t: limit, mood: 100, h: k.health, far, who: pick(GUESTS), talk: 14, end() { c.setWaypoint(null); if (c.player().car === k) c.leave(); setTimeout(() => { if (c.player().car !== k) k.remove(); }, 1500); } };
		c.setWaypoint(null); c.setWaypoint(why.x, why.z); c.snap(); c.toast(`🚘 ${G.who}: "${SE.guAt(why.x, why.z)}까지 가 주세요. 살살요!"`);
	}
	function goal(q) { // a crossing one to three kilometres away and the length of the way there
		for (let i = 0; i < 14; i++) { const a = R() * 6.283, d = 1100 + R() * 1500, n = SE.nearest(q.x + Math.sin(a) * d, q.z + Math.cos(a) * d, 5), k = n[0] - SE.OFF, x = SE.N.x[k], z = SE.N.z[k], r = Math.hypot(x - q.x, z - q.z); if (r < 900 || r > 3000) continue; const p = SE.path(SE.nearest(q.x, q.z, 5), n, 9000); if (p.at(-1) !== k) continue; let len = 0; for (let j = 1; j < p.length; j++) len += Math.hypot(SE.N.x[p[j]] - SE.N.x[p[j - 1]], SE.N.z[p[j]] - SE.N.z[p[j - 1]]); if (len < 5200) return { x, z, len }; }
		return null;
	}
	function driveTick(g, dt) {
		const k = g.car, p = c.player(); if (p.dead || k.wrecked) { stop('손님 차가 망가졌어요 · 보수 없음'); return ''; } if (p.car !== k) { stop('손님을 두고 내려서 끝났어요'); return ''; }
		g.t -= dt; g.talk -= dt; const lost = g.h - k.health; if (lost > .4) { g.mood = clamp(g.mood - 4 - lost * 1.6, 0, 100); if (g.talk < 11) { g.talk = 14; c.toast(`😱 "${pick(SAY.bump)}"`); } } else if (g.talk < 0) { g.talk = 22; if (g.mood > 75) c.toast(`😌 "${pick(SAY.ok)}"`); } g.h = k.health;
		if (g.mood <= 0) { stop('손님이 화나서 내렸어요 · 보수 없음'); return ''; } const d = Math.hypot(g.to.x - k.pos.x, g.to.z - k.pos.z);
		if (d < 16) { if (Math.abs(k.vf) > 3) return '🚘 다 왔어요 · 차를 세우세요'; const base = clamp(9000 + g.far * 2.6, 9000, 18000), late = g.t < 0 ? .6 : 1, sum = Math.min(L_('drive').most, (base + (g.t > 0 ? Math.min(7000, g.t * 90) : 0)) * (.35 + .65 * g.mood / 100) * late), m = Math.round(g.mood); stop(); pay('drive', sum, `🚘 도착! 손님 기분 ${m}%`); return ''; }
		return `🚘 ${g.who} · 기분 ${g.mood > 75 ? '😌' : g.mood > 40 ? '😟' : '😡'} ${Math.round(g.mood)}% · ${g.t > 0 ? `${Math.ceil(g.t)}초` : '늦었어요'} · ${d > 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d) + 'm'}`;
	}
	const L_ = id => LIST.find(L => L.id === id);

	// ---------------------------------------------------------------- 홍대: four strings in time
	const LANE = ['#e8483a', '#f2b02e', '#4ab85a', '#3a8ad8'], CODE = [['KeyD', 'ArrowLeft'], ['KeyF', 'ArrowDown'], ['KeyJ', 'ArrowUp'], ['KeyK', 'ArrowRight']], SEE = 1.7;
	const CHORD = [[220, 262, 330, 440], [175, 262, 349, 440], [262, 330, 392, 523], [196, 294, 392, 494]]; // Am F C G
	function buskBegin(L) {
		const beat = 60 / (104 + (R() * 3 | 0) * 8), notes = []; let t = 3; for (let bar = 0; bar < 22; bar++) { const busy = bar < 4 ? 0 : bar < 12 ? 1 : 2, ch = CHORD[bar % 4]; for (let b = 0; b < 8; b++) { if (b % 2 ? R() > [0, .3, .5][busy] : R() > [.75, .9, .95][busy]) continue; const k = R() * 4 | 0; notes.push({ t: t + b * beat / 2, k, f: ch[k] }); if (busy === 2 && b === 0 && bar % 2) { const j = (k + 1 + (R() * 3 | 0)) % 4; notes.push({ t, k: j, f: ch[j] }); } } t += beat * 4; }
		G = { L, notes, T: 0, last: performance.now(), end_: t + .8, sum: 0, run: 0, top: 0, say: '', sayT: 0, beat, nb: 3, bar: 0 };
		stage({ title: '🎸 홍대 버스킹', help: '음표가 줄에 닿을 때 누르세요', buttons: ['D', 'F', 'J', 'K'].map((n, i) => [c.isTouch() ? '♪' : n, LANE[i], CODE[i]]), act: i => { const g = G, now = g.T + Math.min(.06, (performance.now() - g.last) / 1000); let b = null; for (const n of g.notes) if (n.k === i && !n.hit && !n.gone && Math.abs(n.t - now) < .17 && (!b || Math.abs(n.t - now) < Math.abs(b.t - now))) b = n; if (!b) { g.run = 0; g.say = '앗'; g.sayT = .4; c.tone(110, .08, 'square', .03); return; } const e = Math.abs(b.t - now), v = e < .065 ? 1 : .6; b.hit = v; g.sum += v; g.run++; g.top = Math.max(g.top, g.run); g.say = v === 1 ? '완벽!' : '좋아요'; g.sayT = .4; c.tone(b.f, .34, 'triangle', .13); c.tone(b.f * 2, .2, 'sine', .04); } });
	}
	function buskTick(g, dt) {
		g.T += dt; g.last = performance.now(); g.sayT -= dt; while (g.nb < g.T) { c.tone(g.bar % 4 === 0 ? CHORD[(g.bar / 4 | 0) % 4][0] / 2 : 82, .12, g.bar % 4 === 0 ? 'triangle' : 'sine', g.bar % 2 ? .035 : .07); g.nb += g.beat; g.bar++; }
		for (const n of g.notes) if (!n.hit && !n.gone && n.t < g.T - .17) { n.gone = true; g.run = 0; }
		const past = g.notes.filter(n => n.hit || n.gone).length, ok = past ? g.sum / past : 1, crowd = Math.round(clamp(ok * 14 + g.run * .8, 0, 60) * Math.min(1, g.T / 12));
		if (g.T > g.end_) { const s = g.sum / g.notes.length, pc = Math.round(s * 100); stop(); const rec = best('busk', pc); if (s < .25) c.toast('🎸 관객이 모두 떠났어요 · 다시 해 보세요'); else pay('busk', 5000 + 20000 * clamp((s - .25) / .7, 0, 1), `🎸 정확도 ${pc}% · 최고 ${g.top}연속${rec ? ' · 최고 기록!' : ''}`); return ''; }
		paint((q, w, h) => { const y0 = h - 26, lw = 74, x0 = w / 2 - lw * 2; for (let i = 0; i < 4; i++) { q.fillStyle = i % 2 ? '#ffffff0a' : '#ffffff14'; q.fillRect(x0 + i * lw, 0, lw, h); q.strokeStyle = LANE[i]; q.lineWidth = 3; q.beginPath(); q.arc(x0 + i * lw + lw / 2, y0, 17, 0, 7); q.stroke(); }
			for (const n of g.notes) { const u = (n.t - g.T) / SEE; if (n.hit || u > 1 || u < -.12) continue; q.globalAlpha = n.gone ? .25 : 1; q.fillStyle = LANE[n.k]; q.beginPath(); q.arc(x0 + n.k * lw + lw / 2, y0 - u * (y0 + 16), 15, 0, 7); q.fill(); } q.globalAlpha = 1; q.fillStyle = '#fff'; q.textAlign = 'left'; q.font = '700 14px system-ui'; q.fillText(`👥 관객 ${crowd}명`, 14, 26); q.fillText(`정확도 ${Math.round(ok * 100)}%`, 14, 48); q.fillText(`${Math.max(0, Math.ceil(g.end_ - g.T))}초`, 14, 70); q.textAlign = 'right'; q.font = '800 26px system-ui'; if (g.run > 2) q.fillText(`${g.run}연속`, w - 14, 34); if (g.sayT > 0) { q.font = '800 20px system-ui'; q.fillText(g.say, w - 14, 64); } });
		return '🎸 버스킹 중';
	}

	// ---------------------------------------------------------------- 여의도: play money, a real prize
	const FIRMS = ['응애전자', '쪽쪽이바이오', '유모차모터스', '분유홀딩스', '까꿍엔터'], NEWS = [['신제품이 대박 났대요', 1], ['해외에 크게 수출한대요', 1], ['회장님이 자사주를 샀대요', 1], ['공장이 멈췄대요', -1], ['실적이 나쁘대요', -1], ['큰손이 팔고 있대요', -1]], FEE = .0015;
	function stockBegin(L) {
		G = { L, name: pick(FIRMS), T: 0, P: [100], tick: 0, cash: 1e8, n: 0, buy: 0, dir: 0, dirT: 0, next: 5 + R() * 4, news: '장이 열렸어요', newsT: 4, wait: null };
		stage({ title: `📈 여의도 단타 대회 · ${G.name}`, help: '쌀 때 사고 비쌀 때 파세요 · 소문은 가끔 틀려요', buttons: [['전부 사기 (스페이스)', '#c8382e', ['Space', 'Enter', 'KeyF', 'KeyJ']]], act: () => { const g = G, p = g.P.at(-1); if (g.n) { g.cash = g.n * p * (1 - FEE); g.n = 0; c.tone(g.cash > g.buy ? 1040 : 260, .14, 'sine', .08); } else { g.buy = g.cash; g.n = g.cash * (1 - FEE) / p; c.tone(640, .08, 'sine', .07); } } });
	}
	function stockTick(g, dt) {
		const D = 75; g.T += dt; g.newsT -= dt; g.next -= dt; g.dirT -= dt;
		if (g.next < 0 && g.T < D - 8) { const [t, d] = pick(NEWS), real = R() < .78; g.news = `📰 ${g.name}, ${t}!`; g.newsT = 5; g.next = 9 + R() * 5; g.wait = [1.3 + R() * .8, real ? d : -d]; c.tone(880, .1, 'square', .03); }
		if (g.wait && (g.wait[0] -= dt) < 0) { g.dir = g.wait[1]; g.dirT = 3.5 + R() * 2.5; g.wait = null; }
		if ((g.tick -= dt) < 0) { g.tick += .2; const p = g.P.at(-1), pull = (100 - p) * .0009, dr = g.dirT > 0 ? g.dir * .0052 : 0; g.P.push(clamp(p * (1 + dr + pull / 10 + (R() - .5) * .013), 40, 260)); }
		const p = g.P.at(-1), worth = g.n ? g.n * p * (1 - FEE) : g.cash, pct = (worth / 1e8 - 1) * 100;
		if (g.T > D) { stop(); const v = Math.round(pct * 10) / 10, rec = best('stock', v); if (pct <= 0) c.toast(`📈 수익률 ${v}% · 상금은 이익을 낸 사람만 받아요`); else pay('stock', Math.min(25000, 6000 + pct * 950), `📈 수익률 +${v}%${rec ? ' · 최고 기록!' : ''}`); return ''; }
		label(0, g.n ? '전부 팔기 (스페이스)' : '전부 사기 (스페이스)', g.n ? '#2a62c8' : '#c8382e');
		paint((q, w, h) => { const V = g.P.slice(-150), lo = Math.min(...V) * .985, hi = Math.max(...V) * 1.015, X = i => i / 149 * (w - 80) + 8, Y = v => h - 14 - (v - lo) / (hi - lo) * (h - 74); q.lineWidth = 2.5; q.lineJoin = 'round'; q.strokeStyle = p >= V[0] ? '#ff5a4a' : '#5a9aff'; q.beginPath(); V.forEach((v, i) => i ? q.lineTo(X(i), Y(v)) : q.moveTo(X(i), Y(v))); q.stroke();
			q.fillStyle = q.strokeStyle; q.beginPath(); q.arc(X(V.length - 1), Y(p), 4, 0, 7); q.fill(); q.font = '800 15px system-ui'; q.textAlign = 'left'; q.fillText(Math.round(p * 1000).toLocaleString('ko-KR'), Math.min(w - 72, X(V.length - 1) + 8), Y(p) + 5); q.fillStyle = pct > 0 ? '#ff7a6a' : pct < 0 ? '#7ab0ff' : '#fff'; q.font = '800 22px system-ui'; q.fillText(`${pct > 0 ? '+' : ''}${pct.toFixed(1)}%`, 14, 30); q.fillStyle = '#fff'; q.font = '600 13px system-ui'; q.fillText(g.n ? '주식 보유 중' : '현금 보유 중', 110, 28); q.textAlign = 'right'; q.fillText(`${Math.ceil(D - g.T)}초`, w - 12, 28); if (g.newsT > 0) { q.textAlign = 'left'; q.fillStyle = '#ffe08a'; q.font = '700 14px system-ui'; q.fillText(g.news, 14, 52); } });
		return '📈 단타 대회 중';
	}

	// ---------------------------------------------------------------- 노량진: the price falls until somebody calls
	const FISH = [['광어', '🐟', 60], ['참돔', '🐠', 90], ['대방어', '🐟', 180], ['킹크랩', '🦀', 260], ['문어', '🐙', 120], ['왕새우', '🦐', 70], ['전복', '🐚', 110], ['참다랑어', '🐟', 420]], LOTS = 7;
	function fishLot(g) { const [name, e, v] = pick(FISH.filter(f => f[0] !== g.name)), kg = 1 + R() * .5, real = v * kg * (.82 + R() * .36), mark = v * kg; Object.assign(g, { name, e, mark, real, price: mark * (1.5 + R() * .25), rival: real * (.62 + R() * .36), state: 'run', wait: 0, fall: mark * (.13 + R() * .07), i: g.i + 1 }); }
	function fishBegin(L) {
		G = { L, i: 0, sum: 0, name: '', msg: '' }; fishLot(G);
		stage({ title: '🐟 노량진 새벽 경매', help: '시세보다 싸게 사면 차익이 내 몫 · 너무 기다리면 남이 채가요', buttons: [['손 들기 (스페이스)', '#1a7ac0', ['Space', 'Enter', 'KeyF', 'KeyJ']]], act: () => { const g = G; if (g.state !== 'run') return; const v = g.real - g.price; g.sum += v; g.state = 'end'; g.wait = 2.1; g.msg = v > 0 ? `낙찰! ${Math.round(g.real)}만 원에 팔아서 +${Math.round(v)}만` : `비싸게 샀어요 ${Math.round(v)}만`; c.tone(v > 0 ? 1040 : 220, .2, 'sine', .09); } });
	}
	function fishTick(g, dt) {
		if (g.state === 'run') { g.price -= g.fall * dt; if ((g.beep = (g.beep || 0) - dt) < 0) { g.beep = .28; c.tone(420, .03, 'square', .02); } if (g.price <= g.rival) { g.state = 'end'; g.wait = 1.7; g.msg = `옆 상인이 ${Math.round(g.price)}만에 가져갔어요`; c.tone(180, .16, 'sine', .07); } }
		else if ((g.wait -= dt) < 0) { if (g.i >= LOTS) { const v = Math.round(g.sum); stop(); const rec = best('fish', v); if (v <= 0) c.toast(`🐟 남긴 돈이 없어요 (${v}만) · 다시 해 보세요`); else pay('fish', Math.min(25000, 6000 + v * 95), `🐟 차익 ${v}만 원${rec ? ' · 최고 기록!' : ''}`); return ''; } fishLot(g); }
		paint((q, w, h) => { q.textAlign = 'center'; q.fillStyle = '#fff'; q.font = '64px system-ui'; q.fillText(g.e, w * .2, h * .52); q.font = '800 18px system-ui'; q.fillText(g.name, w * .2, h * .52 + 34); q.font = '600 13px system-ui'; q.fillText(`오늘 시세 약 ${Math.round(g.mark * .85)}~${Math.round(g.mark * 1.15)}만`, w * .2, h * .52 + 56); q.font = '800 52px system-ui'; q.fillStyle = g.price > g.mark ? '#ff9a8a' : '#8af0a8'; q.fillText(`${Math.round(g.price)}만`, w * .63, h * .5); q.fillStyle = '#fff'; q.font = '700 15px system-ui'; if (g.state === 'end') q.fillText(g.msg, w * .63, h * .5 + 36); q.fillStyle = '#ffffff22'; q.fillRect(w * .4, h * .5 + 54, w * .46, 7); q.fillStyle = '#ffd23a'; q.fillRect(w * .4, h * .5 + 54, w * .46 * clamp(g.price / (g.mark * 1.75), 0, 1), 7); q.fillStyle = '#fff'; q.font = '700 14px system-ui'; q.textAlign = 'left'; q.fillText(`${g.i}/${LOTS}번째`, 14, 26); q.textAlign = 'right'; q.fillText(`차익 ${Math.round(g.sum)}만`, w - 14, 26); });
		return '🐟 경매 중';
	}

	// ---------------------------------------------------------------- 북악: down the hill against the clock
	const GAP = 170, clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`, medals = () => { const l = skyway().len; return [l / 27, l / 22, l / 16]; }; // seconds for gold, silver, bronze
	let arch = null;
	function gate(q, last) { if (!q) { if (arch) arch.visible = false; return; } if (!arch) { arch = new THREE.Mesh(new THREE.TorusGeometry(6, .22, 8, 32, Math.PI), new THREE.MeshBasicMaterial({ color: 0x4adfff, transparent: true, opacity: .8, fog: false })); c.scene.add(arch); } arch.visible = true; arch.material.color.setHex(last ? 0xffd23a : 0x4adfff); arch.position.set(q.x, q.y, q.z); arch.rotation.y = q.a; }
	function skyBegin(L) {
		const p = c.player(); let k = p.car; if (k && (k.V.light || k.V.dev || k.police || k.taxi)) { c.toast('이 차로는 나갈 수 없어요'); return; } const K = skyway(), a = K.point(12);
		if (!k) { k = new c.Car('rally', '#f2f2f0', a.x, a.z, a.a, {}); k.oneOff = true; c.board(k); c.toast('랠리카를 빌려드려요!'); }
		for (const o of c.cars.slice()) if (o !== k && !o.owned && !o.modeCar && Math.hypot(o.pos.x - a.x, o.pos.z - a.z) < 40) { if (o.ai?.mode === 'traffic') c.spawnTraffic(o, true); else if (o.oneOff) o.remove(); }
		k.pos.set(a.x, 0, a.z); k.pos.y = a.y; k.a = a.a; k.vel.set(0, 0); k.vf = 0; k.ap = null; k.gear = 'D'; k.sync(); c.snap();
		const s = []; for (let d = 12 + GAP; d < K.len - 40; d += GAP) s.push(d); s.push(K.len - 8); G = { L, car: k, t: -3, beep: 4, s, i: 0, q: K.point(s[0]), was: { x: a.x, z: a.z } }; gate(G.q); const [g1, g2, g3] = medals(); c.toast(`⛰ 금 ${clock(g1)} · 은 ${clock(g2)} · 동 ${clock(g3)}`);
	}
	function skyTick(g, dt) {
		const p = c.player(), k = g.car, K = skyway(), was = g.t; if (p.dead || k.wrecked) { stop('기록 재기 실패'); return ''; } if (p.car !== k) { stop('차에서 내려서 끝났어요'); return ''; }
		g.t += dt; if (g.t < 0) { k.vel.set(0, 0); k.vf = 0; const n = Math.ceil(-g.t); if (n < g.beep) { g.beep = n; c.tone(520, .16, 'sine', .1); } return `⛰ ${n}`; } if (was < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발!'); }
		const q = g.q, d = Math.hypot(q.x - k.pos.x, q.z - k.pos.z), fx = Math.sin(q.a), fz = Math.cos(q.a), side = o => (o.x - q.x) * fx + (o.z - q.z) * fz; // through the arch: over its line, not wide of it
		if (d < 40 && side(g.was) < 0 && side(k.pos) >= 0 && Math.abs((k.pos.x - q.x) * fz - (k.pos.z - q.z) * fx) < 9 && Math.abs(k.pos.y - q.y) < 7) { g.i++; if (g.i >= g.s.length) { const t = Math.round(g.t * 10) / 10, m = medals().findIndex(v => t <= v), rec = best('sky', t, true); stop(); pay('sky', [25000, 18000, 12000][m] ?? 6000, `${['🥇', '🥈', '🥉'][m] || '⛰'} ${clock(t)}${rec ? ' · 최고 기록!' : ''}`); return ''; } g.q = K.point(g.s[g.i]); gate(g.q, g.i === g.s.length - 1); c.tone(880, .09, 'sine', .07); }
		g.was = { x: k.pos.x, z: k.pos.z }; if (d > 420) { stop('길에서 너무 멀어져서 끝났어요'); return ''; }
		if (c.pressed.has('r')) { const b = K.point(g.i ? g.s[g.i - 1] : 12); k.pos.set(b.x, b.y, b.z); k.a = b.a; k.vel.set(0, 0); k.vf = 0; k.sync(); g.t += 3; g.was = { x: b.x, z: b.z }; c.snap(); }
		return `⛰ ${clock(g.t)} · ${g.i}/${g.s.length} · 지금까지 최고 ${today().best.sky ? clock(today().best.sky) : '없음'} · <kbd>R</kbd> 되돌아가기 (+3초)`;
	}
	const TICK = { drive: driveTick, busk: buskTick, stock: stockTick, fish: fishTick, sky: skyTick };

	// ---------------------------------------------------------------- the boards in the street
	const signs = new Map(); let lookT = 0;
	function sign(L, q) {
		const g = new THREE.Group(), tex = board(L), m = new THREE.Mesh(new THREE.BoxGeometry(1.5, .95, .07), [0, 0, 0, 0, 1, 1].map(i => i ? new THREE.MeshStandardMaterial({ map: tex, roughness: .7, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .25 }) : new THREE.MeshStandardMaterial({ color: 0x22282a, roughness: .6 })));
		m.position.y = 1.55; const dark = new THREE.MeshStandardMaterial({ color: 0x22282a, roughness: .5, metalness: .5 }); for (const s of [-.6, .6]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1.1, 8), dark); l.position.set(s, .55, 0); g.add(l); } g.add(m); g.traverse(o => { o.castShadow = o.isMesh; });
		const ox = L.id === 'sky' ? 6 : 1.6; g.position.set(q.x + (q.dx ?? Math.cos(q.a)) * ox, 0, q.z + (q.dz ?? -Math.sin(q.a)) * ox); g.position.y = c.groundY(g.position.x, g.position.z); g.rotation.y = q.dx == null ? q.a + Math.PI : Math.atan2(-q.dx, -q.dz); c.scene.add(g); return g;
	}
	function board(L) { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 243; const q = cv.getContext('2d'); q.fillStyle = '#12302a'; q.fillRect(0, 0, 384, 243); q.strokeStyle = '#ffe08a'; q.lineWidth = 8; q.strokeRect(8, 8, 368, 227); q.textAlign = 'center'; q.fillStyle = '#fff'; q.font = '78px system-ui'; q.fillText(L.e, 192, 104); q.font = '800 36px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText(L.name, 192, 164, 350); q.fillStyle = '#ffe08a'; q.font = '700 24px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText('여기서만 할 수 있어요', 192, 206); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
	const drop = g => { c.scene.remove(g); g.traverse(o => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [o.material].flat()) { m.map?.dispose(); m.dispose(); } }); };
	const marks = new Map();
	function look(dt) {
		if ((lookT -= dt) > 0) return; lookT = 1; const p = body();
		for (const L of LIST) { const q = spot(L); if (!q) continue; const d = Math.hypot(q.x - p.x, q.z - p.z), g = signs.get(L.id); if (d < 260 && !g) signs.set(L.id, sign(L, q)); else if (d > 340 && g) { drop(g); signs.delete(L.id); } let m = marks.get(L.id); if (d < 1500 && !m) marks.set(L.id, m = c.marker(q.x, q.y, q.z, 0x4adfff)); if (m) m.group.visible = d < 1500 && !G; }
	}

	return {
		update(dt) {
			look(dt); const g = G; if (!g) return ''; const p = c.player(); if (p.dead && g.L.foot) { stop('쓰러져서 끝났어요'); return ''; } if (g.L.foot && game.wanted) { stop('경찰이 와서 끝났어요'); return ''; }
			try { return TICK[g.L.id](g, dt); } catch (e) { console.error('hoods', e); stop('문제가 생겨서 멈췄어요'); return ''; }
		},
		hold() { if (!G?.L.foot) return false; const p = c.player(); p.vel.set(0, 0, 0); p.k = p.run = p.aim = p.punch = 0; p.onGround = true; p.pose(); return true; }, // standing at the table
		prompt() {
			if (G) return ''; const p = c.player(), q0 = body(); for (const L of LIST) { const q = spot(L); if (!q || Math.hypot(q.x - q0.x, q.z - q0.z) > (p.car ? 9 : 3.2) || Math.abs(q0.y - q.y) > 5 || p.car && (L.foot || Math.abs(p.car.vf) > 6)) continue;
				if (c.pressed.has('r')) { c.pressed.delete('r'); const why = c.blocked(); if (why) c.toast(why); else L.begin(L, q); return ''; } return `<kbd>R</kbd> ${L.name} · ${info(L)}`; } return '';
		},
		icons: () => { if (G) return G.to ? [{ x: G.to.x, z: G.to.z, col: '#ffd23a', label: '도착지', r: 8 }] : G.q ? [{ x: G.q.x, z: G.q.z, col: '#4adfff', label: '다음 지점', r: 7 }] : []; return LIST.flatMap(L => { const q = spot(L); return q ? [{ x: q.x, z: q.z, col: today().n[L.id] ? '#7ad0a0' : '#4adfff', label: `${L.e} ${L.name}`, r: 7 }] : []; }); },
		todo: () => LIST.flatMap(L => { const q = spot(L); return q ? [[`${today().n[L.id] ? '✅' : L.e} ${L.name}`, `${L.sub} · ${info(L)}`, q]] : []; }), line: () => { const h = today(); return `🗺 서울 한 바퀴 ${LIST.filter(L => h.n[L.id]).length}/${LIST.length}`; },
		get on() { return !!G; }, stop: () => stop(), list: LIST, spot, get state() { return G; }, begin: id => { const L = L_(id); L.begin(L, spot(L)); }, skyway,
	};
}
