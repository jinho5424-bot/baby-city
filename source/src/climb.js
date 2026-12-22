// Getting over things with SPACE: a hand on a low wall and over it, or up onto a box, a kiosk, a low roof.
// Looks only at solidsNear(), so it follows whatever shape the collision boxes have.
import { solidsNear, floorY, CURB } from './world.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => v * v * (3 - 2 * v);
const REACH = 1.05, LOW = .55, HIGH = 1.95, THICK = .95;

// what lies ahead of someone at p facing yaw: { over, x0, z0, x1, z1, y0, y1, top, len } or null
export function obstacle(p, yaw, speed = 0) {
	const dx = Math.sin(yaw), dz = Math.cos(yaw), far = REACH + Math.min(.7, speed * .1), all = solidsNear(p.x, p.z, 4); let hit = null, t0 = far, t1 = 0;
	for (const s of all) {
		const [a, b] = through(s, p.x, p.z, dx, dz); if (b <= a || a > t0 || b < .05 || p.y > s.h + CURB - .35) continue;
		hit = s; t0 = a; t1 = b;
	}
	if (!hit || t0 < -.1) return null;
	const top = hit.h + CURB, up = top - p.y, post = hit.x1 - hit.x0 < .5 && hit.z1 - hit.z0 < .5; if (up < LOW || up > HIGH || post) return null;
	const at = t => [p.x + dx * t, p.z + dz * t], base = { x0: p.x, z0: p.z, y0: p.y, top, t: 0, edge: t0, dx, dz };
	if (t1 - t0 < THICK && up < 1.45) { // over it, if there is room to land behind
		const [x, z] = at(t1 + .5), y = floorY(x, z, p.y + .2); if (p.y - y < 2.5 && free(all, hit, x, z, y)) return { ...base, over: true, x1: x, z1: z, y1: y, len: .62 + (t1 - t0) * .15 };
	}
	const [x, z] = at(t0 + Math.min(.5, (t1 - t0) / 2)), y = floorY(x, z, top); if (Math.abs(y - top) > .3 || !free(all, hit, x, z, y)) return null; // nothing to stand on
	return { ...base, over: false, x1: x, z1: z, y1: y, len: .55 + up * .28 };
}
// where a line through (x, z) enters and leaves a box, in metres
function through(s, x, z, dx, dz) {
	let a = -1e9, b = 1e9;
	for (const [o, d, l, h] of [[x, dx, s.x0, s.x1], [z, dz, s.z0, s.z1]]) { if (Math.abs(d) < 1e-6) { if (o < l || o > h) return [1, 0]; continue; } const u = (l - o) / d, v = (h - o) / d; a = Math.max(a, Math.min(u, v)); b = Math.min(b, Math.max(u, v)); }
	return [a, b];
}
const free = (all, but, x, z, y) => !all.some(s => s !== but && x > s.x0 - .3 && x < s.x1 + .3 && z > s.z0 - .3 && z < s.z1 + .3 && s.h + CURB > y + .35);

// one step of the movement; moves pos and returns how to pose: { haul, haulY, crouch, air } or null when done
export function climbStep(h, pos, dt) {
	h.t += dt / h.len; const t = clamp(h.t, 0, 1), peak = h.top - (h.over ? .42 : 0);
	if (h.over) { // the hips swing over the edge, the hand stays on it
		const k = t < .5 ? ease(t / .5) : 1, down = t > .5 ? ease((t - .5) / .5) : 0; pos.x = lerp(h.x0, h.x1, t); pos.z = lerp(h.z0, h.z1, t); pos.y = Math.max(lerp(h.y0, peak, k), h.y0) * (1 - down) + h.y1 * down;
	} else { const a = ease(clamp(t / .65, 0, 1)), b = ease(clamp((t - .42) / .58, 0, 1)); pos.x = lerp(h.x0, h.x1, b); pos.z = lerp(h.z0, h.z1, b); pos.y = lerp(h.y0, h.y1, a); }
	const gone = (pos.x - h.x0) * h.dx + (pos.z - h.z0) * h.dz; // metres done, the edge is h.edge ahead
	return { done: h.t >= 1, grip: h.over ? Math.sin(clamp(t * 1.15, 0, 1) * Math.PI) : 1 - clamp((t - .5) / .4, 0, 1), ahead: h.edge - gone + .12, crouch: h.over ? 0 : Math.sin(t * Math.PI) * .9 };
}
