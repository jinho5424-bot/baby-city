// Drone races: four small racing drones through gates of light, two laps, seen from behind the drone or through its own eye (V).
//  - While a race is on game.drone = { race: true, pos, yaw, pitch }: everything that asks for the scout drone leaves the player alone,
//    and updateDrone() in main.js hands over to fly() here.
//  - A course is a closed row of gates [x, z, height]; the rivals follow a smooth line through them, and that line also says who leads.
//  - Flying is easy on purpose: the height follows the next gate by itself, unless the player climbs or sinks.
//  - A gate that was missed is not flown again, it costs speed for a moment. S.fpv = { best: { course: seconds }, wins }
import * as THREE from 'three';
import { onLevel, inSeoul } from './land.js';
import { solidsNear, CURB } from './world.js';
import { partsOf } from './shapes.js';
import { WATER_Y, offshore } from './swim.js';
import { join, tint, at } from './xmaskit.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), TAU = Math.PI * 2;
const LAPS = 2, HALF = 2.6, FAST = 24, BOOST = 33, PRIZE = [40000, 20000, 10000, 4000], RECORD = 10000;
const FOES = [['번개벌', 0xffd23a, 23.4], ['까마귀', 0xb06aff, 22.2], ['하늘소', 0x4aff8a, 21]], MINE = 0x4adfff;
// pad: where the drones stand before the race, a: which way they look
export const COURSES = [
	{ id: 'town', name: '도심 드론 레이스', sub: '빌딩 숲 사이', pad: [384, 198], gates: [[440, 174, 9], [494, 174, 10], [556, 174, 14], [612, 174, 20], [635, 200, 25], [634, 250, 21], [608, 278, 15], [546, 279, 11], [522, 252, 11], [522, 200, 13], [522, 146, 19], [522, 94, 25], [498, 69, 24], [440, 70, 15], [410, 98, 10], [410, 144, 9]] },
	{ id: 'han', name: '한강 드론 레이스', sub: '다리 밑을 지나서', pad: [-6731, -12335], gates: null },
];
const COL = { dim: new THREE.Color(.05, .07, .09), far: new THREE.Color(.03, .4, .62), next: new THREE.Color(2.6, .62, .02), goal: new THREE.Color(2.4, 1.9, .05) };

