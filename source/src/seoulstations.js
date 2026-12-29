// The subway stations of Seoul from the inside, each laid out from what the map knows about it: the lines and the way they run, whether
// they are in a tunnel or in the open there, and every exit with its number and its side of the street.
//   layStation(st)   the plan: concourse, gates, a stair for every exit, a platform for every line, in the manner of seoulplans.js (a Site)
//   createStations   the station the player is in or next to: built on the way in, trains on a clock, riding to the next one, tickets
// A station lies deep below its street (seoulland.js: under). On the way down one goes from the shelter to the foot of the stairs.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { Site, minus, boardGeo, kitOf } from './seoulhalls.js';
import { slab, box, cyl, place, openSurfaces, addMat } from './roomkit.js';
import { AISLES, row, photo } from './goods.js';
import { PIECES } from './pieces.js';
import { linesAt, exitPose } from './metronet.js';
import { canvasTexture } from './tex.js';
import { did } from './daily.js';
import * as MD from './models.js';
import * as AS from './assets.js';

addMat('stceil', () => Object.assign(new THREE.MeshStandardMaterial({ color: 0xf2f2ef, emissive: 0xf4f6f8, emissiveIntensity: .34, roughness: .9 }), { name: 'hall:stceil' }));
const PI = Math.PI, H = PI / 2, FARE = 2, FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const range = (a, b, s) => { const L = []; for (let v = a; v <= b + 1e-6; v += s) L.push(v); return L; };
export const CAR = 19.6, CARS = 10, GAP = CAR / 4, HALF = CAR * CARS / 2; // ten cars with four doors a side, as on the real lines
const PW = 5, EDGE = PW + .42, TP = PW + 1.72, WALL = PW + 4, PL = HALF + 4, RUN = PL + HALF + 14, TUN = PL + RUN; // half a platform is PL long; on either side the tunnel goes on until the whole train is out of sight
const DOORS = range(0, CARS * 4 - 1, 1).map(k => (k - (CARS * 4 - 1) / 2) * GAP);
const CH = 3.6, STEP = 6.4, XW = 12, PAID = 45; // height of the concourse, one level, half its width, half the length of the part behind the gates
export const stationName = st => /역$/.test(st.name) ? st.name : st.name + '역';

const SURE = { 숙대입구4호선: false, 이촌4호선: false, 동작4호선: true }; // where the map's word on tunnel or open air is wrong
// how a line runs past a station: { x, z: the nearest point of the track, dx, dz, up: in the open }
function runs(st, l) {
	let b = null, bd = 1e9; for (const L of SE.PLACES.lines) if (L.ref === l.name) for (const w of L.ways) for (let i = 1; i < w.length; i++) { const [ax, az] = w[i - 1], dx = w[i][0] - ax, dz = w[i][1] - az, q = dx * dx + dz * dz; if (q < 1) continue; const t = Math.max(0, Math.min(1, ((st.x - ax) * dx + (st.z - az) * dz) / q)), x = ax + dx * t, z = az + dz * t, d = Math.hypot(x - st.x, z - st.z); if (d < bd) { bd = d; const n = Math.sqrt(q); b = { x, z, dx: dx / n, dz: dz / n, up: w.up }; } }
	const known = SURE[st.name + l.name]; if (b && known !== undefined) b.up = known; return b || { x: st.x, z: st.z, dx: 1, dz: 0, up: false };
}
export const exitsOf = st => SE.PLACES.exits.filter(e => Math.hypot(e.x - st.x, e.z - st.z) < 900).map(exitPose).filter(q => !q.off && q.st === st);

