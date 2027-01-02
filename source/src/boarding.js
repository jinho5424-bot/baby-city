// Getting into and out of cars, step by step: round the car to the door, door open, swing in, sit. Also keeps the player's body in the driver's seat.
// The walk is the player's own walk (main.js asks steer() where to go), so walls, people and other cars stop it like any other step.
// ctx: { clear(x, z, y, but) = nothing in the way there, player(), S, MO, AS, MD, groundY, board(c) = hand over the wheel, evict(c) = drag the driver out, onFoot(c, x, z) = place the player beside the car }
import * as MD from './models.js';
import { ridePose } from './light.js';
import { LOW } from './carpool.js';
import * as DOORS from './cardoors.js';
// where a hand closes round the handlebar (left side, in the fork's space), measured once from the bike's model
const barAt = new WeakMap(), BAR = [.3, 1, .4];
function gripOf(fork, b) {
	if (!fork) return BAR; if (barAt.has(fork)) return barAt.get(fork);
	const pts = []; for (const o of fork.children) { const q = o.isMesh && o.geometry.attributes.position; if (q) for (let i = 0; i < q.count; i++) { b.fromBufferAttribute(q, i).applyMatrix4(o.matrix); if (b.x > .24 && b.x < .32 && b.y > .8) pts.push([b.y, b.z]); } }
	const low = Math.min(...pts.map(v => v[0])), bar = pts.filter(v => v[0] < low + .05), g = bar.length ? [.28, low + .02, bar.reduce((n, v) => n + v[1], 0) / bar.length] : BAR;
	barAt.set(fork, g); return g;
}
export function createBoarding(ctx) {
	let run = null;
	const { MO } = ctx, V3 = ctx.V3, a = new V3(), b = new V3(), smooth = t => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); }, wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
	const T = { walk: .3, open: .32, sit: .62, out: .62 };
	const kick = c => c.V.light === 'kick', openT = c => c.V.light ? .01 : T.open, sitT = c => kick(c) ? .22 : T.sit; // nothing to open, and a scooter is just stepped onto
	const seatOf = c => { const u = c.obj.userData, s = u.seat || [.35, .6, 0]; return s; };
	const speed = c => c.vel ? c.vel.length() : Math.abs(c.vf || 0); // another player's car has no velocity of its own here
	// places in the car's own space
	const world = (c, x, y, z, out) => { const n = Math.sin(c.a), k = Math.cos(c.a); return out.set(c.pos.x + x * k + z * n, c.pos.y + y, c.pos.z - x * n + z * k); };
	const local = (c, p) => { const n = Math.sin(c.a), k = Math.cos(c.a), dx = p.x - c.pos.x, dz = p.z - c.pos.z; return [dx * k - dz * n, dx * n + dz * k]; };
	const door = (r, open) => DOORS.setDoor(r.c.obj.userData, r.key, open);
	const stand = (c, x, z, out) => { world(c, x, 0, z, out); out.y = ctx.groundY(out.x, out.z); return out; };
	const spot = (r, out) => stand(r.c, r.at[0], r.at[1], out);
	const stop = () => { if (run) door(run, 0); run = null; };
	const quit = () => { const r = run; if (!r) return; stop(); r.off?.(); };
	// the way round the car, as corners in its own space; way: 1 round the front, -1 round the back
	function round(c, from, at, way) {
		const X = c.V.W / 2 + .5, Z = c.V.L / 2 + .5, s = Math.sign(at[0]) || 1, [x, z] = from, out = [];
		if (x * s < c.V.W / 2 + .1) {
			if (Math.abs(z) < Z - .15) { if (Math.abs(x) < X) out.push([-s * X, z]); out.push([-s * X, way * Z]); }
			else if (Math.sign(z) !== way) out.push([-s * X, -way * Z], [-s * X, way * Z]);
			out.push([s * X, way * Z]);
		}
		out.push(at); return out;
	}
	const len = (from, w) => { let n = 0, p = from; for (const q of w) { n += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; } return n; };
	const free = (c, from, w) => { // every step of the way
		let p = from; const y = ctx.player().pos.y;
		for (const q of w) { const d = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.ceil(d / .35); for (let i = 1; i <= n; i++) { const t = i / n; stand(c, p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, b); if (Math.abs(b.y - y) > 1.2 || !ctx.clear(b.x, b.z, b.y, c)) return false; } p = q; }
		return true;
	};
	function route(c, at, not = 0) {
		const from = local(c, ctx.player().pos); let best = null;
		for (const way of [1, -1]) { if (way === not) continue; const w = round(c, from, at, way), n = len(from, w); if ((!best || n < best.n) && free(c, from, w)) best = { way, w, n }; }
		return best;
	}
	// from where the feet are to the open door
	function begin(r) {
		const p = ctx.player(); spot(r, a); const far = Math.hypot(a.x - p.pos.x, a.z - p.pos.z);
		r.kind = 'in'; r.t = 0; r.from = p.pos.clone(); r.yaw = p.yaw; r.walk = Math.max(r.walked ? .16 : T.walk, Math.min(.9, far / 4)); r.out = false; run = r; r.near?.();
		for (const t in p.guns) p.guns[t].visible = false;
	}
	// no way to that door: in on the side where one stands, and over to the seat
	function across(r) {
		const c = r.c, [x] = local(c, ctx.player().pos), s = Math.sign(x) || r.side; r.side = s; r.key = DOORS.doorOf(c.obj.userData, [s * Math.abs(r.seat[0] || .35), r.seat[1], r.seat[2]]); r.at = DOORS.besides(c.obj.userData, r.key, [s, 0, r.seat[2]]); begin(r);
	}
	return {
		get busy() { return !!run; },
		get walking() { return run?.kind === 'walk'; },
		cancel: quit,
		// o: a passenger's place { seat, done() = sits down, off() = changed his mind, near() = hand on the door }; without it the player takes the wheel
		enter(c, o = null) {
			const p = ctx.player(), u = c.obj.userData; if (run) return true;
			if (!MO.ready() || !p.model.userData.rig || speed(c) > 4) return false;
			let s = o?.seat || seatOf(c); const [lx] = local(c, p.pos), plain = c.V.bike || c.V.light, r = { c, seat: s, kind: 'walk', t: 0, stuck: 0, i: 0, last: p.pos.clone(), done: o?.done, off: o?.off, near: o?.near };
			r.key = plain ? null : DOORS.doorOf(u, s); r.side = c.V.bike ? 1 : plain ? Math.sign(lx) || 1 : r.key === 'S' ? -1 : Math.sign(s[0]) || 1;
			if (o?.nearest) { r.side = Math.sign(lx) || r.side; r.seat = s = [r.side * Math.abs(s[0] || .35), s[1], s[2]]; r.key = DOORS.doorOf(u, [r.side * Math.abs(s[0] || .35), s[1], s[2]]); if (r.key === 'S') r.side = -1; }
			r.at = plain ? [r.side * (c.V.W / 2 + .42), s[2] + .12] : DOORS.besides(u, r.key, [r.side, 0, s[2]]);
			spot(r, a); if (plain || Math.hypot(a.x - p.pos.x, a.z - p.pos.z) < .7) { begin(r); return true; }
			const w = route(c, r.at); if (!w) { across(r); return true; }
			r.w = w.w; r.way = w.way; run = r; DOORS.warm(u, r.key); return true;
		},
		// on the way to the door: where to walk now, as { x, z, run }; null when there is no walk. held: the player steers himself, which calls it off
		steer(dt, held) {
			const r = run; if (r?.kind !== 'walk') return null; const p = ctx.player(), c = r.c;
			if (!held) r.loose = true; // the key that brought him here may still be down
			if (held && r.loose || p.dead || p.fall > 0 || p.swim || c.wrecked || speed(c) > 4 || r.t > 9 || p.pos.distanceTo(c.pos) > c.V.L + 5) { quit(); return null; }
			r.t += dt; if (c.vel) c.hand = true; // whoever is at the wheel waits
			const at = r.w[r.i], end = r.i === r.w.length - 1; world(c, at[0], 0, at[1], b); const dx = b.x - p.pos.x, dz = b.z - p.pos.z, d = Math.hypot(dx, dz);
			if (d < (end ? .4 : .55)) { if (end) { r.walked = true; begin(r); return null; } r.i++; r.stuck = 0; return this.steer(0, false); }
			r.stuck = p.pos.distanceTo(r.last) < .8 * dt ? r.stuck + dt : Math.max(0, r.stuck - dt * 2); r.last.copy(p.pos);
			if (r.stuck > .45) { r.stuck = 0; const w = !r.again && route(c, r.at, r.way); if (w) { r.again = true; r.w = w.w; r.way = w.way; r.i = 0; return this.steer(0, false); } across(r); return null; }
			return { x: dx / d, z: dz / d, run: !end || d > 1.3 };
		},
		// from the seat to the ground beside the door; the player already belongs to the street again
		leave(c, from = null) {
			const p = ctx.player(); if (!MO.ready() || !p.model.userData.rig || c.V.bike) return;
			const s = from || seatOf(c), side = local(c, p.pos)[0] > 0 ? 1 : -1;
			run = { c, seat: s, side, key: c.V.light ? null : DOORS.doorOf(c.obj.userData, [side * Math.abs(s[0] || .35), s[1], s[2]]), t: 0, kind: 'out', from: p.pos.clone(), yaw: c.a };
			MO.act(p, { clip: 'situp', from: .05, to: 1.03, speed: .98 / T.out, full: 2, in: .001, out: .2 });
		},
		// true while the body is busy with the car
		update(dt) {
			if (!run || run.kind === 'walk') return false;
			const p = ctx.player(), r = run, c = r.c, s = r.seat; r.t += dt;
			if (p.dead || p.fall > 0 || c.wrecked || speed(c) > 7) { quit(); return false; }
			if (c.vel) c.hand = true; p.vel.set(0, 0, 0); p.onGround = true; p.aim = 0; p.k = 0; p.run = 0;
			const hip = .53, lift = kick(c) ? .17 : s[1] - hip + .02; // seat height against the recorded sitting move
			if (r.kind === 'in') {
				spot(r, a); const t1 = r.walk, t2 = t1 + openT(c), t3 = t2 + sitT(c), face = c.a - r.side * Math.PI / 2;
				if (r.t < t1) { const k = smooth(r.t / t1); p.pos.lerpVectors(r.from, a, k); p.yaw = r.yaw + wrap(face - r.yaw) * smooth(r.t / t1 * 1.2); }
				else if (r.t < t2) {
					const k = (r.t - t1) / openT(c); p.pos.copy(a); p.yaw = face + wrap(c.a - face) * smooth(k * 1.4 - .4); door(r, smooth(k));
					if (!r.out && (k > .3 || c.V.light)) { r.out = true; !r.done && ctx.evict(c, a, r.side); }
				} else {
					if (!r.sat) { r.sat = true; if (!r.out) { r.out = true; !r.done && ctx.evict(c, a, r.side); } if (!kick(c)) MO.act(p, { clip: 'sitdown', from: .1, to: 1.3, speed: 1.2 / T.sit, full: 2, in: .1, hold: true }); }
					const k = smooth((r.t - t2) / sitT(c)); world(c, s[0], lift, s[2] + (kick(c) ? 0 : .32), b); p.pos.lerpVectors(a, b, smooth(k * 1.15)); p.yaw = c.a;
					if (r.t >= t3) { const key = r.key; run = null; DOORS.swing(c.obj.userData, key, .6, true); MO.act(p, null); if (r.done) r.done(); else ctx.board(c); return true; }
				}
			} else {
				const k = r.t / T.out; if (k >= 1) { p.pos.copy(r.from); p.yaw = c.a; stop(); return false; }
				world(c, s[0], lift, s[2] + .32, b); p.pos.lerpVectors(b, r.from, smooth(k * 1.1)); p.yaw = c.a; door(r, Math.sin(Math.min(1, k * 1.1) * Math.PI));
			}
			const h = p.model.userData.head; h.visible = ctx.S.view !== 'first';
			p.pose({ grab: r.kind === 'in' && !c.V.light && r.t > r.walk * .6 && r.t < r.walk + T.open ? world(c, r.side * (c.V.W / 2 + .02), .92, s[2] - .1, b) : null, duck: c.V.light ? 0 : r.kind === 'in' ? smooth((r.t - r.walk - T.open) / .3) * .5 : Math.max(0, 1 - r.t / .4) * .5, side: r.side, car: true });
			return true;
		},
		// puts a body on an e-scooter or a bicycle; slot 1 stands behind the driver. c: a Car, or { obj, V, steerA }
		ride(c, h, slot = 0) {
			const u = c.obj.userData, R = ridePose(u, slot), fork = u.parts.fork; u.body.updateWorldMatrix(true, true);
			h.quaternion.setFromRotationMatrix(u.body.matrixWorld);
			if (!MO.ready()) { h.position.set(0, R.stand ? .18 : .1, R.hip[2]).applyMatrix4(u.body.matrixWorld); MD.poseHuman(h, { t: 0, k: 0, run: 0, aim: 0, sit: !R.stand }); if (R.stand) { const q = h.userData; for (const S of ['L', 'R']) { q['sh' + S].rotation.set(-.42, 0, S === 'L' ? .12 : -.12); q['el' + S].rotation.set(-.5, 0, 0); } } return; } // simple bodies on weak machines
			h.position.set(...R.hip).applyMatrix4(u.body.matrixWorld);
			const local = (o, q) => { b.set(...q); o.localToWorld(b); h.worldToLocal(b); return [b.x, b.y, b.z]; }; h.updateMatrixWorld();
			ctx.AS.seated(h, { grips: R.grips.map(q => local(R.turning ? fork : u.body, q)), feet: R.feet.map(q => local(u.body, q)), stand: R.stand, steer: c.steerA || 0, bike: true, up: c.wh });
		},
		// the driver one sees through the glass
		drive(c, show) {
			const p = ctx.player(), h = p.model, u = c.obj.userData; h.visible = show; if (!show) return;
			if (c.V.light) { for (const t in p.guns) p.guns[t].visible = false; h.userData.head.visible = true; this.ride(c, h); return; }
			// on a bike the hips sit on the saddle itself
			const s = c.V.bike ? [u.seat[0], u.seat[1] - .17 + (c.stance || 0) * .17, u.seat[2] + (c.stance || 0) * .06] : !c.V.real && c.V.model === 'hyper' ? [u.seat[0], u.seat[1] - LOW, u.seat[2]] : u.seat; u.body.updateWorldMatrix(true, false); h.quaternion.setFromRotationMatrix(u.body.matrixWorld); h.position.set(s[0], s[1], s[2]).applyMatrix4(u.body.matrixWorld);
			for (const t in p.guns) p.guns[t].visible = false; h.userData.head.visible = true;
			if (!MO.ready()) { h.translateY(-.42); MD.poseHuman(h, { t: 0, k: 0, run: 0, aim: 0, sit: true }); return; } // simple bodies on weak machines sit too, instead of standing through the roof
			let w = null; if (u.steerWheel) { u.steerWheel.getWorldPosition(a); w = h.worldToLocal(a); }
			let grips = null, foot = null;
			if (c.V.bike) { // hands on the bar, which turns with the fork; feet on the pegs, or the scooter's floor
				const fork = u.parts?.fork, g = u.grips || gripOf(fork, b); grips = [1, -1].map(k => { b.set(g[0] * k, g[1], g[2]); (fork || u.body).localToWorld(b); h.worldToLocal(b); return [b.x, b.y, b.z]; });
				foot = c.V.real === 'scooter' ? [.12, .4 - s[1], .36 - s[2]] : c.V.real === 'cruiser' ? [.2, .4 - s[1], .3 - s[2]] : [.17, .42 - s[1], -.12 - s[2]];
			}
			ctx.AS.seated(h, { grips, foot, wheel: w, steer: c.steerA || 0, bike: c.V.bike, up: c.wh });
		},
	};
}
