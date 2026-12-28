// The shape of the land and the street network, as plain data: where roads run, where the water is, how high the ground is.
// No meshes here (regions.js draws it). The old town keeps its coordinates; everything new lies east of it and south of the river.
//
// Streets: RX / RZ are the lines, SEGS says which stretches of them exist. A crossing is a node [i, j]; not every pair is one,
// so never loop over RX x RZ: use NODES, neighbors() and nextNode().
import { inSpace } from './space.js';
import * as L2 from './land2.js';
import * as SE from './seoulland.js'; // the real Seoul in the north; its crossings are the pairs [SE.OFF + k, SE.OFF + k]
import { inSeoul } from './seoulland.js';
export { inSeoul, onLevel, level } from './seoulland.js';
export const ROAD = 5;      // asphalt half width
export const WALK = 8;      // sidewalk outer edge from road centre
export const CURB = .15;
export const WATER_Y = -.45;

const OLD_X = 13, OLD_Z = 9; // the first lines are the old town's full grid
export const RX0 = [...Array.from({ length: OLD_X }, (_, k) => 18 + 56 * k), 1010, 1330, 1530, 1710, 2250]; // the old country's lines
export const RZ0 = [...Array.from({ length: OLD_Z }, (_, k) => 18 + 52 * k), 760, 864, 968, 1072, 1236, 1400];
export const RX = [...RX0], RZ = [...RZ0]; // and the continent's behind them (below)
export const TOWN = { RX: RX.slice(0, OLD_X), RZ: RZ.slice(0, OLD_Z) };
export const inTown = (x, z) => x < 760 && z < 520;

// ---------------------------------------------------------------- streets: [line, from, to] in metres
const X_ROADS = [ // running along x at z = line
	...TOWN.RZ.map(z => [z, 18, 690]),
	[18, 690, 1710], [434, 690, 1710], [226, 1330, 1710],
	[760, 18, 2250], [864, 18, 690], [968, 18, 690], [1072, 18, 2250], [1236, 18, 466], [1400, 18, 1710],
];
const Z_ROADS = [ // running along z at x = line
	...TOWN.RX.map(x => [x, 18, 434]),
	[1330, 18, 434], [1530, 18, 434], [1710, 18, 434],
	[130, -87, 18], [1530, -87, 18], // to Seoul
	[130, 434, 760], [690, 434, 760], [1330, 434, 760], [1710, 434, 760], // the bridges
	[18, 760, 1400], [130, 760, 1072], [242, 760, 1236], [354, 760, 1072], [466, 760, 1400], [578, 760, 1072], [690, 760, 1072],
	[1010, 760, 1400], [1330, 760, 1400], [1530, 760, 1072], [1710, 760, L2.SEAM], [2250, 760, 1072],
];
export const BRIDGES = [130, 690, 1330, 1710].map((x, i) => ({ x, z0: 474, z1: 746, name: ['응애대교', '동작교', '한울대교', '푸른대교'][i] }));
const RISE = 7.5; // deck height over the river
export function bridgeY(z) { const s = v => v * v * (3 - 2 * v), t = Math.min((z - 474) / 92, (746 - z) / 92); return t <= 0 ? 0 : RISE * s(Math.min(1, t)); }

