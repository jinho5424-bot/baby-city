// Flames from the tailpipes of cars that crackle (V.pops): when the driver lifts off at high revs, or snatches the next gear, unburnt
// fuel goes off in the hot pipes. A handful of sprites, reused; nothing at all while no such car is near.
// ctx: { scene, camera, tex, snd, cars(), player() }
import * as THREE from 'three';
const WHITE = new THREE.Color(2.4, 2.4, 2.4);
export function createPipes(ctx) {
	const pool = [], state = new WeakMap(), p = new THREE.Vector3(), back = new THREE.Vector3(); let i = 0;
	function sprite() {
		if (pool.length < 18) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); s.visible = false; s.name = 'pipe flame'; s.userData.life = 0; ctx.scene.add(s); pool.push(s); return s; }
		return pool[i++ % pool.length];
	}
	function spurt(c, k) { // one crack: a blue root and an orange tongue behind every other pipe
		const u = c.obj.userData, at = u.pipesAt || u.cabI.pipes, body = u.body, F = u.flame; // F: the driver's own flame colour (carlooks.js)
		 body.updateWorldMatrix(true, false); back.set(0, .12, -1).transformDirection(body.matrixWorld);
		for (let j = 0; j < at.length; j++) {
			if (at.length > 2 && (j + c.popN) % 2) continue;
			for (let n = 0; n < 3; n++) {
				const s = sprite(); p.set(...at[j]).applyMatrix4(body.matrixWorld); s.position.copy(p).addScaledVector(back, .06 + n * .13 * k); s.scale.setScalar((.30 - n * .05) * (.8 + Math.random() * .5) * k);
				F ? s.material.color.copy(F).lerp(WHITE, n ? 0 : .35) : s.material.color.setRGB(...(n ? [2.2, 1.0 - n * .2, .25] : [.7, .9, 2.4])); s.material.rotation = Math.random() * 6; s.userData.life = s.userData.max = .05 + n * .022; s.userData.car = c; s.visible = true;
			}
		}
	}
	return {
		update(dt) {
			for (const s of pool) if (s.visible) { const u = s.userData; u.life -= dt; if (u.life <= 0) { s.visible = false; continue; } s.material.opacity = u.life / u.max; s.position.x += u.car.vel.x * dt; s.position.z += u.car.vel.y * dt; }
			const me = ctx.player()?.car;
			for (const c of ctx.cars()) {
				if (!(c.V.pops && c.obj.userData.cabI?.pipes || c.obj.userData.pipesAt) || c.wrecked || !c.driver && c !== me) continue;
				let q = state.get(c); if (!q) state.set(c, q = { th: 0, g: 0, left: 0, t: 0, rest: 0 });
				const th = c === me ? Math.max(0, c.throttle || 0) : c.thr || 0, v = Math.abs(c.vf), g = c.gearN || 0, near = c === me || c.pos.distanceToSquared(ctx.camera.position) < 2500; q.rest -= dt;
				const lift = q.th > .6 && th < .2 && v > 14, up = g > q.g && v > c.V.speed * .28 && th > .6; q.g = g;
				if (near && q.rest <= 0 && (lift || up && Math.random() < .55)) { q.left = up ? 1 : 3 + (Math.random() * 3 | 0); q.t = 0; q.rest = 1.1; ctx.snd.pop(c === me ? null : c.pos, up ? .55 : 1); }
				q.th = th > q.th ? th : Math.max(th, q.th - dt * 9); // a key is let go in one frame, a pad in a few
				if (q.left > 0 && (q.t -= dt) <= 0) { q.left--; q.t = .05 + Math.random() * .09; c.popN = (c.popN || 0) + 1; spurt(c, .8 + Math.random() * .6); }
			}
		},
		count: () => pool.filter(s => s.visible).length,
	};
}
