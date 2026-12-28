// The picture of the world used by the minimap and the big map. One overview (1 px per metre, from the ground grid in land.js)
// for the whole country, and sharp pieces (3 px per metre) painted only for the part being looked at.
import { world, RX, RZ, ROAD, SEGS, MAP, SURF, surf, DISTRICTS, STATIONS } from './world.js';
import { OLD } from './land.js';
import { SEAM, coast, height, placeAt, BLOCKS, ROADS2, CITIES } from './land2.js';
import { groundColour } from './continent.js';
import SKY from './skyline.json';
import * as SE from './seoulland.js';
import { tintOf } from './seoulmesh.js';
import { stepOf } from './mapsteps.js';

const COL = { [SURF.WATER]: 0x1d5466, [SURF.LOW]: 0xd9c597, [SURF.ROAD]: 0x3a3d40, [SURF.LAND]: 0x5a7a48, [SURF.BRIDGE]: 0x6a6e72, [SURF.PIER]: 0x8a6a48, [SURF.WALK]: 0xb4b0a6, [SURF.PATCH]: 0x4a6b3e };
const TINT = { palace: '#b8a878', hanok: '#a89c80', campus: '#7a9a62', lakepark: '#5d8a4a', army: '#6a7450', drill: '#7d6f4a', warbase: '#6a7450', theme: '#a8788a', cargo: '#8a8882', paddy: '#b8a048', farmland: '#7a9444', village: '#8a9a5a', newtown: '#a39d92', golf: '#7cb05a', circuit: '#6a8a4a', wind: '#86a05a', ranch: '#86b05a', airport: '#7a8a68', forest: '#355c34', rock: '#74705f', mountain: '#446a3a' };
const LOT = { park: '#5d8a4a', woods: '#3e6e3e', homes: '#7a9a62', home: '#7a9a62', beach: '#e2cf9a', farm: '#a8a85a', pitch: '#4f8c5a' };
const PX = 3, TILE = 420; // metres on a side

