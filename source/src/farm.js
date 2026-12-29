// The farm in 응애마을 (「푸른 농장」): twelve plots to till, sow, water, weed and harvest, and a stall that buys what grew.
// Plants grow in real time, also while the game is off, but only as long as there is water in the ground. S.farm keeps it all:
// { t: when it was last worked out (ms), seed: crop sown next, plots: [{ on: opened, s: 0 wild 1 tilled 2 sown, c: crop, g: minutes grown, w: minutes of
// water left, weed, wa: how far grown when the next weeds come, f: fertilised }], up: { spr, gh, tr }, fert: bags left, bag: { crop: pieces }, dex: { crop: harvested }, sold }.
// Every player has a farm of his own, all in this one place: one sees the own fields, or those of a friend picked at the board (farmpals.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as MD from './models.js';
import * as T from './tex.js';
import { world, groundY, buildGrid } from './world.js';
import { kit, cyl } from './home.js';
import { now, SEASONS } from './calendar.js';
import { WX } from './weather.js';
import { createFarmPals, share } from './farmpals.js';

const V3 = THREE.Vector3, TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;

// at: the seasons it likes · min: minutes until ripe, out of season · seed: $ for a plot · n: pieces a plot gives · per: $ a piece
export const CROPS = [
	{ id: 'lettuce', name: '상추', icon: '🥗', at: ['spring', 'autumn'], min: 8, seed: 30, n: 12, per: 45, col: '#7cc24a' },
	{ id: 'spinach', name: '시금치', icon: '🌿', at: ['winter', 'spring'], min: 15, seed: 40, n: 12, per: 55, col: '#2f7a34' },
	{ id: 'radish', name: '무', icon: '🥕', at: ['autumn'], min: 25, seed: 50, n: 10, per: 78, col: '#eef0e2' },
	{ id: 'potato', name: '감자', icon: '🥔', at: ['spring', 'summer'], min: 40, seed: 60, n: 16, per: 57, col: '#b98d55' },
	{ id: 'corn', name: '옥수수', icon: '🌽', at: ['summer'], min: 60, seed: 70, n: 10, per: 104, col: '#f2c62e' },
	{ id: 'cabbage', name: '배추', icon: '🥬', at: ['autumn', 'winter'], min: 90, seed: 90, n: 8, per: 148, col: '#a9cf6a' },
	{ id: 'tomato', name: '토마토', icon: '🍅', at: ['summer'], min: 120, seed: 110, n: 18, per: 73, col: '#d8372a' },
	{ id: 'strawberry', name: '딸기', icon: '🍓', at: ['winter', 'spring'], min: 180, seed: 130, n: 24, per: 60, col: '#e0263a' },
	{ id: 'pumpkin', name: '호박', icon: '🎃', at: ['autumn'], min: 240, seed: 140, n: 4, per: 390, col: '#e07f1f' },
	{ id: 'melon', name: '수박', icon: '🍉', at: ['summer'], min: 360, seed: 160, n: 4, per: 430, col: '#2f6b34' },
];
export const cropById = id => CROPS.find(c => c.id === id);
export const FREE = 4, PLOTS = 12, COLS = 4, ROWS = 3;
export const PLOT_PRICE = [0, 0, 0, 0, 2000, 3000, 4000, 5000, 7000, 9000, 12000, 15000];
export const UPS = { // spr and gh: a step for each row of four plots
	spr: { name: '스프링클러', icon: '💦', price: [8000, 12000, 16000], d: '한 줄(밭 4칸)에 저절로 물을 줘요 · 게임을 꺼도 8시간 가요' },
	gh: { name: '비닐하우스', icon: '🏕️', price: [15000, 20000, 25000], d: '한 줄(밭 4칸)은 어떤 작물이든 1년 내내 제철이에요' },
	tr: { name: '트랙터', icon: '🚜', price: [40000], d: '밭 갈기, 씨 뿌리기, 수확을 한 줄씩 한 번에 해요' },
};
export const TANK = 120, SPR_TANK = 480; // minutes of water a plot holds by hand, and with a sprinkler
export const SEASON = 1.4, FERT = 1.25, FERT_MORE = 1.2, WEEDY = .5, FERT_PRICE = 60, FERT_PACK = 5;

const plotOf = i => ({ on: i < FREE, s: 0 });
const rowOf = i => Math.floor(i / COLS);
export function farmOf(S) { // the saved farm, filled up where something is missing
	const F = S.farm ||= {}; F.plots ||= []; for (let i = 0; i < PLOTS; i++) F.plots[i] ||= plotOf(i);
	F.up ||= {}; F.bag ||= {}; F.dex ||= {}; F.fert ||= 0; F.sold ||= 0; F.t ??= now(); if (!cropById(F.seed)) F.seed = 'lettuce'; return F;
}
// how fast plot i grows now, 1 = out of season with nothing done for it
export function speed(F, i, season) { const P = F.plots[i], c = cropById(P.c); return (c.at.includes(season) || rowOf(i) < (F.up.gh | 0) ? SEASON : 1) * (P.f ? FERT : 1) * (P.weed ? WEEDY : 1); }
export const ripe = P => P.s === 2 && P.g >= cropById(P.c).min;
// lets plot i grow for so many minutes. It stops when the water is used up; weeds come up at their time and slow it down until they are pulled
export function grow(F, i, min, season) {
	const P = F.plots[i]; if (P.s !== 2) return;
	const need = cropById(P.c).min;
	for (let k = 0; k < 20 && min > 1e-6 && P.w > 1e-6 && P.g < need; k++) {
		const v = speed(F, i, season), goal = P.wa?.length ? Math.min(need, P.wa[0] * need) : need, t = Math.min(min, P.w, Math.max(0, goal - P.g) / v);
		P.g += t * v; P.w = Math.max(0, P.w - t); min -= t;
		if (goal - P.g < 1e-6) { P.g = goal; if (goal < need) { P.wa.shift(); P.weed = 1; } }
	}
}
const stageOf = P => P.s !== 2 ? -1 : ripe(P) ? 4 : Math.min(3, Math.floor(P.g / cropById(P.c).min * 4)); // 0 seeds, 1 seedling, 2, 3, 4 ripe

