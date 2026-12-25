// 개발자 전용 아이템: see on() for who can use them. Nuke, lightning gun, gravity gun, giant toy hammer, jet pack.
// The guns are ordinary entries of WEAPONS with dev: true; what they do is here.
import * as THREE from 'three';
import * as MD from './models.js';
import { wearOnBack } from './armor.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0);
const BOLTS = 160, NUKE_R = 600, NUKE_TIME = 4.5, CLOUD_TIME = 22, BIG = 5; // the cloud is drawn BIG times the size it was designed at
const r1 = v => Math.round(v * 10) / 10, arr = p => [r1(p.x), r1(p.y), r1(p.z)];
const vec = a => { const q = Array.isArray(a) && a.length === 3 ? a.map(Number) : []; return q.length === 3 && q.every(Number.isFinite) ? new V3(...q) : null; };
const rand = Math.random, RING = new THREE.RingGeometry(.93, 1, 128).rotateX(-Math.PI / 2);

export function createDevItems(c) {
	// c: { S, scene, camera, cars, npcs, game, keys, mouse, player(), weapon(), online, shootRay, aimRay, muzzle, groundY, floorY, blastFx, hurtPlayer, killNPC, blood, friendly, attack(), flame, smoke, glow(p, col), spark, tone, thud, boom, shake(v), toast }
	// also: wreck(car, quiet), breakAt(p, r), blast
	const { S } = c, on = () => !!(S.admin && S.superDev);

	// ---------------------------------------------------------------- lightning: thin glowing rods, all in one instanced mesh
	let bolts = null; const segs = []; let segI = 0;
	const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
	function rod(a, b, w, life) {
		if (!bolts) {
			bolts = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 3.2, 6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }), BOLTS);
			bolts.frustumCulled = false; for (let i = 0; i < BOLTS; i++) bolts.setMatrixAt(i, ZERO); c.scene.add(bolts);
		}
		const d = b.clone().sub(a), l = d.length(); if (l < .01) return;
		const i = segI = (segI + 1) % BOLTS; bolts.setMatrixAt(i, M4.compose(a.clone().addScaledVector(d, .5), Q.setFromUnitVectors(UP, d.divideScalar(l)), new V3(w, l, w))); segs[i] = life; bolts.instanceMatrix.needsUpdate = true; bolts.visible = true;
	}
	function bolt(a, b, w = .03, life = .13) {
		const n = Math.max(3, Math.min(12, Math.round(a.distanceTo(b) / 3))), k = a.distanceTo(b) / n * .22; let q = a;
		for (let i = 1; i <= n; i++) { const e = a.clone().lerp(b, i / n); if (i < n) e.add(new V3(rand() - .5, rand() - .5, rand() - .5).multiplyScalar(k * 2)); rod(q, e, w, life); if (i < n && rand() < .3) rod(e, e.clone().add(new V3(rand() - .5, rand() - .5, rand() - .5).multiplyScalar(k * 4)), w * .5, life * .7); q = e; }
	}
	function boltTick(dt) {
		if (!bolts?.visible) return; let live = false;
		for (let i = 0; i < BOLTS; i++) if (segs[i] > 0) { if ((segs[i] -= dt) <= 0) { bolts.setMatrixAt(i, ZERO); bolts.instanceMatrix.needsUpdate = true; } else live = true; }
		bolts.visible = live;
	}
	function zap(w) {
		const { o, d } = c.aimRay(), a = c.muzzle(), h = c.shootRay(o, d, w.range), at = o.clone().addScaledVector(d, Math.min(h.t, w.range)), path = [a, at];
		let from = at, people = 0; const done = new Set(), hurt = n => { done.add(n); if (n.foe) { c.hitFoe(n, w.dmg); return; } n.hp -= w.dmg; c.spark(n.pos.clone().setY(n.pos.y + 1.2), new V3(0, 3, 0), 0x9fe0ff); c.knock(n, c.aimRay().d, 4); if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); } people++; };
		const chest = n => n.pos.clone().setY(n.pos.y + 1.1);
		if (h.kind === 'npc') hurt(h.npc);
		if (h.kind === 'car' && h.car) shock(h.car, w.dmg * .6);
		if (h.kind === 'remote' && !c.friendly(h.remote)) c.online.hit(h.remote, w.dmg * .5, h.rcar);
		bolt(a, at, .035);
		// jumps on to whoever stands closest, up to six times
		for (let i = 0; i < 6; i++) {
			let best = null, bd = 13;
			for (const n of c.npcs) { if (n.dead || done.has(n) || !n.model.visible) continue; const q = n.pos.distanceTo(from); if (q < bd) { bd = q; best = n; } }
			if (!best) break;
			const e = chest(best); bolt(from, e, .024); hurt(best); from = e; path.push(e);
		}
		if (people) c.game.hitMark = .15;
		c.glow(at, 0x60c8ff); c.tone(90 + rand() * 60, .12, 'sawtooth', .07); c.tone(1800 + rand() * 1500, .05, 'square', .025);
		if (c.online.on) c.online.emit({ t: 'xz', q: path.map(arr) });
	}
	function shock(k, d) { if (k.wrecked) return; k.health = Math.max(0, k.health - d); k.shotByPlayer = true; for (let i = 0; i < 6; i++) c.spark(k.pos.clone().add(new V3(rand() - .5, 1, rand() - .5)), new V3(rand() - .5, rand(), rand() - .5).multiplyScalar(6), 0x9fe0ff); }

	// ---------------------------------------------------------------- things in the air: held by the gravity gun, or on their way down
	const air = []; let held = null; // { o: car or citizen, car, v, spin, rx, rz }
	const entry = o => air.find(e => e.o === o);
	function lift(o, car, v = new V3()) {
		let e = entry(o); if (e) { e.v.copy(v); return e; }
		e = { o, car, v: v.clone(), rx: 0, rz: 0, spin: new V3((rand() - .5) * 4, (rand() - .5) * 3, (rand() - .5) * 4), t: 0 };
		o.fly = true; if (car) { if (o.ai) o.ai.mode = 'idle'; o.vel.set(0, 0); } else { o.fall = 0; o.onGround = false; o.hostile = 0; }
		air.push(e); return e;
	}
	const canLift = (o, car) => car ? !o.modeCar && !o.wrecked : !o.mob && !o.dead;
	function hold(w) {
		if (held) return;
		const { o, d } = c.aimRay(), h = c.shootRay(o, d, w.range), q = h.kind === 'npc' ? h.npc : h.kind === 'car' ? h.car : null;
		if (!q || !canLift(q, h.kind === 'car')) return;
		held = lift(q, h.kind === 'car'); held.held = true; c.attack(); c.tone(180, .3, 'sine', .08);
	}
	function letGo(speed) {
		if (!held) return; const e = held; held = null; e.held = false; e.t = 0;
		if (speed) { e.v.copy(c.aimRay().d).multiplyScalar(speed); e.v.y += 4; c.tone(420, .18, 'sawtooth', .07); c.shake(.3); }
	}
	function land(e, speed) {
		const o = e.o; air.splice(air.indexOf(e), 1); if (held === e) held = null; o.fly = false;
		if (e.car) {
			o.a = o.obj.rotation.y; o.vel.set(e.v.x * .4, e.v.z * .4); o.sync(0);
			if (speed > 11) { o.shotByPlayer = !o.owned; o.health = 0; for (const n of c.npcs) if (!n.dead && !n.fly && n.pos.distanceTo(o.pos) < 4) { n.hp -= 150; if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); } } } // main.js blows it up
			else { c.thud(.8); if (o.ai) o.ai.mode = 'traffic'; }
		} else {
			o.pos.y = c.groundY(o.pos.x, o.pos.z); o.onGround = true; o.tilt = 0; o.hp -= speed * 5; c.knock(o, e.v, Math.min(10, speed * .5)); c.thud(.7); c.blood(o.pos.clone().setY(o.pos.y + .4), 5);
			if (o.hp <= 0) { o.fallDir = 1; c.killNPC(o); } else o.flee = 8;
		}
	}
	function airTick(dt) {
		if (held) {
			const e = held, p = c.player(), w = c.weapon();
			if (!on() || w.beam !== 'gravity' || p.dead || p.car || c.game.inside || !c.cars.includes(e.o) && !c.npcs.includes(e.o)) letGo(0);
			else if (!c.mouse.left) letGo(48);
			else {
				const { d } = c.aimRay(), at = p.pos.clone().add(new V3(0, 1.6, 0)).addScaledVector(d, e.car ? 9 : 6); at.y = Math.max(at.y, c.groundY(at.x, at.z) + (e.car ? .5 : .3));
				e.o.pos.lerp(at, 1 - Math.exp(-9 * dt)); e.v.set(0, 0, 0);
				const mid = e.o.pos.clone().setY(e.o.pos.y + (e.car ? .8 : .6)); if (rand() < dt * 40) bolt(c.muzzle(), mid, .018, .07);
			}
		}
		for (const e of [...air]) {
			const o = e.o; if (!c.cars.includes(o) && !c.npcs.includes(o)) { o.fly = false; o.onGround = true; air.splice(air.indexOf(e), 1); if (held === e) held = null; continue; }
			e.t += dt;
			if (!e.held) {
				e.v.y -= 15 * dt; const len = e.v.length() * dt, dir = e.v.clone().normalize(), half = e.car ? o.V.W / 2 : .3, mid = o.pos.clone().setY(o.pos.y + (e.car ? .7 : .5));
				const t = c.wall(mid, dir, len + half); // houses and walls only: people and cars are brushed aside
				const speed = e.v.length();
				if (t < len + half && dir.y > -.8) { o.pos.addScaledVector(dir, Math.max(0, t - half)); if (e.car) { land(e, speed); continue; } e.v.x *= -.3; e.v.z *= -.3; }
				else o.pos.addScaledVector(e.v, dt);
				const g = c.groundY(o.pos.x, o.pos.z); if (o.pos.y <= g && e.v.y < 0) { o.pos.y = g; land(e, speed); continue; }
				if (e.t > 12) { o.pos.y = g; land(e, 20); continue; }
			}
			const k = e.held ? .35 : 1; e.rx += e.spin.x * dt * k; e.rz += e.spin.z * dt * k;
			if (e.car) { o.a += e.spin.y * dt * k; o.sync(dt); o.obj.rotation.set(e.rx, o.a, e.rz); }
			else { o.tilt = e.rx; o.yaw += e.spin.y * dt * k; }
		}
	}

	// ---------------------------------------------------------------- toy hammer: everything in front goes up
	function smash(w, f) {
		const p = c.player(); let n = 0; c.tone(1250, .07, 'square', .09); setTimeout(() => c.tone(760, .12, 'square', .07), 70);
		const reach = (q, r) => { const dx = q.x - p.pos.x, dz = q.z - p.pos.z, d = Math.hypot(dx, dz); return Math.abs(q.y - p.pos.y) < 2.5 && d < r && (d < 1 || (dx * f.x + dz * f.z) / d > .35); };
		const up = k => new V3(f.x * 16 * k, 15 * k, f.z * 16 * k);
		for (const o of c.npcs) if (!o.dead && reach(o.pos, w.range)) { n++; if (canLift(o, false)) lift(o, false, up(.9 + rand() * .3)); else { o.hp -= w.dmg; if (o.hp <= 0) c.killNPC(o); } }
		for (const o of c.cars) if (o !== p.car && canLift(o, true) && reach(o.pos, w.range + o.V.L / 2)) { n++; lift(o, true, up(.85)); }
		if (c.online.on) for (const r of c.online.remotes()) if (!r.s?.d && !c.friendly(r) && reach(r.pos, w.range + .5)) { n++; c.online.runOver(r, 90, new THREE.Vector2(f.x * 30, f.z * 30)); }
		if (n) { c.shake(.35); c.thud(1); c.game.hitMark = .15; }
		return true;
	}

	// ---------------------------------------------------------------- nuke: a wave that runs outwards, so a street full of cars doesn't blow up in one frame
	const waves = [];
	// the mushroom: one set of big soft puffs that rises, rolls outwards at the top, cools from orange to brown and fades
	function makeCloud(p) {
		const mat = () => new THREE.SpriteMaterial({ map: c.puffTex, transparent: true, depthWrite: false, fog: false }), M = [mat(), mat(), mat()], g = new THREE.Group(), list = [];
		const add = (kind, n, f) => { for (let i = 0; i < n; i++) { const s = new THREE.Sprite(M[kind]); g.add(s); list.push({ s, kind, ...f(i, n) }); } };
		const few = c.touch() ? .55 : 1; // big sprites one behind the other are what a phone is slow at
		add(0, Math.round(34 * few), (i, n) => ({ a: i / n * 6.283 * 2 + rand() * .3, ring: .55 + rand() * .5, roll: rand() * 6.28, size: 15 + rand() * 8 }));
		add(1, Math.round(12 * few), () => ({ a: rand() * 6.28, ring: rand() * .4, roll: rand() * 6.28, size: 17 + rand() * 6 })); // glowing heart of the cap
		add(2, Math.round(20 * few), (i, n) => ({ a: rand() * 6.28, y: (i + rand()) / n, size: 9 + rand() * 5 }));
		g.position.copy(p); g.scale.setScalar(BIG); c.scene.add(g);
		// the wave itself: a ring of light that runs over the ground
		const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.7, .8), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false })); ring.position.copy(p).setY(p.y + 2.5); c.scene.add(ring);
		const hot = new THREE.Color(1, .42, .1), cold = new THREE.Color(.2, .165, .14), stem = new THREE.Color(.26, .2, .16);
		return {
			set(t) {
				const w = Math.min(1, t / NUKE_TIME); ring.visible = w < 1; ring.scale.set(w * NUKE_R, 1, w * NUKE_R); ring.material.opacity = .9 * (1 - w) ** .7;
				const grow = 1 - Math.exp(-t / 1.5), h = 6 + 46 * grow, R = 5 + 17 * (1 - Math.exp(-t / 2.4)), cool = Math.min(1, t / 6), fade = Math.min(1, (CLOUD_TIME - t) / 7);
				M[0].color.copy(hot).lerp(cold, Math.sqrt(cool)); M[1].color.setRGB(2.4, 1.1, .3).lerp(cold, cool); M[2].color.copy(hot).lerp(stem, Math.sqrt(cool)); M[0].opacity = .9 * fade; M[1].opacity = .8 * fade * (1 - cool * .5); M[2].opacity = .85 * fade;
				for (const q of list) {
					const z = q.size * (.35 + .65 * grow) * (1 + t * .03);
					if (q.kind === 2) { const w = 3 + 5 * Math.pow(Math.abs(q.y - .45) * 1.6, 2); q.s.position.set(Math.cos(q.a + t * .3) * w, q.y * h * .92, Math.sin(q.a + t * .3) * w); }
					else { const ro = q.roll - t * .9, r = R * q.ring + Math.cos(ro) * R * .3; q.s.position.set(Math.cos(q.a) * r, h + Math.sin(ro) * R * .28 + (q.kind ? 2 : 0), Math.sin(q.a) * r); }
					q.s.scale.setScalar(z);
				}
			},
			free() { ring.removeFromParent(); ring.material.dispose(); g.removeFromParent(); M.forEach(m => m.dispose()); },
		};
	}
	// the whole screen goes white for a moment; weaker the further away
	let flashEl = null, flashT = -9;
	function flash(k) {
		if (c.game.time - flashT < 2.5) return; flashT = c.game.time; // one after the other must not turn into a strobe light
		if (!flashEl) { flashEl = document.createElement('div'); flashEl.style.cssText = 'position:fixed;inset:0;background:#fff6e2;pointer-events:none;opacity:0;z-index:4'; document.body.append(flashEl); }
		flashEl.getAnimations().forEach(a => a.cancel()); flashEl.animate([{ opacity: k }, { opacity: k * .8, offset: .15 }, { opacity: 0 }], { duration: 1600, easing: 'ease-out' });
	}
	function mushroom(p) {
		const live = waves.filter(W => W.cloud); if (live.length >= (c.touch() ? 1 : 3)) { live[0].cloud.free(); live[0].cloud = null; } // the oldest cloud makes room, its wave runs on
		const d = p.distanceTo(c.camera.position); waves.push({ p, t: 0, r: 0, puff: 0, cloud: makeCloud(p), far: d }); if (waves.filter(W => W.t < 1).length <= (c.touch() ? 1 : 2)) c.blastFx(p, 40); c.shake(1); flash(Math.max(.12, Math.min(.95, 1.1 - d / 1800)));
	}
	function nuke(p, w) {
		mushroom(p); Object.assign(waves[waves.length - 1], { w, hit: new Set(), n: 0 });
		if (c.online.on) c.online.emit({ t: 'xn', p: arr(p) });
	}
	function waveTick(dt) {
		let cars = 0; // for all waves together
		for (const W of [...waves]) {
			W.t += dt; W.r = Math.min(1, W.t / NUKE_TIME) * NUKE_R;
			if (W.t > (W.cloud ? CLOUD_TIME : NUKE_TIME + 1.5)) { W.cloud?.free(); waves.splice(waves.indexOf(W), 1); continue; }
			W.cloud?.set(W.t);
			if (W.cloud && W.t < 4) { c.glow(W.p.clone().setY(W.p.y + 8), 0xffa050, 900 * (1 - W.t / 4)); if (c.camera.position.distanceTo(W.p) < W.r + 500) c.shake(.55 * (1 - W.t / 4)); }
			if (W.cloud && !W.passed && W.far < NUKE_R * 1.6 && W.r >= Math.min(W.far, NUKE_R)) { W.passed = true; c.shake(1); c.boom(1); c.thud(1); } // when the wave gets here
			if (W.cloud && W.t < NUKE_TIME && (W.puff -= dt) <= 0 && Math.abs(W.p.distanceTo(c.camera.position) - W.r) < 140) { W.puff = .06; for (let i = 0; i < (c.touch() ? 2 : 5); i++) { const to = Math.atan2(c.camera.position.z - W.p.z, c.camera.position.x - W.p.x), b = to + (rand() - .5) * Math.min(6.28, 160 / Math.max(W.r, 20)), q = W.p.clone().add(new V3(Math.cos(b) * W.r, 0, Math.sin(b) * W.r)); q.y = c.groundY(q.x, q.z) + 1.5; c.smoke(q, 0x8a7d6c, 9, 1.6); } } // dust, only where it can be seen
			if (!W.hit || W.t > NUKE_TIME + 1.5) continue;
			const power = d => W.w.dmg * Math.max(.12, 1 - d / NUKE_R), new_ = (o, q) => { if (W.hit.has(o)) return false; const d = q.distanceTo(W.p); if (d > W.r) return false; W.hit.add(o); return true; };
			for (const n of c.npcs) if (!n.dead && new_(n, n.pos)) { n.hp -= power(n.pos.distanceTo(W.p)); if (n.pos.distanceTo(c.camera.position) < 150) c.knock(n, n.pos.clone().sub(W.p), 12); if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); } else n.flee = 8; }
			// one car a frame, and only every eighth with the full fireball: hundreds of them would stop the picture. Your own cars are left alone
			for (const o of c.cars) if (cars < 1 && !o.wrecked && !o.owned && !o.V.dev && !o.V.light && o !== c.player().car && new_(o, o.pos)) { cars++; o.shotByPlayer = true; c.wreck(o, W.n++ % 8 > 0 || o.pos.distanceTo(c.camera.position) > 200); }
			// whoever fired it stands in its shelter: at this size there would be no getting away from it
			for (const f of c.foes()) if (new_(f, f.pos)) c.hitFoe(f, W.w.dmg);
			if (c.game.heli && !W.heli && c.game.heli.pos.distanceTo(W.p) < W.r) { W.heli = true; c.game.heli.hp -= W.w.dmg; }
			if (c.online.on) for (const r of c.online.remotes()) if (!r.s?.d && !c.friendly(r) && new_(r.id, r.pos)) c.online.hit(r, power(r.pos.distanceTo(W.p)) * .5, !!r.car);
		}
	}

	// ---------------------------------------------------------------- satellite laser: a column of light from the sky that burns whatever the crosshair touches
	const LASER_R = 9, SKY = 700; let las = null; const beams = new Map(); // player id ('me' for your own) -> { p, to, on, t }
	const beamMat = (r, g, b, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false });
	function beamMesh() {
		las ||= { core: beamMat(5, 4.6, 6, .95), glow: beamMat(1.5, .5, 3.2, .4), rim: beamMat(2.4, .9, 5, .85), cyl: new THREE.CylinderGeometry(1, 1, SKY, 20, 1, true).translate(0, SKY / 2, 0), ring: new THREE.RingGeometry(.8, 1, 48).rotateX(-Math.PI / 2) };
		const g = new THREE.Group(), add = (geo, m, r) => { const k = new THREE.Mesh(geo, m); k.scale.set(r, 1, r); k.frustumCulled = false; g.add(k); return k; };
		add(las.cyl, las.core, 1.1); add(las.cyl, las.glow, 3); g.userData.ring = add(las.ring, las.rim, LASER_R); g.userData.ring.position.y = .4; c.scene.add(g); return g;
	}
	function beamAt(id, p) { let b = beams.get(id); if (!b) { if (beams.size > 4) return null; beams.set(id, b = { p: p.clone(), to: p.clone(), m: beamMesh(), k: 0, burnT: 0, sayT: 0, own: id === 'me' }); c.tone(60, .7, 'sawtooth', .12); c.tone(1900, .4, 'sine', .05); } b.to.copy(p); b.live = .3; return b; }
	function laser(w) {
		const { o, d } = c.aimRay(), h = c.shootRay(o, d, w.range); if (h.t >= w.range) return; // pointing at the sky
		const b = beamAt('me', o.clone().addScaledVector(d, h.t)); if (b) b.w = w;
	}
	function beamTick(dt) {
		for (const [id, b] of beams) {
			b.live -= dt; b.k = Math.max(0, Math.min(1, b.k + (b.live > 0 ? dt * 5 : -dt * 4)));
			if (b.live <= 0 && b.k <= 0) { b.m.removeFromParent(); beams.delete(id); continue; }
			b.p.lerp(b.to, 1 - Math.exp(-7 * dt)); if (b.p.distanceTo(b.to) > 120) b.p.copy(b.to);
			b.m.position.copy(b.p); const q = b.k * (.9 + rand() * .2), r = b.m.userData.ring; b.m.children[0].scale.set(1.1 * q, 1, 1.1 * q); b.m.children[1].scale.set(3 * q, 1, 3 * q); r.scale.setScalar(LASER_R * (.5 + .5 * ((performance.now() / 260) % 1)) * b.k);
			if (b.live <= 0) continue;
			c.glow(b.p, 0xb070ff, 500); if (b.p.distanceTo(c.camera.position) < 250) { c.shake(.22); if (rand() < dt * 30) c.flame(b.p.clone().add(new V3((rand() - .5) * 5, .5, (rand() - .5) * 5)), 2.4, .5, new V3((rand() - .5) * 3, 5, (rand() - .5) * 3), 0xb48cff); if (rand() < dt * 9) c.smoke(b.p.clone().add(new V3((rand() - .5) * 6, 1, (rand() - .5) * 6)), 0x1a1620, 3, 1.8); if (rand() < dt * 12) c.tone(70 + rand() * 25, .14, 'sawtooth', .06); }
			if (!b.own) continue;
			if ((b.sayT -= dt) <= 0) { b.sayT = .12; if (c.online.on) c.online.emit({ t: 'xo', p: arr(b.to) }); }
			if ((b.burnT -= dt) > 0) continue; b.burnT = .15; const near = o => Math.hypot(o.x - b.p.x, o.z - b.p.z) < LASER_R && o.y - b.p.y < SKY && o.y - b.p.y > -6; let hit = false; c.attack();
			for (const n of c.npcs) if (!n.dead && near(n.pos)) { n.hp -= b.w.dmg; hit = true; if (n.hp <= 0) { n.fallDir = 1; c.knock(n, n.pos.clone().sub(b.p), 9); c.killNPC(n); } }
			for (const o of c.cars) if (!o.wrecked && o !== c.player().car && near(o.pos)) { o.health = Math.max(0, o.health - b.w.dmg); o.shotByPlayer = true; hit = true; }
			for (const f of c.foes()) if (near(f.pos) || Math.hypot(f.pos.x - b.p.x, f.pos.z - b.p.z) < f.r) { c.hitFoe(f, b.w.dmg); hit = true; }
			if (c.game.heli && near(c.game.heli.pos)) { c.game.heli.hp -= b.w.dmg; hit = true; }
			if (c.online.on) for (const r of c.online.remotes()) if (!r.s?.d && !c.friendly(r) && near(r.pos)) { c.online.hit(r, b.w.dmg * .2, !!r.car); hit = true; }
			c.breakAt(b.p, LASER_R); if (hit) c.game.hitMark = .15;
		}
	}

	// ---------------------------------------------------------------- black hole: pulls everything in for a few seconds, then bursts
	const holes = [], HOLE_R = 55, HOLE_T = 6; let hk = null;
	function holeMesh() {
		if (!hk) {
			const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d'); g.translate(128, 128);
			for (let i = 0; i < 900; i++) { const r = 44 + rand() ** 1.6 * 80, a = rand() * 6.283, k = 1 - (r - 44) / 84; g.strokeStyle = `rgba(${190 + 65 * k | 0},${110 + 120 * k * k | 0},255,${.05 + .3 * k})`; g.lineWidth = .8 + rand() * 1.8; g.beginPath(); g.arc(0, 0, r, a, a + .3 + rand() * 1.1); g.stroke(); }
			const T = new THREE.CanvasTexture(cv); T.colorSpace = THREE.SRGBColorSpace;
			hk = { ball: new THREE.SphereGeometry(1, 32, 20), black: new THREE.MeshBasicMaterial({ color: 0, fog: false }), disc: new THREE.PlaneGeometry(6.6, 6.6).rotateX(-Math.PI / 2), light: new THREE.MeshBasicMaterial({ map: T, color: new THREE.Color(2.6, 2, 3.4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true, toneMapped: false, fog: false }), halo: new THREE.SpriteMaterial({ map: c.puffTex, color: new THREE.Color(.9, .35, 2.2), transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }) };
		}
		const g = new THREE.Group(), halo = new THREE.Sprite(hk.halo), disc = new THREE.Mesh(hk.disc, hk.light), rim = new THREE.Mesh(hk.disc, hk.light); halo.scale.setScalar(8); rim.scale.setScalar(.72); g.add(halo, new THREE.Mesh(hk.ball, hk.black), disc, rim); g.userData = { disc, rim }; c.scene.add(g); return g;
	}
	function openHole(p, w) { if (holes.length > 2) closeHole(holes[0]); holes.push({ p: p.clone().setY(Math.max(p.y, c.groundY(p.x, p.z)) + 7), t: 0, w, m: holeMesh(), got: new Set(), hitT: 0 }); c.tone(48, 2.5, 'sine', .16); c.tone(300, .8, 'sine', .06); }
	function hole(p, w) { openHole(p, w); if (c.online.on) c.online.emit({ t: 'xh', p: arr(p) }); }
	function closeHole(H) {
		holes.splice(holes.indexOf(H), 1); H.m.removeFromParent();
		if (!H.w) return; // someone else's: their own game works out what it did
		for (const o of H.got) { const e = entry(o); if (!e) continue; e.v.copy(o.pos).sub(H.p).normalize().multiplyScalar(26).setY(12); if (e.car && !o.owned) { o.health = 0; o.shotByPlayer = true; } }
		c.blast(H.p.clone(), 26, H.w.dmg, true);
	}
	function holeTick(dt) {
		for (const H of [...holes]) {
			H.t += dt; const grow = Math.min(1, H.t / .5) * (H.t > HOLE_T - .35 ? Math.max(.05, (HOLE_T - H.t) / .35) : 1), { disc, rim } = H.m.userData;
			H.m.position.copy(H.p); H.m.scale.setScalar(2.4 * grow * (1 + Math.sin(H.t * 9) * .03)); disc.rotation.y -= dt * 3.4; disc.rotation.x = .28; rim.quaternion.copy(c.camera.quaternion).multiply(Q.setFromAxisAngle(new V3(1, 0, 0), Math.PI / 2)); 
			if (H.p.distanceTo(c.camera.position) < 90) c.shake(.12); c.glow(H.p, 0x8a50ff, 420); if (rand() < dt * 5) c.tone(40 + rand() * 20, .3, 'sine', .08);
			if (H.t > HOLE_T) { closeHole(H); continue; } if (!H.w) continue; c.attack();
			const most = c.touch() ? 14 : 30, near = q => q.distanceTo(H.p) < HOLE_R;
			for (const [l, car] of [[c.npcs, false], [c.cars, true]]) for (const o of l) { if (H.got.size >= most) break; if (H.got.has(o) || o === c.player().car || o === held?.o || car && (o.owned || o.V.dev) || !canLift(o, car) || !near(o.pos)) continue; lift(o, car, new V3(0, 3, 0)); H.got.add(o); }
			for (const o of H.got) {
				const e = entry(o); if (!e) { H.got.delete(o); continue; } e.t = 0; const to = H.p.clone().sub(o.pos), d = Math.max(.1, to.length()); to.divideScalar(d);
				if (!e.car && d < 3.2) { n_die(o); H.got.delete(o); continue; }
				const side = new V3(-to.z, 0, to.x), pull = 13 + 26 * (1 - d / HOLE_R), round = d < 12 ? 15 : 7; e.v.lerp(to.multiplyScalar(d < 6 && e.car ? 2 : pull).addScaledVector(side, round), 1 - Math.exp(-4 * dt)); e.v.y += 15 * dt; // against the fall in airTick
			}
			if ((H.hitT -= dt) <= 0) { H.hitT = .5; if (c.online.on) for (const r of c.online.remotes()) if (!r.s?.d && !c.friendly(r) && near(r.pos)) { const v = H.p.clone().sub(r.pos), d = v.length(); v.normalize().multiplyScalar(16); c.online.runOver(r, d < 10 ? H.w.dmg * .1 : 12, new THREE.Vector2(v.x, v.z)); } }
		}
	}
	const n_die = n => { const e = entry(n); if (e) air.splice(air.indexOf(e), 1); n.fly = false; n.tilt = 0; n.pos.y = c.groundY(n.pos.x, n.pos.z); n.onGround = true; n.hp = 0; n.fallDir = 1; c.killNPC(n); n.deadT = 1e3; n.model.visible = false; }; // swallowed: nothing is left lying there

	// ---------------------------------------------------------------- jet pack: hold jump
	let pack = null, jetT = 0; const nozzles = [];
	const jetting = () => on() && !!S.devJet && c.keys.has(' ');
	function jet(p, dt) { // from updatePlayerFoot, after gravity; true while it burns
		if (!jetting() || c.game.inside || c.game.fight) return false;
		p.vel.y = Math.min(p.pos.y > 280 ? 0 : 11, p.vel.y + 38 * dt); p.onGround = false; return true;
	}
	function packTick(dt) {
		const p = c.player(), show = on() && !!S.devJet && !p.car && !p.dead && !c.game.ride && !c.game.drone && !c.game.inside;
		if (!pack) {
			if (!show) return; const m = MD.mats(), body = new THREE.Group(); pack = new THREE.Group();
			for (const x of [-.09, .09]) {
				const t = new THREE.Mesh(new THREE.CapsuleGeometry(.07, .3, 6, 16), m.white); t.position.x = x; const n = new THREE.Mesh(new THREE.CylinderGeometry(.04, .065, .1, 16), m.gunBlack); n.position.set(x, -.26, 0);
				const s = new THREE.Mesh(new THREE.CylinderGeometry(.072, .072, .03, 16), m.toyYellow); s.position.set(x, .08, 0); body.add(t, n, s); nozzles.push(n);
			}
			const b = new THREE.Mesh(new THREE.BoxGeometry(.2, .24, .06), m.gunBlack); b.position.z = .045; body.add(b); body.position.set(0, -.04, -.058); pack.add(body); pack.traverse(o => { o.castShadow = true; });
		}
		pack.visible = show && S.view !== 'first'; if (!show) return;
		wearOnBack(p.model, pack); // hangs on the body's own chest, so it leans and turns with every movement
		if (!jetting()) return;
		if ((jetT -= dt) <= 0) {
			jetT = .03; pack.updateWorldMatrix(true, true);
			for (const n of nozzles) { const q = n.localToWorld(new V3(0, -.12, 0)), down = n.localToWorld(new V3(0, -1.12, -.4)).sub(q).normalize().multiplyScalar(5).add(p.vel); c.flame(q, .4, .16, down, 0xffb060); }
			if (rand() < .3) c.smoke(nozzles[0].getWorldPosition(new V3()).setY(p.pos.y + .6), 0x9a948a, .6, .9); if (rand() < .4) c.tone(70 + rand() * 40, .1, 'sawtooth', .025);
		}
	}

	return {
		// left button with one of the beam weapons
		use(w) { if (!on()) return; if (w.beam === 'zap') { c.attack(); zap(w); } else if (w.beam === 'orbital') laser(w); else hold(w); },
		smash, nuke, hole, jet, letGo,
		toss(o, car, v) { if (canLift(o, car)) lift(o, car, v); }, // devcar.js: the horn
		// the suit's particle chain (astrape.js): carries something at a place of its choosing, then throws it. free() gives what flies: { o, v }
		carry(o, car, at) { if (!canLift(o, car)) return false; const e = lift(o, car); if (e === held) return false; e.held = true; e.t = 0; e.v.set(0, 0, 0); o.pos.copy(at); return true; },
		free(o, v) { const e = entry(o); if (!e || e === held) return null; e.held = false; e.t = 0; e.v.copy(v); return e; },
		get busy() { return !!held; },
		update(dt) { holeTick(dt); airTick(dt); beamTick(dt); waveTick(dt); boltTick(dt); packTick(dt); },
		onEvent(m) {
			if (m.t === 'xz') { const q = Array.isArray(m.q) ? m.q.slice(0, 9).map(vec) : []; if (q.length > 1 && q.every(Boolean) && q[0].distanceTo(c.camera.position) < 300) { for (let i = 1; i < q.length; i++) if (q[i].distanceTo(q[i - 1]) < 200) bolt(q[i - 1], q[i], .03); c.glow(q[1], 0x60c8ff); } return true; }
			if (m.t === 'xn') { const p = vec(m.p); if (p && p.distanceTo(c.camera.position) < 4000 && waves.length < 16) mushroom(p); return true; }
			if (m.t === 'xo') { const p = vec(m.p); if (p && p.distanceTo(c.camera.position) < 2500) beamAt(String(m.i), p); return true; }
			if (m.t === 'xh') { const p = vec(m.p); if (p && p.distanceTo(c.camera.position) < 1500) openHole(p, null); return true; }
			return false;
		},
	};
}
