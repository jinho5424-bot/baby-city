// The railway stations of Seoul, with their real platforms (railway.json, from tools/seoul/trains.mjs): platforms between the tracks, and
// above them a hall that is reached by stairs and escalators from the streets on both sides. One walks in from the street, as everywhere.
// The engine is seoulhalls.js: x runs across the tracks, z along them. The trains are in trains.js.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { slab, box, cyl, boxUV } from './roomkit.js';
import RAIL from './railway.json';

export const UP = 7.4, PLAT = .55, HALL = 22, STRIP = 13, LEN = 104; // height of the hall and of a platform above the tracks, half its depth, width of the entrance at the side, half the length of all
const PI = Math.PI, H = PI / 2, range = (a, b, s) => { const L = []; for (let v = a; v <= b + 1e-6; v += s) L.push(v); return L; };
// the middle of the site is not always the middle of the main track: ox = how far the platforms lie off to one side
const LOOK = { 행신: 'clad', 서울: 'facade', 용산: 'facade', 영등포: 'clad', 청량리: 'facade' };
export const sites = Object.entries(RAIL.stations).map(([n, s]) => {
	const X = s.platforms.flatMap(p => [p[0], p[1]]).concat(s.own.flatMap(u => [u - 3, u + 3])), a = Math.min(...X) - 2, b = Math.max(...X) + 2, ox = (a + b) / 2, w = b - a + STRIP * 2, x = s.x + ox * s.dz, z = s.z - ox * s.dx;
	return { id: 'rail_' + n, kind: 'railway', name: n + '역 기차 타는 곳', st: n, rail: s, ox, x, z, a: Math.atan2(-s.dx, s.dz) * 180 / PI, turn: 0, w, d: LEN * 2, e: '🚄', words: `기차 기차역 고속열차 KTX ETX 철도 승강장 ${n} ${n}역`, get y() { return Math.round(SE.terrain(s.x, s.z) * 10) / 10; } };
});

const bench = k => { k.add('planks', boxUV(slab(1.9, .08, .5), 2), 0, .44, 0).add('metal', slab(1.9, .4, .05), 0, .72, -.24); for (const s of [-1, 1]) k.add('black', slab(.08, .42, .45), s * .75, .21, 0); };
const machine = k => { k.add('gloss:#1b4f9c', box(.9, 1.75, .55, .04), 0, .875, 0).add('screen', slab(.6, .42, .02), 0, 1.3, .28, -.12).add('black', slab(.5, .1, .03), 0, .82, .28).add('gloss:#f2f4f6', slab(.9, .22, .57), 0, 1.86, 0); };
const lamp = k => { k.add('metal', cyl(.05, .07, 4.4, 10), 0, 2.2, 0).add('metal', slab(1.8, .06, .1), 0, 4.4, 0); for (const s of [-1, 1]) k.add('lamp', slab(.5, .05, .16), s * .6, 4.35, 0); };
const post = h => k => { k.add('gloss:#dfe3e6', slab(.36, h, .36), 0, h / 2, 0).add('gloss:#1b4f9c', slab(.38, .35, .38), 0, 1.6, 0); };
const kiosk = k => { k.add('gloss:#f4f1ea', slab(3.4, 1, 2.2), 0, .5, 0).add('planks', boxUV(slab(3.6, .06, 2.4), 2), 0, 1.03, 0).add('gloss:#c0392b', slab(3.6, .5, 2.4), 0, 2.75, 0); for (const x of [-1.7, 1.7]) for (const z of [-1.1, 1.1]) k.add('metal', slab(.08, 1.5, .08), x, 1.8, z); for (let i = 0; i < 9; i++) k.add('gloss:' + ['#e8b84a', '#d8362a', '#6aa030', '#f2f0ea'][i % 4], slab(.24, .2, .2), -1.3 + i * .32, 1.16, .8); };

// where a train of ours stands that comes in at about u: right beside the nearest edge of a platform, dead straight
export const berth = (rail, ox, u) => { let g = 4, to = u; for (const [a, b, c, d] of rail.platforms) { if (d - c < 150) continue; for (const [e, s] of [[a - ox, -1], [b - ox, 1]]) { const q = (u - e) * s; if (q > .5 && q < g) { g = q; to = e + s * 1.62; } } } return to; };

