// Cars that fly (VEHICLES with sky: true): cold-gas thrusters lift them, their wheels hold on to walls, roofs and ceilings, and in the air
// they turn so that they always come down on their wheels. The road itself stays with drive.js; this file takes over once a car leaves it.
//
// The driver decides what the car may do (kept in the saved game): S.skyFly, off by default: the thrusters carry it, else the space bar is a jump
// and it comes down again; S.skyStick, on by default: its wheels hold on to walls, else a wall is a wall. Roofs hold it either way.
//
// c.sky.mode: 'road' (drive.js drives), 'air' or 'wall' (any surface of a building, roofs too).
// In the air and on walls the car's attitude is a quaternion, s.q (where it should point, without tricks) and s.out (what is drawn).
import * as THREE from 'three';
import { solidsNear, CURB } from './world.js';
import { partsOf } from './shapes.js';
import { boxPoly, prism, edgeDist } from './hitbox.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, Y = new V3(0, 1, 0), rand = Math.random;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = t => t * t * (3 - 2 * t), damp = (k, dt) => 1 - Math.exp(-k * dt);
const TOP = 500, RISE = 30, RISE_N = 52, DROP = 42, SINK = 9, KICK = 14, JUMP = 9.5, G = 9.81; // m, m/s
export const FLY_KEY = 'i', STICK_KEY = 'o';
const BIG = 3.5, TALL = 2.2; // smaller things than this are no wall to drive on

// ---------------------------------------------------------------- where a ray meets a building, with the way the wall faces
const _box = [], _n = new V3();
function blocks(s) { // the upright prisms of a solid that are big enough to drive on
	_box.length = 0; const P = partsOf(s);
	if (P) { for (const k of P) if (Math.max(k.x1 - k.x0, k.z1 - k.z0) >= BIG && k.y1 - k.y0 >= TALL) _box.push(k); }
	else if (Math.max(s.x1 - s.x0, s.z1 - s.z0) >= BIG && s.h >= TALL) _box.push(prism(boxPoly(s.x0, s.z0, s.x1, s.z1), -5, s.h + CURB));
	for (const b of s.tops || []) if (Math.max(b.x1 - b.x0, b.z1 - b.z0) >= BIG) _box.push(prism(boxPoly(b.x0, b.z0, b.x1, b.z1), s.h, b.h + CURB));
	return _box;
}
export function cast(o, d, max) { // null, or { t, n, s: the solid, p: the point }
	const seen = new Set(); let best = max, hit = null; const n = new V3();
	for (let t = 0; ; t += 8) {
		if (t - 14 > best || t > max + 8) break; const m = Math.min(t, max);
		for (const s of solidsNear(o.x + d.x * m, o.z + d.z * m, 8.5)) {
			if (seen.has(s)) continue; seen.add(s);
			for (const k of blocks(s)) {
				let a = 0, b = best, out = false; _n.set(0, 0, 0);
				const cut = (e, v, x, y, z) => { if (Math.abs(v) < 1e-9) { if (e > 0) out = true; } else { const q = -e / v; if (v < 0) { if (q > a) { a = q; _n.set(x, y, z); } } else if (q < b) b = q; } };
				cut(k.y0 - o.y, -d.y, 0, -1, 0); cut(o.y - k.y1, d.y, 0, 1, 0);
				for (let i = 0, p = k.p, j = p.length - 2; i < p.length && !out && a <= b; j = i, i += 2) {
					const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = Math.hypot(ex, ez) || 1e-9, nx = ez / l, nz = -ex / l; cut((o.x - p[j]) * nx + (o.z - p[j + 1]) * nz, d.x * nx + d.z * nz, nx, 0, nz);
				}
				if (out || a > b || a <= 0 || a >= best) continue; // a = 0: the ray starts inside
				best = a; n.copy(_n); hit = s;
			}
		}
	}
	return hit && { t: best, n, s: hit, p: o.clone().addScaledVector(d, best) };
}

// ---------------------------------------------------------------- attitudes
const _m = new THREE.Matrix4(), _x = new V3(), _z = new V3();
const facing = (f, up, q = new Q4()) => { _x.crossVectors(up, f).normalize(); _z.crossVectors(_x, up).normalize(); return q.setFromRotationMatrix(_m.makeBasis(_x, up, _z)); };
const along = (v, n) => v.clone().addScaledVector(n, -v.dot(n));
const heading = a => new V3(Math.sin(a), 0, Math.cos(a));
const _r = new Q4(), FWD = new V3(0, 0, 1), SIDE = new V3(1, 0, 0);

