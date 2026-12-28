// The big buildings of Seoul that stand open: warehouse store, shopping malls, the indoor amusement park, car parks below ground.
// They are not rooms somewhere else but part of the city: one walks or drives in from the street, and everything that works outside
// works in here too (guns, police, cars, people). seoulland.js knows their floors (SE.halls), so the ground under anybody is the right one.
//   plans.js style: each kind lays out floors, walls and furniture in its own place, x to the right, z towards the front door, y up
//   Site: records it all; what it looks like is only made when somebody comes near, a little per frame
import * as THREE from 'three';
import { setDry } from './snowcover.js';
import * as SE from './seoulland.js';
import { kit, slab, box, cyl, ball, place, free, boxUV, addMat, need, have } from './roomkit.js';
import { prism, area } from './hitbox.js';
import { canvasTexture } from './tex.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import { tankModel } from './army.js';
import { materials as bossMats } from './bosskit.js';
import { PLANS, SITES } from './seoulplans.js';
import { SHOPS } from './seoulnames.js';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, CURB = .15, FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const G = 4; // metres between the points people walk along in here

// ---------------------------------------------------------------- laying out
export const minus = (r, holes) => { let L = [r]; for (const h of holes) L = L.flatMap(q => { const [a, b, c, d] = q, [e, f, g, i] = [Math.max(a, h[0]), Math.max(b, h[1]), Math.min(c, h[2]), Math.min(d, h[3])]; if (e >= g || f >= i) return [q]; return [[a, b, c, f], [a, i, c, d], [a, f, e, i], [g, f, c, i]].filter(q => q[2] - q[0] > .01 && q[3] - q[1] > .01); }); return L; };
export class Site {
	constructor(h) { Object.assign(this, h); this.floors = []; this.walls = []; this.draw = { out: [], in: [] }; this.items = []; this.escs = []; this.spots = []; this.signs = []; this.movers = []; this.rides = []; this.cars = []; this.stairs = []; this.lamps = []; this.zone = 'in'; }
	outside(f) { this.zone = 'out'; f(); this.zone = 'in'; return this; }
	add(m, geo, ...at) { this.draw[this.zone].push(k => k.add(m, typeof geo === 'function' ? geo() : geo, ...at)); return this; }
	// something solid; it is a box unless `see` says otherwise
	block(x0, y0, z0, x1, y1, z1) { this.walls.push([x0, z0, x1, z1, y0, y1]); return this; }
	box(m, x0, y0, z0, x1, y1, z1, solid = true) { this.draw[this.zone].push(k => { const g = slab(x1 - x0, y1 - y0, z1 - z0); k.add(m, SPAN[m.split(':')[0]] ? boxUV(g, SPAN[m.split(':')[0]]) : g, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); }); if (solid) this.block(x0, y0, z0, x1, y1, z1); return this; }
	// a wall along x or z with openings [from, to, height]
	wall(m, x0, z0, x1, z1, y0, y1, gaps = [], t = .3, see = true) { const ax = Math.abs(x1 - x0) > Math.abs(z1 - z0), a = ax ? Math.min(x0, x1) : Math.min(z0, z1), b = ax ? Math.max(x0, x1) : Math.max(z0, z1), c = ax ? z0 : x0, put = (p, q, u, v) => { if (q - p < .02 || v - u < .02) return; const r = ax ? [p, u, c - t / 2, q, v, c + t / 2] : [c - t / 2, u, p, c + t / 2, v, q]; see ? this.box(m, ...r) : this.block(...r); }; let p = a; for (const [f, g, h] of [...gaps].sort((u, v) => u[0] - v[0])) { put(p, f, y0, y1); put(f, g, y0 + h, y1); p = g; } put(p, b, y0, y1); return this; }
	floor(m, x0, z0, x1, z1, y, { holes = [], t = .35, under = null } = {}) { for (const [a, b, c, d] of minus([x0, z0, x1, z1], holes)) { this.floors.push([a, b, c, d, y, y, null]); if (m) { const nx = Math.ceil((c - a) / 60), nz = Math.ceil((d - b) / 60); for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) this.box(m, a + (c - a) * i / nx, y - .06, b + (d - b) * j / nz, a + (c - a) * (i + 1) / nx, y, b + (d - b) * (j + 1) / nz, false); if (t > .1) this.box(under || 'ceil', a, y - t, b, c, y - .06, d, false); this.walls.push([a, b, c, d, y - t, y - .02, 'slab']); } } return this; }
	// a sloping way from (y0) to (y1), along x or z
	ramp(m, x0, z0, x1, z1, y0, y1, axis, side = null) { this.floors.push([x0, z0, x1, z1, y0, y1, axis]); if (m) this.draw[this.zone].push(k => { const l = axis === 'x' ? x1 - x0 : z1 - z0, w = axis === 'x' ? z1 - z0 : x1 - x0, a = Math.atan2(y1 - y0, l), L = Math.hypot(l, y1 - y0), g = boxUV(slab(axis === 'x' ? L : w, .3, axis === 'x' ? w : L), 3); k.add(m, g, (x0 + x1) / 2, (y0 + y1) / 2 - .15 / Math.cos(a), (z0 + z1) / 2, axis === 'x' ? 0 : -a, 0, axis === 'x' ? a : 0); }); if (side) { const n = Math.ceil((axis === 'x' ? x1 - x0 : z1 - z0) / 2); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, ya = y0 + (y1 - y0) * t0, yb = y0 + (y1 - y0) * t1, lo = Math.min(ya, yb) - .3, hi = Math.max(ya, yb) + side; for (const s of [0, 1]) axis === 'x' ? this.block(x0 + (x1 - x0) * t0, lo, (s ? z1 : z0) - .08, x0 + (x1 - x0) * t1, hi, (s ? z1 : z0) + .08) : this.block((s ? x1 : x0) - .08, lo, z0 + (z1 - z0) * t0, (s ? x1 : x0) + .08, hi, z0 + (z1 - z0) * t1); } } return this; }
	// a piece of wall that runs in any direction
	slant(m, x0, z0, x1, z1, y0, y1, t = .4) { const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l * t / 2, nz = (x1 - x0) / l * t / 2, P = [[x0 + nx, z0 + nz], [x1 + nx, z1 + nz], [x1 - nx, z1 - nz], [x0 - nx, z0 - nz]]; this.walls.push([Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1])), y0, y1, null, P]); if (m) this.add(m, () => slab(l + .05, y1 - y0, t), (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, 0, -Math.atan2(z1 - z0, x1 - x0), 0); return this; }
	// escalator, or a sloping belt for trolleys: from (a, y0) to (b, y1) along the axis, `c` its middle. dir 1: runs from a to b
	esc(axis, c, a, b, y0, y1, dir, belt = false, w = 1.1) { const lo = Math.min(a, b), hi = Math.max(a, b), ya = a < b ? y0 : y1, yb = a < b ? y1 : y0, r = axis === 'x' ? [lo, c - w / 2, hi, c + w / 2] : [c - w / 2, lo, c + w / 2, hi]; this.ramp(null, ...r, ya, yb, axis, 1); this.escs.push({ axis, c, lo, hi, ya, yb, dir: (a < b ? 1 : -1) * dir, belt, w }); this.stairs.push([axis === 'x' ? [lo - 1.4, c, ya] : [c, lo - 1.4, ya], axis === 'x' ? [hi + 1.4, c, yb] : [c, hi + 1.4, yb], (a < b ? 1 : -1) * dir]); return this; }
	// many copies of one thing: name, how it is made, and where: [x, y, z, turn]. size [w, h, d] = what one bumps into
	many(name, make, list, size = null, far = null, see = 1e9) { this.items.push({ name, make, far, see, list, zone: this.zone }); if (size) for (const [x, y, z, r = 0] of list) { const t = Math.abs(Math.sin(r)) > .7, w = (t ? size[2] : size[0]) / 2, d = (t ? size[0] : size[2]) / 2; this.block(x - w, y, z - d, x + w, y + size[1], z + d); } return this; }
	sign(text, x, y, z, ry, w, h, bg, fg, lit = .7) { this.signs.push({ text, x, y, z, ry, w, h, bg, fg, lit, zone: this.zone }); return this; }
	spot(kind, x, y, z, label, r = 2.2) { this.spots.push({ kind, x, y, z, label, r }); return this; }
	light(x, y, z, w = 1.3, d = .3) { return this.add('panel', () => slab(w, .05, d), x, y - .03, z); }
}
const SPAN = { cement: 5, stone: 2.4, planks: 2.4, clad: 6, tiles: 1.6, marble: 1.2, brickwork: 3 };

