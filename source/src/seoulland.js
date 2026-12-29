import * as SCH from './schools.js';
// Seoul at its real size, as plain data: the ground, every street, what stands where. Made from map files by tools/seoul/bake.mjs.
// No meshes here (seoulview.js draws it). It lies north of the old town: east is +x, south is +z, one unit is one metre.
//
// Several things can lie above each other here (bridges, viaducts, tunnels), so the height at a place depends on who is asking:
// at() takes the height the asker is at. Who calls without one gets the answer for `level.y` (see onLevel), usually the player's own height.
export const S = { ready: false, x0: -33500, x1: 4441, z0: -32274, z1: -87 };
export const BASE = 'assets/seoul/', STEP = 20, CHUNK = 2000, OFF = 10000; // OFF: a crossing k of Seoul is the pair [OFF + k, OFF + k] elsewhere in the game
export const inSeoul = (x, z) => S.ready && z < S.z1 && z > S.z0 && x > S.x0 && x < S.x1;
export const level = { y: 0 };
export function onLevel(y, f) { const o = level.y; level.y = y; try { return f(); } finally { level.y = o; } }

// ---------------------------------------------------------------- reading
class Reader { constructor(b) { this.b = b; this.p = 0; } u() { const b = this.b; let v = 0, m = 1, c; do { c = b[this.p++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; } s() { const v = this.u(); return v % 2 ? -(v + 1) / 2 : v / 2; } b8() { return this.b[this.p++]; } t() { const n = this.u(), s = new TextDecoder().decode(this.b.subarray(this.p, this.p + n)); this.p += n; return s; } }
export const io = { url: p => p }; // main.js: the address with the hash of the file
const ahead = new Map(), bytes = async f => { const r = await fetch(io.url(BASE + f)); if (!r.ok) throw new Error(f + ' ' + r.status); return new Uint8Array(await r.arrayBuffer()); };
export function early() { for (const f of ['ground.bin', 'roads.bin', 'names.bin', 'sights.bin', 'schools.bin']) if (!S.ready && !ahead.has(f)) ahead.set(f, bytes(f).catch(() => null)); } // fetched while the start screen is still being read
async function get(f) {
	const had = ahead.get(f); ahead.delete(f); const b = await had || await bytes(f);
	return new Reader(new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()));
}

// ---------------------------------------------------------------- ground
let W = 0, H = 0, G = null; // heights in 10 cm steps
function readGround(r) { W = r.u(); H = r.u(); G = new Int16Array(W * H); for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i, a = i ? G[k - 1] : 0, b = j ? G[k - W] : 0, c = i && j ? G[k - W - 1] : 0; G[k] = r.s() + (i && j ? a + b - c : a + b); } }
export const cornerY = (i, j) => G[Math.max(0, Math.min(H - 1, j)) * W + Math.max(0, Math.min(W - 1, i))] / 10; // grid point, counted from the north-west
// the same two triangles per cell as the mesh
export function terrain(x, z) {
	const u = Math.max(0, Math.min(W - 1.0001, (x - S.x0) / STEP)), v = Math.max(0, Math.min(H - 1.0001, (z - S.z0) / STEP)), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * W + i, q = G[k], r = G[k + 1], s = G[k + W], t = G[k + W + 1];
	return (a + b <= 1 ? q + (r - q) * a + (s - q) * b : t + (s - t) * (1 - a) + (r - t) * (1 - b)) / 10;
}

// ---------------------------------------------------------------- the big buildings one can walk and drive about in (seoulhalls.js)
// { x, z, a: angle, c, s: its cosine and sine, w, d: size, y: height of the ground floor, r: reach, top, floors: [[x0, z0, x1, z1, y0, y1, axis]] in its own place, pit: [x0, z0, x1, z1] with rooms below ground }
export const halls = [];
export const toHall = (h, x, z) => { const u = x - h.x, v = z - h.z; return [u * h.c + v * h.s, -u * h.s + v * h.c]; };
export const fromHall = (h, x, z) => [h.x + x * h.c - z * h.s, h.z + x * h.s + z * h.c];
let hx = 1e9, hz = 1e9, hallNear = [];
const hallsAt = (x, z) => { if (!(Math.abs(x - hx) <= 200 && Math.abs(z - hz) <= 200)) { hx = x; hz = z; hallNear = halls.filter(h => Math.hypot(h.x - x, h.z - z) < h.r + 290); } return hallNear; };
// The subway station the player is in or next to (seoulstations.js). It lies deep below the street, and the two have nothing to do with each other:
// below() says whether somebody at height y is down there. hallAt() is for the street and never finds it, room() finds either
export const under = { h: null };
export const below = (x, z, y = level.y) => { const h = under.h; if (!h || y > h.top) return null; const [u, v] = toHall(h, x, z); return Math.abs(u) < h.w / 2 + 3 && Math.abs(v) < h.d / 2 + 3 ? h : null; };
export const room = (x, z, m = 0, y = level.y) => below(x, z, y) || hallAt(x, z, m);
export const setUnder = h => { const i = halls.indexOf(under.h); if (i >= 0) halls.splice(i, 1); under.h = h; if (h) halls.push(h); hx = NaN; forget(); };
export const hallAt = (x, z, m = 0) => { for (const h of hallsAt(x, z)) { if (h.under) continue; const [u, v] = toHall(h, x, z); if (Math.abs(u) < h.w / 2 + m && Math.abs(v) < h.d / 2 + m) return h; } return null; };
// is there a roof (or an upper floor) over this place?
export function roofed(x, y, z) { const U = below(x, z, y); if (U) return U; const h = hallAt(x, z); if (!h || h.open) return null; const [u, v] = toHall(h, x, z); for (const f of h.floors) if (u > f[0] && u < f[2] && v > f[1] && v < f[3] && Math.min(f[4], f[5]) > y + 1.9) return h; return null; }
// takes the place it needs: level ground, no houses, no streets through it
export function clearSite(h) {
	const m = 8 + (h.flat ? h.more : 0), f = h.flat && h.clear[0], i0 = Math.floor((h.x - h.r - m - S.x0) / STEP), i1 = Math.ceil((h.x + h.r + m - S.x0) / STEP), j0 = Math.floor((h.z - h.r - m - S.z0) / STEP), j1 = Math.ceil((h.z + h.r + m - S.z0) / STEP);
	for (let j = Math.max(0, j0); j <= Math.min(H - 1, j1); j++) for (let i = Math.max(0, i0); i <= Math.min(W - 1, i1); i++) { const [u, v] = toHall(h, S.x0 + i * STEP, S.z0 + j * STEP), o = f ? Math.max(f[0] - u, u - f[2], f[1] - v, v - f[3]) : Math.max(Math.abs(u) - h.w / 2, Math.abs(v) - h.d / 2), k = j * W + i; if (G[k] < -5) continue; const t = Math.max(0, Math.min(1, 1 - (o - 16) / 40)); if (t > 0) G[k] = Math.round(G[k] + ((h.y - .12) * 10 - G[k]) * t); }
	for (const e of edgesNear(h.x, h.z, h.r)) { if (E.c[e] > (h.rails ? 7 : 8) || E.f[e] & F.TUNNEL) continue; for (let i = E.p0[e]; i < E.p0[e + 1] - 1; i++) { const l = Math.hypot(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]); let hit = false; for (let t = 0; t <= l && !hit; t += 4) { const [u, v] = toHall(h, P.x[i] + (P.x[i + 1] - P.x[i]) * t / (l || 1), P.z[i] + (P.z[i + 1] - P.z[i]) * t / (l || 1)); hit = Math.abs(u) < h.w / 2 + 1 && Math.abs(v) < h.d / 2 + 1; } if (hit) { E.c[e] = 9; break; } } }
}