// ---------------------------------------------------------------- the plan
export function layStation(st) {
	const lines = linesAt(st), way = lines.map(l => runs(st, l)), M = way[0], a = Math.atan2(-M.dx, M.dz), c = Math.cos(a), s = Math.sin(a), list = exitsOf(st);
	const h = new Site({ id: 'st:' + st.name, kind: 'station', under: true, name: stationName(st), st, x: M.x, z: M.z, a, c, s, y: 0, guards: 2, cap: 46, near: 1e9 });
	// platforms: along the hall, side by side, or across it, one level further
	let side = 0, cross = 0; const Z0 = [0, -26, 26]; h.tracks = lines.map((l, i) => {
		const w = way[i], along = Math.abs(w.dx * M.dx + w.dz * M.dz) > .7 || cross > 2, ud = w.up ? 1 : -1, t = along ? { axis: 'z', cx: -32 * side++, cz: 0, y: ud * STEP } : { axis: 'x', cx: 0, cz: Z0[cross++], y: ud * STEP * 2 };
		return Object.assign(t, { line: l, i, up: w.up, to: ends(st, l, h, t.axis) });
	});
	// exits: which side, which end, in the order they really have
	const slots = { '1,1': [], '1,-1': [], '-1,1': [], '-1,-1': [] }; for (const e of list) { const [u, v] = SE.toHall(h, e.x, e.z); slots[`${u < 0 ? -1 : 1},${v < 0 ? -1 : 1}`].push([Math.abs(v), e]); }
	if (!list.length) slots['1,1'].push([0, { n: 1, st, x: st.x, z: st.z, sx: st.x, sz: st.z, dx: 1, dz: 0, yaw: 0, none: true }]);
	const most = z => Math.max(2, slots['1,' + z].length, slots['-1,' + z].length), ZE = { 1: PAID + 13 + most(1) * 7, '-1': PAID + 13 + most(-1) * 7 }, up0 = h.tracks[0].up, holes = [], top = [];
	h.exits = []; for (const [k, L] of Object.entries(slots)) { const [sx, sz] = k.split(',').map(Number); L.sort((p, q) => p[0] - q[0]).forEach(([, e], i) => h.exits.push({ e, side: sx, z: sz * (PAID + 14 + i * 7) })); }

	// ---- platforms with their way down (or up)
	const flights = []; for (const t of h.tracks) {
		const lo = Math.min(0, t.y), hi = Math.max(0, t.y), run = (hi - lo) / Math.tan(PI / 6);
		if (t.axis === 'z' && !t.cx) for (const q of [-1, 1]) flights.push({ t, axis: 'z', c: 0, a: q * 15, b: q * (15 + run), y0: 0, y1: t.y });
		else if (t.axis === 'z') flights.push({ t, axis: 'z', c: t.cx, a: 5, b: 5 + run, y0: 0, y1: t.y }); else flights.push({ t, axis: 'x', c: t.cz, a: XW + 5, b: XW + 5 + run, y0: 0, y1: t.y });
	}
	const FW = 3.3, rect = f => f.axis === 'z' ? [f.c - FW, Math.min(f.a, f.b), f.c + FW, Math.max(f.a, f.b)] : [Math.min(f.a, f.b), f.c - FW, Math.max(f.a, f.b), f.c + FW];
	for (const f of flights) (f.y1 < 0 ? holes : top).push(rect(f));
	const room = (x0, z0, x1, z1) => { h.floor('stone', x0, z0, x1, z1, 0, { holes, t: .05 }); for (const r of minus([x0, z0, x1, z1], top)) { h.box('stceil', r[0], CH, r[1], r[2], CH + .12, r[3], false); h.walls.push([r[0], r[1], r[2], r[3], CH, CH + .12, 'slab']); } };
	const lamps = [];
	room(-XW, -ZE[-1], XW, ZE[1]); for (const z of range(-ZE[-1] + 3, ZE[1] - 3, 6)) for (const x of [-8, 0, 8]) if (![...top, ...holes].some(r => x > r[0] - 1.6 && x < r[2] + 1.6 && z > r[1] - 1 && z < r[3] + 1)) lamps.push([x, CH, z]);
	// passages to the other lines, on the paid side
	const west = h.tracks.filter(t => t.axis === 'z' && t.cx), east = h.tracks.filter(t => t.axis === 'x'), gapsW = [], gapsE = [];
	if (west.length) { const far = Math.min(...west.map(t => t.cx)) - 5; gapsW.push([-4, 4, 3]); room(far, -4, -XW, 4); for (const x of range(far + 3, -XW - 2, 6)) lamps.push([x, CH, -2.6]); const open = west.map(t => [t.cx - 4.8, t.cx + 4.8, CH]); h.wall('white', far, -4, -XW, -4, 0, CH).wall('white', far, -4, far, 4, 0, CH).wall('white', far, 4, -XW, 4, 0, CH, open); for (const t of west) { const e = flights.find(f => f.t === t).b + (t.y > 0 ? 0 : .3), x0 = t.cx - 5, x1 = t.cx + 5; room(x0, 4, x1, e); h.wall('white', x0, 4, x0, e, 0, CH).wall('white', x1, 4, x1, e, 0, CH).wall('white', x0, e, x1, e, 0, CH); } }
	for (const t of east) { const z0 = t.cz - 4.5, z1 = t.cz + 4.5, e = flights.find(f => f.t === t).b + .3; gapsE.push([z0 + .3, z1 - .3, 3]); room(XW, z0, e, z1); h.wall('white', XW, z0, e, z0, 0, CH).wall('white', XW, z1, e, z1, 0, CH).wall('white', e, z0, e, z1, 0, CH); lamps.push([XW + 2.5, CH, t.cz]); }

	// ---- the walls, with an opening for every exit
	for (const sd of [-1, 1]) { const g = [...(sd < 0 ? gapsW : gapsE), ...h.exits.filter(e => e.side === sd).map(e => [e.z - 2.1, e.z + 2.1, 2.8])]; h.wall('tiles', sd * XW, -ZE[-1], sd * XW, ZE[1], 0, CH, g); band(h, sd * (XW - .17), -ZE[-1], ZE[1], g, lines[0].color); }
	for (const z of [-1, 1]) h.wall('tiles', -XW, z * ZE[z], XW, z * ZE[z], 0, CH);
	for (const x of h.exits) exitStair(h, x, up0 ? -1 : 1);
	gates(h, lines); hallThings(h, ZE, st, lines);
	h.many('stlamp', k => k.add('gloss:#d8dadc', slab(.5, .06, 4.2), 0, -.03, 0).add('panel', slab(.36, .05, 4), 0, -.05, 0), lamps);
	for (const f of flights) flight(h, f);
	for (const t of h.tracks) platform(h, t, flights.filter(f => f.t === t), lines);

	// ---- how deep: well below the lowest street above it
	const xs = [...h.floors.flatMap(f => [f[0], f[2]]), ...h.walls.flatMap(q => [q[0], q[2]])], zs = [...h.floors.flatMap(f => [f[1], f[3]]), ...h.walls.flatMap(q => [q[1], q[3]])]; h.w = 2 * Math.max(...xs.map(Math.abs)); h.d = 2 * Math.max(...zs.map(Math.abs)); h.r = Math.hypot(h.w, h.d) / 2;
	const peak = Math.max(CH, ...h.walls.map(q => q[5])); let low = 1e9; for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) low = Math.min(low, SE.terrain(...SE.fromHall(h, i / 12 * h.w, j / 12 * h.d))); h.y = Math.round((low - 9 - peak) * 10) / 10; h.top = h.y + peak + .5; h.floors.forEach(f => { f[4] += h.y; f[5] += h.y; });
	return h;
}
// what comes next on either side of a line, seen in the hall: the stations towards the front (1) and towards the back (-1)
function ends(st, l, h, axis) {
	const out = { 1: [], '-1': [] }, q = [...new Set(l.to.get(st))].map(s => { const [u, v] = SE.toHall(h, s.x, s.z), [u0, v0] = SE.toHall(h, st.x, st.z), d = axis === 'z' ? v - v0 : u - u0; return [d / (Math.hypot(u - u0, v - v0) || 1), s]; }).sort((a, b) => b[0] - a[0]);
	if (q.length === 1) out[q[0][0] >= 0 ? 1 : -1].push(q[0][1]); else q.forEach(([d, s], i) => out[i === 0 ? 1 : i === q.length - 1 ? -1 : d >= 0 ? 1 : -1].push(s)); return out;
}
const band = (h, x, z0, z1, gaps, col) => { let p = z0; for (const [f, g] of [...gaps].sort((a, b) => a[0] - b[0]).concat([[z1, z1]])) { if (f - p > .1) h.box('gloss:' + col, x - .012, 2.5, p, x + .012, 2.72, f, false).box('gloss:#4a5056', x - .012, 0, p, x + .012, .14, f, false); p = g; } };
const steps = (h, axis, x0, z0, x1, z1, ya, yb, m = 'stone') => { const X = axis === 'x', l = X ? x1 - x0 : z1 - z0, n = Math.max(2, Math.round(Math.abs(yb - ya) / .17)), d = l / n; for (let i = 0; i < n; i++) { const y = ya + (yb - ya) * (i + .5) / n + .085, p = (X ? x0 : z0) + i * d; X ? h.box(m, p, y - .34, z0, p + d, y, z1, false) : h.box(m, x0, y - .34, p, x1, y, p + d, false); const e = yb > ya ? p : p + d; X ? h.box('gloss:#3a3d42', e - .03, y - .04, z0, e + .03, y + .015, z1, false) : h.box('gloss:#3a3d42', x0, y - .04, e - .03, x1, y + .015, e + .03, false); /* the nosing stands proud of the tread, or the two flicker from afar */ } };

