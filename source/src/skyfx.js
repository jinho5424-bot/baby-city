// The sky below ultra (v2.37): clouds with body, the moon as it really is tonight, stars that twinkle.
// Ultra has its own ray-marched sky (ultra/sky.js); this patches three's Sky shader for every other setting:
//  - cumulus at about 2 km: a few octaves of noise on a plane, brighter on the side that faces the sun, grey
//    underneath, a silver lining when the sun stands behind, pink and orange at sunset, orange from the city at night
//  - a thin layer of cirrus far above them that keeps catching the sun after it has set over the town
//  - the moon in its real phase (from today's date), earthshine on its dark part, a halo in the haze
//  - stars of different brightness and colour that twinkle near the horizon, the Milky Way, all behind the clouds
import * as THREE from 'three';
import { sunTransmittance } from './ultra/sky.js';

// ---------------------------------------------------------------- the moon tonight
// days since a known new moon (6 Jan 2000, 18:14 UTC) in synodic months of 29.53059 days
export function moonPhase(now = Date.now()) {
	const age = (((now - Date.UTC(2000, 0, 6, 18, 14)) / 864e5) % 29.530589 + 29.530589) % 29.530589;
	const phi = age / 29.530589 * Math.PI * 2; // 0 new, π full
	return { age, k: (1 - Math.cos(phi)) / 2, waxing: age < 14.765, phi };
}
// where the sunlight comes from, in the frame of the moon's disc as you see it (x right, y up, z towards you)
export function moonLight(ph, out = new THREE.Vector3()) {
	// x of the disc frame (cross(up, moon dir)) points to the viewer's left: a waxing moon (sin φ > 0) is lit on the right
	return out.set(-Math.sin(ph.phi), .12, -Math.cos(ph.phi)).normalize();
}

