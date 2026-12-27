// Street furniture and litter: thousands of small things, of which only the ones near the camera and in view are ever sent to the
// graphics card. One instanced draw per kind, whatever the size of the city; the lists are rebuilt only when the set of visible
// cells changes.
import * as THREE from 'three';
import { merge, xf } from './models.js';
import { WET } from './wetness.js';

const CELL = 16, SHADOW = 100;
const col = new THREE.Color();
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (a, b, h, s = 10, open = false) => new THREE.CylinderGeometry(a, b, h, s, 1, open), S = (r, s = 8, t = 6) => new THREE.SphereGeometry(r, s, t);
const T = (r, t, s = 14, q = 5) => new THREE.TorusGeometry(r, t, q, s), P = (w, h) => new THREE.PlaneGeometry(w, h);
const HALF = Math.PI / 2;
// parts: [geometry, colour, position, rotation, scale]; colour 0xffffff parts take each instance's own colour
// what each part is made of: [metalness, roughness, corrugated steel 0/1]. Steel and dark metal parts are bare metal; on painted
// metal things (paint: 1 in KINDS) every other part is enamel paint over steel; the rest stays plain and matt
function lookOf(c, D, first) {
	if (c === STEEL) return [.85, .32, 0];
	if (D.paint && c === DARK) return [.6, .45, 0];
	if (D.paint && c !== BLK && c !== WOOD && c !== LEAF) return [.18, .4, D.ridged && first ? 1 : 0];
	return [0, .78, 0];
}
function make(parts, D = {}) {
	const cs = [];
	const g = merge(parts.map(([geo, c, p, r, s], i) => { const q = xf(geo, p, r, s); cs.push([(q.index ? q.index.count : q.attributes.position.count), c, i === 0]); return q; }));
	const n = g.attributes.position.count, a = new Float32Array(n * 3), L = new Float32Array(n * 3); let i = 0;
	for (const [k, c, first] of cs) { col.set(c); const l = lookOf(c, D, first); for (let e = i + k; i < e; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; L.set(l, i * 3); } }
	g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.setAttribute('aLook', new THREE.BufferAttribute(L, 3)); g.deleteAttribute('uv');
	return g;
}
const W = 0xffffff, BLK = 0x1c1d1f, STEEL = 0x9aa0a4, DARK = 0x3a3d40, WOOD = 0x8a6540, LEAF = 0x4a7a35;
const bag = (x, z, s, c = W) => [[S(.3, 9, 6), c, [x, .24 * s, z], [0, x * 9, 0], [s, .85 * s, s * .95]], [new THREE.ConeGeometry(.1, .2, 6), c, [x, .55 * s, z], [.2, 0, .1], s]];
const wheel = (x, y, r) => [[T(r, .022, 18, 4), BLK, [x, y, 0]], [C(.03, .03, .06, 6), STEEL, [x, y, 0], [HALF, 0, 0]], [B(r * 1.9, .008, .008), STEEL, [x, y, 0], [0, 0, .5]], [B(r * 1.9, .008, .008), STEEL, [x, y, 0], [0, 0, 1.55]], [B(r * 1.9, .008, .008), STEEL, [x, y, 0], [0, 0, 2.6]]];
const rod = (x0, y0, x1, y1, r, c, z = 0) => [C(r, r, Math.hypot(x1 - x0, y1 - y0), 6), c, [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, Math.atan2(y1 - y0, x1 - x0) - HALF]];
// r: metres to which it is drawn (about where it shrinks to a few pixels); sh: casts a shadow; box: collision half sizes and height
const KINDS = {
	bag: { r: 70, sh: 1, parts: () => bag(0, 0, 1) },
	bags: { r: 80, sh: 1, parts: () => [...bag(-.35, 0, 1), ...bag(.25, .15, 1.15), ...bag(.02, -.35, .9), ...bag(-.02, .02, .8).map(([g, c, p, r, s]) => [g, c, [p[0], p[1] + .42, p[2]], r, s]), [B(.5, .36, .4), 0xb08a5c, [.75, .18, -.1], [0, .5, 0]]] },
	carton: { r: 65, sh: 1, parts: () => [[B(.55, .4, .42), W, [0, .2, 0]], [B(.26, .012, .42), W, [-.36, .36, 0], [0, 0, .6]], [B(.26, .012, .42), W, [.36, .36, 0], [0, 0, -.6]], [B(.06, .404, .425), 0xd8c49a, [0, .2, 0]]] },
	cartons: { r: 75, sh: 1, parts: () => [[B(.6, .42, .5), W, [0, .21, 0]], [B(.5, .36, .42), W, [.05, .6, .02], [0, .3, 0]], [B(.44, .3, .4), W, [.6, .15, .05], [0, -.4, 0]], [B(.9, .03, .6), W, [-.5, .3, -.1], [0, .2, 1.1]]] },
	pcrate: { r: 65, sh: 1, parts: () => { const o = []; for (const y of [0, .3]) { for (const s of [-1, 1]) o.push([B(.46, .27, .02), W, [0, y + .14, s * .16]], [B(.02, .27, .34), W, [s * .22, y + .14, 0]]); o.push([B(.44, .02, .32), W, [0, y + .02, 0]]); for (let i = 0; i < 6; i++) o.push([C(.035, .035, .24, 6), 0x3a5a2a, [-.14 + i % 3 * .14, y + .15, -.07 + (i > 2) * .14]]); } return o; } },
	cone: { r: 80, sh: 1, parts: () => [[B(.4, .03, .4), 0xd8481c, [0, .015, 0]], [C(.03, .15, .66, 12), 0xe8561e, [0, .36, 0]], [C(.075, .105, .16, 12), 0xf2f2ee, [0, .42, 0]]] },
	bollard: { paint: 1, r: 90, sh: 1, parts: () => [[C(.07, .07, .85, 10), W, [0, .42, 0]], [S(.07, 10, 5), W, [0, .85, 0]], [C(.073, .073, .1, 10), 0xe8c33a, [0, .68, 0]]] },
	board: { r: 80, sh: 1, parts: () => [[B(.62, 1.06, .04), BLK, [0, .56, .17], [-.2, 0, 0]], [B(.62, 1.06, .04), BLK, [0, .56, -.17], [.2, 0, 0]]] },
	stool: { r: 60, sh: 1, parts: () => [[C(.16, .16, .03, 12), W, [0, .44, 0]], [C(.12, .17, .43, 8, true), W, [0, .22, 0]]] },
	ptable: { r: 80, sh: 1, box: [.4, .4, .72], parts: () => [[C(.45, .45, .035, 18), W, [0, .71, 0]], [C(.035, .035, .7, 8), STEEL, [0, .35, 0]], [C(.25, .28, .04, 12), DARK, [0, .02, 0]], [C(.032, .032, .2, 7), 0x2e6b35, [.14, .83, .05]], [C(.032, .032, .2, 7), 0x2e6b35, [.2, .83, -.08]], [C(.11, .08, .05, 10), 0xc9c9c4, [-.1, .755, .06]], [C(.09, .07, .02, 10), 0xc8452e, [-.1, .775, .06]]] },
	bike: { r: 85, sh: 1, parts: () => [...wheel(-.52, .34, .33), ...wheel(.52, .34, .33), rod(-.52, .34, -.15, .3, .016, W), rod(-.15, .3, .38, .78, .02, W), rod(-.24, .8, .36, .8, .02, W), rod(-.52, .34, -.22, .74, .014, W), rod(-.15, .3, -.26, .9, .018, W), rod(.52, .34, .36, .98, .018, W), [B(.26, .05, .13), BLK, [-.28, .93, 0]], [B(.03, .03, .52), BLK, [.35, 1, 0]], [C(.09, .09, .015, 12), DARK, [-.15, .3, .03], [HALF, 0, 0]], [B(.3, .2, .34), DARK, [.62, .82, 0]]] },
	scooter: { r: 90, sh: 1, parts: () => [[T(.2, .06, 16, 6), BLK, [-.55, .24, 0]], [T(.2, .06, 16, 6), BLK, [.55, .24, 0]], [B(.85, .1, .3), W, [0, .3, 0]], [B(.62, .34, .3), W, [-.36, .55, 0]], [B(.7, .09, .28), BLK, [-.32, .76, 0]], [B(.08, .72, .36), W, [.4, .66, 0], [0, 0, .28]], [B(.05, .04, .64), BLK, [.32, 1.02, 0]], [S(.1, 8, 6), 0xf4f0dc, [.46, .92, 0]], [B(.44, .42, .44), 0xb52a22, [-.6, 1.04, 0]]] },
	mailbox: { paint: 1, r: 90, sh: 1, box: [.25, .22, 1.2], parts: () => [[B(.46, .8, .4), 0xc0281e, [0, .72, 0]], [C(.2, .2, .46, 12), 0xc0281e, [0, 1.1, 0], [0, 0, HALF]], [B(.28, .04, .02), BLK, [0, .98, .205]], [B(.3, .2, .01), 0xf0ece0, [0, .72, .203]], [B(.4, .32, .34), DARK, [0, .16, 0]]] },
	recycle: { paint: 1, r: 95, sh: 1, box: [1.5, .4, 1.1], parts: () => [0x2a66a8, 0x3a8a48, 0xd8a928, 0x6a6e72].flatMap((c, i) => [[B(.68, .95, .7), c, [-1.08 + i * .72, .5, 0]], [B(.7, .08, .74), DARK, [-1.08 + i * .72, 1.01, 0]], [B(.34, .12, .02), BLK, [-1.08 + i * .72, .82, .355]], [B(.3, .24, .01), 0xf2f2ee, [-1.08 + i * .72, .5, .355]]]) },
	vending: { paint: 1, r: 110, sh: 1, box: [.5, .4, 1.9], parts: () => { const o = [[B(1, 1.85, .75), W, [0, .95, 0]], [B(.86, .8, .02), 0xdfe8ea, [0, 1.32, .38]], [B(.6, .16, .02), BLK, [0, .4, .38]], [B(.12, .2, .02), DARK, [.38, .75, .38]]]; for (let i = 0; i < 12; i++) o.push([C(.04, .04, .18, 6), [0xc8302a, 0x2a5ab0, 0x3a9a4a, 0xe8b22a][i * 5 % 4], [-.3 + i % 6 * .12, 1.5 - (i > 5) * .34, .4]]); return o; } },
	pallet: { r: 80, sh: 1, parts: () => { const o = []; for (let i = 0; i < 5; i++) o.push([B(1.2, .02, .14), WOOD, [0, .14, -.42 + i * .21]]); for (const x of [-.53, 0, .53]) o.push([B(.1, .1, 1), WOOD, [x, .07, 0]]); return o; } },
	goods: { r: 95, sh: 1, box: [.6, .5, 1.2], parts: () => [[B(1.2, .14, 1), WOOD, [0, .07, 0]], [B(.56, .5, .48), W, [-.29, .4, -.24]], [B(.56, .5, .48), W, [.29, .4, -.24]], [B(.56, .5, .48), W, [-.29, .4, .25]], [B(.56, .5, .48), W, [.29, .4, .25]], [B(.56, .5, .48), W, [-.1, .91, 0], [0, .15, 0]]] },
	drum: { paint: 1, r: 90, sh: 1, box: [.3, .3, .9], parts: () => [[C(.29, .29, .88, 14), W, [0, .44, 0]], [C(.305, .305, .03, 14), W, [0, .3, 0]], [C(.305, .305, .03, 14), W, [0, .6, 0]], [C(.26, .26, .01, 14), DARK, [0, .885, 0]]] },
	tires: { r: 80, sh: 1, parts: () => [0, 1, 2].map(i => [T(.24, .1, 14, 6), BLK, [i * .03, .1 + i * .19, 0], [HALF, 0, 0]]) },
	container: { paint: 1, ridged: 1, r: 330, sh: 1, box: [3.05, 1.22, 2.6], parts: () => { const o = [[B(6, 2.5, 2.4), W, [0, 1.3, 0]]]; for (let i = 0; i < 20; i++) for (const s of [-1, 1]) o.push([B(.14, 2.3, .06), W, [-2.85 + i * .3, 1.3, s * 1.21]]); for (const z of [-.6, .6]) for (const q of [-.25, .25]) o.push([C(.025, .025, 2.3, 6), STEEL, [3.03, 1.3, z + q]]); for (const x of [-3, 3]) for (const z of [-1.2, 1.2]) o.push([B(.14, 2.6, .14), W, [x, 1.3, z]]); return o; } },
	flowers: { r: 80, sh: 1, parts: () => { const o = [[B(1.1, .4, .42), 0x9a8672, [0, .2, 0]], [B(1, .04, .34), 0x3c2a1c, [0, .4, 0]]]; for (let i = 0; i < 14; i++) { const x = -.45 + i % 7 * .15, z = (i > 6) * .16 - .08, h = .1 + i * 7 % 5 * .03; o.push([S(.07, 5, 4), LEAF, [x, .43, z], [0, i, 0], [1, .8, 1]], [S(.05, 5, 4), i % 3 ? W : 0xf4e06a, [x, .47 + h, z]]); } return o; } },
	pots: { r: 80, sh: 1, parts: () => [[S(.3, 12, 8), 0x5a3524, [0, .34, 0], [0, 0, 0], [1, 1.15, 1]], [C(.2, .24, .07, 12), 0x4a2a1c, [0, .7, 0]], [S(.24, 12, 8), 0x64402c, [.52, .27, .1], [0, 0, 0], [1, 1.1, 1]], [C(.16, .2, .06, 12), 0x4a2a1c, [.52, .55, .1]], [S(.2, 10, 7), 0x52301f, [.2, .22, .42], [0, 0, 0], [1, 1.1, 1]], [C(.13, .16, .05, 10), 0x4a2a1c, [.2, .45, .42]]] },
	laundry: { r: 80, sh: 1, parts: () => { const o = []; for (const x of [-.7, .7]) o.push(rod(x, 0, x, 1.2, .015, STEEL, -.3), rod(x, 0, x, 1.2, .015, STEEL, .3)); for (const z of [-.3, 0, .3]) o.push([C(.01, .01, 1.5, 5), STEEL, [0, 1.2, z], [0, 0, HALF]]); [0xf0f0ea, 0x7a9ac8, 0xd87a7a, 0xe8d8a0, 0x5a6a88, 0xf0f0ea].forEach((c, i) => o.push([B(.36, .5 + i % 3 * .12, .015), c, [-.45 + i % 3 * .45, .92 - i % 3 * .06, i < 3 ? -.3 : .3]])); return o; } },
	ac: { paint: 1, r: 130, sh: 0, parts: () => [[B(.82, .58, .32), 0xe4e2da, [0, 0, .24]], [C(.22, .22, .02, 14), DARK, [-.14, 0, .405], [HALF, 0, 0]], [B(.42, .02, .01), STEEL, [-.14, 0, .42]], [B(.02, .42, .01), STEEL, [-.14, 0, .42]], [B(.05, .05, .42), DARK, [-.34, -.32, .2]], [B(.05, .05, .42), DARK, [.34, -.32, .2]], [B(.05, .6, .05), 0xd0cec4, [.5, .2, .05]]] },
	dish: { paint: 1, r: 140, sh: 1, parts: () => [[C(.03, .03, .7, 6), STEEL, [0, .35, 0]], [new THREE.SphereGeometry(.42, 14, 4, 0, Math.PI * 2, 0, .75), 0xe8e8e4, [0, .55, .22], [-2.2, 0, 0]], [B(.02, .02, .45), DARK, [0, .82, .3], [.5, 0, 0]]] },
	tank: { paint: 1, r: 260, sh: 1, parts: () => [[C(.95, .95, 1.5, 18), W, [0, 1.15, 0]], [C(.3, .95, .3, 18), W, [0, 2.05, 0]], [C(.98, .98, .05, 18), W, [0, .8, 0]], [C(.98, .98, .05, 18), W, [0, 1.5, 0]], ...[-.6, .6].flatMap(x => [-.6, .6].map(z => [B(.1, .42, .1), DARK, [x, .2, z]]))] },
	shelter: { paint: 1, r: 170, sh: 1, box: [1.9, .3, 1], parts: () => [[B(3.8, .1, 1.5), DARK, [0, 2.5, .3]], [B(.08, 2.5, .08), STEEL, [-1.8, 1.25, -.35]], [B(.08, 2.5, .08), STEEL, [1.8, 1.25, -.35]], [B(.08, 2.5, .08), STEEL, [0, 1.25, -.35]], [B(3.5, .05, .05), STEEL, [0, .35, -.35]], [B(3.5, .05, .05), STEEL, [0, 2.2, -.35]], [B(2.2, .06, .42), WOOD, [-.5, .46, 0]], [B(.06, .44, .36), STEEL, [-1.4, .22, 0]], [B(.06, .44, .36), STEEL, [.4, .22, 0]], [B(.9, 1.7, .1), BLK, [1.25, 1.2, -.3]]] },
	slide: { r: 150, sh: 1, box: [2, .5, 2], parts: () => [[B(1, .08, 1), W, [-1.1, 1.5, 0]], ...[-1.55, -.65].flatMap(x => [-.45, .45].map(z => [C(.04, .04, 2.6, 8), 0xe8b22a, [x, 1.3, z]])), [new THREE.ConeGeometry(.95, .6, 4), 0xc8402e, [-1.1, 2.9, 0], [0, .785, 0]], [B(2.5, .05, .55), 0x3a7ac0, [.45, .8, 0], [0, 0, -.62]], [B(2.5, .2, .05), 0x3a7ac0, [.48, .9, .28], [0, 0, -.62]], [B(2.5, .2, .05), 0x3a7ac0, [.48, .9, -.28], [0, 0, -.62]], ...[.3, .65, 1, 1.3].map(y => [B(.05, .05, .8), STEEL, [-1.75 + (1.5 - y) * -.25, y, 0]])] },
	swing: { r: 150, sh: 1, parts: () => [[C(.05, .05, 3.4, 8), W, [0, 2.3, 0], [0, 0, HALF]], ...[-1.6, 1.6].flatMap(x => [[C(.045, .045, 2.5, 8), W, [x, 1.15, .5], [-.42, 0, 0]], [C(.045, .045, 2.5, 8), W, [x, 1.15, -.5], [.42, 0, 0]]]), ...[-.7, .7].flatMap(x => [[B(.46, .04, .2), BLK, [x, .5, 0]], [C(.008, .008, 1.8, 4), STEEL, [x - .2, 1.4, 0]], [C(.008, .008, 1.8, 4), STEEL, [x + .2, 1.4, 0]]])] },
	picnic: { r: 100, sh: 1, box: [.9, .7, .75], parts: () => [[B(1.8, .06, .75), WOOD, [0, .74, 0]], [B(1.8, .05, .28), WOOD, [0, .44, .68]], [B(1.8, .05, .28), WOOD, [0, .44, -.68]], ...[-.65, .65].flatMap(x => [[B(.08, .95, .08), DARK, [x, .4, .3], [-.6, 0, 0]], [B(.08, .95, .08), DARK, [x, .4, -.3], [.6, 0, 0]], [B(.06, .06, 1.4), DARK, [x, .4, 0]]])] },
	hoop: { r: 160, sh: 1, box: [.12, .12, 3], parts: () => [[C(.07, .08, 3.3, 8), DARK, [0, 1.65, 0]], [B(.06, .06, .9), DARK, [0, 3.2, .4]], [B(1.6, 1, .05), 0xf2f2f0, [0, 3.35, .85]], [B(.55, .42, .01), 0xc8402e, [0, 3.2, .88]], [T(.23, .015, 16, 5), 0xe0561e, [0, 3.02, 1.12], [HALF, 0, 0]]] },
	flag: { r: 260, sh: 1, parts: () => [[C(.035, .05, 7, 8), 0xe0e0dc, [0, 3.5, 0]], [S(.08, 8, 6), 0xd8b04a, [0, 7.05, 0]], [new THREE.BoxGeometry(1.5, .95, .02, 6, 1, 1), W, [.78, 6.4, 0]]] },
	parasol: { r: 130, sh: 1, parts: () => [[C(.03, .03, 2.4, 8), STEEL, [0, 1.2, 0]], [new THREE.ConeGeometry(1.35, .5, 8, 1, true), W, [0, 2.4, 0]], [C(.3, .3, .1, 12), DARK, [0, .05, 0]]] },
	cart: { paint: 1, r: 120, sh: 1, box: [1.1, .6, 1], parts: () => { const o = [[B(2.1, .75, .95), W, [0, .65, 0]], [B(2.2, .05, 1.05), STEEL, [0, 1.05, 0]], [B(2.5, .06, 1.6), 0xc83a2a, [0, 2.2, .1], [.1, 0, 0]], [T(.24, .05, 16, 5), BLK, [-.7, .28, .5]], [T(.24, .05, 16, 5), BLK, [.7, .28, .5]]]; for (const x of [-1, 1]) for (const z of [-.45, .45]) o.push([C(.02, .02, 1.2, 6), STEEL, [x, 1.65, z]]); for (let i = 0; i < 12; i++) o.push([S(.075, 7, 5), [0xd8942a, 0xb8341e, 0xe8c44a][i % 3], [-.8 + i % 6 * .3, 1.13, (i > 5) * .3 - .15]]); return o; } },
	stall: { r: 120, sh: 1, box: [1.2, .6, .9], parts: () => { const o = [[B(2.4, .7, 1.1), WOOD, [0, .4, 0]]]; for (let i = 0; i < 4; i++) { o.push([B(.54, .12, .95), 0xc8a878, [-.87 + i * .58, .84, 0], [.16, 0, 0]]); for (let j = 0; j < 9; j++) o.push([S(.085, 6, 5), [0xc8301e, 0xe89a22, 0x5a9a34, 0xe8d23a][i], [-1.04 + i * .58 + j % 3 * .17, .93, -.28 + (j / 3 | 0) * .27]]); } for (const x of [-1.15, 1.15]) o.push([C(.025, .025, 2.1, 6), STEEL, [x, 1.05, .5]], [C(.025, .025, 2.4, 6), STEEL, [x, 1.2, -.5]]); return o.concat([[B(2.6, .04, 1.7), W, [0, 2.3, .1], [.18, 0, 0]]]); } },
	surf: { r: 90, sh: 1, parts: () => [[S(.5, 12, 8), W, [0, 1.05, 0], [.12, 0, 0], [.56, 2.1, .07]], [B(.05, 1.9, .075), 0xf2ead8, [0, 1.05, 0], [.12, 0, 0]]] },
	planter: { r: 110, sh: 1, box: [.6, .6, .8], parts: () => [[C(.6, .45, .7, 8), 0xb8b4ac, [0, .35, 0]], [S(.62, 9, 6), LEAF, [0, 1.05, 0], [0, 0, 0], [1, .9, 1]], [S(.4, 8, 5), 0x5a8a3e, [.2, 1.45, .1]]] },
	pole: { paint: 1, r: 260, sh: 1, parts: () => [[C(.12, .17, 8.4, 10), 0x9c988f, [0, 4.2, 0]], [B(1.7, .1, .1), STEEL, [0, 7.7, 0]], [B(1.3, .1, .1), STEEL, [0, 7, 0]], ...[-.75, 0, .75].map(x => [C(.05, .06, .16, 8), 0xe8e4da, [x, 7.83, 0]]), [C(.26, .26, .75, 12), 0x8a9094, [.42, 6.1, 0]], [B(.34, .5, .2), 0x9aa09c, [0, 1.6, .2]], [C(.175, .18, 1.1, 10), 0xe0b62e, [0, .8, 0]], ...[.45, .8, 1.15].map(y => [C(.183, .183, .12, 10), BLK, [0, y, 0]])] },
	// litter: flat and tiny, no shadows
	cup: { r: 34, parts: () => [[C(.04, .03, .11, 8), W, [0, .035, 0], [HALF, 0, .3]], [C(.043, .043, .012, 8), 0x3a2a20, [.017, .04, .056], [HALF, 0, .3]]] },
	can: { r: 34, parts: () => [[C(.033, .033, .12, 8), W, [0, .033, 0], [HALF, 0, 0]], [C(.028, .028, .124, 8), STEEL, [0, .033, 0], [HALF, 0, 0]]] },
	bottle: { r: 36, parts: () => [[C(.035, .035, .17, 7), W, [0, .035, 0], [HALF, 0, 0]], [C(.014, .03, .08, 7), W, [0, .035, .12], [HALF, 0, 0]]] },
	paper: { r: 40, parts: () => [[P(.21, .29), W, [0, .012, 0], [-HALF, 0, 0]], [P(.12, .29), W, [.15, .035, 0], [-HALF, -.5, 0]]] },
	leaves: { r: 48, parts: () => { const o = []; for (let i = 0; i < 12; i++) { const a = i * 2.4, r = .08 + i * .045; o.push([P(.09, .07), [0xb8762a, 0x9a5a24, 0xc89a3a, 0x7a7a34][i % 4], [Math.cos(a) * r, .012 + i % 3 * .006, Math.sin(a) * r], [-HALF + (i % 3 - 1) * .2, 0, a]]); } return o; } },
};
export const kinds = Object.keys(KINDS);
export const boxOf = k => KINDS[k].box;

