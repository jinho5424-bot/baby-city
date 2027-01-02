// The boat trailer: bought on the phone, hitched to a truck or a big SUV, loaded with the speedboat, backed into the water.
//   motion    the coupler is on the car's ball and the axle follows it (the way every trailer runs); backing up, the wheel says where the
//             trailer should go and the car steers so that it does, or nobody could do it with two thumbs
//   launching the trailer is backed down the shore until the hull floats; then R lets the boat glide off. Loading is the same the other way round
//   S.trailer = { x, z, a, b }: where it stands and if the boat is on it. R.on is the car it hangs on (not saved)
// Other players' trailers come as r.s.tr = [boat, hitched, x, z, a] and are drawn here too.
import * as THREE from 'three';
import * as HB from './hitbox.js';
import * as HS from './shapes.js';
import { VEHICLES, mats, shapes } from './models.js';
import { WATER_Y, offshore, bedY } from './swim.js';
import { groundY, solidsNear } from './world.js';
import { makeRunabout } from './runabout.js';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), V3 = THREE.Vector3;
export const PRICE = 4500;
const D = 5.05, HIGH = .46, FOLD = 1.2, REACH = 2.4; // axle to coupler, height of the coupler, sharpest angle to the car, how near the ball has to be
const DECK = .93, AHEAD = .42, WHEEL = .29;            // the boat on its bunks: height, and how far in front of the axles its middle is
const HALF = 1.13, FRONT = 3.72, BACK = [-2.45, -3.3]; // outline without and with the boat
const PULLS = new Set(['pickup', 'offroad', 'bigSuv', 'gwagon', 'hyeonmu', 'bulgasari']);
export const canPull = V => !!V && PULLS.has(Object.keys(VEHICLES).find(k => VEHICLES[k] === V));

