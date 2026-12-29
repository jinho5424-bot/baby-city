// The third raid boss: 이무쇠, an iron serpent that lives under the streets. It stands up out of the ground like a pillar, and to change its place it
// digs itself in, bursts out under whoever it is after, leaps over the houses and dives back. Its drive cores sit on both sides of its neck; its jaws are a drill of
// three petals that spread when they are broken, and show the core. Nothing of the street is really dug up: the holes are pictures that go with it.
// Every piece of its body lies on one line, given by along(): how far behind the head it is. So every player's game shows the same.
import * as THREE from 'three';
import { materials, meshes, Parts, rbox, cyl, sph, tor, clamp, smooth, wrap, turn } from './bosskit.js';

const V3 = THREE.Vector3, HALF = Math.PI / 2, R0 = Math.random, lerp = (a, b, t) => a + (b - a) * t;
const N = 15, GAP = 3.1, LONG = 29, AT = [[1, 1], [1, -1], [3, 1], [3, -1]]; // pieces, their distance, how much of it stands out; which piece carries a drive core, and on which side
const DIG = 1.1, SHAKE = 1.5, LEAP = 3.6, REST = .9, RISE = 1.3, ALL = DIG + SHAKE + LEAP + REST + RISE; // the burst: seconds of each part
const wide = i => i < 9 ? 1 : 1 - (i - 9) * .13;

const p0 = new V3(), p1 = new V3(), p2 = new V3(), p3 = new V3();
// d: metres behind the head. Writes the place into v
function along(R, d, v) {
	const b = R.b, P = R.path, g = b.g || 0;
	if (P && P.t > DIG + SHAKE && P.t < DIG + SHAKE + LEAP + REST) { // in the leap: an arch from hole to hole
		const w = Math.hypot(P.b.x - P.a.x, P.b.z - P.a.z), len = w + P.h * 1.5, s = (P.t - DIG - SHAKE) / LEAP * (len + N * GAP + 4) - d; if (s < 0) return v.set(P.a.x, P.a.y + s, P.a.z); if (s > len) return v.set(P.b.x, P.b.y - (s - len), P.b.z);
		const k = s / len, e = k - Math.sin(k * 6.2832) * .07; return v.set(lerp(P.a.x, P.b.x, e), lerp(P.a.y, P.b.y, k) + Math.sin(k * Math.PI) * P.h, lerp(P.a.z, P.b.z, e));
	}
	let q = clamp(1 + R.y / 30, 0, 1); if (P) q = P.t < DIG ? 1 - smooth(0, DIG, P.t) : P.t > ALL - RISE ? smooth(ALL - RISE, ALL, P.t) : 0; if (b.sink) q *= 1 - b.sink;
	const s = Math.sin(b.yaw), c = Math.cos(b.yaw), H = b.h || 16, o = b.low || 0, x = P && P.t > DIG ? P.n.x : b.x, z = P && P.t > DIG ? P.n.z : b.z, y = P && P.t > DIG ? P.n.y : g, sw = Math.sin((b.t || 0) * .9), sw2 = Math.cos((b.t || 0) * .7);
	const t = 1 - (d + (1 - q) * (LONG + 9)) / LONG; if (t <= 0) return v.set(x, y - 1 + t * LONG, z);
	p0.set(x, y - 1, z); p1.set(x - s * 6 + c * sw * 3, y + H * .75, z - c * 6 - s * sw * 3); p2.set(x - s * 3 + c * sw * 2, y + H * 1.45 - o * 5, z - c * 3 - s * sw * 2); p3.set(x + s * (8 + o * 4) + c * sw2 * 1.6, y + lerp(H, 6, o), z + c * (8 + o * 4) - s * sw2 * 1.6);
	const u = 1 - t; return v.set(0, 0, 0).addScaledVector(p0, u * u * u).addScaledVector(p1, 3 * u * u * t).addScaledVector(p2, 3 * u * t * t).addScaledVector(p3, t * t * t);
}
const hidden = R => { const P = R.path; return !!P && (P.t > DIG * .9 && P.t < DIG + SHAKE || P.t > DIG + SHAKE + LEAP * .97 && P.t < ALL - RISE * .85); };

