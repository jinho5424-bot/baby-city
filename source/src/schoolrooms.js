// Inside a school: a corridor along the back, class rooms on the side of the windows, the hall with the street door between them.
// Laid out like Korean schools in general and fitted to the size of the house; no plan of a real school is behind it.
//   schoolPlan(b)   what is on every floor (floorplan.js); b.school: { k: 1 primary, 2 middle, 3 high, 4 university, 0 unknown, gym }
//   schoolFloor(q)  walls and furniture of one floor, and where people sit (buildings.js)
import * as THREE from 'three';
import { kit, slab, cyl, box } from './roomkit.js';
const PI = Math.PI, H = PI / 2;
export const SCHOOL_ROOMS = {
	schoolfloor: { floor: 'wood', wall: '#ece9dc', walls: ['#ece9dc', '#e6ebe4', '#efe7da'], items: [], serve: null, nobody: 1, own: 'school', wide: 40, h: 3.2, ceil: 'grid', dado: ['paint', 1.05, '#b7c4a2'], decor: ['board', 'clock', 'photo', 'board', 'photo'] },
	schoolgym: { floor: 'wood', wall: '#e3e0d6', items: [], serve: null, nobody: 1, own: 'schoolgym', wide: 28, deep: 20, h: 6.4, ceil: 'raw', ceilColor: '#c9c6bd', dado: ['wood', 1, '#b98c62'], decor: [] },
};
const NAMES = { class: '', teachers: '교무실', health: '보건실', science: '과학실', music: '음악실', library: '도서실', cafe: '급식실', computer: '컴퓨터실' };
const UNI = { teachers: '학과 사무실', health: '보건실', science: '실험실', music: '합주실', library: '열람실', cafe: '학생식당', computer: '전산실' };
export function schoolPlan(b, N) {
	const { k, gym } = b.school, out = [], uni = k === 4, grades = k === 1 ? 6 : 3;
	for (let n = 1; n <= N; n++) {
		if (gym) { out.push({ kind: 'schoolgym', label: '체육관' }); break; }
		if (N > 3 && n === N && b.x1 - b.x0 > 20) { out.push({ kind: 'schoolgym', label: '강당 겸 체육관' }); break; }
		const top = N > 3 && b.x1 - b.x0 > 20 ? N - 1 : N, special = n === 1 ? ['teachers', 'cafe', 'health', 'cafe'] : N > 2 && n === top ? ['science', 'music', 'library', 'computer'] : null, g = Math.min(grades, 1 + Math.floor((n - (N > 2 ? 2 : 1)) * grades / Math.max(1, N > 2 ? top - 2 : N - 1))) || 1;
		out.push({ kind: 'schoolfloor', special, g, uni, label: n === 1 ? `${uni ? '학과 사무실 · 학생식당' : '교무실 · 급식실'}` : special ? `${uni ? '실험실 · 열람실' : '과학실 · 음악실 · 도서실'}` : uni ? `강의실 ${n}01~` : `${g}학년 교실` });
	}
	return out;
}
const nameOf = (t, spec, n, i) => spec.names ? spec.names(i) : t === 'class' ? spec.uni ? `${n}0${i + 1} 강의실` : `${spec.g}학년 ${i + 1}반` : (spec.uni ? UNI : NAMES)[t];

