// Spike strips the police lay across the street in front of a road block, or on their own on the way of a fast car. Whoever drives over one
// has flat tyres for a while; whoever jumps over it does not. c: { scene, ground(x, z), hit(car), jumped() }
import * as THREE from 'three';
const LIFE = 45, FLAT = 16;
export function createSpikes(c) {
	const list = [], base = new THREE.MeshStandardMaterial({ color: 0x16181a, roughness: .7 }), tip = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: .3, metalness: .9 }), lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, .5, .3) });
	const slab = new THREE.BoxGeometry(1, .05, .5), cone = new THREE.ConeGeometry(.03, .16, 5), box = new THREE.BoxGeometry(.22, .3, .22), m4 = new THREE.Matrix4();
	const drop = s => { c.scene.remove(s.o); s.o.traverse(m => m.isInstancedMesh && m.dispose()); };
	return {
		list,
		// across the way of somebody who drives in the direction (dx, dz); half: half the width of the street
		lay(x, z, dx, dz, half) {
			if (list.length >= 3) drop(list.shift()); const o = new THREE.Group(), w = half * 2, b = new THREE.Mesh(slab, base); b.scale.x = w; b.position.y = .035; o.add(b);
			const n = Math.round(w * 5), t = new THREE.InstancedMesh(cone, tip, n); for (let i = 0; i < n; i++) t.setMatrixAt(i, m4.makeTranslation((i + .5) / n * w - half, .13, (i % 3 - 1) * .15)); o.add(t); for (const s of [-1, 1]) { const l = new THREE.Mesh(box, lamp); l.position.set(s * (half + .2), .15, 0); o.add(l); }
			const a = Math.atan2(dx, dz), S = Math.sin(a), C = Math.cos(a), yl = c.ground(x - C * half, z + S * half), yr = c.ground(x + C * half, z - S * half); o.position.set(x, (yl + yr) / 2 + .02, z); o.rotation.set(0, a, Math.atan2(yr - yl, w), 'YXZ'); t.frustumCulled = false; c.scene.add(o); list.push({ o, x, z, S, C, half, t: LIFE, y: (yl + yr) / 2 }); return o;
		},
		update(dt, me) {
			for (let i = list.length - 1; i >= 0; i--) {
				const s = list[i]; if ((s.t -= dt) <= 0) { drop(s); list.splice(i, 1); continue; } if (!me || me.V.dev) { s.u = null; continue; }
				const dx = me.pos.x - s.x, dz = me.pos.z - s.z, u = dx * s.S + dz * s.C, v = dx * s.C - dz * s.S, was = s.u; s.u = u; if (was == null || Math.abs(v) > s.half + me.V.W / 2 || Math.sign(was) === Math.sign(u) || Math.abs(was - u) > 12) continue;
				if (me.pos.y - s.y > .4) { if (Math.abs(me.pos.y - s.y) < 12) c.jumped(); } else if (!(me.flat > 0)) { me.flat = FLAT; c.hit(me); }
			}
		},
		clear() { for (const s of list) drop(s); list.length = 0; },
	};
}
