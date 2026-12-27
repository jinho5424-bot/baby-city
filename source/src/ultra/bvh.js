// The standing city as a ray-tracing structure on the graphics chip: every wall, window, sign, pole and tree crown.
import { LOOK as SEASON } from '../seasons.js';
import * as THREE from 'three';
import { MeshBVH, SAH } from 'three-mesh-bvh';

const W = 2048;
const avgCache = new WeakMap();
// average colour of a texture (linear)
export function average(tex) {
	const im = tex?.image; if (!im || !(im.width > 0)) return [1, 1, 1];
	if (avgCache.has(im)) return avgCache.get(im);
	let out = [.6, .6, .6];
	try {
		const c = document.createElement('canvas'); c.width = c.height = 8; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0, 8, 8);
		const d = g.getImageData(0, 0, 8, 8).data; let r = 0, gr = 0, b = 0, n = 0;
		for (let i = 0; i < d.length; i += 4) { const a = d[i + 3] / 255; r += (d[i] / 255) ** 2.2 * a; gr += (d[i + 1] / 255) ** 2.2 * a; b += (d[i + 2] / 255) ** 2.2 * a; n += a; }
		if (n) out = [r / n, gr / n, b / n];
	} catch { }
	avgCache.set(im, out); return out;
}
const q = v => Math.max(0, Math.min(255, Math.round(Math.sqrt(Math.max(0, v)) * 255))); // square-root packing keeps the dark tones
export const pack = (r, g, b) => q(r) * 65536 + q(g) * 256 + q(b);
const dataTex = arr => { const h = Math.ceil(arr.length / 4 / W), d = new Float32Array(W * h * 4); d.set(arr); const t = new THREE.DataTexture(d, W, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

// props are repeated hundreds of times: rays only need their shape, so nearby corners are welded together
const roughCache = new WeakMap();
function rough(geo) {
	if (roughCache.has(geo)) return roughCache.get(geo);
	if (!geo.boundingSphere) geo.computeBoundingSphere();
	const R = geo.boundingSphere.radius, P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count; let out = geo;
	if (R < .4) out = null; // too small to notice in a reflection
	else if (n > 60) {
		let g = Math.max(.1, R / 5), v, idx;
		do { // small things that stand in their thousands (cabbages, jars) come down to a few dozen triangles
			const key = new Map(), sum = [], seen = new Set(); v = []; idx = [];
			const id = i => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x / g) + ',' + Math.round(y / g) + ',' + Math.round(z / g); let j = key.get(k); if (j === undefined) { j = sum.length; key.set(k, j); sum.push([0, 0, 0, 0]); } const s = sum[j]; s[0] += x; s[1] += y; s[2] += z; s[3]++; return j; };
			for (let i = 0; i < n; i += 3) { const a = id(I ? I.getX(i) : i), b = id(I ? I.getX(i + 1) : i + 1), c = id(I ? I.getX(i + 2) : i + 2), k = [a, b, c].sort((p, q) => p - q).join(); if (a !== b && b !== c && a !== c && !seen.has(k)) { seen.add(k); idx.push(a, b, c); } }
			for (const s of sum) v.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]);
			g *= 1.35;
		} while (R < .5 && idx.length > 40 * 3);
		if (idx.length) { out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); out.setIndex(idx); }
	}
	roughCache.set(geo, out); return out;
}

// a rougher copy: corners closer than g become one
export function weld(geo, g) {
	const P = geo.attributes.position, C = geo.attributes.color, I = geo.index, n = I ? I.count : P.count, key = new Map(), sum = [], idx = [], seen = new Set();
	const id = i => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), k = Math.round(x / g) + ',' + Math.round(y / g) + ',' + Math.round(z / g); let j = key.get(k); if (j === undefined) { j = sum.length; key.set(k, j); sum.push([0, 0, 0, 0, 0, 0, 0]); } const s = sum[j]; s[0] += x; s[1] += y; s[2] += z; s[3]++; if (C) { s[4] += C.getX(i); s[5] += C.getY(i); s[6] += C.getZ(i); } return j; };
	for (let i = 0; i < n; i += 3) { const a = id(I ? I.getX(i) : i), b = id(I ? I.getX(i + 1) : i + 1), c = id(I ? I.getX(i + 2) : i + 2), k = [a, b, c].sort((p, q) => p - q).join(); if (a !== b && b !== c && a !== c && !seen.has(k)) { seen.add(k); idx.push(a, b, c); } }
	if (!idx.length) return null; const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(sum.flatMap(s => [s[0] / s[3], s[1] / s[3], s[2] / s[3]]), 3)); if (C) out.setAttribute('color', new THREE.Float32BufferAttribute(sum.flatMap(s => [s[4] / s[3], s[5] / s[3], s[6] / s[3]]), 3)); out.setIndex(idx); return out;
}

