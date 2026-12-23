// Explosions, fire and smoke below ultra: every puff is a ball of rolling noise that glows by its temperature and turns to soot as it
// cools, lit by the sun from one side. All puffs are one draw call and move on the graphics chip; the processor only writes a puff when
// it is born. Also for every quality level: hot chunks that fly out trailing smoke, the black scorch a blast leaves on the ground and the
// flash of the first instant.
import * as THREE from 'three';

const R = Math.random, V3 = THREE.Vector3;

// a tileable noise picture: red = big lumps, green = small lumps, blue = billows (folded noise)
export function noiseTex(S = 128) {
	const lat = (n, seed) => { const g = new Float32Array(n * n); let s = seed; for (let i = 0; i < n * n; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; } return g; };
	const val = (g, n, x, y) => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v), I = ((i % n) + n) % n, J = ((j % n) + n) % n, I1 = (I + 1) % n, J1 = (J + 1) % n;
		return (g[J * n + I] * (1 - a) + g[J * n + I1] * a) * (1 - b) + (g[J1 * n + I] * (1 - a) + g[J1 * n + I1] * a) * b; };
	const oct = [4, 8, 16, 32].map((n, k) => [n, lat(n, 1234 + k * 977)]);
	const fbm = (x, y, from, to, fold) => { let s = 0, w = 0, a = 1; for (let k = from; k < to; k++) { const [n, g] = oct[k]; let v = val(g, n, x * n, y * n); if (fold) v = 1 - Math.abs(v * 2 - 1); s += v * a; w += a; a *= .5; } return s / w; };
	const d = new Uint8Array(S * S * 4);
	for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
		const u = x / S, v = y / S, k = (y * S + x) * 4;
		d[k] = fbm(u, v, 0, 3) * 255; d[k + 1] = fbm(u, v, 1, 4) * 255; d[k + 2] = fbm(u, v, 0, 4, true) * 255; d[k + 3] = 255;
	}
	const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
	return t;
}

