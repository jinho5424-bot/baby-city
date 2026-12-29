// The city bus: a detailed bus from Sketchfab (via Objaverse) -> assets/cars/bus.glb with three detail levels (_hi, plain, far.).
//   node tools/cars/bus.mjs <transit bus.glb>        (run in source/; same packages as build.mjs)
//   "Transit Bus | Two Service Doors (variant)" by kurtismedia, CC-BY 4.0:
//   https://huggingface.co/datasets/allenai/objaverse, uid 80ccd0ba61af4c0cbc862db81b85a3e1
// It is mirrored, so that the doors are on the right and the driver on the left as in Korea. The front looks along +z.
// paint = the body in the colour of the line, trim = everything with a colour of its own (in the vertices), glass, head, tail.
import fs from 'fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

await MeshoptEncoder.ready; await MS.ready;
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const src = await new NodeIO().setLogger(quiet).read(process.argv[2]);

// ---- colours (linear); what is not listed keeps the one of the model, never quite black
const COLOR = { Interior_Floor: [.1, .11, .12], Wall_Panel: [.42, .43, .44], Roof_Panel: [.5, .5, .5], Chair: [.03, .1, .3], Seat_Base: [.2, .21, .22], Chair_Mounts: [.55, .38, .03], Passenger_Poles: [.55, .38, .03], Metal_Grips: [.3, .3, .3], Drivers_Wall_Panel: [.05, .05, .055], Drivers_Carpet: [.03, .03, .03], Steering_Wheel: [.02, .02, .02], Exterior_Light_Casing: [.09, .09, .1], Light_Casing_Frames: [.05, .05, .05], 'Light_Casing_Frames.001': [.05, .05, .05], Wheel_Rims: [.42, .43, .45], Orange_Light_Glass: [.8, .22, .02], 'Orange_Light_Glass.001': [.8, .22, .02], MIrrors: [.3, .34, .38], Registration_Plates: [.7, .7, .68], material_0: [.12, .12, .13], Hinge: [.1, .1, .1], Passenger_Lights_White: [.7, .7, .7], Passenger_Lights_Blue: [.7, .7, .7] };
const HEAD = /^White_Light_Glass|^Bulb_High_Beam/, TAIL = /^Red_Light_Glass|^Bulb_Break/, SKIP = /^Bulb_(?!High|Break)|Hud|Dial|Needle|Viewport|^Brush$|^Stop_Button|^Rails$|Passenger_Signs|Sign_Grill|Light_Films/;
const DROP = /Shapekey|Details CP|Surround|SK Lever|HINGE|Screws|Dupls|Duplis|Multi Instance|Pole Holder|Pole n Chair|Door Clip|Door Arm|Wiper Clip|Airbreak|Switches|Connector|Buttons|Gear Selector|Seal|Mirror Hold$|Latch|Lever/;
const INSIDE = /CHAIR|Interior|Drivers|Dashboard|Handw|Pole|Steering|Door Light|Roof (Div|Mid|Cover)|Pass(enger)? Light|Wall|Floor|Split|Rearwards|Casing/;

