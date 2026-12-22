// v1.10 life content: clothing shop, hair salon + tattoos, owned businesses, stock market app.
// Everything here is UI + numbers; main.js passes in what it needs through ctx.

import { assetUrl } from './offline.js';

export const CLOTHES = [
	{ id: 'tee', name: '반팔 티셔츠', price: 40, set: { short: true, jacket: null }, colors: ['#e9e6df', '#1f2328', '#b8393a', '#2f6fa8', '#3f8a5a', '#e3b23c'], slot: 'shirt' },
	{ id: 'long', name: '긴팔 셔츠', price: 70, set: { short: false, jacket: null }, colors: ['#31596b', '#d7c9b1', '#644c82', '#a54948', '#283542'], slot: 'shirt' },
	{ id: 'hood', name: '후드 집업', price: 140, set: { short: false }, colors: ['#3a3f46', '#7a1f2b', '#2b4a6b', '#6b6b6b'], slot: 'jacket' },
	{ id: 'leather', name: '가죽 재킷', price: 380, set: { short: false }, colors: ['#1b1715', '#5a3420'], slot: 'jacket' },
	{ id: 'suit', name: '정장 세트', price: 1200, set: { short: false, shirt: '#e8e6e0' }, colors: ['#1c2230', '#2b2b2b', '#3a3226'], slot: 'suit' },
	{ id: 'pants', name: '바지', price: 60, colors: ['#252c39', '#414e60', '#c8b48a', '#1b1b1b', '#5a6b4a'], slot: 'pants' },
	{ id: 'shoes', name: '운동화', price: 90, colors: ['#f2f2f2', '#2b2421', '#b83030'], slot: 'shoes' },
	{ id: 'dress', name: '명품 구두', price: 450, colors: ['#1a1412', '#5a2e1a'], slot: 'shoes' },
	{ id: 'cap', name: '야구 모자', price: 35, colors: ['#b03030', '#1f2a44', '#2f2f2f', '#e6c84a'], slot: 'hat' },
	{ id: 'nohat', name: '모자 벗기', price: 0, slot: 'nohat' },
];
export const HAIR_COLORS = [['흑발', '#25232b'], ['갈색', '#55352c'], ['적갈색', '#92513a'], ['금발', '#d8b25c'], ['은발', '#c6c5c3'], ['핑크', '#e07aa8'], ['파랑', '#3a6fd8']];
export const TATTOOS = [
	{ id: 'bandL', name: '왼팔 밴드 타투', price: 200 }, { id: 'bandR', name: '오른팔 밴드 타투', price: 200 },
	{ id: 'sleeveL', name: '왼팔 슬리브 타투', price: 900 }, { id: 'sleeveR', name: '오른팔 슬리브 타투', price: 900 },
	{ id: 'upperL', name: '왼쪽 어깨 타투', price: 350 }, { id: 'upperR', name: '오른쪽 어깨 타투', price: 350 },
	{ id: 'neck', name: '목 타투', price: 500 },
];
export const BUSINESSES = [
	{ id: 'wash', name: '하버 세차장', price: 60000, hr: 900, d: '꾸준한 현금 수입' },
	{ id: 'mart', name: '응애24 가맹점', price: 150000, hr: 2100, d: '편의점 한 곳 운영' },
	{ id: 'club', name: '네온 나이트클럽', price: 400000, hr: 5400, d: '밤 장사가 잘 돼요' },
	{ id: 'taxi', name: '응애 택시 회사', price: 800000, hr: 10500, d: '택시 20대 운영' },
	{ id: 'port', name: '하버 물류 창고', price: 2000000, hr: 27000, d: '항구 화물 독점' },
];
export const STOCKS = [
	{ id: 'EGE', name: '응애전자', p0: 120, vol: .018, drift: .0012 },
	{ id: 'HBS', name: '하버해운', p0: 45, vol: .022, drift: .0008 },
	{ id: 'SBE', name: '별빛엔터', p0: 30, vol: .03, drift: .0006 },
	{ id: 'SBB', name: '솔바람바이오', p0: 80, vol: .045, drift: .0004 },
	{ id: 'EGM', name: '응애모터스', p0: 60, vol: .02, drift: .001 },
	{ id: 'ECN', name: '응애코인', p0: 5, vol: .08, drift: 0 },
];
const NEWS_UP = ['신제품 대박', '실적 깜짝 발표', '해외 수출 계약', '대형 투자 유치'], NEWS_DN = ['리콜 사태', '실적 쇼크', 'CEO 스캔들', '공장 화재'];
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

