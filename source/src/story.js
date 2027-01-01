// Story mode: fifteen missions in five chapters, from an empty pocket to the top of the city. The phone page "스토리" (J) starts them.
// A mission is a list of steps; every kind of step is one entry in STEPS below. What has been finished is S.story.n, the number of
// missions done, so an old save simply starts at 0. Nothing the player owns is taken away and money comes on top.
import { passed } from './devcar.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rand = Math.random;
export const WHO = {
	me: ['🙂', '나', '#dfe8d8'], mom: ['👩', '엄마', '#ffc8d8'], deok: ['🕶️', '브로커 덕배', '#e0b0ff'], kang: ['🔧', '정비소 강 사장', '#ffd98a'], han: ['📰', '한 기자', '#a8e0ff'],
	scorp: ['🦂', '독침', '#ff8a7a'], wolf: ['🐺', '은랑', '#8ab8ff'], crow: ['🪶', '까마귀', '#c0b8d8'], hwang: ['🎩', '황 회장', '#ffe08a'],
};
export const CHAPTERS = ['빈털터리', '붉은 전갈파', '푸른 늑대파', '검은 까마귀파', '도시의 주인'];
export const GANG_OF = { scorp: 6, wolf: 9, crow: 12 }; // missions finished before each gang gives up
const TRIBUTE = { scorp: 10000, wolf: 15000, crow: 25000, city: 100000 }, DAY = 1440;

