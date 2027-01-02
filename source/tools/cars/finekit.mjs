// Tools for fine.mjs: shapes that go into the shared trim material (a swatch and a shade per corner), rays against a car model, the file writer.
import fs from 'fs';
import { Document, NodeIO } from '@gltf-transform/core';
import { EXTMeshoptCompression, KHRMeshQuantization } from '@gltf-transform/extensions';
import { quantize, reorder } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { read, THREE } from './glbread.mjs';
import { MeshBVH } from 'three-mesh-bvh';
import { SW, openLid } from '../../src/carfine.js';
export { THREE, SW };
const V3 = THREE.Vector3, Q = new THREE.Quaternion(), ONE = new V3(1, 1, 1);
export const v3 = (...a) => new V3(...a);

// ---- shapes
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function rbox(w, h, d, r = .004) { // a box with rounded edges along z; how fine they are depends on its size: keys are plain boxes, panels get a chamfer too
	const big = Math.max(w, h); if (big < .032 || r < .0025) return box(w, h, d);
	r = Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4); const s = new THREE.Shape(), x = w / 2, y = h / 2, fine = big > .11, c = fine ? Math.min(r * .5, d * .3) : 0;
	s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y);
	const g = new THREE.ExtrudeGeometry(s, { depth: d - 2 * c, bevelEnabled: c > 0, bevelThickness: c, bevelSize: c, bevelOffset: -c, bevelSegments: 1, curveSegments: r > .025 ? 3 : r > .011 ? 2 : 1 }); g.translate(0, 0, -d / 2 + c); return g;
}
export const cyl = (r0, r1, h, n = 12, open = false) => new THREE.CylinderGeometry(r0, r1, h, n, 1, open); // along y
export const rod = (r, l, n = 10) => cyl(r, r, l, n).rotateX(Math.PI / 2); // along z
export const ring = (R, r, n = 24, m = 6) => new THREE.TorusGeometry(R, r, m, n); // in the xy plane
export const boot = (r0, r1, l, n = 9) => new THREE.LatheGeometry([0, 1, 2, 3, 4].map(i => new THREE.Vector2((r0 + (r1 - r0) * i / 4) * (i % 2 ? .78 : 1), l * i / 4)), n); // a rubber bellows along y
export const disc = (R, n = 24) => new THREE.CircleGeometry(R, n); // faces +z
export const ann = (a, b, n = 24, t0 = 0, t1 = Math.PI * 2) => new THREE.RingGeometry(a, b, n, 1, t0, t1);
export function tube(pts, r, m = 8, per = 5) { const c = new THREE.CatmullRomCurve3(pts.map(p => p.isVector3 ? p : v3(...p)), false, 'catmullrom', .35); return new THREE.TubeGeometry(c, Math.max(2, (pts.length - 1) * per), r, m, false); }
export function coil(R, r, h, turns, m = 4) { const P = []; const n = Math.round(turns * 7); for (let i = 0; i <= n; i++) { const a = i / n * turns * Math.PI * 2; P.push(v3(Math.cos(a) * R, i / n * h, Math.sin(a) * R)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P), n, r, m, false); }