export function railway(h) {
	const W = h.w / 2, D = h.d / 2, y0 = 0, X = v => v - h.ox, P = h.rail.platforms.map(([a, b, c, d, ref]) => ({ a: X(a), b: X(b), c, d, ref, m: (X(a) + X(b)) / 2 })), IN = W - STRIP, TOP = UP + 6; h.rails = true; h.gap = 1; h.far = 1500; h.near = 170; h.see = 120; h.cap = 40; h.plats = P;
	const wide = P.filter(p => p.b - p.a > 3.3), holes = [], doors = [];
	// ---- down to every platform: moving stairs on one side of the hall, stairs on the other
	for (const p of wide) { for (const s of [-1, 1]) { const slim = p.b - p.a < 4.6, w = slim ? 1.5 : s > 0 ? 2.4 : 1.8, a = s * 7, b = s * 20.5; holes.push([p.m - w / 2 - .05, Math.min(a, b), p.m + w / 2 + .05, Math.max(a, b)]);
		if (s > 0 && !slim) { h.esc('z', p.m - .6, a, b, UP, PLAT, 1).esc('z', p.m + .6, a, b, UP, PLAT, -1); } else { const z = Math.min(a, b), ya = s > 0 ? UP : PLAT, yb = s > 0 ? PLAT : UP; h.ramp(null, p.m - w / 2, z, p.m + w / 2, z + 13.5, ya, yb, 'z', 1); h.stairs.push([[p.m, z - 1.4, ya], [p.m, z + 14.9, yb], 0]); for (let i = 0; i < 40; i++) h.box('stone', p.m - w / 2, ya + (yb - ya) * (i + .5) / 40 - .2, z + 13.5 * i / 40, p.m + w / 2, ya + (yb - ya) * (i + .5) / 40, z + 13.5 * (i + 1) / 40 + .02, false); for (const q of [-1, 1]) for (let i = 0; i < 9; i++) h.box('pane', p.m + q * w / 2 - .03, ya + (yb - ya) * (i + .5) / 9, z + 1.5 * i, p.m + q * w / 2 + .03, ya + (yb - ya) * (i + .5) / 9 + 1.1, z + 1.5 * (i + 1), false); }
		for (const q of [-1, 1]) h.box('pane', p.m + q * (w / 2 + .1) - .03, UP, Math.min(a, b), p.m + q * (w / 2 + .1) + .03, UP + 1.1, Math.max(a, b)); h.box('pane', p.m - w / 2 - .1, UP, b - .03, p.m + w / 2 + .1, UP + 1.1, b + .03); } }
	// ---- the platforms
	h.outside(() => {
		h.box('ballast', -IN + .3, -.3, -D, IN - .3, .02, D, false); for (const s of [-1, 1]) h.box('apron', s > 0 ? IN - .3 : -W - 3, -.4, -D - 3, s > 0 ? W + 3 : -IN + .3, -.07, D + 3, false); // the bed of the tracks, and the ground beside it
		const ours = [...new Set(h.rail.own.map(u => Math.round(berth(h.rail, h.ox, X(u)) * 50) / 50))];
		for (const [ax, az, bx, bz] of [...h.rail.tracks.filter(t => !ours.some(u => Math.abs(X(t[0]) - u) < 1.3 && Math.abs(X(t[2]) - u) < 1.3)), ...ours.map(u => [u + h.ox, -D, u + h.ox, D])]) { const A = X(ax), B = X(bx), l = Math.hypot(B - A, bz - az); if (l < .5) continue; const t0 = Math.max(0, bz === az ? 0 : Math.min((-D - az) / (bz - az), (D - az) / (bz - az))), t1 = Math.min(1, bz === az ? 1 : Math.max((-D - az) / (bz - az), (D - az) / (bz - az))); if (t1 <= t0) continue; const L = l * (t1 - t0), mx = A + (B - A) * (t0 + t1) / 2, mz = az + (bz - az) * (t0 + t1) / 2, r = Math.atan2(B - A, bz - az); if (Math.abs(mx) > IN - 1.5) continue; h.add('ties', () => { const g = new THREE.PlaneGeometry(2.5, L).rotateX(-H), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * 2, u.getY(i) * L / 1.3); return g; }, mx, .035, mz, 0, r); for (const o of [-.75, .75]) h.add('metal', () => slab(.09, .13, L), mx + Math.cos(r) * o, .085, mz - Math.sin(r) * o, 0, r); }
		for (const p of P) { h.floor('stone', p.a, p.c, p.b, p.d, PLAT, { t: PLAT, under: 'cement' }); for (const [x, s] of [[p.a, 1], [p.b, -1]]) h.box('gloss:#e8c33a', x + s * .55 - .16, PLAT, p.c + 1, x + s * .55 + .16, PLAT + .012, p.d - 1, false).box('gloss:#f2f2ee', x + s * .1 - .08, PLAT, p.c, x + s * .1 + .08, PLAT + .01, p.d, false);
			const roof = p.b - p.a > 3 ? [[p.c + 4, -HALL], [HALL, p.d - 4]] : [], w = p.b - p.a; for (const [a, b] of roof) { h.box('clad', p.a + .1, 5.55, a, p.b - .1, 5.75, b, false); for (const z of range(a + 4, b - 2, 11)) { h.add('gloss:#dfe3e6', () => slab(.3, 5, .3), p.m, PLAT + 2.5, z).block(p.m - .15, PLAT, z - .15, p.m + .15, 5.5, z + .15); h.add('lamp', () => slab(.18, .05, 2.4), p.m - w * .22, 5.5, z + 4).add('lamp', () => slab(.18, .05, 2.4), p.m + w * .22, 5.5, z + 4); } } }
	});
	const PF = P.filter(p => p.b - p.a > 4); h.many('rail:bench', bench, PF.flatMap(p => [-78, -56, -34, 34, 56, 78].map(z => [p.m, PLAT, z, z > 0 ? H : -H])), [1.9, .8, .5]);
	for (const p of PF) { for (const z of [-62, 0, 62]) { h.sign(h.st, p.m, 3.9, z, 0, 2.6, .8, '#f6f8fa', '#12306a', .6).sign(h.st, p.m, 3.9, z - .06, PI, 2.6, .8, '#f6f8fa', '#12306a', .6); h.add('metal', () => slab(.05, 1.3, .05), p.m, 4.95, z - .03); } h.sign('타는 곳 ' + p.ref, p.m, UP + 2.9, 7.2, PI, 2.6, .7, '#12306a', '#ffffff', .8).sign('타는 곳 ' + p.ref, p.m, UP + 2.9, 7.26, 0, 2.6, .7, '#12306a', '#ffffff', .8).sign('타는 곳 ' + p.ref, p.m, UP + 2.9, -7.2, 0, 2.6, .7, '#12306a', '#ffffff', .8); }
	{ let d = 1e9; for (const a of [-1, 1]) for (const b of [-1, 1]) { const [x, z] = SE.fromHall(h, a * (IN + STRIP / 2), b * (HALL + 17)); let e = 900; for (const q of SE.edgesNear(x, z, 250)) if (SE.E.c[q] < 8 && !(SE.E.f[q] & SE.F.TUNNEL)) for (let i = SE.E.p0[q]; i < SE.E.p0[q + 1]; i++) e = Math.min(e, Math.hypot(SE.P.x[i] - x, SE.P.z[i] - z)); if (e < d) { d = e; h.pin = [x, z]; } } } // the foot of the stairs that is nearest to a street: there the map leads to
	// ---- the hall above
	h.floor('stone', -W, -HALL, W, HALL, UP, { holes, t: .6 }); h.floor(null, -W, -HALL, W, HALL, TOP);
	h.outside(() => {
		const skin = LOOK[h.st] || 'clad', gate = s => [s * (IN + STRIP / 2) - 3.4, s * (IN + STRIP / 2) + 3.4, 3.4];
		for (const z of [-HALL, HALL]) { h.wall('pane', -W, z, W, z, UP, TOP - 1.2, [gate(-1), gate(1)], .12); h.box(skin, -W, TOP - 1.2, z - .3, W, TOP + .6, z + .3, false); h.box(skin, -W, UP - .9, z - .25, W, UP + .12, z + .25, false); for (const x of range(-W, W, 6)) h.box('cladDark', x - .08, UP, z - .1, x + .08, TOP - 1.2, z + .1, false); }
		for (const s of [-1, 1]) { h.wall(skin, s * W, -HALL, s * W, HALL, UP - .9, TOP + .6); h.sign(h.st + '역', s * (W + .2), UP + 3.2, 0, s * H, 15, 4, null, '#ffffff', 1); }
		const N = 12; for (let i = 0; i < N; i++) { const y = t => TOP + .4 + Math.sin(t * PI) * 3.4, a = i / N, b = (i + 1) / N, za = -HALL - 3 + a * (2 * HALL + 6), zb = -HALL - 3 + b * (2 * HALL + 6), l = Math.hypot(zb - za, y(b) - y(a)); h.add('clad', () => slab(2 * W + 5, .35, l + .1), 0, (y(a) + y(b)) / 2, (za + zb) / 2, -Math.atan2(y(b) - y(a), zb - za)); for (const s of [-1, 1]) if (zb > -HALL && za < HALL) h.box(skin, s * W - .06, TOP + .5, Math.max(za, -HALL), s * W + .06, Math.min(y(a), y(b)) + .05, Math.min(zb, HALL), false); }
		// the way in at both sides: moving stairs up from the street, at both ends of the hall
		for (const s of [-1, 1]) { const x = s * (IN + STRIP / 2); h.floor('stone', s > 0 ? IN : -W, -HALL - 22, s > 0 ? W : -IN, HALL + 22, 0, { t: .05 }); for (const q of [-1, 1]) { const a = q * (HALL + 13.5), b = q * HALL; h.ramp('stone', x - 1.1, Math.min(a, b), x + 1.1, Math.max(a, b), q > 0 ? UP : 0, q > 0 ? 0 : UP, 'z', 1); h.stairs.push([[x, a + q * 1.4, 0], [x, b - q * 1.4, UP], 0]); for (const e of [-1, 1]) h.esc('z', x + e * 2.1, a, b, 0, UP, e * q);
				h.box(skin, x - 3.6, UP + 3.4, Math.min(a, b) - 1, x + 3.6, UP + 3.7, Math.max(a, b), false); for (const e of [-1, 1]) { h.add('gloss:#dfe3e6', () => slab(.3, UP + 3.4, .3), x + e * 3.4, (UP + 3.4) / 2, a).block(x + e * 3.4 - .15, 0, a - .15, x + e * 3.4 + .15, UP + 3, a + .15); } h.sign(h.st + '역 · 기차 타는 곳', x, UP + 4.4, a + q * 1.1, q > 0 ? 0 : PI, 7, 1.2, '#12306a', '#ffffff', .9); }
			for (const z of [-15, -5, 5, 15]) h.add('gloss:#dfe3e6', () => slab(.7, UP, .7), x + s * 5, UP / 2, z).block(x + s * 5 - .35, 0, z - .35, x + s * 5 + .35, UP, z + .35);
			h.box('metal', s * IN - .04, 1.5, -D, s * IN + .04, 1.56, D, false); h.box('pane', s * IN - .02, 0, -D, s * IN + .02, 1.5, D, false).block(s * IN - .08, 0, -D, s * IN + .08, 2.4, D); } // nobody walks onto the tracks from there
	});
	const free = range(-IN + 4, IN - 4, 1).filter(x => wide.every(p => Math.abs(p.m - x) > 2.6)), seats = free.filter((_, i) => i % 4 === 0); for (const z of [-19.6, 19.6]) h.many('rail:seat' + z, bench, seats.map(x => [x, UP, z, z > 0 ? PI : 0]), [1.9, .8, .5]);
	for (const s of [-1, 1]) h.many('rail:machine' + s, machine, range(-4, 4, 1.4).map(z => [s * (W - .8), UP, z, -s * H]), [.9, 1.95, .55]); const k = free.filter(x => Math.abs(x) < IN - 6).filter((_, i, L) => i === L.length >> 2 || i === L.length * 3 >> 2); h.many('rail:kiosk', kiosk, k.map(x => [x, UP, 0, 0]), [3.6, 2.9, 2.4]); for (const x of k) { h.sign('응애 간식', x, UP + 2.76, 1.23, 0, 2.6, .4, null, '#ffffff', .9); h.spot('food', x, UP, 2, '간식 사 먹기', 2.4); }
	for (const x of range(-IN + 5, IN - 5, 10)) for (const z of [-14, 0, 14]) h.light(x, TOP - .6, z, 2.4, .5);
	h.boards = [[0, UP + 4.1, 3.2, 0], [0, UP + 4.1, 3.1, PI], ...PF.filter(p => h.rail.own.some(u => { const x = X(u); return x > p.a - 3 && x < p.b + 3; })).flatMap(p => [[p.m, 3.75, 26, 0, .5], [p.m, 3.75, -26, PI, .5]])];
}
