// Parked cars that are locked, how they are opened and started, and the fence who buys what was stolen.
//   1. locks: car.lock = class of its security (LOCK), 0 or undefined = open. The better the car, the better the lock:
//        1 key       wire through the window frame, then the ignition wires (one hit on the dial each)
//        2 alarm     the same with two hits; a miss or broken glass sets the alarm off
//        3 smart key a copier takes the key's signal: opens and starts without a sound. Broken glass works too, but then the alarm rings and the wires take three hits
//        4 code      only the decoder opens it. Its glass does not break, and it carries a tracker
//      Cars somebody sits in have the key in them: they are taken as before (main.js evict()). Only a tracker of class 4 rings there as well.
//   2. the dial: a needle goes round, F in the green field is a hit.
//   3. car.cold = hits still missing until the engine runs; car.track = seconds until the tracker tells the police (or 0: it does already).
//   4. the fence: SPOTS, buys stolen cars (R in the car) and stolen goods (S.loot, give(kind, n) for other files), sells copier and decoder (S.tools).
// Everything here is local to one player's game. Numbers are at the top.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import * as HB from './hitbox.js';
import * as HS from './shapes.js';
import * as AS from './assets.js';
import { kit, slab, cyl, box, ball } from './roomkit.js';
import { BAR } from './vault.js';
import { kerbType, wanted3 } from './carmix.js';

const V3 = THREE.Vector3, PI = Math.PI, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, pick = L => L[R() * L.length | 0], hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
// verb: what F does at the door; hits at the door and at the wires; field: how wide the green is (degrees), turn: seconds for one round
export const LOCK = [null,
	{ name: '열쇠식', verb: '문 따기', door: 1, wires: 1, field: 74, turn: 1.9 },
	{ name: '경보기', verb: '문 따기', door: 2, wires: 2, field: 60, turn: 1.75 },
	{ name: '스마트키', verb: '신호 복사하기', door: 2, wires: 3, field: 52, turn: 1.6, tool: 'copy' },
	{ name: '암호키', verb: '암호 풀기', door: 3, wires: 3, field: 46, turn: 1.5, tool: 'hack' },
];
export const TOOLS = { copy: { name: '스마트키 복사기', e: '📟', price: 25000, d: '스마트키를 쓰는 차를 소리 없이 열고 바로 시동을 걸어요' }, hack: { name: '암호 해독기', e: '💻', price: 250000, d: '슈퍼카의 암호를 풀고 위치 추적기까지 꺼요' } };
// what lies in cars, by class; the fence pays this for one. Other files may add kinds of their own
export const GOODS = {
	shades: { name: '선글라스', e: '🕶️', pay: 300 }, speaker: { name: '블루투스 스피커', e: '🔊', pay: 500 }, tablet: { name: '태블릿', e: '📱', pay: 900 }, camera: { name: '카메라', e: '📷', pay: 1800 }, laptop: { name: '노트북', e: '💻', pay: 2500 },
	bag: { name: '명품 가방', e: '👜', pay: 6000 }, golf: { name: '골프채 세트', e: '🏌️', pay: 8000 }, watch: { name: '손목시계', e: '⌚', pay: 12000 }, necklace: { name: '다이아 목걸이', e: '💎', pay: 45000 }, gem: { name: '보석함', e: '👑', pay: 60000 },
};
const INSIDE = [null, ['shades', 'speaker', 'tablet'], ['speaker', 'tablet', 'camera', 'laptop'], ['laptop', 'bag', 'golf', 'watch'], ['watch', 'necklace', 'gem']], FIND = .6;
const ALARM = 22, TRACK = 45, AGAIN = 14, OFF = 3.5; // seconds: the alarm rings, the tracker waits, it reports again; taking it out
const GLUT = 20 * 60e3, LESS = .75, ORDER = 2, HOURS = 3; // the same model again within 20 minutes pays less; what he is looking for pays double, another list every three hours
const STATIONS = ['장한평', '구로', '수유', '사당', '마곡나루'], SEE = 150; // where he stands in Seoul; the old town has him too

export function classOf(V) {
	if (V.light || V.police || V.ems || V.dev || V.sky || V.plate) return 0; if (V.bike || V.taxi) return 1;
	return V.price < 4500 ? 1 : V.price < 45000 ? 2 : V.price < 300000 ? 3 : 4;
}
// dollars for a car in perfect condition: a small one goes for its parts, so it is worth more to him than half its price
export const worth = V => { const p = V.price || 3200; return Math.round((p < 300000 ? 4500 + p * .5 : 100000 + p * .1) / 100) * 100; };

