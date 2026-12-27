// The player's cash. S.cash stays an ordinary number everywhere, but while on() is true it reads ENDLESS and nothing spent is taken away.
// The real money waits underneath: what is earned meanwhile is added to it, it is what gets saved, ranked and sent out, and it is back once on() is false.
export const ENDLESS = 9e12; // finite on purpose, so that no sum anywhere turns into NaN; far above every price
export const endless = S => S.cash >= ENDLESS;
export function createPurse(S, on) {
	let own = Number.isFinite(S.cash) ? S.cash : 0;
	Object.defineProperty(S, 'cash', {
		enumerable: true, configurable: true,
		get: () => on() ? ENDLESS : own,
		set: v => { if (!on()) own = v; else if (v > ENDLESS) own += v - ENDLESS; },
	});
	return { own: () => own, save: () => ({ ...S, cash: own }) };
}
