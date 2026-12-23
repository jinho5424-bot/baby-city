// Small flying bits: sparks, blood, chips, glass shards, shell cases, bullet holes and cracks.
// Every kind is one instanced mesh with a fixed size, so a firefight costs a handful of draw calls instead of one per bit.
import * as THREE from 'three';

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0), rand = Math.random;

export class Bits { // live items sit in 0..n-1; full = the oldest slot is reused
	constructor(scene, geo, mat, cap, { streak = 0, bounce = .3, tap = null } = {}) {
		this.im = new THREE.InstancedMesh(geo, mat, cap);
		this.im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
		this.im.setColorAt(0, _c.set(0xffffff)); // makes the colour buffer, so the shader is right from the start
		Object.assign(this.im, { count: 0, visible: false, frustumCulled: false, castShadow: false, receiveShadow: false });
		this.im.userData.skip = true; scene.add(this.im);
		this.cap = cap; this.n = 0; this.next = 0; this.streak = streak; this.bounce = bounce; this.tap = tap; // tap(item): it touched the ground
		this.items = Array.from({ length: cap }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, rx: 0, ry: 0, rz: 0, wx: 0, wy: 0, wz: 0, sx: 1, sy: 1, sz: 1, life: 0, rest: false, g: 9.8, c: 0xffffff }));
	}
	add(x, y, z, vx, vy, vz, sx, sy, sz, life, color, g = 9.8, floor = undefined) { // floor: height of what lies below when that is not the street
		let i; if (this.n < this.cap) i = this.n++; else i = this.next = (this.next + 1) % this.cap;
		const t = this.items[i];
		t.x = x; t.y = y; t.z = z; t.vx = vx; t.vy = vy; t.vz = vz; t.sx = sx; t.sy = sy; t.sz = sz; t.life = life; t.rest = false; t.g = g; t.c = color; t.fl = floor; t.taps = 0;
		t.rx = rand() * 6; t.ry = rand() * 6; t.rz = rand() * 6; const w = this.streak ? 0 : 14; t.wx = (rand() - .5) * w; t.wy = (rand() - .5) * w; t.wz = (rand() - .5) * w;
		this.paint(i);
	}
	paint(i) { this.im.setColorAt(i, _c.set(this.items[i].c)); this.im.instanceColor.needsUpdate = true; }
	write(i, t) {
		const k = t.life < .4 ? Math.max(.001, t.life / .4) : 1; // shrinks away at the end
		_p.set(t.x, t.y, t.z);
		if (this.streak) {
			_s.set(t.vx, t.vy, t.vz); const v = _s.length();
			_q.setFromUnitVectors(UP, v > .01 ? _s.divideScalar(v) : UP); _s.set(t.sx * k, t.sy * (1 + v * this.streak) * k, t.sz * k);
		} else { _q.setFromEuler(_e.set(t.rx, t.ry, t.rz)); _s.set(t.sx * k, t.sy * k, t.sz * k); }
		this.im.setMatrixAt(i, _m.compose(_p, _q, _s));
	}
	update(dt, groundY) {
		if (!this.n) return;
		let dirty = false;
		for (let i = 0; i < this.n; i++) {
			const t = this.items[i]; t.life -= dt;
			if (t.life <= 0) {
				const l = --this.n; if (i !== l) { this.items[i] = this.items[l]; this.items[l] = t; this.paint(i); if (this.items[i].rest) this.write(i, this.items[i]); i--; }
				dirty = true; continue;
			}
			if (t.rest) { if (t.life < .4) { this.write(i, t); dirty = true; } continue; }
			t.vy -= t.g * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
			t.rx += t.wx * dt; t.ry += t.wy * dt; t.rz += t.wz * dt;
			if (t.vy < 0 && (t.fl === undefined ? t.y < .4 : t.y < t.fl + .1)) {
				const g = (t.fl ?? groundY(t.x, t.z)) + Math.min(t.sx, t.sy, t.sz) * .5 + .004;
				if (t.y < g) {
					if (this.tap) this.tap(t); t.taps++;
					t.y = g; t.vy *= -this.bounce; t.vx *= .55; t.vz *= .55; t.wx *= .5; t.wy *= .5; t.wz *= .5;
					if (this.streak) t.life = Math.min(t.life, .12);
					else if (Math.abs(t.vy) < .5) { // lies flat on its thinnest side
						t.rest = true; const a = Math.min(t.sx, t.sy, t.sz); t.rx = a === t.sz ? Math.PI / 2 : 0; t.rz = a === t.sx ? Math.PI / 2 : 0;
					}
				}
			}
			this.write(i, t); dirty = true;
		}
		this.im.count = this.n; this.im.visible = this.n > 0;
		if (dirty) this.im.instanceMatrix.needsUpdate = true;
	}
}

