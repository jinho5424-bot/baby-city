// Races against three other drivers: up the mountain road, down it again, and two laps of the circuit.
// The others are real cars; drive() below only works their pedals and wheel. Their V is set so that they pull and brake
// about as hard as the player's rental car does on its tyres (drive.js).
import { did } from './daily.js';
import * as THREE from 'three';
import { world } from './world.js';
import { VEHICLES } from './models.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = 3;
const PRIZE = [40000, 20000, 10000, 4000], RECORD = 15000;
const RIVALS = [['hatch', '#d8301e', '번개'], ['sport', '#2f6ad8', '치타'], ['hatch', '#e8b82a', '불곰']];
const RENTAL = { ...VEHICLES.hatch, name: '레이스 해치백', speed: 58, acc: 14, grip: 8, drive: 'A', off: .2, noSale: true, price: 0 }; // the town's hatchback with a race engine and four driven wheels

export function createRally(c) {
	const { S, game, cars } = c; let R = null, gate = null; const list = {};
	// a course is a row of points STEP metres apart, with how fast each can be taken
	function course(id) {
		if (list[id]) return list[id];
		let raw, loop = false, laps = 1, name, half = 4;
		if (id === 'circuit') { raw = world.circuit.path; loop = true; laps = 2; name = '응애 서킷'; half = 6; const [sx, sz] = world.circuit.start; let k = 0, bd = 1e9; raw.forEach((p, i) => { const d = Math.hypot(p[0] - sx, p[1] - sz); if (d < bd) { bd = d; k = i; } }); raw = [...raw.slice(k), ...raw.slice(0, k)]; }
		else { raw = world.mountainRoad.map(p => [p[0], p[1]]).slice(1); name = id === 'up' ? '응애산 오르막' : '응애산 내리막'; if (id === 'down') raw.reverse(); }
		const cv = new THREE.CatmullRomCurve3(raw.map(p => new THREE.Vector3(p[0], 0, p[1])), loop, 'centripetal'); cv.arcLengthDivisions = raw.length * 12; const len = cv.getLength(), n = Math.round(len / STEP), P = cv.getSpacedPoints(n).map(p => [p.x, p.z]); if (loop) P.pop();
		const N = P.length, g = i => loop ? P[(i + N) % N] : P[clamp(i, 0, N - 1)], V = new Float32Array(N);
		for (let i = 0; i < N; i++) { const a = g(i - 3), b = g(i), d = g(i + 3), k = Math.abs(wrapA(Math.atan2(d[0] - b[0], d[1] - b[1]) - Math.atan2(b[0] - a[0], b[1] - a[1]))) / (3 * STEP); V[i] = Math.min(46, Math.sqrt((loop ? 13 : 10) / Math.max(k, 1e-3))); }
		for (let r = 0; r < 2; r++) for (let i = N - 1; i >= 0; i--) { const q = loop ? V[(i + 1) % N] : V[Math.min(N - 1, i + 1)]; V[i] = Math.min(V[i], Math.sqrt(q * q + 2 * 9 * STEP)); }
		return list[id] = { id, name, P, V, N, g, loop, laps, half, total: loop ? N * laps : N - 6, dir: i => { const a = g(i), b = g(i + 1), z = g(i - 1), q = i >= N - 1 && !loop ? [z, a] : [a, b]; return Math.atan2(q[1][0] - q[0][0], q[1][1] - q[0][1]); } };
	}
	// how far along the course somebody is; looks only near the last known place, because the mountain road passes above itself
	function follow(o, x, z, C, wide = 14) {
		let b = o.i, bd = 1e9; for (let k = -6; k <= wide; k++) { const i = o.i + k; if (!C.loop && (i < 0 || i >= C.N)) continue; const p = C.g(((i % C.N) + C.N) % C.N), d = Math.hypot(p[0] - x, p[1] - z); if (d < bd) { bd = d; b = i; } }
		o.off = bd; if (bd < C.half + 9) o.i = b;
	}
	const put = (car, C, i, side) => { const k = ((i % C.N) + C.N) % C.N, [x, z] = C.g(k), a = C.dir(k); car.pos.set(x - Math.cos(a) * side, 0, z + Math.sin(a) * side); car.pos.y = c.groundY(car.pos.x, car.pos.z); car.a = a; car.vel.set(0, 0); car.vf = 0; car.steerA = car.steer = car.yawV = 0; car.drift = 0; car.tilt = 0; car.sync(); };

	function drive(o, dt) {
		const C = R.C, k = o.car, x = k.pos.x, z = k.pos.z; k.health = 100; follow(o, x, z, C);
		if (R.t < 0) { k.throttle = 0; k.vel.set(0, 0); k.vf = 0; k.hand = true; return; } k.hand = false;
		const v = Math.max(0, k.vf), i = o.i, at = j => C.loop ? ((j % C.N) + C.N) % C.N : clamp(j, 0, C.N - 1), q = at(i + 2 + Math.round((4 + v * .42) / STEP)), a = C.dir(q), p = C.g(q);
		let side = o.side; for (const w of cars) if (w !== k) { const dx = w.pos.x - x, dz = w.pos.z - z, f = dx * Math.sin(k.a) + dz * Math.cos(k.a); if (f > 0 && f < 12 && Math.hypot(dx, dz) < 13) side = (-(dx * Math.cos(k.a)) + dz * Math.sin(k.a)) > 0 ? -C.half * .5 : C.half * .5; } // somebody ahead: take the other half of the road
		o.now = (o.now ?? side) + clamp(side - (o.now ?? side), -dt * 3, dt * 3);
		const diff = wrapA(Math.atan2(p[0] - Math.cos(a) * o.now - x, p[1] + Math.sin(a) * o.now - z) - k.a);
		k.steer = clamp(-diff * 2.6, -1, 1); const lead = (o.i - R.me.i) * STEP, tie = clamp(1 - lead / 420, .8, 1.14); let goal = Math.min(C.V[at(i + 1)], C.V[at(i + 3)]) * o.skill * tie; goal *= Math.sqrt(c.wet()); if (Math.abs(diff) > .5) goal = Math.min(goal, 9); if (o.i >= C.total) goal = C.loop ? 14 : 0;
		k.throttle = clamp((goal - k.vf) * .5, -1, 1); k.ai.queue = false;
		o.stuck = R.t > 1 && v < 1.5 && o.i < C.total ? (o.stuck || 0) + dt : 0; if (o.stuck > 2 || o.off > C.half + 5) { o.stuck = 0; put(k, C, o.i, o.side * .5); k.vel.set(Math.sin(k.a) * 6, Math.cos(k.a) * 6); }
		if (o.i >= C.total && o.end == null) { o.end = R.t; R.done++; }
	}
	function begin(id) {
		const why = c.blocked(); if (why) { c.toast(why); return; } const p = c.player(), C = course(id); let car = p.car;
		if (car && (car.V.light || car.police || car.taxi)) { c.toast('이 차로는 레이스에 나갈 수 없어요'); return; }
		if (!car) { car = new c.Car('hatch', '#f2f2f0', p.pos.x, p.pos.z, 0, {}); car.V = { ...RENTAL }; car.oneOff = true; c.board(car); c.toast('경주차를 빌려드려요!'); }
		car.ap = null; car.gear = 'D'; car.health = Math.max(car.health, 100); car.wrecked = false; car.racing = true; const base = C.loop ? 0 : 12, w = C.half * .45;
		R = { C, car, h0: car.health, t: -3.6, me: { i: base }, foes: [], done: 0, beep: 4 }; put(car, C, base, -w);
		for (const o of cars.slice()) if (o !== car && !o.owned && !o.modeCar && Math.hypot(o.pos.x - car.pos.x, o.pos.z - car.pos.z) < 45) { if (o.ai?.mode === 'traffic') c.spawnTraffic(o, true); else if (o.oneOff) o.remove(); }
		RIVALS.forEach(([type, col, name], k) => { const o = { name, skill: [.94, .87, .8][k], side: (k % 2 ? -1 : 1) * w * .8 }, i = base + [0, 3, 3][k], f = new c.Car(type, col, 0, 0, 0, { ai: { mode: 'racer' }, driver: 'npc' }); f.V = { ...f.V, speed: 62, acc: 11, grip: 9, brake: 17 }; f.modeCar = f.racing = true; f.ai.drive = dt => R && drive(o, dt); o.car = f; o.i = i; put(f, C, i, k === 0 ? w : k === 1 ? -w : w); R.foes.push(o); });
		c.snap(); c.toast(`🏁 ${C.name} · 상대 3명${C.loop ? ` · ${C.laps}바퀴` : ''}`);
	}
	function clean() { const r = R; R = null; if (r) { r.car.racing = false; if (!r.car.wrecked) { r.car.health = Math.max(r.car.health, r.h0); r.car.damage = 100 - r.car.health; } } if (gate) gate.visible = false; if (r) for (const o of r.foes) o.car.remove(); }
	const place = () => 1 + R.foes.filter(o => o.end != null || o.i > R.me.i).length;
	function finish() {
		const C = R.C, t = Math.round(R.t * 100) / 100, n = 1 + R.foes.filter(o => o.end != null).length, best = (S.rally ||= {})[C.id], rec = best == null || t < best, pay = PRIZE[n - 1] + (rec && best != null ? RECORD : 0); if (rec) S.rally[C.id] = t; if (n === 1) S.rallyWins = (S.rallyWins || 0) + 1;
		S.cash += pay; did('rally'); if (n === 1) did('podium'); c.toast(`${['🥇', '🥈', '🥉', '🏁'][n - 1]} ${n}등 · ${clock(t)} · 상금 ${c.fmt(pay)}${rec ? ' · 최고 기록!' : ''}`); c.sfx(n === 1 ? 1320 : 880); c.save(); clean();
	}
	const clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;
	function mark(C) { // an arch of light over the road ahead
		if (!gate) { gate = new THREE.Mesh(new THREE.TorusGeometry(1, .035, 8, 32, Math.PI), new THREE.MeshBasicMaterial({ color: 0x4adfff, transparent: true, opacity: .75, fog: false })); c.scene.add(gate); }
		const G = 30, k = Math.min(C.total, (Math.floor(R.me.i / G) + 1) * G), i = C.loop ? k % C.N : Math.min(k, C.N - 1), [x, z] = C.g(i); gate.visible = true; gate.material.color.setHex(k >= C.total ? 0xffd23a : 0x4adfff); gate.position.set(x, c.groundY(x, z), z); gate.rotation.y = C.dir(i); gate.scale.set(C.half + 1, C.half + 1, C.half + 1); R.gate = { x, z };
	}
	function update(dt) {
		if (!R) return ''; const p = c.player(), C = R.C, car = R.car, k0 = R.t; if (p.dead || car.wrecked) { clean(); c.toast('레이스 실패'); return ''; } if (p.car !== car) { clean(); c.toast('차에서 내려서 레이스가 끝났어요'); return ''; }
		R.t += dt; if (R.t < 0) { car.vel.set(0, 0); car.vf = 0; const n = Math.ceil(-R.t); if (n < R.beep && n <= 3) { R.beep = n; c.tone(520, .16, 'sine', .1); } mark(C); return `🏁 ${n > 3 ? '준비' : n}`; }
		if (k0 < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발!'); }
		follow(R.me, car.pos.x, car.pos.z, C, 14 + Math.ceil(Math.abs(car.vf) * dt / STEP * 1.5)); mark(C); if (R.me.i >= C.total) { finish(); return ''; }
		if (R.done === 3 && R.t > 20) R.late = (R.late || 45) - dt; if (R.late < 0) { clean(); c.toast('시간이 너무 오래 걸려서 레이스가 끝났어요'); return ''; }
		if (R.me.off > C.half + 6) R.lost = (R.lost || 0) + dt; else R.lost = 0; if (c.pressed.has('r') || R.lost > 6) { R.lost = 0; put(car, C, R.me.i, 0); c.snap(); }
		return `🏁 ${place()}등 · ${clock(R.t)} · ${C.loop ? `${Math.min(C.laps, 1 + Math.floor(R.me.i / C.N))}/${C.laps}바퀴` : `${Math.round(R.me.i / C.total * 100)}%`}`;
	}
	const starts = () => { const T = world.mountainRoad, top = T.at(-1), [sx, sz] = world.circuit.start; return [{ id: 'up', x: 1030, z: 421, name: '응애산 오르막 레이스' }, { id: 'down', x: top[0], z: top[1], name: '응애산 내리막 레이스' }, { id: 'circuit', x: sx + 3, z: sz, name: '응애 서킷 레이스' }]; };
	return {
		update, starts, get on() { return !!R; }, stop: clean, record: id => S.rally?.[id] == null ? '' : clock(S.rally[id]),
		prompt() {
			if (R) return R.t > 2 && (R.me.off > R.C.half || Math.abs(R.car.vf) < 3) ? '<kbd>R</kbd> 길로 돌아가기' : ''; const p = c.player(), q = p.car ? p.car.pos : p.pos, s = starts().find(s => Math.hypot(s.x - q.x, s.z - q.z) < (p.car ? 8 : 4)); if (!s || p.car && Math.abs(p.car.vf) > 9) return '';
			if (c.pressed.has('r')) { begin(s.id); return ''; } const b = S.rally?.[s.id]; return `<kbd>R</kbd> ${s.name}${b == null ? '' : ` · 최고 ${clock(b)}`}${p.car ? '' : ' · 차가 없으면 빌려줘요'}`;
		},
		icons: () => R ? [{ ...R.gate, col: '#4adfff', label: '다음 지점', r: 7 }, ...R.foes.map(o => ({ x: o.car.pos.x, z: o.car.pos.z, col: o.car.color, label: o.name, r: 6, near: true }))] : [],
		get state() { return R; }, begin, course,
	};
}