// at: [x, z] in the city. foot / car: how to arrive. hold: seconds to stay there. limit: seconds for the step.
export const MISSIONS = [
	{ id: 'first', ch: 0, title: '첫날', pay: 10000, brief: '시장에서 첫 일감을 받아 도시락을 배달하세요.', steps: [
		{ t: 'go', at: [94, 41], r: 4, foot: true, text: '중앙 시장의 덕배를 찾아가세요', say: [['mom', '도시엔 잘 도착했니? 밥은 먹었어?'], ['me', '응, 엄마. 걱정하지 마. (주머니에 먼지밖에 없지만…)'], ['deok', '네가 그 신참이구나. 돈이 필요하면 중앙 시장으로 와.']] },
		{ t: 'many', at: [[102, 116], [158, 64], [46, 64]], r: 4, foot: true, hold: 1, limit: 300, text: '도시락 배달', doing: '도시락 건네는 중', say: [['deok', '도시락 세 개야. 식기 전에 돌려. 이 도시는 느린 사람한테 돈을 안 줘.']] },
		{ t: 'go', at: [94, 41], r: 4, foot: true, text: '덕배에게 돌아가세요', say: [['deok', '벌써 다 돌렸어? 제법인데. 와서 품삯 받아 가.']] },
	], end: [['deok', '눈빛이 마음에 들어. 내일도 와.'], ['me', '여기서부터 시작이야. 언젠가 이 도시를 다 가질 거야.']] },
	{ id: 'wreck', ch: 0, title: '버려진 해치백', pay: 20000, give: { car: 'hatch' }, brief: '길에 버려진 차를 정비소까지 몰고 오세요. 고치면 내 차가 돼요.', steps: [
		{ t: 'ride', at: [298, 122], type: 'hatch', color: '#8a7f6a', hp: 55, text: '버려진 해치백을 찾아서 타세요', say: [['kang', '해오름 광장 옆에 임자 없는 해치백이 하나 있어.'], ['kang', '내 가게까지 몰고 오면 고쳐서 네 차로 만들어 주마.']] },
		{ t: 'bring', at: [40, 95], r: 9, text: '정비소까지 부서지지 않게 몰고 가세요', say: [['me', '시동은 걸리네. 살살 가 보자.']] },
	], end: [['kang', '엔진은 멀쩡하군. 약속대로 이제 네 차다.'], ['me', '내 첫 차야!']] },
	{ id: 'debt', ch: 0, title: '자릿세', pay: 30000, gun: 1, brief: '시장 상인들을 괴롭히는 전갈파 세 명을 쫓아내세요.', steps: [
		{ t: 'fight', at: [102, 64], n: 3, name: '전갈파 조직원', text: '시장의 전갈파를 쫓아내세요', say: [['deok', '전갈파가 시장에서 자릿세를 뜯고 있어. 상인들이 겁을 먹었어.'], ['deok', '이거 가져가. 빈손으로 가면 안 돼.']] },
	], end: [['scorp', '감히 내 부하를 건드려? 네 얼굴 기억해 뒀다, 신참.'], ['deok', '독침이 화가 단단히 났군. 이제 돌이킬 수 없어.']] },

	{ id: 'tail', ch: 1, title: '꼬리 밟기', pay: 80000, brief: '전갈파 차를 들키지 않게 따라가 아지트를 알아내세요.', steps: [
		{ t: 'go', at: [130, 330], r: 9, car: true, text: '차를 타고 먹자골목 근처로 가세요', say: [['deok', '독침을 잡으려면 아지트부터 찾아야 해. 먹자골목에 그 녀석 차가 자주 보여.']] },
		{ t: 'tail', type: 'sedan', color: '#a01818', secs: 45, text: '빨간 세단을 따라가세요', say: [['me', '저 빨간 세단이야. 너무 붙으면 들키고, 멀어지면 놓쳐.']] },
		{ t: 'go', at: [158, 376], r: 5, foot: true, hold: 3, text: '아지트 뒷골목을 살펴보세요', doing: '아지트 살펴보는 중', say: [['me', '여기서 내렸네. 뒷골목을 살펴보자.']] },
	], end: [['me', '찾았다. 창고 가득 상인들한테 뺏은 물건이야.']] },
	{ id: 'van', ch: 1, title: '되찾은 자릿세', pay: 100000, gun: 1, brief: '돈을 싣고 달아나는 전갈파 밴을 멈추고 돈가방을 되찾으세요.', steps: [
		{ t: 'wreck', at: [186, 382], type: 'van', color: '#7a1414', armor: .22, runs: '전갈파 밴이 달아나요!', lost: '전갈파 밴을 놓쳤어요', text: '전갈파 밴을 부수세요', say: [['deok', '전갈파가 상인들 돈을 밴에 싣고 옮긴대. 지금이 기회야.'], ['me', '들이받든 쏘든, 일단 세워야겠어.']] },
		{ t: 'many', drop: 3, r: 2.6, foot: true, hold: .4, text: '흩어진 돈가방을 주우세요', doing: '줍는 중', say: [['me', '가방이 흩어졌어. 빨리 줍자.']] },
		{ t: 'go', at: [94, 41], r: 6, text: '시장 상인들에게 돈을 돌려주세요' },
	], end: [['deok', '상인들이 네 이름을 외치고 있어. 이런 건 처음 봐.']] },
	{ id: 'scorp', ch: 1, title: '독침', pay: 200000, gun: 1, give: { gun: 'smg' }, brief: '먹자골목 아지트를 습격해 전갈파 두목 독침을 쓰러뜨리세요.', steps: [
		{ t: 'fight', at: [158, 376], n: 6, boss: ['scorp', 420], name: '전갈파', text: '전갈파 아지트를 습격하세요', say: [['scorp', '제 발로 찾아왔군. 얘들아, 손님 대접해 드려라!'], ['me', '먹자골목은 오늘부터 자릿세 없는 동네야.']] },
	], end: [['scorp', '크윽… 네가 이겼다. 하지만 늑대파는 나보다 훨씬 빠를 거다.'], ['deok', '전갈파가 손을 들었어! 이제 그 동네는 네 편이야.']] },

	{ id: 'race', ch: 2, title: '늑대의 도전장', pay: 120000, brief: '은랑이 정한 길을 제한 시간 안에 완주하세요.', steps: [
		{ t: 'go', at: [410, 226], r: 10, car: true, text: '차를 타고 출발선으로 가세요', say: [['wolf', '전갈을 잡았다고? 귀엽네. 이 도시에서 진짜 센 건 빠른 놈이야.'], ['wolf', '내 길을 시간 안에 달려 봐. 못 하면 동쪽엔 얼씬도 마.']] },
		{ t: 'race', cps: [[522, 226], [522, 330], [634, 330], [634, 434], [466, 434], [466, 330], [354, 330], [354, 226], [410, 226]], pace: 13, text: '늑대의 길을 완주하세요', say: [['me', '좋아, 밟아 보자!']] },
	], end: [['wolf', '…인정. 하지만 달리기로 끝날 거라고 생각했어?']] },
	{ id: 'framed', ch: 2, title: '누명', pay: 150000, brief: '은랑이 경찰에 거짓 신고를 했어요. 경찰을 따돌리세요.', steps: [
		{ t: 'go', at: [214, 272], r: 6, text: '호텔 거리에서 덕배를 만나세요', say: [['deok', '중요한 얘기가 있어. 호텔 거리로 와.']] },
		{ t: 'lose', stars: 3, text: '경찰을 따돌리세요', say: [['wolf', '여보세요, 경찰이죠? 은행 강도가 호텔 거리에 있어요. 인상착의는…'], ['me', '은랑, 이 비겁한…! 일단 튀자!']] },
		{ t: 'go', at: [270, 220], r: 6, text: '항구에서 덕배를 만나세요', say: [['deok', '무사했구나! 항구로 와. 보여 줄 게 있어.']] },
	], end: [['deok', '늑대파 뒤에 돈을 대는 사람이 있어. 모자 쓴 노인이래.'], ['me', '모자 쓴 노인…?']] },
	{ id: 'wolf', ch: 2, title: '정비소를 지켜라', pay: 350000, gun: 1, give: { car: 'sport', gun: 'rifle' }, brief: '정비소로 몰려오는 늑대파를 막고 두목 은랑을 쓰러뜨리세요.', steps: [
		{ t: 'fight', at: [46, 116], waves: [4, 5], n: 4, boss: ['wolf', 480], name: '늑대파', text: '정비소를 지키세요', say: [['kang', '늑대파가 내 가게로 오고 있어! 네 차를 고쳐 줬다고 본보기로 삼겠대.'], ['me', '제가 갈게요. 문 잠그고 계세요!']] },
	], end: [['wolf', '이렇게 느린 총에… 내가 지다니.'], ['kang', '가게를 지켜 줘서 고맙다. 이 GT는 선물이야. 제대로 손봐 놨어.']] },

	{ id: 'dock', ch: 3, title: '한밤의 화물', pay: 200000, brief: '까마귀파가 동쪽 부두에 숨겨 둔 상자를 찾아 표시하세요.', steps: [
		{ t: 'many', at: [[662, 116], [606, 168], [662, 220], [606, 272], [662, 324]], r: 4, foot: true, hold: 1.5, limit: 300, text: '부두의 상자에 추적기를 붙이세요', doing: '추적기 붙이는 중', say: [['crow', '전갈도 늑대도 떨어졌네. 하지만 까마귀는 하늘에서 내려다보거든.'], ['deok', '까마귀파가 부두에 이상한 상자를 숨겼어. 다섯 개 전부 추적기를 붙여.']] },
	], end: [['han', '저는 한 기자예요. 그 상자, 황 회장 회사 물건이에요. 조심하세요.']] },
	{ id: 'bomb', ch: 3, title: '째깍째깍', pay: 250000, brief: '도시 세 곳에 설치된 폭탄을 시간 안에 해체하세요.', steps: [
		{ t: 'many', at: [[214, 116], [382, 64], [550, 324]], r: 4, foot: true, hold: 3, limit: 260, text: '폭탄을 해체하세요', doing: '폭탄 해체 중', boom: true, say: [['crow', '추적기를 붙였더라? 선물을 준비했어. 병원, 상가, 학교. 째깍째깍…'], ['me', '사람들이 다쳐! 서둘러야 해!']] },
	], end: [['han', '모두 무사해요! 시민들이 당신을 영웅이라고 불러요.'], ['me', '까마귀, 이번엔 내 차례야.']] },
	{ id: 'crow', ch: 3, title: '까마귀 사냥', pay: 600000, gun: 1, give: { car: 'superbike', gun: 'lmg' }, brief: '방탄차로 달아나는 두목 까마귀를 세우고 쓰러뜨리세요.', steps: [
		{ t: 'wreck', at: [550, 122], type: 'luxury', color: '#0b0b10', armor: .12, runs: '까마귀의 방탄차가 달아나요!', lost: '까마귀의 방탄차를 놓쳤어요', text: '까마귀의 방탄차를 세우세요', say: [['han', '까마귀가 하버 경기장 앞을 지나고 있어요. 검은 방탄차예요!'], ['crow', '날 잡겠다고? 하늘을 잡아 보시지.']] },
		{ t: 'fight', near: true, n: 6, boss: ['crow', 540], name: '까마귀파', text: '까마귀와 경호원을 쓰러뜨리세요', say: [['crow', '차는 또 사면 돼. 경호대, 끝내 버려!']] },
	], end: [['crow', '하… 우린 전부 황 회장의 장기말이었어. 진짜 주인은 저 높은 탑에 있다고.'], ['deok', '세 조직이 모두 네 편이야. 이제 남은 건 황 회장뿐이다.']] },

	{ id: 'papers', ch: 4, title: '황 회장의 장부', pay: 300000, brief: '비밀 장부를 손에 넣고 경찰을 피해 한 기자에게 전하세요.', steps: [
		{ t: 'go', at: [326, 272], r: 5, foot: true, hold: 4, text: '관공서 거리에서 장부를 복사하세요', doing: '장부 복사 중', say: [['han', '황 회장이 세 조직에 돈을 댄 장부가 관공서 거리 금고에 있어요.'], ['me', '그게 신문에 나오면 끝이겠군.']] },
		{ t: 'go', at: [326, 116], r: 6, stars: 2, limit: 90, text: '해오름 광장의 한 기자에게 가져가세요', say: [['hwang', '쥐새끼가 들어왔군. 경찰청장에게 전화해.'], ['me', '들켰다! 광장까지 달려!']] },
		{ t: 'lose', stars: 0, text: '남은 경찰을 따돌리세요' },
	], end: [['han', '받았어요! 내일 아침 1면이에요.'], ['hwang', '신문 한 장으로 나를 무너뜨려? 내 탑으로 와라. 끝을 보자.']] },
	{ id: 'tower', ch: 4, title: '응애월드타워', pay: 700000, gun: 1, brief: '황 회장의 탑을 지키는 경비대를 뚫고 금고를 여세요.', steps: [
		{ t: 'fight', at: [186, 784], waves: [6], n: 7, name: '타워 경비대', text: '타워 앞 경비대를 물리치세요', say: [['deok', '전갈, 늑대, 까마귀가 다 뒤를 봐주고 있어. 앞만 봐.'], ['hwang', '저 녀석을 한 발짝도 들이지 마라!']] },
		{ t: 'go', at: [186, 784], r: 7, foot: true, hold: 10, text: '탑 입구에서 금고를 여세요', doing: '금고 여는 중', say: [['han', '전자 금고예요. 10초만 버티면 제가 열게요!']] },
		{ t: 'lose', stars: 4, text: '경찰을 따돌리세요', say: [['hwang', '경찰! 경찰은 뭐 하는 거야!'], ['me', '금고는 비웠다. 이제 나가자!']] },
	], end: [['han', '황 회장이 공항으로 도망치고 있어요!'], ['me', '비행기는 못 타.']] },
	{ id: 'last', ch: 4, title: '마지막 비행기', pay: 5000000, gun: 1, give: { car: 'hyperTrack', title: 1 }, brief: '비행기가 뜨기 전에 공항으로 가서 황 회장을 막으세요.', steps: [
		{ t: 'go', at: [640, 1400], r: 14, limit: 240, text: '비행기가 뜨기 전에 공항으로 가세요', say: [['han', '전용기가 4분 뒤에 떠요. 서두르세요!'], ['hwang', '이 도시는 내가 만들었어. 너 같은 빈털터리가 가질 수 없어!']] },
		{ t: 'fight', at: [640, 1420], n: 8, boss: ['hwang', 800], name: '황 회장의 경호대', text: '황 회장을 막으세요', say: [['me', '빈털터리로 왔지. 그래서 잃을 것도 없었어.']] },
	], end: [['hwang', '졌다… 도시는 네 것이다.'], ['mom', '뉴스에서 봤어! 그래서, 밥은 먹었니?'], ['me', '응, 엄마. 이제 진짜로 걱정하지 마.']] },
];

