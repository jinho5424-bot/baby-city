// 응애 고등학교 in the old town: the one invented school where weapons work. Its guard hands out permits like the others (schools.js).
// It is closed for the holidays:
// no pupil or teacher is ever in it (buildings.js). The guard and the officers who come after him fight back, in the yard and on every floor.
export function createCampus(c) {
	// c: what schools.js gets, and b: the building, rayHuman(n, o, d, t), room(): the room the player stands in or null, kill
	const { b, game } = c, L = { x0: b.x0 - 2, x1: b.x1 + 2, z0: b.z0 - 2, z1: b.z1 + 28 }, gate = { x: (L.x0 + L.x1) / 2 + 2.5, z: L.z1 - .5 }, foes = [];
	let guard = null, permit = false, warnT = 0, warned = false, angry = 0, wave = 0, waveT = 0, wasRoom = null;
	const LOOK = { skin: '#e2b08c', hair: '#24201c', pants: '#1c2430', shoes: '#101114', hat: 'cap' };
	const voice = t => { c.toast(t); c.tone(620, .12, 'square', .05); };
	function foe(x, y, z, cop) {
		let n = foes.find(f => f.out && !!f.officer === !!cop); if (!n) { n = c.newHuman({ ...LOOK, shirt: cop ? '#23467c' : '#2f5fa8', hatColor: '#23467c' }); n.gunType = 'pistol'; n.officer = cop; foes.push(n); }
		c.revive(n); Object.assign(n, { out: false, dead: false, deadT: 0, hp: 100, fall: 0, down: false, legHits: 0, armHurt: false, coopGang: 'school', gap: 1 + Math.random() * .6, aim: 0, k: 0, run: 0 }); n.pos.set(x, y, z); n.model.visible = true; return n;
	}
	const send = n => { n.out = true; n.model.visible = false; };
	const inYard = p => p.x < 5000 && p.x > L.x0 && p.x < L.x1 && p.z > L.z0 && p.z < L.z1;
	function alarm() {
		if (angry <= 0) { voice('🚨 응애 고등학교 보안관: 무기 버려!'); waveT = 3; wave = 0; } angry = 25; permit = false;
		if (!c.crimeOff() && game.wanted < 3) { c.addWanted(3 - game.wanted); if (game.wanted) { game.dispatchAt = game.time; game.lastCop = -99; } }
	}
	function step(n, x, z, v, dt, room) { // towards a place; indoors past the walls of the rooms
		if (!room) return c.go(n, x, z, v, dt); const dx = x - n.pos.x, dz = z - n.pos.z, l = Math.hypot(dx, dz) || 1; n.pos.x += dx / l * v * dt; n.pos.z += dz / l * v * dt; n.yaw = Math.atan2(dx, dz); n.k = 1; n.run = 1; n.collide?.(.3);
	}
	function way(n, p, room) { // through the corridor and the door nearest to the player
		const D = room.school?.doors || [], zc = room.d / 2 - 1.3, inC = q => q.z > room.d / 2 - 2.4, door = q => D.length ? room.cx + D.reduce((a, d) => Math.abs(room.cx + d - q.x) < Math.abs(room.cx + a - q.x) ? d : a) : q.x;
		if (!D.length) return [p.x, p.z]; if (!inC(n.pos)) { const x = Math.abs(n.pos.x - room.cx) < 2.6 ? n.pos.x : door(n.pos); return Math.abs(x - n.pos.x) > .3 ? [x, Math.min(n.pos.z, room.d / 2 - 3.3)] : [x, zc]; }
		const x = inC(p) || Math.abs(p.x - room.cx) < 2.6 ? p.x : door(p); return Math.abs(x - n.pos.x) > .3 ? [x, zc] : [x, p.z];
	}
	function fight(n, dt, p, room) {
		c.dress(n);
		if (n.dead) { n.deadT += dt; if (n.deadT > 25) send(n); else n.pose({}); return; }
		if (n.fall > 0) { n.fall -= dt; n.pose({}); return; } if (n.down) { n.deadT += dt; if (n.deadT > 25) send(n); n.pose({}); return; }
		const P = p.pos, d = n.pos.distanceTo(P), hot = angry > 0 && !p.dead && (!!room === n.pos.x > 5000); n.k = 0; n.run = 0;
		if (!hot) { n.aim = 0; if (n.gun) n.gun.visible = false; if (n === guard && !room) { if (Math.hypot(n.pos.x - gate.x, n.pos.z - gate.z) > 1) step(n, gate.x, gate.z, 2.4, dt); else if (d < 25) n.yaw = Math.atan2(P.x - n.pos.x, P.z - n.pos.z); else n.yaw = 0; } }
		else {
			c.npcGun(n); const see = c.sees(n.pos, P); if (!see || d > 12) { n.aim = 0; const [x, z] = room ? way(n, P, room) : [P.x, P.z]; step(n, x, z, 3.6, dt, room); }
			else { n.aim = 1; n.yaw = Math.atan2(P.x - n.pos.x, P.z - n.pos.z); if (!n.armHurt && (n.gap -= dt) <= 0) { n.gap = .7 + Math.random() * .5; c.shoot(n, Math.random() < .4 ? 9 : 0); } }
		}
		if (!room) n.pos.y = c.groundY(n.pos.x, n.pos.z); n.pose({});
	}
	function tick(dt) {
		const p = c.player(), P = p.pos, R = c.room(), room = R && R.b === b ? { d: R.d, w: R.w, cx: R.stair.x - R.w / 2 + 1.2, school: R.school, stair: R.stair, n: R.n } : null, far = !room && Math.hypot(P.x - gate.x, P.z - gate.z) > 130;
		if (far || R && !room) { if (guard) { foes.forEach(send); guard = null; } angry = 0; wasRoom = null; warned = false; if (far) permit = false; return; }
		const id = room ? R : null; if (id !== wasRoom) { for (const n of foes) if (n !== guard || room) send(n); guard = null; wasRoom = id; wave = 0; waveT = 2.5; } // another floor: they follow by the stairs
		const inside = room || inYard(P); angry = Math.max(0, angry - dt);
		if (!room && !guard) guard = foe(gate.x, c.groundY(gate.x, gate.z), gate.z, false);
		if (inside && !p.dead && c.raised()) alarm();
		if (inside && !permit && !c.crimeOff() && !p.dead) { warnT += dt; if (!warned) { warned = true; warnT = 0; voice('👮 응애 고등학교 보안관: 출입 허가서가 있어야 들어올 수 있어요!'); } else if (guard && !guard.dead && guard.pos.distanceTo(P) < 7) warnT = Math.min(warnT, 1); else if (warnT > 3.5 && game.wanted < 2) { c.addWanted(2 - game.wanted); if (game.wanted) { game.dispatchAt = game.time; game.lastCop = -99; voice('🚔 무단침입 신고! 경찰이 바로 옵니다!'); } } } else if (!inside) warned = false;
		if (room && (angry > 0 || game.wanted >= 2) && wave < 5 && foes.filter(n => !n.out && !n.dead).length < 3 && (waveT -= dt) <= 0) { if (angry <= 0) angry = 25; waveT = 4; const n = foe(room.stair.x - .3, 0, room.stair.z - .9, wave > 0); if (!wave++) guard = n; }
		for (const n of foes) if (!n.out) fight(n, dt, p, room);
		if (room && game.wanted) { game.lastSeen = game.time; game.unseen = 0; }
	}
	function prompt() {
		if (!guard || guard.dead || guard.down || angry > 0 || guard.pos.distanceTo(c.player().pos) > 3.2) return ''; if (permit) return '응애 고등학교 출입 허가서가 있어요 · 들어가도 됩니다';
		if (game.wanted) return '학교 보안관: 수배 중인 사람에게는 허가서를 줄 수 없어요';
		if (c.pressed.has('f')) { c.pressed.delete('f'); permit = true; c.tone(880, .12, 'sine', .07); c.toast('🪪 응애 고등학교 출입 허가서를 받았어요'); } return '<kbd>F</kbd> 응애 고등학교 (방학 중) 출입 허가서 받기';
	}
	function ray(o, d, t) { let best = null; for (const n of foes) if (!n.out && !(n.dead && n.deadT > 5)) { const h = c.rayHuman(n, o, d, best?.t ?? t); if (h) best = { t: h.t, zone: h.zone, foe: n }; } return best; }
	return { tick, prompt, ray, get inside() { return !!wasRoom; }, get angry() { return angry; }, foes, gate, L, get guard() { return guard; }, get permit() { return permit; } };
}
