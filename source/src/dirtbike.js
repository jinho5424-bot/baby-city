// The dirt bike of the mountain race (motocross.js): our own design, no real make. makeVehicle() in models.js hands over here for V.dirt.
// +z is forward, +x the left side, the ground is y = 0. Steering as on the other motorcycles (realbikes.js): axis > pivot (turned by the
// game) > level again > fork and wheel. Everything hangs on userData.body, so it leans as one piece.
// Also here: the number boards, and the helmet that goes with it.
import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as MD from './models.js';
import { lazy } from './perf.js';
import { at, tint, join } from './xmaskit.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), PI = Math.PI, HEAD = [.98, .42], RAKE = .46, FRONT = [0, .345, .755], REAR = [0, .335, -.735];
const cache = {};

function build(far) {
	if (cache[far]) return cache[far];
	const { Parts, box, cyl } = MD.shapes, rbox = (w, h, l, r) => MD.shapes.rbox(w, h, l, r, far || Math.max(w, h, l) < .2 ? 1 : 2), body = new Parts(), fork = new Parts(), wF = new Parts(), wR = new Parts(), seg = far ? 5 : 12;
	const tube = (p, k, a, b, r, r2 = r) => { const A = new V3(...a), d = new V3(...b).sub(A), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize())); p.add(k, cyl(r2, r, l, seg), A.addScaledVector(d, l / 2).toArray(), [e.x, e.y, e.z]); };
	const bent = (p, k, pts, r, n = 28) => p.add(k, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new V3(...q))), far ? 8 : n, r, far ? 4 : 10, false));
	// a flat panel: its outline seen from the side [z, y], at x, bulging outwards in the middle
	const panel = (p, k, pts, x, thick = .012, bow = .018, lean = 0) => {
		const s = new THREE.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y)); s.closePath();
		const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: !far, bevelThickness: .004, bevelSize: .005, bevelSegments: 2 }), q = g.attributes.position; g.computeBoundingBox(); const b = g.boundingBox, mz = (b.min.x + b.max.x) / 2, my = (b.min.y + b.max.y) / 2, hz = (b.max.x - b.min.x) / 2, hy = (b.max.y - b.min.y) / 2, S = Math.sign(x);
		for (let i = 0; i < q.count; i++) { const z = q.getX(i), y = q.getY(i), t = q.getZ(i), u = (z - mz) / hz, v = (y - my) / hy; q.setXYZ(i, x + S * (t + bow * (1 - u * u) * (1 - v * v * .6) + lean * u), y, z); }
		if (S > 0) { /* looking along +x the outline runs the other way round */ const a = g.attributes.position.array; for (let i = 0; i < a.length; i += 9) for (let j = 0; j < 3; j++) { const t = a[i + 3 + j]; a[i + 3 + j] = a[i + 6 + j]; a[i + 6 + j] = t; } }
		g.computeVertexNormals(); p.add(k, g);
	};
	// a mudguard: a strip with turned-down edges through points [z, y, half width]
	const guard = (p, k, pts, drop = .03) => {
		const C = new THREE.CatmullRomCurve3(pts.map(([z, y, w]) => new V3(w, y, z))), n = far ? 6 : 18, X = [[-1, -drop], [-.72, -.004], [0, .008], [.72, -.004], [1, -drop]], pos = [], uv = [], idx = [];
		for (let i = 0; i <= n; i++) { const q = C.getPoint(i / n); for (const [a, d] of X) { pos.push(a * q.x, q.y + d, q.z); uv.push(a, i / n); } }
		for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const a = i * 5 + j, b = a + 5; idx.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); p.add(k, f);
	};
	// frame: two beams round the engine, a cradle under it, the subframe under the seat
	tube(body, 'alu', [0, .9, .44], [0, 1.02, .385], .036); for (const s of [-1, 1]) {
		bent(body, 'alu', [[s * .03, .95, .4], [s * .09, .84, .24], [s * .115, .66, -.02], [s * .105, .44, -.14]], .024, 20);
		bent(body, 'trim', [[s * .03, .9, .42], [s * .05, .62, .33], [s * .075, .3, .22], [s * .085, .26, -.02], [s * .1, .4, -.15]], .015, 22);
		tube(body, 'alu', [s * .08, .8, -.06], [s * .075, .88, -.56], .012); tube(body, 'alu', [s * .1, .55, -.14], [s * .075, .85, -.46], .011);
		// swinging arm
		tube(body, 'alu', [s * .09, .44, -.13], [s * .105, REAR[1], REAR[2]], .027, .02); if (!far) { body.add('alu', rbox(.022, .05, .1, .006), [s * .107, REAR[1], REAR[2] + .01]); body.add('chrome', cyl(.014, .014, .02, 10), [s * .12, REAR[1], REAR[2]], [0, 0, PI / 2]); }
		// footrests
		body.add('alu', rbox(.1, .018, .045, .005), [s * .2, .375, -.09]); if (!far) for (let i = 0; i < 4; i++) body.add('chrome', box(.006, .012, .04), [s * (.165 + i * .023), .387, -.09]);
	}
	body.add('alu', rbox(.17, .04, .05, .01), [0, .42, -.24]);
	// engine: crankcase, covers, leaning cylinder with fins, head
	body.add('undercarriage', rbox(.2, .22, .36, .04), [0, .41, .05]); for (const s of [-1, 1]) { body.add('alu', cyl(.075, .08, .03, far ? 10 : 24), [s * .11, .41, .1], [0, 0, PI / 2]); body.add('alu', cyl(.055, .06, .025, far ? 10 : 20), [s * .108, .42, -.05], [0, 0, PI / 2]); }
	const cy = (y, z) => [0, .5 + y * .97, .1 + y * .22 + z]; if (far) body.add('undercarriage', rbox(.14, .26, .16, .02), cy(.13, 0), [.22, 0, 0]); else { body.add('undercarriage', rbox(.12, .24, .13, .02), cy(.13, 0), [.22, 0, 0]); for (let i = 0; i < 7; i++) body.add('alu', rbox(.155, .007, .17, .003), cy(.05 + i * .024, 0), [.22, 0, 0]); body.add('alu', rbox(.13, .07, .15, .018), cy(.255, 0), [.22, 0, 0]); tube(body, 'trim', [.05, .78, .16], [.09, .86, .2], .008); }
	body.add('alu', rbox(.17, .012, .34, .005), [0, .262, .08]); body.add('alu', rbox(.15, .012, .16, .005), [0, .31, .29], [-.75, 0, 0]); // sump guard
	// exhaust: out of the front of the cylinder, round the right side, up to the silencer
	bent(body, 'chrome', [[-.02, .69, .22], [-.05, .66, .33], [-.1, .52, .31], [-.15, .5, .12], [-.145, .6, -.1], [-.14, .7, -.3]], .021, 34); tube(body, 'alu', [-.14, .69, -.28], [-.15, .8, -.72], .044, .05); tube(body, 'trim', [-.15, .8, -.72], [-.1503, .807, -.75], .05, .03); body.add('blackPlastic', rbox(.012, .075, .24, .005), [-.2, .735, -.44], [.24, 0, 0]);
	// shock absorber with its spring
	tube(body, 'chrome', [0, .46, -.2], [0, .8, -.16], .016); if (!far) { const P = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * PI * 14; P.push(new V3(Math.cos(a) * .04, .5 + i / 90 * .24, -.196 + i / 90 * .03 + Math.sin(a) * .04)); } body.add('tail2', new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), 110, .007, 5, false)); tube(body, 'alu', [0, .73, -.17], [0, .8, -.16], .044); }
	// chain and its wheel, left
	if (!far) { for (const y of [.055, -.055]) tube(body, 'trim', [.062, .42 + y * .7, -.06], [.062, REAR[1] + y * 1.5, REAR[2]], .006); wR.add('alu', new THREE.TorusGeometry(.083, .008, 4, 36), [.062, 0, 0], [0, PI / 2, 0]); for (let i = 0; i < 24; i++) { const a = i / 24 * PI * 2; wR.add('alu', box(.006, .016, .009), [.062, Math.cos(a) * .094, Math.sin(a) * .094], [a, 0, 0]); } }
	// tank, shrouds, side panels, seat, rear mudguard
	body.add('body', rbox(.2, .13, .32, .05), [0, .895, .17], [.1, 0, 0]); body.add('blackPlastic', cyl(.03, .034, .03, far ? 8 : 18), [0, .972, .2], [.1, 0, 0]); if (!far) bent(body, 'trim', [[0, .985, .2], [0, 1.03, .26], [0, 1.0, .36]], .006);
	for (const s of [-1, 1]) {
		if (!far) body.add('undercarriage', rbox(.05, .2, .13, .006), [s * .13, .74, .32], [.15, 0, 0]); // radiator
		panel(body, 'body', [[.47, .87], [.43, .7], [.32, .58], [.22, .64], [.02, .74], [-.1, .86], [.1, .93], [.3, .94]], s * .135, .01, .035, .03); panel(body, 'white', [[.38, .83], [.32, .66], [.22, .72], [.06, .82], [.2, .87]], s * .155, .004, .034, .024);
		panel(body, 'body', [[-.06, .83], [-.12, .64], [-.26, .6], [-.56, .78], [-.66, .89], [-.3, .87]], s * .1, .01, .03, -.008);
	}
	{ const C = new THREE.CatmullRomCurve3([[.3, .965, .055], [.1, .965, .07], [-.12, .935, .085], [-.4, .94, .082], [-.66, .965, .06]].map(([z, y, w]) => new V3(w, y, z))), n = far ? 6 : 22, m = far ? 4 : 10, pos = [], uv = [], idx = []; // the long flat seat
		for (let i = 0; i <= n; i++) { const q = C.getPoint(i / n); for (let j = 0; j <= m; j++) { const a = j / m * PI, k = Math.cos(a), e = Math.pow(Math.sin(a), .5); pos.push(-k * q.x, q.y - .075 + e * .075, q.z); uv.push(j / m, i / n); } } const M = m + 1; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * M + j, b = a + M; idx.push(a, a + 1, b, b, a + 1, b + 1); } for (const [o, f] of [[0, 1], [n * M, 0]]) for (let j = 1; j < m; j++) f ? idx.push(o, o + j + 1, o + j) : idx.push(o, o + j, o + j + 1);
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); const nn = g.attributes.normal; if (nn.getY(Math.floor(M / 2) + M * 2) < 0) { const I = g.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } g.computeVertexNormals(); } body.add('seat', g); }
	guard(body, 'body', [[-.5, .875, .1], [-.68, .9, .105], [-.9, .96, .095], [-1.07, 1.02, .07]]); body.add('tail', rbox(.07, .02, .012, .005), [0, .985, -1.035], [-.3, 0, 0]);
	if (!far) { bent(body, 'alu', [[.13, .4, -.02], [.18, .39, .06], [.18, .38, .14]], .007); bent(body, 'alu', [[-.13, .38, -.06], [-.18, .36, .04], [-.18, .36, .12]], .007); } // gear and brake pedals
	// fork: thick upper tubes, thin lower ones with guards, high mudguard, bars with a pad
	const on = (y, x = 0) => [x, y, FRONT[2] - (y - FRONT[1]) * Math.tan(RAKE) + .03 * Math.min(1, (y - FRONT[1]) / .2)];
	for (const s of [-1, 1]) {
		tube(fork, 'gold', on(.66, s * .1), on(1.06, s * .1), .029); tube(fork, 'chrome', on(.345, s * .1), on(.68, s * .1), .02); panel(fork, 'body', [[.79, .36], [.72, .36], [.6, .64], [.64, .68], [.69, .62]], s * .125, .008, .012);
		fork.add('alu', rbox(.045, .07, .06, .01), [s * .1, .35, .745]);
	}
	for (const y of [.86, 1.05]) fork.add('alu', rbox(.27, .034, .075, .014), on(y), [RAKE, 0, 0]); tube(fork, 'alu', on(1.05, .05), [.05, 1.12, .355], .014); tube(fork, 'alu', on(1.05, -.05), [-.05, 1.12, .355], .014);
	bent(fork, 'trim', [[.41, 1.2, .25], [.28, 1.205, .285], [.17, 1.185, .33], [.06, 1.125, .36], [-.06, 1.125, .36], [-.17, 1.185, .33], [-.28, 1.205, .285], [-.41, 1.2, .25]], .0135, 40);
	tube(fork, 'trim', [-.17, 1.188, .33], [.17, 1.188, .33], .009); fork.add('body', rbox(.2, .05, .055, .02), [0, 1.192, .332]);
	for (const s of [-1, 1]) { tube(fork, 'rubber', [s * .42, 1.2, .247], [s * .3, 1.204, .281], .019); if (!far) { tube(fork, 'alu', [s * .27, 1.2, .31], [s * .39, 1.19, .315], .006); fork.add('blackPlastic', rbox(.03, .03, .04, .008), [s * .262, 1.2, .3]); bent(fork, 'trim', [[s * .25, 1.19, .31], [s * .14, 1.12, .45], [s * .11, .9, .52], [s * .12, .42, .71]], .0045); } }
	guard(fork, 'body', [[.3, .74, .07], [.52, .79, .085], [.78, .8, .085], [1.0, .76, .06], [1.13, .715, .035]], .035); fork.add('white', rbox(.2, .2, .016, .04), [0, 1.04, .475], [-.3, 0, 0]);
	if (!far) fork.add('caliper', rbox(.035, .08, .05, .01), [.085, .42, .66]);
	// wheels: knobbly tyres
	for (const [w, R, T, half] of [[wF, .345, .048, .04], [wR, .335, .062, .055]]) {
		const r0 = R - T - .008, ring = (k, r, t, n, sx) => w.add(k, new THREE.TorusGeometry(r, t, far ? 5 : 10, far ? 16 : 48), [0, 0, 0], [0, PI / 2, 0], [1, 1, sx]); ring('rubber', r0, T, 0, 1); ring('gold', r0 - T * .86, .014, 0, 1.7);
		const n = far ? 0 : 34; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, b = a + PI / n; for (const [x, y, q] of [[-.3, R - .002, a], [.3, R - .002, a], [0, R + .001, b], [-.86, R - .018, b], [.86, R - .018, b]]) w.add('rubber', box(half * (Math.abs(x) > .5 ? .34 : .5), .016, .028), [x * half, Math.cos(q) * (y - .004), Math.sin(q) * (y - .004)], [q, 0, Math.abs(x) > .5 ? -Math.sign(x) * .6 : 0]); }
		w.add('alu', cyl(.032, .032, .11, far ? 6 : 18), [0, 0, 0], [0, 0, PI / 2]); for (const s of far ? [] : [-1, 1]) w.add('alu', cyl(.046, .046, .01, 20), [s * .045, 0, 0], [0, 0, PI / 2]);
		const k = far ? 6 : 32, l = r0 - T * .86; for (let i = 0; i < k; i++) { const a = i / k * PI * 2, s = i % 2 ? 1 : -1; w.add('chrome', cyl(far ? .004 : .0018, far ? .004 : .0018, l, 3, true), [s * .022, Math.cos(a) * l / 2, Math.sin(a) * l / 2], [a, 0, s * .12]); }
		if (!far) { w.add('disc', new THREE.RingGeometry(.075, w === wF ? .125 : .11, 30), [w === wF ? .066 : -.07, 0, 0], [0, PI / 2, 0]); w.add('disc', new THREE.RingGeometry(.075, w === wF ? .125 : .11, 30), [w === wF ? .066 : -.07, 0, 0], [0, -PI / 2, 0]); }
	}
	const G = { body: body.build(), fork: fork.build(), wF: wF.build(), wR: wR.build() };
	if (!far) { for (const p in G) for (const k in G[p]) G[p][k] = pack(G[p][k]); return cache[far] = G; }
	const all = new Parts(), put = (g, p) => { for (const k in g) all.add(k === 'body' ? 'body' : ['alu', 'chrome', 'white', 'gold'].includes(k) ? 'alu' : 'trim', g[k], p); }; // at this distance nothing has to turn
	put(G.body, [0, 0, 0]); put(G.fork, [0, 0, 0]); put(G.wF, FRONT); put(G.wR, REAR); const A = all.build(); for (const k in A) A[k] = pack(A[k]); return cache[far] = A;
}
// off the graphics card until the next bike is drawn
export function freeBikes() { for (const k in cache) { const G = cache[k]; for (const a in G) for (const g of G[a].isBufferGeometry ? [G[a]] : Object.values(G[a])) g.dispose(); } }
// corners shared and no picture coordinates, as no material here has a picture: a third of the memory
function pack(g) { g.deleteAttribute('uv'); return mergeVertices(g, 2e-4); }

