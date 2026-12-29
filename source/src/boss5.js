// The last raid boss: 자정, a giant of black plates that ends below its ribs. Its two hands fly by themselves, and behind its head stands an eclipse with a clock
// around it. The cores sit on its shoulders and on the backs of its hands; when they are gone its mask comes apart and shows the core. It slams, sweeps, claps, and lets
// columns of light down at the hours of a clock drawn around whoever it is after. While it gathers its great blast the hands of the clock go to twelve.
// Where a hand is follows from its cast and the time since, so it is the same in every game.
import * as THREE from 'three';
import { materials, meshes, Parts, rbox, cyl, sph, tor, clamp, smooth, turn, follow } from './bosskit.js';
import { BELL } from './boss4.js';

const V3 = THREE.Vector3, HALF = Math.PI / 2, R0 = Math.random, lerp = (a, b, t) => a + (b - a) * t;
const UPTO = { fs: 3.7, sw: 3.4, cl: 3 }; // seconds a hand is away for each of its attacks
const q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), m1 = new THREE.Matrix4(), X = new V3(), Y = new V3(), Z = new V3(), w1 = new V3();
const look = (y, z) => q1.setFromRotationMatrix(m1.makeBasis(X.crossVectors(y, z).normalize(), y, z)); // back of the hand to y, fingers to z

// o: { p, q, curl } of hand i (0 left, 1 right)
function pose(R, i, o) {
	const b = R.b, s = i ? 1 : -1, sn = Math.sin(b.yaw), cs = Math.cos(b.yaw), h = R.hd[i], open = R.sag || 0; o.p.set(b.x + cs * s * 12.5 + sn * 7, b.y - 4 + Math.sin(b.o * 1.3 + i * 2) * .9 - open * 3, b.z - sn * s * 12.5 + cs * 7); o.q.setFromEuler(e1.set(.5 + open * .7, b.yaw - s * .25, s * .3, 'YXZ')); o.curl = .3; if (!h) return o;
	const t = h.t, end = UPTO[h.k], k = smooth(0, h.k === 'fs' ? 1 : 1.1, t) * (1 - smooth(end - .8, end, t)); let c = .3;
	if (h.k === 'fs') { w1.copy(h.a); w1.y += t < 1.5 ? 23 : t < 1.75 ? lerp(23, 2.1, ((t - 1.5) / .25) ** 2) : 2.1; q1.setFromEuler(e1.set(1.25, b.yaw, 0, 'YXZ')); c = 1; }
	else if (h.k === 'sw') { w1.lerpVectors(h.a, h.b, clamp((t - 1.5) / 1.1, 0, 1)); Y.copy(h.a).sub(h.b).normalize(); Z.set(-Y.z * s, 0, Y.x * s); look(Y, Z); c = .12; }
	else { const g = t < 1.3 ? 19 : lerp(19, 1.5, clamp((t - 1.3) / .25, 0, 1) ** 2); Y.set(Math.cos(h.w) * s, 0, -Math.sin(h.w) * s); w1.copy(h.a).addScaledVector(Y, g); Z.set(0, 1, 0); w1.y -= 1.5; look(Y, Z); c = .06; }
	o.p.lerp(w1, k); o.q.slerp(q1, k); o.curl = lerp(o.curl, c, k); return o;
}
const P0 = [0, 1].map(() => ({ p: new V3(), q: new THREE.Quaternion(), curl: 0 }));

