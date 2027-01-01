// Working out at the machines of a gym (and at the bench at home): the player lies down on the bench, runs on the belt or stands at
// the bag, and presses in time with a slow beat. A press in time is a good repetition; without any press the set still goes on, only
// weaker. The poses are in motion.js (s.gym), what it does to the body is in body.js.
import * as THREE from 'three';
import { CX } from './home.js';
import { world } from './world.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => v < a ? a : v > b ? b : v, ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
// n: repetitions of a set, T: seconds from one press to the next, energy: what a set costs
const KIND = [
	{ name: '덤벨 프레스', act: '들어올리기', n: 10, T: 1.35, energy: 9, skill: 'strength', at: [0, 0, 0], turn: 0, cam: 2.6, pitch: -.4 },
	{ name: '러닝머신', act: '발 맞추기', n: 18, T: .8, energy: 9, skill: 'stamina', at: [0, .19, .12], turn: Math.PI, cam: 3, pitch: -.14 },
	{ name: '샌드백', act: '때리기', n: 18, T: .66, energy: 9, skill: 'strength', at: [0, 0, .66], turn: Math.PI, cam: 2.7, pitch: -.12 },
];
const KEY = { bench: 0, treadmill: 1, sandbag: 2 };

export function createWorkout(ctx) {
	const { S, game, pressed, mouse, toast, scene } = ctx; let W = null, hud = null, bells = null; const pairs = new Map();
	const kgOf = () => 8 + Math.round(ctx.body.m * 16) * 2, size = kg => .075 + (kg - 8) / 32 * .045;

	// ---------------------------------------------------------------- the dumbbells: one pair for everybody who lifts, made when first needed
	function shape() {
		if (bells) return bells; const iron = new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: .55, metalness: .35 }), steel = new THREE.MeshStandardMaterial({ color: 0xc9ced4, roughness: .22, metalness: 1 }), lathe = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), n).rotateZ(Math.PI / 2);
		return bells = { iron, steel, head: lathe([[0, -.5], [.78, -.5], [.97, -.38], [1, -.3], [1, .3], [.97, .38], [.78, .5], [.62, .5], [.58, .42], [.34, .42], [.3, .5], [0, .5]], 24), bar: lathe([[.0001, -.078], [.0135, -.078], [.0135, -.05], [.0165, -.02], [.0165, .02], [.0135, .05], [.0135, .078], [.0001, .078]], 14) };
	}
	function pairFor(who) {
		let P = pairs.get(who); if (P) return P; const q = shape(); P = [0, 1].map(() => { const g = new THREE.Group(); g.userData.skip = true; g.add(new THREE.Mesh(q.bar, q.steel)); for (const s of [-1, 1]) { const h = new THREE.Mesh(q.head, q.iron); h.position.x = s * .1; h.rotation.y = s < 0 ? Math.PI : 0; h.castShadow = true; g.add(h); } scene.add(g); return g; }); pairs.set(who, P); return P;
	}
	function lift(who, model, kg, on) { // into the hands, after the body has been posed
		const h = on && ctx.gestHands(model); if (!h) { const P = pairs.get(who); if (P) { for (const g of P) g.removeFromParent(); pairs.delete(who); } return; }
		const P = pairFor(who), r = size(kg); P.forEach((g, i) => { g.position.set(h[i * 3], h[i * 3 + 1] + .075, h[i * 3 + 2]); g.rotation.y = model.rotation.y; for (let k = 1; k < 3; k++) g.children[k].scale.set(.055 + r * .3, r, r); });
	}

	// ---------------------------------------------------------------- the player
	function start(o, key) { // o: the piece of the room, from home.js or buildings.js
		const k = KEY[key]; if (k === undefined) return; if (ctx.suitOn()) return toast('슈트를 벗고 운동하세요'); if ((S.energy ?? 100) < 10) return toast('너무 피곤해서 못 하겠어요 · 커피를 마시거나 쉬세요');
		const p = ctx.player(), a = (o.it ? o.it.r : o.q || 0) * Math.PI / 2, K = KIND[k], [x, y, z] = K.at, X = o.it ? CX + o.it.x : o.x, Z = o.it ? o.it.z : o.z, s = Math.sin(a), c = Math.cos(a);
		W = { k, K, a, t: 0, all: 0, n: 0, sum: 0, best: 0, combo: 0, u: 1, v: 0, side: 1, from: p.pos.clone(), at: new V3(X + x * c + z * s, y, Z - x * s + z * c), yaw: a + K.turn, view: S.view === 'first' ? 'first' : null, kg: kgOf(), say: '', sayT: 0 };
		if (k === 2) { const d = Math.atan2(p.pos.x - X, p.pos.z - Z), r = z; W.yaw = d + Math.PI; W.at.set(X + Math.sin(d) * r, 0, Z + Math.cos(d) * r); } // the bag can be hit from wherever one stands
		if (W.view) S.view = 'third'; p.camYaw = W.yaw + view(k); p.camPitch = K.pitch; ctx.snap(); p.vel.set(0, 0, 0); p.aim = p.raise = p.punch = 0; mouse.left = mouse.right = false; pressed.delete('f'); ctx.tone(620, .08, 'sine', .05);
	}
	// how far the camera can go back from o along d (level enough to look at it from above): walls stop it, and other things too if asked
	function clear(o, d, far, all) {
		let best = far; for (const q of world.zone?.solids || []) {
			if (q.h < 2.6 && (q.h < (all ? .7 : 1.5) || W.at.x > q.x0 - .25 && W.at.x < q.x1 + .25 && W.at.z > q.z0 - .25 && W.at.z < q.z1 + .25)) continue; // never the machine itself
			let a = 0, b = best; for (const [p, v, lo, hi] of [[o.x, d.x, q.x0 - .12, q.x1 + .12], [o.z, d.z, q.z0 - .12, q.z1 + .12]]) { if (Math.abs(v) < 1e-5) { if (p < lo || p > hi) b = -1; continue; } const t0 = (lo - p) / v, t1 = (hi - p) / v; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); } if (b >= a && a < best) best = a;
		} return best;
	}
	function view(k) { // the side with the most space for the camera, the best view of the body first
		let best = 0, far = 0; for (const a of [[2.35, -2.35, 2, -2, 1.3, -1.3], [2.3, -2.3, 1.8, -1.8, 1.2, -1.2, .6, -.6], [1.9, -1.9, 1.3, -1.3, .7, -.7]][k]) { const q = W.yaw + a, d = clear(W.at, new V3(-Math.sin(q), 0, -Math.cos(q)), W.K.cam + .3, true); if (d > far + .25) { far = d; best = a; } } return best;
	}
	function stop(done) {
		const w = W, p = ctx.player(); W = null; if (hud) hud.hidden = true; p.guard = 0; p.punch = p.punchL = 0; lift('me'); if (game.inside) p.pos.copy(w.from); p.vel.set(0, 0, 0); if (w.view && S.view === 'third') S.view = w.view; ctx.snap();
		if (w.n < 3) return; const part = w.n / w.K.n, q = w.sum / w.K.n; S.energy = Math.max(0, (S.energy ?? 100) - w.K.energy * part); S.hunger = Math.max(0, (S.hunger ?? 100) - 4 * part); ctx.skillUp(w.K.skill, 1.5 * q);
		const r = ctx.body.train(w.k, q), kg = Math.abs(r.kg) >= .05 ? ` · 체중 ${r.kg > 0 ? '+' : '−'}${Math.abs(r.kg).toFixed(1)}kg` : ''; ctx.save();
		toast(`${['🏋️', '🏃', '🥊'][w.k]} ${done ? '한 세트 끝!' : `${w.n}번 했어요`} 정확 ${w.best}번${r.m > .0005 ? ` · 근육 +${(r.m * 100).toFixed(1)}%${r.pro ? ' (단백질 효과)' : ''}` : ''}${kg}`); if (done) ctx.tone(880, .16, 'sine', .07);
	}
	function rep(score) {
		const w = W; w.t = 0; w.n++; w.sum += score; if (score === 1) { w.best++; w.combo++; } else w.combo = 0; w.say = score === 1 ? w.combo > 2 ? `완벽! ×${w.combo}` : '완벽!' : score > .5 ? '좋아요' : '힘내요'; w.sayT = .7; w.last = score; w.side = -w.side;
		if (score === 1) ctx.tone(660 + Math.min(8, w.combo) * 55, .07, 'sine', .05); if (w.k === 0) ctx.thud(.12 + score * .12); else if (w.k === 2) { const p = ctx.player(); p[w.side > 0 ? 'punch' : 'punchL'] = 1; w.hit = .16; } else ctx.thud(.1);
	}
	// moves the body while a set is on; true: the ordinary walking has to wait
	function hold(dt) {
		if (!W) return false; const w = W, p = ctx.player(), K = w.K, T = K.T; if (p.dead || p.fall > 0 || !game.inside) { W.n = 0; stop(); return false; }
		w.t += dt; w.all += dt; w.sayT -= dt; const tap = pressed.has('f') || pressed.has(' ') || mouse.left && !w.held; w.held = mouse.left; for (const q of ['f', ' ']) pressed.delete(q);
		const st = ctx.touchState, go = st.stickId != null ? Math.hypot(st.mx, st.my) > .7 : ['w', 'a', 's', 'd'].some(q => ctx.keys.has(q)); w.go = go ? (w.go || 0) + dt : 0;
		if (pressed.has('r') || w.go > .35 && w.all > .8) { pressed.delete('r'); stop(false); return true; }
		const off = w.t - T; if (w.all > .5) { if (tap && w.t > T * .4) rep(Math.abs(off) < .15 ? 1 : Math.abs(off) < .3 ? .7 : .35); else if (off > .55) rep(.35); }
		if (w.hit > 0 && (w.hit -= dt) <= 0) ctx.thud(.25 + w.last * .35);
		if (w.n >= K.n && w.t > .5) { stop(true); return true; }
		// the arms go up at a press and come down again until the next one is due
		const up = w.n ? ease(w.t / (w.last === 1 ? .32 : .5)) : 0, down = ease((w.t - .55) / (T - .6)); w.u = w.k === 0 ? w.n ? w.t < .55 ? 1 - up : down : ease(w.all * 1.5) : 0;
		w.v += ((w.k === 1 ? Math.min(6, 2.2 + w.combo * .35) : 0) - w.v) * (1 - Math.exp(-dt * 1.6));
		p.pos.copy(w.at); p.yaw = w.yaw; p.vel.set(0, 0, 0); p.onGround = true; p.k = p.run = p.aim = p.raise = p.crouch = 0; p.guard = w.k === 2 ? 1 : 0; p.punch = Math.max(0, (p.punch || 0) - dt * 2.5); p.punchL = Math.max(0, (p.punchL || 0) - dt * 2.5); if (w.k === 1) { p.k = 1; p.run = w.v > 4 ? 1 : 0; p.walkT += dt * w.v * 2.9; }
		for (const t in p.guns) p.guns[t].visible = false; p.pose({ gym: { k: w.k, u: w.u, v: w.v } }); flat(p.model, w.k); p.model.userData.head.visible = true; ctx.showAvatar(); if (w.k === 0) lift('me', p.model, w.kg, true); draw(); return true;
	}
	const flat = (m, k) => { if (k === 0 && !m.userData.rig) { m.rotation.x = -Math.PI / 2; m.position.y += .55; m.position.x += Math.sin(m.rotation.y) * .95; m.position.z += Math.cos(m.rotation.y) * .95; } }; // the simple stand-in body
	function draw() {
		if (!hud) { hud = document.createElement('div'); hud.id = 'gymHud'; hud.className = 'glass'; hud.innerHTML = '<div class="gyT"><b></b><span></span></div><div class="gyB"><u></u><i></i></div>'; document.body.append(hud); hud.q = ['b', 'span', 'i', 'u'].map(s => hud.querySelector(s)); }
		const w = W, [b, s, i, u] = hud.q, T = w.K.T, L = T + .4, set = (e, v) => { if (e.textContent !== v) e.textContent = v; }; hud.hidden = false;
		set(b, `${w.K.name}${w.k === 0 ? ` ${w.kg}kg` : w.k === 1 ? ` ${(w.v * 3.6).toFixed(0)}km/h` : ''}`); set(s, w.sayT > 0 ? w.say : `${Math.min(w.n + 1, w.K.n)} / ${w.K.n}`); s.className = w.sayT > 0 && w.last === 1 ? 'on' : '';
		if (u.k !== w.k) { u.k = w.k; u.style.left = (T - .15) / L * 100 + '%'; u.style.width = .3 / L * 100 + '%'; } i.style.transform = `translateX(${(clamp(w.t / L, 0, 1) * i.parentNode.clientWidth).toFixed(1)}px)`; hud.classList.toggle('now', Math.abs(w.t - T) < .15);
	}
	const prompt = () => W ? `<kbd>F</kbd> ${W.K.act} · <kbd>R</kbd> 그만하기` : null;

	// ---------------------------------------------------------------- other players: [kind, how far down the arms are, speed, weight]
	const net = () => W ? [W.k, Math.round(W.u * 20) / 20, Math.round(W.v * 10) / 10, W.kg] : undefined;
	function remote(r, m) {
		const g = Array.isArray(m.gy) && KIND[m.gy[0]] ? m.gy.map(Number) : null; if (!g || !g.every(Number.isFinite)) { if (r.gym) { r.gym = null; lift(r); } return null; }
		const q = r.gym ||= { k: 0, u: 1, v: 0 }; q.k = g[0]; q.u += (clamp(g[1], 0, 1) - q.u) * .25; q.v = clamp(g[2], 0, 6); q.kg = clamp(g[3], 8, 40); return { gym: q, guard: q.k === 2 ? 1 : 0 };
	}
	const after = r => { if (r.gym?.k === 0) lift(r, r.model, r.gym.kg, r.model.visible && !!r.model.userData.rig); }, gone = r => lift(r);
	return { start, hold, clear, prompt, net, remote, after, gone, end: () => { if (W) { W.n = 0; stop(); } }, get on() { return !!W; }, get now() { return W; }, KIND };
}