export function buildCityBVH(scene, world) {
	const M = world.materials, flat = new Set([M.road, M.mark, M.grass, M.lot, M.sand, M.walk, M.shopIn]);
	const signs = new Set(world.signMats || []);
	const pos = [], col = [], emi = [], kind = [];
	const v = new THREE.Vector3(), mw = new THREE.Matrix4(), im = new THREE.Matrix4(), ic = new THREE.Color();
	const add = (geo, mat, matrix, inst) => {
		const P = geo.attributes.position, C = mat.vertexColors && geo.attributes.color, I = geo.index, n = I ? I.count : P.count, av = average(mat.map), c = mat.color || ic.set(1, 1, 1);
		const glass = !!mat.userData.rtGlass, lamp = mat === world.lampMat, sign = signs.has(mat);
		for (let i = 0; i + 2 < n; i += 3) {
			let r = 0, g = 0, b = 0;
			for (let k = 0; k < 3; k++) { const j = I ? I.getX(i + k) : i + k; v.fromBufferAttribute(P, j).applyMatrix4(matrix); pos.push(v.x, v.y, v.z); if (C) { r += C.getX(j) / 3; g += C.getY(j) / 3; b += C.getZ(j) / 3; } else { r += 1 / 3; g += 1 / 3; b += 1 / 3; } }
			col.push(pack(r * c.r * av[0], g * c.g * av[1], b * c.b * av[2]));
			emi.push(glass && inst ? pack(inst.r, inst.g, inst.b) : lamp ? pack(1, .85, .6) : sign ? pack(...av) : 0);
			kind.push(glass ? 1 : lamp ? 2 : 0);
		}
	};
	scene.updateMatrixWorld(true);
	scene.traverse(o => {
		if (!o.isMesh || !(o.userData.static || o.userData.chunk) || o.userData.noTrace || Array.isArray(o.material)) return;
		const m = o.material; if (flat.has(m) || m.alphaTest > 0 || m.defines?.SEASON_LEAF && SEASON[0] > .5 /* no leaves, no crown */ || (m.transparent && m.opacity < .2)) return;
		const geo = o.userData.lod?.far || o.geometry;
		if (!o.isInstancedMesh) { add(geo, m, o.matrixWorld); return; }
		const rg = m.userData.rtGlass ? geo : rough(geo); if (!rg) return;
		for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); mw.multiplyMatrices(o.matrixWorld, im); if (o.instanceColor) o.getColorAt(i, ic); add(rg, m, mw, o.instanceColor ? ic : null); }
	});
	const n = col.length; if (!n) return null;
	const P = new Float32Array(pos), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
	const bvh = new MeshBVH(geo, { strategy: SAH, maxLeafTris: 4, maxDepth: 30, indirect: true });
	const root = bvh._roots[0], u32 = new Uint32Array(root), u16 = new Uint16Array(root), f32 = new Float32Array(root), nodes = root.byteLength / 32, ord = bvh._indirectBuffer;
	// each record holds the boxes of both children, so one step of a ray reads four neighbouring texels:
	// (min, record or first triangle) (max, number of triangles; 0 = goes on)
	const leaf = i => u16[i * 16 + 15] === 0xffff, slot = new Int32Array(nodes); let inner = 0;
	for (let i = 0; i < nodes; i++) if (!leaf(i)) slot[i] = inner++;
	if (!inner) return null;
	const nd = new Float32Array(inner * 16), tr = new Float32Array(n * 12);
	for (let i = 0; i < nodes; i++) if (!leaf(i)) [i + 1, u32[i * 8 + 6] / 8].forEach((c, k) => {
		const a = c * 8, l = leaf(c);
		nd.set([f32[a], f32[a + 1], f32[a + 2], l ? u32[a + 6] : slot[c], f32[a + 3], f32[a + 4], f32[a + 5], l ? u16[a * 2 + 14] : 0], slot[i] * 16 + k * 8);
	});
	for (let i = 0; i < n; i++) {
		const t = ord[i], s = t * 9;
		tr.set([P[s], P[s + 1], P[s + 2], col[t], P[s + 3], P[s + 4], P[s + 5], emi[t], P[s + 6], P[s + 7], P[s + 8], kind[t]], i * 12);
	}
	return { nodes: dataTex(nd), tris: dataTex(tr), count: n, dispose() { this.nodes.dispose(); this.tris.dispose(); } };
}