// escalators on either side, stairs between them, glass round the hole at the upper end
function flight(h, f) {
	const { axis, c, a, b, y0, y1 } = f, X = axis === 'x', W = 3.3, lo = Math.min(a, b), hi = Math.max(a, b), ya = a < b ? y0 : y1, yb = a < b ? y1 : y0, R = (p0, q0, p1, q1) => X ? [q0, p0, q1, p1] : [p0, q0, p1, q1], down = y1 < y0, box_ = (m, p0, u, q0, p1, v, q1, s) => { const r = R(p0, q0, p1, q1); h.box(m, r[0], u, r[1], r[2], v, r[3], s); };
	h.esc(axis, c - 2.35, a, b, y0, y1, 1); h.esc(axis, c + 2.35, a, b, y0, y1, -1); h.ramp(null, ...R(c - 1.5, lo, c + 1.5, hi), ya, yb, axis, 1); steps(h, axis, ...R(c - 1.5, lo, c + 1.5, hi), ya, yb); const at = (q, y) => X ? [q, c, y] : [c, q, y]; h.stairs.push([at(lo - 1.4, ya), at(hi + 1.4, yb), 0]);
	const top = Math.max(y0, y1), low = Math.min(y0, y1), qt = down ? a : b, qe = down ? b : a, rail = (p0, q0, p1, q1) => { box_('pane', Math.min(p0, p1) - .03, top, Math.min(q0, q1) - .03, Math.max(p0, p1) + .03, top + 1, Math.max(q0, q1) + .03, true); box_('metal', Math.min(p0, p1) - .04, top + 1, Math.min(q0, q1) - .04, Math.max(p0, p1) + .04, top + 1.06, Math.max(q0, q1) + .04, false); };
	rail(c - W, lo, c - W, hi); rail(c + W, lo, c + W, hi); rail(c - W, qe, c + W, qe); const cl = low + (down ? 3.3 : CH), t0 = top - .05; // the sides of the well, from the ceiling below up to the floor
	for (const s of [-1, 1]) box_('white', c + s * W - (s > 0 ? 0 : .1), cl, lo - .1, c + s * W + (s > 0 ? .1 : 0), t0, hi + .1, true); for (const q of [lo - .1, hi]) box_('white', c - W, cl, q, c + W, t0, q + .1, true);
	const face = (X ? H : 0) + (down === a < b ? PI : 0), [sx, sz] = X ? [qt, c] : [c, qt]; f.face = face; h.sign(f.t.line.name + ' 타는 곳', sx, (down ? 0 : 0) + 3.1, down ? sz : X ? c : a, face, 4.6, .56, f.t.line.color, '#ffffff', .32);
}
// from the hall up to the street, or down to it where the hall is above
function exitStair(h, x, ud) {
	const { e, side: s, z } = x, L = 7.6, Y = 4.3 * ud, a0 = XW, a1 = XW + 2.6, a2 = a1 + L, a3 = a2 + 1.8, X = (p, q) => [Math.min(s * p, s * q), Math.max(s * p, s * q)], [f0, f1] = X(a0, a1), [r0, r1] = X(a1, a2), [t0, t1] = X(a2, a3), lo = Math.min(0, Y), hi = Math.max(0, Y);
	h.floor('stone', f0, z - 2, f1, z + 2, 0, { t: .05 }); h.ramp(null, r0, z - 2, r1, z + 2, s > 0 ? 0 : Y, s > 0 ? Y : 0, 'x'); steps(h, 'x', r0, z - 2, r1, z + 2, s > 0 ? 0 : Y, s > 0 ? Y : 0); h.floor('stone', t0, z - 2, t1, z + 2, Y, { t: .05 });
	const [w0, w1] = X(a0, a3); for (const q of [-1, 1]) { h.wall('tiles', w0, z + q * 2.1, w1, z + q * 2.1, lo - .3, hi + 2.9, [], .2); h.add('chrome', () => cyl(.025, .025, Math.hypot(L, 4.3), 8), s * (a1 + a2) / 2, Y / 2 + .9, z + q * 1.92, 0, 0, H + s * Math.atan2(Y, L)); }
	const [e0, e1] = X(a3, a3 + .2); h.box('panel', e0, Y, z - 2, e1, Y + 2.8, z + 2); h.box('stceil', f0, 2.8, z - 2, f1, 2.9, z + 2).box('stceil', t0, Y + 2.8, z - 2, t1, Y + 2.9, z + 2); h.add('stceil', () => slab(Math.hypot(L, 4.3) + .3, .1, 4), s * (a1 + a2) / 2, Y / 2 + 2.85, z, 0, 0, s * Math.atan2(Y, L)); for (let i = 0; i < 4; i++) { const [b0, b1] = X(a1 + L * i / 4, a1 + L * (i + 1) / 4), y = Y * (i + (ud > 0 ? 1 : 0)) / 4 + 2.8 + (ud > 0 ? 0 : 0); h.walls.push([b0, z - 2, b1, z + 2, y, y + .1, 'slab']); }
	h.add('panel', () => slab(.2, .04, 2.6), s * (a0 + 1.2), 2.78, z); h.sign(String(e.n || '·'), s * (XW - .2), 3.16, z - 1.45, -s * H, .72, .72, '#ffd400', '#111111', .3).sign(e.none ? '지상' : '나가는 곳', s * (XW - .2), 3.16, z + .4, -s * H, 2.7, .6, '#ffd400', '#111111', .3);
	h.sign(`${e.n ? e.n + '번 출구' : '출구'}`, s * (a3 - .02), Y + 2.2, z, -s * H, 2.6, .55, '#1b1d20', '#ffd400', .5);
	x.foot = [s * (XW - 1.6), 0, z]; x.end = [s * a2, Y, z]; x.on = [s * (a2 - 1.6), Y * (1 - 1.6 / L), z]; x.yaw = -s; x.ud = ud;
}
const FLAPS = 11;
function gates(h, lines) {
	h.lanes = []; for (const sd of [-1, 1]) { const z = sd * PAID, xs = range(0, FLAPS, 1).map(i => -7.4 + i * 1.16); h.wall('pane', -XW, z, xs[0] - .13, z, 0, 1.5, [], .06).wall('pane', xs.at(-1) + .13, z, 8.6, z, 0, 1.5, [], .06);
		h.many('gate' + sd, k => { k.add('gloss:#d9dde0', box(.24, .96, 1.7, .05), 0, .48, 0).add('gloss:#2a6fb0', slab(.25, .1, 1.5), 0, .72, 0).add('black', slab(.2, .02, 1.3), 0, .97, 0); for (const f of [-1, 1]) k.add('neon2', slab(.12, .02, .16), .02, .985, f * .62).add('screen', slab(.14, .01, .12), 0, .985, f * .4).add('gloss:#e8b800', slab(.02, .3, .34), .13, .5, f * .3); }, xs.map(x => [x, 0, z, 0]), [.24, 1, 1.7]);
		for (let i = 0; i < FLAPS; i++) { const x = (xs[i] + xs[i + 1]) / 2; h.lanes.push([x, z]); if (i % 2 === 0) h.stairs.push([[x, z - 1.3, 0], [x, z + 1.3, 0], 0]); }
		h.box('pane', 8.6, 0, z - 1.5, XW, 2.6, z + 1.5).box('gloss:#2a6fb0', 8.55, 2.6, z - 1.55, XW, 3, z + 1.55, false); h.sign('고객안내', 10.3, 2.8, z + sd * 1.57, sd > 0 ? 0 : PI, 2.4, .36, '#2a6fb0', '#ffffff', .32); h.sign(lines.map(l => l.name).join('  ') + '  타는 곳', -1, 3.05, z + sd * .1, sd > 0 ? 0 : PI, 9, .56, lines[0].color, '#ffffff', .32).sign('나가는 곳', -1, 3.05, z - sd * .1, sd > 0 ? PI : 0, 9, .56, '#ffd400', '#111111', .3);
		h.spot('ticket', 10.3, 0, z + sd * 2.6, '고객안내센터 · 길 묻기'); }
}
const MAKES = {
	ticket: k => { k.add('gloss:#e4e8ea', box(.9, 1.8, .6, .03), 0, .9, 0).add('gloss:#2a6fb0', slab(.92, .24, .62), 0, 1.68, 0).add('screen', slab(.56, .4, .01), 0, 1.26, .305).add('black', slab(.3, .06, .02), .1, .86, .305).add('gloss:#ffd400', slab(.16, .1, .02), -.24, .88, .305).add('black', slab(.4, .14, .02), 0, .5, .305); },
	locker: k => { k.add('gloss:#c8ccd0', slab(2.4, 2, .55), 0, 1, 0); for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) k.add('gloss:' + ((i * 7 + j * 3) % 5 ? '#f0b030' : '#d8dcde'), box(.45, .46, .02, .006), -.95 + i * .475, .27 + j * .49, .28).add('black', slab(.05, .08, .01), -.8 + i * .475, .27 + j * .49, .295); k.add('screen', slab(.3, .22, .02), 0, 1.75, .3); },
	atm: k => { k.add('gloss:#1a4a9a', box(.8, 1.9, .7, .03), 0, .95, 0).add('screen', slab(.44, .34, .01), 0, 1.3, .355).add('metal', slab(.5, .05, .2), 0, .95, .38).add('panel', slab(.6, .12, .01), 0, 1.72, .355); },
	ad: k => { k.add('black', box(1.94, 1.34, .08, .01), 0, 0, 0).add('tv', photo(1.84, 1.24, 2), 0, 0, .045); }, ad2: k => { k.add('black', box(1.94, 1.34, .08, .01), 0, 0, 0).add('tv', photo(1.84, 1.24, 5), 0, 0, .045); },
	bin: k => { k.add('gloss:#8a9096', cyl(.22, .2, .8, 16), 0, .4, 0).add('black', cyl(.14, .14, .01, 16), 0, .806, 0).add('gloss:#3a8a5a', cyl(.22, .2, .8, 16), .5, .4, 0).add('black', cyl(.14, .14, .01, 16), .5, .806, 0); },
	pillar: k => { k.add('gloss:#e8e8e4', cyl(.42, .42, CH, 24), 0, CH / 2, 0).add('metal', cyl(.44, .44, .16, 24), 0, .08, 0); },
	shop: k => { for (let j = 0; j < 4; j++) { const y = .2 + j * .42; k.add('gloss:#eceeef', slab(2.3, .03, .4), 0, y - .02, 0); row(k, AISLES[['meal', 'snack', 'drink', 'snack'][j]], 2.2, y, .16, j * 3, 2); } k.add('gloss:#d4d8dc', slab(2.4, 1.95, .04), 0, .97, -.22); },
};
function hallThings(h, ZE, st, lines) {
	const free = (sd, z, w) => !h.exits.some(e => e.side === sd && Math.abs(e.z - z) < 2.4 + w), ad = [[], []], put = { ticket: [], locker: [], atm: [], bin: [], vending: [] };
	const wallAt = (sd, z) => [sd * (XW - .22), 1.5, z, -sd * H], open = (sd, z) => sd < 0 ? Math.abs(z) < 6 && h.tracks.some(t => t.cx) : h.tracks.some(t => t.axis === 'x' && Math.abs(t.cz - z) < 6.4);
	for (const z of range(-PAID + 5, PAID - 5, 4.5)) for (const sd of [-1, 1]) if (!open(sd, z) && Math.abs(z) < PAID - 3) ad[Math.abs(Math.round(z)) % 2].push(wallAt(sd, z));
	h.many('ad0', MAKES.ad, ad[0]).many('ad1', MAKES.ad2, ad[1]);
	for (const e of [-1, 1]) { const z0 = e * (PAID + 4); for (let i = 0; i < 4; i++) put.ticket.push([-(XW - .5), 0, z0 + e * i * 1.05, H]); h.spot('ticket', -(XW - 1.7), 0, z0 + e * 1.6, '1회용 발매기 · 노선 보기', 2.6); put.vending.push([XW - .65, 0, z0 + e * .8, -H], [XW - .65, 0, z0 + e * 2.1, -H]); h.spot('vend', XW - 1.8, 0, z0 + e * 1.4, '음료 자판기'); put.bin.push([XW - .5, 0, z0 + e * 3.4, -H]);
		const Z = e * ZE[e], r = e > 0 ? PI : 0, f = (x, d) => [x, Z - e * d]; { // the end of the hall: a small shop with its counter, lockers, a cash machine
			const x0 = -XW + .3, x1 = -1.4; h.box('white', x1, 0, Math.min(Z, Z - e * 4), x1 + .15, CH, Math.max(Z, Z - e * 4)); h.box('cladDark', x0, 2.6, Z - e * 4 - .1, x1 + .15, CH, Z - e * 4 + .1, false); h.add('board', () => boardGeo(e > 0 ? st.name.length % 4 : 4 + st.name.length % 4, 5.4, .84), (x0 + x1) / 2, 3.1, Z - e * 4.12, 0, r, 0); h.many('shop' + e, MAKES.shop, [-9.8, -7, -4.2].map(x => [x, 0, Z - e * .4, r]), [2.4, 1.95, .5]).many('shopm' + e, MAKES.shop, [[-8, 0, Z - e * 2.4, r]], [2.4, 1.95, .5]); h.box('planks', -4.4, 0, Z - e * 3.7 - .3, -1.8, 1, Z - e * 3.7 + .3).box('black', -3.3, 1, Z - e * 3.7 - .12, -2.9, 1.35, Z - e * 3.7 + .12, false); h.spot('store', -3.2, 0, Z - e * 5, e > 0 ? '역 안 편의점' : '역 안 매점', 2.6);
			put.locker.push([1.4, 0, Z - e * .45, r], [3.9, 0, Z - e * .45, r]); put.atm.push([6.3, 0, Z - e * .5, r], [7.3, 0, Z - e * .5, r]); h.sign('물품보관함', 2.6, 2.4, Z - e * .17, r, 2.6, .4, '#f0b030', '#111111', .3); h.spot('locker', 2.6, 0, Z - e * 1.7, '물품보관함 열어 보기'); h.sign('역 주변 안내', 9.8, 2.5, Z - e * .17, r, 2.4, .4, '#1b5fb4', '#ffffff', .32); h.box('screen', 8.7, .9, Z - e * .2 - .02, 10.9, 2.2, Z - e * .2 + .02, false); h.spot('map', 9.8, 0, Z - e * 1.7, '역 주변 안내도 보기'); } }
	h.many('ticket', MAKES.ticket, put.ticket, [.9, 1.8, .6]).many('locker', MAKES.locker, put.locker, [2.4, 2, .55]).many('atm', MAKES.atm, put.atm, [.8, 1.9, .7]).many('bins', MAKES.bin, put.bin, [.9, .8, .44]).many('vending', k => PIECES.vending.make(k, {}, 0), put.vending, [1.1, 1.9, .85]);
	const P = []; for (const z of range(-ZE[-1] + 6, ZE[1] - 6, 8)) for (const x of [-5.6, 5.6]) if (Math.abs(Math.abs(z) - PAID) > 3 && Math.abs(z) < Math.min(ZE[1], ZE[-1]) - 6) P.push([x, 0, z]); h.many('pillar', MAKES.pillar, P, [.8, CH, .8]);
	h.sign(stationName(st), 0, 3.05, 0, 0, 5, .62, '#ffffff', '#1b1d20', .3).sign(stationName(st), 0, 3.05, -.02, PI, 5, .62, '#ffffff', '#1b1d20', .3);
	h.noWalk = [];
}