export function* schoolFloor(q) {
	const { k, w, d, h, n, spec, wall, put, taken, solids, cx, sign, seat, stand } = q, z0 = -d / 2, zc = d / 2 - 2.5, GAP = 1.1, snap = v => Math.round((v - .95) / 1.9) * 1.9 + .95;
	const hole = (x0, z0_, x1, z1, y) => solids.push({ x0: cx + x0, z0: z0_, x1: cx + x1, z1, h: y, kind: 'prop' }), busy = (x0, a, x1, b) => taken.push([x0, a, x1, b]);
	const open = !!spec.open, small = w < 18, c = open ? -w / 2 : small ? .95 : 2.85, sides = open ? [1] : w < 11 ? [w > 9 ? -1 : 0] : [-1, 1]; let ix = 0; // open: no street door on this floor of an academy, so the rooms take the whole front
	busy(-w / 2, zc - .1, w / 2, d / 2); if (!open) busy(-c, z0, c, d / 2);
	const rooms = [], hang = [[-2, d / 2, PI, Math.max(4, w - 9), 3.4]]; if (!small) hang.push([c - .06, z0 + 2.6, -H, 4]);
	for (const s of sides) { if (!s) continue; const L = w / 2 - c; let m = Math.max(1, Math.round(L / 8.2)); const cafe = s > 0 && spec.special?.[1] === 'cafe'; if (cafe) m = 1; let a = c; for (let i = 0; i < m; i++) { const b = i === m - 1 ? w / 2 : snap(c + L * (i + 1) / m), rt = spec.special ? spec.special[(s > 0 ? 1 : 0) + i * 2] || 'class' : 'class'; rooms.push({ s, a, b, x0: Math.min(s * a, s * b), x1: Math.max(s * a, s * b), t: spec.names && rt !== 'class' && b - a < 5 && rt !== 'computer' && rt !== 'piano' ? 'class' : rt }); a = b; } }
	for (const r of rooms) {
		yield;
		const { s, x0, x1 } = r, W = x1 - x0, door = s > 0 ? x0 + 1.15 : x1 - 1.15, name = nameOf(r.t, spec, n, ix++), i0 = x0 + .08, i1 = x1 - .08;
		// the wall towards the hall or the next room, and the one along the corridor: a door, windows above the desks
		if (s * r.a > -w / 2 + .1) wall(s * r.a, z0, s * r.a, zc); const p = (a, b) => { if (b - a < .15) return; wall(a, zc, b, zc, 0, 1.02); wall(a, zc, b, zc, 2.12); const m = Math.max(1, Math.round((b - a) / 1.4)); k.add('glass', slab(b - a, 1.1, .012), (a + b) / 2, 1.57, zc); for (let i = 0; i <= m; i++) k.add('white', box(.06, 1.12, .1, .006), a + (b - a) * i / m, 1.57, zc); k.add('white', box(b - a, .05, .18, .006), (a + b) / 2, 1.03, zc).add('white', box(b - a, .05, .14, .006), (a + b) / 2, 2.11, zc); solids.push({ x0: cx + a, x1: cx + b, z0: zc - .06, z1: zc + .06, h: 9, kind: 'building' }); };
		p(x0, door - GAP / 2); p(door + GAP / 2, x1); wall(door - GAP / 2, zc, door + GAP / 2, zc, 2.15);
		for (const e of [-1, 1]) k.add('wood', box(.07, 2.15, .2, .006), door + e * GAP / 2, 1.07, zc); k.add('wood', box(GAP, .07, .2, .006), door, 2.15, zc).add('wood', box(1.05, 2.06, .04, .006), door + s * GAP, 1.05, zc - .1).add('glass', slab(.5, .6, .05), door + s * GAP, 1.6, zc - .1).add('dark', slab(GAP, .012, .09), door, .006, zc); // a sliding door, open
		sign(name, door, 2.42, zc + .075, .95, '#f4f1e6', '#23402f', 0); busy(door - .75, zc - 1.2, door + .75, zc); busy(door + s * GAP - .6, zc - .25, door + s * GAP + .6, zc); q.doors.push(door);
		const face = s > 0 ? 1 : 3, yaw = -s * H, board = s * r.a + s * .09, mz = (z0 + zc) / 2, depth = zc - z0; // people look towards the wall with the board
		const blackboard = () => { const l = Math.min(4, depth - 3), z = z0 + .5 + l / 2 + .3; k.add('metal', box(.05, 1.35, l + .1, .008), board, 1.55, z).add('gloss:#22402f', slab(.02, 1.25, l), board + s * .025, 1.55, z).add('metal', box(.09, .02, l, .004), board + s * .05, .9, z); for (let i = 0; i < 6; i++) k.add('gloss:#dfe8e0', slab(.004, .016, .4 + i * 37 % 5 * .16), board + s * .037, 2 - i * .15, z - .5 + i % 3 * .3); { const x = s * (r.a + 1.3), Z = z - 1.2; k.add('wood', box(.55, 1, .9, .01), x, .5, Z).add('wood', box(.62, .035, 1, .008), x, 1.02, Z, 0, 0, s * .1).add('gloss:#f7f7f4', slab(.2, .02, .28), x, 1.05, Z); hole(x - .3, Z - .5, x + .3, Z + .5, 1); } busy(Math.min(board, s * (r.a + 1.9)), z0, Math.max(board, s * (r.a + 1.9)), zc); stand(s * r.a + s * .6, z, s * H, true); return z; };
		const back = s * r.b - s * .3;
		if (r.t === 'class') {
			blackboard(); const cols = Math.floor((W - 3.4) / 1.35), rowsN = Math.floor((depth - 1.6) / 1.12);
			for (let i = 0; i < cols; i++) for (let j = 0; j < rowsN; j++) { const x = s * (r.a + 2.75 + i * 1.35), z = z0 + .85 + j * 1.12; if (Math.abs(x - door) < 1.1 && z > zc - 1.7) continue; put('schooldesk', x, z, face); seat(x + s * .3, z, yaw, i * 7 + j * 3); }
			for (let z = z0 + .6, i = 0; z + .5 < zc - .3; z += .95, i++) put('cabinet', back + s * .03, z, s > 0 ? 3 : 1);
			k.add('dark', box(.03, .5, .8, .004), s * r.b - s * .06, 2.2, mz).add('gloss:#f1ead2', slab(.01, .42, .72), s * r.b - s * .08, 2.2, mz);
		} else if (r.t === 'teachers') { for (let x = i0 + 1.9; x + 1.1 < i1; x += 2.5) for (let z = z0 + 1.1; z + .9 < zc - 1.3; z += 2) { put('steeldesk', x, z, 0); } put('copier', s * (r.b - .55), z0 + .6, 0); put('cooler', s * (r.b - .5), zc - .5, 2); stand(s * (r.a + 1), mz, s * H, true); stand(s * (r.b - 1), mz + 1, 2, true); }
		else if (r.t === 'art') { blackboard(); for (let x = r.a + 3, i = 0; x + .7 < r.b - .3; x += 1.7) for (let z = z0 + 1; z + .7 < zc - 1; z += 1.6, i++) { put('easel', s * x, z, face, i); seat3(s * x + s * .75, z, yaw); } }
		else if (r.t === 'piano') { for (let x = r.a + 1.5; x + 1 < r.b; x += 2.3) { put('piano', s * x, z0 + .75, 0); if (depth > 5.6) put('piano', s * x, z0 + 3.2, 0); } stand(s * (r.a + .7), mz + 1, 0, true); }
		else if (r.t === 'dance') { const l = Math.floor((W - .6) / 2.4); for (let i = 0; i < l; i++) k.add('metal', box(2.3, 1.95, .03, .004), (x0 + x1) / 2 + (i - (l - 1) / 2) * 2.4, 1.05, zc - .1); for (let i = 0; i < 6; i++) { const x = s * (r.a + 1.4 + i % 3 * (W - 2.8) / 2), z = z0 + 1.4 + (i / 3 | 0) * 1.6; stand(x, z, 0, i === 1); } }
		else if (r.t === 'health') { for (let z = z0 + 1.3; z + 1 < zc - 1; z += 2) put('hospitalbed', s * r.b - s * 1.2, z, s > 0 ? 3 : 1); put('medshelf', s * (r.a + 1.1), z0 + .3, 0); put('waitrow', s * (r.a + .45), mz, s > 0 ? 1 : 3); stand(s * (r.a + 1.8), z0 + 1.4, 0, true); }
		else if (r.t === 'science') { blackboard(); for (let x = r.a + 3.2; x + .9 < r.b - .5; x += 2.3) for (let z = z0 + 1.5; z + 1 < zc - 1.2; z += 2.3) { put('labtable', s * x, z, 1); seat3(s * x + s * .85, z, yaw); } }
		else if (r.t === 'music') { blackboard(); put('piano', s * (r.a + 2.9), z0 + .75, 0); for (let x = r.a + 3.6; x + 1 < r.b; x += 1.5) for (let z = z0 + 2.8; z + 1 < zc - 1; z += 2.4) put('pew', s * x, z, face === 1 ? 3 : 1); }
		else if (r.t === 'library') { for (let z = z0 + 1.2; z + 1 < zc; z += 2.05) put('bookwall', s * r.b - s * .25, z, s > 0 ? 3 : 1); for (let x = r.a + 1.8; x + 2 < r.b; x += 2.6) { put('bookaisle', s * x, zc - 2.4, 1); put('table', s * x, z0 + 1.4, 0); } }
		else if (r.t === 'computer') { blackboard(); for (let x = r.a + 3; x + .8 < r.b; x += 1.9) for (let z = z0 + .8; z + .7 < zc - 1.2; z += 1.3) put('gamedesk', s * x, z, face); }
		else if (r.t === 'cafe') {
			put('buffet', s * r.b - s * 1.2, mz, s > 0 ? 3 : 1); busy(s * r.b - 2.6, z0, s * r.b, zc); q.counter(s * r.b - s * 1.9, mz); stand(s * r.b - s * .4, mz, -s * H, true);
			for (let z = z0 + 1.3; z + .8 < zc - .9; z += 2.1) for (let x = r.a + 1.5; x + 1.2 < r.b - 3; x += 2.2) { yield; const X = s * x; k.add('gloss:#e9e5da', box(2, .04, .75, .01), X, .74, z); for (const e of [-1, 1]) { k.add('metal', box(.05, .72, .6, .006), X + e * .8, .37, z).add('dye:#5f9a86', box(1.9, .05, .32, .02), X, .45, z + e * .68).add('metal', box(.05, .43, .28, .006), X - e * .8, .22, z + e * .68).add('metal', box(.05, .43, .28, .006), X + e * .8, .22, z + e * .68); for (const o of [-.5, .5]) { k.add('chrome', box(.36, .02, .26, .01), X + o, .772, z + e * .2).add('gloss:#f7f4ea', cyl(.05, .05, .03, 10), X + o - .09, .79, z + e * .17).add('dye:#b5432c', cyl(.04, .04, .025, 10), X + o + .06, .79, z + e * .2); seat(X + o, z + e * .68, e > 0 ? PI : 0, x * 5 + z * 3 + o); } } hole(X - 1, z - .8, X + 1, z + .8, .78); }
		}
	}
	function seat3(x, z, yaw) { k.add('dye:#7a5a3c', cyl(.17, .17, .05, 16), x, .47, z).add('metal', cyl(.025, .025, .45, 8), x, .23, z).add('metal', cyl(.16, .18, .02, 16), x, .02, z); seat(x, z, yaw, x + z * 3); }
	if (!small) { // the hall: benches, a board with notices, and along the corridor shoe shelves
		k.add('dark', box(.05, 1, 2.2, .006), -c + .1, 1.6, z0 + 2.6).add('dye:#4c7a5c', slab(.02, .9, 2.1), -c + .13, 1.6, z0 + 2.6); for (let i = 0; i < 6; i++) k.add('gloss:' + ['#fdfaf0', '#ffe9a8', '#cfe6f5', '#f7cfd0'][i % 4], slab(.006, .34, .26), -c + .145, 1.8 - i % 2 * .42, z0 + 1.9 + (i >> 1) * .6);
		for (const s of [-1, 1]) { const x = s * (c - .35), z = z0 + 2.6; k.add('wood', box(.42, .05, 1.8, .01), x, .45, z).add('metal', box(.36, .43, .05, .006), x, .22, z - .75).add('metal', box(.36, .43, .05, .006), x, .22, z + .75); hole(x - .22, z - .9, x + .22, z + .9, .48); }
	}
	for (let i = 0; i < 3; i++) stand((i - 1) * Math.min(w / 4, 7), d / 2 - 1.5 - i % 2 * .5, i * 2.1, false);
	return hang.concat(rooms.filter(r => r.t !== 'class' && r.t !== 'library' && r.t !== 'health').map(r => [r.s * r.b - r.s * .06, (z0 + zc) / 2, -r.s * H, zc - z0 - 1, 2.6]));
}

