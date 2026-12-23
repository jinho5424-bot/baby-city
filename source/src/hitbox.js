// Collision shapes that follow what is drawn. A solid (world.solids) keeps its upright box for quick checks; the real outline is a list
// of upright prisms, "parts": { p: [x, z, ...] counter-clockwise, y0, y1, x0, x1, z0, z1 }. They are worked out from the model's own
// triangles the first time somebody comes near, so a new prop needs no hand-made hitbox.
import * as THREE from 'three';

const V3 = THREE.Vector3;
const LEVELS = [0, .4, .8, 1.2, 1.6, 2, 2.5, 3.2, 4.4, 5.6, 7]; // a slanted or tapering piece is cut at these heights

// ---------------------------------------------------------------- flat outlines
// convex hull of [[x, z], ...] as a flat list, counter-clockwise; null when it has no area
export function hull(pts, max = 14) {
	if (pts.length < 3) return null;
	pts = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
	const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = l => { const h = []; for (const q of l) { while (h.length > 1 && cr(h.at(-2), h.at(-1), q) <= 1e-7) h.pop(); h.push(q); } h.pop(); return h; };
	const h = [...half(pts), ...half(pts.reverse())]; if (h.length < 3) return null;
	while (h.length > max) { let bi = 0, b = Infinity; for (let i = 0; i < h.length; i++) { const a = Math.abs(cr(h[(i || h.length) - 1], h[i], h[(i + 1) % h.length])); if (a < b) { b = a; bi = i; } } h.splice(bi, 1); }
	return h.flat();
}
export function area(p) { let a = 0; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) a += p[j] * p[i + 1] - p[i] * p[j + 1]; return a / 2; }
export function prism(p, y0, y1) {
	let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
	for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
	return { p, y0, y1, x0, x1, z0, z1 };
}
export const boxPoly = (x0, z0, x1, z1) => [x0, z0, x1, z0, x1, z1, x0, z1];
// signed distance to the outline (negative inside) and the way out
const _d = { d: 0, nx: 0, nz: 0 };
export function edgeDist(p, x, z) {
	let inside = true, bd = Infinity, bx = 0, bz = 0, md = -Infinity, mx = 0, mz = 0;
	for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
		const ax = p[j], az = p[j + 1], ex = p[i] - ax, ez = p[i + 1] - az, l = Math.hypot(ex, ez) || 1e-9, nx = ez / l, nz = -ex / l, s = (x - ax) * nx + (z - az) * nz;
		if (s > 0) inside = false; if (s > md) { md = s; mx = nx; mz = nz; }
		const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (l * l))), dx = x - ax - ex * t, dz = z - az - ez * t, d = Math.hypot(dx, dz); if (d < bd) { bd = d; bx = dx; bz = dz; }
	}
	if (inside || bd < 1e-6) { _d.d = Math.min(0, md); _d.nx = mx; _d.nz = mz; } else { _d.d = bd; _d.nx = bx / bd; _d.nz = bz / bd; }
	return _d;
}
// moves q out of the parts it stands in: a round body of radius r with its feet at q.y. Things up to `step` high can be stepped on
export function pushOut(parts, q, r, tall = 1.7, step = .35) {
	let hit = false;
	for (const k of parts) {
		if (q.y > k.y1 - step || q.y + tall < k.y0 || q.x < k.x0 - r || q.x > k.x1 + r || q.z < k.z0 - r || q.z > k.z1 + r) continue;
		const e = edgeDist(k.p, q.x, q.z); if (e.d >= r) continue;
		q.x += e.nx * (r - e.d); q.z += e.nz * (r - e.d); hit = true;
	}
	return hit;
}
// two outlines: how far and which way A has to move to be clear of B; null when they don't touch. (vx, vz): A's velocity against B's;
// something moving fast is not let out on the far side of a thin wall or post
const _s = { d: 0, nx: 0, nz: 0 };
export function overlap(A, B, vx = 0, vz = 0) {
	const v = Math.hypot(vx, vz), fast = v > 12; let best = Infinity;
	for (const P of [A, B]) for (let i = 0, j = P.length - 2; i < P.length; j = i, i += 2) {
		const ex = P[i] - P[j], ez = P[i + 1] - P[j + 1], l = Math.hypot(ex, ez); if (l < 1e-6) continue; const nx = ez / l, nz = -ex / l;
		let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
		for (let k = 0; k < A.length; k += 2) { const t = A[k] * nx + A[k + 1] * nz; if (t < a0) a0 = t; if (t > a1) a1 = t; }
		for (let k = 0; k < B.length; k += 2) { const t = B[k] * nx + B[k + 1] * nz; if (t < b0) b0 = t; if (t > b1) b1 = t; }
		const up = b1 - a0, dn = a1 - b0; if (up <= 0 || dn <= 0) return null; // A moves along +n by up, or along -n by dn
		const w = fast ? (nx * vx + nz * vz) / v : 0, cu = up * (w > .2 ? 4 : 1), cd = dn * (w < -.2 ? 4 : 1);
		if (cu < best) { best = cu; _s.d = up; _s.nx = nx; _s.nz = nz; } if (cd < best) { best = cd; _s.d = dn; _s.nx = -nx; _s.nz = -nz; }
	}
	return best < Infinity ? _s : null;
}
const within = (p, x, z) => { for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((x - p[j]) * (p[i + 1] - p[j + 1]) - (z - p[j + 1]) * (p[i] - p[j]) > 1e-6) return false; return true; };
// about where two touching outlines meet
export function contact(A, B, nx, nz) {
	let x = 0, z = 0, n = 0; for (const [P, Q] of [[A, B], [B, A]]) for (let i = 0; i < P.length; i += 2) if (within(Q, P[i], P[i + 1])) { x += P[i]; z += P[i + 1]; n++; }
	if (n) return { x: x / n, z: z / n, n };
	let b = Infinity; for (let i = 0; i < A.length; i += 2) { const t = A[i] * nx + A[i + 1] * nz; if (t < b) { b = t; x = A[i]; z = A[i + 1]; } } return { x, z, n: 1 };
}
// height of the highest part under (x, z) that someone coming from prevY can stand on
export function topOf(parts, x, z, prevY, m = .1) {
	let y = -Infinity;
	for (const k of parts) if (k.y1 > y && prevY >= k.y1 - .35 && x > k.x0 - m && x < k.x1 + m && z > k.z0 - m && z < k.z1 + m && Math.min(k.x1 - k.x0, k.z1 - k.z0) > .12 && edgeDist(k.p, x, z).d < m) y = k.y1;
	return y;
}
export function rayParts(parts, o, d, max) {
	for (const k of parts) {
		let a = 0, b = max; const cut = (n, v) => { if (Math.abs(v) < 1e-9) { if (n > 0) b = -1; } else { const t = -n / v; if (v < 0) { if (t > a) a = t; } else if (t < b) b = t; } }; // n + v t <= 0 is inside
		cut(k.y0 - o.y, -d.y); cut(o.y - k.y1, d.y);
		for (let i = 0, j = k.p.length - 2, p = k.p; i < p.length && a <= b; j = i, i += 2) { const nx = p[i + 1] - p[j + 1], nz = -(p[i] - p[j]); cut((o.x - p[j]) * nx + (o.z - p[j + 1]) * nz, d.x * nx + d.z * nz); }
		if (a <= b && a < max) max = a;
	}
	return max;
}

