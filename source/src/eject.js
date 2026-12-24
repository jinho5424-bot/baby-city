// Leaving an aircraft in the air (v1.33): the seat shoots the pilot out, then free fall, then a parachute that can be steered.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const OPEN_AT = 110; // metres above ground where the parachute opens by itself

let geo = null;
const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, side: THREE.DoubleSide }), cord = new THREE.LineBasicMaterial({ color: 0xd8d8d0 });
export function makeChute() {
	if (!geo) {
		const N = 12, parts = [];
		for (let i = 0; i < N; i++) { // orange and white gores
			const g = new THREE.SphereGeometry(3.4, 4, 8, i / N * Math.PI * 2, Math.PI * 2 / N, .12, 1.25).toNonIndexed(), c = new THREE.Color(i % 2 ? 0xe8772a : 0xf2efe6), a = new Float32Array(g.attributes.position.count * 3);
			for (let k = 0; k < a.length; k += 3) { a[k] = c.r; a[k + 1] = c.g; a[k + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
		}
		const y = 3.4 * Math.cos(1.37), r = 3.4 * Math.sin(1.37), l = []; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; l.push(-Math.cos(a) * r, y + 4.6, Math.sin(a) * r, (i % 2 ? .18 : -.18), 1.45, 0); }
		geo = [mergeGeometries(parts).scale(1, .75, 1).translate(0, 4.6 + y * .25, 0), new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(l, 3))];
	}
	const g = new THREE.Group(), m = new THREE.Mesh(geo[0], cloth); m.castShadow = true; g.add(m, new THREE.LineSegments(geo[1], cord)); return g;
}

// ctx: craft.js context plus { floorY(x, z, y), onLand(p), fire(p) }
export function createEject(ctx) {
	let J = null; // the jump in progress
	function start(u, v, calm = false) { // calm: a jump, without the rocket seat
		const p = ctx.player(); J = { calm, t: calm ? .5 : 0, open: 0, chute: null };
		p.pos.copy(u.pos).add(new V3(0, 3.5, 0)); p.vel.copy(v).multiplyScalar(.35); p.vel.y = calm ? 0 : 20 + Math.max(0, v.y * .3); p.onGround = false; p.yaw = p.camYaw = u.a; p.camPitch = -.25; p.model.visible = true; ctx.camState.snap = true;
		if (!calm) { ctx.boom(.35); ctx.shake(.5); }
	}
	function end() { if (J?.chute) ctx.scene.remove(J.chute); J = null; }
	function step(dt) {
		const p = ctx.player(), K = ctx.keys, ts = ctx.touchState, stick = (ctx.isTouch || ts.stickId === 'pad') && ts.stickId != null; J.t += dt;
		const fw = stick ? -ts.my : (K.has('w') ? 1 : 0) - (K.has('s') ? 1 : 0), st = stick ? ts.mx : (K.has('d') ? 1 : 0) - (K.has('a') ? 1 : 0), a = p.camYaw;
		const floor = ctx.floorY(p.pos.x, p.pos.z, p.pos.y), alt = p.pos.y - floor;
		if (J.t < .5) ctx.fire(p.pos.clone().add(new V3(0, -.6, 0))); // rocket seat
		if (!J.chute && J.t > .5 && (ctx.pressed.has(' ') || alt < OPEN_AT && p.vel.y < 4)) { J.chute = makeChute(); J.chute.scale.setScalar(.1); ctx.scene.add(J.chute); if (!ctx.foley('chute')) ctx.thud(.7); }
		if (J.chute) J.open = Math.min(1, J.open + dt / .7);
		const top = J.calm ? (J.chute ? 17 : 26) : J.chute ? 11 : 16, k = 1 - Math.exp(-(J.chute ? 1.6 * J.open + .2 : .5) * dt);
		p.vel.x = lerp(p.vel.x, (Math.sin(a) * fw - Math.cos(a) * st) * top, k); p.vel.z = lerp(p.vel.z, (Math.cos(a) * fw + Math.sin(a) * st) * top, k);
		p.vel.y = Math.max(p.vel.y - 16 * dt, -52); if (J.open) p.vel.y = lerp(p.vel.y, alt < 12 ? -4.5 : -7.5, 1 - Math.exp(-3.5 * J.open * dt));
		const y0 = p.pos.y; p.pos.addScaledVector(p.vel, dt); p.collide();
		const f = ctx.floorY(p.pos.x, p.pos.z, y0), down = p.pos.y <= f;
		p.yaw = J.chute || Math.hypot(p.vel.x, p.vel.z) < 2 ? p.camYaw : Math.atan2(p.vel.x, p.vel.z); p.k = p.run = p.aim = 0; p.onGround = down; p.pose({ pitch: 0 }); p.model.visible = true; p.model.userData.head.visible = ctx.S.view !== 'first'; p.vm.group.visible = false;
		if (J.chute) { const s = .1 + .9 * J.open; J.chute.scale.set(s, .4 + .6 * J.open, s); J.chute.position.copy(p.pos); J.chute.rotation.set(clamp((Math.cos(a) * p.vel.z + Math.sin(a) * p.vel.x) * .012, -.2, .2), a, Math.sin(J.t * 1.3) * .05, 'YXZ'); }
		if (!down) return;
		p.pos.y = f; p.vel.set(0, 0, 0); const wet = !ctx.onLand(p.pos); if (!wet || !ctx.foley('splash')) ctx.thud(.5); end();
		if (wet) ctx.toast('바다에 떨어졌어요 · 헤엄쳐서 나오세요'); else ctx.toast('무사히 착지했어요!');
	}
	return { start, step, end, get on() { return !!J; }, get open() { return !!J?.chute; } };
}
