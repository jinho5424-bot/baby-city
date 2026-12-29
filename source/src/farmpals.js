// 푸른 농장 together: a friend on the same server can look at one's fields, water and weed them and bring in the harvest.
// A farm only ever changes in the game it belongs to. The helper asks (fmd), the owner's game checks, does it and answers (fmr), so nothing is
// done twice and nobody's save is touched from outside. A harvest goes to the owner whole; the helper gets a quarter of it on top, new.
//   fmq { to, v: 1 when he stands in the field, not just looks at the list }   the friend asks to see the farm, and again every few seconds
//   fmv { to: [session ids], f: the farm, packed }                              the answer, and again whenever something changed
//   fmd { to, k: number of the wish, a: what, p: plot }                         sent again until fmr with the same k is there; the owner does it once
//   fmr { to, k, ok, c: crop, p: the plot afterwards }
import { cropById, PLOTS, UPS } from './farm.js';

const ASK = 5e3, LOST = 16e3, AGAIN = 1500, TRIES = 5, KEEP = 200, ACTS = ['till', 'water', 'weed', 'crop'];
const num = (v, a, b) => Number.isFinite(+v) ? Math.max(a, Math.min(b, +v)) : a, low = v => Math.floor((v || 0) * 100) / 100;
export const clean = s => String(s ?? '').replace(/[<>&"'`]/g, '').slice(0, 12) || '친구';
export const share = c => Math.ceil(c.n / 4); // what a helper gets for a harvest

const packPlot = P => P.s === 2 ? [P.on ? 1 : 0, 2, P.c, low(P.g), low(P.w), P.weed ? 1 : 0, P.f ? 1 : 0, (P.wa || []).map(low)] : [P.on ? 1 : 0, P.s | 0];
function readPlot(a) { // what comes from others is checked before it is used
	if (!Array.isArray(a)) return { on: false, s: 0 }; const on = !!a[0], c = cropById(a[2]); if (a[1] !== 2 || !c) return { on, s: a[1] === 1 ? 1 : 0 };
	return { on, s: 2, c: c.id, g: num(a[3], 0, c.min), w: num(a[4], 0, 1000), weed: a[5] ? 1 : 0, f: a[6] ? 1 : 0, wa: (Array.isArray(a[7]) ? a[7] : []).slice(0, 3).map(v => num(v, 0, 1)) };
}
export const packFarm = F => ({ p: F.plots.slice(0, PLOTS).map(packPlot), u: Object.keys(UPS).map(k => F.up[k] | 0) });
export function readFarm(f, t) { if (!f || !Array.isArray(f.p)) return null; const up = {}; Object.keys(UPS).forEach((k, i) => { up[k] = Math.floor(num(f.u?.[i], 0, UPS[k].price.length)); }); return { t, plots: Array.from({ length: PLOTS }, (_, i) => readPlot(f.p[i])), up }; }

// c: { online(), pals(), mine(): the own farm, brought up to date, help(act, i) on the own farm: { c: crop, n: pieces } or false, now(), show(all): the fields
//      changed (all: another farm, or something was built), dist(q): metres from the farm, player(), toast, tone, save, menu(): draw the open list again }
export function createFarmPals(c) {
	const ms = () => performance.now(), net = () => c.online(), friend = u => !!u && c.pals()?.state(u) === 'on', here = u => net()?.on && friend(u) ? net().near(u) : null;
	let visit = null, tick = 0, look = ''; const watch = new Map(), peek = new Map(), asked = new Map(), wishes = new Map(), done = new Map(), greeted = new Map(), helped = new Map();

	// ------------------------------------------------ the helper
	function ask(sid, v) { asked.set(sid, ms()); net().emit({ t: 'fmq', to: sid, v: v ? 1 : undefined }); }
	function go(u) { const r = here(u); if (!r) { c.toast('친구가 같은 서버에 있어야 밭에 갈 수 있어요'); return false; } visit = { u, sid: r.id, n: clean(r.name), farm: null, t: ms() }; ask(r.id, true); const q = peek.get(u); if (q && ms() - q.t < ASK) got(visit, q.f); else c.toast(`🌱 ${visit.n}님의 밭을 불러오는 중이에요`); return true; }
	function home(msg) { if (!visit) return; const had = visit.farm; visit = null; if (msg) c.toast(msg); if (had) c.show(true); }
	function got(v, f) { const F = readFarm(f, c.now()); if (!F) return; const first = !v.farm, built = first || JSON.stringify(v.farm.up) !== JSON.stringify(F.up); v.farm = F; v.t = ms(); c.show(built); if (first) { c.toast(`🌱 ${v.n}님의 밭이에요 · 물을 주고 같이 수확해 보세요`); c.tone(660, .12, 'sine', .08); } }
	function wish(act, i) { // the work is done here; now the owner's game does it
		if (!visit?.farm || busy(i)) return; const k = Math.random().toString(36).slice(2, 10); wishes.set(k, { k, to: visit.sid, n: visit.n, act, i, t: 0, tries: 0 }); post(wishes.get(k));
	}
	function post(w) { w.t = ms(); w.tries++; net().emit({ t: 'fmd', to: w.to, k: w.k, a: w.act, p: w.i }); }
	const busy = i => !!visit && [...wishes.values()].some(w => w.i === i && w.to === visit.sid);
	function answer(m) {
		const w = wishes.get(m.k); if (!w || w.to !== m.i) return; wishes.delete(m.k); if (visit?.farm && visit.sid === m.i) { visit.farm.plots[w.i] = readPlot(m.p); c.show(false); }
		if (!m.ok) { c.toast('밭이 그새 바뀌었어요 · 다시 확인해 보세요'); return; } if (w.act !== 'crop') return; const q = cropById(m.c); if (!q) return; const n = share(q), F = c.mine(); F.bag[q.id] = (F.bag[q.id] || 0) + n; c.save();
		c.toast(`${q.icon} ${w.n}님과 같이 수확했어요! 나는 덤으로 ${q.name} ${n}개`); c.tone(1320, .2, 'sine', .08);
	}

	// ------------------------------------------------ the owner
	const send = to => { if (to.length) net().emit({ t: 'fmv', to, f: packFarm(c.mine()) }); };
	const state = () => { const F = c.mine(); return JSON.stringify([F.plots.map(P => [P.on, P.s, P.c, P.weed, P.f, P.w > 0, P.s === 2 && P.g >= cropById(P.c).min]), F.up]); };
	function seen(m, u) { // somebody wants to look
		watch.set(m.i, ms()); send([m.i]); if (!m.v || ms() - (greeted.get(u) ?? -1e9) < 6e5) return; greeted.set(u, ms()); c.toast(`🧑‍🌾 ${clean(m.n)}님이 내 밭에 놀러 왔어요`); c.tone(880, .1, 'sine', .07);
	}
	function serve(m, u) {
		const key = m.i + m.k; let r = done.get(key);
		if (!r) {
			const i = m.p, ok = ACTS.includes(m.a) && Number.isInteger(i) && i >= 0 && i < PLOTS && c.help(m.a, i); r = { t: 'fmr', to: m.i, k: m.k, ok: ok ? 1 : 0, c: ok?.c, p: packPlot(c.mine().plots[i] || {}) }; done.set(key, r); if (done.size > KEEP) done.delete(done.keys().next().value);
			if (ok) { c.save(); c.show(false); const h = helped.get(u) || { n: clean(m.n), till: 0, water: 0, weed: 0, bag: {} }; h.t = ms(); if (m.a === 'crop') h.bag[ok.c] = (h.bag[ok.c] || 0) + ok.n; else h[m.a]++; helped.set(u, h); }
		}
		net().emit(r);
	}
	const thanks = h => { const crops = Object.entries(h.bag).map(([k, n]) => `${cropById(k).icon} ${cropById(k).name} ${n}개 수확`), rest = [[h.till, '밭 갈기'], [h.water, '물 주기'], [h.weed, '잡초 뽑기']].filter(q => q[0]).map(([n, t]) => `${t} ${n}칸`); return `🧑‍🌾 ${h.n}님이 도와줬어요 · ${[...crops, ...rest].join(', ')}${crops.length ? ' · 모두 내 창고에 있어요' : ''}`; };

	function onEvent(m) {
		if (typeof m.t !== 'string' || !/^fm[qvdr]$/.test(m.t)) return false; const me = net().id; if (!(Array.isArray(m.to) ? m.to.includes(me) : m.to === me)) return true; const u = net().pidOf({ id: m.i }); if (!friend(u)) return true;
		if (m.t === 'fmq') seen(m, u); else if (m.t === 'fmd') { if (typeof m.k === 'string' && m.k.length < 12) serve(m, u); } else if (m.t === 'fmr') answer(m);
		else { peek.set(u, { f: m.f, t: ms() }); if (visit?.sid === m.i) got(visit, m.f); else c.menu(); } return true;
	}
	function frame() { // every frame, wherever the player is
		const on = net()?.on, t = ms();
		for (const w of [...wishes.values()]) if (t - w.t > AGAIN) { if (!on || w.tries >= TRIES) { wishes.delete(w.k); c.toast(`${w.n}님의 게임에 닿지 않았어요 · 밭은 그대로예요`); } else post(w); }
		if (visit) {
			const r = here(visit.u); if (r && r.id !== visit.sid) home('🌱 친구가 다시 들어왔어요 · 팻말에서 다시 골라 주세요'); else if (!r) home(`🌱 ${visit.n}님이 나가서 내 밭으로 돌아왔어요`); else if (t - visit.t > LOST) home(visit.farm ? `🌱 ${visit.n}님과 연결이 끊겨서 내 밭으로 돌아왔어요` : `${visit.n}님의 밭이 안 보여요 · 둘 다 새 버전인지 확인해 주세요`); else if (c.dist(c.player().pos) > 130) home('🌱 농장을 떠나서 내 밭으로 돌아왔어요');
			else if (t - (asked.get(visit.sid) ?? -1e9) > ASK) ask(visit.sid, true);
		}
		for (const [u, h] of helped) if (t - h.t > 2500) { helped.delete(u); c.toast(thanks(h)); c.tone(988, .15, 'sine', .08); }
		if (tick++ % 20 || !on) return; for (const [s, q] of watch) if (t - q > ASK * 2.5) watch.delete(s); if (!watch.size) { look = ''; return; } const s = state(); if (s !== look) { look = s; send([...watch.keys()]); }
	}
	const list = () => net()?.on && c.pals() ? c.pals().friends().map(f => ({ u: f.u, n: clean(f.n), v: f.v, r: here(f.u) })) : [];
	function peekAt(u) { const r = here(u); if (!r) return null; if (ms() - (asked.get(r.id) ?? -1e9) > ASK) ask(r.id); const q = peek.get(u); return q && ms() - q.t < 6e4 ? readFarm(q.f, c.now()) : null; }
	return { go, home, wish, busy, onEvent, frame, list, peekAt, get visit() { return visit; }, get farm() { return visit?.farm || null; } };
}
