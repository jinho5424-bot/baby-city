// Cars and motorcycles that leave the ground: over a crest, off a ramp, down a drop. They fly on with the speed they had and land with their weight.
// The height of the wheels is a body of its own: it falls with gravity, and the ground pushes it up again. Where the road drops away faster
// than it can fall, the car is in the air. main.js asks step() once a frame for every car that may leap (the player's, the police, racers);
// all others stay on the road as before.
//
// On a car: lift { vy, t: seconds in the air, x, z, top }, aloft: no tyre touches the ground (no grip, no brakes, no steering).
import * as THREE from 'three';
const G = 9.81, DROOP = .2; // the wheels reach this far down before they lose the road
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (k, dt) => 1 - Math.exp(-k * dt);

// how steep the ground is behind the wheels, along the way the car moves (rise per metre). Behind, so the lip of a ramp still counts when the nose is past it
function rise(c, gy, ground, v) {
	const L = Math.max(1.2, Math.min(2.6, v * .06)), x = c.vel.x / v, z = c.vel.y / v; // over a metre or two: a kerb does not throw a car
	const h = gy - ground(c.pos.x - x * L, c.pos.z - z * L); if (h > 0 && h < .22) { const m = ground(c.pos.x - x * L / 2, c.pos.z - z * L / 2); if (gy - m < h * .15 || gy - m > h * .85) return 0; } // all of it in one step: a kerb
	return clamp(h / L, -.8, .8);
}
// one frame. gy: the ground under the car, ground(x, z), pull: how fast it settles on it. Returns { hit, t, m, h } in the frame it lands, else null
export function step(c, dt, gy, ground, pull) {
	const q = c.lift ||= { vy: 0, t: 0, x: 0, z: 0, top: 0, px: NaN, pz: NaN }, v = c.vel.length(), slope = v > 2 ? rise(c, gy, ground, v) : 0, climb = slope * v;
	const far = !(Math.hypot(c.pos.x - q.px, c.pos.z - q.pz) < v * dt * 2 + 12); q.px = c.pos.x; q.pz = c.pos.z; // it did not drive here. The height says nothing: below a cliff there may be a hundred metres of air
	if (far || gy - c.pos.y > 60 || dt <= 0) { c.pos.y = gy; q.vy = q.t = 0; c.aloft = false; return null; } // set down somewhere else
	q.vy -= G * dt; let y = c.pos.y + q.vy * dt, land = null;
	if (y <= gy + .004) {
		const hit = climb - q.vy; if (c.aloft) land = { hit: Math.max(0, hit), t: q.t, m: Math.hypot(c.pos.x - q.x, c.pos.z - q.z), h: q.top - gy };
		y = c.aloft || gy < c.pos.y ? gy : clamp(y + (gy - y) * ease(pull, dt), gy - .16, gy); q.vy = climb; q.t = 0; c.aloft = false;
	} else if (y - gy > DROOP) {
		if (!c.aloft) { c.aloft = true; q.t = 0; q.x = c.pos.x; q.z = c.pos.z; q.top = y; q.told = false; }
		q.t += dt; q.top = Math.max(q.top, y);
	} else if (c.aloft) q.t += dt;
	c.pos.y = y; return land;
}
// how long it will still be in the air, in seconds: the way ahead is looked up
export function ahead(c, ground) {
	let x = c.pos.x, z = c.pos.z, y = c.pos.y, vy = c.lift?.vy || 0; const h = .08;
	for (let t = h; t < 7; t += h) { vy -= G * h; y += vy * h; x += c.vel.x * h; z += c.vel.y * h; if (y <= ground(x, z)) return t; } return 7;
}
// in the air there are no tyres: the car keeps its speed, turns on slowly, and the driver can only nudge it. boost: push of the nitro (m/s²)
export function glide(c, dt, boost = 0) {
	const drag = Math.exp(-dt * .012), S0 = Math.sin(c.a), C0 = Math.cos(c.a); c.vel.multiplyScalar(drag); c.vel.x += S0 * boost * dt; c.vel.y += C0 * boost * dt;
	c.yawV = (c.yawV || 0) + ((c.steer || 0) * .55 - (c.yawV || 0)) * ease(1.6, dt); c.a -= c.yawV * dt; c.steerA += ((c.steer || 0) * .4 - c.steerA) * ease(8, dt);
	const S = Math.sin(c.a), C = Math.cos(c.a); c.vf = c.vel.x * S + c.vel.y * C; c.pos.x += c.vel.x * dt; c.pos.z += c.vel.y * dt;
	c.axS = c.latA = 0; c.skid = c.slideNow = c.spinNow = 0; c.lastVf = c.vf; c.drift = 0; c.slip = 0; c.thr = c.throttle || 0;
}
// the nose follows the flight, late and not all the way; the brake pushes it down and the accelerator holds it up, as on a motocross jump
export function nose(c, dt) {
	const v = Math.max(6, c.vel.length()), want = clamp(Math.atan2(c.lift.vy, v) * .75, -.5, .5) + (c.throttle > 0 ? .04 : 0) - (c.brakeIn > 0 ? .1 : 0);
	c.tilt = (c.tilt || 0) + (want - (c.tilt || 0)) * ease(1.5, dt);
}

