// Car tuning (owned cars): the parts, what they do to a car, the test bench that measures it, and the screen in the shop.
// Everything a player fits is kept in S.carMods[ownIdx]: { engine: 3, turbo: 1, ..., set: { gear: 2 }, color, kit }.
// Parts with `pick` are one of several kinds; all others are stages that build on each other.
import * as THREE from 'three';
import * as MD from './models.js';
import { stepCar, specOf } from './drive.js';
import * as CL from './carlooks.js';

// prices climb ~1.6x per stage
const stages = (names, p0, n = names.length, by = 1.6) => ({ lv: ['순정', ...names], price: [0, ...Array.from({ length: n }, (_, k) => Math.round(p0 * Math.pow(by, k) / 500) * 500)] });
const pick = (...o) => ({ pick: true, lv: o.map(q => q[0]), price: o.map(q => q[1]), about: o.map(q => q[2]) });
export const TUNE = [
	{ id: 'engine', tab: 'power', name: '엔진', ...stages(['흡배기', '에어필터·인터쿨러', 'ECU 맵핑', '캠샤프트', '포트 연마', '대구경 스로틀', '단조 피스톤', '보어업', '레이스 엔진', '하이퍼 엔진'], 6000), desc: '최고속도 +5%, 가속 +8%씩' },
	{ id: 'turbo', tab: 'power', name: '과급기', ...pick(['없음', 0, '순정 흡기'], ['소형 터보', 60000, '금방 도는 터보. 힘 +15%'], ['대형 터보', 250000, '한 박자 늦게, 대신 확 밀어요. 힘 +38%'], ['슈퍼차저', 180000, '밟는 즉시 힘 +22%'], ['트윈 터보', 600000, '빨리 돌고 세게 밀어요. 힘 +36%']) },
	{ id: 'trans', tab: 'power', name: '변속기', ...stages(['스포츠 클러치', '경량 플라이휠', '숏기어', '스포츠 변속기', 'LSD', '듀얼클러치', '레이스 기어비', '시퀀셜', '도그박스', '하이퍼 변속기'], 4000), desc: '가속 +6%씩, 기어도 더 빨리 넘어가요' },
	{ id: 'weight', tab: 'power', name: '경량화', ...stages(['뒷좌석 떼기', '경량 시트', '폴리카보네이트 창', '카본 패널', '레이스카 뼈대'], 20000, 5, 2), desc: '무게 -6%씩. 출발, 제동, 코너가 다 좋아져요' },
	{ id: 'nitro', tab: 'power', name: '니트로', ...stages(['니트로 키트', '대용량 탱크', '듀얼 노즐', '레이스 니트로', '하이퍼 니트로'], 25000), desc: 'SHIFT(폰: 니트로 버튼)로 순간 가속. 단계마다 더 세고 오래' },
	{ id: 'tank', tab: 'power', name: '연료통', ...stages(['대용량 연료통 (2배)', '보조 탱크 (3배)', '레이스 셀 (4배)', '장거리 탱크 (5배)'], 3000), desc: '한 번 넣고 더 멀리' },
	{ id: 'drive', tab: 'grip', name: '굴림 방식', ...pick(['순정', 0, '원래대로'], ['앞바퀴 굴림', 40000, '얌전하고 안정적이에요'], ['뒷바퀴 굴림', 60000, '꽁무니가 흘러서 드리프트가 쉬워요'], ['네 바퀴 굴림', 180000, '네 바퀴가 다 밀어서 출발이 훨씬 빨라요']) },
	{ id: 'tyre', tab: 'grip', name: '타이어 종류', ...pick(['일반', 0, '어디서나 무난해요'], ['드리프트', 15000, '뒤가 잘 미끄러지고 잡기 쉬워요'], ['빗길용', 20000, '젖은 길에서도 거의 안 미끄러져요'], ['험로용', 25000, '풀밭과 자갈을 도로처럼 달려요'], ['슬릭', 80000, '마른 길 접지 +14%, 비 오면 아주 미끄러워요']) },
	{ id: 'tires', tab: 'grip', name: '타이어 등급', ...stages(['스포츠', '광폭', '고성능', '세미 슬릭', '경량 휠', '단조 휠', '레이싱', '레이싱 소프트', '하이퍼 소프트', '월드클래스'], 2000), desc: '접지 +6%씩' },
	{ id: 'susp', tab: 'grip', name: '서스펜션', ...stages(['스프링', '로우다운', '스태빌라이저', '코일오버', '강화 부싱', '스트럿바', '레이스 댐퍼', '에어로 키트', '액티브 서스', '레이스 셋업'], 3000), desc: '코너 접지 +7%씩, 차가 덜 기울어요' },
	{ id: 'aero', tab: 'grip', name: '다운포스', ...stages(['프론트 립', '사이드 스커트', '리어 스포일러', '디퓨저', '카나드', '대형 윙', '액티브 에어로', '그라운드 이펙트', '팬 카 시스템', '하이퍼 에어로'], 6000), desc: '빠를수록 땅에 붙어요. 접지와 제동 +5%씩' },
	{ id: 'launch', tab: 'grip', name: '출발 제어', ...stages(['기본 출발 제어', '레이스 출발 제어', '드래그 출발 제어'], 40000, 3, 2.2), desc: '출발할 때 헛바퀴가 줄어요' },
	{ id: 'brakes', tab: 'stop', name: '브레이크', ...stages(['스포츠 패드', '고성능 오일', '스테인리스 호스', '드릴드 디스크', '슬롯 디스크', '대구경 디스크', '2피스 디스크', '4피스톤 캘리퍼', '6피스톤 캘리퍼', '8피스톤 캘리퍼', '레이스 패드', '모노블록 캘리퍼', '카본 세라믹', '카본-카본', '경량 로터', '레이스 마스터실린더', '브레이크 밸런스 조절', '티타늄 피스톤', '르망 사양', '최상급 레이스 사양'], 2500, 20, 1.35), desc: '제동력 +12%씩' },
	{ id: 'abs', tab: 'stop', name: 'ABS·제동 보조', ...stages(['ABS', '고성능 ABS', '브레이크 어시스트', '레이스 ABS', '전자식 제동 분배'], 5000), desc: '제동력 +10%씩, 세게 밟아도 핸들이 들어요' },
	{ id: 'cool', tab: 'stop', name: '브레이크 냉각', ...stages(['냉각 덕트', '방열 실드', '고온 오일', '수냉 캘리퍼', '레이스 냉각'], 3000), desc: '제동력 +8%씩' },
	{ id: 'airbrake', tab: 'stop', name: '에어 브레이크', ...stages(['플랩', '액티브 리어윙 브레이크', '대형 에어 브레이크'], 30000), desc: '시속 90km 이상에서 공기로도 멈춰요' },
	{ id: 'chute', tab: 'stop', name: '제동 낙하산', ...stages(['드래그 슈트'], 80000), desc: '시속 150km 이상에서 브레이크를 밟으면 펴져요' },
	{ id: 'armor', tab: 'stop', name: '방탄·보강', ...stages(['보강 8%', '보강 16%', '방탄 24%', '방탄 32%', '방탄 40%', '방탄 48%', '방탄 56%', '방탄 64%', '방탄 72%', '군용 80%'], 8000), desc: '차가 받는 피해를 줄이고, 타고 있는 나도 단계마다 5%씩 덜 다쳐요' },
];
// free to turn at any time: [id, name, what the left end does, what the right end does]
export const SETUP = [
	['gear', '기어비', '최고속도', '가속'], ['bias', '브레이크 배분', '뒤로 · 코너에서 잘 돌아요', '앞으로 · 똑바로 멈춰요'],
	['steer', '핸들 반응', '느긋하게', '날카롭게'], ['stiff', '서스펜션 단단함', '부드럽게 · 험로에 좋아요', '단단하게 · 덜 기울어요'],
];
const TURBO = [null, { gain: .15, lag: .3, blow: .5 }, { gain: .38, lag: 1.15, blow: 1 }, { gain: .22, lag: .06, blow: 0 }, { gain: .36, lag: .45, blow: .8 }];
const TYRE = [null, 'drift', 'rain', 'loose', 'slick'], DRY = { drift: .97, rain: .96, loose: .95, slick: 1.14 }, DRIVE = [null, 'F', 'R', 'A'];
const notch = v => Math.max(-5, Math.min(5, Math.round(+v || 0)));

