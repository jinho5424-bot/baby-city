// Snow lying on the city: every standard material turns white where it faces the sky, by itself. The amount and the bare spot
// around the player's own car or gun are shared by all of them (typed arrays are passed on by reference, not copied per material).
// Without snow the extra lines are skipped, so nothing changes. Import this before any material is drawn.
// Materials with the define NO_SNOW stay as they are (water); SNOW_ROAD keeps the asphalt half bare, as cars do.
import * as THREE from 'three';

export const SNOW = new Float32Array(4);      // amount 0..1, then the middle of the bare spot
const bare = new Float32Array([1, 0]);        // its radius
export function setSnow(k, x, y, z, r) { SNOW[0] = k; SNOW[1] = x; SNOW[2] = y; SNOW[3] = z; bare[0] = r; }

const L = THREE.ShaderLib.physical, put = (from, to) => { if (L.fragmentShader.split(from).length !== 2) throw new Error('snowcover: three.js changed: ' + from); L.fragmentShader = L.fragmentShader.replace(from, () => to); };
L.uniforms.uSnow = { value: SNOW }; L.uniforms.uSnowBare = { value: bare };
put('void main() {', /* glsl */`
uniform vec4 uSnow; uniform vec2 uSnowBare;
float snowH(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float snowN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(snowH(i), snowH(i + vec2(1., 0.)), f.x), mix(snowH(i + vec2(0., 1.)), snowH(i + 1.), f.x), f.y); }
void main() {
	float snowK = 0.;`);
put('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
	#ifndef NO_SNOW
	if (uSnow.x > .001) {
		float sUp = dot(nonPerturbedNormal, viewMatrix[1].xyz); vec3 sP = cameraPosition + (vec4(-vViewPosition, 0.) * viewMatrix).xyz;
		if (sUp > .4 && sP.y > -.3 && sP.x < 5000.) {
			float sn = snowN(sP.xz * .33) * .45 + snowN(sP.xz * 1.7) * .35 + snowN(sP.xz * 7.) * .2, am = uSnow.x;
			#ifdef SNOW_ROAD
			am *= .72; sn = sn * .55 + snowN(sP.xz * .11 + 9.) * .45;
			#endif
			snowK = smoothstep(.4, .8, sUp) * smoothstep(sn * .95, sn * .95 + .3, am * 1.3);
			snowK *= 1. - step(uSnow.z, sP.y) * step(distance(sP.xz, uSnow.yw), uSnowBare.x);
			diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.80, .85, .92) * (.9 + .12 * sn), snowK); diffuseColor.a = mix(diffuseColor.a, 1., snowK);
			roughnessFactor = mix(roughnessFactor, .92, snowK); metalnessFactor *= 1. - snowK; totalEmissiveRadiance *= 1. - snowK;
			normal = normalize(mix(normal, nonPerturbedNormal, snowK * .75));
		}
	}
	#endif`);
put('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
	#ifdef USE_CLEARCOAT
		material.clearcoat *= 1. - snowK;
	#endif`);