// ---------------------------------------------------------------- materials that only these buildings have
let mats = null, _ribs = null;
const drawn = (f, s = 256) => { const c = document.createElement('canvas'); c.width = c.height = s; f(c.getContext('2d')); const t = canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const speck = (g, base, n, a) => { g.fillStyle = base; g.fillRect(0, 0, 256, 256); for (let i = 0; i < n; i++) { const q = Math.sin(i * 91.7) * 4e4, r = Math.sin(i * 37.3) * 4e4, x = (q - Math.floor(q)) * 256, y = (r - Math.floor(r)) * 256; g.fillStyle = `rgba(${i % 2 ? '0,0,0' : '255,255,255'},${a})`; g.beginPath(); g.arc(x, y, 1 + i % 9, 0, 7); g.fill(); } };
const ribs = () => _ribs ||= drawn(g => { speck(g, '#ffffff', 200, .015); for (let i = 0; i < 12; i++) { const x = i * 256 / 12; g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x, 0, 2.2, 256); g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(x + 2.2, 0, 6, 256); } g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(0, 254, 256, 2); }); // metal sheets with ribs
function materials(M, night) {
	if (mats) return; const std = (k, o) => { const m = new THREE.MeshStandardMaterial(o); m.name = 'hall:' + k; addMat(k, () => m); return m; }; mats = { cement: std('cement', { map: drawn(g => { speck(g, '#aaa8a2', 500, .012); g.strokeStyle = '#8e8c87'; g.lineWidth = 1.5; g.strokeRect(0, 0, 256, 256); }), roughness: .42 }), stone: std('stone', { map: drawn(g => { speck(g, '#cfcac0', 1400, .02); for (let i = 0; i < 4; i++) { g.fillStyle = ['rgba(0,0,0,.025)', 'rgba(255,255,255,.05)', 'rgba(255,255,255,.02)', 'rgba(0,0,0,.01)'][i]; g.fillRect(i % 2 * 128, (i >> 1) * 128, 128, 128); } g.strokeStyle = '#a8a398'; g.lineWidth = 1.2; g.strokeRect(0, 0, 128, 256); g.strokeRect(0, 0, 256, 128); g.strokeRect(0, 0, 256, 256); }), roughness: .22 }), planks: std('planks', { map: M.planks?.map || M.plaster.map, color: 0xc89a68, roughness: .6 }), clad: std('clad', { map: ribs(), color: 0xe9eaea, roughness: .6, metalness: .1 }), brickwork: std('brickwork', { map: (M.brick || M.plaster).map, normalMap: (M.brick || M.plaster).normalMap, roughness: .85 }) };
	for (const [k, c] of [['cladDark', 0x3a3f46], ['cladBlue', 0x2c5c96], ['cladYellow', 0xf2b705], ['cladRed', 0xc0392b]]) { SPAN[k] = 6; mats[k] = std(k, { map: ribs(), color: c, roughness: .5, metalness: .1 }); }
	mats.asphalt = std('asphalt', { map: drawn(g => { speck(g, '#4a4d50', 1200, .03); }), roughness: .95 }); SPAN.asphalt = 8; mats.facade = std('facade', { color: 0x5f7f94, roughness: .08, metalness: .75 }); mats.pane = std('pane', { color: 0x9fc4d4, roughness: .04, metalness: .35, transparent: true, opacity: .26, depthWrite: false }); mats.sky = std('sky', { color: 0xcfe4ee, roughness: .06, metalness: .2, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide });
	{ const glassy = (a, b, c) => ({ map: drawn(g => { g.fillStyle = b; g.fillRect(0, 0, 256, 256); for (let j = 0; j < 2; j++) for (let i = 0; i < 6; i++) { const v = Math.sin(i * 12.9 + j * 78.2) * .5 + .5; g.fillStyle = a; g.globalAlpha = .75 + v * .25; g.fillRect(i * 256 / 6 + 1.5, j * 128 + 16, 256 / 6 - 3, 110); g.globalAlpha = 1; } }), color: c, roughness: .12, metalness: .55 }); mats.tower = std('tower', glassy('#9fb9c8', '#dfe8ee', 0xffffff)); mats.golden = std('golden', glassy('#c08a2c', '#8a5c18', 0xffffff)); }
	mats.ice = std('ice', { color: 0xe8f4fa, roughness: .08, metalness: .05 }); mats.grass = std('grass', { map: M.grass?.map, color: 0x9fc27a, roughness: 1 }); SPAN.grass = 6;
	mats.step = std('step', { color: 0x8b9096, roughness: .45, metalness: .6 });
}
// shop signs, all on one picture
let board = null;
function boards() {
	if (board) return board; const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d'); g.textAlign = 'center'; g.textBaseline = 'middle';
	SHOPS.slice(0, 64).forEach(([t, bg, fg], i) => { const x = i % 4 * 256, y = (i / 4 | 0) * 64; g.fillStyle = bg; g.fillRect(x, y, 256, 64); g.fillStyle = fg; let s = 38; do g.font = `900 ${s}px ${FONT}`; while (g.measureText(t).width > 226 && --s > 8); g.fillText(t, x + 128, y + 34); });
	const t = canvasTexture(c); t.anisotropy = 4; const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .55, roughness: .4 }); m.name = 'hall:board'; addMat('board', () => m); return board = m;
}
export const kitOf = () => kit();
export const boardGeo = (i, w, h) => { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let k = 0; k < 4; k++) u.setXY(k, (i % 4 + .01 + u.getX(k) * .98) / 4, 1 - ((i >> 2) + 1 - u.getY(k)) / 16); return g; };
function signMesh(q) {
	const c = document.createElement('canvas'), k = Math.min(160, 1024 / q.w); c.width = Math.max(64, q.w * k | 0); c.height = Math.max(32, q.h * k | 0); const g = c.getContext('2d'); if (q.bg) { g.fillStyle = q.bg; g.fillRect(0, 0, c.width, c.height); } g.fillStyle = q.fg || '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const L = q.text.split('\n'); let s = c.height * .72 / L.length; do g.font = `900 ${s}px ${FONT}`; while (Math.max(...L.map(t => g.measureText(t).width)) > c.width * .93 && (s -= 1) > 6); L.forEach((t, i) => g.fillText(t, c.width / 2, c.height * (i + .54) / L.length));
	const t = canvasTexture(c); t.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(q.w, q.h), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: q.lit, roughness: .5, transparent: !q.bg, alphaTest: q.bg ? 0 : .3, side: q.bg ? THREE.FrontSide : THREE.DoubleSide })); m.position.set(q.x, q.y, q.z); m.rotation.y = q.ry; if (q.flat) m.rotation.set(-Math.PI / 2, 0, q.ry); m.userData.sign = true; return m;
}

