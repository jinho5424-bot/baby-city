// What a gun leaves in the air and on the ground: powder smoke, the glow of a passing bullet, spent cases, dropped magazines.
// Each kind is one instanced mesh of a fixed size, so a long firefight costs a few draw calls and nothing is made or thrown away.
import * as THREE from 'three';
import { Bits } from './debris.js';

const V3 = THREE.Vector3, rand = Math.random, UP = new V3(0, 1, 0), _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new V3(), _d = new V3(), _p = new V3();
// puffs at the muzzle, how big they grow (m), how thick, how hard they are thrown forward, how much one shot heats the barrel
const SMOKE = { pistol: [2, .34, .2, 4, .1], heavy: [3, .5, .26, 5, .16], revolver: [4, .55, .3, 4.5, .2], mp: [1, .32, .17, 4, .07], smg: [1, .34, .17, 4.5, .07], rifle: [2, .48, .17, 7, .1], ak: [2, .56, .22, 7, .12], lmg: [2, .55, .18, 7, .1], dmr: [3, .7, .22, 8, .2], sniper: [5, .95, .26, 9, .4], shotgun: [5, .85, .3, 7, .35], dbshotgun: [7, 1, .34, 7, .5], autoshotgun: [4, .8, .28, 7, .3], launcher: [5, .9, .3, 5, .4] };

function smokeTex() { // a ragged ball of soft lumps
	const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
	for (let i = 0; i < 46; i++) { const a = rand() * 6.283, r = Math.sqrt(rand()) * 34, R = 10 + rand() * 20, x = 64 + Math.cos(a) * r, y = 64 + Math.sin(a) * r, f = g.createRadialGradient(x, y, 0, x, y, R); f.addColorStop(0, 'rgba(255,255,255,.17)'); f.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }
	return new THREE.CanvasTexture(c);
}

