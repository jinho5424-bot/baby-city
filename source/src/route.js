// The way to the destination along the streets, drawn on the small and the big map. A route is worked out once and kept while the
// player follows it; whoever leaves it gets a new one. Where no street leads (sea, islands, in the air) a dashed line points straight there.
import { NODES, RX, RZ, EDGES, PATCHES, isLand } from './land.js';
import { inSpace } from './space.js';
import * as SE from './seoulland.js';

const P = [], next = [], E = [], id = new Map(); // points, links and stretches of the street net
const add = (x, z) => { P.push([x, z]); next.push([]); return P.length - 1; };
const join = (a, b) => { next[a].push(b); next[b].push(a); E.push([a, b]); };
for (const [i, j] of NODES) id.set(i * 1000 + j, add(RX[i], RZ[j]));
for (const e of EDGES) join(id.get(e.a[0] * 1000 + e.a[1]), id.get(e.b[0] * 1000 + e.b[1]));
const len = (a, b) => Math.hypot(P[a][0] - P[b][0], P[a][1] - P[b][1]);
function onto(x, z, wall) { // the closest point of the street net; wall(x, z): is there a building? Then a street a little farther away, with nothing in between
	const all = []; let best = null, bd = Infinity;
	for (const e of E) { const [ax, az] = P[e[0]], [bx, bz] = P[e[1]], dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), qx = ax + dx * t, qz = az + dz * t, d = Math.hypot(qx - x, qz - z); if (d < bd) { bd = d; best = { e, x: qx, z: qz, d }; } if (wall && d < 90) all.push({ e, x: qx, z: qz, d }); }
	const free = q => { const n = Math.ceil(q.d / 2); for (let i = 1; i < n; i++) if (wall(x + (q.x - x) * i / n, z + (q.z - z) * i / n)) return false; return true; };
	return wall && best.d > 6 && all.sort((a, b) => a.d - b.d).find(q => q.d < bd * 2 + 25 && free(q)) || best;
}
{ // the road up the mountain begins at a street
	const path = PATCHES.find(p => p.path).path, at = onto(path[0][0], path[0][1]); let last = add(at.x, at.z); join(at.e[0], last); join(last, at.e[1]);
	for (const [x, z] of path) { const [a, b] = P[last]; if (Math.hypot(a - x, b - z) < 1) continue; const n = add(x, z); join(last, n); last = n; }
}

