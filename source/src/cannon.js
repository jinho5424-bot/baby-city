// The orbital cannon 「낙성」. Whoever stands at the desk of the space command (warbase.js) can pay a fortune for one single shot: the big
// map opens, a spot is marked, the aiming tower sends its beam up, and nine seconds later a column of light falls out of the sky.
// The widest and hardest blow in the game. The design is our own. One shot at a time for everybody in the same server.
import * as THREE from 'three';
import { groundY, districtName } from './world.js';
import { MAP } from './land.js';
import { TOWER_AT, CONSOLE } from './warbase.js';

const V3 = THREE.Vector3, R = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
// ---------------------------------------------------------------- everything that sets the price and the strength
export const SHOT = {
	name: '낙성', price: 900000000,
	r: 1000,          // metres that the wave runs outwards
	dmg: 400000,      // in the middle; never less than a third of it at the rim
	fall: 9,          // seconds from the button to the blow
	wave: 6,          // seconds the wave needs to the rim
	rest: 45,         // seconds until the desk takes the next order
	pvp: 90,          // another player is only hurt if he attacked the one who fires within so many seconds (the suit's rule), never a crew mate
};
const UP = 2.2, EYE = 3.4, BEAM = 3.6, CINE = SHOT.fall + 9.5, AFTER = 70, SKY = 1500, HIGH = 430, CR = 120; // when the tower's beam starts, when the eye opens, how long the column stands, how long the film is, how long the ground glows; metres

const ADD = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
const NOISE = `float h1(vec2 p) { p = fract(p * vec2(.1031, .1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
	float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y); }`;
const VU = 'varying vec2 vU; varying vec3 vN, vE; void main() { vU = uv; vec4 q = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vE = -q.xyz; gl_Position = projectionMatrix * q; }';
// a column of light: brightest where one looks into its middle, with streaks that rush along it
const column = () => new THREE.ShaderMaterial({ ...ADD, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color() }, uSoft: { value: 1 }, uRun: { value: 1 }, uFull: { value: 0 }, uTop: { value: 0 } }, vertexShader: VU, fragmentShader: `uniform float uT, uK, uSoft, uRun, uFull, uTop; uniform vec3 uC; varying vec2 vU; varying vec3 vN, vE; ${NOISE}
	void main() { float f = abs(dot(normalize(vN + vec3(1e-5)), normalize(vE + vec3(1e-5)))); f = pow(clamp(f, 0., 1.), uSoft);
		float s = vn(vec2(floor(vU.x * 24.) * 7.1, vU.y * 26. + uT * 9. * uRun)) * .6 + vn(vec2(vU.x * 40., vU.y * 90. + uT * 22. * uRun)) * .4;
		float a = clamp(f * (.36 + 1.08 * s) * uK * mix(1., pow(clamp(1. - vU.y, 0., 1.), 1.8), uTop), 0., 1.); if (a < .004) discard; gl_FragColor = vec4(min(uC * a, vec3(12.)), a * uFull); }` });