// c: { scene, camera, mobile, groundY(x, z), light() -> { dir: V3 towards the sun, col: Color, amb: Color, night: 0..1 }, smoke(p, col, size, life): the
// smoke of the quality level in use (for the trails of flying chunks), flame(p, size, life, vel) likewise, wind() -> V3,
// wet(x, z): water there (no scorch, no dust), sink(x, y, z): a chunk lands there; true when it went into water }
export function createBoomFx(c) {
	const { scene, mobile } = c, N = mobile ? 320 : 760, g = new THREE.InstancedBufferGeometry(), NT = noiseTex();
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
	const at = (n, k = 4) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * k), k); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; };
	const A = at('aP'), B = at('aV'), C = at('aS'), D = at('aC'), F = at('aF', 2); g.instanceCount = N;
	for (let i = 0; i < N; i++) { A.array[i * 4 + 3] = -1e4; B.array[i * 4 + 3] = 1; }
	const T = { value: 0 }, KD = { value: new V3(.4, .8, .3) }, KC = { value: new THREE.Color(1, 1, 1) }, AM = { value: new THREE.Color(.4, .45, .5) }, NI = { value: 0 }, WI = { value: new V3(.4, 0, .15) };
	const mat = new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
		uniforms: { uT: T, uN: { value: NT }, uKeyDir: KD, uKeyCol: KC, uAmb: AM, uNight: NI, uWind: WI },
		vertexShader: /* glsl */`
			attribute vec4 aP, aV, aS, aC; attribute vec2 aF; uniform float uT; uniform vec3 uWind;
			varying vec2 vQ; varying vec4 vS; varying vec3 vC, vRt, vUp, vFw; varying float vK, vAge, vOp;
			void main() {
				float t = uT - aP.w, k = t / aV.w; vK = k; vAge = t; vQ = position.xy; vS = aS; vC = aC.rgb; vOp = aF.y;
				if (t < 0. || k >= 1.) { gl_Position = vec4(0., 0., 2., 1.); return; }
				float drag = aC.w; vec3 p = aP.xyz + aV.xyz * (1. - exp(-drag * t)) / drag; p.y += aS.w * t * (.6 + .4 * k); p += uWind * t * k;
				float r = aS.x * mix(aS.y, 1., 1. - pow(1. - k, 3.)); p.y = max(p.y, aF.x + r * .3); // a puff rolls along the ground, it does not sink into it
				vRt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]); vUp = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vFw = vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]);
				vec4 v = viewMatrix * vec4(p, 1.); vOp *= smoothstep(.4, 2.5, -v.z - r * .5); // never a wall right in front of the eye
				float a = aS.z * 6.283 + t * (aS.z - .5) * .5; v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r * 1.2; gl_Position = projectionMatrix * v;
			}`,
		fragmentShader: /* glsl */`
			uniform sampler2D uN; uniform vec3 uKeyDir, uKeyCol, uAmb; uniform float uNight;
			varying vec2 vQ; varying vec4 vS; varying vec3 vC, vRt, vUp, vFw; varying float vK, vAge, vOp;
			vec3 glow(float x) { x = max(x, 0.); return vec3(1., .3, .05) * x * x * 3.4 + vec3(1., .72, .36) * pow(x, 5.) * 7.; }
			void main() {
				vec2 q = vQ * 1.2; float r2 = dot(q, q); if (r2 > 1.44) discard;
				vec2 o = vS.z * vec2(3.17, 7.71);
				float a = texture2D(uN, q * .34 + o + vec2(0., -vAge * .045)).r, b = texture2D(uN, q * .8 + o * 1.3 + (a - .5) * .22 - vec2(vAge * .03, 0.)).b, e = texture2D(uN, q * 1.9 - o + a * .15).g;
				float d = a * .55 + b * .33 + e * .12, r = sqrt(r2);
				float dens = smoothstep(0., .5, 1.06 - r - (1. - d) * mix(.48, .82, vK));
				if (dens < .004) discard;
				float hot = step(1.5, vC.r), heat = hot * (vC.r - 1.) * pow(max(0., 1. - vK * vC.g), 1.5);
				float tmp = heat * (.4 + d * 1.15) - r * .4 * hot; // the middle of a fireball is the hottest, its lumps the coolest
				vec3 soot = hot > .5 ? vec3(.05, .045, .042) : vC;
				vec3 n = normalize(vec3(q + vec2(e - .5, a - .5) * 1.1, sqrt(max(0., 1. - min(r2, 1.))) + .15)), w = vRt * n.x + vUp * n.y + vFw * n.z;
				float wrap = clamp(dot(w, uKeyDir) * .6 + .4, 0., 1.);
				vec3 col = soot * (uKeyCol * wrap * .55 + uAmb * (.65 + .35 * w.y)) * (.5 + .7 * d);
				col += vec3(1., .45, .15) * heat * heat * .35 * (1. - d); // fire lights its own smoke from inside
				float fade = (1. - smoothstep(.5, 1., vK)) * smoothstep(0., .05, vK), al = dens * fade * vOp * (hot > .5 ? .95 : vC.b < .2 ? .8 : .55);
				gl_FragColor = vec4(col * al + glow(tmp) * mix(1., .45, uNight) * dens * smoothstep(1., .65, vK) * fade * vOp, al);
			}`,
	});
	const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 6; mesh.visible = false; scene.add(mesh);
	let i = 0, last = -1e4;
	const ups = [A, B, C, D, F];
	// size: final radius; from: share of it at birth; rise: metres per second upwards; col: smoke colour, or [heat + 1, cooling, 0] for fire
	function puff(p, v, { size = 1, from = .3, life = 1, rise = .8, drag = 2, col = [.3, .3, .3], delay = 0, op = 1 }) {
		A.setXYZW(i, p.x, p.y, p.z, T.value + delay); B.setXYZW(i, v.x, v.y, v.z, life); C.setXYZW(i, size, from, R(), rise); D.setXYZW(i, col[0], col[1], col[2], drag);
		F.setXY(i, c.groundY(p.x, p.z), op);
		for (const a of ups) { a.addUpdateRange(i * a.itemSize, a.itemSize); a.needsUpdate = true; }
		last = Math.max(last, T.value + delay + life); i = (i + 1) % N; mesh.visible = true;
	}

	// ---- chunks: hot bits of whatever blew up, tumbling out on high arcs with a trail of smoke
	const CN = mobile ? 24 : 60, chunk = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x1c1a18, roughness: .9, metalness: .2, emissive: 0xff5a10, emissiveIntensity: 0 }), CN);
	chunk.instanceMatrix.setUsage(THREE.DynamicDrawUsage); chunk.setColorAt(0, new THREE.Color(1, 1, 1)); Object.assign(chunk, { count: 0, visible: false, frustumCulled: false }); chunk.castShadow = false; chunk.userData.skip = true; scene.add(chunk);
	const bits = [], _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new V3(), _p = new V3(), _v = new V3(), _c = new THREE.Color();
	chunk.material.onBeforeCompile = s => { // each chunk glows by its own heat (kept in the instance colour's red share above one)
		s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHeat;').replace('#include <color_vertex>', '#include <color_vertex>\nvHeat = max(0., instanceColor.r - 1.);');
		s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vHeat;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = vec3(1., .42, .1) * vHeat * vHeat * 6.;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vec3(.11, .1, .09) * min(vColor.g, 1.);');
	};
	function throwBits(p, r, n, hotK = 1) {
		for (let k = 0; k < n; k++) {
			const a = R() * 6.283, up = .45 + R() * .8, s = Math.min(24, r * (.5 + R() * .9) + 3);
			const b = bits.length < CN ? (bits.push({}), bits[bits.length - 1]) : bits[(R() * CN) | 0];
			Object.assign(b, { x: p.x + Math.cos(a) * r * .1, y: p.y + .3, z: p.z + Math.sin(a) * r * .1, vx: Math.cos(a) * s * (1 - up * .5), vy: s * up + 3, vz: Math.sin(a) * s * (1 - up * .5),
				rx: R() * 6, ry: R() * 6, rz: R() * 6, wx: (R() - .5) * 16, wy: (R() - .5) * 16, wz: (R() - .5) * 16, sz: (.08 + R() * .22) * Math.min(2.2, Math.sqrt(r / 6)), sy: .5 + R() * .8, heat: hotK * (.6 + R() * .5), life: 9 + R() * 4, trail: 0, rest: false, fly: 0 });
		}
	}
	function updateBits(dt) {
		let n = 0;
		for (let k = bits.length - 1; k >= 0; k--) {
			const b = bits[k]; b.life -= dt;
			if (b.life <= 0) { bits[k] = bits[bits.length - 1]; bits.pop(); continue; }
			if (!b.rest) {
				b.fly += dt; b.vy -= 9.8 * dt; const air = Math.exp(-.25 * dt); b.vx *= air; b.vz *= air; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt; b.rx += b.wx * dt; b.ry += b.wy * dt; b.rz += b.wz * dt;
				b.heat = Math.max(0, b.heat - dt * .45);
				if ((b.trail -= dt) <= 0 && b.fly < 1.5) { // a thinning line of smoke behind it, fire in the first moments
					b.trail = mobile ? .05 : .03; _p.set(b.x, b.y, b.z);
					if (b.heat > .55 && b.fly < .7) c.flame(_p, .35 + b.sz * 2, .35, _v.set(0, .5, 0));
					else c.smoke(_p, 0x8a8278, (.22 + b.sz * 1.5) * (1.2 - b.fly / 1.8), .8 + R() * .5);
				}
				const gy = c.groundY(b.x, b.z) + b.sz * .5;
				if (b.y < gy && b.vy < 0) { if (c.sink?.(b.x, gy, b.z)) { b.life = 0; continue; } b.y = gy; if (b.vy < -4) { b.vy *= -.25; b.vx *= .45; b.vz *= .45; b.wx *= .4; b.wz *= .4; _p.set(b.x, gy, b.z); c.smoke(_p, 0x6a6052, .6 + b.sz * 2, 1.2); } else { b.rest = true; b.rx = 0; b.rz = 0; } }
			} else b.heat = Math.max(0, b.heat - dt * .3);
			const fade = Math.min(1, b.life / .6);
			_m.compose(_p.set(b.x, b.y, b.z), _q.setFromEuler(_e.set(b.rx, b.ry, b.rz)), _s.set(b.sz * fade, b.sz * b.sy * fade, b.sz * fade));
			chunk.setMatrixAt(n, _m); chunk.setColorAt(n, _c.setRGB(1 + b.heat, 1, 1)); n++;
		}
		chunk.count = n; chunk.visible = n > 0;
		if (n) { chunk.instanceMatrix.needsUpdate = true; chunk.instanceColor.needsUpdate = true; }
	}

	// ---- scorch: a ragged black mark under a blast that fades over a minute and a half
	const SN = 16, scGeo = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2)); scGeo.instanceCount = 0;
	const SA = new THREE.InstancedBufferAttribute(new Float32Array(SN * 4), 4), SB = new THREE.InstancedBufferAttribute(new Float32Array(SN * 2), 2); scGeo.setAttribute('aA', SA); scGeo.setAttribute('aB', SB);
	const scorch = new THREE.Mesh(scGeo, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6,
		uniforms: { uT: T, uN: { value: NT } },
		vertexShader: `attribute vec4 aA; attribute vec2 aB; uniform float uT; varying vec2 vQ; varying float vF, vS;
			void main() { vQ = position.xz; vS = aB.y; float t = uT - aB.x; vF = smoothstep(0., .25, t) * (1. - smoothstep(60., 90., t));
				gl_Position = projectionMatrix * viewMatrix * vec4(aA.xyz + vec3(position.x, 0., position.z) * aA.w, 1.); }`,
		fragmentShader: `uniform sampler2D uN; varying vec2 vQ; varying float vF, vS;
			void main() { float r = length(vQ), n = texture2D(uN, vQ * .45 + vS * 5.3).r * .65 + texture2D(uN, vQ * 1.4 + vS * 2.1).g * .35;
				float a = smoothstep(1., .25, r + (n - .5) * .9) * (.55 + .45 * n) * vF; if (a < .01) discard;
				gl_FragColor = vec4(vec3(.018, .016, .014) * (.6 + n), a * .88); }`,
	}));
	scorch.frustumCulled = false; scorch.userData.skip = true; scorch.renderOrder = 2; scene.add(scorch);
	let si = 0;
	function mark(p, r) {
		const y = c.groundY(p.x, p.z); if (p.y - y > r * .6 || c.wet?.(p.x, p.z)) return; // in the air or over water: nothing to blacken
		SA.setXYZW(si, p.x, y + .03, p.z, r * (.55 + R() * .2)); SB.setXY(si, T.value, R()); SA.needsUpdate = SB.needsUpdate = true;
		si = (si + 1) % SN; scGeo.instanceCount = Math.min(SN, scGeo.instanceCount + 1);
	}

	const v = new V3(), p = new V3(), cl = new THREE.Color();
	const dir = (r, up) => v.set(R() - .5, 0, R() - .5).normalize().multiplyScalar(r).setY(up);
	return {
		mesh, puff,
		smoke(at, hex, size, life) { cl.set(hex); v.set((R() - .5) * .8, .4, (R() - .5) * .8); puff(at, v, { size: size * .85 + .2, from: .25, life: life * 1.2, rise: .9, drag: 1.6, col: [cl.r, cl.g, cl.b] }); },
		flame(at, size, life, vel) { puff(at, vel, { size: size * .48, from: .35, life: life * 1.4, rise: 1.3, drag: 2.5, col: [1.95, 1.35, 0] }); },
		// the fireball itself, below ultra. r: radius of the blast in metres; car: a burning car, with more black smoke
		boom(at, r, car = false) {
			const k = Math.min(1, (mobile ? .55 : 1) * (r < 4 ? .6 : 1)), big = Math.min(r, 30), gy = c.groundY(at.x, at.z), low = at.y - gy < big * .7 && !c.wet?.(at.x, at.z); // over water the water itself rises instead (treads.js)
			for (let n = 0; n < 5; n++) puff(p.copy(at), dir(big * .3, big * .2 * R()), { size: big * (.45 + R() * .15), from: .45, life: .22 + R() * .1, rise: .5, drag: 9, col: [2.5, 1.2, 0] }); // white-hot heart
			for (let n = 0; n < 26 * k; n++) { // the ball: thrown out hard, stopped by the air, rolling up and over as it cools to soot
				const s = big * (.8 + R() * 1.3); puff(p.copy(at).add(dir(R() * big * .25, R() * big * .15)), dir(s, s * (.2 + R() * .6)), { size: big * (.3 + R() * .25), from: .35, life: 1.3 + R() * 1.4, rise: 2 + R() * 1.6, drag: 4, col: [2 + R() * .4, 1.3 + R() * .8, 0] });
			}
			for (let n = 0; n < (car ? 30 : 26) * k; n++) { // the column of smoke the ball leaves behind, fed from below for a while
				const g = R(), sh = car ? .03 + g * .04 : .1 + g * .12;
				puff(p.copy(at).add(dir(R() * big * .3, -R() * big * .1)), v.set((R() - .5) * big * .4, big * (.2 + R() * 1.2), (R() - .5) * big * .4), { size: big * (.32 + R() * .32), from: .3, life: 6 + R() * 5, rise: 1.4 + R() * 1.4, drag: 1.4, delay: .1 + n * .07, col: [sh * 1.08, sh, sh * .92] });
			}
			if (low) for (let n = 0; n < 18 * k; n++) { const a = n / 18 / k * 6.283 + R() * .3, s = big * (2.2 + R()); puff(p.set(at.x + Math.cos(a) * big * .3, gy + .3, at.z + Math.sin(a) * big * .3), v.set(Math.cos(a) * s, .2, Math.sin(a) * s), { size: big * (.22 + R() * .18), from: .3, life: 2 + R() * 1.8, rise: .45, drag: 2.6, col: [.5, .45, .37] }); } // the shock wave lifts a ring of dust
			if (low) for (let n = 0; n < 6 * k; n++) puff(p.set(at.x, gy + .2, at.z).add(dir(R() * big * .4, 0)), v.set(0, big * .2, 0), { size: big * (.4 + R() * .2), from: .4, life: 4 + R() * 3, rise: .6, drag: 1, delay: .3 + R() * .6, col: [.24, .22, .2] }); // the stem it stands on
		},
		// for every quality level: chunks, the scorch mark
		bits(at, r, n) { throwBits(at, r, n ?? Math.round(Math.min(mobile ? 6 : 12, 3 + r * .6))); mark(at, r); },
		update(dt) {
			T.value += dt; mesh.visible = T.value < last; if (bits.length || chunk.visible) updateBits(dt);
			if (mesh.visible || chunk.visible) { const L = c.light(); KD.value.copy(L.dir); KC.value.copy(L.col); AM.value.copy(L.amb); NI.value = L.night; const w = c.wind?.(); if (w) WI.value.set(.3 + w.x * 4, 0, .1 + w.z * 4); }
			scorch.visible = scGeo.instanceCount > 0;
		},
		dispose() { g.dispose(); mat.dispose(); NT.dispose(); },
	};
}