// ---------------------------------------------------------------- a platform between its two tracks
function platform(h, t, flights) {
	const X = t.axis === 'x', { cx, cz, y: Y, up } = t, R = (p0, q0, p1, q1) => { const [a, b] = [Math.min(p0, p1), Math.max(p0, p1)], [c, d] = [Math.min(q0, q1), Math.max(q0, q1)]; return X ? [cx + c, cz + a, cx + d, cz + b] : [cx + a, cz + c, cx + b, cz + d]; };
	const B = (m, p0, u, q0, p1, v, q1, solid = false) => { const r = R(p0, q0, p1, q1); h.box(m, r[0], Y + u, r[1], r[2], Y + v, r[3], solid); }, S = (p0, u, q0, p1, v, q1, k) => { const r = R(p0, q0, p1, q1); h.walls.push([r[0], r[1], r[2], r[3], Y + u, Y + v, k]); return h.walls.length - 1; }, at = (p, y, q, r = 0) => X ? [cx + q, Y + y, cz + p, r + H] : [cx + p, Y + y, cz + q, r]; // turning a piece the same way as the platform
	const wells = flights.map(f => { const q0 = Math.min(f.a, f.b) - (X ? cx : cz), q1 = Math.max(f.a, f.b) - (X ? cx : cz); return [q0, q1]; }), holes = flights.map(f => { const lo = Math.min(f.a, f.b), hi = Math.max(f.a, f.b); return X ? [lo, f.c - 3.3, hi, f.c + 3.3] : [f.c - 3.3, lo, f.c + 3.3, hi]; }), over = q => wells.some(([a, b]) => q > a - 1.6 && q < b + 1.6), C = 'gloss:' + t.line.color, CE = 3.3;
	h.floor('stone', ...R(-PW, -PL, PW, PL), Y, { holes: up ? holes : [], t: up ? .3 : .05 }); for (const s of [-1, 1]) { const f = [...R(s * PW, -TUN, s * WALL, TUN), Y, Y, null]; f.track = true; h.floors.push(f); }
	const ceil = R(-WALL, -PL, WALL, PL); for (const r of minus(ceil, up ? [] : holes)) { h.box('stceil', r[0], Y + CE, r[1], r[2], Y + CE + .12, r[3], false); h.walls.push([r[0], r[1], r[2], r[3], Y + CE, Y + CE + .12, 'slab']); }
	for (const s of [-1, 1]) {
		const w = (p) => s * p; B('gloss:#33363a', w(PW), -1.3, -TUN, w(WALL), -1.2, TUN); B('gloss:#8d9094', w(PW - .06), -1.3, -PL, w(PW), 0, PL); for (const p of [TP - .72, TP + .72]) B('metal', w(p - .04), -1.2, -TUN, w(p + .04), -1.06, TUN); // the bed of the track
		if (up) { B('clad', w(WALL), -1.3, -TUN, w(WALL + .15), 1.05, TUN); B('sky', w(WALL + .05), 1.05, -TUN, w(WALL + .1), 2.7, TUN); } else { B('tiles', w(WALL), -1.3, -PL, w(WALL + .15), CE, PL); B(C, w(WALL - .02), 1.9, -PL, w(WALL), 2.2, PL); for (const e of [-1, 1]) { B('cement', w(WALL), -1.3, e * PL, w(WALL + .15), CE + .6, e * TUN); B('cement', w(PW - .4), -1.3, e * PL, w(PW - .2), CE + .6, e * TUN); B('cement', w(PW - .3), CE + .6, e * PL, w(WALL), CE + .75, e * TUN); } }
		S(w(WALL - .75), -1, -TUN, w(WALL + .1), 4, TUN); // the far side of the train
		for (const e of [-1, 1]) S(w(PW - .1), -1, e * PL, w(EDGE), 4, e * TUN); let q = -PL; for (const d of [...DOORS, null]) { const n = d === null ? PL : d - .95; S(w(PW - .06), 0, q, w(EDGE), 3, n); if (d !== null) q = d + .95; }
		(t.shut ||= {})[s] = S(w(PW - .08), 0, -PL, w(EDGE), 3, PL); // all doors of this side at once: gone while they stand open
		B(C, w(PW - .1), 2.24, -PL, w(PW + .1), 2.4, PL); B('gloss:#e4e6e4', w(PW - .08), 2.4, -PL, w(PW + .08), CE, PL); B('gloss:#f0c020', w(PW - .75), 0, -PL, w(PW - .45), .006, PL);
		const panes = DOORS.map(d => at(w(PW), 0, d + GAP / 2)); panes.push(at(w(PW), 0, DOORS[0] - GAP / 2)); h.many('psd' + t.i + s, k => { const L = GAP - 1.9; k.add('pane', slab(.05, 1.75, L), 0, 1.36, 0).add('gloss:#d0d4d6', slab(.09, .48, L), 0, .24, 0); for (const e of [-1, 1]) k.add('metal', slab(.1, 2.24, .08), 0, 1.12, e * (L / 2 - .04)); }, panes);
	}
	for (const e of [-1, 1]) { const r = R(-PW, e * PL, PW, e * (PL + .2)); h.box('tiles', r[0], Y - 1.3, r[1], r[2], Y + CE, r[3]); }
	// lights, pillars, benches, machines, boards with the name
	const inn = q => Math.abs(q) < PL - 3, L = [], P = [], A = [], V = [], bins = []; for (const q of range(-PL + 5, PL - 5, 6)) for (const p of [-2.6, 2.6]) if (up || !over(q)) L.push(at(p, CE, q)); h.many('plamp' + t.i, k => k.add('gloss:#d8dadc', slab(.4, .05, 4.6), 0, -.025, 0).add('panel', slab(.28, .04, 4.4), 0, -.05, 0), L);
	for (const q of range(-PL + 7, PL - 7, GAP * 2)) if (!over(q)) P.push(at(0, 0, q)); h.many('ppillar' + t.i, k => { k.add('gloss:#e8e8e4', box(.7, CE, .7, .05), 0, CE / 2, 0).add(C, slab(.72, .22, .72), 0, 2.3, 0); for (const s of [-1, 1]) k.add('tv', photo(.5, .8, s > 0 ? 1 : 6), s * .356, 1.4, 0, 0, s * H, 0); }, P, [.7, CE, .7]);
	for (const q of range(-PL + 12, PL - 8, GAP * 4)) if (!over(q)) for (const s of [-1, 1]) A.push(at(s * .55, 0, q, s * H)); h.many('waitrow' + t.i, k => PIECES.waitrow.make(k, {}, 0), A, [2.2, .85, .62], null, 60);
	for (const q of [-62, 58]) { V.push(at(0, 0, q, 0)); bins.push(at(0, 0, q + 2.2, 0)); const w = at(0, 0, q + 1.6); h.spot('vend', w[0], w[1], w[2], '음료 자판기'); } h.many('vending' + t.i, k => PIECES.vending.make(k, {}, 0), V, [1.1, 1.9, .85]).many('bins' + t.i, MAKES.bin, bins, [.9, .8, .44]);
	if (!up) h.many('tlamp' + t.i, k => k.add('panel', slab(.06, .1, 1.2), 0, 0, 0), [-1, 1].flatMap(s => [-1, 1].flatMap(e => range(PL + 6, TUN - 4, 12).map(q => at(s * (WALL - .06), 2.4, e * q)))));
	else h.many('posts' + t.i, k => k.add('gloss:#8a9298', slab(.2, 4.6, .2), 0, 1, 0), [-1, 1].flatMap(s => range(-PL, PL, 9.8).map(q => at(s * WALL, 0, q))));
	h.movers.push({ make: () => boards(h, t, up), run: () => { } }, { make: () => trains(t), run: () => { } });
	t.R = R; t.at = at; t.pq = (u, v) => X ? [v - cz, u - cx] : [u - cx, v - cz]; t.uv = (p, q) => X ? [cx + q, cz + p] : [cx + p, cz + q];
}
// a group that lies like its platform: x across, z along
const lie = t => { const g = new THREE.Group(); g.position.set(t.cx, t.y, t.cz); if (t.axis === 'x') g.rotation.y = H; return g; }, flip = t => t.axis === 'x' ? -1 : 1;
// which way a train goes and where: it keeps to the right, on the first line to the left
export const trackOf = (t, dir) => dir * (t.axis === 'z' ? -1 : 1) * (t.line.name === '1호선' ? -1 : 1);

