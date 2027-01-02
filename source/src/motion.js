// Body motion for everyone: recorded movement (assets/anims/motion.bin, built by tools/motion/build.mjs) blended on one 22-bone
// skeleton of plain numbers, then bent by what happens in the game: aiming, recoil, turning, slopes, hits, falls (ragdoll.js).
// The same result drives the realistic avatars and the simple stand-in bodies.
//   init(ctx)                     once; ctx = { ground(x, z, y), solids(x, z, r) }
//   tick(dt)                      once per game step
//   pose(h, s, owner)             every time a body is drawn; s = the fields listed at poseHuman in models.js
//   bodyHit(human, point, dir, power)   a push: bullet 2-4, car its speed, blast 6-12 (metres per second)
//   shot(human, kick)             recoil in the arms and shoulders
import * as THREE from 'three';
import * as RD from './ragdoll.js';

export const NB = 22;
export const B = { pelvis: 0, spine: 1, spine1: 2, spine2: 3, neck: 4, head: 5, clavL: 6, armL: 7, foreL: 8, handL: 9, clavR: 10, armR: 11, foreR: 12, handR: 13, thighL: 14, calfL: 15, footL: 16, toeL: 17, thighR: 18, calfR: 19, footR: 20, toeR: 21 };
export const PARENT = [-1, 0, 1, 2, 3, 4, 4, 6, 7, 8, 4, 10, 11, 12, 1, 14, 15, 16, 1, 18, 19, 20];
const SUB = PARENT.map((_, i) => { const out = []; for (let j = i; j < NB; j++) { let k = j; while (k > i) k = PARENT[k]; if (k === i) out.push(j); } return out; });
const FS = NB * 4 + 3; // numbers per stored frame
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };

let clips = null, data = null, ctx = null, clock = 0, frameNo = 0;
export const ready = () => !!data;
export const stats = { posed: 0, ragdolls: 0 };
export async function load(base) {
	const [j, b] = await Promise.all([fetch(base + 'motion.json').then(r => r.json()), fetch(base + 'motion.bin').then(r => { if (!r.ok) throw new Error('motion ' + r.status); return r.arrayBuffer(); })]);
	clips = j.clips; data = new Int16Array(b);
}
export const init = c => { ctx = c; };
export const clip = n => clips[n];
export function tick(dt) { clock += dt; frameNo++; stats.posed = 0; RD.step(dt, ctx, clock); stats.ragdolls = RD.active(); }

// ================================================================ quaternions in flat arrays (x y z w at i*4)
function qmul(o, oi, a, ai, b, bi) {
	const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
	o[oi] = ax * bw + aw * bx + ay * bz - az * by; o[oi + 1] = ay * bw + aw * by + az * bx - ax * bz; o[oi + 2] = az * bw + aw * bz + ax * by - ay * bx; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
// conj(a) * b
function qimul(o, oi, a, ai, b, bi) { const t = QT; t[0] = -a[ai]; t[1] = -a[ai + 1]; t[2] = -a[ai + 2]; t[3] = a[ai + 3]; qmul(o, oi, t, 0, b, bi); }
const QT = new Float32Array(4), QA = new Float32Array(4), QB = new Float32Array(4), QC = new Float32Array(4);
function rot(o, oi, q, qi, x, y, z) {
	const a = q[qi], b = q[qi + 1], c = q[qi + 2], w = q[qi + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
	o[oi] = x + w * tx + b * tz - c * ty; o[oi + 1] = y + w * ty + c * tx - a * tz; o[oi + 2] = z + w * tz + a * ty - b * tx;
}
function axis(o, x, y, z, a) { const s = Math.sin(a / 2); o[0] = x * s; o[1] = y * s; o[2] = z * s; o[3] = Math.cos(a / 2); return o; }
// shortest turn from direction u to direction v (both length 1)
function between(o, ux, uy, uz, vx, vy, vz) {
	let w = 1 + ux * vx + uy * vy + uz * vz, x, y, z;
	if (w < 1e-5) { w = 0; if (Math.abs(ux) > Math.abs(uz)) { x = -uy; y = ux; z = 0; } else { x = 0; y = -uz; z = uy; } } else { x = uy * vz - uz * vy; y = uz * vx - ux * vz; z = ux * vy - uy * vx; }
	const l = 1 / Math.hypot(x, y, z, w); o[0] = x * l; o[1] = y * l; o[2] = z * l; o[3] = w * l; return o;
}

// ================================================================ poses: q = 22 local rotations (pelvis: in the body's own space), p = pelvis place
const newPose = () => ({ q: new Float32Array(NB * 4), p: new Float32Array(3) });
function sample(name, t, out) {
	const c = clips[name]; let f, i, j;
	if (c.n === 1) { i = j = 0; f = 0; } else if (c.l) { f = (t / c.d % 1 + 1) % 1 * c.n; i = Math.floor(f) % c.n; j = (i + 1) % c.n; f -= Math.floor(f); } else { f = clamp(t / c.d, 0, 1) * (c.n - 1); i = Math.min(c.n - 2, Math.floor(f)); j = i + 1; f -= i; }
	const a = c.o + i * FS, b = c.o + j * FS, D = data, q = out.q;
	for (let k = 0; k < NB * 4; k += 4) {
		const s = D[a + k] * D[b + k] + D[a + k + 1] * D[b + k + 1] + D[a + k + 2] * D[b + k + 2] + D[a + k + 3] * D[b + k + 3] < 0 ? -f : f, g = 1 - f;
		const x = D[a + k] * g + D[b + k] * s, y = D[a + k + 1] * g + D[b + k + 1] * s, z = D[a + k + 2] * g + D[b + k + 2] * s, w = D[a + k + 3] * g + D[b + k + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
		q[k] = x * l; q[k + 1] = y * l; q[k + 2] = z * l; q[k + 3] = w * l;
	}
	for (let k = 0; k < 3; k++) out.p[k] = (D[a + NB * 4 + k] * (1 - f) + D[b + NB * 4 + k] * f) / 8000;
	return out;
}
function mixBone(a, b, k, w) {
	const s = a[k] * b[k] + a[k + 1] * b[k + 1] + a[k + 2] * b[k + 2] + a[k + 3] * b[k + 3] < 0 ? -w : w, g = 1 - w;
	const x = a[k] * g + b[k] * s, y = a[k + 1] * g + b[k + 1] * s, z = a[k + 2] * g + b[k + 2] * s, c = a[k + 3] * g + b[k + 3] * s, l = 1 / Math.sqrt(x * x + y * y + z * z + c * c);
	a[k] = x * l; a[k + 1] = y * l; a[k + 2] = z * l; a[k + 3] = c * l;
}
function mix(out, b, w, mask) {
	if (w <= .001) return;
	for (let i = 0; i < NB; i++) { const m = mask ? mask[i] * w : w; if (m > .001) mixBone(out.q, b.q, i * 4, m); }
	const m = mask ? mask[0] * w : w; if (m > .001) for (let k = 0; k < 3; k++) out.p[k] = lerp(out.p[k], b.p[k], m);
}
const mask = (...n) => { const m = new Float32Array(NB); for (const [w, l] of n) for (const i of l) m[i] = w; return m; };
const ARMS = [6, 7, 8, 9, 10, 11, 12, 13];
const UPPER = mask([.35, [2]], [.8, [3, 4]], [1, [5, ...ARMS]]), STRIKE = mask([.4, [0, 14, 15, 16, 17, 18, 19, 20, 21]], [.7, [1, 2]], [1, [3, 4, 5, ...ARMS]]);

// scratch
const base = newPose(), tmp = newPose();
const W = new Float32Array(NB * 4), P = new Float32Array(NB * 3), v3 = new Float32Array(3), v3b = new Float32Array(3);
function fk(pose, K) { // locals -> body-space rotations W and joint places P; K = this body's measures
	for (let i = 0; i < NB; i++) {
		const a = PARENT[i];
		if (a < 0) { W.set(pose.q.subarray(0, 4), 0); P[0] = pose.p[0] * K.leg; P[1] = pose.p[1] * K.leg + K.ankle; P[2] = pose.p[2] * K.leg; continue; }
		qmul(W, i * 4, W, a * 4, pose.q, i * 4);
		rot(P, i * 3, W, a * 4, K.off[i * 3], K.off[i * 3 + 1], K.off[i * 3 + 2]);
		P[i * 3] += P[a * 3]; P[i * 3 + 1] += P[a * 3 + 1]; P[i * 3 + 2] += P[a * 3 + 2];
	}
}
// turn bone i and everything hanging from it by q (body space), round the joint
function turn(i, q) {
	const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
	for (const j of SUB[i]) {
		qmul(W, j * 4, q, 0, W, j * 4);
		if (j !== i) { rot(v3, 0, q, 0, P[j * 3] - x, P[j * 3 + 1] - y, P[j * 3 + 2] - z); P[j * 3] = x + v3[0]; P[j * 3 + 1] = y + v3[1]; P[j * 3 + 2] = z + v3[2]; }
	}
}
const turnBy = (i, x, y, z, a) => { if (Math.abs(a) > 1e-4) turn(i, axis(QA, x, y, z, a)); };
// two-bone reach: joints a-b-c, c goes to (x,y,z); pole = direction the middle joint points to; w = strength
function reach(a, b, c, x, y, z, px, py, pz, w = 1) {
	const A = a * 3, Bb = b * 3, C = c * 3;
	if (w < 1) { x = lerp(P[C], x, w); y = lerp(P[C + 1], y, w); z = lerp(P[C + 2], z, w); }
	const l1 = Math.hypot(P[Bb] - P[A], P[Bb + 1] - P[A + 1], P[Bb + 2] - P[A + 2]), l2 = Math.hypot(P[C] - P[Bb], P[C + 1] - P[Bb + 1], P[C + 2] - P[Bb + 2]);
	let dx = x - P[A], dy = y - P[A + 1], dz = z - P[A + 2], d = Math.hypot(dx, dy, dz) || 1e-4; const dd = clamp(d, Math.abs(l1 - l2) + .02, l1 + l2 - .004);
	dx /= d; dy /= d; dz /= d; d = dd;
	// pole, made square to the reach
	const k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const pl = Math.hypot(px, py, pz) || 1; px /= pl; py /= pl; pz /= pl;
	const ca = clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1), sa = Math.sqrt(1 - ca * ca);
	const ex = dx * ca + px * sa, ey = dy * ca + py * sa, ez = dz * ca + pz * sa; // direction of the upper bone
	turn(a, between(QB, (P[Bb] - P[A]) / l1, (P[Bb + 1] - P[A + 1]) / l1, (P[Bb + 2] - P[A + 2]) / l1, ex, ey, ez));
	const fx = P[A] + dx * d - P[Bb], fy = P[A + 1] + dy * d - P[Bb + 1], fz = P[A + 2] + dz * d - P[Bb + 2], fl = Math.hypot(fx, fy, fz) || 1;
	turn(b, between(QB, (P[C] - P[Bb]) / l2, (P[C + 1] - P[Bb + 1]) / l2, (P[C + 2] - P[Bb + 2]) / l2, fx / fl, fy / fl, fz / fl));
}
const setRot = (i, q, w = 1) => { // give bone i (and its children) the body-space rotation q
	const k = i * 4; if (w < 1) { const s = W[k] * q[0] + W[k + 1] * q[1] + W[k + 2] * q[2] + W[k + 3] * q[3] < 0 ? -w : w; let l = 0; for (let j = 0; j < 4; j++) { QC[j] = W[k + j] * (1 - w) + q[j] * s; l += QC[j] * QC[j]; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) QC[j] *= l; q = QC; }
	QT[0] = -W[k]; QT[1] = -W[k + 1]; QT[2] = -W[k + 2]; QT[3] = W[k + 3]; const inv = QT.slice(); qmul(QB, 0, q, 0, inv, 0); turn(i, QB);
};

// ================================================================ one body's state
const spring = () => ({ x: 0, v: 0 });
// damped spring towards 0
function spr(s, dt, f = 4.5, z = .55) { const w = f * Math.PI * 2, n = Math.max(1, Math.ceil(dt / .012)), h = dt / n; for (let i = 0; i < n; i++) { s.v += (-w * w * s.x - 2 * z * w * s.v) * h; s.x += s.v * h; } }
let seed = 1;
// start a body's motion over (its pose went bad)
export function forget(h) { const m = h.userData.mo; if (m?.rag) RD.drop(m.rag); h.userData.mo = null; }
function state(h) {
	const u = h.userData;
	return u.mo ||= {
		id: seed, r: (seed++ * .618034) % 1, t: clock, x: h.position.x, y: h.position.y, z: h.position.z, yaw: h.rotation.y, vx: 0, vz: 0, ax: 0, az: 0, sp: 0, yv: 0, ph: 0, legYaw: 0, turnT: 0, turnDir: 0,
		mv: 0, aim: 0, crouch: 0, air: 0, airT: 0, land: 0, limp: 0, armed: 0, first: true, still: 0, idleT: 0,
		act: null, actT: 0, lastPunch: 0, lastPunchL: 0, combo: 0, ret: 0, retD: 0,
		pitch: spring(), roll: spring(), twist: spring(), neck: spring(), buckle: spring(), shL: spring(), shR: spring(), kick: spring(), rise: spring(),
		fromQ: new Float32Array(NB * 4), fromP: new Float32Array(3), fade: 0, fadeD: .15, q: new Float32Array(NB * 4), p: new Float32Array(3),
		rag: null, up: 0, upD: 0, upClip: '', hit: null, dirt: 0, frozen: false,
	};
}
const freeze = (m, d) => { m.fromQ.set(m.q); m.fromP.set(m.p); m.fade = 1; m.fadeD = d; }; // cross-fade from whatever was on screen
const modelOf = o => o.model || o;

export function bodyHit(owner, point, dir, power) {
	const h = modelOf(owner), m = state(h); if (!data) return;
	const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), l = Math.hypot(dir.x, dir.z) || 1;
	const lx = (dir.x * c - dir.z * s) / l, lz = (dir.x * s + dir.z * c) / l; // push in the body's own space (x = its left)
	const y = point ? point.y - h.position.y : 1.15, side = point ? (point.x - h.position.x) * c - (point.z - h.position.z) * s : 0;
	m.hit = { t: clock, x: dir.x / l * power, y: (dir.y || 0) * power * .4, z: dir.z / l * power, h: y, side, power };
	if (m.rag) { RD.push(m.rag, point, m.hit); return; }
	if (m.die && m.die !== 'done' && m.die.t > .05) { m.die.len = Math.min(m.die.len, m.die.t + (power > 4.2 || y > 1.4 ? 0 : .15)); if (power > 2.5) m.lastDie = null; } // another bullet ends it
	m.pain = Math.min(1, (m.pain || 0) + power * .22);
	if (power > 1.8 && owner?.shoved !== undefined) { const v = Math.min(2.4, power * .55); m.sx = dir.x / l * v; m.sz = dir.z / l * v; } // knocked back a step or two
	const k = clamp(power, 0, 6) * 2.3;
	if (y > 1.4) { m.neck.v += lz * k * 2.6; m.roll.v -= lx * k * 1.2; m.pitch.v += lz * k * .8; }
	else if (y > .85) { m.pitch.v += lz * k * 2.6; m.roll.v -= lx * k * 1.9; m.twist.v += (side * lz * 14 - lx * .6) * k * .55; if (Math.abs(side) > .12) (side > 0 ? m.shL : m.shR).v += k * 3; m.neck.v -= lz * k * .9; }
	else { m.buckle.v += k * 1.3; m.roll.v += Math.sign(side || 1) * k * .7; m.pitch.v += k * .7; }
}
// Two people run into each other. who = either of them, b = { npc: may be knocked over, side, point, dir (the way who is pushed), force (m/s), other, me (ran into the
// other) }. The one who runs in puts the shoulder forward; the other is turned round it, stumbles away, or goes down
export function bump(who, b) {
	const h = modelOf(who), m = h && data ? state(h) : null; if (!m) return false;
	if (m.rag || m.up > 0 || m.die || who.dead || who.fall > 0 || m.sw > .1) return true;
	const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), rx = b.point.x - h.position.x, rz = b.point.z - h.position.z, left = b.side === 'L' ? 1 : b.side === 'R' ? -1 : rx * c - rz * s >= 0 ? 1 : -1, f = clamp(b.force || 2, .8, 9), o = b.other?.pos;
	if (b.me) { m.bump = { me: true, t: 0, len: .5, left, k: smooth(.8, 4.5, f) * .75 + .25 }; return true; }
	if (b.npc && f > 4.6 && Math.random() < (f - 3.8) / 3) { bodyHit(who, b.point, b.dir, clamp(f * .85, 4.5, 7)); who.fall = 2.4; return true; }
	const turn = Math.sign(rz * b.dir.x - rx * b.dir.z) || left, v = clamp(f * .42, .5, 2.7);
	m.bump = { t: 0, len: .55 + f * .11, left, k: smooth(.6, 5, f), vx: b.dir.x * v, vz: b.dir.z * v, spin: turn * clamp(f * .75, .8, 4.2), ox: o?.x, oz: o?.z };
	m.twist.v += turn * f * 1.1; m.roll.v += (b.dir.x * c - b.dir.z * s > 0 ? -1 : 1) * f * .8; m.neck.v += f * .7; (left > 0 ? m.shL : m.shR).v += f * .8;
	if (who.sp !== undefined) who.sp = 0; return true;
}
function bumped(h, m, owner, dt) {
	const b = m.bump, p = owner?.pos; b.t += dt; if (b.t > (b.me ? b.len : 3)) { m.bump = null; return; }
	if (b.me || !p || owner.shoved === undefined || b.t > b.len + .5) return; // another player is moved by his own game
	const k = Math.exp(-dt * 3.4); p.x += b.vx * dt; p.z += b.vz * dt; b.vx *= k; b.vz *= k; owner.collide?.(.34); h.position.x = p.x; h.position.z = p.z;
	if (owner.yaw !== undefined) { owner.yaw += b.spin * dt; b.spin *= Math.exp(-dt * 5); h.rotation.y = owner.yaw; }
}
function leanIn(m, b) {
	const w = (b.me ? Math.sin(clamp(b.t / b.len, 0, 1) ** .6 * Math.PI) : Math.sin(clamp(b.t / b.len, 0, 1) ** .5 * Math.PI)) * b.k; if (w <= 0) return;
	if (b.me) { // chest turned, shoulder first, the arm close to the body
		turnBy(B.spine1, 0, 1, 0, -b.left * .48 * w); turnBy(B.spine2, 0, 1, 0, -b.left * .42 * w); turnBy(B.spine1, 0, 0, 1, -b.left * .24 * w); turnBy(B.spine1, 1, 0, 0, .22 * w); turnBy(B.neck, 0, 1, 0, b.left * .75 * w);
		const L = b.left > 0, S = (L ? B.armL : B.armR) * 3; reach(L ? B.armL : B.armR, L ? B.foreL : B.foreR, L ? B.handL : B.handR, P[S] - b.left * .16, P[S + 1] - .3, P[S + 2] + .2, b.left * .5, -1, -.2, w * .85);
	} else { // arms thrown out for balance
		turnBy(B.armL, 0, 0, 1, .62 * w); turnBy(B.armR, 0, 0, 1, -.62 * w); turnBy(B.foreL, 0, 0, 1, .25 * w); turnBy(B.foreR, 0, 0, 1, -.25 * w); turnBy(B.spine1, 1, 0, 0, .16 * w);
	}
}
// the good hand on the arm that was shot
function holdArm(m, w) {
	if (w <= .01) return; const L = m.ws > 0, a = (L ? B.armL : B.armR) * 3, f = (L ? B.foreL : B.foreR) * 3, x = (P[a] + P[f]) / 2, y = (P[a + 1] + P[f + 1]) / 2, z = (P[a + 2] + P[f + 2]) / 2;
	turnBy(B.spine1, 0, 0, 1, m.ws * -.12 * w); turnBy(B.spine1, 1, 0, 0, .14 * w);
	reach(L ? B.armR : B.armL, L ? B.foreR : B.foreL, L ? B.handR : B.handL, x - m.ws * .02, y, z + .07, -m.ws * .6, -1, .3, w);
}
export function shot(owner, kick = 1) { const m = state(modelOf(owner)); m.kick.v = Math.min(m.kick.v + kick * 1.9, 5); m.rise.v = Math.min(m.rise.v + kick * 6, 14); m.pitch.v -= kick * .28; m.shotT = clock; }
// play one movement on top of the rest: { clip, from, to, speed, mask, full }
export function act(owner, a) { const m = state(modelOf(owner)); m.act = a; m.actT = 0; }
// how far in front of the feet the head of a swimmer is
export const headAhead = h => (h.userData.mo?.sw || 0) * (h.userData.mo?.swv || 0) * .85;
// 2 = shot and still on the feet, 1 = in pain on the ground, 0 = neither
export const suffering = owner => hurting(modelOf(owner).userData.mo);
export function hurting(m) { return !m ? 0 : m.die && m.die !== 'done' ? 2 : m.rag && clock < (m.writhe || 0) ? 1 : 0; }
// where a fallen body's chest rests, once it has come to a stop
export function restsAt(owner) { const R = modelOf(owner).userData.mo?.rag; return R && (R.asleep || R.age > 1.4) ? RD.chest(R) : null; }
export const lying = owner => !!modelOf(owner).userData.mo?.rag;
export function reset(owner) { const h = modelOf(owner), m = h.userData.mo; if (m?.rag) { RD.drop(m.rag); } h.userData.mo = null; }