// ---------------------------------------------------------------- three's Sky, below ultra
const GLSL = /* glsl */`
uniform float uDusk, uCover, uCloudT, uNight, uTime, uQ, uMoonK, uHigh;
uniform vec3 uCloudCol, uHighCol, uAmb, uGlow, uMoonDir, uMoonL;
float sh1(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float sfbm(vec2 p, float n) { float a = .5, s = 0., w = 0.; for (int i = 0; i < 6; i++) { if (float(i) >= n) break; s += a * cn(p); w += a; p = p * 2.03 + vec2(1.7, 9.2); a *= .5; } return s / w; }
// stars in cells on the sky sphere: a few bright, many faint, warm and cold, twinkling more low down
vec3 sStars(vec3 d) {
	vec3 sum = vec3(0.);
	for (int k = 0; k < 2; k++) {
		float S = k == 0 ? 60. : 140.; vec3 p = d * S, c = floor(p); float r = sh1(c + float(k) * 17.);
		if (r > (k == 0 ? .988 : .978)) {
			vec3 o = vec3(sh1(c + 1.7), sh1(c + 5.3), sh1(c + 9.1)) * .6 + .2, sd = normalize(c + o);
			float a = acos(clamp(dot(sd, d), -1., 1.)), w = .0011 * (1. + float(k) * .2), m = pow(sh1(c + 3.3), 7.) * 3. + .12;
			float tw = 1. + .45 * sin(uTime * (3. + 5. * r) + r * 900.) * (1. - d.y);
			sum += mix(vec3(1., .8, .6), vec3(.7, .82, 1.), sh1(c + 7.7)) * m * tw * exp(-a * a / (w * w));
		}
	}
	vec3 ax = normalize(vec3(.35, .55, -.75)); float b = dot(d, ax);
	vec3 e1 = normalize(cross(ax, vec3(0., 1., 0.))), e2 = cross(ax, e1);
	vec2 mp = vec2(dot(d, e1), dot(d, e2)) * 7. + b * vec2(19., 13.); // round the band with no seam
	sum += exp(-b * b * 18.) * vec3(.026, .027, .036) * smoothstep(.45, .85, sfbm(mp, 4.)) * (.6 + .8 * cn(mp * 4.)); // the Milky Way, broken by dust
	return sum;
}
`;
const BODY = /* glsl */`
	{
		vec3 cd = normalize(vWorldPosition - cameraPosition);
		float hz = smoothstep(.0, .1, cd.y), cloud = 0.;
		// night sky first: stars and moon, then the clouds in front of them
		if (uDusk > .001) { // the sun is just below the horizon: blue above, orange where it went down
			float sd = max(0., dot(normalize(cd.xz + 1e-4), normalize(vSunDirection.xz + 1e-4))), up = max(cd.y, 0.);
			retColor += uDusk * (vec3(.05, .1, .21) * (.7 + .6 * exp(-up * 3.)) + vec3(.42, .16, .05) * exp(-up * 6.) * (.15 + .85 * sd * sd));
		}
		if (uNight > .01 && cd.y > -.02) {
			retColor += sStars(cd) * smoothstep(.7, 1., uNight) * smoothstep(0., .2, cd.y) * (1. - uDark);
			float mr = .024, mc = dot(cd, uMoonDir);
			if (mc > .985) {
				vec3 mx = normalize(cross(vec3(0., 1., 0.), uMoonDir)), my = cross(uMoonDir, mx); vec2 m = vec2(dot(cd, mx), dot(cd, my)) / mr; float r2 = dot(m, m);
				if (r2 < 1.) {
					vec3 n = vec3(m, sqrt(1. - r2));
					float sea = sfbm(n.xy * 2.2 + 3.1, 4.), alb = mix(.5, 1., smoothstep(.42, .6, sea)) * (.85 + .3 * cn(n.xy * 11.));
					float lit = smoothstep(-.03, .08, dot(n, uMoonL)) * pow(max(0., dot(n, uMoonL)), .35);
					vec3 mcol = vec3(1., .97, .9) * alb * lit * 1.4 + vec3(.035, .04, .05) * alb * (1. - lit) * (1. - uMoonK); // earthshine on the dark part
					retColor += mcol * (1. - smoothstep(.92, 1., sqrt(r2))) * uNight; // the dark part lets the sky show, as the real one does
				}
				retColor += vec3(.3, .33, .42) * uNight * uMoonK * (.09 * exp(-max(0., sqrt(r2) - 1.) * 1.4) + .02 * exp(-sqrt(r2) * .2)); // glow in the haze
			}
		}
		if (cd.y > 0.) {
			// cirrus: thin streaks very high up, still in the sun after it has set over the town
			vec2 hp = cd.xz / (cd.y + .03) * .22 + uCloudT * vec2(.25, .1);
			float ci = smoothstep(1. - uHigh, 1.15 - uHigh, sfbm(hp * vec2(1., 4.) + sfbm(hp * 3., 2.) * .6, max(2., uQ - 1.))) * hz * .7 * mix(1., .3, uNight); // at night only the moon shows them, faintly
			float mu = dot(cd, vSunDirection);
			retColor = mix(retColor, uHighCol * (.7 + .8 * pow(max(mu, 0.), 5.)) + uAmb * .35, ci);
			// cumulus about 2 km up: light on the side that faces the sun, grey below, a bright rim with the sun behind
			vec2 cp = cd.xz / (cd.y + .07) * .85 + uCloudT * vec2(.6, .25);
			vec2 wp = uQ > 3.5 ? cp + vec2(sfbm(cp * .7 + 11., 3.), sfbm(cp * .7 + 23., 3.)) * .8 : cp; // warped: billows, not blobs (not on low, for speed)
			float base = sfbm(wp, uQ) + .1 * sfbm(cp * 4.1 + 4., 2.);
			cloud = smoothstep(1. - uCover, 1.16 - uCover, base * .95 + .05);
			if (cloud > .002) {
				vec2 sx = normalize(vSunDirection.xz + vec2(1e-4)) * (.18 + .12 * (1. - clamp(vSunDirection.y * 3., 0., 1.)));
				float toward = sfbm(wp + sx, uQ);
				float lit = clamp(.5 + (base - toward) * 3.2, 0., 1.), thick = smoothstep(.0, .6, cloud);
				float rim = pow(max(0., mu), 10.) * (1. - thick) * 2.2;
				vec3 col = uAmb * mix(.5, .95, lit) * mix(1., .62, thick) + uCloudCol * (lit * lit * 1.05 + rim) * mix(1., .8, thick) + uGlow * thick; // grey bellies, bright tops
				retColor = mix(retColor, col, cloud * hz * .96);
			}
		}
	}
`;
export function patchSky(mat, q) {
	const U = {
		uDusk: { value: 0 }, uCover: { value: .3 }, uCloudT: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 }, uQ: { value: q }, uMoonK: { value: 1 }, uHigh: { value: .3 },
		uCloudCol: { value: new THREE.Color() }, uHighCol: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uGlow: { value: new THREE.Color() },
		uMoonDir: { value: new THREE.Vector3(0, 1, 0) }, uMoonL: { value: new THREE.Vector3(0, 0, 1) },
	};
	Object.assign(mat.uniforms, U);
	const anchor = 'if (uDark > .01) {';
	if (!mat.fragmentShader.includes(anchor)) return null;
	mat.fragmentShader = mat.fragmentShader.replace('void main() {', GLSL + '\nvoid main() {').replace(anchor, BODY + anchor);
	mat.needsUpdate = true;
	return U;
}
// st: { sun (dir), moon (dir), night, cover, grey, wind, dt, fog (Color), quality, phase }
export function updateSky(U, st) {
	U.uTime.value += st.dt; U.uCloudT.value += st.dt * (.006 + .04 * (st.wind || 0));
	U.uNight.value = st.night; U.uDusk.value = THREE.MathUtils.smoothstep(st.sun.y, -.17, -.03) * (1 - THREE.MathUtils.smoothstep(st.sun.y, -.01, .07)) * (1 - st.grey * .7); U.uQ.value = st.quality;
	U.uCover.value += (Math.min(.92, st.cover * .95) - U.uCover.value) * Math.min(1, st.dt * .3);
	U.uHigh.value = Math.max(0, .42 - st.grey * .3);
	const el = st.sun.y, f = THREE.MathUtils.smoothstep(el, -.07, .03), T = sunTransmittance(Math.max(el + .03, .002), 1 + st.grey * 1.5);
	const moon = .1 * st.phase.k * st.night;
	U.uCloudCol.value.setRGB(T[0] * f * 1.05 + moon * .7, T[1] * f * 1.0 + moon * .8, T[2] * f * .95 + moon);
	// cirrus at ~9 km sees the sun until it is ~3° below our horizon
	const fh = THREE.MathUtils.smoothstep(el, -.075, -.01), Th = sunTransmittance(Math.max(el + .055, .002), .6);
	U.uHighCol.value.setRGB(Th[0] * Math.max(f, fh) * 1.15 + moon * .5, Th[1] * Math.max(f, fh) * 1.05 + moon * .6, Th[2] * Math.max(f, fh) + moon * .8);
	U.uAmb.value.copy(st.fog).multiplyScalar(.95);
	U.uGlow.value.setRGB(.13, .075, .035).multiplyScalar(st.night * (1 - st.grey * .3)); // the city's sodium light on the clouds' bellies
	U.uMoonDir.value.copy(st.moon); U.uMoonK.value = st.phase.k; moonLight(st.phase, U.uMoonL.value);
}
