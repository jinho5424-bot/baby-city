// The fourth raid boss: 종지기, a belfry that has come loose from its hill and floats. Under a tiled roof with turned-up eaves hangs one huge bronze bell; four
// small bells go around it, and what glows in them holds the shutters of the bell room shut. The core is in that room. It fights with sound: rings that run out from it
// at the height of whoever it is after, four lights that turn like the hands of a clock, its own weight, and it can be gone with one stroke and hang somewhere else.
import * as THREE from 'three';
import { materials, meshes, Parts, rbox, cyl, sph, tor, clamp, smooth, turn, follow } from './bosskit.js';

const V3 = THREE.Vector3, HALF = Math.PI / 2, R0 = Math.random, lerp = (a, b, t) => a + (b - a) * t;
const FOOT = 9.4, ORBIT = 11.5, GLIDE = 1.5, FALL = .42, STAY = 1.5, GONE = .45, HANDS = 72; // metres from its middle to the lip of the bell; how far out the small bells go; the slam; the vanishing; the length of the lights

const bellShape = (r, h, n) => new THREE.LatheGeometry([[.02, 0], [.45, -.01], [.62, -.06], [.72, -.16], [.8, -.34], [.9, -.6], [.98, -.82], [1, -.93], [.97, -1], [.86, -1], [.88, -.8], [.7, -.3], [.02, -.1]].map(([x, y]) => new THREE.Vector2(x * r, y * h)).reverse(), n);
function roof(w, h) { // four curved faces whose corners turn up, with rows of round tiles
	const out = [], at = (u, v) => new V3(u * lerp(.5, w, v), h * Math.max(0, 1 - v) ** 1.75 + Math.abs(u) ** 3 * v ** 3 * h * .36, lerp(.5, w, v)), NU = 12, NV = 8;
	for (let s = 0; s < 4; s++) { const g = new THREE.PlaneGeometry(1, 1, NU, NV), p = g.attributes.position; for (let j = 0, k = 0; j <= NV; j++) for (let i = 0; i <= NU; i++, k++) { const q = at(i / NU * 2 - 1, j / NV); p.setXYZ(k, q.x, q.y, q.z); } g.computeVertexNormals(); out.push(['tile', g.rotateY(s * HALF)]);
		for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; if (i === 8) continue; const c = new THREE.CatmullRomCurve3([0, .25, .5, .75, 1.02].map(v => at(u, v))); out.push([i ? 'tile' : 'brass', new THREE.TubeGeometry(c, 7, i ? .13 : .24, 5).rotateY(s * HALF)]); }
		const e = new THREE.CatmullRomCurve3([-1, -.6, 0, .6, 1].map(u => at(u, 1))); out.push(['wood', new THREE.TubeGeometry(e, 12, .2, 5).rotateY(s * HALF)]); }
	return out;
}
function make() {
	const M = materials({ iron: 0x6d5a30, rust: 0x2f6a5a, brass: 0xc9a24a, fire: [3, 2.1, .6] }); M.tile = new THREE.MeshStandardMaterial({ color: 0x23272e, roughness: .62, metalness: .25, side: THREE.DoubleSide }); M.wood = new THREE.MeshStandardMaterial({ color: 0x7c2a1c, roughness: .7 }); M.iron.side = THREE.DoubleSide;
	const g = new THREE.Group(), tilt = new THREE.Group(), top = new THREE.Group(), bell = new THREE.Group(), nodes = [], doors = [], logs = []; g.userData.skip = true; g.add(tilt); tilt.add(top, bell);
	const p = new Parts(); for (const [k, q] of roof(7.4, 4.4)) p.add(k, q, [0, .6, 0]); p.add('wood', rbox(8.6, .5, 8.6, .1), [0, .35, 0]); p.add('brass', sph(.62, 14, 10), [0, 5.3, 0]); p.add('brass', new THREE.ConeGeometry(.3, 1.6, 8), [0, 6.4, 0]); for (let i = 0; i < 4; i++) { const a = i * HALF + HALF / 2; p.add('fire', sph(.26, 8, 6), [Math.sin(a) * 9.6, .7, Math.cos(a) * 9.6]); p.add('brass', cyl(.05, .05, 1.2, 5), [Math.sin(a) * 9.6, 1.4, Math.cos(a) * 9.6]); } top.add(meshes(p, M)); top.position.y = 4.4;
	const f = new Parts(); f.add('wood', rbox(8.4, .6, 8.4, .12), [0, 0, 0]); f.add('tile', rbox(7.6, .3, 7.6, .08), [0, -.42, 0]); for (const x of [-1, 1]) for (const z of [-1, 1]) { f.add('wood', cyl(.34, .38, 4.5, 12), [x * 3.3, 2.2, z * 3.3]); f.add('brass', cyl(.46, .46, .3, 12), [x * 3.3, .45, z * 3.3]); f.add('rust', rbox(1.5, .4, 1.5, .08), [x * 3.1, 4.2, z * 3.1]); }
	for (let s = 0; s < 4; s++) for (const x of [-2.1, 0, 2.1]) f.add('brass', rbox(.12, .8, .12, .03), [s % 2 ? (s > 1 ? 4 : -4) : x, .7, s % 2 ? x : s ? 4 : -4]); for (let s = 0; s < 4; s++) f.add('brass', rbox(s % 2 ? .14 : 8.1, .14, s % 2 ? 8.1 : .14, .04), [s % 2 ? (s > 1 ? 4 : -4) : 0, 1.12, s % 2 ? 0 : s ? 4 : -4]); for (const s of [-1, 1]) { f.add('wood', rbox(8, .42, .42, .06), [s * 8, -.2, 0]); f.add('brass', rbox(.3, .56, .56, .05), [s * 12, -.2, 0]); f.add('wood', rbox(4, .28, .28, .05), [s * 5.6, -1.4, 0], [0, 0, s * .62]); } tilt.add(meshes(f, M));
	const b = new Parts(); b.add('iron', bellShape(4.3, 8.4, 36), [0, 0, 0]); for (const [y, r] of [[-.17, 3.1], [-.27, 3.38], [-.86, 4.27], [-.95, 4.3]]) b.add('brass', tor(r, .11, 6, 40), [0, y * 8.4, 0], [HALF, 0, 0]); b.add('brass', tor(1, .3, 8, 20), [0, .5, 0]); b.add('rust', cyl(.42, .5, 1.3, 10), [1.3, .3, 0]);
	for (let i = 0; i < 4; i++) { const a = i * HALF + HALF / 2; for (let j = 0; j < 9; j++) { const q = a + (j % 3 - 1) * .24, y = -2.75 - (j / 3 | 0) * .55, r = 3.42 - (y + 2.75) * .16; b.add('brass', sph(.17, 8, 6), [Math.sin(q) * r, y, Math.cos(q) * r]); } const c = i * HALF; b.add('rust', cyl(1, 1, .22, 20).rotateX(HALF), [Math.sin(c) * 4.02, -5.7, Math.cos(c) * 4.02], [0, c, 0]); b.add('fire', tor(1.02, .07, 5, 26), [Math.sin(c) * 4.16, -5.7, Math.cos(c) * 4.16], [0, c, 0]); }
	bell.add(meshes(b, M)); bell.position.y = -1; const clap = new THREE.Mesh(sph(1, 16, 12), M.fire); clap.position.y = -8.1; bell.add(clap);
	for (let i = 0; i < 4; i++) { const a = new THREE.Group(), d = new THREE.Group(), q = new Parts(); a.rotation.y = i * HALF; for (const y of [0, -3.5]) q.add('wood', rbox(5.8, .26, .18, .05), [0, y, 0]); for (let x = -2.8; x <= 2.81; x += .7) q.add('wood', rbox(.14, 3.5, .14, .03), [x, -1.75, 0]); for (let y = -.7; y > -3.4; y -= .7) q.add('wood', rbox(5.6, .12, .12, .03), [0, y, 0]); q.add('rust', rbox(5.6, 3.3, .06, .02), [0, -1.75, -.1]); d.add(meshes(q, M)); d.position.set(0, 4, 3.3); a.add(d); tilt.add(a); doors.push(d); } // shutters that swing up
	for (const s of [-1, 1]) { const q = new Parts(), l = new THREE.Group(); q.add('wood', cyl(.55, .55, 5.4, 14), [s * 2.7, 0, 0], [0, 0, HALF]); q.add('brass', cyl(.62, .62, .5, 14), [s * .3, 0, 0], [0, 0, HALF]); q.add('brass', cyl(.62, .62, .4, 14), [s * 4.6, 0, 0], [0, 0, HALF]); for (const x of [1.3, 4]) q.add('brass', cyl(.06, .06, 6.4, 5), [s * x, 3.2, 0]); l.add(meshes(q, M)); l.position.set(s * 6.4, -6.7, 0); tilt.add(l); logs.push(l); } // the logs that strike it
	const core = new THREE.Mesh(sph(1.5, 20, 14), M.weak); core.position.y = 2.2; tilt.add(core); const eye = new THREE.Mesh(sph(.5, 12, 9), M.fire); eye.position.y = 11.7; tilt.add(eye);
	const sg = new Parts(); sg.add('iron', bellShape(1.7, 3.1, 20), [0, 1.6, 0]); sg.add('brass', tor(1.68, .09, 5, 24), [0, -1.1, 0], [HALF, 0, 0]); sg.add('brass', tor(.4, .13, 6, 14), [0, 1.9, 0]); sg.add('rust', tor(1.3, .07, 5, 22), [0, .7, 0], [HALF, 0, 0]); const ng = sph(.95, 18, 14);
	for (let i = 0; i < 4; i++) { const n = new THREE.Group(), m = new THREE.Mesh(ng, M.weak); m.position.y = -1.7; n.add(meshes(sg, M), m); n.core = m; g.add(n); nodes.push(n); }
	return {
		gate: 0, g, tilt, top, bell, logs, nodes, core, doors, eye, M,
		coreAt: v => core.getWorldPosition(v), eyeAt: v => eye.getWorldPosition(v), nodeAt: (i, v) => nodes[i].core.getWorldPosition(v), rack: v => tilt.localToWorld(v.set((R0() - .5) * 12, 6, (R0() - .5) * 12)),
		setNode(i, on) { nodes[i].core.material = on ? M.weak : M.off; },
		free() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
	};
}
const toll = (A, low) => { const l = A.loud(new V3(A.R.b.x, A.R.b.y, A.R.b.z), 340); A.R.kick = 1; const f = low ? 78 : 104; A.c.tone(f, 2.6, 'sine', .16 * l); A.c.tone(f * 2.02, 2, 'sine', .08 * l); A.c.tone(f * 2.98, 1.3, 'triangle', .04 * l); A.c.tone(f * 5.4, .5, 'sine', .03 * l); A.c.shake(.12 * l); };

