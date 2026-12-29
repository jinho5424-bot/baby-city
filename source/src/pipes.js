// Flames from the tailpipes of cars that crackle (V.pops): when the driver lifts off at high revs, or snatches the next gear, unburnt
// fuel goes off in the hot pipes. A handful of sprites, reused; nothing at all while no such car is near.
// While nitro burns (c.nosOn) every car has a steady jet from its pipes: blue-white at the root, orange at the tip (one instanced mesh for all).
// ctx: { scene, camera, tex, snd, cars(), player(), remotes(), lit(position, power), gas(p, v, power): a puff of cold gas }
import * as THREE from 'three';
const WHITE = new THREE.Color(2.4, 2.4, 2.4);
const JET = 13, CARS = 5, PIPES = 4, MAX = JET * CARS * PIPES + 180;
function createJets(scene) {
	const geo = new THREE.InstancedBufferGeometry(), quad = new THREE.PlaneGeometry(1, 1); geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.setAttribute('uv', quad.attributes.uv);
	const at = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), col = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); at.setUsage(THREE.DynamicDrawUsage); col.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('at', at); geo.setAttribute('col', col);
	const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
		vertexShader: 'attribute vec4 at, col; varying vec2 vUv; varying vec4 vCol; void main() { vUv = uv * 2. - 1.; vCol = col; float a = col.a * 6.28; vec2 p = position.xy * at.w; p = vec2(p.x * cos(a) - p.y * sin(a), p.x * sin(a) + p.y * cos(a)); vec4 m = viewMatrix * vec4(at.xyz, 1.); m.xy += p; gl_Position = projectionMatrix * m; }',
		fragmentShader: 'varying vec2 vUv; varying vec4 vCol; void main() { float r = length(vUv), a = atan(vUv.y, vUv.x); float e = 1. - smoothstep(.12, .82 + .16 * sin(a * 5. + vCol.a * 40.) , r); gl_FragColor = vec4(vCol.rgb * e * e, 1.); }' }));
	mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 3; mesh.name = 'nitro flames'; mesh.userData.skip = true; scene.add(mesh); let n = 0;
	return { mesh, begin() { n = 0; }, puff(p, size, r, g, b) { if (n >= MAX) return; at.setXYZW(n, p.x, p.y, p.z, size); col.setXYZW(n, r, g, b, Math.random()); n++; }, end() { geo.instanceCount = n; mesh.visible = n > 0; if (n) at.needsUpdate = col.needsUpdate = true; } };
}
const plain = V => V.bike ? [[.17, .36, -V.L * .46]] : [-.36, .36].map(x => [x * V.W / 1.86, .3, -V.L / 2 - .02]);
export function createPipes(ctx) {
	const jets = createJets(ctx.scene), heat = new WeakMap(), q0 = new THREE.Vector3(), d0 = new THREE.Vector3(), up = new THREE.Vector3();
	function jet(c, dt) { // k: how far the flame has come out
		let k = heat.get(c) || 0; const on = c.nosOn && !c.wrecked, was = k; k += ((on ? 1 : 0) - k) * (1 - Math.exp(-dt * (on ? 16 : 9))); heat.set(c, k); if (k < .03) return 0;
		const u = c.obj.userData, at = u.pipesAt || u.cabI?.pipes || plain(c.V), body = u.body, F = u.flame, volt = /전기/.test(c.V.name || ''), burst = on && was < .7 ? 1.5 : 1; body.updateWorldMatrix(true, false); d0.set(0, .03, -1).transformDirection(body.matrixWorld);
		const len = (.95 + Math.random() * .35) * k * burst * (c.V.bike ? .7 : 1), fat = (at.length > 2 ? .24 : .32) * (c.V.bike ? .7 : 1);
		for (let j = 0; j < Math.min(PIPES, at.length); j++) for (let i = 0; i < JET; i++) {
			const t = i / (JET - 1), w = Math.sin(performance.now() * .05 + i * 1.7 + j) * .025 * t; q0.set(...at[j]).applyMatrix4(body.matrixWorld).addScaledVector(d0, .04 + t * len); up.set(w, w * .7 + t * t * .06, -w); q0.add(up);
			const s = fat * (1 - t * .72) * (.85 + Math.random() * .3) * (i ? 1 : 1.25), knot = .75 + .5 * Math.cos(t * 19); // bright knots, as in the jet of a rocket
			if (F) { const m = (1 - t) * 1.1 * knot; jets.puff(q0, s, F.r * m + (1 - t) * .8, F.g * m + (1 - t) * .8, F.b * m + (1 - t) * .8); }
			else if (volt) jets.puff(q0, s, .25 * (1 - t) * knot, 1.5 * (1 - t) * knot, 2.6 * (1 - t * .6) * knot);
			else { const h = Math.min(1, Math.max(0, (t - .22) / .3)); jets.puff(q0, s, (.45 * (1 - h) + 2.3 * h) * knot * (1 - t * .55), (.8 * (1 - h) + .72 * h) * knot * (1 - t * .6), (2.8 * (1 - h) + .12 * h) * knot * (1 - t * .5)); }
		}
		return k;
	}
	// the thrusters of a car that flies (skycar.js): c.jetD from below, c.jetB from the tail, 0 to 1
	const FEET = [[-.62, .2, 1.02], [.62, .2, 1.02], [-.62, .2, -1.02], [.62, .2, -1.02]];
	const p1 = new THREE.Vector3(), v1 = new THREE.Vector3();
	function gas(c, dt, far) { // the white clouds of it. Over the ground they roll away to all sides
		const n0 = (c.gasT || 0) + dt * (ctx.few ? 22 : 48) * (.4 + .6 * c.jetD) * (far ? .4 : 1); let n = Math.min(4, n0 | 0); c.gasT = n0 % 1; const body = c.obj.userData.body, vy = c.sky ? c.vy || 0 : 0; d0.set(0, -1, 0).transformDirection(body.matrixWorld);
		while (n-- > 0) {
			const a = FEET[Math.random() * 4 | 0], back = Math.random() * dt; p1.set(...a).applyMatrix4(body.matrixWorld).addScaledVector(d0, .35 + Math.random() * .5); p1.x -= c.vel.x * back; p1.z -= c.vel.y * back;
			v1.set(c.vel.x * .75, vy * .75, c.vel.y * .75).addScaledVector(d0, 9 + Math.random() * 5); const low = p1.y - ctx.ground(p1.x, p1.z);
			if (low < 2.6 && d0.y < -.5) { const w = Math.random() * 6.28, k = 5 + Math.random() * 4; v1.set(c.vel.x * .6 + Math.cos(w) * k, .3, c.vel.y * .6 + Math.sin(w) * k); p1.y -= Math.max(0, low - .25) * Math.random(); }
			else if (c.sky?.mode === 'wall') { p1.set(...a).applyMatrix4(body.matrixWorld); v1.set(Math.random() - .5, Math.random() - .5, Math.random() - .5); v1.addScaledVector(d0, -v1.dot(d0) - .15).normalize().multiplyScalar(5 + Math.random() * 3); v1.x += c.vel.x * .5; v1.y += vy * .5; v1.z += c.vel.y * .5; } // pressed against a wall it comes out at the sides
			ctx.gas(p1, v1, c.jetD);
		}
	}
	function thrust(c, dt) {
		const body = c.obj.userData.body; body.updateWorldMatrix(true, false);
		for (const [k, at, y, z] of [[c.jetD, FEET, -1, 0], [c.jetB, plain(c.V), 0, -1]]) if (k > .04) for (const a of at) {
			d0.set(0, y, z).transformDirection(body.matrixWorld); const len = k * ((y ? 1.6 : 1.15) + Math.random() * .4);
			for (let i = 0; i < 9; i++) { const t = i / 8, b = (.75 + .5 * Math.cos(t * 17)) * (.45 + k * .55); q0.set(...a).applyMatrix4(body.matrixWorld).addScaledVector(d0, .05 + t * len); jets.puff(q0, (.3 + k * (y ? .18 : .1)) * (1 - t * .7) * (.85 + Math.random() * .3), .25 * (1 - t) * b, 1.4 * (1 - t) * b, 2.6 * (1 - t * .6) * b); }
		}
		if (dt > 0 && c.jetD > .2 && ctx.gas) { const d = c.obj.position.distanceToSquared(ctx.camera.position); if (d < 14400) gas(c, dt, d > 2500); }
	}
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
			const me = ctx.player()?.car; let lit = 0, room = CARS; jets.begin();
			for (const list of [me ? [me] : [], ctx.cars(), ctx.remotes?.() || []]) for (const c of list) { if (!c?.obj || !room || c === me && list.length !== 1 || c.V.dev || c.V.light || !c.nosOn && !(heat.get(c) > .03) || c !== me && c.obj.position.distanceToSquared(ctx.camera.position) > 14400) continue; const k = jet(c, dt); room--; if (c === me) lit = k; }
			for (const list of [ctx.cars(), ctx.remotes?.() || []]) for (const c of list) if (c?.obj && !c.wrecked && (c.jetD > .04 || c.jetB > .04) && c.obj.position.distanceToSquared(ctx.camera.position) < 40000) thrust(c, dt);
			jets.end(); if (me) ctx.lit?.(lit > .05 ? q0.set(0, .45, -me.V.L / 2 - .9).applyMatrix4(me.obj.matrixWorld) : null, lit);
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
