// The picture of the world used by the minimap and the big map. One overview (1 px per metre, from the ground grid in land.js)
// for the whole country, and sharp pieces (3 px per metre) painted only for the part being looked at.
import { world, RX, RZ, ROAD, SEGS, MAP, SURF, surf, DISTRICTS, STATIONS } from './world.js';
import { OLD } from './land.js';
import { SEAM, coast, height, placeAt, BLOCKS, ROADS2, CITIES } from './land2.js';
import { groundColour } from './continent.js';
import SKY from './skyline.json';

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
	const under = g => { if (row) g.drawImage(far, MAP.x0, SEAM, fw * FAR, fh * FAR); g.drawImage(over, OLD.x0, OLD.z0, over.width * F, over.height * F); };
	const boxes = (g, x0, z0, x1, z1) => { g.fillStyle = '#5e5a55'; for (const b of BLOCKS) if (b.x1 > x0 && b.x0 < x1 && b.z1 > z0 && b.z0 < z1) for (const q of SKY.blocks[b.id] || []) g.fillRect(b.x0 + q[0] / 2, b.z0 + q[1] / 2, q[2] / 2, q[3] / 2); };
	const COL_ = k => '#' + COL[k].toString(16).padStart(6, '0');
	// paints the piece of map x0..x1, z0..z1 (metres) with the overview underneath and sharp streets and houses on top
	function sharp(g, x0, z0, x1, z1) {
		build(); 		g.imageSmoothingEnabled = true; under(g); streets(g, x0, z0, x1, z1); boxes(g, x0, z0, x1, z1); solids(g, x0, z0, x1, z1);
	}
	// g is already turned and moved so that (0, 0) is the player and one unit is one metre
	function mini(g, px, pz) {
		build(); grow(3); if (!(Math.abs(px - tx) < 90 && Math.abs(pz - tz) < 90)) { tx = Math.round(px); tz = Math.round(pz); tile.width = tile.height = TILE * PX; const q = tile.getContext('2d'); q.fillStyle = COL_(SURF.WATER); q.fillRect(0, 0, TILE * PX, TILE * PX); q.scale(PX, PX); q.translate(TILE / 2 - tx, TILE / 2 - tz); sharp(q, tx - TILE / 2, tz - TILE / 2, tx + TILE / 2, tz + TILE / 2); }
		g.drawImage(tile, tx - TILE / 2 - px, tz - TILE / 2 - pz, TILE, TILE);
	}

	// ---------------------------------------------------------------- the big map: view = centre and pixels per metre
	const v = { x: 0, z: 0, k: 0, min: .1, w: 1, h: 1 };
	function size(w, h) { v.w = w; v.h = h; v.min = Math.min(w / (W - 260), h / (H - 100)); if (!v.k) { v.k = v.min; } v.k = Math.max(v.min, Math.min(5, v.k)); hold(); }
	function hold() { const hw = v.w / v.k / 2, hh = v.h / v.k / 2, fit = (c, a, b, half) => (b - a <= half * 2 ? (a + b) / 2 : Math.max(a + half, Math.min(b - half, c))); v.x = fit(v.x, MAP.x0, MAP.x1, hw); v.z = fit(v.z, MAP.z0, MAP.z1, hh); }
	const toM = (x, z) => [(x - v.x) * v.k + v.w / 2, (z - v.z) * v.k + v.h / 2], from = (a, b) => [(a - v.w / 2) / v.k + v.x, (b - v.h / 2) / v.k + v.z];
	function zoom(f, a = v.w / 2, b = v.h / 2) { const [x, z] = from(a, b); v.k = Math.max(v.min, Math.min(5, v.k * f)); v.x = x - (a - v.w / 2) / v.k; v.z = z - (b - v.h / 2) / v.k; hold(); }
	function pan(dx, dy) { v.x -= dx / v.k; v.z -= dy / v.k; hold(); }
	function focus(x, z, k) { v.k = Math.max(v.min, k); v.x = x; v.z = z; hold(); }
	function big(g) {
		build(); while (grow(200)); g.save(); g.fillStyle = COL_(SURF.WATER); g.fillRect(0, 0, v.w, v.h); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip(); g.translate(v.w / 2 - v.x * v.k, v.h / 2 - v.z * v.k); g.scale(v.k, v.k); g.imageSmoothingQuality = 'high';
		const [x0, z0] = from(0, 0), [x1, z1] = from(v.w, v.h); if (v.k > .8 / F) sharp(g, x0, z0, x1, z1); else { under(g); if (z1 > SEAM) { g.save(); g.beginPath(); g.rect(MAP.x0, SEAM - 80, W, H); g.clip(); streets(g, x0, z0, x1, z1, Math.max(1, .16 / v.k)); if (v.k > .25) boxes(g, x0, z0, x1, z1); g.restore(); } }
		// subway line
		g.lineWidth = Math.max(3.5, 2.6 / v.k); g.strokeStyle = '#ffffffb0'; g.lineJoin = 'round'; for (const c of ['#ffffff90', '#2f8f4e']) { g.strokeStyle = c; g.lineWidth = (c === '#2f8f4e' ? 2.4 : 4.4) / v.k; g.beginPath(); STATIONS.forEach((s, i) => (i ? g.lineTo(s.x, s.z) : g.moveTo(s.x, s.z))); g.stroke(); }
		g.restore();
	}
	return { build, sharp, mini, big, size, zoom, pan, focus, toM, from, view: v };
}