export function createClutter() {
	const items = {}, cells = new Map(); // cell -> { kind: [index, ...] }
	const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .78, side: THREE.DoubleSide });
	mat.onBeforeCompile = q => {
		q.uniforms.uWet = WET;
		q.vertexShader = 'attribute vec3 aLook; varying vec3 vLook, vLP, vLN, vRib; varying vec2 vSeed;\n' + q.vertexShader.replace('#include <color_vertex>', 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\nif (min(color.r, min(color.g, color.b)) > .995) vColor *= instanceColor;\n#endif') // only white parts take the tint
			.replace('#include <project_vertex>', `#include <project_vertex>
				vLook = aLook; vLP = position; vLN = normal; vSeed = vec2(0.); vRib = normalize(mat3(modelViewMatrix) * vec3(1., 0., 0.));
				#ifdef USE_INSTANCING
					vSeed = instanceMatrix[3].xz; vRib = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * vec3(1., 0., 0.));
				#endif`);
		q.fragmentShader = 'uniform float uWet; varying vec3 vLook, vLP, vLN, vRib; varying vec2 vSeed;\nfloat cH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\nfloat cN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(cH(i), cH(i + vec2(1., 0.)), f.x), mix(cH(i + vec2(0., 1.)), cH(i + 1.), f.x), f.y); }\nfloat cRust = 0., cBare = 0.;\n' + q.fragmentShader
			.replace('#include <color_fragment>', `#include <color_fragment>
				if (vLook.z > .5) { // a container: rust bleeding from the foot and from the seams, paint rubbed to bare steel on the corners
					vec2 sp = vec2(vLP.x + vSeed.x * 3.1, vLP.y + vSeed.y * 1.7);
					float runs = cN(vec2(sp.x * 2.3, sp.y * .35)) * cN(sp * 1.7 + 9.);
					cRust = clamp(smoothstep(.55, .25, vLP.y) * .9 + smoothstep(2.25, 2.55, vLP.y) * .7, 0., 1.) * smoothstep(.15, .45, runs + cN(sp * 6.) * .25) + smoothstep(.72, .9, runs) * .5;
					cBare = smoothstep(2.82, 2.98, abs(vLP.x)) * smoothstep(.5, .7, cN(sp * 9.));
					diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.30, .13, .06), vec3(.45, .22, .10), cN(sp * 14.)), clamp(cRust, 0., 1.) * .85);
					diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.50, .51, .52), cBare);
					diffuseColor.rgb *= .9 + .2 * cN(sp * 3.7); // faded paint, panel by panel
				}`)
			.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
				if (vLook.y > 0.) roughnessFactor = vLook.y;
				roughnessFactor = mix(roughnessFactor, .9, cRust); roughnessFactor = mix(roughnessFactor, .3, cBare);
				if (vLook.x > .1) { roughnessFactor *= 1. - .6 * uWet; diffuseColor.rgb *= 1. - .12 * uWet; } // rain leaves a film on metal and paint`)
			.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
				metalnessFactor = mix(vLook.x * (1. - cRust), .8, cBare);`)
			.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
				if (vLook.z > .5 && abs(vLN.x) < .5) { // corrugated sheet: the highlight runs up and down every ridge
					float w = vLP.x * 41.9; normal = normalize(normal + vRib * cos(w) * .55 * (1. - smoothstep(.4, 1.2, fwidth(w))));
				}`);
	};
	mat.customProgramCacheKey = () => 'clutter-look';
	const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), sphere = new THREE.Sphere(), fr = new THREE.Frustum();
	let meshes = null, last = '', draws = 0;
	function add(kind, x, y, z, ry = 0, s = 1, tint = 0xffffff, rx = 0) {
		const L = items[kind] ||= { m: [], c: [] }, i = L.c.length; col.set(tint);
		_m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, 0, 'YXZ')), _s.set(s, s, s)); L.m.push(Float32Array.from(_m.elements)); L.c.push([col.r, col.g, col.b, x, z]);
		const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let c = cells.get(k); if (!c) cells.set(k, c = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, top: 0, by: {} });
		(c.by[kind] ||= []).push(i); c.top = Math.max(c.top, y + 9);
	}
	function build(scene) {
		meshes = {};
		for (const k in items) {
			const D = KINDS[k], n = items[k].c.length, im = new THREE.InstancedMesh(make(D.parts(), D), mat, n);
			im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
			im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
			im.castShadow = !!D.sh; im.receiveShadow = true; im.frustumCulled = false; im.count = 0; im.visible = false; im.userData.streamed = true; im.matrixAutoUpdate = false;
			// nearest come first in the list, and the shadow map only reaches SHADOW metres: the rest is left out of the shadow pass
			im.onBeforeShadow = () => { im.userData.all = im.count; im.count = im.userData.near; }; im.onAfterShadow = () => { im.count = im.userData.all; };
			scene.add(im); meshes[k] = im;
		}
	}
	// an instanced mesh whose pieces stand in small groups all over town (traffic lights): only the groups in view are drawn
	const streams = [];
	function stream(im, at) {
		const groups = new Map(); at.forEach((p, i) => { const k = Math.round((p.x - 18) / 56) + ',' + Math.round((p.z - 18) / 52); let g = groups.get(k); if (!g) groups.set(k, g = { x: 0, z: 0, i: [] }); g.i.push(i); g.x += p.x; g.z += p.z; });
		for (const g of groups.values()) { g.x /= g.i.length; g.z /= g.i.length; }
		im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; streams.push({ im, all: im.instanceMatrix.array.slice(), groups: [...groups.values()], last: '' });
		const q = streams.at(-1); im.userData.src = q.all; im.userData.redraw = () => { q.last = ''; }; // to move or hide one piece, change src and redraw
	}
	function updateStreams(all) {
		for (const s of streams) {
			let key = '', n = 0; const seen = s.groups.filter((g, i) => { sphere.center.set(g.x, 5, g.z); sphere.radius = 20; const v = all || fr.intersectsSphere(sphere); if (v) key += i + ','; return v; });
			if (key === s.last) continue; s.last = key; const M = s.im.instanceMatrix.array;
			for (const g of seen) for (const i of g.i) M.set(s.all.subarray(i * 16, i * 16 + 16), n++ * 16);
			s.im.count = n; s.im.visible = n > 0; s.im.instanceMatrix.clearUpdateRanges(); s.im.instanceMatrix.addUpdateRange(0, n * 16); s.im.instanceMatrix.needsUpdate = true;
		}
	}
	// keeps the visible cells on the card; a cell outside the view still counts for a few metres around it, for its shadow
	function update(cam, all = false) {
		if (!meshes) return;
		const cx = cam.position.x, cz = cam.position.z, far = 340; fr.setFromProjectionMatrix(_m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); updateStreams(all);
		const seen = []; let key = all ? 'a' : '';
		for (const [k, c] of cells) {
			const d = Math.hypot(c.x - cx, c.z - cz); if (d > far) continue;
			sphere.center.set(c.x, c.top / 2, c.z); sphere.radius = 19 + c.top / 2; if (!all && !fr.intersectsSphere(sphere)) continue;
			const band = Math.ceil(d / 8); seen.push([c, d]); key += k + ':' + band + ';';
		}
		if (key === last) return; last = key; draws++; seen.sort((a, b) => a[1] - b[1]);
		for (const k in meshes) {
			const im = meshes[k], r = KINDS[k].r + CELL * .7, L = items[k], M = im.instanceMatrix.array, K = im.instanceColor.array; let n = 0, near = 0;
			for (const [c, d] of seen) if (d < r && c.by[k]) for (const i of c.by[k]) { M.set(L.m[i], n * 16); const q = L.c[i]; K[n * 3] = q[0]; K[n * 3 + 1] = q[1]; K[n * 3 + 2] = q[2]; n++; if (d < SHADOW) near = n; }
			im.userData.near = near; im.count = n; im.visible = n > 0; if (!n) continue;
			im.instanceMatrix.clearUpdateRanges(); im.instanceMatrix.addUpdateRange(0, n * 16); im.instanceMatrix.needsUpdate = true;
			im.instanceColor.clearUpdateRanges(); im.instanceColor.addUpdateRange(0, n * 3); im.instanceColor.needsUpdate = true;
		}
	}
	return { touch() { last = ''; }, add, build, stream, update, items, cells, get rebuilds() { return draws; }, get meshes() { return meshes; } };
}
