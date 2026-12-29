// Step 2 of building assets/cars: raw triangles from extract.py -> three detail levels -> compact .glb files.
//   npm i --no-save @gltf-transform/core @gltf-transform/extensions @gltf-transform/functions
//   node tools/cars/build.mjs <raw dir> [name ...]        (run in source/, after extract.py)
// With names only those cars are built: their colours go to the end of the palette and every other car stays as it is.
// <name>.glb holds the medium and far levels (all a phone needs), <name>_hi.glb the full one.
// Everything that is not paint, glass or a lamp shares one material: uv.x picks a swatch in src/carpalette.json, COLOR_0 is ambient occlusion.
import fs from 'fs';
import path from 'path';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { MeshoptSimplifier as MS } from 'meshoptimizer/simplifier';

const RAW = process.argv[2], OUT = '../assets/cars';
await MeshoptEncoder.ready; await MS.ready;
const CARS = JSON.parse(fs.readFileSync('tools/cars/cars.json'));
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const io = new NodeIO().setLogger(quiet).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });

// ---- shared palette
const only = process.argv.slice(3), IDX = 'src/carindex.json', PAL = 'src/carpalette.json';
const palette = only.length ? JSON.parse(fs.readFileSync(PAL)) : [], palKey = new Map(palette.map((c, i) => [JSON.stringify(c), i]));
const swatch = ([name, r, g, b, m, ro]) => {
	// very dark or mirror-like Blender values look wrong in the game's lighting: keep them in a sane range
	const lum = Math.max(r, g, b), lift = lum < .012 ? .012 - lum : 0, c = [r + lift, g + lift, b + lift].map(v => Math.min(.92, v));
	const k = JSON.stringify([...c.map(v => +v.toFixed(3)), +m.toFixed(2), +Math.max(.06, ro).toFixed(2)]);
	if (!palKey.has(k)) { palKey.set(k, palette.length); palette.push(JSON.parse(k)); }
	return palKey.get(k);
};

// ---- triangles -> indexed mesh (welds identical corners)
function weld(parts, soft = 40) {
	const map = new Map(), pos = [], nor = [], pal = [], ao = [], idx = [];
	for (const { n, P, N, I, A, S } of parts) for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) {
		const i = t * 3 + k, s = S[I[t]];
		const key = [Math.round(P[i * 3] * 2e4), Math.round(P[i * 3 + 1] * 2e4), Math.round(P[i * 3 + 2] * 2e4), Math.round(N[i * 3] * soft), Math.round(N[i * 3 + 1] * soft), Math.round(N[i * 3 + 2] * soft), s].join();
		let v = map.get(key);
		if (v === undefined) { v = pal.length; map.set(key, v); pos.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nor.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); pal.push(s); ao.push(A[i]); }
		idx.push(v);
	}
	return { pos: new Float32Array(pos), nor: new Float32Array(nor), pal, ao, idx: new Uint32Array(idx) };
}
// simplify to about `tris` triangles, then drop unused vertices
function level(m, tris, err, flags = ['Prune']) {
	let idx = m.idx;
	const n = m.pal.length, at = new Float32Array(n * 4);
	for (let i = 0; i < n; i++) { at[i * 4] = m.nor[i * 3]; at[i * 4 + 1] = m.nor[i * 3 + 1]; at[i * 4 + 2] = m.nor[i * 3 + 2]; at[i * 4 + 3] = m.pal[i]; }
	for (let e = err; idx.length / 3 > tris * 1.1 && e < .1; e *= 1.5) idx = MS.simplifyWithAttributes(m.idx, m.pos, 3, at, 4, [.25, .25, .25, .05], null, Math.floor(tris) * 3, e, flags)[0];
	if (flags.rough && idx.length / 3 > tris * 2.4) idx = MS.simplifySloppy(m.idx, m.pos, 3, null, Math.floor(tris * 1.3) * 3, .2)[0]; // spokes and wheel nuts that will not merge
	const re = new Map(), o = { pos: [], nor: [], pal: [], ao: [], idx: [] };
	for (const v of idx) {
		let k = re.get(v);
		if (k === undefined) { k = re.size; re.set(v, k); o.pos.push(m.pos[v * 3], m.pos[v * 3 + 1], m.pos[v * 3 + 2]); o.nor.push(m.nor[v * 3], m.nor[v * 3 + 1], m.nor[v * 3 + 2]); o.pal.push(m.pal[v]); o.ao.push(m.ao[v]); }
		o.idx.push(k);
	}
	return o;
}