// the VEHICLES entry of a car with everything fitted
export function tunedV(type, m) {
	const B = MD.VEHICLES[type]; if (!m) return B;
	const g = id => m[id] || 0, kp = MD.kitPerf(m.kit), w = g('weight') * .06, light = 1 / (1 - w), set = {}; for (const [id] of SETUP) set[id] = notch(m.set?.[id]);
	const tyre = B.bike ? null : TYRE[g('tyre')], drive = B.bike ? null : DRIVE[g('drive')];
	const V = {
		...B, speed: B.speed * (1 + g('engine') * .05) * (1 + kp.speed) * (1 - set.gear * .025), acc: B.acc * (1 + g('engine') * .08) * (1 + g('trans') * .06) * (1 + kp.acc) * light ** .8 * (1 + set.gear * .05),
		brake: Math.min(95, (B.brake || 20) * (1 + g('brakes') * .12) * (1 + g('abs') * .1) * (1 + g('cool') * .08) * (1 + g('aero') * .05) * (1 + kp.brake) * light ** .5),
		grip: B.grip * (1 + g('susp') * .07) * (1 + g('tires') * .06) * (1 + g('aero') * .05) * (1 + kp.grip) * (1 + w * .3),
		armorK: (B.armorK || 1) * (1 - g('armor') * .08), cabin: B.cabin || g('armor') ? (B.cabin || 1) * (1 - g('armor') * .05) : undefined, nitro: Math.max(B.nitro || 0, g('nitro')), airbrake: g('airbrake'), chute: !!m.chute, abs: g('abs'), aero: g('aero'), susp: g('susp'),
		turbo: TURBO[g('turbo')], tyre, launch: g('launch'), shift: g('trans'), set,
	};
	if (B.mass) V.mass = B.mass * (1 - w);
	if (tyre) V.dry = DRY[tyre];
	if (drive && drive !== B.drive) { V.drive = drive; V.front = drive === 'F' ? .6 : B.front || (B.drive === 'F' ? .54 : undefined); }
	return V;
}
export const isTuned = m => Object.entries(m || {}).some(([, v]) => v && typeof v === 'object' ? Object.values(v).some(Boolean) : v);

