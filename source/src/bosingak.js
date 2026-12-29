// Bosingak (보신각), the bell pavilion at the crossing of Jonggak, and the night of the year when its bell is rung 33 times.
//   pavilion(h)          the building, one of the big ones in Seoul (a plan like those in seoulplans.js): two storeys, the bell hangs upstairs
//   stateAt(t)           what is on. It follows from the clock alone, so everybody online hears the same stroke at the same moment:
//                        New Year at midnight (33 strokes), a rehearsal on December 30 at nine in the evening, and twelve strokes every noon
//   createBosingak(c)    the bell and the log that strikes it, the ringers, the crowd, the big screen, stalls and lanterns; there only while somebody is near
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { slab, box, cyl, ball, turned, kit, free, addMat } from './roomkit.js';
import { canvasTexture } from './tex.js';
import { now as dateNow, today, dayNumber } from './calendar.js';
import { DECO } from './yearly.js';
import * as AS from './assets.js';

const PI = Math.PI, H = PI / 2, V3 = THREE.Vector3, FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ================================================================ when the bell rings
const HOUR = 3600, DAY = 24 * HOUR, KST = 9 * HOUR, dayStart = (y, m, d) => dayNumber(y, m, d) * DAY - KST; // seconds since 1970
export function eventsAt(t) {
	const q = today(t * 1000), L = []; for (const y of [q.y, q.y + 1]) { const T = dayStart(y, 1, 1), R = dayStart(y - 1, 12, 30) + 21 * HOUR; L.push({ id: 'main', y, T, open: T - 6 * HOUR, end: T + 1.5 * HOUR, n: 33, gap: 9 }, { id: 'trial', y, T: R, open: R - HOUR, end: R + HOUR / 2, n: 33, gap: 9 }); }
	const N = q.n * DAY - KST + 12 * HOUR; L.push({ id: 'noon', y: q.y, T: N, open: N - 90, end: N + 150, n: 12, gap: 8 }); return L;
}
// { ev, left: seconds to the first stroke, k: number of the stroke that rang last (-1 before the first), before / after: seconds to the next and since the last stroke } or null
export function stateAt(t) {
	const ev = eventsAt(t).find(e => t >= e.open && t < e.end); if (!ev) return null; const u = t - ev.T, k = u < 0 ? -1 : Math.min(ev.n - 1, Math.floor(u / ev.gap));
	return { ev, left: -u, k, after: k < 0 ? 1e9 : u - k * ev.gap, before: k >= ev.n - 1 ? 1e9 : (k + 1) * ev.gap - u, over: u - ev.n * ev.gap };
}
export const dressed = t => { const q = today(t * 1000); return q.m === 12 && q.d >= 30 || q.m === 1 && q.d === 1; }; // screen, lanterns and stalls stand from December 30 to New Year's Day
// how full the square is, 0..1
export function fill(s) {
	if (!s || s.ev.id === 'noon') return 0; const L = s.ev.id === 'main' ? [[-6 * HOUR, .1], [-3 * HOUR, .35], [-HOUR, .8], [-HOUR / 2, 1], [600, 1], [1500, .5], [HOUR, .15], [1.5 * HOUR, 0]] : [[-HOUR, .1], [-1200, .6], [-300, .85], [360, .85], [1000, .35], [HOUR / 2, 0]], u = -s.left;
	for (let i = 1; i < L.length; i++) if (u < L[i][0]) return lerp(L[i - 1][1], L[i][1], clamp((u - L[i - 1][0]) / (L[i][0] - L[i - 1][0]), 0, 1)); return 0;
}
// how far the log is from the bell, in metres: at rest it hangs a little away, it is drawn back and let go, and swings out after the stroke
const REST = .45, PULL = 1.55;
export function swing(before, after) {
	let d = REST; if (after < 9) d = REST - REST * Math.exp(-after * .75) * Math.cos(after * 2.4) + .35 * Math.exp(-after * .9) * Math.sin(Math.min(PI, after * 1.8));
	if (before < 2.7) d = before > .85 ? lerp(d, PULL, smooth(2.7, .85, before)) : PULL * (1 - (1 - before / .85) ** 2); return Math.max(0, d);
}

// ================================================================ the building. x to the right, z towards the crossing, y up
const CX = [-9.8, -6, -2.2, 2.2, 6, 9.8], CZ = [-6.8, -3.4, 0, 3.4, 6.8], BASE = .9, UP = 5.2, TOP = 8.7, EX = 12.4, EZ = 9.7, GX = 7.5, GZ = 4.6; // columns, floors, the edge of the roof, its gable
const RED = 'gloss:#96382a', GREEN = 'gloss:#2f7560', STONE = 'gloss:#b8b1a4', BANDS = ['#c2452f', '#e6a53a', '#f1ebdc', '#2f5fa8'];
const LIP = UP + .36, HIGH = 2.42, RAD = 1.13, HIT = LIP + .62; // the bell: its lower edge, height, radius below, and where it is struck
const prof = s => 9.75 + 4.7 * ((1 - s) * .62 + (1 - s) ** 2 * .38), S0 = GZ / EZ; // the slope of the roof, 0 = ridge, 1 = eaves
function patch(nu, nv, f) { // a curved skin; f(u, v) -> [x, y, z, along the eaves, down the slope]
	const P = [], uv = [], ix = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); P.push(q[0], q[1], q[2]); uv.push((q[3] ?? 0) / 2.4, -(q[4] ?? 0) / 2.4); }
	for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; ix.push(a, c, b, b, c, d); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
// a point of the lower roof on the long side (s = 1 front, -1 back): t 0..1 from the gable to the eaves, u -1..1 from corner to corner. The corners rise and reach out
function long(s, u, t, drop = 0) { const a = Math.abs(u), w = lerp(GX, EX, t), k = t * t * Math.pow(a, 2.4), z = lerp(GZ, EZ, t); return [u * w + Math.sign(u) * .55 * t * t * a ** 3, prof(z / EZ) + .95 * k - drop, s * (z + .55 * k), u * w * s, z]; }
function short(s, u, t, drop = 0) { const a = Math.abs(u), w = lerp(GZ, EZ, t), k = t * t * Math.pow(a, 2.4), z = lerp(GZ, EZ, t); return [s * (lerp(GX, EX, t) + .55 * k), prof(z / EZ) + .95 * k - drop, u * w + Math.sign(u) * .55 * t * t * a ** 3, -u * w * s, z]; }
const flip = f => (u, v) => f(1 - u, v); // the same skin seen from behind
const ridgeY = x => 14.45 + .4 * (x / GX) ** 2;
const rod = (p, q, r, n = 6, r2 = r) => { const a = new V3(...p), b = new V3(...q), l = a.distanceTo(b), g = new THREE.CylinderGeometry(r2, r, l, n, 1); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), b.clone().sub(a).normalize())); return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
const beamAt = (p, q, w, h) => { const l = Math.hypot(q[0] - p[0], q[2] - p[2]), g = slab(l, h, w); return g.rotateY(-Math.atan2(q[2] - p[2], q[0] - p[0])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2); };
const rim = () => { const L = []; for (const x of CX) for (const z of [CZ[0], CZ[4]]) L.push([x, z]); for (const z of CZ.slice(1, 4)) for (const x of [CX[0], CX[5]]) L.push([x, z]); return L; };
const HEART = [[-6, -3.4], [6, -3.4], [-6, 3.4], [6, 3.4]]; // the four columns inside