const load = (name, head) => head.parts.map(p => {
	const b = fs.readFileSync(path.join(RAW, `${name}.${p.node}.${p.mat}.bin`)), f = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), n = p.tris;
	return { ...p, n, P: f.subarray(0, n * 9), N: f.subarray(n * 9, n * 18), I: f.subarray(n * 18, n * 19), A: f.subarray(n * 19, n * 22) };
});
// a part moved so that its own pivot is the origin (keeps wheels, door and steering wheel ready to turn)
const shifted = (p, [x, y, z]) => { const P = new Float32Array(p.P); for (let i = 0; i < P.length; i += 3) { P[i] -= x; P[i + 1] -= y; P[i + 2] -= z; } return { ...p, P }; };
// tyres are round: below full detail they are turned on a lathe instead of being simplified into polygons
function splitTyre(p) {
	const isT = i => /^Tire|Black_Rubber/.test(p.names[p.I[i]]), keep = [], rad = i => Math.hypot(p.P[i * 3 + 1], p.P[i * 3 + 2]);
	let R = 0, ri = 9, x0 = 9, x1 = -9, sw = 0;
	for (let t = 0; t < p.n; t++) { if (!isT(t)) { keep.push(t); continue; } sw = p.I[t]; for (let k = 0; k < 3; k++) { const i = t * 3 + k, r = rad(i), x = p.P[i * 3]; R = Math.max(R, r); if (r > .5 * p.R) ri = Math.min(ri, r); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } }
	if (!R) return null;
	const pick = (a, w) => { const o = new Float32Array(keep.length * w); keep.forEach((t, i) => { for (let k = 0; k < w; k++) o[i * w + k] = a[t * w + k]; }); return o; };
	return { rim: { ...p, n: keep.length, P: pick(p.P, 9), N: pick(p.N, 9), I: pick(p.I, 1), A: pick(p.A, 3) }, R, ri: Math.max(ri, R * .6), x0, x1, sw };
}
function tyre({ R, ri, x0, x1, sw }, p, seg, both) {
	const b = (x1 - x0) * .16, prof = [[x1 - b * .3, ri], [x1, (ri + R) / 2], [x1 - b, R], [x0 + b, R], [x0, (ri + R) / 2], ...(both ? [[x0 + b * .3, ri]] : [])], P = [], N = [];
	const nrm = prof.map((_, i) => { const a = prof[Math.max(0, i - 1)], c = prof[Math.min(prof.length - 1, i + 1)], dx = c[0] - a[0], dr = c[1] - a[1], l = Math.hypot(dx, dr); return [dr / l, -dx / l]; });
	const v = (i, j) => { const a = j / seg * Math.PI * 2, [x, r] = prof[i], [nx, nr] = nrm[i]; P.push(x, r * Math.cos(a), r * Math.sin(a)); N.push(nx, nr * Math.cos(a), nr * Math.sin(a)); };
	for (let i = 0; i < prof.length - 1; i++) for (let j = 0; j < seg; j++) { v(i, j); v(i + 1, j); v(i + 1, j + 1); v(i, j); v(i + 1, j + 1); v(i, j + 1); }
	// outward winding
	const n = P.length / 9, e = [P[3] - P[0], P[4] - P[1], P[5] - P[2]], f = [P[6] - P[0], P[7] - P[1], P[8] - P[2]], cx = e[1] * f[2] - e[2] * f[1], cy = e[2] * f[0] - e[0] * f[2];
	if (cx * N[0] + cy * N[1] < 0) for (const a of [P, N]) for (let t = 0; t < n; t++) for (let k = 0; k < 3; k++) [a[t * 9 + 3 + k], a[t * 9 + 6 + k]] = [a[t * 9 + 6 + k], a[t * 9 + 3 + k]];
	return { n, P: new Float32Array(P), N: new Float32Array(N), I: new Float32Array(n).fill(sw), A: new Float32Array(n * 3).fill(1), S: p.S };
}
const join = (a, b) => { const k = a.pal.length; for (const f of ['pos', 'nor', 'pal', 'ao']) a[f].push(...b[f]); a.idx.push(...b.idx.map(i => i + k)); return a; };