const { Parts, cyl } = shapes, rbox = (w, h, d, r = .02, s = r < .05 ? 1 : 2) => shapes.rbox(w, h, d, r, s); // small edges need few faces
let made = null;
function build() {
	const P = new Parts(), W = new Parts(), tube = (r, a, b, key = 'zinc') => { const A = new V3(...a), d = new V3(...b).sub(A), g = cyl(r, r, d.length(), 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.clone().normalize())); P.add(key, g, A.addScaledVector(d, .5).toArray()); };
	const bar = (w, h, a, b) => { const A = new V3(...a), d = new V3(...b).sub(A), g = rbox(w, h, d.length() + w * .5, .012).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 0, 1), d.clone().normalize())); P.add('zinc', g, A.addScaledVector(d, .5).toArray()); };
	for (const s of [-1, 1]) {
		bar(.07, .11, [s * .7, .4, -2.35], [s * .7, .4, 1.9]); bar(.07, .11, [s * .7, .4, 1.9], [s * .05, .42, 3.9]); // rails running together at the front
		P.add('pad', rbox(.13, .05, 3.5, .02), [s * .52, .625, -.55], [0, 0, s * .28]); for (const z of [-2, -.6, .9]) { P.add('zinc', rbox(.05, .2, .06, .008), [s * .52, .5, z]); P.add('zinc', rbox(.12, .012, .14, .004), [s * .52, .598, z], [0, 0, s * .28]); } // the boat lies on these
		P.add('zinc', rbox(.3, .02, 1.42, .008), [s * .98, .655, 0]); P.add('zinc', rbox(.02, .07, 1.42, .008), [s * 1.125, .625, 0]); for (const [z, a] of [[.8, .75], [-.8, -.75]]) P.add('zinc', rbox(.3, .02, .32, .008), [s * .98, .56, z], [a, 0, 0]); // mudguards
		for (const z of [-.42, .42]) { for (let i = 0; i < 3; i++) P.add('black', rbox(.05, .009, .62 - i * .15, .002), [s * .7, .325 - i * .011, z]); P.add('black', rbox(.075, .05, .07, .01), [s * .7, .3, z]); for (const e of [-.3, .3]) P.add('black', rbox(.03, .07, .04, .006), [s * .7, .345, z + e]); } // leaf springs
		P.add('zinc', rbox(.06, .22, .03, .006), [s * .98, .5, -2.42]); P.add('black', rbox(.34, .13, .06, .015), [s * .9, .47, -2.47]); P.add('amber' + (s > 0 ? 'L' : 'R'), rbox(.09, .095, .03, .012), [s * 1.01, .47, -2.5]); P.add('tail', rbox(.18, .095, .03, .012), [s * .865, .47, -2.5]); // +x is the left
		P.add('zinc', cyl(.012, .012, .5, 8), [s * .86, .9, -2.1]); P.add('pad', cyl(.03, .03, .44, 10), [s * .86, 1.0, -2.1]); bar(.04, .04, [s * .7, .44, -2.1], [s * .86, .68, -2.1]); // guides
		tube(.006, [s * .05, .38, 4.3], [s * .09, .24, 4.65], 'black'); tube(.006, [s * .09, .24, 4.65], [s * .06, .36, 5], 'black'); // safety chains
	}
	for (const [z, w] of [[-2.35, 1.96], [-1.2, 1.4], [.1, 1.4], [1.3, 1.4], [1.9, 1.38]]) P.add('zinc', rbox(w, .07, .07, .012), [0, .36, z]); for (const z of [-.42, .42]) P.add('zinc', cyl(.028, .028, 1.86, 10), [0, WHEEL, z], [0, 0, Math.PI / 2]);
	bar(.09, .11, [0, .42, 3], [0, .44, 4.75]); P.add('black', rbox(.12, .1, .34, .03), [0, .47, 4.92]); P.add('zinc', new THREE.SphereGeometry(.055, 12, 8), [0, .46, 5.05]); P.add('red', rbox(.03, .03, .2, .01), [0, .54, 4.87], [.25, 0, 0]); // coupler
	bar(.07, .07, [0, .46, 4], [0, 1.16, 3.86]); bar(.05, .05, [0, .5, 3.4], [0, .98, 3.84]); P.add('black', cyl(.07, .07, .16, 16), [0, 1.12, 3.95], [0, 0, Math.PI / 2]); P.add('zinc', cyl(.095, .095, .012, 18), [.085, 1.12, 3.95], [0, 0, Math.PI / 2]); P.add('zinc', cyl(.095, .095, .012, 18), [-.085, 1.12, 3.95], [0, 0, Math.PI / 2]); P.add('zinc', rbox(.012, .24, .025, .004), [.13, 1.2, 3.98], [.5, 0, 0]); P.add('black', cyl(.018, .018, .1, 10), [.18, 1.3, 4.03], [0, 0, Math.PI / 2]); P.add('pad', rbox(.2, .09, .1, .03), [0, 1.0, 3.8]); // winch and bow stop
	tube(.026, [.16, .3, 4.25], [.16, .78, 4.25]); P.add('black', cyl(.075, .075, .05, 14), [.16, .24, 4.25], [0, 0, Math.PI / 2]); P.add('black', rbox(.14, .018, .018, .006), [.1, .79, 4.25]); P.add('zinc', rbox(.18, .05, .05, .01), [.08, .5, 4.25]); // jockey wheel
	P.add('black', rbox(.56, .15, .02, .008), [0, .46, -2.47]); P.add('plate', rbox(.5, .11, .012, .004), [0, .46, -2.483]);
	for (const s of [-1, 1]) for (const z of [-.42, .42]) { const x = s * .98; W.add('rubber', new THREE.TorusGeometry(WHEEL - .075, .075, 12, 28), [x, WHEEL, z], [0, Math.PI / 2, 0]); W.add('rubber', cyl(WHEEL - .035, WHEEL - .035, .12, 28, true), [x, WHEEL, z], [0, 0, Math.PI / 2]); W.add('zinc', cyl(.145, .145, .1, 20), [x, WHEEL, z], [0, 0, Math.PI / 2]); W.add('zinc', cyl(.05, .05, .14, 12), [x, WHEEL, z], [0, 0, Math.PI / 2]); for (let i = 0; i < 5; i++) { const a = i * 1.2566; W.add('black', cyl(.014, .014, .125, 6), [x, WHEEL + Math.cos(a) * .095, z + Math.sin(a) * .095], [0, 0, Math.PI / 2]); } }
	const B = new Parts(); B.add('black', rbox(.06, .05, .62, .01), [0, HIGH - .13, .28]); B.add('black', rbox(.07, .02, .12, .006), [0, HIGH - .1, 0]); B.add('black', rbox(.07, .07, .05, .01), [0, HIGH - .15, .05]); B.add('black', cyl(.022, .025, .1, 10), [0, HIGH - .05, 0]); // the bar and the ball on the car
	const st = (color, roughness, metalness) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), m = mats();
	return { body: P.build(), M: { zinc: st(0xa7adb1, .42, .8), black: st(0x17181a, .6, .2), pad: st(0x2b2d31, .95, 0), red: st(0xb3241c, .4, .1), plate: st(0xe9ebe6, .5, 0), rubber: m.rubber }, lamp: { tail: m.tail, amberL: m.amber, amberR: m.amber }, rim: W.build(), bar: B.build().black };
}
// one trailer; each axle is a group that turns
function makeTrailer() {
	made ||= build(); const g = new THREE.Group(), lamps = {}, K = made, put = (geo, mat, to) => { const q = new THREE.Mesh(geo, mat); q.castShadow = q.receiveShadow = true; to.add(q); return q; };
	for (const k in K.body) put(K.body[k], K.M[k] || (lamps[k] = K.lamp[k].clone()), g);
	K.axle ||= split(K.rim); const axles = [-.42, .42].map(z => { const h = new THREE.Group(); h.position.set(0, WHEEL, z); g.add(h); for (const k in K.axle) put(K.axle[k], K.M[k], h); return h; });
	return { g, lamps, axles, bar: new THREE.Mesh(K.bar, K.M.black) };
}
// the front axle's half of the wheels, moved to its own middle
function split(rim) {
	const out = {}; for (const k in rim) { const g = rim[k].index ? rim[k].toNonIndexed() : rim[k], P = g.attributes.position, keep = []; for (let i = 0; i < P.count; i += 3) if (P.getZ(i) > 0) keep.push(i, i + 1, i + 2); const q = new THREE.BufferGeometry(); for (const n in g.attributes) { const A = g.attributes[n], a = new Float32Array(keep.length * A.itemSize); keep.forEach((i, j) => { for (let c = 0; c < A.itemSize; c++) a[j * A.itemSize + c] = A.array[i * A.itemSize + c]; }); q.setAttribute(n, new THREE.BufferAttribute(a, A.itemSize)); } q.translate(0, -WHEEL, -.42); out[k] = q; rim[k].dispose(); } return out;
}

