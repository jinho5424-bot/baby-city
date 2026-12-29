// The second raid boss: 너울, an iron ray as wide as a street block that swims through the air over the city. It never stands still:
// it circles, lays rows of bombs, dives through whoever it is after, leaves mines in the air and shoots from its tail. Its four engines hang under the
// wings; without them it sinks low, lifts its head, and the big core shows in its open mouth.
import * as THREE from 'three';
import { materials, meshes, Parts, box, rbox, cyl, sph, tor, clamp, smooth, wrap, turn } from './bosskit.js';

const V3 = THREE.Vector3, HALF = Math.PI / 2, R0 = Math.random, lerp = (a, b, t) => a + (b - a) * t;
const SPAN = 17, HIGH = 27; // half its width; how high it flies

// one half of a wing between u0 and u1 (0 at the body, 1 at the tip): a thin blade shape, plates on top, pale below. s: 1 left, -1 right
const front = u => lerp(6.2, -3.2, u ** 1.5), back = u => lerp(-6.4, -5.4, u) + Math.sin(u * Math.PI) * 1.9, thick = u => lerp(1.35, .12, u ** .8), rise = u => .9 * u * u;
function wingParts(s, u0, u1) {
	const p = new Parts(), N = 8, C = 10, X = u => 2 + u * (SPAN - 2), x0 = X(u0), y0 = rise(u0);
	for (const [key, up] of [['iron', 1], ['belly', -1]]) {
		const pos = [], idx = []; for (let i = 0; i <= N; i++) { const u = u0 + (u1 - u0) * i / N, a = back(u), b = front(u), h = thick(u); for (let j = 0; j <= C; j++) { const v = j / C; pos.push(s * (X(u) - x0), rise(u) - y0 + up * h * Math.sin(Math.PI * v ** .7) ** .8 * .8 + (up > 0 && j % 3 === 1 ? .07 : 0), a + (b - a) * v); } }
		for (let i = 0; i < N; i++) for (let j = 0; j < C; j++) { const q = i * (C + 1) + j, w = q + C + 1; if (s * up > 0) idx.push(q, q + 1, w, q + 1, w + 1, w); else idx.push(q, w, q + 1, q + 1, w, w + 1); }
		let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g = g.toNonIndexed(); g.computeVertexNormals(); p.add(key, g);
	}
	const rib = (key, u, w, dy) => { const a = back(u), b = front(u); for (let k = 0; k < 4; k++) { const z0 = lerp(a, b, .08 + k * .22), z1 = lerp(a, b, .08 + (k + 1) * .22), v = (k + .5) * .22 + .08; p.add(key, box(w, w * .8, z1 - z0), [s * (X(u) - x0), rise(u) - y0 + thick(u) * Math.sin(Math.PI * v ** .7) ** .8 * .8 + dy, (z0 + z1) / 2]); } };
	rib('brass', u0 + (u1 - u0) * .3, .2, .08); rib('brass', u0 + (u1 - u0) * .75, .16, .06);
	for (let i = 0; i < 6; i++) { const u = u0 + (u1 - u0) * (i + .5) / 6, w = (X(u1) - X(u0)) / 6, z = front(u), k = (front(u + .02) - front(u - .02)) / (X(u + .02) - X(u - .02)); p.add('rust', rbox(w * 1.06, .34, .7, .1), [s * (X(u) - x0), rise(u) - y0, z - .1], [0, -s * Math.atan(k), 0]); if (i % 2) p.add('fire', box(w * .7, .09, .1), [s * (X(u) - x0), rise(u) - y0, z + .27], [0, -s * Math.atan(k), 0]); }
	for (let i = 0; i < 4; i++) { const u = u0 + (u1 - u0) * (i + .5) / 4; p.add('rust', rbox(.7, .12, 1.5, .05), [s * (X(u) - x0), rise(u) - y0, back(u) - .5]); }
	return p;
}
function bodyParts() {
	const p = new Parts(); p.add('iron', sph(1, 22, 14), [0, .3, 0], [0, 0, 0], [3.4, 1.9, 7]); p.add('belly', sph(1, 20, 12), [0, -.15, -.3], [0, 0, 0], [3.1, 1.75, 6.4]);
	for (let i = 0; i < 6; i++) { const z = 4 - i * 1.9, k = Math.sqrt(1 - (z / 7) ** 2); p.add('rust', rbox(3.1 * k, .4, 1.5, .12), [0, .35 + 1.86 * k, z], [z * .035, 0, 0]); p.add('brass', new THREE.ConeGeometry(.22, .9 + k * .5, 6), [0, .9 + 1.9 * k, z - .3], [-.5, 0, 0]); }
	for (const s of [-1, 1]) { p.add('iron', rbox(.9, .7, 4.2, .2), [s * 2.35, .5, 6.6], [0, -s * .16, 0]); p.add('rust', new THREE.ConeGeometry(.42, 2, 8), [s * 2.05, .5, 9.5], [HALF, 0, 0]); p.add('fire', sph(.34, 12, 9), [s * 2.5, 1.25, 4.4]); p.add('brass', tor(.42, .09), [s * 2.52, 1.25, 4.4], [0, HALF * .85, 0]); for (let i = 0; i < 4; i++) p.add('fire', box(.08, .1, .9), [s * 2.95, -.2 - i * .22, 1.6 - i * .4], [0, 0, 0]); } // horns, eyes, gills
	p.add('dark', cyl(2.05, 1.7, 1.4, 24), [0, -.25, 5.8], [HALF, 0, 0]); p.add('brass', tor(2.08, .2, 8, 30), [0, -.25, 6.5]); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; p.add('brass', new THREE.ConeGeometry(.17, .7, 5), [Math.sin(a) * 1.9, -.25 + Math.cos(a) * 1.9, 6.75], [HALF, 0, 0]); } // the mouth
	return p;
}
function engineParts() { const p = new Parts(); p.add('iron', cyl(1.5, 1.25, 1.5, 18, true), [0, 0, 0], [HALF, 0, 0]); p.add('brass', tor(1.5, .16), [0, 0, .75]); p.add('rust', tor(1.27, .13), [0, 0, -.75]); for (let i = 0; i < 3; i++) p.add('brass', box(2.7, .1, .16), [0, 0, .7], [0, 0, i * Math.PI / 3]); p.add('iron', rbox(.4, 1.3, .8, .1), [0, 1.75, 0]); p.add('fire', cyl(1.0, 1.0, .06, 16), [0, 0, -.7], [HALF, 0, 0]); return p; }