function boards(h, t, up) {
	const g = lie(t), f = flip(t), st = h.st, name = s => s ? s.name : '', next = s => t.to[s].map(name).join(' · '); const draw = (w, hh, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'); x.textBaseline = 'middle'; fn(x, w, hh); const tx = canvasTexture(c); tx.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .6, roughness: .5 }); (h.own ||= []).push(tx, m); return m; };
	const fit = (x, s, px, max) => { do x.font = `900 ${px}px ${FONT}`; while (x.measureText(s).width > max && (px -= 2) > 10); }, copies = (m, w, hh, L) => { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, hh), m, L.length), o = new THREE.Object3D(); L.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.y = r; o.updateMatrix(); im.setMatrixAt(i, o.matrix); }); im.computeBoundingSphere(); im.userData.noTrace = true; g.add(im); };
	for (const dir of [-1, 1]) { const s = trackOf(t, dir), gs = s * f; // on the wall across the track: back < here > on, as one looks at it
		const on = next(dir) || '종착역', back = next(-dir) || '종착역', wall = draw(1024, 256, (x, W) => { x.fillStyle = '#f7f8f6'; x.fillRect(0, 0, W, 256); x.fillStyle = t.line.color; x.fillRect(0, 148, W, 34); x.fillStyle = '#fff'; x.strokeStyle = t.line.color; x.lineWidth = 10; x.beginPath(); x.arc(W / 2, 165, 28, 0, 7); x.fill(); x.stroke(); x.textAlign = 'center'; x.fillStyle = '#15181c'; fit(x, st.name, 96, 520); x.fillText(st.name, W / 2, 76); const right = s * dir * (t.axis === 'z' ? -1 : 1) > 0; x.textAlign = 'left'; fit(x, right ? back : on, 42, 420); x.fillText((right ? '' : '‹ ') + (right ? back : on), 36, 218); x.textAlign = 'right'; fit(x, right ? on : back, 42, 420); x.fillText((right ? on : back) + (right ? ' ›' : ''), W - 36, 218); });
		copies(wall, 4.8, 1.2, range(-PL + 12, PL - 12, CAR).map(z => [gs * (WALL - .04), up ? .9 : 1.1, z, -gs * H]));
		const sign = draw(1024, 128, (x, W) => { x.fillStyle = '#1b1d20'; x.fillRect(0, 0, W, 128); x.fillStyle = t.line.color; x.fillRect(0, 0, W, 14); x.beginPath(); x.arc(74, 72, 44, 0, 7); x.fill(); x.fillStyle = '#fff'; x.textAlign = 'center'; fit(x, t.line.name.replace('호선', ''), 52, 78); x.fillText(t.line.name.replace('호선', ''), 74, 74); x.textAlign = 'left'; const s = t.to[dir].length ? on + ' 방면' : '이 역이 종착역입니다'; fit(x, s, 64, W - 170); x.fillText(s, 146, 74); });
		copies(sign, 3.4, .425, range(-PL + 17, PL - 17, CAR).flatMap(z => [[gs * 3.1, 2.85, z + .02, 0], [gs * 3.1, 2.85, z - .02, PI]]));
	} return g;
}

