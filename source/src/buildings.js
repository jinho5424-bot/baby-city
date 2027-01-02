// Every building in town can be entered, on every floor: one floor at a time is built on the way in, from the building's size and
// what floorplan.js says is there, with stairs up to the roof and a lift in the taller ones.
// Doors and roof exits come from world.buildings (world.js). Furniture is in pieces.js, the shell of the rooms and what hangs on the
// walls in interior.js; the plain pieces here and in upstairs.js only stand in while the real models are being fetched.
import * as THREE from 'three';
import * as T from './tex.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import { world, groundY } from './world.js';
import { plan, seedOf } from './floorplan.js';
import { PIECES_UP, TRADES_UP } from './upstairs.js';
import { CX, FURN } from './home.js';
import { kit, mat, box, slab, cyl, turned, place, have, need, tidy, free, openSurfaces, wallMat, wallGeo, boxUV, curtain } from './roomkit.js';
import { PIECES as REAL, pieceKit, ready, modelsOf } from './pieces.js';
import { vaultOf } from './vault.js';
import { robbable } from './robbery.js';
import { STYLE, EDGE, ITEMS, FEW, BACK, BESIDE, styleModels, lampsOf, fittings, shell, trim, decorate, fixtures, dressWindow } from './interior.js';
import { HALLS } from './halls.js';
import { SCHOOL_ROOMS, schoolFloor, schoolGym } from './schoolrooms.js';
import { academySpec, roomy, LESSON } from './academy.js';
import { SERVICE, createServices } from './services.js';
import { ready as moving } from './motion.js';
import { columnsIn, hall, lampsAt } from './bankhall.js';
import { SHOW, AISLES, show, row, photo, books, lying } from './goods.js';

const V3 = THREE.Vector3, M4 = new THREE.Matrix4();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LOOK = ['red', 'blue', 'cloth', 'green', 'gold', 'white'];

// ---------------------------------------------------------------- shop and workplace pieces (same shape as FURN entries)
const goods = (k, w, y, z, n, h = .16) => { for (let i = 0; i < n; i++) k.add(LOOK[(i * 5 + Math.round(y * 10)) % 6], new THREE.BoxGeometry(w / n * .8, h + (i % 3) * .03, .2), -w / 2 + w / n * (i + .5), y + h / 2, z); };
const PIECES = {
	goods: { w: 2, d: .8, h: 1.5, make: () => { const k = kit().add('white', box(2, 1.5, .06), 0, .75, 0); for (let i = 0; i < 4; i++) { k.add('metal', box(2, .03, .74, .01), 0, .12 + i * .37, 0); for (const s of [-.2, .2]) goods(k, 1.9, .14 + i * .37, s, 9); } return k; } },
	clothes: { w: 1.8, d: .6, h: 1.5, make: () => { const k = kit().add('metal', cyl(.018, .018, 1.7, 8), 0, 1.5, 0, 0, 0, Math.PI / 2); for (const s of [-1, 1]) k.add('metal', cyl(.018, .018, 1.5, 8), s * .85, .75, 0).add('black', box(.05, .04, .56), s * .85, .02, 0); for (let i = 0; i < 14; i++) k.add(LOOK[(i * 7) % 6], box(.05, .8 + (i % 3) * .08, .42, .02), -.75 + i * .115, 1.04, 0); return k; } },
	crates: { w: 1.5, d: 1.5, h: 1.45, make: () => { const k = kit().add('dark', box(1.5, .12, 1.5), 0, .06, 0); for (const [x, y, z, s] of [[-.36, .46, -.36, .68], [.36, .46, -.34, .68], [-.34, .46, .36, .68], [.37, .42, .36, .6], [-.1, 1.12, -.1, .64]]) k.add('wood', box(s, s, s, .02), x, y, z).add('dark', box(s + .02, .07, s + .02, .01), x, y, z); return k; } },
	rackwall: { w: 2.6, d: 1, h: 3, make: () => { const k = kit(); for (const x of [-1.27, 1.27]) for (const z of [-.45, .45]) k.add('blue', box(.08, 3, .08, .01), x, 1.5, z); for (let i = 0; i < 3; i++) { k.add('red', box(2.6, .1, 1, .01), 0, .25 + i * 1.1, 0); for (let j = 0; j < 3; j++) k.add(j % 2 ? 'cloth' : 'wood', box(.7, .5 + (i + j) % 2 * .15, .8, .02), -.84 + j * .84, .6 + i * 1.1, 0); } return k; } },
	workbench: { w: 2.2, d: .8, h: .95, make: () => { const k = kit().add('wood', box(2.2, .08, .8), 0, .9, 0).add('red', box(.7, .7, .7), -.65, .5, 0).add('metal', box(.3, .16, .2), .7, 1.02, 0).add('black', box(.4, .1, .22), .1, .99, .1); for (const x of [.2, 1]) for (const z of [-.32, .32]) k.add('metal', box(.07, .86, .07), x, .43, z); for (let i = 0; i < 4; i++) k.add('metal', box(.62, .02, .02), -.65, .26 + i * .17, .36); return k; } },
	seats: { w: 2.4, d: .7, h: .95, make: () => { const k = kit(); for (let i = 0; i < 4; i++) k.add('red', box(.52, .1, .5, .04), -.9 + i * .6, .45, .05).add('red', box(.52, .62, .1, .04), -.9 + i * .6, .74, .28).add('black', box(.05, .5, .5), -1.2 + i * .6, .38, .08); return k.add('black', box(.05, .5, .5), 1.2, .38, .08); } },
	pew: { w: 2.6, d: .6, h: .9, make: () => { const k = kit().add('dark', box(2.6, .06, .42), 0, .45, 0).add('dark', box(2.6, .5, .05), 0, .7, .22); for (const s of [-1, 1]) k.add('dark', box(.06, .9, .5), s * 1.27, .45, .02); return k; } },
	schooldesk: { w: .8, d: 1.1, h: .75, make: () => { const k = kit().add('wood', box(.75, .04, .5), 0, .73, -.2).add('wood', box(.42, .04, .4), 0, .44, .28).add('wood', box(.42, .35, .03), 0, .7, .46); for (const x of [-.33, .33]) for (const z of [-.4, 0]) k.add('metal', cyl(.014, .014, .72, 6), x, .36, z); for (const x of [-.18, .18]) for (const z of [.12, .44]) k.add('metal', cyl(.012, .012, .44, 6), x, .22, z); return k; } },
	hospitalbed: { w: 1.1, d: 2.1, h: .8, make: () => { const k = kit().add('metal', box(1, .06, 2), 0, .5, 0).add('white', box(.95, .16, 1.95, .06), 0, .61, 0).add('blue', box(.97, .05, 1.2, .02), 0, .7, .35).add('white', box(.55, .1, .34, .05), 0, .73, -.75).add('metal', cyl(.014, .014, 1.8, 6), .5, .95, -.95).add('glass', box(.14, .22, .06), .5, 1.7, -.9); for (const x of [-.45, .45]) for (const z of [-.9, .9]) k.add('metal', cyl(.02, .02, .5, 6), x, .25, z); return k; } },
	barberchair: { w: .8, d: 1, h: 1.2, make: () => kit().add('metal', cyl(.28, .3, .05, 20), 0, .03, 0).add('metal', cyl(.05, .05, .45, 10), 0, .25, 0).add('red', box(.6, .14, .6, .05), 0, .52, 0).add('red', box(.56, .7, .12, .05), 0, .9, .3).add('black', box(.08, .06, .5), -.33, .72, .02).add('black', box(.08, .06, .5), .33, .72, .02) },
	hay: { w: 1.4, d: .8, h: 1.3, make: () => kit().add('gold', box(1.4, .62, .8, .06), 0, .32, 0).add('gold', box(1.1, .6, .7, .06), .1, .94, 0) },
	mailboxes: { w: 1.6, d: .35, h: 1.7, make: () => { const k = kit().add('metal', box(1.6, 1.2, .3), 0, 1.1, 0).add('black', box(1.5, .5, .2), 0, .25, 0); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) k.add('white', box(.28, .25, .02, .004), -.62 + i * .31, .66 + j * .29, .155); return k; } },
};
const DEF = { ...FURN, ...PIECES, ...PIECES_UP };
for (const n in REAL) if (REAL[n].w) { const { w, d, h, solid } = REAL[n]; DEF[n] = { ...DEF[n], w, d, h, solid }; }
for (const n of ['loungeset', 'classicset', 'lounge', 'classic', 'classicchair']) DEF[n].use = 'rest';