// ---------------------------------------------------------------- ramps
// Wedges of steel and planks. They are part of the ground (relief in land.js), so wheels, feet and shadows need nothing of their own.
// at: [x, z, direction, length, width, height]; the way up runs in the direction, which is an angle like a car's
export const RAMPS = [];
const local = (r, x, z) => { const dx = x - r.x, dz = z - r.z; return [dx * r.S + dz * r.C, dx * r.C - dz * r.S]; }; // along, across
const up = (r, u) => { const t = (u + r.L / 2) / r.L; return r.H * t * (.55 + .45 * t); }; // gets steeper towards the lip
export function onRamp(x, z, pad = 0) { for (const r of RAMPS) { if (Math.abs(x - r.x) > 24 || Math.abs(z - r.z) > 24) continue; const [u, v] = local(r, x, z); if (Math.abs(u) <= r.L / 2 + pad && Math.abs(v) <= r.W / 2 + pad) return r; } return null; }
export function buildRamps(list, { scene, relief, base }) {
	const steel = new THREE.MeshStandardMaterial({ color: 0x3b4046, roughness: .55, metalness: .7 }), deck = new THREE.MeshStandardMaterial({ map: stripes(), roughness: .8 });
	for (const [x, z, a, L, W, H] of list) {
		const S = Math.sin(a), C = Math.cos(a), r = { x, z, a, L, W, H, S, C }, R = Math.hypot(L, W) / 2 + .1; r.base = base; RAMPS.push(r);
		relief.add({ x0: x - R, x1: x + R, z0: z - R, z1: z + R, ramp: r, f: (px, pz) => { const [u, v] = local(r, px, pz); return Math.abs(u) <= L / 2 && Math.abs(v) <= W / 2 ? up(r, u) : 0; } });
		const N = 12, top = [], uv = [], idx = [], side = [], sIdx = [];
		for (let i = 0; i <= N; i++) { const u = -L / 2 + L * i / N, y = up(r, u); for (const v of [-W / 2, W / 2]) { top.push(v, y + .02, u); uv.push(v < 0 ? 0 : 1, i / N * L / 4); side.push(v, y, u, v, -.4, u); } if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); const s = i * 4; sIdx.push(s - 4, s - 3, s, s, s - 3, s + 1, s - 2, s + 2, s - 1, s + 2, s + 3, s - 1); } }
		const e = N * 4; sIdx.push(e, e + 1, e + 2, e + 2, e + 1, e + 3);
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(top, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
		const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(side, 3)); h.setIndex(sIdx); h.computeVertexNormals();
		const o = new THREE.Group(), t = new THREE.Mesh(g, deck), b = new THREE.Mesh(h, steel); deck.side = steel.side = THREE.DoubleSide; t.receiveShadow = b.castShadow = true; o.add(t, b);
		o.position.set(x, 0, z); o.rotation.y = a; o.userData.ramp = r; r.obj = o; r.parts = [g, h].map(q => ({ q, y: Float32Array.from({ length: q.attributes.position.count }, (_, i) => q.attributes.position.getY(i)) })); o.visible = false; scene.add(o);
	}
}
function stripes() {
	const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#6b5a44'; g.fillRect(0, 0, 128, 128);
	for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#75634b' : '#5f503c'; g.fillRect(0, i * 16, 128, 15); }
	g.fillStyle = '#f0c022'; g.beginPath(); g.moveTo(64, 26); g.lineTo(104, 74); g.lineTo(84, 74); g.lineTo(64, 50); g.lineTo(44, 74); g.lineTo(24, 74); g.fill();
	for (const x of [0, 116]) for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#1a1a1a' : '#f0c022'; g.fillRect(x, i * 32, 12, 32); }
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// the wedge follows the ground it lies on. Asked for again each time it comes into view, as Seoul's ground is loaded piece by piece
function fit(r) {
	r.y = r.base(r.x, r.z); r.obj.position.y = r.y;
	for (const { q, y } of r.parts) { const p = q.attributes.position; for (let i = 0; i < p.count; i++) { const v = p.getX(i), u = p.getZ(i); p.setY(i, y[i] + r.base(r.x + u * r.S + v * r.C, r.z + u * r.C - v * r.S) - r.y); } p.needsUpdate = true; q.computeVertexNormals(); q.computeBoundingSphere(); }
}
export function showRamps(p, far) { for (const r of RAMPS) { const d = Math.hypot(r.x - p.x, r.z - p.z), near = d < 120 ? 2 : d < far ? 1 : 0; if (near > (r.near || 0)) fit(r); r.near = near; r.obj.visible = near > 0; } }
