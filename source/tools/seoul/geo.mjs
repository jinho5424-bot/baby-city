// Where things lie: degrees -> metres of the game world, and small helpers shared by the baking steps.
import fs from 'fs';
import zlib from 'zlib';
export const LON0 = 126.76, LON1 = 127.19, LAT0 = 37.42, LAT1 = 37.71;
export const MX = 111320 * Math.cos(37.565 * Math.PI / 180), MZ = 110990;
export const X0 = -33500, Z1 = -87, X1 = Math.floor(X0 + (LON1 - LON0) * MX), Z0 = Math.ceil(Z1 - (LAT1 - LAT0) * MZ); // east = +x, south = +z
export const px = lon => X0 + (lon - LON0) * MX, pz = lat => Z1 - (lat - LAT0) * MZ;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const inBox = (x, z, m = 0) => x > X0 - m && x < X1 + m && z > Z0 - m && z < Z1 + m;
// a raster over the whole map
export class Grid {
	constructor(step, T = Float32Array) { this.s = step; this.w = Math.ceil((X1 - X0) / step) + 1; this.h = Math.ceil((Z1 - Z0) / step) + 1; this.d = new T(this.w * this.h); }
	i(x) { return clamp(Math.round((x - X0) / this.s), 0, this.w - 1); } j(z) { return clamp(Math.round((z - Z0) / this.s), 0, this.h - 1); }
	get(x, z) { return this.d[this.j(z) * this.w + this.i(x)]; }
	at(x, z) { const u = clamp((x - X0) / this.s, 0, this.w - 1.001), v = clamp((z - Z0) / this.s, 0, this.h - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * this.w + i, d = this.d; return (d[k] * (1 - a) + d[k + 1] * a) * (1 - b) + (d[k + this.w] * (1 - a) + d[k + this.w + 1] * a) * b; }
	// fill a set of rings (even-odd) with a value or through a function
	poly(rings, v) {
		let z0 = 1e9, z1 = -1e9; for (const r of rings) for (let i = 1; i < r.length; i += 2) { z0 = Math.min(z0, r[i]); z1 = Math.max(z1, r[i]); }
		const j0 = Math.max(0, Math.ceil((z0 - Z0) / this.s)), j1 = Math.min(this.h - 1, Math.floor((z1 - Z0) / this.s)), f = typeof v === 'function' ? v : null;
		for (let j = j0; j <= j1; j++) { const z = Z0 + j * this.s + 1e-4, X = []; for (const r of rings) for (let i = 0, n = r.length, p = n - 2; i < n; p = i, i += 2) { const a = r[p + 1], b = r[i + 1]; if (a > z !== b > z) X.push(r[p] + (r[i] - r[p]) * (z - a) / (b - a)); } X.sort((a, b) => a - b);
			for (let q = 0; q + 1 < X.length; q += 2) for (let i = Math.max(0, Math.ceil((X[q] - X0) / this.s)), e = Math.min(this.w - 1, Math.floor((X[q + 1] - X0) / this.s)); i <= e; i++) { const k = j * this.w + i; this.d[k] = f ? f(this.d[k]) : v; } }
	}
	line(pts, r, v) { for (let n = 0; n + 3 < pts.length; n += 2) { const x = pts[n], z = pts[n + 1], dx = pts[n + 2] - x, dz = pts[n + 3] - z, l = Math.hypot(dx, dz), m = Math.max(1, Math.ceil(l / this.s * 1.5)); for (let q = 0; q <= m; q++) { const cx = x + dx * q / m, cz = z + dz * q / m, R = Math.ceil(r / this.s); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) if (a * a + b * b <= (r / this.s) ** 2 + .3) { const i = Math.round((cx - X0) / this.s) + a, j = Math.round((cz - Z0) / this.s) + b; if (i >= 0 && j >= 0 && i < this.w && j < this.h) this.d[j * this.w + i] = v; } } } }
}
// separable filters
export function pass(g, r, f) { // f(window values as running array) for min/max
	const { w, h } = g, t = new Float32Array(g.d.length);
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = g.d[j * w + i]; for (let q = Math.max(0, i - r); q <= Math.min(w - 1, i + r); q++) m = f(m, g.d[j * w + q]); t[j * w + i] = m; }
	const o = new Float32Array(t.length); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { let m = t[j * w + i]; for (let q = Math.max(0, j - r); q <= Math.min(h - 1, j + r); q++) m = f(m, t[q * w + i]); o[j * w + i] = m; } return Object.assign(new Grid(g.s), { d: o });
}
export function blur(g, r, n = 2) { // box blur, n times
	const { w, h } = g; let a = Float32Array.from(g.d); for (let q = 0; q < n; q++) { const t = new Float32Array(a.length);
		for (let j = 0; j < h; j++) { let s = 0; for (let i = -r; i <= r; i++) s += a[j * w + clamp(i, 0, w - 1)]; for (let i = 0; i < w; i++) { t[j * w + i] = s / (2 * r + 1); s += a[j * w + Math.min(w - 1, i + r + 1)] - a[j * w + Math.max(0, i - r)]; } }
		const o = new Float32Array(a.length); for (let i = 0; i < w; i++) { let s = 0; for (let j = -r; j <= r; j++) s += t[clamp(j, 0, h - 1) * w + i]; for (let j = 0; j < h; j++) { o[j * w + i] = s / (2 * r + 1); s += t[Math.min(h - 1, j + r + 1) * w + i] - t[Math.max(0, j - r) * w + i]; } } a = o; }
	return Object.assign(new Grid(g.s), { d: a });
}
// Copernicus DEM: tiled, deflated 32-bit float GeoTIFF of one degree
export function dem(file) {
	const b = fs.readFileSync(file), u16 = o => b.readUInt16LE(o), u32 = o => b.readUInt32LE(o), T = {}; let p = u32(4);
	for (let i = 0, n = u16(p); i < n; i++) { const o = p + 2 + i * 12, t = u16(o), ty = u16(o + 2), c = u32(o + 4), sz = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 12: 8 }[ty], a = c * sz > 4 ? u32(o + 8) : o + 8; T[t] = ty === 2 ? b.toString('latin1', a, a + c) : Array.from({ length: c }, (_, k) => ty === 3 ? u16(a + k * 2) : ty === 4 ? u32(a + k * 4) : ty === 12 ? b.readDoubleLE(a + k * 8) : b[a + k]); }
	const W = T[256][0], H = T[257][0], tw = T[322][0], th = T[323][0], out = new Float32Array(W * H), nx = Math.ceil(W / tw), pred = T[317]?.[0] || 1;
	T[324].forEach((off, k) => {
		const d = zlib.inflateSync(b.subarray(off, off + T[325][k])), row = tw * 4, f = Buffer.alloc(4), x0 = k % nx * tw, y0 = Math.floor(k / nx) * th;
		for (let y = 0; y < th; y++) { const s = d.subarray(y * row, y * row + row); if (pred === 3) for (let i = 1; i < row; i++) s[i] = s[i] + s[i - 1] & 255; else if (pred !== 1) throw new Error('predictor ' + pred);
			if (y0 + y >= H) continue; for (let x = 0; x < tw && x0 + x < W; x++) { let v; if (pred === 3) { f[3] = s[x]; f[2] = s[tw + x]; f[1] = s[2 * tw + x]; f[0] = s[3 * tw + x]; v = f.readFloatLE(0); } else v = s.readFloatLE(x * 4); out[(y0 + y) * W + x0 + x] = v; } }
	});
	const [lon, lat] = [T[33922][3], T[33922][4]], [sx, sy] = T[33550]; return { W, H, at(lo, la) { const u = clamp((lo - lon) / sx - .5, 0, W - 1.001), v = clamp((lat - la) / sy - .5, 0, H - 1.001), i = u | 0, j = v | 0, a = u - i, c = v - j, k = j * W + i; return (out[k] * (1 - a) + out[k + 1] * a) * (1 - c) + (out[k + W] * (1 - a) + out[k + W + 1] * a) * c; }, lon, lat };
}
// a picture to look at
export function png(file, w, h, rgb) {
	const raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgb.buffer, rgb.byteOffset + y * w * 3, w * 3).copy(raw, y * (w * 3 + 1) + 1);
	const ch = (t, d) => { const o = Buffer.alloc(d.length + 12); o.writeUInt32BE(d.length, 0); o.write(t, 4, 'latin1'); d.copy(o, 8); o.writeUInt32BE(zlib.crc32(o.subarray(4, d.length + 8)), d.length + 8); return o; }, H = Buffer.alloc(13); H.writeUInt32BE(w, 0); H.writeUInt32BE(h, 4); H[8] = 8; H[9] = 2;
	fs.writeFileSync(file, Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), ch('IHDR', H), ch('IDAT', zlib.deflateSync(raw)), ch('IEND', Buffer.alloc(0))]));
}