// seats and tyres come with far more triangles than anybody sees: thinned out one by one, which also keeps the rest quick
function thin(p, inn, rate) { const n = p.idx.length / 3; if (n < (inn ? 300 : 2500)) return p; const m = weld([p], .0008), idx = MS.simplify(m.idx, m.pos, 3, Math.floor(n * (inn ? .05 : rate)) * 3, inn ? .03 : rate < .2 ? .012 : .004)[0]; return { pos: m.pos, nor: m.nor, idx, c: p.c, par: p.par }; }
const sets = {}; // 'node.mat' -> { out: [[triangle corners, colour]], in: ... }
const mul = (m, x, y, z, w) => [m[0] * x + m[4] * y + m[8] * z + m[12] * w, m[1] * x + m[5] * y + m[9] * z + m[13] * w, m[2] * x + m[6] * y + m[10] * z + m[14] * w];
for (const n of src.getRoot().listNodes()) {
	const mesh = n.getMesh(); if (!mesh) continue; const par = n.getParentNode?.()?.getName() || '', M = n.getWorldMatrix(); if (DROP.test(par)) continue;
	for (const p of mesh.listPrimitives()) {
		const mt = p.getMaterial(), mn = mt?.getName() || 'material_0'; if (SKIP.test(mn)) continue;
		const A = p.getAttribute('POSITION').getArray(), B = p.getAttribute('NORMAL').getArray(), I = p.getIndices()?.getArray() || A.map((_, i) => i).slice(0, A.length / 3), pos = [], nor = [];
		let out = false; for (let i = 0; i < A.length; i += 3) { const v = mul(M, A[i], A[i + 1], A[i + 2], 1); v[0] = -v[0]; if (Math.abs(v[0]) > 1.62 || v[1] < -.02 || v[1] > 3.3 || Math.abs(v[2]) > 6.3) out = true; pos.push(...v); const q = mul(M, B[i], B[i + 1], B[i + 2], 0), l = Math.hypot(...q) || 1; nor.push(-q[0] / l, q[1] / l, q[2] / l); }
		if (out) { console.log('outside, left out:', par, mn); continue; }
		const idx = []; for (let i = 0; i < I.length; i += 3) { // corners in the order that agrees with the normals
			const a = I[i], b = I[i + 1], c = I[i + 2], P = k => pos.slice(k * 3, k * 3 + 3), [pa, pb, pc] = [P(a), P(b), P(c)], e = pb.map((v, k) => v - pa[k]), f = pc.map((v, k) => v - pa[k]), x = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], s = x[0] * nor[a * 3] + x[1] * nor[a * 3 + 1] + x[2] * nor[a * 3 + 2]; idx.push(a, ...(s < 0 ? [c, b] : [b, c]));
		}
		const wheel = /Tyre/.test(par) ? pos[2] > 0 ? 'wheelF' : 'wheelR' : 'body', mat = wheel !== 'body' ? 'trim' : mn === 'Exterior_Main' ? 'paint' : mn === 'Windows' ? 'glass' : HEAD.test(mn) && pos[2] > 0 ? 'head' : TAIL.test(mn) ? 'tail' : 'trim', c = (COLOR[mn] || mt?.getBaseColorFactor().slice(0, 3) || [.1, .1, .1]).map(v => Math.max(.013, Math.min(.85, v)));
		const inn = mat === 'trim' && INSIDE.test(par) && wheel === 'body', dark = inn ? .6 : 1; (sets[wheel + '.' + mat] ||= { out: [], in: [] })[inn ? 'in' : 'out'].push(thin({ par, pos, nor, idx, c: c.map(v => v * dark) }, inn, mat === 'trim' && wheel === 'body' ? .08 : .3));
	}
}
// the axles
const axle = {}; for (const w of ['wheelF', 'wheelR']) { let y0 = 9, y1 = -9, z0 = 9, z1 = -9; for (const p of sets[w + '.trim'].out) for (let i = 0; i < p.pos.length; i += 3) { y0 = Math.min(y0, p.pos[i + 1]); y1 = Math.max(y1, p.pos[i + 1]); z0 = Math.min(z0, p.pos[i + 2]); z1 = Math.max(z1, p.pos[i + 2]); } axle[w] = [(y0 + y1) / 2, (z0 + z1) / 2, (y1 - y0) / 2]; }
// the slats of the engine grille are thousands of loose bits
for (const p of sets['body.trim'].out) if (/Engine Grill|Lights Rim/.test(p.par)) p.idx = MS.simplifySloppy(new Uint32Array(p.idx), new Float32Array(p.pos), 3, null, 2400 * 3, .05)[0];
console.log(sets['body.trim'].out.map(p => [p.par, p.idx.length / 3]).sort((a, b) => b[1] - a[1]).slice(0, 12).join(' | ')); console.log('axles', JSON.stringify(axle));
// batteries and air conditioning on the roof, as on the electric buses of Seoul
function pod(x, y0, y1, z0, z1, c, b = .12) { const pos = [], nor = [], idx = [], quad = (...q) => { const [p, r, s] = q, e = r.map((v, i) => v - p[i]), f = s.map((v, i) => v - p[i]), n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...n), k = pos.length / 3; for (const v of q) { pos.push(...v); nor.push(...n.map(t => t / l)); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3); }, X = x - b, A = z0 + b, B = z1 - b;
	quad([-X, y1, B], [X, y1, B], [X, y1, A], [-X, y1, A]); quad([x, y0, z1], [x, y0, z0], [X, y1, A], [X, y1, B]); quad([-x, y0, z0], [-x, y0, z1], [-X, y1, B], [-X, y1, A]); quad([-x, y0, z1], [x, y0, z1], [X, y1, B], [-X, y1, B]); quad([x, y0, z0], [-x, y0, z0], [-X, y1, A], [X, y1, A]); return { pos, nor, idx, c }; }
