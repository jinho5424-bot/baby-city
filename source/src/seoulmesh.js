// The shapes of Seoul: turns the plain data of seoulland.js into triangles. No textures and no scene here (seoulview.js has those).
// Everything is measured from the middle of its own piece (ox, oz), so that far from the middle of the map nothing trembles.
import * as SE from './seoulland.js';
import { S, STEP, E, N, P, F, KIND, FLOOR, cornerY, terrain, pointY, lifted, stretches, edgesNear, at, coverAt, chunkAt } from './seoulland.js';

// ---------------------------------------------------------------- a growing heap of triangles
export class Buf {
	constructor(ox, oz) { this.ox = ox; this.oz = oz; this.n = 0; this.m = 0; this.p = new Float32Array(3072); this.q = new Int8Array(4096); this.u = new Float32Array(2048); this.c = new Uint8Array(4096); this.i = new Uint32Array(6144); }
	v(x, y, z, nx, ny, nz, u, v, r, g, b) {
		const n = this.n++; if (n * 3 + 3 > this.p.length) for (const k of ['p', 'q', 'u', 'c']) { const o = this[k], a = this[k] = new o.constructor(o.length * 2); a.set(o); }
		this.p[n * 3] = x - this.ox; this.p[n * 3 + 1] = y; this.p[n * 3 + 2] = z - this.oz; this.q[n * 4] = nx * 127; this.q[n * 4 + 1] = ny * 127; this.q[n * 4 + 2] = nz * 127; this.u[n * 2] = u; this.u[n * 2 + 1] = v; this.c[n * 4] = r; this.c[n * 4 + 1] = g; this.c[n * 4 + 2] = b; this.c[n * 4 + 3] = 255; return n;
	}
	t(a, b, c) { if (this.m + 3 > this.i.length) { const o = this.i; this.i = new Uint32Array(o.length * 2); this.i.set(o); } this.i[this.m++] = a; this.i[this.m++] = b; this.i[this.m++] = c; }
	// an upright wall from a to b, seen from its right-hand side when walking from a to b with area() > 0 outlines
	wall(ax, az, bx, bz, a0, a1, b0, b1, u0, u1, va0, va1, vb0, vb1, c) {
		const ex = bx - ax, ez = bz - az, l = Math.hypot(ex, ez) || 1, nx = ez / l, nz = -ex / l, i = this.v(ax, a0, az, nx, 0, nz, u0, va0, ...c); this.v(ax, a1, az, nx, 0, nz, u0, va1, ...c); this.v(bx, b0, bz, nx, 0, nz, u1, vb0, ...c); this.v(bx, b1, bz, nx, 0, nz, u1, vb1, ...c);
		this.t(i, i + 1, i + 2); this.t(i + 2, i + 1, i + 3);
	}
	// flat, seen from above; y(x, z) or a number; uv in metres / s
	flat(p, y, c, s = 4, up = 1) { const Y = typeof y === 'number' ? null : y, n0 = this.n; let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; for (let i = 0; i < p.length; i += 2) this.v(p[i], Y ? Y(p[i], p[i + 1]) : y, p[i + 1], 0, up, 0, (p[i] - this.ox) / s, (p[i + 1] - this.oz) / s, ...c); for (let i = 2; i < p.length / 2; i++) (a > 0) === (up > 0) ? this.t(n0, n0 + i, n0 + i - 1) : this.t(n0, n0 + i - 1, n0 + i); }
	box(x0, y0, z0, x1, y1, z1, c, s = 4) { const p = [x0, z0, x1, z0, x1, z1, x0, z1]; for (let i = 0, j = 6; i < 8; j = i, i += 2) { const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); this.wall(p[j], p[j + 1], p[i], p[i + 1], y0, y1, y0, y1, 0, l / s, y0 / s, y1 / s, y0 / s, y1 / s, c); } this.flat(p, y1, c, s); }
}
export const area = p => { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; };
export const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

// ---------------------------------------------------------------- lying on the ground exactly: outlines cut along the triangles of the ground
const cutBy = (p, f) => { const o = [], n = p.length; let ax = p[n - 2], az = p[n - 1], fa = f(ax, az); for (let i = 0; i < n; i += 2) { const bx = p[i], bz = p[i + 1], fb = f(bx, bz); if (fa >= 0 !== fb >= 0) { const t = fa / (fa - fb); o.push(ax + (bx - ax) * t, az + (bz - az) * t); } if (fb >= 0) o.push(bx, bz); ax = bx; az = bz; fa = fb; } return o; };
export function drape(B, p, lift, c, s = 4) { // p: a convex outline
	let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
	const i0 = Math.floor((x0 - S.x0) / STEP), i1 = Math.floor((x1 - S.x0) / STEP), j0 = Math.floor((z0 - S.z0) / STEP), j1 = Math.floor((z1 - S.z0) / STEP), sgn = area(p) > 0;
	for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
		const X = S.x0 + i * STEP, Z = S.z0 + j * STEP; let q = p; if (i0 < i1) { q = cutBy(q, x => x - X); if (q.length) q = cutBy(q, x => X + STEP - x); } if (j0 < j1) { if (q.length) q = cutBy(q, (x, z) => z - Z); if (q.length) q = cutBy(q, (x, z) => Z + STEP - z); } if (q.length < 6) continue;
		const a = cornerY(i, j), b = cornerY(i + 1, j), d = cornerY(i, j + 1), e = cornerY(i + 1, j + 1), flat = Math.abs(a + e - b - d) < .03;
		for (const k of flat ? [0] : [0, 1]) {
			const w = flat ? q : cutBy(q, k ? (x, z) => x - X + z - Z - STEP : (x, z) => STEP - (x - X) - (z - Z)); if (w.length < 6) continue;
			const gx = (k ? e - d : b - a) / STEP, gz = (k ? e - b : d - a) / STEP, l = 1 / Math.hypot(gx, 1, gz), nx = -gx * l, ny = l, nz = -gz * l, n0 = B.n;
			for (let v = 0; v < w.length; v += 2) { const u = w[v] - X, t = w[v + 1] - Z; B.v(w[v], (k ? e + gx * (u - STEP) + gz * (t - STEP) : a + gx * u + gz * t) + lift, w[v + 1], nx, ny, nz, (w[v] - B.ox) / s, (w[v + 1] - B.oz) / s, ...c); }
			for (let v = 2; v < w.length / 2; v++) sgn ? B.t(n0, n0 + v, n0 + v - 1) : B.t(n0, n0 + v - 1, n0 + v);
		}
	}
}
// where a line on the ground crosses the edges of the ground's triangles: f(ax, az, bx, bz) for each part
export function along(ax, az, bx, bz, f) {
	const T = [0, 1], put = (a, b) => { if (Math.abs(b - a) < 1e-6) return; for (let k = Math.ceil(Math.min(a, b) / STEP); k * STEP < Math.max(a, b); k++) { const t = (k * STEP - a) / (b - a); if (t > .001 && t < .999) T.push(t); } }; put(ax - S.x0, bx - S.x0); put(az - S.z0, bz - S.z0); put(ax - S.x0 + az - S.z0, bx - S.x0 + bz - S.z0);
	T.sort((a, b) => a - b); for (let i = 1; i < T.length; i++) if (T[i] - T[i - 1] > 1e-4) f(ax + (bx - ax) * T[i - 1], az + (bz - az) * T[i - 1], ax + (bx - ax) * T[i], az + (bz - az) * T[i]);
}