// ---- letters and figures as thin strokes, height 1, width .6 (our own little type)
const G = { '0': ['0 0 6 0 6 10 0 10 0 0'], '1': ['1 8 3 10 3 0'], '2': ['0 10 6 10 6 5 0 5 0 0 6 0'], '3': ['0 10 6 10 6 0 0 0', '1 5 6 5'], '4': ['0 10 0 5 6 5', '5 10 5 0'], '5': ['6 10 0 10 0 5 6 5 6 0 0 0'], '6': ['6 10 0 10 0 0 6 0 6 5 0 5'], '7': ['0 10 6 10 2 0'], '8': ['0 0 6 0 6 10 0 10 0 0', '0 5 6 5'], '9': ['6 5 0 5 0 10 6 10 6 0 0 0'], A: ['0 0 3 10 6 0', '1 4 5 4'], B: ['0 0 0 10 5 10 5 5 0 5 6 5 6 0 0 0'], C: ['6 10 0 10 0 0 6 0'], D: ['0 0 0 10 4 10 6 8 6 2 4 0 0 0'], E: ['6 10 0 10 0 0 6 0', '0 5 5 5'], F: ['6 10 0 10 0 0', '0 5 5 5'], G: ['6 10 0 10 0 0 6 0 6 5 3 5'], H: ['0 0 0 10', '6 0 6 10', '0 5 6 5'], I: ['3 0 3 10'], K: ['0 0 0 10', '6 10 0 5 6 0'], L: ['0 10 0 0 6 0'], M: ['0 0 0 10 3 5 6 10 6 0'], N: ['0 0 0 10 6 0 6 10'], O: ['0 0 6 0 6 10 0 10 0 0'], P: ['0 0 0 10 6 10 6 5 0 5'], R: ['0 0 0 10 6 10 6 5 0 5', '3 5 6 0'], S: ['6 10 0 10 0 5 6 5 6 0 0 0'], T: ['0 10 6 10', '3 10 3 0'], U: ['0 10 0 0 6 0 6 10'], V: ['0 10 3 0 6 10'], W: ['0 10 1 0 3 6 5 0 6 10'], X: ['0 0 6 10', '0 10 6 0'], Y: ['0 10 3 5 6 10', '3 5 3 0'], Z: ['0 10 6 10 0 0 6 0'], '/': ['0 0 6 10'], '-': ['1 5 5 5'], '.': ['3 0 3 1'], ' ': [] };
// strokes of a text as [[x0, y0, x1, y1]...], starting at 0, h high
export function strokes(t, h) { const o = []; let x = 0; for (const c of t) { for (const s of G[c] || []) { const n = s.split(' ').map(Number); for (let i = 0; i + 3 < n.length; i += 2) o.push([x + n[i] * h / 10, n[i + 1] * h / 10, x + n[i + 2] * h / 10, n[i + 3] * h / 10]); } x += h * .85; } return { s: o, w: x - h * .25 }; }

// ---- a set of parts: node name -> corners in the trim's format
export class Kit {
	constructor() { this.n = {}; }
	node(k) { return this.n[k] ||= { pos: [], nor: [], pal: [], ao: [], idx: [] }; }
	// g: geometry, sw: swatch, m: Matrix4 or null, ao: shade (number or function of a corner)
	add(k, g, sw, m, ao = 1) {
		const o = this.node(k), P = g.attributes.position, N = g.attributes.normal, I = g.index, n = I ? I.count : P.count, at = new Map(), p = new V3(), q = new V3(), nm = m && new THREE.Matrix3().getNormalMatrix(m), flip = m && m.determinant() < 0;
		const put = i => {
			p.fromBufferAttribute(P, i); q.fromBufferAttribute(N, i); if (m) { p.applyMatrix4(m); q.applyMatrix3(nm).normalize(); }
			const key = [p.x, p.y, p.z].map(v => Math.round(v * 2e4)).concat([q.x, q.y, q.z].map(v => Math.round(v * 30))).join(); let v = at.get(key);
			if (v === undefined) { v = o.pal.length; at.set(key, v); o.pos.push(p.x, p.y, p.z); o.nor.push(q.x, q.y, q.z); o.pal.push(sw); o.ao.push(typeof ao === 'function' ? ao(p, q) : ao); } return v;
		};
		for (let i = 0; i < n; i += 3) { const a = put(I ? I.getX(i) : i), b = put(I ? I.getX(i + 1) : i + 1), c = put(I ? I.getX(i + 2) : i + 2); if (a === b || b === c || a === c) continue; flip ? o.idx.push(a, c, b) : o.idx.push(a, b, c); }
		return this;
	}
	mark(w) { if (process.env.LOG) { const n = Object.values(this.n).reduce((a, o) => a + o.idx.length / 3, 0); console.log('   ', w.padEnd(12), n - (this.was || 0)); this.was = n; } }
	tris() { return Object.fromEntries(Object.entries(this.n).map(([k, o]) => [k, o.idx.length / 3])); }
}
export const at = (x, y, z, rx = 0, ry = 0, rz = 0, s = 1) => new THREE.Matrix4().compose(v3(x, y, z), Q.clone().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === 'number' ? v3(s, s, s) : v3(...s));
// a place on a surface: z goes out along n, y as far up as it can
export function on(p, n, up = v3(0, 1, 0), off = 0) { const z = n.clone().normalize(), x = new V3().crossVectors(up, z); if (x.lengthSq() < 1e-6) x.set(1, 0, 0); x.normalize(); const y = new V3().crossVectors(z, x); return new THREE.Matrix4().makeBasis(x, y, z).setPosition(p.clone().addScaledVector(z, off)); }
export const mul = (m, ...a) => m.clone().multiply(at(...a));
// from one point to another: a rod along z of length 1 is stretched between them
export function between(a, b) { const d = b.clone().sub(a), l = d.length(); return { m: new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(.5), Q.clone().setFromUnitVectors(v3(0, 0, 1), d.normalize()), ONE), l }; }

