// Explosions, fire and smoke, for every graphics setting. Each puff is a card that plays a film of a simulated gas fireball
// (assets/fx/, made by tools/bake-fireball.py): the film stores how solid, how hot and how lit from four sides the gas is, so the
// colour comes from the heat and the shading from the real sun. All puffs are one draw call; the processor moves and sorts them.
// On ultra they are drawn into a picture of their own (ultra/index.js), so haze behind them does not cover them and puddles mirror them.
import * as THREE from 'three';
import { assetUrl } from './offline.js';
import { letGo } from './blackbox.js';
import { LUT_UV } from './ultra/sky.js';

const R = Math.random, HAZE = new THREE.Color(.3, .29, .28), V3 = THREE.Vector3;
const FILM = 0, GLOW = 1, SHOCK = 2;
const empty = new THREE.DataTexture(new Uint8Array(4), 1, 1); empty.needsUpdate = true;
const tSheet = { value: empty }; let asked = false;
export function loadFilm(renderer, light) { // phones get a picture a quarter of the size
	if (asked) return; asked = true;
	new THREE.TextureLoader().load(assetUrl(`assets/fx/fireball${light ? '-s' : ''}.webp`), t => {
		t.flipY = false; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 1; if (light) letGo([t]);
		renderer.initTexture(t); tSheet.value = t;
	}, undefined, () => { asked = false; });
}

