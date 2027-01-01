// Businesses to own. Each one is a real building in town with a board beside its door: buy it there, at the realtor or on the
// phone, then grow it (three upgrades, goods in stock, a manager, a guard) and look after it (robbers, breakdowns, busy hours).
// Money goes into one pot (S.bizPot) that is collected on the phone, or in person for 10% more.
// S.biz: ids owned. S.bizUp[id]: { f, s, a, stock, mgr, guard, put, name, rush, broke, earned }.
import { onDemand } from './stow.js';
import * as THREE from 'three';
import * as T from './tex.js';
import { world, groundY, buildGrid, solidsNear, surf, SURF } from './world.js';
import { kit, box, cyl } from './home.js';
import { TAX } from './upkeep.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// at: [building name, x, z of its door]; f: what the first upgrade is called; peak: hours with more customers
export const BUSINESSES = [
	{ id: 'cafe', name: '골목 카페', icon: '☕', price: 40000, hr: 200, at: ['카페', 168, 200], f: '커피 머신', peak: [8, 14], d: '아침 손님이 많은 작은 카페' },
	{ id: 'wash', name: '하버 세차장', icon: '🧽', price: 60000, hr: 300, at: ['정비창', 658, 361], f: '세차 기계', peak: [10, 17], d: '꾸준한 현금 수입' },
	{ id: 'chicken', name: '응애 치킨', icon: '🍗', price: 90000, hr: 450, at: ['치킨집', 145, 300], f: '튀김기', peak: [18, 24], d: '저녁마다 주문이 몰려요' },
	{ id: 'pc', name: '번개 PC방', icon: '🖥️', price: 120000, hr: 600, at: ['PC방', 157, 372], f: '컴퓨터', peak: [15, 23], d: '학교가 끝나면 꽉 차요' },
	{ id: 'mart', name: '응애24 가맹점', icon: '🏪', price: 150000, hr: 700, at: ['편의점', 172, 248], f: '진열대', peak: [17, 23], d: '편의점 한 곳 운영' },
	{ id: 'club', name: '네온 나이트클럽', icon: '🪩', price: 400000, hr: 1800, at: ['클럽', 227, 248], f: '조명과 스피커', peak: [20, 28], d: '밤 장사가 잘 돼요' },
	{ id: 'taxi', name: '응애 택시 회사', icon: '🚕', price: 800000, hr: 3500, at: ['DEPOT', 281, 196], f: '택시', peak: [7, 10], d: '택시 요금 무료 · 직접 콜도 뛸 수 있어요' },
	{ id: 'hotel', name: '하버 호텔', icon: '🏨', price: 1200000, hr: 5500, at: ['하버 호텔', 208, 252], f: '객실', peak: [18, 26], d: '바다 여행객이 묵어요' },
	{ id: 'port', name: '하버 물류 창고', icon: '📦', price: 2000000, hr: 9000, at: ['WAREHOUSE', 261, 197], f: '지게차', peak: [5, 12], d: '항구 화물 독점' },
	{ id: 'mall', name: '응애몰', icon: '🛍️', price: 5000000, hr: 23000, at: ['백화점', 410, 841], f: '매장', peak: [12, 20], d: '강남에서 제일 큰 쇼핑몰' },
	{ id: 'tower', name: '응애월드타워', icon: '🏙️', price: 12000000, hr: 55000, at: ['응애월드타워', 186, 813], f: '전망대와 사무실', peak: [9, 18], d: '도시에서 제일 높은 빌딩' },
];
const byId = Object.fromEntries(BUSINESSES.map(b => [b.id, b]));
export const MAX = 5;
const TRACKS = [['f', .2, null], ['s', .15, '직원'], ['a', .15, '광고']], STEP = [.15, .25, .4, .6, .9];
const FLEET = [['#e0662a', '주황'], ['#f2c21a', '노랑'], ['#1f4fa8', '파랑'], ['#e8e8e8', '하양'], ['#d84a86', '분홍'], ['#0e0f12', '검정']];
const STOCK_HOURS = 24, POT_HOURS = 48;

