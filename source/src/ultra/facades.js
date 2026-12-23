// Ultra: what makes the outside of buildings look built rather than drawn. Everything here is worked out per pixel from where
// the point is in the world, so no triangles are added; what only shows up close is skipped further away (distance detail),
// which keeps phones fast.
//  walls   fine grit and relief close up, a plinth of darker stone at the foot, and in rain a soaked, glossy face with water running down
//  towers  a real office behind every pane of the glass and office towers: floor, ceiling lights, desks, walls, seen in depth
import { WET } from './wet.js';
import { CURB } from '../land.js';

const f = v => Number(v).toFixed(3);
// how much each wall drinks in rain (darker when wet), how rough its face is close up, and whether it gets a plinth
// gloss: roughness of the face itself; metal: how metallic; mirror: how much it mirrors the street and sky at a slant (traced on ultra)
export const WALL_LOOK = {
	plaster: { soak: .36, grit: 1, plinth: 1, gloss: .7, metal: 0, mirror: .05 }, concrete: { soak: .38, grit: 1.1, plinth: 1, gloss: .72, metal: 0, mirror: .05 }, brick: { soak: .34, grit: .8, plinth: 1, gloss: .78, metal: 0, mirror: .04 },
	cladding: { soak: .3, grit: .7, plinth: 0, gloss: .5, metal: 0, mirror: .12 }, stone: { soak: .28, grit: .9, plinth: 0, gloss: .32, metal: 0, mirror: .22 }, tile: { soak: .12, grit: .35, plinth: 1, gloss: .16, metal: 0, mirror: .35 },
	panel: { soak: .16, grit: .4, plinth: 0, gloss: .26, metal: .45, mirror: .3 }, sheet: { soak: .1, grit: .3, plinth: 0, gloss: .3, metal: .6, mirror: .25 },
};

