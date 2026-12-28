// The real Seoul: its weather, disasters and how busy its emergency lines are right now. Every player's browser asks by itself,
// with nothing but the city's coordinates in the question; nobody needs a key.
// - weather: what was measured last at Gimpo Airport (hourly, more often when it changes), from the archive of the Iowa
//   Environmental Mesonet. A forecast model, Open-Meteo (CC BY 4.0), fills in what an airport does not report: lying snow and
//   the rain of the last hours. It also stands in when the measurement is missing or too old. Asked every 10 minutes.
// - earthquakes: the USGS feed of the last hour. It takes a while until one is listed, so in the game it comes exactly
//   LATE seconds after the real one: that way it starts at the same moment on every screen.
// Nothing here is ever invented. Without an answer the last sky that was real stays for a day, without its disasters; after that it is a fair day.
import { today } from './calendar.js';

const LAT = 37.5665, LON = 126.978, KEY = 'eungaecity_seoul', EVERY = 600, LOOK = 150, OLD = 3 * 3600, KEEP = 24 * 3600, LATE = 1800, SHAKE = 75;
const SKY = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&timezone=Asia%2FSeoul&wind_speed_unit=ms&past_hours=24&forecast_hours=1`
	+ '&current=temperature_2m,apparent_temperature,weather_code,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m,wind_gusts_10m&hourly=precipitation,snowfall,snow_depth';
const GIMPO = 'https://mesonet.agron.iastate.edu/json/current.py?station=RKSS&network=KR__ASOS', SEEN = 4500; // seconds a measurement counts
const QUAKES = 'https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_hour.geojson';
const FAIR = { t: 0, temp: 0, feel: 0, code: 1, cloud: 25, mm: 0, wind: 2, gust: 4, from: 270, r3: 0, r12: 0, s24: 0, depth: 0 }; // nothing is known
const num = Number.isFinite, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sum = l => (l || []).reduce((a, v) => a + (num(v) ? v : 0), 0);

// what Open-Meteo says, made short: { t: unix seconds, temp, feel, code, cloud, mm: per hour, wind, gust: m/s, from: degrees, r3, r12: mm of rain, s24: cm of new snow, depth: cm lying }
export function readSky(j, t) {
	const c = j?.current, h = j?.hourly || {}; if (!c || !num(c.weather_code) || !num(c.temperature_2m)) return null;
	const depth = (h.snow_depth || []).filter(num).pop() || 0, n = (v, d = 0) => num(v) ? v : d;
	return { t, temp: c.temperature_2m, feel: n(c.apparent_temperature, c.temperature_2m), code: c.weather_code, cloud: n(c.cloud_cover, 50), mm: n(c.precipitation) * 3600 / n(c.interval, 900), wind: n(c.wind_speed_10m), gust: n(c.wind_gusts_10m), from: n(c.wind_direction_10m), r3: sum(h.precipitation?.slice(-3)), r12: sum(h.precipitation?.slice(-12)), s24: sum(h.snowfall?.slice(-24)), depth: depth * 100 };
}
// the report of an airport (METAR), made short: { t, temp, wind, gust, from, cloud, vis: metres, code, mm }. now: unix seconds
export function readAirport(j, now) {
	const o = j?.last_ob, t = Date.parse(o?.utc_valid) / 1000; if (!o?.raw || !num(t) || now - t > SEEN || t - now > 600) return null;
	const w = o.raw.split(/ (?:NOSIG|BECMG|TEMPO|RMK)/)[0].split(/\s+/).slice(2), find = r => { for (const q of w) { const m = r.exec(q); if (m) return m; } return null; };
	const T = find(/^(M?)(\d\d)\/(?:M?\d\d)?$/), W = find(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS)$/); if (!T) return null;
	const u = W?.[4] === 'MPS' ? 1 : .5144, wind = W ? W[2] * u : null, clear = !!find(/^(CAVOK|SKC|CLR|NSC|NCD)$/), V = find(/^(\d{4})$/), sky = { FEW: 20, SCT: 45, BKN: 75, OVC: 100 };
	const cloud = clear ? null : Math.max(0, ...w.map(q => sky[q.slice(0, 3)] && /^\w{3}(\d{3}|\/)/.test(q) ? sky[q.slice(0, 3)] : /^VV/.test(q) ? 100 : 0));
	const P = find(/^([+-]?)(?:SH|TS|FZ|BL|DR)*((?:DZ|RA|SN|SG|PL|GR|GS)+)$/), snow = P && /SN|SG/.test(P[2]), k = P ? { '-': 0, '': 1, '+': 2 }[P[1]] : -1, storm = !!find(/^[+-]?TS/);
	const fog = !!find(/^(FZ|PR)?FG$/); return { t, temp: T[2] * (T[1] ? -1 : 1), wind, gust: W?.[3] ? W[3] * u : null, from: W && W[1] !== 'VRB' ? +W[1] : null, clear, cloud, vis: V ? +V[1] : 9999, code: storm ? 95 : snow ? [71, 73, 75][k] : P ? [61, 63, 65][k] : fog ? 45 : 0, mm: P ? (snow ? [.4, 1.2, 3] : [1, 5, 20])[k] : 0 };
}
// the model corrected by what was really seen
export function join(s, o) {
	if (!o) return s; return { ...s, temp: o.temp, feel: s.feel + o.temp - s.temp, code: o.code, mm: o.mm, wind: o.wind ?? s.wind, gust: o.gust ?? (o.wind === null ? s.gust : o.wind * 1.5), from: o.from ?? s.from, cloud: o.clear ? Math.min(20, s.cloud) : o.cloud, vis: o.vis };
}
const SNOWY = c => c >= 71 && c <= 77 || c === 85 || c === 86, WET = c => c >= 51 && c <= 67 || c >= 80 && c <= 82 || c >= 95;
// the game's weather for it, without disasters (WMO weather codes)
export const kindOf = s => s.code >= 95 || WET(s.code) && s.mm >= 15 ? 'storm' : SNOWY(s.code) ? 'snow' : WET(s.code) ? 'rain' : s.code === 45 || s.code === 48 ? 'fog' : s.cloud > 60 ? 'cloudy' : 'clear';
// a disaster only when Seoul has one, by the limits of the Korean weather service: wind of a typhoon warning in the typhoon months, rain of a heavy rain warning, 5 cm of new snow in a day
export function disasterOf(s, month) {
	if (month >= 6 && month <= 10 && (s.gust >= 26 || s.wind >= 21) && WET(s.code)) return 'typhoon';
	if (WET(s.code) && (s.r3 >= 90 || s.r12 >= 180)) return 'flood';
	if (SNOWY(s.code) && s.s24 >= 5) return 'blizzard';
	return null;
}
// how strongly an earthquake is felt in Seoul (Mercalli, after Esteva and Rosenblueth): below 2 nobody notices
export function felt(mag, lat, lon, deep) {
	const r = Math.PI / 180, a = Math.sin((lat - LAT) * r / 2) ** 2 + Math.cos(lat * r) * Math.cos(LAT * r) * Math.sin((lon - LON) * r / 2) ** 2, km = 12742 * Math.asin(Math.sqrt(a));
	return { km, mmi: 8.16 + 1.45 * mag - 2.46 * Math.log(Math.max(10, Math.hypot(km, deep || 0))) };
}
export function readQuakes(j) {
	const out = [];
	for (const f of j?.features || []) {
		const p = f.properties || {}, [lon, lat, deep] = f.geometry?.coordinates || []; if (p.type !== 'earthquake' || ![p.mag, p.time, lon, lat].every(num)) continue;
		const { km, mmi } = felt(p.mag, lat, lon, deep); if (mmi >= 2) out.push({ id: Math.floor(p.time / 1000) % 1e6, at: p.time / 1000 + LATE, mag: p.mag, km, k: clamp((mmi - 1.5) / 5, .15, 1) });
	}
	return out.sort((a, b) => b.k - a.k);
}
// how much more or less than usual happens in a big city at this hour: quiet before dawn, most in the evening rush. A rounded shape, not a count
const BUSY = [.5, .4, .35, .35, .4, .55, .75, 1.05, 1.3, 1.1, 1.05, 1.1, 1.1, 1.15, 1.25, 1.3, 1.35, 1.45, 1.6, 1.35, 1.2, 1.15, 1, .75];

// c: { now(): seconds, get(url) → JSON }
export function createSeoul(c) {
	let sky = null, quakes = [], next = 0, nextQ = 0, busy = false, busyQ = false, first = true, storm = null; // first: the first question is not answered yet
	try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && num(o.t) && num(o.temp) && num(o.code)) sky = o; } catch { }
	const get = c.get || (async url => { const a = new AbortController(), t = setTimeout(() => a.abort(), 15000); try { const r = await fetch(url, { signal: a.signal, cache: 'no-store', referrerPolicy: 'no-referrer' }); if (!r.ok) throw new Error('seoul ' + r.status); return await r.json(); } finally { clearTimeout(t); } });
	async function ask() {
		busy = true; const t = c.now();
		const [a, b] = await Promise.allSettled([get(SKY), get(GIMPO)]), o = b.status === 'fulfilled' ? readAirport(b.value, t) : null; let s = a.status === 'fulfilled' ? readSky(a.value, t) : null;
		if (o) s = join(s || { ...(sky && t - sky.t < OLD ? sky : FAIR), t, feel: o.temp, temp: o.temp }, o);
		 if (s) { sky = s; try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { } }
		next = c.now() + (s ? EVERY : 120); busy = first = false; // a failed question is asked again sooner
	}
	async function askQuakes() { // more often than the sky: it must be known before its moment comes
		busyQ = true; try { const l = readQuakes(await get(QUAKES)), t = c.now(); quakes = [...l, ...quakes.filter(q => q.at > t - SHAKE && !l.some(o => o.id === q.id))]; } catch { }
		nextQ = c.now() + LOOK; busyQ = false;
	}
	ask(); askQuakes(); // at once, so that the answer is there when the game starts
	const fresh = () => { const d = sky ? c.now() - sky.t : Infinity; return d < OLD && d > -600; };
	const last = () => { const d = sky ? c.now() - sky.t : Infinity; return d < KEEP && d > -600 ? sky : FAIR; };
	const out = {
		update() { if (!busy && c.now() >= next || next - c.now() > EVERY * 2) { if (!busy) ask(); } if (!busyQ && (c.now() >= nextQ || nextQ - c.now() > LOOK * 2)) askQuakes(); },
		get waiting() { return first && !fresh(); },
		get on() { return fresh(); }, get sky() { return fresh() ? sky : null; },
		kind: () => kindOf(last()),
		// a disaster lasts as long as it does in Seoul: { k, id, e: seconds since it was seen here }. The start is rounded to ten minutes, so that players agree
		disaster() { const k = fresh() ? disasterOf(sky, today().m) : null; if (k !== (storm?.k || null)) storm = k && { k, at: Math.floor(c.now() / 600) * 600 }; return storm && { k, id: storm.at % 1e6, e: Math.max(0, c.now() - storm.at) }; },
		quake() { const t = c.now(), q = quakes.find(o => t >= o.at && t < o.at + SHAKE); return q ? { ...q, e: t - q.at } : null; },
		// light, clouds and wind as they are, on top of the look of the kind of weather
		tune(W) {
			const s = last(), k = s.cloud / 100, open = !W.rain && !W.snow && W.fog < 5, wind = Math.min(1.1, s.wind / 30 / .62); // .62: the middle of the gusts in weather.js
			return { ...W, ...(open ? { cover: .12 + .6 * k, sun: 1 - .5 * k * k, grey: .5 * k * k, fog: Math.max(1 + .6 * k, Math.min(6, 9000 / (s.vis || 9999))) } : {}), ...(W.snow && !W.dur ? { snow: clamp(.25 + s.mm * .25, .25, .8) } : {}), wind: W.dur ? Math.max(W.wind || 0, wind) : wind, quiet: s.code < 95 };
		},
		lying: () => last().depth < 1 ? 0 : clamp(.15 + last().depth / 12, 0, 1), // 0..1, like st.snow
		get to() { const a = (last().from + 180) * Math.PI / 180; return Math.atan2(-Math.cos(a), Math.sin(a)); }, // where the wind blows, as the angle weather.js uses; north is -z
		temp: () => fresh() ? `${Math.round(sky.temp) || 0}°` : '',
		// accidents: how often against the usual, and how many of them burn
		busy() { const q = today(), s = fresh() ? sky : null, wet = s && (SNOWY(s.code) || s.depth >= 1 && s.temp < 1) ? 1.5 : s && WET(s.code) ? 1.25 : 1; return BUSY[Math.floor(q.sec / 3600)] * wet; },
		fire: () => [11, 12, 1, 2, 3, 4].includes(today().m) && !(fresh() && WET(sky.code)) ? .45 : .25, // the dry half of the year
		// very hot or very cold: { id, title, text }, for one message a day
		extreme() {
			if (!fresh()) return null; const n = today().n, t = Math.round(sky.temp);
			if (sky.temp <= -12) return { id: 'cold' + n, title: '한파 안내', text: `지금 서울이 영하 ${-t}도예요. 따뜻하게 입고 나가세요.` };
			if (sky.feel >= 33) return { id: 'hot' + n, title: '폭염 안내', text: `지금 서울 체감온도가 ${Math.round(sky.feel)}도예요. 물을 자주 드세요.` };
			return null;
		},
		alert: (k, W) => k === 'blizzard' && sky.s24 < 20 ? ['대설 주의', `서울에 하루 동안 눈이 ${Math.round(sky.s24)}cm 왔어요. 천천히 운전하세요.`] : W.alert,
	};
	return out;
}
