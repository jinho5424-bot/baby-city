// The games at the amusement park: bumper cars, a shooting gallery, basketball and the strongman's hammer. buildFair() puts them on the
// lawn behind the castle, createFair() plays them. They move only while somebody is near.
import { did } from './daily.js';
import * as THREE from 'three';
import { CURB, DISTRICTS } from './land.js';

const V3 = THREE.Vector3, H = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const COL = [0xe8483a, 0x3a8ad8, 0xf2c23a, 0x4ab85a, 0x8a5ac8, 0xf28a2a, 0x38b8b0], CARS = 7, CAR_R = .98;
const DUCKS = 15, ROW = [[1.25, 1.7, .3], [2.15, -2.3, .26], [3, 3.1, .2]]; // height, speed, size of each row of targets
const RIM = .34, BALL = .13;

export function buildFair(t, { mesh, glow, move, SP, BX, CY }) {
	const { box, solid, sign, mats, painted, flat, scene, board } = t, [, , X, Z] = DISTRICTS.find(q => q[0] === 'theme'), F = t.world.fair = {};
	flat('court', X + 88, Z + 36, X + 200, Z + 47, CURB + .03, 0xe8c0a4, 5); board('미니게임 마당', X + 140, 4, Z + 45.5, 0, 6.4, '#4a2a8a', '#ffe08a');
	{ // bumper cars: a metal floor with a soft rim, lamps on the corner posts
		const a = F.arena = { x0: X + 90, z0: Z + 13, x1: X + 118, z1: Z + 34 }, y = CURB + .06, m = 14; box('metal', a.x0, 0, a.z0, a.x1, y, a.z1, 0x4a5058, 4); for (let k = 0; k <= m; k++) box('line', a.x0 + k * 2, y, a.z0, a.x0 + k * 2 + .05, y + .01, a.z1, 0x8a929a);
		for (const [p, q, r, s] of [[a.x0 - .4, a.z0 - .4, a.x1 + .4, a.z0], [a.x0 - .4, a.z1, a.x1 + .4, a.z1 + .4], [a.x0 - .4, a.z0, a.x0, a.z1], [a.x1, a.z0, a.x1 + .4, a.z1]]) { box('solidPaint', p, 0, q, r, .55, s, 0xd8301e); box('solidPaint', p, .55, q, r, .75, s, 0xf4f4f0); solid(p, q, r, s, .7, 'prop'); }
		const bulbs = []; for (const x of [a.x0, a.x1]) for (const z of [a.z0, a.z1]) { box('metal', x - .12, 0, z - .12, x + .12, 5, z + .12, 0xf2c23a); } for (let k = 0; k <= 28; k++) { const u = k / 28, s = 4.9 - Math.sin(u * Math.PI) * .7; for (const z of [a.z0, a.z1]) bulbs.push([SP(.1, 6, 4), COL[k % 7], [a.x0 + u * 28, s, z]]); if (k % 4 === 0) for (const x of [a.x0, a.x1]) bulbs.push([SP(.1, 6, 4), COL[k % 7], [x, s, a.z0 + u * 21]]); } const b = mesh(bulbs, glow); move((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, b, () => { }, 260);
		sign('범퍼카', (a.x0 + a.x1) / 2, 5.4, a.z1 + .1, 0, 5, '#d8301e', '#ffffff'); F.bump = { x: (a.x0 + a.x1) / 2, z: a.z1 + 2.2 };
		const shell = painted([[CY(.95, .95, .3, 20), 0x1c1e22, [0, .3, 0], [0, 0, 0], [.82, 1, 1.1]], [CY(.8, .86, .42, 20), 0xffffff, [0, .5, 0], [0, 0, 0], [.82, 1, 1.1]], [SP(.62, 14, 8), 0xffffff, [0, .62, .42], [0, 0, 0], [.95, .5, .9]], [BX(.86, .6, .16), 0xffffff, [0, .92, -.72], [-.15, 0, 0]], [BX(.7, .1, .55), 0x26282c, [0, .66, -.3]], [CY(.16, .16, .04, 14), 0x26282c, [0, 1, .3], [.9, 0, 0]], [CY(.02, .02, 2, 5), 0xb8bcc0, [0, 1.8, -.82]], [SP(.09, 8, 6), 0xf2d23a, [0, 2.8, -.82]], ...[-.3, .3].map(x => [SP(.09, 8, 6), 0xfff4c8, [x, .66, .98]])]);
		const skin = 0xe0ac86, torso = painted([[CY(.17, .2, .5, 12), 0xffffff, [0, .98, -.42], [-.12, 0, 0], [1, 1, .7]], ...[-1, 1].map(x => [CY(.055, .05, .58, 8), 0xffffff, [x * .19, 1.06, -.12], [1.35, 0, x * .1]])]), head = painted([[SP(.135, 14, 10), skin, [0, 1.42, -.42], [0, 0, 0], [.9, 1.1, 1]], [SP(.145, 14, 8, 0, Math.PI * 2, 0, 1.45), 0x241c18, [0, 1.45, -.45], [-.25, 0, 0]], ...[-1, 1].map(x => [SP(.05, 8, 6), skin, [x * .17, 1.1, .18]])]);
		const riders = [torso, head].map(g => { const m = new THREE.InstancedMesh(g, mats.vc, CARS - 1); m.frustumCulled = false; m.castShadow = true; m.visible = false; return m; }); for (let i = 0; i < CARS - 1; i++) riders[0].setColorAt(i, new THREE.Color([0x3a5a9a, 0xe8e4da, 0x8a3a3a, 0x2a2c30, 0x5a8a6a, 0xd8a23a][i])); // the other drivers sit in only while a game is on
		F.im = new THREE.InstancedMesh(shell, mats.vc, CARS); for (let i = 0; i < CARS; i++) F.im.setColorAt(i, new THREE.Color(COL[i])); F.im.castShadow = true; F.im.frustumCulled = false; F.cars = Array.from({ length: CARS }, (_, i) => ({ x: a.x0 + 4 + i % 4 * 6.4, z: a.z0 + 5 + (i / 4 | 0) * 10, a: i * 1.3, vx: 0, vz: 0, y })); const m4 = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), p = new V3(), o = new V3(1, 1, 1);
		F.drawCars = () => { F.cars.forEach((k, i) => F.im.setMatrixAt(i, m4.compose(p.set(k.x, k.y, k.z), q.setFromEuler(e.set(0, k.a, 0)), o))); for (const r of riders) { r.visible = !!F.live; for (let i = 1; i < CARS; i++) { F.im.getMatrixAt(i, m4); r.setMatrixAt(i - 1, m4); } r.instanceMatrix.needsUpdate = true; } F.im.instanceMatrix.needsUpdate = true; }; F.drawCars(); F.im.add(...riders); move((a.x0 + a.x1) / 2, (a.z0 + a.z1) / 2, F.im, () => { if (F.live) F.drawCars(); }, 260);
	}
	{ // shooting gallery
		const x = X + 134, z = Z + 34, w = 5; F.range = { x, z: z + 1.1, w, back: z - 13 }; box('woodProp', x - w, 0, z - .7, x + w, 1, z, 0xc84a3a, 2); box('solidPaint', x - w - .1, 1, z - .8, x + w + .1, 1.08, z + .1, 0xf4f0e4); solid(x - w, z - .7, x + w, z, 1, 'prop'); box('solidPaint', x - w, 0, z - 14, x + w, 4.6, z - 13.7, 0x1f3a5a); solid(x - w, z - 14, x + w, z - 13.7, 4.6, 'wall'); for (const s of [-1, 1]) { box('solidPaint', x + s * w - .1, 0, z - 14, x + s * w + .1, 4.6, z - 8, 0x2a4a70); solid(x + s * w - .1, z - 14, x + s * w + .1, z - 8, 4.6, 'wall'); box('metal', x + s * w - .1, 0, z - .6, x + s * w + .1, 4.4, z - .4, 0xf4f4f0); }
		for (let k = 0; k < 10; k++) box('awning', x - w + k, 4.4, z - 1.6, x - w + k + 1, 4.52, z + .6, k % 2 ? 0xf4f0e4 : 0xd8301e); ROW.forEach(([y]) => box('metal', x - w, y - .34, z - 12.7, x + w, y - .26, z - 12.5, 0xe8c33a)); sign('사격장', x, 5, z + .3, 0, 3.6, '#1f3a5a', '#ffe08a');
		const duck = painted([[SP(1, 12, 8), 0xffffff, [0, 0, 0], [0, 0, 0], [1, .78, .35]], [SP(.55, 10, 7), 0xffffff, [.62, .82, 0], [0, 0, 0], [1, 1, .5]], [new THREE.ConeGeometry(.2, .5, 7), 0xf28a2a, [1.24, .78, 0], [0, 0, -H]], [SP(.1, 6, 4), 0x16181a, [.8, .95, .26]], [CY(.45, .45, .06, 14), 0xd8301e, [-.1, 0, .36], [H, 0, 0]], [CY(.22, .22, .08, 12), 0xffffff, [-.1, 0, .37], [H, 0, 0]]]), im = new THREE.InstancedMesh(duck, mats.vc, DUCKS), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3(); im.frustumCulled = false; im.castShadow = true; F.ducks = Array.from({ length: DUCKS }, (_, i) => ({ row: i % 3, o: (i / 3 | 0) * 2 * w / 5, x: 0, y: 0, z: z - 12.4, down: 0 })); F.ducks.forEach((_, i) => im.setColorAt(i, new THREE.Color([0xf2d23a, 0xf4f4f0, 0xf07a9a][i % 3])));
		move(x, z - 8, im, (T, dt) => { F.ducks.forEach((d, i) => { const [y, v, r] = ROW[d.row], L = 2 * w - .8; d.x = x - L / 2 + (((d.o + T * v) % L) + L) % L; d.y = y; d.r = r; d.down = Math.max(0, d.down - dt); const fall = d.down > 0 ? Math.min(1, (1.6 - d.down) * 6, d.down * 5) : 0, dir = v > 0 ? 1 : -1; im.setMatrixAt(i, m4.compose(p.set(d.x, y - fall * r, d.z), q.setFromEuler(e.set(-fall * 1.4, 0, 0)), s.set(r * dir, r, r))); }); im.instanceMatrix.needsUpdate = true; }, 160);
	}
	{ // basketball
		const x = X + 156, z = Z + 34; F.hoop = { x, z: z + .6, cx: x, y: 3.05, cz: z - 6, bz: z - 6 - RIM - .12 }; flat('court', x - 4, z - 8, x + 4, z + 2, CURB + .04, 0xc87a3a, 5); flat('line', x - 4, z - .1, x + 4, z + .05, CURB + .07, 0xf4f4f0); box('metal', x - .1, 0, z - 8.1, x + .1, 3.6, z - 7.9, 0x3a3e42); box('metal', x - .06, 3.3, z - 8, x + .06, 3.42, z - 6.6, 0x3a3e42); solid(x - .2, z - 8.2, x + .2, z - 7.8, 3.6, 'pole'); sign('농구 던지기', x, 5, z - 8.2, 0, 3.6, '#c85a1e', '#ffffff');
		const g = mesh([[BX(1.9, 1.15, .05), 0xf8f8f6, [0, .42, 0]], [BX(.62, .06, .06), 0xd8301e, [0, .12, .01]], [BX(.62, .06, .06), 0xd8301e, [0, .58, .01]], [BX(.06, .5, .06), 0xd8301e, [-.3, .35, .01]], [BX(.06, .5, .06), 0xd8301e, [.3, .35, .01]], [new THREE.TorusGeometry(RIM, .022, 8, 28), 0xf2641e, [0, 0, RIM + .12], [H, 0, 0]], ...Array.from({ length: 12 }, (_, i) => { const a = i / 12 * Math.PI * 2; return [CY(.007, .007, .46, 4), 0xf4f4f0, [Math.cos(a) * RIM * .82, -.23, RIM + .12 + Math.sin(a) * RIM * .82], [-Math.sin(a) * .26, 0, Math.cos(a) * -.26]]; })]); g.position.set(x, 3.05, F.hoop.bz); move(x, z - 4, g, () => { g.position.x = F.hoop.cx; }, 200);
		F.balls = Array.from({ length: 5 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(BALL, 18, 12), new THREE.MeshStandardMaterial({ color: 0xc8602a, roughness: .8 })); b.castShadow = true; b.visible = false; scene.add(b); return { m: b, p: b.position, v: new V3(), t: 0 }; });
	}
	{ // strongman
		const x = X + 174, z = Z + 28; F.tower = { x, z: z + 1.9, y0: .7, y1: 7.4 }; box('solidPaint', x - .45, 0, z - .2, x + .45, 8, z, 0xf4f0e4); solid(x - .5, z - .3, x + .5, z + .6, 8, 'pole'); for (let k = 0; k < 10; k++) box('solidPaint', x - .45, .8 + k * .68, z, x - .2, .84 + k * .68, z + .02, 0x26282c); box('solidPaint', x - .05, .5, z, x + .05, 7.6, z + .05, 0x9aa0a4); box('solidPaint', x - .5, 0, z + .3, x + .5, .32, z + 1.2, 0xd8301e); sign('망치 힘자랑', x, 9, z, 0, 3.6, '#d8301e', '#ffe08a');
		const bell = mesh([[SP(.32, 16, 10), 0xf2c23a, [0, 0, 0], [0, 0, 0], [1, .9, .6]]]); bell.position.set(x, 7.8, z + .15); const puck = mesh([[CY(.17, .17, .12, 14), 0xd8301e, [0, 0, 0], [H, 0, 0]]]); puck.position.set(x, .7, z + .12); F.puck = puck; F.bell = bell; for (const m of [bell, puck]) move(x, z, m, T => { if (m === bell) bell.rotation.z = Math.max(0, (F.ring || 0) - T) * Math.sin(T * 60) * .3; }, 220);
	}
	for (const [n, q] of [['범퍼카', F.bump], ['사격장', F.range], ['농구 던지기', F.hoop], ['망치 힘자랑', F.tower]]) q.name = n; t.landmark('미니게임 마당', X + 140, Z + 41);
}