// ---------------------------------------------------------------- from triangles to parts
// the points of a triangle that lie between two heights (and inside a rectangle)
function clip(poly, ax, lim, sign) { const out = []; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = (a[ax] - lim) * sign, db = (b[ax] - lim) * sign; if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]); } } return out; }
// tris: flat list of 9 numbers each
export function slab(tris, y0, y1, R = null, max = 14) {
	const pts = [];
	for (let i = 0; i < tris.length; i += 9) {
		const a = tris[i + 1], b = tris[i + 4], c = tris[i + 7]; if (Math.max(a, b, c) < y0 || Math.min(a, b, c) > y1) continue;
		let q = [[tris[i], a, tris[i + 2]], [tris[i + 3], b, tris[i + 5]], [tris[i + 6], c, tris[i + 8]]];
		if (Math.min(a, b, c) < y0) q = clip(q, 1, y0, 1); if (q.length && Math.max(a, b, c) > y1) q = clip(q, 1, y1, -1);
		if (R) { q = clip(q, 0, R.x0, 1); q = clip(q, 0, R.x1, -1); q = clip(q, 2, R.z0, 1); q = clip(q, 2, R.z1, -1); }
		for (const v of q) pts.push([v[0], v[2]]);
	}
	return hull(pts, max);
}
// one piece cut into slices; neighbouring slices of the same outline become one
function slices(tris, y0, y1) {
	const cuts = [y0, ...LEVELS.filter(l => l > y0 + .08 && l < y1 - .08), y1], out = [];
	for (let i = 0; i + 1 < cuts.length; i++) {
		const p = slab(tris, cuts[i], cuts[i + 1]); if (!p || area(p) < 1e-5) continue; const q = prism(p, cuts[i], cuts[i + 1]), l = out.at(-1);
		if (l && Math.abs(l.y1 - q.y0) < .01 && ['x0', 'x1', 'z0', 'z1'].every(k => Math.abs(l[k] - q[k]) < .035)) { l.y1 = q.y1; if (area(q.p) > area(l.p)) { Object.assign(l, q, { y0: l.y0 }); } } else out.push(q);
	}
	return out;
}
const covers = (a, b) => a.y0 <= b.y0 + .06 && a.y1 >= b.y1 - .06 && a.x0 <= b.x0 + .02 && a.x1 >= b.x1 - .02 && a.z0 <= b.z0 + .02 && a.z1 >= b.z1 - .02 && b.p.every((_, i) => i % 2 || edgeDist(a.p, b.p[i], b.p[i + 1]).d < .02);
export function trianglesOf(geo, m = null, out = []) {
	const P = geo.attributes.position, I = geo.index, n = I ? I.count : P.count, v = new V3();
	for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i); if (m) v.applyMatrix4(m); out.push(v.x, v.y, v.z); }
	return out;
}
// a model as parts in its own coordinates: every connected piece gets its own outline, specks and hidden pieces are left out
export function decompose(tris, max = 0) {
	const ids = new Map(), up = [], find = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, n = tris.length / 3, id = new Int32Array(n);
	for (let i = 0; i < n; i++) { const k = Math.round(tris[i * 3] * 500) + ',' + Math.round(tris[i * 3 + 1] * 500) + ',' + Math.round(tris[i * 3 + 2] * 500); let j = ids.get(k); if (j === undefined) { ids.set(k, j = up.length); up.push(j); } id[i] = j; }
	for (let i = 0; i < n; i += 3) { up[find(id[i])] = find(id[i + 1]); up[find(id[i + 1])] = find(id[i + 2]); }
	const comp = new Map(); for (let i = 0; i < n; i += 3) { const k = find(id[i]); let l = comp.get(k); if (!l) comp.set(k, l = []); for (let q = 0; q < 9; q++) l.push(tris[i * 3 + q]); }
	const range = l => { let a = Infinity, b = -Infinity; for (let i = 1; i < l.length; i += 3) { a = Math.min(a, l[i]); b = Math.max(b, l[i]); } return [a, b]; };
	let list = [], wide = 0; for (const ax of [0, 2]) { let a = Infinity, b = -Infinity; for (let i = ax; i < tris.length; i += 3) { a = Math.min(a, tris[i]); b = Math.max(b, tris[i]); } wide = Math.max(wide, b - a); }
	max ||= wide > 2.5 ? 64 : 16; // a tank or an airliner is worth more pieces than a chair
	if (comp.size <= 160) for (const l of comp.values()) { const [a, b] = range(l); if (b - a > .01) list.push(...slices(l, a, b)); }
	list = list.filter(k => Math.max(k.x1 - k.x0, k.z1 - k.z0, k.y1 - k.y0) > .12 && k.y1 > .1).sort((a, b) => area(b.p) * (b.y1 - b.y0) - area(a.p) * (a.y1 - a.y0));
	const keep = []; for (const k of list) if (!keep.some(a => covers(a, k))) keep.push(k);
	if (keep.length && keep.length <= max) return keep;
	const [a, b] = range(tris); return b - a > .05 ? slices(tris, a, b) : []; // too intricate (a bicycle): one outline per height
}
// the same parts for a copy standing at matrix elements e (turned about y, evenly scaled)
export function placed(parts, e, o = 0) {
	const s = Math.hypot(e[o], e[o + 2]); if (s < 1e-4) return null;
	return parts.map(k => { const q = new Array(k.p.length); for (let i = 0; i < q.length; i += 2) { q[i] = k.p[i] * e[o] + k.p[i + 1] * e[o + 8] + e[o + 12]; q[i + 1] = k.p[i] * e[o + 2] + k.p[i + 1] * e[o + 10] + e[o + 14]; } return prism(q, k.y0 * s + e[o + 13], k.y1 * s + e[o + 13]); });
}

