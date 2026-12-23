// People and cars as shapes that rays can hit, so mirrors and bounced light know them even when they are off the screen.
// Cars: their light far model, one copy per model, moved by a matrix. People: fourteen capsules between the joints, in
// the average colour of the clothes there. A small tree over everybody near the camera is rebuilt each frame.
import * as THREE from 'three';
import { MeshBVH, SAH } from 'three-mesh-bvh';
import { pack, average, weld, walker } from './bvh.js';

const MAX = 64, REC = 32, W = 256, CW = 1024, REACH = 90;
// joints a, b (see BONES in assets.js), radius, joint that gives the colour
const LIMBS = [[0, 2, .135, 0], [2, 4, .135, 2], [7, 11, .075, 3], [5, 5, .105, 5], [7, 8, .052, 7], [8, 9, .044, 8], [11, 12, .052, 11], [12, 13, .044, 12], [14, 15, .080, 14], [15, 16, .056, 15], [18, 19, .080, 18], [19, 20, .056, 19], [16, 17, .045, 16], [20, 21, .045, 20]];

export function createMovers() {
	const data = new Float32Array(W * (1 + MAX * REC / W) * 4), tex = new THREE.DataTexture(data, W, data.length / 4 / W, THREE.RGBAFormat, THREE.FloatType);
	let shapes = new Float32Array(CW * 64 * 4), used = 0, shapeTex = new THREE.DataTexture(shapes, CW, 64, THREE.RGBAFormat, THREE.FloatType);
	tex.needsUpdate = shapeTex.needsUpdate = true;
	const U = { uMov: { value: tex }, uMovN: { value: 0 }, uShapes: { value: shapeTex } };
	const inv = new THREE.Matrix4(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), col = new THREE.Color();

	// ---- cars
	const kinds = new Map();
	function shapeOf(g) {
		const u = g.userData, key = [u.type, u.V?.model || '', u.V?.real || '', u.real ? 1 : 0, u.kitKey || ''].join();
		if (kinds.has(key)) return kinds.get(key);
		const list = [], far = u.real && u.far, root = far || g, keep = far ? null : new Map(); g.updateWorldMatrix(true, true); inv.copy(g.matrixWorld).invert();
		if (far) far.traverse(o => o.updateMatrix());
		root.traverse(o => {
			if (!o.isMesh || !o.geometry?.attributes.position) return; if (!far) for (let p = o; p && p !== g; p = p.parent) if (!p.visible) return;
			const m = [].concat(o.material)[0]; if (!m || (m.transparent && m.opacity < .1)) return;
			if (far) { m4.identity(); for (let p = o; p && p !== far; p = p.parent) m4.premultiply(p.matrix); } else m4.multiplyMatrices(inv, o.matrixWorld);
			list.push([o.geometry, m, m4.clone()]);
		});
		const pos = [], cs = [], ks = [];
		for (const [geo, m, mat] of list) {
			const n = (geo.index ? geo.index.count : geo.attributes.position.count) / 3, G = n > 160 && !far ? weld(geo, .1) : geo; if (!G) continue;
			const P = G.attributes.position, I = G.index, C = m.vertexColors && G.attributes.color, N = I ? I.count : P.count, av = average(m.map), c = m.color || col.set(1, 1, 1);
			const kind = m === u.bodyMat || m === u.paintRef?.material ? 1 : m === u.head ? 2 : m === u.tail ? 3 : m.transparent || m.transmission > 0 ? 4 : 0;
			for (let i = 0; i + 2 < N; i += 3) {
				let r = 0, gr = 0, bl = 0; for (let k = 0; k < 3; k++) { const j = I ? I.getX(i + k) : i + k; v.fromBufferAttribute(P, j).applyMatrix4(mat); pos.push(v.x, v.y, v.z); if (C) { r += C.getX(j) / 3; gr += C.getY(j) / 3; bl += C.getZ(j) / 3; } else { r += 1 / 3; gr += 1 / 3; bl += 1 / 3; } }
				cs.push(kind === 4 ? pack(.012, .016, .02) : pack(r * c.r * av[0], gr * c.g * av[1], bl * c.b * av[2])); ks.push(kind);
			}
		}
		const n = cs.length; if (n < 8) { kinds.set(key, null); return null; }
		const P = new Float32Array(pos), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3)); geo.computeBoundingBox();
		const bvh = new MeshBVH(geo, { strategy: SAH, maxLeafTris: 4, maxDepth: 20, indirect: true }), root0 = bvh._roots[0], u32 = new Uint32Array(root0), u16 = new Uint16Array(root0), f32 = new Float32Array(root0), nodes = root0.byteLength / 32, ord = bvh._indirectBuffer;
		const leaf = i => u16[i * 16 + 15] === 0xffff, slot = new Int32Array(nodes); let inner = 0; for (let i = 0; i < nodes; i++) if (!leaf(i)) slot[i] = inner++;
		const first = used, tri0 = first + inner * 4, end = tri0 + n * 3;
		if (end * 4 > shapes.length) { // more room
			const rows = Math.ceil(end * 1.5 / CW), old = shapes; shapes = new Float32Array(CW * rows * 4); shapes.set(old); shapeTex.dispose(); shapeTex = new THREE.DataTexture(shapes, CW, rows, THREE.RGBAFormat, THREE.FloatType); U.uShapes.value = shapeTex;
		}
		// positions of nodes and triangles are written as steps of 4 and 3 texels from the start of this shape
		for (let i = 0; i < nodes; i++) if (!leaf(i)) [i + 1, u32[i * 8 + 6] / 8].forEach((c, k) => { const q = c * 8, l = leaf(c); shapes.set([f32[q], f32[q + 1], f32[q + 2], l ? u32[q + 6] : slot[c], f32[q + 3], f32[q + 4], f32[q + 5], l ? u16[q * 2 + 14] : 0], (first + slot[i] * 4 + k * 2) * 4); });
		for (let i = 0; i < n; i++) { const t = ord[i], s = t * 9; shapes.set([P[s], P[s + 1], P[s + 2], cs[t], P[s + 3], P[s + 4], P[s + 5], ks[t], P[s + 6], P[s + 7], P[s + 8], 0], (tri0 + i * 3) * 4); }
		used = end; shapeTex.needsUpdate = true;
		const S = { first, tri0, box: geo.boundingBox, n }; kinds.set(key, S); return S;
	}

	// ---- people: colour of each part of the body, read once per avatar from its texture
	const looks = new Map();
	function lookOf(rig) {
		const key = rig.src.uuid + (rig.tint || ''); if (looks.has(key)) return looks.get(key);
		const sum = Array.from({ length: 22 }, () => [0, 0, 0, 0]), at = new Map(rig.bones.map((o, i) => [o, i])); let good = false;
		rig.av.traverse(o => {
			const m = [].concat(o.material)[0], im = o.isSkinnedMesh && m?.map?.image; if (!im || !(im.width > 0) || m.transparent) return;
			let d; try { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, 128, 128); d = x.getImageData(0, 0, 128, 128).data; } catch { return; }
			const g = o.geometry, uv = g.attributes.uv, si = g.attributes.skinIndex, sw = g.attributes.skinWeight; if (!uv || !si) return; good = true;
			const owner = o.skeleton.bones.map(q => { while (q && !at.has(q)) q = q.parent; return q ? at.get(q) : -1; });
			for (let i = 0; i < uv.count; i += 3) {
				let k = 0; for (let j = 1; j < 4; j++) if (sw.getComponent(i, j) > sw.getComponent(i, k)) k = j; const w = owner[si.getComponent(i, k)]; if (!(w >= 0)) continue;
				const fx = uv.getX(i), fy = m.map.flipY ? 1 - uv.getY(i) : uv.getY(i), p = (Math.floor((fy - Math.floor(fy)) * 127.9) * 128 + Math.floor((fx - Math.floor(fx)) * 127.9)) * 4, s = sum[w];
				s[0] += (d[p] / 255) ** 2.2; s[1] += (d[p + 1] / 255) ** 2.2; s[2] += (d[p + 2] / 255) ** 2.2; s[3]++;
			}
		});
		if (!good) return null; // its texture is still on the way
		const all = sum.reduce((p, s) => p.map((x, i) => x + s[i]), [0, 0, 0, 0]), out = LIMBS.map(l => { const s = sum[l[3]][3] ? sum[l[3]] : all; return pack(s[0] / s[3], s[1] / s[3], s[2] / s[3]); });
		looks.set(key, out); return out;
	}

	const items = [], lo = new Float32Array(MAX * 3), hi = new Float32Array(MAX * 3); let nodes = 0;
	const node = (i, k, A, B, ref, leaf) => { const s = (i * 4 + k * 2) * 4; data[s] = A[0]; data[s + 1] = A[1]; data[s + 2] = A[2]; data[s + 3] = ref; data[s + 4] = B[0]; data[s + 5] = B[1]; data[s + 6] = B[2]; data[s + 7] = leaf; };
	const box = list => { const A = [1e9, 1e9, 1e9], B = [-1e9, -1e9, -1e9]; for (const i of list) for (let k = 0; k < 3; k++) { A[k] = Math.min(A[k], lo[i * 3 + k]); B[k] = Math.max(B[k], hi[i * 3 + k]); } return [A, B]; };
	function split(list) { // returns the number of the node that holds these items
		const me = nodes++, [A, B] = box(list), ax = B[0] - A[0] > B[2] - A[2] ? 0 : 2; list.sort((p, q) => lo[p * 3 + ax] + hi[p * 3 + ax] - lo[q * 3 + ax] - hi[q * 3 + ax]);
		const h = Math.max(1, list.length >> 1), parts = [list.slice(0, h), list.slice(h)];
		parts.forEach((p, k) => { if (!p.length) { node(me, k, [1e8, 1e8, 1e8], [1e8, 1e8, 1e8], 0, 1); return; } const [a0, b0] = box(p); if (p.length === 1) node(me, k, a0, b0, p[0], 1); else node(me, k, a0, b0, split(p), 0); }); return me;
	}
	return {
		U, get count() { return U.uMovN.value; }, kinds,
		update(camera, cars, people, night) {
			const c = camera.position, near = []; items.length = 0;
			for (const k of cars) if (k.obj?.visible && k.obj.parent) { const d = k.pos.distanceTo(c); if (d < REACH) near.push([d - 4, k, null]); }
			for (const n of people) if (n?.model?.visible && n.model.userData.rig?.bones) { const d = n.pos.distanceTo(c); if (d < REACH * .7) near.push([d, null, n]); }
			near.sort((p, q) => p[0] - q[0]); let i = 0;
			for (const [, k, n] of near) {
				if (i >= MAX) break; let s = (W + i * REC) * 4;
				if (k) {
					const g = k.obj, S = shapeOf(g); if (!S) continue; const e = inv.copy(g.matrixWorld).invert().elements;
					for (let r = 0; r < 3; r++, s += 4) { data[s] = e[r]; data[s + 1] = e[r + 4]; data[s + 2] = e[r + 8]; data[s + 3] = e[r + 12]; }
					const p = g.userData.bodyMat?.color || col.set(.3, .3, .3), lights = g.userData.head?.emissiveIntensity > .3 ? 1 : 0; data[s] = S.first; data[s + 1] = S.tri0; data[s + 2] = pack(p.r, p.g, p.b); data[s + 3] = 1 + lights;
					a.set(1e9, 1e9, 1e9); b.set(-1e9, -1e9, -1e9); for (let q = 0; q < 8; q++) { v.set(q & 1 ? S.box.max.x : S.box.min.x, q & 2 ? S.box.max.y : S.box.min.y, q & 4 ? S.box.max.z : S.box.min.z).applyMatrix4(g.matrixWorld); a.min(v); b.max(v); }
				} else {
					const R = n.model.userData.rig, L = lookOf(R); if (!L) continue; data[s + 12 + 3] = 0; a.set(1e9, 1e9, 1e9); b.set(-1e9, -1e9, -1e9);
					// texel 3 says what kind of record this is, so capsules fill 4 to 31
					LIMBS.forEach(([p, q, r], j) => {
						const t = s + (4 + j * 2) * 4; for (let w = 0; w < 2; w++) {
							const M = R.bones[w ? q : p].matrixWorld.elements; let x = M[12], y = M[13], z = M[14];
							if (j === 3) { const H = R.bones[4].matrixWorld.elements, dx = x - H[12], dy = y - H[13], dz = z - H[14], l = (w ? .11 : .06) / Math.max(.02, Math.hypot(dx, dy, dz)); x += dx * l; y += dy * l; z += dz * l; }
							data[t + w * 4] = x; data[t + w * 4 + 1] = y; data[t + w * 4 + 2] = z; data[t + w * 4 + 3] = w ? L[j] : r; a.min(v.set(x - r, y - r, z - r)); b.max(v.set(x + r, y + r, z + r));
						}
					});
				}
				if (!(b.x - a.x < 80)) continue; // still on its way into the world
				a.toArray(lo, i * 3); b.toArray(hi, i * 3); i++;
			}
			U.uMovN.value = i; if (!i) return; nodes = 0; split(Array.from({ length: i }, (_, k) => k)); tex.needsUpdate = true;
		},
		dispose() { tex.dispose(); shapeTex.dispose(); kinds.clear(); looks.clear(); },
	};
}

