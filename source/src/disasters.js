// What bad weather does to the city: water over the streets, a tornado that throws cars, an earthquake, wind that pushes.
// When and where is decided in weather.js (st.ev = { k, e: seconds since it began, x, z, seed }); everything here follows from
// that, so two players online see the same flood and the same tornado at the same time. Damage stays on each player's own screen.
import * as THREE from 'three';
import { WX } from './weather.js';
import { nodesNear } from './land.js';
import { surf, SURF, groundY, raySolids, NODES, RX, RZ, ROAD } from './world.js';
import { NORTH, SOUTH } from './land.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp, ss = THREE.MathUtils.smoothstep;
const DRY = -.6, FAR = 5000; // height of the water sheet when there is none; rooms lie east of FAR

// c: { S, game, scene, camera, W (weather.js), normals, ultraOn(), player(), cars, npcs, fxi(), snd, thud, smoke, fire(p), hurt, knock, bodyHit, killNPC, scare, noFlood(), waterFx, splash, toast, inside(), away(), isMobile, night(), ultraU() }
export function createDisasters(c) {
	const { S, game, scene, camera } = c, st = c.W.st;
	const out = { power: 1, water: DRY };
	const me = () => { const p = c.player(); return p?.car ? p.car.pos : p?.pos; };
	const outside = () => !c.inside() && !c.away();

	// ---------------------------------------------------------------- flood
	let sheet = null, mats = null, level = 0, high = 0; // level: 0..1 of what this weather brings
	function makeSheet() {
		const x0 = NORTH.x0 - 26, x1 = NORTH.x1 + 26, z0 = NORTH.z0 - 26, z1 = SOUTH.z1 + 26, uT = { value: 0 }, uFlow = { value: new THREE.Vector2(.3, .5) }, uN = { value: c.normals };
		const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 90, 68).rotateX(-Math.PI / 2);
		const mk = solid => { // solid: on ultra the water is an ordinary wet surface for the traced mirror (alpha = 1 - mirror strength)
			const m = new THREE.MeshStandardMaterial({ color: solid ? 0x40362c : 0x5a4227, roughness: .1, metalness: 0, transparent: !solid, opacity: solid ? 1 : .975, depthWrite: true });
			m.defines.NO_SNOW = '';
			m.onBeforeCompile = s => {
				Object.assign(s.uniforms, { uFT: uT, uFlow, uFN: uN });
				s.vertexShader = 'varying vec3 vFW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vFW = (modelMatrix * vec4(transformed, 1.)).xyz;');
				s.fragmentShader = 'varying vec3 vFW; uniform float uFT; uniform vec2 uFlow; uniform sampler2D uFN;\n' + s.fragmentShader
					.replace('#include <normal_fragment_maps>', /* glsl */`
						vec2 fp = vFW.xz, fo = uFlow * uFT; float fd = length(vViewPosition);
						vec2 fs = (texture2D(uFN, (fp - fo) * .045).xy + texture2D(uFN, (fp.yx - fo * 1.7) * .11).yx - 1.) * .30 + (texture2D(uFN, (fp - fo * .6) * .37 + uFT * .05).xy - .5) * .30 * (1. - smoothstep(15., 70., fd));
						fs *= 1. - smoothstep(60., 600., fd) * .8; normal = normalize((viewMatrix * vec4(normalize(vec3(fs.x, 1., fs.y)), 0.)).xyz);
						float edge = min(min(fp.x - ${x0.toFixed(1)}, ${x1.toFixed(1)} - fp.x), min(fp.y - ${z0.toFixed(1)}, ${z1.toFixed(1)} - fp.y)), fr = snowN(fp * .55 - fo * 1.2) + .5 * snowN(fp * 1.9 - fo * 1.4), foam = smoothstep(.05, .0, abs(fr - .75)) * smoothstep(.45, .7, snowN(fp * 6. - fo * 1.5) * .5 + snowN(fp * .09 + 5.) * .5) * .24 * (1. - smoothstep(25., 90., fd)); // threads of scum
						diffuseColor.rgb = mix(diffuseColor.rgb * (.85 + .3 * snowN(fp * .05 - fo * .1)), vec3(${solid ? '.30, .28, .24' : '.52, .47, .38'}), foam); roughnessFactor = mix(roughnessFactor, .6, foam);
						${solid ? 'if (edge < 20. * snowN(fp * .4) + 2.) discard;' : 'diffuseColor.a *= smoothstep(0., 24., edge);'}`)
					.replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>' + (solid ? '\n radiance *= .15;' : ''))
					.replace('#include <opaque_fragment>', '#include <opaque_fragment>' + (solid ? '\n gl_FragColor.a = 1. - clamp((.04 + .9 * pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 4.)) * (1. - foam * 2.), 0., .95);' : ''));
			};
			m.customProgramCacheKey = () => 'flood' + (solid ? 1 : 0); return m;
		};
		mats = [mk(false), mk(true)]; sheet = new THREE.Mesh(g, mats[0]); sheet.position.set((x0 + x1) / 2, DRY, (z0 + z1) / 2); sheet.receiveShadow = true; sheet.frustumCulled = false; sheet.renderOrder = 2; sheet.userData.skip = true; sheet.userData.time = uT; scene.add(sheet);
	}
	function flood(dt) {
		const W = WX[S.weather], want = W?.flood && !c.away() ? 1 : 0; if (want) high = lerp(high, W.flood, level < .05 ? 1 : 1 - Math.exp(-dt / 12));
		if (want && st.ev) level = Math.max(level, clamp((st.ev.e - 8) / 60, 0, 1)); // the same height for everybody, also for those who come in late
		level = want ? Math.min(1, level + ((st.ev?.e ?? 99) > 8 ? dt / 60 : 0)) : Math.max(0, level - dt / 75);
		out.water = level > 0 ? lerp(-.3, .15 + high, ss(level, 0, 1)) + (level > .3 ? Math.sin(game.time * .7) * .012 : 0) : DRY;
		if (level > 0 && !sheet) makeSheet();
		if (sheet) { sheet.visible = level > 0 && !c.inside() && !c.away(); sheet.position.y = out.water; sheet.userData.time.value += dt; const m = mats[c.ultraOn() ? 1 : 0]; if (sheet.material !== m) sheet.material = m; }
		c.waterFx.level(depth(me()) > .05 ? out.water : null);
	}
	// metres of flood water above a point; the sea and the river keep their own rules (swim.js), and the continent in the south lies higher
	function depth(p) { if (!p || level <= 0 || p.x > FAR || p.z > SOUTH.z1 + 26 || out.water < p.y) return 0; const s = surf(p.x, p.z); return s === SURF.WATER || s === SURF.LOW ? 0 : out.water - p.y; }

	// ---------------------------------------------------------------- tornado
	const T = { on: false, x: 0, z: 0, k: 0 }; let funnel = null, breakT = 0, dustT = 0, me9 = null; // me9: the player is up in the air
	const REACH = 11, PULL = 42, H = 150;
	function makeFunnel() {
		const uT = { value: 0 }, uK = { value: 0 }, uC = { value: new THREE.Color() }, uFog = { value: 0 }, uFogC = { value: new THREE.Color() }, G = new THREE.Group(), few = c.isMobile;
		const wall = (scale, dens) => {
			const g = new THREE.CylinderGeometry(1, 1, 1, few ? 26 : 48, few ? 26 : 48, true).translate(0, .5, 0);
			const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uT, uK, uC, uFog, uFogC },
				vertexShader: /* glsl */`uniform float uT, uK; varying vec2 vP; varying float vR, vD;
					void main() { float h = position.y, r = (3.8 + 36. * pow(h, 1.8) + 5. * exp(-h * 20.)) * ${scale.toFixed(2)} * (.35 + .65 * uK); vec3 p = vec3(position.x * r, h * ${H.toFixed(1)}, position.z * r);
						p.x += sin(h * 5. - uT * .8) * 7. * h + sin(h * 11. - uT * 1.7) * 1.4 * h; p.z += cos(h * 4. - uT * .6) * 7. * h; p.y = mix(${H.toFixed(1)}, p.y, smoothstep(0., .8, uK + h * .3)); // it reaches down from the cloud
						vec4 v = modelViewMatrix * vec4(p, 1.); vec3 n = normalize(normalMatrix * vec3(position.x, 0., position.z)); vR = abs(dot(n, normalize(v.xyz))); vP = vec2(atan(position.z, position.x), h); vD = -v.z; gl_Position = projectionMatrix * v; }`,
				fragmentShader: /* glsl */`uniform float uT, uK, uFog; uniform vec3 uC, uFogC; varying vec2 vP; varying float vR, vD;
					float h2(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
					float n2(vec2 p, float w) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float a = mod(i.x, w), b = mod(i.x + 1., w); return mix(mix(h2(vec2(a, i.y)), h2(vec2(b, i.y)), f.x), mix(h2(vec2(a, i.y + 1.)), h2(vec2(b, i.y + 1.)), f.x), f.y); }
					void main() { float a = vP.x / 6.28318 + .5, sp = uT * (.75 - .45 * vP.y) + vP.y * 2.6; float n = n2(vec2((a + sp) * 8., vP.y * 26. - uT * 1.6), 8.) * .55 + n2(vec2((a + sp * 1.3) * 22., vP.y * 60. - uT * 2.6), 22.) * .45;
						float al = smoothstep(.12, .6, n + .22) * smoothstep(0., .5, vR) * ${dens.toFixed(2)} * uK * smoothstep(1., .72, vP.y); vec3 col = uC * (.55 + .75 * n) * mix(vec3(.80, .66, .50), vec3(1.), smoothstep(.0, .22, vP.y));
						float f = (1. - exp(-uFog * uFog * vD * vD)) * .55; gl_FragColor = vec4(mix(col, uFogC, f), al * (1. - f * .3)); }` });
			const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.userData.skip = true; o.renderOrder = 7; return o;
		};
		G.add(wall(1, .92), wall(1.45, .42), wall(.6, .9));
		// what it has already picked up
		const N = few ? 60 : 170, bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, .12, .6), new THREE.MeshStandardMaterial({ roughness: .9 }), N), seeds = []; bits.frustumCulled = false; bits.userData.skip = true;
		for (let i = 0; i < N; i++) { seeds.push([rand() * 6.28, rand(), .6 + rand() * .8, rand() * 9]); bits.setColorAt(i, new THREE.Color([0x4a3a28, 0x6e6a62, 0x2c2a28, 0x8a7a5c, 0x7c2e22][i % 5])); }
		const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
		G.add(bits); G.userData.skip = true; scene.add(G);
		funnel = { G, uT, uK, uC, uFog, uFogC, spin(t, k) { seeds.forEach(([a, h, w, r], i) => { const y = ((h + t * .035 * w) % 1), R = 3 + 6 * w + 24 * y * y, an = a - t * (2.6 - y) * w; p.set(Math.cos(an) * R, .4 + y * 52, Math.sin(an) * R); s.setScalar((.18 + .7 * w * w * (i % 7 ? .6 : 1.6)) * k); bits.setMatrixAt(i, m4.compose(p, q.setFromEuler(e.set(t * 3 * w + r, t * 2 + r, r)), s)); }); bits.instanceMatrix.needsUpdate = true; } };
	}
	// a line across the place where it began, passing close to it
	function track(ev) {
		const a = (ev.seed % 628) / 100, t = ev.e - 14, s = -210 + 6 * t, w = Math.sin(t * .17 + ev.seed) * 20 + 12, dx = Math.cos(a), dz = Math.sin(a);
		return [ev.x + dx * s - dz * w, ev.z + dz * s + dx * w];
	}
	function tornado(dt) {
		const ev = st.ev?.k === 'tornado' ? st.ev : null, k = ev ? ss(ev.e, 4, 16) * (1 - ss(ev.e, 98, 110)) : 0; T.on = k > .02 && !c.away(); T.k = k;
		if (T.on) { [T.x, T.z] = track(ev); if (!funnel) makeFunnel(); }
		if (funnel) funnel.G.visible = T.on && !c.inside();
		if (T.on && funnel.G.visible) {
			const F = funnel, n = c.night(); F.G.position.set(T.x, Math.max(-.4, groundY(T.x, T.z)), T.z); F.uT.value += dt; F.uK.value = k; F.uC.value.setRGB(.052, .052, .06).multiplyScalar(lerp(c.ultraOn() ? .5 : 1, .10, n) + st.flash * 2); F.uFog.value = scene.fog?.density || 0; if (scene.fog) F.uFogC.value.copy(scene.fog.color); F.spin(F.uT.value, k);
			if ((dustT -= dt) < 0) { dustT = c.isMobile ? .2 : .09; const a = rand() * 6.28, r = 3 + rand() * 6; c.smoke(new V3(T.x + Math.cos(a) * r, .6 + rand() * 2, T.z + Math.sin(a) * r), 0x8a7a66, 5 + rand() * 5, 1.6); }
		}
		if (T.on && k > .5) havoc(dt);
		fly(dt);
	}
	const pos9 = new V3();
	function havoc(dt) {
		const p = c.player(); if (c.inside()) return;
		if ((breakT -= dt) < 0) { breakT = .35; if (Math.hypot(T.x - camera.position.x, T.z - camera.position.z) < 220) { c.fxi()?.br.blast(pos9.set(T.x, 2, T.z), REACH); c.scare(pos9, 55, 'blast'); } }
		for (const q of c.cars) {
			if (q.fly || q.toss || q.wrecked || q.V.dev) continue; const dx = T.x - q.pos.x, dz = T.z - q.pos.z, d = Math.hypot(dx, dz) || 1; if (d > PULL) continue;
			if (d < REACH) { q.toss = { y: Math.max(.05, q.pos.y - Math.max(0, groundY(q.pos.x, q.pos.z))), vy: 7 + rand() * 6, t: 0, rx: 0, rz: 0, wx: (rand() - .5) * 5, wz: (rand() - .5) * 6 }; continue; }
			const f = (1 - d / PULL) ** 2 * 26 * dt; q.vel.x += dx / d * f - dz / d * f * .7; q.vel.y += dz / d * f + dx / d * f * .7;
		}
		for (const n of c.npcs) {
			if (n.dead || n.off || (n.stormT || 0) > game.time) continue; const dx = n.pos.x - T.x, dz = n.pos.z - T.z, d = Math.hypot(dx, dz); if (d > REACH) continue;
			n.stormT = game.time + 5; n.hp -= 55; c.bodyHit(n, null, new V3(-dz, d * .8, dx), 15); if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n, false); } else { n.fall = Math.max(n.fall || 0, 3); n.flee = 9; }
		}
		if (!p || p.dead || p.car || game.ride || game.drone || me9) return;
		const dx = T.x - p.pos.x, dz = T.z - p.pos.z, d = Math.hypot(dx, dz) || 1;
		if (d < REACH - 2) { me9 = { t: 0 }; p.vel.y = 8; p.onGround = false; c.toast('🌪 회오리에 휘말렸어요!'); }
		else if (d < PULL) { const f = (1 - d / PULL) ** 2 * 50 * dt; p.vel.x += (dx - dz * .6) / d * f; p.vel.z += (dz + dx * .6) / d * f; }
	}
	// the player inside the funnel: round and up, then let go
	function fly(dt) {
		if (!me9) return; const p = c.player(); if (!p || p.dead || p.car || game.ride || !outside()) { me9 = null; return; }
		me9.t += dt;
		if (me9.t < 2.4 && T.on) { const dx = T.x - p.pos.x, dz = T.z - p.pos.z, d = Math.hypot(dx, dz) || 1, pull = (d - 6) * 1.5; p.fall = 0; p.vel.set(-dz / d * 13 + dx / d * pull, me9.t < 1.5 ? 8 : 2, dx / d * 13 + dz / d * pull); p.onGround = false; p.yaw += dt * 7; game.shake = Math.max(game.shake || 0, .5); }
		else if (p.onGround || p.swim || me9.t > 8) { if (p.onGround && !p.swim) { c.hurt(38); c.knock(2.6); c.thud(1); } me9 = null; }
	}

	// ---------------------------------------------------------------- earthquake
	const Q = { k: 0, tick: 0, prop: 0, horn: 0, fell: false, id: null, dark: 0 }, rubble = []; let cracks = null;
	const strength = e => e < 7 ? 0 : e < 29 ? ss(e, 7, 9.5) * (1 - ss(e, 21, 29)) * (.8 + .2 * Math.sin(e * 2.3)) : e > 48 && e < 58 ? .5 * ss(e, 48, 49.5) * (1 - ss(e, 53, 58)) : 0; // and one aftershock
	function crackTex() {
		const cv = document.createElement('canvas'); cv.width = cv.height = 512; const g = cv.getContext('2d'); g.lineCap = 'round';
		const run = (x, y, a, len, w) => { while (len > 0 && w > .7) { const s = 9 + rand() * 14, nx = x + Math.cos(a) * s, ny = y + Math.sin(a) * s; g.strokeStyle = '#0b0a09'; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke(); g.strokeStyle = 'rgba(150,140,125,.5)'; g.lineWidth = w * .25; g.beginPath(); g.moveTo(x + w * .6, y + w * .6); g.lineTo(nx + w * .6, ny + w * .6); g.stroke(); x = nx; y = ny; len -= s; w *= .965; a += (rand() - .5) * 1.1; if (rand() < .13) run(x, y, a + (rand() < .5 ? -1 : 1) * (.5 + rand() * .8), len * .45, w * .6); } };
		run(256, 256, .2, 235, 13); run(256, 256, .2 + Math.PI, 235, 13); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
	}
	function crackRoads(seed) { // on the streets nearest to the player
		if (!cracks) { const m = new THREE.MeshStandardMaterial({ map: crackTex(), transparent: true, roughness: 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }); cracks = { im: new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), m, 26), t: 0 }; cracks.im.frustumCulled = false; cracks.im.receiveShadow = true; cracks.im.renderOrder = 1; scene.add(cracks.im); }
		const p = me(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new V3(0, 1, 0), near = nodesNear(p.x, p.z, 400).sort((a, b) => Math.hypot(RX[a[0]] - p.x, RZ[a[1]] - p.z) - Math.hypot(RX[b[0]] - p.x, RZ[b[1]] - p.z)).slice(0, 9); let n = 0;
		for (let i = 0; i < 200 && n < 26; i++) { const [a, b] = near[Math.floor(rand() * near.length)], along = (rand() - .5) * 54, off = (rand() - .5) * ROAD, h = rand() < .5, x = RX[a] + (h ? along : off), z = RZ[b] + (h ? off : along); if (surf(x, z) !== SURF.ROAD) continue; const s = 5 + rand() * 7; cracks.im.setMatrixAt(n++, m4.compose(new V3(x, .012 + n * .0004, z), q.setFromAxisAngle(up, rand() * 6.28), new V3(s, 1, s * .8))); }
		cracks.im.count = n; cracks.im.instanceMatrix.needsUpdate = true; cracks.t = 260; cracks.in = 0;
	}
	function quake(dt) {
		const ev = st.ev?.k === 'quake' ? st.ev : null, e = ev?.e ?? 0, k = ev && !c.away() ? strength(e) * (ev.k1 ?? 1) : 0; Q.k = k;
		if (cracks) { cracks.in = Math.min(1, cracks.in + dt / 5); cracks.t -= dt; cracks.im.visible = cracks.t > 0 && !c.inside(); cracks.im.material.opacity = cracks.in * clamp(cracks.t / 20, 0, 1); }
		for (let i = rubble.length - 1; i >= 0; i--) { const r = rubble[i]; if ((r.t -= dt) > 0) continue; rubble.splice(i, 1); c.smoke(new V3(r.x, .4, r.z), 0xb0a898, 2.6, 1.6); c.snd.at('stone', new V3(r.x, .3, r.z), .9); const p = c.player(); if (outside() && !p.car && !game.ride && Math.hypot(p.pos.x - r.x, p.pos.z - r.z) < 1.7 && p.pos.y < 2) { c.hurt(14); c.bodyHit(p, null, new V3(0, -1, 0), 5); c.thud(.8); } }
		Q.dark = Math.max(0, Q.dark - dt); const flick = Q.dark > 0 ? (Q.dark > 62 || Q.dark < 3) && rand() < .4 ? .6 : 0 : st.base > .8 && rand() < .03 ? .2 : 1; out.power = flick;
		if (!ev) { Q.id = null; return; }
		if (Q.id !== ev.seed && k > .3) { Q.id = ev.seed; if (outside()) { crackRoads(ev.seed); c.scare(me(), 90, 'blast'); } Q.dark = 65; Q.fell = false; }
		if (k <= .02) return;
		game.shake = Math.max(game.shake || 0, k * (c.inside() ? .7 : 1.1));
		if (!outside()) return;
		const p = c.player(), P = me(), F = c.fxi(); if (!F || game.ride) return;
		if ((Q.tick -= dt) < 0) {
			Q.tick = .4; const o = pos9.set(P.x + (rand() - .5) * 50, 2 + rand() * 12, P.z + (rand() - .5) * 50), list = F.br.paneAt(o, 9);
			for (let i = 0; i < 2 && list.length; i++) { const w = list.splice(Math.floor(rand() * list.length), 1)[0]; F.br.breakPane(w, new V3(w.nx * 1.5, 0, w.nz * 1.5)); if (rand() < .7) crumble(F, w); }
			for (const n of c.npcs) if (!n.dead && !n.off && !(n.fall > 0) && rand() < .05 * k && Math.hypot(n.pos.x - P.x, n.pos.z - P.z) < 45) { n.fall = 2.4; c.bodyHit(n, null, new V3(rand() - .5, 0, rand() - .5), 4); }
		}
		if ((Q.prop -= dt) < 0) { Q.prop = 1.3; const l = F.br.props.filter(q => !q.broken && Math.hypot(q.x - P.x, q.z - P.z) < 48); const q = l[Math.floor(rand() * l.length)]; if (q) F.br.snap(q, new V3((rand() - .5) * 5, 1, (rand() - .5) * 5), 4, q.K.h * .5); }
		if ((Q.horn -= dt) < 0) { Q.horn = .7 + rand(); const q = c.cars[Math.floor(rand() * c.cars.length)]; if (q && q !== p.car && !q.V.light && q.pos.distanceTo(P) < 60) c.snd.horn(.7, q.pos); }
		for (const q of c.cars) if (!q.V.light && Math.abs(q.vf) > 2 && q.pos.distanceTo(P) < 120) q.a += (rand() - .5) * .03 * k;
		if (!p.car && !p.swim) { p.vel.x += (rand() - .5) * 60 * k * dt; p.vel.z += (rand() - .5) * 60 * k * dt; if (!Q.fell && k > .8 && e > 12 && Math.hypot(p.vel.x, p.vel.z) > 4.5) { Q.fell = true; c.knock(2); } } // running is a bad idea
	}
	function crumble(F, w) { // pieces of the wall come down in front of it
		const at = new V3(w.x + w.nx * .5, w.y, w.z + w.nz * .5), n = 3 + Math.floor(rand() * 4); for (let i = 0; i < n; i++) { const s = .12 + rand() * .3; F.fx.board(at, new V3(w.nx * 1.4, -.5, w.nz * 1.4), 1, [0xb5aea2, 0x8d877c, 0x9a5a42][i % 3], s * 1.4, s * .8, s, 25); }
		c.smoke(at, 0xb0a898, 1.6, 1.4); if (rubble.length < 12) rubble.push({ x: w.x + w.nx * 1.4, z: w.z + w.nz * 1.4, t: Math.sqrt(w.y / 4.9) });
	}

	// ---------------------------------------------------------------- wind and people
	let hideT = 0, lee = 1, hurryT = 0, propT = 6; const _d = new V3(), _o = new V3();
	function wind(dt) {
		const w = st.wind, v = w.length(), p = c.player(); if (!p || p.dead || !outside()) return;
		if (v > 6) {
			if ((hideT -= dt) < 0) { hideT = .3; _d.copy(w).multiplyScalar(-1 / v); const q = p.pos; lee = raySolids(_o.set(q.x, q.y + 1.2, q.z), _d, 7) < 6.5 ? .12 : 1; } // a wall on the windward side
			if (!p.car && !game.ride && !p.swim && !(p.fall > 0) && v > 13) { const f = (v - 13) * lee * 1.25 * dt * (Math.hypot(p.vel.x, p.vel.z) < .5 ? .25 : 1) * (p.onGround ? 1 : .35); p.vel.x += w.x / v * f; p.vel.z += w.z / v * f; }
			const q = p.car; if (q && !q.toss && Math.abs(q.vf) > 4) { const f = v * v * .004 * lee * (q.V.bike ? 1.5 : 1) * dt; q.vel.x += w.x / v * f; q.vel.y += w.z / v * f; }
			const u = game.ride; if (u?.air && u.D.kind !== 'boat') { const k = u.D.kind === 'plane' && u.v < 1 ? 0 : .22; /* one stopped in the air stays put */ u.pos.x += w.x * k * dt; u.pos.z += w.z * k * dt; u.pos.y += Math.sin(game.time * 2.3) * v * .03 * dt; game.shake = Math.max(game.shake || 0, Math.min(.35, v * .01)); }
		}
		// a typhoon tears things off
		if (st.base > .7 && (propT -= dt) < 0 && c.fxi()) { propT = 2.5 + rand() * 5; const l = c.fxi().br.props.filter(q => !q.broken && q.key !== 'hydrant' && (q.K.solid !== 'pole' || rand() < .08) && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 55), q = l[Math.floor(rand() * l.length)]; if (q) c.fxi().br.snap(q, new V3(w.x * .35, 2, w.z * .35), 7, q.K.h * .8); }
		if ((hurryT -= dt) < 0) { hurryT = 1; if (WX[S.weather].rain > 1 || st.ev) for (const n of c.npcs) if (n.mind && !n.dead) n.mind.hurry = game.time + 2.2; } // nobody strolls
	}

	// ---------------------------------------------------------------- cars, called at the end of Car.update
	function car(q, dt) {
		const t = q.toss;
		if (t) {
			t.t += dt; const dx = T.x - q.pos.x, dz = T.z - q.pos.z, d = Math.hypot(dx, dz) || 1;
			if (T.on && t.t < 2.6 && d < 30) { const w = 12 + Math.min(8, d); q.vel.set(-dz / d * w + dx / d * (d - 8), dx / d * w + dz / d * (d - 8)); t.vy = lerp(t.vy, 7, dt * 2); } else t.vy -= 9.8 * dt;
			t.y += t.vy * dt; t.rx += t.wx * dt; t.rz += t.wz * dt; const g = Math.max(-.4, groundY(q.pos.x, q.pos.z));
			if (t.y <= 0 && t.vy < 0) { const v = Math.min(24, -t.vy + 5), l = q.vel.length() || 1; q.toss = null; q.tilt = q.roll = 0; q.pos.y = g; q.vel.multiplyScalar(.4); q.crash(v, { x: q.pos.x, z: q.pos.z }, { x: -q.vel.x / l, z: -q.vel.y / l }, 1.6); if (q === c.player()?.car) c.hurt(18); return; }
			q.pos.y = g + t.y; q.tilt = t.rx; q.roll = t.rz; return;
		}
		if (level <= 0) return; const w = depth(q.pos); if (w < .2) { if (q.stall && w < .05) q.stall = 0; return; }
		const big = q.V.H > 1.85 || q.V.wr > .4, v = q.vel.length(), k = Math.max(0, w - (big ? .35 : .15)) * (big ? 1.1 : 2.4); q.vel.multiplyScalar(Math.exp(-k * dt)); q.vf *= Math.exp(-k * dt);
		if (v > 4 && rand() < dt * 9 && q.obj.visible) { const l = q.V.L * .42 * (q.vf < 0 ? -1 : 1); c.waterFx.level(out.water); c.waterFx.splash(q.pos.x + Math.sin(q.a) * l, q.pos.z + Math.cos(q.a) * l, Math.min(1, v / 16)); if (q === c.player()?.car) c.splash(Math.min(.8, v / 20), true); }
		if (q !== c.player()?.car || big || q.V.light) return;
		if (w > .5) { q.stall = (q.stall || 0) + dt; if (q.stall > 7 && !q.stallSaid) { q.stallSaid = true; c.toast('엔진에 물이 들어갔어요 · 물이 빠지면 다시 움직여요'); } }
		if (q.stall > 7) q.vel.multiplyScalar(Math.exp(-3 * dt)); else q.stallSaid = false;
	}
	function update(dt) { if (!dt) return; flood(dt); tornado(dt); quake(dt); wind(dt); }
	return Object.assign(out, {
		update, car, depth, T, Q,
		wade: p => clamp(depth(p) / 1.2, 0, 1),
		spinning: () => !!me9, // a function: Object.assign would freeze a getter
		sound() { const d = T.on ? Math.hypot(T.x - camera.position.x, T.z - camera.position.z) : 999, near = clamp(1 - d / 230, 0, 1); return { wind: clamp(st.base * 1.1 * (.45 + .6 * st.gust), 0, 1) * .8 + near * .5, howl: clamp(st.base - .3, 0, .7) * .7 * st.gust + near * near * .6, quake: Q.k, rush: near }; },
		icons: () => T.on ? [{ x: T.x, z: T.z, col: '#9aa4b0', label: '🌪 토네이도', r: 11, area: PULL }] : [],
		camera() { const k = Q.k; if (k > .02) { const t = game.time; camera.rotateZ((Math.sin(t * 11) + Math.sin(t * 17.3)) * .007 * k); camera.position.y += Math.sin(t * 14.7) * .035 * k; } },
	});
}