export function createMaps(small = () => false) { // small: a phone, where the overview is kept at half the size (26 MB -> 7)
	const W = MAP.x1 - MAP.x0, H = MAP.z1 - MAP.z0, OW = OLD.x1 - OLD.x0, OH = OLD.z1 - OLD.z0, over = document.createElement('canvas'), tile = document.createElement('canvas');
	let built = false, F = 1, tx = NaN, tz = NaN;
	function details(g) { // expects metres
		for (const [k, , x0, z0, x1, z1] of DISTRICTS) { const c = TINT[k] || (k === 'island' ? null : '#a39d92'); if (c) { g.fillStyle = c; g.fillRect(x0, z0, x1 - x0, z1 - z0); } }
		for (const L of world.lots) { g.fillStyle = LOT[L.special] || '#a39d92'; g.fillRect(L.x0, L.z0, L.x1 - L.x0, L.z1 - L.z0); }
		const poly = (pts, w, c, close) => { g.strokeStyle = c; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); if (close) g.closePath(); g.stroke(); };
		poly(world.mountainRoad, 9, '#4a4d50'); if (world.circuit) poly(world.circuit.path, 13, '#3a3d40', true);
		{ const A = world.airport, [a, b, z] = A.runway; g.fillStyle = '#4a4d52'; g.fillRect(a, z - 26, b - a, 52); g.fillRect(a + 30, A.taxi - 11, b - a - 60, 22); g.fillStyle = '#98999a'; g.fillRect(180, 1556, 920, 136); g.fillStyle = '#eee'; for (let x = a + 60; x < b - 50; x += 60) g.fillRect(x, z - .6, 30, 1.2); }
		g.fillStyle = '#2a6a80'; g.beginPath(); g.ellipse(1620, 330, 60, 75, 0, 0, 7); g.fill();
		{ const A = world.airbase; g.fillStyle = '#8b8f8e'; g.fillRect(A.x0, A.z0 + 18, A.x1 - A.x0, A.z1 - A.z0 - 18); g.fillStyle = '#3a3d40'; g.fillRect(A.x0, A.z0, A.x1 - A.x0, 18); }
	}
	function streets(g, x0, z0, x1, z1, thick = 1) {
		for (const pass of [[8, '#b4b0a6'], [ROAD, '#3a3d40']]) for (const s of SEGS) { const big = s.big, [w0, c] = pass, w = (big ? w0 + 4 : w0) * thick, a = s.a - w, b = s.b + w; g.fillStyle = c; if (s.h ? s.line > z0 - 9 && s.line < z1 + 9 && b > x0 && a < x1 : s.line > x0 - 9 && s.line < x1 + 9 && b > z0 && a < z1) s.h ? g.fillRect(a, s.line - w, b - a, w * 2) : g.fillRect(s.line - w, a, w * 2, b - a); }
	}
	const solids = (g, x0, z0, x1, z1) => { g.fillStyle = '#5e5a55'; for (const s of world.solids) if ((s.kind === 'building' || s.kind === 'ship' || s.kind === 'plane') && s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1) g.fillRect(s.x0, s.z0, s.x1 - s.x0, s.z1 - s.z0); };
	function build() {
		if (built) return; built = true; F = small() ? 2 : 1; const w = over.width = Math.ceil(OW / F), h = over.height = Math.ceil(OH / F), g = over.getContext('2d'), im = g.createImageData(w, h), d = new Uint32Array(im.data.buffer), pal = []; for (const k in COL) { const c = COL[k]; pal[k] = 0xff000000 | (c & 255) << 16 | (c & 0xff00) | c >> 16; }
		for (let z = 0, i = 0; z < h; z++) for (let x = 0; x < w; x++) d[i++] = pal[surf(x * F + OLD.x0, z * F + OLD.z0)]; g.putImageData(im, 0, 0);
		g.scale(1 / F, 1 / F); g.translate(-OLD.x0, -OLD.z0); details(g); streets(g, -1e4, -1e4, 1e4, 1e4); solids(g, -1e4, -1e4, 1e4, 1e4);
		{ const { x, z } = world.isle; g.fillStyle = COL_(SURF.WATER); g.fillRect(x - 66, z - 66, 132, 132); g.fillStyle = '#d9c597'; g.beginPath(); g.arc(x, z, 42, 0, 7); g.fill(); g.fillStyle = '#4a6b3e'; g.beginPath(); g.arc(x, z, 33, 0, 7); g.fill(); }
	}
	// the continent: one point per 16 m, painted a few rows at a time so that nothing waits for it
	const FAR = 16, far = document.createElement('canvas'), fw = Math.ceil(W / FAR), fh = Math.ceil((MAP.z1 - SEAM) / FAR); let row = 0, fg = null;
	function grow(ms) {
		if (row >= fh) return false; if (!fg) { far.width = fw; far.height = fh; fg = far.getContext('2d'); fg.fillStyle = COL_(SURF.WATER); fg.fillRect(0, 0, fw, fh); }
		const t0 = performance.now(), c = [0, 0, 0], im = fg.createImageData(fw, 1), d = im.data;
		do { const z = SEAM + (row + .5) * FAR; for (let i = 0; i < fw; i++) { const x = MAP.x0 + (i + .5) * FAR, o = i * 4, k = coast(x, z), p = k > -10 && placeAt(x, z), y = k > 16 ? (p ? 1 : height(x, z)) : -1; if (y < -.4) { const s = k < -60 ? 0 : 14; d[o] = 29 + s; d[o + 1] = 84 + s; d[o + 2] = 102 + s; } else if (p && !p.deck && !p.bare) { d[o] = 163; d[o + 1] = 157; d[o + 2] = 146; } else { groundColour(x, z, y, 0, c); const s = 1 + (height(x - 8, z - 8) - y) * -.018, q = s < .72 ? .72 : s > 1.25 ? 1.25 : s; d[o] = c[0] * 235 * q; d[o + 1] = c[1] * 235 * q; d[o + 2] = c[2] * 235 * q; } d[o + 3] = 255; } fg.putImageData(im, 0, row++); } while (row < fh && performance.now() - t0 < ms);
		return true;
	}
	// Seoul: one point per 40 m from the heights and the streets; close up the streets, houses and rivers themselves
	const SM = 40, city = document.createElement('canvas'), S = SE.S; let seoulDone = false;
	function seoulOver() {
		if (seoulDone || !S.ready) return; seoulDone = true; const w = city.width = Math.ceil((S.x1 - S.x0) / SM), h = city.height = Math.ceil((S.z1 - S.z0) / SM), g = city.getContext('2d'), im = g.createImageData(w, h), d = im.data;
		for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o += 4) { const x = S.x0 + (i + .5) * SM, z = S.z0 + (j + .5) * SM, y = SE.terrain(x, z), wet = y < -.4, s = Math.max(.72, Math.min(1.25, 1 + (SE.terrain(x - 30, z - 30) - y) * -.014)), t = Math.min(1, y / 260), c = wet ? [36, 98, 120] : [(112 - 34 * t) * s, (136 - 28 * t) * s, (92 - 30 * t) * s]; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = 255; }
		g.putImageData(im, 0, 0); g.scale(1 / SM, 1 / SM); g.translate(-S.x0, -S.z0); g.lineJoin = 'round'; const E = SE.E, P = SE.P;
		for (const [lo, hi, c, wd] of [[5, 7, 'rgba(176,170,160,.62)', 58], [2, 4, '#6a6c70', 44], [0, 1, '#e0a23a', 56]]) { g.strokeStyle = c; g.lineWidth = wd; g.beginPath(); for (let e = 0; e < E.n; e++) if (E.c[e] >= lo && E.c[e] <= hi && !(E.f[e] & SE.F.TUNNEL)) for (let i = E.p0[e]; i < E.p0[e + 1]; i++) i === E.p0[e] ? g.moveTo(P.x[i], P.z[i]) : g.lineTo(P.x[i], P.z[i]); g.stroke(); }
	}
	function seoulSharp(g, x0, z0, x1, z1, k) {
		if (!S.ready || z0 > S.z1 || x1 < S.x0 || x0 > S.x1) return; const E = SE.E, P = SE.P, near = k >= .5;
		if (near) for (let j = Math.floor((Math.max(z0, S.z0) - S.z0) / SE.CHUNK); j <= Math.floor((Math.min(z1, S.z1 - 1) - S.z0) / SE.CHUNK); j++) for (let i = Math.floor((Math.max(x0, S.x0) - S.x0) / SE.CHUNK); i <= Math.floor((Math.min(x1, S.x1 - 1) - S.x0) / SE.CHUNK); i++) { const c = SE.want(i, j); if (!c || c.then) { c?.then(redraw); continue; }
			const a0 = Math.max(0, (x0 - c.x0) / 10 | 0), a1 = Math.min(199, (x1 - c.x0) / 10 | 0), b0 = Math.max(0, (z0 - c.z0) / 10 | 0), b1 = Math.min(199, (z1 - c.z0) / 10 | 0); for (let b = b0; b <= b1; b++) for (let a = a0; a <= a1;) { const v = c.cov[b * 200 + a]; let n = a + 1; while (n <= a1 && c.cov[b * 200 + n] === v) n++; const t = v === 1 || v === 2 ? [36, 98, 120] : tintOf(v); g.fillStyle = `rgb(${t[0] * .82 | 0},${t[1] * .82 | 0},${t[2] * .82 | 0})`; g.fillRect(c.x0 + a * 10, c.z0 + b * 10, (n - a) * 10 + .4, 10.4); a = n; } }
		const all = [...SE.edgesNear((x0 + x1) / 2, (z0 + z1) / 2, Math.max(x1 - x0, z1 - z0) / 2)], lim = k > .5 ? 8 : k > .2 ? 7 : k > .09 ? 6 : 5, wide = Math.max(1, .55 / k / 6), col = c => c < 2 ? '#e0a23a' : c < 5 ? '#44474b' : '#6a6c6e'; g.lineCap = g.lineJoin = 'round';
		for (const pass of near ? [0, 1] : [1]) for (let c = lim; c >= 0; c--) { const by = new Map(); for (const e of all) if (E.c[e] === c && (c < 8 || k > .5)) { const w = Math.round((E.hw[e] + (pass ? 0 : E.walk[e] || .4)) * 2 * (pass ? wide : 1)); (by.get(w) || by.set(w, []).get(w)).push(e); } for (const [w, L] of by) { g.strokeStyle = pass ? c === 8 ? '#8a7a6a' : col(c) : '#c4c0b6'; g.lineWidth = w; g.beginPath(); for (const e of L) for (let i = E.p0[e]; i < E.p0[e + 1]; i++) i === E.p0[e] ? g.moveTo(P.x[i], P.z[i]) : g.lineTo(P.x[i], P.z[i]); g.stroke(); } }
		if (near) for (const c of [SE.chunkAt(x0, z0), SE.chunkAt(x1, z0), SE.chunkAt(x0, z1), SE.chunkAt(x1, z1), SE.chunkAt((x0 + x1) / 2, (z0 + z1) / 2)].filter((c, i, L) => c && L.indexOf(c) === i)) { g.fillStyle = '#5e5a55'; g.beginPath(); for (const b of c.B) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1) { const p = b.p; g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.closePath(); } g.fill(); }
	}
	let redraw = () => {};
	const under = g => { if (S.ready) { seoulOver(); g.drawImage(city, S.x0, S.z0, city.width * SM, city.height * SM); } if (row) g.drawImage(far, MAP.x0, SEAM, fw * FAR, fh * FAR); g.drawImage(over, OLD.x0, OLD.z0, over.width * F, over.height * F); };
	const boxes = (g, x0, z0, x1, z1) => { g.fillStyle = '#5e5a55'; for (const b of BLOCKS) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1) for (const q of SKY.blocks[b.id] || []) g.fillRect(b.x0 + q[0] / 2, b.z0 + q[1] / 2, q[2] / 2, q[3] / 2); };
	const COL_ = k => '#' + COL[k].toString(16).padStart(6, '0');
	// paints the piece of map x0..x1, z0..z1 (metres) with the overview underneath and sharp streets and houses on top
	function sharp(g, x0, z0, x1, z1) {
		build(); 		g.imageSmoothingEnabled = true; under(g); streets(g, x0, z0, x1, z1); boxes(g, x0, z0, x1, z1); seoulSharp(g, x0, z0, x1, z1, v.k > .8 / F && isBig ? v.k : 3); solids(g, x0, z0, x1, z1);
	}
	let isBig = false;
	// g is already turned and moved so that (0, 0) is the player and one unit is one metre
	let stale = false;
	function mini(g, px, pz) {
		build(); if (pz > SEAM - 3000) grow(3); /* the far south is drawn on the way there, or when the big map opens */ if (!(Math.abs(px - tx) < 90 && Math.abs(pz - tz) < 90 && !stale)) { stale = false; tx = Math.round(px); tz = Math.round(pz); tile.width = tile.height = TILE * PX; const q = tile.getContext('2d'); q.fillStyle = COL_(SURF.WATER); q.fillRect(0, 0, TILE * PX, TILE * PX); q.scale(PX, PX); q.translate(TILE / 2 - tx, TILE / 2 - tz); sharp(q, tx - TILE / 2, tz - TILE / 2, tx + TILE / 2, tz + TILE / 2); }
		g.drawImage(tile, tx - TILE / 2 - px, tz - TILE / 2 - pz, TILE, TILE);
	}

	// ---------------------------------------------------------------- the big map: view = centre and pixels per metre
	const v = { x: 0, z: 0, k: 0, min: .1, w: 1, h: 1 };
	function size(w, h) { v.w = w; v.h = h; v.min = Math.min(w / W, h / H) * .66; if (!v.k) { v.k = v.min / .66; } v.k = Math.max(v.min, Math.min(5, v.k)); hold(); }
	function hold() { const rim = Math.min(v.w, v.h) / v.k * .3, hw = v.w / v.k / 2, hh = v.h / v.k / 2, fit = (c, a, b, half) => { const m = (a + b) / 2; return Math.max(Math.min(a + half, m) - rim, Math.min(Math.max(b - half, m) + rim, c)); }; v.x = fit(v.x, MAP.x0, MAP.x1, hw); v.z = fit(v.z, MAP.z0, MAP.z1, hh); }
	const toM = (x, z) => [(x - v.x) * v.k + v.w / 2, (z - v.z) * v.k + v.h / 2], from = (a, b) => [(a - v.w / 2) / v.k + v.x, (b - v.h / 2) / v.k + v.z];
	function zoom(f, a = v.w / 2, b = v.h / 2) { const [x, z] = from(a, b); v.k = Math.max(v.min, Math.min(5, v.k * f)); v.x = x - (a - v.w / 2) / v.k; v.z = z - (b - v.h / 2) / v.k; hold(); }
	function pan(dx, dy) { v.x -= dx / v.k; v.z -= dy / v.k; hold(); }
	function focus(x, z, k) { v.k = Math.max(v.min, k); v.x = x; v.z = z; hold(); }
	function big(g) {
		build(); while (grow(200)); g.save(); g.fillStyle = COL_(SURF.WATER); g.fillRect(0, 0, v.w, v.h); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip(); g.translate(v.w / 2 - v.x * v.k, v.h / 2 - v.z * v.k); g.scale(v.k, v.k); g.imageSmoothingQuality = 'high';
		const [x0, z0] = from(0, 0), [x1, z1] = from(v.w, v.h); isBig = true; if (v.k > .8 / F) sharp(g, x0, z0, x1, z1); else { under(g); if (v.k > .05) seoulSharp(g, x0, z0, x1, z1, v.k); if (z1 > SEAM) { g.save(); g.beginPath(); g.rect(MAP.x0, SEAM - 80, W, H); g.clip(); streets(g, x0, z0, x1, z1, Math.max(1, .16 / v.k)); if (v.k > .25) boxes(g, x0, z0, x1, z1); g.restore(); } }
		isBig = false; const step = stepOf(v.k); if (S.ready && step > 0) { if (step === 1) { g.globalAlpha = .34; g.drawImage(SE.guColours(), S.x0 - 50, S.z0 - 50, SE.guColours().width * 100, SE.guColours().height * 100); } g.globalAlpha = step < 3 ? .9 : .6; g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#0a2230'; g.lineWidth = 3.4 / v.k; g.stroke(SE.guBorders()); g.strokeStyle = '#8fe3ff'; g.lineWidth = 1.4 / v.k; g.stroke(SE.guBorders()); g.globalAlpha = 1; }
			if (step > 1) for (const l of SE.PLACES.lines) { g.strokeStyle = l.color || '#888'; g.lineJoin = 'round'; g.lineWidth = Math.max(2.4 / v.k, 0); g.globalAlpha = v.k > .8 ? .45 : .85; g.beginPath(); for (const w of l.ways) { let on = false; for (const p of w) { if (p[1] > S.z1 || p[1] < S.z0 || p[0] < S.x0 || p[0] > S.x1) { on = false; continue; } on ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); on = true; } } g.stroke(); g.globalAlpha = 1; }
		// subway line
		g.lineWidth = Math.max(3.5, 2.6 / v.k); g.strokeStyle = '#ffffffb0'; g.lineJoin = 'round'; if (step > 1) for (const c of ['#ffffff90', '#2f8f4e']) { g.strokeStyle = c; g.lineWidth = (c === '#2f8f4e' ? 2.4 : 4.4) / v.k; g.beginPath(); STATIONS.forEach((s, i) => (i ? g.lineTo(s.x, s.z) : g.moveTo(s.x, s.z))); g.stroke(); }
		g.restore();
	}
	return { set redraw(f) { redraw = f; }, stale: () => { stale = true; }, build, sharp, mini, big, size, zoom, pan, focus, toM, from, view: v };
}
