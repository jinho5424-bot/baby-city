// Paddling a kayak on the Han: the rental at the water's edge in 뚝섬 and 여의도, the boat itself, the strokes, and a course of buoys
// against the clock. The player sits in it as on any other ride (game.seat, outings.js), only that seat() below moves the boat.
//  - The body and the paddle move together: where the paddle is at a moment of the stroke says MO.paddleAt (motion.js).
//  - Everything that is not in reach is taken away again (look()): one rental, one course.
//  - Others see boat and strokes through the field ky = [moment of the stroke, strokes a second, how hard, heel, colour].
//  - S.kayak = { best: { place: seconds }, m: metres paddled }
import * as THREE from 'three';
import * as MO from './motion.js';
import { WATER_Y, offshore } from './swim.js';
import { inSeoul } from './seoulland.js';
import { solidsNear } from './world.js';
import { join, tint, at, curve } from './xmaskit.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), TAU = Math.PI * 2;
// out: metres the course lies further from the bank, past a house that stands in the water
export const PLACES = [{ id: 'ttuk', name: '뚝섬 카약장', x: -6711, z: -12321 }, { id: 'yeoui', name: '여의도 카약장', x: -17962, z: -11960, out: 45 }];
const PRIZE = [30000, 18000, 10000], DONE = 5000, MEDAL = [116, 142, 180]; // $ and seconds for gold, silver, bronze; anybody who finishes
const COLOURS = ['#e8402a', '#f2a81e', '#1f8fd8', '#22a866', '#d8408a'], CRUISE = 3.3, SPRINT = 5.2;
const LEN = 2.15, rim = t => .11 + .13 * t * t, keel = t => -.12 + .2 * t ** 4, wide = t => .012 + .305 * Math.max(0, 1 - Math.abs(t) ** 2.4) ** .75, crown = t => .1 * (1 - t * t) + (t > .05 ? .035 * Math.sin(Math.min(1, t / .5) * Math.PI) : 0);

