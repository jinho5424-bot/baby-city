// The continent south of the old country, as plain data: coast, heights, highways, cities and what stands on every block.
// No meshes (continent.js draws it, piece by piece) and nothing kept per square metre: everything is worked out where it is asked for.
//
// Heights: E() is the slow rise and fall that the roads follow; hills() is what stands beside them. Both are baked into tiles of
// 480 m with a point every 10 m, so that what is drawn is exactly what is walked on. Roads, cities and pads are cut out of that
// grid (their edges lie on multiples of 10 m) and have their own flat surfaces.
export const CURB = .15, STEP = 10, TILE = 480, N = TILE / STEP;
export const LAND2 = { x0: -6300, z0: 2250, x1: 4400, z1: 12250 }, SEAM = 2010; // south of SEAM this file answers
export const BOX2 = { x0: -6700, z0: SEAM, x1: 4760, z1: 12650 };
export const GATE_X = 1710; // the road from the old country comes in here
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const hash = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const value = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v; };
export const cloud = (x, y) => value(x, y) * .6 + value(x * 2.13 + 7, y * 2.13) * .27 + value(x * 4.4, y * 4.4 + 3) * .13;
export { hash as hash2, smooth as smooth2 };

// ---------------------------------------------------------------- roads. hw: half of the asphalt, walk: outer edge of the pavement in a city, cor: half of the strip cut out of the land
export const HWY = { hw: 9, walk: 12, cor: 20 }, STREET = { hw: 5, walk: 8, cor: 10 };
export const HIGHWAYS = [ // [along x?, line, from, to, name]
	[false, -5000, 3200, 11312, '서부 해안 고속도로'], [false, -2200, 2992, 11208, '중부 고속도로'], [false, 1710, SEAM, 11208, '응애 1번 고속도로'], [false, 3400, 3200, 11208, '동부 고속도로'],
	[true, 3200, -5000, 3400, '북부 횡단 고속도로'], [true, 7200, -5900, 3830, '대륙 횡단 고속도로'], [true, 11000, -5224, 3770, '남부 횡단 고속도로'],
];
const LANES = [[false, -4770, 6200, 6888], [true, 5100, 3240, 3400]]; // country roads: up to the observatory, to the airport

// cities: a crossing of two highways in the middle, blocks counted from it. kx, kz: first and last street
const CITY = (id, name, cx, cz, kx, kz, px = 112, pz = 104, o = {}) => ({ id, name, cx, cz, kx, kz, px, pz, ...o });
export const CITIES = [
	CITY('ny', '뉴응애시티', 3400, 7200, [-6, 3], [-5, 5]),
	CITY('wood', '응애우드', -5000, 7200, [-5, 4], [-3, 5], 115),
	CITY('vegas', '라스응애스', -2200, 11000, [-3, 3], [-4, 2]),
	CITY('sport', '스포츠 시티', 1710, 7200, [-1, 1], [-1, 1], 224, 208),
	CITY('farm', '응애빌', 1710, 11000, [-2, 2], [-2, 2]),
	CITY('snow', '스노우응애', -2200, 3200, [-1, 2], [-2, 1]),
	CITY('sunset', '선셋비치', -5000, 11000, [-2, 2], [-2, 3]),
	CITY('port', '응애항', 3400, 11000, [-3, 2], [-3, 2]),
	...[[-5000, 3200], [1710, 3200], [3400, 3200], [-2200, 7200]].map(([x, z], i) => CITY('x' + i, ['북서 분기점', '북부 분기점', '북동 분기점', '중앙 분기점'][i], x, z, [0, 0], [0, 0], 112, 104, { bare: true })),
];
const ten = (v, up) => (up ? Math.ceil(v / 10) : Math.floor(v / 10)) * 10;
for (const c of CITIES) {
	const line = (at, k, p) => ({ v: at + k * p, ...(k ? STREET : HWY), big: !k }), run = (at, [a, b], p) => Array.from({ length: b - a + 1 }, (_, i) => line(at, a + i, p)), m = c.bare ? 40 : 24;
	c.X = run(c.cx, c.kx, c.px); c.Z = run(c.cz, c.kz, c.pz);
	Object.assign(c, { x0: ten(c.X[0].v - m), x1: ten(c.X.at(-1).v + m, 1), z0: ten(c.Z[0].v - m), z1: ten(c.Z.at(-1).v + m, 1) });
	const beside = l => [l.v - l.hw - 1.6, l.v + l.hw + 1.6], own = L => L.filter(l => !l.big);
	c.RX = own(c.X).map(l => l.v); c.RZ = own(c.Z).map(l => l.v); c.LX = own(c.X).flatMap(beside); c.LZ = own(c.Z).flatMap(beside); // where people walk: not along the highway
}

