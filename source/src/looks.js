// What people wear: every body gets its own clothes and hair colours, taken from the same look as its far-away stand-in,
// so nobody changes clothes when they come closer. One shader for body, head and hair adds what the photos lack up close:
// weave in the cloth, pores and light under the skin, wet eyes, and the shine that runs across strands of hair.
// The maps come from source/tools/people (roughnessMap: G roughness; body R upper / B lower clothes, both = shoes, alpha = skin; head R eyes / B skin).
import * as THREE from 'three';
import * as SW from './sway.js';
import { clothes, hairOf } from './styles.js';
import { NANO_GLSL, NANO_D, YEL_GLSL } from './nanoglsl.js';

// how the clothes of a body may change. suit = jacket and trousers match, keep = never (uniforms), top / bottom = only that half
const KIND = {
	Business_Female_01: 'suit', Business_Female_02: 'suit', Business_Female_03: 'suit', Business_Female_04: 'suit', Business_Male_01: 'suit', Business_Male_02: 'suit', Business_Male_04: 'suit', Business_Male_05: 'suit',
	Business_Male_06: 'office', Business_Male_07: 'office', Medical_Female_02: 'bottom', Male_Adult_13: 'bottom', Male_Adult_17: 'bottom', Sports_Male_04: 'top',
	Female_Adult_06: 'keep', Female_Adult_10: 'keep',
};
export const kindOf = name => KIND[name] || (/^(Police|Military|Fire|Medical_Male_02|Medical_Female_03)/.test(name) ? 'keep' : 'free');
const SUITS = ['#1b1d24', '#20283a', '#2c2e33', '#3a3c41', '#17171a', '#3b332d', '#5a5c60', '#6d655a'], OFFICE = ['#e8e9ea', '#c9d6e6', '#dfe3ea', '#d9ccd6', '#b9c4d2', '#e6e0d2'];
// black-brown to chestnut: a near-black dye flattened long hair into a dark hood
const HAIR = ['#17110d', '#24170f', '#33200f', '#45291a', '#5a3820', '#6e4526', '#3a2a22'], OWN_HAIR = /Business_Female_03|Male_Adult_0[136]$/; // these have hair painted on the head as well, which the dye does not reach
const rnd = (s, k) => { const x = Math.sin((s + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const pick = (a, r) => a[Math.floor(r * a.length) % a.length];

const HEAD = /* glsl */`
#define PFRONT 1.
uniform vec4 uTop, uBot, uShoe, uHairC, uHairF, uPat; uniform vec3 uPatC; uniform vec3 uSkinB, uSkinF, uGlowT, uGlowB, uGlowS, uGlowH; uniform float uGlow, uSuit, uSuitT; uniform vec3 uSuitA, uSuitG; float pLine = 0.; float pNano = 0., pHot = 0.; vec3 pNanoE = vec3(0.);
#ifndef PERSON_BODY
uniform vec4 uNano; uniform vec2 uMood;
#endif
 vec4 pMap; float pNear, pShoe, pFoldH = 0., pSeam = 0.;
#ifdef PERSON_BODY
varying vec3 vSuit, vBodyQ, vNano; varying float vRip; uniform vec2 uNanoB;
${NANO_GLSL}${YEL_GLSL}${NANO_D}
float pStripe(float d, float w) { float e = fwidth(d) + 1e-5; return 1. - smoothstep(w, w + e * 1.5, abs(d)); }
// lines of light on the armoured suit; q = where this spot is on the body standing at rest: x from the middle, y in eye heights, z from the head
float pLines(vec3 q) {
	float x = abs(q.x), l = 0., trunk = step(x, .17), arm = smoothstep(.2, .22, x) * step(.62, q.y);
	l = max(l, trunk * step(.74, q.y) * step(q.y, .87) * pStripe(q.y - .76 - x * .75, .0032)); // a V over chest and back
	l = max(l, trunk * step(.60, q.y) * step(q.y, .74) * pStripe(q.x, .0028));
	l = max(l, trunk * pStripe(q.y - .60, .0035));
	l = max(l, step(q.y, .55) * step(.09, q.y) * pStripe(q.z + .02, .0035) * step(.1, x)); // down the outside of the legs
	l = max(l, step(q.y, .5) * max(pStripe(q.y - .33, .003), pStripe(q.y - .075, .003)));
	l = max(l, arm * pStripe(fract(x * 7.) / 7. - .07, .0022));
	return l;
}
#endif
float pHash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(pHash(i), pHash(i + vec2(1., 0.)), f.x), mix(pHash(i + vec2(0., 1.)), pHash(i + 1.), f.x), f.y); }
// repaints cloth: the folds and seams of the photo stay, the dye changes. a = 1 / the photo's mean brightness, 0 = leave it
#ifdef PERSON_BODY
// how cloth creases on a body standing at rest (q: x across, y up from the soles, z front-back, 1 = the top of the head; arms out sideways):
// bunching at knees, ankles and elbows, long drape down trouser legs and sleeves, pull folds from the armpits and the crotch. s = seams
float pFold(vec3 q, float shirt, float pants, out float s) {
	float x = abs(q.x), y = q.y, h = 0., arm = smoothstep(.112, .135, x) * step(.68, y), leg = step(y, .475) * (1. - arm), body = (1. - arm) * step(.45, y);
	float n = pNoise(vec2(q.x * 31. + q.z * 17., y * 9.)), g = pNoise(vec2((q.x * 1.7 + q.z) * 46., y * 3.4)) - .5;
	h += pants * leg * (exp(-pow(abs(y - .285) / .035, 2.)) * sin(y * 310. + n * 5.) * .6 + smoothstep(.14, .05, y) * sin(y * 250. + n * 4.) * .7 + g * .9);
	h += pants * exp(-pow(abs(y - .462) / .028, 2.)) * step(x, .12) * sin((y * 1.3 - x) * 260. + n * 2.) * .4;
	h += shirt * body * (exp(-pow(abs(y - .745) / .05, 2.)) * smoothstep(.035, .1, x) * sin((y + x * .9) * 215. + n * 3.) * .45 + smoothstep(.63, .585, y) * sin(y * 235. + n * 6.) * .3);
	h += shirt * arm * (exp(-pow(abs(x - .215) / .03, 2.)) * sin(x * 330. + n * 4.) * .65 + (pNoise(vec2(x * 18., (q.z * 2.5 + y) * 58.)) - .5) * .45 + smoothstep(.27, .3, x) * sin(x * 280. + n * 3.) * .4);
	s = (pStripe(y - .585, .0032) * (1. - arm) + pStripe(x - .123, .0028) * step(.7, y) + leg * pStripe(q.z, .0024) * step(.05, x)) * (shirt + pants);
	return h - s * .8;
}
// a second colour in the cloth: how much of it is at this spot of the body standing at rest (q as in pFold). uPat: kind, how fine, how strong, size of a print (see styles.js)
float pBand(float v, float w) { float e = fwidth(v) + 1e-4, f = abs(fract(v) - .5); return (1. - smoothstep(w * .5 - e, w * .5 + e, f)) * (1. - smoothstep(.35, .8, e)) + w * smoothstep(.35, .8, e); }
float pPattern(vec3 q) {
	float k = uPat.x, x = abs(q.x), arm = smoothstep(.108, .118, x) * step(.68, q.y), along = mix(q.y, x, step(.5, arm)), round = mix(q.x, q.z, step(.5, arm)) + q.z * (1. - step(.5, arm)) * .6, s = 0.;
	if (k < 1.5) s = pBand(along * uPat.y * 2., .42);
	else if (k < 2.5) { float a = pBand(along * uPat.y * 2., .45), b = pBand(round * uPat.y * 2., .45), c = pBand(along * uPat.y * 2. + .5, .07) + pBand(round * uPat.y * 2. + .5, .07); s = (a + b) * .42 + c * .3; }
	else if (k < 3.5) s = arm;
	else if (k < 4.5) s = smoothstep(.722, .726, q.y);
	else if (k < 5.5) s = (1. - arm) * (pStripe(q.y - .7, .02) + pStripe(q.y - .665, .004)) + arm * pStripe(x - .2, .018);
	else if (k < 6.5) { vec2 p = vec2(q.x, q.y - .715) * uPat.w; float r = length(p), face = step(0., q.z * PFRONT); s = face * (1. - arm) * (pStripe(r - .036, .0045) + step(abs(p.x), .022) * (pStripe(p.y - .01, .004) + pStripe(p.y + .01, .004)) + step(abs(p.x), .05) * step(p.y, -.045) * step(-.058, p.y) * step(.3, fract(p.x * 70.))); }
	else if (k < 7.5) { vec2 p = vec2(round, along) * uPat.y * 2.; p.x += .5 * mod(floor(p.y), 2.); float e = max(fwidth(p.x), fwidth(p.y)), l1 = length(dFdx(p)), l2 = length(dFdy(p)), stretch = max(l1, l2) / max(1e-5, min(l1, l2)); p = fract(p) - .5; e = min(e, .6); s = (1. - smoothstep(.2 - e * .5, .2 + e * .5, length(p))) * (1. - smoothstep(2.4, 4., stretch)); }
	else s = pBand(round * uPat.y * 2., .1);
	return clamp(s, 0., 1.) * uPat.z;
}
#endif
vec3 dye(vec3 c, vec4 d, float k) { if (d.a <= 0.) return c; float l = dot(c, vec3(.2126, .7152, .0722)) * d.a; return mix(c, d.rgb * min(pow(l, .85), 2.6), k); }
`;
const patch = U => s => {
	Object.assign(s.uniforms, U);
	s.vertexShader = s.vertexShader.replace('#include <skinning_vertex>', '#include <skinning_vertex>\n' + SW.VERT).replace('#include <skinning_pars_vertex>', '#include <skinning_pars_vertex>\n' + SW.VERT_PARS).replace('#include <common>', '#include <common>\n#ifdef PERSON_BODY\nuniform mat4 uSuitM, uNanoM; varying vec3 vSuit, vBodyQ, vNano;\n#endif').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef PERSON_BODY\nvSuit = (uSuitM * vec4(position, 1.)).xyz; vNano = (uNanoM * vec4(position, 1.)).xyz; vBodyQ = vec3(position.x * .5, position.z * .5 + .5, position.y * .5);\n#endif');
	s.fragmentShader = s.fragmentShader
		.replace('#include <common>', '#include <common>\n' + HEAD)
		.replace('#include <map_fragment>', /* glsl */`#include <map_fragment>
			pNear = 1. - smoothstep(2.5, 7., vViewPosition.z);
			#ifdef PERSON_BODY
				pMap = texture2D(roughnessMap, vRoughnessMapUv);
				pShoe = min(pMap.r, pMap.b); pMap.rb -= pShoe;
				if (uSuit > 0.) { // the armoured suit covers everything below the chin
					vec2 hx = vSuit.xy * vec2(1., 1.6) * 46.; hx.x += mod(floor(hx.y), 2.) * .5; vec2 hc = abs(fract(hx) - .5); float seam = smoothstep(.40, .48, max(hc.x, hc.y)) * pNear;
					float ink = dot(diffuseColor.rgb, vec3(.33)); pLine = pLines(vSuit) * (.75 + .25 * sin(uSuitT * 2.2 + vSuit.y * 9.));
					diffuseColor.rgb = uSuitA * (.8 + .5 * smoothstep(0., .4, ink)) * (1. - .55 * seam) * (1. - pLine);
				} else diffuseColor.rgb = dye(dye(dye(diffuseColor.rgb, uTop, pMap.r), uBot, pMap.b), uShoe, pShoe) * mix(vec3(1.), uSkinB, clamp(2. - 2. * pMap.a, 0., 1.));
				if (uPat.x > 0. && uSuit <= 0.) { float l = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722)) / max(.02, dot(uTop.rgb, vec3(.2126, .7152, .0722))); diffuseColor.rgb = mix(diffuseColor.rgb, uPatC * clamp(l, .35, 1.5), pPattern(vBodyQ) * pMap.r); } // the folds stay
				if (uNano.x > 0.) { // the undersuit of 아스트라페 (nanosuit.js): dark woven metal with lightning in it, closing grain by grain
					float d = nDist(vNano, uNanoB), k = nCover(vNano, d, uNano.x);
					if (k > -.02) pHot = (1. - smoothstep(0., .05, abs(k))) * (.25 + 3. * step(.78, nH(floor(vNano * 330.) + floor(uNano.z * 18.))));
					if (k > 0.) { pNano = 1.;
						vec3 g = vNano * 520.; float weave = .6 + .4 * sin(g.x + g.y) * sin(g.y - g.x + g.z), v = max(0., nVein(vNano + .7)), run = pow(max(0., .5 + .5 * sin(d * 15. - uNano.z * (3. + 6. * uNano.y) + nN(vNano * 6.) * 4.)), 3.);
						diffuseColor.rgb = vec3(.022, .021, .027) * mix(1., weave, pNear); pNanoE = vec3(1.35, .42, 3.2) * v * (.05 + run * (.2 + 1.4 * uNano.y)) + vec3(1., .85, 1.) * pow(v, 6.) * run * uNano.y; if (uNano.w < -1.) pNanoE = yel(pNanoE, -uNano.w); if (uNano.w > 0.) { float y_ = smoothstep(0., .08, uNano.w - d); pNanoE = yel(pNanoE, y_) * (1. + .5 * y_); } }
				}
				pFoldH = (pFold(vBodyQ, pMap.r, pMap.b, pSeam) + vRip * 2.2) * pNear * (1. - uSuit) * (1. - pNano); diffuseColor.rgb *= 1. - .3 * pSeam * pNear * (1. - uSuit) * (1. - pNano) + .06 * clamp(pFoldH, -1., 1.); // seams sit in shadow, fold tops catch a little more
			#endif
			#ifdef PERSON_HEAD
				pMap = texture2D(roughnessMap, vRoughnessMapUv); diffuseColor.rgb *= mix(vec3(1.), uSkinF, pMap.b);
				float pScalp = (1. - pMap.b) * (1. - pMap.r) * (1. - step(.57, vMapUv.y) * step(vMapUv.x, .37)) * (1. - smoothstep(.28, .31, vMapUv.y) * (1. - smoothstep(.17, .2, abs(vMapUv.x - .5)))); // hair and brows painted on the head; not the eyeballs and the mouth (lower left corner), nor the middle of the face, where beards keep their own colour
				if (uMood.x + uMood.y > .01) { // red cheeks, nose and ears after a drink; dark rings and red eyes without sleep (street.js). Every head has its features at the same place of the picture
					vec2 f = vec2(abs(vMapUv.x - .5), vMapUv.y), a = (f - vec2(.1, .352)) * vec2(17., 21.), n = (f - vec2(0., .338)) * vec2(34., 32.), r = (f - vec2(.255, .345)) * vec2(22., 15.), g = (f - vec2(.066, .304)) * vec2(25., 62.), y = (vMapUv - vec2(.262, .932)) * vec2(1., 1.);
					float red = min(1., exp(-dot(a, a)) + .8 * exp(-dot(n, n)) + .8 * exp(-dot(r, r))) * uMood.x * pMap.b, ring = exp(-dot(g, g)) * uMood.y * pMap.b, eye = smoothstep(.3, .7, pMap.r) * smoothstep(.018, .03, length(y)) * (1. - smoothstep(.06, .08, length(y)));
					diffuseColor.rgb *= mix(vec3(1.), vec3(1.16, .56, .55), red * .85) * mix(vec3(1.), vec3(.5, .41, .5), ring * .8) * mix(vec3(1.), vec3(1.02, .66, .62), eye * max(uMood.x, uMood.y) * .8);
				}
				diffuseColor.rgb = dye(diffuseColor.rgb, uHairF, pScalp); if (uNano.x > .3) diffuseColor.rgb *= mix(1., .035, smoothstep(.3, .5, uNano.x)); // under the helmet and the collar
			#endif
			#ifdef PERSON_HAIR
				diffuseColor.rgb = dye(diffuseColor.rgb, uHairC, 1.);
			#endif`)
		.replace('#include <emissivemap_fragment>', /* glsl */`#include <emissivemap_fragment>
			#ifdef PERSON_BODY
				totalEmissiveRadiance += uSuitG * pLine * 2.4 + pNanoE + vec3(1.35, .42, 3.2) * pHot;
			#endif
			if (uGlow > 0.) { // glowing clothes: the folds still show in the light they give
				float fold = .55 + .45 * smoothstep(0., .5, dot(diffuseColor.rgb, vec3(.33)));
				vec3 gl = vec3(0.);
				#ifdef PERSON_BODY
					gl = uGlowT * pMap.r + uGlowB * pMap.b + uGlowS * pShoe;
				#endif
				#ifdef PERSON_HEAD
					gl = uGlowH * pScalp;
				#endif
				#ifdef PERSON_HAIR
					gl = uGlowH;
				#endif
				totalEmissiveRadiance += gl * uGlow * fold; diffuseColor.rgb *= 1. - .85 * clamp(max(gl.r, max(gl.g, gl.b)), 0., 1.); // the light's own colour, not washed out by the cloth
			}`)
		.replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
			#ifdef PERSON_HEAD
				roughnessFactor = mix(roughnessFactor, .06, smoothstep(.3, .7, pMap.r)); // wet eyes
			#endif
			#ifdef PERSON_BODY
				roughnessFactor = mix(roughnessFactor, .36, smoothstep(.3, .7, pShoe)); // leather shoes keep a dull shine
			#endif`)
		.replace('#include <metalnessmap_fragment>', /* glsl */`#include <metalnessmap_fragment>
			#ifdef PERSON_BODY
			if (uSuit > 0.) { metalnessFactor = .75; roughnessFactor = .34; }
			if (pNano > 0.) { metalnessFactor = .85; roughnessFactor = .46; }
			#endif`)
		.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
			#ifdef USE_NORMALMAP_TANGENTSPACE
			if (pNear > 0.) {
				#ifdef PERSON_BODY
					vec2 q = vMapUv * 760.; float cl = clamp(pMap.r + pMap.b, 0., 1.), fw = 1. - smoothstep(.35, .9, max(fwidth(q.x), fwidth(q.y)));
					normal = normalize(normal + tbn * vec3(sin(q.x * 6.2832) * .07, sin(q.y * 6.2832) * .07, 0.) * cl * fw * pNear);
				#endif
				#ifdef PERSON_HEAD
					vec2 q = vMapUv * 420.; float fw = (1. - smoothstep(.4, 1.1, max(fwidth(q.x), fwidth(q.y)))) * pNear * pMap.b, n0 = pNoise(q);
					normal = normalize(normal + tbn * vec3(pNoise(q + vec2(.4, 0.)) - n0, pNoise(q + vec2(0., .4)) - n0, 0.) * .3 * fw);
				#endif
			}
			#endif
			#ifdef PERSON_BODY
			{ // the folds as relief: the surface tilts along the slope of pFold on screen
				float fh = pFoldH * .006, aa = 1. - smoothstep(.002, .012, length(vec2(dFdx(fh), dFdy(fh))));
				vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection;
				vec3 gr = sign(det) * (dFdx(fh) * aa * r1 + dFdy(fh) * aa * r2); if (abs(det) > 1e-12) normal = normalize(abs(det) * normal - gr);
			}
			#endif`)
		.replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
			{
				vec3 lit = reflectedLight.directDiffuse / max(diffuseColor.rgb, vec3(.02)); float nv = saturate(dot(normal, normalize(vViewPosition)));
				#if defined( PERSON_HEAD ) && NUM_DIR_LIGHTS > 0
					{ float e = smoothstep(.3, .7, pMap.r); vec3 rv = reflect(-normalize(vViewPosition), normal); // a sharp catchlight in the wet eye
						reflectedLight.directSpecular += lit * pow(saturate(dot(rv, directionalLights[0].direction)), 600.) * 3. * e; reflectedLight.indirectSpecular *= 1. + 1.5 * e; }
				#endif
				#ifdef PERSON_HEAD
					reflectedLight.indirectDiffuse += lit * diffuseColor.rgb * vec3(.10, .025, .01) * pMap.b + reflectedLight.indirectDiffuse * vec3(.10, .02, 0.) * pMap.b * (1. - nv); // light that went in and came out red
				#endif
				#ifdef PERSON_BODY
					reflectedLight.indirectDiffuse += (reflectedLight.indirectDiffuse * .5 + lit * diffuseColor.rgb * .12) * pow(1. - nv, 3.) * clamp(pMap.r + pMap.b, 0., 1.); // fuzz at the outline
				#endif
				#if defined( PERSON_HAIR ) && NUM_DIR_LIGHTS > 0
					vec3 up = (viewMatrix * vec4(0., 1., 0., 0.)).xyz, T = normalize(up - normal * dot(up, normal) + vec3(1e-5)); // hair mostly hangs down
					float jit = pNoise(vMapUv * 240.) - .5; T = normalize(T + normal * (jit * .35 - .1));
					vec3 H = normalize(normalize(vViewPosition) + directionalLights[0].direction); float th = dot(T, H), sh = sqrt(max(0., 1. - th * th));
					float k = dot(lit, vec3(.33)); reflectedLight.directSpecular += lit * (pow(sh, 60.) * .025 + pow(sh, 14.) * .3 * diffuseColor.rgb);
					reflectedLight.directSpecular *= .75; reflectedLight.indirectSpecular *= .35; // the flat cards would mirror the sky like tape
				#endif
			}`);
};
// one material of one person. Materials of the same part share a compiled shader
export function fit(m, U) {
	const part = { body: 'BODY', head: 'HEAD', hair: 'HAIR' }[m.name]; if (!part) return m;
	m.defines = { ...m.defines, ['PERSON_' + part]: '' }; m.onBeforeCompile = patch(U); m.customProgramCacheKey = () => 'person'; m.look = U; return m;
}
export function prepare(gltf) { // once per loaded file
	const info = {};
	gltf.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; m.metalnessMap = null; m.metalness = 0; m.envMapIntensity = .8; const e = m.userData; if (m.name === 'body') Object.assign(info, { T: e.T, B: e.B, F: e.F, skin: e.skin }); if (m.name === 'head') info.face = e.face; if (m.name === 'hair') info.H = e.H; });
	return info;
}
// own materials for one body; colour() then changes only numbers
// close up, hair gets a second layer with only the thin half-transparent strands and lashes the solid one has to cut off
const softHair = (o, U) => {
	const m = fit(o.material.clone(), U); m.transparent = true; m.depthWrite = false; m.alphaTest = .02; m.side = THREE.DoubleSide; m.forceSinglePass = true;
	const s = new THREE.SkinnedMesh(o.geometry, m); s.bind(o.skeleton, o.bindMatrix); s.position.copy(o.position); s.quaternion.copy(o.quaternion); s.scale.copy(o.scale); s.name = 'softHair'; s.userData.soft = true; s.receiveShadow = true; s.renderOrder = 1; o.parent.add(s); return s;
};
const NOSWAY = () => ({ uSwI: { value: new THREE.Vector3() }, uSwH: { value: new THREE.Vector3() }, uSwS: { value: new THREE.Vector3() }, uSwP: { value: new THREE.Vector3() }, uSwM: { value: new THREE.Matrix4() }, uSwK: { value: 0 } });
export function own(av, woman) {
	const v3 = () => ({ value: new THREE.Vector3() }), U = { ...SW.uniforms(), uGlowT: v3(), uGlowB: v3(), uGlowS: v3(), uGlowH: v3(), uGlow: { value: 0 }, uSuit: { value: 0 }, uSuitT: { value: 0 }, uSuitA: v3(), uSuitG: v3(), uSuitM: { value: new THREE.Matrix4() }, uNano: { value: new THREE.Vector4() }, uMood: { value: new THREE.Vector2() }, uNanoH: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uNanoM: { value: new THREE.Matrix4() }, uNanoB: { value: new THREE.Vector2() }, uTop: { value: new THREE.Vector4() }, uBot: { value: new THREE.Vector4() }, uPat: { value: new THREE.Vector4() }, uPatC: v3(), uShoe: { value: new THREE.Vector4() }, uSkinB: { value: new THREE.Vector3(1, 1, 1) }, uSkinF: { value: new THREE.Vector3(1, 1, 1) }, uHairC: { value: new THREE.Vector4() }, uHairF: { value: new THREE.Vector4() } }, done = new Map();
	av.traverse(o => { if (!o.isMesh) return; if (!done.has(o.material)) done.set(o.material, fit(o.material.clone(), o.isSkinnedMesh ? { ...U, ...(SW.measure(o, woman) || NOSWAY()) } : { ...U, ...NOSWAY() })); o.material = done.get(o.material); });
	let hair = null; av.traverse(o => { if (o.isSkinnedMesh && o.material.name === 'hair') hair = o; });
	return { U, hair, soft: hair && softHair(hair, hair.material.look) };
}
const c = new THREE.Color();
const set = (u, hex, mean) => { if (!hex || !mean) return u.value.set(0, 0, 0, 0); c.set(hex); u.value.set(c.r * .8, c.g * .8, c.b * .8, 1 / Math.max(.008, mean[0] * .2126 + mean[1] * .7152 + mean[2] * .0722)); };
const skin = (u, hex, mean) => { if (!hex || !mean) return u.value.set(1, 1, 1); c.set(hex); u.value.set(...['r', 'g', 'b'].map((k, i) => Math.min(3, c[k] * .8 / Math.max(.02, mean[i])))); };
// chosen colours: { top, bottom, shoes, hair, skin }, each a hex colour, or nothing for the colour in the photo.
// glow: { top, bottom, shoes, hair } the same way (nothing = no light), glowPower: how bright (default 1)
export function paint(U, info, w = {}) {
	U.uPat.value.set(0, 0, 0, 1);
	set(U.uTop, w.top, info.T); set(U.uBot, w.bottom, info.B); set(U.uShoe, w.shoes, info.F); set(U.uHairC, w.hair, info.H); set(U.uHairF, w.scalp && w.hair, info.S); skin(U.uSkinB, w.skin, info.skin); skin(U.uSkinF, w.skin, info.face);
	const g = w.glow, lit = (u, hex) => { if (hex) { c.set(hex); u.value.set(c.r, c.g, c.b); } else u.value.set(0, 0, 0); };
	U.uGlow.value = g ? w.glowPower ?? 1 : 0; if (g) { lit(U.uGlowT, g.top); lit(U.uGlowB, g.bottom); lit(U.uGlowS, g.shoes); lit(U.uGlowH, g.hair); }
}
// the mean colour of the hair painted on a head (info.S), measured the first time somebody dyes it; null = next to none
export function scalp(info, av) {
	if (info.S !== undefined) return; info.S = null; let m = null; av.traverse(o => { if (o.isMesh && o.material.name === 'head') m = o.material; });
	if (!m?.map?.image || !m.roughnessMap?.image) return;
	const n = 96, read = t => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(t.userData.small || t.image, 0, 0, n, n); return g.getImageData(0, 0, n, n).data; }, a = read(m.map), b = read(m.roughnessMap), lin = v => (v / 255) ** 2.2, s = [0, 0, 0]; let w = 0;
	for (let i = 0; i < n * n; i++) { const k = i * 4; if (i >= n * n * .5 || a[k] + a[k + 1] + a[k + 2] < 9 || b[k + 2] > 90) continue; w++; for (let j = 0; j < 3; j++) s[j] += lin(a[k + j]); }
	if (w > n * n * .03) info.S = s.map(v => v / w);
}
export const canPaint = info => ({ top: !!info.T, bottom: !!info.B, shoes: !!info.F, hair: !!info.S, skin: !!info.face });
// look = the stand-in's look (models.js); without one (the player) the body keeps the colours of its photos
export function colour(U, info, name, look, seed = 0) {
	const k = look ? kindOf(name) : 'keep', free = k === 'free'; let top = null, bot = null, hair = null;
	if (k === 'suit') top = bot = pick(SUITS, rnd(seed, 1));
	else if (k === 'office') { top = pick(OFFICE, rnd(seed, 2)); bot = look.pants; }
	else { if (free || k === 'top') top = look.shirt; if (free || k === 'bottom') bot = look.pants; }
	if (k !== 'keep' && info.H) hair = info.H[0] > .06 || OWN_HAIR.test(name) ? null : pick(HAIR, rnd(seed, 3)); // grey, blond and red heads stay as they are
	if (!look?.town || k === 'keep') return paint(U, info, { top, bottom: bot, hair });
	// citizens: shoes, hair and patterns of their own (styles.js); hair painted on the head is dyed with the rest
	const C = clothes(look, /Female/.test(name), seed), tone = info.H && info.H[0] > .06 || /Male_Adult_0[35]$/.test(name) ? null : hairOf(seed);
	paint(U, info, { top, bottom: bot, hair: tone, scalp: !!info.S, shoes: k === 'suit' ? null : C.shoes });
	if (C.pat && (free || k === 'top') && info.T) { U.uPat.value.set(...C.pat, .85 + rnd(seed, 7) * .5); c.set(C.patC); U.uPatC.value.set(c.r * .8, c.g * .8, c.b * .8); }
}
