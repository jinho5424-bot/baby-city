// Sees to it that every part of Seoul has a garage, a filling station, clothes, a gun shop and so on, and writes down where they are:
// src/seoulservices.json. Run again after the map or fronts.js changed:   node tools/seoul/services.mjs   (from source/)
// The shops themselves come from fronts.js, exactly as in the game. Where a square of the city has none of a kind, one front gets that sign.
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

if (!process.env.INNER) {
	const { build } = await import('esbuild'), dir = mkdtempSync(join(tmpdir(), 'services-')), out = join(dir, 'x.mjs');
	const empty = { name: 'empty', setup(b) { b.onLoad({ filter: /seoulservices\.json$/ }, () => ({ contents: '{"keep":[],"fuel":[],"kinds":[],"all":[]}', loader: 'json' })); } };
	await build({ entryPoints: ['tools/seoul/services.mjs'], bundle: true, platform: 'node', format: 'esm', outfile: out, external: ['esbuild'], plugins: [empty], define: { 'process.env.INNER': '"1"' }, logLevel: 'error' });
	process.chdir(resolve('.')); await import(out);
} else {
	const SE = await import('../../src/seoulland.js'), FR = await import('../../src/fronts.js'), SC = await import('../../src/schools.js'), TN = await import('../../src/tenants.js');
	globalThis.fetch = async f => { try { const b = readFileSync('../' + f); return { ok: true, arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } catch { return { ok: false, status: 404 }; } };
	await SE.loadSeoul();
	const { E, P, F, KIND } = SE, drive = e => e >= 0 && E.c[e] > 1 && E.c[e] < 7 && !(E.f[e] & (F.TUNNEL | F.LINK));
	const crowd = TN.academyStreets().flatMap(a => a.L.map(s => [s.x, s.z, a.r])), kids = (x, z) => !!SC.schoolNear(x, z, 80) || crowd.some(c => Math.hypot(c[0] - x, c[1] - z) < c[2]);
	// [the sign it gets, signs that count as the same thing, one in every square of so many metres, needs a street for cars, needs a wide front, far from children]
	const KINDS = [
		{ s: FR.GARAGE, same: [66, 39, 40], cell: 1000, car: true }, { s: 22, same: [22, 23, 24, 25], cell: 1000 }, { s: FR.GUNS, same: [65], cell: 2000, far: true }, { s: FR.DEALER, same: [64], cell: 2000, car: true, wide: true },
		{ s: 33, same: [33, 34, 35], cell: 1000 }, { s: 16, same: [16, 17], cell: 1000 }, { s: 51, same: [51, 52], cell: 1000 }, { s: FR.ARCADE, same: [67], cell: 1400 }, { s: 18, same: [18, 19, 20, 21, 38], cell: 1000 }, { s: 0, same: [0, 1, 2, 3], cell: 1000 },
	];
	const cells = KINDS.map(() => new Map()), real = [];
	for (let i = 0; i < SE.CI; i++) for (let j = 0; j < SE.CJ; j++) {
		const c = await SE.want(i, j); if (!c) continue; for (const s of c.real.shops) if (s[2] === 8) real.push(s);
		for (const b of c.B) { const W = FR.shopWalls(b); if (!W) continue; const lots = Math.max(b.x1 - b.x0, b.z1 - b.z0);
			for (const w of W) for (const q of w.parts) KINDS.forEach((K, k) => {
				const key = Math.floor(q.x / K.cell) * 1000 + Math.floor(q.z / K.cell); let L = cells[k].get(key); if (!L) cells[k].set(key, L = { have: [], may: [] }); const has = K.same.includes(q.s), ok = !K.car || drive(w.road);
				if (has && ok) { L.have.push([q.x, q.z, q.s, q.own ? 1 : 0]); return; } if (q.own || !ok || b.k !== KIND.shop && b.k !== KIND.mall || lots < (K.wide ? 16 : 9) || w.l < (K.wide ? 9 : 4)) return;
				const mx = (Math.floor(q.x / K.cell) + .5) * K.cell, mz = (Math.floor(q.z / K.cell) + .5) * K.cell, v = Math.hypot(q.x - mx, q.z - mz) / K.cell + FR.hash(Math.round(q.x), Math.round(q.z)) * .3 - (w.road >= 0 && E.c[w.road] < 5 && E.c[w.road] > 1 ? .35 : 0) + (b.L > 9 ? .3 : 0);
				if (L.may.length < 40) L.may.push([v, q.x, q.z]); else { let n = 0; for (let t = 1; t < 40; t++) if (L.may[t][0] > L.may[n][0]) n = t; if (v < L.may[n][0]) L.may[n] = [v, q.x, q.z]; }
			});
		}
	}
	const keep = [], used = [], all = KINDS.map(() => []), free = (x, z) => used.every(u => Math.hypot(u[0] - x, u[1] - z) > 6);
	KINDS.forEach((K, k) => { for (const [key, L] of cells[k]) {
		const mx = (Math.floor(key / 1000) + .5) * K.cell; const own = L.have.filter(q => q[3]), H = own.length ? own : L.have; // real ones first
		if (H.length) { H.sort((a, b) => FR.hash(Math.round(a[0]), 7) - FR.hash(Math.round(b[0]), 7)); all[k].push(H[0]); if (H.length > 14) { const f = H.find(q => Math.hypot(q[0] - H[0][0], q[1] - H[0][1]) > K.cell * .4); if (f) all[k].push(f); } continue; }
		const q = L.may.sort((a, b) => a[0] - b[0]).find(q => free(q[1], q[2]) && !(K.far && kids(q[1], q[2]))); if (!q) continue; used.push([q[1], q[2]]); keep.push([K.s, Math.round(q[1] * 10), Math.round(q[2] * 10)]); all[k].push([q[1], q[2]]);
	} });
	// the filling stations of the map: a pump at the kerb of the nearest street
	const fuel = [], P1 = v => Math.round(v * 10); for (const [x, z] of real) {
		let s = -1, sd = 60; SE.stretches(x, z, (i, d) => { const e = P.e[i]; if (drive(e) && !SE.lifted(i) && E.len[e] > 40 && d < sd) { sd = d; s = i; } }); if (s < 0) continue;
		const e = P.e[s], l = Math.hypot(P.x[s + 1] - P.x[s], P.z[s + 1] - P.z[s]) || 1, dx = (P.x[s + 1] - P.x[s]) / l, dz = (P.z[s + 1] - P.z[s]) / l, side = (x - P.x[s]) * -dz + (z - P.z[s]) * dx < 0 ? -1 : 1, t0 = Math.max(0, Math.min(l, (x - P.x[s]) * dx + (z - P.z[s]) * dz)), wide = E.walk[e] > 2, o = side * (E.hw[e] + (wide ? 1.1 : .5));
		if (side < 0 && E.f[e] & F.DUAL && E.med[e] < 40) { /* the strip in the middle: the other side then */ } const S2 = side < 0 && E.f[e] & F.DUAL ? -o : o;
		for (const v of [0, 6, -6, 12, -12, 20, -20, 30, -30]) { const t = t0 + v; if (t < 2 || t > l - 2) continue; const X = P.x[s] + dx * t - dz * S2, Z = P.z[s] + dz * t + dx * S2; if (SE.crossAt(X, Z, 4) || SE.at(X, Z, 1e4).road && wide || fuel.some(q => Math.hypot(q[0] / 10 - X, q[1] / 10 - Z) < 25)) continue; const f = Math.sign(S2); fuel.push([P1(X), P1(Z), Math.round(Math.atan2(dz * f, dx * f) * 100)]); break; }
	}
	const pack = L => { let a = 0, b = 0; return L.map(q => [Math.round(q[0]), Math.round(q[1])]).sort((p, q) => p[0] - q[0]).flatMap(q => { const o = [q[0] - a, q[1] - b]; a = q[0]; b = q[1]; return o; }); };
	const kinds = [28, ...KINDS.map(k => k.s)], lists = [fuel.map(q => [q[0] / 10, q[1] / 10]), ...all];
	writeFileSync('src/seoulservices.json', JSON.stringify({ keep, fuel, kinds, all: lists.map(pack) }) + '\n');
	console.log('signs put up:', keep.length, ' filling stations:', fuel.length, 'of', real.length); kinds.forEach((k, i) => console.log(k, lists[i].length));
}