// flat marks: on the world, or on a car (then they follow it)
class Marks {
	constructor(scene, mat, cap) {
		this.im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), mat, cap);
		Object.assign(this.im, { count: 0, visible: false, frustumCulled: false, receiveShadow: false }); this.im.userData.skip = true; scene.add(this.im);
		this.items = []; this.cap = cap; this.at = 0; this.dirty = false;
	}
	// p, n in world space, or in the space of car.obj.userData.body when a car is given
	add(p, n, size, car = null, sy = size) {
		const m = new THREE.Matrix4().lookAt(n, _p.set(0, 0, 0), Math.abs(n.y) > .95 ? _s.set(0, 0, 1) : UP);
		if (size === sy) m.multiply(_m.makeRotationZ(rand() * 6.28));
		m.scale(_s.set(size, sy, 1)).setPosition(p);
		const it = { m, car }, i = this.items.length < this.cap ? this.items.length : this.at++ % this.cap;
		this.items[i] = it; if (car) this.cars = true; this.dirty = true;
		return it;
	}
	drop(test) { const k = this.items.length; this.items = this.items.filter(t => !test(t)); if (k !== this.items.length) { this.at = 0; this.dirty = true; } }
	update() {
		if (!this.dirty && !this.cars) return;
		let moving = false;
		for (let i = 0; i < this.items.length; i++) {
			const t = this.items[i];
			if (!t.car) { if (this.dirty) this.im.setMatrixAt(i, t.m); continue; }
			moving = true;
			const b = t.car.obj.userData.body, on = t.car.obj.visible && t.car.obj.parent && b.visible;
			if (on) this.im.setMatrixAt(i, _m.multiplyMatrices(b.matrixWorld, t.m)); else this.im.setMatrixAt(i, _m.makeScale(0, 0, 0));
		}
		this.cars = moving; this.dirty = false;
		this.im.count = this.items.length; this.im.visible = this.items.length > 0; this.im.instanceMatrix.needsUpdate = true;
	}
}

