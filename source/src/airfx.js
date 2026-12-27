// What aircraft do to the air around them (v1.33): wingtip vapour and contrails, afterburner flames, the cloud at the speed of sound,
// folding wheels, bomb bay doors, missile smoke and flares. The same code draws your own aircraft and other players'.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
export const SOUND = 343; // m/s

// a smoke or vapour trail: one strip of triangles that always faces the camera, so a whole trail is one draw call
const POINTS = 40, INDEX = []; for (let i = 0; i < POINTS - 1; i++) { const a = i * 2; INDEX.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
const ribbonMat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide });
const dir = new V3(), side = new V3(), see = new V3();
class Ribbon {
	// w0 → w1 = width when fresh and when gone, life in seconds
	constructor(scene, { w0 = .15, w1 = .7, life = 1.2, col = 1 } = {}) {
		Object.assign(this, { scene, w0, w1, life, col, pts: [], done: false });
		const g = this.g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(POINTS * 6), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(POINTS * 8), 4)); g.setIndex(INDEX);
		this.m = new THREE.Mesh(g, ribbonMat); this.m.frustumCulled = false; this.m.visible = false; scene.add(this.m);
	}
	// s = strength 0..1. the newest point follows the source, older ones stay where they were left
	push(p, s, speed) {
		const l = this.pts, h = l[0], gap = Math.max(1.5, speed * this.life / (POINTS - 4));
		if (!h && s <= .01) return;
		if (!h || l.length < 2 || l[1].p.distanceTo(p) > gap) { if (l.length >= POINTS) l.pop(); l.unshift({ p: p.clone(), t: 0, s }); } else { h.p.copy(p); h.s = s; h.t = 0; }
	}
	update(dt, cam, light) {
		const l = this.pts; for (const q of l) q.t += dt; while (l.length && l[l.length - 1].t > this.life) l.pop();
		const n = l.length; this.m.visible = n > 1 && l.some(q => q.s > .01); if (!this.m.visible) return n > 0 || !this.done;
		const P = this.g.attributes.position, C = this.g.attributes.color, c = this.col * light;
		for (let i = 0; i < n; i++) {
			const q = l[i], k = q.t / this.life, w = lerp(this.w0, this.w1, Math.sqrt(k)) / 2; dir.copy(l[Math.max(0, i - 1)].p).sub(l[Math.min(n - 1, i + 1)].p); side.crossVectors(dir, see.copy(cam).sub(q.p)).normalize().multiplyScalar(w);
			P.setXYZ(i * 2, q.p.x + side.x, q.p.y + side.y, q.p.z + side.z); P.setXYZ(i * 2 + 1, q.p.x - side.x, q.p.y - side.y, q.p.z - side.z);
			const a = q.s * (1 - k) ** 1.5; C.setXYZW(i * 2, c, c, c, a); C.setXYZW(i * 2 + 1, c, c, c, a);
		}
		P.needsUpdate = C.needsUpdate = true; this.g.setDrawRange(0, (n - 1) * 6); return true;
	}
	free() { this.scene.remove(this.m); this.g.dispose(); }
}

