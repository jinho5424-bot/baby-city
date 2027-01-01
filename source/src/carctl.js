// The small things one does with a car besides driving it: windows, turn signals, the ignition, and pushing it by hand.
//   windows   every pane of the real models is a piece of its own; panes() finds the ones in the doors, slides them down along their own
//             slope and cuts them off where they enter the door. Only a car with a window down gets a glass material of its own.
//   signals   car.sig = -1 left, 1 right, 2 both, 0 off. The corners of the car's own lamp glass again, in amber, a hair in front of it.
//             They go out by themselves after the turn. The traffic signals too: before a corner, when it pulls out, when it has broken down.
//   ignition  car.engOff: switched off by the driver; car.idling: he got out and left it running (F kept down while getting out).
//   pushing   walk against the front or the back of a car without a driver and keep walking.
// Keys at the wheel: U window (held: all of them), comma and full stop left and right, slash both, X ignition. Phone: ⋯ > 차 조작; gamepad: SHARE, then the cross.
import * as THREE from 'three';

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), V3 = THREE.Vector3;
const GLIDE = 1.9, BEAT = 1.45, CRANK = .75, KEEP = .38, LEAN_IN = .65; // seconds for a window; blinks a second; the starter; F held so long leaves the engine on; walking against a car before it moves
const IDLE_USE = .0025; // litres a second
const AMBER = 0xff8a10;

