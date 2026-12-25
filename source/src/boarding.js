// Getting into and out of cars, step by step: to the door, door open, swing in, sit. Also keeps the player's body in the driver's seat.
// ctx: { player(), S, MO, AS, MD, groundY, board(c) = hand over the wheel, evict(c) = drag the driver out, onFoot(c, x, z) = place the player beside the car }
import * as MD from './models.js';
import { ridePose } from './light.js';
import { LOW } from './carpool.js';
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
	// places in the car's own space
	const world = (c, x, y, z, out) => { const n = Math.sin(c.a), k = Math.cos(c.a); return out.set(c.pos.x + x * k + z * n, c.pos.y + y, c.pos.z - x * n + z * k); };
	const door = (c, open) => { const u = c.obj.userData, d = u.parts?.door; if (!d) return; const W = d.userData.swing; if (W) { d.rotation.order = 'ZYX'; for (const [k, a] of W) d.rotation[k] = a * open; } /* doors that go up */ else d.rotation.y = -(u.doorSide || Math.sign(seatOf(c)[0]) || 1) * open * 1.1; };
	const spot = (c, side, out) => { world(c, side * (c.V.W / 2 + .42), 0, seatOf(c)[2] + .12, out); out.y = ctx.groundY(out.x, out.z); return out; };
	const stop = () => { if (run) door(run.c, 0); run = null; };
	return {
		get busy() { return !!run; },
		cancel: stop,
		enter(c) {
			const p = ctx.player(); if (run) return true;
			if (!MO.ready() || !p.model.userData.rig || c.vel.length() > 4) return false;
			const s = seatOf(c), own = Math.sign(s[0]) || 1, dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, lx = dx * Math.cos(c.a) - dz * Math.sin(c.a), side = c.V.bike ? 1 : Math.sign(lx) || own;
			spot(c, side, a); const far = Math.hypot(a.x - p.pos.x, a.z - p.pos.z);
			run = { c, side, own, t: 0, kind: 'in', from: p.pos.clone(), yaw: p.yaw, walk: Math.max(T.walk, Math.min(.9, far / 4)), out: false };
			for (const t in p.guns) p.guns[t].visible = false;
			return true;
		},
		// from the seat to the ground beside the door; the player already belongs to the street again
		leave(c) {
			const p = ctx.player(); if (!MO.ready() || !p.model.userData.rig || c.V.bike) return;
			const own = Math.sign(seatOf(c)[0]) || 1, side = ((p.pos.x - c.pos.x) * Math.cos(c.a) - (p.pos.z - c.pos.z) * Math.sin(c.a)) > 0 ? 1 : -1;
			run = { c, side, own, t: 0, kind: 'out', from: p.pos.clone(), yaw: c.a };
			MO.act(p, { clip: 'situp', from: .05, to: 1.03, speed: .98 / T.out, full: 2, in: .001, out: .2 });
		},
		// true while the body is busy with the car
		update(dt) {
			if (!run) return false;
			const p = ctx.player(), r = run, c = r.c, s = seatOf(c); r.t += dt;
			if (p.dead || p.fall > 0 || c.wrecked || c.vel.length() > 7) { stop(); return false; }
			c.hand = true; p.vel.set(0, 0, 0); p.onGround = true; p.aim = 0; p.k = 0; p.run = 0;
			const hip = .53, lift = kick(c) ? .17 : s[1] - hip + .02; // seat height against the recorded sitting move
			if (r.kind === 'in') {
				spot(c, r.side, a); const t1 = r.walk, t2 = t1 + openT(c), t3 = t2 + sitT(c), face = c.a - r.side * Math.PI / 2;
				if (r.t < t1) { const k = smooth(r.t / t1); p.pos.lerpVectors(r.from, a, k); p.yaw = r.yaw + wrap(face - r.yaw) * smooth(r.t / t1 * 1.2); }
				else if (r.t < t2) {
					const k = (r.t - t1) / openT(c); p.pos.copy(a); p.yaw = face + wrap(c.a - face) * smooth(k * 1.4 - .4); if (r.side === r.own) door(c, smooth(k));
					if (!r.out && (k > .3 || c.V.light)) { r.out = true; ctx.evict(c, a, r.side); }
				} else {
					if (!r.sat) { r.sat = true; if (!r.out) { r.out = true; ctx.evict(c, a, r.side); } if (!kick(c)) MO.act(p, { clip: 'sitdown', from: .1, to: 1.3, speed: 1.2 / T.sit, full: 2, in: .1, hold: true }); }
					const k = smooth((r.t - t2) / sitT(c)); world(c, s[0], lift, s[2] + (kick(c) ? 0 : .32), b); p.pos.lerpVectors(a, b, smooth(k * 1.15)); p.yaw = c.a;
					if (r.t >= t3) { stop(); MO.act(p, null); ctx.board(c); return true; }
				}
			} else {
				const k = r.t / T.out; if (k >= 1) { p.pos.copy(r.from); p.yaw = c.a; stop(); return false; }
				world(c, s[0], lift, s[2] + .32, b); p.pos.lerpVectors(b, r.from, smooth(k * 1.1)); p.yaw = c.a; if (r.side === r.own) door(c, Math.sin(Math.min(1, k * 1.1) * Math.PI));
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
			const s = c.V.bike ? [u.seat[0], u.seat[1] - .17, u.seat[2]] : c.V.model === 'hyper' || c.type === 'hyper' ? [u.seat[0], u.seat[1] - LOW, u.seat[2]] : u.seat; u.body.updateWorldMatrix(true, false); h.quaternion.setFromRotationMatrix(u.body.matrixWorld); h.position.set(s[0], s[1], s[2]).applyMatrix4(u.body.matrixWorld);
			for (const t in p.guns) p.guns[t].visible = false; h.userData.head.visible = true;
			if (!MO.ready()) { h.translateY(-.42); MD.poseHuman(h, { t: 0, k: 0, run: 0, aim: 0, sit: true }); return; } // simple bodies on weak machines sit too, instead of standing through the roof
			let w = null; if (u.steerWheel) { u.steerWheel.getWorldPosition(a); w = h.worldToLocal(a); }
			let grips = null, foot = null;
			if (c.V.bike) { // hands on the bar, which turns with the fork; feet on the pegs, or the scooter's floor
				const fork = u.parts?.fork, g = gripOf(fork, b); grips = [1, -1].map(k => { b.set(g[0] * k, g[1], g[2]); (fork || u.body).localToWorld(b); h.worldToLocal(b); return [b.x, b.y, b.z]; });
				foot = c.V.real === 'scooter' ? [.12, .4 - s[1], .36 - s[2]] : c.V.real === 'cruiser' ? [.2, .4 - s[1], .3 - s[2]] : [.17, .42 - s[1], -.12 - s[2]];
			}
			ctx.AS.seated(h, { grips, foot, wheel: w, steer: c.steerA || 0, bike: c.V.bike, up: c.wh });
		},
	};
}
