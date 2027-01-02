// Small things one does in a street, and what a body shows when it is short of sleep or has been drinking.
//  - lean with the back against a wall, sit on a railing, a low wall, a bench: F after standing still next to one for a moment. R changes the
//    pose, walking or F gets up. The offer only comes when nothing else is to be done there (interactions() in main.js asks here last).
//  - slide over the bonnet of a car that stands still: SPACE while running at its side.
//  - weary(): { tired, drunk }, 0-1 each. tired follows S.energy, drunk is S.drunk: drinks raise it, time, sleep and a remedy take it away.
// The poses are in motion.js (s.rest, s.tired, s.drunk), the eyelids and the yawn in face.js, red cheeks and dark rings in looks.js (uMood).
// Nothing is drawn or loaded for any of this, so it costs no memory.
import * as THREE from 'three';
import * as HB from './hitbox.js';
import * as HS from './shapes.js';
import { solidsNear } from './world.js';

const V3 = THREE.Vector3, { sin, cos, abs, min, max, hypot, atan2, PI, exp, round } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a)), ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
const REACH = .95, LOW = .36, HIGH = 1.25, BACK = .3; // metres: how near it must be, seats from .. to, how far his middle stays from a wall he leans on
const WAIT = .7; // seconds of standing still before it is offered
const REST = { lean: [.15, 50], sit: [.35, 60] }; // tiredness that goes away per second, and up to where (sleep and coffee do the rest)
const SOBER = 1 / 360, FULL = .92; // drunkenness that goes away per second; more than this and he takes no more
const HOOD = { fast: 3.4, top: 1.14, low: .45, seat: .4 }; // how fast he must run, how high and how low the metal may be, how far his feet hang below it (motion.js puts the hips .1 above)
const NOT = /bush|bin|recycle|mailbox|goods|stall|cart|planter|ptable|picnic|drum/; // nobody sits on these
export const POSES = [3, 3]; // how many ways to lean, to sit

