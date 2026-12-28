// The subway map: which station follows which. The old town's own line is a ring of nine; the lines of Seoul come with the
// map, from the stops of the real trains (tools/seoul/bake.mjs).
import * as SE from './seoulland.js';
import { STATIONS } from './land.js';

let net = null;
export function metroNet() {
	if (net) return net; const lines = [{ name: '응애 1호선', color: '#2f8f4e', at: STATIONS, to: new Map(STATIONS.map((s, i) => [s, [STATIONS.at(i - 1), STATIONS[(i + 1) % STATIONS.length]]])) }], P = SE.PLACES;
	for (const l of P.lines) { const to = new Map(), put = (a, b) => to.has(a) ? to.get(a).push(b) : to.set(a, [b]); for (const [i, j] of l.next) { const a = P.stations[i], b = P.stations[j]; put(a, b); put(b, a); } if (to.size) lines.push({ name: l.ref, color: l.color || '#2f8f4e', at: [...to.keys()], to }); }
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