let own = null; const more = () => own ||= { gold: new THREE.MeshStandardMaterial({ color: 0xc79a3a, metalness: .85, roughness: .32 }), tail2: new THREE.MeshStandardMaterial({ color: 0xd8b21a, metalness: .3, roughness: .4 }), seat: new THREE.MeshStandardMaterial({ color: 0x16181b, roughness: .95 }) };
export function makeDirt(type, color) {
	const V = MD.VEHICLES[type], G = build(false), m = { ...MD.mats(), ...more() }, g = new THREE.Group(), body = new THREE.Group(), real = new THREE.Group(), bodyMat = new THREE.MeshStandardMaterial({ color, roughness: .5, metalness: 0 }), head = m.headGlass.clone(), tail = m.tail.clone(), mat = k => k === 'body' ? bodyMat : k === 'tail' ? tail : m[k] || m.trim;
	const parts = {}, put = (geos, to) => { for (const k in geos) { const o = new THREE.Mesh(geos[k], mat(k)); o.castShadow = o.receiveShadow = true; to.add(o); if (k === 'body' && to === real) parts.paint = o; } };
	g.add(body); body.add(real); put(G.body, real);
	const axis = new THREE.Group(), pivot = new THREE.Group(), level = new THREE.Group(), fork = new THREE.Group(), spinF = new THREE.Group(), [hy, hz] = HEAD;
	axis.position.set(0, hy, hz); axis.rotation.x = -RAKE; level.rotation.x = RAKE; fork.position.set(0, -hy, -hz); spinF.position.set(...FRONT); put(G.fork, fork); put(G.wF, spinF); fork.add(spinF); level.add(fork); pivot.add(level); axis.add(pivot); real.add(axis); parts.fork = fork;
	const back = new THREE.Group(), spinR = new THREE.Group(); back.position.set(...REAR); put(G.wR, spinR); back.add(spinR); real.add(back);
	const far = lazy(new THREE.Group()); far.visible = false; { const F = build(true); for (const k in F) { const o = new THREE.Mesh(F[k], mat(k)); o.castShadow = o.receiveShadow = true; o.matrixAutoUpdate = false; far.add(o); if (k === 'body') parts.farPaint = o; } } body.add(far);
	const u = g.userData, B = { y: 0, v: 0, air: false }; Object.assign(u, {
		type: 'bike', V, body, head, tail, bodyMat, parts, paintRef: parts.paint, far, isFar: false, seat: [0, 1.15, -.2], eye: [0, 1.66, -.12], grips: [.345, 1.2, .265], doorSide: 1, lights: { head: [], tail: [] },
		wheels: [{ pivot, spin: spinF, front: true }, { pivot: back, spin: spinR, front: false }],
		lod(_, want) { if (u.isFar === want) return; u.isFar = want; far.visible = want; real.visible = !want; if (want) parts.farPaint.material = parts.paint.material; },
		// long soft springs: the body sinks when it lands and when it brakes; the rider stands up while it flies and over the rough
		move(c, dt) {
			if (dt > 0) { if (B.air && !c.aloft) B.v -= Math.min(2.2, .5 + Math.abs(c.lift?.fell || 3) * .25); B.air = !!c.aloft; B.v += (-B.y * 190 - B.v * 15) * Math.min(dt, .04); B.y = Math.max(-.13, Math.min(.06, B.y + B.v * Math.min(dt, .04))); const up = c.aloft ? 1 : B.y < -.03 ? .7 : 0; c.stance = (c.stance || 0) + (up - (c.stance || 0)) * (1 - Math.exp(-dt * 9)); }
			const d = c.aloft ? -.05 : 0; u.sag = (u.sag || 0) + (d - (u.sag || 0)) * (1 - Math.exp(-dt * 14)); body.position.y = B.y; spinF.position.y = FRONT[1] - B.y + u.sag; spinF.position.z = FRONT[2] + (B.y - u.sag) * -.45; back.position.y = REAR[1] - B.y + u.sag; if (!c.driver) body.rotation.z = (c.roll || 0) - .16;
		},
	}); return g;
}

