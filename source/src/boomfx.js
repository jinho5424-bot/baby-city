// What a blast throws about and leaves behind, for every quality level: hot chunks that fly out trailing smoke and the black scorch on
// the ground. The fireball and its smoke are in fireball.js.
import * as THREE from 'three';

const V3 = THREE.Vector3;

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

// c: { scene, mobile, groundY(x, z), smoke(p, col, size, life), flame(p, size, life, vel): the puffs of the quality level in use (trails),
// wet(x, z): water there (no scorch), sink(x, y, z): a chunk lands there; true when it went into water }
export function createBoomFx(c) {
	const { scene, mobile } = c, NT = noiseTex(), T = { value: 0 }, R = Math.random;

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
		const y = c.groundY(p.x, p.z); if (p.y - y > r * .6 || c.wet?.(p.x, p.z) || c.dug?.(p.x, p.z)) return; // in the air, over water or in a fresh crater: nothing to blacken
		SA.setXYZW(si, p.x, y + .03, p.z, r * (.55 + R() * .2)); SB.setXY(si, T.value, R()); SA.needsUpdate = SB.needsUpdate = true;
		si = (si + 1) % SN; scGeo.instanceCount = Math.min(SN, scGeo.instanceCount + 1);
	}

	return {
		bits(at, r, n) { throwBits(at, r, n ?? Math.round(Math.min(mobile ? 6 : 12, 3 + r * .6))); mark(at, r); },
		update(dt) {
			T.value += dt; if (bits.length || chunk.visible) updateBits(dt);
			scorch.visible = scGeo.instanceCount > 0;
		},
		dispose() { NT.dispose(); },
	};
}
