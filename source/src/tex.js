// Procedural PBR textures drawn on canvas (no external assets → works offline)
import * as THREE from 'three';
import { onDemand } from './stow.js';

let seed = 1337;
export const rndAt = v => v === undefined ? seed : (seed = v); // where the numbers are, or back to there: what is built in between leaves the rest of the town as it was
export const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
export const setSeed = s => { seed = s >>> 0; };

function canvas(w, h = w) {
	const c = document.createElement('canvas');
	c.width = w; c.height = h;
	return [c, c.getContext('2d')];
}

let maxAniso = 8;
export function setAniso(a) { maxAniso = a; }

function toTex(c, srgb = true, repeat = true) {
	const t = new THREE.CanvasTexture(c);
	if (srgb) t.colorSpace = THREE.SRGBColorSpace;
	if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
	t.anisotropy = maxAniso;
	t.generateMipmaps = true;
	t.minFilter = THREE.LinearMipmapLinearFilter;
	return t;
}

// height canvas → tangent-space normal map
export function normalFrom(hc, strength = 2) {
	const w = hc.width, h = hc.height;
	const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
	const [c, g] = canvas(w, h);
	const img = g.createImageData(w, h), d = img.data;
	const k = strength / 255;
	for (let y = 0; y < h; y++) for (let x = 0, row = y * w, up = (y ? y - 1 : h - 1) * w, dn = (y + 1 < h ? y + 1 : 0) * w; x < w; x++) {
		const dx = (src[(row + (x ? x - 1 : w - 1)) * 4] - src[(row + (x + 1 < w ? x + 1 : 0)) * 4]) * k, dy = (src[(up + x) * 4] - src[(dn + x) * 4]) * k;
		const l = Math.sqrt(dx * dx + dy * dy + 1);
		const i = (row + x) * 4;
		d[i] = (dx / l * 0.5 + 0.5) * 255;
		d[i + 1] = (-dy / l * 0.5 + 0.5) * 255;
		d[i + 2] = (1 / l * 0.5 + 0.5) * 255;
		d[i + 3] = 255;
	}
	g.putImageData(img, 0, 0); hc.width = hc.height = 0; // done with it: phones are slow to give such memory back by themselves
	return toTex(c, false);
}

function noise(g, w, h, n, colors, size = [1, 3], alpha = 1) {
	g.globalAlpha = alpha;
	for (let i = 0; i < n; i++) {
		g.fillStyle = colors[(rnd() * colors.length) | 0];
		const s = size[0] + rnd() * (size[1] - size[0]);
		g.fillRect(rnd() * w, rnd() * h, s, s);
	}
	g.globalAlpha = 1;
}

function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return `rgb(${v},${v},${v})`; }

const cache = {};
function cached(key, fn) { return cache[key] || (cache[key] = fn()); }

// ---------- asphalt ----------
export const asphalt = () => cached('asphalt', () => {
	const S = 512;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S); const [rc, rg] = canvas(S);
	g.fillStyle = '#3b3c3e'; g.fillRect(0, 0, S, S);
	hg.fillStyle = '#808080'; hg.fillRect(0, 0, S, S);
	rg.fillStyle = grey(225); rg.fillRect(0, 0, S, S);
	for (let i = 0; i < 26000; i++) {
		const x = rnd() * S, y = rnd() * S, s = 1 + rnd() * 2.2, v = rnd();
		g.fillStyle = v > .55 ? `rgba(120,118,112,${.25 + rnd() * .4})` : `rgba(18,18,20,${.3 + rnd() * .4})`;
		g.fillRect(x, y, s, s);
		hg.fillStyle = grey(v > .55 ? 170 + rnd() * 70 : 40 + rnd() * 60);
		hg.fillRect(x, y, s, s);
	}
	// patches & oil stains
	for (let i = 0; i < 9; i++) {
		const x = rnd() * S, y = rnd() * S, r = 20 + rnd() * 50;
		const gr = g.createRadialGradient(x, y, 0, x, y, r);
		gr.addColorStop(0, 'rgba(15,15,17,.35)'); gr.addColorStop(1, 'rgba(15,15,17,0)');
		g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
		const rr = rg.createRadialGradient(x, y, 0, x, y, r);
		rr.addColorStop(0, 'rgba(90,90,90,.6)'); rr.addColorStop(1, 'rgba(90,90,90,0)');
		rg.fillStyle = rr; rg.fillRect(x - r, y - r, r * 2, r * 2);
	}
	// cracks
	g.strokeStyle = 'rgba(12,12,12,.7)'; hg.strokeStyle = grey(20);
	for (let i = 0; i < 7; i++) {
		let x = rnd() * S, y = rnd() * S;
		g.lineWidth = hg.lineWidth = .8 + rnd();
		g.beginPath(); hg.beginPath(); g.moveTo(x, y); hg.moveTo(x, y);
		for (let k = 0; k < 12; k++) { x += (rnd() - .5) * 26; y += (rnd() - .5) * 26; g.lineTo(x, y); hg.lineTo(x, y); }
		g.stroke(); hg.stroke();
	}
	return { map: toTex(c), normalMap: normalFrom(hc, 3), roughnessMap: toTex(rc, false) };
});

