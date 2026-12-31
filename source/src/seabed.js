// What is under the water, for a camera that is down there: the sea bed, the light that dances on it, the surface seen from below,
// weed and corals, fish, jellyfish, bubbles and the wreck. Everything follows the camera and is only drawn while it is under water,
// so the city above pays nothing for it. dive.js decides who dives, for how long, and what is hidden down here.
//  - One look for all: haze() and lit() below. The water swallows red first, then green; the same colours are used for the dome, the haze and the bed.
//  - Where a thing stands comes from its place alone (rnd), so everybody sees the same corals at the same spot.
//  - river: the rivers of Seoul are green, murky and shallow, with weeds, pebbles and what people have lost in them; corals grow in the sea only.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { bedY, offshore, WATER_Y } from './swim.js';
import { inSeoul } from './seoulland.js';
import { fishMesh } from './fishing.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const SWIM_Y = WATER_Y - 1.4; // the height all questions about the water are asked at: further down lie the subway stations
export const bed = (x, z) => bedY(x, z, SWIM_Y);
// a fixed random number 0..1 for a place and a purpose
export function rnd(x, z, k = 0) { let h = Math.imul(x | 0, 374761393) ^ Math.imul(z | 0, 668265263) ^ Math.imul(k | 0, 2147483647 ^ 0x5bd1e995); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
export const noise = (x, z, k = 0) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return lerp(lerp(rnd(i, j, k), rnd(i + 1, j, k), a), lerp(rnd(i, j + 1, k), rnd(i + 1, j + 1, k), a), b); };

// ---------------------------------------------------------------- the wreck: a wooden merchant ship on its side in the sea south of the old town
export const WRECK = { x: 0, z: 0, y: 0, a: .7, roll: .2, L: 11.5, H: 3.7, B: 3.5, hole: [-4.6, -.9] }; // x, z: set by dive.js; hole: where the starboard side is torn open, along the keel
const beam = v => WRECK.B * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v) / WRECK.L, 2.3)), .72);
export const hullW = (v, h) => beam(v) * Math.pow(clamp(h / WRECK.H, .02, 1), .42); // half its width at v along the keel and h above it
const torn = (v, h, side) => side > 0 && v > WRECK.hole[0] + Math.sin(h * 3) * .3 && v < WRECK.hole[1] + Math.cos(h * 4) * .35 && h > .35 && h < 3.1;
export function toWreck(p, o = new V3()) { const c = Math.cos(WRECK.a), s = Math.sin(WRECK.a), dx = p.x - WRECK.x, dz = p.z - WRECK.z, cr = Math.cos(WRECK.roll), sr = Math.sin(WRECK.roll), u = dx * c - dz * s, h = p.y - WRECK.y; return o.set(u * cr + h * sr, h * cr - u * sr, dx * s + dz * c); }
export function fromWreck(u, h, v, o = new V3()) { const c = Math.cos(WRECK.a), s = Math.sin(WRECK.a), cr = Math.cos(WRECK.roll), sr = Math.sin(WRECK.roll), x = u * cr - h * sr, y = u * sr + h * cr; return o.set(WRECK.x + x * c + v * s, WRECK.y + y, WRECK.z - x * s + v * c); }
const _w = new V3();
export const inShip = p => { if (Math.abs(p.x - WRECK.x) > 14 || Math.abs(p.z - WRECK.z) > 14 || !WRECK.y) return false; const q = toWreck(p, _w); return Math.abs(q.z) < WRECK.L && q.y > -.5 && q.y < WRECK.H + .4 && Math.abs(q.x) < hullW(q.z, q.y); };
// a swimmer (his middle at p) cannot go through its sides, but through the hole in them and over the rail
export function wreckPush(p, was) {
	if (Math.abs(p.x - WRECK.x) > 16 || Math.abs(p.z - WRECK.z) > 16 || p.y > WRECK.y + 8) return; const q = toWreck(p, _w), v = q.z, h = q.y; if (Math.abs(v) > WRECK.L || h > WRECK.H + .2 || h < -.6) return;
	const w = hullW(v, h), side = Math.sign(q.x) || 1, d = Math.abs(q.x) - w; if (Math.abs(d) > .45 || torn(v, h, side)) return; was = toWreck(was, new V3()); const out = Math.abs(was.x) > hullW(was.z, was.y) || was.y > WRECK.H; q.x = side * (out ? w + .45 : Math.max(0, w - .45)); fromWreck(q.x, h, v, p);
}

// ---------------------------------------------------------------- shapes, all with colours of their own; bend: how far the water moves a point
const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), scl = new V3(), at = new V3(), col = new THREE.Color();
const place = (g, p = [0, 0, 0], r = [0, 0, 0], s = 1) => g.applyMatrix4(mat4.compose(at.set(...p), quat.setFromEuler(eul.set(...r)), Array.isArray(s) ? scl.set(...s) : scl.setScalar(s)));
// c: a colour or (x, y, z) => colour, before it is put in its place; bend: a number or (x, y, z) => number
function paint(g, c, bend = 0) {
	g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
	const p = g.attributes.position, C = new Float32Array(p.count * 3), b = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); col.set(typeof c === 'function' ? c(x, y, z, i) : c); C[i * 3] = col.r; C[i * 3 + 1] = col.g; C[i * 3 + 2] = col.b; b[i] = typeof bend === 'function' ? bend(x, y, z) : bend; }
	g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setAttribute('bend', new THREE.BufferAttribute(b, 1)); return g;
}
const join = L => { const g = mergeGeometries(L, false); g.computeBoundingSphere(); return g; };
const mixC = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), clamp(t, 0, 1));
const lump = (g, k, f, seed) => { g.deleteAttribute('uv'); g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); // round, not cut like a gem
	 const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1, n = noise(x * f + 9, z * f + y * f * 1.7 + 5, seed) - .5, s = 1 + n * k / l; p.setXYZ(i, x * s, y * s, z * s); } g.computeVertexNormals(); return g; };
const cyl = (r0, r1, h, n = 7, m = 1, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, m, open);
// a ribbon along a list of points: [x, y, z, half width]
function ribbon(P, side) { const v = []; for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1], q = (p, s) => [p[0] + side[0] * p[3] * s, p[1], p[2] + side[1] * p[3] * s]; v.push(...q(a, -1), ...q(a, 1), ...q(b, 1), ...q(a, -1), ...q(b, 1), ...q(b, -1)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); return g; }
// a limb from a to b
function limb(a, b, r0, r1, n = 6) { const d = new V3().subVectors(b, a), l = d.length(), g = cyl(r1, r0, l, n, 1); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; }
// the same without its end faces, which nobody sees
function stick(a, b, r0, r1, n) { const d = new V3().subVectors(b, a), l = d.length(), g = cyl(r1, r0, l, n, 1, true); g.translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; }
let few = false; // a phone: the same things with fewer corners
const R = (() => { let s = 7; const f = () => (s = Math.imul(s, 1103515245) + 12345 & 0x7fffffff) / 0x7fffffff; f.seed = v => { s = v; }; return f; })();

