// Rooms that belong to one place in town and are not like any other: what buildings.js adds to a room whose trade names one (R.own).
//   HALLS[own](q)   q: { k, w, d, h, cx, solids, taken, sign, put }. The door is in the middle of the front wall (-z), the stairs at the
//                   back on the right; taken keeps the furniture away, solids what one bumps into
import * as THREE from 'three';
import { kit, slab, cyl, box } from './roomkit.js';
import { photo } from './goods.js';
const PI = Math.PI, H = PI / 2, NAVY = '#1f3b73', RED = '#a8292f', GOLD = '#e0b040';
const solidAt = ({ solids, taken, cx }, x0, z0, x1, z1, h, room = .5) => { solids.push({ x0: cx + x0, z0, x1: cx + x1, z1, h, kind: 'prop' }); taken.push([x0 - room, z0 - room, x1 + room, z1 + room]); };
const ball = (q, x, y, z, r = .11) => { q.add('gloss:#f4f3ee', new THREE.SphereGeometry(r, 16, 12), x, y, z); for (let i = 0; i < 12; i++) { const a = i * 2.4, u = 1 - (i + .5) / 6, s = Math.sqrt(1 - u * u); q.add('black', new THREE.CircleGeometry(r * .3, 5), x + Math.cos(a) * s * r * 1.005, y + u * r * 1.005, z + Math.sin(a) * s * r * 1.005, -Math.asin(u), Math.atan2(Math.cos(a) * s, Math.sin(a) * s), 0); } };
// a team shirt on a hanger, seen from the front (-z). n: number on its back
const DIGIT = ['1110111', '0010010', '1011101', '1011011', '0111010', '1101011', '1101111', '1010010', '1111111', '1111011']; // seven strokes: top, left and right above, middle, left and right below, bottom
function shirt(q, x, y, z, c, n) {
	q.add('dye:' + c, box(.4, .58, .07, .03), x, y - .32, z); for (const s of [-1, 1]) q.add('dye:' + c, box(.24, .17, .065, .03), x + s * .26, y - .14, z, 0, 0, -s * .75).add('dye:#f2efe6', box(.03, .5, .072, .008), x + s * .17, y - .34, z);
	q.add('chrome', cyl(.005, .005, .12, 6), x, y + .03, z).add('dark', cyl(.008, .008, .34, 6), x, y - .05, z, 0, 0, H); const L = String(n);
	[...L].forEach((ch, i) => { const X = x - (i - (L.length - 1) / 2) * .13, Y = y - .3, on = DIGIT[+ch]; [[0, .1, 0], [.035, .05, 1], [-.035, .05, 1], [0, 0, 0], [.035, -.05, 1], [-.035, -.05, 1], [0, -.1, 0]].forEach(([a, b, up], j) => { if (on[j] === '1') q.add('gloss:#f6f3ea', slab(up ? .02 : .08, up ? .1 : .02, .004), X + a, Y + b, z - .037); }); });
}
export const HALLS = {
	// under the main stand: turnstiles, the trophy wall, a scoreboard; the snack bar is the counter of buildings.js
	arena(q) {
		const { k, w, d, h, sign } = q, z0 = -d / 2, z1 = d / 2, n = Math.round(w / 3.4);
		for (let i = 0; i <= n; i++) { const x = -w / 2 + i / n * w; k.add('gloss:#a9aba8', box(.3, .44, d + .1, .01), x, h - .3, 0, .1).add('gloss:#8e918f', box(.34, h - .5, .3, .01), x, (h - .5) / 2, z1 - .13); } // the beams that carry the seats, lower towards the pitch
		k.add('dye:' + NAVY, slab(w, .5, .012), 0, h - 1.15, z1 - .012).add('dye:' + GOLD, slab(w, .05, .014), 0, h - 1.43, z1 - .013).add('dye:' + GOLD, slab(w, .05, .014), 0, h - .87, z1 - .013);
		for (const s of [-1, 1]) { // turnstiles on both sides of the way in
			for (const x of [1.35, 2.5, 3.65]) {
				k.add('metal', box(.26, 1, 1.05, .03), s * x, .5, z0 + 2.05).add('black', box(.27, .05, 1.06, .02), s * x, 1.02, z0 + 2.05).add('screen', slab(.12, .012, .2), s * x, 1.05, z0 + 1.68).add('gloss:#3ad07a', slab(.012, .06, .3), s * (x - .134), .82, z0 + 2.05); solidAt(q, s * x - .14, z0 + 1.52, s * x + .14, z0 + 2.58, 1.05, .35);
				if (x < 3.6) for (let i = 0; i < 3; i++) k.add('chrome', cyl(.02, .02, .8, 10), s * (x + .5), .86 - (i ? .2 : 0), z0 + 2.05 + (i === 1 ? .2 : i === 2 ? -.2 : 0), 0, 0, H);
			}
			k.add('gloss:' + NAVY, box(2.7, .34, .06, .01), s * 2.5, 2.42, z0 + 2.05).add('chrome', cyl(.02, .02, h - 2.6, 8), s * 1.3, (h + 2.6) / 2, z0 + 2.05).add('chrome', cyl(.02, .02, h - 2.6, 8), s * 3.7, (h + 2.6) / 2, z0 + 2.05); for (let i = 0; i < 3; i++) k.add('gloss:#f4f1e6', slab(.2, .035, .008), s * 2.5 + (i - 1) * .55, 2.46, z0 + 2.015, 0, 0, .7).add('gloss:#f4f1e6', slab(.2, .035, .008), s * 2.5 + (i - 1) * .55, 2.36, z0 + 2.015, 0, 0, -.7);
		}
		const sx = -w / 2 + (Math.floor(n / 2) + 1.5) * w / n; sign('응애 유나이티드 2 : 1 하버 FC', sx, 2, z1 - .06, 2.8, '#0d1210', '#ffb52e'); k.add('black', box(2.94, .84, .05, .01), sx, 2, z1 - .03);
		// cups behind glass on the left, the shirts of former captains on the right
		const cx = w / 2 - 4.6; k.add('dark', box(2.6, .5, .45, .01), cx, .25, z1 - .26).add('dark', box(2.6, .1, .45, .01), cx, 2.2, z1 - .26).add('dark', box(2.6, 1.7, .03, .004), cx, 1.35, z1 - .05).add('glass', slab(2.5, 1.62, .012), cx, 1.35, z1 - .48).add('lamp', slab(2.4, .015, .03), cx, 2.14, z1 - .3); solidAt(q, cx - 1.3, z1 - .5, cx + 1.3, z1, 2.2, .6);
		for (const y of [.52, 1.3]) { k.add('glass', slab(2.5, .015, .38), cx, y, z1 - .26); for (let i = 0; i < 5; i++) { const x = cx - 1 + i * .5, s = .75 + (i * 7 + y * 10 | 0) % 3 * .14, m = (i + (y > 1)) % 3 ? 'gold' : 'chrome'; k.add('black', box(.15 * s, .08 * s, .15 * s, .008), x, y + .05 * s, z1 - .26).add(m, cyl(.02 * s, .05 * s, .16 * s, 14), x, y + .16 * s, z1 - .26).add(m, cyl(.11 * s, .035 * s, .22 * s, 20), x, y + .34 * s, z1 - .26); for (const a of [-1, 1]) k.add(m, new THREE.TorusGeometry(.06 * s, .011 * s, 8, 16), x + a * .12 * s, y + .36 * s, z1 - .26); } }
		[[RED, 7], [NAVY, 10], [RED, 9]].forEach(([c, m], i) => { const x = -w / 2 + .05, z = z0 + 1.4 + i * 1.25, r = kit(); r.add('dark', box(.86, 1.02, .04, .008), 0, 0, .02).add('gloss:#efece2', slab(.76, .92, .01), 0, 0, -.006); shirt(r, 0, .38, -.05, c, m); r.add('glass', slab(.78, .94, .008), 0, 0, -.1); k.put(r, x, 1.75, z, -H); });
		for (const s of [-1, 1]) for (let i = 0; i < 2; i++) { const x = s * (w * .22 + i * w * .17); k.add('dye:' + (i ? RED : NAVY), slab(.9, 1.15, .02), x, h - 1.05, -.2).add('dye:' + GOLD, slab(.9, .07, .024), x, h - 1.5, -.2).add('gold', cyl(.014, .014, 1.02, 8), x, h - .47, -.2, 0, 0, H).add('dye:#f4f1e6', new THREE.TorusGeometry(.24, .03, 6, 28), x, h - .98, -.2); ball(k, x, h - .98, -.2, .13); }
		q.taken.push([-1.1, z0, 1.1, z1 - 2.4]);
	},
	// under the north stand: the players' changing room
	locker(q) {
		const { k, w, d, h, sign } = q, z0 = -d / 2, z1 = d / 2, a = -w / 2 + .1, b = w / 2 - 2.6, n = Math.floor((b - a) / .92), s = (b - a) / n;
		k.add('dark', slab(b - a, 2.2, .03), (a + b) / 2, 1.1, z1 - .02).add('dark', box(b - a, .06, .52, .008), (a + b) / 2, 2.18, z1 - .27).add('wood', box(b - a, .06, .5, .01), (a + b) / 2, .44, z1 - .5).add('dark', slab(b - a, .4, .03), (a + b) / 2, .2, z1 - .34).add('lamp', slab(b - a - .2, .014, .03), (a + b) / 2, 2.14, z1 - .4); solidAt(q, a, z1 - .76, b, z1, 2.2, .8);
		for (let i = 0; i <= n; i++) k.add('wood', box(.04, 2.16, .5, .006), a + i * s, 1.1, z1 - .27);
		for (let i = 0; i < n; i++) {
			const x = a + (i + .5) * s, home = i % 5 !== 4; k.add('wood', box(s - .05, .03, .46, .005), x, 1.86, z1 - .27); shirt(k, x, 1.7, z1 - .24, i === 0 ? '#d9a32a' : NAVY, [1, 7, 10, 4, 9, 11, 5, 8, 2, 3, 6, 14, 17, 21, 19, 22, 13, 16, 18, 20][i % 20]);
			k.add('gloss:' + (i % 2 ? '#e9e6dc' : '#d8402e'), box(.1, .08, .26, .03), x - .13, .06, z1 - .56).add('gloss:' + (i % 2 ? '#e9e6dc' : '#d8402e'), box(.1, .08, .26, .03), x + .02, .06, z1 - .56).add('gloss:#f4f1e6', slab(.26, .07, .006), x, 2.1, z1 - .535); if (home) k.add('dye:' + (i % 3 ? '#f0ede2' : '#c9d6e4'), box(.3, .07, .24, .02), x + .1, .51, z1 - .55); if (i % 3 === 1) k.add('dye:#2a2e36', box(.36, .26, .26, .05), x, 2.02, z1 - .27); if (i % 4 === 2) k.add('gloss:#5ab0e0', cyl(.035, .035, .2, 14), x - .28, .57, z1 - .6);
		}
		for (const x of [-w * .27, w * .2]) { k.add('wood', box(3, .06, .42, .012), x, .46, -.35); for (const e of [-1.2, 0, 1.2]) k.add('metal', box(.05, .43, .36, .006), x + e, .22, -.35); solidAt(q, x - 1.5, -.56, x + 1.5, -.14, .5, .6); }
		k.add('dye:#e8e4d8', box(.42, .09, .3, .03), -w * .27 + .7, .53, -.35).add('gloss:#5ab0e0', cyl(.035, .035, .22, 14), -w * .27 - .4, .6, -.3); ball(k, w * .2 + .4, .6, -.35);
		// the plan for the match, on the left wall
		const t = kit(); t.add('metal', box(2.3, 1.4, .05, .008), 0, 0, .025).add('gloss:#2f7a45', slab(2.2, 1.3, .01), 0, 0, -.004); const line = (x, y, u, v) => t.add('gloss:#f4f6f0', slab(u, v, .004), x, y, -.011); for (const [x, y, u, v] of [[0, 0, .014, 1.2], [0, .6, 2.1, .014], [0, -.6, 2.1, .014], [-1.05, 0, .014, 1.2], [1.05, 0, .014, 1.2], [-.72, 0, .014, .6], [.72, 0, .014, .6], [-.885, .3, .33, .014], [-.885, -.3, .33, .014], [.885, .3, .33, .014], [.885, -.3, .33, .014]]) line(x, y, u, v); t.add('gloss:#f4f6f0', new THREE.TorusGeometry(.2, .007, 4, 32), 0, 0, -.011);
		[[-.95, 0], [-.6, .38], [-.62, .13], [-.62, -.13], [-.6, -.38], [-.25, .3], [-.3, 0], [-.25, -.3], [.2, .36], [.3, 0], [.2, -.36]].forEach(([x, y]) => t.add('gloss:#d8302a', cyl(.035, .035, .016, 16), x, y, -.016, H)); [[.95, .04], [.62, .4], [.58, .1], [.6, -.2], [.5, -.42], [.42, .22], [.05, .12]].forEach(([x, y]) => t.add('gloss:#2a62c8', cyl(.035, .035, .016, 16), x, y, -.016, H));
		for (const [x, y, l, r] of [[.05, .42, .3, .25], [.42, .1, .22, .9], [0, -.38, .3, -.2]]) t.add('gloss:#ffd84a', slab(l, .016, .004), x, y, -.013, 0, 0, r); k.put(t, -w / 2 + .03, 1.65, -.3, -H); q.taken.push([-w / 2, -1.6, -w / 2 + 1.2, 1]);
		// a rack of balls and a treatment table by the right wall
		const rx = w / 2 - .4, rz = z0 + 1.7; for (const y of [.3, .75, 1.2]) { for (const e of [-.17, .17]) k.add('metal', cyl(.012, .012, 1.5, 8), rx + e, y, rz, H); for (let i = 0; i < 5; i++) ball(k, rx, y + .12, rz - .6 + i * .3); } for (const e of [-.72, .72]) k.add('metal', box(.42, 1.45, .03, .004), rx, .72, rz + e); solidAt(q, rx - .22, rz - .75, rx + .22, rz + .75, 1.5, .4);
		q.put('hospitalbed', w / 2 - 4, z0 + 1.35, 1); q.taken.push([w / 2 - 5.4, z0, w / 2 - 2.6, z0 + 2.2]);
		// the crest in the floor
		const m = -.9; k.add('gloss:' + NAVY, cyl(1.02, 1.02, .008, 48), 0, .004, m).add('gloss:' + GOLD, new THREE.RingGeometry(.86, .94, 48).rotateX(-H), 0, .0095, m).add('gloss:#f4f1e6', cyl(.5, .5, .009, 40), 0, .005, m); for (let i = 0; i < 5; i++) { const e = i / 5 * PI * 2; k.add('gloss:' + RED, new THREE.CircleGeometry(.17, 5).rotateX(-H), Math.sin(e) * .28, .0105, m + Math.cos(e) * .28); }
		sign('응애 유나이티드 선수 대기실', -w * .17, 2.62, z1 - .03, 4.4, NAVY, '#ffffff'); k.add('tv', photo(1.5, .9, 3), w / 2 - .03, 1.8, .5, 0, -H).add('dark', box(1.6, 1, .03, .006), w / 2 - .01, 1.8, .5, 0, H);
		for (const e of [-1, 1]) for (let i = 0; i < 3; i++) { const x = e * (2.3 + i * 2.2); k.add('dark', box(1.5, 1, .03, .006), x, 1.75, z0 + .015).add('tv', photo(1.4, .9, i + (e > 0 ? 4 : 0)), x, 1.75, z0 + .034); } q.taken.push([-1.1, z0, 1.1, 1]);
	},
};