// ---------------------------------------------------------------- the admin's ready-made car: the dearest option of every part, all in pink
const PINK = '#e83e8c', BODY = '#ff6fb5', ROSE = '#ffc4e1', BRIGHT = '#ff3ca0', NOT_BIKE = ['turbo', 'drive', 'tyre', 'launch', 'airbrake', 'chute']; // BODY is lighter: the carbon weave darkens it
const dearest = (prices, ok = () => true) => prices.reduce((b, p, i) => ok(i) && p >= prices[b] ? i : b, 0); // of two at the same price the later one
export function kitIds(type) { // the body parts this vehicle can wear
	const V = MD.VEHICLES[type]; if (V.bike) return []; const hyper = V.low || (V.model || type) === 'hyper';
	return Object.keys(MD.KIT).filter(id => id !== 'glow' && !(MD.KIT[id].noHyper && (hyper || V.real === 'pickup')) && !(id === 'spoiler' && V.ownWing));
}
const top = list => dearest(list.map(o => o[1]));
function pinkSet(type) {
	const V = MD.VEHICLES[type], o = { parts: {}, kit: {}, look: { fin: top(CL.FINISH), c2: ROSE, lamp: BRIGHT } };
	for (const P of TUNE) if (!(V.bike && NOT_BIKE.includes(P.id) || P.id === 'drive' && DRIVE[dearest(P.price)] === V.drive)) o.parts[P.id] = dearest(P.price);
	for (const id of kitIds(type)) o.kit[id] = top(MD.KIT[id].opts);
	if (!V.bike) Object.assign(o.look, { pat: top(CL.PATTERN), rim: top(CL.RIMS), rc: PINK, cc: BRIGHT, nm: dearest(CL.NEON.map(q => q[1]), i => i !== CL.RAINBOW), nc: BRIGHT, smoke: BRIGHT, kc: PINK, tc: PINK });
	return o;
}
export function pinkCar(type, m) { // the number plate, the height, the flames and the free settings stay as they are
	const o = pinkSet(type); if (m.drive && !o.parts.drive) delete m.drive;
	Object.assign(m, o.parts, { color: BODY }); m.kit = o.kit; Object.assign(m.look ||= {}, o.look);
}
export function unpink(type, m) { // takes off the looks it put on, and nothing the player chose
	const L = m.look || {}, o = pinkSet(type).look; if (m.color !== BODY || L.c2 !== ROSE) return;
	for (const k in o) if (L[k] === o[k]) delete L[k]; delete m.color;
}

