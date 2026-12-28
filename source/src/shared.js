// One world for everybody online: the same time of day, weather and disasters on every screen.
// Without a message everything follows from the real time, so players agree without talking: the clock is the one in Seoul (daytime.js).
// What an admin changes is one retained message on <room>/w. The newest wins, players who join later read it too, and
// everyone keeps a copy and puts it back if the public broker forgot it. Only admins send one, and only theirs is believed.
import { setNow, SEASONS } from './calendar.js';
import { seoulMinutes, weekday } from './daytime.js';
const KEY = 'eungaecity_world', DAY = 1440, MAX_HOLD = 3600; // seconds that stopped or fast time and pinned weather last at most, in case nobody undoes them
export const PACE = { 0: 0, 1: 1 / 60, 4: 1 }; // minutes on the clock per second: stopped, as in Seoul, a day in 24 minutes
const num = Number.isFinite, mod = (a, b) => (a % b + b) % b;

let ahead = 0; // seconds to add to this device's clock; for phones that are set wrong
// the time in a web server's answer; whole seconds, so small differences are left alone
export function serverTime(date) { const d = Date.parse(date || '') / 1000 + .5 - Date.now() / 1000; if (num(d)) ahead = Math.abs(d) > 2 ? d : 0; }

// c: { S, WX, online: { on, room, putWorld(m) }, isAdmin(), at(): where the admin is }
export function createShared(c) {
	const { S, WX, online } = c;
	let w = {}, served = 0, room = null, sendT = 0, backT = 0; // w: { t: sent (ms), m: game minute at `at`, at (s), sp: speed, wx: { k, id, at, x, z, hold }, nd: 1 = no disasters, se: season an admin picked, na, sa: when (s) }. All of it is over after MAX_HOLD, then Seoul is back
	const now = () => Date.now() / 1000 + ahead; setNow(() => now() * 1000);
	const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
	const keep = () => { try { localStorage.setItem(KEY, JSON.stringify({ room, w })); } catch { } };
	function clean(m) {
		if (!m || !num(m.t) || m.t > now() * 1000 + 36e5) return null;
		const r = { t: m.t, ad: 1 };
		if (num(m.m) && num(m.at)) { r.m = m.m; r.at = m.at; r.sp = [0, 1, 4].includes(m.sp) ? m.sp : 1; }
		if (m.wx && Object.hasOwn(WX, m.wx.k) && [m.wx.id, m.wx.at, m.wx.x, m.wx.z].every(num)) r.wx = { k: m.wx.k, id: m.wx.id, at: m.wx.at, x: m.wx.x, z: m.wx.z, hold: m.wx.hold ? 1 : 0 };
		if (m.nd && num(m.na)) { r.nd = 1; r.na = m.na; }
		if (typeof m.se === 'string' && Object.hasOwn(SEASONS, m.se) && num(m.sa)) { r.se = m.se; r.sa = m.sa; }
		return r;
	}
	const speed = () => w.at === undefined || now() - w.at > MAX_HOLD ? 1 : w.sp;
	// minutes since 1970 in Seoul; for an hour after an admin set the clock, the ones that follow from that
	function minutes() {
		const e = w.at === undefined ? Infinity : Math.max(0, now() - w.at); return e > MAX_HOLD ? seoulMinutes(now() * 1000) : w.m + e * PACE[w.sp];
	}
	function send(p) {
		if (!online.on || !c.isAdmin()) return false;
		w = { ...w, ...p, t: Math.max(Math.round(now() * 1000), (w.t || 0) + 1), ad: 1 }; keep();
		sendT ||= setTimeout(() => { sendT = 0; if (online.on && c.isAdmin()) { served = w.t; online.putWorld(w); } }, 250); // a slider moves many times a second
		return true;
	}
	return {
		now, minutes, speed, get on() { return online.on; }, get quiet() { return !!w.nd && now() - w.na < MAX_HOLD; }, get season() { return now() - w.sa < MAX_HOLD ? w.se : undefined; }, get held() { return !!(w.wx?.hold && now() < w.wx.at + MAX_HOLD); },
		// what the sky does now: { k, e: seconds since it began, id, x, z }; x is missing when nobody chose the place
		weather(slotLength, draw, rest = 'cloudy') { // rest: what follows a disaster
			const t = now(), s = Math.floor(t / slotLength), x = w.wx; let until = 0;
			if (x) {
				const D = WX[x.k].dur, e = Math.max(0, t - x.at); until = x.at + (x.hold ? MAX_HOLD : D || 900);
				if (t < until) return D && e > D && ['tornado', 'quake'].includes(x.k) ? { k: rest, e: e - D, id: x.id + .5 } : { ...x, e };
			}
			const from = s * slotLength, k = draw(s), D = WX[k].dur, e = t - from;
			return D && (e > D || until > from) ? { k: rest, e, id: s + .5 } : { k, e, id: s }; // a disaster that was hidden behind the admin's weather does not begin halfway
		},
		setTime: clock => send({ m: Math.floor(minutes() / DAY) * DAY + clock, at: now(), sp: speed() }),
		skipDay: clock => send({ m: (Math.floor(minutes() / DAY) + 1) * DAY + clock, at: now(), sp: speed() }),
		setSpeed: sp => send({ m: minutes(), at: now(), sp }),
		setWeather: k => { const p = c.at(); return send({ wx: { k, id: 1 + Math.floor(Math.random() * 1e6), at: now(), x: Math.round(p.x), z: Math.round(p.z), hold: 0 } }); },
		hold: (on, cur) => send({ wx: { ...cur, hold: on ? 1 : 0, at: now() - Math.min(cur.e, on ? 600 : (WX[cur.k].dur || 900) - 1) } }),
		setSeason: k => send({ se: k, sa: now() }),
		setQuiet: on => send({ nd: on ? 1 : 0, na: now() }),
		receive(m) { if (!m?.ad) return; const n = clean(m); if (!n) return; served = Math.max(served, n.t); if (n.t > (w.t || 0)) { w = n; keep(); } },
		onStatus(s) {
			clearTimeout(backT);
			if (room !== online.room) { room = online.room; const o = read(); w = o.room === room && clean(o.w) || {}; }
			if (s === 'connecting') served = 0;
			if (s === 'on') backT = setTimeout(() => { if (online.on && w.t && served < w.t) online.putWorld(w); }, 5000 + Math.random() * 5000); // not everyone at once
		},
		clock: () => mod(minutes(), DAY), day: () => weekday(minutes()),
	};
}
