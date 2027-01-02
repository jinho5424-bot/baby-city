// Things to do in the new districts, in one place for main.js: the sightseeing flight and jump (airtour.js), sneaking into the army
// base (raid.js), races (rally.js), the games at the amusement park (fair.js), and the phone page that lists them all.
import { world, groundY } from './world.js';
import { createJump } from './airtour.js';
import { createRaid, FILES, QUIET, LOUD } from './raid.js';
import { createRally } from './rally.js';
import { createFair } from './fair.js';
import { createXmas, START as XMAS } from './xmas.js';
import { createBoss } from './boss.js';
import { createCannon, SHOT } from './cannon.js';
import { createAmerica } from './america.js';
import { createHoods } from './hoods.js';
import { createTogether } from './together.js';
import { createKayak, PLACES as KAYAK } from './kayak.js';
import { createFpv, COURSES as DRONES } from './fpv.js';
import { createMotocross } from './motocross.js';
import { did } from './daily.js';

export function createTrips(c) {
	c.riverside = () => { const q = kayak.spot(KAYAK[0]); return q && { ...q, tx: q.nz, tz: -q.nx }; }; // the bank of 뚝섬, towards its bridge (fpv.js)
	const { S, game } = c; c.world = world; c.groundY = groundY;
	const jump = createJump(c), raid = createRaid(c), rally = createRally(c), fair = createFair(c), xmas = createXmas(c), boss = createBoss(c), T = world.airTour; c.boss = () => boss; const cannon = createCannon(c), usa = createAmerica(c), hoods = createHoods(c), kayak = createKayak(c), fpv = createFpv(c), moto = createMotocross(c), crew = createTogether(Object.assign(Object.create(c), { did, busy: () => hoods.on || raid.on || rally.on || usa.on || jump.on || boss.on || fair.on }));
	T.exit = s => { if (!s.on) return false; if (jump.high(s)) { jump.leave(s); return true; } if (s.st.P.now.fly < 0) return false; c.toast('지금은 내릴 수 없어요'); return true; };
	T.hint = s => s.st.P.now.fly < 0 ? `${T.name} · ${Math.ceil(-s.st.P.now.fly)}초 뒤 출발 · <kbd>F</kbd> 내리기` : jump.high(s) ? '<kbd>F</kbd> 스카이다이빙 · <kbd>V</kbd> 창가 자리 / 밖에서 보기' : `${T.name} · <kbd>V</kbd> 창가 자리 / 밖에서 보기`;
	const starts = rally.starts(), G = raid.start();
	for (const s of starts) world.landmarks.push({ name: s.name, x: s.x, z: s.z }); world.landmarks.push({ name: '군부대 잠입', x: G.x, z: G.z });
	for (const s of [...starts, { ...G, red: true }, ...['bump', 'range', 'hoop', 'tower'].map(k => world.fair[k]), T]) c.marker(s.x, groundY(s.x, s.z), s.z, s.red ? 0xff4a3a : 0x4adfff);
	if (xmas.on) { const [x, z] = [XMAS.x, XMAS.z]; world.landmarks.push({ name: '🎄 크리스마스 레이스', x, z }); c.marker(x, groundY(x, z), z, 0xff3a3a); }
	for (const b of boss.BEACONS) { world.landmarks.push({ name: b.site ? `👹 보스 레이드 · ${b.name}` : '👹 보스 레이드', x: b.x, z: b.z }); c.marker(b.x, groundY(b.x, b.z), b.z, 0xff5a1a); }
	for (const k of KAYAK) world.landmarks.push({ name: k.name, x: k.x, z: k.z }); for (const C of DRONES) world.landmarks.push({ name: C.name, x: C.pad[0], z: C.pad[1] }); world.landmarks.push({ name: '산악 오토바이 경주', x: moto.spot.x, z: moto.spot.z }); c.marker(moto.spot.x, groundY(moto.spot.x, moto.spot.z), moto.spot.z, 0x4adfff);
	const LIST = () => [
		...crew.todo(), ...hoods.todo(), ...kayak.todo(), ...fpv.todo(), ...moto.todo(),
		...(c.farm?.() ? [['🌱 푸른 농장', `응애마을 · ${c.farm().line()}`, c.farm().spot]] : []),
		[`🛰 우주 캐논 「${SHOT.name}」`, `응애 우주사령부 · 한 발 ${c.fmt(SHOT.price)}`, cannon.START],
		...usa.LIST(),
		...boss.BEACONS.map(b => ['👹 보스 레이드 · ' + b.name, '단계마다 다른 보스 · 상금과 한정판 슈트', b]),
		...(xmas.on ? [['🎄 산타의 선물 레이스', xmas.state(), XMAS]] : []),
		['✈️ 여객기 시내 관광', `표 ${c.fmt(500)} · 하늘에서 뛰어내려 표적에 내리면 최대 ${c.fmt(30000)}${S.dropBest == null ? '' : ` · 최고 ${S.dropBest}m`}`, T],
		['🪖 군부대 잠입', `매우 어려움 · 기밀 서류 ${FILES}개 · 안 들키면 ${c.fmt(QUIET)}${S.raids ? ` · 성공 ${S.raids}번` : ''}`, G],
		...starts.map(s => ['🏁 ' + s.name, `상대 3명 · 1등 ${c.fmt(40000)}${rally.record(s.id) ? ` · 최고 ${rally.record(s.id)}` : ''}`, s]),
		['🎡 미니게임 마당', `응애랜드 · 범퍼카, 사격장, 농구, 망치${S.fair ? ` · 최고 ${['bump', 'range', 'hoop', 'tower'].map(k => S.fair[k] || 0).join(' / ')}점` : ''}`, world.fair.range],
		...world.rides.filter(r => r !== T).map(r => ['🎢 ' + r.name, `표 ${c.fmt(r.price)}`, r]),
	];
	return {
		jump, raid, rally, fair, xmas, boss, cannon, usa, hoods, kayak, fpv, moto, crew,
		update(dt) {
			const s = game.seat, up = s?.on && s.r === T; jump.aboard(!!up); T.cabin(up ? s.st : null, !!up && S.view === 'first'); if (up && S.view === 'first' && T.saw !== 'first') { const p = c.player(); p.camYaw = p.yaw + 1.02; p.camPitch = -.12; } T.saw = up ? S.view : ''; if (up) c.player().model.visible = S.view !== 'first'; else if (T.was) c.player().model.visible = true; T.was = up;
			let x = ''; try { x = xmas.update(dt); } catch (e) { console.error('xmas:', e); xmas.stop(); } const h = hoods.update(dt), ky = kayak.update(dt), fp = fpv.update(dt), mo = moto.update(dt); return x || crew.line() || h || ky || fp || mo || usa.update(dt) || rally.update(dt) || raid.update(dt) || jump.update(dt) || fair.update() || boss.text();
		},
		hold: dt => hoods.hold() || usa.hold(dt) || !usa.state.G && fair.hold(dt),
		prompt: () => usa.state.G ? usa.prompt() : fair.prompt() || cannon.prompt() || boss.prompt() || xmas.prompt() || rally.prompt() || raid.prompt() || usa.prompt() || hoods.prompt() || kayak.prompt() || fpv.prompt() || moto.prompt() || crew.prompt(),
		icons: () => [...crew.icons(), ...hoods.icons(), ...kayak.icons(), ...fpv.icons(), ...moto.icons(), ...usa.icons(), ...cannon.icons(), ...boss.icons(), ...xmas.icons(), ...rally.icons(), ...raid.icons(), ...jump.icons()],
		app(id) { if (id === 'xmas') { xmas.app(); return true; } if (id === 'boss') { boss.app(); return true; } if (id !== 'todo') return false; const sc = c.phonePage('할 거리', `누르면 가는 길을 지도에 표시해요. ${hoods.line()}`); for (const [t, d, q, f] of LIST()) c.phoneBtn(sc, t, d, null, true, () => { if (f) { f(); return; } c.setWaypoint(null); c.setWaypoint(q.x, q.z); c.closePhone(); c.toast(`🧭 ${t} 길을 표시했어요`); }); return true; },
		// what the broker has besides the bank (crimeShop in main.js)
		contracts: () => [...usa.contracts(), { title: '🪖 군부대 잠입', desc: `기밀 서류 ${FILES}개를 훔쳐 나오세요. 들키면 수배 5성에 보수는 ${c.fmt(LOUD)}. 철조망 앞에서 시작해요.`, pay: QUIET, go: () => { c.setWaypoint(null); c.setWaypoint(G.x, G.z); c.toast('🧭 군부대 철조망까지 길을 표시했어요'); } }],
		get hot() { return usa.hot || raid.hot || crew.hot; }, // the police go all out
		get busy() { return xmas.racing || xmas.fighting || raid.on || rally.on || fair.on || jump.on || boss.on || cannon.on || usa.on || hoods.on || kayak.on || fpv.on || moto.on || crew.on; },
		stop() { xmas.stop(); raid.stop(); rally.stop(); fair.stop(); jump.stop(); usa.stop(); hoods.stop(); kayak.stop(); fpv.stop(); moto.stop(); crew.stop(); },
	};
}