// ---------------------------------------------------------------- streets
export const CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'rail'];
export const N = { n: 0, x: null, z: null, d: null, sig: null, first: null, list: null }; // crossings: place, height above the ground, lights?, and the streets there
export const E = { n: 0, a: null, b: null, c: null, f: null, lanes: null, hw: null, walk: null, med: null, speed: null, name: null, p0: null, len: null }; // streets; p0[e] .. p0[e + 1]: their points
export const P = { n: 0, x: null, z: null, d: null, e: null }; // points; d: height above (below) the ground, 0 = lies on it
export const F = { LINK: 1, ONE: 2, BRIDGE: 4, TUNNEL: 8, RAISED: 16, DUAL: 32, BUS: 64, ISLE: 128 }; // DUAL: the other direction runs to the left of it, with a strip of E.med metres in between. BUS: the inner lanes are for buses. ISLE: with islands to wait on (ISLES)
export let NAMES = [''];
// the islands of the bus stops in the middle of a street: to their left the bus lane (b metres), to their right the other lanes, which give way
export const ISLES = new Map(), TAPER = 22;
function isle(e, L) { const hw = E.hw[e], lw = hw * 2 / E.lanes[e], b = Math.min(lw, 3.3); ISLES.set(e, { b, lw, G: Math.min(2.7, 2 * hw - b - (E.lanes[e] - 1) * 3.02), at: L.map(t => [t - 20, t + 20]) }); }
export function widened(q, t) { let f = 0; for (const [a, b] of q.at) f = Math.max(f, Math.min(1, (t - a) / TAPER + 1, (b - t) / TAPER + 1)); return f * f * (3 - 2 * f); }
// where something `o` metres right of the middle of street e really is, t metres along
export function shift(e, t, o) { const q = ISLES.get(e); if (!q) return o; const f = widened(q, t); if (!(f > 0)) return o; const hw = E.hw[e], x = o + hw, l = q.b + q.G, y = x <= q.lw ? x * q.b / q.lw : l + (x - q.lw) / (2 * hw - q.lw) * (2 * hw - l); return o + (y - x) * f; }
// a place on an island near here for somebody who waits for the bus: { x, y, z, yaw: towards the lane the bus comes along }
export function waiting(x, z, r0, r1, rand) { const L = []; for (const e of edgesNear(x, z, r1)) for (const g of ISLES.get(e)?.at || []) L.push([e, g]); for (let i = 0; i < 6 && L.length; i++) { const [e, [a, b]] = L[rand() * L.length | 0], q = ISLES.get(e), t = a + 3 + rand() * (b - a - 6), p = along(rightWay(e), t), o = q.b - E.hw[e] + .5 + rand() * .7, X = p.x - p.dz * o, Z = p.z + p.dx * o, d = Math.hypot(X - x, Z - z); if (d > r0 && d < r1 && at(X, Z, p.y + 1).walk) return { x: X, z: Z, y: groundAt(X, Z, p.y + 1), yaw: Math.atan2(p.dz, -p.dx) + (rand() - .5) * 1.2 }; } return null; }
// what one reaches from the junction at the end of street e, for the sign in front of it: { left, ahead, right }: [place, street]
export function ways3(e) {
	const w = rightWay(e), q = along(w, w.len), dx = q.dx, dz = q.dz, K = E.b[e], in0 = new Set([K]), todo = [K], best = {}; while (todo.length) { const k = todo.pop(); for (let i = N.first[k]; i < N.first[k + 1]; i++) { const f = N.list[i], o = E.a[f] === k ? E.b[f] : E.a[f]; if (E.c[f] < 7 && !in0.has(o) && Math.hypot(N.x[o] - N.x[K], N.z[o] - N.z[K]) < 48) { in0.add(o); todo.push(o); } } }
	for (const k of in0) for (let i = N.first[k]; i < N.first[k + 1]; i++) { const f = N.list[i], a = E.a[f] === k, o = a ? E.b[f] : E.a[f]; if (E.c[f] > 5 || E.f[f] & F.LINK || in0.has(o) || f === e || !a && E.f[f] & F.ONE) continue; const l = Math.hypot(N.x[o] - N.x[K], N.z[o] - N.z[K]) || 1, ux = (N.x[o] - N.x[K]) / l, uz = (N.z[o] - N.z[K]) / l, c = ux * dx + uz * dz, s = dx * uz - dz * ux, way = c > .75 ? 'ahead' : s < -.6 ? 'left' : s > .6 ? 'right' : null; if (!way) continue; const v = 5 - E.c[f] + Math.max(c, Math.abs(s)); if (!best[way] || v > best[way].v) best[way] = { v, ux, uz, name: NAMES[E.name[f]] }; }
	const used = new Set(); for (const k of ['ahead', 'left', 'right']) { const b = best[k]; if (!b) continue; let st = null, bd = 3600; for (const p of PLACES.stations) { const X = p.x - N.x[K], Z = p.z - N.z[K], d = Math.hypot(X, Z); if (d < 420 || d > bd || (X * b.ux + Z * b.uz) / d < .93 || used.has(p.name)) continue; bd = d; st = p.name; } if (st) used.add(st); b.place = (st || b.name || '').replace(/\s*\(.*\)/, '').replace(/([가-힣0-9]{2,})역$/, '$1'); } return best;
}
const onIsle = (e, i, k, side) => { const q = ISLES.get(e), x = side + E.hw[e]; if (!q || x < q.b || x > q.b + q.G) return false; let t = 0; for (let j = E.p0[e]; j <= i; j++) t += Math.hypot(P.x[j + 1] - P.x[j], P.z[j + 1] - P.z[j]) * (j < i ? 1 : k); return q.at.some(([a, b]) => t > a && t < b); };
const C = 50; let CW = 0, CH_ = 0, cFirst = null, cList = null; // which stretches (numbers of their first point) touch a cell
function readRoads(r) {
	const n = N.n = r.u(); N.x = new Float32Array(n); N.z = new Float32Array(n); N.d = new Float32Array(n); N.sig = new Uint8Array(n); let x = S.x0, z = S.z0;
	for (let i = 0; i < n; i++) { x += r.s(); z += r.s(); N.x[i] = x / 5; N.z[i] = z / 5; const f = r.u(); N.sig[i] = f >> 1; if (f & 1) N.d[i] = r.s() / 10; }
	const m = E.n = r.u(); for (const k of ['a', 'b', 'p0']) E[k] = new Int32Array(m + 1); for (const k of ['c', 'f', 'lanes', 'speed']) E[k] = new Uint8Array(m); E.name = new Uint16Array(m); for (const k of ['hw', 'walk', 'med', 'len']) E[k] = new Float32Array(m);
	let cap = m * 4, px = new Float32Array(cap), pz = new Float32Array(cap), pd = new Float32Array(cap), pe = new Int32Array(cap), p = 0, la = 0;
	for (let e = 0; e < m; e++) {
		const a = E.a[e] = la += r.u(), b = E.b[e] = a + r.s(), f = r.u(); E.c[e] = f & 15; E.f[e] = f >> 4; E.lanes[e] = r.u(); E.hw[e] = r.u() / 10; E.walk[e] = r.u() / 10; if (E.f[e] & F.DUAL) E.med[e] = r.u() / 10; const wait = E.f[e] & F.ISLE ? Array.from({ length: r.u() }, () => r.u()) : null; E.speed[e] = r.u() * 10; if (wait) isle(e, wait); E.name[e] = r.u(); E.p0[e] = p; const k = r.u();
		if (p + k + 2 > cap) { cap = cap * 1.5 + k | 0; const g = (o, T) => { const c = new T(cap); c.set(o); return c; }; px = g(px, Float32Array); pz = g(pz, Float32Array); pd = g(pd, Float32Array); pe = g(pe, Int32Array); }
		const s = p; let X = Math.round(N.x[a] * 5), Z = Math.round(N.z[a] * 5); px[p] = N.x[a]; pz[p] = N.z[a]; pd[p] = N.d[a]; p++;
		for (let i = 0; i < k; i++, p++) { X += r.s(); Z += r.s(); px[p] = X / 5; pz[p] = Z / 5; } px[p] = N.x[b]; pz[p] = N.z[b]; pd[p] = N.d[b]; p++;
		if (r.u()) { for (let i = 0; i < k; i++) pd[s + 1 + i] = r.s() / 10; for (let i = s; i < p; i++) if (Math.abs(pd[i]) <= .25) pd[i] = 0; E.f[e] |= F.RAISED; }
		let L = 0; for (let i = s; i < p; i++) { pe[i] = e; if (i > s) L += Math.hypot(px[i] - px[i - 1], pz[i] - pz[i - 1]); } E.len[e] = L;
	}
	E.p0[m] = p; P.n = p; P.x = px.slice(0, p); P.z = pz.slice(0, p); P.d = pd.slice(0, p); P.e = pe.slice(0, p); NAMES = Array.from({ length: r.u() }, () => r.t()); readCross(r);
	const cnt = N.first = new Int32Array(n + 1); for (let e = 0; e < m; e++) { cnt[E.a[e] + 1]++; cnt[E.b[e] + 1]++; } for (let i = 0; i < n; i++) cnt[i + 1] += cnt[i]; const at = cnt.slice(); N.list = new Int32Array(m * 2); for (let e = 0; e < m; e++) { N.list[at[E.a[e]]++] = e; N.list[at[E.b[e]]++] = e; }
	CW = Math.ceil((S.x1 - S.x0) / C); CH_ = Math.ceil((S.z1 - S.z0) / C); cFirst = new Int32Array(CW * CH_ + 1); const each = f => { for (let e = 0; e < m; e++) { const w = E.hw[e] + E.walk[e] + 1; for (let i = E.p0[e]; i < E.p0[e + 1] - 1; i++) { const i0 = cell(Math.min(P.x[i], P.x[i + 1]) - w - S.x0, CW), i1 = cell(Math.max(P.x[i], P.x[i + 1]) + w - S.x0, CW), j0 = cell(Math.min(P.z[i], P.z[i + 1]) - w - S.z0, CH_), j1 = cell(Math.max(P.z[i], P.z[i + 1]) + w - S.z0, CH_); for (let j = j0; j <= j1; j++) for (let k = i0; k <= i1; k++) f(j * CW + k, i); } } };
	each(k => { cFirst[k + 1]++; }); for (let i = 0; i < CW * CH_; i++) cFirst[i + 1] += cFirst[i]; const to = cFirst.slice(); cList = new Int32Array(cFirst[CW * CH_]); each((k, i) => { cList[to[k]++] = i; }); layCross();
}
// ---- the crossings: over the whole street in one go. e, t: where; l, r: how far to the left and right of the middle of e; w: half as deep; at: 1 at its start, 2 at its end, 0 between junctions; e2: the other direction, if that is a street of its own
export const CROSS = [], ON = new Map(); // ON: street -> [[metres along, half the depth, at, crossing]]
let paveAt = null; const PAVED = new Map(); // cell -> outlines that are asphalt all over: the middle of junctions, and the crossings
const alongE = (e, t) => { let i = E.p0[e], n = E.p0[e + 1] - 2, l; for (; ; i++) { l = Math.hypot(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) || 1e-6; if (t <= l || i >= n) break; t -= l; } const ux = (P.x[i + 1] - P.x[i]) / l, uz = (P.z[i + 1] - P.z[i]) / l; return { x: P.x[i] + ux * t, z: P.z[i] + uz * t, ux, uz }; };
export const BOXES = [];
function readCross(r) {
	CROSS.length = BOXES.length = 0; ON.clear(); PAVED.clear(); paveAt = null; if (r.p >= r.b.length) return; let e = 0; for (let n = r.u(); n--;) { e += r.u(); const c = { e, t: r.u() / 5, l: -r.u() / 10, r: r.u() / 10, w: r.u() / 10, at: 0, e2: -1, t2: 0, at2: 0 }, k = r.u(); c.at = k & 3; if (k & 4) { c.at2 = k >> 3; c.e2 = e + r.s(); c.t2 = r.u() / 5; } CROSS.push(c); }
	let x = Math.round(S.x0 * 5), z = Math.round(S.z0 * 5); for (let n = r.u(); n--;) { const m = r.u(), p = new Float32Array(m * 2); for (let i = 0; i < m; i++) { x += r.s(); z += r.s(); p[i * 2] = x / 5; p[i * 2 + 1] = z / 5; } BOXES.push(p); }
}
function layCross() { // needs the points of the streets
	const put = (p, box) => { let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9; for (let i = 0; i < p.length; i += 2) { ax = Math.min(ax, p[i]); bx = Math.max(bx, p[i]); az = Math.min(az, p[i + 1]); bz = Math.max(bz, p[i + 1]); } const o = { p, x0: ax, x1: bx, z0: az, z1: bz, box }; for (let j = cell(az - S.z0, CH_); j <= cell(bz - S.z0, CH_); j++) for (let i = cell(ax - S.x0, CW); i <= cell(bx - S.x0, CW); i++) { const k = j * CW + i; paveAt[k] = 1; (PAVED.get(k) || PAVED.set(k, []).get(k)).push(o); } };
	paveAt = new Uint8Array(CW * CH_); for (const p of BOXES) put(p, true); const on = (e, q) => (ON.get(e) || ON.set(e, []).get(e)).push(q);
	for (const c of CROSS) { Object.assign(c, alongE(c.e, c.t)); c.nx = -c.uz; c.nz = c.ux; c.axis = Math.abs(c.ux) > Math.abs(c.uz) ? 'x' : 'z'; const w = c.w + .3; put([[-w, c.l], [w, c.l], [w, c.r], [-w, c.r]].flatMap(([a, o]) => [c.x + c.ux * a + c.nx * o, c.z + c.uz * a + c.nz * o]), false); on(c.e, [c.t, c.w, c.at, c]); if (c.e2 >= 0) { on(c.e2, [c.t2, c.w, c.at2, c]); const q = alongE(c.e2, c.t2); c.back = q.ux * c.ux + q.uz * c.uz < 0; } }
	for (const l of ON.values()) l.sort((a, b) => a[0] - b[0]);
}
// asphalt of a junction or a crossing here?
export function paved(x, z) { if (!paveAt) return false; const k = cell(z - S.z0, CH_) * CW + cell(x - S.x0, CW); if (!paveAt[k]) return false; for (const o of PAVED.get(k)) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && inRing(o.p, x, z)) return true; return false; }
export function pavedNear(x0, z0, x1, z1) { const out = new Set(); if (paveAt) for (let j = cell(z0 - S.z0, CH_); j <= cell(z1 - S.z0, CH_); j++) for (let i = cell(x0 - S.x0, CW); i <= cell(x1 - S.x0, CW); i++) for (const o of PAVED.get(j * CW + i) || []) if (o.x1 > x0 && o.x0 < x1 && o.z1 > z0 && o.z0 < z1) out.add(o); return out; }
// the crossing at this place, m metres round about it included
export function crossAt(x, z, m = 0) { for (const e of edgesNear(x, z, 4)) for (const [, , , c] of ON.get(e) || []) { const a = (x - c.x) * c.ux + (z - c.z) * c.uz, o = (x - c.x) * c.nx + (z - c.z) * c.nz; if (Math.abs(a) < c.w + m && o > c.l - m - 1.4 && o < c.r + m + 1.4) return c; } return null; }
const middleOf = e => alongE(e, E.len[e] / 2), inner = new Map();
export const innerE = e => { let v = inner.get(e); if (v === undefined) { const q = middleOf(e); inner.set(e, v = E.len[e] < 50 && paved(q.x, q.z)); } return v; }; // a street that is only a piece of a junction
// where one stops for red on the way w: [[metres along, 'x' or 'z']], in driving order
export function bars(w) {
	if (w.bars) return w.bars; const L = w.bars = []; if (w.e < 0) return L; const e = w.e; for (const [t, d, at] of ON.get(e) || []) if (at !== (w.fwd ? 1 : 2)) { const s = (w.fwd ? t : w.len - t) - d - 1.4; if (s > 2) { const q = along(w, s); L.push([s, Math.abs(q.dx) > Math.abs(q.dz) ? 'x' : 'z']); } } L.sort((a, b) => a[0] - b[0]);
	const K = w.fwd ? E.b[e] : E.a[e]; if (N.sig[K] && !innerE(e) && !(ON.get(e) || []).some(q => q[2] === (w.fwd ? 2 : 1))) { const q = along(w, w.len); L.push([w.len - Math.min(10.8, w.len * .4), Math.abs(q.dx) > Math.abs(q.dz) ? 'x' : 'z']); } return L;
}
export const nextBar = (w, s) => { for (const b of bars(w)) if (b[0] > s) return b; return null; };
const cell = (v, n) => Math.max(0, Math.min(n - 1, Math.floor(v / C)));
// every stretch of street near a place: f(point number, metres from its middle, 0..1 along it)
export function stretches(x, z, f) { const k = cell(z - S.z0, CH_) * CW + cell(x - S.x0, CW); for (let q = cFirst[k]; q < cFirst[k + 1]; q++) { const i = cList[q], ax = P.x[i], az = P.z[i], dx = P.x[i + 1] - ax, dz = P.z[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t; f(i, Math.sqrt(ex * ex + ez * ez), t); } }
export function edgesNear(x, z, r) { const out = new Set(); for (let j = cell(z - r - S.z0, CH_); j <= cell(z + r - S.z0, CH_); j++) for (let i = cell(x - r - S.x0, CW); i <= cell(x + r - S.x0, CW); i++) { const k = j * CW + i; for (let q = cFirst[k]; q < cFirst[k + 1]; q++) out.add(P.e[cList[q]]); } return out; }
const absY = i => terrain(P.x[i], P.z[i]) + P.d[i];
export const pointY = absY;
export const lifted = i => P.d[i] !== 0 || P.d[i + 1] !== 0; // does this stretch leave the ground?
export const covered = e => (E.f[e] & F.TUNNEL) !== 0;

// what one stands on: { y, road: on the asphalt, walk: on the pavement, e: the street, up: not on the ground }
const res = { y: 0, g: 0, road: false, walk: false, e: -1, up: false, i: -1 }; let mx = NaN, mz = NaN, my = NaN;
export function at(x, z, y = level.y) {
	if (x === mx && z === mz && y === my) return res; mx = x; mz = z; my = y;
	const g = res.g = terrain(x, z); let road = false, walk = false, e0 = -1, i0 = -1, best = -1e9, bi = -1, be = -1, br = false, open = false, low = 1e9, li = -1, le = -1, lr = false;
	const k = cell(z - S.z0, CH_) * CW + cell(x - S.x0, CW);
	for (let q = cFirst[k]; q < cFirst[k + 1]; q++) {
		const i = cList[q], e = P.e[i]; if (E.c[e] > 7 && (E.c[e] > 8 || !lifted(i))) continue; const w = E.hw[e] + E.walk[e] + .3, ax = P.x[i], az = P.z[i], dx = P.x[i + 1] - ax, dz = P.z[i + 1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), ex = x - ax - dx * t, ez = z - az - dz * t, d2 = ex * ex + ez * ez; if (d2 > w * w) continue; const side = E.f[e] & F.DUAL && ez * dx - ex * dz < 0 ? E.med[e] : E.walk[e]; if (d2 > (E.hw[e] + side + .3) ** 2) continue;
		const on = d2 < E.hw[e] * E.hw[e];
		if (lifted(i)) { const Y = absY(i) * (1 - t) + absY(i + 1) * t; if (Y < g - .3 && !(covered(e) && g > Y + 5.6)) open = true; if (Y <= y + 1.3 && (Y > best + .01 || on && !br && Y > best - .4)) { best = Y; bi = i; be = e; br = on; } if (Y < low) { low = Y; li = i; le = e; lr = on; } }
		else if (on && E.f[e] & F.ISLE && onIsle(e, i, t, (ez * dx - ex * dz) / Math.hypot(dx, dz))) { if (!road) { walk = true; e0 = e; i0 = i; } }
		else if (on) { road = true; e0 = e; i0 = i; } else if (!road && d2 < (E.hw[e] + side) ** 2) { walk = true; e0 = e; i0 = i; }
	}
	if (!road && paveAt && paveAt[k] && paved(x, z)) { road = true; walk = false; }
	const G1 = g + (road ? 0 : walk ? .15 : 0), under = open ? -1e9 : G1; // where the street lies in a cutting there is no ground above it
	if (bi >= 0 && (best > under || under > y + 1.3) || open && li >= 0) { const low1 = bi < 0; res.y = low1 ? low : best; res.road = low1 ? lr : br; res.walk = !res.road; res.e = low1 ? le : be; res.i = low1 ? li : bi; res.up = true; if (res.walk && E.walk[res.e] > .5) res.y += .15; } else { res.y = G1; res.road = road; res.walk = walk && !road; res.e = e0; res.i = i0; res.up = false; }
	if (deck.f) { const Y = deck.f(x, z, y); if (Y !== null) { res.y = Y; res.road = res.walk = false; res.e = res.i = -1; res.up = true; return res; } }
	for (const h of hallsAt(x, z)) { if (h.under && y > h.top) continue; const u = (x - h.x) * h.c + (z - h.z) * h.s, v = -(x - h.x) * h.s + (z - h.z) * h.c; if (Math.abs(u) > h.w / 2 + 12 || Math.abs(v) > h.d / 2 + 12) continue;
		const pit = h.pit && u > h.pit[0] && u < h.pit[2] && v > h.pit[1] && v < h.pit[3]; let b = pit && !res.up ? -1e9 : res.y > y + 1.3 ? -1e9 : res.y, l = 1e9, f0 = null, found = b > -1e8;
		for (const f of h.floors) { if (u < f[0] || u > f[2] || v < f[1] || v > f[3]) continue; let bt = 0; if (f[6] === 'bowl') { bt = (Math.hypot(u / f[2], v / f[3]) - f[7]) / (1 - f[7]); if (bt < 0 || bt > 1) continue; } const Y = f[6] === 'bowl' ? f[4] + (f[5] - f[4]) * bt : f[6] ? f[4] + (f[5] - f[4]) * (f[6] === 'x' ? (u - f[0]) / (f[2] - f[0]) : (v - f[1]) / (f[3] - f[1])) : f[4]; if (Y <= y + 1.3) { if (Y > b) { b = Y; f0 = f; } } else if (Y < l) { l = Y; } }
		if (f0 || pit && !found && l < 1e8) { res.y = f0 ? b : l; res.road = res.walk = false; res.e = res.i = -1; res.up = true; } else if (h.under && below(x, z, y)) { res.y = y; res.road = res.walk = false; res.e = res.i = -1; res.up = true; } }
	return res;
}
export const forget = () => { mx = NaN; };
export const deck = { f: null, rail: null }; // the floor of the train the player is in: (x, z, y) -> height or null; rail: the lines of the trains, nothing stands on them (trains.js)
export const groundAt = (x, z, y) => at(x, z, y).y;

// ---------------------------------------------------------------- the net of streets for whoever drives
export const isK = n => n[0] >= OFF, pair = k => [OFF + k, OFF + k];
export const edgeOf = (a, b) => { const A = a[0] - OFF, B = b[0] - OFF; let best = -1; for (let q = N.first[A]; q < N.first[A + 1]; q++) { const e = N.list[q]; if ((E.a[e] === A && E.b[e] === B || E.b[e] === A && E.a[e] === B && !(E.f[e] & F.ONE)) && (best < 0 || E.len[e] < E.len[best])) best = e; } return best; };
const drivable = e => E.c[e] < 8;
export function around(n) { const A = n[0] - OFF, out = []; for (let q = N.first[A]; q < N.first[A + 1]; q++) { const e = N.list[q]; if (!drivable(e)) continue; if (E.a[e] === A) out.push(pair(E.b[e])); else if (!(E.f[e] & F.ONE)) out.push(pair(E.a[e])); } if (GATES.has(A)) out.push(GATES.get(A)); return out; }
export const GATES = new Map(); // crossing of Seoul -> the one of the old town it leads to (set in land.js)
export function nearest(x, z, big = 7) { // the closest crossing where cars drive; big: the smallest class of street that will do
	for (const r of [60, 160, 400, 1200, 4000]) { let b = -1, bd = r * r; for (const e of edgesNear(x, z, r)) { if (E.c[e] > big || E.f[e] & F.TUNNEL) continue; for (const k of [E.a[e], E.b[e]]) { const d = (N.x[k] - x) ** 2 + (N.z[k] - z) ** 2; if (d < bd) { bd = d; b = k; } } } if (b >= 0) return pair(b); } return pair(0);
}
// the points of the way from a to b, in driving order: [[x, z, y], ...]
const ways = new Map();
export function wayPoints(a, b) {
	const key = a[0] * 1e6 + b[0]; let w = ways.get(key); if (w) return w; const e = edgeOf(a, b), A = a[0] - OFF; w = { e, p: [], s: [0], len: 0, hw: 3, one: false }; if (e < 0) { const B = b[0] - OFF; w.p = [[N.x[A], N.z[A], 0], [N.x[B] ?? N.x[A], N.z[B] ?? N.z[A], 0]]; } else { w.hw = E.hw[e]; w.one = !!(E.f[e] & F.ONE); w.lanes = E.lanes[e]; w.bus = (E.f[e] & F.BUS) !== 0; w.c = E.c[e]; for (let i = E.p0[e]; i < E.p0[e + 1]; i++) w.p.push([P.x[i], P.z[i], absY(i)]); w.fwd = E.a[e] === A; if (!w.fwd) w.p.reverse(); }
	for (let i = 1; i < w.p.length; i++) w.s.push(w.len += Math.hypot(w.p[i][0] - w.p[i - 1][0], w.p[i][1] - w.p[i - 1][1])); if (ways.size > 4000) ways.clear(); ways.set(key, w); return w;
}
const _at = { x: 0, z: 0, y: 0, dx: 0, dz: 1 };
export function along(w, s) { const S1 = w.s; let i = 1; while (i < S1.length - 1 && S1[i] < s) i++; const a = w.p[i - 1], b = w.p[i], l = S1[i] - S1[i - 1] || 1, t = Math.max(-2, Math.min(3, (s - S1[i - 1]) / l)); _at.x = a[0] + (b[0] - a[0]) * t; _at.z = a[1] + (b[1] - a[1]) * t; _at.y = a[2] + (b[2] - a[2]) * Math.max(0, Math.min(1, t)); _at.dx = (b[0] - a[0]) / l; _at.dz = (b[1] - a[1]) / l; return _at; }
export function project(w, x, z) { let bd = Infinity, bs = 0, side = 0; for (let i = 1; i < w.p.length; i++) { const a = w.p[i - 1], b = w.p[i], dx = b[0] - a[0], dz = b[1] - a[1], l = w.s[i] - w.s[i - 1] || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (l * l))), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez; if (d < bd) { bd = d; bs = w.s[i - 1] + l * t; side = (-(x - a[0]) * dz + (z - a[1]) * dx) / l; } } return { s: bs, d: Math.sqrt(bd), side }; }
// the shortest way between two places as a list of crossings (A*, big streets are quicker); up to `max` crossings looked at
const SPEED = [1.6, 1.45, 1.3, 1.2, 1.05, .9, .8, .5, .01];
export function path(from, to, max = 60000) {
	const A = from[0] - OFF, B = to[0] - OFF, g = new Map([[A, 0]]), prev = new Map(), hp = [], tx = N.x[B], tz = N.z[B], put = (c, k) => { let i = hp.push([c, k]) - 1; while (i) { const p = (i - 1) >> 1; if (hp[p][0] <= hp[i][0]) break; [hp[p], hp[i]] = [hp[i], hp[p]]; i = p; } }, take = () => { const t = hp[0], l = hp.pop(); if (hp.length) { hp[0] = l; for (let i = 0; ;) { let m = i; for (const c of [2 * i + 1, 2 * i + 2]) if (c < hp.length && hp[c][0] < hp[m][0]) m = c; if (m === i) break; [hp[m], hp[i]] = [hp[i], hp[m]]; i = m; } } return t; };
	const h = k => Math.hypot(N.x[k] - tx, N.z[k] - tz) / 1.45; put(h(A), A); const done = new Set(); let n = 0, near = A, nd = h(A);
	while (hp.length && n++ < max) { const [, k] = take(); if (done.has(k)) continue; done.add(k); if (k === B) { near = B; break; } const d = h(k); if (d < nd) { nd = d; near = k; } const c = g.get(k); for (let q = N.first[k]; q < N.first[k + 1]; q++) { const e = N.list[q]; if (!drivable(e) || E.b[e] === k && E.f[e] & F.ONE) continue; const o = E.a[e] === k ? E.b[e] : E.a[e], w = c + E.len[e] / SPEED[E.c[e]] + 4; if (!(g.get(o) <= w)) { g.set(o, w); prev.set(o, k); put(w + h(o), o); } } }
	const out = [near]; while (prev.has(out[0]) && out[0] !== A) out.unshift(prev.get(out[0])); return out;
}
// which neighbour to take next on the way somewhere; the whole way is kept for the next questions
const plans = new Map();
export function hop(from, x, z, opts) {
	const id = Math.round(x / 40) + ',' + Math.round(z / 40); let L = plans.get(id); if (!L) { if (plans.size > 30) plans.clear(); plans.set(id, L = { to: nearest(x, z), next: new Map() }); }
	const k = from[0] - OFF; if (!L.next.has(k)) { const p = path(from, L.to, 9000); for (let i = 1; i < p.length; i++) L.next.set(p[i - 1], p[i]); } const n = L.next.get(k), q = n === undefined ? null : opts.find(o => o[0] === OFF + n); if (q) return q;
	return opts.reduce((b, o) => (N.x[o[0] - OFF] - x) ** 2 + (N.z[o[0] - OFF] - z) ** 2 < (N.x[b[0] - OFF] - x) ** 2 + (N.z[b[0] - OFF] - z) ** 2 ? o : b, opts[0]);
}
// a place on the pavement near here: { x, z, y, e, i, s: side } for people on foot
export function pavement(x, z, r, rand) { const L = [...edgesNear(x, z, r)].filter(e => E.c[e] > 1 && E.c[e] < 7 && !(E.f[e] & F.TUNNEL) && (E.walk[e] > 1 || E.c[e] >= 5)); if (!L.length) return null; const e = L[rand() * L.length | 0], s = E.f[e] & F.DUAL || rand() < .5 ? 1 : -1; return { e, t: rand() * E.len[e], s }; }
export const BIKE = [2.1, 3.3]; // the bicycle road on wide pavements: from .. to, metres from the kerb
export const hasBike = e => E.walk[e] >= 3.7 && E.c[e] > 1 && !(E.f[e] & (F.TUNNEL | F.LINK));
export const walkOff = e => hasBike(e) ? E.hw[e] + (BIKE[1] + E.walk[e]) / 2 : E.walk[e] > 1 ? E.hw[e] + E.walk[e] * .55 : E.hw[e] - .6; // how far from the middle people walk
export const rightWay = e => ({ e, p: [], ...wayPoints(pair(E.a[e]), pair(E.b[e])) });