// ---------------------------------------------------------------- what each trade looks like: floor, walls, pieces, service at the counter
const S_ = (floor, wall, items, serve = null, o = {}) => ({ floor, wall, items, serve, ...o });
const TRADES = {
	retail: S_('tile', '#e9e7e0', ['goods', 'goods', 'goods', 'fridge'], 'store'),
	lookout: S_('tile', '#e9ebea', ['plant', 'cafeset', 'plant'], null, { h: 4, own: 'lookout', mid: 8.25, up: '전망대 엘리베이터' }),
	shop: S_('tile', '#e4dfd2', ['goods', 'shelf', 'goods', 'plant']),
	food: S_('wood', '#d8c09a', ['table', 'table', 'plant', 'table'], 'food'),
	cafe: S_('wood', '#cdb9a0', ['table', 'coffee', 'table', 'plant'], 'food'),
	clothes: S_('wood', '#efeae2', ['clothes', 'clothes', 'plant', 'clothes'], 'clothes'),
	barber: S_('tile', '#dfe4e4', ['barberchair', 'barberchair', 'plant'], 'barber'),
	play: S_('rug', '#2f2a48', ['arcade', 'arcade', 'chair', 'arcade'], 'arcade', { neon: 1 }),
	pool: S_('rug', '#2f4a3c', ['pool', 'chair', 'pool'], null),
	club: S_('rug', '#3a2338', ['sofa', 'coffee', 'piano', 'sofa'], null, { neon: 1 }),
	pc: S_('rug', '#2a3140', ['desk', 'desk', 'desk'], null, { neon: 1 }),
	gym: S_('rug', '#5a5f66', ['bench', 'bench', 'plant', 'bench']),
	bank: S_('tile', '#efe5d0', ['sofa', 'plant', 'desk', 'plant'], 'bank', { h: 6.6, grand: 1, floorColor: 0xf6ecda }),
	broker: S_('tile', '#dfe3e8', ['desk', 'plant', 'desk'], 'stock'),
	gem: S_('tile', '#e9dfd0', ['gemcase', 'plant', 'gemcase']),
	medical: S_('tile', '#e8f0f0', ['hospitalbed', 'plant', 'hospitalbed', 'chair'], 'medical'),
	hotel: S_('tile', '#d9c6a0', ['sofa', 'plant', 'coffee', 'chair'], 'hotel'),
	civil: S_('tile', '#e8e6df', ['waitrow', 'waitrow', 'roundtable'], 'civil', { ceil: 'grid', dado: ['wood', 1, '#b98c62'], decor: ['board', 'poster', 'clock'], blind: 1, edge: ['waitrow', 'copier', 'bigplant', 'cabinet', 'cooler', 'waitrow'] }),
	police: S_('tile', '#dfe4ea', ['waitrow', 'desk', 'desk'], 'police', { ceil: 'grid', dado: ['paint', 1.05, '#2f4a78'], decor: ['board', 'poster', 'clock'], blind: 1, edge: ['cabinet', 'lockers', 'waitrow', 'copier', 'cooler'] }),
	fire: S_('concrete', '#d8d4cc', ['workbench', 'bench2'], 'fire', { h: 4.4, ceil: 'raw', dado: ['paint', 1.2, '#a8322a'], decor: ['board', 'clock'], edge: ['lockers', 'lockers', 'toolwall', 'lockers', 'rackwall'] }),
	post: S_('tile', '#efeae0', ['waitrow', 'crates', 'waitrow'], 'post', { ceil: 'grid', dado: ['paint', 1, '#c9442e'], decor: ['poster', 'board', 'clock'], blind: 1, edge: ['mailboxes', 'waitrow', 'cabinet', 'bigplant', 'mailboxes'] }),
	guns: S_('wood', '#5b5a54', ['shelf', 'crates', 'goods'], 'guns'),
	dealer: S_('tile', '#e8e8e6', ['plant', 'sofa'], 'cars', { cars: ['yunseul', 'mir'], h: 4 }),
	workshop: S_('concrete', '#9aa0a2', ['workbench', 'crates', 'rackwall', 'workbench'], null, { h: 4.8 }),
	depot: S_('concrete', '#8f979a', ['rackwall', 'crates', 'rackwall', 'crates'], null, { h: 5.4 }),
	office: S_('rug', '#dfe2e4', ['desk', 'desk', 'shelf', 'plant']),
	library: S_('wood', '#d9cdb8', ['shelf', 'shelf', 'table', 'shelf']),
	gallery: S_('wood', '#f1efea', ['coffee', 'plant'], null, { art: 1 }),
	cinema: S_('rug', '#7a464c', ['seats'], null, { screen: 1, h: 4.6, noLane: 1 }),
	school: S_('wood', '#e6e3d2', ['schooldesk'], null, { board: 1 }),
	church: S_('wood', '#efe8da', ['pew'], null, { h: 5.6, cross: 1 }),
	house: S_('wood', '#e6dcc8', ['sofa', 'tv', 'table', 'shelf', 'kitchen', 'plant', 'bed', 'lamp'], null, { nobody: 1 }),
	lobby: S_('tile', '#d9d6cd', ['mailboxes', 'sofa', 'plant', 'plant'], null, { sparse: 1 }),
	barn: S_('concrete', '#8a5a3c', ['hay', 'crates', 'hay', 'workbench'], null, { h: 4.4, nobody: 1 }),
	stadium: S_('concrete', '#d3d5d1', ['cafeset', 'roundtable'], 'food', { h: 3.9, own: 'arena', wide: 24 }),
	changing: S_('tile', '#dfe3e6', [], null, { own: 'locker', nobody: 1, solid: 1, floorColor: 0xc3c9cd, h: 3.1 }),
	lighthouse: S_('wood', '#f0ece4', [], null, { nobody: 1, h: 3.1, own: 'keeper', mid: 1.75, up: '등탑 계단 · 전망대' }),
};
Object.assign(TRADES, TRADES_UP, SCHOOL_ROOMS); const SAGE = 'dye:#b7c4a2';
for (const n in TRADES) Object.assign(TRADES[n], STYLE[n], ITEMS[n] && !TRADES[n].cells ? { items: ITEMS[n] } : null, { edge: TRADES[n].cells ? null : EDGE[n] || TRADES[n].edge, back: BACK[n], beside: BESIDE[n] });
const modelsFor = R => [...modelsOf([...R.items || [], ...R.edge || [], ...R.cells || [], R.hall, R.back, R.beside].filter(Boolean)), ...styleModels(R)];
const BY_NAME = {
	retail: ['PX', '구멍가게', '기념품', '치즈 가게', '편의점', '마트', 'MARKET', '백화점'], cafe: ['전통 찻집', '한옥 카페', '궁궐 찻집', '카페', '빵집'], food: ['병영식당', '한정식', '레스토랑', '스시', '핫도그', '치킨집', '피자', '버거', '국밥집', '중국집', '분식', '횟집', '고깃집', '수산시장'],
	clothes: ['옷가게', '의류'], barber: ['BARBER', '미용실'], play: ['오락실', '볼링장'], pool: ['당구장'], club: ['노래방', '클럽', '카지노'], pc: ['PC방'], gym: ['헬스장'], bank: ['은행'], broker: ['증권사'], gem: ['보석상'],
	medical: ['의무대', '피부과', 'HARBOR HOSPITAL', 'CLINIC', '약국'], hotel: ['모텔', '그랜드 호텔', '하버 호텔', '오션 호텔', '호텔 로비'], guns: ['HARBOR RANGE'], dealer: ['HARBOR MOTORS'], workshop: ['레이싱 센터', 'AUTO SERVICE', '정비창', '선박 정비소', 'PARTS', '제철소'],
	depot: ['WAREHOUSE', 'DEPOT', '공장', '물류센터'], office: ['사령부', '마을회관', '관제소', '항만 사무소', '산림 관리소', '응애대학교 본관', '경찰서', '소방서', '우체국', '구청'], library: ['도서관', '서점'], gallery: ['응애궁 정전', '응애궁 침전', '미술관'], cinema: ['극장', '영화관'], school: ['응애 고등학교'],
};
const tradeOf = {}; for (const k in BY_NAME) for (const n of BY_NAME[k]) tradeOf[n] = k;
const trade = b => b.school ? plan(b)[0].kind : b.trade || (b.type === 'shop' ? tradeOf[b.name] || 'shop' : b.type);
const SERVE = { store: '물건 고르기', food: '주문하기', clothes: '옷 고르기', barber: '머리·타투 하기', arcade: '게임하기', bank: '은행 업무 보기', stock: '주식 거래', medical: '치료 받기', hotel: '객실 잡기', guns: '무기 보기', cars: '차량 구매 상담', civil: '민원 보기', police: '경찰관과 이야기하기', fire: '소방관과 이야기하기', post: '우편 업무 보기' };
const USABLE = { sofa: '앉아서 쉬기', chair: '앉아서 쉬기', tv: 'TV 켜기·끄기', bench: '운동하기', mic: '노래하기', piano: '연주하기', loungeset: '앉아서 쉬기', classicset: '앉아서 쉬기', lounge: '앉아서 쉬기', classic: '앉아서 쉬기', classicchair: '앉아서 쉬기' };
// [what the prompt says, what it does (home.js: use)]; the last word 'home' = only where somebody lives
const HANDY = {
	bed: ['누워서 쉬기', 'nap'], kingbed: ['누워서 쉬기', 'nap'], bunk: ['누워서 쉬기', 'nap'], hospitalbed: ['누워서 쉬기', 'nap'], bench2: ['앉아서 쉬기', 'rest'], waitrow: ['앉아서 기다리기', 'rest'],
	treadmill: ['러닝머신 달리기', 'gym'], sandbag: ['샌드백 치기', 'gym'], shelf: ['책 꺼내 보기', 'read'], bookwall: ['책 꺼내 보기', 'read'], bookaisle: ['책 꺼내 보기', 'read'], carrel: ['공부하기', 'read'],
	desk: ['컴퓨터 쓰기', 'pc'], steeldesk: ['컴퓨터 쓰기', 'pc'], officepod: ['컴퓨터 쓰기', 'pc'], gamedesk: ['게임하기', 'play'], arcade: ['게임하기', 'play'], vending: ['자판기 음료 뽑기 · $2', 'vend'], cooler: ['물 마시기', 'water'],
	toilet: ['물 내리기', 'flush'], pool: ['당구 한 판 치기', 'billiards'], copier: ['복사하기', 'copy'], whiteboard: ['낙서하기', 'draw'], labtable: ['실험하기', 'lab'], mailboxes: ['우편함 열어 보기', 'mail'], tvwall: ['TV 켜기·끄기', 'tv'],
	barberset: ['머리·타투 하기', 'barber'], barberchair: ['머리·타투 하기', 'barber'], dentalchair: ['치료 받기', 'medical'], clothes: ['옷 고르기', 'clothes'], wallwear: ['옷 고르기', 'clothes'], bar: ['음료와 안주 주문하기', 'bar'], buffet: ['음식 담기', 'food'], highbar: ['앉아서 쉬기', 'rest'], cafeset: ['앉아서 쉬기', 'rest'],
	fridge: ['냉장고 열기', 'fridge', 'home'], kitchen: ['요리하기', 'cook', 'home'],
};
const FACE = new Set(['sofa', 'chair', 'lounge', 'loungeset', 'classicset', 'desk', 'steeldesk', 'gunwall', 'tvwall', 'washers', 'fridge', 'arcade', 'gamedesk']); // turned towards the aisle where that fits