export function pavilion(h) {
	h.open = true; h.near = 190; h.far = 900; h.noWalk = [UP, BASE]; h.yard = [[-14, 24, 30]];
	addMat('giwa', () => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); for (let i = 0; i < 8; i++) { const q = g.createLinearGradient(i * 32, 0, i * 32 + 32, 0); for (const [a, b] of [[0, '#26282b'], [.28, '#34363a'], [.5, '#5d6066'], [.68, '#8b8f95'], [.84, '#666a70'], [1, '#26282b']]) q.addColorStop(a, b); g.fillStyle = q; g.fillRect(i * 32, 0, 32, 256); } for (let j = 0; j < 8; j++) { g.fillStyle = 'rgba(12,14,18,.55)'; g.fillRect(0, j * 32, 256, 3); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, j * 32 + 4, 256, 5); } const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, roughness: .78, side: THREE.DoubleSide }); m.name = 'hall:giwa'; return m; });
	addMat('soffit', () => { const m = new THREE.MeshStandardMaterial({ color: 0x3c7f6a, roughness: .8, side: THREE.DoubleSide }); m.name = 'hall:soffit'; return m; });
	addMat('bronze', () => { const m = new THREE.MeshStandardMaterial({ color: 0x5f5a3c, roughness: .42, metalness: .78 }); m.name = 'hall:bronze'; return m; });
	h.outside(() => {
		// ---- the terrace with its steps
		h.floor('stone', -13, -11, 13, 11, 0, { t: .05 }); h.box('stone', -11.8, 0, -8.8, 11.8, BASE - .07, 8.8, false).box('gloss:#c9c3b6', -11.95, BASE - .16, -8.95, 11.95, BASE, 8.95, false); h.floors.push([-11.9, -8.9, 11.9, 8.9, BASE, BASE, null]);
		for (const [a, b, c, d] of [[-11.9, 8.6, -2.6, 8.9], [2.6, 8.6, 11.9, 8.9], [-11.9, -8.9, -2.6, -8.6], [2.6, -8.9, 11.9, -8.6], [-11.9, -8.9, -11.6, 8.9], [11.6, -8.9, 11.9, 8.9]]) h.block(a, 0, b, c, BASE - .05, d);
		for (const s of [-1, 1]) { s > 0 ? h.ramp(null, -2.5, 8.9, 2.5, 10.7, BASE, 0, 'z') : h.ramp(null, -2.5, -10.7, 2.5, -8.9, 0, BASE, 'z'); for (let i = 0; i < 5; i++) h.box('gloss:#c2bbae', -2.5, 0, s > 0 ? 8.9 + i * .36 : -9.26 - i * .36, 2.5, BASE - .18 * i - .02, s > 0 ? 9.26 + i * .36 : -8.9 - i * .36, false); for (const x of [-2.75, 2.75]) h.box('gloss:#aca598', x - .22, 0, s > 0 ? 8.9 : -10.8, x + .22, BASE + .12, s > 0 ? 10.8 : -8.9); }
		// ---- downstairs: stone pillars, open on all sides
		for (const [x, z] of [...rim(), ...HEART]) { h.add(STONE, () => cyl(.34, .38, UP - .5 - BASE, 8), x, (BASE + UP - .5) / 2, z, 0, PI / 8, 0).add('gloss:#9d968a', () => slab(1, .24, 1), x, BASE + .12, z); h.block(x - .36, BASE, z - .36, x + .36, UP, z + .36); }
		for (const z of [CZ[0], CZ[4]]) h.add('gloss:#a39c90', () => slab(20.4, .5, .5), 0, UP - .72, z); for (const x of [CX[0], CX[5]]) h.add('gloss:#a39c90', () => slab(.5, .5, 14.4), x, UP - .72, 0); for (const x of [-6, 6]) h.add('gloss:#a39c90', () => slab(.4, .4, 13.6), x, UP - .7, 0); for (const z of [-3.4, 3.4]) h.add('gloss:#a39c90', () => slab(19.6, .4, .4), 0, UP - .7, z);
		// ---- the stairs along the back, and the floor above with an opening for them
		h.ramp(null, -6.4, -6.35, 1.6, -4.75, UP, BASE, 'x', 1); for (let i = 0; i < 23; i++) { const x = 1.6 - (i + 1) * 8 / 23, y = BASE + (i + 1) * (UP - BASE) / 23; h.box('dark', x, y - .19, -6.35, x + 8 / 23 + .03, y - .005, -4.75, false); } for (const z of [-6.4, -4.7]) h.add('dark', () => rod([1.6, BASE + .95, z], [-6.4, UP + .95, z], .05)).add('dark', () => rod([1.6, BASE + .1, z], [-6.4, UP - .1, z], .11, 4));
		for (let i = 0; i <= 8; i++) for (const z of [-6.4, -4.7]) h.add('dark', () => cyl(.03, .03, .95, 6), 1.6 - i, BASE + .48 + i * (UP - BASE) / 8, z);
		h.floor('dark', -10.7, -7.7, 10.7, 7.7, UP, { holes: [[-6.4, -6.35, -.2, -4.75]], t: .42, under: 'soffit' }); h.box(RED, -10.8, UP - .46, 7.62, 10.8, UP - .02, 7.8, false).box(RED, -10.8, UP - .46, -7.8, 10.8, UP - .02, -7.62, false).box(RED, -10.8, UP - .46, -7.7, -10.62, UP - .02, 7.7, false).box(RED, 10.62, UP - .46, -7.7, 10.8, UP - .02, 7.7, false);
		// ---- upstairs: red columns, painted beams
		for (const [x, z] of [...rim(), ...HEART]) { h.add(RED, () => cyl(.23, .26, TOP - UP, 14), x, (UP + TOP) / 2, z).add('gloss:#d8d0bf', () => cyl(.34, .38, .12, 14), x, UP + .06, z); h.block(x - .26, UP, z - .26, x + .26, TOP, z + .26); }
		const beam = (p, q) => { h.add(GREEN, () => beamAt([p[0], TOP - .32, p[1]], [q[0], TOP - .32, q[1]], .26, .42)).add(RED, () => beamAt([p[0], TOP - .02, p[1]], [q[0], TOP - .02, q[1]], .44, .16)); const l = Math.hypot(q[0] - p[0], q[1] - p[1]), dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l; for (const [o, f] of [[p, 1], [q, -1]]) BANDS.forEach((c, i) => { const a = .3 + i * .17, x = o[0] + dx * f * a, z = o[1] + dz * f * a; h.add('gloss:' + c, () => beamAt([x, TOP - .32, z], [x + dx * f * .15, TOP - .32, z + dz * f * .15], .285, .445)); }); };
		for (const z of [CZ[0], CZ[4]]) for (let i = 0; i < 5; i++) beam([CX[i], z], [CX[i + 1], z]); for (const x of [CX[0], CX[5]]) for (let i = 0; i < 4; i++) beam([x, CZ[i]], [x, CZ[i + 1]]); for (const z of [-3.4, 3.4]) beam([-6, z], [6, z]); for (const x of [-6, 6]) beam([x, -3.4], [x, 3.4]);
		h.add('gloss:#e4d9bd', () => slab(19.7, 1.05, .1), 0, TOP + .58, 6.75).add('gloss:#e4d9bd', () => slab(19.7, 1.05, .1), 0, TOP + .58, -6.75).add('gloss:#e4d9bd', () => slab(.1, 1.05, 13.6), 9.75, TOP + .58, 0).add('gloss:#e4d9bd', () => slab(.1, 1.05, 13.6), -9.75, TOP + .58, 0);
		// ---- the roof: hipped, with a gable at either end
		for (const s of [-1, 1]) {
			h.add('giwa', () => patch(20, 8, (u, v) => { const x = (u * 2 - 1) * (GX + .7), z = v * GZ; return [x, prof(z / EZ) + (ridgeY(x) - 14.45) * (1 - v), s * z, x * s, z]; }));
			h.add('giwa', () => patch(36, 8, (u, v) => long(s, u * 2 - 1, v))).add('giwa', () => patch(28, 8, (u, v) => short(s, u * 2 - 1, v)));
			h.add('soffit', () => patch(36, 3, (u, v) => { const t = lerp(.28, 1, v), a = long(s, u * 2 - 1, t, .3); a[1] = lerp(TOP + 1.1, a[1], v ** .8); return a; })).add('soffit', () => patch(28, 3, (u, v) => { const t = lerp(.28, 1, v), a = short(s, u * 2 - 1, t, .3); a[1] = lerp(TOP + 1.1, a[1], v ** .8); return a; }));
			const both = (m, nu, f) => h.add(m, () => patch(nu, 1, f)).add(m, () => patch(nu, 1, flip(f)));
			both('gloss:#7c3324', 36, (u, v) => long(s, u * 2 - 1, 1, .04 + v * .27)); both('gloss:#7c3324', 28, (u, v) => short(s, u * 2 - 1, 1, .04 + v * .27));
			// the gable with its red boards, and the plaster lines of the ridges
			both('gloss:#8a4a38', 12, (u, v) => { const z = (u * 2 - 1) * GZ, y = prof(Math.abs(z) / EZ); return [s * (GX - .05), lerp(y + .02, prof(S0) - .1, v), z]; }); for (let i = -7; i <= 7; i++) { const z = i * .56; h.add('gloss:#6d3527', () => slab(.05, prof(Math.abs(z) / EZ) - prof(S0), .06), s * GX, (prof(Math.abs(z) / EZ) + prof(S0)) / 2, z); } for (const f of [-1, 1]) both('gloss:#5a2c20', 10, (u, v) => { const z = u * GZ; return [s * (GX + .66), prof(z / EZ) + .32 * (1 - u) - .04 - v * .42, f * z]; }); h.add('gloss:#d9a72e', () => cyl(.42, .42, .06, 20), s * GX, 13, 0, 0, 0, H);
			for (const f of [-1, 1]) { const line = (n, pt, r) => { let a = pt(0); for (let i = 1; i <= n; i++) { const b = pt(i / n), p = a, q = b; h.add('gloss:#d9d6cd', () => rod(p, q, r, 6)).add('gloss:#3b3d41', () => rod([p[0], p[1] + r * .85, p[2]], [q[0], q[1] + r * .85, q[2]], r * .62, 6)); a = b; } }; line(6, u => [s * (GX + .5), prof(u * S0) + .32 * (1 - u) + .14, f * u * GZ], .17); line(8, u => { const p = long(f, s, u); return [p[0], p[1] + .14, p[2]]; }, .17); const e = long(f, s, 1); h.add('gloss:#4a4d52', () => new THREE.ConeGeometry(.2, .5, 8), e[0], e[1] + .42, e[2]); for (let i = 0; i < 5; i++) { const p = long(f, s, .93 - i * .07); h.add('gloss:#5a5d62', () => box(.16, .32, .16, .05), p[0], p[1] + .46, p[2]).add('gloss:#5a5d62', () => ball(.09, 8, 6), p[0], p[1] + .68, p[2]); } } // little figures sit on the corners
			h.add('gloss:#4a4d52', () => box(.42, 1.05, .5, .08), s * (GX + .45), ridgeY(GX) + .75, 0).add('gloss:#4a4d52', () => new THREE.TorusGeometry(.3, .11, 8, 14, PI * 1.3), s * (GX + .3), ridgeY(GX) + 1.32, 0, 0, s > 0 ? 0 : PI, .3);
		}
		for (let i = 0; i < 12; i++) { const a = (i / 6 - 1) * GX * 1.06, b = ((i + 1) / 6 - 1) * GX * 1.06; h.add('gloss:#d9d6cd', () => beamAt2([a, ridgeY(a) + .22, 0], [b, ridgeY(b) + .22, 0], .34, .5)).add('gloss:#3b3d41', () => rod([a, ridgeY(a) + .52, 0], [b, ridgeY(b) + .52, 0], .19, 8)); }
		h.box('gloss:#c9a24a', -1.52, TOP + .03, 7.32, 1.52, TOP + 1.17, 7.42, false).sign('보신각', 0, TOP + .6, 7.45, 0, 2.86, .98, '#16241d', '#f6f0dd', .35);
	});
	// ---- what one only sees from near: brackets, rafters, tile ends, the railing
	const bracket = (x, z, dx, dz) => { const at = (c, w, hh, d, o, y) => { const g = () => { const q = slab(Math.abs(dz) ? w : d, hh, Math.abs(dz) ? d : w); return q; }; h.add('gloss:' + c, g, x + dx * o, y, z + dz * o); }; at('#2f7560', .42, .2, .42, 0, TOP + .16); for (let i = 0; i < 3; i++) { const y = TOP + .34 + i * .24; at(i % 2 ? '#b5442f' : '#2f7560', .13, .17, .9 + i * .4, .16 + i * .12, y); at('#f1ebdc', .14, .1, .05, .16 + i * .12 + .45 + i * .2 + .02, y); at(i % 2 ? '#2f7560' : '#b5442f', .8 + i * .16, .15, .13, .02 + i * .22, y); at('#e6a53a', .2, .08, .2, .1 + i * .28, y + .12); } };
	for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) bracket(lerp(CX[i], CX[i + 1], j / 3), s * 6.8, 0, s); bracket(9.8, s * 6.8, 0, s); for (let i = 0; i < 4; i++) for (let j = i ? 0 : 1; j < 3; j++) bracket(s * 9.8, lerp(CZ[i], CZ[i + 1], j / 3), s, 0); }
	for (const s of [-1, 1]) for (const [f, n, inn] of [[long, 60, u => [u * 9.9, s * 6.7]], [short, 46, u => [s * 9.7, u * 6.8]]]) for (let i = 0; i <= n; i++) {
		const u = i / n * 2 - 1, a = f(s, u, .97, .34), [x, z] = inn(u), e = f(s, u, .8, .42), b = f(s, u, 1.005, .16); h.add('gloss:#2c6a57', () => rod([x, TOP + 1.12, z], [e[0], e[1], e[2]], .075, 6)).add('gloss:#c2452f', () => rod([e[0], e[1], e[2]], [lerp(x, e[0], 1.012), lerp(TOP + 1.12, e[1], 1.012), lerp(z, e[2], 1.012)], .082, 6)); // round rafters, and square ones on top that reach further
		h.add('gloss:#347a64', () => rod([lerp(x, a[0], .72), lerp(TOP + 1.3, a[1] + .06, .72), lerp(z, a[2], .72)], [a[0], a[1] + .06, a[2]], .07, 4)).add('gloss:#e6a53a', () => ball(.05, 6, 4), a[0], a[1] + .06, a[2]);
		for (const o of [0, .5]) { const q = f(s, clamp(u + o * 2 / n, -1, 1), 1.004, -.02); h.add('gloss:#74787e', () => cyl(.1, .1, .1, 8).rotateX(f === long ? H : 0).rotateZ(f === long ? 0 : H), q[0], q[1], q[2]); }
	}
	// the coffered ceiling, a flower in every field
	h.add('gloss:#3c7f6a', () => slab(19.6, .06, 13.6), 0, TOP + 1.12, 0); for (let i = 0; i <= 14; i++) h.add(RED, () => slab(.1, .1, 13.5), -9.8 + i * 1.4, TOP + 1.05, 0); for (let i = 0; i <= 10; i++) h.add(RED, () => slab(19.6, .09, .1), 0, TOP + 1.05, -6.8 + i * 1.36); for (let i = 0; i < 14; i++) for (let j = 0; j < 10; j++) h.add('gloss:' + ['#e6a53a', '#f1ebdc', '#d8755e'][(i + j) % 3], () => cyl(.3, .3, .02, 8), -9.1 + i * 1.4, TOP + 1.08, -6.12 + j * 1.36).add('gloss:#b5442f', () => cyl(.13, .13, .03, 8), -9.1 + i * 1.4, TOP + 1.075, -6.12 + j * 1.36);
	const rail = (x0, z0, x1, z1) => { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 1.05); for (const [y, r] of [[.98, .055], [.7, .035]]) h.add(RED, () => rod([x0, UP + y, z0], [x1, UP + y, z1], r, 8)); h.add(GREEN, () => beamAt([x0, UP + .36, z0], [x1, UP + .36, z1], .05, .34)).add(RED, () => beamAt([x0, UP + .1, z0], [x1, UP + .1, z1], .14, .14)); for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n), z = lerp(z0, z1, i / n); h.add(RED, () => slab(.1, .98, .1), x, UP + .49, z).add('gloss:#e6a53a', () => ball(.075, 8, 6), x, UP + 1.06, z); if (i < n) h.add('gloss:#1d4c3e', () => cyl(.09, .09, .07, 10), lerp(x0, x1, (i + .5) / n), UP + .38, lerp(z0, z1, (i + .5) / n), Math.abs(x1 - x0) > .1 ? H : 0, 0, Math.abs(x1 - x0) > .1 ? 0 : H); } h.block(Math.min(x0, x1) - .08, UP, Math.min(z0, z1) - .08, Math.max(x0, x1) + .08, UP + 1.06, Math.max(z0, z1) + .08); };
	rail(-10.5, 7.5, 10.5, 7.5); rail(-10.5, -7.5, 10.5, -7.5); rail(-10.5, -7.5, -10.5, 7.5); rail(10.5, -7.5, 10.5, 7.5); rail(-6.4, -4.62, -.1, -4.62); rail(-.1, -6.5, -.1, -4.62);
	// ---- the beam that carries the bell, the bell itself, and the hollow below it that lets it hum
	h.add('dark', () => slab(12.4, .55, .5), 0, TOP + .1, 0).add('dark', () => slab(.5, .5, 7), -1.4, TOP - .3, 0).add('dark', () => slab(.5, .5, 7), 1.4, TOP - .3, 0); for (const x of [-1.4, 1.4]) for (const z of [-3.4, 3.4]) h.add(RED, () => cyl(.2, .22, TOP - UP, 12), x, (UP + TOP) / 2, z).block(x - .22, UP, z - .22, x + .22, TOP, z + .22);
	h.add('gloss:#1b1512', () => cyl(.82, .82, .02, 28), 0, UP + .012, 0).add('gloss:#6e4a30', () => new THREE.TorusGeometry(.86, .07, 6, 32).rotateX(H), 0, UP + .04, 0); bell(h); h.block(-1.1, LIP - .3, -.62, 1.1, TOP, .62); h.block(-.62, LIP - .3, -1.1, .62, TOP, 1.1);
	h.box('gloss:#8b5a34', 7.55, 0, 11.2, 7.67, 1.7, 11.32).box('gloss:#8b5a34', 9.33, 0, 11.2, 9.45, 1.7, 11.32).sign('보신각 종\n매일 낮 12시 타종 · 12월 31일 밤 제야의 종 33번', 8.5, 1.25, 11.34, 0, 2, .8, '#23382f', '#f6f0dd', .4);
}
const beamAt2 = (p, q, w, h) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return slab(l + .03, h, w).rotateZ(Math.atan2(q[1] - p[1], q[0] - p[0])).translate((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 0); };
// cast in bronze: a barrel shape that draws in a little at the lip, bands, four fields of nine studs, two lotus discs to strike, clouds between them, a dragon for a handle and a pipe beside it
const wall = y => RAD * (1 - .30 * Math.pow(y, 2.3) - .035 * Math.pow(1 - y, 4)); // radius at 0 (lip) .. 1 (shoulder)
function bell(h) {
	const P = [[RAD * .84, 0], [RAD * .965, 0]]; for (let i = 0; i <= 18; i++) P.push([wall(i / 18), i / 18 * HIGH * .97]); P.push([RAD * .6, HIGH], [0, HIGH + .02]); h.add('bronze', () => turned(P, 56), 0, LIP, 0); h.add('gloss:#1d1b14', () => cyl(RAD * .66, RAD * .88, HIGH * .9, 32), 0, LIP + HIGH * .45 + .01, 0);
	for (const [y, r, t] of [[.02, .035, 1], [.105, .022, 1], [.88, .02, 1], [.965, .035, 1], [.5, .012, 1]]) h.add('bronze', () => new THREE.TorusGeometry(wall(y) + .006, r, 6, 56).rotateX(H), 0, LIP + y * HIGH * .97, 0);
	for (let i = 0; i < 40; i++) { const a = i / 40 * PI * 2; for (const y of [.062, .922]) h.add('bronze', () => ball(.035, 6, 4), Math.sin(a) * (wall(y) + .004), LIP + y * HIGH * .97, Math.cos(a) * (wall(y) + .004)); }
	const on = (a, y, o = 0) => [Math.sin(a) * (wall(y) + o), LIP + y * HIGH * .97, Math.cos(a) * (wall(y) + o)];
	for (let q = 0; q < 4; q++) { const m = q * H + PI / 4; for (const [y, w] of [[.655, .3], [.865, .27]]) for (let i = 0; i < 6; i++) { const p = on(m + (i / 5 - .5) * .74, y); h.add('bronze', () => slab(.14, .035, .03), p[0], p[1], p[2], 0, m + (i / 5 - .5) * .74, 0); } for (const e of [-.4, .4]) for (let i = 0; i < 5; i++) { const y = .675 + i * .042, p = on(m + e, y); h.add('bronze', () => slab(.035, .11, .03), p[0], p[1], p[2], 0, m + e, 0); } for (let i = 0; i < 9; i++) { const p = on(m + (i % 3 - 1) * .22, .7 + (i / 3 | 0) * .06, .02); h.add('bronze', () => ball(.042, 8, 6), ...p); } }
	for (const a of [H, -H]) { const y = (HIT - LIP) / (HIGH * .97), p = on(a, y, .005); h.add('bronze', () => cyl(.16, .18, .03, 20).rotateX(H), p[0], p[1], p[2], 0, a, 0); for (let i = 0; i < 10; i++) { const b = i / 10 * PI * 2, u = Math.cos(b) * .19, q = on(a + u / RAD, y + Math.sin(b) * .19 / HIGH, .012); h.add('bronze', () => ball(.06, 8, 6).scale(1, 1, .4), q[0], q[1], q[2], 0, a, 0); } }
	for (const a of [0, PI]) for (const f of [-1, 1]) for (let i = 0; i < 4; i++) { const p = on(a + f * (.14 + i * .1), .3 + Math.sin(i * 1.3) * .03 + i * .015, .008); h.add('bronze', () => new THREE.TorusGeometry(.085 - i * .012, .018, 6, 14, PI * 1.6), p[0], p[1], p[2], 0, a + f * (.14 + i * .1), i * .8); } // clouds
	const y = LIP + HIGH; h.add('bronze', () => new THREE.TorusGeometry(.27, .085, 10, 20, PI), 0, y, 0).add('bronze', () => box(.2, .2, .3, .06), -.3, y + .06, .02).add('bronze', () => box(.2, .2, .3, .06), .3, y + .06, .02).add('bronze', () => cyl(.085, .1, .42, 12), 0, y + .2, -.24); for (let i = 0; i < 7; i++) { const a = i / 6 * PI; h.add('bronze', () => new THREE.ConeGeometry(.035, .12, 5), Math.cos(a) * .37, y + Math.sin(a) * .37, 0, 0, 0, a - H); } h.add('metal', () => new THREE.TorusGeometry(.2, .035, 8, 18), 0, y + .4, 0, 0, H, 0);
}
export const SITE = { id: 'bosingak', kind: 'bell', name: '보신각', x: -13762.8, z: -16712, a: 128.75, turn: 0, w: 26, d: 22, e: '🔔', words: '종 타종 제야의 종 새해 카운트다운 종각 종로 누각' };

