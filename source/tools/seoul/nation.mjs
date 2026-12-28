// Every building of Seoul as the state has it on record: GIS건물통합정보 (국토교통부, V-World, CC BY). Outline, floors, height and use; the shapefile lies beside the map file, in <dir>/bldg.
import fs from 'fs';
import v8 from 'v8';
import { px, pz, inBox } from './geo.mjs';
// EPSG:5186 (transverse Mercator, GRS80, 127E 38N, 200000 / 600000) -> degrees
const a = 6378137, f = 1 / 298.257222101, e2 = f * (2 - f), ep = e2 / (1 - e2), D = Math.PI / 180, arc = p => a * ((1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256) * p - (3 * e2 / 8 + 3 * e2 ** 2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * p) + (15 * e2 ** 2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * p) - 35 * e2 ** 3 / 3072 * Math.sin(6 * p)), M0 = arc(38 * D);
const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
export function degrees(x, y) {
	const mu = (M0 + y - 600000) / (a * (1 - e2 / 4 - 3 * e2 ** 2 / 64 - 5 * e2 ** 3 / 256)), p = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 ** 2 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
	const s = Math.sin(p), c = Math.cos(p), t = Math.tan(p) ** 2, C = ep * c * c, N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, d = (x - 200000) / N;
	return [127 + (d - (1 + 2 * t + C) * d ** 3 / 6 + (5 - 2 * C + 28 * t - 3 * C * C + 8 * ep + 24 * t * t) * d ** 5 / 120) / c / D, (p - N * Math.tan(p) / R * (d * d / 2 - (5 + 3 * t + 10 * C - 4 * C * C - 9 * ep) * d ** 4 / 24)) / D];
}
// what it is used for -> kind of building (see T in town.mjs)
const USE = u => !u ? undefined : /공동주택/.test(u) ? 'flats' : /단독|다가구/.test(u) ? 'home' : /근린생활/.test(u) ? 0 : /업무|방송/.test(u) ? 3 : /교육연구/.test(u) ? 5 : /노유자|공공용|수련|교정|문화|운동|관광/.test(u) ? 8 : /종교/.test(u) ? 7 : /숙박/.test(u) ? 9 : /공장|창고|위험물|분뇨|발전|동\.식물|자동차/.test(u) ? 6 : /판매/.test(u) ? 4 : /의료|장례/.test(u) ? 13 : /운수/.test(u) ? 12 : 0;
export function nation(dir) {
	const at = dir + '/bldg', cache = dir + '/bldg.cache'; if (fs.existsSync(cache)) return v8.deserialize(fs.readFileSync(cache)); if (!fs.existsSync(at)) return [];
	const n0 = fs.readdirSync(at).find(q => /^AL_D010_11_.*\.shp$/.test(q)).slice(0, -4), shp = fs.readFileSync(`${at}/${n0}.shp`), fd = fs.openSync(`${at}/${n0}.dbf`), hd = Buffer.alloc(4096); fs.readSync(fd, hd, 0, 4096, 0);
	const N = hd.readUInt32LE(4), H = hd.readUInt16LE(8), R = hd.readUInt16LE(10), F = {}; for (let p = 32, o = 1; hd[p] !== 13; p += 32) { F[hd.toString('latin1', p, p + 11).split('\0')[0]] = [o, hd[p + 16]]; o += hd[p + 16]; }
	const td = new TextDecoder('euc-kr'), out = [], BL = 4000, buf = Buffer.alloc(BL * R); let from = -1; const str = (k, c) => { const b = Math.floor(k / BL); if (b !== from) { fs.readSync(fd, buf, 0, buf.length, H + b * BL * R); from = b; } const o = (k - b * BL) * R + F[c][0]; let e = o + F[c][1]; while (e > o && (buf[e - 1] === 32 || buf[e - 1] === 0)) e--; return e === o ? '' : td.decode(buf.subarray(o, e)).trim(); };
	for (let p = 100, k = 0; p < shp.length && k < N; k++) { const len = shp.readInt32BE(p + 4) * 2, q = p + 8; p = q + len; if (shp.readInt32LE(q) !== 5) continue; const np = shp.readInt32LE(q + 36), nv = shp.readInt32LE(q + 40), v0 = q + 44 + np * 4;
		const u = USE(str(k, 'A9')), L = parseInt(str(k, 'A26')) || 0, h = parseFloat(str(k, 'A16')) || 0, name = str(k, 'A24'), dong = str(k, 'A25'), wood = /목구조/.test(str(k, 'A11'));
		for (let r = 0; r < np; r++) { const s = shp.readInt32LE(q + 44 + r * 4), e = r + 1 < np ? shp.readInt32LE(q + 48 + r * 4) : nv, P = []; let A = 0; for (let i = s; i < e; i++) { const x = shp.readDoubleLE(v0 + i * 16), y = shp.readDoubleLE(v0 + i * 16 + 8), [lo, la] = degrees(x, y); P.push(Math.round(px(lo) * 100) / 100, Math.round(pz(la) * 100) / 100); } for (let i = s; i + 1 < e; i++) A += (shp.readDoubleLE(v0 + i * 16) - 2e5) * (shp.readDoubleLE(v0 + i * 16 + 24) - 55e4) - (shp.readDoubleLE(v0 + i * 16 + 16) - 2e5) * (shp.readDoubleLE(v0 + i * 16 + 8) - 55e4);
			if (A > 0) continue; // clockwise is an outline, the other way a courtyard
			if (inBox(P[0], P[1])) out.push({ p: P, u, L, h, name, dong, wood }); } }
	fs.closeSync(fd); fs.writeFileSync(cache, v8.serialize(out)); return out;
}

