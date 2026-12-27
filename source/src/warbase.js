// The great extension of the army base, east of the training hills: a runway with parked jets, an armour yard, barracks, a missile
// field, a helicopter field and the space command with the aiming tower of the orbital cannon. Everything stands still and is
// built with the tools of districts.js (t). No insignia anywhere: the base belongs to the game's own little army.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeMilitary } from './military.js';
import { want, inColour } from './realair.js';
import { CURB, WARBASE } from './land.js';

const H = Math.PI / 2;
export const TOWER_AT = { x: 3070, z: 330, r: 72, top: 78 }; // the aiming tower in the middle of the space command
export const CONSOLE = { x: 3070, z: 291 };                  // where one stands to fire the cannon

// a parked aircraft as one geometry with colours per vertex, so that a whole row is one draw
function parked(type, color, glass = 0x27323a) {
	const g = makeMilitary(type, color, false, true), P = g.userData.parts, list = [], c = new THREE.Color(); g.updateMatrixWorld(true);
	g.traverse(o => {
		if (!o.isMesh || o === P.flame) return;
		let q = o.geometry.clone().applyMatrix4(o.matrixWorld); if (q.index) q = q.toNonIndexed(); const n = q.attributes.position.count;
		if (!q.attributes.color) { c.set(o.material.transparent ? glass : o.material === g.userData.glow ? 0x1a1512 : 0x1c1e20); const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
		for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'color'].includes(k)) q.deleteAttribute(k);
		q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2)); list.push(q);
	});
	const out = mergeGeometries(list, false); late.push([type, color, out]); return out;
}
// the detailed ones take the place of the simple ones inside the very same geometry, the first time somebody comes near the base
const late = []; let asked = false;
export function dressBase(p) {
	if (asked || p.x < WARBASE[0] - 700 || p.x > WARBASE[2] + 700 || p.z < WARBASE[1] - 700 || p.z > WARBASE[3] + 700) return; asked = true;
	for (const [type, color, g] of late) want(type, () => { const q = inColour(type, 'park', color); g.dispose(); for (const k of Object.keys(g.attributes)) g.deleteAttribute(k); for (const k of ['position', 'normal', 'color']) g.setAttribute(k, q.attributes[k]); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2)); g.setIndex(q.index); g.boundingBox = g.boundingSphere = null; g.computeBoundingSphere(); });
}

