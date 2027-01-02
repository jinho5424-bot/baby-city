// The dirt bike trail on the lower slopes of 응애산, as numbers only: where it runs, how high it is built up, where its jumps are.
// districts.js keeps the trees off it, motocross.js builds it when somebody comes near.
import { baseY } from './land.js';

const CTL = [[1086, 399], [1150, 398], [1225, 396], [1276, 387], [1294, 358], [1290, 320], [1276, 287], [1250, 269], [1226, 283], [1224, 312], [1206, 344], [1172, 352], [1146, 336], [1120, 336], [1101, 353], [1081, 364], [1063, 375], [1057, 388], [1068, 398]];
export const STEP = 1.5, HALF = 3.6, SKIRT = 3.4; // metres between two points, half the rideable width, the banks beside it
// built-up places: [metres from the start, kind, height, length of the way up, flat part, way down]. 'whoops': [at, kind, height, how many, metres apart]
export const JUMPS = [[58, 'table', 1.5, 8, 8, 11], [104, 'whoops', .42, 6, 5.5], [158, 'table', 1.2, 7, 5, 9], [246, 'table', 1.3, 7, 4, 9], [371, 'table', 1, 6, 2, 9], [486, 'table', .9, 6, 3, 8], [536, 'whoops', .34, 3, 6]];
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const bump = s => { let y = 0; for (const J of JUMPS) { const d = s - J[0]; if (d < 0) continue; if (J[1] === 'whoops') { const [, , h, n, gap] = J; if (d < n * gap) y = Math.max(y, h * (1 - Math.cos(d / gap * Math.PI * 2)) / 2); } else { const [, , h, a, b, c] = J; if (d < a + b + c) y = Math.max(y, h * (d < a ? .55 * (d / a) + .45 * (d / a) ** 2 : d < a + b ? 1 : smooth(1 - (d - a - b) / c))); } } return y; };

// the line alone, without the ground
export const LINE = (() => {
	const n = CTL.length, raw = []; for (let i = 0; i < n; i++) { const [a, b, c, d] = [-1, 0, 1, 2].map(k => CTL[(i + k + n) % n]); for (let t = 0; t < 1; t += .025) raw.push([0, 1].map(k => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t))); }
	raw.push(raw[0]); const L = [0]; for (let i = 1; i < raw.length; i++) L.push(L[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1])); const len = L.at(-1), N = Math.round(len / STEP), P = []; for (let i = 0, j = 0; i < N; i++) { const s = i / N * len; while (L[j + 1] < s) j++; const t = (s - L[j]) / (L[j + 1] - L[j]); P.push([raw[j][0] + (raw[j + 1][0] - raw[j][0]) * t, raw[j][1] + (raw[j + 1][1] - raw[j][1]) * t]); }
	return { P, N, len };
})();
const CELL = 8, cells = new Map(); LINE.P.forEach(([x, z], i) => { const a = Math.floor(x / CELL), b = Math.floor(z / CELL); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const k = (a + u) * 4096 + b + v; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); } });
export const BOX = { x0: 1040, x1: 1310, z0: 250, z1: 412 };
// [metres from the middle line (left is positive), metres along it, index], or null if it is more than 8 m away or so
export function near(x, z) {
	const l = cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)); if (!l) return null; const { P, N } = LINE; let b = -1, bd = 1e9; for (const i of l) { const p = P[i], d = (p[0] - x) ** 2 + (p[1] - z) ** 2; if (d < bd) { bd = d; b = i; } }
	let best = null; for (const k of [b - 1, b]) { const a = P[(k + N) % N], c = P[(k + 1 + N) % N], dx = c[0] - a[0], dz = c[1] - a[1], L = dx * dx + dz * dz, t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / L, 0, 1), ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = Math.hypot(ex, ez); if (!best || d < best[3]) best = [(ex * dz - ez * dx) > 0 ? d : -d, ((k + t + N) % N) * STEP, (k + N) % N, d]; } return best;
}
// how high it lies: over the highest ground across its width, smoothed, so that it never dips under the mountain
let H = null, J = null, TURN = null;
export function heights() {
	if (H) return { H, J, TURN }; const { P, N } = LINE, top = new Float32Array(N); TURN = new Float32Array(N); J = new Float32Array(N); const dir = i => { const a = P[(i - 1 + N) % N], b = P[(i + 1) % N]; return Math.atan2(b[0] - a[0], b[1] - a[1]); };
	for (let i = 0; i < N; i++) { const a = dir(i), [x, z] = P[i]; let t = -99; for (let o = -HALF; o <= HALF + .01; o += HALF / 3) t = Math.max(t, baseY(x + Math.cos(a) * o, z - Math.sin(a) * o)); top[i] = t + .1; const d = dir((i + 4) % N) - dir((i - 4 + N) % N); TURN[i] = Math.atan2(Math.sin(d), Math.cos(d)) / (8 * STEP); J[i] = bump(i * STEP); }
	H = top.slice(); for (let r = 0; r < 40; r++) { const o = H.slice(); for (let i = 0; i < N; i++) H[i] = Math.max(top[i], (o[(i - 1 + N) % N] + o[i] * 2 + o[(i + 1) % N]) / 4); }
	const s = TURN.slice(); for (let i = 0; i < N; i++) { let t = 0; for (let k = -5; k <= 5; k++) t += s[(i + k + N) % N]; TURN[i] = t / 11; } return { H, J, TURN };
}
const at = (A, s) => { const f = s / STEP, i = Math.floor(f), t = f - i, N = LINE.N; return A[((i % N) + N) % N] * (1 - t) + A[(((i + 1) % N) + N) % N] * t; };
// metres of earth on top of the mountain
export function lift(x, z) {
	if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return 0; const q = near(x, z); if (!q) return 0; const [o, s] = q, a = Math.abs(o); if (a >= HALF + SKIRT) return 0; heights();
	const k = at(TURN, s), out = clamp(-o * Math.sign(k) / HALF, 0, 1.5), bank = Math.min(1, Math.abs(k) * 14) * .75 * out * out, edge = 1 - smooth((a - HALF) / SKIRT), y = at(H, s) + at(J, s) * (1 - smooth((a - HALF * .86) / 1.6)) + bank; // the outside of a bend is banked
	return Math.max(0, y - baseY(x, z)) * edge;
}
export const PADDOCK = { x: 1100, z: 409.5 }; // where one borrows a bike
export const clear = (x, z) => { const q = near(x, z); return !!q && Math.abs(q[0]) < 8.2 || x > PADDOCK.x - 18 && x < PADDOCK.x + 18 && z > 402; }; // no trees here (districts.js)