// ---------------------------------------------------------------- the panes of a model
// Marks every corner of the glass with the pane it belongs to: 0 none, 1 front left, 2 front right, 3 and 4 the doors behind, 5 and 6 a side
// made of one piece (there the edge only sinks). Kept with the geometry: F, R = [edge at z 0, its slope, way down, outwards per metre].
const MARK = new WeakMap();
function panes(g, I, door) {
	if (MARK.has(g)) return MARK.get(g);
	const P = g.attributes.position, X = g.index, n = P.count, off = door ? I.door : [0, 0, 0], eye = I.eye?.[1] > .5 ? I.eye[2] - .06 : I.steer[2] - .52, tall = (I.fit?.roof ?? 1.5) > 1.25;
	const ids = new Map(), at = new Int32Array(n), up = []; const root = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
	for (let i = 0; i < n; i++) { const k = `${Math.round(P.getX(i) * 2000)},${Math.round(P.getY(i) * 2000)},${Math.round(P.getZ(i) * 2000)}`; let v = ids.get(k); if (v === undefined) { ids.set(k, v = up.length); up.push(v); } at[i] = v; }
	const T = X ? X.count : n, c = i => X ? X.getX(i) : i;
	for (let t = 0; t < T; t += 3) { const a = root(at[c(t)]); up[root(at[c(t + 1)])] = a; up[root(at[c(t + 2)])] = a; }
	const C = new Map(), a = new V3(), b = new V3(), d = new V3();
	for (let t = 0; t < T; t += 3) {
		const r = root(at[c(t)]); let o = C.get(r); if (!o) C.set(r, o = { n: new V3(), a: 0, x: 0, y1: -9, z0: 9, z1: -9, v: new Set() });
		for (let k = 0; k < 3; k++) { const i = c(t + k), z = P.getZ(i) + off[2], y = P.getY(i) + off[1]; o.v.add(i); o.y1 = Math.max(o.y1, y); o.z0 = Math.min(o.z0, z); o.z1 = Math.max(o.z1, z); o.x += P.getX(i) + off[0]; }
		a.fromBufferAttribute(P, c(t)); b.fromBufferAttribute(P, c(t + 1)).sub(a); d.fromBufferAttribute(P, c(t + 2)).sub(a); b.cross(d); o.a += b.length() / 2; o.n.add(b);
	}
	const win = new Float32Array(n), M = { F: null, R: null, split: -99, has: 0 }; let split = null;
	const line = (V, lo = -99, hi = 99) => { // the lower edge as a straight line along the car, and how far the pane has to go to be all below it
		const B = new Map(); let z0 = 9, z1 = -9; for (const i of V) { const z = P.getZ(i); if (z < lo || z > hi) continue; z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
		for (const i of V) { const z = P.getZ(i); if (z < lo || z > hi) continue; const k = Math.min(5, Math.floor((z - z0) / (z1 - z0 + 1e-6) * 6)), y = P.getY(i), q = B.get(k); if (!q || y < q[1]) B.set(k, [z, y]); }
		const L = [...B.values()], m = L.length, sz = L.reduce((s, q) => s + q[0], 0) / m, sy = L.reduce((s, q) => s + q[1], 0) / m, q = L.reduce((s, q) => s + (q[0] - sz) ** 2, 0), k = q > 1e-4 ? clamp(L.reduce((s, q) => s + (q[0] - sz) * (q[1] - sy), 0) / q, -.35, .35) : 0, e = sy - k * sz;
		let h = 0; for (const i of V) { const z = P.getZ(i); if (z >= lo && z <= hi) h = Math.max(h, P.getY(i) - e - k * z); } return [e, k, h + .012];
	};
	for (const o of C.values()) {
		const l = o.n.length() || 1, nx = Math.abs(o.n.x) / l, len = o.z1 - o.z0; if (nx < .6 || o.a < .17 || o.y1 < (I.eye?.[1] > .5 ? I.eye[1] : 1) - .2) continue;
		const left = o.x > 0, tilt = clamp(Math.abs(o.n.y) / l / nx, 0, 1.1), mid = (o.z0 + o.z1) / 2; let id = 0;
		if (o.z0 < eye + .1 && o.z1 > eye + .1 && o.z1 < eye + 1.4) { id = left ? 1 : 2; if (tall && len > 1.35 && o.z0 < eye - .55) { id += 4; split = eye - .2; M.split = split - off[2]; M.F = [...line(o.v, M.split), tilt]; M.R = [...line(o.v, -99, M.split), tilt]; M.has |= left ? 5 : 10; } else { M.F ||= [...line(o.v), tilt]; M.has |= left ? 1 : 2; } }
		else if (tall && mid < eye - .25 && mid > eye - 1.6 && o.a > .19 && o.z1 < eye + .35) { id = left ? 3 : 4; M.R ||= [...line(o.v), tilt]; M.has |= left ? 4 : 8; }
		if (id) for (const i of o.v) win[i] = id;
	}
	if (M.has) g.setAttribute('win', new THREE.BufferAttribute(win, 1)); MARK.set(g, M.has ? M : null); return MARK.get(g);
}
const NONE = [0, 0, 0, 0];
function open(base, D, M) { // the glass of a car with a window down
	const m = base.clone(); m.name = base.name; m.userData = { ...base.userData, pane: base, M };
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, { uDown: D, uF: { value: new THREE.Vector4(...(M.F || NONE)) }, uR: { value: new THREE.Vector4(...(M.R || NONE)) }, uSplit: { value: M.split } });
		s.vertexShader = 'attribute float win;\nuniform vec4 uDown, uF, uR;\nvarying vec3 vPane;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	vPane = vec3(win, 1., transformed.z);
	if (win > .5 && win < 4.5) { bool back_ = win > 2.5, right_ = mod(win, 2.) < .5; vec4 W = back_ ? uR : uF; float d = back_ ? (right_ ? uDown.w : uDown.z) : (right_ ? uDown.y : uDown.x);
		if (d > .001) { transformed.y -= d * W.z; transformed.x += (right_ ? -1. : 1.) * d * W.z * W.w; vPane.y = transformed.y - W.x - W.y * transformed.z; } }
	else if (win > 4.5) vPane.y = transformed.y;`);
		s.fragmentShader = 'uniform vec4 uDown, uF, uR;\nuniform float uSplit;\nvarying vec3 vPane;\n' + s.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
	if (vPane.x > 4.5) { bool right_ = vPane.x > 5.5, back_ = vPane.z < uSplit; vec4 W = back_ ? uR : uF; float d = back_ ? (right_ ? uDown.w : uDown.z) : (right_ ? uDown.y : uDown.x); if (d > .001 && vPane.y > W.x + W.y * vPane.z + W.z * (1. - d)) discard; }
	else if (vPane.y < 0.) discard;`);
	};
	m.customProgramCacheKey = () => 'car window'; return m;
}
const glassOf = u => (u.near || []).filter(o => o.userData.key === 'body.glass' || o.userData.key === 'door.glass');
const marks = u => { let has = 0; for (const o of glassOf(u)) has |= panes(o.geometry, u.cabI, o.userData.key[0] === 'd')?.has || 0; return has; }; // which windows there are: 1 2 4 8
function glaze(c) { // c: a car of ours or of another player, c.wins = { d: how far down each is, t: where it is going }
	const u = c.obj.userData, W = c.wins; if (!u.near || !u.cabI) return; const any = W.d.some(v => v > .001); W.u ||= { value: new THREE.Vector4() }; W.u.value.set(...W.d);
	for (const o of glassOf(u)) {
		const mine = o.material.userData.pane; if (!any) { if (mine) { o.material.dispose(); o.material = mine; } continue; }
		const M = panes(o.geometry, u.cabI, o.userData.key[0] === 'd'); if (!M) { if (mine) { o.material.dispose(); o.material = mine; } continue; } if (mine && o.material.userData.M === M) continue;
		const base = mine || o.material; if (mine) o.material.dispose(); o.userData.glass0 ??= base; o.material = open(base, W.u, M);
	}
}