// ---------------------------------------------------------------- all of them, laid out before the city is read
export function layOut() {
	const E = SE.E; for (const d of SITES) { if (!PLANS[d.kind]) continue;
		let { a, w, d: dd } = d; a = a * Math.PI / 180; if (d.turn === undefined) { // the front looks onto the nearest street
			let best = 1e9, pick = 0, road = 45; for (let q = 0; q < 4; q++) { if (d.kind === 'estate' && (q % 2 ? w : dd) > (q % 2 ? dd : w) * 1.5) continue; /* the front is a long side */ const t = a + q * Math.PI / 2, D = q % 2 ? w : dd, x = d.x - Math.sin(t) * (D / 2 + 6), z = d.z + Math.cos(t) * (D / 2 + 6); let m = 1e9, rd = 45; for (const e of SE.edgesNear(x, z, 90)) { if (E.c[e] < 2 || E.c[e] > 6 || E.f[e] & (SE.F.TUNNEL | SE.F.RAISED)) continue; const p = SE.project(SE.wayPoints([SE.OFF + E.a[e], SE.OFF + E.a[e]], [SE.OFF + E.b[e], SE.OFF + E.b[e]]), x, z); if (p.d + E.c[e] * 2 < m) { m = p.d + E.c[e] * 2; rd = p.d + 4; } } if (m < best) { best = m; pick = q; road = rd; } } d.road = road; a += pick * Math.PI / 2; if (pick % 2) [w, dd] = [dd, w];
		} else { a += d.turn * Math.PI / 2; if (d.turn % 2) [w, dd] = [dd, w]; }
		const fx = d.x - Math.sin(a) * dd / 2, fz = d.z + Math.cos(a) * dd / 2, h = new Site({ ...d, a, w, d: dd, c: Math.cos(a), s: Math.sin(a), y: d.y ?? Math.max(1, Math.round((SE.terrain(d.x, d.z) + SE.terrain(fx, fz) * 2) / 3 * 10) / 10), r: Math.hypot(w, dd) / 2 });
		PLANS[d.kind](h); h.floors.forEach(f => { f[4] += h.y; f[5] += h.y; }); h.top = Math.max(...h.floors.map(f => f[4]), ...h.walls.map(q => h.y + q[5])); SE.clearSite(h); SE.halls.push(h);
	}
	SE.forget(); return SE.halls;
}