// ================================================================ walking and standing
const GAITS = { m: ['m_walk0', 'm_fast', 'm_jog', 'm_run', 'm_sprint'], f: ['f_walk0', 'f_fast', 'f_jog', 'f_run', 'f_sprint'] };
const IDLES = ['_idle0', '_idle2', '_idle1', '_idle3'];
function gait(name, ph, out) { const c = clips[name]; return sample(name, (ph + c.ph) * c.d, out); }
function locomotion(m, s, K, dt, speed) {
	const g = K.sex, id = Math.floor(m.r * 97), leg = K.leg;
	// standing: breathing, looking round, shifting weight; everybody drifts between takes on their own clock
	const slot = Math.floor((clock + m.r * 60) / 11), k = smooth(0, .12, ((clock + m.r * 60) / 11) % 1), pick = n => g + IDLES[(id * 7 + n * 5 + (n * n) % 3) % (s.aim > .3 || s.fp ? 2 : 4)];
	const mv = m.mv, standing = 1 - mv;
	if (standing > .01) { sample(pick(slot), clock + m.r * 30, base); if (k < 1) { sample(pick(slot - 1), clock + m.r * 30, tmp); mix(base, tmp, 1 - k); } if (s.talk > 0) { sample(g + '_talk', clock + m.r * 30, tmp); mix(base, tmp, s.talk); } }
	if (mv > .01) {
		const G = GAITS[g], v = speed / leg, sp = G.map(n => clips[n].v); let i = 0; while (i < 3 && v > sp[i + 1]) i++;
		const f = smooth(0, 1, (v - sp[i]) / (sp[i + 1] - sp[i])), a = clips[G[i]], b = clips[G[i + 1]];
		// stride grows with speed: the feet cover exactly the ground that goes by
		const stride = lerp(a.v * a.d, b.v * b.d, f) * clamp(.55 + .45 * v / Math.max(.01, lerp(a.v, b.v, f)), .5, 1.2); m.ph = (m.ph + dt * v / stride * (m.back ? -1 : 1)) % 1;
		const first = i === 0 && id % 2 ? g + '_walk1' : G[i], out = standing > .01 ? tmp2 : base;
		gait(first, m.ph, out); if (f > .01) { gait(G[i + 1], m.ph, tmp); mix(out, tmp, f); }
		if (m.limp > .02) { gait(speed > 2.4 ? g + '_limprun' : g + '_limp', m.ph, tmp); mix(out, tmp, m.limp); }
		if (out !== base) mix(base, out, smooth(0, 1, mv));
	}
	if (m.crouch > .01) { if (mv < .99) sample('crouch', clock + m.r * 9, tmp); if (mv > .01) { gait('crouchwalk', m.ph * .8, mv < .99 ? tmp2 : tmp); if (mv < .99) mix(tmp, tmp2, mv); } mix(base, tmp, smooth(0, 1, m.crouch)); }
}
const tmp2 = newPose();

// where the weapon sits against the body while aiming (metres; x = towards the body's left) and where the other hand holds it
const HOLD = {
	pistol: { x: -.045, y: -.03, z: .5, fore: null }, smg: { x: -.13, y: -.1, z: .3, fore: [0, .05, .16] }, shotgun: { x: -.15, y: -.1, z: .27, fore: [0, .055, .25] },
	rifle: { x: -.15, y: -.1, z: .27, fore: [0, .06, .22] }, sniper: { x: -.15, y: -.1, z: .27, fore: [0, .055, .25] },
};
// the supporting hand against the gun: f = where the fingers point, p = where the palm faces (gun space: +z muzzle, +y up, +x its left side)
const LH = { fore: { f: [-.62, .3, .72], p: [-.15, .97, -.2] }, cup: { f: [-.5, -.15, .85], p: [-.85, .1, -.5] } };
for (const k in LH) { const L = LH[k], n = Math.hypot(...L.f); L.f = L.f.map(v => v / n); const d = L.p[0] * L.f[0] + L.p[1] * L.f[1] + L.p[2] * L.f[2]; L.p = L.p.map((v, i) => v - L.f[i] * d); const l = Math.hypot(...L.p); L.p = L.p.map(v => v / l); const x = new THREE.Vector3(...L.p).negate(), y = new THREE.Vector3(...L.f).negate(), z = x.clone().cross(y); L.q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)).toArray(); }
const HF = new Float32Array(4), GF = new Float32Array(4);

