// What wears the city: shader additions for walls, streets and pavements, all worked out from where a point is in the world, so
// nothing here adds triangles or draws. Walls get soft unevenness, dirt near the ground and rain streaks. Streets get darker
// wheel tracks, old and repaired patches and a concrete gutter with drains; pavements get granite kerbs and the yellow blocks
// with bumps that lead to a crossing. Where the streets run comes from land.js through two small lookup textures.
import * as THREE from 'three';
import { RX0 as RX, RZ0 as RZ, SEGS0 as SEGS, TOWN, ROAD, WALK, CURB, OLD as MAP } from './land.js'; // the old country's streets only; the continent draws its own

const f = v => Number(v).toFixed(3);

// ---------------------------------------------------------------- lookups
// soft noise that tiles: r and g two different cloudy patterns, b finer
let noiseTex = null;
export function noise() {
	if (noiseTex) return noiseTex;
	const S = 256, d = new Uint8Array(S * S * 4); let s = 4217; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
	const layer = n => { const g = Array.from({ length: n * n }, r), e = t => t * t * (3 - 2 * t); return (x, y) => { const u = x / S * n, v = y / S * n, i = u | 0, j = v | 0, a = e(u - i), b = e(v - j), q = (p, o) => g[(o % n) * n + p % n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
	const mix = [[4, 8, 16, 32, 64], [6, 12, 24, 48, 96], [32, 64, 128]].map(l => l.map(layer));
	for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) for (let c = 0; c < 3; c++) { let v = 0, w = 0, a = 1; for (const q of mix[c]) { v += q(x, y) * a; w += a; a *= .55; } d[(y * S + x) * 4 + c] = Math.max(0, Math.min(255, ((v / w - .5) * 1.7 + .5) * 255)); }
	noiseTex = new THREE.DataTexture(d, S, S); noiseTex.wrapS = noiseTex.wrapT = THREE.RepeatWrapping; noiseTex.magFilter = THREE.LinearFilter; noiseTex.minFilter = THREE.LinearMipmapLinearFilter; noiseTex.generateMipmaps = true; noiseTex.needsUpdate = true;
	return noiseTex;
}
// for every metre of x (row 0) and z (row 1): the nearest street line and its number. For every pair of lines: which of the four arms exist (+x, -x, +z, -z)
let plan = null;
function streets() {
	if (plan) return plan;
	const W = Math.max(MAP.x1 - MAP.x0, MAP.z1 - MAP.z0), a = new Float32Array(W * 2 * 4), near = (L, v) => L.reduce((b, q, i) => Math.abs(q - v) < Math.abs(L[b] - v) ? i : b, 0);
	for (let k = 0; k < W; k++) [[RX, MAP.x0], [RZ, MAP.z0]].forEach(([L, o], row) => { const i = near(L, o + k + .5); a.set([L[i], i, 0, 0], (row * W + k) * 4); });
	const arms = new Uint8Array(RX.length * RZ.length * 4), run = (h, line, v) => SEGS.some(s => s.h === h && s.line === line && v > s.a && v < s.b);
	RX.forEach((x, i) => RZ.forEach((z, j) => { const old = i < TOWN.RX.length && j < TOWN.RZ.length; arms.set([run(true, z, x + 2), run(true, z, x - 2), run(false, x, z + 2), run(false, x, z - 2)].map(q => q || old ? 255 : 0), (j * RX.length + i) * 4); }));
	const lines = new THREE.DataTexture(a, W, 2, THREE.RGBAFormat, THREE.FloatType), arm = new THREE.DataTexture(arms, RX.length, RZ.length); lines.needsUpdate = arm.needsUpdate = true;
	return plan = { lines, arm, W };
}

// ---------------------------------------------------------------- shader parts
const STREETS = () => /* glsl */`
uniform highp sampler2D uLines; uniform sampler2D uArms;
vec4 sD; vec4 sArm; // sD: offset from the nearest street line in x and z, and the same without sign
void whereAmI(vec3 p) {
	vec4 a = texelFetch(uLines, ivec2(clamp(int(floor(p.x - ${f(MAP.x0)})), 0, ${streets().W - 1}), 0), 0), b = texelFetch(uLines, ivec2(clamp(int(floor(p.z - ${f(MAP.z0)})), 0, ${streets().W - 1}), 1), 0);
	sD.xy = vec2(p.x - a.x, p.z - b.x); sD.zw = abs(sD.xy); sArm = texelFetch(uArms, ivec2(int(a.y), int(b.y)), 0);
}`;
// wire this material up: head goes before main(), colour right after the vertex colour, rough and bump after their own stages
function patch(m, key, uniforms, { head = '', colour = '', rough = '', bump = '' }) {
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, uniforms);
		s.vertexShader = 'varying vec3 vWP; varying vec3 vWN;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = mat3(modelMatrix) * normal;');
		s.fragmentShader = 'varying vec3 vWP; varying vec3 vWN; uniform sampler2D uNoise;\nfloat gRough = 1.;\n' + head + s.fragmentShader
			.replace('#include <color_fragment>', '#include <color_fragment>\n{' + colour + '}')
			.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n' + rough + ' roughnessFactor = clamp(roughnessFactor * gRough, .04, 1.);')
			.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n{' + bump + '}');
	};
	m.customProgramCacheKey = () => 'surface-' + key;
	return m;
}

