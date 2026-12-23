// What feet, tyres, bullets and blasts do to water and soft ground: drops that fly and fall back, foam rings, a white column where a
// bullet or a blast hits the water, wheels throwing spray through puddles, and footprints in sand, snow and soil (and wet ones on dry
// pavement after walking out of the water). Drops, rings and prints are three draw calls; the processor only writes what is born.
import * as THREE from 'three';
import { noiseTex } from './boomfx.js';
import { WET } from './ultra/wet.js';

const R = Math.random;

// the same puddles the ultra streets draw (ultra/wet.js), so splashes happen where the water is seen
const fr = x => x - Math.floor(x);
function wh(x, y) { x = fr(x * .1031); y = fr(y * .1130); const d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return fr((x + y) * x); }
function wn(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (wh(i, j) * (1 - u) + wh(i + 1, j) * u) * (1 - v) + (wh(i, j + 1) * (1 - u) + wh(i + 1, j + 1) * u) * v; }
export function puddleAt(x, z, wet) { const n = wn(x * .16, z * .16) * .55 + wn(x * .47 + 7, z * .47 + 7) * .3 + wn(x * 1.9, z * 1.9) * .15, th = .8 + (.42 - .8) * wet; return Math.min(1, Math.max(0, (n - th) / .07)); }

