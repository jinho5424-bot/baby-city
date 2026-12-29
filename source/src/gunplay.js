// How every gun is handled: one timeline per gun for reloading, working the action after a shot, and where the free hand goes.
// Gun space is that of makeGun() in models.js: +z muzzle, +y up, +x the gun's left side. main.js moves the first-person arms by
// these numbers, motion.js the bodies (its pose field s.rl), and online.js the other players.
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t, ease = t => t * t * (3 - 2 * t);
// value at time t of [time, value, time, value ...]; flat before the first and after the last
const key = (t, k) => { if (t <= k[0]) return k[1]; for (let i = 2; i < k.length; i += 2) if (t < k[i]) return lerp(k[i - 1], k[i + 1], ease((t - k[i - 2]) / (k[i] - k[i - 2]))); return k[k.length - 1]; };

// T: seconds for a reload with a round still in the chamber; E: extra when it was fired empty; fore: where the free hand rests;
// knob: what it pulls or presses to chamber a round; mag: where it takes the magazine; down: which way that comes out; port: where cases fly out; charge: what the hand works at the end
export const GUNS = {
	pistol: { kind: 'mag', T: 1.35, E: .4, fore: [.012, -.045, .0], mag: [.0, -.12, -.045], down: [0, -.97, -.25], port: [-.016, .06, .015], stroke: .042, hold: true, charge: 'slide', drop: true, v: 360, drag: .0018, zero: 25, brass: [.0098, .019] },
	heavy: { knob: [.012, .058, -.04], kind: 'mag', T: 1.5, E: .45, fore: [.014, -.04, -.02], mag: [0, -.1, -.055], down: [0, -.96, -.26], port: [-.018, .035, -.01], stroke: .04, hold: true, charge: 'slide', drop: true, v: 430, drag: .0016, zero: 25, brass: [.0125, .033] },
	mp: { knob: [.035, .062, .11], kind: 'mag', T: 1.5, E: .45, fore: [.012, -.045, -.02], mag: [0, -.055, .06], down: [0, -.95, .3], port: [-.012, .072, .05], stroke: .035, charge: 'left', drop: true, v: 350, drag: .0018, zero: 25, brass: [.0098, .019] },
	smg: { knob: [.035, .105, .234], kind: 'mag', T: 1.75, E: .6, fore: [0, .055, .2], mag: [0, -.08, .11], down: [0, -.96, .28], port: [-.018, .06, .07], stroke: .06, charge: 'left', v: 390, drag: .0017, zero: 50, brass: [.0098, .019] },
	rifle: { knob: [.04, .045, .09], kind: 'mag', T: 1.95, E: .45, fore: [0, .058, .27], mag: [0, -.08, .11], down: [0, -.985, .17], port: [-.02, .055, .12], stroke: .06, hold: true, charge: 'catch', v: 900, drag: .00125, zero: 100, brass: [.0096, .045] },
	ak: { knob: [-.045, .065, .1], kind: 'mag', T: 2.2, E: .7, fore: [0, .042, .27], mag: [0, -.09, .15], down: [0, -.9, .42], rock: .45, port: [-.022, .058, .13], stroke: .08, charge: 'over', v: 715, drag: .0014, zero: 100, brass: [.0115, .039] },
	dmr: { knob: [.04, .045, .1], kind: 'mag', T: 2.1, E: .5, fore: [0, .035, .29], mag: [0, -.07, .12], down: [0, -.99, .12], port: [-.02, .07, .1], stroke: .07, hold: true, charge: 'catch', v: 830, drag: .0009, zero: 100, brass: [.012, .051] },
	lmg: { knob: [-.07, .08, .05], kind: 'belt', T: 4.6, E: .5, fore: [0, .02, .28], mag: [.03, -.09, .11], down: [.25, -.95, 0], port: [-.03, .045, .1], stroke: .07, charge: 'over', v: 900, drag: .00125, zero: 100, brass: [.0096, .045] },
	sniper: { kind: 'mag', T: 2.4, E: .95, fore: [0, .0, .24], mag: [0, -.13, .04], down: [0, -1, 0], port: [-.022, .07, -.0], stroke: .075, act: 'bolt', cycle: 1.02, bolt: [-.066, .03, -.05], v: 840, drag: .0009, zero: 100, brass: [.012, .054] },
	shotgun: { kind: 'shells', start: .42, each: .56, end: .34, E: .5, fore: [0, -.006, .35], gate: [0, -.03, .11], port: [-.02, .02, .1], stroke: .09, act: 'pump', cycle: .56, v: 400, drag: .006, zero: 25, hull: true, brass: [.0203, .062] },
	autoshotgun: { knob: [-.04, .062, .15], kind: 'mag', T: 3.3, E: .6, fore: [0, .012, .44], mag: [0, -.07, .165], down: [0, -.95, .3], port: [-.022, .05, .15], stroke: .06, hold: true, charge: 'over', v: 400, drag: .006, zero: 25, hull: true, brass: [.0203, .062] },
	dbshotgun: { lower: [0, -.075, .28], breech: [0, .085, .13], kind: 'break', T: 2.4, E: 0, fore: [0, -.008, .31], port: [0, .035, .1], v: 390, drag: .007, zero: 25, hull: true, brass: [.0203, .062] },
	revolver: { kind: 'cyl', T: 2.7, E: 0, fore: [.012, -.045, -.03], port: [.05, .035, .02], v: 380, drag: .0017, zero: 25, brass: [.0105, .032] },
	launcher40: { kind: 'drum', T: 3.4, E: 0, fore: [0, -.05, .34] },
	rocket: { tip: [0, .068, .42], kind: 'rocket', T: 2.8, E: 0, fore: [0, .045, .19] },
	nuke: { kind: 'rocket', T: 1, E: 0, fore: [0, .0, .1] },
	moneygun: { kind: 'rocket', T: 1, E: 0, fore: [.012, -.05, -.03] },
	gift: { kind: 'rocket', T: 1.7, E: 0, fore: [0, .0, .16] },
	blackhole: { kind: 'rocket', T: 2, E: 0, fore: [0, .0, .16] },
};
export const spec = type => GUNS[type];
// the fore-end of the guns measured on a real model, for the bodies in third person; the others keep the usual place (HOLD in motion.js)
const MEASURED = new Set(['smg', 'rifle', 'ak', 'dmr', 'lmg', 'shotgun', 'autoshotgun', 'dbshotgun']);
export const foreEnd = type => MEASURED.has(type) ? GUNS[type].fore : undefined;
const SLIDE = [.012, .075, -.05], BELT = [.2, -.4, -.12]; // out of sight, towards the left hip