const MOVER = 'struct Mover { float t; vec3 n, alb, em; };\n';
export const moversGLSL = rays => MOVER + (!rays ? 'bool traceMovers(vec3 o, vec3 d, float tm, bool any, bool own, inout Mover m) { return false; }\n' : /* glsl */`
uniform highp sampler2D uMov, uShapes; uniform float uMovN;
vec4 movAt(int i) { return texelFetch(uMov, ivec2(i & ${W - 1}, i >> ${Math.log2(W)}), 0); }
vec4 shapeAt(int i) { return texelFetch(uShapes, ivec2(i & ${CW - 1}, i >> ${Math.log2(CW)}), 0); }
${walker('traceShape', 'shapeAt', 22, 'int n0, int t0,', 'n0 + ', 't0 + ')}
float capsule(vec3 o, vec3 d, vec3 a, vec3 b, float r) {
	vec3 ba = b - a, oa = o - a; float bb = dot(ba, ba) + 1e-6, bd = dot(ba, d), bo = dot(ba, oa), rd = dot(d, oa), oo = dot(oa, oa), A = bb - bd * bd, B = bb * rd - bo * bd, C = bb * oo - bo * bo - r * r * bb, h = B * B - A * C;
	if (h < 0.) return -1.; float t = A > 1e-7 ? (-B - sqrt(h)) / A : -1., y = bo + t * bd; if (A > 1e-7 && y > 0. && y < bb) return t;
	vec3 oc = y <= 0. ? oa : o - b; B = dot(d, oc); C = dot(oc, oc) - r * r; h = B * B - C; return h > 0. ? -B - sqrt(h) : -1.;
}
// nearest person or car along a ray. own: whatever the ray starts in or on is left out
bool traceMovers(vec3 o, vec3 d, float tm, bool any, bool own, inout Mover m) {
	if (uMovN < .5) return false;
	vec3 id = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-7); int stack[8]; int sp = 0, node = 0; bool hit = false; m.t = tm;
	for (int it = 0; it < 160; it++) {
		if (node < 0) {
			int b = ${W} + (-node - 1) * ${REC}; vec4 h = movAt(b + 3);
			if (h.w > .5) {
				vec4 r0 = movAt(b), r1 = movAt(b + 1), r2 = movAt(b + 2); vec3 lo = vec3(dot(r0, vec4(o, 1.)), dot(r1, vec4(o, 1.)), dot(r2, vec4(o, 1.))), ld = vec3(dot(r0.xyz, d), dot(r1.xyz, d), dot(r2.xyz, d)); float t; int n0 = int(h.x), t0 = int(h.y);
				bool inside = false; if (own) { vec4 a = shapeAt(n0), e = shapeAt(n0 + 1), f = shapeAt(n0 + 2), g = shapeAt(n0 + 3); inside = all(greaterThan(lo, min(a.xyz, f.xyz) - .15)) && all(lessThan(lo, max(e.xyz, g.xyz) + .15)); }
				if (!inside) {
					int tri = traceShape(n0, t0, lo, ld, m.t, any, t);
					if (tri >= 0) {
						hit = true; m.t = t; if (any) return true;
						vec4 a = shapeAt(t0 + tri * 3), e = shapeAt(t0 + tri * 3 + 1), f = shapeAt(t0 + tri * 3 + 2); vec3 n = normalize(cross(e.xyz - a.xyz, f.xyz - a.xyz)); if (dot(n, ld) > 0.) n = -n;
						m.n = normalize(r0.xyz * n.x + r1.xyz * n.y + r2.xyz * n.z); m.alb = unpackRt(e.w > .5 && e.w < 1.5 ? h.z : a.w); float on = step(1.5, h.w); m.em = e.w > 1.5 && e.w < 2.5 ? vec3(5., 4.6, 3.8) * on : e.w > 2.5 && e.w < 3.5 ? vec3(2.2, .05, .03) * on : vec3(0.);
						if (e.w > 3.5) m.em = ambRt(reflect(d, m.n)) * .5; // windows of a car
					}
				}
			} else for (int k = 0; k < ${LIMBS.length}; k++) {
				vec4 a = movAt(b + 4 + k * 2), e = movAt(b + 5 + k * 2); float t = capsule(o, d, a.xyz, e.xyz, a.w);
				if (t > .03 && t < m.t) { hit = true; m.t = t; if (any) return true; vec3 q = o + d * t, ba = e.xyz - a.xyz; m.n = normalize(q - a.xyz - ba * clamp(dot(q - a.xyz, ba) / (dot(ba, ba) + 1e-6), 0., 1.)); m.alb = unpackRt(e.w); m.em = vec3(0.); }
			}
		} else {
			vec4 a = movAt(node * 4), b = movAt(node * 4 + 1), e = movAt(node * 4 + 2), f = movAt(node * 4 + 3);
			float tl = boxHit(a.xyz, b.xyz, o, id, m.t), tr = boxHit(e.xyz, f.xyz, o, id, m.t); int l = b.w > .5 ? -int(a.w) - 1 : int(a.w), r = f.w > .5 ? -int(e.w) - 1 : int(e.w);
			if (tl < 1e8 && tr < 1e8) { bool lf = tl < tr; if (sp < 8) stack[sp++] = lf ? r : l; node = lf ? l : r; continue; }
			if (tl < 1e8) { node = l; continue; } if (tr < 1e8) { node = r; continue; }
		}
		if (sp == 0) break; node = stack[--sp];
	}
	return hit;
}
`);
