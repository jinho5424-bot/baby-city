// The guns made ready by extract.py and textures.py -> assets/weapons/<gun>.glb, one mesh per moving part (body, mag, slide, bolt, pump, cyl, barrels, cover, head).
//   node source/tools/guns/build.mjs <folder with <gun>/m.glb and its pictures> <folder with the downloads> <out folder> [gun ...]
// Needs @gltf-transform/core, extensions, functions, meshoptimizer and sharp (not installed with the game).
import fs from 'fs';
import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, meshopt, simplify, joinPrimitives, textureCompress, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const [src, down, out, ...only] = process.argv.slice(2);
const LIST = JSON.parse(fs.readFileSync(new URL('guns.json', import.meta.url)));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = doc => { let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return n | 0; };
let sum = 0;
for (const name of only.length ? only : Object.keys(LIST)) {
	const L = LIST[name], dir = path.join(src, name), doc = await io.read(path.join(dir, 'm.glb')), root = doc.getRoot(), T = L.tex, [W, H] = T ? [].concat(T.size, T.size) : [];
	const pic = async (file, n) => doc.createTexture(n).setImage(await sharp(file).png().toBuffer()).setMimeType('image/png');
	let one = null; const plain = {};
	if (T) {
		const orm = await pic(dir + '/orm.png', 'orm'); one = doc.createMaterial(name).setBaseColorTexture(await pic(dir + '/color.png', 'color')).setMetallicRoughnessTexture(orm).setOcclusionTexture(orm).setMetallicFactor(1).setRoughnessFactor(1);
		if (fs.existsSync(dir + '/normal.png')) one.setNormalTexture(await pic(dir + '/normal.png', 'normal'));
	} else for (const k in L.plain) { const q = L.plain[k], m = plain[k] = doc.createMaterial(k).setBaseColorFactor([...q.color, 1]).setRoughnessFactor(q.rough).setMetallicFactor(q.metal); if (q.map) { m.setBaseColorTexture(await pic(path.join(down, q.map), 'color')); m.setBaseColorFactor([...q.color.map(v => Math.min(1, v * 1.6)), 1]); } }
	for (const mesh of root.listMeshes()) {
		const by = new Map();
		for (const p of mesh.listPrimitives()) {
			for (const s of p.listSemantics()) if (!/^(POSITION|NORMAL|TEXCOORD_0)$/.test(s)) p.setAttribute(s, null);
			const was = p.getMaterial()?.getName() || '';
			if (T && T.set[0].at) { // its own corner of the shared picture
				const s = T.set.find(s => was.startsWith(s.mat)); if (!s) throw new Error(name + ': no place for material ' + was);
				const uv = p.getAttribute('TEXCOORD_0').clone(), v = [0, 0]; for (let i = 0; i < uv.getCount(); i++) { uv.getElement(i, v); uv.setElement(i, [(s.at[0] + v[0] * s.at[2]) / W, (s.at[1] + v[1] * s.at[2]) / H]); } p.setAttribute('TEXCOORD_0', uv);
			}
			const mat = one || plain[was] || plain['*']; p.setMaterial(mat); if (!by.has(mat)) by.set(mat, []); by.get(mat).push(p);
		}
		for (const [, l] of by) if (l.length > 1) { const j = joinPrimitives(l); for (const p of l) { mesh.removePrimitive(p); p.dispose(); } mesh.addPrimitive(j); }
	}
	await doc.transform(prune(), dedup(), weld()); const n0 = tris(doc);
	for (let i = 0; i < 3 && L.tris && tris(doc) > L.tris * 1.1; i++) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: L.tris / tris(doc), error: [.002, .005, .01][i], lockBorder: false }));
	await doc.transform(
		textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor/, quality: 84, effort: 6, ...(T ? {} : { resize: [512, 512] }) }), textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, quality: 82, effort: 6 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /metallicRoughness|occlusion/, resize: T ? [W / 2, H / 2] : undefined, quality: 78, effort: 6 }), prune(), unpartition(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
	const f = path.join(out, name + '.glb'); await io.write(f, doc); const kb = fs.statSync(f).size / 1024; sum += kb;
	console.log(name.padEnd(12), String(n0).padStart(6), '->', String(tris(doc)).padStart(5), kb.toFixed(0).padStart(5) + ' KB', root.listNodes().map(n => n.getName()).join(' '));
}
console.log('total', (sum / 1024).toFixed(2), 'MB');