// ---------------------------------------------------------------- the ground of a tile of 400 m
export const TILE = 400, CELLS = TILE / STEP;
//             town            river           pond            wood           grass           sand             farm            pitch           rock             paved            grave          runway         yard
const TINT = [[176, 172, 164], [128, 124, 104], [110, 120, 100], [84, 110, 62], [126, 148, 84], [214, 196, 156], [138, 150, 88], [120, 158, 92], [150, 146, 136], [168, 166, 160], [118, 142, 82], [112, 114, 118], [160, 156, 148]];
export const tintOf = k => TINT[k] || TINT[0];
const HARD = new Set([0, 9, 11, 12]);
const cuts = (x0, z0) => { const L = []; for (const e of edgesNear(x0 + TILE / 2, z0 + TILE / 2, TILE / 2 + 20)) if (E.f[e] & F.RAISED) for (let i = E.p0[e]; i < E.p0[e + 1] - 1; i++) if (P.d[i] < -.25 || P.d[i + 1] < -.25) L.push(i); return L; };
// is there no ground here, because a street runs in a cutting below?
const hole = (L, x, z, g, m = .3) => { for (const i of L) { const e = P.e[i], ax = P.x[i], az = P.z[i], dx = P.x[i + 1] - ax, dz = P.z[i + 1] - az, w = E.hw[e] + E.walk[e] + m, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)); if ((ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2 > w * w) continue; const Y = pointY(i) * (1 - t) + pointY(i + 1) * t; if (Y < g - .3 && !(E.f[e] & F.TUNNEL && g > Y + 5.6)) return true; } return false; };
export function ground(soft, hard, x0, z0) {
	const I = Math.round((x0 - S.x0) / STEP), J = Math.round((z0 - S.z0) / STEP), n = CELLS, L = cuts(x0, z0), cut = new Set();
	for (const i of L) { const w = E.hw[P.e[i]] + 4, a = Math.min(P.x[i], P.x[i + 1]) - w, b = Math.max(P.x[i], P.x[i + 1]) + w, c = Math.min(P.z[i], P.z[i + 1]) - w, d = Math.max(P.z[i], P.z[i + 1]) + w; for (let j = Math.max(0, Math.floor((c - z0) / STEP)); j <= Math.min(n - 1, Math.floor((d - z0) / STEP)); j++) for (let k = Math.max(0, Math.floor((a - x0) / STEP)); k <= Math.min(n - 1, Math.floor((b - x0) / STEP)); k++) cut.add(j * n + k); }
	const H = SE.halls.filter(h => Math.abs(h.x - x0 - TILE / 2) < TILE / 2 + h.r && Math.abs(h.z - z0 - TILE / 2) < TILE / 2 + h.r && !h.open), under = (x, z) => H.some(h => { const [u, v] = SE.toHall(h, x, z); return Math.abs(u) < h.w / 2 - 1 && Math.abs(v) < h.d / 2 - 1; });
	if (H.length) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let c = 0; for (let v = 0; v < 5; v++) for (let u = 0; u < 5; u++) if (under(x0 + (i + u / 4) * STEP, z0 + (j + v / 4) * STEP)) c++; if (c) cut.add(j * n + i); }
	for (let j = 0; j < n; j++) if (z0 + (j + 1) * STEP > S.z1 + 1) for (let i = 0; i < n; i++) cut.add(j * n + i); // south of the border lies the old town
	const col = [], kind = [], ids = [new Map(), new Map()], nor = (i, j) => { const gx = (cornerY(i + 1, j) - cornerY(i - 1, j)) / 40, gz = (cornerY(i, j + 1) - cornerY(i, j - 1)) / 40, l = 1 / Math.hypot(gx, 1, gz); return [-gx * l, l, -gz * l]; };
	for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { let r = 0, g = 0, b = 0, h = 0; const x = x0 + i * STEP, z = z0 + j * STEP, X = q => Math.max(x0 + .5, Math.min(x0 + TILE - .5, x + q)), Z = q => Math.max(z0 + .5, Math.min(z0 + TILE - .5, z + q)); for (const [u, v] of [[-5, -5], [5, -5], [-5, 5], [5, 5]]) { const k = coverAt(X(u), Z(v)), c = TINT[k] || TINT[0]; r += c[0]; g += c[1]; b += c[2]; } const k = .9 + .2 * hash(I + i, J + j); col.push([Math.min(255, r / 4 * k), Math.min(255, g / 4 * k), Math.min(255, b / 4 * k)]); }
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
		let h = 0; for (const [u, v] of [[5, 5], [15, 5], [5, 15], [15, 15]]) if (HARD.has(coverAt(x0 + i * STEP + u, z0 + j * STEP + v))) h++; const b = h > 1 ? 1 : 0, B = b ? hard : soft, s = b ? 4 : 5;
		const vert = (u, v) => { const k = v * (n + 1) + u, m = ids[b]; let q = m.get(k); if (q === undefined) { const c = col[k]; m.set(k, q = B.v(x0 + u * STEP, cornerY(I + u, J + v), z0 + v * STEP, ...nor(I + u, J + v), (u * STEP - TILE / 2) / s, (v * STEP - TILE / 2) / s, ...c)); } return q; };
		if (!cut.has(j * n + i)) { const a = vert(i, j), q = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1); B.t(a, c, q); B.t(q, c, d); continue; }
		const M = 8, w = STEP / M, c = col[j * (n + 1) + i], N0 = nor(I + i, J + j); for (let v = 0; v < M; v++) for (let u = 0; u < M; u++) { const x = x0 + i * STEP + u * w, z = z0 + j * STEP + v * w; if (z + w / 2 > S.z1 || H.length && under(x + w / 2, z + w / 2) || hole(L, x + w / 2, z + w / 2, terrain(x + w / 2, z + w / 2), 1)) continue; const p = [[x, z], [x + w, z], [x, z + w], [x + w, z + w]].map(([X, Z]) => B.v(X, terrain(X, Z), Z, ...N0, (X - B.ox) / s, (Z - B.oz) / s, ...c)); B.t(p[0], p[2], p[1]); B.t(p[1], p[2], p[3]); }
	}
	// a hem hangs down all round, so that no gap shows towards the coarse ground of the distance
	for (let k = 0; k < n; k++) for (const [a, b, c, d] of [[k + 1, 0, k, 0], [k, n, k + 1, n], [0, k, 0, k + 1], [n, k + 1, n, k]]) { const xa = x0 + a * STEP, za = z0 + b * STEP, xb = x0 + c * STEP, zb = z0 + d * STEP, ya = cornerY(I + a, J + b), yb = cornerY(I + c, J + d), q = col[b * (n + 1) + a]; if (H.length) { let some = false; for (let i = 0; i <= 8; i++) some ||= under(xa + (xb - xa) * i / 8, za + (zb - za) * i / 8); if (some) { for (let i = 0; i < 8; i++) { const f = (u, v, t) => u + (v - u) * t, A = i / 8, C = (i + 1) / 8, m = (A + C) / 2; if (!under(f(xa, xb, m), f(za, zb, m))) soft.wall(f(xa, xb, C), f(za, zb, C), f(xa, xb, A), f(za, zb, A), f(ya, yb, C) - 9, f(ya, yb, C), f(ya, yb, A) - 9, f(ya, yb, A), 0, 1, 0, 2, 0, 2, q); } continue; } } soft.wall(xb, zb, xa, za, yb - 9, yb, ya - 9, ya, 0, 4, 0, 2, 0, 2, q); }
}
export function ponds(B, x0, z0) { // small water: a sheet over the ground where the map has a pond or a stream
	for (let j = 0; j < CELLS * 2; j++) for (let i = 0; i < CELLS * 2; i++) { const x = x0 + i * 10, z = z0 + j * 10; if (coverAt(x + 5, z + 5) !== 2) continue; const m = Math.min(terrain(x, z), terrain(x + 10, z), terrain(x, z + 10), terrain(x + 10, z + 10)); B.flat([x, z, x + 10, z, x + 10, z + 10, x, z + 10], (X, Z) => Math.min(terrain(X, Z) + .35, m + 1.2), [255, 255, 255], 6); }
}

