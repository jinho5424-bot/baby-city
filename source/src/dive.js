// Diving: going under from the surface, moving in every direction, holding the breath, and what lies on the bottom.
// The look of it all is in seabed.js, the water itself (where, how deep) in swim.js. While he dives p.swim stays true, so everything that
// asks for a swimmer (no weapons, no doors, the pose, other players' screens) goes on working; dive.on says that he is below.
//  - S.sea = { d: day, o: { key: 1 } chests and shells opened that day, rel: { id: 1 } finds of the sea, n: chests ever, gear, deep: metres }
//  - Chests and shells lie where the day's number puts them (spot(), shell()), the same for everybody, new ones every morning. The finds lie still.
//  - How to get down and up: C or 하강 (the fire button turns into it), SPACE or 상승, or simply swim where the camera looks.
import * as THREE from 'three';
import { WATER_Y, bedY, offshore, inWater } from './swim.js';
import { createSeabed, bed, rnd, WRECK, fromWreck, wreckPush, inShip } from './seabed.js';
import { inSeoul } from './seoulland.js';
import { wearOnBack } from './armor.js';
import { today } from './calendar.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const TOP = WATER_Y - 1.4;  // height of the feet of somebody who floats
const MID = 1.28;           // from the feet to the middle of a body lying in the water
const AIR = 42, TANK = 420; // seconds of breath, and with the diving gear
export const GEAR = 60000, PEARL = 3000, BLACK = 25000, HOLD = 250000, FIND = 100000; // $: the gear, a pearl, a black one, the ship's own chest (once a day), a find
const CHEST = 80, SHELL = 21; // metres between the places where one may lie
WRECK.x = -232; WRECK.z = 352;
// the finds: [id, name, picture, x, z]. u, h, v instead: inside the wreck
export const FINDS = [
	['crown', '금관', '👑', { u: -.5, h: .55, v: 6.6 }], ['bell', '난파선의 종', '🔔', { u: -.6, h: 3.05, v: 8.6 }],
	['vase', '청자 매병', '🏺', -300, 120], ['turtle', '황금 거북', '🐢', -205, 520], ['mirror', '청동 거울', '🪞', 1010, 610], ['letter', '유리병 편지', '🍾', -190, 40],
	['jar', '달항아리', '🫙', 0, 0], ['cup', '은잔', '🏆', 0, 0], ['compass', '뱃사람의 나침반', '🧭', 0, 0], ['seal', '돌거북 도장', '🗿', 0, 0],
];
// where the finds in the river of Seoul lie, and what the tackle shop says about each of them
const RIVER = { jar: [-14850, -10697], cup: [-18086, -12179], compass: [-3724, -12762], seal: [-10633, -13363] };
const HINT = { crown: '난파선 응애호 안쪽 깊은 곳', bell: '난파선 응애호 갑판 위', vase: '식인종 섬 북동쪽 바다', turtle: '구도심 남서쪽 앞바다', mirror: '응애강, 동작교와 한울대교 사이', letter: '구도심 서쪽 앞바다', jar: '이촌 앞 한강 바닥', cup: '여의나루 앞 한강 바닥', compass: '강변역 앞 한강 바닥', seal: '옥수 앞 한강 바닥' };
export const SPOTS = [['난파선 응애호', () => [WRECK.x, WRECK.z]]];

// the body bent the way it swims: a is how far up it points. For the player and for everybody online
export function tip(m, a) {
	if (!a) { if (m.rotation.order !== 'XYZ') { m.rotation.order = 'XYZ'; m.rotation.x = 0; } return; }
	m.rotation.order = 'YXZ'; m.rotation.x = -a; const c = Math.cos(a), s = Math.sin(a), y = m.rotation.y; m.position.y += MID * (1 - c); m.position.x += MID * s * Math.sin(y); m.position.z += MID * s * Math.cos(y);
}

