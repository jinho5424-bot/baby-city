// 현상금 사냥: a wanted board every player shares (the list comes from the clock, so no server is needed), a tracker on the phone,
// and criminals who hide behind guards, run, or drive off. Alive pays in full, dead pays 40%.
// Players can also put a price on each other.
import { did } from './daily.js';
import { endless } from './purse.js';
import { assetUrl } from './offline.js';
import { ST } from './mobs.js';

const SLOT = 12 * 60e3, TARGETS = 5, NEAR = 95, FAR = 210, DEAD_PAY = .4;
const REWARD = [25000, 45000, 70000, 110000, 170000];
const rng = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const MEN = ['칼자국 박', '불곰 최', '도끼 강', '쌍칼 조', '왕눈이 배', '그림자 윤', '번개 오', '독사 한', '황소 문', '까치 서'];
const WOMEN = ['흑장미 유', '여우 신', '살쾡이 차', '얼음 백', '칼바람 임', '거미 노', '밤비 하', '불꽃 지', '가시 선', '달빛 고'];
const CRIMES = ['은행 강도', '보석상 털이', '차량 연쇄 절도', '현금 수송차 습격', '무기 밀매', '교도소 탈옥', '사기 도박', '항구 밀수', '위조지폐 제작', '미술관 절도'];
const STYLE = { hide: '경호원과 함께 숨어 있음', run: '발이 빠름 · 눈치채면 도망', car: '차를 숨겨 둠 · 차로 도주' };
const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);

