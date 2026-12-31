// The sea for people: where it is, how deep it gets, moving in it and the rings and drops it throws up.
// The body itself is posed in motion.js (s.swim). The land's outline is asked for in offshore() only.
import * as THREE from 'three';
import { world, floorY } from './world.js';
import { inSeoul, below, S as SEOUL } from './seoulland.js';
import { NORTH, SOUTH, BEACH, SURF, surf, groundY, south } from './land.js';
import { coast } from './land2.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
export const WATER_Y = -.45;
const FEET = 1.4;      // how far below the surface the feet of a floating person hang
const DECK = .3;       // top of the pier

// metres past the edge of the sand (negative: on land). The sand slopes down from there. With a height y, somebody below a
// bridge is in the river, without one he is on the bridge
const past = (R, x, z) => Math.max(R.x0 - BEACH - x, x - R.x1 - BEACH, R.z0 - BEACH - z, z - R.z1 - BEACH);
export function offshore(x, z, y) {
	if (!world.island || x > 5000 || below(x, z, y)) return -99; // far east lie the rooms behind the doors; and it is dry in the subway
	if (SEOUL.ready && z < SEOUL.z1 + 40) { if (inSeoul(x, z)) { const g = groundY(x, z); return g > -.13 ? -99 : (-.13 - g) / .157; } const d = Math.max(SEOUL.x0 - x, x - SEOUL.x1, SEOUL.z0 - z, z - SEOUL.z1); if (d > 0 && z < SEOUL.z1 || z < SEOUL.z1 + 40 && x < -120 && x > SEOUL.x0) return 24 + d; }
	const s = surf(x, z);
	if (s === SURF.PATCH) { const g = groundY(x, z); return g > -.13 ? -99 : (-.13 - g) / .157; } // lake and islet: the depth decides, see bedY
	if (s === SURF.PIER && south(x, z)) return y === undefined || y > -.2 ? -99 : -coast(x, z);
	if (s === SURF.BRIDGE && (y === undefined || y > groundY(x, z) - 1.6) || s === SURF.LAND || s === SURF.ROAD || s === SURF.WALK) return -99;
	return Math.min(past(NORTH, x, z), past(SOUTH, x, z), z > 1900 ? Math.max(0, -coast(x, z) - 28) : 1e4); // the continent's shore lies about 28 m further out than its first dry metre
}
export const inWater = (x, z, y) => offshore(x, z, y) > 2.1;
// the sand under foot; 0 on dry ground, as groundY
// below 2 m the sea goes on down to 30 m, with dunes and hollows; lakes and rivers with a bed of their own are as deep as that
export function bedY(x, z, y) {
	const o = offshore(x, z, y); if (o < 14) return o < -6 ? 0 : o < 0 ? -.13 * (o + 6) / 6 : -.13 - o * .157;
	if (inSeoul(x, z) || surf(x, z) === SURF.PATCH) return Math.min(-2.33, groundY(x, z));
	const k = Math.min(1, (o - 14) / 50), d = o < 28 ? -2.33 - (o - 14) * .5 : -9.33 - Math.min(o - 28, 170) * .115;
	return d + k * (Math.sin(x * .061 + Math.sin(z * .037) * 1.7) * Math.cos(z * .053 + Math.sin(x * .029)) * 1.5 + Math.sin(x * .19 + z * .11) * .28 + Math.sin(z * .23 - x * .07) * .22);
}
export function pierBox() { const { X0, X1 } = world.bounds, I = world.island, x = (X0 + X1) / 2, z = I.GZ1 + I.BEACH - 4; return [x, z, x + 4, z + 59.7]; }
const onPier = (x, z, m = 0) => { if (!world.island) return false; const [a, b, c, d] = pierBox(); return x > a - m && x < c + m && z > b - m && z < d + m; };
// what a foot stands on, wherever it is
export function footY(x, z, prevY) {
	const o = offshore(x, z, prevY), y = floorY(x, z, prevY); if (o < -6) return y;
	if (prevY > DECK - .5 && onPier(x, z, .1)) return Math.max(y, DECK);
	return y > .01 ? y : bedY(x, z, prevY);
}
// height for someone who walks or swims without falling: people (deep = 1.4) and dogs (less)
export function settle(q, deep = FEET) { const o = offshore(q.x, q.z, q.y); if (o < -6) return null; if (onPier(q.x, q.z, .1) && q.y > DECK - .5) { q.y = DECK; return 0; } const b = bedY(q.x, q.z, q.y), f = WATER_Y - deep; q.y = Math.max(b, f); return b < f + .1 ? 1 : 0; }
// where a body without strength comes to rest: it floats
export const restY = (x, z, y) => { const g = footY(x, z, y); return inWater(x, z, y) && g < WATER_Y ? Math.max(g, WATER_Y - .15) : g; };
// 0 dry .. 1 up to the chest
export const wading = p => { const o = offshore(p.x, p.z, p.y); return o < 2 || p.y > WATER_Y ? 0 : clamp((WATER_Y - p.y) / 1.2, 0, 1); };