// ---------------------------------------------------------------- level places outside the cities: { id, x0, z0, x1, z1, y }
export const PADS = [
	{ id: 'airport', name: '응애비앤비 국제공항', x0: 1840, z0: 4200, x1: 3240, z1: 5400, y: 0 },
	{ id: 'harbor', name: '응애항 컨테이너 부두', x0: 3770, z0: 10560, x1: 4300, z1: 11480, y: 0 },
	{ id: 'observatory', name: '응애 천문대', x0: -4840, z0: 6080, x1: -4710, z1: 6200, y: 84 },
	{ id: 'cartel', name: '사막 저택', x0: -1300, z0: 9300, x1: -1180, z1: 9420, y: 6, raid: true },
	{ id: 'camp', name: '숲속 야영지', x0: -5500, z0: 4900, x1: -5390, z1: 5010, y: 14, raid: true },
	{ id: 'bunker', name: '산속 벙커', x0: -2920, z0: 5500, x1: -2800, z1: 5620, y: 30, raid: true },
	{ id: 'depot', name: '버려진 물류창고', x0: 2300, z0: 9600, x1: 2430, z1: 9720, y: 8, raid: true },
	{ id: 'rest', name: '응애 휴게소', x0: 1730, z0: 5700, x1: 1860, z1: 5840, y: 0 },
	{ id: 'gas', name: '사막 주유소', x0: -640, z0: 11020, x1: -520, z1: 11120, y: 0 },
];
export const DECKS = [{ id: 'pier', x0: -6100, z0: 7180, x1: -5900, z1: 7220 }]; // wooden piers over the water
export const TOLLS = [{ h: false, line: 1710, at: 2650, name: '응애 톨게이트' }, { h: true, line: 7200, at: 560, name: '중앙 톨게이트' }, { h: true, line: 11000, at: -3700, name: '사막 톨게이트' }];

// ---------------------------------------------------------------- the coast: metres inland (negative: out at sea)
const BASINS = [[3870, 6480, 6000, 7920], [4300, 10380, 6000, 11660], [-9000, 6480, -5930, 7920]]; // bays in front of the harbour towns
export const LAKES = [{ x: 620, z: 5250, rx: 330, rz: 220 }, { x: -3900, z: 3650, rx: 110, rz: 70 }];
const inside = (r, x, z) => { const a = Math.max(r[0] - x, x - r[2]), b = Math.max(r[1] - z, z - r[3]); return a > 0 && b > 0 ? -Math.hypot(a, b) : -Math.max(a, b); };
export function coast(x, z) {
	const R = 900, a = Math.abs(x - (LAND2.x0 + LAND2.x1) / 2) - (LAND2.x1 - LAND2.x0) / 2 + R, b = Math.abs(z - (LAND2.z0 + LAND2.z1) / 2) - (LAND2.z1 - LAND2.z0) / 2 + R;
	let c = R - (a > 0 && b > 0 ? Math.hypot(a, b) : Math.max(a, b));
	if (c < 420 && c > -420) c += (cloud(x / 620, z / 620) - .5) * 300 + (cloud(x / 130 + 40, z / 130) - .5) * 44;
	for (const r of BASINS) { const d = -inside(r, x, z); if (d < c) c = d; }
	if (z < 2700) { const d = inside([1630, 1900, 1790, 2700], x, z) - 6 + (value(x / 40, z / 40) - .5) * 10; if (d > c) c = d; } // the neck of land that joins the two
	return c;
}

