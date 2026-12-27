// Impact and destruction: the one file main.js talks to. Cars dent and lose their windows (dents.js), street props and shop windows
// break (breakables.js), bits fly (debris.js); recoil and hit feedback are here.
import * as THREE from 'three';
import * as DN from './dents.js';
import { createDebris } from './debris.js';
import { createBreakables } from './breakables.js';
import { createRuin } from './ruin.js';
import { massOf } from './drive.js';
import { groundY } from './world.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = THREE.MathUtils.clamp;
const _inv = new THREE.Matrix4();

export function createImpact({ scene, camera, mobile, cars, player, remotes = () => [], smoke, sfx, $, ruin: rc = {} }) {
	const hear = p => clamp(1 - p.distanceTo(camera.position) / 70, 0, 1);
	const sound = (kind, vol, p) => { const v = vol * hear(p); if (v < .02 || sfx.at?.(kind, p, vol)) return; if (kind === 'glass') sfx.glass(v); else if (kind === 'metal') sfx.metal(v); else sfx.thud(v * .7); };
	const fx = createDebris({ scene, groundY, mobile });
	const br = createBreakables({ scene, fx, mobile, smoke, sound, player });
	const ruin = createRuin({ scene, camera, mobile, fx, br, player, smoke, shake: v => sfx.shake(v), ...rc });
	let exact = 4;
	const worn = new Set(), MAXWORN = mobile ? 10 : 26;
	const bodyInv = c => { const b = c.obj.userData.body; b.updateWorldMatrix(true, false); return _inv.copy(b.matrixWorld).invert(); };
	const toWorld = (c, p) => p.clone().applyMatrix4(c.obj.userData.body.matrixWorld);
	function keep(c) {
		worn.delete(c); worn.add(c); // newest last
		if (worn.size > MAXWORN) for (const o of worn) { if (o === c || o === player().car || o.pos && o.pos.distanceTo(camera.position) < 60) continue; fix(o); break; }
	}
	function fix(c) { DN.repair(c); worn.delete(c); c.lightsOut = false; fx.holes.drop(t => t.car === c); fx.cracks.drop(t => t.car === c); }
	function shatter(c, zone, v = new V3()) {
		if (c.V?.plate && !c.wrecked) return false; // armoured glass cracks, but it stays in its frame
		const g = DN.breakGlass(c, zone); keep(c); if (!g) return false;
		fx.cracks.drop(t => t.car === c && t.zone === zone);
		const p = toWorld(c, g.p), a = c.a + ({ front: 0, rear: Math.PI, left: Math.PI / 2, right: -Math.PI / 2 })[zone] || 0, w = Math.sqrt(g.area);
		fx.shards(p, Math.sin(a), Math.cos(a), Math.min(1.5, w * 1.3), Math.min(.6, w * .6), v, 26); sound('glass', .9, p);
		return true;
	}
	const paintOf = c => c.obj.userData.bodyMat?.color?.getHex() ?? 0x888888;
	// v: closing speed, at/dir: where on the ground plan and which way the metal is pushed (world)
	function crash(c, v, at, dir, wide = 1) {
		if (!c.obj.visible || c.crashT > 0 || c.V.bike) return; c.crashT = .12;
		const M = bodyInv(c), p = new V3(at.x, c.pos.y + .55, at.z).applyMatrix4(M), d = new V3(dir.x, 0, dir.z).transformDirection(M);
		p.x = clamp(p.x, -c.V.W / 2, c.V.W / 2); p.z = clamp(p.z, -c.V.L / 2, c.V.L / 2);
		const depth = clamp((v - 3.5) * .013, .025, .3) * Math.sqrt(c.V.armorK || 1) * (c.V.plate ? .3 : 1); d.y = -.12; d.normalize();
		const fine = mobile ? .2 : .14, r = (.45 + depth * 1.5) * wide;
		DN.dent(c, p, d, depth, r, fine); keep(c);
		if (v > 7) for (let k = 0; k < (v > 15 ? 3 : 2); k++) { // sharper creases around the main dent, one of them buckling upwards
			const e = d.clone().add(new V3((rand() - .5) * .9, 0, (rand() - .5) * .9)); if (k === 1) e.set(d.x * .3, 1, d.z * .3);
			const q = p.clone().add(new V3((rand() - .5) * r * 1.5 * Math.abs(d.z), k === 1 ? .28 : (rand() - .3) * .35, (rand() - .5) * r * 1.5 * Math.abs(d.x))).addScaledVector(d, k === 1 ? .3 : 0); DN.dent(c, q, e, depth * .55, r * .5, fine * .7);
		}
		const W = toWorld(c, p), back = new V3(-dir.x, 0, -dir.z).multiplyScalar(Math.min(6, v * .25));
		if (v > (c.V.plate ? 18 : 6)) { const n = Math.min(12, v * .6 | 0); for (let k = 0; k < n; k++) { const s = .03 + rand() * rand() * .2; fx.board(W, back, 4.5, k % 2 ? paintOf(c) : 0x141518, s, .006, s * (.3 + rand() * .6)); } fx.chip(W, back, 4, 0x141518, n, .025); }
		const end = Math.abs(p.z) > c.V.L * .32, zone = end ? (p.z > 0 ? 'front' : 'rear') : p.x > 0 ? 'left' : 'right';
		if (end && p.z > 0 && v > (c.V.plate ? 30 : 9) && !c.lightsOut) { c.lightsOut = true; fx.shards(W, -dir.x, -dir.z, c.V.W * .8, .2, back, 14, 0xffffff); sound('glass', .5, W); }
		if (v > (end ? 15 : 9)) shatter(c, zone, new V3(c.vel?.x || 0, 1, c.vel?.y || 0).multiplyScalar(.5));
		if (v > 24) { shatter(c, 'left'); shatter(c, 'right'); }
	}

	// ---- recoil: the view climbs with every shot and settles back once the trigger is let go
	const R = { up: 0, side: 0, debt: 0, debtX: 0, since: 9, n: 0, roll: 0, seen: null, gx: 0, roll2: 0 };
	const recoil = {
		k: 1, side: 0,
		fire(w, aiming) {
			const a = w.recoil * (aiming ? .6 : 1) * (.9 + rand() * .3) * (w.auto ? 1 + Math.min(.5, R.n * .05) : 1.1);
			if (R.since > .35) R.n = 0; R.n++; R.since = 0;
			const s = (Math.sin(R.n * .8 + w.cap) * .55 + (rand() - .5) * .5) * a; // drifts left and right in a pattern you can learn
			R.up += a; R.side += s; R.debt += a * .62; R.debtX += s * .5; R.roll += (rand() < .5 ? -1 : 1) * Math.min(.02, a * .22);
			recoil.k = clamp(w.recoil / .05, .55, 2.6); recoil.side = (rand() - .5) * 2;
			camera.fov += Math.min(3.2, w.recoil * 24);
		},
		update(dt) {
			const p = player(); R.since += dt;
			if (R.seen != null && p.camPitch < R.seen) R.debt = Math.max(0, R.debt + p.camPitch - R.seen); // pulled down by hand: nothing left to settle
			const k = 1 - Math.exp(-30 * dt), u = R.up * k, s = R.side * k; R.up -= u; R.side -= s; p.camPitch += u; p.camYaw += s;
			if (R.since > .12) { const q = 1 - Math.exp(-7 * dt), b = R.debt * q, x = R.debtX * q; R.debt -= b; R.debtX -= x; p.camPitch -= b; p.camYaw -= x; }
			p.camPitch = clamp(p.camPitch, -1.35, 1.35); R.seen = p.camPitch; R.roll *= Math.exp(-11 * dt);
		},
		camera() { if (Math.abs(R.roll) > 1e-4) camera.rotateZ(R.roll); },
	};

	// ---- what the player sees when a shot lands, or when one lands on them
	const mark = $('hitX'), dirs = [...document.querySelectorAll('#hurtDir i')]; let di = 0, markT = 0, rank = 0;
	const RANK = { body: 1, car: 1, head: 2, kill: 3 };
	const feedback = {
		hit(kind) {
			const now = performance.now(); if (now - markT < 90 && RANK[kind] <= rank) return; markT = now; rank = RANK[kind];
			if (!mark) return; mark.className = kind;
			mark.animate([{ opacity: 1, transform: `scale(${kind === 'kill' ? 1.7 : 1.25})` }, { opacity: 1, transform: 'scale(1)', offset: .35 }, { opacity: 0, transform: 'scale(1)' }], { duration: kind === 'kill' ? 420 : 240, easing: 'ease-out' });
			sfx.tick(kind);
		},
		// red wedge pointing to where the shot came from
		from(pos) {
			const p = player(), e = dirs[di = (di + 1) % (dirs.length || 1)]; if (!e || !pos) return;
			const a = Math.atan2(pos.x - p.pos.x, pos.z - p.pos.z) - (p.car ? p.car.a : p.camYaw);
			e.animate([{ opacity: .95 }, { opacity: .8, offset: .5 }, { opacity: 0 }], { duration: 1100 }); e.style.transform = `rotate(${-a}rad)`;
			R.roll += Math.sin(a) * .03; p.camPitch += .012;
		},
	};

	return {
		fx, br, ruin, worn, recoil, feedback, crash, fix, shatter,
		isWorn: c => worn.has(c),
		// a bullet on a car. c needs only obj, so other players' cars work too
		shotCar(c, o, dir, dmg) {
			const u = c.obj?.userData; if (!u?.body) return null;
			const M = bodyInv(c), lo = o.clone().applyMatrix4(M), ld = dir.clone().transformDirection(M);
			const near = c.obj.position.distanceTo(camera.position) < 45 && !u.isFar && exact-- > 0; // a shotgun blast looks up the first few pellets only
			const g = near && DN.rayGlass(c, lo, ld), q = near && DN.rayPaint(c, lo, ld);
			if (g && (!q || g.t < q.t + .02)) {
				const z = g.zone; if (!c.wear) c.wear = null; keep(c);
				const n = (c.glassHits ||= {})[z] = (c.glassHits[z] || 0) + dmg / 25;
				if (n >= (z === 'front' || z === 'rear' ? 5 : 1.6)) { c.glassHits[z] = 0; shatter(c, z, dir.clone().multiplyScalar(2)); }
				else { const it = fx.cracks.add(g.p.clone().addScaledVector(g.n, .006), g.n, c.V?.plate ? .15 : .42, c); it.zone = z; if (!c.V?.plate) fx.shards(toWorld(c, g.p), -dir.x, -dir.z, .06, .06, new V3(), 4); sound('glass', .3, toWorld(c, g.p)); }
				return toWorld(c, g.p);
			}
			if (!q) return null;
			keep(c); fx.holes.add(q.p.clone().addScaledVector(q.n, .005), q.n, c.V?.plate ? .032 : .065, c); // on armour only a scratch
			if (dmg >= 25 && !c.V?.plate) DN.dent(c, q.p, ld, .012 + Math.min(.03, dmg * .0002), .13, .07);
			const W = toWorld(c, q.p); fx.chip(W, dir.clone().multiplyScalar(-1), 2, paintOf(c), 2, .025, 2); sound('metal', .3, W);
			return W;
		},
		bat(c, from, f, dmg, zone) { // a bat or pipe
			const p = from.clone().addScaledVector(f, 1.1).setY(c.pos.y + .8), M = bodyInv(c), l = p.clone().applyMatrix4(M); l.x = clamp(l.x, -c.V.W / 2, c.V.W / 2); l.z = clamp(l.z, -c.V.L / 2, c.V.L / 2);
			DN.dent(c, l, f.clone().transformDirection(M), .03 + dmg * .0006, .3, .1); keep(c); sound('metal', .7, p);
			const z = Math.abs(l.z) > c.V.L * .42 ? (l.z > 0 ? 'front' : 'rear') : l.x > 0 ? 'left' : 'right'; const n = (c.glassHits ||= {})[z] = (c.glassHits[z] || 0) + 1; if (n >= 2) { c.glassHits[z] = 0; shatter(c, z); }
			return toWorld(c, l);
		},
		explode(c) { // the burnt-out shell
			if (c.V.bike) return;
			for (const z of ['front', 'rear', 'left', 'right', 'top']) shatter(c, z, new V3(0, 3, 0));
			const L = c.V.L / 2, W = c.V.W / 2, H = c.V.H;
			for (const [x, y, z, dx, dy, dz] of [[W, H * .5, L * .2, 1, .3, 0], [-W, H * .5, -L * .2, -1, .3, 0], [0, H * .62, L * .65, 0, 1, .2], [.2, H, -L * .1, 0, -1, 0], [-W * .6, H * .5, -L, .3, 0, 1]]) DN.dent(c, new V3(x, y, z), new V3(dx, dy, dz), .13 + rand() * .1, .75, mobile ? .24 : .17);
			c.lightsOut = true; keep(c);
			for (let i = 0; i < 12; i++) fx.board(c.pos.clone().add(new V3(0, 1, 0)), new V3(0, 5, 0), 13, i % 3 ? 0x17181a : paintOf(c), .12 + rand() * .4, .02, .1 + rand() * .25, 14);
			br.blast(c.pos.clone().setY(c.pos.y + 1), 7); ruin.blast(c.pos.clone().setY(c.pos.y + .8), 5);
		},
		blast(p, r) {
			br.blast(p, r); ruin.blast(p, r);
			for (const c of cars) { if (c.wrecked || c.V.bike || !c.obj.visible) continue; const d = c.pos.distanceTo(p); if (d > r) continue; const dir = c.pos.clone().sub(p).setY(0).normalize(); c.crashT = 0; crash(c, 26 * (1 - d / r) + 6, c.pos.clone().addScaledVector(dir, -c.V.W / 2), dir, 1.3); }
		},
		// bullet on the world. Returns true when it needs no ordinary wall hole
		shotWorld(p, n, dir, dmg) {
			const q = br.propAt(p); if (q) { br.shot(q, p, dir, dmg); return true; }
			if (Math.abs(n.y) < .5 && br.shotGlass(p, n, dir, dmg)) return true;
			fx.chip(p, n.clone().multiplyScalar(1.6), 2.2, p.y < .2 ? 0x55534f : 0xb5aea2, 4, .035, 3);
			return false;
		},
		// before a car is stopped by solid things
		car(c, dt) {
			c.crashT = Math.max(0, (c.crashT || 0) - dt);
			if (c.ai?.mode === 'traffic' && !(c.hitT > 0)) return; // calm traffic never clips the kerb furniture
			if (c.hitT > 0) c.hitT -= dt;
			if (c.pos.distanceTo(player().pos) > 160) return;
			br.car(c, dt, (p, x, z, sp) => {
				const l = Math.hypot(c.vel.x, c.vel.y) || 1, dir = { x: -c.vel.x / l, z: -c.vel.y / l }, at = { x: p.x, z: p.z };
				if (sp) { if (p.K.m > 100) { c.crash(sp * .32, at, dir, .6); if (c === player().car) sfx.shake(clamp(sp / 34, .2, .8)); } else if (sp > 7) crash(c, 5 + sp * .1, at, dir, .55); return; }
				const v = l; c.pos.x -= c.vel.x * dt * 1.5; c.pos.z -= c.vel.y * dt * 1.5; c.vel.multiplyScalar(-.2); if (v > 4) c.crash(v, at, dir, .6);
			});
		},
		// a car against something that stands: true when that gave way and the car goes on
		ram(c, s) {
			const v = c.vel.length(); if (v < 4 || c.ai?.mode === 'traffic' && !(c.hitT > 0) || c.V.light || c.V.bike && v < 25) return false;
			const q = br.ofSolid(s); if (!q) return ruin.ram(s, c, v);
			if (q.K.solid) return false; const heavy = Math.sqrt(massOf(c.V) / 1500); if (v * heavy < q.K.snap) return false;
			const l = v || 1, dir = { x: -c.vel.x / l, z: -c.vel.y / l }; br.snap(q, new V3(c.vel.x, 0, c.vel.y), v, clamp(.5, .1, q.K.h * .7));
			c.vel.multiplyScalar(1 - Math.min(.6, q.K.slow / heavy)); if (q.K.m > 60) { c.crash(v * .3 * Math.min(1, q.K.m / 300), { x: q.x, z: q.z }, dir, .6); if (c === player().car) sfx.shake(clamp(v / 40, .1, .7)); }
			return true;
		},
		update(dt) {
			br.update(dt); ruin.update(dt); DN.work(); exact = 4;
			for (const r of remotes()) if (r.car && r.pos.y < 2 && r.vel.length() > 3) { // other players' cars knock things over on this screen too
				const a = r.car.a; br.car({ pos: r.pos, vel: new THREE.Vector2(r.vel.x, r.vel.z), V: r.car.V, fwd: new THREE.Vector2(Math.sin(a), Math.cos(a)), vf: r.vel.x * Math.sin(a) + r.vel.z * Math.cos(a) }, dt, () => { });
			}
			for (const c of worn) { if (!c.obj.parent) { fix(c); continue; } if (c.wear) DN.syncWear(c); }
		},
		late(dt) { fx.update(dt); ruin.late(dt); }, // after everything has moved, so marks sit still on moving cars
	};
}