function make() {
	const M = materials({ iron: 0x24333e, rust: 0x15506a, brass: 0xb87a4a, fire: [3, 2, .35] }); M.belly = new THREE.MeshStandardMaterial({ color: 0x9aa6a8, metalness: .35, roughness: .55 });
	const g = new THREE.Group(), tilt = new THREE.Group(), wings = [], nodes = [], tail = []; g.userData.skip = true; g.add(tilt); tilt.add(meshes(bodyParts(), M));
	const nodeG = sph(.95, 18, 14), eg = engineParts();
	for (const s of [1, -1]) {
		const a = new THREE.Group(), b = new THREE.Group(), U = .5, X = u => 2 + u * (SPAN - 2); a.position.set(s * 2, .3, 0); a.add(meshes(wingParts(s, 0, U), M)); b.position.set(s * (X(U) - 2), rise(U), 0); b.add(meshes(wingParts(s, U, 1), M)); a.add(b); tilt.add(a); wings.push({ s, a, b });
		for (const [par, x, y, z] of [[a, 4, -2.6, .2], [b, 2.6, -2.1, -2]]) { const n = new THREE.Group(), m = new THREE.Mesh(nodeG, M.weak); n.position.set(s * x, y, z); n.add(meshes(eg, M), m); n.core = m; par.add(n); nodes.push(n); }
	}
	let par = tilt, z = -6.2; for (let i = 0; i < 7; i++) { const t = new THREE.Group(), p = new Parts(), r = .75 - i * .085; p.add('iron', cyl(r * .85, r, 2, 10), [0, 0, -1], [-HALF, 0, 0]); p.add('brass', tor(r * 1.05, .09), [0, 0, 0]); if (i % 2) p.add('rust', box(.1, .9 - i * .06, .9), [0, r + .2, -1], [.3, 0, 0]); if (i === 6) { p.add('rust', new THREE.ConeGeometry(.6, 2.2, 6), [0, 0, -3], [-HALF, 0, 0]); p.add('brass', tor(.62, .1), [0, 0, -2]); } t.position.z = z; t.add(meshes(p, M)); par.add(t); tail.push(t); par = t; z = -2; }
	const eye = new THREE.Mesh(sph(.42, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.6, .2), toneMapped: false })); eye.position.z = -4.2; par.add(eye);
	const core = new THREE.Mesh(sph(1.5, 20, 14), M.weak), doors = []; core.position.set(0, -.25, 5.6); tilt.add(core);
	for (const k of [1, -1]) { const d = new THREE.Group(), p = new Parts(); p.add('iron', sph(1, 18, 10), [0, 0, 0], [0, 0, 0], [2.05, 1, 1.5]); p.add('rust', rbox(1.9, .3, 1.6, .1), [0, k * .75, .35], [k * .35, 0, 0]); for (let i = 0; i < 5; i++) p.add('brass', new THREE.ConeGeometry(.15, .5, 5), [-1.2 + i * .6, k * -.1, 1.25 - Math.abs(i - 2) * .18], [k > 0 ? Math.PI : 0, 0, 0]); d.add(meshes(p, M)); d.position.set(0, -.25 + k * .75, 6.7); tilt.add(d); doors.push(d); } // jaws
	return {
		gate: 0, g, tilt, wings, tail, nodes, core, doors, eye, M,
		coreAt: v => core.getWorldPosition(v), eyeAt: v => eye.getWorldPosition(v), nodeAt: (i, v) => nodes[i].core.getWorldPosition(v), rack: v => tilt.localToWorld(v.set((R0() - .5) * 3, 2.4, -2 + R0() * 4)),
		setNode(i, on) { nodes[i].core.material = on ? M.weak : M.off; },
		free() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
	};
}

