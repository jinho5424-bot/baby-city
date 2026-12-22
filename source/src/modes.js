// Bounty hunting, cops and robbers, zombie nights: one place that main.js talks to.
import { createMobs } from './mobs.js';
import { createBounty } from './bounty.js';
import { createZombie } from './zombie.js';
import { createChase } from './chase.js';
import { createLocals } from './locals.js';

export function createModes(c) {
	const $ = id => document.getElementById(id);
	const { online, S } = c;
	const mobs = createMobs(c);
	c.busy = except => zombie?.run && except !== 'zombie' ? 'zombie' : chase?.state && except !== 'chase' ? 'chase' : except && except !== 'bounty' && bounty?.target ? 'bounty' : null;
	let bounty = null, zombie = null, chase = null;
	bounty = createBounty(c, mobs); zombie = createZombie(c, mobs); chase = createChase(c); const locals = createLocals(c, mobs);

	// ---------------------------------------------------------------- on-screen card
	const box = $('modeHud'), el = {}; for (const k of ['Img', 'Title', 'Big', 'Bars', 'Line', 'Sub', 'Hp', 'Map']) el[k] = $('mode' + k);
	let mapT = 0; const shown = {};
	const put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
	el.Img.onerror = () => { el.Img.hidden = true; };
	function hud(dt) {
		const h = zombie.hud() || chase.hud() || bounty.hud();
		put('on', !!h, v => { box.hidden = !v; document.body.classList.toggle('mode', v); }); if (!h) return;
		put('img', h.img || '', v => { el.Img.hidden = !v; if (v) el.Img.src = v; });
		put('title', h.title, v => el.Title.textContent = v); put('big', h.big, v => el.Big.textContent = v);
		put('bars', h.bars || 0, v => { el.Bars.hidden = !v; el.Bars.textContent = '▮'.repeat(v) + '▯'.repeat(4 - v); });
		put('line', h.line, v => el.Line.textContent = v); put('sub', h.sub || '', v => el.Sub.textContent = v);
		put('hp', h.hp == null ? -1 : Math.round(h.hp * 50), v => { el.Hp.parentElement.hidden = v < 0; el.Hp.style.width = Math.max(0, v) * 2 + '%'; });
		put('map', !!h.map, v => el.Map.hidden = !v);
		if (h.map && el.Map.offsetParent && (mapT -= dt) <= 0) { mapT = .2; const p = c.player(), q = p.car ? p.car.pos : p.pos; c.drawMap(el.Map, (h.map.x + q.x) / 2, (h.map.z + q.z) / 2, Math.max(45, Math.hypot(h.map.x - q.x, h.map.z - q.z) * .72 + 15), h.marks); }
	}

	let pageT = 0;
	return {
		mobs, bounty, zombie, chase, locals,
		// before the world step; returns the prompt to show, if any
		update(dt) {
			mobs.update(dt);
			const a = zombie.update(dt), b = chase.update(dt), d = zombie.run || chase.state ? '' : c.game.inside ? '' : bounty.update(dt);
			const e = c.game.inside ? '' : locals.update(dt, !!zombie.run || !!chase.state);
			hud(dt);
			if ((pageT -= dt) <= 0) { pageT = .4; bounty.drawPage(); }
			return a || b || d || e;
		},
		mobTick: mobs.tick,
		app(id) { if (id === 'bounty') bounty.app(); else if (id === 'zombie') zombie.app(); else if (id === 'chase') chase.app(); else return false; return true; },
		// the world keeps running behind the phone while one of these is on
		get live() { return !!zombie.run || chase.state?.ph === 'run' || !!bounty.group; },
		get quietCity() { return !!zombie.run || chase.state?.ph === 'run'; },
		noCrime: () => !!zombie.run || chase.state?.ph === 'run' || !!bounty.suspect() && bounty.suspect().pos.distanceTo(c.player().pos) < 90,
		onDie: () => zombie.onDie() || chase.onDie(),
		onKilledBy: id => { if (!zombie.run && chase.state?.ph !== 'run') bounty.onKilledBy(id); },
		friendly: r => zombie.friendly(r) || chase.friendly(r),
		hidden: r => chase.hidden(r),
		onEvent: m => bounty.onEvent(m) || zombie.onEvent(m) || chase.onEvent(m),
		onGame: mobs.onGame,
		onStatus(st) { if (st === 'on') bounty.onOnline(); else if (chase.state && !chase.state.solo) chase.end('연결이 끊겨 판이 끝났습니다'); },
		stateExtra() {
			const x = {};
			if (bounty.target) x.bh = bounty.target.id;
			if (S.headBounty) x.hb = S.headBounty;
			if (c.game.wanted >= 3 && !zombie.run && !chase.state) x.wl = c.game.wanted;
			if (zombie.run) x.zg = zombie.run.gid;
			return Object.assign(x, chase.extra());
		},
		tag(r) {
			const role = chase.role(r); if (role) return { text: (role === 'cop' ? '👮 ' : '🦹 ') + r.name, color: role === 'cop' ? '#7fb8ff' : '#ff8a7a' };
			if (zombie.friendly(r)) return { text: (r.s?.d ? '💀 ' : '') + r.name, color: r.s?.d ? '#ff6a5a' : '#b6ff4a' };
			const p = bounty.playerPrice(r); return p ? { text: `🎯${r.name} ${c.fmt(p)}`, color: '#ff8a7a' } : null;
		},
		icons: () => [...zombie.icons(), ...chase.icons(), ...bounty.icons()],
	};
}