// ---------------------------------------------------------------- number boards
const nums = new Map(); function numMat(n) {
	if (nums.has(n)) return nums.get(n); const k = document.createElement('canvas'); k.width = k.height = 64; const x = k.getContext('2d'); x.fillStyle = '#f4f5f2'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#14171a'; x.font = '900 50px "Arial Black", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(n, 32, 36, 58); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	const m = new THREE.MeshStandardMaterial({ map: t, roughness: .55, polygonOffset: true, polygonOffsetFactor: -2 }); nums.set(n, m); return m;
}
export function number(g, n) {
	const u = g.userData, m = numMat(n), q = new THREE.PlaneGeometry(1, 1), add = (to, x, y, z, w, h, rx, ry) => { const o = new THREE.Mesh(q, m); o.position.set(x, y, z); o.rotation.set(rx, ry, 0, 'YXZ'); o.scale.set(w, h, 1); to.add(o); };
	add(u.parts.fork, 0, 1.04, .487, .17, .17, -.3, 0); for (const s of [-1, 1]) add(u.parts.paint.parent, s * .146, .765, -.33, .2, .13, 0, s * PI / 2);
}
export function freeNumbers() { for (const m of nums.values()) { m.map.dispose(); m.dispose(); } nums.clear(); }

// ---------------------------------------------------------------- the helmet. Its middle is the middle of the head, it looks along +z; r: half the width of the head
let hat = null, hatMat = null;
export function makeHelmet(color, r = .1) {
	if (!hat) {
		const L = [], dark = '#101215', shell = new THREE.SphereGeometry(.132, 28, 20), p = shell.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); p.setXYZ(i, p.getX(i) * .93, y * 1.06 + .012, z * 1.1 - .008 - (y < 0 && z < 0 ? y * .1 : 0)); } shell.computeVertexNormals(); L.push(tint(shell, '#ffffff'));
		L.push(tint(at(new THREE.SphereGeometry(.1, 24, 12, 0, PI * 2, 0, PI), 0, .012, .052, 0, 0, 0, [1.0, .5, .98]), dark)); L.push(tint(at(new THREE.TorusGeometry(.082, .012, 8, 28), 0, .014, .122, .0, 0, 0, [1.1, .58, 1.6]), '#e9ecee')); // goggles in the opening
		const jaw = new THREE.TorusGeometry(.098, .034, 10, 26, PI), j = jaw.attributes.position; for (let i = 0; i < j.count; i++) { const y = j.getY(i); j.setXYZ(i, j.getX(i) * 1.02, j.getZ(i) * 1.1 - .082, y * 1.24 + .03); } const jf = jaw.toNonIndexed(), ja = jf.attributes.position.array; for (let i = 0; i < ja.length; i += 9) for (let k = 0; k < 3; k++) { const t = ja[i + 3 + k]; ja[i + 3 + k] = ja[i + 6 + k]; ja[i + 6 + k] = t; } jf.computeVertexNormals(); L.push(tint(jf, '#ffffff')); // chin bar
		for (const s of [-1, 0, 1]) L.push(tint(at(new THREE.BoxGeometry(.018, .03, .012), s * .028, -.08, .186), dark));
		const peak = new THREE.BoxGeometry(.19, .01, .13, 8, 1, 4), q = peak.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) / .095, z = q.getZ(i) / .13 + .5; q.setXYZ(i, q.getX(i) * (1 - z * .18), q.getY(i) + .112 + z * .038 - x * x * .03, .07 + z * .135 - x * x * .03); } peak.computeVertexNormals(); L.push(tint(peak, '#ffffff'));
		hat = join(L); const c = hat.attributes.color; hat.userData.mask = c; hatMat = new Map();
	}
	if (!hatMat.has(color)) hatMat.set(color, new THREE.MeshStandardMaterial({ color, vertexColors: true, roughness: .28, metalness: .05 })); const o = new THREE.Mesh(hat, hatMat.get(color)); o.castShadow = true; o.scale.setScalar(r / .1); return o;
}