sets['body.paint'].out.push(pod(.98, 2.9, 3.24, -4.1, -.5, [1, 1, 1]), pod(.9, 2.9, 3.16, .5, 3.4, [1, 1, 1]));

// ---- one mesh per material
const big = list => list.filter(p => [0, 1, 2].some(k => { let a = 9, b = -9; for (let i = k; i < p.pos.length; i += 3) { a = Math.min(a, p.pos[i]); b = Math.max(b, p.pos[i]); } return b - a > .25; }));
function weld(list, grid, at = null, soft = 6) {
	const map = new Map(), pos = [], nor = [], col = [], idx = [];
	for (const p of list) for (const i of p.idx) {
		const v = [p.pos[i * 3], p.pos[i * 3 + 1] - (at ? at[0] : 0), p.pos[i * 3 + 2] - (at ? at[1] : 0)], n = [p.nor[i * 3], p.nor[i * 3 + 1], p.nor[i * 3 + 2]], key = v.map(q => Math.round(q / grid)).join() + ';' + n.map(q => Math.round(q * soft)).join() + ';' + p.c.map(q => Math.round(q * 200)).join();
		let k = map.get(key); if (k === undefined) { k = map.size; map.set(key, k); pos.push(...v); nor.push(...n); col.push(...p.c); } idx.push(k);
	}
	const I = []; for (let i = 0; i < idx.length; i += 3) if (idx[i] !== idx[i + 1] && idx[i + 1] !== idx[i + 2] && idx[i] !== idx[i + 2]) I.push(idx[i], idx[i + 1], idx[i + 2]); return { pos: new Float32Array(pos), nor, col, idx: new Uint32Array(I) };
}
function level(m, tris, err, rough, keep) { // keep: small loose pieces stay
	if (keep && m.idx.length / 3 <= tris) err = 0;
	let idx = m.idx; const n = m.pos.length / 3, at = new Float32Array(n * 6); for (let i = 0; i < n; i++) at.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.col[i * 3], m.col[i * 3 + 1], m.col[i * 3 + 2]], i * 6);
	for (let e = err; idx.length / 3 > tris * 1.1 && e && e < .06; e *= 1.5) idx = MS.simplifyWithAttributes(m.idx, m.pos, 3, at, 6, [.15, .15, .15, .4, .4, .4], null, Math.floor(tris) * 3, e, keep ? [] : ['Prune'])[0];
	if (rough && idx.length / 3 > tris * 1.6) idx = MS.simplifySloppy(m.idx, m.pos, 3, null, Math.floor(tris) * 3, 1)[0];
	const re = new Map(), o = { pos: [], nor: [], col: [], idx: [] }; for (const v of idx) { let k = re.get(v); if (k === undefined) { k = re.size; re.set(v, k); for (const f of ['pos', 'nor', 'col']) for (let q = 0; q < 3; q++) o[f].push(m[f][v * 3 + q]); } o.idx.push(k); } return o;
}
const join = (a, b) => { const k = a.pos.length / 3; for (const f of ['pos', 'nor', 'col']) for (const v of b[f]) a[f].push(v); for (const i of b.idx) a.idx.push(i + k); return a; };