// ---------------------------------------------------------------- points people walk along
function network(h) {
	if (h.net) return h.net; const levels = [...new Set(h.floors.filter(f => !f[6]).map(f => f[4]))].filter(y => !h.noWalk?.includes(Math.round((y - h.y) * 10) / 10)), nx = Math.ceil((h.w + 12) / G), nz = Math.ceil((h.d + 12) / G), P = [], id = new Map(), key = (l, i, j) => l * 1e6 + j * 1000 + i, busy = levels.map(() => new Uint8Array(nx * nz));
	levels.forEach((y, l) => { for (const q of [...h.walls, ...(h.keep || []).map(k => [...k, 0, 20])]) { if (q[6] || q[4] + h.y > y + 1.5 || q[5] + h.y < y + .35) continue; const e = .42; for (let j = Math.max(0, Math.ceil((q[1] - e + h.d / 2 + 6) / G - .5)); j <= Math.min(nz - 1, Math.floor((q[3] + e + h.d / 2 + 6) / G - .5)); j++) for (let i = Math.max(0, Math.ceil((q[0] - e + h.w / 2 + 6) / G - .5)); i <= Math.min(nx - 1, Math.floor((q[2] + e + h.w / 2 + 6) / G - .5)); i++) busy[l][j * nx + i] = 1; } });
	const at = (i, j) => [(i + .5) * G - h.w / 2 - 6, (j + .5) * G - h.d / 2 - 6];
	levels.forEach((y, l) => { for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const [x, z] = at(i, j); if (busy[l][j * nx + i]) continue; const out = Math.abs(x) > h.w / 2 || Math.abs(z) > h.d / 2, on = h.floors.some(f => !f[6] && !f.track && f[4] === y && x > f[0] + .3 && x < f[2] - .3 && z > f[1] + .3 && z < f[3] - .3); if (!on && !(out && !h.under && Math.abs(y - h.y) < .1)) continue; id.set(key(l, i, j), P.length); P.push({ x, z, y, l, i, j, out, to: [] }); } });
	const cut = (a, b) => h.walls.some(q => !q[6] && q[4] + h.y < a.y + 1.5 && q[5] + h.y > a.y + .5 && crosses(a, b, q)); const crosses = (a, b, q) => { let t0 = 0, t1 = 1; for (const [o, d, lo, hi] of [[a.x, b.x - a.x, q[0] - .3, q[2] + .3], [a.z, b.z - a.z, q[1] - .3, q[3] + .3]]) { if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; } let u = (lo - o) / d, v = (hi - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 >= t1) return false; } return true; };
	P.forEach((p, n) => { for (const [a, b] of [[1, 0], [0, 1], [1, 1], [1, -1]]) { const m = id.get(key(p.l, p.i + a, p.j + b)); if (m === undefined || cut(p, P[m])) continue; p.to.push(m); P[m].to.push(n); } });
	const near = (x, z, y) => { let b = -1, bd = 60; P.forEach((p, n) => { if (Math.abs(p.y - y) > .6 || p.n === 'x') return; const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < bd && !cut({ x, z, y: p.y }, p)) { bd = d; b = n; } }); return b; };
	for (const [a, b, dir] of h.stairs) { const A = P.length, B = A + 1, na = near(a[0], a[1], a[2] + h.y), nb = near(b[0], b[1], b[2] + h.y); if (na < 0 || nb < 0) continue; P.push({ x: a[0], z: a[1], y: a[2] + h.y, to: [na], n: 'x' }, { x: b[0], z: b[1], y: b[2] + h.y, to: [nb], n: 'x' }); P[na].to.push(A); P[nb].to.push(B); if (dir >= 0) P[A].to.push(B); if (dir <= 0) P[B].to.push(A); }
	const main = new Uint8Array(P.length), heart = []; let best = []; for (let s = 0; s < P.length; s++) { if (main[s]) continue; const q = [s]; main[s] = 1; for (let i = 0; i < q.length; i++) for (const t of P[q[i]].to) if (!main[t]) { main[t] = 1; q.push(t); } if (q.length > best.length) best = q; } for (const i of best) if (!P[i].out && P[i].n !== 'x') heart.push(i);
	const from = P.map(() => []); P.forEach((p, n) => p.to.forEach(t => from[t].push(n))); const cache = new Map();
	const field = g => { let f = cache.get(g); if (f) return f; f = new Int16Array(P.length).fill(-1); f[g] = 0; const q = [g]; for (let i = 0; i < q.length; i++) for (const n of from[q[i]]) if (f[n] < 0) { f[n] = f[q[i]] + 1; q.push(n); } if (cache.size > 60) cache.clear(); cache.set(g, f); return f; };
	const links = []; const close = (x, z, y) => { for (const [a, b, dir] of links) { const dx = b.x - a.x, dz = b.z - a.z, t = ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz); if (t > .04 && t < .96 && Math.hypot(a.x + dx * t - x, a.z + dz * t - z) < .8 && Math.abs(a.y + (b.y - a.y) * t - y) < 1.2) return P.indexOf(dir < 0 ? a : b); } /* on the way up or down: to its end */ let b = 0, bd = 1e9; for (let n = 0; n < P.length; n++) { const p = P[n], d = (p.x - x) ** 2 + (p.z - z) ** 2 + (p.y - y) ** 2 * 12; if (d < bd) { bd = d; b = n; } } return b; };
	for (let i = 0; i < P.length - 1; i++) if (P[i].n === 'x' && P[i + 1].n === 'x' && (P[i].to.includes(i + 1) || P[i + 1].to.includes(i))) links.push([P[i], P[i + 1], P[i].to.includes(i + 1) ? 1 : -1]);
	return h.net = { P, heart, field, close };
}

