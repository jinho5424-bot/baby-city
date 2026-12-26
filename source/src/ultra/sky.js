// Ultra sky: a physical atmosphere (Rayleigh, Mie, ozone), ray-marched clouds, sun, moon and stars.
// The atmosphere is computed into a small panorama and the clouds into a dome picture that is redrawn a few tiles
// per frame, so the pixels on screen only look things up.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const RE = 6360e3, RA = 6460e3, HR = 8000, HM = 1200;
const BR = [5.8e-6, 13.5e-6, 33.1e-6], BO = [.65e-6, 1.881e-6, .085e-6], BM = 4e-6;
const SUN_E = 12;

const ATMO = /* glsl */`
const float RE = 6360e3, RA = 6460e3;
const vec3 BR = vec3(5.8e-6, 13.5e-6, 33.1e-6), BO = vec3(.65e-6, 1.881e-6, .085e-6);
uniform float uHaze;
#define BM (4e-6 * uHaze)
vec3 dens(float h) { return vec3(exp(-h / 8000.), exp(-h / 1200.), max(0., 1. - abs(h - 25e3) / 15e3)); }
vec3 ext(vec3 od) { return exp(-(BR * od.x + BM * 1.11 * od.y + BO * od.z)); }
float shellExit(vec3 o, vec3 d, float R) { float b = dot(o, d); return -b + sqrt(max(0., b * b - dot(o, o) + R * R)); }
vec3 sunTrans(vec3 p, vec3 l) {
	float b = dot(p, l), c = dot(p, p) - RE * RE, disc = b * b - c;
	float edge = 1.;
	if (b < 0.) { float h = sqrt(max(0., dot(p, p) - b * b)) - RE; edge = smoothstep(-6000., 3000., h); if (edge <= 0.) return vec3(0.); }
	float L = shellExit(p, l, RA), s = L / 8.; vec3 od = vec3(0.);
	for (int i = 0; i < 8; i++) { vec3 q = p + l * (float(i) + .5) * s; od += dens(max(0., length(q) - RE)) * s; }
	return ext(od) * edge;
}
`;
// panorama coordinates: more rows near the horizon, where the colours change fastest
export const LUT_UV = /* glsl */`
uniform sampler2D uSkyLut;
vec3 skyLut(vec3 d) {
	float el = asin(clamp(d.y, -1., 1.)) / 1.5707963;
	return texture2D(uSkyLut, vec2(atan(d.z, d.x) / 6.2831853 + .5, .5 + .5 * sign(el) * sqrt(abs(el)))).rgb;
}
`;
const CLOUD_UV = /* glsl */`
uniform sampler2D uCloudA, uCloudB; uniform float uCloudMix;
vec4 cloudAt(vec3 d) {
	if (d.y <= 0.) return vec4(0., 0., 0., 1.);
	vec2 q = d.xz / max(1e-5, length(d.xz)) * sqrt(max(0., 1. - d.y));
	vec2 uv = .5 + .5 * q * .985;
	vec4 c = mix(texture2D(uCloudA, uv), texture2D(uCloudB, uv), uCloudMix);
	float f = smoothstep(.0, .035, d.y);
	return vec4(c.rgb * f, mix(1., c.a, f));
}
`;
export const SKY_LOOKUP = LUT_UV + CLOUD_UV;

const QUAD_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';

// the same optical depth on the CPU: sunlight colour for the lamps of the scene
export function sunTransmittance(el, haze) {
	const p = [0, RE + 40], l = [Math.sqrt(Math.max(0, 1 - el * el)), el];
	const b = p[1] * l[1], L = -b + Math.sqrt(b * b - p[1] * p[1] + RA * RA), N = 24, od = [0, 0, 0];
	for (let i = 0; i < N; i++) {
		// steps grow with distance: the dense air is close
		const a = (i / N) ** 2 * L, c = ((i + 1) / N) ** 2 * L, t = (a + c) / 2, s = c - a;
		const h = Math.max(0, Math.hypot(p[0] + l[0] * t, p[1] + l[1] * t) - RE);
		od[0] += Math.exp(-h / HR) * s; od[1] += Math.exp(-h / HM) * s; od[2] += Math.max(0, 1 - Math.abs(h - 25e3) / 15e3) * s;
	}
	return BR.map((r, i) => Math.exp(-(r * od[0] + BM * haze * 1.11 * od[1] + BO[i] * od[2])));
}