// ---------- concrete sidewalk tiles ----------
export const sidewalk = () => cached('sidewalk', () => {
	const S = 512, T = 128;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#a7a39a'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(200); hg.fillRect(0, 0, S, S);
	for (let y = 0; y < S; y += T) for (let x = 0; x < S; x += T) {
		const t = 150 + rnd() * 25 | 0;
		g.fillStyle = `rgb(${t + 10},${t + 6},${t - 2})`;
		g.fillRect(x + 2, y + 2, T - 4, T - 4);
	}
	noise(g, S, S, 30000, ['rgba(80,78,72,.35)', 'rgba(210,205,195,.35)', 'rgba(60,58,55,.2)'], [1, 2.5]);
	noise(hg, S, S, 20000, [grey(160), grey(230)], [1, 2]);
	hg.strokeStyle = grey(40); hg.lineWidth = 4; g.strokeStyle = 'rgba(70,66,60,.9)'; g.lineWidth = 3;
	for (let i = 0; i <= S; i += T) {
		for (const ctx of [g, hg]) { ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i, S); ctx.moveTo(0, i); ctx.lineTo(S, i); ctx.stroke(); }
	}
	// gum spots / dirt
	for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(40,38,35,${.15 + rnd() * .2})`; g.beginPath(); g.arc(rnd() * S, rnd() * S, 1.5 + rnd() * 3, 0, 7); g.fill(); }
	return { map: toTex(c), normalMap: normalFrom(hc, 2.5) };
});

// ---------- grass ----------
export const grass = () => cached('grass', () => {
	const S = 512;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#4b6b2f'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(100); hg.fillRect(0, 0, S, S);
	for (let i = 0; i < 20; i++) {
		const x = rnd() * S, y = rnd() * S, r = 40 + rnd() * 90;
		const gr = g.createRadialGradient(x, y, 0, x, y, r);
		const col = rnd() > .5 ? '95,120,50' : '60,85,35';
		gr.addColorStop(0, `rgba(${col},.45)`); gr.addColorStop(1, `rgba(${col},0)`);
		g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
	}
	for (let i = 0; i < 26000; i++) {
		const x = rnd() * S, y = rnd() * S, l = 3 + rnd() * 6, a = (rnd() - .5) * .9;
		const sh = rnd();
		g.strokeStyle = sh > .6 ? `rgba(140,170,80,.55)` : sh > .25 ? 'rgba(70,105,40,.6)' : 'rgba(35,55,22,.6)';
		g.lineWidth = 1;
		g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); g.stroke();
		hg.strokeStyle = grey(sh * 255); hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x + Math.sin(a) * l, y - Math.cos(a) * l); hg.stroke();
	}
	return { map: toTex(c), normalMap: normalFrom(hc, 1.5) };
});

// ---------- sand ----------
export const sand = () => cached('sand', () => {
	const S = 512;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#d8c39a'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(128); hg.fillRect(0, 0, S, S);
	for (let y = 0; y < S; y += 2) {
		const v = 128 + Math.sin(y * .09 + Math.sin(y * .013) * 4) * 40;
		hg.fillStyle = grey(v); hg.fillRect(0, y, S, 2);
	}
	noise(g, S, S, 50000, ['rgba(160,140,105,.5)', 'rgba(240,228,200,.5)', 'rgba(120,105,80,.4)'], [1, 2]);
	noise(hg, S, S, 20000, [grey(60), grey(220)], [1, 2], .5);
	return { map: toTex(c), normalMap: normalFrom(hc, 1.2) };
});

// ---------- plaster / painted facade (white base so it can be tinted by material.color) ----------
export const plaster = () => cached('plaster', () => {
	const S = 512;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#eeeeea'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(128); hg.fillRect(0, 0, S, S);
	noise(g, S, S, 40000, ['rgba(190,188,182,.35)', 'rgba(255,255,255,.4)'], [1, 3]);
	noise(hg, S, S, 40000, [grey(90), grey(170)], [1, 3]);
	// streaks of grime
	for (let i = 0; i < 30; i++) {
		const x = rnd() * S, w = 2 + rnd() * 10;
		const gr = g.createLinearGradient(0, 0, 0, S);
		gr.addColorStop(0, 'rgba(80,75,70,0)'); gr.addColorStop(rnd(), 'rgba(80,75,70,.12)'); gr.addColorStop(1, 'rgba(80,75,70,0)');
		g.fillStyle = gr; g.fillRect(x, 0, w, S);
	}
	// floor band seams every 1/4
	g.fillStyle = 'rgba(90,88,84,.35)'; hg.fillStyle = grey(50);
	for (let y = 0; y < S; y += S / 2) { g.fillRect(0, y, S, 3); hg.fillRect(0, y, S, 3); }
	return { map: toTex(c), normalMap: normalFrom(hc, 1.4) };
});

// ---------- brick ----------
export const brick = () => cached('brick', () => {
	const S = 512, bw = 64, bh = 24;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#b9b2a6'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(40); hg.fillRect(0, 0, S, S);
	for (let r = 0; r * bh < S; r++) {
		const off = r % 2 ? bw / 2 : 0;
		for (let x = -bw; x < S + bw; x += bw) {
			const t = rnd();
			g.fillStyle = `rgb(${150 + t * 60 | 0},${70 + t * 30 | 0},${55 + t * 25 | 0})`;
			g.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
			hg.fillStyle = grey(190 + rnd() * 50); hg.fillRect(x + off + 2, r * bh + 2, bw - 4, bh - 4);
		}
	}
	noise(g, S, S, 30000, ['rgba(60,30,25,.25)', 'rgba(230,190,170,.2)'], [1, 2]);
	noise(hg, S, S, 20000, [grey(150), grey(250)], [1, 2], .6);
	return { map: toTex(c), normalMap: normalFrom(hc, 3), roughnessMap: toTex(flat(225), false) };
});

// ---------- scans that have no painted twin: they start as copies of one of the above until their files arrive (assets.js) ----------
const stand = (key, from, repeat = 1) => () => cached(key, () => { const o = from(), out = {}; for (const k of ['map', 'normalMap', 'roughnessMap']) { const t = out[k] = o[k] ? toTex(o[k].image, k === 'map') : toTex(flat(230), false); t.repeat.set(repeat, repeat); } return out; });
const flat = v => { const [c, g] = canvas(8); g.fillStyle = grey(v); g.fillRect(0, 0, 8, 8); return c; };
export const street = stand('street', asphalt, 2), paving = stand('paving', sidewalk, 1.5), cladding = stand('cladding', brick), panel = stand('panel', plaster), stone = stand('stone', plaster), tile = stand('tile', plaster), sheet = stand('sheet', plaster);

// ---------- roof tiles ----------
export const roofTiles = () => cached('roof', () => {
	const S = 512, tw = 32, th = 40;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#ddd'; g.fillRect(0, 0, S, S);
	for (let r = 0; r * th < S; r++) for (let x = -tw; x < S + tw; x += tw) {
		const off = r % 2 ? tw / 2 : 0, t = .8 + rnd() * .2;
		const gr = g.createLinearGradient(0, r * th, 0, r * th + th);
		gr.addColorStop(0, grey(150 * t)); gr.addColorStop(1, grey(250 * t));
		g.fillStyle = gr; g.fillRect(x + off + 1, r * th, tw - 2, th - 2);
		const hr = hg.createLinearGradient(0, r * th, 0, r * th + th);
		hr.addColorStop(0, grey(40)); hr.addColorStop(1, grey(230));
		hg.fillStyle = hr; hg.fillRect(x + off + 1, r * th, tw - 2, th - 2);
		// rounded tile highlight
		g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + off + tw * .3, r * th, tw * .2, th - 2);
	}
	noise(g, S, S, 15000, ['rgba(40,40,40,.15)'], [1, 3]);
	return { map: toTex(c), normalMap: normalFrom(hc, 3) };
});

// ---------- gravel roof ----------
export const gravel = () => cached('gravel', () => {
	const S = 256;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#77746d'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(128); hg.fillRect(0, 0, S, S);
	for (let i = 0; i < 9000; i++) {
		const x = rnd() * S, y = rnd() * S, r = .6 + rnd() * 1.6, v = rnd();
		g.fillStyle = grey(70 + v * 110); g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
		hg.fillStyle = grey(100 + v * 155); hg.beginPath(); hg.arc(x, y, r, 0, 7); hg.fill();
	}
	return { map: toTex(c), normalMap: normalFrom(hc, 2) };
});

// ---------- wood planks ----------
export const wood = () => cached('wood', () => {
	const S = 256;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#8a6440'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(160); hg.fillRect(0, 0, S, S);
	for (let y = 0; y < S; y++) for (let x = 0; x < S; x += 2) {
		const v = Math.sin(x * .05 + Math.sin(y * .03) * 3 + Math.sin(x * .3) * .3) * .5 + .5;
		g.fillStyle = `rgba(60,38,20,${v * .25})`; g.fillRect(x, y, 2, 1);
	}
	g.fillStyle = 'rgba(40,25,12,.8)'; hg.fillStyle = grey(20);
	for (let y = 0; y < S; y += 32) { g.fillRect(0, y, S, 2); hg.fillRect(0, y, S, 2); }
	noise(g, S, S, 4000, ['rgba(30,20,10,.25)', 'rgba(200,160,120,.15)'], [1, 2]);
	return { map: toTex(c), normalMap: normalFrom(hc, 2) };
});

// ---------- tree bark ----------
export const bark = () => cached('bark', () => {
	const S = 256;
	const [c, g] = canvas(S); const [hc, hg] = canvas(S);
	g.fillStyle = '#4a3828'; g.fillRect(0, 0, S, S);
	hg.fillStyle = grey(100); hg.fillRect(0, 0, S, S);
	for (let i = 0; i < 400; i++) {
		const x = rnd() * S, y = rnd() * S, l = 10 + rnd() * 40;
		g.strokeStyle = `rgba(${rnd() > .5 ? '20,14,8' : '110,90,70'},.6)`; g.lineWidth = 1 + rnd() * 3;
		g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - .5) * 4, y + l); g.stroke();
		hg.strokeStyle = grey(rnd() * 255); hg.lineWidth = g.lineWidth; hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x, y + l); hg.stroke();
	}
	return { map: toTex(c), normalMap: normalFrom(hc, 4) };
});

// ---------- leaf card (alpha) ----------
export const leaves = (hue = 0) => cached('leaves' + hue, () => {
	const S = 256;
	const [c, g] = canvas(S);
	g.clearRect(0, 0, S, S);
	for (let i = 0; i < 160; i++) {
		const x = S / 2 + (rnd() - .5) * S * .85, y = S / 2 + (rnd() - .5) * S * .85;
		if (Math.hypot(x - S / 2, y - S / 2) > S * .45) continue;
		const a = rnd() * Math.PI * 2, l = 10 + rnd() * 12;
		const sh = .6 + rnd() * .5;
		const base = hue ? [70, 95, 40] : [62, 100, 38];
		g.fillStyle = `rgb(${base[0] * sh | 0},${base[1] * sh | 0},${base[2] * sh | 0})`;
		g.save(); g.translate(x, y); g.rotate(a);
		g.beginPath(); g.ellipse(0, 0, l, l * .42, 0, 0, Math.PI * 2); g.fill();
		g.strokeStyle = 'rgba(30,50,20,.6)'; g.lineWidth = .7; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke();
		g.restore();
	}
	const t = toTex(c, true, false);
	return t;
});

// ---------- fabric (for clothes) ----------
export const fabric = () => cached('fabric', () => {
	const S = 128;
	const [hc, hg] = canvas(S);
	hg.fillStyle = grey(128); hg.fillRect(0, 0, S, S);
	for (let y = 0; y < S; y += 2) { hg.fillStyle = grey(y % 4 ? 90 : 170); hg.fillRect(0, y, S, 1); }
	for (let x = 0; x < S; x += 2) { hg.fillStyle = `rgba(${x % 4 ? '60,60,60' : '200,200,200'},.5)`; hg.fillRect(x, 0, 1, S); }
	return { normalMap: normalFrom(hc, 1.2) };
});

// ---------- tire tread ----------
export const tread = () => cached('tread', () => {
	const [hc, hg] = canvas(64, 256);
	hg.fillStyle = grey(200); hg.fillRect(0, 0, 64, 256);
	hg.fillStyle = grey(30);
	for (let y = 0; y < 256; y += 16) { hg.save(); hg.translate(32, y); hg.rotate(.35); hg.fillRect(-40, -3, 80, 6); hg.restore(); }
	hg.fillRect(20, 0, 4, 256); hg.fillRect(40, 0, 4, 256);
	return { normalMap: normalFrom(hc, 4) };
});

// ---------- painted metal scratches (generic roughness variation) ----------
export const scratches = () => cached('scratches', () => {
	const S = 256;
	const [c, g] = canvas(S);
	g.fillStyle = grey(110); g.fillRect(0, 0, S, S);
	for (let i = 0; i < 300; i++) {
		g.strokeStyle = grey(140 + rnd() * 80); g.lineWidth = .5 + rnd();
		const x = rnd() * S, y = rnd() * S, a = rnd() * 7, l = 5 + rnd() * 30;
		g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
	}
	noise(g, S, S, 6000, [grey(90), grey(150)], [1, 3], .5);
	return toTex(c, false);
});

export const canvasTexture = c => toTex(c, true, false);

// ---------- text sign ----------
const asked = draw => onDemand(toTex(null, true, false), draw);
export const signTexture = (text, bg, fg, w, h) => asked(() => signCanvas(text, bg, fg, w, h));
export function signCanvas(text, bg = '#1d2a2a', fg = '#f4e7c0', w = 512, h = 128) {
	const [c, g] = canvas(w, h);
	g.fillStyle = bg; g.fillRect(0, 0, w, h);
	g.strokeStyle = 'rgba(255,255,255,.25)'; g.lineWidth = 6; g.strokeRect(6, 6, w - 12, h - 12);
	let fs = h * .55;
	g.font = `900 ${fs}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`;
	while (g.measureText(text).width > w * .88 && fs > 10) { fs -= 2; g.font = `900 ${fs}px system-ui, "Apple SD Gothic Neo", "Malgun Gothic", sans-serif`; }
	g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.shadowColor = fg; g.shadowBlur = 8;
	g.fillText(text, w / 2, h / 2 + 2);
	return c;
}

// Shop signs, 512 x 128. Three makes, picked by the name: a dark board with lit letters, a white light box with a coloured
// mark, and a painted board with thick letters. sub: the small line under or beside the name.
const MARKS = ['●', '★', '♥', '♣', '◆', '▲'];
export function shopSign(text, sub, bg, fg, n) {
	const w = 512, h = 128, [c, g] = canvas(w, h), F = 'system-ui, "Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif', kind = n % 3, HUE = [6, 24, 44, 128, 172, 208, 226, 282, 338][(n >>> 3) % 9];
	const fit = (t, x, y, size, max, weight = 900, align = 'center') => { let s = size; g.font = `${weight} ${s}px ${F}`; const m = g.measureText(t).width; if (m > max) { s *= max / m; g.font = `${weight} ${s}px ${F}`; } g.textAlign = align; g.textBaseline = 'middle'; g.fillText(t, x, y); return Math.min(m, max); };
	const fade = (a, b) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); };
	if (kind === 0) {
		g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 0; x < w; x += 11) g.fillRect(x, 0, 4, h); // slatted board
		g.save(); g.translate(3, 4); g.fillStyle = 'rgba(0,0,0,.6)'; fit(text, w / 2, h * .44, 70, w * .84); g.restore(); // the letters stand off the board
		g.shadowColor = fg; g.shadowBlur = 9; g.fillStyle = fg; fit(text, w / 2, h * .44, 70, w * .84); g.shadowBlur = 0; g.globalAlpha = .8; fit(sub, w / 2, h * .83, 17, w * .8, 700); g.globalAlpha = 1;
	} else if (kind === 1) {
		fade('#ebe9e1', '#d0cdc3'); const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, `hsl(${HUE},72%,46%)`); q.addColorStop(1, `hsl(${HUE},76%,36%)`); g.fillStyle = q; g.fillRect(0, 0, 118, h); g.fillRect(0, h - 12, w, 12);
		g.fillStyle = '#fff'; g.beginPath(); g.arc(59, 56, 38, 0, 7); g.fill(); g.fillStyle = `hsl(${HUE},76%,38%)`; fit([...text][0], 59, 59, 50, 60);
		g.fillStyle = `hsl(${HUE},60%,24%)`; fit(text, 315, h * .42, 64, 350); g.fillStyle = '#55534e'; fit(sub, 315, h * .77, 17, 340, 700);
	} else {
		fade(`hsl(${HUE},62%,40%)`, `hsl(${HUE},66%,29%)`); g.fillStyle = 'rgba(255,255,255,.09)'; g.fillRect(0, 0, w, h * .46);
		g.fillStyle = 'rgba(0,0,0,.42)'; fit(text, w / 2 + 3, h * .43 + 4, 72, w * .74); g.fillStyle = HUE > 30 && HUE < 60 ? '#2a1c08' : '#fffaf0'; const m = fit(text, w / 2, h * .43, 72, w * .74);
		g.fillStyle = '#ffe27a'; if (HUE > 30 && HUE < 60) g.fillStyle = '#8a1c12'; for (const s of [-1, 1]) fit(MARKS[(n >>> 6) % 6], w / 2 + s * (m / 2 + 34), h * .43, 30, 40); fit(sub, w / 2, h * .83, 17, w * .8, 700);
	}
	g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 6; g.strokeRect(0, 0, w, h); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 2; g.strokeRect(5, 5, w - 10, h - 10); // metal rim
	return c;
}

export const plateTexture = text => asked(() => plateCanvas(text));
function plateCanvas(text) {
	const [c, g] = canvas(256, 64);
	g.fillStyle = '#f3f3ee'; g.fillRect(0, 0, 256, 64);
	g.strokeStyle = '#222'; g.lineWidth = 4; g.strokeRect(3, 3, 250, 58);
	g.fillStyle = '#1a1a1a'; g.font = '800 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.fillText(text, 128, 34);
	return c;
}

// soft round sprite (muzzle flash, glow, particles)
export const glowSprite = () => cached('glow', () => {
	const [c, g] = canvas(128);
	const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,240,200,.8)'); gr.addColorStop(1, 'rgba(255,200,120,0)');
	g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
	return toTex(c, true, false);
});

export const flashSprite = () => cached('flash', () => {
	const [c, g] = canvas(128);
	g.translate(64, 64);
	for (let i = 0; i < 7; i++) {
		g.rotate(Math.PI * 2 / 7 + rnd() * .3);
		const gr = g.createLinearGradient(0, 0, 60, 0);
		gr.addColorStop(0, 'rgba(255,250,220,1)'); gr.addColorStop(1, 'rgba(255,160,40,0)');
		g.fillStyle = gr; g.beginPath(); g.moveTo(0, -6); g.lineTo(40 + rnd() * 20, 0); g.lineTo(0, 6); g.fill();
	}
	const gr = g.createRadialGradient(0, 0, 0, 0, 0, 30);
	gr.addColorStop(0, 'rgba(255,255,240,1)'); gr.addColorStop(1, 'rgba(255,200,80,0)');
	g.fillStyle = gr; g.fillRect(-30, -30, 60, 60);
	return toTex(c, true, false);
});

// water normal map (tileable sum of sines)
export const waterNormals = () => cached('waterN', () => {
	const S = 256;
	const [hc, hg] = canvas(S);
	const img = hg.createImageData(S, S), d = img.data;
	const waves = [];
	for (let i = 0; i < 14; i++) waves.push([((rnd() * 8) | 0) + 1, ((rnd() * 8) | 0) - 4, rnd() * 6.28, .3 + rnd()]);
	for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
		let v = 0;
		for (const [kx, ky, p, a] of waves) v += Math.sin((kx * x + ky * y) / S * Math.PI * 2 + p) * a / Math.hypot(kx, ky);
		const i = (y * S + x) * 4; const g8 = 128 + v * 30;
		d[i] = d[i + 1] = d[i + 2] = g8; d[i + 3] = 255;
	}
	hg.putImageData(img, 0, 0);
	return normalFrom(hc, 3);
});