// c: { scene, mobile, light() -> { dir, col, amb, night } (as boomfx.js), ground(x, z) -> 'water' | 'sand' | 'snow' | 'soil' | 'hard',
//      water(x, z, y) -> height of the water surface the point stands in, or null; puddle(x, z) -> 0..1,
//      street(x, z) -> height of a paved street there or null (for drawn puddles below ultra) }
export function createTreads(c) {
	const { scene, mobile } = c, NT = noiseTex(64), T = { value: 0 }, KD = { value: new THREE.Vector3(0, 1, 0) }, KC = { value: new THREE.Color(1, 1, 1) }, AM = { value: new THREE.Color(.5, .5, .5) };
	const quad = g => { g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
	const attrs = (g, N, spec) => Object.fromEntries(spec.map(([n, k]) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return [n, a]; }));
	const touch = (list, i) => { for (const a of list) { a.addUpdateRange(i * a.itemSize, a.itemSize); a.needsUpdate = true; } };
	const common = { T, KD, KC, AM };
	const lit = /* glsl */`uniform vec3 uKeyDir, uKeyCol, uAmb; vec3 lightUp() { return uAmb + uKeyCol * max(uKeyDir.y, 0.) * .6; }`;

	// ---- drops and spray. kind 0: a drop (falls, streaks along its path), 1: spray mist (slows, swells, drifts up)
	const DN = mobile ? 420 : 1100, dg = quad(new THREE.InstancedBufferGeometry()), DA = attrs(dg, DN, [['aP', 4], ['aV', 4], ['aS', 4]]), dl = Object.values(DA); dg.instanceCount = DN;
	for (let i = 0; i < DN; i++) { DA.aP.array[i * 4 + 3] = -1e4; DA.aV.array[i * 4 + 3] = 1; }
	const drops = new THREE.Mesh(dg, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
		uniforms: { uT: T, uKeyDir: KD, uKeyCol: KC, uAmb: AM },
		vertexShader: /* glsl */`
			attribute vec4 aP, aV, aS; uniform float uT; varying vec2 vQ; varying float vK, vKind, vA, vOp;
			void main() {
				float t = uT - aP.w, k = t / aV.w; vQ = position.xy; vK = k; vKind = aS.z; vA = 1.; vOp = aS.w;
				if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				vec3 p, v;
				if (aS.z < .5) { p = aP.xyz + aV.xyz * t + vec3(0., -4.9 * t * t, 0.); v = aV.xyz + vec3(0., -9.8 * t, 0.); if (p.y < aS.y) { gl_Position = vec4(0., 0., 2., 1.); return; } }
				else { p = aP.xyz + aV.xyz * (1. - exp(-2.5 * t)) / 2.5 + vec3(0., .25 * t, 0.); v = vec3(0.); }
				vec4 e = viewMatrix * vec4(p, 1.); vec2 sv = (viewMatrix * vec4(v, 0.)).xy;
				float r = aS.x * (aS.z < .5 ? 1. : .45 + .55 * sqrt(k)), sl = length(sv), st = aS.z < .5 ? min(sl * .03, .3) : 0.; // a fast drop is seen as a short thin line
				vec2 ax = sl > 1e-3 ? sv / sl : vec2(1., 0.), ay = vec2(-ax.y, ax.x);
				e.xy += ax * position.x * (r + st) + ay * position.y * r; vA = smoothstep(.15, .6, -e.z);
				gl_Position = projectionMatrix * e;
			}`,
		fragmentShader: lit + /* glsl */`
			varying vec2 vQ; varying float vK, vKind, vA, vOp;
			void main() {
				float r = length(vQ); if (r > 1.) discard;
				vec3 L = lightUp();
				if (vKind < .5) { float a = smoothstep(1., .25, r) * .55 * vA * (1. - smoothstep(.75, 1., vK)); vec3 col = vec3(.74, .82, .88) * L * (.75 + .6 * smoothstep(.55, 0., length(vQ - vec2(-.25, .35)))); gl_FragColor = vec4(col * a, a); }
				else { float a = smoothstep(1., 0., r) * smoothstep(1., .2, r) * .5 * vOp * (1. - vK) * smoothstep(0., .06, vK) * vA; gl_FragColor = vec4(vec3(.9, .94, .96) * L * a, a); }
			}`,
	}));
	drops.frustumCulled = false; drops.userData.skip = true; drops.renderOrder = 7; drops.visible = false; scene.add(drops);
	let di = 0, dLast = -1;
	function drop(x, y, z, vx, vy, vz, size, floor, life = 2, kind = 0, delay = 0, op = .55) { // op: how thick a mist puff is
		DA.aP.setXYZW(di, x, y, z, T.value + delay); DA.aV.setXYZW(di, vx, vy, vz, life); DA.aS.setXYZW(di, size, floor, kind, op); touch(dl, di);
		dLast = Math.max(dLast, T.value + delay + life); di = (di + 1) % DN; drops.visible = true;
	}

	// ---- foam rings on the water: a widening ring of broken white, with a patch of foam in the middle for a big splash
	const RN = mobile ? 40 : 90, rg = quad(new THREE.InstancedBufferGeometry()), RA = attrs(rg, RN, [['aR', 4], ['aQ', 4]]), rl = Object.values(RA); rg.instanceCount = RN;
	for (let i = 0; i < RN; i++) { RA.aR.array[i * 4 + 3] = -1e4; RA.aQ.array[i * 4 + 1] = 1; }
	const rings = new THREE.Mesh(rg, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
		uniforms: { uT: T, uN: { value: NT }, uKeyDir: KD, uKeyCol: KC, uAmb: AM },
		vertexShader: /* glsl */`
			attribute vec4 aR, aQ; uniform float uT; varying vec2 vQ; varying float vK, vS, vF, vR;
			void main() { float t = uT - aR.w, k = t / aQ.y; vK = k; vS = aQ.z; vF = aQ.w; vQ = position.xy;
				if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				vR = aQ.x * (.15 + .85 * (1. - (1. - k) * (1. - k)));
				gl_Position = projectionMatrix * viewMatrix * vec4(aR.xyz + vec3(position.x, 0., position.y) * vR * 1.15, 1.); }`,
		fragmentShader: lit + /* glsl */`
			uniform sampler2D uN; varying vec2 vQ; varying float vK, vS, vF, vR;
			void main() {
				float r = length(vQ) * 1.15, w = .07 + .2 * vK, n = texture2D(uN, vQ * (1. + vR * .3) + vF * 7.3).r;
				float ring = smoothstep(w, 0., abs(r - 1. + w)) * smoothstep(.25, .6, n + .25 - vK * .2);
				float foam = vS > 1. ? smoothstep(.75, .1, r) * smoothstep(.35, .75, n) * (1. - vK) : 0.;
				float a = max(ring * min(vS, 1.), foam * .8) * (1. - vK) * (1. - vK); if (a < .01) discard;
				gl_FragColor = vec4(vec3(.92, .96, .97) * lightUp(), a);
			}`,
	}));
	rings.frustumCulled = false; rings.userData.skip = true; rings.renderOrder = 3; rings.visible = false; scene.add(rings);
	let ri = 0, rLast = -1;
	function ring(x, y, z, r, life, strength, delay = 0) { RA.aR.setXYZW(ri, x, y + .025, z, T.value + delay); RA.aQ.setXYZW(ri, r, life, strength, R()); touch(rl, ri); rLast = Math.max(rLast, T.value + delay + life); ri = (ri + 1) % RN; rings.visible = true; }

	// ---- the crown: a thin wall of water thrown up round the spot, its rim breaking into fingers, then falling back in
	const SEG = 24, CN = mobile ? 16 : 32, cg = new THREE.InstancedBufferGeometry(), cv = [], ci = [];
	for (let j = 0; j <= 2; j++) for (let i = 0; i <= SEG; i++) cv.push(i / SEG * 6.2832, j / 2, 0);
	for (let j = 0; j < 2; j++) for (let i = 0; i < SEG; i++) { const a = j * (SEG + 1) + i, b = a + SEG + 1; ci.push(a, b, a + 1, a + 1, b, b + 1); }
	cg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(cv), 3)); cg.setIndex(ci);
	const CA = attrs(cg, CN, [['aC', 4], ['aD', 4]]), cl = Object.values(CA); cg.instanceCount = CN;
	for (let i = 0; i < CN; i++) { CA.aC.array[i * 4 + 3] = -1e4; CA.aD.array[i * 4 + 2] = 1; }
	const crowns = new THREE.Mesh(cg, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
		uniforms: { uT: T, uN: { value: NT }, uKeyDir: KD, uKeyCol: KC, uAmb: AM },
		vertexShader: /* glsl */`
			attribute vec4 aC, aD; uniform float uT; varying float vA, vV, vK, vSeed;
			void main() { float t = uT - aC.w, k = t / aD.z; vA = position.x; vV = position.y; vK = k; vSeed = aD.w;
				if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				float k1 = min(1., k * 1.3), h = aD.y * 4. * k1 * (1. - k1), r = aD.x * (.3 + .7 * (1. - (1. - k) * (1. - k))) * (1. + vV * (.25 + .5 * k));
				gl_Position = projectionMatrix * viewMatrix * vec4(aC.xyz + vec3(cos(vA) * r, vV * h, sin(vA) * r), 1.); }`,
		fragmentShader: lit + /* glsl */`
			uniform sampler2D uN; varying float vA, vV, vK, vSeed;
			void main() {
				float n = texture2D(uN, vec2(vA * .5 + vSeed * 7., vK * .25 + vSeed)).r, f = texture2D(uN, vec2(vA * 1.9 + vSeed * 3., .37)).g;
				float top = .45 + .5 * n + .35 * (f - .5) - vK * .25; if (vV > top) discard; // a ragged rim with fingers, sinking as it falls
				float rim = smoothstep(top - .3, top, vV), a = (.12 + .5 * rim) * (.6 + .5 * f) * (1. - vK) * smoothstep(0., .04, vK);
				gl_FragColor = vec4(vec3(.82, .88, .92) * lightUp() * (.75 + .5 * rim) * a, a);
			}`,
	}));
	crowns.frustumCulled = false; crowns.userData.skip = true; crowns.renderOrder = 7; crowns.visible = false; scene.add(crowns);
	let ci2 = 0, cLast = -1;
	function sheet(x, y, z, r, h, life) { CA.aC.setXYZW(ci2, x, y, z, T.value); CA.aD.setXYZW(ci2, r, h, life, R()); touch(cl, ci2); cLast = Math.max(cLast, T.value + life); ci2 = (ci2 + 1) % CN; crowns.visible = true; }

	// ---- footprints: a shoe sole pressed into the ground, darker inside and a little raised at the rim. kind 0 sand, 1 snow, 2 soil, 3 wet
	const PN = mobile ? 140 : 320, pg = quad(new THREE.InstancedBufferGeometry()), PA = attrs(pg, PN, [['aA', 4], ['aB', 4]]), pl = Object.values(PA); pg.instanceCount = PN;
	for (let i = 0; i < PN; i++) { PA.aB.array[i * 4] = -1e4; PA.aB.array[i * 4 + 3] = 1; }
	const prints = new THREE.Mesh(pg, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
		uniforms: { uT: T, uN: { value: NT }, uKeyDir: KD, uKeyCol: KC, uAmb: AM },
		vertexShader: /* glsl */`
			attribute vec4 aA, aB; uniform float uT; varying vec2 vQ; varying float vF, vKind, vSide, vSeed;
			void main() { float t = uT - aB.x, k = t / aB.w; vQ = position.xy; vKind = aB.y; vSide = aB.z; vSeed = fract(aA.x * 3.7 + aA.z * 1.3);
				vF = smoothstep(0., .08, t) * (1. - smoothstep(.6, 1., k)); if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				float s = sin(aA.w), c = cos(aA.w); vec2 l = vec2(position.x * .062, position.y * .145);
				gl_Position = projectionMatrix * viewMatrix * vec4(aA.xyz + vec3(l.x * c + l.y * s, 0., -l.x * s + l.y * c), 1.); }`,
		fragmentShader: lit + /* glsl */`
			uniform sampler2D uN; varying vec2 vQ; varying float vF, vKind, vSide, vSeed;
			float sole(vec2 p) { // < 0 inside: ball and toes in front, heel behind, a narrow waist between
				vec2 b = (p - vec2(.05 * vSide, .4)) / vec2(.82, .52), h = (p - vec2(-.03 * vSide, -.6)) / vec2(.66, .36), w = (p - vec2(.14 * vSide, -.1)) / vec2(.42, .5);
				return min(min(length(b) - 1., length(h) - 1.), length(w) - .85);
			}
			void main() {
				vec2 p = vQ * vec2(1.05, 1.02); float n = texture2D(uN, vQ * .6 + vSeed * 9.).g, d = sole(p) + (n - .5) * .25;
				float inside = smoothstep(.06, -.12, d), rim = smoothstep(.02, .14, d) * smoothstep(.42, .16, d);
				float tread = .85 + .15 * step(.5, fract(p.y * 4.5 + n * .4)); // lines of the sole
				vec3 L = lightUp(), cin, crim = vec3(.95, .87, .74) * L; float ain, arim = 0.;
				if (vKind < .5) { cin = vec3(.1, .07, .04) * L * tread; ain = inside * .42; arim = rim * .16; }
				else if (vKind < 1.5) { cin = vec3(.5, .58, .74) * L * tread; ain = inside * .6; arim = rim * .3; crim = vec3(1.); }
				else if (vKind < 2.5) { cin = vec3(.12, .1, .07) * L * tread; ain = inside * .4; }
				else { cin = vec3(0.); ain = inside * .5 * tread * clamp((vKind - 3.) / .9, .15, 1.); } // wet: fainter with every step as the soles dry
				float a = ain + arim * (1. - ain); vec4 o = vec4((cin * ain + crim * arim * (1. - ain)) / max(a, 1e-3), a);
				o.a *= vF; if (o.a < .01) discard; gl_FragColor = vec4(o.rgb, o.a);
			}`,
	}));
	prints.frustumCulled = false; prints.userData.skip = true; prints.renderOrder = 2; prints.visible = false; scene.add(prints);
	let pi = 0, pLast = -1;
	const LIFE = [45, 70, 35, 18];
	function print(x, y, z, yaw, side, kind) { PA.aA.setXYZW(pi, x, y + .012, z, yaw); PA.aB.setXYZW(pi, T.value, kind, side, LIFE[Math.floor(kind)] * (mobile ? .7 : 1)); touch(pl, pi); pLast = Math.max(pLast, T.value + LIFE[kind]); pi = (pi + 1) % PN; prints.visible = true; }

	// ---- puddles below ultra (ultra draws its own on the street materials): the same shapes, drawn on tiles of street round the camera
	const TS = 1.5, TN = mobile ? 220 : 480, tg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(TS, TS).rotateX(-Math.PI / 2)), TA = new THREE.InstancedBufferAttribute(new Float32Array(TN * 3), 3);
	tg.setAttribute('aW', TA); tg.instanceCount = 0;
	const PU = { uWet: { value: 0 }, uRainNow: { value: 0 }, uWTime: T, uSky: { value: new THREE.Color(.6, .7, .8) } };
	const pud = new THREE.Mesh(tg, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
		uniforms: { ...PU, uKeyDir: KD, uKeyCol: KC, uAmb: AM },
		vertexShader: `attribute vec3 aW; varying vec3 vW; void main() { vW = aW + position; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.); }`,
		fragmentShader: lit + WET + /* glsl */`
			uniform vec3 uSky; varying vec3 vW;
			void main() {
				float pd = puddleAt(vW.xz); if (pd < .02) discard;
				vec2 rp = ripples(vW.xz) * uRainNow; vec3 N = normalize(vec3(-rp.x * .35, 1., -rp.y * .35)), V = normalize(cameraPosition - vW);
				float fr = .03 + .97 * pow(1. - max(dot(V, N), 0.), 5.);
				vec3 sky = uSky * (1. + .25 * (N.x + N.z)), col = mix(vec3(.012, .014, .016) * lightUp(), sky, fr); // dark water that mirrors the sky at a glance
				gl_FragColor = vec4(col, pd * (.55 + .4 * fr));
			}`,
	}));
	pud.frustumCulled = false; pud.userData.skip = true; pud.renderOrder = 1; pud.visible = false; scene.add(pud);
	let tx = 1e9, tz = 1e9, tw = -1;
	function tiles(cx, cz, wet) { // the tiles of street round the camera that hold some water
		const RD = mobile ? 30 : 42, x0 = Math.floor((cx - RD) / TS) * TS, z0 = Math.floor((cz - RD) / TS) * TS, got = [];
		for (let x = x0; x < cx + RD; x += TS) for (let z = z0; z < cz + RD; z += TS) {
			const mx = x + TS / 2, mz = z + TS / 2, d = (mx - cx) ** 2 + (mz - cz) ** 2; if (d > RD * RD) continue;
			const y = c.street(mx, mz); if (y == null) continue;
			for (const [a, b] of [[0, 0], [TS, 0], [0, TS], [TS, TS], [TS / 2, TS / 2]]) if (puddleAt(x + a, z + b, wet) > .01) { got.push([d, mx, y, mz]); break; }
		}
		got.sort((a, b) => a[0] - b[0]); const n = Math.min(TN, got.length); // the nearest first
		for (let i = 0; i < n; i++) TA.setXYZ(i, got[i][1], got[i][2] + .03, got[i][3]);
		tg.instanceCount = n; TA.needsUpdate = true;
	}
	// wet: 0..1 how wet the streets are, rain: 0..1 falling now, cam: where the camera is; null to hide (ultra, inside)
	function puddles(cam, wet, rain, sky) {
		if (!cam || wet < .05) { pud.visible = false; return; }
		if (Math.abs(cam.x - tx) > 6 || Math.abs(cam.z - tz) > 6 || Math.abs(wet - tw) > .05) { tx = cam.x; tz = cam.z; tw = wet; tiles(cam.x, cam.z, wet); }
		PU.uWet.value = wet; PU.uRainNow.value = rain; if (sky) PU.uSky.value.copy(sky); pud.visible = tg.instanceCount > 0;
	}

	// ---- what makes the water move
	const q = mobile ? .55 : 1, ang = () => R() * 6.283, WS = 26; // steps of wet prints after leaving the water
	function crown(x, y, z, n, up, out, size = .01, life = 1.4) { // drops thrown up and out in a ring, falling back to the surface
		for (let k = 0; k < n * q; k++) { const a = ang(), s = out * (.4 + R() * .8); drop(x + Math.cos(a) * .08, y + .02, z + Math.sin(a) * .08, Math.cos(a) * s, up * (.5 + R() * .7), Math.sin(a) * s, size * (.6 + R() * .8), y - .05, life); }
	}
	function mist(x, y, z, n, size, up = .6, life = 1.4) { for (let k = 0; k < n * q; k++) { const a = ang(), s = R() * size; drop(x + Math.cos(a) * s * .3, y + R() * size * .5, z + Math.sin(a) * s * .3, Math.cos(a) * s, up * (.5 + R()), Math.sin(a) * s, size * (.6 + R() * .6), -1e3, life * (.7 + R() * .6), 1, 0, .2); } }
	const api = {
		puddleAt,
		// a foot comes down at x, z (y: where the sole is); side: 1 left, -1 right; speed in m/s; who: anything that may carry wet soles
		step(x, y, z, yaw, side, speed, who) {
			const run = Math.min(1, speed / 6), ws = c.water(x, z, y);
			if (ws != null) { // in the water: the foot throws up a thin wall of it and a spray of drops
				const deep = Math.min(1, (ws - y) / .5);
				sheet(x, ws, z, .1 + run * .12 + deep * .08, .07 + run * .15 + deep * .08, .45 + run * .15);
				crown(x, ws, z, 6 + run * 14 + deep * 6, 1.1 + run * 1.7 + deep, .4 + run, .008 + run * .005); ring(x, ws, z, .35 + run * .5 + deep * .3, 1 + run * .4, .5 + run * .3);
				if (who) who.wetSoles = WS; return 'water';
			}
			const pd = c.puddle(x, z);
			if (pd > .4) { sheet(x, y + .01, z, .08 + run * .07, .04 + run * .08, .38); crown(x, y + .01, z, 4 + run * 10, .8 + run * 1.3, .35 + run * .8, .007); ring(x, y, z, .22 + run * .3, .8, .45); if (who) who.wetSoles = Math.max(who.wetSoles || 0, WS * .7); return 'puddle'; }
			const k = c.ground(x, z);
			if (k === 'sand') print(x, y, z, yaw, side, 0); else if (k === 'snow') print(x, y, z, yaw, side, 1); else if (k === 'soil') print(x, y, z, yaw, side, 2);
			else if (who?.wetSoles > .5) { print(x, y, z, yaw, side, 3 + .9 * Math.min(1, who.wetSoles / (WS * .6))); who.wetSoles--; }
			if (k !== 'hard' && who?.wetSoles > 0) who.wetSoles -= 2; // grass and sand dry the soles quickly
			return k;
		},
		// a bullet into the water: a thin white jet, a crown, a ring; dir: the bullet's way
		bullet(x, y, z, dir) {
			const n = 10 + R() * 6, lean = .25;
			for (let k = 0; k < n * q; k++) drop(x + (R() - .5) * .04, y, z + (R() - .5) * .04, (R() - .5) * .4 - (dir?.x || 0) * lean, 3 + R() * 4.5, (R() - .5) * .4 - (dir?.z || 0) * lean, .009 + R() * .008, y - .05, 1.8);
			sheet(x, y, z, .12, .28, .55); crown(x, y, z, 12, 1.5, .9, .008); mist(x, y + .2, z, 1, .3, .5, .9); ring(x, y, z, .7, 1.4, .7); ring(x, y, z, .35, 1, .5, .12);
		},
		// a blast at or under the surface: a towering column of water and spray falling back, rings running out
		boom(x, y, z, r) {
			const k = Math.min(1, r / 12), H = 4 + r * 1.2, up = Math.sqrt(2 * 9.8 * H);
			for (let n = 0; n < (70 + 90 * k) * q; n++) { const a = ang(), s = R() * r * .3, u = up * (.35 + R() * .7); drop(x + Math.cos(a) * s * .3, y, z + Math.sin(a) * s * .3, Math.cos(a) * s, u, Math.sin(a) * s, .08 + R() * .22 * (1 + k), y - .05, 4.5, 0, R() * .15); } // the falling curtain
			for (let n = 0; n < (22 + 22 * k) * q; n++) { // the column: white spray standing from the surface up to its top, then sinking as it thins
				const a = ang(), h = Math.pow(R(), .7), s = r * (.06 + .1 * h);
				drop(x + Math.cos(a) * s, y + h * H * .8, z + Math.sin(a) * s, Math.cos(a) * r * .25, (1 - h) * 2 - h * 1.5, Math.sin(a) * r * .25, r * (.12 + R() * .1) * (.7 + h * .6), -1e3, 2.6 + R() * 2, 1, h * .45, .85);
			}
			for (let n = 0; n < 12 * q; n++) { const a = ang(); drop(x + Math.cos(a) * r * .2, y + .3, z + Math.sin(a) * r * .2, Math.cos(a) * r * 1.6, .5, Math.sin(a) * r * 1.6, r * (.15 + R() * .1), -1e3, 2.5 + R() * 1.5, 1, .2 + R() * .3, .6); } // the base surge rolling out low over the water
			sheet(x, y, z, r * .35, r * .9 + 2, 2.2); crown(x, y, z, 40, 4 + r * .4, 2 + r * .4, .04, 2.5);
			for (let n = 0; n < 3; n++) ring(x, y, z, r * (1.2 + n * .9), 2.6 + n, 1.6 - n * .3, n * .25);
		},
		// tyres through water or puddles: spray thrown back and out from the wheels. f: the car's forward (x, z), s: its right (x, z)
		wheels(x, y, z, fx, fz, sx, sz, speed, deep, amt = 1) {
			const k = Math.min(1, speed / 25), n = (3 + k * 10) * (deep ? 1.6 : 1) * amt;
			for (const side of [-1, 1]) for (let i = 0; i < n * q; i++) {
				const out = (1 + R() * 2.5) * (.4 + k), back = speed * (.15 + R() * .25);
				drop(x + sx * side, y + .05, z + sz * side, sx * side * out - fx * back, 1 + k * 3 * R() + (deep ? 1.5 : 0), sz * side * out - fz * back, .01 + R() * .012 * (1 + k), y - .1, 1.2);
			}
			if (k > .3 && amt > .6) mist(x - fx * .5, y + .3, z - fz * .5, deep ? 2 : 1, .6 + k * .8, .3, 1);
			if (deep) { ring(x, y, z, 1 + k * 1.5, 1.4, .5); if (R() < .5) for (const side of [-1, 1]) sheet(x + sx * side, y, z + sz * side, .25 + k * .3, .2 + k * .5, .5); }
		},
		update(dt) {
			T.value += dt; drops.visible = T.value < dLast; rings.visible = T.value < rLast; prints.visible = T.value < pLast; crowns.visible = T.value < cLast;
			if (drops.visible || rings.visible || prints.visible || crowns.visible) { const L = c.light(); KD.value.copy(L.dir); KC.value.copy(L.col); AM.value.copy(L.amb); }
		},
		// for swim.js: falling or jumping into the water (k 0..1), and the strokes of a swimmer or a wading body
		splash(x, y, z, k) { sheet(x, y, z, .3 + k * .7, .25 + k * 1.1, .6 + k * .4); crown(x, y, z, 14 + k * 30, 1.6 + k * 2.6, .7 + k * 1.3, .01 + k * .008); ring(x, y, z, 1.2 + k * 1.6, 1.1, .6); ring(x, y, z, .8 + k * .9, 1.6, .45, .1); if (k > .4) mist(x, y, z, 2, .5 + k * .5, .5, 1.1); },
		stroke(x, y, z, k) { ring(x, y, z, .7 + k * .7, 1.5, .22 + k * .16); if (k > .4) { crown(x, y, z, 3 + k * 6, 1 + k, .6, .008); sheet(x, y, z, .12 + k * .1, .06 + k * .1, .4); } },
		puddles,
		meshes: [drops, rings, prints, crowns, pud],
	};
	return api;
}
