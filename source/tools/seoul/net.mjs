// Step 3: the street net. Ways are cut at crossings into edges; then every bridge, viaduct, underpass and tunnel gets its height, and the
// ramps that lead up or down to it are worked out from the steepest slope allowed.
import { Grid, inBox, X0, Z0, clamp } from './geo.mjs';
export const CLS = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'service', 'rail'];
const LANES = [3, 3, 3, 2, 1, 1, 1, 1, 1], SLOPE = [.055, .06, .07, .08, .1, .13, .15, .15, .035];
const WIDE = { 영동대로: 7, 테헤란로: 5 }; // lanes in one direction where the map does not say it, or only for a building site
export function net(O, G, waterAt, log = () => {}) {
	const src = [], use = new Map();
	// how many lanes: where the map does not say, as many as the next piece of the same street that does
	{ const by = new Map(), key = r => r.T.highway + '|' + (r.T.name || r.T.ref) + '|' + (r.T.oneway || ''), ends = new Map(); for (const r of O.roads) { if (!r.T.name && !r.T.ref || CLS.indexOf(r.T.highway) > 4 || CLS.indexOf(r.T.highway) < 0) continue; for (const n of [r.refs[0], r.refs.at(-1)]) { const k = key(r) + '|' + n; (ends.get(k) || ends.set(k, []).get(k)).push(r); } if (parseInt(r.T.lanes)) by.set(r, parseInt(r.T.lanes)); }
		const q = [...by.keys()], given = q.length, L = r => { let l = 0; for (let i = 2; i < r.p.length; i += 2) l += Math.hypot(r.p[i] - r.p[i - 2], r.p[i + 1] - r.p[i - 1]); return l; }; q.sort((a, b) => L(b) - L(a)); // long pieces first: the short ones before a junction have extra lanes for turning
		for (let i = 0; i < q.length; i++) { const r = q[i]; for (const n of [r.refs[0], r.refs.at(-1)]) for (const o of ends.get(key(r) + '|' + n) || []) if (!by.has(o)) { by.set(o, by.get(r)); o.lanes = by.get(r); q.push(o); } } log('lanes', given, 'known,', q.length - given, 'from the next piece'); }
	for (const r of O.roads) {
		const T = r.T, sv = T.service; if (T.highway === 'service' && /parking_aisle|driveway|drive-through|emergency_access/.test(sv || '') || T.indoor === 'yes') continue;
		const link = /_link$/.test(T.highway), base = T.highway.replace('_link', ''), c = base === 'living_street' ? 6 : CLS.indexOf(base), one = T.oneway === 'yes' || T.oneway === '1' || T.junction === 'roundabout' || base === 'motorway' && T.oneway !== 'no' ? 1 : T.oneway === '-1' ? -1 : 0;
		let lanes = parseInt(T.lanes) || (one && !link ? WIDE[T.name] : 0) || r.lanes || 0; const told = lanes > 0; if (!lanes) lanes = link ? 1 : c >= 5 ? (one ? 1 : 2) : one ? LANES[c] : LANES[c] * 2; lanes = clamp(lanes, 1, 12); if (c >= 5 && !T.lanes && !one) lanes = c === 7 ? 1 : 2;
		src.push({ refs: one < 0 ? [...r.refs].reverse() : r.refs, p: one < 0 ? r.p.reduceRight((o, _, i, a) => (i % 2 ? o : (o.push(a[i], a[i + 1]), o)), []) : r.p, c, link, one: one !== 0, lanes, told, speed: parseInt(T.maxspeed) || 0, keep: r.keep, br: !!T.bridge && T.bridge !== 'no', tu: !!T.tunnel && T.tunnel !== 'no', la: parseInt(T.layer) || 0, name: (T.bridge && T['bridge:name']) || (T.tunnel && T['tunnel:name']) || T.name || '', ref: T.ref || '' });
	}
	for (const r of O.rails) { const T = r.T; if (r.k === 'platform' || T.tunnel === 'yes' || T.service === 'yard' || T.service === 'siding' || parseInt(T.layer) < 0) continue; src.push({ refs: r.refs, p: r.p, c: 8, link: false, one: false, lanes: 1, br: !!T.bridge && T.bridge !== 'no', tu: false, la: parseInt(T.layer) || 0, name: T.name || '', ref: T.ref || '' }); }
	for (const s of src) { if (s.br && s.la <= 0) s.la = 1; if (s.tu && s.la >= 0) s.la = -1; if (s.refs.length * 2 !== s.p.length) s.bad = true; s.key = [s.c, s.link, s.one, s.lanes, s.told, s.br, s.tu, s.la, s.name].join('|'); }
	const S = src.filter(s => !s.bad), kindOf = (s, r) => (s.c === 8 ? 'r' : '') + r; // rails and roads never share a node
	for (const s of S) s.refs.forEach((r, i) => { const k = kindOf(s, r); use.set(k, (use.get(k) || 0) + (i && i < s.refs.length - 1 ? 1 : 1.5)); }); // an end always counts as a node
	let E = []; const N = new Map(), node = (k, x, z, sig) => { let n = N.get(k); if (!n) N.set(k, n = { x, z, e: [], sig }); return n; };
	for (const s of S) { let a = 0; for (let i = 1; i < s.refs.length; i++) if (i === s.refs.length - 1 || use.get(kindOf(s, s.refs[i])) > 1) { const A = node(kindOf(s, s.refs[a]), s.p[a * 2], s.p[a * 2 + 1], O.signals.has(s.refs[a])), B = node(kindOf(s, s.refs[i]), s.p[i * 2], s.p[i * 2 + 1], O.signals.has(s.refs[i])); for (let q = a + 1; q < i; q++) if (O.signals.has(s.refs[q])) (Math.hypot(s.p[q * 2] - A.x, s.p[q * 2 + 1] - A.z) < Math.hypot(s.p[q * 2] - B.x, s.p[q * 2 + 1] - B.z) ? A : B).sig = true;
		const e = { s, a: A, b: B, p: s.p.slice(a * 2, i * 2 + 2) }; if (A !== B || e.p.length > 6) { E.push(e); A.e.push(e); B.e.push(e); } a = i; } }
	// keep what is inside the map
	for (const e of E) { if (e.s.keep) continue; let inn = true; for (let i = 0; i < e.p.length; i += 2) if (!inBox(e.p[i], e.p[i + 1], -60)) inn = false; if (!inn) e.dead = true; }
	const prune = () => { E = E.filter(e => !e.dead); for (const n of N.values()) n.e = []; for (const e of E) { e.a.e.push(e); e.b.e.push(e); } };
	prune(); log('edges', E.length);
	// islands of a few streets that lead nowhere
	{ const seen = new Set(); for (const n of N.values()) { if (seen.has(n) || !n.e.length) continue; const q = [n], comp = []; seen.add(n); while (q.length) { const m = q.pop(); for (const e of m.e) { comp.push(e); for (const o of [e.a, e.b]) if (!seen.has(o)) { seen.add(o); q.push(o); } } } if (n.e[0].s.c !== 8 && comp.length < 400) for (const e of comp) e.dead = true; } prune(); }
	// join pieces that only differ in the way they were drawn
	for (const n of N.values()) { if (n.e.length !== 2 || n.sig) continue; const [e, f] = n.e; if (e === f || e.s.key !== f.s.key || e.a === e.b || f.a === f.b) continue; if (e.s.one && (e.b === n) === (f.b === n)) continue;
		const rev = p => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; }, A = e.b === n ? e : f, B = A === e ? f : e; let pa = A.p, sa = A.a; if (A.b !== n) { pa = rev(pa); sa = A.b; } let pb = B.p, eb = B.b; if (B.a !== n) { pb = rev(pb); eb = B.a; } if (sa === eb) continue; const g = { s: A.s, a: sa, b: eb, p: [...pa, ...pb.slice(2)] }; e.dead = f.dead = true; n.e = []; for (const m of [sa, eb]) { m.e = m.e.filter(q => q !== e && q !== f); m.e.push(g); } E.push(g); }
	E = E.filter(e => !e.dead); log('joined', E.length);
	// ---- vertices every 20 m at most
	const V = []; const vert = (x, z) => { V.push({ x, z, n: [], y: 0, g: G.at(x, z) }); return V.length - 1; };
	for (const n of N.values()) if (n.e.length) n.v = vert(n.x, n.z);
	for (const e of E) { e.V = [e.a.v]; for (let i = 2; i < e.p.length; i += 2) { const x = e.p[i - 2], z = e.p[i - 1], dx = e.p[i] - x, dz = e.p[i + 1] - z, m = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 20)); for (let q = 1; q <= m; q++) e.V.push(q === m && i === e.p.length - 2 ? e.b.v : vert(x + dx * q / m, z + dz * q / m)); }
		for (let i = 1; i < e.V.length; i++) { const a = V[e.V[i - 1]], b = V[e.V[i]], l = Math.hypot(a.x - b.x, a.z - b.z), s = SLOPE[e.s.c] * l; a.n.push([e.V[i], s, l, e]); b.n.push([e.V[i - 1], s, l, e]); } }
	for (const v of V) { v.y = v.g; v.over = v.n.length > 0 && v.n.every(q => q[3].s.br); v.under = v.n.length > 0 && v.n.every(q => q[3].s.tu); }
	log('vertices', V.length);
	// inside bridges and tunnels: straight from end to end
	const free = V.filter(v => v.over || v.under), solve = n => { for (let q = 0; q < n; q++) { for (const v of free) { let s = 0, w = 0; for (const [o, , l] of v.n) { const k = 1 / Math.max(l, .5); s += V[o].y * k; w += k; } v.y = s / w; } free.reverse(); } }; solve(260);
	// what crosses what
	const C = 40, W = 4000, cell = new Map(), put = (e, i) => { const a = V[e.V[i - 1]], b = V[e.V[i]]; for (let p = Math.floor((Math.min(a.x, b.x) - X0) / C); p <= Math.floor((Math.max(a.x, b.x) - X0) / C); p++) for (let q = Math.floor((Math.min(a.z, b.z) - Z0) / C); q <= Math.floor((Math.max(a.z, b.z) - Z0) / C); q++) { const k = q * W + p; let l = cell.get(k); if (!l) cell.set(k, l = []); l.push([e, i]); } };
	for (const e of E) for (let i = 1; i < e.V.length; i++) put(e, i);
	const cross = new Set(), X = []; for (const l of cell.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const [e, a] = l[i], [f, b] = l[j]; if (e.s.la === f.s.la || e === f) continue; const p = V[e.V[a - 1]], q = V[e.V[a]], r = V[f.V[b - 1]], s = V[f.V[b]]; if (p === r || p === s || q === r || q === s) continue; const dx = q.x - p.x, dz = q.z - p.z, ex = s.x - r.x, ez = s.z - r.z, D = dx * ez - dz * ex; if (Math.abs(D) < 1e-9) continue; const t = ((r.x - p.x) * ez - (r.z - p.z) * ex) / D, u = ((r.x - p.x) * dz - (r.z - p.z) * dx) / D; if (t < 0 || t > 1 || u < 0 || u > 1) continue; const id = p.x + '|' + r.x + '|' + t.toFixed(3); if (cross.has(id)) continue; cross.add(id); X.push(e.s.la > f.s.la ? [e, a, t, f, b, u] : [f, b, u, e, a, t]); }
	log('crossings', X.length); const at = (e, i, t) => V[e.V[i - 1]].y * (1 - t) + V[e.V[i]].y * t;
	// heap-ordered spreading: up along bridges (sign 1), down along underpasses (sign -1)
	const spread = (list, sg) => { const H = []; const push = (v, y) => { let i = H.push([sg * y, v]) - 1; while (i && H[(i - 1) >> 1][0] < H[i][0]) { const p = (i - 1) >> 1; [H[p], H[i]] = [H[i], H[p]]; i = p; } }, pop = () => { const t = H[0], l = H.pop(); if (H.length) { H[0] = l; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= H.length) break; if (c + 1 < H.length && H[c + 1][0] > H[c][0]) c++; if (H[c][0] <= H[i][0]) break; [H[c], H[i]] = [H[i], H[c]]; i = c; } } return t; };
		for (const v of list) push(v, V[v].y); while (H.length) { const [h, v] = pop(); if (Math.abs(sg * V[v].y - h) > 1e-6) continue; for (const [o, s] of V[v].n) { const y = V[v].y - sg * s; if (sg * (y - V[o].y) > .01) { V[o].y = y; push(o, y); } } } };
	// long viaducts and the big river
	{ const up = new Set(); for (const e of E) if (e.s.br) { let L = 0; for (let i = 1; i < e.V.length; i++) L += Math.hypot(V[e.V[i]].x - V[e.V[i - 1]].x, V[e.V[i]].z - V[e.V[i - 1]].z); for (const i of e.V) { const v = V[i]; if (!v.over) continue; const want = waterAt(v.x, v.z) === 2 ? 10 : L > 180 ? v.g + 6.2 : -99; if (want > v.y) { v.y = want; up.add(i); } } } spread(up, 1); }
	for (let la = 1; la <= 6; la++) { const up = new Set(); for (const [e, i, t, f, j, u] of X) if (e.s.la === la) { const need = at(f, j, u) + (f.s.c === 8 ? 7 : 5.8) - at(e, i, t); if (need > 0) for (const k of [e.V[i - 1], e.V[i]]) { V[k].y += need; up.add(k); } } if (up.size) spread(up, 1); }
	for (let la = -1; la >= -5; la--) { const dn = new Set(); for (const [e, i, t, f, j, u] of X) if (f.s.la === la) { const need = at(f, j, u) + 7 - at(e, i, t); if (need > 0) for (const k of [f.V[j - 1], f.V[j]]) { V[k].y -= need; dn.add(k); } } if (dn.size) spread(dn, -1); }
	let bad = 0, worst = 0; for (const [e, i, t, f, j, u] of X) { const d = at(e, i, t) - at(f, j, u); if (d < 4.6) { bad++; worst = Math.min(worst, d); } } log('too low', bad, 'worst', worst.toFixed(1));
	return { E, V, X };
}