// what moves, at one moment. x y z: the gun's place in view; pitch (muzzle up), roll (magazine well towards the left hand), yaw
export const rest = (o, G) => { o.x = o.y = o.z = o.pitch = o.roll = o.yaw = 0; o.hx = G?.fore[0] || 0; o.hy = G?.fore[1] || 0; o.hz = G?.fore[2] || 0; o.belt = 0; o.magOut = 0; o.magRock = 0; o.magSeen = 1; o.magHand = 0; o.slide = o.boltUp = o.pump = o.open = o.eject = o.cover = 0; o.head = 1; o.held = ''; o.right = 0; o.busy = 0; o.reload = false; return o; };
const hand = (o, a, b, t) => { o.hx = lerp(a[0], b[0], t); o.hy = lerp(a[1], b[1], t); o.hz = lerp(a[2], b[2], t); };
const path = (o, t, k) => { // [time, point, ...]; the point 'belt' is off the gun
	const P = p => p === 'belt' ? BELT : p; let i = 2; if (t <= k[0]) { hand(o, P(k[1]), P(k[1]), 0); o.belt = k[1] === 'belt' ? 1 : 0; return; }
	while (i < k.length - 2 && t > k[i]) i += 2;
	const u = ease(clamp((t - k[i - 2]) / (k[i] - k[i - 2]))); hand(o, P(k[i - 1]), P(k[i + 1]), u); o.belt = lerp(+(k[i - 1] === 'belt'), +(k[i + 1] === 'belt'), u);
};
const off = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