const index = only.length ? JSON.parse(fs.readFileSync(IDX)) : {};
let total = 0;
for (const name of only.length ? only : Object.keys(CARS)) {
	const head = JSON.parse(fs.readFileSync(path.join(RAW, name + '.json')));
	const S = head.palette.map(swatch), raw = load(name, head).map(p => ({ ...p, S, names: head.palette.map(q => q[0]) })), at = head.at;
	const pivot = { wheelF: at.wF, wheelR: at.wR, door: at.door, steer: at.steer };
	const nodes = {};
	for (const p of raw) if (p.node !== 'cabin') (nodes[p.node] ||= {})[p.mat] = pivot[p.node] ? shifted(p, pivot[p.node]) : p;
	const cabin = raw.filter(p => p.node === 'cabin');
	const count = o => Object.values(o).reduce((a, p) => a + p.n, 0);
	const file = levels => {
		const doc = new Document().setLogger(quiet), buf = doc.createBuffer(), scene = doc.createScene(name), mats = {}, stat = {};
		doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
		const put = (nodeName, mat, g) => {
			if (!g.idx.length) return;
			stat[nodeName] = (stat[nodeName] || 0) + g.idx.length / 3;
			const nv = g.pal.length, acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
			const prim = doc.createPrimitive().setMaterial(mats[mat] ||= doc.createMaterial(mat)).setIndices(acc(nv < 65536 ? new Uint16Array(g.idx) : new Uint32Array(g.idx), 'SCALAR'))
				.setAttribute('POSITION', acc(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nor), 'VEC3'));
			if (mat === 'trim') {
				const uv = new Float32Array(nv * 2), c = new Uint8Array(nv * 4);
				for (let i = 0; i < nv; i++) { uv[i * 2] = g.pal[i]; const a = Math.round(g.ao[i] * 255); c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = a; c[i * 4 + 3] = 255; }
				prim.setAttribute('TEXCOORD_0', acc(uv, 'VEC2')).setAttribute('COLOR_0', acc(c, 'VEC4').setNormalized(true));
			}
			scene.addChild(doc.createNode(nodeName + '.' + mat).setMesh(doc.createMesh(nodeName + '.' + mat).addPrimitive(prim)));
		};
		for (const [sfx, budget, wheel, err] of levels) {
			const bodyN = count(nodes.body) + count(cabin) + count(nodes.door || {}), k = Math.min(1, budget / bodyN);
			for (const nd in nodes) for (const mat in nodes[nd]) {
				const p = { ...nodes[nd][mat] }, extra = nd === 'body' && mat === 'trim' ? cabin : [], m = weld([p, ...extra]); for (const c of extra) p.n += c.n;
				const t = nd.startsWith('wheel') ? wheel : nd === 'steer' ? Math.min(900, wheel * .4) : p.n * (p.n < 500 ? Math.max(k, .6) : mat === 'paint' ? Math.min(1, k * 1.3) : k);
				const T = nd.startsWith('wheel') && wheel < 1000 ? splitTyre({ ...p, R: at.wF[1] }) : null;
				put(nd + sfx, mat, T ? join(level(weld([T.rim]), wheel - 288, err), level(weld([tyre(T, p, 36, false)]), 1e9, 0)) : level(m, t, err));
			}
		}
		return { doc, stat };
	};
	const far = [];
	const lo = file([['', 9000, 750, .008]]);
	{ // far level: whole car with wheels, one mesh per material
		const { doc } = lo, scene = doc.getRoot().listScenes()[0], buf = doc.getRoot().listBuffers()[0], mats = Object.fromEntries(doc.getRoot().listMaterials().map(m => [m.getName(), m]));
		const by = {};
		for (const p of raw) if (p.node !== 'steer' && p.node !== 'cabin') {
			const mat = p.mat === 'lens' ? 'trim' : p.mat, SS = p.mat === 'glass' ? S.map(() => swatch(['', .012, .016, .02, 0, .06])) : p.mat === 'lens' ? S.map(() => swatch(['', .5, .52, .55, .5, .15])) : S;
			if (!p.node.startsWith('wheel')) { (by[mat] ||= []).push({ ...p, S: SS }); continue; }
			const c = pivot[p.node], w = shifted(p, c), T = splitTyre({ ...w, R: at.wF[1] }); if (!T) throw new Error(name + ': no tyre');
			const rim = level(weld([T.rim], 3), 190, .012, Object.assign(['Prune'], { rough: true })), ty = level(weld([tyre(T, p, 18, false)]), 1e9, 0), one = join(rim, ty);
			for (const m of [1, -1]) far.push({ ...one, pos: one.pos.map((v, i) => i % 3 === 1 ? v + c[1] : i % 3 ? m * v + c[2] : m * (v + c[0])), nor: one.nor.map((v, i) => i % 3 === 1 ? v : m * v) });
		}
		const B = { paint: 1900, trim: 1500, head: 40, tail: 90, glass: 260 }, L = {};
		for (const mat in by) L[mat] = level(weld(by[mat], mat === 'glass' ? .4 : 1.5), B[mat], mat === 'glass' ? .004 : .012, mat === 'glass' ? [] : ['Prune']);
		if (L.glass) { join(L.trim, L.glass); delete L.glass; } // windows are thinned on their own, so that none of them goes missing
		for (const w of far) join(L.trim, w);
		for (const mat in L) {
			const g = L[mat]; if (!g.idx.length) continue;
			const nv = g.pal.length, acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf);
			const prim = doc.createPrimitive().setMaterial(mats[mat]).setIndices(acc(new Uint16Array(g.idx), 'SCALAR')).setAttribute('POSITION', acc(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nor), 'VEC3'));
			if (mat === 'trim') { const uv = new Float32Array(nv * 2), c = new Uint8Array(nv * 4).fill(255); for (let i = 0; i < nv; i++) { uv[i * 2] = g.pal[i]; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = Math.round(g.ao[i] * 255); } prim.setAttribute('TEXCOORD_0', acc(uv, 'VEC2')).setAttribute('COLOR_0', acc(c, 'VEC4').setNormalized(true)); }
			scene.addChild(doc.createNode('far.' + mat).setMesh(doc.createMesh('far.' + mat).addPrimitive(prim)));
			lo.stat.far = (lo.stat.far || 0) + g.idx.length / 3;
		}
	}
	const hi = file([['', 22000, 2300, .003]]);
	const sizes = [];
	for (const [f, { doc }] of [[name, lo], [name + '_hi', hi]]) {
		// quantised positions (~0.1 mm on a car), 10-bit normals; palette index stays a plain float
		await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 14, quantizeNormal: 10 }));
		const bin = await io.writeBinary(doc); fs.writeFileSync(`${OUT}/${f}.glb`, bin); sizes.push(bin.length); total += bin.length;
	}
	const r = v => v && v.map(x => +x.toFixed(3));
	index[name] = { size: head.size.map(r), fit: head.fit, ...Object.fromEntries(Object.entries(at).filter(([, v]) => v).map(([k, v]) => [k, r(v)])) };
	console.log(name.padEnd(8), sizes.map(s => (s / 1024).toFixed(0) + 'KB').join(' + '), 'mid', JSON.stringify(lo.stat), 'hi', JSON.stringify(hi.stat));
}
if (palette.length > 256) throw new Error('the palette holds 256 colours, not ' + palette.length);
fs.writeFileSync(PAL, JSON.stringify(palette));
fs.writeFileSync(IDX, '{\n' + Object.entries(index).map(([k, v]) => `${JSON.stringify(k)}: ${JSON.stringify(v)}`).join(',\n') + '\n}\n');
console.log('palette', palette.length, 'total', (total / 1024).toFixed(0) + 'KB');
