// where water stands on the street; shared by the street's own shading and by the mirror pass
export const WET = /* glsl */`
uniform float uWet, uRainNow, uWTime;
float wh(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(wh(i), wh(i + vec2(1., 0.)), f.x), mix(wh(i + vec2(0., 1.)), wh(i + 1.), f.x), f.y); }
float puddleAt(vec2 p) { float n = wn(p * .16) * .55 + wn(p * .47 + 7.) * .30 + wn(p * 1.9) * .15, th = mix(.80, .42, uWet); return smoothstep(th, th + .07, n); }
// rings of falling drops: slope of the water surface
vec2 ripples(vec2 p) {
	vec2 s = vec2(0.);
	for (int k = 0; k < 3; k++) {
		vec2 q = p * (1.6 + float(k) * .7) + float(k) * 3.7, c = floor(q); float r = wh(c + float(k) * 9.), t = fract(uWTime * (.9 + r * .5) + r);
		vec2 o = (vec2(wh(c + 3.1), wh(c + 5.7)) - .5) * .5, d = fract(q) - .5 - o; float l = length(d), w = l - t * .42;
		s += d / max(l, 1e-3) * sin(w * 60.) * exp(-w * w * 700.) * (1. - t) * smoothstep(.5, .4, l);
	}
	return s;
}
`;

