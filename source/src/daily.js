// Daily missions: three a day (easy, middle, hard), the same three for everyone, drawn from the calendar day of the player's own clock.
// Other modules only report what happened with did(kind, amount); this one keeps count, pays and draws the phone page (폰 > 돈벌이 > 매일 임무).
// S.daily: day (number of the calendar day), m: [{ id, n: needed, v: done so far, ok: paid, at: places left }], streak and last (the last day with all three done).
// Money and the mark that it was paid are saved together, so loading again cannot pay twice.
import { BOTTLES } from './trophies.js';

export const PAY = [60000, 120000, 220000]; // easy, middle, hard
export const STREAK = [2e5, 4e5, 6e5, 8e5, 1e6, 1e6, 1e6]; // for all three: first day, second day in a row ... seventh and every one after it
const TOP = STREAK.indexOf(Math.max(...STREAK)) + 1; // the day from which the bonus grows no more
const LEVEL = ['쉬움', '보통', '어려움'], TOWN = 19; // the first bottles lie in the old town, near the start

const news = [];
const ears = [];
export const did = (kind, n = 1) => { news.push([kind, n]); for (const f of ears) f(kind, n); }; // from anywhere in the game
export const hear = f => { ears.push(f); }; // the lessons in earn.js listen too

const km = v => (v / 1000).toFixed(1) + 'km', times = u => v => Math.floor(v) + u, cash = v => '$' + Math.floor(v).toLocaleString('en-US');
// id, picture, name, kind it counts, amounts to choose from, text for an amount, how to do it, tap: [app] opens a phone app, a pattern shows the way to the nearest such place on the map, a word to one main.js knows (spots)
const def = (id, ic, name, kind, amounts, text, how, tap, show) => ({ id, ic, name, kind, amounts, text, how, tap, show: show || times('') });
export const POOL = [[
	def('walk', '👟', '동네 한 바퀴', 'foot', [1000, 1500, 2000], n => `걸어서 ${km(n)} 가기`, '걷거나 뛴 거리가 쌓여요', null, km),
	def('drive', '🛣️', '드라이브', 'drive', [5000, 7000, 9000], n => `차로 ${km(n)} 달리기`, '아무 차나 타고 달리면 돼요', null, km),
	def('metro', '🚇', '지하철 나들이', 'metro', [2, 3], n => `지하철 ${n}번 타기`, '역 입구에서 타요 · 요금 $2', /역$/),
	def('visit', '📍', '동네 탐방', 'visit', [3], n => `오늘의 장소 ${n}곳 들르기`, '차로 가도 돼요', 'visit'),
	def('fair', '🎡', '놀이공원 가는 날', 'fair', [2, 3], n => `미니게임 마당에서 ${n}판 하기`, '응애랜드의 범퍼카, 사격장, 농구, 망치', ['todo']),
	def('arcade', '🎳', '오락실 한 판', 'arcade', [1, 2], n => `볼링이나 스크린 골프 ${n}판 끝내기`, '오락실에서 할 수 있어요', 'arcade'),
	def('range', '🎯', '사격 연습', 'range', [15, 20, 25], n => `사격 챌린지에서 모두 ${n}발 맞히기`, '총포사 옆 사격장 · 여러 번 해서 채워도 돼요', 'range', times('발')),
	def('fish', '🎣', '강태공', 'fish', [3, 4, 5], n => `물고기 ${n}마리 낚기`, '낚싯대는 낚시점에서 $80부터', /낚시/, times('마리')),
	def('drift', '💨', '드리프트', 'drift', [400, 600, 800], n => `드리프트로 모두 ${n}점 모으기`, '달리면서 핸드브레이크를 당기고 꺾어요', null, times('점')),
	def('fast', '🏎️', '바람을 가르며', 'fast', [2000, 3000, 4000], n => `시속 100km 넘게 ${km(n)} 달리기`, '멈췄다 달려도 이어서 쌓여요', null, km),
	def('ride', '🎢', '놀이기구 타기', 'ride', [2, 3], n => `놀이기구 ${n}번 타기`, '대관람차, 롤러코스터, 바이킹 아무거나', ['todo']),
], [
	def('taxi', '🚕', '택시 기사', 'gig:taxi', [2], n => `택시 근무 ${n}번 끝내기`, '차를 타고 폰 > 돈벌이 > 일자리에서 시작해요', ['jobs']),
	def('gang', '⚔️', '거리 청소', 'gang', [6, 8, 10], n => `조직원 ${n}명 물리치기`, '누르면 조직원이 몰려 있는 동네로 안내해요', 'gang', times('명')),
	def('race', '🏁', '스트리트 레이서', 'race', [2, 3], n => `스트리트 레이스 ${n}번 완주하기`, '차를 타고 폰 > 놀이 > 레이스', ['race']),
	def('parcel', '📦', '택배 왔습니다', 'gig:parcel', [1, 2], n => `택배 근무 ${n}번 끝내기`, '차를 타고 폰 > 돈벌이 > 일자리에서 시작해요', ['jobs']),
	def('drop', '🪂', '하늘에서 뚝', 'drop', [1, 2], n => `스카이다이빙 표적에 ${n}번 내리기`, '표적에서 24m 안이면 성공이에요', ['todo']),
	def('fire', '🚒', '불이야!', 'gig:fire', [2], n => `소방관 출동 ${n}번 끝내기`, '폰 > 돈벌이 > 일자리에서 시작해요', ['jobs']),
	def('fight', '🥊', '주먹왕', 'fight', [1, 2], n => `지하 격투장에서 ${n}번 이기기`, '아무 상대나 이기면 돼요', /격투장/),
	def('deliver', '🍱', '시장 배달부', 'deliver', [4, 5], n => `시장 배달 ${n}번 하기`, '폰 > 돈벌이 > 일자리 맨 위에 있어요', ['jobs']),
	def('ems', '🚑', '구급대원', 'gig:ems', [2], n => `환자 이송 근무 ${n}번 끝내기`, '차를 타고 폰 > 돈벌이 > 일자리에서 시작해요', ['jobs']),
	def('rally', '🏆', '랠리 도전', 'rally', [1, 2], n => `랠리 ${n}번 완주하기`, '차가 없으면 빌려줘요', ['todo']),
], [
	def('vault', '🏦', '은행 금고', 'vault', [150000, 200000, 250000], n => `금고에서 현금 ${cash(n)} 담기`, '아무 은행이나 1층 금고를 뚫어요', 'bank', cash),
	def('bounty', '🎯', '현상금 사냥', 'bounty', [1, 2], n => `수배범 ${n}명 잡기`, '폰 > 놀이 > 현상금에서 고르세요', ['bounty'], times('명')),
	def('escape', '🚨', '잡을 테면 잡아 봐', 'escape', [3, 4], n => `별 ${n}개 이상에서 달아나기`, '은행 금고를 털면 별이 바로 붙어요 · 돈으로 푼 수배는 안 쳐요', null, v => v ? '성공' : '아직'),
	def('gold', '🟨', '금괴 장사', 'gold', [10, 15, 20], n => `금괴 ${n}개 팔기`, '은행 금고에서 챙겨 아지트에 가져가요', 'bank', times('개')),
	def('camp', '🪖', '비밀 서류', 'camp', [1], n => `군부대 잠입 ${n}번 성공하기`, '들켜도 서류를 들고 나오면 성공이에요', ['todo']),
	def('heist', '💼', '위험한 의뢰', 'heist', [1, 2], n => `브로커 의뢰 ${n}번 성공하기`, '뒷골목 브로커에게 받아요', /브로커/),
	def('podium', '🥇', '포디움 정상', 'podium', [1], n => `랠리에서 1등 ${n}번 하기`, '차가 없으면 빌려줘요', ['todo']),
]];
const BY = new Map(POOL.flatMap((L, k) => L.map(q => [q.id, { ...q, k }])));