function hand(M, s) { // fingers along +z, back up, thumb to the other hand; the four fingers bend together in three rows
	const g = new THREE.Group(), p = new Parts(), rows = [], th = new THREE.Group(); p.add('iron', rbox(5, 1.5, 4.6, .4), [0, 0, 0]); p.add('rust', rbox(4.3, .5, 3.8, .16), [0, .85, -.1]); p.add('dark', rbox(4.4, .3, 4, .12), [0, -.75, 0]); p.add('iron', cyl(1.5, 2.1, 4.6, 12), [0, 0, -4.8], [HALF, 0, 0]); for (const z of [-2.8, -4.3, -6.8]) p.add('brass', tor(z < -6 ? 2.12 : 1.75, .16, 6, 26), [0, 0, z]);
	for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; p.add('rust', rbox(1.3, .35, 3.6, .1), [Math.sin(a) * 1.95, Math.cos(a) * 1.95, -5.2], [-.12, 0, -a]); } for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; p.add('dark', new THREE.ConeGeometry(.5, 2.2 + i % 2, 4), [Math.sin(a) * 1.3, Math.cos(a) * 1.3, -8.2], [-HALF, 0, 0]); }
	for (let i = 0; i < 4; i++) p.add('brass', sph(.55, 10, 7), [-1.9 + i * 1.27, .55, 2.2]); g.add(meshes(p, M)); let at = g;
	[1.9, 1.5, 1.35].forEach((l, j) => { const r = new THREE.Group(), q = new Parts(); r.position.z = j ? [1.9, 1.5][j - 1] : 2.3; for (let i = 0; i < 4; i++) { const x = -1.9 + i * 1.27, w = 1.02 - j * .13, m = i === 0 || i === 3 ? .88 : 1; q.add(j === 2 ? 'dark' : 'iron', rbox(w, w, l * m - .12, .2), [x, 0, l * m / 2]); q.add(j === 2 ? 'brass' : 'rust', j === 2 ? new THREE.ConeGeometry(.34, 1.1, 6) : rbox(w * .8, .2, l * .62, .07), j === 2 ? [x, .05, l * m + .35] : [x, w / 2, l * m / 2], j === 2 ? [HALF, 0, 0] : [0, 0, 0]); } r.add(meshes(q, M)); at.add(r); rows.push(r); at = r; });
	const t = new Parts(); t.add('iron', rbox(1.15, 1.1, 2, .24), [0, 0, .9]); t.add('dark', rbox(.95, .9, 1.6, .2), [0, 0, 2.6]); t.add('brass', new THREE.ConeGeometry(.34, 1, 6), [0, 0, 3.8], [HALF, 0, 0]); th.add(meshes(t, M)); th.position.set(-s * 2.5, -.2, -.6); th.rotation.y = -s * .75; g.add(th); return { g, rows, th, s };
}
function make() {
	const M = materials({ iron: 0x20212b, rust: 0x2c2f52, brass: 0xd8ae48, fire: [3.2, 2.5, 1.1] }); M.face = new THREE.MeshStandardMaterial({ color: 0xc9bfa4, metalness: .35, roughness: .42, side: THREE.DoubleSide }); const g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), halo = new THREE.Group(), doors = [], nodes = [], hours = []; g.userData.skip = true; g.add(body); body.add(head, halo);
	const p = new Parts(); p.add('iron', rbox(10, 5.2, 5, .9), [0, 1.6, 0]); p.add('dark', rbox(8.4, 3.4, 4.2, .6), [0, -1.8, 0]); for (const s of [-1, 1]) { p.add('rust', rbox(4.5, 3.6, .7, .25), [s * 2.45, 2, 2.6], [-.1, s * .16, s * -.07]); p.add('brass', rbox(4.3, .24, .3, .08), [s * 2.4, .1, 2.9], [0, s * .16, s * .16]); p.add('rust', rbox(3.6, 1.3, .6, .2), [s * 2, -1, 2.35], [.1, s * .2, s * .2]); for (let i = 0; i < 3; i++) p.add('dark', rbox(3.4 - i * .6, .7, 3.6 - i * .5, .2), [s * (2 - i * .35), -2.8 - i * 1.05, 0], [0, 0, s * .22]); // breast and ribs
		p.add('iron', sph(3, 18, 9).scale(1.15, .8, 1), [s * 7, 3.4, 0]); for (let i = 0; i < 3; i++) p.add(i % 2 ? 'iron' : 'rust', rbox(4.6 - i * .5, .55, 5.4 - i * .5, .2), [s * (7.7 + i * .55), 3.6 - i * 1.25, 0], [0, 0, -s * (.4 + i * .25)]); p.add('brass', tor(1.5, .2, 6, 24), [s * 7, 5.7, 0], [HALF, 0, 0]); for (const z of [-1.5, 0, 1.5]) p.add('brass', new THREE.ConeGeometry(.36, 2.6, 6), [s * (10.3 - Math.abs(z) * .3), 4.6, z], [0, 0, -s * .85]); } // shoulders
	p.add('iron', cyl(1.5, 2.6, 2.2, 12), [0, 4.8, 0]); p.add('brass', tor(2.2, .22, 6, 28), [0, 4.5, 0], [HALF, 0, 0]); for (let i = 0; i < 6; i++) p.add('iron', cyl(1.5 - i * .17, 1.35 - i * .17, .85, 10), [0, -3.6 - i * 1.15, -.4]); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; p.add(i % 3 ? 'dark' : 'rust', new THREE.ConeGeometry(.75, 5 + i * 5 % 4, 4), [Math.sin(a) * 3, -6.6 - i * 7 % 3 * .6, Math.cos(a) * 1.9], [Math.PI, a, 0]); } p.add('fire', sph(.42, 10, 7), [0, -10.9, -.4]); body.add(meshes(p, M));
	const hp = new Parts(); hp.add('iron', new THREE.SphereGeometry(2.25, 22, 16, Math.PI, Math.PI).scale(1, 1.3, 1.05), [0, 0, 0]); hp.add('dark', sph(1.2, 12, 9).scale(1, 1.2, .7), [0, 0, -.9]); hp.add('brass', tor(2.28, .16, 6, 34).scale(1, 1.3, 1), [0, 0, 0]); for (let i = 0; i < 7; i++) { const a = (i - 3) * .36; hp.add('brass', new THREE.ConeGeometry(.3, 2.9 - Math.abs(i - 3) * .45, 5), [Math.sin(a) * 2.5, Math.cos(a) * 3.2 + .8 - Math.abs(i - 3) * .06, -.1], [0, 0, -a]); } head.add(meshes(hp, M)); M.iron.side = THREE.DoubleSide; head.position.y = 8;
	for (const s of [-1, 1]) { const d = new THREE.Group(), q = new Parts(); q.add('face', new THREE.SphereGeometry(2.3, 14, 18, s < 0 ? 0 : HALF, HALF).scale(1, 1.3, 1.1), [0, 0, 0]); q.add('brass', rbox(1.25, .16, .2, .05), [s * 1.02, .75, 2.25], [0, s * .45, s * .22]); q.add('fire', rbox(1.05, .17, .16, .05), [s * .98, .3, 2.32], [0, s * .45, s * .14]); q.add('rust', rbox(.16, 2, .14, .04), [s * 1.2, -1.15, 2.02], [.35, s * .5, 0]); d.add(meshes(q, M)); head.add(d); doors.push(d); } // the two halves of the mask
	const core = new THREE.Mesh(sph(1.45, 20, 14), M.weak); core.position.z = .5; head.add(core);
	const hl = new Parts(); hl.add('off', new THREE.CircleGeometry(5.6, 48), [0, 0, 0]); hl.add('off', new THREE.CircleGeometry(5.6, 48).rotateY(Math.PI), [0, 0, -.05]); hl.add('fire', tor(5.75, .13, 6, 60), [0, 0, 0]); hl.add('brass', tor(8.2, .2, 6, 60), [0, 0, 0]); hl.add('brass', tor(7.2, .07, 5, 60), [0, 0, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; hl.add(i ? 'brass' : 'fire', rbox(i % 3 ? .2 : .42, i % 3 ? .9 : 1.5, .22, .05), [Math.sin(a) * 8.2, Math.cos(a) * 8.2, .05], [0, 0, -a]); } halo.add(meshes(hl, M, false)); halo.position.set(0, 9, -3.2);
	for (const [l, w] of [[4.9, .5], [7, .3]]) { const h = new THREE.Group(), q = new Parts(); q.add('brass', new THREE.ConeGeometry(w, l, 4).translate(0, l / 2, 0), [0, 0, 0]); h.add(meshes(q, M, false)); h.position.z = .3 + w * .3; halo.add(h); hours.push(h); } const eye = new THREE.Mesh(sph(.42, 12, 9), M.fire); eye.position.set(0, 9.6, 0); halo.add(eye);
	const hands = [-1, 1].map(s => { const h = hand(M, s); g.add(h.g); return h; }), ng = sph(1, 18, 14), cg = new Parts(); for (let i = 0; i < 3; i++) cg.add('brass', tor(1.22, .1, 5, 24), [0, 0, 0], [0, i * Math.PI / 3, 0]);
	for (let i = 0; i < 4; i++) { const n = new THREE.Group(), m = new THREE.Mesh(ng, M.weak); n.add(m, meshes(cg, M)); n.core = m; if (i < 2) { n.position.set(i ? 7 : -7, 6.3, 0); body.add(n); } else { n.position.set(0, 1.7, -.3); hands[i - 2].g.add(n); } nodes.push(n); }
	return {
		gate: 0, g, body, head, halo, hours, hands, nodes, core, doors, eye, M,
		coreAt: v => core.getWorldPosition(v), eyeAt: v => eye.getWorldPosition(v), nodeAt: (i, v) => nodes[i].getWorldPosition(v), rack: v => halo.localToWorld(v.set((R0() - .5) * 14, (R0() - .5) * 14, 0)),
		setNode(i, on) { nodes[i].core.material = on ? M.weak : M.off; },
		free() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
	};
}

