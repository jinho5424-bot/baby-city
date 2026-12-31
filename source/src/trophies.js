// Achievements and forty golden baby bottles hidden round the city. Both give money, and special cars and clothes at certain counts.
// Everything is kept in S.trophy: b = bottles found (their numbers), a = achievements reached, r = rewards given, foot / drive = metres.
// Most achievements read what the game has always saved, so an old save gets the ones it has already earned.
import * as THREE from 'three';
import { FINDS } from './dive.js';

// [area, x, z]. Every one can be walked to from the start (checked with a flood fill over the walls of the city)
export const BOTTLES = [
	['중앙 시장', 106.5, 44.5], ['주택가', 100.5, 140.5], ['하버 사격장', 203.5, 130.5], ['항구 창고', 274.5, 206.5], ['솔바람 숲', 341.5, 46.5], ['해오름 광장', 330.5, 95.5], ['바다 시장', 319.5, 147.5], ['물류 부두', 329.5, 201.5],
	['별빛 상가', 386.5, 43.5], ['달빛 경기장', 382.5, 112.5], ['소나무 야영장', 388.5, 150.5], ['푸른 농장', 435.5, 35.5], ['꽃길 공원', 444.5, 96.5], ['등대 해변', 441.5, 200.5], ['하버 경기장', 560.5, 165.5], ['응애 고등학교', 557.5, 286.5],
	['동쪽 부두', 662.5, 208.5], ['언덕 성당', 95.5, 261.5], ['먹자골목', 162.5, 357.5], ['남쪽 해변', 270.5, 403.5], ['공군기지', 382.5, -52.5], ['응애산', 1065.5, 253.5], ['응애궁', 1443.5, 215.5], ['한옥마을', 1456.5, 260.5],
	['응애대학교', 1629.5, 93.5], ['육군 응애부대', 1986.5, 214.5], ['응애랜드', 748.5, 918.5], ['컨테이너 터미널', 1145.5, 915.5], ['황금 들녘', 1369.5, 1025.5], ['푸른 과수원', 1619.5, 921.5], ['시골 마을', 1970.5, 1005.5], ['신도시', 209.5, 1156.5],
	['응애 골프장', 211.5, 1315.5], ['응애 서킷', 844.5, 1171.5], ['바람 언덕', 1164.5, 1276.5], ['초원 목장', 1413.5, 1328.5], ['깊은 숲', 1574.5, 1554.5], ['큰바위산', 2141.5, 1487.5], ['도심 숲 공원', 270.5, 930.5], ['응애국제공항', 604.5, 1556.5],
];
const FOUND_PAY = 5000, HINT_PAY = 3000, HINT_R = 35;
// what a count of bottles (b) or achievements (a) brings. car: a VEHICLES type; worn: a thing in the clothing shop; suit: a costume there
export const REWARDS = [
	{ id: 'b5', k: 'b', n: 5, worn: 'bonnet', cash: 50000, name: '아기 보닛' }, { id: 'b10', k: 'b', n: 10, worn: 'heart', cash: 100000, name: '하트 안경' }, { id: 'b20', k: 'b', n: 20, car: 'goldGT', cash: 200000, name: '황금 GT' },
	{ id: 'b30', k: 'b', n: 30, worn: 'bottle', cash: 500000, name: '황금 젖병 모자' }, { id: 'b40', k: 'b', n: 40, car: 'mintHyper', cash: 1000000, name: '민트 하이퍼카' },
	{ id: 'a5', k: 'a', n: 5, worn: 'star', cash: 50000, name: '별 안경' }, { id: 'a10', k: 'a', n: 10, worn: 'horns', cash: 100000, name: '꼬마 악마 뿔' }, { id: 'a18', k: 'a', n: 18, car: 'goldBike', cash: 200000, name: '황금 슈퍼바이크' },
	{ id: 'a26', k: 'a', n: 26, worn: 'halo', cash: 500000, name: '천사 고리' }, { id: 'aAll', k: 'a', n: 0, suit: 'trophy', cash: 3000000, name: '트로피 슈트' },
];