// ---------------------------------------------------------------- shapes. Everything has its colour in its corners, so one material draws all plants
const PW = 7.8, PD = 5.2, GAP = 1.6, RIDGES = [-1.8, -.6, .6, 1.8]; // a plot, the paths between, and the ridges in it
const rng = s => () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const _c = new THREE.Color();
function tint(g, c) { // c: a colour, or (x, y, z) => colour
	g = MD.clean(g); g.deleteAttribute('uv'); const P = g.attributes.position, a = new Float32Array(P.count * 3);
	for (let i = 0; i < P.count; i++) { _c.set(typeof c === 'function' ? c(P.getX(i), P.getY(i), P.getZ(i)) : c); a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
	g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
// a leaf from (0, y, 0) outwards in direction a: length l, width w, rising by up in the middle and ending at height tip
function leaf(a, l, w, y, up, tip, c, c2 = c) {
	const g = new THREE.BufferGeometry(), s = Math.sin(a), k = Math.cos(a), p = (r, o, h) => [s * r + k * o, h, k * r - s * o], A = p(0, 0, y), B = p(l * .5, -w / 2, y + up), C = p(l * .5, w / 2, y + up), M = p(l * .52, 0, y + up * .82), D = p(l, 0, y + tip);
	g.setAttribute('position', new THREE.Float32BufferAttribute([A, C, M, A, M, B, C, D, M, M, D, B].flat(), 3)); g.computeVertexNormals(); const N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getY(i) < 0) N.setXYZ(i, -N.getX(i), -N.getY(i), -N.getZ(i));
	g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(24), 2)); return tint(g, (x, h, z) => Math.hypot(x, z) > l * .6 ? c2 : c);
}
const ball = (x, y, z, rx, ry, c, a = 8, b = 6) => tint(MD.xf(new THREE.SphereGeometry(1, a, b), [x, y, z], [0, 0, 0], [rx, ry, rx]), c);
const stick = (x, z, r, h, c, y = 0) => tint(MD.xf(new THREE.CylinderGeometry(r * .7, r, h, 5, 1, true), [x, y + h / 2, z]), c);
const rosette = (n, l, w, up, tip, c, c2, y = 0, turn = 0) => Array.from({ length: n }, (_, i) => leaf(turn + i * TAU / n + (i % 2) * .15, l * (1 - (i % 3) * .1), w, y, up, tip, c, c2));
// [plants in a ridge, ridges used, (stage 2..4, k = size, r = random) => pieces]
const LOOKS = {
	lettuce: [9, RIDGES, (s, k) => [...rosette(7, .3 * k, .24 * k, .1 * k, .13 * k, '#5da23a', '#a5dc62'), ...rosette(5, .2 * k, .2 * k, .17 * k, .24 * k, '#83c44a', '#c0ea7e', 0, .5)]],
	spinach: [10, RIDGES, (s, k) => [...rosette(7, .26 * k, .15 * k, .15 * k, .2 * k, '#2c6b2e', '#2f8238'), ...rosette(4, .14 * k, .12 * k, .2 * k, .29 * k, '#357f38', '#3f9446', 0, .4)]],
	radish: [8, RIDGES, (s, k) => [...rosette(7, .27 * k, .11 * k, .3 * k, .4 * k, '#4c8a34', '#6fb347', s > 3 ? .16 : 0), ...(s > 3 ? [tint(MD.xf(new THREE.CylinderGeometry(.075, .085, .24, 9), [0, .08, 0]), (x, y) => y > .15 ? '#9cc86a' : '#f4f3ea')] : [])]],
	potato: [7, RIDGES, (s, k, r) => [...rosette(8, .3 * k, .18 * k, .2 * k, .16 * k, '#3f7a35', '#5a9a45'), ...rosette(6, .2 * k, .16 * k, .36 * k, .38 * k, '#4a8a3b', '#6aa94e', 0, .4), ...(s > 2 ? [ball(.05, .44 * k, .03, .035, .025, s > 3 ? '#f3eef6' : '#d8c8ea', 6, 4)] : []), ...(s > 3 ? [0, 1, 2].map(i => ball(Math.cos(i * 2 + r) * .24, .035, Math.sin(i * 2 + r) * .22, .07, .05, '#b98d55')) : [])]],
	corn: [7, RIDGES, (s, k, r) => [stick(0, 0, .03 * k, 1.75 * k, '#5b8a38'), ...Array.from({ length: 7 }, (_, i) => leaf(r + i * 2.6, .62 * k, .09 * k, (.25 + i * .2) * k, .28 * k, .02 * k, '#4c8a35', '#74ad48')), ...(s > 2 ? [0, 1, 2, 3].map(i => leaf(r + i * 1.57, .16, .02, 1.7 * k, .14, .2, '#c9b46a')) : []), ...(s > 3 ? [0, 1].map(i => tint(MD.xf(new THREE.CylinderGeometry(.028, .048, .26, 8), [Math.cos(r + i * 3) * .075, .85 + i * .2, Math.sin(r + i * 3) * .075], [Math.sin(r + i * 3) * .3, 0, -Math.cos(r + i * 3) * .3]), '#f2c62e')) : [])]],
	cabbage: [6, RIDGES, (s, k) => [...rosette(8, .38 * k, .32 * k, .14 * k, .14 * k, '#5e9a3e', '#8cc25a'), ...(s > 2 ? rosette(7, .22 * k, .28 * k, .28 * k, .36 * k, '#9cca62', '#d6ecA0', 0, .3) : []), ...(s > 3 ? [ball(0, .2, 0, .15, .2, '#dcecae')] : [])]],
	tomato: [6, RIDGES, (s, k, r) => [stick(0, 0, .014, 1.25 * Math.min(1, k + .15), '#a5814f'), ...Array.from({ length: 11 }, (_, i) => leaf(r + i * 2.4, (.34 - i * .012) * k, .17 * k, (.12 + i * .09) * k, .08 * k, -.03, '#33702f', '#4e9440')), ...(s > 2 ? Array.from({ length: 6 }, (_, i) => ball(Math.cos(r + i * 2.2) * .2, .3 + i * .11, Math.sin(r + i * 2.2) * .2, .05, .046, s > 3 ? '#d8372a' : '#8fb34a', 7, 5)) : [])]],
	strawberry: [9, RIDGES, (s, k, r) => [...rosette(8, .27 * k, .17 * k, .13 * k, .1 * k, '#357a35', '#4f9a48'), ...(s === 3 ? [0, 1, 2].map(i => ball(Math.cos(r + i * 2) * .14, .16, Math.sin(r + i * 2) * .14, .024, .014, '#fbfaf4', 6, 4)) : []), ...(s > 3 ? Array.from({ length: 5 }, (_, i) => tint(MD.xf(new THREE.ConeGeometry(.036, .08, 7), [Math.cos(r + i * 1.26) * .25, .05, Math.sin(r + i * 1.26) * .25], [Math.PI, 0, 0]), '#e0263a')) : [])]],
	pumpkin: [4, [-1.2, 1.2], (s, k, r) => [...Array.from({ length: 11 }, (_, i) => leaf(r + i * 2.4, (.45 + (i % 4) * .2) * k, .36 * k, .06, .22 * k, .12 * k, '#3c7434', '#5b9444')), ...(s > 2 ? [tint(MD.xf(new THREE.SphereGeometry(1, 20, 10), [.12, s > 3 ? .24 : .12, .1], [0, 0, 0], s > 3 ? [.36, .26, .36] : [.17, .13, .17]), (x, y, z) => Math.sin(Math.atan2(z - .1, x - .12) * 10) > .3 ? '#ee9330' : '#d2701a'), stick(.12, .1, .03, .12, '#5f7a3a', s > 3 ? .47 : .23)] : [])]],
	melon: [4, [-1.2, 1.2], (s, k, r) => [...Array.from({ length: 11 }, (_, i) => leaf(r + i * 2.4, (.45 + (i % 4) * .2) * k, .26 * k, .04, .16 * k, .05 * k, '#37702f', '#5a9247')), ...(s > 2 ? [tint(MD.xf(new THREE.SphereGeometry(1, 24, 10), [.12, s > 3 ? .23 : .11, .1], [0, 0, 0], s > 3 ? [.31, .25, .27] : [.15, .12, .14]), (x, y, z) => Math.sin(Math.atan2(z - .1, x - .12) * 9 + y * 6) > .15 ? '#1d4a24' : '#6da24e')] : [])]],
};
const shapes = new Map(); // crop:stage -> the plants of a whole plot
function plants(id, s) {
	const key = id + s; if (shapes.has(key)) return shapes.get(key);
	const [n, ridges, make] = LOOKS[id], r = rng(id.length * 77 + id.charCodeAt(0) * 13), parts = [];
	for (const z of ridges) for (let i = 0; i < n; i++) {
		const x = -PW / 2 + PW * (i + .5) / n + (r() - .5) * .12, q = r(), size = .9 + r() * .2;
		const L = s === 0 ? [ball(0, .015, 0, .035, .015, '#d9c79a', 5, 3)] : s === 1 ? [stick(0, 0, .008, .07, '#8fbf5a'), leaf(q * 6, .1, .06, .06, .035, .03, '#7ab648'), leaf(q * 6 + Math.PI, .1, .06, .06, .035, .03, '#7ab648')] : make(s, [0, 0, .5, .8, 1][s], q * TAU);
		for (const g of L) parts.push(MD.xf(g, [x, .13, z + (r() - .5) * .08], [0, q * TAU, 0], size));
	}
	const g = mergeGeometries(parts, false); for (const p of parts) p.dispose(); shapes.set(key, g); return g;
}
const once = {}, one = (k, f) => once[k] ||= f();
const earth = kind => one('earth' + kind, () => { // 0 grown over, 1 opened but wild, 2 tilled into ridges
	const g = new THREE.PlaneGeometry(PW, PD, 40, 52).rotateX(-Math.PI / 2), P = g.attributes.position, r = rng(kind + 5);
	for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), rim = Math.min(PW / 2 - Math.abs(x), PD / 2 - Math.abs(z)); P.setY(i, rim < .02 ? 0 : kind === 2 ? .02 + .15 * Math.max(0, Math.cos((z + .6) / 1.2 * TAU)) + r() * .025 : .025 + r() * .02); }
	g.computeVertexNormals(); return tint(g, () => { const v = .8 + r() * .4; return _c2.set(['#6f7a40', '#7d6040', '#6d4a2c'][kind]).multiplyScalar(v); });
});
const _c2 = new THREE.Color();
const weeds = () => one('weeds', () => { const r = rng(31), L = []; for (let i = 0; i < 46; i++) { const x = (r() - .5) * (PW - .5), z = (r() - .5) * (PD - .5), n = 4 + (r() * 3 | 0), h = .2 + r() * .28; for (let k = 0; k < n; k++) L.push(MD.xf(leaf(r() * 6 + k * 1.7, .14, .035, 0, h * .7, h, '#8a9a34', '#b3b64a'), [x, .05, z])); } return mergeGeometries(L, false); });
const M = {};
const material = (k, o) => M[k] ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide, ...o });