// walls. streak: how much rain leaves behind; dirt: how much the foot of the wall collects
let light = false; export const setLight = v => { light = v; }; // phones and the low settings: one read of the noise instead of three
export const wall = (m, streak = .5, dirt = .6) => patch(m, `wall${light ? 'L' : ''}${streak},${dirt}`, { uNoise: { value: noise() } }, {
	colour: light ? /* glsl */`
		vec3 n = abs(vWN); vec2 q = n.y > .6 ? vWP.xz : vec2(n.x > n.z ? vWP.z + 31. : vWP.x, vWP.y); vec4 a = texture2D(uNoise, q / vec2(19., 31.));
		float foot = smoothstep(1.2, 0., vWP.y - .15 + (a.g - .5) * 1.4) * step(n.y, .6) * step(-.3, vWP.y); diffuseColor.rgb *= (.84 + .32 * a.r) * mix(vec3(1.), vec3(.62, .60, .56), foot * ${f(dirt)});` : /* glsl */`
		vec3 n = abs(vWN); vec2 q = n.y > .6 ? vWP.xz : vec2(n.x > n.z ? vWP.z + 31. : vWP.x, vWP.y); float up = step(n.y, .6);
		vec4 a = texture2D(uNoise, q / 27.), b = texture2D(uNoise, q / vec2(3.7, 61.));
		diffuseColor.rgb *= .84 + .32 * a.r;
		diffuseColor.rgb *= mix(vec3(1.03, 1., .96), vec3(.97, 1., 1.03), a.g);
		float run = smoothstep(.52, .82, b.g) * (.45 + .8 * a.g) * ${f(streak)} * up;
		float foot = 0.; if (up > .5 && vWP.y > -.3 && vWP.y < ${f(CURB + 2.5)}) foot = smoothstep(1.5, 0., vWP.y - ${f(CURB)} + (texture2D(uNoise, q / 5.).r - .5) * 1.8) * ${f(dirt)}; // nothing of it reaches higher
		diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.50, .47, .42), clamp(run * .55 + foot * .75, 0., .8));
		gRough = 1. + .25 * (run + foot);`,
});

