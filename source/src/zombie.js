// 좀비 모드: ten nights-worth of waves, alone or with whoever joins. The city is emptied of people and traffic while it runs,
// so a horde costs no more than the usual crowd.
import { ST } from './mobs.js';

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const WAVES = 10, PREP = 14, KILL_PAY = 400, FINAL = 150000;
const wavePay = w => 4000 + 1500 * w;
const LOAN = [1, 3]; // pistol and pump shotgun for players without a gun
const SKIN = ['#7f9a6c', '#8d9a78', '#6f8a72', '#93957f'], RAG = ['#4a4438', '#3b4640', '#5a3a34', '#454a55', '#5b5546'];

export function createZombie(c, mobs) {
	const { online, S, V3 } = c;
	let run = null; // { gid, grp, center, wave seen, ... } while this player is in
	let ads = new Map(), stash = null, crate = null, crateMk = null, nightAsked = -1;
	const pp = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };
	const members = () => run ? online.remotes().filter(r => r.s?.zg === run.gid) : [];
	const alive = () => { const out = [], p = c.player(); if (!p.dead) out.push(pp()); for (const r of members()) if (!r.s?.d) out.push(r.pos); return out; };

	const look = s => ({ skin: SKIN[s % 4], hair: c.MD.HAIRS[s % 3], shirt: RAG[s % 5], pants: RAG[(s * 3 + 1) % 5], shoes: '#201c18', short: s % 2 === 0, longHair: s % 5 === 0 });
	const body = { look, bodies: i => i !== 15 && i !== 19, tint: 'zombie', twoHand: true, corpse: 3500 };
	const kind = {
		types: [
			{ ...body, hp: 75, sp: 2.1, dmg: 8, key: s => 'z' + s % 8 },
			{ ...body, hp: 55, sp: 4.7, dmg: 7, sturdy: 1.2, key: s => 'z' + s % 8 },
			{ ...body, hp: 480, sp: 2.2, dmg: 20, scale: 1.28, sturdy: 5, key: s => 'z' + s % 8 },
			{ ...body, hp: 2400, sp: 2.8, dmg: 32, scale: 1.65, sturdy: 12, corpse: 9000, key: s => 'z' + s % 8 },
		],
		start(g) { g.meta = { w: 0, ph: 'prep', t: PREP, left: 0, c: run?.center || [0, 0], k: {} }; },
		onOwn(g) { if (!g.meta.ph) { g.meta.ph = 'prep'; g.meta.t = PREP; } g.toSpawn ??= Math.max(0, (g.meta.left || 0) - [...g.mobs.values()].filter(n => !n.dead).length); },
		onLost(g) { g.toSpawn = null; },
		onKill(g, n, by) { g.meta.k[by] = (g.meta.k[by] || 0) + 1; g.meta.left = Math.max(0, g.meta.left - 1); },
		onMsg(g, m) { if (m.t === 'rev' && m.to === online.id) revive(60, `${String(m.n).slice(0, 12)}님이 일으켜 줬습니다`); },
		think, local, tick,
	};
	const cap = () => c.isMobile || c.lite() ? 14 : 24;
	const total = w => Math.round((5 + 3 * w) * (1 + .5 * members().length)) + (w === 5 || w === 10 ? 1 : 0);

	function think(g, n, dt) { // owner only
		const m = n.mob, T = m.T;
		m.st &= ~(ST.RUN | ST.AIM);
		let b = null, bd = 1e9; for (const p of alive()) { const d = Math.hypot(p.x - n.pos.x, p.z - n.pos.z); if (d < bd) { bd = d; b = p; } }
		n.aim = .85;
		if (!b) { n.k = 0; return; }
		const last = g.meta.left <= 3 && m.type === 0; // stragglers hurry up so nobody has to search for them
		const sp = last || bd > 26 && T.sp < 3 ? 3.6 : // far ones hurry too, then slow to a shamble
			 T.sp * (1 + g.meta.w * .02) * (.85 + (m.seed % 7) * .05);
		if (sp > 3) { m.st |= ST.RUN; n.run = 1; } else n.run = 0;
		if (bd < 1.15 * (T.scale || 1)) { n.k = 0; n.yaw = Math.atan2(b.x - n.pos.x, b.z - n.pos.z); m.st |= ST.AIM; }
		else mobs.chase(n, b.x, b.z, sp, dt);
		// keep a little distance from each other
		for (const o of g.mobs.values()) if (o !== n && !o.dead) { const dx = n.pos.x - o.pos.x, dz = n.pos.z - o.pos.z, q = dx * dx + dz * dz; if (q < .5 && q > 1e-4) { const k = (.7 - Math.sqrt(q)) * 3 * dt / Math.sqrt(q); n.pos.x += dx * k; n.pos.z += dz * k; } }
		if (bd > 85 || (m.stucks || 0) > 2 && bd > 25) { const q = spot(); if (q) { n.pos.set(q[0], c.groundY(...q), q[1]); m.stucks = 0; m.node = null; } }
	}
	// bites are decided on the screen of whoever gets bitten
	function local(g, n, dt) {
		const m = n.mob, p = c.player(), T = m.T;
		n.aim = .85; n.punch = Math.max(0, n.punch - dt * 2.4);
		if ((m.groanT = (m.groanT ?? Math.random() * 9) - dt) < 0) { m.groanT = 6 + Math.random() * 9; const d = n.pos.distanceTo(c.camera.position); if (d < 28) c.groan((m.seed % 5) * 6 + (T.scale > 1.2 ? -28 : 0), 1 - d / 28, n); }
		if (p.dead || m.biteT > 0) return;
		const q = pp(), reach = (p.car ? 2.3 : 1.35) * (T.scale || 1);
		if (Math.hypot(q.x - n.pos.x, q.z - n.pos.z) > reach || Math.abs(q.y - n.pos.y) > 1.9) return;
		m.biteT = 1.05; n.punch = 1; c.groan(T.scale > 1.2 ? -28 : 0, 1, n, 'attack');
		if (p.car) { p.car.health = Math.max(0, p.car.health - T.dmg * .6 * (p.car.V.armorK || 1)); c.sfxThud(.5); } else { c.hurtPlayer(T.dmg * (.85 + (g.meta.w || 1) * .04)); c.sfxThud(.35); }
	}
	// out of sight on a pavement, 34-58 m from somebody who is still standing and never close to anyone
	function spot() {
		const ps = alive(); if (!ps.length) return null;
		for (let k = 0; k < 30; k++) {
			const p = ps[(Math.random() * ps.length) | 0], a = Math.random() * 6.28, d = 34 + Math.random() * 24;
			let x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
			const [i, j] = c.nearestNode(x, z), N = c.nodeXZ(i, j), side = (Math.random() < .5 ? -1 : 1) * (c.ROAD + 1.6);
			if (Math.random() < .5) x = N.x + side; else z = N.y + side;
			if (ps.every(q => Math.hypot(q.x - x, q.z - z) > 27) && ps.some(q => Math.hypot(q.x - x, q.z - z) < 70)) return [x, z];
		}
		return null;
	}
	function tick(g, dt) {
		if (!mobs.mine(g) || !run) return;
		const M = g.meta;
		if (!M.ph || M.ph === 'over' || M.ph === 'won') return;
		g.deadT = alive().length ? 0 : (g.deadT || 0) + dt;
		if (g.deadT > 2.5) { M.ph = 'over'; g.sendT = 0; return; }
		if (M.ph === 'prep') {
			M.t = Math.max(0, M.t - dt);
			if (M.t <= 0) { M.w++; M.ph = 'wave'; M.left = g.toSpawn = total(M.w); g.boss = M.w === 5 || M.w === 10; g.spT = 0; g.sendT = 0; }
			return;
		}
		const up = [...g.mobs.values()].filter(n => !n.dead).length;
		if (g.toSpawn > 0 && up < cap() && (g.spT = (g.spT || 0) - dt) <= 0) {
			g.spT = Math.max(.18, .9 - M.w * .06);
			const q = spot();
			if (q) {
				const r = Math.random();
				const type = g.boss ? 3 : M.w >= 4 && r < .05 + M.w * .01 ? 2 : M.w >= 3 && r < .12 + M.w * .035 ? 1 : 0;
				if (g.boss) g.boss = false;
				const hp = Math.round(kind.types[type].hp * (1 + (M.w - 1) * .06) * (type === 3 ? 1 + .6 * members().length : 1));
				mobs.spawn(g, type, q[0], q[1], { hp, seed: (Math.random() * 1e5) | 0 }).mob.max = hp; g.toSpawn--;
			}
		}
		if (g.toSpawn <= 0 && !up) { M.left = 0; if (M.w >= WAVES) M.ph = 'won'; else { M.ph = 'prep'; M.t = PREP; } g.sendT = 0; }
	}

	// ---------------------------------------------------------------- emptying the city and putting it back
	function clearCity() {
		stash = { cars: [], clock: S.clock };
		for (const n of c.npcs) if (!n.mob) { n.off = true; n.near = n.avOk = false; c.AS.wantAvatar(n.model, false); n.model.visible = false; n.pos.set(-5000, 0, -5000); }
		for (const k of [...c.cars]) {
			if (k === c.player().car) continue;
			if (k.police && k.ai) k.remove();
			else if (k.ai?.mode === 'traffic') { stash.cars.push(k); k.obj.visible = false; c.cars.splice(c.cars.indexOf(k), 1); }
		}
		c.game.wanted = 0; c.game.heat = 0;
	}
	function restoreCity() {
		if (!stash) return;
		for (const k of stash.cars) { c.cars.push(k); c.spawnTraffic(k, true); }
		for (const n of c.npcs) if (n.off) { n.off = false; c.placeNPC(n, pp()); }
		S.clock = stash.clock; stash = null;
	}
	function lend() {
		if (S.weapons.some((o, i) => o && c.MD.WEAPONS[i].cap)) return;
		S.zLoan = LOAN.slice(); for (const i of LOAN) { S.weapons[i] = true; S.ammo[i] = { mag: c.MD.WEAPONS[i].cap, res: c.MD.WEAPONS[i].reserve }; }
		c.selectWeapon(LOAN[0]); c.toast('총이 없어서 피스톨과 샷건을 빌려 드립니다');
	}
	function takeBack() { if (!S.zLoan) return; for (const i of S.zLoan) S.weapons[i] = false; S.zLoan = null; if (!S.weapons[c.player()?.weapon]) c.selectWeapon(0); }
	if (S.zLoan) { for (const i of S.zLoan) S.weapons[i] = false; S.zLoan = null; } // the game was closed mid-run

	// ---------------------------------------------------------------- joining and leaving
	function start(gid, ad) {
		if (run) return;
		const why = c.busy('zombie') ? '지금 하는 모드를 먼저 끝내세요' : c.blocked(); if (why) { c.toast(why); return; }
		c.clearOut();
		const join = !!ad, p = c.player(), [i, j] = c.nearestNode(p.pos.x, p.pos.z), N = c.nodeXZ(i, j);
		const center = join ? [ad.x, ad.z] : [N.x + c.ROAD + 2.2, N.y + c.ROAD + 2.2];
		if (p.car) c.exitCar(true);
		if (Math.hypot(p.pos.x - center[0], p.pos.z - center[1]) > 40 || p.pos.y > c.groundY(p.pos.x, p.pos.z) + 2.4) { p.pos.set(center[0], c.groundY(...center), center[1]); p.vel.set(0, 0, 0); c.snap(); } // far away or on a roof
		run = { gid: gid || 'z' + Math.random().toString(36).slice(2, 9), center, wave: 0, ph: '', paid: 0, t0: c.game.time, join };
		clearCity(); lend();
		S.health = 100;
		run.grp = mobs.open(run.gid, kind, { own: !join });
		if (join) run.grp.started = true, run.grp.meta = { w: 0, ph: null, t: PREP, left: 0, c: center, k: {} };
		c.toast(join ? `🧟 ${ad.n}님의 좀비 모드에 합류했습니다` : '🧟 좀비가 몰려옵니다 · 10웨이브를 버티세요'); c.sfx(220);
		if (!join) advertise();
	}
	function advertise() { if (run && mobs.mine(run.grp)) online.emit({ t: 'zad', g: run.gid, x: run.center[0], z: run.center[1], w: run.grp.meta.w, k: members().length + 1 }); }
	function stop(msg, dead) {
		if (!run) return;
		const kills = run.grp.meta.k?.[online.id] || 0, pay = kills * KILL_PAY;
		if (pay) S.cash += pay;
		if (kills) c.score('zom', kills);
		S.zBest = Math.max(S.zBest || 0, run.paid);
		mobs.close(run.grp); run = null; showCrate(false);
		restoreCity(); takeBack(); c.save();
		c.toast(`${msg}${kills ? ` · ${kills}마리 처치 +${c.fmt(pay)}` : ''}`);
		if (dead) { c.player().dead = false; c.dieNow('좀비에게 당했습니다', '병원에서 깨어납니다'); }
	}
	function revive(hp, msg) { const p = c.player(); if (!p.dead || !run) return; p.dead = false; p.deadT = 0; p.model.rotation.x = 0; S.health = hp; run.down = 0; c.shield(3); if (msg) c.toast(msg); }
	// true = this mode takes care of it (no hospital)
	function onDie() {
		if (!run) return false;
		const p = c.player(); if (p.car) c.exitCar(true);
		p.dead = true; p.deadT = 0; p.fallDir = 1; p.vel.set(0, 0, 0); run.down = c.game.time;
		if (members().some(r => !r.s?.d)) c.toast('쓰러졌습니다 · 동료가 옆에서 일으켜 줄 수 있어요');
		return true;
	}
	function showCrate(on) {
		if (!on) { if (crate) crate.visible = false; if (crateMk) crateMk.group.visible = false; return; }
		if (!crate) { crate = c.makeCrate(); c.scene.add(crate); crateMk = c.makeMarker(new V3(), 0x7dff9e, 'zcrate'); c.markers.push(crateMk); }
		const [x, z] = run.center; crate.position.set(x, c.groundY(x, z), z); crateMk.group.position.copy(crate.position); crate.visible = crateMk.group.visible = true;
	}

	let adT = 0, revT = 0;
	function update(dt) {
		for (const [g, a] of ads) if (performance.now() - a.t > 14000) ads.delete(g);
		if ((adT -= dt) <= 0) { adT = 5; advertise(); }
		if (!run) {
			// the alarm at dusk
			if (S.zNight && nightAsked !== S.day && S.clock > 1260 && S.clock < 1275 && !c.busy() && !c.blocked()) { nightAsked = S.day; start(); }
			return '';
		}
		const g = run.grp, M = g.meta, p = c.player();
		S.clock = 1412; c.game.wanted = 0; c.game.heat = 0;
		if (M.c) run.center = M.c;
		if (M.ph !== run.ph || M.w !== run.wave) {
			// a wave ended: pay once, stand everyone up, open the crate
			const cleared = M.ph === 'prep' || M.ph === 'won' ? M.w : M.w - 1;
			if (cleared > run.paid && !(run.join && !run.ph)) { let sum = 0; for (let w = run.paid + 1; w <= cleared; w++) sum += wavePay(w); S.cash += sum; c.toast(`웨이브 ${cleared} 성공! +${c.fmt(sum)}`); c.sfx(1180); }
			run.paid = Math.max(run.paid, cleared);
			if (M.ph === 'prep') { revive(100); showCrate(true); run.supplied = false; }
			if (M.ph === 'wave') { showCrate(false); c.toast(M.w === 5 || M.w === 10 ? `🧟 웨이브 ${M.w} · 거대 좀비 등장!` : `🧟 웨이브 ${M.w}`); c.sfx(160); }
			run.ph = M.ph; run.wave = M.w;
			if (M.ph === 'won') { S.cash += FINAL; revive(100); stop(`🏆 10웨이브 생존! +${c.fmt(FINAL)}`); return ''; }
			if (M.ph === 'over') { stop(`전멸 · 웨이브 ${M.w}까지 버텼습니다`, p.dead); return ''; }
		}
		if (p.dead) return '';
		if (M.ph === 'prep' && !run.supplied && Math.hypot(p.pos.x - run.center[0], p.pos.z - run.center[1]) < 3) {
			run.supplied = true; S.health = 100; showCrate(false);
			S.weapons.forEach((o, i) => { const w = c.MD.WEAPONS[i]; if (o && w.cap) S.ammo[i] = { mag: c.weaponCap(i), res: w.reserve }; });
			c.toast('📦 보급 상자 · 탄약과 체력을 채웠습니다'); c.sfx(880);
		}
		const hurt = members().find(r => r.s?.d && Math.hypot(r.pos.x - p.pos.x, r.pos.z - p.pos.z) < 2.6);
		if (!hurt) { revT = 0; return ''; }
		if (revT > 0) { revT -= dt; if (revT <= 0) { mobs.send(g, { t: 'rev', to: hurt.id }); c.toast(`${hurt.name}님을 일으켰습니다`); return ''; } return `${esc(hurt.name)}님 일으키는 중… ${revT.toFixed(1)}초`; }
		if (c.pressed.has('f')) { c.pressed.delete('f'); revT = 2.5; }
		return `<kbd>F</kbd> ${esc(hurt.name)}님 일으키기`;
	}
	function onEvent(m) {
		if (m.t !== 'zad' || typeof m.g !== 'string') return false;
		const known = ads.has(m.g), ad = { g: m.g, x: +m.x || 0, z: +m.z || 0, w: m.w | 0, k: m.k | 0, n: String(m.n).slice(0, 12), t: performance.now() };
		ads.set(m.g, ad);
		if (!known && !run) { c.chatLine(`🧟 ${ad.n}님이 좀비 모드를 시작했습니다 · 폰 > 좀비에서 합류`); if (!c.busy()) c.ask(`🧟 ${ad.n}님의 좀비 모드에 합류할까요?`, '합류', () => ads.has(ad.g) && start(ad.g, ads.get(ad.g))); }
		return true;
	}
	function app() {
		const sc = c.page('🧟 좀비 모드', `10웨이브를 버티세요. 웨이브마다 상금, 한 마리당 ${c.fmt(KILL_PAY)}, 끝까지 버티면 ${c.fmt(FINAL)}. 최고 기록 ${S.zBest || 0}웨이브`);
		if (run) {
			c.btn(sc, `진행 중 · 웨이브 ${run.grp.meta.w} / ${WAVES}`, `함께: ${[online.name || '나', ...members().map(r => r.name)].join(', ')}`, null, true, () => c.closePhone());
			c.btn(sc, '그만두기', '지금까지 번 돈은 그대로 받아요', null, true, () => { c.closePhone(); const d = c.player().dead; stop('좀비 모드를 끝냈습니다', d); });
			return;
		}
		c.btn(sc, '시작하기', online.on ? '접속자에게 초대가 가고, 중간에도 합류할 수 있어요' : '혼자 버티기', null, true, () => { c.closePhone(); start(); });
		for (const a of ads.values()) c.btn(sc, `🌐 ${a.n}님의 좀비 모드 합류`, `웨이브 ${a.w} · ${a.k}명 · 바로 그 자리로 이동`, null, true, () => { c.closePhone(); start(a.g, a); });
		c.btn(sc, `매일 밤 자동 시작: ${S.zNight ? '켜짐' : '꺼짐'}`, '밤 9시가 되면 좀비가 몰려옵니다', null, true, () => { S.zNight = !S.zNight; app(); });
		const p = document.createElement('p'); p.textContent = '하는 동안 시민과 차, 경찰은 사라져요. 총이 없으면 빌려 줍니다. 웨이브 사이에 보급 상자(초록 표시)에서 탄약과 체력을 채우세요.'; sc.append(p);
	}
	return {
		app, update, onEvent, start, stop, onDie, kind, get run() { return run; }, members, ads,
		friendly: r => !!run && r.s?.zg === run.gid,
		hud() {
			if (!run) return null; const M = run.grp.meta, p = c.player();
			const team = members().map(r => `${r.s?.d ? '💀' : '🟢'} ${r.name} ${r.s?.d ? '쓰러짐' : r.hp}`).join('\n');
			return { key: 'z', title: `🧟 웨이브 ${Math.max(1, M.ph === 'prep' ? M.w + 1 : M.w)} / ${WAVES}`, big: M.ph === 'prep' ? `${Math.ceil(M.t)}초` : `${M.left}마리`, line: p.dead ? '쓰러짐 · 동료를 기다리세요' : M.ph === 'prep' ? (run.supplied ? '곧 몰려옵니다' : '보급 상자(초록 표시)로!') : `처치 ${M.k?.[online.id] || 0}`, sub: team };
		},
		icons() { if (!run) return []; const out = []; if (run.grp.meta.ph === 'prep' && !run.supplied) out.push({ x: run.center[0], z: run.center[1], col: '#7dff9e', r: 8, label: '보급' }); for (const n of run.grp.mobs.values()) if (!n.dead) out.push({ x: n.pos.x, z: n.pos.z, col: '#b6ff4a', r: n.mob.type === 3 ? 8 : 4, near: true }); return out; },
	};
}
