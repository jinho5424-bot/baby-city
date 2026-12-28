// Schools: their real names and grounds (assets/seoul/schools.bin, made by tools/seoul/schools.mjs) and the rules that hold there.
// No student is hurt at a school, nothing breaks, no crime or mission takes place. A guard at the gate sends strangers away; whoever
// goes in all the same has the police after him at once. Who tries to draw or fire a weapon there does not get a shot off: the guard
// shoots him first.
export const LEVEL = ['학교', '초등학교', '중학교', '고등학교', '대학교'];
export const list = []; // { name, k: index of LEVEL, x, z, rings: [Float32Array], x0, z0, x1, z1, r2 }
const CELL = 200, bins = new Map(), key = (i, j) => i * 4096 + j;
const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
function box(s) { s.x0 = s.z0 = 1e9; s.x1 = s.z1 = -1e9; for (const p of s.rings) for (let i = 0; i < p.length; i += 2) { s.x0 = Math.min(s.x0, p[i]); s.x1 = Math.max(s.x1, p[i]); s.z0 = Math.min(s.z0, p[i + 1]); s.z1 = Math.max(s.z1, p[i + 1]); } }
function enter(s) { box(s); for (let i = Math.floor((s.x0 - 80) / CELL); i <= Math.floor((s.x1 + 80) / CELL); i++) for (let j = Math.floor((s.z0 - 80) / CELL); j <= Math.floor((s.z1 + 80) / CELL); j++) { const k = key(i, j), b = bins.get(k); if (!b) bins.set(k, [s]); else if (!b.includes(s)) b.push(s); } }
export function read(bytes) {
	list.length = 0; bins.clear();
	for (const l of new TextDecoder().decode(bytes).split('\n')) { if (!l) continue; const [name, k, x, z, ...R] = l.split('|'), s = { name, k: +k, x: +x, z: +z, rings: R.map(r => { const v = r.split(' ').map(Number); let a = +x, b = +z; for (let i = 0; i < v.length; i += 2) { v[i] = a += v[i]; v[i + 1] = b += v[i + 1]; } return new Float32Array(v); }) }; list.push(s); if (s.rings.length) enter(s); }
}
const at_ = (x, z) => bins.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
export function schoolAt(x, z) { const L = at_(x, z); if (L) for (const s of L) if (x >= s.x0 && x <= s.x1 && z >= s.z0 && z <= s.z1 && s.rings.some(p => inside(p, x, z))) return s; return null; }
// the nearest point of the edge of its ground
export function edge(s, x, z) { let b = null, bd = 1e18; for (const p of s.rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const dx = p[i] - p[j], dz = p[i + 1] - p[j + 1], t = Math.max(0, Math.min(1, ((x - p[j]) * dx + (z - p[j + 1]) * dz) / (dx * dx + dz * dz || 1))), a = p[j] + dx * t, c = p[j + 1] + dz * t, d = (a - x) ** 2 + (c - z) ** 2; if (d < bd) { bd = d; b = { x: a, z: c }; } } if (b) b.d = Math.sqrt(bd); return b; }
export function schoolNear(x, z, r) { const here = schoolAt(x, z); if (here) return { s: here, d: 0 }; let best = null; for (const s of at_(x, z) || []) { if (x < s.x0 - r || x > s.x1 + r || z < s.z0 - r || z > s.z1 + r) continue; const e = edge(s, x, z); if (e && e.d < r && (!best || e.d < best.d)) best = { s, d: e.d }; } return best; }
// does this box touch the ground of a school?
export function touches(x0, z0, x1, z1) { for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j++) for (const s of bins.get(key(i, j)) || []) { if (x1 < s.x0 || x0 > s.x1 || z1 < s.z0 || z0 > s.z1) continue; const x = (x0 + x1) / 2, z = (z0 + z1) / 2; if (s.rings.some(p => inside(p, x, z) || inside(p, x0, z0) || inside(p, x1, z1) || inside(p, x0, z1) || inside(p, x1, z0))) return true; } return false; }
// school buildings outside the drawn grounds, and schools the map only knows as a point: the ground under such a building belongs to the nearest school
export function claim(b) {
	const x = (b.x0 + b.x1) / 2, z = (b.z0 + b.z1) / 2; if (schoolAt(x, z)) return; let s = schoolNear(x, z, 75)?.s, bd = 100; if (!s) for (const q of list) if (!q.rings.length || q.made) { const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; s = q; } }
	const k = b.x0 + ',' + b.z0; if (!s || s.made?.has(k)) return; (s.made ||= new Set()).add(k); s.rings.push(new Float32Array(b.p)); enter(s);
}