// the walk down a tree, written once for the city and once for the shapes of cars. at: reads a texel (the city keeps nodes and triangles apart)
export const walker = (name, at, deep, args, n0, t0) => { const nod = at === 'cityAt' ? 'nodeAt' : at, tri = at === 'cityAt' ? 'triAt' : at; return /* glsl */`
// closest hit (or any hit) along a ray; returns the triangle or -1
int ${name}(${args} vec3 o, vec3 d, float tm, bool any, out float th) {
	vec3 id = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-7);
	int stack[${deep}]; float near[${deep}]; int sp = 0, node = 0, best = -1; th = tm; // node < 0: triangles, packed as -(first * 64 + count)
	for (int it = 0; it < 220; it++) {
		if (node < 0) {
			int n = -node & 63, s = -node >> 6;
			for (int i = s; i < s + n; i++) {
				vec3 p = ${tri}(${t0}i * 3).xyz, e1 = ${tri}(${t0}i * 3 + 1).xyz - p, e2 = ${tri}(${t0}i * 3 + 2).xyz - p, h = cross(d, e2);
				float det = dot(e1, h); if (abs(det) < 1e-9) continue;
				float f = 1. / det; vec3 r = o - p; float u = f * dot(r, h); if (u < 0. || u > 1.) continue;
				vec3 q = cross(r, e1); float v = f * dot(d, q); if (v < 0. || u + v > 1.) continue;
				float t = f * dot(e2, q); if (t > .02 && t < th) { th = t; best = i; if (any) return best; }
			}
		} else {
			vec4 a = ${nod}(${n0}node * 4), b = ${nod}(${n0}node * 4 + 1), e = ${nod}(${n0}node * 4 + 2), f = ${nod}(${n0}node * 4 + 3);
			float tl = boxHit(a.xyz, b.xyz, o, id, th), tr = boxHit(e.xyz, f.xyz, o, id, th);
			int l = b.w > 0. ? -(int(a.w) * 64 + int(b.w)) : int(a.w), r = f.w > 0. ? -(int(e.w) * 64 + int(f.w)) : int(e.w);
			if (tl < 1e8 && tr < 1e8) { bool lf = tl < tr; if (sp < ${deep - 1}) { stack[sp] = lf ? r : l; near[sp++] = lf ? tr : tl; } node = lf ? l : r; continue; }
			if (tl < 1e8) { node = l; continue; }
			if (tr < 1e8) { node = r; continue; }
		}
		// back to the nearest branch left open, unless something closer was already hit
		do { if (sp == 0) return best; sp--; } while (near[sp] >= th);
		node = stack[sp];
	}
	return best;
}
`; };

