// 개발자 전용 차 (VEHICLES.devcar): see on() for when it is there. Nothing breaks it, it needs no fuel, it flies while jump is held,
// drives on water, and its horn throws everything around it away. The look is put on in makeVehicle(), so other players see it too.
import * as THREE from 'three';

const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TOP = 400, RISE = 60, SINK = 16, WAVE_R = 45, WAVE_WAIT = .4;
// on the road: 1,500 km/h, 3,000 with nitro, there in about two seconds, and tyres that never let go
const PULL = 240, NOS = 2, NOS_PULL = 600, STOP = 480, BACK = 45, SIDE = 600, EDGE = 6000, TURN = 2.6; // m/s² forwards, with nitro, braking; m/s backwards; m/s² sideways; rad/s

// ---------------------------------------------------------------- the look: dark shifting paint, neon that wanders through the colours
let paint = null; const neon = new THREE.MeshBasicMaterial({ toneMapped: false }), glows = new Set();
export function devPaint() { return paint ||= new THREE.MeshPhysicalMaterial({ color: 0x2c0f8c, metalness: .85, roughness: .24, clearcoat: 1, clearcoatRoughness: .03, iridescence: .45, iridescenceIOR: 1.6, iridescenceThicknessRange: [420, 420], envMapIntensity: 1.5 }); }
// did somebody on the way from a to b come within r of (x, z)? At this speed a checkpoint is passed between two frames
export function passed(a, b, x, z, r) {
	const dx = b.x - a.x, dz = b.z - a.z, l = dx * dx + dz * dz, t = l && l < 6400 ? clamp(((x - a.x) * dx + (z - a.z) * dz) / l, 0, 1) : 1; // a longer jump is a teleport
	return Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < r;
}
export const DEV_KIT = { spoiler: 3, lip: 2, skirt: 2, diff: 1, exhaust: 2, glow: 4 };
export function dress(g, kit) { // kit: the parts of DEV_KIT, already built
	const u = g.userData, { L, W } = u.V, parts = new THREE.Group(); parts.name = 'dev'; if (kit) { parts.add(kit); kit.traverse(o => { if (o.isMesh && o.material.alphaMap) { o.scale.setScalar(1.25); u.devGlow = o.material; } }); }
	const bar = (w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), neon); m.position.set(x, y, z); parts.add(m); };
	for (const s of [-1, 1]) bar(.03, .025, 1.7, s * (W / 2 + .035), .245, .02); // along the sills
	bar(W * .62, .02, .03, 0, 1.355, -L / 2 + .17); // on the big wing
	u.body.add(parts); if (u.devGlow) { glows.add(u.devGlow); g.addEventListener('removed', () => glows.delete(u.devGlow)); g.addEventListener('added', () => glows.add(u.devGlow)); }
}

