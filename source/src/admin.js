// The admin screen: everything in the game that can be given, changed or started, in one searchable panel.
// Each tab is a function that lists its controls from the game's own data tables, so a new car, gun, aircraft or upgrade shows up here by itself.
// main.js passes in what the controls act on through c; things that are built late (craft, life, living) are getters there.
import { keymap } from './keymap.js';
import { SEASONS } from './calendar.js';
import { CRAFT } from './craft.js';
import { SUITS } from './custom.js';
import { AIDE } from './bronte.js';
import { TIERS, CLOUD } from './suits.js';
import { NAME as NANO_NAME, ID as NANO, GRAIN } from './nanosuit.js';
import { MILITARY, PAINTS as AIR_PAINTS, upgradesFor } from './military.js';
import { FISH, RODS } from './fishing.js';
import { CROPS, UPS, farmOf } from './farm.js';
import { FIGHTERS } from './fight.js';
import { STOCKS, CLOTHES, TATTOOS } from './life.js';
import { endless } from './purse.js';
import { kitIds, pinkCar, unpink } from './tuning.js';
import { BUSINESSES } from './business.js';
import { VESTS } from './armor.js';
import { AMOUNT } from './riders.js';
import { HOW_OFTEN } from './rescue.js';
import { STAGES as BOSS } from './boss.js';

const CASH_MAX = 9999999999; // above the dearest thing there is, the flying suit
const TABS = [['me', '👤 플레이어'], ['gun', '🔫 무기'], ['car', '🚗 자동차'], ['air', '✈️ 비행기·배'], ['own', '🏠 재산'], ['world', '🌍 세계'], ['go', '📍 이동'], ['job', '🎮 모드·일'], ['net', '🌐 접속자'], ['sys', '⚙️ 시스템']];