const clock = () => performance.timeOrigin / 1000 % 86400 + performance.now() / 1000;
export function createFair(c) {
	const { S, game, pressed, mouse, keys } = c, F = c.world.fair; let G = null, hammer = null;
	const GAMES = { bump: ['범퍼카', 10, 60], range: ['사격장', 10, 30], hoop: ['농구 던지기', 10, 45], tower: ['망치 힘자랑', 5, 0] };
	const ax = (a, b) => (keys.has(a) || keys.has(b) ? 1 : 0), stick = () => (c.isTouch() || c.touchState.stickId === 'pad') && c.touchState.stickId != null;
	function begin(id) {
		const [name, price, secs] = GAMES[id], why = c.blocked(); if (why) { c.toast(why); return; } if (S.cash < price) { c.toast(`한 판에 ${c.fmt(price)}예요`); return; } S.cash -= price; const p = c.player();
		G = game.fair = { id, name, t: secs, n: 0, cam: id === 'bump' ? 6.5 : id === 'tower' ? 5.5 : 2.4, cross: id === 'range' || id === 'hoop', shot: 0, wait: .4 }; pressed.delete('f'); mouse.clicked = false; c.tone(660, .12, 'sine', .08); c.snap();
		if (id === 'bump') { const a = F.arena; F.live = true; F.cars.forEach((k, i) => { k.x = a.x0 + 4 + i % 4 * 6.4; k.z = a.z0 + 5 + (i / 4 | 0) * 10; k.a = i * 1.3; k.vx = k.vz = 0; k.think = 0; }); p.camYaw = F.cars[0].a; p.camPitch = -.3; c.toast('다른 차를 세게 들이받으세요!'); }
		else { const q = F[id]; p.pos.set(q.x, CURB, q.z); p.yaw = p.camYaw = Math.PI; p.camPitch = id === 'range' ? 0 : id === 'hoop' ? .05 : .15; c.toast({ range: '오리를 쏘세요 · 위에 있을수록 점수가 커요', hoop: '사격 버튼(왼쪽 클릭)을 눌러 힘을 모으고 놓으면 던져요', tower: '막대가 가득 찼을 때 눌러 내리치세요 · 3번' }[id]); if (id === 'tower') { G.left = 3; G.wait = .5; } if (id === 'hoop') { G.row = 0; F.hoop.cx = F.hoop.x; } }
	}
	function leave() { const p = c.player(), q = F[G.id]; if (G.id === 'bump') { F.live = false; F.drawCars(); p.pos.set(q.x, CURB, q.z + .6); p.yaw = p.camYaw = 0; } if (hammer) hammer.visible = false; for (const b of F.balls) b.m.visible = false; F.puck.position.y = F.tower.y0; F.hoop.cx = F.hoop.x; G = game.fair = null; p.vel.set(0, 0, 0); p.aim = 0; c.snap(); }
	function done(pay, text, key) { const best = (S.fair ||= {})[key], rec = G.n > (best || 0); if (rec) S.fair[key] = G.n; S.cash += pay; did('fair'); c.toast(`${G.name} · ${text} · 상금 ${c.fmt(pay)}${rec ? ' · 최고 기록!' : ''}`); c.tone(990, .2, 'sine', .1); c.save(); leave(); }

	function bump(dt) {
		const p = c.player(), a = F.arena, L = F.cars, me = L[0]; G.t -= dt; G.shot = Math.max(0, G.shot - dt);
		L.forEach((k, i) => {
			let gas, turn; if (!i) { gas = stick() ? clamp(-c.touchState.my * 1.3, -1, 1) : ax('w', 'arrowup') - ax('s', 'arrowdown'); turn = stick() ? c.touchState.mx : ax('d', 'arrowright') - ax('a', 'arrowleft'); if (G.wait > 0) { G.wait -= dt; gas = 0; } }
			else { if ((k.think -= dt) <= 0) { k.think = 1 + Math.random() * 1.6; k.to = Math.random() < .3 ? me : L[Math.random() * CARS | 0]; k.rev = Math.hypot(k.vx, k.vz) < .5 && Math.random() < .6 ? .7 : 0; } k.rev -= dt; const to = k.to === k ? me : k.to, d = wrapA(Math.atan2(to.x - k.x, to.z - k.z) - k.a); turn = clamp(-d * 2, -1, 1); gas = k.rev > 0 ? -1 : .85; }
			k.a -= turn * 2.5 * dt * (gas < 0 ? -1 : 1) * (gas ? 1 : .5); const s = Math.sin(k.a), q = Math.cos(k.a); k.vx += s * gas * 11 * dt; k.vz += q * gas * 11 * dt; const f = k.vx * s + k.vz * q, r = k.vx * q - k.vz * s, g = Math.exp(-1.5 * dt), h = Math.exp(-3.2 * dt); k.vx = s * f * g + q * r * h; k.vz = q * f * g - s * r * h; k.x += k.vx * dt; k.z += k.vz * dt;
			for (const [v, w, lo, hi] of [['x', 'vx', a.x0, a.x1], ['z', 'vz', a.z0, a.z1]]) if (k[v] < lo + CAR_R || k[v] > hi - CAR_R) { const n = Math.abs(k[w]); k[v] = clamp(k[v], lo + CAR_R, hi - CAR_R); k[w] *= -.7; if (!i && n > 2) { c.thud(Math.min(.5, n / 12)); c.shake(n * .04); } }
		});
		for (let i = 0; i < CARS; i++) for (let j = i + 1; j < CARS; j++) { const A = L[i], B = L[j], dx = B.x - A.x, dz = B.z - A.z, d = Math.hypot(dx, dz) || 1e-3, m = CAR_R * 2; if (d >= m) continue; const x = dx / d, z = dz / d, o = (m - d) / 2; A.x -= x * o; A.z -= z * o; B.x += x * o; B.z += z * o; const va = A.vx * x + A.vz * z, vb = B.vx * x + B.vz * z, v = va - vb; if (v <= 0) continue; const J = v * .95; A.vx -= x * J; A.vz -= z * J; B.vx += x * J; B.vz += z * J; if (!i && v > 1.6) { c.thud(Math.min(.8, v / 9)); c.shake(Math.min(.6, v * .06)); if (va > 2 && va > -vb && G.shot <= 0) { G.shot = .35; const pt = v > 6 ? 2 : 1; G.n += pt; c.tone(pt > 1 ? 1180 : 880, .08, 'triangle', .1); } } }
		const y0 = p.yaw; p.pos.set(me.x - Math.sin(me.a) * .3, me.y + .28, me.z - Math.cos(me.a) * .3); p.yaw = me.a; p.camYaw += wrapA(me.a - y0); p.camYaw += wrapA(me.a - p.camYaw) * Math.min(1, dt * 1.5); p.pose({ sit: true }); if (G.t <= 0) done(Math.min(20000, G.n * 500), `${G.n}점`, 'bump');
	}
	function range(dt) {
		const p = c.player(); G.t -= dt; G.shot -= dt; p.yaw = p.camYaw; p.aim = 1; for (const t in p.guns) p.guns[t].visible = t === 'rifle' && c.view() !== 'first'; p.pose({ pitch: p.camPitch, twoHand: true, gun: 'rifle' });
		if (mouse.left && G.shot <= 0 && G.wait <= 0) {
			G.shot = .24; const { o, d } = c.aimRay(); let hit = null, bt = 60; for (const k of F.ducks) { if (k.down > 0) continue; const t = (k.z - o.z) / d.z; if (t < 0) continue; const x = o.x + d.x * t - k.x, y = o.y + d.y * t - k.y; if (x * x + y * y < (k.r * 1.25) ** 2 + k.r * .02 && t < bt) { bt = t; hit = k; } }
			const to = o.clone().addScaledVector(d, hit ? bt : Math.min(40, Math.max(1, (F.range.back - o.z) / Math.min(-.05, d.z)))), from = p.pos.clone().add(new V3(Math.sin(p.yaw) * .8, 1.4, Math.cos(p.yaw) * .8)); c.tracer(from, to); c.shotSound(from); if (hit) { hit.down = 1.6; const pt = [1, 2, 3][hit.row]; G.n += pt; game.hitMark = .15; c.tone(900 + pt * 180, .09, 'triangle', .12); }
		}
		G.wait -= dt; if (G.t <= 0) done(Math.min(25000, G.n * 300), `${G.n}점`, 'range');
	}
	function hoop(dt) {
		const p = c.player(), h = F.hoop; G.t -= dt; G.wait -= dt; if (G.t < 32) h.cx = h.x + Math.sin((32 - G.t) * .9) * 1.3; p.yaw = p.camYaw;
		if (mouse.left && G.wait <= 0) { G.pow = (G.pow || 0) + dt; } else if (G.pow) {
			const k = pw(G.pow), b = F.balls.reduce((a, q) => q.t < a.t ? q : a), e = clamp(p.camPitch + .84, .45, 1.25), v = 6.4 + 5 * k; G.pow = 0; G.wait = .35; b.t = clock(); b.live = true; b.in = false; b.m.visible = true; b.p.copy(p.pos).add(new V3(Math.sin(p.yaw) * .35, 2.05, Math.cos(p.yaw) * .35)); b.v.set(Math.sin(p.yaw) * Math.cos(e), Math.sin(e), Math.cos(p.yaw) * Math.cos(e)).multiplyScalar(v); p.punch = 1;
		}
		p.punch = Math.max(0, p.punch - dt * 2.5); p.aim = 0; p.pose({}); const n = new V3();
		for (const b of F.balls) if (b.live) for (let s = 0; s < 4; s++) {
			const q = dt / 4, y0 = b.p.y; b.v.y -= 9.8 * q; b.p.addScaledVector(b.v, q); const x = b.p.x - h.cx, z = b.p.z - h.cz, r = Math.hypot(x, z) || 1e-3;
			if (y0 >= h.y && b.p.y < h.y && r < RIM - .04 && !b.in) { b.in = true; G.row++; const pt = Math.min(4, G.row >= 3 ? 3 : 2); G.n += pt; c.tone(780 + G.row * 90, .14, 'sine', .12); game.hitMark = .15; b.v.multiplyScalar(.45); }
			n.set(x - x / r * RIM, b.p.y - h.y, z - z / r * RIM); const d = n.length(); if (!b.in && d < BALL + .022 && d > 1e-4) { n.divideScalar(d); b.p.addScaledVector(n, BALL + .022 - d); const vn = b.v.dot(n); if (vn < 0) { b.v.addScaledVector(n, -1.55 * vn); if (vn < -1) c.tone(240, .05, 'square', .03); } }
			if (Math.abs(x) < .95 + BALL && b.p.y > h.y - .16 - BALL && b.p.y < h.y + 1 + BALL && b.v.z < 0 && b.p.z < h.bz + .03 + BALL && b.p.z > h.bz - .15) { b.p.z = h.bz + .03 + BALL; b.v.z *= -.55; c.thud(.15); }
			if (b.p.y < CURB + BALL && b.v.y < 0) { b.p.y = CURB + BALL; b.v.y *= -.62; b.v.x *= .8; b.v.z *= .8; if (!b.in) { G.row = 0; b.in = true; } if (Math.abs(b.v.y) < .6) { b.live = false; } else c.thud(.12); }
		}
		if (G.t <= 0) done(Math.min(25000, G.n * 600), `${G.n}점`, 'hoop');
	}
	const pw = t => { const u = (t * .95) % 2; return u < 1 ? u : 2 - u; };
	function tower(dt) {
		const p = c.player(), T = F.tower; if (!hammer) { hammer = new THREE.Group(); const w = new THREE.MeshStandardMaterial({ color: 0x8a5a30, roughness: .7 }), m = new THREE.MeshStandardMaterial({ color: 0xc8301e, roughness: .4 }), a = new THREE.Mesh(new THREE.CylinderGeometry(.022, .026, .95, 8), w), b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .34, 14).rotateX(H), m); a.position.y = -.42; b.position.y = -.88; hammer.add(a, b); hammer.traverse(o => { o.castShadow = true; }); p.model.userData.handR.add(hammer); hammer.position.set(0, -.08, 0); hammer.rotation.x = -H; }
		hammer.visible = c.view() !== 'first'; p.yaw = Math.PI; G.wait -= dt; p.punch = Math.max(0, p.punch - dt * 2); p.aim = 0; p.pose({ melee: true });
		if (G.up == null) { if (G.left <= 0) { if (G.wait <= 0) done(G.n >= 300 ? 15000 : G.n * 30, `${G.n}점`, 'tower'); return; } G.osc = (G.osc || 0) + dt * (2.3 + (3 - G.left) * .7); if (mouse.clicked && G.wait <= 0) { G.up = G.osc; G.s = 0; p.punch = 1; G.hit = Math.round((1 - Math.abs(Math.cos(G.osc))) * 100); G.hit = G.hit > 95 ? 100 : G.hit; G.left--; c.thud(.8); c.shake(.35); } return; }
		G.s += dt; const top = T.y0 + (T.y1 - T.y0) * G.hit / 100, u = G.s / .7; F.puck.position.y = u < 1 ? T.y0 + (top - T.y0) * (1 - (1 - u) ** 2) : Math.max(T.y0, top - 7 * (G.s - .7) ** 2); if (u >= 1 && !G.rang) { G.rang = true; G.n += G.hit; if (G.hit === 100) { F.ring = clock() + 1; for (const f of [1568, 2093, 2637]) c.tone(f, .9, 'sine', .09); c.toast('🔔 땡! 만점이에요'); } else c.toast(`💪 ${G.hit}점`); } if (u > 1 && F.puck.position.y <= T.y0) { G.up = null; G.rang = false; G.wait = .3; }
	}
	const run = { bump, range, hoop, tower };
	return {
		// moves the player while a game is on
		hold(dt) { if (!G) return false; const p = c.player(); if (p.dead) { leave(); return false; } p.vel.set(0, 0, 0); p.k = p.run = 0; p.onGround = true; p.model.visible = true; p.model.userData.head.visible = c.view() !== 'first'; for (const t in p.guns) p.guns[t].visible = false; p.vm.group.visible = false; run[G.id](dt); return true; },
		update() { if (!G) return ''; const bar = v => { const n = Math.round(v * 12); return '▮'.repeat(n) + '▯'.repeat(12 - n); }, s = `${G.n}점 · ${Math.ceil(G.t)}초`; return G.id === 'tower' ? `🔨 ${G.up == null && G.left ? bar(1 - Math.abs(Math.cos(G.osc || 0))) : '…'} · 남은 기회 ${G.left}번 · ${G.n}점` : G.id === 'hoop' ? `🏀 ${s}${G.pow ? ` · 힘 ${bar(pw(G.pow))}` : ''}` : `${G.id === 'bump' ? '🚗' : '🎯'} ${G.name} · ${s}`; },
		prompt() { if (G) { if (pressed.has('f')) { leave(); c.toast('그만뒀어요'); return ''; } return '<kbd>F</kbd> 그만하기'; } const p = c.player(); if (p.car) return ''; for (const id in GAMES) { const q = F[id]; if (Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < 2.4) { if (pressed.has('f')) { begin(id); return ''; } const b = S.fair?.[id]; return `<kbd>F</kbd> ${GAMES[id][0]} ${c.fmt(GAMES[id][1])}${b ? ` · 최고 ${b}점` : ''}`; } } return ''; },
		stop() { if (G) leave(); }, get on() { return !!G; }, begin, get state() { return G; },
	};
}
