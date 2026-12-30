// Builds the town of 응애마을 in 3D (meters). Layout follows the original 2D map (scale 1px = 0.1m).
import { late } from './stow.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';
import * as MD from './models.js';
import { farProp } from './perf.js';
import { LOOK, dressCity } from './streets.js';
import { takesPart, leafDepth } from './seasons.js';
import { inSpace } from './space.js';
import { topOf, rayParts } from './hitbox.js';
import { partsOf, softNear } from './shapes.js';
import { buildRegions } from './regions.js';
import { bankFront } from './bankfront.js';
import { buildStations } from './stations.js';
import * as SF from './surface.js';
import { dress, WALLS, FRAME_COLOURS, windowGeo, barsGeo, windowGlass, shopInside, shopTag, shopSub, nameHash, doorParts } from './facade.js';
import { nameAt } from './land2.js';
import { schoolAt } from './schools.js';
import { inSeoul, guAt, streetName, greenAt, spanAt, estateAt, below } from './seoulland.js';
import { nodesNear, edgesNear } from './land.js';
export { nodesNear, edgesNear, inSeoul };
import { ROAD, WALK, CURB, WATER_Y, TOWN, BRIDGES, bridgeY, groundY, surf, SURF, setPier, uneven, districtAt } from './land.js';
export { NODES0, isHighway, isMid, laneFor, straightOn, streetsAt, cityNode, south, RX, RZ, ROAD, WALK, CURB, WATER_Y, TOWN, NODES, isNode, neighbors, nextNode, nearestNode, onStreet, nearestLine, groundY, isLand, shoreDist, toLand, surf, SURF, walkable, shoreAt, groundUnder, nextHop, EDGES, SEGS, DISTRICTS, STATIONS, districtAt, MAP } from './land.js';

// The old town: a full grid in the north-west corner. The rest of the land (land.js) is drawn by regions.js.
const { RX, RZ } = TOWN;

export const ZONE_X = 6000; // beyond this x there is no island, only the indoor room that is open right now (world.zone)
export const world = {
	zone: null, // { solids, h }
	solids: [],    // {x0,z0,x1,z1,h,kind}
	walls: [],     // big opaque boxes made with boxAt(): what is behind them is not drawn (occlude.js)
	lots: [],
	buildings: [], // everything with a door: { name, type, x0, z0, x1, z1, door, out, roof: { x, y, z, yaw } }
	pois: {},      // named interaction points
	deliveries: [],
	lamps: [],     // positions of lamp heads
	targets: [],   // shooting range targets
	signals: null, // traffic light materials
	signalPoles: [], // where the traffic lights stand, for the street cameras (eyes.js)
	farm: null,    // the lot of 푸른 농장 (farm.js)
	water: null,
	districtAt: null,
	labels: [],    // for the minimap
};

THREE.BufferGeometry.prototype.ni = function () { return this.index ? this.toNonIndexed() : this; };
const DISTRICTS = ['솔바람 숲', '별빛 상가', '푸른 농장', '해오름 광장', '달빛 경기장', '꽃길 공원', '바다 시장', '소나무 야영장', '모래 해변', '물류 부두', '해변 코트', '등대 해변'];
const DTYPE = ['woods', 'mall', 'farm', 'mall', 'pitch', 'woods', 'mall', 'woods', 'beach', 'port', 'pitch', 'beach'];
// expansion: downtown core, mixed avenues, industry on the east coast, beaches on the south coast
const NEW_DISTRICTS = { downtown: '하버 시티 도심', commercial: '먹자골목', gas: '주유소', civic: '관공서 거리', industrial: '공업 단지', church: '언덕 성당', school: '응애 고등학교', apartments: '아파트 단지', hotel: '호텔 거리', beach: '남쪽 해변', park: '시민 공원', homes: '주택가', port: '동쪽 부두', stadium: '하버 경기장' };
function newLotType(i, j) {
	const h = ((i * 73856093) ^ (j * 19349663)) >>> 0;
	let t;
	if (j === 7) t = i % 3 === 1 ? 'homes' : 'beach';
	else if (i === 11) t = j % 2 ? 'port' : 'industrial';
	else if (i >= 8 && i <= 10 && j >= 1 && j <= 4) t = (i === 9 && j === 2) ? 'stadium' : 'downtown';
	else t = ['commercial', 'commercial', 'apartments', 'civic', 'gas', 'homes', 'park', 'church', 'school', 'hotel', 'commercial', 'apartments', 'industrial', 'homes'][h % 14];
	return [t, NEW_DISTRICTS[t]];
}

// what stands on block i, j: [kind, name]; nothing outside the grid
function lotAt(i, j) {
	if (i < 0 || j < 0 || i > RX.length - 2 || j > RZ.length - 2) return ['', ''];
	let special = i === 0 && j === 0 ? 'dealer' : i === 1 && j === 0 ? 'market' : i === 2 && j === 1 ? 'park' : i === 0 && j === 1 ? 'garage' : i === 3 && j === 1 ? 'hospital' : i === 3 && j === 2 ? 'range' : i === 4 && j === 3 ? 'harbor' : i === 2 && j === 0 ? 'home' : (i + j) % 4 === 0 ? 'park' : 'homes', name = '';
	if (i >= 5 && i <= 7 && j <= 3) { const k = j * 3 + i - 5; special = DTYPE[k]; name = DISTRICTS[k]; if (special === 'beach') special = 'plaza'; }
	else if (i >= 8 || j >= 4) return newLotType(i, j);
	return [special, name];
}