let KIT = null; function kit() { // the drone and the gate, made once
	if (KIT) return KIT; const B = [], add = (g, c) => B.push(tint(g, c)), black = '#17191c', R = .2;
	add(new THREE.BoxGeometry(.11, .018, .26), black); add(new THREE.BoxGeometry(.11, .012, .2).translate(0, .06, 0), '#22262a'); for (const x of [-.045, .045]) for (const z of [-.085, .085]) add(new THREE.CylinderGeometry(.006, .006, .05, 6).translate(x, .034, z), '#c8ced3');
	for (const a of [1, 3, 5, 7]) { const s = Math.sin(a * Math.PI / 4), k = Math.cos(a * Math.PI / 4), x = s * R, z = k * R; add(at(new THREE.BoxGeometry(.03, .012, .24), x * .55, 0, z * .55, 0, a * Math.PI / 4), black); add(new THREE.CylinderGeometry(.026, .03, .03, 12).translate(x, .02, z), '#aab2b9'); add(new THREE.CylinderGeometry(.006, .006, .03, 6).translate(x, .045, z), '#e8ecef'); add(new THREE.BoxGeometry(.018, .018, .03).translate(x, -.014, z), black); }
	add(at(new THREE.BoxGeometry(.062, .042, .13), 0, .09, -.01), '#2b57c9'); add(new THREE.BoxGeometry(.068, .046, .022).translate(0, .09, -.01), '#e8402a'); // battery and its strap
	add(at(new THREE.BoxGeometry(.05, .05, .045), 0, .035, .14, -.5), black); add(at(new THREE.CylinderGeometry(.016, .019, .02, 14).rotateX(Math.PI / 2), 0, .05, .168, -.5), '#0a1a2c'); add(at(new THREE.CylinderGeometry(.003, .003, .1, 5), 0, .1, -.14, -.5), black); add(at(new THREE.CylinderGeometry(.014, .014, .02, 10), 0, .145, -.165, -.5), '#e8402a');
	const glow = []; for (const a of [1, 3, 5, 7]) glow.push(at(new THREE.BoxGeometry(.012, .008, .17), Math.sin(a * Math.PI / 4) * .1, .011, Math.cos(a * Math.PI / 4) * .1, 0, a * Math.PI / 4)); glow.push(new THREE.BoxGeometry(.09, .016, .008).translate(0, .03, -.13));
	const disc = []; for (const a of [1, 3, 5, 7]) disc.push(new THREE.CircleGeometry(.108, 20).rotateX(-Math.PI / 2).translate(Math.sin(a * Math.PI / 4) * R, .055, Math.cos(a * Math.PI / 4) * R));
	// the gate: a square of truss with light along its inside; its middle at the origin, one flies along z
	const F = [], f = (g, c) => F.push(tint(g, c)), H = HALF + .22, W = HALF * 2 + .9; for (const s of [-1, 1]) { f(new THREE.BoxGeometry(W, .34, .34).translate(0, s * H, 0), '#20252a'); f(new THREE.BoxGeometry(.34, W - .6, .34).translate(s * H, 0, 0), '#20252a'); for (const u of [-1, 1]) f(at(new THREE.BoxGeometry(.9, .1, .36), s * (H - .3), u * (H - .3), 0, 0, 0, -s * u * Math.PI / 4), '#8d969d'); }
	f(new THREE.BoxGeometry(2.6, .62, .1).translate(0, H + .5, 0), '#10151a'); for (let i = 0; i < 10; i++) for (const r of [0, 1]) f(new THREE.BoxGeometry(.24, .24, .12).translate(-1.08 + i * .24, H + .38 + r * .24, 0), (i + r) % 2 ? '#f2f4f5' : '#15181b');
	const L = [], l = HALF + .02; for (const s of [-1, 1]) for (const z of [-.12, .12]) { L.push(new THREE.BoxGeometry(l * 2, .11, .09).translate(0, s * l, z)); L.push(new THREE.BoxGeometry(.11, l * 2, .09).translate(s * l, 0, z)); } for (const g of [...glow, ...L]) g.deleteAttribute('uv');
	const M = o => new THREE.MeshStandardMaterial({ vertexColors: true, ...o });
	return KIT = { body: join(B), glow: join(glow), disc: join(disc), frame: join(F), light: join(L), pole: new THREE.CylinderGeometry(.07, .09, 1, 8).translate(0, .5, 0), mBody: M({ roughness: .4, metalness: .25 }), mFrame: M({ roughness: .55, metalness: .3 }), mPole: new THREE.MeshStandardMaterial({ color: 0x3a4147, roughness: .5, metalness: .5 }), mDisc: new THREE.MeshBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }), mLight: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }) };
}