// ---------------------------------------------------------------- people: a head, a trunk and limbs along the real joints
// [zone, from, to, radius, metres past the second joint, where the head starts]
const RIG = [['head', 4, 5, .118, .1], ['torso', 0, 3, .145], ['torso', 7, 11, .095], ['torso', 14, 18, .115], ['torso', 3, 4, .07], ['arm', 7, 8, .056], ['arm', 8, 9, .046, .1], ['arm', 11, 12, .056], ['arm', 12, 13, .046, .1], ['leg', 14, 15, .085], ['leg', 15, 16, .06], ['leg', 16, 17, .05, .05], ['leg', 18, 19, .085], ['leg', 19, 20, .06], ['leg', 20, 21, .05, .05]];
const STAND = [['head', 'neck', 'head', .115, .035, -.03], ['torso', 'hips', 'neck', .15, -.09], ['torso', 'shL', 'shR', .095], ['torso', 'hipL', 'hipR', .11], ['arm', 'shL', 'elL', .056], ['arm', 'elL', 'handL', .046, .08], ['arm', 'shR', 'elR', .056], ['arm', 'elR', 'handR', .046, .08], ['leg', 'hipL', 'kneeL', .085], ['leg', 'kneeL', 'footL', .06, .05], ['leg', 'hipR', 'kneeR', .085], ['leg', 'kneeR', 'footR', .06, .05]];
const _a = new V3(), _b = new V3(), _ba = new V3(), _oa = new V3();
export function rayCapsule(o, d, a, b, r) {
	_ba.subVectors(b, a); _oa.subVectors(o, a); const bb = _ba.dot(_ba), bd = _ba.dot(d), ob = _ba.dot(_oa), od = _oa.dot(d), oo = _oa.dot(_oa), A = bb - bd * bd; let best = Infinity;
	if (A > 1e-9) { const B = bb * od - ob * bd, C = bb * oo - ob * ob - r * r * bb, h = B * B - A * C; if (h < 0) return Infinity; const t = (-B - Math.sqrt(h)) / A, y = ob + t * bd; if (t > 0 && y > 0 && y < bb) return t; }
	for (const c of [a, b]) { _oa.subVectors(o, c); const q = _oa.dot(d), h = q * q - _oa.dot(_oa) + r * r; if (h > 0) { const t = -q - Math.sqrt(h); if (t > 0 && t < best) best = t; } }
	return best;
}
const _hit = { t: 0, zone: '' };
// the first limb a ray meets, or null. fat: extra radius (a fist, a finger on a touch screen)
export function rayHuman(h, at, o, d, max, tall = 1, fat = 0) {
	const x = at.x - o.x, y = at.y + .9 * tall - o.y, z = at.z - o.z, along = x * d.x + y * d.y + z * d.z, far = 2.3 * tall; // a body thrown by a blast lies a little away from its place
	if (along < -far || along > max + far || x * x + y * y + z * z - along * along > far * far) return null;
	const u = h.userData, R = u.rig, B = R?.bones; h.updateWorldMatrix(true, false); (R ? B[0] : u.hips).updateWorldMatrix(true, true);
	_hit.t = max; _hit.zone = '';
	for (const [zone, i, j, r, ext, off = 0] of R ? RIG : STAND) {
		_a.setFromMatrixPosition((R ? B[i] : u[i]).matrixWorld); _b.setFromMatrixPosition((R ? B[j] : u[j]).matrixWorld); if (ext) { _ba.subVectors(_b, _a).normalize(); if (zone === 'head') _a.copy(_b).addScaledVector(_ba, off * tall); _b.addScaledVector(_ba, ext * tall); }
		const t = rayCapsule(o, d, _a, _b, r * tall + fat); if (t < _hit.t) { _hit.t = t; _hit.zone = zone; }
	}
	return _hit.zone ? _hit : null;
}