export function road(m, worn, lite) {
	const P = streets();
	return patch(m, 'road' + !!lite, { uNoise: { value: noise() }, uLines: { value: P.lines }, uArms: { value: P.arm }, uWorn: { value: worn.map }, uWornN: { value: worn.normalMap } }, {
		head: STREETS() + '\nuniform sampler2D uWorn, uWornN; float gWorn = 0., gFlat = 0.;\n',
		colour: /* glsl */`
			whereAmI(vWP); vec4 a = texture2D(uNoise, vWP.xz / 47.), b = texture2D(uNoise, vWP.xz / 7.3);
			bool zR = (sD.y > 0. ? sArm.b : sArm.a) > .5, xR = (sD.x > 0. ? sArm.r : sArm.g) > .5;
			bool onZ = sD.z < ${f(ROAD)} && (zR || sD.w < ${f(ROAD)}) && !(sD.w < ${f(ROAD)} && xR), onX = !onZ && sD.w < ${f(ROAD)} && !(sD.z < ${f(ROAD)} && zR);
			diffuseColor.rgb *= .80 + .40 * a.r;
			${lite ? '' : `gWorn = smoothstep(.56, .64, a.g + (b.r - .5) * .22); // stretches that were laid long ago
			if (gWorn > .004) diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(uWorn, vWP.xz / 6.).rgb * .62, gWorn * .85);`}
			if (onZ || onX) {
				float c = onZ ? sD.z : sD.w, l = onZ ? vWP.z : vWP.x, s = onZ ? sign(sD.x) : sign(sD.y);
				float t = abs(c - 2.45) - .82, tyre = exp(-t * t * 9.) * (.6 + .6 * b.g), oil = exp(-(c - 2.45) * (c - 2.45) * 11.) * smoothstep(.35, .8, b.r);
				diffuseColor.rgb *= 1. - .20 * tyre - .26 * oil; gRough *= 1. - .14 * tyre - .2 * oil;
				diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.155, .14, .12), smoothstep(3.7, 4.7, c + (b.b - .5) * .8) * .35); // dust swept to the side
				// a trench dug up and closed again: newer, darker, with a sealed edge
				float line = onZ ? vWP.x - sD.x : vWP.z - sD.y, cell = floor(l / 17.), h = fract(sin(cell * 12.99 + line * .713 + s * 3.7) * 43758.5);
				if (h < .3) {
					vec2 e = vec2(abs(fract(l / 17.) - .5) * 17. - 1.1 - h * 14., abs(c - 1.6 - h * 4.) - .55); float k = max(e.x, e.y), w = fwidth(k) + .01;
					float in1 = 1. - smoothstep(-w, w, k), rim = 1. - smoothstep(.02, .035 + w, abs(k + .02));
					diffuseColor.rgb = mix(diffuseColor.rgb, diffuse * texture2D(map, vMapUv * 1.31).rgb * .62, in1); gWorn *= 1. - in1;
					diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.02), rim * .8); gRough *= 1. - .12 * rim;
				}
				// tar poured into the seam between the lanes
				float seam = c - .34 - (texture2D(uNoise, vec2(l / 31., .37)).r - .5) * .5, sw = fwidth(seam) + .004; float tar = (1. - smoothstep(.016, .016 + sw, abs(seam))) * smoothstep(.5, .6, a.b + a.r - .5);
				diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.012), tar * .8); gRough *= 1. - .15 * tar;
				// gutter: cast concrete, a joint every metre, a grating now and then
				float g = smoothstep(4.72, 4.72 + fwidth(c) + .005, c);
				if (g > 0.) {
					float j = abs(fract(l) - .5), jw = fwidth(l); vec3 con = vec3(.30, .295, .275) * (.7 + .55 * b.r) * (1. - .55 * smoothstep(.485 - jw, .5, j)) * (1. - .35 * smoothstep(4.9, 5., c));
					float m2 = mod(l + line, 22.), grate = step(m2, .62) * step(4.74, c); if (grate > 0.) { float bar = smoothstep(.28, .36, abs(fract(m2 * 12.9) - .5)); con = mix(vec3(.006), vec3(.13, .125, .12), max(bar, step(4.955, c))); }
					diffuseColor.rgb = mix(diffuseColor.rgb, con, g); gWorn *= 1. - g; gFlat = g; gRough *= mix(1., .95, g);
				}
			}`,
		bump: lite ? 'normal = normalize(mix(normal, nonPerturbedNormal, gFlat * .7));' : 'if (gWorn > .004) normal = normalize(mix(normal, tbn * (texture2D(uWornN, vWP.xz / 6.).xyz * 2. - 1.), gWorn)); normal = normalize(mix(normal, nonPerturbedNormal, gFlat * .7));',
	});
}

// painted lines, rubbed thin where wheels pass
export const paint = (m, asphalt) => patch(m, 'paint', { uNoise: { value: noise() }, uRoad: { value: asphalt } }, {
	head: 'uniform sampler2D uRoad;\n',
	colour: /* glsl */`
		vec3 r = texture2D(uRoad, vWP.xz / 4.).rgb; float a = texture2D(uNoise, vWP.xz / 13.).r, b = texture2D(uNoise, vWP.xz / .9).b, k = dot(r, vec3(.33));
		float gone = smoothstep(.62, .90, b * .62 + a * .5 - (k - .13) * .8); // the high grains of the road come through first
		diffuseColor.rgb = mix(diffuseColor.rgb * (.70 + .22 * a), r * .9, gone * .9); gRough = 1. + .5 * gone;`,
});

