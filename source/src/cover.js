// Gunfights on foot: behind a wall, out of the way, with a cool head.
//  - cover: X next to a wall, a low wall or a parked car. He presses himself against it and slides along; aiming (or pulling the trigger)
//    brings him out, over the top of something low or round the corner of something tall, letting go takes him back.
//    Shots from the other side meet the wall (saves(), asked by hurtPlayer). Looks only at raySolids() and the bodywork of cars,
//    so everything that stops a bullet can be stood behind, in every part of the map and inside buildings.
//  - roll: SPACE while aiming, or out of cover with a direction. Most shots miss while it lasts.
//  - focus: Z while aiming. Alone, the world runs at SLOW; online only what it shows and the steady hand, everybody's clock stays the same.
//    Weak points: the head and the heart of whoever is fighting him or stands near the crosshair, the tank of cars. Never on other players.
// Everything is drawn with a few small elements of the page: no textures, no shaders, nothing on the graphics chip.
import * as THREE from 'three';
import * as HS from './shapes.js';

const V3 = THREE.Vector3, { sin, cos, abs, min, max, hypot, atan2, PI, exp, round } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a));
const REACH = 1.45, GAP = .4, LOW = 1.3, SCAN = .72, OUT = .38; // metres: how near a wall must be, how far his middle stays from it, lower than this is shot over, height of the search, how far round the corner
const ROLL = .62, FAST = 7.2, REST = .45, DODGE = .8; // seconds, m/s at the start, seconds before the next one, part of the shots that miss
const CHIP = .35; // part of the shots the wall still stops while he leans out
export const SLOW = .3; const GAUGE = 6, REFILL = .3, NEED = 1.5, HARD = 1.6, TANK = 4; // focus: seconds, seconds back per second, least to begin, damage on a weak point, on a tank
const MARKS = 10, FAR = 60;

// the whole body round its middle, head first: what a roll looks like from outside (also for other players, online.js)
export function tumble(m, a) {
	if (!a) { if (m.userData.rolled) { m.userData.rolled = false; m.rotation.order = 'XYZ'; m.rotation.x = 0; } return; }
	m.userData.rolled = true; m.rotation.order = 'YXZ'; m.rotation.x = a; const H = .5, y = m.rotation.y, s = H * sin(a); m.position.y += (H - .06) * (1 - cos(a)); m.position.x -= s * sin(y); m.position.z -= s * cos(y);
}
const spin = k => { const v = clamp(k, 0, 1); return 2 * PI * (v * v * (3 - 2 * v) * .6 + v * .4); };