// ---------------------------------------------------------------- two people touching: each is his shoulder line seen from above, as thick as a chest
const BODY = .14; // half a chest, front to back
export function shoulders(h) { // half the distance between the shoulder joints of this very body
	const u = h.userData, B = u.rig?.bones, k = B ? 'shRig' : 'shStand'; if (u[k]) return u[k];
	const l = B ? B[7] : u.shL, r = B ? B[11] : u.shR; if (!l || !r) return .19;
	const w = _a.setFromMatrixPosition(l.matrixWorld).distanceTo(_b.setFromMatrixPosition(r.matrixWorld)) / 2;
	return w > .1 && w < .32 ? u[k] = w : .19; // not posed yet: ask again
}
// a, b: { x, z, yaw, w } with w from shoulders(). Returns null or the overlap d, the way b is pushed (nx, nz), the touching point,
// and where on each body it is: sa, sb from -1 (right shoulder) to 1 (left shoulder), fa, fb above 0 in front
export function touching(a, b) {
	const dx = b.x - a.x, dz = b.z - a.z, reach = a.w + b.w + BODY * 2; if (dx * dx + dz * dz > reach * reach) return null;
	const ax = Math.cos(a.yaw) * a.w, az = -Math.sin(a.yaw) * a.w, bx = Math.cos(b.yaw) * b.w, bz = -Math.sin(b.yaw) * b.w; // towards the left shoulders
	let best = Infinity, s = 0, t = 0; const u = v => Math.min(1, Math.max(-1, v));
	const at = (i, j) => { const x = dx + bx * j - ax * i, z = dz + bz * j - az * i, q = x * x + z * z; if (q < best) { best = q; s = i; t = j; } };
	for (const e of [-1, 1]) { at(e, u(((ax * e - dx) * bx + (az * e - dz) * bz) / (b.w * b.w))); at(u(((dx + bx * e) * ax + (dz + bz * e) * az) / (a.w * a.w)), e); }
	const c = ax * bz - az * bx; let cross = false; if (Math.abs(c) > 1e-6) { const i = (dx * bz - dz * bx) / c, j = (dx * az - dz * ax) / c; if (Math.abs(i) < 1 && Math.abs(j) < 1) { cross = true; s = i; t = j; } }
	const l = cross ? 0 : Math.sqrt(best); if (l >= BODY * 2) return null;
	let nx = dx + bx * t - ax * s, nz = dz + bz * t - az * s, n = Math.hypot(nx, nz); if (cross || n < 1e-4) { nx = dx; nz = dz; n = Math.hypot(dx, dz); if (n < 1e-4) { nx = Math.sin(a.yaw); nz = Math.cos(a.yaw); n = 1; } }
	nx /= n; nz /= n;
	return { d: BODY * 2 - l, nx, nz, x: a.x + ax * s + nx * BODY, z: a.z + az * s + nz * BODY, sa: s, sb: t, fa: nx * Math.sin(a.yaw) + nz * Math.cos(a.yaw), fb: -nx * Math.sin(b.yaw) - nz * Math.cos(b.yaw) };
}
export const sideOf = (s, f) => s > .5 ? 'L' : s < -.5 ? 'R' : f >= 0 ? 'front' : 'back';