// ---------------------------------------------------------------- heights
const RISES = [ // x, z, radius, height: gentle enough to drive over
	[-4770, 6140, 720, 84, 1.18], [-3650, 7200, 1050, 74], [-2200, 5150, 800, 38], [1710, 9100, 800, 42], [3400, 9150, 700, 30], [-300, 3200, 900, 40], [-100, 11000, 700, 26], [-5000, 4700, 800, 48], [-5000, 9150, 850, 52], [-2200, 9150, 700, 34], [-600, 7200, 800, 30], [-3500, 11000, 650, 24], [-3700, 3200, 800, 44],
];
export function E(x, z) { let y = 0; for (const [a, b, r, h, k = 1] of RISES) { const d = Math.hypot(x - a, z - b); if (d < r) y = Math.max(y, h * smooth((1 - d / r) * k)); } return y; }
const MASSIFS = [ // x, z, half axes, height
	[-3550, 5250, 1050, 1700, 470], [-3600, 9200, 950, 1450, 360], [-5000, 6050, 760, 470, 70], [-5700, 4700, 520, 1500, 90], [2560, 9050, 620, 1450, 150], [-900, 5200, 700, 1300, 60], [350, 8500, 900, 700, 50],
];
export const desert = (x, z) => smooth((z - 8100 + (cloud(x / 700, z / 700) - .5) * 1100) / 700) * smooth((1150 - x + (cloud(x / 500 + 9, z / 500) - .5) * 700) / 420) * smooth((x + 4650) / 350);
function hills(x, z) {
	let h = 5 + 13 * cloud(x / 230, z / 230);
	for (const [a, b, rx, rz, H] of MASSIFS) {
		const d = Math.hypot((x - a) / rx, (z - b) / rz); if (d >= 1) continue; const m = smooth((1 - d) * 1.5), r1 = 1 - Math.abs(cloud(x / 640 + a, z / 640) * 2 - 1), r2 = 1 - Math.abs(cloud(x / 210 + 5, z / 210 + b) * 2 - 1);
		h += H * m * (.12 + .74 * Math.pow(r1, 2.2) + .22 * r2 * r1);
	}
	const D = desert(x, z); if (D > .01) { const t = cloud(x / 300 + 60, z / 300); h = mix(h, h * .5 + 74 * smooth((t - .545) / .035) + 58 * smooth((t - .63) / .03) + 5 * value(x / 34, z / 60), D); } // table mountains
	return h;
}