// Both maps in one list. The state's outline goes first, except where the open map knows more about a building (its name, its parts, its height).
export function merge(O, L, seoul, roads, log) {
	const C = 60, n = { kept: 0, gone: 0, told: 0, twice: 0, road: 0, added: 0 }, box = p => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); c = Math.max(c, p[i]); b = Math.min(b, p[i + 1]); d = Math.max(d, p[i + 1]); } return [a, b, c, d]; };
	const inside = (p, x, z) => { let c = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > z !== p[j + 1] > z && x < (p[j] - p[i]) * (z - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) c = !c; return c; };
	class Near { constructor() { this.m = new Map(); } keys(q, f) { for (let i = Math.floor(q[0] / C); i <= Math.floor(q[2] / C); i++) for (let j = Math.floor(q[1] / C); j <= Math.floor(q[3] / C); j++) f(i * 1e5 + j); } add(o) { this.keys(o.q, k => (this.m.get(k) || this.m.set(k, []).get(k)).push(o)); } at(x, z) { return (this.m.get(Math.floor(x / C) * 1e5 + Math.floor(z / C)) || []).filter(o => x >= o.q[0] && x <= o.q[2] && z >= o.q[1] && z <= o.q[3] && inside(o.p, x, z)); } }
	const probe = (p, q) => { const s = Math.max(1.2, Math.min(6, Math.sqrt((q[2] - q[0]) * (q[3] - q[1])) / 7)), out = []; for (let x = q[0] + s / 2; x < q[2]; x += s) for (let z = q[1] + s / 2; z < q[3]; z += s) if (inside(p, x, z)) out.push([x, z]); return out; };
	for (const b of L) { b.q = box(b.p); b.P = probe(b.p, b.q); } const state = new Near(); for (const b of L) state.add(b);
	const known = new Near(), stay = []; for (const o of O.buildings) { const p = o.rings[0], q = box(p), T = o.T, x = (q[0] + q[2]) / 2, z = (q[1] + q[3]) / 2; if (!seoul(x, z)) { stay.push(o); continue; }
		const P = o.rings.flatMap(r => probe(r, box(r))), hit = P.map(c => state.at(...c)), some = hit.filter(h => h.length).length / (P.length || 1), more = T.name || T.height || T['building:levels'] || T.historic || T.religion || T['building:architecture'] || T.amenity || /^(roof|train_station|transportation|palace|shrine|gatehouse|pavilion|temple|city_gate|church|cathedral|hospital|stadium)$/.test(T.building);
		if (!more && some > .55) { n.gone++; continue; } const W = new Map(); for (const h of hit) for (const b of h) if (b.L || b.h) W.set(b, (W.get(b) || 0) + 1); const best = [...W].sort((a, b) => b[1] - a[1])[0]; if (best && best[1] > P.length * .3 && !T.height && !T['building:levels']) { o.T = { ...T, ...(best[0].L ? { 'building:levels': String(best[0].L) } : {}), ...(good(best[0]) ? { height: String(best[0].h) } : {}) }; n.told++; }
		n.kept++; stay.push(o); const fl = parseInt(o.T['building:levels']) || Math.round((parseFloat(o.T.height) || 0) / 3.6); for (const r of o.rings) known.add({ p: r, q: box(r), fl }); }
	// a street runs through it: torn down long ago
	for (const r of roads) for (let i = 2; i < r.length; i += 2) { const dx = r[i] - r[i - 2], dz = r[i + 1] - r[i - 1], l = Math.hypot(dx, dz), m = Math.ceil(l / 3); for (let k = 0; k < m; k++) for (const b of state.at(r[i - 2] + dx * (k + .5) / m, r[i - 1] + dz * (k + .5) / m)) b.cut = (b.cut || 0) + l / m; }
	L.sort((a, b) => (b.L || b.h / 3.3) - (a.L || a.h / 3.3)); const put = new Near(); for (const b of L) { const m = b.P.length || 1; if (b.cut > 4) { n.road++; continue; } const own = b.P.map(c => known.at(...c)).filter(h => h.length); if (own.length > m * .3 || own.length > m * .06 && b.L > 3 && own.some(h => h.some(o => Math.abs(o.fl - b.L) <= b.L * .12))) continue; /* the same one, drawn a little differently */ if (b.P.filter(c => put.at(...c).length).length > m * .5) { n.twice++; continue; } put.add(b); n.added++;
		stay.push({ rings: [b.p], T: { building: 'yes', ...(b.L ? { 'building:levels': String(b.L) } : {}), ...(good(b) ? { height: String(b.h) } : {}) }, use: b.u, wood: b.wood, name: b.name + b.dong, state: true }); }
	O.buildings = stay; log('state', L.length, JSON.stringify(n));
}
const good = b => b.h > 2 && (!b.L || b.h / b.L > 2.2 && b.h / b.L < 9 || b.L === 1 && b.h < 40);