// c: { S, game, cars, player(), pressed, mouse, sneak(), cover(), ray: raySolids, floorY(x, z, y), groundY, free(): on his feet with nothing else going on, room(): inside a building, toast, save, noise, thud, vibrate(ms), honk(car), show(p): draws his body after the pose, trip(), gameSpeed() }
export function createStreet(c) {
	const { S, game, cars, pressed, mouse } = c, o = new V3(), d = new V3(); let A = null, R = null, last = -9, still = 0, lookT = 0, offer = null, ix = 0, iz = 0, hintT = 0;
	const ray = (x, y, z, dx, dz, far) => { o.set(x, y, z); d.set(dx, 0, dz); return c.ray(o, d, far); };

	// ---------------------------------------------------------------- a place to rest
	// the edge in direction (dx, dz) at height y, its true direction out of two looks beside each other; null: a post, a corner, nothing
	function edge(p, dx, dz, y) {
		const tx = dz, tz = -dx, w = .16, a = ray(p.x + tx * w, y, p.z + tz * w, dx, dz, REACH + .5), b = ray(p.x - tx * w, y, p.z - tz * w, dx, dz, REACH + .5); if (max(a, b) > REACH + .35 || abs(a - b) > .33) return null;
		const ex = tx * 2 * w + dx * (a - b), ez = tz * 2 * w + dz * (a - b), l = hypot(ex, ez), nx = -ez / l, nz = ex / l, s = nx * dx + nz * dz > 0 ? -1 : 1, t = ray(p.x, y, p.z, -nx * s, -nz * s, REACH + .1); return t > REACH ? null : { nx: nx * s, nz: nz * s, t };
	}
	// the park benches: a model with air in it, no edge for a ray to find. Its own matrix says where its front is, a few looks from above how high and how deep the seat of today's model is
	const seats = new Map(); let seen = null;
	function seat(m, i) {
		if (seen !== HS._debug.copies) { seen = HS._debug.copies; seats.clear(); } // the downloaded benches have come
		const key = m[i + 12] + ',' + m[i + 14]; let q = seats.get(key); if (q !== undefined) return q; const fx = m[i + 8], fz = m[i + 10], y = m[i + 13], down = f => { const r = HS.rayDrawn(o.set(m[i + 12] + fx * f, y + 1.9, m[i + 14] + fz * f), d.set(0, -1, 0), 1.85); return r ? 1.9 - r.t : 0; };
		const h = down(.06); q = null; if (h > .3 && h < 1) { let f = .1; while (f < .6 && abs(down(f + .03) - h) < .05) f += .03; q = { h, f }; } seats.set(key, q); return q;
	}
	function bench(p) {
		for (const s of solidsNear(p.pos.x, p.pos.z, 2)) for (const [key, m, i] of s.src || []) { if (key !== 'bench') continue;
			const fx = m[i + 8], fz = m[i + 10], X = p.pos.x - m[i + 12], Z = p.pos.z - m[i + 14], out = X * fx + Z * fz, l = clamp(X * fz - Z * fx, -.55, .55), side = abs(X * fz - Z * fx); if (out < .1 || out > 1.25 || side > 1.25 || abs(m[i + 13] - p.pos.y) > .2) continue;
			const q = seat(m, i); if (q) return { k: 1, h: m[i + 13] + q.h - p.pos.y, b: clamp(q.f - .1, .05, .17), t: .5, nx: fx, nz: fz, px: m[i + 12] + fx * q.f + fz * l, pz: m[i + 14] + fz * q.f - fx * l };
		}
		return null;
	}
	function find(p) {
		const B = bench(p); if (B) return B;
		const at = p.pos, top = (x, z) => c.floorY(x, z, at.y + 1.3) - at.y; let best = null, bs = 9;
		for (let i = 0; i < 12; i++) {
			const a = p.yaw + i * PI / 6, dx = sin(a), dz = cos(a), t0 = ray(at.x, at.y + .42, at.z, dx, dz, REACH), t1 = ray(at.x, at.y + .74, at.z, dx, dz, REACH), t = min(t0, t1); if (t >= REACH - .01) continue;
			const h = max(top(at.x + dx * (t + .06), at.z + dz * (t + .06)), top(at.x + dx * (t + .16), at.z + dz * (t + .16))), score = t + abs(wrap(a - p.yaw)) * .04; let q = null;
			if (h >= LOW && h <= HIGH) { // something to sit on, with room for the back
				if (score - .3 > bs || !(q = edge(at, dx, dz, at.y + h - .07) || edge(at, dx, dz, at.y + h * .5))) continue;
				const sx = at.x - q.nx * (q.t + .08), sz = at.z - q.nz * (q.t + .08); if (solidsNear(sx, sz, .1).some(s => sx > s.x0 - .1 && sx < s.x1 + .1 && sz > s.z0 - .1 && sz < s.z1 + .1 && (s.hedge || s.src?.some(m => NOT.test(m[0]))))) continue;
				const on = HS.rayDrawn(o.set(sx, at.y + h + .5, sz), d.set(0, -1, 0), .8); if (on && abs(on.t - .5) > .14) continue; // something lies on it, like the fruit of a stall
				if (ray(at.x, at.y + h + .45, at.z, -q.nx, -q.nz, q.t + .26) < q.t + .24) continue; let deep = .02; while (deep < .34 && abs(top(at.x - q.nx * (q.t + deep + .2 + .04), at.z - q.nz * (q.t + deep + .2 + .04)) - h) < .1) deep += .04; // floorY feels 20 cm round
				q = { ...q, k: 1, h, b: clamp(deep / 2 + .02, .05, .17) }; if (score - .3 < bs) { bs = score - .3; best = q; }
			} else if (t1 < REACH - .01 && score < bs && ray(at.x, at.y + 1.45, at.z, dx, dz, REACH + .1) < t1 + .14 && (q = edge(at, dx, dz, at.y + 1.3))) { bs = score; best = { ...q, k: 0, h: 0, b: 0 }; }
		}
		if (best && abs(c.floorY(at.x + best.nx * .3, at.z + best.nz * .3, at.y + .3) - at.y) > .2) return null; // no firm ground for the feet
		return best;
	}
	const ready = p => c.free() && p.onGround && !p.swim && !game.wanted && !c.room() && !(game.legHurtT > 0) && !mouse.right;
	function prompt(dt) { // asked last of all, a few times a second it looks round
		const p = c.player(); if (!ready(p) || p.k > .12 || p.gest) { still = 0; offer = null; return ''; } if ((still += dt) < WAIT) return '';
		if ((lookT -= dt) <= 0 || !offer || hypot(p.pos.x - ix, p.pos.z - iz) > .1) { if (lookT <= 0) { lookT = .5; ix = p.pos.x; iz = p.pos.z; offer = find(p); } else if (hypot(p.pos.x - ix, p.pos.z - iz) > .1) offer = null; }
		if (!offer) return ''; if (pressed.has('f')) { pressed.delete('f'); start(offer); return ''; } return `<kbd>F</kbd> ${offer.k ? '앉기' : '기대기'}`;
	}
	function start(q) {
		const p = c.player(), off = q.k ? 0 : BACK - q.t, x = q.px ?? (q.k ? p.pos.x - q.nx * q.t : p.pos.x + q.nx * off), z = q.pz ?? (q.k ? p.pos.z - q.nz * q.t : p.pos.z + q.nz * off); c.cover().leave(); c.sneak().low = false;
		A = { ...q, x, z, y: p.pos.y, x0: p.pos.x, z0: p.pos.z, yaw: atan2(q.nx, q.nz), v: (S.restV ||= [0, 0])[q.k] % POSES[q.k], t: 0, hp: S.health, got: 0 }; last = game.time; offer = null; still = 0; if (q.k) setTimeout(() => A && c.thud(.16), 420); c.noise(.1, 'lowpass', 600, .7, .1); c.vibrate(8);
	}
	function stop(push = true) { const a = A, p = c.player(); A = null; still = -1; if (!a) return; if (push) { const k = a.k ? .36 : BACK + .06 - .3, x = a.x + a.nx * max(0, k), z = a.z + a.nz * max(0, k); p.pos.x = x; p.pos.z = z; } p.vel.set(0, 0, 0); c.noise(.08, 'lowpass', 500, .7, .08); }
	function body(p, rest) {
		p.vel.set(0, 0, 0); p.onGround = true; p.k = p.run = p.aim = p.raise = p.crouch = p.punch = 0; for (const t in p.guns) p.guns[t].visible = false;
		const fp = S.view === 'first'; p.pose({ rest, look: fp ? undefined : p.camYaw, pitch: p.camPitch, fp: false }); c.show(p);
	}
	// moves him while he rests or slides; true: the ordinary walking has to wait. go: the keys or the stick want him to walk
	function hold(dt, go) {
		const p = c.player(); if ((A || R) && game.time - last > .3) { A = null; R = null; } last = game.time;
		if (R) return slide(p, dt); if (!A) return false; const a = A; a.t += dt;
		const g = p.gest && game.time - p.gest.at < 8 && /dance|bow|money/.test(p.gest.id);
		if (p.dead || p.fall > 0 || !c.free() || S.health < a.hp - .5 || c.sneak().low) { stop(!p.dead); return false; }
		if (a.t > .35 && (go || g || pressed.has('f') || pressed.has(' ') || mouse.right || mouse.left)) { pressed.delete('f'); pressed.delete(' '); stop(); return false; }
		if (pressed.has('r')) { pressed.delete('r'); a.v = (a.v + 1) % POSES[a.k]; S.restV[a.k] = a.v; c.noise(.06, 'lowpass', 500, .7, .07); }
		a.hp = S.health; const k = ease(a.t / .5); p.pos.set(a.x0 + (a.x - a.x0) * k, a.y, a.z0 + (a.z - a.z0) * k); p.yaw += wrap(a.yaw - p.yaw) * (1 - exp(-11 * dt));
		const [rate, upTo] = a.k ? REST.sit : REST.lean, E = S.energy ?? 100; if (E < upTo) S.energy = min(upTo, E + rate * dt);
		body(p, { k: a.k, h: a.h, v: a.v, b: a.b }); return true;
	}

	// ---------------------------------------------------------------- over the bonnet
	// SPACE while running: (wx, wz) where he runs, v how fast. true: he slides
	function jump(p, wx, wz, v) {
		if (v < HOOD.fast || !c.free() || game.legHurtT > 0) return false; const l = hypot(wx, wz); if (l < .1) return false; const dx = wx / l, dz = wz / l;
		for (const k of cars) {
			if (k === p.car || k.V.bike || k.V.light || k.fly || k.wrecked || k.burn > 0 || abs(k.pos.x - p.pos.x) > 6 || abs(k.pos.z - p.pos.z) > 6 || abs(k.pos.y - p.pos.y) > .6 || hypot(k.vel.x, k.vel.y) > 1.2) continue;
			const s = sin(k.a), q = cos(k.a), X = p.pos.x - k.pos.x, Z = p.pos.z - k.pos.z, lx = X * q - Z * s, lz = X * s + Z * q, across = dx * q - dz * s, along = dx * s + dz * q, W = k.V.W / 2, sg = across > 0 ? 1 : -1;
			if (abs(across) < .62 || lx * sg > -W + .25 || abs(lx) > W + 1.35) continue; const world = (x, z) => [k.pos.x + x * q + z * s, k.pos.z - x * s + z * q], mid = lz + along / abs(across) * abs(lx) * .8;
			for (const off of [0, .25, -.25, .5, -.5, .75, -.75]) {
				const z1 = mid + off; let hi = 0, lo = 9; for (const u of [-.8, -.4, 0, .4, .8]) for (const e of [-.2, 0, .2]) { const t = HS.carTop(k, ...world(u * W, z1 + e)); hi = max(hi, t); lo = min(lo, t); } if (hi > HOOD.top || lo < HOOD.low) continue;
				const [ex, ez] = world(sg * (W + .62), z1), y1 = c.floorY(ex, ez, p.pos.y + .4); if (abs(y1 - p.pos.y) > .5) continue; const [bx, bz] = world(sg * W, z1), ux = (ex - bx) / .62, uz = (ez - bz) / .62; if (ray(bx, k.pos.y + .55, bz, ux, uz, .95) < .93 || ray(bx, k.pos.y + 1.3, bz, ux, uz, .95) < .93) continue;
				if (cars.some(n => n !== k && abs(n.pos.x - ex) < 6 && abs(n.pos.z - ez) < 6 && abs(n.pos.y - k.pos.y) < 2 && HB.edgeDist(HS.carPoly(n), ex, ez).d < .34)) continue; // somebody parked right behind it
				c.cover().leave(); const far = abs(lx) + W + .62; R = { car: k, t: 0, len: far / clamp(v * .92, 4.2, 6.5), x0: lx, x1: sg * (W + .62), z0: lz, z1, sg, hi, y0: p.pos.y, W, v, hit: false, yaw: atan2(q * sg, -s * sg) }; last = game.time; c.noise(.1, 'lowpass', 500, .8, .1); return true;
			}
		}
		return false;
	}
	function slide(p, dt) {
		const r = R, k = r.car; r.t += dt / r.len; if (p.dead || p.fall > 0 || !cars.includes(k)) { R = null; return false; }
		const u = clamp(r.t, 0, 1), x = r.x0 + (r.x1 - r.x0) * u, z = r.z0 + (r.z1 - r.z0) * ease(u / .4), s = sin(k.a), q = cos(k.a), on = clamp((abs(r.x0) - r.W + .2) / (abs(r.x0) + abs(r.x1)), .12, .6), off = 1 - .62 / (abs(r.x0) + abs(r.x1)), top = k.pos.y + r.hi - HOOD.seat, ground = r.y0;
		p.pos.set(k.pos.x + x * q + z * s, ground + (top - ground) * ease(u / on) * (1 - ease((u - off + .04) / (1 - off))), k.pos.z - x * s + z * q); p.yaw += wrap(r.yaw - p.yaw) * (1 - exp(-16 * dt)); pressed.delete(' ');
		if (!r.hit && u > on) { r.hit = true; c.thud(.4); c.noise(r.len * (off - on) + .12, 'bandpass', 1150, 1.4, .13); c.vibrate(16); if (k.driver) { c.honk(k); } S.slides = (S.slides || 0) + 1; }
		const air = u > off; body(p, air ? null : { k: 2, h: 0, v: 0, b: 0 }); if (u < 1) return true;
		R = null; const e = r.v * .85; p.vel.set(sin(r.yaw) * e, 0, cos(r.yaw) * e); p.k = 1; p.run = 1; c.thud(.22); return true;
	}

	// ---------------------------------------------------------------- short of sleep, or drunk
	const tired = () => clamp((30 - (S.energy ?? 100)) / 25, 0, 1), drunk = () => S.drunk > .02 ? min(1, S.drunk) : 0; let time = 0, runT = 0;
	const wave = (a, b) => sin(time * a + b) * .6 + sin(time * a * .47 + b * 2.3) * .4;
	function update(dt, running) {
		time += dt; if (S.drunk > 0) { const was = S.drunk; S.drunk = max(0, was - dt * SOBER); if (was > .05 && S.drunk <= .05) c.toast('술이 깼어요'); } const k = drunk();
		if (k > .72 && running && !game.inside) { if ((runT += dt) > 2.5 + 3 * abs(wave(.31, 2))) { runT = 0; c.trip(); } } else runT = max(0, runT - dt);
	}
	function walk(w) { // where he wants to go is not quite where he goes
		const k = drunk(); if (k < .15 || !(w.x || w.z)) return; const a = wave(1.25, .4) * k * .75, x = w.x * cos(a) + w.z * sin(a); w.z = w.z * cos(a) - w.x * sin(a); w.x = x;
	}
	// a drink. n: how strong; false: he has had enough
	function drink(n) {
		if ((S.drunk || 0) > FULL) { c.toast('더는 못 마시겠어요 · 잠깐 쉬세요'); return false; }
		const was = S.drunk || 0; S.drunk = min(1, was + n); const k = S.drunk; if (k > .75 && was <= .75) c.toast('너무 많이 마셨어요 · 뛰면 넘어져요'); else if (k > .4 && was <= .4) c.toast('취했어요 · 걸음이 흔들려요'); return true;
	}

	// ---------------------------------------------------------------- others online: sk [what, height, pose, how far back], ws [tired, drunk] in tenths
	const now = () => R ? [2, 0, 0, 0] : A && game.time - last < .3 ? [A.k, round(A.h * 100) / 100, A.v, round(A.b * 100) / 100] : undefined;
	function net() { const t = round(tired() * 10), k = round(drunk() * 10); return { sk: now(), ws: t || k ? [t, k] : undefined }; }
	return {
		prompt, hold, jump, update, walk, drink, net, stop, find,
		sober(n) { S.drunk = max(0, (S.drunk || 0) - n); }, get tired() { return tired(); }, get drunk() { return drunk(); }, pose: () => ({ tired: tired(), drunk: drunk() }),
		slow: () => (1 - .15 * tired()) * (1 - .2 * drunk()), steer: () => { const k = drunk(); return k > .15 ? wave(1.1, 1) * k * .3 : 0; }, get shaky() { return 1 + drunk() * 1.5; }, get roll() { const k = drunk(); return k ? wave(.8, 0) * k * .07 : 0; },
		get on() { return (!!A || !!R) && game.time - last < .3; }, get sliding() { return !!R; }, get dip() { return !this.on ? 0 : R ? .42 : A.k ? clamp(1.64 - (A.h + .85), -.2, .5) * ease(A.t / .5) : .05; },
		holdPrompt: () => A ? '<kbd>F</kbd> 일어나기 · <kbd>R</kbd> 자세 바꾸기' : '', get state() { return A; },
	};
}
// another player's body: what goes into the pose
const num = (v, a, b) => { v = Number(v); return Number.isFinite(v) ? clamp(v, a, b) : a; };
export function remoteStreet(r, m) {
	const k = Array.isArray(m.sk) ? m.sk : null, w = Array.isArray(m.ws) ? m.ws : null; if (!k && !w) { r.rest = null; return null; }
	const out = {}; if (k) { const q = r.rest ||= {}; q.k = round(num(k[0], 0, 2)); q.h = num(k[1], 0, 1.3); q.v = round(num(k[2], 0, 2)); q.b = num(k[3], 0, .2); out.rest = q; } else r.rest = null;
	if (w) { out.tired = num(w[0], 0, 10) / 10; out.drunk = num(w[1], 0, 10) / 10; } return out;
}