// ---------------------------------------------------------------- the test bench: the car really drives the test, on the same physics as in the city
const seen = new Map(), HUNDRED = 100 / 3.6;
export function bench(type, m) {
	const key = type + JSON.stringify(m || 0); if (seen.has(key)) return seen.get(key);
	const V = tunedV(type, m), tar = { mu: 1, soft: 0 }, c = { V, a: 0, vel: new THREE.Vector2(), steer: 0, steerA: 0, vf: 0, throttle: 1, brakeIn: 0, gear: 'D' }, dt = 1 / 30;
	const o = { surface: tar, wet: 1, maxS: V.speed, boost: 1 }, r = { top: V.speed * 3.6, hp: 0, t100: null, t400: null, stop: 0, g: 0, armor: 1 - V.armorK * (V.plate || 1) };
	if (V.bike) { r.g = specOf(V).mu; r.hp = V.acc * (V.mass || 250) * V.speed * .277 / 745.7; }
	else {
		let t = 0, x = 0; while (t < 40 && r.t400 == null) { const was = c.vf; stepCar(c, dt, o); t += dt; if (r.t100 == null && c.vf >= HUNDRED) r.t100 = t - dt + dt * (HUNDRED - was) / (c.vf - was); x += c.vf * dt; if (x >= 400) r.t400 = t - (x - 400) / c.vf; }
		c.vel.set(0, HUNDRED); c.a = 0; c.yawV = 0; c.thr = 0; c.axS = 0; c.psi = 0; c.throttle = 0; c.brakeIn = 1; for (let i = 0; i < 400; i++) { stepCar(c, dt, o); r.stop += Math.max(0, c.vf) * dt; if (c.vf < .1) break; }
		r.g = specOf(V).mu; r.hp = V.acc * (1 + (V.turbo?.gain || 0)) * (V.mass || 1500) * V.speed * .277 / 745.7;
	}
	if (seen.size > 400) seen.clear(); seen.set(key, r); return r;
}

