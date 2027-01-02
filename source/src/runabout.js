// The speedboat: a small open runabout of our own design, drawn section by section, so that it also looks right from below when it
// stands on its trailer (tow.js). Origin: the middle of the boat at the water line; the bow is towards +z. About 6.5 by 2.3 metres.
// The outboard engine is a part of its own (userData.motor): it swings up out of the way on the trailer and turns with the wheel.
import * as THREE from 'three';
import { shapes } from './models.js';

const { Parts, cyl } = shapes, rbox = (w, h, d, r = .02, s = r < .05 ? 1 : 2) => shapes.rbox(w, h, d, r, s), V3 = THREE.Vector3;
//              z     keel   chine x, y    edge x, y
const RIBS = [[-3.1, -.42, 1, -.12, 1.1, .5], [-1.5, -.42, 1.02, -.12, 1.14, .5], [0, -.42, 1, -.1, 1.15, .52], [1.2, -.4, .9, -.04, 1.1, .56], [2.1, -.3, .68, .08, .93, .62], [2.75, -.08, .38, .26, .62, .69], [3.2, .24, .12, .46, .26, .75], [3.4, .5, .01, .62, .03, .78]];
const at = (t, k) => { // a smooth line through the ribs
	const n = RIBS.length - 1, i = Math.min(n - 1, Math.floor(t)), u = t - i, p = j => RIBS[Math.max(0, Math.min(n, j))][k], a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2);
	return b + .5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)));
};
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
// a band of skin between two lines along the boat, on both sides; out: about which way it faces
function band(from, to, lineA, lineB, out, steps = 26) {
	const pos = [], uv = [], idx = [], a = new V3(), b = new V3(), c = new V3();
	for (const s of [1, -1]) {
		const o = pos.length / 3; for (let i = 0; i <= steps; i++) { const t = from + (to - from) * i / steps, z = at(t, 0), [ax, ay, az = 0] = lineA(t), [bx, by, bz = 0] = lineB(t); pos.push(ax * s, ay, z + az, bx * s, by, z + bz); uv.push(0, t, 1, t); }
		const m = o + (steps >> 2) * 2; a.fromArray(pos, m * 3); b.fromArray(pos, m * 3 + 3).sub(a); c.fromArray(pos, m * 3 + 6).sub(a); const flip = b.cross(c).dot(new V3(out[0] * s, out[1], out[2] || 0)) < 0;
		for (let i = 0; i < steps; i++) { const q = o + i * 2; flip ? idx.push(q, q + 2, q + 1, q + 1, q + 2, q + 3) : idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
// a flat face: points [x, y] of the right half from the middle out, closed by its mirror image
function face(half, z, back) { const s = new THREE.Shape(); const L = [...half, ...[...half].reverse().map(([x, y]) => [-x, y])]; L.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); const g = new THREE.ShapeGeometry(s); if (back) g.rotateY(Math.PI).scale(1, 1, 1); g.translate(0, 0, z); return g; }

let made = null;
function build() {
	const mat = (color, r, m = .05, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: r, metalness: m, ...o });
	const M = { white: mat(0xf3f1ea, .22, .02, { clearcoat: .8, clearcoatRoughness: .08 }), red: mat(0xc8342c, .25, .02, { clearcoat: .8, clearcoatRoughness: .08 }), dark: mat(0x1c2226, .55), steel: mat(0xdfe3e6, .16, 1), seat: mat(0xe9e2d3, .62), deck: mat(0xb9b3a6, .8), glass: mat(0x9fc4d6, .05, .1, { transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }), port: mat(0xff3322, .2, 0, { emissive: 0xff2211, emissiveIntensity: .6 }), star: mat(0x22dd66, .2, 0, { emissive: 0x11cc55, emissiveIntensity: .6 }) };
	const P = new Parts(), E = RIBS.length - 1, keel = t => [0, at(t, 1)], chine = t => [Math.max(0, at(t, 2)), at(t, 3)], edge = t => [Math.max(0, at(t, 4)), at(t, 5)], side = q => t => mix(chine(t), edge(t), q);
	const rim = t => [Math.max(0, at(t, 4) - .15), at(t, 5) + .025], inner = t => [Math.max(0, at(t, 4) - .19), .02]; const OPEN = 2.55; // the cockpit ends where the fore deck begins
	P.add('white', band(0, E, keel, chine, [.3, -1])); P.add('white', band(0, E, chine, side(.42), [1, -.1])); P.add('red', band(0, E, side(.42), side(.66), [1, 0])); P.add('white', band(0, E, side(.66), edge, [1, 0]));
	P.add('dark', band(0, E, side(.95), t => { const [x, y] = edge(t); return [x + .03, y - .005]; }, [1, -.5])); P.add('dark', band(0, E, t => { const [x, y] = edge(t); return [x + .03, y - .005]; }, t => { const [x, y] = edge(t); return [x, y + .022]; }, [1, 1])); // the rubbing strake
	P.add('white', band(0, OPEN, edge, rim, [0, 1])); P.add('white', band(0, OPEN, rim, inner, [-1, 0]));
	P.add('white', band(OPEN, E, edge, t => [0, at(t, 5) + .09 * Math.min(1, at(t, 4))], [0, 1]));
	P.add('deck', band(.12, OPEN, inner, () => [0, .02], [0, 1]));
	const stern = [keel(0), chine(0), edge(0), [edge(0)[0] - .15, edge(0)[1] + .02]]; P.add('white', face([stern[0], stern[1], stern[2], [.48, .5], [.42, .34]], -3.1, true)); P.add('white', face([[0, .02], inner(0), rim(0), [.48, .5], [.42, .34]], -2.98)); P.add('white', rbox(.66, .03, .14, .01), [.78, .515, -3.04]); P.add('white', rbox(.66, .03, .14, .01), [-.78, .515, -3.04]); P.add('white', rbox(.86, .03, .14, .01), [0, .335, -3.04]);
	{ const z = at(OPEN, 0), [x] = inner(OPEN), y = at(OPEN, 5), L = []; for (let i = 0; i <= 8; i++) L.push([rim(OPEN)[0] * i / 8, y + .09 - .065 * (i / 8) ** 2]); P.add('white', face([[0, .02], [x, .02], ...L.reverse()], z, true)); P.add('dark', rbox(.5, .34, .03, .02), [0, .24, z - .015]); P.add('steel', cyl(.018, .018, .05, 10), [.16, .26, z - .045], [Math.PI / 2, 0, 0]); } // the bulkhead with a locker door in it
	for (const s of [-1, 1]) {
		P.add('seat', rbox(.5, .13, .5, .05), [s * .46, .34, -.15]); P.add('seat', rbox(.5, .46, .12, .05), [s * .46, .6, -.42], [-.16, 0, 0]); P.add('red', rbox(.18, .4, .13, .04), [s * .46, .6, -.415], [-.16, 0, 0]); P.add('dark', cyl(.05, .07, .26, 12), [s * .46, .15, -.15]); P.add('dark', cyl(.16, .17, .03, 16), [s * .46, .035, -.15]);
		P.add('steel', rbox(.05, .035, .16, .012), [s * 1.02, .575, -2.5]); P.add('steel', rbox(.05, .035, .16, .012), [s * .86, .67, 2]); // cleats
		P.add('dark', rbox(.42, .5, .36, .05), [s * .5, .29, .72]); P.add('dark', rbox(.5, .2, .3, .06), [s * .5, .6, .74], [-.35, 0, 0]);
		P.add('glass', rbox(.94, .42, .012, .004), [s * .46, .82, .9], [-.62, s * .22, 0]); P.add('glass', rbox(.012, .36, .62, .004), [s * .985, .74, .55], [0, s * .1, s * .12]);
		P.add('steel', rbox(.96, .022, .022, .008), [s * .46, .995, .78], [0, s * .22, 0]); P.add('steel', rbox(.022, .48, .022, .008), [s * .93, .8, .83], [-.62, 0, 0]);
		const w = [[.98, .6, 1.5], [.8, .7, 2.2], [.42, .8, 2.9]]; for (const [x, y, z] of w) P.add('steel', cyl(.012, .012, .2, 8), [s * (x - .1), y + .08, z]); // the rail round the fore deck
		for (let i = 0; i < 2; i++) { const a = new V3(s * (w[i][0] - .1), w[i][1] + .18, w[i][2]), b = new V3(s * (w[i + 1][0] - .1), w[i + 1][1] + .18, w[i + 1][2]), d = b.clone().sub(a), g = cyl(.013, .013, d.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize())); P.add('steel', g, a.add(b).multiplyScalar(.5).toArray()); }
	}
	P.add('steel', cyl(.013, .013, .65, 8), [0, .98, 2.9], [0, 0, Math.PI / 2]); P.add('steel', rbox(.02, .46, .02, .008), [0, .81, .9], [-.62, 0, 0]);
	P.add('dark', new THREE.TorusGeometry(.16, .018, 8, 24), [.5, .66, .5], [-.5, 0, 0]); P.add('steel', rbox(.3, .02, .03, .008), [.5, .66, .5], [-.5, 0, 0]); P.add('steel', cyl(.02, .02, .16, 8), [.5, .62, .57], [1.07, 0, 0]); P.add('dark', rbox(.05, .15, .05, .02), [.86, .5, .28], [.2, 0, 0]); P.add('red', rbox(.055, .04, .055, .015), [.86, .59, .3]);
	P.add('seat', rbox(1.7, .14, .5, .05), [0, .34, -2.1]); P.add('seat', rbox(1.7, .36, .12, .05), [0, .55, -2.38], [-.14, 0, 0]); P.add('red', rbox(1.1, .1, .13, .04), [0, .68, -2.4], [-.14, 0, 0]); P.add('white', rbox(1.74, .27, .46, .03), [0, .15, -2.1]); P.add('white', rbox(1.5, .3, .5, .05), [0, .2, -2.72]);
	P.add('steel', new THREE.TorusGeometry(.045, .014, 8, 16), [0, .3, 3.3], [0, Math.PI / 2, 0]); P.add('port', rbox(.05, .05, .1, .015), [-.2, .83, 3.02]); P.add('star', rbox(.05, .05, .1, .015), [.2, .83, 3.02]); P.add('steel', cyl(.012, .012, .7, 8), [.7, .85, -2.95]); P.add('glass', cyl(.03, .03, .06, 10), [.7, 1.22, -2.95]);
	// the outboard, its turning point at the top of the transom
	const Q = new Parts(); Q.add('dark', rbox(.4, .42, .56, .12, 3), [0, .44, -.3]); Q.add('red', rbox(.41, .06, .57, .03), [0, .33, -.3]); Q.add('steel', rbox(.3, .03, .42, .01), [0, .2, -.3]); Q.add('dark', rbox(.16, .78, .3, .05), [0, -.16, -.28]); Q.add('dark', rbox(.34, .02, .46, .008), [0, -.5, -.36]); Q.add('dark', rbox(.1, .34, .24, .04), [0, -.62, -.28]); Q.add('dark', new THREE.CapsuleGeometry(.075, .3, 4, 12), [0, -.72, -.3], [Math.PI / 2, 0, 0]); Q.add('dark', rbox(.03, .2, .2, .01), [0, -.88, -.24], [.25, 0, 0]);
	Q.add('steel', rbox(.24, .3, .07, .02), [0, .04, -.05]); Q.add('steel', cyl(.05, .035, .09, 12), [0, -.72, -.55], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) { const a = i * 2.094; Q.add('steel', rbox(.09, .15, .012, .005), [Math.sin(a) * .1, -.72 + Math.cos(a) * .1, -.55], [.3, .3, -a]); }
	return { hull: P.build(), motor: Q.build(), M };
}
export function makeRunabout() {
	made ||= build(); const g = new THREE.Group(), m = new THREE.Group(); m.position.set(0, .36, -3.12); g.userData.motor = m; g.add(m);
	for (const [set, to] of [[made.hull, g], [made.motor, m]]) for (const k in set) { const q = new THREE.Mesh(set[k], made.M[k]); q.castShadow = k !== 'glass'; q.receiveShadow = true; if (k === 'glass') q.renderOrder = 2; to.add(q); }
	return g;
}
