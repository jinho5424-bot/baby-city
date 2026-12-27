// 아스트라페: the growing front of nano metal, shared by the undersuit (looks.js) and the plates (nanosuit.js)
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const NANO_GLSL = /* glsl */`
uniform vec4 uNano; // x how far the front has come, y charge 0-1, z time, w wet from rain
uniform vec4 uNanoH[4]; // holes: place on the resting body, radius
float nH(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float nN(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
	return mix(mix(mix(nH(i), nH(i + vec3(1., 0., 0.)), f.x), mix(nH(i + vec3(0., 1., 0.)), nH(i + vec3(1., 1., 0.)), f.x), f.y), mix(mix(nH(i + vec3(0., 0., 1.)), nH(i + vec3(1., 0., 1.)), f.x), mix(nH(i + vec3(0., 1., 1.)), nH(i + vec3(1., 1., 1.)), f.x), f.y), f.z); }
// 1 on thin crooked channels that fork like lightning
float nVein(vec3 p) {
	p += (abs(fract(p.zxy * 13.) - .5) - .25) * .035; // kinks instead of curves
	float a = abs(nN(p * 11.) - .5), b = abs(nN(p * 27. + 3.7) - .5);
	return max(1. - a * 22., (1. - b * 15.) * smoothstep(.16, .02, a) * .8);
}
// > 0 where the metal has closed; d = distance from the spine
float nCover(vec3 p, float d, float R) {
	float s = R - d - .05 * nH(floor(p * 330.)); if (R < 1.6) s += max(0., nVein(p)) * .15;
	for (int i = 0; i < 4; i++) if (uNanoH[i].w > 0.) s = min(s, (length(p - uNanoH[i].xyz) - uNanoH[i].w * (.55 + .75 * nN(p * 38.))) * 1.4 - .02 * nH(floor(p * 330.)));
	return s;
}
`;
// distance from the spine over the surface, in metres. Body frame: x to the left, y up, z ahead, origin under the head
export const nanoD = (x, y, z, B) => Math.abs(x) * .92 + clamp(z + .1, 0, .3) * 1.15 + (y > B[1] ? y - B[1] : y < B[0] ? B[0] - y : 0) * .85;
export const NANO_D = /* glsl */`float nDist(vec3 p, vec2 B) { return abs(p.x) * .92 + clamp(p.z + .1, 0., .3) * 1.15 + max(0., max(p.y - B.y, B.x - p.y)) * .85; }`;


// the killing mode: everything that was violet turns to yellow lightning. White stays nearly white
export const YEL_GLSL = /* glsl */`vec3 yel(vec3 c, float k) { float w = min(c.r, min(c.g, c.b)); vec3 d = c - w; if (k > 3.5) return w * vec3(1., .86, 1.2) + d.b * vec3(.50, .14, 1.30) + d.r * vec3(.42, 0., .30); if (k > 2.5) return w * vec3(.80, 1., .95) + d.b * vec3(.02, .72, .50) + d.r * vec3(0., .16, .14); if (k > 1.95) return (w * vec3(.88, .96, 1.) + d.b * vec3(.16, .50, .95) + d.r * vec3(.05, .12, .16)) * .7; return mix(c, w * vec3(1., .95, .70) + d.b * vec3(1., .66, .05) + d.r * vec3(.30, .20, 0.), k); }`;