// ---- the car as something to shoot rays at
export async function car(name, index) {
	const M = await read(name + '_hi'), mid = await read(name), I = index[name], parts = [];
	const b0 = M['body.trim']; b0.idx = openLid(name, i => [b0.p[i * 3], b0.p[i * 3 + 1], b0.p[i * 3 + 2]], b0.idx);
	const add = (key, off, tag) => { const g = M[key]; if (g) parts.push({ key, tag, p: g.p, idx: g.idx, off }); };
	for (const t of ['trim', 'paint', 'glass', 'head', 'tail', 'lens']) { add('body.' + t, [0, 0, 0], t); add('door.' + t, I.door || [0, 0, 0], t); }
	const make = tags => { const pos = [], own = []; for (const q of parts) if (tags.includes(q.tag)) for (const i of q.idx) { pos.push(q.p[i * 3] + q.off[0], q.p[i * 3 + 1] + q.off[1], q.p[i * 3 + 2] + q.off[2]); } for (const q of parts) if (tags.includes(q.tag)) for (let t = 0; t < q.idx.length / 3; t++) own.push(q);
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3)); const ix = new Uint32Array(pos.length / 3).map((_, i) => i); g.setIndex(new THREE.BufferAttribute(ix.slice(), 1)); const b = new MeshBVH(g, { indirect: true }); return { b, own }; };
	const sets = new Map(), set = t => { if (!sets.has(t)) sets.set(t, make(t.split(' '))); return sets.get(t); }, R = new THREE.Ray();
	// first thing hit from o along d within max: { p, n (towards o), key, tag, d }
	const hit = (o, d, max = 9, tags = 'trim paint') => { const s = set(tags); R.origin.copy(o); R.direction.copy(d).normalize(); const h = s.b.raycastFirst(R, THREE.DoubleSide); if (!h || h.distance > max) return null; const n = h.face.normal.clone(); if (n.dot(R.direction) > 0) n.negate(); const q = s.own[h.faceIndex]; return { p: h.point.clone(), n, key: q.key, tag: q.tag, d: h.distance }; };
	// what the kit holds by now counts as part of the car from here on
	const grow = kit => { for (const key of ['body.trim', 'door.trim']) if (kit.n[key]) parts.push({ key, tag: 'trim', p: kit.n[key].pos.slice(), idx: kit.n[key].idx.slice(), off: key === 'door.trim' ? I.door : [0, 0, 0] }); sets.clear(); };
	return { name, M, mid, I, hit, grow };
}

// ---- writing
await MeshoptEncoder.ready;
const quiet = { debug() { }, info() { }, warn: console.warn, error: console.error };
const io = new NodeIO().setLogger(quiet).registerExtensions([EXTMeshoptCompression, KHRMeshQuantization]).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
export async function write(kit, file) {
	const doc = new Document().setLogger(quiet), buf = doc.createBuffer(), scene = doc.createScene('fine'), mat = doc.createMaterial('trim'); doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
	for (const k in kit.n) {
		const g = kit.n[k], nv = g.pal.length, acc = (a, t) => doc.createAccessor().setType(t).setArray(a).setBuffer(buf); if (!g.idx.length) continue;
		const uv = new Float32Array(nv * 2), c = new Uint8Array(nv * 4).fill(255); for (let i = 0; i < nv; i++) { uv[i * 2] = g.pal[i]; c[i * 4] = c[i * 4 + 1] = c[i * 4 + 2] = Math.round(g.ao[i] * 255); }
		const prim = doc.createPrimitive().setMaterial(mat).setIndices(acc(nv < 65536 ? new Uint16Array(g.idx) : new Uint32Array(g.idx), 'SCALAR')).setAttribute('POSITION', acc(new Float32Array(g.pos), 'VEC3')).setAttribute('NORMAL', acc(new Float32Array(g.nor), 'VEC3')).setAttribute('TEXCOORD_0', acc(uv, 'VEC2')).setAttribute('COLOR_0', acc(c, 'VEC4').setNormalized(true));
		scene.addChild(doc.createNode(k).setMesh(doc.createMesh(k).addPrimitive(prim)));
	}
	await doc.transform(reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL)$/, quantizePosition: 16, quantizeNormal: 10 }));
	const bin = await io.writeBinary(doc); fs.writeFileSync(file, bin); return bin.length;
}
