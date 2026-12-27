// The real date, the season that belongs to it, and the festivals that come back every year. All of it follows Korean time, so everybody
// sees the same day, and nobody has to switch anything on or off. The hours in the game run faster than real ones; the date does not.
const HOUR = 36e5, DAY = 24 * HOUR, KST = 9 * HOUR;
let source = () => Date.now();
export const setNow = f => { source = f; }; // milliseconds; shared.js knows the time better than a device whose clock is wrong
export const now = () => source();
export const dayNumber = (y, m, d) => Math.floor(Date.UTC(y, m - 1, d) / DAY);
const fromDay = n => { const d = new Date(n * DAY); return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), w: d.getUTCDay(), n }; };
// { y, m: 1..12, d, w: 0 = Sunday, n: day number, sec: seconds since midnight }
export function today(t = now()) { const k = t + KST, n = Math.floor(k / DAY); return { ...fromDay(n), sec: (k - n * DAY) / 1000 }; }
const W = '일월화수목금토';
export const dateText = (q = today()) => `${q.m}월 ${q.d}일 ${W[q.w]}요일`, dateShort = (q = today()) => `${q.m}월 ${q.d}일 (${W[q.w]})`;

export const SEASONS = { spring: { name: '봄', icon: '🌸', x: 3.4 }, summer: { name: '여름', icon: '☀️', x: 6.6 }, autumn: { name: '가을', icon: '🍁', x: 9.85 }, winter: { name: '겨울', icon: '❄️', x: .5 } }; // x: the moment of the year it looks like when somebody picks it by hand
export const seasonOf = m => m < 3 || m === 12 ? 'winter' : m < 6 ? 'spring' : m < 9 ? 'summer' : 'autumn';
export const yearPart = (q = today()) => q.m - 1 + (q.d - 1) / 31; // 0 = January 1, 12 = the end of December

// days of the old Korean calendar that are holidays, worked out by the browser; the table is for browsers that can't
const TABLE = { seollal: { 2027: [2, 7], 2028: [1, 27], 2029: [2, 13], 2030: [2, 3] }, chuseok: { 2027: [9, 15], 2028: [10, 3], 2029: [9, 22], 2030: [9, 12] } }, found = {};
function lunar(id, y) {
	const key = id + y; if (key in found) return found[key]; let r = null;
	try {
		const f = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' }), [m, d] = id === 'seollal' ? ['1', '1'] : ['8', '15'];
		if (f.resolvedOptions().calendar === 'dangi') for (let n = dayNumber(y, id === 'seollal' ? 1 : 9, 1), e = n + 62; n < e && r === null; n++) { const p = f.formatToParts(n * DAY); if (p.find(q => q.type === 'month')?.value === m && p.find(q => q.type === 'day')?.value === d) r = n; }
	} catch { }
	const t = TABLE[id][y]; if (r === null && t) r = dayNumber(y, ...t); return found[key] = r;
}
const fixed = (m, d) => y => dayNumber(y, m, d);

// day(y): the day itself, before / after: how many days around it the festival lasts. gift: money, once a year. sky: fireworks in the evening.
// deco: what hangs on the lamp posts (yearly.js). Christmas has its own city, race and presents (xmas.js)
export const FESTIVALS = [
	{ id: 'newyear', icon: '🎆', name: '새해', hi: '새해 복 많이 받으세요', day: fixed(1, 1), before: 1, after: 6, gift: 200000, sky: true, deco: 'star' },
	{ id: 'seollal', icon: '🧧', name: '설날', hi: '설날 세뱃돈 받아 가세요', day: y => lunar('seollal', y), before: 1, after: 2, gift: 200000, deco: 'lantern' },
	{ id: 'valentine', icon: '💝', name: '밸런타인데이', hi: '달콤한 하루 보내세요', day: fixed(2, 14), before: 1, after: 1, gift: 50000, deco: 'heart' },
	{ id: 'blossom', icon: '🌸', name: '벚꽃 축제', hi: '벚꽃이 활짝 피었어요', day: fixed(4, 5), before: 4, after: 9, gift: 80000, deco: 'flower' },
	{ id: 'children', icon: '🎈', name: '어린이날', hi: '오늘은 어린이 세상', day: fixed(5, 5), before: 1, after: 2, gift: 150000, sky: true, deco: 'balloon' },
	{ id: 'summer', icon: '🎇', name: '여름 불꽃축제', hi: '밤마다 불꽃이 터져요', day: fixed(8, 1), before: 0, after: 9, gift: 80000, sky: true, deco: 'star' },
	{ id: 'chuseok', icon: '🌕', name: '추석', hi: '풍성한 한가위 보내세요', day: y => lunar('chuseok', y), before: 2, after: 2, gift: 200000, deco: 'lantern' },
	{ id: 'halloween', icon: '🎃', name: '할로윈', hi: '사탕 줄래, 장난칠래?', day: fixed(10, 31), before: 7, after: 0, gift: 80000, deco: 'pumpkin' },
	{ id: 'xmas', icon: '🎄', name: '크리스마스', hi: '메리 크리스마스', day: fixed(12, 25), before: 24, after: 12, gift: 150000, own: true },
];
// this year's (or last or next year's) turn of a festival: { f, y, from, day, to } in day numbers
const turn = (f, y) => { const day = f.day(y); return day === null ? null : { f, y, day, from: day - f.before, to: day + f.after }; };
export function running(n = today().n) { const y = fromDay(n).y, out = []; for (const f of FESTIVALS) for (const k of [y - 1, y, y + 1]) { const t = turn(f, k); if (t && n >= t.from && n <= t.to) out.push(t); } return out; }
export function coming(n = today().n) { const y = fromDay(n).y, out = []; for (const f of FESTIVALS) for (const k of [y, y + 1]) { const t = turn(f, k); if (t && t.from > n) { out.push(t); break; } } return out.sort((a, b) => a.from - b.from); }
export const isOn = id => running().some(t => t.f.id === id);
export const dayText = n => { const q = fromDay(n); return `${q.m}월 ${q.d}일`; };
// the days of a month for the phone: { first: weekday of the 1st, days }
export const month = (y, m) => ({ first: fromDay(dayNumber(y, m, 1)).w, days: dayNumber(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1, 1) - dayNumber(y, m, 1) });