function ringParts() { // one piece of the body, along +z
	const p = new Parts(); p.add('dark', cyl(1.75, 1.75, 4.7, 14), [0, 0, 0], [HALF, 0, 0]); p.add('iron', cyl(2.25, 1.95, 1.9, 12), [0, 0, .35], [HALF, 0, 0]); p.add('brass', tor(2.12, .13, 6, 26), [0, 0, 1.32]); p.add('fire', tor(1.83, .09, 6, 26), [0, 0, -.95]);
	for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + .39; p.add(i % 2 ? 'rust' : 'iron', rbox(1.35, .34, 2.1, .1), [Math.sin(a) * 2.16, Math.cos(a) * 2.16, .1], [.13, 0, -a]); }
	p.add('rust', new THREE.ConeGeometry(.5, 2, 4), [0, 2.9, -.5], [-.6, 0, 0], [.4, 1, 1.5]); for (const s of [-1, 1]) p.add('brass', new THREE.ConeGeometry(.3, 1.2, 5), [s * 1.5, -1.9, .1], [.2, 0, s * 2.5]);
	return p;
}
function headParts() {
	const p = new Parts(); p.add('iron', cyl(2.3, 2.1, 3, 12), [0, 0, 0], [HALF, 0, 0]); p.add('dark', cyl(1.95, 1.95, .5, 20), [0, 0, 1.5], [HALF, 0, 0]); p.add('brass', tor(2.25, .22, 8, 30), [0, 0, 1.65]);
	for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; p.add('rust', rbox(1.7, .5, 2.8, .14), [Math.sin(a) * 2.25, Math.cos(a) * 2.25, 0], [.1, 0, -a]); }
	for (const s of [-1, 1]) { const h = new THREE.CatmullRomCurve3([new V3(s * 1.4, 2, -.2), new V3(s * 2.3, 3.4, -1.4), new V3(s * 2.5, 4.3, -3.4), new V3(s * 1.9, 5.4, -4.6)]); p.add('brass', new THREE.TubeGeometry(h, 14, .34, 7)); p.add('brass', new THREE.ConeGeometry(.34, 1.3, 7), [s * 1.68, 5.9, -5.1], [-.7, 0, s * .35]); p.add('brass', new THREE.ConeGeometry(.22, 1.5, 6), [s * 2.9, 4.2, -2.3], [.3, 0, s * -.9]); // horns
		p.add('dark', rbox(.5, .8, 1.7, .1), [s * 2.35, .95, .5], [0, 0, s * -.3]); p.add('fire', rbox(.24, .3, 1.3, .06), [s * 2.62, 1, .6], [0, 0, s * -.3]); // eyes
		for (let i = 0; i < 3; i++) p.add('rust', new THREE.ConeGeometry(.26, 1.7, 5), [s * 2.45 * Math.cos(.12 + i * .3), -2.45 * Math.sin(.12 + i * .3), -1.2], [-HALF - .2, 0, s * .4]); }
	return p;
}
function petalParts() { // a third of a drill, pointing along +z, hung at its root
	const p = new Parts(), W = 2 * Math.PI / 3, g = new THREE.CylinderGeometry(.16, 2.15, 4.6, 9, 3, true, -W / 2, W).translate(0, 2.3, 0).rotateX(HALF); p.add('iron', g); p.add('dark', new THREE.CylinderGeometry(.1, 1.98, 4.4, 9, 1, true, -W / 2, W).translate(0, 2.2, 0).rotateX(HALF));
	for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const z = .4 + i * .72 + j * .16, r = 2.15 - z * .43, a = (j / 3 - .5) * W * .9; p.add(i % 2 ? 'rust' : 'brass', rbox(.62 * r / 1.6 + .1, .34, .34, .06), [Math.sin(a) * (r - .04), -Math.cos(a) * (r - .04), z], [0, 0, a]); }
	return p;
}
function make(mob) {
	const M = materials({ iron: 0x4b5148, rust: 0x3a4a2a, brass: 0x9a8c5a, fire: [1.6, 3, .3] }); M.iron.side = M.dark.side = THREE.DoubleSide; const g = new THREE.Group(), head = new THREE.Group(), nodes = [], doors = [], rings = []; g.userData.skip = true; g.add(head); head.add(meshes(headParts(), M));
	const rg = ringParts().build(); for (const k in rg) { const I = new THREE.InstancedMesh(rg[k], M[k], N); I.frustumCulled = false; I.castShadow = I.receiveShadow = k !== 'fire'; g.add(I); rings.push(I); }
	for (let i = 0; i < 3; i++) { const turn_ = new THREE.Group(), d = new THREE.Group(); turn_.rotation.z = i * 2 * Math.PI / 3; d.position.z = 1.7; d.add(meshes(petalParts(), M)); turn_.add(d); head.add(turn_); doors.push(d); }
	const core = new THREE.Mesh(sph(1.45, 20, 14), M.weak); core.position.z = 2; head.add(core); const eye = new THREE.Mesh(sph(.3, 12, 9), M.fire); eye.position.z = 6.3; head.add(eye); const ng = sph(.9, 18, 14), cg = new Parts(); for (let i = 0; i < 3; i++) cg.add('brass', tor(1.12, .1), [0, 0, 0], [0, i * Math.PI / 3, 0]); cg.add('iron', cyl(.5, .8, 1, 10), [-1.1, 0, 0], [0, 0, HALF]);
	for (const [, s] of AT) { const n = new THREE.Group(), m = new THREE.Mesh(ng, M.weak), c = meshes(cg, M); c.scale.x = s; n.add(m, c); n.core = m; g.add(n); nodes.push(n); }
	const hp = new Parts(); hp.add('off', new THREE.CircleGeometry(3.3, 24).rotateX(-HALF), [0, .05, 0]); for (let i = 0; i < 15; i++) { const a = i / 15 * 6.283, r = 3.3 + (i % 3) * .35; hp.add('rock', new THREE.DodecahedronGeometry(.45 + (i * 7 % 5) * .14, 0), [Math.sin(a) * r, .15, Math.cos(a) * r], [i, i * 2, 0]); } M.rock = new THREE.MeshStandardMaterial({ color: 0x5c564e, roughness: .95 }); const holes = [0, 1, 2].map(() => { const h = meshes(hp, M, false); h.visible = false; g.add(h); return h; });
	return {
		gate: 0, g, head, rings, nodes, core, doors, eye, holes, M, dust: 0,
		coreAt: v => core.getWorldPosition(v), eyeAt: v => head.localToWorld(v.set(0, 0, 6.4)), nodeAt: (i, v) => nodes[i].getWorldPosition(v), rack: v => head.localToWorld(v.set((R0() - .5) * 3, 3, -3)),
		setNode(i, on) { nodes[i].core.material = on ? M.weak : M.off; },
		free() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); o.dispose?.(); } }); },
	};
}

