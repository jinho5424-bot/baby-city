// One Rocketbox avatar -> assets/people/<name>.glb: node build.mjs <FBX2glTF .glb> <folder made by textures.py> <out .glb>
// Keeps the detailed mesh and its skeleton, attaches the textures and stores the mean clothes / hair colours for recolouring.
// Needs @gltf-transform/core, extensions, functions and meshoptimizer (not installed with the game).
import fs from 'fs'; import path from 'path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTTextureWebP } from '@gltf-transform/extensions';
import { prune, dedup, weld, meshopt } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
await MeshoptEncoder.ready;
const [raw, dir, out] = process.argv.slice(2);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const doc = await io.read(raw), root = doc.getRoot(), info = JSON.parse(fs.readFileSync(path.join(dir, 'info.json')));
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const n of root.listNodes()) if (n.getMesh() && !/hipoly/.test(n.getName())) n.dispose();
for (const n of root.listNodes()) if (/Footsteps/.test(n.getName())) n.dispose();
for (const a of root.listAnimations()) a.dispose();
for (const t of root.listTextures()) t.dispose();
const tex = n => { const f = path.join(dir, n + '.webp'); return fs.existsSync(f) ? doc.createTexture(n).setMimeType('image/webp').setImage(fs.readFileSync(f)) : null; };
for (const m of root.listMaterials()) {
	let k = m.getName().replace(/_acu$/, '').replace(/^[^_]*_/, ''); if (k === 'opacity') k = 'hair';
	m.setName(k).setMetallicFactor(0).setRoughnessFactor(k === 'hair' ? .55 : 1).setBaseColorFactor([1, 1, 1, 1]).setExtras({});
	m.setBaseColorTexture(tex(k + '_c')).setNormalTexture(tex(k + '_n'));
	const q = tex(k + '_m'); if (q) m.setMetallicRoughnessTexture(q); else m.setRoughnessFactor(k === 'hair' ? .55 : .6);
	if (k === 'hair' || k === 'glasses') m.setAlphaMode('MASK').setAlphaCutoff(.4).setDoubleSided(true); else m.setAlphaMode('OPAQUE');
	if (k === 'body') m.setExtras({ T: info.T, B: info.B, F: info.F, skin: info.skin });
	if (k === 'head') m.setExtras({ face: info.face });
	if (k === 'hair') m.setExtras({ H: info.hair });
}
for (const me of root.listMeshes()) for (const p of me.listPrimitives()) for (const s of p.listSemantics()) if (/COLOR|TEXCOORD_1/.test(s)) p.setAttribute(s, null);
await doc.transform(prune({ keepLeaves: true }), dedup(), weld(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));
await io.write(out, doc);