// what other players see: four numbers while the car is not simply standing on the road
export const netPose = c => { const s = c.sky; return s && (s.mode !== 'road' || s.mix > .1) ? s.out.toArray().map(v => Math.round(v * 1000) / 1000) : undefined; };
export function remotePose(o, car, p, dt) {
	const on = Array.isArray(p) && p.length === 4 && p.every(Number.isFinite) && Math.abs(Math.hypot(...p) - 1) < .1, q = car.skyQ ||= o.quaternion.clone();
	q.slerp(on ? _r.fromArray(p).normalize() : o.quaternion, damp(on ? 14 : 8, dt)); car.jetD = (car.jetD || 0) + ((on ? .55 : 0) - (car.jetD || 0)) * damp(8, dt); if (on || q.angleTo(o.quaternion) > .02) o.quaternion.copy(q);
}

// c: { S, game, keys, pressed, camera, player(), touch(), floorAt(x, z, y), groundY, offshore(x, z, y), WATER_Y, raySolids, spark, tone, noise, thud, shake, crash(car, speed, at, dir), save, toast }
export function createSkyCar(c) {
	const { keys, pressed, camera } = c;
	const stateOf = q => q.sky ||= { mode: 'road', q: new Q4(), out: new Q4(), v: new V3(), n: Y.clone(), fwd: new V3(), off: new V3(), u: 0, w: 0, mix: 0, spin: null, grace: 0, last: null, flips: 0, cu: Y.clone(), t: 0 };
	const mine = q => q === c.player().car, driven = q => mine(q) && !q.ap && !q.taxi && !q.racing && !(q.fuel <= 0) && !q.wrecked;
	const flies = () => c.S.skyFly === true, sticks = () => c.S.skyStick !== false, key = (k, b) => c.touch() ? b + ' 버튼' : k;
	const say = (id, text) => { const H = c.S.skyHints ||= {}; if (H[id]) return; H[id] = 1; c.toast(text); };

	const grounded = q => { q.aloft = false; if (q.lift) q.lift.vy = q.lift.t = 0; q.tilt = 0; }; // the leaps of leap.js are over
	function toggles(q, s) { // the two switches
		const F = pressed.has(FLY_KEY), W = pressed.has(STICK_KEY); if (!F && !W) return;
		if (F) { const on = c.S.skyFly = !flies(); c.toast(on ? `🪽 날기 켬 · ${key('SPACE', '비행')} 꾹: 상승` : s.mode === 'air' ? '🪽 날기 끔 · 땅으로 내려가요' : `🪽 날기 끔 · ${key('SPACE', '점프')}: 점프`); if (on && s.mode === 'air') { s.push = .5; s.v.y = Math.max(s.v.y, -12); } if (!on && s.mode === 'air') s.v.y = Math.min(s.v.y, 5); }
		if (W) { const on = c.S.skyStick = !sticks(); c.toast(on ? '🧲 벽 붙기 켬 · 벽으로 가면 바퀴가 붙어요' : '🧲 벽 붙기 끔 · 벽에 붙지 않아요'); }
		c.tone((F ? flies() : sticks()) ? 880 : 440, .09, 'triangle', .1); c.save?.();
	}
	function takeOff(q, s, up) { // off the road
		s.push = flies() ? 0 : .5; if (s.push && up >= JUMP) up += clamp(q.lift?.vy || 0, 0, 5); // a jump up a hill starts with the climb
		s.mode = 'air'; s.v.set(q.vel.x, Math.max(up, q.aloft ? q.lift.vy : 0), q.vel.y); grounded(q); s.q.copy(q.obj.quaternion); s.out.copy(s.q); s.cu.copy(Y); s.n.copy(Y); s.off.set(0, 0, 0); s.w = 0; s.grace = .3; s.last = null; s.flips = 0; s.t = 0; s.flair = false; s.mix = 0; s.spin = null;
		c.tone(180, .35, 'sawtooth', .04); c.noise(.16, 'bandpass', 900, .7, .5);
		if (!flies()) return;
		say('air', c.touch() ? '비행 버튼 꾹: 상승 · 하강 버튼: 내려가기 · 회전 버튼: 공중제비 · 벽으로 날아가면 바퀴부터 붙어요' : 'SPACE 꾹: 상승 · X: 하강 · C: 공중제비 · SHIFT: 추진 · 벽으로 날아가면 바퀴부터 붙어요');
	}
	function trick(q, s) { // a somersault, or a roll to the side one steers to
		if (s.spin) return; const st = q.steer, side = Math.abs(st) > .25;
		s.spin = { ax: side ? FWD : SIDE, to: (side ? Math.sign(st) : q.brakeIn > 0 ? -1 : 1) * Math.PI * 2, t: 0, T: .75 }; s.flips++;
		if (side) { const r = heading(q.a); s.v.x -= r.z * Math.sign(st) * 15; s.v.z += r.x * Math.sign(st) * 15; } c.noise(.14, 'bandpass', 1300, .8, .35);
	}
	function land(q, s, hard) { // on whatever it was
		if (hard > 4) { c.thud(Math.min(.6, hard / 40)); if (mine(q)) c.shake(Math.min(.35, hard / 90)); }
		if (hard > 6) for (const w of q.obj.userData.wheels) { const e = w.pivot.getWorldPosition(new V3()); for (let i = 0; i < 2; i++) c.spark(e.clone(), new V3(rand() - .5, rand() * .6, rand() - .5).multiplyScalar(5).addScaledVector(s.n, 2), 0x9fdcff); }
		if (mine(q) && s.flips > 0) c.toast(s.mode === 'wall' && Math.abs(s.n.y) < .5 ? `공중제비 ${s.flips}번 · 벽에 착지!` : `공중제비 ${s.flips}번 · 착지!`); s.flips = 0;
	}
	function attach(q, s, h, dir, speed, hard) { // onto a surface: h from cast(), dir: the way it was going
		const old = q.pos.clone().add(s.off), carry = s.mode === 'wall' ? s.n.clone() : Y; let f = along(dir, h.n); const k = f.length();
		if (k < .35) { f = along(Math.abs(h.n.dot(carry)) > .9 ? heading(q.a) : carry, h.n); if (dir.y < -.5 && s.mode !== 'wall') f.negate(); }
		s.fwd.copy(f.lengthSq() > 1e-4 ? f : along(heading(q.a), h.n)).normalize(); s.n.copy(h.n); s.u = speed * Math.max(.75, k); s.last = h.s; s.mode = 'wall'; s.w = 0;
		if (s.spin) s.spin = null; s.q.copy(s.out); s.flair = false; s.t = 0;
		q.pos.copy(h.p); s.off.copy(old).sub(q.pos).clampLength(0, 4); land(q, s, hard);
		if (Math.abs(h.n.y) < .5) say('wall', c.touch() ? '벽에 붙었어요 · 엑셀로 벽을 달리고, 비행 버튼으로 박차고 날아요' : '벽에 붙었어요 · W로 벽을 달리고, SPACE로 박차고 날아요');
	}
	function kick(q, s, flip) { // off the wall again
		const roof = s.n.y > .5, v = s.fwd.clone().multiplyScalar(s.u * (roof ? 1 : .85)).addScaledVector(s.n, roof && !flies() ? JUMP : KICK); s.push = .5; v.y += s.n.y > .5 ? 0 : 6;
		s.v.copy(v); s.mode = 'air'; s.grace = .5; s.t = 0; s.flair = false; const h = Math.hypot(v.x, v.z); if (h > 2) q.a = Math.atan2(v.x, v.z); s.w = 0;
		c.noise(.2, 'bandpass', 800, .7, .45); c.tone(150, .25, 'sawtooth', .04); if (flip) trick(q, s);
	}
	function toRoad(q, s, a, vx, vz) {
		grounded(q); s.mode = 'road'; s.mix = 1; s.spin = null; q.air = false; q.a = a; q.vel.set(vx, vz); q.vf = vx * Math.sin(a) + vz * Math.cos(a); q.lastVf = q.vf; q.vy = 0; q.steerA = 0; q.yawV = 0; q.axS = q.latA = 0;
	}

	// before Car.update moves it on the road. True: this file has moved it
	function step(q, dt) {
		const s = stateOf(q); if (dt <= 0) return s.mode !== 'road';
		if (mine(q) && !q.taxi && !q.wrecked && !c.game.inside) toggles(q, s);
		if (q.wrecked) { if (s.mode !== 'road') { s.mode = 'road'; q.air = false; } return false; }
		s.grace -= dt; s.t += dt; s.mix = Math.max(0, s.mix - dt * 2.6); s.off.multiplyScalar(1 - damp(11, dt));
		const go = driven(q), up = go && keys.has(' '), flip = go && pressed.has('c'), tap = go && pressed.has(' ');
		if (s.mode === 'road') {
			if (q.jetD || q.jetB) { jets(q, s, dt); if (q.jetD + q.jetB < .02) q.jetD = q.jetB = 0; }
			if (!go || c.game.inside) return false;
			if (!q.ap) say('modes', `${key('SPACE', '점프')}: 점프 · ${key('I', '날기')}: 날기 켜기·끄기 · ${key('O', '벽')}: 벽 붙기 켜기·끄기`);
			if ((tap || flip) && (flies() || !q.aloft)) { takeOff(q, s, flies() ? 8 : JUMP); if (flip) trick(q, s); return true; }
			if (c.offshore(q.pos.x, q.pos.z, q.pos.y) >= -6 && c.groundY(q.pos.x, q.pos.z) <= .01) { takeOff(q, s, 4); say('sea', '물 위에서는 저절로 떠서 날아요'); return true; }
			const v = q.vel.length(); if (sticks() && v > 9 && !q.brakeIn && q.gear === 'D') { // straight at a wall: up it goes
				const d = new V3(q.vel.x / v, 0, q.vel.y / v), h = cast(q.pos.clone().setY(q.pos.y + 1.6), d, q.V.L / 2 + .6 + v * dt * 2.5);
				if (h && Math.abs(h.n.y) < .3 && h.n.dot(d) < -.55 && cast(q.pos.clone().setY(q.pos.y + 4), d, h.t + 1)) { s.q.copy(q.obj.quaternion); s.out.copy(s.q); s.cu.copy(Y); grounded(q); h.p.y -= .4; q.air = true; attach(q, s, h, d, v, v * .3); finish(q, s, dt); return true; }
			}
			return false;
		}
		q.air = true; q.real = false; q.roll = q.pitch = q.tilt = 0; if (q.sus) q.sus.y = q.sus.p = q.sus.r = q.sus.vy = 0; q.drift = 0; q.slip = 0; q.skid = q.gearN = q.rough = undefined; q.slideNow = q.spinNow = 0;
		if (s.mode === 'wall') onWall(q, s, dt, go, tap, flip); else inAir(q, s, dt, go, up, flip, tap);
		finish(q, s, dt); return true;
	}
	function finish(q, s, dt) { // what the rest of the game wants to know about a car
		const sp = s.mode === 'wall' ? s.fwd.clone().multiplyScalar(s.u) : s.v;
		if (s.mode !== 'road') { q.vel.set(sp.x, sp.z); q.vf = s.mode === 'wall' ? s.u : s.v.dot(heading(q.a)) >= -1 ? s.v.length() : -s.v.length(); q.vy = sp.y; }
		q.steerA += (q.steer * .4 - q.steerA) * damp(10, dt); jets(q, s, dt); q.sync(dt);
	}

	// a wall it may not hold on to: the nose stops there, and what was left of the speed goes into the metal
	function bump(q, s, f, dt) {
		const len = s.v.length(), L = q.V.L / 2 + .15, from = q.pos.clone().addScaledVector(Y, .7), way = s.v.dot(f) < 0 ? f.clone().negate() : f;
		for (const d of len > 1 ? [s.v.clone().divideScalar(len), way] : [way]) {
			const R = 1 + (L - 1) * Math.hypot(d.x, d.z), h = cast(from, d, R + len * dt * 1.2); if (!h || h.n.y > .7) continue; const into = -s.v.dot(h.n), gap = h.t - R;
			if (gap < 0) q.pos.addScaledVector(h.n, Math.min(1.5, gap * h.n.dot(d))); if (into <= 0) continue; // out of the wall, along the way it faces
			s.v.addScaledVector(h.n, into * 1.2); s.spin = null; if (into > 4) c.crash(q, Math.min(into, 14), { x: h.p.x, z: h.p.z }, { x: h.n.x, z: h.n.z }); return;
		}
	}
	function inAir(q, s, dt, go, up, flip, tap) {
		if (flip) trick(q, s); s.push = Math.max(0, (s.push || 0) - dt); s.soft = false;
		const gas = go && q.gear === 'D' ? q.throttle : 0, back = go && q.gear === 'R' ? q.throttle : 0, brk = go ? q.brakeIn || 0 : 0, down = go && keys.has('x'), nos = go && q.nosOn;
		// the wheel turns the nose, and the thrusters take the speed along
		const flat = Math.hypot(s.v.x, s.v.z); s.w += ((go ? q.steer : 0) * 2.5 / (1 + flat / 75) - s.w) * damp(7, dt);
		const over = c.offshore(q.pos.x, q.pos.z, q.pos.y) >= -6 && c.groundY(q.pos.x, q.pos.z) <= .01, fall = go && !flies(), skim = fall && over && q.pos.y < c.WATER_Y + 1.6; // skim: it does not sink, even with flying switched off
		s.skim = skim; const da = -s.w * dt; q.a += da; s.v.applyAxisAngle(Y, da);
		const f = heading(q.a), r = new V3(-f.z, 0, f.x); let u = s.v.dot(f), side = s.v.dot(r), vy = s.v.y;
		const top = q.V.speed * (nos ? 1.3 : 1), pull = q.V.acc * (nos ? 1.8 : 1);
		if (fall && !skim) { if (nos && u < top) u += pull * .5 * dt; } else if (gas > 0) u = u < top ? Math.min(top, u + pull * gas * (1 - .6 * Math.max(0, u) / top) * dt) : Math.max(top, u - 25 * dt); else if (back > 0) u = Math.max(-14, u - 22 * dt); else if (!brk) u *= Math.exp(-.3 * dt);
		if (brk && (!fall || skim)) u -= Math.sign(u) * Math.min(Math.abs(u), 65 * brk * dt);
		side *= Math.exp(-2.4 * dt);
		const cruise = gas > 0 || u > 20 && !brk;
		const want = !go ? -34 : up ? q.pos.y > TOP ? 0 : nos ? RISE_N : RISE : down ? -DROP : cruise ? 0 : brk ? -16 : -SINK;
		if (skim) { if (tap) { vy = JUMP; s.push = .5; } else vy -= G * dt; }
		else if (fall) { // it comes down like any other car, but the thrusters catch it above the ground
			vy = Math.max(-70, vy - G * dt); const h = q.pos.y - (over ? c.WATER_Y + .7 : c.floorAt(q.pos.x, q.pos.z, q.pos.y));
			if (vy < -11 && h < (vy * vy - 121) / 90 + 1.5) { vy = Math.min(-11, vy + 55 * dt); s.soft = true; }
		} else if (s.grace <= 0 || up) vy += (want - vy) * damp(up ? 3.2 : go ? 2.4 : .9, dt); else vy -= 9 * dt;
		s.v.copy(f).multiplyScalar(u).addScaledVector(r, side); s.v.y = vy;
		// what lies ahead, and the turn that puts the wheels on it in time
		const len = s.v.length(), dir = len > .1 ? s.v.clone().divideScalar(len) : f; let plan = null;
		if (!sticks()) { if (len > 5) { const h = cast(q.pos.clone().addScaledVector(Y, .7), dir, 1.3 + len * dt * 1.4); if (h && h.n.y > .7 && !(s.grace > 0 && h.s === s.last)) { attach(q, s, h, dir, len, len * -h.n.dot(dir)); return; } } bump(q, s, f, dt); }
		else if (len > 5) {
			const h = cast(q.pos.clone().addScaledVector(Y, .7), dir, clamp(len * .7, 4, 120));
			if (h && !(s.grace > 0 && h.s === s.last)) {
				if (h.t < 1.3 + len * dt * 1.4) { attach(q, s, h, dir, len, len * -h.n.dot(dir)); return; }
				plan = { n: h.n, t: h.t / len };
				if (fall && q.pos.y + vy * plan.t - G / 2 * plan.t ** 2 < c.floorAt(q.pos.x, q.pos.z, q.pos.y) + .3) plan = null; // a jump that ends before the wall
				else if (!s.flair) { s.flair = true; if (plan.t > .32 && !s.spin) s.spin = { ax: FWD, to: (q.steer < -.1 || s.v.dot(r) < -1 ? -1 : 1) * Math.PI * 2, t: 0, T: Math.min(.8, plan.t * .92) }; }
			} else s.flair = false;
		}
		q.pos.addScaledVector(s.v, dt);
		beside(q, s);
		// the ground, a roof, or the sea, which it never touches while somebody drives it
		const fl = over ? c.WATER_Y + (go ? .7 : -3) : c.floorAt(q.pos.x, q.pos.z, q.pos.y - Math.min(0, vy) * dt), high = q.pos.y - fl;
		if (over) { if (high < 0) { if (!go) { toRoad(q, s, q.a, s.v.x * .4, s.v.z * .4); return; } q.pos.y += -high * damp(12, dt); if (s.v.y < 0) s.v.y = 0; } }
		else if (high <= 0) {
			const gy = c.groundY(q.pos.x, q.pos.z), hard = Math.max(0, -vy); q.pos.y = fl;
			if (vy > 1 && up) s.v.y = Math.max(vy, 3); // skimming up a hillside
			else if (fl < gy + .6) { s.n.copy(Y); toRoad(q, s, q.a, s.v.x, s.v.z); land(q, s, hard); return; }
			else { attach(q, s, { n: Y.clone(), s: null, p: q.pos.clone() }, dir.clone().setY(0).lengthSq() > .02 ? along(dir, Y).normalize() : f, flat, hard); return; }
		}
		// where the body points
		const to = new Q4();
		if (plan && plan.t < .75) { let g = along(dir, plan.n); if (g.length() < .35) { g = along(Y, plan.n); if (g.lengthSq() < .1) g = along(f, plan.n); if (dir.y < -.5) g.negate(); } facing(g.normalize(), plan.n, to); s.q.slerp(to, damp(Math.max(7, 2.6 / Math.max(plan.t, .05)), dt)); }
		else {
			const pitch = clamp(Math.atan2(s.v.y, Math.max(Math.abs(u), 22)) * .8, -.8, .9) * clamp(Math.abs(u) / 18, .15, 1), bank = clamp(s.w * (.25 + Math.min(1, flat / 60) * .45), -.95, .95), near = clamp((high - .3) / 3, 0, 1);
			facing(f, Y, to); to.multiply(_r.setFromAxisAngle(SIDE, -pitch * (vy < 0 ? near : 1))).multiply(_r.setFromAxisAngle(FWD, bank * near)); s.q.slerp(to, damp(7, dt));
		}
	}
	function beside(q, s) { // a wall next to it that the car would scrape along
		const y0 = q.pos.y + .2, y1 = q.pos.y + 1.1, R = 1.15;
		for (const o of solidsNear(q.pos.x, q.pos.z, 2)) { if (s.grace > 0 && o === s.last) continue; for (const k of blocks(o)) {
			if (y0 > k.y1 || y1 < k.y0) continue; const e = edgeDist(k.p, q.pos.x, q.pos.z); if (e.d >= R) continue; const d = Math.min(R - e.d, 3); if (e.d < 0 && k.y1 - q.pos.y < 1.5) { q.pos.y = k.y1; continue; }
			q.pos.x += e.nx * d; q.pos.z += e.nz * d; const v = s.v.x * e.nx + s.v.z * e.nz; if (v < 0) { s.v.x -= e.nx * v; s.v.z -= e.nz * v; }
		} }
	}

	function onWall(q, s, dt, go, tap, flip) {
		if (tap || flip) { kick(q, s, flip); return; }
		const gas = go && q.gear === 'D' ? q.throttle : 0, back = go && q.gear === 'R' ? q.throttle : 0, brk = go ? Math.max(q.brakeIn || 0, keys.has('x') ? 1 : 0) : 1, nos = go && q.nosOn, top = q.V.speed * (nos ? 1.2 : .9);
		if ((!go || !sticks()) && s.n.y < .7) { s.mode = 'air'; s.v.copy(s.n).multiplyScalar(5); if (go) s.v.addScaledVector(s.fwd, s.u * .6); s.grace = .6; s.t = 0; s.w = 0; s.flair = false; s.last = null; s.push = .4; q.a = Math.atan2(s.n.x, s.n.z) || q.a; return; } // nobody at the wheel: it lets go
		if (gas > 0) { if (s.u < top) s.u = Math.min(top, s.u + q.V.acc * (nos ? 1.7 : 1) * gas * (1 - .6 * Math.max(0, s.u) / top) * dt); } else if (back > 0) s.u = Math.max(-13, s.u - 24 * dt); else s.u -= Math.sign(s.u) * Math.min(Math.abs(s.u), 5 * dt);
		if (brk) s.u -= Math.sign(s.u) * Math.min(Math.abs(s.u), 55 * brk * dt);
		const au = Math.abs(s.u), way = s.u < 0 ? -1 : 1, rate = Math.min(2.5, au / 4.5, 90 / Math.max(au, 1)); s.w += ((go ? q.steer : 0) * rate * way - s.w) * damp(12, dt);
		s.fwd.applyAxisAngle(s.n, -s.w * dt).addScaledVector(s.n, -s.fwd.dot(s.n)).normalize();
		const go_ = s.fwd.clone().multiplyScalar(way), move = au * dt;
		const ahead = au > .5 && cast(q.pos.clone().addScaledVector(s.n, .8), go_, q.V.L / 2 + move * 1.5);
		if (ahead && ahead.n.dot(go_) < -.4 && ahead.n.y < .7 && !sticks()) { if (au > 5) c.crash(q, Math.min(au, 14), { x: ahead.p.x, z: ahead.p.z }, { x: ahead.n.x, z: ahead.n.z }); s.u = -way * Math.min(3, au * .2); return; } // from a roof into a wall
		if (ahead && ahead.n.dot(go_) < -.4) { const u = s.u, w = way; attach(q, s, ahead, go_, au * .95, au * .15); if (w < 0) { s.fwd.negate(); s.u = u * .95; } return; } // an inner corner
		const at = q.pos.clone().addScaledVector(go_, move), hold = cast(at.clone().addScaledVector(s.n, .9), s.n.clone().negate(), 2);
		if (hold && hold.n.dot(s.n) > .5) { q.pos.copy(hold.p); s.last = hold.s; if (hold.n.dot(s.n) < .9999) { s.n.copy(hold.n); s.fwd.copy(along(s.fwd, s.n)).normalize(); } }
		else if (s.n.y > .9 && Math.abs(c.floorAt(at.x, at.z, at.y + .3) - at.y) < .45) q.pos.set(at.x, c.floorAt(at.x, at.z, at.y + .3), at.z); // a roof that is no plain box
		else {
			const h = sticks() && au < 24 && cast(at.clone().addScaledVector(go_, .7).addScaledVector(s.n, -.8), go_.clone().negate(), 3.5), old = s.n.clone();
			if (h && h.n.dot(go_) > .4) { s.off.add(q.pos).sub(h.p).clampLength(0, 3); q.pos.copy(h.p); s.n.copy(h.n); s.fwd.copy(along(old.negate(), s.n)).normalize().multiplyScalar(way); s.last = h.s; } // round an outer corner
			else { // over the edge, and on through the air
				s.v.copy(go_).multiplyScalar(au); if (Math.abs(s.n.y) < .5 && go_.y > .5) { q.a = Math.atan2(-s.n.x, -s.n.z); s.v.y = Math.min(s.v.y + 3, 85); } else if (Math.hypot(s.v.x, s.v.z) > 1) q.a = Math.atan2(s.v.x * way, s.v.z * way);
				q.pos.copy(at); s.mode = 'air'; s.grace = .25; s.last = null; s.t = 0; s.flair = false; s.w = 0; return;
			}
		}
		// back on the ground
		if (s.n.y > .9) { if (Math.abs(q.pos.y - c.groundY(q.pos.x, q.pos.z)) < .5) { toRoad(q, s, Math.atan2(s.fwd.x, s.fwd.z), s.fwd.x * s.u, s.fwd.z * s.u); return; } }
		else if (s.n.y > -.5) {
			const x = q.pos.x + s.n.x * 1.2, z = q.pos.z + s.n.z * 1.2, high = q.pos.y - Math.max(c.floorAt(x, z, q.pos.y), c.offshore(x, z, q.pos.y) >= -6 ? c.WATER_Y : -99);
			if (high < q.V.L / 2 - .4 && go_.y < -.35) { const a = Math.atan2(s.n.x * way, s.n.z * way), l = q.V.L / 2 + .5; q.pos.x += s.n.x * l; q.pos.z += s.n.z * l; const y = c.floorAt(q.pos.x, q.pos.z, q.pos.y); s.off.add(new V3(-s.n.x * l, q.pos.y - y, -s.n.z * l)); q.pos.y = y; toRoad(q, s, a, s.n.x * au, s.n.z * au); return; }
			if (high < 1.1) q.pos.y += 1.1 - high;
		}
		if (Math.hypot(s.fwd.x, s.fwd.z) > .25) q.a = Math.atan2(s.fwd.x, s.fwd.z); else q.a = Math.atan2(-s.n.x * Math.sign(s.fwd.y || 1), -s.n.z * Math.sign(s.fwd.y || 1));
		s.q.slerp(facing(s.fwd, s.n), damp(13, dt));
	}

	// from Car.sync, after it has set the car on the road
	function pose(q, o, dt) {
		const s = q.sky; if (!s) return;
		if (s.mode === 'road') { if (s.mix > 0) { s.out.slerp(o.quaternion, damp(12, dt)); o.quaternion.copy(s.out); o.position.add(s.off); } return; }
		s.out.copy(s.q); const k = s.spin; if (k) { k.t += dt; if (k.t >= k.T) s.spin = null; else s.out.multiply(_r.setFromAxisAngle(k.ax, k.to * ease(k.t / k.T))); }
		o.position.add(s.off); if (s.mode === 'air' || s.spin) { // it turns about its middle, not about its wheels
			const up = _x.set(0, .55, 0).applyQuaternion(s.out); o.position.y += .55; o.position.sub(up);
		}
		o.quaternion.copy(s.out);
	}
	function jets(q, s, dt) { // how hard the thrusters push (drawn in pipes.js): from below while they carry it, from the tail while they drive it. Nitro has its own flame
		const air = s.mode === 'air', me = mine(q), k = damp(12, dt), free = air && me && !flies(), down = s.mode === 'wall' ? s.n.y < .7 ? .4 : 0 : !air ? 0 : free ? s.push > 0 ? 1 : s.soft ? .9 : s.skim ? .6 : 0 : me && keys.has(' ') ? 1 : .55, back = s.mode !== 'road' && !q.nosOn && q.throttle > 0 && !(free && !s.skim) ? .7 : 0;
		q.jetD = (q.jetD || 0) + (down - (q.jetD || 0)) * k; q.jetB = (q.jetB || 0) + (back - (q.jetB || 0)) * k;
	}

	// ---------------------------------------------------------------- the camera leans with the car
	const wants = q => { const s = q.sky; return !!s && (s.mode !== 'road' || s.cu.y < .998); };
	function look(q, dt, cs, pitch, view, shake) {
		const s = q.sky;
		if (view === 'first') {
			q.obj.updateWorldMatrix(true, true); const u = q.obj.userData; camera.position.set(...u.eye).applyMatrix4(u.body.matrixWorld).add(shake);
			camera.quaternion.copy(q.obj.quaternion).multiply(_r.setFromEuler(new THREE.Euler(clamp(pitch, -.6, .5), cs.carYawOff + Math.PI, 0, 'YXZ'))); s.cu.lerp(s.mode === 'wall' ? s.n : Y, damp(6, dt)).normalize(); cs.pos.copy(camera.position); return;
		}
		const wall = s.mode === 'wall', to = wall ? s.n.clone().multiplyScalar(.8).addScaledVector(Y, .2) : Y; if (s.cu.dot(to) < -.95) s.cu.x += .1; s.cu.lerp(to, damp(wall ? 5 : 4, dt)).normalize();
		const vel = wall ? s.fwd.clone().multiplyScalar(s.u) : s.mode === 'air' ? s.v : new V3(q.vel.x, 0, q.vel.y), v = vel.length();
		let f = wall ? s.fwd.clone() : heading(q.a); if (!wall && s.mode === 'air') { f.y = clamp(s.v.y / Math.max(30, v), -.6, .6) * .7; f.normalize(); }
		if (q.vf < -1.5) f.negate(); f = along(f, s.cu); if (f.lengthSq() < .02) f = along(heading(q.a), s.cu); f.normalize().applyAxisAngle(s.cu, cs.carYawOff);
		const p = clamp(pitch, -.8, .6), far = 7.4 + Math.min(4, v * .025), piv = q.obj.position.clone().addScaledVector(s.cu, 1.3), back = f.clone().multiplyScalar(-Math.cos(p)).addScaledVector(s.cu, -Math.sin(p) + .22).normalize();
		const d = c.raySolids(piv, back, far), want = piv.clone().addScaledVector(back, d < far ? Math.max(1.4, d - .3) : far);
		if (cs.snap || cs.pos.distanceTo(want) > 60) cs.pos.copy(want); else { cs.pos.addScaledVector(vel, dt * Math.max(0, 1 - 22 / Math.max(v, 1))); cs.pos.lerp(want, damp(9, dt)); } cs.snap = false;
		camera.position.copy(cs.pos).add(shake); camera.up.copy(s.cu); camera.lookAt(piv.addScaledVector(s.cu, .3)); camera.up.set(0, 1, 0);
	}
	return { step, pose, wants, look, flies, sticks, state: q => q.sky?.mode || 'road' };
}