export const SEGS0 = []; // { h: runs along x?, line, a, b }: whole stretches of the old country
for (const [line, a, b] of X_ROADS) SEGS0.push({ h: true, line, a, b });
for (const [line, a, b] of Z_ROADS) SEGS0.push({ h: false, line, a, b });
const links = new Map(), key = (i, j) => i * 1000 + j; // node -> neighbours by direction: +x, -x, +z, -z
export const nodeKey = key;
export const NODES = [];
const has = (h, line, v) => SEGS0.some(s => s.h === h && s.line === line && v >= s.a && v <= s.b);
const node = (i, j) => { if (!links.has(key(i, j))) { NODES.push([i, j]); links.set(key(i, j), [null, null, null, null]); } };
RX0.forEach((x, i) => RZ0.forEach((z, j) => { if (has(true, z, x) && has(false, x, z)) node(i, j); }));
export const NODES0 = [...NODES];
export const SEGS = [...SEGS0];
// ---- the continent (land2.js): highways, country roads and city streets join the same net. A long stretch of highway gets a node every
// few hundred metres where nothing crosses (MID), so that nobody has to look for a street kilometres away
export const MID = new Set(), CITYNODES = [];
{
	const line = (L, v) => { let i = L.indexOf(v); if (i < 0) i = L.push(v) - 1; return i; };
	for (const r of L2.ROADS2) SEGS.push({ h: r.h, line: r.line, a: r.a, b: r.b, big: r.big, two: true });
	for (const c of L2.CITIES) {
		for (const z of c.Z) if (!z.big) SEGS.push({ h: true, line: z.v, a: c.X[0].v, b: c.X.at(-1).v, two: true });
		for (const x of c.X) if (!x.big) SEGS.push({ h: false, line: x.v, a: c.Z[0].v, b: c.Z.at(-1).v, two: true });
		for (const x of c.X) for (const z of c.Z) { const n = [line(RX, x.v), line(RZ, z.v)]; node(...n); if (!c.bare) CITYNODES.push(n); }
	}
	for (const r of L2.ROADS2) {
		const at = r.h ? RX : RZ, on = L2.CITIES.flatMap(c => (r.h ? c.cz : c.cx) === r.line || !r.big && (r.h ? c.Z : c.X).some(q => q.v === r.line) ? (r.h ? c.X : c.Z).map(q => q.v) : []).filter(v => v >= r.a && v <= r.b);
		for (const o of L2.ROADS2) if (o.h !== r.h && r.line >= o.a && r.line <= o.b && o.line >= r.a && o.line <= r.b) { on.push(o.line); node(...(r.h ? [line(RX, o.line), line(RZ, r.line)] : [line(RX, r.line), line(RZ, o.line)])); }
		const mid = v => { const n = r.h ? [line(RX, v), line(RZ, r.line)] : [line(RX, r.line), line(RZ, v)]; node(...n); MID.add(key(...n)); };
		if (!r.big) mid(on.includes(r.a) ? r.b : r.a);
		if (r.a === L2.SEAM) mid(r.a);
		for (let v = Math.ceil(r.a / 400) * 400; v <= r.b; v += 400) if (v > r.a + 150 && v > Math.min(...on) && v < Math.max(...on) || v > r.a + 150 && r.a === L2.SEAM && v < Math.min(...on)) if (!on.some(q => Math.abs(q - v) < 150)) mid(v);
	}
}
for (const s of SEGS) {
	const on = NODES.filter(([i, j]) => s.h ? RZ[j] === s.line && RX[i] >= s.a && RX[i] <= s.b : RX[i] === s.line && RZ[j] >= s.a && RZ[j] <= s.b).sort((p, q) => s.h ? RX[p[0]] - RX[q[0]] : RZ[p[1]] - RZ[q[1]]);
	for (let n = 1; n < on.length; n++) { const p = on[n - 1], q = on[n], d = s.h ? 0 : 2; links.get(key(...p))[d] = q; links.get(key(...q))[d + 1] = p; }
}
export const isNode = (i, j) => links.has(key(i, j));
export const nextNode = (i, j, d) => links.get(key(i, j))?.[d] || null; // d: 0 = +x, 1 = -x, 2 = +z, 3 = -z
const gates = new Map(); // crossings of the old town with a street to Seoul
export const neighbors = (i, j) => { if (i >= SE.OFF) return SE.around([i, j]); const l = (links.get(key(i, j)) || []).filter(Boolean), g = gates.size && gates.get(key(i, j)); if (g) l.push(g); return l; };
export function nearestNode(x, z) { if (inSeoul(x, z)) return SE.nearest(x, z); let b = NODES[0], bd = Infinity; for (const n of NODES) { const d = (RX[n[0]] - x) ** 2 + (RZ[n[1]] - z) ** 2; if (d < bd) { bd = d; b = n; } } return [b[0], b[1]]; }
// closest point on a street and the crossings at both ends: { x, z, d, ends: [[i, j, dir towards it], ...] }
export const EDGES = [];
for (const [i, j] of NODES) for (const d of [0, 2]) { const n = nextNode(i, j, d); if (n) EDGES.push({ a: [i, j], b: n, h: d === 0, x0: RX[i], z0: RZ[j], x1: RX[n[0]], z1: RZ[n[1]] }); }
for (const e of EDGES) { e.big = e.z0 >= L2.SEAM && SEGS.some(s => s.big && s.h === e.h && s.line === (e.h ? e.z0 : e.x0) && (e.h ? e.x0 : e.z0) >= s.a); e.len = e.x1 - e.x0 + e.z1 - e.z0; }
const bigEdges = new Set(EDGES.filter(e => e.big).flatMap(e => [key(...e.a) * 1e6 + key(...e.b), key(...e.b) * 1e6 + key(...e.a)]));
export const isHighway = (a, b) => a[0] >= SE.OFF ? b[0] >= SE.OFF && SE.wayPoints(a, b).c <= 1 : b[0] < SE.OFF && bigEdges.has(key(...a) * 1e6 + key(...b)); // between two neighbouring nodes
// how far right of the middle to drive between two nodes; hold: somebody turning in keeps to the outer lane
export const laneFor = (a, b, rand, hold = false, bus = false) => a[0] >= SE.OFF && b[0] >= SE.OFF ? laneIn(SE.wayPoints(a, b), rand, hold, bus) : isHighway(a, b) ? hold || rand() < .5 ? 6.3 : 2.7 : 2.5;
function laneIn(w, rand, hold, bus) { // Seoul: any of the lanes in this direction
	const n = Math.max(1, w.one ? w.lanes || 1 : Math.floor((w.lanes || 2) / 2)), own = w.bus && n > 2, k = own && bus ? 0 : hold ? n - 1 : own ? Math.min(n - 1, 1 + (rand() * (n - 1) | 0)) : Math.min(n - 1, rand() * n | 0); // the inner lane may be for buses only
	return w.one ? n === 1 ? 0 : -w.hw + (k + .5) * w.hw * 2 / n : w.hw < 2.5 ? w.hw * .3 : (k + .5) * w.hw / n;
}
export const straightOn = (a, b, opts) => opts.find(o => Math.sign(RX[o[0]] - RX[b[0]]) === Math.sign(RX[b[0]] - RX[a[0]]) && Math.sign(RZ[o[1]] - RZ[b[1]]) === Math.sign(RZ[b[1]] - RZ[a[1]]));
export const isMid = n => n[0] >= SE.OFF ? !SE.N.sig[n[0] - SE.OFF] && neighbors(...n).length < 3 : MID.has(key(...n)); // nothing crosses here: no lights, no slowing down
export const hasLights = n => n[0] < SE.OFF || SE.N.sig[n[0] - SE.OFF] > 0; // traffic lights at this crossing? (a crossing where nothing crosses has none either: isMid)
export function onStreet(x, z) {
	if (inSeoul(x, z)) { let bd = 1e9, bi = -1, bt = 0; for (const e of SE.edgesNear(x, z, 120)) if (SE.E.c[e] < 7 && !(SE.E.f[e] & SE.F.TUNNEL)) for (let i = SE.E.p0[e]; i < SE.E.p0[e + 1] - 1; i++) { const ax = SE.P.x[i], az = SE.P.z[i], dx = SE.P.x[i + 1] - ax, dz = SE.P.z[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2; if (d < bd) { bd = d; bi = i; bt = t; } }
		if (bi >= 0) { const e = SE.P.e[bi], dx = SE.P.x[bi + 1] - SE.P.x[bi], dz = SE.P.z[bi + 1] - SE.P.z[bi], h = Math.abs(dx) > Math.abs(dz); return { x: SE.P.x[bi] + dx * bt, z: SE.P.z[bi] + dz * bt, d: Math.sqrt(bd), ends: [[...SE.pair(SE.E.a[e]), h ? dx > 0 ? 1 : 0 : dz > 0 ? 3 : 2], [...SE.pair(SE.E.b[e]), h ? dx > 0 ? 0 : 1 : dz > 0 ? 2 : 3]], e: edgeObj(e) }; } }
	let best = null, bd = Infinity;
	for (const e of EDGES) { const cx = Math.max(e.x0, Math.min(e.x1, x)), cz = Math.max(e.z0, Math.min(e.z1, z)), d = (cx - x) ** 2 + (cz - z) ** 2; if (d < bd) { bd = d; best = { x: cx, z: cz, ends: [[...e.a, e.h ? 1 : 3], [...e.b, e.h ? 0 : 2]], e }; } }
	return best;
}
// which neighbour of a crossing leads to a place by the shortest drive: distances from the goal are worked out once per goal
const fields = new Map();
export function wayTo(x, z) {
	const g = nearestNode(x, z), id = key(...g); let D = fields.get(id); if (D) return D;
	D = new Map([[id, 0]]); const open = [g];
	while (open.length) { const n = open.shift(), d = D.get(key(...n)); for (const o of neighbors(...n)) { if (o[0] >= SE.OFF) continue; /* not through the gates into all of Seoul */ const e = d + Math.abs(RX[o[0]] - RX[n[0]]) + Math.abs(RZ[o[1]] - RZ[n[1]]), k = key(...o); if (!(D.get(k) <= e)) { D.set(k, e); open.push(o); } } }
	if (fields.size > 40) fields.clear(); fields.set(id, D); return D;
}
const byMetres = (from, x, z, opts) => opts.reduce((b, o) => Math.hypot(RX[o[0]] - x, RZ[o[1]] - z) < Math.hypot(RX[b[0]] - x, RZ[b[1]] - z) ? o : b, opts[0]);
export function nextHop(from, x, z, opts = neighbors(...from)) { // opts: the crossings one may drive to from here
	if (!opts.length) return from; const there = inSeoul(x, z), here = from[0] >= SE.OFF;
	if (here || there) { // between the two countries there are only the gates
		if (here && !there) { const g = opts.find(o => o[0] < SE.OFF); if (g) return g; const G = [...SE.GATES.keys()].reduce((b, k) => Math.abs(SE.N.x[k] - x) < Math.abs(SE.N.x[b] - x) ? k : b, [...SE.GATES.keys()][0]); return G === undefined ? byMetres(from, x, z, opts) : SE.hop(from, SE.N.x[G], SE.N.z[G], opts); }
		if (!here) { const g = opts.find(o => o[0] >= SE.OFF); if (g) return g; const G = [...SE.GATES.values()].reduce((b, n) => !b || Math.abs(RX[n[0]] - x) < Math.abs(RX[b[0]] - x) ? n : b, null); if (!G) return byMetres(from, x, z, opts); x = RX[G[0]]; z = RZ[G[1]]; }
		else return SE.hop(from, x, z, opts);
	}
	const D = wayTo(x, z), w = o => (D.get(key(...o)) ?? 1e9) + Math.abs(RX[o[0]] - RX[from[0]]) + Math.abs(RZ[o[1]] - RZ[from[1]]); return opts.reduce((b, o) => w(o) < w(b) ? o : b);
}
// crossings and stretches of street round a place, in either country
export const edgeObj = e => { const E = SE.E, a = E.a[e], b = E.b[e]; return { a: SE.pair(a), b: SE.pair(b), h: Math.abs(RX[SE.OFF + a] - RX[SE.OFF + b]) > Math.abs(RZ[SE.OFF + a] - RZ[SE.OFF + b]), x0: Math.min(RX[SE.OFF + a], RX[SE.OFF + b]), x1: Math.max(RX[SE.OFF + a], RX[SE.OFF + b]), z0: Math.min(RZ[SE.OFF + a], RZ[SE.OFF + b]), z1: Math.max(RZ[SE.OFF + a], RZ[SE.OFF + b]), len: E.len[e], big: E.c[e] <= 1, k: e }; };
export function nodesNear(x, z, r) { const out = []; if (z - r < SE.S.z1 && SE.S.ready) { const seen = new Set(); for (const e of SE.edgesNear(x, z, r)) if (SE.E.c[e] < 7 && !(SE.E.f[e] & SE.F.TUNNEL)) for (const k of [SE.E.a[e], SE.E.b[e]]) if (!seen.has(k)) { seen.add(k); if ((SE.N.x[k] - x) ** 2 + (SE.N.z[k] - z) ** 2 < r * r) out.push(SE.pair(k)); } } if (z + r > SE.S.z1 && x > -8000) for (const n of NODES) if ((RX[n[0]] - x) ** 2 + (RZ[n[1]] - z) ** 2 < r * r) out.push(n); return out; }
export function edgesNear(x, z, r, cls = 6) { const out = []; if (z - r < SE.S.z1 && SE.S.ready) for (const e of SE.edgesNear(x, z, r)) if (SE.E.c[e] <= cls) { const o = edgeObj(e); if (Math.hypot(Math.max(o.x0 - x, 0, x - o.x1), Math.max(o.z0 - z, 0, z - o.z1)) < r) out.push(o); } if (z + r > SE.S.z1 && x > -8000) for (const e of EDGES) if (Math.hypot(Math.max(e.x0 - x, 0, x - e.x1), Math.max(e.z0 - z, 0, z - e.z1)) < r) out.push(e); return out; }
export function joinSeoul() { // after seoulland.js has read its files
	if (!SE.S.ready || RX.n0) return; RX.n0 = RX.length; RZ.n0 = RZ.length; for (let i = RX.length; i < SE.OFF; i++) RX.push(NaN); for (let i = RZ.length; i < SE.OFF; i++) RZ.push(NaN); for (let k = 0; k < SE.N.n; k++) { RX.push(SE.N.x[k]); RZ.push(SE.N.z[k]); }
	for (let k = 0; k < SE.N.n; k++) if (SE.N.z[k] > SE.S.z1 - 1) { const n = nearestOld(SE.N.x[k], 18); if (n) { SE.GATES.set(k, n); gates.set(key(...n), SE.pair(k)); } }
}
const nearestOld = (x, z) => NODES.find(([i, j]) => Math.abs(RX[i] - x) < 1 && Math.abs(RZ[j] - z) < 1);
export const nearestLine = (L, v) => { let b = 0; for (let i = 1, n = L.n0 || L.length; i < n; i++) if (Math.abs(L[i] - v) < Math.abs(L[b] - v)) b = i; return b; };

// ---------------------------------------------------------------- land
export const OLD = { x0: -520, z0: -140, x1: 3480, z1: L2.SEAM }; // the old country with some sea round it
export const MAP = { x0: Math.min(L2.BOX2.x0, SE.S.x0), z0: SE.S.z0, x1: Math.max(L2.BOX2.x1, SE.S.x1), z1: L2.BOX2.z1 }; // everything
export const south = (x, z) => z >= L2.SEAM && x < 5000; // where land2.js answers
export const NORTH = { x0: -87, z0: -87, x1: 3420, z1: 487 }, SOUTH = { x0: -87, z0: 726, x1: 2600, z1: 1940 };
export const BEACH = 26;
export const WARBASE = [2592, -72, 3412, 426]; // the great extension of the army base (warbase.js), beyond the training hills: x0, z0, x1, z1
// uneven ground: a grid of heights that is both drawn and walked on. type 'hill' stands on the land, 'lake' is dug into it, 'isle' rises out of the sea
export const PATCHES = [];
const noise = (() => { // smooth value noise, the same on every machine
	const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }, s = t => t * t * (3 - 2 * t);
	const n = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = s(x - i), v = s(y - j); return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
	return (x, y) => n(x, y) * .55 + n(x * 2.1 + 7, y * 2.1) * .3 + n(x * 4.3, y * 4.3 + 3) * .15;
})();
export const landNoise = noise;
const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
function patch(p, f) {
	const nx = Math.round((p.x1 - p.x0) / p.step), nz = Math.round((p.z1 - p.z0) / p.step);
	Object.assign(p, { nx, nz, h: new Float32Array((nx + 1) * (nz + 1)) });
	for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) p.h[j * (nx + 1) + i] = f(p.x0 + i * p.step, p.z0 + j * p.step);
	PATCHES.push(p); return p;
}
// the same two triangles per cell as the mesh
export function patchY(p, x, z) {
	const u = Math.max(0, Math.min(p.nx - 1e-4, (x - p.x0) / p.step)), v = Math.max(0, Math.min(p.nz - 1e-4, (z - p.z0) / p.step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, W = p.nx + 1, k = j * W + i;
	const h00 = p.h[k], h10 = p.h[k + 1], h01 = p.h[k + W], h11 = p.h[k + W + 1];
	return a + b <= 1 ? h00 + (h10 - h00) * a + (h01 - h00) * b : h11 + (h01 - h11) * (1 - a) + (h10 - h11) * (1 - b);
}
const edge = (p, x, z, w) => smooth(Math.min(x - p.x0, p.x1 - x, z - p.z0, p.z1 - z) / w); // 0 on the rim, so the patch meets the flat land

// 응애산: a wooded mountain with a road winding up to the tower. The road is cut into the slope.
export const TOWER = { x: 1030, z: 214, y: 0 };
{
	const p = { id: 'mount', type: 'hill', name: '응애산', x0: 748, z0: 32, x1: 1318, z1: 416, step: 6 };
	const raw = (x, z) => { const r = Math.hypot((x - TOWER.x) / 1.35, z - TOWER.z) / 186; return edge(p, x, z, 60) * (112 * Math.pow(Math.max(0, 1 - r), 1.25) + 16 * noise(x / 46, z / 46) + 14 * Math.max(0, noise(x / 95 + 9, z / 95) - .4)); };
	// climbs from the river road in the south, round the mountain, up to the flat top
	const path = []; const turns = 1.75, a0 = Math.PI / 2;
	path.push([1030, 428], [1030, 404]);
	for (let k = 0; k <= 110; k++) { const t = k / 110, a = a0 + t * turns * Math.PI * 2, R = 168 - 142 * Math.pow(t, .92); path.push([TOWER.x + Math.cos(a) * R * 1.35, TOWER.z + Math.sin(a) * R]); }
	const L = [0]; for (let i = 1; i < path.length; i++) L.push(L[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
	const top = 104, len = L.at(-1); TOWER.y = top;
	p.path = path.map(([x, z], i) => [x, z, CURB + top * smooth(L[i] / len * .94 + .03) * (i < 2 ? 0 : 1)]);
	// height of the road: as steep as needed, but the same all the way
	p.path.forEach((q, i) => { q[2] = i < 2 ? CURB : CURB + top * Math.pow((L[i] - L[1]) / (len - L[1]), 1.02); });
	p.near = (x, z) => { let bd = 1e9, y = 0; for (let i = 1; i < p.path.length; i++) { const a = p.path[i - 1], b = p.path[i], dx = b[0] - a[0], dz = b[1] - a[1], t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz))), d = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (d < bd) { bd = d; y = a[2] + (b[2] - a[2]) * t; } } return [bd, y]; };
	patch(p, (x, z) => {
		const flat = smooth((52 - Math.hypot((x - TOWER.x) / 1.15, z - TOWER.z)) / 22), y = CURB + raw(x, z) * (1 - flat) + top * flat, [d, ry] = p.near(x, z);
		return edge(p, x, z, 7) > .99 || Math.abs(x - 1030) < 14 ? y + (ry - y) * smooth((19 - d) / 9) * (1 - flat) : CURB + (y - CURB) * edge(p, x, z, 7);
	});
	p.ledge = y => y; TOWER.y = patchY(p, TOWER.x, TOWER.z);
}
// 관악 바위산 in the far south-east, and the army's training hills
{
	const p = { id: 'rock', type: 'hill', name: '큰바위산', x0: 1724, z0: 1092, x1: 2588, z1: 1916, step: 9 };
	patch(p, (x, z) => { const e = edge(p, x, z, 120), n = noise(x / 150 + 3, z / 150), ridge = 1 - Math.abs(noise(x / 210 + 20, z / 210) * 2 - 1); return CURB + e * (150 * Math.pow(ridge, 3) * (.35 + n) + 34 * n + 9 * noise(x / 26, z / 26)); });
	const q = { id: 'drill', type: 'hill', name: '훈련장', x0: 2260, z0: -68, x1: 2584, z1: 424, step: 6 };
	patch(q, (x, z) => { const e = edge(q, x, z, 46), n = noise(x / 60 + 40, z / 60); let y = 30 * Math.max(0, n - .32) + 3 * noise(x / 17, z / 17); for (const [cx, cz, r] of [[2350, 60, 13], [2420, 150, 17], [2330, 250, 12], [2480, 310, 15], [2400, 350, 10]]) { const d = Math.hypot(x - cx, z - cz) / r; if (d < 1.5) y += d < 1 ? -4.5 * (1 - d * d) : 1.6 * (1.5 - d); } return CURB + e * Math.max(0, y) * smooth((Math.abs(z - 226) - 9) / 17); }); // level where the road to the space command runs through
}
// 호수공원
export const LAKE = { x: 1620, z: 330, rx: 58, rz: 72 };
patch({ id: 'lake', type: 'lake', name: '호수공원', x0: 1540, z0: 236, x1: 1702, z1: 424, step: 4 }, (x, z) => { const r = Math.hypot((x - LAKE.x) / LAKE.rx, (z - LAKE.z) / LAKE.rz) + (noise(x / 22, z / 22) - .5) * .28; return r > 1.15 ? CURB : CURB - 2.6 * smooth((1.15 - r) / .3); });
// the cannibals' island, very small, in the western sea
export const ISLE = { x: -400, z: 250, r: 40 };
patch({ id: 'isle', type: 'isle', name: '식인종 섬', x0: -466, z0: 184, x1: -334, z1: 316, step: 4 }, (x, z) => { const r = Math.hypot(x - ISLE.x, z - ISLE.z) / ISLE.r + (noise(x / 16 + 5, z / 16) - .5) * .35; return r > 1.45 ? -3 : -3 + 3.9 * smooth((1.45 - r) / .55) + 2.6 * smooth((.62 - Math.hypot(x - ISLE.x - 10, z - ISLE.z + 14) / ISLE.r) / .5); });

// ---------------------------------------------------------------- what the ground is, one value per square metre
export const SURF = { WATER: 0, LOW: 1, ROAD: 2, LAND: 3, BRIDGE: 4, PIER: 5, WALK: 6, PATCH: 7 };
const W = OLD.x1 - OLD.x0, H = OLD.z1 - OLD.z0, G = new Uint8Array(W * H);
function fill(x0, z0, x1, z1, v) { x0 = Math.max(0, Math.round(x0 - OLD.x0)); x1 = Math.min(W, Math.round(x1 - OLD.x0)); for (let z = Math.max(0, Math.round(z0 - OLD.z0)); z < Math.min(H, Math.round(z1 - OLD.z0)); z++) G.fill(v, z * W + x0, z * W + x1); }
for (const R of [NORTH, SOUTH]) { fill(R.x0 - BEACH - 8, R.z0 - BEACH - 8, R.x1 + BEACH + 8, R.z1 + BEACH + 8, SURF.LOW); fill(R.x0 + 2, R.z0 + 2, R.x1 - 2, R.z1 - 2, SURF.LAND); }
fill(NORTH.x0, NORTH.z0, 748, NORTH.z1, SURF.LOW); fill(-17, -17, 725, 469, SURF.LAND); // the old town and its green belt
fill(690, -17, 748, 469, SURF.LAND); fill(1640, 1930, 1780, 2010, SURF.LAND); // the last strip is the way to the continent
for (const p of PATCHES) fill(p.x0, p.z0, p.x1, p.z1, SURF.PATCH);
const old = s => s.line <= (s.h ? 434 : 690) && s.b <= 690 && s.a === 18 && (s.h ? s.line <= 434 : s.b <= 434);
const span = (s, w, e, v) => { if (old(s)) e = 35; if (s.h) fill(s.a - e, s.line - w, s.b + e, s.line + w, v); else fill(s.line - w, s.a - e, s.line + w, s.b + e, v); };
for (const s of SEGS0) span(s, WALK, WALK, SURF.WALK);
for (const s of SEGS0) span(s, ROAD, ROAD, SURF.ROAD);
for (const b of BRIDGES) {
	fill(b.x - WALK + 1, b.z0, b.x + WALK - 1, b.z1, SURF.BRIDGE);
	for (let z = b.z0; z < b.z1; z++) { const v = G[(z - OLD.z0) * W + b.x + WALK + 6 - OLD.x0]; for (const x of [b.x - WALK, b.x + WALK - 1]) G[(z - OLD.z0) * W + x - OLD.x0] = v; } // no pavement in the air beside the deck
}
export function setPier(x0, z0, x1, z1) { fill(x0, z0, x1, z1, SURF.PIER); }
function surf2(x, z) {
	if (!L2.inside2(x, z)) return SURF.WATER; const p = L2.placeAt(x, z); if (p?.deck) return SURF.PIER;
	if (p?.city) { let w = SURF.LAND; for (const l of p.X) { const d = Math.abs(x - l.v); if (d < l.walk && z > p.Z[0].v - l.walk && z < p.Z.at(-1).v + l.walk || l.big && d < l.hw) { if (d < l.hw) return SURF.ROAD; w = SURF.WALK; } } for (const l of p.Z) { const d = Math.abs(z - l.v); if (d < l.walk && x > p.X[0].v - l.walk && x < p.X.at(-1).v + l.walk || l.big && d < l.hw) { if (d < l.hw) return SURF.ROAD; w = SURF.WALK; } } return p.bare && w === SURF.WALK ? SURF.LAND : w; }
	if (p) return SURF.LAND; const r = L2.roadAt(x, z); if (r) { const d = Math.abs(r.h ? z - r.line : x - r.line); return d < r.hw || L2.ROADS2.some(o => o.h !== r.h && Math.abs(o.h ? z - o.line : x - o.line) < o.hw && (o.h ? x : z) > o.a && (o.h ? x : z) < o.b) ? SURF.ROAD : SURF.PATCH; }
	return L2.coast(x, z) < -45 ? SURF.WATER : SURF.PATCH;
}
function ground2(x, z) {
	if (!L2.inside2(x, z)) return 0; const p = L2.placeAt(x, z);
	if (p?.deck) return CURB; if (p?.city) return surf2(x, z) === SURF.ROAD ? 0 : CURB; if (p) return p.y + CURB;
	const r = L2.roadAt(x, z); if (r) return road2(r, x, z);
	return patchY(L2.tileAt(x, z), x, z);
}
export const road2 = (r, x, z) => { const o = Math.abs(r.h ? z - r.line : x - r.line), y = L2.roadY(r, r.h ? x : z); return o < r.hw ? y : y + CURB * Math.min(1, (o - r.hw) / 2); }; // a highway in the open country, with its shoulder
export const surf = (x, z) => { if (inSpace(x)) return SURF.ROAD; if (inSeoul(x, z)) { const q = SE.at(x, z); return q.road ? SURF.ROAD : q.walk ? SURF.WALK : SURF.PATCH; } if (south(x, z)) return surf2(x, z); const i = Math.floor(x - OLD.x0), j = Math.floor(z - OLD.z0); return i < 0 || j < 0 || i >= W || j >= H ? 0 : G[j * W + i]; };
// true on land, bridges and piers; false over water. Lake and island shores follow their real outline
export function isLand(x, z) { const s = surf(x, z); return s === SURF.PATCH ? groundY(x, z) > WATER_Y : s !== SURF.WATER; }
// for boats and low flying: open water also runs under the bridges
export const shoreAt = (x, z) => surf(x, z) !== SURF.BRIDGE && isLand(x, z);
export const groundUnder = (x, z, y) => { if (inSeoul(x, z)) return SE.groundAt(x, z, y); const g = groundY(x, z); return g > 1 && y < g - 1.6 && surf(x, z) === SURF.BRIDGE ? WATER_Y : g; };
export const patchAt = (x, z) => inSeoul(x, z) ? null : south(x, z) ? L2.tileAt(x, z) : PATCHES.find(p => x >= p.x0 && x < p.x1 && z >= p.z0 && z < p.z1);
export const walkable = (x, z) => { const s = surf(x, z); return s === SURF.WALK || s === SURF.ROAD || s === SURF.BRIDGE; };
// what destruction does to the ground (ruin.js): craters lower it, heaps of rubble raise it. Entries: { x0, z0, x1, z1, f(x, z) -> metres }
const R16 = 16, rKey = (i, j) => (i + 50000) * 100000 + j + 50000;
export const relief = {
	n: 0, cells: new Map(),
	each(o, f) { for (let i = Math.floor(o.x0 / R16); i <= Math.floor(o.x1 / R16); i++) for (let j = Math.floor(o.z0 / R16); j <= Math.floor(o.z1 / R16); j++) f(rKey(i, j)); },
	add(o) { this.n++; this.each(o, k => { if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(o); }); },
	drop(o) { this.n--; this.each(o, k => { const l = this.cells.get(k), i = l ? l.indexOf(o) : -1; if (i >= 0) l.splice(i, 1); if (l && !l.length) this.cells.delete(k); }); },
	at(x, z) { const l = this.cells.get(rKey(Math.floor(x / R16), Math.floor(z / R16))); if (!l) return 0; let up = 0, down = 0; for (const o of l) { if (x < o.x0 || x > o.x1 || z < o.z0 || z > o.z1) continue; const y = o.f(x, z); if (y > up) up = y; else if (y < down) down = y; } return up + down; },
	touches(x0, z0, x1, z1) { if (!this.n) return false; for (const l of this.cells.values()) for (const o of l) if (x1 > o.x0 && x0 < o.x1 && z1 > o.z0 && z0 < o.z1) return true; return false; },
};
export const groundY = (x, z) => relief.n ? baseY(x, z) + relief.at(x, z) : baseY(x, z);
// the ground as it was built
export const indoor = { y: null }; // (x, z) => height of the floor, or null: a room that stands open in its building (doors.js)
export function baseY(x, z) {
	if (indoor.y) { const y = indoor.y(x, z); if (y !== null) return y; }
	if (inSeoul(x, z)) return SE.at(x, z).y;
	if (south(x, z) && !inSpace(x)) return ground2(x, z);
	switch (surf(x, z)) {
		case SURF.LAND: case SURF.WALK: return CURB;
		case SURF.BRIDGE: return bridgeY(z) + (Math.abs(x - BRIDGES[0].x) > ROAD && Math.abs(x - BRIDGES[1].x) > ROAD && Math.abs(x - BRIDGES[2].x) > ROAD && Math.abs(x - BRIDGES[3].x) > ROAD ? CURB : 0);
		case SURF.PIER: return 0;
		case SURF.PATCH: { const p = patchAt(x, z), y = patchY(p, x, z); return y; }
		default: return 0;
	}
}
// is there anything but flat ground between two points? (for bullets and the camera)
export const uneven = (x0, z0, x1, z1) => { if (inSeoul(x0, z0) || inSeoul(x1, z1)) return true; if (Math.max(z0, z1) >= L2.SEAM) { const p = L2.placeAt(x0, z0); if (!(p?.city && p === L2.placeAt(x1, z1))) return true; } const a = Math.min(x0, x1), b = Math.max(x0, x1), c = Math.min(z0, z1), d = Math.max(z0, z1); return relief.touches(a, c, b, d) || PATCHES.some(p => b > p.x0 && a < p.x1 && d > p.z0 && c < p.z1) || BRIDGES.some(q => b > q.x - 8 && a < q.x + 8 && d > q.z0 && c < q.z1); };

// metres to the nearest water, in steps of 8 m: 0 on the water, negative values don't exist
const S8 = 8, dw = Math.ceil(W / S8), dh = Math.ceil(H / S8), D = new Uint16Array(dw * dh).fill(9999);
{
	for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) if (!isLand(OLD.x0 + i * S8 + 4, OLD.z0 + j * S8 + 4)) D[j * dw + i] = 0;
	const at = (i, j) => i < 0 || j < 0 || i >= dw || j >= dh ? 0 : D[j * dw + i];
	for (let j = 0; j < dh; j++) for (let i = 0; i < dw; i++) D[j * dw + i] = Math.min(D[j * dw + i], at(i - 1, j) + 8, at(i, j - 1) + 8, at(i - 1, j - 1) + 11, at(i + 1, j - 1) + 11);
	for (let j = dh - 1; j >= 0; j--) for (let i = dw - 1; i >= 0; i--) D[j * dw + i] = Math.min(D[j * dw + i], at(i + 1, j) + 8, at(i, j + 1) + 8, at(i + 1, j + 1) + 11, at(i - 1, j + 1) + 11);
}
export const shoreDist = (x, z) => { if (inSeoul(x, z)) { const y = SE.terrain(x, z); return y < WATER_Y ? 0 : SE.S.ready ? Math.min(400, 4 + y * 9) : 0; } if (south(x, z)) { const p = L2.coast(x, z); return p > 0 && surf2(x, z) !== SURF.PIER ? p : 0; } const i = Math.floor((x - OLD.x0) / S8), j = Math.floor((z - OLD.z0) / S8); return i < 0 || j < 0 || i >= dw || j >= dh ? 0 : D[j * dw + i]; };
// the closest dry spot, for someone who ended up in the water
export function toLand(x, z) { if (isLand(x, z)) return [x, z]; for (let r = 4; r < 3000; r += r < 80 ? 4 : 16) for (let k = 0; k < 24; k++) { const a = k / 24 * 6.283, q = x + Math.cos(a) * r, w = z + Math.sin(a) * r; if (isLand(q, w)) return [q + Math.cos(a) * 3, w + Math.sin(a) * 3]; } return [38, 65]; }

