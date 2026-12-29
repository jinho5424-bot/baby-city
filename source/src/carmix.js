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
