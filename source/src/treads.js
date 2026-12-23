// What feet, tyres, bullets and blasts do to water and soft ground: drops that fly and fall back, foam rings, a white column where a
// bullet or a blast hits the water, wheels throwing spray through puddles, and footprints in sand, snow and soil (and wet ones on dry
// pavement after walking out of the water). Drops, rings and prints are three draw calls; the processor only writes what is born.
import * as THREE from 'three';
import { noiseTex } from './boomfx.js';

const R = Math.random;

// the same puddles the ultra streets draw (ultra/wet.js), so splashes happen where the water is seen
const fr = x => x - Math.floor(x);
function wh(x, y) { x = fr(x * .1031); y = fr(y * .1130); const d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return fr((x + y) * x); }
function wn(x, y) { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (wh(i, j) * (1 - u) + wh(i + 1, j) * u) * (1 - v) + (wh(i, j + 1) * (1 - u) + wh(i + 1, j + 1) * u) * v; }
export function puddleAt(x, z, wet) { const n = wn(x * .16, z * .16) * .55 + wn(x * .47 + 7, z * .47 + 7) * .3 + wn(x * 1.9, z * 1.9) * .15, th = .8 + (.42 - .8) * wet; return Math.min(1, Math.max(0, (n - th) / .07)); }

// c: { scene, mobile, light() -> { dir, col, amb, night } (as boomfx.js), ground(x, z) -> 'water' | 'sand' | 'snow' | 'soil' | 'hard',
//      water(x, z, y) -> height of the water surface the point stands in, or null; puddle(x, z) -> 0..1 }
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
				float r = aS.x * (aS.z < .5 ? 1. : .45 + .55 * sqrt(k)), sl = length(sv), st = aS.z < .5 ? min(sl * .022, .35) : 0.; // a falling drop is seen as a short line
				vec2 ax = sl > 1e-3 ? sv / sl : vec2(1., 0.), ay = vec2(-ax.y, ax.x);
				e.xy += ax * position.x * (r + st) + ay * position.y * r; vA = smoothstep(.15, .6, -e.z);
				gl_Position = projectionMatrix * e;
			}`,
		fragmentShader: lit + /* glsl */`
			varying vec2 vQ; varying float vK, vKind, vA, vOp;
			void main() {
				float r = length(vQ); if (r > 1.) discard;
				vec3 L = lightUp();
				if (vKind < .5) { float a = smoothstep(1., .45, r) * .8 * vA; vec3 col = vec3(.78, .86, .9) * L * (.8 + .5 * smoothstep(.5, 0., length(vQ - vec2(-.2, .3)))); gl_FragColor = vec4(col * a, a); }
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
				else { cin = vec3(0.); ain = inside * .38 * tread; }
				float a = ain + arim * (1. - ain); vec4 o = vec4((cin * ain + crim * arim * (1. - ain)) / max(a, 1e-3), a);
				o.a *= vF; if (o.a < .01) discard; gl_FragColor = vec4(o.rgb, o.a);
			}`,
	}));
	prints.frustumCulled = false; prints.userData.skip = true; prints.renderOrder = 2; prints.visible = false; scene.add(prints);
	let pi = 0, pLast = -1;
	const LIFE = [45, 70, 35, 14];
	function print(x, y, z, yaw, side, kind) { PA.aA.setXYZW(pi, x, y + .012, z, yaw); PA.aB.setXYZW(pi, T.value, kind, side, LIFE[kind] * (mobile ? .7 : 1)); touch(pl, pi); pLast = Math.max(pLast, T.value + LIFE[kind]); pi = (pi + 1) % PN; prints.visible = true; }

	// ---- what makes the water move
	const q = mobile ? .55 : 1, ang = () => R() * 6.283;
	function crown(x, y, z, n, up, out, size = .022, life = 1.6) { // drops thrown up and out in a ring, falling back to the surface
		for (let k = 0; k < n * q; k++) { const a = ang(), s = out * (.4 + R() * .8); drop(x + Math.cos(a) * .08, y + .02, z + Math.sin(a) * .08, Math.cos(a) * s, up * (.5 + R() * .7), Math.sin(a) * s, size * (.6 + R() * .8), y - .05, life); }
	}
	function mist(x, y, z, n, size, up = .6, life = 1.4) { for (let k = 0; k < n * q; k++) { const a = ang(), s = R() * size; drop(x + Math.cos(a) * s * .3, y + R() * size * .5, z + Math.sin(a) * s * .3, Math.cos(a) * s, up * (.5 + R()), Math.sin(a) * s, size * (.6 + R() * .6), -1e3, life * (.7 + R() * .6), 1, 0, .3); } }
	const api = {
		puddleAt,
		// a foot comes down at x, z (y: where the sole is); side: 1 left, -1 right; speed in m/s; who: anything that may carry wet soles
		step(x, y, z, yaw, side, speed, who) {
			const run = Math.min(1, speed / 6), ws = c.water(x, z, y);
			if (ws != null) { // in the water: the foot throws it up and out
				const deep = Math.min(1, (ws - y) / .5);
				crown(x, ws, z, 5 + run * 12 + deep * 6, 1.4 + run * 2 + deep, .5 + run * 1.2, .02 + run * .012); ring(x, ws, z, .35 + run * .5 + deep * .3, 1 + run * .4, .55 + run * .3);
				if (run > .5) mist(x, ws, z, 2, .3 + run * .2, .4, 1);
				if (who) who.wetSoles = 8; return 'water';
			}
			const pd = c.puddle(x, z);
			if (pd > .4) { crown(x, y, z, 3 + run * 9, 1 + run * 1.6, .4 + run * .9, .018); ring(x, y, z, .25 + run * .35, .8, .5); if (who) who.wetSoles = 6; return 'puddle'; }
			const k = c.ground(x, z);
			if (k === 'sand') print(x, y, z, yaw, side, 0); else if (k === 'snow') print(x, y, z, yaw, side, 1); else if (k === 'soil') print(x, y, z, yaw, side, 2);
			else if (who?.wetSoles > 0) { print(x, y, z, yaw, side, 3); who.wetSoles--; }
			if (k !== 'hard' && who?.wetSoles > 0) who.wetSoles--;
			return k;
		},
		// a bullet into the water: a thin white jet, a crown, a ring; dir: the bullet's way
		bullet(x, y, z, dir) {
			const n = 10 + R() * 6, lean = .25;
			for (let k = 0; k < n * q; k++) drop(x + (R() - .5) * .06, y, z + (R() - .5) * .06, (R() - .5) * .5 - (dir?.x || 0) * lean, 3.5 + R() * 4, (R() - .5) * .5 - (dir?.z || 0) * lean, .02 + R() * .02, y - .05, 1.8);
			crown(x, y, z, 12, 1.6, 1, .02); mist(x, y + .2, z, 2, .35, .5, 1.1); ring(x, y, z, .7, 1.4, .7); ring(x, y, z, .35, 1, .5, .12);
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
			crown(x, y, z, 40, 4 + r * .4, 2 + r * .4, .05, 2.5);
			for (let n = 0; n < 3; n++) ring(x, y, z, r * (1.2 + n * .9), 2.6 + n, 1.6 - n * .3, n * .25);
		},
		// tyres through water or puddles: spray thrown back and out from the wheels. f: the car's forward (x, z), s: its right (x, z)
		wheels(x, y, z, fx, fz, sx, sz, speed, deep, amt = 1) {
			const k = Math.min(1, speed / 25), n = (3 + k * 10) * (deep ? 1.6 : 1) * amt;
			for (const side of [-1, 1]) for (let i = 0; i < n * q; i++) {
				const out = (1 + R() * 2.5) * (.4 + k), back = speed * (.15 + R() * .25);
				drop(x + sx * side, y + .05, z + sz * side, sx * side * out - fx * back, 1 + k * 3 * R() + (deep ? 1.5 : 0), sz * side * out - fz * back, .02 + R() * .025 * (1 + k), y - .1, 1.2);
			}
			if (k > .3 && amt > .6) mist(x - fx * .5, y + .3, z - fz * .5, deep ? 2 : 1, .6 + k * .8, .3, 1);
			if (deep) ring(x, y, z, 1 + k * 1.5, 1.4, .5);
		},
		update(dt) {
			T.value += dt; drops.visible = T.value < dLast; rings.visible = T.value < rLast; prints.visible = T.value < pLast;
			if (drops.visible || rings.visible || prints.visible) { const L = c.light(); KD.value.copy(L.dir); KC.value.copy(L.col); AM.value.copy(L.amb); }
		},
		meshes: [drops, rings, prints],
	};
	return api;
}
