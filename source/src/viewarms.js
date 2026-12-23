// The player's own arms in first person: two hands closed round what they hold, with forearms that come in from below the eye.
import * as THREE from 'three';
import { shapes, mats } from './models.js';

const { Parts, rbox, cyl } = shapes, V3 = THREE.Vector3, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new V3(), _x = new V3(), _y = new V3(), _z = new V3();
const basis = (x, y, z) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V3(...x), new V3(...y), new V3(...z)));
// how a hand lies against the gun: under a fore-end, round a grip (right), over the other hand on a pistol, on the bolt
export const GRIP = { fore: basis([1, 0, 0], [0, 1, 0], [0, 0, 1]), right: basis([0, 0, -1], [1, 0, 0], [0, -1, 0]), cup: basis([0, 0, -1], [-1, 0, 0], [0, 1, 0]) };
const WRIST = new V3(.066, -.034, -.004);

// closed round the z axis: palm underneath, four fingers up the -x side, thumb (at tz) up the other
function handGeo(tz) {
	const P = new Parts(), at = (a, r, z) => new V3(Math.cos(a) * r, Math.sin(a) * r, z);
	const bone = (a, b, r0, r1) => { const d = b.clone().sub(a), l = d.length(), g = cyl(r1, r0, l, 12), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), d.normalize()), m = a.clone().add(b).multiplyScalar(.5); g.applyQuaternion(q); g.translate(m.x, m.y, m.z); P.add('skin', g); for (const [p, r] of [[a, r0], [b, r1]]) { const s = new THREE.SphereGeometry(r, 12, 8); s.translate(p.x, p.y, p.z); P.add('skin', s); } };
	P.add('skin', rbox(.078, .027, .08, .012, 4), [.012, -.036, 0], [0, 0, -.06]); // palm
	const heel = new THREE.SphereGeometry(.021, 14, 10); heel.scale(1.2, .75, 1.5); heel.translate(.044, -.033, 0); P.add('skin', heel);
	[-.029, -.01, .0095, .028].forEach((z, i) => { const r = [.0083, .0094, .0097, .009][i] , o = [.036, .039, .04, .038][i], A = [-2.35, -2.95, -3.85, -4.55].map((a, k) => at(a, o + (k === 1 ? .004 : 0), z * (1 - k * .03))); for (let k = 0; k < 3; k++) bone(A[k], A[k + 1], r * (1.05 - k * .08), r * (.97 - k * .09)); });
	const T = [at(-.75, .04, tz * .5), at(-.15, .043, tz * .95), at(.5, .037, tz * 1.15)]; bone(T[0], T[1], .0135, .0115); bone(T[1], T[2], .0112, .0092);
	bone(new V3(.045, -.034, 0), WRIST, .0235, .024);
	return P.build().skin;
}
function sleeveGeos() { // along +z from the wrist
	const P = new Parts(); P.add('skin', cyl(.0235, .028, .06, 18), [0, 0, .02], [Math.PI / 2, 0, 0]);
	P.add('cloth', cyl(.034, .037, .035, 22), [0, 0, .055], [Math.PI / 2, 0, 0]); P.add('cloth', cyl(.0345, .052, .3, 22), [0, 0, .215], [Math.PI / 2, 0, 0]);
	return P.build();
}
export function makeArm(right, skin, sleeve) {
	const g = new THREE.Group(), hand = new THREE.Mesh(handGeo(right ? -.034 : .034), skin), fore = new THREE.Group(), s = sleeveGeos();
	fore.add(new THREE.Mesh(s.skin, skin), new THREE.Mesh(s.cloth, sleeve)); g.add(hand, fore); hand.scale.setScalar(.9); g.userData = { fore };
	if (!right) { // what the free hand can carry
		const M = mats(), held = g.userData.held = {}, put = (n, f) => { const P = new Parts(); f(P); const G = new THREE.Group(), b = P.build(); for (const k in b) G.add(new THREE.Mesh(b[k], M[k])); G.visible = false; held[n] = G; };
		const H = Math.PI / 2, shell = (P, x, y = 0) => { P.add('redPaint', cyl(.0102, .0102, .045, 14), [x, y, .01], [H, 0, 0]); P.add('brass', cyl(.0108, .0104, .017, 14), [x, y, -.02], [H, 0, 0]); };
		put('shell', P => shell(P, 0)); put('pair', P => { shell(P, -.0125); shell(P, .0125); });
		put('loader', P => { P.add('gunBlack', cyl(.021, .021, .012, 18), [0, 0, -.018], [H, 0, 0]); P.add('gunBlack', cyl(.009, .009, .02, 12), [0, 0, -.032], [H, 0, 0]); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, x = Math.cos(a) * .016, y = Math.sin(a) * .016; P.add('brass', cyl(.0052, .0052, .028, 10), [x, y, 0], [H, 0, 0]); P.add('gunmetal', cyl(.002, .0048, .011, 10), [x, y, .019], [H, 0, 0]); } });
		put('grenade', P => { P.add('brass', cyl(.02, .02, .05, 16), [0, 0, -.01], [H, 0, 0]); P.add('olive', new THREE.SphereGeometry(.02, 14, 10), [0, 0, .017]); });
	}
	return g;
}
// puts the hand at p (in the space of the arm's parent), turned by q, with the elbow towards e
export function placeArm(arm, p, q, e) {
	arm.position.set(p[0], p[1], p[2]); arm.quaternion.copy(q); const f = arm.userData.fore; f.position.copy(WRIST).multiplyScalar(.9);
	_v.set(e.x - p[0], e.y - p[1], e.z - p[2]).applyQuaternion(_q.copy(q).invert()).sub(WRIST); _z.copy(_v).normalize(); _x.set(0, 1, 0).cross(_z); if (_x.lengthSq() < .01) _x.set(1, 0, 0).cross(_z); _x.normalize(); _y.copy(_z).cross(_x);
	f.quaternion.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}
export function showHeld(arm, name) { for (const n in arm.userData.held) arm.userData.held[n].visible = n === name; }