// ---- the timelines. R: { type, t, n (shells to load), empty }; returns o
export function sample(o, R) {
	const G = GUNS[R.type]; rest(o, G); if (!G) return o; const t = R.t, len = duration(R);
	if (G.kind === 'mag') {
		const T = G.T, u = t / T, k = key(t, [0, 0, T * .16, 1, len - .3, 1, len, 0]), long = G.fore[2] > .1; o.busy = k;
		o.pitch = k * (long ? .2 : .3); o.roll = k * (long ? .5 : .42) + key(u, [.68, 0, .73, .1, .8, 0]); o.x = -k * (long ? .02 : .05); o.y = k * (long ? .085 : .1) + key(u, [.69, 0, .73, .016, .8, 0]); o.z = k * .02;
		const g = G.mag, d = G.down, fast = G.drop && R.empty;
		if (fast) path(o, u, [0, G.fore, .13, G.fore, .3, 'belt', .42, 'belt', .6, off(g, d, .16), .7, g, .76, g, .92, G.fore]);
		else path(o, u, [0, G.fore, .14, g, .19, g, .27, off(g, d, .15), .4, 'belt', .48, 'belt', .62, off(g, d, .15), .7, g, .76, g, .92, G.fore]);
		o.magSeen = fast ? +(u < .15 || u > .44) : +(u < .39 || u > .49); o.magHand = u > .19 && u < .7 && !(fast && u < .4) ? 1 : 0;
		o.magRock = (G.rock || 0) * key(u, [.15, 0, .22, 1, .6, 1, .7, 0]);
		if (R.empty) {
			const a = T * .84, b = len - .22; if (G.hold) o.slide = 1;
			if (G.charge === 'slide') { path2(o, t, a, [G.fore, G.knob || SLIDE, G.knob || SLIDE, G.fore], b); o.slide = G.hold ? +(t < a + (b - a) * .55) : key(t, [a, 0, lerp(a, b, .5), 1, lerp(a, b, .55), 1, lerp(a, b, .62), 0]); }
			else if (G.charge === 'catch') { path2(o, t, a, [g, off(G.knob, [1, 0, 0], .008), G.knob, G.fore], b); o.slide = +(t < lerp(a, b, .55)); }
			else if (G.charge === 'left' || G.charge === 'over') { const p = G.knob, q = [p[0], p[1], p[2] - G.stroke]; path2(o, t, a, [g, p, q, G.fore], b); o.slide = key(t, [lerp(a, b, .34), 0, lerp(a, b, .62), 1, lerp(a, b, .68), 1, lerp(a, b, .74), 0]); if (G.charge === 'over') o.roll += key(t, [a, 0, lerp(a, b, .3), -.75, lerp(a, b, .75), -.75, b, 0]); }
			else if (G.act === 'bolt') cycle(o, G, t - T);
		}
	} else if (G.kind === 'belt') {
		const T = G.T, u = t / T, k = key(t, [0, 0, .4, 1, len - .35, 1, len, 0]); o.busy = k; o.pitch = k * .16; o.roll = k * .3; o.y = k * .07; o.x = -k * .03;
		const top = [.02, .12, -.05], g = G.mag, lid = [.03, .17, -.02];
		path(o, u, [0, G.fore, .09, top, .15, lid, .22, g, .26, g, .32, off(g, G.down, .16), .4, 'belt', .48, 'belt', .58, off(g, G.down, .16), .64, g, .7, [.05, .06, .05], .78, [.03, .075, .05], .83, lid, .88, top, .92, top, 1, G.fore]);
		o.cover = key(u, [.09, 0, .16, 1, .83, 1, .88, 0]); o.magSeen = +(u < .4 || u > .48); o.magHand = u > .26 && u < .64 ? 1 : 0; o.y += key(u, [.86, 0, .885, -.02, .93, 0]);
		if (R.empty) { const a = T * .94, b = len - .1; path2(o, t, a, [top, G.knob, off(G.knob, [0, 0, -1], G.stroke), G.fore], b); o.slide = key(t, [lerp(a, b, .34), 0, lerp(a, b, .62), 1, lerp(a, b, .7), 1, lerp(a, b, .78), 0]); }
	} else if (G.kind === 'shells') {
		const k = key(t, [0, 0, G.start * .8, 1, len - G.end, 1, len, 0]); o.busy = k; o.pitch = k * .2; o.roll = k * .8; o.y = k * .115; o.x = -k * .04;
		const s = (t - G.start) / G.each, i = Math.floor(s), f = s - i;
		if (t < G.start) path(o, t / G.start, [0, G.fore, .35, G.fore, 1, 'belt']);
		else if (i < R.n) { path(o, f, [0, 'belt', .12, 'belt', .56, off(G.gate, [0, -1, -.6], .07), .72, G.gate, .82, off(G.gate, [0, 0, 1], .05), .98, i === R.n - 1 ? off(G.gate, [0, -1, 0], .06) : 'belt']); o.held = f > .1 && f < .78 ? 'shell' : ''; const p = key(f, [.68, 0, .78, 1, .92, 0]); o.y += p * .008; o.roll += p * .04; }
		else path(o, clamp((t - G.start - R.n * G.each) / G.end), [0, off(G.gate, [0, -1, 0], .06), 1, G.fore]);
		if (R.empty) { const q = t - (len - G.E); if (G.act === 'pump') cycle(o, G, q + .12); else { o.slide = +(q < .22); if (q > 0) path(o, q / G.E, [0, G.fore, .4, [-.03, -.01, .04], .55, [-.03, .0, .04], 1, G.fore]); } }
	} else if (G.kind === 'cyl') {
		const u = t / G.T, k = key(u, [0, 0, .1, 1, .88, 1, 1, 0]); o.busy = k; const up = key(u, [.12, 0, .2, 1, .32, 1, .42, 0]);
		o.pitch = k * -.05 + up * 1.05 - key(u, [.42, 0, .5, .3, .72, .3, .8, 0]); o.roll = k * .5 - up * .2; o.y = k * .08 + up * .02; o.x = -k * .06; o.z = up * .03;
		o.open = key(u, [.08, 0, .15, 1, .82, 1, .87, 0]); o.eject = key(u, [.22, 0, .26, 1, .3, 1, .34, 0]);
		const c = [.062, .035, .0], b = [.062, .035, -.075];
		path(o, u, [0, G.fore, .07, [.045, .03, .02], .15, c, .2, [.062, .035, .085], .26, [.062, .035, .06], .32, [.062, .035, .085], .44, 'belt', .52, 'belt', .66, b, .74, off(b, [0, 0, 1], .05), .78, b, .82, [.075, .035, .02], .87, [.045, .035, .02], 1, G.fore]);
		o.held = u > .5 && u < .755 ? 'loader' : '';
	} else if (G.kind === 'break') {
		const u = t / G.T, k = key(u, [0, 0, .1, 1, .88, 1, 1, 0]); o.busy = k; o.pitch = k * .1; o.roll = k * .22; o.y = k * .05 + key(u, [.8, 0, .86, .03, .94, 0]); o.x = -k * .04;
		o.open = key(u, [.08, 0, .2, 1, .78, 1, .86, 0]); const b = G.breech, F = G.fore, L = G.lower;
		path(o, u, [0, F, .1, F, .2, L, .28, L, .42, 'belt', .48, 'belt', .62, b, .68, off(b, [0, -.3, 1], .045), .72, b, .78, L, .86, F, 1, F]); o.held = u > .46 && u < .685 ? 'pair' : '';
	} else if (G.kind === 'drum') {
		const u = t / G.T, k = key(u, [0, 0, .1, 1, .9, 1, 1, 0]); o.busy = k; o.pitch = k * .15; o.roll = k * .45; o.y = k * .05; o.x = -k * .04; o.open = key(u, [.07, 0, .14, 1, .84, 1, .9, 0]);
		const s = (u - .16) / .22, i = Math.floor(s), f = s - i, b = [.08, .04, .0]; if (u < .16) path(o, u / .16, [0, G.fore, .4, [.08, .03, .12], 1, 'belt']); else if (i < 3) { path(o, f, [0, 'belt', .15, 'belt', .65, b, .8, off(b, [0, 0, 1], .05), 1, i === 2 ? [.085, .03, .12] : 'belt']); o.held = f > .12 && f < .8 ? 'grenade' : ''; } else path(o, (u - .82) / .18, [0, [.085, .03, .12], .45, [.06, .03, .12], 1, G.fore]);
	} else if (G.kind === 'rocket') {
		const u = t / G.T, k = key(u, [0, 0, .14, 1, .86, 1, 1, 0]), tip = G.tip || [0, .06, .72]; o.busy = k; o.pitch = k * .1; o.yaw = k * .55; o.y = -k * .02; o.x = -k * .06; o.z = k * .18;
		path(o, u, [0, G.fore, .3, 'belt', .42, 'belt', .64, tip, .78, off(tip, [0, 0, -1], .06), .84, off(tip, [0, 0, -1], .06), 1, G.fore]); o.head = u > .4 ? 1 : 0; o.magOut = key(u, [.42, .5, .64, .1, .78, 0]);
	}
	return o;
}
function path2(o, t, a, P, b) { if (t < a) return; path(o, (t - a) / (b - a), [0, P[0], .34, P[1], .62, P[2], 1, P[3]]); }
// the hand works the action after a shot: pump or bolt. t = seconds since the shot (or since it became needed)
export function cycle(o, G, t) {
	if (G.act === 'pump') { o.pump = key(t, [.14, 0, .28, 1, .34, 1, .48, 0]); if (t > 0) { o.hx = G.fore[0]; o.hy = G.fore[1]; o.hz = G.fore[2] - o.pump * G.stroke; o.belt = 0; } o.pitch += o.pump * .05; o.roll += key(t, [.05, 0, .25, .1, .5, 0]); o.busy = Math.max(o.busy, key(t, [0, 0, .1, .4, .45, .4, .56, 0])); }
	else if (G.act === 'bolt') { o.boltUp = key(t, [.2, 0, .32, 1, .78, 1, .9, 0]); o.slide = key(t, [.32, 0, .48, 1, .56, 1, .76, 0]); o.right = key(t, [.06, 0, .2, 1, .9, 1, 1.02, 0]); o.roll += key(t, [.1, 0, .3, .16, .8, .16, 1, 0]); o.pitch += key(t, [.2, 0, .45, .05, .8, 0]); o.busy = Math.max(o.busy, .5 * o.right); }
	return o;
}
export const duration = R => { const G = GUNS[R.type]; if (!G) return 1.3; return G.kind === 'shells' ? G.start + R.n * G.each + G.end + (R.empty ? G.E : 0) : G.T + (R.empty ? G.E : 0); };

