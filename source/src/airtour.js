// Sightseeing flights from the airport: three airliners that board, taxi, fly round the whole city and land again. Where they are
// depends only on the clock, so everybody online sees the same planes and friends can sit in the same one.
// Passengers can jump out over the city and aim for a landing target (createJump).
import { did } from './daily.js';
import * as THREE from 'three';
import * as MD from './models.js';
import { CURB } from './land.js';

const V3 = THREE.Vector3, H = Math.PI / 2, TAU = Math.PI * 2, S = 1.15;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const COUNT = 3, CYCLE = 330, TURN = 12; // seconds between two departures of one plane; seconds it takes to turn round at the stand
const STANDS = [420, 640, 860], STAND_Z = 1655;
const DESK = { x: 624, z: 1446 };

// [x, z, height, speed]: from the stand over the taxiway to the runway, round the city, and back to the stand
const route = x => [
	[x, STAND_Z, 0, 1.5], [x, 1700, 0, 11], [x, 1748, 0, 11], [x - 28, 1776, 0, 9], [332, 1776, 0, 15], [300, 1806, 0, 9], [300, 1834, 0, 9], [330, 1862, 0, 9], [380, 1862, 0, 18], [640, 1862, 0, 50], [900, 1862, 0, 70], [1040, 1862, 3, 76],
	[1340, 1862, 62, 82], [1720, 1800, 160, 86], [2140, 1560, 270, 88], [2390, 1040, 340, 88], [2240, 480, 340, 86], [1860, 200, 320, 84], [1430, 215, 310, 82], [1030, 372, 300, 80], [600, 300, 280, 80], [190, 280, 260, 80], [-300, 390, 240, 82],
	[-760, 800, 210, 82], [-1040, 1340, 160, 80], [-900, 1770, 100, 76], [-560, 1862, 52, 72], [-200, 1862, 13, 68], [20, 1862, 0, 64], [320, 1862, 0, 46], [640, 1862, 0, 26], [900, 1862, 0, 13], [960, 1852, 0, 9], [980, 1828, 0, 9], [980, 1806, 0, 9], [952, 1776, 0, 16], [x + 30, 1776, 0, 13], [x, 1748, 0, 8], [x, 1700, 0, 8], [x, STAND_Z, 0, 1.5],
];
function plan(x) { // the route as evenly spaced points with the second at which each is reached
	const K = route(x), cv = new THREE.CatmullRomCurve3(K.map(k => new V3(k[0], k[2], k[1])), false, 'centripetal'), M = 120, N = (K.length - 1) * M, P = [], V = [], T = [0];
	for (let i = 0; i <= N; i++) { const u = i / N, p = cv.getPoint(u), k = Math.min(K.length - 2, Math.floor(i / M)), f = i / M - k; p.y = Math.max(0, p.y); if (K[k][2] === 0 && K[k + 1][2] === 0) p.y = 0; P.push(p); V.push(Math.sqrt(K[k][3] ** 2 * (1 - f) + K[k + 1][3] ** 2 * f)); }
	for (let i = 1; i <= N; i++) T.push(T[i - 1] + P[i].distanceTo(P[i - 1]) / ((V[i] + V[i - 1]) / 2));
	const at = (t, out) => { t = clamp(t, 0, T[N]); let a = 0, b = N; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } return out.lerpVectors(P[a], P[b], (t - T[a]) / (T[b] - T[a] || 1)); };
	const half = T.findIndex((t, i) => i > N * .6 && P[i].y === 0 && V[i] < 14); return { at, secs: T[N], land: T[half], P };
}
const a1 = new V3(), a2 = new V3(), a3 = new V3();
export const PLANS = STANDS.map(plan);
// where plane k is at clock T: { x, y, z, yaw, pitch, roll, fly: seconds since it left the stand (below 0 while boarding), left until it has landed and slowed down }
export function planeAt(k, T, o = {}) {
	const R = PLANS[k], s = (((T + k * CYCLE / COUNT) % CYCLE) + CYCLE) % CYCLE, dwell = CYCLE - R.secs, t = s - dwell; o.fly = t; o.left = R.land - t; o.dwell = s;
	if (t < 0) { o.x = STANDS[k]; o.y = CURB; o.z = STAND_Z; o.yaw = Math.PI * (1 - smooth(s / TURN)); o.pitch = o.roll = 0; return o; }
	R.at(t, a1); R.at(t + .6, a2); R.at(t - .6, a3); o.x = a1.x; o.y = a1.y + CURB; o.z = a1.z;
	const dx = a2.x - a3.x, dz = a2.z - a3.z, l = Math.hypot(dx, dz); o.yaw = l > .15 ? Math.atan2(dx, dz) : t < 3 ? 0 : Math.PI;
	o.pitch = a1.y > 0 || a2.y > 0 ? Math.atan2(a2.y - a3.y, l) + .05 * smooth(a2.y / 5) : 0; o.roll = 0;
	if (a1.y > 4) { const y = a1.y, h = (p, q) => Math.atan2(q.x - p.x, q.z - p.z); R.at(t + 1.6, a2); const f = h(a1, a2); R.at(t - 1.6, a3); const b = h(a3, a1), turn = Math.atan2(Math.sin(f - b), Math.cos(f - b)) / 1.6; o.roll = -clamp(turn * l / 1.2 / 9.8, -.42, .42) * smooth(y / 40); }
	return o;
}

