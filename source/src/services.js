// What the counters of the shops, offices and academies of Seoul do (buildings.js: serve). Every sign in the street leads to one of these,
// or to a counter that was there before (food, bank, clothes ...).
import { SUBJECT, lesson } from './lessons.js';

// by the number of the sign in seoulnames.js, where the room itself has no counter of its own
export const SVC = { 56: 'hagwon', 57: 'hagwon', 66: 'garage', 27: 'toys', 28: 'fuel', 30: 'food', 39: 'garage', 40: 'garage', 41: 'electronics', 42: 'phone', 43: 'gym', 44: 'pilates', 45: 'snack', 47: 'paper', 48: 'book', 49: 'laundry', 50: 'flower', 51: 'realty', 52: 'realty', 53: 'optic', 54: 'photo', 55: 'dojo' };
export const SERVICE = { hagwon: '수업 듣기·상담', toys: '장난감 고르기', fuel: '주유하기', garage: '차 수리 맡기기', electronics: '전자제품 보기', phone: '휴대폰 보기', gym: '운동 배우기', pilates: '필라테스 배우기', snack: '음식 시키기', paper: '문구 고르기', book: '책 고르기', laundry: '세탁 맡기기', flower: '꽃 고르기', realty: '집 알아보기', optic: '시력 검사·안경', photo: '사진 찍기', dojo: '태권도 배우기', study: '자리 끊기', law: '법률 상담', tax: '세금 상담' };