// ---- what happens during a reload: [seconds, name, argument]. 'load' puts rounds into the gun, the rest is heard or falls out
export function events(R) {
	const G = GUNS[R.type], L = []; if (!G) return [[1.3, 'load', 99]]; const T = G.T, len = duration(R);
	if (G.kind === 'mag') {
		L.push([T * (G.drop && R.empty ? .13 : .18), 'magout']); if (G.drop && R.empty) L.push([T * .15, 'magdrop']); L.push([T * .7, 'magin'], [T * .72, 'load', 99]);
		if (R.empty) { const a = T * .84, b = len - .22; if (G.act === 'bolt') L.push([T + .2, 'boltback'], [T + .66, 'boltfwd']); else L.push(G.charge === 'slide' || G.charge === 'catch' ? [lerp(a, b, .5), 'slide'] : [lerp(a, b, .36), 'charge']); }
	} else if (G.kind === 'belt') { L.push([T * .1, 'cylopen'], [T * .27, 'magout'], [T * .63, 'magin'], [T * .74, 'shell'], [T * .87, 'breakclose'], [T * .88, 'load', 99]); if (R.empty) L.push([T * .97, 'charge']); }
	else if (G.kind === 'shells') { for (let i = 0; i < R.n; i++) L.push([G.start + (i + .7) * G.each, 'shell'], [G.start + (i + .74) * G.each, 'load', 1]); if (R.empty) L.push([len - G.E + (G.act === 'pump' ? .02 : .2), G.act === 'pump' ? 'pump' : 'slide']); }
	else if (G.kind === 'cyl') L.push([T * .08, 'cylopen'], [T * .24, 'cyleject'], [T * .27, 'dump'], [T * .7, 'shell'], [T * .75, 'load', 99], [T * .855, 'cylclose']);
	else if (G.kind === 'break') L.push([T * .08, 'breakopen'], [T * .19, 'dump'], [T * .65, 'shell'], [T * .68, 'load', 99], [T * .845, 'breakclose']);
	else if (G.kind === 'drum') { L.push([T * .07, 'breakopen'], [T * .13, 'dump']); for (let i = 0; i < 3; i++) L.push([T * (.16 + (i + .72) * .22), 'shell']); L.push([T * .83, 'load', 99], [T * .89, 'breakclose']); }
	else L.push([T * .7, 'magin'], [T * .78, 'load', 99], [T * .8, 'cylclose']);
	return L;
}
// a reload in progress. mag: rounds left in the gun, cap: how many fit, res: how many are carried
export function begin(type, mag, cap, res) {
	const R = { type, t: 0, i: 0, empty: mag <= 0, spent: cap - mag, n: Math.max(1, Math.min(cap - mag, res)) }; R.ev = events(R); R.len = duration(R); return R;
}
// moves on by dt and hands every event that came up to on(name, arg); true once finished
export function run(R, dt, on) { R.t += dt; while (R.i < R.ev.length && R.ev[R.i][0] <= R.t) { const e = R.ev[R.i++]; on(e[1], e[2]); } return R.t >= R.len; }
// loading shell by shell can be broken off to shoot: finish the one in hand, then bring the gun up
export function hurry(R) {
	const G = GUNS[R.type]; if (G?.kind !== 'shells' || R.cut) return; const s = Math.floor((R.t - G.start) / G.each), f = (R.t - G.start) / G.each - s; if (R.t < G.start || s >= R.n - 1) return;
	R.cut = true; R.n = s + (f < .5 ? 0 : 1); if (f < .5) R.t = G.start + R.n * G.each; R.ev = events(R).filter(e => e[0] > R.t); R.i = 0; R.len = duration(R);
}