// ================================================================ the crowd: one drawing for everybody, moved by the graphics chip
const U = { uT: { value: 0 }, uWild: { value: 0 }, uLit: { value: 1 }, uGlow: { value: 1 }, uMe: { value: new V3(0, -99, 0) }, uEye: { value: new V3(0, -99, 0) } };
let _folk = null, _folkM = null;
function folkGeo() { // in winter clothes. part: 0 coat, 1 skin, 2 hair or hat, 3 the light, 4 trousers, 5 scarf, 6 shoes. arm: 1 right, 2 left
	if (_folk) return _folk; const L = [], add = (g, x, y, z, part, arm = 0) => { g = g.index ? g.toNonIndexed() : g; g.translate(x, y, z); g.deleteAttribute('uv'); const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) { a[i * 2] = part; a[i * 2 + 1] = arm; } g.setAttribute('part', new THREE.BufferAttribute(a, 2)); L.push(g); }, tube = (a, b, l, n, sz = 1, sx = 1) => cyl(a, b, l, n).scale(sx, 1, sz);
	add(tube(.19, .225, .66, 9, .72, 1.08), 0, 1.02, 0, 0); add(tube(.1, .2, .1, 9, .72, 1.05), 0, 1.4, 0, 0); for (const y of [.86, 1.02, 1.18]) add(new THREE.TorusGeometry(.215, .018, 4, 12).rotateX(H).scale(1.06, 1, .73), 0, y, 0, 0); // a padded coat
	for (const s of [-1, 1]) { add(tube(.085, .065, .66, 7), s * .095, .4, 0, 4); add(box(.11, .09, .27, .03), s * .095, .045, .04, 6); }
	add(tube(.1, .115, .09, 8, .9), 0, 1.45, .01, 5); add(slab(.07, .26, .03), .06, 1.31, .15, 5); add(new THREE.SphereGeometry(.112, 10, 8), 0, 1.57, .012, 1); add(new THREE.SphereGeometry(.127, 10, 6, 0, PI * 2, 0, 1.7), 0, 1.59, -.012, 2); add(new THREE.SphereGeometry(.035, 6, 5), 0, 1.735, -.012, 2);
	for (const [s, arm] of [[-1, 1], [1, 2]]) { add(tube(.068, .06, .34, 7), s * .265, 1.2, 0, 0, arm); add(tube(.058, .052, .28, 7), s * .265, .91, 0, 0, arm); add(new THREE.SphereGeometry(.05, 6, 5), s * .265, .745, 0, 1, arm); }
	add(cyl(.018, .018, .16, 5), -.265, .64, 0, 2, 1); add(new THREE.SphereGeometry(.075, 8, 6), -.265, .53, 0, 3, 1);
	const n = L.reduce((a, g) => a + g.attributes.position.count, 0), g = new THREE.BufferGeometry(); for (const [k, s] of [['position', 3], ['normal', 3], ['part', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const q of L) { a.set(q.attributes[k].array, o); o += q.attributes[k].array.length; q.attributes[k] = q.attributes[k]; } g.setAttribute(k, new THREE.BufferAttribute(a, s)); } return _folk = g;
}
export const FOLK_VERT = /* glsl */`vec3 transformed = position; {
	float w = smoothstep(fan.y * .55, fan.y * .55 + .3, uWild), own = fan.x * 6.2832;
	if (part.y > .5) { float s = part.y < 1.5 ? -1. : 1.; vec2 c = vec2(s * .265, 1.35), q = transformed.xy - c; float up = part.y < 1.5 ? w : w * step(.45, fan.z), a = mix(.1 + .04 * sin(uT * 1.1 + own), 2.72 + .28 * sin(uT * 5.2 + own), up) * s, co = cos(a), si = sin(a); transformed.xy = c + vec2(q.x * co - q.y * si, q.x * si + q.y * co); transformed.z += .1 * (1. - up) + .08 * up; if (part.x > 2.5 && part.x < 3.5 && fan.y > .62) transformed = vec3(c, 0.); }
	transformed.xz *= .94 + fan.z * .12; transformed.y *= .88 + fan.z * .17; transformed.x += sin(uT * (.8 + fan.y * .5) + own) * .022 * transformed.y; transformed.y += w * abs(sin(uT * 4.4 + own)) * .1 * smoothstep(.7, 1., uWild) * step(.3, fan.x);
	float k = floor(fan.w * 9.); vec3 coat = k < 3. ? vec3(.022, .024, .03) : k < 4. ? vec3(.03, .05, .12) : k < 5. ? vec3(.62, .58, .5) : k < 6. ? vec3(.36, .27, .17) : k < 7. ? vec3(.42, .05, .05) : k < 8. ? vec3(.1, .17, .11) : vec3(.72, .74, .78);
	vec3 hue = fan.x < .3 ? vec3(1., .72, .18) : fan.x < .55 ? vec3(1., .3, .5) : fan.x < .8 ? vec3(.3, .62, 1.) : vec3(1., .95, .85); float hat = step(.55, fan.y);
	vFolk = part.x < .5 ? coat : part.x < 1.5 ? mix(vec3(.56, .33, .22), vec3(.78, .54, .41), fan.z) : part.x < 2.5 ? mix(vec3(.022, .016, .013), hue * .35, hat) : part.x < 3.5 ? hue : part.x < 4.5 ? mix(vec3(.02, .024, .035), vec3(.07, .1, .19), step(.5, fan.x)) : part.x < 5.5 ? hue * vec3(.5, .42, .42) : vec3(.03); vGleam = step(2.5, part.x) * step(part.x, 3.5) * (.75 + .25 * sin(uT * 5.2 + own)); }`;