// ---------------------------------------------------------------- streets
const ends = new Map(); // crossing -> for each of its streets: how far the pavement on either side stays back
function corner(k) {
	let q = ends.get(k); if (q) return q; const L = []; for (let i = N.first[k]; i < N.first[k + 1]; i++) { const e = N.list[i]; if (E.c[e] > 7) continue; for (const s of E.a[e] === E.b[e] ? [0, 1] : [E.a[e] === k ? 0 : 1]) { const a = s ? E.p0[e + 1] - 1 : E.p0[e]; let b = a; const d = s ? -1 : 1; do b += d; while (b > E.p0[e] && b < E.p0[e + 1] - 1 && Math.hypot(P.x[b] - P.x[a], P.z[b] - P.z[a]) < 3); L.push({ e, s, a: Math.atan2(P.z[b] - P.z[a], P.x[b] - P.x[a]), hw: E.hw[e], w: E.f[e] & F.DUAL ? s ? [E.walk[e], E.med[e]] : [E.med[e], E.walk[e]] : [E.walk[e], E.walk[e]], in: [0, 0], out: [0, 0] }); } }
	L.sort((a, b) => a.a - b.a); const n = L.length;
	if (n > 1) for (let i = 0; i < n; i++) { const A = L[i], B = L[(i + 1) % n]; let th = B.a - A.a; if (th <= 0) th += Math.PI * 2; const s = Math.sin(th), c = Math.cos(th), f = (a, b) => { if (Math.abs(s) < .3) return c < 0 ? 0 : 30; return Math.max(-(a + b), Math.min(38, (b + a * c) / s)); }; // A's side towards B is its right (index 1) when looking away from the crossing
		A.in[1] = f(A.hw, B.hw); A.out[1] = f(A.hw + A.w[1], B.hw + B.w[0]); B.in[0] = f(B.hw, A.hw); B.out[0] = f(B.hw + B.w[0], A.hw + A.w[1]); }
	q = new Map(); for (const o of L) q.set(o.e * 2 + o.s, o); if (ends.size > 6000) ends.clear(); ends.set(k, q); return q;
}
export function lineOf(e) { // its points with the direction across at each, lengths, and heights
	const a = E.p0[e], n = E.p0[e + 1] - a, p = [], s = [0]; for (let i = 0; i < n; i++) { const k = a + i, d0 = i ? [P.x[k] - P.x[k - 1], P.z[k] - P.z[k - 1]] : null, d1 = i < n - 1 ? [P.x[k + 1] - P.x[k], P.z[k + 1] - P.z[k]] : null, u = d0 || d1, w = d1 || d0, lu = Math.hypot(...u) || 1, lw = Math.hypot(...w) || 1; let mx = -(u[1] / lu + w[1] / lw), mz = u[0] / lu + w[0] / lw; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; const c = Math.max(.5, mx * -w[1] / lw + mz * w[0] / lw); p.push([P.x[k], P.z[k], mx / c, mz / c, P.d[k] ? pointY(k) : NaN, k]); if (i) s.push(s[i - 1] + lu); }
	return { e, p, s, len: s.at(-1), hw: E.hw[e], walk: E.walk[e], dual: (E.f[e] & F.DUAL) !== 0, med: E.med[e], up: (E.f[e] & F.RAISED) !== 0 };
}
export const spot = (w, t, o) => { // the place t metres along and o metres to the right
	let i = 1; while (i < w.s.length - 1 && w.s[i] < t) i++; const a = w.p[i - 1], b = w.p[i], l = w.s[i] - w.s[i - 1] || 1, k = (t - w.s[i - 1]) / l, q = Math.max(0, Math.min(1, k)), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, e = k - q; return [a[0] + (b[0] - a[0]) * q + dx * e * l + (a[2] + (b[2] - a[2]) * q) * o, a[1] + (b[1] - a[1]) * q + dz * e * l + (a[3] + (b[3] - a[3]) * q) * o, dx, dz];
};
const levelAt = (w, t) => { let i = 1; while (i < w.s.length - 1 && w.s[i] < t) i++; const a = w.p[i - 1][5], l = w.s[i] - w.s[i - 1] || 1, k = Math.max(0, Math.min(1, (t - w.s[i - 1]) / l)); return pointY(a) * (1 - k) + pointY(a + 1) * k; };
const liftAt = (w, t) => { if (!w.up) return false; let i = 1; while (i < w.s.length - 1 && w.s[i] < t) i++; return lifted(w.p[i - 1][5]); };
// a band along the street between two distances from its middle; from and to can differ on both of its sides (cut slanted at corners)
export function band(B, w, o0, o1, a0, a1, b0, b1, lift, c, s, inside, kerb) {
	const st = w.s.filter(v => v > Math.max(a0, a1) + .4 && v < Math.min(b0, b1) - .4), A = [[a0, a1], ...st.map(v => [v, v]), [b0, b1]], fine = [];
	for (let i = 1; i < A.length; i++) { const n = Math.max(1, Math.ceil((A[i][0] - A[i - 1][0]) / 40)); for (let k = 0; k < n; k++) fine.push([A[i - 1][0] + (A[i][0] - A[i - 1][0]) * k / n, A[i - 1][1] + (A[i][1] - A[i - 1][1]) * k / n]); } fine.push(A.at(-1));
	for (let i = 1; i < fine.length; i++) { const f = fine[i - 1], g = fine[i], m = (f[0] + g[0]) / 2, h = spot(w, m, 0); if (!inside(h[0], h[1])) continue; if (g[0] - f[0] < .05 && g[1] - f[1] < .05) continue; const p = spot(w, f[0], o0), q = spot(w, g[0], o0), r = spot(w, g[1], o1), t = spot(w, f[1], o1), out = [p[0], p[1], q[0], q[1], r[0], r[1], t[0], t[1]];
		if (liftAt(w, m)) { const y0 = levelAt(w, f[0]) + lift, y1 = levelAt(w, g[0]) + lift, i0 = B.n; [[0, y0], [2, y1], [4, y1], [6, y0]].forEach(([k, y]) => B.v(out[k], y, out[k + 1], 0, 1, 0, (out[k] - B.ox) / s, (out[k + 1] - B.oz) / s, ...c)); area(out) > 0 ? (B.t(i0, i0 + 2, i0 + 1), B.t(i0, i0 + 3, i0 + 2)) : (B.t(i0, i0 + 1, i0 + 2), B.t(i0, i0 + 2, i0 + 3)); if (kerb) kerb(p, q, y0 - lift, y1 - lift, m); }
		else { drape(B, out, lift, c, s); if (kerb) kerb(p, q, NaN, NaN, m); } }
}
const ASPH = [255, 255, 255], ALLEY = [226, 224, 220], PAVE = [255, 255, 255], KERB = [196, 194, 188], CONC = [206, 203, 196], DECK = [178, 178, 174];
export const roadTint = e => E.c[e] === 7 ? ALLEY : ASPH;
// a short piece inside a big junction: nothing but asphalt
export const within = e => E.len[e] < 34 && (E.f[e] & F.ONE) !== 0 && E.c[e] < 5 && [E.a[e], E.b[e]].every(k => { let n = 0; for (let i = N.first[k]; i < N.first[k + 1]; i++) if (E.c[N.list[i]] < 6 && E.name[N.list[i]] !== E.name[e]) n++; return n > 0; });
// the parts of a pavement that do not lie on the asphalt of another street
function clear(w, o0, o1, i0, u0, i1, u1) {
	const a = Math.max(i0, u0), b = Math.min(i1, u1), on = (t, o) => { const p = spot(w, t, o), q = at(p[0], p[1], w.up ? levelAt(w, t) : 1e4); return q.road && q.e !== w.e; };
	if (b - a < 1) return on((i0 + i1) / 2, o0) || on((u0 + u1) / 2, o1) ? [] : [[i0, u0, i1, u1]]; if (Math.abs(i0 - u0) > 3 && on((i0 + u0) / 2, i0 < u0 ? o0 : o1)) i0 = u0 = a; if (Math.abs(i1 - u1) > 3 && on((i1 + u1) / 2, i1 > u1 ? o0 : o1)) i1 = u1 = b; const all = [[i0, u0, i1, u1]]; const n = Math.max(1, Math.ceil((b - a) / 4)), free = []; let bad = 0;
	for (let i = 0; i < n; i++) { const t = a + (b - a) * (i + .5) / n, ok = !on(t, o0) && !on(t, o1); free.push(ok); if (!ok) bad++; }
	if (!bad) return all; const L = []; for (let i = 0; i < n; i++) if (free[i]) { let j = i; while (j + 1 < n && free[j + 1]) j++; const p = a + (b - a) * i / n, q = a + (b - a) * (j + 1) / n; L.push([i ? p : i0, i ? p : u0, j === n - 1 ? i1 : q, j === n - 1 ? u1 : q]); i = j; } return L;
}
// near: also kerbs. B: { road, walk, conc, light, gravel, steel }
export function streets(B, x0, z0, size, near) {
	const inside = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size, seen = new Set(), rails = [];
	for (const e of edgesNear(x0 + size / 2, z0 + size / 2, size / 2 + 45)) {
		if (E.len[e] < .3) continue; const w = lineOf(e), c = E.c[e]; if (c > 8) continue;
		if (c === 8) { if (E.f[e] & F.TUNNEL) continue; band(B.gravel, w, -2.4, 2.4, 0, 0, w.len, w.len, .05, [150, 144, 136], 3, inside); for (const o of [-.75, .75]) band(B.steel, w, o - .06, o + .06, 0, 0, w.len, w.len, .16, [150, 128, 110], 3, inside); if (w.up) deck(B, w, inside, rails, near); continue; }
		band(B.road, w, -w.hw, w.hw, 0, 0, w.len, w.len, .02, roadTint(e), 8, inside);
		if (w.walk > .5 || w.dual && w.med > .15) { const a = corner(E.a[e]).get(e * 2), b = corner(E.b[e]).get(e * 2 + 1), m = w.len * .49;
			for (const s of [-1, 1]) { const mid = w.dual && s < 0, wide = mid ? w.med : w.walk; if (wide < (mid ? .15 : .5) || mid && within(e)) continue; const g = s > 0 ? 1 : 0, h = 1 - g, back = k => mid && N.sig[k] ? 5.6 : 0, i0 = Math.min(m, a.in[g] + back(E.a[e])), o0 = Math.min(m, a.out[g] + back(E.a[e])), i1 = w.len - Math.min(m, b.in[h] + back(E.b[e])), o1 = w.len - Math.min(m, b.out[h] + back(E.b[e])); // seen from the far end, right and left change places
				for (const f of clear(w, s * (w.hw + wide * .25), s * (w.hw + wide * .8), i0, o0, i1, o1)) band(mid && wide < 1.2 ? B.conc : B.walk, w, s * w.hw, s * (w.hw + wide), f[0], f[1], f[2], f[3], .15, PAVE, 4, inside, !near ? null : (p, q, y0, y1) => { const put = (ax, az, bx, bz, ya, yb) => { if (s < 0) [ax, az, bx, bz, ya, yb] = [bx, bz, ax, az, yb, ya]; const l = Math.hypot(bx - ax, bz - az); B.conc.wall(ax, az, bx, bz, ya - .05, ya + .15, yb - .05, yb + .15, 0, l / 4, 0, .05, 0, .05, KERB); }; if (y0 === y0) put(p[0], p[1], q[0], q[1], y0, y1); else along(p[0], p[1], q[0], q[1], (ax, az, bx, bz) => put(ax, az, bx, bz, terrain(ax, az), terrain(bx, bz))); }); } }
		for (const k of [E.a[e], E.b[e]]) if (!seen.has(k) && inside(N.x[k], N.z[k])) { seen.add(k); let r = 0, cl = 9; for (let i = N.first[k]; i < N.first[k + 1]; i++) if (E.c[N.list[i]] < 8) { r = Math.max(r, E.hw[N.list[i]]); cl = Math.min(cl, E.c[N.list[i]]); } const p = []; for (let i = 0; i < 10; i++) p.push(N.x[k] + Math.cos(i * .6283) * r, N.z[k] + Math.sin(i * .6283) * r); if (N.d[k]) B.road.flat(p, terrain(N.x[k], N.z[k]) + N.d[k] + .015, cl === 7 ? ALLEY : ASPH, 8); else drape(B.road, p, .015, cl === 7 ? ALLEY : ASPH, 8); }
		if (w.up) deck(B, w, inside, rails, near);
	}
	return rails;
}
// what carries a street that leaves the ground, or the walls of the cutting and the tube of the tunnel it runs in. rails: the edges nobody can drive over
function deck(B, w, inside, rails, near) {
	const e = w.e, tun = (E.f[e] & F.TUNNEL) !== 0, o = w.hw + w.walk + .3, rail = E.c[e] === 8 ? 3 : o, left = w.dual ? w.hw + Math.min(w.med, 1.5) + .1 : rail;
	for (let i = 1; i < w.p.length; i++) { if (!lifted(w.p[i - 1][5])) continue; const n = Math.max(1, Math.ceil((w.s[i] - w.s[i - 1]) / 12));
		for (let k = 0; k < n; k++) { const t0 = w.s[i - 1] + (w.s[i] - w.s[i - 1]) * k / n, t1 = w.s[i - 1] + (w.s[i] - w.s[i - 1]) * (k + 1) / n, m = spot(w, (t0 + t1) / 2, 0); if (!inside(m[0], m[1])) continue; const y0 = levelAt(w, t0), y1 = levelAt(w, t1), ym = (y0 + y1) / 2, gm = terrain(m[0], m[1]), high = ym > gm + .25, tube = tun && gm > ym + 1;
			for (const s of [-1, 1]) { const off = s < 0 ? -left : rail; let p = spot(w, t0, off), q = spot(w, t1, off), a = y0, b = y1; const mx = (p[0] + q[0]) / 2, mz = (p[1] + q[1]) / 2, l = Math.hypot(q[0] - p[0], q[1] - p[1]), u = l / 4, g0 = terrain(p[0], p[1]), g1 = terrain(q[0], q[1]);
				const h = at(mx + (mx - m[0]) * .12, mz + (mz - m[1]) * .12, ym), open = h.road && h.e !== e && Math.abs(h.y - ym) < .8; if (s < 0) { [p, q] = [q, p]; [a, b] = [b, a]; } const ga = s < 0 ? g1 : g0, gb = s < 0 ? g0 : g1; // p -> q now has the street on its outer (visible) side
				if (tube) { B.conc.wall(p[0], p[1], q[0], q[1], a - .1, a + 5.2, b - .1, b + 5.2, 0, u, 0, 1.3, 0, 1.3, CONC); B.conc.wall(q[0], q[1], p[0], p[1], b - .1, b + 5.7, a - .1, a + 5.7, 0, u, 0, 1.4, 0, 1.4, DECK); rails.push([p, q, Math.min(a, b) - .5, Math.max(a, b) + 5.4]); }
				else if (high) { if (!open) { B.conc.wall(p[0], p[1], q[0], q[1], a - .1, a + .85, b - .1, b + .85, 0, u, 0, .25, 0, .25, CONC); rails.push([p, q, Math.min(a, b) - 1, Math.max(a, b) + .85]); } const f = Math.min(1.3, Math.max(.3, ym - gm)); B.conc.wall(q[0], q[1], p[0], p[1], b - f, b + (open ? 0 : .85), a - f, a + (open ? 0 : .85), 0, u, 0, .5, 0, .5, DECK); if (ym - gm < 3) B.conc.wall(q[0], q[1], p[0], p[1], gb - .5, b, ga - .5, a, 0, u, 0, .6, 0, .6, CONC); }
				else if (ym < gm - .25 && !open) { const ta = Math.max(ga, a) + .9, tb = Math.max(gb, b) + .9, n1 = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]; // the wall of the cutting, and a strip of concrete where the ground was cut away
					B.conc.wall(p[0], p[1], q[0], q[1], a - .1, ta, b - .1, tb, 0, u, 0, (ta - a) / 4, 0, (tb - b) / 4, CONC); B.conc.wall(q[0], q[1], p[0], p[1], gb - .6, tb, ga - .6, ta, 0, u, 0, .4, 0, .4, CONC); rails.push([p, q, Math.min(a, b) - .5, Math.max(ta, tb)]); drape(B.conc, [p[0], p[1], q[0], q[1], q[0] + n1[0] * 3.4, q[1] + n1[1] * 3.4, p[0] + n1[0] * 3.4, p[1] + n1[1] * 3.4], .05, CONC, 4); }
			}
			const L0 = spot(w, t0, -left), R0 = spot(w, t0, rail), L1 = spot(w, t1, -left), R1 = spot(w, t1, rail), under = (y0b, y1b, up, C, H) => { const i0 = H.n; [[L0, y0b], [L1, y1b], [R1, y1b], [R0, y0b]].forEach(([p, y], k) => H.v(p[0], y, p[1], 0, up, 0, k > 1 ? rail / 2 : 0, (k === 1 || k === 2 ? t1 : t0) / 4, ...C)); up > 0 ? (H.t(i0, i0 + 2, i0 + 1), H.t(i0, i0 + 3, i0 + 2)) : (H.t(i0, i0 + 1, i0 + 2), H.t(i0, i0 + 2, i0 + 3)); };
			if (tube) { under(y0 + 5.2, y1 + 5.2, -1, CONC, B.conc); under(y0 + 5.7, y1 + 5.7, 1, DECK, B.conc); if (k % 1 === 0) for (const s of [-1, 1]) { const a = spot(w, t0 + 2, s * w.hw * .55), b = spot(w, t0 + 5, s * w.hw * .55), y = y0 + (y1 - y0) * .3 + 5.12, i0 = B.light.n, rx = -m[3] * .18, rz = m[2] * .18; for (const [p, q] of [[a, -1], [b, -1], [b, 1], [a, 1]]) B.light.v(p[0] + rx * q, y, p[1] + rz * q, 0, -1, 0, 0, 0, 255, 244, 214); B.light.t(i0, i0 + 2, i0 + 1); B.light.t(i0, i0 + 3, i0 + 2); } }
			else if (high && ym - gm > .8) { under(y0 - Math.min(1.3, ym - gm), y1 - Math.min(1.3, ym - gm), -1, DECK, B.conc); if (ym - gm > 3 && Math.floor(t1 / 32) !== Math.floor(t0 / 32)) { let free = true; stretches(m[0], m[1], (i, d) => { const o = P.e[i]; if (o !== e && !lifted(i) && E.c[o] < 8 && d < E.hw[o] + 1.2) free = false; }); if (free) { const r = Math.min(1.3, w.hw * .3); B.conc.box(m[0] - r, gm - 1.5, m[1] - r, m[0] + r, ym - 1.2, m[1] + r, DECK); rails.push([[m[0] - r, m[1]], [m[0] + r, m[1]], gm - 1, ym - 1.2, r]); } } }
		} }
}
// the arrows in the lanes before a junction. t: where the point is, d: 1 or -1, the way one drives; o: metres to the right of the middle of the street
function arrow(B, w, t, d, o, kind, inside) {
	const at0 = spot(w, t, o); if (!inside(at0[0], at0[1])) return; const Q = (a, b) => { const p = spot(w, t - d * a, o + d * b); return [p[0], p[1]]; }, poly = L => { const p = L.flatMap(q => Q(...q)); if (area(p) < 0) { const r = []; for (let i = p.length - 2; i >= 0; i -= 2) r.push(p[i], p[i + 1]); drape(B, r, .047, WHITE, 4); } else drape(B, p, .047, WHITE, 4); };
	poly([[4.6, -.09], [1.5, -.09], [1.5, .09], [4.6, .09]]); if (kind & 1) { poly([[1.6, -.42], [0, 0], [1.6, .42]]); } for (const [bit, s] of [[2, -1], [4, 1]]) if (kind & bit) { poly([[2.75, 0], [2.75, s * .5], [2.4, s * .5], [2.4, 0]]); poly([[3.25, s * .45], [2.57, s * 1.05], [1.9, s * .45]]); }
}
// paint on the streets: middle lines, lanes, stop lines and zebra crossings
const WHITE = [240, 240, 236], YELLOW = [246, 190, 40], BLUE = [40, 90, 200], REDDISH = [74, 30, 26];
export function paint(B, x0, z0, size) {
	const inside = (x, z) => x >= x0 && x < x0 + size && z >= z0 && z < z0 + size, had = [];
	for (const [x, z] of chunkAt(x0 + 1, z0 + 1)?.real.cross || []) { // zebra crossings between the junctions, where they really are
		if (!inside(x, z)) continue; let s = -1, sd = 5, st = 0; stretches(x, z, (i, d, t) => { const c = E.c[P.e[i]]; if (d < sd && c > 1 && c < 7 && !(E.f[P.e[i]] & F.TUNNEL)) { s = i; sd = d; st = t; } }); if (s < 0) continue; const e = P.e[s], w = lineOf(e); if (w.hw < 2.2 || had.some(q => q[0] === e && Math.hypot(q[1] - x, q[2] - z) < 9)) continue;
		let a = 0; for (let i = E.p0[e]; i <= s; i++) a += Math.hypot(P.x[i + 1] - P.x[i], P.z[i + 1] - P.z[i]) * (i < s ? 1 : st); if (a < (N.sig[E.a[e]] ? 19 : 7) || w.len - a < (N.sig[E.b[e]] ? 19 : 7)) continue; had.push([e, x, z]); for (let o = -w.hw + .5; o < w.hw - .4; o += .95) band(B, w, o, o + .48, a - 1.8, a - 1.8, a + 1.8, a + 1.8, .05, WHITE, 4, inside);
	}
	for (const e of edgesNear(x0 + size / 2, z0 + size / 2, size / 2 + 45)) {
		const c = E.c[e]; if (c > 6 || E.len[e] < 12 || within(e)) continue; const w = lineOf(e), one = (E.f[e] & F.ONE) !== 0, L = E.lanes[e] || (one ? 1 : 2), a = corner(E.a[e]).get(e * 2), b = corner(E.b[e]).get(e * 2 + 1), far = (k, q) => { const lit = N.sig[k] > 0; return Math.max(0, q.in[0], q.in[1]) + (lit ? 8.4 : N.first[k + 1] - N.first[k] > 2 ? 2 : 0); }, s0 = Math.min(w.len * .45, far(E.a[e], a)), s1 = w.len - Math.min(w.len * .45, far(E.b[e], b)), y = .045, line = (o, wd, C, on, off) => { if (!on) return band(B, w, o - wd / 2, o + wd / 2, s0, s0, s1, s1, y, C, 4, inside); for (let s = s0; s < s1 - .5; s += on + off) band(B, w, o - wd / 2, o + wd / 2, s, s, Math.min(s1, s + on), Math.min(s1, s + on), y, C, 4, inside); };
		if (c === 6 && w.hw < 3) { if (hash(e) < .35) for (const s of [-1, 1]) line(s * (w.hw - .3), .12, YELLOW); } else {
			if (!one) { if (L >= 4) { line(-.16, .13, YELLOW); line(.16, .13, YELLOW); } else line(0, .14, YELLOW, c > 4 ? 3 : 0, 3); }
			const per = one ? L : Math.floor(L / 2), lw = (one ? w.hw * 2 : w.hw) / Math.max(1, per), bus = (E.f[e] & F.BUS) !== 0 && per > 2, blue = bus ? 1 : per > (one ? 3 : 2) && (!one || w.dual) && c > 1 && c < 4 ? per - 1 : 0; for (let k = 1; k < per; k++) for (const s of one ? [0] : [-1, 1]) { const o = one ? -w.hw + k * lw : s * k * lw; if (k === blue) { line(o - .11, .1, BLUE); line(o + .11, .1, BLUE); } else line(o, .13, WHITE, c < 2 ? 8 : 4, c < 2 ? 10 : 6); }
			if (bus) for (const s of one ? [0] : [-1, 1]) { const o = one ? -w.hw + lw / 2 : s * lw / 2; band(B, w, o - lw / 2 + .3, o + lw / 2 - .25, s0, s0, s1, s1, .035, REDDISH, 4, inside); } // the bus lane has a colour of its own
			for (const s of [-1, 1]) line(s * (w.hw - .25), .12, c < 2 ? WHITE : YELLOW);
		}
		for (const [k, q, d] of [[E.a[e], a, 1], [E.b[e], b, -1]]) { if (!N.sig[k] || w.hw < 2.6) continue; const t = Math.max(0, q.in[0], q.in[1]) + 1.2; if (t + 8 > w.len * .6) continue; const S0 = v => d > 0 ? v : w.len - v; for (let o = -w.hw + .5; o < w.hw - .4; o += .95) { const u = S0(t), v = S0(t + 3.6); band(B, w, o, o + .48, Math.min(u, v), Math.min(u, v), Math.max(u, v), Math.max(u, v), y, WHITE, 4, inside); }
			if (!(one && d > 0) && w.len > 34 && !w.up) { const per = one ? L : Math.floor(L / 2), lw = (one ? w.hw * 2 : w.hw) / Math.max(1, per); if (per > 0 && c < 6) for (const far of w.len > 75 ? [11, 38] : [11]) for (let k = 0; k < per; k++) { const o = one ? -w.hw + (k + .5) * lw : d > 0 ? -w.hw + (per - k - .5) * lw : (k + .5) * lw; arrow(B, w, S0(t + far), d > 0 ? -1 : 1, o, per === 1 ? 5 : k === 0 ? E.f[e] & F.BUS && per > 2 ? 1 : 2 : k === 1 && E.f[e] & F.BUS && per > 2 ? 2 : k === per - 1 ? 5 : 1, inside); } }
			if (!(one && d > 0)) { const u = S0(t + 5.2), v = S0(t + 5.6), l = one ? -w.hw : d > 0 ? -w.hw : 0, r = one ? w.hw : d > 0 ? 0 : w.hw; band(B, w, l + .1, r - .1, Math.min(u, v), Math.min(u, v), Math.max(u, v), Math.max(u, v), y, WHITE, 4, inside); } }
	}
}
export const cornerOf = corner;