// ---------------------------------------------------------------- the lamps
let amber = null, glow = null; const SHAPES = new Map();
function lampShape(u, V) { // { l, r: corners of the lamps, hl, hr: a soft glow round them }
	const key = u.near ? V.real : 'box' + V.W + V.L + V.H; if (SHAPES.has(key)) return SHAPES.get(key);
	const out = {}, side = { l: { p: [], at: [] }, r: { p: [], at: [] } };
	const top = Math.max(1.1, (u.cabI?.fit?.roof || V.H) * .72);
	for (const [name, dir] of [['body.head', 1], ['body.tail', -1]]) {
		const got = { l: [], r: [] };
		for (const part of dir > 0 ? [name, 'body.lens'] : [name]) { const g = got.l.length < 9 && u.near?.find(o => o.userData.key === part)?.userData.mid; if (!g) continue;
			const P = g.attributes.position, N = g.attributes.normal, X = g.index, T = X ? X.count : P.count; let w = 0; for (let i = 0; i < P.count; i++) if (P.getZ(i) * dir > 0 && P.getY(i) < top) w = Math.max(w, Math.abs(P.getX(i)));
			for (let t = 0; t < T; t += 3) { const v = [0, 1, 2].map(k => X ? X.getX(t + k) : t + k), x = (P.getX(v[0]) + P.getX(v[1]) + P.getX(v[2])) / 3, y = P.getY(v[0]); if (Math.abs(x) < w * .7 || P.getZ(v[0]) * dir < 0 || y > top) continue; const q = x > 0 ? got.l : got.r; for (const i of v) q.push(P.getX(i) + N.getX(i) * .006, P.getY(i) + N.getY(i) * .006, P.getZ(i) + N.getZ(i) * .006); }
		}
		for (const s of ['l', 'r']) {
			let q = got[s]; if (q.length < 9) { const sx = s === 'l' ? 1 : -1, F = u.cabI?.fit, z = F ? dir > 0 ? Math.max(...F.front.filter(v => v != null)) : Math.min(...F.rear.filter(v => v != null)) : dir * V.L / 2, b = new THREE.BoxGeometry(.15, .09, .03).toNonIndexed(); b.translate(sx * (V.W / 2 - .3), V.H > 1.8 ? .8 : .7, z + dir * .005); q = [...b.attributes.position.array]; }
			let x = 0, y = 0, z = 0; for (let i = 0; i < q.length; i += 3) { x += q[i]; y += q[i + 1]; z = dir > 0 ? Math.max(z, q[i + 2]) : Math.min(z, q[i + 2]); } for (const v of q) side[s].p.push(v); side[s].at.push([x * 3 / q.length, y * 3 / q.length, z + dir * .05, dir]);
		}
	}
	for (const s of ['l', 'r']) {
		const g = out[s] = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(side[s].p, 3)); g.computeBoundingSphere();
		const p = [], uv = [], k = .34; for (const [x, y, z, d] of side[s].at) for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) { p.push(x + a * k * d, y + b * k, z); uv.push(a / 2 + .5, b / 2 + .5); }
		const h = out['h' + s] = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); h.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); h.computeBoundingSphere();
	}
	SHAPES.set(key, out); return out;
}

