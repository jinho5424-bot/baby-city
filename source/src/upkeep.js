// What owning things costs. Every EVERY game minutes (30 real minutes of play) a bill comes: rent or housing costs, taxes on cars and aircraft,
// insurance, the shops' rent and wages, the suit's service, and what wrecked cars cost to rebuild. It is paid from the cash, then the savings,
// then the shops' safe. What is missing stays open (S.due); nobody loses anything he owns over it, only the insurance and the valet wait.
// S.billT: minutes since the last bill. S.fix: repairs that go on the next one. S.insured: the car insurance is on. Admins see their bill but pay nothing.
export const EVERY = 30 * 60;
export const RATE = { home: .005, car: .005, air: .006, cover: .005, biz: 4, rent: 2000, suit: 250000 }; // shares of the price; biz: minutes of plain income
export const TAX = .15; // on what the shops earn
const BODY = .03, WRECK = .1, OWN = .2; // of the car's price: a body beaten to nothing, a wreck; what an insured owner pays of that himself

// c: { S, fmt, toast, tell(icon, title, text), save, tone, phonePage, phoneBtn, assets(), flying(): in the suit, bizCost(): the shops' plain income a minute, ownedCars(), ready() }
export function createUpkeep(c) {
	const { S, fmt } = c, round = v => Math.round(v), part = () => S.insured ? OWN : 1;
	const free = () => !!S.admin;
	function lines() { // [name, amount]
		const a = c.assets(), L = [];
		L.push(a.homeVal > 0 ? ['🏠 집과 차고 관리비', round(a.homeVal * RATE.home)] : ['🏠 월세', RATE.rent]);
		if (a.carVal > 0) L.push(['🚗 자동차세', round(a.carVal * RATE.car)]);
		if (S.insured && a.carVal > 0) L.push(['🛡️ 자동차 보험료', round(a.carVal * RATE.cover)]);
		if (a.airVal > 0) L.push(['✈️ 비행기와 배 보관료', round(a.airVal * RATE.air)]);
		const b = c.bizCost(); if (b > 0) L.push(['🏢 가게 임대료와 월급', round(b * RATE.biz)]);
		if (S.suitUsed) L.push(['⚡ 비행 슈트 정비비', RATE.suit]);
		if (S.fix > 0) L.push(['💥 부서진 차 수리비', round(S.fix)]);
		return L;
	}
	const sum = L => L.reduce((a, l) => a + l[1], 0);
	function take(n) { // returns what could not be paid
		for (const k of ['cash', 'savings', 'bizPot']) { if (n <= 0) break; const v = Math.min(n, Math.max(0, Math.floor(S[k] || 0))); if (v) { S[k] -= v; n -= v; } }
		return n;
	}
	function bill() {
		const n = sum(lines()); S.billT = 0; S.fix = 0; S.suitUsed = false;
		if (free()) { c.save(); return; }
		const before = S.due || 0, left = take(n + before); S.due = left; S.paidBills = (S.paidBills || 0) + n + before - left;
		c.tell('🧾', `고지서 ${fmt(n + before)}${left ? '' : ' 납부 완료'}`, left ? `${fmt(left)}이 밀렸어요 · 폰 > 돈벌이 > 고지서` : '자세한 내용은 폰 > 돈벌이 > 고지서'); c.tone(520, .15, 'sine', .07); c.save();
	}
	function update(min) {
		if (!c.ready()) return; if (c.flying()) S.suitUsed = true;
		for (const k of c.ownedCars()) { // a wreck goes on the bill when it happens, so that neither a late insurance nor loading again gets round it
			if (!k.wrecked) { k.billed = false; continue; } if (k.billed) continue; k.billed = true; if (free()) continue;
			const v = round((k.V.price || 0) * WRECK * part()); if (v < 1) continue; S.fix = (S.fix || 0) + v; c.toast(`💥 ${k.V.name} 수리비 ${fmt(v)} · 다음 고지서에 나와요${S.insured ? ' (보험으로 80% 할인)' : ''}`); c.save();
		}
		S.billT = (S.billT || 0) + min; if (S.billT >= EVERY) bill();
	}
	// what mending a car costs: base is the old flat price, the rest goes by what the car is worth and how bad it looks
	function repair(k, base) { if (k?.ownIdx == null || free()) return base; return base + round((k.V.price || 0) * BODY * Math.max(.05, 1 - k.health / 100) * part()); }
	const blocked = () => (S.due || 0) > 0 && !free();
	function app() {
		const L = lines(), sc = c.phonePage('🧾 고지서', `${Math.max(1, Math.ceil((EVERY - (S.billT || 0)) / 60))}분 뒤에 나와요. 30분 놀 때마다 한 번이고, 게임을 끄면 시간이 안 가요.`), again = () => app();
		if (free()) { const p = document.createElement('p'); p.textContent = '관리자는 돈을 안 내요. 아래는 다른 플레이어라면 낼 돈이에요.'; sc.append(p); }
		if (blocked()) c.phoneBtn(sc, '⚠️ 밀린 돈 내기', '다 내기 전에는 보험과 차 호출을 못 써요', null, true, () => { const was = S.due; S.due = take(was); S.paidBills = (S.paidBills || 0) + was - S.due; c.toast(S.due ? `🧾 있는 만큼 냈어요 · ${fmt(S.due)} 남았어요` : '🧾 밀린 돈을 다 냈어요'); again(); }).querySelector('em').textContent = fmt(S.due);
		const p = document.createElement('div'); p.className = 'phBank'; for (const [t, v] of [...L, ['합계', sum(L)]]) { const d = document.createElement('div'), b = document.createElement('b'); d.textContent = t; b.textContent = fmt(v); d.append(b); p.append(d); } sc.append(p);
		c.phoneBtn(sc, `🛡️ 자동차 보험 ${S.insured ? '해지' : '가입'}`, S.insured ? '가입 중 · 수리비를 80% 깎아 줘요' : '지금 한 번 내고, 다음부터는 고지서마다 내요 · 수리비를 80% 깎아 줘요. 이미 부서진 차는 안 돼요', S.insured || free() ? null : round(c.assets().carVal * RATE.cover), true, () => { S.insured = !S.insured; c.toast(S.insured ? '🛡️ 자동차 보험에 가입했어요' : '보험을 해지했어요'); again(); });
		const q = document.createElement('p'); q.textContent = `가게 수익에는 소득세 ${TAX * 100}%가 붙어요. 지금까지 낸 돈 ${fmt(S.paidBills || 0)}`; sc.append(q);
	}
	return { update, repair, blocked, app, bill, lines, get due() { return blocked() ? 1 : 0; } };
}