const WALL = .4; // between the street and the room, as in doors.js
const HALL = 1.08, GAP = 1.1; // corridor floors: half the width of the corridor, and the doorways
export function createBuildings(ctx, home) {
	const { game, S, pressed, toast, scene } = ctx;
	let room = null, soon = null; const services = createServices(ctx);

	const enter = (b, fromRoof = false) => { ctx.doors?.drop(); build(b, fromRoof ? plan(b).length : 1, fromRoof ? 'stair' : 'door'); };
	function goFloor(n, at) { const b = room.b; ctx.scene.remove(room.group); dispose(); build(b, n, at); }
	// at: where the player arrives ('door', 'stair' or 'lift')
	function build(b, n0, at) { const it = make(b, n0, at); let q; do q = it.next(); while (!q.done); ctx.openZone(q.value); }
	// the room in steps, so that it can be put up while the player walks towards the door (doors.js). ahead: wait for the real furniture
	function* make(b, n0, at, ahead = false) {
		const floors = plan(b), N = floors.length; n0 = clamp(n0, 1, N);
		const seed = seedOf(b, n0), up = n0 > 1; let spec = floors[n0 - 1]; const X = up && b.up ? b.up[0] : b.x1 - b.x0, Z = up && b.up ? b.up[1] : b.z1 - b.z0; // b.up: how large the floors above the shop are
		let kind = up ? (spec.piano ? 'music' : spec.kind) : trade(b); const svc = up ? spec.svc : b.svc, ac = (up ? spec.ac : b.ac) || 'math'; if (kind === 'academy') { if (roomy(X - .8, up)) spec = { ...spec, ...academySpec(ac, up) }; else kind = 'academysmall'; }
		const R = TRADES[kind], along = b.front < 2, slim = b.upper && n0 > b.upper.from ? b.upper.inset * 2 : 0;
		const low = v => v > 5.9 ? Math.min(7, v) : 7, w = clamp((along ? X : Z) - .8 - slim, 7, R.grand ? 28 : R.wide || 20), d = clamp((along ? Z : X) - .8 - slim, low((along ? Z : X) - .8 - slim), R.grand ? 20 : R.deep || 14), h = !up && vaultOf(b) ? Math.max(R.h || 0, 4.4) : Math.min(R.h || 3.2, b.school?.gym || 99);
		const g = new THREE.Group(), k = kit(), solids = [], objs = [], own = [];
		room = { b, kind, R, svc: kind.startsWith('academy') ? 'hagwon' : svc, ac, w, d, h, group: g, objs, own, cars: [], people: [], staff: null, n: n0, N, stair: R.mid ? { x: CX, z: d / 2 - R.mid } : { x: CX + w / 2 - 1.2, z: d / 2 }, lift: N > 3 ? { x: CX + w / 2 - 2.75, z: d / 2 } : null, counter: null, stale: true };
		openSurfaces(); const guests = room.crowd = new THREE.Group(); g.add(guests); // whoever stands in it moves with the room
		const wallC = new THREE.Color(R.walls ? R.walls[seed % R.walls.length] : R.wall).multiplyScalar(R.neon ? 4 : R.dim ? 3.6 : 1), wm = wallMat(wallC); own.push(wm);
		for (const [x0, z0, x1, z1] of [[-w / 2 - .5, -d / 2 - .5, w / 2 + .5, -d / 2], [-w / 2 - .5, d / 2, w / 2 + .5, d / 2 + .5], [-w / 2 - .5, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2 + .5, d / 2]]) solids.push({ x0: CX + x0, z0, x1: CX + x1, z1, h: 9, kind: 'building' });
		// front: door in the middle, daylight through the windows beside it
		const kd = kit(), dpanes = []; // the street door from inside: taken away while the real one stands open
		const gm = ctx.cityView.mat, panes = [], FR = R.curtain || R.nobody ? 'white' : 'black';
		const tallGlass = up && N > 9, frontLow = tallGlass ? .38 : .8, zf = -d / 2; // office towers are glazed from knee height to the ceiling
		const pane = (x, y, pw, ph, n) => {
			panes.push(MD.xf(new THREE.PlaneGeometry(pw, ph), [x, y, zf + .012], [0, 0, 0]));
			for (const [a, c, W, H] of [[0, ph / 2, pw + .12, .06], [0, -ph / 2, pw + .12, .06], [-pw / 2, 0, .06, ph], [pw / 2, 0, .06, ph], [0, 0, .035, ph]]) k.add(FR, box(W, H, .08, .006), x + a, y + c, zf + .035);
			k.add(R.dado?.[0] === 'wood' ? 'dark' : 'marble', box(pw + .2, .035, .13, .006), x, y - ph / 2 - .035, zf + .065); dressWindow(k, R, x, y, pw, ph, zf, n);
		};
		const big = R.grand && !up, arch = !up && b.deep, SHUT = big ? 2.4 : arch ? 2.1 : 1.66, TOP = big ? 3.1 : arch ? 2.9 : 2.32, hw = big ? 1.18 : .8, lift = TOP - 2.32, BAR = big ? 'gold' : 'metal', POST = big ? 'gold' : 'black'; // the opening of the street door in the front wall; its leaves
		if (R.grand) { for (const s of [-1, 1]) for (let x = 3, n = 0; x + 1 < w / 2; x += 3.2, n++) pane(s * x, 2.9, 1.8, 3.9, n); }
		else if (!R.solid) for (const s of [-1, 1]) for (let x = 1.9, n = 0; x + .8 < w / 2; x += 1.9, n++) if (tallGlass) pane(s * x, 1.65, 1.78, 2.5, n); else pane(s * x, 1.65, 1.5, 1.6, n);
		if (up) pane(0, 1.65, tallGlass ? 1.9 : 1.5, tallGlass ? 2.5 : 1.6, 1);
		else if (!arch) { // glass double door with long handles, a mat inside
			for (const s of [-1, 1]) {
				dpanes.push(MD.xf(new THREE.PlaneGeometry(hw - .1, 2 + lift), [s * hw / 2, 1.12 + lift / 2, zf + .03], [0, 0, 0])); k.add(POST, box(.07, 2.3 + lift, .12, .008), s * (hw + .02), 1.15 + lift / 2, zf + .06);
				for (const [a, c, W, H] of [[0, 1.02 + lift / 2, hw - .04, .07], [0, -1.02 - lift / 2, hw - .04, .13], [.04 - hw / 2, 0, .055, 2.1 + lift], [hw / 2 - .04, 0, .055, 2.1 + lift]]) kd.add(BAR, box(W, H, .045, .006), s * hw / 2 + a, 1.12 + lift / 2 + c, zf + .05);
				kd.add('chrome', cyl(.014, .014, .62, 12), s * .1, 1.1, zf + .13); for (const c of [-.24, .24]) kd.add('chrome', cyl(.008, .008, .06, 8), s * .1, 1.1 + c, zf + .1, Math.PI / 2);
				kd.add(BAR, box(.2, .07, .06, .01), s * .5, 2.12 + lift, zf + .1);
			}
			kd.add('black', slab(SHUT, TOP, .02), 0, TOP / 2, zf - .02);
			k.add(POST, box(hw * 2 + .11, .1, .12, .008), 0, 2.3 + lift, zf + .06).add('rubber', box(1.7, .014, 1.05, .006), 0, .008, zf + .72); for (let i = 0; i < 20; i++) k.add('leather', slab(1.6, .004, .022), 0, .016, zf + .24 + i * .05);
		}
		const nave = !up && b.deep ? { hw: 1.75, h: 3.4, z: b.deep - .3 } : null; // the foot of the bell tower, between the street door and the nave
		if (nave) {
			const zo = zf - WALL - nave.z, L = nave.z + WALL, S = 'gloss:#e4dccb', Q = SHUT / 2, side = nave.hw - Q;
			for (const s of [-1, 1]) {
				k.add(S, box(.1, nave.h, L - WALL + .05, .004), s * (nave.hw + .05), nave.h / 2, zo + (L - WALL) / 2).add(S, box(side, nave.h, WALL + .06, .004), s * (Q + side / 2), nave.h / 2, zf - WALL / 2 - .05).add(S, box(nave.hw - .84, nave.h, .06, .004), s * (nave.hw + .84) / 2, nave.h / 2, zo - .03);
				k.add('dark', box(.1, TOP + .05, .14, .008), s * (Q + .05), (TOP + .05) / 2, zf + .05).add('dark', box(.05, .9, L - WALL - .1, .006), s * (nave.hw - .025), .45, zo + (L - WALL) / 2).add('wood', box(.08, .05, L - WALL - .1, .01), s * (nave.hw - .04), .92, zo + (L - WALL) / 2);
				k.add('black', cyl(.012, .012, .2, 8), s * (nave.hw - .1), 2.05, zo + 1.6, 0, 0, Math.PI / 2).add('gold', cyl(.07, .05, .05, 14), s * (nave.hw - .2), 2.07, zo + 1.6).add('lamp', new THREE.SphereGeometry(.085, 12, 10), s * (nave.hw - .2), 2.19, zo + 1.6);
			}
			k.add(S, box(Q * 2, nave.h - TOP, WALL + .06, .004), 0, (nave.h + TOP) / 2, zf - WALL / 2 - .05).add(S, box(1.68, nave.h - 2.33, .06, .004), 0, (nave.h + 2.33) / 2, zo - .03).add('white', slab(nave.hw * 2 + .1, .08, L), 0, nave.h + .04, zo + L / 2).add('dark', box(Q * 2 + .3, .1, .14, .008), 0, TOP + .05, zf + .05);
			k.add('marble', slab(nave.hw * 2, .02, L + .02), 0, -.004, zo + L / 2).add('dye:#7a1f2a', slab(1.3, .006, L - .5), 0, .01, zo + L / 2 + .1);
			for (const z of [1.1, 2.5]) k.add('dark', box(nave.hw * 2, .16, .16, .01), 0, nave.h - .08, zo + z); // beams, and the rope of the bell coming down between them
			k.add('dye:#cbb58a', cyl(.016, .016, 2.1, 8), 1.05, nave.h - 1.05, zo + 1.8).add('dye:#7a1f2a', cyl(.028, .024, .42, 10), 1.05, nave.h - 2.1, zo + 1.8).add('black', cyl(.09, .09, .03, 18), 1.05, nave.h - .17, zo + 1.8);
			k.add('wood', box(.34, .05, 1.2, .01), -nave.hw + .24, .45, zo + 2.3).add('dark', box(.3, .42, .06, .01), -nave.hw + .24, .22, zo + 1.8).add('dark', box(.3, .42, .06, .01), -nave.hw + .24, .22, zo + 2.8); // a bench
			for (const s of [-1, 1]) { // the street door from inside: two wooden leaves with iron bands
				kd.add('dark', box(.82, 2.3, .07, .008), s * .415, 1.16, zo - .02); for (const y of [.62, 1.65]) kd.add('wood', box(.58, y < 1 ? .8 : .95, .02, .01), s * .415, y, zo + .022); for (const y of [.35, 1.95]) kd.add('black', box(.7, .05, .014, .004), s * .47, y, zo + .036);
				kd.add('black', new THREE.TorusGeometry(.055, .009, 8, 20), s * .1, 1.08, zo + .05);
			}
		}
		room.views = [...panes, ...dpanes].map(q => { q.computeBoundingBox(); const b = q.boundingBox; return [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, -d / 2 + .05, b.max.x - b.min.x, b.max.y - b.min.y]; }); const view = L => { const o = new THREE.Mesh(MD.merge(L), gm); o.position.x = CX; return o; }; if (panes.length) g.add(view(panes));
		if (!up) { const q = room.shut = kd.build(); q.position.x = CX; q.children.forEach(o => { o.castShadow = false; }); if (dpanes.length) { const v = view(dpanes); v.position.x = 0; q.add(v); } g.add(q); }
		yield;
		// stairs to the roof, back right
		const sx = w / 2 - 1.2, zb = d / 2; if (!R.mid) k.add('gloss:#8b9296', box(1.08, 2.13, .05, .006), sx, 1.07, zb - .03).add('glass', slab(.2, .6, .01), sx + .25, 1.55, zb - .058).add('black', slab(.2, .6, .004), sx + .25, 1.55, zb - .0565).add('metal', box(.26, .66, .012, .004), sx + .25, 1.55, zb - .056).add('chrome', box(.13, .025, .02, .006), sx - .4, 1.04, zb - .1).add('chrome', box(.05, .15, .012, .004), sx - .45, 1.04, zb - .062).add('chrome', slab(1, .22, .004), sx, .16, zb - .057).add('metal', box(.24, .06, .05, .01), sx + .3, 2.02, zb - .08);
		if (!R.mid) for (const s of [-1, 1]) k.add('gloss:#5b6166', box(.08, 2.2, .12, .006), sx + s * .58, 1.1, zb - .05); if (!R.mid) k.add('gloss:#5b6166', box(1.24, .08, .12, .006), sx, 2.19, zb - .05);
		if (room.lift) { // lift doors beside the stairs
			const lx = sx - 1.55; for (const s of [-1, 1]) k.add('metal', slab(.53, 2.1, .02), lx + s * .268, 1.05, zb - .02).add('metal', box(.1, 2.2, .12, .006), lx + s * .6, 1.1, zb - .05); k.add('metal', box(1.3, .12, .12, .006), lx, 2.16, zb - .05).add('black', box(.34, .13, .03, .006), lx, 2.32, zb - .015).add('screen', slab(.26, .07, .004), lx, 2.32, zb - .032).add('metal', slab(1.1, .01, .1), lx, .006, zb - .05);
			k.add('metal', box(.1, .26, .016, .004), lx - .77, 1.15, zb - .01); for (const y of [1.2, 1.1]) k.add('chrome', cyl(.022, .022, .008, 16), lx - .77, y, zb - .022, Math.PI / 2).add('lamp', cyl(.012, .012, .004, 12), lx - .77, y, zb - .027, Math.PI / 2);
		}
		const sign = (t, x, y, z, sw, bg, fg2, ry = Math.PI) => { const tx = T.signTexture(t, bg, fg2), m = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .8, roughness: .5 }), o = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), m); own.push(m); m.userData.tex = tx; o.position.set(CX + x, y, z); o.rotation.y = ry; g.add(o); };
		sign(R.up || (N === 1 ? '계단 · 옥상' : `계단 · ${n0}층`), R.mid ? 0 : sx, 2.45, d / 2 - .02 - (R.mid ? R.mid + .13 : 0), 1.4, '#0b3a1c', '#d8ffe4'); if (!up) sign('출구', 0, 2.55 + lift, -d / 2 + .02, .9, '#0b3a1c', '#d8ffe4', 0);
		yield; // counter with a member of staff behind it, back left
		const later = [];
		const taken = [[-.8, -d / 2, .8, d / 2 - 2.4], [0, d / 2 - 2.4, w / 2, d / 2], [-1.2, -d / 2, 1.2, -d / 2 + 1.8]]; if (R.noLane) taken.shift(); if (up) taken.pop();
		if (room.lift) taken.push([sx - 2.4, d / 2 - 2, sx - .7, d / 2]);
		if (!R.nobody && !R.board && !R.cross && !R.screen && !R.cells && (!up || R.serve || svc)) {
			const cw = R.grand ? Math.min(9.2, w * .34) : Math.min(3, w / 2 - 1.2), cxx = -w / 2 + .5 + cw / 2, cz = d / 2 - 1.7, tills = R.grand ? Math.round(cw / 2.3) : 1;
			for (let i = 0; i < tills; i++) counter(k, R, kind, cxx - cw / 2 + (i + .5) * cw / tills, cz, cw / tills); room.tellers = { x: cxx, z: cz, w: cw, n: tills };
			solids.push({ x0: CX + cxx - cw / 2, x1: CX + cxx + cw / 2, z0: cz - .3, z1: cz + .3, h: 1.05, kind: 'prop' });
			taken.push([-w / 2, cz - (R.grand ? 2.9 : 1.4), cxx + cw / 2 + .3, d / 2]); room.counter = { x: CX + cxx, z: cz, w: cw };
			sign(up ? spec.label : ctx.biz?.sign(b) || b.title || b.name, cxx, R.grand ? 3.1 : Math.min(2.6, h - .6), d / 2 - .02, R.grand ? 4.4 : Math.min(3, cw), '#1d2a2a', '#f4e7c0');
			room.staff = person(cxx, cz + .75, Math.PI, seed); room.staff.team = { police: AS.POLICE, fire: AS.FIREMEN, medical: AS.MEDICS }[kind]; if (R.grand) for (const s of ctx.isMobile ? [1] : [-1, 1]) person(cxx + s * cw / tills, cz + .75, Math.PI, seed + s * 7 + 50);
			later.push(() => { if (R.back && DEF[R.back].w <= cw + .5) { const f = DEF[R.back]; put(R.back, -w / 2 + .06 + Math.max(f.w, cw) / 2, d / 2 - f.d / 2 - .02, 2, seed); } if (R.beside) { const f = DEF[R.beside], x = cxx + cw / 2 + f.w / 2 + .04; if (x + f.w / 2 < (up ? sx - (room.lift ? 2.5 : .8) : -.85)) { put(R.beside, x, cz, 2); taken.push([x - f.w / 2, cz - 1.2, x + f.w / 2, d / 2]); } } });
		}
		if (!up && ctx.vault && vaultOf(b)) room.vault = ctx.vault.build(b, { k, g, w, d, h, cx: CX, solids, taken });
		if (!up && ctx.robbery && robbable(b, kind)) room.shopSafe = ctx.robbery.build(room, { k, g, w, d, h, cx: CX, solids, taken, seed, camera: !!(R.serve || svc) });
		if (R.grand) columnsIn(room, { k, w, d, h, cx: CX, solids, taken });
		// furniture is collected here and built at the end: single pieces melt into one mesh per material, more copies are instanced
		const used = {}, full = t => (used[t] || 0) >= (R.nobody && !['shelf', 'plant', 'chair', 'hay'].includes(t) ? 1 : FEW[t] ?? 99); // a home has one of most things
		const spots = new Map(), kits = new Map(); room.spots = spots; room.kits = kits;
		const put = (t, x, z, q, v = 0) => { // q: quarter turns, v: which variant
			const f = DEF[t], fw = q % 2 ? f.d : f.w, fd = q % 2 ? f.w : f.d, key = t + '|' + v % 4, m = new THREE.Matrix4().makeRotationY(q * Math.PI / 2).setPosition(CX + x, 0, z); used[t] = (used[t] || 0) + 1;
			if (!spots.has(key)) spots.set(key, []); spots.get(key).push(m); objs.push({ t, x: CX + x, z, q, r: Math.max(fw, fd) / 2 }); if (!f.h) return;
			const geos = kits => kits.get(key)?.shapes(m) || [], c = [1, 0, -1, 0][q % 4], n = [0, 1, 0, -1][q % 4];
			for (const [a, b, e, g, y] of f.solid || [[-f.w / 2, -f.d / 2, f.w / 2, f.d / 2, f.h]]) { const X = [a * c + b * n, e * c + g * n], Z = [-a * n + b * c, -e * n + g * c]; solids.push({ x0: CX + x + Math.min(...X), x1: CX + x + Math.max(...X), z0: z + Math.min(...Z), z1: z + Math.max(...Z), h: y, kind: 'prop', geos: () => geos(kits) }); }
		};
		const wide = Math.min(6, w * .5); const extra = []; if (b.school || R.own === 'academy') yield* schoolIn(spec, R, { k, w, d, h, n: n0, cx: CX, solids, taken, sign, put, spec }, extra, b, seed); else if (R.own) HALLS[R.own]({ k, w, d, h, cx: CX, solids, taken, sign, put });
		 if (R.cells) cells(R, k, extra, solids, taken, w, d, h, seed);
		if (R.screen) { k.add('black', box(wide + .2, 2.7, .06), -.6, 2.5, d / 2 - .04).add('tv', photo(wide, 2.5, seed % 8), -.6, 2.5, d / 2 - .08, 0, Math.PI); for (const s of [-1, 1]) k.add('dye:' + R.drape, curtain(1, .1, h - .1, s * 3), -.6 + s * (wide / 2 + .62), 0, d / 2 - .16, 0, Math.PI); k.add('dye:' + R.drape, curtain(wide + 2.3, h - .75, h - .08, 9), -.6, 0, d / 2 - .2, 0, Math.PI); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.board) { k.add('metal', box(4.2, 1.4, .05, .008), -1, 1.6, d / 2 - .03).add('gloss:#22402f', slab(4.1, 1.3, .01), -1, 1.6, d / 2 - .058).add('metal', box(4.1, .02, .09, .004), -1, .93, d / 2 - .09).add('wood', box(1, 1.05, .5, .01), -1, .53, d / 2 - 1.2).add('wood', box(1.06, .035, .56, .008), -1, 1.07, d / 2 - 1.2, .12); for (let i = 0; i < 7; i++) k.add('gloss:#dfe8e0', slab(.5 + i * 37 % 6 * .16, .014, .002), .3 - i % 2 * .16 - i * 13 % 3 * .5, 2.1 - i * .15, d / 2 - .064); for (let i = 0; i < 4; i++) k.add('gloss:' + ['#fff', '#ffe27a', '#fff', '#f49a9a'][i], cyl(.006, .006, .07, 6), -.2 + i * .12, .95, d / 2 - .1, 0, 0, Math.PI / 2); solids.push({ x0: CX - 1.5, x1: CX - .5, z0: d / 2 - 1.45, z1: d / 2 - .95, h: 1.1, kind: 'prop' }); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.cross) { k.add('dark', box(.14, 2.2, .1), 0, 3.2, d / 2 - .06).add('dark', box(1.2, .14, .1), 0, 3.7, d / 2 - .06).add('wood', box(2.1, .92, .7), 0, .46, d / 2 - 1.2).add('dye:#f4f0e6', box(2.3, .03, .86, .01), 0, .95, d / 2 - 1.2).add('dye:#7a1f2a', slab(.5, .55, .01), 0, .68, d / 2 - 1.64); for (const s of [-1, 1]) { k.add('gloss:#f7f0dc', cyl(.025, .025, .22, 12), s * .8, 1.13, d / 2 - 1.2).add('gold', cyl(.03, .06, .05, 14), s * .8, .99, d / 2 - 1.2).add('lamp', cyl(.002, .008, .03, 8), s * .8, 1.255, d / 2 - 1.2); } solids.push({ x0: CX - 1.1, x1: CX + 1.1, z0: d / 2 - 1.6, z1: d / 2 - .8, h: 1, kind: 'prop' }); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.neon) for (const s of [-1, 1]) k.add('neon', slab(.025, .025, d - .2), s * (w / 2 - .03), h - .4, 0).add('neon2', slab(.025, .025, d - .2), s * (w / 2 - .03), 1.2, 0).add('black', slab(.02, .05, d - .2), s * (w / 2 - .01), 1.2, 0);
		if (R.art) for (const s of [-1, 1]) for (let z = -d / 2 + 1.6; z < d / 2 - 2.8; z += 2.1) { const q = pieceKit('painting', S, Math.round(z * 3) + s); k.put(q, s * (w / 2 - .03), 1.6, z, -s * Math.PI / 2).add('panel', cyl(.03, .03, .03, 12), s * (w / 2 - .75), h - .03, z).add('black', cyl(.045, .045, .12, 14), s * (w / 2 - .75), h - .1, z, 0, 0, -s * .5); }
		if (R.cars) R.cars.forEach((t, i) => {
			const V = MD.VEHICLES[t], x = (i ? 1 : -1) * (w / 4 + .4), z = -d / 2 + 4.4; if (w < 11) return;
			const o = MD.makeVehicle(t, V.color); o.userData.show = true; AS.registerCar(o); o.position.set(CX + x, 0, z); o.rotation.y = i ? .35 : -.35; g.add(o); room.cars.push(o);
			solids.push({ x0: CX + x - 1.4, x1: CX + x + 1.4, z0: z - 2.3, z1: z + 2.3, h: 1.5, kind: 'prop' }); taken.push([x - 1.6, z - 2.6, x + 1.6, z + 2.6]);
		});
		// furniture on a loose grid either side of the aisle, skipping whatever does not fit
		const fits = (x0, z0, x1, z1) => x0 > -w / 2 + .04 && x1 < w / 2 - .04 && z0 > -d / 2 + .3 && z1 < d / 2 - .05 && !taken.some(q => x0 < q[2] && x1 > q[0] && z0 < q[3] && z1 > q[1]);
		for (const f of later) f(); yield; if (room.queue) for (const f of room.queue) { f(); yield; } // people one at a time
		const rows = ['pew', 'seats', 'schooldesk'].includes(R.items[0]);
		// first along the side walls, backs to the wall, with room to stand in front
		if (R.edge) for (const s of [-1, 1]) { const E = R.nobody && R.edge.length > 3 ? R.edge.filter((_, i) => i % 2 === (s + 1) / 2) : R.edge; for (let z = -d / 2 + .35, n = seed % E.length + (s > 0 ? 2 : 0), v = 0, miss = 0; z < d / 2 - .6 && miss < 400;) {
			let done = false; for (let i = 0; i < E.length && !done; i++) {
				const t = E[(n + i) % E.length], f = DEF[t], x = s * (w / 2 - f.d / 2 - .05), z1 = z + f.w; if (full(t) || !fits(x - f.d / 2, z, x + f.d / 2, z1) || Math.abs(x) - f.d / 2 < .85) continue;
				put(t, x, z + f.w / 2, s < 0 ? 1 : 3, v++); taken.push([Math.min(x - f.d / 2, x - s * .7 - f.d / 2), z, Math.max(x + f.d / 2, x - s * .7 + f.d / 2), z1]); z = z1 + (f.w < 1.2 ? .22 : .06); n += i + 1; done = true;
			}
			if (!done) { z += .1; miss++; }
		} }
		yield; // then rows across the middle, on both sides of the aisle
		if (R.items.length) for (let z = -d / 2 + (rows ? 1.5 : up ? 1 : 1.3), n = seed % R.items.length, v = 0; z < d / 2 - .8;) {
			let deep = 0; for (const s of R.nobody && z > -d / 2 + 2 ? [1, -1] : [-1, 1]) for (let x = .85, miss = 0; x < w / 2 - .4 && miss < 90;) {
				let done = false; for (let i = 0; i < R.items.length && !done; i++) for (const turn of FACE.has(R.items[(n + i) % R.items.length]) ? [1, 0] : [0, 1]) {
					const t = R.items[(n + i) % R.items.length], f = DEF[t], fw = turn ? f.d : f.w, fd = turn ? f.w : f.d, a = s > 0 ? x : -x - fw; if (full(t) || turn && rows || deep && fd > deep + .6 || !fits(a, z, a + fw, z + fd)) continue;
					put(t, a + fw / 2, z + fd / 2, t === 'schooldesk' ? 2 : turn ? (s < 0 ? 1 : 3) : 0, v++); taken.push([a, z, a + fw, z + fd]); x += fw + (rows ? .12 : R.tight ? .5 : .75); deep = Math.max(deep, fd); n += i + 1; done = true; if (R.nobody) miss = 99; break;
				}
				if (!done) { x += .15; miss++; }
			}
			z += deep ? deep + (rows ? .28 : R.sparse ? 1.8 : R.tight ? .7 : .85) : .2;
		}
		if (R.cells) furnishCells(R, taken, put, w, d, seed);
		// lamps, what hangs on the walls, and the shell coloured with the light that reaches it
		const flat = solids.map(q => ({ ...q, x0: q.x0 - CX, x1: q.x1 - CX })), lamps = R.grand ? lampsAt(w, d, h) : lampsOf(R, w, d, h, room.cells); if (R.grand) hall(room, { k, w, d, h, lamps, tellers: room.tellers, vault: room.vault });
		const walls = room.hang ? room.hang : R.cells ? room.cells.flatMap(c => [[c.s * w / 2, (c.z0 + c.z1) / 2, -c.s * Math.PI / 2, c.z1 - c.z0], [(c.x0 + c.x1) / 2, c.z1, Math.PI, c.x1 - c.x0], [(c.x0 + c.x1) / 2, c.z0, 0, c.x1 - c.x0], [c.s * (HALL - .06), c.z1, -c.s * Math.PI / 2, 1.6]]) : [[-w / 2, -.4, Math.PI / 2, d - .8], room.vault ? [w / 2, (room.vault.z - d / 2) / 2, -Math.PI / 2, room.vault.z + d / 2 - .6] : [w / 2, -.9, -Math.PI / 2, d - 1.8]];
		if (!R.bars && !R.cells && !room.counter && !R.screen && !R.board && !R.cross && !R.own) walls.push([-w / 4 - .4, d / 2, Math.PI, w / 2 - 1.2]);
		yield; const sh = shell(g, { slowly: ahead, door: up ? null : [SHUT, TOP], cx: CX, w, d, h, R, wall: wallC, floor: R.floor, floorColor: R.floorColor || (R.floor === 'rug' ? R.neon ? 0x5a5670 : 0x9aa2b0 : R.floor === 'tile' ? 0xe4e1da : 0xffffff), solids: flat, lamps, extra, bounce: S.quality === 'ultra', frontLow, glow: room.vault ? [[room.vault.x - CX, 3.3, room.vault.z + 2.4, 1.1]] : [] }); own.push(...sh.own); if (ahead) yield* sh.steps();
		trim(k, R, w, d, h, { door: up ? 0 : .87, frontLow });
		yield; // models still on the way: the plain pieces stand in for a moment
		const fill = () => {
			const old = room.furn; if (old) { g.remove(old); free(old); } const all = room.furn = new THREE.Group(), one = kit(), many = []; kits.clear();
			for (const [key, L] of spots) {
				const [t, v] = key.split('|'), q = pieceKit(t, S, +v);
				if (!q) { const m = REAL[t] && !DEF[t].make ? null : DEF[t].make?.(S), o = m && (m.build ? m.build() : m); if (o) many.push([o, L]); continue; }
				kits.set(key, q); if (L.length < 3) for (const m of L) one.put(q, 0, 0, 0, 0, m); else { for (const [n, a] of q.models()) for (const m of L) one.model(n, m.clone().multiply(a)); many.push([q.build(false), L]); }
			}
			const f = kit(); fittings(f, R, w, d, h, R.grand ? [] : lamps, R.cells && room.cells); decorate(f, R, walls, flat, h, seed); fixtures(f, R, w, d, h, { shop: !!(R.serve || svc), up });
			const fx = f.build(); fx.position.x = CX; fx.children.forEach(o => { o.castShadow = false; }); all.add(one.build(), fx); place(all, many); g.add(all); world.zone?.group === g && solids.forEach(q => { if (q.geos) delete q.parts; });
		};
		const lack = modelsFor(R), mine = room; if (ahead) { need(lack); for (const t = performance.now(); !have(lack) && performance.now() - t < 2500;) yield 'wait'; } fill(); yield; if (!have(lack)) need(lack).then(() => { if (room === mine && !solids.some(s => s.off)) fill(); });
		// a few people about the place, standing where there is room
		const crowd = up ? R.people || 0 : ctx.biz?.guests(b) || 0; // downstairs: customers of the player's own shop
		for (let i = 0, a = 0; i < (ctx.isMobile ? Math.min(up ? 1 : 2, crowd) : crowd) && a < 24; a++) {
			const x = R.cells ? (a % 2 ? .45 : -.45) : ((seed >> a) % 7 / 6 - .5) * (w - 2), z = -d / 2 + 1.5 + ((seed >> (a + 3)) % 11) / 10 * (d - 5);
			if (solids.some(s => CX + x > s.x0 - .4 && CX + x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4) || room.people.some(e => Math.hypot(e.pos.x - CX - x, e.pos.z - z) < 1.1)) continue;
			person(x, z, (seed >> a) % 6, seed + a * 31 + 1); i++;
		}
		yield; const fx = k.build(); fx.position.x = CX; fx.children.forEach(o => { o.castShadow = false; }); g.add(fx);
		const back = b.door.clone(); g.userData.indoor = true;
		const spawn = at === 'stair' ? new V3(room.stair.x, 0, room.stair.z - 1.1) : at === 'lift' && room.lift ? new V3(room.lift.x, 0, d / 2 - 1.1) : new V3(CX, 0, -d / 2 + 1.2);
		return { kind: 'bldg', of: b, name: N > 1 ? `${b.title || b.name} ${n0}층${up ? ' · ' + spec.label : ''}` : b.name, back, backYaw: b.yaw, cx: CX, group: g, solids, h, spawn, yaw: at === 'door' ? 0 : Math.PI, light: { y: h - 1.3, z: 0, i: R.neon ? 7 + w * d * .05 : .01, color: R.neon ? 0xc79aff : R.cool ? 0xcfe6ff : R.dim ? 0xffc890 : 0xfff0dc, dist: 34 }, env: R.neon ? 1.5 : R.dim ? .7 : 1, hemi: R.neon ? 1.3 : R.dim ? .5 : 1.1, sun: false,
			look: { w, d, h, door: [SHUT / 2, TOP], floor: R.floor === 'rug' ? 0x5a6068 : R.floor === 'wood' ? 0x8a6848 : 0xb8b6b0, wall: wallC, ceil: R.ceilColor || 0xeae7e0, lamps, lampSize: R.ceil === 'raw' ? [.3, .3] : R.ceil === 'grid' ? [1.2, .6] : [.45, .45], glow: R.neon || R.dim ? 5 : 9, warm: R.cool ? 0xe4f0ff : R.ceil === 'grid' ? 0xfff6e8 : 0xffe6c4, windows: room.views, boxes: flat, key: R.neon ? .5 : R.dim ? .7 : 1 } };
	}
	// the counter: panelled front, a stone or wooden top, a till, a card reader and what this trade keeps by it
	function counter(k, R, kind, x, z, w) {
		const top = R.top === 'marble' ? 'marble' : 'wood', c = R.dado?.[0] === 'wood' ? R.dado[2] : { retail: '#e8e6df', medical: '#e6efec', dental: '#e6efec', barber: '#3a4448' }[kind] || '#8a6a4e', q = kit();
		q.add('dye:' + c, box(w, .92, .54, .008), 0, .55, 0).add('black', slab(w - .06, .1, .48), 0, .05, 0).add(top, box(w + .08, .045, .68, .008), 0, 1.025, 0).add('lamp', slab(w - .1, .012, .012), 0, .99, .285); // front looks along +z here
		for (let i = 0, n = Math.round(w / .14); i < n; i++) q.add('dye:' + c, slab(.05, .84, .02), -w / 2 + (i + .5) * w / n, .55, .28);
		const tx = w / 4; q.add('black', box(.3, .03, .26, .01), tx, 1.062, -.05).add('black', box(.03, .16, .03, .006), tx, 1.14, -.08).add('black', box(.4, .3, .025, .008), tx, 1.29, -.09, .2).add('show', show(.375, .275, SHOW.till), tx, 1.29, -.105, -.2, Math.PI).add('gloss:#e9e7df', box(.2, .14, .012, .003), tx, 1.29, -.072, .2);
		q.add('black', box(.075, .03, .15, .01), tx - .38, 1.066, .16, .15).add('screen', slab(.055, .002, .05), tx - .38, 1.084, .125, .15).add('gloss:#efece4', cyl(.03, .03, .05, 14), tx + .3, 1.07, -.14);
		if (kind === 'retail') { q.add('metal', box(.6, .015, .2, .003), -w / 4, 1.056, .16).add('metal', box(.6, .015, .16, .003), -w / 4, 1.2, .1); row(q, AISLES.snack.concat(AISLES.home), .56, 1.066, .2, 2, 1); row(q, AISLES.drug, .56, 1.21, .13, 1, 1); }
		else { lying(q, -w / 4, 1.05, .02, 3, 4, .2); q.add('gloss:#f6f4ee', slab(.15, .2, .004), -w / 4 + .3, 1.15, .14, -.25).add('gloss:#2c3a44', slab(.11, .02, .002), -w / 4 + .3, 1.2, .13, -.25).add('gloss:#d9d5ca', turned([[0, 0], [.05, 0], [.06, .1], [.05, .11], [0, .1]], 18), -w / 4 - .3, 1.048, .08); for (let i = 0; i < 9; i++) q.add('green', box(.012, .13, .004, .002), -w / 4 - .3 + Math.sin(i * 2.4) * .03, 1.2, .08 + Math.cos(i * 2.4) * .03, Math.cos(i * 2.4) * .35, 0, -Math.sin(i * 2.4) * .35); }
		k.put(q, x, 0, z, Math.PI);
	}
	function person(x, z, yaw, seed, look) {
		const e = new ctx.Human(look || { shirt: MD.SHIRTS[seed % MD.SHIRTS.length], pants: MD.PANTS[seed % MD.PANTS.length], skin: MD.SKINS[(seed >> 3) % MD.SKINS.length], hair: MD.HAIRS[(seed >> 5) % MD.HAIRS.length], longHair: !!(seed >> 2 & 1), woman: !!(seed >> 2 & 1), town: true, inside: true }, CX + x, z);
		e.pos.y = 0; e.yaw = yaw; e.seed = seed % 100000; e.model.userData.indoor = true; room.crowd.add(e.model); e.pose(); room.people.push(e); return e;
	}
	// a floor of a school: rooms from schoolrooms.js, pupils at the desks, teachers
	const YOUNG = i => /^(Male_Adult_01|Female_Adult_0[78]|Sports_Male_04)$/.test(AS.PEOPLE[i]);
	const UNIFORM = [null, null, ['#f3f2ec', '#5a6472'], ['#f3f2ec', '#232d45'], null];
	const w0 = q => q.w / 2, solids_ = (q, x, z) => q.solids.push({ x0: CX + x - 1.1, x1: CX + x + 1.1, z0: z - .3, z1: z + .3, h: 1.05, kind: 'prop' });
	function* schoolIn(spec, R, q, geos, b, seed) {
		const lv = b.school?.k ?? 0, small = [.86, .74, .9, .97, 1][lv], most = ctx.isMobile ? 6 : 16, seats = [], stands = []; room.queue = [];
		const pupil = (x, z, yaw, n, sits) => { const u = UNIFORM[lv], v = seed + n * 977 >>> 0, e = person(x, z, yaw, v, { shirt: u ? u[0] : MD.SHIRTS[v % MD.SHIRTS.length], pants: u ? u[1] : MD.PANTS[v % MD.PANTS.length], skin: MD.SKINS[v % 2], hair: '#1d1916' }); e.model.scale.setScalar(small); if (sits) { e.sits = true; e.pos.y = .5 * small; } e.pupil = true; return e; };
		const wall = (x0, za, x1, zb, y = 0, top = q.h) => { const T_ = .12, W = Math.max(T_, x1 - x0), D = Math.max(T_, zb - za), x = (x0 + x1) / 2, z = (za + zb) / 2; geos.push(MD.xf(boxUV(new THREE.BoxGeometry(W, top - y, D, Math.ceil(W / .5), Math.ceil((top - y) / .35), Math.ceil(D / .5)), 1.2), [x, (top + y) / 2, z], [0, 0, 0])); if (!y) { q.k.add('white', box(W + .03, .1, D + .03, .004), x, .05, z).add(SAGE, box(W + .012, Math.min(top, 1.05), D + .012, .002), x, Math.min(top, 1.05) / 2, z); if (top === q.h) q.solids.push({ x0: CX + x - W / 2, x1: CX + x + W / 2, z0: z - D / 2, z1: z + D / 2, h: 9, kind: 'building' }); } };
		const o = { ...q, wall, seat: (x, z, yaw, n) => seats.push([x, z, yaw, n]), stand: (x, z, yaw, adult) => stands.push([x, z, yaw, adult]), counter: (x, z) => { room.counter = { x: CX + x, z, w: 3 }; room.serve = 'food'; }, doors: (room.school = { doors: [] }).doors };
		room.hang = spec.kind === 'schoolgym' ? schoolGym(o) || [] : yield* schoolFloor(o);
		if (!b.school) { const x = -q.w / 2 + 1.7, z = q.d / 2 - .95; counter(q.k, R, 'office', x, z, 2.2); q.solids.push({ x0: CX + x - 1.1, x1: CX + x + 1.1, z0: z - .3, z1: z + .3, h: 1.05, kind: 'prop' }); room.counter = { x: CX + x, z, w: 2.2 }; room.staff = person(x, z + .6, Math.PI, seed); q.sign(room.n > 1 ? plan(b)[room.n - 1].label : b.title || b.name, x, 2.45, q.d / 2 - .02, 2.4, '#1d2a2a', '#f4e7c0'); }
		if (b.school?.empty) return; // nobody is here in the holidays (campus.js)
		for (let i = 0, n = Math.min(most, seats.length); i < n; i++) { const s = seats[Math.floor((i + (seed % 7) / 7) * seats.length / n)]; room.queue.push(() => pupil(s[0], s[1], s[2], i + 1, true)); }
		stands.forEach(([x, z, yaw, adult], i) => { if (adult) room.queue.push(() => person(x, z, yaw, seed + i * 31)); else if (!ctx.isMobile || i % 2) room.queue.push(() => pupil(x, z, yaw, i + 60, false)); });
	}
	// when somebody reaches for a weapon the pupils get up and run: out of their room, along the corridor, down the stairs. Nothing can happen to them
	function run(e, dt) {
		const { d, stair } = room, zc = d / 2 - 1.3, inRoom = e.pos.z < d / 2 - 2.6; if (e.sits) { e.sits = false; e.pos.y = 0; }
		if (e.gone) return; const t = room.school?.doors.reduce((a, q) => !a || Math.abs(q - e.pos.x + CX) < Math.abs(a - e.pos.x + CX) ? q : a, null) ?? stair.x - CX, tx = inRoom && Math.abs(e.pos.x - CX - t) > .25 ? CX + t : inRoom ? e.pos.x : stair.x, tz = inRoom ? Math.abs(e.pos.x - CX - t) > .25 ? Math.min(e.pos.z + .6, d / 2 - 3.4) : zc : zc, dx = tx - e.pos.x, dz = tz - e.pos.z, l = Math.hypot(dx, dz);
		if (!inRoom && Math.abs(dx) < .6) { e.gone = true; e.model.visible = false; return; }
		const v = Math.min(l, 4.6 * dt); e.pos.x += dx / (l || 1) * v; e.pos.z += dz / (l || 1) * v; e.yaw = Math.atan2(dx, dz); e.k = 1; e.run = 1;
	}
	// grown-ups: to the street door or the stairs, or down on the floor if something is in the way
	function panic(e, dt) {
		if (e.gone || e.down) return; if (e.fall > 0) { e.fall -= dt; return; } e.sits = false; e.pos.y = 0; const up = room.n > 1, tx = up ? room.stair.x : CX, tz = up ? room.d / 2 - .7 : -room.d / 2 + .7, dx = tx - e.pos.x, dz = tz - e.pos.z, l = Math.hypot(dx, dz), x = e.pos.x, z = e.pos.z;
		if (e.cower) return; if (l < .7) { e.gone = true; e.model.visible = false; return; }
		const v = Math.min(l, 3.8 * dt); e.pos.x += dx / l * v; e.pos.z += dz / l * v; e.collide(.28); e.k = 1; e.run = 1; e.yaw = Math.atan2(dx, dz); e.stuck = Math.hypot(e.pos.x - x, e.pos.z - z) < v * .35 ? (e.stuck || 0) + dt : 0; if (e.stuck > .7) { e.cower = 1; e.k = 0; e.run = 0; }
	}
	const still = e => { if (e.sits && (e.dead || e.down || e.fall > 0)) { e.sits = false; e.pos.y = 0; } /* hit on the chair: goes down */ if (!e.sits) return e.pose(); e.model.position.copy(e.pos); e.model.rotation.y = e.yaw; if (moving()) AS.seated(e.model, { lap: true }); else { e.model.position.y -= .5; MD.poseHuman(e.model, { t: 0, k: 0, run: 0, aim: 0, sit: true }); } };
	// a corridor down the middle with rooms on both sides; walls, or bars for a jail. room.cells keeps each room's inside.
	function cells(R, k, geos, solids, taken, w, d, h) {
		const z0 = -d / 2, z1 = d / 2 - 2.4, n = Math.max(1, Math.round((z1 - z0) / 3.9)), len = (z1 - z0) / n, T_ = .12;
		room.cells = []; taken.length = 0; taken.push([0, d / 2 - 2.4, w / 2, d / 2], [-w / 2, z1 + .1, w / 2, d / 2]);
		const wall = (x0, za, x1, zb, y = 0) => {
			const W = Math.max(T_, x1 - x0), D = Math.max(T_, zb - za), x = (x0 + x1) / 2, z = (za + zb) / 2;
			if (R.bars && !y) { const m = Math.round(Math.max(W, D) / .14); for (let i = 0; i <= m; i++) k.add('metal', cyl(.016, .016, 2.6, 6), W > D ? x0 + i / m * W : x, 1.3, W > D ? z : za + i / m * D); for (const q of [.1, 1.3, 2.55]) k.add('metal', new THREE.BoxGeometry(W > D ? W : .04, .05, W > D ? .04 : D), x, q, z); }
			else { geos.push(MD.xf(boxUV(new THREE.BoxGeometry(W, h - y, D, Math.ceil(W / .5), Math.ceil((h - y) / .35), Math.ceil(D / .5)), 1.2), [x, (h + y) / 2, z], [0, 0, 0])); if (!y) k.add('white', box(W + .02, .1, D + .02, .004), x, .05, z); }
			if (!y) solids.push({ x0: CX + x - W / 2, x1: CX + x + W / 2, z0: z - D / 2, z1: z + D / 2, h: 9, kind: 'building' });
		};
		for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
			const a = z0 + i * len, b = a + len, m = (a + b) / 2, x = s * HALL, X0 = Math.min(x, s * w / 2), X1 = Math.max(x, s * w / 2);
			wall(x, a, x, m - GAP / 2); wall(x, m + GAP / 2, x, b); if (!R.bars) wall(x, m - GAP / 2, x, m + GAP / 2, 2.15);
			wall(X0, b, X1, b);
			if (!R.bars) for (const q of [-1, 1]) k.add('white', box(.2, 2.15, .06, .006), x, 1.07, m + q * GAP / 2); // door frame
			if (!R.bars) { k.add('white', box(.2, .07, GAP + .1, .006), x, 2.15, m).add('wood', box(.95, 2.05, .04, .006), x + s * .55, 1.03, m + GAP / 2 - .02).add('chrome', box(.12, .022, .02, .006), x + s * .92, 1, m + GAP / 2 - .09).add('chrome', cyl(.012, .012, .05, 10), x + s * .97, 1, m + GAP / 2 - .065, Math.PI / 2).add('dark', slab(.09, .012, GAP), x, .006, m); k.put(kit().add('black', box(.24, .1, .012, .004), 0, 0, 0).add('white', slab(.14, .02, .002), 0, 0, .008), x - s * .07, 1.6, m - GAP / 2 - .22, -s * Math.PI / 2); } // open door
			room.cells.push({ s, x0: X0 + (s > 0 ? T_ / 2 : 0), x1: X1 - (s > 0 ? 0 : T_ / 2), z0: a + (i ? T_ / 2 : .05), z1: b - T_ / 2 });
			taken.push(s > 0 ? [0, m - GAP / 2 - .1, x + 1.1, m + GAP / 2 + .1] : [x - 1.1, m - GAP / 2 - .1, 0, m + GAP / 2 + .1]);
		}
	}
	// furniture stands with its back to a wall: the outer wall first, then the side walls
	function furnishCells(R, taken, put, w, d, seed) {
		room.cells.forEach((c, ci) => {
			const free = (x0, z0, x1, z1) => x0 >= c.x0 && x1 <= c.x1 && z0 >= c.z0 && z1 <= c.z1 && !taken.some(q => x0 < q[2] && x1 > q[0] && z0 < q[3] && z1 > q[1]);
			const flip = (seed >> ci) & 1;
			R.cells.forEach((t, i) => {
				const f = DEF[t], out = c.s > 0 ? 3 : 1, sides = i % 2 === flip ? [out, 2, 0] : [2, 0, out];
				for (const q of sides) {
					const fw = q % 2 ? f.d : f.w, fd = q % 2 ? f.w : f.d, along = q % 2 ? c.z1 - c.z0 - fd : c.x1 - c.x0 - fw; if (along < 0) continue;
					for (let a = 0; a <= along + .001; a += Math.max(.1, along / 14)) {
						const x = q === 3 ? c.x1 - fw / 2 - .03 : q === 1 ? c.x0 + fw / 2 + .03 : c.s > 0 ? c.x1 - fw / 2 - a : c.x0 + fw / 2 + a, z = q === 2 ? c.z1 - fd / 2 - .03 : q === 0 ? c.z0 + fd / 2 + .03 : c.z0 + fd / 2 + a;
						if (!free(x - fw / 2, z - fd / 2, x + fw / 2, z + fd / 2)) continue;
						put(t, x, z, q); taken.push([x - fw / 2 - .04, z - fd / 2 - .04, x + fw / 2 + .04, z + fd / 2 + .04]); return;
					}
				}
			});
		});
		if (R.hall) put(R.hall, -w / 2 + .5, d / 2 - .5, 2);
	}
	function dispose() {
		if (!room) return;
		for (const o of room.cars) room.group.remove(o); // vehicle meshes share their parts with the traffic
		room.crowd.removeFromParent(); free(room.group); tidy();
		for (const m of room.own) { m.userData.tex?.dispose(); m.dispose(); }
		for (const e of room.people) { AS.wantAvatar(e.model, false); e.model.removeFromParent(); e.model.traverse(o => { if (o.geometry?.type === 'CapsuleGeometry') o.geometry.dispose(); }); } // each body is its own
		if (room.vault) ctx.vault.close(); if (room.shopSafe) ctx.robbery.close();
		room = null;
	}

	function look() { // the city, seen from the windows of this floor
		const { b } = room, s = b.upper && room.n > b.upper.from ? b.upper.inset : 0, o = 1 + s; room.stale = false; room.seenAt = ctx.night(); const me = ctx.player().model, was = me.visible; me.visible = false; // whoever looks out does not see himself out there
		const gy = groundY(b.door.x, b.door.z), up = b.y || (gy > 1 ? gy : 0); // on a hill
		ctx.cityView.shoot(b.door.x - Math.sin(b.yaw) * o, up + Math.min((room.n - 1) * (b.fh || 3.2), 400) + 1.75, b.door.z - Math.cos(b.yaw) * o, b.yaw); me.visible = was;
	}
	function pose() { for (const e of room.people) { still(e); if (ctx.real()) AS.wantAvatar(e.model, true, e.seed, e.pupil ? YOUNG : e.team || null); } } // seen from the street
	// ------------------------------------------------ prompts
	function interact(dt) {
		const p = ctx.player(), n = ctx.night(), { stair, lift, counter, staff, R, d, b, N } = room, F = pressed.has('f'), up = room.n > 1;
		if (room.stale || Math.abs(n - room.seenAt) > .12) { ctx.outdoors(); look(); } // the view from this floor; again when dusk or dawn has moved on
		if (staff && !room.fled && !staff.dead && !(room.shopSafe && ctx.robbery.clerk(dt, staff))) { // turns to whoever walks in
			const to = Math.atan2(p.pos.x - staff.pos.x, p.pos.z - staff.pos.z); staff.yaw += Math.atan2(Math.sin(to - staff.yaw), Math.cos(to - staff.yaw)) * Math.min(1, dt * 4); staff.pose();
		}
		if (b.school && ctx.alarm?.()) room.fled = true; for (const e of room.people) { if (room.fled && !e.dead) { if (e.pupil) run(e, dt); else panic(e, dt); } if (e.dead) e.deadT += dt; if ((e !== staff || room.fled || e.dead) && !e.gone) still(e); if (ctx.real()) AS.wantAvatar(e.model, true, e.seed, e.pupil ? YOUNG : e.team || null); }
		if (room.vault) { const q = ctx.vault.interact(dt, p, F, room); if (q) return q; }
		if (room.shopSafe) { const q = ctx.robbery.interact(dt, p, F, room); if (q) return q; }
		if (!up && Math.hypot(p.pos.x - CX, p.pos.z + d / 2) < 1.3) { if (F) { if (!ctx.doors.askOut()) ctx.leave(); return ''; } return '<kbd>F</kbd> 밖으로 나가기'; }
		if (lift && Math.hypot(p.pos.x - lift.x, p.pos.z - lift.z) < 1.5 && Math.abs(p.pos.x - lift.x) < Math.abs(p.pos.x - stair.x)) { if (F) ctx.openShop('lift'); return '<kbd>F</kbd> 엘리베이터 타기'; }
		if (Math.hypot(p.pos.x - stair.x, p.pos.z - stair.z) < 1.5) {
			const top = room.n === N;
			if (F && (!top || b.roof)) { if (top) ctx.leave(b.roof); else goFloor(room.n + 1, 'stair'); return ''; }
			if (up && pressed.has('r')) { goFloor(room.n - 1, 'stair'); return ''; }
			const down = up ? `<kbd>R</kbd> ${room.n - 1}층으로` : '';
			return [top && !b.roof ? '' : `<kbd>F</kbd> ${top ? (R.mid ? '전망대로' : '옥상으로') : `${room.n + 1}층으로`} 올라가기`, down].filter(Boolean).join(' · ');
		}
		if (counter && Math.abs(p.pos.x - counter.x) < counter.w / 2 + .7 && Math.abs(p.pos.z - counter.z) < 1.5) {
			const own = up ? '' : ctx.biz?.counter(b) || ''; // buying or running this shop (business.js)
			const sv = room.svc || R.serve || room.serve; if (sv && F) serve(sv);
			if (sv || own) return [sv && `<kbd>F</kbd> ${room.serve && !room.svc ? '급식 먹기' : SERVICE[sv] || SERVE[sv]}`, own].filter(Boolean).join(' · ');
		}
		if (room.svc === 'hagwon') for (const q of room.objs) if (LESSON.has(q.t) && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - q.r < .6) { if (F) serve('hagwon'); return '<kbd>F</kbd> 앉아서 수업 듣기'; }
		let best = null, bd = .95; for (const q of room.objs) if (USABLE[q.t] || HANDY[q.t] && (!HANDY[q.t][2] || R.nobody || room.kind === 'oneroom')) { const e = Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - q.r; if (e < bd) { bd = e; best = q; } }
		if (best) { const q = HANDY[best.t]; if (F) home.use(q ? q[1] : DEF[best.t].use, best, best.t); return `<kbd>F</kbd> ${q ? q[0] : USABLE[best.t]}`; }
		return '';
	}
	function serve(k) { if (k === 'bank' || k === 'stock') ctx.openApp(k); else ctx.openShop(k === 'realty' ? 'homes' : k); }
	const heal = () => { S.health = 100; };
	const MENUS = { // same prices and effects as the convenience store where there is an equivalent
		food: ['🍽️', '주문하면 바로 먹어요.', [['든든한 한 끼', '배고픔 가득', 12, () => ctx.eat(100, .2)], ['간단한 간식', '배고픔 +45', 8, () => ctx.eat(45, .8)], ['커피 한 잔', '피로 회복 +40', 4, () => { S.energy = Math.min(100, (S.energy ?? 100) + 40); }]]],
		bar: ['🍺', '한 잔 하고 가세요. 취하면 걸음이 흔들려요.', [['시원한 생맥주', '취기 +20', 6, () => ctx.drink(.2)], ['소주와 어묵탕', '취기 +30 · 배고픔 +40', 15, () => { if (ctx.drink(.3) === false) return false; ctx.eat(40, .5); }], ['막걸리와 파전', '취기 +25 · 배고픔 +55', 18, () => { if (ctx.drink(.25) === false) return false; ctx.eat(55, 1); }], ['콜라와 땅콩', '배고픔 +15 · 피로 회복 +10', 5, () => { ctx.eat(15, .6); S.energy = Math.min(100, (S.energy ?? 100) + 10); }], ['숙취해소제', '취기 -50', 8, () => ctx.sober(.5)]]],
		medical: ['🏥', '다친 곳을 치료해요.', [['치료 받기', '체력 완전 회복', 60, heal]]],
		civil: ['🏛️', '번호표를 뽑고 창구로 오세요.', [['주민등록등본 떼기', '도장까지 찍어 드려요', 1, () => { }], ['여권 사진 찍기', '웃지 마세요', 10, () => { }], ['민원실 커피 마시기', '피로 회복 +10', 0, () => { S.energy = Math.min(100, (S.energy ?? 100) + 10); }]]],
		fire: ['🚒', '불이 나면 119! 오늘은 무엇을 도와드릴까요?', [['심폐소생술 배우기', '가슴 한가운데를 1분에 100번에서 120번', 0, () => { }], ['응급 처치 받기', '체력 완전 회복', 30, heal]]],
		post: ['📮', '편지와 소포를 보내요.', [['엽서 보내기', '이틀이면 도착해요', 1, () => { }], ['소포 부치기', '깨지는 물건은 말씀해 주세요', 5, () => { }]]],
		hotel: ['🛎️', '객실에서 푹 쉬어 가세요.', [['객실에서 쉬기', '자고 저장', 80, () => { ctx.closeShop(); ctx.sleep(); }]]],
	};
	function shop(kind, list) {
		if (kind === 'lift' && room) {
			const { b, n, N } = room; ctx.title(`🛗 ${b.name}`, `지금 ${n}층이에요. 가고 싶은 층을 고르세요.`);
			const ride = f => { ctx.closeShop(); f(); ctx.tone(880, .12, 'sine', .06); };
			if (b.roof) ctx.item(list, '#9fd7ff', '옥상', '도시가 한눈에 보여요', null, true, () => ride(() => ctx.leave(b.roof)));
			for (let i = N; i >= 1; i--) ctx.item(list, i === n ? '#5dff9a' : '#e7ca79', `${i}층`, plan(b)[i - 1].label, null, i !== n, () => ride(() => goFloor(i, 'lift')), i === n ? '지금 여기' : '');
			return true;
		}
		if (kind === 'police' && room) {
			const w = game.wanted, busy = game.heist || !ctx.canSurrender(); ctx.title(`👮 ${room.b.name}`, w ? '수배 중이시네요. 자수하면 벌금만 내고 끝낼 수 있어요.' : '무엇을 도와드릴까요?');
			ctx.item(list, '#8fb4ff', '자수하기', w ? '벌금을 내고 수배를 풀어요' : '지금은 수배가 없어요', w * 4000 || null, w > 0 && !busy, () => { ctx.surrender(); ctx.closeShop(); });
			ctx.item(list, '#e7ca79', '분실물 찾아보기', '주인을 못 찾은 물건을 확인해요', null, true, () => { home.use('lost'); ctx.reopen('police'); }); return true;
		}
		if (room && services.has(kind)) return services.shop(kind, list, room, room.n > 1 ? plan(room.b)[room.n - 1].label : room.b.title || room.b.name, room.ac);
		const M = MENUS[kind]; if (!M || !room) return false;
		ctx.title(`${M[0]} ${room.n > 1 ? plan(room.b)[room.n - 1].label : room.b.name}`, M[1]);
		for (const [t, d, price, fn] of M[2]) ctx.item(list, '#e7ca79', t, d, price, true, () => { if (fn() === false) { S.cash += price; ctx.reopen(kind); return; } if (kind !== 'hotel') { toast(`${t} · ${d}`); ctx.reopen(kind); } });
		return true;
	}
	// at a street door. When F already does something here (shop, car), going in is on R.
	function enterPrompt(prompt) {
		ctx.doors.seen(); const p = ctx.player(), b = nearest(q => q.door, 2); if (!b || p.pos.y > groundY(p.pos.x, p.pos.z) + 2.4) return prompt;
		if (b.type === 'myhome' || prompt.includes('<kbd>R</kbd>')) return prompt;
		if (soon !== b) { soon = b; openSurfaces(); need(modelsFor(TRADES[trade(b)])); } // have the furniture ready by the time the door opens
		const key = prompt.includes('<kbd>F</kbd>') ? 'r' : 'f';
		if (pressed.has(key)) { pressed.delete(key); if (!ctx.doors.ask(b)) enter(b); return prompt; }
		if (ctx.doors.wide(b)) return prompt;
		if (ctx.doors.fits(b)) return prompt || b.title || b.name; // one simply walks in
		return `${prompt ? prompt + ' · ' : ''}<kbd>${key.toUpperCase()}</kbd> ${key === 'r' ? '안으로 들어가기' : (b.title || b.name) + ' 들어가기'}`;
	}
	function roofPrompt() {
		const y = ctx.player().pos.y, b = nearest(q => q.roof, 2.2); if (!b || Math.abs(y - b.roof.y) > 1.5) return '';
		if (pressed.has('f')) { pressed.delete('f'); if (b.type === 'myhome') home.enter('base', '우리 집', new V3(world.pois.home.x, 0, world.pois.home.z + .6)); else enter(b, true); return ''; }
		return '<kbd>F</kbd> 건물 안으로 내려가기';
	}
	function nearest(at, r) { const p = ctx.player().pos; let best = null; for (const b of ctx.moreDoors?.(p) || []) { const q = at(b); if (!q) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < r) { r = e; best = b; } } for (const b of world.buildings) { const q = at(b); if (!q || b.razed) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < r) { r = e; best = b; } } return best; }
	return { enter, make, look, pose, goFloor, planOf: plan, interact, shop, dispose, enterPrompt, roofPrompt, get room() { return room; }, signName: () => room?.b.seoul && ctx.game.inside ? room.n > 1 ? plan(room.b)[room.n - 1].label : room.b.title || room.b.name : '' };
}