export function createStory(c) {
	const { S, $, game, fmt, toast, V3 } = c;
	const P = () => c.player(), at = () => { const p = P(); return p.car ? p.car.pos : p.pos; };
	const st = () => (S.story ||= { n: 0 }), done = () => clamp(st().n | 0, 0, MISSIONS.length);
	const dist = q => { const p = at(); return Math.hypot(q.x - p.x, q.z - p.z); };
	let M = null; // the mission being played: { i, m, k: step, q: what the step keeps, replay }
	const crew = new Set(); // people borrowed from the street
	const own = new Set(); // cars made for a mission

	// ---------------------------------------------------------------- what is said, one line after the other
	const talk = { list: [], t: 0 }; let after = null;
	function say(lines) { talk.list.push(...(lines || [])); }
	function nextLine() {
		const l = talk.list.shift(), el = $('storySay'); if (!l) { el.hidden = true; const f = after; after = null; f?.(); return; }
		const [ic, nm, col] = WHO[l[0]]; $('stWho').textContent = `${ic} ${nm}`; $('stWho').style.color = col; $('stText').textContent = l[1]; el.hidden = false; talk.t = 1.5 + l[1].length * .075; c.tone(l[0] === 'me' ? 520 : 430, .05, 'sine', .03);
	}
	function hush() { talk.list.length = 0; talk.t = 0; after = null; $('storySay').hidden = true; }
	let cardT = 0;
	function card(top, title, sub, secs = 3.2, kind = '') { $('scTop').textContent = top; $('scTitle').textContent = title; $('scSub').textContent = sub || ''; const el = $('storyCard'); el.className = kind; el.hidden = false; cardT = secs; }

	// ---------------------------------------------------------------- light beams over the goals
	const beams = [];
	function mark(list, col = 0xffc83a) {
		list.forEach((q, i) => { const b = beams[i] ||= c.addMarker(col); b.group.position.set(q.x, c.groundY(q.x, q.z), q.z); b.group.visible = true; });
		for (let i = list.length; i < beams.length; i++) beams[i].group.visible = false;
	}
	function route(q) { c.setWaypoint(null); if (q) c.setWaypoint(q.x, q.z); }
	// places to stand near a point: on foot-ground, clear of walls
	function clear(x, z) { return c.walkable(x, z) && !c.solidsNear(x, z, 1.6).some(s => s.h > .3 && x > s.x0 - .45 && x < s.x1 + .45 && z > s.z0 - .45 && z < s.z1 + .45); }
	function around(x, z, n, from = 0) {
		const out = [];
		for (let r = from; r < 30 && out.length < n; r += 1.7) for (let k = 0, m = Math.max(1, Math.round(r * 1.9)); k < m && out.length < n; k++) {
			const a = k / m * 6.283 + r, X = x + Math.cos(a) * r, Z = z + Math.sin(a) * r;
			if (clear(X, Z) && !out.some(q => Math.hypot(q.x - X, q.z - Z) < 1.7)) out.push({ x: X, z: Z });
		}
		while (out.length < n) out.push({ x: x + rand() * 4 - 2, z: z + rand() * 4 - 2 });
		return out;
	}
	const spot = ([x, z], car) => car || !c.solidsNear(x, z, 1.6).some(s => s.h > .3 && x > s.x0 - .45 && x < s.x1 + .45 && z > s.z0 - .45 && z < s.z1 + .45) ? { x, z } : around(x, z, 1)[0];

	// ---------------------------------------------------------------- enemies: pedestrians from far away take the part (as in business.js)
	const beaten = n => n.dead || n.down || n.tied || n.armHurt && !n.boss;
	function let_go(n, run) {
		crew.delete(n); const was = n.coopGang === 'story'; if (!was) return; n.coopGang = null; n.spot = null; n.boss = null; n.hostile = 0;
		if (!n.dead) { n.armed = false; n.aim = 0; if (n.gun) n.gun.visible = false; if (run) n.flee = 10; }
	}
	function recruit(q, count, boss) {
		const p = P().pos, pool = c.npcs.filter(n => !n.dead && !n.coopGang && !n.gang && !n.mob && !n.off && !n.cop && !n.bike && !n.thief && !n.robber && !n.waitHelp && !n.fly && !n.held && !n.bed && !n.medic)
			.sort((a, b) => b.pos.distanceTo(p) - a.pos.distanceTo(p)).slice(0, count);
		const near = around(q.x, q.z, pool.length, 1.5);
		return pool.map((n, i) => {
			const s = near[i], v = new V3(s.x, c.groundY(s.x, s.z), s.z), b = boss && i === 0;
			Object.assign(n, { coopGang: 'story', spot: v, armed: true, armHurt: false, hp: b ? boss[1] : 100, boss: b ? { who: boss[0], max: boss[1] } : null, flee: 0, fall: 0, down: false, legHits: 0 });
			n.pos.copy(v); n.yaw = Math.atan2(p.x - v.x, p.z - v.z); c.reset(n); c.npcGun(n); crew.add(n); return n;
		});
	}
	const spawnCar = (type, x, z, o = {}) => {
		const [i, j] = c.nearestNode(x, z), N = c.nodeXZ(i, j), k = new c.Car(type, o.color || '#888888', N.x, N.y, 0, {});
		k.oneOff = k.story = true; own.add(k); if (o.armor) k.V = { ...k.V, armorK: o.armor }; return k;
	};
	const drive = (k, mode) => { const f = c.nearestNode(k.pos.x, k.pos.z), t = c.neighbors(...f)[0], a = c.nodeXZ(...f), b = c.nodeXZ(...t), dx = b.x - a.x, dz = b.y - a.y, l = Math.hypot(dx, dz) || 1; k.pos.x = a.x + dx / l * 14 - dz / l * 2.5; k.pos.z = a.y + dz / l * 14 + dx / l * 2.5; k.a = Math.atan2(dx, dz); k.ai = { mode, from: f, to: t, cruise: 12 }; k.driver = 'npc'; if (!k.occ.length) k.addOccupants(); k.sync(); };
	function clean(run) {
		for (const n of [...crew]) let_go(n, run);
		for (const k of own) { k.story = false; k.fleeFrom = null; if (k.ai?.mode === 'flee') k.ai = { mode: 'traffic', from: c.nearestNode(k.pos.x, k.pos.z), to: c.neighbors(...c.nearestNode(k.pos.x, k.pos.z))[0] }; } own.clear();
		mark([]); route(null); tagged = [];
	}
	let tagged = []; // names over heads

	// ---------------------------------------------------------------- the kinds of steps. start(s) gives what the step remembers; tick(s, q, dt) returns true when it is done, or a text for the prompt
	const arrived = (s, q, r) => { const p = P(); if (s.car && !p.car || s.foot && p.car || game.inside || game.ride || game.drone) return false; return dist(q) < (p.car ? Math.max(r, 7) : r) && (!s.hold || !p.car || Math.abs(p.car.vf) < 1.5); };
	const need = (s, q) => { const p = P(), n = dist(q) < 16; return n && s.car && !p.car ? '차를 타고 오세요' : n && s.foot && p.car ? '차에서 내리세요' : ''; };
	const STEPS = {
		go: {
			start: s => { const q = spot(s.at, s.car || !s.foot && s.r > 7); mark([q]); route(q); if (s.stars) c.addWanted(Math.max(0, s.stars - game.wanted)); return { to: q, hold: 0 }; },
			tick(s, q, dt) {
				if (!arrived(s, q.to, s.r)) { if (q.hold > 0) q.hold = Math.max(0, q.hold - dt * 2); return need(s, q.to); }
				if (!s.hold) return true;
				q.hold += dt; if (q.hold >= s.hold) return true; return `${s.doing} ${Math.floor(q.hold / s.hold * 100)}%`;
			},
			icons: (s, q) => [q.to],
		},
		many: {
			start: s => { const w = M.wreckAt, list = s.drop ? around(w.x, w.z, s.drop, 4) : s.at.map(a => spot(a)); mark(list); route(list[0]); return { list, all: list.length, hold: 0 }; },
			tick(s, q, dt) {
				const near = q.list.find(t => arrived(s, t, s.r));
				if (!near) { q.hold = 0; return need(s, q.list.reduce((a, b) => dist(a) < dist(b) ? a : b)); }
				if (q.on !== near) { q.on = near; q.hold = 0; }
				q.hold += dt; if (s.boom && (q.hold * 4 | 0) !== ((q.hold - dt) * 4 | 0)) c.tone(1500, .04, 'square', .03);
				if (q.hold < s.hold) return `${s.doing} ${Math.floor(q.hold / s.hold * 100)}%`;
				q.list.splice(q.list.indexOf(near), 1); q.hold = 0; c.tone(990, .1, 'sine', .08); if (!q.list.length) return true;
				mark(q.list); route(q.list.reduce((a, b) => dist(a) < dist(b) ? a : b)); return '';
			},
			line: (s, q) => `${s.text} ${q.all - q.list.length}/${q.all}`, icons: (s, q) => q.list,
		},
		fight: {
			start: s => { const p = M.wreckAt || at(), q = s.near ? { x: p.x, z: p.z } : spot(s.at); mark([q]); route(q); return { to: q, wave: 0, men: null, left: null }; },
			tick(s, q, dt) {
				const waves = [...(s.waves || []), s.n], d = game.inside ? 999 : dist(q.to), boss = q.wave === waves.length - 1 && s.boss;
				if (!q.men) {
					if (d > 85) return ''; // they are there once you come close
					q.men = recruit(q.to, (q.left ?? waves[q.wave]) + (boss ? 1 : 0), boss); if (!q.men.length) return true;
					if (boss && q.wave) { say([[boss[0], '비켜라. 내가 직접 상대하지.']]); } else if (q.wave) { toast(`⚔️ ${q.wave + 1}번째 무리가 와요!`); c.tone(300, .2, 'sawtooth', .04); }
					mark([]);
				}
				if (d > 170) { q.left = q.men.filter(n => !beaten(n) && !n.boss).length; for (const n of q.men) let_go(n); q.men = null; mark([q.to]); route(q.to); return ''; } // too far away: they wait where they were
				const p = P(); tagged = [];
				for (const n of q.men) if (!beaten(n)) {
					if (n.coopGang !== 'story') { n.down = true; continue; } // the street has taken him back
					const far = n.pos.distanceTo(p.pos); if (far < 42 && !p.dead) n.hostile = 30; else if (far > 62 || !(n.hostile > 0)) { n.hostile = 0; n.pos.copy(n.spot); n.flee = 0; }
					if (n.boss) tagged.push(n);
				}
				if (!q.men.every(beaten)) return '';
				for (const n of q.men) let_go(n); q.men = null; q.left = null;
				return ++q.wave >= waves.length;
			},
			line(s, q) { if (!q.men) return s.text; const b = q.men.find(n => n.boss && !beaten(n)), n = q.men.filter(beaten).length; return b ? `👑 ${WHO[b.boss.who][1]} ${hearts(b.hp / b.boss.max)} · 부하 ${n}/${q.men.length - 1}` : `${s.name} ${n}/${q.men.length} 제압${s.waves ? ` · ${q.wave + 1}/${s.waves.length + 1}번째 무리` : ''}`; },
			icons: (s, q) => q.men ? q.men.filter(n => !beaten(n)).map(n => ({ x: n.pos.x, z: n.pos.z, col: n.boss ? '#ffd23a' : '#ff3030', r: n.boss ? 9 : 6 })) : [q.to],
		},
		ride: {
			start(s) { const k = spawnCar(s.type, ...s.at, s), N = { x: k.pos.x, z: k.pos.z }; k.pos.x += 12; k.pos.z += c.ROAD - 1.3; k.a = Math.PI / 2; k.hand = true; k.health = s.hp || 100; k.damage = 100 - k.health; k.fuel = 30; k.sync(); M.car = k; mark([k.pos]); route(N); return {}; },
			tick() { const k = M.car; if (gone(k)) return fail('차가 부서졌어요'); if (P().car !== k) return ''; k.stolen = false; game.lastCar = k; return true; },
			icons: () => [M.car.pos],
		},
		bring: {
			start: s => { const q = spot(s.at, true); mark([q]); route(q); return { to: q }; },
			tick(s, q) { const k = M.car, p = P(); if (gone(k)) return fail('차가 부서졌어요'); if (p.car !== k) { if (dist(k.pos) > 120) return fail('차를 두고 너무 멀리 갔어요'); return '해치백으로 돌아가세요'; } return Math.hypot(k.pos.x - q.to.x, k.pos.z - q.to.z) < s.r && Math.abs(k.vf) < 4 ? done_car(k) : dist(q.to) < s.r + 4 ? '정비소 앞에 세우세요' : ''; },
			line: s => `${s.text} · 차체 ${Math.round(M.car.health)}%`, icons: (s, q) => [q.to],
		},
		tail: {
			start(s) { const p = at(); let [x, z] = [p.x, p.z]; const k = spawnCar(s.type, x, z, s); drive(k, 'traffic'); M.car = k; mark([]); route(null); return { t: 0, far: 0, sus: 0 }; },
			tick(s, q, dt) {
				const k = M.car, d = dist(k.pos); if (gone(k)) return fail('미행하던 차가 망가졌어요');
				if (k.ai?.mode !== 'traffic') return fail('미행하던 차가 멈췄어요');
				if (d < 95) { q.t += dt; q.far = 0; } else if ((q.far += dt) > 9) return fail('차를 놓쳤어요');
				q.sus = clamp(q.sus + (d < 10 ? .28 : d < 14 ? .08 : -.14) * dt, 0, 1); if (q.sus >= 1) return fail('들켰어요');
				mark([k.pos]); if (q.t < s.secs) return q.far ? `멀어지고 있어요! ${Math.ceil(9 - q.far)}초` : q.sus > .25 ? `너무 가까워요! 의심 ${Math.round(q.sus * 100)}%` : '';
				k.story = false; return true;
			},
			line: (s, q) => `${s.text} · ${Math.min(100, Math.floor(q.t / s.secs * 100))}% · 거리 ${Math.round(dist(M.car.pos))}m`, icons: () => [M.car.pos],
		},
		wreck: {
			start(s) { const k = spawnCar(s.type, ...s.at, s); drive(k, 'traffic'); k.fuel = 60; M.car = k; route(k.pos); return { far: 0 }; },
			tick(s, q, dt) {
				const k = M.car, d = dist(k.pos);
				if (gone(k) || k.health <= 0 || k.ai?.mode === 'idle') { M.wreckAt = { x: k.pos.x, z: k.pos.z }; k.story = false; return true; }
				if (!q.run && (d < 45 || k.health < 98)) { q.run = true; k.ai.mode = 'flee'; k.fleeFrom = () => [{ pos: at() }]; route(null); toast(`🚗 ${s.runs}`); }
				if (q.run && d > 260) { if ((q.far += dt) > 14) return fail(s.lost); } else q.far = 0;
				mark([k.pos]); return '';
			},
			line: s => `${s.text} · ${hearts(M.car.health / 100)} · ${Math.round(dist(M.car.pos))}m`, icons: () => [{ x: M.car.pos.x, z: M.car.pos.z, col: '#ff3030', r: 9 }],
		},
		race: {
			start(s) { const cps = s.cps.map(([x, z]) => ({ x, z })); let len = 0, a = at(); for (const b of cps) { len += Math.hypot(b.x - a.x, b.z - a.z); a = b; } mark([cps[0]]); route(cps[0]); return { cps, i: 0, limit: Math.round(len / s.pace + 12) }; },
			tick(s, q) {
				const p = P(); if (!p.car) return '차를 타고 달리세요'; const was = q.at || p.pos, cp = q.cps[q.i]; q.at = { x: p.pos.x, z: p.pos.z };
				if (!passed(was, q.at, cp.x, cp.z, 13)) return ''; c.tone(880, .12, 'sine', .08);
				if (++q.i >= q.cps.length) return true; mark([q.cps[q.i]]); route(q.cps[q.i]); return '';
			},
			line: (s, q) => `${s.text} · ${q.i}/${q.cps.length}`, icons: (s, q) => [q.cps[q.i]],
		},
		lose: {
			start(s) { mark([]); route(null); if (s.stars) c.addWanted(Math.max(0, s.stars - game.wanted)); return { t: 0 }; },
			tick: (s, q, dt) => (q.t += dt) > .5 && !game.wanted, // nobody comes for a developer who has the police switched off
			line: s => `${s.text}${game.wanted ? ' ' + '★'.repeat(game.wanted) : ''}`, icons: () => [],
		},
	};
	const hearts = v => { const n = clamp(Math.ceil(v * 8), 0, 8); return '▮'.repeat(n) + '▯'.repeat(8 - n); };
	const gone = k => !k || k.wrecked || !c.cars.includes(k) || k.pos.y < -1.2;
	function done_car(k) { k.story = false; if (P().car === k) c.exitCar(); k.remove(); own.delete(k); return true; } // handed over; the player's own one is given at the end

	// ---------------------------------------------------------------- running a mission
	function begin(i, replay = false) {
		const why = M ? '이미 미션 중이에요' : c.blocked(); if (why) { toast(why); return false; }
		const m = MISSIONS[i]; hush(); M = game.story = { i, m, k: -1, q: null, replay, t: 0 };
		if (m.gun) c.armUp(); card(`제${m.ch + 1}장 ${CHAPTERS[m.ch]}`, m.title, m.brief); c.tone(440, .15, 'sine', .08); c.tone(660, .3, 'sine', .08); next(); return true;
	}
	function next() {
		M.k++; M.t = 0; tagged = []; const s = M.m.steps[M.k]; if (!s) { win(); return; }
		M.q = STEPS[s.t].start(s); M.limit = M.q.limit || s.limit || 0; say(s.say); if (M.k) { c.tone(740, .12, 'sine', .07); toast(`📖 ${s.text}`); }
	}
	function fail(why) { if (!M) return ''; const i = M.i, r = M.replay; stop(); card('미션 실패', why, `${c.touch() ? '폰 > 스토리' : 'J 키'}에서 다시 도전할 수 있어요`, 4, 'bad'); c.tone(220, .4, 'sawtooth', .05); again = { i, r }; return ''; }
	let again = null;
	function stop() { hush(); clean(true); M = game.story = null; }
	function win() {
		const { m, i, replay } = M, end = m.end || []; stop(); const pay = replay ? Math.round(m.pay * .2) : m.pay; S.cash += pay; let sub = `+${fmt(pay)}`;
		if (!replay && i === done()) {
			st().n = i + 1; const g = m.give || {};
			if (g.car) sub += ` · ${c.giveCar(g.car)}`; if (g.gun) sub += ` · ${c.giveGun(g.gun)}`; if (g.title) { st().title = 1; sub += ' · 칭호 「도시의 주인」'; }
		}
		again = null; c.save(); c.won?.(m.id, replay); card(i === MISSIONS.length - 1 ? '🏆 스토리 완료' : '미션 성공', m.title, sub, 5, 'good'); for (const [k, f] of [660, 880, 1320].entries()) setTimeout(() => c.tone(f, .25, 'sine', .1), k * 130);
		say(end); const n = done();
		after = () => { if (M) return; if (!replay && n < MISSIONS.length) { const q = MISSIONS[n]; if (c.touch()) c.ask(`📖 다음 미션 「${q.title}」`, '이어서 하기', () => begin(n)); else toast(`📖 다음 미션 「${q.title}」 · J 키`); } else if (!replay) card('응애시티 스토리', '빈털터리에서 도시의 주인까지', '끝까지 함께해 줘서 고마워요. 폰 > 스토리에서 언제든 다시 할 수 있어요.', 7, 'good'); };
	}

	// ---------------------------------------------------------------- tribute: gangs that gave up pay once a game day while you play
	let mins = 0;
	const tribute = () => Object.entries(GANG_OF).reduce((a, [g, n]) => a + (done() >= n ? TRIBUTE[g] : 0), 0) + (done() >= MISSIONS.length ? TRIBUTE.city : 0);

	function update(dt, min) {
		if (cardT > 0 && (cardT -= dt) <= 0) $('storyCard').hidden = true;
		if (talk.t > 0 ? (talk.t -= dt) <= 0 : talk.list.length || after) nextLine();
		mins += min; if (mins >= DAY) { mins = 0; const v = tribute(); if (v) { S.cash += v; toast(`👑 상납금 +${fmt(v)}`); c.save(); } }
		if (!M) return ''; const p = P(); if (p.dead) { fail('쓰러졌어요'); return ''; }
		const s = M.m.steps[M.k]; M.t += dt; if (M.limit && M.t > M.limit) { if (s.boom) for (const q of M.q.list) if (dist(q) < 400) c.blast(new V3(q.x, c.groundY(q.x, q.z) + .5, q.z)); fail(s.boom ? '폭탄이 터졌어요' : '시간이 다 됐어요'); return ''; }
		const r = STEPS[s.t].tick(s, M.q, dt); if (!M) return ''; if (r === true) { next(); return ''; }
		for (const n of tagged) c.tag('story' + n.boss.who, { text: `👑 ${WHO[n.boss.who][1]}`, color: WHO[n.boss.who][2], x: n.pos.x, y: n.pos.y + 2.05, z: n.pos.z, range: 90 });
		return r || '';
	}
	const left = () => M?.limit ? Math.max(0, Math.ceil(M.limit - M.t)) : null;
	const line = () => { if (!M) return ''; const s = M.m.steps[M.k], f = STEPS[s.t].line, l = left(); return (f ? f(s, M.q) : s.text) + (l == null ? '' : ` · ⏱ ${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}`); };

	// ---------------------------------------------------------------- phone page
	function app() {
		const n = done(), sc = c.phonePage('📖 스토리', n >= MISSIONS.length ? '도시의 주인이 됐어요! 미션을 눌러 다시 할 수 있어요 (보상 20%).' : `제${MISSIONS[n].ch + 1}장 「${CHAPTERS[MISSIONS[n].ch]}」 · ${n}/${MISSIONS.length} 완료. 가진 돈과 물건은 그대로 두고 이어서 할 수 있어요.`);
		const head = t => { const h = document.createElement('div'); h.className = 'shopHead'; h.textContent = t; sc.append(h); };
		if (tribute()) { const q = document.createElement('p'); q.textContent = `👑 내 편이 된 조직이 24분마다 ${fmt(tribute())}을 보내와요.`; sc.append(q); }
		if (M) {
			head('지금 하는 미션'); c.phoneBtn(sc, M.m.title, line(), null, true, () => c.closePhone());
			let armed = false; const b = c.phoneBtn(sc, '미션 그만두기', '처음부터 다시 할 수 있어요', null, true, () => { if (!armed) { armed = true; b.querySelector('em').textContent = '한 번 더!'; return; } stop(); toast('미션을 그만뒀어요'); app(); });
		} else if (n < MISSIONS.length) { head('이어서 하기'); const m = MISSIONS[n], b = c.phoneBtn(sc, `▶ ${n + 1}. ${m.title}`, `${m.brief} · 보상 ${fmt(m.pay)}${gift(m)}`, null, true, () => { if (begin(n)) c.closePhone(); }); b.querySelector('em').textContent = again?.i === n ? '다시 도전' : '시작'; b.style.borderColor = '#e7ca79'; }
		CHAPTERS.forEach((t, ch) => {
			const list = MISSIONS.map((m, i) => [m, i]).filter(([m]) => m.ch === ch), first = list[0][1]; if (first > n) { if (first === MISSIONS.findIndex((m, i) => i > n && m.ch !== MISSIONS[Math.min(n, MISSIONS.length - 1)].ch)) head(`🔒 제${ch + 1}장 ${t}`); return; }
			head(`제${ch + 1}장 ${t}`);
			for (const [m, i] of list) { const ok = i < n, b = c.phoneBtn(sc, `${ok ? '✅' : i === n ? '▶' : '🔒'} ${i + 1}. ${i <= n ? m.title : '???'}`, i <= n ? m.brief : '앞 미션을 먼저 끝내세요', null, i <= n && !M, () => { if (begin(i, ok)) c.closePhone(); }); b.querySelector('em').textContent = ok ? '다시' : ''; }
		});
	}
	const gift = m => { const g = m.give || {}; return [g.car && c.carName(g.car), g.gun && c.gunName(g.gun), g.title && '칭호'].filter(Boolean).map(t => ' + ' + t).join(''); };

	return {
		MISSIONS, begin, stop: () => { if (M) stop(); }, app, update, line, fail,
		get on() { return !!M; }, get limited() { return !!M?.limit; }, get title() { return M ? `제${M.m.ch + 1}장 · ${M.m.title}` : ''; },
		icons: () => M ? STEPS[M.m.steps[M.k].t].icons(M.m.steps[M.k], M.q).map(q => ({ x: q.x, z: q.z, col: q.col || '#ffc83a', r: q.r || 9, label: q.r === 6 ? '' : '미션' })) : [],
		// a fight that belongs to a mission is nobody's crime, unless the police are part of the mission
		quiet() { if (!M) return false; const s = M.m.steps[M.k]; if (s.t === 'wreck') return dist(M.car.pos) < 120; return s.t === 'fight' && !!M.q.men && dist(M.q.to) < 90; },
		beat: g => done() >= GANG_OF[g], count: done, get finished() { return done() >= MISSIONS.length; }, tribute,
	};
}
