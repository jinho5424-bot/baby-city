// Fine details of the car models (assets/cars/<model>_fine.glb, made by tools/cars/fine.mjs): instruments, vents, door cards, belts, pedals, the
// running gear under the floor, tyre treads, brakes and so on. They are joined to the full model when that is loaded, so a car next to the
// camera costs no extra draw call for them (only its four brakes are pieces of their own, because they steer but do not turn), and they are
// gone as soon as the car is further away.
import * as THREE from 'three';

// models that have such a file
export const FINE = new Set(['hatch', 'sedan', 'suv', 'minivan', 'retro', 'outdoor', 'citySuv', 'coupeSuv', 'bigSuv']);

// swatches of our own at the end of the shared palette (carpalette.json fills it from the front): [red, green, blue (linear), metal, rough]
const TOP = 255, OWN = {
	black: [.016, .016, .017, 0, .55], soft: [.03, .03, .032, 0, .85], gloss: [.008, .008, .01, .2, .08], rubber: [.012, .012, .012, 0, .9], groove: [.003, .003, .003, 0, 1],
	steel: [.3, .3, .31, 1, .38], iron: [.07, .068, .066, .6, .6], alu: [.56, .57, .58, 1, .3], chrome: [.85, .86, .87, 1, .07], foil: [.62, .6, .55, 1, .45], rust: [.12, .07, .045, .5, .7],
	white: [.78, .78, .76, 0, .5], red: [.62, .02, .015, 0, .35], amber: [.8, .26, .02, 0, .35], carpet: [.02, .02, .022, 0, 1], seal: [.028, .028, .03, .1, .75], cable: [.8, .2, .01, 0, .5], belt: [.05, .05, .054, 0, .7], beige: [.34, .3, .25, 0, .8], cloth: [.055, .057, .062, 0, 1], lit: [.7, .7, .68, 0, .5],
};
export const SW = Object.fromEntries(Object.keys(OWN).map((k, i) => [k, TOP - i]));
export const swatches = () => Object.entries(OWN).map(([k, c]) => [SW[k], c]);

// a flat lid that closes the cabin of a model at the height of the windows: it goes, and a real interior stands below (made by fine.mjs). [half width, rear, front, low, high]
export const LID = { retro: [.7, -1.06, .5, .79, 1.12] };
export function openLid(name, P, idx) { // P: i => [x, y, z]; the triangles that stay
	const c = LID[name]; if (!c) return idx; const o = [];
	for (let i = 0; i < idx.length; i += 3) { const v = [P(idx[i]), P(idx[i + 1]), P(idx[i + 2])], x = (v[0][0] + v[1][0] + v[2][0]) / 3, z = (v[0][2] + v[1][2] + v[2][2]) / 3; if (!(Math.abs(x) < c[0] && z > c[1] && z < c[2] && v.every(q => q[1] > c[3] && q[1] < (z > .14 ? c[3] + .08 : c[4])))) o.push(idx[i], idx[i + 1], idx[i + 2]); }
	return o;
}

export const LIT = [SW.lit, [.5, .47, .4]]; // the signs on switches: they shine a little, so that one finds them at night

// b's corners behind a's
function join(a, b) {
	const g = new THREE.BufferGeometry(), n = a.attributes.position.count, m = b.attributes.position.count;
	for (const k in a.attributes) {
		const p = a.attributes[k], q = b.attributes[k], w = p.itemSize, C = p.array.constructor, d = new C((n + m) * w); if (!p.isInterleavedBufferAttribute && p.array.length === n * w) d.set(p.array); else for (let i = 0; i < n; i++) for (let j = 0; j < w; j++) d[i * w + j] = p.data ? p.data.array[i * p.data.stride + p.offset + j] : p.array[i * w + j];
		const one = p.normalized ? { Int8Array: 127, Uint8Array: 255, Int16Array: 32767, Uint16Array: 65535 }[C.name] || 1 : 1;
		if (q) for (let i = 0; i < m; i++) for (let j = 0; j < w; j++) { const v = j < q.itemSize ? q.getComponent(i, j) : 1; d[(n + i) * w + j] = one > 1 ? Math.round(v * one) : v; }
		g.setAttribute(k, new THREE.BufferAttribute(d, w, p.normalized));
	}
	const I = a.index, J = b.index, big = n + m > 65535, d = new (big ? Uint32Array : Uint16Array)(I.count + J.count); d.set(I.array); for (let i = 0; i < J.count; i++) d[I.count + i] = J.getX(i) + n;
	g.setIndex(new THREE.BufferAttribute(d, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
}
// full: the geometries of <model>_hi, more: those of <model>_fine
export function enrich(name, full, more) {
	const b = full['body.trim'], p = b?.attributes.position; if (p && LID[name]) b.setIndex(openLid(name, i => [p.getX(i), p.getY(i), p.getZ(i)], b.index.array));
	 for (const k in more) if (full[k]) { const old = full[k]; full[k] = join(old, more[k]); } else full[k] = more[k]; return full; }