// ---------------------------------------------------------------- geometry batching
const col = new THREE.Color();
const UNDER = new Set(['road', 'mark', 'walk', 'lot', 'grass', 'sand', 'earth', 'gravel', 'field', 'court', 'track', 'slab', 'base', 'floor', 'line']);
const SEE_THROUGH = new Set(['glassFront', 'balcony', 'wire', 'water']);
// one merged geometry that grows as pieces come in, so that no piece has to be kept until the end (phones have little memory)
class Heap {
	constructor() { this.n = 0; this.room = 0; }
	add(geo, r, g, b) {
		const A = geo.attributes, n = A.position.count, at = this.n, need = at + n;
		if (need > this.room) {
			this.room = Math.max(need, this.room * 2, 96);
			for (const [k, w] of [['p', 3], ['q', 3], ['u', 2], ['c', 3]]) { const old = this[k], a = this[k] = new Float32Array(this.room * w); if (old) a.set(old.subarray(0, at * w)); }
		}
		this.p.set(A.position.array, at * 3); this.q.set(A.normal.array, at * 3); this.u.set(A.uv.array, at * 2);
		for (let i = at * 3, e = need * 3, c = this.c; i < e; i += 3) { c[i] = r; c[i + 1] = g; c[i + 2] = b; }
		this.n = need;
	}
	build() {
		const g = new THREE.BufferGeometry(), n = this.n;
		for (const [k, w, name] of [['p', 3, 'position'], ['q', 3, 'normal'], ['u', 2, 'uv'], ['c', 3, 'color']]) { g.setAttribute(name, new THREE.BufferAttribute(this[k].slice(0, n * w), w)); this[k] = null; }
		return g;
	}
}
class Batch {
	constructor() { this.g = {}; this.tile = null; } // tile: { c } while one piece of the continent is being built, which stays in one piece
	add(key, geo, color) {
		const b = geo.userData.box;
		if (b && !SEE_THROUGH.has(key) && b.x1 - b.x0 > 3 && b.z1 - b.z0 > 3 && b.y1 - b.y0 > 2.5) world.walls.push(b);
		geo = MD.clean(geo);
		col.set(color ?? 0xffffff);
		// split into spatial chunks so frustum culling still helps
		const SIZE = this.ground ? 480 : 120, P = geo.attributes.position.array; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
		for (let i = 0; i < P.length; i += 3) { const x = P[i], z = P[i + 2]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
		const chunks = this.g[this.ground ? key + '|ground' : key] ||= {};
		(chunks[this.tile ? '0,0' : Math.floor((x0 + x1) * .5 / SIZE) + ',' + Math.floor((z0 + z1) * .5 / SIZE)] ||= new Heap()).add(geo, col.r, col.g, col.b);
	}
	build(scene, materials, shadows = true) {
		const out = []; for (const id in this.g) {
			const [k, ground] = id.split('|'), chunks = this.g[id];
			for (const ck in chunks) {
				const mesh = new THREE.Mesh(chunks[ck].build(), materials[k]);
				const [ix, iz] = ck.split(',').map(Number); if (ground) mesh.userData.ground = true; else mesh.userData.chunk = this.tile ? this.tile.c : new THREE.Vector3(ix * 120 + 60, 0, iz * 120 + 60);
				mesh.castShadow = shadows && !ground && !['pond', 'poly', 'track', 'court', 'field', 'slab', 'base', 'floor', 'line', 'road', 'mark', 'grass', 'water', 'sand', 'glassFront', 'shopIn', 'sign', 'lot', 'wire', 'balcony'].includes(k);
				mesh.receiveShadow = true;
				if (UNDER.has(k)) mesh.renderOrder = .5; // ground after everything that stands on it: what is covered costs nothing
				mesh.userData.static = true;
				scene.add(mesh); out.push(mesh);
			}
		}
		this.g = {}; return out;
	}
}

// triplanar-ish world-space UVs
function worldUV(geo, scale = 4) {
	const P = geo.attributes.position, N = geo.attributes.normal;
	const uv = new Float32Array(P.count * 2);
	for (let i = 0; i < P.count; i++) {
		const nx = Math.abs(N.getX(i)), ny = Math.abs(N.getY(i)), nz = Math.abs(N.getZ(i));
		let u, v;
		if (ny >= nx && ny >= nz) { u = P.getX(i); v = P.getZ(i); }
		else if (nx >= nz) { u = P.getZ(i); v = P.getY(i); }
		else { u = P.getX(i); v = P.getY(i); }
		uv[i * 2] = u / scale; uv[i * 2 + 1] = v / scale;
	}
	geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
	return geo;
}

function boxAt(x0, y0, z0, x1, y1, z1, uvScale = 4) {
	const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
	g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
	const out = worldUV(g.ni(), uvScale); out.userData.box = { x0, y0, z0, x1, y1, z1 };
	return out;
}
function planeAt(x0, z0, x1, z1, y = 0, uvScale = 4) {
	const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
	g.rotateX(-Math.PI / 2);
	g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
	return worldUV(g.ni(), uvScale);
}

// ---------------------------------------------------------------- materials
function makeMaterials(light) {
	SF.setLight(light);
	const a = T.street(), pv = T.paving(), sw = T.sidewalk(), gr = T.grass(), pl = T.plaster(), br = T.brick(), rf = T.roofTiles(), gv = T.gravel(), wd = T.wood(), sd = T.sand(), bk = T.bark();
	const std = (o) => new THREE.MeshStandardMaterial(o);
	const M = {
		road: SF.road(std({ map: a.map, normalMap: a.normalMap, roughnessMap: a.roughnessMap, roughness: .95, color: 0xffffff }), T.asphalt(), light),
		mark: std({ color: 0xffffff, roughness: .6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true }),
		walk: SF.pavement(std({ map: pv.map, normalMap: pv.normalMap, roughness: .88, vertexColors: true })),
		grass: SF.wall(std({ map: gr.map, normalMap: gr.normalMap, roughness: .95, vertexColors: true, color: 0xe6d8c8 }), 0, 0),
		lot: std({ map: sw.map, normalMap: sw.normalMap, roughness: .9, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -1 }),
		sand: std({ map: sd.map, normalMap: sd.normalMap, roughness: 1, vertexColors: true }),
		plaster: SF.wall(std({ map: pl.map, normalMap: pl.normalMap, roughness: .9, vertexColors: true }), .6, .7),
		brick: SF.wall(std({ map: br.map, normalMap: br.normalMap, roughnessMap: br.roughnessMap, roughness: .95, vertexColors: true }), .4, .6),
		roof: std({ map: rf.map, normalMap: rf.normalMap, roughness: .7, vertexColors: true }),
		gravel: std({ map: gv.map, normalMap: gv.normalMap, roughness: 1, vertexColors: true }),
		concrete: SF.wall(std({ map: pl.map, normalMap: pl.normalMap, roughness: .85, vertexColors: true, color: 0xb9b6ae }), .45, .3),
		metal: std({ color: 0xffffff, metalness: .8, roughness: .4, vertexColors: true }),
		woodProp: std({ map: wd.map, normalMap: wd.normalMap, roughness: .75, vertexColors: true }),
		glassFront: new THREE.MeshPhysicalMaterial({ color: 0x1a2a30, metalness: .1, roughness: .04, transparent: true, opacity: .55, clearcoat: 1, envMapIntensity: 1.5, vertexColors: true }),
		awning: std({ roughness: .8, vertexColors: true, side: THREE.DoubleSide, normalMap: T.fabric().normalMap }),
		dark: std({ color: 0x222222, roughness: .7, vertexColors: true }),
		sign: std({ roughness: .5, vertexColors: true }),
		wire: std({ color: 0xffffff, roughness: .8, vertexColors: true }),
		leaf: std({ roughness: .42, vertexColors: true }),
		balcony: std({ transparent: true, opacity: .45, roughness: .08, metalness: .2, vertexColors: true }),
	};
	SF.paint(M.mark, a.map);
	for (const [k, set, o, streak, dirt] of [['cladding', T.cladding(), { roughness: 1 }, .3, .5], ['stone', T.stone(), { roughness: 1 }, .35, .5], ['tile', T.tile(), { roughness: 1, envMapIntensity: .8 }, .45, .6], ['panel', T.panel(), { roughness: 1 }, .7, .7], ['sheet', T.sheet(), { roughness: 1, metalness: .25 }, .6, .8]]) M[k] = SF.wall(std({ ...set, vertexColors: true, ...o }), streak, dirt);
	takesPart(M.grass, 'GRASS', 1);
	M.road.defines.SNOW_ROAD = M.mark.defines.SNOW_ROAD = ''; // cars keep it half clear (snowcover.js)
	return M;
}

// ---------------------------------------------------------------- build
// env.rest (phones): a short pause between steps, so that the browser can clear away what the last step left behind
export async function buildWorld(scene, env) {
	T.setSeed(95871);
	const rnd = T.rnd;
	const pick = a => a[(rnd() * a.length) | 0];
	const M = makeMaterials(env.light); M.shopIn = shopInside(env.night);
	const B = new Batch(); await env.rest?.();
	const night = env.night; // {value}
	let winGap = null, doorAt = null; // no windows here: something stands in front of the wall, or there is a door one walks through
	const winFrames = [], winGlass = [], winLit = [], winKind = [];
	const inst = {}; // instanced props: key -> [matrix]
	const addInst = (key, x, y, z, ry = 0, s = 1) => {
		const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(s, s, s));
		(inst[key] ||= []).push(m); if (key === 'signal') world.signalPoles.push({ x, y, z, ry }); // some carry a camera (eyes.js)
	};
	const solid = (x0, z0, x1, z1, h, kind = 'building') => { const s = { x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), h, kind }; world.solids.push(s); return s; };

	// ----- roads
	const X0 = RX[0] - ROAD - 30, X1 = RX.at(-1) + ROAD + 30, Z0 = RZ[0] - ROAD - 30, Z1 = RZ.at(-1) + ROAD + 30;
	// ----- ground: grass island, sand beach all round, sloping into the sea
	const GX0 = X0 - 70, GX1 = X1 + 70, GZ0 = Z0 - 70, GZ1 = Z1 + 18, BEACH = 26;
	world.island = { GX0, GX1, GZ0, GZ1, BEACH };
	B.add('grass', planeAt(GX0, GZ0, GX1, GZ1, -.1, 6), 0xffffff);
	B.add('sand', planeAt(GX0 - BEACH, GZ0 - BEACH, GX1 + BEACH, GZ1 + BEACH, -.13, 6), 0xffffff);
	{
		const ex0 = GX0 - BEACH, ex1 = GX1 + BEACH, ez0 = GZ0 - BEACH, ez1 = GZ1 + BEACH, run = 14, drop = 2.2, a = Math.atan2(drop, run);
		const slope = (len, cx, cz, ry) => { const g = new THREE.PlaneGeometry(len, Math.hypot(run, drop)); g.rotateX(-Math.PI / 2 + a); g.translate(0, -drop / 2 - .13, run / 2); g.rotateY(ry); g.translate(cx, 0, cz); B.add('sand', worldUV(g.ni(), 6), 0xd8c8a8); };
		slope(ex1 - ex0 + 2 * run, (ex0 + ex1) / 2, ez1, 0); slope(ex1 - ex0 + 2 * run, (ex0 + ex1) / 2, ez0, Math.PI);
		slope(ez1 - ez0, ex1, (ez0 + ez1) / 2, Math.PI / 2); slope(ez1 - ez0, ex0, (ez0 + ez1) / 2, -Math.PI / 2);
	}
	for (const x of RX) B.add('road', planeAt(x - ROAD, Z0, x + ROAD, Z1, 0, 8));
	for (const z of RZ) B.add('road', planeAt(X0, z - ROAD, X1, z + ROAD, 0, 8));
	// markings
	const YEL = 0xe8b923, WHT = 0xeeeeea;
	const markX = (x0, x1, z, w, c) => B.add('mark', planeAt(x0, z - w / 2, x1, z + w / 2, .012), c);
	const markZ = (z0, z1, x, w, c) => B.add('mark', planeAt(x - w / 2, z0, x + w / 2, z1, .012), c);
	const segsX = [X0, ...RX.flatMap(x => [x - WALK - 3, x + WALK + 3]), X1];
	const segsZ = [Z0, ...RZ.flatMap(z => [z - WALK - 3, z + WALK + 3]), Z1];
	for (const z of RZ) for (let i = 0; i < segsX.length; i += 2) {
		const a = segsX[i], b = segsX[i + 1];
		markX(a, b, z - .12, .12, YEL); markX(a, b, z + .12, .12, YEL);
		markX(a, b, z - ROAD + .35, .15, WHT); markX(a, b, z + ROAD - .35, .15, WHT);
	}
	for (const x of RX) for (let i = 0; i < segsZ.length; i += 2) {
		const a = segsZ[i], b = segsZ[i + 1];
		markZ(a, b, x - .12, .12, YEL); markZ(a, b, x + .12, .12, YEL);
		markZ(a, b, x - ROAD + .35, .15, WHT); markZ(a, b, x + ROAD - .35, .15, WHT);
	}
	// crosswalks + stop lines at every intersection
	for (const x of RX) for (const z of RZ) {
		for (const s of [-1, 1]) {
			for (let k = -4; k <= 4; k++) {
				const o = k * 1.05;
				B.add('mark', planeAt(x + o - .3, z + s * (WALK + .4), x + o + .3, z + s * (WALK + 2.8), .012), WHT);
				B.add('mark', planeAt(x + s * (WALK + .4), z + o - .3, x + s * (WALK + 2.8), z + o + .3, .012), WHT);
			}
			B.add('mark', planeAt(x + (s < 0 ? -ROAD : 0), z + s * (WALK + 3.3), x + (s < 0 ? 0 : ROAD), z + s * (WALK + 3.7), .012), WHT);
		}
	}

	// ----- blocks (sidewalk slabs + lot surfaces)
	const blockXs = [[X0 - 0, RX[0] - ROAD], ...RX.slice(0, -1).map((x, i) => [x + ROAD, RX[i + 1] - ROAD]), [RX.at(-1) + ROAD, X1]];
	const blockZs = [[Z0, RZ[0] - ROAD], ...RZ.slice(0, -1).map((z, i) => [z + ROAD, RZ[i + 1] - ROAD]), [RZ.at(-1) + ROAD, Z1]];
	for (const [bi, [bx0, bx1]] of blockXs.entries()) for (const [bj, [bz0, bz1]] of blockZs.entries()) {
		B.add('walk', boxAt(bx0, -.2, bz0, bx1, CURB, bz1, 3), LOOK[lotAt(bi - 1, bj - 1)[0]]?.walk ?? 0xffffff); // each neighbourhood has its own paving
	}

	// ----- street furniture along sidewalks
	let lampN = 0;
	const inStreet = (A, v) => A.some(q => Math.abs(q - v) < ROAD + .6); // no lamp or tree in the middle of a crossing
	for (const z of RZ) for (let x = X0 + 10; x < X1 - 5; x += 26) {
		if (RX.some(rx => Math.abs(rx - x) < 13)) continue;
		for (const s of [-1, 1]) {
			const lx = x + (s > 0 ? 13 : 0), lz = z + s * (ROAD + .7);
			if (!inStreet(RX, lx)) {
				addInst('lamp', lx, CURB, lz, s > 0 ? Math.PI : 0);
				world.lamps.push(new THREE.Vector3(lx, 6, lz - s * 1.45));
				solid(lx - .15, lz - .15, lx + .15, lz + .15, 6, 'pole');
			}
			if (lampN++ % 3 === 0) { const turn = rnd() * 6, size = .8 + rnd() * .3; if (inStreet(RX, lx + 6)) continue; addInst('tree', lx + 6, CURB, z + s * 6.6, turn, size); solid(lx + 5.8, z + s * 6.6 - .2, lx + 6.2, z + s * 6.6 + .2, 3, 'trunk'); }
		}
	}
	for (const x of RX) for (let z = Z0 + 10; z < Z1 - 5; z += 26) {
		if (RZ.some(rz => Math.abs(rz - z) < 13)) continue;
		for (const s of [-1, 1]) {
			const lx = x + s * (ROAD + .7), lz = z + (s > 0 ? 13 : 0);
			if (inStreet(RZ, lz)) continue;
			addInst('lamp', lx, CURB, lz, s > 0 ? -Math.PI / 2 : Math.PI / 2);
			world.lamps.push(new THREE.Vector3(lx - s * 1.45, 6, lz));
			solid(lx - .15, lz - .15, lx + .15, lz + .15, 6, 'pole');
		}
	}
	// traffic lights: one per approach on the right-hand side
	const sig = { x: [], z: [] }; // bulbs grouped by axis of traffic they control
	const bulbPos = [5.12, 4.8, 4.48];
	for (const x of RX) for (const z of RZ) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
		const rx = -dz, rz = dx; // right of travel
		const px = x - dx * (WALK + 3.8) + rx * (ROAD + .9), pz = z - dz * (WALK + 3.8) + rz * (ROAD + .9);
		if (px < X0 + 2 || px > X1 - 2 || pz < Z0 + 2 || pz > Z1 - 2) continue;
		const ry = Math.atan2(dz, -dx);
		addInst('signal', px, CURB, pz, ry);
		solid(px - .15, pz - .15, px + .15, pz + .15, 6, 'pole');
		const m = new THREE.Matrix4().makeRotationY(ry);
		bulbPos.forEach((y, i) => {
			const p = new THREE.Vector3(.28, y, 3.9).applyMatrix4(m).add(new THREE.Vector3(px, CURB, pz));
			sig[dx ? 'x' : 'z'].push([p, i, ry]);
		});
	}
	for (let i = 0; i < 120; i++) { const x = pick(RX) + (rnd() > .5 ? 1 : -1) * (ROAD + 1), z = 30 + rnd() * (RZ.at(-1) - 40); if (RZ.some(q => Math.abs(q - z) < 12)) continue; addInst('hydrant', x, CURB, z, rnd() * 6); }
	for (let i = 0; i < 90; i++) { const z = pick(RZ) + (rnd() > .5 ? 1 : -1) * (ROAD + 1.1), x = 30 + rnd() * (RX.at(-1) - 40); if (RX.some(q => Math.abs(q - x) < 12)) continue; addInst('bin', x, CURB, z); solid(x - .3, z - .3, x + .3, z + .3, 1, 'prop'); }

	// ----- buildings
	const facadeColors = ['#c98a72', '#9aaba6', '#b4b493', '#d6c7a5', '#a7929e', '#cfc4b6', '#8fa3b5', '#d9b28c'];
	let winBars = false, winStyle = 0; // which window frames the building under construction gets (facade.js)
	function windowsOn(x0, z0, x1, z1, y0, floors, fh = 3.2, skipFront = null, lit = .35, dry = false) { // dry: only use up the same random numbers

		// four facades
		const faces = [
			[x0, z1, x1, z1, 0],            // south (+z)
			[x1, z0, x0, z0, Math.PI],      // north
			[x1, z1, x1, z0, Math.PI / 2],  // east (+x)
			[x0, z0, x0, z1, -Math.PI / 2], // west
		];
		faces.forEach(([ax, az, bx, bz, ry], fi) => {
			const len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.floor((len - 1.5) / 2.8));
			const step = len / n;
			const nx = Math.sin(ry), nz = Math.cos(ry);
			for (let f = 0; f < floors; f++) {
				if (f === 0 && skipFront === fi) continue;
				for (let k = 0; k < n; k++) {
					if (dry) { if (rnd() < lit) { rnd(); rnd(); } continue; }
					const t = (k + .5) * step / len;
					const x = ax + (bx - ax) * t + nx * .03, z = az + (bz - az) * t + nz * .03, y = y0 + f * fh + fh * .55;
					const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1));
					winFrames.push(m); winGlass.push(m); winKind.push(winStyle | (f === 0 && winBars ? 4 : 0));
					const on = rnd() < lit;
					winLit.push(on ? new THREE.Color().setHSL(.09 + rnd() * .04, .6, .45 + rnd() * .2) : new THREE.Color(0, 0, 0));
					if (f === 0 && doorAt && Math.hypot(x - doorAt[0], z - doorAt[1]) < 1 || winGap && x > winGap.x0 && x < winGap.x1 && z > winGap.z0 && z < winGap.z1) for (const q of [winFrames, winGlass, winKind, winLit]) q.pop();
				}
			}
		});
	}
	// s = the solid under this roof; its roof-top boxes and parapet are stored on it so only someone up there pays for them
	function flatRoof(x0, z0, x1, z1, y, s, hut = true) {
		s.par = .7; s.tops = [];
		if (hut) { // stairwell housing in the north-west corner
			const hx0 = x0 + .7, hx1 = x0 + 3.1, hz0 = z0 + .7, hz1 = z0 + 2.9;
			B.add('concrete', boxAt(hx0, y, hz0, hx1, y + 2.5, hz1, 3), 0xd2cdc2);
			B.add('concrete', boxAt(hx0 - .12, y + 2.5, hz0 - .12, hx1 + .12, y + 2.62, hz1 + .25, 3), 0x9a958c);
			door(x0 + 1.9, hz1, 0, y);
			s.tops.push({ x0: hx0, z0: hz0, x1: hx1, z1: hz1, h: s.h + 2.62 });
			s.exit = { x: x0 + 1.9, y, z: hz1 + 1.1, yaw: 0 };
		}
		B.add('gravel', boxAt(x0 + .3, y, z0 + .3, x1 - .3, y + .05, z1 - .3, 3), 0xffffff);
		const c = 0xc9c5bc;
		B.add('concrete', boxAt(x0, y, z0, x1, y + .7, z0 + .3), c);
		B.add('concrete', boxAt(x0, y, z1 - .3, x1, y + .7, z1), c);
		B.add('concrete', boxAt(x0, y, z0, x0 + .3, y + .7, z1), c);
		B.add('concrete', boxAt(x1 - .3, y, z0, x1, y + .7, z1), c);
		// rooftop AC units / vents
		const n = Math.floor((x1 - x0) * (z1 - z0) / 140) + 1;
		for (let i = 0; i < n; i++) {
			const cx = x0 + 2 + rnd() * (x1 - x0 - 4), cz = z0 + 2 + rnd() * (z1 - z0 - 4);
			if (hut && cx - .7 < x0 + 3.9 && cz - .5 < z0 + 4.9) continue; // keep the stairs clear
			s.tops.push({ x0: cx - .7, z0: cz - .5, x1: cx + .7, z1: cz + .5, h: s.h + 1.1 });
			B.add('metal', boxAt(cx - .7, y, cz - .5, cx + .7, y + 1.1, cz + .5), 0x9a9c9e);
			B.add('dark', boxAt(cx - .45, y + 1.1, cz - .3, cx + .45, y + 1.14, cz + .3), 0x333333);
		}
	}
	function gableRoof(x0, z0, x1, z1, y, color, s, mat = 'plaster', wallColor = 0xe8e2d6) {
		const w = x1 - x0, d = z1 - z0, alongX = w >= d;
		const span = alongX ? d : w, len = alongX ? w : d, rise = span * .35;
		const shape = new THREE.Shape([[-span / 2 - .4, -.05], [-span / 2 - .4, -.2], [0, rise - .17], [span / 2 + .4, -.2], [span / 2 + .4, -.05], [0, rise]].map(p => new THREE.Vector2(...p))); // two slabs with the gable wall set back under them
		const g = new THREE.ExtrudeGeometry(shape, { depth: len + .6, bevelEnabled: false });
		g.translate(0, 0, -(len + .6) / 2);
		if (alongX) g.rotateY(Math.PI / 2);
		g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
		const gg = g.ni(); gg.computeVertexNormals();
		// roof tile uv along slope
		B.add('roof', worldUV(gg, 2.4), color);
		// gable wall fill (plaster)
		const wall = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-span / 2, 0), new THREE.Vector2(span / 2, 0), new THREE.Vector2(0, rise - .08)]), { depth: len - .02, bevelEnabled: false });
		wall.translate(0, 0, -(len - .02) / 2); if (alongX) wall.rotateY(Math.PI / 2); wall.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
		B.add(mat, worldUV(wall.ni(), WALLS[mat] || 6), wallColor);
		// chimney
		const cx = x0 + w * (.25 + rnd() * .5), cz = z0 + d * (.25 + rnd() * .5);
		B.add('brick', boxAt(cx - .4, y, cz - .4, cx + .4, y + rise + .9, cz + .4, 2), 0xffffff);
		// walkable slopes, and an attic hatch on the ridge near one end
		const ex = alongX ? x0 + 1.3 : (x0 + x1) / 2, ez = alongX ? (z0 + z1) / 2 : z0 + 1.3;
		s.gable = { alongX, c: alongX ? (z0 + z1) / 2 : (x0 + x1) / 2, half: span / 2, rise, k: (rise + .05) / (span / 2 + .4) };
		s.tops = [{ x0: cx - .4, z0: cz - .4, x1: cx + .4, z1: cz + .4, h: s.h + rise + .9 }];
		s.exit = { x: ex + (alongX ? 1 : 0), y: y + rise, z: ez + (alongX ? 0 : 1), yaw: alongX ? Math.PI / 2 : 0 };
		B.add('woodProp', boxAt(ex - .5, y + rise - .5, ez - .5, ex + .5, y + rise + .1, ez + .5, 2), 0x6a5040);
	}
	function door(x, z, ry, y = CURB) {
		const g = new THREE.Group();
		const add = (geo, key, c, p) => { geo = geo.clone(); geo.rotateY(ry); geo.translate(x + p[0] * Math.cos(ry) + p[2] * Math.sin(ry), y + p[1], z - p[0] * Math.sin(ry) + p[2] * Math.cos(ry)); B.add(key, worldUV(geo.ni(), key === 'concrete' ? 6 : 2), c); };
		for (const [w, h, d, key, c, px, py, pz] of doorParts(x, z)) add(new THREE.BoxGeometry(w, h, d), key, c, [px, py, pz]);
		return g;
	}
	function shopDoor(x, z, ry) { // metal-framed double door in a glass storefront
		const add = (w, h, d, key, c, px, py, pz = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.rotateY(ry); g.translate(x + px * Math.cos(ry) + pz * Math.sin(ry), CURB + py, z - px * Math.sin(ry) + pz * Math.cos(ry)); B.add(key, g.ni(), c); };
		for (const s of [-.95, 0, .95]) add(s ? .12 : .07, 2.45, .14, 'metal', 0xd8dadc, s, 1.22);
		add(2.02, .12, .14, 'metal', 0xd8dadc, 0, 2.45); add(1.9, .16, .1, 'metal', 0xd8dadc, 0, .1);
		for (const s of [-.14, .14]) add(.04, .7, .06, 'metal', 0xd8dadc, s, 1.15, .1);
	}
	// register a building the player can walk into; front as in building()
	function enterable(r) {
		const cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2, [x, z, nx, nz] = [[cx, r.z1, 0, 1], [cx, r.z0, 0, -1], [r.x1, cz, 1, 0], [r.x0, cz, -1, 0]][r.front];
		r.door = new THREE.Vector3(x + nx * 1.3, 0, z + nz * 1.3); r.yaw = Math.atan2(nx, nz);
		if (r.name === '은행') { const at = districtName(cx, cz); r.title = at === '금융 타운' && r.front === 1 ? '응애 중앙은행' : `응애은행 ${at.replace(/ /g, '')}점`; } // no two banks have the same name
		if (r.name === '보석상') r.title = '응애 보석상'; else if (r.name === '증권사') { const at = '응애증권 ' + districtName(cx, cz).replace(/ /g, ''), n = world.buildings.filter(b => b.name === '증권사' && b.title.startsWith(at)).length; r.title = at + (n ? ` ${n + 1}호점` : '점'); }
		world.buildings.push(r); if (CLOTHES_SHOPS.includes(r.name)) world.clothesShops.push(r.door); return r;
	}
	const signs = [];
	// goes through the motions of building something without leaving a trace: it only uses up the same random numbers
	function unseen(fn) { const L = [world.solids, world.buildings, world.clothesShops, world.panes ||= [], world.walls, winFrames, winGlass, winKind, winLit, signs], n = L.map(q => q.length), add = B.add; B.add = () => { }; try { fn(); } finally { B.add = add; L.forEach((q, i) => { q.length = n[i]; }); } }
	let lotKind = ''; // the kind of lot being built, kept on each building
	function sign(text, x, y, z, ry, w = 6, bg = '#1d2a2a', fg = '#f4e7c0', shop = false) {
		signs.push({ text, x, y, z, ry, w, bg, fg, shop });
	}
	function building({ x0, z0, x1, z1, floors = 2, mat = 'plaster', color, roof = 'flat', front = 0, shop = null, awning = null, fh = 3.2, lit = .35, kind = 'building', roofColor, name = null, type = null, hut = true, skin = null, noDoor = false }) {
		const h = floors * fh, y0 = CURB;
		color ??= pick(LOOK[lotKind]?.walls || facadeColors);
		const D = dress({ x0, z0, x1, z1, floors, mat, color, kind: lotKind, gable: roof !== 'flat', skin, shop }); ({ mat, color } = D); winStyle = D.frame; winBars = D.barred; skin ||= D.skin;
		if (skin) B.add(skin, boxAt(x0, y0, z0, x1, y0 + h, z1, fh * 4), color); else B.add(mat, boxAt(x0, y0 - .2, z0, x1, y0 + h, z1, WALLS[mat] || 6), color); // a skin is a whole facade with its windows in one texture
		// cornice band each floor
		if (!skin) for (let f = D.bands ? 1 : floors; f <= floors; f++) {
			B.add('concrete', boxAt(x0 - .08, y0 + f * fh - .18, z0 - .08, x1 + .08, y0 + f * fh, z1 + .08, 2), 0xd9d4c8);
		}
		// base plinth
		B.add('concrete', boxAt(x0 - .05, y0 - .2, z0 - .05, x1 + .05, y0 + .45, z1 + .05, 2), 0x8f8a82);
		const sol = solid(x0, z0, x1, z1, h, kind); sol.box = true; // its walls are its box: no outline to look for
		sol.skin = skin; sol.tint = color; doorAt = shop ? null : [[(x0 + x1) / 2, z1], [(x0 + x1) / 2, z0], [x1, (z0 + z1) / 2], [x0, (z0 + z1) / 2]][front]; if (!skin || D.skin) windowsOn(x0, z0, x1, z1, y0, floors, fh, shop ? front : null, lit, !!skin); doorAt = null;
		if (roof === 'flat') flatRoof(x0, z0, x1, z1, y0 + h, sol, hut); else gableRoof(x0, z0, x1, z1, y0 + h, roofColor ?? pick([0x8a4a3a, 0x5b5e66, 0x7a5a3a, 0x3f5560]), sol, mat, color);
		// front door on chosen face
		const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
		const fr = [[cx, z1, 0], [cx, z0, Math.PI], [x1, cz, Math.PI / 2], [x0, cz, -Math.PI / 2]][front];
		const nx = Math.sin(fr[2]), nz = Math.cos(fr[2]);
		const rec = enterable({ name: name || shop || (roof === 'gable' ? '주택' : '빌라'), type: type || (shop ? 'shop' : roof === 'gable' ? 'house' : 'lobby'), x0, z0, x1, z1, front, roof: sol.exit, floors, fh, special: lotKind, sign: !!shop, skin });
		if (shop === '은행') { // a grand front of its own (bankfront.js)
			const ry = fr[2], c = Math.cos(ry), s = Math.sin(ry), len = front < 2 ? x1 - x0 : z1 - z0, wide = Math.min(len - 2.4, 31); rec.grand = true;
			const q = bankFront((key, g, tint, own) => { g = g.index ? g.ni() : g; g.rotateY(ry); g.translate(fr[0], y0, fr[1]); B.add(key, own ? g : worldUV(g, WALLS[key] || 3), tint); }, { len, top: h, wide, columns: wide > 25 ? 10 : 8, tag: shopTag(shop, x0, z0, 1.9),
				solid: (a, o, b, e, hh, kind) => solid(fr[0] + a * c + o * s, fr[1] - a * s + o * c, fr[0] + b * c + e * s, fr[1] - b * s + e * c, hh, kind), plant: (a, y, o) => { for (const t of [0, 2, 4]) addInst('bush', fr[0] + a * c + o * s + Math.cos(t) * .18, y0 + y, fr[1] - a * s + o * c + Math.sin(t) * .18, t, .42); } });
			sign(rec.title, fr[0] + nx * (q.out + .06), y0 + q.sign, fr[1] + nz * (q.out + .06), ry, 7, '#f0e8d8', '#6a4a1c');
		} else if (shop) {
			shopDoor(fr[0] + nx * .1, fr[1] + nz * .1, fr[2]);
			// storefront glazing + awning + sign
			const len = front < 2 ? x1 - x0 : z1 - z0;
			const along = front < 2 ? [1, 0] : [0, 1];
			const sx = fr[0] + nx * .06, sz = fr[1] + nz * .06;
			const g = new THREE.PlaneGeometry(len - 2, 2.4), gu = g.attributes.uv; for (let i = 0; i < 4; i++) gu.setXY(i, gu.getX(i) * (len - 2), gu.getY(i) * 2.4 + .15);
			g.rotateY(fr[2]); g.translate(fr[0] + nx * .05, y0 + 1.6, fr[1] + nz * .05); B.add('shopIn', g.ni(), shopTag(shop, x0, z0, len - 2));
			(world.panes ||= []).push({ x: sx, z: sz, y: y0 + 1.6, nx, nz, w: len - 2, door: true }); // for breaking
			for (let k = 0; k <= Math.floor((len - 2) / 2.2); k++) {
				const o = -((len - 2) / 2) + k * 2.2; if (Math.abs(o) < 1.05) continue; // the door has its own frame there, and one walks through it
				const mg = new THREE.BoxGeometry(.1, 2.5, .12); mg.rotateY(fr[2]); mg.translate(sx + along[0] * o, y0 + 1.6, sz + along[1] * o);
				B.add('metal', mg.ni(), 0x2a2c2e);
			}
			const tb = new THREE.BoxGeometry(len - 1.8, .12, .14); tb.rotateY(fr[2]);
			B.add('metal', tb.clone().translate(sx, y0 + 2.85, sz).ni(), 0x2a2c2e);
			{ const side = (len - 1.8) / 2 - 1, lb = new THREE.BoxGeometry(side, .12, .14); lb.rotateY(fr[2]); if (side > 0) for (const s of [-1, 1]) B.add('metal', lb.clone().translate(sx + along[0] * s * (1 + side / 2), y0 + .38, sz + along[1] * s * (1 + side / 2)).ni(), 0x2a2c2e); }
			if (awning) {
				const aw = new THREE.PlaneGeometry(len - 1, 1.8, 1, 1);
				aw.rotateX(-Math.PI / 2 + .45); aw.translate(0, 0, .8); aw.rotateY(fr[2]); aw.translate(fr[0] + nx * .05, y0 + 2.9, fr[1] + nz * .05);
				B.add('awning', worldUV(aw.ni(), 2), awning);
				// stripes
				for (let k = 0; k < (len - 1) / 1.2; k += 2) {
					const st = new THREE.PlaneGeometry(.6, 1.81); st.rotateX(-Math.PI / 2 + .45); st.translate(-(len - 1) / 2 + .3 + k * .6, .002, .8); st.rotateY(fr[2]); st.translate(fr[0] + nx * .05, y0 + 2.9, fr[1] + nz * .05);
					B.add('awning', st.ni(), 0xf2efe6);
				}
			}
			sign(rec.title || shop, fr[0] + nx * .25, y0 + 4.02, fr[1] + nz * .25, fr[2], Math.min(len - 2, 9), undefined, undefined, true);
			{ // lamps on bent arms over the sign
				const w = Math.min(len - 2, 9), n = Math.max(2, Math.round(w / 2.4)), y = y0 + 4.02 + w * .1; for (let k = 0; k < n; k++) { const o = (k + .5) / n * w - w / 2; for (const [ww, hh, d, key, c, up, out] of [[.03, .03, .62, 'metal', 0x2a2c2e, .2, .48], [.24, .05, .09, 'metal', 0x2a2c2e, .185, .78], [.2, .012, .06, 'sign', 0xfff0c8, .155, .78]]) { const g = new THREE.BoxGeometry(ww, hh, d); g.rotateY(fr[2]); g.translate(fr[0] + along[0] * o + nx * out, y + up, fr[1] + along[1] * o + nz * out); B.add(key, g.ni(), c); } }
			}
		} else if (!noDoor) door(fr[0] + nx * .01, fr[1] + nz * .01, fr[2]);
		return { door: new THREE.Vector3(fr[0] + nx * 2.2, 0, fr[1] + nz * 2.2), h, shopName: shop, rec };
	}
	function lotSurface(L, type, c) {
		const key = type === 'grass' ? 'grass' : type === 'sand' ? 'sand' : 'lot';
		B.add(key, planeAt(L.x0, L.z0, L.x1, L.z1, CURB + .015, key === 'lot' ? 3 : 6), c ?? 0xffffff);
	}
	function parking(x, z, n, ry = 0) {
		(world.bays ||= []).push({ x, z, n, ry }); // where locked cars may stand (theft.js)
		for (let k = 0; k <= n; k++) {
			const g = new THREE.PlaneGeometry(.12, 5); g.rotateX(-Math.PI / 2); g.translate(k * 2.8 - n * 1.4, 0, 0); g.rotateY(ry); g.translate(x, CURB + .03, z);
			B.add('mark', g.ni(), 0xeeeeea);
		}
	}
	function tree(x, z, s = 1, kind = 'tree') { addInst(kind, x, CURB, z, rnd() * 6, s); solid(x - .25, z - .25, x + .25, z + .25, 4, 'trunk'); }
	function bench(x, z, ry = 0) { addInst('bench', x, CURB, z, ry); solid(x - .9, z - .3, x + .9, z + .3, .8, 'prop'); }
	function crate(x, z, ry = 0, s = 1) { addInst('crate', x, CURB, z, ry, s); solid(x - .6 * s, z - .6 * s, x + .6 * s, z + .6 * s, 1.1 * s, 'prop'); }

	function lighthouse(x, z, y) { // door at the foot, railed gallery around the lamp room
		const s = solid(x - 2.4, z - 2.4, x + 2.4, z + 2.4, y + 18.1 - CURB), top = y + 18.1; s.par = 1; s.tops = [{ x0: x - 1.2, z0: z - 1.2, x1: x + 1.2, z1: z + 1.2, h: s.h + 2 }];
		B.add('concrete', boxAt(x - 2.4, top - .25, z - 2.4, x + 2.4, top, z + 2.4, 2), 0xd8d4ca);
		for (const o of [.5, 1]) { B.add('metal', boxAt(x - 2.4, top + o - .04, z - 2.4, x + 2.4, top + o, z - 2.34), 0xd8dadc); B.add('metal', boxAt(x - 2.4, top + o - .04, z + 2.34, x + 2.4, top + o, z + 2.4), 0xd8dadc); B.add('metal', boxAt(x - 2.4, top + o - .04, z - 2.4, x - 2.34, top + o, z + 2.4), 0xd8dadc); B.add('metal', boxAt(x + 2.34, top + o - .04, z - 2.4, x + 2.4, top + o, z + 2.4), 0xd8dadc); }
		for (const a of [-2.37, 0, 2.37]) for (const b of [-2.37, 0, 2.37]) if (a || b) B.add('metal', boxAt(x + a - .03, top, z + b - .03, x + a + .03, top + 1, z + b + .03), 0xd8dadc);
		// the keeper's house round the foot of the tower: that is where one goes in, and the room in it is as big as the house (doors.js)
		const X = 4.9, Z0 = z - 3.4, Z1 = z + 4.6, H = 3.3, wall = 0xf6f2ea, blue = 0x3f6f8c; for (const [a, b, c, d] of [[-X - .12, Z0 - .12, X + .12, Z0 + .05], [-X - .12, Z0, .05 - X, Z1], [X - .05, Z0, X + .12, Z1], [-X - .12, Z1 - .05, -1.02, Z1 + .12], [1.02, Z1 - .05, X + .12, Z1 + .12]]) B.add('concrete', boxAt(x + a, y - 1.2, b, x + c, y + .32, d, 2), 0x9a958c); // round the foot of the walls only: the floor is the room's
		 B.add('plaster', boxAt(x - X, y, Z0, x + X, y + H, Z1, 3), wall);
		for (const a of [-1, 1]) for (const b of [Z0, Z1]) B.add('stone', boxAt(x + a * X - .16, y, b - .16, x + a * X + .16, y + H, b + .16, 2), 0xd8d0c0); B.add('woodProp', boxAt(x - X - .3, y + H - .06, Z0 - .3, x + X + .3, y + H + .12, Z1 + .3, 2), 0xf4f1ea);
		{ const roof = new THREE.CylinderGeometry(.46 * Math.SQRT2, Math.SQRT2, 1.7, 4, 1); roof.rotateY(Math.PI / 4); roof.scale(X + .35, 1, (Z1 - Z0) / 2 + .35); roof.translate(x, y + H + .95, (Z0 + Z1) / 2); const g = roof.ni(); g.computeVertexNormals(); B.add('roof', worldUV(g, 2), 0xa83a2c); }
		const pane = (px, pz, side) => { const out = (k, a, b, c, d, t, col) => side ? B.add(k, boxAt(Math.min(px, px + side * t), y + b, pz + a, Math.max(px, px + side * t), y + d, pz + c, 2), col) : B.add(k, boxAt(px + a, y + b, pz, px + c, y + d, pz + t, 2), col);
			out('dark', -.75, .85, .75, 2.45, .015, 0xffffff); out('glassFront', -.75, .85, .75, 2.45, .03, 0x7fa4b8); for (const [a, b, c, d] of [[-.82, 2.42, .82, 2.52], [-.9, .76, .9, .87], [-.82, .8, -.73, 2.5], [.73, .8, .82, 2.5], [-.03, .8, .03, 2.5], [-.8, 1.62, .8, 1.67]]) out('woodProp', a, b, c, d, .07, 0xf8f5ee); for (const s of [-1, 1]) { out('woodProp', s < 0 ? -1.32 : .86, .82, s < 0 ? -.86 : 1.32, 2.48, .05, blue); for (let i = 0; i < 6; i++) out('woodProp', s < 0 ? -1.27 : .91, .92 + i * .26, s < 0 ? -.91 : 1.27, 1.08 + i * .26, .065, 0x5a8aa6); } };
		for (const s of [-1, 1]) { pane(x + s * 2.6, Z1, 0); pane(x + s * X, z - .9, s); pane(x + s * X, z + 2.2, s); }
		{ const at = (g, px, py, pz, k, c) => { g.translate(px, py, pz); B.add(k, g.ni(), c); }; for (let i = 0; i < 8; i++) at(new THREE.TorusGeometry(.32, .075, 8, 6, Math.PI / 4).rotateZ(i * Math.PI / 4), x + 1.25, y + 1.6, Z1 + .09, 'solidPaint' in M ? 'solidPaint' : 'plaster', i % 2 ? 0xd8402e : 0xf6f3ea); at(new THREE.CylinderGeometry(.1, .24, .3, 16), x - 1.3, y + 2.25, Z1 + .32, 'metal', 0xc79a3e); B.add('metal', boxAt(x - 1.33, y + 2.42, Z1, x - 1.27, y + 2.47, Z1 + .36), 0x2a2c2e); }
		door(x, Z1 + .01, 0, y); const house = solid(x - X, Z0, x + X, Z1, y + H - CURB); house.box = true;
		enterable({ name: '등대', type: 'lighthouse', x0: x - X, z0: Z0, x1: x + X, z1: Z1, front: 0, also: [s], roof: { x, y: top, z: z + 1.75, yaw: 0 } });
	}

	const SHOPS = ['편의점', '편의점', '카페', '치킨집', '피자', '버거', '국밥집', '중국집', '분식', '노래방', 'PC방', '헬스장', '은행', '약국', '세탁소', '꽃집', '서점', '안경점', '미용실', '휴대폰', '전자상가', '가구점', '빵집', '모텔', '마트', '횟집', '고깃집', '당구장', '볼링장', '사진관'];
	const DOWNTOWN_SHOPS = ['은행', '백화점', '영화관', '편의점', '카페', '증권사', '보석상', '호텔 로비'];
	const pickN = (a, n) => Array.from({ length: n }, () => pick(a));
	function shopRow(L, z0, names, front, back = false, xStart = null) {
		const xs = xStart ?? L.x0 + 1, n = names.length, span = (L.x1 - 1 - xs) / n;
		names.forEach((nm, m) => {
			const x0 = xs + m * span, x1 = x0 + span - 1.2, bank = nm === '은행', make = () => building({ x0, z0, x1, z1: z0 + 11, floors: 1 + (rnd() * 4 | 0), color: pick(LOOK[lotKind]?.walls || facadeColors), mat: rnd() > .6 ? 'brick' : 'plaster', shop: nm, front: back ? 0 : front, awning: pick([0x2f5d62, 0x8a3b2e, 0x3b4f8a, 0x1d7a46, 0x6a4a20, 0x6a2030]), lit: .6 });
			if (bank || names[m + 1] === '은행') { // a bank takes the shop beside it as well and faces the main street
				unseen(make); if (!bank) return; const at = T.rndAt(), z = back ? z0 : z0 + 1.4;
				building({ x0: m ? x0 - span : x0, z0: z, x1, z1: z + (back ? 9.6 : 11.6), floors: 3, fh: 4.4, color: '#e9dfcc', mat: 'stone', shop: nm, front: back ? 0 : 1, lit: .6 }); T.rndAt(at); return;
			}
			const b = make(); if (nm === '편의점') world.stores.push(b.door);
		});
	}
	world.stores = []; world.clothesShops = [];
	for (let i = 0; i < RX.length - 1; i++) for (let j = 0; j < RZ.length - 1; j++) {
		const L = { x0: RX[i] + WALK, x1: RX[i + 1] - WALK, z0: RZ[j] + WALK, z1: RZ[j + 1] - WALK, i, j };
		const w = L.x1 - L.x0, d = L.z1 - L.z0, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
		const [special, name] = lotAt(i, j);
		L.special = lotKind = special; L.name = name; world.lots.push(L);
		buildLot(L); if (j % 4 === 3) await env.rest?.();
		world.deliveries.push({ x: cx, z: L.z1 + 1.5, name: name || ({ dealer: 'HARBOR MOTORS', market: '시장', park: '공원', garage: '정비소', hospital: '병원', range: '사격장', harbor: '항구', home: '우리 집', homes: '주택가' })[special] });
		world.labels.push({ x: cx, z: cz, name: ['homes', 'commercial', 'apartments', 'downtown', 'park', 'gas', 'beach'].includes(special) && (i >= 8 || j >= 4) ? '' : name || '' });
	}
	// everything that stands on one block
	function buildLot(L) {
		const { special, name, i, j } = L, w = L.x1 - L.x0, d = L.z1 - L.z0, cx = (L.x0 + L.x1) / 2, cz = (L.z0 + L.z1) / 2;
		switch (special) {
			case 'dealer': {
				lotSurface(L, 'lot', 0xb8b4ac);
				const b = building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 24, z1: L.z0 + 14, floors: 2, color: '#758e87', shop: 'HARBOR MOTORS', front: 0, awning: 0x2f5d62, lit: .7 });
				world.pois.dealer = b.door;
				building({ x0: L.x0 + 27, z0: L.z0 + 2, x1: L.x1 - 2, z1: L.z0 + 13, floors: 1, mat: 'brick', shop: 'PARTS', front: 0, awning: 0x7a3d2d });
				parking(L.x0 + 14, L.z0 + 26, 7);
				world.pois.dealerLot = new THREE.Vector3(L.x0 + 6, 0, L.z0 + 26);
				break;
			}
			case 'market': {
				lotSurface(L, 'lot', 0xc9c0ad);
				const b = building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 22, z1: L.z0 + 13, floors: 2, color: '#b39a71', shop: 'MARKET', front: 0, awning: 0x2d6a3e, lit: .6 });
				world.pois.work = b.door;
				building({ x0: L.x0 + 25, z0: L.z0 + 2, x1: L.x1 - 2, z1: L.z0 + 14, floors: 3, color: '#a54d69', shop: '옷가게', front: 0, awning: 0xe0d6c0, lit: .6 });
				for (let k = 0; k < 4; k++) crate(L.x0 + 4 + k * 3, L.z0 + 21, rnd(), .8);
				for (let k = 0; k < 3; k++) tree(L.x0 + 6 + k * 14, L.z1 - 4, .9);
				break;
			}
			case 'garage': {
				lotSurface(L, 'lot', 0xa9a59d);
				const b = building({ x0: L.x0 + 2, z0: L.z0 + 3, x1: L.x0 + 26, z1: L.z0 + 15, floors: 1, fh: 5, color: '#717d84', shop: 'AUTO SERVICE', front: 0, awning: null, lit: .5 });
				world.pois.garage = b.door;
				const bb = building({ x0: L.x0 + 29, z0: L.z0 + 3, x1: L.x1 - 2, z1: L.z0 + 13, floors: 2, color: '#9e5c54', mat: 'brick', shop: 'BARBER', front: 0, awning: 0xe8e2d8 });
				world.pois.barber = bb.door;
				parking(L.x0 + 18, L.z0 + 27, 8);
				break;
			}
			case 'hospital': {
				lotSurface(L, 'lot', 0xc8c8c4);
				const b = building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 25, z1: L.z0 + 15, floors: 5, color: '#e4e8e6', shop: 'HARBOR HOSPITAL', front: 0, awning: 0x2c6d8a, lit: .8 });
				world.pois.hospital = b.door;
				building({ x0: L.x0 + 28, z0: L.z0 + 3, x1: L.x1 - 2, z1: L.z0 + 13, floors: 3, color: '#929f9c', mat: 'plaster', shop: 'CLINIC', front: 0 });
				for (let k = 0; k < 4; k++) bench(L.x0 + 6 + k * 9, L.z1 - 6);
				for (let k = 0; k < 4; k++) tree(L.x0 + 10 + k * 9, L.z1 - 3, .9);
				break;
			}
			case 'range': {
				lotSurface(L, 'lot', 0x9b968c);
				const b = building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 19, z1: L.z0 + 11, floors: 2, color: '#687b79', shop: 'HARBOR RANGE', front: 0, awning: 0x3a3a3a });
				world.pois.gunshop = b.door;
				// shooting lanes with walls
				for (let k = 0; k < 4; k++) {
					B.add('concrete', boxAt(L.x0 + 22 + k * 4.4, CURB, L.z0 + 3, L.x0 + 22.3 + k * 4.4, CURB + 2.2, L.z0 + 22), 0xb0aca2);
				}
				B.add('concrete', boxAt(L.x0 + 21, CURB, L.z0 + 1, L.x1 - 1, CURB + 3.5, L.z0 + 2), 0x8a8680);
				solid(L.x0 + 21, L.z0 + 1, L.x1 - 1, L.z0 + 2, 3.5, 'wall');
				for (let k = 0; k < 4; k++) {
					const tx = L.x0 + 24.2 + k * 4.4, tz = L.z0 + 5;
					addInst('target', tx, CURB, tz, 0);
					world.targets.push({ x: tx, z: tz, y: CURB + 1.35, hp: 3, reset: 0, idx: k });
				}
				world.pois.rangeLine = new THREE.Vector3(L.x0 + 30, 0, L.z0 + 24);
				B.add('mark', planeAt(L.x0 + 21, L.z0 + 23.5, L.x1 - 1, L.z0 + 23.8, CURB + .03), 0xe0b030);
				break;
			}
			case 'harbor': {
				lotSurface(L, 'lot', 0x8e918e);
				building({ x0: L.x0 + 2, z0: L.z0 + 3, x1: L.x0 + 20, z1: L.z0 + 14, floors: 2, fh: 4.5, color: '#657e82', shop: 'WAREHOUSE', front: 0 });
				building({ x0: L.x0 + 24, z0: L.z0 + 3, x1: L.x1 - 2, z1: L.z0 + 13, floors: 2, mat: 'brick', shop: 'DEPOT', front: 0 });
				for (let k = 0; k < 6; k++) crate(L.x0 + 4 + k * 6, L.z0 + 25, 0, 1 + (k % 2) * .3);
				break;
			}
			case 'home': {
				lotSurface(L, 'grass');
				const b = building({ x0: L.x0 + 10, z0: L.z0 + 4, x1: L.x0 + 26, z1: L.z0 + 16, floors: 2, color: '#e3d6bd', roof: 'gable', roofColor: 0x3a4a5a, front: 0, lit: .6, name: '우리 집', type: 'myhome' });
				world.pois.home = b.door;
				B.add('lot', planeAt(b.door.x - 1, b.door.z - 2, b.door.x + 1, L.z1, CURB + .02, 2), 0xd8d2c4);
				for (let k = 0; k < 5; k++) tree(L.x0 + 3 + k * 9, L.z1 - 3, .8 + rnd() * .3);
				// white picket fence
				for (let x = L.x0 + .5; x < L.x1; x += .35) if (Math.abs(x - b.door.x) > 1.1) B.add('woodProp', boxAt(x, CURB, L.z1 - .1, x + .1, CURB + .9, L.z1), 0xf4f1ea);
				B.add('woodProp', boxAt(L.x0, CURB + .55, L.z1 - .12, L.x1, CURB + .65, L.z1 - .08), 0xf4f1ea);
				break;
			}
			case 'park': {
				lotSurface(L, 'grass');
				B.add('lot', planeAt(cx - 1.3, L.z0, cx + 1.3, L.z1, CURB + .02, 2), 0xd0c4a8);
				B.add('lot', planeAt(L.x0, cz - 1.3, L.x1, cz + 1.3, CURB + .021, 2), 0xd0c4a8);
				// fountain
				const fg = new THREE.CylinderGeometry(3, 3.2, .6, 32); fg.translate(cx, CURB + .3, cz);
				B.add('concrete', worldUV(fg.ni(), 2), 0xd8d4ca);
				const fw = new THREE.CylinderGeometry(2.7, 2.7, .05, 32); fw.translate(cx, CURB + .5, cz);
				B.add('glassFront', fw.ni(), 0x3a6a7a);
				const fp = new THREE.CylinderGeometry(.25, .35, 1.6, 12); fp.translate(cx, CURB + 1, cz);
				B.add('concrete', worldUV(fp.ni(), 2), 0xd8d4ca);
				solid(cx - 3, cz - 3, cx + 3, cz + 3, .6, 'prop');
				for (let k = 0; k < 14; k++) {
					const tx = L.x0 + 3 + rnd() * (w - 6), tz = L.z0 + 3 + rnd() * (d - 6);
					if (Math.abs(tx - cx) > 4 && Math.abs(tz - cz) > 4) tree(tx, tz, .8 + rnd() * .5);
				}
				bench(cx - 5, cz - 3, 0); bench(cx + 5, cz + 3, Math.PI); bench(cx - 3, cz + 6, Math.PI / 2);
				break;
			}
			case 'homes': {
				lotSurface(L, 'grass');
				if (rnd() < .4) {
					// apartment towers
					building({ x0: L.x0 + 3, z0: L.z0 + 3, x1: L.x0 + 17, z1: L.z1 - 4, floors: 5 + (rnd() * 4 | 0), color: pick(LOOK[lotKind]?.walls || facadeColors), front: 0, lit: .45 });
					const sb = building({ x0: L.x0 + 22, z0: L.z0 + 3, x1: L.x1 - 3, z1: L.z0 + 17, floors: 4 + (rnd() * 4 | 0), mat: rnd() > .5 ? 'brick' : 'plaster', front: 0, lit: .45, shop: rnd() > .5 ? pick(['편의점', '카페', '약국', '세탁소', '꽃집']) : null, awning: pick([0x2f5d62, 0x8a3b2e, 0x3b4f8a]) });
					if (sb.shopName === '편의점') world.stores.push(sb.door);
					B.add('lot', planeAt(L.x0 + 20, L.z0 + 20, L.x1 - 2, L.z1 - 2, CURB + .02, 3), 0xa9a59d);
					parking(L.x0 + 30, L.z1 - 8, 5);
				} else {
					for (let r = 0; r < 2; r++) for (let c = 0; c < 2; c++) {
						const bx = L.x0 + 3 + c * (w / 2), bz = L.z0 + 3 + r * (d / 2);
						const bw = 10 + rnd() * 5, bd = 8 + rnd() * 4;
						building({ x0: bx, z0: bz, x1: bx + bw, z1: bz + bd, floors: 1 + (rnd() * 2 | 0) + 1, color: pick(LOOK[lotKind]?.walls || facadeColors), mat: rnd() > .7 ? 'brick' : 'plaster', roof: 'gable', front: r ? 0 : 1, lit: .4 });
						tree(bx + bw + 2.5, bz + 2 + rnd() * 4, .7 + rnd() * .4);
					}
				}
				break;
			}
			case 'woods': {
				lotSurface(L, 'grass', 0xcfd8c0);
				B.add('lot', planeAt(cx - 1.4, L.z0, cx + 1.4, L.z1, CURB + .02, 2), 0xb9aa81);
				for (let m = 0; m < 34; m++) { const u = 2 + rnd() * (w - 4), v = 2 + rnd() * (d - 4); if (Math.abs(L.x0 + u - cx) > 3) tree(L.x0 + u, L.z0 + v, .9 + rnd() * .5, rnd() > .5 ? 'pine' : 'tree'); }
				bench(cx + 4, cz, Math.PI / 2);
				if (name === '소나무 야영장') building({ x0: L.x0 + 22, z0: L.z0 + 3, x1: L.x0 + 32, z1: L.z0 + 10, floors: 1, color: '#9a6b43', mat: 'woodProp', roof: 'gable', front: 0, shop: null, name: '야영장 오두막' });
				break;
			}
			case 'mall': {
				lotSurface(L, 'lot', 0xcfc2ad);
				const names = [['극장', '의류', '오락실'], ['도서관', '미술관', '빵집'], ['수산시장', '분식', '횟집'], ['극장', '의류', '오락실']][j];
				for (let m = 0; m < 3; m++) mallDoor(names[m], building({ x0: L.x0 + 1 + 13.3 * m, z0: L.z0 + 2, x1: L.x0 + 12.5 + 13.3 * m, z1: L.z0 + 12, floors: 2 + (m === 0 ? 2 : 0), color: ['#ad5469', '#42928a', '#b68548'][m], shop: names[m], front: 0, awning: [0x6a2030, 0x1f4a46, 0x6a4a20][m], lit: .6 }));
				for (let m = 0; m < 4; m++) { tree(L.x0 + 5 + m * 10, L.z1 - 5, .8); bench(L.x0 + 10 + m * 10, L.z1 - 9); }
				break;
			}
			case 'farm': {
				lotSurface(L, 'grass', 0xd5d39a);
				building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 16, z1: L.z0 + 11, floors: 1, fh: 5, color: '#b55a42', mat: 'woodProp', roof: 'gable', roofColor: 0x5a5a5a, shop: null, front: 0, name: '농장 창고', type: 'barn' });
				if (name === '푸른 농장') { world.farm = L; for (let m = 0; m < 2 * 8 * 12 * 2; m++) rnd(); break; } // its beds are real ones (farm.js); as many numbers are drawn as before, so the rest of the town stays as it was
				for (let a = 0; a < 2; a++) for (let b = 0; b < 8; b++) {
					const x0 = L.x0 + 2 + a * 20, z0 = L.z0 + 14 + b * 2.6;
					B.add('lot', planeAt(x0, z0, x0 + 17, z0 + 1.6, CURB + .02, 2), 0x6b4a2a);
					for (let m = 0; m < 12; m++) addInst('bush', x0 + .8 + m * 1.4, CURB, z0 + .8, rnd() * 6, .35 + rnd() * .15);
				}
				break;
			}
			case 'pitch': {
				lotSurface(L, 'grass', 0x9ac090);
				const fx0 = L.x0 + 2, fz0 = L.z0 + 4, fx1 = L.x1 - 2, fz1 = L.z1 - 4, mx = (fx0 + fx1) / 2;
				const ln = (a, b, c, e) => B.add('mark', planeAt(a, b, c, e, CURB + .03), 0xf2f0e6);
				ln(fx0, fz0, fx1, fz0 + .12); ln(fx0, fz1 - .12, fx1, fz1); ln(fx0, fz0, fx0 + .12, fz1); ln(fx1 - .12, fz0, fx1, fz1); ln(mx - .06, fz0, mx + .06, fz1);
				for (const gx of [fx0, fx1]) {
					const s = gx === fx0 ? 1 : -1;
					B.add('metal', boxAt(gx - .05, CURB, (fz0 + fz1) / 2 - 3, gx + .05, CURB + 2.4, (fz0 + fz1) / 2 - 2.9), 0xffffff);
					B.add('metal', boxAt(gx - .05, CURB, (fz0 + fz1) / 2 + 2.9, gx + .05, CURB + 2.4, (fz0 + fz1) / 2 + 3), 0xffffff);
					B.add('metal', boxAt(gx - .05, CURB + 2.3, (fz0 + fz1) / 2 - 3, gx + .05, CURB + 2.4, (fz0 + fz1) / 2 + 3), 0xffffff);
				}
				for (let m = 0; m < 4; m++) bench(L.x0 + 6 + m * 9, L.z1 - 1.5, Math.PI);
				break;
			}
			case 'beach': {
				lotSurface(L, 'sand', 0xffffff);
				for (const a of [5, 14, 26, 35]) { addInst('umbrella', L.x0 + a, CURB, L.z0 + 18, rnd() * 6); B.add('awning', planeAt(L.x0 + a - .9, L.z0 + 18.6, L.x0 + a + .9, L.z0 + 20.4, CURB + .04), name === '모래 해변' ? 0xd86c50 : 0x468f99); tree(L.x0 + a, L.z0 + 5, .9); }
				if (name === '등대 해변') {
					const lh = new THREE.CylinderGeometry(1.6, 2.26, 14.8, 32); lh.translate(L.x0 + 30, CURB + 10.6, L.z0 + 6);
					B.add('plaster', worldUV(lh.ni(), 3), 0xf3efe8);
					for (let k = 0; k < 3; k++) { const r = new THREE.CylinderGeometry(1.95 - k * .2, 2.05 - k * .2, 1.6, 24); r.translate(L.x0 + 30, CURB + 6.2 + k * 4, L.z0 + 6); B.add('plaster', r.ni(), 0xc23a2e); }
					const top = new THREE.CylinderGeometry(1.2, 1.2, 2, 16); top.translate(L.x0 + 30, CURB + 19, L.z0 + 6); B.add('glassFront', top.ni(), 0xfff2b0);
					const cap = new THREE.ConeGeometry(1.6, 1.6, 16); cap.translate(L.x0 + 30, CURB + 20.8, L.z0 + 6); B.add('metal', cap.ni(), 0xc23a2e);
					lighthouse(L.x0 + 30, L.z0 + 6, CURB);
					world.lighthouse = new THREE.Vector3(L.x0 + 30, CURB + 19, L.z0 + 6);
				}
				break;
			}
			case 'plaza': {
				lotSurface(L, 'lot', 0xd0c6b0);
				const st = new THREE.CylinderGeometry(.6, .9, 5, 12); st.translate(cx, CURB + 2.5, cz); B.add('concrete', worldUV(st.ni(), 2), 0xd8d4ca); solid(cx - 1, cz - 1, cx + 1, cz + 1, 5, 'prop');
				for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; tree(cx + Math.cos(a) * 12, cz + Math.sin(a) * 11, .9); }
				for (let k = 0; k < 4; k++) bench(cx + Math.cos(k * 1.57) * 6, cz + Math.sin(k * 1.57) * 6, k * 1.57 + Math.PI / 2);
				shopRow(L, L.z1 - 13, ['카페', '빵집', '편의점'], 1);
				break;
			}
			case 'downtown': {
				lotSurface(L, 'lot', 0xb8b6b0);
				// two or three towers with set-backs and rooftop masts
				const n = 2 + (rnd() * 2 | 0), tw = (w - 4) / n;
				for (let k = 0; k < n; k++) {
					const x0 = L.x0 + 2 + k * tw, x1 = x0 + tw - 3, floors = 10 + (rnd() * 22 | 0);
					const glassy = rnd() > .45;
					const b = building({ x0, z0: L.z0 + 3, x1, z1: L.z1 - 6, floors, fh: 3.5, mat: glassy ? 'concrete' : pick(['plaster', 'brick']), color: glassy ? pick(['#7d8d99', '#5f6f7a', '#8a96a0', '#a0a8ae']) : pick(facadeColors), front: 0, lit: .55, shop: k === 0 ? pick(DOWNTOWN_SHOPS) : null, awning: 0x222a30, name: k ? '오피스 빌딩' : null, type: k ? 'office' : null, hut: floors <= 14 });
					if (floors > 14) {
						const inset = 2.2, y = CURB + floors * 3.5, top = 3 + (rnd() * 8 | 0);
						const xb0 = x0 + inset, xb1 = x1 - inset, zb0 = L.z0 + 3 + inset, zb1 = L.z1 - 6 - inset;
						const sk = b.rec.skin; B.add(sk || (glassy ? 'panel' : 'plaster'), boxAt(xb0, y, zb0, xb1, y + top * 3.5, zb1, sk ? 14 : 6), sk ? 0xffffff : glassy ? '#6d7c88' : '#cfc4b6');
						windowsOn(xb0, zb0, xb1, zb1, y, top, 3.5, null, .5, !!sk);
						const up = solid(xb0, zb0, xb1, zb1, (floors + top) * 3.5); up.box = true;
						flatRoof(xb0, zb0, xb1, zb1, y + top * 3.5, up); b.rec.roof = up.exit; b.rec.floors = floors + top; b.rec.upper = { from: floors, inset };
						const mast = new THREE.CylinderGeometry(.12, .25, 10, 6); mast.translate((xb0 + xb1) / 2, y + top * 3.5 + 5, (zb0 + zb1) / 2); B.add('metal', mast.ni(), 0xb0b4b8);
					}
					if (k === 0 && b.shopName === '편의점') world.stores.push(b.door);
				}
				for (let k = 0; k < 5; k++) tree(L.x0 + 2 + k * 9, L.z1 - 2.5, .8);
				break;
			}
			case 'commercial': {
				lotSurface(L, 'lot', 0xc7bfae);
				shopRow(L, L.z0 + 2, pickN(SHOPS, 3), 0);
				shopRow(L, L.z1 - 14, pickN(SHOPS, 3), 0, true);
				break;
			}
			case 'gas': {
				lotSurface(L, 'lot', 0xa8a6a2);
				const gx0 = L.x0 + 4, gx1 = L.x0 + 26, gz0 = L.z0 + 14, gz1 = L.z0 + 26;
				B.add('metal', boxAt(gx0, CURB + 5, gz0, gx1, CURB + 5.8, gz1, 3), 0xe6e2da);           // canopy
				B.add('sign', boxAt(gx0 - .05, CURB + 5.15, gz0 - .05, gx1 + .05, CURB + 5.45, gz1 + .05), 0xc8202a); // band
				for (const [px, pz] of [[gx0 + 2, gz0 + 2], [gx1 - 2, gz0 + 2], [gx0 + 2, gz1 - 2], [gx1 - 2, gz1 - 2]]) { B.add('metal', boxAt(px - .25, CURB, pz - .25, px + .25, CURB + 5, pz + .25), 0xd0ccc4); solid(px - .25, pz - .25, px + .25, pz + .25, 5, 'pole'); }
				for (let k = 0; k < 3; k++) { const px = gx0 + 5 + k * 6; B.add('dark', boxAt(px - .4, CURB, (gz0 + gz1) / 2 - .6, px + .4, CURB + 1.8, (gz0 + gz1) / 2 + .6), 0x2a2e33); B.add('sign', boxAt(px - .42, CURB + 1.3, (gz0 + gz1) / 2 - .62, px + .42, CURB + 1.7, (gz0 + gz1) / 2 + .62), 0xc8202a); solid(px - .4, (gz0 + gz1) / 2 - .6, px + .4, (gz0 + gz1) / 2 + .6, 1.8, 'prop'); }
				sign('OIL 24', gx1 + 4, CURB + 6, gz1, 0, 4, '#c8202a', '#ffffff');
				const b = building({ x0: L.x0 + 30, z0: L.z0 + 3, x1: L.x1 - 2, z1: L.z0 + 13, floors: 1, color: '#e8e4dc', shop: '편의점', front: 0, awning: 0x1d7a46, lit: .8 });
				world.stores.push(b.door);
				break;
			}
			case 'civic': {
				lotSurface(L, 'lot', 0xc9c4b8);
				const kind = pick([['경찰서', '#3d5a80', 0x1d3557], ['소방서', '#b23a32', 0x7a1f1a], ['우체국', '#d96d2a', 0x8a3a10], ['구청', '#d8d2c4', 0x4a4a4a], ['도서관', '#8a6a4a', 0x3a2a1a]]);
				building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 26, z1: L.z0 + 15, floors: 3, color: kind[1], shop: kind[0], front: 0, awning: kind[2], lit: .6 });
				if (kind[0] === '소방서') for (let k = 0; k < 3; k++) B.add('metal', boxAt(L.x0 + 4 + k * 7, CURB, L.z0 + 15, L.x0 + 9 + k * 7, CURB + 4, L.z0 + 15.1), 0xd8d8d8);
				const pole = new THREE.CylinderGeometry(.06, .08, 10, 8); pole.translate(L.x0 + 30, CURB + 5, L.z0 + 20); B.add('metal', pole.ni(), 0xdddddd);
				B.add('awning', boxAt(L.x0 + 30.1, CURB + 8.4, L.z0 + 20, L.x0 + 32.6, CURB + 9.9, L.z0 + 20.05), 0xf4f4f4);
				shopRow(L, L.z1 - 13, pickN(SHOPS, 2), 0, true, L.x0 + 20);
				break;
			}
			case 'industrial': {
				lotSurface(L, 'lot', 0x8e8c88);
				building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x0 + 30, z1: L.z0 + 22, floors: 1, fh: 9, color: pick(['#7b8a8f', '#8f7b6a', '#6d7a6a']), mat: 'concrete', shop: pick(['공장', '물류센터', '제철소', '정비창']), front: 0, lit: .2 });
				for (let k = 0; k < 2; k++) { const ch = new THREE.CylinderGeometry(.9, 1.2, 26, 16); ch.translate(L.x0 + 34 + k * 5, CURB + 13, L.z0 + 6); B.add('brick', worldUV(ch.ni(), 2), 0xffffff); solid(L.x0 + 33 + k * 5, L.z0 + 5, L.x0 + 35 + k * 5, L.z0 + 7, 26); }
				for (let k = 0; k < 2; k++) { const tk = new THREE.CylinderGeometry(3, 3, 7, 20); tk.translate(L.x0 + 36, CURB + 3.5, L.z0 + 16 + k * 8); B.add('metal', tk.ni(), 0xcfd2d4); solid(L.x0 + 33, L.z0 + 13 + k * 8, L.x0 + 39, L.z0 + 19 + k * 8, 7); }
				for (let m = 0; m < 6; m++) crate(L.x0 + 4 + m * 4.5, L.z0 + 27, 0, 1.2);
				break;
			}
			case 'church': {
				lotSurface(L, 'grass');
				winGap = { x0: L.x0 + 15.2, x1: L.x0 + 20.8, z0: L.z0 + 25, z1: L.z0 + 27 };
				building({ x0: L.x0 + 10, z0: L.z0 + 4, x1: L.x0 + 26, z1: L.z0 + 26, floors: 2, fh: 5, color: '#e9e3d6', roof: 'gable', roofColor: 0x5a3a2a, front: 0, lit: .5, name: '성당', type: 'church', noDoor: true });
				winGap = null; const tx = L.x0 + 18, tz = L.z0 + 27.5;
				world.buildings.at(-1).door.z = tz + 3.5; world.buildings.at(-1).deep = 3.7; door(tx, tz + 2.21, 0); // the bell tower stands in front of the nave
				{ // open towards the nave: one walks in under the bells (doors.js)
					const foot = boxAt(tx - 2.2, CURB, tz - 2.2, tx + 2.2, CURB + 9.9, tz + 2.2, 4), N = foot.attributes.normal, P = foot.attributes.position; for (let i = 0; i < P.count; i++) if (N.getZ(i) < -.5) P.setXYZ(i, tx, CURB + 9, tz);
					B.add('plaster', foot, 0xe9e3d6); B.add('plaster', boxAt(tx - 2.2, CURB + 9.9, tz - 2.2, tx + 2.2, CURB + 20, tz + 2.2, 4), 0xe9e3d6);
				}
				 solid(tx - 2.2, tz - 2.2, tx + 2.2, tz + 2.2, 20);
				const sp = new THREE.ConeGeometry(2.9, 9, 4); sp.rotateY(Math.PI / 4); sp.translate(tx, CURB + 24.5, tz); B.add('roof', worldUV(sp.ni(), 2), 0x5a3a2a);
				B.add('metal', boxAt(tx - .08, CURB + 29, tz - .08, tx + .08, CURB + 31.5, tz + .08), 0xd4b56a); B.add('metal', boxAt(tx - .7, CURB + 30.4, tz - .08, tx + .7, CURB + 30.6, tz + .08), 0xd4b56a);
				for (let k = 0; k < 6; k++) tree(L.x0 + 3 + (k % 2) * 34, L.z0 + 6 + (k >> 1) * 9, .9);
				sign('성당', tx, CURB + 3.5, tz + 2.3, 0, 3.4);
				break;
			}
			case 'school': {
				lotSurface(L, 'grass', 0xb8c49a);
				building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x1 - 2, z1: L.z0 + 12, floors: 4, color: '#d8c8a8', shop: '응애 고등학교', front: 0, awning: 0x2a4a7a, lit: .4 });
				B.add('lot', planeAt(L.x0 + 3, L.z0 + 16, L.x1 - 3, L.z1 - 2, CURB + .02, 4), 0xb07a52); // running track
				B.add('grass', planeAt(L.x0 + 7, L.z0 + 19, L.x1 - 7, L.z1 - 5, CURB + .03, 6), 0x8ab070);
				break;
			}
			case 'apartments': {
				lotSurface(L, 'grass');
				const c = pick(['#e6e0d2', '#d8d2c8', '#c9d2d6', '#e2d4c4']);
				for (let k = 0; k < 2; k++) {
					const x0 = L.x0 + 3 + k * 22, b = building({ x0, z0: L.z0 + 4, x1: x0 + 17, z1: L.z0 + 14, floors: 12 + (rnd() * 8 | 0), color: c, front: 0, lit: .5, name: `${101 + k + (i * 7 + j) % 9 * 2}동` });
					sign(`${101 + k + (i * 7 + j) % 9 * 2}동`, x0 + 13, b.h - 1.5, L.z0 + 14.2, 0, 3, '#e6e0d2', '#3a4a5a');
				}
				B.add('lot', planeAt(L.x0 + 2, L.z0 + 18, L.x1 - 2, L.z1 - 2, CURB + .02, 3), 0xa9a59d);
				parking(cx, L.z0 + 24, 12);
				break;
			}
			case 'hotel': {
				lotSurface(L, 'lot', 0xd0c8b8);
				building({ x0: L.x0 + 4, z0: L.z0 + 3, x1: L.x0 + 24, z1: L.z0 + 17, floors: 14, fh: 3.4, color: pick(['#c9b28f', '#b8c4c8', '#d8c0a8']), shop: pick(['그랜드 호텔', '하버 호텔', '오션 호텔']), front: 0, awning: 0x6a1a1a, lit: .6 });
				const b = building({ x0: L.x0 + 28, z0: L.z0 + 3, x1: L.x1 - 2, z1: L.z0 + 13, floors: 2, color: '#3a2a3a', shop: pick(['카지노', '클럽', '노래방', '모텔']), front: 0, awning: 0xaa2266, lit: .9 });
				B.add('glassFront', boxAt(L.x0 + 8, CURB, L.z0 + 22, L.x0 + 22, CURB + .3, L.z0 + 30), 0x3aa0c0); // pool
				for (let k = 0; k < 4; k++) tree(L.x0 + 26 + k * 4, L.z1 - 3, .8, 'pine');
				break;
			}
			case 'stadium': {
				lotSurface(L, 'grass', 0x9ac090);
				const sx0 = L.x0 + 2, sx1 = L.x1 - 2, sz0 = L.z0 + 2, sz1 = L.z1 - 2;
				{ // the stands. Only their outer shape: there are rooms inside (doors.js)
					const y = CURB + 5.6, t = 6.8;
					B.add('panel', boxAt(sx0, CURB, sz0, sx1, y + 1.4, sz0 + t, 3.6), 0xd8d6d0); B.add('panel', boxAt(sx0, CURB, sz1 - t, sx1, y + 1.4, sz1, 3.6), 0xd8d6d0);
				}
				for (const [z0, z1, front] of [[sz1 - 6.8, sz1, 0], [sz0, sz0 + 6.8, 1]]) { // two stands with rooms underneath
					if (!front) for (const s of [-1, 1]) for (let x = 1.9; x + .8 < 12; x += 1.9) { const X = cx + s * x; B.add('dark', boxAt(X - .75, CURB + .85, z1 - .02, X + .75, CURB + 2.45, z1 + .015), 0xffffff); B.add('glassFront', boxAt(X - .75, CURB + .85, z1, X + .75, CURB + 2.45, z1 + .03), 0x7fa4b8); for (const [a, b, c, d] of [[-.8, .8, 2.42, 2.5], [-.8, .8, .8, .88], [-.8, -.72, .8, 2.5], [.72, .8, .8, 2.5], [-.03, .03, .8, 2.5]]) B.add('metal', boxAt(X + a, CURB + c, z1, X + b, CURB + d, z1 + .07), 0x2a2c2e); } // the windows of the hall
					solid(sx0, z0, sx1, z1, 7); door(cx, front ? z0 : z1, front ? Math.PI : 0);
					B.add('woodProp', boxAt(cx - .5, CURB + 6.9, (z0 + z1) / 2 - .5, cx + .5, CURB + 7.1, (z0 + z1) / 2 + .5, 2), 0x6a5040);
					enterable({ name: front ? '경기장 북쪽 관중석' : '하버 경기장', type: 'stadium', trade: front ? 'changing' : 'stadium', x0: sx0, z0, x1: sx1, z1, front, roof: { x: cx + 1.2, y: CURB + 7, z: (z0 + z1) / 2, yaw: front ? 0 : Math.PI } });
				}
				for (const lx of [sx0 + 2, sx1 - 2]) { const lp = new THREE.CylinderGeometry(.2, .3, 24, 8); lp.translate(lx, CURB + 12, cz); B.add('metal', lp.ni(), 0xbbbbbb); B.add('lampHead' in M ? 'metal' : 'metal', boxAt(lx - 1.5, CURB + 23, cz - .3, lx + 1.5, CURB + 25, cz + .3), 0xffffee); solid(lx - .3, cz - .3, lx + .3, cz + .3, 24, 'pole'); }
				sign('하버 경기장', cx, CURB + 9, sz1 + .2, 0, 8);
				break;
			}
			case 'port': {
				lotSurface(L, 'lot', 0x8d9294);
				building({ x0: L.x0 + 2, z0: L.z0 + 2, x1: L.x1 - 2, z1: L.z0 + 12, floors: 2, fh: 4.5, color: '#517189', shop: '선박 정비소', front: 0 });
				for (let m = 0; m < 12; m++) crate(L.x0 + 4 + Math.floor(m / 3) * 10, L.z0 + 17 + 5 * (m % 3), rnd() * .3, 1 + (m % 2) * .4);
				break;
			}
		}
	}
	// ----- air base on the north shore: apron, runway, hangar and tower
	const AB = { x0: 170, x1: 560, z0: Z0 - 66, z1: Z0 };
	{
		const slots = {}, park = [['fa50', 12], ['kf21', 14], ['jet', 16], ['a10', 20], ['ah64', 17], ['b1b', 32], ['b52', 45], ['bomber', 56]], apZ = AB.z0 + 21;
		for (let x = AB.x0; x < AB.x1; x += 39) { // tiles, so that they fall into the right chunks
			const x1 = Math.min(AB.x1, x + 39); B.add('road', planeAt(x, AB.z0, x1, AB.z0 + 18, .01, 8)); B.add('lot', planeAt(x, apZ - 3, x1, AB.z1, .01, 3), 0xb9bcbc);
			markX(x + 6, x + 26, AB.z0 + 9, .5, WHT); for (const z of [AB.z0 + 1, AB.z0 + 17]) markX(x, x1, z, .3, WHT);
		}
		for (const s of [AB.x0 + 3, AB.x1 - 15]) for (let k = 0; k < 7; k++) B.add('mark', planeAt(s, AB.z0 + 2.4 + k * 2.1, s + 12, AB.z0 + 3.4 + k * 2.1, .022), WHT);
		let x = AB.x0 + 62;
		for (const [t, w] of park) {
			const cx = x + w / 2, cz = t === 'b52' || t === 'b1b' ? AB.z1 - 21 : AB.z1 - 17; x += w + 4;
			slots[t] = { x: cx, z: cz, a: Math.PI, board: { x: cx + 3, z: AB.z1 - 1.5 } };
			B.add('mark', planeAt(cx - .12, apZ - 3, cx + .12, cz + 5, .022), YEL);
		}
		for (let lx = AB.x0; lx <= AB.x1; lx += 30) for (const z of [AB.z0 - .6, AB.z0 + 18.6]) B.add('sign', boxAt(lx - .15, 0, z - .15, lx + .15, .35, z + .15), 0xffe9a0); // runway lights
		// hangar: open to the south, where people walk in
		const hx = AB.x0 + 29, hz0 = AB.z1 - 40, hz1 = AB.z1 - 16, hw = 17, N = 14, rise = 11;
		for (let k = 0; k < N; k++) { const a0 = Math.PI * k / N, a1 = Math.PI * (k + 1) / N, p = a => [hx - Math.cos(a) * hw, Math.sin(a) * rise], [ax, ay] = p(a0), [bx, by] = p(a1), l = Math.hypot(bx - ax, by - ay), g = new THREE.BoxGeometry(l + .1, .25, hz1 - hz0); g.rotateZ(Math.atan2(by - ay, bx - ax)); g.translate((ax + bx) / 2, (ay + by) / 2, (hz0 + hz1) / 2); B.add('metal', g.ni(), k % 2 ? 0x8f9a94 : 0x9aa59f); }
		const back = new THREE.CylinderGeometry(1, 1, .3, 28, 1, false, -Math.PI / 2, Math.PI); back.rotateX(-Math.PI / 2); back.scale(hw - .1, rise - .1, 1); back.translate(hx, 0, hz0 + .3); B.add('metal', back.ni(), 0x7d8782);
		solid(hx - hw - .2, hz0, hx - hw + .5, hz1, 8); solid(hx + hw - .5, hz0, hx + hw + .2, hz1, 8); solid(hx - hw, hz0 - .2, hx + hw, hz0 + .5, rise);
		B.add('concrete', boxAt(hx - 3, 0, hz0 + 9, hx + 3, 1.1, hz0 + 10, 2), 0x55606a); solid(hx - 3, hz0 + 9, hx + 3, hz0 + 10, 1.1, 'prop');
		for (let k = 0; k < 5; k++) for (const s of [-1, 1]) B.add('dark', boxAt(hx + s * 14 - .9, 0, hz0 + 3 + k * 3.6, hx + s * 14 + .9, .8, hz0 + 5.4 + k * 3.6), k % 2 ? 0x4d5a38 : 0x5b5f64);
		// tower
		const tx = AB.x0 + 8, tz = AB.z1 - 8; B.add('concrete', boxAt(tx - 2.4, 0, tz - 2.4, tx + 2.4, 13, tz + 2.4, 3), 0xd9d6cc); B.add('glassFront', boxAt(tx - 3.4, 13, tz - 3.4, tx + 3.4, 16, tz + 3.4), 0x9fc4d6); B.add('concrete', boxAt(tx - 3.8, 16, tz - 3.8, tx + 3.8, 16.5, tz + 3.8, 3), 0xc23a2e); B.add('metal', boxAt(tx - .08, 16.5, tz - .08, tx + .08, 21, tz + .08), 0xcccccc);
		solid(tx - 3.4, tz - 3.4, tx + 3.4, tz + 3.4, 16.4);
		sign('응애 공군기지', hx, rise + .9, hz1 + .2, 0, 11);
		world.airbase = { ...AB, slots, shop: { x: hx, z: hz0 + 12 } };
		world.labels.push({ x: (AB.x0 + AB.x1) / 2, z: AB.z0 + 30, name: '공군기지' });
	}
	// green belt between town and beach: forest on north/west/east, open south
	for (let k = 0; k < 420; k++) {
		const side = rnd();
		let x, z;
		if (side < .4) { x = GX0 + rnd() * (GX1 - GX0); z = GZ0 + 4 + rnd() * (Z0 - GZ0 - 10); }
		else if (side < .7) { x = GX0 + 4 + rnd() * (X0 - GX0 - 10); z = GZ0 + rnd() * (GZ1 - GZ0); }
		else { x = X1 + 6 + rnd() * (GX1 - X1 - 10); z = GZ0 + rnd() * (GZ1 - GZ0); }
		const kind = rnd() > .4 ? 'pine' : 'tree', ry = rnd() * 6, sc = 1 + rnd() * .6; // always drawn from the dice, so the rest of the town stays as it is
		if (!(x > AB.x0 - 8 && x < AB.x1 + 8 && z < Z0 + 2) && [-2, 2].every(o => surf(x + o, z) === SURF.LOW && surf(x, z + o) === SURF.LOW)) addInst(kind, x, 0, z, ry, sc);
	}
	// beach umbrellas along the south shore, a pier and a lighthouse
	for (let x = GX0; x < GX1; x += 22) if (!BRIDGES.some(b => Math.abs(b.x - x - 4) < 16)) addInst('umbrella', x + rnd() * 8, -.13, GZ1 + 6 + rnd() * 8, rnd());
	const PX = (X0 + X1) / 2, PZ = GZ1 + BEACH - 4; setPier(PX - .5, PZ - 2, PX + 4.5, PZ + 61);
	for (let k = 0; k < 50; k++) B.add('woodProp', boxAt(PX, .1, PZ + k * 1.2, PX + 4, .3, PZ + .9 + k * 1.2, 2), 0xffffff);
	for (let k = 0; k < 14; k++) for (const s of [0, 1]) { const g = new THREE.CylinderGeometry(.15, .15, 3.4, 8); g.translate(PX + s * 4, -1.4, PZ + 1 + k * 4.4); B.add('woodProp', g.ni(), 0x6a5038); }
	{
		const lx = GX1 + BEACH - 10, lz = GZ1 + BEACH - 10;
		const lh = new THREE.CylinderGeometry(1.6, 2.26, 14.8, 32); lh.translate(lx, 10.6, lz); B.add('plaster', worldUV(lh.ni(), 3), 0xf3efe8);
		for (let k = 0; k < 3; k++) { const r = new THREE.CylinderGeometry(1.95 - k * .2, 2.05 - k * .2, 1.6, 24); r.translate(lx, 6.2 + k * 4, lz); B.add('plaster', r.ni(), 0xc23a2e); }
		const top = new THREE.CylinderGeometry(1.2, 1.2, 2, 16); top.translate(lx, 19, lz); B.add('glassFront', top.ni(), 0xfff2b0);
		const cap = new THREE.ConeGeometry(1.6, 1.6, 16); cap.translate(lx, 20.8, lz); B.add('metal', cap.ni(), 0xc23a2e);
		lighthouse(lx, lz, 0);
		world.lighthouse = new THREE.Vector3(lx, 19, lz);
	}

	// ----- everything beyond the old town
	T.setSeed(40417);
	await env.rest?.();
	world.regions = buildRegions({ scene, B, M, world, night, rnd, pick, addInst, solid, sig, boxAt, planeAt, worldUV, building, enterable, door, sign, tree, bench, crate, windowsOn, flatRoof, lighthouse, shopRow, lotSurface, parking, markX, markZ, SHOPS, pickN, facadeColors, setKind: k => { lotKind = k; }, buildLot });

	await env.rest?.();
	buildStations({ world, solid, sign, box: (k, x0, y0, z0, x1, y1, z1, c = 0xffffff, uv = 4) => B.add(k, boxAt(x0, y0, z0, x1, y1, z1, uv), c) });
	{ let seed = 20261222; dressCity({ B, boxAt, addInst, solid, rnd: () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), RX, RZ, ROAD, CURB }, world, scene); } // own random numbers, so the rest of town stays as it was
	// ----- what has been collected becomes meshes: once for the old country, and later once for every piece of the continent (kit below)
	const chunkKey = p => (B.tile ? '0,0' : Math.floor(p.x / 120) + ',' + Math.floor(p.z / 120)), chunkAt = (ix, iz) => (B.tile ? B.tile.c : new THREE.Vector3(ix * 120 + 60, 0, iz * 120 + 60));
	let faceGroups = {};
	function signBacks() { // dark backing batched with the city, faces merged per unique text
		faceGroups = {};
		for (const s of signs) {
			const h = s.w / 4 * .8;
			const back = new THREE.BoxGeometry(s.w, h, .12); back.rotateY(s.ry); back.translate(s.x, s.y, s.z);
			B.add('dark', back.ni(), 0x1d2424);
			const face = new THREE.PlaneGeometry(s.w - .08, h - .08); face.translate(0, 0, .065); face.rotateY(s.ry); face.translate(s.x, s.y, s.z);
			const key = s.text + '|' + s.bg + '|' + s.fg + (s.shop ? '|shop' : '');
			(faceGroups[key] ||= { s, geos: [] }).geos.push(face);
		}
		signs.length = 0;
	}
	// all signs share a few big textures (exact copies of the single ones), one draw per page and 120 m chunk
	function signFaces() {
		const out = [], keys = Object.keys(faceGroups), PER = 60, pages = {}, high = B.tile ? Math.ceil(keys.length / 4) * 136 + 8 : 2048;
		keys.forEach((key, n) => {
			const p = pages[(n / PER) | 0] ||= { c: Object.assign(document.createElement('canvas'), { width: B.tile ? 2080 : 1, height: B.tile ? Math.min(2048, high) : 1 }), chunks: {}, x: [1e9, -1e9], z: [1e9, -1e9], draw: [] }, i = n % PER, px = (i % 4) * 520 + 4, py = ((i / 4) | 0) * 136 + 4, HH = Math.min(2048, high);
			const { s, geos } = faceGroups[key], nh = nameHash(s.text), paint = g => { const one = s.shop ? T.shopSign(s.text, shopSub(s.text, nh >>> 9), s.bg, s.fg, nh) : T.signTexture(s.text, s.bg, s.fg).image;
			g.drawImage(one, 0, 0, 512, 128, px - 4, py - 4, 520, 136); g.drawImage(one, px, py); one.width = one.height = 0; }; if (B.tile) paint(p.c.getContext('2d')); else p.draw.push(paint); // a rim of its own colour, so mipmaps never mix neighbours
			for (const f of geos) {
				const uv = f.attributes.uv; for (let q = 0; q < uv.count; q++) uv.setXY(q, (px + uv.getX(q) * 512) / 2080, 1 - (py + (1 - uv.getY(q)) * 128) / HH);
				f.computeBoundingBox(); const m = f.boundingBox.getCenter(new THREE.Vector3()); (p.chunks[chunkKey(m)] ||= []).push(f); p.x = [Math.min(p.x[0], m.x), Math.max(p.x[1], m.x)]; p.z = [Math.min(p.z[0], m.z), Math.max(p.z[1], m.z)];
			}
		});
		for (const k in pages) {
			const tex = T.canvasTexture(pages[k].c); if (!B.tile) { const q = pages[k]; late(tex, 2080, 2048, g => { for (const f of q.draw) f(g); }, q.x, q.z); } // 17 MB each: drawn when one comes near the old town
			const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: world.signMats?.[0]?.emissiveIntensity ?? .25, roughness: .5 });
			mat.userData.sign = true; mat.userData.own = !!B.tile; (world.signMats ??= []).push(mat);
			for (const ck in pages[k].chunks) {
				const mesh = new THREE.Mesh(mergeGeometries(pages[k].chunks[ck], false), mat), [ix, iz] = ck.split(',').map(Number);
				mesh.userData.static = true; mesh.userData.chunk = chunkAt(ix, iz); scene.add(mesh); out.push(mesh);
			}
		}
		faceGroups = {}; return out;
	}
	signBacks();
	await env.rest?.(); B.build(scene, M); await env.rest?.();
	signFaces();

	await env.rest?.();
	// ----- windows (instanced)
	const frameGeo = windowGeo(), barGeo = barsGeo(), noBars = new THREE.BufferGeometry(); noBars.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); noBars.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); noBars.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(6), 2));
	// far away only the front faces matter (about 90 -> 12 triangles, and there are 20k windows)
	const strip = (w, h, x, y, z = .07) => { const g = new THREE.PlaneGeometry(w, h); g.translate(x, y, z); return g; };
	const frameFar = MD.merge([strip(1.5, .09, 0, .785, .11), strip(1.5, .09, 0, -.765, .11), strip(.09, 1.6, -.71, 0, .11), strip(.09, 1.6, .71, 0, .11), strip(.07, 1.5, 0, 0, .05), strip(1.68, .085, 0, -.85, .17)]);
	const frameMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .45 }), barMat = new THREE.MeshStandardMaterial({ color: 0xb9bcbc, metalness: .7, roughness: .4 }), glassMat = windowGlass(night);
	glassMat.userData.rtGlass = true; world.glassMat = glassMat;
	const glassGeo = new THREE.PlaneGeometry(1.36, 1.5); glassGeo.translate(0, 0, .01);
	const _p = new THREE.Vector3();
	function windows() { const out = [];
	const winChunks = {}, HIGH = 43; // tower windows above this are their own group: from the street they are as far away as a distant block
	winFrames.forEach((m, i) => { _p.setFromMatrixPosition(m); const k = chunkKey(_p) + (_p.y > HIGH ? ',1' : ',0'); (winChunks[k] ||= []).push(i); });
	for (const k in winChunks) {
		const idx = winChunks[k];
		const frameMesh = new THREE.InstancedMesh(frameGeo, frameMat, idx.length), glassMesh = new THREE.InstancedMesh(glassGeo, glassMat, idx.length);
		idx.forEach((wi, n) => { frameMesh.setMatrixAt(n, winFrames[wi]); frameMesh.setColorAt(n, FRAME_COLOURS[winKind[wi] & 3]); glassMesh.setMatrixAt(n, winFrames[wi]); glassMesh.setColorAt(n, winLit[wi]); });
		frameMesh.castShadow = true; frameMesh.receiveShadow = true; glassMesh.receiveShadow = true;
		frameMesh.computeBoundingSphere(); glassMesh.computeBoundingSphere();
		const [ix, iz, up] = k.split(',').map(Number); frameMesh.userData.chunk = glassMesh.userData.chunk = chunkAt(ix, iz);
		frameMesh.userData.noTrace = true;
		frameMesh.userData.lod = { near: frameGeo, far: frameFar, at: 20, y0: up ? HIGH : -9, y1: up ? 999 : HIGH };
		const barred = idx.filter(wi => winKind[wi] & 4);
		if (barred.length) { const im = new THREE.InstancedMesh(barGeo, barMat, barred.length); barred.forEach((wi, n) => im.setMatrixAt(n, winFrames[wi])); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.chunk = frameMesh.userData.chunk; im.userData.noTrace = true; im.userData.lod = { near: barGeo, far: noBars, at: 20, hide: 60 }; scene.add(im); out.push(im); }
		scene.add(frameMesh, glassMesh); out.push(frameMesh, glassMesh); (world.winGlass ||= []).push(glassMesh);
	}
	winFrames.length = winGlass.length = winLit.length = winKind.length = 0; return out; }
	windows();

	// ----- instanced props
	const m = MD.mats();
	const bk = T.bark();
	const propMats = {
		bark: new THREE.MeshStandardMaterial({ map: bk.map, normalMap: bk.normalMap, roughness: .95 }),
		leaves: new THREE.MeshStandardMaterial({ map: T.leaves(0), alphaTest: .45, side: THREE.DoubleSide, roughness: .8, color: 0xd8e8c0 }),
		pineLeaves: new THREE.MeshStandardMaterial({ map: T.leaves(1), alphaTest: .45, side: THREE.DoubleSide, roughness: .85, color: 0x8aa888 }),
		leafBlob: new THREE.MeshStandardMaterial({ color: 0x2c4a1e, roughness: 1 }),
		pineNeedle: new THREE.MeshStandardMaterial({ color: 0x24402a, roughness: 1, side: THREE.DoubleSide, map: T.leaves(1) }),
		poleMetal: m.poleMetal, lampHead: m.lampHead, trim: m.trim, chrome: m.chrome,
		trafficPlate: new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: .6 }),
		woodProp: new THREE.MeshStandardMaterial({ map: T.wood().map, normalMap: T.wood().normalMap, roughness: .75 }),
		woodDark: new THREE.MeshStandardMaterial({ map: T.wood().map, color: 0x6a5040, roughness: .8 }),
		hydrant: new THREE.MeshPhysicalMaterial({ color: 0xb8231d, roughness: .45, clearcoat: .6 }),
		binBody: new THREE.MeshStandardMaterial({ color: 0x2f5a44, metalness: .6, roughness: .5, side: THREE.DoubleSide }),
		umbrella: new THREE.MeshStandardMaterial({ color: 0xe87a4a, roughness: .8, side: THREE.DoubleSide }),
		target: new THREE.MeshStandardMaterial({ map: targetTexture(), roughness: .9 }),
	};
	takesPart(propMats.leaves, 'LEAF', 1); takesPart(propMats.leafBlob, 'LEAF', 2); if (world.regions.mats.oak) takesPart(world.regions.mats.oak, 'LEAF', 3);
	const kinds = {
		tree: MD.treeGeo(0), pine: MD.pineGeo(), lamp: MD.lampGeo(), signal: MD.trafficLightGeo(), bench: MD.benchGeo(),
		hydrant: MD.hydrantGeo(), bin: MD.binGeo(), crate: MD.crateGeo(), umbrella: MD.umbrellaGeo(), target: MD.targetGeo(),
		bush: { leaves: MD.merge([0, 1, 2, 3, 4, 5].map(i => MD.xf(new THREE.PlaneGeometry(1.6, 1.6), [0, .7, 0], [T.rnd() * 3, i, T.rnd() * 3]))), leafBlob: (() => { const g = new THREE.IcosahedronGeometry(.6, 1); g.translate(0, .6, 0); return g; })() },
	};
	Object.assign(kinds, world.regions.kinds); Object.assign(propMats, world.regions.mats);
	world.instanced = {}; 
	const SMALL = { hydrant: 70, bin: 70, bench: 90, crate: 90, bush: 140, ...world.regions.hide }; // metres past which small props are not drawn
	const farGeo = {}; for (const key of ['lamp', 'signal', 'bench', 'hydrant', 'bin']) for (const part in kinds[key]) if (kinds[key][part].attributes.position.count > 300) farGeo[key + part] = farProp(kinds[key][part]);
	function props() { const out = [];
	for (const key in inst) {
		const geos = kinds[key];
		if (!geos) continue;
		world.instanced[key] ||= [];
		// chunk instanced props too, so far-away parts of the island can be skipped
		const chunks = {}; const _q = new THREE.Vector3();
		for (const mm of inst[key]) { _q.setFromMatrixPosition(mm); const k = key === 'target' ? 'all' : chunkKey(_q); (chunks[k] ||= []).push(mm); }
		if (B.tile && world.swapped?.[key]?.length) { // the downloaded model, as everywhere else in town
			for (const a of world.swapped[key]) { const im = new THREE.InstancedMesh(a.geometry, a.material, inst[key].length); inst[key].forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.chunk = B.tile.c; im.userData.lod = { ...a.userData.lod }; im.userData.propKey = key; im.userData.first = a === world.swapped[key][0]; scene.add(im); out.push(im); }
			continue;
		}
		for (const ck in chunks) for (const part in geos) {
			let mat = propMats[part] || m[part];
			if (key === 'pine' && part === 'leaves') mat = propMats.pineLeaves;
			const list = chunks[ck];
			const im = new THREE.InstancedMesh(geos[part], mat, list.length); im.userData.part = part; im.customDepthMaterial = im.userData.depth = leafDepth(mat); // ultra grows other trees in their place (ultra/trees.js)
			list.forEach((mm, i) => im.setMatrixAt(i, mm));
			im.castShadow = true; im.receiveShadow = true;
			im.computeBoundingSphere();
			if (ck !== 'all') { const [ix, iz] = ck.split(',').map(Number); im.userData.chunk = chunkAt(ix, iz); }
			if (farGeo[key + part] || SMALL[key]) im.userData.lod = { near: geos[part], far: farGeo[key + part] || geos[part], at: 10, hide: SMALL[key] };
			scene.add(im); out.push(im);
			if (B.tile) { im.userData.propKey = key; im.userData.first = part === Object.keys(geos)[0]; } else world.instanced[key].push(im);
		}
	}
	for (const key in inst) delete inst[key]; return out; }
	props();
	world.targetMesh = world.instanced.target;
	// the models behind the props, for their outlines (shapes.js). Leaves are left out: only trunks stop anybody
	world.models = {}; for (const key in kinds) { const l = Object.keys(kinds[key]).filter(p => !['leaves', 'pineLeaves', 'leafBlob', 'pineNeedle', 'fir', 'oak'].includes(p)).map(p => kinds[key][p]); if (l.length) world.models[key] = () => l; }
	for (const key in world.clutter.meshes) world.models['c:' + key] = () => [world.clutter.meshes[key].geometry];

	// ----- traffic signal bulbs (6 instanced groups: axis × colour)
	const bulbGeo = new THREE.SphereGeometry(.12, 8, 6); bulbGeo.scale(.4, 1, 1);
	const cols = [0xff2010, 0xffb010, 0x20ff60];
	world.signals = { x: [], z: [] };
	for (const axis of ['x', 'z']) for (let c = 0; c < 3; c++) {
		const list = sig[axis].filter(s => s[1] === c);
		const mat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: cols[c], emissiveIntensity: 0, roughness: .2 });
		const im = new THREE.InstancedMesh(bulbGeo, mat, list.length);
		list.forEach(([p, , ry], i) => im.setMatrixAt(i, new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, 0)), new THREE.Vector3(1, 1, 1))));
		scene.add(im); world.clutter.stream(im, list.map(q => q[0])); (world.signalBulbs ||= []).push(im);
		world.signals[axis].push(mat);
	}

	// the tools that build one piece of the continent (continent.js). begin(): from here on everything goes into this piece;
	// end(): the steps that turn it into meshes, one per frame, and what it added to the lists of the world
	const lists = () => Object.entries(world).filter(([k, v]) => Array.isArray(v) && !['bigPictures', 'signMats', 'winGlass', 'signalBulbs'].includes(k)).map(([, v]) => v);
	world.kit = {
		B, M, kinds, propMats, chunkMats: world.regions.mats, bulbGeo, scene, ...world.regions.kit, setKind: k => { lotKind = k; },
		begin(tile, seed) {
			const L = lists(), n = L.map(l => l.length), pois = { ...world.pois }, dice = T.rndAt(); B.tile = tile; B.ground = false; T.setSeed(seed); lotKind = '';
			return () => {
				const added = new Map(); L.forEach((l, i) => { if (l.length > n[i]) added.set(l, l.slice(n[i])); }); for (const k in world.pois) if (!(k in pois)) delete world.pois[k]; Object.assign(world.pois, pois); world.regions.later.length = 0;
				T.rndAt(dice); lotKind = ''; signBacks();
				const mine = { B: B.g, faceGroups, win: [winFrames, winGlass, winLit, winKind].map(a => a.splice(0)), inst: { ...inst } }; B.g = {}; faceGroups = {}; for (const k in inst) delete inst[k]; B.tile = null;
				const step = f => () => { const at = T.rndAt(); B.tile = tile; try { return f(); } finally { B.tile = null; T.rndAt(at); } };
				return { added, steps: [step(() => { const old = B.g; B.g = mine.B; const o = B.build(scene, M); B.g = old; return o; }), step(() => { faceGroups = mine.faceGroups; return signFaces(); }), step(() => { [winFrames, winGlass, winLit, winKind].forEach((a, i) => { a.length = 0; for (const v of mine.win[i]) a.push(v); }); return windows(); }), step(() => { Object.assign(inst, mine.inst); return props(); })] };
			};
		},
		// a flat merged mesh or two that belong to no piece (road surfaces, far shapes)
		loose(fn, tile = null) { const g = B.g, t = B.tile, n = world.walls.length; B.g = {}; B.tile = tile || { c: new THREE.Vector3() }; try { fn(B); const o = B.build(scene, M, false); for (const m of o) { delete m.userData.chunk; } return o; } finally { B.g = g; B.tile = t; world.walls.length = n; } },
	};
	for (const k in M) M[k].name ||= k; for (const k in propMats) if (propMats[k]) propMats[k].name ||= k; // names say how ultra treats their light (ultra/materials.js)
	world.materials = M;
	world.lampMat = m.lampHead;
	world.bounds = { X0, X1, Z0, Z1 };
	return world;
}

