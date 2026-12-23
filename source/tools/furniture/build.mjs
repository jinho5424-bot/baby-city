// Furniture and small things from Poly Haven (CC0) -> assets/room/<name>.glb
//   node source/tools/furniture/build.mjs <folder with <name>/m.gltf as downloaded, 1k> <out folder> [name ...]
// models.json: name -> [triangles, texture size, which of the objects in the file (all when missing)]. Everything is stood on the floor, centred, joined per material, simplified, and its
// textures are shrunk to WebP. Needs @gltf-transform/core, extensions, functions, meshoptimizer and sharp (not installed with the game).
import fs from 'fs';
import path from 'path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, dedup, weld, meshopt, simplify, flatten, join, textureCompress, center, dequantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

await Promise.all([MeshoptEncoder.ready, MeshoptSimplifier.ready]);
const [src, out, ...only] = process.argv.slice(2);
const LIST = JSON.parse(fs.readFileSync(new URL('models.json', import.meta.url)));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const tris = doc => { let n = 0; for (const m of doc.getRoot().listMeshes()) for (const p of m.listPrimitives()) n += (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3; return n; };
fs.mkdirSync(out, { recursive: true });
let sum = 0;
for (const name of only.length ? only : Object.keys(LIST)) {
	const [want, size, part] = LIST[name] || [6000, 512], doc = await io.read(path.join(src, name, 'm.gltf')), root = doc.getRoot();
	for (const a of root.listAnimations()) a.dispose();
	if (part) for (const n of root.listNodes()) if (n.getMesh() && !new RegExp(part).test(n.getName())) n.dispose();
	for (const m of root.listMeshes()) for (const p of m.listPrimitives()) for (const s of p.listSemantics()) if (/COLOR|TANGENT|TEXCOORD_[1-9]/.test(s)) p.setAttribute(s, null);
	await doc.transform(prune(), dedup(), flatten(), join({ keepNamed: false }), weld(), center({ pivot: 'below' }));
	const n0 = tris(doc);
	// a loose error limit: the triangle count decides, not the distance
	for (let i = 0; i < 3 && tris(doc) > want * 1.1; i++) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: want / tris(doc), error: [.004, .012, .03][i], lockBorder: false }));
	await doc.transform(
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], slots: /baseColor/, quality: 82, effort: 6 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size, size], slots: /normal/, quality: 76, effort: 6 }),
		textureCompress({ encoder: sharp, targetFormat: 'webp', resize: [size / 2, size / 2], slots: /metallicRoughness|occlusion|emissive/, quality: 70, effort: 6 }),
		prune(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
	const f = path.join(out, name + '.glb'); await io.write(f, doc);
	const b = getBounds(root.listScenes()[0]), s = [0, 1, 2].map(i => (b.max[i] - b.min[i]).toFixed(2)).join(' x '), kb = fs.statSync(f).size / 1024; sum += kb;
	console.log(name.padEnd(28), String(n0 | 0).padStart(7), '->', String(tris(doc) | 0).padStart(6), s.padEnd(20), kb.toFixed(0) + ' KB', root.listMaterials().map(m => m.getAlphaMode()[0]).join(''));
}
console.log('total', (sum / 1024).toFixed(2), 'MB');