export function createTow(ctx) {
	const { S, scene, cars, pressed, toast, level } = ctx;
	const R = { on: null, m: null, pos: new V3(), a: 0, y: 0, pitch: 0, v: 0, spin: 0, join: 0, jx: 0, jz: 0, glide: null, lastV: 0, still: 0 };
	const theirs = new Map(), me = () => ctx.player(), boat = () => ctx.craft()?.boat(), own = () => !!S.trailer, hasBoat = () => !!S.crafts?.speedboat;
	const rear = c => (c.obj.userData.fit ? Math.abs(c.obj.userData.fit.z0) : c.V.L / 2) + .14;
	const ball = (c, out) => out.set(c.pos.x - Math.sin(c.a) * rear(c), c.pos.y, c.pos.z - Math.cos(c.a) * rear(c));
	const ballY = c => { const B = c.obj.userData.body || c.obj; B.updateWorldMatrix(true, false); return q2.set(0, HIGH, -rear(c)).applyMatrix4(B.matrixWorld).y - HIGH; }; // the car may stand nose up on the slope
	const H = new V3(), q1 = new V3(), q2 = new V3();
	const floor = (x, z, y) => { const was = level.y; level.y = y + .6; const o = offshore(x, z, y), g = o >= -6 ? bedY(x, z, y) : groundY(x, z); level.y = was; return g; };
	const nose = out => out.set(R.pos.x + Math.sin(R.a) * D, R.pos.y, R.pos.z + Math.cos(R.a) * D);
	const middle = out => out.set(R.pos.x + Math.sin(R.a) * AHEAD, R.pos.y, R.pos.z + Math.cos(R.a) * AHEAD);
	const pulls = c => !!c && !c.wrecked && !c.fly && canPull(c.V), still = c => Math.abs(c.vf) < .8 && !c.aloft;
	const store = () => { const t = S.trailer; if (t) { t.x = +R.pos.x.toFixed(2); t.z = +R.pos.z.toFixed(2); t.a = +R.a.toFixed(3); } };
	const clank = (v = .35) => ctx.metal(v, R.pos);

	function place(x, z, a) { R.pos.set(x, me().pos.y, z); R.a = a; R.pos.y = R.y = floor(x, z, me().pos.y); R.v = 0; R.glide = null; store(); pose(0, true); }
	function hitch(c, soft = true) {
		ball(c, H); nose(q1); const d = Math.hypot(q1.x - H.x, q1.z - H.z); R.on = c; c.tows = true; if (soft && d < REACH + 1) { R.jx = q1.x - H.x; R.jz = q1.z - H.z; R.join = 1; } else { R.join = 0; R.a = c.a; R.pos.set(H.x - Math.sin(R.a) * D, c.pos.y, H.z - Math.cos(R.a) * D); R.pos.y = R.y = floor(R.pos.x, R.pos.z, c.pos.y); }
		clank(.4); setTimeout(() => clank(.22), 160); R.lastV = c.vf;
		if (!S.towHint) { S.towHint = 1; toast(S.trailer.b ? '트레일러를 달았어요 · 후진할 때는 트레일러가 갈 쪽으로 핸들을 돌리세요 · 물가로 후진하면 보트를 띄워요' : '트레일러를 달았어요 · 후진할 때는 트레일러가 갈 쪽으로 핸들을 돌리세요'); } else toast('트레일러를 달았어요');
	}
	function unhitch(say = true) { const c = R.on; if (!c) return; c.tows = false; R.on = null; R.v = 0; R.join = 0; store(); if (say) { clank(.3); toast('트레일러를 뗐어요'); } }

	// ---- water. sunk: how much deeper the bunks are than the floating hull (positive: the boat swims)
	const sunk = () => { middle(q1); return WATER_Y - (floor(q1.x, q1.z, R.pos.y) + DECK); };
	const wet = () => offshore(R.pos.x, R.pos.z, R.pos.y) > 1;
	const ready = () => wet() && sunk() > -.12;
	function launch() {
		const u = boat(); if (!u) return; S.trailer.b = 0; u.tow = false; u.v = 0; u.a = R.a; middle(q1); u.pos.set(q1.x, WATER_Y, q1.z); u.pitch = u.roll = 0; R.glide = { u, t: 0, out: true };
		clank(.2); ctx.noise(.12, 'bandpass', 900, 3, .5); ctx.splash(q1.x - Math.sin(R.a) * 3, q1.z - Math.cos(R.a) * 3, .8); ctx.save();
		toast(me().car ? `보트를 띄웠어요 · ${ctx.key('f')} 내려서 보트에 타세요` : '보트를 띄웠어요');
	}
	const inReach = () => { const u = boat(); if (!u || u.tow || R.glide || !hasBoat()) return false; middle(q1); return Math.hypot(u.pos.x - q1.x, u.pos.z - q1.z) < 9; };
	function load() {
		const u = boat(), g = ctx.game; if (g.ride === u) ctx.craft().leave(); u.v = 0; R.glide = { u, t: 0, x: u.pos.x, z: u.pos.z, a: u.a, d: wrapA(R.a - u.a) }; u.v = 0; ctx.noise(.1, 'bandpass', 1500, 4, 1.6);
	}
	function settle() { const u = boat(); R.glide = null; if (!u) return; u.tow = true; S.trailer.b = 1; u.obj.visible = true; clank(.35); store(); ctx.save(); toast('보트를 실었어요'); }
	function glide(dt) {
		const G = R.glide, u = G.u; G.t += dt; if (ctx.game.ride === u && G.out) { R.glide = null; return; }
		if (G.out) { const k = clamp(G.t / 2.4, 0, 1), v = 4 * (1 - k); u.pos.x -= Math.sin(u.a) * v * dt; u.pos.z -= Math.cos(u.a) * v * dt; u.pitch = Math.sin(k * 9) * .03 * (1 - k); if (k >= 1) { u.pitch = 0; R.glide = null; } return; }
		const k = clamp(G.t / 2.6, 0, 1), e = k * k * (3 - 2 * k); middle(q1); const back = 4.2 * (1 - clamp((k - .55) / .45, 0, 1)), tx = q1.x - Math.sin(R.a) * back, tz = q1.z - Math.cos(R.a) * back, w = clamp(k / .55, 0, 1); u.pos.x = lerp(G.x, tx, w * w * (3 - 2 * w)); u.pos.z = lerp(G.z, tz, w * w * (3 - 2 * w)); u.a = G.a + G.d * e; if (k >= 1) settle();
	}

	// ---- where it is drawn
	const Q = new THREE.Quaternion(), EU = new THREE.Euler(0, 0, 0, 'YXZ');
	function show(m, x, y, z, a, pitch, spin, c, obj, swim) {
		if (c?.obj) { const k = D * (1 - Math.cos(pitch)) + HIGH * Math.sin(pitch); x += Math.sin(a) * k; z += Math.cos(a) * k; } // leaning, it is a little shorter on the map: the coupler stays on the ball
		m.g.position.set(x, y, z); m.g.rotation.set(-pitch, a, 0, 'YXZ'); for (const h of m.axles) h.rotation.x = spin;
		const dark = ctx.night() > .4, L = m.lamps, tl = c?.obj.userData.tail; L.tail.emissiveIntensity = tl ? Math.max(.3, tl.emissiveIntensity) : .3; const on = ctx.beat(); for (const [k, s] of [['amberL', -1], ['amberR', 1]]) L[k].emissiveIntensity = c && on && (c.sig === s || c.sig === 2) ? 7 : dark && c ? .25 : .08;
		if (c?.obj) { const B = c.obj.userData.body || c.obj; if (m.bar.parent !== B) { B.add(m.bar); m.bar.position.z = -rear(c); } } else m.bar.removeFromParent();
		if (!obj) return; q2.set(0, DECK, AHEAD).applyEuler(EU.set(-pitch, a, 0, 'YXZ')); obj.position.set(x + q2.x, y + q2.y, z + q2.z); let p = pitch; if (swim && obj.position.y < WATER_Y) { p *= Math.exp((obj.position.y - WATER_Y) * 6); obj.position.y = WATER_Y; }
		obj.rotation.set(-p, a, 0, 'YXZ'); const M = obj.userData.motor; if (M) { M.rotation.x = .95; M.rotation.y = 0; }
	}
	function pose(dt, snap) {
		if (!R.m) { if (me().pos.distanceTo(R.pos) > 320) return; R.m = makeTrailer(); scene.add(R.m.g); }
		const d = R.pos.distanceTo(ctx.camera.position); R.m.g.visible = d < 240; const c = R.on, front = c ? ballY(c) : floor(R.pos.x + Math.sin(R.a) * D, R.pos.z + Math.cos(R.a) * D, R.pos.y), y = floor(R.pos.x, R.pos.z, c ? c.pos.y : R.pos.y), k = snap ? 1 : 1 - Math.exp(-14 * dt);
		R.y = lerp(R.y, y, k); R.pos.y = R.y; R.pitch = lerp(R.pitch, clamp(Math.atan2(front - R.y, D), -.5, .5), k); R.spin = (R.spin + R.v * dt / WHEEL) % 6.2832; const u = S.trailer.b ? boat() : null; if (u) { u.tow = true; u.a = R.a; u.v = 0; }
		if (!R.m.g.visible && d > 430) { if (u) u.obj.visible = false; return; }
		const sh = R.v && dt ? Math.min(.012, Math.abs(R.v) * .0008) * Math.sin(ctx.game.time * 31) : 0; show(R.m, R.pos.x, R.y + sh, R.pos.z, R.a, R.pitch, R.spin, c, u?.obj, true); if (u) { u.pos.copy(u.obj.position); u.obj.visible = true; }
	}

	// ---- its outline, as a solid for people and the cars that are not pulling it
	const poly = []; let solid = null;
	function outline() { const s = Math.sin(R.a), k = Math.cos(R.a), b = BACK[S.trailer.b ? 1 : 0]; [[-HALF, b], [HALF, b], [HALF, 2.1], [.45, FRONT], [-.45, FRONT], [-HALF, 2.1]].forEach(([x, z], i) => { poly[i * 2] = R.pos.x + x * k + z * s; poly[i * 2 + 1] = R.pos.z - x * s + z * k; }); return poly; }
	const none = [], list = [null]; function parts() {
		if (!own() || R.pos.x > 5000 || me().pos.distanceTo(R.pos) > 30 || me().car && me().car === R.on) return none; const key = `${R.pos.x},${R.pos.z},${R.a},${R.y},${S.trailer.b}`;
		if (solid?.key !== key) { const p = [...outline()], X = p.filter((_, i) => !(i & 1)), Z = p.filter((_, i) => i & 1), h = R.y + (S.trailer.b ? 1.9 : .7); solid = { key, parts: [HB.prism(p, R.y, h)], kind: 'soft', big: true, h: h, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; } list[0] = solid; return list;
	}
	(ctx.world.movable ||= []).push(parts);
	// what it runs into: walls push it back (and the car that pulls it), other cars are pushed aside
	function collide(c) {
		const sn = Math.sin(R.a), cs = Math.cos(R.a), rad = 4.3, low = R.y + .3, high = R.y + 1.8; let hit = 0;
		const solve = (nx, nz, d) => { // the part along the trailer goes to the car, the part across turns it round the ball
			const along = nx * sn + nz * cs; R.pos.x += nx * d; R.pos.z += nz * d; const mx = sn * along * d, mz = cs * along * d; c.pos.x += mx; c.pos.z += mz; const v = -(c.vel.x * nx + c.vel.y * nz) * Math.abs(along); if (v > 0) { c.vel.x += nx * v; c.vel.y += nz * v; hit = Math.max(hit, v); } ball(c, H); R.a = Math.atan2(H.x - R.pos.x, H.z - R.pos.z); R.pos.x = H.x - Math.sin(R.a) * D; R.pos.z = H.z - Math.cos(R.a) * D;
		};
		for (const s of solidsNear(R.pos.x, R.pos.z, rad)) {
			if (s.h < .5 && s.kind !== 'prop' && s.kind !== 'soft') continue; const P = HS.partsOf(s, true), B = P ? P.filter(k => k.y1 > low && k.y0 < high).map(k => k.p) : s.h + .15 > low ? [HB.boxPoly(s.x0, s.z0, s.x1, s.z1)] : [];
			for (const b of B) { const o = HB.overlap(outline(), b, c.vel.x, c.vel.y); if (o) solve(o.nx, o.nz, Math.min(o.d, .6)); }
		}
		for (const o of cars) {
			if (o === c || o.fly || Math.abs(o.pos.x - R.pos.x) > 8 || Math.abs(o.pos.z - R.pos.z) > 8 || Math.abs(o.pos.y - R.y) > 2) continue; const k = HB.overlap(HS.carPoly(o), outline(), o.vel.x - c.vel.x, o.vel.y - c.vel.y); if (!k) continue;
			const v = -((o.vel.x - c.vel.x) * k.nx + (o.vel.y - c.vel.y) * k.nz); o.pos.x += k.nx * k.d * .8; o.pos.z += k.nz * k.d * .8; const nx = k.nx, nz = k.nz, d = k.d; if (v > 0) { o.vel.x += nx * v * .9; o.vel.y += nz * v * .9; if (v > 4 && !o.V.light) o.crash(v * .6, { x: o.pos.x - nx * o.V.W / 2, z: o.pos.z - nz * o.V.W / 2 }, { x: nx, z: nz }); hit = Math.max(hit, v * .5); } solve(-nx, -nz, d * .2);
		}
		if (hit > 2 && ctx.game.time - (R.hitT || -9) > .4) { R.hitT = ctx.game.time; clank(Math.min(.7, .15 + hit / 20)); if (c === me().car && hit > 4) { ctx.shake(Math.min(.6, hit / 22)); c.health -= hit * .8; c.damage = 100 - c.health; } }
	}
	// the wheel while backing up: c.steer so that the trailer comes to the angle the driver asks for
	function steer(c, st) {
		if (R.on !== c || c.ap) return; if (c.vf > .5) { const f = wrapA(R.a - c.a), over = Math.abs(f) - .7; if (over > 0 && st * f > 0) c.steer = clamp(c.steer, -1, 1) * Math.max(.3, 1 - over * 3); return; } // a tight circle would fold it up
		if (c.vf > -.05 && !(c.gear === 'R' && Math.abs(c.vf) < .3)) return;
		const f = wrapA(R.a - c.a), h = Math.max(.6, rear(c) - c.V.wb / 2), want = clamp(st, -1, 1) * .72, t = c.V.wb * (Math.sin(f) / D + .8 * (f - want)) / (1 + h / D * Math.cos(f)); c.steer = clamp(Math.atan(t) / .58, -1, 1);
	}
	function follow(c, dt) {
		ball(c, H); if (R.join > 0) { R.join = Math.max(0, R.join - dt / .45); const k = R.join * R.join; H.x += R.jx * k; H.z += R.jz * k; }
		const far = Math.hypot(H.x - R.pos.x, H.z - R.pos.z); if (Math.abs(far - D) > 8) { R.a = c.a; R.join = 0; } else R.a = Math.atan2(H.x - R.pos.x, H.z - R.pos.z); // called by phone or brought back: straight behind it
		const f = wrapA(R.a - c.a); if (Math.abs(f) > FOLD) { R.a = c.a + Math.sign(f) * FOLD; if (c.vf < 0) c.vel.multiplyScalar(Math.exp(-9 * dt)); } // folded up as far as it goes
		const x = H.x - Math.sin(R.a) * D, z = H.z - Math.cos(R.a) * D; R.v = dt ? clamp(((x - R.pos.x) * Math.sin(R.a) + (z - R.pos.z) * Math.cos(R.a)) / dt, -60, 60) : 0; R.pos.x = x; R.pos.z = z;
		if (c === me().car && !ctx.ghost()) collide(c);
		// the weight behind: slower to get going, longer to stop, and backing up at a walk
		const v = Math.abs(c.vf), dv = v - R.lastV, k = S.trailer.b ? .42 : .2; if (c === me().car && v > .5 && !c.aloft) { if (dv > 0 && dv < 3 && c.throttle > 0) c.vel.multiplyScalar(1 - dv / v * k); else if (dv < 0 && dv > -3 && c.brakeIn > 0 && v > 3) c.vel.multiplyScalar(1 - dv / v * k * .4); if (c.vf < -4.5) c.vel.multiplyScalar(Math.exp(-3 * dt)); } R.lastV = c.vel.length() < .01 ? 0 : Math.min(v, c.vel.length());
		if (v > 3 && (R.still -= dt * v) < 0) { R.still = 30 + Math.random() * 50; ctx.noise(.018 + Math.min(.03, v * .001), 'bandpass', 1500 + Math.random() * 1500, 6, .06); }
		const o = offshore(R.pos.x, R.pos.z, R.pos.y); if (o > 1 && Math.abs(R.v) > 1 && Math.random() < dt * 9) ctx.splash(R.pos.x - Math.sin(R.a) * 1.5, R.pos.z - Math.cos(R.a) * 1.5, Math.min(.6, Math.abs(R.v) / 8));
	}

	// ---- what one can do from here: at the wheel (true: this line is shown), on foot, in the boat
	const take = k => { if (!pressed.has(k)) return false; pressed.delete(k); return true; };
	function seat() {
		const c = me().car; if (!own() || !c || R.pos.x > 5000) return '';
		if (R.on === c) { if (!still(c) || !wet()) return ''; if (S.trailer.b) { if (ready()) { if (take('r')) launch(); return '<kbd>R</kbd> 보트 띄우기'; } return '보트가 뜰 때까지 조금 더 후진하세요'; } if (inReach()) { if (!ready()) return '보트를 실으려면 조금 더 후진하세요'; if (take('r')) load(); return '<kbd>R</kbd> 보트 싣기'; } return ''; }
		if (R.on || !pulls(c) || !still(c)) return ''; ball(c, H); nose(q1); if (Math.hypot(H.x - q1.x, H.z - q1.z) > REACH || Math.abs(wrapA(R.a - c.a)) > FOLD) return ''; if (take('r')) hitch(c); return '<kbd>R</kbd> 트레일러 달기';
	}
	function foot() {
		if (!own() || R.pos.x > 5000) return ''; const p = me().pos; if (Math.abs(p.x - R.pos.x) > 9 || Math.abs(p.z - R.pos.z) > 9 || Math.abs(p.y - R.y) > 2.5) return ''; nose(q1);
		const d = Math.hypot(p.x - q1.x + Math.sin(R.a) * .4, p.z - q1.z + Math.cos(R.a) * .4);
		if (d < 1.9) {
			if (R.on) { if (take('f')) unhitch(); return '<kbd>F</kbd> 트레일러 떼기'; } let best = null, bd = REACH; for (const c of cars) if (pulls(c) && !c.ai && c.driver !== 'npc') { ball(c, H); const e = Math.hypot(H.x - q1.x, H.z - q1.z); if (e < bd && Math.abs(wrapA(R.a - c.a)) < FOLD) { bd = e; best = c; } }
			if (best) { if (take('f')) hitch(best); return '<kbd>F</kbd> 트레일러 달기'; } return '보트 트레일러 · 트럭이나 큰 SUV를 여기로 후진하세요';
		}
		if (wet() && ready()) { if (S.trailer.b) { if (take('r')) launch(); return '<kbd>R</kbd> 보트 띄우기'; } if (inReach()) { const u = boat(), close = Math.hypot(p.x - u.pos.x, p.z - u.pos.z) < 6; if (take('r')) load(); else if (close && take('f')) ctx.craft().board(u); return `${close ? '<kbd>F</kbd> 스피드보트 타기 · ' : ''}<kbd>R</kbd> 보트 싣기`; } } return '';
	}
	function afloat() { const u = ctx.game.ride; if (!own() || S.trailer.b || !u || u !== boat() || Math.abs(u.v) > 4 || !inReach() || !ready()) return ''; if (take('r')) load(); return '<kbd>R</kbd> 트레일러에 보트 싣기'; }

	// ---- phone
	// the nearest shore one can back down to: open water without a bridge over it, a gentle slope, dry ground and a street not far behind it
	function slip(x, z, X, Z) { // from the water towards the land
		let w = 0, dry = 0; for (let d = 2; d < 60; d += 2) { const o = offshore(x + X * d, z + Z * d); if (o > 9) w = d; if (o < 0) { dry = d; break; } } if (!dry || dry - w < 5 || dry - w > 16) return null;
		const ex = x + X * (dry + 10), ez = z + Z * (dry + 10), g = groundY(ex, ez); if (offshore(ex, ez) > -3 || g > 2.2) return null; let last = g;
		for (let d = dry + 8; d > dry - 26; d -= 2) { const px = x + X * d, pz = z + Z * d, y = groundY(px, pz); if (Math.abs(y - last) > .75) return null; last = y; for (const s of [-9, 9]) if (Math.abs(groundY(px - Z * s, pz + X * s) - y) > 1.6) return null; if (solidsNear(px, pz, 2.6).some(s => s.h > .3 && px > s.x0 - 2.6 && px < s.x1 + 2.6 && pz > s.z0 - 2.6 && pz < s.z1 + 2.6)) return null; }
		const n = ctx.street(ex, ez), far = n ? Math.hypot(n.x - ex, n.z - ez) : 1e9; return far < 160 ? { x: ex, z: ez, far, a: Math.atan2(X, Z) } : null;
	}
	function shore(p = me().pos) { const was = level.y; level.y = 60; try { return search(p); } finally { level.y = was; } } // seen from above: a bridge shows
	function search(p) {
		for (let r = 40; r < 5200; r += r < 600 ? 40 : 110) {
			const n = Math.max(8, Math.round(r * 6.283 / (r < 600 ? 50 : 130))); let best = null;
			for (let i = 0; i < n; i++) { const a = i / n * 6.283, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, o = x > 4900 ? 0 : offshore(x, z); if (o < 14 || o > 90) continue; for (let j = 0; j < 8; j++) { const q = slip(x, z, Math.cos(j * .7854), Math.sin(j * .7854)); if (q && (!best || q.far < best.far)) best = q; } }
			if (best) return best;
		} return null;
	}
	function app() {
		const sc = ctx.page('보트 트레일러', own() ? `${R.on ? `${R.on.V.name}에 달려 있어요` : '세워 뒀어요'} · ${S.trailer.b ? '보트가 실려 있어요' : '비어 있어요'}` : '트럭이나 큰 SUV에 달고 보트를 물가까지 끌고 가요'), B = (l, n, price, ok, fn) => ctx.btn(sc, l, n, price, ok, fn), c = me().car, again = () => { store(); ctx.save(); app(); };
		if (!own()) B('트레일러 사기', '아연 도금 2축 · 스피드보트 한 대', PRICE, true, () => { const [x, z, a] = ctx.spot(); S.trailer = { x, z, a, b: 0 }; place(x, z, a); if (pulls(c) && still(c)) hitch(c, false); again(); });
		else {
			if (!R.on || R.on !== c) { const fits = pulls(c) && still(c); B(fits ? '내 차 뒤에 달기' : '내 옆으로 부르기', fits ? c.V.name : c ? (pulls(c) ? '차를 세우면 바로 달 수 있어요' : '이 차로는 못 끌어요 · 트럭이나 큰 SUV가 있어야 해요') : '트럭이나 큰 SUV로 끌어요', null, !c || fits, () => { if (R.on) unhitch(false); if (fits) hitch(c, false); else { const [x, z, a] = ctx.spot(); place(x, z, a); } ctx.close(); store(); }); }
			if (R.on) B('트레일러 떼기', '여기에 세워 둬요', null, still(R.on), () => { unhitch(); ctx.close(); });
			if (!S.trailer.b && hasBoat()) B('스피드보트 실어 오기', '마리나나 물에 있는 보트를 트레일러에 실어 줘요', null, ctx.game.ride !== boat() && !wet(), () => { const u = boat(); if (!u) return; u.tow = true; u.ghost = 0; R.glide = null; S.trailer.b = 1; pose(0, true); again(); });
		}
		if (!hasBoat()) B('스피드보트 사기', '마리나에서 파는 그 보트예요', ctx.boatPrice, true, () => { (S.crafts ||= {}).speedboat = 1; if (own() && !wet()) { const u = boat(); u.tow = true; S.trailer.b = 1; pose(0, true); } toast('🎉 스피드보트 구매 완료!'); again(); });
		if (own()) B('가까운 물가로 길 안내', '완만하게 들어갈 수 있는 곳', null, true, () => { const q = shore(); if (!q) { toast('가까운 곳에 내려갈 물가가 없어요'); return; } ctx.goTo(q.x, q.z); ctx.close(); toast('물가로 길을 안내할게요 · 뒤로 천천히 들어가세요'); });
		const tip = (t, n) => { const b = B(t, n, null, true, () => { }); b.querySelector('em').textContent = ''; b.style.pointerEvents = 'none'; }; tip('끌 수 있는 차', [...PULLS].filter(t => VEHICLES[t] && (!VEHICLES[t].retired || S.cars?.includes(t))).map(t => VEHICLES[t].name).join(', '));
	}

	// ---- every frame
	function update(dt) {
		others(dt); const t = S.trailer; if (!t) return; if (!R.set) { R.set = true; if (![t.x, t.z, t.a].every(Number.isFinite)) Object.assign(t, { x: me().pos.x + 4, z: me().pos.z, a: 0 }); R.pos.set(t.x, 0, t.z); R.a = t.a; R.pos.y = R.y = floor(t.x, t.z, 0); if (t.b && !hasBoat()) t.b = 0; }
		if (t.b && boat() && !boat().tow && R.m && !R.glide && R.seen) { t.b = 0; } R.seen = !!t.b && !!boat()?.tow; // the boat was blown up or called home
		const c = R.on; if (c && (!cars.includes(c) || !pulls(c) || c.pos.x > 5000 || c.sky && c.sky !== 'road' && c.air)) unhitch(false);
		if (R.glide) glide(dt); if (R.on) { follow(R.on, dt); if ((R.saveT = (R.saveT || 0) - dt) < 0) { R.saveT = 3; store(); } } else { R.v = 0; if (me().pos.distanceTo(R.pos) > 440) { if (R.m) R.m.g.visible = false; const u = t.b && boat(); if (u) { u.tow = true; u.obj.visible = false; u.pos.copy(R.pos); } return; } }
		pose(dt);
	}
	// other players' trailers
	const fine = q => Array.isArray(q) && q.length === 5 && q.every(Number.isFinite);
	function others(dt) {
		const L = ctx.remotes(); if (!L.length && !theirs.size) return; for (const r of L) {
			const q = r.s?.tr; let T = theirs.get(r.id); if (!fine(q) || r.hid || ctx.camera.position.distanceTo(q1.set(q[2], r.pos.y, q[3])) > 260) { if (T) T.m.g.visible = false, T.b && (T.b.visible = false); continue; }
			if (!T) { theirs.set(r.id, T = { m: makeTrailer(), b: null, x: q[2], z: q[3], a: q[4], y: null, p: 0, spin: 0 }); scene.add(T.m.g); } const c = q[1] && r.car?.obj ? r.car : null, X = T.x, Z = T.z; T.car = c;
			if (c?.obj) { const a = c.obj.rotation.y, f = rear(c), hx = c.obj.position.x - Math.sin(a) * f, hz = c.obj.position.z - Math.cos(a) * f; if (Math.abs(Math.hypot(hx - T.x, hz - T.z) - D) > 6) T.a = a; else T.a = Math.atan2(hx - T.x, hz - T.z); T.a += clamp(wrapA(q[4] - T.a), -.5, .5) * (1 - Math.exp(-2 * dt)); T.x = hx - Math.sin(T.a) * D; T.z = hz - Math.cos(T.a) * D; }
			else { const k = Math.hypot(q[2] - T.x, q[3] - T.z) > 12 ? 1 : 1 - Math.exp(-5 * dt); T.x = lerp(T.x, q[2], k); T.z = lerp(T.z, q[3], k); T.a += wrapA(q[4] - T.a) * k; }
			const y0 = c?.obj ? c.obj.position.y : T.y ?? r.pos.y, y = floor(T.x, T.z, y0), fy = c?.obj ? ballY(c) : floor(T.x + Math.sin(T.a) * D, T.z + Math.cos(T.a) * D, y0), k = T.y === null ? 1 : 1 - Math.exp(-14 * dt); T.y = lerp(T.y ?? y, y, k); T.p = lerp(T.p, clamp(Math.atan2(fy - T.y, D), -.5, .5), k); T.spin += ((T.x - X) * Math.sin(T.a) + (T.z - Z) * Math.cos(T.a)) / WHEEL;
			if (q[0] && !T.b) { T.b = makeRunabout(); scene.add(T.b); } if (T.b) T.b.visible = !!q[0]; T.m.g.visible = true; show(T.m, T.x, T.y, T.z, T.a, T.p, T.spin, c, q[0] ? T.b : null, true);
		}
		for (const [id, T] of theirs) if (!L.some(r => r.id === id)) { scene.remove(T.m.g); T.m.bar.removeFromParent(); for (const k in T.m.lamps) T.m.lamps[k].dispose(); if (T.b) scene.remove(T.b); theirs.delete(id); } // the shapes are shared
	}
	const net = () => { if (!own() || !R.set || R.pos.x > 5000 || !R.on && me().pos.distanceTo(R.pos) > 250) return undefined; const r = v => Math.round(v * 100) / 100; return [S.trailer.b ? 1 : 0, R.on && R.on === me().car ? 1 : 0, r(R.pos.x), r(R.pos.z), r(R.a)]; };
	// what the traffic sees of it
	const seen = [], veil = { pos: R.pos, vel: new THREE.Vector2(), V: { W: HALF * 2, L: 6.6 }, a: 0, vf: 0 }; function obstacles() { seen.length = 0; if (own() && R.set && R.pos.x < 5000) { veil.a = R.a; veil.vf = R.v; veil.vel.set(Math.sin(R.a) * R.v, Math.cos(R.a) * R.v); seen.push(veil); } return seen; }
	return { R, app, seat, foot, afloat, steer, update, net, obstacles, hitch, unhitch, launch, load, place, shore, sunk, ready, back: c => R.on !== c || !c ? 0 : c.vf < -1 ? 2.4 : S.trailer.b ? 7.4 : 5.2, // how much further away the camera stands
		 get on() { return R.on; }, theirs, makeTrailer };
}
