// Ultra sea: rolling waves on a grid that follows the camera, sand showing through the shallows, foam at the shore and on
// the crests, and a surface that mirrors the sky, the clouds and (with traced rays) the city.
import { BOX2, SEAM, LAKES, coast } from '../land2.js';
import * as THREE from 'three';
import { NORTH, SOUTH, BEACH, ISLE, LAKE } from '../land.js';
import { SKY_LOOKUP } from './sky.js';
import { traceGLSL } from './bvh.js';
import { WET } from './wet.js';
import { S as SEOUL, terrain } from '../seoulland.js';

const f1 = v => v.toFixed(1), rect = R => `box(p, vec4(${[R.x0 - BEACH, R.z0 - BEACH, R.x1 + BEACH, R.z1 + BEACH].map(f1).join()}))`;
const WAVES = /* glsl */`
uniform float uSeaT, uSwell; uniform vec4 uCalm; // uCalm: around a low camera the waves stay small, so a swimmer's head and a boat stay above them
// direction, wave length, height
const vec4 W0 = vec4(.80, .60, 31., .34), W1 = vec4(-.35, .94, 19., .20), W2 = vec4(.97, -.24, 11., .12), W3 = vec4(.20, .98, 6.3, .065), W4 = vec4(-.86, -.51, 3.7, .035);
float box(vec2 p, vec4 r) { vec2 q = abs(p - (r.xy + r.zw) * .5) - (r.zw - r.xy) * .5; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
// metres from the sand of either bank and of the islet; the lake lies inside the northern one
uniform sampler2D uCoast; // the same for the continent, measured from its real outline
uniform sampler2D uHan; uniform float uSeoul; // and for the rivers of Seoul, from the depth of their beds
const vec4 SB = vec4(${[SEOUL.x0, SEOUL.z0, SEOUL.x1, SEOUL.z1].map(f1).join()});
float shoreAt(vec2 p) {
	if (uSeoul > .5 && p.y < SB.w + 40.) { if (p.x > SB.x && p.x < SB.z && p.y > SB.y && p.y < SB.w) return texture2D(uHan, (p - SB.xy) / (SB.zw - SB.xy)).r; vec2 q = max(SB.xy - p, p - SB.zw); if (p.y < SB.w || p.x < -120. && p.x > SB.x) return 24. + max(q.x, max(-(p.y - SB.y), 0.)); }
	if (p.y > ${f1(SEAM)}) { vec2 q = (p - vec2(${f1(BOX2.x0)}, ${f1(BOX2.z0)})) / vec2(${f1(BOX2.x1 - BOX2.x0)}, ${f1(BOX2.z1 - BOX2.z0)}); float far = length(max(abs(q - .5) - .498, 0.) * vec2(${f1(BOX2.x1 - BOX2.x0)}, ${f1(BOX2.z1 - BOX2.z0)})); return texture2D(uCoast, clamp(q, .002, .998)).r + far; }
	float land = min(min(${rect(NORTH)}, ${rect(SOUTH)}), distance(p, vec2(${f1(ISLE.x)}, ${f1(ISLE.z)})) - 42.);
	return max(land, (1.3 - length((p - vec2(${f1(LAKE.x)}, ${f1(LAKE.z)})) / vec2(${f1(LAKE.rx)}, ${f1(LAKE.rz)}))) * 40.);
}
vec3 wave1(vec4 w, vec2 p, float amp) { float k = 6.28318 / w.z, a = k * dot(w.xy, p) - sqrt(9.81 * k) * uSeaT, s = sin(a), h = exp(s - 1.) ; return vec3(h, w.xy * k * cos(a) * h) * w.w * amp * 1.7; }
// height and slope
vec3 waves(vec2 p, float sh) {
	float a = uSwell * mix(.18, 1., smoothstep(45., 150., sh)); a *= mix(1., mix(.25, 1., smoothstep(4., 30., distance(p, uCalm.xy))), uCalm.z);
	return wave1(W0, p, a) + wave1(W1, p, a) + wave1(W2, p, a) + wave1(W3, p, a) + wave1(W4, p, a) - vec3(.602 * a, 0., 0.); // measured from the middle
}
`;
function coastMap() {
	const n = 512, a = new Uint16Array(n * n), H = THREE.DataUtils.toHalfFloat;
	for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const x = BOX2.x0 + (i + .5) / n * (BOX2.x1 - BOX2.x0), z = BOX2.z0 + (j + .5) / n * (BOX2.z1 - BOX2.z0); let v = 24 - coast(x, z); if (v < 0) for (const l of LAKES) v = Math.max(v, (1.12 - Math.hypot((x - l.x) / l.rx, (z - l.z) / l.rz)) * Math.min(l.rx, l.rz) * .8); a[j * n + i] = H(Math.max(-500, Math.min(900, v))); }
	const t = new THREE.DataTexture(a, n, n, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
function hanMap() {
	const w = 1024, h = 1024, on = SEOUL.ready, a = new Uint16Array(on ? w * h : 1), H = THREE.DataUtils.toHalfFloat, dx = (SEOUL.x1 - SEOUL.x0) / w, dz = (SEOUL.z1 - SEOUL.z0) / h;
	if (on) for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = SEOUL.x0 + (i + .5) * dx, z = SEOUL.z0 + (j + .5) * dz, g = Math.min(terrain(x, z), terrain(x + dx / 2, z), terrain(x, z + dz / 2), terrain(x - dx / 2, z), terrain(x, z - dz / 2)); a[j * w + i] = H(Math.max(-60, (-.13 - g) / .157 + 9)); } // the water reaches a little under the bank
	const t = new THREE.DataTexture(a, on ? w : 1, on ? h : 1, THREE.RedFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
export function createSea(U, SU, normals, light) {
	const rings = light ? 90 : 170, seg = light ? 120 : 240, pos = [], idx = [];
	for (let i = 0; i <= rings; i++) { const r = i ? .6 * Math.pow(4200 / .6, i / rings) : 0; for (let j = 0; j <= seg; j++) { const a = j / seg * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } }
	for (let i = 0; i < rings; i++) for (let j = 0; j < seg; j++) { const a = i * (seg + 1) + j, b = a + seg + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
	const own = { uSeaT: { value: 0 }, uSwell: { value: 1 }, uWaveN: { value: normals }, uCalm: { value: new THREE.Vector4() }, uCoast: { value: coastMap() }, uHan: { value: hanMap() }, uSeoul: { value: SEOUL.ready ? 1 : 0 } };
	const take = (from, k) => Object.fromEntries(k.split(' ').map(n => [n, from[n]]));
	const mat = new THREE.ShaderMaterial({
		uniforms: { ...own, ...take(SU, 'uSkyLut uCloudA uCloudB uCloudMix'), ...take(U, 'uWet uRainNow uWTime uNodes uTris uKeyDir uKeyCol uAmbUp uAmbLow uRtNight uRT') },
		vertexShader: WAVES + /* glsl */`
			varying vec3 vW; varying float vH;
			void main() {
				vec3 p = position + vec3(cameraPosition.x, 0., cameraPosition.z); float sh = shoreAt(p.xz), d = length(position.xz);
				vec3 w = waves(p.xz, sh); vH = w.x + .6 * uSwell * mix(.18, 1., smoothstep(45., 150., sh)); p.y = -.47 + w.x * (1. - smoothstep(500., 1500., d));
				if (sh < .5) p.y = -1.6; // under the island
				vW = p; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.);
			}`,
		fragmentShader: WAVES + WET + SKY_LOOKUP + traceGLSL(!light) + /* glsl */`
			uniform sampler2D uWaveN; uniform float uRT; varying vec3 vW; varying float vH;
			vec2 nmap(vec2 uv) { return texture2D(uWaveN, uv).xy * 2. - 1.; }
			void main() {
				float sh = shoreAt(vW.xz); if (sh < .3) discard;
				vec3 to = cameraPosition - vW; float dist = length(to); vec3 V = to / dist;
				vec3 w = waves(vW.xz, sh); float t = uSeaT;
				vec2 s = w.yz * (1. - smoothstep(400., 1800., dist) * .7);
				vec2 dn = nmap(vW.xz * .043 + t * vec2(.011, .007)) * .5 + nmap(vW.xz * .13 - t * vec2(.017, .012)) * .32 + nmap(vW.xz * .41 + t * vec2(-.03, .037)) * .2 * (1. - smoothstep(20., 90., dist));
				s += dn * .46 * mix(.6, 1.15, clamp(uSwell - .5, 0., 1.)) * (1. - smoothstep(150., 2500., dist) * .75);
				if (uRainNow > .01 && dist < 40.) s += ripples(vW.xz) * .10 * uRainNow;
				vec3 N = normalize(vec3(-s.x, 1., -s.y)); float nv = max(dot(N, V), .02), F = .02 + .98 * pow(1. - nv, 5.); F *= mix(1., .72, smoothstep(100., 1500., dist)); // far waves hide their own backs
				// what comes up from below: sand in the shallows, then turquoise, then dark blue
				float depth = max(0., (sh - 2.6) * .20) + max(0., sh - 14.) * .12;
				vec3 lit = uKeyCol * max(uKeyDir.y, 0.) * .3183 + uAmbUp;
				vec3 ab = exp(-depth * vec3(1.1, .34, .27) * (1. + .6 / max(V.y, .25)));
				float ca = pow(max(0., 1. - abs(nmap(vW.xz * .11 + t * .02).x + nmap(vW.zx * .13 - t * .018).y)), 6.); // light dancing on the sand
				vec3 body = mix(vec3(.008, .040, .058), vec3(.50, .44, .32) * (.8 + .55 * ca * step(.02, uKeyDir.y)), ab) * lit;
				body += vec3(.02, .16, .15) * uKeyCol * .10 * smoothstep(.1, .75, vH) * (.35 + pow(max(0., dot(-V, normalize(vec3(uKeyDir.x, .1, uKeyDir.z)))), 3.)); // sun through the crests
				vec3 R = reflect(-V, N); R.y = abs(R.y) + .01; R = normalize(R);
				vec3 sky = skyLut(R); vec4 k = cloudAt(R); sky = sky * k.a + k.rgb;
				if (uRT > .5 && sh < 260. && dist < 700. && F > .03) { float th; int tri = traceCity(vW + N * .05, R, 500., false, th); if (tri >= 0) sky = mix(sky, shadeCity(tri, vW, R, th), exp(-th * .0012)); }
				vec3 c = mix(body, sky, F);
				float ex = mix(700., 140., smoothstep(20., 900., dist)), sp = pow(max(0., dot(R, uKeyDir)), ex);
				c += uKeyCol * min(sp * ex * .020, 9.) * (.1 + F);
				// foam: thin lines running up the beach, lace behind them, white caps in strong wind
				float n1 = wn(vW.xz * .5 + t * .1), n2 = wn(vW.xz * 2.3 - t * .15), lace = smoothstep(.35, .75, wn(vW.xz * 5. + n1 * 3.) * .6 + n2 * .5);
				float ph = sh * .55 + t * .55 + n1 * 2.2, run = pow(max(0., .5 + .5 * sin(ph)), 14.) * (1. - smoothstep(6., 22., sh)) * smoothstep(3., 5., sh);
				float edge = 1. - smoothstep(3.3, 5.2 + 1.3 * sin(t * .55 + n1 * 3.), sh);
				float cap = smoothstep(.62, .95, vH / max(.2, uSwell) * .95 + dn.x * .25) * smoothstep(.75, 1.5, uSwell) * smoothstep(20., 60., sh);
				float foam = clamp(edge * (.45 + .55 * lace) + run * (.35 + .65 * lace) + cap * lace * .9, 0., 1.) * (1. - smoothstep(500., 1200., dist));
				c = mix(c, vec3(.86, .9, .92) * lit, foam * .92);
				gl_FragColor = vec4(c, 1.);
			}`,
	});
	const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 4; // after the city, so covered water costs nothing
	return {
		mesh,
		update(cam, dt, wx, show) { mesh.visible = show; own.uSeaT.value += dt; own.uCalm.value.set(cam.position.x, cam.position.z, 1 - THREE.MathUtils.smoothstep(cam.position.y, 4, 9), 0); const want = .75 + .25 * Math.min(1, wx.rain) + (wx.rain > 1 ? 1 : 0) + Math.max(0, wx.wind - .4) * .8; own.uSwell.value += (want - own.uSwell.value) * Math.min(1, dt * .2); },
		swell(v) { own.uSwell.value = v; },
		dispose() { g.dispose(); mat.dispose(); },
	};
}
