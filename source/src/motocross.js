// The dirt bike race on 응애산: two laps of a hilly trail with jumps, against three others. Everybody rides the same borrowed bike (dirtbike.js).
//  - trail.js knows the trail as numbers. Here it is built when somebody comes near: earth laid on the mountain (relief in land.js, so wheels,
//    feet and shadows need nothing of their own), its surface, stakes, arrow boards, bales, the start arch and the paddock. Gone again when far away.
//  - The race itself works like the car races (rally.js): points along the trail say who leads, drive() works the others' throttle and bars.
//  - The bike is lent: it stays with the player after the race as long as he rides near the trail, and then it is taken back. It is never sold.
// S.moto = { best: seconds, wins }
import * as THREE from 'three';
import { relief, groundY } from './land.js';
import { LINE, STEP, HALF, SKIRT, BOX, PADDOCK, heights, lift, near as nearTrail } from './trail.js';
import { makeVehicle, makeOccupant, SKINS, HAIRS } from './models.js';
import { number, freeNumbers, freeBikes, makeHelmet } from './dirtbike.js';
import { at, tint, join } from './xmaskit.js';
import { did } from './daily.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), { P, N } = LINE, LAPS = 2, TOTAL = N * LAPS, GRID = -7;
const PRIZE = [40000, 20000, 10000, 4000], RECORD = 10000, MINE = '#1f7ae0', RIVALS = [['먼지바람', '#e0341f', '7', .97], ['산토끼', '#f0b81e', '21', .9], ['진흙왕', '#2fa04a', '88', .83]];
const g = i => P[((i % N) + N) % N], dir = i => { const a = g(i - 1), b = g(i + 1); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// how fast each point can be taken
let FAST = null; function speeds() {
	if (FAST) return FAST; const { TURN } = heights(), V = FAST = new Float32Array(N); for (let i = 0; i < N; i++) V[i] = Math.min(20, Math.sqrt(8.5 / Math.max(Math.abs(TURN[i]), 1e-3))); for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) V[i] = Math.min(V[i], Math.sqrt(V[(i + 1) % N] ** 2 + 2 * 6 * STEP)); return V;
}