function draw(w, h, f) {
	const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
const holeTex = () => draw(64, 64, g => {
	const r = g.createRadialGradient(32, 32, 0, 32, 32, 31);
	r.addColorStop(0, 'rgba(4,4,4,1)'); r.addColorStop(.3, 'rgba(8,8,8,1)'); r.addColorStop(.38, 'rgba(120,115,108,.95)'); r.addColorStop(.55, 'rgba(60,56,52,.55)'); r.addColorStop(1, 'rgba(30,28,26,0)');
	g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
export function crackLines(g, x, y, R, rays = 13, a = .9) {
	const ang = Array.from({ length: rays }, (_, i) => (i + rand() * .7) / rays * 6.283);
	for (const q of ang) {
		let px = x, py = y, d = q; const len = R * (.55 + rand() * .45);
		for (let s = 0; s < 6; s++) { const nx = px + Math.cos(d) * len / 6, ny = py + Math.sin(d) * len / 6; g.strokeStyle = `rgba(235,245,250,${a * (1 - s / 7)})`; g.lineWidth = 2.2 - s * .3; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke(); px = nx; py = ny; d += (rand() - .5) * .5; }
	}
	for (const k of [.16, .3, .5]) { g.strokeStyle = `rgba(230,240,248,${a * (.8 - k)})`; g.lineWidth = 1.2; g.beginPath(); ang.forEach((q, i) => { const r = R * k * (.8 + rand() * .4); g[i ? 'lineTo' : 'moveTo'](x + Math.cos(q) * r, y + Math.sin(q) * r); }); g.closePath(); g.stroke(); }
}
const crackTex = () => draw(256, 256, g => {
	crackLines(g, 128, 128, 126);
	const r = g.createRadialGradient(128, 128, 0, 128, 128, 20); r.addColorStop(0, 'rgba(5,5,5,1)'); r.addColorStop(.3, 'rgba(10,10,10,.95)'); r.addColorStop(.45, 'rgba(240,248,250,.9)'); r.addColorStop(1, 'rgba(240,248,250,0)');
	g.fillStyle = r; g.fillRect(100, 100, 56, 56);
});

export function createDebris({ scene, groundY, mobile }) {
	const k = mobile ? .5 : 1;
	const chipG = new THREE.IcosahedronGeometry(.5, 0), P = chipG.attributes.position; // a slightly irregular lump
	for (let i = 0; i < P.count; i++) { const f = .8 + .35 * Math.abs(Math.sin(P.getX(i) * 9 + P.getY(i) * 5 + P.getZ(i) * 7)); P.setXYZ(i, P.getX(i) * f, P.getY(i) * f, P.getZ(i) * f); }
	chipG.computeVertexNormals();
	const shardG = new THREE.BufferGeometry(); shardG.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.4, 0, .5, -.25, 0, -.05, .6, 0], 3)); shardG.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
	const mark = (map, o) => new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, ...o });
	const sparks = new Bits(scene, new THREE.CylinderGeometry(.5, .5, 1, 4, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 260 * k | 0, { streak: .9 });
	const chips = new Bits(scene, chipG, new THREE.MeshStandardMaterial({ roughness: .65 }), 300 * k | 0);
	const boards = new Bits(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .7, metalness: .1 }), 160 * k | 0, { bounce: .25 });
	const glass = new Bits(scene, shardG, new THREE.MeshStandardMaterial({ transparent: true, opacity: .55, roughness: .05, metalness: .3, side: THREE.DoubleSide, envMapIntensity: 1.6, depthWrite: false }), 420 * k | 0, { bounce: .2 });
	const drops = new Bits(scene, new THREE.CylinderGeometry(.5, .3, 1, 5, 1), new THREE.MeshStandardMaterial({ transparent: true, opacity: .45, roughness: .05, envMapIntensity: 1.5, depthWrite: false }), 240 * k | 0, { streak: .5 });
	const holes = new Marks(scene, mark(holeTex(), { roughness: .9 }), mobile ? 120 : 220);
	const cracks = new Marks(scene, mark(crackTex(), { roughness: .2, side: THREE.DoubleSide }), mobile ? 30 : 60);
	const all = [sparks, chips, boards, glass, drops], R = () => rand() - .5;
	return {
		sparks, chips, boards, glass, drops, holes, cracks,
		spark: (p, v, color) => { const s = .005 + rand() * .008; sparks.add(p.x, p.y, p.z, v.x, v.y, v.z, s, .035, s, .3 + rand() * .35, color); },
		blood: (p, n) => { for (let i = 0; i < n; i++) { const s = .03 + rand() * .045; chips.add(p.x, p.y, p.z, R() * 2.6, rand() * 1.7, R() * 2.6, s, s, s, .8 + rand() * .5, 0x5a0a08); } },
		chip: (p, v, spread, color, n, size = .05, life = 5) => { for (let i = 0; i < n; i++) { const s = size * (.4 + rand() * 1.1); chips.add(p.x, p.y, p.z, v.x + R() * spread, v.y + rand() * spread * .6, v.z + R() * spread, s, s * (.4 + rand() * .6), s, life * (.6 + rand() * .6), color); } },
		board: (p, v, spread, color, sx, sy, sz, life = 12) => boards.add(p.x + R() * .5, p.y + R() * .4, p.z + R() * .5, v.x + R() * spread, v.y + rand() * spread * .7, v.z + R() * spread, sx, sy, sz, life * (.7 + rand() * .5), color),
		// shards spread over a w x h pane standing at p and facing (nx, nz)
		shards: (p, nx, nz, w, h, v, n, color = 0xcfe4ea) => { for (let i = 0; i < n * (mobile ? .6 : 1); i++) { const a = R() * w, s = .03 + rand() * rand() * .16, o = rand() * 1.8; glass.add(p.x - nz * a, p.y + R() * h, p.z + nx * a, v.x + nx * o + R() * 1.6, v.y + rand() * 1.2, v.z + nz * o + R() * 1.6, s, s, .004, 6 + rand() * 6, color); } },
		update(dt) { for (const b of all) b.update(dt, groundY); holes.update(); cracks.update(); },
	};
}
