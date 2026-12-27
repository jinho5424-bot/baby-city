// How aircraft fly (v1.30). Arcade model in the style of mouse-aim flight games: the player points, the aircraft flies there.
//  - mouse / right thumb moves an aim point; the nose chases it and the wings bank by themselves
//  - keys and the touch stick turn directly; letting go levels the wings
//  - planes speed up only while W or boost is held, keep their speed when it is let go, and S brakes down to a standstill in the air
//  - close to the ground the nose is held up, unless S is held to land
import * as THREE from 'three';
import { groundY, world, MAP } from './world.js';
import { inSpace } from './space.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (k, dt) => 1 - Math.exp(-k * dt);
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export const dirOf = (a, p, out = new V3()) => out.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p));
const LEAD_ = 3.4;     // how hard the nose chases the aim point (1/s)
const AIM_MAX = .95;   // the aim point stays within this angle of the nose, so the camera never swings round
const RANGE = 3600;    // metres from the town before the aircraft is turned back
export const BOOST_T = 7; // seconds of boost in a full tank

// ctx: craft.js context plus { place, crash, hits(p, r), ground(p), avionics, sight(u): bomb sight data or null }
export function createFlight(ctx) {
	const { camera } = ctx;

	function reset(u) { u.aimA = u.a; u.aimP = u.D.kind === 'heli' ? -.12 : 0; u.wa = u.wp = 0; u.boost ??= 1; u.boosting = false; u.kick = 0; }

	function readInput(u, dt) {
		const K = ctx.keys, ts = ctx.touchState, inv = ctx.S.flyInvert ? -1 : 1, on = (...k) => k.some(x => K.has(x)) ? 1 : 0;
		const stick = (ctx.isTouch || ts.stickId === 'pad') && ts.stickId != null, sx = stick ? ts.mx : 0, sy = stick ? -ts.my : 0, curve = v => v * (.45 + .55 * Math.abs(v)); // fine control near the centre
		const inp = { turn: clamp(on('d', 'arrowright') - on('a', 'arrowleft') + curve(sx), -1, 1), gas: on('w') - on('s'), up: on(' ') - on('c'), sy, mouse: false };
		inp.pitch = clamp(on(' ') - on('c') + (on('arrowup') - on('arrowdown') + curve(sy)) * inv, -1, 1);
		inp.fwd = clamp(inp.gas + on('arrowup') - on('arrowdown') + sy, -1, 1);
		const m = ctx.mouse;
		if ((m.locked || m.noLock || m.pad) && (m.dx || m.dy)) {
			const k = .0021 * ctx.S.sens; u.aimA -= m.dx * k; u.aimP = clamp(u.aimP - m.dy * k * inv, -1.35, 1.35);
			inp.mouse = true; u.mouseT = .6;
		}
		m.dx = m.dy = 0; u.mouseT = Math.max(0, (u.mouseT || 0) - dt);
		const want = on('shift', 'n') && (u.air || u.D.kind === 'plane') && u.boost > (u.boosting ? 0 : .12);
		u.boosting = !!want;
		u.boost = clamp(u.boost + (want ? -dt / (u.D.boostT || BOOST_T) : dt / 9), 0, 1);
		u.kick = lerp(u.kick, want ? 1 : 0, ease(want ? 5 : 2.5, dt));
		return inp;
	}
	// yaw and pitch rates that bring the nose onto the aim point; keys and stick push the aim point along in front of the nose
	function steer(u, dt, inp, rate, pRate, resp) {
		const LEAD = u.D.lead || LEAD_;
		if (u.D.lead) { // very quick turns: a tap on a key nudges, holding it gives everything within .3 s
			u.held = inp.turn || inp.pitch ? Math.min(1, (u.held || 0) + dt / .3) : 0; const k = .25 + .75 * u.held * u.held; inp.turn *= k; inp.pitch *= k;
		}
		if (inp.turn) u.aimA = u.a - inp.turn * rate / LEAD; else if (u.keyT) u.aimA = u.a + u.wa * .1; // let go: stop turning at once
		if (inp.pitch) u.aimP = clamp(u.pitch + inp.pitch * pRate / LEAD, -1.35, 1.35); else if (u.keyP) u.aimP = clamp(u.pitch + u.wp * .1, -1.35, 1.35);
		u.keyT = !!inp.turn; u.keyP = !!inp.pitch;
		u.aimA = u.a + clamp(wrapA(u.aimA - u.a), -AIM_MAX, AIM_MAX); u.aimP = clamp(u.aimP, u.pitch - AIM_MAX, u.pitch + AIM_MAX);
		const k = ease(resp, dt); u.load = clamp(Math.hypot(u.wa / rate, u.wp / pRate * .9), 0, 1);
		u.wa = lerp(u.wa, clamp((u.aimA - u.a) * LEAD, -rate, rate), k); u.wp = lerp(u.wp, clamp((u.aimP - u.pitch) * LEAD, -pRate, pRate), k);
	}
	function turnBack(u, dt) {
		if (inSpace(u.pos.x)) { u.back = false; return; }
		const cx = clamp(u.pos.x, MAP.x0 + 2600, MAP.x1 - 2600), cz = clamp(u.pos.z, MAP.z0 + 1200, MAP.z1 - 2600), dx = cx - u.pos.x, dz = cz - u.pos.z; // measured from the land, not from its middle: the country is long
		if (Math.hypot(dx, dz) < (u.D.range || RANGE)) { u.back = false; return; }
		if (!u.back) { u.back = true; ctx.toast('마을에서 너무 멀어졌어요 · 마을 쪽으로 돌아갑니다'); }
		u.aimA += wrapA(Math.atan2(dx, dz) - u.aimA) * ease(4, dt);
	}

	function plane(u, dt) {
		const D = u.D, inp = readInput(u, dt), ground = ctx.ground(u.pos), alt = u.pos.y - ground, landing = inp.gas < 0;
		// ---- speed: only the throttle adds any, letting go keeps it, and there is no stall: at zero it hangs in the air
		const want = u.boosting ? D.boost : u.air ? (inp.gas > 0 ? D.max : landing ? 0 : Math.min(u.v, D.max)) : inp.gas > 0 ? D.max : 0;
		const A = D.acc * (u.boosting ? 1.8 : 1) * (u.air ? 1 : .5);
		u.v += clamp((want - u.v) * 1.6, u.air ? -A * 1.2 : landing ? -45 : -9, A) * dt;
		u.v = u.air && landing && u.v < 1 ? 0 : Math.max(0, u.v); u.thr = lerp(u.thr, clamp(want / D.max, .12, 1), ease(4, dt));
		const hang = u.air ? 1 - clamp(u.v / (D.vto * .8), 0, 1) : 0; // 1 = standing still in the air
		// ---- attitude
		if (!u.air) {
			const r = 1.1 * clamp(u.v / 7, 0, 1) * lerp(1, .35, clamp(u.v / D.vto, 0, 1));
			u.aimP = clamp(u.aimP, -.15, .5); const ap = u.aimP; steer(u, dt, inp, Math.max(r, .001), .001, 8); u.aimP = clamp(inp.pitch ? inp.pitch * .3 : ap, -.15, .5);
			u.a += u.wa * dt; u.roll = lerp(u.roll, 0, ease(6, dt)); u.pitch = lerp(u.pitch, u.v > D.vto * .8 && inp.gas > 0 ? .1 : 0, ease(4, dt));
			if (u.v > D.vto && (inp.gas > 0 || inp.pitch > 0 || u.boosting)) { u.air = true; u.aimP = Math.max(u.aimP, .2); u.wp = .15; }
		} else {
			turnBack(u, dt);
			const agile = D.even ? 1 : lerp(1.3, .8, clamp((u.v - D.min) / (D.boost - D.min), 0, 1)), rate = D.turn * agile;
			// hands off: a nearly level nose settles on the horizon
			if (!inp.pitch && !u.mouseT && ctx.isTouch && Math.abs(u.aimP) < .16) u.aimP *= Math.exp(-1.5 * dt);
			if (u.pos.y > 850) u.aimP = Math.min(u.aimP, 0);
			// ground assist: never dives into the ground; with S held it comes down gently and touches down
			const sink = landing ? 2.5 + alt * .7 : Math.max(0, alt - 7) * 1.15, lo = -Math.asin(clamp(sink / Math.max(u.v, 1), 0, 1));
			if (landing && alt < 30 && !inp.mouse && inp.pitch <= 0 && u.aimP < .12) u.aimP = lerp(Math.min(u.aimP, Math.max(lo, -.12)), 0, hang);
			u.aimP = Math.max(u.aimP, lo);
			steer(u, dt, inp, rate, D.pitchR * agile, D.resp);
			u.a += u.wa * dt / Math.max(.45, Math.cos(u.pitch)); u.pitch = clamp(Math.max(u.pitch + u.wp * dt, lo), -1.35, 1.35);
			u.roll = lerp(u.roll, clamp(-u.wa / rate, -1, 1) * (alt < 6 ? .25 : D.bank * (1 - hang * .7)), ease(D.resp * .9, dt));
		}
		// slow or stopped: the up and down keys (or the stick) lift and lower it, and S close to the ground sets it down
		if (hang) {
			const up = (inp.pitch * 12 - (landing && alt < 40 && inp.pitch <= 0 ? 2 + alt * .3 : 0)) * hang; u.lift = lerp(u.lift || 0, up, ease(4, dt)); const y = u.pos.y;
			u.pos.y = Math.max(ground, y + Math.max(u.lift, -(1.5 + alt)) * dt); if (ctx.hits(u.pos, 2.2)) {
				u.pos.y = y; const down = u.lift < 0; u.lift = 0;
				if (down && !u.spot) for (let k = 0; k < 24 && !u.spot; k++) { const r = 3 + (k >> 3) * 3, q = new V3(u.pos.x + Math.cos(k * .785) * r, y, u.pos.z + Math.sin(k * .785) * r); if (!ctx.hits(q, 2.4) && !ctx.hits(q.clone().setY(ctx.ground(q) + .3), 2.4)) u.spot = q; } // a lamp post or tree below: ease over to a clear place beside it
				if (down && u.spot) { const d = u.spot.clone().setY(y).sub(u.pos); u.pos.add(d.clampLength(0, 5 * dt)); }
			} else u.spot = null;
		} else { u.lift = 0; u.spot = null; }
		// ---- move, in short steps so that nothing is skipped at high speed
		const f = dirOf(u.a, u.pitch), dist = u.v * dt, n = Math.max(1, Math.ceil(dist / 3));
		for (let i = 0; i < n; i++) { u.pos.addScaledVector(f, dist / n); if (ctx.hits(u.pos, 2.2)) { if (u.air && u.v < 14) { u.pos.addScaledVector(f, -dist / n); u.v = 0; ctx.shake(.3); break; } if (!D.tough) { ctx.crash(u); return null; } u.pos.addScaledVector(f, -dist / n); u.pos.y += dist / n; u.aimP = Math.max(u.aimP, .35); if (!(u.bumpT > ctx.game.time)) { u.bumpT = ctx.game.time + .5; ctx.shake(.5); ctx.thud?.(.7); } } } // a tough one slides up the wall and over it
		const g2 = ctx.ground(u.pos);
		if (!u.air) u.pos.y = g2;
		else if (u.pos.y <= g2 + .05) {
			u.pos.y = g2;
			if (landing) { u.air = false; u.aimP = 0; ctx.toast(world.island && ctx.onLand(u.pos) ? '착륙! S를 계속 누르면 멈춰요' : '물 위에 내렸어요'); }
		}
		if (!u.air && !ctx.onLand(u.pos)) u.v *= Math.exp(-1.2 * dt);
		u.pos.y = Math.min(u.pos.y, 900);
		return f;
	}

	function heli(u, dt) {
		const D = u.D, inp = readInput(u, dt), ground = ctx.ground(u.pos), alt = u.pos.y - ground;
		u.rpm = clamp(u.rpm + (inp.up > 0 || u.air ? 1 : -.4) * dt / 1.1, 0, 1);
		const ready = u.rpm > .85, climb = ready ? inp.up * D.climb : u.air ? -4 : 0;
		// the touch stick turns with x and flies with y, a mouse or the right thumb points the nose
		if (u.air) turnBack(u, dt);
		inp.pitch = 0; const ap = clamp(u.aimP, -1.1, .5); steer(u, dt, inp, u.air ? D.turn : .001, .001, D.resp); u.aimP = ap;
		u.a += u.wa * dt;
		const f = new V3(Math.sin(u.a), 0, Math.cos(u.a)), top = u.boosting ? D.boost : D.max, want = u.air ? f.clone().multiplyScalar(inp.fwd * (inp.fwd < 0 ? top * .5 : top)) : new V3();
		const k = ease(!u.air ? 8 : inp.fwd ? 1.7 : 2.2, dt); // lets go = brakes into a hover
		u.vel.x = lerp(u.vel.x, want.x, k); u.vel.z = lerp(u.vel.z, want.z, k); u.vel.y = lerp(u.vel.y, climb, ease(4.5, dt));
		if (u.vel.y < 0) u.vel.y = Math.max(u.vel.y, -(2.5 + alt * 1.2)); // soft touchdown
		// slides along walls instead of bouncing off
		const n = Math.max(1, Math.ceil(u.vel.length() * dt / 3)); let hit = 0, roof = false;
		for (let i = 0; i < n; i++) for (const ax of ['x', 'z', 'y']) { const o = u.pos[ax], d = u.vel[ax] * dt / n; u.pos[ax] += d; if (d && ctx.hits(u.pos, 3)) { u.pos[ax] = o; if (ax === 'y' && d < 0) roof = true; hit = Math.max(hit, Math.abs(u.vel[ax])); u.vel[ax] = 0; } }
		if (hit > 20) ctx.shake(.5);
		const g2 = ctx.ground(u.pos);
		if (u.pos.y <= g2 + .02) { u.pos.y = g2; u.vel.y = Math.max(0, u.vel.y); u.air = false; } else if (roof && inp.up < 0) { if (u.air) ctx.toast('옥상에 착륙!'); u.air = false; } else if (u.pos.y > g2 + .25 && (u.air || inp.up > 0)) u.air = true;
		if (u.pos.y > 700) { u.pos.y = 700; u.vel.y = Math.min(0, u.vel.y); }
		const fv = u.vel.dot(f), air = u.air ? 1 : 0;
		u.pitch = lerp(u.pitch, air * clamp(-(inp.fwd * .22 + fv / D.max * .16), -.42, .3), ease(5, dt)); u.roll = lerp(u.roll, air * clamp(-u.wa / D.turn, -1, 1) * (.18 + .4 * clamp(Math.abs(fv) / D.max, 0, 1)), ease(5, dt));
		u.v = Math.hypot(u.vel.x, u.vel.z);
		return dirOf(u.a, u.pitch);
	}

	// ---------------------------------------------------------------- camera: looks at the aim point, the aircraft swings inside the picture
	const cs = { a: 0, p: 0, d: 0, h: 0, fov: 0 }, look = new V3();
	function view(dt, snap) {
		const u = ctx.game.ride, D = u.D, [dist, h] = D.cam, fast = clamp(u.v / D.boost, 0, 1), first = ctx.S.view === 'first';
		const ta = u.aimA, tp = clamp(D.kind === 'heli' ? u.aimP : u.air ? u.aimP : Math.min(u.aimP, .1) - .06, -1.35, 1.35);
		const k = snap ? 1 : ease(13, dt);
		cs.a += wrapA(ta - cs.a) * k; cs.p = lerp(cs.p, tp, k); cs.d = lerp(snap ? dist : cs.d, dist * (1 + fast * .12 + u.kick * .22), snap ? 1 : ease(4, dt));
		dirOf(cs.a, cs.p, look);
		const sight = ctx.sight(u); u.obj.visible = !first && !sight;
		if (sight) { // looking down from the belly at the point where a bomb would land
			camera.position.copy(u.pos); camera.position.y -= 1; look.copy(sight.p).sub(camera.position).normalize();
		} else if (first) {
			dirOf(u.a, u.pitch, camera.position).multiplyScalar(D.eye[1]).add(u.pos); camera.position.y += D.eye[0];
			look.lerp(dirOf(u.a, u.pitch), .5).normalize();
		} else {
			camera.position.copy(u.pos).addScaledVector(look, -cs.d); camera.position.y += h;
			camera.position.y = Math.max(camera.position.y, groundY(camera.position.x, camera.position.z) + 1);
		}
		const sh = (ctx.game.shake || 0) * .5 + u.kick * .06; if (sh > .01) camera.position.add(new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(sh));
		if (sight) camera.up.set(Math.sin(u.a), .001, Math.cos(u.a)); camera.lookAt(look.add(camera.position)); camera.up.set(0, 1, 0); if (!sight) camera.rotateZ(-u.roll * (first ? .85 : .16));
		cs.fov = snap ? ctx.S.fov : camera.fov; camera.fov = lerp(cs.fov, sight ? clamp(2 * Math.atan(75 / Math.max(60, sight.p.distanceTo(u.pos))) * 57.3, 16, 60) : Math.min(110, ctx.S.fov * (1 + fast * .1 + u.kick * .16)), ease(sight ? 9 : 6, dt)); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); // the marks below are placed with this frame's camera
		hud(u, sight);
	}
	// ---------------------------------------------------------------- aim ring (where you point) and nose mark (where the aircraft points)
	const box = document.getElementById('flyHud'), nose = document.getElementById('flyNose'), bar = document.getElementById('flyBoost'), np = new V3();
	function hud(u, sight) {
		if (box.hidden) box.hidden = false;
		if (u.D.plate) ctx.avionics.draw(u, sight); box.classList.toggle('sight', !!sight);
		np.copy(u.D.kind === 'heli' ? dirOf(u.a, cs.p) : dirOf(u.a, u.pitch)).multiplyScalar(600).add(camera.position).project(camera);
		const vis = np.z < 1 && Math.abs(np.x) < 1 && Math.abs(np.y) < 1; nose.hidden = !vis;
		if (vis) { nose.style.left = (np.x + 1) * 50 + '%'; nose.style.top = (1 - np.y) * 50 + '%'; }
		drawLock(locked);
		bar.style.width = Math.round(u.boost * 100) + '%'; bar.parentNode.classList.toggle('on', u.boosting);
	}
	const mark = document.getElementById('flyLock');
	let locked = null;
	const lock = t => { locked = t; };
	function drawLock(t) {
		if (t) np.copy(t.pos).setY(t.pos.y + 1).project(camera);
		mark.hidden = !t || np.z > 1; if (!mark.hidden) { mark.style.left = (np.x + 1) * 50 + '%'; mark.style.top = (1 - np.y) * 50 + '%'; }
	}
	function off(u) { box.hidden = true; ctx.avionics.off(); mark.hidden = true; locked = null; if (u) u.obj.visible = true; }

	// guns and missiles go where the ring is, as long as the nose is roughly there too
	function aimDir(u, f) { const a = dirOf(u.aimA, u.aimP); return a.angleTo(f) < .2 ? a : f.clone(); }
	const sound = u => u.D.kind === 'heli' ? { rpm: 34 + u.rpm * 26 + u.v * .15, cut: 260 + u.v * 6, gain: .02 + u.rpm * .06 } : { rpm: 50 + u.thr * 45 + u.v * .22 + u.kick * 30, cut: 350 + u.thr * 700 + u.kick * 900, gain: .04 + u.thr * .05 + u.kick * .03 };
	return { reset, plane, heli, view, off, lock, aimDir, sound };
}
