// The signs of Seoul above the shop fronts, all out of one picture: who is on every floor (tenants.js: exactly who is behind that window),
// the long banners of the academies, the banners of the parties at the crossings, and what stands at the kerb for people in cars.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { E, F, N, at, edgesNear } from './seoulland.js';
import { lineOf, spot, cornerOf, hash } from './seoulmesh.js';
import { canvas } from './regions.js';
import { SHOPS } from './seoulnames.js';
import { SEOUL_TENANTS, ACADEMIES, tenantsOf } from './tenants.js';
import { SUBJECT } from './lessons.js';
import { POLITICS } from './politics.js';
import { GARAGE, DEALER, FUEL } from './fronts.js';
import * as T from './tex.js';

const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif', A = 2048; // the picture is laid out in 2048ths
const fit = (g, t, x, y, w, h, c, weight = 900) => { let s = h; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; do g.font = `${weight} ${s}px ${FONT}`; while (g.measureText(t).width > w && --s > 6); g.fillText(t, x, y); };
const COL = [['#c8281e', '#fff'], ['#1d5fb0', '#fff'], ['#f4f1e8', '#1a2a5a'], ['#17804a', '#fff'], ['#f2bc22', '#2a1a08'], ['#5a2a8a', '#fff'], ['#e0631c', '#fff'], ['#16202a', '#ffe08a'], ['#f4f1e8', '#b01c1c'], ['#0c7c8a', '#fff'], ['#7a1a3a', '#ffe4c0'], ['#e8f0ff', '#14307a']], colour = i => COL[(i * 5 + (i / 12 | 0) * 2) % 12];
const uv = (x, y, w, h) => [(x + 2) / A, 1 - (y + h - 2) / A, (x + w - 2) / A, 1 - (y + 2) / A];
const FLAT = i => [i % 4 * 512, (i / 4 | 0) * 80, 512, 80], TALL = i => [i * 64, 640, 64, 384], LONG = i => [i * 170, 1024, 170, 512], PARTY = i => [i % 2 * 1024, 1536 + (i / 2 | 0) * 102, 1024, 102]; // where each kind lies in the picture

export function signMaterial(light) {
	const c = canvas(light ? 1024 : A, light ? 1024 : A, (g, w) => {
		g.scale(w / A, w / A); g.fillStyle = '#888'; g.fillRect(0, 0, A, A); const box = ([x, y, w, h], bg) => { g.fillStyle = bg; g.fillRect(x, y, w, h); };
		SEOUL_TENANTS.forEach(([name], i) => {
			const [bg, fg] = colour(i), q = FLAT(i); box(q, bg); fit(g, name, q[0] + 256, q[1] + 42, 476, 58, fg);
			const t = TALL(i), L = [...name.replace(/^응애 /, '').replace(' ', '')], s = Math.min(52, 372 / L.length); box(t, bg); L.forEach((l, k) => fit(g, l, t[0] + 32, t[1] + 192 + (k - (L.length - 1) / 2) * s, 54, s * .92, fg));
		});
		ACADEMIES.forEach(([name, , , sub], i) => { const [bg, fg] = colour(i + 3), [x, y, w, h] = LONG(i), what = (SUBJECT[sub]?.[0] || '태권도').split('·').pop().split(' ')[0]; box([x, y, w, h], bg); g.fillStyle = fg; g.globalAlpha = .18; g.fillRect(x + 8, y + 8, w - 16, 74); g.globalAlpha = 1; fit(g, '수강생 모집', x + w / 2, y + 46, 144, 34, fg); const L = [...what.slice(0, 4)], s = Math.min(92, 290 / L.length); L.forEach((l, k) => fit(g, l, x + w / 2, y + 235 + (k - (L.length - 1) / 2) * s, 130, s * .95, fg)); fit(g, name, x + w / 2, y + 424, 152, 30, fg); fit(g, '이 건물 위층', x + w / 2, y + 468, 140, 24, fg, 700); });
		POLITICS.forEach(([say, who, bg, fg], i) => { const q = PARTY(i), [x, y, w, h] = q; box(q, bg); g.fillStyle = fg; g.globalAlpha = .16; g.fillRect(x + w - 236, y, 236, h); g.globalAlpha = 1; fit(g, say, x + 396, y + h / 2 + 2, 750, 58, fg); fit(g, who, x + w - 118, y + h / 2 + 2, 212, 42, fg); });
	});
	const t = T.canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4;
	return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0, roughness: .55, vertexColors: true });
}
const WHITE = [255, 255, 255], GREY = [150, 154, 158], DARK = [52, 56, 62];
// a sign that is read from the right of a -> b
const panel = (B, ax, az, bx, bz, y0, y1, [u0, v0, u1, v1]) => B.wall(ax, az, bx, bz, y0, y1, y0, y1, u1, u0, v0, v1, v0, v1, WHITE);
const both = (B, ax, az, bx, bz, y0, y1, U, d = .03) => { const l = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / l * d, nz = -(bx - ax) / l * d; panel(B, ax + nx, az + nz, bx + nx, bz + nz, y0, y1, U); panel(B, bx - nx, bz - nz, ax - nx, az - nz, y0, y1, U); };
const post = (H, x, z, r, y0, y1, c = GREY) => H('steel').box(x - r, y0, z - r, x + r, y1, z + r, c);
const frontUV = s => { const n = Math.ceil(SHOPS.length / 8), U = s % 8 / 8, V = 1 - (s / 8 | 0) / n; return [U + .002, V - .255 / n, U + .123, V - .032 / n]; }; // only the board of a shop front, from its own picture