// c: what trips.js has
export function createFpv(c) {
	const { S, game, scene, camera } = c; let R = null, stand = null, lookT = 0; const made = {}, near = { c: null }; const D = () => { const d = S.fpv && typeof S.fpv === 'object' ? S.fpv : S.fpv = {}; d.best ||= {}; d.wins ||= 0; return d; };
	const clock = t => `${t / 60 | 0}:${(t % 60).toFixed(1).padStart(4, '0')}`, low = (x, z, y) => { const g = onLevel(y, () => c.groundY(x, z)); return offshore(x, z, y) > 0 ? Math.max(g, WATER_Y) : g; };
	// the course by the river lies along the bank of 뚝섬, out and back under the bridge: [metres along, metres out, height]
	const RIVER = [[18, 26, 4], [72, 36, 5], [128, 28, 8], [180, 34, 5], [232, 33, 3.9], [282, 44, 7], [304, 72, 12], [284, 97, 8], [238, 98, 3.9], [182, 92, 6], [126, 102, 13], [70, 90, 17], [10, 68, 12], [-20, 48, 7]];
	function course(C) {
		if (made[C.id]) return made[C.id]; let G = C.gates; if (!G) { const q = c.riverside?.(); if (!q) return null; G = RIVER.map(([a, o, y]) => [q.x + q.tx * a + q.nx * o, q.z + q.tz * a + q.nz * o, y]); }
		const P = G.map(([x, z, y]) => new V3(x, Math.max(0, C.gates ? c.groundY(x, z) : 0) + y, z)), line = new THREE.CatmullRomCurve3(P, true, 'centripetal'); line.arcLengthDivisions = 1200; const len = line.getLength(), lens = line.getLengths(1200), N = Math.round(len / 2), pts = [], dir = []; for (let i = 0; i < N; i++) { pts.push(line.getPointAt(i / N)); dir.push(line.getTangentAt(i / N)); }
		const gates = P.map((p, i) => { const t = line.getTangent(i / P.length), a = Math.atan2(t.x, t.z); return { p, a, s: lens[Math.round(i / P.length * 1200)], dx: Math.sin(a), dz: Math.cos(a) }; }), bend = pts.map((_, i) => { const a = dir[i], b = dir[(i + 4) % N]; return a.angleTo(b) / 8; });
		const g0 = gates[0], sx = C.pad[0], sz = C.pad[1]; return made[C.id] = { C, gates, len, N, pts, dir, bend, pad: { x: sx, z: sz, a: Math.atan2(g0.p.x - sx, g0.p.z - sz) } };
	}
	const on = (K, s, out) => { const f = (s / K.len % 1 + 1) % 1 * K.N, i = f | 0, a = K.pts[i], b = K.pts[(i + 1) % K.N]; return out.lerpVectors(a, b, f - i); };

	// ---------------------------------------------------------------- shapes in the world
	function drone(col) { const k = kit(), g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(1.6), toneMapped: false }), b = new THREE.Mesh(k.body, k.mBody); b.castShadow = true; g.add(b, new THREE.Mesh(k.glow, m), new THREE.Mesh(k.disc, k.mDisc)); g.scale.setScalar(1.7); g.rotation.order = 'YXZ'; g.userData.skip = true; g.userData.m = m; scene.add(g); return g; }
	const undrone = g => { scene.remove(g); g.userData.m.dispose(); };
	function arches(K) {
		const k = kit(), n = K.gates.length, M4 = new THREE.Matrix4(), fr = new THREE.InstancedMesh(k.frame, k.mFrame, n), li = new THREE.InstancedMesh(k.light, k.mLight, n), po = new THREE.InstancedMesh(k.pole, k.mPole, n * 2), q = new THREE.Quaternion(), up = new V3(0, 1, 0), v = new V3();
		K.gates.forEach((g, i) => { q.setFromAxisAngle(up, g.a); M4.compose(g.p, q, v.set(1, 1, 1)); fr.setMatrixAt(i, M4); li.setMatrixAt(i, M4); li.setColorAt(i, COL.far); for (const s of [0, 1]) { const o = (s ? 1 : -1) * (HALF + .22), x = g.p.x + g.dz * o, z = g.p.z - g.dx * o, y = low(x, z, 0) - .3; M4.compose(v.set(x, y, z), q, new V3(1, Math.max(.1, g.p.y - HALF - .3 - y), 1)); po.setMatrixAt(i * 2 + s, M4); } });
		for (const m of [fr, li, po]) { m.frustumCulled = false; m.userData.skip = true; scene.add(m); } fr.castShadow = true;
		// the next one is marked so that it is seen from far away by day too: a sheet of colour in it and an arrow over it
		const hint = new THREE.Group(), hm = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: .3, depthWrite: false, side: THREE.DoubleSide, fog: false, toneMapped: false }), am = new THREE.MeshBasicMaterial({ color: 0xff6a1a, fog: false, toneMapped: false }), hg = new THREE.PlaneGeometry(HALF * 2, HALF * 2), ag = new THREE.ConeGeometry(.9, 1.7, 4).rotateX(Math.PI); const arrow = new THREE.Mesh(ag, am); hint.add(new THREE.Mesh(hg, hm), arrow); hint.userData.skip = true; scene.add(hint);
		return { spin(t) { arrow.position.y = HALF + 2.7 + Math.sin(t * 5) * .3; arrow.rotation.y = t * 2; hm.opacity = .24 + Math.sin(t * 5) * .07; }, paint(next, last) { hint.position.copy(K.gates[next].p); hint.rotation.y = K.gates[next].a; hm.color.set(last && !next ? 0xffd21a : 0xff6a1a); am.color.copy(hm.color); for (let i = 0; i < n; i++) li.setColorAt(i, i === next ? last && i === 0 ? COL.goal : COL.next : i === (next + 1) % n ? COL.far : COL.dim); li.instanceColor.needsUpdate = true; }, drop() { for (const m of [fr, li, po]) { scene.remove(m); m.dispose(); } scene.remove(hint); for (const o of [hm, am, hg, ag]) o.dispose(); } };
	}
	function board(C) { const cv = document.createElement('canvas'); cv.width = 384; cv.height = 240; const q = cv.getContext('2d'); q.fillStyle = '#10151c'; q.fillRect(0, 0, 384, 240); q.strokeStyle = '#4adfff'; q.lineWidth = 8; q.strokeRect(12, 12, 360, 216); q.textAlign = 'center'; q.fillStyle = '#fff'; q.font = '800 42px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText(C.name, 192, 96, 330); q.fillStyle = '#4adfff'; q.font = '700 28px "Apple SD Gothic Neo","Malgun Gothic",sans-serif'; q.fillText(C.sub, 192, 144, 330); q.fillStyle = '#ffd23a'; q.fillText(`1등 ${c.fmt(PRIZE[0])}`, 192, 190, 330); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }
	function build(K) { // a mat with four marks, a board, and the three rivals waiting
		const W = [], g = new THREE.Group(), { x, z, a } = K.pad, y = c.groundY(x, z), col = [MINE, ...FOES.map(f => f[1])]; W.push(tint(new THREE.BoxGeometry(5, .04, 1.6).translate(0, .03, 0), '#1a1f24')); col.forEach((k, i) => { W.push(tint(new THREE.RingGeometry(.38, .46, 28).rotateX(-Math.PI / 2).translate(-1.8 + i * 1.2, .056, 0), '#' + new THREE.Color(k).getHexString())); }); for (let i = 0; i < 20; i++) W.push(tint(new THREE.BoxGeometry(.25, .008, .12).translate(-2.375 + i * .25, .052, .72), i % 2 ? '#f2f4f5' : '#15181b'));
		for (const s of [-.8, .8]) W.push(tint(new THREE.CylinderGeometry(.035, .035, 1.6, 8).translate(4 + s, .8, 0), '#9aa3aa')); const geo = join(W), base = new THREE.Mesh(geo, kit().mFrame), tex = board(K.C), sm = new THREE.MeshStandardMaterial({ map: tex, roughness: .6, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .35 }), sg = new THREE.BoxGeometry(1.9, 1.19, .06), sign = new THREE.Mesh(sg, sm); sign.position.set(4, 1.75, 0); sign.rotation.y = Math.PI; g.add(base, sign); g.position.set(x, y, z); g.rotation.y = a; g.userData.skip = true; base.receiveShadow = sign.castShadow = true; scene.add(g);
		const wait = col.map((k, i) => { const d = drone(k); place0(d, K, i, y); return d; }); return { K, g, wait, show(v) { for (const d of wait) d.visible = v; }, drop() { scene.remove(g); geo.dispose(); sg.dispose(); tex.dispose(); sm.dispose(); wait.forEach(undrone); } };
	}
	const slot = (K, i, out) => { const o = -1.8 + i * 1.2, { x, z, a } = K.pad; return out.set(x + Math.cos(a) * o, 0, z - Math.sin(a) * o); };
	function place0(d, K, i, y) { slot(K, i, d.position); d.position.y = y + .1; d.rotation.set(0, K.pad.a, 0); }
	let mark = null; function look(dt) {
		if ((lookT -= dt) > 0) return; lookT = .8; if (R) return; const p = c.player(), o = p.car ? p.car.pos : p.pos; let b = null, bd = 220; for (const C of COURSES) { const d = Math.hypot(C.pad[0] - o.x, C.pad[1] - o.z); if (d < bd) { const K = course(C); if (K) { bd = d; b = K; } } }
		if (stand && stand.K !== b) { stand.drop(); stand = null; } if (b && !stand) { stand = build(b); mark ||= c.marker(0, 0, 0, 0x4adfff); } if (mark) { mark.group.visible = !!b; if (b) mark.group.position.set(b.pad.x - Math.sin(b.pad.a) * 2.4, c.groundY(b.pad.x, b.pad.z), b.pad.z - Math.cos(b.pad.a) * 2.4); } near.c = b;
	}

	// ---------------------------------------------------------------- the race
	function begin(K) {
		const p = c.player(), y = c.groundY(K.pad.x, K.pad.z), A = K.pad.a; stand.show(false); p.vel.set(0, 0, 0); p.yaw = A; const pos = slot(K, 0, new V3()); pos.y = y + .1; game.drone = { race: true, pos, yaw: A, pitch: -.1, bat: 1e9, home: p.pos.clone() };
		const s0 = K.gates[0].s - Math.hypot(K.gates[0].p.x - K.pad.x, K.gates[0].p.z - K.pad.z);
		R = { K, d: game.drone, t: -3.6, beep: 4, lap: 0, i: 0, gates: arches(K), me: drone(MINE), vel: new V3(), yawV: 0, roll: 0, nose: 0, boost: .5, slow: 0, cam: new V3(), snap: true, thr: 0, done: 0, view: S.view, s0, foes: FOES.map(([name, col, v], i) => ({ name, col, v, g: drone(col), s: s0, from: slot(K, i + 1, new V3()).setY(y + .1), off: [(i - 1) * 1.1, (i % 2 ? .7 : -.5)], pos: new V3(), was: new V3(), roll: 0 })) };
		for (const f of R.foes) { f.pos.copy(f.from); f.was.copy(f.from); } R.gates.paint(0); c.toast(c.isTouch() ? '🛸 스틱으로 날아요 · 높이는 저절로 맞춰져요 · 오른쪽 버튼으로 오르내리기' : '🛸 WASD 비행 · 마우스 방향 · SHIFT 부스트 · SPACE, C 오르내리기 · V 시점');
	}
	function end(msg) { const r = R; if (!r) return; R = null; r.gates.drop(); undrone(r.me); for (const f of r.foes) undrone(f.g); if (game.drone === r.d) game.drone = null; game.objOverride = null; stand?.show(true); const p = c.player(); p.camYaw = p.yaw; camera.rotation.set(0, 0, 0); c.snap(); if (msg) c.toast(msg); }
	function input() { const t = c.touchState, k = c.keys, st = (c.isTouch() || t.stickId === 'pad') && t.stickId != null, x = st ? t.mx : (k.has('d') ? 1 : 0) - (k.has('a') ? 1 : 0), y = st ? -t.my : (k.has('w') ? 1 : 0) - (k.has('s') ? 1 : 0); return { x, y, run: k.has('shift') || st && y > .96, up: (k.has(' ') ? 1 : 0) - (k.has('c') || c.mouse.right || k.has('aim') ? 1 : 0) }; }
	const hitN = new V3(); // pushes a ball out of what stands there; true: it touched something
	function bump(q, r) {
		let hit = false; for (const s of solidsNear(q.x, q.z, 2)) { if (s.kind === 'wall' && s.x1 - s.x0 > 3 && s.z1 - s.z0 > 3 && inSeoul(q.x, q.z)) continue; const P = partsOf(s) || [{ x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, y0: -9, y1: s.h + CURB }]; // (the rails of a bridge lying askew are boxes far too wide)
			for (const b of P) { const a = [q.x - b.x0 + r, b.x1 + r - q.x, q.z - b.z0 + r, b.z1 + r - q.z, b.y1 + r - q.y, q.y - b.y0 + r]; let m = 0; for (let i = 1; i < 6; i++) if (a[i] < a[m]) m = i; if (a[m] <= 0) continue; hitN.set(m === 0 ? -1 : m === 1 ? 1 : 0, m === 4 ? 1 : m === 5 ? -1 : 0, m === 2 ? -1 : m === 3 ? 1 : 0); q.addScaledVector(hitN, a[m]); hit = true; } }
		return hit;
	}
	const _a = new V3(), _b = new V3(), _c = new V3(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
	// one step of the player's drone, called in place of the scout's
	function fly(dt) {
		const r = R, d = game.drone; if (!r || r.d !== d) { game.drone = null; return; } const sens = .0022 * S.sens, p = c.player(), m = c.mouse, K = r.K;
		if (c.pressed.has('f') || c.pressed.has('t')) { c.pressed.delete('f'); c.pressed.delete('t'); end('드론 레이스를 그만뒀어요'); return; }
		let turn = 0; if (m.locked || m.noLock || m.pad) { turn = -m.dx * sens; d.pitch = clamp(d.pitch - m.dy * sens, -.9, .6); } m.dx = m.dy = 0; const i = r.t < 0 ? { x: 0, y: 0, up: 0 } : input(), yaw0 = d.yaw;
		r.yawV += (-i.x * 2.1 - r.yawV) * (1 - Math.exp(-9 * dt)); d.yaw = wrap(d.yaw + turn + r.yawV * dt); const g = K.gates[r.i], far = Math.hypot(g.p.x - d.pos.x, g.p.z - d.pos.z);
		const go = i.run && i.y > .2 && r.boost > 0; r.boost = clamp(r.boost - (go ? dt * .42 : 0), 0, 1); r.slow = Math.max(0, r.slow - dt); r.fast = lerp(r.fast || 0, go ? 1 : 0, 1 - Math.exp(-5 * dt)); const top = (go ? BOOST : FAST) * (r.slow > 0 ? .5 : 1);
		if (r.t >= 0) {
			const want = _a.set(Math.sin(d.yaw), 0, Math.cos(d.yaw)).multiplyScalar(i.y > 0 ? i.y * top : i.y * 9), v = Math.hypot(r.vel.x, r.vel.z), help = clamp((g.p.y - d.pos.y) / Math.max(.45, far / Math.max(8, v) * .7), -11, 11); // arrives at the height of the gate a little early
			want.y = i.up ? i.up * 10 : far < 130 ? help : 0; const e = 1 - Math.exp(-(i.y ? 2.5 : 1.3) * dt); r.vel.x += (want.x - r.vel.x) * e; r.vel.z += (want.z - r.vel.z) * e; r.vel.y += (want.y - r.vel.y) * (1 - Math.exp(-5 * dt));
			const was = _b.copy(d.pos), n = Math.max(1, Math.ceil(r.vel.length() * dt / .35)); let hit = false; for (let k = 0; k < n; k++) { d.pos.addScaledVector(r.vel, dt / n); if (bump(d.pos, .34)) { hit = true; const into = r.vel.dot(hitN); if (into < 0) { r.vel.addScaledVector(hitN, -into * 1.45); if (-into > 5) { r.vel.multiplyScalar(.45); crash(-into); } } } const lo = low(d.pos.x, d.pos.z, d.pos.y) + .35; if (d.pos.y < lo) { d.pos.y = lo; if (r.vel.y < -7) crash(-r.vel.y); r.vel.y = Math.max(0, -r.vel.y * .3); } }
			d.pos.y = Math.min(d.pos.y, K.top ??= Math.max(...K.gates.map(g => g.p.y)) + 45); gates(was);
			if (!R) return; if (Math.hypot(g.p.x - d.pos.x, g.p.z - d.pos.z) > 320) { back(); c.toast('코스로 돌아왔어요'); } if (c.pressed.has('r')) { c.pressed.delete('r'); back(); }
		}
		const q = r.me, v = Math.hypot(r.vel.x, r.vel.z), yv = wrap(d.yaw - yaw0) / Math.max(dt, .001); r.roll += (clamp(-yv * .32 * Math.min(1, v / 12) + i.x * .18, -1.05, 1.05) - r.roll) * (1 - Math.exp(-7 * dt)); r.nose += (clamp(i.y * .42 + r.fast * .16, -.35, .6) - r.nose) * (1 - Math.exp(-5 * dt)); d.thr = clamp(.3 + v / 30 + Math.abs(i.up) * .2, 0, 1.3);
		const shiver = Math.sin(r.t * 31) * .006; q.position.copy(d.pos); q.rotation.set(r.nose + shiver, d.yaw, r.roll); q.children[2].rotation.y += dt * 50;
		// the eye: in front of the drone, or behind and above it
		const fov = S.fov * (1 + clamp(v / 33, 0, 1) * .16 + r.fast * .1); camera.fov = lerp(camera.fov, Math.min(112, fov), 1 - Math.exp(-6 * dt)); camera.updateProjectionMatrix(); const first = S.view === 'first'; q.visible = !first;
		if (first) { camera.position.copy(d.pos).addScaledVector(_a.set(Math.sin(d.yaw), 0, Math.cos(d.yaw)), .3); camera.position.y += .12; camera.quaternion.setFromEuler(_e.set(d.pitch * .8 - r.nose * .12, d.yaw + Math.PI, r.roll * -.75, 'YXZ')); r.snap = true; }
		else { const P = clamp(d.pitch, -.7, .35), dist = 2.9 + r.fast * .5; _a.set(-Math.sin(d.yaw) * Math.cos(P), -Math.sin(P) + .2, -Math.cos(d.yaw) * Math.cos(P)).multiplyScalar(dist); _c.copy(d.pos).add(_a); if (r.snap) { r.cam.copy(_c); r.snap = false; } else { r.cam.addScaledVector(r.vel, dt * .8); r.cam.lerp(_c, 1 - Math.exp(-9 * dt)); } camera.position.copy(r.cam); const lo = low(r.cam.x, r.cam.z, r.cam.y) + .25; if (camera.position.y < lo) camera.position.y = lo; camera.lookAt(_c.copy(d.pos).addScaledVector(_a.set(Math.sin(d.yaw), 0, Math.cos(d.yaw)), 3).setY(d.pos.y + .55)); camera.rotateZ(-r.roll * .22); }
		p.vel.set(0, 0, 0); game.objOverride = null;
	}
	function crash(v) { c.noise(clamp(v / 22, .15, .8), 'bandpass', 1800, .16, 1.2); c.thud(clamp(v / 24, .15, .7)); c.shake(.25); if (R) { R.boost *= .6; } }
	function back() { const r = R, n = r.K.gates.length, g = r.K.gates[(r.i + n - 1) % n]; r.d.pos.copy(r.i || r.lap ? g.p : slot(r.K, 0, _a).setY(c.groundY(r.K.pad.x, r.K.pad.z) + 1)); r.d.yaw = r.i || r.lap ? g.a : r.K.pad.a; r.vel.set(0, 0, 0); r.snap = true; r.slow = .6; }
	function gates(was) {
		const r = R, d = r.d, n = r.K.gates.length, g = r.K.gates[r.i], a = (was.x - g.p.x) * g.dx + (was.z - g.p.z) * g.dz, b = (d.pos.x - g.p.x) * g.dx + (d.pos.z - g.p.z) * g.dz; if (!(a < 0 && b >= 0)) return; const t = a / (a - b || 1), x = lerp(was.x, d.pos.x, t) - g.p.x, z = lerp(was.z, d.pos.z, t) - g.p.z, y = lerp(was.y, d.pos.y, t) - g.p.y, off = x * g.dz - z * g.dx; if (Math.abs(off) > 45) return;
		const ok = Math.abs(off) < HALF + .15 && Math.abs(y) < HALF + .15, mid = Math.abs(off) < 1 && Math.abs(y) < 1; if (ok) { r.boost = Math.min(1, r.boost + (mid ? .3 : .18)); c.tone(mid ? 1175 : 880, .08, 'sine', .07); if (mid) setTimeout(() => c.tone(1568, .09, 'sine', .05), 60); } else { r.slow = 1.6; r.miss = (r.miss || 0) + 1; c.tone(200, .22, 'square', .05); c.toast('문을 놓쳤어요 · 잠깐 느려져요'); }
		r.i++; if (r.i >= n) { r.i = 0; r.lap++; if (r.lap < LAPS) c.toast(`🏁 ${r.lap + 1}바퀴째`); } const last = r.lap === LAPS; if (last && r.i === 1) { finish(); return; } r.gates.paint(r.i, last);
	}
	const total = K => K.len * LAPS; // from the first gate round to the first gate again
	const mine = () => { const r = R, n = r.K.gates.length, g = r.K.gates[r.i], prev = r.K.gates[(r.i + n - 1) % n], seg = ((g.s - prev.s) % r.K.len + r.K.len) % r.K.len, left = Math.hypot(g.p.x - r.d.pos.x, g.p.z - r.d.pos.z); return (r.lap * n + r.i === 0 ? 0 : r.lap * r.K.len + (r.i ? g.s : 0) - r.K.gates[0].s * (r.i ? 1 : 0)) - Math.min(left, r.lap * n + r.i === 0 ? 99 : seg); };
	const place = () => 1 + R.foes.filter(f => f.end != null || f.s - R.K.gates[0].s > mine()).length;
	function finish() {
		const r = R, t = Math.round(r.t * 10) / 10, n = 1 + r.foes.filter(f => f.end != null).length, d = D(), id = r.K.C.id, had = d.best[id] != null, rec = !had || t < d.best[id], sum = PRIZE[n - 1] + (rec && had ? RECORD : 0); if (rec) d.best[id] = t; if (n === 1) d.wins++; S.cash += sum; end(); c.toast(`${['🥇', '🥈', '🥉', '🏁'][n - 1]} ${n}등 · ${clock(t)} · +${c.fmt(sum)}${rec && had ? ' · 최고 기록!' : ''}`); c.sfx(n === 1 ? 1320 : 880); c.save();
	}
	function rivals(dt) {
		const r = R, K = r.K, my = mine(); for (const f of r.foes) {
			f.was.copy(f.pos); if (r.t >= 0) { const lead = f.s - K.gates[0].s - my, tie = clamp(1 - lead / 300, .84, 1.16), i = ((f.s / K.len % 1 + 1) % 1 * K.N | 0) % K.N, slow = clamp(1.25 - K.bend[i] * 6, .72, 1); f.sp = lerp(f.sp || 0, f.v * tie * slow, 1 - Math.exp(-1.6 * dt)); f.s += f.sp * dt; if (f.end == null && f.s - K.gates[0].s >= total(K)) f.end = r.t; }
			const k = clamp(r.t / 2.2, 0, 1), e = k * k * (3 - 2 * k), i = ((f.s / K.len % 1 + 1) % 1 * K.N | 0) % K.N, t = K.dir[i]; on(K, f.s, _a); const l = Math.hypot(t.x, t.z) || 1, sway = Math.sin(r.t * .9 + f.v) * .4; _a.x += t.z / l * (f.off[0] + sway); _a.z -= t.x / l * (f.off[0] + sway); _a.y += f.off[1] * .8; f.pos.lerpVectors(f.from, _a, e);
			const yaw = r.t > 0 ? Math.atan2(t.x, t.z) : K.pad.a, yv = f.yaw === undefined ? 0 : wrap(yaw - f.yaw) / Math.max(dt, .001); f.yaw = yaw; f.roll += (clamp(-yv * .5, -1, 1) - f.roll) * (1 - Math.exp(-5 * dt)); f.g.position.copy(f.pos); f.g.rotation.set(r.t > 0 ? .5 : 0, yaw, f.roll); f.g.children[2].rotation.y += dt * 45;
		}
	}
	return {
		get on() { return !!R; }, get state() { return { R, stand }; }, course: id => course(COURSES.find(C => C.id === id)), fly, begin, COURSES, bump,
		update(dt) {
			look(dt); const r = R; if (!r) return ''; const p = c.player(); if (p.dead) { end('쓰러져서 레이스가 끝났어요'); return ''; } if (game.drone !== r.d) { end(); return ''; } const t0 = r.t; r.t += dt; r.gates.spin(r.t);
			if (r.t < 0) { const n = Math.ceil(-r.t); if (n < r.beep && n <= 3) { r.beep = n; c.tone(520, .16, 'sine', .1); } rivals(dt); return `🛸 ${n > 3 ? '준비' : n}`; } if (t0 < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발!'); }
			rivals(dt); if (r.foes.every(f => f.end != null)) { r.late = (r.late ?? 60) - dt; if (r.late < 0) { end('시간이 너무 오래 걸려서 레이스가 끝났어요'); return ''; } }
			const g = r.K.gates[r.i], a = wrap(Math.atan2(g.p.x - r.d.pos.x, g.p.z - r.d.pos.z) - r.d.yaw), way = Math.abs(a) < .55 ? '' : a > 0 ? '⬅ ' : '➡ '; return `🛸 ${way}${place()}등 · ${clock(r.t)} · ${Math.min(LAPS, r.lap + 1)}/${LAPS}바퀴 · 부스트 ${Math.round(r.boost * 100)}%`;
		},
		prompt() {
			if (R || !stand) return ''; const p = c.player(); if (p.car || p.dead || p.swim) return ''; const K = stand.K; if (Math.hypot(K.pad.x - p.pos.x, K.pad.z - p.pos.z) > 4.5) return ''; if (c.pressed.has('f')) { c.pressed.delete('f'); const why = game.wanted ? '수배 중에는 나갈 수 없어요' : c.suit().on ? '슈트를 벗고 나가세요' : c.blocked(); if (why) c.toast(why); else begin(K); return ''; } const b = D().best[K.C.id]; return `<kbd>F</kbd> ${K.C.name} 나가기${b ? ` · 최고 ${clock(b)}` : ` · 상대 3명`}`;
		},
		icons: () => R ? [{ x: R.K.gates[R.i].p.x, z: R.K.gates[R.i].p.z, col: '#ff6a1a', label: '다음 문', r: 7 }, { x: R.d.pos.x, z: R.d.pos.z, col: '#ffffff', label: '내 드론', r: 6 }, ...R.foes.map(f => ({ x: f.pos.x, z: f.pos.z, col: '#' + new THREE.Color(f.col).getHexString(), label: f.name, r: 5, near: true }))] : [],
		todo: () => COURSES.map(C => { const b = D().best[C.id]; return ['🛸 ' + C.name, `${C.sub} · 상대 3명 · 1등 ${c.fmt(PRIZE[0])}${b ? ` · 최고 ${clock(b)}` : ''}`, { x: C.pad[0], z: C.pad[1] }]; }),
		stop() { end(); },
	};
}
