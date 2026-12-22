// Motorcycles, step 2: raw triangles from bikes.py -> assets/cars/<name>.glb (near, medium and far level in one file) and src/bikeindex.json.
//   node tools/cars/bikes.mjs <raw dir>        (run in source/; same packages as build.mjs)
// trim = everything that wears the texture atlas, paint = the panels that take the player's colour.
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

const RAW = process.argv[2], OUT = '../assets/cars';
await MeshoptEncoder.ready; await MS.ready;
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const io = new NodeIO().setLogger(quiet).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

function weld(parts, soft = 40) {
	const map = new Map(), pos = [], nor = [], uv = [], idx = [];
	for (const { n, P, N, U } of parts) for (let i = 0; i < n * 3; i++) {
		const key = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]].map(v => Math.round(v * 2e4)).concat([N[i * 3], N[i * 3 + 1], N[i * 3 + 2]].map(v => Math.round(v * soft)), Math.round(U[i * 2] * 4096), Math.round(U[i * 2 + 1] * 4096)).join();
		let v = map.get(key);
		if (v === undefined) { v = map.size; map.set(key, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uv.push(U[i * 2], U[i * 2 + 1]); }
		idx.push(v);
	}
	return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv, idx: new Uint32Array(idx) };
}
function level(m, tris, err) {
	let idx = m.idx; const n = m.uv.length / 2, at = new Float32Array(n * 5);
	for (let i = 0; i < n; i++) at.set([m.nor[i * 3], m.nor[i * 3 + 1], m.nor[i * 3 + 2], m.uv[i * 2], m.uv[i * 2 + 1]], i * 5);
	for (let e = err; idx.length / 3 > tris * 1.1 && e < .12; e *= 1.5) idx = MS.simplifyWithAttributes(m.idx, m.pos, 3, at, 5, [.2, .2, .2, .5, .5], null, Math.floor(tris) * 3, e, ['Prune'])[0];
	const re = new Map(), o = { pos: [], nor: [], uv: [], idx: [] };
	for (const v of idx) { let k = re.get(v); if (k === undefined) { k = re.size; re.set(v, k); o.pos.push(...m.pos.slice(v * 3, v * 3 + 3)); o.nor.push(...m.nor.slice(v * 3, v * 3 + 3)); o.uv.push(m.uv[v * 2], m.uv[v * 2 + 1]); } o.idx.push(k); }
	return o;
}
const join = (a, b) => { const k = a.uv.length / 2; for (const f of ['pos', 'nor', 'uv']) for (const v of b[f]) a[f].push(v); for (const i of b.idx) a.idx.push(i + k); return a; };
// round tyre with a motorcycle's curved tread, turned on a lathe around the axle
function tyre({ R, rim, half }, uv, seg, rings) {
	const o = { pos: [], nor: [], uv: [], idx: [] }, H = R - rim;
	for (let i = 0; i <= rings; i++) {
		const t = i / rings * Math.PI, c = Math.cos(t), s = Math.sin(t), x = half * Math.sign(c) * Math.abs(c) ** .8, r = rim - .006 + (H + .006) * s ** .62;
		let nx = c, nr = Math.max(.15, s) ** 1.2; const l = Math.hypot(nx, nr); nx /= l; nr /= l;
		for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; o.pos.push(x, r * Math.cos(a), r * Math.sin(a)); o.nor.push(nx, nr * Math.cos(a), nr * Math.sin(a)); o.uv.push(...uv); }
	}
	const w = seg + 1; for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * w + j, b = a + w; o.idx.push(a, a + 1, b, a + 1, b + 1, b); }
	return o;
}
// far away a wheel is a ring and five spokes in the colour of the real rim
function rim({ rim: R, at }, p) {
	let best = -1, uv = [0, 0]; for (let i = 0; i < p.n * 3; i++) { const r = Math.hypot(p.P[i * 3 + 1] - at[1], p.P[i * 3 + 2] - at[2]); if (r > best && r < R * .97) { best = r; uv = [p.U[i * 2], p.U[i * 2 + 1]]; } }
	const o = { pos: [], nor: [], uv: [], idx: [] }, quad = (a, b, c, d, n) => { const k = o.uv.length / 2; for (const v of [a, b, c, d]) { o.pos.push(at[0] + v[0], at[1] + v[1], at[2] + v[2]); o.nor.push(n, 0, 0); o.uv.push(...uv); } o.idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
	const P = (r, a, x) => [x, r * Math.cos(a), r * Math.sin(a)];
	for (const s of [-1, 1]) {
		for (let j = 0; j < 16; j++) { const a = j / 8 * Math.PI, b = (j + 1) / 8 * Math.PI, q = [P(R * .84, a, s * .03), P(R * 1.02, a, s * .03), P(R * 1.02, b, s * .03), P(R * .84, b, s * .03)]; quad(...(s > 0 ? q : q.reverse()), s); }
		for (let j = 0; j < 5; j++) { const a = j / 2.5 * Math.PI, q = [P(R * .1, a - 1, s * .02), P(R * .9, a - .1, s * .02), P(R * .9, a + .1, s * .02), P(R * .1, a + 1, s * .02)]; quad(...(s > 0 ? q : q.reverse()), s); }
	}
	return o;
}
const index = {}; let total = 0;
for (const name of ['street', 'superbike', 'cruiser', 'scooter']) {
	const head = JSON.parse(fs.readFileSync(path.join(RAW, name + '.json')));
	const raw = head.parts.map(p => { const b = fs.readFileSync(path.join(RAW, `${name}.${p.node}.${p.mat}.bin`)), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = p.tris; return { ...p, n, P: f.slice(0, n * 9), N: f.slice(n * 9, n * 18), U: f.slice(n * 18, n * 24) }; });
	for (const p of raw) { // front faces: turn every triangle to agree with its normals
		for (let t = 0; t < p.n; t++) { const q = t * 9, a = [0, 1, 2].map(k => p.P[q + 3 + k] - p.P[q + k]), b = [0, 1, 2].map(k => p.P[q + 6 + k] - p.P[q + k]), c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
			if (c[0] * (p.N[q] + p.N[q + 3] + p.N[q + 6]) + c[1] * (p.N[q + 1] + p.N[q + 4] + p.N[q + 7]) + c[2] * (p.N[q + 2] + p.N[q + 5] + p.N[q + 8]) < 0) for (const [arr, w] of [[p.P, 3], [p.N, 3], [p.U, 2]]) for (let k = 0; k < w; k++) { const i = t * 3 * w + w + k, j = i + w, v = arr[i]; arr[i] = arr[j]; arr[j] = v; } }
	}
	const moved = (p, [x, y, z]) => { const P = new Float32Array(p.P); for (let i = 0; i < P.length; i += 3) { P[i] -= x; P[i + 1] -= y; P[i + 2] -= z; } return { ...p, P }; };
	const doc = new Document().setLogger(quiet), buf = doc.createBuffer(), scene = doc.createScene(name), mats = {}, stat = {};
	doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
	const put = (nd, g, st) => {
		if (!g.idx.length) return; const mat = nd.split('.')[1].replace('_hi', ''), acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf); stat[st] = (stat[st] || 0) + g.idx.length / 3;
		const prim = doc.createPrimitive().setMaterial(mats[mat] ||= doc.createMaterial(mat)).setIndices(acc(new Uint16Array(g.idx), 'SCALAR')).setAttribute('POSITION', acc(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nor), 'VEC3'));
		if (mat === 'trim') prim.setAttribute('TEXCOORD_0', acc(new Float32Array(g.uv), 'VEC2'));
		scene.addChild(doc.createNode(nd).setMesh(doc.createMesh(nd).addPrimitive(prim)));
	};
	const count = raw.reduce((a, p) => a + p.n, 0);
	for (const [sfx, budget, err, seg, rings] of [['_hi', 15000, .001, 48, 10], ['', 5200, .003, 32, 6]]) for (const p of raw) {
		const wh = p.node.startsWith('wheel') && head[p.node], q = wh ? moved(p, wh.at) : p;
		const g = level(weld([q]), p.n < 150 || wh ? p.n : p.n * Math.min(1, budget / count) + 40, err);
		put(`${p.node}.${p.mat}${sfx}`, wh && p.mat === 'trim' ? join(g, tyre(wh, head.rubber, seg, rings)) : g, sfx || 'mid');
	}
	const by = {}; for (const p of raw) if (!p.node.startsWith('wheel')) (by[p.mat === 'glass' ? 'trim' : p.mat] ||= []).push(p.mat === 'glass' ? { ...p, U: p.U.fill(head.rubber[0]) } : p);
	const B = { paint: 420, trim: 900, head: 24, tail: 24 };
	for (const k in by) { const g = level(weld(by[k], 1.5), B[k], .01); if (k === 'trim') for (const w of ['wheelF', 'wheelR']) { const t = tyre(head[w], head.rubber, 16, 4); for (let i = 0; i < t.pos.length; i++) t.pos[i] += head[w].at[i % 3]; join(g, t); join(g, rim(head[w], raw.find(p => p.node === w))); } put('far.' + k, g, 'far'); }
	await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10 }));
	const bin = await io.writeBinary(doc); fs.writeFileSync(`${OUT}/${name}.glb`, bin); total += bin.length;
	const r = v => v && v.map(x => +x.toFixed(3));
	index[name] = { size: head.size.map(r), plate: r(head.plate), wF: r(head.wheelF.at), wR: r(head.wheelR.at), R: +head.wheelR.R.toFixed(3) };
	console.log(name, (bin.length / 1024).toFixed(0) + 'KB', JSON.stringify(stat));
}
fs.writeFileSync('src/bikeindex.json', '{\n' + Object.entries(index).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log('total', (total / 1024).toFixed(0) + 'KB');