export function createBounty(c, mobs) {
	const { online, S, V3 } = c;
	const taken = new Map(); // target id -> { by, how }
	let tag = null; // floats over the target once you are close
	let mine = null, grp = null, slotNo = 0, list = [], mug = {}, cheat = 0;
	const pp = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };

	// ---------------------------------------------------------------- the shared board
	function board() {
		const s = Math.floor(Date.now() / SLOT) + cheat;
		if (s === slotNo) return list;
		slotNo = s; list = [];
		for (const id of taken.keys()) if (+id.split('.')[0] < s - 1) taken.delete(id);
		const r = rng(s * 7919), used = new Set();
		for (let k = 0; k < TARGETS; k++) {
			let person; do person = Math.floor(r() * 24); while (used.has(person) || person === 15 || person === 19); used.add(person);
			const names = person < 10 ? MEN : WOMEN, i = 1 + Math.floor(r() * (c.RX.length - 2)), j = 1 + Math.floor(r() * (c.RZ.length - 2));
			const sx = r() < .5 ? -1 : 1, sz = r() < .5 ? -1 : 1, stars = k + 1;
			list.push({ id: s + '.' + k, person, name: names[Math.floor(r() * 5) * 2 + k % 2], crime: CRIMES[Math.floor(r() * 5) * 2 + k % 2], stars, reward: REWARD[k] + Math.floor(r() * 5) * 500, style: ['run', 'hide', 'car'][Math.floor(r() * 3)], x: c.RX[i] + sx * (c.ROAD + 1.9), z: c.RZ[j] + sz * (c.ROAD + 1.9 + r() * 6), ox: (r() - .5) * 50, oz: (r() - .5) * 50, seed: Math.floor(r() * 1e6) });
		}
		return list;
	}
	const left = () => SLOT - Date.now() % SLOT;
	const hunters = id => online.remotes().filter(r => r.s?.bh === id);
	const mugUrl = t => assetUrl(`assets/mugs/${String(t.person).padStart(2, '0')}.webp`);

	// ---------------------------------------------------------------- the people behind the posters
	const guardLook = s => ({ skin: c.MD.SKINS[s % 5], hair: c.MD.HAIRS[s % 3], shirt: ['#22252b', '#3a2320', '#2b3040'][s % 3], pants: '#1b1e24' });
	const kind = {
		types: [
			{ hp: 200, pad: 1e6, sturdy: 1.3, corpse: 9000, key: s => 'wanted' + s, person: s => s, look: s => ({ skin: c.MD.SKINS[s % 5], hair: c.MD.HAIRS[(s * 3) % 5], shirt: c.MD.SHIRTS[s % 7], pants: c.MD.PANTS[s % 5], longHair: s >= 10 }) },
			{ hp: 110, corpse: 9000, bodies: i => i < 10, key: s => 'guard' + s % 3, look: guardLook },
		],
		start(g) {
			const t = g.target; if (!t) return;
			const hp = 150 + t.stars * 55;
			const n = mobs.spawn(g, 0, t.x, t.z, { id: 1, hp, seed: t.person }); n.mob.max = hp;
			const guards = t.style === 'hide' ? Math.min(4, t.stars) : Math.max(0, t.stars - 3);
			for (let i = 0; i < guards; i++) { const a = i / guards * 6.28 + 1; mobs.spawn(g, 1, t.x + Math.cos(a) * 3, t.z + Math.sin(a) * 3, { id: 2 + i, seed: t.seed + i }); }
			g.meta = { max: hp, al: 0, car: null, win: null };
			if (t.style === 'car') { const [i, j] = c.nearestNode(t.x, t.z), N = c.nodeXZ(i, j); g.meta.car = [Math.round((N.x + 2.5) * 10), Math.round((N.y + 14) * 10), 314, 0, 100, 0]; }
		},
		onHurt(g, n, dmg, by) {
			alert(g);
			if (n.mob.type !== 0) return false;
			const m = n.mob;
			if (g.meta.win) { m.hp = Math.max(1, m.hp); return true; }
			if (m.st & ST.YIELD) { if (c.game.time - m.yieldAt < 1.2) { m.hp += dmg; return true; } return false; }
			if (m.hp > 0 && m.hp <= g.meta.max * .32) surrender(g, n);
			return false;
		},
		onKill(g, n, by) { if (n.mob.type === 0 && !g.meta.win) win(g, by, 'dead'); },
		onMsg(g, m) { if (m.t === 'cuff' && mobs.mine(g)) cuff(g, m.i); if (m.t === 'chit' && mobs.mine(g) && g.meta.car) { g.meta.car[4] = Math.max(0, g.meta.car[4] - Math.min(200, +m.d || 0)); alert(g); } },
		think, local, tick,
	};
	const suspect = g => g?.mobs.get(1);
	function alert(g) { if (!g.meta.al) { g.meta.al = 1; g.sendT = 0; } }
	function surrender(g, n) { const m = n.mob; m.st = ST.YIELD; m.yieldAt = c.game.time; n.fall = 0; g.sendT = 0; g.meta.driving = 0; if (g.meta.car) g.meta.car[5] = 0; }
	// everyone hunting this target, as positions
	function hunterPos(g) {
		const out = [], p = c.player();
		if (!p.dead) out.push({ id: online.id, pos: pp(), foot: !p.car });
		for (const r of hunters(g.target.id)) if (!r.s?.d) out.push({ id: r.id, pos: r.pos, foot: !r.car });
		return out;
	}
	function nearest(g, n) { let b = null, bd = 1e9; for (const h of hunterPos(g)) { const d = Math.hypot(h.pos.x - n.pos.x, h.pos.z - n.pos.z); if (d < bd) { bd = d; b = h; } } return [b, bd]; }

	function think(g, n, dt) { // owner only
		const m = n.mob, t = g.target;
		if (m.type === 1 && suspect(g)?.mob?.st & (ST.YIELD | ST.DEAD)) m.st = ST.YIELD; // nobody left to protect
		if (m.st & ST.YIELD) { n.k = 0; n.aim = 0; return; }
		const [h, d] = nearest(g, n);
		if (!h) { n.k = 0; m.st = 0; n.aim = 0; return; }
		const drives = m.type === 0 && g.meta.driving;
		if (!g.meta.al && d < 26 && ((m.seeT = (m.seeT || 0) - dt) <= 0)) {
			m.seeT = .4;
			if (d < 7 || c.raySolids(new V3(n.pos.x, 1.5, n.pos.z), new V3((h.pos.x - n.pos.x) / d, 0, (h.pos.z - n.pos.z) / d), d) >= d - 1) alert(g);
		}
		if (drives) { const k = g.meta.car; n.pos.set(k[0] / 10, 0, k[1] / 10); m.st = ST.HIDE; return; }
		if (!g.meta.al) { n.k = 0; m.st = 0; n.aim = 0; if ((m.turnT = (m.turnT || 0) - dt) < 0) { m.turnT = 3 + Math.random() * 4; m.look = Math.random() * 6.28; } n.yaw += Math.atan2(Math.sin(m.look - n.yaw), Math.cos(m.look - n.yaw)) * dt * 2; return; }
		if (m.type === 1 || t.style === 'hide') { // stand and fight, close in when far
			n.run = 0;
			if (d > 60) { m.st = 0; n.k = 0; n.aim = 0; return; }
			if (d > 24 || !(m.clear ?? true)) { m.st = 0; n.aim = 0; mobs.chase(n, h.pos.x, h.pos.z, 3, dt); }
			else { m.st = ST.AIM; n.k = 0; n.aim = 1; n.yaw = Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z); if ((m.chk = (m.chk || 0) - dt) < 0) { m.chk = .6; m.clear = c.raySolids(new V3(n.pos.x, 1.4, n.pos.z), new V3((h.pos.x - n.pos.x) / d, 0, (h.pos.z - n.pos.z) / d), d) >= d - 1; } }
			if (m.type === 0 && h.foot && d < 1.7) tackled(g, n, dt); else m.tk = 0;
			return;
		}
		// runner: to the getaway car first if there is one, then from corner to corner away from the hunters
		const k = g.meta.car;
		if (k && k[4] > 35 && !g.meta.bailed) {
			const cd = Math.hypot(k[0] / 10 - n.pos.x, k[1] / 10 - n.pos.z);
			if (cd < 2.6) { g.meta.driving = 1; k[5] = 1; m.st = ST.HIDE; g.sendT = 0; return; }
			m.st = ST.RUN; n.run = 1; n.aim = 0; mobs.chase(n, k[0] / 10, k[1] / 10, 5.4, dt); return;
		}
		m.breath = d < 45 ? (m.breath ?? 24) - dt : Math.min(24, (m.breath ?? 24) + dt * 2);
		if (d > 75) { m.st = 0; n.k = 0; n.run = 0; return; }
		const sp = (m.breath > 0 ? 5.7 : 4.3) + t.stars * .06; m.st = ST.RUN; n.run = 1; n.aim = 0;
		if (!m.to || Math.hypot(m.to.x - n.pos.x, m.to.y - n.pos.z) < 3) {
			const at = c.nearestNode(n.pos.x, n.pos.z), hs = hunterPos(g);
			const score = o => { const p = c.nodeXZ(...o); let s = 0; for (const q of hs) s -= 3000 / (20 + Math.hypot(p.x - q.pos.x, p.y - q.pos.z)); const toN = Math.atan2(p.x - n.pos.x, p.y - n.pos.z), toH = Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z); if (Math.cos(toN - toH) > .5 && d < 30) s -= 60; return s + Math.random() * 6; };
			const b = c.neighbors(...at).reduce((a, o) => score(o) > score(a) ? o : a), p = c.nodeXZ(...b);
			m.to = { x: p.x + (Math.random() < .5 ? -1 : 1) * 6.5, y: p.y + (Math.random() < .5 ? -1 : 1) * 6.5 }; m.node = null;
		}
		mobs.chase(n, m.to.x, m.to.y, sp, dt);
		if (h.foot && d < 1.7) tackled(g, n, dt); else m.tk = 0;
	}
	function tackled(g, n, dt) { const m = n.mob; m.tk = (m.tk || 0) + dt; if (m.tk > .7) surrender(g, n); }

	// on every screen: guns, and shots aimed at the player sitting here
	function local(g, n, dt) {
		const m = n.mob, armed = !!(m.st & ST.AIM), p = c.player();
		if (armed && !n.gun) c.npcGun(n); if (n.gun) n.gun.visible = armed;
		n.aim = armed ? 1 : 0;
		if (!armed || p.dead || g.meta.win) return;
		const [h, d] = nearest(g, n); if (h?.id !== online.id || d > 40) return;
		m.shootT = (m.shootT ?? 1 + Math.random()) - dt;
		if (m.shootT > 0) return;
		m.shootT = 1.2 + Math.random() * 1.3;
		const from = n.pos.clone().add(new V3(0, 1.4, 0)), to = pp().clone().add(new V3((Math.random() - .5) * .8, 1 + Math.random() * .6, (Math.random() - .5) * .8)), dir = to.clone().sub(from).normalize();
		if (c.raySolids(from, dir, d) < d - 1) return;
		c.tracer(from, to); c.muzzleFlash(from.clone().addScaledVector(dir, .5), dir); c.sfxShot('pistol', Math.max(.2, 1 - d / 60), 'pistol', false, from);
		if (Math.random() < (d < 12 ? .42 : .24)) { if (p.car) p.car.health = Math.max(5, p.car.health - 3); else c.hurtPlayer(5 + g.target.stars, true); }
	}

	// ---------------------------------------------------------------- getaway car (meta.car = [x, z, angle, speed, health, driving])
	function tick(g, dt) {
		const k = g.meta.car, n = suspect(g);
		if (!k || !g.target) { dropCar(g); return; }
		if (!g.car) {
			const car = g.car = new c.Car('sedan', '#5a1f1f', k[0] / 10, k[1] / 10, k[2] / 100, {});
			car.V = { ...car.V, speed: 33, acc: 11, armorK: .55, name: '도주 차량' }; car.hand = true; car.owned = true; car.modeCar = true; car.fuel = 60; g.carHp = car.health = 100;
		}
		const car = g.car;
		if (c.player().car === car) { // a hunter pulled the driver out
			if (k[5] && !g.pulled) { g.pulled = true; if (mobs.mine(g)) { k[4] = 0; k[5] = 0; g.meta.driving = 0; g.meta.bailed = 1; g.sendT = 0; if (n) { n.pos.set(car.pos.x + Math.cos(car.a) * 2.2, 0, car.pos.z - Math.sin(car.a) * 2.2); n.mob.st = ST.RUN; n.mob.to = null; } } else mobs.send(g, { t: 'chit', d: 200 }); }
			return;
		}
		g.pulled = false;
		// damage dealt on this screen
		const dealt = g.carHp - car.health;
		if (dealt > .5) { if (mobs.mine(g)) { k[4] = Math.max(0, k[4] - dealt); alert(g); } else mobs.send(g, { t: 'chit', d: Math.round(dealt) }); }
		if (mobs.mine(g)) {
			if (k[5]) {
				car.ai ||= { mode: 'flee' }; car.ai.mode = 'flee'; car.driver = 'npc'; car.fleeFrom = () => hunterPos(g);
				k[0] = Math.round(car.pos.x * 10); k[1] = Math.round(car.pos.z * 10); k[2] = Math.round(car.a * 100); k[3] = Math.round(car.vf * 10);
				const [, d] = n ? nearest(g, n) : [null, 999];
				g.jam = Math.abs(car.vf) < 2.5 && d < 14 ? (g.jam || 0) + dt : Math.max(0, (g.jam || 0) - dt);
				if (k[4] <= 35 || g.jam > 2.5) { // out of the car and on foot
					k[5] = 0; g.meta.driving = 0; g.meta.bailed = 1; car.ai = null; car.driver = null; car.hand = true; g.sendT = 0;
					if (n) { n.pos.set(car.pos.x + Math.cos(car.a) * 1.8, 0, car.pos.z - Math.sin(car.a) * 1.8); n.mob.st = ST.RUN; n.mob.to = null; }
				}
			}
			car.health = Math.max(12, k[4]);
		} else {
			car.ai = null; car.driver = k[5] ? 'npc' : null;
			const tx = k[0] / 10, tz = k[1] / 10, f = 1 - Math.exp(-7 * dt), sp = k[3] / 10, age = Math.min(.4, (performance.now() - g.lastSnap) / 1000), a = k[2] / 100;
			const gx = tx + Math.sin(a) * sp * age, gz = tz + Math.cos(a) * sp * age;
			if (Math.hypot(gx - car.pos.x, gz - car.pos.z) > 15) { car.pos.x = gx; car.pos.z = gz; } else { car.pos.x += (gx - car.pos.x) * f; car.pos.z += (gz - car.pos.z) * f; }
			car.a += Math.atan2(Math.sin(a - car.a), Math.cos(a - car.a)) * f; car.vel.set(0, 0); car.vf = sp;
			car.health = Math.max(12, k[4]);
		}
		g.carHp = car.health;
	}
	function dropCar(g) { const car = g.car; if (!car) return; g.car = null; car.ai = null; if (c.player().car !== car) car.remove(); else { car.owned = false; car.modeCar = false; } }

	// ---------------------------------------------------------------- hunting
	function accept(id) {
		const t = board().find(q => q.id === id); if (!t || taken.has(id)) return;
		quit(true); mine = t; c.setWaypoint(null); c.setWaypoint(t.x + t.ox * .6, t.z + t.oz * .6);
		c.toast(`🎯 ${t.name} 추적 시작 · 생포 ${c.fmt(t.reward)}`); c.sfx(880);
		const h = hunters(id); if (h.length) c.chatLine(`🎯 ${h.map(r => r.name).join(', ')}님도 같은 수배범을 쫓고 있습니다`);
		online.emit({ t: 'bhunt', x: t.name });
	}
	function quit(silent) {
		if (grp) { const g = grp; grp = null; dropCar(g); mobs.close(g); }
		if (mine && !silent) c.toast('추적을 그만뒀습니다');
		if (mine) c.setWaypoint(null);
		mine = null; if (tag) tag.visible = false;
	}
	function cuff(g, by) { const n = suspect(g); if (n && n.mob.st & ST.YIELD && !g.meta.win) win(g, by, 'live'); }
	function win(g, by, how) {
		g.meta.win = [by, how]; g.sendT = 0;
		const byn = by === online.id ? online.name || '나' : online.remotes().find(r => r.id === by)?.name || '누군가';
		const m = { t: 'bwin', id: g.target.id, by, byn, how, x: g.target.name };
		online.emit(m); settle(m);
	}
	// pays the hunter and crew members who were in on it
	function settle(m) {
		if (!/^\d+\.\d$/.test(m.id) || taken.has(m.id)) return;
		taken.set(m.id, { by: String(m.byn).slice(0, 12), how: m.how === 'live' ? 'live' : 'dead' });
		const how = m.how === 'live' ? '생포' : '사살', t = mine?.id === m.id ? mine : null;
		c.chatLine(`🎯 ${m.byn}님이 수배범 ${String(m.x).slice(0, 12)} ${how}!`);
		if (!t) return;
		const r = online.remotes().find(q => q.id === m.by), pay = Math.round(t.reward * (m.how === 'live' ? 1 : DEAD_PAY));
		if (m.by === online.id || (r && c.sameCrew(r))) { S.cash += pay; S.bountyWins = (S.bountyWins || 0) + 1; did('bounty'); c.save(); c.toast(`🎯 ${t.name} ${how} · 현상금 +${c.fmt(pay)}`); c.sfx(1320); }
		else c.toast(`${m.byn}님이 먼저 잡았습니다`);
		mine = null; c.setWaypoint(null);
		const g = grp; grp = null; if (g) setTimeout(() => { dropCar(g); mobs.close(g); }, 5000);
	}
	// where the phone thinks the target is: a rough circle that tightens, and the real spot once you can see them
	function trace() {
		const t = mine; if (!t) return null;
		const n = suspect(grp), p = pp();
		if (n && n.mob) {
			const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
			if (grp.meta.al || d < 45) { if (!trace.at || c.game.time - trace.at > (d < 60 ? .2 : 3)) { trace.at = c.game.time; trace.x = n.pos.x; trace.z = n.pos.z; } return { x: trace.x, z: trace.z, r: d < 60 ? 0 : 14, d, live: true }; }
			return { x: n.pos.x + t.ox * .25, z: n.pos.z + t.oz * .25, r: 22, d };
		}
		const d = Math.hypot(t.x - p.x, t.z - p.z);
		return { x: t.x + t.ox * .6, z: t.z + t.oz * .6, r: 42, d };
	}
	function update(dt) {
		board();
		if (!mine) { if (tag) tag.visible = false; return ''; }
		const p = pp(), g = grp, n = suspect(g), t = mine;
		const home = Math.hypot(t.x - p.x, t.z - p.z);
		if (!g && home < NEAR) { grp = mobs.open('b' + t.id, kind); grp.target = t; if (mobs.mine(grp) && !grp.mobs.size) kind.start(grp); }
		if (g && !n && home > FAR) { mobs.close(g); dropCar(g); grp = null; }
		if (n && Math.hypot(n.pos.x - p.x, n.pos.z - p.z) > FAR + 60) { mobs.close(g); dropCar(g); grp = null; c.toast('수배범을 놓쳤습니다 · 은신처로 돌아갔다는 제보'); c.setWaypoint(null); c.setWaypoint(t.x + t.ox * .6, t.z + t.oz * .6); return ''; }
		if (!n?.mob) { if (tag) tag.visible = false; return ''; }
		const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z);
		if (!tag) { tag = c.nameTag('🎯 수배범', '#ff6a5a'); c.scene.add(tag); }
		tag.visible = d < 60 && !n.dead; tag.position.set(n.pos.x, n.pos.y + 2.25, n.pos.z);
		if (g.meta.al && !g.told) { g.told = true; c.toast(t.style === 'hide' ? '⚠️ 들켰습니다! 경호원이 총을 뽑았습니다' : '⚠️ 수배범이 도망칩니다!'); if (S.waypoint) c.setWaypoint(null); }
		if (n.mob.st & ST.YIELD && !g.meta.win) {
			if (!g.gaveUp) { g.gaveUp = true; c.toast('🙌 항복했습니다 · 가까이 가서 체포하세요'); c.sfx(990); }
			if (!c.player().car && d < 2.6 && Math.abs(p.y - n.pos.y) < 2.4) {
				if (c.pressed.has('f')) { c.pressed.delete('f'); if (mobs.mine(g)) cuff(g, online.id); else mobs.send(g, { t: 'cuff' }); return ''; }
				return `<kbd>F</kbd> ${t.name} 체포 · ${c.fmt(t.reward)}`;
			}
		}
		return '';
	}

	// ---------------------------------------------------------------- a price on another player
	function put(rid, amt) {
		const r = online.remotes().find(q => q.id === rid); if (!r || S.cash < amt) return;
		S.cash -= amt; c.save(); online.emit({ t: 'bput', to: rid, amt }); c.chatLine(`🎯 ${r.name}님에게 현상금 ${c.fmt(amt)}을 걸었습니다`); c.toast(`${r.name}님에게 현상금 ${c.fmt(amt)}`);
	}
	function onKilledBy(id) {
		let amt = S.headBounty || 0; S.headBounty = 0;
		if (c.game.wanted >= 3 && Date.now() - (S.sysBountyAt || 0) > 15 * 60e3) { S.sysBountyAt = Date.now(); amt += c.game.wanted * 3000; }
		if (amt > 0) { online.pay(id, amt, '현상금'); c.chatLine(`🎯 내 목에 걸린 현상금 ${c.fmt(amt)}이 지급됐습니다`); c.save(); }
	}
	function onEvent(m) {
		if (m.t === 'bwin') { settle(m); return true; }
		if (m.t === 'bhunt') { c.chatLine(`🎯 ${m.n}님이 수배범 ${String(m.x).slice(0, 12)} 추적을 시작했습니다`); return true; }
		if (m.t === 'bput') { const amt = Math.floor(+m.amt || 0); if (amt > 0 && amt <= 1e7) { if (m.to === online.id) { S.headBounty = (S.headBounty || 0) + amt; c.save(); c.toast(`🎯 ${m.n}님이 내 목에 현상금 ${c.fmt(amt)}을 걸었습니다!`); } else c.chatLine(`🎯 ${m.n}님이 누군가에게 현상금 ${c.fmt(amt)}을 걸었습니다`); } return true; }
		if (m.t === 'bask') { const ids = [online.id, ...online.remotes().map(r => r.id).filter(i => i !== m.i)].sort(); if (ids[0] === online.id && taken.size) online.emit({ t: 'btaken', to: m.i, l: [...taken].map(([id, v]) => [id, v.by, v.how]) }); return true; }
		if (m.t === 'btaken') { if (m.to === online.id) for (const [id, by, how] of m.l || []) if (!taken.has(id)) taken.set(String(id), { by: String(by).slice(0, 12), how }); return true; }
		return false;
	}

	// ---------------------------------------------------------------- phone app
	const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
	function app() {
		const sc = c.page('🎯 현상금 사냥', `생포하면 전액, 사살하면 40%. 새 명단까지 ${Math.ceil(left() / 60e3)}분${online.on ? ' · 접속자 모두 같은 명단을 봅니다' : ''}`);
		for (const t of board()) {
			const won = taken.get(t.id), hs = hunters(t.id), b = document.createElement('button');
			b.className = 'item bty' + (won ? ' done' : mine?.id === t.id ? ' on' : '');
			b.innerHTML = `<img src="${mugUrl(t)}" alt=""><span class="d"><strong>${t.name}</strong><small>${t.crime}</small><small><i>${stars(t.stars)}</i></small><small>${won ? `${esc(won.by)}님이 ${won.how === 'live' ? '생포' : '사살'}` : mine?.id === t.id ? '추적 중' : hs.length ? `🌐 ${hs.map(r => esc(r.name)).join(', ')} 추적 중` : `${c.districtName(t.x, t.z)} 근처`}</small></span><em>${c.fmt(t.reward)}</em>`;
			b.querySelector('img').onerror = e => e.target.remove();
			b.onclick = () => detail(t); sc.append(b);
		}
		const h = document.createElement('h3'); h.textContent = '플레이어 현상금'; sc.append(h);
		const p = document.createElement('p'); p.textContent = S.headBounty ? `내 목에 ${c.fmt(S.headBounty)}이 걸려 있습니다.` : '쓰러뜨린 사람이 걸린 돈을 가져갑니다. 수배 3단계 이상인 플레이어는 자동으로 현상금이 붙어요.'; sc.append(p);
		const rs = online.remotes(); if (!rs.length) { const q = document.createElement('p'); q.textContent = online.on ? '지금 다른 접속자가 없어요.' : '온라인으로 접속하면 볼 수 있어요.'; sc.append(q); }
		for (const r of rs) {
			const on = playerPrice(r);
			c.btn(sc, `${r.name}${on ? ` · 🎯 ${c.fmt(on)}` : ''}`, on ? '눌러서 위치 찍기' : '현상금 없음', null, true, () => { c.setWaypoint(null); c.setWaypoint(r.pos.x, r.pos.z); c.closePhone(); c.toast(`${r.name}님 위치를 찍었습니다`); });
			for (const amt of [5000, 50000]) c.btn(sc, `└ ${r.name}님에게 현상금 걸기`, '', amt, true, () => { if (!endless(S)) S.cash += amt; put(r.id, amt); app(); });
		}
	}
	let page = null;
	function detail(t) {
		const won = taken.get(t.id), me = mine?.id === t.id;
		const sc = c.page(t.name, '');
		sc.querySelector('.phBack').textContent = '‹ 명단'; sc.querySelector('.phBack').onclick = () => { page = null; app(); };
		const d = document.createElement('div'); d.className = 'btyCard';
		d.innerHTML = `<img src="${mugUrl(t)}" alt=""><div><b>${c.fmt(t.reward)}</b><small>죄목 ${t.crime}</small><small>위험도 ${stars(t.stars)}</small><small>${STYLE[t.style]}</small><small>마지막 목격 ${c.districtName(t.x, t.z)}</small></div>`;
		d.querySelector('img').onerror = e => e.target.remove(); sc.append(d);
		const cv = document.createElement('canvas'); cv.width = 520; cv.height = 340; cv.className = 'btyMap'; sc.append(cv);
		const info = document.createElement('p'); sc.append(info);
		page = { t, cv, info, sc }; drawPage();
		if (won) { const p = document.createElement('p'); p.textContent = `${won.by}님이 이미 ${won.how === 'live' ? '생포' : '사살'}했습니다.`; sc.append(p); }
		else if (me) c.btn(sc, '추적 그만두기', '', null, true, () => { quit(); page = null; app(); });
		else c.btn(sc, '추적 시작', '폰을 닫아도 화면에 추적기가 떠요 · 지도에 수색 구역 표시', null, true, () => { page = null; accept(t.id); c.closePhone(); });
	}
	function drawPage() {
		if (!page || !page.cv.isConnected) { page = null; return; }
		const { t, cv, info } = page, me = mine?.id === t.id, q = (me && trace()) || { x: t.x + t.ox * .6, z: t.z + t.oz * .6, r: 42 }, p = pp();
		c.drawMap(cv, q.x, q.z, 110, g => marks(g, t, q));
		const hs = hunters(t.id);
		info.textContent = `나와의 거리 ${Math.round(Math.hypot(q.x - p.x, q.z - p.z))}m${hs.length ? ' · 추적 중인 플레이어: ' + hs.map(r => r.name).join(', ') : ''}`;
	}
	// g(x, z) converts to canvas pixels, g.k = pixels per metre
	function marks({ ctx, to, k }, t, q) {
		const [x, y] = to(q.x, q.z);
		ctx.fillStyle = q.live ? '#ff4a3a' : '#ff4a3a38'; ctx.strokeStyle = '#ff6a5a'; ctx.lineWidth = 3;
		ctx.beginPath(); ctx.arc(x, y, Math.max(7, q.r * k), 0, 7); ctx.fill(); ctx.stroke();
		for (const r of hunters(t.id)) { const [a, b] = to(r.pos.x, r.pos.z); ctx.fillStyle = '#38e8ff'; ctx.beginPath(); ctx.arc(a, b, 7, 0, 7); ctx.fill(); ctx.font = '700 18px system-ui'; ctx.textAlign = 'center'; ctx.fillText(r.name, a, b - 13); }
	}
	const playerPrice = r => (r.s?.hb || 0) + (r.s?.wl >= 3 ? r.s.wl * 3000 : 0);

	return {
		app, update, onEvent, onKilledBy, accept, quit, drawPage, kind, board, playerPrice, trace,
		get target() { return mine; }, get group() { return grp; }, suspect: () => suspect(grp),
		onOnline: () => setTimeout(() => online.emit({ t: 'bask' }), 1500),
		// the phone tracker that stays on screen while hunting
		hud() {
			const t = mine; if (!t) return null;
			const q = trace(), d = Math.round(q.d), bars = d < 45 ? 4 : d < 95 ? 3 : d < 180 ? 2 : 1, n = suspect(grp), hs = hunters(t.id);
			const line = n?.mob?.st & ST.YIELD ? '항복함 · 체포하세요' : grp?.meta.driving ? '차로 도주 중 · 차를 멈춰 세우세요' : grp?.meta.al ? (t.style === 'hide' ? '교전 중' : '도주 중') : d < 95 ? '근처에 있음 · 얼굴을 확인하세요' : '수색 구역으로 이동';
			return { key: 'b' + t.id, img: mugUrl(t), title: t.name, big: `${d}m`, bars, line, sub: hs.length ? '🌐 ' + hs.map(r => r.name).join(', ') : `생포 ${c.fmt(t.reward)}`, map: q, marks: g => marks(g, t, q), hp: n?.mob && grp.meta.al ? n.mob.hp / (grp.meta.max || 200) : null };
		},
		icons() { const q = trace(); return q ? [{ x: q.x, z: q.z, col: '#ff4a3a', r: 8, area: q.r, label: mine.name }] : []; },
		_next: () => { cheat++; slotNo = 0; },
	};
}
