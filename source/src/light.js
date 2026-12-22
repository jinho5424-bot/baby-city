// The e-scooter (전동킥보드) and the city bicycle: models, moving parts and where the rider's hands and feet go.
// makeVehicle() in models.js hands over here for every type with V.light. +z is forward, +x the left side, the ground is y = 0.
// Everything hangs on userData.body, so it leans as one piece; fork, handlebar and front wheel turn round the steering axis.
import * as THREE from 'three';
import * as MD from './models.js';
import { lazy } from './perf.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), PI = Math.PI;
// head: a point on the steering axis (y, z); rake: its angle from upright; grips: left hand in the fork's space;
// hip: the rider's hips; back: the passenger's hips; crank: middle of the pedals
const SPEC = {
	bicycle: { head: [.82, .39], rake: .29, front: [0, .34, .56], rear: [0, .34, -.5], grips: [.27, 1.05, .3], hip: [0, 1.0, -.24], eye: [0, 1.68, -.02], crank: [0, .28, -.06], arm: .165 },
	kick: { head: [.6, .4], rake: .13, front: [0, .125, .47], rear: [0, .125, -.44], grips: [.21, 1.155, .325], hip: [0, 1.07, -.08], back: [0, 1.07, -.31], eye: [0, 1.78, .02] },
};

