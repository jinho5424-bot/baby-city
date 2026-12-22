// Ultra materials: skin that lets light in, cloth with a soft edge, rooms behind the windows, and road dust on cars.

// people: one texture holds skin and clothes, so skin is told apart by its colour
export const person = U => s => {
	s.uniforms.uAmbUp = U.uAmbUp;
	s.fragmentShader = 'uniform vec3 uAmbUp;\n' + s.fragmentShader.replace('#include <opaque_fragment>', /* glsl */`
		{
			vec3 a = diffuseColor.rgb; float rg = a.r / max(a.g, 1e-3), sk = smoothstep(1.18, 1.5, rg) * (1. - smoothstep(2.6, 3.6, rg)) * smoothstep(.015, .06, a.r) * step(a.b, a.g * 1.02);
			float nv = clamp(dot(normal, normalize(vViewPosition)), 0., 1.);
			#if NUM_DIR_LIGHTS > 0
				float nl = dot(normal, directionalLights[0].direction), w = max(0., (nl + .4) / 1.4) - max(0., nl); // red light creeps past the edge of the shadow
				outgoingLight += sk * a * directionalLights[0].color * .3183 * w * vec3(.90, .38, .24) * .5;
			#endif
			outgoingLight += (1. - sk) * (a + .02) * uAmbUp * pow(1. - nv, 3.) * .9; // fibres catching the light at the outline
		}
		#include <opaque_fragment>`);
};

// a room for every window, found by following the view through the pane into a box; no geometry behind it
export const rooms = (s, U) => {
	s.uniforms.uAmbUp = U.uAmbUp;
	s.vertexShader = 'varying vec3 vPP, vPV; flat varying float vPS;\n' + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
		vPP = position; vPS = 0.; vPV = vec3(0., 0., -1.);
		#ifdef USE_INSTANCING
			vPS = fract(sin(dot(instanceMatrix[3].xyz, vec3(12.99, 78.23, 37.72))) * 43758.5); vPV = transpose(mat3(instanceMatrix)) * ((modelMatrix * instanceMatrix * vec4(position, 1.)).xyz - cameraPosition);
		#endif`);
	s.fragmentShader = 'varying vec3 vPP, vPV; flat varying float vPS; uniform vec3 uAmbUp;\n' + s.fragmentShader
		.replace('void main() {', /* glsl */`
		float rh(float n) { return fract(sin(vPS * 91.7 + n * 17.13) * 4375.85); }
		// colour of what stands in the room, and in a: how much of the lamp reaches it
		vec4 roomAt(vec3 p, vec3 d) {
			vec3 lo = vec3(-1.5 - rh(1.) * .8, -1.25, -2.6 - rh(2.) * 1.6), hi = vec3(1.5 + rh(3.) * .8, 1.2, 0.), t = (mix(lo, hi, step(0., d)) - p) / (d + vec3(equal(d, vec3(0.))) * 1e-5);
			float m = min(t.x, min(t.y, t.z)); vec3 q = p + d * m, wall = mix(vec3(.62, .56, .47), .35 + .35 * vec3(rh(4.), rh(5.), rh(6.)), .45), c; 
			float sofa = lo.z + .85, wide = .5 + rh(7.) * .5, off = (rh(8.) - .5) * .8;
			if (m == t.y) c = d.y < 0. ? vec3(.30, .19, .11) * (.75 + .5 * step(.5, fract(q.x * 3.))) : vec3(.72) + 2.5 * step(length((q.xz - vec2(0., lo.z * .5)) * vec2(1., 1.)), .28);
			else { c = wall; if (m == t.z) { vec2 f = abs(q.xy - vec2(off, .25)) - vec2(.42, .28); if (max(f.x, f.y) < 0.) c = max(f.x, f.y) > -.04 ? vec3(.08) : .2 + .6 * vec3(rh(9.), rh(10.), rh(11.)); } c *= q.y < lo.y + .1 ? 1.4 : 1.; }
			// a sofa or a cupboard before the back wall
			float tz = (sofa - p.z) / min(d.z, -1e-4); vec3 k = p + d * tz; float top = rh(12.) > .5 ? -.55 : .35;
			if (tz < m && abs(k.x + off) < wide && k.y < top) { c = .12 + .4 * vec3(rh(13.), rh(14.), rh(15.)); c *= .8 + .4 * smoothstep(top - .25, top, k.y); q = k; }
			return vec4(c, 1. / (1. + .28 * dot(q - vec3(0., .9, lo.z * .5), q - vec3(0., .9, lo.z * .5))) * 1.5);
		}
		void main() {`)
		.replace('#ifdef USE_INSTANCING_COLOR\n totalEmissive', '#ifdef USE_COLOR\n totalEmissive') // three.js only tells the vertex shader about instance colours
		.replace('totalEmissiveRadiance += vColor.rgb * uNight * 2.2;', /* glsl */`
			float near = 1. - smoothstep(55., 90., vViewPosition.z); vec4 rm = vec4(.36, .34, .30, .8); float drape = 0.;
			if (near > 0.) {
				rm = mix(rm, roomAt(vPP, normalize(vPV)), near);
				float open = rh(20.) < .3 ? .12 : .42 + rh(21.) * .2, x = abs(vPP.x), fold = .75 + .25 * sin(vPP.x * 46. + rh(22.) * 6.); drape = smoothstep(open, open + .03, x) * near; // curtains
				rm = mix(rm, vec4((.45 + .4 * vec3(rh(23.), rh(24.), rh(25.))) * fold, .55), drape);
			}
			float day = exp(vPP.y * .15) * (.30 + .5 * drape);
			totalEmissiveRadiance += rm.rgb * (vColor.rgb * rm.a * uNight * mix(7.5, 2.4, near) + uAmbUp * day * .55);
			metalnessFactor = mix(metalnessFactor, .2, near); diffuseColor.rgb *= 1. - .8 * near;`);
};

// a thin film of dust low on the bodywork
export const dirt = s => {
	s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
		{ vec3 p = (uCamW * vec4(-vViewPosition, 1.)).xyz; float n = fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5) * .15, k = smoothstep(.75, .2, p.y) * (.30 + n) * step(-.2, p.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .14, .11), k); roughnessFactor = mix(roughnessFactor, .8, k); }`);
};
