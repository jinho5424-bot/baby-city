// Street entrances of the subway, built with the city: a glass shelter with stairs on a free stretch of pavement near each
// point in STATIONS. Afterwards station.x/z is where one stands to go down.
import { STATIONS, SEGS0 as SEGS, ROAD, CURB, surf, SURF } from './land.js';

const GREEN = '#2f8f4e';
export function buildStations({ world, box, solid, sign }) {
	for (const st of STATIONS) {
		const [px, pz] = st.near || [st.x, st.z]; let best = null, bd = Infinity;
		const near = world.solids.filter(s => s.x1 > px - 180 && s.x0 < px + 180 && s.z1 > pz - 180 && s.z0 < pz + 180); // no place is looked at further away than 160 m
		const free = (x0, z0, x1, z1) => !near.some(s => s.x1 > x0 && s.x0 < x1 && s.z1 > z0 && s.z0 < z1) && !world.buildings.some(b => b.door.x > x0 - 2.5 && b.door.x < x1 + 2.5 && b.door.z > z0 - 2.5 && b.door.z < z1 + 2.5);
		for (const s of SEGS) for (let v = s.a + 14; v < s.b - 14; v += 2) for (const d of [-1, 1]) {
			const c = s.line + d * (ROAD + 3.3), x = s.h ? v : c, z = s.h ? c : v, e = Math.hypot(x - px, z - pz); if (e > bd || e > 160) continue;
			const w = s.h ? 3.4 : 1.25, l = s.h ? 1.25 : 3.4; if (![[w, l], [-w, l], [w, -l], [-w, -l]].every(([a, b]) => { const q = surf(x + a, z + b); return q === SURF.WALK || q === SURF.LAND; }) || !free(x - w - .3, z - l - .3, x + w + 2.2, z + l + .3)) continue;
			bd = e; best = { x, z, h: s.h, d };
		}
		if (!best) best = { x: px, z: pz, h: true, d: 1 };
		const { x, z, h } = best, P = (a, b) => (h ? [x + a, z + b] : [x + b, z + a]); // a along the street, b across it
		const wall = (a0, b0, a1, b1, y0, y1, k, c, hard) => { const [p, q] = P(a0, b0), [r, s] = P(a1, b1), X = [Math.min(p, r), Math.max(p, r)], Z = [Math.min(q, s), Math.max(q, s)]; box(k, X[0], CURB + y0, Z[0], X[1], CURB + y1, Z[1], c, 3); if (hard) solid(X[0], Z[0], X[1], Z[1], y1, 'wall'); };
		for (const b of [-1.2, 1.08]) { wall(-3, b, 2.6, b + .12, 0, 1.05, 'concrete', 0xd8d8d2, true); world.solids.at(-1).hedge = true; wall(-3, b + .03, 2.6, b + .09, 1.05, 2.5, 'balcony', 0xbfe0d0); } // glass on it, nobody sits there
		wall(-3.12, -1.2, -3, 1.2, 0, 2.5, 'concrete', 0xd8d8d2, true); wall(-3.3, -1.4, 2.9, 1.4, 2.5, 2.68, 'metal', 0x2f8f4e); for (let k = 0; k < 8; k++) wall(2.2 - k * .6, -1.08, 2.8 - k * .6, 1.08, .012 - k * .001, .02 - k * .001, 'dark', k % 2 ? 0x55585a : 0x2c2e30);
		wall(-2.4, -1.08, 1.4, 1.08, 0, .02, 'dark', 0x0c0d0e); wall(2.7, -1.35, 2.86, -1.19, 0, 3.5, 'metal', 0xc8ccd0, true);
		const [sx, sz] = P(2.95, 0), ry = h ? Math.PI / 2 : 0; sign(st.name + '역', sx, CURB + 2.9, sz, ry, 2.7, GREEN, '#ffffff'); const [mx, mz] = P(2.86, -1.27); sign('지하철', mx, CURB + 3.7, mz, ry, 1.5, GREEN, '#ffffff');
		const [ex, ez] = P(3.4, 0); st.x = ex; st.z = ez; st.yaw = ry; // where one stands to go down, and comes out again
	}
}