export function createBusiness(c) {
	const { S, game, fmt, toast, save, $, pressed } = c;
	const owned = () => (S.biz ||= []), owns = id => owned().includes(id);
	const up = id => { const u = ((S.bizUp ||= {})[id] ||= {}); u.stock ??= 100; return u; };
	const nameOf = id => up(id).name || byId[id].name;
	const level = id => { const u = up(id); return (u.f | 0) + (u.s | 0) + (u.a | 0); };
	const stepPrice = (b, lv) => Math.round(b.price * STEP[lv] / 100) * 100;
	const mine = () => BUSINESSES.filter(b => owns(b.id));

	// ------------------------------------------------ money, per game hour
	const base = b => { const u = up(b.id); return b.hr * TRACKS.reduce((a, [k, v]) => a + v * (u[k] | 0), 1); };
	const isPeak = b => { const h = S.clock / 60; return h >= b.peak[0] && h < b.peak[1] || h + 24 < b.peak[1]; };
	const rate = b => { const u = up(b.id); return base(b) * (u.stock > 0 ? 1.5 : 1) * (isPeak(b) ? 1.3 : 1) * (u.rush > 0 ? 2 : 1) * (u.broke > 0 ? .5 : 1); };
	const total = () => mine().reduce((a, b) => a + rate(b), 0), cap = () => POT_HOURS * mine().reduce((a, b) => a + base(b), 0);
	const orderPrice = b => Math.ceil(base(b) * 3 * (100 - up(b.id).stock) / 100);
	const fixPrice = b => clamp(b.price * .02, 1000, 40000);
	const value = b => b.price + (up(b.id).put || 0);
	const pot = () => Math.floor(S.bizPot || 0);

	function buy(b) { // the price is already paid
		owned().push(b.id); (S.bizUp ||= {})[b.id] = { stock: 100 };
		toast(`🏢 ${b.name} 인수! 이제 사장님이에요`); c.tone(660, .12, 'sine', .1); c.tone(990, .25, 'sine', .1); refresh();
	}
	function sell(b) {
		const v = Math.round(value(b) * .7); if (rob?.b === b) endRob(null);
		if (call && b.id === 'taxi') call = null;
		S.biz.splice(S.biz.indexOf(b.id), 1); delete S.bizUp[b.id]; S.cash += v; toast(`${b.name} 매각 · ${fmt(v)}`); refresh();
	}
	function collect(here) {
		const all = Math.floor(pot() * (here ? 1.1 : 1)), tax = S.admin ? 0 : Math.floor(all * TAX), v = all - tax; if (!v) return;
		S.cash += v; S.bizPot = 0; S.bizEarned = (S.bizEarned || 0) + v; toast(`🏢 사업 수익 ${fmt(v)} 입금${here ? ' (직접 수금 +10%)' : ''}${tax ? ` · 소득세 ${fmt(tax)}` : ''}`); c.tone(1320, .15, 'sine', .08);
	}

	let acc = 0, full = false;
	function hours(min) {
		if (!owned().length) return;
		acc += min; if (acc < 10) return;
		const h = acc / 60; acc = 0; let sum = 0;
		for (const b of mine()) {
			const u = up(b.id), had = u.stock, r = rate(b) * h; sum += r; u.earned = (u.earned || 0) + r;
			u.stock = Math.max(0, u.stock - 100 / STOCK_HOURS * h); if (u.rush > 0) u.rush -= h; if (u.broke > 0) u.broke -= h;
			if (u.mgr && u.stock <= 10) { const p = orderPrice(b); if (S.bizPot >= p) { S.bizPot -= p; u.stock = 100; } }
			if (had > 0 && !u.stock) toast(`📦 ${nameOf(b.id)} 재고가 떨어졌어요 · 채우면 수익 1.5배`);
		}
		const lim = cap(); S.bizPot = Math.max(S.bizPot || 0, Math.min(lim, (S.bizPot || 0) + sum));
		if (S.bizPot < lim) full = false; else if (!full) { full = true; toast('🏢 금고가 가득 찼어요 · 폰 > 돈벌이 > 사업에서 수익을 받으세요'); }
	}

	// ------------------------------------------------ pages, the same on the phone and at the shop itself
	const line = (el, text) => { const p = document.createElement('p'); p.textContent = text; p.style.cssText = 'grid-column:1/-1;margin:2px 0 8px;font-size:13px;line-height:1.5'; el.append(p); };
	const head = (el, text) => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = text; el.append(h); };
	const btn = (el, label, small, price, ok, fn, tag) => { const b = c.phoneBtn(el, label, small, price, ok, fn); if (tag != null) b.querySelector('em').textContent = tag; return b; };
	const twice = (el, label, small, tag, fn) => { let armed = false; const b = btn(el, label, small, null, true, () => { if (armed) return fn(); armed = true; b.querySelector('em').textContent = '한 번 더!'; }, tag); };
	const bars = (n, m = MAX) => '■'.repeat(n) + '□'.repeat(m - n);
	const status = b => { const u = up(b.id); return [u.broke > 0 && '🔧 고장', u.rush > 0 && '🔥 손님 폭주', isPeak(b) && '⏰ 붐비는 시간', u.stock > 0 ? `재고 ${Math.ceil(u.stock)}%` : '📦 재고 없음'].filter(Boolean).join(' · '); };
	const route = b => { const s = b.spot; c.setWaypoint(null); c.setWaypoint(s.x, s.z); toast(`🧭 ${nameOf(b.id)}까지 길을 표시했어요`); };

	function app() {
		const n = mine(), sc = c.phonePage('사업', n.length ? `1분에 ${fmt(total())} · 최대 ${POT_HOURS}분치까지 쌓여요. 가게에 직접 가서 받으면 10% 더 받아요.` : '가게를 사서 키우면 돈이 저절로 쌓여요.');
		if (rob) btn(sc, `🚨 ${nameOf(rob.b.id)}에 강도!`, `${Math.ceil(rob.t)}초 안에 가서 막으세요`, null, true, () => { route(rob.b); c.closePhone(); }, '길 찾기');
		if (n.length) btn(sc, '수익 받기', `쌓인 돈 ${fmt(pot())}`, null, pot() >= 1, () => { collect(false); app(); });
		if (n.length) head(sc, '내 사업체');
		for (const b of n) btn(sc, `${b.icon} ${nameOf(b.id)}`, `레벨 ${level(b.id)} · 1분에 ${fmt(rate(b))} · ${status(b)}`, null, true, () => page(b), '관리');
		if (n.length < BUSINESSES.length) head(sc, '살 수 있는 사업체');
		for (const b of BUSINESSES) if (!owns(b.id)) btn(sc, `${b.icon} ${b.name}`, `${b.d} · 1분에 ${fmt(b.hr)}부터`, b.price, true, () => { buy(b); page(b); });
	}
	function page(b) {
		const sc = c.phonePage(`${b.icon} ${nameOf(b.id)}`, ''); sc.querySelector('.phBack').onclick = app; sc.querySelector('.phBack').textContent = '‹ 사업';
		manage(sc, b, false, () => page(b), app);
		btn(sc, '가게까지 길 찾기', '지도에 표시해요', null, true, () => { route(b); c.closePhone(); });
	}
	function shop(id, list) {
		const b = byId[id], again = () => c.reopen('biz:' + id), p = c.player().pos, here = game.inside ? at(game.inside.of) === b : Math.hypot(b.spot.x - p.x, b.spot.z - p.z) < 6; // not here: managed from the realtor's
		$('shopTitle').textContent = `${b.icon} ${owns(id) ? nameOf(id) : b.name}`; $('shopSub').textContent = owns(id) ? '사장님, 어서 오세요.' : `${b.d}. 사면 1분에 ${fmt(b.hr)}부터 벌어요.`;
		if (!owns(id)) { btn(list, '이 가게 사기', `1분에 ${fmt(b.hr)} · 재고를 채우면 1.5배 · 키우면 더 벌어요`, b.price, true, () => { buy(b); again(); }); return; }
		btn(list, '금고에서 수익 받기', `모든 사업체의 돈 ${fmt(pot())}${here ? ' · 직접 받으면 +10%' : ''}`, null, pot() >= 1, () => { collect(here); again(); });
		manage(list, b, here, again, again);
	}
	// here: the owner is standing in the shop
	function manage(el, b, here, again, gone) {
		const u = up(b.id);
		line(el, `1분에 ${fmt(rate(b))} · ${status(b)} · 지금까지 번 돈 ${fmt(u.earned || 0)}`);
		if (u.broke > 0) btn(el, '🔧 고장 수리', here ? '사장님이 직접 고치면 공짜예요' : '기사를 불러요. 가게에 가면 공짜로 고칠 수 있어요', here ? null : fixPrice(b), true, () => { u.broke = 0; toast(`🔧 ${nameOf(b.id)} 수리 완료`); again(); });
		head(el, '키우기');
		for (const [k, v, nm] of TRACKS) {
			const lv = u[k] | 0, done = lv >= MAX, p = done ? null : stepPrice(b, lv), label = nm || b.f;
			const extra = k === 'f' && b.id === 'taxi' ? `${4 + lv * 4}대 운행 · ` : '';
			btn(el, `${label} ${bars(lv)}`, done ? `${extra}최고 단계` : `${extra}다음 단계 1분에 +${fmt(b.hr * v)}`, p, !done, () => { u[k] = lv + 1; u.put = (u.put || 0) + p; toast(`⬆️ ${nameOf(b.id)} · ${label} ${lv + 1}단계`); c.tone(784, .12, 'sine', .08); refresh(); again(); }, done ? '최고' : null);
		}
		const mp = b.price * .2, gp = b.price * .1;
		btn(el, '👔 지배인', '재고 주문과 고장 수리를 알아서 해요. 재고 값은 쌓인 수익에서 나가요', u.mgr ? null : mp, !u.mgr, () => { u.mgr = 1; u.broke = 0; u.put = (u.put || 0) + mp; toast('👔 지배인을 뽑았어요'); again(); }, u.mgr ? '근무 중' : null);
		btn(el, '💂 경비원', '이 가게에는 강도가 오지 않아요', u.guard ? null : gp, !u.guard, () => { u.guard = 1; u.put = (u.put || 0) + gp; if (rob?.b === b) endRob(null); toast('💂 경비원을 뽑았어요'); again(); }, u.guard ? '근무 중' : null);
		head(el, '일하기');
		const op = orderPrice(b), low = u.stock < 95;
		btn(el, '📦 재고 주문', low ? '바로 채워져요. 재고가 있으면 수익 1.5배' : '재고가 넉넉해요', low ? op : null, low, () => { u.stock = 100; toast(`📦 ${nameOf(b.id)} 재고를 채웠어요`); again(); });
		btn(el, '🚚 직접 물건 떼 오기', `물건을 받아 가게로 옮기면 재고가 가득 차고 ${fmt(haulPay(b))}`, null, !game.gig, () => { closeAll(); haul(b); });
		if (b.id === 'taxi') {
			btn(el, '🚕 직접 콜 뛰기', call ? '회사 택시가 기다리고 있어요' : '회사 택시를 받아 손님 2명을 태워요 · 콜마다 $14,000', null, !game.gig && !call && !c.player().car, () => { closeAll(); startCall(); });
			for (const [col, nm] of FLEET) if ((u.col || FLEET[0][0]) !== col) btn(el, `🎨 택시를 ${nm}색으로`, '시내를 달리는 우리 택시 색이 모두 바뀌어요', 5000, true, () => { u.col = col; toast(`🎨 택시가 ${nm}색이 됐어요`); again(); });
		}
		head(el, '가게 이름'); rename(el, b, again);
		twice(el, '사업체 팔기', `산 값과 키운 값의 70% · ${fmt(value(b) * .7)}`, '팔기', () => { sell(b); gone(); });
	}
	function rename(el, b, again) {
		const f = document.createElement('form'), i = document.createElement('input'), k = document.createElement('button'); f.className = 'phInput'; f.style.cssText = 'grid-column:1/-1;margin-bottom:10px';
		i.maxLength = 12; i.value = nameOf(b.id); i.setAttribute('aria-label', '가게 이름'); i.enterKeyHint = 'done'; k.textContent = '바꾸기'; f.append(i, k); el.append(f);
		for (const t of ['keydown', 'keyup']) i.addEventListener(t, e => e.stopPropagation());
		f.onsubmit = e => { e.preventDefault(); const v = i.value.trim().slice(0, 12); if (v && v !== b.name) up(b.id).name = v; else delete up(b.id).name; save(); refresh(); toast(`간판이 「${nameOf(b.id)}」(으)로 바뀌었어요`); again(); };
	}
	const closeAll = () => { if ($('phone').hidden) c.closeShop(); else c.closePhone(); };
	// the list at the realtor's
	function section(list) {
		head(list, '🏢 사업체 · 1분마다 돈이 쌓여요');
		for (const b of BUSINESSES) { const has = owns(b.id); btn(list, `${b.icon} ${has ? nameOf(b.id) : b.name}`, `${b.d} · 1분에 ${fmt(has ? rate(b) : b.hr)}`, has ? null : b.price, true, () => { if (!has) buy(b); c.reopen(has ? 'biz:' + b.id : 'homes'); }, has ? '관리' : null); }
	}

	// ------------------------------------------------ working in one's own business (runs as a job, see startGig)
	const SUPPLIERS = ['MARKET', 'WAREHOUSE', '수산시장', '물류센터', '항만 사무소', '공장'];
	const haulPay = b => 8000 + Math.min(40000, Math.round(b.price * .01));
	function haul(b) {
		if (game.inside) c.leave();
		const to = b.spot, far = q => Math.hypot(q.door.x - to.x, q.door.z - to.z), L = world.buildings.filter(q => SUPPLIERS.includes(q.name)); // the closest one that is still a drive away
		const at = L.filter(q => far(q) > 220).reduce((m, q) => far(q) < far(m) ? q : m), from = at.door;
		c.startGig({ id: 'haul', title: '물건 떼 오기', rate: 0, stops: () => [{ x: from.x, z: from.z, name: at.name, label: '물건 싣기', wait: 3 }, { x: to.x, z: to.z, name: b.name, label: '가게에 물건 내리기', wait: 3, bonus: haulPay(b) }], done: () => { if (owns(b.id)) up(b.id).stock = 100; } });
	}
	let call = null; // the company taxi that waits for its owner
	function startCall() { if (game.inside) c.leave(); call = c.companyTaxi(up('taxi').col || FLEET[0][0]); toast('🚕 회사 택시가 왔어요 · 타면 첫 콜을 받아요'); }
	function calls() {
		if (!call) return; const p = c.player();
		if (call.wrecked || call.pos.distanceTo(p.pos) > 150) { call = null; return; }
		if (p.car !== call || game.gig) return; call = null;
		c.startGig({ id: 'call', title: '우리 택시 콜', rate: 0, car: true, stops: () => { const out = []; let at; for (let i = 0; i < 2; i++) { const a = c.randStop(80, at), b = at = c.randStop(200, a); out.push({ ...a, label: '손님 태우기', wait: 2, onDone: () => c.passenger(true) }, { ...b, label: '손님 내려주기', wait: 1.5, bonus: 14000, onDone: () => c.passenger(false) }); } return out; } });
	}
	// the company's taxis among the traffic wear its colour
	function paintFleet() {
		const col = owns('taxi') ? up('taxi').col || FLEET[0][0] : FLEET[0][0];
		for (const k of c.cars) if (k.type === 'taxi' && (k.fleet || FLEET[0][0]) !== col) { k.fleet = col; c.repaint(k, col); }
	}

	// ------------------------------------------------ things that happen
	let next = 240, rob = null;
	const calm = () => !c.quiet() && !game.heist && !game.story && !game.gig && !game.job && !game.wanted && !game.inside && !game.ride && !game.race && !game.fishing && !c.player().dead && S.tutorialDone;
	function event(kind) {
		const m = mine(); if (!m.length) return false; const pick = l => l[(Math.random() * l.length) | 0];
		kind ||= pick(['rush', 'rush', 'broke', 'rob']);
		if (kind === 'rob') { const p = c.player().pos, b = pick(m.filter(b => !up(b.id).guard && Math.hypot(b.spot.x - p.x, b.spot.z - p.z) < 900)); if (b) return startRob(b); kind = 'rush'; }
		if (kind === 'broke') { const b = pick(m.filter(b => !up(b.id).mgr)); if (b) { up(b.id).broke = 12; toast(`🔧 ${nameOf(b.id)} ${b.f} 고장! 고칠 때까지 수익 절반`); return true; } }
		const b = pick(m); up(b.id).rush = 4; toast(`🔥 ${nameOf(b.id)}에 손님이 몰려요! 4분 동안 수익 2배`); return true;
	}
	const ROBBERS = 3;
	function startRob(b) {
		if (rob) return false; const p = c.player().pos, d = Math.hypot(b.spot.x - p.x, b.spot.z - p.z);
		rob = { b, t: 75 + d / 6, men: null }; toast(`🚨 ${nameOf(b.id)}에 강도가 들었어요! ${Math.round(rob.t)}초 안에 막으세요 (빨간 점)`); c.tone(1400, .2, 'square', .05); return true;
	}
	function robbers() { // pedestrians from far away take the part once the owner gets near
		const p = c.player().pos, { door, yaw } = rob.b.bld, nx = Math.sin(yaw), nz = Math.cos(yaw);
		const pool = c.npcs.filter(n => !n.dead && !n.coopGang && !n.gang && !n.mob && !n.off && !n.cop && !n.bike && !n.thief && !n.robber && !n.waitHelp && !n.fly).sort((a, b) => b.pos.distanceTo(p) - a.pos.distanceTo(p)).slice(0, ROBBERS);
		if (!pool.length) return endRob(null);
		rob.men = pool.map((n, i) => {
			const s = (i - 1) * 2.4, spot = new V3(door.x + nz * s + nx * (i % 2 ? .4 : 1.4), 0, door.z - nx * s + nz * (i % 2 ? .4 : 1.4)); spot.y = groundY(spot.x, spot.z);
			Object.assign(n, { coopGang: 'biz', spot, armed: true, armHurt: false, hp: 100, flee: 0, fall: 0, down: false, legHits: 0 }); n.pos.copy(spot); c.npcGun(n); return n;
		});
	}
	const beaten = n => n.dead || n.down || n.tied || n.armHurt;
	function endRob(ok) { // null: called off
		const r = rob; if (!r) return; rob = null;
		for (const n of r.men || []) { n.coopGang = null; n.spot = null; n.hostile = 0; if (!n.dead) { n.armed = false; n.aim = 0; if (n.gun) n.gun.visible = false; n.flee = 10; } }
		if (ok) { const v = Math.round(clamp(r.b.price * .06, 12000, 60000)); S.cash += v; toast(`💪 강도를 막았어요! 손님들이 모아 준 사례금 ${fmt(v)}`); c.tone(880, .15, 'sine', .1); c.tone(1320, .25, 'sine', .1); save(); }
		else if (ok === false) { const v = Math.floor(pot() * .25); S.bizPot = pot() - v; toast(`💸 강도가 ${fmt(v)}을 들고 달아났어요 · 경비원을 뽑으면 막을 수 있어요`); save(); }
	}
	function robTick(dt) {
		if (!rob) return;
		if (c.quiet() || !owns(rob.b.id)) return endRob(null);
		const p = c.player().pos, d = game.inside ? 999 : Math.hypot(rob.b.spot.x - p.x, rob.b.spot.z - p.z);
		if ((rob.t -= dt) <= 0) { if (!rob.men || d > 60) return endRob(false); rob.t = 0; if ((rob.over = (rob.over || 0) + dt) > 45) return endRob(false); } // no walking off in the middle of a fight
		if (!rob.men && d < 90) robbers();
		if (!rob.men) return;
		if (rob.men.every(beaten)) return endRob(true);
		for (const n of rob.men) if (!beaten(n)) { if (n.pos.distanceTo(p) < 34 && !c.player().dead) n.hostile = 30; else { n.hostile = 0; n.pos.copy(n.spot); n.flee = 0; } }
	}
	const hint = () => rob?.men ? `🚨 강도 ${rob.men.filter(beaten).length} / ${rob.men.length} 제압${rob.t > 0 ? ` · ${Math.ceil(rob.t)}초` : ''}` : '';

	// ------------------------------------------------ in town: a board beside each door, and decorations that grow with the level
	function place(taken) {
		const all = [...taken];
		for (const b of BUSINESSES) {
			const [nm, x, z] = b.at, L = world.buildings.filter(q => q.name === nm); if (!L.length) { console.warn('no building for', b.id); continue; }
			b.bld = L.reduce((m, q) => Math.hypot(q.door.x - x, q.door.z - z) < Math.hypot(m.door.x - x, m.door.z - z) ? q : m);
			const { door, yaw } = b.bld, nx = Math.sin(yaw), nz = Math.cos(yaw);
			const free = (x, z) => ![SURF.ROAD, SURF.WATER].includes(surf(x, z)) && !all.some(q => Math.hypot(q.x - x, q.z - z) < 3.4) && !world.buildings.some(q => Math.hypot(q.door.x - x, q.door.z - z) < 1.9) && !solidsNear(x, z, 3).some(s => x > s.x0 - .95 && x < s.x1 + .95 && z > s.z0 - .95 && z < s.z1 + .95);
			let at = null;
			for (const out of [0, .7, 1.5, 2.6]) for (const s of [2.6, -2.6, 3.4, -3.4, 4.4, -4.4, 5.6, -5.6, 7, -7]) { const q = { x: door.x + nz * s + nx * out, z: door.z - nx * s + nz * out }; if (!at && free(q.x, q.z)) at = q; }
			b.tight = !at; at ||= { x: door.x + nz * 2.6, z: door.z - nx * 2.6 }; all.push(at);
			b.spot = new V3(at.x, groundY(at.x, at.z), at.z);
			const g = b.group = new THREE.Group(); g.position.copy(b.spot); g.rotation.y = yaw; g.visible = false; c.scene.add(g);
			g.add(kit().add('black', box(1.5, 1.16, .07), 0, 1.45, 0).add('metal', cyl(.035, .035, 1, 8), -.55, .5, 0).add('metal', cyl(.035, .035, 1, 8), .55, .5, 0).add('dark', box(1.4, .06, .4), 0, .03, 0).build());
			world.solids.push({ x0: at.x - (nz ? .75 : .2), x1: at.x + (nz ? .75 : .2), z0: at.z - (nz ? .2 : .75), z1: at.z + (nz ? .2 : .75), h: 2, kind: 'prop' });
			b.key = null;
		}
		buildGrid(); refresh();
	}
	const face = b => { const tx = onDemand(new THREE.CanvasTexture(null), () => drawFace(b)); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx; };
	function drawFace(b) { // the board's picture
		const has = owns(b.id), cv = document.createElement('canvas'); cv.width = 512; cv.height = 384; const g = cv.getContext('2d'), F = 'system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
		g.fillStyle = has ? '#123528' : '#f3ecd9'; g.fillRect(0, 0, 512, 384); g.strokeStyle = has ? '#e7ca79' : '#a5401f'; g.lineWidth = 12; g.strokeRect(10, 10, 492, 364);
		g.textAlign = 'center'; g.textBaseline = 'middle';
		const t = (s, y, px, col) => { do g.font = `900 ${px}px ${F}`; while (g.measureText(s).width > 450 && --px > 12); g.fillStyle = col; g.fillText(s, 256, y); };
		if (has) { const lv = level(b.id); t(nameOf(b.id), 95, 72, '#fff4d0'); t(`사장 ${S.onlineName || '나'}`, 200, 54, '#e7ca79'); t(`Lv. ${lv}`, 300, 62, '#7fe0a0'); }
		else { t('가게 팝니다', 80, 62, '#a5401f'); t(b.name, 185, 60, '#2a2320'); t(fmt(b.price), 295, 72, '#a5401f'); }
		return cv;
	}
	const tier = id => !owns(id) ? 0 : level(id) >= 10 ? 3 : level(id) >= 4 ? 2 : 1;
	function dress(b) {
		const has = owns(b.id), key = has ? [nameOf(b.id), S.onlineName, level(b.id)].join('|') : ''; if (key === b.key) return; b.key = key;
		if (b.deco) { b.group.remove(b.deco); b.deco.traverse(o => o.geometry?.dispose()); for (const m of b.pics) { m.map.dispose(); m.dispose(); } }
		const d = b.deco = new THREE.Group(), lit = (tx, k) => { const m = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: k, roughness: .6 }); b.pics.push(m); return m; }; b.pics = [];
		const p = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.05), lit(face(b), has ? .3 : .06)); p.position.set(0, 1.45, .04); d.add(p);
		const n = tier(b.id);
		if (n) {
			const k = kit(), { door, yaw } = b.bld, v = door.clone().sub(b.spot).applyAxisAngle(new V3(0, 1, 0), -yaw), dx = v.x, dz = v.z - .95; // the wall beside the door, seen from the board
			for (const s of [-1, 1]) { k.add('white', cyl(.2, .15, .4, 14), dx + s * 1.35, .2, dz + .1); for (let i = 0; i < 7; i++) k.add('green', new THREE.SphereGeometry(.13, 8, 6), dx + s * 1.35 + Math.cos(i * 2.4) * .11, .5 + i * .07, dz + .1 + Math.sin(i * 2.4) * .11); }
			if (n > 1) for (let i = 0; i <= 22; i++) { const a = i / 22 * Math.PI; for (const q of [0, 1]) k.add(['red', 'gold', 'blue', 'white'][(i + q) % 4], new THREE.SphereGeometry(.16, 10, 8), dx - Math.cos(a) * (1.5 + q * .16), 1.15 + Math.sin(a) * (1.55 + q * .16), dz + .12 + q * .1); }
			if (n > 2) k.add('red', box(1.6, .02, 2.6, .005), dx, .02, dz + 1.45).add('gold', cyl(.34, .4, .12, 20), 0, 2.12, 0).add('gold', cyl(.05, .1, .25, 12), 0, 2.28, 0).add('gold', new THREE.SphereGeometry(.24, 16, 12), 0, 2.6, 0);
			const { x0, x1, z0, z1, front } = b.bld, w = Math.min((front < 2 ? x1 - x0 : z1 - z0) - 2, 9) + .1; // the owner's sign hangs over the old one (building() in world.js)
			k.add('black', box(w + .16, w / 4 + .16, .1), dx, 3.9, v.z - .93);
			const o = k.build(), sg = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), lit(T.signTexture(nameOf(b.id), '#123528', '#ffe39a'), .8)); sg.position.set(dx, 3.9, v.z - .87); d.add(o, sg);
		}
		b.group.add(d); d.updateMatrixWorld(true);
	}
	function refresh() { for (const b of BUSINESSES) if (b.group) dress(b); }

	let tick = 0;
	function update(dt, min) {
		hours(min); calls(); robTick(dt);
		if (!rob && owned().length && calm() && (next -= dt) <= 0) { next = 300 + Math.random() * 300; event(); }
		if (++tick % 30) return;
		refresh(); paintFleet(); const e = c.camera.position; for (const b of BUSINESSES) if (b.group) b.group.visible = !game.inside && Math.hypot(b.spot.x - e.x, b.spot.z - e.z) < 140;
	}
	const at = b => BUSINESSES.find(q => q.bld === b);
	return {
		BUSINESSES, place, app, shop, section, update, event, hint, owns,
		// at the board, or anywhere at the counter inside
		prompt(near) { const b = BUSINESSES.find(q => q.spot && near(q.spot, 1.9)); if (!b) return ''; if (pressed.has('f')) { pressed.delete('f'); c.openShop('biz:' + b.id); } return `<kbd>F</kbd> ${owns(b.id) ? '내 가게 관리' : `가게 사기 ${fmt(b.price)}`}`; },
		counter(bld) { const b = at(bld); if (!b) return ''; if (pressed.has('r')) { pressed.delete('r'); c.openShop('biz:' + b.id); } return `<kbd>R</kbd> ${owns(b.id) ? '사장님 장부' : '이 가게 사기'}`; },
		sign(bld) { const b = at(bld); return b && owns(b.id) ? nameOf(b.id) : ''; },
		guests(bld) { const b = at(bld); return b && owns(b.id) ? Math.min(5, 1 + Math.floor(level(b.id) / 3)) : 0; },
		places: () => BUSINESSES.filter(b => b.spot).map(b => ({ x: b.spot.x, z: b.spot.z, col: owns(b.id) ? '#ffd23a' : '#c9a0ff', label: owns(b.id) ? `내 가게 · ${nameOf(b.id)}` : `매물 · ${b.name}`, k: 'biz' })),
		alarm: () => rob ? { x: rob.b.spot.x, z: rob.b.spot.z, col: '#ff3030' } : null,
		plain: () => mine().reduce((a, b) => a + base(b), 0), // income a minute without stock, busy hours and luck
		worth: () => mine().reduce((a, b) => a + value(b), 0) + (S.bizPot || 0),
		fill() { S.bizPot = cap(); }, max(id) { const u = up(id); u.f = u.s = u.a = MAX; u.stock = 100; u.mgr = u.guard = 1; refresh(); }, refresh,
	};
}
