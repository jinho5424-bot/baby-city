// Ultra graphics: everything here exists only while the quality setting is "ultra".
//  sea.js  waves, foam, reflections  |  ../fireball.js  explosions, fire and smoke  |  rain.js, wet.js  rain and wet streets
//  lens.js  motion blur, focus, sun flare   |  nature.js  wind in trees, blades of grass  |  skin.js  people, rooms behind windows
//  sky.js  physical sky, clouds, sun, moon   |  bvh.js  the city as a ray-tracing structure  |  movers.js  people and cars in it  |  gi.js  bounced light
//  here    wet streets, ray-traced reflections and far shadows, light shafts, haze, final grade
// Per frame: city -> grab (depth + mirror strength) -> ambient occlusion -> bounced light -> trace -> shafts -> combine -> lens -> bloom -> grade
import * as THREE from 'three';
import { SOUND } from '../post.js';
import { Pass, FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { createUltraSky, sunTransmittance, SKY_LOOKUP } from './sky.js';
import { WET } from './wet.js';
import { SNOW } from '../snowcover.js';
import { createRain } from './rain.js';
import { createSea } from './sea.js';
import { createBoom } from '../fireball.js';
import { createLens } from './lens.js';
import { createNature, lawn } from './nature.js';
import { person, rooms, dirt } from './skin.js';
import { buildCityBVH, traceGLSL, LIGHT_AT } from './bvh.js';
import { createMovers, moversGLSL } from './movers.js';
import { createGI, giApply } from './gi.js';
import { WALL_LOOK, wallFx, towerFx, FXAA } from './facades.js';
import { createStorm } from './storm.js';
import { sweepMaterials } from './materials.js';
import { WET as WET_NOW } from '../wetness.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, sstep = THREE.MathUtils.smoothstep;
const NLAMP = 12;

const LIGHT_GLSL = 'uniform vec3 uKeyDir, uKeyCol, uAmbUp, uAmbLow;\n' + LIGHT_AT;

export function createUltra(ctx) {
	const { renderer, scene, camera, sun, hemi, sky, sky2, stars, lampLights, headL, headT, fxLight, isMobile } = ctx;
	const supported = !!renderer.getContext().getExtension('EXT_color_buffer_float');
	const rays = !isMobile, TRACE_GLSL = traceGLSL(rays); // ray tracing of any kind is for computers only, see bvh.js
	const MOVERS_GLSL = moversGLSL(rays), SHADED = rays ? { SHADED: NLAMP, RAYS: 1 } : { SHADED: NLAMP, MOBILE: 1 }; // MOBILE: fewer, longer steps where phones pay most (v2.29.0)
	let on = false, S3 = null, storm = null, rain3 = null, sea = null, fire = null, lens = null, nature = null, movs = null, gi = null, giOn = false, moving = false, lensOn = false, bvh = null, built = false, sized = [0, 0], saved = null, wet = 0, envWait = 0, lastEnv = '';
	const world = () => ctx.world;
	const one = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); one.needsUpdate = true;
	const movers = () => { // whatever moves by itself and is close enough for its blur to show
		const p = ctx.player(), g = ctx.game, c = camera.position, out = []; if (g.ride) out.push({ id: g.ride, pos: g.ride.pos, r: 11 }); else if (p?.car) out.push({ id: p.car, pos: p.car.pos, r: 3.4 }); else if (p) out.push({ id: p, pos: p.pos, r: .95 });
		const near = []; for (const k of ctx.cars) if (k !== p?.car && k.obj?.visible) { const d = k.pos.distanceToSquared(c); if (d < 3600) near.push([d, k]); }
		near.sort((a, b) => a[0] - b[0]); for (const [, k] of near.slice(0, 5)) out.push({ id: k, pos: k.pos, r: 2.9 }); return out;
	};
	const BOLT = new THREE.Color(.75, .82, 1), lastSun = new THREE.Vector3(), clearC = new THREE.Color(), fireScene = new THREE.Scene();
	const U = {
		uWet: WET_NOW, uRainNow: { value: 0 }, uWTime: { value: 0 }, uRainV: { value: new THREE.Vector3(1.1, -11, .5) }, uRainO: { value: new THREE.Vector3() }, uSnow: { value: SNOW },
		uNodes: { value: one }, uTris: { value: one }, uKeyDir: { value: new THREE.Vector3(0, 1, 0) }, uKeyCol: { value: new THREE.Color() }, uAmbUp: { value: new THREE.Color() }, uAmbLow: { value: new THREE.Color() }, uRtNight: { value: 0 },
		uRT: { value: 0 }, uCamW: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uView: { value: new THREE.Matrix4() }, uCamP: { value: new THREE.Vector3() }, uTan: { value: new THREE.Vector2() }, uRes: { value: new THREE.Vector2(1, 1) },
		tColor: { value: null }, tGrab: { value: null }, tTrace: { value: null }, tShaft: { value: null }, tDepth: { value: null }, tFire: { value: null }, uFire: { value: 0 },
		uShadowMap: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uFog: { value: .0007 }, uShaft: { value: 0 }, uOut: { value: 1 }, uFrame: { value: 0 }, uFar: { value: camera.far }, uNear: { value: camera.near },
		uLampP: { value: Array.from({ length: NLAMP }, () => new THREE.Vector4(0, -999, 0, 0)) }, uLampC: { value: Array.from({ length: NLAMP }, () => new THREE.Color(0)) },
		uLampL: { value: Array.from({ length: NLAMP }, () => new THREE.Color(0)) }, tGI: { value: null }, tGeo: { value: null }, uGI: { value: 0 }, uMov: { value: one }, uMovN: { value: 0 }, uShapes: { value: one },
		uHeadP: { value: new THREE.Vector4() }, uHeadD: { value: new THREE.Vector3(0, 0, 1) },
	};
	const pick = s => Object.fromEntries(s.split(' ').map(k => [k, U[k] || S3.U[k]]));
	const COMMON = SOUND + /* glsl */`
		#ifdef MOBILE
			#define RSTEPS 26
			#define RGROW 1.235
			#define SHAFT_N 16
			#define SMEAR 7
		#else
			#define RSTEPS 40
			#define RGROW 1.13
			#define SHAFT_N 28
			#define SMEAR 12
		#endif
		uniform sampler2D tColor, tGrab; uniform mat4 uCamW, uProj, uView; uniform vec3 uCamP; uniform vec2 uTan, uRes; uniform float uFar, uOut; varying vec2 vUv;
		vec3 ray(vec2 uv) { return vec3((uv * 2. - 1.) * uTan, -1.); }
		float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
	`;
	const POST = 'tColor tGrab uCamW uProj uView uCamP uTan uRes uFar uOut ';
	const mk = (uniforms, fragmentShader, defines) => new THREE.ShaderMaterial({ uniforms: pick(uniforms), vertexShader: VS, fragmentShader, defines: defines || {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
	let mats = null, rt = null; const quad = new FullScreenQuad();
	const target = (type, format = THREE.RGBAFormat, filter = THREE.LinearFilter) => new THREE.WebGLRenderTarget(1, 1, { type, format, minFilter: filter, magFilter: filter, depthBuffer: false });

	function makeMats() {
		// linear distance and mirror strength, so later steps never read the depth buffer they are drawing into
		const grab = mk('tDepth tColor uNear uFar', /* glsl */`
			uniform highp sampler2D tDepth; uniform sampler2D tColor; uniform float uNear, uFar; varying vec2 vUv;
			void main() { float d = texture2D(tDepth, vUv).r; float z = d >= 1. ? uFar : uNear * uFar / (uFar - d * (uFar - uNear)); gl_FragColor = vec4(z, 1. - clamp(texture2D(tColor, vUv).a, 0., 1.), 0., 1.); }`);
		// reflections: first through the picture itself (cars, people, lamps), then real rays through the city, then the sky.
		// alpha: sunlight that reaches a pixel outside the shadow map, traced as well
		const trace = mk(POST + 'tFire uFire uWet uRainNow uWTime uNodes uTris uKeyDir uKeyCol uAmbUp uAmbLow uRtNight uRT uShadowMap uShadowM uShadowOn uLampP uLampL uMov uMovN uShapes uFrame uSkyLut uCloudA uCloudB uCloudMix', '#include <packing>\n' + COMMON + WET + SKY_LOOKUP + TRACE_GLSL + MOVERS_GLSL + /* glsl */`
			uniform float uRT, uFrame, uFire; uniform sampler2D tFire;
			float zAt(vec2 uv) { return texture2D(tGrab, uv).r; }
			void main() {
				vec2 g = texture2D(tGrab, vUv).rg; float z = g.x, s = g.y; vec4 res = vec4(0., 0., 0., 1.);
				if (z > uFar * .98 || uOut < .5) { gl_FragColor = res; return; }
				vec2 px = 1. / uRes; vec3 P = ray(vUv) * z;
				bool far = false; vec3 Wp = (uCamW * vec4(P, 1.)).xyz;
				if (uRT > .5 && uShadowOn > .5) { vec3 c = (uShadowM * vec4(Wp, 1.)).xyz; vec2 e = abs(c.xy - .5); far = max(e.x, e.y) > .485 && z < 900.; }
				if (s < .012 && !far) { gl_FragColor = res; return; }
				// surface direction from the nearer neighbours
				float zl = zAt(vUv - vec2(px.x, 0.)), zr = zAt(vUv + vec2(px.x, 0.)), zd = zAt(vUv - vec2(0., px.y)), zu = zAt(vUv + vec2(0., px.y));
				vec3 dx = abs(zl - z) < abs(zr - z) ? P - ray(vUv - vec2(px.x, 0.)) * zl : ray(vUv + vec2(px.x, 0.)) * zr - P;
				vec3 dy = abs(zd - z) < abs(zu - z) ? P - ray(vUv - vec2(0., px.y)) * zd : ray(vUv + vec2(0., px.y)) * zu - P;
				vec3 N = normalize(mat3(uCamW) * cross(dx, dy)), V = normalize(Wp - uCamP);
				bool ground = N.y > .8; if (ground) N = vec3(0., 1., 0.); else if (abs(N.y) < .12) N = normalize(vec3(N.x, 0., N.z));
				float eps = .02 + z * .0012;
				if (far) {
					float nl = dot(N, uKeyDir);
					if (nl > .02) { // the sun is a disc: rays spread over it, which softens far shadows
						float a = ign(gl_FragCoord.xy) * 6.283, r = .0045 * sqrt(ign(gl_FragCoord.yx + 17.)); vec3 t = normalize(cross(uKeyDir, vec3(.3, 1., .1))), b = cross(uKeyDir, t);
						float th; if (traceCity(Wp + N * eps * 2., normalize(uKeyDir + (t * cos(a) + b * sin(a)) * r), 260., true, th) >= 0) res.a = 0.;
					}
				}
				if (s >= .012) {
					if (ground) {
						float pd = puddleAt(Wp.xz), k = 1. / (1. + z * .06);
						vec2 sl = (vec2(wn(Wp.xz * 9. + uWTime * .6), wn(Wp.xz * 9. + 31. - uWTime * .5)) - .5) * .012 * pd; // a breath of wind
						sl += (vec2(wn(Wp.xz * 38.), wn(Wp.xz * 38. + 57.)) - .5) * .10 * (1. - pd); // stones under a thin film
						if (uRainNow > .01) sl += ripples(Wp.xz) * .16 * uRainNow * mix(.35, 1., pd);
						N = normalize(vec3(sl.x * k, 1., sl.y * k));
					}
					vec3 R = reflect(V, N); if (ground) R.y = abs(R.y);
					vec3 vr = mat3(uView) * R; vec3 col = vec3(0.); float got = 0.;
					// through the picture
					float jit = ign(gl_FragCoord.xy), st = .12 + z * .012, t = st * jit + .03; vec3 vp = P + mat3(uView) * N * eps; float pt = 0.;
					if (vr.z < .35) for (int i = 0; i < RSTEPS; i++) { // rays that come back towards the camera find nothing in the picture
						vec3 q = vp + vr * t; if (q.z > -.1) break;
						vec4 c = uProj * vec4(q, 1.); vec2 uv = c.xy / c.w * .5 + .5; if (any(lessThan(uv, vec2(0.))) || any(greaterThan(uv, vec2(1.)))) break;
						float sz = zAt(uv), df = -q.z - sz;
						if (df > 0. && df < max(st * 2.2, .25 + t * .05)) {
							float a = pt, b = t; for (int k = 0; k < 6; k++) { float m = (a + b) * .5; vec3 qm = vp + vr * m; vec4 cm = uProj * vec4(qm, 1.); vec2 um = cm.xy / cm.w * .5 + .5; if (-qm.z > zAt(um)) { b = m; uv = um; } else a = m; }
							vec2 e = smoothstep(vec2(0.), vec2(.08), uv) * smoothstep(vec2(0.), vec2(.08), 1. - uv);
							if (sz < uFar * .9) { got = e.x * e.y * smoothstep(.0, .12, -vr.z + .35); col = min(soundPx(texture2D(tColor, uv)).rgb, vec3(5.)); if (uFire > .5) { vec4 f = texture2D(tFire, uv); col = col * (1. - f.a) + min(f.rgb, vec3(5.)); } }
							break;
						}
						pt = t; t += st; st *= RGROW;
					}
					if (got < .99) {
						vec3 far3 = skyLut(vec3(R.x, max(R.y, .004), R.z)); vec4 k = cloudAt(R); far3 = far3 * k.a + k.rgb;
						if (uRT > .5) {
							float th; int tri = traceCity(Wp + N * eps, R, 420., false, th);
							if (tri >= 0) { vec3 h = shadeCity(tri, Wp, R, th); far3 = mix(skyLut(normalize(vec3(R.x, .03, R.z))), h, exp(-th * .0012)); }
							else if (R.y < -.01) far3 = shadeGround(Wp);
							Mover m; if (traceMovers(Wp + N * eps, R, min(tri >= 0 ? th : 90., 90.), false, false, m)) far3 = m.alb * lightAt(Wp + R * m.t, m.n) + m.em; // people and cars the picture does not show
						}
						col = mix(far3, col, got);
					}
					res.rgb = col;
				}
				gl_FragColor = res;
			}`, SHADED);
		// light in the air: sunbeams cut by the shadow map, cones under street lamps, headlight beams
		const shaft = mk(POST + 'uShadowMap uShadowM uShadowOn uKeyDir uKeyCol uShaft uLampP uLampC uHeadP uHeadD uFrame uFog uRainNow', COMMON + '#include <packing>\n' + /* glsl */`
			uniform highp sampler2D uShadowMap; uniform mat4 uShadowM; uniform float uShadowOn, uShaft, uFrame, uFog, uRainNow; uniform vec3 uKeyDir, uKeyCol, uHeadD; uniform vec4 uLampP[${NLAMP}], uHeadP; uniform vec3 uLampC[${NLAMP}];
			void main() {
				float z = texture2D(tGrab, vUv).r; vec3 r = ray(vUv); float rl = length(r); vec3 d = mat3(uCamW) * r / rl; float L = z * rl; vec3 sum = vec3(0.);
				if (uOut > .5) {
					float j = ign(gl_FragCoord.xy);
					if (uShadowOn > .5 && uShaft > 0.) {
						float M = min(L, 95.), mu = dot(d, uKeyDir), g = .62, ph = .0795775 * (1. - g * g) / pow(1. + g * g - 2. * g * mu, 1.5) + .02, a = 0.;
						const int N = SHAFT_N;
						vec3 c0 = (uShadowM * vec4(uCamP, 1.)).xyz, c1 = mat3(uShadowM) * d;
						for (int i = 0; i < N; i++) {
							float t = M * (float(i) + j) / float(N); vec3 c = c0 + c1 * t; float lit = 1.;
							if (all(greaterThan(c.xy, vec2(0.))) && all(lessThan(c.xy, vec2(1.)))) lit = step(c.z - .002, unpackRGBAToDepth(texture2D(uShadowMap, c.xy)));
							a += lit * exp(-max(0., uCamP.y + d.y * t) * .02);
						}
						sum += uKeyCol * ph * a / float(N) * M * uShaft;
					}
					for (int i = 0; i < ${NLAMP}; i++) {
						vec4 lp = uLampP[i]; if (lp.w <= 0.) continue;
						vec3 o = uCamP - lp.xyz; float b = dot(o, d), h2 = max(dot(o, o) - b * b, .02), h = sqrt(h2);
						if (h > 60.) continue; // below one ten-thousandth
						float a = atan((min(L, 200.) + b) / h) - atan(b / h);
						vec3 q = o + d * clamp(-b, 0., L); // nearest point of the view ray: street lamps shine downwards
						float cone = lp.w > 1.5 ? 1. : mix(.12, 1., smoothstep(.15, .8, -q.y / (length(q) + .01)));
						sum += uLampC[i] * max(a, 0.) / h * cone * exp(-h * .16);
						// a soft halo round the lamp itself, wider and brighter the more rain hangs in the air (only when the lamp is not hidden)
						float ld = length(o), ang = acos(clamp(dot(d, -o / max(ld, .01)), -1., 1.)), hw = .012 + .03 * uRainNow;
						if (ld < L + 2.) sum += uLampC[i] * (.6 + 9. * uRainNow) * exp(-ang * ang / (hw * hw)) / (1. + ld * .02);
					}
					if (uHeadP.w > 0.) {
						float M = min(L, 60.), a = 0.;
						for (int i = 0; i < 20; i++) { float t = M * (float(i) + j) / 20.; vec3 q = uCamP + d * t - uHeadP.xyz; float l = length(q), c = dot(q / max(l, .01), uHeadD); a += smoothstep(.90, .985, c) / (1.5 + l * l * .12) * exp(-l * .03); }
						sum += vec3(1., .93, .8) * a * M / 20. * uHeadP.w;
					}
				}
				gl_FragColor = vec4(sum, min(z, 6e4));
			}`, isMobile ? { MOBILE: 1 } : {});
		const combine = mk(POST + 'tFire uFire uRT uShadowM uShadowOn tTrace tShaft uFog uKeyDir uKeyCol uSkyLut uNight uWet uShadowMap uLampP uLampL uNodes uTris uAmbUp uAmbLow uRtNight tGI tGeo uGI', '#include <packing>\n' + COMMON + LUT_ONLY + LIGHT_GLSL + giApply(rays) + /* glsl */`
			uniform sampler2D tTrace, tShaft, tFire; uniform float uFire, uFog, uNight, uWet, uRT;
			void main() {
				vec4 c = soundPx(texture2D(tColor, vUv)); vec2 g = texture2D(tGrab, vUv).rg; float z = g.x, s = g.y;
				if (uOut > .5) {
					vec4 t = texture2D(tTrace, vUv);
					if (z < uFar * .98) {
						// most pixels neither mirror anything nor lie beyond the shadow map: nothing was traced there
						bool traced = s > .0119;
						if (!traced && uRT > .5 && uShadowOn > .5) { vec2 e = abs((uShadowM * (uCamW * vec4(ray(vUv) * z, 1.))).xy - .5); traced = max(e.x, e.y) > .47; }
						float sunlit = 1.; vec3 rf = vec3(0.);
						if (traced) {
							vec2 px = 1. / uRes; float w = 1.; float lit = t.a; rf = t.rgb;
							// a thin film on rough ground smears what it mirrors, mostly up and down; standing water does not
							float blur = s > .012 ? mix(5., .6, smoothstep(.05, .30, s)) / (1. + z * .04) : 1.;
							for (int i = 0; i < SMEAR; i++) {
								float a = float(i) * 2.39996 + ign(gl_FragCoord.xy) * 6.283, r = sqrt((float(i) + .5) / float(SMEAR)); vec2 o = vec2(cos(a), sin(a) * 2.) * r * blur * px * uRes.y / 700.;
								vec2 gg = texture2D(tGrab, vUv + o).rg; float k = step(abs(gg.x - z), .04 * z + .05) * (s > .012 ? step(.012, gg.y) : 1.);
								vec4 q = texture2D(tTrace, vUv + o); rf += q.rgb * k; lit += q.a * k; w += k;
							}
							rf /= w; lit /= w;
							c.rgb *= mix(vec3(.34, .38, .46), vec3(1.), lit); sunlit = lit;
						}
						if (uGI > 0.) c.rgb = bounced(c.rgb, z, (uCamW * vec4(ray(vUv) * z, 1.)).xyz, sunlit);
						if (traced) c.rgb = mix(c.rgb, rf, s);
						// air: distant things take the colour of the sky behind them
						vec3 r = ray(vUv); float rl = length(r); vec3 d = mat3(uCamW) * r / rl; float L = z * rl, k = d.y * L / 180.;
						float od = L * uFog * exp(-max(uCamP.y, 0.) / 180.) * (abs(k) < 1e-3 ? 1. : (1. - exp(-clamp(k, -20., 20.))) / k);
						vec3 fc = min(vec3(1.1), .85 * skyLut(normalize(vec3(d.x, max(abs(d.y) * .4, .025), d.z))));
						c.rgb = mix(c.rgb, fc, 1. - exp(-od));
					}
					else if (uFog > .0008) { // thick weather hides the sky too, most of all low down
						vec3 d = mat3(uCamW) * normalize(ray(vUv)); c.rgb = mix(c.rgb, min(vec3(1.1), .85 * skyLut(normalize(vec3(d.x, max(abs(d.y) * .4, .025), d.z)))), 1. - exp(-(uFog - .0008) * 300. / (abs(d.y) + .1)));
					}
					vec2 hp = 2. / uRes; vec3 sh = vec3(0.); float w = 0.;
					for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 uv = vUv + vec2(x, y) * hp; vec4 q = texture2D(tShaft, uv); float k = 1. / (.02 + abs(q.a - z) / z); sh += q.rgb * k; w += k; }
					c.rgb += sh / w;
				}
				if (uFire > .5) { vec4 f = texture2D(tFire, vUv); c.rgb = c.rgb * (1. - f.a) + f.rgb; }
				gl_FragColor = vec4(min(max(soundPx(c).rgb, 0.), vec3(80.)), 1.);
			}`, SHADED);
		mats = { grab, trace, shaft, combine };
		rt = { grab: target(THREE.FloatType, THREE.RGFormat, THREE.NearestFilter), trace: target(THREE.HalfFloatType, THREE.RGBAFormat, THREE.LinearFilter), shaft: target(THREE.HalfFloatType), fire: target(THREE.HalfFloatType), sharp: target(THREE.HalfFloatType) };
		U.tGrab.value = rt.grab.texture; U.tTrace.value = rt.trace.texture; U.tShaft.value = rt.shaft.texture; U.tFire.value = rt.fire.texture;
	}
	const LUT_ONLY = 'uniform sampler2D uSkyLut; vec3 skyLut(vec3 d) { float el = asin(clamp(d.y, -1., 1.)) / 1.5707963; return texture2D(uSkyLut, vec2(atan(d.z, d.x) / 6.2831853 + .5, .5 + .5 * sign(el) * sqrt(abs(el)))).rgb; }\n';
	function run(mat, to) { quad.material = mat; renderer.setRenderTarget(to); quad.render(renderer); }

	class GrabPass extends Pass {
		constructor() { super(); this.needsSwap = false; }
		setSize(w, h) { if (sized[0] === w && sized[1] === h) return; sized = [w, h]; rt.grab.setSize(w, h); rt.trace.setSize(isMobile ? Math.ceil(w / 2) : w, isMobile ? Math.ceil(h / 2) : h); /* phones: reflections at half size, smoothed back up in combine */ rt.fire.setSize(w, h); rt.sharp.setSize(w, h); gi?.setSize(w, h); rt.shaft.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); U.uRes.value.set(w, h); }
		render(r, write, read) { const ac = r.autoClear; r.autoClear = false; U.tDepth.value = read.depthTexture; U.tColor.value = read.texture; run(mats.grab, rt.grab); r.autoClear = ac; }
	}
	class LightPass extends Pass {
		render(r, write, read) {
			const ac = r.autoClear; r.autoClear = false;
			U.uCamW.value.copy(camera.matrixWorld); U.uView.value.copy(camera.matrixWorldInverse); U.uProj.value.copy(camera.projectionMatrix); U.uCamP.value.setFromMatrixPosition(camera.matrixWorld);
			const ty = Math.tan(camera.fov * Math.PI / 360) / camera.zoom; U.uTan.value.set(ty * camera.aspect, ty);
			U.uShadowM.value.copy(sun.shadow.matrix); U.uShadowMap.value = sun.shadow.map?.texture || null; U.uShadowOn.value = sun.castShadow && sun.shadow.map ? 1 : 0;
			U.tColor.value = read.texture; U.uFrame.value++; U.uFire.value = fire.mesh.visible ? 1 : 0;
			if (fire.mesh.visible) { r.getClearColor(clearC); const a = r.getClearAlpha(); r.setClearColor(0, 0); r.setRenderTarget(rt.fire); r.clear(true, false, false); r.setClearColor(clearC, a); r.render(fireScene, camera); }
			if (giOn) { gi.draw(run, camera); U.tGI.value = gi.out; U.tGeo.value = gi.geo; }
			run(mats.trace, rt.trace); run(mats.shaft, rt.shaft); if (lensOn) { run(mats.combine, rt.sharp); lens.draw(run, camera, rt.sharp.texture, write); } else run(mats.combine, write);
			r.autoClear = ac;
		}
	}

	// ---- materials: each patch is removed again when ultra is switched off
	scene.onBeforeRender = (r, s, cam) => nature?.cull(cam); // with the camera this very picture is taken with
	const patched = new Map();
	function patch(m, key, fn) {
		if (patched.has(m)) return;
		const old = { obc: m.onBeforeCompile, key: m.customProgramCacheKey };
		patched.set(m, old); if (!m.userData.ultraBye) { m.userData.ultraBye = true; m.addEventListener('dispose', () => patched.delete(m)); } // rooms come and go
		m.onBeforeCompile = (s, r) => { old.obc.call(m, s, r); fn(s); };
		m.customProgramCacheKey = () => 'ultra-' + key + old.obc.toString().length;
		m.needsUpdate = true;
	}
	function unpatch() { matSeen = new WeakSet(); for (const [m, o] of patched) { m.onBeforeCompile = o.obc; m.customProgramCacheKey = o.key; m.needsUpdate = true; } patched.clear(); }
	const uni = (s, k) => { for (const n of k.split(' ')) s.uniforms[n] = U[n]; };
	const street = amount => s => {
		uni(s, 'uWet uRainNow uWTime');
		s.vertexShader = 'varying vec3 vUW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vUW = (modelMatrix * vec4(transformed, 1.)).xyz;');
		s.fragmentShader = 'varying vec3 vUW;\n' + WET + s.fragmentShader
			.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
				float uUp = smoothstep(.8, .95, normalize(cross(dFdx(vUW), dFdy(vUW))).y * sign(cameraPosition.y - vUW.y));
				float uPd = puddleAt(vUW.xz) * uUp * ${amount.toFixed(2)}, uW = max(uWet * .85 * uUp, uPd);
				diffuseColor.rgb *= mix(1., .5, uW); roughnessFactor = mix(roughnessFactor, mix(.38, .05, uPd), uW);`)
			.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, uPd * .96));\n if (uRainNow > .01 && uPd > .01) { vec2 rp = ripples(vUW.xz) * uRainNow * uPd * (1. - smoothstep(14., 38., length(vViewPosition))); normal = normalize(normal + mat3(viewMatrix) * vec3(rp.x, 0., rp.y) * 1.3); } // rings where drops land in standing water')
			.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n uPd *= 1. - snowK; uW *= 1. - snowK; radiance *= 1. - .9 * uW; // the traced mirror image takes its place')
			.replace('#include <opaque_fragment>', `#include <opaque_fragment>
				float uF = pow(1. - clamp(dot(normalize(vViewPosition), nonPerturbedNormal), 0., 1.), 4.);
				gl_FragColor.a = 1. - clamp(mix(uW * (.035 + .60 * uF), .05 + .95 * uF, uPd) * step(.02, uW), 0., .96);`);
	};
	const pane = s => {
		rooms(s, U);
		s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>
			float uF = pow(1. - clamp(abs(dot(normalize(vViewPosition), nonPerturbedNormal)), 0., 1.), 5.); gl_FragColor.a = 1. - (.34 + .6 * uF) * (1. - .55 * clamp(dot(totalEmissiveRadiance, vec3(.33)), 0., 1.));`);
	};
	// car paint: rays start on the car itself, so curved panels mirror the street correctly
	const paint = s => {
		uni(s, 'uCamW'); dirt(s);
		if (!rays) { s.fragmentShader = 'uniform mat4 uCamW;\n' + s.fragmentShader; return; }
		uni(s, 'uNodes uTris uKeyDir uKeyCol uAmbUp uAmbLow uRtNight uRT uMov uMovN uShapes');
		s.fragmentShader = 'uniform float uRT; uniform mat4 uCamW;\n' + s.fragmentShader.replace('void main() {', TRACE_GLSL + MOVERS_GLSL + '\nvoid main() {')
			.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
			#if defined( USE_CLEARCOAT ) && defined( RE_IndirectSpecular )
			if (uRT > .5 && vViewPosition.z < 70.) {
				vec3 rN = mat3(uCamW) * geometryClearcoatNormal, rO = (uCamW * vec4(-vViewPosition, 1.)).xyz + rN * .03, rD = mat3(uCamW) * reflect(-geometryViewDir, geometryClearcoatNormal); float rT;
				int rI = traceCity(rO, rD, 260., false, rT); vec3 rC = vec3(0.); float rH = 0.;
				if (rD.y < -.01) { float gt = rO.y / -rD.y; if (rI < 0 || gt < rT) { rI = -1; rC = shadeGround(rO); rH = smoothstep(-.01, -.06, rD.y); } }
				if (rI >= 0) { rC = shadeCity(rI, rO, rD, rT); rH = 1.; }
				Mover rM; if (traceMovers(rO, rD, min(rI >= 0 ? rT : 60., rD.y < -.01 ? rO.y / -rD.y : 60.), false, true, rM)) { rC = rM.alb * lightAt(rO + rD * rM.t, rM.n) + rM.em; rH = 1.; }
				clearcoatRadiance = mix(clearcoatRadiance, rC, rH); radiance = mix(radiance, rC, rH * .6);
			}
			#endif`);
	};
	const skin = person(U); let sweepT = 0, matT = 30, matSeen = new WeakSet();
	function sweep() { // cars arrive while playing
		for (const c of ctx.cars) if (c.obj && !c.ultraSeen && c.obj.visible) {
			c.ultraSeen = true;
			c.obj.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) if (m?.isMeshPhysicalMaterial && m.clearcoat >= .9 && !m.transparent && !m.emissiveIntensityLock) patch(m, 'paint', paint); });
		}
		for (const n of [ctx.player(), ...ctx.npcs]) if (n?.model && n.model.visible && n.ultraBody !== n.model.userData.rig) {
			n.ultraBody = n.model.userData.rig; n.model.traverse(o => { if (o.isSkinnedMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !m.transparent) patch(m, 'skin', skin); });
		}
	}

	// tone mapping, sharpening and colour in one step, like finalGrade() in post.js
	const grade = () => new THREE.RawShaderMaterial({
		name: 'UltraGrade', depthTest: false, depthWrite: false, defines: isMobile ? { AA: 1 } : {}, // phones get no SMAA: edges are smoothed here
		uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, time: { value: 0 }, vig: { value: .28 }, hurt: { value: 0 }, px: { value: new THREE.Vector2() } },
		vertexShader: 'precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
		fragmentShader: /* glsl */`precision highp float; uniform sampler2D tDiffuse; uniform float time, vig, hurt; uniform vec2 px; varying vec2 vUv;
		#include <tonemapping_pars_fragment>
		#include <colorspace_pars_fragment>
		vec3 tone(vec2 uv) { return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse, uv).rgb), 1.)).rgb; }
		float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
		#ifdef AA
		${FXAA}
		#endif
		void main(){
			vec2 d = vUv-.5;
			#ifdef AA
			vec3 c = fxaa(vUv, tone(vUv)); // smooth edges first; sharpening would bring the steps back
			#else
			float ca = .0009*dot(d,d)*4.;
			vec3 c = vec3(tone(vUv - d*ca).r, tone(vUv).g, tone(vUv + d*ca).b);
			// sharpen where the neighbours agree (no halos on hard edges)
			vec3 a = tone(vUv+vec2(px.x,0.)), b = tone(vUv-vec2(px.x,0.)), e = tone(vUv+vec2(0.,px.y)), f = tone(vUv-vec2(0.,px.y));
			vec3 mn = min(c,min(min(a,b),min(e,f))), mx = max(c,max(max(a,b),max(e,f)));
			vec3 w = sqrt(clamp(min(mn, 1.-mx)/max(mx,1e-3), 0., 1.)) * -.14; c = clamp((c + (a+b+e+f)*w)/(1.+4.*w), 0., 1.);
			#endif
			// film curve, cool shadows and warm highlights, a little more colour
			float l = dot(c, vec3(.2126,.7152,.0722));
			c = mix(c, c*c*(3.-2.*c), .22);
			c += mix(vec3(-.006,.001,.012), vec3(.012,.004,-.012), smoothstep(.1,.8,l)) * (1.-abs(2.*l-1.)*.5);
			l = dot(c, vec3(.2126,.7152,.0722)); c = mix(vec3(l), c, 1.10);
			c *= 1. - vig*dot(d,d)*2.;
			c += (h(vUv*1000.+time)-.5)*.012;
			float g = dot(c, vec3(.299,.587,.114));
			c = mix(c, vec3(g,g*.3,g*.25)+vec3(.15,0.,0.), hurt*.55);
			gl_FragColor = vec4(c,1.);
		}`,
	});

	const api = {
		// called each frame when everybody has a new place and nobody has been left out of the picture yet
		track() {
			if (!moving || !movs) { U.uMovN.value = 0; return; }
			movs.update(camera, ctx.cars, [ctx.player(), ...ctx.npcs]); U.uMov.value = movs.U.uMov.value; U.uShapes.value = movs.U.uShapes.value; U.uMovN.value = movs.U.uMovN.value;
		},
		get bounce() { return giOn; }, // bounced light is on: it already darkens corners
		get on() { return on; }, rays, get sky() { return S3; }, get sea() { return sea; }, get fire() { return fire; }, supported, grade, U,
		// called by setupPost(); turns everything on or off to match the quality setting
		setMode(want) {
			want = want && supported;
			if (want === on) return; on = want;
			if (!on) {
				scene.userData.viewFog = 0; WET_NOW.value = 0; unpatch(); sky.visible = true; stars.visible = true; sky2.visible = true; S3.envMesh.removeFromParent(); S3.mesh.removeFromParent();
				rain3.mesh.removeFromParent(); rain3.dispose(); rain3 = null; storm.mesh.removeFromParent(); storm.dispose(); storm = null; for (const o of [sea, fire]) { o.mesh.removeFromParent(); o.dispose(); } lens.dispose(); nature.dispose(); movs?.dispose(); gi?.dispose(); sea = fire = lens = nature = movs = gi = null; giOn = moving = false; U.uGI.value = U.uMovN.value = 0; U.uMov.value = U.uShapes.value = one; for (const n of [ctx.player(), ...ctx.npcs]) if (n) n.ultraBody = null; S3.dispose(); S3 = null; for (const k in rt) rt[k].dispose(); for (const k in mats) mats[k].dispose(); rt = mats = null; sized = [0, 0]; bvh?.dispose(); bvh = null; built = false; U.uNodes.value = U.uTris.value = one; for (const c of ctx.cars) c.ultraSeen = false;
				ctx.renewEnv(); return;
			}
			S3 = createUltraSky(renderer, { cloudSize: isMobile ? 1024 : 1536 }); if (rays) { movs = createMovers(); gi = createGI(U, S3.U, NLAMP); }
			makeMats(); rain3 = createRain(U, isMobile ? 5000 : 16000); scene.add(rain3.mesh); storm = createStorm(); scene.add(storm.mesh); sea = createSea(U, S3.U, ctx.waterNormals, isMobile); fire = createBoom({ ...ctx.boom, light: isMobile, fxLight: ctx.fxLight, ultra: { U, SU: S3.U } }); scene.add(sea.mesh); fireScene.add(fire.mesh); lens = createLens(U, S3.U, isMobile); nature = createNature(U, isMobile); scene.add(...nature.meshes);
			sky.visible = false; stars.visible = false; sky2.visible = false; S3.mesh.userData.ultraSky = true; scene.add(S3.mesh); S3.envMesh.scale.setScalar(500); ctx.skyScene.add(S3.envMesh);
			const M = world().materials;
			if (M) { patch(M.road, 'road', street(1)); patch(M.mark, 'mark', street(1)); patch(M.walk, 'walk', street(.8)); patch(M.lot, 'lot', street(.9)); patch(world().glassMat, 'pane', pane);
				for (const k in WALL_LOOK) if (M[k]) patch(M[k], 'facade-' + k, wallFx(U, WALL_LOOK[k])); // building fronts (facades.js)
				for (const k of ['glassBlue', 'glassDark', 'glassGold', 'office', 'apt']) if (M[k]) patch(M[k], 'tower-' + k, towerFx(U));
				if (M.grass) patch(M.grass, 'lawn', lawn(U, nature.uWind)); }
		},
		passes() { return [new GrabPass(), new LightPass()]; },
		warm() { if (!on) return; const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt.fire); renderer.compile(fireScene, camera); renderer.setRenderTarget(old); }, // explosions: their fire shader is otherwise built at the first blast, which stalls the picture
		buildCity() { // once the city stands (and again if it changes)
			if (!on || !world().materials) return; bvh?.dispose(); const t = performance.now(); bvh = rays ? buildCityBVH(scene, world()) : null; built = true;
			if (bvh) { U.uNodes.value = bvh.nodes; U.uTris.value = bvh.tris; } nature.survey(scene, world()); nature.trees(world(), patch); api.cityMs = performance.now() - t; api.cityTris = bvh?.count;
		},
		// after the ordinary sky update: st = { el, sunDir, moonDir, night, wx, flash, inside }
		update(dt, st) {
			if (!on) return;
			if (!built && world().materials) api.buildCity();
			if (--sweepT < 0) { sweepT = 20; sweep(); }
			if (--matT < 0) { matT = 90; sweepMaterials(scene, patch, m => patched.has(m), matSeen); } // what each material does with light (materials.js)
			const { sunDir, night, wx, S } = st, day = 1 - night, el = sunDir.y, haze = 1 + wx.grey * 1.5 + (wx.fog > 5 ? 4 : 0);
			const { cover, dark } = wx;
			if (lastSun.distanceToSquared(sunDir) > .01) S3.jump(); // the clock was moved: new clouds at once
			lastSun.copy(sunDir);
			const all = S3.update(dt, { sun: sunDir, moon: st.moonDir, phase: st.moon, night, grey: wx.grey * .9, haze, cover, dark, flash: st.flash });
			// sunlight as the air lets it through: white at noon, gold, then red
			if (el > -.02) { const T = sunTransmittance(Math.max(el, .004), haze), m = Math.max(...T); sun.color.setRGB(T[0] / m, T[1] / m, T[2] / m); sun.intensity = 4.6 * Math.pow(m, .7) * clamp(el * 14, 0, 1) * wx.sun; }
			else { sun.color.setRGB(.55, .68, 1); sun.intensity = .55 * (.35 + .65 * wx.sun) * (.5 + .5 * (st.moon?.k ?? 1)); } // a new moon gives half the light of a full one
			hemi.intensity = .05 + night * .55 + st.flash * 5; scene.environmentIntensity = lerp(1.15, 1.1, night);
			renderer.toneMappingExposure = lerp(lerp(1.35, 1.05, sstep(el, .02, .35)), 1.55, night) * (1 + wx.grey * .25);
			scene.fog.density = 0; // the haze is added per pixel afterwards, in the colour of the sky behind it
			// streets get wet quickly and dry slowly; a few puddles are always left, more at night
			const rain = Math.min(1.3, wx.rain), base = (lerp(.06, .30, night) + (S.weather === 'fog' ? .2 : 0)) * (1 - st.snow);
			U.uRainV.value.set(1.1 + st.wind.x, -11, .5 + st.wind.z); // gusts drive the rain at a slant U.uRainO.value.addScaledVector(U.uRainV.value, dt);
			if (all) wet = rain ? 1 : base; else wet += rain ? dt / 25 * (wet < 1) : (wet > base ? -dt / 240 : dt / 60);
			U.uWet.value = clamp(wet, 0, 1); U.uRainNow.value += (rain - U.uRainNow.value) * Math.min(1, dt * 2 + (all ? 1 : 0)); U.uWTime.value += dt; sea.update(camera, dt, wx, !st.inside && !st.space); fire.update(dt, camera); rain3.mesh.visible = U.uRainNow.value > .01 && !st.inside; if (st.drops) st.drops.visible = false;
			// light for traced surfaces
			U.uKeyDir.value.copy(st.ld); U.uKeyCol.value.copy(sun.color).multiplyScalar(sun.intensity); U.uRtNight.value = night * (st.power ?? 1);
			// lightning: while a stroke burns it is the key light, from where it stands, so everything throws a hard shadow away from it
			const strike = storm.update(camera.position, st.flash || 0, st.bolt || 0, !st.inside && !st.space);
			if (strike > 0) { sun.color.lerp(BOLT, Math.min(1, strike * 1.5)); sun.intensity = sun.intensity * (1 - strike) + 9 * strike; sun.position.copy(sun.target.position).addScaledVector(storm.dir, 200); U.uKeyDir.value.copy(storm.dir); U.uKeyCol.value.copy(sun.color).multiplyScalar(sun.intensity); }
			const up = api.skyColor(day, el, wx); U.uAmbUp.value.setRGB(...up); U.uAmbLow.value.setRGB(up[0] * .45 + .01, up[1] * .43 + .008, up[2] * .40 + .006);
			U.uRT.value = bvh && S.uRT !== false ? 1 : 0; U.uFog.value = .00055 * Math.pow(wx.fog, 1.12) * (wx.thin ?? 1); scene.userData.viewFog = U.uFog.value * 1.6; U.uShaft.value = S.uShaft === false ? 0 : (wx.fog < 5 ? .0011 + .0004 * wx.fog : .0045) * (el > -.02 ? lerp(1.5, 1, sstep(el, .05, .5)) : 1.5);
			U.uOut.value = st.inside ? 0 : 1;
			U.uFar.value = camera.far; U.uNear.value = camera.near;
			const air = S.uShaft === false ? 0 : (.0055 + .003 * Math.min(4, wx.fog - 1) + .002 * wx.rain);
			for (let i = 0; i < NLAMP; i++) {
				const L = i < lampLights.length ? lampLights[i] : i === NLAMP - 1 ? fxLight : null, p = U.uLampP.value[i];
				if (!L || !L.visible || !(L.intensity > 0)) { p.w = 0; continue; }
				const d = L.position.distanceTo(camera.position), k = L === fxLight ? 1 : 1 - sstep(d, 60, 120);
				p.set(L.position.x, L.position.y, L.position.z, L === fxLight ? 2 : 1); U.uLampL.value[i].copy(L.color).multiplyScalar(L.intensity * k); U.uLampC.value[i].copy(L.color).multiplyScalar(L.intensity * air * k * (L === fxLight ? .08 : .22));
			}
			moving = !!U.uRT.value && !st.inside;
			const gw = U.uRT.value && S.uGI !== false && !st.inside && !st.space; if (gw && !giOn) gi.forget(); giOn = !!gw; U.uGI.value = giOn ? 1 : 0;
			nature.update(renderer, camera, wx, air, !st.inside, st.wind);
			lensOn = S.uLens !== false; if (lensOn) lens.update(dt, { on: true, aim: st.aim, sunCol: U.uKeyCol.value, day: st.inside ? 0 : clamp(el * 20, 0, 1) * (1 - wx.grey) * .5, movers: movers(), camera }); else lens.still();
			U.uHeadP.value.set(headL.position.x, headL.position.y, headL.position.z, headL.visible && headL.intensity > 0 ? air * 34 * (headL.userData.air ?? 1) : 0); U.uHeadD.value.copy(headT.position).sub(headL.position).normalize();
			// the sky that lights the city follows the weather, not only the sun
			const key = S.weather + '|' + Math.round(S3.U.uCover.value * 8) + '|' + S.quality; envWait -= dt;
			if (all || (key !== lastEnv && envWait < 0)) { lastEnv = key; envWait = 6; ctx.renewEnv(); }
		},
		skyColor(day, el, wx) { const d = sstep(el, -.12, .35), g = 1 - wx.grey * .35; return [(.30 * d + .010) * g + .012 * (1 - day), (.38 * d + .012) * g + .013 * (1 - day), (.52 * d + .020) * g + .018 * (1 - day)]; },
	};
	return api;
}