// ---------------------------------------------------------------- new blocks between the streets: [kind, name, x0, z0, x1, z1]
export const DISTRICTS = [
	['mountain', '응애산', 733, 26, 1322, 426],
	['palace', '응애궁', 1338, 26, 1522, 218], ['hanok', '한옥마을', 1338, 234, 1522, 426],
	['campus', '응애대학교', 1538, 26, 1702, 218], ['lakepark', '호수공원', 1538, 234, 1702, 426],
	['army', '육군 응애부대', 1718, -72, 2250, 426], ['drill', '훈련장', 2250, -72, 2592, 426], ['warbase', '우주사령부', ...WARBASE],
	['theme', '응애랜드', 698, 768, 1002, 1064], ['cargo', '컨테이너 터미널', 1018, 768, 1322, 1064],
	['paddy', '황금 들녘', 1338, 768, 1522, 1064], ['farmland', '푸른 과수원', 1538, 768, 1702, 1064], ['village', '시골 마을', 1718, 768, 2242, 1064],
	['newtown', '신도시 1단지', 26, 1080, 234, 1228], ['newtown', '신도시 2단지', 250, 1080, 458, 1228], ['golf', '응애 골프장', 26, 1244, 458, 1392],
	['circuit', '응애 서킷', 474, 1080, 1002, 1392], ['wind', '바람 언덕', 1018, 1080, 1322, 1392], ['ranch', '초원 목장', 1338, 1080, 1702, 1392],
	['airport', '응애국제공항', -60, 1408, 1330, 1920], ['forest', '깊은 숲', 1338, 1408, 1698, 1920], ['rock', '큰바위산', 1718, 1080, 2592, 1920],
	['island', '식인종 섬', -466, 184, -334, 316],
];
const GN = [['tower', '강남대로'], ['plaza2', '강남 광장'], ['tower', '테헤란 거리'], ['mall2', '응애몰'], ['tower', '강남대로'], ['tower', '금융 타운'],
	['newtown', '한강 아파트'], ['tower', '강남대로'], ['central', '도심 숲 공원'], ['tower', '테헤란 거리'], ['gas2', '주유소 거리'], ['newtown', '강변 아파트'],
	['villas', '빌라촌'], ['tower', '벤처 타운'], ['tower', '강남대로'], ['villas', '카페 골목'], ['newtown', '그린 아파트'], ['tower', '금융 타운']];