// ---------------------------------------------------------------- trains
const IW = 1.42, DW = .66; // half the inside of a car, half a door
function carKit(col) {
	const k = kitOf(), body = 'gloss:#d9dde0', seat = 'gloss:#3b7f9c'; k.add('gloss:#8f959a', slab(3, .1, CAR - .2), 0, -.05, 0).add('gloss:#c2c6c9', slab(2.8, .01, CAR - .3), 0, .005, 0).add('gloss:#33383c', slab(2.6, .75, CAR - 3), 0, -.6, 0).add('gloss:#f0f1ef', slab(2.9, .08, CAR - .2), 0, 2.44, 0).add('gloss:#b8bec2', slab(3.02, .5, CAR - .2), 0, 2.72, 0).add('gloss:#9aa0a5', slab(2, .3, 4), 0, 3.05, -4).add('gloss:#9aa0a5', slab(2, .3, 4), 0, 3.05, 4);
	for (const x of [-.62, .62]) k.add('panel', slab(.2, .03, CAR - .8), x, 2.39, 0).add('chrome', cyl(.015, .015, CAR - 1, 6), x, 1.98, 0, H); const D = [-1.5, -.5, .5, 1.5].map(i => i * GAP), W = [[-CAR / 2 + .1, D[0] - DW], [D[0] + DW, D[1] - DW], [D[1] + DW, D[2] - DW], [D[2] + DW, D[3] - DW], [D[3] + DW, CAR / 2 - .1]];
	for (const s of [-1, 1]) { const x = s * 1.47; for (const [a, b] of W) { const l = b - a, m = (a + b) / 2; k.add(body, slab(.1, .92, l), x, .46, m).add('gloss:' + col, slab(.112, .16, l), x, .8, m).add(body, slab(.1, .44, l), x, 2.2, m); for (const z of [a + .14, b - .14]) k.add(body, slab(.1, 1.1, .28), x, 1.45, z); if (l > 2) { k.add('pane', slab(.03, 1.08, l - .5), x, 1.45, m); k.add(seat, box(.44, .08, l - .5, .02), s * 1.18, .44, m).add(seat, box(.07, .46, l - .5, .02), s * 1.38, .72, m, 0, 0, s * -.12).add('gloss:#b4babe', slab(.4, .36, l - .7), s * 1.22, .2, m).add('chrome', cyl(.014, .014, l - .5, 6), s * 1.12, 1.86, m, H).add('tv', photo(l * .3, .22, 3), s * 1.4, 2.16, m, 0, -s * H, 0); for (const z of [a + .22, b - .22]) k.add('chrome', cyl(.018, .018, 2.4, 8), s * .92, 1.2, z).add('pane', slab(.44, .7, .02), s * 1.16, .85, z); for (let q = a + .5; q < b - .4; q += .45) k.add('gloss:#f4f2ea', slab(.012, .14, .012), s * .62, 1.9, q).add('gloss:#f4f2ea', slab(.02, .1, .1), s * .62, 1.8, q); } }
		for (const d of D) k.add(body, slab(.1, .3, DW * 2), x, 2.27, d).add('screen', slab(.03, .2, .9), s * 1.4, 2.24, d); }
	for (const e of [-1, 1]) { const z = e * (CAR / 2 - .1); for (const s of [-1, 1]) k.add(body, slab(.92, 2.4, .1), s * 1, 1.2, z); k.add(body, slab(1.1, .4, .1), 0, 2.2, z); } return k;
}
const cab = col => { const k = kitOf(), z = CAR / 2; k.add('gloss:#d9dde0', box(3, 2.95, .3, .1), 0, 1.45, z).add('black', box(2.6, 1.15, .1, .06), 0, 1.7, z + .13).add('gloss:' + col, slab(2.9, .24, .06), 0, .8, z + .14); for (const s of [-1, 1]) k.add('panel', slab(.34, .14, .06), s * 1, .5, z + .15); return k; };
function trains(t) {
	const g = lie(t), f = flip(t), car = carKit(t.line.color).build(), nose = cab(t.line.color).build(), M = THREE.Matrix4, C = range(0, CARS - 1, 1).map(i => new M().makeTranslation(0, 0, (i - (CARS - 1) / 2) * CAR)), leafT = (() => { const k = kitOf(); k.add('gloss:#cfd4d7', slab(.05, .85, DW), 0, .43, 0).add('gloss:#cfd4d7', slab(.05, .2, DW), 0, 1.98, 0).add('gloss:#cfd4d7', slab(.05, 1.1, .09), 0, 1.4, DW / 2 - .045).add('gloss:#cfd4d7', slab(.05, 1.1, .09), 0, 1.4, -DW / 2 + .045).add('pane', slab(.02, 1.06, DW - .16), 0, 1.4, 0); return k.build(); })(), leafP = (() => { const k = kitOf(); k.add('gloss:#c4c9cc', slab(.05, .5, .94), 0, .25, 0).add('gloss:#c4c9cc', slab(.05, .12, .94), 0, 2.16, 0).add('pane', slab(.03, 1.6, .9), 0, 1.3, 0).add('metal', slab(.06, 2.2, .05), 0, 1.1, .45).add('metal', slab(.06, 2.2, .05), 0, 1.1, -.45); return k.build(); })();
	t.trains = [-1, 1].map(dir => {
		const s = trackOf(t, dir), G = new THREE.Group(), gs = s * f; place(G, [[car, C], [nose, [new M().makeTranslation(0, 0, (CARS - 1) / 2 * CAR), new M().makeRotationY(PI).setPosition(0, 0, -(CARS - 1) / 2 * CAR)]]]); G.position.x = gs * TP; g.add(G);
		const leaves = (tpl, x, w) => { const grp = new THREE.Group(), all = DOORS.flatMap(d => [-1, 1].map(q => new M().makeTranslation(0, 0, d + q * w / 2))); place(grp, [[tpl, all]]); grp.position.x = x; grp.userData.w = w; return grp; }, L = leaves(leafT, -gs * 1.47, DW), O = leaves(leafT, gs * 1.47, DW), S = leaves(leafP, gs * PW, .95); G.add(L, O); g.add(S); G.visible = false;
		G.traverse(o => { o.userData.noTrace = true; }); return { t, dir, s, G, L, S, open: 0, u: 0, off: 0, clock: dir > 0 ? 0 : 21, sway: 0 };
	}); return g;
}
const slide = (grp, o) => { const w = grp.userData.w, m = new THREE.Matrix4(); if (Math.abs((grp.userData.o ?? -1) - o) < .002) return; grp.userData.o = o; for (const im of grp.children) { let i = 0; const n = im.count / (DOORS.length * 2); const base = im.userData.base ||= im.instanceMatrix.array.slice(); for (let j = 0; j < im.count; j++) { const q = Math.floor(j / n) % 2 ? 1 : -1; im.instanceMatrix.array[j * 16 + 14] = base[j * 16 + 14] + q * o * w * .96; } im.instanceMatrix.needsUpdate = true; } };