// ---------------------------------------------------------------- the screen. x: { list, title(t, sub), S, car, fmt, toast, save, refresh(), apply(), click(f), repair(list), paints: [[colour, name]], repainted(): true when that shook off the police, side(on): the car next to the list }
const TABS = [['power', '엔진'], ['grip', '주행'], ['stop', '제동·방탄'], ['set', '세팅'], ['paint', '색'], ['rims', '휠·자세'], ['kit', '바디'], ['glow', '불빛']], LOOKS = { paint: paintTab, rims: rimsTab, kit: kitTab, glow: glowTab };
const n1 = v => v == null ? '–' : v.toFixed(1), FACTS = [['top', '최고속도', v => Math.round(v), 'km/h', 1], ['t100', '0→100', n1, '초', -1], ['t400', '400m', n1, '초', -1], ['stop', '100→0', n1, 'm', -1], ['g', '접지', v => v.toFixed(2), 'g', 1], ['hp', '힘', v => Math.round(v).toLocaleString(), '마력', 1], ['armor', '방탄', v => Math.round(v * 100), '%', 1]];
let tab = 'power';
const el = (tag, cls, html = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.innerHTML = html; return e; };
// what a change does, in the numbers that move the most
function gain(a, b) {
	const L = []; for (const [k, nm, f, unit, up] of FACTS) { if (a[k] == null || b[k] == null || f(a[k]) === f(b[k])) continue; L.push([Math.abs(b[k] - a[k]) / Math.max(Math.abs(a[k]), .05), `<i class="${(b[k] - a[k]) * up > 0 ? 'up' : 'dn'}">${nm} ${f(a[k])}→${f(b[k])}${unit}</i>`]); }
	return L.sort((p, q) => q[0] - p[0]).slice(0, 3).map(q => q[1]).join('');
}
export function tuneScreen(x) {
	const { list, S, car, fmt } = x, m = (S.carMods ||= {})[car.ownIdx] ||= {}, now = bench(car.type, m), bike = car.V.bike, stock = bench(car.type, null);
	x.title('정비소 · 튜닝', car.V.name);
	const top = el('div', 'tnTop'); if (!LOOKS[tab]) top.append(el('div', 'tnFacts', FACTS.map(([k, nm, f, unit, up]) => { const v = now[k], d = stock[k] == null || v == null ? 0 : (v - stock[k]) * up; return bike && ['t100', 't400', 'stop'].includes(k) ? '' : `<span><small>${nm}</small><b class="${d > 1e-3 ? 'up' : d < -1e-3 ? 'dn' : ''}">${v == null ? '–' : f(v)}<u>${unit}</u></b></span>`; }).join('')));
	x.side(!!LOOKS[tab]);
	const bar = el('div', 'tnTabs'); for (const [k, nm] of TABS) { const b = el('button', k === tab ? 'on' : '', nm); b.onclick = () => { tab = k; x.refresh(true); }; bar.append(b); } top.append(bar); list.append(top);
	x.repair?.(list);
	const pay = (p, act, msg) => { if (S.cash < p) return x.toast('현금이 부족해요'); S.cash -= p; act(); x.apply(); x.click(520); x.toast(msg); x.save(); x.refresh(); };
	const row = (name, right, body, cls = '') => { const r = el('div', 'tnRow ' + cls, `<div class="tnHead"><strong>${name}</strong><span>${right}</span></div>`); if (body) r.append(el('small', '', body)); list.append(r); return r; };
	const btn = (r, html, ok, act, cls = '') => { const b = el('button', cls, html); b.disabled = !ok; b.onclick = act; (r.querySelector('.tnBtns') || r.appendChild(el('div', 'tnBtns'))).append(b); return b; };
	if (LOOKS[tab]) { LOOKS[tab]({ ...x, m, L: m.look ||= {}, bike, row, btn, pay }); return; }
	if (tab === 'set') {
		list.append(el('p', 'tnNote', '공짜예요. 옮기면 바로 바뀌어요.'));
		for (const [id, nm, a, b] of SETUP) {
			if (bike && id !== 'gear') continue; const v = notch(m.set?.[id]), r = row(nm, v ? (v > 0 ? '+' : '') + v : '가운데', ''), s = el('input'); Object.assign(s, { type: 'range', min: -5, max: 5, step: 1, value: v }); s.setAttribute('aria-label', nm);
			const say = el('div', 'tnGain'); r.append(el('div', 'tnEnds', `<small>${a}</small><small>${b}</small>`)); r.querySelector('.tnEnds').before(s); r.append(say);
			s.oninput = () => { (m.set ||= {})[id] = +s.value; r.querySelector('.tnHead span').textContent = +s.value ? (s.value > 0 ? '+' : '') + s.value : '가운데'; say.innerHTML = gain(now, bench(car.type, m)); };
			s.onchange = () => { x.apply(); x.save(); x.refresh(); };
		}
		return;
	}
	for (const P of TUNE) {
		if (P.tab !== tab || bike && ['turbo', 'drive', 'tyre', 'launch', 'airbrake', 'chute'].includes(P.id)) continue; const cur = m[P.id] || 0;
		if (P.pick) {
			const r = row(P.name, P.lv[cur], ''), stockDrive = P.id === 'drive' && [null, 'F', 'R', 'A'].indexOf(MD.VEHICLES[car.type].drive || 'F');
			P.lv.forEach((nm, i) => { if (i && i === stockDrive) return; const on = i === cur; btn(r, `<b>${nm}</b><small>${P.about[i]}</small>${on ? '' : `<span class="tnGain">${gain(now, bench(car.type, { ...m, [P.id]: i }))}</span>`}<em>${on ? '장착 중' : P.price[i] ? fmt(P.price[i]) : '무료'}</em>`, on || S.cash >= P.price[i], () => { if (!on) pay(P.price[i], () => { if (i) m[P.id] = i; else delete m[P.id]; }, `${P.name}: ${nm}`); }, on ? 'on wide' : 'wide'); });
			continue;
		}
		const n = P.lv.length - 1, max = cur >= n, nx = cur + 1, r = row(P.name, `${cur}/${n} · ${P.lv[cur]}`, P.desc); r.querySelector('small').before(el('div', 'tnPips', Array.from({ length: n }, (_, i) => `<i class="${i < cur ? 'on' : ''}"></i>`).join('')));
		if (max) { r.classList.add('max'); continue; }
		btn(r, `<b>${P.lv[nx]}</b><span class="tnGain">${gain(now, bench(car.type, { ...m, [P.id]: nx }))}</span><em>${fmt(P.price[nx])}</em>`, S.cash >= P.price[nx], () => pay(P.price[nx], () => { m[P.id] = nx; }, `${P.name}: ${P.lv[nx]} 장착`));
		if (n - cur > 1) { const all = P.price.slice(nx).reduce((a, b) => a + b, 0); btn(r, `<b>끝까지</b><span class="tnGain">${gain(now, bench(car.type, { ...m, [P.id]: n }))}</span><em>${fmt(all)}</em>`, S.cash >= all, () => pay(all, () => { m[P.id] = n; }, `${P.name}: 끝까지 올렸어요`)); }
	}
}