export const RAY = {
	id: 'ray', name: '너울', suit: 'tide', node: '날개 엔진', hint: '날개 밑에서 빛나는 엔진 4개를 부수세요', bodyR: 6.4, nodeR: 2, coreR: 2.6, make,
	begin(R) { R.b = { x: R.x, y: (R.g || 0) + HIGH, z: R.z, yaw: 0, pitch: 0, roll: 0, a: R0() * 6.28 }; },
	pos: (R, v) => v.set(R.b.x, R.b.y + R.y, R.b.z),
	balls(R, M, f) { const b = R.b, y = b.y + R.y, s = Math.sin(b.yaw), k = Math.cos(b.yaw), up = Math.sin(b.pitch); for (const t of [-4.5, 0, 4]) f(b.x + s * t, y - up * t, b.z + k * t, 2.3); for (const w of [-10.5, -6, 6, 10.5]) f(b.x + k * w - s * 1.5, y + .4 - w * Math.sin(b.roll || 0), b.z - s * w - k * 1.5, 1.5); },
	// everybody moves it the same way along a path that a cast has set; between those only the owner steers and the others follow
	move(A, dt) {
		const R = A.R, b = R.b, P = R.path; if (R.st === 'dying') { b.vy = (b.vy || 0) - 9 * dt; const g = A.groundY(b.x, b.z) + 1.5; if (b.y > g) { b.y = Math.max(g, b.y + b.vy * dt); b.x += Math.sin(b.yaw) * 9 * dt; b.z += Math.cos(b.yaw) * 9 * dt; } b.pitch = lerp(b.pitch, .3, dt); b.roll = lerp(b.roll, .45, dt * .7); return; }
		const x0 = b.x, y0 = b.y, z0 = b.z, yaw0 = b.yaw;
		if (P) { P.t += dt; const k = clamp((P.t - P.wait) / P.time, 0, 1); if (P.t < P.wait) { const e = 1 - Math.exp(-3.2 * dt); b.x = lerp(b.x, P.a.x, e); b.y = lerp(b.y, P.a.y, e); b.z = lerp(b.z, P.a.z, e); b.yaw = turn(b.yaw, Math.atan2(P.b.x - b.x, P.b.z - b.z), 2.6 * dt); } else { b.x = lerp(P.a.x, P.b.x, k); b.z = lerp(P.a.z, P.b.z, k); b.y = lerp(P.a.y, P.b.y, k) - Math.sin(k * Math.PI) * (P.dip || 0); b.yaw = turn(b.yaw, Math.atan2(P.b.x - P.a.x, P.b.z - P.a.z), 5 * dt); if (k >= 1) R.path = null; } }
		else if (A.mine || !b.net) {
			const T = R.to && A.posOf(R.to), open = R.open > 0, up = T ? Math.max(0, T.y - A.groundY(T.x, T.z)) : 0; b.a += dt * .42; const r = 40, w = open ? new V3(b.x, A.groundY(b.x, b.z) + 13, b.z) : new V3(R.x + Math.sin(b.a) * r, A.groundY(R.x, R.z) + clamp(up + 6, HIGH, 95) + Math.sin(b.a * 1.7) * 4, R.z + Math.cos(b.a) * r); w.sub(new V3(b.x, b.y, b.z)); const l = w.length(), v = Math.min(l * 1.1, 24); w.multiplyScalar(v / (l || 1)); b.v ||= new V3(); b.v.lerp(w, 1 - Math.exp(-1.6 * dt)); b.x += b.v.x * dt; b.y += b.v.y * dt; b.z += b.v.z * dt;
			const to = open && T ? Math.atan2(T.x - b.x, T.z - b.z) : Math.hypot(b.v.x, b.v.z) > 2 ? Math.atan2(b.v.x, b.v.z) : b.yaw; b.yaw = turn(b.yaw, to, (open ? .7 : 1.4) * dt);
		} else { const q = b.net, t = Math.min(.5, (performance.now() - q.t) / 1000), e = 1 - Math.exp(-7 * dt); b.x = lerp(b.x + q.vx * dt, q.x + q.vx * t, e); b.y = lerp(b.y + q.vy * dt, q.y + q.vy * t, e); b.z = lerp(b.z + q.vz * dt, q.z + q.vz * t, e); b.yaw += wrap(q.yaw - b.yaw) * e; }
		const hv = Math.hypot(b.x - x0, b.z - z0) / dt, vy = (b.y - y0) / dt; b.pitch = lerp(b.pitch, R.open > 0 ? -.3 : clamp(-Math.atan2(vy, Math.max(hv, 6)), -.7, .9), 1 - Math.exp(-4 * dt)); b.roll = lerp(b.roll || 0, clamp(-wrap(b.yaw - yaw0) / dt * .55, -.6, .6), 1 - Math.exp(-3 * dt)); b.sp = hv;
	},
	show(M, R, dt, A) {
		const b = R.b, t = A.time, dead = R.st === 'dying', open = R.open > 0; M.g.position.set(b.x, b.y + R.y - (dead ? smooth(4.4, 6, R.t) * 7 : 0), b.z); M.g.rotation.set(0, b.yaw, 0); M.tilt.rotation.set(b.pitch, 0, b.roll);
		const w = dead ? .4 : open ? 1.2 : 2.2, amp = dead ? .1 : open ? .1 : .17; for (const { s, a, b: o } of M.wings) { a.rotation.z = s * (Math.sin(t * w) * amp + (dead ? -.25 : 0)); o.rotation.z = s * (Math.sin(t * w - .9) * amp * 1.7 - (R.path?.dip ? .25 : 0)); } M.tail.forEach((q, i) => { q.rotation.y = Math.sin(t * 1.5 - i * .7) * .13 - (b.roll || 0) * .12; q.rotation.x = Math.sin(t * 1.1 - i * .5) * .06; });
		M.doors.forEach((d, i) => { const k = i ? -1 : 1; d.position.y = -.25 + k * (.75 + M.gate * 1.5); d.rotation.x = -k * M.gate * .75; });
		M.nodes.forEach((n, i) => { if (R.nodes[i] > 0 && !open && !dead && R0() < dt * (A.mob ? 5 : 16) && A.dist(M.g.position) < 220) { const p = n.core.getWorldPosition(new V3()); A.B.flame(p.add(new V3(-Math.sin(b.yaw), 0, -Math.cos(b.yaw))), 1.1, .3, new V3(-Math.sin(b.yaw) * 12, -2, -Math.cos(b.yaw) * 12)); } });
	},
	pick(A, { up }) { const L = up < 9 ? ['cb', 'cb', 'dv', 'rk'] : ['mn', 'dv', 'rk', 'mn']; if (A.R.ph >= 2) L.push('bm', 'mn', 'dv'); if (A.R.ph === 3) L.push('cb', 'dv'); return A.R.path ? ['rk', 'mn'] : L; },
	cast(A, k, { T, p }) { // both are a line through the one it is after
		if (k !== 'cb' && k !== 'dv') return null; const b = A.R.b, v = A.velOf(T), a = Math.atan2(p.x - b.x, p.z - b.z) + (R0() - .5) * .5, l = k === 'cb' ? 42 : 48, x = p.x + v.x * 1.2, z = p.z + v.z * 1.2, r = q => Math.round(q * 10) / 10; return { k, a: [r(x - Math.sin(a) * l), r(z - Math.cos(a) * l)], b: [r(x + Math.sin(a) * l), r(z + Math.cos(a) * l)], y: r(p.y), to: T, cd: k === 'cb' ? 2.6 : 2.2 };
	},
	run(A, o) {
		if (o.k !== 'cb' && o.k !== 'dv') return false; const R = A.R, a = o.a?.map(Number), e = o.b?.map(Number); if (!a || !e || ![...a, ...e, +o.y].every(Number.isFinite)) return true; const g = A.groundY((a[0] + e[0]) / 2, (a[1] + e[1]) / 2), P0 = new V3(a[0], 0, a[1]), P1 = new V3(e[0], 0, e[1]);
		if (o.k === 'cb') { // a row of bombs, dropped as it passes over
			const y = g + 25, T = 1.3, time = 3; R.path = { a: P0.clone().setY(y), b: P1.clone().setY(y), t: 0, wait: T, time }; const n = 9 + Math.min(4, A.stage * 2); if (A.near()) A.c.tell('raidcb', ['폭탄을 줄지어 떨어뜨려요. 옆으로 비켜요!']);
			for (let i = 0; i < n; i++) { const k = (i + .5) / n, p = P0.clone().lerp(P1, k); p.y = A.groundY(p.x, p.z); const r = 5.6, fall = .75, at = T + time * k; A.later(Math.max(0, at - .7), () => { const fx = A.fx; if (!fx) return; fx.warn(p, r, .7 + fall); let s = null; A.act({ tick() { if (this.t > .7) { s ||= fx.thing('shell'); s.position.set(p.x, p.y + (y - g) * (1 - ((this.t - .7) / fall) ** 2), p.z); s.rotation.x = HALF; } if (this.t < .7 + fall) return false; A.bang(p.clone().setY(p.y + .5), r); const l = A.chest().distanceTo(p); if (l < r + .5) A.sting(A.DMG.bomb * (1 - .4 * l / r), null, 1.4); return true; }, end() { if (s) A.fx?.off(s); } }); }); }
		} else { // straight through whoever is there
			const y = clamp(+o.y + 1.5, g + 3, 400), low = y < g + 12, T = 1.5, time = 1.7; R.path = { a: P0.clone().setY(y + 19), b: P1.clone().setY(y + 19), dip: 19, t: 0, wait: T, time }; if (A.near()) A.c.tell('raiddv', ['급강하예요. 옆으로 피해요!', '이쪽으로 돌진해요!']); const m = A.fx?.aimLine(), A0 = P0.clone().setY(y), d = P1.clone().sub(P0), len = d.length(), path = R.path; d.normalize(); if (low) A.fx?.lane(P0.clone().lerp(P1, .22), P0.clone().lerp(P1, .78), 11, T + time * .5); let hit = false, roar = false;
			A.act({ tick(dt) { if (this.t < T) { const q = !low && this.t < T - .4 && A.posOf(o.to); if (q) { const e = 1 - Math.exp(-6 * dt), D = new V3(q.x - A0.x - d.x * len / 2, q.y + 1.5 - A0.y, q.z - A0.z - d.z * len / 2).multiplyScalar(e); if (D.length() < 30) for (const v of [A0, path.a, path.b]) v.add(D); } if (m) A.fx?.lay(m, A0, d, len, .12 + .06 * Math.sin(this.t * 22)); return false; } if (m) m.visible = false; if (!roar) { roar = true; const q = R.b; A.c.noise?.(.5 * A.loud(new V3(q.x, q.y, q.z), 260), 'bandpass', 420, 1.2, .6); } const b = A.R?.b; if (!b) return true; if (!hit) A.R && RAY.balls(A.R, A.M, (x, yy, z, w) => { if (!hit && Math.hypot(A.chest().x - x, A.chest().y - yy, A.chest().z - z) < w + 2.4) { hit = true; A.sting(A.DMG.swoop, null, 2.4); A.c.shake(.5); } }); return this.t > T + time; }, end() { if (m) A.fx?.off(m); } });
		}
		return true;
	},
};