export function createSchoolRules(c) {
	// c: { game, npcs, S, player(), place(): where the player is with whatever he rides, height above the ground, toast, tone, addWanted, crimeOff(), stretches, newHuman, groundY, walkable, scene, say(n), weapons, arrest(name), online() }
	const { game } = c; let here = null, warned = null, warnT = 0, warnGap = 0, held = null, hold = 0, look = 0, guard = null, gate = null, shout = 0, told = 0;
	const low = q => q.up < 60;
	// on a campus the streets are open to everybody: only who leaves them is a stranger
	const street = (x, z) => { let d = 99; c.stretches(x, z, (i, e) => { if (e < d) d = e; }); return d < 13; };
	const peace = () => !!here;
	const safe = p => !!p && !!schoolAt(p.x, p.z);
	function gateOf(s) { // where its ground comes closest to a street
		if (s.gate !== undefined) return s.gate; let b = null, bd = 60;
		for (const p of s.rings) for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) { const l = Math.hypot(p[i] - p[j], p[i + 1] - p[j + 1]), n = Math.max(1, Math.round(l / 6)); for (let q = 0; q < n; q++) { const t = (q + .5) / n, x = p[j] + (p[i] - p[j]) * t, z = p[j + 1] + (p[i + 1] - p[j + 1]) * t; let d = 99; c.stretches(x, z, (k, e) => { if (e < d) d = e; }); if (d < bd) for (const o of [1.5, 3, -1]) { const nx = (p[i + 1] - p[j + 1]) / (l || 1), nz = -(p[i] - p[j]) / (l || 1), g = schoolAt(x + nx * .5, z + nz * .5) === s ? 1 : -1, X = x + nx * g * o, Z = z + nz * g * o; if (c.walkable(X, Z)) { bd = d; b = { x: X, z: Z, yaw: Math.atan2(-nx * g, -nz * g) }; break; } } } }
		return s.gate = b;
	}
	const voice = t => { c.toast(`👮 학교 보안관: ${t}`); c.tone(620, .12, 'square', .05); };
	const named = s => s.name || '학교';
	function guardStands(s, p, dt) {
		if (angry > 0) return; const g = s && gateOf(s); if (!g || Math.hypot(g.x - p.x, g.z - p.z) > 110) { if (guard) guard.model.visible = false; gate = null; return; }
		if (!guard) makeGuard(); if (moved) { moved = false; gate = null; }
		if (gate !== s) { gate = s; guard.pos.set(g.x, 0, g.z); guard.pos.y = c.groundY(g.x, g.z); guard.yaw = g.yaw; guard.model.visible = true; }
		const dx = p.x - guard.pos.x, dz = p.z - guard.pos.z, d = Math.hypot(dx, dz), a = d < 25 ? Math.atan2(dx, dz) : g.yaw; guard.yaw += Math.atan2(Math.sin(a - guard.yaw), Math.cos(a - guard.yaw)) * Math.min(1, dt * 5);
	}
	const permits = new Set(); let first = false, teacher = null, tackleT = 0, chase = 0; // permits: the schools that let him in
	let angry = 0, gap = 0, firing = false, cried = -99;
	function provoke() { // somebody reached for a weapon, or fired at the school from outside
		if (c.player().dead) return; const s = here || near?.s; if (!s) return;
		if (angry <= 0) gap = .05; { if (angry <= 0) first = true; angry = 4; permits.delete(s); if (game.time - cried > 6) { cried = game.time; voice('무기 버려! 출입 허가는 취소입니다!'); } }
		chase = 15; if (!c.crimeOff() && game.wanted < 3) { c.addWanted(3 - game.wanted); if (game.wanted) { game.dispatchAt = game.time; game.lastCop = -99; } }
	}
	function guardFires(dt) {
		if (angry <= 0) { if (guard?.gun) guard.gun.visible = false; if (guard) guard.aim = 0; return; }
		angry -= dt; const p = c.player(); if (p.dead) { angry = 0; return; } const room = game.inside && p.pos.x > 5000;
		if (!guard) makeGuard(); const G = guard;
		if (!G.model.visible || G.pos.distanceTo(p.pos) > 45 || !c.sees(G.pos, p.pos)) { // he comes running from the nearest corner that sees the player
			for (let i = 0; i < 24; i++) { const a = p.camYaw + i * 2.4, r = room ? 3 + i % 4 * 1.6 : 9 + i % 4 * 3, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (!c.walkable(x, z)) continue; const q = p.pos.clone().set(x, room ? p.pos.y : c.groundY(x, z), z); if (Math.abs(q.y - p.pos.y) < 3 && c.sees(q, p.pos)) { G.pos.copy(q); break; } }
			G.model.visible = true; moved = true;
		}
		c.npcGun(G); G.aim = 1; G.yaw = Math.atan2(p.pos.x - G.pos.x, p.pos.z - G.pos.z); if ((gap -= dt) <= 0) { gap = .5; firing = true; try { c.shoot(G, first ? 45 : Math.random() < .75 ? 16 : 0); first = false; } finally { firing = false; } }
	}
	let moved = false;
	const makeGuard = () => { guard = c.newHuman({ skin: '#e2b08c', hair: '#24201c', shirt: '#2f5fa8', pants: '#1c2430', shoes: '#101114', hat: 'cap', hatColor: '#23467c' }); guard.gunType = 'pistol'; guard.model.visible = false; };
	// the PE teacher: runs up to who makes trouble and brings him down
	function teach(dt) {
		const p = c.player(); chase -= dt; if (chase <= 0 || !here || p.dead || p.car || game.ride || game.inside && p.pos.x > 5000) { if (teacher) teacher.model.visible = false; return; }
		if (!teacher) teacher = c.newHuman({ skin: '#d9a07a', hair: '#1c1916', shirt: '#c8352b', pants: '#22262e', shoes: '#e8e8e8' }), teacher.model.visible = false;
		const T = teacher; if (!T.model.visible) { for (let i = 0; i < 20; i++) { const a = p.camYaw + 2 + i * 2.4, r = 14 + i % 3 * 4, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (!c.walkable(x, z) || schoolAt(x, z) !== here) continue; T.pos.set(x, 0, z); T.pos.y = c.groundY(x, z); if (Math.abs(T.pos.y - p.pos.y) > 3) continue; T.model.visible = true; tackleT = 0; c.toast('🏃 체육 선생님: 거기 서!'); break; } if (!T.model.visible) return; }
		tackleT -= dt; const dx = p.pos.x - T.pos.x, dz = p.pos.z - T.pos.z, d = Math.hypot(dx, dz); T.run = 1; if (d > 1.2) c.go(T, p.pos.x, p.pos.z, 5.6, dt); else { T.k = 0; T.run = 0; T.yaw = Math.atan2(dx, dz); if (tackleT <= 0) { tackleT = 3.5; T.punch = 1; firing = true; try { c.tackle(T, p.pos.clone().sub(T.pos)); } finally { firing = false; } } }
		T.pos.y = c.groundY(T.pos.x, T.pos.z); T.model.position.copy(T.pos); T.model.rotation.y = T.yaw; T.pose({}); T.punch = Math.max(0, (T.punch || 0) - dt * 3);
	}
	function prompt() {
		const p = c.player(); if (!guard?.model.visible || angry > 0 || !gate || guard.pos.distanceTo(p.pos) > 3.2) return '';
		if (permits.has(gate)) return `${named(gate)} 출입 허가서가 있어요 · 들어가도 됩니다`;
		if (game.wanted) return '학교 보안관: 수배 중인 사람에게는 허가서를 줄 수 없어요';
		if (c.pressed.has('f')) { c.pressed.delete('f'); permits.add(gate); c.tone(880, .12, 'sine', .07); c.toast(`🪪 ${named(gate)} 출입 허가서를 받았어요`); }
		return `<kbd>F</kbd> ${named(gate)} 출입 허가서 받기`;
	}
	const draw = () => { if (!guard?.model.visible) return; guard.k = 0; guard.run = 0; guard.model.position.copy(guard.pos); guard.model.rotation.y = guard.yaw; guard.pose({}); };
	function tick(dt) { rules(dt); guardFires(dt); teach(dt); draw(); }
	function rules(dt) {
		const q = c.place(), p = c.player(), S = c.S; warnT += dt; warnGap -= dt; told -= dt;
		// nobody at a school can be hurt, and nobody there carries a gun or does anything wrong
		for (const n of c.npcs) { if (!schoolAt(n.pos.x, n.pos.z)) { n.safe = false; continue; } n.safe = true; if (n.dead) continue; n.hp = Math.max(n.hp, 100); n.hpSeen = n.hp; if (!n.cop) { n.armed = false; n.hostile = 0; n.gang = null; n.thief = n.robber = false; if (n.gun) n.gun.visible = false; } }
		if (!q || p.dead || game.fading) { here = null; hold = 0; guardStands(null, p.pos, dt); return; }
		const was = here; here = low(q) ? schoolAt(q.x, q.z) : null;
		if (here && !was) { if (p.weapon) { held = p.weapon; p.weapon = 0; p.reload = 0; } c.quiet?.(); if (told <= 0) { told = 60; c.toast('🏫 학교 안이에요. 무기를 꺼내면 보안관이 먼저 쏩니다'); } }
		if (here && p.weapon) { held = p.weapon; p.weapon = 0; p.reload = 0; }
		if (!here && held != null) { if (S.weapons[held] && !p.weapon) p.weapon = held; held = null; }
		if ((look -= dt) <= 0) { look = .2; const n = low(q) ? schoolNear(q.x, q.z, 40) : null; near = n; }
		const s = here || near?.s || null; guardStands(s, p.pos, dt);
		if (!s) { warned = null; return; }
		const stranger = here && !permits.has(here) && !(here.k === 4 && street(q.x, q.z)) && !c.crimeOff();
		if (!here) { if (warned === s && near.d > 32) warned = null; if (near.d < 14 && warned !== s && s.k !== 4 && !permits.has(s) && !c.crimeOff()) { warned = s; warnT = 0; voice(`여기는 ${named(s)}입니다. 들어오려면 교문에서 출입 허가서를 받으세요. 그냥 들어오면 경찰을 부릅니다!`); } hold = 0; return; }
		if (stranger) {
			if (warned !== here) { warned = here; warnT = 0; voice(`${named(here)}에는 출입 허가서가 있어야 들어올 수 있어요. 당장 나가세요!`); }
			else if (guard?.model.visible && gate === here && guard.pos.distanceTo(p.pos) < 7) warnT = Math.min(warnT, 1); // talking to the guard at the gate
			else if (warnT > 3.5 && game.wanted < 2) { c.addWanted(2 - game.wanted); if (game.wanted) { game.dispatchAt = game.time; game.lastCop = -99; voice('무단침입 신고했습니다! 경찰이 바로 옵니다!'); } }
			if (game.wanted) { game.lastSeen = game.time; game.unseen = 0; }
		}
		// officers do not shoot here: they catch him
		if (here && game.wanted && game.inside && p.pos.x > 5000) { if (!hold) voice('경찰이 건물 안으로 들어오고 있습니다! 꼼짝 마세요!'); hold += dt; if (hold > 10) { hold = 0; c.arrest(named(here)); } }
		else if (game.wanted && !game.ride) { let d = 99; for (const n of c.npcs) if (n.cop && !n.cop.ems && !n.dead && !n.down) d = Math.min(d, n.pos.distanceTo(p.pos)); hold = d < 1.9 ? hold + dt : Math.max(0, hold - dt * 2); if (hold > 1.1) { hold = 0; c.arrest(named(here)); } } else hold = 0;
	}
	let near = null;
	return { tick, peace, provoke, prompt, permits, get teacher() { return teacher; }, trigger: () => { if (held != null || c.player().car && c.S.weapons.some((w, i) => i && w)) provoke(); else chase = 12; }, get firing() { return firing; }, get angry() { return angry; }, safe, near: p => !!schoolNear(p.x, p.z, 40), get here() { return here; }, get guard() { return guard; }, gateOf };
}