// the eye in the sky and the ring on the ground: turning segments, ticks and a sweep, drawn on one flat square
const dial = () => new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -7, uniforms: { uT: { value: 0 }, uK: { value: 0 }, uC: { value: new THREE.Color() }, uN: { value: 12 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uT, uK, uN; uniform vec3 uC; varying vec2 vQ;
	float band(float r, float a, float w) { float d = max(fwidth(r), 1e-4); return smoothstep(w + d, w, abs(r - a)); }
	void main() { float r = length(vQ), a = atan(vQ.y, vQ.x + 1e-6); if (r > 1.) discard; float w = 0.;
		w += band(r, .965, .012); w += band(r, .88, .022) * step(.32, fract((a + uT * .35) / 6.28318 * uN)); w += band(r, .74, .006);
		w += band(r, .66, .05) * step(.86, fract((a - uT * .22) / 6.28318 * uN * 3.)); w += band(r, .5, .014) * step(.5, fract((a - uT * .7) / 6.28318 * uN * .5)); w += band(r, .3, .008);
		w += step(abs(min(abs(vQ.x), abs(vQ.y))), .003) * step(.1, r) * step(r, .3) * .8; w += (1. - smoothstep(0., .06, r)) * .8;
		w += pow(fract((a + uT * 1.4) / 6.28318), 9.) * .3 * step(r, .96); w += (1. - r) * .1; w = clamp(w, 0., 1.5) * uK; if (w < .004) discard; gl_FragColor = vec4(uC * w, clamp(w, 0., 1.) * .35); }` });
// what is left: ground that glows in cracks and slowly goes black
const melt = () => new THREE.ShaderMaterial({ ...ADD, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, uniforms: { uT: { value: 0 }, uAge: { value: 0 }, uK: { value: 0 } }, vertexShader: 'varying vec2 vQ; void main() { vQ = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `uniform float uT, uAge, uK; varying vec2 vQ; ${NOISE}
	void main() { float r = length(vQ), n = vn(vQ * 9.) * .6 + vn(vQ * 23.) * .4, e = r + (n - .5) * .34; float burnt = 1. - smoothstep(.62, 1., e); if (burnt < .01) discard;
		float c = abs(vn(vQ * 15. + 4.) - .5) * 2., d = abs(vn(vQ * 34. + 9.) - .5) * 2., crack = max(1. - smoothstep(0., .16, c), (1. - smoothstep(0., .12, d)) * .6);
		float heat = clamp(1.25 - e * 1.35 - uAge * .9, 0., 1.), pool = 1. - smoothstep(0., .34 * (1. - uAge) + .001, e); float g = clamp(pool * (1. - uAge) + crack * heat, 0., 1.) * (.85 + .15 * sin(uT * 2.3 + n * 9.));
		vec3 hot = mix(vec3(1.4, .16, .02), vec3(5., 2.7, .9), g * g) * g; float a = burnt * uK * .93; gl_FragColor = vec4((vec3(.014, .012, .011) * (.5 + n) + hot) * a, a); }` });

export function createCannon(c) {
	const { S, game, scene, camera } = c, few = c.light, B = () => c.boom, C = CONSOLE, T = TOWER_AT; let K = null, shot = null, cine = 0, film = null, next = 0, dim = null;
	c.marker(C.x, groundY(C.x, C.z), C.z, 0xffb52a);

	// ---------------------------------------------------------------- the light, made at the first shot and kept
	function kit() {
		if (K) return K; const g = new THREE.Group(), cyl = new THREE.CylinderGeometry(1, 1, 1, few ? 20 : 36, 1, true).translate(0, .5, 0), flat = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
		const add = (geo, m, col, o = {}) => { if (m.uniforms.uC) m.uniforms.uC.value.setRGB(...col); for (const k in o) m.uniforms[k].value = o[k]; const q = new THREE.Mesh(geo, m); q.frustumCulled = false; q.visible = false; q.userData.skip = true; q.renderOrder = 8; g.add(q); return q; };
		K = { g, up: add(cyl, column(), [3.4, 2.5, 1.1], { uRun: -1, uSoft: 1.2, uFull: .5 }), upGlow: add(cyl, column(), [1.5, .8, .25], { uRun: -.5, uSoft: 2.4, uFull: .1 }), eye: add(flat, dial(), [3.2, 2.2, .9], { uN: 12 }), eye2: add(flat, dial(), [2.2, 2.6, 3.4], { uN: 7 }), mark: add(flat, dial(), [3.4, 1.3, .3], { uN: 24 }),
			core: add(cyl, column(), [5.6, 4.6, 3.1], { uSoft: .5, uFull: .95 }), feed: add(cyl, column(), [4.4, 3.4, 2], { uSoft: .8, uFull: .7 }), glow: add(cyl, column(), [3.6, 1.9, .7], { uSoft: 1.7, uFull: .35 }), veil: add(cyl, column(), [1.5, .6, .2], { uSoft: 3, uRun: .4, uFull: .08 }),
			guides: Array.from({ length: 6 }, () => add(cyl, column(), [3, 1.7, .5], { uSoft: 1, uFull: .3 })), rings: Array.from({ length: 5 }, () => add(new THREE.TorusGeometry(1, .06, 6, 36).rotateX(Math.PI / 2), column(), [3.4, 2.3, .8], { uSoft: .4, uFull: .4 })), hoops: Array.from({ length: 4 }, () => add(new THREE.TorusGeometry(1, .035, 6, 48).rotateX(Math.PI / 2), column(), [4, 2.6, 1.1], { uSoft: .4, uFull: .3 })), wave: add(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, .5, 0), column(), [2.6, 1.5, .7], { uSoft: .35, uRun: .12, uFull: .45, uTop: 1 }), melt: null };
		K.all = [K.wave, K.feed, K.up, K.upGlow, K.eye, K.eye2, K.mark, K.core, K.glow, K.veil, ...K.guides, ...K.rings, ...K.hoops]; scene.add(g); return K;
	}
	const show = (q, k) => { q.visible = k > .004; q.material.uniforms.uK.value = k; q.material.uniforms.uT.value = game.time % 600; };
	function burnt(p) { // a round sheet that lies on the ground, hills too
		if (K.melt) { K.melt.geometry.dispose(); K.melt.removeFromParent(); } const g = new THREE.PlaneGeometry(2, 2, 30, 30).rotateX(-Math.PI / 2), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i) * CR, z = q.getZ(i) * CR; q.setXYZ(i, x, groundY(p.x + x, p.z + z) - p.y + .1, z); }
		K.melt = new THREE.Mesh(g, K.meltM ||= melt()); K.melt.position.copy(p); K.melt.frustumCulled = false; K.melt.renderOrder = 2; K.melt.userData.skip = true; scene.add(K.melt);
	}

	// ---------------------------------------------------------------- the picture on the screen while it falls: dark edges, a clock, a button to leave
	function screen(on, text) {
		if (!on) { film?.remove(); film = null; return; }
		if (!film) {
			film = document.createElement('div'); film.style.cssText = 'position:absolute;inset:0;z-index:6;pointer-events:none;background:linear-gradient(#000 0 9%,transparent 9% 91%,#000 91%)';
			const t = document.createElement('b'), b = document.createElement('button'); t.style.cssText = 'position:absolute;left:0;right:0;bottom:11%;text-align:center;color:#ffe2a8;font:800 clamp(15px,2.4vmin + 6px,26px) system-ui;text-shadow:0 2px 10px #000,0 0 2px #000';
			b.type = 'button'; b.textContent = '건너뛰기'; b.style.cssText = 'position:absolute;right:max(16px,env(safe-area-inset-right));top:calc(9% + 12px);min-height:44px;padding:0 20px;border:1px solid #ffffff55;border-radius:22px;background:#0b1220cc;color:#fff;font:700 15px system-ui;pointer-events:auto'; const go = e => { e.preventDefault(); e.stopPropagation(); leave(); }; b.addEventListener('click', go); b.addEventListener('touchend', go, { passive: false }); for (const k of ['pointerdown', 'mousedown', 'touchstart']) b.addEventListener(k, e => e.stopPropagation());
			film.append(t, b); film.t = t; document.body.append(film);
		}
		if (film.t.textContent !== text) film.t.textContent = text;
	}
	function dark(k) { if (!dim && k <= 0) return; if (!dim) { dim = document.createElement('div'); dim.style.cssText = 'position:absolute;inset:0;z-index:3;pointer-events:none;background:#030714'; document.body.append(dim); } dim.style.opacity = k.toFixed(3); if (k <= 0) { dim.remove(); dim = null; } }
	function leave() { if (!cine) return; cine = 0; screen(false); dark(0); c.snap(); }

	// ---------------------------------------------------------------- the order: a spot on the big map, then the money
	const why = () => c.deskWhy() || (shot && shot.t < SHOT.fall + SHOT.wave ? '우주 캐논이 이미 발사됐어요' : game.time < next ? `포신을 식히는 중 · ${Math.ceil(next - game.time)}초` : S.cash < SHOT.price ? `${c.fmt(SHOT.price - S.cash)} 더 필요해요` : '');
	const inMap = (x, z) => Number.isFinite(x) && Number.isFinite(z) && x > MAP.x0 && x < MAP.x1 && z > MAP.z0 && z < MAP.z1;
	const place = (x, z) => districtName(x, z);
	function aim() {
		const w = why(); if (w) { c.toast(`🛰 ${w}`); c.tone(200, .2, 'square', .05); return; }
		c.aimMap({ r: SHOT.r, core: CR, hint: `🛰 ${SHOT.name} · 떨어뜨릴 곳을 누르세요`, label: (x, z) => `🎯 ${place(x, z)} · 반경 ${SHOT.r / 1000}km`, sure: `정말 쏠까요? ${c.fmt(SHOT.price)}를 내요`, go: `발사 ${c.fmt(SHOT.price)}`, yes: '발사!', ok: inMap, fire });
	}
	function fire(x, z) {
		const w = why(); if (w || !inMap(x, z)) { c.toast(`🛰 ${w || '그곳은 쏠 수 없어요'}`); return false; }
		S.cash -= SHOT.price; S.starfall = (S.starfall || 0) + 1; c.save(); next = game.time + SHOT.rest + SHOT.fall;
		start(x, z, null); cine = 1e-3; c.toast(`🛰 ${c.fmt(SHOT.price)} 결제 · 우주 캐논 「${SHOT.name}」 발사 승인`); if (c.online.on) c.online.emit({ t: 'sc', p: [Math.round(x), Math.round(z)] }); return true;
	}
	// by: null for the player's own shot, else the id of the one who fired
	function start(x, z, by) { kit(); const p = new V3(x, Math.max(groundY(x, z), -.4), z); shot = { p, by, t: 0, hit: new Set(), n: 0, r: 0, sound: 0, blows: [], district: place(x, z) }; for (const q of K.all) q.visible = false; }

	// ---------------------------------------------------------------- the blow
	function strike(s) {
		const b = B(), d = s.p.distanceTo(camera.position), v = clamp(1.25 - d / 3200, .15, 1); burnt(s.p); c.cloud(s.p.clone()); b.shake(1); b.boom(v); b.thud(1); c.noise(.5 * v, 'lowpass', 300, 5, .4); c.noise(.3 * v, 'bandpass', 900, 2.6, .5); c.tone(38, 3.4, 'sawtooth', .16 * v); c.tone(55, 2.2, 'sine', .2 * v); b.breakAt(s.p, 90);
		for (let i = 0; i < (few ? 5 : 11); i++) { const a = R() * 6.283, r = 30 + R() * 230; s.blows.push([s.t + .25 + i * (few ? .5 : .26), s.p.x + Math.cos(a) * r, s.p.z + Math.sin(a) * r]); }
	}
	// a wave that runs outwards, so that a full street doesn't blow up in one frame
	function sweep(s, dt) {
		const b = B(), t = s.t - SHOT.fall; s.r = SHOT.r * Math.pow(clamp(t / SHOT.wave, 0, 1), .85); const me = c.player(), mine = s.by === null, flat = q => Math.hypot(q.x - s.p.x, q.z - s.p.z), power = d => SHOT.dmg * Math.max(.34, 1 - d / SHOT.r), fresh = (o, q) => { if (s.hit.has(o) || !(flat(q) <= s.r)) return false; s.hit.add(o); return true; };
		if (!s.boss) { const q = c.boss().spot(); if (q && flat(q) <= s.r) s.boss = c.boss().smite(mine ? null : s.by); } // does something only in the game that runs the boss
		if (!mine) return; // everybody's own people, cars and army are left to the one who fired
		const quiet = game.noBlame; game.noBlame = true;
		try {
			for (const n of [...c.npcs]) if (!n.dead && fresh(n, n.pos)) { n.hp -= power(flat(n.pos)); if (n.pos.distanceTo(camera.position) < 160) b.knock(n, n.pos.clone().sub(s.p), 13); if (n.hp <= 0) { n.fallDir = 1; b.killNPC(n); } else n.flee = 8; }
			let k = 0; for (const o of c.cars) if (k < 1 && !o.wrecked && !o.owned && !o.V.dev && !o.V.light && o !== me.car && fresh(o, o.pos)) { k++; o.shotByPlayer = false; b.wreck(o, s.n++ % 8 > 0 || o.pos.distanceTo(camera.position) > 220); }
			for (const f of b.foes()) if (f.unit && fresh(f, f.pos)) b.hitFoe(f, SHOT.dmg);
			if (game.heli && !s.heli && flat(game.heli.pos) < s.r) { s.heli = true; game.heli.hp -= SHOT.dmg; }
			if (c.online.on) for (const r of c.online.remotes()) if (!r.s?.d && fresh('p' + r.id, r.pos) && !b.friendly(r) && game.pvp?.id === r.id && game.time - game.pvp.t < SHOT.pvp + SHOT.fall + SHOT.wave) c.online.hit(r, 5000, !!r.car);
		} finally { game.noBlame = quiet; }
	}

	// ---------------------------------------------------------------- every frame
	function draw(s, dt) {
		const t = s.t, k = kit(), F = SHOT.fall, top = groundY(T.x, T.z), at = (q, x, y, z, r, h) => { q.position.set(x, y, z); q.scale.set(r, h ?? r, r); };
		// the tower: rings of light climb, then its beam goes up
		k.rings.forEach((q, i) => { const u = (t * 1.1 + i / 5) % 1, on = clamp(t / 1.2, 0, 1) * (1 - ease((t - 5) / 1.5)); at(q, T.x, top + 6 + u * 62, T.z, 7.4 - u * 1.4, 4); show(q, on * Math.sin(u * Math.PI)); });
		const up = ease((t - UP) / .25) * (1 - ease((t - UP - 2.6) / .8)), wob = 1 + Math.sin(t * 47) * .06; at(k.up, T.x, top + 74, T.z, 2.4 * wob * (.4 + .6 * up), SKY); show(k.up, up); at(k.upGlow, T.x, top + 74, T.z, 8 * wob, SKY); show(k.upGlow, up * .8);
		// the eye opens above the target and lets six thin beams wander together
		const open = ease((t - EYE) / 2.2), shut = 1 - ease((t - F - BEAM) / 1.2), p = s.p, near = clamp((t - EYE) / (F - EYE), 0, 1); at(k.eye, p.x, p.y + HIGH, p.z, 30 + 150 * open); show(k.eye, open * shut); at(k.eye2, p.x, p.y + HIGH - 45, p.z, 16 + 84 * open); k.eye2.rotation.y = -t * .6; show(k.eye2, open * shut);
		k.guides.forEach((q, i) => { const a = i / 6 * 6.283 + t * (.5 + near * 1.6), r = 210 * (1 - ease(near)) + 4, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r; at(q, x, p.y - 2, z, 1.1 + near, HIGH); show(q, ease((t - EYE - .8 - i * .12) / .4) * (t < F ? 1 : 0)); });
		at(k.mark, p.x, p.y + .5, p.z, 40 + 110 * (1 - near) + Math.sin(t * 9) * 2); show(k.mark, t < F ? ease((t - EYE) / .6) * (.75 + .25 * Math.sin(t * (6 + near * 22))) : 0);
		// the column, hoops of pressure that run down it, and the ground afterwards
		const u = t - F, on = u < 0 ? 0 : ease(u / .07) * (1 - ease((u - BEAM + .9) / .9)), w = 32 * (1 + .1 * Math.sin(t * 61)) * (.35 + .65 * on); at(k.core, p.x, p.y - 3, p.z, w, HIGH); show(k.core, on); at(k.feed, p.x, p.y + HIGH, p.z, 5 + w * .28, SKY); show(k.feed, Math.max(on, open * shut * .35 * near)); at(k.glow, p.x, p.y - 3, p.z, w * 2.3, HIGH); show(k.glow, on); at(k.veil, p.x, p.y - 3, p.z, w * 5.4, HIGH); show(k.veil, on * .8);
		k.hoops.forEach((q, i) => { const v = (t * 1.7 + i / 4) % 1; at(q, p.x, p.y + HIGH * (1 - v), p.z, w * (1.7 + v * 1.8)); show(q, on * (1 - v * .4)); });
		{ const v = s.r / SHOT.r; at(k.wave, p.x, Math.min(p.y, .2) - 1, p.z, Math.max(1, s.r), 16 + 44 * Math.sin(Math.min(1, v * 1.6) * Math.PI * .5)); show(k.wave, u > 0 && u < SHOT.wave ? .85 * (1 - v) ** .55 * ease(u / .3) : 0); } // the wall of dust and light that the wave pushes along
		if (k.melt) { const m = k.meltM.uniforms, age = clamp(u / AFTER, 0, 1); m.uT.value = game.time % 600; m.uAge.value = age; m.uK.value = u < 0 ? 0 : clamp(u / .4, 0, 1) * (1 - ease((age - .85) / .15)); k.melt.visible = u >= 0 && age < 1; }
	}
	function say(s, dt) { // what is heard on the way down
		const b = B(), t = s.t, F = SHOT.fall, loud = cine || camera.position.distanceTo(s.p) < 1500 ? 1 : .35; if (t < F) { if ((s.sound -= dt) <= 0) { const u = t / F; s.sound = .62 - u * .46; c.tone(t < UP ? 420 : 620 + u * 500, .12, 'sine', .07 * loud); if (t > EYE) c.tone(70 + u * 90, .5, 'sawtooth', .05 * loud); } if (!s.w1 && t > UP) { s.w1 = 1; c.noise(.3 * loud, 'bandpass', 500, 2.6, .6); c.tone(110, 2.4, 'sawtooth', .09 * loud); if (cine) b.shake(.5); } if (!s.w2 && t > EYE + .4) { s.w2 = 1; c.tone(880, 1.6, 'sine', .05 * loud); c.tone(1320, 1.6, 'sine', .035 * loud); } }
	}
	function update(dt) {
		if (cine && c.player().dead) leave();
		if (cine) { cine += dt; if (c.pressed.has('f') && cine > .6 || cine > CINE || !shot) leave(); else { c.keys.clear(); c.pressed.clear(); c.touchState.mx = c.touchState.my = 0; c.mouse.left = c.mouse.right = false; const left = SHOT.fall - shot.t; screen(true, left > SHOT.fall - EYE ? `🛰 「${SHOT.name}」 조준 신호 송신` : left > 0 ? `${shot.district} · 낙하까지 ${Math.ceil(left)}` : `${shot.district} · 반경 ${Math.round(shot.r).toLocaleString()}m`); dark(left > 0 ? .42 * ease(shot.t / 2) : 0); } }
		const s = shot; if (!s) return; const t0 = s.t; s.t += dt; say(s, dt); draw(s, dt); const b = B();
		if (t0 < SHOT.fall && s.t >= SHOT.fall) strike(s);
		if (s.t >= SHOT.fall && s.t < SHOT.fall + SHOT.wave + 1.5) sweep(s, dt);
		if (s.t >= SHOT.fall && s.t < SHOT.fall + BEAM) { b.glow(s.p.clone().setY(s.p.y + 14), 0xffc070, 1400); if (camera.position.distanceTo(s.p) < s.r + 700) b.shake(.5); }
		while (s.blows.length && s.t >= s.blows[0][0]) { const [, x, z] = s.blows.shift(); c.fxBoom(new V3(x, groundY(x, z) + 1, z), 16); }
		if (!s.passed && s.r > 0 && s.r >= camera.position.distanceTo(s.p)) { s.passed = true; b.shake(1); c.noise(.4, 'lowpass', 420, 2.2, .5); b.thud(1); } // the wave runs over whoever looks on
		if (s.t > SHOT.fall + AFTER) { for (const q of K.all) q.visible = false; if (K.melt) K.melt.visible = false; shot = null; }
	}
	// the film: first the tower from below, then the target from a slow circle. Says whether it took the camera
	const eye = new V3(), to = new V3();
	function look() {
		if (!cine || !shot) return false; const s = shot, t = s.t;
		if (t < EYE) { const u = ease(t / EYE); eye.set(T.x - 58 + u * 8, groundY(T.x - 58, T.z - 74) + 3 + u * 2, T.z - 74 - u * 10); }
		else { const u = (t - EYE) / (CINE - EYE), a = (s.from ??= side(s.p)) + u * .6, r = 330 + u * 60; eye.set(s.p.x + Math.cos(a) * r, 0, s.p.z + Math.sin(a) * r); eye.y = Math.max(groundY(eye.x, eye.z), 0) + 105 + u * 75; }
		const j = (game.shake || 0) * 1.6; camera.position.copy(eye).add(to.set((R() - .5) * j, (R() - .5) * j, (R() - .5) * j)); camera.up.set(0, 1, 0); camera.lookAt(aimAt(s, t)); return true;
	}
	function side(p) { // where nothing tall stands between the camera and the blow
		let best = 2.2, far = -1; for (let i = 0; i < 12; i++) { const a = 2.2 + i * .524; let ok = 0; for (const k of [0, .3, .6]) { const o = new V3(p.x, p.y + 70, p.z), d = new V3(p.x + Math.cos(a + k) * 345, 125, p.z + Math.sin(a + k) * 345).sub(o), l = d.length(); ok += Math.min(1, c.raySolids(o, d.divideScalar(l), l) / l); } if (ok > far + .05) { far = ok; best = a; } } return best;
	}
	function aimAt(s, t) { if (t < EYE) return to.set(T.x, 26 + ease(t / EYE) * 70, T.z); return to.set(s.p.x, s.p.y + 250 - 160 * ease((t - EYE) / 3) + (t > SHOT.fall ? ease((t - SHOT.fall) / 5) * 45 : 0), s.p.z); }

	return {
		update, look, fire, aim, get on() { return cine > 0; }, get shot() { return shot; }, START: C,
		prompt() { const p = c.player(); if (p.car || Math.hypot(p.pos.x - C.x, p.pos.z - C.z) > 3) return ''; if (c.pressed.has('f')) { c.pressed.delete('f'); aim(); return ''; } const w = why(); return `<kbd>F</kbd> 우주 캐논 「${SHOT.name}」 · 한 발 ${c.fmt(SHOT.price)}${w ? ` · ${w}` : ''}`; },
		icons: () => shot && shot.t < SHOT.fall + SHOT.wave ? [{ x: shot.p.x, z: shot.p.z, col: '#ffb02a', label: '낙성이 떨어지는 곳', r: 9, area: SHOT.r }] : [],
		onEvent(m) {
			if (m.t !== 'sc') return false; const [x, z] = Array.isArray(m.p) ? m.p.map(Number) : []; if (!inMap(x, z) || shot && shot.t < SHOT.fall + SHOT.wave) return true;
			start(x, z, String(m.i)); const who = c.online.remotes().find(r => r.id === m.i); c.toast(`🛰 ${who?.name || '누군가'}님이 우주 캐논을 쐈어요 · ${shot.district}`); return true;
		},
	};
}