// ================================================================ the whole thing, once per drawn body
// h = model group, s = pose fields, K = { sex, leg, ankle, off, handC } measured from the skeleton that will show it
export function pose(h, s, K, owner) {
	const m = state(h); let dt = clock - m.t; m.t = clock; stats.posed++;
	if (dt > .5) dt = .5; // was not drawn for a while
	const px = h.position.x, pz = h.position.z, py = h.position.y; let yaw = h.rotation.y;
	if (owner?.wound && owner.wound !== m.wo) { m.wo = owner.wound; m.wt = clock; const q = m.wo.point; m.ws = q && (q.x - px) * Math.cos(yaw) - (q.z - pz) * Math.sin(yaw) < 0 ? -1 : 1; }
	// ---- lying: dead, knocked over, or shot in the legs
	const want = s.dead || s.fall > 0 || s.down;
	const far = Math.hypot(px - m.x, pz - m.z), leap = Math.hypot(px - (m.cx ?? px), pz - (m.cz ?? pz)); m.cx = px; m.cz = pz; // another player's place comes from his own game, where the body may lie a few steps off: only a leap is a new life, or he would stand up and die again and again
	if (m.rag && far > 1.5 && (leap > 1.5 || far > 20) && clock > m.t0 + .05) { RD.drop(m.rag); m.rag = null; m.up = 0; m.first = true; } // moved elsewhere: a new life
	if (!s.dead) m.die = null;
	else if (!m.rag && m.die !== 'done') { m.die ||= howToDie(m, s, owner); if (m.die !== 'done' && (m.die.t += dt) >= m.die.len) m.die = 'done'; }
	if (m.pain) m.pain = Math.max(m.die && m.die !== 'done' ? .9 : 0, m.pain - dt * .35);
	if (m.sx || m.sz) { // the feet follow, because the body really moves
		const k = Math.exp(-dt * 5); if (owner?.pos && !want) { owner.pos.x += m.sx * dt; owner.pos.z += m.sz * dt; owner.collide?.(.34); h.position.x = owner.pos.x; h.position.z = owner.pos.z; } m.sx *= k; m.sz *= k; if (Math.hypot(m.sx, m.sz) < .08) m.sx = m.sz = 0;
	}
	const dying = m.die && m.die !== 'done' ? m.die : null;
	if (dying) { staggerOn(h, m, dying, owner, dt); yaw = h.rotation.y; }
	else if (m.bump && !want) { bumped(h, m, owner, dt); yaw = h.rotation.y; }
	if (want && !dying && !m.rag && !m.up) startFall(h, m, s, K);
	if (m.rag) { if (lie(h, m, s, K, owner, dt)) return true; }
	else if (m.up > 0) { m.up = Math.max(0, m.up - dt); if (want && (s.dead || s.down)) { m.up = 0; startFall(h, m, s, K); if (lie(h, m, s, K, owner, 0)) return true; } }
	// ---- how the body really moves, from its change of place
	if (dt > 1e-4) {
		let vx = (px - m.x) / dt, vz = (pz - m.z) / dt; if (vx * vx + vz * vz > 900 || m.first) { vx = vz = 0; m.yv = 0; m.yaw = yaw; }
		const f = 1 - Math.exp(-dt * 14), ox = m.vx, oz = m.vz; m.vx += (vx - m.vx) * f; m.vz += (vz - m.vz) * f;
		const g = 1 - Math.exp(-dt * 7); m.ax += ((m.vx - ox) / dt - m.ax) * g; m.az += ((m.vz - oz) / dt - m.az) * g;
		m.yv += (clamp(wrap(yaw - m.yaw) / dt, -9, 9) - m.yv) * (1 - Math.exp(-dt * 9)); m.x = px; m.z = pz; m.first = false;
	}
	const cy = Math.cos(yaw), sy = Math.sin(yaw), fwd = m.vx * sy + m.vz * cy, left = m.vx * cy - m.vz * sy, speed = s.gym?.k === 1 ? s.gym.v : Math.hypot(fwd, left); // on a belt the ground runs, not the body
	const e = (r) => 1 - Math.exp(-dt * r);
	m.mv += ((speed > .22 && !s.air ? 1 : 0) - m.mv) * e(speed > .22 ? 11 : 7);
	m.aim += ((s.aim || 0) - m.aim) * e(16); m.crouch += (Math.max(s.crouch || 0, s.cower ? 1 : 0) - m.crouch) * e(8); m.limp += ((s.limp ? 1 : 0) - m.limp) * e(5);
	// ---- legs follow the direction of travel, the chest keeps facing ahead
	let tgt = 0; if (speed > .3) { const a = Math.atan2(left, fwd); m.back = m.back ? Math.abs(a) > 1.45 : Math.abs(a) > 1.75; tgt = m.back ? wrap(a + Math.PI) : a; tgt = clamp(tgt, -1.45, 1.45); }
	const dYaw = wrap(yaw - m.yaw); m.yaw = yaw;
	if (m.mv > .3 || s.air) { m.legYaw += wrap(tgt - m.legYaw) * e(9); m.turnT = 0; }
	else { // standing: feet stay planted until the body has turned far enough, then step round
		m.legYaw = clamp(m.legYaw - dYaw, -1.5, 1.5);
		if (!m.turnT && (Math.abs(m.legYaw) > .85 || Math.abs(m.legYaw) > .25 && Math.abs(m.yv) < .3 && (m.still += dt) > .5)) { m.turnT = 1e-3; m.turnFrom = m.legYaw; m.still = 0; }
		if (m.turnT) { m.turnT += dt / .42; m.legYaw = m.turnFrom * (1 - smooth(.1, .9, m.turnT)); if (m.turnT >= 1) m.turnT = 0; }
	}
	if (dying) { m.limp = Math.max(m.limp, .8); m.aim *= 1 - e(6); }
	locomotion(m, s, K, dt, speed); swimming(m, s, dt, speed, e);
	// ---- in the air
	if (s.air) { m.airT += dt; } else { if (m.airT > .28) { m.land = 1; m.landK = clamp(m.airT * 1.1, .35, 1); } m.airT = 0; }
	m.air += ((s.air && m.airT > .02 ? 1 : 0) - m.air) * e(s.air ? 13 : 16);
	if (m.air * (1 - (m.fl || 0)) > .01) { sample('jumpUp', .55 + Math.min(m.airT, .5) * 1.1, tmp); if (m.airT > .5) mix(tmp, sample('jumpAir', clock * 1.2 + m.r, tmp2), smooth(.5, .9, m.airT)); mix(base, tmp, m.air * (1 - (m.fl || 0))); }
	if (m.land > 0) { m.land -= dt / .5; const k = Math.max(0, m.land); sample('land', (1 - k) * .55, tmp); mix(base, tmp, smooth(0, .5, k) * m.landK * (1 - m.mv * .55)); }
	// ---- one-off movements: punches, swings, reloading, getting into a car ...
	if (s.punch > m.lastPunch + .3 || s.punchL > m.lastPunchL + .3) strike(m, s);
	m.lastPunch = s.punch || 0; m.lastPunchL = s.punchL || 0;
	if (s.guard > .05) { sample('fists', .87, tmp); mix(base, tmp, clamp(s.guard * 1.6, 0, 1), m.mv > .3 ? UPPER : null); }
	if (m.act) {
		const a = m.act; m.actT += dt * (a.speed || 1); const L = a.to - (a.from || 0), t = m.actT;
		if (t >= L && !a.hold) m.act = null; else { sample(a.clip, Math.min(a.to, (a.from || 0) + t), tmp); const w = Math.min(1, t / (a.in || .08), a.hold ? 1 : (L - t) / (a.out || .18)); mix(base, tmp, clamp(w, 0, 1), a.full && (a.full > 1 || m.mv < .4) ? null : a.mask || UPPER); }
	}
	if (m.up > 0) { sample(m.upClip, clips[m.upClip].d * (1 - m.up / m.upD) , tmp); mix(base, tmp, smooth(0, .18, m.up / m.upD)); }

	if (dying?.clip && dying.t > dying.on) mix(base, sample(dying.clip, dying.from + dying.t - dying.on, tmp), smooth(0, .22, dying.t - dying.on));
	fk(base, K); if (m.sw > .01) { const up = m.sw * m.swv * .44; for (let i = 1; i < NB * 3; i += 3) P[i] += up; } // stretched out, the back is at the surface
	if (s.low > 0 || m.lw > .01) { // pressed down behind something low (cover.js): hips and head well under the edge, feet where they were
		m.lw = lerp(m.lw || 0, s.low || 0, e(12)); const w = m.lw, L = B.footL * 3, R = B.footR * 3, l = [P[L], P[L + 1], P[L + 2]], r = [P[R], P[R + 1], P[R + 2]]; for (let i = 1; i < NB * 3; i += 3) P[i] -= .24 * w;
		reach(B.thighL, B.calfL, B.footL, l[0], l[1], l[2], .25, .5, 1, w); reach(B.thighR, B.calfR, B.footR, r[0], r[1], r[2], -.25, .5, 1, w);
	}
	// ---- the body leans into speeding up, braking and corners
	const run = smooth(2, 6, speed), af = m.ax * sy + m.az * cy, al = m.ax * cy - m.az * sy;
	const leanF = clamp(af * .016, -.16, .2) * (1 - m.air) + (s.lean || 0) * .6, leanS = clamp(-al * .008 - m.yv * speed * .012, -.2, .2) * (1 - m.air);
	if (!s.fp) { turnBy(0, 1, 0, 0, leanF); turnBy(0, 0, 0, 1, leanS); }
	if (Math.abs(m.legYaw) > .01) { turnBy(0, 0, 1, 0, m.legYaw); turnBy(B.spine1, 0, 1, 0, -m.legYaw * .55); turnBy(B.spine2, 0, 1, 0, -m.legYaw * .45); }
	if (m.turnT) { const k = Math.sin(m.turnT * Math.PI), f = m.turnFrom > 0 === m.turnT < .5; const i = f ? B.thighL : B.thighR; turnBy(i, 1, 0, 0, -.42 * k * Math.abs(Math.sin(m.turnT * 2 * Math.PI))); turnBy(i + 1, 1, 0, 0, .75 * k * Math.abs(Math.sin(m.turnT * 2 * Math.PI))); }
	if (!s.fp && m.sw < .1) { manner(m, s, dt, speed); atEase(m, s, K, dt, e, dying || want || s.rest || m.rw > .05); }
	// ---- hits, recoil: springs
	spr(m.pitch, dt, 2.6, .5); spr(m.roll, dt, 2.4, .5); spr(m.twist, dt, 3, .5); spr(m.neck, dt, 3.4, .45); spr(m.buckle, dt, 2.2, .7); spr(m.shL, dt, 3.2, .5); spr(m.shR, dt, 3.2, .5); spr(m.kick, dt, 6, .6); spr(m.rise, dt, 4.2, .65);
	const pt = clamp(m.pitch.x, -.9, .9), rl = clamp(m.roll.x, -.7, .7), tw = clamp(m.twist.x, -.8, .8);
	turnBy(B.spine, 1, 0, 0, pt * .3); turnBy(B.spine1, 1, 0, 0, pt * .4); turnBy(B.spine2, 1, 0, 0, pt * .3); turnBy(B.spine1, 0, 0, 1, rl); turnBy(B.spine2, 0, 1, 0, tw); turnBy(B.neck, 1, 0, 0, clamp(m.neck.x, -.7, .7));
	turnBy(B.armL, 0, 0, 1, clamp(m.shL.x, -.8, .8)); turnBy(B.armR, 0, 0, 1, -clamp(m.shR.x, -.8, .8));
	if (s.handsUp || m.hu > .01) { m.hu = lerp(m.hu || 0, s.handsUp ? 1 : 0, e(7)); const w = m.hu, sh = P[B.armL * 3 + 1], n = Math.sin(clock * 5 + m.r * 9) * .012; reach(B.armL, B.foreL, B.handL, .36, sh + .3 + n, .1, 1, -.4, -.1, w); reach(B.armR, B.foreR, B.handR, -.36, sh + .3 - n, .1, -1, -.4, -.1, w); }
	if (s.cower || m.co > .01) { m.co = lerp(m.co || 0, s.cower ? 1 : 0, e(6)); const w = m.co, H = B.head * 3; turnBy(B.spine1, 1, 0, 0, .5 * w); turnBy(B.neck, 1, 0, 0, .5 * w); reach(B.armL, B.foreL, B.handL, P[H] + .07, P[H + 1] + .13, P[H + 2] - .02, 1, -.3, .5, w); reach(B.armR, B.foreR, B.handR, P[H] - .07, P[H + 1] + .13, P[H + 2] - .02, -1, -.3, .5, w); }
	if (s.phone || m.ph1 > .01) { m.ph1 = lerp(m.ph1 || 0, s.phone ? 1 : 0, e(5)); if (s.phone) m.film = lerp(m.film || 0, s.phone < .8 ? 1 : 0, e(6)); const H = B.head * 3, f = m.film; /* at the ear, or held up in front to film */ turnBy(B.head, 0, 0, 1, .12 * m.ph1 * (1 - f)); reach(B.armR, B.foreR, B.handR, P[H] - lerp(.115, .1, f), P[H + 1] - lerp(.01, .07, f), P[H + 2] + lerp(.035, .42, f), -.6, -1, .15, m.ph1); }
	if (s.brolly || m.br > .01) { m.br = lerp(m.br || 0, s.brolly ? 1 : 0, e(5)); const sh = P[B.armR * 3 + 1]; reach(B.armR, B.foreR, B.handR, -.16, sh - .27, .26, -1, -1, -.3, m.br); } // an umbrella held up in front of the chest
	if (s.rest || m.rw > .01) resting(m, s.rest, K, e); if (!s.fp && (s.tired || s.drunk || m.ti > .01 || m.dr > .01)) weary(m, s, K, dt, e, dying || want); else m.yawn = m.nod = 0;
	{ const d = s.dance || shuffle(s.gest); if (d || m.dn > .01) dancing(m, d, e); } if (s.gest || m.gsw > .01) gesture(m, s.gest, K, e); else m.hs = m.gsh = null;
	if (s.hands || m.hw > .01) { // both hands on something in front: a stretcher, a hose, a chest that needs pumping. [half width, height, forward]
		m.hw = lerp(m.hw || 0, s.hands ? 1 : 0, e(8)); const H = m.hands = s.hands || m.hands; reach(B.armL, B.foreL, B.handL, H[0], H[1], H[2], 1, -1, -.3, m.hw); reach(B.armR, B.foreR, B.handR, -(H[3] ?? H[0]), H[4] ?? H[1], H[5] ?? H[2], -1, -1, -.3, m.hw);
	}
	if (s.shove || m.sv > .01) { m.sv = lerp(m.sv || 0, s.shove ? 1 : 0, e(6)); turnBy(0, 1, 0, 0, .2 * m.sv); turnBy(B.spine1, 1, 0, 0, .2 * m.sv); turnBy(B.neck, 1, 0, 0, -.22 * m.sv); } // the whole weight against a car (carctl.js)
	if (s.kay) paddling(m, s.kay, K); else if (s.gym?.k === 0) pressing(m, s.gym, K); else if (m.gy) { m.gy = 0; m.first = true; }
	if (s.fly || m.fl > .01) flying(m, s.fly, e); if (s.cast || s.ward || m.wd > .01) casting(m, s, e);
	// ---- weapon
	if (s.grab && K.off) { // a hand on the door
		const dx = s.grab.x - px, dy = s.grab.y - py, dz = s.grab.z - pz, x = dx * cy - dz * sy, z = dx * sy + dz * cy; m.gw = lerp(m.gw || 0, 1, e(14)); if (x > 0) reach(B.armL, B.foreL, B.handL, x, dy, z, 1, -1, 0, m.gw); else reach(B.armR, B.foreR, B.handR, x, dy, z, -1, -1, 0, m.gw); } else m.gw = 0;
	if (s.haul > 0) {
		const y = s.haulY - py + .04, z = s.haulZ === undefined ? .42 : clamp(s.haulZ, -.3, .6), w = s.haul;
		if (s.over) { turnBy(0, 0, 0, 1, -.5 * w); turnBy(B.spine1, 0, 0, 1, .12 * w); const hy = P[1] - .16, lz = P[2] + .3; reach(B.thighL, B.calfL, B.footL, -.42, hy, lz, .1, .7, .7, w); reach(B.thighR, B.calfR, B.footR, -.62, hy + .1, lz + .06, -.1, .7, .7, w); reach(B.armL, B.foreL, B.handL, .4, y, z, 1, 0, -.5, w); turnBy(B.armR, 0, 0, 1, -.9 * w); } // one hand on the wall, legs swung out to the other side
		else { reach(B.armL, B.foreL, B.handL, .26, y, z, 1, .2, -.6, w); reach(B.armR, B.foreR, B.handR, -.26, y, z, -1, .2, -.6, w); }
	} // hands on the edge
	if (s.duck > 0) { turnBy(B.spine1, 1, 0, 0, s.duck * .5); turnBy(B.neck, 1, 0, 0, s.duck * .5); turnBy(B.spine1, 0, 0, 1, s.side * s.duck * .5); }
	m.gun = 0; if (s.gun) hold(m, s, K, e);
	else if (s.aim > .05 && !s.fp) { turnBy(B.spine2, 1, 0, 0, -(s.pitch || 0) * .3 * s.aim); }
	if (s.clasp > 1 || m.ck > .01) { m.ck = lerp(m.ck || 0, s.clasp > 1 ? 1 : 0, e(13)); const y = P[B.armL * 3 + 1]; turnBy(B.spine1, 1, 0, 0, .1 * m.ck); reach(B.armL, B.foreL, B.handL, -.13, y + .03, .4, .8, -.35, .9, m.ck); reach(B.armR, B.foreR, B.handR, -.17, y + .0, .33, -1, -.5, .1, m.ck); } // from behind: the left arm round the neck, the right hand on its wrist (sneak.js)
	if (s.clasp === 1 || m.cl > .01) { m.cl = lerp(m.cl || 0, s.clasp === 1 ? 1 : 0, e(9)); const y = P[B.armL * 3 + 1]; reach(B.armL, B.foreL, B.handL, -.03, y - .09, .47, 1, -.15, .25, m.cl); palm(K, false, -.9, .1, -.35, 0, 0, -1, m.cl); } // the left arm across the chest of a hostage
	// ---- head: looks where the eyes want to go
	const eyeing = m.bump && !m.bump.me && m.bump.ox !== undefined && m.bump.t > .35 ? Math.atan2(m.bump.ox - px, m.bump.oz - pz) : s.look; // who was that?
	if (eyeing !== undefined || m.lk) { const a = eyeing === undefined ? 0 : clamp(wrap(eyeing - yaw), -1.15, 1.15); m.lk = lerp(m.lk || 0, a, e(6)); if (Math.abs(m.lk) < .005) m.lk = 0; turnBy(B.neck, 0, 1, 0, m.lk * .4); turnBy(B.head, 0, 1, 0, m.lk * .5); }
	// ---- knees give way a little when hit in the legs or landing
	if (dying) wound(m, dying, K); else if (m.wo && !m.wo.fatal && m.wo.zone === 'arm' && clock - m.wt < 9 && !m.act) holdArm(m, smooth(0, .4, clock - m.wt) * (1 - smooth(7.5, 9, clock - m.wt)));
	if (m.bump) leanIn(m, m.bump);
	const drop = clamp(m.buckle.x + (dying && !dying.clip ? dying.sag : 0), 0, .42); if (!s.swim && !s.haul && !(m.fl > .3) && !m.gy && !(m.rw > .25)) plant(h, m, s, K, drop, yaw, e);
	if (s.yield || m.kn > .01) kneel(m, s, K, e);
	if (dying?.knees) toKnees(m, dying, K);
	if (m.up > 0) { const lo = Math.min(P[1] - .1, P[28] - .03, P[40] - .03, P[46] - .06, P[58] - .06, P[52] - .02, P[64] - .02); for (let i = 1; i < NB * 3; i += 3) P[i] -= lo; } // something always touches the ground while getting up
	m.fist = m.gy || m.act && /jab|cross|hook/.test(m.act.clip) || s.guard > .2 ? .95 : speed > 3.5 ? .55 : m.die && m.die !== 'done' ? .6 : 0;
	finish(h, m, K, dt);
	return true;
}
// ---- gestures (gestures.js): how long each takes, in seconds. s.gest: { id, t: seconds since it began }
export const GESTURES = { money: 3.6, fuck: 2.4, wave: 2.4, clap: 3, thumb: 2.2, cheer: 2.6, dance: 8, bow: 2.6 };
export const gestNow = (g, time) => g && time - g.at < GESTURES[g.id] && time >= g.at ? { id: g.id, t: time - g.at } : undefined;
const envelope = (id, t) => smooth(0, .22, t) * (1 - smooth(GESTURES[id] - .32, GESTURES[id], t));
function shuffle(g) { // two of them are moves of the dancers on the stage
	if (g?.id === 'dance') return { b: g.t * 2.1, k: envelope('dance', g.t), m: 1 + Math.floor(g.t / 1.9) % 5 };
	if (g?.id === 'bow') { const k = envelope('bow', g.t); return { b: 0, k, m: 8, bow: 1.15 * smooth(.1, .7, g.t) * (1 - smooth(1.7, 2.4, g.t)) }; }
	return null;
}
// turn a hand: where its fingers point (f) and where its palm faces (p), in the body's space
function palm(K, right, fx, fy, fz, px, py, pz, w) {
	const inv = right ? K.handInv : K.offInv; if (!inv) return; const l = Math.hypot(fx, fy, fz); fx /= l; fy /= l; fz /= l;
	const d = px * fx + py * fy + pz * fz; px -= fx * d; py -= fy * d; pz -= fz * d; const n = Math.hypot(px, py, pz) || 1; px /= n; py /= n; pz /= n; if (right) [px, py, pz] = [py * fz - pz * fy, pz * fx - px * fz, px * fy - py * fx]; // the gun hand is measured a quarter turn round
	const k = right ? 1 : -1, xx = px * k, xy = py * k, xz = pz * k, yx = -fx, yy = -fy, yz = -fz, zx = xy * yz - xz * yy, zy = xz * yx - xx * yz, zz = xx * yy - xy * yx; // the three axes of the hand
	const t = xx + yy + zz; let q; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(yz - zy) / s, (zx - xz) / s, (xy - yx) / s, s / 4]; }
	else if (xx > yy && xx > zz) { const s = Math.sqrt(1 + xx - yy - zz) * 2; q = [s / 4, (yx + xy) / s, (zx + xz) / s, (yz - zy) / s]; }
	else if (yy > zz) { const s = Math.sqrt(1 + yy - xx - zz) * 2; q = [(yx + xy) / s, s / 4, (zy + yz) / s, (zx - xz) / s]; }
	else { const s = Math.sqrt(1 + zz - xx - yy) * 2; q = [(zx + xz) / s, (zy + yz) / s, s / 4, (xy - yx) / s]; }
	const o = [0, 0, 0, 1]; qmul(o, 0, q, 0, inv, 0); setRot(right ? B.handR : B.handL, o, w);
}
function gesture(m, g, K, e) {
	m.gsw = lerp(m.gsw || 0, g ? 1 : 0, e(16)); if (g) m.gst = g; m.hs = m.gsh = null; const { id, t } = m.gst, w = m.gsw * envelope(id, t), sh = (P[B.armL * 3 + 1] + P[B.armR * 3 + 1]) / 2; if (w < .01 || id === 'dance' || id === 'bow') return;
	const R = (x, y, z) => reach(B.armR, B.foreR, B.handR, x, sh + y, z, -1, -.7, -.15, w), L = (x, y, z) => reach(B.armL, B.foreL, B.handL, x, sh + y, z, 1, -.7, -.15, w);
	if (id === 'fuck') { const up = smooth(.05, .3, t), jab = Math.max(0, Math.sin((t - .35) * 8)) * .05 * up; turnBy(B.spine2, 0, 1, 0, .16 * w); turnBy(B.head, 1, 0, 0, -.1 * w); R(-.3, lerp(-.3, .1, up) + jab, .36 + jab * .6); palm(K, true, .05, 1, .06, .12, 0, -1, w); }
	else if (id === 'money') { // a wad on the left palm, the right hand strokes one note after another off it
		const f = clamp((t - .4) / .24, 0, 1e3) % 1, q = smooth(.1, .75, f), y = lerp(-.12, .1, q); L(.1, -.17, .3); palm(K, false, -.45, .1, .9, 0, 1, 0, w); R(lerp(.03, -.16, q), y, lerp(.31, .47, q)); palm(K, true, .1 - .3 * q, .15 + .5 * q, 1, 0, -1, .3 + .5 * q, w); turnBy(B.neck, 1, 0, 0, -.08 * w);
	}
	else if (id === 'wave') { const k = Math.sin(t * 11); R(-.36 + k * .07, .3, .12); palm(K, true, k * .35, 1, .05, 0, 0, 1, w); }
	else if (id === 'clap') { const o = .035 + .13 * Math.abs(Math.sin(t * 9)); R(-o, -.13, .34); L(o, -.13, .34); palm(K, true, .12, .7, .75, 1, 0, 0, w); palm(K, false, -.12, .7, .75, -1, 0, 0, w); }
	else if (id === 'thumb') { const k = Math.sin(Math.min(1, t / .45) * Math.PI) * .04; R(-.2, -.06 + k, .42); palm(K, true, .25, .05, 1, 1, 0, -.2, w); }
	else if (id === 'cheer') { const k = Math.abs(Math.sin(t * 7)) * .07; R(-.27, .38 + k, .06); L(.27, .38 + k, .06); palm(K, true, -.1, 1, 0, 0, 0, 1, w); palm(K, false, .1, 1, 0, 0, 0, 1, w); }
	if (w > .35) m.hs = id; m.gsh = [P[B.handL * 3], P[B.handL * 3 + 1], P[B.handL * 3 + 2], P[B.handR * 3], P[B.handR * 3 + 1], P[B.handR * 3 + 2]];
}
// where the hands are in the world during a gesture: [left x y z, right x y z]
export function gestHands(h) { const g = h.userData.mo?.gsh; if (!g) return null; const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), o = h.position, at = i => [o.x + g[i] * c + g[i + 2] * s, o.y + g[i + 1], o.z - g[i] * s + g[i + 2] * c]; return [...at(0), ...at(3)]; }
// on a stage or in its crowd (concert.js). d: { b: beats since the start, k: how much 0-1, m: which move (-1 only the body, 6 sings into a microphone in the right hand, 7 cheers, 8 bows), bow }
function dancing(m, d, e) {
	m.dn = lerp(m.dn || 0, d ? d.k : 0, e(6)); if (d) m.db = d; const { b, m: move, bow = 0 } = m.db, w = m.dn, f = b - Math.floor(b), n = Math.floor(b), hop = .5 - .5 * Math.cos(b * Math.PI * 2), sway = Math.sin(b * Math.PI), jump = move === 7 ? Math.abs(Math.sin(b * Math.PI)) * .16 * w : 0;
	const L = [P[B.footL * 3], P[B.footL * 3 + 1], P[B.footL * 3 + 2]], R = [P[B.footR * 3], P[B.footR * 3 + 1], P[B.footR * 3 + 2]], dy = jump - (.03 + .055 * hop) * w, dx = sway * .075 * w; for (let i = 0; i < NB * 3; i += 3) { P[i] += dx; P[i + 1] += dy; }
	turnBy(B.spine1, 0, 0, 1, -sway * .12 * w); turnBy(B.spine2, 0, 1, 0, Math.sin(b * Math.PI + .6) * .2 * w); turnBy(B.neck, 1, 0, 0, (hop - .4) * .22 * w); if (bow) { turnBy(B.spine1, 1, 0, 0, bow * .7); turnBy(B.spine2, 1, 0, 0, bow * .4); }
	const wide = move < 0 || move === 8 ? 0 : .07 * w, up = move < 0 || move > 5 ? .02 : .09; reach(B.thighL, B.calfL, B.footL, L[0] + wide, L[1] + jump + up * w * Math.max(0, sway) ** 2, L[2], .15, .1, 1); reach(B.thighR, B.calfR, B.footR, R[0] - wide, R[1] + jump + up * w * Math.max(0, -sway) ** 2, R[2], -.15, .1, 1);
	if (move < 0) return; const sh = P[B.armL * 3 + 1], q = smooth(0, .4, f), odd = n & 1, a = b * Math.PI, A = m.da ||= [.25, sh - .4, .1, -.25, sh - .4, .1], T = [.22, sh - .28 + .1 * sway, .28, -.22, sh - .28 - .1 * sway, .28], set = (...v) => { for (let i = 0; i < 6; i++) T[i] = v[i]; };
	if (move === 1) { const u = odd ? 1 - q : q; set(.24 + .1 * (1 - u), lerp(sh - .42, sh + .46, 1 - u), .12, -.24 - .1 * u, lerp(sh - .42, sh + .46, u), .12); }
	else if (move === 2) set(.24 + sway * .2, sh + .47, .1, -.24 + sway * .2, sh + .47, .1);
	else if (move === 3) set(.28 + .3 * hop, sh - .04, .22, -.28 - .3 * hop, sh - .04, .22);
	else if (move === 4) set(.1 + .06 * Math.sin(a), sh - .2 + .13 * Math.sin(a * 2), .32 + .08 * Math.cos(a * 2), -.1 + .06 * Math.sin(a), sh - .2 - .13 * Math.sin(a * 2), .32 - .08 * Math.cos(a * 2));
	else if (move === 5) { const o = .04 + .26 * Math.sin(f * Math.PI); set(o, sh - .02, .32, -o, sh - .02, .32); }
	else if (move === 6) { const H = B.head * 3; set(.34 + .1 * sway, sh - .2 + .18 * hop, .3, P[H] - .035, P[H + 1] - .13, P[H + 2] + .17); }
	else if (move === 7) set(.22 + sway * .05, sh + .44, .1, -.24 + sway * .14, sh + .5, .1);
	else if (move === 8) set(.25, sh - .52, .05, -.25, sh - .52, .05);
	const g = e(16); for (let i = 0; i < 6; i++) A[i] = lerp(A[i], T[i], g); const v = clamp(w * 1.6, 0, 1); reach(B.armL, B.foreL, B.handL, A[0], A[1], A[2], 1, -.6, -.2, v); reach(B.armR, B.foreR, B.handR, A[3], A[4], A[5], -1, -.6, -.2, v);
}
// flying suit (astrape.js). f: { pitch: 0 upright .. 1.5 flat out, head first, roll, fast 0-1 }
function flying(m, f, e) {
	m.fl = lerp(m.fl || 0, f ? 1 : 0, e(7)); if (f) { m.fp = lerp(m.fp || 0, f.pitch, e(6)); m.fr = lerp(m.fr || 0, f.roll, e(6)); m.fc = lerp(m.fc || 0, f.fast, e(5)); } const w = m.fl, c = m.fc || 0, sway = Math.sin(clock * 1.9) * (1 - c);
	for (const [t, k, i, x, bend] of [[B.thighL, B.calfL, B.footL, 1, .10], [B.thighR, B.calfR, B.footR, -1, .02]]) { const h = t * 3; reach(t, k, i, P[h] + x * lerp(.03, -.045, c), P[h + 1] - lerp(.78 - bend * 1.2, .868, c), P[h + 2] - lerp(.10 + bend + sway * .02, .03, c), x * .1, 0, 1, w); turnBy(i, 1, 0, 0, lerp(.5, .95, c) * w); }
	const sh = P[B.armL * 3 + 1], z = P[B.armL * 3 + 2]; for (const [a, b, h, x] of [[B.armL, B.foreL, B.handL, 1], [B.armR, B.foreR, B.handR, -1]]) reach(a, b, h, x * lerp(.40, .245, c), sh - lerp(.39 + sway * .02 * x, .53, c), z + lerp(.08, -.28, c), x, -.1, -.7, w);
	turnBy(B.spine1, 1, 0, 0, -.10 * c * w); turnBy(B.neck, 1, 0, 0, -(m.fp || 0) * .5 * w); turnBy(B.head, 1, 0, 0, -(m.fp || 0) * .28 * w); turnBy(0, 1, 0, 0, (m.fp || 0) * w); turnBy(0, 0, 0, 1, (m.fr || 0) * w);
}
// flat on the back on a bench, a dumbbell in each hand (workout.js). g.u: 0 arms stretched, 1 the weights beside the chest
function pressing(m, g, K) {
	m.gy = .98; const u = g.u, w = Math.sin(u * Math.PI) * .012, fl = W.slice(B.footL * 4, B.footL * 4 + 4), fr = W.slice(B.footR * 4, B.footR * 4 + 4); turnBy(0, 1, 0, 0, -Math.PI / 2);
	const dx = -P[0], dy = .6 - P[1], dz = .3 - P[2]; for (let i = 0; i < NB * 3; i += 3) { P[i] += dx; P[i + 1] += dy; P[i + 2] += dz; }
	reach(B.thighL, B.calfL, B.footL, .25, .1, .66, .35, 1, .45); reach(B.thighR, B.calfR, B.footR, -.25, .1, .66, -.35, 1, .45); setRot(B.footL, fl); setRot(B.footR, fr); turnBy(B.neck, 1, 0, 0, .16);
	for (const [a, b, h, x, right] of [[B.armL, B.foreL, B.handL, 1, false], [B.armR, B.foreR, B.handR, -1, true]]) { reach(a, b, h, x * (lerp(.17, .37, u) + w), P[a * 3 + 1] + lerp(.47, .11, u), P[a * 3 + 2] + lerp(.05, .1, u), x, -.7, .35, 1); palm(K, right, 0, 1, -.08, 0, .1, 1, 1); }
	m.gsh = [P[B.handL * 3], P[B.handL * 3 + 1], P[B.handL * 3 + 2], P[B.handR * 3], P[B.handR * 3 + 1], P[B.handR * 3 + 2]];
}
// where the paddle of a kayak is at the moment ph (0-1) of a pair of strokes, w: how hard. Its middle and the way to its left blade,
// seen from the middle of the boat at the waterline. The first half belongs to the left blade, the second to the right one
export function paddleAt(ph, w) {
	const a = ph * Math.PI * 2, s = Math.sin(a), y = -(.1 + .75 * w) * s, z = .52 * w * Math.cos(a), l = Math.hypot(1, y, z); return [s * .12 * w, .47 - Math.abs(s) * .07 * w, .44 + Math.cos(a * 2) * .03 * w, 1 / l, y / l, z / l];
}
// sitting in a kayak, legs under the deck, both hands on the paddle
function paddling(m, g, K) {
	m.gy = .98; const a = g.ph * Math.PI * 2, [x, y, z, dx, dy, dz] = paddleAt(g.ph, g.w), dX = -P[0], dY = .06 - P[1], dZ = -.1 - P[2]; for (let i = 0; i < NB * 3; i += 3) { P[i] += dX; P[i + 1] += dY; P[i + 2] += dZ; }
	turnBy(B.spine, 1, 0, 0, .1 + .07 * g.w); turnBy(B.spine1, 0, 1, 0, -.17 * g.w * Math.cos(a)); turnBy(B.spine2, 0, 1, 0, -.17 * g.w * Math.cos(a)); turnBy(B.spine2, 0, 0, 1, -.08 * g.w * Math.sin(a)); turnBy(B.neck, 0, 1, 0, .26 * g.w * Math.cos(a));
	reach(B.thighL, B.calfL, B.footL, .11, .0, .72, .5, 1, 0); reach(B.thighR, B.calfR, B.footR, -.11, .0, .72, -.5, 1, 0);
	for (const [A, F, H, s, right] of [[B.armL, B.foreL, B.handL, 1, false], [B.armR, B.foreR, B.handR, -1, true]]) { const q = s * .36; reach(A, F, H, x + dx * q, y + dy * q + .015, z + dz * q - .075, s, -.7, -.25, 1); palm(K, right, -s * dy * .2, .12, 1, 0, -1, .1, 1); }
}
// the right arm hurls something, s.cast 0-1; the left arm holds a shield up, s.ward. Both towards s.pitch, however the body lies
function casting(m, s, e) {
	const up = clamp(s.pitch || 0, -1.2, 1.2), C = Math.cos(up), S = Math.sin(up);
	if (s.cast > 0) { const t = s.cast, back = smooth(0, .38, t) * (1 - smooth(.42, .58, t)), out = smooth(.42, .58, t), w = smooth(0, .16, t) * (1 - smooth(.76, 1, t)), y = B.armR * 3, f = lerp(-.24, .54, out), u = lerp(.24, .04, out); turnBy(B.spine2, 0, 1, 0, (-.5 * back + .45 * out) * w); reach(B.armR, B.foreR, B.handR, P[y] - lerp(.20, -.06, out) * w, P[y + 1] + u * C + f * S, P[y + 2] + f * C - u * S, -1, .1, -.5, w); }
	m.wd = lerp(m.wd || 0, s.ward ? 1 : 0, e(12)); if (m.wd > .01) { const y = B.armL * 3; reach(B.armL, B.foreL, B.handL, P[y] - .10, P[y + 1] - .02 + .40 * S, P[y + 2] + .40 * C, 1, -.8, -.1, m.wd); }
}
// resting in the street (street.js). r: { k: 0 back against a wall, 1 sits on an edge h metres up, 2 slides over a bonnet; v: which pose; b: how far behind the edge the hips are }
function resting(m, r, K, e) {
	m.rw = lerp(m.rw || 0, r ? 1 : 0, e(r ? r.k === 2 ? 17 : 7.5 : 11)); if (r) { if (m.rr && m.rr.k === r.k && m.rv !== r.v) m.rf = 1; m.rr = r; m.rv = r.v; } const w = smooth(0, 1, m.rw), q = m.rr; if (w < .005) { m.rw = 0; return; }
	m.rf = Math.max(0, (m.rf || 0) * (1 - e(6))); const V = m.ra ||= [0, 0, 0]; for (let i = 0; i < 3; i++) V[i] = lerp(V[i], i === q.v ? 1 : 0, r && m.rw < .3 ? 1 : e(6)); // from one pose into the next
	const len = b => Math.hypot(K.off[b * 3], K.off[b * 3 + 1], K.off[b * 3 + 2]), T = len(B.calfL), S = len(B.footL), ql = W.slice(64, 68), qr = W.slice(80, 84), sway = Math.sin(clock * .9 + m.r * 9), move = (x, y, z) => { for (let i = 0; i < NB * 3; i += 3) { P[i] += x * w; P[i + 1] += y * w; P[i + 2] += z * w; } };
	const leg = (right, x, y, z, px, pz, pitch) => { const o = right ? B.thighR : B.thighL; reach(o, o + 1, o + 2, x, y, z, px, .15, pz, w); setRot(o + 2, right ? qr : ql, w); turnBy(o + 2, 1, 0, 0, pitch * w); };
	if (q.k === 0) { // the shoulders and the seat touch the wall, the feet stand a step away from it
		const D = .3; move(-P[0] * .6, -.035, -D + .15 - P[2]); turnBy(B.spine1, 1, 0, 0, -.05 * w); turnBy(B.neck, 1, 0, 0, .05 * w + .1 * V[2] * w);
		const up = V[0], cross = V[2]; leg(false, .095 - .03 * cross, K.ankle, -D + .46 + .1 * cross, .12, 1, 0);
		leg(true, lerp(-.1, .1, cross), K.ankle + up * .36, lerp(-D + lerp(.42, .6, cross), -D + .1, up), -.14, 1, 1.3 * up + .25 * cross); // one sole on the wall, or the ankles crossed
		if (up > .01) hands(m, 'folded', w * up, 0); if (V[1] > .01) hands(m, 'pockets', w * V[1], 0); if (cross > .01) hands(m, 'pocket', w * cross, 0);
	} else if (q.k === 1) {
		const hip = q.h + .105, hang = hip - S - K.ankle > .07, bow = V[1]; move(-P[0], hip - P[1], -q.b - P[2] + .0); turnBy(0, 1, 0, 0, -.06 * w * (1 - bow)); turnBy(B.spine, 1, 0, 0, .16 * w * bow); turnBy(B.spine1, 1, 0, 0, (.06 + .34 * bow) * w); turnBy(B.neck, 1, 0, 0, -.3 * bow * w);
		for (const right of [false, true]) { const o = right ? B.thighR : B.thighL, k = right ? -1 : 1, hx = P[o * 3], hy = P[o * 3 + 1], hz = P[o * 3 + 2], sw = hang ? Math.sin(clock * 1.7 + (right ? 1.9 : 0) + m.r * 5) * .05 * (1 - bow * .7) : 0, out = .03 + .05 * bow;
			if (hang) leg(right, hx + k * out, hy - S * .97 - .02, hz + T * .95 + sw, k * .1, 1, .3 + sw * 2); // the feet are off the ground
			else leg(right, hx + k * (out + .02), K.ankle, hz + Math.min(T * .98 + .04 * (right ? 1 : -1) + .1 * V[2], Math.sqrt(Math.max(.01, (T + S) ** 2 * .97 - (hy - K.ankle) ** 2))), k * .12, 1, 0); }
		const seat = q.h + .035; if (V[0] > .01) { const a = w * V[0]; reach(B.armL, B.foreL, B.handL, .27, seat + .05, -q.b + .06, 1, 0, -.6, a); reach(B.armR, B.foreR, B.handR, -.27, seat + .05, -q.b + .06, -1, 0, -.6, a); palm(K, false, .1, -.35, 1, 0, -1, -.3, a * .8); palm(K, true, -.1, -.35, 1, 0, -1, -.3, a * .8); } // hands on the edge beside him
		if (bow > .01) { const a = w * bow, kl = B.calfL * 3, kr = B.calfR * 3; reach(B.armL, B.foreL, B.handL, .05, P[kl + 1] + .07, P[kl + 2] + .08, 1, -.5, -.2, a); reach(B.armR, B.foreR, B.handR, -.04, P[kr + 1] + .09, P[kr + 2] + .1, -1, -.5, -.2, a); } // elbows on the knees
		if (V[2] > .01) { const a = w * V[2]; for (const right of [false, true]) { const o = (right ? B.thighR : B.thighL) * 3; reach(right ? B.armR : B.armL, right ? B.foreR : B.foreL, right ? B.handR : B.handL, P[o] + (right ? .02 : -.02), P[o + 1] + .1, P[o + 2] + T * .62, right ? -1 : 1, -.35, -.5, a); } turnBy(B.spine2, 0, 1, 0, sway * .05 * a); } // hands on the thighs
	} else { // on one hip, feet first, a hand on the metal behind him
		move(-P[0], .5 - P[1], -P[2]); turnBy(0, 1, 0, 0, -.28 * w); turnBy(0, 0, 0, 1, .2 * w); turnBy(B.spine1, 1, 0, 0, .1 * w); turnBy(B.neck, 1, 0, 0, .22 * w);
		leg(false, .1, .5, .8, .1, .5, -.35); leg(true, -.15, .47, .56, -.3, .5, -.2); reach(B.armR, B.foreR, B.handR, -.38, .46, -.2, -1, .1, -.5, w); reach(B.armL, B.foreL, B.handL, .46, P[B.armL * 3 + 1] + .02, P[B.armL * 3 + 2] + .24, 1, -.3, -.6, w); palm(K, true, -.3, -.1, -1, 0, -1, 0, w);
	}
}
// short of sleep: shoulders and head hang, now and then a yawn, and the head sinks and jerks up again. Drunk: the body swings over feet set wide apart
function weary(m, s, K, dt, e, off) {
	const t = m.ti = lerp(m.ti || 0, off ? 0 : s.tired || 0, e(2)), d = m.dr = lerp(m.dr || 0, off ? 0 : s.drunk || 0, e(2)), c = clock + m.r * 50, calm = 1 - m.aim, n = c * .105 % 1, rest = m.rw > .25;
	m.nod = t > .45 && !s.air ? smooth(.5, .92, n) * (1 - smooth(.94, .965, n)) * (t - .45) * 1.8 * calm * (1 - (m.yawn || 0)) : 0;
	if (t > .02) { const k = t * calm; turnBy(B.spine1, 1, 0, 0, .15 * k); turnBy(B.neck, 1, 0, 0, .2 * k + .42 * m.nod * (1 - m.mv * .6)); turnBy(B.clavL, 0, 0, 1, -.09 * k); turnBy(B.clavR, 0, 0, 1, .09 * k); }
	if (d > .02) {
		const k = d * (1 - .5 * m.aim), a = Math.sin(c * 1.35) * .62 + Math.sin(c * .67 + 1.1) * .5, b = Math.sin(c * .93 + .6) * .6 + Math.sin(c * .51) * .4, loll = Math.sin(c * 1.12 + .8);
		if (!rest && !s.air && !s.swim && !s.haul && !(m.fl > .1)) { const L = [P[48], P[49], P[50]], Rr = [P[60], P[61], P[62]], dx = a * .075 * k, dz = b * .05 * k, out = .05 * k; for (let i = 0; i < NB * 3; i += 3) { P[i] += dx; P[i + 1] -= .012 * k; P[i + 2] += dz; } const fl = W.slice(64, 68), fr = W.slice(80, 84); turnBy(0, 0, 0, 1, -a * .05 * k); turnBy(0, 1, 0, 0, b * .05 * k);
			reach(B.thighL, B.calfL, B.footL, L[0] + out, L[1], L[2], .15 + Math.sin(m.legYaw), 0, Math.cos(m.legYaw)); reach(B.thighR, B.calfR, B.footR, Rr[0] - out, Rr[1], Rr[2], -.15 + Math.sin(m.legYaw), 0, Math.cos(m.legYaw)); setRot(B.footL, fl); setRot(B.footR, fr); }
		turnBy(B.spine1, 0, 0, 1, -a * .1 * k); turnBy(B.spine1, 1, 0, 0, (.07 + b * .07) * k); turnBy(B.neck, 0, 0, 1, loll * .2 * k); turnBy(B.neck, 1, 0, 0, (.1 + b * .08) * k); turnBy(B.armL, 0, 0, 1, (.14 + .1 * a) * k * calm); turnBy(B.armR, 0, 0, 1, -(.14 - .1 * a) * k * calm);
	}
	// ---- a yawn, the hand before the mouth
	if (t > .25 && calm > .9 && !s.air && !s.phone && !s.gest) { m.yn = (m.yn ?? 2.5) - dt; if (m.yn < -3) m.yn = 9 + Math.random() * 15 / t; } else if (!(m.yn < 0)) m.yn ??= 4; else m.yn = 6;
	const y = m.yn < 0 ? -m.yn : 0; m.yawn = y ? smooth(0, .7, y) * (1 - smooth(2.1, 2.9, y)) : 0;
	if (m.yawn > .01) { const k = m.yawn, H = B.head * 3; turnBy(B.spine2, 1, 0, 0, -.07 * k); turnBy(B.neck, 1, 0, 0, -.26 * k); if (!s.gun && !s.hands && !s.melee) { const v = smooth(.1, .8, k); reach(B.armR, B.foreR, B.handR, P[H] - .1, P[H + 1] - .03, P[H + 2] + .135, -.8, -1, .1, v); palm(K, true, .85, .5, .12, 0, 0, -1, v); } }
}
// giving up: down on both knees, hands behind the head
function kneel(m, s, K, e) {
	m.kn = lerp(m.kn || 0, s.yield ? 1 : 0, e(4)); m.bw = lerp(m.bw || 0, s.bind ? 1 : 0, e(7)); const b = m.bw * smooth(0, .5, m.kn); const w = smooth(0, 1, m.kn), a = smooth(.3, 1, m.kn), H = B.head * 3;
	const legs = [[B.thighL, B.calfL, B.footL, .12], [B.thighR, B.calfR, B.footR, -.12]].map(([t, c, f, x]) => [t, c, f, x, P[f * 3], P[f * 3 + 1], P[f * 3 + 2], Math.hypot(K.off[c * 3], K.off[c * 3 + 1], K.off[c * 3 + 2]), Math.hypot(K.off[f * 3], K.off[f * 3 + 1], K.off[f * 3 + 2])]);
	const down = (P[B.thighL * 3 + 1] - legs[0][7] - .06) * w; for (let i = 1; i < NB * 3; i += 3) P[i] -= down;
	for (const [t, c, f, x, fx, fy, fz, , shin] of legs) reach(t, c, f, lerp(fx, x, w), lerp(fy, .1, w), lerp(fz, P[2] - shin * .97, w), 0, -.3, 1);
	reach(B.armL, B.foreL, B.handL, P[H] + .09, P[H + 1] + .03, P[H + 2] - .1, 1, .25, .1, a); reach(B.armR, B.foreR, B.handR, P[H] - .09, P[H + 1] + .03, P[H + 2] - .1, -1, .25, .1, a);
	if (b > .01) { turnBy(B.neck, 1, 0, 0, .34 * b); const y = P[1] + .1, z = P[2] - .19; reach(B.armL, B.foreL, B.handL, .035, y, z, 1, -.1, -.9, b); reach(B.armR, B.foreR, B.handR, -.035, y + .02, z, -1, -.1, -.9, b); } // hands tied behind the back (sneak.js)
}
// behind the wheel: hips at the seat, hands on the wheel at (x y z) in the body's space
export function seat(h, s, K) {
	const m = state(h), dt = Math.min(.1, clock - m.t); m.t = clock; m.first = true; if (m.rag) { RD.drop(m.rag); m.rag = null; } m.up = m.fade = 0; m.act = null; stats.posed++;
	sample(s.stand ? 'm_idle0' : 'drive', clock + m.r * 9, base); fk(base, K); const dx = P[0], dy = P[1] - .02, dz = P[2]; for (let i = 0; i < NB; i++) { P[i * 3] -= dx; P[i * 3 + 1] -= dy; P[i * 3 + 2] -= dz; }
	m.st = lerp(m.st || 0, s.steer || 0, 1 - Math.exp(-dt * 10)); if (s.bike && !s.stand) turnBy(B.spine1, 1, 0, 0, .12); if (s.up) { turnBy(B.spine1, 1, 0, 0, s.up * .4); turnBy(B.neck, 1, 0, 0, s.up * .25); } /* a wheelie: leaning over the bar */ turnBy(B.spine1, 0, 0, 1, m.st * .08); turnBy(B.neck, 0, 1, 0, -m.st * .35);
	if (s.feet) { const [l, r] = s.feet; reach(B.thighL, B.calfL, B.footL, l[0], l[1], l[2], .12, .1, 1); reach(B.thighR, B.calfR, B.footR, r[0], r[1], r[2], -.12, .1, 1); }
	else if (s.bike) { const [x, y, z] = s.foot || [.17, -.44, .08]; reach(B.thighL, B.calfL, B.footL, x, y, z, .35, .4, 1); reach(B.thighR, B.calfR, B.footR, -x, y, z, -.35, .4, 1); } else { reach(B.thighL, B.calfL, B.footL, .13, -.2, .66, .1, 1, .2); reach(B.thighR, B.calfR, B.footR, -.09, -.2, .68, -.1, 1, .2); }
	// the thighs hang from the first spine bone, so everything above leans from the second
	if (s.grips) { // lean until the arms reach with bent elbows, then wrists just behind and above the bar
		const [l, r] = s.grips, far = Math.hypot((l[1] + r[1]) / 2 - P[B.armL * 3 + 1], (l[2] + r[2]) / 2 - P[B.armL * 3 + 2]); turnBy(B.spine1, 1, 0, 0, clamp((far - .46) * 1.6, 0, .55)); turnBy(B.neck, 1, 0, 0, -clamp((far - .46) * 1.1, 0, .4));
		reach(B.armL, B.foreL, B.handL, l[0], l[1] + .045, l[2] - .075, 1, -.6, -.3); reach(B.armR, B.foreR, B.handR, r[0], r[1] + .045, r[2] - .075, -1, -.6, -.3);
	}
	if (s.lap) { reach(B.armL, B.foreL, B.handL, .12, .13, .34, 1, -.5, -.5); reach(B.armR, B.foreR, B.handR, -.12, .13, .34, -1, -.5, -.5); } // a passenger: hands on the thighs
	const w = s.wheel; if (w) { const a = clamp(m.st * 2.2, -1.1, 1.1), r = s.bike ? .28 : .165, c = Math.cos(a) * r, n = Math.sin(a) * r; reach(B.armL, B.foreL, B.handL, w.x + c, w.y + n + .02, w.z - .06, .7, -1, -.1); reach(B.armR, B.foreR, B.handR, w.x - c, w.y - n + .02, w.z - .06, -.7, -1, -.1); }
	m.q.set(W); m.p[0] = P[0]; m.p[1] = P[1]; m.p[2] = P[2]; m.gun = 0; m.leftGrip = 0; return true;
}
// where the eyes are, in the body's space (height above the feet)
export const eyes = h => { const m = h.userData.mo; return m?.eye; };
// what is on screen now fades out of whatever was there before a sudden change (getting up, standing in after a fall)
function finish(h, m, K, dt) {
	if (m.fade > 0) { m.fade -= dt / m.fadeD; const w = smooth(0, 1, m.fade); if (w > 0) { for (let i = 0; i < NB; i++) { for (let k = 0; k < 4; k++) QA[k] = m.fromQ[i * 4 + k]; const k = i * 4, d = W[k] * QA[0] + W[k + 1] * QA[1] + W[k + 2] * QA[2] + W[k + 3] * QA[3] < 0 ? -w : w; let l = 0; for (let j = 0; j < 4; j++) { W[k + j] = W[k + j] * (1 - w) + QA[j] * d; l += W[k + j] ** 2; } l = 1 / Math.sqrt(l); for (let j = 0; j < 4; j++) W[k + j] *= l; } for (let k = 0; k < 3; k++) P[k] = lerp(P[k], m.fromP[k], w); } }
	m.q.set(W); m.p[0] = P[0]; m.p[1] = P[1]; m.p[2] = P[2]; m.eye = P[B.head * 3 + 1] + .06;
	if (m.die && m.die !== 'done' && dt > 1e-4) { // how fast every joint moves, for the moment the body goes limp
		const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), old = m.jw ||= new Float32Array(NB * 3), v = m.jv ||= new Float32Array(NB * 3), go = m.jt !== undefined && clock - m.jt < .1;
		for (let i = 0; i < NB * 3; i += 3) { const x = h.position.x + P[i] * c + P[i + 2] * s, y = h.position.y + P[i + 1], z = h.position.z - P[i] * s + P[i + 2] * c; if (go) { v[i] = clamp((x - old[i]) / dt, -4, 4); v[i + 1] = clamp((y - old[i + 1]) / dt, -4, 4); v[i + 2] = clamp((z - old[i + 2]) / dt, -4, 4); } else v[i] = v[i + 1] = v[i + 2] = 0; old[i] = x; old[i + 1] = y; old[i + 2] = z; }
		m.jt = clock;
	}
}
function strike(m, s) {
	const left = (s.punchL || 0) > (m.lastPunchL || 0) + .3;
	if (s.melee) m.act = s.blade ? (m.combo++ % 2 ? { clip: 'slashB', from: 0, to: .53, speed: 1.25, mask: STRIKE, out: .15 } : { clip: 'slashA', from: 0, to: .43, speed: 1.1, mask: STRIKE, out: .15 }) : { clip: 'swing', from: .2, to: 1.1, speed: 1.6, mask: STRIKE };
	else { const n = left ? 0 : m.combo++ % 3, c = left ? 'jab' : s.guard ? 'cross' : ['cross', 'jab', 'hook'][n]; m.act = { clip: c, from: .08, to: c === 'jab' ? .7 : c === 'hook' ? .46 : .8, speed: c === 'hook' ? 1.15 : 1.5, full: 1, out: .2 }; }
	m.actT = 0;
}
// shoulders, arms and hands round the weapon. The barrel always points exactly where the shot goes.
function hold(m, s, K, e) {
	const H = HOLD[s.gun] || HOLD.rifle, two = !!H.fore, a = m.aim, pitch = clamp(s.pitch || 0, -1.2, 1.2) * a;
	const rel = s.reload > 0 ? 1 : 0; m.rel = lerp(m.rel || 0, rel, e(rel ? 9 : 6));
	const ready = two ? Math.max(a, .001) : a; if (!two && a < .01 && m.rel < .01) return;
	m.gun = 1;
	const run = smooth(3.4, 5.5, Math.hypot(m.vx, m.vz)) * (1 - a);
	// bladed stance and the spine sharing the look up and down
	turnBy(B.spine1, 1, 0, 0, -pitch * .25); turnBy(B.spine2, 1, 0, 0, -pitch * .25); if (two) turnBy(B.spine2, 0, 1, 0, -.42 * ready); turnBy(B.neck, 1, 0, 0, -pitch * .15 + (two ? .1 * a : 0)); if (two) { turnBy(B.neck, 0, 1, 0, .3 * ready); turnBy(B.head, 0, 0, 1, -.1 * a); }
	const kick = clamp(m.kick.x, -.03, .09), rise = clamp(m.rise.x, -.05, .45), br = Math.sin(clock * 1.7 + m.r * 9) * .004;
	const cx = 0, cyy = (P[B.armL * 3 + 1] + P[B.armR * 3 + 1]) / 2, cz = (P[B.armL * 3 + 2] + P[B.armR * 3 + 2]) / 2;
	// barrel direction: aimed / carried low across the body / running, muzzle up / tipped while the magazine is changed
	const R = s.rl, tip = R ? R.busy : m.rel; // s.rl: the gun's own timeline (gunplay.js)
	let gp = lerp(two ? lerp(-.5, .55, run) : -.9, pitch, a) + rise * (two ? .55 : 1) - m.rel * (two ? -.25 : -.35) * (R ? .5 : 1) , gy = lerp(two ? lerp(.95, .8, run) : 0, 0, a) + (R ? tip * .18 + R.yaw : m.rel * .3);
	if (R) gp += R.pitch * .8;
	axis(QA, 0, 1, 0, gy); axis(QB, 1, 0, 0, -gp); qmul(GF, 0, QA, 0, QB, 0);
	if (R && Math.abs(R.roll) > .002) { axis(QA, 0, 0, 1, R.roll * .8); qmul(QB, 0, GF, 0, QA, 0); for (let i = 0; i < 4; i++) GF[i] = QB[i]; }
	// the grip hand, on an arc round the shoulder
	const up = Math.sin(pitch), fw = Math.cos(pitch), hz = H.z - kick * (two ? .8 : 1.1) - m.rel * .1;
	let gx = lerp(two ? -.16 : -.2, H.x, a) - .13 * (m.cl || 0), gY = cyy + lerp(two ? lerp(-.34, -.22, run) : -.45, H.y * fw + (hz) * up, a) + br - m.rel * .03, gz = cz + lerp(two ? .2 : .1, hz * fw - H.y * up, a);
	const w = two ? 1 : Math.max(a, m.rel);
	const gripTo = (hx, hy, hzz) => reach(B.armR, B.foreR, B.handR, hx, hy, hzz, -.55, -1, -.25, w);
	// hand frame from the gun frame: barrel = along the hand
	axis(QA, 1, 0, 0, -Math.PI / 2); qmul(HF, 0, GF, 0, QA, 0);
	rot(v3, 0, HF, 0, 0, -.115, .02); // grip lies this far down the hand
	const ox = v3[0], oy = v3[1], oz = v3[2]; gripTo(gx - ox, gY - oy, gz - oz);
	if (K.handC) { qmul(QA, 0, HF, 0, K.handInv, 0); setRot(B.handR, QA.slice(), w); }
	// real place of the grip after the arm did its best
	const RX_ = P[B.handR * 3] + ox, RY = P[B.handR * 3 + 1] + oy, RZ = P[B.handR * 3 + 2] + oz;
	// other hand: under the fore-end, or wrapped round the fingers on a pistol; goes to the belt and back for a fresh magazine
	const L = two ? LH.fore : LH.cup, px = two ? 0 : .012, pY = two ? s.fore ? s.fore[1] + .025 : H.fore[1] : -.05, pz = two ? s.fore ? s.fore[2] - .04 : H.fore[2] : .0; // s.fore: where this very gun wants it (gunplay.js)
	rot(v3b, 0, GF, 0, px - L.f[0] * .085 - L.p[0] * .035, pY - L.f[1] * .085 - L.p[1] * .035, pz - L.f[2] * .085 - L.p[2] * .035);
	let lx = RX_ + v3b[0], ly = RY + v3b[1], lz = RZ + v3b[2];
	if (R && (R.busy > .01 || R.pump > .01)) { // on the pump, at the magazine, or down at the belt
		const k = Math.max(m.rel, Math.min(1, R.busy * 1.5)); rot(v3b, 0, GF, 0, R.hx, R.hy - .03, R.hz - (two ? .03 : 0)); const f = R.belt;
		let tx = RX_ + v3b[0], ty = RY + v3b[1], tz = RZ + v3b[2]; if (f > 0) { rot(v3b, 0, GF, 0, 0, -.16, .05); const bx = P[0] + .17, by = P[1] + .02, bz = P[2] + .1; tx = lerp(f < 1 ? tx : bx, bx, f); ty = lerp(ty, by, f); tz = lerp(tz, bz, f); }
		if (!R.reload) { rot(v3b, 0, GF, 0, 0, 0, -R.pump * .09); lx += v3b[0]; ly += v3b[1]; lz += v3b[2]; } else { lx = lerp(lx, tx, k); ly = lerp(ly, ty, k); lz = lerp(lz, tz, k); }
	} else if (m.rel > .01 && !R) { const t = clock * 1.0 % 1.3 / 1.3, k = smooth(.12, .4, t) * (1 - smooth(.55, .85, t)) * m.rel; const hx = P[0] + .17, hy = P[1] + .02, hz2 = P[2] + .1; rot(v3b, 0, GF, 0, .0, -.16, .05); lx = lerp(lx, RX_ + v3b[0], m.rel); ly = lerp(ly, RY + v3b[1], m.rel); lz = lerp(lz, RZ + v3b[2], m.rel); lx = lerp(lx, hx, k); ly = lerp(ly, hy, k); lz = lerp(lz, hz2, k); }
	reach(B.armL, B.foreL, B.handL, lx, ly, lz, .8, -1, .1, two ? 1 : Math.max(a, m.rel));
	if (K.offInv) { const k = (two ? 1 : a) * (1 - m.rel * .8); qmul(QA, 0, GF, 0, L.q, 0); qmul(QC, 0, QA, 0, K.offInv, 0); setRot(B.handL, QC.slice(), k); }
	m.leftGrip = two ? 1 : a;
}
// feet on kerbs and steps, for bodies near the camera; hips sink so the lower foot reaches
// A foot that carries weight stays exactly where it was put down: the recorded steps never fit the real speed, a start, a stop or a
// bend perfectly, and that small mismatch is what makes feet look like they skate. m.ft: per foot the distance (world, metres) it is held
// away from the recorded place. Standing still with a foot in the wrong place, the person takes a small step to put it right.
function holdFeet(h, m, K, c, sn, yaw) {
	const F = m.ft ||= [0, 1].map(() => ({ x: 0, z: 0, ox: 0, oz: 0, up: 0, on: false, lx: 0, lz: 0, st: 0, sx: 0, sz: 0, n: 0 })), dt = Math.max(1e-3, clock - (m.fT ?? clock - .016)); m.fT = clock;
	const lowest = Math.min(P[49], P[61]), speed = Math.hypot(m.vx, m.vz), still = m.mv < .35 && !m.turnT; let any = false;
	for (let i = 0; i < 2; i++) {
		const f = F[i], o = F[1 - i], b = i ? 60 : 48, wx = h.position.x + P[b] * c + P[b + 2] * sn, wz = h.position.z - P[b] * sn + P[b + 2] * c;
		const v = Math.hypot(wx - f.x, wz - f.z) / dt; f.x = wx; f.z = wz; if (!f.n++ || dt > .2) { f.on = false; f.ox = f.oz = f.st = 0; continue; }
		const down = !(m.rs?.lift[i] > 0) && P[b + 1] < Math.max(lowest, K.ankle) + .045 && v < .55 + speed * .5;
		if (f.st > 0) { // the correcting step
			f.st = Math.max(0, f.st - dt / .3); const k = smooth(0, 1, f.st); f.ox = f.sx * k; f.oz = f.sz * k; f.up = Math.sin(f.st * Math.PI) * .055; f.on = false;
		} else if (down && !m.turnT) {
			if (!f.on) { f.on = true; f.lx = wx + f.ox; f.lz = wz + f.oz; if (ctx.step && speed > .3) ctx.step(h, f.lx, f.lz, yaw, i ? -1 : 1, speed); } // a foot comes down: splash, footprint (treads.js)
			f.ox = f.lx - wx; f.oz = f.lz - wz; const l = Math.hypot(f.ox, f.oz), max = still ? .3 : .2;
			if (l > max) { const k = max / l; f.ox *= k; f.oz *= k; f.lx = wx + f.ox; f.lz = wz + f.oz; }
			f.up *= Math.exp(-20 * dt); if (still && speed < .15 && l > .045 && !(o.st > 0)) { f.st = 1; f.sx = f.ox; f.sz = f.oz; }
		} else { f.on = false; const k = Math.exp(-(m.turnT ? 8 : 13) * dt); f.ox *= k; f.oz *= k; f.up *= k; }
		if (Math.abs(f.ox) + Math.abs(f.oz) + f.up > .002) any = true;
	}
	return any;
}
function plant(h, m, s, K, drop, yaw, e) {
	let dl = 0, dr = 0; const c = Math.cos(yaw), sn = Math.sin(yaw), y0 = h.position.y;
	if (s.near && ctx && !s.air) {
		const gr = i => { const x = P[i * 3], z = P[i * 3 + 2]; return clamp(ctx.ground(h.position.x + x * c + z * sn, h.position.z - x * sn + z * c, y0 + .3) - y0, -.32, .32); };
		dl = gr(B.footL); dr = gr(B.footR);
	}
	m.gl = lerp(m.gl || 0, dl, e(16)); m.gr = lerp(m.gr || 0, dr, e(16)); m.gd = lerp(m.gd || 0, Math.min(0, dl, dr), e(10));
	const low = m.gd - drop, held = s.near && !s.air && !s.yield && !(m.up > 0) && !(m.die?.t > m.die?.on) ? holdFeet(h, m, K, c, sn, yaw) : (m.ft = null);
	if (!held && Math.abs(low) + Math.abs(m.gl) + Math.abs(m.gr) < .004) return;
	let lx = P[48], ly = P[49], lz = P[50], rx = P[60], ry = P[61], rz = P[62];
	if (held) { const [a, b] = m.ft; lx += a.ox * c - a.oz * sn; lz += a.ox * sn + a.oz * c; ly += a.up; rx += b.ox * c - b.oz * sn; rz += b.ox * sn + b.oz * c; ry += b.up; }
	for (let i = 0; i < NB; i++) P[i * 3 + 1] += low;
	QC.set(W.subarray(64, 68)); const fl = QC.slice(), fr = W.slice(80, 84);
	reach(B.thighL, B.calfL, B.footL, lx, ly + m.gl, lz, .1 + Math.sin(m.legYaw), 0, Math.cos(m.legYaw)); reach(B.thighR, B.calfR, B.footR, rx, ry + m.gr, rz, -.1 + Math.sin(m.legYaw), 0, Math.cos(m.legYaw)); setRot(B.footL, fl); setRot(B.footR, fr);
}