function tractorModel() { // nose towards +z, the seat above the origin
	const k = kit(), wheel = (x, z, r, w) => { k.add('rubber', cyl(r, r, w, 22), x, r, z, 0, 0, Math.PI / 2).add('gloss:#f0c020', cyl(r * .55, r * .55, w + .03, 16), x, r, z, 0, 0, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU; k.add('rubber', new THREE.BoxGeometry(w, .06, .1), x, r + Math.cos(a) * r, z + Math.sin(a) * r, a); } };
	for (const s of [-1, 1]) { wheel(s * .78, -.35, .72, .4); wheel(s * .66, 1.55, .42, .26); k.add('gloss:#c62a22', new THREE.BoxGeometry(.46, .07, 1.2), s * .78, 1.52, -.35); for (const z of [-.9, .45]) k.add('black', cyl(.03, .03, 1.45, 8), s * .56, 2.05, z); k.add('lamp', cyl(.08, .08, .05, 12), s * .24, 1.12, 2.13, Math.PI / 2); }
	k.add('gloss:#c62a22', new THREE.BoxGeometry(.72, .62, 1.5), 0, 1.08, 1.35).add('black', new THREE.BoxGeometry(.6, .46, .06), 0, 1.05, 2.1).add('dark', new THREE.BoxGeometry(.8, .35, 2.3), 0, .68, .6).add('black', cyl(.04, .04, .8, 8), .26, 1.75, 1.6);
	k.add('black', new THREE.BoxGeometry(.52, .1, .5), 0, 1.12, -.35).add('black', new THREE.BoxGeometry(.52, .5, .1), 0, 1.4, -.62).add('black', new THREE.TorusGeometry(.19, .022, 6, 20), 0, 1.5, .32, 1.1).add('black', cyl(.02, .02, .5, 6), 0, 1.3, .42, -.4).add('gloss:#c62a22', new THREE.BoxGeometry(1.5, .07, 1.8), 0, 2.8, -.2);
	k.add('metal', new THREE.BoxGeometry(2, .1, .12), 0, .62, -1.35); for (let i = 0; i < 6; i++) k.add('metal', new THREE.BoxGeometry(.05, .55, .1), -.9 + i * .36, .35, -1.42, .35); return k.build();
}

const WORK = { // [seconds, name in the bar, sound]
	till: [1.5, '밭 가는 중'], sow: [1, '씨 뿌리는 중'], water: [1.1, '물 주는 중'], weed: [1.2, '잡초 뽑는 중'], fert: [.9, '비료 주는 중'], crop: [1.2, '수확하는 중'],
};
const TRACTOR_V = 8.5; // metres a second