// ground(x, z): height of the ground. sky: { sun, fog } outside ultra; ultra: { U, SU }
export function createBoom({ light, ground, sky = null, ultra = null, fxLight, offshore = () => false }) {
	const N = light ? 230 : 460, g = new THREE.InstancedBufferGeometry(), own = {
		tSheet, uLampP: { value: new V3() }, uLampC: { value: new THREE.Color() },
	};
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
	const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
	const A = at('aP'), B = at('aF'), C = at('aC'), D = at('aG'); g.instanceCount = 0;
	const uniforms = ultra ? { ...own, uKeyDir: ultra.U.uKeyDir, uKeyCol: ultra.U.uKeyCol, uAmbUp: ultra.U.uAmbUp, tGrab: ultra.U.tGrab, uRes: ultra.U.uRes, uSkyLut: ultra.SU.uSkyLut, uFog: ultra.U.uFog, uOut: ultra.U.uOut, uRtNight: ultra.U.uRtNight }
		: { ...own, uKeyDir: { value: new V3(0, 1, 0) }, uKeyCol: { value: new THREE.Color() }, uAmbUp: { value: new THREE.Color() }, uFogC: { value: new THREE.Color() }, uFog: { value: 0 } };
	const mat = new THREE.ShaderMaterial({
		transparent: true, depthTest: !ultra, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
		uniforms, defines: ultra ? { DEEP: 1 } : {},
		// aP: place, half width | aF: moment of the film, how solid, turn, mirrored (kind + 1, sign) | aC: smoke colour, heat | aG: ground height
		vertexShader: /* glsl */`
			attribute vec4 aP, aF, aC, aG; uniform vec3 uKeyDir, uLampP, uLampC; varying vec2 vQ, vG; varying vec4 vF, vC; varying vec3 vL, vLamp, vAway; varying float vZ;
			void main() {
				vQ = position.xy; vF = aF; vC = aC; float c = cos(aF.z), s = sin(aF.z); vec2 o = mat2(c, s, -s, c) * position.xy * aP.w;
				vec4 v = viewMatrix * vec4(aP.xyz, 1.); vZ = -v.z; v.xy += o; gl_Position = projectionMatrix * v;
				vec3 l = (viewMatrix * vec4(uKeyDir, 0.)).xyz; l.xy = mat2(c, -s, s, c) * l.xy; l.x *= sign(aF.w); vL = l; // the sun as the film sees it
				vec3 d = uLampP - aP.xyz; vLamp = uLampC / (6. + dot(d, d));
				vec3 up = vec3(viewMatrix[1][0], viewMatrix[1][1], viewMatrix[1][2]);
				vG = vec2(aP.y + dot(up.xy, o) - aG.x, aP.w); vAway = aP.xyz - cameraPosition;
				#ifndef DEEP // stands a little towards the camera, so the things inside the ball do not cut it in half
				vec4 n = projectionMatrix * vec4(v.xy, min(v.z + aP.w * .5, -.15), 1.); gl_Position.z = n.z / n.w * gl_Position.w;
				#endif
			}`,
		fragmentShader: (ultra ? LUT_UV : '') + /* glsl */`
			uniform sampler2D tSheet; uniform vec3 uKeyCol, uAmbUp; uniform float uFog;
			#ifdef DEEP
			uniform sampler2D tGrab; uniform vec2 uRes; uniform float uOut, uRtNight;
			#else
			uniform vec3 uFogC;
			#endif
			varying vec2 vQ, vG; varying vec4 vF, vC; varying vec3 vL, vLamp, vAway; varying float vZ;
			vec2 cell(vec2 q, float f) { return (vec2(mod(f, 6.), floor(f / 6.)) + q) / vec2(6., 12.); }
			vec3 blaze(float x) { return vec3(1., .19, .022) * x * x * 5. + vec3(1., .52, .14) * pow(x, 5.) * 15.; } // gas from dull red to yellow-white
			void main() {
				float kind = abs(vF.w), al, soft = 1.; vec3 col;
				#ifdef DEEP
				float gz = texture2D(tGrab, gl_FragCoord.xy / uRes).r; soft = smoothstep(0., .35 * vG.y + .1, gz - vZ + vG.y * .5);
				#endif
				soft *= smoothstep(.25, 1.2, vZ);
				float r = length(vQ);
				if (kind > 1.5) {
					#ifdef DEEP
					soft *= .5;
					#endif
					if (r > 1.) discard;
					if (kind < 2.5) { float k = 1. - r; col = vC.rgb * (k * k * k + .6 * pow(k, 9.)) * vF.y * soft; gl_FragColor = vec4(col, 0.); return; }
					al = smoothstep(.72, .97, r) * smoothstep(1., .97, r) * vF.y * soft * smoothstep(0., .3, vG.x); gl_FragColor = vec4((uKeyCol * .2 + uAmbUp) * al, al); return;
				}
				vec2 q = vQ * .5 + .5; if (vF.w < 0.) q.x = 1. - q.x; q.y = 1. - q.y;
				float f = clamp(vF.x, 0., 35.), i = floor(f), m = f - i, j = min(i + 1., 35.); vec2 a = cell(q, i), b = cell(q, j), low = vec2(0., .5);
				vec3 s = mix(texture2D(tSheet, a).rgb, texture2D(tSheet, b).rgb, m), l = mix(texture2D(tSheet, a + low).rgb, texture2D(tSheet, b + low).rgb, m);
				al = s.r * vF.y * soft * smoothstep(0., .22, vG.x / vG.y + .06); if (al < .004) discard;
				vec3 L = vL * vL; float lit = (vL.y > 0. ? l.r : .12) * L.y + (vL.x > 0. ? l.g : l.b) * L.x + (vL.z > 0. ? s.b : .15) * L.z;
				col = vC.rgb * (uKeyCol * lit * 1.5 + uAmbUp * (.3 + l.r) + vLamp * (.25 + s.b));
				#ifdef DEEP
				vec3 far = min(vec3(1.1), .85 * skyLut(normalize(vec3(vAway.x, .03 * length(vAway.xz), vAway.z)))); col = mix(col, far, (1. - exp(-vZ * uFog)) * uOut);
				float eyes = mix(.62, .34, uRtNight); // ultra blooms more, and at night the eyes are used to the dark
				#else
				col = mix(col, uFogC, 1. - exp(-uFog * uFog * vZ * vZ)); float eyes = 1.;
				#endif
				gl_FragColor = vec4((col + blaze(s.g * vC.a) * eyes) * al, al);
			}`,
	});
	const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.visible = false; mesh.userData.skip = true; mesh.renderOrder = 6;
	let now = 0, lastBoom = -9;
	const live = [], spare = [], v = new V3(), p = new V3(), c = new THREE.Color(), k = light ? .55 : 1;
	// size: half width in metres at the end, from: share of it at birth, life: seconds, film: [first, last] moment, bend: below 1 plays fast first,
	// drag: how soon the first speed is lost, rise: metres per second upwards, hot: 0 for smoke, heat above 1 burns longer
	function puff(at, vel, o) {
		let q; if (live.length < N) q = spare.pop() || { p: new V3(), v: new V3(), c: new THREE.Color() };
		else { let n = -1, most = -1e9; for (let i = 0; i < N; i++) { const l = live[i], e = l.life === Infinity ? -1e9 : l.t / l.life; if (e > most) { most = e; n = i; } } if (n < 0) return { p: new V3(), c: new THREE.Color() }; q = live[n]; live[n] = live[N - 1]; live.pop(); } // full: the one nearest its end makes room
		q.p.copy(at); q.v.copy(vel); q.t = -(o.delay || 0); q.life = o.life; q.size = o.size; q.from = o.from ?? .5; q.f0 = o.film?.[0] ?? 0; q.f1 = o.film?.[1] ?? 35; q.bend = o.bend ?? .65; q.drag = o.drag ?? 2; q.rise = o.rise ?? .8;
		q.hot = o.hot ?? 0; q.a = o.a ?? 1; q.in = o.in ?? .01; q.out = o.out ?? .5; q.turn = o.turn ?? 0; q.spin = o.spin ?? 0; q.kind = o.kind ?? FILM; q.side = R() < .5 ? -1 : 1; q.c.set(o.col ?? 0x2e2a27); q.floor = ground(at.x, at.z); if (at.y < q.floor - .5) q.floor = at.y - 1; // under a bridge or in the subway
		live.push(q); return q;
	}
	const flat = up => v.set(R() - .5, 0, R() - .5).normalize().setY(up);
	return {
		mesh, puff,
		update(dt, camera) {
			now += dt;
			mesh.visible = live.length > 0; if (!live.length) return;
			const cp = camera.position;
			for (let i = live.length - 1; i >= 0; i--) {
				const q = live[i]; q.t += dt;
				if (q.t >= q.life) { spare.push(q); live[i] = live[live.length - 1]; live.pop(); continue; }
				if (q.t > 0) { const s = Math.exp(-q.drag * dt); q.p.addScaledVector(q.v, dt); q.v.multiplyScalar(s); q.p.y += q.rise * dt; const w = dt * q.t / q.life; q.p.x += .5 * w; q.p.z += .2 * w; q.turn += q.spin * dt; }
				q.d = q.kind === FILM ? q.p.distanceToSquared(cp) : -1;
			}
			live.sort((a, b) => b.d - a.d);
			let n = 0;
			for (const q of live) {
				if (q.t < 0) continue;
				const u = q.t / q.life, size = q.size * (q.from + (1 - q.from) * (1 - (1 - u) ** 3)), al = q.a * Math.min(1, q.t / q.in) * (u > q.out ? 1 - ((u - q.out) / (1 - q.out)) ** 1.5 : 1);
				A.setXYZW(n, q.p.x, q.p.y, q.p.z, size); B.setXYZW(n, q.f0 + (q.f1 - q.f0) * u ** q.bend, al, q.turn, (q.kind + 1) * q.side); C.setXYZW(n, q.c.r, q.c.g, q.c.b, q.hot); D.setX(n, q.floor); n++;
			}
			g.instanceCount = n; mesh.visible = n > 0;
			for (const a of [A, B, C, D]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * 4); a.needsUpdate = true; }
			own.uLampP.value.copy(fxLight.position); own.uLampC.value.copy(fxLight.color).multiplyScalar(fxLight.intensity * .5);
			if (sky) { // the same daylight as the rest of the scene
				uniforms.uKeyDir.value.copy(sky.sun.position).sub(sky.sun.target.position).normalize(); uniforms.uKeyCol.value.copy(sky.sun.color).multiplyScalar(sky.sun.intensity / Math.PI);
				uniforms.uFogC.value.copy(sky.fog().color); uniforms.uAmbUp.value.copy(sky.fog().color).multiplyScalar(.9); uniforms.uFog.value = sky.fog().density;
			}
		},
		smoke(at, hex, size, life) { v.set((R() - .5) * .8, .4, (R() - .5) * .8); puff(at, v, { size: size * 1.1 + .15, from: .3, life: life * 1.15, rise: .9, film: [25 + R() * 5, 35], col: hex, a: .42, in: .1, out: .2, turn: R() * 6.28, spin: (R() - .5) * .4 }).c.lerp(HAZE, .14); }, // even black smoke scatters some light, or it would look like a hole
		flame(at, size, life, vel) { puff(at, vel, { size: size * .8, from: .5, life: life * 1.6, rise: 1, drag: 2.5, film: [5 + R() * 4, 27], bend: .8, hot: 1.05, out: .5, turn: (R() - .5) * 1.4, spin: (R() - .5) }); },
		// r: how far the fire reaches, in metres
		boom(at, r) {
			const floor = ground(at.x, at.z), low = at.y - floor < r * .6 && at.y > floor - .5, sea = offshore(at.x, at.z), T = .75 + r * .06, one = (R() - .5) * .5, calm = now - lastBoom < .6 ? .3 : 1; lastBoom = now; // many in a row must not turn into a strobe light
			puff(at, v.set(0, 0, 0), { kind: GLOW, size: r * 3, from: .8, life: .13, rise: 0, col: 0xffcf90, a: 2.6 * calm, out: 0 });
			puff(p.copy(at).setY(at.y + r * .3), v, { kind: GLOW, size: r * 2.6, from: .8, life: .75 * T, rise: r * .4, col: 0xff7a26, a: .9, out: 0 });
			puff(at, v, { kind: SHOCK, size: r * 3.4, from: .1, life: .24, rise: 0, a: .3, out: 0 });
			for (let n = 0; n < 3; n++) puff(p.copy(at).add(flat(0).multiplyScalar(n ? r * .28 : 0)).setY(at.y + r * (n ? .1 + R() * .3 : .35)), flat(.6).multiplyScalar(n ? r * .7 : 0), { size: r * (n ? .95 : 1.35), from: .72, life: (2.5 + n * .35) * T * 1.6, rise: r * .13 + .5, drag: 3, film: [0, 35], bend: .5, hot: 1.12, out: .45, turn: one + (n ? (R() - .5) * 1.2 : 0), spin: (R() - .5) * .1 }); // the ball itself
			for (let n = 0; n < 8 * k; n++) puff(p.copy(at).setY(at.y + r * .1), flat(low ? .15 + R() * 1.1 : (R() - .5) * 2).multiplyScalar(r * (1.5 + R() * 1.5)), { size: r * (.42 + R() * .3), from: .45, life: (1.5 + R() * 1.4) * T * 1.4, rise: .6 + R(), drag: 4.2, delay: R() * .06, film: [0, 34], bend: .5, hot: 1 + R() * .25, out: .4, turn: (R() - .5) * 2, spin: (R() - .5) * .3 }); // tongues thrown outwards
			for (let n = 0; n < 11 * k; n++) puff(p.copy(at).add(flat(0).multiplyScalar(r * .3 * R())).setY(at.y + r * (.3 + R() * .5)), v.set((R() - .5) * r * .2, r * (.15 + R() * .35), (R() - .5) * r * .2), { size: r * (.75 + R() * .5), from: .5, life: 5 + R() * 4 + r * .1, rise: .8 + R() * 1.1, drag: 1.2, delay: (.55 + n * .1 / k) * T, film: [22 + R() * 6, 35], hot: .8, in: .7, out: .25, a: .62, col: 0x3a3532, turn: (R() - .5) * 2, spin: (R() - .5) * .15 }); // black column
			if (low && !sea) for (let n = 0, M = 18 * k | 0; n < M; n++) { const a = (n + R() * .8) / M * 6.283; puff(p.set(at.x + Math.cos(a) * r * .3, floor + r * .1, at.z + Math.sin(a) * r * .3), v.set(Math.cos(a) * r * (3 + R() * 1.6), .3 + R(), Math.sin(a) * r * (3 + R() * 1.6)), { size: r * (.34 + R() * .22), from: .3, life: 2 + R() * 2.2, rise: .3, drag: 3.4, film: [20 + R() * 8, 35], col: 0x6f6455, a: .55, in: .05, out: .15, turn: R() * 6.28, spin: (R() - .5) * .6 }); } // a ring of dust; over water treads.js throws up a column instead
		},
		dispose() { g.dispose(); mat.dispose(); },
	};
}