// ---------------------------------------------------------------- geometry, built once per type and detail level
const cache = {};
function build(kind, far) {
	const key = kind + (far ? 'F' : ''); if (cache[key]) return cache[key];
	const { Parts, box, rbox, cyl } = MD.shapes, S = SPEC[kind];
	const body = new Parts(), fork = new Parts(), wheel = new Parts(), wheelR = new Parts(), crank = new Parts(), pedal = new Parts(), prop = new Parts();
	const seg = far ? 4 : 10;
	// a straight tube between two points
	const tube = (p, k, a, b, r, r2 = r) => { const A = new V3(...a), d = new V3(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); p.add(k, cyl(r2, r, l, seg), A.addScaledVector(d, l / 2).toArray(), [e.x, e.y, e.z]); };
	const bent = (p, k, pts, r) => p.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new V3(...q))), far ? 6 : 18, r, far ? 3 : 8, false));
	const ring = (p, k, r, t, n, sx = 1) => p.add(k, new THREE.TorusGeometry(r, t, far ? 3 : 8, far ? 12 : n), [0, 0, 0], [0, PI / 2, 0], [1, 1, sx]);
	if (kind === 'bicycle') {
		const bb = S.crank, seat = [0, .8, -.23], ht = [0, .9, .366], hb = [0, .72, .42], ax = .055;
		tube(body, 'body', bb, seat, .017); tube(body, 'body', bb, [0, .74, .414], .021); tube(body, 'body', [0, .77, -.222], [0, .865, .376], .016); tube(body, 'body', hb, ht, .023);
		for (const s of [-1, 1]) { tube(body, 'body', [s * .02, .28, -.08], [s * ax, .34, -.5], .01); tube(body, 'body', [s * .015, .77, -.225], [s * ax, .34, -.5], .008); }
		tube(body, 'chrome', seat, [0, .91, -.263], .013);
		// saddle: wide at the back, a nose at the front
		body.add('blackPlastic', new THREE.SphereGeometry(.1, far ? 6 : 18, far ? 4 : 10), [0, .925, -.32], [0, 0, 0], [.92, .32, .95]); body.add('blackPlastic', new THREE.CapsuleGeometry(.032, .14, far ? 2 : 4, far ? 5 : 10), [0, .93, -.22], [PI / 2 + .04, 0, 0], [1, 1, .75]);
		// mudguards
		body.add('body', arc(.372, .034, from(20), from(150), far), S.rear); fork.add('body', arc(.372, .034, from(35), from(150), far), S.front);
		// chain and its guard on the right-hand side
		if (!far) { for (const y of [.05, -.05]) tube(body, 'trim', [-.052, .28 + y * 1.5, bb[2]], [-.052, .34 + y * .7, -.5], .004); tube(prop, 'chrome', [.045, .3, -.16], [.15, .035, -.27], .008); }
		body.add('blackPlastic', rbox(.012, .07, .36, .005), [-.066, .345, -.26], [.12, 0, 0]);
		body.add('tail', rbox(.05, .03, .02, .008), [0, .56, -.79]);
		// fork, stem, handlebar, basket
		tube(fork, 'chrome', [0, .7, .426], [0, 1.0, .336], .014);
		for (const s of [-1, 1]) bent(fork, 'body', [[s * .022, .715, .422], [s * .048, .68, .432], [s * .05, .5, .487], [s * .05, .34, .56]], .012);
		fork.add('body', rbox(.12, .035, .04, .012), [0, .72, .42]);
		tube(fork, 'chrome', [0, 1.0, .336], [0, 1.015, .4], .013);
		bent(fork, 'chrome', [[.33, 1.05, .24], [.25, 1.055, .3], [.13, 1.045, .385], [0, 1.015, .405], [-.13, 1.045, .385], [-.25, 1.055, .3], [-.33, 1.05, .24]], .011);
		for (const s of [-1, 1]) { tube(fork, 'rubber', [s * .34, 1.05, .232], [s * .255, 1.055, .297], .017); if (!far) { tube(fork, 'alu', [s * .24, 1.045, .32], [s * .315, 1.03, .275], .005); bent(fork, 'trim', [[s * .22, 1.045, .335], [s * .12, 1.0, .46], [s * .04, .86, .43]], .003); } }
		if (!far) fork.add('chrome', new THREE.SphereGeometry(.026, 14, 8, 0, PI * 2, 0, PI / 2), [.17, 1.065, .36]); // the bell
		fork.add('headGlass', new THREE.SphereGeometry(.03, far ? 6 : 14, far ? 4 : 8), [0, .76, .475], [0, 0, 0], [1, 1, .6]); if (!far) fork.add('chrome', cyl(.033, .024, .04, 14), [0, .76, .455], [PI / 2, 0, 0]);
		const X = .165, y0 = .82, y1 = 1.0, z0 = .47, z1 = .7, wire = (a, b) => tube(fork, 'trim', a, b, .0035);
		if (far) fork.add('trim', box(X * 2, .02, .23), [0, y0, .585]);
		else {
			for (const [y, r] of [[y1, .006], [y0, .004]]) { const q = y === y1 ? 0 : .02, c = [[-X + q, y, z0 + q], [X - q, y, z0 + q], [X - q, y, z1 - q], [-X + q, y, z1 - q]]; for (let i = 0; i < 4; i++) tube(fork, 'trim', c[i], c[(i + 1) % 4], r); }
			for (let i = 0; i <= 8; i++) { const x = -X + X * 2 * i / 8, u = x * .88; wire([u, y0, z0 + .02], [x, y1, z0]); wire([u, y0, z1 - .02], [x, y1, z1]); wire([u, y0, z0 + .02], [u, y0, z1 - .02]); }
			for (let i = 1; i < 6; i++) { const z = z0 + (z1 - z0) * i / 6; for (const s of [-1, 1]) wire([s * (X - .02), y0, z], [s * X, y1, z]); wire([-X + .02, y0, z], [X - .02, y0, z]); }
			fork.add('white', box(.2, .09, .004), [0, .92, z1 + .004]); fork.add('body', box(.2, .02, .006), [0, .885, z1 + .005]);
		}
		// wheels
		for (const w of [wheel, wheelR]) {
			ring(w, 'rubber', .323, .017, 44); ring(w, 'alu', .3, .009, 40, 1.5);
			w.add('alu', cyl(.018, .018, .09, far ? 5 : 12), [0, 0, 0], [0, 0, PI / 2]);
			const n = far ? 5 : 28; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, s = i % 2 ? 1 : -1; w.add('chrome', cyl(.0013 * (far ? 3 : 1), .0013 * (far ? 3 : 1), .285, 3, true), [s * .016, Math.cos(a) * .155, Math.sin(a) * .155], [a, 0, s * .1]); }
		}
		if (!far) wheelR.add('trim', cyl(.034, .034, .01, 16), [-.05, 0, 0], [0, 0, PI / 2]);
		// pedals
		crank.add('alu', cyl(.085, .085, .005, far ? 10 : 28), [-.052, 0, 0], [0, 0, PI / 2]); crank.add('trim', cyl(.02, .02, .13, 10), [0, 0, 0], [0, 0, PI / 2]);
		for (const s of [-1, 1]) crank.add('alu', rbox(.014, S.arm + .02, .024, .006), [s * .072, -s * S.arm / 2, 0]);
		pedal.add('blackPlastic', rbox(.09, .02, .085, .006));
	} else {
		const deck = .155;
		body.add('trim', rbox(.165, .052, .6, .022, far ? 1 : 3), [0, deck, -.05]); body.add('rubber', box(.145, .004, .54), [0, deck + .027, -.05]);
		for (const s of [-1, 1]) body.add('body', rbox(.006, .02, .5, .002), [s * .083, deck, -.05]);
		// neck from the deck up to the steering head
		tube(body, 'trim', [0, .165, .22], [0, .3, .425], .03, .026); tube(body, 'body', [0, .245, .447], [0, .4, .427], .031);
		// rear wheel holder and mudguard, which is also the foot brake
		for (const s of [-1, 1]) body.add('trim', rbox(.014, .045, .2, .006), [s * .05, .135, -.4]);
		body.add('blackPlastic', arc(.15, .042, from(40), from(140), far), S.rear); body.add('tail', rbox(.05, .02, .012, .005), [0, .24, -.555]);
		if (!far) tube(prop, 'alu', [.08, .13, .05], [.15, .015, .1], .007);
		// steering column, fork, handlebar with display, brake lever and bell
		tube(fork, 'body', [0, .25, .446], [0, 1.1, .335], .024, .019); fork.add('trim', cyl(.028, .028, .05, seg + 4), [0, .46, .4185], [-.13, 0, 0]);
		for (const s of [-1, 1]) fork.add('trim', rbox(.014, .17, .035, .006), [s * .048, .19, .462], [-.13, 0, 0]); fork.add('trim', rbox(.11, .03, .06, .012), [0, .27, .45]);
		fork.add('body', arc(.148, .036, from(30), from(120), far), S.front);
		tube(fork, 'trim', [-.26, 1.13, .305], [.26, 1.13, .305], .012); for (const s of [-1, 1]) tube(fork, 'rubber', [s * .265, 1.13, .305], [s * .155, 1.13, .305], .018);
		fork.add('blackPlastic', rbox(.075, .03, .085, .012), [0, 1.14, .315], [.35, 0, 0]);
		fork.add('headGlass', cyl(.02, .02, .012, far ? 6 : 14), [0, 1.03, .378], [PI / 2, 0, 0]); fork.add('blackPlastic', cyl(.026, .022, .045, far ? 6 : 14), [0, 1.03, .355], [PI / 2, 0, 0]);
		if (!far) { tube(fork, 'alu', [.14, 1.125, .335], [.22, 1.115, .35], .004); fork.add('chrome', new THREE.SphereGeometry(.02, 12, 6, 0, PI * 2, 0, PI / 2), [.1, 1.145, .31]); bent(fork, 'trim', [[.1, 1.12, .33], [.05, 1.06, .385], [.025, .85, .4], [.03, .5, .44]], .004); fork.add('white', box(.03, .16, .003), [0, .78, .4015], [-.13, 0, 0]); }
		for (const w of [wheel, wheelR]) { ring(w, 'rubber', .1, .025, 30, 1); w.add('alu', cyl(.078, .078, .034, far ? 8 : 22), [0, 0, 0], [0, 0, PI / 2]); w.add('trim', cyl(.04, .04, .05, far ? 6 : 16), [0, 0, 0], [0, 0, PI / 2]); if (!far) for (let i = 0; i < 6; i++) { const a = i / 6 * PI * 2; for (const s of [-1, 1]) w.add('chrome', cyl(.005, .005, .004, 6), [s * .018, Math.cos(a) * .06, Math.sin(a) * .06], [0, 0, PI / 2]); } }
	}
	const G = { body: body.build(), fork: fork.build(), wheelF: wheel.build(), wheelR: wheelR.build(), crank: crank.build(), pedal: pedal.build(), prop: prop.build() };
	if (far) { // everything in one piece per material: at this distance nothing needs to turn
		const all = new Parts(), put = (g, at) => { for (const k in g) all.add(k === 'body' || k === 'headGlass' || k === 'tail' ? k : k === 'chrome' || k === 'alu' || k === 'white' ? 'alu' : 'trim', g[k], at); };
		put(G.body, [0, 0, 0]); put(G.fork, [0, 0, 0]); put(G.wheelF, S.front); put(G.wheelR, S.rear); if (S.crank) put(G.crank, S.crank);
		return cache[key] = all.build();
	}
	return cache[key] = G;
}
const from = deg => deg * PI / 180;
// part of a mudguard over a wheel: a curved strip, angles measured from straight ahead, going up and back
function arc(r, half, a0, a1, far) {
	const n = far ? 6 : 20, P = [[-half, -.018], [-half * .6, 0], [half * .6, 0], [half, -.018]], pos = [], idx = [], uv = [];
	for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; for (const [x, d] of P) { pos.push(x, Math.sin(a) * (r + d), Math.cos(a) * (r + d)); uv.push(x, a); } }
	for (let i = 0; i < n; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j, b = a + 4; idx.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); // both faces
	const flat = g.toNonIndexed(); flat.computeVertexNormals(); return flat;
}