export const NIGHT = {
	id: 'midnight', name: '자정', suit: 'midnight', node: '시간의 핵', hint: '양어깨와 두 손등에서 빛나는 핵 4개를 부수세요', bodyR: 6.5, nodeR: 2.1, coreR: 2.7, make,
	begin(R) { R.b = { x: R.x, y: (R.g || 0) + 22, z: R.z, yaw: 0, pitch: 0, a: R0() * 6.28, o: 0 }; R.hd = [null, null]; R.sag = 0; },
	pos: (R, v) => v.set(R.b.x, R.b.y + R.y + 1, R.b.z),
	balls(R, M, f) { const b = R.b, y = b.y + R.y, s = Math.sin(b.yaw), c = Math.cos(b.yaw); f(b.x, y + 1, b.z, 4.2); f(b.x, y - 4.5, b.z, 2.4); f(b.x + s * .4, y + 8, b.z + c * .4, 2.5); for (const k of [-1, 1]) { f(b.x + c * k * 3.6, y + 1.6, b.z - s * k * 3.6, 2.9); f(b.x + c * k * 7.4, y + 3.2, b.z - s * k * 7.4, 3.2); } if (R.st === 'fight') for (const i of [0, 1]) { const o = pose(R, i, P0[i]); f(o.p.x, o.p.y, o.p.z, 2.7); } },
	move(A, dt) {
		const R = A.R, b = R.b, dead = R.st === 'dying'; b.o += dt; for (const i of [0, 1]) { const h = R.hd[i]; if (h && ((h.t += dt) > UPTO[h.k] || dead)) R.hd[i] = null; } R.sag = lerp(R.sag, dead || R.open > 0 && !(R.doom > 0) ? 1 : 0, 1 - Math.exp(-2.5 * dt));
		if (dead) { const g = A.groundY(b.x, b.z) + 7; b.vy = (b.vy || 0) - 5 * dt; if (b.y > g) b.y = Math.max(g, b.y + b.vy * dt); b.pitch = lerp(b.pitch, .55, dt * .8); return; }
		if (!A.mine && b.net) return follow(b, dt); const T = R.to && A.posOf(R.to), open = R.open > 0, g = A.groundY(b.x, b.z), w = new V3(b.x, g + 14.5, b.z), busy = R.hd[0] || R.hd[1]; b.a += dt * .16;
		if (T) { let x = T.x + Math.sin(b.a) * 32 - R.x, z = T.z + Math.cos(b.a) * 32 - R.z; const k = Math.min(1, 70 / (Math.hypot(x, z) || 1)); x = R.x + x * k; z = R.z + z * k; if (!open || R.doom > 0) w.set(x, Math.max(A.groundY(x, z), g) + clamp(T.y - A.groundY(T.x, T.z) + 3, 19, 130), z); b.yaw = turn(b.yaw, Math.atan2(T.x - b.x, T.z - b.z), (open ? .5 : .9) * dt); }
		w.x -= b.x; w.y -= b.y; w.z -= b.z; const l = w.length(), s = Math.min(l * .8, busy ? 7 : 15); w.multiplyScalar(s / (l || 1)); b.v ||= new V3(); b.v.lerp(w, 1 - Math.exp(-1.3 * dt)); b.x += b.v.x * dt; b.y += b.v.y * dt; b.z += b.v.z * dt; b.pitch = lerp(b.pitch, open && !(R.doom > 0) ? .3 : 0, 1 - Math.exp(-2 * dt));
	},
	show(M, R, dt, A) {
		const b = R.b, t = A.time, dead = R.st === 'dying'; const sink = dead ? smooth(4.4, 6, R.t) * 22 : 0; M.body.position.set(b.x, b.y + R.y - sink + Math.sin(t * .9) * .35, b.z); M.body.rotation.set(b.pitch, b.yaw, 0, 'YXZ'); M.head.rotation.x = M.gate * .12 + Math.sin(t * .7) * .04; const T = R.to && A.posOf(R.to); if (T && !dead) M.head.rotation.x = lerp(M.head.rotation.x, clamp(Math.atan2(b.y + 8 - T.y, Math.hypot(T.x - b.x, T.z - b.z)), -.5, .6), .5);
		M.doors.forEach((d, i) => { const s = i ? 1 : -1; d.position.x = s * M.gate * 2.1; d.rotation.y = s * M.gate * .75; }); // the clock: runs, and goes to twelve while the great blast is gathered
		const k = R.doom > 0 ? 1 - R.doom / 9 : 0; M.hours[0].rotation.z = R.doom > 0 ? 1.05 * (1 - k) : -t * .05; M.hours[1].rotation.z = R.doom > 0 ? 6.283 * (1 - k) : -t * .6; M.halo.scale.setScalar(dead ? Math.max(.01, 1 - smooth(1, 3.6, R.t)) : 1 + k * .35);
		for (const h of M.hands) { const i = h.s > 0 ? 1 : 0, o = pose(R, i, P0[i]); if (dead) { o.p.y = Math.max(A.groundY(o.p.x, o.p.z) + 1.2, o.p.y - R.t * R.t * 5) - smooth(4.4, 6, R.t) * 8; o.curl = .6; } else o.p.y += R.y; h.g.position.copy(o.p); h.g.quaternion.copy(o.q); h.c = lerp(h.c ?? .3, o.curl, 1 - Math.exp(-14 * dt)); h.rows.forEach((r, j) => { r.rotation.x = h.c * (j ? 1.6 : 1.35); }); h.th.rotation.x = h.c * .7; h.th.rotation.y = -h.s * (.75 - h.c * 1.1); }
	},
	pick(A, { up }) { const h = A.R.hd, L = up < 8 ? ['fs', 'fs', 'sw', 'st', 'cr'] : ['cl', 'cl', 'st', 'sw', 'rk']; if (A.R.ph >= 2) L.push('st', 'bm', up < 8 ? 'fs' : 'mn', 'cl'); if (A.R.ph === 3) L.push('cr', 'st', 'sw'); const free = !h[0] || !h[1], both = !h[0] && !h[1]; return L.filter(k => k === 'cl' ? both : k === 'fs' || k === 'sw' ? free : true).concat(free ? [] : 'rk'); },
	cast(A, k, { T, p }) {
		const r = q => Math.round(q * 10) / 10, v = A.velOf(T), R = A.R, i = R.hd[0] ? 1 : R.hd[1] ? 0 : R0() < .5 ? 0 : 1; if (k === 'fs') return { k, i, x: r(p.x + v.x * 1.2), z: r(p.z + v.z * 1.2), n: R.ph >= 2 && !R.hd[1 - i] ? 2 : 1, to: T, cd: R.ph >= 2 ? 1.6 : .7 };
		if (k === 'sw') { const a = A.R.b.yaw + (i ? 1 : -1) * HALF + (R0() - .5) * .7, l = 27, x = p.x + v.x, z = p.z + v.z; return { k, i, a: [r(x + Math.sin(a) * l), r(z + Math.cos(a) * l)], b: [r(x - Math.sin(a) * l), r(z - Math.cos(a) * l)], y: r(p.y), to: T, cd: .9 }; }
		if (k === 'cl') return { k, to: T, w: r(R0() * 6.28), x: r(p.x), y: r(p.y), z: r(p.z), cd: 1.8 }; if (k === 'st') return { k, to: T, a: R0() < .5 ? 1 : -1, x: r(p.x + v.x * .8), z: r(p.z + v.z * .8), cd: 1.6 }; if (k === 'cr') return { k, to: T, s: R0() < .5 ? 1 : -1, a: r(R0() * 6.28), cd: 3.2 }; return null;
	},
	run(A, o) {
		const R = A.R, num = (...q) => q.every(e => Number.isFinite(+e)), i = o.i ? 1 : 0; if (o.k === 'cr') return BELL.run(A, o); // the lights that turn, as the belfry does them: the hands of its clock
		if (o.k === 'fs') { const slam = (i, x, z) => { if (!num(x, z)) return; const p = new V3(x, A.groundY(x, z), z); R.hd[i] = { k: 'fs', t: 0, a: p }; A.quake(p, 1.75, 6.6); }; slam(i, +o.x, +o.z); if (o.n > 1) A.later(.85, () => { const q = A.posOf(o.to); if (q && R.st === 'fight') slam(1 - i, q.x, q.z); }); return true; }
		if (o.k === 'sw') { // an open hand right through the street, or through the air
			if (!o.a || !o.b || !num(...o.a, ...o.b, o.y)) return true; const g = A.groundY((+o.a[0] + +o.b[0]) / 2, (+o.a[1] + +o.b[1]) / 2), low = +o.y < g + 7, y = low ? g + 2.6 : +o.y + 1, h = R.hd[i] = { k: 'sw', t: 0, a: new V3(+o.a[0], y, +o.a[1]), b: new V3(+o.b[0], y, +o.b[1]) }; if (low) A.fx?.lane(h.a, h.b, 8, 1.5); if (A.near()) A.c.tell('raidsw', ['손으로 쓸어요. 줄 밖으로 나가요!', '손바닥이 와요. 위로 피해요!']); const m = low ? null : A.fx?.aimLine(), d = new V3(); let hit = false, roar = false; const c = A.posOf(o.to);
			A.act({ tick(dt) { if (R.hd[i] !== h || R.st !== 'fight') return true; if (h.t < 1.5) { if (!low && c && h.t < 1.1) { const q = A.posOf(o.to); if (q) { const e = 1 - Math.exp(-5 * dt); w1.set(q.x, q.y + 1, q.z).sub(d.copy(h.a).add(h.b).multiplyScalar(.5)).multiplyScalar(e); if (w1.length() < 30) { h.a.add(w1); h.b.add(w1); } } } if (m) { d.copy(h.b).sub(h.a); const l = d.length(); A.fx?.lay(m, h.a, d.normalize(), l, .2 + .08 * Math.sin(h.t * 22)); } return false; } if (m) m.visible = false; if (!roar) { roar = true; A.c.noise?.(.45 * A.loud(h.a, 200), 'bandpass', 380, .9, .6); }
				if (!hit && h.t < 2.6 && A.chest().distanceTo(pose(R, i, P0[i]).p) < 4.6) { hit = true; A.sting(A.DMG.swoop, null, 2.6); A.c.shake(.5); } return h.t > 2.6; }, end() { if (m) A.fx?.off(m); } }); return true;
		}
		if (o.k === 'cl') { // both hands come together on it
			if (!num(o.x, o.y, o.z, o.w)) return true; const c = new V3(+o.x, +o.y + 1, +o.z), hs = [0, 1].map(j => R.hd[j] = { k: 'cl', t: 0, a: c, w: +o.w }); if (A.near()) A.c.tell('raidcl', ['두 손이 와요. 위나 앞으로 빠져요!', '손뼉이에요. 멈추지 말아요!']); let done = false; const g = A.groundY(c.x, c.z); if (c.y < g + 7) A.fx?.warn(new V3(c.x, g, c.z), 5.5, 1.55);
			A.act({ tick(dt) { if (R.hd[0] !== hs[0] || R.st !== 'fight') return true; const t = hs[0].t; if (t < 1.05 && c.y > g + 7) { const q = A.posOf(o.to); if (q && Math.hypot(q.x - c.x, q.z - c.z) < 60) c.lerp(w1.set(q.x, q.y + 1, q.z), 1 - Math.exp(-7 * dt)); } if (t > 1.55 && !done) { done = true; A.bang(c.clone(), 6, true); A.fx?.wave(c.clone().setY(c.y - 1.5), 26, .7, 3); A.c.shake(.5 * A.loud(c, 150)); if (A.chest().distanceTo(c) < 6) A.sting(A.DMG.stomp * 1.3, null, 2.6); } return done; } }); return true;
		}
		if (o.k === 'st') { // columns of light, hour after hour, and the last one in the middle
			if (!num(o.x, o.z) || !A.fx) return true; if (A.near()) A.c.tell('raidst5', ['빛기둥이 시계처럼 떨어져요. 가운데서 벗어나요!', '원 밖으로 나가요. 빛기둥이에요!']); const n = A.mob ? 8 : 12, X0 = +o.x, Z0 = +o.z, s = o.a < 0 ? -1 : 1, up = new V3(0, 1, 0), rad = 4.4; for (let j = 0; j <= n; j++) A.later(j * (1.5 / n) + (j === n ? .25 : 0), () => { if (!A.fx || R.st !== 'fight') return; const a = s * j / n * 6.283, l = j === n ? 0 : 13, x = X0 + Math.sin(a) * l, z = Z0 + Math.cos(a) * l, p = new V3(x, A.groundY(x, z), z), T = 1.2, r = j === n ? 7 : rad, m = A.fx.aimLine(); A.fx.warn(p, r, T); let B = null, tick = 0;
				A.act({ tick(dt) { if (!A.fx) return true; if (this.t < T) { A.fx.lay(m, p, up, 160, .1 + .1 * this.t); return false; } if (!B) { B = A.fx.beam(); m.visible = false; A.c.thud(.5 * A.loud(p, 160)); if (j % 3 === 0) A.boomGround(p, r * .6); } const k = this.t - T, w = r * .45 * smooth(0, .08, k) * (1 - smooth(.3, .55, k)); A.fx.lay(B[0], p, up, 200, Math.max(.01, w)); A.fx.lay(B[1], p, up, 200, Math.max(.01, w * 2)); if ((tick -= dt) <= 0 && k < .4) { tick = 9; const h = A.at(); if (A.flat(h, p) < r + .3) A.sting(A.DMG.bomb * .9, null, 1.4); } return k > .55; }, end() { A.fx?.off(m); if (B) for (const q of B) A.fx?.off(q); } }); }); return true;
		}
		return false;
	},
};