// tileable 3D noise for the clouds: R billows (perlin x worley), G and B finer worley
function noise3D(N = 64) {
	const cell = (n, seed) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, a = new Float32Array(n * n * n * 3); for (let i = 0; i < a.length; i++) a[i] = r(); return a; };
	const worley = (n, seed) => {
		const pts = cell(n, seed), out = new Float32Array(N * N * N), k = n / N;
		let o = 0;
		for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
			const px = (x + .5) * k, py = (y + .5) * k, pz = (z + .5) * k, cx = px | 0, cy = py | 0, cz = pz | 0; let m = 9;
			for (let dz = -1; dz < 2; dz++) for (let dy = -1; dy < 2; dy++) for (let dx = -1; dx < 2; dx++) {
				const i = (((cz + dz + n) % n) * n * n + ((cy + dy + n) % n) * n + (cx + dx + n) % n) * 3;
				const ax = cx + dx + pts[i] - px, ay = cy + dy + pts[i + 1] - py, az = cz + dz + pts[i + 2] - pz, d = ax * ax + ay * ay + az * az;
				if (d < m) m = d;
			}
			out[o++] = 1 - Math.min(1, Math.sqrt(m));
		}
		return out;
	};
	const value = (n, seed) => {
		const v = cell(n, seed), out = new Float32Array(N * N * N), k = n / N, f = t => t * t * (3 - 2 * t); let o = 0;
		const at = (x, y, z) => v[((z % n) * n * n + (y % n) * n + x % n) * 3];
		for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
			const px = x * k, py = y * k, pz = z * k, X = px | 0, Y = py | 0, Z = pz | 0, a = f(px - X), b = f(py - Y), c = f(pz - Z), L = (p, q, t) => p + (q - p) * t;
			out[o++] = L(L(L(at(X, Y, Z), at(X + 1, Y, Z), a), L(at(X, Y + 1, Z), at(X + 1, Y + 1, Z), a), b), L(L(at(X, Y, Z + 1), at(X + 1, Y, Z + 1), a), L(at(X, Y + 1, Z + 1), at(X + 1, Y + 1, Z + 1), a), b), c);
		}
		return out;
	};
	const w4 = worley(4, 11), w8 = worley(8, 23), w16 = worley(16, 37), v4 = value(4, 5), v8 = value(8, 7), v16 = value(16, 9);
	const data = new Uint8Array(N * N * N * 4);
	for (let i = 0; i < w4.length; i++) {
		const v = v4[i] * .55 + v8[i] * .3 + v16[i] * .15, w = w4[i] * .625 + w8[i] * .25 + w16[i] * .125;
		data[i * 4] = Math.max(0, Math.min(1, v * .55 + w * .6)) * 255; data[i * 4 + 1] = w8[i] * 255; data[i * 4 + 2] = w16[i] * 255; data[i * 4 + 3] = v * 255;
	}
	const t = new THREE.Data3DTexture(data, N, N, N);
	t.format = THREE.RGBAFormat; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.needsUpdate = true;
	return t;
}

