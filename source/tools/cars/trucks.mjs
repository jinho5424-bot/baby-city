// Ambulance and fire engine, step 2: raw triangles from trucks.py -> assets/cars/<name>.glb (near, medium and far level in one file) and src/truckindex.json.
//   node tools/cars/trucks.mjs <raw dir>        (run in source/; same packages as build.mjs)
// trim = everything that wears the texture atlas, sr / sb = blue-light lenses on the left / right half of the roof.
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { weld, level, join, outward, ready } from './mesh.mjs';

const RAW = process.argv[2], OUT = '../assets/cars';
await MeshoptEncoder.ready; await ready;
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const io = new NodeIO().setLogger(quiet).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const moved = (p, d, flip = 1) => { const P = p.P.slice(), N = p.N.slice(); for (let i = 0; i < P.length; i += 3) { P[i] = (P[i] - d[0]) * flip; P[i + 1] -= d[1]; P[i + 2] -= d[2]; N[i] *= flip; } return { ...p, P, N }; };
const turned = g => { for (let i = 0; i < g.idx.length; i += 3) [g.idx[i], g.idx[i + 1]] = [g.idx[i + 1], g.idx[i]]; return g; };

const index = {};
for (const name of ['ambulance', 'firetruck']) {
	const head = JSON.parse(fs.readFileSync(path.join(RAW, name + '.json')));
	const raw = head.parts.map(p => { const b = fs.readFileSync(path.join(RAW, `${name}.${p.node}.${p.mat}.bin`)), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = p.tris; return { ...p, n, P: f.slice(0, n * 9), N: f.slice(n * 9, n * 18), U: f.slice(n * 18) }; });
	raw.forEach(outward);
	const doc = new Document(); doc.setLogger(quiet); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE }); doc.createExtension(KHRMeshQuantization).setRequired(true);
	const buf = doc.createBuffer(), scene = doc.createScene(), stat = {};
	const put = (key, g, lv) => {
		if (!g.idx.length) return; const n = g.pos.length / 3, acc = (t, a) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf), prim = doc.createPrimitive();
		prim.setAttribute('POSITION', acc('VEC3', new Float32Array(g.pos))).setAttribute('NORMAL', acc('VEC3', new Float32Array(g.nor)))
			.setAttribute('TEXCOORD_0', acc('VEC2', new Uint16Array(g.uv.map(v => Math.max(0, Math.min(1, v)) * 65535))).setNormalized(true)).setIndices(acc('SCALAR', n < 65536 ? new Uint16Array(g.idx) : new Uint32Array(g.idx)));
		scene.addChild(doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(prim))); stat[lv] = (stat[lv] || 0) + g.idx.length / 3;
	};
	const count = raw.reduce((a, p) => a + p.n, 0);
	for (const [sfx, budget, err] of [['_hi', 34000, .001], ['', 11000, .004]]) for (const p of raw) {
		const wh = p.node.startsWith('wheel') && head[p.node], few = p.n < 150;
		put(`${p.node}.${p.mat}${sfx}`, level(weld([wh ? moved(p, wh.at) : p]), few ? p.n : p.n * Math.min(1, budget / count) + 60, err), sfx || 'mid');
	}
	const B = { trim: 3400, glass: 90, head: 40, tail: 40, sr: 40, sb: 40 }, by = {};
	for (const p of raw) if (!p.node.startsWith('wheel')) (by[p.mat] ||= []).push(p.mat === 'glass' ? { ...p, U: p.U.map((_, i) => head.dark[i % 2]) } : p);
	for (const k in by) if (k !== 'glass') {
		const g = level(weld(by[k], 4), B[k], .006);
		if (k === 'trim') join(g, level(weld(by.glass, 1.5), B.glass, .01)); // windows are plain dark far away
		if (k === 'trim') for (const w of ['wheelF', 'wheelR']) for (const s of [1, -1]) { // both wheels of the axle, the right one mirrored
			const p = raw.find(q => q.node === w), at = head[w].at, m = level(weld([moved(p, at, s)], 1.5), 90, .03);
			for (let i = 0; i < m.pos.length; i += 3) { m.pos[i] += at[0] * s; m.pos[i + 1] += at[1]; m.pos[i + 2] += at[2]; }
			join(g, s < 0 ? turned(m) : m);
		}
		put('far.' + k, g, 'far');
	}
	await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10 }));
	const bin = await io.writeBinary(doc); fs.writeFileSync(`${OUT}/${name}.glb`, bin);
	const r = v => v.map(x => +x.toFixed(3));
	index[name] = { size: head.size.map(r), glass: head.glass.map(r), plateF: r(head.plateF), plateR: r(head.plateR), wF: r(head.wheelF.at), wR: r(head.wheelR.at), R: +head.wheelR.R.toFixed(3) };
	console.log(name, (bin.length / 1024).toFixed(0) + 'KB', JSON.stringify(stat));
}
fs.writeFileSync('src/truckindex.json', '{\n' + Object.entries(index).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
