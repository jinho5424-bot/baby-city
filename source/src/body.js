// The body changes with the life one leads: food puts weight on, work at a gym (workout.js) builds muscle, running takes weight off.
//   S.bod = { f: -1 thin .. 0 as made .. 1 heavy, m: 0 .. 1 muscle, off: the player wants his body to stay as he made it }
// What one sees is added to the sliders of the fitting room (shaped(), read by fitting.js), so it costs nothing per frame, needs no
// memory of its own, and reaches other players with the look that is sent anyway.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, pos = v => Math.max(0, v);
export const RATE = { over: .09, rich: .03, back: .06, rest: .004, run: .022, starve: .05, waste: .03, set: .05 }; // per 100 of hunger, per minute, per set
const WORDS = [[f => f > .7, '아주 통통해요'], [f => f > .35, '통통해요'], [(f, m) => m > .7, '근육이 아주 커요'], [(f, m) => m > .35, '근육이 탄탄해요'], [f => f > .12, '살이 조금 붙었어요'], [f => f < -.5, '많이 말랐어요'], [f => f < -.15, '날씬해요'], [(f, m) => m > .1, '몸이 단단해지고 있어요'], [() => true, '보통 몸이에요']];

export function createBody(c) { // c: { S, game, toast, changed(): the look has to be worked out again, woman() }
	const { S, game } = c, B = () => S.bod ||= { f: 0, m: 0 }, on = () => !B().off; let shown = null, late = 0;
	const kg = () => { const { f, m } = B(); return (c.woman() ? 56 : 68) + (f > 0 ? f * 38 : f * 13) + m * 14; };
	const word = () => { const { f, m } = B(); return (f > .35 && m > .5 ? '덩치가 크고 힘이 세요' : WORDS.find(([t]) => t(f, m))[1]); };
	let key = ''; function move(df, dm) { // every change goes through here
		if (!on()) return; const b = B(), was = kg(); b.f = clamp(b.f + df, -1, 1); b.m = clamp(b.m + dm, 0, 1);
		const k = Math.round(b.f * 20) + ',' + Math.round(b.m * 20); if (k !== key) { key = k; c.changed(); }
		shown ??= was; if (Math.abs(kg() - shown) >= 1) late ||= game.time + 1.4; // told once the word about the food itself is gone
	}
	// n: how much hunger it stills; rich: 0 plain food, 1 fried or sweet; protein: muscles grow better for a while
	function eat(n, rich = 0, protein = false) {
		const h = S.hunger ?? 100, over = pos(h + n - 100); S.hunger = Math.min(100, h + n); if (protein) game.proteinT = game.time + 240;
		move(over / 100 * RATE.over * (1 + rich * .4) + n / 100 * RATE.rich * rich + (B().f < 0 ? Math.min(-B().f, n / 100 * RATE.back) : 0), 0);
	}
	// the end of a set: k 0 dumbbells, 1 treadmill, 2 sandbag; q: how well it went, 0-1
	function train(k, q) {
		const b = B(), was = kg(), m0 = b.m, pro = game.proteinT > game.time ? 1.5 : 1, grow = RATE.set * (1 - .6 * b.m) * q * pro;
		move(-Math.min(pos(b.f + .35), [.015, .06, .03][k] * q), [1, 0, .5][k] * grow); shown = kg(); late = 0;
		return { kg: kg() - was, m: b.m - m0, pro: pro > 1 };
	}
	function update(dt, running) {
		const b = B(), m = dt / 60; if (S.hunger <= 0) move(b.f > -.8 ? -RATE.starve * m : 0, -RATE.waste * m); else if (b.f > -.35 && running) move(-RATE.run * m, 0); else if (b.f > 0) move(-Math.min(b.f, RATE.rest * m), 0);
		if (late && game.time > late) { late = 0; const up = kg() > shown; shown = kg(); c.toast(`⚖️ ${Math.round(kg())}kg · ${up ? '살이 붙었어요' : '살이 빠졌어요'}`); }
	}
	// the sliders of the fitting room with the life one leads on top. The body may go a little past what the sliders reach
	function shaped(s = {}) {
		const { f, m } = B(); if (!on() || Math.abs(f) < .025 && m < .025) return s; const o = { ...s }, u = pos(f), t = pos(-f), add = (k, v) => { if (v) o[k] = clamp((+s[k] || 0) + v, -1, 1.4); };
		add('fat', u * .95 - t * .8); add('belly', u * .9 - t * .3 - m * .25); add('chest', m * .95 - t * .25); add('arms', m * .95 - t * .35); add('legs', u * .15 + m * .55 - t * .3); add('cheek', u * .8 - t * .5); add('face', u * .45 - t * .2); return o;
	}
	return { eat, train, update, shaped, kg, word, get f() { return B().f; }, get m() { return B().m; }, get on() { return on(); }, set on(v) { B().off = !v; key = ''; shown = null; c.changed(); }, get protein() { return pos((game.proteinT || 0) - game.time); }, speed: () => on() ? 1 - .1 * pos(B().f) : 1, power: () => on() ? 1 + .25 * B().m : 1 };
}