export function createLife(ctx) {
	const { S, $, fmt, toast, save } = ctx;
	const item = (list, sw, title, small, price, ok, fn, owned) => {
		const b = document.createElement('button'); b.className = 'item';
		b.innerHTML = `<span class="sw" style="background:${sw}"></span><span class="d"><strong>${title}</strong><small>${small || ''}</small></span><em>${owned ? '보유' : price ? fmt(price) : '무료'}</em>`;
		b.disabled = !ok || (!owned && price > S.cash);
		b.onclick = () => { if (!owned && price > S.cash) return; if (!owned && price) S.cash -= price; fn(); save(); };
		list.append(b); return b;
	};
	const look = () => (S.look ||= {});
	const head = (list, t) => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; list.append(h); };
	// ------------------------------------------------ clothing shop
	let wanted = -1; // the character tapped last, while its body is still loading
	function characters(list, real) {
		head(list, '캐릭터');
		const grid = document.createElement('div'); grid.className = 'charGrid'; list.append(grid);
		real.PEOPLE_LABELS.forEach((name, i) => {
			if (i >= real.CITIZENS.length) return; // no police or army uniforms for sale
			const b = document.createElement('button'), on = i === (S.avatar ?? 0);
			b.className = on ? 'on' : ''; b.innerHTML = `<img src="${assetUrl(`assets/mugs/${String(i).padStart(2, '0')}.webp`)}" alt="" loading="lazy">${on ? '지금 나' : name}`;
			b.onclick = async () => {
				if (i === (S.avatar ?? 0)) { wanted = -1; return; }
				wanted = i; b.classList.add('busy');
				const ok = await real.ensureBody(i); b.classList.remove('busy');
				if (wanted !== i) return; // tapped someone else meanwhile
				wanted = -1;
				if (!ok) { toast('캐릭터를 받지 못했어요. 인터넷을 확인하고 다시 눌러 주세요'); return; }
				S.avatar = i; ctx.wear(i); save(); toast(`🪞 ${name} 캐릭터로 바꿨어요`);
				if (ctx.shopOpen() && grid.isConnected) ctx.reopen('clothes');
			};
			grid.append(b);
		});
	}
	function clothesShop(list) {
		$('shopTitle').textContent = '옷가게 · 캐릭터와 옷';
		const real = ctx.bodies();
		$('shopSub').textContent = real ? '얼굴을 누르면 그 캐릭터로 바뀌어요. 무료예요.' : '사면 바로 갈아입어요. 산 옷은 다시 고르면 무료예요. 캐릭터는 설정에서 실사 모델을 켜면 바꿀 수 있어요.';
		if (real) { characters(list, real); head(list, '옷 · 실사 모델을 껐을 때 보여요'); }
		const own = (S.wardrobe ||= []);
		for (const c of CLOTHES) {
			if (c.slot === 'nohat') { item(list, '#555', c.name, '쓰고 있는 모자를 벗어요', 0, !!look().hat, () => { delete look().hat; ctx.applyLook(); ctx.reopen('clothes'); }); continue; }
			for (const col of c.colors) {
				const key = c.id + col, has = own.includes(key);
				item(list, col, c.name, has ? '눌러서 입기' : '구매 후 바로 입기', c.price, true, () => {
					if (!has) own.push(key);
					const L = look(); Object.assign(L, c.set || {});
					if (c.slot === 'shirt') L.shirt = col;
					else if (c.slot === 'jacket') L.jacket = col;
					else if (c.slot === 'suit') { L.jacket = col; L.pants = col; }
					else if (c.slot === 'pants') L.pants = col;
					else if (c.slot === 'shoes') L.shoes = col;
					else if (c.slot === 'hat') { L.hat = 'cap'; L.hatColor = col; }
					ctx.applyLook(); toast(`👕 ${c.name} 착용`); ctx.reopen('clothes');
				}, has);
			}
		}
	}
	// ------------------------------------------------ hair salon + tattoo
	function barberShop(list) {
		$('shopTitle').textContent = '바버샵 · 미용실 & 타투'; $('shopSub').textContent = '머리 색, 머리 길이, 타투를 바꿀 수 있어요.';
		for (const [nm, col] of HAIR_COLORS) item(list, col, `염색 · ${nm}`, look().hair === col ? '지금 머리 색' : '', 45, look().hair !== col, () => { look().hair = col; ctx.applyLook(); toast(`💇 ${nm}으로 염색`); ctx.reopen('barber'); });
		item(list, '#7a5a40', look().longHair ? '짧게 자르기' : '긴 머리 붙임', '헤어 스타일 변경', 60, true, () => { look().longHair = !look().longHair; ctx.applyLook(); toast('💇 스타일 변경'); ctx.reopen('barber'); });
		const tt = (S.tattoos ||= []);
		for (const t of TATTOOS) {
			const has = tt.includes(t.id);
			item(list, '#1d2433', has ? `${t.name} 지우기` : t.name, has ? '레이저 제거' : '반팔을 입으면 보여요', has ? 300 : t.price, true, () => {
				if (has) tt.splice(tt.indexOf(t.id), 1); else tt.push(t.id);
				ctx.applyLook(); toast(has ? '타투를 지웠어요' : `🖋 ${t.name} 완성`); ctx.reopen('barber');
			});
		}
	}
	// ------------------------------------------------ businesses
	const bizOwned = () => (S.biz ||= []);
	const bizHourly = () => BUSINESSES.filter(b => bizOwned().includes(b.id)).reduce((a, b) => a + b.hr, 0);
	function bizSection(list) {
		const h = document.createElement('div'); h.style.cssText = 'margin:14px 0 4px;font-weight:800;color:#e7ca79'; h.textContent = '🏢 사업체 (게임 1시간마다 수익, 폰 사업 앱에서 수령)'; list.append(h);
		for (const b of BUSINESSES) { const has = bizOwned().includes(b.id); item(list, '#e7ca79', b.name, `${b.d} · 시간당 ${fmt(b.hr)}`, b.price, !has, () => { bizOwned().push(b.id); toast(`🏢 ${b.name} 인수! 시간당 ${fmt(b.hr)}`); ctx.reopen('homes'); }, has); }
	}
	function bizApp() {
		const sc = ctx.phonePage('사업', bizOwned().length ? `시간당 수익 ${fmt(bizHourly())} · 최대 48시간치까지 쌓여요` : '부동산에서 사업체를 사면 여기서 수익을 받아요');
		ctx.phoneBtn(sc, '수익 수령', `쌓인 돈 ${fmt(Math.floor(S.bizPot || 0))}`, null, (S.bizPot || 0) >= 1, () => { const v = Math.floor(S.bizPot); S.cash += v; S.bizPot = 0; toast(`🏢 사업 수익 ${fmt(v)} 입금`); bizApp(); });
		for (const b of BUSINESSES) if (bizOwned().includes(b.id)) ctx.phoneBtn(sc, b.name, `시간당 ${fmt(b.hr)}`, null, false, () => { });
	}
	// ------------------------------------------------ stocks
	function market() {
		const m = (S.market ||= { px: {}, hist: {}, hold: {}, cost: {} });
		for (const s of STOCKS) { m.px[s.id] ??= s.p0; m.hist[s.id] ||= [m.px[s.id]]; m.hold[s.id] ||= 0; m.cost[s.id] ||= 0; }
		return m;
	}
	function tickStocks() {
		const m = market();
		for (const s of STOCKS) {
			let r = s.drift + s.vol * gauss();
			if (Math.random() < .025) { const up = Math.random() < .5; r += up ? .12 : -.12; if (m.hold[s.id]) toast(`📈 ${s.name} ${(up ? NEWS_UP : NEWS_DN)[(Math.random() * 4) | 0]} · ${up ? '급등' : '급락'}!`); }
			m.px[s.id] = Math.max(.5, Math.round(m.px[s.id] * Math.exp(r) * 100) / 100);
			const h = m.hist[s.id]; h.push(m.px[s.id]); if (h.length > 24) h.shift();
		}
	}
	const spark = h => { const lo = Math.min(...h), hi = Math.max(...h), b = '▁▂▃▄▅▆▇█'; return h.slice(-12).map(v => b[Math.round((v - lo) / (hi - lo || 1) * 7)]).join(''); };
	function stockApp(sel) {
		const m = market(), sc = ctx.phonePage('응애 증권', '가격은 게임 1시간마다 바뀌어요. 뉴스가 터지면 크게 움직여요.');
		const worth = STOCKS.reduce((a, s) => a + m.hold[s.id] * m.px[s.id], 0);
		const p = document.createElement('p'); p.innerHTML = `보유 주식 평가액 <b>${fmt(Math.round(worth))}</b> · 현금 ${fmt(Math.floor(S.cash))}`; sc.append(p);
		for (const s of STOCKS) {
			const h = m.hist[s.id], ch = h.length > 1 ? (m.px[s.id] / h[0] - 1) * 100 : 0, q = m.hold[s.id];
			const gain = q ? (m.px[s.id] * q - m.cost[s.id]) : 0;
			ctx.phoneBtn(sc, `${s.name} ${'$' + m.px[s.id].toFixed(2)}`, `${spark(h)} ${ch >= 0 ? '▲' : '▼'}${Math.abs(ch).toFixed(1)}%${q ? ` · ${q}주 · 손익 ${gain >= 0 ? '+' : '-'}${fmt(Math.abs(Math.round(gain)))}` : ''}`, null, true, () => stockApp(s.id));
			if (sel === s.id) {
				const row = document.createElement('div'); row.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;margin:2px 0 8px';
				const b = (label, ok, fn) => { const k = document.createElement('button'); k.className = 'phBack'; k.style.cssText = 'flex:1;min-width:70px;padding:10px 4px;font-weight:800'; k.textContent = label; k.disabled = !ok; k.onclick = () => { fn(); save(); stockApp(s.id); }; row.append(k); };
				const buy = n => { const c = n * m.px[s.id]; if (c > S.cash) return; S.cash -= c; m.hold[s.id] += n; m.cost[s.id] += c; toast(`${s.name} ${n}주 매수`); };
				const maxN = Math.floor(S.cash / m.px[s.id]);
				b('1주 사기', maxN >= 1, () => buy(1)); b('10주', maxN >= 10, () => buy(10)); b('100주', maxN >= 100, () => buy(100)); b(`최대 ${maxN}주`, maxN >= 1, () => buy(maxN));
				b('전부 팔기', q > 0, () => { const v = q * m.px[s.id]; S.cash += v; m.hold[s.id] = 0; m.cost[s.id] = 0; toast(`${s.name} ${q}주 매도 · ${fmt(Math.round(v))}`); });
				sc.append(row);
			}
		}
	}
	// ------------------------------------------------ time
	let acc = 0;
	function update(gameMin) {
		acc += gameMin;
		while (acc >= 60) {
			acc -= 60; tickStocks();
			const hr = bizHourly(); if (hr) { const before = S.bizPot || 0; S.bizPot = Math.min(hr * 48, before + hr); if (before < hr * 12 && S.bizPot >= hr * 12) toast(`🏢 사업 수익 ${fmt(Math.floor(S.bizPot))} 쌓임 · 폰 사업 앱에서 받으세요`); }
		}
	}
	function app(id) { if (id === 'biz') { bizApp(); return true; } if (id === 'stock') { stockApp(); return true; } return false; }
	// what the businesses, their uncollected profit and the shares are worth
	const worth = () => { const m = market(); return BUSINESSES.filter(b => bizOwned().includes(b.id)).reduce((a, b) => a + b.price, 0) + (S.bizPot || 0) + STOCKS.reduce((a, s) => a + m.hold[s.id] * m.px[s.id], 0); };
	return { clothesShop, barberShop, bizSection, app, update, market, worth };
}

// tattoo ink drawn onto a human model built by models.js (bands/sleeves on the arm groups)
export function addTattoos(THREE, model, list) {
	const u = model.userData; if (!u || !list?.length) return;
	const ink = new THREE.MeshStandardMaterial({ color: 0x1d2433, roughness: .7, transparent: true, opacity: .78 });
	const ring = (parent, r0, r1, h, y) => { if (!parent) return; const m = new THREE.Mesh(new THREE.CylinderGeometry(r0, r1, h, 14, 1, true), ink); m.position.y = y; parent.add(m); };
	for (const t of list) {
		if (t === 'bandL') ring(u.elL, .046, .043, .05, -.1);
		if (t === 'bandR') ring(u.elR, .046, .043, .05, -.1);
		if (t === 'sleeveL') ring(u.elL, .047, .041, .22, -.13);
		if (t === 'sleeveR') ring(u.elR, .047, .041, .22, -.13);
		if (t === 'upperL') ring(u.shL, .058, .052, .09, -.12);
		if (t === 'upperR') ring(u.shR, .058, .052, .09, -.12);
		if (t === 'neck') ring(u.neck, .062, .06, .05, .04);
	}
}
