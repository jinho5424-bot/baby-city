// The subway map: which station follows which. The old town's own line is a ring of nine; the lines of Seoul are worked out from
// where the tracks run and where the stations are.
import * as SE from './seoulland.js';
import { STATIONS } from './land.js';

const near = (w, x, z) => { let b = 1e9; for (let i = 1; i < w.length; i++) { const [ax, az] = w[i - 1], dx = w[i][0] - ax, dz = w[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(ax + dx * t - x, az + dz * t - z)); } return b; };
let net = null;
export function metroNet() {
	if (net) return net; const lines = [{ name: '응애 1호선', color: '#2f8f4e', at: STATIONS, to: new Map(STATIONS.map((s, i) => [s, [STATIONS.at(i - 1), STATIONS[(i + 1) % STATIONS.length]]])) }], P = SE.PLACES;
	const byRef = new Map(); for (const l of P.lines) { const q = byRef.get(l.ref) || { ref: l.ref, color: l.color, ways: [] }; q.ways.push(...l.ways); byRef.set(l.ref, q); }
	for (const l of byRef.values()) {
		const at = P.stations.filter(s => l.ways.some(w => near(w, s.x, s.z) < 130)); if (at.length < 2) continue;
		const to = new Map(at.map(s => [s, []])), d = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), left = new Set(at), from = new Map(); let s = at[0]; left.delete(s); for (const t of left) from.set(t, s); // the shortest net that joins them all
		while (left.size) { let b = null, bd = 1e9; for (const t of left) { const q = d(t, from.get(t)); if (q < bd) { bd = q; b = t; } } left.delete(b); if (bd < 12000) { to.get(b).push(from.get(b)); to.get(from.get(b)).push(b); } for (const t of left) if (d(t, b) < d(t, from.get(t))) from.set(t, b); }
		if (/^2(호선)?$/.test(l.ref)) { const end = at.filter(q => to.get(q).length === 1); let b = null, bd = 2200; for (const p of end) for (const q of end) if (p !== q && d(p, q) < bd) { bd = d(p, q); b = [p, q]; } if (b) { to.get(b[0]).push(b[1]); to.get(b[1]).push(b[0]); } } // the ring
		for (const q of [...at]) if (!to.get(q).length) at.splice(at.indexOf(q), 1);
		lines.push({ name: l.ref, color: l.color || '#2f8f4e', at, to });
	}
	return net = lines;
}
export const linesAt = s => metroNet().filter(l => l.to.has(s));

// ---------------------------------------------------------------- the way down: a shelter on the pavement at every exit
const poses = new Map();
export function exitPose(e) {
	let q = poses.get(e); if (q) return q; let { x, z } = e, best = 1e9, dx = 1, dz = 0, ox = 0, oz = 0, hw = 0;
	SE.stretches(x, z, (v, d) => { const i = SE.P.e[v]; if (SE.E.c[i] > 6 || SE.lifted(v) || d > best) return; best = d; const l = Math.hypot(SE.P.x[v + 1] - SE.P.x[v], SE.P.z[v + 1] - SE.P.z[v]) || 1; dx = (SE.P.x[v + 1] - SE.P.x[v]) / l; dz = (SE.P.z[v + 1] - SE.P.z[v]) / l; const s = Math.sign((x - SE.P.x[v]) * -dz + (z - SE.P.z[v]) * dx) || 1; ox = -dz * s; oz = dx * s; hw = SE.E.hw[i]; });
	const out = Math.max(0, hw + 1.9 - best); if (best < 1e8) { x += ox * out; z += oz * out; } if (SE.hallAt(x, z, 2)) return poses.set(e, q = { off: true }), q;
	let st = null, sd = 900; for (const s of SE.PLACES.stations) { const d = Math.hypot(s.x - x, s.z - z); if (d < sd && linesAt(s).length) { sd = d; st = s; } } if (!st) return poses.set(e, q = { off: true }), q;
	q = { x, z, dx, dz, n: e.n, st, sx: x + dx * 3.5, sz: z + dz * 3.5, yaw: Math.atan2(dx, dz) }; poses.set(e, q); return q;
}
let cx = 1e9, cz = 1e9, close = [];
export function exitsNear(x, z, r = 180) { if (Math.hypot(x - cx, z - cz) > 30) { cx = x; cz = z; close = SE.S.ready ? SE.PLACES.exits.filter(e => Math.hypot(e.x - x, e.z - z) < 400) : []; } const o = []; for (const e of close) if (Math.hypot(e.x - x, e.z - z) < r) { const q = exitPose(e); if (!q.off) o.push(q); } return o; }