// for the wall materials of world.js (they already carry vWP, vWN and uNoise from surface.js)
export const wallFx = (U, look) => s => {
	for (const k of ['uWet', 'uRainNow', 'uWTime']) s.uniforms[k] = U[k];
	s.fragmentShader = s.fragmentShader
		.replace('void main() {', WET + '\nvec2 fxSlope = vec2(0.);\nvoid main() {')
		.replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
		{
			vec3 fn = abs(vWN); float fUp = step(fn.y, .6), fD = length(vViewPosition);
			vec2 fq = fn.y > .6 ? vWP.xz : vec2(fn.x > fn.z ? vWP.z : vWP.x, vWP.y);
			float fw = fwidth(fq.x) + fwidth(fq.y);
			float fP = 0.;
			${look.plinth ? `// a course of darker, rougher stone along the foot of the wall, with a small ledge on top
			float fb = vWP.y - ${f(CURB)}; fP = fUp * step(-.3, fb) * (1. - smoothstep(.70, .70 + fw + .004, fb));
			if (fP > 0.) { vec4 n = texture2D(uNoise, fq / 2.3); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.34, .33, .31) * (.75 + .5 * n.r) * (1. - .45 * (1. - smoothstep(.008, .02 + fw, (.5 - abs(fract(fq.x / 1.2) - .5)) * 1.2))), fP * .85); roughnessFactor = mix(roughnessFactor, .92, fP); }
			diffuseColor.rgb *= 1. - .25 * fUp * smoothstep(.12, 0., fb - .74) * step(.74, fb); // the ledge's shade` : ''}
			// grit and relief: only near, and only while a texel is bigger than a pixel, so it never shimmers
			float fine = (1. - smoothstep(.015, .06, fw)) * (1. - smoothstep(28., 55., fD));
			if (fine > .01) {
				vec4 g1 = texture2D(uNoise, fq / 1.7), g2 = texture2D(uNoise, fq / .41);
				diffuseColor.rgb *= 1. + ((g1.b - .5) * .20 + (g2.b - .5) * .16) * fine * ${f(look.grit)};
				fxSlope += ((g2.rg - .5) * .5 + (g1.rg - .5) * .25) * fine * ${f(look.grit)};
				roughnessFactor = clamp(roughnessFactor + (g2.b - .5) * .14 * fine, .04, 1.);
			}
			roughnessFactor = mix(roughnessFactor, ${f(look.gloss)}, .85 * (1. - fP)); // the face's own sheen: polished stone and glazed tile shine, plaster stays dull
			// rain: walls darken as they soak, the face turns glossy, and water runs down in lanes while it is still raining
			float fWet = uWet * fUp * step(-.3, vWP.y);
			if (fWet > .01) {
				float lane = wn(vec2(fq.x * 3.1, fq.y * .22 + 5.)), run = smoothstep(.55, .85, lane) * uRainNow;
				float film = clamp(.6 + .4 * run, 0., 1.) * fWet;
				diffuseColor.rgb *= 1. - ${f(look.soak)} * film;
				roughnessFactor = mix(roughnessFactor, mix(.30, .07, run), film * .85);
				float trick = (1. - smoothstep(20., 40., fD)) * run;
				if (trick > .01) { float sp = .35 + .4 * wh(vec2(floor(fq.x * 3.1), 7.)); fxSlope.y += sin((fq.y + uWTime * sp) * 9. + lane * 20.) * .12 * trick; }
			}
		}`)
		.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
 metalnessFactor = max(metalnessFactor, ${f(look.metal)});`)
		.replace('#include <opaque_fragment>', /* glsl */`#include <opaque_fragment>
		{ // at a slant a wall mirrors the street and the sky (ultra traces it), more when wet
			float fv = clamp(dot(normalize(vViewPosition), normal), 0., 1.), fWt = uWet * step(abs(vWN.y), .6);
			gl_FragColor.a = 1. - clamp((${f(look.mirror)} + .22 * fWt) * (.2 + .8 * pow(1. - fv, 4.)), 0., .85);
		}`)
		.replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
		if (dot(fxSlope, fxSlope) > 1e-6) {
			vec3 fN = normalize(vWN), fT = abs(fN.y) > .6 ? vec3(1., 0., 0.) : abs(fN.x) > abs(fN.z) ? vec3(0., 0., 1.) : vec3(1., 0., 0.), fB = abs(fN.y) > .6 ? vec3(0., 0., 1.) : vec3(0., 1., 0.);
			normal = normalize(normal + mat3(viewMatrix) * (fT * fxSlope.x + fB * fxSlope.y) * .35);
		}`);
};

// for the drawn facades of towers (regions.js): fGlass says where a pane is, vMapUv * 4 counts windows. Each pane opens into a room
export const towerFx = U => s => {
	s.uniforms.uAmbUp = U.uAmbUp;
	s.vertexShader = 'varying vec3 vTWp, vTWn;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vTWp = (modelMatrix * vec4(transformed, 1.)).xyz; vTWn = mat3(modelMatrix) * normal;');
	s.fragmentShader = 'varying vec3 vTWp, vTWn; uniform vec3 uAmbUp;\n' + s.fragmentShader
		.replace('void main() {', /* glsl */`
		// a box one window wide and one floor high behind the pane; rgb: colour, a: how much of the room's own light lands there
		vec4 office(vec3 p, vec3 d, float h) {
			float D = .9 + .6 * fract(h * 13.7); vec3 inv = 1. / (d + vec3(equal(d, vec3(0.))) * 1e-5);
			vec3 t3 = (mix(vec3(0.), vec3(1., 1., D), step(0., d)) - p) * inv; float t = min(t3.x, min(t3.y, t3.z)); vec3 q = p + d * t, c; float a = 1.;
			if (t == t3.y) {
				if (d.y > 0.) { vec2 g = abs(fract(vec2(q.x * 2. + .25, q.z * 2.4)) - .5); float on = step(g.x, .30) * step(g.y, .10); c = mix(vec3(.55, .55, .53), vec3(6.), on); } // ceiling with light panels
				else { c = mix(vec3(.20, .21, .23), vec3(.30, .26, .21), step(.5, fract(h * 7.1))) * (.9 + .1 * step(.5, fract(q.x * 3.))); a = .8; } // carpet
			} else {
				c = mix(vec3(.72, .71, .68), vec3(.55, .60, .64), step(.6, fract(h * 3.3)));
				if (t == t3.z && abs(q.x - .5) < .25 && q.y > .35 && q.y < .62 && fract(h * 5.9) > .5) c = vec3(.85, .86, .88); // a whiteboard or a picture
				a = .55 + .45 * q.y;
			}
			// a row of desks with screens, part way into the room
			float tz = (.45 - p.z) * inv.z; vec3 k = p + d * tz;
			if (tz > 0. && tz < t && fract(h * 2.3) > .25) {
				float cell = fract(k.x * 2.) - .5;
				if (k.y < .24 && abs(cell) < .42) { c = k.y > .21 ? vec3(.62, .58, .52) : vec3(.10); a = .6; }
				else if (k.y < .38 && abs(cell) < .14) { c = vec3(.03); a = .0; if (k.y > .26 && abs(cell) < .12) c = vec3(.18, .26, .36) * (1. + 2. * step(.5, fract(h * 31.))); }
			}
			return vec4(c, a);
		}
		void main() {`)
		.replace('#include <lights_physical_fragment>', /* glsl */`
		{
			vec2 tu = vMapUv * 4., tc = floor(tu), tf = fract(tu); vec3 tN = normalize(vTWn), tV = normalize(vTWp - cameraPosition);
			float tNear = (1. - smoothstep(.10, .32, max(fwidth(tu.x), fwidth(tu.y)))) * (1. - smoothstep(170., 300., length(vViewPosition))) * step(.5, fGlass) * step(abs(tN.y), .5);
			if (tNear > .01) {
				vec3 tT = abs(tN.x) > abs(tN.z) ? vec3(0., 0., 1.) : vec3(1., 0., 0.), td = normalize(vec3(dot(tV, tT), tV.y, max(-dot(tV, tN), .02)));
				float th = fract(sin(dot(tc, vec2(41.3, 289.1))) * 9187.3);
				vec4 rm = office(vec3(tf, 0.), td, th);
				float see = tNear * (.35 + .65 * sqrt(max(-dot(tV, tN), 0.))); // straight on you look in; at a slant the glass is a mirror
				vec3 lamp = totalEmissiveRadiance; // the drawn facade already chose which rooms are lit at night, and how
				totalEmissiveRadiance = mix(lamp, rm.rgb * lamp * (.4 + 1.1 * rm.a) * 1.4, tNear) + rm.rgb * uAmbUp * (.25 + .35 * rm.a) * see;
				metalnessFactor *= 1. - .55 * see; diffuseColor.rgb *= 1. - .7 * see;
			}
		}
		#include <lights_physical_fragment>`)
		.replace('#include <opaque_fragment>', /* glsl */`#include <opaque_fragment>
		{ float tv = clamp(dot(normalize(vViewPosition), normal), 0., 1.); gl_FragColor.a = 1. - fGlass * mix(.18, .85, pow(1. - tv, 3.)); } // the glass mirrors the street and the other towers (ultra traces it)`);
};