// c: { S, game, scene, camera, $, player(), keys, pressed, mouse, touch(), few, normals, sand, fx: waterFx, toast, fmt, save, tone, splash, noise, hurt, skill, admin fast(), god(), pad(): a pad is used, audio, floor(x, z, y), height(), suited(), hideAir() }
export function createDive(c) {
	const { S, game, scene, camera, $, keys, pressed, mouse, toast, fmt } = c, sea = createSeabed({ scene, camera, few: c.few, normals: c.normals, sand: c.sand, height: c.height });
	let on = false, air = AIR, pitch = 0, bubT = 0, warnT = 0, hud = null, near = null, listT = 0, things = [], last = null, shown = 0, muffle = null, ringT = 0;
	const vel = new V3(), dir = new V3(), look = new V3(), mid = new V3(), old = new V3(), swayT = { t: 0 };
	const D = () => { const s = S.sea && typeof S.sea === 'object' ? S.sea : S.sea = {}, n = today().n; if (s.d !== n) { s.d = n; s.o = {}; } s.rel ||= {}; s.n ||= 0; s.deep ||= 0; return s; };
	const lung = () => D().gear ? TANK : AIR + (c.skill('stamina') || 0) * 30;
	const depthAt = p => WATER_Y - bed(p.x, p.z);
	const canDive = p => p.swim && !c.suited() && !p.dead && depthAt(p.pos) > 2.3;

	// ---------------------------------------------------------------- what lies there
	const G = sea, gold = '#ffc93a';
	const chestGeo = (() => { // body and lid apart, the lid turns round its back edge
		const wood = (x, y, z) => sea.mixC('#4c2f17', '#83552c', Math.abs(Math.sin(y * 34)) * .6 + rnd(x * 40, z * 40) * .4), iron = '#6d5a30', band = (L, w) => { for (const x of [-.3, 0, .3]) L.push(sea.paint(sea.place(w(x), [0, 0, 0]), iron)); };
		const b = [], box = (s, p, k) => b.push(sea.paint(sea.place(new THREE.BoxGeometry(...s, 1, 4, 1), p), k)); box([.86, .4, .05], [0, .2, .26], wood); box([.86, .4, .05], [0, .2, -.26], wood); box([.05, .4, .5], [.41, .2, 0], wood); box([.05, .4, .5], [-.41, .2, 0], wood); box([.86, .04, .54], [0, .02, 0], wood); band(b, x => new THREE.BoxGeometry(.07, .42, .59).translate(x, .2, 0)); box([.16, .16, .03], [0, .33, .3], '#b8923c'); box([.03, .06, .01], [0, .32, .318], '#1a1208'); for (const s of [-1, 1]) b.push(sea.paint(sea.place(new THREE.TorusGeometry(.07, .014, 5, 12), [s * .45, .22, 0], [0, Math.PI / 2, 0]), iron));
		const l = [], half = (r, len, x) => new THREE.CylinderGeometry(r, r, len, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2).translate(x, 0, .27); l.push(sea.paint(half(.27, .86, 0), (x, y, z) => sea.mixC('#4c2f17', '#83552c', Math.abs(Math.sin(z * 30))))); band(l, x => half(.29, .07, x)); l.push(sea.paint(new THREE.BoxGeometry(.13, .12, .03).translate(0, -.02, .555), '#b8923c'));
		const coins = [], coin = new THREE.CylinderGeometry(.035, .035, .008, 10); for (let i = 0; i < 70; i++) { const x = (rnd(i, 1) - .5) * .7, z = (rnd(i, 2) - .5) * .4, y = .3 + .1 * Math.cos(x * 3.4) * Math.cos(z * 5) * rnd(i, 3) + .02; coins.push(sea.paint(sea.place(coin.clone(), [x, y, z], [(rnd(i, 4) - .5) * 1.6, rnd(i, 5) * 6, (rnd(i, 6) - .5) * 1.6]), i % 9 ? '#ffc23a' : '#e9eef2')); } coins.push(sea.paint(new THREE.BoxGeometry(.74, .04, .44).translate(0, .28, 0), '#d99a22')); for (const [x, z, k] of [[-.2, .06, '#e0274a'], [.17, -.08, '#1fae6a'], [.05, .12, '#2f6df0']]) coins.push(sea.paint(sea.place(new THREE.OctahedronGeometry(.045), [x, .42, z], [.4, x * 9, .2]), k));
		return [sea.join(b), sea.join(l), sea.join(coins)];
	})();
	const shellGeo = (() => { const half = up => { const g = new THREE.SphereGeometry(.24, 28, 7, 0, Math.PI * 2, 0, 1.25), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(x, z + .24), r = Math.hypot(x, z) / .24; p.setXYZ(i, x * 1.15, (p.getY(i) - .076) * .75 + Math.sin(a * 16) * .014 * r, z); } g.translate(0, 0, .24); if (!up) g.scale(1, -1, 1); g.computeVertexNormals(); return sea.join([sea.paint(g, (x, y, z) => sea.mixC('#9c8f86', '#5b4a52', Math.sin(Math.hypot(x, z) * 60) * .5 + .5)), sea.paint(g.clone().scale(.94, .82, .94).translate(0, 0, .012), (x, y, z) => sea.mixC('#f3e6f2', '#b9d8e8', Math.hypot(x, z) * 2.4))]); }; return [half(false), half(true), sea.join([sea.paint(new THREE.SphereGeometry(.05, 14, 10), '#fff6ee')]), sea.join([sea.paint(new THREE.SphereGeometry(.055, 14, 10), '#3a3548')])]; })();
	const lathe = (P, n = 26) => new THREE.LatheGeometry(P.map(q => new THREE.Vector2(...q)), n), FORM = {
		crown: () => { const L = [sea.paint(new THREE.CylinderGeometry(.13, .125, .06, 28, 1, true).translate(0, .03, 0), gold), sea.paint(new THREE.TorusGeometry(.128, .008, 5, 28).rotateX(Math.PI / 2), gold), sea.paint(new THREE.TorusGeometry(.132, .008, 5, 28).rotateX(Math.PI / 2).translate(0, .06, 0), gold)]; for (let i = 0; i < 5; i++) { const a = (i - 2) * .5, x = Math.sin(a) * .128, z = Math.cos(a) * .128, put = (g, y, dx = 0) => L.push(sea.paint(sea.place(g.translate(dx, 0, 0), [x, y, z], [0, a, 0]), gold)); put(new THREE.BoxGeometry(.012, .2, .006), .15); for (const y of [.12, .17, .22]) { put(new THREE.BoxGeometry(.07, .01, .006), y); for (const s of [-1, 1]) put(new THREE.BoxGeometry(.01, .035, .006), y + .015, s * .032); } L.push(sea.paint(new THREE.SphereGeometry(.014, 7, 6).translate(x * 1.03, .252, z * 1.03), '#3fbf8a')); for (const y of [.1, .145, .195]) L.push(sea.paint(new THREE.SphereGeometry(.009, 6, 5).translate(x * 1.07, y, z * 1.07), '#4fd09a')); } return L; },
		bell: () => [sea.paint(lathe([[.001, .3], [.05, .295], [.085, .26], [.095, .16], [.12, .06], [.165, 0], [.15, 0], [.1, .08], [.075, .22], [.001, .26]]), (x, y) => Math.abs(y - .05) < .012 || Math.abs(y - .2) < .008 ? '#f0cf7a' : sea.mixC('#b98a35', '#4f8f78', rnd(x * 30, y * 30) * .55)), sea.paint(new THREE.TorusGeometry(.035, .011, 6, 14).translate(0, .325, 0), '#a87c30'), sea.paint(new THREE.SphereGeometry(.03, 9, 7).translate(0, .015, 0), '#7d6a3a')],
		vase: () => [sea.paint(lathe([[.001, 0], [.06, 0], [.062, .02], [.052, .08], [.075, .2], [.12, .31], [.125, .36], [.1, .41], [.045, .43], [.036, .45], [.05, .465], [.04, .465], [.03, .44], [.001, .42]], 34), (x, y, z) => { const a = Math.atan2(z, x), k = Math.hypot((a * 3.2 % 1.57 + 1.57) % 1.57 - .785, (y - .3) * 14); return k < .4 && y > .22 ? '#eef3ea' : y < .06 && Math.sin(a * 14) > .5 ? '#5e8d7c' : '#8fbfa6'; })],
		jar: () => [sea.paint(lathe([[.001, 0], [.075, 0], [.08, .012], [.14, .08], [.178, .17], [.18, .2], [.172, .25], [.13, .33], [.095, .355], [.09, .38], [.08, .38], [.08, .35], [.001, .33]], 34), (x, y, z) => sea.mixC('#f4f1e8', '#d9d2c2', rnd(x * 14, y * 14 + z * 9) * .5))],
		turtle: () => { const g = [sea.paint(sea.place(new THREE.SphereGeometry(.13, 18, 10, 0, 6.2832, 0, 1.6), [0, .035, 0], [0, 0, 0], [1, .72, 1.22]), (x, y, z) => Math.abs(Math.sin(x * 38)) < .22 || Math.abs(Math.sin(z * 32)) < .2 ? '#b57d16' : gold), sea.paint(sea.place(new THREE.SphereGeometry(.045, 10, 8), [0, .07, .2], [0, 0, 0], [.9, .85, 1.3]), gold), sea.paint(new THREE.ConeGeometry(.018, .06, 6).rotateX(-1.7).translate(0, .035, -.18), gold)]; for (const [x, z, a] of [[.12, .1, .7], [-.12, .1, -.7], [.11, -.1, 2.3], [-.11, -.1, -2.3]]) g.push(sea.paint(sea.place(new THREE.SphereGeometry(.04, 8, 6), [x, .025, z], [0, a, 0], [.75, .45, 1.6]), gold)); for (const s of [-1, 1]) g.push(sea.paint(new THREE.SphereGeometry(.008, 6, 5).translate(s * .026, .085, .235), '#b3122a')); return g; },
		mirror: () => { const g = [sea.paint(new THREE.CylinderGeometry(.14, .14, .014, 34).translate(0, .01, 0), '#6fa08a'), sea.paint(new THREE.TorusGeometry(.137, .009, 5, 34).rotateX(Math.PI / 2).translate(0, .018, 0), '#b08d45'), sea.paint(new THREE.TorusGeometry(.085, .005, 5, 28).rotateX(Math.PI / 2).translate(0, .018, 0), '#b08d45'), sea.paint(new THREE.SphereGeometry(.018, 9, 7).translate(0, .022, 0), '#c9a654')]; for (let i = 0; i < 12; i++) { const a = i * .5236; g.push(sea.paint(sea.place(new THREE.ConeGeometry(.012, .035, 4), [Math.sin(a) * .11, .02, Math.cos(a) * .11], [Math.PI / 2, 0, -a]), '#b08d45')); g.push(sea.paint(new THREE.SphereGeometry(.007, 5, 4).translate(Math.sin(a * 1) * .055, .02, Math.cos(a) * .055), '#b08d45')); } return g.map(q => q.rotateX(1.05).translate(0, .1, 0)); },
		letter: () => [sea.paint(lathe([[.001, 0], [.055, 0], [.06, .01], [.06, .17], [.045, .21], [.02, .24], [.02, .3], [.025, .305], [.025, .32], [.001, .32]], 20), (x, y) => y > .3 ? '#8a5f34' : '#4f9f80'), sea.paint(new THREE.CylinderGeometry(.028, .028, .15, 10).translate(0, .09, .036), '#f0e2b8'), sea.paint(new THREE.TorusGeometry(.03, .006, 5, 12).rotateX(Math.PI / 2).translate(0, .09, .036), '#b3122a')].map(q => q.rotateZ(1.35).translate(.12, .07, 0)),
		cup: () => [sea.paint(lathe([[.001, 0], [.07, 0], [.072, .012], [.03, .025], [.016, .05], [.016, .11], [.03, .13], [.07, .17], [.085, .23], [.088, .29], [.08, .29], [.075, .23], [.055, .18], [.001, .16]]), (x, y, z) => Math.abs(y - .235) < .012 ? gold : Math.sin(Math.atan2(z, x) * 9) > .6 && y > .14 && y < .21 ? '#8d9aa6' : '#d8e0e8'), ...[-1, 1].map(s => sea.paint(sea.place(new THREE.TorusGeometry(.045, .008, 5, 14, 3.4), [s * .085, .215, 0], [0, 0, s > 0 ? -1.7 : 1.4]), '#d8e0e8'))],
		compass: () => { const g = [sea.paint(lathe([[.001, 0], [.1, 0], [.108, .01], [.108, .05], [.098, .055], [.096, .035], [.001, .035]], 30), '#c2953c'), sea.paint(new THREE.CircleGeometry(.096, 30).rotateX(-Math.PI / 2).translate(0, .038, 0), (x, y, z) => Math.hypot(x, z) > .08 && Math.sin(Math.atan2(x, z) * 16) > .4 ? '#2b2620' : '#f2e8cc'), sea.paint(new THREE.TorusGeometry(.026, .006, 5, 14).translate(0, .025, -.132), '#c2953c')]; for (const [s, k] of [[1, '#c3202f'], [-1, '#22303a']]) g.push(sea.paint(sea.place(new THREE.ConeGeometry(.012, .075, 4), [0, .046, s * .037], [s * Math.PI / 2, 0, 0], [1, 1, .4]), k)); return g.map(q => q.rotateX(.5).translate(0, .06, 0)); },
		seal: () => { const st = (x, y, z) => sea.mixC('#a7a298', '#6f7a60', rnd(x * 26, y * 26 + z * 13) * .7), g = [sea.paint(new THREE.BoxGeometry(.2, .1, .2, 3, 2, 3).translate(0, .05, 0), st), sea.paint(new THREE.BoxGeometry(.21, .014, .21).translate(0, .1, 0), '#8a4a3c'), sea.paint(sea.place(new THREE.SphereGeometry(.08, 14, 8, 0, 6.2832, 0, 1.6), [0, .105, -.005], [0, 0, 0], [1, .8, 1.15]), (x, y, z) => Math.abs(Math.sin(x * 50)) < .2 || Math.abs(Math.sin(z * 44)) < .2 ? '#59614c' : st(x, y, z)), sea.paint(sea.place(new THREE.SphereGeometry(.03, 9, 7), [0, .155, .1], [-.4, 0, 0], [.9, 1, 1.4]), st)]; for (const [x, z] of [[.065, .06], [-.065, .06], [.06, -.065], [-.06, -.065]]) g.push(sea.paint(sea.place(new THREE.SphereGeometry(.024, 7, 5), [x, .115, z], [0, 0, 0], [1, .6, 1.4]), st)); return g; },
	};
	const pool = { chest: [], shell: [], find: {} };
	const add = m => { m.frustumCulled = false; m.userData.skip = true; m.visible = false; sea.group.add(m); return m; };
	function chestM(i) { return pool.chest[i] ||= (() => { const g = add(new THREE.Group()), [b, l, k] = chestGeo, lid = new THREE.Mesh(l, sea.reef); lid.position.set(0, .4, -.27); g.add(new THREE.Mesh(b, sea.reef), lid, new THREE.Mesh(k, sea.gold)); g.userData.lid = lid; g.userData.coins = g.children[2]; g.scale.setScalar(1.25); return g; })(); }
	function shellM(i) { return pool.shell[i] ||= (() => { const g = add(new THREE.Group()), [a, b, p, q] = shellGeo, up = new THREE.Mesh(b, sea.reef), w = new THREE.Mesh(p, sea.gold), k = new THREE.Mesh(q, sea.gold); w.position.set(0, .02, .25); k.position.copy(w.position); g.add(new THREE.Mesh(a, sea.reef), up, w, k); Object.assign(g.userData, { up, w, k }); return g; })(); }
	const findM = id => pool.find[id] ||= add(new THREE.Mesh(sea.join(FORM[id]()), sea.gold));

	// the chest of a square of 80 m today, or null; the wreck has its own
	function spot(I, J, day = D().d) { const k = day * 7 + 100; if (rnd(I, J, k) > .55) return null; const x = (I + .1 + rnd(I, J, k + 1) * .8) * CHEST, z = (J + .1 + rnd(I, J, k + 2) * .8) * CHEST; if (!wet(x, z, 12) || Math.hypot(x - WRECK.x, z - WRECK.z) < 18) return null; const y = bed(x, z), deep = WATER_Y - y; return { kind: 'chest', id: `c${I},${J}`, x, y, z, a: rnd(I, J, k + 3) * 6.28, pay: Math.round((6000 + Math.max(0, deep - 3) * 900 + rnd(I, J, k + 4) * 6000) / 500) * 500 }; }
	function shell(I, J, day = D().d) { const k = day * 7 + 500; if (rnd(I, J, k) > .3) return null; const x = (I + rnd(I, J, k + 1)) * SHELL, z = (J + rnd(I, J, k + 2)) * SHELL; if (!wet(x, z, 10)) return null; return { kind: 'shell', id: `s${I},${J}`, x, y: bed(x, z), z, a: rnd(I, J, k + 3) * 6.28, black: rnd(I, J, k + 4) < .08 }; }
	const wet = (x, z, o) => offshore(x, z, TOP) > o && WATER_Y - bed(x, z) > 2.2;
	const _f = new V3();
	function findAt([id, name, ic, x, z]) { if (typeof x === 'object') { fromWreck(x.u, x.h, x.v, _f); return { kind: 'find', id, name, ic, x: _f.x, y: _f.y, z: _f.z, a: 1, ship: true }; } if (RIVER[id]) [x, z] = RIVER[id]; if (!x && !z) return null; return { kind: 'find', id, name, ic, x, y: bed(x, z), z, a: 2 }; }
	// everything within reach of the eye, twice a second
	function look4(p) {
		if (!WRECK.y) WRECK.y = bed(WRECK.x, WRECK.z) - .3;
		const L = [], d = D(), add4 = (q, r) => { if (q && !d.o[q.id] && Math.hypot(q.x - p.x, q.z - p.z) < r) L.push(q); }, I = Math.floor(p.x / CHEST), J = Math.floor(p.z / CHEST);
		for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add4(spot(I + i, J + j), 90);
		for (const q of FINDS) if (!d.rel[q[0]]) { const f = findAt(q); if (f) add4(f, 90); }
		{ fromWreck(1.15, .32, -9.2, _f); add4({ kind: 'chest', id: 'wreck', x: _f.x, y: _f.y, z: _f.z, a: WRECK.a - .4, pay: HOLD, ship: true, roll: WRECK.roll }, 90); }
		const A = Math.floor(p.x / SHELL), B = Math.floor(p.z / SHELL); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) add4(shell(A + i, B + j), 30);
		for (const q of things) if (q.open && q.open < 9) { const o = L.find(o => o.id === q.id); if (!o) L.push(q); } // still being looked at
		things = L.map(q => things.find(o => o.id === q.id) || q);
	}
	function show(dt) {
		let a = 0, b = 0; const gl = []; for (const k in pool.find) pool.find[k].visible = false;
		for (const q of things) {
			let m; if (q.kind === 'chest') { m = chestM(a++); const w = q.open ? Math.min(1, (q.open += dt) / .8) : 0, e = 1 - Math.pow(1 - w, 3); m.userData.lid.rotation.x = -e * 1.9; m.userData.coins.visible = !!q.open; if (q.open > 2.2) m.userData.coins.visible = false; if (q.open && q.open < 2.2 && Math.random() < dt * 26) sea.bubble(q.x + (Math.random() - .5) * .6, q.y + .5, q.z + (Math.random() - .5) * .4, .012 + Math.random() * .03); }
			else if (q.kind === 'shell') { m = shellM(b++); const n = Math.hypot(q.x - mid.x, q.y - mid.y, q.z - mid.z) < 3.4 || q.open; q.gap = lerp(q.gap ?? .06, n ? .95 : .06 + .05 * Math.max(0, Math.sin(sea.U.uT.value * .8 + q.x)), 1 - Math.exp(-4 * dt)); m.userData.up.rotation.x = -q.gap; m.userData.w.visible = !q.open && !q.black; m.userData.k.visible = !q.open && q.black; if (q.open) q.open += dt; }
			else { if (q.open) { q.open = 99; continue; } m = findM(q.id); m.scale.setScalar(1.5); }
			m.visible = true; m.position.set(q.x, q.y + (q.kind === 'shell' ? .07 : q.ship ? 0 : -.03), q.z); m.rotation.set(0, q.a, q.roll || 0, 'YXZ'); if (q.kind === 'find' && !q.ship) m.rotation.z = .12;
			if (!q.open && (q.kind !== 'shell' || q.gap > .5)) { gl.push({ x: q.x, y: q.y + (q.kind === 'chest' ? .75 : .35), z: q.z, s: q.kind === 'shell' ? .35 : 1.1, c: q.kind === 'find' ? '#8fe8ff' : '#ffd873' }); if (q.kind !== 'shell' && Math.random() < dt * 5) sea.bubble(q.x + (Math.random() - .5) * .3, q.y + .4, q.z, .01 + Math.random() * .025); }
		}
		for (; a < pool.chest.length; a++) pool.chest[a].visible = false; for (; b < pool.shell.length; b++) pool.shell[b].visible = false;
		sea.glint(gl);
	}
	function take(q) {
		const d = D(); let sum = 0;
		if (q.kind === 'chest') { q.open = .001; d.o[q.id] = 1; d.n++; sum = q.pay; toast(q.id === 'wreck' ? `🏴‍☠️ 응애호의 보물 상자! +${fmt(sum)}` : `💰 보물 상자 +${fmt(sum)}`); [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => c.tone(f, .22, 'sine', .08), i * 90)); }
		else if (q.kind === 'shell') { q.open = .001; d.o[q.id] = 1; sum = q.black ? BLACK : PEARL; toast(q.black ? `🖤 흑진주를 찾았어요! +${fmt(sum)}` : `🐚 진주 +${fmt(sum)}`); c.tone(988, .12, 'sine', .08); setTimeout(() => c.tone(1319, .2, 'sine', .08), 90); }
		else { q.open = .001; d.rel[q.id] = 1; sum = FIND; const n = Object.keys(d.rel).length; toast(`${q.ic} 바다 유물 「${q.name}」 · +${fmt(sum)} · ${n}/${FINDS.length}`); [659, 784, 988, 1319, 1568].forEach((f, i) => setTimeout(() => c.tone(f, .3, 'sine', .08), i * 110)); }
		S.cash += sum; c.save(); listT = 0;
	}

	// ---------------------------------------------------------------- going down and coming up
	function begin(p) {
		on = true; air = Math.min(air, lung()); vel.set(p.vel.x, -1.7, p.vel.z); pitch = -.5; p.onGround = true; p.reload = 0; c.fx.splash(p.pos.x, p.pos.z, .25); c.splash(.3); listT = 0; things = [];
		const d = D(); if (!d.hint) { d.hint = 1; toast(c.touch() ? '보는 쪽으로 헤엄쳐요 · 오른쪽 버튼으로 오르내리기 · 숨이 다 떨어지기 전에 올라오세요' : '보는 쪽으로 헤엄쳐요 · SPACE 위로 · C 아래로 · 숨이 다 떨어지기 전에 올라오세요'); }
	}
	function end(p, rise = true) {
		if (!on) return; on = false; pitch = 0; tip(p.model, 0); near = null; p.pos.y = Math.max(p.pos.y, Math.min(TOP, p.pos.y + .4)); if (rise && !p.dead) { p.pos.y = TOP; p.vel.set(vel.x, 0, vel.z); p.onGround = true; if (inWater(p.pos.x, p.pos.z, TOP)) { c.fx.splash(p.pos.x, p.pos.z, .15); c.splash(.12, true); if (air < lung() * .3) c.noise(.5, 'bandpass', 900, .9, .12); } } c.snap();
	}
	const down = () => keys.has('c') || keys.has('x') || mouse.left, UP = new V3(0, 1, 0);
	// on the surface: F, C or 하강 takes him down
	function prompt(p) { if (on || !canDive(p)) return ''; if (pressed.has('f') || pressed.has('c') || mouse.clicked && (c.touch() || mouse.pad)) { pressed.delete('f'); pressed.delete('c'); begin(p); return ''; } return '<kbd>F</kbd> 잠수하기'; }
	// one step of a diver. i: { fwd, side, run }; true: he was moved here and nothing else may move him
	function step(p, dt, i) {
		if (!on) return false;
		if (p.dead || c.suited() || !inWater(p.pos.x, p.pos.z, TOP)) { end(p); return false; }
		const d = D(), cp = p.camPitch, tilt = Math.sign(cp) * Math.max(0, Math.abs(cp) - .1) * 1.12, up = (keys.has(' ') ? 1 : 0) - (down() ? 1 : 0), fast = (d.gear ? 1.45 : 1) * c.fast();
		look.set(Math.sin(p.camYaw) * Math.cos(tilt), Math.sin(tilt), Math.cos(p.camYaw) * Math.cos(tilt)); dir.copy(look).multiplyScalar(i.fwd).add(_f.set(-Math.cos(p.camYaw), 0, Math.sin(p.camYaw)).multiplyScalar(i.side)); if (dir.lengthSq() > 1) dir.normalize(); dir.y += up * 1.15; if (dir.lengthSq() > 1) dir.normalize();
		const top = (i.run ? 3.3 : 2) * (1 + (c.skill('stamina') || 0) * .2) * fast; dir.multiplyScalar(top); swayT.t += dt; if (!i.fwd && !i.side && !up) dir.y = Math.sin(swayT.t * 1.1) * .08;
		vel.lerp(dir, 1 - Math.exp(-2.4 * dt)); old.copy(p.pos).y += MID; p.pos.addScaledVector(vel, dt); mid.copy(p.pos).y += MID;
		// the bottom, the ship, the banks
		wreckPush(mid, old); p.pos.set(mid.x, mid.y - MID, mid.z); const low = bed(p.pos.x, p.pos.z) + .42 - MID; if (p.pos.y < low) { p.pos.y = low; if (vel.y < 0) vel.y *= .2; if (Math.hypot(vel.x, vel.z) > 1.6 && Math.random() < dt * 5) sea.bubble(p.pos.x, low + MID - .3, p.pos.z, .008); }
		if (!inWater(p.pos.x, p.pos.z, TOP)) { p.pos.x = old.x; p.pos.z = old.z; vel.x = vel.z = 0; } p.collide(.4);
		if (depthAt(p.pos) < 1.75) { end(p); return true; } // came up on a beach
		if (p.pos.y > TOP - .03) { if (vel.y > .25 || up > 0) { p.pos.y = TOP; end(p); return true; } p.pos.y = TOP - .03; vel.y = Math.min(0, vel.y); }
		p.vel.set(vel.x, 0, vel.z); p.onGround = true; p.swim = true; p.top = p.pos.y;
		// the body turns where it goes
		const h = Math.hypot(vel.x, vel.z), v = vel.length(); if (v > .5) { const want = Math.atan2(vel.x, vel.z); if (h > .35) p.yaw += Math.atan2(Math.sin(want - p.yaw), Math.cos(want - p.yaw)) * Math.min(1, dt * 5); } if (S.view === 'first') p.yaw = p.camYaw;
		pitch += (clamp(Math.atan2(vel.y, Math.max(h, .5)) * Math.min(1, v / 1.2), -1.25, 1.25) - pitch) * Math.min(1, dt * 4.5); p.k += (Math.min(1, v / 1.9) - p.k) * (1 - Math.exp(-6 * dt)); p.run += ((v > 2.6 ? 1 : 0) - p.run) * (1 - Math.exp(-4 * dt)); p.aim = p.raise = p.punch = 0;
		d.deep = Math.max(d.deep, Math.round((WATER_Y - mid.y) * 10) / 10);
		// breath: running costs more
		if (!c.god()) air -= dt * (i.run && v > 2 ? 1.35 : 1); if ((bubT -= dt) < 0) { bubT = d.gear ? 2.6 : 3.4; const n = 5 + Math.random() * 5; for (let k = 0; k < n; k++) sea.bubble(mid.x + Math.sin(p.yaw) * .75 + (Math.random() - .5) * .2, mid.y + .1 + Math.sin(pitch) * .7 + Math.random() * .25, mid.z + Math.cos(p.yaw) * .75 + (Math.random() - .5) * .2, .012 + Math.random() * .035); c.noise(.35, 'bandpass', 380 + Math.random() * 160, 3, .05); }
		if (v > 1.4 && (swayT.s = (swayT.s || 0) - dt * v) < 0) { swayT.s = 3.4; c.splash(.02, true); }
		if (air < lung() * .25 && (warnT -= dt) < 0) { warnT = air < 5 ? .5 : 1.3; c.tone(air < 5 ? 330 : 440, .1, 'triangle', .07); if (!swayT.w) { swayT.w = true; toast('숨이 모자라요 · 얼른 위로 올라가세요'); } } if (air > lung() * .5) swayT.w = false;
		if (air <= 0) { air = 0; c.hurt(16 * dt, '물속에서 숨이 막혔습니다'); if (p.dead) return true; }
		return true;
	}
	// what can be done here, below
	function prompt2(p) {
		near = null; let b = 2.1; for (const q of things) if (!q.open) { const d = Math.hypot(q.x - mid.x, q.y + .3 - mid.y, q.z - mid.z); if (d < b) { b = d; near = q; } }
		if (!near) return ''; if (pressed.has('f')) { pressed.delete('f'); take(near); return ''; } return `<kbd>F</kbd> ${near.kind === 'chest' ? '보물 상자 열기' : near.kind === 'shell' ? near.black ? '흑진주 꺼내기' : '진주 꺼내기' : `${near.name} 줍기`}`;
	}
	// ---------------------------------------------------------------- the strip at the top: breath, depth, the way to the nearest treasure
	const ARROW = ['↑', '↗', '→', '↘', '↓', '↙', '←', '↖'];
	function drawHud(p) {
		const want = !!p && !p.dead && (on || p.swim && air < lung() - .5) && !c.busy(); if (!want) { if (hud && !hud.hidden) hud.hidden = true; return; }
		if (!hud) { hud = document.createElement('div'); hud.id = 'diveHud'; hud.className = 'glass'; hud.innerHTML = '<div class="dvT"><b></b><span></span></div><div class="fBar"><i></i></div>'; document.body.append(hud); }
		hud.hidden = false; const k = clamp(air / lung(), 0, 1), bar = hud.querySelector('i'), w = (k * 100).toFixed(0) + '%', col = k < .25 ? '#ff5a4a' : '#5ad0ff'; if (bar.w !== w + col) { bar.w = w + col; bar.style.width = w; bar.style.background = col; }
		let t = null, m = 1e9; if (on) for (const q of things) if (!q.open && q.kind !== 'shell') { const d = Math.hypot(q.x - mid.x, q.y - mid.y, q.z - mid.z); if (d < m) { m = d; t = q; } } let s = ''; if (t) { const a = Math.atan2(t.x - mid.x, t.z - mid.z) - p.camYaw, n = Math.round(-a / (Math.PI / 4)); s = `${t.kind === 'find' ? '유물' : '보물'} ${ARROW[(n % 8 + 8) % 8]} ${Math.round(m)}m`; }
		const L = `${Math.max(0, WATER_Y - mid.y).toFixed(0)}m 아래`, txt = (on ? L : '숨 고르는 중') + '|' + s; if (hud.txt !== txt) { hud.txt = txt; hud.querySelector('b').textContent = on ? L : '숨 고르는 중'; hud.querySelector('span').textContent = s; }
	}
	// sounds from above are dull down here
	function hush(v) { const A = c.audio, x = A.ctx; if (!x || !A.master) return; if (!muffle) { if (!v) return; muffle = x.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000; A.master.disconnect(); A.master.connect(muffle); muffle.connect(x.destination); } muffle.frequency.setTargetAtTime(v ? 620 : 20000, x.currentTime, .08); }
	// ---- the gear on his back: two bottles, straps, a hose and the little gauge
	let kit = null; function wear(p, want) {
		if (!want) { if (kit?.parent) { kit.removeFromParent(); kit.userData.on = null; } return; }
		if (!kit) { const M = (k, r, m = 0) => new THREE.MeshStandardMaterial({ color: k, roughness: r, metalness: m }), Y = M(0xe8a92a, .35, .3), K = M(0x1b1d20, .7), R1 = M(0xb9c0c6, .25, .9), q = (g, m, x, y, z, a = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.z = a; o.castShadow = true; kit.add(o); }; kit = new THREE.Group(); kit.userData.skip = true; for (const s of [-1, 1]) { q(new THREE.CapsuleGeometry(.062, .36, 6, 14), Y, s * .068, -.06, -.085); q(new THREE.CylinderGeometry(.018, .018, .05, 8), R1, s * .068, .2, -.085); q(new THREE.CylinderGeometry(.064, .064, .035, 14), K, s * .068, .03, -.085); q(new THREE.CylinderGeometry(.064, .064, .035, 14), K, s * .068, -.16, -.085); } q(new THREE.CylinderGeometry(.012, .012, .15, 8), R1, 0, .215, -.085, Math.PI / 2); q(new THREE.BoxGeometry(.2, .4, .03), K, 0, -.06, -.022); q(new THREE.TorusGeometry(.13, .011, 6, 18, 2.6), K, .1, .2, -.02, .3); q(new THREE.CylinderGeometry(.026, .026, .015, 12), R1, 0, .2, -.115); }
		wearOnBack(p.model, kit);
	}
	return {
		get on() { return on; }, get under() { return sea.under; }, get air() { return air; }, get tilt() { return on ? pitch : 0; }, get mid() { return mid; }, get things() { return things; }, sea, step, prompt: p => on ? prompt2(p) : prompt(p), end: (p = c.player()) => end(p), begin: () => begin(c.player()), spot, shell, take, findAt, RIVER,
		can: p => on || canDive(p), data: D,
		// bullets lose their force a metre below, and nobody above sees a diver
		get hidden() { return on && WATER_Y - mid.y > 1.6; },
		light(st) { last = st; sea.light(st); if (sea.under) c.hideAir(); },
		// after the camera has its place: it stays on the diver's side of the surface and above the sand
		frame(dt) {
			const p = c.player(); if (!p) return; if (on && (p.dead || p.car || game.ride || game.inside || game.seat)) end(p, false); if (game.inside) p.swim = false; if (!on) mid.copy(p.pos).y += MID;
			const q = camera.position; let below = false;
			if (on || sea.under && p.dead && !game.inside) {
				if (S.view === 'first') { q.copy(mid); q.x += Math.sin(p.yaw) * Math.cos(pitch) * .62; q.z += Math.cos(p.yaw) * Math.cos(pitch) * .62; q.y += Math.sin(pitch) * .62 + .16; }
				if (inWater(q.x, q.z, TOP)) { q.y = Math.min(q.y, WATER_Y - .28); q.y = Math.max(q.y, Math.min(WATER_Y - .28, bed(q.x, q.z) + .38)); below = true; } else { q.x = mid.x; q.z = mid.z; q.y = Math.min(mid.y + .4, WATER_Y - .28); below = true; } if (S.view !== 'first' && inShip(mid)) q.lerp(mid, .5); camera.updateMatrixWorld(); // inside the wreck there is no room behind him
			} else if (p.swim && !p.car && !game.ride && q.y < WATER_Y + .22 && offshore(q.x, q.z, TOP) > 2) { q.y = WATER_Y + .22; camera.updateMatrixWorld(); }
			const was = sea.under; sea.update(dt, below, mid); if (below !== was) { hush(below); if (below && last) sea.light(last); }
			if ((listT -= dt) < 0) { listT = .5; if (offshore(p.pos.x, p.pos.z, TOP) > -60 && !game.inside) look4(p.pos); else things = []; }
			if (below) show(dt); else if (things.length && (ringT -= dt) < 0) { ringT = .45; for (const t of things) if (t.kind !== 'shell' && !t.open && Math.random() < .7 && Math.hypot(t.x - q.x, t.z - q.z) < 80) c.fx.stroke(t.x + (Math.random() - .5) * .8, t.z + (Math.random() - .5) * .8, .05); } // bubbles come up where something lies
			if (!on && air < lung()) air = Math.min(lung(), air + dt * lung() / 4);
			wear(p, !!D().gear && p.swim && !c.suited()); drawHud(p); if (shown !== on) { shown = on; document.body.classList.toggle('diving', on); }
		},
		// the counter of the tackle shop
		shop(list, item, head, reopen) {
			const d = D(); head(list, `잠수 · 바다 유물 ${Object.keys(d.rel).length}/${FINDS.length}`);
			item(list, '#e8a92a', '잠수 장비' + (d.gear ? ' · 사용 중' : ''), '산소통과 오리발 · 숨이 7분으로 늘고 훨씬 빨리 헤엄쳐요', d.gear ? null : GEAR, !d.gear, () => { d.gear = 1; air = lung(); toast('🤿 잠수 장비 구매! 물에 들어가면 저절로 메요'); reopen(); });
			for (const [id, name, ic] of FINDS) item(list, d.rel[id] ? '#5ad0ff' : '#222', d.rel[id] ? `${ic} ${name}` : '???', d.rel[id] ? '찾았어요' : HINT[id], null, false, () => { }, '');
		},
	};
}
