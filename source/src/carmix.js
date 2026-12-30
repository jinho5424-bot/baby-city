// Which cars drive around town: mostly the ones everybody has, now and then something expensive, rarely a supercar.
// Used by the real cars near the player (near) and by the traffic further off (flow.js), which also brings the supercars in and takes them away again.
export const SUPERS = ['yunseul', 'haetae', 'kalsae', 'solgae', 'mir'];
const DAILY = { sedan: 30, suv: 19, taxi: 17, hatch: 14, van: 9, luxury: 7, sport: 4 };
// computers also get these; on phones every further model would cost memory
const MORE = { outdoor: 7, citySuv: 6, bigSuv: 6, coupeSuv: 5, minivan: 3, gwagon: 2, retro: 1.5, zcoupe: 1.5, roadster: 1.5, legend: 1 };
// n names, spread evenly: at every point the list so far is as close to the shares as it can be
function spread(n, more) {
	const share = more ? { ...DAILY, ...MORE } : DAILY, keys = Object.keys(share), sum = keys.reduce((s, k) => s + share[k], 0), got = Object.fromEntries(keys.map(k => [k, 0])), out = [];
	for (let i = 0; i < n; i++) { const k = keys.reduce((a, b) => share[b] / sum * (i + 1) - got[b] > share[a] / sum * (i + 1) - got[a] ? b : a); got[k]++; out.push(k); }
	return out;
}
// real cars stay around the player all the time, so no supercar here: it would follow him about. One superbike where there is room for it
export const near = (n, has = () => true, more = false) => spread(n, more).map((t, i) => i === 19 ? 'superbike' : t).filter(has);
// one supercar in 40 cars; a different one every time
export function flow(n, has = () => true, more = false) {
	const out = spread(n, more), S = SUPERS.filter(has); if (S.length) for (let i = 18, k = 0; i < n; i += 40, k++) out[i] = S[k % S.length];
	return out.filter(has);
}
export const LOT = ['sedan', 'suv', 'hatch']; // for sale in front of the dealer
// parked at the side of the street, locked (theft.js): good cars more often than in the traffic, a supercar in twelve
const KERB = { sedan: 24, hatch: 13, suv: 17, van: 8, sport: 14, luxury: 15 }, KERB_MORE = { citySuv: 7, coupeSuv: 7, bigSuv: 7, outdoor: 5, gwagon: 5, zcoupe: 4, roadster: 4, legend: 4, retro: 2, minivan: 2 };
export function kerbType(rand, phone, has) {
	if (rand() < 1 / 12) { const S = SUPERS.filter(has); if (S.length) return S[rand() * S.length | 0]; }
	const m = phone ? KERB : { ...KERB, ...KERB_MORE }, L = Object.keys(m).filter(has); let r = rand() * L.reduce((s, k) => s + m[k], 0); for (const k of L) if ((r -= m[k]) <= 0) return k; return L[0];
}
// the three cars somebody is looking for in this stretch of time: an ordinary one, a fine one, a supercar
export const wanted3 = (n, hash) => [['sedan', 'hatch', 'suv', 'van'], ['sport', 'luxury'], SUPERS].map((L, i) => L[hash(n * 3 + i + 1) * L.length | 0]);