export const BELL = {
	id: 'bell', name: '종지기', suit: 'bell', node: '작은 종', hint: '둘레를 도는 작은 종 4개를 부수세요', bodyR: 6, nodeR: 2.1, coreR: 2.7, make,
	begin(R) { R.b = { x: R.x, y: (R.g || 0) + 24, z: R.z, yaw: 0, pitch: 0, a: R0() * 6.28, o: 0 }; },
	pos: (R, v) => v.set(R.b.x, R.b.y + R.y - 2, R.b.z),
	balls(R, M, f) { const b = R.b, y = b.y + R.y; f(b.x, y - 3.6, b.z, 3.6); f(b.x, y - 7, b.z, 4.1); f(b.x, y + 2.2, b.z, 3.6); f(b.x, y + 6, b.z, 4.6); for (const s of [-1, 1]) for (const t of [-1, 1]) f(b.x + s * 4.6, y + 5.2, b.z + t * 4.6, 1.7); },
	move(A, dt) {
		const R = A.R, b = R.b, P = R.path, Q = R.gone; b.o += dt * (R.open > 0 ? .15 : .55); if (R.st === 'dying') { const g = A.groundY(b.x, b.z) + FOOT - 3; b.vy = (b.vy || 0) - 8 * dt; if (b.y > g) b.y = Math.max(g, b.y + b.vy * dt); b.pitch = lerp(b.pitch, .42, dt); R.gone = R.path = null; R.under = false; return; }
		if (Q) { Q.t += dt; if (!Q.done && Q.t >= GONE) { Q.done = true; b.x = Q.x; b.y = Q.y; b.z = Q.z; b.net = null; b.v?.set(0, 0, 0); } if (Q.t > GONE * 2) R.gone = null; } R.under = !!Q && Q.t > GONE * .6 && Q.t < GONE * 1.4;
		if (P) { P.t += dt; const e = 1 - Math.exp(-4 * dt); if (P.t < GLIDE) { b.x = lerp(b.x, P.x, e); b.z = lerp(b.z, P.z, e); b.y = lerp(b.y, P.g + FOOT + 17, e); } else { b.x = P.x; b.z = P.z; const k = clamp((P.t - GLIDE) / FALL, 0, 1); b.y = P.g + FOOT + 17 * (1 - k * k); if (P.t > GLIDE + FALL + STAY) { R.path = null; b.v?.set(0, 5, 0); } } b.pitch = lerp(b.pitch, 0, e); }
		else if (A.mine || !b.net) {
			const T = R.to && A.posOf(R.to), open = R.open > 0, g = A.groundY(b.x, b.z), w = new V3(b.x, g + FOOT + 4, b.z); b.a += dt * .3; if (T) { const l = 26; let x = T.x + Math.sin(b.a) * l - R.x, z = T.z + Math.cos(b.a) * l - R.z; const k = Math.min(1, 75 / (Math.hypot(x, z) || 1)); x = R.x + x * k; z = R.z + z * k; if (!open) w.set(x, Math.max(A.groundY(x, z), g) + clamp(T.y - A.groundY(T.x, T.z) + 11, FOOT + 9, 130) + Math.sin(b.a * 3) * 1.5, z); }
			w.x -= b.x; w.y -= b.y; w.z -= b.z; const l = w.length(), s = Math.min(l * .9, 17); w.multiplyScalar(s / (l || 1)); b.v ||= new V3(); b.v.lerp(w, 1 - Math.exp(-1.4 * dt)); b.x += b.v.x * dt; b.y += b.v.y * dt; b.z += b.v.z * dt; b.pitch = lerp(b.pitch, open ? .16 : Math.hypot(b.v.x, b.v.z) * .012, 1 - Math.exp(-2 * dt)); if (T) b.yaw = turn(b.yaw, Math.atan2(T.x - b.x, T.z - b.z), .7 * dt);
		} else follow(b, dt);
	},
	show(M, R, dt, A) {
		const b = R.b, t = A.time, dead = R.st === 'dying', Q = R.gone, s = Q ? Math.max(.01, Math.abs(1 - Q.t / GONE)) : 1, k = R.kick || 0; M.g.position.set(b.x, b.y + R.y - (dead ? smooth(4.4, 6, R.t) * 16 : 0), b.z); M.g.rotation.y = b.yaw; M.g.scale.set(s, 1 + (1 - s) * 1.4, s); M.tilt.rotation.set(b.pitch, 0, Math.sin(t * .8) * .03);
		M.bell.rotation.z = Math.sin(t * 7) * k * .16 + Math.sin(t * 1.1) * .03; M.logs.forEach((l, i) => { const h = k > .45 ? (1 - k) / .55 : 1; l.position.x = (i ? 1 : -1) * (4.7 + 2.6 * h); }); M.top.position.y = 4.4 + M.gate * 1.5; M.doors.forEach(d => { d.rotation.x = -M.gate * 1.75; });
		M.nodes.forEach((n, i) => { const a = b.o + i * HALF - b.yaw, on = R.nodes[i] > 0 && !(R.open > 0) && !dead; n.fall = lerp(n.fall || 0, on ? 0 : 1, 1 - Math.exp(-3 * dt)); n.position.set(Math.sin(a) * ORBIT, -2 + Math.sin(t * 1.2 + i * 1.9) * 1.6 - n.fall * 3, Math.cos(a) * ORBIT); n.rotation.z = Math.sin(t * 2.2 + i) * .16 + k * .3 * Math.sin(t * 9 + i) + n.fall * .5; });
	},
	pick(A, { up }) { if (A.R.path || A.R.gone) return ['rk']; const L = up < 8 ? ['tl', 'bs', 'bs', 'cr', 'sv'] : ['tl', 'tl', 'cr', 'mn', 'rk', 'bk']; if (A.R.ph >= 2) L.push('cr', 'bk', 'rk'); if (A.R.ph === 3) L.push('tl', 'bk', up < 8 ? 'bs' : 'cr'); return L; },
	cast(A, k, { T, p }) {
		const r = q => Math.round(q * 10) / 10, v = A.velOf(T), R = A.R; if (k === 'tl') return { k, to: T, n: 1 + R.ph, cd: 1.4 + R.ph * .6 }; if (k === 'cr') return { k, to: T, s: R0() < .5 ? 1 : -1, a: r(R0() * 6.28), cd: 3.4 }; if (k === 'bs') return { k, x: r(p.x + v.x * 1.2), z: r(p.z + v.z * 1.2), cd: 2.4 };
		if (k === 'bk') { const a = R0() * 6.283, x = p.x + Math.sin(a) * 24, z = p.z + Math.cos(a) * 24; return { k, x: r(x), y: r(Math.max(A.groundY(x, z) + FOOT + 8, p.y + 9)), z: r(z), cd: .3 }; } return null;
	},
	run(A, o) {
		const R = A.R, num = (...q) => q.every(e => Number.isFinite(+e));
		if (o.k === 'tl') { // each stroke sends a ring out: on the street at the ankles, in the air at the height of the one it is after
			if (A.near()) A.c.tell('raidtl', ['종소리가 고리로 퍼져요. 높이를 바꿔요!', '종이 울려요. 고리를 뛰어넘어요!']); for (let i = 0; i < clamp(o.n | 0, 1, 6); i++) A.later(.7 + i * .95, () => { if (!A.fx || R.st !== 'fight') return; toll(A, i % 2); const q = A.posOf(o.to) || A.at(), g = A.groundY(q.x, q.z), low = q.y - g < 5, y = low ? g : q.y - .5 + (i % 2 ? Math.sin(i * 2.4) * 3 : 0), c = new V3(R.b.x, y, R.b.z), r1 = 90, T = 1.9; A.fx.wave(c, r1, T, low ? 1.5 : 3.2); let hit = false;
				A.act({ tick() { const w = r1 * this.t / T, h = A.at(), l = A.flat(h, c), at = low ? h.y - g < .5 && h.y > g - 3 : Math.abs(h.y + 1 - y - 1.3) < 2.4; if (!hit && l < w && l > w - 7 && at) { hit = true; A.sting(A.DMG.bomb * .4, null, 1.2); A.c.shake(.25); } return this.t > T; } }); }); return true;
		}
		if (o.k === 'cr') { // four lights around its axis, turning like the hands of a clock
			if (!A.fx || !num(o.a)) return true; const L = [0, 1, 2, 3].map(() => A.fx.aimLine()), B = [], q0 = A.posOf(o.to) || A.at(), CH = 1.5, T = CH + 5.2; let a = +o.a, y = q0.y + .6, tick = 0, n = 0; const len = [HANDS, HANDS, HANDS, HANDS], s = o.s < 0 ? -1 : 1, d = new V3(), c = new V3(); if (A.near()) A.c.tell('raidcr', ['네 줄기 빛이 돌아요. 사이에 서서 같이 돌아요!', '시곗바늘처럼 돌아요. 건물 뒤도 좋아요!']);
			A.act({ k: 'cr', tick(dt) { if (R.st !== 'fight' || R.open > 0 || !A.fx || R.path || R.gone) return true; const q = A.posOf(o.to); if (q) y += clamp(q.y + .6 - y, -4 * dt, 4 * dt); const on = this.t > CH; a += s * dt * (on ? .3 + R.ph * .04 : .08); c.set(R.b.x, y, R.b.z); n++; const sting = on && (tick -= dt) <= 0; if (sting) tick = .15; if (on && !B.length) { for (let i = 0; i < 4; i++) B.push(A.fx.beam()); toll(A, true); }
				for (let i = 0; i < 4; i++) { d.set(Math.sin(a + i * HALF), 0, Math.cos(a + i * HALF)); if ((n + i) % (A.mob ? 8 : 4) === 0 || n < 2) len[i] = Math.min(HANDS, A.raySolids(c, d, HANDS)); L[i].visible = !on; if (!on) { A.fx.lay(L[i], c, d, len[i], .08 + .05 * Math.sin(this.t * 20)); continue; } const w = .3 * smooth(CH, CH + .2, this.t) * (1 - smooth(T - .3, T, this.t)); A.fx.lay(B[i][0], c, d, len[i], Math.max(.01, w)); A.fx.lay(B[i][1], c, d, len[i], Math.max(.01, w * 2.6)); if (sting) { const h = A.chest().sub(c), t = h.dot(d); if (t > 1 && t < len[i] && h.addScaledVector(d, -t).length() < 1.25) A.sting(A.DMG.beam * .7); } }
				return this.t > T; }, end() { for (const l of L) A.fx?.off(l); for (const b of B) for (const m of b) A.fx?.off(m); } }); return true;
		}
		if (o.k === 'bs') { if (num(o.x, o.z)) { const p = new V3(+o.x, A.groundY(+o.x, +o.z), +o.z); R.path = { t: 0, x: p.x, z: p.z, g: p.y }; A.quake(p, GLIDE + FALL, 6.8); A.later(GLIDE + FALL, () => toll(A, true)); } return true; }
		if (o.k === 'bk') { if (num(o.x, o.y, o.z)) { R.path = null; R.gone = { t: 0, x: +o.x, y: +o.y, z: +o.z }; toll(A, false); A.later(GONE * 2, () => { if (A.near()) A.c.tell('raidbk', ['사라졌다가 옆에 나타났어요!', '자리를 옮겼어요. 둘러보세요!']); }); } return true; }
		return false;
	},
};