// c: { scene, camera, night: { value }, groundY, floorY, mobile, sound(key, pos, vol) }
export function createGunFx(c) {
	const { scene, camera, mobile } = c;
	// ---- smoke: born once by the processor, moved on the graphics chip
	const N = mobile ? 90 : 220, geo = new THREE.InstancedBufferGeometry(), T = { value: 0 }, L = { value: new THREE.Color() };
	geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geo.setIndex([0, 1, 2, 0, 2, 3]); geo.instanceCount = N;
	const attr = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4); a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(n, a); return a; };
	const A = attr('aP'), B = attr('aV'), C = attr('aS'); for (let i = 0; i < N; i++) { A.array[i * 4 + 3] = -1e4; B.array[i * 4 + 3] = 1; }
	const smoke = new THREE.Mesh(geo, new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, uniforms: { uT: T, uL: L, uMap: { value: smokeTex() } },
		vertexShader: `attribute vec4 aP, aV, aS; uniform float uT; varying vec2 vU; varying float vA, vHot;
			void main() {
				float age = uT - aP.w, k = age / aV.w; vU = position.xy * .5 + .5; vHot = exp(-age * 45.);
				if (k < 0. || k >= 1.) { gl_Position = vec4(2., 2., 2., 1.); vA = 0.; return; }
				float go = (1. - exp(-age * 5.)) / 5.; // the air stops it within a metre or so, then it only drifts and rises
				vec3 p = aP.xyz + aV.xyz * go + vec3(.12 * sin(aS.z * 9.), .16 + .1 * sin(aS.z * 5.), .12 * cos(aS.z * 7.)) * age;
				vec4 v = viewMatrix * vec4(p, 1.); float r = aS.x * (.12 + .88 * (1. - exp(-age * 3.2))), a = aS.z * 6.283 + age * (aS.z - .5) * 1.4;
				vA = aS.y * (1. - k) * (1. - k) * smoothstep(0., .02, age) * smoothstep(.12, .75, -v.z); // never a wall right in front of the eye
				v.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * r; gl_Position = projectionMatrix * v;
			}`,
		fragmentShader: `uniform sampler2D uMap; uniform vec3 uL; varying vec2 vU; varying float vA, vHot;
			void main() { float d = texture2D(uMap, vU).a; gl_FragColor = vec4(uL + vec3(1.6, .8, .3) * vHot, d * vA); }`,
	}));
	smoke.frustumCulled = false; smoke.visible = false; smoke.userData.skip = true; smoke.renderOrder = 5; scene.add(smoke);
	let at = 0, last = -1;
	function puff(p, x, y, z, size, thick, life, delay = 0) {
		A.setXYZW(at, p.x, p.y, p.z, T.value + delay); B.setXYZW(at, x, y, z, life); C.setXYZW(at, size, thick, rand(), 0);
		for (const a of [A, B, C]) { a.addUpdateRange(at * 4, 4); a.needsUpdate = true; }
		last = Math.max(last, T.value + delay + life); at = (at + 1) % N;
	}
	// ---- bullets on their way: a short streak of light where the bullet was during the last frame
	const glow = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 4, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: .55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }), 64);
	glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage); glow.count = 0; glow.visible = false; glow.frustumCulled = false; glow.userData.skip = true; scene.add(glow);
	const streaks = [];
	// ---- cases and magazines
	const tap = w => t => { if (t.taps < 2) { const p = _p.set(t.x, t.y, t.z), d = p.distanceTo(camera.position); if (d < 14) c.sound(w, p.clone(), t.taps ? .25 : .6); } };
	const brass = new Bits(scene, new THREE.LatheGeometry([[0, -.5], [.5, -.5], [.5, -.46], [.42, -.44], [.42, -.4], [.5, -.38], [.5, .5], [.4, .5], [.4, .1]].map(q => new THREE.Vector2(...q)), 10), new THREE.MeshStandardMaterial({ roughness: .28, metalness: .95, side: THREE.DoubleSide }), mobile ? 60 : 160, { bounce: .38, tap: tap('case') });
	const hg = new THREE.LatheGeometry([[0, -.5], [.54, -.5], [.54, -.46], [.5, -.46], [.5, -.26], [.48, -.26], [.48, .5], [.4, .5], [.4, .0]].map(q => new THREE.Vector2(...q)), 12), hp = hg.attributes.position, col = new Float32Array(hp.count * 3);
	for (let i = 0; i < hp.count; i++) col.set(hp.getY(i) < -.255 ? [.62, .45, .16] : [.42, .02, .015], i * 3); hg.setAttribute('color', new THREE.BufferAttribute(col, 3));
	const hulls = new Bits(scene, hg, new THREE.MeshStandardMaterial({ roughness: .45, metalness: .15, vertexColors: true, side: THREE.DoubleSide }), mobile ? 24 : 60, { bounce: .3, tap: tap('hull') });
	const mags = new Bits(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: .5, metalness: .6 }), 12, { bounce: .15 });
	const floor = (p, feet) => { const g = c.groundY(p.x, p.z); if (feet === undefined || Math.abs(feet - g) < .3) return undefined; return c.floorY(p.x, p.z, feet + .3); };
	const heat = new Map(); // muzzle owner -> { heat, since, p }
	return {
		// smoke of one shot. type: gun, quiet: suppressor on; who: anything that stands for the gun, for the smoke that lingers at a hot barrel
		shot(p, d, type = 'pistol', quiet = false, who = null) {
			const far = p.distanceTo(camera.position); if (far > 90) return;
			const [n, size, thick, v, hot] = SMOKE[type] || SMOKE.pistol, k = far > 35 || mobile ? .5 : 1;
			for (let i = 0; i < Math.max(1, n * k); i++) { const s = v * (.25 + rand() * .9) * (quiet ? .4 : 1), w = v * .13; _p.copy(p).addScaledVector(d, .03 + rand() * .08); puff(_p, d.x * s + (rand() - .5) * w, d.y * s + (rand() - .5) * w, d.z * s + (rand() - .5) * w, size * (.6 + rand() * .7) * (quiet ? .6 : 1), thick * (.85 + rand() * .75), .7 + rand() * 1.1 + size * .6); }
			if (type === 'sniper' || type === 'dmr') for (const s of [-1, 1]) puff(p, d.z * s * 4, .3, -d.x * s * 4, size * .6, thick * .9, 1.1); // the muzzle brake blows sideways
			if (who) { const h = heat.get(who) || { heat: 0, since: 0, next: 0 }; h.heat = Math.min(1.6, h.heat + hot); h.since = 0; heat.set(who, h); }
		},
		// muzzle(): where the end of that barrel is now, or null while it is put away
		linger(who, dt, muzzle) {
			const h = heat.get(who); if (!h) return; h.since += dt; h.heat -= dt * (h.since > .2 ? .42 : .1); if (h.heat <= 0) { heat.delete(who); return; }
			if (h.since < .18 || h.heat < .22 || (h.next -= dt) > 0) return; h.next = mobile ? .12 : .06; const p = muzzle(); if (p) puff(p, (rand() - .5) * .1, .25, (rand() - .5) * .1, .05 + h.heat * .09, .1 + h.heat * .16, .8 + rand() * .7);
		},
		streak(a, b, w = .008, life = .05) { if (a.distanceToSquared(b) < .04) return; if (streaks.length >= 64) streaks.shift(); streaks.push({ a: a.clone(), b: b.clone(), w, life, max: life }); },
		// a case thrown out at p. right, up, back: directions of the gun; v: extra speed of whoever holds it; feet: height they stand at
		eject(G, p, right, up, back, v, feet, soft = 1) {
			const s = (1.7 + rand() * .9) * soft, u = (1.2 + rand() * .8) * soft, b = rand() * .7 * soft, B = G.hull ? hulls : brass, [dia, len] = G.brass, k = 1.12;
			B.add(p.x, p.y, p.z, right.x * s + up.x * u + back.x * b + v.x, right.y * s + up.y * u + back.y * b + v.y, right.z * s + up.z * u + back.z * b + v.z, dia * k, len * k, dia * k, mobile ? 9 : 24 + rand() * 6, G.hull ? 0xffffff : 0xd9a441, 9.8, floor(p, feet));
		},
		dropMag(p, size, v, feet) { mags.add(p.x, p.y, p.z, v.x + (rand() - .5) * .3, v.y - .4, v.z + (rand() - .5) * .3, size[0], size[1], size[2], 30, 0x2a2c30, 9.8, floor(p, feet)); },
		update(dt) {
			T.value += dt; smoke.visible = T.value < last; const n = c.night.value; L.value.setRGB(.62 - .575 * n, .62 - .57 * n, .63 - .56 * n);
			brass.update(dt, c.groundY); hulls.update(dt, c.groundY); mags.update(dt, c.groundY);
			let i = 0; for (let k = streaks.length - 1; k >= 0; k--) {
				const s = streaks[k]; if (s.life <= 0) { streaks.splice(k, 1); continue; } s.life -= dt; // always seen for at least one frame
				_d.copy(s.b).sub(s.a); const l = _d.length(), w = s.w * Math.max(.25, s.life / s.max); _q.setFromUnitVectors(UP, _d.divideScalar(l)); glow.setMatrixAt(i++, _m.compose(_p.copy(s.a).addScaledVector(_d, l / 2), _q, _s.set(w, l, w)));
			}
			if (i || glow.count) glow.instanceMatrix.needsUpdate = true; glow.count = i; glow.visible = i > 0;
		},
		stats: () => ({ brass: brass.n, hulls: hulls.n, mags: mags.n, streaks: streaks.length, hot: heat.size, smoke: last > T.value }),
	};
}