// ---------------------------------------------------------------- what lies where: roads and level places, found through a coarse grid
const items = [], B = 128, REACH = 470, BW = Math.ceil((BOX2.x1 - BOX2.x0) / B), BH = Math.ceil((BOX2.z1 - BOX2.z0) / B), buckets = Array.from({ length: BW * BH }, () => []);
export const ROADS2 = [...HIGHWAYS.map(([h, line, a, b, name]) => ({ h, line, a, b, name, big: true, ...HWY })), ...LANES.map(([h, line, a, b]) => ({ h, line, a, b, big: false, ...STREET }))];
const put = (it, x0, z0, x1, z1) => { items.push(it); const m = REACH; for (let j = Math.max(0, Math.floor((z0 - m - BOX2.z0) / B)); j <= Math.min(BH - 1, Math.floor((z1 + m - BOX2.z0) / B)); j++) for (let i = Math.max(0, Math.floor((x0 - m - BOX2.x0) / B)); i <= Math.min(BW - 1, Math.floor((x1 + m - BOX2.x0) / B)); i++) buckets[j * BW + i].push(it); };
for (const c of CITIES) { c.flat = true; c.y = 0; c.city = true; put(c, c.x0, c.z0, c.x1, c.z1); }
for (const p of PADS) { p.flat = true; put(p, p.x0, p.z0, p.x1, p.z1); }
for (const r of ROADS2) { // the height of the road every 10 m
	r.Y = new Float32Array(Math.ceil((r.b - r.a) / STEP) + 1); for (let i = 0; i < r.Y.length; i++) { const t = r.a + i * STEP; r.Y[i] = r.h ? E(t, r.line) : E(r.line, t); }
	r.h ? put(r, r.a, r.line - r.cor, r.b, r.line + r.cor) : put(r, r.line - r.cor, r.a, r.line + r.cor, r.b);
}
for (const d of DECKS) { d.deck = true; put(d, d.x0, d.z0, d.x1, d.z1); }
export const roadY = (r, t) => { const u = clamp((t - r.a) / STEP, 0, r.Y.length - 1.001), i = Math.floor(u); return r.Y[i] + (r.Y[i + 1] - r.Y[i]) * (u - i); };
const near = (x, z) => { const i = Math.floor((x - BOX2.x0) / B), j = Math.floor((z - BOX2.z0) / B); return i < 0 || j < 0 || i >= BW || j >= BH ? [] : buckets[j * BW + i]; };
export const inside2 = (x, z) => z >= SEAM && z < BOX2.z1 && x > BOX2.x0 && x < BOX2.x1;
export const placeAt = (x, z) => near(x, z).find(q => (q.flat || q.deck) && x >= q.x0 && x < q.x1 && z >= q.z0 && z < q.z1) || null;
export function roadAt(x, z) { for (const r of near(x, z)) if (r.Y) { const o = r.h ? z - r.line : x - r.line, t = r.h ? x : z; if (Math.abs(o) < r.cor && t >= r.a && t <= r.b) return r; } return null; }
export const cityAt = (x, z) => { const p = placeAt(x, z); return p?.city ? p : null; };

export function height(x, z) { // of the open land, at a point of the 10 m grid
	const c = coast(x, z); if (c < -30) return -7;
	let d = 1e9, y0 = 0;
	for (const q of near(x, z)) {
		let e, y; if (q.deck) continue;
		if (q.flat) { const a = Math.max(q.x0 - x, x - q.x1, 0), b = Math.max(q.z0 - z, z - q.z1, 0); e = Math.hypot(a, b); y = q.y; }
		else { const o = Math.max(0, Math.abs(q.h ? z - q.line : x - q.line) - q.cor), t = q.h ? x : z, f = Math.max(q.a - t, t - q.b, 0); e = Math.hypot(o, f); y = roadY(q, t); }
		if (e < d) { d = e; y0 = y; }
	}
	let y = E(x, z); if (d < 1e8) { const h = hills(x, z); y = CURB + mix(y0, y, smooth(d / 100)) + h * smooth(d / (70 + h * .85)); } else y += CURB + hills(x, z);
	for (const l of LAKES) { const r = Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz) + (cloud(x / 70, z / 70) - .5) * .22; if (r < 1.7) y = mix(-5, y, smooth((r - .78) / .5)); }
	if (d > 0 && c < 240) y = c < 26 ? mix(-6, .1, smooth((c + 30) / 56)) : CURB + (y - CURB) * smooth((c - 26) / 210); // down to the beach
	return y;
}
// baked pieces, looked up by land.js as if they were its own patches
const tiles = new Map();
export function tileAt(x, z) {
	const i = Math.floor(x / TILE), j = Math.floor(z / TILE), k = i * 1000 + j; let t = tiles.get(k);
	if (!t) {
		t = { id: 'land2', type: 'hill', name: '대륙', x0: i * TILE, z0: j * TILE, x1: (i + 1) * TILE, z1: (j + 1) * TILE, step: STEP, nx: N, nz: N, h: new Float32Array((N + 1) * (N + 1)) };
		for (let b = 0; b <= N; b++) for (let a = 0; a <= N; a++) t.h[b * (N + 1) + a] = height(t.x0 + a * STEP, t.z0 + b * STEP);
		if (tiles.size > 160) tiles.delete(tiles.keys().next().value); tiles.set(k, t);
	} else if (tiles.size > 100) { tiles.delete(k); tiles.set(k, t); }
	return t;
}
// is this 10 m cell part of the grid, or does a road, a city or a pad lie there?
export const cut = (x, z) => { const p = placeAt(x, z); return !!(p && !p.deck) || !!roadAt(x, z); };