// ---------------------------------------------------------------- what one sees
function earth() {
	const S = 256, k = document.createElement('canvas'); k.width = k.height = S; const x = k.getContext('2d'), R = Math.random; x.fillStyle = '#8a6a49'; x.fillRect(0, 0, S, S);
	for (let i = 0; i < 1500; i++) { const v = R(); x.fillStyle = `rgba(${v < .5 ? '58,40,24' : '190,156,116'},${.05 + R() * .12})`; x.beginPath(); x.ellipse(R() * S, R() * S, 1 + R() * 7, 1 + R() * 10, R() * 3, 0, 7); x.fill(); }
	for (const u of [.2, .3, .41, .5, .58, .69, .8]) { const w = 5 + R() * 5; for (let y = 0; y < S; y += 2) { const o = Math.sin(y / S * Math.PI * 2 + u * 20) * 3.5; x.fillStyle = `rgba(48,32,18,${.08 + .07 * Math.sin(y / S * Math.PI * 2 * 3 + u * 40) + R() * .1})`; x.fillRect(u * S + o - w / 2, y, w, 2); x.fillStyle = 'rgba(206,172,130,.16)'; x.fillRect(u * S + o + w / 2, y, 2, 2); if (y % 4 < 2) { x.fillStyle = `rgba(34,22,12,${.06 + R() * .12})`; const q = R() * w * .4; x.fillRect(u * S + o - w / 2 + q, y, w - q - R() * 2, 2); } } } // ruts with the print of the tyres
	for (let i = 0; i < 90; i++) { const a = R() * S, b = R() * S, r = .8 + R() * 2; x.fillStyle = 'rgba(30,20,12,.5)'; x.beginPath(); x.arc(a + 1, b + 1, r, 0, 7); x.fill(); x.fillStyle = R() < .5 ? '#a89a88' : '#8d8173'; x.beginPath(); x.arc(a, b, r, 0, 7); x.fill(); }
	const t = new THREE.CanvasTexture(k); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function banner(text, sub, w, h, bg = '#12161a', fg = '#ffd23a') { const k = document.createElement('canvas'); k.width = w; k.height = h; const x = k.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.fillStyle = '#e0341f'; for (let i = -1; i < w / 24; i++) { x.beginPath(); x.moveTo(i * 24, h); x.lineTo(i * 24 + 12, h); x.lineTo(i * 24 + 20, h - 9); x.lineTo(i * 24 + 8, h - 9); x.fill(); } x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = fg; x.font = `900 ${h * (sub ? .44 : .58) | 0}px sans-serif`; x.fillText(text, w / 2, h * (sub ? .32 : .46), w * .94); if (sub) { x.fillStyle = '#f2f4f5'; x.font = `700 ${h * .23 | 0}px sans-serif`; x.fillText(sub, w / 2, h * .7, w * .94); } const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
function build(scene) {
	const { TURN } = heights(), G = new THREE.Group(), trash = [], keep = (...a) => { trash.push(...a); return a[0]; }, E = { f: lift, x0: BOX.x0, x1: BOX.x1, z0: BOX.z0, z1: BOX.z1 }; relief.add(E); G.userData.skip = true;
	const spot = (i, o) => { const a = dir(i), [x, z] = g(i); return [x + Math.cos(a) * o, z - Math.sin(a) * o, a]; };
	{ // the surface: a ribbon that follows the ground, darker and greener towards the grass
		const OFF = [-HALF - SKIRT + .2, -HALF - 1.9, -HALF - .7, -HALF + .3, -2.1, -1, 0, 1, 2.1, HALF - .3, HALF + .7, HALF + 1.9, HALF + SKIRT - .2], M = OFF.length, pos = [], uv = [], col = [], idx = [];
		for (let i = 0; i <= N; i++) for (const o of OFF) { const [x, z] = spot(i, o), e = clamp((Math.abs(o) - HALF) / SKIRT, 0, 1), n = .9 + .1 * Math.sin(x * .7) * Math.sin(z * .9); pos.push(x, groundY(x, z) + .025 - (e > .9 ? .16 : 0), z); uv.push(.5 + Math.sign(o) * (Math.abs(o) > HALF ? .5 - e * .16 : Math.abs(o) / HALF / 2), i * STEP / 7); col.push(n * (1 - e * .42), n * (1 - e * .2), n * (1 - e * .5)); }
		for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; idx.push(a, b, a + 1, a + 1, b, b + 1); }
		const q = keep(new THREE.BufferGeometry()); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); q.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); q.setIndex(idx); q.computeVertexNormals(); if (q.attributes.normal.getY(6) < 0) { const I = q.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } q.computeVertexNormals(); }
		const t = keep(earth()), m = keep(new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 2.2, vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), o = new THREE.Mesh(q, m); o.receiveShadow = true; G.add(o);
	}
	const mat = keep(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide })), many = (geo, list, cast = true) => { const m = new THREE.InstancedMesh(keep(geo), mat, list.length), o = new THREE.Object3D(); list.forEach(([x, y, z, ry, c, rz = 0], i) => { o.position.set(x, y, z); o.rotation.set(0, ry, rz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (c != null) m.setColorAt(i, new THREE.Color(c)); }); m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); G.add(m); trash.push(m); return m; };
	// stakes with a small flag
	{ const L = []; for (let i = 0; i < N; i += 6) for (const s of [-1, 1]) { const [x, z, a] = spot(i, s * (HALF + 1)); L.push([x, groundY(x, z), z, a, (i / 6 + (s > 0)) % 2 ? 0xff7a1a : 0xf4f5f2]); } const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute([0, .98, 0, 0, .72, 0, 0, .85, -.34], 3)); f.computeVertexNormals(); f.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 0], 2)); many(join([tint(new THREE.CylinderGeometry(.018, .022, 1.2, 6).translate(0, .4, 0), '#d8d2c0'), tint(f, '#ffffff')]), L, false); }
	// boards with an arrow and bales of straw round the outside of the bends
	const bales = []; { const A = [], B = []; for (let i = 0; i < N; i++) { const k = TURN[i]; if (Math.abs(k) < .028) continue; const s = -Math.sign(k); if (i % 2 === 0) { const [x, z, a] = spot(i, s * (HALF + 2.9)); B.push([x, groundY(x, z) + .28, z, a + (Math.random() - .5) * .16, i % 4 ? 0xffffff : 0xf2e6c8]); bales.push([x, z]); } if (i % 7 === 0) { const [x, z, a] = spot(i, s * (HALF + 4.1)); A.push([x, groundY(x, z), z, a + Math.PI, null, 0, s]); } }
		const bale = new THREE.BoxGeometry(.55, .56, 1.3, 2, 2, 4), q = bale.attributes.position; for (let i = 0; i < q.count; i++) { const j = Math.sin(q.getX(i) * 31 + q.getY(i) * 57 + q.getZ(i) * 23) * .025; q.setXYZ(i, q.getX(i) + j, q.getY(i) + j * .6, q.getZ(i) + j); } bale.computeVertexNormals(); many(join([tint(bale, '#c9a653'), tint(new THREE.BoxGeometry(.58, .59, .03).translate(0, 0, .32), '#8f3a22'), tint(new THREE.BoxGeometry(.58, .59, .03).translate(0, 0, -.32), '#8f3a22')]), B);
		for (const s of [-1, 1]) { const L = A.filter(q => q[6] === s); if (!L.length) continue; const W = [tint(new THREE.BoxGeometry(1.5, .62, .05).translate(0, 1.15, 0), '#14181c'), ...[-.5, .5].map(x => tint(new THREE.BoxGeometry(.06, 1.3, .06).translate(x, .5, -.05), '#8d9094'))]; for (const x of [-.42, 0, .42]) for (const u of [-1, 1]) W.push(tint(at(new THREE.BoxGeometry(.34, .1, .02), x, 1.15 + u * .1, .03, 0, 0, s * u * .78), '#ffb51e')); many(join(W), L); } }
	// the start: an arch over the trail and a chequered line on the ground
	{ const [x, z, a] = spot(0, 0), y = groundY(x, z), A = [], w = HALF + 1.5; for (const s of [-1, 1]) { for (const u of [-.25, .25]) for (const v of [-.25, .25]) A.push(tint(new THREE.CylinderGeometry(.05, .05, 6.2, 8).translate(s * w + u, 2.6, v), '#c9ced2')); for (let i = 0; i < 10; i++) for (const v of [-.25, .25]) { A.push(tint(at(new THREE.CylinderGeometry(.022, .022, .78, 5), s * w, .1 + i * .56, v, 0, 0, i % 2 ? .9 : -.9), '#aeb5ba')); } A.push(tint(new THREE.BoxGeometry(1.1, .5, 1.1).translate(s * w, -.05, 0), '#3a3f44')); }
		A.push(tint(new THREE.BoxGeometry(w * 2 + .9, 1.5, .36).translate(0, 5.1, 0), '#1b2025')); for (let i = 0; i < 24; i++) for (const r of [0, 1, 2]) A.push(tint(new THREE.BoxGeometry(.27, .012, .27).translate((i - 11.5) * .27, .05, (r - 1) * .27), (i + r) % 2 ? '#f2f3f0' : '#15181a'));
		const o = new THREE.Mesh(keep(join(A)), mat); o.position.set(x, y, z); o.rotation.y = a; o.castShadow = o.receiveShadow = true; G.add(o); const t = keep(banner('응애산 산악 오토바이', null, 512, 72)), bm = keep(new THREE.MeshStandardMaterial({ map: t, roughness: .6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 })), bq = keep(new THREE.PlaneGeometry(w * 2 + .7, 1.34)); for (const s of [0, 1]) { const b = new THREE.Mesh(bq, bm); b.position.set(x, y + 5.1, z); b.rotation.y = a + s * Math.PI; b.translateZ(.19); G.add(b); } }
	// the paddock: a tent, two bikes that wait on their stands, tyres, a board
	{ const { x, z } = PADDOCK, y = groundY(x, z), A = [], X = x - 9, dy = (u, v) => groundY(X - u, z - v) - y, red = '#d8341f', white = '#f2f3ef'; for (const u of [-3, 3]) for (const v of [-2, 2]) A.push(tint(new THREE.CylinderGeometry(.05, .05, 3.2, 8).translate(u, 1, v), '#d0d4d7'));
		const r = (u0, v0, u1, v1, c) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([u0, 2.5, v0, u1, 2.5, v1, 0, 3.7, 0], 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, .5, 1], 2)); q.computeVertexNormals(); return tint(q, c); }; A.push(r(-3.3, 2.3, 3.3, 2.3, red), r(3.3, -2.3, -3.3, -2.3, red), r(3.3, 2.3, 3.3, -2.3, white), r(-3.3, -2.3, -3.3, 2.3, white)); for (const [u, v, w, d] of [[0, 2.3, 6.6, .02], [0, -2.3, 6.6, .02], [3.3, 0, .02, 4.6], [-3.3, 0, .02, 4.6]]) A.push(tint(new THREE.BoxGeometry(w, .28, d).translate(u, 2.38, v), d < .1 ? red : white));
		A.push(tint(new THREE.BoxGeometry(1.8, .05, .7).translate(-1.6, .8, -1.5), '#b9bec2')); for (const u of [-2.4, -.8]) A.push(tint(new THREE.BoxGeometry(.05, .8 - dy(u, -1.5), .6).translate(u, .4 + dy(u, -1.5) / 2, -1.5), '#5a6066')); A.push(tint(new THREE.BoxGeometry(.5, .28, .32).translate(-2, .96, -1.5), red), tint(new THREE.CylinderGeometry(.12, .12, .34, 12).translate(-1.2, 1, -1.5), '#e8b41e')); for (let i = 0; i < 4; i++) A.push(tint(new THREE.TorusGeometry(.27, .065, 7, 20).rotateX(Math.PI / 2).translate(2.5, .07 + i * .13 + dy(2.5, -1.5), -1.5), '#1a1c1e'));
		const o = new THREE.Mesh(keep(join(A)), mat); o.position.set(X, y, z); o.rotation.y = Math.PI; o.castShadow = o.receiveShadow = true; G.add(o); for (const [i, col, n] of [[-1, MINE, '12'], [1, '#e0341f', '7']]) { const b = makeVehicle('dirt', col); number(b, n); b.position.set(X + i * 1.1, y, z - .2); b.rotation.y = Math.PI + .25; b.userData.body.rotation.z = -.16; G.add(b); trash.push({ dispose() { b.userData.head.dispose(); b.userData.tail.dispose(); } }); }
		const t = keep(banner('산악 오토바이 경주', '빌려 타기 무료 · 상대 3명 · 2바퀴', 256, 96)), s = new THREE.Mesh(keep(new THREE.PlaneGeometry(3.2, 1.2)), keep(new THREE.MeshStandardMaterial({ map: t, roughness: .6 }))), s2 = new THREE.Mesh(s.geometry, s.material); s.position.set(x + 4.6, y + 1.9, z + 3.4); s2.position.set(x + 4.6, y + 1.9, z + 3.26); s2.rotation.y = Math.PI; G.add(s, s2); const pole = new THREE.Mesh(keep(join([-1.3, 1.3].map(u => tint(new THREE.CylinderGeometry(.05, .05, 2.5, 8).translate(u, 1.25, -.06), '#8d9094')))), mat); pole.position.set(x + 4.6, y, z + 3.4); G.add(pole); }
	G.traverse(o => { o.updateMatrix(); o.matrixAutoUpdate = o.parent !== G && !o.isInstancedMesh ? o.matrixAutoUpdate : false; }); scene.add(G);
	return { G, E, bales, free() { relief.drop(E); scene.remove(G); for (const t of trash) t.dispose(); freeNumbers(); freeBikes(); } };
}