export function buildAirTour(t, { mesh, glow, move, rides, SP, BX, CY }) {
	const { sign, board, painted, mats, scene } = t, planes = [];
	const COLOR = [[0x2f7fb8, 0xe8e8e8], [0xc8402e, 0xe8e8e8], [0x2f8a5a, 0xe8c33a]], lights = painted([[SP(.35, 6, 4), 0xff3a2a, [15.2, 5.2, -6]], [SP(.35, 6, 4), 0x3aff5a, [-15.2, 5.2, -6]], [SP(.4, 6, 4), 0xffffff, [0, 3, 14.6]]]);
	for (let k = 0; k < COUNT; k++) {
		const g = new THREE.Group(), body = mesh(t.jet(...COLOR[k])), lit = new THREE.Mesh(lights, glow), P = { g, body, k, now: {}, lock: null }; g.scale.setScalar(S); g.rotation.order = 'YXZ'; g.add(body, lit); planes.push(P);
		P.set = T => { const q = planeAt(k, T, P.now); g.position.set(q.x, q.y, q.z); g.rotation.set(-q.pitch, q.yaw, q.roll); };
		move(900, 1000, g, T => { P.set(P.lock ?? T); P.lock = null; }, 4200); // with a passenger: exactly where the seat was worked out this frame
	}
	// the cabin, seen from the window seat only
	const cab = new THREE.Group(), W = 1.72, Y0 = 2.95, parts = [], WALL = 0xe9eaec, N = 16, z0 = -10, pitchZ = 1.3; {
		parts.push([BX(W * 2, .08, N * pitchZ + 2), 0x3a4252, [0, Y0 - .04, z0 + N * pitchZ / 2]], [BX(W * 2, .08, N * pitchZ + 2), 0xf2f2f0, [0, Y0 + 2.2, z0 + N * pitchZ / 2]], [BX(W * 2, 2.3, .08), 0xd8dade, [0, Y0 + 1.1, z0 + N * pitchZ + 1]], [BX(W * 2, 2.3, .08), 0xd8dade, [0, Y0 + 1.1, z0 - 1]], [BX(.9, 1.95, .1), 0x9aa2ac, [0, Y0 + .98, z0 + N * pitchZ + .95]]);
		for (const s of [-1, 1]) { const L = N * pitchZ + 2, m = z0 + N * pitchZ / 2; parts.push([BX(.08, .82, L), WALL, [s * W, Y0 + .41, m]], [BX(.08, .7, L), WALL, [s * W, Y0 + 1.87, m]], [BX(.55, .36, L), 0xf4f4f2, [s * (W - .28), Y0 + 1.96, m]], [BX(.03, .03, L), 0xfff4d8, [s * (W - .56), Y0 + 1.8, m]]); for (let i = 0; i <= N; i++) parts.push([BX(.08, .72, pitchZ - .84), WALL, [s * W, Y0 + 1.17, z0 + i * pitchZ - pitchZ / 2 + .02]]); }
		for (const s of [-1, 1]) parts.push([BX(15.5, .35, 4.6), 0xdfe3e6, [s * 8.2, 3.5, -2.4], [0, s * .46, s * .07]], [BX(.2, 1.7, 1.6), 0xe8e8e8, [s * 15.2, 4.9, -6], [0, 0, -s * .25]], [CY(1.05, .9, 3.4, 16), 0xe8e8e8, [s * 5.4, 2.2, .6], [H, 0, 0]]); // the wings again: from inside, the plane's own body is hidden
		for (let i = 0; i < N; i++) for (const x of [-1.36, -.82, .82, 1.36]) { const z = z0 + i * pitchZ + .1, c = 0x2a4a7a; if (i !== 9 || x !== 1.36) parts.push( // (one's own seat would be in the way)
			[BX(.48, .14, .5), c, [x, Y0 + .44, z]], [BX(.48, .74, .13), c, [x, Y0 + .82, z - .3], [-.12, 0, 0]], [BX(.36, .2, .15), 0xe8e8e6, [x, Y0 + 1.12, z - .32], [-.12, 0, 0]], [BX(.4, .36, .3), 0x2c3038, [x, Y0 + .2, z]]); }
	}
	const inner = new THREE.Mesh(painted(parts), mats.vc), lamp = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, emissive: 0xffffff, emissiveIntensity: .12, side: THREE.DoubleSide }); inner.material = lamp; inner.receiveShadow = true; cab.add(inner);
	[[1.36, 10], [1.36, 12], [.82, 12], [-1.36, 11], [-.82, 10], [-1.36, 13], [.82, 14], [-.82, 8]].forEach(([x, i], k) => { const o = MD.makeOccupant({ skin: MD.SKINS[k % 5], hair: MD.HAIRS[k * 2 % 5], shirt: MD.SHIRTS[k * 3 % 7], pants: MD.PANTS[k % 5], longHair: k % 3 === 0 }); o.position.set(x, Y0 + .52, z0 + i * pitchZ - .05); cab.add(o); }); // other passengers
	cab.visible = false; scene.add(cab);

	const seatAt = new V3(1.36, Y0 + .38, z0 + 9 * pitchZ + .1), eyeAt = new V3(1.2, Y0 + 1.27, z0 + 9 * pitchZ + .3), v = new V3(); // on the left, where the city is: the tour turns left all the way
	const boarding = T => { for (let k = 0; k < COUNT; k++) { const q = planeAt(k, T); if (q.dwell > TURN + 1 && q.fly < -5) return k; } return -1; };
	const R = { name: '여객기 시내 관광', x: DESK.x, z: DESK.z, price: 500, air: true, cam: 46, secs: 200, planes,
		wait(T) { if (boarding(T) >= 0) return 0; let w = 1e9; for (let k = 0; k < COUNT; k++) { const q = planeAt(k, T); w = Math.min(w, (((TURN + 1.1 - q.dwell) % CYCLE) + CYCLE) % CYCLE); } return Math.max(.06, w); },
		start(T) { const k = Math.max(0, boarding(T)), q = planeAt(k, T); R.secs = q.left; return { k, P: planes[k] }; },
		seat(s, T, k) { const { P } = s; P.lock = T; P.set(T); R.secs = k + P.now.left; P.g.updateMatrixWorld(true); v.copy(seatAt).applyMatrix4(P.g.matrixWorld); return [v.x, v.y, v.z, P.now.yaw]; },
		eye: s => v.copy(eyeAt).applyMatrix4(s.P.g.matrixWorld), up: s => new V3(0, 1, 0).applyQuaternion(s.P.g.quaternion), // where one looks from at the window, and which way is up there
		cabin(s, on) { cab.visible = on; for (const P of planes) P.body.visible = !(on && P === s.P); if (on && s) { cab.position.copy(s.P.g.position); cab.quaternion.copy(s.P.g.quaternion); cab.scale.setScalar(S); } },
	};
	rides.push(R); t.world.airTour = R;
	board('시내 관광 비행', DESK.x, 3.2, DESK.z + 1.6, Math.PI, 5.4, '#12305a', '#ffffff');
	return R;
}