// ctx: { scene, camera, smokeTex, flashTex, day() }
export function createAirFx(ctx) {
	const { scene, camera } = ctx, ribbons = new Set(), flares = [];
	const trail = o => { const r = new Ribbon(scene, o); ribbons.add(r); return r; };
	const cloudGeo = (() => { // thin cone that is densest at its rim
		const g = new THREE.CylinderGeometry(.35, 1, 1, 28, 4, true).rotateX(Math.PI / 2), p = g.attributes.position, c = new Float32Array(p.count * 4);
		for (let i = 0; i < p.count; i++) c.set([1, 1, 1, Math.sin((.5 - p.getZ(i)) * Math.PI * .5) ** 2 * .55], i * 4);
		g.setAttribute('color', new THREE.BufferAttribute(c, 4)); return g;
	})();
	function setup(o) {
		const P = o.userData.parts, F = o.userData.fx = { gear: 1, bay: 0, vap: 0, cloud: 0, tips: [] };
		if (P.tips) F.tips = [-1, 1].map(s => ({ s, r: trail({ w0: .12, w1: .9, life: 1.5 }) }));
		F.mat = new THREE.SpriteMaterial({ map: ctx.smokeTex, transparent: true, opacity: 0, depthWrite: false }); F.puffs = [];
		if (P.tips) for (const s of [-1, 1]) for (const k of [.22, .5]) { const q = new THREE.Sprite(F.mat); q.position.set(P.tips[0] * k * s, P.tips[1] + .7, P.tips[2] * (.2 + k * .5)); q.userData.w = Math.min(9, P.tips[0] * (.75 - k * .3)); q.visible = false; o.add(q); F.puffs.push(q); }
		F.cone = new THREE.Mesh(cloudGeo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); F.cone.visible = false; if (P.tips) { F.cone.position.set(0, P.tips[1], 0); F.cone.scale.set(P.tips[0] * .8, P.tips[0] * .8, P.tips[0] * .7); } o.add(F.cone);
		return F;
	}
	const q = new V3();
	// s: { v, g 0..1 how hard it turns, boost 0..1, gear, bay, alt }
	function tick(o, s, dt) {
		const P = o.userData.parts; if (!P) return; const F = o.userData.fx || setup(o), light = lerp(.25, 1, ctx.day());
		// wheels fold backwards one after the other's heels, then disappear inside
		const g0 = F.gear; F.gear = clamp(F.gear + (s.gear ? dt : -dt) / 1.1, 0, 1); if (g0 !== F.gear) for (const m of P.legs) { m.rotation.x = (1 - F.gear) * 1.65; m.visible = F.gear > .02; }
		if (g0 !== F.gear && P.down) for (const m of P.down) m.visible = F.gear > .02; if (g0 !== F.gear && P.up) for (const m of P.up) m.visible = F.gear <= .02;
		const b0 = F.bay; F.bay = clamp(F.bay + (s.bay ? dt : -dt) / .45, 0, 1); if (b0 !== F.bay) for (const m of P.doors) m.rotation.z = m.userData.side * F.bay * 1.75;
		if (P.flame) { P.flame.visible = s.boost > .04; P.flame.scale.set(1, 1, s.boost * (.9 + Math.random() * .2)); }
		// hard turns squeeze water out of the air; high up the engines leave contrails
		const hard = clamp((s.g - .55) * 2.4, 0, 1) * clamp((s.v - 70) / 60, 0, 1), high = clamp((s.alt - 330) / 80, 0, 1) * .5; o.updateMatrixWorld();
		for (const t of F.tips) t.r.push(q.set(P.tips[0] * t.s, P.tips[1], P.tips[2]).applyMatrix4(o.matrixWorld), Math.max(hard * .75, high), s.v);
		F.vap = lerp(F.vap, hard, 1 - Math.exp(-7 * dt)); F.mat.opacity = F.vap * .34; F.mat.color.setScalar(light);
		for (const p of F.puffs) { p.visible = F.vap > .05; if (p.visible) { p.scale.setScalar(p.userData.w * (.85 + Math.random() * .3)); } } F.mat.rotation = Math.random() * 6;
		const m = s.v / SOUND; F.cloud = Math.max(F.cloud - dt * 1.7, Math.exp(-(((m - 1) / .035) ** 2)) * .9); F.cone.visible = !!P.tips && F.cloud > .04; F.cone.material.opacity = F.cloud; F.cone.material.color.setScalar(light);
	}
	// back on the ground: wheels down, everything off
	function rest(o) { const F = o.userData.fx; if (F) { tick(o, { v: 0, g: 0, boost: 0, gear: 1, bay: 0, alt: 0 }, 9); for (const t of F.tips) t.r.pts.length = 0; } }
	function drop(o) { const F = o?.userData.fx; if (!F) return; for (const t of F.tips) { ribbons.delete(t.r); t.r.free(); } F.mat.dispose(); F.cone.material.dispose(); o.remove(F.cone); o.userData.fx = null; }

	// a burst of flares thrown out to both sides. returns the brightest one, which missiles run after
	function flare(p, v, a) {
		const made = [];
		for (let i = 0; i < 6; i++) {
			const sd = i % 2 ? 1 : -1, m = new THREE.Sprite(new THREE.SpriteMaterial({ map: ctx.flashTex, color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); scene.add(m);
			const f = { p: p.clone(), v: v.clone().multiplyScalar(.9).add(new V3(Math.cos(a) * sd * (16 + i * 4), -6 - i * 3, -Math.sin(a) * sd * (16 + i * 4))), t: -i * .07, life: 2.6 + Math.random() * .6, m, trail: trail({ w0: .4, w1: 2.6, life: 1.5, col: .9 }) }; m.position.copy(p); m.visible = false; flares.push(f); made.push(f);
		}
		const f = made[2]; return { pos: f.p, gone: () => f.t > f.life };
	}
	function update(dt) {
		for (let i = flares.length - 1; i >= 0; i--) {
			const f = flares[i]; f.t += dt; if (f.t > f.life) { scene.remove(f.m); f.m.material.dispose(); f.trail.done = true; flares.splice(i, 1); continue; }
			f.v.multiplyScalar(Math.exp(-.7 * dt)); f.v.y -= 11 * dt; f.p.addScaledVector(f.v, dt); f.m.visible = f.t > 0; f.m.position.copy(f.p); f.m.scale.setScalar((4 + Math.random() * 1.6) * clamp((f.life - f.t) * 2, 0, 1)); if (f.t > 0) f.trail.push(f.p, .5, f.v.length());
		}
		const light = lerp(.25, 1, ctx.day()); for (const r of ribbons) if (!r.update(dt, camera.position, light)) { ribbons.delete(r); r.free(); }
	}
	return { tick, rest, drop, trail, flare, update, count: () => ribbons.size };
}