// ---------------------------------------------------------------- one vehicle
export function makeLight(type, color) {
	const V = MD.VEHICLES[type], kind = V.light, S = SPEC[kind], G = build(kind), m = MD.mats(), g = new THREE.Group(), body = new THREE.Group(), real = new THREE.Group();
	const bodyMat = MD.paint(color), head = m.headGlass.clone(), tail = m.tail.clone(), mat = k => k === 'body' ? bodyMat : k === 'headGlass' ? head : k === 'tail' ? tail : m[k];
	const parts = {}, put = (geos, to) => { for (const k in geos) { const o = new THREE.Mesh(geos[k], mat(k)); o.castShadow = o.receiveShadow = true; to.add(o); if (k === 'body' && to === real) parts.paint = o; } };
	g.add(body); body.add(real); put(G.body, real); const prop = new THREE.Group(); put(G.prop, prop); real.add(prop); // the stand, folded away while riding
	// steering axis > pivot (turned by the game) > level again > fork and wheel, as on the motorcycles (realbikes.js)
	const axis = new THREE.Group(), pivot = new THREE.Group(), level = new THREE.Group(), fork = new THREE.Group(), spinF = new THREE.Group(), [hy, hz] = S.head;
	axis.position.set(0, hy, hz); axis.rotation.x = -S.rake; level.rotation.x = S.rake; fork.position.set(0, -hy, -hz); spinF.position.set(...S.front);
	put(G.fork, fork); put(G.wheelF, spinF); fork.add(spinF); level.add(fork); pivot.add(level); axis.add(pivot); real.add(axis); parts.fork = fork;
	const back = new THREE.Group(), spinR = new THREE.Group(); back.position.set(...S.rear); put(G.wheelR, spinR); back.add(spinR); real.add(back);
	let crank = null; const pedals = [];
	if (S.crank) { crank = new THREE.Group(); crank.position.set(...S.crank); put(G.crank, crank); for (const s of [1, -1]) { const p = new THREE.Group(); p.position.set(s * .13, -s * S.arm, 0); put(G.pedal, p); crank.add(p); pedals.push(p); } real.add(crank); }
	const far = lazy(new THREE.Group()); far.visible = false; { const F = build(kind, true); for (const k in F) { const o = new THREE.Mesh(F[k], mat(k)); o.castShadow = true; o.receiveShadow = true; o.matrixAutoUpdate = false; far.add(o); if (k === 'body') parts.farPaint = o; } } body.add(far);
	const u = g.userData; Object.assign(u, {
		type: kind, V, body, head, tail, bodyMat, parts, paintRef: parts.paint, far, isFar: false, seat: [...S.hip], eye: S.eye, doorSide: 1, lights: { head: [], tail: [] },
		wheels: [{ pivot, spin: spinF, front: true }, { pivot: back, spin: spinR, front: false }],
		grips: S.grips, crankA: Math.random() * 6, lie: 0,
		lod(_, want) { if (u.isFar === want) return; u.isFar = want; far.visible = want; real.visible = !want; if (want) parts.farPaint.material = parts.paint.material; },
		// c: { vf, throttle, roll?, driver?, fallen? }: pedals, the lean on the stand, lying on its side
		move(c, dt) {
			if (crank) { if (c.throttle > 0 || c.vf < -.1) u.crankA += c.vf / .34 / 2.3 * dt; crank.rotation.x = u.crankA; for (const p of pedals) p.rotation.x = -u.crankA; }
			u.lie += ((c.fallen ? 1 : 0) - u.lie) * (1 - Math.exp(-dt * (c.fallen ? 9 : 20))); if (u.lie < .003) u.lie = 0;
			prop.visible = !c.driver; const stand = c.driver ? 0 : kind === 'kick' ? .1 : .13; // it leans to the left, onto the stand
			body.rotation.z = (c.roll || 0) * (1 - u.lie) - (stand * (1 - u.lie) + u.lie * 1.47);
			body.position.y = u.lie * (kind === 'kick' ? .06 : .05);
		},
	});
	return g;
}

// ---------------------------------------------------------------- the rider
// what assets.seated() needs to put a body on it, in the space of `body`. slot 1 is the one standing behind, holding on
export function ridePose(u, slot = 0) {
	const S = SPEC[u.V.light], [gx, gy, gz] = S.grips;
	if (u.V.light === 'bicycle') {
		const foot = s => { const a = u.crankA + (s < 0 ? PI : 0); return [s * .125, S.crank[1] - Math.cos(a) * S.arm + .1, S.crank[2] - Math.sin(a) * S.arm - .085]; };
		return { hip: S.hip, grips: [[gx, gy, gz], [-gx, gy, gz]], feet: [foot(1), foot(-1)], turning: true };
	}
	const y = .182 + .085;
	if (slot) return { hip: S.back, grips: [[.15, S.hip[1] + .13, S.hip[2] + .04], [-.15, S.hip[1] + .13, S.hip[2] + .04]], feet: [[.055, y, -.27], [-.055, y, -.34]], stand: true };
	return { hip: S.hip, grips: [[gx, gy, gz], [-gx, gy, gz]], feet: [[.035, y, .06], [-.035, y, -.17]], stand: true, turning: true };
}