const io = new NodeIO().setLogger(quiet).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const doc = new Document(); doc.setLogger(quiet); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); doc.createExtension(KHRMeshQuantization).setRequired(true);
const buf = doc.createBuffer(), scene = doc.createScene(), stat = {};
function put(key, g, color) {
	const n = g.pos.length / 3; if (!g.idx.length) return; const acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), prim = doc.createPrimitive().setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nor))).setIndices(acc('SCALAR', n < 65536 ? new Uint16Array(g.idx) : new Uint32Array(g.idx)));
	if (color) { const c = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) for (let q = 0; q < 3; q++) c[i * 4 + q] = Math.round(g.col[i * 3 + q] * 255); prim.setAttribute('COLOR_0', acc('VEC4', c).setNormalized(true)); }
	scene.addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim))); stat[key] = g.idx.length / 3;
}
//            paint  trim out, in  glass lamps wheels (both of an axle)
// far away: the same shape from a few boxes
const farBus = () => {
	const D = [.02, .022, .025], K = [1, 1, 1], one = l => weld(l, .001), at = (p, x) => { for (let i = 0; i < p.pos.length; i += 3) p.pos[i] += x; return p; }, disc = (x, z, r, c) => { const p = { pos: [], nor: [], idx: [], c }, s = Math.sign(x), n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832, b = (i + 1) / n * 6.2832, q = [[x, .466, z], [x, .466 + r * Math.sin(a), z + r * Math.cos(a)], [x, .466 + r * Math.sin(b), z + r * Math.cos(b)]]; if (s > 0) q.reverse(); for (const v of q) { p.idx.push(p.pos.length / 3); p.pos.push(...v); p.nor.push(s, 0, 0); } } return p; };
	const wheels = [-1, 1].flatMap(s => [3.303, -2.799].flatMap(z => [disc(s * 1.285, z, .5, D), disc(s * 1.292, z, .29, [.42, .43, .45])]));
	put('far.paint', one([pod(1.26, .3, 1.3, -5.88, 5.84, K, 0), pod(1.26, 2.46, 2.95, -5.86, 5.7, K, .1), pod(1.26, 1.3, 2.46, -5.88, -5.7, K, 0), ...[-3.3, -.4, 1.05, 4.05].flatMap(z => [-1.2, 1.2].map(x => at(pod(.055, 1.3, 2.46, z - .06, z + .06, K, 0), x))), pod(.98, 2.9, 3.24, -4.1, -.5, K), pod(.9, 2.9, 3.16, .5, 3.4, K)]));
	put('far.trim', one([pod(1.235, 1.3, 2.46, -5.7, 5.8, D, 0), pod(1.12, 1.0, 2.9, 5.7, 5.86, D, 0), pod(1.1, 1.8, 2.8, -5.9, -5.7, D, 0), at(pod(.02, .33, 2.42, 4.2, 5.5, D, 0), -1.255), at(pod(.02, .33, 2.42, -.3, 1, D, 0), -1.255), ...wheels]), true);
	put('far.head', one([-1, 1].map(s => at(pod(.16, .6, .75, 5.8, 5.88, K, 0), s * .98)))); put('far.tail', one([-1, 1].map(s => at(pod(.07, .55, 1.05, -5.93, -5.85, K, 0), s * 1.16))));
};
const grille = pod(.02, .59, 1.2, -5.57, -4.33, [.02, .022, .025], 0); for (let i = 0; i < grille.pos.length; i += 3) grille.pos[i] -= 1.23; // in place of the slats
const LV = { _hi: [9000, 9000, 9000, 1400, 900, 3600, .0006], '': [3600, 4200, 2600, 500, 260, 900, .002],  };
for (const [k, [paint, out, inn, glass, lamp, wheel, err]] of Object.entries(LV)) {
	const name = s => s + k, grid = k ? .0004 : .002, S = sets;
	put(name('body.paint'), level(weld(S['body.paint'].out, grid), paint, err));
	const trim = level(weld(k ? S['body.trim'].out : [...big(S['body.trim'].out.filter(p => !/Engine Grill|Lights Rim|Dials/.test(p.par))), grille], k ? grid : .005, null, k ? 6 : 1.4), out, err); console.log(k, 'trim outside', trim.idx.length / 3); join(trim, level(weld(S['body.trim'].in, k ? .003 : .008), inn, err * 2, true));
	put(name('body.trim'), trim, true); put(name('body.glass'), level(weld(S['body.glass'].out, grid), glass, err));
	for (const l of ['head', 'tail']) put(name('body.' + l), level(weld(S['body.' + l].out, grid), lamp, .001, true, true));
	for (const w of ['wheelF', 'wheelR']) put(name(w + '.trim'), level(weld(S[w + '.trim'].out, k ? .001 : .004, axle[w]), wheel, err, true), true);
}
farBus();
await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10 }));
const bin = await io.writeBinary(doc); fs.writeFileSync('../assets/cars/bus.glb', bin); console.log((bin.length / 1024).toFixed(0) + 'KB', JSON.stringify(stat));
