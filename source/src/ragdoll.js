// Falling bodies: 13 joints with real weight, held together by bones, that hit the ground, kerbs and walls.
// Works on plain numbers; motion.js decides when a body falls and turns the joints back into a pose.
// Joints: 0 hipL 1 hipR 2 shoulderL 3 shoulderR 4 head 5 elbowL 6 elbowR 7 handL 8 handR 9 kneeL 10 kneeR 11 footL 12 footR
import { edgeDist } from './hitbox.js';
const N = 13, JOINT = [14, 18, 7, 11, 5, 8, 12, 9, 13, 15, 19, 16, 20]; // -> bone numbers in motion.js
const RAD = [.115, .115, .105, .105, .1, .045, .045, .035, .035, .06, .06, .065, .065], INV = [.7, .7, .7, .7, 1.3, 1.6, 1.6, 2, 2, 1.2, 1.2, 1.5, 1.5]; // INV: lighter parts give way more
const H = 1 / 60, G = -9.81;
// [a, b, shortest, longest, stiffness] as shares of the starting distance
const LINKS = [[0, 1, 1, 1, 1], [2, 3, 1, 1, 1], [0, 2, .84, 1.02, .8], [1, 3, .84, 1.02, .8], [0, 3, .84, 1.03, .8], [1, 2, .84, 1.03, .8], [4, 2, 1, 1, .9], [4, 3, 1, 1, .9], [2, 5, 1, 1, 1], [3, 6, 1, 1, 1], [5, 7, 1, 1, 1], [6, 8, 1, 1, 1], [0, 9, 1, 1, 1], [1, 10, 1, 1, 1], [9, 11, 1, 1, 1], [10, 12, 1, 1, 1]];
// joints that may not come closer than this (metres)
const APART = [[0, 11, .34], [1, 12, .34], [2, 7, .2], [3, 8, .2], [9, 10, .13], [11, 12, .11], [9, 2, .3], [10, 3, .3], [9, 3, .34], [10, 2, .34], [4, 0, .56], [4, 1, .56], [7, 0, .13], [8, 1, .13], [5, 3, .3], [6, 2, .3], [5, 0, .2], [6, 1, .2]];
const LIMBS = [[2, 5, 7, 7, 8, 9], [3, 6, 8, 11, 12, 13], [0, 9, 11, 14, 15, 16], [1, 10, 12, 18, 19, 20]]; // joints a b c, bones upper lower end
const live = [];
export let cap = 6;
export const setCap = n => { cap = n; };
export const active = () => live.length;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const at = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]], sub = (p, i, j) => [p[i * 3] - p[j * 3], p[i * 3 + 1] - p[j * 3 + 1], p[i * 3 + 2] - p[j * 3 + 2]];
const mid = (p, i, j) => [(p[i * 3] + p[j * 3]) / 2, (p[i * 3 + 1] + p[j * 3 + 1]) / 2, (p[i * 3 + 2] + p[j * 3 + 2]) / 2];
// rotation whose x axis is x and whose y axis is as close to y as possible
function basis(x, y) {
	x = norm(x); const z = norm(cross(x, y)); y = cross(z, x);
	const m00 = x[0], m10 = x[1], m20 = x[2], m01 = y[0], m11 = y[1], m21 = y[2], m02 = z[0], m12 = z[1], m22 = z[2], t = m00 + m11 + m22; let s;
	if (t > 0) { s = .5 / Math.sqrt(t + 1); return [(m21 - m12) * s, (m02 - m20) * s, (m10 - m01) * s, .25 / s]; }
	if (m00 > m11 && m00 > m22) { s = 2 * Math.sqrt(1 + m00 - m11 - m22); return [.25 * s, (m01 + m10) / s, (m02 + m20) / s, (m21 - m12) / s]; }
	if (m11 > m22) { s = 2 * Math.sqrt(1 + m11 - m00 - m22); return [(m01 + m10) / s, .25 * s, (m12 + m21) / s, (m02 - m20) / s]; }
	s = 2 * Math.sqrt(1 + m22 - m00 - m11); return [(m02 + m20) / s, (m12 + m21) / s, .25 * s, (m10 - m01) / s];
}
const mul = (a, b) => [a[0] * b[3] + a[3] * b[0] + a[1] * b[2] - a[2] * b[1], a[1] * b[3] + a[3] * b[1] + a[2] * b[0] - a[0] * b[2], a[2] * b[3] + a[3] * b[2] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const inv = a => [-a[0], -a[1], -a[2], a[3]], yawQ = a => [0, Math.sin(a / 2), 0, Math.cos(a / 2)];
const quat = (W, i) => [W[i * 4], W[i * 4 + 1], W[i * 4 + 2], W[i * 4 + 3]];
const rotV = (q, v) => { const t = cross(q, v).map(k => k * 2), c = cross(q, t); return [v[0] + q[3] * t[0] + c[0], v[1] + q[3] * t[1] + c[1], v[2] + q[3] * t[2] + c[2]]; };

const pelvisF = p => { const c = mid(p, 0, 1), s = mid(p, 2, 3); return basis(sub(p, 0, 1), [s[0] - c[0], s[1] - c[1], s[2] - c[2]]); };
const chestF = p => { const c = mid(p, 0, 1), s = mid(p, 2, 3); return basis(sub(p, 2, 3), [s[0] - c[0], s[1] - c[1], s[2] - c[2]]); };
const headF = p => { const s = mid(p, 2, 3), h = at(p, 4); return basis([h[0] - s[0], h[1] - s[1], h[2] - s[2]], sub(p, 2, 3)); };
const slerpish = (a, b, t) => { const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -t : t, o = a.map((v, i) => v * (1 - t) + b[i] * s), l = Math.hypot(...o); return o.map(v => v / l); };

export function make(h, P, W, K, vel, hit, clock) {
	if (live.length >= cap) { let old = null; for (const r of live) if (!upright(r) && r.age > 1 && (!old || r.age > old.age)) old = r; if (old) { old.asleep = true; live.splice(live.indexOf(old), 1); } } // the oldest one just stays as it lies; whoever is still going over falls to the end, or he would stand there dead
	const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), Y = yawQ(h.rotation.y), scale = h.scale.x || 1;
	const R = { p: new Float64Array(N * 3), o: new Float64Array(N * 3), g: new Float64Array(N), len: [], age: 0, still: 0, acc: 0, asleep: false, n: [], rel: {}, alive: 0, scale, floor: h.position.y, solids: [] };
	JOINT.forEach((b, i) => { let x = P[b * 3], y = P[b * 3 + 1], z = P[b * 3 + 2]; if (i === 4) { const u = rotV(quat(W, 5), [.1, 0, 0]); x += u[0]; y += u[1]; z += u[2]; } x *= scale; y *= scale; z *= scale; R.p[i * 3] = h.position.x + x * c + z * s; R.p[i * 3 + 1] = h.position.y + y; R.p[i * 3 + 2] = h.position.z - x * s + z * c; });
	for (const [a, b] of LINKS) R.len.push(Math.hypot(...sub(R.p, a, b)));
	const w = i => mul(Y, quat(W, i)), p = R.p;
	const pf = inv(pelvisF(p)), cf = inv(chestF(p)), hf = inv(headF(p));
	R.rel = { 0: mul(pf, w(0)), 1: mul(pf, w(1)), '2p': mul(pf, w(2)), '2c': mul(cf, w(2)), 3: mul(cf, w(3)), 4: mul(cf, w(4)), 5: mul(hf, w(5)), 6: mul(cf, w(6)), 10: mul(cf, w(10)) };
	// where the hip centre sits between the thighs
	const hc = mid(p, 0, 1), pc = [h.position.x + (P[0] * c + P[2] * s) * scale, h.position.y + P[1] * scale, h.position.z + (-P[0] * s + P[2] * c) * scale]; R.pc = rotV(inv(pelvisF(p)), [pc[0] - hc[0], pc[1] - hc[1], pc[2] - hc[2]]);
	const left = norm(sub(p, 0, 1));
	LIMBS.forEach(([a, b, e, u, l, f], i) => { const d1 = norm(sub(p, b, a)), d2 = norm(sub(p, e, b)); let n = cross(d1, d2); const k = i > 1 ? 1 : -1; n = norm([n[0] + left[0] * .12 * k, n[1] + left[1] * .12 * k, n[2] + left[2] * .12 * k]); R.n[i] = n; R.rel['u' + i] = mul(inv(basis(d1, n)), w(u)); R.rel['l' + i] = mul(inv(basis(d2, n)), w(l)); R.rel['e' + i] = mul(inv(basis(d2, n)), w(f)); });
	R.toe = [mul(inv(w(16)), w(17)), mul(inv(w(20)), w(21))];
	for (let i = 0; i < N * 3; i += 3) { const v = vel.joints, j = JOINT[i / 3] * 3; R.o[i] = p[i] - (v ? v[j] : vel.vx) * H; R.o[i + 1] = p[i + 1] - (v ? v[j + 1] : 0) * H; R.o[i + 2] = p[i + 2] - (v ? v[j + 2] : vel.vz) * H; }
	R.calm = hit.power < 5; push(R, null, hit, h); live.push(R); return R;
}
export function push(R, point, hit) {
	wake(R); if (hit.power > 5) R.calm = false; R.lift = Math.max(R.lift || 0, 1.5, hit.power > 5 ? (Math.max(0, hit.y) + hit.power * .28) * 1.3 + 1 : 0); const y = point ? point.y : R.floor + hit.h * R.scale;
	for (let i = 0; i < N; i++) {
		const d = point ? Math.hypot(R.p[i * 3] - point.x, R.p[i * 3 + 1] - point.y, R.p[i * 3 + 2] - point.z) : Math.abs(R.p[i * 3 + 1] - y), big = Math.min(1, Math.max(0, (hit.power - 4) / 4));
		const k = (.3 + .6 * big) + (.75 - .5 * big) * Math.exp(-(d * d) / .11);
		R.o[i * 3] -= hit.x * k * H; R.o[i * 3 + 1] -= (hit.y + big * hit.power * .28) * k * H; R.o[i * 3 + 2] -= hit.z * k * H;
	}
}
// the head still far above the feet: not lying, whatever the joints say
export const upright = R => R.p[13] - Math.min(R.p[34], R.p[37]) > .95 * R.scale;
function wake(R) { if (R.asleep) { R.asleep = false; if (!R.gone) live.push(R); } R.still = 0; R.age = Math.min(R.age, 3); }
// a wounded person writhes: knees and hands pull in
export function squirm(R, much = 1) {
	wake(R); const k = Math.random() < .5 ? 0 : 1; R.ache = { t: 0, len: .55 + Math.random() * .6, much, k, both: Math.random() < .35, roll: Math.random() < .6 ? (Math.random() < .5 ? 0 : 1) : -1, hands: Math.random() < .75, head: Math.random() < .6, kick: Math.random() < .3 };
}
// muscles, not blows: for most of a second the joints are drawn to where the pain wants them, then let go
function ache(R) {
	const a = R.ache; a.t += H; if (a.t > a.len) { R.ache = null; return; }
	const p = R.p, S = R.scale, w = Math.sin(a.t / a.len * Math.PI) * a.much, c = mid(p, 0, 1), s = mid(p, 2, 3), f = norm(cross(sub(p, 0, 1), [s[0] - c[0], s[1] - c[1], s[2] - c[2]])), up = [s[0] - c[0], s[1] - c[1], s[2] - c[2]];
	const to = (i, along, out, g) => { for (let q = 0; q < 3; q++) p[i * 3 + q] += (c[q] + up[q] * along + f[q] * out * S - p[i * 3 + q]) * Math.min(.12, g * w); };
	for (let k = 0; k < 2; k++) if (a.both || k === a.k) { if (a.kick) { to(11 + k, -1.5, .02, .012); } else { to(9 + k, .35, .3, .022); to(11 + k, -.45, .12, .016); } }
	if (a.hands) { to(7, .45, .16, .03); to(8, .4, .16, .03); }
	if (a.head) p[13] += 16 * w * H * H;
	if (a.roll >= 0) { p[(2 + a.roll) * 3 + 1] += 26 * w * H * H; p[a.roll * 3 + 1] += 24 * w * H * H; p[(9 + a.roll) * 3 + 1] += 12 * w * H * H; }
}
export function drop(R) { const i = live.indexOf(R); if (i >= 0) live.splice(i, 1); R.gone = true; }