for (let j = 0; j < 3; j++) for (let i = 0; i < 6; i++) DISTRICTS.push([...GN[j * 6 + i], 26 + 112 * i, 768 + 104 * j, 122 + 112 * i, 856 + 104 * j]);
export const districtAt = (x, z) => south(x, z) || inSeoul(x, z) ? null : DISTRICTS.find(q => x >= q[2] - 8 && x < q[4] + 8 && z >= q[3] - 8 && z < q[5] + 8);

// 지하철 1호선: street entrance of every station, in order
export const STATIONS = [
	{ name: '군부대앞', x: 1700, z: 238 }, { name: '궁궐', x: 1340, z: 205 }, { name: '응애산입구', x: 1052, z: 445 }, { name: '시청', x: 0, z: 0, near: [540, 226] }, { name: '중앙시장', x: 0, z: 0, near: [150, 110] },
	{ name: '강남', x: 258, z: 780 }, { name: '응애랜드', x: 992, z: 905 }, { name: '서킷', x: 482, z: 1240 }, { name: '국제공항', x: 640, z: 1412 },
];

// the streets people walk along around a place: numbers of the lines (RX, RZ) and the pavements beside them (LX, LZ)
const beside = L => L.flatMap(v => [v - ROAD - 1.6, v + ROAD + 1.6]), HOME = { RX: RX0, RZ: RZ0, LX: beside(RX0), LZ: beside(RZ0) };
let lastAt = null;
export function streetsAt(x, z) {
	if (z < L2.SEAM || inSpace(x) || x > 5000) return HOME; if (lastAt && x > lastAt.x0 && x < lastAt.x1 && z > lastAt.z0 && z < lastAt.z1) return lastAt;
	let b = null, bd = 1e9; for (const c of L2.CITIES) if (!c.bare) { const d = Math.max(c.x0 - x, x - c.x1, c.z0 - z, z - c.z1); if (d < bd) { bd = d; b = c; } } return lastAt = b;
}
export const cityNode = (x, z) => { if (inSeoul(x, z)) return SE.nearest(x, z, 6); let b = null, bd = 1e12; for (const n of (z < L2.SEAM ? NODES0 : CITYNODES)) { const d = (RX[n[0]] - x) ** 2 + (RZ[n[1]] - z) ** 2; if (d < bd && !(z >= L2.SEAM && (isBig(n)))) { bd = d; b = n; } } return [...b]; };
const isBig = n => L2.HIGHWAYS.some(([h, line]) => line === (h ? RZ[n[1]] : RX[n[0]]));