// c: what trips.js has
export function createMotocross(c) {
	const { S, game, cars, scene } = c; let T = null, R = null, bike = null, gate = null, lookT = 0, farT = 0; const D = () => S.moto && typeof S.moto === 'object' ? S.moto : S.moto = { best: null, wins: 0 };
	const far = q => Math.hypot(Math.max(BOX.x0 - q.x, 0, q.x - BOX.x1), Math.max(BOX.z0 - q.z, 0, q.z - BOX.z1));
	const drop = () => { if (!T) return; T.free(); T = null; };
	// as in rally.js: only near the last known place, as the trail comes back beside itself
	function follow(o, x, z, wide = 16) { let b = o.i, bd = 1e9; for (let k = -6; k <= wide; k++) { const p = g(o.i + k), d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = o.i + k; } } o.off = bd; if (bd < HALF + 9) o.i = b; }
	const put = (k, i, side, v = 0) => { const [x, z] = g(i), a = dir(i); k.pos.set(x + Math.cos(a) * side, 0, z - Math.sin(a) * side); k.pos.y = groundY(k.pos.x, k.pos.z); k.a = a; k.vel.set(Math.sin(a) * v, Math.cos(a) * v); k.vf = v; k.steerA = k.steer = k.yawV = k.tilt = k.roll = 0; k.drift = 0; k.wh = 0; k.aloft = false; if (k.lift) k.lift.vy = k.lift.t = 0; k.sync(); };
	const clearWay = () => { for (const o of cars.slice()) if (!o.modeCar && o !== bike && o !== c.player().car) { const q = nearTrail(o.pos.x, o.pos.z); if (!q || Math.abs(q[0]) > HALF + 1.5) continue; if (o.owned) { o.pos.set(PADDOCK.x + 9, 0, PADDOCK.z); o.pos.y = groundY(o.pos.x, o.pos.z); o.a = Math.PI / 2; o.vel?.set(0, 0); o.sync(); } else if (o.ai?.mode === 'traffic') c.spawnTraffic(o, true); else o.remove(); } };

	function drive(o, dt) {
		const k = o.car, V = speeds(); k.health = 100; follow(o, k.pos.x, k.pos.z); if (!R) return; if (R.t < 0) { k.throttle = 0; k.vel.set(0, 0); k.vf = 0; k.hand = true; return; } k.hand = false;
		const v = Math.max(0, k.vf), q = o.i + 2 + Math.round((3.5 + v * .38) / STEP), a = dir(q), p = g(q); let side = o.side; for (const w of [R.bike, ...R.foes.map(f => f.car)]) if (w !== k) { const dx = w.pos.x - k.pos.x, dz = w.pos.z - k.pos.z, f = dx * Math.sin(k.a) + dz * Math.cos(k.a); if (f > 0 && f < 7 && Math.hypot(dx, dz) < 8) side = dx * Math.cos(k.a) - dz * Math.sin(k.a) > 0 ? -1.7 : 1.7; }
		o.now += clamp(side - o.now, -dt * 2.6, dt * 2.6); const e = wrapA(Math.atan2(p[0] + Math.cos(a) * o.now - k.pos.x, p[1] - Math.sin(a) * o.now - k.pos.z) - k.a); k.steer = clamp(-e * 2.4, -1, 1);
		const lead = (o.i - R.me.i) * STEP, tie = clamp(1 - lead / 260, .8, 1.12); let goal = Math.min(V[((o.i + 1) % N + N) % N], V[((o.i + 3) % N + N) % N]) * o.skill * tie * Math.sqrt(c.wet()); if (Math.abs(e) > .5) goal = Math.min(goal, 7); if (o.i >= TOTAL) goal = 9;
		k.throttle = clamp((goal - k.vf) * .6, -1, 1); k.ai.queue = false; o.stuck = R.t > 1 && v < 1.5 && o.i < TOTAL ? (o.stuck || 0) + dt : 0; if (o.stuck > 1.6 || o.off > HALF + 3.5) { o.stuck = 0; put(k, o.i, o.side * .5, 6); }
		if (o.i >= TOTAL && o.end == null) { o.end = R.t; R.done++; }
	}
	function begin() {
		const why = c.blocked(); if (why) { c.toast(why); return; } const p = c.player(); if (p.car?.taxi) { c.toast('택시에서 내린 뒤에 시작하세요'); return; } if (!T) T = build(scene); if (p.car && p.car !== bike) { const k = p.car; c.leave(); if (k.owned || !k.V.light) { k.pos.set(PADDOCK.x + 9, 0, PADDOCK.z); k.pos.y = groundY(k.pos.x, k.pos.z); k.a = Math.PI / 2; k.vel?.set(0, 0); k.vf = 0; k.hand = true; k.sync(); } }
		if (!bike || !cars.includes(bike) || bike.wrecked) { bike = new c.Car('dirt', MINE, p.pos.x, p.pos.z, 0, {}); bike.oneOff = bike.modeCar = true; number(bike.obj, '12'); } if (p.car !== bike) c.board(bike); bike.gear = 'D'; bike.health = 100; bike.ap = null; bike.racing = true; bike.fuel = Math.max(bike.fuel ?? 99, 9); clearWay();
		R = { bike, t: -3.6, me: { i: GRID, off: 0 }, foes: [], done: 0, beep: 4 }; put(bike, GRID, .9);
		RIVALS.forEach(([name, col, n, skill], k) => { const side = [-.9, 2.5, -2.5][k], i = GRID - [0, 2, 2][k], f = new c.Car('dirt', col, 0, 0, 0, { ai: { mode: 'racer' }, driver: 'npc' }); f.V = { ...f.V, speed: 30, acc: 10, grip: 11, brake: 15 }; f.modeCar = f.racing = true; number(f.obj, n);
			f.clearOcc(); const r = makeOccupant({ shirt: col, pants: '#22262b', skin: SKINS[k], hair: HAIRS[0] }), h = makeHelmet(col); h.position.set(0, .8, .01); r.add(h); r.position.set(0, .76, -.14); f.obj.userData.body.add(r); f.occ.push(r);
			const o = { name, skill, side: side * .6, now: side * .6, car: f, i }; f.ai.drive = dt => R && drive(o, dt); put(f, i, side); R.foes.push(o); });
		c.snap(); c.toast(`🏁 응애산 산악 오토바이 · 상대 3명 · ${LAPS}바퀴`);
	}
	function clean() { const r = R; R = null; if (gate) gate.visible = false; if (r) { r.bike.racing = false; for (const o of r.foes) o.car.remove(); } }
	const place = () => 1 + R.foes.filter(o => o.end != null || o.i > R.me.i).length;
	function finish() {
		const t = Math.round(R.t * 100) / 100, n = 1 + R.foes.filter(o => o.end != null).length, d = D(), rec = d.best == null || t < d.best, pay = PRIZE[n - 1] + (rec && d.best != null ? RECORD : 0); if (rec) d.best = t; if (n === 1) d.wins = (d.wins || 0) + 1;
		S.cash += pay; did('rally'); if (n === 1) did('podium'); c.toast(`${['🥇', '🥈', '🥉', '🏁'][n - 1]} ${n}등 · ${clock(t)} · 상금 ${c.fmt(pay)}${rec ? ' · 최고 기록!' : ''}`); c.sfx(n === 1 ? 1320 : 880); c.save(); clean();
	}
	function giveBack(say) { const b = bike; bike = null; if (!b) return; if (c.player().car === b) c.leave(); b.remove(); if (say) c.toast('오토바이를 반납했어요'); }
	function mark() { // an arch of light over the trail ahead
		if (!gate) { gate = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 32, Math.PI), new THREE.MeshBasicMaterial({ color: 0x4adfff, transparent: true, opacity: .75, fog: false })); gate.userData.skip = true; scene.add(gate); } const G = 22, k = Math.min(TOTAL, (Math.floor(Math.max(0, R.me.i) / G) + 1) * G), [x, z] = g(k); gate.visible = true; gate.material.color.setHex(k >= TOTAL ? 0xffd23a : 0x4adfff); gate.position.set(x, groundY(x, z), z); gate.rotation.y = dir(k); gate.scale.setScalar(HALF + .4); R.gate = { x, z };
	}
	function bump() { // into the straw
		if (!T || !bike || c.player().car !== bike || bike.aloft) return; for (const [x, z] of T.bales) { const dx = bike.pos.x - x, dz = bike.pos.z - z, d = Math.hypot(dx, dz); if (d > 1) continue; const v = bike.vel.length(); bike.pos.x = x + dx / (d || 1); bike.pos.z = z + dz / (d || 1); const n = bike.vel.x * dx + bike.vel.y * dz; if (n < 0) { bike.vel.multiplyScalar(.45); bike.vf *= .45; if (v > 5) { c.noise(.3, 'lowpass', 300, .2, 1); c.shake(.25); } } return; }
	}
	function update(dt) {
		const p = c.player(), at = p.car ? p.car.pos : p.pos, d = far(at); if (T && d > 430) drop(); else if (!T && d < 340 && !game.inside && (lookT -= dt) < 0) { lookT = .5; T = build(scene); }
		if (T) T.G.visible = d < (c.light ? 300 : 400);
		if (bike) { bump(); if (!cars.includes(bike)) bike = null; else if (!R) { const away = p.car === bike ? d > 140 : Math.hypot(bike.pos.x - p.pos.x, bike.pos.z - p.pos.z) > 45 || bike.wrecked; farT = away ? farT + dt : 0; if (farT > (p.car === bike ? 4 : 1.5)) { farT = 0; giveBack(true); } else if (away && p.car === bike) return `↩️ 산길로 돌아가지 않으면 오토바이를 반납해요 (${Math.ceil(4 - farT)})`; } }
		c.hat?.(!!bike && p.car === bike ? MINE : null);
		if (!R) return ''; const k = R.bike, k0 = R.t; if (p.dead || k.wrecked) { clean(); c.toast('경주 실패'); return ''; } if (p.car !== k) { clean(); c.toast('오토바이에서 내려서 경주가 끝났어요'); return ''; } k.health = 100;
		R.t += dt; if (R.t < 0) { k.vel.set(0, 0); k.vf = 0; const n = Math.ceil(-R.t); if (n < R.beep && n <= 3) { R.beep = n; c.tone(520, .16, 'sine', .1); } mark(); return `🏁 ${n > 3 ? '준비' : n}`; } if (k0 < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발!'); }
		follow(R.me, k.pos.x, k.pos.z, 16 + Math.ceil(Math.abs(k.vf) * dt / STEP * 1.5)); mark(); if (R.me.i >= TOTAL) { finish(); return ''; }
		if (R.done === 3) { R.late = (R.late ?? 40) - dt; if (R.late < 0) { clean(); c.toast('시간이 너무 오래 걸려서 경주가 끝났어요'); return ''; } }
		R.lost = R.me.off > HALF + 5 ? (R.lost || 0) + dt : 0; if (c.pressed.has('r') || R.lost > 5) { R.lost = 0; put(k, R.me.i, 0); c.snap(); }
		return `🏁 ${place()}등 · ${clock(R.t)} · ${clamp(1 + Math.floor(R.me.i / N), 1, LAPS)}/${LAPS}바퀴`;
	}
	return {
		update, begin, get on() { return !!R; }, get state() { return { R, T, bike }; }, put, follow, dir, g,
		stop() { clean(); }, spot: PADDOCK,
		// loose earth under the wheels?
		dirt: (x, z) => { if (!T || x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return false; const q = nearTrail(x, z); return !!q && Math.abs(q[0]) < HALF + 1.4; },
		prompt() {
			if (R) return R.t > 2 && (R.me.off > HALF + .5 || Math.abs(R.bike.vf) < 2) ? '<kbd>R</kbd> 길로 돌아가기' : ''; const p = c.player(), q = p.car ? p.car.pos : p.pos; if (Math.hypot(q.x - PADDOCK.x, q.z - PADDOCK.z) > (p.car ? 9 : 5) || p.car && Math.abs(p.car.vf) > 9) return ''; if (c.pressed.has('r')) { begin(); return ''; } const b = D().best; return `<kbd>R</kbd> 산악 오토바이 경주${b == null ? '' : ` · 최고 ${clock(b)}`}${p.car ? '' : ' · 오토바이는 빌려줘요'}`;
		},
		icons: () => R ? [{ ...R.gate, col: '#4adfff', label: '다음 지점', r: 7 }, ...R.foes.map(o => ({ x: o.car.pos.x, z: o.car.pos.z, col: o.car.color, label: o.name, r: 6, near: true }))] : [],
		todo: () => [['🏍 산악 오토바이 경주', `응애산 기슭 · 상대 3명 · 1등 ${c.fmt(PRIZE[0])}${D().best == null ? '' : ` · 최고 ${clock(D().best)}`}`, PADDOCK]],
	};
}