// ---------------------------------------------------------------- bullets that take time to arrive and fall on the way
// c: { ray(o, d, max) -> { t, point, ... }, hit(h, dir, bullet), streak(a, b) }
export function createBullets(c) {
	const live = [], FIRST = 30; // the first metres are crossed within the frame of the shot: close up nothing feels late
	function fly(b, dist) { // one straight piece of the arc
		const dt = dist / b.sp, end = b.p.clone().addScaledVector(b.v, dt); end.y -= 4.9 * dt * dt;
		const d = end.clone().sub(b.p), len = d.length(); d.divideScalar(len || 1); const h = c.ray(b.p, d, len), hit = h.t < len - 1e-3, to = hit ? h.point : end;
		b.far += len; const seen = to.clone(); if (!hit) seen.addScaledVector(b.off, Math.exp(-b.far / 18)); c.streak(b.seen, seen); b.seen = seen;
		if (hit) { c.hit(h, d, b); return false; }
		b.p.copy(end); b.v.y -= 9.8 * dt; const slow = Math.exp(-b.drag * len); b.v.multiplyScalar(slow); b.sp *= slow; return (b.left -= len) > .1;
	}
	return {
		// o, d: where it starts and heads; from: the muzzle on screen; range in metres; G: from gunplay.js; more: kept on the bullet for hit()
		fire(o, d, from, range, G, climb, more) {
			const v = d.clone(); v.y += climb; v.normalize().multiplyScalar(G.v);
			const b = { p: o.clone(), v, sp: G.v, drag: G.drag, left: range, off: from.clone().sub(o), seen: from.clone(), far: 0, due: 0, ...more };
			if (fly(b, Math.min(FIRST, range))) live.push(b); return b;
		},
		update(dt) {
			for (let i = live.length - 1; i >= 0; i--) { const b = live[i]; b.due += dt; const dist = Math.min(b.left, b.sp * b.due); if (dist < 11 && dist < b.left) continue; b.due = 0; if (!fly(b, dist)) live.splice(i, 1); }
		},
		clear() { live.length = 0; }, get count() { return live.length; },
	};
}