// ---------------------------------------------------------------- the boat: three shapes, the deck takes the colour
let SHAPE = null; function shape() {
	if (SHAPE) return SHAPE;
	const skin = (N, M, f, flip) => { // a surface from rows of points across the boat
		const p = [], ix = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= M; i++) p.push(...f(j / N * 2 - 1, i / M * 2 - 1)); for (let j = 0; j < N; j++) for (let i = 0; i < M; i++) { const a = j * (M + 1) + i, b = a + M + 1; ix.push(...(flip ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g; };
	const hull = skin(28, 10, (t, u) => { const a = u * Math.PI / 2; return [wide(t) * Math.sin(a), keel(t) + (rim(t) - keel(t)) * (1 - Math.cos(a)) ** .85, t * LEN]; }, true);
	const deck = skin(28, 8, (t, u) => [wide(t) * u, rim(t) + crown(t) * (1 - u * u), t * LEN], false), top = z => rim(z / LEN) + crown(z / LEN);
	{ const P = deck.attributes.position, c = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), u = Math.abs(x) / wide(z / LEN), s = Math.abs(u - .62) < .13 && Math.abs(z) < 1.9 ? 1.9 : Math.abs(z) > 1.72 ? .16 : 1; c.push(s, s, s); } deck.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); }
	const B = [], black = '#15181b', add = (g, c) => B.push(tint(g, c)), line = (pts, r, c, n = 10) => add(curve(pts, r, n, 4), c);
	B.push(tint(hull, '#eef0ec'));
	for (const s of [-1, 1]) line(Array.from({ length: 21 }, (_, i) => { const t = -1 + i / 10; return [s * (wide(t) + .004), rim(t), t * LEN]; }), .011, '#22272b', 30); // the seam all round
	add(at(new THREE.TorusGeometry(1, .07, 6, 26).rotateX(Math.PI / 2), 0, top(0) + .018, -.06, 0, 0, 0, [.235, .3, .41]), black); // the rim of the hole, and the skirt that keeps the water out
	{ const g = new THREE.SphereGeometry(1, 26, 5, 0, TAU, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)), r = Math.hypot(P.getX(i), P.getZ(i)); P.setY(i, P.getY(i) + Math.sin(a * 13) * .05 * r); } g.computeVertexNormals(); add(at(g, 0, top(0) + .012, -.06, 0, 0, 0, [.232, .13, .405]), '#1e2429'); }
	for (const [z, a, b] of [[1.05, .1, .13], [-1.12, .13, .17]]) { add(at(new THREE.CylinderGeometry(1, 1.06, .03, 20), 0, top(z) + .004, z, z > 0 ? .07 : -.05, 0, 0, [a, 1, b]), black); add(at(new THREE.CylinderGeometry(.82, .82, .012, 20), 0, top(z) + .024, z, z > 0 ? .07 : -.05, 0, 0, [a, 1, b]), '#2c3338'); } // hatches
	const on = (x, z) => [x, rim(z / LEN) + crown(z / LEN) * (1 - (x / wide(z / LEN)) ** 2) + .012, z]; // a point just above the deck
	for (const [z0, z1, w] of [[.52, .86, .17], [-.56, -.9, .18]]) { const w2 = w * .8; line([on(-w, z0), on(0, (z0 + z1) / 2), on(w2, z1)], .005, '#f2c22a'); line([on(w, z0), on(0, (z0 + z1) / 2), on(-w2, z1)], .005, '#f2c22a'); line([on(-w, z0), on(0, z0), on(w, z0)], .005, black); line([on(-w2, z1), on(0, z1), on(w2, z1)], .005, black); for (const q of [[-w, z0], [w, z0], [w2, z1], [-w2, z1]]) { const p = on(...q); add(at(new THREE.SphereGeometry(.014, 6, 4), ...p), '#aab2b8'); } }
	for (const s of [-1, 1]) for (const e of [-1, 1]) line([on(s * .2, e * .98), on(s * .17, e * 1.25), on(s * .1, e * 1.65), on(s * .03, e * 1.94)], .0045, '#d8dde0'); // the line to hold on to
	for (const e of [-1, 1]) { const z = e * 2.0, y = top(z); line([[0, y, z], [0, y + .02, z + e * .09], [0, y - .05, z + e * .17]], .005, black, 8); add(at(new THREE.CapsuleGeometry(.016, .09, 2, 6), 0, y - .055, z + e * .17, 0, 0, Math.PI / 2), '#f2c22a'); }
	add(at(new THREE.BoxGeometry(.012, .13, .2), 0, keel(-.86) - .02, -1.85, .25), black); // the skeg
	// the paddle, lying along x, its middle at the origin
	const O = [], tp = (g, c) => O.push(tint(g, c)); tp(new THREE.CylinderGeometry(.0155, .0155, 1.46, 10).rotateZ(Math.PI / 2), '#1b1e21');
	for (const s of [-1, 1]) {
		tp(new THREE.CylinderGeometry(.018, .018, .2, 10).rotateZ(Math.PI / 2).translate(s * .34, 0, 0), '#33393e'); tp(new THREE.CylinderGeometry(.03, .03, .012, 14).rotateZ(Math.PI / 2).translate(s * .6, 0, 0), '#0e1012');
		const g = new THREE.SphereGeometry(1, 14, 8), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, s * (.94 + x * .25), y * (.088 + x * .016) - .012 * x, z * .009 + .03 * (y * y) * .6 - .012); } g.computeVertexNormals(); tp(g, s > 0 ? '#f2a81e' : '#f2a81e'); tp(at(new THREE.BoxGeometry(.2, .012, .012), s * .82, 0, -.016), '#1b1e21');
	}
	const M = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
	return SHAPE = { deck, body: join(B), paddle: join(O), matBody: M({ roughness: .42 }), matPaddle: M({ roughness: .34, side: THREE.DoubleSide }), coats: COLOURS.map(c => M({ color: c, roughness: .24 })) };
}
function makeBoat(colour) { const q = shape(), g = new THREE.Group(); g.userData.skip = true; g.rotation.order = 'YXZ'; g.add(new THREE.Mesh(q.deck, q.coats[colour]), new THREE.Mesh(q.body, q.matBody), new THREE.Mesh(q.paddle, q.matPaddle)); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g; }
const _a = new V3(), _b = new V3(), X = new V3(1, 0, 0), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion();
// puts the paddle where the hands are; ph null: laid across the deck
function hold(g, ph, w) {
	const o = g.children[2]; if (ph === null) { o.position.set(0, .29, .36); o.rotation.set(Math.PI / 2, 0, 0); return; }
	const [x, y, z, dx, dy, dz] = MO.paddleAt(ph, w); o.position.set(x, y, z); _a.set(dx, dy, dz); o.quaternion.setFromUnitVectors(X, _a).multiply(q2.setFromAxisAngle(X, .25));
}