// ctx: as for fishing.js, and season(): the id of the season now
export function createFarm(ctx) {
	const { scene, S, game, toast, fmt, save, keys, pressed, mouse } = ctx, L = world.farm; if (!L) return null;
	const F = () => farmOf(S), X0 = L.x0 + 2, Z0 = L.z0 + 15, Y = groundY(X0 + 5, Z0 + 5) + .02; F();
	const at = i => ({ x: X0 + PW / 2 + (i % COLS) * (PW + GAP), z: Z0 + PD / 2 + rowOf(i) * (PD + GAP) }), shop = { x: L.x0 + 25, z: L.z0 + 8.4, name: '농장 가게', col: '#8fdc5a' }, yard = { x: L.x0 + 34, z: L.z0 + 7 };
	const V = () => pals.farm || F(), board = { x: L.x0 + 19.6, z: L.z0 + 12.2 }; // V: the fields one sees, F: the own ones
	const wet = (i, f = F()) => rowOf(i) < (f.up.spr | 0), room = (i, f) => wet(i, f) ? SPR_TANK : TANK, raining = () => (WX[S.weather]?.rain || 0) > 0;
	let work = null, hud = null, armed = -1, armT = 0;

	// ------------------------------------------------ time
	function catchUp(f = F()) { const t = now(), min = clamp((t - f.t) / 6e4, 0, 60 * 24 * 60); f.t = t; const s = ctx.season(); for (let i = 0; i < PLOTS; i++) { grow(f, i, min, s); if (f.plots[i].s === 2 && (raining() || wet(i, f))) f.plots[i].w = room(i, f); } }
	const left = i => { const P = V().plots[i]; return (cropById(P.c).min - P.g) / speed(V(), i, ctx.season()); };
	const span = m => { const n = Math.ceil(m - .01); return m < 1 ? '1분 안' : n < 60 ? `${n}분` : `${Math.floor(n / 60)}시간${n % 60 ? ` ${n % 60}분` : ''}`; };

	// ------------------------------------------------ what the hands do. Each returns what it did, for the message
	const DO = {
		till(P) { P.s = 1; },
		sow(P) { const c = cropById(F().seed); if (S.cash < c.seed) return false; S.cash -= c.seed; const r = Math.random; Object.assign(P, { s: 2, c: c.id, g: 0, w: 0, weed: 0, f: 0, wa: c.min < 30 ? [.2 + r() * .5] : [.15 + r() * .25, .5 + r() * .3] }); },
		water(P, i) { P.w = room(i); },
		weed(P) { P.weed = 0; },
		fert(P) { const f = F(); if (!f.fert || P.f) return false; f.fert--; P.f = 1; },
		crop(P, i) { const f = F(), c = cropById(P.c), n = Math.round(c.n * (P.f ? FERT_MORE : 1)); f.bag[c.id] = (f.bag[c.id] || 0) + n; f.dex[c.id] = (f.dex[c.id] || 0) + n; f.plots[i] = { on: true, s: 0 }; return n; },
	};
	const can = { till: P => P.on && P.s === 0, sow: P => P.on && P.s === 1, crop: ripe }, young = P => P.s === 2 && !ripe(P), may = (act, P) => act in can ? can[act](P) : young(P) && (act !== 'weed' || !!P.weed); // with friends in the field a plot may change while one is at it
	const help = (act, i) => { const P = F().plots[i], c = P.c; if (!may(act, P)) return false; const n = DO[act](P, i); return n === false ? false : { c, n: n | 0 }; };
	function begin(act, i) {
		const f = F(), p = ctx.player(), c = cropById(f.seed);
		if (act === 'sow' && S.cash < c.seed) { toast(`씨앗 값 ${fmt(c.seed)}이 모자라요`); return; }
		work = game.farming = { act, i, t: 0, n: 0, all: 0, of: pals.farm ? pals.visit : null }; keys.delete('f'); mouse.left = false; p.vel.set(0, 0, 0); if (!can[act] || !f.up.tr || work.of) { const q = at(i), d = Math.hypot(q.x - p.pos.x, q.z - p.pos.z); if (d > .4) p.yaw = Math.atan2(q.x - p.pos.x, q.z - p.pos.z); return; }
		// the tractor does every plot of the row that wants it, from the end that is closer
		const todo = f.plots.map((P, k) => k).filter(k => rowOf(k) === rowOf(i) && can[act](f.plots[k])), dir = p.pos.x < (at(todo[0]).x + at(todo.at(-1)).x) / 2 ? 1 : -1; if (dir < 0) todo.reverse();
		work.row = { todo, dir, z: at(i).z, x: at(todo[0]).x - dir * (PW / 2 + .6), end: at(todo.at(-1)).x + dir * (PW / 2 + .6), back: p.pos.clone() };
	}
	function finish(i) {
		const w = work, P = F().plots[i], c = P.c; if (w.of) pals.wish(w.act, i); else { const r = may(w.act, P) && DO[w.act](P, i); if (r === false) return; w.all++; if (r) { w.n += r; w.c = c; } }
		ctx.tone({ till: 150, sow: 520, water: 700, weed: 240, fert: 460, crop: 880 }[w.act], .1, w.act === 'till' || w.act === 'weed' ? 'triangle' : 'sine', .07); draw(i);
	}
	function stop() {
		if (!work) return; const w = work, p = ctx.player(); work = game.farming = null; p.crouch = 0; p.aim = 0; if (hud) hud.hidden = true; putAway('me');
		if (w.row) { p.pos.set(clamp(w.row.x, X0 + 1, L.x1 - 3), Y, w.row.z + PD / 2 + .7); p.yaw = Math.PI; p.vel.set(0, 0, 0); park(); }
		if (w.all) { if (w.act === 'crop') { const c = cropById(w.c); toast(`${c.icon} ${c.name} ${w.n}개 수확! 농장 가게에서 ${fmt(w.n * c.per)}에 팔 수 있어요`); ctx.tone(1320, .2, 'sine', .08); } save(); }
	}
	function bar(k) {
		if (!hud) { hud = document.createElement('div'); hud.id = 'farmHud'; hud.className = 'glass'; hud.innerHTML = '<b></b><div class="fBar g"><i></i></div><small></small>'; document.body.append(hud); }
		hud.hidden = false; hud.querySelector('b').textContent = `${work.row ? '🚜 ' : ''}${WORK[work.act][1]}…`; hud.querySelector('i').style.width = k * 100 + '%'; hud.querySelector('small').textContent = work.row ? '한 줄을 한 번에 하고 있어요' : ctx.isTouch ? '스틱을 움직이면 그만해요' : '움직이면 그만해요';
	}
	function update(dt) { // while the hands are busy, instead of the prompts
		if (!work) return false; const p = ctx.player(), w = work; w.t += dt;
		const moved = !w.row && (ctx.touchState.stickId !== null && Math.hypot(ctx.touchState.mx, ctx.touchState.my) > .5 || ['w', 'a', 's', 'd'].some(k => keys.has(k))) && w.t > .15;
		if (p.dead || p.car || game.inside || moved || w.of && pals.visit !== w.of) { stop(); return false; }
		pressed.delete('f'); pressed.delete('r'); p.vel.set(0, 0, 0); p.k = p.run = 0; for (const t in p.guns) p.guns[t].visible = false;
		const seen = () => { p.model.userData.head.visible = S.view !== 'first'; ctx.showAvatar(); };
		if (w.row) {
			const R = w.row, long = Math.abs(R.end - at(R.todo[0]).x) + PW; R.x += R.dir * TRACTOR_V * dt; const n = R.todo.filter(k => (R.x - at(k).x) * R.dir > 0).length; while ((w.done | 0) < n) { finish(R.todo[w.done | 0]); w.done = (w.done | 0) + 1; }
			tractor.position.set(R.x, Y, R.z); tractor.rotation.y = R.dir > 0 ? Math.PI / 2 : -Math.PI / 2; p.pos.set(R.x - R.dir * .35, Y + .62, R.z); p.yaw = tractor.rotation.y; p.pose({ sit: true }); seen(); bar(clamp(1 - Math.abs(R.end - R.x) / long, 0, 1));
			if ((w.puff = (w.puff || 0) + dt) > .16) { w.puff = 0; ctx.tone(62 + Math.random() * 14, .12, 'sawtooth', .035); }
			if ((R.x - R.end) * R.dir >= 0) stop(); return true;
		}
		const secs = WORK[w.act][0], k = w.t / secs, low = ['sow', 'weed', 'crop', 'fert'].includes(w.act); p.crouch = low ? Math.min(1, w.t * 5, (secs - w.t) * 5 + .2) : 0; p.aim = low ? 0 : .7; p.pose({ pitch: w.act === 'till' ? -.35 + Math.sin(w.t * 8) * .35 : -.45, twoHand: w.act === 'till' }); seen(); hold('me', p, w);
		if (w.act === 'till' && Math.floor(w.t * 1.27) > (w.hit | 0)) { w.hit = Math.floor(w.t * 1.27); ctx.thud(.12); } if (w.act === 'water' && (w.puff = (w.puff || 0) + dt) > .09) { w.puff = 0; ctx.tone(1500 + Math.random() * 1400, .03, 'sine', .012); }
		bar(clamp(k, 0, 1)); if (k >= 1) { finish(w.i); stop(); } return true;
	}

	// ------------------------------------------------ prompts
	function nearest() { // the plot one stands on or looks at
		const p = ctx.player().pos, a = ctx.player().yaw, x = p.x + Math.sin(a) * .7, z = p.z + Math.cos(a) * .7; if (x < L.x0 || x > L.x1 || z < Z0 - 1.5 || z > L.z1 + 1.5) return -1;
		let b = -1, bd = .9; for (let i = 0; i < PLOTS; i++) { const q = at(i), d = Math.hypot(Math.max(0, Math.abs(x - q.x) - PW / 2), Math.max(0, Math.abs(z - q.z) - PD / 2)); if (d < bd) { bd = d; b = i; } } return b;
	}
	function prompt(near) {
		if (near(shop, 2.6)) { if (pressed.has('f')) { pressed.delete('f'); ctx.openShop('farmshop'); } return '<kbd>F</kbd> 농장 가게 · 수확물 팔기와 업그레이드'; }
		if (near(board, 1.5)) { const v = pals.visit; if (pressed.has('f')) { pressed.delete('f'); ctx.openShop('farmwho'); return ''; } if (v && pressed.has('r')) { pressed.delete('r'); pals.home('🌱 내 밭으로 돌아왔어요'); return ''; } return v ? `<kbd>F</kbd> 다른 밭 고르기 · <kbd>R</kbd> 내 밭으로 돌아가기` : '<kbd>F</kbd> 친구 밭 가기 · 지금은 내 밭이에요'; }
		const i = nearest(); if (i < 0) return ''; if (pals.farm) return guest(i); const f = F(), P = f.plots[i], hit = pressed.has('f'), alt = pressed.has('r'), row = f.up.tr ? ' (트랙터로 한 줄)' : '', go = act => { if (hit) { pressed.delete('f'); begin(act, i); } };
		if (!P.on) { // two presses, because it costs money
			const pay = PLOT_PRICE[i], sure = armed === i && game.time < armT; if (hit) { pressed.delete('f'); if (S.cash < pay) toast(`밭을 여는 데 ${fmt(pay)}이 필요해요`); else if (sure) { S.cash -= pay; open(i); armed = -1; toast('🌱 새 밭이 생겼어요! 이제 갈 수 있어요'); ctx.tone(660, .12, 'sine', .1); ctx.tone(990, .25, 'sine', .1); save(); } else { armed = i; armT = game.time + 4; } }
			return sure ? `<kbd>F</kbd> 밭 열기 ${fmt(pay)} · 한 번 더 누르면 사요` : `<kbd>F</kbd> 밭 열기 ${fmt(pay)}`;
		}
		if (P.s === 0) { go('till'); return `<kbd>F</kbd> 밭 갈기${row}`; }
		if (P.s === 1) { const c = cropById(f.seed); if (alt) { pressed.delete('r'); ctx.openShop('farmseed'); return ''; } go('sow'); return `<kbd>F</kbd> 씨 뿌리기${row} · ${c.icon} ${c.name} ${fmt(c.seed)} · <kbd>R</kbd> 작물 고르기`; }
		const c = cropById(P.c); if (ripe(P)) { go('crop'); return `<kbd>F</kbd> 수확하기${row} · ${c.icon} ${c.name}`; }
		const more = !P.f && f.fert ? ` · <kbd>R</kbd> 비료 주기 (${f.fert}포대)` : ''; if (more && alt) { pressed.delete('r'); begin('fert', i); return ''; }
		const dry = P.g ? '목말라서 안 자라요' : '물을 줘야 자라요', state = `${c.icon} ${c.name} ${Math.floor(P.g / c.min * 100)}%`, time = P.w > 0 ? `${span(left(i))} 뒤 수확` : dry;
		if (P.weed) { go('weed'); return `<kbd>F</kbd> 잡초 뽑기 · ${state} · 잡초 때문에 느려요${more}`; }
		if (P.w < room(i) * .85) { go('water'); return `<kbd>F</kbd> 물 주기 · ${state} · ${time}${P.w > 0 ? ` · 물 ${span(P.w)} 남음` : ''}${more}`; }
		return `${state} · ${time} · ${raining() ? '비가 물을 줘요' : `물 ${span(P.w)} 남음`}${more}`;
	}
	function guest(i) { // in a friend's field: no money, no seeds, but every other hand is welcome
		const f = V(), P = f.plots[i], n = `${pals.visit.n}님의 밭`, hit = pressed.has('f'), go = act => { if (hit) { pressed.delete('f'); begin(act, i); } };
		if (pals.busy(i)) { pressed.delete('f'); return `${n} · 잠깐만요…`; } if (!P.on) return `${n} · 아직 안 연 칸이에요`; if (P.s === 0) { go('till'); return `<kbd>F</kbd> 밭 갈아 주기 · ${n}`; } if (P.s === 1) return `${n} · 갈아 둔 칸이에요 · 씨는 주인이 골라서 뿌려요`;
		const c = cropById(P.c), state = `${c.icon} ${c.name} ${Math.floor(P.g / c.min * 100)}%`; if (ripe(P)) { go('crop'); return `<kbd>F</kbd> 같이 수확하기 · ${c.icon} ${c.name} · 나는 덤으로 ${share(c)}개 · ${n}`; }
		if (P.weed) { go('weed'); return `<kbd>F</kbd> 잡초 뽑아 주기 · ${state} · ${n}`; } if (P.w < room(i, f) * .85) { go('water'); return `<kbd>F</kbd> 물 주기 · ${state} · ${P.w > 0 ? `물 ${span(P.w)} 남음` : '목말라요'} · ${n}`; }
		return `${state} · ${P.w > 0 ? `${span(left(i))} 뒤 수확` : '목말라요'} · ${n}`;
	}
	function open(i) { F().plots[i].on = true; draw(i); }

	// ------------------------------------------------ the stall
	const buy = (list, k) => {
		const U = UPS[k], f = F(), lv = f.up[k] | 0, max = U.price.length, done = lv >= max;
		ctx.item(list, { spr: '#5ab8ff', gh: '#cfe8ee', tr: '#c62a22' }[k], `${U.icon} ${U.name}${max > 1 ? ` ${lv}/${max}줄` : ''}`, U.d, done ? null : U.price[lv], !done, () => { f.up[k] = lv + 1; catchUp(); build(); toast(`${U.icon} ${U.name}${max > 1 ? ` · ${lv + 1}번째 줄에 달았어요` : ' 구매! 밭에서 F를 누르면 한 줄을 한 번에 해요'}`); ctx.tone(784, .12, 'sine', .08); ctx.reopen('farmshop'); }, done ? '완료' : undefined);
	};
	function seeds(list, kind) {
		const f = F(), s = ctx.season(); for (const c of [...CROPS].sort((a, b) => b.at.includes(s) - a.at.includes(s) || a.min - b.min)) {
			const on = f.seed === c.id, now = c.at.includes(s); ctx.item(list, c.col, `${c.icon} ${c.name}${now ? ' · 지금 제철' : ''}${on ? ' · 골랐어요' : ''}`, `${c.at.map(q => SEASONS[q].name).join('·')} · ${span(c.min / (now ? SEASON : 1))} 걸림 · 한 칸에 ${c.n}개, 모두 ${fmt(c.n * c.per)}`, null, true, () => { f.seed = c.id; toast(`${c.icon} 이제 ${c.name} 씨를 뿌려요`); if (kind === 'farmseed') ctx.closeShop(); else ctx.reopen(kind); }, `씨앗 ${fmt(c.seed)}`);
		}
	}
	const stateOf = f => { const on = f.plots.filter(P => P.on), n = on.filter(ripe).length, dry = on.filter(P => young(P) && P.w <= 0).length, weedy = on.filter(P => young(P) && P.weed).length, up = on.filter(young).length; return [n && `다 자란 밭 ${n}칸`, dry && `목마른 밭 ${dry}칸`, weedy && `잡초 난 밭 ${weedy}칸`, up && `자라는 중 ${up}칸`].filter(Boolean).join(' · ') || '아직 심은 게 없어요'; };
	const WHO = '🧑‍🌾 누구 밭에 갈까요?';
	function who(list) {
		const L = pals.list(), v = pals.visit, there = L.filter(q => q.r), away = L.filter(q => !q.r && q.v); ctx.title(WHO, '친구 밭에서는 밭 갈기, 물 주기, 잡초 뽑기, 수확을 도울 수 있어요. 수확물은 모두 주인 것이고, 도운 사람은 4분의 1만큼 덤으로 받아요.');
		ctx.item(list, '#8fdc5a', `🏡 내 밭${v ? '' : ' · 지금 여기'}`, stateOf(F()), null, true, () => { ctx.closeShop(); pals.home('🌱 내 밭으로 돌아왔어요'); }, v ? '돌아가기' : '보는 중');
		for (const q of there) { const f = pals.peekAt(q.u), on = v?.u === q.u; ctx.item(list, '#e0a83a', `🧑‍🌾 ${q.n}님의 밭${on ? ' · 지금 여기' : ''}`, f ? stateOf(f) : '밭을 살펴보는 중이에요', null, !on, () => { ctx.closeShop(); pals.go(q.u); }, on ? '보는 중' : '가기'); }
		for (const q of away) ctx.item(list, '#7a8288', `${q.n}님`, `${q.v}서버에 있거나 아직 연결하는 중이에요 · 폰 > 친구에서 따라갈 수 있어요`, null, false, () => { }, '—');
		if (!there.length) ctx.head(list, !ctx.net()?.on ? '온라인에 접속하면 친구 밭에 갈 수 있어요' : L.length ? '같은 서버에 있는 친구가 아직 없어요' : '폰 > 친구에서 친구를 추가하면 서로의 밭에 갈 수 있어요');
	}
	function page(kind, list) {
		if (kind === 'farmwho') { who(list); return true; } if (kind !== 'farmshop' && kind !== 'farmseed') return false; const f = F(), s = SEASONS[ctx.season()];
		if (kind === 'farmseed') { ctx.title('🌱 무엇을 심을까요?', `지금은 ${s.icon} ${s.name}이에요. 제철 작물은 40% 빨리 자라요. 씨앗 값은 뿌릴 때 한 칸씩 내요.`); seeds(list, kind); return true; }
		const have = CROPS.filter(c => f.bag[c.id] > 0), total = have.reduce((a, c) => a + f.bag[c.id] * c.per, 0); ctx.title('🌱 푸른 농장 가게', `밭을 갈고 씨를 뿌린 뒤 물을 주세요. 게임을 꺼도 물이 남은 만큼 자라요. 지금은 ${s.icon} ${s.name}이에요.`);
		const sell = L => { const v = L.reduce((a, c) => a + f.bag[c.id] * c.per, 0); for (const c of L) delete f.bag[c.id]; S.cash += v; f.sold += v; toast(`🧺 농작물 판매 · +${fmt(v)}`); ctx.tone(1320, .2, 'sine', .1); ctx.reopen('farmshop'); };
		ctx.item(list, '#3ad07a', '🧺 수확물 전부 팔기', have.length ? have.map(c => `${c.name} ${f.bag[c.id]}개`).join(', ') : '창고가 비었어요. 다 자란 작물을 수확해 오세요', null, total > 0, () => sell(have), total ? '+' + fmt(total) : '—');
		if (have.length > 1) for (const c of have) ctx.item(list, c.col, `${c.icon} ${c.name}만 팔기`, `${f.bag[c.id]}개 · 하나에 ${fmt(c.per)}`, null, true, () => sell([c]), '+' + fmt(f.bag[c.id] * c.per));
		ctx.head(list, '농장 키우기'); for (const k in UPS) buy(list, k);
		ctx.item(list, '#9a6b3a', `🌾 비료 ${FERT_PACK}포대`, `자라는 밭에서 R · 25% 빨리 자라고 20% 더 열려요 · 지금 ${f.fert}포대`, FERT_PRICE * FERT_PACK, true, () => { f.fert += FERT_PACK; ctx.reopen('farmshop'); });
		{ const i = f.plots.findIndex(P => !P.on), n = f.plots.filter(P => P.on).length; ctx.item(list, '#6d4a2c', `🟫 밭 열기 ${n}/${PLOTS}칸`, i < 0 ? '모든 밭을 열었어요' : '밭 앞에서 직접 골라 열 수도 있어요', i < 0 ? null : PLOT_PRICE[i], i >= 0, () => { open(i); toast('🌱 새 밭이 생겼어요!'); ctx.reopen('farmshop'); }, i < 0 ? '완료' : undefined); }
		ctx.head(list, '다음에 심을 작물'); seeds(list, kind);
		ctx.head(list, `지금까지 판 돈 ${fmt(f.sold)} · 길러 본 작물 ${CROPS.filter(c => f.dex[c.id]).length}/${CROPS.length}`); return true;
	}

	// ------------------------------------------------ what one sees
	const G = new THREE.Group(), cells = [], extra = new THREE.Group(); let tractor = null, spray = null, plank = null; G.name = 'farm'; G.add(extra); scene.add(G);
	const mesh = (g, m) => { const o = new THREE.Mesh(g, m); o.receiveShadow = o.castShadow = true; return o; };
	function draw(i) {
		const P = V().plots[i], C = cells[i], q = at(i), s = stageOf(P), thirsty = s >= 0 && s < 4 && P.w <= 0, key = [P.on, P.s, P.c, s, P.weed, P.w > 0, thirsty].join(); if (C.key === key) return; C.key = key;
		C.soil.geometry = earth(P.on ? P.s ? 2 : 1 : 0); C.soil.material = P.s === 2 && P.w > 0 ? material('wet', { color: 0x8c8078, roughness: .55 }) : material('soil', { roughness: 1 });
		C.plant.visible = s >= 0; if (s >= 0) { C.plant.geometry = plants(P.c, s); C.plant.material = thirsty ? material('dry', { color: 0xd8b878 }) : material('leaf', { roughness: .7 }); }
		C.weed.visible = !P.on || P.s === 0 || !!P.weed;
		if (!P.on && !C.sign) { const b = kit().add('wood', new THREE.BoxGeometry(1.5, .55, .05), 0, .95, 0).add('wood', new THREE.BoxGeometry(.08, 1.2, .08), 0, .55, -.06).build(), t = mesh(new THREE.PlaneGeometry(1.4, .45), new THREE.MeshStandardMaterial({ map: T.signTexture(`밭 ${fmt(PLOT_PRICE[i])}`, '#f3ecd9', '#a5401f', 512, 164), roughness: .8 })); t.position.set(0, .95, .03); b.add(t); b.position.set(q.x, Y, q.z); G.add(b); b.updateMatrixWorld(true); C.sign = b; C.board = t; }
		if (P.on && C.sign) { G.remove(C.sign); C.board.material.map.dispose(); C.board.material.dispose(); C.sign.traverse(o => o.geometry?.dispose()); C.sign = null; }
	}
	function park() { if (tractor) { tractor.position.set(yard.x, Y, yard.z); tractor.rotation.y = .35; } }
	function build() { // the things that were bought
		extra.traverse(o => { if (o.isMesh && o !== spray) o.geometry.dispose(); }); extra.clear(); spray = null; const f = V(), w = X0 + COLS * PW + (COLS - 1) * GAP, long = w - X0 + 1, pts = [];
		for (let r = 0; r < (f.up.spr | 0); r++) { const z = at(r * COLS).z + PD / 2 + .35, k = kit(); k.add('blue', cyl(.035, .035, long, 8), 0, .06, 0, 0, 0, Math.PI / 2); for (let i = 0; i < COLS; i++) { const x = at(i).x - (X0 + w) / 2; k.add('metal', cyl(.02, .02, .7, 8), x, .38, 0).add('black', cyl(.05, .035, .09, 10), x, .76, 0); for (let n = 0; n < 26; n++) pts.push([x + (X0 + w) / 2, z, n / 26]); } const g = k.build(); g.position.set((X0 + w) / 2, Y, z); extra.add(g); }
		if (pts.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pts.length * 3), 3)); spray = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xd8efff, size: .07, transparent: true, opacity: .7, depthWrite: false })); spray.frustumCulled = false; spray.userData.pts = pts; extra.add(spray); }
		for (let r = 0; r < (f.up.gh | 0); r++) {
			const z = at(r * COLS).z, x = (X0 + w) / 2, rad = PD / 2 + .15, k = kit(), n = 13; for (let i = 0; i < n; i++) k.add('metal', new THREE.TorusGeometry(rad, .03, 5, 20, Math.PI), -long / 2 + long * i / (n - 1), 0, 0, 0, Math.PI / 2); for (const a of [0, .8, -.8]) k.add('metal', cyl(.02, .02, long, 6), 0, Math.cos(a) * rad, Math.sin(a) * rad, 0, 0, Math.PI / 2);
			const g = k.build(), film = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, long, 28, 1, true, 0, Math.PI).rotateZ(Math.PI / 2), M.film ||= new THREE.MeshStandardMaterial({ color: 0xeaf6f8, roughness: .25, transparent: true, opacity: .2, side: THREE.DoubleSide, depthWrite: false })); film.renderOrder = 2; g.add(film); g.position.set(x, Y, z); extra.add(g);
		}
		if (f.up.tr && !tractor) { tractor = tractorModel(); G.add(tractor); park(); } if (tractor) tractor.visible = !!f.up.tr; name();
		G.updateMatrixWorld(true);
	}
	const kits = new Map(); // who -> his tools: 'me', or somebody else in the field
	function putAway(who) { const q = kits.get(who); if (q) { for (const k in q.tools) q.tools[k].visible = false; q.drops.visible = false; if (q.tractor) q.tractor.visible = false; } }
	function hold(who, p, w) { // the tool in the hands
		let q = kits.get(who); if (!q) {
			const hoe = kit().add('wood', cyl(.018, .022, 1.35, 8), 0, .1, 0).add('metal', new THREE.BoxGeometry(.2, .02, .16), 0, -.56, .08).build(), can = kit().add('blue', cyl(.12, .13, .24, 16), 0, 0, 0).add('metal', cyl(.02, .025, .34, 8), 0, .04, .24, 1).add('metal', cyl(.05, .025, .05, 10), 0, .14, .39, 1).add('metal', new THREE.TorusGeometry(.1, .012, 6, 16, Math.PI), 0, .12, 0, 0, Math.PI / 2).build();
			q = { tools: { till: hoe, water: can } }; for (const k in q.tools) scene.add(q.tools[k]); kits.set(who, q); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(40 * 3), 3)); q.drops = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xc8e6ff, size: .035, transparent: true, opacity: .85, depthWrite: false })); q.drops.frustumCulled = false; scene.add(q.drops);
		}
		const { tools, drops } = q, f = new V3(Math.sin(p.yaw), 0, Math.cos(p.yaw)), h = p.pos.clone().addScaledVector(f, .5); for (const k in tools) tools[k].visible = k === w.act; drops.visible = w.act === 'water';
		if (w.act === 'till') { const a = Math.max(0, Math.sin(w.t * 8)); tools.till.position.copy(h); tools.till.position.y += .78 + a * .4; tools.till.rotation.set(-.5 - a * .9, p.yaw, 0, 'YXZ'); }
		if (w.act === 'water') { const o = tools.water; o.position.copy(h); o.position.y += .95; o.rotation.set(.75, p.yaw + Math.sin(w.t * 3) * .4, 0, 'YXZ'); o.updateMatrixWorld(true); const s = new V3(0, .14, .4).applyMatrix4(o.matrixWorld), A = drops.geometry.attributes.position; for (let i = 0; i < 40; i++) { const t = (w.t * 2.2 + i / 40) % 1, a = o.rotation.y + Math.sin(i * 7.3) * .3, v = .55 + (i % 5) * .08; A.setXYZ(i, s.x + Math.sin(a) * v * t, Math.max(Y, s.y - t * t * 1.1), s.z + Math.cos(a) * v * t); } A.needsUpdate = true; }
	}
	// the others who are working in the field: their tools, and the tractor under them. m.fm is what net() gives in their game
	function others(near) {
		const here = new Set(), t = performance.now(); let riding = false;
		if (near) for (const r of ctx.remotes()) {
			const m = r.s?.fm; if (!Array.isArray(m) || r.hid || r.car || r.air || Math.hypot(r.pos.x - ctx.camera.position.x, r.pos.z - ctx.camera.position.z) > 90) continue; here.add(r.id);
			const a = r.farm ||= {}; if (a.act !== m[0] || a.i !== m[1]) { a.act = m[0]; a.i = m[1]; a.t0 = t; } hold(r.id, r, { act: a.act, t: (t - a.t0) / 1000 });
			const q = kits.get(r.id); if (a.act === 'tr') { if (!q.tractor) { q.tractor = tractorModel(); scene.add(q.tractor); } q.tractor.visible = true; q.tractor.position.set(r.pos.x + Math.sin(r.yaw) * .35, Y, r.pos.z + Math.cos(r.yaw) * .35); q.tractor.rotation.y = r.yaw; if (pals.farm && pals.visit.sid === r.id) riding = true; } else if (q.tractor) q.tractor.visible = false;
		}
		for (const [k, q] of kits) if (k !== 'me' && !here.has(k)) { putAway(k); kits.delete(k); for (const o of [...Object.values(q.tools), q.drops, q.tractor]) if (o) { scene.remove(o); o.traverse(m => m.geometry?.dispose()); } q.drops.material.dispose(); }
		if (tractor && !work?.row) tractor.visible = !!V().up.tr && !riding;
	}
	const net = () => work ? [work.row ? 'tr' : work.act, work.i] : undefined;
	// how somebody at work stands, for online.js: he bends down to sow, weed, pick and spread
	function pose(r, m) { const a = Array.isArray(m.fm) ? m.fm[0] : null; r.bend = (r.bend || 0) + ((['sow', 'weed', 'crop', 'fert'].includes(a) ? 1 : 0) - (r.bend || 0)) * .15; if (a === 'tr') return { sit: true }; if (!a && r.bend < .02) return null; const t = (performance.now() - (r.farm?.t0 || 0)) / 1000; return { crouch: r.bend, pitch: a === 'till' ? -.35 + Math.sin(t * 8) * .35 : -.45, twoHand: a === 'till' }; }
	function name() { // whose fields these are, on the board
		const t = pals.farm ? `${pals.visit.n}님의 밭` : '내 밭'; if (!plank || plank.userData.t === t) return; plank.userData.t = t; const M = plank.material; M.map?.dispose(); M.map = M.emissiveMap = T.signTexture(t, '#d9c494', pals.farm ? '#a5401f' : '#2f5a2a', 512, 128); M.needsUpdate = true;
	}
	function setBoard() { // two posts, a plank under a little roof, an arrow and two pots of flowers
		const y = groundY(board.x, board.z), k = kit(), box = (a, b, c) => new THREE.BoxGeometry(a, b, c), z = -.9; for (const s of [-1, 1]) { k.add('wood', cyl(.055, .065, 2.1, 10), s * 1.05, 1.05, z).add('dark', cyl(.17, .13, .26, 14), s * 1.42, .13, z + .1); for (let i = 0; i < 9; i++) { const a = i * 2.4, r = .03 + i * .012; k.add('green', cyl(.006, .008, .2, 5), s * 1.42 + Math.cos(a) * r, .33, z + .1 + Math.sin(a) * r).add('gloss:' + ['#f2c62e', '#e8609a', '#f4f4f4'][i % 3], new THREE.SphereGeometry(.032, 8, 6), s * 1.42 + Math.cos(a) * r * 1.5, .43 + (i % 3) * .03, z + .1 + Math.sin(a) * r * 1.5); } }
		k.add('wood', box(2.3, .66, .05), 0, 1.5, z).add('wood', box(1.5, .28, .04), 0, .98, z + .01); for (const s of [-1, 1]) k.add('green', box(2.6, .035, .3), 0, 2.13, z + s * .12, s * .5);
		const g = new THREE.Group(); g.add(k.build()); plank = mesh(new THREE.PlaneGeometry(2.1, .525), new THREE.MeshStandardMaterial({ roughness: .8, emissive: 0xffffff, emissiveIntensity: .03 })); plank.position.set(0, 1.5, z + .03); g.add(plank); const low = mesh(new THREE.PlaneGeometry(1.42, .222), new THREE.MeshStandardMaterial({ map: T.signTexture('친구 밭 가기', '#6d4a2c', '#f4f7d8', 512, 80), roughness: .8 })); low.position.set(0, .98, z + .035); g.add(low);
		g.position.set(board.x, y, board.z); G.add(g); world.solids.push({ x0: board.x - 1.15, x1: board.x + 1.15, z0: board.z + z - .08, z1: board.z + z + .08, h: 2.1, kind: 'prop' });
	}
	const mid = { x: (L.x0 + L.x1) / 2, z: (L.z0 + L.z1) / 2 }, away = q => Math.hypot(q.x - mid.x, q.z - mid.z);
	const pals = createFarmPals({
		online: () => ctx.net?.(), pals: () => ctx.pals?.(), mine: () => { catchUp(); return F(); }, help, now, player: () => ctx.player(), toast, tone: ctx.tone, save, dist: away,
		show: all => { if (pals.farm) catchUp(pals.farm); for (let i = 0; i < PLOTS; i++) draw(i); if (all) build(); }, menu: () => { if (ctx.shopOpen?.() && ctx.$('shopTitle').textContent === WHO) ctx.reopen('farmwho'); },
	});
	const met = new Map(); // a friend who is at the farm, too: say once in a while how to get into his field
	function meet() { const p = ctx.player(); if (!p || p.dead || pals.visit || away(p.pos) > 32) return; for (const q of pals.list()) if (q.r && away(q.r.pos) < 32 && performance.now() - (met.get(q.u) ?? -1e9) > 9e5) { met.set(q.u, performance.now()); toast(`🧑‍🌾 ${q.n}님도 농장에 있어요 · 「친구 밭 가기」 팻말에서 서로의 밭에 갈 수 있어요`); return; } }
	function setup() {
		const y = groundY(shop.x, shop.z), g = new THREE.Group(), k = kit(), box = (a, b, c) => new THREE.BoxGeometry(a, b, c); // the stall: a counter under a striped roof, with crates in front
		k.add('wood', box(4, 2.4, .08), 0, 1.2, -3.2).add('wood', box(.08, 2.4, 1.6), -1.96, 1.2, -2.4).add('wood', box(.08, 2.4, 1.6), 1.96, 1.2, -2.4).add('dark', box(4, .95, .4), 0, .48, -1.5); for (let i = 0; i < 8; i++) k.add(i % 2 ? 'white' : 'green', box(.56, .06, 2.8), -1.96 + i * .56, 2.55, -2.15, .3);
		const heap = [['#7cc24a', .1], ['#d8372a', .07], ['#e07f1f', .13], ['#b98d55', .07], ['#f2c62e', .06]]; heap.forEach(([c, r], i) => { const x = -1.56 + i * .78; k.add('wood', box(.68, .24, .5), x, 1.06, -1.5); for (let n = 0; n < 12; n++) k.add('gloss:' + c, new THREE.SphereGeometry(r, 8, 6), x + ((n % 4) - 1.5) * .15, 1.2 + (n > 7 ? .06 : 0), -1.62 + Math.floor((n % 8) / 4) * .22); });
		g.add(k.build()); const tx = T.signTexture('푸른 농장 가게', '#24502a', '#f4f7d8'), sg = new THREE.Mesh(new THREE.BoxGeometry(3.4, .66, .08), new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .35, roughness: .6 })); sg.position.set(0, 2.98, -.95); g.add(sg); g.position.set(shop.x, y, shop.z); G.add(g);
		world.solids.push({ x0: shop.x - 2, x1: shop.x + 2, z0: shop.z - 3.25, z1: shop.z - 1.28, h: 2.6, kind: 'prop' }); setBoard(); buildGrid(); ctx.addMarker(new V3(shop.x, y, shop.z), 0x8fdc5a, 'farm');
		for (let i = 0; i < PLOTS; i++) { const q = at(i), C = { soil: mesh(earth(0), material('soil', { roughness: 1 })), plant: mesh(undefined, material('leaf', { roughness: .7 })), weed: mesh(weeds(), material('leaf')) }; C.soil.castShadow = false; for (const o of [C.soil, C.plant, C.weed]) { o.position.set(q.x, Y, q.z); G.add(o); } cells.push(C); }
		catchUp(); for (let i = 0; i < PLOTS; i++) draw(i); build();
	}
	let tick = 0, told = null;
	function live() { // every frame, wherever the player is
		const c = ctx.camera.position, seen = !game.inside && Math.hypot((L.x0 + L.x1) / 2 - c.x, (L.z0 + L.z1) / 2 - c.z) < 190; if (seen && !G.visible) tick = 0; G.visible = seen;
		pals.frame(); others(seen);
		if (tick++ % 30 === 0) {
			catchUp(); if (pals.farm) catchUp(pals.farm); meet(); if (seen) for (let i = 0; i < PLOTS; i++) draw(i);
			const n = F().plots.filter(ripe).length; if (told != null && n > told && !work) toast(`🌱 푸른 농장에 다 자란 밭이 ${n}칸 있어요`); told = n;
		}
		if (spray && G.visible) { // half a minute on, half a minute off
			spray.visible = !raining() && game.time % 24 < 9; if (!spray.visible) return; const A = spray.geometry.attributes.position; spray.userData.pts.forEach(([x, z, s], i) => { const t = (game.time * .9 + s) % 1, a = s * 40 + game.time * 1.1, r = 3.4 * t; A.setXYZ(i, x + Math.cos(a) * r, Y + .8 + t * 1.7 - t * t * 2.45, z + Math.sin(a) * r * .8 - 2.2 * t); }); A.needsUpdate = true;
		}
	}
	const line = () => { const f = F(), on = f.plots.filter(P => P.on), n = on.filter(ripe).length, dry = on.filter(P => P.s === 2 && !ripe(P) && P.w <= 0).length, up = on.filter(P => P.s === 2 && !ripe(P)).length; return n ? `다 자란 밭 ${n}칸 · 수확하러 가세요` : dry ? `목마른 밭 ${dry}칸` : up ? `자라는 중 ${up}칸` : '밭을 갈고 씨를 뿌려 돈 벌기'; };
	setup();
	return {
		prompt, update, live, stop, shop: page, line, spot: shop, at, net, pose, pals, onEvent: pals.onEvent, board, get work() { return work; }, begin, catchUp,
		// for the admin screen
		dev: {
			all() { for (const P of F().plots) P.on = true; this.show(); }, ripen() { for (const P of F().plots) if (P.s === 2) { P.g = cropById(P.c).min; P.weed = 0; } this.show(); }, wet() { F().plots.forEach((P, i) => { if (P.s === 2) P.w = room(i); }); this.show(); },
			weeds() { for (const P of F().plots) if (P.s === 2 && !ripe(P)) P.weed = 1; this.show(); }, skip(min) { F().t -= min * 6e4; catchUp(); this.show(); },
			sow(id) { F().plots.forEach((P, i) => { if (P.on) Object.assign(P, { s: 2, c: id, g: 0, w: room(i), weed: 0, f: 0, wa: [.4] }); }); this.show(); }, clear() { F().plots.forEach((P, i) => { F().plots[i] = { on: P.on, s: 0 }; }); this.show(); }, up(k, v) { F().up[k] = v; this.show(); },
			show() { for (let i = 0; i < PLOTS; i++) draw(i); build(); },
		},
	};
}
