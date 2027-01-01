// The animals themselves: how they look and how they move. What they do is in animals.js.
// A body comes from assets/beasts/<name>.bin (made by tools/beasts/build.mjs): one mesh near, one far, tied to 25 bones. Its coat is painted
// per vertex, the single hairs are worked out in the shader; close by, thin shells of hair stand off the skin (one more draw call).
// Legs are not played back but placed: every hoof has its spot on the ground and the joints follow (legs()), so nothing slides, on a slope either.
import * as THREE from 'three';
import { assetUrl } from './offline.js';
import { lean, discard } from './stow.js';

const { sin, cos, atan2, sqrt, hypot, abs, min, max, PI, exp } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ss = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = PI * 2, G = 9.8;

// ---------------------------------------------------------------- the coat
export const LIT = { uShine: { value: 0 }, uWet: { value: 0 } }; // eyes that throw the light back at night; a wet coat is darker
const HAIR = /* glsl */`
varying vec3 vRest; varying float vMat; varying float vFur; uniform float uShine, uWet; uniform vec4 uMark;
float bh(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float bn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(bh(i), bh(i + vec3(1, 0, 0)), f.x), mix(bh(i + vec3(0, 1, 0)), bh(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(bh(i + vec3(0, 0, 1)), bh(i + vec3(1, 0, 1)), f.x), mix(bh(i + vec3(0, 1, 1)), bh(i + 1.), f.x), f.y), f.z); }
vec3 marks(vec3 c) { // patterns finer than the vertices: 1 white spots, 2 the stripes of a young boar, 3 a tabby, 4 a tiger, 5 rosettes, 6 flecks
	float s = uMark.w; vec3 p = vRest / s;
	if (uMark.x > 3.5) {
		float hair = step(vMat, .4), leg = 1. - smoothstep(uMark.y * .56, uMark.y * .68, p.y), low = smoothstep(uMark.y * .66, uMark.y * .84, p.y), head = smoothstep(uMark.z, uMark.z + .03, p.z); vec3 ink = vec3(.030, .022, .020);
		if (uMark.x < 4.5) { float w = sin(p.z * mix(128., 175., head) + bn(p * 24.) * 5. + abs(p.x) * 22.), l = sin(p.y * 215. + bn(p * 30.) * 4.), m = mix(smoothstep(.42, .72, w) * smoothstep(-.9, -.1, sin(p.y * 62. + floor(p.z * 20.4) * 2.1)), smoothstep(.55, .85, l) * .85, leg); c = mix(c, ink, hair * m * mix(.95, .8, head) * smoothstep(.02, .05, p.y)); }
		else { bool ring = uMark.x < 5.5; vec2 u = mix(vec2(atan(p.x, p.y - uMark.y * .8) * 2.3, p.z * 27.), vec2(p.z * 50. + p.x * 30., p.y * 52.), leg) * (ring ? 1. : 2.2), i = floor(u); float d = 9., id = 0.; vec2 v = vec2(0.); for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 q = i + vec2(a, b), r = q + .5 + (vec2(bh(vec3(q, 3.)), bh(vec3(q, 8.))) - .5) * .55; float e = length(u - r); if (e < d) { d = e; id = bh(vec3(q, 5.)); v = u - r; } }
			float o = smoothstep(.46, .40, d); if (ring && leg < .5 && head < .5) { float gap = smoothstep(.2, .5, sin(atan(v.y, v.x) * 3. + id * 40.) + .9), in_ = smoothstep(.30, .24, d); c = mix(c, c * vec3(.72, .60, .45), in_); o *= (1. - in_) * gap; } else o = smoothstep(.34, .26, d + id * .08); c = mix(c, ink, hair * o * max(low, leg) * smoothstep(.03, .08, p.y) * (ring ? .95 : .55)); }
	}
	else if (uMark.x > 2.5) { float k = smoothstep(.45, .9, vFur) * smoothstep(-.02, .03, p.y - uMark.y), w = sin(p.z * 150. + bn(p * 38.) * 5. + abs(p.x) * 30.); c *= 1. - .42 * k * smoothstep(.15, .8, w); }
	else if (uMark.x > 1.5) { float k = smoothstep(.6, .95, vFur) * smoothstep(uMark.y, uMark.y + .06, p.y), a = atan(p.x, p.y - uMark.y) * 5.1, w = cos(a * 2. + (bn(p * vec3(9., 9., 5.)) - .5) * 1.6); c = mix(c, mix(vec3(.10, .055, .03), vec3(.60, .40, .20), smoothstep(-.35, .35, w)), k * .85); }
	else if (uMark.x > .5) { float k = smoothstep(.62, .9, vFur) * smoothstep(uMark.y, uMark.y + .05, p.y) * (1. - smoothstep(uMark.z, uMark.z + .06, p.z)); vec2 u = vec2(atan(p.x, p.y - uMark.y + .06) * 3.1, p.z * 12.5), i = floor(u); float d = 9.; for (int a = -1; a <= 1; a++) for (int b = -1; b <= 1; b++) { vec2 q = i + vec2(a, b); vec2 r = q + .5 + (vec2(bh(vec3(q, 3.)), bh(vec3(q, 8.))) - .5) * .7; d = min(d, length((u - r) * vec2(1., .82)) / (.75 + .5 * bh(vec3(q, 5.)))); } c = mix(c, vec3(.86, .80, .70), k * (1. - smoothstep(.20, .29, d))); }
	return c;
}`;
const MARK = { spots: q => [1, q.r * 3.75, .20, 1], stripes: q => [0, q.r * 2.25, 0, 1], tabby: q => [3, q.r * 2.6, 0, 1], tiger: q => [4, q.bones[0][2], q.bones[2][3], 1], rosettes: q => [5, q.bones[0][2], q.bones[2][3], 1], flecks: q => [6, q.bones[0][2], q.bones[2][3], 1] };
function coat(shell) {
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .86, metalness: 0 }); m.defines = { NO_SNOW: 1, ...(shell && { SHELL: 1 }) }; m.name = shell ? 'beastHair' : 'beast'; if (shell) m.side = THREE.FrontSide;
	m.userData.u = { uMark: { value: new THREE.Vector4() }, uLen: { value: 0 } };
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, LIT, m.userData.u);
		s.vertexShader = 'attribute vec4 mat; varying vec3 vRest; varying float vMat; varying float vFur;\n#ifdef SHELL\nattribute float shell; uniform float uLen; varying float vShell;\n#endif\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
			vRest = position; vMat = mat.x; vFur = color.a;
			#ifdef SHELL
			vShell = shell; transformed += normalize(normal + vec3(0., -.55, -.75) * shell * (vMat < .1 ? 1. : .4)) * uLen * shell * color.a;
			#endif`);
		s.fragmentShader = HAIR + '\n#ifdef SHELL\nvarying float vShell;\n#endif\n' + s.fragmentShader.replace('#include <color_fragment>', /* glsl */`
			{ vec3 c = marks(vColor.rgb * vColor.rgb * (vColor.rgb * .3 + .7)); bool hairy = vMat < .4;
			#ifdef SHELL
			vec3 cell = vRest * SHELLN; float h = bh(floor(cell)), lod = max(fwidth(cell.x), max(fwidth(cell.y), fwidth(cell.z)));
			if (!hairy || vFur < .08 || h < mix(vShell * .92 + .04, vShell * .7, smoothstep(.7, 2., lod))) discard;
			c *= (.62 + .52 * vShell) * (.78 + .44 * h);
			#else
			if (hairy) { vec3 q = vRest * mix(vec3(330., 300., 52.), vec3(330., 46., 330.), smoothstep(.1, .2, vMat)); float w = max(fwidth(q.x), max(fwidth(q.y), fwidth(q.z))), k = 1. - smoothstep(.5, 1.6, w); c *= mix(1., .62 + .72 * bn(q), k * (.35 + .65 * vFur)); c *= .86 + .26 * bn(vRest * 21.); }
			#endif
			diffuseColor.rgb = c * mix(1., .55, uWet * (hairy ? 1. : 0.)); }`)
			.replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMat > .9 ? .06 : vMat > .8 ? .45 : vMat > .7 ? .3 : vMat > .6 ? .34 : mix(.88, .5, uWet);')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
			if (vMat > .97 && uShine > 0.) { float f = max(0., dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance += vec3(.55, 1., .42) * uShine * pow(f, 5.) * 2.6; }
			#ifndef SHELL
			if (vMat < .4) { float f = 1. - max(0., dot(normalize(vNormal), normalize(vViewPosition))); diffuseColor.rgb *= 1. + .35 * f * f; }
			#endif`);
	};
	m.customProgramCacheKey = () => 'beast' + (shell ? 'S' : ''); return m;
}

