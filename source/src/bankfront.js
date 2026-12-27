// The front of a bank, seen from the street: a stone base with tall windows, bronze doors, a row of fluted columns carrying a gable with
// the bank's own emblem, lanterns and banners. Added to a building by world.js; bankhall.js is what one finds behind the doors.
//   put(key, geometry, colour) adds a piece in the front's own space: x along the wall, y up from the pavement, z out from the wall
import * as THREE from 'three';
const PI = Math.PI, H = PI / 2, STONE = 0xf0e8d8, WARM = 0xe2d7c2, GOLD = 0xd9ad4a, BRONZE = 0x6a4a2c, GREEN = 0x1f4a3a;
const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), C = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
export const DOOR = { w: 1.29, h: 3.2 }; // the opening for the two bronze leaves: half its width, its height
export const DEPTH = 3.1; // how far the columns stand out into the street

// a round shaft with twenty flutes, wider at the foot
export function shaft(r, h, n = 20) {
	const pts = []; for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * PI * 2, q = i % 2 ? r * .9 : r; pts.push([Math.cos(a) * q, Math.sin(a) * q]); }
	const P = [], N = []; for (let i = 0; i < pts.length; i++) { const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], t = .86, nx = bz - az, nz = ax - bx, l = Math.hypot(nx, nz) || 1, n3 = [nx / l, 0, nz / l]; for (const [x, y, z] of [[ax, 0, az], [ax * t, h, az * t], [bx, 0, bz], [bx, 0, bz], [ax * t, h, az * t], [bx * t, h, bz * t]]) { P.push(x, y, z); N.push(...n3); } }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(P.length / 3 * 2), 2)); return g;
}
const turned = (pts, s = 20) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), s);
export const foot = r => turned([[r * 1.45, 0], [r * 1.45, .12], [r * 1.38, .2], [r * 1.18, .24], [r * 1.18, .3], [r * 1.26, .36], [r * 1.02, .44]]);
export const head = r => turned([[r * .88, 0], [r * .96, .05], [r * .88, .1], [r * .92, .16], [r * 1.12, .3], [r * 1.36, .42], [r * 1.42, .46]]);
// the emblem: a baby bottle in a ring of laurel, r = its radius, looking along +z
export function emblem(add, x, y, z, r) {
	add('metal', new THREE.TorusGeometry(r, r * .07, 8, 36), GOLD, x, y, z); add('metal', new THREE.TorusGeometry(r * .84, r * .025, 6, 36), GOLD, x, y, z);
	for (let i = 0; i < 18; i++) { const a = -H + .35 + i / 17 * (PI * 2 - .7), g = new THREE.SphereGeometry(r * .1, 6, 5).scale(.5, 1, .3).rotateZ(a + (a > H ? -.5 : .5)); add('metal', g, GOLD, x + Math.cos(a) * r * .72, y + Math.sin(a) * r * .72, z + .02); }
	const b = r * .5; add('metal', C(b * .5, b * .52, b * 1.05, 20), GOLD, x, y - b * .25, z); add('metal', C(b * .56, b * .56, b * .16, 20), 0xf0ce78, x, y + b * .36, z); add('metal', turned([[b * .42, 0], [b * .36, b * .16], [b * .15, b * .26], [b * .14, b * .42], [0, b * .5]], 16), 0xf0ce78, x, y + b * .44, z); for (let i = 0; i < 3; i++) add('metal', B(b * .34, b * .05, b * .1), BRONZE, x + b * .1, y - b * (.05 + i * .24), z + b * .5);
}
// len: length of the wall; top: height of the wall behind; wide: how much of it the columns take
export function bankFront(put, { len, top, wide, columns, tag, solid, plant }) {
	const add = (key, g, c, x = 0, y = 0, z = 0) => put(key, g.translate(x, y, z), c);
	const HC = 7.6, zc = DEPTH - .62, r = .46, bay = (wide - 1.4) / (columns - 1), X = i => -(wide - 1.4) / 2 + i * bay, wallTop = Math.min(top - .1, 11.6);
	// stone in courses over the whole wall, with corner blocks
	// (beside the door and above it: the doors swing open and one walks through, doors.js)
	const beside = (key, l, h, d, c, y, z) => { const w = l / 2 - DOOR.w; for (const s of [-1, 1]) add(key, B(w, h, d), c, s * (DOOR.w + w / 2), y, z); };
	beside('stone', len + .1, wallTop, .36, STONE, wallTop / 2, .18); add('stone', B(DOOR.w * 2, wallTop - DOOR.h, .36), STONE, 0, (wallTop + DOOR.h) / 2, .18); for (let y = .95; y < wallTop - .4; y += .95) if (y < DOOR.h + .1) beside('concrete', len + .14, .045, .38, 0xa89e8c, y, .185); else add('concrete', B(len + .14, .045, .38), 0xa89e8c, 0, y, .185);
	for (const s of [-1, 1]) for (let y = 0, i = 0; y < wallTop - .9; y += .95, i++) add('stone', B(i % 2 ? 1.1 : .75, .86, .2), WARM, s * (len / 2 - (i % 2 ? .5 : .33)), y + .475, .4);
	beside('concrete', len + .3, .7, .5, 0xb8ae9c, .35, .22); add('stone', B(len + .5, .34, .7), WARM, 0, wallTop, .3); add('stone', B(len + .3, .2, .55), STONE, 0, wallTop - .3, .28);
	// between the columns, and beyond them: windows with a round head
	const win = x => {
		const w = Math.min(1.9, bay - 1.35), sill = 1, h = 4.1, g = new THREE.PlaneGeometry(w, 2.4), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * 2.4 + .15);
		put('shopIn', g.translate(x, sill + 1.2, .375), tag, true); add('dark', B(w, h - 2.4, .02), 0x3a4a52, x, sill + 2.4 + (h - 2.4) / 2, .365); add('dark', new THREE.CircleGeometry(w / 2, 18, 0, PI), 0x3a4a52, x, sill + h, .377);
		for (const y of [0, 1.2, 2.4, 3.3, h]) add('metal', B(w, .06, .08), BRONZE, x, sill + y, .39); for (const o of [-w / 2, 0, w / 2]) add('metal', B(.06, h, .08), BRONZE, x + o, sill + h / 2, .39); for (const a of [PI / 4, H, PI * 3 / 4]) add('metal', B(.05, w / 2, .06).translate(0, w / 4, 0).rotateZ(a - H), BRONZE, x, sill + h, .39);
		add('stone', new THREE.TorusGeometry(w / 2 + .14, .13, 6, 18, PI), WARM, x, sill + h, .4); for (const s of [-1, 1]) add('stone', B(.26, h, .2), WARM, x + s * (w / 2 + .14), sill + h / 2, .4); add('stone', B(w + .8, .16, .42), WARM, x, sill - .08, .46); add('stone', B(.3, .46, .34), STONE, x, sill + h + w / 2 + .18, .44);
	};
	const mid = (columns - 1) / 2; for (let i = 0; i < columns - 1; i++) if (Math.abs(i + .5 - mid) > .6) win((X(i) + X(i + 1)) / 2); for (let x = wide / 2 + 1.7; x < len / 2 - 1.2; x += 3) { win(x); win(-x); }
	// bronze doors, wide open to business
	add('dark', B(2.5, DOOR.h, .06), 0x15110d, 0, DOOR.h / 2, .38); add('dark', B(2.5, 4.3 - DOOR.h, .06), 0x15110d, 0, (4.3 + DOOR.h) / 2, .38); for (const s of [-1, 1]) { add('metal', B(1.2, 3.2, .1), BRONZE, s * .62, 1.6, .42); for (const [y, h] of [[.55, .7], [1.5, .9], [2.55, .9]]) { add('metal', B(.86, h, .05), 0x8a6238, s * .62, y, .48); add('metal', C(.16, .16, .05, 18).rotateX(H), GOLD, s * .62, y, .5); } add('metal', C(.028, .028, 1, 10), GOLD, s * .14, 1.4, .56); add('stone', B(.42, 4.6, .42), WARM, s * 1.5, 2.3, .46); }
	add('metal', B(2.5, .12, .14), GOLD, 0, 3.26, .43); add('sign', B(2.3, .86, .04), 0xffe2a8, 0, 3.8, .4); for (let i = 0; i < 7; i++) add('metal', B(.035, .9, .06), BRONZE, -1.05 + i * .35, 3.8, .43); add('stone', B(3.9, .4, .6), WARM, 0, 4.7, .5); add('stone', B(4.2, .14, .8), STONE, 0, 4.96, .56);
	// floor of the porch, columns, what they carry
	add('lot', new THREE.PlaneGeometry(wide + .6, DEPTH).rotateX(-H), 0xf4ecdc, 0, .02, DEPTH / 2 + .1); add('lot', new THREE.PlaneGeometry(2.6, DEPTH - .3).rotateX(-H), 0x7a2430, 0, .03, DEPTH / 2 + .2);
	const sh = shaft(r, HC - 1.05), ft = foot(r), hd = head(r); for (let i = 0; i < columns; i++) { const x = X(i); add('stone', sh.clone(), STONE, x, .59, zc); add('stone', ft.clone(), STONE, x, .15, zc); add('stone', B(r * 3, .16, r * 3), WARM, x, .08, zc); add('stone', hd.clone(), STONE, x, HC - .46, zc); add('stone', B(r * 3.1, .14, r * 3.1), WARM, x, HC + .06, zc); add('stone', B(.9, HC, .14), STONE, x, HC / 2, .42); solid(x - .5, zc - .5, x + .5, zc + .5, HC, 'pole'); }
	const y1 = HC + .13; add('stone', B(wide, .5, DEPTH), STONE, 0, y1 + .25, DEPTH / 2 + .1); add('stone', B(wide + .16, .08, DEPTH + .1), WARM, 0, y1 + .54, DEPTH / 2 + .1); add('stone', B(wide - .06, 1.55, DEPTH - .06), STONE, 0, y1 + 1.35, DEPTH / 2 + .1);
	for (let x = -wide / 2 + .25; x < wide / 2; x += .5) add('stone', B(.24, .2, .24), WARM, x, y1 + 2.2, DEPTH + .2); add('stone', B(wide + .9, .26, DEPTH + .6), STONE, 0, y1 + 2.42, DEPTH / 2 + .2);
	const y2 = y1 + 2.55, rise = wide * .13, tri = new THREE.Shape([[-wide / 2 - .1, 0], [wide / 2 + .1, 0], [0, rise]].map(p => new THREE.Vector2(...p))); add('stone', new THREE.ExtrudeGeometry(tri, { depth: DEPTH - .2, bevelEnabled: false }), WARM, 0, y2, .1);
	const slope = Math.hypot(wide / 2 + .45, rise), a = Math.atan2(rise, wide / 2 + .45); for (const s of [-1, 1]) { add('stone', B(slope + .1, .3, DEPTH + .7).rotateZ(-s * a), STONE, s * (wide / 4 + .2), y2 + rise / 2 + .14, DEPTH / 2 + .22); add('metal', B(slope, .05, .05).rotateZ(-s * a), GOLD, s * (wide / 4 + .2), y2 + rise / 2 - .1, DEPTH + .1); }
	emblem(add, 0, y2 + rise * .42, DEPTH + .02, rise * .33); for (const s of [-1, 1]) for (let i = 0; i < 3; i++) add('metal', new THREE.TorusGeometry(rise * (.14 - i * .035), .05, 6, 18), GOLD, s * (rise * .75 + i * rise * .42), y2 + rise * (.2 - i * .045), DEPTH - .06);
	// lanterns at the door and on the end walls, banners, tubs of green
	const lantern = (x, y, z) => { add('metal', C(.05, .05, .5, 8).rotateX(H), BRONZE, x, y, z - .3); add('metal', C(.2, .16, .08, 6), BRONZE, x, y - .02, z); add('sign', C(.15, .13, .42, 6), 0xffe6b0, x, y + .24, z); add('metal', C(.02, .22, .2, 6), BRONZE, x, y + .55, z); }; for (const s of [-1, 1]) lantern(s * 2.05, 2.6, 1);
	for (const s of [-1, 1]) if (len / 2 - wide / 2 > 2.4) { const x = s * (wide / 2 + .55); add('awning', B(.9, 5.4, .03), GREEN, x, 6.1, .75); add('metal', B(1.1, .07, .07), GOLD, x, 8.85, .75); add('metal', C(.3, .3, .04, 24).rotateX(H), GOLD, x, 7.4, .78); add('metal', B(.9, .1, .04), GOLD, x, 3.6, .76); }
	for (const s of [-1, 1]) { const x = s * (wide / 2 + .15); add('stone', turned([[0, 0], [.42, 0], [.42, .1], [.26, .18], [.3, .3], [.62, .62], [.7, .72], [.62, .74], [0, .7]], 18), WARM, x, 0, 1.15); plant(x, .55, 1.15); solid(x - .5, .7, x + .5, 1.6, .8, 'prop'); }
	solid(-len / 2, 0, len / 2, .4, wallTop, 'wall');
	return { sign: y1 + 1.33, out: DEPTH + .1 };
}