// c: { S, scene, player(), cars, npcs, online, floorAt(x, z, y), toss(o, isCar, v), friendly, keys, flame, smoke, tone, thud, shake, glow, drop(), fix(car), makeCar(x, z, a), toast }
export function createDevCar(c) {
	const { S } = c, on = () => !!(S.admin && S.superDev), find = () => c.cars.find(q => q.V.dev);
	let hue = .75, waitT = 0, fixT = 0;

	// one of them at a time: calling it again brings it over, as new
	function summon() {
		find()?.remove(); const p = c.player(), a = p.camYaw, q = c.makeCar(p.pos.x + Math.sin(a) * 6, p.pos.z + Math.cos(a) * 6, a);
		q.hand = true; q.pos.y = Math.max(0, c.floorAt(q.pos.x, q.pos.z, p.pos.y + .5)); q.air = q.pos.y > 1; q.sync(); return q;
	}

	// from Car.update, after it has moved: its height. True while it is off the road, then the road has no say
	function lift(q, ground, dt) {
		q.vy ||= 0; const mine = q === c.player().car, up = mine && !q.ap && c.keys.has(' '), floor = c.floorAt(q.pos.x, q.pos.z, q.pos.y);
		if (!q.air && !up) { fold(q, 0, dt); q.vy = 0; return false; }
		if (!q.air) { q.air = true; q.vy = 5; c.tone(140, .5, 'sawtooth', .05); }
		const cruise = mine && q.throttle > 0 && Math.abs(q.vf) > 12, want = up ? (q.pos.y > TOP ? 0 : RISE) : cruise ? 0 : -SINK; // on the gas it keeps its height, off the gas it comes down
		q.vy += (want - q.vy) * (1 - Math.exp(-(up ? 2.6 : 2) * dt));
		q.pos.y += q.vy * dt; q.pitch = clamp(-q.vy * .012, -.3, .12);
		if (q.pos.y <= floor && q.vy <= 0) { q.pos.y = floor; if (q.vy < -5) { c.thud(.35); c.shake(.15); } q.vy = 0; if (floor < ground + .6) q.air = false; } // on a roof it stays "in the air"
		fold(q, q.pos.y > floor + .7 ? 1 : 0, dt);
		return q.air;
	}
	function edge(q) { // the rooms and the open space lie further out
		if (q.pos.x > 11000) return false; const x = clamp(q.pos.x, -EDGE, EDGE), z = clamp(q.pos.z, -EDGE, EDGE); if (x === q.pos.x && z === q.pos.z) return false;
		q.pos.x = x; q.pos.z = z; q.vel.set(0, 0); if (!(q.edgeT > performance.now())) { q.edgeT = performance.now() + 5000; c.toast('여기부터는 바다뿐이에요 · 차를 돌리세요'); } return true;
	}
	// the handbrake: straight on it only brakes; with the wheel turned the tail comes round while the car keeps going where it went.
	// Let go and the tyres pull it back in line. True while it slides
	function slideOn(q, dt) {
		const pull = q.hand && q.gear !== 'P', s = q.vel.length(); if (q.air || s < 4 || !pull && !q.drift) { q.drift = 0; return false; }
		if (!q.drift) { if (Math.abs(q.steer) < .15) return false; q.drift = 1; }
		const f = q.fwd, dir = Math.atan2(q.vel.x, q.vel.y), off = Math.atan2(Math.sin(q.a - dir), Math.cos(q.a - dir)), gas = q.gear === 'D' ? q.throttle : 0; // off: how far the nose points away from the way it goes
		q.steerA += (q.steer * .5 - q.steerA) * (1 - Math.exp(-14 * dt));
		q.turn = (q.turn || 0) + (q.steer * (pull ? 3.2 : 2) * (q.steer * off < 0 ? Math.max(0, 1 - (off / 1.3) ** 4) : 1) - (q.turn || 0)) * (1 - Math.exp(-9 * dt)); q.a -= q.turn * dt;
		const bite = pull ? .9 : 3.5, d2 = dir + off * (1 - Math.exp(-bite * dt)), lose = (q.brakeIn ? STOP * .5 : pull ? 14 : 5) + s * (pull ? .22 : .08) * (1 - gas * .6), s2 = Math.max(0, s - lose * dt);
		q.vel.set(Math.sin(d2) * s2, Math.cos(d2) * s2); q.pos.x += q.vel.x * dt; q.pos.z += q.vel.y * dt; edge(q);
		const n = q.fwd; q.vf = q.vel.dot(n); q.slip = Math.atan2(-q.vel.x * n.y + q.vel.y * n.x, Math.max(Math.abs(q.vf), .1)); q.yawV = 0; q.skid = q.gearN = q.rough = undefined; q.lastVf = q.vf; q.axS = -2; q.latA = clamp(q.turn * 3, -6, 6);
		if (!pull && Math.abs(off) < .07) q.drift = 0; else c.mark(q);
		return true;
	}
	// the player's hands on the wheel, instead of the ordinary car physics: it goes exactly where the nose points, wet or dry
	function drive(q, dt) {
		const f = q.fwd, side = Math.abs(q.vel.x * -f.y + q.vel.y * f.x), top = q.V.speed * (q.nosOn ? NOS : 1), gas = q.gear === 'D' || q.gear === 'R' ? q.throttle : 0, br = q.brakeIn || 0;
		if (slideOn(q, dt)) return;
		let v = q.vel.dot(f); const v0 = v, to = (goal, k) => { v += clamp(goal - v, -k * dt, k * dt); };
		if (br > 0) to(0, STOP * br); else if (q.hand && q.gear !== 'P') to(0, 170); else if (gas > 0) to(q.gear === 'R' ? -BACK : top, v > top ? 160 : (q.nosOn ? NOS_PULL : PULL) * gas); else to(0, q.gear === 'P' ? STOP : 9);
		const s = Math.abs(v), rate = Math.min(TURN, s / 4.5, SIDE / Math.max(s, 1)); // turning circle of 4.5 m when slow, 60 g when fast
		q.steerA += (q.steer * .55 / (1 + s * .02) - q.steerA) * (1 - Math.exp(-18 * dt));
		q.turn = (q.turn || 0) + (q.steer * rate * Math.sign(v) - (q.turn || 0)) * (1 - Math.exp(-16 * dt)); if (s < .3) q.turn = 0;
		q.a -= q.turn * dt;
		const n = q.fwd, slide = side > .05 ? (q.vel.x * -f.y + q.vel.y * f.x) * Math.exp(-40 * dt) : 0; // a knock from the side is gone at once
		q.vel.set(n.x * v - n.y * slide, n.y * v + n.x * slide); q.pos.x += q.vel.x * dt; q.pos.z += q.vel.y * dt;
		if (edge(q)) v = 0;
		q.vf = v; q.slip = 0; q.drift = 0; q.yawV = 0; q.skid = q.gearN = q.rough = undefined; q.lastVf = v;
		q.axS = clamp((v - v0) / Math.max(dt, 1e-3) * .05, -6, 8); q.latA = clamp(q.turn * v * .03, -5, 5); // the body stays flat
	}
	function fold(q, to, dt) { // the wheels turn flat and blow downwards
		const k = q.foldK = (q.foldK || 0) + (to - (q.foldK || 0)) * (1 - Math.exp(-6 * dt)); if (k < .002 && !to) { if (q.folded) { q.folded = false; for (const w of q.obj.userData.wheels) w.pivot.rotation.z = 0; } return; }
		q.folded = true; for (const w of q.obj.userData.wheels) w.pivot.rotation.z = Math.sign(w.pivot.position.x) * k * 1.45;
		if (k > .5 && q.camD < 120 && rand() < dt * 45) for (const w of q.obj.userData.wheels) { const e = w.pivot.getWorldPosition(new V3()); e.y -= .15; c.flame(e, .45, .16, new V3(q.vel.x * .8, -6, q.vel.y * .8), 0x9a7dff); }
	}

	// the horn: a ring that throws cars, people and other players away from the car
	const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 72).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); ring.visible = false; c.scene.add(ring); let ringT = 9;
	function show(p) { ring.position.copy(p).setY(p.y + .5); ringT = 0; ring.visible = true; c.glow(p, 0x9a6dff, 400); }
	function wave(q) {
		if (waitT > 0 || !on()) return; waitT = WAVE_WAIT; c.drop();
		show(q.pos); c.thud(1); c.shake(.5); c.tone(70, .5, 'sawtooth', .12); c.tone(520, .25, 'sine', .06);
		const away = (p, k) => { const v = p.clone().sub(q.pos).setY(0), d = v.length(), f = 1 - d / WAVE_R * .6; if (d < .1) v.set(1, 0, 0); return v.normalize().multiplyScalar(22 * k * f).setY(13 * k * f); };
		const near = p => Math.hypot(p.x - q.pos.x, p.z - q.pos.z) < WAVE_R && Math.abs(p.y - q.pos.y) < 9;
		for (const o of [...c.cars]) if (o !== q && !o.fly && near(o.pos)) c.toss(o, true, away(o.pos, .9));
		for (const n of [...c.npcs]) if (!n.dead && !n.fly && near(n.pos)) c.toss(n, false, away(n.pos, 1));
		if (c.online.on) { for (const r of c.online.remotes()) if (!r.s?.d && !c.friendly(r) && near(r.pos)) { const v = away(r.pos, 1.3); c.online.runOver(r, 60, new THREE.Vector2(v.x, v.z)); } c.online.emit({ t: 'xw', p: [q.pos.x, q.pos.y, q.pos.z].map(v => Math.round(v * 10) / 10) }); }
	}

	return {
		summon, lift, wave, drive, floorAt: c.floorAt,
		// fast enough to jump through a wall in one frame: it moves in shorter steps
		steps: (q, dt) => Math.min(24, Math.max(1, Math.ceil(q.vel.length() * dt / 2))),
		update(dt) {
			waitT -= dt; const q = find(); hue = (hue + dt * .06) % 1;
			neon.color.setHSL(hue, 1, .6).multiplyScalar(2.2); for (const m of glows) m.color.setHSL((hue + .12) % 1, 1, .55);
			if (ringT < .6) { ringT += dt; const k = Math.min(1, ringT / .6); ring.scale.setScalar(2 + (WAVE_R - 2) * (1 - (1 - k) ** 2)); ring.material.opacity = .9 * (1 - k); ring.material.color.setHSL(hue, 1, .65); if (k === 1) ring.visible = false; }
			if (!q) return;
			q.V0 ||= q.V; q.V = q.ap ? (q.VA ||= { ...q.V0, speed: 150, acc: 55, brake: 60, grip: 14 }) : q.V0; // the autopilot plans its corners with ordinary numbers
			if (!on()) { q.remove(); return; } // developer mode is off: the car goes too
			q.health = 100; q.damage = 0; q.fuel = 80; q.nos = 1; q.dryWarn = q.lowWarn = false;
			if ((fixT -= dt) <= 0) { fixT = 1; c.fix(q); }
		},
		onEvent(m) { if (m.t !== 'xw') return false; const p = Array.isArray(m.p) ? m.p.map(Number) : []; if (p.length === 3 && p.every(Number.isFinite)) { const v = new V3(...p); if (v.distanceTo(c.camera.position) < 200) { show(v); c.thud(.8); } } return true; },
	};
}