// ---------------------------------------------------------------- files
const kits = new Map();
export function kit(name) { // the shapes of one kind, or null until its file is there
	let k = kits.get(name); if (k) return k.ok ? k : null;
	kits.set(name, k = { ok: false }); fetch(assetUrl(`assets/beasts/${name}.bin`)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(b => read(k, b)).catch(e => { console.warn('beasts', e); setTimeout(() => kits.delete(name), 20000); }); return null;
}
export function rest(used) { // called now and then: shapes of kinds that have not been about for a minute leave the graphics chip
	const t = performance.now(); for (const [n, k] of kits) if (k.ok) { if (used.has(n) || !k.seen) k.seen = t; else if (t - k.seen > 60000) { for (const l of k.geos) for (const g of l) discard(g); if (k.hornGeo) discard(k.hornGeo); kits.delete(n); } }
}
function read(k, buf) {
	const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = 4 + n, A = (T, o, c) => new T(buf, o0 + o, c), at = (T, o, c, s, norm) => new THREE.BufferAttribute(A(T, o, c * s), s, norm);
	Object.assign(k, H, { ok: true, geos: H.lods.map(l => l.col.map(c => { const g = new THREE.BufferGeometry(), K = 32767 * H.k; void K; g.setAttribute('position', floats(A(Int16Array, l.pos, l.n * 4), H.k)); g.setAttribute('normal', at(Int8Array, l.nor, l.n, 4, true)); g.setAttribute('color', at(Uint8Array, c, l.n, 4, true)); g.setAttribute('mat', at(Uint8Array, l.mat, l.n, 4, true)); g.setAttribute('skinIndex', at(Uint8Array, l.si, l.n, 4)); g.setAttribute('skinWeight', at(Uint8Array, l.sw, l.n, 4, true)); g.setIndex(at(Uint16Array, l.idx, l.i, 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, H.bones[0][2], 0), hypot(H.mouth[0], H.bones[0][2]) * 1.5); return lean(g); })) });
	if (H.horns) { const h = H.horns, g = new THREE.BufferGeometry(); g.setAttribute('position', floats(A(Int16Array, h.pos, h.n * 4), H.k)); g.setAttribute('normal', at(Int8Array, h.nor, h.n, 4, true)); g.setIndex(at(Uint16Array, h.idx, h.i, 1)); const b = H.bones[3]; g.translate(-b[1], -b[2], -b[3]); k.hornGeo = lean(g); }
	k.h = (H.toe.f[0][1] + H.toe.h[0][1]) / 2; measure(k);
}
const floats = (a, k) => { const n = a.length / 4, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) f[i * 3 + c] = a[i * 4 + c] * k; return new THREE.BufferAttribute(f, 3); };
// how far the neck has to bend until the mouth reaches the ground
function measure(k) {
	const B = k.bones, y = i => B[i][2], z = i => B[i][3], rot = (dy, dz, a) => [dy * cos(a) - dz * sin(a), dy * sin(a) + dz * cos(a)]; k.graze = [1.6, .3, .9];
	for (let c = 0; c <= .5; c += .02) for (let a = .3; a < 2; a += .05) { const h = clamp(c + a, 0, .95), p1 = rot(y(2) - y(1), z(2) - z(1), c), p2 = rot(y(3) - y(2), z(3) - z(2), c + a), p3 = rot(k.mouth[1] - y(3), k.mouth[0] - z(3), h), Y = y(1) + p1[0] + p2[0] + p3[0]; if (Y < k.r * .08) { k.graze = [a, c, h - c - a]; return; } }
}