export const FOLK_PLACE = /* glsl */`vec4 mvPosition = vec4(transformed, 1.); { vec3 o = instanceMatrix[3].xyz; vec2 d = o.xz - uMe.xz; float l = length(d); vec2 e = o.xz - uEye.xz; float near = step(abs(o.y - uEye.y), 3.) * (1. - smoothstep(.7, 1.5, length(e))); mvPosition.xyz *= 1. - near;
	mvPosition = instanceMatrix * mvPosition; if (abs(o.y - uMe.y) < 2.5) mvPosition.xz += d / max(l, .01) * max(0., 1.15 - l); mvPosition = modelViewMatrix * mvPosition; gl_Position = projectionMatrix * mvPosition; }`; // people step aside for the player, and nobody stands in front of the lens
function folkMat() {
	if (_folkM) return _folkM; const m = _folkM = new THREE.MeshStandardMaterial({ roughness: .88 }); m.name = 'bosingak:folk';
	m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = 'attribute vec2 part; attribute vec4 fan; uniform float uT, uWild; uniform vec3 uMe, uEye; varying vec3 vFolk; varying float vGleam;\n' + s.vertexShader.replace('#include <begin_vertex>', FOLK_VERT).replace('#include <project_vertex>', FOLK_PLACE); s.fragmentShader = 'uniform float uLit, uGlow; varying vec3 vFolk; varying float vGleam;\n' + s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vFolk * uLit;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vFolk * vGleam * uGlow;'); }; return m;
}
const paperU = { uT: { value: 0 } }; let _paper = null;
function paperMat() { if (_paper) return _paper; const m = _paper = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }); m.name = 'bosingak:paper'; m.onBeforeCompile = s => { s.uniforms.uT = paperU.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', 'vec3 o = instanceMatrix[3].xyz; float a = uT * (2. + fract(o.x * 7.)) + o.z, c = cos(a), n = sin(a); vec3 transformed = vec3(position.x * c, position.y * n, position.x * n + position.y * c); transformed.y += mod(o.y - uT * (1. + fract(o.z * 3.) * .7), 16.) - o.y; transformed.x += sin(a * .4) * .6;'); }; return m; }

// ================================================================ the sound: struck wood, then a hum of many tones, pairs of them so close together that it swells and fades
const TONES = [[82.4, .5, 11], [82.86, .5, 11], [164.2, .32, 8.5], [164.75, .3, 8.5], [208.6, .5, 7.5], [209.3, .42, 7.5], [327, .3, 5], [328.3, .24, 5], [451, .24, 3.8], [452.6, .2, 3.8], [608, .2, 2.6], [779, .15, 1.9], [962, .12, 1.4], [1187, .1, 1], [1453, .08, .7], [1890, .06, .4]];
const RATE = 22050, LONG = 11; let wave = null, made = 0, peal = null;
export function cast() { // one tone per call: all at once would stop the picture for a moment
	if (made > TONES.length) return true; wave ||= new Float32Array(RATE * LONG); const n = wave.length;
	if (made < TONES.length) { const [f, a, d] = TONES[made], w = 2 * PI * f / RATE, c = 2 * Math.cos(w), k = Math.exp(-3.2 / (d * RATE)); let y1 = Math.sin(-w), y2 = Math.sin(-2 * w), e = a; for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; wave[i] += y * e * Math.min(1, i / 90); e *= k; } }
	else { let q = 0, top = 0; for (let i = 0; i < 2600; i++) { q += (Math.random() * 2 - 1 - q) * .16; wave[i] += q * 2.2 * Math.exp(-i / 420); } for (let i = 0; i < n; i++) { if (i > n - 9000) wave[i] *= (n - i) / 9000; top = Math.max(top, Math.abs(wave[i])); } for (let i = 0; i < n; i++) wave[i] /= top; }
	made++; return made > TONES.length;
}