// ---------------------------------------------------------------- the jump
export const DROP = [{ x: 2290, z: 860, name: '동쪽 들판' }, { x: 1648, z: 160, name: '대학교 운동장' }, { x: 1432, z: 148, name: '궁궐 마당' }]; // landing targets, under the route
export function createJump(c) {
	const { S, game } = c, marks = []; let run = null;
	function show(on) {
		if (on && !marks.length) for (const q of DROP) {
			const g = new THREE.Group(); [[24, 0xf4f4f0], [16, 0xd8301e], [9, 0xf4f4f0], [3, 0xd8301e]].forEach(([r, col], i) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 48).rotateX(-H), new THREE.MeshStandardMaterial({ color: col, roughness: .9, polygonOffset: true, polygonOffsetFactor: -4 - i, polygonOffsetUnits: -16 - i * 4 })); m.position.y = .08 + i * .02; m.receiveShadow = true; g.add(m); });
			const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 240, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xff5a3a, transparent: true, opacity: .28, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.position.y = 120; g.add(beam); g.position.set(q.x, c.groundY(q.x, q.z), q.z); c.scene.add(g); marks.push(g);
		}
		for (const m of marks) m.visible = on;
	}
	const near = p => DROP.reduce((b, q) => { const d = Math.hypot(q.x - p.x, q.z - p.z); return d < b[1] ? [q, d] : b; }, [DROP[0], 1e9]);
	return {
		high: s => s.st.P.now.y > 130,
		leave(s) {
			const q = s.st.P.now, p = c.player(), v = new V3(Math.sin(q.yaw), 0, Math.cos(q.yaw)).multiplyScalar(60);
			const pos = new V3(q.x, q.y - 5, q.z); game.seat = null; c.eject().start({ pos, a: q.yaw }, v, true); run = { p }; c.toast('뛰어내렸어요! 빨간 표적을 노리세요');
		},
		aboard: on => { if (!run) show(on); },
		update() {
			if (!run) return ''; const p = c.player(), [q, d] = near(p.pos);
			if (p.dead) { run = null; show(false); return ''; }
			if (c.eject().on) return `🪂 ${q.name} 표적까지 ${Math.round(d)}m · 가까이 내릴수록 상금이 커요`;
			run = null; show(false); const pay = d < 3 ? 30000 : d < 9 ? 20000 : d < 16 ? 12000 : d < 24 ? 8000 : 0;
			if (pay) { S.cash += pay; did('drop'); if (S.dropBest == null || d < S.dropBest) S.dropBest = Math.round(d * 10) / 10; c.toast(`🎯 표적에서 ${d.toFixed(1)}m · 상금 ${c.fmt(pay)}`); c.sfx(1320); c.save(); } else c.toast(`표적에서 ${Math.round(d)}m 떨어졌어요 · 24m 안에 내리면 상금이 있어요`);
			return '';
		},
		stop() { run = null; show(false); }, icons: () => run ? DROP.map(q => ({ x: q.x, z: q.z, col: '#ff5a3a', label: '착지 표적', r: 8 })) : [], get on() { return !!run; },
	};
}