const SHAPES = {
	grass() { R.seed(3); const L = []; for (let i = 0; i < 13; i++) { const a = R() * 6.28, r = R() * .28, h = .45 + R() * .6, x = Math.cos(a) * r, z = Math.sin(a) * r, lx = (R() - .5) * .35, lz = (R() - .5) * .35, t = R() * 6.28; const P = []; for (let k = 0; k <= 4; k++) { const u = k / 4; P.push([x + lx * u * u, h * u, z + lz * u * u, .022 * (1 - u * .85)]); } L.push(paint(ribbon(P, [Math.cos(t), Math.sin(t)]), (_, y) => mixC('#1f4a26', '#7fae48', y / 1), (_, y) => y * y * .5)); } return join(L); },
	kelp() { R.seed(11); const L = []; for (let i = 0; i < 3; i++) { const x = (R() - .5) * .7, z = (R() - .5) * .7, h = 3.2 + R() * 2.2, P = []; const wob = u => [x + Math.sin(u * 5 + i) * .12, z + Math.cos(u * 4 + i * 2) * .12]; for (let k = 0; k <= 10; k++) { const u = k / 10, w = wob(u); P.push([w[0], h * u, w[1], .02]); } for (const s of [[1, 0], [0, 1]]) L.push(paint(ribbon(P, s), '#5d5522', (_, y) => y * y * .09)); for (let k = 2; k < 18; k++) { const u = k / 18, w = wob(u), a = k * 2.4 + i, l = .42 + R() * .3, y0 = h * u, Q = []; for (let q = 0; q <= 3; q++) { const t = q / 3; Q.push([w[0] + Math.cos(a) * l * t, y0 + Math.sin(t * 2.4) * .14, w[1] + Math.sin(a) * l * t, .065 * Math.sin(t * 2.9 + .22)]); } L.push(paint(ribbon(Q, [-Math.sin(a), Math.cos(a)]), (px, y, pz) => mixC('#6b6a1e', '#a99a35', Math.hypot(px - w[0], pz - w[1]) * 1.6), (px, y) => y * y * .09 + Math.hypot(px - w[0], 0) * .1)); L.push(paint(place(new THREE.OctahedronGeometry(.032), [w[0] + Math.cos(a) * .05, y0, w[1] + Math.sin(a) * .05]), '#b3a040', y0 * y0 * .09)); } } return join(L); },
	branch() { R.seed(23); const L = [], grow = (p, d, l, r, n) => { const q = p.clone().addScaledVector(d, l); L.push(paint(stick(p, q, r, n <= 0 ? r * .45 : r * .78, few ? 3 : 4), (_, y) => mixC('#9a9a9a', '#ffffff', y / .95))); if (n <= 0) return; for (let k = 0; k < (n > 2 ? 3 : 2); k++) grow(q, d.clone().add(new V3((R() - .5) * 1.5, .25 + R() * .3, (R() - .5) * 1.5)).normalize(), l * (.68 + R() * .22), r * .76, n - 1); }; for (let i = 0; i < 3; i++) { const a = i * 2.1 + R(); grow(new V3(Math.cos(a) * .05, 0, Math.sin(a) * .05), new V3(Math.cos(a) * .7, 1, Math.sin(a) * .7).normalize(), .24, .045, 3); } return join(L); },
	brain() { const g = lump(new THREE.IcosahedronGeometry(.5, few ? 2 : 3), .1, 3, 4); return join([paint(place(g, [0, .22, 0], [0, 0, 0], [1, .8, 1]), (x, y, z) => { const v = Math.sin(x * 34 + Math.sin(z * 17 + y * 9) * 2.6) * Math.sin(z * 31 + Math.sin(x * 15) * 2.4); return mixC('#6d6d6d', '#ffffff', .5 + v * .6); })]); },
	fan() { R.seed(31); const L = [], grow = (x, y, a, l, w, n) => { const q = [x + Math.sin(a) * l, y + Math.cos(a) * l]; L.push(paint(stick(new V3(x, y, Math.sin(x * 5) * .04), new V3(q[0], q[1], Math.sin(q[0] * 5) * .04), w, w * .75, 3), (_, h) => mixC('#8a8a8a', '#ffffff', h / 1), (_, h) => h * h * .08)); if (n) for (const s of [-1, 1]) { grow(q[0], q[1], a + s * (.26 + R() * .3), l * (.8 + R() * .1), w * .72, n - 1); if (n < 4 && R() < .4) grow(lerp(x, q[0], .5), lerp(y, q[1], .5), a + s * .7, l * .5, w * .5, 0); } }; for (const a of [-.35, .3]) grow(0, 0, a, .29, .028, 4); return join(L); },
	tubes() { R.seed(41); const L = []; for (let i = 0; i < 6; i++) { const a = i * 1.05, r = i ? .17 : 0, h = .35 + R() * .5, x = Math.cos(a) * r, z = Math.sin(a) * r, t = [Math.sin(a) * .18, 0, -Math.cos(a) * .18]; L.push(paint(place(cyl(.085, .055, h, 9, 1, true).translate(0, h / 2, 0), [x, 0, z], t), (_, y) => mixC('#777777', '#ffffff', y / h))); L.push(paint(place(new THREE.TorusGeometry(.083, .018, 4, 9).rotateX(Math.PI / 2).translate(0, h, 0), [x, 0, z], t), '#ffffff')); L.push(paint(place(new THREE.CircleGeometry(.08, 9).rotateX(-Math.PI / 2).translate(0, h - .05, 0), [x, 0, z], t), '#1c1420')); } return join(L); },
	table() { R.seed(47); const L = [paint(cyl(.09, .16, .4, 8).translate(0, .2, 0), '#8f8f8f')]; for (let k = 0; k < 2; k++) { const g = cyl(.62 - k * .2, .35 - k * .12, .07, 20, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), s = 1 + Math.sin(a * 5 + k) * .08 + Math.sin(a * 11) * .04; p.setX(i, p.getX(i) * s); p.setZ(i, p.getZ(i) * s); } g.computeVertexNormals(); L.push(paint(place(g, [k * .16, .4 + k * .17, k * .1]), (x, y, z) => mixC('#9b9b9b', '#ffffff', Math.hypot(x, z) * 1.5 + Math.sin(x * 60) * Math.sin(z * 60) * .25))); } for (let i = 0; i < 40; i++) { const a = R() * 6.28, r = Math.sqrt(R()) * .52; L.push(paint(place(new THREE.ConeGeometry(.02, .07, 4), [Math.cos(a) * r, .465, Math.sin(a) * r]), '#ffffff')); } return join(L); },
	rock() { const L = [], one = (s, p, q) => { const g = place(lump(new THREE.IcosahedronGeometry(.5, few ? 2 : 3), .62, 3.1, q), p, [q, q * 2, 0], [s, s * .72, s * .9]).toNonIndexed(), n = g.attributes.normal; L.push(paint(g, (x, y, z, i) => mixC(mixC('#4f5350', '#7b7a70', noise(x * 6, z * 6 + y * 5, q)), '#5d7440', n.getY(i) * .9 - .25 + noise(x * 4, z * 4, 8) * .4))); }; one(1, [0, .16, 0], 2); one(.55, [.5, .06, .22], 5); one(.35, [-.42, .05, .36], 7); return join(L); },
	star() { const s = new THREE.Shape(); for (let i = 0; i <= 40; i++) { const a = i / 40 * 6.2832, c = Math.pow(Math.abs(Math.cos(a * 2.5)), 1.7), r = .035 + .13 * c; s[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const g = new THREE.ExtrudeGeometry(s, { depth: .012, bevelEnabled: true, bevelSize: .012, bevelThickness: .016, bevelSegments: 2, steps: 1, curveSegments: 1 }).rotateX(-Math.PI / 2).translate(0, .015, 0); return join([paint(g, (x, y, z) => mixC('#c4c4c4', '#ffffff', Math.sin(Math.hypot(x, z) * 130) * .5 + .5))]); },
	urchin() { R.seed(5); const L = [paint(new THREE.SphereGeometry(.075, 9, 6).translate(0, .06, 0), '#2a1d2c')]; for (let i = 0; i < 34; i++) { const y = R() * 1.15 - .15, a = i * 2.4, r = Math.sqrt(Math.max(0, 1 - y * y)), d = new V3(Math.cos(a) * r, y, Math.sin(a) * r).normalize(); L.push(paint(stick(d.clone().multiplyScalar(.06).add(new V3(0, .06, 0)), d.clone().multiplyScalar(.2 + R() * .05).add(new V3(0, .06, 0)), .005, .001, 3), '#4b3350')); } return join(L); },
	shells() { R.seed(9); const L = []; for (let i = 0; i < 7; i++) { const x = (R() - .5) * 1.2, z = (R() - .5) * 1.2, k = R(); if (k < .5) { const g = new THREE.SphereGeometry(.07, 11, 5, 0, 6.2832, 0, 1.35), p = g.attributes.position; for (let q = 0; q < p.count; q++) { const a = Math.atan2(p.getZ(q), p.getX(q)); p.setY(q, p.getY(q) * .45 * (1 + .12 * Math.sin(a * 11))); } g.computeVertexNormals(); L.push(paint(place(g, [x, .005, z], [(R() - .5) * .5, R() * 6, 0]), (a, y, b) => mixC('#e8d6c0', '#b98a70', Math.hypot(a, b) * 9 % 1))); } else { const g = []; for (let q = 0; q < 5; q++) g.push(paint(place(new THREE.SphereGeometry(.05 - q * .008, 7, 5), [q * .035, .03, 0], [0, 0, 0], [.8, 1, 1]), q % 2 ? '#d8b795' : '#f1e2cc')); L.push(place(join(g), [x, 0, z], [0, R() * 6, 0], .8 + R() * .5)); } } return join(L); },
	pebbles() { R.seed(15); const L = []; for (let i = 0; i < 11; i++) { const s = .06 + R() * .16; L.push(paint(place(new THREE.IcosahedronGeometry(1, few ? 0 : 1), [(R() - .5) * 1.8, s * .25, (R() - .5) * 1.8], [R(), R() * 6, 0], [s, s * .6, s * .8]), ['#8b8778', '#6d6c64', '#a59c86', '#595c57'][i % 4])); } return join(L); },
	tyre() { return join([paint(place(new THREE.TorusGeometry(.27, .1, 9, 26), [0, .1, 0], [1.45, 0, .2]), (x, y, z) => mixC('#17191a', '#4f5a3a', noise(x * 7, y * 7 + z * 9, 3) * 1.5 - .5)), paint(place(cyl(.19, .19, .1, 18, 1, true), [0, .1, 0], [-.1, 0, .2]), '#6a5a48')]); },
	cone() { return join([paint(place(cyl(.03, .15, .52, 14, 5, true), [0, .17, 0], [1.32, 0, 0]), (x, y) => Math.abs(y - .05) < .06 ? '#cfcfc4' : '#b9522a'), paint(place(new THREE.BoxGeometry(.38, .03, .38), [0, .15, -.27], [1.32, 0, 0]), '#a84c28')]); },
};
// what grows where: [shape, how likely in a cell of 3 m, size from, to, how often there are more of it, colours]
const REEF = ['#ff7a5c', '#ff9f4a', '#f26da0', '#b77cff', '#ffd05a', '#7fd6c2', '#ff5a6e'];
const SEA_LIFE = [
	['rock', .34, .5, 1.9, null], ['grass', .5, .8, 1.5, null], ['kelp', .13, .8, 1.35, null], ['branch', .3, .8, 1.9, REEF], ['brain', .2, .7, 2.2, ['#d6a24c', '#8fae5a', '#c97f6a', '#b9a88a']], ['fan', .2, 1, 2, ['#c04b8f', '#f0a23c', '#8a5ad6', '#e0556a']], ['tubes', .16, .9, 1.7, ['#ffcf4a', '#7a6af0', '#ff8f5a']], ['table', .14, 1, 2.3, ['#8fc9b0', '#c9a06a', '#a884c9']],
	['star', .16, .9, 1.6, ['#e8622c', '#d23a4a', '#e0a040', '#5a78d0']], ['urchin', .1, .8, 1.3, null], ['shells', .22, .9, 1.4, null],
];
const RIVER_LIFE = [['rock', .16, .4, 1.1, null], ['grass', .75, .8, 1.7, ['#c8e08a', '#a8c070']], ['pebbles', .6, .8, 1.6, null], ['shells', .1, .7, 1, ['#8a7a60']], ['tyre', .025, 1, 1.15, null], ['cone', .018, 1, 1, null]];

// ---------------------------------------------------------------- the ship itself
function wreckShape() {
	R.seed(77); const L = [], W = WRECK, wood = (d = 0) => (x, y, z) => mixC(mixC('#6b5034', '#a88a5e', noise(x * 2 + z * 9, y * 14, 2)), '#6f8f54', noise(x * .9 + 4, z * .9 + y, 6) * 1.5 - .62 + d);
	const board = (a, b, w, t, n, c = wood()) => { const d = new V3().subVectors(b, a), l = d.length(), g = new THREE.BoxGeometry(w, t, l, 1, 1, 2), m = new THREE.Matrix4(), z = d.clone().normalize(), y = n.clone().addScaledVector(z, -n.dot(z)).normalize(), x = new V3().crossVectors(y, z); m.makeBasis(x, y, z).setPosition(a.clone().add(b).multiplyScalar(.5)); L.push(paint(g.applyMatrix4(m), c)); };
	const pt = (s, v, h) => new V3(s * hullW(v, h), h, v), rows = 11, step = 1.15;
	for (const s of [-1, 1]) for (let r = 0; r < rows; r++) { const h = .18 + r * .33; for (let v = -W.L + .3; v < W.L - .4; v += step) { const e = Math.min(W.L - .25, v + step * .985), m = (v + e) / 2; if (torn(m, h, s) || torn(v, h, s) && R() < .7) continue; if (r > 7 && R() < .16 + (r - 7) * .13 || R() < .035) continue; const a = pt(s, v, h), b = pt(s, e, h), up = pt(s, m, h + .16).sub(pt(s, m, h - .16)).normalize(), n = new V3().crossVectors(b.clone().sub(a).normalize(), up).normalize(); board(a, b, .325, .07, n); } }
	for (let v = -W.L + 1; v < W.L - .8; v += 1.25) for (const s of [-1, 1]) { let p = new V3(0, .05, v); const top = torn(v, 1.5, s) ? .9 + R() : W.H + (R() < .4 ? -.8 * R() : .25); for (let k = 1; k <= 7; k++) { const h = k / 7 * top, q = new V3(s * Math.max(0, hullW(v, h) - .09), h, v); L.push(paint(limb(p, q, .075, .075, 4), wood(-.2))); p = q; } }
	board(new V3(0, 0, -W.L), new V3(0, 0, W.L), .3, .34, new V3(0, 1, 0)); board(new V3(0, 0, W.L - .1), new V3(0, W.H + 1.1, W.L + .7), .24, .3, new V3(0, 0, 1)); board(new V3(0, 0, -W.L + .1), new V3(0, W.H + .8, -W.L - .2), .24, .3, new V3(0, 0, 1)); board(new V3(0, W.H + .7, W.L + .2), new V3(.2, W.H + 1.9, W.L + 3.4), .17, .17, new V3(0, 1, 0));
	for (let v = -W.L + 1.2; v < W.L - 1; v += .31) { const w = hullW(v, 2.7) - .12; if (w < .3 || v > -5.2 && v < 1.9 && R() < .82 || R() < .1) continue; const cut = R() < .25 ? -w * R() : w; const a = new V3(-w, 2.7, v), b = new V3(cut, 2.7 - (R() < .1 ? .5 : 0), v); board(a, b, .28, .055, new V3(0, 1, 0)); }
	for (let v = -W.L + 1.5; v < W.L - 1; v += 2.5) { const w = hullW(v, 2.6) - .1; board(new V3(-w, 2.58, v), new V3(v > -5 && v < 1 ? -w * .2 : w, 2.58 - (v > -5 && v < 1 ? .7 : 0), v), .16, .18, new V3(0, 1, 0)); }
	const pole = (a, b, r0, r1) => L.push(paint(limb(a, b, r0, r1, 9), wood())); pole(new V3(0, .2, 3), new V3(.5, 7.3, 3.5), .2, .15); pole(new V3(-2.3, 6.1, 3.2), new V3(2.9, 6.6, 3.7), .08, .07); pole(new V3(0, .2, -4.4), new V3(-.2, 3.4, -4.5), .19, .18); pole(new V3(2.4, .5, -5), new V3(8.6, -1.2, -1.2), .17, .11); pole(new V3(5.8, -1.2, -4.6), new V3(6.6, -.5, .6), .06, .06); // one mast stands, the other one lies over the side
	for (const s of [-1, 1]) for (let k = 0; k < 5; k++) L.push(paint(limb(new V3(s * (hullW(3, 3.4) - .1), W.H, 2 + k * .5), new V3(.42, 6.6, 3.45), .012, .012, 3), '#6f7350', (x, y) => .02 * Math.sin((y - W.H) * 1)));
	const barrel = (p, r) => { const g = []; g.push(paint(new THREE.LatheGeometry([[.001, -.38], [.23, -.38], [.29, -.12], [.3, 0], [.29, .12], [.23, .38], [.001, .38]].map(q => new THREE.Vector2(...q)), 14), (x, y, z) => mixC('#4e3a25', '#7d6040', Math.sin(Math.atan2(z, x) * 14) * .5 + .5))); for (const y of [-.24, .24]) g.push(paint(new THREE.TorusGeometry(.275, .016, 4, 16).rotateX(Math.PI / 2).translate(0, y, 0), '#59504a')); L.push(place(join(g), p, r)); };
	barrel([-.9, .75, -7.2], [1.5, .3, 0]); barrel([-.2, .78, -7.6], [1.5, 1.2, 0]); barrel([3.9, -.35, -3.3], [1.4, .8, .3]); barrel([4.8, -.7, -1.6], [0, 0, .5]); barrel([-1.4, 3.05, 6.4], [0, 0, 0]); barrel([1.1, .8, 5.6], [1.55, .2, 0]);
	const crate = (p, r, s) => { const g = [paint(new THREE.BoxGeometry(.7, .7, .7), wood(-.1))]; for (const y of [-.3, .3]) for (const a of [0, Math.PI / 2]) for (const q of [-1, 1]) g.push(paint(place(new THREE.BoxGeometry(.76, .1, .05), [0, y, q * .36]).rotateY(a), '#8a6c48')); L.push(place(join(g), p, r, s)); }; crate([.9, .85, -8.2], [0, .4, .1], 1); crate([-1.6, 1.0, 1.3], [.1, .9, 0], .85); crate([4.6, -.6, 1.2], [.3, .4, .2], .9); crate([1.5, 3.08, 7.2], [0, .3, 0], .9);
	for (const [p, r] of [[[-1.7, 3.05, 4.9], [0, -1.6, 0]], [[1.6, .9, 2.6], [.3, 1.1, .1]], [[4.4, -.8, -6], [.2, 2.4, -.1]]]) L.push(place(join([paint(new THREE.LatheGeometry([[.001, -.8], [.1, -.84], [.13, -.7], [.17, -.66], [.16, -.2], [.12, .75], [.145, .8], [.145, .88], [.07, .88], [.065, .5], [.001, .5]].map(q => new THREE.Vector2(...q)), 14).rotateX(Math.PI / 2), (x, y, z) => mixC('#2f3532', '#5a7565', noise(x * 9, z * 5 + y * 8, 3) * 1.4 - .4)), paint(place(new THREE.BoxGeometry(.34, .16, .8), [0, -.2, -.2]), wood()), ...[-1, 1].flatMap(s => [-.45, .1].map(z => paint(place(cyl(.12, .12, .07, 12).rotateZ(Math.PI / 2), [s * .2, -.26, z]), '#4e3a25')))]), p, r)); // cannons
	{ const g = [paint(limb(new V3(0, 0, 0), new V3(0, 1.7, 0), .06, .05, 8), '#4d3c30'), paint(place(new THREE.TorusGeometry(.13, .03, 6, 14), [0, 1.83, 0]), '#4d3c30'), paint(limb(new V3(-.5, 1.5, 0), new V3(.5, 1.5, 0), .035, .035, 6), '#4d3c30'), paint(new THREE.TorusGeometry(.62, .055, 7, 18, 2.3).rotateZ(-Math.PI / 2 - 1.15).translate(0, .62, 0), '#4d3c30')]; for (const s of [-1, 1]) g.push(paint(place(new THREE.ConeGeometry(.14, .3, 4), [s * .6, .42, 0], [0, 0, s * -.4], [1, 1, .3]), '#5a4636')); L.push(place(join(g), [2.6, .1, 12.4], [1.25, .4, .2], 1.25)); } // anchor
	const g = join(L); return g;
}

// ---------------------------------------------------------------- light and colour, shared by everything down here
const LOOK = /* glsl */`
uniform float uT, uCau, uLamp; uniform vec3 uDeep, uMid, uTop, uK, uSunC, uAmb, uSunD, uLook; uniform sampler2D uN;
vec3 water(vec3 d) { return d.y > 0. ? mix(uMid, uTop, pow(d.y, 1.3)) : mix(uMid, uDeep, pow(-d.y, .6)); }
float web(vec2 p) { vec2 q = p + (texture2D(uN, p * .02 + uT * .004).xy - .5) * 3.; float a = texture2D(uN, q * .072 + uT * vec2(.011, .008)).x + texture2D(uN, q.yx * .083 - uT * vec2(.009, .012)).y; a = 1. - abs(a - 1.) * 2.2; return a * a * a * a * step(0., a); }
vec3 haze(vec3 c, vec3 w) { vec3 v = w - cameraPosition; float d = length(v); vec3 f = exp(-d * uK); return c * f + water(v / d) * (1. - f); }
vec3 lit(vec3 w, vec3 n) {
	float dep = max(0., ${WATER_Y.toFixed(2)} - w.y); vec3 down = exp(-dep * uK * vec3(.30, .62, .62)); float nl = dot(n, uSunD) * .55 + .45;
	vec3 l = uAmb * (.55 + .45 * n.y) * down + uSunC * nl * nl * down * (.72 + uCau * 2.6 * web(w.xz + uSunD.xz * dep * .6) * max(0., n.y * .7 + .3) * exp(-dep * .05));
	vec3 v = w - cameraPosition; float d = length(v); v /= d; return l + vec3(1., .95, .82) * uLamp * smoothstep(.80, .97, dot(v, uLook)) * (.35 + .65 * max(0., -dot(n, v))) * 2.4 / (1. + d * d * .035);
}`;

// c: { scene, camera, few: a phone, normals, sand }
export function createSeabed(c) {
	const { scene, camera } = c; few = c.few; const U = { uT: { value: 0 }, uCau: { value: 1 }, uLamp: { value: 0 }, uDeep: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uTop: { value: new THREE.Color() }, uK: { value: new V3() }, uSunC: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uSunD: { value: new V3(0, 1, 0) }, uLook: { value: new V3() }, uN: { value: c.normals } };
	const all = new THREE.Group(); all.visible = false; all.userData.skip = true; scene.add(all); const add = (m, order = 0) => { m.frustumCulled = false; m.userData.skip = true; m.renderOrder = order; all.add(m); return m; };
	const shader = (o, extra = {}) => new THREE.ShaderMaterial({ ...o, uniforms: { ...U, ...extra } });
	// ---- all living and lying things: colour per corner, tint per piece, swaying (bend), and for fish the beat of the tail
	const vs = /* glsl */`
		attribute vec3 color; attribute float bend; uniform float uT; varying vec3 vC, vW, vN;
		#ifdef FISH
		attribute vec2 beat; // phase, speed
		#endif
		void main() {
			vec3 p = position, n = normal; vC = color;
			#ifdef USE_INSTANCING_COLOR
			vC *= instanceColor;
			#endif
			#ifdef FISH
			float t = beat.x + uT * beat.y; p.x += sin(t + p.z * -5.5) * (.018 + .12 * max(0., .25 - p.z)); 
			#endif
			#ifdef USE_INSTANCING
			mat4 m = modelMatrix * instanceMatrix;
			#else
			mat4 m = modelMatrix;
			#endif
			vec4 w = m * vec4(p, 1.); vN = normalize(mat3(m) * n);
			#ifndef FISH
			w.x += bend * (sin(uT * .9 + w.x * .35 + w.z * .2) + .4 * sin(uT * 2.1 + w.z * .9)); w.z += bend * .7 * sin(uT * .75 + w.x * .25 + 1.);
			#endif
			vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w;
		}`, fs = LOOK + /* glsl */`
		varying vec3 vC, vW, vN;
		void main() {
			vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n; vec3 l = lit(vW, n), v = normalize(cameraPosition - vW), col = vC * l;
			#ifdef FISH
			col += l * pow(max(0., dot(reflect(-v, n), vec3(0., 1., 0.))), 6.) * .5; // scales
			#endif
			#ifdef GOLD
			col += vC * uSunC * pow(max(0., dot(reflect(-v, n), normalize(uSunD + v * .3))), 14.) * 2. + vC * .16;
			#endif
			gl_FragColor = vec4(haze(col, vW), 1.);
		}`;
	const reef = shader({ vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide }), gold = shader({ vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, defines: { GOLD: 1 } }), scaly = shader({ vertexShader: vs, fragmentShader: fs, side: THREE.DoubleSide, defines: { FISH: 1 } });
	// ---- the bed
	const N = 76, CELL = 2, gb = new THREE.PlaneGeometry(N * CELL, N * CELL, N, N).rotateX(-Math.PI / 2), base = Float32Array.from(gb.attributes.position.array); let cx = 1e9, cz = 1e9;
	const ground = add(new THREE.Mesh(gb, shader({ vertexShader: 'varying vec3 vW, vN; void main() { vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: LOOK + /* glsl */`
		uniform sampler2D uSand; uniform float uRiver; varying vec3 vW, vN;
		float h1(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
		float vn(vec2 p) { vec2 f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(p), h1(p + vec2(1., 0.)), f.x), mix(h1(p + vec2(0., 1.)), h1(p + 1.), f.x), f.y); }
		void main() {
			vec2 p = vW.xz - floor(cameraPosition.xz / 512.) * 512.; float d = distance(vW, cameraPosition), near = 1. - smoothstep(8., 26., d);
			float warp = vn(p * .22) * 5. + vn(p * .9) * .9, ph = p.x * 5.2 + p.y * 2.1 + warp * 2.4, rip = sin(ph), dr = cos(ph); // ripples the swell has left in the sand
			float rocky = smoothstep(.56, .74, vn(p * .11 + 3.) * .7 + vn(p * .47) * .3), weed = smoothstep(.5, .8, vn(p * .16 + 40.));
			vec3 n = normalize(vN + vec3(-dr * .30, 0., -dr * .12) * near * (1. - rocky) * (1. - uRiver * .6) + (vec3(vn(p * 7.), 0., vn(p * 7. + 9.)) - vec3(.5, 0., .5)) * near * mix(.18, .7, rocky));
			vec3 s = texture2D(uSand, p * .31).rgb, alb = mix(vec3(.62, .55, .40), vec3(.70, .62, .46), rip * .5 + .5) * (.55 + s * .75);
			alb = mix(alb, vec3(.24, .25, .22) * (.6 + .8 * vn(p * 3.3)), rocky * .85); alb = mix(alb, vec3(.17, .24, .10), weed * .45); alb = mix(alb, vec3(.27, .24, .15) * (.6 + .7 * vn(p * 2.3)), uRiver * .8);
			float grit = step(.965, h1(p * 26.)) * near; alb = mix(alb, vec3(.9, .85, .76) * (.4 + .6 * h1(p * 26. + 5.)), grit * .7); // bits of shell
			gl_FragColor = vec4(haze(alb * lit(vW, n), vW), 1.);
		}` }, { uSand: { value: c.sand }, uRiver: { value: 0 } })));
	function layBed(x, z) {
		cx = Math.round(x / 16) * 16; cz = Math.round(z / 16) * 16; const p = gb.attributes.position, n = gb.attributes.normal, W = N + 1; for (let i = 0; i < p.count; i++) p.array[i * 3 + 1] = bed(cx + base[i * 3], cz + base[i * 3 + 2]) + .03;
		const h = (i, j) => p.array[(clamp(j, 0, N) * W + clamp(i, 0, N)) * 3 + 1]; for (let j = 0, o = 0; j <= N; j++) for (let i = 0; i <= N; i++, o += 3) { const a = h(i - 1, j) - h(i + 1, j), b = h(i, j - 1) - h(i, j + 1), l = Math.hypot(a, CELL * 2, b); n.array[o] = a / l; n.array[o + 1] = CELL * 2 / l; n.array[o + 2] = b / l; }
		p.needsUpdate = n.needsUpdate = true; ground.position.set(cx, 0, cz);
	}
	// ---- the water all round, and its surface from below: the whole sky pressed into a bright round window overhead, a mirror outside it
	const dome = add(new THREE.Mesh(new THREE.SphereGeometry(118, 24, 16), shader({ side: THREE.BackSide, vertexShader: 'varying vec3 vD; void main() { vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(position + cameraPosition, 1.); }', fragmentShader: LOOK + 'varying vec3 vD; void main() { gl_FragColor = vec4(water(normalize(vD)), 1.); }' })), 3);
	const roof = add(new THREE.Mesh(new THREE.CircleGeometry(112, 48).rotateX(Math.PI / 2), shader({ side: THREE.DoubleSide, vertexShader: `varying vec3 vW; void main() { vW = vec3(position.x + cameraPosition.x, ${WATER_Y.toFixed(2)}, position.z + cameraPosition.z); gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`, fragmentShader: LOOK + /* glsl */`
		varying vec3 vW; vec2 nm(vec2 q) { return texture2D(uN, q).xy * 2. - 1.; }
		void main() {
			vec3 v = normalize(vW - cameraPosition); vec2 p = vW.xz; float d = distance(vW, cameraPosition);
			vec2 s = nm(p * .035 + uT * vec2(.012, .008)) * .55 + nm(p * .11 - uT * vec2(.018, .013)) * .4 + nm(p * .31 + uT * vec2(-.03, .035)) * .22 * exp(-d * .06);
			float y = v.y + dot(s, v.xz) * .55 + (s.x + s.y) * .06, win = smoothstep(.60, .74, y), rim = smoothstep(.55, .66, y) * (1. - smoothstep(.66, .80, y));
			vec3 out3 = normalize(vec3(v.xz * 1.33 + s * .8, max(.05, sqrt(max(0., 1. - 1.77 * dot(v.xz, v.xz))))).xzy); float sun = pow(max(0., dot(out3, uSunD)), 60.) * 9. + pow(max(0., dot(out3, uSunD)), 6.) * .7;
			vec3 up = uTop * (1.35 + .5 * y) + uSunC * sun * .8, mir = mix(uMid, uDeep, .35) * (1. + (s.x - s.y) * .9) + uTop * .35 * max(0., s.x + s.y);
			vec3 c = mix(mir, up, win) + uTop * rim * .35 * (1. + s.x);
			gl_FragColor = vec4(haze(c, vW), 1.);
		}` })), 2);
	// ---- sunbeams, drifting specks, bubbles, glints
	const beams = add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1, 1, 6), shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: /* glsl */`
		uniform vec3 uSunD; uniform float uT; varying vec2 vU; varying float vA; varying vec3 vW;
		void main() {
			vec3 o = instanceMatrix[3].xyz, dir = normalize(vec3(uSunD.x * .75, max(.66, uSunD.y), uSunD.z * .75)); float sd = instanceMatrix[0][0], len = 34.; vec3 side = normalize(cross(dir, o - cameraPosition + vec3(0., .01, 0.)));
			vU = vec2(uv.x, uv.y); vec3 w = o - dir * (1. - uv.y) * len + side * position.x * (1.2 + sd * 2.6) * (1.4 - uv.y * .5); vW = w;
			float far = length(o.xz - cameraPosition.xz); vA = (.45 + .55 * sin(uT * (.25 + sd * .3) + sd * 40.)) * smoothstep(34., 20., far) * smoothstep(1., 5., far); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
		}`, fragmentShader: LOOK + 'varying vec2 vU; varying float vA; varying vec3 vW; void main() { float a = sin(vU.x * 3.1416); a *= a * (.7 + .3 * sin(vU.x * 21. + uT * .4)); float k = a * vA * pow(vU.y, 1.6) * smoothstep(1., .96, vU.y) * exp(-distance(vW, cameraPosition) * uK.y); gl_FragColor = vec4((uTop * .5 + uSunC * .10) * k * uCau * .55, 1.); }' }), few ? 7 : 14), 5);
	const SN = few ? 260 : 620, BOX = 22, sp = new Float32Array(SN * 3); for (let i = 0; i < SN * 3; i++) sp[i] = Math.random() * BOX; const gs = new THREE.BufferGeometry(); gs.setAttribute('position', new THREE.BufferAttribute(sp, 3));
	add(new THREE.Points(gs, shader({ transparent: true, depthWrite: false, vertexShader: /* glsl */`
		uniform float uT; varying float vA; varying vec3 vW;
		void main() { vec3 p = position + vec3(sin(uT * .13 + position.y) * .6 + uT * .05, -uT * .035 + sin(uT * .2 + position.x) * .2, cos(uT * .11 + position.x) * .6); vec3 w = mod(p - cameraPosition + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)}; float d = length(w); vA = smoothstep(${(BOX / 2).toFixed(1)}, 4., d) * smoothstep(.4, 1.4, d); w += cameraPosition; vW = w; vec4 v = viewMatrix * vec4(w, 1.); gl_Position = projectionMatrix * v; gl_PointSize = min(6., (.8 + fract(position.x * 7.3) * 1.6) * projectionMatrix[1][1] * 5.5 / -v.z); if (w.y > ${WATER_Y.toFixed(2)}) vA = 0.; }`, fragmentShader: LOOK + 'varying float vA; varying vec3 vW; void main() { float r = length(gl_PointCoord - .5); if (r > .5) discard; gl_FragColor = vec4(vec3(.75, .8, .74) * lit(vW, vec3(0., 1., 0.)) * 1.3, vA * .42 * smoothstep(.5, .1, r)); }' })), 5);
	const BN = few ? 90 : 200, bp = new Float32Array(BN * 4).fill(-999), gu = new THREE.BufferGeometry(); gu.setAttribute('position', new THREE.BufferAttribute(new Float32Array(BN * 3), 3)); gu.setAttribute('q', new THREE.BufferAttribute(bp, 4)); let bi = 0; // x, y, z, size
	add(new THREE.Points(gu, shader({ transparent: true, depthWrite: false, vertexShader: 'attribute vec4 q; varying vec3 vW; void main() { vW = q.xyz; vec4 v = viewMatrix * vec4(q.xyz, 1.); gl_Position = projectionMatrix * v; gl_PointSize = q.y < -900. ? 0. : clamp(q.w * projectionMatrix[1][1] * uH / -v.z, 1., 90.); }'.replace('attribute', 'uniform float uH; attribute'), fragmentShader: LOOK + 'varying vec3 vW; void main() { vec2 p = gl_PointCoord * 2. - 1.; float r = length(p); if (r > 1.) discard; float rim = smoothstep(.55, .95, r) * smoothstep(1., .93, r), hi = smoothstep(.28, .05, length(p - vec2(-.32, -.42))), lo = smoothstep(.5, .2, length(p - vec2(.25, .5))) * .35; float a = rim * .75 + hi + lo * .5 + .06; vec3 l = lit(vW, vec3(0., 1., 0.)); gl_FragColor = vec4(haze((uTop * 1.6 + l * .5) * (.6 + hi * 2.), vW), clamp(a, 0., .95)); }' }, { uH: { value: 400 } })), 6);
	const GN = 40, gq = new Float32Array(GN * 4), gc = new Float32Array(GN * 3), gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(GN * 3), 3)); gg.setAttribute('q', new THREE.BufferAttribute(gq, 4)); gg.setAttribute('tint', new THREE.BufferAttribute(gc, 3));
	const glints = add(new THREE.Points(gg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uH, uT; attribute vec4 q; attribute vec3 tint; varying vec3 vT; void main() { vec4 v = viewMatrix * vec4(q.xyz, 1.); float tw = .55 + .45 * sin(uT * 3.1 + q.x * 7.); vT = tint * tw * exp(v.z * .045); gl_Position = projectionMatrix * v; gl_PointSize = clamp(q.w * (.7 + .3 * tw) * projectionMatrix[1][1] * uH / -v.z, 2., 120.); }', fragmentShader: 'varying vec3 vT; void main() { vec2 p = abs(gl_PointCoord * 2. - 1.); float r = length(p), s = exp(-r * 5.) + .5 * exp(-p.x * 22.) * (1. - p.y) + .5 * exp(-p.y * 22.) * (1. - p.x); gl_FragColor = vec4(vT * s * smoothstep(1., .6, r), 1.); }' }, { uH: { value: 400 } })), 6);
	// ---- weed, corals, stones: put down cell by cell round the swimmer
	const C3 = 3, REACH = few ? 30 : 42, kinds = {}, made = (name, cap) => { if (kinds[name]) return kinds[name]; const m = add(new THREE.InstancedMesh(SHAPES[name](), reef, cap)); m.setColorAt(0, col.set('#fff')); m.count = 0; return kinds[name] = m; };
	const CAP = few ? 150 : 300, dm = new THREE.Object3D(); let lx = 1e9, lz = 1e9, river = false;
	function plant(x, z) {
		lx = x; lz = z; river = inSeoul(x, z); const life = river ? RIVER_LIFE : SEA_LIFE, n = {}, I = Math.floor(x / C3), J = Math.floor(z / C3), r = Math.ceil(REACH / C3); for (const k in kinds) kinds[k].count = 0;
		for (const [name] of life) n[name] = 0;
		for (let j = J - r; j <= J + r; j++) for (let i = I - r; i <= I + r; i++) {
			const d = Math.hypot(i - I, j - J) * C3; if (d > REACH) continue; const X = i * C3, Z = j * C3, o = offshore(X, Z, SWIM_Y); if (o < 5) continue; const thick = river ? .8 : sm(.34, .7, noise(X * .035, Z * .035, 21)) * 1.5 + .12, inShip = !river && Math.abs(X - WRECK.x) < 14 && Math.abs(Z - WRECK.z) < 14;
			life.forEach(([name, p, s0, s1, tints], k) => {
				if (n[name] >= CAP) return; const deep = o > 40 ? name === 'kelp' ? .25 : 1 : name === 'kelp' ? 1.4 : .55, q = rnd(i, j, k * 7 + 1); if (q > p * thick * deep) return; const more = name === 'grass' || name === 'pebbles' ? 2 : 1;
				for (let t = 0; t < more && n[name] < CAP; t++) { const px = X + rnd(i, j, k * 7 + 2 + t * 90) * C3, pz = Z + rnd(i, j, k * 7 + 3 + t * 90) * C3, y = bed(px, pz), s = lerp(s0, s1, rnd(i, j, k * 7 + 4 + t * 90)); if (inShip && Math.abs(toWreck(_w.set(px, y + .5, pz), _w).x) < 3.4 && Math.abs(_w.z) < WRECK.L) continue; const H = name === 'kelp' ? 5.6 * s : 1.2 * s; if (y + H > WATER_Y - .1) { if (name === 'kelp' || y + .5 > WATER_Y) continue; }
					const m = made(name, CAP), at0 = n[name]++; dm.position.set(px, y - .02, pz); dm.rotation.set(0, rnd(i, j, k * 7 + 5 + t * 90) * 6.28, 0); dm.scale.setScalar(s); dm.updateMatrix(); m.setMatrixAt(at0, dm.matrix); m.setColorAt(at0, tints ? col.set(tints[Math.floor(rnd(i, j, k * 7 + 6) * tints.length)]).multiplyScalar(.75 + rnd(i, j, k * 7 + 8) * .4) : col.setScalar(.8 + rnd(i, j, k * 7 + 8) * .4)); }
			});
		}
		for (const name in kinds) { const m = kinds[name]; m.count = n[name] || 0; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; }
		ground.material.uniforms.uRiver.value = river ? 1 : 0;
	}
	// ---- fish: each shoal follows its own round, every fish keeps its place in it and darts away from the swimmer
	const SHOALS = { sea: [['mackerel', 30, .42, 2.6, 6], ['bream', 14, .6, 1.1, 5], ['tang', 16, .34, 1.1, 4], ['clown', 12, .24, .7, 2.5], ['rockfish', 7, .5, .5, 5], ['hairtail', 7, 1, 1.3, 7], ['tuna', 5, 1.7, 3.4, 9], ['shark', 1, 3.1, 1.7, 0]], river: [['bass', 12, .5, 1, 4], ['gold', 5, .75, .7, 3], ['eel', 3, .8, .6, 3], ['tang', 0, 1, 1, 1]] };
	const shoals = []; let waters = '';
	const painted = { tang: ['#1d56d8', '#ffd23a', .34], clown: ['#ff7a1c', '#ffffff', .2] }; // reef fish that no rod catches: high and flat, with stripes
	function fishGeo(id) {
		const q = painted[id]; if (!q) { const g = fishMesh(id).geometry.clone(); g.setAttribute('bend', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); return g; }
		const L = [paint(place(new THREE.SphereGeometry(.5, 16, 12), [0, 0, 0], [0, 0, 0], [.17, q[2] * 1.9, 1]), (x, y, z) => id === 'clown' ? [.23, -.02, -.33].some(k => Math.abs(z - k) < .05) ? q[1] : [.23, -.02, -.33].some(k => Math.abs(z - k) < .075) ? '#141414' : q[0] : z < -.3 || Math.abs(y - .05 + z * .2) < .035 && z < .2 ? q[1] : Math.abs(y) > q[2] * .8 ? '#0c1c50' : q[0])], tri = (P, c) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P.flat(), 3)); g.computeVertexNormals(); L.push(paint(g, c)); }, h = q[2];
		tri([[0, 0, -.42], [0, h * .8, -.72], [0, 0, -.6]], q[id === 'tang' ? 1 : 0]); tri([[0, 0, -.42], [0, 0, -.6], [0, -h * .8, -.72]], q[id === 'tang' ? 1 : 0]); tri([[0, h * .8, .2], [0, h * 1.25, -.1], [0, h * .5, -.36]], id === 'tang' ? '#0c1c50' : q[0]); tri([[0, -h * .8, .1], [0, -h * 1.2, -.12], [0, -h * .5, -.36]], id === 'tang' ? '#0c1c50' : q[0]); for (const s of [-1, 1]) { tri([[s * .07, -.02, .16], [s * .2, -.1, -.02], [s * .075, -.1, .06]], q[1]); L.push(paint(new THREE.SphereGeometry(.026, 6, 5).translate(s * .058, h * .2, .36), '#0a0a0a')); } return join(L);
	}
	function stock(kind) {
		waters = kind; for (const s of shoals) { all.remove(s.m); s.m.geometry.dispose(); s.m.dispose(); } shoals.length = 0;
		for (const [id, n0, size, v, wide] of SHOALS[kind]) { const n = few && n0 > 8 ? Math.ceil(n0 * .6) : n0; if (!n) continue; const g = fishGeo(id), beat = new Float32Array(n * 2), f = []; for (let i = 0; i < n; i++) { beat[i * 2] = Math.random() * 6.28; beat[i * 2 + 1] = (6 + Math.random() * 3) / Math.sqrt(size); const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * wide * .5; f.push({ o: new V3(Math.cos(a) * r, (Math.random() - .5) * wide * .3, Math.sin(a) * r), p: new V3(), v: new V3(), s: size * (.8 + Math.random() * .4), t: Math.random() * 9 }); } g.setAttribute('beat', new THREE.InstancedBufferAttribute(beat, 2)); const m = add(new THREE.InstancedMesh(g, scaly, n)); shoals.push({ id, m, f, v, wide, a: Math.random() * 6.28, r: 6 + Math.random() * 11, y: Math.random(), dir: Math.random() < .5 ? -1 : 1, c: null, big: size > 1.5 }); }
	}
	const T = new V3(), D = new V3(), Z = new V3(0, 0, 1);
	function swimFish(dt, me) {
		for (const s of shoals) {
			if (!s.c || Math.hypot(s.c.x - me.x, s.c.z - me.z) > 46) { const fresh = !s.c; let a = Math.random() * 6.28; for (let k = 0; k < 8; k++, a += .8) { const r = fresh ? 5 + Math.random() * 13 : 27, x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r; if (offshore(x, z, SWIM_Y) > (s.big ? 45 : 9)) { s.c = new V3(x, 0, z); break; } } s.m.visible = !!s.c; if (!s.c) continue; for (const f of s.f) f.p.set(s.c.x, -999, s.c.z); }
			s.a += dt * s.dir * s.v / s.r * .8; const x = s.c.x + Math.cos(s.a) * s.r, z = s.c.z + Math.sin(s.a) * s.r, b = bed(x, z), room = WATER_Y - b, y = b + clamp(room * (s.id === 'rockfish' || s.id === 'eel' ? .12 : s.id === 'clown' ? .2 : .3 + s.y * .4), .4, 9);
			for (let i = 0; i < s.f.length; i++) {
				const f = s.f[i]; f.t += dt; T.set(x + f.o.x + Math.sin(f.t * .7) * .5, y + f.o.y + Math.sin(f.t * .9 + i) * .25, z + f.o.z + Math.cos(f.t * .6) * .5); if (f.p.y < -900) f.p.copy(T);
				D.subVectors(T, f.p); const l = D.length(), top = s.v * (l > 3 ? 1.8 : 1.1); D.multiplyScalar(Math.min(top, l * .9) / (l || 1)); const mx = f.p.x - me.x, my = f.p.y - me.y, mz = f.p.z - me.z, m = Math.hypot(mx, my, mz); if (!s.big && m < 3.2) D.add(T.set(mx, my * .6, mz).multiplyScalar((3.2 - m) * 3.4 / (m || 1)));
				f.v.lerp(D, 1 - Math.exp(-(m < 3.2 && !s.big ? 6 : 2.2) * dt)); f.p.addScaledVector(f.v, dt); const lo = bed(f.p.x, f.p.z) + .18 * f.s; if (f.p.y < lo) f.p.y = lo; if (f.p.y > WATER_Y - .25) f.p.y = WATER_Y - .25;
				D.copy(f.v); D.y *= .6; if (D.lengthSq() > 1e-4) { D.normalize(); const yaw = Math.atan2(D.x, D.z); dm.rotation.set(-Math.asin(clamp(D.y, -.7, .7)), yaw, 0, 'YXZ'); } dm.position.copy(f.p); dm.scale.setScalar(f.s); dm.updateMatrix(); s.m.setMatrixAt(i, dm.matrix);
			}
			dm.rotation.order = 'XYZ'; s.m.instanceMatrix.needsUpdate = true;
		}
	}
	// ---- jellyfish: a beating bell and arms, a faint light of their own at night
	const JN = few ? 6 : 11, jelly = (() => {
		const L = [paint(new THREE.LatheGeometry([[.001, .3], [.12, .29], [.23, .22], [.3, .1], [.31, 0], [.27, -.03], [.2, .06], [.001, .16]].map(q => new THREE.Vector2(...q)), 18), (x, y, z) => mixC('#ffffff', '#ff9ad0', Math.pow(Math.abs(Math.sin(Math.atan2(z, x) * 4)), 6) + Math.hypot(x, z)), .0)]; R.seed(61);
		for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28, r = i % 3 ? .27 : .09, l = i % 3 ? .9 : .6, P = []; for (let k = 0; k <= 7; k++) { const u = k / 7; P.push([Math.cos(a) * r * (1 - u * .3) + Math.sin(u * 9 + i) * .03, -u * l, Math.sin(a) * r * (1 - u * .3), i % 3 ? .006 : .035 * (1 - u)]); } L.push(paint(ribbon(P, [-Math.sin(a), Math.cos(a)]), '#ffd8ee')); }
		const m = add(new THREE.InstancedMesh(join(L), shader({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'attribute vec3 color; uniform float uT; varying vec3 vC, vW, vN; void main() { vec3 p = position; float ph = instanceMatrix[3].x * 2. + uT * 2.2, b = sin(ph); if (p.y > -.035) p.xz *= 1. + b * .13 * (1. - p.y * 2.5); else { p.x += sin(ph - p.y * 5.) * .07 * -p.y; p.z += cos(ph * .8 - p.y * 4.) * .06 * -p.y; } p.y *= 1. - b * .08; vC = color * instanceColor; vec4 w = instanceMatrix * vec4(p, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: LOOK + 'varying vec3 vC, vW, vN; void main() { vec3 v = normalize(cameraPosition - vW); float e = pow(1. - abs(dot(normalize(vN), v)), 1.6); vec3 l = lit(vW, vec3(0., 1., 0.)); gl_FragColor = vec4(haze(vC * (l * (.5 + e) + .05 + e * .10), vW), .22 + .55 * e); }' }), JN), 5);
		m.setColorAt(0, col.set('#fff')); return { m, L: Array.from({ length: JN }, (_, i) => ({ p: null, s: .7 + Math.random() * .9, t: Math.random() * 9, c: ['#ff9ad0', '#9ad8ff', '#d0b0ff'][i % 3] })) };
	})();
	function drift(dt, me) {
		jelly.m.visible = !river; if (river) return; jelly.L.forEach((q, i) => {
			if (!q.p || Math.hypot(q.p.x - me.x, q.p.z - me.z) > 34) { const a = Math.random() * 6.28, r = q.p ? 28 : 5 + Math.random() * 22, x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r, b = bed(x, z); q.p = new V3(x, b < -5 ? lerp(b + 2, WATER_Y - 1, Math.random()) : -999, z); jelly.m.setColorAt(i, col.set(q.c)); jelly.m.instanceColor.needsUpdate = true; }
			q.t += dt; const up = Math.max(0, Math.sin(q.p.x * 2 + U.uT.value * 2.2 + 1.2)); q.p.y += (up * .3 - .12) * dt * (q.p.y > WATER_Y - 1 ? -1 : 1); q.p.x += Math.sin(q.t * .2 + i) * .06 * dt; dm.position.copy(q.p); dm.rotation.set(Math.sin(q.t * .5) * .16, q.t * .1, Math.cos(q.t * .4) * .16); dm.scale.setScalar(q.s); dm.updateMatrix(); jelly.m.setMatrixAt(i, dm.matrix);
		}); jelly.m.instanceMatrix.needsUpdate = true;
	}
	// ---- the ship is built when somebody comes near it for the first time
	let ship = null; const nearShip = p => Math.hypot(p.x - WRECK.x, p.z - WRECK.z) < 85;
	function wreck(p) { if (!WRECK.y && WRECK.x) WRECK.y = bed(WRECK.x, WRECK.z) - .3; const on = !!WRECK.x && nearShip(p); if (on && !ship) { ship = add(new THREE.Mesh(wreckShape(), reef)); ship.matrixAutoUpdate = false; const a = fromWreck(0, 0, 0), m = new THREE.Matrix4().makeBasis(fromWreck(1, 0, 0).sub(a), fromWreck(0, 1, 0).sub(a), fromWreck(0, 0, 1).sub(a)).setPosition(a); ship.matrix.copy(m); ship.matrixWorldNeedsUpdate = true; } if (ship) ship.visible = on; }
	// ---------------------------------------------------------------- each frame
	const bubble = (x, y, z, s) => { const k = bi++ % BN * 4; bp[k] = x; bp[k + 1] = y; bp[k + 2] = z; bp[k + 3] = s; };
	let was = false, far0 = 0; const S1 = new THREE.Color(), S2 = new THREE.Color();
	return {
		U, reef, gold, bubble, SHAPES, paint, place, join, limb, lump, mixC, get river() { return river; }, group: all, get under() { return was; },
		// is the camera below the surface? Then everything is there from this picture on. who: the swimmer (fish keep away from him)
		update(dt, on, who) {
			if (on !== was) { was = on; all.visible = on; if (on) { far0 = camera.far; camera.far = 130; } else if (camera.far === 130) camera.far = far0; camera.updateProjectionMatrix(); if (!on) bp.fill(-999); }
			if (!on) return; const p = camera.position; U.uT.value += dt; camera.getWorldDirection(U.uLook.value);
			if (Math.abs(p.x - cx) > 12 || Math.abs(p.z - cz) > 12) layBed(p.x, p.z); if (Math.hypot(p.x - lx, p.z - lz) > 6) plant(p.x, p.z);
			const kind = river ? 'river' : 'sea'; if (kind !== waters) stock(kind); swimFish(Math.min(dt, .05), who); drift(dt, p); wreck(p);
			for (let i = 0; i < beams.count; i++) { const G = 15, k = i % 5, l = i / 5 | 0, I = Math.floor(p.x / G) - 2 + k, J = Math.floor(p.z / G) - 1 + l; dm.position.set((I + rnd(I, J, 71)) * G, WATER_Y, (J + rnd(I, J, 72)) * G); dm.rotation.set(0, 0, 0); dm.scale.setScalar(.05 + rnd(I, J, 73)); dm.updateMatrix(); beams.setMatrixAt(i, dm.matrix); } beams.instanceMatrix.needsUpdate = true;
			for (let k = 0; k < BN * 4; k += 4) if (bp[k + 1] > -900) { const s = bp[k + 3], i = k >> 2; bp[k + 1] += (.55 + s * 9) * dt; bp[k] += Math.sin(U.uT.value * 5 + i) * .22 * dt; bp[k + 2] += Math.cos(U.uT.value * 4.3 + i * 2) * .22 * dt; bp[k + 3] = Math.min(.09, s * (1 + dt * .06)); if (bp[k + 1] > WATER_Y - .04) bp[k + 1] = -999; } gu.attributes.q.needsUpdate = true;
			const h = c.height(); for (const o of [glints]) o.material.uniforms.uH.value = h / 2; all.children.forEach(o => { if (o.isPoints && o.material.uniforms.uH) o.material.uniforms.uH.value = h / 2; });
		},
		// L: [{ x, y, z, s: size, c: colour }]
		glint(L) { gg.setDrawRange(0, Math.min(GN, L.length)); for (let i = 0; i < Math.min(GN, L.length); i++) { const q = L[i]; gq.set([q.x, q.y, q.z, q.s], i * 4); col.set(q.c); gc.set([col.r, col.g, col.b], i * 3); } gg.attributes.q.needsUpdate = gg.attributes.tint.needsUpdate = true; },
		// the light of the hour, after updateSky() has set the one for the city; st: { el: height of the sun, dir, night, grey, sun, hemi }
		light(st) {
			if (!was) return; const day = clamp((st.el + .08) * 3.2, 0, 1) * (1 - st.grey * .35), dep = Math.max(0, WATER_Y - camera.position.y), dim = Math.exp(-dep * .022), k = .045 + .955 * day;
			U.uCau.value = day * (1 - st.grey * .75); U.uSunD.value.set(st.dir.x, Math.max(.35, st.dir.y), st.dir.z).normalize();
			if (river) { U.uDeep.value.setRGB(.020, .040, .018); U.uMid.value.setRGB(.070, .125, .055); U.uTop.value.setRGB(.24, .36, .18); U.uK.value.set(.17, .115, .16); }
			else { U.uDeep.value.setRGB(.004, .040, .085); U.uMid.value.setRGB(.014, .165, .245); U.uTop.value.setRGB(.13, .58, .68); U.uK.value.set(.072, .040, .034); }
			for (const u of [U.uDeep, U.uMid, U.uTop]) u.value.multiplyScalar(k * dim); U.uSunC.value.setRGB(1.5, 1.45, 1.3).multiplyScalar(day * day); U.uAmb.value.setRGB(.56, .66, .70).multiplyScalar(.05 + .95 * day);
			U.uLamp.value = clamp(1 - day * Math.exp(-dep * .05) * 1.7, 0, 1);
			const down = Math.exp(-dep * U.uK.value.y * .6); st.sun.intensity *= .5 * down; st.sun.color.lerp(S1.setRGB(.35, .9, 1), .55); st.hemi.intensity = (.5 + .5 * day) * down + U.uLamp.value * .35; st.hemi.color.lerp(S2.setRGB(.35, .8, .95), .8);
			scene.fog.color.copy(U.uMid.value); scene.fog.density = river ? .085 : .034; scene.environmentIntensity *= .35 * down;
		},
	};
}