// ================================================================ what is there while somebody is near
const STALL = [[33.4, 22, '어묵 · 떡볶이', '#e2571f'], [33.4, 27, '군고구마 · 군밤', '#c9372c'], [33.4, 32, '호떡 · 따뜻한 차', '#2f7d4f']];
const SCREEN = { x: 20.4, z: 10.4, r: -.3, w: 9.6, h: 5.4, y: 5.1 }, FENCE = 15.2;
// c: { scene, camera, S, game, world, snd, audio(), player(), pressed, toast, fmt, save, isMobile, low(), night(), real(), lod(model, d), newHuman, halls(), addToGrid, removeFromGrid, emit(m), party(seconds), openFood() }
export function createBosingak(c) {
	const { scene, S, game, world } = c; let h = null, E = null, st = null, lastK = null, lastEv = null, mine = -99, mineHit = true, joined = -1, said = null, lamps = null, scare = 0, full = 0, tick = 0, hello = -999, hitT = -99, skip = 0;
	const hall = () => h ||= SE.halls.find(q => q.id === 'bosingak'), clock = () => dateNow() / 1000 + skip, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), YUP = new V3(0, 1, 0), P0 = new V3(), ONE = new V3(1, 1, 1);
	const local = p => SE.toHall(h, p.x, p.z), yAt = (u, v) => { const [x, z] = SE.fromHall(h, u, v); return SE.at(x, z, h.y + 2).y - h.y; };
	const text = (g, t, x, y, s, max, col, w = 900) => { g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; do g.font = `${w} ${s}px ${FONT}`; while (g.measureText(t).width > max && --s > 8); g.fillText(t, x, y); };

	// ------------------------------------------------ the log: always there, like the bell
	function logOf() {
		const g = new THREE.Group(), k = kit(), L = 3.3; k.add('wood', cyl(.17, .19, L, 18), L / 2, 0, 0, 0, 0, H).add('gloss:#3a2a1c', cyl(.18, .15, .16, 18), .06, 0, 0, 0, 0, H); for (const x of [.75, 2.5]) k.add('black', cyl(.205, .205, .09, 18), x, 0, 0, 0, 0, H).add('metal', new THREE.TorusGeometry(.07, .02, 6, 12), x, .24, 0); for (const x of [1.25, 1.95]) k.add('dye:#f2ece0', cyl(.2, .2, .16, 14), x, 0, 0, 0, 0, H);
		const log = k.build(); g.add(log); const chains = [.75, 2.5].map(x => { const q = kit(); for (let i = 0; i < 17; i++) q.add('black', new THREE.TorusGeometry(.042, .013, 5, 8).scale(1, 1.5, 1), 0, -.06 - i * .125, 0, 0, i % 2 ? H : 0, 0); const o = q.build(); g.add(o); return [o, x]; });
		g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.userData.noTrace = true; } }); return { g, log, chains };
	}
	const HANG = HIT + 2.35; function setLog(d) { const x = RAD * .97 + d, a = Math.asin(clamp((d - REST) / 2.1, -.8, .8)); E.log.log.position.set(x, HANG - Math.cos(a) * 2.35 + (d - REST) * 0, 0); for (const [o, q] of E.log.chains) { o.position.set(RAD * .97 + REST + q, HANG, 0); o.rotation.z = a; } }

	// ------------------------------------------------ coming and going
	function open() {
		const g = new THREE.Group(), few = c.isMobile || c.low(); g.position.set(h.x, h.y, h.z); g.rotation.y = -h.a; E = { g, few, log: logOf(), people: [], dress: null }; g.add(E.log.g); scene.add(g); setLog(REST);
		if (!lamps) { lamps = []; for (const [u, y, v] of [[-5, TOP - .5, 5], [5, TOP - .5, 5], [-5, TOP - .5, -5], [5, TOP - .5, -5], [0, UP - .9, 5], [-13.5, 4.6, 13], [13.5, 4.6, 13], [0, 5.2, 13]]) { const [x, z] = SE.fromHall(h, u, v); lamps.push(new V3(x, h.y + y, z)); } world.lamps.push(...lamps); }
	}
	function close() { undress(); crew(false); scene.remove(E.g); E.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); E = null; if (lamps) { for (const l of lamps) { const i = world.lamps.indexOf(l); if (i >= 0) world.lamps.splice(i, 1); } lamps = null; } c.snd.gig?.(null, 0); }
	function dress() { // the festival: fence, screen, stalls, lanterns, the crowd
		const D = E.dress = { g: new THREE.Group(), solids: [], last: '' }, k = kit(), few = E.few; E.g.add(D.g); const block = (x0, y0, z0, x1, y1, z1) => { const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(q => SE.fromHall(h, ...q)), X = p.map(q => q[0]), Z = p.map(q => q[1]); D.solids.push({ x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z), h: h.y + y1 - .15, kind: 'prop', box: true }); };
		// barriers in front of the pavilion, with a way in to the steps
		for (let x = -15; x <= 26; x += 2.05) { if (Math.abs(x) < 2.6) continue; const y = yAt(x, FENCE); k.add('metal', cyl(.022, .022, 1.94, 8), x, y + 1.06, FENCE, 0, 0, H).add('metal', cyl(.018, .018, 1.94, 8), x, y + .2, FENCE, 0, 0, H); for (let i = 0; i <= 8; i++) k.add('metal', cyl(i % 8 ? .009 : .022, i % 8 ? .009 : .022, .88, 6), x - .97 + i * .2425, y + .62, FENCE); for (const s of [-1, 1]) k.add('black', slab(.06, .03, .6), x + s * .8, y + .02, FENCE); for (const t of [-.68, 0, .68]) block(x + t - .3, 0, FENCE - .06, x + t + .3, y + 1.1, FENCE + .06); }
		// the big screen on its scaffold, with loudspeakers
		const s = SCREEN, y0 = yAt(s.x, s.z), cs = Math.cos(s.r), sn = Math.sin(s.r), at = (a, b) => [s.x + a * cs + b * sn, s.z - a * sn + b * cs]; for (const a of [-s.w / 2 - .5, s.w / 2 + .5]) { for (const [p, q] of [[-.2, -.2], [.2, -.2], [-.2, .2], [.2, .2]]) { const [x, z] = at(a + p, q - .3); k.add('metal', cyl(.03, .03, 8.6, 6), x, y0 + 4.3, z); } for (let i = 0; i < 17; i++) for (const q of [-.2, .2]) { const [x, z] = at(a, q - .3); k.add('metal', cyl(.014, .014, .62, 5), x, y0 + .4 + i * .5, z, 0, s.r, i % 2 ? .7 : -.7); } const [x, z] = at(a, -.3); block(x - .3, 0, z - .3, x + .3, 8, z + .3); k.add('rubber', slab(1.3, .3, 1.3), x, y0 + .15, z, 0, s.r, 0); for (let i = 0; i < 5; i++) { const [X, Z] = at(a, .25); k.add('gloss:#121317', box(.95, .42, .62, .04), X, y0 + 7.6 - i * .44, Z + .03 * i * i * .3, .05 * i, s.r, 0); } }
		{ const [x, z] = at(0, -.12); k.add('gloss:#0c0d10', slab(s.w + .24, s.h + .24, .2), x, y0 + s.y, z, 0, s.r, 0); for (const y of [s.y + s.h / 2 + .4, s.y - s.h / 2 - .3]) { const [X, Z] = at(0, -.3); k.add('metal', cyl(.05, .05, s.w + 1.2, 8), X, y0 + y, Z, 0, s.r, H, 0); } }
		D.cv = document.createElement('canvas'); D.cv.width = few ? 640 : 1024; D.cv.height = D.cv.width * 9 / 16; D.ctx = D.cv.getContext('2d'); D.tex = canvasTexture(D.cv); D.led = new THREE.MeshBasicMaterial({ map: D.tex, fog: false }); D.led.name = 'bosingak:led'; const p = new THREE.Mesh(new THREE.PlaneGeometry(s.w, s.h), D.led); p.position.set(...[at(0, 0)].flatMap(([x, z]) => [x, y0 + s.y, z])); p.rotation.y = s.r; D.g.add(p);
		// stalls with an awning, a steaming pot and a lamp
		for (const [i, [x, z, name, col]] of STALL.entries()) { const y = yAt(x, z); k.add('gloss:#7d5232', slab(1.1, .9, 3), x, y + .5, z).add('metal', slab(1.2, .05, 3.1), x, y + .97, z).add('metal', slab(.6, .14, .9), x, y + 1.05, z - .7).add('gloss:#c98a3a', slab(.5, .06, .8), x, y + 1.11, z - .7).add('metal', cyl(.26, .24, .3, 18), x + .05, y + 1.14, z + .7).add('gloss:#8a5a2c', cyl(.24, .24, .02, 18), x + .05, y + 1.28, z + .7); for (const a of [-.75, .75]) for (const b of [-1.6, 1.6]) k.add('metal', cyl(.025, .025, 2.5, 6), x + a, y + 1.25, z + b); for (let n = 0; n < 8; n++) k.add('dye:' + (n % 2 ? '#f4efe4' : col), slab(2.3, .04, .42), x - .1, y + 2.62, z - 1.47 + n * .42, 0, 0, .16).add('dye:' + (n % 2 ? '#f4efe4' : col), slab(.03, .28, .42), x - 1.23, y + 2.3, z - 1.47 + n * .42); for (let n = 0; n < 10; n++) k.add('gloss:' + ['#d9a066', '#e8c088', '#a8562c'][(n + i) % 3], n % 2 ? ball(.055, 8, 6) : cyl(.035, .035, .22, 8), x - .28 + (n % 3) * .22, y + 1.16, z - 1 + n * .075, 0, 0, n % 2 ? 0 : .5); k.add('lamp', ball(.1, 10, 8), x - .3, y + 2.25, z); block(x - .55, 0, z - 1.5, x + .55, y + 1, z + 1.5);
			const q = document.createElement('canvas'); q.width = 512; q.height = 96; const g = q.getContext('2d'); g.fillStyle = col; g.fillRect(0, 0, 512, 96); text(g, name, 256, 50, 62, 480, '#fff'); const t = canvasTexture(q), b = new THREE.Mesh(new THREE.PlaneGeometry(2.7, .5), new THREE.MeshBasicMaterial({ map: t })); b.position.set(x - .57, y + .55, z); b.rotation.y = -H; D.g.add(b); (D.own ||= []).push(t, b.material); }
		// silk lanterns in red and blue: under the eaves downstairs, and on lines over the square, high enough to leave the screen free
		const L = [], lamp = DECO.lantern(); for (let i = 0; i < 11; i++) L.push([lerp(-9, 9, i / 10), UP - 1.35, 7.55]); for (const x of [-10.2, 10.2]) for (let i = 0; i < 6; i++) L.push([x, UP - 1.35, lerp(-6, 6, i / 5)]);
		for (const [a, b] of [[[-10.5, 9.2, 8.6], [-13.5, 10.4, 40]], [[0, 9.4, 9.3], [6, 10.4, 43]], [[10.5, 9.2, 8.6], [24, 10.4, 40]]]) { const n = few ? 7 : 12, y = yAt(b[0], b[2]); k.add('gloss:#33373d', cyl(.05, .09, b[1] + .2, 8), b[0], y + b[1] / 2, b[2]); block(b[0] - .12, 0, b[2] - .12, b[0] + .12, y + 6, b[2] + .12); let w = null; for (let i = 0; i <= n * 2; i++) { const t = i / n / 2, q = [lerp(a[0], b[0], t), lerp(a[1], b[1] + y, t) - Math.sin(t * PI) * 1.2, lerp(a[2], b[2], t)]; if (w) k.add('black', rod(w, q, .012, 4)); w = q; if (i % 2) L.push([q[0], q[1] - .62, q[2]]); } }
		D.glow = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); D.glow.name = 'bosingak:lantern'; const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5 }); (D.own ||= []).push(D.glow, paint, D.tex, D.led); for (const [geo, m] of [[lamp.glow, D.glow], [lamp.matt, paint]]) { const im = new THREE.InstancedMesh(geo, m, L.length); L.forEach((q, i) => im.setMatrixAt(i, M.compose(P0.set(...q), Q.setFromAxisAngle(YUP, i), ONE))); im.computeBoundingSphere(); D.g.add(im); }
		const built = k.build(); built.traverse(o => { if (o.isMesh) o.castShadow = !few; }); D.g.add(built);
		// who has come: shuffled, so that a square that is half full is thin everywhere
		const F = [], step = few ? 1.45 : 1.02; for (let v = FENCE + .8, j = 0; v < 45; v += step, j++) for (let u = -22, i = 0; u < 31.5; u += step * .92, i++) { const a = u + (hash(i, j) - .5) * .6, b = v + (hash(j + 9, i) - .5) * .6; if (hash(i * 3, j * 7) < .12 + (v - FENCE) * .012 || STALL.some(q => Math.abs(q[0] - a) < 2.6 && Math.abs(q[1] - b) < 2.2) || Math.abs(a - 0) < .8 && b < 24) continue; const [x, z] = SE.fromHall(h, a, b), w = SE.at(x, z, h.y + 2); if (w.road || SE.paved(x, z)) continue; if (world.lamps.some(l => Math.abs(l.x - x) < 2 && Math.abs(l.z - z) < 2 && 0)) continue; let edge = false; for (const [p, q] of [[.8, 0], [-.8, 0], [0, .8], [0, -.8]]) if (SE.at(x + p, z + q, h.y + 2).road) edge = true; if (edge || c.taken?.(x, z)) continue; const y = SE.at(x, z, h.y + 2).y - h.y, look = hash(i, j * 5) < .62 ? Math.atan2(-a * .8, 4 - b) : Math.atan2(SCREEN.x - a, SCREEN.z - b); F.push([a, y, b, look + (hash(j, i * 5) - .5) * .7, hash(i * 7, j * 3)]); }
		F.sort((a, b) => a[4] - b[4]); if (F.length > (few ? 230 : 620)) F.length = few ? 230 : 620; const base = folkGeo(), geo = new THREE.BufferGeometry(); for (const q in base.attributes) geo.setAttribute(q, base.attributes[q]); const fan = new Float32Array(F.length * 4), im = new THREE.InstancedMesh(geo, folkMat(), F.length); F.forEach(([x, y, z, r], i) => { im.setMatrixAt(i, M.compose(P0.set(x, y, z), Q.setFromAxisAngle(YUP, r), ONE)); fan.set([hash(i, 1), hash(i, 2), hash(i, 3), hash(i, 4)], i * 4); }); geo.setAttribute('fan', new THREE.InstancedBufferAttribute(fan, 4)); im.computeBoundingSphere(); im.count = 0; im.visible = false; im.receiveShadow = true; D.folk = im; D.max = F.length; D.g.add(im);
		D.paper = new THREE.InstancedMesh(new THREE.PlaneGeometry(.08, .13), paperMat(), few ? 260 : 800); const col = new THREE.Color(); for (let i = 0; i < D.paper.count; i++) { D.paper.setMatrixAt(i, M.makeTranslation(lerp(-20, 30, hash(i, 5)), hash(i, 6) * 16, lerp(12, 44, hash(i, 7)))); D.paper.setColorAt(i, col.setHSL(hash(i, 8), .85, .62)); } D.paper.frustumCulled = false; D.paper.visible = false; D.g.add(D.paper);
		D.g.traverse(o => { if (o.isMesh) o.userData.noTrace = true; }); c.addToGrid(D.solids);
	}
	function undress() { const D = E?.dress; if (!D) return; c.removeFromGrid(D.solids); E.g.remove(D.g); D.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry) o.geometry.dispose(); }); _folk = null; for (const o of D.own || []) o.dispose(); E.dress = null; }
	// the ringers in white and blue, two on either side of the log
	function crew(on) {
		if (!on) { for (const n of E?.people || []) { AS.wantAvatar(n.model, false); scene.remove(n.model); } if (E) E.people = []; return; } if (E.people.length) return;
		E.people = [[.95, .62, PI], [2.15, .62, PI], [.95, -.62, 0], [2.15, -.62, 0]].slice(0, E.few ? 2 : 4).map(([x, z, r], i) => { const n = c.newHuman({ skin: ['#e2b08c', '#d9a47e', '#f1c6a4', '#dba985'][i], hair: '#1c1714', shirt: '#f4f0e6', pants: '#28407a', shoes: '#1a1a1c', longHair: i === 2 }); Object.assign(n, { onStage: true, seed: 31 + i * 17, off: [x, z], k: 0 }); n.yaw = r - h.a; return n; });
	}
	function work(d, eye) { for (const n of E.people) { const [x, z] = SE.fromHall(h, RAD + n.off[0] + d * .75, n.off[1]); n.k = 0; n.pos.set(x, h.y + UP, z); n.hands = [.3, 1.02, .46]; if (c.real()) { AS.wantAvatar(n.model, true, n.seed); const r = n.model.userData.rig; if (r && n.worn !== r) { n.worn = r; AS.wear(n.model, { top: '#f4f0e6', bottom: '#28407a', shoes: '#1a1a1c' }); } } n.model.visible = true; n.pose({}); c.lod(n.model, n.model.position.distanceTo(eye)); } }

	// ------------------------------------------------ the screen
	const two = v => String(Math.floor(v)).padStart(2, '0');
	function screen(t) {
		const D = E.dress, s = st, on = s && s.ev.id !== 'noon', trial = on && s.ev.id === 'trial', year = on ? s.ev.y : today(t * 1000).m === 12 ? today(t * 1000).y + 1 : today(t * 1000).y, left = on ? s.left : 0, key = !on ? 'idle' + year : left > 0 ? 'c' + Math.ceil(left) : 'k' + s.k + (s.over > 0 ? 'x' : ''); if (key === D.last) return; D.last = key;
		const g = D.ctx, W = D.cv.width, Hh = D.cv.height, q = W / 1024, bg = g.createLinearGradient(0, 0, 0, Hh); const hot = on && left > 0 && left <= 10; bg.addColorStop(0, hot ? '#7a0f1c' : '#0b1030'); bg.addColorStop(1, hot ? '#e0432a' : '#3a1450'); g.fillStyle = bg; g.fillRect(0, 0, W, Hh);
		for (let i = 0; i < 46; i++) { g.globalAlpha = .25 + .5 * hash(i, 3); g.fillStyle = ['#ffe08a', '#ffffff', '#ff9ab0'][i % 3]; g.beginPath(); g.arc(hash(i, 1) * W, hash(i, 2) * Hh, (1 + hash(i, 4) * 3) * q, 0, 7); g.fill(); } g.globalAlpha = 1; const say = (tx, y, sz, col = '#fff') => text(g, tx, W / 2, y * q, sz * q, W * .92, col);
		const head = trial ? '제야의 종 타종 리허설' : `${year} 새해맞이 제야의 종 타종`; if (!on) { say('보신각', 130, 70, '#ffe08a'); say(`${year}`, 280, 190); say('새해 복 많이 받으세요', 440, 72, '#ffe08a'); return; }
		if (hot) { say(String(Math.ceil(left)), 290, 420); say(trial ? '리허설' : '다 같이 외쳐요!', 520, 56, '#ffe08a'); }
		else if (left > 0) { const n = Math.ceil(left); say(head, 96, 60, '#ffe08a'); say(trial ? '리허설 타종까지' : '새해까지', 200, 56); say(n >= HOUR ? `${n / HOUR | 0}:${two(n / 60 % 60)}:${two(n % 60)}` : `${two(n / 60)}:${two(n % 60)}`, 340, 190); say('종은 33번 울려요', 500, 46, '#cfd8ff'); }
		else if (s.over < 0) { say(trial ? '리허설 타종' : `${year}`, 130, 150, '#ffe08a'); say(trial ? '종소리를 들어 보세요' : '새해 복 많이 받으세요', 290, 86); say(`🔔 ${s.k + 1} / ${s.ev.n}`, 440, 110, '#ffe08a'); }
		else { say(trial ? '리허설을 마쳤어요' : `${year}`, 190, trial ? 84 : 170, '#ffe08a'); say(trial ? '12월 31일 밤 자정에 만나요' : '새해 복 많이 받으세요', 370, 84); }
	}

	// ------------------------------------------------ the stroke
	function ring(vol = 1) {
		hitT = game.time; const p = c.player()?.pos; if (!p || !h || p.x > 5000) return; const d = Math.hypot(p.x - h.x, p.y - h.y - 6, p.z - h.z), a = c.audio(), ctx = a?.ctx; if (d > 1500 || !ctx || ctx.state !== 'running') return; while (!cast()); if (!peal || peal.of !== ctx) { const b = ctx.createBuffer(1, wave.length, RATE); b.copyToChannel(wave, 0); peal = { b, of: ctx }; }
		const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), v = vol * .85 / (1 + (d / 60) ** 1.25) * smooth(1500, 900, d); s.buffer = peal.b; f.type = 'lowpass'; f.frequency.value = clamp(9000 * Math.exp(-d / 260), 500, 9000); g.gain.value = v; s.connect(f); f.connect(g); g.connect(a.master); s.start(ctx.currentTime + d / 343);
	}
	function note(m) { if (m.t !== 'bell') return false; if (hall() && !(st && st.left < 5 && st.over < 0)) { mine = clock() + .2; mineHit = false; } return true; }
	const upstairs = p => { const [u, v] = local(p); return Math.abs(p.y - h.y - UP) < 1.2 && u > 1.2 && u < 6.4 && Math.abs(v) < 2.4; };
	function prompt() {
		const p = c.player(); if (!E || !p || p.pos.x > 5000) return ''; const [u, v] = local(p.pos);
		if (E.dress && st && st.ev.id !== 'noon') for (const [x, z, name] of STALL) if (Math.abs(u - x) < 2.6 && Math.abs(v - z) < 2.2 && Math.abs(p.pos.y - h.y) < 3) { if (c.pressed.has('f')) { c.pressed.delete('f'); c.openFood(); } return `<kbd>F</kbd> ${name} · 간식 사기`; }
		if (!upstairs(p.pos)) return ''; const official = st && st.left < 6 && st.k < st.ev.n - 1, next = official ? st.k + 1 : -1;
		if (official) { if (joined === next) return `🔔 ${next + 1}번째 종을 같이 칠 거예요`; if (st.before < .5) return ''; if (c.pressed.has('f')) { c.pressed.delete('f'); joined = next; } return `<kbd>F</kbd> 당목 잡고 같이 치기 (${next + 1}/${st.ev.n})`; }
		if (clock() - mine < 6) return ''; if (c.pressed.has('f')) { c.pressed.delete('f'); mine = clock() + 2.4; mineHit = false; c.emit({ t: 'bell' }); } return '<kbd>F</kbd> 종 치기';
	}
	function counted(k) { if (joined !== k || !st) return; joined = -1; const p = c.player(); if (!p || !upstairs(p.pos)) return; if (st.ev.id !== 'main') { c.toast(`🔔 ${k + 1}번째 종을 같이 쳤어요`); return; } const b = S.bell?.y === st.ev.y ? S.bell : S.bell = { y: st.ev.y, n: 0 }; b.n++; S.cash += 10000; c.toast(`🔔 ${k + 1}번째 종을 같이 쳤어요 · 새해 복돈 ${c.fmt(10000)}`); c.save(); }

	// ------------------------------------------------ every frame
	const CALL = [[HOUR, '한 시간 뒤'], [600, '10분 뒤'], [60, '1분 뒤']];
	function update(dt, still) {
		if (!hall()) return; const p = c.player(); if (!p) return; const t = clock(); st = stateAt(t); tick++; const s = st, on = s && s.ev.id !== 'noon';
		// a word to everybody, wherever they are
		if (on && s.left > 0) { const i = CALL.findLastIndex(q => s.left <= q[0] && s.left > q[0] - 30), id = s.ev.T + ':' + i; if (i >= 0 && said !== id) { said = id; c.toast(`🔔 ${CALL[i][1]} 종로 보신각에서 ${s.ev.id === 'trial' ? '타종 리허설이 있어요' : '새해 종을 쳐요'} · 폰 > 놀이 > 달력과 이벤트`); } }
		const away = p.pos.x > 5000 || !!still, d = away ? 1e9 : Math.hypot(p.pos.x - h.x, p.pos.z - h.z); if (d < 420 && made <= TONES.length && tick % 3 === 0) cast();
		if (d < 260 && !E) open(); else if (E && d > 320) close();
		// the strokes
		if (s && s.k !== lastK) { const fresh = lastK !== null && lastEv === s.ev.T || s.k === 0; if (fresh && s.k >= 0 && s.after < .8) { ring(1); counted(s.k); if (s.k === 0 && on && d < 700) { c.party(s.ev.id === 'main' ? s.ev.n * s.ev.gap + 60 : 45); if (d < 160) c.snd.roar?.(1, 1.5); } else if (on && d < 90 && s.k % 4 === 0) c.snd.roar?.(.3, .8); } lastK = s.k; lastEv = s.ev.T; } if (!s) lastK = null;
		if (!mineHit && t >= mine) { mineHit = true; ring(.95); }
		if (!E) return; const busy = s && s.left < 8 && s.over < 6, D = swing(busy ? s.before : t < mine ? mine - t : 1e9, busy ? s.after : t >= mine ? t - mine : 1e9); if (d < 130) setLog(D);
		E.eye ||= new V3(); E.eye.copy(c.camera.position); const help = s && s.left < 120 && s.over < 25 && d < 95; if (help !== E.people.length > 0) crew(help); if (E.people.length) work(D, E.eye);
		const want = dressed(t); if (want && !E.dress) dress(); else if (!want && E.dress) undress(); if (!E.dress) { if (d < 30 && !p.car && game.time - hello > 900) { hello = game.time; c.toast('🔔 보신각 · 매일 낮 12시에 종이 울려요. 2층에서 직접 칠 수도 있어요'); } return; }
		const F = E.dress, n = c.night(); if (game.wanted && d < 130) scare = 25; else scare = Math.max(0, scare - dt); full += clamp((scare > 0 ? 0 : fill(s)) - full, -dt * .35, dt * .2); if (tick < 5 || full < .001 && fill(s) > 0 && d > 110) full = fill(s); // they run from trouble and come back later
		F.folk.count = Math.round(F.max * full); F.folk.visible = F.folk.count > 0 && d < 190; F.glow.color.setScalar(.5 + .6 * n); F.led.color.setScalar(.75 + .35 * n); if (tick % 5 === 0) screen(t);
		const u = on ? s.left : 1e9, wild = u > 60 ? .1 : u > 10 ? lerp(.45, .1, (u - 10) / 50) : u > 0 ? .75 + .25 * Math.abs(Math.cos(u * PI)) : -u < 40 ? 1 : s.over < 0 ? .42 + .35 * Math.exp(-s.after) : .16; U.uWild.value += (wild - U.uWild.value) * Math.min(1, dt * 3); U.uT.value = (U.uT.value + dt) % 3600; U.uLit.value = lerp(1, .8, n); U.uGlow.value = lerp(.5, 2.4, n);
		const [a, b] = local(p.pos), e = local(E.eye); U.uMe.value.set(a, p.pos.y - h.y, b); U.uEye.value.set(e[0], E.eye.y - h.y, e[1]);
		const snow = on && u <= 0 && -u < 50; F.paper.visible = snow && d < 160; if (snow) paperU.uT.value = -u;
		if (s?.ev.id === 'trial' && u > 0 && u <= 10 && d < 260) { const l = Math.ceil(u); if (F.said !== l) { F.said = l; c.toast(`🔔 리허설 ${l}`); } }
		c.snd.gig?.(null, F.folk.count ? full * clamp(1 - (d - 20) / 110, 0, 1) * (.18 + .3 * U.uWild.value) : 0); if (d < 60 && !p.car && on && game.time - hello > 900) { hello = game.time; c.toast(s.ev.id === 'trial' ? '🔔 보신각 타종 리허설 · 2층에 올라가면 같이 종을 칠 수 있어요' : '🔔 보신각 새해맞이 · 2층에 올라가면 같이 종을 칠 수 있어요'); }
	}
	// for the phone: { title, sub, live }
	function info() {
		if (!hall()) return null; const t = clock(), q = today(t * 1000); if (!(q.m === 12 && q.d > 24 || q.m === 1 && q.d === 1)) return null; const y = q.m === 12 ? q.y + 1 : q.y, s = st, on = s && s.ev.id !== 'noon', T = dayStart(y, 1, 1);
		return { title: '🔔 보신각 새해맞이 타종', sub: on ? s.left > 0 ? `${s.ev.id === 'trial' ? '리허설' : '타종'}까지 ${Math.ceil(s.left / 60)}분 · 지금 시민들이 모이고 있어요` : '지금 종이 울리고 있어요' : t < T - 27 * HOUR + 1800 ? '리허설 12월 30일 밤 9시 · 본 행사 12월 31일 밤 12시' : t < T ? '12월 31일 밤 12시 · 저녁 6시부터 시민들이 모여요' : '올해 타종이 끝났어요', live: !!on, x: SE.fromHall(h, 0, 13)[0], z: SE.fromHall(h, 0, 13)[1] };
	}
	return { update, prompt, note, info, stateAt, get on() { return E; }, get state() { return st; }, get hall() { return hall(); }, set skip(v) { skip = v; lastK = null; }, get full() { return full; }, get wild() { return U.uWild.value; } };
}