// nobody walks quite like anybody else: posture, shoulders, how far the toes point out, how wide the arms hang. And everybody breathes,
// harder after running
function manner(m, s, dt, speed) {
	const own = s.look === undefined ? 1 : .35, a = m.r, b = (m.r * 7.3) % 1, c = (m.r * 13.7) % 1, w = own * (1 - m.aim) * (1 - m.crouch);
	const stoop = (a * a * .16 - .03) * w, toes = (b - .3) * .13 * w, wide = (c - .35) * .16 * w;
	turnBy(B.spine1, 1, 0, 0, stoop); turnBy(B.neck, 1, 0, 0, -stoop * .7); turnBy(B.thighL, 0, 1, 0, toes); turnBy(B.thighR, 0, 1, 0, -toes);
	turnBy(B.armL, 0, 0, 1, wide); turnBy(B.armR, 0, 0, 1, -wide);
	const sway = (b - .5) * .07 * w * m.mv; if (Math.abs(sway) > .003) { const k = Math.sin(m.ph * Math.PI * 2) * sway; turnBy(B.spine1, 0, 0, 1, k); turnBy(B.neck, 0, 0, 1, -k); }
	m.puff = clamp((m.puff || 0) + dt * (speed > 4.4 ? .16 : -.11), 0, 1); m.br = (m.br || 0) + dt * (.24 + .5 * m.puff);
	const lung = Math.sin((m.br + m.r) * Math.PI * 2), tired = m.puff * (1 - m.mv), k = (.008 + .034 * m.puff) * lung;
	turnBy(B.spine1, 1, 0, 0, tired * .16 - k); turnBy(B.neck, 1, 0, 0, k - tired * .05); turnBy(B.clavL, 0, 0, 1, k * 1.3 + m.puff * .02); turnBy(B.clavR, 0, 0, 1, -k * 1.3 - m.puff * .02);
}
// Standing about: nobody stands to attention. The weight hangs on one leg with the hip out over it, the other knee is loose, and the hands
// go somewhere: pockets, folded arms, behind the back, a hip. Every few seconds the weight moves to the other leg
const HANDS = { m: ['pockets', 'loose', 'pocket', 'folded', 'pockets', 'back', 'pocket', 'loose', 'hip'], f: ['folded', 'loose', 'front', 'hip', 'loose', 'back', 'folded', 'front'] };
function atEase(m, s, K, dt, e, off) {
	const R = m.rs ||= { w: 0, a: 0, side: m.r < .5 ? 1 : -1, sh: 0, foot: [[0, 0], [0, 0]], from: [[0, 0], [0, 0]], to: [[0, 0], [0, 0]], lift: [0, 0], next: 0, arm: 'loose', want: 'loose', armNext: 0, n: Math.floor(m.r * 89), on: 0, open: .5 };
	const busy = off || s.air || s.swim || s.yield || s.haul || s.duck > 0 || m.up > 0 || m.bump || m.crouch > .3 || s.guard > .05 || s.cower || s.drunk, idle = m.mv < .25 && !busy;
	R.on = idle ? R.on + dt : 0; R.w += ((idle && R.on > .15 ? 1 - m.aim * .6 : 0) - R.w) * e(idle ? 3.2 : 9); if (R.w < .01 && !idle) { R.w = R.a = 0; R.lift[0] = R.lift[1] = 0; R.next = 0; return; }
	if (idle && clock > R.next) { // onto the other leg; the free foot goes where it is comfortable, the loaded one a little later under the body
		const fresh = !R.next; R.n++; if (!fresh) R.side = -R.side; R.next = clock + 5 + Math.random() * 10; R.open = Math.random(); const free = R.side > 0 ? 1 : 0;
		for (let i = 0; i < 2; i++) { const out = i ? -1 : 1; R.from[i] = R.foot[i].slice(); R.to[i] = i === free ? [out * (.02 + .07 * Math.random()), .03 + .13 * R.open] : [-out * .015, -.02 - .03 * Math.random()]; R.lift[i] = i === free ? 1 : 1.7; }
	}
	for (let i = 0; i < 2; i++) if (R.lift[i] > 0) { R.lift[i] = Math.max(0, R.lift[i] - dt / .48); const k = 1 - smooth(0, 1, Math.min(1, R.lift[i])); for (let j = 0; j < 2; j++) R.foot[i][j] = lerp(R.from[i][j], R.to[i][j], k); }
	R.sh += (R.side - R.sh) * e(2.6); const w = smooth(0, 1, R.w), side = R.sh, own = .75 + .5 * ((m.r * 5.1) % 1);
	// hip out over the loaded leg, that side higher; the back bends the other way and the shoulders sink
	const fl = [P[48], P[49], P[50], P[60], P[61], P[62]], ql = W.slice(64, 68), qr = W.slice(80, 84), roll = side * .085 * own * w, mid = (fl[0] + fl[3]) / 2, half = Math.abs(fl[0] - fl[3]) / 2;
	turnBy(0, 0, 0, 1, roll); turnBy(0, 0, 1, 0, -side * .1 * w); turnBy(B.spine1, 0, 0, 1, -roll * 1.75); turnBy(B.spine1, 0, 1, 0, side * .07 * w); turnBy(B.spine1, 1, 0, 0, .05 * w); turnBy(B.neck, 0, 0, 1, roll * .55); turnBy(B.neck, 1, 0, 0, -.03 * w);
	const dx = (mid + side * half * .62 - P[0]) * w * (1 - m.aim), dy = -.022 * w; for (let i = 0; i < NB; i++) { P[i * 3] += dx; P[i * 3 + 1] += dy; }
	for (let i = 0; i < 2; i++) { // legs back to their feet; the free knee falls forward and outward
		const o = i * 3, out = i ? -1 : 1, free = clamp(.5 - out * side * .5, 0, 1), l = R.lift[i] > 0 && R.lift[i] < 1 ? Math.sin(R.lift[i] * Math.PI) * .05 : 0, a = i ? B.thighR : B.thighL, y = out * (.1 + .3 * free) * w, lg = m.legYaw;
		const fx = R.foot[i][0], fz = R.foot[i][1]; reach(a, a + 1, a + 2, fl[o] + (fx * Math.cos(lg) + fz * Math.sin(lg)) * w, fl[o + 1] + l * w, fl[o + 2] + (fz * Math.cos(lg) - fx * Math.sin(lg)) * w, Math.sin(lg + y), 0, Math.cos(lg + y)); setRot(a + 2, i ? qr : ql); turnBy(a + 2, 0, 1, 0, y);
	}
	// ---- the hands
	const free = idle && !s.gun && !s.phone && !s.brolly && !s.handsUp && !s.hands && !s.grab && !m.act && !(s.talk > 0) && !(m.gw > 0) && !s.melee && !s.busy;
	if (clock > R.armNext) { const L = HANDS[K.sex] || HANDS.m; R.armNext = clock + 11 + Math.random() * 22; R.want = L[(R.n * 5 + Math.floor(m.r * 40)) % L.length]; }
	const show = free && R.arm === R.want && R.on > (s.look === undefined ? .8 : 2.5); R.a += ((show ? 1 : 0) - R.a) * e(show ? 3 : free ? 4 : 11); if (R.a < .03 && R.arm !== R.want) R.arm = R.want;
	const v = smooth(0, 1, R.a) * w; if (v > .01) hands(m, R.arm, v, side);
	else if (free) { turnBy(B.foreL, 1, 0, 0, -.12 * w); turnBy(B.foreR, 1, 0, 0, -.16 * w); }
}
function hands(m, how, w, side) {
	const L = B.thighL * 3, Rr = B.thighR * 3, cx = P[0], c = B.spine2 * 3, one = m.r * 31 % 2 < 1;
	const pocket = l => { const o = l ? L : Rr, k = l ? 1 : -1; reach(l ? B.armL : B.armR, l ? B.foreL : B.foreR, l ? B.handL : B.handR, P[o] + k * .085, P[o + 1] + .015, P[o + 2] + .055, k, -.1, -.75, w); };
	const loose = l => turnBy(l ? B.foreL : B.foreR, 1, 0, 0, -.2 * w);
	if (how === 'pockets') { pocket(true); pocket(false); }
	else if (how === 'pocket') { pocket(one); loose(!one); }
	else if (how === 'hip') { const k = one ? 1 : -1, o = one ? L : Rr; reach(one ? B.armL : B.armR, one ? B.foreL : B.foreR, one ? B.handL : B.handR, P[o] + k * .1, P[o + 1] + .13, P[o + 2] + .02, k, 0, -.35, w); loose(!one); }
	else if (how === 'back') { reach(B.armL, B.foreL, B.handL, cx + .035, P[1] - .02, P[2] - .17, 1, 0, -.7, w); reach(B.armR, B.foreR, B.handR, cx - .035, P[1] + .02, P[2] - .19, -1, 0, -.7, w); }
	else if (how === 'front') { reach(B.armL, B.foreL, B.handL, cx + .035, P[1] - .06, P[2] + .19, 1, -.2, -.3, w); reach(B.armR, B.foreR, B.handR, cx - .03, P[1] - .03, P[2] + .21, -1, -.2, -.3, w); }
	else if (how === 'folded') { const y = P[c + 1], x = P[c], z = P[c + 2]; reach(B.armL, B.foreL, B.handL, x - .075, y - .13, z + .15, .8, -1, 0, w); reach(B.armR, B.foreR, B.handR, x + .085, y - .07, z + .195, -.8, -1, 0, w); }
	else { loose(true); loose(false); }
}
// in the water: treading on the spot, or stretched out in a crawl whose strokes go with the speed
function swimming(m, s, dt, speed, e) {
	m.sw = lerp(m.sw || 0, s.swim ? 1 : 0, e(6)); if (m.sw < .01) { m.sw = 0; return; }
	m.swv = lerp(m.swv || 0, s.swim ? smooth(.25, 1, speed) : 0, e(3.2)); m.swp = (m.swp || 0) + dt * (.55 + .32 * speed);
	sample('tread', clock + m.r * 9, tmp); if (m.swv > .01) { sample('swim', m.swp * clips.swim.d, tmp2); mix(tmp, tmp2, m.swv); }
	mix(base, tmp, smooth(0, 1, m.sw));
}