// ---------------------------------------------------------------- buildings
const C1 = h => [h >> 16, h >> 8 & 255, h & 255];
const SKIN = {
	brick: [0xffffff, 0xf2e2d4, 0xe8d8cc, 0xd8c4b4, 0xf4eee4, 0xcab4a4].map(C1), tone: [0xffffff, 0xf4f0e6, 0xe6e8ea, 0xefe2d0, 0xdfe4e0, 0xf0dccb].map(C1), apt: [0xffffff, 0xf6f2e8, 0xeef1f4, 0xf4e8d8, 0xe6ece8].map(C1), plant: [0xc8d2d8, 0xdcdcd6, 0xb8c8d4, 0xd4ccbc].map(C1),
	roof: [0x6f9a78, 0x7aa684, 0x8e8c86, 0xa6a49c, 0x6c9080, 0xb0aca4].map(C1), tiled: [0x8a4a3a, 0x5a6470, 0x9a5a40, 0x4e5c50, 0x70503e].map(C1),
};
export const pickSkin = b => { const r = hash(b.id, b.c); switch (b.k) {
	case KIND.apt: return ['apt', SKIN.apt]; case KIND.villa: return r < .78 ? ['villa', SKIN.brick] : ['office', SKIN.tone]; case KIND.house: return r < .6 ? ['villa', SKIN.brick] : ['office', SKIN.tone]; case KIND.church: return ['villa', SKIN.brick]; case KIND.plant: return ['sheet', SKIN.plant]; case KIND.roof: return ['conc', SKIN.tone];
	case KIND.shop: return b.L > 14 ? [r < .4 ? 'glassBlue' : 'office', SKIN.tone] : r < .74 ? ['sang', SKIN.tone] : r < .9 ? ['office', SKIN.tone] : ['villa', SKIN.brick];
	case KIND.office: case KIND.hotel: return b.L > 9 ? [r < .36 ? 'glassBlue' : r < .62 ? 'glassDark' : r < .7 ? 'glassGold' : 'office', SKIN.tone] : [r < .3 ? 'glassDark' : r < .5 ? 'sang' : 'office', SKIN.tone]; case KIND.station: return ['glassDark', SKIN.tone]; default: return ['office', SKIN.tone]; } };