// ---------------------------------------------------------------- one animal
const shared = new Map(), matOf = (name, mark, sc, shell) => { const id = name + mark + sc + shell; let m = shared.get(id); if (!m) { m = coat(shell); shared.set(id, m); } return m; };
const HORN = new THREE.MeshStandardMaterial({ color: 0x6d5a45, roughness: .62 }); HORN.defines = { NO_SNOW: 1 }; HORN.name = 'antler';
const SHELLS = 9; let shellIdx = null;
export function makeBeast(name, { coat: c = 0, scale = 1, horns = false, young = false } = {}) {
	const k = kit(name); if (!k) return null; const g = new THREE.Group(), bones = k.bones.map(() => new THREE.Bone());
	k.bones.forEach(([p, x, y, z], i) => { const q = p < 0 ? [0, 0, 0] : k.bones[p].slice(1); bones[i].position.set(x - q[0], y - q[1], z - q[2]); if (p >= 0) bones[p].add(bones[i]); });
	const inv = k.bones.map(([, x, y, z]) => new THREE.Matrix4().makeTranslation(-x, -y, -z)), skel = new THREE.Skeleton(bones, inv), mark = k.mark === 'stripes' ? young ? 'stripes' : '' : k.mark === 'spots' && c || k.mark === 'tabby' && c === 2 || k.mark === 'tabby' && c === 1 ? '' : k.mark, M = matOf(name, mark, 1, false), V = M.userData.u.uMark.value;
	if (mark) V.fromArray(MARK[mark](k)), mark === 'stripes' && (V.x = 2);
	const near = new THREE.SkinnedMesh(k.geos[0][min(c, k.geos[0].length - 1)], M), far = new THREE.SkinnedMesh(k.geos[1][min(c, k.geos[1].length - 1)], M); g.add(bones[0]); for (const m of [near, far]) { m.bind(skel, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true; g.add(m); } near.visible = false;
	let horn = null; if (horns && k.hornGeo) { horn = new THREE.Mesh(k.hornGeo, HORN); horn.castShadow = true; bones[3].add(horn); }
	g.scale.setScalar(scale); g.userData.keep = true; let hair = null;
	const B = { name, k, g, bones, skel, near, far, horn, coat: c, scale, ph: Math.random(), gait: 0, st: {}, h: k.h * scale, L: null,
		lod(d, furry) { const n = d < 26 * sqrt(scale * k.h / .5) + 6; near.visible = n; far.visible = !n; far.castShadow = near.castShadow = d < 60; const want = furry && d < 6 + 7 * k.h * scale; if (want && !hair) { const s = k.geos[0][min(c, k.geos[0].length - 1)], q = new THREE.InstancedBufferGeometry(); for (const a in s.attributes) q.setAttribute(a, s.attributes[a]); q.setIndex(s.index); q.boundingSphere = s.boundingSphere; shellIdx ||= new THREE.InstancedBufferAttribute(Float32Array.from({ length: SHELLS }, (_, i) => (i + 1) / SHELLS), 1); q.setAttribute('shell', shellIdx); q.instanceCount = SHELLS; const m = matOf(name, mark, 1, true); m.defines.SHELLN = (8.5 / k.fur[1]).toFixed(1); m.userData.u.uLen.value = k.fur[0]; m.userData.u.uMark.value.copy(V); hair = new THREE.SkinnedMesh(q, m); hair.bind(skel, new THREE.Matrix4()); hair.frustumCulled = false; hair.receiveShadow = true; g.add(hair); } if (hair) hair.visible = want; },
		drop() { g.removeFromParent(); skel.dispose(); hair?.geometry.dispose(); } };
	pose(B, {}); return B;
}

// ---------------------------------------------------------------- movement
const PHASE = { walk: [.25, .75, 0, .5], trot: [.5, 0, 0, .5], run: [.56, .68, 0, .12], hop: [.50, .58, 0, .02] }; // front left, front right, hind left, hind right
const rotY = (y, z, a) => y * cos(a) - z * sin(a), rotZ = (y, z, a) => y * sin(a) + z * cos(a), ang = (y, z) => atan2(z, y); // turning about x: +y goes to +z
const _p = [0, 0, 0, 0];
export const strideOf = (h, v, hop) => { const f = v / sqrt(G * h); return h * (hop ? 1.5 + 1.1 * f : .95 + .8 * f); }; // metres of one full step of all four
// s: { v: metres a second, dt, down: 0..1 head at the ground, up: 0..1 head high and listening, yaw, pitch: where the head looks, lie, sit, dead: 0..1, side: 1 or -1, gz, gx: slope of the ground
//      along and across, turn: -1..1, chew, ears: -1 laid back .. 1 forward, wag, tail: 0 hanging .. 1 raised, air: height of a leap (0..), crouch: 0..1, hit: 0..1 a jerk, paw: 0..1 a forepaw to the mouth }
export function pose(b, s) {
	const { k, bones: J } = b, B = k.bones, h = k.h, v = (s.v || 0) / b.scale, dt = s.dt || 0, hop = b.hop, T = b.st, dead = s.dead || 0, lie = s.lie || 0, sit = s.sit || 0, fr = v / sqrt(G * h);
	const stride = strideOf(h, v, hop); b.ph = (b.ph + v / stride * dt) % 1; const go = ss(.02, .25, fr) * (1 - dead), want = hop ? 3 : fr < .75 ? 0 : fr < 1.9 ? 1 : 2; T.w ||= [1, 0, 0, 0]; for (let i = 0; i < 4; i++) T.w[i] += ((i === want ? 1 : 0) - T.w[i]) * (dt ? 1 - exp(-7 * dt) : 1); const W = T.w, sum = W[0] + W[1] + W[2] + W[3];
	const duty = (W[0] * .62 + W[1] * .45 + W[2] * .27 + W[3] * .32) / sum, run = (W[2] + W[3]) / sum * go, A = stride * duty * go; for (let i = 0; i < 4; i++) { let x = 0, y = 0; ['walk', 'trot', 'run', 'hop'].forEach((n, q) => { const a = PHASE[n][i] * TAU; x += cos(a) * W[q]; y += sin(a) * W[q]; }); _p[i] = atan2(y, x) / TAU; }
	const P = b.ph * TAU, down = s.down || 0, up = s.up || 0, gz = (s.gz || 0) * (1 - dead), gx = (s.gx || 0) * (1 - dead), t = b.clk = (b.clk || Math.random() * 50) + dt, breath = sin(t * (v > 3 ? 9 : 2.1)) * .006 * (1 - ss(.9, 1, dead) * (dead >= 1 ? 1 : 0));
	// the trunk
	const bob = go * h * (W[0] * .012 * cos(P * 2) + W[1] * .035 * cos(P * 2 + .6) + (W[2] + W[3]) * .05 * sin(P + .9)) / sum, flex = run * .26 * cos(P + .3), rock = run * .11 * sin(P + .3), y0 = B[0][2], z0 = B[0][3], low = min(.5, (s.crouch || 0) * .22) * h, gr = k.graze[1] * down;
	let ry = y0 + bob - low, rp = -atan2(gz, 1) * .85 + rock - flex * .45; // rp > 0: nose down
	ry = lerp(ry, k.r * .78, lie); if (sit) { ry = lerp(ry, k.r * .95, sit); rp -= sit * (b.sitUp ?? .78); } ry += gz * z0 + (s.air || 0) / b.scale;
	let a0 = rp + breath, a1 = flex + gr + (sit ? .25 * sit : 0);
	const side = s.side || 1, roll = -atan2(gx, 1) * .7 * (1 - lie); J[0].position.set(0, lerp(ry, k.r * .74, dead), z0); J[0].rotation.set(a0 * (1 - dead), 0, lerp(roll, side * PI / 2, ss(0, 1, dead)), 'ZXY'); J[1].rotation.set(a1 * (1 - dead), (s.turn || 0) * .22 * (1 - dead) + dead * .12 * side, 0);
	a0 *= 1 - dead; a1 *= 1 - dead;
	// neck and head: grazing, listening, running (stretched out), looking about
	const nod = go * (W[0] * .05 * sin(P * 2 + .4) + (W[2] + W[3]) * .10 * sin(P + 1.2)) / sum, stretch = run * (b.low ?? .32), a2 = lerp(-(a0 + a1) * .8 + stretch + nod - up * .22 + (s.pitch || 0) * .45, k.graze[0] - a0, down) * (1 - dead), a3 = lerp(-(stretch * .75 + nod) + up * .10 + (s.pitch || 0) * .55 - (a0 + a1) * .1, k.graze[2] + sin(t * 3.1) * .03, down) * (1 - dead), yaw = (s.yaw || 0) * (1 - dead);
	J[2].rotation.set(a2 + (s.hit || 0) * -.25, yaw * .5 + dead * side * .42, dead * side * -.05); J[3].rotation.set(a3 + dead * .25, yaw * .5 + dead * side * .32, 0); J[4].rotation.x = (s.chew ? (.5 + .5 * sin(t * 9)) * .16 * s.chew : 0) + (s.open || 0) * .5 + dead * .16;
	// tail and ears
	const tl = s.tail ?? 0, sway = sin(t * (s.wag ? 9 : 1.7)) * (s.wag ? .35 * s.wag : .07) + go * .12 * sin(P); J[5].rotation.set(-a0 * .6 + tl * (b.tailUp ?? 1.5) + run * (b.tailUp ?? 1.5) * .55 - sit * (b.sitUp ?? .78) * -.9, sway, 0); J[6].rotation.set(tl * .35 + run * .2, sway * 1.3, 0);
	const ears = s.ears ?? 0, fl = b.flick = max(0, (b.flick || 0) - dt * 5); if (dt && Math.random() < dt * .22) b.flick = 1; const back = ears < 0 ? -ears : 0; for (const [i, sg] of [[7, 1], [8, -1]]) J[i].rotation.set(-back * 1.1 + max(0, ears) * .22 + dead * -.4, sg * (back * .4 - max(0, ears) * .35), sg * -(back * .15) + (sg > 0 ? fl : 0) * sin(fl * 9) * .4);
	legs(b, s, A, duty, go, run, ry, z0, a0, a1, dead, lie, sit, gz, gx);
}
const n1 = v => atan2(sin(v), cos(v));
function legs(b, s, A, duty, go, run, ry, z0, a0, a1, dead, lie, sit, gz, gx) {
	const { k, bones: J } = b, B = k.bones, h = k.h, air = (s.air || 0) / b.scale, cy = ry + rotY(B[1][2] - B[0][2], B[1][3] - B[0][3], a0), cz = z0 + rotZ(B[1][2] - B[0][2], B[1][3] - B[0][3], a0);
	for (let i = 0; i < 4; i++) {
		const n = 9 + i * 4, front = i < 2, q = front ? k.toe.f : k.toe.h, y = j => q[j][1], z = j => q[j][0], pa = front ? a0 + a1 : a0, pivY = front ? cy : ry, pivZ = front ? cz : z0, r = front ? 1 : 0, X = B[n][1];
		if (dead > .02 && dead >= .98) { const w = front ? [.12, -.25, .25, .2] : [.10, .15, -.15, .2]; for (let j = 0; j < 4; j++) J[n + j].rotation.set(w[j] * (1 + .4 * sin(i * 7 + j)), 0, 0); continue; }
		const sy = pivY + rotY(y(0) - B[r][2], z(0) - B[r][3], pa), sz = pivZ + rotZ(y(0) - B[r][2], z(0) - B[r][3], pa);
		// where the toe is now
		let u = ((b.ph - _p[i]) % 1 + 1) % 1, tz = z(4), ty = 0, tip = 0, fold = 0, lean = 0; const reach = front ? .06 * h * run : -.02 * h * run;
		if (go > .001) { if (u < duty) { const f = u / duty; tz += A * (.5 - f) + reach; tip = ss(.72, 1, f) * .55 * go; } else { const f = (u - duty) / (1 - duty), e = f - sin(f * TAU) / TAU * .8; tz += A * (e - .5) + reach; const lift = sin(PI * Math.pow(f, .85)); ty = lift * h * (.10 + .22 * run + .05 * go) * go; fold = lift * go; tip = (.55 * (1 - ss(0, .7, f)) + .35 * lift) * go; } }
		if (air > .02) { const f = clamp(air / (h * .5), 0, 1); ty = lerp(ty, air + h * .16, f); fold = max(fold, f * .8); tz = lerp(tz, z(4) + (front ? .16 : -.30) * h, f * (front ? .8 : .7)); }
		if (sit && !front) tz += sit * h * .30; if (sit && front) tz = lerp(tz, sz + .05 * h, sit);
		if (s.paw && front) { tz = lerp(tz, sz + h * .42, s.paw); ty = lerp(ty, sy + h * .08, s.paw); fold = max(fold, s.paw * .4); }
		lean = clamp((tz - z(4)) / h, -.8, .8); ty += gz * tz + gx * X;
		const ty4 = ty + y(4), kn = [ty4 + rotY(y(3) - y(4), z(3) - z(4), -tip), tz + rotZ(y(3) - y(4), z(3) - z(4), -tip)]; let ca = -lean * (front ? .75 : .55) + fold * (front ? 1.25 : .95) + tip * .35; if (sit && !front) ca = lerp(ca, .95, sit);
		const j2 = [kn[0] + rotY(y(2) - y(3), z(2) - z(3), ca), kn[1] + rotZ(y(2) - y(3), z(2) - z(3), ca)], l1 = hypot(y(1) - y(0), z(1) - z(0)), l2 = hypot(y(2) - y(1), z(2) - z(1)); let dy = j2[0] - sy, dz = j2[1] - sz, d = hypot(dy, dz) || 1e-6; const m = clamp(d, abs(l1 - l2) * 1.05 + .002, (l1 + l2) * .995);
		const way = ang(dy, dz), c = Math.acos(clamp((l1 * l1 + m * m - l2 * l2) / (2 * l1 * m), -1, 1)), w1 = way + (front ? c : -c), e = [sy + cos(w1) * l1, sz + sin(w1) * l1], j2b = [sy + cos(way) * m, sz + sin(way) * m];
		const R1 = w1 - ang(y(1) - y(0), z(1) - z(0)), R2 = ang(j2b[0] - e[0], j2b[1] - e[1]) - ang(y(2) - y(1), z(2) - z(1)), R3 = ang(kn[0] - j2b[0], kn[1] - j2b[1]) - ang(y(3) - y(2), z(3) - z(2)), k0 = 1 - dead;
		const q4 = [R1 - pa, R2 - R1, R3 - R2, -tip - R3]; for (let j = 0; j < 4; j++) q4[j] = n1(q4[j]);
		if (lie > .001) { // folded under the body: elbow (or knee) beside the chest, everything below it flat on the ground
			const sg = front ? -1 : 1, W = [sg * Math.acos(clamp((h * .07 - sy) / l1, -1, 1)), -sg * 1.62, sg * 1.52, sg * 1.62]; let before = pa; for (let j = 0; j < 4; j++) { const R = W[j] - ang(y(j + 1) - y(j), z(j + 1) - z(j)); q4[j] = lerp(q4[j], n1(R - before), lie); before = R; }
		}
		for (let j = 0; j < 4; j++) J[n + j].rotation.x = q4[j] * k0;
	}
}

// ---------------------------------------------------------------- birds: all of one kind in one draw call, the wings move in the shader
const birds = new Map();
export function birdKit(name) { const k = birds.get(name); if (k) return k.ok ? k : null; birds.set(name, { ok: false }); fetch(assetUrl(`assets/beasts/bird-${name}.bin`)).then(r => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); }).then(buf => { const n = new DataView(buf).getUint32(0, true); birds.set(name, { ok: true, buf, at: 4 + n, H: JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))) }); }).catch(e => { console.warn('beasts', e); setTimeout(() => birds.delete(name), 20000); }); return null; }
export function makeFlock(name, coat, cap) {
	const K = birdKit(name); if (!K) return null; const q = K.H, A = (T, o, c) => new T(K.buf, K.at + o, c), g = new THREE.BufferGeometry(); g.setAttribute('position', floats(A(Int16Array, q.pos, q.n * 4), q.k));
	for (const [a, T, o] of [['fly', Int16Array, q.fly], ['normal', Int8Array, q.nor], ['nfly', Int8Array, q.nfly], ['color', Uint8Array, q.col[min(coat, q.col.length - 1)]]]) g.setAttribute(a, new THREE.BufferAttribute(A(T, o, q.n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(A(Uint16Array, q.idx, q.i), 1));
	const act = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), wing = new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2); for (const a of [act, wing]) a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('act', act); g.setAttribute('wing', wing);
	const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .62 }); m.name = 'bird'; m.defines = { NO_SNOW: 1 }; const u = { uK: { value: q.k }, uW: { value: new THREE.Vector3(...q.wing) }, uN: { value: new THREE.Vector2(...q.neck) }, uL: { value: new THREE.Vector2(...q.leg) } };
	m.onBeforeCompile = s => { Object.assign(s.uniforms, u);
		// act: 0 wings folded .. 1 spread, the beat (angle of the wing), head down (radians), legs drawn up 0..1; wing: how much the tips lag, walking (angle of the legs)
		s.vertexShader = 'attribute vec4 fly, act; attribute vec3 nfly; attribute vec2 wing; uniform float uK; uniform vec3 uW; uniform vec2 uN, uL;\n' + s.vertexShader
			.replace('#include <beginnormal_vertex>', `float part = floor(color.a * 255. / 80. + .5), sOut = abs(fly.w), sw = act.y - wing.x * sOut * sOut; vec3 objectNormal = normal;
			if (part > 2.5) { vec3 nf = vec3(nfly.x * cos(sw) - sign(fly.w) * nfly.y * sin(sw), nfly.y * cos(sw) + sign(fly.w) * nfly.x * sin(sw), nfly.z); objectNormal = normalize(mix(normal, nf, act.x) + 1e-4); }
			float hc = cos(act.z), hs = sin(act.z); if (part > .5 && part < 1.5) objectNormal = vec3(objectNormal.x, objectNormal.y * hc - objectNormal.z * hs, objectNormal.y * hs + objectNormal.z * hc);`)
			.replace('#include <begin_vertex>', `vec3 transformed = position;
			if (part > 2.5) { vec3 f = fly.xyz * 32767. * uK; float r = abs(f.x) - uW.x, y = f.y - uW.y; f.x = sign(fly.w) * (uW.x + r * cos(sw) - y * sin(sw)); f.y = uW.y + r * sin(sw) + y * cos(sw); transformed = mix(position, f, act.x); }
			else if (part > 1.5) { float a = act.w * 1.75 + (position.x > 0. ? wing.y : -wing.y), c = cos(a), n = sin(a), y = position.y - uL.x, z = position.z - uL.y; transformed.y = uL.x + y * c - z * n + act.w * .012; transformed.z = uL.y + y * n + z * c; }
			else if (part > .5) { float y = position.y - uN.x, z = position.z - uN.y, k = smoothstep(-.02, .03, y); transformed.y = mix(position.y, uN.x + y * hc - z * hs, k); transformed.z = mix(position.z, uN.y + y * hs + z * hc, k); }`);
		s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vColor.rgb * vColor.rgb * (vColor.rgb * .3 + .7);'); }; m.customProgramCacheKey = () => 'bird';
	const mesh = new THREE.InstancedMesh(g, m, cap); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = true; mesh.receiveShadow = true; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.userData.keep = true;
	return { name, mesh, act, wing, q, drop() { mesh.removeFromParent(); g.dispose(); m.dispose(); mesh.dispose(); birds.delete(name); }, set(i, M, open, beat, head, legs, lag, walk) { mesh.setMatrixAt(i, M); act.setXYZW(i, open, beat, head, legs); wing.setXY(i, lag, walk); }, done(n) { mesh.count = n; mesh.visible = n > 0; if (n) mesh.instanceMatrix.needsUpdate = act.needsUpdate = wing.needsUpdate = true; } };
}