export function createServices(ctx) {
	const { S, toast } = ctx, up = (k, v) => { S[k] = Math.min(100, (S[k] ?? 100) + v); }, wait = {};
	const ready = (k, sec) => { if ((wait[k] || 0) > ctx.game.time) return false; wait[k] = ctx.game.time + sec; return true; };
	// a workout: tires, and makes a skill grow; once in a while only
	const train = (k, name, v, cost) => () => { S.energy = Math.max(0, (S.energy ?? 100) - cost); ctx.skillUp(k, v); wait[k] = ctx.game.time + 20; toast(`${name} 능력치가 올랐어요`); return true; }, fit = k => (S.energy ?? 100) >= 12 && !((wait[k] || 0) > ctx.game.time);
	const work = (k, f) => () => { ctx.body.train(k, 1); return f(); }; // a lesson does as much for the body as a good set (body.js)
	const E = v => () => up('energy', v), H = (v, rich) => () => ctx.eat(v, rich), L = v => () => up('health', v);
	// [title, line, [[what, what it does, price, act, may one?]]]
	const M = {
		toys: ['🧸', '아기 손님 환영!', [['딸랑이 흔들어 보기', '피로 회복 +5', 2, E(5)], ['블록 한 상자', '피로 회복 +20', 15, E(20)], ['인형 뽑기 한 판', '셋에 하나는 $10에 되팔 수 있어요', 3, () => { const w = Math.random() < .33; if (w) S.cash += 10; toast(w ? '🧸 뽑았다! $10에 팔았어요' : '🧸 아깝게 놓쳤어요'); return true; }]]],
		electronics: ['📺', '새 물건이 많아요.', [['무선 이어폰', '음악 듣고 피로 회복 +25', 30, E(25)], ['안마기 써 보기', '피로 회복 +10', 0, () => { if (!ready('massage', 120)) { toast('다른 손님 차례예요'); return true; } up('energy', 10); }], ['전기밥솥 밥 한 공기', '배고픔 +35', 4, H(35)]]],
		phone: ['📱', '새 폰도, 헌 폰도 봐 드려요.', [['액정 닦기', '눈이 편해져 피로 회복 +5', 1, E(5)], ['새 노래 받기', '피로 회복 +15', 6, E(15)], ['응애 증권 앱 깔기', '주식 화면을 바로 열어요', 0, () => { ctx.closeShop(); ctx.openApp('stock'); return true; }]]],
		gym: ['🏋️', '오늘도 한 세트 더!', [['개인 지도 받기', '근력 상승 · 피로 −12', 20, work(0, train('strength', '근력', 1.5, 12)), () => fit('strength')], ['단백질 음료', '4분 동안 운동 효과 1.5배 · 체력 +20 · 배고픔 +20', 5, () => { up('health', 20); ctx.eat(20, 0, true); }]]],
		pilates: ['🧘', '숨을 내쉬면서 천천히.', [['한 시간 수업', '체력 능력치 상승 · 피로 −12', 25, work(1, train('stamina', '체력', 1.5, 12)), () => fit('stamina')], ['스트레칭', '체력 +15', 5, L(15)]]],
		dojo: ['🥋', '태권! 도복은 빌려 드려요.', [['발차기 수련', '근력 상승 · 피로 −12', 20, work(2, train('strength', '근력', 1.8, 12)), () => fit('strength')], ['품새 수련', '체력 능력치 상승 · 피로 −12', 20, work(1, train('stamina', '체력', 1.8, 12)), () => fit('stamina')], ['사범님 물 한 잔', '피로 회복 +5', 0, () => { if (!ready('dojo', 60)) { toast('방금 마셨어요'); return true; } up('energy', 5); }]]],
		snack: ['🍜', '자리로 가져다 드려요.', [['짜장라면과 달걀', '배고픔 +60', 6, H(60, 1)], ['핫바', '배고픔 +30', 3, H(30, .8)], ['얼음 커피', '피로 회복 +35', 3, E(35)]]],
		paper: ['✏️', '준비물은 여기 다 있어요.', [['뽑기 지우개', '피로 회복 +5', 1, E(5)], ['색연필 한 통', '그림 그리며 피로 회복 +15', 6, E(15)], ['문방구 떡볶이맛 과자', '배고픔 +15', 1, H(15, 1)]]],
		book: ['📚', '천천히 골라 보세요.', [['만화책 읽기', '피로 회복 +20', 4, E(20)], ['운전 교본', '운전 능력치 상승', 25, () => { ctx.skillUp('driving', .8); wait.drivebook = ctx.game.time + 120; }, () => !((wait.drivebook || 0) > ctx.game.time)], ['책 읽으며 커피 한 잔', '피로 회복 +30', 6, E(30)]]],
		laundry: ['🧺', '새 옷처럼 만들어 드려요.', [['입은 옷 빨래', '뽀송뽀송 · 피로 회복 +15', 8, E(15)], ['이불 빨래', '푹 잔 듯 피로 회복 +35', 20, E(35)]]],
		flower: ['💐', '향기부터 맡아 보세요.', [['장미 한 송이', '피로 회복 +8', 3, E(8)], ['꽃다발', '피로 회복 +25', 18, E(25)], ['꽃차 한 잔', '체력 +10', 3, L(10)]]],
		optic: ['👓', '한 줄씩 읽어 보세요.', [['시력 검사하고 렌즈 맞추기', '사격 능력치 상승', 40, () => { ctx.skillUp('shooting', .8); wait.optic = ctx.game.time + 180; }, () => !((wait.optic || 0) > ctx.game.time)], ['눈 마사지', '피로 회복 +15', 5, E(15)]]],
		photo: ['📷', '하나, 둘, 셋!', [['증명사진', '잘 나왔어요 · 피로 회복 +5', 10, () => { ctx.tone(1800, .05, 'square', .06); up('energy', 5); }], ['백일 기념사진', '웃음 가득 · 피로 회복 +20', 30, () => { ctx.tone(1800, .05, 'square', .06); up('energy', 20); }]]],
		study: ['📖', '조용히 부탁드려요.', [['두 시간 이용권', '집중해서 피로 회복 +25', 5, E(25)], ['하루 이용권', '피로 회복 +50', 12, E(50)], ['캔 커피', '피로 회복 +20', 2, E(20)]]],
		law: ['⚖️', '차근차근 말씀해 보세요.', [['벌금 상담 받고 자수하기', '수배를 풀어 드려요', () => ctx.game.wanted * 3600, () => { ctx.surrender(); ctx.closeShop(); return true; }, () => ctx.game.wanted > 0 && !ctx.game.heist && ctx.canSurrender()], ['차 한 잔', '피로 회복 +5', 1, E(5)]]],
		tax: ['🧾', '영수증은 챙겨 오셨어요?', [['세금 돌려받기 신청', '가끔 돈이 나와요', 5, () => { const n = 10 + Math.random() * 40 | 0; wait.tax = ctx.game.time + 900; S.cash += n; toast(`🧾 ${ctx.fmt(n)}를 돌려받았어요`); return true; }, () => !((wait.tax || 0) > ctx.game.time)], ['응애 증권 상담', '주식 화면을 열어요', 0, () => { ctx.closeShop(); ctx.openApp('stock'); return true; }]]],
		garage: ['🔧', '타고 온 차를 봐 드려요.', [['차 고치기', '차체를 새것처럼', 150, () => { ctx.carCare('fix'); }, () => ctx.carCare('worn')], ['정비소 커피', '피로 회복 +20', 2, E(20)]]],
		fuel: ['⛽', '가득 채워 드릴까요?', [['가득 넣기', '타고 온 차에 넣어요', () => ctx.carCare('price'), () => { ctx.carCare('fuel'); }, () => ctx.carCare('price') > 0], ['캔 커피', '피로 회복 +20', 2, E(20)], ['소시지', '배고픔 +25', 2, H(25, .8)]]],
	};
	// ---------------------------------------------------------------- academies
	const FEE = 15, DIPLOMA = { 3: 500, 6: 1500, 10: 5000 }; let now = null; // the lesson going on
	const level = sub => Math.min(10, (S.study ||= {})[sub] || 0);
	function academy(list, sub, name, room) {
		const [t, icon] = SUBJECT[sub] || SUBJECT.math, again = () => ctx.reopen('hagwon'); if (now && (now.room !== room || now.sub !== sub)) now = null;
		if (!now) {
			const lv = level(sub), next = [3, 6, 10].find(v => v > lv); ctx.title(`${icon} ${name}`, `${t} ${lv}단계${next ? ` · ${next}단계가 되면 장학금 ${ctx.fmt(DIPLOMA[next])}` : ' · 최고 단계예요!'}`);
			ctx.item(list, '#ffd76a', `${t} 수업 듣기`, (S.energy ?? 100) < 8 ? '너무 졸려서 못 듣겠어요' : '다섯 문제 가운데 넷을 맞히면 한 단계 올라가요', FEE, (S.energy ?? 100) >= 8, () => { S.energy -= 5; now = { room, sub, i: 0, good: 0, L: lesson(sub, lv) }; again(); });
			ctx.item(list, '#9fd7ff', '간식 시간', '배고픔 +20', 2, true, () => { ctx.eat(20, .6); toast('🍪 냠냠'); again(); });
			for (const k in S.study) if (k !== sub && S.study[k]) ctx.item(list, '#5a6a72', `${SUBJECT[k][0]} ${level(k)}단계`, '다른 학원에서 배운 과목', null, false, () => { }); return;
		}
		const q = now.L[now.i]; ctx.title(`${icon} ${q.q}`, `${now.i + 1}번째 문제 · 맞힌 문제 ${now.good}개`);
		q.a.forEach((a, k) => ctx.item(list, ['#ff8a8a', '#ffd76a', '#8ad06a', '#8fd0ff'][k], a, '', null, true, () => {
			const ok = k === q.ok; if (ok) now.good++; ctx.tone(ok ? 880 : 220, .15, ok ? 'sine' : 'square', .06); if (!ok) toast(`정답은 "${q.a[q.ok]}"`); if (++now.i < 5) return again();
			const g = now.good, was = level(sub); now = null; if (g >= 4 && was < 10) { S.study[sub] = was + 1; const d = DIPLOMA[was + 1]; if (d) S.cash += d; toast(`🎓 ${t} ${was + 1}단계! ${g}개 맞힘${d ? ` · 장학금 ${ctx.fmt(d)}` : ''}`); } else toast(g >= 4 ? `👏 ${g}개 맞힘! 역시 최고 단계` : `${g}개 맞힘 · 넷을 맞히면 올라가요`); again();
		}));
	}
	function shop(kind, list, room, name, sub) {
		if (kind === 'hagwon') { academy(list, sub || 'math', name, room); return true; } const m = M[kind]; if (!m) return false;
		ctx.title(`${m[0]} ${name}`, m[1]); for (const [t, d, price, fn, may] of m[2]) { const p = typeof price === 'function' ? price() : price; ctx.item(list, '#e7ca79', t, d, p, may ? !!may() : true, () => { if (fn() === true) { if (ctx.shopOpen()) ctx.reopen(kind); return; } toast(`${t} · ${d}`); ctx.reopen(kind); }); }
		return true;
	}
	return { shop, has: k => k === 'hagwon' || !!M[k] };
}