// ================================================================ the gun model's own moving parts
// g: a gun made with makeGun(type, true); o: from sample()/cycle(); kick: 1 right after a shot, 0 once the action is shut again
// plain: a simple figure whose hands don't follow, so a magazine it should be holding is left out
export function move(g, type, o, { kick = 0, spin = 0, empty = false, magHand = null, plain = false } = {}) {
	const P = g.userData.parts, G = GUNS[type]; if (!P || !G) return; const put = (p, x, y, z) => { const h = p.userData.home; p.position.set(h.x + x, h.y + y, h.z + z); };
	if (P.mag) {
		const m = P.mag, d = G.down; let x = d[0] * o.magOut * .2, y = d[1] * o.magOut * .2, z = d[2] * o.magOut * .2;
		if (o.magHand) { const h = magHand || [o.hx, o.hy, o.hz]; x = h[0] - G.mag[0]; y = h[1] - G.mag[1]; z = h[2] - G.mag[2]; }
		put(m, x, y, z); m.rotation.x = -o.magRock; m.visible = !!o.magSeen && !(plain && o.magHand) && (!m.userData.hidden || !!o.magHand && Math.abs(x) + Math.abs(y) + Math.abs(z) > .004);
	}
	const back = Math.max(o.slide, kick, empty && G.hold && !o.busy ? 1 : 0);
	if (P.slide) put(P.slide, 0, 0, -G.stroke * back);
	if (P.bolt) { put(P.bolt, 0, 0, -G.stroke * (G.act ? o.slide : back)); if (G.act) P.bolt.rotation.z = -o.boltUp * 1.1; }
	if (P.pump) put(P.pump, 0, 0, -G.stroke * o.pump);
	if (P.cyl) { if (type === 'revolver') { put(P.cyl, o.open * .044, -o.open * .004, 0); P.cyl.rotation.z = spin; } else { put(P.cyl, o.open * .075, -o.open * .01, 0); P.cyl.rotation.z = spin; } }
	if (P.barrels) P.barrels.rotation.x = o.open * .62;
	if (P.cover) P.cover.rotation.x = o.cover * 1.15;
	if (P.head) { P.head.visible = !!o.head && !(empty && !o.busy); put(P.head, 0, 0, o.magOut * .5); }
}