function targetTexture() {
	const c = document.createElement('canvas'); c.width = 128; c.height = 192;
	const g = c.getContext('2d');
	g.fillStyle = '#e8e2d0'; g.fillRect(0, 0, 128, 192);
	g.fillStyle = '#222';
	g.beginPath(); g.arc(64, 40, 26, 0, 7); g.fill();
	g.fillRect(24, 70, 80, 110);
	g.strokeStyle = '#e8e2d0'; g.lineWidth = 3;
	for (const r of [12, 24, 36]) { g.beginPath(); g.arc(64, 110, r, 0, 7); g.stroke(); }
	g.fillStyle = '#c0392b'; g.beginPath(); g.arc(64, 110, 6, 0, 7); g.fill();
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- helpers for gameplay
export function districtName(x, z) {
	if (inSpace(x)) return '개발자 공간'; if (inSeoul(x, z)) { const s = schoolAt(x, z)?.name || spanAt(x, z)?.name || greenAt(x, z)?.name || streetName(x, z) || estateAt(x, z)?.name, g = guAt(x, z); return s ? `${g} ${s}` : g; }
	for (const L of world.lots) if (x >= L.x0 - 8 && x <= L.x1 + 8 && z >= L.z0 - 8 && z <= L.z1 + 8) {
		if (L.name) return L.name;
		return ({ dealer: '항구 모터스', market: '중앙 시장', park: '꽃길 공원', garage: '정비 골목', hospital: '하버 병원', range: '하버 사격장', harbor: '항구 창고', home: '우리 집', homes: '주택가' })[L.special] || '응애마을';
	}
	if (z >= 2010 && x < 5000) return nameAt(x, z);
	const s = surf(x, z), b = s === SURF.BRIDGE && BRIDGES.find(q => Math.abs(q.x - x) < 9); if (b) return b.name;
	const D = districtAt(x, z); if (D) return D[1];
	if (s === SURF.WATER) return z > 500 && z < 740 && x > -130 && x < 2640 ? '응애강' : '바다';
	if (world.island && (z > world.island.GZ1 && z < 740)) return '강변';
	if (z > 1900 || x < world.island.GX0 || x > 3410 || z < world.island.GZ0) return '바닷가';
	return '응애마을 외곽';
}

// grid for fast collision queries
let grid = null;
const CELL = 16;
export const addToGrid = list => { for (const s of list) gridAdd(s); }, removeFromGrid = list => { for (const s of list) gridDrop(s); };
export function buildGrid() {
	grid = new Map();
	for (const s of world.solids) gridAdd(s);
}
const cellsOf = (s, f) => {
	for (let gx = Math.floor((s.bx0 ?? s.x0) / CELL); gx <= Math.floor((s.bx1 ?? s.x1) / CELL); gx++) // bx0..: with what sticks out of the box
		for (let gz = Math.floor((s.bz0 ?? s.z0) / CELL); gz <= Math.floor((s.bz1 ?? s.z1) / CELL); gz++) f(gx * 10000 + gz);
};
// one solid more or less while the game runs
export const gridAdd = s => cellsOf(s, k => { if (!grid.has(k)) grid.set(k, []); grid.get(k).push(s); });
export const gridDrop = s => cellsOf(s, k => { const l = grid.get(k), i = l ? l.indexOf(s) : -1; if (i >= 0) l.splice(i, 1); });
const seen = new Set();
export function solidsNear(x, z, r = 2) {
	if (inSpace(x)) return [];
	if (x > ZONE_X) return world.zone ? world.zone.solids.filter(s => !s.off && s.x0 < x + r && s.x1 > x - r && s.z0 < z + r && s.z1 > z - r) : [];
	const out = [], U = !!below(x, z); // down in the subway one bumps into what is down there, and not into the houses above
	seen.clear();
	for (let gx = Math.floor((x - r) / CELL); gx <= Math.floor((x + r) / CELL); gx++)
		for (let gz = Math.floor((z - r) / CELL); gz <= Math.floor((z + r) / CELL); gz++) {
			const l = grid.get(gx * 10000 + gz);
			if (l) for (const s of l) if (!s.off && !!s.under === U && !seen.has(s)) { seen.add(s); out.push(s); }
		}
	const D = world.doorway; if (D && x > D.x0 - r && x < D.x1 + r && z > D.z0 - r && z < D.z1 + r) for (const s of D.solids) if (!s.off) out.push(s); // a building with its door open: its walls and furniture instead of the closed box
	return out;
}

const CLOTHES_SHOPS = ['옷가게', '의류']; // any building with one of these names sells clothes and changes the character
function mallDoor(name, b) { if (name === '오락실' && !world.pois.arcade) world.pois.arcade = b.door; }

// height of the walkable surface of a solid at a point (its roof, slope or parapet)
function surfaceY(s, x, z) {
	const base = s.h + CURB, g = s.gable;
	if (g) return base + g.rise - Math.abs((g.alongX ? z : x) - g.c) * g.k;
	if (s.par && Math.min(x - s.x0, s.x1 - x, z - s.z0, s.z1 - z) < .3) return base + s.par;
	return base;
}
// what a person at (x, z) lands on, given how high their feet were a moment ago
export function floorY(x, z, prevY) {
	let y = groundY(x, z);
	if (y > 1 && prevY < y - 1.6 && surf(x, z) === SURF.BRIDGE) y = WATER_Y; // passing under a bridge
	for (const s of softNear(x, z, .2)) { const P = partsOf(s); if (P) y = Math.max(y, topOf(P, x, z, prevY)); }
	for (const s of solidsNear(x, z, .5)) {
		const P = s.par || s.gable ? null : partsOf(s); if (P) { const t = topOf(P, x, z, prevY); if (t > y) y = t; continue; }
		if (x < s.x0 - .2 || x > s.x1 + .2 || z < s.z0 - .2 || z > s.z1 + .2) continue;
		if (s.h >= 1.6 && s.kind !== 'building' && s.kind !== 'wall') continue; // lamp posts and tree trunks are not floors
		const t = surfaceY(s, x, z); if (prevY >= t - .35 && t > y) y = t;
		if (s.tops && prevY > s.h) for (const b of s.tops) if (x > b.x0 - .2 && x < b.x1 + .2 && z > b.z0 - .2 && z < b.z1 + .2 && prevY >= b.h + CURB - .35) y = Math.max(y, b.h + CURB);
	}
	return y;
}
// parapets and roof-top boxes stop someone walking on a roof
export function collideRoof(p, r) {
	for (const s of solidsNear(p.x, p.z, .5)) {
		if (!s.tops && !s.par || p.y < s.h + CURB - .35 || p.x < s.x0 || p.x > s.x1 || p.z < s.z0 || p.z > s.z1) continue;
		if (s.par && p.y < s.h + CURB + s.par - .35) { const m = .3 + r; p.x = Math.max(s.x0 + m, Math.min(s.x1 - m, p.x)); p.z = Math.max(s.z0 + m, Math.min(s.z1 - m, p.z)); }
		for (const b of s.tops) {
			if (p.y > b.h + CURB - .35) continue;
			const a = p.x - b.x0 + r, c = b.x1 + r - p.x, d = p.z - b.z0 + r, e = b.z1 + r - p.z, m = Math.min(a, c, d, e); if (m <= 0) continue;
			if (m === a) p.x -= a; else if (m === c) p.x += c; else if (m === d) p.z -= d; else p.z += e;
		}
	}
}

// ray vs solids (for bullets & camera). returns distance or Infinity
export function raySolids(o, d, maxD) {
	let best = maxD;
	// march grid cells along the ray
	const steps = Math.ceil(maxD / (CELL / 2));
	const checked = new Set();
	for (let i = 0; i <= steps; i++) {
		const t = Math.min(maxD, i * CELL / 2);
		const px = o.x + d.x * t, pz = o.z + d.z * t;
		for (const s of solidsNear(px, pz, CELL / 2)) {
			if (checked.has(s)) continue; checked.add(s);
			const P = partsOf(s), h = P ? rayParts(P, o, d, best) : rayBox(o, d, s.x0, 0, s.z0, s.x1, s.h + CURB, s.z1);
			if (h < best) best = h;
			if (s.tops && Math.max(o.y, o.y + d.y * maxD) > s.h) { // up at roof level
				for (const b of s.tops) { const q = rayBox(o, d, b.x0, s.h, b.z0, b.x1, b.h + CURB, b.z1); if (q < best) best = q; }
				const g = s.gable; if (g) for (const k of [-g.k, g.k]) { // the two slopes: y = ridge - k * offset
					const oo = (g.alongX ? o.z : o.x) - g.c, od = g.alongX ? d.z : d.x, q = (s.h + CURB + g.rise - k * oo - o.y) / (d.y + k * od); if (!(q > 0 && q < best)) continue;
					const off = (oo + od * q) * Math.sign(k), al = g.alongX ? o.x + d.x * q : o.z + d.z * q; if (off >= 0 && off <= g.half && al > (g.alongX ? s.x0 : s.z0) && al < (g.alongX ? s.x1 : s.z1)) best = q;
				}
			}
		}
		if (t > best) break;
	}
	return rayGround(o, d, best);
}
// ceiling of a room, flat ground, hills and bridge decks
export function rayGround(o, d, best) {
	if (world.zone && o.x > ZONE_X && !inSpace(o.x) && d.y > 0) { const tc = (world.zone.h - .1 - o.y) / d.y; if (tc < best) best = Math.max(0, tc); } // ceiling
	{ const D = world.doorway; if (D && d.y > 0 && o.x > D.x0 && o.x < D.x1 && o.z > D.z0 && o.z < D.z1) { const tc = (D.top - .1 - o.y) / d.y; if (tc >= 0 && tc < best) best = tc; } }
	// ground plane
	if (d.y < 0 && !below(o.x, o.z, o.y)) { const tg = (o.y - 0) / -d.y; if (tg < best) best = tg; }
	if (o.x < ZONE_X && uneven(o.x, o.z, o.x + d.x * best, o.z + d.z * best)) { // hills and bridge decks: walk along the ray until it dips under the surface
		for (let t = 0, n = 0; t < best && n < 160; n++) {
			const y = o.y + d.y * t - groundY(o.x + d.x * t, o.z + d.z * t);
			if (y < 0 && y > -4) { best = Math.max(0, t - .5); break; }
			t += Math.max(1, Math.min(12, Math.abs(y) * .4));
		}
	}
	return best;
}
// for bullets: only the solids whose walls are exactly their box
export function rayWalls(o, d, maxD) {
	let best = maxD; const checked = new Set();
	for (let i = 0; i <= Math.ceil(maxD / (CELL / 2)); i++) {
		const t = Math.min(maxD, i * CELL / 2); if (t - CELL > best) break;
		for (const s of solidsNear(o.x + d.x * t, o.z + d.z * t, CELL / 2)) { if (!s.box || checked.has(s)) continue; checked.add(s); const h = rayBox(o, d, s.x0, 0, s.z0, s.x1, s.h + CURB, s.z1); if (h < best) best = h; }
	}
	return best;
}
export function rayBox(o, d, x0, y0, z0, x1, y1, z1) {
	let tmin = -Infinity, tmax = Infinity;
	for (const [oa, da, a0, a1] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
		if (Math.abs(da) < 1e-9) { if (oa < a0 || oa > a1) return Infinity; continue; }
		let t1 = (a0 - oa) / da, t2 = (a1 - oa) / da;
		if (t1 > t2) [t1, t2] = [t2, t1];
		tmin = Math.max(tmin, t1); tmax = Math.min(tmax, t2);
		if (tmin > tmax) return Infinity;
	}
	if (tmax < 0) return Infinity;
	return Math.max(tmin, 0);
}