// c: { S, game, $, camera, cars, npcs, player(), weapon(), melee(w), mouse, keys, pressed, touch(), ray: raySolids, online(): on a server, free(): on his feet and able to, suit(), toast, tone, noise, thud, spark, dust, vibrate(ms), vig(v): darker edges, rumble }
export function createCover(c) {
	const { S, game, camera, cars, npcs, pressed, mouse, keys } = c, o = new V3(), d = new V3(), v = new V3(), hit = { t: 0, car: null };
	const gun = () => { const w = c.weapon(); return !c.melee(w) && w.base !== 'throw' && !w.cash; };
	// what a level line from him meets first, a wall or a car that stands still
	function probe(x, y, z, dx, dz, far) {
		o.set(x, y, z); d.set(dx, 0, dz); hit.t = c.ray(o, d, far); hit.car = null; const p = c.player();
		for (const k of cars) {
			if (abs(k.pos.x - x) > 5 + far || abs(k.pos.z - z) > 5 + far || abs(k.pos.y - p.pos.y) > 1.5 || k === p.car || k.V.bike || k.V.light || k.fly || k.burn > 0 || hypot(k.vel.x, k.vel.y) > 1) continue;
			const t = HS.rayCar(k.V, k.obj.userData, k.pos, k.a, o, d, hit.t); if (t < hit.t) { hit.t = t; hit.car = k; }
		}
		return hit.t;
	}
	const blocked = (x, y, z, dx, dz, far) => probe(x, y, z, dx, dz, far) < far - .01;

	// ---------------------------------------------------------------- a place to hide
	// { nx, nz: away from the wall, t: how far it is, low } or null
	function find(p, px, pz) { // (px, pz): the way he would rather go
		const y = p.pos.y + SCAN, l = hypot(px, pz) || 1, L = [];
		for (let i = 0; i < 16; i++) { const a = i * PI / 8, x = sin(a), z = cos(a), t = probe(p.pos.x, y, p.pos.z, x, z, REACH); if (t >= REACH - .01) continue; L.push([t - (x * px + z * pz) / l * .45, x, z]); }
		L.sort((a, b) => a[0] - b[0]);
		for (const [, x, z] of L.slice(0, 5)) { const f = face(p, -x, -z, REACH), q = f && face(p, f.nx, f.nz, REACH); if (q && q.nx * f.nx + q.nz * f.nz > .9) return q; } // looked at twice: a corner gives a different answer each time
		return null;
	}
	// the wall on the side away from (nx, nz), its true direction and whether it is wide and high enough
	function face(p, nx, nz, far) {
		const y = p.pos.y + SCAN, tx = nz, tz = -nx, w = .17, a = probe(p.pos.x + tx * w, y, p.pos.z + tz * w, -nx, -nz, far + .5), b = probe(p.pos.x - tx * w, y, p.pos.z - tz * w, -nx, -nz, far + .5); if (min(a, b) > far) return null;
		if (max(a, b) > far + .4) return null; // a post, or the very edge
		const ex = tx * 2 * w - nx * (a - b), ez = tz * 2 * w - nz * (a - b), l = hypot(ex, ez), mx = -ez / l, mz = ex / l, t = probe(p.pos.x, y, p.pos.z, -mx, -mz, far + .3), car = hit.car; if (t > far) return null;
		return { nx: mx, nz: mz, t, car, low: !blocked(p.pos.x, p.pos.y + LOW, p.pos.z, -mx, -mz, t + .5) };
	}
	// how far along the wall (side 1: towards (nz, -nx)) its corner is; 9: not near
	function corner(p, side, far) {
		const tx = C.nz * side, tz = -C.nx * side, y = p.pos.y + 1.25;
		for (let k = .1; k <= far; k += .15) if (!blocked(p.pos.x + tx * k, y, p.pos.z + tz * k, -C.nx, -C.nz, C.t + .7)) return blocked(p.pos.x, y, p.pos.z, tx, tz, k + OUT + .3) ? 9 : k;
		return 9;
	}

	let C = null, hotT = 0, dip = 0, low = 0, hintT = 0, nearT = 0, near = null, fightT = -99, lastHurt = -99, shoulder = 1, step_ = 0;
	function enter(w) {
		const p = c.player(); c.stand(); C = { ...w, ax: w.nx, az: w.nz, side: 1, edge: 9, out: 0, at: 0, yaw: p.yaw, lowT: 0, edgeT: 0, lost: 0, away: 0, t0: game.time }; p.reload ||= 0;
		const cy = p.camYaw, right = -cos(cy) * C.nz + sin(cy) * -C.nx; C.side = right > 0 ? 1 : -1; shoulder = 1; c.thud(.18); c.noise(.12, 'lowpass', 700, .8, .1); c.vibrate(10); if (c.player().vel) near = null; S.coverN = (S.coverN || 0) + 1;
	}
	function leave() { if (!C) return; C = null; hotT = 0; }

	// ---------------------------------------------------------------- the roll
	let R = null, restT = 0;
	function start(x, z) {
		const p = c.player(), l = hypot(x, z) || 1; leave(); R = { t: 0, x: x / l, z: z / l, yaw: atan2(x, z) }; restT = REST; p.yaw = R.yaw; c.noise(.28, 'bandpass', 500, .7, .22); setTimeout(() => c.thud(.3), 230); c.vibrate(14); did = game.time;
	}
	let did = -99;
	const rolled = () => R ? clamp(R.t / ROLL, 0, 1) : 0;

	// every frame on foot, before he moves. w: where the keys or the stick want him to go (length 0..1), i: { aim: he means to aim, look: yaw of the camera }
	// returns null or { vx, vz } which then is how he moves
	function step(p, dt, w, i) {
		restT = max(0, restT - dt); hotT = max(0, hotT - dt); step_ = game.time; const can = c.free() && p.onGround && !p.swim;
		if (!can) { leave(); if (R && !p.onGround && R.t > .1 || R && !c.free()) R = null; }
		const pushing = hypot(w.x, w.z) > .25, fx = sin(i.look), fz = cos(i.look);
		if (can && pressed.has('x') && !p.gest) {
			if (C) { pressed.delete('x'); leave(); c.noise(.1, 'lowpass', 600, .8, .08); }
			else if (!R) { const q = find(p, pushing ? w.x : fx, pushing ? w.z : fz); if (q) { pressed.delete('x'); enter(q); } }
		}
		if (can && pressed.has(' ')) {
			const into = C && pushing ? -(w.x * C.nx + w.z * C.nz) : 0;
			if (C && C.low && !i.aim && (!pushing || into > .6)) { p.yaw = atan2(-C.nx, -C.nz); w.set(-C.nx, 0, -C.nz); leave(); return null; } // over it, like any low wall (climb.js)
			if (ready(p, i.aim)) { pressed.delete(' '); if (C && into > .3 || !pushing && C) { pressed.delete(' '); } else if (restT <= 0 && !R) start(pushing ? w.x : -fx, pushing ? w.z : -fz); }
		}
		if (R) {
			R.t += dt; const k = R.t / ROLL; if (k >= 1) { R = null; restT = REST; } else { const s = FAST * (1 - .55 * k); return { vx: R.x * s, vz: R.z * s }; }
		}
		if (!C) return null;
		// ---- along the wall
		let q = C.at ? null : face(p, C.nx, C.nz, 1.05); if (q && q.nx * C.ax + q.nz * C.az < .8) q = null; // round the corner: not this wall any more
		if (q) { C.lost = 0; C.px = p.pos.x; C.pz = p.pos.z; const e = 1 - exp(-14 * dt); C.nx += (q.nx - C.nx) * e; C.nz += (q.nz - C.nz) * e; const l = hypot(C.nx, C.nz) || 1; C.nx /= l; C.nz /= l; C.ax += (C.nx - C.ax) * dt; C.az += (C.nz - C.az) * dt; C.t = q.t; C.car = q.car; if ((C.lowT -= dt) <= 0) { C.low = q.low; C.lowT = .2; } }
		else if (!C.at) { // a step too far: back to where the wall was. Still nothing: it is gone, or the car drove off
			if ((C.lost += dt) > .7 || C.px === undefined) { leave(); return null; } if (!i.aim) return { vx: clamp((C.px - p.pos.x) * 10, -3, 3), vz: clamp((C.pz - p.pos.z) * 10, -3, 3) };
		}
		const tx = C.nz, tz = -C.nx, along = w.x * tx + w.z * tz, off = w.x * C.nx + w.z * C.nz, into = -(fx * C.nx + fz * C.nz) > .12;
		C.want = i.aim || hotT > 0; C.into = into;
		if (pushing && off > .72 && !C.want) { if ((C.away += dt) > .16) { leave(); return null; } } else C.away = 0;
		if ((C.edgeT -= dt) <= 0) { // which corner is the near one: the camera looks past that side
			C.edgeT = .18; if (!C.low && !C.at) { const a = corner(p, 1, 1.5), b = corner(p, -1, 1.5); if (a < 9 || b < 9) { C.side = a < b - .1 ? 1 : b < a - .1 ? -1 : C.side; C.edge = min(a, b); } else { C.edge = 9; if (abs(along) > .3) C.side = along > 0 ? 1 : -1; } }
		}
		let va = 0; const near_ = C.t > 8 ? 0 : (GAP - C.t) * 9;
		if (C.want) {
			if (C.low || !into) { C.out = min(1, C.out + dt / .16); va = abs(along) > .2 ? slide(p, along, 1.1) : 0; } // up, over the top
			else if (C.edge < 9 || C.at) { const to = C.at ? C.goal : C.edge + OUT, left = to - abs(C.at); C.goal = to; if (left > .04) { const s = min(3.4, left * 12 + .5); va = C.side * s; C.at += C.side * min(left, s * dt); } C.out = clamp(1 - left / .3, 0, 1); }
			else { C.out = 1; if (game.time > hintT && !S.coverEdge) { hintT = game.time + 20; S.coverEdge = 1; c.toast('벽 끝으로 가면 몸을 내밀고 쏠 수 있어요'); } }
		} else {
			C.out = max(0, C.out - dt / .16);
			if (C.at) { const s = min(3.4, abs(C.at) * 12 + .5); va = -C.side * s; const n = abs(C.at) - s * dt; C.at = n > .03 ? n * C.side : 0; if (!C.at) { C.goal = 0; C.edgeT = 0; } }
			else if (pushing && abs(along) > .25) va = slide(p, along, 1.9);
		}
		C.va = va; C.yaw = abs(va) > .4 && !C.want ? atan2(tx * va, tz * va) : atan2(C.nx, C.nz) + C.side * .45;
		const n = C.at ? 0 : clamp(near_, -3, 3); return { vx: tx * va + C.nx * n, vz: tz * va + C.nz * n };
	}
	// no further than the end of the wall
	function slide(p, along, v) { const s = along > 0 ? 1 : -1, x = C.nz * s * .36, z = -C.nx * s * .36; if (!blocked(p.pos.x + x, p.pos.y + SCAN, p.pos.z + z, -C.nx, -C.nz, C.t + .6)) { C.end = s; return 0; } C.end = 0; return s * v * min(1, abs(along) * 1.2); }
	const ready = (p, aim) => c.free() && p.onGround && !p.swim && !(game.legHurtT > 0) && !c.suit() && (!!C || aim && mouse.right && gun());

	// ---------------------------------------------------------------- shots at him
	// true: this one did not reach him
	function saves(from) {
		lastHurt = game.time; const p = c.player(); if (R && R.t < ROLL * .9) return Math.random() < DODGE; if (!C || !from) return false;
		const y = p.pos.y + (hidden() ? C.low ? .55 : 1.1 : 1.25); v.set(p.pos.x - from.x, y - from.y - 1.35, p.pos.z - from.z); const l = v.length(); if (l < 1.2) return false; v.multiplyScalar(1 / l);
		o.set(from.x, from.y + 1.35, from.z); d.copy(v); let t = c.ray(o, d, l); if (C.car) t = min(t, HS.rayCar(C.car.V, C.car.obj.userData, C.car.pos, C.car.a, o, d, l));
		const facing = -(C.nx * -v.x + C.nz * -v.z) > .1; if (t >= l - .25 && !(facing && (hidden() || Math.random() < CHIP))) return false;
		// it hits the wall next to him
		const s = (Math.random() - .5) * .9, h = C.low ? .45 + Math.random() * .4 : .8 + Math.random(), at = new V3(p.pos.x - C.nx * (C.t - .03) + C.nz * s, p.pos.y + h, p.pos.z - C.nz * (C.t - .03) - C.nx * s);
		for (let i = 0; i < 3; i++) c.spark(at, new V3((Math.random() - .5) * 3, 1 + Math.random() * 2, (Math.random() - .5) * 3), 0xffc070); c.dust(at, new V3(0, 1, 0)); c.noise(.07, 'highpass', 2600, .8, .12); return true;
	}
	const on = () => !!C && game.time - step_ < .25, hidden = () => on() && C.out < .35;

	// ---------------------------------------------------------------- focus
	let F = null, gauge = GAUGE, beat = 0, vig = 0, lay = null, ring = null, arc = null, pool = [], aimed = null, list = [], lookT = 0, offT = 0, shownG = -1;
	const armed = () => mouse.right && gun() && !c.suit() && c.free() && !c.player().dead;
	function toggle() { // the Z key: true when it meant this and not the old slow motion
		if (F) { stop(); return true; } if (!armed()) return false;
		if (gauge < NEED) { c.toast('집중력이 차는 중이에요'); c.tone(120, .08, 'sine', .06); return true; }
		F = { t: 0 }; beat = 0; lookT = 0; offT = 0; list = []; c.tone(150, .5, 'sine', .12); c.tone(75, .7, 'sine', .12); c.vibrate(18); return true;
	}
	function stop() { if (!F) return; F = null; c.tone(300, .22, 'sine', .06); clear(); }
	function clear() { for (const e of pool) if (e.on) { e.on = false; e.el.className = ''; } aimed = null; list = []; if (ring && ring.on) { ring.on = false; ring.classList.remove('on'); } }
	function tick(dt) { // real seconds, before the world moves. Returns how fast it runs
		if (F) {
			F.t += dt; if (S.admin && S.devSlowInf) gauge = GAUGE; else gauge -= dt; offT = armed() || R ? 0 : offT + dt;
			if (gauge <= 0 || offT > .45 || c.player().dead || !c.free()) { gauge = max(0, gauge); stop(); } else if ((beat -= dt) <= 0) { beat = .95; c.tone(52, .13, 'sine', .2); setTimeout(() => F && c.tone(46, .15, 'sine', .15), 170); }
		} else gauge = min(GAUGE, gauge + dt * REFILL);
		const to = F ? 1 : 0; if (vig !== to) { vig += (to - vig) * (1 - exp(-7 * dt)); if (abs(vig - to) < .01) vig = to; c.vig(vig); }
		return F && !c.online() ? SLOW + (1 - SLOW) * max(0, 1 - F.t / .18) : 1;
	}
	const bone = (n, i, name, out) => { const u = n.model.userData, b = u.rig?.bones?.[i] || u[name]; return b ? out.setFromMatrixPosition(b.matrixWorld) : out.copy(n.pos).setY(n.pos.y + (name === 'head' ? 1.62 : 1.25)); };
	// where the tank of a car is: over the rear wheel, on the side he sees
	function tank(k, out) { const s = sin(k.a), q = cos(k.a), cx = camera.position.x - k.pos.x, cz = camera.position.z - k.pos.z, side = cx * q - cz * s > 0 ? 1 : -1, x = k.V.W * .47 * side, z = -k.V.L * .3; return out.set(k.pos.x + x * q + z * s, k.pos.y + k.V.H * .5, k.pos.z - x * s + z * q); }
	function choose() { // who gets marks, a few times a second
		const dir = camera.getWorldDirection(new V3()), cp = camera.position, L = [];
		const add = (n, kind, at, foe) => { v.copy(at).sub(cp); const l = v.length(); if (l > FAR || l < .5) return; const a = v.dot(dir) / l; if (a < (foe ? .5 : .985)) return; L.push({ n, kind, s: (foe ? 0 : 1) + (1 - a) * 6 + l / 120, l }); };
		const at = new V3();
		for (const n of npcs) if (!n.dead && !n.down && !n.captive && n.model.visible && !n.bike) add(n, 'man', at.copy(n.pos).setY(n.pos.y + 1.2), !!n.squad || n.hostile > 0 || !!n.mob || !!n.boss);
		for (const k of cars) if (!k.wrecked && k !== c.player().car && k.obj.visible && !k.V.light && !k.V.dev && !k.fly) add(k, 'car', tank(k, at), !!(k.police && k.siren));
		L.sort((a, b) => a.s - b.s); list = []; let m = 0, by = 0;
		for (const e of L) { if (m >= MARKS) break; if (e.s >= 1 && ++by > 2) continue; for (const part of e.kind === 'man' ? ['head', 'heart'] : ['tank']) { const p = spot(e.n, part, new V3()); o.copy(cp); d.copy(p).sub(cp); const l = d.length(); d.multiplyScalar(1 / l); if (c.ray(o, d, l) >= l - .35 && m < MARKS) { list.push({ n: e.n, part }); m++; } } }
	}
	const spot = (n, part, out) => part === 'tank' ? tank(n, out) : part === 'head' ? bone(n, 5, 'head', out) : bone(n, 3, 'neck', out).lerp(part === 'heart' ? _n.copy(n.pos).setY(out.y - .3) : out, part === 'heart' ? .35 : 0), _n = new V3();
	function build() {
		lay = document.createElement('div'); lay.id = 'weak'; c.$('hud').append(lay); for (let i = 0; i < MARKS; i++) { const el = document.createElement('i'); lay.append(el); pool.push({ el, on: false }); }
		lay.insertAdjacentHTML('beforeend', '<svg id="focusRing" viewBox="0 0 64 64"><circle cx="32" cy="32" r="28"/><circle cx="32" cy="32" r="28" pathLength="100"/></svg>'); ring = lay.querySelector('svg'); arc = ring.lastChild;
	}
	// every frame, once the camera stands: dt real seconds, W and H of the picture
	function draw(dt, W, H) {
		if (!F) return; if (!lay) build(); if (!ring.on) { ring.on = true; ring.classList.add('on'); } const g = round(gauge / GAUGE * 100); if (g !== shownG) { shownG = g; arc.style.strokeDasharray = `${g} 100`; }
		if ((lookT -= dt) <= 0) { lookT = .16; choose(); } camera.updateMatrixWorld(); let was = aimed?.n, wp = aimed?.part; aimed = null; let bd = 1e9, bi = -1; const k = H / 2 / Math.tan(camera.fov * PI / 360);
		for (let i = 0; i < MARKS; i++) {
			const e = pool[i], m = list[i]; let ok = !!m && !m.n.dead; if (ok) { spot(m.n, m.part, v); const l = v.distanceTo(camera.position); v.project(camera); ok = v.z < 1 && abs(v.x) < 1 && abs(v.y) < 1; if (ok) { const x = v.x * W / 2, y = -v.y * H / 2, s = clamp((m.part === 'tank' ? .34 : m.part === 'head' ? .26 : .2) * k / l / 20, .32, 2.2); e.el.style.transform = `translate(${(x + W / 2).toFixed(1)}px,${(y + H / 2).toFixed(1)}px) translate(-50%,-50%) scale(${s.toFixed(2)})`; const q = hypot(x, y); if (q < max(9, 11 * s) && q < bd) { bd = q; bi = i; } } }
			e.cls = ok ? 'on ' + m.part : '';
		}
		if (bi >= 0) { aimed = list[bi]; pool[bi].cls += ' aim'; if (aimed.n !== was || aimed.part !== wp) { c.tone(1180, .035, 'sine', .05); c.vibrate(5); } }
		for (const e of pool) { if (e.now !== e.cls) { e.now = e.cls; e.el.className = e.cls; } e.on = !!e.cls; }
	}
	// a shot of his met somebody: how much harder it counts, 1 when it is nothing special
	function weak(h) {
		if (!F) return 1; if (h.kind === 'npc' && h.npc && !h.npc.foe) { const z = h.zone; if (z === 'head') return HARD; if (z === 'torso' && h.point && h.point.distanceTo(spot(h.npc, 'heart', v)) < .24) return HARD; return 1; }
		if (h.kind === 'car' && h.car && h.point && h.point.distanceTo(tank(h.car, v)) < .5) return TANK; return 1;
	}
	const reward = k => { if (F) gauge = min(GAUGE, gauge + k); };

	// ---------------------------------------------------------------- what the screen offers
	function look(dt) { // a few times a second: is there a wall, is there a fight
		if ((nearT -= dt) > 0) return; nearT = .25; const p = c.player(); if (!c.free() || C || R || !p.onGround || p.swim) { near = null; return; }
		if (npcs.some(n => n.squad && !n.dead && abs(n.pos.x - p.pos.x) < 60 && abs(n.pos.z - p.pos.z) < 60) || game.wanted) fightT = game.time;
		near = game.time - min(game.time, max(fightT, did, lastHurt)) < 12 || mouse.right && gun() ? find(p, sin(p.camYaw), cos(p.camYaw)) : null;
	}
	function hint() {
		if (S.coverN > 6) return ''; if (C && !C.want) return S.coverN > 3 ? '' : `<kbd>우클릭</kbd> 내밀고 쏘기 · <kbd>SPACE</kbd> ${C.low ? '넘기' : '구르기'} · <kbd>X</kbd> 나오기`; return near && !C ? '<kbd>X</kbd> 벽 뒤에 숨기' : '';
	}
	// after the pose: how low he is and the roll. p.crouch is only touched while there is something to do
	function body(p, dt) {
		const want = R ? 1 : on() ? (C.out > .3 || C.at ? 0 : C.low ? 1 : .12) : 0; if (want || low) { low += (want - low) * (1 - exp(-(want > low ? 13 : 16) * dt)); if (abs(low - want) < .02) low = want; p.crouch = max(low, c.crouching() ? 1 : 0); }
		dip += ((R ? .45 * sin(PI * rolled()) + .15 : hidden() && C.low ? .55 : 0) - dip) * (1 - exp(-11 * dt));
		const s = on() && !C.low && C.into !== false ? (-cos(p.camYaw) * C.nz + sin(p.camYaw) * -C.nx) * C.side > 0 ? 1 : -1 : 1; shoulder += (s - shoulder) * (1 - exp(-8 * dt));
	}
	return {
		step, body, saves, draw, tick, toggle, weak, reward, leave, look, hint, find, tumble: m => tumble(m, R ? spin(rolled()) : 0),
		shot() { did = game.time; }, // he fired
		hold() { if (R) return true; if (!on()) return false; hotT = .6; return C.out < .9; }, // the trigger is pulled: not before he is out
		get on() { return on(); }, get out() { return on() && C.out > .35; }, get hot() { return hotT > 0 && on(); }, get hidden() { return hidden() && C.low; }, get yaw() { return on() && !C.want ? C.yaw : null; }, get rolling() { return !!R; }, get rollYaw() { return R.yaw; },
		get dip() { return dip; }, get shoulder() { return shoulder; }, get lean() { return R ? sin(PI * rolled()) * .22 : 0; }, get focusing() { return !!F; }, get steady() { return F ? .25 : 1; }, get gauge() { return gauge / GAUGE; }, get list() { return list; }, get aimed() { return aimed; }, get state() { return C; },
		get canCover() { return on() || !!near; }, get canRoll() { return restT <= 0 && !R && ready(c.player(), true) && !(C && C.low && !mouse.right); }, get canFocus() { return !!F || armed() && gauge >= NEED; },
		// others online: cv how low he is, ro the roll
		net: () => ({ cv: !R && low > .05 ? round(low * 10) / 10 : undefined, ro: R ? 1 : undefined }),
	};
}
// another player's body: what goes into the pose, and the roll after it
export function remote(r, m, dt) {
	r.cv = (r.cv || 0) + ((m.ro ? 1 : clamp(+m.cv || 0, 0, 1)) - (r.cv || 0)) * (1 - exp(-12 * dt)); if (r.cv < .02) r.cv = 0;
	if (m.ro && !r.roT && !r.roHeld) r.roT = .001; r.roHeld = !!m.ro; if (r.roT) { r.roT += dt; if (r.roT >= ROLL) r.roT = 0; }
	return r.cv ? { crouch: r.cv } : null;
}
export const remoteRoll = r => tumble(r.model, r.roT ? spin(r.roT / ROLL) : 0);
