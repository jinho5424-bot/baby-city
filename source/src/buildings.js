// Every building in town can be entered, on every floor: one floor at a time is built on the way in, from the building's size and
// what floorplan.js says is there, with stairs up to the roof and a lift in the taller ones.
// Doors and roof exits come from world.buildings (world.js); furniture and materials are shared with home.js.
import * as THREE from 'three';
import * as T from './tex.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import { world, groundY } from './world.js';
import { plan, seedOf } from './floorplan.js';
import { PIECES_UP, TRADES_UP } from './upstairs.js';
import { CX, FURN, kit, mat, box, cyl, tileTex } from './home.js';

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

// ---------------------------------------------------------------- what each trade looks like: floor, walls, pieces, service at the counter
const S_ = (floor, wall, items, serve = null, o = {}) => ({ floor, wall, items, serve, ...o });
const TRADES = {
	retail: S_('tile', '#e9e7e0', ['goods', 'goods', 'goods', 'fridge'], 'store'),
	shop: S_('tile', '#e4dfd2', ['goods', 'shelf', 'goods', 'plant']),
	food: S_('wood', '#d8c09a', ['table', 'table', 'plant', 'table'], 'food'),
	cafe: S_('wood', '#8a6f58', ['table', 'coffee', 'table', 'plant'], 'food'),
	clothes: S_('wood', '#efeae2', ['clothes', 'clothes', 'plant', 'clothes'], 'clothes'),
	barber: S_('tile', '#dfe4e4', ['barberchair', 'barberchair', 'plant'], 'barber'),
	play: S_('rug', '#2f2a48', ['arcade', 'arcade', 'chair', 'arcade'], 'arcade', { neon: 1 }),
	pool: S_('rug', '#2f4a3c', ['pool', 'chair', 'pool'], null),
	club: S_('rug', '#3a2338', ['sofa', 'coffee', 'piano', 'sofa'], null, { neon: 1 }),
	pc: S_('rug', '#2a3140', ['desk', 'desk', 'desk'], null, { neon: 1 }),
	gym: S_('rug', '#5a5f66', ['bench', 'bench', 'plant', 'bench']),
	bank: S_('tile', '#e6dfce', ['sofa', 'plant', 'desk', 'plant'], 'bank'),
	broker: S_('tile', '#dfe3e8', ['desk', 'plant', 'desk'], 'stock'),
	medical: S_('tile', '#e8f0f0', ['hospitalbed', 'plant', 'hospitalbed', 'chair'], 'medical'),
	hotel: S_('tile', '#d9c6a0', ['sofa', 'plant', 'coffee', 'chair'], 'hotel'),
	guns: S_('wood', '#5b5a54', ['shelf', 'crates', 'goods'], 'guns'),
	dealer: S_('tile', '#e8e8e6', ['plant', 'sofa'], 'cars', { cars: ['hatch', 'pickup'], h: 4 }),
	workshop: S_('concrete', '#9aa0a2', ['workbench', 'crates', 'rackwall', 'workbench'], null, { h: 4.8 }),
	depot: S_('concrete', '#8f979a', ['rackwall', 'crates', 'rackwall', 'crates'], null, { h: 5.4 }),
	office: S_('rug', '#dfe2e4', ['desk', 'desk', 'shelf', 'plant']),
	library: S_('wood', '#d9cdb8', ['shelf', 'shelf', 'table', 'shelf']),
	gallery: S_('wood', '#f1efea', ['coffee', 'plant'], null, { art: 1 }),
	cinema: S_('rug', '#40262a', ['seats'], null, { screen: 1, h: 4.6, noLane: 1 }),
	school: S_('wood', '#e6e3d2', ['schooldesk'], null, { board: 1 }),
	church: S_('wood', '#efe8da', ['pew'], null, { h: 5.6, cross: 1 }),
	house: S_('wood', '#e6dcc8', ['sofa', 'tv', 'table', 'shelf', 'kitchen', 'plant', 'bed', 'lamp'], null, { nobody: 1 }),
	lobby: S_('tile', '#d9d6cd', ['mailboxes', 'sofa', 'plant', 'plant'], null, { sparse: 1 }),
	barn: S_('concrete', '#8a5a3c', ['hay', 'crates', 'hay', 'workbench'], null, { h: 4.4, nobody: 1 }),
	stadium: S_('concrete', '#c9ccc8', ['seats', 'plant', 'bench', 'trophy']),
	lighthouse: S_('concrete', '#f0ece4', ['lamp', 'crates'], null, { nobody: 1, h: 4 }),
};
Object.assign(TRADES, TRADES_UP);
const BY_NAME = {
	retail: ['PX', '구멍가게', '기념품', '치즈 가게', '편의점', '마트', 'MARKET', '백화점'], cafe: ['전통 찻집', '한옥 카페', '궁궐 찻집', '카페', '빵집'], food: ['병영식당', '한정식', '레스토랑', '스시', '핫도그', '치킨집', '피자', '버거', '국밥집', '중국집', '분식', '횟집', '고깃집', '수산시장'],
	clothes: ['옷가게', '의류'], barber: ['BARBER', '미용실'], play: ['오락실', '볼링장'], pool: ['당구장'], club: ['노래방', '클럽', '카지노'], pc: ['PC방'], gym: ['헬스장'], bank: ['은행'], broker: ['증권사'],
	medical: ['의무대', '피부과', 'HARBOR HOSPITAL', 'CLINIC', '약국'], hotel: ['모텔', '그랜드 호텔', '하버 호텔', '오션 호텔', '호텔 로비'], guns: ['HARBOR RANGE'], dealer: ['HARBOR MOTORS'], workshop: ['레이싱 센터', 'AUTO SERVICE', '정비창', '선박 정비소', 'PARTS', '제철소'],
	depot: ['WAREHOUSE', 'DEPOT', '공장', '물류센터'], office: ['사령부', '마을회관', '관제소', '항만 사무소', '산림 관리소', '응애대학교 본관', '경찰서', '소방서', '우체국', '구청'], library: ['도서관', '서점'], gallery: ['응애궁 정전', '응애궁 침전', '미술관'], cinema: ['극장', '영화관'], school: ['응애 고등학교'],
};
const tradeOf = {}; for (const k in BY_NAME) for (const n of BY_NAME[k]) tradeOf[n] = k;
const trade = b => b.type === 'shop' ? tradeOf[b.name] || 'shop' : b.type;
const SERVE = { store: '물건 고르기', food: '주문하기', clothes: '옷 고르기', barber: '머리·타투 하기', arcade: '게임하기', bank: '은행 업무 보기', stock: '주식 거래', medical: '치료 받기', hotel: '객실 잡기', guns: '무기 보기', cars: '차량 구매 상담' };
const USABLE = { sofa: '앉아서 쉬기', chair: '앉아서 쉬기', tv: 'TV 켜기·끄기', bench: '운동하기', mic: '노래하기', piano: '연주하기' };