// one step of the player's height in or over deep water. Returns true while the water carries him
export function float(p, dt, time) {
	const bed = footY(p.pos.x, p.pos.z, p.pos.y), top = WATER_Y - FEET;
	if (!inWater(p.pos.x, p.pos.z, p.pos.y) || bed > top + .08) { p.swim = false; return false; }
	const y = top + Math.sin(time * 1.7) * .035;
	if (!p.swim) { if (p.pos.y > y + .25) return false; p.swim = true; p.vel.y *= .4; } // still falling towards it
	p.vel.y += (y - p.pos.y) * 26 * dt; p.vel.y *= Math.exp(-5 * dt); p.onGround = true;
	return true;
}
// the nearest place on the pier to pull yourself up to
export function ledge(p) {
	if (!world.island || !onPier(p.pos.x, p.pos.z, 1.3)) return null;
	const [a, b, c, d] = pierBox(), { x, z } = p.pos, s = [[Math.abs(x - a), a - .35, z, a + .5, z], [Math.abs(c - x), c + .35, z, c - .5, z], [Math.abs(d - z), x, d + .35, x, d - .5]].sort((u, v) => u[0] - v[0])[0];
	if (s[0] > 1.6) return null;
	return { x0: clamp(s[1], a - .35, c + .35), z0: Math.max(s[2], b), x1: clamp(s[3], a + .4, c - .4), z1: clamp(s[4], b, d - .4), y1: DECK };
}

// ---------------------------------------------------------------- rings and drops
export function createWaterFx(scene) {
	const RN = 14, geo = new THREE.RingGeometry(.86, 1, 28).rotateX(-Math.PI / 2), rings = [];
	for (let i = 0; i < RN; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xe6f4f6, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.position.y = WATER_Y + .02; scene.add(m); rings.push({ m, t: 9, life: 1, r: 1, a: 0 }); }
	const DN = 90, pos = new Float32Array(DN * 3).fill(-99), vel = new Float32Array(DN * 3), dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
	const drops = new THREE.Points(dg, new THREE.PointsMaterial({ color: 0xe8f6fa, size: .055, transparent: true, opacity: .8, depthWrite: false })); drops.frustumCulled = false; drops.visible = false; scene.add(drops);
	let ri = 0, di = 0, live = 0, top = WATER_Y, alt = null; // top: the surface things splash on; higher while the streets are flooded
	function ring(x, z, r, life = 1.4, a = .4) { const o = rings[ri++ % RN]; o.t = 0; o.life = life; o.r = r; o.a = a; o.m.position.set(x, top + .02, z); o.m.visible = true; }
	function spray(x, z, n, up, wide) { for (let i = 0; i < n; i++) { const k = di++ % DN * 3, a = Math.random() * 6.28, s = wide * (.3 + Math.random() * .7); pos[k] = x + Math.cos(a) * .2; pos[k + 1] = top + .03; pos[k + 2] = z + Math.sin(a) * .2; vel[k] = Math.cos(a) * s; vel[k + 1] = up * (.4 + Math.random() * .6); vel[k + 2] = Math.sin(a) * s; } live = 1.4; drops.visible = true; }
	return {
		level(y) { top = y ?? WATER_Y; },
		use(t) { alt = t; }, // treads.js draws the splashes once it is there: a wall of water and fine drops instead of these dots
		splash(x, z, k = 1) { if (alt) return alt.splash(x, top, z, k); ring(x, z, 1.2 + k * 1.6, 1.1, .6); ring(x, z, .8 + k * .9, 1.6, .45); spray(x, z, 14 + k * 26 | 0, 2 + k * 2.6, .8 + k * 1.3); },
		stroke(x, z, k) { if (alt) return alt.stroke(x, top, z, k); ring(x, z, .7 + k * .7, 1.5, .22 + k * .16); if (k > .4) spray(x, z, 3 + k * 5 | 0, 1.1 + k, .7); },
		update(dt) {
			for (const o of rings) if (o.m.visible) { o.t += dt; const k = o.t / o.life; if (k >= 1) { o.m.visible = false; continue; } const s = .2 + o.r * (1 - (1 - k) * (1 - k)); o.m.scale.set(s, 1, s); o.m.material.opacity = o.a * (1 - k); }
			if (live > 0) { live -= dt; for (let i = 0; i < DN * 3; i += 3) if (pos[i + 1] > WATER_Y - 1) { vel[i + 1] -= 9.8 * dt; pos[i] += vel[i] * dt; pos[i + 1] += vel[i + 1] * dt; pos[i + 2] += vel[i + 2] * dt; if (pos[i + 1] <= top) pos[i + 1] = -99; } dg.attributes.position.needsUpdate = true; if (live <= 0) drops.visible = false; }
		},
	};
}