// c: what trips.js has, and waterFx, splash
export function createKayak(c) {
	const { S, game, scene } = c; let K = null, R = null, stand = null, marks = null, lookT = 0; const others = new Map(), spots = new Map();
	const me = () => c.player(), D = () => { const d = S.kayak && typeof S.kayak === 'object' ? S.kayak : S.kayak = {}; d.best ||= {}; d.m ||= 0; return d; }, clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`;
	const wet = (x, z) => offshore(x, z, WATER_Y);
	// a place by the river: the way to the water n, along it t, and where the boat lies. Worked out once, when Seoul is there
	function spot(L) {
		if (spots.has(L)) return spots.get(L); if (!inSeoul(L.x, L.z)) return null; let b = -1e9, a0 = 0; for (let a = 0; a < TAU; a += .1) { const o = wet(L.x + Math.sin(a) * 30, L.z + Math.cos(a) * 30); if (o > b) { b = o; a0 = a; } }
		if (b < 6) return null; let sx = 0, sz = 0; for (let a = 0; a < TAU; a += .1) { const o = clamp(wet(L.x + Math.sin(a) * 30, L.z + Math.cos(a) * 30), 0, 30); sx += Math.sin(a) * o; sz += Math.cos(a) * o; } const l = Math.hypot(sx, sz) || 1, nx = sx / l, nz = sz / l;
		let d = -30; while (d < 60 && wet(L.x + nx * d, L.z + nz * d) < 5) d += .5; const x = L.x + nx * d, z = L.z + nz * d, dry = d - 9; const q = { L, nx, nz, tx: nz, tz: -nx, x, z, bx: L.x + nx * dry, bz: L.z + nz * dry };
		const clear = () => { let n = 0; for (const g of course(q)) if (wet(g.x, g.z) < 12 || solidsNear(g.x, g.z, 14).some(pier)) n++; return n; }, one = clear(); if (one) { q.tx = -q.tx; q.tz = -q.tz; if (clear() >= one) { q.tx = -q.tx; q.tz = -q.tz; } } // up or down the river: where no bridge stands in the way
		spots.set(L, q); return q;
	}
	const pier = b => b.kind !== 'wall' || b.x1 - b.x0 < 3 && b.z1 - b.z0 < 3; // the rails high up on a bridge are boxes too, and no boat touches them
	const away = (q, along, out) => away_(q, along, out + (q.L.out || 0)), away_ = (q, along, out) => ({ x: q.x + q.tx * along + q.nx * out, z: q.z + q.tz * along + q.nz * out });
	// six gates up the river, round the last buoy, and back to where it began
	function course(q) { const g = []; for (let i = 0; i < 6; i++) g.push({ ...away(q, 34 + i * 42, 30 + (i % 2 ? 17 : 0)), dx: q.tx, dz: q.tz }); g.push({ ...away(q, 290, 58), dx: q.nx, dz: q.nz }); for (let i = 5; i > 0; i--) g.push({ ...away(q, 34 + i * 42, 82 + (i % 2 ? 0 : 15)), dx: -q.tx, dz: -q.tz }); g.push({ ...away(q, 30, 62), dx: -q.nx, dz: -q.nz }); return g; }
	const HALF = 4.2;

	// ---------------------------------------------------------------- what stands at the water: a rack of boats, an awning, a board
	function board(L) { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 240; const q = cv.getContext('2d'); q.fillStyle = '#0f4c81'; q.fillRect(0, 0, 384, 240); q.fillStyle = '#e9f4fb'; q.fillRect(0, 168, 384, 72); q.strokeStyle = '#7ec8ef'; q.lineWidth = 7; for (const y of [186, 206]) { q.beginPath(); for (let x = 0; x <= 384; x += 8) q.lineTo(x, y + 30 - 30 + Math.sin(x / 22 + y) * 6); q.stroke(); } q.textAlign = 'center'; q.fillStyle = '#fff'; q.font = '800 52px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText(L.name, 192, 80, 350); q.fillStyle = '#ffd75a'; q.font = '700 30px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText('누구나 무료 · 기록 도전', 192, 134, 350); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
	function build(q) {
		const g = new THREE.Group(), s = shape(), W = [], wood = '#8a5f38', steel = '#c9ced2', a = Math.atan2(q.nx, q.nz), y0 = c.groundY(q.bx, q.bz); g.userData.skip = true; g.position.set(q.bx, y0, q.bz); g.rotation.y = a; // +z looks at the river
		const post = (x, z, h, r = .045, k = wood) => W.push(tint(new THREE.CylinderGeometry(r, r * 1.08, h + .5, 8).translate(x, h / 2 - .25, z), k));
		for (const x of [-5.3, -3.3]) { post(x, -1, 1.9); post(x, -.1, 1.9); for (const h of [.45, 1.05, 1.65]) W.push(tint(new THREE.BoxGeometry(.07, .07, 1.25).translate(x, h, -.55), wood), tint(new THREE.BoxGeometry(.1, .025, 1.05).translate(x, h + .045, -.55), '#3a7fb8')); }
		const M4 = new THREE.Matrix4(), e = new THREE.Euler(), I = []; [.45, 1.05, 1.65].forEach((h, i) => [-.85, -.25].forEach((z, k) => I.push([-4.3, h + .32, z, Math.PI / 2, .95, (i * 2 + k) % 5])));
		const dk = new THREE.InstancedMesh(s.deck, s.matBody, I.length), bd = new THREE.InstancedMesh(s.body, s.matBody, I.length); I.forEach(([x, y, z, r, roll, k], i) => { M4.compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(e.set(0, r, roll, 'YXZ')), new V3(1, 1, 1)); dk.setMatrixAt(i, M4); bd.setMatrixAt(i, M4); dk.setColorAt(i, new THREE.Color(COLOURS[k])); });
		// the awning with its striped cloth, a bench, life jackets on a rail, paddles in a barrel
		for (const x of [-1.5, 1.5]) for (const z of [-1.9, .3]) post(x, z, z < 0 ? 2.75 : 2.35, .035, steel); for (let i = 0; i < 10; i++) W.push(tint(new THREE.BoxGeometry(.36, .03, 2.9).rotateX(.18).translate(-1.62 + i * .36, 2.6, -.8), i % 2 ? '#f3f5f5' : '#1f7fc4')), W.push(tint(new THREE.BoxGeometry(.36, .2, .02).translate(-1.62 + i * .36, 2.25, .64), i % 2 ? '#1f7fc4' : '#f3f5f5'));
		W.push(tint(new THREE.BoxGeometry(2.2, .06, .42).translate(0, .46, -1.45), wood)); for (const x of [-.9, .9]) W.push(tint(new THREE.BoxGeometry(.07, .46, .36).translate(x, .22, -1.45), steel));
		W.push(tint(new THREE.CylinderGeometry(.022, .022, 2.7, 8).rotateZ(Math.PI / 2).translate(0, 1.75, -1.85), steel)); for (let i = 0; i < 6; i++) { const x = -1.05 + i * .42, k = i % 2 ? '#f2c22a' : '#ee5a24'; for (const d of [-.085, .085]) W.push(tint(at(new THREE.CapsuleGeometry(.075, .3, 3, 7), x + d, 1.42, -1.82, 0, 0, 0, [1, 1, .6]), k)); for (const h of [1.34, 1.48]) W.push(tint(new THREE.BoxGeometry(.33, .022, .1).translate(x, h, -1.815), '#17191c')); }
		W.push(tint(new THREE.CylinderGeometry(.24, .21, .62, 16).translate(1.95, .3, -1.1), '#2a6fa8')); { const P = s.paddle; for (let i = 0; i < 4; i++) { const k = P.clone(); k.rotateZ(Math.PI / 2 + (i - 1.5) * .07).rotateY(i).translate(1.95 + (i - 1.5) * .07, 1.28, -1.1 + (i % 2) * .09); W.push(k); } }
		const fixed = new THREE.Mesh(join(W), s.matBody), tex = board(q.L), sm = new THREE.MeshStandardMaterial({ map: tex, roughness: .6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .22 }), sign = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.19, .06), sm); sign.position.set(3.1, 1.6, -1); sign.rotation.y = Math.PI; const legs = []; for (const x of [2.35, 3.85]) legs.push(tint(new THREE.CylinderGeometry(.035, .035, 1.7, 8).translate(x, .6, -1), steel)); const lm = new THREE.Mesh(join(legs), s.matBody);
		g.add(dk, bd, fixed, lm, sign); g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); scene.add(g);
		return { q, g, drop() { scene.remove(g); dk.dispose(); bd.dispose(); fixed.geometry.dispose(); lm.geometry.dispose(); sign.geometry.dispose(); tex.dispose(); sm.dispose(); } };
	}
	// two buoys a gate; the next pair shines
	function buoys(q) {
		const list = course(q), b = [], k = (r, h, y, col, r2 = r) => b.push(tint(new THREE.CylinderGeometry(r2, r, h, 18).translate(0, y, 0), col)); k(.42, .5, .05, '#ffffff'); k(.42, .16, .12, '#8f9498', .425); k(.36, .9, .7, '#ffffff', .13); b.push(tint(new THREE.SphereGeometry(.13, 14, 8, 0, TAU, 0, 1.6).translate(0, 1.15, 0), '#ffffff')); b.push(tint(new THREE.TorusGeometry(.43, .035, 6, 22).rotateX(Math.PI / 2).translate(0, .28, 0), '#3a3f44'));
		const geo = join(b), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }), m = new THREE.InstancedMesh(geo, mat, list.length * 2), lg = new THREE.SphereGeometry(.11, 12, 8), lm = new THREE.MeshBasicMaterial({ color: 0x4adfff, toneMapped: false }), lamp = new THREE.InstancedMesh(lg, lm, 2), M4 = new THREE.Matrix4(), C = new THREE.Color(); m.frustumCulled = lamp.frustumCulled = false; m.castShadow = true; m.userData.skip = lamp.userData.skip = true; scene.add(m, lamp);
		const place = (i, e) => { const g = list[i >> 1], s = i % 2 ? 1 : -1, n = game.time; return M4.makeRotationFromEuler(new THREE.Euler(Math.sin(n * 1.3 + i) * .07, i, Math.cos(n * 1.1 + i * 2) * .07)).setPosition(g.x + g.dz * HALF * s, WATER_Y + Math.sin(n * 1.5 + i * 1.7) * .04 + e, g.z - g.dx * HALF * s); };
		return { q, list, frame(next) { for (let i = 0; i < list.length * 2; i++) { m.setMatrixAt(i, place(i, 0)); m.setColorAt(i, C.set((i >> 1) === list.length - 1 ? '#f2c22a' : (i >> 1) < next ? '#9aa4aa' : '#ff5a1e')); } m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; lamp.visible = !!list[next]; if (list[next]) { for (const s of [0, 1]) lamp.setMatrixAt(s, place(next * 2 + s, 1.32)); lamp.instanceMatrix.needsUpdate = true; lm.color.set(next === list.length - 1 ? 0xffd23a : 0x4adfff).multiplyScalar(1.2 + Math.sin(game.time * 6) * .5); } }, drop() { scene.remove(m, lamp); m.dispose(); lamp.dispose(); geo.dispose(); mat.dispose(); lg.dispose(); lm.dispose(); } };
	}
	let sign = null; function look(dt) {
		if ((lookT -= dt) > 0) return; lookT = .7; const p = me(), o = K?.on ? K.pos : p.car ? p.car.pos : p.pos; let b = null, bd = 420; if (inSeoul(o.x, o.z)) for (const L of PLACES) { const d = Math.hypot(L.x - o.x, L.z - o.z); if (d < bd && spot(L)) { bd = d; b = spot(L); } }
		if (stand && stand.q !== b && (!b || Math.hypot(stand.q.x - o.x, stand.q.z - o.z) > 450)) { stand.drop(); stand = null; } if (b && !stand) stand = build(b);
		const want = b && (K?.on || bd < 130) ? b : null; if (marks && marks.q !== want && !R) { marks.drop(); marks = null; } if (want && !marks) marks = buoys(want);
		if (b && !sign) sign = c.marker(b.bx, 0, b.bz, 0x4adfff); if (sign) { if (b) sign.group.position.set(b.bx, c.groundY(b.bx, b.bz), b.bz); sign.group.visible = !!b && bd < 300 && !K?.on; }
		if (K && !K.on) { K.left -= .7; if (K.left < 0 || Math.hypot(K.pos.x - o.x, K.pos.z - o.z) > 260) drop(); }
	}
	function drop() { if (K) { scene.remove(K.g); K = null; } }

	// ---------------------------------------------------------------- in and out
	const ride = { boat: true, name: '카약', price: 0, x: 0, z: 0, cam: 4.4, rise: -.15, mid: true, secs: 1e7, air: false };
	function enter(q) { // q: a rental, or nothing: back into the one that floats here
		const p = me(); if (q) { drop(); const k = Math.random() * COLOURS.length | 0; K = { g: makeBoat(k), k, pos: new V3(q.x, WATER_Y, q.z), a: Math.atan2(q.nx, q.nz), vx: 0, vz: 0, yv: 0, ph: 0, rate: 0, w: 0, heel: 0, nose: 0, t: 0, m: 0, q }; scene.add(K.g); }
		K.on = true; K.left = 240; p.swim = false; p.vel.set(0, 0, 0); p.aim = p.raise = p.punch = 0; p.crouch = 0; p.yaw = p.camYaw = K.a; p.camPitch = -.16; for (const t in p.guns) p.guns[t].visible = false; game.seat = { r: ride, t: 0, on: false }; c.snap(); c.splash(.15, true); lookT = 0;
		const d = D(); if (!d.hint) { d.hint = 1; setTimeout(() => c.toast(c.isTouch() ? '🛶 스틱을 밀면 저어요 · 끝까지 밀거나 달리기를 누르면 힘껏' : '🛶 W 젓기 · A, D 방향 · SHIFT 힘껏 · S 멈추기'), 900); }
	}
	// to the bank if it is near, else over the side
	function leave() {
		const p = me(), k = K; if (!k) return; k.on = false; k.left = 240; game.seat = null; if (R) stop('카약에서 내려서 기록 재기를 그만뒀어요'); let b = null, bd = 1e9; for (let a = 0; a < TAU; a += .26) for (let r = 1.5; r < 11; r += .75) { const x = k.pos.x + Math.sin(a) * r, z = k.pos.z + Math.cos(a) * r; if (r < bd && wet(x, z) < -1 && c.groundY(x, z) < 2.5 && !solidsNear(x, z, .5).length) { bd = r; b = [x, z]; } }
		p.model.rotation.set(0, k.a, 0); p.model.rotation.order = 'XYZ'; if (b) { p.pos.set(b[0], c.groundY(...b), b[1]); } else { const s = .75; p.pos.set(k.pos.x + Math.cos(k.a) * s, WATER_Y - 1.2, k.pos.z - Math.sin(k.a) * s); c.waterFx.splash(p.pos.x, p.pos.z, .4); c.splash(.35); } p.vel.set(0, 0, 0); p.onGround = true; hold(k.g, null); k.rate = k.w = 0; c.snap(); c.save();
	}
	ride.exit = () => { leave(); return true; };
	ride.hint = () => { const near = !R && marks && Math.hypot(K.pos.x - marks.q.x, K.pos.z - marks.q.z) < 45; if (c.pressed.has('r')) { c.pressed.delete('r'); if (R) { stop('기록 재기를 그만뒀어요'); return ''; } if (near) { begin(); return ''; } } return `<kbd>F</kbd> 카약에서 내리기${near ? ' · <kbd>R</kbd> 기록 재기' : R ? ' · <kbd>R</kbd> 그만 재기' : ''}`; };

	// ---------------------------------------------------------------- the strokes and the water
	function input() { const t = c.touchState, k = c.keys, st = (c.isTouch() || t.stickId === 'pad') && t.stickId != null; return st ? { f: -t.my, s: t.mx, run: k.has('shift') || Math.hypot(t.mx, t.my) > .94 } : { f: (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0), s: (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0), run: k.has('shift') }; }
	function step(dt) {
		const k = K, i = R && R.t < 0 ? { f: 0, s: 0 } : input(), f = Math.abs(i.f) < .15 ? 0 : clamp(i.f, -1, 1), s = Math.abs(i.s) < .15 ? 0 : clamp(i.s, -1, 1), push = Math.max(Math.abs(f), Math.abs(s) * .75), hard = i.run && push > .3 && (S.energy ?? 100) > 3; k.t += dt;
		k.w += ((push > 0 ? .75 + (hard ? .25 : 0) : 0) - k.w) * (1 - Math.exp(-4 * dt)); k.rate += ((push > 0 ? (hard ? .98 : .62) * (.55 + .45 * push) * (f < 0 ? -1 : 1) : 0) - k.rate) * (1 - Math.exp(-5 * dt)); const was = Math.sin(k.ph * TAU); k.ph = (k.ph + k.rate * dt + 1) % 1; const now = Math.sin(k.ph * TAU), side = now > 0 ? 1 : -1; // +1: the left blade is in the water
		const sn = Math.sin(k.a), cs = Math.cos(k.a), vf = k.vx * sn + k.vz * cs, vs = k.vx * cs - k.vz * sn, bite = Math.abs(now) * k.w, top = (hard ? SPRINT : CRUISE) * (1 + (c.skill?.('stamina') || 0) * .12);
		let acc = f * bite * top * 1.25 - vf * (.34 + .07 * Math.abs(vf)) * (f ? 1 : .55); acc -= Math.sign(vf) * .02; const nf = vf + acc * dt, ns = vs * Math.exp(-2.6 * dt); k.vx = nf * sn + ns * cs; k.vz = nf * cs - ns * sn;
		const turn = -s * (.85 + Math.min(.5, Math.abs(vf) * .1)) * (.45 + .55 * bite) - side * bite * Math.abs(f) * .05; k.yv += (turn - k.yv) * (1 - Math.exp(-2.6 * dt)); k.a = wrap(k.a + k.yv * dt);
		if (was * now < 0 && Math.abs(k.rate) > .1) { const [x, , z, dx, , dz] = MO.paddleAt(k.ph, k.w), e = side * .95, lx = x + dx * e, lz = z + dz * e; c.waterFx.stroke(k.pos.x + lx * cs + lz * sn, k.pos.z - lx * sn + lz * cs, hard ? .9 : .5); c.splash(hard ? .13 : .07, true); if (hard) S.energy = Math.max(0, (S.energy ?? 100) - .12); }
		if (Math.abs(vf) > 2.2 && (k.bow = (k.bow || 0) - dt * Math.abs(vf)) < 0) { k.bow = 2.6; c.waterFx.stroke(k.pos.x + sn * 1.5, k.pos.z + cs * 1.5, .25); }
		// the bank and the piers of bridges
		const ox = k.pos.x, oz = k.pos.z; k.pos.x += k.vx * dt; k.pos.z += k.vz * dt; const free = () => { for (const e of [-1.7, 0, 1.7]) { const x = k.pos.x + sn * e, z = k.pos.z + cs * e; if (wet(x, z) < 2.4) return false; for (const b of solidsNear(x, z, .5)) if (pier(b) && x > b.x0 - .4 && x < b.x1 + .4 && z > b.z0 - .4 && z < b.z1 + .4) return false; } return true; };
		if (!free()) { const v = Math.hypot(k.vx, k.vz); k.pos.x = ox; k.pos.z = oz; if (v > 1.4) { c.thud(.2 + v * .08); c.shake(.12); } k.vx *= -.3; k.vz *= -.3; if (!free()) { k.pos.x = ox; k.pos.z = oz; k.a = wrap(k.a - k.yv * dt); let b = -1e9, bx = 0, bz = 0; for (let a = 0; a < TAU; a += .4) { const x = ox + Math.sin(a) * 3, z = oz + Math.cos(a) * 3, o = wet(x, z); if (o > b) { b = o; bx = Math.sin(a); bz = Math.cos(a); } } k.pos.x += bx * dt * 1.5; k.pos.z += bz * dt * 1.5; } }
		const gone = Math.hypot(k.pos.x - ox, k.pos.z - oz); k.m += gone; D().m += gone;
		// heel and nose: every stroke pulls the boat a little over to its side; a turn leans it
		const heel = -side * bite * .055 + k.yv * .1 + Math.sin(k.t * 1.15) * .018, nose = -Math.abs(now) * k.w * .012 + clamp(vf * .004, -.02, .03) + Math.sin(k.t * .9 + 1) * .012; k.heel += (heel - k.heel) * (1 - Math.exp(-5 * dt)); k.nose += (nose - k.nose) * (1 - Math.exp(-5 * dt)); float(k);
	}
	function float(k) { k.pos.y = WATER_Y + Math.sin(k.t * 1.4) * .025; k.g.position.copy(k.pos); k.g.rotation.set(-k.nose, k.a, k.heel); }
	const _q = new THREE.Quaternion(), _e = new THREE.Euler();
	ride.seat = (st, T, t, dt) => { step(dt); const k = K; return [k.pos.x, k.pos.y + .45, k.pos.z, k.a]; };
	ride.pose = p => { const k = K; for (const t in p.guns) p.guns[t].visible = false; if (S.view !== 'first') p.camPitch = Math.min(p.camPitch, .06); p.pose({ kay: { ph: k.ph, w: k.w } }); p.model.rotation.order = 'YXZ'; p.model.rotation.set(-k.nose, k.a, k.heel); p.model.userData.head.visible = S.view !== 'first'; p.model.visible = true; hold(k.g, k.ph, k.w); };
	ride.eye = () => { const k = K; _q.setFromEuler(_e.set(-k.nose, k.a, k.heel * .6, 'YXZ')); return _b.set(Math.sin(k.ph * TAU) * .03 * k.w, .84, .1).applyQuaternion(_q).add(k.pos); }; const up = new V3(); ride.up = () => up.set(0, 1, 0).applyQuaternion(_q);

	// ---------------------------------------------------------------- against the clock
	function begin() {
		const k = K, q = marks.q; k.pos.x = q.x + q.nx * 8; k.pos.z = q.z + q.nz * 8; k.a = Math.atan2(q.tx, q.tz); k.vx = k.vz = k.yv = 0; me().camYaw = k.a; if (game.seat) game.seat.yaw = undefined; c.snap(); R = { t: -3, beep: 4, i: 0, miss: 0, was: { x: k.pos.x, z: k.pos.z } }; c.toast(`🛶 금 ${clock(MEDAL[0])} · 은 ${clock(MEDAL[1])} · 동 ${clock(MEDAL[2])}`);
	}
	function stop(msg) { R = null; if (msg) c.toast('🛶 ' + msg); }
	function race(dt) {
		const r = R, k = K, L = marks.list, t0 = r.t; r.t += dt; if (r.t < 0) { const n = Math.ceil(-r.t); if (n < r.beep) { r.beep = n; c.tone(520, .16, 'sine', .1); } return `🛶 ${n}`; } if (t0 < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발!'); }
		const g = L[r.i], at_ = o => (o.x - g.x) * g.dx + (o.z - g.z) * g.dz, off = (k.pos.x - g.x) * g.dz - (k.pos.z - g.z) * g.dx;
		if (at_(r.was) < 0 && at_(k.pos) >= 0) { if (Math.abs(off) < HALF + .5) { r.i++; c.tone(880, .09, 'sine', .07); if (r.i >= L.length) return done(); } else if (Math.abs(off) < 30) { r.i++; r.miss++; r.t += 5; c.tone(220, .2, 'square', .05); c.toast('문을 벗어났어요 · +5초'); if (r.i >= L.length) return done(); } }
		r.was = { x: k.pos.x, z: k.pos.z }; if (Math.hypot(k.pos.x - g.x, k.pos.z - g.z) > 260) { stop('코스에서 너무 멀어져서 끝났어요'); return ''; } const b = D().best[marks.q.L.id];
		return `🛶 ${clock(r.t)} · ${r.i}/${L.length} · 최고 ${b ? clock(b) : '없음'}`;
	}
	function done() {
		const t = Math.round(R.t * 10) / 10, d = D(), id = marks.q.L.id, m = MEDAL.findIndex(v => t <= v), rec = d.best[id] == null || t < d.best[id], had = d.best[id] != null, sum = PRIZE[m] ?? DONE; if (rec) d.best[id] = t; S.cash += sum; stop(); c.toast(`${['🥇', '🥈', '🥉'][m] || '🛶'} ${clock(t)} · +${c.fmt(sum)}${rec && had ? ' · 최고 기록!' : ''}`); c.sfx(1320); c.save(); return '';
	}

	return {
		get on() { return !!K?.on; }, get state() { return { K, R, marks, stand }; }, spot, course, begin, enter, leave,
		update(dt) {
			look(dt); if (K && !K.on) { K.t += dt; float(K); } if (K?.on && game.seat?.r !== ride) { const p = me(); K.on = false; K.left = 30; R = null; hold(K.g, null); p.model.rotation.order = 'XYZ'; } // dead, or carried off by something else
			if (marks) marks.frame(R ? R.i : 0); return R ? race(dt) : K?.on ? `🛶 카약 · ${Math.round(Math.hypot(K.vx, K.vz) * 3.6)} km/h` : '';
		},
		prompt() {
			const p = me(); if (p.car || K?.on || p.dead) return ''; if (K && Math.hypot(K.pos.x - p.pos.x, K.pos.z - p.pos.z) < (p.swim ? 2.6 : 9)) { if (c.pressed.has('f')) { c.pressed.delete('f'); go(); return ''; } return '<kbd>F</kbd> 카약 타기'; }
			const q = stand?.q; if (!q || Math.hypot(q.bx - p.pos.x, q.bz - p.pos.z) > 5) return ''; const b = D().best[q.L.id]; if (c.pressed.has('f')) { c.pressed.delete('f'); go(q); return ''; } return `<kbd>F</kbd> 카약 타기 · 무료${b ? ` · 최고 ${clock(b)}` : ''}`;
		},
		// swimming beside the boat: this comes before diving
		beside() { const p = me(); return !!K && !K.on && p.swim && Math.hypot(K.pos.x - p.pos.x, K.pos.z - p.pos.z) < 2.6; },
		icons: () => R ? [{ x: marks.list[R.i].x, z: marks.list[R.i].z, col: '#4adfff', label: '다음 문', r: 7 }] : K && !K.on ? [{ x: K.pos.x, z: K.pos.z, col: COLOURS[K.k], label: '내 카약', r: 6, near: true }] : [],
		todo: () => PLACES.map(L => { const b = D().best[L.id]; return ['🛶 ' + L.name, `한강 · 무료로 젓기 · 부표 코스 최대 ${c.fmt(PRIZE[0])}${b ? ` · 최고 ${clock(b)}` : ''}`, L]; }),
		stop() { if (K?.on) leave(); R = null; },
		// ---- other players
		net: () => K?.on ? [Math.round(K.ph * 100) / 100, Math.round(K.rate * 100) / 100, Math.round(K.w * 10) / 10, Math.round(K.heel * 100) / 100, K.k] : undefined,
		remote(r, m) {
			const v = Array.isArray(m.ky) && !m.d ? m.ky.map(Number) : null; if (!v || v.length !== 5 || !v.every(Number.isFinite)) { this.gone(r); return null; } let o = others.get(r); const t = performance.now(); if (!o) { others.set(r, o = { g: makeBoat(clamp(v[4] | 0, 0, COLOURS.length - 1)), ph: v[0], t, heel: 0 }); scene.add(o.g); }
			const dt = Math.min(.1, (t - o.t) / 1000); o.t = t; const rate = clamp(v[1], -2, 2); if (o.got !== m) { o.got = m; o.to = v[0]; } else o.to += rate * dt; o.ph += rate * dt; let e = (o.to - o.ph) % 1; if (e > .5) e -= 1; if (e < -.5) e += 1; o.ph = (o.ph + e * (1 - Math.exp(-4 * dt)) + 2) % 1; o.heel += (clamp(v[3], -.4, .4) - o.heel) * (1 - Math.exp(-6 * dt)); o.w = clamp(v[2], 0, 1);
			o.g.visible = r.model.visible; o.g.position.copy(r.pos); o.g.rotation.set(0, r.yaw, o.heel); hold(o.g, o.ph, o.w); r.model.rotation.z = o.heel; return { kay: { ph: o.ph, w: o.w }, air: false };
		},
		gone(r) { const o = others.get(r); if (o) { scene.remove(o.g); others.delete(r); r.model.rotation.z = 0; } },
	};
	function go(q) { const p = me(); if (game.wanted) { c.toast('수배 중에는 탈 수 없어요'); return; } if (c.suit().on) { c.toast('슈트를 벗고 타세요'); return; } if (c.blocked && q) { const why = c.blocked(); if (why) { c.toast(why); return; } } if (p.fall > 0 || p.climb || p.haul) return; enter(q); }
}