export function createAdmin(c) {
	const { S, $, game, save, fmt } = c;
	const sup = () => !!(S.admin && S.superDev); // everything behind it is left out of the screen without a word
	const root = $('admin'), body = $('admBody'), tabs = $('admTabs'), find = $('admFind');
	const pick = { gun: 1, spawn: 'sedan', color: '', air: 'jet', place: 'near', stage: '0' };
	let armed = null, isOpen = false, said = '', saidT = 0; // armed = the button waiting for its second press
	const toast = m => { c.toast(m); said = m; clearTimeout(saidT); saidT = setTimeout(() => { said = ''; if (isOpen) stat(); }, 2500); if (isOpen) stat(); }; // the panel can cover the game's own message, so it repeats it

	// ---------------------------------------------------------------- building blocks
	let grid = null;
	const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
	function sec(title, note) {
		const s = el('section', 'admSec'); s.append(el('h3', '', title)); if (note) s.append(el('p', '', note));
		grid = el('div', 'admGrid'); s.append(grid); s.dataset.find = title; body.append(s);
	}
	// o: on = lit (undefined for a plain button), sub = small second line, sure = needs a second press, close = back to the game first
	function btn(label, fn, o = {}) {
		const b = el('button', o.on === undefined ? '' : o.on ? 'tog on' : 'tog'), key = grid.parentNode.dataset.find + label;
		b.append(el('b', '', armed === key ? '한 번 더 누르세요' : label)); if (o.sub) b.append(el('small', '', o.sub));
		if (o.on !== undefined) b.setAttribute('aria-pressed', !!o.on);
		if (armed === key) b.classList.add('sure');
		b.dataset.find = label + ' ' + (o.sub || ''); b.disabled = !!o.off;
		b.onclick = () => {
			if (o.sure && armed !== key) { armed = key; render(); return; }
			armed = null; if (o.close) close();
			fn(); save(); render();
		};
		grid.append(b); return b;
	}
	const tog = (key, label, sub, after) => btn(label, () => { S[key] = !S[key]; after?.(S[key]); }, { on: !!S[key], sub });
	function row(label, input, val) {
		const r = el('label', 'admRow'), t = el('span', '', label), v = el('b', '', val ?? ''); t.append(' ', v); r.append(t, input); r.dataset.find = label;
		for (const k of ['keydown', 'keyup']) input.addEventListener(k, e => e.stopPropagation());
		grid.append(r); return v;
	}
	function slider(label, get, set, min, max, step = 1, show = v => Math.round(v)) {
		const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = get();
		const v = row(label, i, show(get())); i.oninput = () => { set(+i.value); v.textContent = show(+i.value); stat(); }; i.onchange = save;
	}
	function number(label, get, set, max = CASH_MAX) {
		const i = el('input'); i.type = 'number'; i.min = 0; i.max = max; i.inputMode = 'numeric'; i.value = Math.round(get());
		row(label, i); i.onchange = () => { set(Math.max(0, Math.min(max, Math.floor(+i.value) || 0))); save(); render(); };
	}
	function select(label, opts, get, set) {
		const s = el('select'); for (const [v, t] of opts) { const o = el('option', '', t); o.value = v; s.append(o); } s.value = get();
		row(label, s); s.onchange = () => { set(s.value); save(); render(); };
	}
	const flip = (list, id) => { const i = list.indexOf(id); if (i < 0) list.push(id); else list.splice(i, 1); return i < 0; };

	// ---------------------------------------------------------------- shared actions
	const me = () => c.player();
	const addCash = n => { S.cash = Math.min(CASH_MAX, S.cash + n); toast(`+${fmt(n)}`); };
	function leaveAir() { const u = game.ride; if (u) { c.craft.leave(true); c.craft.respawn(u.type); } c.craft.eject.end(); }
	function onFoot() { // out of any aircraft, drone, car and building
		if (game.drone) c.endDrone();
		leaveAir();
		if (me().car) c.exitCar(true);
		c.living.forceOut();
	}
	function teleport(x, z, name) {
		if (me().dead) { toast('부활한 뒤에 이동할 수 있어요'); return; }
		if (game.drone) c.endDrone();
		leaveAir();
		c.teleport(x, z); if (name) toast(`📍 ${name}`);
	}
	const gunFull = i => { const w = c.WEAPONS[i]; S.ammo[i] = { mag: c.weaponCap(i), res: w.reserve }; };
	const partsFor = w => c.ATTS.filter(A => w.cap && A.ok(w) && !(A.id === 'red' && c.ATTS.find(q => q.id === 'scope').ok(w))).map(A => A.id); // a scope and a dot sight share one mount
	const wearFull = lv => { S.vests[lv] = VESTS[lv].max; if (S.vest !== lv) c.AR.wear(S, lv); S.armor = VESTS[lv].max; };
	const forSale = t => t !== 'police' && !c.VEHICLES[t].noSale && !c.VEHICLES[t].retired;
	const giveCar = t => { S.cars.push(t); return c.spawnOwned(t, S.cars.length - 1); };
	const maxAir = t => { const m = (S.craftMods ||= {})[t] ||= {}; for (const U of upgradesFor(t)) m[U.id] = U.n; c.craft.retune(t); };
	const showMarks = () => { for (const h of c.HOUSES) h.marker.group.visible = S.houses.includes(h.id); for (const g of c.GARAGES) g.marker.group.visible = S.garages.includes(g.id); };
	const people = () => c.npcs.filter(n => !n.dead && !n.mob && !n.cop);
	const near = r => people().filter(n => n.pos.distanceTo(me().pos) < r);
	function giveAll() {
		S.weapons = S.weapons.map((v, i) => c.WEAPONS[i].limited ? v : !c.WEAPONS[i].dev || sup()); S.att = {}; c.WEAPONS.forEach((w, i) => { if (w.cap) S.att[i] = partsFor(w); gunFull(i); }); c.refreshAtts();
		wearFull(VESTS.length - 1);
		S.houses = c.HOUSES.map(h => h.id); S.garages = c.GARAGES.map(g => g.id); showMarks();
		for (const t in c.VEHICLES) if (forSale(t) && !S.cars.includes(t)) giveCar(t);
		c.craft.giveAll(); for (const t in MILITARY) maxAir(t);
		S.biz = BUSINESSES.map(b => b.id);
		S.rod = RODS.length - 1; S.bait = Math.max(S.bait, 99); c.maxSkills(); S.cash = CASH_MAX; toast('🎁 전부 받았습니다');
	}
	function heal() {
		S.health = S.hunger = S.energy = 100; game.armHurtT = game.legHurtT = 0; if (S.vest) c.AR.repair(S, S.vest);
		if (me().car) c.fixCar(me().car); if (game.ride) game.ride.plate = game.ride.D.plate; toast('전부 회복했습니다');
	}

	// ---------------------------------------------------------------- tabs
	const T = {
		me() {
			sec('자주 쓰는 것');
			btn('🎁 전부 다 받기', giveAll, { sub: '돈·무기·차·집·비행기 전부', sure: true });
			btn('❤️ 완전 회복', heal, { sub: '체력·배고픔·피로·방탄복·차' });
			btn('💪 능력치 최대', () => { c.maxSkills(); toast('모든 능력치 100'); });
			btn('🏠 집에서 다시 시작', () => { if (!me().dead) { onFoot(); c.die('재설정', '집에서 다시 시작합니다'); } }, { close: true, sure: true });
			sec('돈');
			if (sup()) btn('♾️ 돈 무한', () => { S.endless = !S.endless; toast(S.endless ? '돈이 무한이에요' : `원래 돈으로 돌아왔어요 · ${fmt(S.cash)}`); }, { on: !!S.endless, sub: S.endless ? '끄면 원래 돈으로 돌아가요' : '무엇을 사도 안 줄어요' });
			if (!endless(S)) {
				for (const n of [1e6, 1e7, 1e8]) btn(`💰 +${fmt(n)}`, () => addCash(n));
				btn('💎 최대로', () => { S.cash = CASH_MAX; }); number('현금 ($)', () => S.cash, v => { S.cash = v; });
			}
			number('은행 예금 ($)', () => S.savings || 0, v => { S.savings = v; });
			sec('켜고 끄기');
			if (sup()) tog('god', '무적', '체력·차가 안 닳음'); tog('noWanted', '수배 안 받기'); tog('infHunger', '배고픔 무한'); tog('infEnergy', '피로 무한'); tog('infArmor', '방탄복 무한', '입은 방탄복이 안 닳음'); tog('devRun', '초고속 달리기'); tog('devJump', '슈퍼 점프');
			sec('🌊 개발자 능력', '관리자 모드를 끄면 사라져요.');
			tog('devWater', '물 위 걷기', '차로도 바다 위를 달려요'); tog('devGhost', '벽 통과', '건물과 차를 그냥 지나가요');
			btn('✨ 보는 곳으로 순간이동', c.blink, { close: true, sub: '화면 한가운데로 가요' });
			sec('🌌 개발자 공간', '아무것도 없는 땅이 끝없이 이어져요. 타고 있던 차도 같이 가요.');
			const out = c.inSpace(); btn(out ? '🏠 마을로 돌아가기' : '🌌 들어가기', () => { if (game.drone) c.endDrone(); leaveAir(); out ? c.leaveSpace() : c.enterSpace(); }, { close: true });
			sec('몸 상태');
			slider('체력', () => S.health, v => { S.health = Math.max(1, v); }, 1, 100); slider('배고픔', () => S.hunger ?? 100, v => { S.hunger = v; }, 0, 100); slider('피로', () => S.energy ?? 100, v => { S.energy = v; }, 0, 100);
			sec('능력치'); S.skills ||= {};
			for (const k in c.SKILLS) slider(c.SKILLS[k], () => S.skills[k] || 0, v => { S.skills[k] = v; }, 0, 100);
			sec('옷과 타투', '옷은 의류 매장에서 공짜로 갈아입을 수 있게 돼요.');
			btn('👕 모든 옷 받기', () => { S.wardrobe = CLOTHES.flatMap(q => (q.colors || []).map(col => q.id + col)); toast('모든 옷을 받았습니다'); });
			btn('🖋 타투 전부', () => { S.tattoos = TATTOOS.map(t => t.id); c.applyLook(); }); btn('타투 지우기', () => { S.tattoos = []; c.applyLook(); });
		},
		gun() {
			sec('자주 쓰는 것');
			btn('🔫 모든 무기·탄약', () => { S.weapons = S.weapons.map((v, i) => c.WEAPONS[i].limited ? v : !c.WEAPONS[i].dev || sup()); c.WEAPONS.forEach((_, i) => gunFull(i)); toast('모든 무기 지급'); });
			btn('📦 탄약 가득', () => { c.WEAPONS.forEach((_, i) => gunFull(i)); toast('탄약 가득'); });
			btn('🧩 모든 총 파츠', () => { S.att = {}; c.WEAPONS.forEach((w, i) => { if (w.cap) S.att[i] = partsFor(w); }); c.refreshAtts(); toast('모든 총에 파츠 장착'); });
			btn('파츠 전부 떼기', () => { S.att = {}; c.WEAPONS.forEach((w, i) => { if (S.ammo[i]) S.ammo[i].mag = Math.min(S.ammo[i].mag, w.cap); }); c.refreshAtts(); });
			tog('infAmmo', '무한 탄약');
			if (sup()) { sec('🎒 들고 다니는 무기', '슈퍼 개발자만 고를 수 있어요. 바꿔도 가진 무기는 그대로예요. 개발자 무기는 어느 쪽이든 자리를 안 차지해요.'); for (const [v, n, d] of [[false, '여섯 자루만', '나머지는 트렁크에 있어요'], [true, '제한 없이', '가진 무기를 전부 들어요']]) btn(n, () => { S.armsAll = v; toast(v ? '🎒 무기를 제한 없이 들어요' : '🎒 여섯 자루만 들고, 나머지는 트렁크로 갔어요'); }, { on: !!S.armsAll === v, sub: d }); }
			if (sup()) sec('🛠 개발자 전용 아이템', '관리자 모드를 끄면 사라져요.');
			if (sup()) c.WEAPONS.forEach((w, i) => { if (w.dev) btn(w.name, () => { S.weapons[i] = true; gunFull(i); c.selectWeapon(i); toast(`${w.name} 장착`); }, { close: true, on: me().weapon === i, sub: w.desc }); });
			if (sup()) tog('devJet', '제트팩', '점프 키를 누르고 있으면 날아요');
			if (sup()) { sec('🦸 코스튬', '어떤 캐릭터에도 입을 수 있어요. 옷가게에서도 갈아입을 수 있어요.'); for (const [k, n, , , ev] of SUITS) if (!ev) btn(n, () => { S.devSuit = S.devSuit === k ? null : k; save(); }, { on: S.devSuit === k }); }
			sec(`⚡ ${TIERS[CLOUD].name} (베타)`, '관리자 전용 비행 슈트예요. 차에서 내려 밖에 있을 때 쓸 수 있어요. 조작은 폰의 ⚡ 앱에 있어요.'); btn(S.devSuit === CLOUD ? '벗기' : '입기', () => { S.devSuit = S.devSuit === CLOUD ? null : CLOUD; S.suitPick = CLOUD; save(); }, { on: S.devSuit === CLOUD });
			if (sup()) {
				sec(`⚡ ${NANO_NAME} (베타)`, '날아다니는 슈트예요. 차에서 내려 밖에 있을 때 쓸 수 있어요. 조작은 폰 > 도구에 있어요.');
				btn(S.devSuit === NANO ? '벗기' : '입기', () => { S.devSuit = S.devSuit === NANO ? null : NANO; save(); }, { on: S.devSuit === NANO });
				tog('infSuitEnergy', '무한 에너지', '비행과 번개를 마음껏 써요'); tog('infNano', `무한 ${GRAIN}`, '방패·드론·칼날·수리를 마음껏 써요');
				for (const [k, t, n] of [['aide', AIDE, '슈트를 벗어도 말해 주는 비서'], ['aideVoice', `${AIDE} 음성`, '끄면 자막만 나와요'], ['aideAim', '자동 조준'], ['aideDodge', '자동 회피'], ['aideSlow', '자동 시간 감속']]) tog(k, t, n);
			}
			sec('방탄복');
			VESTS.forEach((v, lv) => { if (v) btn(v.name, () => wearFull(lv), { on: S.vest === lv, sub: `내구도 ${v.max}` }); });
			btn('방탄복 벗기', () => c.AR.wear(S, 0), { off: !S.vest });
			sec('무기 하나씩', '누르면 받고, 다시 누르면 없어져요.');
			c.WEAPONS.forEach((w, i) => { if (i && !w.dev && !w.limited) btn(w.name, () => { S.weapons[i] = !S.weapons[i]; if (S.weapons[i]) gunFull(i); else if (me().weapon === i) c.selectWeapon(0); }, { on: !!S.weapons[i] }); });
			sec('총 파츠 하나씩');
			select('총', c.WEAPONS.map((w, i) => [i, w.name]).filter(([i]) => c.WEAPONS[i].cap && !c.WEAPONS[i].dev), () => pick.gun, v => { pick.gun = +v; });
			const w = c.WEAPONS[pick.gun], a = (S.att ||= {})[pick.gun] || [];
			for (const A of c.ATTS) if (A.ok(w)) btn(A.name, () => { const l = S.att[pick.gun] = [...a]; flip(l, A.id); c.refreshAtts(); if (S.weapons[pick.gun]) gunFull(pick.gun); }, { on: a.includes(A.id) });
		},
		car() {
			const V = c.VEHICLES, car = me().car;
			sec('켜고 끄기'); tog('infFuel', '연료 무한'); tog('infNitro', '니트로 무한', '니트로가 달린 차');
			if (sup()) sec('🛠 개발자 전용 차', '관리자 모드를 끄면 사라져요.');
			if (sup()) btn('🛸 응애카 제로 타기', () => { if (outside()) { c.enterCar(c.devCar.summon(), true); toast(document.body.classList.contains('touch') ? '응애카 제로 · 비행 버튼으로 날고, 충격파 버튼으로 날리고, 사이드브레이크 버튼으로 미끄러져요' : '응애카 제로 · SPACE 비행 · X 사이드브레이크 · H 충격파 · SHIFT 니트로'); } }, { close: true, sub: '날아요 · 안 부서져요 · 물 위도 달려요 · 연료 무한' });
			if (sup()) btn('앞에 세워 두기', () => { if (outside()) c.devCar.summon(); }, { close: true });
			sec('차 부르기'); if (!V[pick.spawn]) pick.spawn = Object.keys(V)[0];
			select('차 종류', Object.keys(V).filter(t => !V[t].dev && !V[t].retired).map(t => [t, V[t].name]), () => pick.spawn, v => { pick.spawn = v; });
			select('색', [['', '기본 색'], ...c.PAINTS], () => pick.color, v => { pick.color = v; });
			const make = () => { const a = me().camYaw, p = me().pos, q = new c.Car(pick.spawn, pick.color || V[pick.spawn].color, p.x + Math.sin(a) * 6, p.z + Math.cos(a) * 6, a, { owned: true }); q.hand = true; c.bringCar(q); return q; }; // parked beside the others, never on top
			const outside = () => { if (me().dead) return toast('부활한 뒤에 하세요'), false; onFoot(); return true; };
			btn('🚗 앞에 소환', () => { if (outside()) make(); }); btn('🏎 소환해서 바로 타기', () => { if (outside()) c.enterCar(make()); }, { close: true });
			btn('📋 내 차로 받기', () => { const q = giveCar(pick.spawn); if (pick.color) { (S.carMods ||= {})[q.ownIdx] = { color: pick.color }; c.applyTune(q); } toast(`${q.V.name}을(를) 받았습니다`); }, { off: !forSale(pick.spawn) });
			btn('🚘 모든 차 받기', () => { for (const t in V) if (forSale(t) && !S.cars.includes(t)) giveCar(t); toast('모든 차를 받았습니다'); });
			const own = c.ownedCars().sort((a, b) => a.ownIdx - b.ownIdx);
			sec('내 차', own.length ? '누르면 내 옆으로 와요. 지우기는 폰 > 내 차에 있어요.' : '아직 내 차가 없어요.');
			for (const q of own) btn(q.V.name, () => { if (outside()) { c.bringCar(q); toast(`${q.V.name} 도착`); } }, { sub: q.wrecked ? '부서짐 · 고쳐서 가져와요' : '불러오기' });
			if (own.length) btn('🗑 내 차 관리', () => c.phone('mycar'), { close: true });
			sec('지금 타고 있는 차', car ? car.V.name : '차에 타면 여기서 고치고 튜닝할 수 있어요.'); if (!car) return;
			btn('🔧 고치기', () => { c.fixCar(car); toast('수리 완료'); }); btn('⛽ 가득 주유', () => { car.fuel = c.tankSize(car); car.dryWarn = car.lowWarn = false; car.nos = 1; if (car.ownIdx != null) (S.carFuel ||= {})[car.ownIdx] = car.fuel; toast('연료·니트로 가득'); });
			const mine = () => { S.cars.push(car.type); car.ownIdx = S.cars.length - 1; car.owned = true; if (/^#/.test(car.color)) (S.carMods ||= {})[car.ownIdx] = { color: car.color }; };
			if (!car.V.light) btn('💗 개발자 차 세팅', () => { if (car.ownIdx == null) mine(); pinkCar(car.type, (S.carMods ||= {})[car.ownIdx] ||= {}); c.applyTune(car); toast('개발자 차 세팅 완료'); }, { off: car.ownIdx == null && !forSale(car.type), sub: car.ownIdx == null ? '제일 비싼 부품 전부 · 전부 핑크 · 내 차가 돼요' : '제일 비싼 부품 전부 · 전부 핑크' });
			if (car.ownIdx == null) { btn('📋 이 차를 내 차로', () => { mine(); c.applyTune(car); toast(`${car.V.name}은(는) 이제 내 차예요`); }, { off: !forSale(car.type), sub: '그러면 튜닝도 돼요' }); return; }
			if (car.V.light) return;
			const m = (S.carMods ||= {})[car.ownIdx] ||= {}, kit = m.kit ||= {}, hyper = V[car.type].low || (V[car.type].model || car.type) === 'hyper', kits = Object.keys(c.KIT).filter(id => !(c.KIT[id].noHyper && hyper || id === 'spoiler' && V[car.type].ownWing));
			btn('🏁 풀튠', () => { for (const q of c.TUNE) m[q.id] = q.lv.length - 1; c.applyTune(car); toast('풀튠 완료'); }); btn('순정으로', () => { unpink(car.type, m); for (const q of c.TUNE) delete m[q.id]; m.kit = {}; c.applyTune(car); toast('순정으로 되돌렸습니다'); }, { sure: true });
			sec('튜닝 단계'); for (const q of c.TUNE) slider(q.name, () => m[q.id] || 0, v => { m[q.id] = v; c.applyTune(car); }, 0, q.lv.length - 1, 1, v => `${v}/${q.lv.length - 1}`);
			sec('바디킷·도색'); for (const id of kits) select(c.KIT[id].name, c.KIT[id].opts.map((o, i) => [i, o[0]]), () => kit[id] | 0, v => { if (+v) kit[id] = +v; else delete kit[id]; c.applyTune(car); });
			for (const [col, nm] of c.PAINTS) btn(nm, () => { m.color = col; c.applyTune(car); }, { on: m.color === col });
		},
		air() {
			sec('켜고 끄기'); tog('infCraft', '비행기 전부 무한', '미사일·폭탄·플레어·부스트·내구도');
			btn('🎁 모두 받기 + 풀업', () => { c.craft.giveAll(); for (const t in MILITARY) maxAir(t); toast('비행기와 배를 전부 받았습니다'); });
			if (sup()) { sec('🛠 개발자 전용 전투기'); btn('🛸 응애 제로 전투기 타기', () => { if (me().dead) return toast('부활한 뒤에 탈 수 있어요'); onFoot(); c.craft.launch('devjet'); }, { close: true, sub: '시속 4,600km · 안 부서져요 · 유도 미사일 12발씩 무제한 · 핵폭탄' }); }
			sec('바로 타기', '비행기와 헬기는 하늘에서, 배는 바다에서 시작해요.');
			for (const t in CRAFT) btn(CRAFT[t].name, () => { if (me().dead) return toast('부활한 뒤에 탈 수 있어요'); onFoot(); (S.crafts ||= {})[t] = 1; c.craft.launch(t); }, { close: true, sub: CRAFT[t].role || { boat: '배', heli: '헬기', plane: '비행기' }[CRAFT[t].kind] });
			sec('갖고 있는 것', '누르면 받고, 다시 누르면 없어져요.');
			for (const t in CRAFT) btn(CRAFT[t].name, () => { S.crafts ||= {}; if (S.crafts[t]) { if (game.ride?.type === t) onFoot(); delete S.crafts[t]; } else S.crafts[t] = 1; }, { on: !!S.crafts?.[t] });
			sec('군용기 업그레이드'); select('기체', Object.keys(MILITARY).map(t => [t, MILITARY[t].name]), () => pick.air, v => { pick.air = v; });
			const t = pick.air, m = (S.craftMods ||= {})[t] ||= {}, bomb = MILITARY[t].weapon === 'bomb';
			btn('🚀 풀업', () => { maxAir(t); toast(`${MILITARY[t].name} 풀업`); }); btn('순정으로', () => { for (const U of upgradesFor(t)) delete m[U.id]; c.craft.retune(t); }, { sure: true });
			for (const U of upgradesFor(t)) slider(bomb && U.b || U.name, () => m[U.id] | 0, v => { m[U.id] = v; c.craft.retune(t); }, 0, U.n, 1, v => `${v}/${U.n}`);
			select('도색', AIR_PAINTS, () => m.color || '', v => { if (v) m.color = v; else delete m.color; c.craft.retune(t, true); });
		},
		own() {
			S.houses ||= []; S.garages ||= []; S.biz ||= [];
			sec('집'); btn('🏠 집·차고 전부', () => { S.houses = c.HOUSES.map(h => h.id); S.garages = c.GARAGES.map(g => g.id); showMarks(); toast('집과 차고를 전부 받았습니다'); });
			for (const h of c.HOUSES) btn(h.name, () => { flip(S.houses, h.id); showMarks(); }, { on: S.houses.includes(h.id) });
			sec('차고'); for (const g of c.GARAGES) btn(g.name, () => { flip(S.garages, g.id); showMarks(); }, { on: S.garages.includes(g.id) });
			sec('사업'); btn('🏢 사업 전부', () => { S.biz = BUSINESSES.map(b => b.id); toast('사업체를 전부 받았습니다'); });
			for (const b of BUSINESSES) btn(b.name, () => flip(S.biz, b.id), { on: S.biz.includes(b.id), sub: `1분에 ${fmt(b.hr)}` });
			btn('⬆️ 가진 사업 풀업', () => { for (const id of S.biz) c.biz.max(id); toast('가진 사업체가 모두 최고 단계가 됐어요'); }, { off: !S.biz.length }); btn('💵 수익 48분치 채우기', () => { c.biz.fill(); toast('폰 > 돈벌이 > 사업에서 받으세요'); }, { off: !S.biz.length });
			for (const [k, t] of [['rush', '🔥 손님 폭주'], ['broke', '🔧 고장'], ['rob', '🚨 강도']]) btn(t, () => { c.biz.event(k); }, { off: !S.biz.length, close: k === 'rob' });
			sec('주식'); const k = c.life.market();
			btn('📈 전부 2배로', () => { for (const s of STOCKS) k.px[s.id] = Math.min(1e6, Math.round(k.px[s.id] * 200) / 100); toast('모든 주식이 2배가 됐어요'); }); btn('📉 전부 반값', () => { for (const s of STOCKS) k.px[s.id] = Math.max(.5, Math.round(k.px[s.id] * 50) / 100); toast('모든 주식이 반값이 됐어요'); });
			for (const s of STOCKS) btn(`${s.name} 100주`, () => { k.hold[s.id] += 100; toast(`${s.name} 100주를 받았습니다`); }, { sub: `$${k.px[s.id].toFixed(2)} · ${k.hold[s.id]}주 보유` });
			const D = c.living?.farm?.dev; if (D) {
				const f = farmOf(S), T = c.living.farm; sec('농장', '응애마을 푸른 농장. 온라인이어도 내 밭만 바뀌어요.');
				btn('📍 농장으로 가기', () => teleport(T.spot.x, T.spot.z + 3, '푸른 농장'), { close: true }); btn('🟫 밭 전부 열기', () => { D.all(); toast('밭 12칸을 모두 열었어요'); });
				btn('🌱 바로 다 자라게', () => { D.ripen(); toast('심은 작물이 모두 다 자랐어요'); }); btn('💧 물 가득', () => { D.wet(); toast('밭마다 물을 채웠어요'); }); btn('⏩ 한 시간 지나게', () => { D.skip(60); toast('농장의 한 시간이 지났어요'); });
				btn('🌿 잡초 나게', () => D.weeds()); btn('🌾 비료 +20', () => { f.fert += 20; }, { sub: `지금 ${f.fert}포대` }); btn('🧺 창고에 100개씩', () => { for (const q of CROPS) f.bag[q.id] = (f.bag[q.id] || 0) + 100; toast('농장 가게에서 파세요'); });
				btn('🧹 밭 비우기', () => D.clear(), { sure: true }); for (const [k, U] of Object.entries(UPS)) slider(U.name, () => f.up[k] | 0, v => D.up(k, v), 0, U.price.length, 1, v => `${v}/${U.price.length}`);
				sec('농장에 심기', '열린 밭 모두에 심어요.'); for (const q of CROPS) btn(`${q.icon} ${q.name}`, () => { D.sow(q.id); toast(`${q.name}을(를) 심었어요`); });
			}
			sec('낚시·격투장');
			RODS.forEach((r, i) => { if (r) btn(r.name, () => { S.rod = i; }, { on: S.rod === i }); });
			btn('🪱 미끼 +50', () => { S.bait += 50; }, { sub: `지금 ${S.bait}개` });
			btn('📖 물고기 도감 완성', () => { for (const f of FISH) if (!f.junk) S.fishDex[f.id] ||= { n: 1, best: f.kg[1] }; toast('도감 완성'); });
			btn('🐟 아이스박스에 참치 가득', () => { while (S.fishBag.length < 40) S.fishBag.push({ id: 'tuna', kg: 200 }); toast('낚시점에서 파세요'); });
			btn('🥊 격투장 상대 전부 열기', () => { S.fight.best = FIGHTERS.length; toast('모든 상대와 싸울 수 있어요'); });
		},
		world() {
			sec('수배'); slider('수배 단계', () => game.wanted, v => { game.wanted = v; game.heat = v * 3; if (v) { S.noWanted = false; game.lastSeen = game.time; game.unseen = 0; } }, 0, 6);
			btn('🚓 수배·경찰 전부 제거', () => { game.wanted = game.heat = 0; for (const q of [...c.cars]) if (q.police && q !== me().car) q.remove(); toast('경찰 철수'); });
			sec('날씨', '온라인이면 모두의 날씨가 같이 바뀌어요.'); for (const k in c.WX) if (!c.WX[k].dur) btn(c.WX[k].name, () => { c.setWeather(k); c.redrawSky(); }, { on: (S.weather || 'clear') === k });
			if (c.shared.on) btn('날씨 고정', () => c.holdWeather(!c.shared.held), { on: c.shared.held, sub: '모두에게 · 최대 1시간' }); else tog('devWx', '날씨 고정', '저절로 안 바뀜');
			sec('계절', c.shared.on ? '한 시간 동안 모두의 계절이 바뀌어요. 날짜대로를 누르면 바로 진짜 날짜로 돌아가요.' : '날짜대로를 누르면 진짜 날짜를 따라가요.'); btn('🗓️ 날짜대로', () => c.seasons().pick(null), { on: !c.seasons().picked() }); for (const [k, s] of Object.entries(SEASONS)) btn(`${s.icon} ${s.name}`, () => c.seasons().pick(k), { on: c.seasons().picked() === k });
			btn('🎆 불꽃놀이', () => c.fireworks(), { sub: '내 화면에서 1분', close: true });
			sec('재난', '누르면 바로 시작해요. 멈추려면 위에서 다른 날씨를 고르세요.'); for (const [k, i] of [['typhoon', '🌀'], ['blizzard', '❄️'], ['flood', '🌊'], ['tornado', '🌪'], ['quake', '🫨']]) btn(`${i} ${c.WX[k].name}`, () => c.setWeather(k), { on: S.weather === k, close: true });
			if (c.shared.on) btn('재난 안 오게', () => c.shared.setQuiet(!c.shared.quiet), { on: c.shared.quiet, sub: '모두에게 · 최대 1시간 · 버튼으로는 시작 가능' });
			sec('시간', c.shared.on ? '온라인이면 모두의 시간이 같이 바뀌어요.' : ''); slider('시각', () => S.clock, v => { c.setClock(v); c.redrawSky(); }, 0, 1439, 1, v => `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(Math.floor(v % 60)).padStart(2, '0')}`);
			for (const [t, h] of [['🌅 아침', 7], ['☀️ 낮', 13], ['🌇 노을', 18], ['🌙 밤', 23]]) btn(t, () => { c.setClock(h * 60); c.redrawSky(); });
			btn('⏭ 하루 건너뛰기', () => { if (c.shared.on) c.shared.skipDay(420); else c.setClock(420); c.redrawSky(); toast('다음날 아침 7시'); });
			if (c.shared.on) btn('시간 멈춤', () => c.shared.setSpeed(c.shared.speed() ? 0 : 1), { on: !c.shared.speed(), sub: '모두에게 · 최대 1시간' }); else tog('devFreeze', '시간 멈춤', '', on => { S.timeSpeed = on ? 0 : 1; });
			slider('게임 속도', () => S.devSpeed || 1, v => { S.devSpeed = v; }, .1, 3, .1, v => `x${(+v).toFixed(1)}`); btn('보통 속도로', () => { S.devSpeed = 1; });
			tog('devSlowInf', '슬로우 무제한', '혼자 할 때만');
			sec('시민');
			btn('👥 15명 모으기', () => people().slice(0, 15).forEach((n, k) => n.pos.set(me().pos.x + Math.cos(k) * (4 + k * .4), c.CURB, me().pos.z + Math.sin(k) * (4 + k * .4))), { close: true });
			btn('😱 겁주기', () => c.scare(me().pos, 60), { close: true }); btn('😡 주변 시민이 덤비게', () => near(40).forEach(n => { n.flee = 0; n.hostile = 40; }), { close: true }); btn('🕊 싸움 전부 멈추기', () => { for (const n of people()) n.hostile = 0; toast('모두 진정했어요'); });
			btn('💚 쓰러진 시민 살리기', () => { for (const n of c.npcs) if (n.dead && !n.mob && !n.cop) c.placeNPC(n, me().pos); toast('시민이 다시 돌아다녀요'); });
			sec('119 출동', '사고가 나면 구급차, 소방차, 경찰이 와요.');
			select('사고가 나는 횟수', Object.keys(HOW_OFTEN).map(k => [k, HOW_OFTEN[k][0]]), () => S.accidents || 'normal', v => { S.accidents = v; });
			const near119 = f => () => { if (!f()) toast('여기서는 안 돼요 · 큰길 근처에서 다시 눌러 주세요'); };
			btn('🚗 근처에 교통사고', near119(() => c.rescue().accident('crash', [25, 110])), { close: true }); btn('🔥 근처에 차 화재', near119(() => c.rescue().accident('fire', [25, 110])), { close: true });
			btn('🩹 앞에 다친 사람', () => c.rescue().hurtHere(), { close: true }); btn('↩ 119 모두 철수', () => { c.rescue().reset(); toast('모두 돌아갔어요'); });
			sec('킥라니·자라니', '운전 중에 누르면 저 앞에서 튀어나와요.');
			select('나오는 횟수', Object.keys(AMOUNT).map(k => [k, AMOUNT[k][0]]), () => S.riders || 'normal', v => { S.riders = v; });
			for (const [k, t] of [['kick', '🛴 킥라니 소환'], ['bicycle', '🚲 자라니 소환']]) btn(t, () => { if (!c.riders().summon(k)) toast('지금은 탈 사람이 없어요. 잠시 뒤에 다시 눌러 주세요'); }, { close: true });
			sec('차와 폭발');
			btn('💥 주변 차 전부 폭파', () => { for (const q of c.cars) if (q !== me().car && !q.owned && q.pos.distanceTo(me().pos) < 60) q.health = 0; }, { close: true });
			btn('🧹 주변 교통 치우기', () => { for (const q of c.cars) if (q.ai?.mode === 'traffic' && !q.wrecked && !q.modeCar && q.pos.distanceTo(me().pos) < 90) c.spawnTraffic(q, true); toast('도로를 비웠어요'); });
			btn('🧨 내 앞에 폭발', () => { const a = me().camYaw, p = me().pos.clone(); p.x += Math.sin(a) * 18; p.z += Math.cos(a) * 18; c.blast(p, 10, 150); }, { close: true });
			sec('길거리 사건'); for (const [k, t] of [['snatch', '👜 날치기'], ['robbery', '🔫 강도'], ['crash', '🚑 교통사고'], ['help', '🙋 길 잃은 시민']]) btn(t, () => { c.endEvent(false, ''); c.startEvent(k); }, { close: true });
		},
		go() {
			sec('자주 쓰는 것');
			btn('📍 지도 목적지로', () => { const w = S.waypoint; teleport(w.x, w.z, '목적지'); c.setWaypoint(null); }, { close: true, off: !S.waypoint, sub: S.waypoint ? '' : '지도에서 먼저 찍으세요' });
			btn('🗺 지도 열기', () => c.openMap(), { close: true }); tog('devTp', '지도 눌러 순간이동');
			btn('🕊 자유 비행', () => { if (me().dead) return; onFoot(); c.startDrone(); game.drone.dev = true; game.drone.bat = Infinity; toast('자유 비행 · Shift 고속 · F로 내리기'); }, { close: true });
			sec('모든 장소'); for (const q of c.mapPlaces()) btn(q.label, () => teleport(q.x, q.z + 3, q.label), { close: true });
			sec('좌표로'); const p = me().car?.pos || me().pos; let x = Math.round(p.x), z = Math.round(p.z);
			for (const [k, get, set] of [['X', () => x, v => { x = v; }], ['Z', () => z, v => { z = v; }]]) { const i = el('input'); i.type = 'number'; i.value = get(); i.oninput = () => set(+i.value || 0); row(k, i); }
			btn('이동', () => teleport(x, z), { close: true });
		},
		job() {
			const busy = () => { if (game.heist || game.job || game.gig) { toast('하던 일을 먼저 끝내세요'); return true; } return me().dead; };
			sec('게임 모드', '휴대폰 앱이 열려요. 친구가 접속해 있으면 같이 할 수 있어요.');
			btn('🎯 현상금 사냥', () => c.phone('bounty'), { close: true });
			btn('🏁 레이스', () => { if (!busy()) { onFoot(); c.phone('race'); } }, { close: true, sub: '차가 있어야 해요' });
			{ const b = c.boss?.(); if (b) { sec('👹 보스 레이드', c.online.on ? '접속한 사람 모두에게 보여요. 한 번에 하나만 나와요.' : '한 번에 하나만 나와요.'); select('어디에', b.PLACES(), () => pick.place, v => { pick.place = v; }); select('단계', BOSS.map((d, i) => [String(i), `${i + 1}단계 ${d.kind.name} · ${d.name}`]), () => pick.stage, v => { pick.stage = v; }); btn('👹 보스 소환', () => b.summon(+pick.stage, pick.place), { close: true, off: !!b.state, sub: b.state ? '이미 나와 있어요' : '6초 뒤에 내려와요' }); btn('🚀 보스 돌려보내기', () => b.dismiss(), { off: !b.state }); if (c.online.on) btn(b.banned ? '✅ 보스 금지 풀기' : '🚫 보스 1시간 금지', () => b.forbid(!b.banned), { sub: b.banned ? `${b.mmss(b.banned)} 남음 · 끝나면 다시 저절로 나와요` : '이 서버에 저절로 나오는 보스를 막아요 · 소환은 돼요' }); } }
			sec('불법 의뢰'); for (const q of c.CRIMES) btn(q.title, () => { if (!busy()) c.startHeist(q); }, { close: true, sub: fmt(q.pay) }); btn('💀 대형 미션·습격 고르기', () => { if (!busy()) c.openShop('crime'); }, { close: true });
			sec('일자리'); for (const g of c.GIG_TYPES) btn(g.title, () => { if (!busy()) c.startGig(g.id); }, { close: true, sub: g.car ? '차에 타고 시작' : '' }); btn('배달', () => { if (!busy()) c.startJob(); }, { close: true });
			btn('🛑 하던 일 전부 취소', c.cancelJobs);
			sec('가게 바로 열기', '어디서든 열려요.');
			for (const [k, t] of [['cars', '자동차 매장'], ['guns', '총포사'], ['store', '응애24'], ['homes', '부동산·사업'], ['clothes', '의류 매장'], ['barber', '미용실·타투'], ['crime', '뒷골목 브로커'], ['air', '공군기지 격납고'], ['fishshop', '낚시점'], ['farmshop', '농장 가게'], ['arcade', '볼링·골프']]) btn(t, () => c.openShop(k), { close: true });
			btn('정비소', () => c.openShop('tune'), { close: true, off: me().car?.ownIdx == null, sub: '내 차에 타고 있을 때' });
		},
		net() {
			const o = c.online, list = o.on ? o.remotes() : [];
			sec(`접속자 ${list.length}명`, !o.on ? '지금은 오프라인이에요. 메뉴에서 온라인으로 바꾸면 보여요.' : list.length ? '' : '다른 접속자가 없어요.');
			for (const r of list) {
				const n = r.name, tag = `#${r.id.slice(0, 4)}`;
				btn(`📍 ${n}에게 가기`, () => teleport(r.pos.x + 2, r.pos.z + 2, n), { close: true, sub: `${tag} · ${Math.round(r.pos.distanceTo(me().pos))}m` });
				btn(`💸 ${n}에게 $1,000,000`, () => toast(o.pay(r.id, 1e6) ? `${n}님에게 보냈습니다` : '보내지 못했습니다'), { sub: '내 돈은 안 줄어요' });
				btn(`🚫 ${n} 밴`, () => { if (o.ban(r)) toast(`${n}님을 밴했습니다`); }, { sure: true, off: !o.canBan(r), sub: r.s?.ad ? o.canBan(r) ? `${tag} · 관리자` : '관리자는 밴할 수 없어요' : o.canBan(r) ? tag : '구버전 접속' });
			}
			if (sup() && o.on) {
				const L = new Map(c.rank().off.map(q => [q.pid, q.name])), P = o.plains(), out = new Set(P.map(q => q.pid)), twin = {};
				for (const r of list) if (o.pidOf(r)) { if (r.s?.ad) L.set(o.pidOf(r), r.name); else L.delete(o.pidOf(r)); }
				const rows = [...L].filter(([u]) => !out.has(u) && !o.isBanned(u)); for (const [, n] of rows) twin[n] = (twin[n] || 0) + 1;
				sec(`관리자 ${rows.length}명`, rows.length ? '접속하지 않은 관리자에게는 다음에 게임을 켤 때 적용돼요.' : '다른 관리자가 없어요.');
				for (const [u, name] of rows) {
					const n = twin[name] > 1 ? `${name} #${u.slice(0, 4)}` : name, sub = o.near(u) || o.where(u) ? '지금 접속 중' : '접속 안 함';
					btn(`👑 ${n} 관리자 권한 빼기`, () => { if (o.setPlain(u, name, true)) toast(`${n}님의 관리자 권한을 뺐습니다`); }, { sure: true, sub: `${sub} · 코드를 다시 넣어도 안 켜져요` });
					btn(`🚫 ${n} 밴`, () => { if (o.banId(u, name)) toast(`${n}님을 밴했습니다`); }, { sure: true, sub });
				}
				if (P.length) { sec('권한을 뺀 사람', '누르면 다시 관리자 코드를 쓸 수 있어요.'); for (const q of P) btn(`${q.name} #${q.pid.slice(0, 4)} 권한 돌려주기`, () => { if (o.setPlain(q.pid, q.name, false)) toast('이제 관리자 코드를 다시 쓸 수 있어요'); }); }
			}
			const banned = o.banned(); if (banned.length) { sec('밴 목록', '누르면 풀려요.'); for (const b of banned) btn(`${b.name} 밴 해제`, () => { if (o.unban(b.pid)) toast('밴을 해제했습니다'); }, { off: !o.on }); }
			sec('모두에게'); const i = el('input'); i.type = 'text'; i.maxLength = 100; i.placeholder = '공지할 말'; row('공지', i);
			const say = () => { const t = i.value.trim(); if (t) { o.chat('📢 ' + t); toast('공지를 보냈습니다'); } }; btn('📢 보내기', say, { off: !o.on });
			i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing && o.on) { say(); i.value = ''; } });
			btn('👥 크루·레이스 화면', c.openNet, { close: true });
		},
		sys() {
			sec('화면'); tog('devFps', 'FPS·정보 표시'); const q = $('qPause');
			select('그래픽 품질', [...q.options].map(o => [o.value, o.textContent]), () => S.quality, v => { q.value = v; q.onchange({ target: q }); });
			sec('저장'); btn('💾 저장 복사하기', () => navigator.clipboard?.writeText(JSON.stringify(c.saved())).then(() => toast('저장 데이터를 복사했습니다'), () => toast('복사하지 못했습니다')));
			const i = el('textarea'); i.placeholder = '복사해 둔 저장 데이터를 여기에 붙여넣기'; i.value = pick.save || ''; i.oninput = () => { pick.save = i.value; }; row('저장 데이터', i);
			btn('📥 불러오기', () => {
				let j = null; try { j = JSON.parse(pick.save); } catch { }
				if (!j || typeof j.cash !== 'number' || !Array.isArray(j.weapons) || !Array.isArray(j.cars)) { toast('저장 데이터가 아니에요'); return; }
				const { adminId } = S; for (const k of Object.keys(S)) if (k !== 'cash') delete S[k]; S.cash = j.cash; Object.assign(S, j, { admin: true, adminId }); save(); location.reload();
			}, { sure: true, sub: '지금 진행 상황을 덮어써요' });
			btn('📖 튜토리얼 다시', () => { onFoot(); c.startTutorial(); }, { close: true });
			sec('관리자'); btn('🚪 관리자 끄기', () => { S.admin = false; S.superDev = false; save(); close(); c.onOff(); toast('관리자 모드를 껐어요'); }, { sure: true, sub: '코드를 넣으면 다시 켜져요' });
		},
	};

	// ---------------------------------------------------------------- drawing
	function stat() { $('admStat').classList.toggle('said', !!said); $('admStat').textContent = said || `${fmt(S.cash)} · 체력 ${Math.round(S.health)} · 수배 ${game.wanted} · ${c.clock()}${c.online.on ? ` · 🌐 ${c.online.remotes().length + 1}명` : ''}`; }
	function render() {
		if (!isOpen) return;
		const q = find.value.trim().toLowerCase().replace(/\s+/g, ''), top = body.scrollTop, hit = e => e.dataset.find.toLowerCase().replace(/\s+/g, '').includes(q);
		body.replaceChildren(); stat();
		for (const b of tabs.children) b.classList.toggle('on', !q && b.dataset.t === S.admTab);
		if (!q) T[S.admTab](); else {
			for (const k in T) T[k]();
			for (const s of [...body.children]) { if (hit(s)) continue; for (const e of [...s.lastChild.children]) if (!hit(e)) e.remove(); if (!s.lastChild.children.length) s.remove(); }
			if (!body.children.length) body.append(el('p', 'admNone', '찾는 기능이 없어요.'));
		}
		body.scrollTop = top;
	}
	function open() { if (!S.admin || !game.started || !me()) return; if (!T[S.admTab]) S.admTab = 'me'; isOpen = true; armed = null; find.value = ''; root.hidden = false; c.setUi('admin'); render(); }
	function close() { if (!isOpen) return; isOpen = false; root.hidden = true; document.activeElement?.blur?.(); c.setUi(null); save(); }
	for (const [k, t] of TABS) { const b = el('button', '', t); b.dataset.t = k; b.onclick = () => { S.admTab = k; find.value = ''; armed = null; render(); body.scrollTop = 0; b.scrollIntoView({ block: 'nearest', inline: 'center' }); }; tabs.append(b); }
	find.oninput = () => { armed = null; render(); body.scrollTop = 0; };
	for (const k of ['keydown', 'keyup']) find.addEventListener(k, e => { if (e.key !== 'Escape') e.stopPropagation(); });
	$('admX').onclick = close; $('adminBadge').onclick = $('admBtn').onclick = open;
	addEventListener('keydown', e => { if (!keymap.is(e, '`') || e.repeat || !S.admin || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName) || !(isOpen || c.uiFree())) return; e.preventDefault(); if (isOpen) close(); else open(); });
	return { open, close, render };
}