// ---------------------------------------------------------------- on screen and in the way
export function createHalls({ scene, M, isMobile, addToGrid, removeFromGrid, player, night, spawnCar, world, npcs, camera: cam, guard, inside }) {
	materials(M, night); boards(); setTimeout(() => { camera = cam; }); const live = new Map(), FARR = isMobile ? 700 : 1100, NEAR = 85, own = [], ONE = new V3(1, 1, 1), m4 = new M4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0); let now = null, mix = 0, tick = 0, stations = null;
	const gap = (h, x, z) => { const [u, v] = SE.toHall(h, x, z); return Math.hypot(Math.max(0, Math.abs(u) - h.w / 2), Math.max(0, Math.abs(v) - h.d / 2)); };
	const group = h => { const g = new THREE.Group(); g.position.set(h.x, h.y, h.z); g.rotation.y = -h.a; g.updateMatrixWorld(true); g.userData.hall = h.id; return g; };
	function solids(h) {
		if (h.solids) return h.solids; return h.solids = h.walls.map(([x0, z0, x1, z1, y0, y1, k, pts]) => { const p = (pts || [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]).flatMap(([x, z]) => SE.fromHall(h, x, z)), o = area(p) > 0 ? p : [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], P = prism(o, h.y + y0, h.y + y1); return { x0: P.x0, x1: P.x1, z0: P.z0, z1: P.z1, h: h.y + y1 - CURB, kind: 'wall', parts: k === 'slab' ? [Object.assign(P, { y1: P.y1 - .01 })] : [P], hall: h, slab: k === 'slab' }; });
	}
	function* make(h, zone) {
		const g = group(h), t0 = kit(); let k = kit(), n = 0; for (const f of h.draw[zone]) { f(k); if (++n % 60 === 0) yield; if (n % 900 === 0) { g.add(k.build()); k = kit(); yield; } } g.add(k.build()); yield;
		for (const it of h.items) { if (it.zone !== zone || !it.list.length) continue; if (typeof it.make === 'string' && it.make !== 'cars') { const o = MODELS[it.make]?.(); if (o) { o.updateMatrixWorld(true); const l = []; o.traverse(m => { if (m.isMesh) l.push(m); }); for (const m of l) { const im = new THREE.InstancedMesh(m.geometry, m.material, it.list.length); it.list.forEach(([x, y, z, r = 0], n) => im.setMatrixAt(n, m4.compose(p1.set(x, y, z), Q.setFromAxisAngle(UP, r), ONE).multiply(m.matrixWorld))); im.computeBoundingSphere(); im.castShadow = true; g.add(im); } } yield; continue; }
			if (it.make === 'cars') { yield* parkedCars(h, g, it.list); continue; } const q = kit(); it.make(q, kit); if (q.models().length && !have(q.models().map(v => v[0]))) { need(q.models().map(v => v[0])); for (let i = 0; i < 400 && !have(q.models().map(v => v[0])); i++) yield 'wait'; } const o = q.build(), of = it.far && (() => { const f = kit(); it.far(f); return f.build(); })(), cells = new Map(); yield;
			for (const p of it.list) { const key = Math.floor(p[0] / CELL) + '_' + Math.floor(p[2] / CELL) + '_' + Math.round(p[1]); cells.has(key) ? cells.get(key).push(p) : cells.set(key, [p]); } // near ones in full, the ones further away simpler, and only what is in the picture
			for (const L of cells.values()) { const ms = L.map(([x, y, z, r = 0, s = 1]) => new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, r), new V3(s, s, s))), a = new THREE.Group(), b = of && new THREE.Group(), n = L.length, c = [L.reduce((t, p) => t + p[0], 0) / n, L[0][1], L.reduce((t, p) => t + p[2], 0) / n]; place(a, [[o, ms]]); if (b) { place(b, [[of, ms]]); g.add(b); } g.add(a); if (zone === 'in') (h.cells ||= []).push({ a, b, c, r: Math.max(...L.map(p => Math.hypot(p[0] - c[0], p[2] - c[2]))), see: it.see }); } yield; }
		for (const s of h.signs) if (s.zone === zone) { g.add(signMesh(s)); yield; }
		if (zone === 'in') { h.moving = []; for (const e of h.escs) g.add(...escalator(h, e)); for (const v of h.movers) { const o = v.make(); g.add(o); h.moving.push([o, v.run]); yield; } }
		g.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.userData.noTrace = true; if (zone === 'in') o.castShadow = false; } }); return g; // no sun comes in here, so nothing in here casts its shadow
	}
	// cars that only stand there: the simple version of the real ones, in the colours one sees on the street
	const carTpl = new Map();
	function* parkedCars(h, g, list) {
		const kinds = PARK.filter(t => MD.VEHICLES[t]), by = kinds.map(() => []); list.forEach((p, i) => by[(i * 7 + (i >> 2)) % kinds.length].push(p));
		for (const [i, t] of kinds.entries()) { if (!by[i].length) continue; let o = carTpl.get(t); if (!o) { o = MD.makeVehicle(t, '#ffffff', {}); carTpl.set(t, o); AS.registerCar(o); } for (let n = 0; n < 900 && !o.userData.far; n++) yield 'wait'; o.updateMatrixWorld(true); const src = o.userData.far || o.userData.body; o.position.set(0, 0, 0); const meshes = []; src.traverse(m => { if (m.isMesh && m.geometry) { let M = new M4(), q = m; while (q && q !== o) { q.updateMatrix(); M.premultiply(q.matrix); q = q.parent; } meshes.push([m, M]); } });
			for (const [m, M] of meshes) { const im = new THREE.InstancedMesh(m.geometry, m === o.userData.farPaint ? paint() : m.material, by[i].length); im.userData.shared = true; by[i].forEach(([x, y, z, r], n) => { im.setMatrixAt(n, m4.compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(UP, r), ONE).multiply(M)); if (m === o.userData.farPaint) im.setColorAt(n, tint.set(COLORS[(n * 5 + i * 3) % COLORS.length])); }); im.computeBoundingSphere(); g.add(im); (h.cells ||= []).push({ a: im, b: null, c: [by[i][0][0], by[i][0][1], by[i][0][2]], r: 200, see: 1e9 }); } yield; }
	}
	let _paint = null; const tint = new THREE.Color(), paint = () => _paint ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .3, roughness: .32 }), { name: 'hall:paint' });
	const PARK = ['sedan', 'suv', 'hatch', 'van', 'pickup'], COLORS = ['#f2f3f4', '#1c1e22', '#8c9196', '#e8e8e6', '#3a4048', '#c9ccd0', '#22314a', '#7a1f1f', '#f4f4f2', '#55595e'];
	const CELL = 14, eye = new V3(); let camera = null;
	function sort(h) { if (!h.cells || !camera) return; const [u, v] = SE.toHall(h, camera.position.x, camera.position.z), y = camera.position.y - h.y, out = Math.max(Math.abs(u) - h.w / 2, Math.abs(v) - h.d / 2) > 3; for (const c of h.cells) { const d = Math.hypot(c.c[0] - u, c.c[2] - v) - c.r, up = Math.abs(c.c[1] + 1.5 - y), other = c.c[1] < -1 !== y < -.5, on = d < c.see && !(up > 3.2 && d > (h.atrium ? Math.min(h.see || 60, c.see * .45) : other ? 14 : 22)) && !(out && (d > 45 || c.c[1] < -1)); const near = !c.b || d < (isMobile ? 7 : 11); c.a.visible = on && near; if (c.b) c.b.visible = on && !near; } }
	function escalator(h, e) { // the frame with its hand rails, and the steps that move
		const l = e.hi - e.lo, dy = e.yb - e.ya, a = Math.atan2(dy, l), L = Math.hypot(l, dy), k = kit(), X = e.axis === 'x', mid = [(e.lo + e.hi) / 2, (e.ya + e.yb) / 2];
		for (const s of [-1, 1]) { const o = s * (e.w / 2 + .06), at = (m, w, hh, t, up) => { const q = slab(X ? w : t, hh, X ? t : w); X ? k.add(m, q, mid[0], mid[1] + up, e.c + o, 0, 0, a) : k.add(m, q, e.c + o, mid[1] + up, mid[0], -a, 0, 0); }; at('metal', L, .34, .12, -.05); at('pane', L, .72, .03, .5); at('rubber', L, .07, .09, .9); at('lamp', L, .025, .02, .14); }
		k.add('metal', slab(X ? L : e.w, .3, X ? e.w : L), X ? mid[0] : e.c, mid[1] - .34, X ? e.c : mid[0], X ? 0 : -a, 0, X ? a : 0); const g = k.build(), step = e.belt ? .5 : .42, n = Math.floor(L / step), geo = e.belt ? slab(X ? step * .97 : e.w, .05, X ? e.w : step * .97) : slab(X ? step * Math.cos(a) * 1.02 : e.w, .24, X ? e.w : step * Math.cos(a) * 1.02), im = new THREE.InstancedMesh(geo, mats.step, n); im.frustumCulled = false; e.im = im; e.n = n; e.a = a; e.L = L; e.step = step; e.q = e.belt ? new THREE.Quaternion().setFromAxisAngle(X ? new V3(0, 0, 1) : new V3(1, 0, 0), X ? a : -a) : new THREE.Quaternion(); run(e, 0); return [g, im];
	}
	const MODELS = { tank: () => tankModel(bossMats({ iron: 0x59613f, rust: 0x464c33, fire: [2.4, 2.1, 1.5] })) }, p1 = new V3();
	const p0 = new V3(); function run(e, t) { const off = ((t * .62 * e.dir) % e.step + e.step) % e.step, c = Math.cos(e.a), s = Math.sin(e.a); for (let i = 0; i < e.n; i++) { const u = i * e.step + off, v = e.lo + u * c, y = e.ya + u * s - (e.belt ? .03 : .12); e.axis === 'x' ? p0.set(v, y, e.c) : p0.set(e.c, y, v); e.im.setMatrixAt(i, m4.compose(p0, e.q, ONE)); } e.im.instanceMatrix.needsUpdate = true; }
	const carry = (h, pos, dt) => { if (!h.escs.length) return; const [u, v] = SE.toHall(h, pos.x, pos.z); for (const e of h.escs) { const X = e.axis === 'x', s = X ? u : v, o = X ? v : u; if (Math.abs(o - e.c) > e.w / 2 + .1 || s < e.lo || s > e.hi) continue; const y = h.y + e.ya + (e.yb - e.ya) * (s - e.lo) / (e.hi - e.lo); if (Math.abs(pos.y - y) > .7) continue; const d = e.dir * .62 * Math.cos(e.a) * dt; pos.x += X ? h.c * d : -h.s * d; pos.z += X ? h.s * d : h.c * d; return; } };

	const put = (h, zone) => { const q = live.get(h) || {}; live.set(h, q); if (q[zone] || q[zone + 'Run']) return; q[zone + 'Run'] = make(h, zone); };
	const drop = (h, zone) => { const q = live.get(h); if (!q) return; q[zone + 'Run'] = null; if (q[zone]) { scene.remove(q[zone]); q[zone].traverse(o => { if (o.userData.sign) { o.material.map.dispose(); o.material.dispose(); } }); free(q[zone]); q[zone] = null; } if (zone === 'in') { h.moving = null; h.cells = null; for (const r of h.rides) { const i = world.rides.indexOf(r.live); if (i >= 0) world.rides.splice(i, 1); } for (const c of h.parked || []) spawnCar.drop(c); h.parked = null; } if (zone === 'out') { if (h.gridded) { removeFromGrid(h.solids); h.gridded = false; } live.delete(h); } };
	function update(dt, T) {
		const p = player().pos; if (++tick % 12 === 1) for (const h of SE.halls) { if (h.under) continue; /* seoulstations.js looks after those */ const back = p.x > 5000 && inside?.(), d = back ? gap(h, back.x, back.z) : p.x > 5000 ? 1e9 : gap(h, p.x, p.z); const FA = h.far || FARR; if (d < FA) put(h, 'out'); else if (d > FA * 1.15 && live.has(h)) { drop(h, 'in'); drop(h, 'out'); } if (d < (h.near || NEAR)) { put(h, 'in'); if (!h.gridded) { addToGrid(solids(h)); h.gridded = true; } } else if (d > (h.near || NEAR) * 1.4 + 20 && live.get(h)?.in) drop(h, 'in'); if (d < 260 && !h.gridded) { addToGrid(solids(h)); h.gridded = true; } }
		const t0 = performance.now(); for (const [h, q] of live) for (const z of ['in', 'out']) { const r = q[z + 'Run']; if (!r) continue; const lim = z === 'in' && gap(h, p.x, p.z) < 25 ? 12 : 4; while (performance.now() - t0 < lim) { const v = r.next(); if (v.value === 'wait') break; if (v.done) { q[z + 'Run'] = null; q[z] = v.value; v.value.visible = !h.hide; scene.add(v.value); if (z === 'in') { ready(h); sort(h); h.staff = 0; } break; } } }
		if (tick % 20 === 0) { let b = null, bd = 90; if (p.x < 5000) for (const h of SE.halls) if (!h.open && !h.under) { const d = gap(h, p.x, p.z); if (d < bd) { bd = d; b = h; } } b = SE.below(p.x, p.z, p.y) || b; setDry(b, b ? b.top - .8 : 0); }
		if (tick % 40 === 0) { const h = SE.room(p.x, p.z, 0, p.y), q = player(); q.hallDoor = h && !h.open ? nav.door(h, p.x, p.z) : null; if (h && (!h.open || h.army) && live.get(h)?.in && guard && (h.staff | 0) < (h.guards ?? 99) && (h.staff | 0) < (h.army ? isMobile ? 5 : 12 : isMobile ? 2 : 4)) { const at = nav.random(h); if (at && Math.hypot(at.x - p.x, at.z - p.z) > 22) { guard(h, at); h.staff = (h.staff | 0) + 1; } } }
		now = p.x > 5000 ? null : SE.roofed(p.x, p.y, p.z); mix = Math.max(0, Math.min(1, mix + (now ? 1 : -1) * dt * 1.7));
		for (const [h, q] of live) if (q.in) { const near = gap(h, p.x, p.z) < 60; if (!near) continue; if (tick % 6 === 0) sort(h); for (const e of h.escs) if (e.im) run(e, T); for (const [o, f] of h.moving) f(o, T, dt, h); carry(h, p, dt); for (const n of npcs) if (n.hall?.h === h) carry(h, n.pos, dt); }
	}
	function ready(h) { for (const r of h.rides) { const [x, z] = SE.fromHall(h, r.x, r.z); r.live = { ...r, x, z, seat: (...a) => { const [u, v, w, yaw, tilt] = r.seat(...a), [X, Z] = SE.fromHall(h, u, w); return tilt === undefined ? [X, h.y + v, Z, yaw - h.a] : [X, h.y + v, Z, yaw - h.a, tilt]; } }; world.rides.push(r.live); } if (h.cars.length) { h.parked = h.cars.map(([x, y, z, a], i) => { const [X, Z] = SE.fromHall(h, x, z); return spawnCar(X, h.y + y, Z, a - h.a, i); }).filter(Boolean); } }

	// ---------------------------------------------------------------- people
	const nav = {
		at: (x, z, m = 5) => SE.room(x, z, m), inside: pos => { const h = SE.room(pos.x, pos.z, 0, pos.y); return h && !h.open && (h.pit || SE.roofed(pos.x, pos.y, pos.z)) ? h : null; },
		// the next point on the way to (x, z, y); null once it is close enough to walk straight
		step(h, n, x, z, y) { const N = network(h); if (!N.P.length) return null; const m = n.hw ||= {}; if (m.h !== h) { m.h = h; m.at = -1; } if ((m.t = (m.t || 0) - 1) <= 0 || m.at < 0) { m.t = 90; const [u, v] = SE.toHall(h, n.pos.x, n.pos.z); m.at = N.close(u, v, n.pos.y); } const gk = Math.round(x) * 7919 + Math.round(z) * 31 + Math.round(y); if (m.gk !== gk) { m.gk = gk; const [u, v] = SE.toHall(h, x, z); m.goal = N.close(u, v, y); } return walkField(h, N, n, m); },
		// somebody strolling about in here: from one place to another
		stroll(h, n, away) { const N = network(h); if (!N.heart.length) return null; const m = n.hw ||= {}; if (m.h !== h || m.at < 0 || m.at === undefined) { m.h = h; const [u, v] = SE.toHall(h, n.pos.x, n.pos.z); m.at = N.close(u, v, n.pos.y); m.goal = undefined; } if (m.goal === undefined || m.goal === m.at || away && !m.away) { let b = N.heart[Math.random() * N.heart.length | 0]; if (away) { let bd = -1; const [u, v] = SE.toHall(h, away.x, away.z); for (let i = 0; i < 8; i++) { const c = N.heart[Math.random() * N.heart.length | 0], d = Math.hypot(N.P[c].x - u, N.P[c].z - v) + Math.abs(N.P[c].y - (away.y || 0)) * 4; if (d > bd) { bd = d; b = c; } } } m.goal = b; } m.away = !!away; return walkField(h, N, n, m); },
		random(h) { const N = network(h); if (!N.heart.length) return null; const p = N.P[N.heart[Math.random() * N.heart.length | 0]], [x, z] = SE.fromHall(h, p.x + (Math.random() - .5) * 1.6, p.z + (Math.random() - .5) * 1.6); return { x, y: p.y, z }; },
		door(h, x, z) { if (h.under) return stations?.doorway(x, z)?.street || null; const N = network(h), [u, v] = SE.toHall(h, x, z); let b = null, bd = 1e9; for (const p of N.P) if (p.out && p.to.some(t => !N.P[t].out)) { const d = Math.hypot(p.x - u, p.z - v); if (d < bd) { bd = d; b = p; } } if (!b) return null; const [X, Z] = SE.fromHall(h, b.x, b.z); return { x: X, y: b.y, z: Z }; },
		network,
	};
	function walkField(h, N, n, m) {
		const f = N.field(m.goal); let p = N.P[m.at], [X, Z] = SE.fromHall(h, p.x, p.z); if (Math.hypot(X - n.pos.x, Z - n.pos.z) < (p.n === 'x' ? .7 : 1.3)) { if (f[m.at] < 0) { m.goal = undefined; m.gk = null; return null; } if (f[m.at] === 0) { m.done = true; return null; } let b = -1; for (const t of p.to) if (f[t] >= 0 && (b < 0 || f[t] < f[b] || f[t] === f[b] && (t * 31 + (n.avSeed || 0)) % 7 < 3)) b = t; if (b >= 0) { m.at = b; m.t = 90; p = N.P[b]; [X, Z] = SE.fromHall(h, p.x, p.z); } } m.done = false; return { x: X, z: Z, y: p.y };
	}
	// ---------------------------------------------------------------- what there is to do
	function prompt(p) { const h = SE.room(p.pos.x, p.pos.z, 4, p.pos.y); if (!h) return null; const [u, v] = SE.toHall(h, p.pos.x, p.pos.z); let b = null, bd = 1e9; for (const s of h.spots) { const d = Math.hypot(s.x - u, s.z - v); if (d < s.r && d < bd && Math.abs(p.pos.y - h.y - s.y) < 1.6) { bd = d; b = s; } } return b && { ...b, h }; }
	return {
		update, prompt, nav, live, put, drop, solids, set stations(v) { stations = v; },
		finish(h) { const q = live.get(h); if (!q?.inRun) return; for (let i = 0; i < 1e5; i++) { const v = q.inRun.next(); if (v.done) { q.inRun = null; q.in = v.value; v.value.visible = !h.hide; scene.add(v.value); ready(h); sort(h); h.staff = 0; return; } } }, // at once: somebody is about to walk in
		 get now() { return now; }, get mix() { return mix; },
		// the light of the lamps instead of the light of day, fading over on the way in
		light({ sun, hemi, scene: s, renderer }) { if (mix <= 0) return; const l = (a, b) => a + (b - a) * mix; sun.intensity = l(sun.intensity, sun.intensity * (now?.under ? .04 : .25)); hemi.intensity = l(hemi.intensity, now?.under ? .86 : .95); hemi.color.lerp(white, mix); hemi.groundColor.lerp(now?.under || dim ? bright : floorC, mix); dim = !!now?.under; s.environmentIntensity = l(s.environmentIntensity, .62); renderer.toneMappingExposure = l(renderer.toneMappingExposure, 1); now?.mood?.({ sun, hemi, scene: s }); },
		busy: h => !!(live.get(h)?.inRun || live.get(h)?.outRun),
	};
}
const white = new THREE.Color(0xfff6ea), floorC = new THREE.Color(0xb8b2a8), bright = new THREE.Color(0xdcd8d0); let dim = false; // white light everywhere in the subway