// ---------------------------------------------------------------- what is on every block
const R = (...a) => hash(a[0] * 131 + a[2] * 17 + 7, a[1] * 57 + (a[2] || 0) * 3 + 1), of = (l, r) => l[Math.floor(r * l.length) % l.length];
const FIXED = {
	ny: { '-2,-1': ['bigtower', '응애타워'], '-5,-3': ['central', '센트럴 응애파크'], '-4,-3': ['central', '센트럴 응애파크'], '-5,-2': ['central', '센트럴 응애파크'], '-4,-2': ['central', '센트럴 응애파크'], '0,1': ['club', '클럽 응애'], '-1,0': ['square', '타임스 응애스퀘어'], '1,-2': ['tower', '월스트리트'], '2,2': ['busdepot', '응애버스 터미널'], '-6,3': ['q:stadium,commercial,civic,commercial', '브롱스'], '0,-1': ['mall2', '5번가'] },
	wood: { '-1,-1': ['theater', '응애우드 대극장'], '0,-1': ['studio', '응애우드 스튜디오'], '1,-1': ['studio', '응애우드 스튜디오'], '-1,0': ['club', '클럽 선셋'], '0,0': ['q:hotel,hotel,commercial,commercial', '응애우드 대로'], '-3,0': ['q:beach,beach,commercial,hotel', '베니스 비치'], '2,1': ['busdepot', '응애버스 터미널'], '-5,0': ['q:beach,beach,pitch,beach', '산타응애카'], '-5,-1': ['q:beach,beach,beach,pitch', '산타응애카'] },
	vegas: { '-1,-1': ['casino', '피라미드 카지노'], '0,-1': ['casino', '골든 응애 카지노'], '-1,0': ['casino', '벨라응애 카지노'], '0,0': ['club', '클럽 네온'], '0,-2': ['casino', '시저스 응애'], '-1,-2': ['casino', '사막의 별'], '1,0': ['busdepot', '응애버스 터미널'] },
	sport: { '-1,-1': ['soccer', '응애 축구장'], '0,-1': ['ballpark', '응애 볼파크'], '-1,0': ['courts', '응애 농구 코트'], '0,0': ['football', '응애 미식축구장'] },
	port: { '0,0': ['busdepot', '응애버스 터미널'] }, sunset: { '0,0': ['busdepot', '응애버스 터미널'], '0,1': ['club', '클럽 비치'] }, farm: { '0,0': ['busdepot', '응애버스 터미널'] }, snow: { '0,0': ['busdepot', '응애버스 터미널'] },
};
const MIX = {
	ny: (i, j, r) => (Math.hypot(i + 1, j + .5) < 3.2 ? of(['tower', 'tower', 'tower', 'q:downtown,downtown,downtown,commercial', 'tower', 'tower'], r) : of(['tower', 'villas', 'q:commercial,downtown,commercial,civic', 'newtown', 'villas', 'q:hotel,commercial,downtown,commercial', 'tower', 'q:commercial,apartments,commercial,gas'], r)),
	wood: (i, j, r) => (j < 0 ? of(['q:homes,homes,homes,park', 'villas', 'q:homes,homes,homes,homes'], r) : Math.abs(i) < 2 && j > 1 ? of(['tower', 'q:downtown,commercial,hotel,commercial'], r) : of(['q:commercial,homes,commercial,gas', 'villas', 'q:homes,homes,church,homes', 'q:commercial,commercial,hotel,mall', 'q:homes,pitch,school,homes'], r)),
	vegas: (i, j, r) => of(['q:hotel,hotel,commercial,commercial', 'q:homes,homes,homes,gas', 'q:hotel,commercial,hotel,civic', 'villas'], r),
	farm: (i, j, r) => of(['q:homes,homes,farm,church', 'q:farm,farm,homes,homes', 'q:commercial,gas,homes,school', 'q:homes,farm,pitch,civic'], r),
	snow: (i, j, r) => of(['q:homes,hotel,woods,homes', 'q:woods,homes,commercial,homes', 'q:woods,woods,homes,church'], r),
	sunset: (i, j, r) => of(['q:beach,homes,commercial,homes', 'villas', 'q:hotel,beach,commercial,homes', 'q:homes,homes,pitch,homes'], r),
	port: (i, j, r) => (i > 0 ? of(['q:industrial,port,industrial,port', 'q:port,port,industrial,industrial'], r) : of(['q:industrial,commercial,homes,homes', 'villas', 'newtown', 'q:commercial,civic,apartments,commercial'], r)),
};
const LABEL = { tower: '금융가', villas: '빌라 골목', newtown: '아파트 단지', };
export const BLOCKS = []; // { city, i, j, kind, name, x0, z0, x1, z1 (between the pavements), seed }
for (const c of CITIES) if (!c.bare) for (let j = 0; j < c.Z.length - 1; j++) for (let i = 0; i < c.X.length - 1; i++) {
	const a = i + c.kx[0], b = j + c.kz[0], fix = FIXED[c.id]?.[a + ',' + b], kind = fix ? fix[0] : MIX[c.id](a, b, R(a + 20, b + 20, c.name.length + c.cx));
	BLOCKS.push({ id: BLOCKS.length, city: c.id, i, j, kind, name: fix ? fix[1] : c.name + (LABEL[kind] ? ' ' + LABEL[kind] : ''), x0: c.X[i].v + c.X[i].walk, x1: c.X[i + 1].v - c.X[i + 1].walk, z0: c.Z[j].v + c.Z[j].walk, z1: c.Z[j + 1].v - c.Z[j + 1].walk, seed: 7001 + BLOCKS.length * 977 });
}
for (const p of PADS) BLOCKS.push({ id: BLOCKS.length, pad: p, kind: 'pad:' + p.id, name: p.name, x0: p.x0, z0: p.z0, x1: p.x1, z1: p.z1, y: p.y, seed: 901 + BLOCKS.length * 331 });
for (const b of BLOCKS) { b.cx = (b.x0 + b.x1) / 2; b.cz = (b.z0 + b.z1) / 2; }
export const blockOf = name => BLOCKS.find(b => b.name === name);
const REGIONS2 = [['로키 응애산맥', -3550, 5250, 1050, 1750], ['응애 대협곡', -3600, 9200, 950, 1500], ['응애우드 언덕', -5000, 6000, 700, 700], ['서부 숲', -5700, 4500, 600, 1500], ['응애호', 620, 5250, 380, 270], ['애팔래응애 언덕', 2560, 9050, 640, 1500]];
export function nameAt(x, z) {
	const p = placeAt(x, z); if (p?.deck) return '응애우드 부두'; if (p?.city) { const b = BLOCKS.find(b => b.city === p.id && x > b.x0 - 12 && x < b.x1 + 12 && z > b.z0 - 12 && z < b.z1 + 12); return b?.name || p.name; } if (p) return p.name;
	const r = roadAt(x, z); if (r?.name) return r.name; if (coast(x, z) < 0) return '바다';
	for (const [n, a, b, rx, rz] of REGIONS2) if (Math.hypot((x - a) / rx, (z - b) / rz) < 1) return n;
	return desert(x, z) > .5 ? '응애 사막' : coast(x, z) < 90 ? '바닷가' : '대평원';
}
export { REGIONS2 };