// ================================================================ dying on the feet
// Only a shot to the head, a blast, a car or being off balance already drops somebody on the spot. Everybody else needs a moment:
// a few failing steps with the hands on the wound, sinking to the knees, or a recorded collapse; then the weight takes over (startFall)
function howToDie(m, s, owner) {
	const hit = m.hit && clock - m.hit.t < .35 ? m.hit : null, r = Math.random(), head = owner?.wound?.fatal && m.wo === owner.wound && owner.wound.zone === 'head'; m.lastDie = null;
	if (!data || m.first || s.fall > 0 || s.down || s.air || s.swim || s.fp || s.quick || m.up > 0 || m.crouch > .4 || m.kn > .3 || m.sw > .1 || head || hit && (hit.power > 4.2 || hit.h > 1.42) || r < .02) return 'done';
	const h = hit ? clamp(hit.h, .95, 1.28) : 1.2, x = hit ? clamp(hit.side, -.16, .16) : 0, on = 1 + Math.random() * 2; // seconds on the feet
	const d = { t: 0, on, len: on, h, x, sag: 0, arms: 1, one: Math.random() < .35, vx: m.vx * .75 + (hit ? hit.x * .42 : 0), vz: m.vz * .75 + (hit ? hit.z * .42 : 0), px: hit ? hit.x / hit.power : 0, pz: hit ? hit.z / hit.power : 0, tx: 0, tz: 0, next: .4, spin: 0 };
	if (r < .27) { d.clip = 'death'; d.from = .34; d.len = on + .46 + Math.random() * .12; }
	else if (r < .8) { d.knees = on; d.len = on + .8 + Math.random() * 1.5; }
	m.lastDie = d; return d;
}
// the last steps really move the body, so the feet walk instead of sliding: from one lurch to the next, further and further off balance
function staggerOn(h, m, d, owner, dt) {
	const p = owner?.pos, up = d.t < d.on;
	if (up && (d.next -= dt) <= 0) {
		d.next = .35 + Math.random() * .5; const a = Math.random() * 6.28, v = .5 + Math.random() * 1.3, k = d.t < 1 ? .7 : .25; // first mostly the way the bullet pushed
		d.tx = Math.sin(a) * v + d.px * k; d.tz = Math.cos(a) * v + d.pz * k; d.spin = (Math.random() - .5) * 2.4;
	}
	const k = 1 - Math.exp(-dt * (up ? 3.6 : 9)); d.vx += ((up ? d.tx : 0) - d.vx) * k; d.vz += ((up ? d.tz : 0) - d.vz) * k; if (!up) d.spin *= 1 - k;
	d.sag = (.07 + .06 * Math.sin(d.t * 4.3 + m.r * 9)) * smooth(0, .5, d.t) + .2 * smooth(d.on * .4, d.on, d.t) ** 2;
	if (!p) return;
	p.x += d.vx * dt; p.z += d.vz * dt; owner.collide?.(.34); h.position.x = p.x; h.position.z = p.z; if (owner.yaw !== undefined) { owner.yaw += d.spin * dt; h.rotation.y = owner.yaw; }
}
// curled round the wound, a hand (or both) pressed on it, the head sinking
function wound(m, d, K) {
	const w = smooth(.06, .34, d.t) * (d.clip ? 1 - smooth(.3, .6, d.t - d.on) : 1) * d.arms, sink = smooth(.2, 1.6, d.t), low = d.h < 1.12 ? 1 : .6;
	if (d.t < d.on + .2) { const g = smooth(0, .4, d.t) * (1 - smooth(d.on - .15, d.on + .2, d.t)); turnBy(0, 0, 0, 1, Math.sin(d.t * 3.7 + m.r * 9) * .2 * g); turnBy(0, 1, 0, 0, (.06 + Math.sin(d.t * 2.6 + m.r * 5) * .12) * g); turnBy(B.spine2, 0, 1, 0, Math.sin(d.t * 3.1 + m.r * 7) * .24 * g); } // cannot find the balance any more
	if (d.knees && d.t > d.on) { const g = smooth(d.on, d.on + .5, d.t); turnBy(B.spine1, 1, 0, 0, Math.sin(d.t * 2.9 + m.r * 6) * .24 * g); turnBy(B.spine1, 0, 0, 1, Math.sin(d.t * 2.1 + m.r * 4) * .2 * g); }
	if (!d.clip || d.t < d.on) { turnBy(B.spine1, 1, 0, 0, (.24 + .34 * sink) * low * w); turnBy(B.spine2, 0, 0, 1, -d.x * 1.6 * w); turnBy(B.neck, 1, 0, 0, .15 * w + .45 * sink); turnBy(B.head, 0, 0, 1, Math.sin(d.t * 5 + m.r * 9) * .08); }
	// the place on the body itself, wherever the chest has turned to
	const b = (d.h > 1.12 ? B.spine2 : B.spine1) * 3, c = B.neck * 3, ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], l = Math.hypot(ux, uy, uz) || 1, up = (d.h - (d.h > 1.12 ? 1.2 : 1.05)) / l;
	const y = P[b + 1] + uy * up - uz / l * .13, z = P[b + 2] + uz * up + uy / l * .15, x = P[b] + ux * up + d.x, left = d.x > 0 ? 1 : 0; // a hand goes across to the other side
	if (!d.one || !left) reach(B.armL, B.foreL, B.handL, x + .03, y + .02, z + (left ? 0 : .03), 1, -.7, -.1, w); if (!d.one || left) reach(B.armR, B.foreR, B.handR, x - .03, y - .02, z + (left ? .03 : 0), -1, -.7, -.1, w);
}
function toKnees(m, d, K) {
	const w = smooth(d.knees - .28, d.knees + .12, d.t); if (w <= 0) return;
	const L = [[B.thighL, B.calfL, B.footL, .13], [B.thighR, B.calfR, B.footR, -.11]], len = (c) => Math.hypot(K.off[c * 3], K.off[c * 3 + 1], K.off[c * 3 + 2]), T = len(B.calfL), S = len(B.footL);
	const feet = L.map(([, , f]) => [P[f * 3], P[f * 3 + 1], P[f * 3 + 2]]), sit = .03 * smooth(d.knees + .1, d.len, d.t), down = (P[B.thighL * 3 + 1] - T * .97 - .09 + sit) * w; for (let i = 1; i < NB * 3; i += 3) P[i] -= down;
	L.forEach(([t, c, f, x], i) => reach(t, c, f, lerp(feet[i][0], x, w), lerp(feet[i][1], .09, w), lerp(feet[i][2], P[2] - S * .95 + sit, w), 0, -.35, 1));
}
// which way the body goes over: with its last movement, else mostly forward
function topple(h, m) {
	const c = Math.cos(h.rotation.y), s = Math.sin(h.rotation.y), v = Math.hypot(m.vx, m.vz), f = v > .35 ? 0 : Math.random() < .75 ? .55 : -.45, a = (Math.random() - .5) * .5;
	if (m.lastDie.knees) { const g = 1.15; return { x: s * g + c * a, y: 0, z: c * g - s * a, h: .8, side: 0, power: .5 }; } // from the knees: onto the face or the side
	return { x: s * f + c * a + (v > .35 ? m.vx / v * .5 : 0), y: 0, z: c * f - s * a + (v > .35 ? m.vz / v * .5 : 0), h: 1.4, side: 0, power: .5 };
}

