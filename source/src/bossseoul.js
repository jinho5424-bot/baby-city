// The raid bosses in the real Seoul: where one can stand there. The old town has crossings all of one kind; here the streets run every way,
// up and down hill, over and under each other, so a place has to be looked at first: level ground, nothing tall within reach of the legs,
// no viaduct, cutting or railway next to it, no water. Houses are known only where their square of the map is loaded (fetchLand).
import * as SE from './seoulland.js';
export const { onLevel, inSeoul } = SE;

const REACH = 13.5, TALL = 4;        // metres round it that have to be free of anything taller than this
// well-known places where one comes down. All of them were measured with fits(); note: where the marker stands from which one calls it up
export const SEOUL = [
	{ k: 'gwang', name: '광화문광장', x: -14372, z: -17126, mark: [-14372, -17092] },
	{ k: 'cityhall', name: '서울광장', x: -14265, z: -16250 },
	{ k: 'yeouido', name: '여의도 한강공원', x: -18600, z: -12420, mark: [-18618, -12391] },
	{ k: 'banpo', name: '반포 한강공원', x: -12912, z: -9905 },
	{ k: 'ttukseom', name: '뚝섬 한강공원', x: -6187, z: -12178 },
	{ k: 'jamsil', name: '잠실 한강공원', x: -4740, z: -10976 },
	{ k: 'gangnam', name: '강남역 사거리', x: -9865, z: -8749 },
	{ k: 'hongdae', name: '홍대입구역 사거리', x: -19253, z: -15097 },
	{ k: 'olympic', name: '올림픽공원', x: -1391, z: -11243 },
];
export const HOME = SEOUL[0];
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const famous = p => SEOUL.reduce((a, b) => gap(b, p) < gap(a, p) ? b : a);
export const placeName = p => { if (!inSeoul(p.x, p.z)) return ''; const q = famous(p); return gap(q, p) < 170 ? q.name : `서울 ${SE.guAt(p.x, p.z)}`; };

// somebody deep below the street (subway, tunnel) is out of its reach
export const sheltered = p => inSeoul(p.x, p.z) && p.y < SE.terrain(p.x, p.z) - 4;
// the level at which it asks for the ground: on the bridge if the player stands on one, but never down in the subway
export const streetLevel = p => inSeoul(p.x, p.z) ? Math.max(p.y, SE.terrain(p.x, p.z) + 1.5) : p.y;
// the houses round a place, for whoever is not there himself
export function fetchLand(p, r = 260) { if (inSeoul(p.x, p.z)) for (const a of [-r, r]) for (const b of [-r, r]) SE.want(Math.floor((p.x + a - SE.S.x0) / SE.CHUNK), Math.floor((p.z + b - SE.S.z0) / SE.CHUNK)); }

// does a street in the air, in a cutting or a railway come this close?
function crossed(x, z) {
	const { E, P } = SE; for (const e of SE.edgesNear(x, z, 26)) { const c = E.c[e]; if (c > 8) continue; for (let i = E.p0[e]; i < E.p0[e + 1] - 1; i++) {
		const up = SE.lifted(i) && !(SE.covered(e) && Math.max(P.d[i], P.d[i + 1]) < -5); if (!up && c < 8 || P.d[i] < -5 && P.d[i + 1] < -5) continue; const dx = P.x[i + 1] - P.x[i], dz = P.z[i + 1] - P.z[i], t = Math.max(0, Math.min(1, ((x - P.x[i]) * dx + (z - P.z[i]) * dz) / (dx * dx + dz * dz || 1))); if (Math.hypot(P.x[i] + dx * t - x, P.z[i] + dz * t - z) < (up ? 26 : 15)) return true; } } return false;
}
export function fits(x, z) {
	if (!inSeoul(x, z) || !SE.chunkAt(x, z)) return false; const g = SE.terrain(x, z), c = SE.coverAt(x, z); if (g < .6 || c >= 1 && c <= 3) return false;
	for (const r of [9, 14]) for (let i = 0; i < 8; i++) if (Math.abs(SE.terrain(x + Math.sin(i * .7854) * r, z + Math.cos(i * .7854) * r) - g) > 1) return false;
	if (SE.hallAt(x, z, 17)) return false; const seen = new Set(); for (const a of [-REACH, REACH]) for (const b of [-REACH, REACH]) { const q = SE.chunkAt(x + a, z + b); if (!q) return false; seen.add(q); }
	for (const q of seen) for (const b of q.B) if (b.x0 < x + REACH && b.x1 > x - REACH && b.z0 < z + REACH && b.z1 > z - REACH && b.h > TALL && SE.inRing(b.p, x, z, REACH)) return false;
	return !crossed(x, z);
}
// the closest place that will do, a crossing rather than anything else, more than 20 m from `not`; null when there is none, or nobody knows the houses there
export function siteNear(p, not, far = 230) {
	const L = [], put = (x, z, o) => { const d = Math.hypot(x - p.x, z - p.z); if (d < far && !(not && Math.hypot(x - not.x, z - not.z) <= 20)) L.push([d + o, x, z]); }, seen = new Set();
	for (const q of SEOUL) put(q.x, q.z, -60); for (const e of SE.edgesNear(p.x, p.z, far)) if (SE.E.c[e] < 7 && !SE.covered(e)) for (const k of [SE.E.a[e], SE.E.b[e]]) if (!seen.has(k)) { seen.add(k); if (!SE.N.d[k]) put(SE.N.x[k], SE.N.z[k], 0); }
	for (let i = -9; i <= 9; i++) for (let j = -9; j <= 9; j++) put(p.x + i * 14, p.z + j * 14, 45);
	L.sort((a, b) => a[0] - b[0]); for (const [, x, z] of L) if (fits(x, z)) return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10 }; return null;
}
