// Bounced light. From every second pixel one ray looks around: it brings back the colour of what it hits, or of the sky.
// The rays of many frames are collected (temporal), then smoothed along surfaces (three steps). The combine pass
// swaps the even sky light every surface got for this one: alleys get darker, walls glow in the colour of what they face.
import { SOUND } from '../post.js';
import * as THREE from 'three';
import { SKY_LOOKUP } from './sky.js';
import { traceGLSL } from './bvh.js';
import { moversGLSL } from './movers.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const HEAD = SOUND + /* glsl */`
	uniform sampler2D tGrab; uniform mat4 uCamW, uView; uniform vec3 uCamP; uniform vec2 uTan, uRes; uniform float uFar; varying vec2 vUv;
	vec3 ray(vec2 uv) { return vec3((uv * 2. - 1.) * uTan, -1.); }
	vec3 worldAt(vec2 uv, float z) { return uCamP + mat3(uCamW) * (ray(uv) * z); }
`;
export function createGI(U, SU, lamps) {
	const rt = (f = THREE.HalfFloatType) => new THREE.WebGLRenderTarget(1, 1, { type: f, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
	const geo = [rt(THREE.FloatType), rt(THREE.FloatType)], raw = rt(), hist = [rt(), rt()], soft = [rt(), rt()]; let flip = 0, fresh = true;
	const own = { tGeo: { value: null }, tGeoOld: { value: null }, tRaw: { value: raw.texture }, tHist: { value: null }, tIn: { value: null }, uPrev: { value: new THREE.Matrix4() }, uPrevP: { value: new THREE.Vector3() }, uKeep: { value: 0 }, uStep: { value: 1 }, uSeed: { value: 0 }, uHalf: { value: new THREE.Vector2(1, 1) } };
	const take = k => Object.fromEntries(k.split(' ').map(n => [n, own[n] || U[n] || SU[n]])), base = 'tGrab uCamW uView uCamP uTan uRes uFar uHalf ';
	const mk = (k, fragmentShader, vertexShader = VS, defines = {}) => new THREE.ShaderMaterial({ uniforms: take(base + k), vertexShader, fragmentShader, defines, depthTest: false, depthWrite: false, blending: THREE.NoBlending });

	// direction of the surface and distance, for one of the four pixels under each half-size one
	const geom = mk('', HEAD + /* glsl */`
		float zAt(vec2 uv) { return texture2D(tGrab, uv).r; }
		void main() {
			vec2 px = 1. / uRes, uv = (floor(vUv * uRes * .5) * 2. + .5) * px; float z = zAt(uv); if (z > uFar * .98) { gl_FragColor = vec4(0., 1., 0., 0.); return; }
			vec3 P = ray(uv) * z; float zl = zAt(uv - vec2(px.x, 0.)), zr = zAt(uv + vec2(px.x, 0.)), zd = zAt(uv - vec2(0., px.y)), zu = zAt(uv + vec2(0., px.y));
			vec3 dx = abs(zl - z) < abs(zr - z) ? P - ray(uv - vec2(px.x, 0.)) * zl : ray(uv + vec2(px.x, 0.)) * zr - P, dy = abs(zd - z) < abs(zu - z) ? P - ray(uv - vec2(0., px.y)) * zd : ray(uv + vec2(0., px.y)) * zu - P;
			vec3 N = normalize(mat3(uCamW) * cross(dx, dy)); if (N.y > .93) N = vec3(0., 1., 0.); gl_FragColor = vec4(N, z);
		}`);
	const rays = mk('tGeo uSeed uNodes uTris uKeyDir uKeyCol uAmbUp uAmbLow uRtNight uShadowMap uShadowM uShadowOn uLampP uLampL uMov uMovN uShapes uSkyLut uCloudA uCloudB uCloudMix', '#include <packing>\n' + HEAD + SKY_LOOKUP + traceGLSL(true) + moversGLSL(true) + /* glsl */`
		uniform sampler2D tGeo; uniform float uSeed; varying vec3 vSky;
		uint hash(uvec3 v) { v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; return v.x ^ v.y; }
		void main() {
			vec4 g = texture2D(tGeo, vUv); if (g.w <= 0. || g.w > 700.) { gl_FragColor = vec4(0.); return; }
			vec3 N = g.xyz, P = worldAt((floor(gl_FragCoord.xy) * 2. + .5) / uRes, g.w), o = P + N * (.04 + g.w * .0015);
			// spread evenly over the pixels of one frame and over the frames
			uvec2 c = uvec2(gl_FragCoord.xy); uint h = hash(uvec3(c, 7u)); vec2 r = fract(vec2(float(h & 0xffffu), float(h >> 16u)) / 65536. + uSeed * vec2(.75487766, .56984029));
			float a = r.x * 6.2831853, q = sqrt(r.y); vec3 t = normalize(abs(N.y) < .9 ? cross(N, vec3(0., 1., 0.)) : cross(N, vec3(1., 0., 0.))), b = cross(N, t), d = normalize(t * cos(a) * q + b * sin(a) * q + N * sqrt(max(0., 1. - r.y)));
			float far = 140., th; vec3 L; bool ground = N.y > .8;
			int tri = traceCity(o, d, far, false, th); float gt = d.y < -.001 && o.y < 12. ? max(0., o.y - .1) / -d.y : 1e9; Mover m; float reach = min(tri >= 0 ? th : far, gt);
			if (traceMovers(o, d, min(reach, 60.), false, !ground, m)) L = m.alb * lightAt(o + d * m.t, m.n) + m.em;
			else if (gt < reach + .001 && gt < far) L = shadeGround(o + d * gt);
			else if (tri >= 0) L = shadeCity(tri, o, d, th);
			else { vec3 s = skyLut(vec3(d.x, max(d.y, .01), d.z)); L = uAmbUp * mix(vec3(1.), min(s / max(vSky, vec3(1e-4)), vec3(4.)), .8) * (d.y < 0. ? .6 : 1.); }
			float top = max(max(L.r, L.g), L.b), cap = 3. * max(uAmbUp.g, .9); gl_FragColor = vec4(L * min(1., cap / max(top, 1e-4)), 1.);
		}`, SKY_LOOKUP + 'varying vec2 vUv; varying vec3 vSky; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); vSky = vec3(0.); for (int i = 0; i < 32; i++) { float r = sqrt((float(i) + .5) / 32.), a = float(i) * 2.39996; vSky += skyLut(vec3(cos(a) * r, sqrt(1. - r * r), sin(a) * r)) / 32.; } }', { SHADED: lamps, RAYS: 1 });
	const gather = mk('tGeo tGeoOld tRaw tHist uPrev uPrevP uKeep', HEAD + /* glsl */`
		uniform sampler2D tGeo, tGeoOld, tRaw, tHist; uniform mat4 uPrev; uniform vec3 uPrevP; uniform vec2 uHalf; uniform float uKeep;
		void main() {
			vec4 g = texture2D(tGeo, vUv); vec3 now = soundPx(texture2D(tRaw, vUv)).rgb; if (g.w <= 0.) { gl_FragColor = vec4(0.); return; }
			vec3 P = worldAt((floor(gl_FragCoord.xy) * 2. + .5) / uRes, g.w); vec4 c = uPrev * vec4(P, 1.); vec4 old = vec4(0.); float w = 0.;
			if (uKeep > .5 && c.w > 0.) {
				vec2 f = (c.xy / c.w * .5 + .5) * uHalf - .25, i = floor(f); f -= i;
				for (int k = 0; k < 4; k++) {
					vec2 e = vec2(k & 1, k >> 1), uv = (i + e + .5) / uHalf; if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) continue;
					vec4 go = texture2D(tGeoOld, uv); float s = (e.x > .5 ? f.x : 1. - f.x) * (e.y > .5 ? f.y : 1. - f.y) + .01;
					s *= step(abs(go.w - c.w), c.w * .04 + .06) * step(.7, dot(go.xyz, g.xyz)); old += texture2D(tHist, uv) * s; w += s;
				}
			}
			if (w > .02) old /= w; else old = vec4(0.);
			// what the neighbours see now keeps old light from trailing behind things that move
			if (old.a > .5) { vec3 m = vec3(0.), v = vec3(0.); for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) { vec3 s = texture2D(tRaw, vUv + vec2(x, y) * 1.5 / uHalf).rgb; m += s; v += s * s; } m /= 25.; v = sqrt(max(vec3(0.), v / 25. - m * m)); old.rgb = clamp(old.rgb, m - v * 1.1, m + v * 1.1); }
			float n = min(old.a + 1., 28.); gl_FragColor = soundPx(vec4(mix(old.rgb, now, 1. / n), n));
		}`);
	const smooth = mk('tGeo tIn uStep', HEAD + /* glsl */`
		uniform sampler2D tGeo, tIn; uniform vec2 uHalf; uniform float uStep;
		void main() {
			vec4 g = texture2D(tGeo, vUv), c = texture2D(tIn, vUv); if (g.w <= 0.) { gl_FragColor = c; return; } vec3 P = ray(vUv) * g.w, n = mat3(uView) * g.xyz; vec4 s = vec4(0.); float w = 0.;
			for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
				vec2 e = vec2(x, y), uv = vUv + e * uStep / uHalf; vec4 q = texture2D(tGeo, uv); if (q.w <= 0.) continue;
				float k = exp(-dot(e, e) * .35) * pow(max(0., dot(q.xyz, g.xyz)), 24.) * exp(-abs(dot(n, ray(uv) * q.w - P)) / (.03 + g.w * .006)); s += texture2D(tIn, uv) * k; w += k;
			}
			gl_FragColor = w > 0. ? vec4(s.rgb / w, c.a) : c;
		}`);
	const all = [geom, rays, gather, smooth], vp = new THREE.Matrix4();
	return {
		get out() { return soft[0].texture; }, get geo() { return geo[flip].texture; }, own,
		setSize(w, h) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); own.uHalf.value.set(w, h); for (const t of [...geo, raw, ...hist, ...soft]) t.setSize(w, h); fresh = true; },
		forget() { fresh = true; },
		draw(run, camera) {
			flip ^= 1; own.uSeed.value = (own.uSeed.value + 1) % 4096; own.uKeep.value = fresh ? 0 : 1; fresh = false;
			own.tGeoOld.value = geo[flip ^ 1].texture; run(geom, geo[flip]); own.tGeo.value = geo[flip].texture; run(rays, raw);
			own.tHist.value = hist[flip ^ 1].texture; run(gather, hist[flip]); let from = hist[flip];
			[[1, soft[0]], [2, soft[1]], [4, soft[0]]].forEach(([st, to]) => { own.uStep.value = st; own.tIn.value = from.texture; run(smooth, to); from = to; });
			own.uPrev.value.copy(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
		},
		dispose() { for (const t of [...geo, raw, ...hist, ...soft]) t.dispose(); all.forEach(m => m.dispose()); },
	};
}

// for the combine pass: how much brighter or darker, and in which colour, a surface is than under the even sky light
export const giApply = rays => !rays ? 'uniform float uGI; vec3 bounced(vec3 c, float z, vec3 Wp, float lit) { return c; }\n' : /* glsl */`
uniform sampler2D tGI, tGeo; uniform float uGI;
vec3 bounced(vec3 c, float z, vec3 Wp, float lit) {
	vec2 h = ceil(uRes * .5), f = vUv * uRes * .5 - .25, i = floor(f); f -= i; vec3 L = vec3(0.), N = vec3(0.); float w = 0.;
	for (int k = 0; k < 4; k++) {
		vec2 e = vec2(k & 1, k >> 1), uv = (i + e + .5) / h; vec4 g = texture2D(tGeo, uv); if (g.w <= 0.) continue;
		vec3 Q = uCamP + mat3(uCamW) * (ray((floor(i + e) * 2. + .5) / uRes) * g.w); float s = ((e.x > .5 ? f.x : 1. - f.x) * (e.y > .5 ? f.y : 1. - f.y) + .02) * exp(-abs(dot(g.xyz, Q - Wp)) / (.02 + z * .004)) + 1e-5; L += texture2D(tGI, uv).rgb * s; N += g.xyz * s; w += s;
	}
	if (w <= 0.) return c; L /= w; N = normalize(N);
	vec3 even = mix(uAmbLow, uAmbUp, N.y * .5 + .5), direct = uKeyCol * max(0., dot(N, uKeyDir)) * .3183 * lit * sunSeen(Wp + N * .06) + lampsAt(Wp, N);
	L = L * 1.15 + even * .24; // light that has bounced more often than the ray follows
	vec3 k = clamp((direct + L) / (direct + even), .3, 9.); k = mix(vec3(1.), k, uGI * smoothstep(700., 450., z));
	vec3 most = (direct + even) * .95, own = max(vec3(0.), c - most); return (c - own) * k + own; // what is brighter than any lit surface can be shines by itself
}`;