const TURN = 14; // metres a corner counts as, so that of two equally long ways the one with fewer corners is taken
function drive(A, B) { // A, B: points from onto()
	if (A.e === B.e) return [[A.x, A.z], [B.x, B.z]];
	const cost = new Map(), from = new Map(), heap = [], put = (c, k) => { let i = heap.push([c, k]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
	const take = () => { const top = heap[0], l = heap.pop(); if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[m][0]) m = c; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
	const bend = (ax, az, b, cx, cz) => { const [x, z] = P[b], u = x - ax, v = z - az, s = cx - x, t = cz - z, n = Math.hypot(u, v) * Math.hypot(s, t); return n < 1e-6 || (u * s + v * t) / n > .8 ? 0 : TURN; };
	const N = P.length, seen = (n, p, c, f) => { const k = n * N + p; if (cost.has(k) && cost.get(k) <= c) return; cost.set(k, c); from.set(k, f); put(c, k); };
	for (const [n, o] of [[A.e[0], A.e[1]], [A.e[1], A.e[0]]]) seen(n, o, Math.hypot(P[n][0] - A.x, P[n][1] - A.z), -1);
	let end = Infinity, last = -1;
	while (heap.length) {
		const [c, k] = take(); if (c > cost.get(k)) continue; if (c >= end) break; const n = Math.floor(k / N), p = k % N;
		if (B.e.includes(n)) { const t = c + Math.hypot(P[n][0] - B.x, P[n][1] - B.z) + bend(...P[p], n, B.x, B.z); if (t < end) { end = t; last = k; } }
		for (const m of next[n]) if (m !== p) seen(m, n, c + len(n, m) + bend(...P[p], n, ...P[m]), k);
	}
	if (last < 0) return null; const out = [[B.x, B.z]]; for (let k = last; k !== -1; k = from.get(k)) out.push(P[Math.floor(k / N)]); out.push([A.x, A.z]); return out.reverse();
}
const wet = (a, b, c, d) => { const n = Math.ceil(Math.hypot(c - a, d - b) / 8); for (let i = 1; i < n; i++) if (!isLand(a + (c - a) * i / n, b + (d - b) * i / n)) return true; return false; };
// { pts: along the streets, empty when there are none, off: how far the player was from them, end: metres from the last street to the goal }
// Seoul: the net of seoulland.js; between it and the old town there are only the two gates
function streetAt(x, z, y) { // the street one is on, not the one with the closest crossing. y: the height, so that a bridge is told from the street under it
	let b = null, bd = 1e9; for (const e of SE.edgesNear(x, z, 60)) { if (SE.E.c[e] > 7) continue; const w = SE.rightWay(e), s = SE.project(w, x, z).s, q = SE.along(w, s), d = Math.hypot(q.x - x, q.z - z) + (y == null ? SE.E.f[e] & SE.F.TUNNEL ? 15 : 0 : Math.min(25, Math.max(0, Math.abs(q.y - y) - 2) * 3)); if (d < bd) { bd = d; b = { e, s, len: w.len, a: SE.E.a[e], b: SE.E.b[e], one: !!(SE.E.f[e] & SE.F.ONE) }; } } return bd < 60 ? b : null;
}
function crossings(x, z, gx, gz, s, g) { // the crossings one passes, with both ends of the first and the last street
	const end = q => q.s * 2 < q.len ? q.a : q.b, pair = k => SE.pair(k);
	if (s && g && s.e === g.e && (!s.one || g.s >= s.s)) return g.s >= s.s ? [s.a, s.b] : [s.b, s.a];
	const L = SE.path(s ? pair(s.one ? s.b : end(s)) : SE.nearest(x, z), g ? pair(g.one ? g.a : end(g)) : SE.nearest(gx, gz), 140000);
	if (s) { const o = L[0] === s.a ? s.b : s.a; if (L[1] !== o) L.unshift(o); } if (g && (L.at(-1) === g.a || L.at(-1) === g.b)) { const o = L.at(-1) === g.a ? g.b : g.a; if (L.at(-2) !== o) L.push(o); }
	return L;
}
function seoulLeg(x, z, gx, gz, y) { // along the streets of Seoul, from and to places in it
	const s = streetAt(x, z, y), g = streetAt(gx, gz), P0 = crossings(x, z, gx, gz, s, g), pts = [];
	for (let i = 1; i < P0.length; i++) { const w = SE.wayPoints(SE.pair(P0[i - 1]), SE.pair(P0[i])); for (const [a, b] of w.p) if (!pts.length || Math.hypot(pts.at(-1)[0] - a, pts.at(-1)[1] - b) > .5) pts.push([a, b, w.hw]); if (pts.length) pts.at(-1)[3] = SE.N.sig[P0[i]] > 0; } // x, z, half the width, traffic lights here?
	 if (!pts.length) pts.push([SE.N.x[P0[0]], SE.N.z[P0[0]]]);
	const trim = (L, X, Z, far) => { // both ends lie beside where one is, not at the last crossing: the closest spot of the first street, which may bend like a hairpin
		let b = null, bd = 1e9, l = 0; for (let i = 1; i < L.length && l < far; i++) { const [a, o] = L[i - 1], [c, d] = L[i], n = (c - a) ** 2 + (d - o) ** 2, t = Math.max(0, Math.min(1, ((X - a) * (c - a) + (Z - o) * (d - o)) / (n || 1))), q = [a + (c - a) * t, o + (d - o) * t, L[i][2]], r = Math.hypot(q[0] - X, q[1] - Z); if (r < bd - .01) { bd = r; b = [i, q]; } l += Math.sqrt(n); }
		if (b) L.splice(0, b[0], b[1]);
	};
	trim(pts, x, z, s ? s.len + .5 : 200); pts.reverse(); trim(pts, gx, gz, g ? g.len + .5 : 200); return pts.reverse();
}
export function plan(x, z, gx, gz, wall, y) {
	const direct = Math.hypot(gx - x, gz - z); if (direct < 30) return { pts: [], off: 0 };
	const here = SE.inSeoul(x, z), there = SE.inSeoul(gx, gz); if (here || there) {
		let pts; if (here && there) pts = seoulLeg(x, z, gx, gz, y); else { const c = here ? gx : x, k = [...SE.GATES.keys()].sort((a, b) => Math.abs(SE.N.x[a] - c) - Math.abs(SE.N.x[b] - c))[0]; if (k === undefined) return { pts: [], off: 0 }; const X = SE.N.x[k], Z = SE.N.z[k], south = here ? plan(X, 18, gx, gz, wall) : plan(x, z, X, 18, wall); pts = here ? [...seoulLeg(x, z, X, Z, y), [X, 18], ...south.pts] : [...south.pts, [X, 18], ...seoulLeg(X, Z, gx, gz)]; }
		return pts.length > 1 ? { pts, off: Math.hypot(pts[0][0] - x, pts[0][1] - z), end: Math.hypot(pts.at(-1)[0] - gx, pts.at(-1)[1] - gz) } : { pts: [], off: 0 };
	}
	const A = onto(x, z, wall), B = onto(gx, gz, wall); if (A.d + B.d > direct || A.d > 260 || wet(x, z, A.x, A.z)) return { pts: [], off: 0 };
	const pts = (drive(A, B) || []).filter((p, i, L) => !i || Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) > .5); return pts.length > 1 ? { pts, off: A.d, end: B.d } : { pts: [], off: 0 };
}

export function createRoute(wall) {
	let R = null, goal = null, seg = 0, best = 0, t0 = -1e9; const now = { from: null, to: null, road: [], left: 0, turn: null };
	const clear = () => { R = goal = null; };
	// p: the player, g: where to go (or nothing), straight: in the air or on the water. Answers what to draw, or null
	function update(p, g, straight) {
		if (!g || inSpace(p.x) !== inSpace(g.x) || inSpace(p.x)) { clear(); return null; }
		const t = performance.now(); now.from = [p.x, p.z]; now.to = [g.x, g.z]; now.turn = null; now.road = []; now.left = Math.hypot(g.x - p.x, g.z - p.z);
		if (straight) { clear(); return now; }
		const make = () => { goal = { x: g.x, z: g.z }; R = plan(p.x, p.z, g.x, g.z, wall); seg = 0; best = R.off; t0 = t; };
		if (!R || Math.hypot(goal.x - g.x, goal.z - g.z) > 12) make(); else if (!R.pts.length && t - t0 > 1500) make();
		if (!R.pts.length) return now;
		let q = nearest(p); if (q.d > Math.max(22, best + 14) && t - t0 > 700) { make(); if (!R.pts.length) return now; q = nearest(p); }
		best = Math.min(best, q.d); seg = q.i; const L = R.pts, road = [[q.x, q.z], ...L.slice(q.i + 1)]; let left = q.d > 8 ? q.d : 0;
		for (let i = 1; i < road.length; i++) {
			const [ax, az] = road[i - 1], [bx, bz] = road[i]; left += Math.hypot(bx - ax, bz - az);
			if (!now.turn && i < road.length - 1) { const u = bx - ax, v = bz - az, s = road[i + 1][0] - bx, w = road[i + 1][1] - bz, n = Math.hypot(u, v) * Math.hypot(s, w); if (n > .01 && (u * s + v * w) / n < .8) now.turn = { right: u * w - v * s > 0, d: left }; }
		}
		now.road = road; if (left > 8) now.left = left + (R.end > 14 ? R.end : 0); return now;
	}
	function nearest(p) { // only a little ahead, so that a way passing close by is not taken for this one
		const L = R.pts; let b = null, along = 0;
		for (let i = seg; i < L.length - 1 && along < 160; i++) { const [ax, az] = L[i], dx = L[i + 1][0] - ax, dz = L[i + 1][1] - az, n = dx * dx + dz * dz, k = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (n || 1))), x = ax + dx * k, z = az + dz * k, d = Math.hypot(x - p.x, z - p.z); if (!b || d < b.d - .01) b = { i, x, z, d }; if (i > seg) along += Math.sqrt(n); }
		return b;
	}
	// to: metres -> pixels, w: width of the line in pixels
	function draw(g, r, to, w) {
		if (!r) return; const path = L => { g.beginPath(); L.forEach((q, i) => { const [x, y] = to(q[0], q[1]); i ? g.lineTo(x, y) : g.moveTo(x, y); }); }, two = (dash, a) => { g.setLineDash(dash); g.strokeStyle = '#3a0030'; g.lineWidth = w * a + Math.max(2, w * .45); g.stroke(); g.strokeStyle = '#ff5fdc'; g.lineWidth = w * a; g.stroke(); };
		g.save(); g.lineJoin = g.lineCap = 'round'; const R0 = r.road, far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) > 7, dash = [w * .1, w * 1.7];
		if (!R0.length) { path([r.from, r.to]); two(dash, .8); } else { if (far(r.from, R0[0])) { path([r.from, R0[0]]); two(dash, .8); } if (far(R0.at(-1), r.to)) { path([R0.at(-1), r.to]); two(dash, .8); } path(R0); two([], 1); }
		g.restore();
	}
	return { update, draw };
}
