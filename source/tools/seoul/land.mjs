// Step 2: the ground. The height data is a surface model (roofs and tree tops included), so towns are filtered down to the street and smoothed.
import fs from 'fs';
import { Grid, dem, pass, blur, X0, X1, Z0, Z1, LON0, LAT0, MX, MZ, smooth, clamp } from './geo.mjs';
export const STEP = 20;
export function land(dir, O) {
	const E = dem(dir + '/Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif'), F = dem(dir + '/Copernicus_DSM_COG_10_N37_00_E127_00_DEM.tif'), dsm = new Grid(STEP), { w, h } = dsm;
	for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const lo = LON0 + i * STEP / MX, la = LAT0 + (Z1 - Z0 - j * STEP) / MZ; dsm.d[j * w + i] = (lo < 127 ? E : F).at(lo, la); }
	const wild = new Grid(STEP), water = new Grid(STEP); for (const a of O.areas) if (/^(wood|forest|nature_reserve|bare_rock|rock|scrub|heath)$/.test(a.k)) wild.poly(a.rings, 1);
	for (let k = 0; k < wild.d.length; k++) if (dsm.d[k] > 140) wild.d[k] = 1;
	for (const b of O.buildings) wild.poly(b.rings, 0); for (const r of O.roads) if (!r.T.tunnel) wild.line(r.p, 12, 0);
	const soft = blur(wild, 3), low = blur(pass(pass(dsm, 4, Math.min), 3, Math.max), 2, 3), trees = blur(dsm, 1, 1), g = new Grid(STEP);
	for (let k = 0; k < g.d.length; k++) { const s = smooth((soft.d[k] - .35) / .5); g.d[k] = low.d[k] * (1 - s) + (trees.d[k] - 7) * s; }
	return { g: blur(g, 1, 1), dsm, wild };
}