// c: { S, $, game, world, scene, cars, Car, camera, phone, pressed, toast, fmt, save, tone, thud, spark, player(), real(), lod(model, d), newHuman, enter(car), boarding, place(car, x, y, z, a), solids(x, z, r), grid: [add, remove],
//      stolen(): somebody may have seen it, noise(pos, r), crime(v), report(): the police know who and where, free(): not now (a job, a mode, a story), kept(car), broke(car), moving(), setWaypoint, ghosts(), openShop, item, title, quiet(): indoors or in space, sold(type, pay) }
export function createTheft(c) {
	const { S, $, game, cars, toast, fmt } = c;
	let pk = null, dial = null, kerbT = 0, spot = null, away = 0, off = null; // pk: the lock being worked on { car, kind, need, i, a, z, w, wait, miss }; off: the tracker being taken out
	const P = () => c.player(), tools = () => S.tools || {}, name = car => car.V.name;

	// ---------------------------------------------------------------- locks
	function lock(car) { const k = classOf(car.V); if (!k) return car; car.lock = k; car.lamp = 0; car.hand = true; return car; }
	const busyAt = car => pk?.car === car;
	function opened(car, wires) {
		const k = car.lock; car.lock = 0; car.cls = k; car.stolen = true; car.forSale = car.parked = car.block = car.kerb = false; car.lamp = undefined; car.cold = wires; car.tracked = true;
		c.stolen(); pk = null; c.enter(car);
	}
	function alarm(car) { if (car.ring > 0) return; car.ring = ALARM; car.beep = 0; c.noise(car.pos, 45); toast(`🚨 경보가 울려요 · ${name(car)}`); c.crime(1.2); }
	function smash(car) {
		const k = car.lock; if (k === 4) { toast('방탄 유리라서 안 깨져요 · 암호 해독기로 열어야 해요'); return; }
		c.broke(car); c.noise(car.pos, 26); if (k > 1) alarm(car); else c.crime(1.2); opened(car, LOCK[k].wires);
	}
	function begin(car, kind) {
		if (!car.lock || !cars.includes(car)) return; if (kind === 'smash') { smash(car); return; }
		const L = LOCK[car.lock]; start(car, 'door', L.door, L);
	}
	function go(car, kind) {
		const L = LOCK[car.lock]; if (kind === 'quiet' && L.tool && !tools()[L.tool]) { toast(`${L.name} 차예요 · ${TOOLS[L.tool].name}가 있어야 조용히 열려요. 장물아비가 팔아요`); return; }
		if (kind === 'smash' && car.lock === 4) { smash(car); return; }
		if (!c.boarding.enter(car, { near: () => { c.boarding.cancel(); begin(car, kind); } })) begin(car, kind);
	}
	// at a locked car, on foot
	function foot(car) {
		if (car.fence) return '장물아비의 차 · 손대지 마세요'; if (car.gone > 0) return `${name(car)} · 방금 판 차`;
		const L = LOCK[car.lock], F = c.pressed.has('f'), glass = car.lock < 4;
		if (c.boarding.walking) { if (F) c.boarding.cancel(); return '문으로 가는 중 · <kbd>F</kbd> 그만두기'; }
		if (F) go(car, 'quiet'); else if (glass && c.pressed.has('r')) { P().reload = 0; go(car, 'smash'); }
		return `<kbd>F</kbd> ${L.verb} · ${name(car)} · ${L.name}${glass ? ' · <kbd>R</kbd> 창문 깨기' : ''}`;
	}

	// ---------------------------------------------------------------- the dial
	const turnTo = () => { pk.z = pk.a + (150 + R() * 150) * PI / 180; }; // the next field is never right under the needle
	function start(car, kind, need, L) { pk = { car, kind, need, i: 0, a: -PI / 2, z: 0, w: L.field * PI / 180, v: PI * 2 / L.turn, wait: .35, shake: 0, lit: 0, hp: S.health, x: car.pos.x, y: car.pos.z }; turnTo(); }
	const gap = () => Math.abs(Math.atan2(Math.sin(pk.a - pk.z), Math.cos(pk.a - pk.z)));
	function hit() {
		if (pk.wait > 0) return; pk.wait = .16;
		if (gap() < pk.w / 2 + .05) {
			pk.i++; pk.lit = .3; c.tone(720 + pk.i * 160, .1, 'sine', .09); if (pk.kind === 'wire') c.sparks(pk.car); if (pk.i < pk.need) { pk.v *= 1.06; turnTo(); return; }
			const car = pk.car, k = car.lock || car.cls || 1;
			if (pk.kind === 'door') { c.thud(.25); opened(car, LOCK[k].tool ? 0 : LOCK[k].wires); if (LOCK[k].tool) running(car); } else { pk = null; car.cold = 0; if (k < 3) car.ring = Math.min(car.ring || 0, .01); running(car); }
		} else { pk.shake = .3; c.tone(150, .16, 'square', .07); const k = pk.car.lock || pk.car.cls; if (k > 1 && !(pk.car.ring > 0)) alarm(pk.car); turnTo(); }
	}
	function running(car) {
		c.tone(95, .5, 'sawtooth', .05); if (!car.searched) { car.searched = true; if (R() < FIND) give(pick(INSIDE[car.cls || 1]), 1, true); }
		if (!c.free()) return; const f = nearest(); if (f && !S.waypoint) { c.setWaypoint(f.x, f.z); if (!S.fenceHint) { S.fenceHint = 1; toast('🚗 시동이 걸렸어요 · 지도에 표시한 장물아비에게 가져가면 차를 사 줘요'); } }
	}
	function draw(dt) {
		if (!pk) { if (dial && !dial.hidden) dial.hidden = true; return; }
		if (!dial) { dial = document.createElement('canvas'); dial.id = 'lockDial'; dial.width = dial.height = 264; $('prompt').after(dial); } dial.hidden = false;
		const g = dial.getContext('2d'), n = 132, r = 98, ok = gap() < pk.w / 2; pk.shake = Math.max(0, pk.shake - dt); pk.lit = Math.max(0, pk.lit - dt);
		g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 264, 264); g.translate(n + (pk.shake > 0 ? Math.sin(pk.shake * 90) * 7 : 0), n); g.lineCap = 'round';
		g.fillStyle = 'rgba(16,18,22,.72)'; g.beginPath(); g.arc(0, 0, 126, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 14; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke();
		g.strokeStyle = pk.shake > 0 ? '#ff5a4d' : ok ? '#8dffb0' : '#35d07a'; g.beginPath(); g.arc(0, 0, r, pk.z - pk.w / 2, pk.z + pk.w / 2); g.stroke();
		g.strokeStyle = '#fff'; g.lineWidth = 6; g.beginPath(); g.moveTo(Math.cos(pk.a) * 62, Math.sin(pk.a) * 62); g.lineTo(Math.cos(pk.a) * 114, Math.sin(pk.a) * 114); g.stroke();
		for (let i = 0; i < pk.need; i++) { g.fillStyle = i < pk.i ? '#8dffb0' : 'rgba(255,255,255,.3)'; g.beginPath(); g.arc((i - (pk.need - 1) / 2) * 24, 38, 6, 0, 7); g.fill(); }
		g.strokeStyle = g.fillStyle = pk.lit > 0 ? '#8dffb0' : '#fff'; g.lineWidth = 6; // a padlock at the door, a spark at the wires
		if (pk.kind === 'wire') { g.beginPath(); g.moveTo(6, -40); g.lineTo(-13, -8); g.lineTo(2, -8); g.lineTo(-6, 18); g.lineTo(15, -17); g.lineTo(0, -17); g.closePath(); g.fill(); }
		else { g.beginPath(); g.arc(0, -20, 11, PI, 0); g.stroke(); g.fillRect(-18, -18, 36, 28); }
	}
	// the hands at the door: the player stands still. true while the lock has them
	function hold(dt) {
		if (!pk || pk.kind !== 'door') return false; const p = P(), car = pk.car, u = car.obj.userData, s = u.seat || [.35, .6, 0];
		if (p.dead || p.fall > 0 || p.swim || S.health < pk.hp - .5 || car.wrecked || !cars.includes(car) || Math.hypot(car.pos.x - pk.x, car.pos.z - pk.y) > .4) { pk = null; return false; }
		if (!c.moving()) pk.still = true; else if (pk.still) { pk = null; return false; } // the stick that brought him here may still be held
		pk.hp = Math.max(pk.hp, S.health); const n = Math.sin(car.a), k = Math.cos(car.a), side = car.V.bike ? 1 : Math.sign(s[0]) || 1, dx = p.pos.x - car.pos.x, dz = p.pos.z - car.pos.z, near = Math.sign(dx * k - dz * n) || side, z = s[2] - .1, x = near * (car.V.W / 2 + .02);
		const at = pk.at ||= new V3(car.pos.x + x * k + z * n, car.pos.y + .95, car.pos.z - x * n + z * k), want = Math.atan2(at.x - p.pos.x, at.z - p.pos.z);
		p.vel.set(0, 0, 0); p.onGround = true; p.aim = p.k = p.run = 0; p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 9);
		p.model.userData.head.visible = S.view !== 'first'; for (const t in p.guns) p.guns[t].visible = false; p.pose({ grab: at, duck: .3, side: near, car: true }); return true;
	}
	function working() { // the prompt while the dial is up
		if (c.pressed.has('f')) hit(); if (!pk) return ''; const left = pk.need - pk.i, w = pk.kind === 'wire';
		if (w && c.pressed.has('r')) { pk = null; return 'out'; }
		return `<kbd>F</kbd> ${w ? '전선 잇기' : LOCK[pk.car.lock].verb} · 바늘이 초록 칸에 올 때 누르세요${left > 1 ? ` · ${left}번` : ''}${w ? ' · <kbd>R</kbd> 내리기' : ''}`;
	}

	// ---------------------------------------------------------------- at the wheel. → { text, f: F is taken, out: gets out }
	const cold = car => car?.cold > 0;
	function seat(car, dt) {
		if (cold(car)) { if (!pk || pk.car !== car) start(car, 'wire', car.cold, LOCK[car.cls || 1]); const t = working(); return t === 'out' ? { out: true } : { text: t, f: true }; }
		const still = Math.abs(car.vf) < 1.5;
		if (car.track !== undefined && car.stolen) {
			if (off && off.car === car) { if (!still) off = null; else { off.t += dt; if ((off.t * 6 | 0) !== ((off.t - dt) * 6 | 0)) c.tone(500 + off.t * 90, .03, 'square', .04); if (off.t >= OFF) { off = null; car.track = undefined; c.tone(1100, .16, 'sine', .1); toast('📡 위치 추적기를 떼어 냈어요'); return null; } return { text: `추적기 떼는 중 ${Math.floor(off.t / OFF * 100)}% · 움직이지 마세요` }; } }
			if (still) { if (c.pressed.has('r')) off = { car, t: 0 }; return { text: `<kbd>R</kbd> 추적기 떼기 · ${car.track > 0 ? `${Math.ceil(car.track)}초 뒤 경찰이 위치를 알아요` : '경찰이 위치를 보고 있어요'}` }; }
			if (!still && !here(car)) return { text: car.track > 0 ? `📡 위치 추적기 · ${Math.ceil(car.track)}초 안에 멈춰서 떼세요` : '📡 경찰이 위치를 보고 있어요 · 멈춰서 추적기를 떼세요' };
		}
		if (here(car)) {
			const no = refuses(car); if (no) return { text: no }; const v = value(car);
			if (!still) return { text: `장물아비 · 차를 세우면 ${fmt(v.pay)}에 사 줘요` };
			if (c.pressed.has('r')) { sell(car, v); return { f: true }; } return { text: `<kbd>R</kbd> 차 팔기 · ${fmt(v.pay)}${v.note}` };
		}
		return null;
	}

	// ---------------------------------------------------------------- the fence's money
	const order = () => wanted3(Math.floor(Date.now() / 3.6e6 / HOURS), hash);
	function value(car) {
		const t = (S.fence ||= {})[car.type], again = t && Date.now() - t[0] < GLUT ? t[1] : 0, ask = order().includes(car.type) && !again, cond = clamp((car.health - (car.damage || 0) * .1) / 100, .35, 1);
		return { pay: Math.max(500, Math.round(worth(car.V) * cond * (ask ? ORDER : 1) * Math.pow(LESS, Math.min(4, again)) / 100) * 100), note: ask ? ' · 찾던 차예요, 두 배' : again ? ' · 방금 같은 차를 팔아서 덜 줘요' : cond < .9 ? ' · 찌그러져서 깎았어요' : '' };
	}
	const refuses = car => car.owned || car.ownIdx != null || car.shared ? '장물아비 · 내 차는 안 사요' : car.police || car.V.ems ? '장물아비 · 그런 차는 겁나서 못 사요' : car.V.light ? '장물아비 · 그건 고물상에 가 보세요' : car.fenced ? '장물아비 · 방금 나한테 판 차잖아요' : !car.stolen || car.oneOff || car.story || c.kept(car) ? '장물아비 · 이 차는 안 사요' : game.wanted ? '장물아비 · 경찰부터 따돌리고 오세요' : car.track !== undefined ? '장물아비 · 추적기부터 떼세요' : '';
	const here = car => !!spot && c.free() && Math.hypot(car.pos.x - spot.x, car.pos.z - spot.z) < 15;
	function sell(car, v) {
		const t = (S.fence ||= {})[car.type]; S.fence[car.type] = [Date.now(), t && Date.now() - t[0] < GLUT ? t[1] + 1 : 1]; for (const k in S.fence) if (Date.now() - S.fence[k][0] > GLUT) delete S.fence[k];
		c.exit(); if (game.lastCar === car) game.lastCar = null; S.cash += v.pay; S.carsSold = (S.carsSold || 0) + 1; toast(`💰 ${name(car)} 판매 · +${fmt(v.pay)}`); c.tone(880, .15, 'sine', .12); c.tone(1320, .25, 'sine', .1);
		if (S.waypoint && Math.hypot(S.waypoint.x - spot.x, S.waypoint.z - spot.z) < 40) c.setWaypoint(null); car.stolen = false; car.fenced = true; car.gone = 2.5; c.save(); // his helper drives it off
	}
	function give(k, n = 1, say = false) { if (!GOODS[k]) return; (S.loot ||= {})[k] = (S.loot[k] || 0) + n; if (say) toast(`${GOODS[k].e} 차 안에서 ${GOODS[k].name}을(를) 찾았어요 · 장물아비가 사요`.replace(/(.)을\(를\)/, (_, q) => q + ((q.charCodeAt(0) - 0xac00) % 28 ? '을' : '를'))); }
	const lootSum = () => Object.entries(S.loot || {}).reduce((a, [k, n]) => a + (GOODS[k]?.pay || 0) * n, 0);
	function lose() { pk = off = null; if (lootSum()) { toast('훔친 물건을 모두 잃었어요'); S.loot = {}; } }
	function shop(list) {
		const again = () => c.openShop('fence'), L = S.loot || {}, V = c.vehicles, head = t => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; list.append(h); };
		c.title('💰 장물아비', game.wanted ? '경찰을 달고 오면 거래 안 해요. 따돌리고 다시 오세요.' : '어디서 났는지는 안 물어봐요. 훔친 차는 앞에 세우고 운전석에서 팔면 돼요.');
		const ok = !game.wanted; head(`지금 찾는 차 · 두 배로 사요`); for (const t of order()) c.item(list, V[t].color, V[t].name, `${LOCK[classOf(V[t])].name} · 상태가 좋을 때`, worth(V[t]) * ORDER, false, () => { });
		head('훔친 물건 팔기'); let any = false;
		for (const k in L) if (L[k] > 0 && GOODS[k]) { any = true; const q = GOODS[k], sum = q.pay * L[k]; c.item(list, '#c9a24a', `${q.e} ${q.name} ${L[k]}개`, `한 개에 ${fmt(q.pay)}`, '+' + fmt(sum), ok, () => { S.cash += sum; delete L[k]; toast(`${q.e} ${q.name} 판매 · +${fmt(sum)}`); c.tone(880, .15, 'sine', .1); c.save(); again(); }); }
		if (S.gold > 0) { any = true; const sum = S.gold * BAR; c.item(list, '#f0c040', `🟨 금괴 ${S.gold}개`, `한 개에 ${fmt(BAR)}`, '+' + fmt(sum), ok, () => { S.cash += sum; S.gold = 0; toast(`🟨 금괴 판매 · +${fmt(sum)}`); c.tone(880, .15, 'sine', .1); c.save(); again(); }); }
		if (!any) c.item(list, '#5a6a72', '아직 팔 물건이 없어요', '훔친 차 안에서 가끔 값나가는 물건이 나와요', '', false, () => { });
		head('도구 사기'); for (const k in TOOLS) { const T = TOOLS[k], own = tools()[k]; c.item(list, '#7fd8c0', `${T.e} ${T.name}`, T.d, own ? '가지고 있어요' : T.price, ok && !own && S.cash >= T.price, () => { if (S.cash < T.price || tools()[k]) return; S.cash -= T.price; (S.tools ||= {})[k] = 1; toast(`${T.e} ${T.name} 구매`); c.tone(660, .1, 'sine', .1); c.save(); again(); }); }
	}

	// ---------------------------------------------------------------- where he stands
	let places = null; // [{ x, z }] rough: from the map alone. The exact place is looked for once the houses round it are there
	function spots() {
		if (places) return places; const q = c.world.pois.crime, out = [];
		if (q) { const b = [...(c.world.bays || [])].sort((a, b) => Math.hypot(a.x - q.x, a.z - q.z) - Math.hypot(b.x - q.x, b.z - q.z))[0]; if (b) out.push({ x: b.x, z: b.z, bay: b }); }
		if (SE.S.ready) for (const n of STATIONS) { const s = SE.PLACES.stations.find(s => s.name === n); if (s) out.push({ x: s.x, z: s.z, name: n }); }
		return out.length ? places = out : out;
	}
	const nearest = (at = P().pos) => spots().reduce((a, b) => !a || Math.hypot(b.x - at.x, b.z - at.z) < Math.hypot(a.x - at.x, a.z - at.z) ? b : a, null);
	// is a box w wide and l long, turned by a, free there? Houses, poles, cars, streets
	const quad = (x, z, a, w, l) => { const s = Math.sin(a), k = Math.cos(a), q = []; for (const [u, v] of [[-w / 2, -l / 2], [w / 2, -l / 2], [w / 2, l / 2], [-w / 2, l / 2]]) q.push(x + u * k + v * s, z - u * s + v * k); return q; };
	function free(x, z, a, w, l, y, street = false) {
		const Q = quad(x, z, a, w, l), r = Math.hypot(w, l) / 2;
		for (const s of c.solids(x, z, r)) { if (s.off || !(s.h > .25) || s.y0 > y + 3) continue; const parts = HS.partsOf(s, true); if (parts) { if (parts.some(k => k.y1 > y + .25 && k.y0 < y + 2.5 && HB.overlap(Q, k.p))) return false; } else if (HB.overlap(Q, [s.x0, s.z0, s.x1, s.z0, s.x1, s.z1, s.x0, s.z1])) return false; }
		for (const k of cars) if (Math.hypot(k.pos.x - x, k.pos.z - z) < r + k.V.L / 2 && HB.overlap(Q, HS.carPoly(k))) return false; for (const k of c.ghosts()) if (Math.hypot(k.pos.x - x, k.pos.z - z) < r + 3) return false;
		if (SE.inSeoul(x, z)) {
			if (SE.coverAt(x, z) === SE.COVER.river || SE.coverAt(x, z) === SE.COVER.pond || SE.hallAt(x, z, 6)) return false; let bad = false;
			for (let i = 0; i < 8; i += 2) { if (Math.abs(SE.terrain(Q[i], Q[i + 1]) - SE.terrain(x, z)) > .28) return false; if (!street) SE.stretches(Q[i], Q[i + 1], (v, d) => { const e = SE.P.e[v]; if (SE.E.c[e] < 8 && !(SE.E.f[e] & SE.F.TUNNEL) && d < SE.E.hw[e]) bad = true; }); } if (bad) return false;
		}
		return true;
	}
	// beside a street of Seoul: behind the pavement if there is room, else on a wide pavement. need: metres along and across. → { x, y, z, a: along the street, out: away from it }
	function beside(x, z, r0, r1, w, l, tries, rnd = R, wide = 3.4) {
		if (!SE.chunkAt(x, z)) return null; const L = [...SE.edgesNear(x, z, r1)].filter(e => SE.E.c[e] > 2 && SE.E.c[e] < 8 && !(SE.E.f[e] & (SE.F.TUNNEL | SE.F.RAISED | SE.F.BRIDGE)) && SE.E.len[e] > l + 24); if (!L.length) return null;
		for (let i = 0; i < tries; i++) {
			const e = L[rnd() * L.length | 0], W = SE.rightWay(e), s = 11 + rnd() * (SE.E.len[e] - 22), q = SE.along(W, s), k = SE.E.f[e] & SE.F.DUAL || rnd() < .5 ? 1 : -1, qx = q.x, qz = q.z, dx = q.dx, dz = q.dz, qy = q.y, walk = SE.E.walk[e], a = Math.atan2(dx * k, dz * k);
			for (const o of [walk > 1 ? walk + w / 2 + .3 : w / 2 + .15, walk >= wide ? w / 2 + .15 : 0]) { if (!o) continue; const h = (SE.E.hw[e] + o) * k, X = qx - dz * h, Z = qz + dx * h, d = Math.hypot(X - x, Z - z); if (d < r0 || d > r1) continue; const Y = SE.groundAt(X, Z, qy); if (free(X, Z, a, w + .2, l + .5, Y)) return { x: X, y: Y, z: Z, a, ox: -dz * k, oz: dx * k }; }
		}
		return null;
	}
	function settle(q) { // the exact place, the same every time
		if (q.at) return q.at;
		if (q.bay) { const b = q.bay, s = Math.sin(b.ry), k = Math.cos(b.ry), y = c.CURB; for (const f of [1, -1]) { const n = Math.min(b.n / 2 - 1.5, 9) * 2.8 / 2 * 1.4 * f, X = b.x + n * k, Z = b.z - n * s; if (free(X, Z, b.ry + PI / 2, 4.4, 8, y)) return q.at = { x: X, y, z: Z, a: b.ry + PI / 2, ox: s, oz: k }; } return q.at = { x: b.x, y, z: b.z, a: b.ry + PI / 2, ox: s, oz: k }; }
		let i = 7; return q.at = beside(q.x, q.z, 20, 170, 3.9, 7.6, 260, () => hash(++i * 1.37), 5.2) || null;
	}
	const SIGNS = '삽니다|차 · 시계 · 가방|묻지 않아요';
	function build(q) {
		const at = settle(q); if (!at) { q.no = (q.no || 0) + 1; return; }
		// local: x to the street, z along it; the van stands at the back with its side to the street
		const g = new THREE.Group(), k = kit(), van = new c.Car('van', '#b9b5a8', 0, 0, 0, {}), px = (u, v) => [at.x - at.ox * u + Math.sin(at.a) * v, at.z - at.oz * u + Math.cos(at.a) * v];
		const [vx, vz] = px(-.9, -.6); c.place(van, vx, at.y, vz, at.a); Object.assign(van, { modeCar: true, fence: true, lamp: 0, hand: true });
		// a folding table with what he has to sell, crates, tyres, an awning from the van's roof with a string of bulbs
		k.add('dye:#3c4a44', slab(.62, .03, 1.9), 1.25, .78, .1).add('metal', slab(.58, .02, 1.86), 1.25, .75, .1); for (const u of [1, 1.5]) for (const v of [-.75, .95]) k.add('metal', cyl(.018, .018, .75, 8), u, .375, v);
		const T = .8; k.add('gloss:#2a2d33', slab(.24, .015, .34), 1.2, T + .01, -.62).add('screen', slab(.012, .22, .32), 1.08, T + .12, -.62, 0, 0, .25); // laptop
		k.add('gloss:#16181c', box(.09, .1, .15, .015), 1.3, T + .05, -.2).add('black', cyl(.035, .04, .07, 16), 1.38, T + .05, -.2, 0, 0, PI / 2).add('gloss:#16181c', box(.08, .08, .13, .015), 1.18, T + .04, -.02); // cameras
		for (let i = 0; i < 4; i++) k.add('gloss:#7a1f2b', box(.1, .05, .1, .012), 1.1 + (i % 2) * .16, T + .025, .2 + (i >> 1) * .15).add(i % 2 ? 'gold' : 'chrome', new THREE.TorusGeometry(.028, .008, 8, 18), 1.1 + (i % 2) * .16, T + .055, .2 + (i >> 1) * .15, PI / 2); // watches on cushions
		k.add('leather', box(.14, .2, .28, .04), 1.2, T + .1, .72).add('gold', new THREE.TorusGeometry(.07, .008, 8, 20, PI), 1.2, T + .2, .72, 0, PI / 2); // a handbag
		for (const [u, v, y, s] of [[1.15, -1.75, 0, .55], [1.2, -1.72, .55, .42], [.5, -2.35, 0, .6]]) { k.add('wood', box(s, s, s, .02), u, y + s / 2, v, 0, v * .3); for (const e of [-1, 1]) k.add('dark', slab(s + .02, .05, s + .02), u, y + s / 2 + e * s * .36, v, 0, v * .3); }
		for (let i = 0; i < 4; i++) k.add('rubber', new THREE.TorusGeometry(.24, .1, 12, 26), 1.15 + (i % 2) * .03, .1 + i * .2, 1.85, PI / 2).add('metal', cyl(.15, .15, .06, 18), 1.15 + (i % 2) * .03, .1 + i * .2, 1.85);
		for (const v of [-1.55, 1.6]) k.add('metal', cyl(.025, .025, 2.35, 10), 1.75, 1.175, v); { const a = slab(1.75, .02, 3.3); k.add('dye:#7d3b32', a, .92, 2.46, .02, 0, 0, -.12); }
		for (let i = 0; i < 7; i++) { const v = -1.45 + i * .49; k.add('lamp', ball(.045, 12, 8), 1.74, 2.2 - Math.sin(i / 6 * PI) * .16, v).add('black', cyl(.016, .02, .06, 8), 1.74, 2.27 - Math.sin(i / 6 * PI) * .16, v); }
		const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; { const x = cv.getContext('2d'); x.fillStyle = '#c8a877'; x.fillRect(0, 0, 256, 192); x.strokeStyle = '#a98a5c'; x.lineWidth = 3; for (let i = 0; i < 9; i++) { x.beginPath(); x.moveTo(0, 12 + i * 22); x.lineTo(256, 9 + i * 22); x.stroke(); } x.fillStyle = '#23201c'; x.textAlign = 'center'; SIGNS.split('|').forEach((t, i) => { x.font = `800 ${i ? 27 : 62}px "Apple SD Gothic Neo","Noto Sans KR",sans-serif`; x.fillText(t, 128, [78, 126, 166][i]); }); }
		const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; const sign = new THREE.Mesh(new THREE.PlaneGeometry(.78, .56), new THREE.MeshStandardMaterial({ map: tex, roughness: .9 })); sign.position.set(1.59, .44, .1); sign.rotation.y = PI / 2; sign.receiveShadow = true;
		g.add(k.build(), sign); g.position.set(at.x, at.y, at.z); g.rotation.y = Math.atan2(at.oz, -at.ox); c.scene.add(g);
		const n = c.newHuman({ skin: '#d9a47e', hair: '#1c1714', shirt: '#2a2c31', jacket: '#4a4136', pants: '#23262b', shoes: '#141416', hat: 'cap', hatColor: '#3a2f28' }); Object.assign(n, { onStage: true, k: 0 }); const m = px(.55, .1); n.pos.set(m[0], at.y, m[1]); n.yaw = n.home = Math.atan2(-at.ox, -at.oz);
		const sol = [[1.25, -.5], [1.25, .1], [1.25, .7], [1.15, -1.75], [1.15, 1.85], [.5, -2.35]].map(([u, v]) => { const [x, z] = px(u, v); return { x0: x - .3, x1: x + .3, z0: z - .3, z1: z + .3, h: .9 + at.y - c.CURB, kind: 'prop' }; }); c.grid[0](sol);
		const [lx, lz] = px(2.8, -.4), lamp = new V3(lx, at.y + 5.4, lz); c.world.lamps.push(lamp); // the bulbs shine like a street lamp
		const f = px(1.9, .1); spot = { q, lamp, x: f[0], y: at.y, z: f[1], g, n, van, sol, tex };
	}
	function clearSpot() {
		if (!spot) return; const o = spot, i = c.world.lamps.indexOf(o.lamp); spot = null; if (i >= 0) c.world.lamps.splice(i, 1); o.g.traverse(m => { m.geometry?.dispose(); }); o.tex.dispose(); c.scene.remove(o.g); c.grid[1](o.sol); AS.wantAvatar(o.n.model, false); c.scene.remove(o.n.model); if (cars.includes(o.van) && o.van !== P().car) o.van.remove();
	}
	function man(dt) {
		const n = spot.n, p = P(), e = p.car ? p.car.pos : p.pos, d = Math.hypot(e.x - n.pos.x, e.z - n.pos.z), eye = n.pos.distanceTo(c.camera.position), to = d < 12 ? Math.atan2(e.x - n.pos.x, e.z - n.pos.z) : n.home, w = to - n.yaw;
		n.yaw += Math.atan2(Math.sin(w), Math.cos(w)) * Math.min(1, dt * 3); n.model.visible = eye < 90; if (!n.model.visible) return; if (c.real()) { AS.wantAvatar(n.model, true, 23); const r = n.model.userData.rig; if (r && n.worn !== r) { n.worn = r; AS.wear(n.model, { top: '#4a4136', bottom: '#23262b', shoes: '#141416' }); } } n.pose({}); c.lod(n.model, eye);
	}

	// ---------------------------------------------------------------- cars at the side of the street
	const MAX = c.phone ? 2 : 4;
	function park() {
		const p = P().pos, mine = cars.filter(k => k.kerb && k.lock);
		for (const k of mine) if (k.pos.distanceTo(p) > 210 && k.pos.distanceTo(c.camera.position) > 170) k.remove();
		if (mine.length >= MAX || c.quiet()) return; const V = c.vehicles, type = kerbType(R, c.phone, t => V[t]); if (!type) return; const v = V[type]; let at = null;
		if (SE.inSeoul(p.x, p.z)) at = beside(p.x, p.z, 45, 150, v.W, v.L, 5);
		else { const B = (c.world.bays || []).filter(b => { const d = Math.hypot(b.x - p.x, b.z - p.z); return d > 30 && d < 190; }); if (B.length) { const b = pick(B), n = ((R() * b.n | 0) + .5) * 2.8 - b.n * 1.4, x = b.x + n * Math.cos(b.ry), z = b.z - n * Math.sin(b.ry), a = b.ry + (R() < .5 ? PI : 0); if (!(spots()[0]?.at && Math.hypot(spots()[0].at.x - x, spots()[0].at.z - z) < 9) && free(x, z, a, v.W + .1, v.L + .1, c.CURB)) at = { x, y: c.CURB, z, a }; } }
		if (!at || seen(at) || mine.some(k => Math.hypot(k.pos.x - at.x, k.pos.z - at.z) < 25)) return;
		const car = new c.Car(type, pick(c.palette), at.x, at.z, at.a, {}); c.place(car, at.x, at.y, at.z, at.a); car.kerb = true; lock(car);
	}
	const _f = new THREE.Frustum(), _m = new THREE.Matrix4(), _b = new THREE.Sphere(new V3(), 3);
	const seen = q => { const d = Math.hypot(q.x - c.camera.position.x, q.z - c.camera.position.z); if (d > 105) return false; _f.setFromProjectionMatrix(_m.multiplyMatrices(c.camera.projectionMatrix, c.camera.matrixWorldInverse)); _b.center.set(q.x, q.y + .7, q.z); return _f.intersectsSphere(_b); }; // nothing appears before one's eyes

	// ---------------------------------------------------------------- every frame
	function update(dt) {
		const p = P(), mine = p.car;
		if (pk) { const car = pk.car; if (pk.kind === 'wire' && mine !== car || p.dead || !cars.includes(car)) pk = null; else { pk.wait = Math.max(0, pk.wait - dt); pk.a += pk.v * dt; } } draw(dt); if (off && mine !== off.car) off = null;
		for (const k of cars) {
			if (k.ring > 0) {
				k.ring -= dt; const on = k.ring > 0 && Math.floor(k.ring * 2.6) % 2 === 0; if (k.ring > 0 && (k.beep -= dt) <= 0) { k.beep = .38; const v = .11 * clamp(1 - k.pos.distanceTo(c.camera.position) / 75, 0, 1); if (v > .004) c.tone((k.ring * 2.6 | 0) % 2 ? 1180 : 860, .26, 'square', v); } k.lamp = on ? 2 : 0; if (k.ring <= 0) k.lamp = k.lock ? 0 : undefined;
			}
			if (k.gone > 0 && (k.gone -= dt) <= 0) { k.gone = 0; if (k !== mine && !k.wrecked) c.driveOff(k); }
		}
		if (mine?.stolen && mine.track === undefined && !mine.tracked && !mine.cold && classOf(mine.V) === 4 && c.free()) { mine.tracked = true; if (tools().hack) toast('💻 암호 해독기로 위치 추적기를 껐어요'); else { mine.track = TRACK; toast('📡 이 차에는 위치 추적기가 있어요 · 45초 안에 멈춰서 떼세요'); } }
		if (mine?.track !== undefined) { if (mine.stolen && c.free() && !mine.cold) { if (mine.track > 0) { mine.track -= dt; if (mine.track <= 0) { mine.track = 0; away = 0; toast('📡 추적기가 경찰에 위치를 알렸어요'); } } else if ((away -= dt) <= 0) { away = AGAIN; c.report(); } } }
		if ((kerbT -= dt) > 0) { if (spot) man(dt); return; } kerbT = .7;
		const q = c.quiet() ? null : nearest(), at = q && (q.at || q), d = q ? Math.hypot(at.x - p.pos.x, at.z - p.pos.z) : 1e9; if (spot && (spot.q !== q || d > SEE + 60)) clearSpot(); if (!spot && q && d < SEE && !((q.no || 0) > 6)) build(q);
		if (spot) man(dt); if (!mine || Math.abs(mine.vf) < 60) park();
	}
	// back in the traffic: nobody's stolen car any more
	function fresh(car) { car.lock = car.cls = car.cold = car.ring = 0; car.kerb = car.fenced = car.searched = car.tracked = false; car.track = car.lamp = undefined; }
	return {
		lock, fresh, mine: car => !!(car.lock || car.fence || car.gone > 0), foot, hold, seat, working, update, shop, give, lose, cold, classOf, get busy() { return !!pk && pk.kind === 'door'; }, get pick() { return pk; }, get spot() { return spot; }, nearest, spots, settle, value, alarm, order,
		prompt() { // on foot at his table
			if (!spot || P().car) return ''; const p = P().pos; if (Math.hypot(p.x - spot.x, p.z - spot.z) > 2.2) return ''; if (c.pressed.has('f')) c.openShop('fence'); return '<kbd>F</kbd> 장물아비 · 훔친 물건 팔기';
		},
		icons: () => spots().map(q => ({ x: (q.at || q).x, z: (q.at || q).z, col: '#c9a24a', label: '💰 장물아비', r: 6 })),
		mini() { const car = P().car; if (!(car?.stolen && !car.police || lootSum())) return null; const q = nearest(); return q && (q.at || q); },
		hud() { const n = lootSum(); return n && !game.inside ? `<b>훔친 물건</b>장물아비에게 가져가면 ${fmt(n)}에 팔려요. 쓰러지거나 체포되면 모두 잃어요.` : ''; },
	};
}