// ---------------------------------------------------------------- names
export const PLACES = { gu: [], areas: [], stations: [], exits: [], lines: [] }; let gw = 0, gh = 0, guMap = null;
function readNames(r) {
	PLACES.gu = Array.from({ length: r.u() }, () => r.t()); gw = r.u(); gh = r.u(); guMap = new Uint8Array(gw * gh); for (let k = 0; k < gw * gh;) { const v = r.u(), n = r.u(); guMap.fill(v, k, k + n); k += n; }
	{ const c = PLACES.gu.map(() => [0, 0, 0]); for (let k = 0; k < guMap.length; k++) if (guMap[k]) { const q = c[guMap[k] - 1]; q[0] += k % gw; q[1] += k / gw | 0; q[2]++; } PLACES.areas = PLACES.gu.map((name, i) => ({ name, x: S.x0 + c[i][0] / c[i][2] * 100, z: S.z0 + c[i][1] / c[i][2] * 100, n: c[i][2] })).filter(q => q.n > 60); }
	PLACES.stations = Array.from({ length: r.u() }, () => ({ name: r.t(), x: r.s(), z: r.s() })); PLACES.exits = Array.from({ length: r.u() }, () => ({ x: r.s() / 5, z: r.s() / 5, n: r.u() }));
	PLACES.lines = Array.from({ length: r.u() }, () => ({ ref: r.t(), color: r.t(), ways: Array.from({ length: r.u() }, () => { let x = 0, z = 0; const up = r.u() === 1; return Object.assign(Array.from({ length: r.u() }, () => [x += r.s(), z += r.s()]), { up }); /* up: in the open, not in a tunnel */ }), next: Array.from({ length: r.u() }, () => [r.u(), r.u()]) /* stations that follow each other */ }));
}
// the borders between the parts of town, corners cut so that they do not look like stairs
let borders = null;
export function guBorders() {
	if (borders) return borders; const p = borders = new Path2D(), at = (i, j) => guMap[j * gw + i], X = i => S.x0 + i * 100, Z = j => S.z0 + j * 100;
	for (let j = 0; j < gh - 1; j++) for (let i = 0; i < gw - 1; i++) { const a = at(i, j), b = at(i + 1, j), c = at(i, j + 1), d = at(i + 1, j + 1), L = []; if (a !== b) L.push([X(i + .5), Z(j)]); if (b !== d) L.push([X(i + 1), Z(j + .5)]); if (c !== d) L.push([X(i + .5), Z(j + 1)]); if (a !== c) L.push([X(i), Z(j + .5)]); if (L.length === 2) { p.moveTo(...L[0]); p.lineTo(...L[1]); } else for (const q of L) { p.moveTo(...q); p.lineTo(X(i + .5), Z(j + .5)); } }
	return p;
}
let colours = null; // every part of town in a colour of its own
export function guColours() {
	if (colours) return colours; const c = colours = document.createElement('canvas'); c.width = gw; c.height = gh; const g = c.getContext('2d'), im = g.createImageData(gw, gh), C = [[232, 120, 110], [110, 170, 235], [240, 200, 90], [120, 205, 140], [190, 130, 225], [240, 155, 80], [90, 205, 205]];
	for (let k = 0; k < guMap.length; k++) { if (!guMap[k]) continue; const q = C[guMap[k] * 5 % 7]; im.data.set([...q, 255], k * 4); } g.putImageData(im, 0, 0); return c;
}
// the public places by their real names (tools/seoul/sights.mjs): hills, palaces, museums, libraries, offices, public hospitals, stadiums, parks; estates, markets, waters, bridges, streets, crossroads, terminals, tunnels
export const SIGHT = { peak: 0, palace: 1, museum: 2, library: 3, civic: 4, hospital: 5, stadium: 6, park: 7, apt: 8, market: 9, water: 10, bridge: 11, street: 12, cross: 13, terminal: 14, tunnel: 15 };
let sightBins = new Map(), grounds = [], estates = [], spans = [];
function readSights(r) {
	PLACES.sights = new TextDecoder().decode(r.b).split('\n').filter(Boolean).map(l => { const [name, k, x, z, rad, top, line] = l.split('|'); return { name, k: +k, x: +x, z: +z, r: +rad, top: +top, line: line ? Float32Array.from(line.split(' '), (v, i) => +v + (i & 1 ? +z : +x)) : null }; }); sightBins = new Map(); grounds = []; estates = []; spans = [];
	for (const s of PLACES.sights) { if ((s.k === SIGHT.park || s.k === SIGHT.palace) && s.r > 25) grounds.push(s); if (s.k === SIGHT.apt) { let r = 0; for (let i = 0; i < s.line.length; i += 2) r = Math.max(r, Math.hypot(s.line[i] - s.x, s.line[i + 1] - s.z)); s.far = r; estates.push(s); } if (s.k === SIGHT.bridge && /대교$|철교$|^잠수교$|^광진교$/.test(s.name) && s.name !== '노량대교') spans.push(s); if ((s.k === SIGHT.park || s.k === SIGHT.peak || s.k > 7) && s.k !== SIGHT.market && s.k !== SIGHT.terminal) continue; const k = Math.floor(s.x / 200) * 1000 + Math.floor(s.z / 200); sightBins.has(k) ? sightBins.get(k).push(s) : sightBins.set(k, [s]); }
}
export function sightOf(b) { // the public place that is in this building, or null
	if (b.sight !== undefined) return b.sight; if (b.k === KIND.apt) return b.sight = estateAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); let best = null; const p = b.p, own = b.k === KIND.civic || b.k === KIND.hospital || b.k === KIND.hanok;
	for (let i = Math.floor(b.x0 / 200); i <= Math.floor(b.x1 / 200); i++) for (let j = Math.floor(b.z0 / 200); j <= Math.floor(b.z1 / 200); j++) for (const s of sightBins.get(i * 1000 + j) || []) { if (s.x < b.x0 || s.x > b.x1 || s.z < b.z0 || s.z > b.z1 || !own && !s.r || best && best.r >= s.r) continue; let c = false; for (let a = 0, q = p.length - 2; a < p.length; q = a, a += 2) if (p[a + 1] > s.z !== p[q + 1] > s.z && s.x < (p[q] - p[a]) * (s.z - p[a + 1]) / (p[q + 1] - p[a + 1]) + p[a]) c = !c; if (c) best = s; }
	return b.sight = best;
}
export const estateAt = (x, z) => estates.find(s => Math.abs(s.x - x) < s.far && Math.abs(s.z - z) < s.far && inRing(s.line, x, z)) || null; // the housing estate that stands here
export function spanAt(x, z) { let b = null, bd = 22; for (const s of spans) { if (Math.hypot(s.x - x, s.z - z) > s.r + 25) continue; const [ax, az, bx, bz] = s.line, dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < bd) { bd = d; b = s; } } return b; } // the bridge one is on; only the straight ones over the river
export function greenAt(x, z) { let b = null; for (const s of grounds) if (Math.hypot(s.x - x, s.z - z) < s.r * .85 && (!b || s.r < b.r)) b = s; return b; } // the park or palace one is in
export const guAt = (x, z) => PLACES.gu[guMap[Math.max(0, Math.min(gh - 1, Math.round((z - S.z0) / 100))) * gw + Math.max(0, Math.min(gw - 1, Math.round((x - S.x0) / 100)))] - 1] || '서울 외곽';
export function streetName(x, z) { let b = '', bd = 40; stretches(x, z, (i, d) => { const n = E.name[P.e[i]]; if (n && d < bd) { bd = d; b = NAMES[n]; } }); return b; }