// ---------------------------------------------------------------- the station the player is in
const IN = 14, STOP = 20, OUT = 14, GONE = 10, LOOP = IN + STOP + OUT + GONE, FAR = 204, ACC = 1.3; // FAR: how far a train is from its place when none of it can be seen any more
export function createStations(c) {
	const { halls, S, game, toast, fmt, save, npcs, addToGrid, removeFromGrid, root, pressed } = c; let cur = null, coming = null, ride = null, busy = false, cool = 0, tick = 0, seat = [], refill = [], said = '', shade = null, lane = 0;
	const world = (h, x, y, z) => { const [X, Z] = SE.fromHall(h, x, z); return [X, h.y + y, Z]; }, yawOf = (h, x, z) => Math.atan2(x * h.c - z * h.s, x * h.s + z * h.c), here = () => { const p = c.player(); return cur && p && p.pos.x < 5000 ? SE.below(p.pos.x, p.pos.z, p.pos.y) : null; };
	const prepare = (st, hide) => { openSurfaces(); const h = layStation(st); h.hide = !!hide; halls.put(h, 'in'); return h; };
	function open(h) { SE.setUnder(h); const l = halls.solids(h); for (const s of l) s.under = true; addToGrid(l); h.gridded = true; h.hide = false; for (const t of h.tracks) for (const k of [-1, 1]) t.shut[k] = l[t.shut[k]] || t.shut[k]; }
	function close(h) { if (!h) return; if (SE.under.h === h) SE.setUnder(null); halls.drop(h, 'in'); halls.drop(h, 'out'); for (const o of h.own || []) o.dispose(); for (const n of npcs) if (n.hall?.h === h) { n.hall = null; if (!n.cop) refill.push(n); } }
	function place(x, y, z, yaw) { const p = c.player(); const v = Math.hypot(p.vel.x, p.vel.z); p.pos.set(x, y, z); p.vel.set(Math.sin(yaw) * v, 0, Math.cos(yaw) * v); p.onGround = true; p.yaw = p.camYaw = yaw; SE.level.y = y; SE.forget(); c.snap(); }
	// on the stairs between the street and the station: the last picture of one goes over into the other while one walks on
	function through(f) {
		if (busy) return; busy = true; const v = c.still(); if (!shade) { shade = document.createElement('canvas'); shade.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;opacity:0;pointer-events:none'; v.after(shade); }
		shade.width = v.width; shade.height = v.height; shade.getContext('2d').drawImage(v, 0, 0); shade.style.transition = 'none'; shade.style.opacity = 1; try { f(); } catch (e) { console.error('station', e); } cool = 1.2; setTimeout(() => { shade.style.transition = 'opacity .35s'; shade.style.opacity = 0; busy = false; setTimeout(() => { shade.width = shade.height = 1; }, 400); }, 50);
	}
	const enter = e => through(() => { if (cur?.st !== e.st) { close(cur); cur = prepare(e.st); } halls.finish(cur); if (SE.under.h !== cur) open(cur); const x = cur.exits.find(q => q.e === e) || cur.exits[0], [X, Y, Z] = world(cur, ...x.on); place(X, Y, Z, yawOf(cur, x.yaw, 0)); for (const n of npcs) if (!n.cop && !n.held && !n.mob && !n.hall) refill.push(n); toast(`${stationName(e.st)} · ${linesAt(e.st).map(l => l.name).join(', ')}`); });
	const leave = x => through(() => { const e = x.e; SE.level.y = 1e4; SE.forget(); place(e.sx, SE.groundAt(e.sx, e.sz, 1e4) + .05, e.sz, e.yaw); ride = null; refill = npcs.filter(n => n.hall?.h === cur && !n.cop); });

	function update(dt) {
		const p = c.player(); if (!p) return; if (cool > 0) cool -= dt; const h = here(); tick++; root.visible = !h; { const g = cur && halls.live.get(cur)?.in; if (g) g.visible = !!h; } if (coming) { const g = halls.live.get(coming)?.in; if (g) g.visible = false; }
		for (let k = 0; k < 2 && refill.length; k++) { const n = refill.pop(); if (!n.cop && !n.held && !n.dead && npcs.includes(n)) c.settle(n); }
		if (!h) { ride = null; dropSeats(); if (p.pos.x > 5000 || game.inside || !SE.S.ready) return; if (tick % 15 === 0 && !busy) { const e = c.exitsNear(p.pos.x, p.pos.z, 26)[0]; if (e && p.pos.y < SE.terrain(e.x, e.z) + 6 && !p.car && cur?.st !== e.st) { close(cur); cur = prepare(e.st); } else if (!e && cur && !cur.exits.some(x => Math.hypot(x.e.x - p.pos.x, x.e.z - p.pos.z) < 60)) { close(cur); cur = null; } }
			if (!busy && cool <= 0 && !p.car && !p.dead && !game.ride && p.onGround) for (const e of c.exitsNear(p.pos.x, p.pos.z, 6)) { const x = p.pos.x - e.x, z = p.pos.z - e.z, a = x * e.dx + z * e.dz, b = -x * e.dz + z * e.dx; if (a > -3 && a < 1.1 && Math.abs(b) < 1.1) { enter(e); break; } } return; }
		const [u, v] = SE.toHall(h, p.pos.x, p.pos.z), y = p.pos.y - h.y;
		if (!busy && cool <= 0 && !p.dead) for (const x of h.exits) if (Math.abs(v - x.z) < 2.2 && u * x.side > x.end[0] * x.side - 1.1) { leave(x); break; }
		if (Math.abs(y) < 1.5 && Math.abs(u) < XW) { const at = Math.abs(v) < PAID ? 1 : -1; if (h.at && at !== h.at && Math.abs(Math.abs(v) - PAID) < 3) { if (at > 0) { if (S.cash < FARE) { const [X, , Z] = world(h, u, 0, Math.sign(v) * (PAID + 1.2)); p.pos.x = X; p.pos.z = Z; toast(`지하철 요금 ${fmt(FARE)}가 필요해요`); h.at = -1; } else { S.cash -= FARE; S.metroRides = (S.metroRides || 0) + 1; did('metro'); save(); c.tone(1320, .09, 'sine', .07); toast(`개찰구 통과 · ${fmt(FARE)}`); h.at = 1; } } else { c.tone(1320, .09, 'sine', .07); h.at = -1; } } else h.at = at; }
		run(h, dt, p); seats(h, p, dt);
	}
	const local = (h, t, p) => t.pq(...SE.toHall(h, p.pos.x, p.pos.z)), wade = (h, t, p, a, q) => { const [X, Z] = SE.fromHall(h, ...t.uv(a, q)); p.pos.x = X; p.pos.z = Z; };
	const right = (t, dir) => dir * (t.axis === 'z' ? -1 : 1), pick = T => { const L = T.t.to[T.dir]; T.next = L[(T.turn = (T.turn ?? Math.random() * 9 | 0) + 1) % (L.length || 1)] || null; };
	function run(h, dt, p) {
		for (const t of h.tracks) { if (!t.trains) continue; const [a, q] = local(h, t, p), level = Math.abs(p.pos.y - h.y - t.y) < 1.6 && Math.abs(q) < TUN + 5 && Math.abs(a) < WALL + 1;
			for (const T of t.trains) {
				if (T.next === undefined) pick(T); const aboard = level && Math.abs(a) > EDGE + .02 && Math.sign(a) === T.s && (Math.abs(q - T.dir * T.off) < HALF + 3); let want = 0;
				if (ride?.T === T) { riding(h, t, T, p, dt); T.G.visible = true; }
				else { T.clock += dt; let k = T.clock % LOOP; const last = !T.t.to[T.dir].length; if (last && !T.wait) { T.G.visible = false; T.off = 999; T.clock = 0; k = -1; } else if (last && k > IN + STOP - 2) { if (aboard) T.clock -= dt; else if (k > IN + STOP + OUT) T.wait = false; }
					if (k < 0) want = 0; else if (k < IN) { const w = 1 - k / IN; T.off = -FAR * w * w; } else if (k < IN + STOP) { T.off = 0; want = k - IN > .9 && k - IN < STOP - 2 ? 1 : 0; T.left = IN + STOP - k; } else if (k < IN + STOP + OUT) { const w = (k - IN - STOP) / OUT; if (aboard && !last && !ride && !p.dead) { ride = { T, v: 0, from: h.st }; T.off = 0; coming = prepare(T.next.st || T.next, true); say(`출입문을 닫습니다. 다음 역은 ${stationName(T.next)}입니다`); } else T.off = FAR * w * w; } else { if (T.off !== 999) pick(T); T.off = 999; }
					T.G.visible = T.off < 900 && Math.abs(p.pos.y - h.y - t.y) < 9; }
				T.G.position.z = T.dir * (T.off === 999 ? 0 : T.off); if (want && !T.was) { c.tone(880, .1, 'sine', .05); setTimeout(() => c.tone(1175, .16, 'sine', .05), 130); } T.was = want;
				T.open += Math.max(-dt * .9, Math.min(dt * .9, want - T.open)); if (T.G.visible || T.open > 0) { const o = T.open * T.open * (3 - 2 * T.open); slide(T.L, o); slide(T.S, o); } const s = t.shut[T.s]; if (s && typeof s === 'object') s.off = T.open > .7;
				if (level && Math.sign(a) === T.s) { // seats and walls of the car, which move with it
					const b = Math.abs(a); if (T.open <= .7 && b > PW - .4 && b < EDGE + .4) wade(h, t, p, T.s * (b > PW + .15 ? EDGE + .4 : PW - .42), q); else if (b > EDGE) { const f = q - T.dir * (T.off === 999 ? 0 : T.off), gap = Math.abs(((f / GAP) % 1 + 1) % 1 - .5) * GAP, m = gap > .8 ? .7 : 1.12, lo = T.open > .7 && gap < .8 ? EDGE : TP - m, B = Math.max(lo, Math.min(TP + m, b)), F = Math.max(-HALF + .6, Math.min(HALF - .6, f)); if (B !== b || F !== f) wade(h, t, p, T.s * B, q + F - f); } }
			} }
	}
	const say = m => { said = m; toast('🚇 ' + m); };
	function riding(h, t, T, p, dt) {
		const r = ride; if (!r.in) r.v = Math.min(24, r.v + ACC * dt); else r.v = Math.max(.35, Math.sqrt(2 * ACC * Math.max(0, -T.off)));
		const d = r.v * dt; let [a, q] = local(h, t, p); T.off += d; wade(h, t, p, a, q + T.dir * d); game.shake = Math.max(game.shake || 0, Math.min(.045, r.v * .003)); T.G.position.y = Math.sin(T.off * .31) * .005;
		if (!r.in && T.off >= FAR) return swap(h, t, T, p);
		if (r.in && T.off >= -.02) { wade(h, t, p, local(h, t, p)[0], local(h, t, p)[1] - T.dir * T.off); T.off = 0; T.clock = IN; T.wait = true; T.G.position.y = 0; pick(T); ride = null; }
	}
	// in the dark between two stations: the next one takes the place of the last, and everybody on board stays where they are in the train
	function swap(h, t, T, p) {
		const B = coming; coming = null; halls.finish(B); const tb = B.tracks.find(q => q.line === t.line), dir = tb.to[1].includes(h.st) ? -1 : 1, U = tb.trains.find(q => q.dir === dir), [a, q] = local(h, t, p), y = p.pos.y - h.y - t.y, side = (a - T.s * TP) * right(t, T.dir), f = T.dir * q - T.off;
		const head = (H0, k, d) => k.axis === 'z' ? yawOf(H0, 0, d) : yawOf(H0, d, 0), turn = head(B, tb, dir) - head(h, t, T.dir); close(h); cur = B; open(B); U.off = -FAR; U.clock = 0; U.open = 0; B.at = 1; const [X, Z] = SE.fromHall(B, ...tb.uv(U.s * TP + side * right(tb, dir), dir * (f - FAR)));
		p.pos.set(X, B.y + tb.y + Math.max(0, y), Z); p.yaw += turn; p.camYaw += turn; { const c0 = Math.cos(turn), s0 = Math.sin(turn), vx = p.vel.x, vz = p.vel.z; p.vel.x = vx * c0 + vz * s0; p.vel.z = vz * c0 - vx * s0; } SE.level.y = p.pos.y; SE.forget(); c.turned?.(turn); c.snap(); ride = { T: U, v: ride.v, in: true }; U.t = tb; root.visible = false; const g = halls.live.get(B)?.in; if (g) g.visible = true;
		const more = B.tracks.filter(k => k !== tb).map(k => k.line.name); say(`이번 역은 ${stationName(B.st)}입니다${more.length ? `. ${more.join(', ')} 갈아타는 곳` : ''}`);
	}
	// people sitting in the car the player is in
	function dropSeats() { for (const e of seat) { e.gone(); } seat = []; }
	function seats(h, p) {
		let T = null, t = null; for (const k of h.tracks) if (k.trains && Math.abs(p.pos.y - h.y - k.y) < 1.6) { const [a, q] = local(h, k, p); if (Math.abs(a) > PW - 4 && Math.abs(q) < TUN) { t = k; T = k.trains.find(o => o.s === Math.sign(a)); } }
		if (!T || !T.G.visible || T.off > 900) { for (const e of seat) e.man.model.visible = false; return; }
		if (!seat.length) for (let i = 0; i < (c.isMobile ? 4 : 10); i++) { const man = new c.Human({ shirt: MD.SHIRTS[i * 3 % 7], pants: MD.PANTS[i % 5], skin: MD.SKINS[i * 2 % 5], hair: MD.HAIRS[i % 5], longHair: i % 2 === 0, woman: i % 2 === 0, town: true }, p.pos.x, p.pos.z); man.seed = 311 + i * 97; seat.push({ man, i, gone: () => { AS.wantAvatar(man.model, false); man.model.removeFromParent(); } }); }
		const [, q] = local(h, t, p), f = q - T.dir * T.off, car = Math.round(f / CAR - .5) + .5; for (const { man, i } of seat) { const s = i % 2 ? 1 : -1, z = car * CAR + [-1, 0, 1][i % 3] * GAP + ((i * 5) % 7 - 3) * .42, [X, Z] = SE.fromHall(h, ...t.uv(T.s * TP + s * 1.16, z + T.dir * T.off)); const [x0, z0] = t.axis === 'z' ? [-s, 0] : [0, -s]; man.pos.set(X, h.y + t.y + .02, Z); man.yaw = yawOf(h, x0, z0); if (c.real()) AS.wantAvatar(man.model, true, man.seed); man.model.visible = true; if (man.model.userData.rig) { man.model.position.set(X, h.y + t.y + .56, Z); man.model.rotation.set(0, man.yaw, 0); AS.seated(man.model, { lap: true }); } else man.pose({ sit: true }); }
	}
	function prompt() {
		const p = c.player(), h = here(); if (busy) return ''; if (!h) { const e = c.exitsNear(p.pos.x, p.pos.z, 8).find(q => Math.hypot(q.sx - p.pos.x, q.sz - p.pos.z) < 2.2); if (!e) return ''; return `${stationName(e.st)}${e.n ? ` ${e.n}번 출구` : ''} · ${linesAt(e.st).map(l => l.name).join(', ')}`; }
		if (ride) return ride.in ? `이번 역 · ${h.st.name}` : `다음 역 · ${ride.T.next.name}`; const s = halls.prompt(p); if (s) return '';
		for (const t of h.tracks) if (t.trains && Math.abs(p.pos.y - h.y - t.y) < 1.5) { const [a, q] = local(h, t, p); if (Math.abs(q) > PL || Math.abs(a) > WALL) continue; const T = t.trains.find(o => o.s === (Math.sign(a) || 1)), k = T.clock % LOOP; if (Math.abs(a) > EDGE) return T.next ? `곧 출발해요 · 다음 역 ${T.next.name}` : '이 역이 종착역이에요 · 내려 주세요'; if (Math.abs(a) < 1.5) return ''; if (!T.next) return `${t.line.name} 종착역 · 반대쪽에서 타세요`; return `${T.next.name} 방면 · ${k >= IN && k < IN + STOP - 2.5 ? '문이 열렸어요, 지금 타세요' : `${Math.ceil((k < IN ? IN - k : LOOP - k + IN) + 1)}초 뒤 도착`}`; }
		return '';
	}
	// for people on foot who are on another level than where they want to be: the nearest way between the street and the station
	function doorway(x, z) { const h = SE.under.h; let b = null, bd = 1e9; if (h) for (const e of h.exits) { const d = Math.hypot(e.e.sx - x, e.e.sz - z); if (d < bd) { bd = d; b = e; } } if (!b) return null; const [X, Y, Z] = world(h, ...b.foot); return { street: { x: b.e.sx, z: b.e.sz, y: SE.terrain(b.e.sx, b.e.sz) }, foot: { x: X, y: Y, z: Z } }; }
	return { update, prompt, doorway, here, enter, leave, get cur() { return cur; }, get ride() { return ride; }, get busy() { return busy; } };
}
// what the machines and the staff tell: lines with their next stations, and the exits
export const stationHelp = { name: stationName, list: h => !h ? [] : [...h.tracks.map(t => [t.line.name, `${[...t.to[-1], ...t.to[1]].map(s => s.name).join(' · ')} 방면 · 요금 ${FARE}`, t.line.color]), ...h.exits.filter(x => !x.e.none).sort((a, b) => a.e.n - b.e.n).map(x => [`${x.e.n || ''}번 출구`, `${SE.streetName?.(x.e.sx, x.e.sz) || '지상'} 쪽 · ${x.z > 0 ? '앞쪽' : '뒤쪽'} 개찰구`, '#ffd400'])] };