export function upperSigns(H, b, walls) { // one for every floor that is let, on the sides with shops
	const L = tenantsOf(b); if (!L.length) return; const S = [...walls].sort((p, q) => q.l - p.l).slice(0, 2), fh = b.h / b.L, r = hash(b.id, 91);
	S.forEach((w, side) => {
		const ux = w.ex / w.l, uz = w.ez / w.l, put = (a, c, o, y0, y1, U) => panel(H('sign'), w.ax + ux * a + w.nx * o, w.az + uz * a + w.nz * o, w.ax + ux * c + w.nx * o, w.az + uz * c + w.nz * o, y0, y1, U);
		const school = L.find(i => i < ACADEMIES.length), long = side === 0 && school !== undefined && b.L > 3 && w.l > 9 && r < .5, room = w.l - (long ? 2.4 : .5), sw = Math.min(room, fh * .29 * 6.4), sh = Math.min(fh * .29, sw / 5), left = long && r < .25 ? 2.1 : .25;
		L.forEach((i, k) => { const top = b.y1 - (b.L - 2 - k) * fh, y1 = top - fh * .06, n = Math.max(1, Math.round(room / 17)); for (let q = 0; q < n; q++) { const mid = left + room * (q + .5) / n; put(mid - sw / 2, mid + sw / 2, .06, y1 - sh, y1, uv(...FLAT(i))); } });
		if (long) { const h = Math.min(5.4, fh * (b.L - 1) - .8), wd = h / 3.01, a = r < .25 ? .3 : w.l - .3 - Math.min(1.8, wd), y1 = b.y1 - .5; put(a, a + Math.min(1.8, wd), .09, y1 - h, y1, uv(...LONG(school))); }
		if (side === 0 && (r * 7 % 1) < .55) { const a = r * 13 % 1 < .5 ? .12 : w.l - .12, x = w.ax + ux * a, z = w.az + uz * a; L.slice(0, 4).forEach((i, k) => { const top = b.y1 - (b.L - 2 - k) * fh - .12, h = Math.min(3.1, fh - .25), wd = h / 6 + .06; both(H('sign'), x + w.nx * .12, z + w.nz * .12, x + w.nx * (.12 + wd), z + w.nz * (.12 + wd), top - h, top, uv(...TALL(i)), .06); }); }
	});
}