export function createUltraSky(renderer, { cloudSize = 1536, tiles = 8 } = {}) {
	const half = (w, h, wrap) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, wrapS: wrap, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
	const lut = half(256, 128, THREE.RepeatWrapping), lutHeld = half(256, 128, THREE.RepeatWrapping);
	const clouds = [0, 1, 2].map(() => half(cloudSize, cloudSize, THREE.ClampToEdgeWrapping));
	const noise = noise3D();
	const U = {
		uHaze: { value: 1 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uMoon: { value: new THREE.Vector3(0, 1, 0) }, uGrey: { value: 0 }, uNight: { value: 0 },
		uSkyLut: { value: lut.texture }, uCloudA: { value: clouds[0].texture }, uCloudB: { value: clouds[1].texture }, uCloudMix: { value: 0 },
		uNoise: { value: noise }, uMoonL: { value: new THREE.Vector3(0, 0, 1) }, uMoonK: { value: 1 }, uHigh: { value: .35 }, uHighCol: { value: new THREE.Color() }, uCover: { value: .4 }, uCloudT: { value: 0 }, uCloudSun: { value: new THREE.Vector3(0, 1, 0) }, uCloudCol: { value: new THREE.Color() }, uFlash: { value: 0 }, uTime: { value: 0 }, uDark: { value: 0 },
	};
	const pick = (...k) => Object.fromEntries(k.map(n => [n, U[n]]));
	// a dome picture is painted over many frames: weather, light and time stand still while it is, or its tiles would not fit together
	const HELD = ['uCover', 'uCloudT', 'uCloudSun', 'uCloudCol', 'uDark', 'uNight'], held = Object.fromEntries(HELD.map(n => [n, { value: U[n].value.clone?.() ?? U[n].value }]));
	const hold = () => { for (const n of HELD) { const v = U[n].value; if (v.isVector3 || v.isColor) held[n].value.copy(v); else held[n].value = v; } draw(lutMat, lutHeld); };
	const quad = new FullScreenQuad();
	const lutMat = new THREE.ShaderMaterial({
		depthTest: false, depthWrite: false, uniforms: pick('uHaze', 'uSun', 'uGrey', 'uNight', 'uFlash'), vertexShader: QUAD_VS,
		fragmentShader: ATMO + /* glsl */`
		uniform vec3 uSun; uniform float uGrey, uNight, uFlash; varying vec2 vUv;
		void main() {
			float v = vUv.y * 2. - 1., el = sign(v) * v * v * 1.5707963, az = (vUv.x - .5) * 6.2831853;
			el = max(el, .0015); // below the horizon the haze of the horizon goes on
			vec3 d = vec3(cos(az) * cos(el), sin(el), sin(az) * cos(el)), o = vec3(0., RE + 60., 0.);
			float L = shellExit(o, d, RA);
			float b = dot(o, d), disc = b * b - dot(o, o) + RE * RE;
			if (d.y < 0. && disc > 0.) L = min(L, -b - sqrt(disc));
			vec3 od = vec3(0.), sR = vec3(0.), sM = vec3(0.), sA = vec3(0.); float last = 0.;
			for (int i = 0; i < 32; i++) {
				float a = float(i + 1) / 32.; a *= a; float t = L * a, s = t - last; vec3 p = o + d * (last + s * .5); last = t;
				vec3 dn = dens(max(0., length(p) - RE)) * s; od += dn;
				vec3 T = ext(od - dn * .5) , Ls = sunTrans(p, uSun);
				sR += T * Ls * dn.x; sM += T * Ls * dn.y;
				// light that bounced more than once, roughly: keeps the horizon and the twilight from going dead
				float up = dot(normalize(p), uSun);
				sA += T * (BR * dn.x + BM * dn.y) * smoothstep(-.18, .25, up) * mix(vec3(.10, .13, .22), vec3(.20), smoothstep(-.05, .3, up));
			}
			float mu = dot(d, uSun), g = .74;
			float pR = .0596831 * (1. + mu * mu), pM = .1193662 * ((1. - g * g) * (1. + mu * mu)) / ((2. + g * g) * pow(1. + g * g - 2. * g * mu, 1.5));
			vec3 c = float(${SUN_E.toFixed(1)}) * (sR * BR * pR + sM * BM * pM) + sA * 1.6;
			// overcast: the light is the same, the colour is gone
			float l = dot(c, vec3(.3, .5, .2));
			c = mix(c, vec3(.93, .97, 1.03) * l * .85, uGrey);
			// night: airglow, and the city's own light at the horizon
			vec3 n = mix(vec3(.030, .026, .028), vec3(.0045, .0075, .017), smoothstep(-.02, .45, d.y));
			c += (n * (1. + uGrey * 1.2) + vec3(.030, .025, .022) * uGrey) * uNight + vec3(.35, .42, .6) * uFlash * .5;
			gl_FragColor = vec4(c, 1.);
		}`,
	});
	const cloudMat = new THREE.ShaderMaterial({
		depthTest: false, depthWrite: false, uniforms: { ...pick('uNoise'), uSkyLut: { value: lutHeld.texture }, ...held }, vertexShader: QUAD_VS,
		fragmentShader: LUT_UV + /* glsl */`
		precision highp sampler3D;
		uniform sampler3D uNoise; uniform float uCover, uCloudT, uDark, uNight; uniform vec3 uCloudSun, uCloudCol; varying vec2 vUv;
		const float R0 = 6360e3, LO = 1300., HI = 3300.;
		float remap(float v, float a, float b) { return clamp((v - a) / (b - a), 0., 1.); }
		float density(vec3 p, float h, bool fine) {
			vec3 q = p + vec3(uCloudT * 9., 0., uCloudT * 4.);
			// where the sky is open and where it is not, over tens of kilometres
			if (h <= 0. || h >= 1.) return 0.;
			float big = texture(uNoise, vec3(q.xz * .000021, .37)).a;
			float cov = clamp(uCover + (big - .5) * 1.1, 0., 1.);
			float prof = smoothstep(0., .12, h) * smoothstep(1., mix(.35, .75, cov), h);
			if (prof <= 1. - cov * .92) return 0.; // too thin here for any cloud, whatever the noise says
			float base = texture(uNoise, q * vec3(.00011, .00016, .00011)).r;
			float d = remap(base * prof, 1. - cov * .92, 1.) ;
			if (d <= 0. || !fine) return d;
			vec4 n = texture(uNoise, q * .0009 + vec3(0., uCloudT * .003, 0.)), m = texture(uNoise, q * .0031);
			float e = n.g * .6 + m.g * .28 + m.b * .12;
			return remap(d, mix(e, 1. - e, clamp(h * 3., 0., 1.)) * .38, 1.);
		}
		float hg(float m, float g) { return .0795775 * (1. - g * g) / pow(1. + g * g - 2. * g * m, 1.5); }
		float h12(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
		void main() {
			vec2 q = (vUv * 2. - 1.) / .985; float r2 = dot(q, q); if (r2 > 1.02) { gl_FragColor = vec4(0., 0., 0., 1.); return; } r2 = min(r2, 1.); // the corners lie outside the dome
			float y = 1. - r2; vec3 d = vec3(normalize(q + 1e-6) * sqrt(max(0., 1. - y * y)), y).xzy;
			vec3 o = vec3(0., R0, 0.); float b = R0 * d.y;
			float t0 = -b + sqrt(b * b + 2. * R0 * LO + LO * LO), t1 = -b + sqrt(b * b + 2. * R0 * HI + HI * HI);
			vec3 sum = vec3(0.); float T = 1., far = 0., wsum = 0.;
			t1 = min(t1, t0 + 14000.);
			const int N = 56; float s = (t1 - t0) / float(N), t = t0 + s * h12(gl_FragCoord.xy);
			float mu = dot(d, uCloudSun), ph = mix(hg(mu, .75), hg(mu, -.2), .45) + .035;
			vec3 amb = skyLut(vec3(0., 1., 0.)) * .55 + skyLut(normalize(vec3(-d.x, .25, -d.z))) * .55;
			for (int i = 0; i < N; i++) {
				if (T < .01 || t0 > 90000.) break;
				vec3 p = o + d * t; float h = (length(p) - R0 - LO) / (HI - LO);
				vec3 w = vec3(p.x, p.y - R0, p.z);
				float dn = density(w, h, true);
				if (dn > .001) {
					float od = 0., ls = 90.;
					vec3 lp = w;
					for (int k = 0; k < 6; k++) { lp += uCloudSun * ls; float lh = (lp.y - LO) / (HI - LO); if (lh < 1.) od += density(lp, lh, k < 2) * ls; ls *= 1.7; }
					od *= .028;
					// several bounces inside the cloud let more light through than one straight path
					float beer = exp(-od) + .45 * exp(-od * .28) + .2 * exp(-od * .08), powder = 1. - .75 * exp(-dn * 6.);
					vec3 S = uCloudCol * beer * ph * powder * 6. + amb * mix(.35, 1.1, h);
					S *= mix(1., .42, uDark * (1. - h * .4));
					float a = exp(-dn * .035 * s);
					sum += T * (1. - a) * S; far += T * (1. - a) * t; wsum += T * (1. - a); T *= a;
				}
				t += s;
			}
			// distant clouds sink into the haze
			float dist = wsum > 0. ? far / wsum : 0., f = 1. - exp(-dist * dist * 7e-10);
			vec3 hz = skyLut(normalize(vec3(d.x, max(d.y, .02), d.z)));
			sum = mix(sum, hz * (1. - T), f);
			gl_FragColor = vec4(sum, T);
		}`,
	});
	const skyFrag = env => /* glsl */`
		${SKY_LOOKUP}
		precision highp sampler3D;
		uniform sampler3D uNoise; uniform vec3 uSun, uMoon, uMoonL, uHighCol; uniform float uHaze, uNight, uTime, uGrey, uFlash, uMoonK, uHigh; uniform vec3 uSunDisk; varying vec3 vD;
		// cirrus: thin streaks about 9 km up, above the cumulus, that keep the colours of the sunset after the sun has gone down here (v2.37)
		vec4 cirrus(vec3 d) {
			if (d.y <= .005 || uHigh <= 0.) return vec4(0.);
			vec2 p = d.xz / (d.y + .03) * .3 + vec2(uTime * .0016, uTime * .0006);
			float n = texture(uNoise, vec3(p * vec2(.55, 2.2), .13)).a * .62 + texture(uNoise, vec3(p * vec2(1.3, 5.2), .61)).g * .38;
			float a = smoothstep(1. - uHigh, 1.18 - uHigh, n) * smoothstep(.005, .14, d.y) * .65;
			float mu = dot(d, uSun);
			return vec4(uHighCol * (.55 + 1.1 * pow(max(mu, 0.), 6.)) + skyLut(vec3(0., 1., 0.)) * .45, a);
		}
		float h13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
		vec3 starField(vec3 d, float px) {
			vec3 sum = vec3(0.);
			for (int k = 0; k < 2; k++) {
				float S = k == 0 ? 70. : 150.; vec3 p = d * S, c = floor(p); float r = h13(c + float(k) * 17.);
				if (r > (k == 0 ? .990 : .982)) {
					vec3 o = vec3(h13(c + 1.7), h13(c + 5.3), h13(c + 9.1)) * .6 + .2, sd = normalize(c + o);
					float a = acos(clamp(dot(sd, d), -1., 1.)), w = max(px * .62, .0005), m = pow(h13(c + 3.3), 9.) * 6. + .06;
					float tw = 1. + .35 * sin(uTime * (3. + 5. * r) + r * 900.) * (1. - d.y);
					sum += mix(vec3(1., .78, .55), vec3(.68, .8, 1.), h13(c + 7.7)) * m * tw * exp(-a * a / (w * w)) * min(1., .0012 / w);
				}
			}
			vec3 ax = normalize(vec3(.35, .55, -.75)); float b = dot(d, ax), band = exp(-b * b * 14.);
			float dust = texture(uNoise, d * .9).a * .6 + texture(uNoise, d * 2.3).a * .4;
			sum += band * vec3(.020, .021, .030) * smoothstep(.25, .75, dust) * (1. + 1.5 * texture(uNoise, d * 5.).a);
			return sum;
		}
		void main() {
			vec3 d = normalize(vD), c = skyLut(d);
			${env ? '' : /* glsl */`
			float px = length(fwidth(d));
			if (uNight > .01 && d.y > -.01) c += starField(d, px) * uNight * smoothstep(0., .22, d.y) * (1. - uGrey);
			// moon: a lit sphere with dark seas and craters
			float mr = .021, mc = dot(d, uMoon);
			if (mc > .99 && uNight > .01) {
				vec3 mx = normalize(cross(vec3(0., 1., 0.), uMoon)), my = cross(uMoon, mx); vec2 m = vec2(dot(d, mx), dot(d, my)) / mr; float r2 = dot(m, m);
				float edge = 1. - smoothstep(1. - 2. * px / mr, 1., sqrt(r2));
				if (r2 < 1.) {
					vec3 n = vec3(m, sqrt(1. - r2)); vec3 ml = uMoonL; // the sun's side: tonight's real phase
					float sea = texture(uNoise, n * .33 + .2).a, cr = texture(uNoise, n * 1.4).b, fi = texture(uNoise, n * 3.1).g;
					float alb = mix(.42, 1., smoothstep(.38, .62, sea)) * (.78 + .3 * cr) * (.9 + .2 * fi);
					float lit = smoothstep(-.03, .08, dot(n, ml)) * pow(max(0., dot(n, ml)), .6);
					c += (vec3(.72, .69, .63) * alb * lit + vec3(.02, .024, .03) * alb * (1. - lit) * (1. - uMoonK)) * edge * uNight; // the dark part lets the sky show; earthshine on it
				}
				c += vec3(.25, .28, .36) * uNight * (.3 + .7 * uMoonK) * (.16 * exp(-max(0., sqrt(r2) - 1.) * 1.6) + .03 * exp(-sqrt(r2) * .25) * smoothstep(.99, .996, mc));
			}
			// sun: darker towards its rim, like the real disc
			float a = acos(clamp(dot(d, uSun), -1., 1.)), sr = .0085;
			if (a < .2 && uSun.y > -.03) {
				float x = clamp(a / sr, 0., 1.), limb = 1. - .6 * (1. - sqrt(1. - x * x));
				float horizon = smoothstep(-.004, .002, d.y);
				c += uSunDisk * horizon * (limb * (1. - smoothstep(1. - 1.5 * px / sr, 1., a / sr)) * 70. + .8 * exp(-a * 60.) + .08 * exp(-a * 14.)) * (1. - uGrey * .97);
			}`}
			vec4 ci = cirrus(d); c = mix(c, ci.rgb, ci.a);
			vec4 k = cloudAt(d);
			c = c * k.a + k.rgb + vec3(.6, .7, 1.) * uFlash * .5 * (1. - k.a); // lightning lights up the clouds at once
			gl_FragColor = vec4(min(c, vec3(80.)), 1.);
		}`;
	const sunDisk = { value: new THREE.Color() };
	const mk = env => new THREE.ShaderMaterial({
		side: THREE.DoubleSide, depthWrite: false, uniforms: { ...U, uSunDisk: sunDisk }, fragmentShader: skyFrag(env),
		vertexShader: 'varying vec3 vD; void main(){ vD = transpose(mat3(viewMatrix)) * vec3((position.xy + vec2(projectionMatrix[2][0], projectionMatrix[2][1])) / vec2(projectionMatrix[0][0], projectionMatrix[1][1]), -1.); gl_Position = vec4(position.xy, 1., 1.); }', // one sheet at the far end: no edges, whichever way the camera looks
	});
	const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mk(false)); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 5; // after the city: hidden sky costs nothing
	const envMesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mk(true)); envMesh.frustumCulled = false;

	const draw = (mat, rt) => { const old = renderer.getRenderTarget(), ac = renderer.autoClear; renderer.autoClear = false; quad.material = mat; renderer.setRenderTarget(rt); quad.render(renderer); renderer.setRenderTarget(old); renderer.autoClear = ac; };
	let slot = 0, tile = -1, order = [], lutKey = '';
	const N = tiles * tiles; for (let i = 0; i < N; i++) order.push(i);
	order.sort((a, b) => ((a * 37) % N) - ((b * 37) % N));
	// A = shown before, B = shown next (cross-fading), third = being drawn
	function full(rt) { rt.scissorTest = false; draw(cloudMat, rt); }
	const cur = { cover: .4, dark: 0 };
	return {
		U, mesh, envMesh, lut,
		// state: sun & moon directions, night 0..1, grey 0..1 and cover of the weather. Returns true when the whole picture changed.
		update(dt, st) {
			U.uTime.value += dt; U.uCloudT.value += dt;
			const jump = tile < 0, k = jump ? 1 : 1 - Math.exp(-dt * .25);
			cur.cover += (st.cover - cur.cover) * k; cur.dark += (st.dark - cur.dark) * k;
			U.uCover.value = cur.cover; U.uDark.value = cur.dark;
			U.uSun.value.copy(st.sun); U.uMoon.value.copy(st.moon);
			if (st.phase) { U.uMoonK.value = st.phase.k; U.uMoonL.value.set(-Math.sin(st.phase.phi), .12, -Math.cos(st.phase.phi)).normalize(); }
			U.uHigh.value = Math.max(0, .4 - st.grey * .45);
			{ const el = st.sun.y, f = THREE.MathUtils.smoothstep(el, -.075, -.01), Th = sunTransmittance(Math.max(el + .055, .002), st.haze * .5), mo = .03 * (U.uMoonK.value) * st.night; U.uHighCol.value.setRGB(Th[0] * 3.2 * f + mo * .7, Th[1] * 3.2 * f + mo * .8, Th[2] * 3.2 * f + mo); } U.uNight.value = st.night; U.uGrey.value = st.grey; U.uHaze.value = st.haze; U.uFlash.value = st.flash;
			const T = sunTransmittance(st.sun.y, st.haze); sunDisk.value.setRGB(...T);
			const day = st.sun.y > -.06;
			U.uCloudSun.value.copy(day ? st.sun : st.moon); if (day) { U.uCloudSun.value.y = Math.max(.02, U.uCloudSun.value.y); U.uCloudSun.value.normalize(); }
			// clouds stand in the sun a little longer than the ground does
			const Tc = sunTransmittance(Math.max(st.sun.y + .04, 0), st.haze * .6), f = THREE.MathUtils.smoothstep(st.sun.y, -.07, .03);
			if (day) U.uCloudCol.value.setRGB(Tc[0] * 3.4 * f, Tc[1] * 3.4 * f, Tc[2] * 3.4 * f); else U.uCloudCol.value.setRGB(.10, .12, .17);
			const key = [st.sun.x, st.sun.y, st.grey, st.haze, st.night, st.flash].map(v => v.toFixed(3)).join();
			if (key !== lutKey) { lutKey = key; draw(lutMat, lut); }
			if (jump) { hold(); for (const c of clouds) full(c); tile = 0; slot = 0; return true; }
			if (!tile) hold();
			const next = clouds[(slot + 2) % 3], s = cloudSize / tiles, i = order[tile];
			next.scissorTest = true; next.scissor.set((i % tiles) * s, Math.floor(i / tiles) * s, s, s);
			draw(cloudMat, next);
			if (++tile >= N) { tile = 0; slot = (slot + 1) % 3; U.uCloudA.value = clouds[slot].texture; U.uCloudB.value = clouds[(slot + 1) % 3].texture; }
			U.uCloudMix.value = tile / N;
			return false;
		},
		jump() { tile = -1; },
		dispose() { lut.dispose(); lutHeld.dispose(); clouds.forEach(c => c.dispose()); noise.dispose(); lutMat.dispose(); cloudMat.dispose(); mesh.material.dispose(); envMesh.material.dispose(); quad.dispose(); },
	};
}