// ---------------------------------------------------------------- the four tabs for the looks (carlooks.js draws them)
const DYES = [['#c4c8ce', '실버'], ['#101114', '블랙'], ['#f2f2f0', '화이트'], ['#c9a14a', '골드'], ['#b3121a', '레드'], ['#1f4fa8', '블루'], ['#2f9e55', '그린'], ['#ffb000', '옐로'], ['#e83e8c', '핑크'], ['#7a2fd0', '퍼플']], LIGHTS = [['#ffffff', '화이트'], ['#2aa8ff', '블루'], ['#22e0d0', '민트'], ['#3dff6e', '그린'], ['#ffd23a', '옐로'], ['#ff7a1e', '오렌지'], ['#ff2a2a', '레드'], ['#ff3ca0', '핑크'], ['#9b4dff', '퍼플']];
// a choice out of a list, kept as its place in the list
function kinds(q, name, list, id, note = '') {
	const cur = q.L[id] | 0, r = q.row(name, list[cur]?.[0] || '', note);
	list.forEach(([nm, price, about], i) => { const on = i === cur; q.btn(r, `<b>${nm}</b><em>${on ? '사용 중' : price ? q.fmt(price) : '무료'}</em>${about ? `<small>${about}</small>` : ''}`, on || q.S.cash >= price, () => { if (!on) q.pay(price, () => { if (i) q.L[id] = i; else delete q.L[id]; }, `${name}: ${nm}`); }, on ? 'on' : ''); });
	return r;
}
// a colour: ready ones at a tap, or any other from the device's own picker, which costs nothing until it is put on
function dye(q, name, list, price, now, put, note = '', none = null) {
	const r = q.row(name, `${now ? `<i class="tnSw" style="background:${now}"></i>` : none || ''}${q.fmt(price)}`, note), w = el('div', 'tnDyes'), has = q.S.cash >= price, go = (c, nm) => q.pay(price, () => put(c), `${name}: ${nm}`);
	for (const [c, nm] of list) { const b = el('button', c === now ? 'on' : ''); b.style.background = c; b.title = nm; b.setAttribute('aria-label', nm); b.disabled = !has; b.onclick = () => { if (c !== now) go(c, nm); }; w.append(b); }
	const pick = el('input'); pick.type = 'color'; pick.value = now || '#ff5a1e'; pick.setAttribute('aria-label', name + ' 직접 고르기'); w.append(pick); r.append(w);
	const own = q.btn(r, `<i class="tnSw" style="background:${pick.value}"></i><b>직접 고른 색으로</b><em>${q.fmt(price)}</em>`, has, () => go(pick.value.toLowerCase(), '직접 고른 색'), 'wide'); own.hidden = true;
	pick.oninput = () => { own.hidden = false; own.querySelector('i').style.background = pick.value; };
	if (none && now) q.btn(r, `<b>${none}</b><em>무료</em>`, true, () => q.pay(0, () => put(null), `${name}: ${none}`), 'wide');
}
const keep = (L, id) => c => { if (c) L[id] = c; else delete L[id]; };
function paintTab(q) {
	const { m, L, bike } = q;
	dye(q, '차체 색', q.paints, 2000, m.color, c => { m.color = c; if (q.repainted()) setTimeout(() => q.toast('차가 달라져서 수배가 풀렸어요'), 900); }, '별 3개까지는 색을 바꾸면 수배가 풀려요');
	kinds(q, '마감', CL.FINISH, 'fin'); if (!bike) kinds(q, '무늬', CL.PATTERN, 'pat');
	if (L.pat || L.fin === 7) dye(q, '두 번째 색', [...DYES.slice(1), ['#ff6a00', '오렌지']], 1000, L.c2 || '#f2f2f0', keep(L, 'c2'), '무늬와 카멜레온에 쓰여요');
}
function rimsTab(q) {
	const { L, bike } = q; if (bike) { q.row('오토바이', '', '휠과 자세는 자동차만 바꿀 수 있어요'); return; }
	kinds(q, '휠', CL.RIMS, 'rim'); if (L.rim) dye(q, '휠 색', DYES, 1000, L.rc || '#c4c8ce', keep(L, 'rc'));
	dye(q, '캘리퍼 색', [...DYES.slice(3), ['#ff6a00', '오렌지'], ['#101114', '블랙']], 1000, L.cc, keep(L, 'cc'), '휠 사이로 보이는 브레이크', '순정으로');
	const v = L.low | 0, r = q.row('차 높이', v ? `${v}단계 낮춤` : '순정', '공짜예요. 낮출수록 바퀴도 살짝 누워요'), s = el('input'); Object.assign(s, { type: 'range', min: 0, max: 5, step: 1, value: v }); s.setAttribute('aria-label', '차 높이'); r.append(s, el('div', 'tnEnds', '<small>순정</small><small>바닥에 붙게</small>'));
	s.oninput = () => { L.low = +s.value; q.apply(); r.querySelector('.tnHead span').textContent = L.low ? `${L.low}단계 낮춤` : '순정'; }; s.onchange = () => { if (!L.low) delete L.low; q.save(); };
}
function kitTab(q) {
	const { m, car: c, bike } = q; if (bike) { q.row('오토바이', '', '오토바이에는 바디 파츠가 없어요'); return; }
	m.kit ||= {}; const V = MD.VEHICLES[c.type], hyper = V.low || (V.model || c.type) === 'hyper';
	for (const id in MD.KIT) {
		const K = MD.KIT[id]; if (id === 'glow' || K.noHyper && (hyper || V.real === 'pickup') || id === 'spoiler' && V.ownWing) continue; // the light under the car has a tab of its own
		const cur = m.kit[id] | 0, r = q.row(K.name, K.opts[cur][0], '');
		K.opts.forEach(([nm, price], i) => { const on = i === cur; q.btn(r, `<b>${nm}</b><em>${on ? '장착 중' : price ? q.fmt(price) : '무료'}</em><small>${MD.perfText(K.opts[i][2])}</small>`, on || q.S.cash >= price, () => { if (!on) q.pay(price, () => { if (i) m.kit[id] = i; else delete m.kit[id]; }, `${K.name}: ${nm}${i ? ' 장착' : '으로 되돌림'}`); }, on ? 'on' : ''); });
	}
}
function glowTab(q) {
	const { m, L, bike, car: c } = q;
	if (!bike) { const old = m.kit?.glow; kinds(q, '차 밑 네온', CL.NEON, 'nm', old && !L.nm ? '지금은 예전 네온이 켜져 있어요. 새로 고르면 바뀌어요' : ''); if (L.nm && L.nm !== 3) dye(q, '네온 색', LIGHTS, 1000, L.nc || '#2aa8ff', keep(L, 'nc')); }
	dye(q, '전조등 색', LIGHTS, 1000, L.lamp, keep(L, 'lamp'), '길에 비치는 빛까지 바뀌어요', '순정으로');
	if (!bike) { dye(q, '머플러 불꽃', LIGHTS, 3000, L.flame, keep(L, 'flame'), '가속하다 발을 떼면 머플러에서 이 색 불꽃이 튀어요', '끄기'); dye(q, '타이어 연기', [...LIGHTS.slice(1), ['#2b2b2b', '블랙']], 2000, L.smoke, keep(L, 'smoke'), '드리프트할 때 나는 연기', '순정으로'); }
	if (c.obj.userData.plateMat) {
		const r = q.row('번호판', L.plate || '순정', '8글자까지, 한글과 영어, 숫자'), i = el('input', 'tnText'); i.type = 'text'; i.maxLength = 8; i.value = L.plate || ''; i.placeholder = '예: 응애 1004'; i.setAttribute('aria-label', '번호판 글자'); for (const t of ['keydown', 'keyup']) i.addEventListener(t, e => e.stopPropagation()); r.append(i);
		q.btn(r, `<b>이 번호판 달기</b><em>${q.fmt(5000)}</em>`, q.S.cash >= 5000, () => { const t = CL.cleanPlate(i.value); if (!t) return q.toast('글자를 먼저 적어 주세요'); q.pay(5000, () => { L.plate = t; }, `번호판: ${t}`); }); if (L.plate) q.btn(r, '<b>순정으로</b><em>무료</em>', true, () => q.pay(0, () => { delete L.plate; }, '번호판: 순정'));
	}
}