export function pavement(m) {
	const P = streets(), A = f(ROAD + .3), B = f(ROAD + .9), C0 = f(WALK + .4), C1 = f(WALK + 2.8);
	return patch(m, 'pavement', { uNoise: { value: noise() }, uLines: { value: P.lines }, uArms: { value: P.arm } }, {
		head: STREETS() + '\nfloat gTac = 0., gKerb = 0.; vec2 gDot = vec2(0.);\n',
		colour: /* glsl */`
			whereAmI(vWP); vec4 a = texture2D(uNoise, vWP.xz / 23.), b = texture2D(uNoise, vWP.xz / 4.1);
			bool zR = (sD.y > 0. ? sArm.b : sArm.a) > .5, xR = (sD.x > 0. ? sArm.r : sArm.g) > .5;
			diffuseColor.rgb *= .80 + .40 * a.r; diffuseColor.rgb *= 1. - .35 * smoothstep(.58, .85, b.g) ; // spills and shade
			float top = step(.6, vWN.y), ew = fwidth(vWP.x) + fwidth(vWP.z);
			bool byZ = zR && sD.w > ${f(ROAD - .01)} , byX = xR && sD.z > ${f(ROAD - .01)};
			float edge = min(byZ ? sD.z : 99., byX ? sD.w : 99.) - ${f(ROAD)};
			gKerb = top > .5 ? 1. - smoothstep(.17, .17 + ew * .5 + .004, edge) : 1.;
			if (gKerb > 0.) { // granite kerbstones, a metre long
				float l = top > .5 ? (sD.z < sD.w && byZ ? vWP.z : vWP.x) : (abs(vWN.x) > .5 ? vWP.z : vWP.x), j = abs(fract(l) - .5), id = fract(sin(floor(l) * 7.13) * 951.3);
				vec3 g = vec3(.44, .43, .41) * (.72 + .22 * id + .35 * (texture2D(uNoise, vec2(l, vWP.y + edge) * 1.7).b - .5)) * (1. - .7 * smoothstep(.494 - fwidth(l), .5, j));
				if (top < .5) g *= .45 + .55 * smoothstep(-.02, .12, vWP.y);
				diffuseColor.rgb = mix(diffuseColor.rgb, g, gKerb); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.05), top * .6 * (1. - smoothstep(.0, .012 + ew, abs(edge - .175)))); gRough = mix(1., .85, gKerb);
			}
			float arms = dot(step(.5, sArm), vec4(1.));
			if (top > .5 && arms > 2.5) {
				bool tz = zR && sD.z > ${A} && sD.z < ${B} && sD.w > ${C0} && sD.w < ${C1}, tx = xR && sD.w > ${A} && sD.w < ${B} && sD.z > ${C0} && sD.z < ${C1};
				if (tz || tx) { // 0.3 m blocks with 6 x 6 bumps
					vec2 q = (tz ? vec2(sD.z - ${A}, sD.w - ${C0}) : vec2(sD.z - ${C0}, sD.w - ${A})) / .3, g = abs(fract(q) - .5), o = fract(q * 5.) - .5; float r = length(o), far = clamp(fwidth(q.x) + fwidth(q.y), 0., 1.) * 5.;
					float id = fract(sin(dot(floor(q), vec2(17.1, 3.7)) + sD.x - fract(sD.x)) * 437.5), bump = (1. - smoothstep(.24, .34, r)) * clamp(1.4 - far, 0., 1.);
					vec3 y = vec3(.72, .43, .035) * (.62 + .22 * id + .35 * a.g) * (1. + .35 * bump) * (1. - .4 * smoothstep(.485, .5, max(g.x, g.y)));
					diffuseColor.rgb = mix(y, diffuseColor.rgb, .25 * smoothstep(.55, .8, b.r)); gTac = 1.; gDot = r > .2 && r < .36 ? o / r * clamp(1.2 - far, 0., 1.) : vec2(0.);
				}
			}`,
		bump: 'normal = normalize(mix(normal, nonPerturbedNormal, max(gTac, gKerb * .8))); if (gTac > 0.) normal = normalize(normal + mat3(viewMatrix) * vec3(gDot.x * sign(sD.x), 0., gDot.y * sign(sD.y)) * .8);',
	});
}
