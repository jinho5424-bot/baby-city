// Fine details for the car models: assets/cars/<model>_fine.glb, joined to the full model by src/carfine.js.
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//   node tools/cars/fine.mjs [model ...]        (run in source/)
// Every part is our own shape, put on the model by rays: the dashboard is found from the driver's eye, the door card from the seat, the floor
// from below, and so on. What a model already has is listed in `has` and left alone.
import fs from 'fs';
import { THREE, SW, Kit, v3, box, rbox, cyl, rod, ring, disc, ann, tube, coil, boot, strokes, at, on, mul, between, car, write } from './finekit.mjs';
import { measure } from '../../src/cabin.js';
import { RIM, steerRim } from '../../src/steerwheel.js';
import { CARVE } from '../../src/steerwheel.js';

const INDEX = JSON.parse(fs.readFileSync('src/carindex.json'));
// drive: F front, R rear, A all, E electric. tyre: what stands on its side. crest: [x, y] of our sign on the nose and on the tail
const CARS = {
	hatch: { pipe: [.5], drive: 'F', tyre: 'EUNGAE 205/55 R17', has: 'pipe vents brakes', rear: 1, wiper: 1, flap: [-1, .18, .86], noseY: .8 },
	sedan: { drive: 'F', tyre: 'EUNGAE 195/65 R16', has: 'vents doors dash visor lever cups dome', rear: 1, flap: [-1, .1, .92], pipe: [-.5], nose: [0, .705], tail: [0, .935], fin: -1.15 },
	suv: { pipe: [-.55], drive: 'A', tyre: 'EUNGAE 225/60 R17', has: 'pipe brakes', rear: 1, flap: [-1, .12, 1], noseY: .98, tail: [0, .93] },
	minivan: { pipe: [-.5], drive: 'R', tyre: 'EUNGAE 185 R14C', has: 'brakes pipe', old: 1, mast: 1, sealed: 1, nose: [0, .98], tail: [0, 1.02] },
	retro: { cabin: [.76, .27, .82, -1.04, .5], pipe: [-.45], drive: 'F', tyre: 'EUNGAE 185/70 R14', has: 'pipe ', old: 1, flap: [-1, .1, .8], tail: [0, .78] },
	outdoor: { pipe: [.5], drive: 'A', tyre: 'EUNGAE 215/65 R16', has: 'pipe brakes jets', lugs: 1, rear: 1, flap: [-1, .1, 1], nose: [0, .83], tail: [0, .99] },
	citySuv: { drive: 'E', tyre: '', has: 'tread', rear: 0, wiper: 1, flap: [1, .12, .98], nose: [0, .8], tail: [0, 1.06] },
	coupeSuv: { pipe: [.55], drive: 'A', tyre: 'EUNGAE 245/50 R19', has: 'pipe ', rear: 1, flap: [-1, .12, 1], noseY: 1, tail: [0, 1.08] },
	bigSuv: { pipe: [-.55], drive: 'A', tyre: 'EUNGAE 285/45 R20', has: 'pipe brakes', rear: 1, flap: [-1, .12, 1.08], noseY: 1.05, tail: [0, 1.1] },
};
const LOG = process.env.LOG;