export function createBuildings(ctx, home) {
	const { game, S, pressed, toast, scene } = ctx;
	let room = null;

	const enter = (b, fromRoof = false) => build(b, fromRoof ? plan(b).length : 1, fromRoof ? 'stair' : 'door');
	function goFloor(n, at) { const b = room.b; ctx.scene.remove(room.group); dispose(); build(b, n, at); }
	// at: where the player arrives ('door', 'stair' or 'lift')
	function build(b, n0, at) {
		const floors = plan(b), N = floors.length; n0 = clamp(n0, 1, N);
		const seed = seedOf(b, n0), up = n0 > 1, spec = floors[n0 - 1];
		const kind = up ? (spec.piano ? 'music' : spec.kind) : trade(b), R = TRADES[kind], along = b.front < 2, slim = b.upper && n0 > b.upper.from ? b.upper.inset * 2 : 0;
		const w = clamp((along ? b.x1 - b.x0 : b.z1 - b.z0) - .8 - slim, 7, 20), d = clamp((along ? b.z1 - b.z0 : b.x1 - b.x0) - .8 - slim, 7, 14), h = R.h || 3.2;
		const g = new THREE.Group(), k = kit(), solids = [], objs = [], own = [];
		room = { b, kind, R, w, d, h, group: g, objs, own, cars: [], people: [], staff: null, n: n0, N, stair: { x: CX + w / 2 - 1.2, z: d / 2 }, lift: N > 3 ? { x: CX + w / 2 - 2.75, z: d / 2 } : null, counter: null, stale: true };
		// shell
		const wm = new THREE.MeshStandardMaterial({ color: R.walls ? R.walls[seed % R.walls.length] : R.wall, roughness: .92, normalMap: T.fabric().normalMap, normalScale: new THREE.Vector2(.3, .3) });
		const fm = new THREE.MeshStandardMaterial(R.floor === 'tile' ? { color: 0xe6e4df, map: tileTex(), roughness: .2 } : R.floor === 'wood' ? { color: 0xc49a70, map: T.wood().map, normalMap: T.wood().normalMap, roughness: .45 } : R.floor === 'rug' ? { color: 0x4c5160, normalMap: T.fabric().normalMap, roughness: 1 } : { color: 0x9a9b98, map: T.plaster().map, roughness: .85 });
		own.push(wm, fm);
		const fg = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), uv = fg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / 1.4, uv.getY(i) * d / 1.4);
		const fl = new THREE.Mesh(fg, fm); fl.position.x = CX; fl.receiveShadow = true; g.add(fl);
		const walls = new THREE.Mesh(MD.merge([[w + .4, .2, 0, d / 2 + .1], [w + .4, .2, 0, -d / 2 - .1], [.2, d, w / 2 + .1, 0], [.2, d, -w / 2 - .1, 0]].map(([a, c, x, z]) => MD.xf(new THREE.BoxGeometry(a, h, c), [x, h / 2, z], [0, 0, 0]))), wm); walls.position.x = CX; walls.receiveShadow = true; g.add(walls);
		k.add('ceil', new THREE.BoxGeometry(w + .4, .12, d + .4), 0, h + .06, 0);
		for (const [x0, z0, x1, z1] of [[-w / 2 - .5, -d / 2 - .5, w / 2 + .5, -d / 2], [-w / 2 - .5, d / 2, w / 2 + .5, d / 2 + .5], [-w / 2 - .5, -d / 2, -w / 2, d / 2], [w / 2, -d / 2, w / 2 + .5, d / 2]]) solids.push({ x0: CX + x0, z0, x1: CX + x1, z1, h: 9, kind: 'building' });
		// front: door in the middle, daylight through the windows beside it
		const gm = ctx.cityView.mat, panes = [];
		const pane = (x, y, pw, ph) => { panes.push(MD.xf(new THREE.PlaneGeometry(pw, ph), [x, y, -d / 2 + .012], [0, 0, 0])); for (const [a, c, W, H] of [[0, ph / 2, pw + .1, .07], [0, -ph / 2, pw + .1, .07], [-pw / 2, 0, .07, ph], [pw / 2, 0, .07, ph]]) k.add('white', new THREE.BoxGeometry(W, H, .07), x + a, y + c, -d / 2 + .03); };
		const tallGlass = up && N > 9; // office towers are glazed from knee height to the ceiling
		for (const s of [-1, 1]) for (let x = 1.9; x + .8 < w / 2; x += 1.9) if (tallGlass) pane(s * x, 1.65, 1.78, 2.5); else pane(s * x, 1.65, 1.5, 1.6);
		if (up) pane(0, 1.65, tallGlass ? 1.9 : 1.5, tallGlass ? 2.5 : 1.6);
		else for (const s of [-1, 1]) { panes.push(MD.xf(new THREE.PlaneGeometry(.7, 2), [s * .4, 1.12, -d / 2 + .03], [0, 0, 0])); k.add('black', new THREE.BoxGeometry(.07, 2.3, .1), s * .8, 1.15, -d / 2 + .05).add('gold', new THREE.BoxGeometry(.03, .6, .05), s * .08, 1.1, -d / 2 + .1); }
		if (!up) k.add('black', new THREE.BoxGeometry(1.67, .1, .1), 0, 2.3, -d / 2 + .05).add('black', new THREE.BoxGeometry(.05, 2.3, .08), 0, 1.15, -d / 2 + .05).add('red', new THREE.BoxGeometry(1.7, .02, 1), 0, .01, -d / 2 + .7);
		const pm = new THREE.Mesh(MD.merge(panes), gm); pm.position.x = CX; g.add(pm);
		// ceiling lights and skirting
		for (let x = -w / 2 + 1.8; x < w / 2 - .8; x += 3.4) for (let z = -d / 2 + 1.8; z < d / 2 - .8; z += 3.6) k.add('lamp', new THREE.BoxGeometry(1.2, .05, .3), x, h - .03, z);
		k.add('white', new THREE.BoxGeometry(w, .1, .03), 0, .05, d / 2 - .015); for (const s of [-1, 1]) k.add('white', new THREE.BoxGeometry(.03, .1, d), s * (w / 2 - .015), .05, 0);
		// stairs to the roof, back right
		const sx = w / 2 - 1.2; k.add('metal', new THREE.BoxGeometry(1.1, 2.15, .08), sx, 1.08, d / 2 - .04).add('black', new THREE.BoxGeometry(1.24, .08, .12), sx, 2.19, d / 2 - .05).add('gold', new THREE.BoxGeometry(.2, .04, .08), sx - .38, 1.05, d / 2 - .12); for (const s of [-1, 1]) k.add('black', new THREE.BoxGeometry(.07, 2.2, .12), sx + s * .58, 1.1, d / 2 - .05);
		if (room.lift) { // lift doors beside the stairs
			const lx = sx - 1.55; k.add('metal', new THREE.BoxGeometry(.53, 2.1, .06), lx - .27, 1.05, d / 2 - .03).add('metal', new THREE.BoxGeometry(.53, 2.1, .06), lx + .27, 1.05, d / 2 - .03).add('black', new THREE.BoxGeometry(1.3, .1, .1), lx, 2.15, d / 2 - .05).add('screen', new THREE.BoxGeometry(.3, .12, .04), lx, 2.3, d / 2 - .04).add('gold', new THREE.BoxGeometry(.1, .22, .04), lx - .8, 1.15, d / 2 - .03);
			for (const s of [-1, 1]) k.add('black', new THREE.BoxGeometry(.08, 2.15, .1), lx + s * .61, 1.07, d / 2 - .05);
		}
		const sign = (t, x, y, z, sw, bg, fg2, ry = Math.PI) => { const tx = T.signTexture(t, bg, fg2), m = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .8, roughness: .5 }), o = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), m); own.push(m); m.userData.tex = tx; o.position.set(CX + x, y, z); o.rotation.y = ry; g.add(o); };
		sign(N === 1 ? '계단 · 옥상' : `계단 · ${n0}층`, sx, 2.45, d / 2 - .02, 1.4, '#0b3a1c', '#d8ffe4'); if (!up) sign('출구', 0, 2.55, -d / 2 + .02, .9, '#0b3a1c', '#d8ffe4', 0);
		// counter with a member of staff behind it, back left
		const taken = [[-.8, -d / 2, .8, d / 2 - 2.4], [0, d / 2 - 2.4, w / 2, d / 2], [-1.2, -d / 2, 1.2, -d / 2 + 1.8]]; if (R.noLane) taken.shift(); if (up) taken.pop();
		if (room.lift) taken.push([sx - 2.4, d / 2 - 2, sx - .7, d / 2]);
		if (!R.nobody && !R.board && !R.cross && !R.screen && !R.cells && (!up || R.serve)) {
			const cw = Math.min(3, w / 2 - 1.2), cxx = -w / 2 + .5 + cw / 2, cz = d / 2 - 1.7;
			k.add('dark', box(cw, 1, .6), cxx, .5, cz).add('white', box(cw + .08, .05, .68, .01), cxx, 1.02, cz).add('black', box(.42, .3, .04), cxx - cw / 4, 1.22, cz).add('screen', box(.36, .24, .01, .003), cxx - cw / 4, 1.23, cz + .025);
			solids.push({ x0: CX + cxx - cw / 2, x1: CX + cxx + cw / 2, z0: cz - .3, z1: cz + .3, h: 1.05, kind: 'prop' });
			taken.push([-w / 2, cz - 1.4, cxx + cw / 2 + .3, d / 2]); room.counter = { x: CX + cxx, z: cz, w: cw };
			sign(up ? spec.label : ctx.biz?.sign(b) || b.name, cxx, Math.min(2.6, h - .6), d / 2 - .02, Math.min(3, cw), '#1d2a2a', '#f4e7c0');
			room.staff = person(cxx, cz + .75, Math.PI, seed);
		}
		// furniture that stands more than once is one instanced draw per material, collected here and built at the end
		const spots = {};
		const put = (t, x, z, q) => { // q: quarter turns
			const f = DEF[t], fw = q % 2 ? f.d : f.w, fd = q % 2 ? f.w : f.d; (spots[t] ||= []).push([x, z, q * Math.PI / 2]); objs.push({ t, x: CX + x, z, r: Math.max(fw, fd) / 2 });
			if (f.h) solids.push({ x0: CX + x - fw / 2, x1: CX + x + fw / 2, z0: z - fd / 2, z1: z + fd / 2, h: f.h, kind: 'prop' });
		};
		const wide = Math.min(6, w * .5);
		if (R.cells) cells(R, k, g, wm, solids, taken, w, d, h, seed);
		if (R.screen) { k.add('black', box(wide + .2, 2.7, .06), -.6, 2.5, d / 2 - .04).add('screen', box(wide, 2.5, .02, .004), -.6, 2.5, d / 2 - .08); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.board) { k.add('wood', box(4.2, 1.4, .05), -1, 1.6, d / 2 - .03).add('felt', box(4, 1.2, .03, .004), -1, 1.6, d / 2 - .06).add('dark', box(1, 1.1, .5), -1, .55, d / 2 - 1.2); solids.push({ x0: CX - 1.5, x1: CX - .5, z0: d / 2 - 1.45, z1: d / 2 - .95, h: 1.1, kind: 'prop' }); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.cross) { k.add('gold', box(.14, 2.2, .1), 0, 3.2, d / 2 - .06).add('gold', box(1.2, .14, .1), 0, 3.7, d / 2 - .06).add('white', box(2.2, 1, .8), 0, .5, d / 2 - 1.2); solids.push({ x0: CX - 1.1, x1: CX + 1.1, z0: d / 2 - 1.6, z1: d / 2 - .8, h: 1, kind: 'prop' }); taken.push([-w / 2, d / 2 - 2.6, w / 2, d / 2]); }
		if (R.neon) for (const s of [-1, 1]) k.add('lamp', new THREE.BoxGeometry(.04, .04, d - .2), s * (w / 2 - .03), h - .4, 0).add('screen', new THREE.BoxGeometry(.04, .1, d - .2), s * (w / 2 - .03), 1.2, 0);
		if (R.art) for (const s of [-1, 1]) for (let z = -d / 2 + 1.6; z < d / 2 - 2.8; z += 2.1) { const o = FURN.painting.make(); o.position.set(CX + s * (w / 2 - .03), 1.6, z); o.rotation.y = -s * Math.PI / 2; g.add(o); }
		if (R.cars) R.cars.forEach((t, i) => {
			const V = MD.VEHICLES[t], x = (i ? 1 : -1) * (w / 4 + .4), z = -d / 2 + 4.4; if (w < 11) return;
			const o = MD.makeVehicle(t, V.color); o.userData.show = true; AS.registerCar(o); o.position.set(CX + x, 0, z); o.rotation.y = i ? .35 : -.35; g.add(o); room.cars.push(o);
			solids.push({ x0: CX + x - 1.4, x1: CX + x + 1.4, z0: z - 2.3, z1: z + 2.3, h: 1.5, kind: 'prop' }); taken.push([x - 1.6, z - 2.6, x + 1.6, z + 2.6]);
		});
		// furniture on a loose grid either side of the aisle, skipping whatever does not fit
		const fits = (x0, z0, x1, z1) => x0 > -w / 2 + .04 && x1 < w / 2 - .04 && z0 > -d / 2 + .3 && z1 < d / 2 - .05 && !taken.some(q => x0 < q[2] && x1 > q[0] && z0 < q[3] && z1 > q[1]);
		const step = R.sparse ? 3.6 : R.tight ? 1.9 : ['pew', 'seats', 'schooldesk'].includes(R.items[0]) ? 1.35 : 2.5, gap = R.items[0] === 'schooldesk' ? 1.5 : 2.9;
		let n = seed % (R.items.length || 1);
		if (R.items.length) for (let z = -d / 2 + 1.9; z < d / 2 - .8; z += step) for (let i = 0; ; i++) {
			const off = (R.noLane ? 0 : 2.35) + Math.floor(i / 2) * gap; if (off > w / 2 - .5) break;
			if (!off && i) continue;
			const x = (i % 2 ? 1 : -1) * off, t = R.items[n % R.items.length], f = DEF[t], was = n;
			// try upright, then turned to face the aisle
			for (const turn of [0, 1]) { const fw = turn ? f.d : f.w, fd = turn ? f.w : f.d; if (!fits(x - fw / 2, z - fd / 2, x + fw / 2, z + fd / 2)) continue;
				put(t, x, z, turn ? (x < 0 ? 1 : 3) : 0);
				taken.push([x - fw / 2 - .75, z - fd / 2 - (step < 2 ? .3 : .55), x + fw / 2 + .75, z + fd / 2 + (step < 2 ? .3 : .55)]); n++; break;
			}
			if (n === was) n++; // does not fit here: try the next piece in the next spot
		}
		if (R.cells) furnishCells(R, taken, put, w, d, seed);
		for (const t in spots) {
			const m = DEF[t].make(S), o = m.build ? m.build() : m, L = spots[t];
			if (L.length < 3 || o.children.some(c => !c.isMesh || c.children.length || c.userData.shared)) L.forEach(([x, z, ry], i) => { const c = i ? o.clone() : o; c.position.set(CX + x, 0, z); c.rotation.y = ry; g.add(c); });
			else for (const c of o.children) { const im = new THREE.InstancedMesh(c.geometry, c.material, L.length); im.castShadow = c.castShadow; im.receiveShadow = true; L.forEach(([x, z, ry], i) => im.setMatrixAt(i, M4.makeRotationY(ry).setPosition(CX + x, 0, z))); im.computeBoundingSphere(); g.add(im); }
		}
		// a few people about the place, standing where there is room
		const crowd = up ? R.people || 0 : ctx.biz?.guests(b) || 0; // downstairs: customers of the player's own shop
		for (let i = 0, a = 0; i < (ctx.isMobile ? Math.min(up ? 1 : 2, crowd) : crowd) && a < 24; a++) {
			const x = R.cells ? (a % 2 ? .45 : -.45) : ((seed >> a) % 7 / 6 - .5) * (w - 2), z = -d / 2 + 1.5 + ((seed >> (a + 3)) % 11) / 10 * (d - 5);
			if (solids.some(s => CX + x > s.x0 - .4 && CX + x < s.x1 + .4 && z > s.z0 - .4 && z < s.z1 + .4) || room.people.some(e => Math.hypot(e.pos.x - CX - x, e.pos.z - z) < 1.1)) continue;
			person(x, z, (seed >> a) % 6, seed + a * 31 + 1); i++;
		}
		const fx = k.build(); fx.position.x = CX; fx.children.forEach(o => { o.castShadow = false; }); g.add(fx);
		const back = b.door.clone(); g.userData.indoor = true;
		const spawn = at === 'stair' ? new V3(room.stair.x, 0, d / 2 - 1.1) : at === 'lift' && room.lift ? new V3(room.lift.x, 0, d / 2 - 1.1) : new V3(CX, 0, -d / 2 + 1.2);
		ctx.openZone({ kind: 'bldg', of: b, name: N > 1 ? `${b.name} ${n0}층${up ? ' · ' + spec.label : ''}` : b.name, back, backYaw: b.yaw, cx: CX, group: g, solids, h, spawn, yaw: at === 'door' ? 0 : Math.PI, light: { y: h - .7, z: 0, i: (14 + w * d * .16) * (R.cells ? .38 : R.dim ? .55 : 1), color: R.neon ? 0xd9b0ff : R.cool ? 0xcfe6ff : R.dim ? 0xffc890 : 0xfff0dc, dist: 34 }, env: R.cells && !R.neon ? .6 : .42, hemi: R.neon || R.dim ? .4 : R.cells ? 1.1 : .75, sun: false });
	}
	function person(x, z, yaw, seed) {
		const e = new ctx.Human({ shirt: MD.SHIRTS[seed % MD.SHIRTS.length], pants: MD.PANTS[seed % MD.PANTS.length], skin: MD.SKINS[(seed >> 3) % MD.SKINS.length], hair: MD.HAIRS[(seed >> 5) % MD.HAIRS.length] }, CX + x, z);
		e.pos.y = 0; e.yaw = yaw; e.seed = seed % 100000; e.model.userData.indoor = true; room.people.push(e); return e;
	}
	// a corridor down the middle with rooms on both sides; walls, or bars for a jail. room.cells keeps each room's inside.
	const HALL = 1.08, GAP = 1.1;
	function cells(R, k, g, wm, solids, taken, w, d, h) {
		const z0 = -d / 2, z1 = d / 2 - 2.4, n = Math.max(1, Math.round((z1 - z0) / 3.9)), len = (z1 - z0) / n, geos = [], T_ = .12;
		room.cells = []; taken.length = 0; taken.push([0, d / 2 - 2.4, w / 2, d / 2], [-w / 2, z1 + .1, w / 2, d / 2]);
		const wall = (x0, za, x1, zb, y = 0) => {
			const W = Math.max(T_, x1 - x0), D = Math.max(T_, zb - za), x = (x0 + x1) / 2, z = (za + zb) / 2;
			if (R.bars && !y) { const m = Math.round(Math.max(W, D) / .14); for (let i = 0; i <= m; i++) k.add('metal', cyl(.016, .016, 2.6, 6), W > D ? x0 + i / m * W : x, 1.3, W > D ? z : za + i / m * D); for (const q of [.1, 1.3, 2.55]) k.add('metal', new THREE.BoxGeometry(W > D ? W : .04, .05, W > D ? .04 : D), x, q, z); }
			else geos.push(MD.xf(new THREE.BoxGeometry(W, h - y, D), [x, (h + y) / 2, z], [0, 0, 0]));
			if (!y) solids.push({ x0: CX + x - W / 2, x1: CX + x + W / 2, z0: z - D / 2, z1: z + D / 2, h: 9, kind: 'building' });
		};
		for (const s of [-1, 1]) for (let i = 0; i < n; i++) {
			const a = z0 + i * len, b = a + len, m = (a + b) / 2, x = s * HALL, X0 = Math.min(x, s * w / 2), X1 = Math.max(x, s * w / 2);
			wall(x, a, x, m - GAP / 2); wall(x, m + GAP / 2, x, b); if (!R.bars) wall(x, m - GAP / 2, x, m + GAP / 2, 2.15);
			wall(X0, b, X1, b);
			if (!R.bars) for (const q of [-1, 1]) k.add('white', new THREE.BoxGeometry(.2, 2.15, .06), x, 1.07, m + q * GAP / 2); // door frame
			if (!R.bars) k.add('white', new THREE.BoxGeometry(.2, .07, GAP + .1), x, 2.15, m).add('white', new THREE.BoxGeometry(.95, 2.05, .045), x + s * .55, 1.03, m + GAP / 2 - .02).add('metal', new THREE.BoxGeometry(.12, .03, .1), x + s * .92, 1, m + GAP / 2 - .05); // open door
			room.cells.push({ s, x0: X0 + (s > 0 ? T_ / 2 : 0), x1: X1 - (s > 0 ? 0 : T_ / 2), z0: a + (i ? T_ / 2 : .05), z1: b - T_ / 2 });
			taken.push(s > 0 ? [0, m - GAP / 2 - .1, x + 1.1, m + GAP / 2 + .1] : [x - 1.1, m - GAP / 2 - .1, 0, m + GAP / 2 + .1]);
		}
		if (geos.length) { const o = new THREE.Mesh(MD.merge(geos), wm); o.position.x = CX; o.receiveShadow = true; g.add(o); }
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
		room.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); });
		for (const m of room.own) { m.userData.tex?.dispose(); m.dispose(); }
		for (const e of room.people) { AS.wantAvatar(e.model, false); scene.remove(e.model); }
		room = null;
	}

	// ------------------------------------------------ prompts
	function interact(dt) {
		const p = ctx.player(), n = ctx.night(), { stair, lift, counter, staff, R, d, b, N } = room, F = pressed.has('f'), up = room.n > 1;
		if (room.stale || Math.abs(n - room.seenAt) > .12) { // the view from this floor; again when dusk or dawn has moved on
			room.stale = false; room.seenAt = n; const s = b.upper && room.n > b.upper.from ? b.upper.inset : 0, o = 1 + s;
			ctx.cityView.shoot(b.door.x - Math.sin(b.yaw) * o, Math.min((room.n - 1) * (b.fh || 3.2), 400) + 1.75, b.door.z - Math.cos(b.yaw) * o, b.yaw);
		}
		mat.screen().emissiveIntensity = .9 + Math.sin(game.time * 5) * .1;
		if (staff) { // turns to whoever walks in
			const to = Math.atan2(p.pos.x - staff.pos.x, p.pos.z - staff.pos.z); staff.yaw += Math.atan2(Math.sin(to - staff.yaw), Math.cos(to - staff.yaw)) * Math.min(1, dt * 4); staff.pose();
		}
		for (const e of room.people) { if (e !== staff) e.pose(); if (ctx.real()) AS.wantAvatar(e.model, true, e.seed); }
		if (!up && Math.hypot(p.pos.x - CX, p.pos.z + d / 2) < 1.3) { if (F) { ctx.leave(); return ''; } return '<kbd>F</kbd> 밖으로 나가기'; }
		if (lift && Math.hypot(p.pos.x - lift.x, p.pos.z - lift.z) < 1.5 && Math.abs(p.pos.x - lift.x) < Math.abs(p.pos.x - stair.x)) { if (F) ctx.openShop('lift'); return '<kbd>F</kbd> 엘리베이터 타기'; }
		if (Math.hypot(p.pos.x - stair.x, p.pos.z - stair.z) < 1.5) {
			const top = room.n === N;
			if (F && (!top || b.roof)) { if (top) ctx.leave(b.roof); else goFloor(room.n + 1, 'stair'); return ''; }
			if (up && pressed.has('r')) { goFloor(room.n - 1, 'stair'); return ''; }
			const down = up ? `<kbd>R</kbd> ${room.n - 1}층으로` : '';
			return [top && !b.roof ? '' : `<kbd>F</kbd> ${top ? '옥상으로' : `${room.n + 1}층으로`} 올라가기`, down].filter(Boolean).join(' · ');
		}
		if (counter && Math.abs(p.pos.x - counter.x) < counter.w / 2 + .7 && Math.abs(p.pos.z - counter.z) < 1.5) {
			const own = up ? '' : ctx.biz?.counter(b) || ''; // buying or running this shop (business.js)
			if (R.serve && F) serve(R.serve);
			if (R.serve || own) return [R.serve && `<kbd>F</kbd> ${SERVE[R.serve]}`, own].filter(Boolean).join(' · ');
		}
		let best = null, bd = .95; for (const q of room.objs) if (USABLE[q.t]) { const e = Math.hypot(q.x - p.pos.x, q.z - p.pos.z) - q.r; if (e < bd) { bd = e; best = q; } }
		if (best) { if (F) home.use(DEF[best.t].use, best); return `<kbd>F</kbd> ${USABLE[best.t]}`; }
		return '';
	}
	function serve(k) { if (k === 'bank' || k === 'stock') ctx.openApp(k); else ctx.openShop(k); }
	const heal = () => { S.health = 100; };
	const MENUS = { // same prices and effects as the convenience store where there is an equivalent
		food: ['🍽️', '주문하면 바로 먹어요.', [['든든한 한 끼', '배고픔 가득', 12, () => { S.hunger = 100; }], ['간단한 간식', '배고픔 +45', 8, () => { S.hunger = Math.min(100, (S.hunger ?? 100) + 45); }], ['커피 한 잔', '피로 회복 +40', 4, () => { S.energy = Math.min(100, (S.energy ?? 100) + 40); }]]],
		medical: ['🏥', '다친 곳을 치료해요.', [['치료 받기', '체력 완전 회복', 60, heal]]],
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
		const M = MENUS[kind]; if (!M || !room) return false;
		ctx.title(`${M[0]} ${room.n > 1 ? plan(room.b)[room.n - 1].label : room.b.name}`, M[1]);
		for (const [t, d, price, fn] of M[2]) ctx.item(list, '#e7ca79', t, d, price, true, () => { fn(); if (kind !== 'hotel') { toast(`${t} · ${d}`); ctx.reopen(kind); } });
		return true;
	}
	// at a street door. When F already does something here (shop, car), going in is on R.
	function enterPrompt(prompt) {
		const p = ctx.player(), b = nearest(q => q.door, 2); if (!b || p.pos.y > groundY(p.pos.x, p.pos.z) + 2.4) return prompt;
		if (b.type === 'myhome' || prompt.includes('<kbd>R</kbd>')) return prompt;
		const key = prompt.includes('<kbd>F</kbd>') ? 'r' : 'f';
		if (pressed.has(key)) { pressed.delete(key); enter(b); return ''; }
		return `${prompt ? prompt + ' · ' : ''}<kbd>${key.toUpperCase()}</kbd> ${key === 'r' ? '안으로 들어가기' : b.name + ' 들어가기'}`;
	}
	function roofPrompt() {
		const y = ctx.player().pos.y, b = nearest(q => q.roof, 2.2); if (!b || Math.abs(y - b.roof.y) > 1.5) return '';
		if (pressed.has('f')) { pressed.delete('f'); if (b.type === 'myhome') home.enter('base', '우리 집', new V3(world.pois.home.x, 0, world.pois.home.z + .6)); else enter(b, true); return ''; }
		return '<kbd>F</kbd> 건물 안으로 내려가기';
	}
	function nearest(at, r) { const p = ctx.player().pos; let best = null; for (const b of world.buildings) { const q = at(b); if (!q) continue; const e = Math.hypot(q.x - p.x, q.z - p.z); if (e < r) { r = e; best = b; } } return best; }
	return { enter, goFloor, planOf: plan, interact, shop, dispose, enterPrompt, roofPrompt, get room() { return room; } };
}