export function buildWarbase(t) {
	const { B, world, night, rnd, addInst, solid, building, sign, tree, crate, box, kinds, hide, kind, put, pave, line, fence, at, disc, ring, clut, stop, BX, CY, SP, wheels } = t;
	const [x0, z0, x1, z1] = WARBASE, gz = 226, X1 = x1 - 6, GRN = 0x4f5d3a, DGR = 0x39442b, WALL = '#8c9478', STEEL = 0x9aa2a8, DARK = 0x26292b, YEL = 0xe8b923, WHT = 0xf4f4f0;
	const cream = '#f2e8b0', dark = '#2e3a22', solidAt = (x, z, a, b, h, k = 'prop') => solid(x - a, z - b, x + a, z + b, h, k);
	const long = (x0, z0, x1, z1, c, k, h) => { for (let x = x0; x < x1; x += 116) pave(x, z0, Math.min(x1, x + 116), z1, c, k, h); }; // in pieces that fall into the blocks they belong to
	const name = (n, o) => { const b = building({ mat: 'plaster', color: WALL, front: 0, lit: .35, fh: 3.2, type: 'lobby', ...o, name: n }), w = Math.min(8, (o.x1 - o.x0) * .4), y = (o.fh || 3.2) * Math.min(o.floors, 3) - .9; if (o.front) sign(n, (o.x0 + o.x1) / 2, y, o.z0 - .2, Math.PI, w, dark, cream); else sign(n, (o.x0 + o.x1) / 2, y, o.z1 + .2, 0, w, dark, cream); return b; };

	// ---------------------------------------------------------------- things that repeat only here
	kinds.p_fa50 = { vc: parked('fa50', '#6b757a') }; kinds.p_jet = { vc: parked('jet', '#59626b') }; kinds.p_ah64 = { vc: parked('ah64', '#4b5339') }; for (const k of ['p_fa50', 'p_jet', 'p_ah64']) hide[k] = 520;
	kind('ifv', [[BX(5.9, .95, 2.5), GRN, [0, 1.25, 0]], [BX(1.4, .62, 2.5), GRN, [3.1, 1.15, 0], [0, 0, -.62]], ...[-1.28, 1.28].map(z => [BX(6, .7, .5), DGR, [0, .62, z]]), ...wheels(5, .36, .56, .42, 4.8).map(w => { w[2][2] *= .9; return w; }), [BX(1.9, .62, 1.7), GRN, [-.2, 2.05, 0]], [BX(.7, .44, 1.3), GRN, [.95, 2, 0], [0, 0, -.35]], [CY(.055, .07, 2.7, 8), DARK, [2.1, 2.1, 0], [0, 0, H]], [BX(.6, .3, .3), DGR, [-.1, 2.5, -.75]], [CY(.26, .26, .12, 12), DGR, [-.6, 2.42, .4]], [BX(.06, .5, 1.6), DARK, [-2.98, 1.3, 0]], [CY(.014, .014, 1.9, 4), DARK, [-1.1, 3.2, -.7]]], 420);
	kind('missilecart', [[BX(4.4, .22, 1.5), DGR, [0, .62, 0]], ...[-.36, .36].flatMap(z => [[CY(.24, .24, 3.9, 12), 0xdfe2dc, [0, .98, z], [0, 0, H]], [new THREE.ConeGeometry(.24, .7, 12), 0xb8322a, [2.3, .98, z], [0, 0, -H]], [BX(.5, .05, .8), 0x8a9094, [-1.7, .98, z]]]), ...[-1.5, 1.5].flatMap(x => [-.75, .75].map(z => [CY(.3, .3, .2, 12), DARK, [x, .3, z], [H, 0, 0]])), [BX(1, .07, .07), DARK, [2.6, .5, 0]]], 260);
	kind('floodlight', [[CY(.12, .18, 13, 8), 0x7a8278, [0, 6.5, 0]], [BX(3, .14, .14), 0x7a8278, [0, 12.9, 0]], ...[-1.1, 0, 1.1].map(x => [BX(.8, .56, .3), 0xf6f2dc, [x, 13.1, .16], [.45, 0, 0]])], 520);

	// ---------------------------------------------------------------- fences, second gate, roads
	fence(x0 - 6, z0 + 3, X1, z0 + 3, 'milfence', [], 3.2); fence(x0 - 6, z1 - 3, X1, z1 - 3, 'milfence', [], 3.2); fence(X1, z0 + 3, X1, z1 - 3, 'milfence', [], 3.2);
	for (const s of [-1, 1]) { box('concrete', x0 - 8, 0, gz + s * 8.4 - 1.2, x0 - 4, 7.2, gz + s * 8.4 + 1.2, 0x6d775c, 3); solid(x0 - 8, gz + s * 8.4 - 1.2, x0 - 4, gz + s * 8.4 + 1.2, 7, 'wall'); put('sandbags', x0 - 11, gz + s * 7.6, H); }
	box('concrete', x0 - 7.6, 6, gz - 9.6, x0 - 4.4, 7.6, gz + 9.6, 0x6d775c, 3); sign('응애 우주사령부', x0 - 8.1, 6.8, gz, -H, 12, dark, cream); sign('안녕히 가십시오', x0 - 3.9, 6.8, gz, H, 12, dark, cream);
	long(2280, gz - 5, X1 - 6, gz + 5, 0xb8b8b4, 'track', .02); for (let x = 2290; x < X1 - 12; x += 9) line(x, gz - .1, x + 4, gz + .1, YEL, .05);
	const CROSS = [2811, 3061]; for (const x of CROSS) for (const [a, b] of x === 3061 ? [[46, gz - 5]] : [[46, gz - 5], [gz + 5, z1 - 14]]) pave(x - 4, a, x + 4, b, 0xb8b8b4, 'track', .02); pave(x0 + 10, 66, X1 - 6, 74, 0xb8b8b4, 'track', .021);
	for (let x = 2300; x < X1 - 10; x += 36) for (const s of [-1, 1]) { const lx = x + (s > 0 ? 18 : 0); if ([...CROSS, x0 - 6].some(c => Math.abs(c - lx) < 9)) continue; addInst('lamp', lx, CURB, gz + s * 6.6, s > 0 ? Math.PI : 0); world.lamps.push(new THREE.Vector3(lx, 6, gz + s * 5.2)); solidAt(lx, gz + s * 6.6, .15, .15, 6, 'pole'); }

	// ---------------------------------------------------------------- the runway, the apron and the hangars
	const ra = x0 + 18, rb = X1 - 12, rz = -46; long(ra, rz - 16, rb, rz + 16, 0xd0d2d6, 'track', .03);
	for (let x = ra + 70; x < rb - 70; x += 44) line(x, rz - .4, x + 24, rz + .4, WHT); for (const s of [-1, 1]) for (let x = ra + 2; x < rb - 2; x += 100) line(x, rz + s * 14.6 - .3, Math.min(x + 100, rb - 2), rz + s * 14.6 + .3, WHT);
	for (const e of [ra + 8, rb - 38]) for (let k = -4; k <= 4; k++) if (k) line(e, rz + k * 3 - .9, e + 30, rz + k * 3 + .9, WHT); for (let x = ra; x <= rb; x += 30) for (const s of [-1, 1]) put('rlight', x, rz + s * 17, 0);
	long(ra, -20, rb, 40, 0xb4b6b6, 'slab', .028); for (const x of [ra + 14, 2990, rb - 14]) pave(x - 9, rz + 15, x + 9, -18, 0xffffff, 'track', .032); for (let x = ra + 6; x < rb - 6; x += 80) line(x, -12.15, Math.min(x + 80, rb - 6), -11.85, YEL);
	const row = (k, n, x, z, step, w, l, h) => { for (let i = 0; i < n; i++) { const a = x + i * step; put(k, a, z, Math.PI); solidAt(a, z, w, l, h); line(a - .1, -12, a + .1, z - l, YEL); } };
	row('p_fa50', 10, 2648, 8, 17, 1.2, 6, 3); row('p_jet', 9, 2836, 9, 21, 1.8, 8.6, 3.4); row('p_fa50', 6, 3062, 8, 17, 1.2, 6, 3); row('p_jet', 9, 3184, 9, 21, 1.8, 8.6, 3.4);
	for (let k = 0; k < 9; k++) put('missilecart', 2656 + k * 78, 24, rnd() * .4 - .2);
	const hangar = (hx, i) => { // an arch, open towards the apron
		const hw = 15.5, rise = 11, a = 38, b = 63, N = 12; for (let k = 0; k < N; k++) { const p = q => [hx - Math.cos(q) * hw, Math.sin(q) * rise], [ax, ay] = p(Math.PI * k / N), [bx, by] = p(Math.PI * (k + 1) / N), g = BX(Math.hypot(bx - ax, by - ay) + .1, .28, b - a); g.rotateZ(Math.atan2(by - ay, bx - ax)); at(g, 'metal', k % 2 ? 0x7f8a72 : 0x88937a, (ax + bx) / 2, (ay + by) / 2, (a + b) / 2); }
		const back = new THREE.CylinderGeometry(1, 1, .3, 24, 1, false, -H, Math.PI); back.rotateX(-H); back.scale(hw - .1, rise - .1, 1); at(back, 'metal', 0x6f7963, hx, 0, b - .3); solid(hx - hw - .2, a, hx - hw + .6, b, 7); solid(hx + hw - .6, a, hx + hw + .2, b, 7); solid(hx - hw, b - .6, hx + hw, b, rise);
		sign(`격납고 ${i + 1}`, hx, 9.1, a - .1, Math.PI, 5, dark, cream); for (let k = 0; k < 3; k++) box('dark', hx - 12.6, 0, 44 + k * 5, hx - 10.6, 1.5, 47 + k * 5, k % 2 ? 0x4d5a38 : 0x5b5f64); if (i % 2) { put('p_jet', hx, 49, Math.PI); solidAt(hx, 49, 1.8, 8.6, 3.4); } else { put('missilecart', hx + 4, 48, .6); put('missilecart', hx - 3, 55, -.3); }
	};
	for (let i = 0; i < 6; i++) hangar(2640 + i * 34, i); for (let i = 0; i < 6; i++) hangar(3096 + i * 34, i + 6);
	{ // the tower that looks after the runway, and the fuel
		const x = 2930, z = 52; at(CY(3.2, 4, 26, 16), 'concrete', 0xd6d4c8, x, 13, z); at(CY(6.4, 5, 4.4, 16), 'glassBlue', 0xffffff, x, 28, z, 0, 8); at(CY(6.8, 6.8, .8, 16), 'concrete', 0x5c664c, x, 30.6, z); at(CY(.1, .14, 9, 6), 'metal', 0xe8e8e8, x, 35, z); solidAt(x, z, 3.6, 3.6, 30, 'wall'); sign('관제탑', x, 6, z - 4.1, Math.PI, 4, dark, cream);
		for (let k = 0; k < 4; k++) { const a = 2966 + k * 20; at(CY(7, 7, 9, 24), 'metal', 0xdfe2de, a, 4.5, 53); at(new THREE.SphereGeometry(7, 24, 6, 0, 7, 0, H).scale(1, .22, 1), 'metal', 0xcfd3cf, a, 9, 53); at(CY(7.06, 7.06, .5, 24, true), 'metal', 0xb8322a, a, 7.4, 53); solidAt(a, 53, 6, 6, 9.4, 'wall'); }
	}

	// ---------------------------------------------------------------- the armour yard
	pave(2606, 82, 2802, 214, 0xb4b2a8, 'slab', .028); for (let r = 0; r < 4; r++) for (let k = 0; k < 9; k++) { const x = 2618 + k * 21, z = 94 + r * 21, k2 = r < 2 ? 'mbt' : 'ifv'; put(k2, x, z, H); solidAt(x, z, r < 2 ? 1.9 : 1.6, r < 2 ? 3.8 : 3.1, 2.4); line(x - 3.6, z - 6, x - 3.4, z + 6); }
	for (let k = 0; k < 9; k++) { const x = 2610 + k * 23.4; box('metal', x, 0, 184, x + .4, 7, 210, STEEL); solid(x, 184, x + .4, 210, 7, 'wall'); if (k < 8) { const v = k % 3 === 2 ? 'mbt' : 'mtruck'; for (const o of v === 'mbt' ? [11.7] : [7, 16]) { put(v, x + o, 197, H); solidAt(x + o, 197, 1.7, 4, 2.8); } } }
	box('metal', 2608, 7, 183, 2799, 7.5, 212, 0x5f6b4a); box('plaster', 2608, 0, 210, 2799, 7, 210.6, 0x8c9478); solid(2608, 210, 2799, 210.6, 7, 'wall'); sign('기갑여단 정비창', 2704, 8.6, 182.8, Math.PI, 11, dark, cream);

	// ---------------------------------------------------------------- barracks
	pave(2826, 82, 3050, 214, 0xc4bfae, 'court', .025); for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) { const x = 2832 + k * 74, z = 86 + r * 44; if (r === 2 && k === 1) name('대식당', { x0: x, z0: z, x1: x + 62, z1: z + 20, floors: 1, fh: 5, type: 'shop', lit: .7 }); else name(`제${5 + r * 3 + k - (r === 2 && k === 2 ? 1 : 0)}생활관`, { x0: x, z0: z, x1: x + 62, z1: z + 14, floors: 4 }); }
	for (let k = 0; k < 24; k++) { const x = 2830 + k * 9.6, z = [108, 152, 212][k % 3]; if (x < 3046) tree(x, z, .75 + rnd() * .35, 'pine'); } for (let k = 0; k < 9; k++) clut('flag', 2914 + k * 5, CURB, 209, 0, 1.3, [0xf2f2ee, 0x2a4a9a, 0xc83a2a][k % 3]);

	// ---------------------------------------------------------------- the missile field and the three radomes
	pave(3076, 82, 3252, 214, 0xb4b2a8, 'slab', .028); for (let r = 0; r < 2; r++) for (let k = 0; k < 7; k++) { const x = 3092 + k * 24, z = 98 + r * 28; put('launcher', x, z, H); solidAt(x, z, 1.4, 4.6, 4); ring(x, z, 7.4, .3, YEL); }
	for (let r = 0; r < 2; r++) for (let k = 0; k < 6; k++) { const x = 3096 + k * 28, z = 164 + r * 32; at(CY(5.4, 6, .9, 24), 'concrete', 0xb4b0a4, x, .45, z); at(CY(4.1, 4.1, .5, 24), 'metal', 0x5f6a55, x, 1.05, z); at(BX(.24, .1, 8), 'dark', 0x26292b, x, 1.34, z); for (const s of [-1, 1]) { at(BX(1.1, .8, 1.8), 'metal', 0x7a8470, x + s * 5.4, .9, z); at(BX(2.2, .04, .5), 'solidPaint', YEL, x + s * 2, 1.32, z); } solidAt(x, z, 4.6, 4.6, 1.1, 'wall'); }
	sign('유도탄 기지', 3164, 5, 214.6, 0, 8, dark, cream); for (const s of [-4, 4]) box('metal', 3164 + s - .1, 0, 214.2, 3164 + s + .1, 5.6, 214.4, STEEL);
	for (const [x, z, r] of [[3292, 108, 12], [3340, 136, 15], [3294, 172, 10]]) { at(CY(r * .8, r * .84, 5, 24), 'concrete', 0xc9c6ba, x, 2.5, z); at(new THREE.IcosahedronGeometry(r, 3), 'plaster', 0xf4f5f3, x, 4 + r * .82, z, 0, 5); solidAt(x, z, r * .74, r * .74, 4 + r * 1.5, 'wall'); }
	name('방공통제소', { x0: 3270, z0: 192, x1: 3330, z1: 212, floors: 3 });
	for (let k = 0; k < 3; k++) { const x = 3352 + k * 17, z = 196; at(CY(6.6, 6.6, 26, 18).rotateX(H).scale(1, .62, 1), 'grass', 0xb8c49a, x, 0, z); box('concrete', x - 5, 0, z + 12.4, x + 5, 4.2, z + 13.6, 0xa8a598, 3); box('dark', x - 2, 0, z + 13.6, x + 2, 3.2, z + 13.75, DGR); solid(x - 6, z - 13, x + 6, z + 13.6, 4); }

	// ---------------------------------------------------------------- the helicopter field
	pave(2606, 238, 2800, 408, 0xa8aaa6, 'slab', .028); for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) { const x = 2632 + k * 47, z = 264 + r * 50; ring(x, z, 14, .5, cream2()); line(x - 4, z - 6, x - 2.9, z + 6, 0xf2f0e8); line(x + 2.9, z - 6, x + 4, z + 6, 0xf2f0e8); line(x - 2.9, z - .6, x + 2.9, z + .6, 0xf2f0e8); if ((r * 4 + k) % 6 === 5) { put('missilecart', x + 9, z + 9, 1); continue; } const a = H + (k % 2 ? 0 : Math.PI); put('p_ah64', x, z, a); solidAt(x, z, 5.4, 1.2, 3.6); }
	function cream2() { return 0xf2e8b0; }

	// ---------------------------------------------------------------- the space command: headquarters, dishes and the aiming tower
	const { x: tx, z: tz, r: tr } = TOWER_AT; pave(2826, 238, 3300, 408, 0x9ab05e, 'field', .02);
	building({ x0: 2838, z0: 262, x1: 2938, z1: 292, floors: 7, fh: 4, skin: 'glassBlue', color: '#ffffff', front: 0, name: '우주사령부', type: 'shop', hut: false }); box('concrete', 2834, 28.2, 258, 2942, 29.4, 296, 0x5c664c, 4); sign('우 주 사 령 부', 2888, 26, 292.4, 0, 22, '#10182a', '#cfe4ff'); at(new THREE.TorusGeometry(7, .5, 8, 40).rotateX(1.2), 'metal', 0xd8b24a, 2888, 36, 277); at(SP(4.4, 24, 16), 'metal', 0x2f5a8c, 2888, 36, 277); at(CY(.5, .8, 5, 10), 'metal', 0xd6d8da, 2888, 31, 277);
	name('위성관제센터', { x0: 2838, z0: 352, x1: 2918, z1: 374, floors: 3, fh: 4, lit: .8 }); pave(2838, 298, 2996, 344, 0xd0ccc0, 'court', .03); pave(2990, 326, 3000, 334, 0xd0ccc0, 'court', .03); for (let k = 0; k < 10; k++) { tree(2842 + k * 10.5, 300, .7 + rnd() * .3, 'pine'); if (k < 8) tree(2846 + k * 9.4, 382 + (k % 2) * 8, .8 + rnd() * .3, 'pine'); } parking2();
	function parking2() { for (let k = 0; k < 8; k++) { line(2850 + k * 6, 318, 2850.15 + k * 6, 332); if (k % 2) { put('mtruck', 2853 + k * 6, 326, H); solidAt(2853 + k * 6, 326, 1.3, 4, 3); } } }
	for (const [x, z, ry, r] of [[3176, 270, .5, 12], [3216, 270, .3, 12], [3256, 270, .1, 12], [3176, 382, 2.4, 12], [3216, 382, 2.7, 12], [3256, 382, 3, 12]]) { // dishes that look up at the cannon's orbit
		const y = 13, tilt = .55, face = g => { g.rotateX(H - tilt); g.rotateY(ry); return g; }, bowl = new THREE.SphereGeometry(r * 1.25, 28, 7, 0, Math.PI * 2, 0, .92).scale(1, .62, 1).rotateX(Math.PI).translate(0, r * .78 + .6, 0); const two = mergeGeometries([bowl.toNonIndexed(), flip(bowl.toNonIndexed())]);
		at(face(two), 'metal', 0xe9ece9, x, y, z); at(face(CY(.14, .14, r * .95, 6).translate(0, r * .5, 0)), 'metal', 0x9aa2a8, x, y, z); at(face(CY(.9, .5, 1.3, 12).translate(0, r, 0)), 'metal', 0xc8443a, x, y, z); at(CY(1.2, 2.2, y, 14), 'concrete', 0xd2cfc4, x, y / 2, z); at(BX(5, 3, 5), 'concrete', 0xb8b4a8, x, 1.5, z); solidAt(x, z, 2.5, 2.5, 3, 'wall'); disc('court', x, z, 9, CURB + .03, 0xc4bfae, 28);
	}
	disc('court', tx, tz, tr, CURB + .035, 0xc9cbd0, 72); for (const r of [tr - 1, 46, 27]) ring(tx, tz, r, r > 60 ? 1 : .5, r === 46 ? YEL : 0xf2f0e8); for (let k = 0; k < 24; k++) { const a = k / 24 * Math.PI * 2, g = new THREE.PlaneGeometry(.5, k % 6 ? 4 : 14); g.rotateX(-H); g.rotateY(-a + H); g.translate(tx + Math.cos(a) * (k % 6 ? 66 : 61), CURB + .06, tz + Math.sin(a) * (k % 6 ? 66 : 61)); B.add('line', g.ni(), k % 6 ? 0xf2f0e8 : YEL); }
	at(CY(21, 24, 3, 12), 'concrete', 0xb9bcc0, tx, 1.5, tz, .26); at(CY(18, 19, 1.4, 12), 'metal', 0x4a5058, tx, 3.6, tz, .26); solidAt(tx, tz, 17, 17, 4.2, 'wall');
	for (let k = 0; k < 6; k++) { // six ribs that lean together and carry the ring
		const a = k / 6 * Math.PI * 2 + H / 3, c = Math.cos(a), s = Math.sin(a), P = [[17, 3], [13.4, 24], [8.6, 46], [6.4, 64]]; for (let i = 0; i < 3; i++) { const [ra, ya] = P[i], [rb, yb] = P[i + 1], L = Math.hypot(rb - ra, yb - ya), g = BX(2.6 - i * .55, L + .6, 3.4 - i * .7); g.rotateZ(Math.atan2(ra - rb, yb - ya)); g.translate((ra + rb) / 2, (ya + yb) / 2, 0); at(g.rotateY(-a), i === 1 ? 'metal' : 'concrete', i === 1 ? 0x59616b : 0xe2e4e6, tx, 0, tz); }
		at(BX(3.6, 5, 4.6).translate(18.6, 5, 0).rotateY(-a), 'metal', 0x3a4048, tx, 0, tz); solidAt(tx + c * 19, tz + s * 19, 2.4, 2.4, 7, 'wall'); at(CY(.5, .5, 11, 8).rotateZ(H).translate(25, 1, 0).rotateY(-a), 'metal', 0x8a9298, tx, 0, tz);
	}
	at(CY(3.2, 4.6, 60, 20), 'metal', 0x2c3138, tx, 33, tz); for (let k = 0; k < 9; k++) at(CY(5.2 - k * .18, 5.2 - k * .18, .9, 20), 'metal', k % 3 ? 0x8a9298 : 0xd8b24a, tx, 9 + k * 6.4, tz); for (const [y, r] of [[24, 14.4], [46, 9.6], [64, 7.6]]) at(new THREE.TorusGeometry(r, .8, 8, 36).rotateX(H), 'metal', 0xd6d9dc, tx, y, tz); at(new THREE.ConeGeometry(3, 12, 20), 'metal', 0xe6e8ea, tx, 70, tz);
	{ // the desk from which the cannon is fired: a bank of screens under a small roof
		const { x, z } = CONSOLE, d = z + 3; box('metal', x - 3.4, 0, d - .5, x + 3.4, 1, d + .5, 0x343b44); box('solidPaint', x - 3.5, 1, d - .7, x + 3.5, 1.08, d + .6, YEL); box('metal', x - 3.2, 1.08, d + .3, x + 3.2, 2.3, d + .5, 0x20252c); sign('낙 성  발 사 대', x, 1.7, d + .28, Math.PI, 5.6, '#081426', '#8fd8ff'); solid(x - 3.5, d - .7, x + 3.5, d + .6, 1.6, 'wall');
		for (const s of [-1, 1]) { box('metal', x + s * 4 - .14, 0, d - .1, x + s * 4 + .14, 3.6, d + .18, 0x59616b); solidAt(x + s * 4, d, .2, .2, 3.4, 'pole'); at(CY(.16, .2, .9, 10), 'solidPaint', 0xc8302a, x + s * 2.6, 1.4, d - .2); } box('metal', x - 4.6, 3.6, d - 2.6, x + 4.6, 3.8, d + .9, 0x4a5058); box('solidPaint', x - 4.6, 3.56, d - 2.62, x + 4.6, 3.84, d - 2.5, YEL); disc('court', x, z, 4, CURB + .05, 0x5a6470, 24);
	}
	sign('우주 캐논 관제탑', tx, 6.6, tz - 24.8, Math.PI, 12, '#10182a', '#ffd98a');

	// ---------------------------------------------------------------- towers, lights, a last few trees
	for (const [x, z] of [[2740, z0 + 9], [2900, z0 + 9], [3060, z0 + 9], [3220, z0 + 9], [X1 - 8, z0 + 9], [X1 - 8, 60], [X1 - 8, gz - 20], [X1 - 8, gz + 20], [X1 - 8, z1 - 9], [3240, z1 - 9], [3080, z1 - 9], [2900, z1 - 9], [2740, z1 - 9]]) { put('tower4', x, z); solidAt(x, z, 1.4, 1.4, 6.4); }
	for (const [x, z, a] of [[2700, -18, 0], [2800, -18, 0], [2900, -18, 0], [3000, -18, 0], [3100, -18, 0], [3200, -18, 0], [3300, -18, 0], [2604, 150, H], [2804, 150, -H], [2704, 238, 0], [2704, 408, Math.PI], [3074, 150, H], [tx - 60, tz - 60, .8], [tx + 60, tz - 60, -.8], [tx - 60, tz + 60, 2.3], [tx + 60, tz + 60, -2.3]]) { put('floodlight', x, z, a); solidAt(x, z, .3, .3, 13, 'pole'); world.lamps.push(new THREE.Vector3(x + Math.sin(a) * 3, 9, z + Math.cos(a) * 3)); }
	pave(3308, 240, X1 - 8, 406, 0xb89a6a, 'field', .02); for (let k = 0; k < 6; k++) { const x = 3318 + k * 14; put('sandbags', x, 262, 0); for (const z of [310, 340, 370]) { box('woodProp', x - .08, 0, z, x + .08, 1.1, z + .1, 0x7a5a38); box('solidPaint', x - .45, 1, z - .04, x + .45, 2, z + .04, 0xf0ead8); at(CY(.26, .26, .1, 16).rotateX(H), 'solidPaint', 0xc8302a, x, 1.5, z - .04); } } at(CY(9, 9, 84, 16).rotateZ(H).scale(1, .6, 1), 'grass', 0xb8c49a, 3354, 0, 392); solid(3312, 385, 3396, 400, 5); sign('야외 사격장', 3354, 4.4, 247, Math.PI, 7, dark, cream); for (const s of [-3.4, 3.4]) box('metal', 3354 + s - .1, 0, 247.1, 3354 + s + .1, 5, 247.3, STEEL);
	for (let k = 0; k < 12; k++) crate(2812 + k % 4 * 1.5 + 8, 50 + (k / 4 | 0) * 1.6, rnd());
	stop(2900, gz + 9, '우주사령부'); t.landmark('우주사령부', 2888, 300); t.landmark('우주 캐논', CONSOLE.x, CONSOLE.z);
	world.warbase = { x0, z0, x1, z1, tower: TOWER_AT, console: CONSOLE };
}
function flip(g) { const p = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < p.count; i += 3) for (const [q, w] of [[p, 1], [n, -1]]) { const a = [0, 1, 2].map(k => [q.getX(i + k) * w, q.getY(i + k) * w, q.getZ(i + k) * w]); q.setXYZ(i, ...a[0]); q.setXYZ(i + 1, ...a[2]); q.setXYZ(i + 2, ...a[1]); } return g; }