// ================================================================ bullets
// real muzzle speeds; the sights are set so that the bullet is on the crosshair at zero metres. Air slows it down on the way.
export const drop = (type, dist) => { // metres below (-) or above (+) the crosshair at that distance
	const G = GUNS[type] || GUNS.rifle, y = s => { const t = flight(G, s); return -4.9 * t * t; }; return y(dist) - y(G.zero) / G.zero * dist;
};
const flight = (G, s) => (Math.exp(G.drag * s) - 1) / (G.drag * G.v);
export const climb = type => { const G = GUNS[type] || GUNS.rifle, t = flight(G, G.zero); return 4.9 * t * t / G.zero; };

// ================================================================ one pair of hands: the player's, or another player's
export const hands = () => ({ o: rest({}, null), R: null, type: '', cyc: 9, kick: 0, spin: 0, spinTo: 0 });
export function fired(h, type) { h.cyc = 0; h.kick = 1; h.spinTo += Math.PI / 3; h.ejected = !GUNS[type]?.act; }
// advances everything by dt. on(name, arg) hears what happens in a reload; returns true in the moment it is finished
export function handle(h, type, dt, on) {
	const G = GUNS[type]; if (type !== h.type) { h.type = type; h.R = null; h.cyc = 9; h.kick = 0; }
	h.cyc += dt; h.kick = Math.max(0, h.kick - dt * 16); h.spin += (h.spinTo - h.spin) * (1 - Math.exp(-dt * 30));
	let done = false; if (h.R && run(h.R, dt, on)) { h.R = null; done = true; }
	if (h.R) { sample(h.o, h.R); h.o.reload = true; } else { rest(h.o, G); if (G?.act && h.cyc < G.cycle) cycle(h.o, G, h.cyc); }
	return done;
}