// smoother edges for phones, where SMAA is not used: the fast FXAA of the console era, on the toned picture. Goes into the grade
export const FXAA = /* glsl */`
vec3 fxaa(vec2 uv, vec3 rgbM) {
	vec3 rNW = tone(uv + vec2(-.5, -.5) * px), rNE = tone(uv + vec2(.5, -.5) * px), rSW = tone(uv + vec2(-.5, .5) * px), rSE = tone(uv + vec2(.5, .5) * px);
	vec3 lw = vec3(.299, .587, .114); float lNW = dot(rNW, lw), lNE = dot(rNE, lw), lSW = dot(rSW, lw), lSE = dot(rSE, lw), lM = dot(rgbM, lw);
	float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
	if (lMax - lMin < max(.04, lMax * .12)) return rgbM; // flat: nothing to smooth, and most pixels stop here
	vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), (lNW + lSW) - (lNE + lSE));
	float red = max((lNW + lNE + lSW + lSE) * .03125, 1. / 128.), rcp = 1. / (min(abs(dir.x), abs(dir.y)) + red);
	dir = clamp(dir * rcp, -8., 8.) * px;
	vec3 A = .5 * (tone(uv + dir * (1. / 3. - .5)) + tone(uv + dir * (2. / 3. - .5))), B = A * .5 + .25 * (tone(uv - dir * .5) + tone(uv + dir * .5));
	float lB = dot(B, lw); return lB < lMin || lB > lMax ? A : B;
}`;
