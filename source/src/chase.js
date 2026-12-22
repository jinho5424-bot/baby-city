// 경찰과 도둑: robbers grab bags and reach the way out, cops stop them. Two rounds, sides swap.
// The host announces the state every second; everybody else's progress travels inside their normal player state, so a lost packet repairs itself.
// Alone it becomes a practice round against the computer's police.
const ROUND = 240, HEAD = 10, REST = 7, BUST = 2.5, WIN = 40000, LOSE = 10000, SOLO = 30000;

export function createChase(c) {
	const { online, S, V3 } = c;
	let st = null; // { gid, host, ph, r, order, cfg, left, win, score } as announced by the host
	let me = null; // { round, role, mask, busted, out, prog, car, back }
	const ads = new Map(), mks = [];
	const pp = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };
	const hosting = () => st?.host === online.id;
	const roster = () => st ? [{ id: online.id, name: online.name || '나', s: extra(), pos: pp() }, ...online.remotes().filter(r => r.s?.cj === st.gid)] : [];
	const need = () => 2 + st.cfg.rob.length;
	const roleOf = id => st?.cfg ? st.cfg.rob.includes(id) ? 'rob' : st.order.includes(id) ? 'cop' : null : null;
	const active = () => !!st && st.ph === 'run' && !!me;
	const mateRole = r => r.s?.cj === st?.gid ? roleOf(r.id) : null;
	// my part of the shared state
	function extra() { return st ? { cj: st.gid, cm: me ? [me.round, me.mask, me.busted ? 1 : 0, me.out ? 1 : 0] : null } : null; }
	const cm = p => (p.s?.cm && p.s.cm[0] === st.r ? p.s.cm : [st.r, 0, 0, 0]);
	const bags = () => { let m = 0; for (const p of roster()) if (roleOf(p.id) === 'rob') m |= cm(p)[1]; let n = 0; for (let i = 0; i < 5; i++) if (m >> i & 1) n++; return [m, n]; };

	// ---------------------------------------------------------------- lobby
	function open() {
		const why = c.busy('chase') ? '지금 하는 모드를 먼저 끝내세요' : c.blocked(); if (why) { c.toast(why); return; }
		if (st) return;
		st = { gid: 'c' + Math.random().toString(36).slice(2, 9), host: online.id, hn: online.name || '나', ph: 'lobby', r: 0, order: [], cfg: null, left: 0, score: {} };
		me = null; back = null;
		tell(); if (online.on) c.toast('🚓 방을 만들었습니다 · 들어오면 폰에서 시작하세요');
	}
	function join(gid) {
		const a = ads.get(gid); if (!a || st) return;
		const why = c.busy('chase') ? '지금 하는 모드를 먼저 끝내세요' : c.blocked(); if (why) { c.toast(why); return; }
		if (a.ph !== 'lobby') { c.toast('이미 시작한 판입니다'); return; }
		st = { ...a }; st.at = performance.now(); me = null; back = null; c.toast(`🚓 ${a.hn}님의 방에 들어갔습니다 · 곧 시작합니다`); c.sfx(880);
	}
	function begin() {
		if (!hosting() || st.ph !== 'lobby') return;
		st.order = roster().map(p => p.id).sort(() => Math.random() - .5); st.solo = st.order.length === 1; st.score = {};
		round(1);
	}
	function round(r) {
		const n = st.order.length, k = Math.max(1, Math.floor(n / 2)), rob = Array.from({ length: k }, (_, i) => st.order[(i + (r - 1) * k) % n]);
		const i = 3 + Math.floor(Math.random() * (c.RX.length - 6)), j = 2 + Math.floor(Math.random() * (c.RZ.length - 4)), used = [], corner = (a, b) => [c.RX[a] + c.ROAD + 1.8, c.RZ[b] + c.ROAD + 1.8];
		const pick = (min, max) => { for (let t = 0; t < 200; t++) { const a = Math.floor(Math.random() * c.RX.length), b = Math.floor(Math.random() * c.RZ.length), d = Math.hypot(c.RX[a] - c.RX[i], c.RZ[b] - c.RZ[j]); if (d > min && d < max && !used.some(u => u[0] === a && u[1] === b)) { used.push([a, b]); return corner(a, b); } } return corner(i, j); };
		Object.assign(st, { r, ph: 'run', left: ROUND + HEAD, win: null, cfg: { rob, s: [c.RX[i], c.RZ[j]], cs: [c.RX[i], c.RZ[j - 2 < 0 ? j + 2 : j - 2]], loot: Array.from({ length: 5 }, () => pick(70, 230)), exit: pick(170, 330) } });
		tell(); setup();
	}

	// ---------------------------------------------------------------- a round on this screen
	let back = null;
	function setup() {
		const p = c.player(), role = roleOf(online.id); if (!role) return;
		c.clearOut();
		if (!back) { // from a roof you come back to the street next to it
			const roof = !p.car && p.pos.y > c.groundY(p.pos.x, p.pos.z) + 2.4, N = roof && c.nodeXZ(...c.nearestNode(p.pos.x, p.pos.z));
			back = roof ? [N.x + c.ROAD + 2.2, N.y + c.ROAD + 2.2] : [p.pos.x, p.pos.z];
		}
		clearCar(); if (p.car) c.exitCar(true);
		if (p.dead) { p.dead = false; p.model.rotation.x = 0; }
		const idx = (role === 'rob' ? st.cfg.rob : st.order.filter(id => !st.cfg.rob.includes(id))).indexOf(online.id), [x, z] = role === 'rob' ? st.cfg.s : st.cfg.cs;
		me = { round: st.r, role, mask: 0, busted: false, out: false, prog: 0, t0: c.game.time };
		const car = new c.Car(role === 'cop' ? 'police' : 'sport', role === 'cop' ? '#141518' : '#b3121a', x + 2.5, z + 8 + idx * 7, Math.PI, {});
		car.V = { ...car.V, speed: role === 'cop' ? 52 : 50, acc: role === 'cop' ? 14 : 13, grip: 7.5, armorK: .6 }; car.owned = true; car.modeCar = true; car.fuel = 50;
		me.car = car; p.pos.set(car.pos.x, 0, car.pos.z); c.enterCar(car, true); car.siren = role === 'cop'; c.snap();
		S.health = 100; c.game.wanted = 0; c.game.heat = 0;
		c.shield(role === 'cop' ? HEAD + 3 : 5); // the cops have to sit still during the head start
		c.toast(role === 'rob' ? `🦹 도둑입니다! 돈가방 ${need()}개를 챙겨 탈출하세요` : `👮 경찰입니다! ${HEAD}초 뒤 출동 · 도둑 옆에 붙어 있으면 체포`); c.sfx(role === 'rob' ? 440 : 990);
		marks();
	}
	function clearCar() {
		if (!me?.car) return; const car = me.car; me.car = null;
		if (c.player().car === car) c.exitCar(true);
		car.remove();
	}
	function marks() {
		for (const m of mks) m.group.visible = false;
		if (!active() || me.role !== 'rob' || me.busted || me.out) return;
		const [mask, n] = bags(), pts = n >= need() ? [st.cfg.exit] : st.cfg.loot.filter((_, i) => !(mask >> i & 1));
		pts.forEach(([x, z], i) => { if (!mks[i]) { mks[i] = c.makeMarker(new V3(), 0xffd23a, 'chase'); c.markers.push(mks[i]); } const m = mks[i]; const col = n >= need() ? 0x7dff9e : 0xffd23a; m.beamMat.color.set(col); m.ring.material.color.set(col); m.group.position.set(x, c.groundY(x, z), z); m.group.visible = true; });
	}
	function finish() { // round result for this player
		if (!me || me.paid) return; me.paid = true;
		const won = (st.win === 'rob') === (me.role === 'rob'), pay = st.solo ? (won ? SOLO : 0) : won ? WIN : LOSE;
		if (pay) { S.cash += pay; c.save(); }
		if (won) S.chaseWins = (S.chaseWins || 0) + 1;
		c.toast(`${st.win === 'rob' ? '🦹 도둑이 탈출했습니다' : '👮 경찰이 이겼습니다'} · ${won ? '승리' : '패배'}${pay ? ` +${c.fmt(pay)}` : ''}`); c.sfx(won ? 1320 : 200);
		for (const m of mks) m.group.visible = false;
	}
	function end(msg) {
		if (!st) return;
		if (hosting() && online.on) online.emit({ t: 'cend', g: st.gid });
		clearCar(); for (const m of mks) m.group.visible = false;
		c.game.wanted = 0; c.game.heat = 0; for (const k of [...c.cars]) if (k.police && k.ai) k.remove();
		const p = c.player(); if (back && p) { if (p.dead) { p.dead = false; p.model.rotation.x = 0; S.health = 100; } p.pos.set(back[0], c.groundY(...back), back[1]); p.vel.set(0, 0, 0); c.snap(); }
		st = null; me = null; back = null;
		if (msg) c.toast(msg);
	}

	// ---------------------------------------------------------------- host duties
	function tell() { if (hosting() && online.on) online.emit({ t: 'cst', s: { gid: st.gid, host: st.host, hn: st.hn, ph: st.ph, r: st.r, order: st.order, cfg: st.cfg, left: Math.round(st.left), win: st.win || null, score: st.score, solo: st.solo, k: roster().length } }); }
	function judge(dt) {
		if (st.ph === 'run') {
			st.left -= dt;
			const all = roster(), robs = all.filter(p => st.cfg.rob.includes(p.id)), cops = all.filter(p => st.order.includes(p.id) && !st.cfg.rob.includes(p.id));
			let win = null;
			if (robs.some(p => cm(p)[3])) win = 'rob';
			else if (!robs.length || robs.every(p => cm(p)[2]) || st.left <= 0) win = 'cop';
			else if (!cops.length && !st.solo) win = 'rob';
			if (win) { st.win = win; st.ph = 'res'; st.left = REST; for (const id of st.order) if ((st.cfg.rob.includes(id)) === (win === 'rob')) st.score[id] = (st.score[id] || 0) + 1; tell(); }
		} else if (st.ph === 'res') {
			st.left -= dt;
			if (st.left <= 0) { const here = new Set(roster().map(p => p.id)); if (st.r < 2 && !st.solo && st.order.every(id => here.has(id))) round(st.r + 1); else { st.ph = 'end'; st.left = 6; tell(); } }
		} else if (st.ph === 'end') { st.left -= dt; if (st.left <= 0) end(); }
	}
	function onEvent(m) {
		if (m.t === 'cend') { ads.delete(m.g); if (st?.gid === m.g && st.host === m.i) end('경찰과 도둑이 끝났습니다'); return true; }
		if (m.t !== 'cst') return false;
		const s = m.s; if (!s || typeof s.gid !== 'string' || s.host !== m.i || !Array.isArray(s.order)) return true;
		s.at = performance.now(); s.hn = String(s.hn).slice(0, 12); s.order = s.order.slice(0, 24).map(String);
		if (s.cfg && !(Array.isArray(s.cfg.rob) && Array.isArray(s.cfg.loot) && s.cfg.loot.length === 5)) return true;
		const known = ads.has(s.gid); ads.set(s.gid, s);
		if (st?.gid === s.gid) {
			const was = st.ph, wr = st.r; st = s;
			if (s.ph === 'run' && (was !== 'run' || wr !== s.r || !me) && s.order.includes(online.id)) setup();
			if (s.ph === 'run' && !s.order.includes(online.id)) { st = null; me = null; c.toast('이미 시작한 판입니다'); }
		} else if (!known && s.ph === 'lobby' && !st) { c.chatLine(`🚓 ${s.hn}님이 경찰과 도둑 방을 열었습니다 · 폰 > 경찰과 도둑에서 참가`); if (!c.busy()) c.ask(`🚓 ${s.hn}님과 경찰과 도둑 할까요?`, '참가', () => join(s.gid)); }
		return true;
	}

	let tellT = 0, hold = null;
	const ping = new Map(); // robber id -> last position the cops know
	function update(dt) {
		for (const [g, a] of ads) if (performance.now() - a.at > 6000) ads.delete(g);
		if (!st) return '';
		if (hosting()) { if ((tellT -= dt) <= 0) { tellT = 1; tell(); } judge(dt); if (!st) return ''; }
		else { if (st.ph === 'run') st.left -= dt; if (performance.now() - st.at > 9000) { end('방장의 연결이 끊겨 판이 끝났습니다'); return ''; } }
		if (st.ph === 'res' || st.ph === 'end') { finish(); return ''; }
		if (!active()) return '';
		const p = c.player(), pos = pp(), late = ROUND + HEAD - st.left;
		c.game.wanted = st.solo ? 3 : 0; c.game.heat = 0; c.game.escape = 0; if (st.solo) { c.game.lastSeen = c.game.time; c.game.dispatchAt = me.t0; c.game.heliNext = c.game.time + 5; c.game.lastCop = Math.min(c.game.lastCop ?? -99, c.game.time - 10); }
		// cops wait for the head start; an arrested robber sits it out
		if (me.role === 'cop' && late < HEAD || me.busted || me.out) {
			hold ||= [pos.x, pos.z]; if (p.car) { p.car.vel.set(0, 0); p.car.vf = 0; p.car.throttle = 0; p.car.pos.x = hold[0]; p.car.pos.z = hold[1]; } else { p.vel.set(0, 0, 0); p.pos.x = hold[0]; p.pos.z = hold[1]; }
		} else hold = null;
		if (me.downT) { if (c.game.time > me.downT) { me.downT = 0; p.dead = false; p.model.rotation.x = 0; S.health = 100; if (me.role === 'cop') c.shield(5); c.toast('다시 출동!'); } return ''; }
		if (me.role === 'cop') { track(); return ''; }
		if (me.busted || me.out) return '';
		// robber: bags, way out, and cops sitting on the bumper
		const [mask, n] = bags(), near = ([x, z], r) => Math.hypot(pos.x - x, pos.z - z) < r;
		if (n < need()) st.cfg.loot.forEach((q, i) => { if (!(mask >> i & 1) && near(q, 6)) { me.mask |= 1 << i; c.toast(`💰 돈가방 ${n + 1} / ${need()}`); c.sfx(1180); } });
		else if (near(st.cfg.exit, 7)) { me.out = true; c.toast('🏁 탈출 성공!'); }
		if (n !== me.n || me.mask !== me.lm) { me.n = n; me.lm = me.mask; marks(); if (n >= need()) c.toast('💨 돈을 다 챙겼습니다 · 초록 표시로 탈출하세요!'); }
		const cops = st.solo ? c.cars.filter(k => k.police && k.ai && !k.wrecked).map(k => k.pos) : online.remotes().filter(r => mateRole(r) === 'cop' && !r.s?.d && !r.s?.sp).map(r => r.pos);
		const close = cops.some(q => Math.hypot(q.x - pos.x, q.z - pos.z) < 6.5), slow = (p.car ? p.car.vel.length() : Math.hypot(p.vel.x, p.vel.z)) < (p.car ? 3 : 4);
		me.prog = close && slow ? me.prog + dt : Math.max(0, me.prog - dt * .7);
		if (me.prog >= BUST) bust();
		return me.prog > .15 ? `🚨 체포되는 중! 움직이세요 ${Math.round(me.prog / BUST * 100)}%` : '';
	}
	function bust() { if (!me || me.busted) return; me.busted = true; me.prog = 0; marks(); c.toast('🚔 체포됐습니다'); c.sfx(160); }
	// radar: robbers show up every 8 s, right after a bag goes missing, or when close
	function track() {
		for (const r of online.remotes()) {
			if (mateRole(r) !== 'rob') continue;
			const q = ping.get(r.id), d = Math.hypot(r.pos.x - pp().x, r.pos.z - pp().z), m = cm(r)[1];
			if (!q || d < 60 || c.game.time - q.t > 8 || q.m !== m) { if (q && q.m !== m) { c.toast(`🚨 ${r.name} 돈가방 절도 신고!`); c.sfx(700); } ping.set(r.id, { x: r.pos.x, z: r.pos.z, t: c.game.time, m, near: d < 60, name: r.name, bu: cm(r)[2] }); }
		}
	}
	function onDie() {
		if (!active()) return false;
		const p = c.player(); if (p.car) c.exitCar(true);
		p.dead = true; p.deadT = 0; p.fallDir = 1;
		if (me.role === 'rob') { bust(); me.downT = c.game.time + 3; } else { me.downT = c.game.time + 6; c.toast('쓰러졌습니다 · 6초 뒤 다시 출동'); }
		return true;
	}

	function app() {
		const sc = c.page('🚓 경찰과 도둑', `도둑은 돈가방을 챙겨 탈출, 경찰은 그 전에 체포. 2판을 하고 편을 바꿔요. 이긴 판 ${c.fmt(WIN)}, 진 판 ${c.fmt(LOSE)}.`);
		if (st) {
			const who = roster();
			c.btn(sc, st.ph === 'lobby' ? `대기 중 · ${who.length}명` : '진행 중', who.map(p => p.name).join(', '), null, true, () => c.closePhone());
			if (st.ph === 'lobby' && hosting()) c.btn(sc, who.length > 1 ? '시작!' : '혼자 연습하기', who.length > 1 ? '편은 자동으로 나눠요' : `컴퓨터 경찰을 피해 탈출하면 ${c.fmt(SOLO)}`, null, true, () => { c.closePhone(); begin(); });
			c.btn(sc, '나가기', '', null, true, () => { c.closePhone(); end('경찰과 도둑에서 나왔습니다'); });
			return;
		}
		for (const a of ads.values()) if (a.ph === 'lobby') c.btn(sc, `🌐 ${a.hn}님의 방 참가`, `${a.k || 1}명 대기 중`, null, true, () => { join(a.gid); app(); });
		if (online.on) c.btn(sc, '방 만들기', '접속자에게 초대가 갑니다', null, true, () => { open(); app(); });
		c.btn(sc, '혼자 연습하기', `컴퓨터 경찰을 피해 탈출하면 ${c.fmt(SOLO)}`, null, true, () => { c.closePhone(); open(); if (st) begin(); });
		const p = document.createElement('p'); p.textContent = '차는 빌려 줍니다. 경찰이 가까이 있을 때 2.5초 멈춰 있으면 체포돼요. 경찰 레이더에는 도둑 위치가 8초마다, 돈가방을 훔칠 때, 가까울 때 떠요.'; sc.append(p);
	}
	return {
		app, open, join, begin, end, update, onEvent, onDie, extra, ads, get state() { return st; }, get me() { return me; },
		friendly: r => active() && !!mateRole(r) && mateRole(r) === me.role,
		hidden: r => active() && me.role === 'cop' && mateRole(r) === 'rob' && !(ping.get(r.id)?.near && c.game.time - ping.get(r.id).t < 1),
		role: r => active() ? mateRole(r) : null,
		hud() {
			if (!st) return null;
			if (st.ph === 'lobby') return { key: 'cl', title: '🚓 경찰과 도둑', big: `${roster().length}명`, line: hosting() ? '폰에서 시작을 누르세요' : '방장을 기다리는 중', sub: roster().map(p => p.name).join(', ') };
			const names = id => id === online.id ? online.name || '나' : online.remotes().find(r => r.id === id)?.name || '나감';
			if (st.ph === 'end' || st.ph === 'res') return { key: 'ce', title: st.win === 'rob' ? '🦹 도둑 승리' : '👮 경찰 승리', big: st.ph === 'end' ? '끝' : st.r < 2 && !st.solo ? '편 바꾸기' : '', line: st.order.map(id => `${names(id)} ${st.score?.[id] || 0}승`).join(' · '), sub: '' };
			if (!me) return null;
			const t = Math.max(0, Math.min(ROUND, st.left)), mm = `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, wait = Math.ceil(HEAD - (ROUND + HEAD - st.left)), [, n] = bags();
			return { key: 'c' + me.role, title: me.role === 'cop' ? '👮 경찰' : '🦹 도둑', big: mm, line: me.busted ? '체포됨' : me.out ? '탈출 성공' : me.role === 'cop' ? (wait > 0 ? `출동까지 ${wait}초` : '도둑을 쫓아 멈춰 세우세요') : n >= need() ? '초록 표시로 탈출!' : '노란 표시의 돈가방을 챙기세요', sub: `💰 ${n} / ${need()} · ${st.r}판`, hp: me.prog > .1 ? 1 - me.prog / BUST : null };
		},
		icons() {
			if (!active()) return []; const out = [];
			if (me.role === 'rob' && !me.busted) { const [mask, n] = bags(); if (n >= need()) out.push({ x: st.cfg.exit[0], z: st.cfg.exit[1], col: '#7dff9e', r: 9, label: '탈출' }); else st.cfg.loot.forEach(([x, z], i) => { if (!(mask >> i & 1)) out.push({ x, z, col: '#ffd23a', r: 8, label: '돈가방' }); }); }
			if (me.role === 'cop') for (const q of ping.values()) if (c.game.time - q.t < 9) out.push({ x: q.x, z: q.z, col: q.bu ? '#888' : '#ff4a3a', r: 9, area: q.near ? 0 : 12, label: q.name });
			return out;
		},
	};
}
