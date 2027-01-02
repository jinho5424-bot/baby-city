// The steering wheel of a real car model (realcars.js): which way its column points and where the middle of its rim is, so that it turns
// on the spot like a real one. The game turns the group given back about its own z (main.js sync: steerA * 5).
import * as THREE from 'three';

// model: [tilt of the rim, its centre up, its centre ahead], from the hub in carindex.json. Measured with steerRim() on the full models: the
// medium ones of the supercars have too few corners left to tell. A model that is not in here is measured when it is loaded.
export const RIM = {
	hatch: [0.401, -0.004, 0.005], sedan: [0.225, 0, -0.002], pickup: [0.644, 0, -0.005], rally: [0.328, -0.001, 0.002], sport: [0.154, 0.014, -0.067], luxury: [0.259, 0.001, -0.003],
	suv: [0.396, -0.003, 0.005], van: [0.569, -0.001, 0.003], kalsae: [0.403, -0.002, 0.003], solgae: [0.39, -0.002, 0.002], yunseul: [0.403, -0.003, 0.002], haetae: [0.418, -0.003, 0.002],
	mir: [0.4, -0.002, 0.003], hyeonmu: [0.376, -0.002, 0.003], bulgasari: [0.431, -0.003, 0.004], zudlic: [-0.032, 0, 0], afsona: [-0.029, 0, 0], imag: [-0.032, 0, 0],
	elec: [-0.031, 0, 0], samjok: [0.031, 0.114, -0.023], minivan: [0.745, 0, 0], retro: [0.337, 0.014, -0.052], outdoor: [0.455, -0.003, 0.005], citySuv: [0.418, 0, 0],
	bigSuv: [0.396, 0.009, -0.012], roadster: [0.337, 0.014, -0.052], zcoupe: [0.337, 0.014, -0.052], legend: [0.337, 0.014, -0.052], gwagon: [0.42, 0, 0],
};

// Where the rim of the steering wheel lies: the angle of its plane and its centre, from the hub the file gives. The rim is what reaches
// out sideways; the column behind it is not asked, since in some models it is longer than the wheel is wide and used to win:
// the whole wheel then swung round an upright axis instead of turning on its column
export function steerRim(geo) {
	if (geo.userData.rim) return geo.userData.rim;
	const P = geo.attributes.position, n = P.count; let x1 = 0; for (let i = 0; i < n; i++) x1 = Math.max(x1, Math.abs(P.getX(i)));
	let Q = []; for (let i = 0; i < n; i++) if (Math.abs(P.getX(i)) > x1 * .55) Q.push([P.getX(i), P.getY(i), P.getZ(i)]);
	let a = 0, my = 0, mz = 0;
	for (let pass = 0; pass < 4; pass++) { // the line the rim draws seen from the side; stalks and other bits off it drop out
		let yy = 0, zz = 0, yz = 0; my = mz = 0;
		for (const q of Q) { my += q[1] / Q.length; mz += q[2] / Q.length; }
		for (const q of Q) { const y = q[1] - my, z = q[2] - mz; yy += y * y; zz += z * z; yz += y * z; }
		a = .5 * Math.atan2(2 * yz, yy - zz);
		const keep = Q.filter(q => Math.abs((q[2] - mz) * Math.cos(a) - (q[1] - my) * Math.sin(a)) < [.05, .03, .025, .025][pass]); if (keep.length < 12 || keep.length === Q.length) break; Q = keep;
	}
	// the middle of it: halfway for a round wheel, a radius below the top for one with a flat bottom, halfway again for a yoke
	const S = Math.sin(a), C = Math.cos(a); let lo = 1, hi = -1;
	for (let i = 0; i < n; i++) { const y = P.getY(i) - my, z = P.getZ(i) - mz; if (Math.abs(z * C - y * S) < .03) { const s = y * C + z * S; lo = Math.min(lo, s); hi = Math.max(hi, s); } }
	const t = (hi - lo) / 2 / x1, c = t < .93 && t > .65 ? hi - x1 : (lo + hi) / 2;
	return geo.userData.rim = { tilt: a, y: my + c * C, z: mz + c * S };
}