export function createTrophies(c) {
	const { S, $, game, fmt, toast } = c, V3 = THREE.Vector3;
	const T = () => { const t = (S.trophy ||= {}); t.b ||= []; t.a ||= {}; t.r ||= {}; t.foot ||= 0; t.drive ||= 0; return t; };
	const found = () => T().b.length, P = () => c.player(), at = () => { const p = P(); return p.car ? p.car.pos : p.pos; };
	const num = o => Object.values(o || {}).filter(Boolean).length, sk = k => Math.floor(S.skills?.[k] || 0);
	// v: where the player stands now, n: what is needed
	const LIST = [
		['story1', '📖', '빈털터리 탈출', '스토리 1장 끝내기', 3, () => S.story?.n || 0, 20000], ['story4', '🤝', '세 조직의 친구', '스토리 4장까지 끝내기', 12, () => S.story?.n || 0, 100000], ['story5', '👑', '도시의 주인', '스토리 모두 끝내기', 15, () => S.story?.n || 0, 300000],
		['b1', '🍼', '이게 뭐지?', '황금 젖병 하나 찾기', 1, found, 10000], ['b20', '🍼', '젖병 탐정', '황금 젖병 20개 찾기', 20, found, 50000], ['b40', '🍼', '젖병 마스터', '황금 젖병 40개 모두 찾기', BOTTLES.length, found, 300000],
		['walk', '👟', '튼튼한 두 다리', '걸어서 10km', 10, () => T().foot / 1000, 30000], ['drive', '🛣️', '길 위의 인생', '차로 100km 달리기', 100, () => T().drive / 1000, 50000],
		['car1', '🚗', '첫 차', '내 차 갖기', 1, () => S.cars.length, 10000], ['car5', '🚙', '차고가 좁아요', '차 5대 모으기', 5, () => S.cars.length, 50000], ['car10', '🏎️', '자동차 수집가', '차 10대 모으기', 10, () => S.cars.length, 100000],
		['craft', '🛩️', '땅은 좁아', '보트나 비행기 사기', 1, () => num(S.crafts), 50000],
		['home1', '🏠', '내 집 마련', '집 한 채 사기', 1, () => (S.houses || []).length, 20000], ['home7', '🏘️', '부동산 왕', '집 7채 모두 사기', 7, () => (S.houses || []).length, 200000],
		['biz1', '☕', '사장님', '가게 하나 인수하기', 1, () => (S.biz || []).length, 20000], ['biz5', '🏢', '회장님', '사업체 5곳 갖기', 5, () => (S.biz || []).length, 100000], ['biz11', '🏙️', '재벌', '사업체 모두 갖기', 11, () => (S.biz || []).length, 500000],
		['m1', '💵', '백만장자', '재산 $1,000,000 모으기', 1e6, c.worth, 30000, true], ['m100', '💰', '억만장자', '재산 $100,000,000 모으기', 1e8, c.worth, 300000, true],
		['bty1', '🎯', '현상금 사냥꾼', '수배범 한 명 잡기', 1, () => S.bountyWins || 0, 20000], ['bty10', '🎯', '전설의 사냥꾼', '수배범 10명 잡기', 10, () => S.bountyWins || 0, 150000],
		['range', '🔫', '명사수', '사격 챌린지에서 25발 맞히기', 25, () => S.rangeBest || 0, 40000], ['bowl', '🎳', '볼링왕', '볼링 40점 넘기기', 40, () => S.bowlBest || 0, 40000], ['golf', '⛳', '파 세이브', '스크린 골프를 10타 안에 끝내기', 1, () => S.golfBest && S.golfBest <= 10 ? 1 : 0, 40000],
		['race', '🏁', '거리의 레이서', '스트리트 레이스 완주하기', 1, () => S.raceBest ? 1 : 0, 20000], ['rally', '🏆', '포디움 정상', '랠리에서 1등 하기', 1, () => S.rallyWins || 0, 50000], ['wheelie', '🏍️', '앞바퀴는 장식', '윌리로 100m 가기', 100, () => S.wheelieBest || 0, 40000],
		['fish', '🎣', '낚시꾼', '물고기 5종 낚기', 5, () => Object.keys(S.fishDex || {}).filter(i => i !== 'boot').length, 30000], ['ghost', '🥷', '그림자', '들키지 않고 군부대 잠입 성공하기', 1, () => S.raidGhost || 0, 100000], ['drop', '🪂', '정확한 착지', '스카이다이빙으로 표적 5m 안에 내리기', 1, () => S.dropBest != null && S.dropBest <= 5 ? 1 : 0, 60000],
		['fight', '🥊', '격투장 챔피언', '격투장 상대 6명 모두 이기기', 6, () => S.fight?.best || 0, 100000], ['fair', '🎡', '놀이공원 매니아', '미니게임 마당의 네 게임 모두 해 보기', 4, () => num(S.fair), 30000],
		['skill1', '💪', '한 우물', '능력치 하나를 100까지', 100, () => Math.max(...['stamina', 'driving', 'shooting', 'strength'].map(sk)), 50000], ['skill4', '🦾', '완전체', '능력치 네 개 모두 100까지', 4, () => ['stamina', 'driving', 'shooting', 'strength'].filter(k => sk(k) >= 100).length, 200000],
		['metro', '🚇', '지하철 단골', '지하철 5번 타기', 5, () => S.metroRides || 0, 20000], ['isle', '🏝️', '식인종의 보물', '식인종 섬의 보물 상자 열기', 1, () => S.isleChest ? 1 : 0, 50000], ['sea1', '🤿', '첫 잠수', '바닷속에서 보물 상자 하나 열기', 1, () => S.sea?.n || 0, 30000], ['sea10', '🏴‍☠️', '보물 사냥꾼', '바닷속 보물 상자 30개 열기', 30, () => S.sea?.n || 0, 200000], ['relic', '👑', '바다의 박물관', `바다 유물 ${FINDS.length}개 모두 찾기`, FINDS.length, () => num(S.sea?.rel), 1000000], ['esc5', '🚨', '잡을 테면 잡아 봐', '수배 5성에서 달아나기', 1, () => T().esc || 0, 100000],
	].map(([id, ic, name, d, n, v, pay, money]) => ({ id, ic, name, d, n, v, pay, money }));
	REWARDS.at(-1).n = LIST.length;
	const got = () => LIST.filter(a => T().a[a.id]).length, count = r => r.k === 'b' ? found() : got();

	// ---------------------------------------------------------------- the news at the top of the screen, one after the other
	const news = []; let newsT = 0;
	function tell(ic, title, text) { news.push([ic, title, text]); }
	function showNews(dt) {
		if (newsT > 0) { if ((newsT -= dt) <= 0) $('trophy').hidden = true; return; }
		const q = news.shift(); if (!q) return; $('trIc').textContent = q[0]; $('trName').textContent = q[1]; $('trText').textContent = q[2]; const el = $('trophy'); el.hidden = false; newsT = 3.6; c.tone(784, .12, 'sine', .07); setTimeout(() => c.tone(1175, .25, 'sine', .07), 120);
	}
	function check() {
		const t = T(), fresh = LIST.filter(a => !t.a[a.id] && a.v() >= a.n); let sum = 0;
		for (const a of fresh) { t.a[a.id] = 1; sum += a.pay; if (fresh.length <= 3) tell(a.ic, `업적 달성 · ${a.name}`, `${a.d} · +${fmt(a.pay)}`); }
		if (fresh.length > 3) tell('🏅', `업적 ${fresh.length}개 달성!`, `지금까지 한 일을 인정받았어요 · +${fmt(sum)}`);
		S.cash += sum; let given = false;
		for (const r of REWARDS) if (!t.r[r.id] && count(r) >= r.n) { t.r[r.id] = 1; given = true; S.cash += r.cash; if (r.car) c.giveCar(r.car); tell('🎁', `특별 보상 · ${r.name}`, `${r.car ? '폰 > 내 차에서 부르세요' : '옷가게에서 입을 수 있어요'} · +${fmt(r.cash)}`); }
		if (fresh.length || given) { c.unlocked(); c.save(); }
	}
	const prize = key => REWARDS.find(r => r.worn === key || r.suit === key), has = key => { const r = prize(key); return !r || !!T().r[r.id]; }, how = key => { const r = prize(key); return r.k === 'b' ? `황금 젖병 ${r.n}개를 찾으면` : r.id === 'aAll' ? '업적을 모두 달성하면' : `업적 ${r.n}개를 달성하면`; };

	// ---------------------------------------------------------------- the bottles: only the few nearest ones exist
	const pool = []; let geo = null, mat = null, near = [], lookT = 0, twinkle = 0;
	function make() {
		if (!geo) {
			const rows = [[0, 0, 0], [.15, 0, 0], [.17, .03, 0], [.17, .1, 0], [.17, .3, 0], [.165, .34, 0], [.13, .39, 0], [.13, .4, 1], [.14, .41, 1], [.14, .47, 1], [.13, .48, 1], [.115, .49, 2], [.09, .52, 2], [.05, .55, 2], [.042, .6, 2], [.03, .635, 2], [0, .645, 2]];
			geo = new THREE.LatheGeometry(rows.map(([x, y]) => new THREE.Vector2(x, y)), 28); const pal = ['#f2b21a', '#fff3d0', '#ffcf9a'].map(q => new THREE.Color(q)), n = geo.attributes.position.count, col = new Float32Array(n * 3);
			for (let i = 0; i < n; i++) { const q = pal[rows[i % rows.length][2]]; col.set([q.r, q.g, q.b], i * 3); } geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.translate(0, -.32, 0);
			mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: .75, roughness: .22, emissive: 0xffa820, emissiveIntensity: .35 }); mat.name = 'goldBottle';
		}
		const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.scale.setScalar(1.15); m.visible = false; c.scene.add(m); return m;
	}
	function pick(i) {
		const t = T(); t.b.push(i); if (t.hint?.i === i) { t.hint = null; c.setWaypoint(null); } S.cash += FOUND_PAY; const n = found(), next = REWARDS.find(r => r.k === 'b' && r.n > n);
		tell('🍼', `황금 젖병 ${n}/${BOTTLES.length}`, `${BOTTLES[i][0]} · +${fmt(FOUND_PAY)}${next ? ` · ${next.n - n}개 더 찾으면 ${next.name}` : ''}`); c.sparkle?.(new V3(BOTTLES[i][1], c.groundY(BOTTLES[i][1], BOTTLES[i][2]) + 1, BOTTLES[i][2])); c.save(); lookT = 0;
	}
	function bottles(dt, time) {
		const p = at(), away = game.inside || game.ride || p.x > 5000;
		if ((lookT -= dt) <= 0) { lookT = .5; const t = T(); near = away ? [] : BOTTLES.map((b, i) => ({ i, x: b[1], z: b[2], d: Math.hypot(b[1] - p.x, b[2] - p.z) })).filter(q => q.d < 110 && !t.b.includes(q.i)).sort((a, b) => a.d - b.d).slice(0, 3); near.forEach((q, k) => { const m = pool[k] ||= make(); m.position.set(q.x, c.groundY(q.x, q.z) + .95, q.z); q.y = m.position.y; }); pool.forEach((m, k) => { m.visible = k < near.length; }); }
		let best = 1e9;
		near.forEach((q, k) => {
			const m = pool[k]; m.rotation.y = time * 1.6 + q.i; m.rotation.z = .22; m.position.y = q.y + Math.sin(time * 2 + q.i) * .09; const d = Math.hypot(q.x - p.x, q.z - p.z); best = Math.min(best, d);
			if (!P().dead && d < (P().car ? 3 : 1.4) && Math.abs(p.y - q.y + .95) < 2.2 && !T().b.includes(q.i)) { pick(q.i); m.visible = false; }
		});
		if (best < 28 && (twinkle -= dt) <= 0) { twinkle = .7 + best / 28 * 1.6; c.tone(2100 + Math.random() * 500, .09, 'sine', .012 + .02 * (1 - best / 28)); } // it can be heard before it is seen
	}

	// ---------------------------------------------------------------- every step
	let last = null, checkT = 2, top = 0;
	function update(dt, time) {
		showNews(dt); const t = T(), p = at(), pl = P();
		if (last && !game.inside && !game.ride && !pl.dead) { const d = Math.hypot(p.x - last.x, p.z - last.z); if (d < 12 && !pl.car?.taxi) { if (pl.car) t.drive += d; else if (pl.onGround !== false && d < 1.5) t.foot += d; } } last = { x: p.x, z: p.z };
		if (game.wanted >= 5) top = 5; else if (!game.wanted) { if (top === 5 && !pl.dead && !game.fading && !(S.admin && S.noWanted)) t.esc = (t.esc || 0) + 1; top = 0; }
		if (pl.dead) top = 0;
		bottles(dt, time); if ((checkT -= dt) <= 0) { checkT = 1.5; check(); }
	}

	// ---------------------------------------------------------------- phone page
	const bar = (v, n) => { const k = Math.max(0, Math.min(10, Math.floor(v / n * 10))); return '▰'.repeat(k) + '▱'.repeat(10 - k); };
	function hint() {
		const t = T(), p = at(), left = BOTTLES.map((b, i) => [i, Math.hypot(b[1] - p.x, b[2] - p.z)]).filter(([i]) => !t.b.includes(i)).sort((a, b) => a[1] - b[1]); if (!left.length) return;
		const i = left[0][0], a = Math.random() * 6.283, r = Math.random() * HINT_R * .7; t.hint = { i, x: BOTTLES[i][1] + Math.cos(a) * r, z: BOTTLES[i][2] + Math.sin(a) * r };
		c.setWaypoint(null); c.setWaypoint(t.hint.x, t.hint.z); c.closePhone(); toast(`🍼 ${BOTTLES[i][0]} 근처, 지도의 노란 원 안에 있어요`);
	}
	function app() {
		const t = T(), sc = c.phonePage('🏅 업적과 수집', `업적 ${got()}/${LIST.length} · 황금 젖병 ${found()}/${BOTTLES.length}`), head = s => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = s; sc.append(h); };
		const row = (label, small, tag, ok, act) => { const b = c.phoneBtn(sc, label, small, null, true, act || (() => { })); b.querySelector('em').textContent = tag; b.style.opacity = ok ? '' : .6; return b; };
		head('🍼 황금 젖병'); const left = BOTTLES.filter((b, i) => !t.b.includes(i));
		row('도시에 숨은 황금 젖병', left.length ? '건물 뒤, 숲, 산꼭대기에 숨어 있어요. 가까이 가면 반짝이는 소리가 나요' : '모두 찾았어요!', `${found()}/${BOTTLES.length}`, true);
		if (left.length) c.phoneBtn(sc, '힌트 사기', '가장 가까운 젖병이 있는 곳을 지도에 원으로 표시해요', HINT_PAY, true, hint);
		if (left.length) { const q = document.createElement('p'); q.textContent = '남은 동네: ' + left.map(b => b[0]).join(', '); sc.append(q); }
		head('🎁 특별 보상');
		for (const r of REWARDS) { const ok = !!t.r[r.id], lost = ok && r.car && !S.cars.includes(r.car); row(`${ok ? '✅' : '🔒'} ${r.name}`, `${r.k === 'b' ? '황금 젖병' : '업적'} ${r.n}개 · ${r.car ? '특별한 차' : r.suit ? '코스튬' : '액세서리'} + ${fmt(r.cash)}`, lost ? '다시 받기' : ok ? '받음' : `${count(r)}/${r.n}`, ok, lost ? () => { c.giveCar(r.car); app(); } : null); }
		head('🏅 업적');
		for (const a of [...LIST].sort((x, y) => (t.a[x.id] ? 1 : 0) - (t.a[y.id] ? 1 : 0))) { const ok = !!t.a[a.id], v = Math.min(a.n, a.v()); row(`${ok ? '✅' : a.ic} ${a.name}`, `${a.d} · ${fmt(a.pay)}${ok || a.n === 1 ? '' : ` · ${bar(v, a.n)} ${a.money ? fmt(v) : Math.floor(v * 10) / 10}/${a.money ? fmt(a.n) : a.n}`}`, ok ? '달성' : '', ok); }
	}
	return { app, update, has, how, LIST, tell, icons: () => { const h = S.trophy?.hint; return h ? [{ x: h.x, z: h.z, col: '#ffd23a', r: 7, area: HINT_R, label: '황금 젖병 근처' }] : []; }, get counts() { return [got(), LIST.length, found(), BOTTLES.length]; } };
}