export function step(dt, ctx) {
	const few = live.length > cap + 2;
	for (let q = live.length - 1; q >= 0; q--) {
		const R = live[q]; R.acc = Math.min(R.acc + dt, .1); R.few = few;
		if (R.acc >= H && ctx) { // the ground and walls near it are looked up once per frame
			const rest = ctx.rest || ctx.ground; for (let i = 0; i < N; i++) { const x = R.p[i * 3], y = R.p[i * 3 + 1], z = R.p[i * 3 + 2]; R.g[i] = rest(x, z, y + .15); if (R.g[i] > y && R.g[i] > R.floor + .4) R.g[i] = rest(x, z, y - .2); } // beside a counter, below its top: not lifted onto it
			R.wet = !!ctx.wet?.(R.p[0], R.p[2]);
			R.solids = ctx.solids(R.p[0], R.p[2], 2); R.cars = ctx.cars ? ctx.cars(R.p[0], R.p[2]) : [];
		}
		while (R.acc >= H) { R.acc -= H; sim(R); }
		if (R.asleep) live.splice(q, 1);
	}
}
function pair(p, a, b, d, k) { // move a and b along their line so that they are d apart
	const x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6, f = (l - d) / l * k / (INV[a] + INV[b]), fa = f * INV[a], fb = f * INV[b];
	p[a * 3] += x * fa; p[a * 3 + 1] += y * fa; p[a * 3 + 2] += z * fa; p[b * 3] -= x * fb; p[b * 3 + 1] -= y * fb; p[b * 3 + 2] -= z * fb;
}
// out of a wall or a car: moves the joint, but passes on only a little speed, so nobody is shot out of a tight spot
function shove(p, o, j, x, z) { const l = Math.hypot(x, z), k = l > .012 ? 1 - .012 / l : 0; p[j] += x; p[j + 2] += z; o[j] += x * k; o[j + 2] += z * k; }
function sim(R) {
	const p = R.p, o = R.o, S = R.scale; R.age += H; R.lift = Math.max(1.5, R.lift + G * H); let fast = 0;
	if (R.ache) { ache(R); R.still = 0; }
	if (R.wet) for (let i = 0; i < N * 3; i += 3) if (p[i + 1] < -.2) for (let k = 0; k < 3; k++) o[i + k] += (p[i + k] - o[i + k]) * .05; // water is thick
	for (let i = 0; i < N * 3; i += 3) {
		let vx = (p[i] - o[i]) * .996, vy = (p[i + 1] - o[i + 1]) * .998, vz = (p[i + 2] - o[i + 2]) * .996; const v = Math.hypot(vx, vy, vz), max = 24 * H; if (v > max) { vx *= max / v; vy *= max / v; vz *= max / v; }
		if (R.calm && i > 26 && vy > .7 * H) vy = .7 * H; // legs are heavy: they don't kick up unless a car or blast does it
		if (vy > R.lift * H) vy = R.lift * H; // nothing but the blow itself throws a body up, however tight the spot it is squeezed into
		if (v > fast) fast = v; o[i] = p[i]; o[i + 1] = p[i + 1]; o[i + 2] = p[i + 2]; p[i] += vx; p[i + 1] += vy + G * H * H; p[i + 2] += vz;
	}
	for (let it = R.few ? 3 : 0; it < 7; it++) { // many at once: less exact
		for (let k = 0; k < LINKS.length; k++) { const [a, b, lo, hi, st] = LINKS[k], L = R.len[k]; if (lo === hi) pair(p, a, b, L, st); else { const l = Math.hypot(p[a * 3] - p[b * 3], p[a * 3 + 1] - p[b * 3 + 1], p[a * 3 + 2] - p[b * 3 + 2]); if (l < L * lo) pair(p, a, b, L * lo, st); else if (l > L * hi) pair(p, a, b, L * hi, st); } }
		for (const [a, b, d] of APART) { const x = p[a * 3] - p[b * 3], y = p[a * 3 + 1] - p[b * 3 + 1], z = p[a * 3 + 2] - p[b * 3 + 2]; if (x * x + y * y + z * z < d * d * S * S) pair(p, a, b, d * S, .5); }
		if (it % 2 === 0) hinges(R);
		// ground and walls
		for (let i = 0; i < N; i++) {
			const j = i * 3, r = RAD[i] * S, g = R.g[i] + r;
			if (p[j + 1] < g) { p[j + 1] = g; const f = it === 6 ? .55 : 0; if (f) { o[j] += (p[j] - o[j]) * f; o[j + 2] += (p[j + 2] - o[j + 2]) * f; } o[j + 1] = g; /* no bounce, and no launch out of a kerb */ }
			if (it & 2) continue; // walls and cars every other round
			for (const s of R.solids) if (s.p) { if (p[j + 1] < s.y1 && p[j + 1] > s.y0 - r && p[j] > s.x0 - r && p[j] < s.x1 + r && p[j + 2] > s.z0 - r && p[j + 2] < s.z1 + r) { const e = edgeDist(s.p, p[j], p[j + 2]); if (e.d < r && e.d > -.6) { if (p[j + 1] > s.y1 - .12) p[j + 1] = o[j + 1] = s.y1; /* no launch off a counter */ else shove(p, o, j, e.nx * (r - e.d), e.nz * (r - e.d)); } } } else if (p[j + 1] < s.h + .1 && p[j] > s.x0 - r && p[j] < s.x1 + r && p[j + 2] > s.z0 - r && p[j + 2] < s.z1 + r) { const a = p[j] - s.x0 + r, b = s.x1 + r - p[j], c = p[j + 2] - s.z0 + r, d = s.z1 + r - p[j + 2], m = Math.min(a, b, c, d); if (m > .6) continue; if (m === a) shove(p, o, j, -a, 0); else if (m === b) shove(p, o, j, b, 0); else if (m === c) shove(p, o, j, 0, -c); else shove(p, o, j, 0, d); }
			// cars: out through the nearest side, and carried along if it is moving
			for (const c of R.cars) { const x = p[j] - c.x, z = p[j + 2] - c.z, lx = x * c.c - z * c.s, lz = x * c.s + z * c.c, w = c.w + r, l = c.l + r; if (Math.abs(lx) > w || Math.abs(lz) > l || p[j + 1] > c.y + c.h) continue; let ox = 0, oz = 0; if (p[j + 1] > c.y + c.h - .25) { p[j + 1] = o[j + 1] = c.y + c.h; continue; } if (w - Math.abs(lx) < l - Math.abs(lz)) ox = (lx < 0 ? -w : w) - lx; else oz = (lz < 0 ? -l : l) - lz; shove(p, o, j, (ox * c.c + oz * c.s) * .5, (-ox * c.s + oz * c.c) * .5); }
		}
	}
	R.still = fast < .1 * H * 2.2 ? R.still + H : 0; if (R.still > .4 || R.age > 5) { if (upright(R) && (R.tries = (R.tries || 0) + 1) < 12) buckle(R); else R.asleep = true; }
}
// come to rest on the feet, against a wall or in a gap: the knees give way and the body slides down
function buckle(R) {
	const p = R.p, o = R.o, c = mid(p, 0, 1), s = mid(p, 2, 3), f = norm(cross(sub(p, 0, 1), [s[0] - c[0], s[1] - c[1], s[2] - c[2]])), a = Math.random() * 6.28, x = Math.sin(a) * .9 * H, z = Math.cos(a) * .9 * H;
	for (const i of [9, 10]) for (let k = 0; k < 3; k++) o[i * 3 + k] -= f[k] * 2.2 * H; // knees forward
	for (const i of [0, 1, 2, 3, 4]) { o[i * 3] -= x; o[i * 3 + 1] += 1.2 * H; o[i * 3 + 2] -= z; }
	R.still = 0; R.age = Math.min(R.age, 4);
}
// knees only bend back, elbows only bend forward
function hinges(R) {
	const p = R.p;
	for (let i = 0; i < 4; i++) {
		const leg = i > 1, [a, b, e] = LIMBS[i], l = leg ? sub(p, 0, 1) : sub(p, 2, 3), c = mid(p, 0, 1), s = mid(p, 2, 3); let f = norm(cross(l, [s[0] - c[0], s[1] - c[1], s[2] - c[2]])); // the way the hips / chest face
		const d = norm(sub(p, e, a)), k = dot(f, d); f = [f[0] - d[0] * k, f[1] - d[1] * k, f[2] - d[2] * k]; const m = mid(p, a, e), off = (p[b * 3] - m[0]) * f[0] + (p[b * 3 + 1] - m[1]) * f[1] + (p[b * 3 + 2] - m[2]) * f[2], bad = leg ? .012 - off : off + .005; if (bad <= 0 || Math.hypot(...f) < .3) continue;
		const g = bad * (leg ? .5 : .25) * (leg ? 1 : -1); for (let j = 0; j < 3; j++) { p[b * 3 + j] += f[j] * g; p[a * 3 + j] -= f[j] * g * .35; p[e * 3 + j] -= f[j] * g * .5; }
	}
}

