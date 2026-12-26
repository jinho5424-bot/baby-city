// The hall of a bank: what buildings.js adds to the room when it is one (R.grand). Marble columns, a coffered ceiling with brass
// chandeliers, a floor with the bank's emblem, tellers behind glass, pictures and a big clock.
import * as THREE from 'three';
import { kit, slab, cyl, box, turned } from './roomkit.js';
import { photo } from './goods.js';
import { shaft, foot, head, emblem } from './bankfront.js';
const PI = Math.PI, H = PI / 2, IVORY = 'gloss:#efe6d3', SAND = 'gloss:#d9ccb2', DEEP = 'gloss:#1f4a3a';

export const lampsAt = (w, d, h) => { const l = [], nx = w > 25 ? 3 : 2; for (let i = 0; i < nx; i++) for (const s of [-1, 1]) l.push([((i + .5) / nx - .5) * w * .92, h - 2.1, s * d * .24, 1.6, 'grand']); return l; };
function chandelier() {
	const q = kit(); q.add('gold', cyl(.02, .02, 1.5, 8), 0, 1.35, 0).add('gold', turned([[0, 0], [.09, .06], [.05, .2], [.12, .32], [.04, .5], [.03, .7]], 16), 0, .05, 0).add('gold', cyl(.12, .16, .06, 16), 0, 2.06, 0);
	for (const [r, y, n] of [[.85, 0, 10], [.5, .32, 6]]) { q.add('gold', new THREE.TorusGeometry(r, .025, 6, 32), 0, y, 0, H); for (let i = 0; i < n; i++) { const a = i / n * PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; q.add('gold', cyl(.05, .03, .05, 10), x, y + .04, z).add('lamp', new THREE.SphereGeometry(.075, 10, 8), x, y + .13, z); if (i % 2) q.add('gold', cyl(.01, .01, r, 6), x / 2, y + .06, z / 2, 0, -a, H); } }
	return q;
}
export function columnsIn(room, { k, w, d, h, cx, solids, taken }) { // two rows along the aisle, where nothing else stands
	const sh = shaft(.4, h - 1.75), ft = foot(.4), hd = head(.4), one = kit().add('gloss:#c9bda4', slab(1.2, .18, 1.2), 0, .09, 0).add(IVORY, ft, 0, .18, 0).add('gloss:#e6d9c0', sh, 0, .6, 0).add('gold', hd, 0, h - 1.2, 0).add(IVORY, slab(1.25, .16, 1.25), 0, h - .66, 0);
	for (const s of [-1, 1]) for (let z = -d / 2 + 2.6; z < d / 2 - 2.6; z += 4.3) { const x = s * Math.min(4.2, w * .16); if (taken.some(q => x + .65 > q[0] && x - .65 < q[2] && z + .65 > q[1] && z - .65 < q[3])) continue; k.put(one, x, 0, z); solids.push({ x0: cx + x - .55, x1: cx + x + .55, z0: z - .55, z1: z + .55, h, kind: 'prop' }); taken.push([x - .75, z - .75, x + .75, z + .75]); }
}
export function hall(room, { k, w, d, h, lamps, tellers, vault }) {
	const beam = (x, z, a, b) => { k.add(IVORY, slab(a, .5, b), x, h - .25, z).add('gold', slab(a > b ? a : a + .03, .035, a > b ? b + .03 : b), x, h - .47, z); };
	for (let i = 0, n = Math.round(w / 3.4); i <= n; i++) beam(-w / 2 + i / n * w, 0, .32, d); for (let i = 0, n = Math.round(d / 3.4); i <= n; i++) beam(0, -d / 2 + i / n * d, w, .3);
	const c = chandelier(); for (const [x, y, z] of lamps) if (!vault || x < vault.lo - 1 || z < vault.z - 1.2) k.put(c, x, y, z);
	// side walls: flat columns, a moulding, big pictures in gold frames
	for (const s of [-1, 1]) { k.add(IVORY, slab(.16, .3, d), s * (w / 2 - .08), h - 1.1, 0).add('gold', slab(.18, .04, d), s * (w / 2 - .09), h - 1.27, 0); let i = 0; for (let z = -d / 2 + .5; z < d / 2 - .4; z += 3.6, i++) { if (s > 0 && vault && z > vault.z - .3) break; k.add(IVORY, slab(.12, h - 1.25, .6), s * (w / 2 - .06), (h - 1.25) / 2, z).add('gold', slab(.14, .3, .7), s * (w / 2 - .07), h - 1.45, z).add(SAND, slab(.16, .4, .7), s * (w / 2 - .08), .2, z); const m = z + 1.8; if (m < d / 2 - 1.6 && !(s > 0 && vault && m > vault.z - 1.4)) { const q = kit().add('gold', box(2.3, 1.6, .06, .01), 0, 0, .03).add('photo', photo(2.06, 1.36, i * 3 + s + 2), 0, 0, .064); k.put(q, s * (w / 2 - .01), 3.5, m, -s * H); } } }
	for (const z of [-d / 2 + .09, d / 2 - .09]) k.add(IVORY, slab(w, .3, .16), 0, h - 1.1, z).add('gold', slab(w, .04, .18), 0, h - 1.27, z);
	// over the door: a clock; on the back wall: the emblem
	const cl = kit().add('gold', new THREE.TorusGeometry(.62, .06, 8, 36), 0, 0, .06).add('gloss:#fbf8ee', cyl(.6, .6, .05, 36), 0, 0, .03, H).add('black', slab(.05, .4, .02), .1, .14, .08, 0, 0, -.7).add('black', slab(.035, .52, .02), -.12, .2, .09, 0, 0, .5); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; cl.add('black', slab(.03, i % 3 ? .07 : .13, .01), Math.sin(a) * .5, Math.cos(a) * .5, .06, 0, 0, -a); } k.put(cl, 0, 3.7, -d / 2 + .02);
	const em = kit(); emblem((m, g, col, x, y, z) => em.add('gold', g.index ? g : g, x, y, z), 0, 0, 0, .75); k.put(em, tellers.x, h - 2.15, d / 2 - .12, PI);
	// floor: a green border and a round inlay in the middle of the aisle
	const y = .004; for (const s of [-1, 1]) k.add(DEEP, slab(.22, .004, d - 1.6), s * (w / 2 - .8), y, 0).add(DEEP, slab(w - 1.6, .004, .22), 0, y, s * (d / 2 - .8)); const mz = -d * .12; k.add(DEEP, cyl(1.9, 1.9, .005, 48), 0, y, mz).add('gloss:#e9dcc0', cyl(1.62, 1.62, .006, 48), 0, y + .001, mz).add('gloss:#c79a3e', new THREE.RingGeometry(1.16, 1.24, 48).rotateX(-H), 0, y + .006, mz); for (let i = 0; i < 8; i++) { const a = i * PI / 4, l = i % 2 ? .75 : 1.1; k.add(i % 2 ? 'gloss:#c79a3e' : DEEP, new THREE.CircleGeometry(l, 3).scale(.16, 1, 1).translate(0, l * .5, 0).rotateX(-H).rotateY(a), 0, y + .007 + i * .0002, mz); }
	// tellers: glass with brass posts over the counter, numbers, ropes in front
	const { x, z, w: tw, n } = tellers, step = tw / n; for (let i = 0; i <= n; i++) { const X = x - tw / 2 + i * step; k.add('gold', cyl(.025, .025, 1.15, 10), X, 1.62, z - .1).add('gold', new THREE.SphereGeometry(.045, 10, 8), X, 2.22, z - .1); }
	k.add('gold', slab(tw, .04, .04), x, 2.17, z - .1); for (let i = 0; i < n; i++) { const X = x - tw / 2 + (i + .5) * step; k.add('glass', slab(step - .08, .72, .012), X, 1.78, z - .1).add(DEEP, slab(.34, .24, .03), X, 2.36, z - .1).add('gloss:#f4e7c0', slab(.22, .03, .006), X, 2.41, z - .12); for (let j = 0; j <= i; j++) k.add('gold', cyl(.022, .022, .01, 10), X + (j - i / 2) * .07, 2.32, z - .12, H); }
	const post = kit().add('gold', cyl(.16, .18, .04, 20), 0, .02, 0).add('gold', cyl(.022, .022, .92, 10), 0, .48, 0).add('gold', new THREE.SphereGeometry(.045, 10, 8), 0, .97, 0), rope = kit().add('dye:#7a1f2a', new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(-.75, .88, 0), new THREE.Vector3(0, .5, 0), new THREE.Vector3(.75, .88, 0)), 12, .022, 6)); const m = Math.floor((tw - 1) / 1.5);
	for (let i = 0; i <= m; i++) { const X = x - m * .75 + i * 1.5; k.put(post, X, 0, z - 2.1); if (i < m) k.put(rope, X + .75, 0, z - 2.1); }
}