const LIGHT = 'uniform vec3 uKeyDir, uKeyCol, uAmbUp, uAmbLow; uniform float uRtNight;\n';
const TRACE = /* glsl */`
uniform highp sampler2D uNodes, uTris;
vec4 nodeAt(int i) { return texelFetch(uNodes, ivec2(i & ${W - 1}, i >> ${Math.log2(W)}), 0); }
vec4 triAt(int i) { return texelFetch(uTris, ivec2(i & ${W - 1}, i >> ${Math.log2(W)}), 0); }
vec3 unpackRt(float f) { int i = int(f); vec3 c = vec3(float(i >> 16), float((i >> 8) & 255), float(i & 255)) / 255.; return c * c; }
float boxHit(vec3 lo, vec3 hi, vec3 o, vec3 id, float tm) { vec3 a = (lo - o) * id, b = (hi - o) * id, mn = min(a, b), mx = max(a, b); float n = max(max(mn.x, mn.y), max(mn.z, 0.)), f = min(min(mx.x, mx.y), min(mx.z, tm)); return n <= f ? n : 1e9; }
${walker('traceCity', 'cityAt', 32, '', '', '')}
`;
export const LIGHT_AT = /* glsl */`
vec3 ambRt(vec3 n) { return mix(uAmbLow, uAmbUp, n.y * .5 + .5); }
// light that arrives at a point a ray has hit: sun (where the shadow map knows better, with shadow), sky and lamps
#ifdef SHADED
	uniform highp sampler2D uShadowMap; uniform mat4 uShadowM; uniform float uShadowOn; uniform vec4 uLampP[SHADED]; uniform vec3 uLampL[SHADED];
#endif
#if defined(SHADED) && defined(RAYS)
	float sunSeen(vec3 p) { if (uShadowOn < .5) return 1.; vec3 c = (uShadowM * vec4(p, 1.)).xyz; return any(lessThan(c.xy, vec2(.002))) || any(greaterThan(c.xy, vec2(.998))) ? 1. : step(c.z - .0025, unpackRGBAToDepth(texture2D(uShadowMap, c.xy))); }
	vec3 lampsAt(vec3 p, vec3 n) { vec3 s = vec3(0.); for (int i = 0; i < SHADED; i++) if (uLampP[i].w > 0.) { vec3 l = uLampP[i].xyz - p; float r = dot(l, l); if (r < 1600.) s += uLampL[i] * max(0., dot(n, l)) / sqrt(r) / (r + .3) * smoothstep(1600., 100., r); } return s * .3183; }
#else
	float sunSeen(vec3 p) { return 1.; }
	vec3 lampsAt(vec3 p, vec3 n) { return vec3(0.); }
#endif
vec3 lightAt(vec3 p, vec3 n) { float nl = dot(n, uKeyDir); return (nl > 0. ? uKeyCol * nl * .3183 * sunSeen(p + n * .06) : vec3(0.)) + ambRt(n) + lampsAt(p, n); }
`;
const SHADE = /* glsl */`
// light leaving the surface a ray has hit, towards the ray's start
vec3 shadeCity(int tri, vec3 o, vec3 d, float t) {
	vec4 a = triAt(tri * 3), b = triAt(tri * 3 + 1), c = triAt(tri * 3 + 2);
	vec3 n = normalize(cross(b.xyz - a.xyz, c.xyz - a.xyz)); if (dot(n, d) > 0.) n = -n;
	vec3 alb = unpackRt(a.w), em = unpackRt(b.w), col = alb * lightAt(o + d * t, n);
	if (c.w > 1.5) return col + em * uRtNight * 12.;
	if (c.w > .5) { float f = .25 + .75 * pow(1. - abs(dot(n, d)), 5.); return mix(col * .3, ambRt(reflect(d, n)) * 1.2, f) + em * uRtNight * 4.; }
	return col + em * (.12 + uRtNight * 1.5);
}
`;
const GROUND = 'vec3 shadeGround(vec3 p) { return vec3(.13) * lightAt(p, vec3(0., 1., 0.)); }\n';
// Phones get no rays: the structure takes hundreds of megabytes while it is built, and tracing on a car that fills the
// screen is a sudden load; a phone closes the page for either. Same names, but nothing is ever hit.
export const traceGLSL = rays => LIGHT + LIGHT_AT + (rays ? TRACE + SHADE : /* glsl */`
int traceCity(vec3 o, vec3 d, float tm, bool any, out float th) { th = tm; return -1; }
vec3 shadeCity(int tri, vec3 o, vec3 d, float t) { return vec3(0.); }
`) + GROUND;