// ---------------------------------------------------------------- what stands on it, in squares of 2 km
export const COVER = { town: 0, river: 1, pond: 2, wood: 3, grass: 4, sand: 5, farm: 6, pitch: 7, rock: 8, paved: 9, grave: 10, runway: 11, yard: 12, field: 13 }; // field: the grass of an airfield, where no tree stands
export const KIND = { shop: 0, apt: 1, villa: 2, office: 3, mall: 4, school: 5, plant: 6, church: 7, civic: 8, hotel: 9, roof: 10, house: 11, station: 12, hospital: 13, hanok: 14 };
export const FLOOR = [3.6, 2.9, 3.1, 3.9, 3.6, 3.1, 5, 3.1, 3.1, 3.6, 3.1, 3.1, 3.1, 3.1, 3.4];
const chunks = new Map(), wait = new Map();
function readChunk(r, i, j) {
	const x0 = S.x0 + i * CHUNK, z0 = S.z0 + j * CHUNK, cov = new Uint8Array(200 * 200); for (let k = 0; k < cov.length;) { const v = r.u(), n = r.u(); cov.fill(v, k, k + n); k += n; }
	const B = [], done = (b, p) => { let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9, lo = 1e9, hi = -1e9; for (let q = 0; q < p.length; q += 2) { ax = Math.min(ax, p[q]); bx = Math.max(bx, p[q]); az = Math.min(az, p[q + 1]); bz = Math.max(bz, p[q + 1]); } b.p = p; b.x0 = ax; b.x1 = bx; b.z0 = az; b.z1 = bz; b.id = B.length; b.c = i * 100 + j; if ((b.k === KIND.plant || b.k === KIND.shop || b.k === KIND.mall) && b.real && (b.sight = undefined, sightOf(b)?.r) && b.sight.k < 8) b.k = KIND.civic; if (b.k === KIND.school && b.real) SCH.claim(b); B.push(b); };
	let x = 0, z = 0; for (let n = r.u(); n--;) { const k = r.u(), l = r.u(), h = l & 1 ? r.u() / 2 : 0, m = r.u(), p = new Float32Array(m * 2); for (let q = 0; q < m; q++) { x += r.s(); z += r.s(); p[q * 2] = x0 + x / 4; p[q * 2 + 1] = z0 + z / 4; } const kind = k & 15, L = l >> 1; done({ k: kind, s: k >> 4, L, h: h || L * FLOOR[kind] + .6, real: true }, p); }
	x = z = 0; for (let n = r.u(); n--;) { x += r.s(); z += r.s(); const k = r.u(), L = r.u(), w = r.u() / 4, d = r.u() / 4, a = r.b8() / 128 * Math.PI, c = Math.cos(a), s = Math.sin(a), X = x0 + x / 2, Z = z0 + z / 2, p = new Float32Array(8); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([u, v], q) => { p[q * 2] = X + c * u * w - s * v * d; p[q * 2 + 1] = Z + s * u * w + c * v * d; }); const kind = k & 15; done({ k: kind, s: k >> 4, L, h: L * FLOOR[kind] + .6, real: false }, p); }
	const A = Array.from({ length: r.u() }, () => { const k = r.u(), m = r.u(), p = new Float32Array(m * 2); let u = 0, v = 0; for (let q = 0; q < m; q++) { u += r.s(); v += r.s(); p[q * 2] = x0 + u / 4; p[q * 2 + 1] = z0 + v / 4; } return { k: k & 15, sport: k >> 4, p }; });
	// what really stands here: parts of famous buildings, trees, bus stops, crossings, shops (tools/seoul/real.mjs)
	const real = { trees: [], stops: [], cross: [], shops: [] }; if (r.p < r.b.length) {
		x = z = 0; for (let n = r.u(); n--;) { const kind = r.u(), L = r.u(), h = r.u() / 2, from = r.u() / 2, cone = r.u(), m = r.u(), p = new Float32Array(m * 2); for (let q = 0; q < m; q++) { x += r.s(); z += r.s(); p[q * 2] = x0 + x / 4; p[q * 2 + 1] = z0 + z / 4; } done({ k: kind, s: 0, L, h, from, cone, real: true }, p); }
		const list = (L, f) => { let x = 0, z = 0; for (let n = r.u(); n--;) { x += r.s(); z += r.s(); const X = x0 + x / 2, Z = z0 + z / 2, o = f(X, Z); if (!halls.some(h => Math.abs(h.x - X) < h.r && Math.abs(h.z - Z) < h.r && hallAt(X, Z, 4))) L.push(o); } }; list(real.trees, (x, z) => [x, z]); list(real.stops, (x, z) => [x, z, r.t()]); list(real.cross, (x, z) => [x, z]); list(real.shops, (x, z) => [x, z, r.u()]);
	}
	for (const h of halls) { if (h.under) continue; const R = h.r + (h.clear ? h.more : h.yard ? 45 : 0); if (h.x + R < x0 || h.x - R > x0 + CHUNK || h.z + R < z0 || h.z - R > z0 + CHUNK) continue; // where one of the big buildings stands
		for (let q = B.length - 1; q >= 0; q--) { const b = B[q]; if (b.x1 < h.x - R || b.x0 > h.x + R || b.z1 < h.z - R || b.z0 > h.z + R) continue; let hit = false; const n = b.p.length, t = (x, z) => { const [u, v] = toHall(h, x, z); return Math.abs(u) < h.w / 2 + (h.gap ?? 3) && Math.abs(v) < h.d / 2 + (h.gap ?? 3) || !!h.clear?.some(q => u > q[0] && v > q[1] && u < q[2] && v < q[3]) || v > 0 && !!h.yard?.some(y => u > y[0] && u < y[1] && v < h.d / 2 + Math.min(y[2], h.road ?? 45)); }; for (let i = 0; i < n && !hit; i += 2) { const j = (i + 2) % n, l = Math.ceil(Math.hypot(b.p[j] - b.p[i], b.p[j + 1] - b.p[i + 1]) / 6); for (let s = 0; s < l && !hit; s++) hit = t(b.p[i] + (b.p[j] - b.p[i]) * s / l, b.p[i + 1] + (b.p[j + 1] - b.p[i + 1]) * s / l); } if (hit) B.splice(q, 1); }
		for (let q = 0; q < cov.length; q++) { const [u, v] = toHall(h, x0 + q % 200 * 10 + 5, z0 + (q / 200 | 0) * 10 + 5); if (Math.abs(u) < h.w / 2 + 8 && Math.abs(v) < h.d / 2 + 8 || v > 0 && h.yard?.some(y => u > y[0] - 6 && u < y[1] + 6 && v < h.d / 2 + Math.min(y[2], h.road ?? 45))) cov[q] = h.cover ?? COVER.paved; else if (cov[q] !== COVER.paved && h.clear?.some(k => u > k[0] && v > k[1] && u < k[2] && v < k[3])) cov[q] = COVER.field; } }
	if (deck.rail) deck.rail(B, x0, z0);
	// land that the map calls nothing in particular and where nothing stands near: grass
	const near = new Uint8Array(cov.length), mark = (ax, bx, az, bz, m) => { const i0 = Math.max(0, (ax - x0 - m) / 10 | 0), i1 = Math.min(199, (bx - x0 + m) / 10 | 0), j0 = Math.max(0, (az - z0 - m) / 10 | 0), j1 = Math.min(199, (bz - z0 + m) / 10 | 0); for (let q = j0; q <= j1; q++) near.fill(1, q * 200 + i0, q * 200 + i1 + 1); }; for (const b of B) mark(b.x0, b.x1, b.z0, b.z1, 12);
	for (let k = 0; k < cov.length; k++) if (!cov[k] && !near[k]) cov[k] = COVER.grass;
	return { i, j, x0, z0, cov, B, A, real };
}
// is a point in the outline, or closer to it than r?
export const inRing = (p, x, z, r = 0) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))); if (r && Math.hypot(p[j] + dx * t - x, p[j + 1] + dz * t - z) < r) return true; if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; } return c; };
export const chunkAt = (x, z) => chunks.get(Math.floor((x - S.x0) / CHUNK) * 100 + Math.floor((z - S.z0) / CHUNK));
export const chunkIJ = (i, j) => chunks.get(i * 100 + j);
export const CI = Math.ceil((S.x1 - S.x0) / CHUNK), CJ = Math.ceil((S.z1 - S.z0) / CHUNK);
export function want(i, j) { const k = i * 100 + j; if (i < 0 || j < 0 || i >= CI || j >= CJ) return null; if (chunks.has(k)) return chunks.get(k); if (!wait.has(k)) wait.set(k, get(`c${i}_${j}.bin`).then(r => { const c = readChunk(r, i, j); chunks.set(k, c); return c; }).catch(e => { console.warn('seoul', e); return null; }).finally(() => wait.delete(k))); return wait.get(k); }
export function forgetChunks(x, z, r) { for (const [k, c] of chunks) if (Math.hypot(Math.max(c.x0 - x, 0, x - c.x0 - CHUNK), Math.max(c.z0 - z, 0, z - c.z0 - CHUNK)) > r) chunks.delete(k); }
export const coverAt = (x, z) => { const c = chunkAt(x, z); return c ? c.cov[Math.min(199, (z - c.z0) / 10 | 0) * 200 + Math.min(199, (x - c.x0) / 10 | 0)] : 0; };

export async function loadSeoul(progress = () => {}) {
	let n = 0; const one = async (f, read) => { const r = await get(f); read(r); progress(++n / 3); };
	await Promise.all([one('ground.bin', readGround), one('roads.bin', readRoads), one('names.bin', readNames), one('sights.bin', readSights).catch(() => { }), one('schools.bin', r => SCH.read(r.b)).catch(() => { })]); S.ready = true;
}
