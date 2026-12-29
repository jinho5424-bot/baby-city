// Gestures on foot: throwing real money about, the middle finger, waving, dancing … B (or the 모션 button, or the phone) opens the
// list, a number picks one. The poses are in motion.js (GESTURES), the fingers in assets.js. Notes thrown away are gone for good:
// passers-by run for them and pick them up. People who are shown the finger swear back (ai.js).
import * as THREE from 'three';
const V3 = THREE.Vector3, LIST = [['money', '💸', '돈 뿌리기'], ['fuck', '🖕', '뻐큐'], ['wave', '👋', '손 흔들기'], ['clap', '👏', '박수'], ['thumb', '👍', '엄지 척'], ['cheer', '🙌', '만세'], ['dance', '🕺', '춤'], ['bow', '🙇', '인사']];
const IDS = LIST.map(l => l[0]), SUMS = [1000, 10000, 100000, 1000000], NOTES = [16, 28, 44, 64]; // dollars at a time, and how many notes one sees of it
const LIE = 25; // seconds a note stays on the ground

// c: { S, $, game, scene, MO, save, toast, fmt, isMobile, player(), ai(), keymap, pressed, mouse, groundY, level(y), raySolids, phonePage, phoneBtn, closePhone, touch(), snap(), peace(), online(), clap(), free() }
export function createGestures(c) {
	const { S, $, game, MO, pressed } = c, MAX = c.isMobile ? 160 : 360, rand = Math.random;
	const sum = () => Math.min(SUMS.length - 1, Math.max(0, S.gestSum | 0)), later = [], givers = new Map();
	let open = false, count = 0, view = null, drawn = '', clapT = 0;
	const now = () => MO.gestNow(c.player()?.gest, game.time);

	// ---------------------------------------------------------------- the notes: a made-up banknote, all of them in one draw call
	let mesh = null, wads = []; const notes = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), ONE = new V3(1, 1, 1), DOWN = new V3(0, -1, 0);
	function build() {
		const k = document.createElement('canvas'); k.width = 256; k.height = 112; const g = k.getContext('2d');
		g.fillStyle = '#cfe0c0'; g.fillRect(0, 0, 256, 112); g.strokeStyle = '#3f6b45'; g.lineWidth = 6; g.strokeRect(6, 6, 244, 100); g.lineWidth = 2; g.strokeRect(14, 14, 228, 84);
		g.fillStyle = '#86ab7c'; g.beginPath(); g.ellipse(128, 56, 34, 38, 0, 0, 7); g.fill(); g.fillStyle = '#2f5a37'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '40px system-ui'; g.fillText('👶', 128, 58);
		g.font = '800 26px system-ui'; for (const [x, y] of [[44, 32], [212, 32], [44, 82], [212, 82]]) g.fillText('100', x, y); g.font = '700 11px system-ui'; g.fillText('응애은행', 128, 24);
		const map = new THREE.CanvasTexture(k); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
		const mat = new THREE.MeshStandardMaterial({ map, roughness: .85, side: THREE.DoubleSide }), geo = new THREE.PlaneGeometry(.17, .074, 4, 1); geo.rotateX(-Math.PI / 2);
		{ const p = geo.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, Math.cos(p.getX(i) / .085 * 1.4) * .012); geo.computeVertexNormals(); } // paper is never quite flat
		mesh = new THREE.InstancedMesh(geo, mat, MAX); mesh.frustumCulled = false; mesh.count = 0; mesh.userData.skip = true; c.scene.add(mesh);
		const side = new THREE.MeshStandardMaterial({ color: 0xb9cbab, roughness: .9 }), top = new THREE.MeshStandardMaterial({ map, roughness: .85 }), box = new THREE.BoxGeometry(.17, .03, .074);
		wads = [0, 1, 2, 3].map(() => { const w = new THREE.Mesh(box, [side, side, top, top, side, side]); w.visible = false; w.userData.skip = true; c.scene.add(w); return w; });
	}
	function toss(at, yaw, floor, inside, burst) {
		if (notes.length >= MAX) notes.shift(); const a = yaw + (rand() - .5) * 1.5, v = 1.1 + rand() * 1.9;
		notes.push({ p: at.clone(), v: new V3(Math.sin(a) * v, 1.3 + rand() * (burst ? 2.2 : 1.7), Math.cos(a) * v), a: [rand() * 6, rand() * 6, rand() * 6], w: [(rand() - .5) * 11, (rand() - .5) * 5, (rand() - .5) * 11], s: rand() * 6, floor, inside, t: 0, down: false, by: null, gone: false });
	}
	function groundAt(b) { if (b.inside) return b.floor; c.level(b.p.y); const g = c.groundY(b.p.x, b.p.z); return Math.min(g, b.p.y + .5); }
	function fly(b, dt) {
		if (b.down) { b.t += dt; return; }
		const k = Math.exp(-dt * 1.7); b.v.x *= k; b.v.z *= k; b.v.y = Math.max(-1.25, b.v.y - 5.2 * dt); b.s += dt * 5;
		b.p.x += (b.v.x + Math.sin(b.s) * .5) * dt; b.p.z += (b.v.z + Math.cos(b.s * .8) * .5) * dt; b.p.y += b.v.y * dt; for (let i = 0; i < 3; i++) b.a[i] += b.w[i] * dt;
		let y = b.y; if (y === undefined || (b.look = (b.look || 0) - dt) <= 0) { b.look = .25; y = b.y = groundAt(b); }
		if (!b.inside && !b.roof && b.v.y < 0 && b.p.y < b.floor + .12) { b.roof = 1; const o = b.p.clone(); o.y = b.floor + .4; if (c.raySolids(o, DOWN, 1) < .8) { b.y = y = b.floor; b.inside = true; } } // on a roof they stay up there
		if (b.p.y <= y + .012) { b.p.y = y + .012 + rand() * .008; b.down = true; b.t = 0; b.a = [(rand() - .5) * .1, rand() * 6, rand() < .5 ? 0 : Math.PI]; }
	}
	function draw(dt) {
		if (!mesh) return; for (let i = notes.length - 1; i >= 0; i--) { const b = notes[i]; fly(b, dt); if (b.gone || b.t > LIE || !Number.isFinite(b.p.y)) notes.splice(i, 1); }
		if (!notes.length && !mesh.count) return; mesh.count = notes.length; notes.forEach((b, i) => { ONE.setScalar(b.down ? Math.min(1, (LIE - b.t) / 1.5) : 1); M.compose(b.p, Q.setFromEuler(E.set(...b.a)), ONE); mesh.setMatrixAt(i, M); }); mesh.instanceMatrix.needsUpdate = true;
	}
	const nextNote = n => { let best = null, bd = 100; for (const b of notes) { if (!b.down || b.gone || b.by && b.by !== n || Math.abs(b.p.y - n.pos.y) > .6) continue; const d = (b.p.x - n.pos.x) ** 2 + (b.p.z - n.pos.z) ** 2; if (d < bd) { bd = d; best = b; } } if (best) best.by = n; return best; };

	// ---------------------------------------------------------------- somebody throws: { left: notes still in the hand, gap: seconds between two }
	function giver(who, o, level, mine) { if (!mesh) build(); const n = NOTES[level]; givers.set(who, { o, left: n, gap: 2.7 / n, t: .5, mine, called: 0 }); }
	function rain(dt) {
		let w = 0; for (const [who, G] of givers) {
			const g = MO.gestNow(G.o.gest, game.time), on = g?.id === 'money', h = on && MO.gestHands(G.o.model); const at = h ? new V3(h[3], h[4] + .05, h[5]) : G.o.pos.clone().add(new V3(0, 1.3, 0)), inside = G.mine && !!game.inside;
			if (h && wads[w] && G.left > 0) { const m = wads[w++]; m.visible = true; m.position.set(h[0], h[1] + .045, h[2]); m.rotation.set(0, G.o.model.rotation.y + 1.2, 0); m.translateX(-.05); m.scale.y = .4 + G.left / NOTES[3]; }
			G.t -= dt; while (G.left > 0 && (G.t <= 0 || !on)) { G.t += G.gap; G.left--; toss(at, G.o.yaw, G.o.pos.y, inside, !on); } // interrupted: the rest goes up at once
			if (G.mine && !inside && (G.call = (G.call ?? 1.5) - dt) <= 0 && G.called < 3) { G.called++; G.call = 1.1; invite(G.o.pos); }
			if (G.left <= 0 && (!G.mine || G.called >= 3 || inside)) givers.delete(who);
		}
		for (; w < wads.length; w++) wads[w].visible = false;
	}
	function invite(p) { const A = c.ai(); let k = 0; if (!A || c.peace()) return; A.near(p.x, p.z, 18, n => { if (k < 5 && !n.cop && !A.isGang(n) && A.calm(n) && Math.abs(n.pos.y - p.y) < 1 && !['grab', 'hands', 'cower'].includes(n.mind?.act) && A.grab(n, nextNote)) { if (!k++) A.say(n, 'money', true); } }); }

	// ---------------------------------------------------------------- what the player does
	function insult() {
		const p = c.player(), A = c.ai(); if (!A || game.inside) return; const L = [];
		A.near(p.pos.x, p.pos.z, 13, (n, dx, dz) => { if (!A.calm(n) && !n.cop && !n.mob || n.dead || !n.model.visible || n.down || n.fall > 0 || Math.abs(n.pos.y - p.pos.y) > 2) return; const d = Math.hypot(dx, dz), a = Math.abs(A.wrapA(Math.atan2(dx, dz) - p.yaw)); if (a < 1.2 || d < 3) L.push([d + a * 3, n]); });
		L.sort((a, b) => a[0] - b[0]); L.slice(0, 3).forEach(([, n], i) => later.push({ t: game.time + .5 + i * .8 + rand() * .3, f: () => { if (!n.dead && n.pos.distanceTo(p.pos) < 25 && A.sees(n.pos.x, n.pos.y + 1.4, n.pos.z, p.pos.x, p.pos.y + 1.4, p.pos.z)) A.insulted(n, !c.peace() && rand() < .7); } }));
	}
	function start(id) {
		const p = c.player(); if (!IDS.includes(id)) return false; if (!c.free()) { c.toast('지금은 모션을 쓸 수 없어요'); return false; }
		if (id === 'money') {
			if (now()?.id === 'money') return false; const n = SUMS[sum()]; if (S.cash < n) { c.toast(`돈이 모자라요 · 한 번에 ${c.fmt(n)}`); return false; }
			S.cash -= n; c.save(); c.toast(`💸 ${c.fmt(n)} 뿌리는 중`); giver('me', p, sum(), true);
		}
		p.gest = { id, at: game.time }; count = count % 90 + 1; p.aim = p.raise = 0; if (S.view === 'first') { view = 'first'; S.view = 'third'; c.snap(); } // seen from outside, or there would be nothing to see
		if (id === 'fuck') insult(); return true;
	}
	function stop() { const p = c.player(); if (p) p.gest = null; if (view) { if (S.view === 'third') { S.view = view; c.snap(); } view = null; } }

	// ---------------------------------------------------------------- the list
	const box = $('gestMenu'), more = () => { S.gestSum = (sum() + 1) % SUMS.length; c.save(); };
	function show(on) { open = on; paint(); }
	function paint() {
		const sig = open ? `${sum()}${c.touch()}${c.keymap.name('b', 'foot')}` : ''; if (sig === drawn) return; drawn = sig; box.hidden = !open; if (!open) return;
		box.replaceChildren(...LIST.map(([id, icon, name], i) => button(icon, name, c.touch() ? '' : i + 1, () => { show(false); start(id); })), button('💰', `한 번에 ${c.fmt(SUMS[sum()])}`, c.touch() ? '' : 9, () => { more(); paint(); }));
	}
	function button(icon, name, key, f) { const b = document.createElement('button'), i = document.createElement('i'), s = document.createElement('span'); i.textContent = icon; s.textContent = name; b.append(i, s); if (key) { const k = document.createElement('kbd'); k.textContent = key; b.append(k); } b.onclick = e => { e.stopPropagation(); f(); }; for (const t of ['touchstart', 'mousedown', 'pointerdown']) b.addEventListener(t, e => e.stopPropagation(), { passive: true }); return b; }
	function app() {
		const sc = c.phonePage('모션', '걸어 다닐 때 쓰는 동작이에요. 뿌린 돈은 돌아오지 않아요.');
		for (const [id, icon, name] of LIST) c.phoneBtn(sc, `${icon} ${name}`, id === 'money' ? `한 번에 ${c.fmt(SUMS[sum()])} · 시민들이 주워 가요` : '', null, true, () => { c.closePhone(); start(id); });
		c.phoneBtn(sc, '💰 한 번에 뿌릴 돈', c.fmt(SUMS[sum()]), null, true, () => { more(); app(); });
	}

	// every frame, before the player moves: keys, and whatever ends a gesture early
	function input(dt) {
		const p = c.player(); if (!p) return; const free = c.free(), g = now();
		if (open && !free) show(false);
		if (free && pressed.has('b')) { pressed.delete('b'); show(!open); }
		if (open) { paint(); for (let i = 1; i <= 9; i++) if (pressed.has(String(i))) { pressed.delete(String(i)); if (i === 9) more(); else { show(false); start(IDS[i - 1]); } } if (pressed.has('x')) { pressed.delete('x'); show(false); } }
		if (p.gest && (!g || !free || c.mouse.clicked || c.mouse.right || pressed.has(' ') || pressed.has('x') || p.punch > 0) && game.time > p.gest.at) stop();
		else if (g) {
			if (view && pressed.has('v')) view = null;
			if (p.k < .2 && g.id !== 'dance') p.yaw += Math.atan2(Math.sin(p.camYaw - p.yaw), Math.cos(p.camYaw - p.yaw)) * Math.min(1, dt * 9);
			if (g.id === 'clap' && (clapT -= dt) <= 0) { clapT = Math.PI / 9; c.clap(); }
		}
		for (let i = later.length - 1; i >= 0; i--) if (game.time >= later[i].t) later.splice(i, 1)[0].f();
		rain(dt); draw(dt);
	}

	// ---------------------------------------------------------------- other players: [which, a number that changes with each, sum]
	const net = () => { const g = now(); return g ? [IDS.indexOf(g.id), count, sum()] : undefined; };
	function remote(r, m) {
		const q = m.ge; if (Array.isArray(q) && IDS[q[0]]) { if (r.gestN !== q[1]) { r.gestN = q[1]; r.gest = { id: IDS[q[0]], at: game.time }; if (IDS[q[0]] === 'money') giver(r.id, r, Math.min(3, Math.max(0, q[2] | 0)), false); } } else { r.gestN = 0; if (r.gest) r.gest = null; }
		return MO.gestNow(r.gest, game.time);
	}
	return { input, app, start, stop, net, remote, get busy() { return !!now(); }, get notes() { return notes; }, get open() { return open; } };
}