export function banners(H, q, { cx, cz, inside, ways }) { // between two posts at the kerb, near the crossings
	q.signWalls = []; q.flags = []; const stops = q.data.real.stops;
	for (const e of edgesNear(cx, cz, 145)) {
		const cl = E.c[e]; if (cl < 2 || cl > 5 || E.f[e] & (F.TUNNEL | F.LINK | F.RAISED) || E.walk[e] < 1.6 || E.len[e] < 40 || !N.sig[E.a[e]] && cl > 3) continue; const w = lineOf(e), a = cornerOf(E.a[e]).get(e * 2), b = cornerOf(E.b[e]).get(e * 2 + 1), s0 = Math.max(0, a.out[0], a.out[1]) + 3, s1 = w.len - Math.max(0, b.out[0], b.out[1]) - 3; if (s1 - s0 < 22) continue;
		for (const s of w.dual ? [1] : [-1, 1]) {
			const r = hash(e * 2 + s, 77); if (r > .7) continue; const o = s * (w.hw + .4), m = spot(w, s0 + 12, o), p = spot(w, s0 + 8.9, o), n = spot(w, s0 + 15.1, o); if (!inside(m[0], m[1])) continue;
			if ([p, m, n].some(v => at(v[0], v[1], 1e4).road || SE.crossAt(v[0], v[1], 1.5)) || stops.some(v => Math.hypot(v[0] - m[0], v[1] - m[1]) < 11) || ways.some(v => Math.hypot(v.x - m[0], v.z - m[1]) < 10)) continue;
			const y = at(m[0], m[1], 1e4).y; for (const v of [p, n]) { const g = at(v[0], v[1], 1e4).y; post(H, v[0], v[1], .035, g - .2, y + 3.95); q.signWalls.push([[v[0] - .05, v[1]], [v[0] + .05, v[1]], g - .5, y + 3.9, .05]); }
			const i = r * 1000 % POLITICS.length | 0; both(H('sign'), p[0], p[1], n[0], n[1], y + 3.2, y + 3.82, uv(...PARTY(i)), .012); if (r < .3) both(H('sign'), p[0], p[1], n[0], n[1], y + 2.45, y + 3.07, uv(...PARTY((i + 3) % POLITICS.length)), .012); q.flags.push([m[0], m[1]]);
		}
	}
}

export function kerbSigns(H, q, { inside, fronts, pumps }) { // what one can use from the car: { s: number of the sign, x, z }
	const out = [];
	for (const g of pumps) {
		if (!inside(g.x, g.z)) continue; const y = at(g.x, g.z, 1e4).y, dx = Math.cos(g.a), dz = Math.sin(g.a), P = (a, o) => [g.x + dx * a - dz * o, g.z + dz * a + dx * o], C = H('steel');
		for (const a of [-1.1, 1.1]) { const [x, z] = P(a, 0); C.box(x - .34, y - .1, z - .34, x + .34, y + 1.55, z + .34, [216, 48, 24]); C.box(x - .36, y + 1.05, z - .36, x + .36, y + 1.42, z + .36, DARK); C.box(x - .3, y + 1.55, z - .3, x + .3, y + 1.72, z + .3, [244, 244, 240]); q.signWalls.push([[x - .34, z], [x + .34, z], y - .5, y + 1.7, .34]); }
		const [x, z] = P(0, .1); post(H, x, z, .08, y - .2, y + 4.9); q.signWalls.push([[x - .08, z], [x + .08, z], y - .5, y + 4.8, .08]); const w = 1.5, U = frontUV(FUEL); both(H('front'), x + dz * w, z - dx * w, x - dz * w, z + dx * w, y + 4.2, y + 4.9, U, .1); both(H('front'), x - dx * w, z - dz * w, x + dx * w, z + dz * w, y + 3.4, y + 4.1, U, .1);
		out.push({ s: FUEL, x: g.x, z: g.z }); for (const o of [-3.4, -1.1, 1.1, 3.4]) q.flags.push(P(o, 0)); // no trees between the pumps
	}
	for (const f of fronts) {
		if (f.s < 64 && f.s !== 39 && f.s !== 40) continue; const y = at(f.x + f.nx, f.z + f.nz, 1e4).y, U = frontUV(f.s), tx = -f.nz * (f.w / 2 - .2), tz = f.nx * (f.w / 2 - .2), x = f.x + tx, z = f.z + tz; if (f.b.h > 4.6) both(H('front'), x + f.nx * .15, z + f.nz * .15, x + f.nx * 2.05, z + f.nz * 2.05, y + 3.62, y + 4.12, U, .07); // sticks out over the pavement, to be seen from down the street
		if (f.s === GARAGE || f.s === 39 || f.s === 40 || f.s === DEALER) out.push({ s: f.s === DEALER ? DEALER : GARAGE, x: f.x + f.nx * 4, z: f.z + f.nz * 4 });
	}
	return out;
}
