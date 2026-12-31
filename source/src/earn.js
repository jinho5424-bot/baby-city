// Learning to earn money, and always knowing what to do next. Two things in one place:
//  - the lessons: seven short ones, each learned by doing it (deliver, buy a car, drive for money, see the daily missions, save up, buy a shop, collect from it).
//    The card at the top of the screen (#tut, shared with the first tutorial) says the one thing to do now, the button to press next glows (.earnHere),
//    also inside the phone and the car shop, and the way is on the map. They start by themselves after the first tutorial, for new players only.
//  - the page 폰 > 돈벌이 > 돈 버는 길: what is best to do now with the money there is, the next thing to save for, and every way to earn, the easy ones first.
// Nothing here pays: all money comes from the jobs themselves.
// S.earn: { i: lesson, on: card shown, end: all done, no: offered or put away, told: price of the dearest shop we told about, seen: tip looked at }
import { hear, PAY } from './daily.js';
import { BUSINESSES } from './business.js';

const HATCH = 1400, FIRST = BUSINESSES[0], BIG = 3e6; // from this much money on nobody is a beginner
export function createEarn(c) {
	const { S, $, game, fmt } = c, P = () => c.player(), E = () => S.earn ||= {};
	const at = () => { const p = P(); return p.car ? p.car.pos : game.inside?.back || p.pos; }, far = q => { const p = at(); return Math.hypot(q.x - p.x, q.z - p.z); };
	const metres = d => d >= 1000 ? (d / 1000).toFixed(1) + 'km' : Math.round(d / 5) * 5 + 'm';
	const owns = id => !!S.biz?.includes(id), shops = () => S.biz?.length || 0, wheels = () => S.cars.length > 0 || !!P().car && !P().car.taxi;
	const nearest = f => { let b = null, d = 1e9; for (const q of c.places()) if (!q.zone && f(q)) { const r = far(q); if (r < d) { d = r; b = q; } } return b; };
	const dealer = () => nearest(q => q.k === 'car' || q.label === '자동차 매장');
	const guide = (q, name) => { if (!q) { c.toast('지도에서 찾지 못했어요'); return; } c.setWaypoint(null); c.setWaypoint(q.x, q.z); c.closePhone(); c.toast(`🧭 ${name} · 지도의 분홍 선을 따라가세요 (${metres(far(q))})`); };
	const toDealer = () => guide(dealer(), '자동차 매장');

	// ---------------------------------------------------------------- the lessons
	let done = new Set(), got = 0, mark = null, mine = null, shown = '', shownAt = 0, endAt = 0, lit = null, lot = null, lotAt = 0;
	hear(kind => { done.add(kind.split(':')[0]); });
	const phone = 'phone', open = t => c.touch() ? `폰 버튼을 누르고 ${t}` : c.pad() ? `${c.key('UP')} 버튼으로 폰을 열고 ${t}` : `T 키로 폰을 열고 ${t}`;
	const tap = path => ({ path, d: c.ui() === phone ? '반짝이는 곳을 누르세요.' : open('반짝이는 곳을 차례로 누르세요.') });
	const F = () => c.touch() ? '하얀 버튼을' : c.pad() ? `${c.key('Y')} 버튼을` : 'F 를';
	// each: over() is it learned; now() what to do at this moment: { k: which moment, t: title, d: text, path: what glows in the phone, to: where to go, way: put it on the map }
	const LESSONS = [
		{ over: () => done.has('deliver') || done.has('gig'), now() {
			const j = game.job; if (j) return { k: 'go', t: '배달하러 가기', d: `주황색 빛기둥까지 가면 ${fmt(j.pay)}를 받아요. 걸어가도 되고, 지도의 분홍 선이 길이에요.`, to: j.target };
			return { k: 'ask', t: '첫 돈 벌기: 배달', ...tap(['money', 'jobs', /시장 배달/]) };
		} },
		{ over: () => S.cars.length > 0, now() {
			if (S.cash < HATCH) return game.job ? LESSONS[0].now() : { k: 'poor', t: '배달 한 번 더 하기', ...tap(['money', 'jobs', /시장 배달/]) };
			if (!lot || game.time - lotAt > 20) { lot = dealer(); lotAt = game.time; } const q = lot; if (!q) return { k: 'none', t: '내 차 사기', d: '지도에서 자동차 매장을 찾아가세요.' };
			if (c.ui() === 'shop') return { k: 'shop', t: '내 차 사기', d: '도심형 해치백을 고르고 구매하기를 누르세요.', shop: true };
			return far(q) < 5 ? { k: 'door', t: '매장 열기', d: `${F()} 누르면 매장이 열려요. 도심형 해치백이 ${fmt(HATCH)}로 싸고 좋아요.`, to: q } : { k: 'way', t: '내 차 사러 가기', d: `차가 있으면 돈을 더 많이 벌어요. 분홍 선을 따라 자동차 매장으로 가세요. 가장 싼 자동차는 ${fmt(HATCH)}예요.`, to: q, way: true };
		} },
		{ over: () => done.has('gig'), now() {
			const g = game.gig; if (g) { const s = g.stops[g.i]; return { k: 'gig' + g.i, t: s.label, d: `파란 표시로 가서 차를 멈추고 기다리세요. ${g.stops.length}곳을 다 돌면 돈이 들어와요.`, to: s }; }
			if (P().car && !P().car.taxi) return { k: 'job', t: '택시 기사로 일하기', path: ['money', 'jobs', /택시 기사/], d: tap([]).d + ' 손님을 태워다 주면 한 번에 $10,000 넘게 벌어요.' };
			const own = c.ownedCars().filter(k => !k.wrecked).sort((a, b) => far(a.pos) - far(b.pos))[0];
			if (own && far(own.pos) < 150) return { k: 'in', t: '내 차 타기', d: `파란 표시가 있는 차 옆으로 가서 ${F()} 누르세요.`, to: own.pos };
			return { k: 'call', t: '내 차 부르기', ...tap(['car', 'valet', /./]) };
		} },
		{ over: () => done.has('page:daily'), now: () => ({ k: 'day', t: '매일 임무 보기', path: ['money', 'daily'], d: `날마다 임무 3개가 나와요. 쉬운 것 하나만 깨도 ${fmt(PAY[0])}예요. ${tap([]).d}` }) },
		{ over: () => shops() > 0 || S.cash >= FIRST.price, now: () => ({ k: 'save', t: `${fmt(FIRST.price)} 모으기`, d: `다 모으면 저절로 돈이 쌓이는 가게를 살 수 있어요. 일자리나 매일 임무로 모아 보세요. 지금 ${fmt(S.cash)}`, part: S.cash / FIRST.price }) },
		{ over: () => shops() > 0, now: () => S.cash < FIRST.price ? LESSONS[4].now() : { k: 'buy', t: '내 가게 사기', path: ['money', 'biz', new RegExp(FIRST.name)], d: `${FIRST.name}는 1분에 ${fmt(FIRST.hr)}부터 벌어 줘요. ${tap([]).d}` } },
		{ over: () => (S.bizEarned || 0) > got, now: () => (S.bizPot || 0) < 1 ? { k: 'wait', t: '가게가 돈 버는 중', d: '조금만 기다리면 첫 수익이 쌓여요.' } : { k: 'take', t: '가게 수익 받기', path: ['money', 'biz', /수익 받기/], d: `${tap([]).d} 가게에 직접 가서 받으면 10% 더 줘요.` } },
	];
	const learning = () => !!S.earn?.on, quiet = () => game.story || game.heist || game.fight || game.race || game.ride || game.seat || game.fair || P().dead || c.away();

	function start(again) { const e = E(); Object.assign(e, { on: 1, i: again ? 0 : Math.min(e.i || 0, LESSONS.length - 1), no: 1 }); if (again) e.end = 0; enter(); c.save(); tick(); }
	function enter() { done = new Set(); got = S.bizEarned || 0; shown = ''; endAt = 0; lot = null; }
	function drop() { mark && (mark.group.visible = false); if (mine && S.waypoint && Math.hypot(S.waypoint.x - mine.x, S.waypoint.z - mine.z) < 2) c.setWaypoint(null); mine = null; glow(null); }
	function stop() { const e = E(); e.on = 0; e.no = 1; endAt = 0; drop(); $('tut').hidden = true; c.save(); if (!e.end) c.toast('폰 > 돈벌이 > 돈 버는 길에서 언제든 이어서 배울 수 있어요'); }
	function card(n, step, part) {
		const el = $('tut'), key = step + n.k, now = Date.now(); if (key !== shown) { shown = key; shownAt = now; el.classList.remove('mini'); el.dataset.folded = ''; } // a new thing to do unfolds the card, after a while only its title stays
		else if (!el.dataset.folded && now - shownAt > 16000) { el.dataset.folded = '1'; el.classList.add('mini'); }
		const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; }; put('tutStep', step + (n.to ? ` · ${metres(far(n.to))}` : '')); put('tutTitle', n.t); put('tutText', c.say(n.d)); put('tutKeys', ''); put('tutSkip', endAt ? '닫기' : '그만하기');
		$('tutProg').style.width = Math.min(1, part) * 100 + '%'; el.hidden = false;
	}
	// what glows: the last thing of the path that is on the phone's screen now, else the way back; with the phone shut its button
	function glow(n) {
		let el = null; const ui = c.ui();
		if (n?.path) {
			if (ui !== phone) { if (!ui) el = document.querySelector('#pad [data-key="t"]'); } else {
				const sc = $('phScreen'), hit = q => q instanceof RegExp ? [...sc.querySelectorAll('.item')].find(b => !b.dataset.app && !b.disabled && b.querySelector('strong') && q.test(b.textContent)) : sc.querySelector(`[data-app="${q}"]`);
				const page = n.path.findLastIndex(q => hit(q)); el = page >= 0 && (page > 0 || sc.classList.contains('phHome')) ? hit(n.path[page]) : null; if (!el) el = sc.querySelector('.phBack');
			}
		} else if (n?.shop) el = $('shopList').querySelector('.csBuy .btn:not(:disabled)') || [...$('shopList').querySelectorAll('.csOpen')].find(b => /해치백/.test(b.textContent));
		if (el === lit && (!el || el.classList.contains('earnHere'))) return; lit?.classList.remove('earnHere'); lit = el; if (el) { el.classList.add('earnHere'); if (ui) el.scrollIntoView?.({ block: 'center' }); }
	}
	function tick() {
		if (!game.started || !P() || c.first()) { if (lit) glow(null); if (mark) mark.group.visible = false; return; }
		const e = S.earn; if (!e?.on) { hints(); return; }
		if (endAt) { if (Date.now() > endAt) { stop(); return; } } else {
			let n = 0; while (e.i < LESSONS.length && LESSONS[e.i].over() && n++ < 9) { e.i++; enter(); }
			if (n) { drop(); c.tone(990, .12, 'sine', .1); c.save(); if (e.i >= LESSONS.length) { e.end = 1; endAt = Date.now() + 16000; c.tone(1320, .25, 'sine', .1); } else c.toast(`👍 잘했어요! 돈 벌기 ${e.i} / ${LESSONS.length}`); }
		}
		const ui = c.ui(), hide = quiet() || ui && ui !== phone || ui && c.touch(); // on a phone the glow says it all
		if (endAt) { glow(null); if (hide) $('tut').hidden = true; else card({ k: 'end', t: '이제 혼자서도 벌 수 있어요!', d: '다음에 뭘 할지 모르겠으면 폰 > 돈벌이 > 돈 버는 길을 여세요. 지금 하기 좋은 일을 골라 줘요.' }, `돈 벌기 ${LESSONS.length} / ${LESSONS.length}`, 1); return; }
		const n = LESSONS[e.i].now(); if (hide) $('tut').hidden = true; else card(n, `돈 벌기 ${e.i + 1} / ${LESSONS.length}`, (e.i + (n.part || 0)) / LESSONS.length);
		glow(quiet() ? null : n); if (!mark) { mark = c.marker(); mark.group.visible = false; }
		const m = n.to && !game.job && !game.gig && !quiet(); mark.group.visible = !!m; if (m) mark.group.position.set(n.to.x, c.groundY(n.to.x, n.to.z), n.to.z);
		if (n.way && !quiet() && !S.waypoint) { mine = { x: n.to.x, z: n.to.z }; c.setWaypoint(n.to.x, n.to.z); } else if (!n.way && mine) { const w = S.waypoint; if (w && Math.hypot(w.x - mine.x, w.z - mine.z) < 2) c.setWaypoint(null); mine = null; }
	}

	// ---------------------------------------------------------------- what to do next
	// the best thing to do now: { id, ic, t: what, d: why, go }
	function next() {
		const buy = BUSINESSES.filter(b => !owns(b.id) && b.price <= S.cash * (shops() ? .9 : 1)).at(-1);
		if (!wheels()) return S.cash < HATCH ? { id: 'walk', ic: '🍱', t: '시장 배달하기', d: '걸어서도 할 수 있어요', go: () => c.open('jobs') } : { id: 'car', ic: '🚗', t: '내 차 사기', d: `가장 싼 자동차는 ${fmt(HATCH)} · 차가 있으면 일자리가 늘어요`, go: toDealer };
		if (buy) return { id: 'biz' + buy.id, ic: buy.icon, t: `${buy.name} 사기`, d: `1분에 ${fmt(buy.hr)}부터 저절로 쌓여요 · ${fmt(buy.price)}`, go: () => c.open('biz') };
		const left = c.dailyLeft(); if (left) return { id: 'daily', ic: '📅', t: '매일 임무 깨기', d: `오늘 ${left}개 남았어요 · 하나에 ${fmt(PAY[0])}부터`, go: () => c.open('daily') };
		return { id: 'jobs', ic: '💼', t: '일자리에서 일하기', d: '택시, 택배, 구급대원 · 한 번에 $12,000~25,000', go: () => c.open('jobs') };
	}
	const goal = () => BUSINESSES.find(b => !owns(b.id) && b.price > S.cash);
	// [picture, name, what it pays, what it takes, go, word on the right, can it be done now]
	const car = () => P().car && !P().car.taxi;
	const WAYS = () => {
		const spot = k => nearest(q => q.k === k), way = (k, name) => { const q = spot(k); return [() => guide(q, name), q ? metres(far(q)) : '']; };
		const fence = c.fences().map(q => [far(q), q]).sort((a, b) => a[0] - b[0])[0]?.[1];
		return [
			['🍱', '시장 배달', '$5,000~15,000', '걸어서도 돼요', () => c.open('jobs'), '보기'],
			['💼', '일자리', '$12,000~25,000', '택시, 택배, 구급대원 · 차에 타고 시작', () => c.open('jobs'), '보기'],
			['📖', '스토리', '$10,000부터', '처음 두 미션을 깨면 차도 공짜로 줘요', () => c.open('story'), '보기'],
			['📅', '매일 임무', `${fmt(PAY[0])}~${fmt(PAY[2]).slice(1)}`, '날마다 3개 · 셋 다 깨면 보너스', () => c.open('daily'), '보기'],
			['🏢', '내 가게', `1분에 ${fmt(FIRST.hr)}부터`, `${fmt(FIRST.price)}부터 살 수 있어요 · 저절로 쌓여요`, () => c.open('biz'), '보기'],
			['🏁', '스트리트 레이스', '$15,000부터', '차에 타고 시작 · 시간 안에 완주', () => car() ? c.open('race') : c.toast('🚗 차에 타고 다시 눌러 주세요'), car() ? '시작' : '🔒 차'],
			['🎣', '낚시', '한 마리 $50~2,000', '낚싯대 $80 · 느긋하게', ...way('fish', '낚시점')],
			['🌱', '농사', '한 밭에 $500~1,700', '게임을 꺼도 자라요', ...way('farm', '농장')],
			['💰', '훔친 차 팔기', '$5,000~75,000', '잠긴 차를 열어 장물아비에게 · 경찰 조심', () => guide(fence, '장물아비'), fence ? metres(far(fence)) : ''],
			['🎯', '현상금 사냥', '$25,000~170,000', '수배범을 잡아요 · 싸울 준비를 하고 가세요', () => c.open('bounty'), '보기'],
			['🕶️', '브로커 의뢰', '$90,000~280,000', '위험해요 · 경찰이 쫓아와요', ...way('crime', '뒷골목 브로커')],
			['👹', '보스 레이드', '$100,000~1,000,000', '아주 어려워요 · 친구와 함께', () => c.open('boss'), '보기'],
		];
	};
	function app() {
		const e = E(), n = next(), g = goal(), sc = c.phonePage('🧭 돈 버는 길', `지금 가진 돈 ${fmt(S.cash)}`), head = t => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; sc.append(h); };
		const btn = (t, d, tag, go) => { const b = c.phoneBtn(sc, t, d, null, true, go); b.querySelector('em').textContent = tag; return b; }; e.seen = n.id;
		if (!e.on) btn(e.end ? '📖 처음부터 다시 배우기' : e.i ? '📖 이어서 배우기' : '📖 하나씩 따라 하며 배우기', e.end ? '배달부터 내 가게까지' : `${e.i || 0} / ${LESSONS.length} 배웠어요`, '시작', () => { c.closePhone(); start(e.end); });
		head('지금 하기 좋은 일'); btn(`${n.ic} ${n.t}`, n.d, '하기', n.go).style.outline = '2px solid #63d39b';
		if (g) {
			const b = document.createElement('div'); b.className = 'earnGoal'; b.innerHTML = '<b></b><span><i></i></span>'; b.querySelector('b').textContent = `다음 목표 ${g.icon} ${g.name} · ${fmt(g.price - S.cash)} 더 모으면 살 수 있어요`; b.querySelector('i').style.width = Math.max(2, Math.min(100, S.cash / g.price * 100)) + '%'; sc.append(b);
		}
		head('돈 버는 방법 · 쉬운 것부터'); for (const [ic, t, pay, need, go, tag] of WAYS()) btn(`${ic} ${t} · ${pay}`, need, tag, go);
	}

	// ---------------------------------------------------------------- for those who are not being taught
	let offerAt = 0, tip = null;
	function hints() {
		tip = S.cash < BIG && !S.admin ? next() : null; if (c.busy() || S.admin) return; const e = S.earn;
		if (!e?.no) { // somebody who played before the lessons were there: asked once
			if (S.cash > BIG || shops() || (S.jobEarned || 0) > 200000) return; offerAt ||= Date.now() + 25000; if (Date.now() < offerAt) return; E().no = 1; c.save();
			if (c.touch()) c.ask('💰 돈 버는 법을 하나씩 배워 볼까요?', '배우기', () => start()); else c.tell('💰', '돈 버는 법을 하나씩 배워 보세요', '폰 > 돈벌이 > 돈 버는 길'); return;
		}
		if (tip?.id.startsWith('biz') && (e.i || e.end)) { const b = BUSINESSES.find(q => 'biz' + q.id === tip.id); if (b.price > (e.told || 0)) { e.told = b.price; c.save(); c.tell(b.icon, `이제 ${b.name}을 살 수 있어요`.replace(/([가-힣])을 살/, (_, k) => k + ((k.charCodeAt(0) - 0xac00) % 28 ? '을' : '를') + ' 살'), '폰 > 돈벌이 > 돈 버는 길에서 볼 수 있어요'); } }
	}
	setInterval(() => { try { tick(); } catch (err) { if (!tick.bad) console.error('earn', err); tick.bad = 1; } }, 250);
	return {
		app, start, stop, tick, next, toDealer, LESSONS, get on() { return learning(); },
		get short() { return learning() && S.earn.i < 2; }, // the first deliveries of a learner are close by
		fresh() { if (!S.earn) start(); }, // after the first tutorial
		page(id) { done.add('page:' + id); }, // a page of the phone was looked at
		get unread() { return !learning() && S.earn?.no && (S.earn.i || S.earn.end) && tip && S.earn.seen !== tip.id ? 1 : 0; },
		get line() { return tip && !learning() ? `<b>다음 할 일</b>${tip.ic} ${tip.t}. 더 많은 방법은 폰 > 돈벌이 > 돈 버는 길에 있어요.` : ''; },
	};
}