async function make(name) {
	const C = await car(name, INDEX), O = CARS[name], k = new Kit(), { I, M, mid, hit } = C, has = w => (O.has || '').split(' ').includes(w), miss = [];
	if (CARVE[name]) I.steer = CARVE[name].at;
	const dn = (x, y, z, m = 2, t) => hit(v3(x, y, z), v3(0, -1, 0), m, t), up = (x, y, z, m = 2, t) => hit(v3(x, y, z), v3(0, 1, 0), m, t), fw = (x, y, z, m = 2, t) => hit(v3(x, y, z), v3(0, 0, 1), m, t);
	const e = I.eye[1] > .5 ? [I.eye[0], I.eye[1], I.eye[2] - .06] : [I.steer[0], I.steer[1] + .3, I.steer[2] - .52], S = I.steer, E = v3(...e), side = Math.sign(S[0]), EX = Math.abs(E.x), door = I.door, L0 = I.size[0][2], L1 = I.size[1][2];
	// a part on the surface h: on the door if that is where the ray went, so that it opens with it
	const put = (h, g, sw, m, ao) => { if (h?.key?.startsWith('door')) k.add('door.trim', g, sw, new THREE.Matrix4().makeTranslation(-door[0], -door[1], -door[2]).multiply(m), ao); else k.add('body.trim', g, sw, m, ao); };
	const body = (g, sw, m, ao) => k.add('body.trim', g, sw, m, ao);
	const line = (a, b, r, sw, ao, n = 6) => { const q = between(a, b); body(rod(r, q.l, n), sw, q.m, ao); };
	// a thin line that lies on the skin: points [x, y, z] seen along d
	const seam = (pts, d, w, sw, tags = 'paint', closed = true, off = .0008) => {
		const H = pts.map(p => hit(v3(...p), v3(...d), 1.2, tags)); if (H.some(h => !h)) return null; const ds = H.map(h => h.d); if (Math.max(...ds) - Math.min(...ds) > .09) return null;
		const P = [], N = [], ix = []; const n = H.length; H.forEach((h, i) => { const a = H[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = H[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], t = b.p.clone().sub(a.p).normalize(), x = t.cross(h.n).normalize().multiplyScalar(w / 2); for (const s of [-1, 1]) { const q = h.p.clone().addScaledVector(h.n, off).addScaledVector(x, s); P.push(q.x, q.y, q.z); N.push(h.n.x, h.n.y, h.n.z); } });
		for (let i = 0; i < (closed ? n : n - 1); i++) { const a = i * 2, b = (i + 1) % n * 2; const A = v3(P[a * 3], P[a * 3 + 1], P[a * 3 + 2]), B = v3(P[b * 3], P[b * 3 + 1], P[b * 3 + 2]), D = v3(P[a * 3 + 3], P[a * 3 + 4], P[a * 3 + 5]); const f = B.sub(A).cross(D.sub(A)).dot(v3(N[a * 3], N[a * 3 + 1], N[a * 3 + 2])); f > 0 ? ix.push(a, b, a + 1, a + 1, b, b + 1) : ix.push(a, a + 1, b, a + 1, b + 1, b); }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setIndex(ix); put(H[0], g, sw, new THREE.Matrix4()); return H;
	};
	const crest = (m, s = 1, add = body) => { // our sign: a circle in a ring
		add(disc(.036 * s, 22), SW.gloss, mul(m, 0, 0, .0025 * s)); add(ring(.036 * s, .0042 * s, 24, 5), SW.chrome, mul(m, 0, 0, .002 * s)); add(ring(.014 * s, .0032 * s, 16, 4), SW.chrome, mul(m, 0, 0, .0035 * s));
	};
	const say = (w, ok) => { if (!ok) miss.push(w); return ok; };

	// a whole interior for a model that has none: floor, tunnel, seats, linings. c: [half width, floor, belt line, rear wall, front]
	function seat(x, y, z, w = .48, bench = 0) { // y: top of the cushion, z: where the back begins
		const b = (g, sw, m) => body(g, sw, m, .95), back = at(x, y + .02, z, -.2, 0, 0), cu = bench ? SW.cloth : SW.cloth;
		b(rbox(w, .15, .46, .05), SW.soft, at(x, y - .07, z + .24, -.06)); for (let i = 0; i < 5; i++) b(rbox((w - .17) / 5 - .004, .02, .4, .006), cu, at(x + (i - 2) * (w - .17) / 5, y + .008, z + .25, -.06)); for (const s of [-1, 1]) b(rbox(.065, .055, .44, .02), SW.soft, at(x + s * (w / 2 - .045), y + .01, z + .24, -.06));
		b(rbox(w - .02, .56, .11, .05), SW.soft, mul(back, 0, .28, -.05)); for (let i = 0; i < 5; i++) b(rbox((w - .19) / 5 - .004, .44, .018, .006), cu, mul(back, (i - 2) * (w - .19) / 5, .27, .01)); for (const s of [-1, 1]) b(rbox(.06, .46, .06, .02), SW.soft, mul(back, s * (w / 2 - .05), .25, .012));
		if (!bench) { b(rbox(.24, .16, .08, .03), SW.soft, mul(back, 0, .67, -.03)); for (const s of [-1, 1]) { b(rod(.006, .09, 8), SW.chrome, mul(back, s * .06, .585, -.04, Math.PI / 2)); b(box(.03, .025, .5), SW.steel, at(x + s * .17, y - .17, z + .25)); } b(rod(.022, .02, 14), SW.black, mul(back, -Math.sign(x) * -(w / 2 - .005), .03, -.03, 0, Math.PI / 2)); }
	}
	function cabin([w, fy, belt, z0, z1]) {
		body(box(w * 2, .012, z1 - z0 + .3), SW.carpet, at(0, fy, (z0 + z1) / 2 + .15)); body(rbox(.24, .2, z1 - z0 - .1, .05), SW.carpet, at(0, fy + .07, (z0 + z1) / 2)); body(box(w * 2, .55, .012), SW.carpet, at(0, fy + .24, z1 + .2)); body(box(w * 2, belt - fy, .012), SW.carpet, at(0, (belt + fy) / 2, z0)); 
		for (const s of [-1, 1]) for (const [a, b, dr] of [[E.z - .28, z1, s === side], [z0, E.z - .28, false]]) { const h = { key: dr ? 'door' : 'body' }, m = at(s * w, (belt + fy) / 2, (a + b) / 2, 0, -s * Math.PI / 2, 0); put(h, rbox(b - a, belt - fy, .02, .01), SW.soft, m); put(h, rbox(b - a - .1, .16, .01, .02), SW.cloth, mul(m, 0, .09, .012)); put(h, box(b - a, .004, .004), SW.chrome, mul(m, 0, .19, .012)); }
		body(rbox(w * 2 - .02, .26, .2, .05), SW.soft, at(0, belt - .13, z1 - .07)); body(rbox(.26, .3, .22, .03), SW.soft, at(0, belt - .3, z1 - .1, .1)); body(rbox(.2, .13, .3, .03), SW.soft, at(0, fy + .2, E.z + .2));
		for (const s of [-1, 1]) seat(s * EX, E.y - .6, E.z - .16); for (const s of [-1, 1]) seat(s * (w / 2 - .02), E.y - .62, z0 + .16, w - .06, 1);
	}
	// ================================================================ inside
	if (O.cabin) { cabin(O.cabin); C.grow(k); }
	const floorY = Math.min(...[-.1, 0, .08, .16, .24, .32].map(q => dn(side * EX, S[1] - .22, S[2] + q, 1.2, 'trim')?.p.y ?? 9)), tilt = RIM[name]?.[0] ?? steerRim(geoOf(M['steer.trim'] || carved(M['body.trim'], CARVE[name]))).tilt;
	const ax = v3(0, -Math.sin(tilt), Math.cos(tilt)), ay = v3(0, Math.cos(tilt), Math.sin(tilt)); // along the column, and up in the plane of the rim
	const face = (x, lo = .5) => { for (let y = E.y - .04; y > E.y - .6; y -= .008) { const h = fw(x, y, E.z + .12, 1.5, 'trim'); if (h && h.n.z < -lo && h.p.z > S[2] - .12 && h.p.z < S[2] + .8) return h; } return null; };
	const C3 = measure(name, geos(mid), { ...I, steer: S });
	if (C3?.cl) { // the instruments; while you sit in the car the lit ones of cabin.js stand 2 mm in front of them
		const o = new THREE.Object3D(); o.position.copy(C3.cl.p); o.lookAt(C3.cl.eye); o.updateMatrix(); const m = o.matrix, z = -.0026;
		if (!has('dash')) {
			body(rbox(.25, .1, .004, .03), SW.gloss, mul(m, 0, 0, z - .002));
			for (const [x, n, a] of [[-.073, 13, .9], [.073, 9, 2.4]]) {
				body(ring(.0385, .0016, 30, 4), SW.chrome, mul(m, x, 0, z + .0006)); const r0 = .035;
				for (let i = 0; i < n; i++) { const t = Math.PI * 1.25 - i / (n - 1) * Math.PI * 1.5; body(new THREE.PlaneGeometry(i % 2 ? .005 : .008, .0013), n === 9 && i > 6 ? SW.red : SW.white, mul(m, x + Math.cos(t) * (r0 - .005), Math.sin(t) * (r0 - .005), z + .0006, 0, 0, t)); }
				const t = Math.PI * 1.25; body(new THREE.PlaneGeometry(.03, .0016), SW.red, mul(m, x + Math.cos(t) * .013, Math.sin(t) * .013, z + .001, 0, 0, t)); body(disc(.005, 14), SW.black, mul(m, x, 0, z + .0014));
			}
			for (let i = 0; i < 3; i++) body(new THREE.PlaneGeometry(.03 - i * .006, .0018), SW.white, mul(m, 0, .018 - i * .012, z + .0006)); body(new THREE.PlaneGeometry(.034, .003), SW.amber, mul(m, 0, -.026, z + .0006));
			const sh = new THREE.Shape(); sh.absellipse(0, 0, .142, .066, 0, Math.PI, false); sh.lineTo(-.132, 0); sh.absellipse(0, 0, .132, .057, Math.PI, 0, true); const hd = new THREE.ExtrudeGeometry(sh, { depth: .034, bevelEnabled: false, curveSegments: 14 }); body(hd, SW.soft, mul(m, 0, -.008, -.02)); // the hood over them
		}
	} else say('cluster', false);
	k.mark('cluster');
	if (C3?.sc && !has('dash')) { // centre screen: a frame, and the climate panel below it
		const o = new THREE.Object3D(); o.position.copy(C3.sc.p); o.lookAt(C3.sc.eye); o.updateMatrix(); const m = o.matrix, W = .2, H = .117;
		body(rbox(W + .012, H + .012, .012, .008), SW.gloss, mul(m, 0, 0, -.0085)); for (const s of [-1, 1]) { body(box(.004, H + .004, .006), SW.alu, mul(m, s * (W / 2 + .003), 0, 0)); body(box(W + .01, .004, .006), SW.black, mul(m, 0, s * (H / 2 + .002), 0)); }
		const q = mul(m, 0, -H / 2 - .03, -.002); body(rbox(W + .012, .042, .016, .006), SW.black, mul(q, 0, 0, -.004));
		for (const s of [-1, 1]) { body(rod(.0155, .02, 24), SW.black, mul(q, s * .082, 0, .008)); body(ring(.0155, .0014, 24, 5), SW.chrome, mul(q, s * .082, 0, .017)); body(box(.0016, .008, .001), SW.lit, mul(q, s * .082, .008, .0185)); }
		for (let i = 0; i < 6; i++) { const x = -.05 + i * .02; body(rbox(.0165, .013, .006, .002), SW.soft, mul(q, x, .008, .005)); body(rbox(.0165, .013, .006, .002), SW.soft, mul(q, x, -.009, .005)); body(new THREE.PlaneGeometry(.007, .0012), SW.lit, mul(q, x, .008, .0084)); body(new THREE.PlaneGeometry(.0045, .0012), i === 2 ? SW.amber : SW.lit, mul(q, x, -.009, .0084)); }
		const tri = new THREE.Shape(); tri.moveTo(-.007, -.005); tri.lineTo(.007, -.005); tri.lineTo(0, .007); body(new THREE.ShapeGeometry(tri), SW.red, mul(m, 0, H / 2 + .0105, .0005)); // hazard lights
	}
	k.mark('screen');
	const wallAt = (k1, y, z, from = EX + .2) => { let h = null; for (const q of [from, from + .06, from + .12, .5]) { h = hit(v3(k1 * q, y, z), v3(k1, 0, 0), .6, 'trim'); if (h && h.d > .012) return h; } return null; };
	const vent = (h, w, H) => { const m = on(h.p, h.n, v3(0, 1, 0), .001); body(rbox(w, H, .01, H * .3), SW.black, mul(m, 0, 0, .001)); body(rbox(w - .012, H - .012, .004, H * .2), SW.groove, mul(m, 0, 0, .0052)); for (let i = 0; i < 4; i++) body(box(w - .016, .0022, .01), SW.soft, mul(m, 0, (i - 1.5) * (H - .016) / 4, .007, .35)); for (const x of [-.25, 0, .25]) body(box(.0016, H - .014, .003), SW.soft, mul(m, x * w, 0, .0085)); body(rbox(.012, .008, .007, .002), SW.chrome, mul(m, 0, 0, .0125)); for (const s of [-1, 1]) body(box(w * .84, .0014, .002), SW.chrome, mul(m, 0, s * (H / 2 - .003), .0065)); };
	if (!has('vents')) {
		const w0 = wallAt(-side, E.y - .36, S[2] + .05); const X = Math.min(.66, (w0 ? Math.abs(w0.p.x) : .72) - .11);
		for (const x of [X, -X]) { const f = face(x), h = f && fw(x, f.p.y - .045, E.z + .12, 1.5, 'trim'); if (say('vent ' + x.toFixed(2), h && h.n.z < -.45)) vent(h, .115, .06); }
	}
	k.mark('vents');
	{ // the lid of the glove box, and a light line across the passenger's side
		const x = -side * (EX + .01), f = face(x), h = f && fw(x, f.p.y - .15, E.z + .1, 1.6, 'trim');
		if (!has('dash') && say('glove', h && h.n.z < -.4)) { const m = on(h.p, h.n, v3(0, 1, 0), .001), w = .36, H = .13; for (const s of [-1, 1]) { body(box(w, .003, .002), SW.groove, mul(m, 0, s * H / 2, 0)); body(box(.003, H, .002), SW.groove, mul(m, s * w / 2, 0, 0)); } body(rbox(.075, .016, .01, .005), SW.chrome, mul(m, 0, H / 2 - .018, .002)); }
	}
	k.mark('glove');
	{ // stalks either side of the column
		const c = v3(...S).addScaledVector(ax, .055); if (!has('stalks')) for (const s of [-1, 1]) { const a = c.clone().add(v3(s * .03, 0, 0)), b = c.clone().add(v3(s * .165, .004, 0)).addScaledVector(ay, .018).addScaledVector(ax, -.016); const q = between(a, b); body(cyl(.0062, .0078, q.l, 10).rotateX(Math.PI / 2), SW.black, q.m); const t = b.clone().sub(a).normalize(), m = new THREE.Matrix4().compose(b, new THREE.Quaternion().setFromUnitVectors(v3(0, 0, 1), t), v3(1, 1, 1)); body(rod(.0092, .026, 12), SW.soft, m); body(ring(.0092, .0009, 14, 4), SW.chrome, mul(m, 0, 0, -.0135)); body(ring(.0092, .0008, 14, 4), SW.lit, mul(m, 0, 0, .006)); }
		const kx = S[0] - .19, h = fw(kx, S[1] - .02, E.z + .12, 1.4, 'trim'); if (!has('dash') && h && h.n.z < -.4) { const m = on(h.p, h.n, v3(0, 1, 0), .002); if (O.old) { body(rod(.014, .012, 20), SW.steel, m); body(rbox(.003, .012, .03, .001), SW.steel, mul(m, 0, 0, .02)); body(rbox(.022, .026, .004, .006), SW.black, mul(m, 0, 0, .042, 0, Math.PI / 2)); } else { body(rod(.017, .008, 24), SW.gloss, m); body(ring(.0172, .0018, 28, 6), SW.chrome, mul(m, 0, 0, .003)); body(ann(.005, .0066, 16, Math.PI * .7, Math.PI * 1.6), SW.lit, mul(m, 0, 0, .0045)); body(new THREE.PlaneGeometry(.0014, .006), SW.lit, mul(m, 0, .006, .0045)); } }
	}
	k.mark('stalks');
	// pedals and mats
	{
		const px = side * EX, wall = fw(px, floorY + .2, S[2] - .02, 1.2, 'trim'), z = Math.min(S[2] + .36, (wall ? wall.p.z : 9) - .09), y = floorY;
		const pad = (x, w, H, yy, lean) => { const m = at(x, yy, z, lean, Math.PI, 0); body(rbox(w, H, .01, .008), SW.rubber, m); for (let i = 0; i < 4; i++) body(box(w * .8, .0028, .003), SW.steel, mul(m, 0, (i - 1.5) * H / 5, .006)); };
		if (!has('pedals')) { pad(px - .005, .075, .05, y + .14, -.5); line(v3(px - .005, y + .15, z + .012), v3(px + .005, y + .34, z + .07), .006, SW.iron); const m = at(px - .125, y + .075, z + .015, -.62, Math.PI, 0); body(rbox(.046, .13, .012, .008), SW.rubber, m); for (let i = 0; i < 7; i++) body(box(.036, .0028, .003), SW.steel, mul(m, 0, (i - 3) * .016, .007)); body(rbox(.07, .2, .02, .01), SW.black, at(px + .2, y + .09, z + .01, -.75, Math.PI, 0)); for (let i = 0; i < 5; i++) body(box(.056, .003, .003), SW.soft, mul(at(px + .2, y + .09, z + .01, -.75, Math.PI, 0), 0, (i - 2) * .032, .011)); }
		for (const s of [-1, 1]) { let run = [], best = []; for (let q = -.34; q < .6; q += .02) { const h = dn(s * EX, S[1] - .22, S[2] + q, 1.2, 'trim'); if (h && Math.abs(h.p.y - floorY) < .03) run.push(h.p.z); else run = []; if (run.length > best.length) best = run; }
			if (!say('mat', best.length > 7)) continue; const l = Math.min(.5, best[best.length - 1] - best[0] - .02), m = at(s * EX, floorY + .005, (best[0] + best[best.length - 1]) / 2, -Math.PI / 2, 0, 0); body(rbox(.36, l, .008, .04), SW.carpet, m); for (const q of [-1, 1]) body(box(.006, l - .08, .003), SW.soft, mul(m, q * .176, 0, .004)); for (let i = 0; i < 7; i++) body(box(.2, .006, .004), SW.rubber, mul(m, 0, (i - 3) * l / 9, .005)); }
	}
	k.mark('pedals');
	// the middle: selector, cups, brake switch
	{
		const top = z => dn(0, S[1] - .06, z, 1, 'trim'), a = top(S[2] - .1), b = top(E.z + .12);
		if (!has('lever') && say('lever', a && a.p.y > floorY + .09 && a.n.y > .6)) { const m = on(a.p, a.n, v3(0, 0, 1), .002); body(rbox(.078, .13, .008, .012), SW.gloss, m); body(box(.014, .09, .002), SW.groove, mul(m, 0, 0, .004)); for (let i = 0; i < 4; i++) body(new THREE.PlaneGeometry(.006, .0016), i ? SW.lit : SW.red, mul(m, .022, .03 - i * .02, .0045)); for (const s of [-1, 1]) body(box(.0022, .118, .003), SW.chrome, mul(m, s * .036, 0, .004));
			body(cyl(.006, .0085, .075, 12).rotateX(Math.PI / 2), SW.chrome, mul(m, 0, .01, .04, -.12)); const kn = new THREE.SphereGeometry(.021, 12, 8); body(kn, SW.black, mul(m, 0, .014, .085, 0, 0, 0, [.95, 1.3, 1.1])); body(ring(.0125, .0016, 18, 5), SW.chrome, mul(m, 0, .012, .066)); body(rbox(.02, .014, .006, .003), SW.soft, mul(m, .03, -.085, .003)); body(new THREE.PlaneGeometry(.007, .0016), SW.red, mul(m, .03, -.085, .0066)); }
		if (!has('cups') && say('cups', b && b.p.y > floorY + .09 && b.n.y > .6)) for (const q of [.045, -.045]) { const h = top(E.z + .12 + q); if (!h || h.n.y < .6) continue; const m = on(h.p, h.n, v3(0, 0, 1), .0015); body(disc(.036, 28), SW.groove, m); body(ring(.037, .0032, 24, 5), SW.chrome, mul(m, 0, 0, .001)); body(ann(.02, .024, 24), SW.soft, mul(m, 0, 0, .0006)); for (let i = 0; i < 3; i++) { const t = i * 2.094; body(rbox(.012, .007, .004, .002), SW.rubber, mul(m, Math.cos(t) * .031, Math.sin(t) * .031, .002, 0, 0, t)); } }
	}
	k.mark('middle');
	// seat belts
	for (const s of [-1, 1]) {
		let P = null; const probe = (y, z) => { const h = hit(v3(s * (EX + .1), y, z), v3(s, 0, 0), .8, 'trim paint glass'); return h && Math.abs(h.p.x) > EX + .2 && Math.abs(h.n.x) > .4 ? h : null; };
		for (const y of [E.y - .06, E.y - .14, E.y - .22, E.y - .3]) { for (let z = E.z - .16; z > E.z - .62 && !P; z -= .03) { const h = probe(y, z), g = probe(y, z - .03); if (h && g && h.tag !== 'glass' && g.tag !== 'glass' && h.key.startsWith('body')) P = { y, z: z - .015 }; } if (P) break; }
		if (!say('belt', P)) continue; const pts = []; for (let y = P.y; y > floorY + .16; y -= .09) { const h = probe(y, P.z), x = h ? Math.abs(h.p.x) - .012 : 9; pts.push(v3(x, y, P.z)); } while (pts.length && pts[pts.length - 1].x > 2) pts.pop(); if (pts.length < 3) { say('belt', false); continue; }
		for (let i = pts.length - 1; i >= 0; i--) { if (pts[i].x > 2) pts[i].x = pts[i + 1].x; } for (const q of pts) q.x *= s;
		for (let i = 1; i < pts.length; i++) { if (Math.abs(pts[i].x - pts[i - 1].x) > .05) pts[i].x = pts[i - 1].x + Math.sign(pts[i].x - pts[i - 1].x) * .05; const a = pts[i - 1], b = pts[i], d = Math.atan2(b.x - a.x, a.y - b.y); body(box(.0018, a.distanceTo(b) + .002, .046), SW.belt, at((a.x + b.x) / 2, (a.y + b.y) / 2, P.z, 0, 0, d)); for (const q of [-.019, .019]) body(box(.0024, a.distanceTo(b), .0016), SW.soft, at((a.x + b.x) / 2, (a.y + b.y) / 2, P.z + q, 0, 0, d)); }
		const m = at(pts[0].x, pts[0].y + .012, P.z, 0, s * -Math.PI / 2, 0); body(rbox(.07, .036, .009, .012), SW.black, m); body(box(.054, .007, .0094), SW.groove, mul(m, 0, -.006, 0)); body(rod(.008, .012, 12), SW.chrome, mul(m, 0, .01, .002)); const t = pts[Math.min(3, pts.length - 1)]; const q = at(t.x - s * .004, t.y, P.z, 0, s * -Math.PI / 2, 0); body(rbox(.05, .06, .0032, .01), SW.chrome, q); body(rbox(.052, .024, .008, .006), SW.black, mul(q, 0, .02, 0));
		const c = dn(s * (EX - .15), E.y - .3, E.z + .02, .9, 'trim'); if (c && c.n.y > .5) { const b = at(s * (EX - .235), c.p.y + .0, E.z - .03, .25, s * .12, 0); body(box(.012, .12, .018), SW.black, mul(b, 0, -.05, 0)); body(rbox(.026, .055, .034, .006), SW.black, b); body(rbox(.02, .004, .016, .002), SW.red, mul(b, 0, .028, .006)); }
	}
	k.mark('belts');
	// overhead
	for (const s of [-1, 1]) if (!has('visor')) { const h = up(s * EX, E.y, E.z + .3, .6, 'trim paint glass'); if (!say('visor', h && h.tag !== 'glass' && h.n.y < -.5)) continue; const m = on(h.p, h.n, v3(0, 0, 1), .014); body(rbox(.33, .125, .016, .03), SW.beige, m); body(rod(.0045, .36, 8), SW.black, mul(m, 0, .058, .001, 0, Math.PI / 2)); body(rbox(.13, .06, .004, .008), SW.soft, mul(m, 0, -.006, .009)); body(box(.05, .0022, .002), SW.groove, mul(m, 0, -.03, .0115)); body(rbox(.07, .016, .0016, .002), SW.white, mul(m, -s * .11, .03, .0086)); }
	{ const h = up(0, E.y, E.z + .2, .6, 'trim paint glass'); if (!has('dome') && say('dome', h && h.tag !== 'glass' && h.n.y < -.5)) { const m = on(h.p, h.n, v3(0, 0, 1), .004); body(rbox(.15, .085, .018, .016), SW.beige, m); for (const s of [-1, 1]) { body(rbox(.045, .036, .004, .006), SW.white, mul(m, s * .04, .012, .0095)); body(rbox(.018, .012, .006, .003), SW.soft, mul(m, s * .04, -.026, .01)); } body(rbox(.02, .012, .006, .003), SW.soft, mul(m, 0, -.026, .01)); } }
	for (const [s, z] of [[-side, E.z + .06], ...(O.rear || O.old ? [[1, E.z - .8], [-1, E.z - .8]] : [])]) { const h = hit(v3(s * .3, E.y + .0, z), v3(s * 1, .52, 0), .9, 'trim paint'); if (!h || h.n.y > -.05 || h.key.startsWith('door')) { say('grab', false); continue; } const m = on(h.p, h.n, v3(0, 1, 0), 0); body(tube([[-.1, 0, 0], [-.088, 0, .026], [0, -.002, .034], [.088, 0, .026], [.1, 0, 0]], .0075, 8, 3), SW.beige, m); for (const q of [-.1, .1]) body(rbox(.026, .03, .008, .006), SW.beige, mul(m, q, 0, .002)); }
	k.mark('overhead');
	// door cards
	const CARD = [[1, 0], [-1, 0], ...(O.rear ? [[1, 1], [-1, 1]] : [])];
	if (!has('doors')) for (const [s, back] of CARD) {
		const z0 = back ? E.z - .62 : S[2] - .12, y0 = E.y, drv = s === side && !back;
		{ const h = wallAt(s, y0 - .46, z0 - .1); if (say('armrest', h && Math.abs(h.n.x) > .6)) { const m = on(h.p, v3(-s, 0, 0), v3(0, 1, 0), .02), p = (g, sw, ...a) => put(h, g, sw, mul(m, ...a)); p(rbox(.34, .05, .052, .014), SW.soft, 0, 0, 0); p(rbox(.19, .006, .046, .003), SW.black, -s * -.06, .026, .0); p(rbox(.085, .012, .03, .005), SW.groove, s * .1, .0255, -.002); const n = drv ? 4 : 1; for (let i = 0; i < n; i++) { p(rbox(.017, .007, .012, .002), SW.gloss, s * -.04 + (i >> 1) * -s * .022, .031, (i % 2 ? -.009 : .009)); p(box(.006, .0008, .0016), SW.lit, s * -.04 + (i >> 1) * -s * .022, .0349, (i % 2 ? -.009 : .009)); } p(box(.33, .0016, .002), SW.chrome, 0, .012, .026); } }
		{ const h = wallAt(s, y0 - .36, z0 + .02); if (say('handle', h && Math.abs(h.n.x) > .6)) { const m = on(h.p, h.n, v3(0, 1, 0), .001), p = (g, sw, ...a) => put(h, g, sw, mul(m, ...a)); p(rbox(.12, .044, .006, .018), SW.black, 0, 0, 0); p(rbox(.104, .03, .002, .013), SW.groove, 0, 0, .0032); p(rbox(.08, .014, .01, .006), SW.chrome, -s * .006, 0, .011); p(rbox(.014, .02, .008, .004), SW.soft, s * .046, 0, .008); } }
		if (!back) { const h = wallAt(s, Math.min(floorY + .25, E.y - .62), S[2] + .0, EX + .18); if (say('speaker', h && Math.abs(h.n.x) > .6)) { const m = on(h.p, h.n, v3(0, 1, 0), .0025), p = (g, sw, ...a) => put(h, g, sw, mul(m, ...a)); p(rod(.082, .008, 32), SW.black, 0, 0, 0); p(ring(.0815, .0018, 28, 4), SW.chrome, 0, 0, .004); for (let i = 0; i < 6; i++) p(ann(.012 + i * .011, .0175 + i * .011, 20), SW.groove, 0, 0, .0045); p(rbox(.02, .008, .002, .002), SW.alu, 0, -.062, .005); } }
		{ const h = wallAt(s, floorY + .15, z0 - .24, EX + .18); if (say('pocket', h && Math.abs(h.n.x) > .6)) { const m = on(h.p, v3(-s, 0, 0), v3(0, 1, 0), .018), p = (g, sw, ...a) => put(h, g, sw, mul(m, ...a)); p(rbox(.3, .085, .034, .012), SW.soft, 0, 0, 0); p(rbox(.28, .004, .024, .002), SW.groove, 0, .0418, 0); p(box(.29, .0016, .002), SW.chrome, 0, .03, .0175); p(rbox(.03, .012, .002, .002), SW.red, s * -.13, -.03, .0175); } }
	}

	k.mark('cards');
	// ================================================================ the steering wheel (its own space: the hub is the origin)
	if (M['steer.trim'] || CARVE[name]) {
		const g = geoOf(M['steer.trim'] || carved(M['body.trim'], CARVE[name])), mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), R = new THREE.Raycaster(), r = RIM[name] || [tilt, 0, 0], c = v3(0, r[1], r[2]);
		const front = (x, y) => { const o = c.clone().add(v3(x, 0, 0)).addScaledVector(ay, y).addScaledVector(ax, -.3); R.set(o, ax); const h = R.intersectObject(mesh)[0]; return h && h.distance < .36 ? on(h.point, ax.clone().negate(), ay, 0) : null; };
		const p = (m, g1, sw, ...a) => k.add('steer.trim', g1, sw, mul(m, ...a));
		const mc = front(0, 0); if (mc && !O.old) crest(mc, .62, (g1, sw, m) => k.add('steer.trim', g1, sw, m)); else if (mc) { p(mc, ring(.03, .002, 24, 5), SW.chrome, 0, 0, .002); crest(mc, .5, (g1, sw, m) => k.add('steer.trim', g1, sw, m)); }
		if (!O.old && !has('keys')) for (const s of [-1, 1]) { let m = null, x = 0; for (x of [.085, .095, .075, .105]) if ((m = front(s * x, 0))) break; if (!say('keys', m)) continue; p(m, rbox(.032, .034, .005, .008), SW.gloss, 0, 0, .001); p(m, rod(.0085, .005, 18), SW.soft, 0, 0, .004); p(m, ring(.0088, .0008, 18, 4), SW.chrome, 0, 0, .0062); for (const [a, b] of [[0, .012], [0, -.012], [.0115, 0], [-.0115, 0]]) p(m, new THREE.PlaneGeometry(a ? .0012 : .004, a ? .004 : .0012), SW.lit, a, b, .0042); }
	}

	k.mark('steer');
	// ================================================================ outside
	const W2 = Math.max(Math.abs(I.size[0][0]), I.size[1][0]) + .3;
	for (const [key, s] of [['plateF', 1], ['plateR', -1]]) { const q = I[key]; if (!q) continue; const m = at(q[0], q[1], q[2] + s * .02, 0, s > 0 ? 0 : Math.PI, 0); for (const t of [-1, 1]) { body(box(.536, .007, .009), SW.black, mul(m, 0, t * .0585, 0)); body(box(.007, .124, .009), SW.black, mul(m, t * .2645, 0, 0)); body(rod(.0065, .006, 6), SW.chrome, mul(m, t * .17, .043, .002)); body(rod(.0095, .0022, 8), SW.steel, mul(m, t * .17, .043, .0006)); } }
	const back = (x, y, tags = 'paint trim') => hit(v3(x, y, L0 - .4), v3(0, 0, 1), 1.6, tags), nose = (x, y, tags = 'paint trim') => hit(v3(x, y, L1 + .4), v3(0, 0, -1), 1.6, tags);
	const PR = I.plateR, PF = I.plateF;
	for (const s of [-1, 1]) { const h = back(s * .13, PR[1] + .078); if (h && Math.abs(h.p.z - PR[2]) < .16) { const m = at(h.p.x, h.p.y, h.p.z - .01, 0, Math.PI, 0); body(rbox(.05, .014, .022, .004), SW.black, m); body(rbox(.036, .004, .014, .002), SW.white, mul(m, 0, -.0075, .002)); } }
	{ const h = back(0, PR[1] + .086); if (!O.old && h) { const m = at(h.p.x, h.p.y, h.p.z - .008, 0, Math.PI, 0); body(rbox(.026, .02, .02, .006), SW.black, m); body(rod(.0062, .006, 12), SW.gloss, mul(m, 0, 0, .011, .25)); body(ring(.0064, .0009, 16, 4), SW.chrome, mul(m, 0, 0, .0138, .25)); } }
	if (!O.old) for (const [f, xs, ys] of [[nose, [-.62, -.26, .26, .62], [PF[1] + .1, PF[1] + .14, PF[1] + .03]], [back, [-.6, -.24, .24, .6], [.52, .56, .48, .6]]]) for (const x of xs) for (const y of ys) { const h = f(x, y, 'paint trim head lens tail glass'); if (!h || h.tag !== 'paint' || Math.abs(h.n.z) < .5) continue; const m = on(h.p, h.n, v3(0, 1, 0), .0012); body(ann(.0098, .0122, 12), SW.groove, m); body(disc(.0098, 12), SW.black, mul(m, 0, 0, .0004)); body(ann(.0045, .0056, 10), SW.soft, mul(m, 0, 0, .0008)); break; }
	{ const x = -.44 * (I.size[1][0] / .95), c = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; c.push([x + Math.cos(a) * .03, PF[1] + .035 + Math.sin(a) * .03, L1 + .3]); } say('tow', seam(c, [0, 0, -1], .0028, SW.groove) || seam(c.map(q => [-q[0], q[1] + .08, q[2]]), [0, 0, -1], .0028, SW.groove)); }
	if (O.flap) { // where it is filled (or charged)
		const [s0, dz, y] = O.flap, s = s0 * side, w = .082, rr = .03; let ok = null; for (const q of [0, -.06, .06, .12, -.12, .2]) { const P = []; for (const [cx, cy, a0] of [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]]) for (let i = 0; i <= 3; i++) { const a = (a0 + i / 3) * Math.PI / 2; P.push([s * W2, y + cy * (w - rr) + Math.sin(a) * rr, (O.drive === 'E' ? I.wF[2] - .5 : I.wR[2]) + dz + q + cx * (w - rr) + Math.cos(a) * rr]); } const only = P.every(p => { const h = hit(v3(...p), v3(-s, 0, 0), 1.2, 'paint trim glass tail lens'); return h && h.tag === 'paint' && Math.abs(h.n.x) > .6; }); if (only && (ok = seam(P, [-s, 0, 0], .0032, SW.groove))) break; } say('flap', ok);
	}
	for (const [c, f, s] of [[O.nose, nose, 1], [O.tail, back, -1]]) if (c) { const h = f(c[0], c[1]); if (say('crest', h && Math.abs(h.n.z) > .5)) crest(on(h.p, h.n, v3(0, 1, 0), .004), s > 0 ? 1.15 : 1); }
	if (O.noseY) { let h = null; for (let y = O.noseY; y < O.noseY + .12 && !h; y += .01) { const q = nose(0, y, 'paint trim'); if (q && q.tag === 'paint' && q.n.z > .18) h = q; } if (say('crest nose', h)) crest(on(h.p, h.n, v3(0, 1, 0), .003), .95); }
	if (C3?.ws && !has('jets')) { const ws = C3.ws, b = ws.O.clone().addScaledVector(ws.E2, ws.r.v0); for (const x of [-.3, .3]) { const h = dn(x, 2.4, b.z + .17, 2, 'paint trim'); if (!h || h.n.y < .5) continue; const m = on(h.p, h.n, v3(0, 0, 1), .003); body(rbox(.026, .018, .009, .004), SW.black, m); for (const q of [-.005, .005]) body(box(.003, .002, .003), SW.groove, mul(m, q, -.0085, .002)); } }
	if (O.fin) { const h = dn(0, 3, E.z + O.fin, 3, 'paint trim glass'); if (h && h.tag !== 'glass') { const s = new THREE.Shape(); s.moveTo(-.07, 0); s.quadraticCurveTo(-.01, .012, .03, .05); s.lineTo(.045, .05); s.quadraticCurveTo(.05, .02, .062, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelThickness: .01, bevelSize: .004, bevelSegments: 2 }); g.translate(0, 0, -.003); body(g, SW.gloss, at(0, h.p.y - .002, h.p.z, 0, Math.PI / 2, 0)); } }
	if (O.mast) { const h = dn(side * .68, 3, E.z + .1, 3, 'paint trim'); if (h) { body(cyl(.011, .014, .02, 12), SW.black, at(h.p.x, h.p.y + .008, h.p.z)); line(v3(h.p.x, h.p.y + .01, h.p.z), v3(h.p.x, h.p.y + .52, h.p.z - .22), .0022, SW.chrome, 1, 5); body(new THREE.SphereGeometry(.005, 8, 6), SW.chrome, at(h.p.x, h.p.y + .52, h.p.z - .22)); } }
	if (O.wiper) { // on the rear window
		let y0 = null; for (let y = .9; y < 1.9; y += .01) { const h = back(0, y, 'paint trim glass'); if (h?.tag === 'glass') { y0 = y; break; } } if (say('rear wiper', y0)) { const P = []; for (let i = 0; i <= 8; i++) { const h = back(.02 - i * .042, y0 + .035 + i * .004, 'glass'); if (h) P.push(h.p.clone().addScaledVector(h.n, .012)); } if (P.length > 5) { body(tube(P, .0052, 6, 2), SW.black); body(tube(P.slice(2).map(q => q.clone().add(v3(0, -.008, .006))), .004, 5, 2), SW.rubber); const h = back(.03, y0 + .005, 'glass paint trim'); if (h) body(rod(.019, .03, 18), SW.black, on(h.p, h.n, v3(0, 1, 0), .008)); } }
	}
	if (O.sealed) for (const s of [-1, 1]) { // square lamps of the old van: a ribbed glass over a mirror, with its bulb
		const [x, y] = [I.headL[0] * s, I.headL[1]], h = nose(x, y, 'paint trim lens head glass'); if (!say('lamp', h)) continue; const m = at(x, y, h.p.z - .002, 0, 0, 0); body(rbox(.25, .125, .012, .012), SW.black, m); body(rbox(.232, .108, .01, .01), SW.chrome, mul(m, 0, 0, .003)); for (let i = 0; i < 13; i++) body(box(.0026, .1, .003), SW.alu, mul(m, (i - 6) * .0172, 0, .0085)); for (let i = 0; i < 3; i++) body(box(.22, .002, .003), SW.alu, mul(m, 0, (i - 1) * .034, .0085)); body(rod(.022, .008, 20), SW.white, mul(m, 0, 0, .0075)); body(ring(.03, .0022, 24, 5), SW.chrome, mul(m, 0, 0, .0095)); for (const q of [-1, 1]) body(rod(.005, .004, 6), SW.steel, mul(m, q * .117, .054, .007)); }

	k.mark('outside');
	// ================================================================ underneath
	const dark = .75, fl = (x, z) => up(x, -.6, z, 1.6, 'trim paint')?.p.y ?? .25, F = I.wF, Re = I.wR, ev = O.drive === 'E', y0 = fl(0, (F[2] + Re[2]) / 2), under = (g, sw, m, ao = dark) => body(g, sw, m, ao), plate = (w, l, t, x, z, sw, r = .03, dy = 0) => under(rbox(w, l, t, r), sw, at(x, fl(x, z) - t / 2 + .004 - dy, z, Math.PI / 2, 0, 0));
	for (const x of [-.5, .5]) { plate(.06, F[2] - Re[2] - 1, .016, x, (F[2] + Re[2]) / 2, SW.seal, .02); } for (const x of [-.27, .27]) plate(.03, .9, .01, x, 0, SW.seal, .01);
	for (const s of [-1, 1]) for (const z of [F[2] - .52, Re[2] + .5]) { const x = s * (F[0] - .07); under(rbox(.05, .09, .018, .01), SW.rubber, at(x, fl(x, z) - .005, z, Math.PI / 2, 0, 0)); }
	plate(.95, .5, .014, 0, F[2] + .02, SW.black, .05); for (let i = 0; i < 5; i++) under(box(.34, .006, .016), SW.groove, at(0, fl(0, F[2]) - .011, F[2] - .1 + i * .05, .5, 0, 0)); for (const x of [-.42, .42]) for (const z of [-.19, 0, .19]) under(cyl(.009, .009, .006, 6), SW.steel, at(x, fl(0, F[2]) - .012, F[2] + .02 + z));
	const arm = (a, b, w, sw = SW.iron) => { const q = between(a, b); under(rbox(w, w * .45, q.l, w * .2), sw, q.m); };
	for (const [A, fr] of [[F, 1], [Re, 0]]) {
		const y = A[1] - .07, yi = Math.min(y + .03, fl(.3, A[2]) - .01); under(rbox(.72, .05, .09, .015), SW.iron, at(0, yi, A[2] - (fr ? .16 : -.16))); under(tube([[-.52, yi + .03, A[2] + (fr ? .2 : -.2)], [-.42, yi - .005, A[2] + (fr ? .24 : -.24)], [.42, yi - .005, A[2] + (fr ? .24 : -.24)], [.52, yi + .03, A[2] + (fr ? .2 : -.2)]], .011, 5, 3), SW.steel);
		for (const s of [-1, 1]) { const o = v3(s * (A[0] - .13), y, A[2]); arm(v3(s * .33, yi, A[2] + .15), o, .05); arm(v3(s * .33, yi, A[2] - .17), o, .05); under(cyl(.022, .022, .05, 8), SW.rubber, at(s * .33, yi, A[2] + .15, Math.PI / 2, 0, 0)); under(cyl(.022, .022, .05, 8), SW.rubber, at(s * .33, yi, A[2] - .17, Math.PI / 2, 0, 0)); under(new THREE.SphereGeometry(.02, 7, 5), SW.steel, at(o.x, o.y, o.z));
			const x = s * (A[0] - .2), up1 = y + .03; under(coil(.05, .008, .2, 4), fr ? SW.iron : SW.red, at(x, up1, A[2] + (fr ? 0 : .03))); { const q = between(v3(x, up1 - .01, A[2] + (fr ? 0 : .03)), v3(x, up1 + .24, A[2] + (fr ? 0 : .03))); under(rod(.02, q.l, 10), SW.black, q.m); }
			if (fr) { const q = between(v3(s * .3, y + .05, A[2] - .12), v3(s * (A[0] - .12), y + .04, A[2] - .11)); under(rod(.008, q.l, 8), SW.steel, q.m); under(boot(.021, .012, .09, 8).rotateZ(-Math.PI / 2 * s), SW.rubber, at(s * .29, y + .05, A[2] - .12)); }
			if (ev || O.drive === 'A' || (O.drive === 'F') === !!fr) { const q = between(v3(s * .14, A[1] - .0, A[2]), v3(s * (A[0] - .1), A[1], A[2])); under(rod(.0135, q.l, 10), SW.steel, q.m); for (const t of [s * .2, s * (A[0] - .17)]) under(boot(.03, .018, .045).rotateZ(-Math.PI / 2 * s), SW.rubber, at(t, A[1], A[2])); } }
		if (ev) { under(cyl(.11, .11, .3, 18).rotateZ(Math.PI / 2), SW.alu, at(.02, A[1] - .01, A[2])); for (let i = 0; i < 6; i++) under(ring(.112, .004, 18, 4), SW.alu, at(-.1 + i * .045, A[1] - .01, A[2], 0, Math.PI / 2, 0)); }
		else if (!fr && O.drive !== 'F') { under(new THREE.SphereGeometry(.1, 12, 8), SW.iron, at(0, A[1] - .02, A[2], 0, 0, 0, [1, .85, 1.1])); under(cyl(.065, .07, .05, 12), SW.iron, at(0, A[1] - .03, A[2] - .1, Math.PI / 2, 0, 0)); for (let i = 0; i < 6; i++) { const t = i / 6 * 6.283; under(rod(.006, .008, 6), SW.steel, at(Math.cos(t) * .052, A[1] - .03 + Math.sin(t) * .052, A[2] - .128)); } }
	}
	if (ev) { const l = F[2] - Re[2] - .95; plate(1.16, l, .05, 0, (F[2] + Re[2]) / 2, SW.alu, .04); const y = y0 - .05; for (let i = 0; i < 6; i++) under(box(1.1, .008, .03), SW.steel, at(0, y, (F[2] + Re[2]) / 2 - l / 2 + .14 + i * (l - .28) / 5)); for (const x of [-.55, .55]) for (let i = 0; i < 9; i++) under(cyl(.01, .01, .01, 6), SW.chrome, at(x, y, (F[2] + Re[2]) / 2 - l / 2 + .05 + i * (l - .1) / 8)); for (const x of [-.05, .03]) under(tube([[x, y0 - .012, F[2] - .1], [x, y0 - .02, F[2] - .3], [x + .02, y0 - .02, F[2] - .46]], .012, 8, 4), SW.cable); }
	else {
		const px = -side * .09, tx = O.pipe ? O.pipe[0] * 1 : -side * .42, yy = (x, z) => fl(x, z) - .034, z1 = F[2] - .3, z2 = Re[2] + .42, zm = Math.max(L0 + .5, Re[2] - .48);
		under(tube([[px, yy(px, z1), z1 + .1], [px, yy(px, z1), z1 - .2], [px, yy(px, 0), .1], [px, yy(px, z2), z2], [px + (tx - px) * .25, yy(px, z2), z2 - .15], [tx * .62, Math.min(yy(0, Re[2]), Re[1] - .1), Re[2]], [tx, yy(tx, zm), zm + .1]], .026, 8, 3), SW.rust);
		under(cyl(.052, .052, .22, 18).rotateX(Math.PI / 2), SW.steel, at(px, yy(px, z1 - .2), z1 - .22)); for (const q of [-1, 1]) under(cyl(q > 0 ? .027 : .052, q > 0 ? .052 : .027, .05, 18).rotateX(Math.PI / 2), SW.steel, at(px, yy(px, z1 - .2), z1 - .22 + q * .134)); under(cyl(.045, .045, .34, 18).rotateX(Math.PI / 2), SW.alu, at(px, yy(px, 0), .0));
		const my = yy(tx, zm) + .025; under(rbox(.44, .13, .2, .06), SW.alu, at(tx * .8, my, zm)); for (const q of [-.16, 0, .16]) under(rbox(.012, .134, .204, .005), SW.steel, at(tx * .8 + q, my, zm)); if (!has('pipe')) for (const t of [tx]) { const q = between(v3(t, my, zm - .09), v3(t, my - .002, L0 + .1)); under(cyl(.024, .024, q.l, 14, true).rotateX(Math.PI / 2), SW.chrome, q.m, 1); under(disc(.0225, 14), SW.groove, at(t, my - .002, L0 + .115, 0, Math.PI, 0)); }
		for (const [x, z] of [[px, .35], [px, -.35], [tx, zm + .1]]) { under(tube([[x - .05, fl(x, z), z], [x - .04, yy(x, z), z], [x + .04, yy(x, z), z], [x + .05, fl(x, z), z]], .005, 4, 2), SW.steel); under(rbox(.022, .03, .016, .006), SW.rubber, at(x + .05, fl(x, z) - .008, z)); }
		plate(.24, 1.1, .004, px, 0, SW.foil, .02); for (let i = 0; i < 12; i++) under(box(.22, .004, .01), SW.foil, at(px, y0 - .003, -.5 + i * .09)); plate(.8, .42, .075, side * .16, Re[2] + .46, SW.black, .06); for (const x of [-.12, .44]) under(rbox(.028, .46, .005, .004), SW.steel, at(side * x, fl(side * x, Re[2] + .46) - .074, Re[2] + .46, Math.PI / 2, 0, 0));
		if (O.drive !== 'F') { const x = side * .05, q = between(v3(x, yy(x, z1) + .004, z1 - .05), v3(0, Math.min(Re[1] - .03, yy(0, z2)), Re[2] + .1)); under(rod(.032, q.l, 14), SW.iron, q.m); for (const t of [.06, .5, .95]) { const p = v3(x, yy(x, z1) + .004, z1 - .05).lerp(v3(0, Math.min(Re[1] - .03, yy(0, z2)), Re[2] + .1), t); under(ring(.033, .008, 14, 5), SW.steel, at(p.x, p.y, p.z)); } }
	}
	for (const q of [0, .014]) { const x = side * (.42 + q); under(tube([[x, fl(x, F[2] - .5) - .004, F[2] - .45], [x, y0 - .004, .2], [x, fl(x, Re[2] + .7) - .004, Re[2] + .75]], .0035, 4, 3), q ? SW.steel : SW.black); }

	k.mark('under');
	// ================================================================ wheels (their own space, the outside is +x) and brakes
	for (const w of ['wheelF', 'wheelR']) {
		const g = M[w + '.trim'], n = g.p.length / 3; let R = 0; for (let i = 0; i < n; i++) R = Math.max(R, Math.hypot(g.p[i * 3 + 1], g.p[i * 3 + 2])); let x0 = 9, x1 = -9, sx = -9; for (let i = 0; i < n; i++) { const r = Math.hypot(g.p[i * 3 + 1], g.p[i * 3 + 2]), x = g.p[i * 3]; if (r > R - .004) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); } sx = Math.max(sx, x); }
		const mesh = new THREE.Mesh(geoOf(g), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), ray = new THREE.Raycaster(), side1 = (r, a, from = 1) => { ray.set(v3(from, Math.cos(a) * r, Math.sin(a) * r), v3(-Math.sign(from), 0, 0)); return ray.intersectObject(mesh)[0]; }, add = (g1, sw, m, ao) => k.add(w + '.trim', g1, sw, m, ao), tw = x1 - x0, xc = (x0 + x1) / 2;
		if (!has('tread')) {
			for (const q of [-.27, 0, .27]) add(cyl(R + .0014, R + .0014, .0075, 64, true).rotateZ(Math.PI / 2), SW.groove, at(xc + q * tw, 0, 0)); const N = O.lugs ? 40 : 56;
			for (let i = 0; i < N; i++) for (const s of [-1, 1]) { const a = (i + (s > 0 ? .5 : 0)) / N * Math.PI * 2, m = at(0, 0, 0, a, 0, 0); if (O.lugs) add(box(tw * .27, .006, R * .055), SW.rubber, m.multiply(at(xc + s * tw * .4, R + .0016, 0, 0, s * .15, 0))); else { const p = new THREE.PlaneGeometry(tw * .22, .0042).rotateX(-Math.PI / 2); add(p, SW.groove, m.clone().multiply(at(xc + s * tw * .39, R + .0016, 0, 0, s * .32, 0))); add(new THREE.PlaneGeometry(tw * .17, .0026).rotateX(-Math.PI / 2), SW.groove, m.clone().multiply(at(xc + s * tw * .135, R + .0016, R * .03, 0, s * -.5, 0))); } }
			// what stands on the side of the tyre
			const rm = R * .845, H = R * .052, ST = strokes(O.tyre, H), prof = r => { let b = null; for (const a of [.1, 1.3, 2.9, 4.4]) { const h = side1(r, a); if (h) b = Math.max(b ?? -9, h.point.x); } return b ?? sx; }, band = [0, 1, 2, 3].map(i => prof(rm - H * .6 + i * H * .4 + H * .1)), X = r => { const t = Math.max(0, Math.min(2.999, (r - rm + H * .5) / (H * .4))), i = Math.floor(t); return band[i] + (band[i + 1] - band[i]) * (t - i); };
			for (const half of [0, Math.PI]) for (const [a0, b0, a1, b1] of ST.s) { const p = (u, v) => { const r = rm - H / 2 + v, a = half + (u - ST.w / 2) / rm; return v3(X(r) + .0011, Math.cos(a) * r, -Math.sin(a) * r); }, A = p(a0, b0), B = p(a1, b1), q = between(A, B); const z = B.clone().sub(A).normalize(), x = v3(1, 0, 0), y = new THREE.Vector3().crossVectors(z, x).normalize(); add(new THREE.PlaneGeometry(.0026, q.l + .002).rotateX(-Math.PI / 2).rotateZ(-Math.PI / 2), SW.soft, new THREE.Matrix4().makeBasis(x.clone().sub(z.clone().multiplyScalar(z.x)).normalize(), y, z).setPosition(A.add(B).multiplyScalar(.5))); }
			for (const r of [R * .755, R * .925]) { const x = prof(r); add(ann(r - .0014, r + .0014, 48), SW.soft, at(x + .0011, 0, 0, 0, Math.PI / 2, 0)); }
		}
		{ const a = .52, h = side1(R * .6, a) || side1(R * .58, a + .2); if (h && h.point.x > -.02) { const p = h.point; add(rod(.0032, .026, 8).rotateY(Math.PI / 2), SW.rubber, at(p.x + .008, p.y, p.z, 0, 0, .25)); add(rod(.0042, .008, 8).rotateY(Math.PI / 2), SW.black, at(p.x + .021, p.y + .0035, p.z, 0, 0, .25)); } }
		if (!has('brakes')) {
			let ri = R * .62, xb = 9; for (let j = 0; j < 40; j++) for (const r of [.3, .4, .5]) { const h = side1(ri * r * 1.5, j * .157, -1); if (h) xb = Math.min(xb, h.point.x); } if (xb > .2) xb = 0; const B = ri * .86, x = Math.min(xb, .06) - .024, hub = w.replace('wheel', 'hub') + '.trim', put1 = (g1, sw, m, ao) => k.add(hub, g1, sw, m, ao);
			if (O.old && w === 'wheelR') { put1(cyl(B * .8, B * .84, .05, 28).rotateZ(-Math.PI / 2), SW.iron, at(x - .01, 0, 0)); for (let i = 0; i < 20; i++) put1(box(.03, .006, .008), SW.iron, at(0, 0, 0, i * .314, 0, 0).multiply(at(x - .012, B * .83, 0))); continue; }
			put1(ann(B * .5, B, 40).rotateY(Math.PI / 2), SW.steel, at(x + .011, 0, 0)); put1(ann(B * .5, B, 40).rotateY(-Math.PI / 2), SW.steel, at(x - .011, 0, 0)); put1(cyl(B, B, .022, 40, true).rotateZ(Math.PI / 2), SW.iron, at(x, 0, 0)); for (let i = 0; i < 36; i++) put1(box(.012, .002, .006), SW.groove, at(0, 0, 0, i * Math.PI / 18, 0, 0).multiply(at(x, B, 0))); for (const q of [.62, .78, .92]) put1(ann(B * q, B * q + .0016, 40).rotateY(Math.PI / 2), SW.iron, at(x + .0114, 0, 0));
			put1(cyl(B * .5, B * .5, .03, 28, true).rotateZ(Math.PI / 2), SW.iron, at(x + .012, 0, 0)); put1(disc(B * .5, 28).rotateY(Math.PI / 2), SW.iron, at(x + .027, 0, 0)); 
			const sh = new THREE.Shape(), t0 = -.42, t1 = .42; sh.absarc(0, 0, B * 1.1, t0, t1, false); sh.absarc(0, 0, B * .62, t1 * .9, t0 * .9, true); const cg = new THREE.ExtrudeGeometry(sh, { depth: .062, bevelEnabled: true, bevelThickness: .004, bevelSize: .004, bevelSegments: 1, curveSegments: 7 }); cg.translate(0, 0, -.031); const cm = new THREE.Matrix4().makeBasis(v3(0, .35, -.94).normalize(), v3(0, .94, .35).normalize(), v3(1, 0, 0)).setPosition(v3(x, 0, 0)); put1(cg, O.drive === 'A' || ev ? SW.iron : SW.alu, cm); for (const q of [-.25, .25]) put1(rod(.009, .01, 6), SW.chrome, cm.clone().multiply(at(Math.cos(q) * B * .9, Math.sin(q) * B * .9, .034))); put1(rbox(.05, .012, .004, .003), SW.white, cm.clone().multiply(at(B * .86, 0, .0355, 0, 0, Math.PI / 2)));
			put1(tube([[x - .03, B * .5, -B * .85], [x - .07, B * .75, -B * .7], [x - .12, B * .7, -B * .3]], .0055, 6, 4), SW.rubber); put1(ann(B * .4, B * 1.02, 28, .7, 4.6).rotateY(Math.PI / 2), SW.seal, at(x - .016, 0, 0));
		}
	}
	k.mark('wheels');
	return { k, miss };
}
function geoOf(m) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(m.p), 3)); g.setIndex(Array.from(m.idx)); return g; }
const geos = M => Object.fromEntries(Object.entries(M).map(([k, m]) => [k, geoOf(m)]));
function carved(m, c) { const idx = [], p = Float32Array.from(m.p); const inn = i => Math.hypot(p[i * 3] - c.at[0], p[i * 3 + 1] - c.at[1], p[i * 3 + 2] - c.at[2]) < c.r; for (let i = 0; i < m.idx.length; i += 3) if ([0, 1, 2].every(j => inn(m.idx[i + j]))) idx.push(m.idx[i], m.idx[i + 1], m.idx[i + 2]); for (let i = 0; i < p.length; i += 3) for (let j = 0; j < 3; j++) p[i + j] -= c.at[j]; return { p, idx }; }

for (const n of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CARS)) {
	const { k, miss } = await make(n), b = await write(k, `../assets/cars/${n}_fine.glb`), t = k.tris(); console.log(n.padEnd(9), (b / 1024).toFixed(0) + 'KB', Object.values(t).reduce((a, v) => a + v, 0), JSON.stringify(t), miss.length ? 'left out: ' + miss.join(', ') : '');
}