// models whose wheel is part of the body: it is cut out of there. at: the hub, r: everything within so many metres of it
export const CARVE = { coupeSuv: { at: [.44, 1.015, .39], r: .17 } };
export function carve(name, G) { // G: the geometries of one file; 'steer.trim' is taken out of 'body.trim', with the hub as its origin
	const c = CARVE[name], b = G['body.trim']; if (!c || !b?.index || G['steer.trim']) return; const P = b.attributes.position, I = b.index, near = i => Math.hypot(P.getX(i) - c.at[0], P.getY(i) - c.at[1], P.getZ(i) - c.at[2]) < c.r, go = new Map(), take = [], rest = [];
	for (let i = 0; i < I.count; i += 3) { const v = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; if (!v.every(near)) { rest.push(...v); continue; } for (const q of v) { if (!go.has(q)) go.set(q, go.size); take.push(go.get(q)); } }
	if (!take.length) return; const g = new THREE.BufferGeometry(), from = [...go.keys()];
	for (const k in b.attributes) { const a = b.attributes[k], w = a.itemSize, d = new a.array.constructor(from.length * w); from.forEach((q, i) => { for (let j = 0; j < w; j++) d[i * w + j] = (a.data ? a.data.array[q * a.data.stride + a.offset + j] : a.array[q * w + j]) - (k === 'position' ? c.at[j] : 0); }); g.setAttribute(k, new THREE.BufferAttribute(d, w, a.normalized)); }
	g.setIndex(take); b.setIndex(rest); for (const q of [g, b]) { q.computeBoundingBox(); q.computeBoundingSphere(); } G['steer.trim'] = g;
}
const rimOf = (name, geo) => { const r = RIM[name]; return r ? { tilt: r[0], y: r[1], z: r[2] } : steerRim(geo); };
// What belongs to the column and not to the wheel (its cover, the stalks, the display some have on top) stands still. G: the geometries of one
// file; its 'steer.trim' keeps what turns, the rest becomes 'column.trim'. Both still share the same corners.
export function splitColumn(name, G) {
	const g = G['steer.trim']; if (!g?.index) return; const { tilt, y: ry, z: rz } = rimOf(name, g); g.userData.rim = { tilt, y: ry, z: rz };
	const P = g.attributes.position, I = g.index, S = Math.sin(tilt), C = Math.cos(tilt), dep = new Float32Array(P.count), at = new Map(), id = []; // dep: metres behind the rim, towards the dashboard
	for (let i = 0; i < P.count; i++) { dep[i] = (P.getZ(i) - rz) * C - (P.getY(i) - ry) * S; const k = [P.getX(i), P.getY(i), P.getZ(i)].map(v => Math.round(v * 2000)).join(); if (!at.has(k)) at.set(k, at.size); id.push(at.get(k)); }
	const up = [...at.values()], of = a => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }; // pieces that hang together
	for (let i = 0; i < I.count; i += 3) { const a = of(id[I.getX(i)]); up[of(id[I.getX(i + 1)])] = a; up[of(id[I.getX(i + 2)])] = a; }
	const lo = new Map(), hi = new Map(); for (let i = 0; i < I.count; i++) { const v = I.getX(i), c = of(id[v]); lo.set(c, Math.min(lo.get(c) ?? 9, dep[v])); hi.set(c, Math.max(hi.get(c) ?? -9, dep[v])); }
	const turn = [], still = [];
	for (let i = 0; i < I.count; i += 3) { const a = I.getX(i), b = I.getX(i + 1), c = I.getX(i + 2), q = of(id[a]); ((hi.get(q) > .1 && lo.get(q) > -.01) || (dep[a] + dep[b] + dep[c]) / 3 > .05 ? still : turn).push(a, b, c); }
	if (still.length < I.count * .01 || !turn.length) return; // a few stray corners are no column
	const k = new THREE.BufferGeometry(); for (const n in g.attributes) k.setAttribute(n, g.attributes[n]); k.setIndex(still); g.setIndex(turn);
	for (const q of [g, k]) { q.computeBoundingBox(); q.computeBoundingSphere(); } G['column.trim'] = k;
}
export function fitWheel(name, geo, at, parent, put) {
	const { tilt, y, z } = geo.userData.rim || rimOf(name, geo);
	const sw = new THREE.Group(), spin = new THREE.Group(), hold = new THREE.Group(); sw.position.set(at[0], at[1] + y, at[2] + z); sw.rotation.x = tilt;
	hold.rotation.x = -tilt; hold.position.set(0, -y * Math.cos(tilt) - z * Math.sin(tilt), y * Math.sin(tilt) - z * Math.cos(tilt)); // the model as it was, seen from the rim
	put(hold); spin.add(hold); sw.add(spin); parent.add(sw); return spin;
}