export function centre(R) { const c = mid(R.p, 0, 1); return [c[0], R.floorAt ?? (R.g[0] + R.g[1]) / 2, c[2]]; }
// joints -> body-space rotations W and hip place P[0..2] for a model standing at h
export function read(R, h, K, W, P) {
	const p = R.p, Y = inv(yawQ(h.rotation.y)), put = (i, q) => { q = mul(Y, q); W[i * 4] = q[0]; W[i * 4 + 1] = q[1]; W[i * 4 + 2] = q[2]; W[i * 4 + 3] = q[3]; }, r = R.rel;
	const pf = pelvisF(p), cf = chestF(p), hf = headF(p);
	put(0, mul(pf, r[0])); put(1, mul(pf, r[1])); put(2, slerpish(mul(pf, r['2p']), mul(cf, r['2c']), .5)); for (const i of [3, 4, 6, 10]) put(i, mul(cf, r[i])); put(5, mul(hf, r[5]));
	LIMBS.forEach(([a, b, e, u, l, f], i) => {
		const d1 = norm(sub(p, b, a)), d2 = norm(sub(p, e, b)), x = cross(d1, d2); let n = R.n[i]; n = norm([n[0] + x[0] * .5, n[1] + x[1] * .5, n[2] + x[2] * .5]); const k = dot(n, d1) * .5, k2 = dot(n, d2) * .5; n = R.n[i] = norm([n[0] - d1[0] * k - d2[0] * k2, n[1] - d1[1] * k - d2[1] * k2, n[2] - d1[2] * k - d2[2] * k2]);
		const q = mul(basis(d2, n), r['e' + i]); put(u, mul(basis(d1, n), r['u' + i])); put(l, mul(basis(d2, n), r['l' + i])); put(f, q); if (i > 1) put(f + 1, mul(q, R.toe[i - 2]));
	});
	const c = mid(p, 0, 1), o = rotV(pf, R.pc), v = rotV(Y, [c[0] + o[0] - h.position.x, c[1] + o[1] - h.position.y, c[2] + o[2] - h.position.z]); P[0] = v[0] / R.scale; P[1] = v[1] / R.scale; P[2] = v[2] / R.scale;
}
// on the back or the face, and which way the head points
export function facing(R) { const p = R.p, c = mid(p, 0, 1), s = mid(p, 2, 3), up = [s[0] - c[0], s[1] - c[1], s[2] - c[2]]; return { back: cross(norm(sub(p, 2, 3)), norm(up))[1] > 0, dir: Math.atan2(up[0], up[2]) }; }
export const chest = R => mid(R.p, 2, 3);
export const eye = R => R.p[13];