// x: { S, game, $, keys, pressed, touchState, cars, toast, player(), remotes(), night(), isTouch(), pad(), small: phone, glowTex: a soft round spot, tone, noise, thud, metal, smoke(p, col, size, life), lightsOut(c), sink(c): in water, power(), skillUp, busy(): not now, snap(), show() }
export function createCarCtl(x) {
	const { S, game, $, keys, pressed, toast, cars } = x; let held = null, left = null, shove = null, lean = null, panel = null, panelT = 0, beat = false, hinted = 0;
	const P = () => x.player(), plain = c => c && !c.V.bike && !c.V.light && !c.V.dev, me = () => P()?.car;

	// ---------------------------------------------------------------- windows
	const wins = c => c.wins ||= { d: [0, 0, 0, 0], t: [0, 0, 0, 0], was: false };
	const near = c => marks(c.obj.userData);
	function roll(c, i, to, quiet) {
		if (c.V.plate) { if (!quiet) toast('방탄차라 창문이 안 열려요'); return false; } if (!c.obj.userData.cabI) return false; const has = near(c); if (!has) { if (!quiet) toast('이 차는 창문이 안 열려요'); return false; }
		const W = wins(c), L = (i < 0 ? [0, 1, 2, 3] : [i]).filter(k => has >> k & 1); if (!L.length) return false; to ??= L.some(k => W.t[k] < .5) ? 1 : 0; for (const k of L) W.t[k] = to; x.tone(135, GLIDE * .95, 'sawtooth', .012); x.noise(.02, 'bandpass', 420, 3, GLIDE * .9); return true;
	}
	const seat = c => (c.obj.userData.seat?.[0] || 1) > 0 ? 0 : 1; // the driver's own
	function glide(c, dt) {
		const W = c.wins; if (!W) return; let move = false; for (let i = 0; i < 4; i++) if (W.d[i] !== W.t[i]) { move = true; const v = dt / GLIDE * (W.quick ? 3 : 1); W.d[i] = W.d[i] < W.t[i] ? Math.min(W.t[i], W.d[i] + v) : Math.max(W.t[i], W.d[i] - v); }
		if (W.was && !move) { W.quick = false; if (c === me()) x.noise(.06, 'lowpass', 300, 1, .07); } W.was = move; if (move || W.d.some(v => v > 0)) { if (c.camD === undefined || c.camD < 60) glaze(c); }
		else if (W.u) { glaze(c); W.u = null; }
	}

	// ---------------------------------------------------------------- signals
	function signal(c, s) { c.sig = c.sig === s ? 0 : s; c.sigA = c.a; c.sigMax = 0; x.tone(c.sig ? 1500 : 1100, .02, 'square', .04); }
	function selfCancel(c) { // as the wheel comes back after the corner
		if (Math.abs(c.sig) !== 1) return; const d = -wrapA(c.a - c.sigA) * c.sig; c.sigMax = Math.max(c.sigMax || 0, d); if (c.sigMax > .7 && Math.abs(c.steer) < .12) { c.sig = 0; c.sigMax = 0; x.noise(.05, 'bandpass', 1500, 5, .03); }
		if (d < -.15) c.sigA = c.a; // he steers a little the other way first
	}
	const want = c => { // what its driver shows
		if (c.wrecked || c.V.police && c.siren || c.V.ems) return 0; const a = c.ai; if (!a) return c.sig || 0; if (c === me()) return c.sig || 0;
		if (a.mode === 'idle' && !c.police && c.health < 60) return 2; if (a.mode !== 'traffic') return 0; if (a.panic > 0) return 0; if (a.block > .6) return 2; if (a.pass > 0) return -1; return a.bendT > game.time ? a.bend : 0;
	};
	function lamps(c, on) { // on: 0 dark, -1, 1, 2
		const u = c.obj.userData; let L = u.sigs; if (!on) { if (L) for (const o of L.all) o.visible = false; return; }
		if (!L || L.real !== !!u.near) {
			if (L) for (const o of L.all) o.removeFromParent();
			amber ||= new THREE.MeshBasicMaterial({ color: new THREE.Color(AMBER).multiplyScalar(2.6), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }); glow ||= new THREE.MeshBasicMaterial({ color: AMBER, map: x.glowTex, transparent: true, opacity: .5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
			const G = lampShape(u, c.V), one = (g, m, s) => { const o = new THREE.Mesh(g, m); o.userData.noDent = o.userData.sig = true; o.userData.s = s; return o; }; L = u.sigs = { real: !!u.near, all: [one(G.l, amber, -1), one(G.r, amber, 1), one(G.hl, glow, -1), one(G.hr, glow, 1)], far: null };
		}
		if (L.far !== !!u.isFar) { L.far = !!u.isFar; for (const o of L.all) (L.far ? c.obj : u.body).add(o); }
		for (const o of L.all) o.visible = on === 2 || o.userData.s === on;
	}

	// ---------------------------------------------------------------- ignition
	function start(c, loud = true) { c.engOff = false; c.crank = CRANK; if (loud && !x.start(c)) { x.noise(.1, 'bandpass', 210, 2, CRANK); x.tone(62, CRANK, 'sawtooth', .05); } }
	function stop(c) { c.engOff = true; c.idling = false; c.ap = null; c.nosOn = false; x.noise(.09, 'lowpass', 180, 1, .4); }

	// at the wheel, before anything is driven. Returns true while the engine gives nothing
	function drive(c, dt) {
		if (!plain(c)) return false; c.idling = false;
		if (pressed.has('u')) held = { t: 0 }; if (held) { held.t += dt; if (!keys.has('u')) { roll(c, seat(c)); held = null; } else if (held.t > .35) { roll(c, -1); held = null; } }
		if (pressed.has(',')) signal(c, -1); if (pressed.has('.')) signal(c, 1); if (pressed.has('/')) signal(c, 2); selfCancel(c);
		if (pressed.has('x') && !c.V.sky) { if (c.engOff) start(c); else if (!(c.fuel <= 0)) { stop(c); if (!S.engHint) { S.engHint = 1; toast('시동을 껐어요 · 엑셀을 밟으면 다시 걸려요'); } } }
		if (c.crank > 0) { c.crank -= dt; return true; }
		return !!c.engOff;
	}
	const gas = c => { if (c.engOff && !(c.crank > 0)) start(c); }; // he steps on it: the engine starts again
	function leave(c, jumped) { // main.js: he has just got out
		held = null; panelT = 0; if (!plain(c) || jumped || c.engOff || c.fuel <= 0) { c.idling = false; return; } c.idling = true; left = { c, t: 0 }; // running until the key is let go
	}
	function afterExit(dt) { const c = left.c; left.t += dt; if (me() === c || !cars.includes(c)) { left = null; return; } if (left.t >= KEEP) { left = null; toast('시동을 켜 둔 채 내렸어요 · 연료가 조금씩 줄어요'); } else if (!keys.has('f')) { c.idling = false; left = null; if (!S.keepHint) { S.keepHint = 1; toast(x.isTouch() ? '내릴 때 버튼을 꾹 누르면 시동을 켜 둔 채 내려요' : 'F를 꾹 누르고 내리면 시동을 켜 둔 채 내려요'); } } }
	function idle(c, dt) { // parked with the engine on: it drinks a little, shivers and steams
		if (c.driver || c.wrecked || c.engOff || x.sink(c)) { c.idling = false; return; } if (c.fuel != null && !c.V.sky) { c.fuel = Math.max(0, c.fuel - IDLE_USE * dt); if (c.ownIdx != null) (S.carFuel ||= {})[c.ownIdx] = c.fuel; if (c.fuel <= 0) { c.idling = false; return; } }
		if (c.camD < 30 && !/전기/.test(c.V.name)) { const q = game.time * 71 + c.a * 9; c.obj.userData.body.rotation.z += Math.sin(q) * .0011; c.obj.userData.body.position.y += Math.sin(q * 1.3) * .0007; if (Math.random() < dt * 3.2) { const s = Math.sin(c.a), k = Math.cos(c.a), b = -c.V.L / 2 - .08, o = -c.V.W * .28; x.smoke(new V3(c.pos.x + s * b + k * o, c.pos.y + .32, c.pos.z + k * b - s * o), 0xdfe3e6, .38, .9); } }
	}

	// ---------------------------------------------------------------- pushing
	const axis = c => [Math.sin(c.a), Math.cos(c.a)];
	const wish = () => { const t = x.touchState, on = t.stickId != null, f = on ? -t.my : keys.has('w') - keys.has('s'), s = on ? t.mx : keys.has('d') - keys.has('a'), a = P().camYaw, l = Math.hypot(f, s); return l < .3 ? null : [(Math.sin(a) * f - Math.cos(a) * s) / l, (Math.cos(a) * f + Math.sin(a) * s) / l]; };
	function bumper(p, far = .62) { // the car whose front or back he stands at: { c, dir: the way it would roll, s: how far off its middle }
		for (const c of cars) {
			if (c.driver || c.ai || c.wrecked || c.lock || c.fly || c.forSale || !plain(c) || Math.abs(c.pos.x - p.pos.x) > 5 || Math.abs(c.pos.z - p.pos.z) > 5 || Math.abs(c.pos.y - p.pos.y) > .5) continue;
			const [s, k] = axis(c), dx = p.pos.x - c.pos.x, dz = p.pos.z - c.pos.z, l = dx * s + dz * k, o = dx * k - dz * s, g = Math.abs(l) - c.V.L / 2; if (g > far || g < -.35 || Math.abs(o) > c.V.W / 2 - .12) continue; return { c, dir: -Math.sign(l), s: o };
		} return null;
	}
	function hold(dt) { // true: he is pushing, nothing else moves him
		const p = P(); if (shove) return push(dt); if (x.busy() || !p.onGround || p.swim) { lean = null; return false; }
		const w = wish(), b = w && bumper(p); if (!b) { lean = null; return false; } const [s, k] = axis(b.c); if ((w[0] * s + w[1] * k) * b.dir < .86) { lean = null; return false; }
		if (lean?.c !== b.c) lean = { c: b.c, t: 0 }; if ((lean.t += dt) < LEAN_IN) return false;
		if (b.c.idling) { toast('시동이 켜져 있어요 · 타고 시동을 끈 뒤 미세요'); lean.t = -4; return false; } shove = { ...b, v: 0, t: 0, off: 0, view: S.view === 'first' }; lean = null; if (shove.view) S.view = 'third'; x.noise(.05, 'lowpass', 240, 1, .25); return true;
	}
	function end() { const q = shove; shove = null; if (q?.view && S.view === 'third') { S.view = 'first'; x.snap(); } if (q) { q.c.steer = 0; q.c.vel.multiplyScalar(.3); q.c.hand = true; P().vel.set(0, 0, 0); } }
	function push(dt) {
		const q = shove, c = q.c, p = P(), w = wish(); if (c.driver || c.wrecked || !cars.includes(c) || x.busy(true) || p.swim || Math.abs(c.pos.y - p.pos.y) > 1.2) { end(); return false; }
		const [s, k] = axis(c), f = w ? (w[0] * s + w[1] * k) * q.dir : 0, turn = w ? w[0] * k - w[1] * s : 0; q.off = f > .25 ? 0 : q.off + dt; if (q.off > .12 || pressed.has(' ')) { end(); return false; }
		q.t += dt; const m = c.V.mass || 1500, pull = 1150 * x.power() / m * clamp(f * 1.3, 0, 1), hill = 9.8 * Math.sin(c.tilt || 0) * q.dir, top = clamp(2.1 - m / 2600, .7, 1.7);
		q.v = Math.min(q.v, Math.abs(c.vf) + .25); q.v = clamp(q.v + (pull * (1 - q.v / top * .6) - .12 - hill) * dt, 0, hill < -.4 ? 2.4 : top); // as heavy as it is; a hill is too much for one man
		c.steer += (clamp(-turn * 1.5, -1, 1) - c.steer) * Math.min(1, dt * 5); c.throttle = 0; c.brakeIn = 0; c.hand = false; c.vf = q.v * q.dir; c.vel.set(s * c.vf, k * c.vf); c.slip = 0;
		const back = -q.dir * (c.V.L / 2 + .36); p.pos.x = c.pos.x + s * back + k * q.s; p.pos.z = c.pos.z + k * back - s * q.s; p.pos.y = x.floor(p.pos.x, p.pos.z, p.pos.y); p.vel.set(0, 0, 0); p.onGround = true; p.yaw = c.a + (q.dir > 0 ? 0 : Math.PI);
		p.k = Math.min(1, q.v / 1.5 + .05); p.run = p.aim = p.raise = p.punch = p.crouch = 0; p.walkT += dt * q.v * 2.9; for (const t in p.guns) p.guns[t].visible = false; S.energy = Math.max(0, (S.energy ?? 100) - dt * .22); x.skillUp('strength', dt * .04);
		p.pose(pose(c.V.H)); x.show(); return true;
	}
	const pose = H => ({ hands: [.25, H < 1.3 ? .84 : 1.02, .47], shove: 1, gun: null });

	// ---------------------------------------------------------------- the card with the switches (phones and gamepads): the car from above
	const ICO = { l: '<path d="M15 4 6 12l9 8z"/>', r: '<path d="M9 4l9 8-9 8z"/>', h: '<path d="M12 4.5 21 19.5H3z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>', e: '<path d="M12 3.5v8M7.2 6.8a7.5 7.5 0 1 0 9.6 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>' };
	function card() {
		if (panel) return panel; const b = (id, t, i) => `<button data-c="${id}" aria-label="${t}"><svg viewBox="0 0 24 24" fill="currentColor">${ICO[i]}</svg></button>`, w = (i, t) => `<button data-c="w${i}" class="cw w${i}" aria-label="${t} 창문"></button>`;
		panel = document.createElement('div'); panel.id = 'carCtl'; panel.hidden = true; panel.setAttribute('role', 'group'); panel.setAttribute('aria-label', '차 조작');
		panel.innerHTML = `${b('l', '왼쪽 깜빡이', 'l')}<div class="ccCar"><svg viewBox="0 0 90 170" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="2.4" stroke-linejoin="round"><path d="M22 10C32 4 58 4 68 10 77 16 78 30 78 46V126c0 16-2 26-9 32-9 5-39 5-48 0-7-6-9-16-9-32V46c0-16 1-30 10-36z" fill="#ffffff12"/><path d="M21 58c12-9 36-9 48 0l-5 15c-10-4-28-4-38 0z"/><path d="M25 138c10 4 30 4 40 0l4 8c-12 5-36 5-48 0z"/></svg>${w(0, '앞 왼쪽')}${w(1, '앞 오른쪽')}${w(2, '뒤 왼쪽')}${w(3, '뒤 오른쪽')}</div>${b('r', '오른쪽 깜빡이', 'r')}${b('h', '비상등', 'h')}${b('e', '시동', 'e')}`;
		$('pad').parentNode.insertBefore(panel, $('pad').nextSibling);
		const go = e => { const b = e.target.closest?.('button'); if (!b) return; e.preventDefault(); e.stopPropagation(); const c = me(); if (!plain(c)) return; panelT = 7; navigator.vibrate?.(8); const k = b.dataset.c; if (k[0] === 'w') roll(c, +k[1]); else pressed.add({ l: ',', r: '.', h: '/', e: 'x' }[k]); };
		panel.addEventListener('touchstart', go, { passive: false }); panel.addEventListener('click', go); return panel;
	}
	const toggle = () => { const c = me(); if (!plain(c)) return; card(); panelT = panelT > 0 ? 0 : 7; };
	function draw(dt) {
		const c = me(); if (panelT > 0) panelT -= dt; const on = panelT > 0 && plain(c) && !x.hide(); if (panel && panel.hidden === on) panel.hidden = !on;
		const s = plain(c) ? c.sig || 0 : 0, lit = s && beat ? s : 0, h = $('sigHud'), v = String(lit); if (h && h.dataset.s !== v) h.dataset.s = v; if (!on) return;
		const has = c.V.plate ? 0 : near(c), W = c.wins; for (const b of panel.querySelectorAll('button')) { const k = b.dataset.c, i = +k[1], v = k[0] === 'w' ? W?.t[i] > .5 : k === 'l' ? lit === -1 || lit === 2 : k === 'r' ? lit === 1 || lit === 2 : k === 'h' ? s === 2 : !c.engOff; if (b.lit !== v) { b.lit = v; b.classList.toggle('lit', !!v); } if (k[0] === 'w') { const off = !(has >> i & 1); if (b.hidden !== off) b.hidden = off; } }
	}

	// ---------------------------------------------------------------- every frame, after the cars have moved
	function update(dt) {
		if (left) afterExit(dt); const was = beat; beat = game.time * BEAT % 1 < .52; if (beat !== was && Math.abs(me()?.sig || 0) && plain(me())) x.noise(.055, 'bandpass', beat ? 2700 : 1850, 7, .028);
		if (glow) glow.opacity = .28 + x.night() * .55; const R = x.small ? 45 : 90;
		for (const c of cars) { if (c.idling) idle(c, dt); if (c.wins) glide(c, dt); if (!plain(c)) continue; const s = c.camD < R || c === me() ? want(c) : 0; if (s || c.obj.userData.sigs) lamps(c, beat ? s : 0); }
		for (const r of x.remotes()) { const c = r.car; if (!c || !plain(c)) continue; c.camD = c.obj.userData.camD; if (c.wins) glide(c, dt); const s = c.camD < R ? c.sig || 0 : 0; if (s || c.obj.userData.sigs) lamps(c, beat ? s : 0); }
		draw(dt);
	}
	// what other players see: m.c.sg the signal, m.c.wn the windows that are down (bits), m.ps pushing
	const net = c => plain(c) ? { sg: c.sig || undefined, wn: c.wins?.t.reduce((s, v, i) => s | (v > .5) << i, 0) || undefined } : null;
	function remote(car, m) { if (!plain(car)) return; car.sig = [-1, 1, 2].includes(m.sg) ? m.sg : 0; const b = m.wn & 15; if (b || car.wins) { const W = wins(car); for (let i = 0; i < 4; i++) W.t[i] = b >> i & 1; } }
	return {
		hold, drive, gas, leave, update, toggle, net, remote, start, roll, near, signal, end: () => { if (shove) end(); }, pose, get shove() { return shove; }, get open() { return panelT > 0 && !!panel && !panel.hidden; }, pushing: c => shove?.c === c,
		shooting(c) { if (!plain(c)) return; const i = seat(c), W = c.wins; if (W?.t[i] > .5) return; if (c.obj.userData.cabI && !c.V.plate && near(c) >> i & 1) { roll(c, i, 1, true); c.wins.quick = true; } }, // one does not fire through one's own window
		air: c => c?.wins ? Math.max(...c.wins.d) : 0, // how much of the street comes in
		hint() { const b = !x.busy() && bumper(P(), .8); return b && !b.c.idling ? ' · 앞으로 계속 걸으면 차 밀기' : ''; },
		prompt: () => shove ? `차 미는 중 · ${(shove.v * 3.6).toFixed(0)}km/h · 멈추면 사이드 브레이크가 걸려요` : '',
		pushNet: () => shove ? shove.c.V.H < 1.3 ? 2 : 1 : undefined, pushPose: m => m.ps ? pose(m.ps === 2 ? 1.2 : 1.5) : null,
	};
}