export function schoolGym(q) {
	const { k, w, d, h, solids, cx, stand, sign } = q, z = .4, L = w - 3, D = d - 4.4, line = (x, y, a, b) => k.add('gloss:#f5f3ea', slab(a, .004, b), x, .006, y);
	line(0, z - D / 2, L, .06); line(0, z + D / 2, L, .06); line(-L / 2, z, .06, D); line(L / 2, z, .06, D); line(0, z, .06, D); k.add('gloss:#f5f3ea', new THREE.TorusGeometry(1.8, .03, 4, 48).scale(1, 1, .1), 0, .006, z, H);
	for (const s of [-1, 1]) { // the baskets
		const x = s * (w / 2 - .9), y = Math.min(3.05, h - .8); k.add('white', box(.05, 1.05, 1.8, .01), x, y + .35, z).add('gloss:#d8452a', box(.055, .05, .6, .004), x - s * .01, y + .1, z).add('gloss:#d8452a', new THREE.TorusGeometry(.225, .012, 8, 24), x - s * .28, y, z, H).add('metal', box(.85, .1, .1, .01), x + s * .45, y + .4, z); for (let i = 0; i < 10; i++) { const a = i / 10 * PI * 2; k.add('white', cyl(.004, .004, .4, 4), x - s * .28 + Math.cos(a) * .18, y - .2, z + Math.sin(a) * .18); }
		k.add('dye:#d9772c', new THREE.SphereGeometry(.12, 16, 12), s * 3, .12, z + s * 2.2);
	}
	const sz = d / 2 - .55, sw = Math.max(3, w - 9); for (let i = 0; i < 2; i++) { k.add('wood', box(sw, .06, .38, .01), -1.5, .42 + i * .36, sz - .3 + i * .42).add('gloss:#8f979a', box(sw - .1, .4 + i * .36, .05, .006), -1.5, .2 + i * .18, sz - .15 + i * .42); } solids.push({ x0: cx - 1.5 - sw / 2, x1: cx - 1.5 + sw / 2, z0: sz - .5, z1: d / 2, h: .8, kind: 'prop' }); // benches to watch from
	sign('체육관', 0, Math.min(h - .7, 3.6), d / 2 - .03, 2.4, '#1f3b73', '#f4f1e6');
	for (let i = 0; i < 6; i++) stand((i - 2.5) * w / 8, z + Math.sin(i * 2.3) * D * .3, i * 1.7, i === 0);
}
