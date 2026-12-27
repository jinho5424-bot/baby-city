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

// What dying costs: a share of the cash in hand. Savings are safe. Admins lose nothing, endless cash or not (endless cash would hand out money nobody had).
export const DEATH_LOSS = { player: .1, other: .05, reset: 0 }; // killed by another player (who gets it), any other death, starting over from the menu
export const deathLoss = (S, how) => S.admin || endless(S) || !(S.cash > 0) ? 0 : Math.floor(S.cash * DEATH_LOSS[how]);