const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
export const dayOf = (d = new Date()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
// each level goes through all of its missions in a shuffled order before one comes again
const order = (k, round) => { const r = rng(round * 971 + k * 7919 + 5), a = POOL[k].map((_, i) => i); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export function draw(day) {
	const out = POOL.map((L, k) => {
		const n = L.length, round = Math.floor(day / n), a = order(k, round); if (a[0] === order(k, round - 1)[n - 1]) [a[0], a[1]] = [a[1], a[0]]; // not the same one two days running
		const q = L[a[day % n]], r = rng(day * 31 + k), m = { id: q.id, n: q.amounts[Math.floor(r() * q.amounts.length)], v: 0 };
		if (q.id === 'visit') { m.at = []; while (m.at.length < m.n) { const i = Math.floor(r() * TOWN); if (!m.at.includes(i)) m.at.push(i); } }
		return m;
	});
	if (out[1].id === 'rally' && out[2].id === 'podium') { out[1] = { id: 'race', n: 2, v: 0 }; } // one rally a day is enough
	return out;
}

export function createDaily(c) {
	const { S, game, fmt } = c, P = () => c.player(), at = () => { const p = P(); return p.car ? p.car.pos : p.pos; };
	const today = () => dayOf(c.now?.());
	// the missions of today. A clock turned back a day (a flight west) keeps the ones there are
	function D() {
		const t = today(), d = S.daily; if (d && Array.isArray(d.m) && d.m.length === 3 && d.m.every(m => BY.has(m.id)) && (d.day === t || d.day === t + 1)) { for (const m of d.m) if (m.id === 'vault' && m.n >= 300000) { m.n /= 2; m.v /= 2; } return d; } // drawn before v2.92.0, when a brick was worth twice as much
		const keep = d && d.last <= t ? d : {}, fresh = d?.day === t; // same day but a mission is gone from the game: what was paid stays paid
		const m = draw(t), g = m.findIndex(q => q.id === 'gang'); if (g >= 0 && !c.spots('gang').length) m[g] = { id: 'deliver', n: 4, v: 0 }; // after the story every gang is a friend
		if (fresh) m.forEach((q, k) => { const o = d.m?.[k]; if (o?.ok) Object.assign(q, { v: q.n, ok: 1, at: undefined }); });
		return S.daily = { day: t, m, streak: keep.streak || 0, last: keep.last || 0 };
	}
	const run = d => d.last === d.day || d.last === d.day - 1 ? d.streak : 0; // days in a row so far
	const prize = n => STREAK[Math.min(Math.max(n, 1), STREAK.length) - 1], done = d => d.m.filter(m => m.ok).length;

	function finish(d, m) {
		const q = BY.get(m.id); m.v = m.n; m.ok = 1; delete m.at; S.cash += PAY[q.k]; c.tell(q.ic, `매일 임무 성공 · +${fmt(PAY[q.k])}`, `${q.name} · 오늘 ${done(d)}/3`);
		if (done(d) === 3 && d.last !== d.day) { d.streak = run(d) + 1; d.last = d.day; const v = prize(d.streak); S.cash += v; c.tell('🔥', `오늘 임무 모두 성공 · +${fmt(v)}`, `연속 ${d.streak}일째 · 내일도 다 깨면 ${fmt(prize(d.streak + 1))}`); }
		c.save(); c.redraw?.();
	}
	function count(kind, n) {
		const d = D();
		for (const m of d.m) {
			const q = BY.get(m.id); if (m.ok || q.kind !== kind) continue;
			if (kind === 'escape') { if (n >= m.n) finish(d, m); continue; }
			const was = m.v; m.v += n; if (m.v >= m.n) { finish(d, m); continue; }
			if (m.n <= 5 || was < m.n / 2 && m.v >= m.n / 2) c.tell(q.ic, `매일 임무 ${q.show(m.v)} / ${q.show(m.n)}`, q.text(m.n)); // short ones step by step, long ones half way
		}
	}

	let last = null, tickT = 0, helloT = 14;
	function update(dt) {
		for (const [k, n] of news.splice(0)) count(k, n);
		const p = at(), pl = P();
		if (last && !game.inside && !game.ride && !pl.dead) {
			const l = Math.hypot(p.x - last.x, p.z - last.z);
			if (l > 0 && l < 12 && !pl.car?.taxi) { if (pl.car) { count('drive', l); if (Math.abs(pl.car.vf) > 27.8) count('fast', l); } else if (pl.onGround !== false && l < 1.5) count('foot', l); }
		}
		last = { x: p.x, z: p.z };
		if ((tickT -= dt) > 0) return; tickT = .5;
		const d = D(), v = d.m.find(m => m.id === 'visit' && !m.ok);
		if (v && !game.inside && !game.ride && !pl.dead) { const i = v.at.find(i => Math.hypot(BOTTLES[i][1] - p.x, BOTTLES[i][2] - p.z) < 16); if (i != null) { v.at = v.at.filter(q => q !== i); count('visit', 1); } }
		if (d.hello !== d.day && (helloT -= .5) <= 0 && !c.busy()) { d.hello = d.day; c.hello(`📅 오늘의 임무 3개 · 다 깨면 ${fmt(PAY[0] + PAY[1] + PAY[2] + prize(run(d) + 1))}`); }
	}

	// ---------------------------------------------------------------- phone page
	const man = v => (v / 1e4).toLocaleString('en-US') + '만', el = (tag, css, text) => { const e = document.createElement(tag); e.style.cssText = css; if (text != null) e.textContent = text; return e; };
	const left = () => { const n = c.now?.() || new Date(), m = Math.ceil((new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1) - n) / 6e4); return m >= 60 ? `${m / 60 | 0}시간 ${m % 60}분` : `${m}분`; };
	function go(m) {
		const q = BY.get(m.id); if (m.ok) return;
		if (Array.isArray(q.tap)) { c.open(q.tap[0]); return; }
		if (!q.tap) { c.toast(`${q.ic} ${q.how}`); return; }
		const p = at(), to = m.id === 'visit' ? m.at.map(i => ({ x: BOTTLES[i][1], z: BOTTLES[i][2], label: BOTTLES[i][0] })) : typeof q.tap === 'string' ? [...c.spots(q.tap)] : c.places().filter(r => q.tap.test(r.label)), near = to.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
		if (!near) { c.toast(`${q.ic} ${q.how}`); return; }
		c.setWaypoint(null); c.setWaypoint(near.x, near.z); c.closePhone(); c.toast(`🧭 ${near.label} 길을 표시했어요`);
	}
	function app() {
		const d = D(), r = run(d), all = done(d) === 3, next = all ? d.streak : r + 1; d.seen = d.hello = d.day;
		const sc = c.phonePage('📅 매일 임무', all ? `오늘 임무를 모두 끝냈어요! 새 임무까지 ${left()}` : `새 임무까지 ${left()} · 상금은 끝내는 순간 바로 들어와요`);
		for (const m of d.m) {
			const q = BY.get(m.id), b = c.phoneBtn(sc, `${m.ok ? '✅' : q.ic} ${q.name}`, `${LEVEL[q.k]} · ${q.text(m.n)}`, null, true, () => go(m)); b.querySelector('em').textContent = fmt(PAY[q.k]); b.style.opacity = m.ok ? .6 : ''; b.style.flexWrap = 'wrap';
			if (m.ok) continue;
			const box = el('span', 'flex:1 0 100%;display:block;margin-top:6px;font:600 12px system-ui;color:#cfe3d6'), bar = el('span', 'display:block;height:7px;border-radius:4px;background:#ffffff22;overflow:hidden;margin-bottom:5px'); bar.append(el('span', `display:block;height:100%;width:${Math.min(100, m.v / m.n * 100)}%;background:#63d39b`));
			box.append(bar, el('span', '', m.id === 'escape' ? q.how : `${q.show(m.v)} / ${q.show(m.n)} · ${m.id === 'visit' ? '남은 곳: ' + m.at.map(i => BOTTLES[i][0]).join(', ') : q.how}`)); b.append(box);
		}
		const h = el('div', '', all ? `🔥 연속 ${d.streak}일째 성공` : `🔥 셋 다 깨면 +${fmt(prize(next))}`); h.className = 'shopHead'; sc.append(h);
		const row = el('div', 'display:grid;grid-template-columns:repeat(7,1fr);gap:4px;margin:4px 0 8px');
		STREAK.forEach((v, i) => { const on = i < r, now = !all && i === Math.min(next, 7) - 1; const e = el('div', `text-align:center;padding:6px 0;border-radius:9px;font:700 11px/1.45 system-ui;background:${on && !now ? '#12805c' : '#ffffff14'};outline:${now ? '2px solid #ffd23a' : 'none'}`); e.append(el('div', 'opacity:.75', i === 6 ? '7일+' : `${i + 1}일`), el('div', '', on && !now ? '✓' : man(v))); row.append(e); });
		sc.append(row, el('p', '', `날마다 셋 다 깨면 보너스가 커지고, ${TOP}일째부터는 매일 ${fmt(STREAK[6])}이에요. 하루라도 거르면 첫날부터 다시 시작해요.`));
	}
	return {
		app, update, get left() { return 3 - done(D()); }, get line() { const n = done(D()); return n === 3 ? '📅 임무 완료' : `📅 임무 ${n}/3`; }, get unread() { const d = D(); return d.seen === d.day ? 0 : 3 - done(d); },
		icons: () => { const v = S.daily?.m?.find(m => m.id === 'visit' && !m.ok); return v?.at ? v.at.map(i => ({ x: BOTTLES[i][1], z: BOTTLES[i][2], col: '#63d39b', r: 8, label: '오늘의 장소 · ' + BOTTLES[i][0] })) : []; },
	};
}