const a_ = new V3(), b_ = new V3(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), q5 = new THREE.Quaternion(), one = new V3(), UP = new V3(0, 1, 0), X = new V3(), Y = new V3(), Z = new V3();
function frame(R, d, pos, quat) { // where a piece is and which way it looks; its back stays up, or away from where it bends to
	along(R, d - .7, a_); along(R, d + .7, b_); pos.copy(a_).add(b_).multiplyScalar(.5); Z.copy(a_).sub(b_).normalize(); Y.set(-Math.sin(R.b.yaw), .35, -Math.cos(R.b.yaw)); X.crossVectors(Y, Z).normalize(); Y.crossVectors(Z, X); return quat.setFromRotationMatrix(m4.makeBasis(X, Y, Z));
}
export const WYRM = {
	id: 'wyrm', name: '이무쇠', suit: 'wyrm', node: '목의 구동핵', hint: '목 양옆에서 빛나는 구동핵 4개를 부수세요', bodyR: 5, nodeR: 2, coreR: 2.6, rises: true, make, along,
	begin(R) { R.b = { x: R.x, y: 0, g: R.g || 0, z: R.z, yaw: 0, pitch: 0, h: 16, low: 0, t: 0 }; },
	pos: (R, v) => along(R, 4, v),
	balls(R, M, f) { for (let i = 0; i < N; i++) { const r = 2.25 * wide(i); along(R, 2.4 + i * GAP, b_); if (b_.y > (R.b.g || 0) - 1) f(b_.x, b_.y, b_.z, r); } along(R, 0, b_); f(b_.x, b_.y, b_.z, 2.3); },
	move(A, dt) {
		const R = A.R, b = R.b, P = R.path, g = A.groundY(b.x, b.z); b.g = g; b.t += dt; if (R.st === 'dying') { b.low = Math.min(1.1, b.low + dt * .8); b.sink = smooth(4.2, 6, R.t); return; }
		if (P) { P.t += dt; if (P.t > DIG) { b.x = P.n.x; b.z = P.n.z; } if (P.t >= ALL) R.path = null; } else if (!A.mine && b.net && Math.hypot(b.net.x - b.x, b.net.z - b.z) > 3) { b.x = b.net.x; b.z = b.net.z; }
		R.under = hidden(R); const T = R.to && A.posOf(R.to) || A.at(), up = T.y - A.groundY(T.x, T.z), open = R.open > 0; b.yaw = turn(b.yaw, Math.atan2(T.x - b.x, T.z - b.z), (open ? .5 : 1.1) * dt); b.h = lerp(b.h, clamp(15 + (up - 8) * .5, 15, 27), 1 - Math.exp(-1.2 * dt)); if (R.slam > 0) R.slam -= dt / 1.6; const dip = R.slam > .25 && R.slam < .5 ? 1.15 : 0; b.low = lerp(b.low, dip || (open && !(R.doom > 0) ? 1 : 0), 1 - Math.exp(-(dip ? 14 : 3) * dt)); b.y = b.h;
	},
	show(M, R, dt, A) {
		const b = R.b, P = R.path, dead = R.st === 'dying'; frame(R, 0, M.head.position, M.head.quaternion); if (!(P && P.t > DIG)) { const T = R.to && A.posOf(R.to); if (T && !dead) { X.set(T.x, T.y + 1, T.z); m4.lookAt(X, M.head.position, UP); q5.setFromRotationMatrix(m4); M.head.quaternion.slerp(q5, .55 + .25 * M.gate); } }
		for (let i = 0; i < N; i++) { frame(R, 2.4 + i * GAP, a_, q4); along(R, 2.4 + i * GAP, a_); const w = wide(i); m4.compose(a_, q4, one.set(w, w, 1)); for (const I of M.rings) I.setMatrixAt(i, m4); AT.forEach(([k, s], j) => { if (k === i) { M.nodes[j].position.copy(a_).add(X.set(s * 2.9, 0, .2).applyQuaternion(q4)); M.nodes[j].quaternion.copy(q4); } }); } for (const I of M.rings) I.instanceMatrix.needsUpdate = true;
		const spin = P && P.t > DIG * .3 && P.t < ALL ? 9 : 1.2 * (1 - M.gate); M.doors.forEach((d, i) => { d.rotation.x = M.gate * .95 + (R.kick || 0) * .8; d.parent.rotation.z += spin * dt; if (M.gate > .5 && spin < 1) d.parent.rotation.z += wrap(i * 2 * Math.PI / 3 - d.parent.rotation.z) * .05; });
		// the holes, and the earth that flies out of them
		const H = M.holes, put = (h, p, on) => { h.visible = !!on; if (on) h.position.set(p.x, p.y, p.z); }; put(H[0], { x: P && P.t > DIG ? P.n.x : b.x, y: b.g || 0, z: P && P.t > DIG ? P.n.z : b.z }, R.st !== 'warn' && !(P && P.t > DIG && P.t < ALL - RISE) && !(b.sink > .95)); put(H[1], P?.a, P && P.t > DIG + SHAKE); put(H[2], P?.b, P && P.t > DIG + SHAKE + LEAP * .35);
		if ((M.dust -= dt) <= 0 && A.dist(M.head.position) < 260) { M.dust = A.mob ? .16 : .08; const puff = (p, r) => { const a = R0() * 6.28; A.B.smoke(new V3(p.x + Math.sin(a) * r, p.y + .4, p.z + Math.cos(a) * r), 0x8a7f70, 1.4, 1.3); }; if (P) { if (P.t < DIG) puff(H[0].position, 3); else if (P.t < DIG + SHAKE) { puff(P.a, 4); if (!A.mob) puff(P.a, 2); } else if (P.t < DIG + SHAKE + LEAP) { puff(P.a, 3.4); if (P.t > DIG + SHAKE + LEAP * .35) puff(P.b, 3.4); } else puff(P.n, 3.4); } else if (R0() < .15) puff(H[0].position, 3.4); }
	},
	pick(A, { up }) { if (A.R.path) return ['wm']; const L = up < 8 ? ['gl', 'gl', 'wm', 'sl'] : ['rk', 'mn', 'wm', 'bm']; if (A.R.ph >= 2) L.push('wm', 'bm', up < 8 ? 'sl' : 'rk'); if (A.R.ph === 3) L.push('wm'); return L; },
	cast(A, k, { T, p, L }) {
		const r = q => Math.round(q * 10) / 10, v = A.velOf(T);
		if (k === 'wm') { if (A.R.path) return { k: 'nop', cd: .5 }; const a = R0() * 6.283, w = 17, x = p.x + v.x * 2.4, z = p.z + v.z * 2.4, n = A.closest({ x: p.x + (R0() - .5) * 50, z: p.z + (R0() - .5) * 50 }), up = Math.max(0, p.y - A.groundY(p.x, p.z)); return { k, a: [r(x - Math.sin(a) * w), r(z - Math.cos(a) * w)], b: [r(x + Math.sin(a) * w), r(z + Math.cos(a) * w)], n: [n.x, n.z], h: r(clamp(up + 3, 13, 110)), to: T, cd: ALL - 1.2 }; }
		if (k === 'gl') { const q = []; for (let i = 0; i < 4 + A.stage + A.R.ph; i++) { const s = i ? 4 + R0() * 13 : 0, a = R0() * 6.283; q.push([r(p.x + v.x * 1.3 + Math.sin(a) * s), r(p.z + v.z * 1.3 + Math.cos(a) * s)]); } for (const o of L) if (o !== T) { const e = A.posOf(o); q.push([r(e.x), r(e.z)]); } return { k, p: q.slice(0, 13) }; }
		if (k === 'sl') return { k, x: r(p.x), z: r(p.z), cd: .8 }; return null;
	},
	run(A, o) {
		const R = A.R; if (o.k === 'nop') return true; const ok = (...q) => q.every(e => Number.isFinite(+e)), on = (x, z) => new V3(+x, A.groundY(+x, +z), +z);
		if (o.k === 'wm') {
			if (!ok(...(o.a || [NaN]), ...(o.b || [NaN]), ...(o.n || [NaN]), o.h)) return true; const P = R.path = { t: 0, a: on(...o.a), b: on(...o.b), n: on(...o.n), h: clamp(+o.h, 10, 120) }; if (A.near()) A.c.tell('raidwm', ['땅속으로 들어갔어요. 발밑을 조심해요!', '아래에서 올라와요. 자리를 옮겨요!']);
			A.later(DIG, () => { A.fx?.warn(P.a, 6.5, SHAKE); A.fx?.warn(P.b, 6.5, SHAKE + LEAP * .4); }); A.later(ALL - RISE - .9, () => A.fx?.warn(P.n, 6, .9 + RISE * .4)); let hit = false, out = false, tick = 0;
			A.act({ tick(dt) { if (R.path !== P) return true; if (P.t > DIG && P.t < DIG + SHAKE) { if ((tick -= dt) <= 0) { tick = .3; const l = A.flat(A.at(), P.a); if (l < 60) A.c.shake(.12 + .1 * (1 - l / 60)); A.c.thud(.35 * A.loud(P.a, 120)); } } if (P.t < DIG + SHAKE) { if (P.t < DIG + SHAKE - .5) { const q = A.posOf(o.to); if (q && P.h > 14) { P.h = clamp(q.y - A.groundY(q.x, q.z) + 3, 13, 110); } } return false; }
				if (!out) { out = true; A.boomGround(P.a, 7); if (A.flat(A.at(), P.a) < 6.5 && A.at().y < P.a.y + 6) { hit = true; A.sting(A.DMG.stomp * 1.5, null, 2); } } if (!hit && !R.under) { const c = A.chest(); WYRM.balls(R, A.M, (x, y, z, w) => { if (!hit && Math.hypot(c.x - x, c.y - y, c.z - z) < w + 2.1) { hit = true; A.sting(A.DMG.swoop, null, 2.4); A.c.shake(.5); } }); } return P.t > ALL - RISE; } }); return true;
		}
		if (o.k === 'gl') { // it spits lumps that burn on the ground for a while
			const m0 = A.M ? A.M.eyeAt(new V3()) : WYRM.pos(R, new V3()); R.kick = .5; A.c.noise?.(.3 * A.loud(m0, 200), 'lowpass', 500, .5, .6); (o.p || []).slice(0, 13).forEach((q, i) => { if (!ok(q[0], q[1]) || !A.fx) return; const p = on(q[0], q[1]), T = 1.5 + i * .09, r = 4.6; A.fx.warn(p, r, T); let s = null, wet = 0, burn = 0;
				A.act({ tick(dt) { const k = this.t / T; if (k < 1) { s ||= A.fx?.thing('shell'); if (s) { s.position.lerpVectors(m0, p, k).y += Math.sin(k * Math.PI) * 14; } return false; } if (!wet) { wet = 1; if (s) s.visible = false; A.bang(p.clone().setY(p.y + .4), r); if (A.chest().distanceTo(p) < r + .8) A.sting(A.DMG.bomb, null, 1); } if ((burn -= dt) <= 0) { burn = .4; const a = R0() * 6.28, d = R0() * r; A.B.flame(new V3(p.x + Math.sin(a) * d, p.y + .3, p.z + Math.cos(a) * d), 1.5, .6, new V3(0, 2, 0)); const c = A.at(); if (A.flat(c, p) < r && c.y < p.y + 1.5) A.sting(3.2); } return this.t > T + 4.5; }, end() { if (s) A.fx?.off(s); } }); }); return true;
		}
		if (o.k === 'sl') { if (ok(o.x, o.z)) { const b = R.b, a = Math.atan2(o.x - b.x, o.z - b.z), l = Math.min(15, Math.hypot(o.x - b.x, o.z - b.z)); R.slam = 1; A.quake(on(b.x + Math.sin(a) * l, b.z + Math.cos(a) * l), 1.2, 6); } return true; } // its head comes down: a wave over the ground
		return false;
	},
};
