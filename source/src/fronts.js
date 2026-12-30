// Where the shops of Seoul are: the parts of a wall that look onto a street, and which sign hangs over each. No meshes here, so that
// tools/seoul/services.mjs can work out the same shops as the game (seoulview.js) and tell the map where they really are.
import * as SE from './seoulland.js';
import { S, E, P, KIND, chunkIJ, terrain } from './seoulland.js';
import { SHOPS, TYPE, signOf } from './seoulnames.js';
import FIXED from './seoulservices.json';

const TILE = 400;
export const hash = (a, b = 0) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; }; // the same as in seoulmesh.js
export const byTile = c => { if (c.T) return c.T; c.T = Array.from({ length: 25 }, () => []); for (const b of c.B) { const i = Math.max(0, Math.min(4, ((b.x0 + b.x1) / 2 - c.x0) / TILE | 0)), j = Math.max(0, Math.min(4, ((b.z0 + b.z1) / 2 - c.z0) / TILE | 0)); c.T[j * 5 + i].push(b); } return c.T; };
export const holds = (p, x, z) => { let c = false; for (let n = p.length, i = 0, j = n - 2; i < n; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
// the houses of a piece of 2 km by squares of 40 m, so that a look at one door does not go through all of them
const FINE = 40, FN = 50, fine = c => { if (c.fine) return c.fine; const g = c.fine = new Map(); for (const b of c.B) { if (b.k === KIND.roof) continue; for (let i = Math.floor((b.x0 - c.x0) / FINE); i <= Math.floor((b.x1 - c.x0) / FINE); i++) for (let j = Math.floor((b.z0 - c.z0) / FINE); j <= Math.floor((b.z1 - c.z0) / FINE); j++) { const k = (i + 9) * (FN + 99) + j + 9, L = g.get(k); L ? L.push(b) : g.set(k, [b]); } } return g; };
const AHEAD = [[-.6, .2], [0, .2], [.6, .2], [-.6, .7], [0, .7], [.6, .7], [-.6, 1.25], [0, 1.25], [.6, 1.25]];
export function walled(b, x, z, nx, nz) { // whether another house stands right in front of this door
	const c = chunkIJ(b.c / 100 | 0, b.c % 100), g = fine(c);
	for (const [a, o] of AHEAD) { const X = x + nx * o - nz * a, Z = z + nz * o + nx * a, L = g.get((Math.floor((X - c.x0) / FINE) + 9) * (FN + 99) + Math.floor((Z - c.z0) / FINE) + 9); if (L) for (const h of L) if (h !== b && X > h.x0 && X < h.x1 && Z > h.z0 && Z < h.z1 && holds(h.p, X, Z)) return true; } return false;
}

// shops that have to be in a certain place, so that every part of the city has each of them: seoulservices.json, [sign, x, z] in metres * 10
export const KEPT = new Map(); // square of 50 m -> [[sign, x, z]]
const sq = (x, z) => Math.floor(x / 50) * 4096 + Math.floor(z / 50);
for (const [s, x, z] of FIXED.keep) { const k = sq(x / 10, z / 10); KEPT.has(k) ? KEPT.get(k).push([s, x / 10, z / 10]) : KEPT.set(k, [[s, x / 10, z / 10]]); }
function kept(x, z) { for (const a of [-1, 0, 1]) for (const c of [-1, 0, 1]) for (const q of KEPT.get(sq(x + a * 50, z + c * 50)) || []) if (Math.hypot(q[1] - x, q[2] - z) < .4) return q[0]; return -1; }
export const DEALER = 64, GUNS = 65, GARAGE = 66, ARCADE = 67, FUEL = 28;

// the walls of a house with shops: [{ x, z, nx, nz, l, m, parts: [{ x1, z1, x2, z2, x, z, s, own }] }], or null for a house without any (it has an ordinary door)
// thousands of shops in 2 km, looked up by squares of 40 m; in the order of the map
function shopsIn(b) {
	const c = chunkIJ(b.c / 100 | 0, b.c % 100), L = c?.real.shops; if (!L?.length) return []; let g = c.shopAt; const at = v => Math.floor(v / FINE);
	if (!g || g.n !== L.length) { g = c.shopAt = new Map(); g.n = L.length; L.forEach((q, n) => { const k = at(q[0]) * 1e5 + at(q[1]), l = g.get(k); l ? l.push(n) : g.set(k, [n]); }); }
	const out = []; for (let i = at(b.x0 - 3); i <= at(b.x1 + 3); i++) for (let j = at(b.z0 - 3); j <= at(b.z1 + 3); j++) for (const n of g.get(i * 1e5 + j) || []) { const q = L[n]; if (q[0] > b.x0 - 3 && q[0] < b.x1 + 3 && q[1] > b.z0 - 3 && q[1] < b.z1 + 3) out.push(n); }
	return out.sort((a, b) => a - b).map(n => L[n]);
}
export function shopWalls(b) {
	if (b.from > 1) return null;
	const left = shopsIn(b); // the shops that are really here
	if (![KIND.shop, KIND.mall, KIND.office, KIND.hotel].includes(b.k) && !([KIND.villa, KIND.house].includes(b.k) && (left.length || b.k === KIND.villa && hash(b.id, 3) < .13))) return null;
	const out = [], p = b.p, n = p.length;
	for (let i = 0, j = n - 2, k = 0; i < n; j = i, i += 2, k++) {
		const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, l = Math.hypot(ex, ez); if (l < 3.6) continue; const nx = ez / l, nz = -ex / l, mx = ax + ex / 2, mz = az + ez / 2; let open = 99, road = -1; SE.stretches(mx + nx * 3, mz + nz * 3, (v, d) => { const e = P.e[v]; if (E.c[e] < 8 && !SE.lifted(v)) { const o = d - E.hw[e] - E.walk[e]; if (o < open) { open = o; road = e; } } }); if (open > 5) continue;
		const m = Math.max(1, Math.round(l / 5.2)), o = .1, w = { x: mx, z: mz, ax, az, ex, ez, nx, nz, l, m, road, parts: [] };
		for (let u = 0; u < m; u++) {
			const A = u / m, D = (u + 1) / m, x1 = ax + ex * A + nx * o, z1 = az + ez * A + nz * o, x2 = ax + ex * D + nx * o, z2 = az + ez * D + nz * o, x = (x1 + x2) / 2, z = (z1 + z2) / 2; if (walled(b, x, z, nx, nz)) continue;
			const own = left.reduce((o, q, n) => { const d = Math.hypot(q[0] - x, q[1] - z); return d < (o ? o[1] : 16) ? [n, d] : o; }, null), it = own && left.splice(own[0], 1)[0], fix = kept(x, z);
			let s = fix >= 0 ? fix : it && TYPE[it[2]] ? signOf(it) : hash(b.id * 31 + u, k) * 64 | 0; if (fix < 0 && s === FUEL && it?.[2] !== 8) s = 26; // a filling station only where there is one
			w.parts.push({ x1, z1, x2, z2, x, z, s, own: it || null });
		}
		if (w.parts.length) out.push(w);
	}
	return out.length ? out : null;
}
// filling stations: they are drive-in, their place is the pump by the kerb. [x, z, dx, dz] with the street running along (dx, dz)
export const PUMPS = FIXED.fuel.map(q => ({ x: q[0] / 10, z: q[1] / 10, a: q[2] / 100 }));
// everything the map and the search tell about: { s: number of the sign, x, z }
export const SERVICES = FIXED.all.flatMap((L, k) => { const s = FIXED.kinds[k], o = []; let x = 0, z = 0; for (let i = 0; i < L.length; i += 2) { x += L[i]; z += L[i + 1]; o.push({ s, x, z }); } return o; });
