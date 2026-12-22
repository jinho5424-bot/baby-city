// Ultra fire and smoke: every puff is a ball of noise that glows by its temperature and is lit by the sun as it cools to soot.
// They are drawn into a picture of their own (see index.js), so haze behind them does not cover them and puddles can mirror them.
// All puffs are one draw call and move on the graphics chip; the processor only writes a new one when it is born.
import * as THREE from 'three';
import { LUT_UV } from './sky.js';

export function createFire(U, SU, light) {
	const N = light ? 260 : 700, g = new THREE.InstancedBufferGeometry(), R = Math.random;
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
	const at = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
	const A = at('aP'), B = at('aV'), C = at('aS'), D = at('aC'); g.instanceCount = N;
	for (let i = 0; i < N; i++) A.array[i * 4 + 3] = -1e4;
	const T = { value: 0 };
	const mat = new THREE.ShaderMaterial({
		transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
		uniforms: { uT: T, uNoise: SU.uNoise, uKeyDir: U.uKeyDir, uKeyCol: U.uKeyCol, uAmbUp: U.uAmbUp, tGrab: U.tGrab, uRes: U.uRes, uSkyLut: SU.uSkyLut, uFog: U.uFog, uOut: U.uOut, uRtNight: U.uRtNight },
		vertexShader: /* glsl */`
			attribute vec4 aP, aV, aS, aC; uniform float uT; varying vec2 vQ; varying vec4 vS; varying vec3 vC, vRt, vUp, vFw; varying float vK, vZ, vR;
			void main() {
				float t = uT - aP.w, k = t / aV.w; vK = k; vQ = position.xy; vS = aS; vC = aC.rgb;
				if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				float drag = aC.w; vec3 p = aP.xyz + aV.xyz * (1. - exp(-drag * t)) / drag; p.y += aS.w * t; p.xz += vec2(.35, .15) * t * k;
				float r = aS.x * mix(aS.y, 1., 1. - pow(1. - k, 3.)); vR = r; p.y = max(p.y, r * .25);
				vRt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vFw = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
				vec4 v = viewMatrix * vec4(p, 1.); vZ = -v.z; v.xy += position.xy * r * 1.25; gl_Position = projectionMatrix * v;
			}`,
		fragmentShader: LUT_UV + /* glsl */`
			precision highp sampler3D; uniform sampler3D uNoise; uniform float uT; uniform vec3 uKeyDir, uKeyCol, uAmbUp; uniform sampler2D tGrab; uniform vec2 uRes; uniform float uFog, uOut, uRtNight;
			varying vec2 vQ; varying vec4 vS; varying vec3 vC, vRt, vUp, vFw; varying float vK, vZ, vR;
			vec3 glow(float x) { x = max(x, 0.); return vec3(1., .36, .07) * x * x * 5. + vec3(1., .75, .32) * pow(x, 5.) * 9.; }
			void main() {
				vec2 q = vQ * 1.25; float r2 = dot(q, q); if (r2 > 1.56) discard;
				vec3 n = vec3(q, sqrt(max(0., 1. - min(r2, 1.)))), w = vRt * n.x + vUp * n.y + vFw * n.z;
				vec3 s = w * .17 + vS.z * 7.13; s.y -= vK * .22;
				float a = texture(uNoise, s).r, b = texture(uNoise, s * 2.7 + a * .12).g, c = texture(uNoise, s * 6.1).b, px = fwidth(q.x);
				b = mix(b, .5, smoothstep(.2, .6, px * 3.7)); c = mix(c, .5, smoothstep(.12, .4, px * 16.6)); // detail finer than a pixel would only sparkle
				float d = a * .64 + b * .28 + c * .08;
				float r = sqrt(r2), dens = smoothstep(0., .55, 1.05 - r - (1. - d) * mix(.5, .8, vK));
				if (dens < .003) discard;
				float heat = vC.r > 1.5 ? (vC.r - 1.) * pow(max(0., 1. - vK * vC.g), 1.6) : 0.; // red above one marks a burning puff
				float tmp = heat * (.45 + d * 1.1) - r * .35 * step(.001, heat);
				vec3 soot = vC.r > 1.5 ? vec3(.045, .04, .038) : vC;
				vec3 bn = normalize(w + vRt * (b - .5) * 1.2 + vUp * (a - .5) * 1.4 + vFw * (c - .5) * .4);
				float wrap = clamp(dot(bn, uKeyDir) * .6 + .4, 0., 1.);
				vec3 col = soot * (uKeyCol * wrap * .42 + uAmbUp * (.6 + .4 * bn.y) * 1.1) * (.55 + .6 * d);
				vec3 away = -vFw; col = mix(col, min(vec3(1.1), .85 * skyLut(normalize(vec3(away.x, .03, away.z)))), (1. - exp(-vZ * uFog)) * uOut); // its own share of the haze
				float fade = (1. - smoothstep(.55, 1., vK)) * smoothstep(0., .04, vK), al = dens * fade * vS2();
				float gz = texture2D(tGrab, gl_FragCoord.xy / uRes).r; al *= smoothstep(0., .45 * vR + .1, gz - vZ + vR * .35) * smoothstep(.3, 1.5, vZ); // no hard line where smoke meets a wall
				gl_FragColor = vec4(col * al + glow(tmp) * mix(1., .35, uRtNight) * /* eyes used to the dark */ dens * smoothstep(1., .7, vK) * al, al);
			}`.replace('vS2()', '(vC.r > 1.5 ? .92 : vC.b < .2 ? .75 : .5)'),
	});
	const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 6;
	let i = 0, last = -1e4;
	// size: final radius; from: share of it at birth; rise: metres per second upwards; col: smoke colour, or [heat + 1, cooling, 0] for fire
	function puff(p, v, { size = 1, from = .3, life = 1, rise = .8, drag = 2, col = [.3, .3, .3], delay = 0 }) {
		A.setXYZW(i, p.x, p.y, p.z, T.value + delay); B.setXYZW(i, v.x, v.y, v.z, life); C.setXYZW(i, size, from, R(), rise); D.setXYZW(i, col[0], col[1], col[2], drag);
		for (const a of [A, B, C, D]) { a.addUpdateRange(i * 4, 4); a.needsUpdate = true; }
		last = Math.max(last, T.value + delay + life); i = (i + 1) % N;
	}
	const v = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
	return {
		mesh, puff,
		update(dt) { T.value += dt; mesh.visible = T.value < last; },
		smoke(at, hex, size, life) { c.set(hex); v.set((R() - .5) * .8, .5, (R() - .5) * .8); puff(at, v, { size: size * .9 + .2, from: .25, life: life * 1.15, rise: 1, col: [c.r, c.g, c.b] }); },
		flame(at, size, life, vel) { puff(at, vel, { size: size * .5, from: .35, life: life * 1.5, rise: 1.2, drag: 2.5, col: [1.95, 1.3, 0] }); },
		// r: radius of the blast in metres
		boom(at, r) {
			const k = light ? .5 : 1, dir = up => v.set(R() - .5, 0, R() - .5).normalize().multiplyScalar(r * (.4 + R())).setY(up);
			for (let n = 0; n < 5; n++) puff(p.copy(at), dir(r * R()), { size: r * .42, from: .5, life: .5, rise: 1, drag: 5, col: [2.35, 1.2, 0] }); // white-hot heart
			for (let n = 0; n < 26 * k; n++) puff(p.copy(at).add(dir(R() * r * .2).multiplyScalar(.25)), dir(r * (.3 + R() * 1.1)), { size: r * (.22 + R() * .22), from: .25, life: 1.3 + R() * 1.5, rise: 1.4 + R() * 1.5, drag: 3, col: [1.95 + R() * .3, 1.5 + R() * 1.2, 0] }); // fireballs turning to soot
			for (let n = 0; n < 30 * k; n++) puff(p.copy(at), v.set((R() - .5) * r * .5, r * (.4 + R() * .9), (R() - .5) * r * .5), { size: r * (.35 + R() * .3), from: .2, life: 5 + R() * 4, rise: 1.2 + R() * 1.4, drag: 1.6, delay: .15 + n * .07, col: [.035, .032, .03] }); // column
			for (let n = 0; n < 18 * k; n++) { const a = n / 18 / k * 6.283 + R() * .3; puff(p.set(at.x, .3, at.z), v.set(Math.cos(a) * r * 2.4, .4, Math.sin(a) * r * 2.4), { size: r * (.16 + R() * .14), from: .3, life: 1.6 + R() * 1.4, rise: .3, drag: 2.6, col: [.34, .30, .25] }); } // dust ring
		},
		dispose() { g.dispose(); mat.dispose(); },
	};
}