export const baseOf = b => { if (b.y0 !== undefined) return b; let lo = 1e9, hi = -1e9, s = 0; const p = b.p; for (let i = 0; i < p.length; i += 2) { const y = terrain(p[i], p[i + 1]); lo = Math.min(lo, y); hi = Math.max(hi, y); s += y; } b.g = s / (p.length / 2); b.y0 = b.from ? b.g + b.from : lo - .6; b.y1 = (b.from ? b.g : Math.max(b.g, hi - 2.5)) + b.h; if (area(p) < 0) { const q = new Float32Array(p.length); for (let i = 0; i < p.length; i += 2) { q[i] = p[p.length - 2 - i]; q[i + 1] = p[p.length - 1 - i]; } b.p = q; } return b; };
// B: a heap for every skin, and `roof`. full: with what stands on the roof
// a house of the old kind: white walls between red posts under a wide roof of dark tiles, two of them on gates and throne halls
function oldHouse(B, b, tri, full) {
	const grown = (p, d) => { const n = p.length, o = []; for (let i = 0; i < n; i += 2) { const a = (i + n - 2) % n, c = (i + 2) % n; let ux = p[i] - p[a], uz = p[i + 1] - p[a + 1], vx = p[c] - p[i], vz = p[c + 1] - p[i + 1]; const lu = Math.hypot(ux, uz) || 1, lv = Math.hypot(vx, vz) || 1; ux /= lu; uz /= lu; vx /= lv; vz /= lv; const k = d / Math.max(.45, 1 + ux * vx + uz * vz); o.push(p[i] + (uz + vz) * k, p[i + 1] - (ux + vx) * k); } return o; };
	const p = b.p, n = p.length, e0 = Math.hypot(p[2] - p[0], p[3] - p[1]), e1 = Math.hypot(p[4] - p[2], p[5] - p[3]), short = n === 8 ? Math.min(e0, e1) : Math.min(9, Math.sqrt(Math.abs(area(p))) * .6), out = Math.min(1.7, .5 + short * .09), T = B('giwa'), W = B('plain'), DARK = [255, 255, 255], WALL = [250, 244, 232], POST = [150, 62, 44], two = b.L > 1 && short > 7;
	const face = (...L) => { const [A, G, K] = L; let nx = (G[1] - A[1]) * (K[2] - A[2]) - (G[2] - A[2]) * (K[1] - A[1]), ny = (G[2] - A[2]) * (K[0] - A[0]) - (G[0] - A[0]) * (K[2] - A[2]), nz = (G[0] - A[0]) * (K[1] - A[1]) - (G[1] - A[1]) * (K[0] - A[0]); const s = ny < 0 ? -1 : 1, l = s / (Math.hypot(nx, ny, nz) || 1), i0 = T.n, ux = G[0] - A[0], uz = G[2] - A[2], wl = Math.hypot(ux, uz) || 1; for (const V of L) { const du = ((V[0] - A[0]) * ux + (V[2] - A[2]) * uz) / wl, dv = Math.hypot(V[0] - A[0] - ux / wl * du, V[2] - A[2] - uz / wl * du) * 1.15; T.v(V[0], V[1], V[2], nx * l, ny * l, nz * l, du / 2.4, dv / 2.4, ...DARK); } for (let i = 2; i < L.length; i++) s > 0 ? T.t(i0, i0 + i - 1, i0 + i) : T.t(i0, i0 + i, i0 + i - 1); };
	const walls = (p, y0, y1) => { for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); if (l < .05) continue; W.wall(p[j], p[j + 1], p[i], p[i + 1], y0, y1, y0, y1, 0, l / 4, y0 / 4, y1 / 4, y0 / 4, y1 / 4, WALL); if (!full) continue; const m = Math.max(1, Math.round(l / 2.7)), ux = (p[i] - p[j]) / l, uz = (p[i + 1] - p[j + 1]) / l, nx = uz * .06, nz = -ux * .06, bar = (a, c, q0, q1, col) => W.wall(p[j] + ux * a + nx, p[j + 1] + uz * a + nz, p[j] + ux * c + nx, p[j + 1] + uz * c + nz, q0, q1, q0, q1, 0, .1, 0, .5, 0, .5, col); bar(0, l, y1 - .34, y1, [70, 112, 96]); for (let k = 0; k <= m; k++) { const a = Math.max(0, Math.min(l - .24, l * k / m - .12)); bar(a, a + .24, y0, y1, POST); } } };
	const skirt = (p, q, y0, y1) => { for (let i = 0, j = n - 2; i < n; j = i, i += 2) face([p[j], y0, p[j + 1]], [p[i], y0, p[i + 1]], [q[i], y1, q[i + 1]], [q[j], y1, q[j + 1]]); }, soffit = (p, q, y) => { const D = B('roof'); for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const a = D.n; for (const v of [[p[j], p[j + 1]], [p[i], p[i + 1]], [q[i], q[i + 1]], [q[j], q[j + 1]]]) D.v(v[0], y, v[1], 0, -1, 0, 0, 0, 96, 122, 108); D.t(a, a + 2, a + 1); D.t(a, a + 3, a + 2); D.t(a, a + 1, a + 2); D.t(a, a + 2, a + 3); } };
	let q = p, y = b.y1; if (two) { const m = b.g + b.h * .54, r = grown(p, -Math.min(2.4, short * .13)); walls(p, b.y0, m); const o = grown(p, out); skirt(o, r, m - .25, m + 1.5); soffit(o, p, m - .25); walls(r, m + 1.2, y); q = r; } else walls(p, b.y0, y);
	const o = grown(q, out); soffit(o, q, y - .2); if (n === 8) { // a ridge along the long side, the ends sloping only a part of the way
		const k = e0 > e1 ? 0 : 2, c = i => [o[(k + i * 2) % 8], o[(k + i * 2 + 1) % 8]], [a, d, e, f] = [c(0), c(1), c(2), c(3)], long = Math.max(e0, e1) + out * 2, t = y + (short + out * 2) * .3, mid = (s, t) => [(s[0] + t[0]) / 2, (s[1] + t[1]) / 2], M0 = mid(a, f), M1 = mid(d, e), h = Math.min(.42, short * .3 / long), m0 = [M0[0] + (M1[0] - M0[0]) * h, M0[1] + (M1[1] - M0[1]) * h], m1 = [M1[0] + (M0[0] - M1[0]) * h, M1[1] + (M0[1] - M1[1]) * h], V = (v, y) => [v[0], y, v[1]], z = y - .2;
		face(V(a, z), V(d, z), V(m1, t), V(m0, t)); face(V(e, z), V(f, z), V(m0, t), V(m1, t)); face(V(d, z), V(e, z), V(m1, t)); face(V(f, z), V(a, z), V(m0, t));
		if (full) { const l = Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1, nx = (m1[1] - m0[1]) / l * .16, nz = -(m1[0] - m0[0]) / l * .16, R = B('roof'), C = [212, 210, 202]; for (const s of [1, -1]) { const A = s > 0 ? m0 : m1, D = s > 0 ? m1 : m0; R.wall(A[0] + nx * s, A[1] + nz * s, D[0] + nx * s, D[1] + nz * s, t - .15, t + .3, t - .15, t + .3, 0, 1, 0, .1, 0, .1, C); } const w = [m0[0] + nx, m0[1] + nz, m1[0] + nx, m1[1] + nz, m1[0] - nx, m1[1] - nz, m0[0] - nx, m0[1] - nz]; R.flat(area(w) > 0 ? w : [w[6], w[7], w[4], w[5], w[2], w[3], w[0], w[1]], t + .3, [70, 74, 82], 4); }
	} else { const s = Math.min(2.6, short * .28), r = grown(q, -s), t = y - .2 + (s + out) * .55; skirt(o, r, y - .2, t); const i0 = T.n; for (let i = 0; i < n; i += 2) T.v(r[i], t, r[i + 1], 0, 1, 0, r[i] / 2.4 % 64, r[i + 1] / 2.4 % 64, ...DARK); const L = tri(r); for (let i = 0; i < L.length; i += 3) T.t(i0 + L[i], i0 + L[i + 1], i0 + L[i + 2]); }
}
export function building(B, b, tri, full) {
	baseOf(b); if (b.k === KIND.hanok) return oldHouse(B, b, tri, full); const [skin, tones] = pickSkin(b), r = hash(b.id * 7 + 1, b.c), tone = tones[r * tones.length | 0], p = b.p, n = p.length, H = B(skin), fh = Math.max(2.6, b.h / Math.max(1, b.L)), v = y => (y - b.y1) / (fh * 4) + 1, plain = skin === 'sheet' || skin === 'conc', y0 = b.k === KIND.roof ? b.y1 - .5 : b.y0; let long = 0; for (let i = 0, j = n - 2; i < n; j = i, i += 2) long = Math.max(long, Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]));
	for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]); if (l < .05) continue; const w = Math.round(l / 3.25), blank = !plain && (w < 1 || b.k === KIND.apt && long > 24 && l < 17 && n <= 12), u0 = Math.floor(hash(i, b.id) * 4) / 4;
		if (plain) H.wall(p[j], p[j + 1], p[i], p[i + 1], y0, b.y1, y0, b.y1, 0, l / 4, y0 / 4, b.y1 / 4, y0 / 4, b.y1 / 4, tone); else if (blank) B('plain').wall(p[j], p[j + 1], p[i], p[i + 1], y0, b.y1, y0, b.y1, 0, l / 4, y0 / 4, b.y1 / 4, y0 / 4, b.y1 / 4, tone); else H.wall(p[j], p[j + 1], p[i], p[i + 1], y0, b.y1, y0, b.y1, u0 + w / 4, u0, v(y0), 1, v(y0), 1, tone); }
	const R = B('roof'); if (b.from > .4) { const i0 = R.n; for (let i = 0; i < n; i += 2) R.v(p[i], b.y0, p[i + 1], 0, -1, 0, p[i] / 4 % 64, p[i + 1] / 4 % 64, 176, 174, 168); const T = tri(p); for (let i = 0; i < T.length; i += 3) R.t(i0 + T[i], i0 + T[i + 2], i0 + T[i + 1]); } // seen from below
	if (b.cone) { let cx = 0, cz = 0; for (let i = 0; i < n; i += 2) { cx += p[i] * 2 / n; cz += p[i + 1] * 2 / n; } const up = Math.hypot(p[0] - cx, p[1] - cz) * .7; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]) || 1, a = R.v(p[j], b.y1, p[j + 1], (p[i + 1] - p[j + 1]) / l * .6, .8, -(p[i] - p[j]) / l * .6, 0, 0, 120, 150, 140); R.v(p[i], b.y1, p[i + 1], (p[i + 1] - p[j + 1]) / l * .6, .8, -(p[i] - p[j]) / l * .6, 1, 0, 120, 150, 140); R.v(cx, b.y1 + up, cz, 0, 1, 0, .5, 1, 120, 150, 140); R.t(a, a + 2, a + 1); } return; }
	const house = n === 8 && (b.k === KIND.house && r < .75 || b.k === KIND.villa && b.L < 4 && r < .16);
	if (house) { const e0 = Math.hypot(p[2] - p[0], p[3] - p[1]), e1 = Math.hypot(p[4] - p[2], p[5] - p[3]), k = e0 > e1 ? 0 : 2, q = i => [p[(k + i * 2) % 8], p[(k + i * 2 + 1) % 8]], [a, c, d, e] = [q(0), q(1), q(2), q(3)], hip = Math.min(.5, Math.min(e0, e1) / Math.max(e0, e1) * .5) * .8, mid = (s, t, f) => [(s[0] + t[0]) / 2 + f[0], (s[1] + t[1]) / 2 + f[1]], D = [(c[0] - a[0]) * hip, (c[1] - a[1]) * hip], m0 = mid(a, e, D), m1 = mid(c, d, [-D[0], -D[1]]), y = b.y1, t = y + Math.min(e0, e1) * .26, C = SKIN.tiled[r * 97 % 5 | 0], T = B('tiled');
		const f = (...L) => { const [A, G, K] = L, ux = G[0] - A[0], uy = G[1] - A[1], uz = G[2] - A[2], vx = K[0] - A[0], vy = K[1] - A[1], vz = K[2] - A[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const s = ny < 0 ? -1 : 1, l = s / (Math.hypot(nx, ny, nz) || 1), i0 = T.n, wl = Math.hypot(ux, uz) || 1; for (const V of L) { const du = ((V[0] - A[0]) * ux + (V[2] - A[2]) * uz) / wl, dv = Math.hypot(V[0] - A[0] - ux / wl * du, V[2] - A[2] - uz / wl * du) * 1.1; T.v(V[0], V[1], V[2], nx * l, ny * l, nz * l, du / 3, dv / 3, ...C); } for (let i = 2; i < L.length; i++) s > 0 ? T.t(i0, i0 + i - 1, i0 + i) : T.t(i0, i0 + i, i0 + i - 1); }, V = (o, y) => [o[0], y, o[1]];
		f(V(a, y), V(c, y), V(m1, t), V(m0, t)); f(V(d, y), V(e, y), V(m0, t), V(m1, t)); f(V(c, y), V(d, y), V(m1, t)); f(V(e, y), V(a, y), V(m0, t)); return;
	}
	const C = b.k === KIND.villa || b.k === KIND.shop && b.L < 7 ? SKIN.roof[r * 61 % 6 | 0] : b.k === KIND.plant ? [150, 160, 168] : [168, 166, 160]; const par = full && b.L > 1 && b.k !== KIND.roof ? 1 : 0, yt = b.y1 - par;
	const i0 = R.n; for (let i = 0; i < n; i += 2) R.v(p[i], yt, p[i + 1], 0, 1, 0, (p[i] - R.ox) / 4, (p[i + 1] - R.oz) / 4, ...C); const T = tri(p); for (let i = 0; i < T.length; i += 3) R.t(i0 + T[i], i0 + T[i + 1], i0 + T[i + 2]);
	if (par) for (let i = 0, j = n - 2; i < n; j = i, i += 2) R.wall(p[i], p[i + 1], p[j], p[j + 1], yt, b.y1, yt, b.y1, 0, 2, 0, .25, 0, .25, [190, 187, 180]);
	if (full && b.L > 2 && n === 8) { const cx = (p[0] + p[4]) / 2, cz = (p[1] + p[5]) / 2, e0 = Math.hypot(p[2] - p[0], p[3] - p[1]), e1 = Math.hypot(p[4] - p[2], p[5] - p[3]); if (Math.min(e0, e1) > 7) { const ux = (p[2] - p[0]) / e0, uz = (p[3] - p[1]) / e0, a = Math.min(2.4, e0 * .2), c = Math.min(2, e1 * .2), ox = cx + ux * e0 * (r - .5) * .4, oz = cz + uz * e0 * (r - .5) * .4, q = [[-a, -c], [a, -c], [a, c], [-a, c]].flatMap(([u, w]) => [ox + ux * u - uz * w, oz + uz * u + ux * w]), y = b.y1 + 2; for (let i = 0, j = 6; i < 8; j = i, i += 2) B('plain').wall(q[j], q[j + 1], q[i], q[i + 1], yt, y, yt, y, 0, .8, 0, .7, 0, .7, tone); R.flat(q, y, C, 4); } }
}