// ================================================================ falling, lying, getting up
function startFall(h, m, s, K) {
	const hit = m.hit && clock - m.hit.t < .35 ? m.hit : null;
	if (m.first) { sample('m_idle0', 0, base); fk(base, K); m.q.set(W); m.p.set(P.subarray(0, 3)); }
	// joint places of what is on screen right now
	W.set(m.q); P.set(m.p); for (let i = 1; i < NB; i++) { const a = PARENT[i]; rot(P, i * 3, W, a * 4, K.off[i * 3], K.off[i * 3 + 1], K.off[i * 3 + 2]); for (let k = 0; k < 3; k++) P[i * 3 + k] += P[a * 3 + k]; }
	const push = hit || (() => { const f = (s.fallDir || 1) * (s.out ? .35 : 1.6), c = Math.cos(h.rotation.y), n = Math.sin(h.rotation.y); return { x: -n * f, y: 0, z: -c * f, h: 1.3, side: 0, power: s.out ? .35 : 1.6 }; })();
	const spent = s.dead && m.lastDie; // staggered first: no second blow, only the weight of the body going over
	m.rag = RD.make(h, P, W, K, { vx: m.vx, vz: m.vz, joints: m.jt && clock - m.jt < .1 ? m.jv : null }, spent ? topple(h, m) : push, clock); m.lastDie = null;
	m.writhe = spent ? clock + 1.5 + Math.random() * 4.5 : 0; m.bump = null; // not dead yet: some seconds of pain on the ground
	m.up = 0; m.fade = 0; m.act = null; m.land = 0; m.hit = null; for (const k of ['pitch', 'roll', 'twist', 'neck', 'buckle', 'shL', 'shR', 'kick', 'rise']) { m[k].x = 0; m[k].v = 0; }
	m.t0 = clock; m.x = h.position.x; m.z = h.position.z; m.upAt = s.fall > 0 ? Math.min(1.35, s.fall * .55) : 0; m.frozen = false;
}
function lie(h, m, s, K, owner, dt) {
	const R = m.rag, up = !s.dead && !s.down && !(s.fall > m.upAt);
	if (!up) {
		if (R.asleep && m.frozen) { place(h, R, owner); W.set(m.q); P.set(m.p); return true; }
		if (s.dead && clock < m.writhe && clock > (R.squirm ||= clock + .7)) { const k = (m.writhe - clock) / 5; R.squirm = clock + .6 + (1 - k) * .9 + Math.random() * .6; RD.squirm(R, .5 + k * .4); m.pain = .5 + k * .5; }
		if (s.down && !s.dead && !s.out && clock > (R.squirm || 0)) { R.squirm = clock + .7 + Math.random() * 1.1; RD.squirm(R); } // in pain
		place(h, R, owner); RD.read(R, h, K, W, P); m.eye = RD.eye(R) - h.position.y; m.q.set(W); m.p.set(P.subarray(0, 3)); m.frozen = R.asleep; m.x = h.position.x; m.z = h.position.z; m.vx = m.vz = m.ax = m.az = 0; return true;
	}
	// back on the feet: face the way the body lies, then roll up out of exactly this pose
	place(h, R, owner); RD.read(R, h, K, W, P); m.q.set(W); m.p.set(P.subarray(0, 3));
	const f = RD.facing(R); m.upClip = f.back ? 'upBack' : 'upFront'; sample(m.upClip, 0, tmp); fk(tmp, K); const g = { px: P[0], pz: P[2], yaw: wrap(f.dir - Math.atan2(P[B.head * 3] - P[0], P[B.head * 3 + 2] - P[2])) }; W.set(m.q);
	const old = h.rotation.y, d = g.yaw - old, c = Math.cos(d), n = Math.sin(d);
	// same picture, new facing
	axis(QA, 0, 1, 0, -d); const inv = QA.slice(); for (let i = 0; i < NB; i++) qmul(W, i * 4, inv, 0, W, i * 4); m.q.set(W); const x = m.p[0], z = m.p[2]; m.p[0] = x * c - z * n; m.p[2] = x * n + z * c;
	// stand up from where the hips lie: the recorded move starts with its own offset
	{ const cg = Math.cos(g.yaw), sg = Math.sin(g.yaw), gx = g.px * cg + g.pz * sg, gz = -g.px * sg + g.pz * cg; h.position.x -= gx; h.position.z -= gz; m.p[0] += g.px; m.p[2] += g.pz; if (owner?.pos) { owner.pos.x = h.position.x; owner.pos.z = h.position.z; } }
	h.rotation.y = g.yaw; if (owner && owner.yaw !== undefined) owner.yaw = g.yaw; m.yaw = g.yaw; RD.drop(R); m.rag = null; m.legYaw = 0; m.mv = 0;
	m.eye = .4; m.up = m.upD = Math.max(.5, s.fall > 0 ? s.fall : .9); freeze(m, .32); m.x = h.position.x; m.z = h.position.z;
	return false;
}
// the body's own place follows where it really lies, so bullets, blood and the camera find it
function place(h, R, owner) { const p = RD.centre(R); h.position.x = p[0]; h.position.z = p[2]; h.position.y = p[1]; if (owner?.pos) { owner.pos.x = p[0]; owner.pos.z = p[2]; if (Math.abs(owner.pos.y - p[1]) > .01) owner.pos.y = p[1]; } }

// ================================================================ output
export const out = { W, P };
// K for a skeleton: bones = the 22 THREE.Bone, root = its top object (already turned to face +Z)
export function measure(bones, sex, ankle = .1) {
	const off = new Float32Array(NB * 3); bones.forEach((b, i) => { if (i) { off[i * 3] = b.position.x; off[i * 3 + 1] = b.position.y; off[i * 3 + 2] = b.position.z; } });
	const len = i => Math.hypot(off[i * 3], off[i * 3 + 1], off[i * 3 + 2]);
	return { sex, off, leg: len(B.calfL) + len(B.footL), ankle, handC: null, handInv: null };
}
