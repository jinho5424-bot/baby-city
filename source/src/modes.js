// Bounty hunting and the people of the army base and the island: one place that main.js talks to.
import { createMobs } from './mobs.js';
import { createBounty } from './bounty.js';
import { createLocals } from './locals.js';

export function createModes(c) {
	const $ = id => document.getElementById(id);
	const { S } = c;
	const mobs = createMobs(c), bounty = createBounty(c, mobs), locals = createLocals(c, mobs);
	// zombie mode (removed in v2.3.0) lent these guns; a game closed in the middle of it still has them
	if (S.zLoan) { for (const i of S.zLoan) S.weapons[i] = false; S.zLoan = null; }

	// ---------------------------------------------------------------- on-screen card
	const box = $('modeHud'), el = {}; for (const k of ['Img', 'Title', 'Big', 'Bars', 'Line', 'Sub', 'Hp', 'Map']) el[k] = $('mode' + k);
	let mapT = 0; const shown = {};
	const put = (k, v, f) => { if (shown[k] !== v) { shown[k] = v; f(v); } };
	el.Img.onerror = () => { el.Img.hidden = true; };
	function hud(dt) {
		const h = bounty.hud();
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
		mobs, bounty, locals,
		// before the world step; returns the prompt to show, if any
		update(dt) {
			mobs.update(dt);
			const a = c.game.inside ? '' : bounty.update(dt), b = c.game.inside ? '' : locals.update(dt);
			hud(dt);
			if ((pageT -= dt) <= 0) { pageT = .4; bounty.drawPage(); }
			return a || b;
		},
		mobTick: mobs.tick,
		app(id) { if (id !== 'bounty') return false; bounty.app(); return true; },
		// the world keeps running behind the phone during a bounty hunt
		get live() { return !!bounty.group; },
		noCrime: () => !!bounty.suspect() && bounty.suspect().pos.distanceTo(c.player().pos) < 90,
		onKilledBy: bounty.onKilledBy,
		onEvent: m => bounty.onEvent(m),
		onGame: mobs.onGame,
		onStatus(st) { if (st === 'on') bounty.onOnline(); },
		stateExtra() {
			const x = {};
			if (bounty.target) x.bh = bounty.target.id;
			if (S.headBounty) x.hb = S.headBounty;
			if (c.game.wanted >= 3) x.wl = c.game.wanted;
			return x;
		},
		tag(r) {
			const p = bounty.playerPrice(r); return p ? { text: `🎯${r.name} ${c.fmt(p)}`, color: '#ff8a7a' } : null;
		},
		icons: () => bounty.icons(),
	};
}
