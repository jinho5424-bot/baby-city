// How the people of the town differ from each other: which body somebody gets, how tall and how heavy they are, their face, hair colour,
// the pattern on their clothes and what they wear on top (hats, glasses, masks, headphones, scarves, backpacks).
// Everything follows from the person's own number, so somebody who walks away and comes back is still the same person.
import * as THREE from 'three';
import * as CU from './custom.js';
import { wearOnBack } from './armor.js';

const rnd = (s, k) => { const x = Math.sin((s + 1) * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); };
const pick = (a, r) => a[Math.min(a.length - 1, Math.floor(r * a.length))];
const cold = () => { const m = new Date().getMonth(); return m > 9 || m < 3; };

// ---------------------------------------------------------------- who gets which body
const BALD = /^(Male_Adult_(03|11|13|14)|Business_Male_(04|07))$/; // little or no hair: there are such men, but not at every corner
export const bald = name => BALD.test(name);
const BLOND = /^(Female_Adult_(01|04|13)|Male_Adult_16|Female_Adult_17|Business_Female_02)$/, rare = name => bald(name) ? 1.6 : BLOND.test(name) ? .7 : 0; // this is Seoul
// from: numbers of the loaded bodies, live: how many people wear each one now. The rarest one wins, so the same face is not seen twice at a time
export function choose(from, live, names, u, seed) {
	const w = u.look?.woman; let L = w === undefined ? from : from.filter(i => /Female/.test(names[i]) === w); if (!L.length) L = from;
	const cost = i => (live[i] || 0) + rare(names[i]) + rnd(seed, i + 40) * .9;
	if (L.includes(u.body) && (live[u.body] || 0) <= Math.min(...L.map(i => live[i] || 0)) + 1) return u.body;
	let best = L[0], c = Infinity; for (const i of L) { const k = cost(i); if (k < c) { c = k; best = i; } } return u.body = best;
}
// the order in which bodies are fetched: women and men by turns, and hardly any bald man among the first ones
export function order(citizens, names) {
	const mix = a => a.map(i => [Math.random() + rare(names[i]) * .5, i]).sort((p, q) => p[0] - q[0]).map(q => q[1]);
	const f = mix(citizens.filter(i => /Female/.test(names[i]))), m = mix(citizens.filter(i => !/Female/.test(names[i]))), out = [];
	while (f.length || m.length) { if (f.length) out.push(f.shift()); if (m.length) out.push(m.shift()); } return out;
}

// ---------------------------------------------------------------- patterns, drawn by the shader of looks.js: [kind, how fine, how strong]
const PAT = { stripes: [1, 26, 1], thin: [1, 52, .8], plaid: [2, 15, .75], check: [2, 30, .6], sleeves: [3, 0, 1], yoke: [4, 0, 1], band: [5, 0, 1], print: [6, 0, 1], dots: [7, 34, .9], pin: [8, 46, .5] };
const MAN = ['stripes', 'plaid', 'check', 'sleeves', 'sleeves', 'yoke', 'band', 'print', 'print'], WOMAN = ['stripes', 'thin', 'check', 'dots', 'dots', 'sleeves', 'print', 'yoke'];
const SECOND = ['#f1efe9', '#f1efe9', '#15161a', '#c9a227', '#a5302c', '#24406e', '#2f6b4c', '#d98ba0', '#7f8ea3', '#d8733a'], SHOES = ['#f2f1ee', '#f2f1ee', '#e4e0d6', '#17181b', '#17181b', '#5b3a24', '#5b3a24', '#8d9196', '#a22f2b'];
const lum = hex => { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * .3 + (n >> 8 & 255) * .59 + (n & 255) * .11) / 255; };
export function clothes(look, woman, seed) {
	const out = { shoes: rnd(seed, 21) < .7 ? pick(SHOES, rnd(seed, 22)) : null, pat: null, patC: null };
	if (rnd(seed, 23) < .55) {
		out.pat = PAT[pick(woman ? WOMAN : MAN, rnd(seed, 24))]; let k = 25; const own = lum(look.shirt || '#888888');
		do out.patC = pick(SECOND, rnd(seed, k++)); while (Math.abs(lum(out.patC) - own) < .18 && k < 36); // it has to stand out from the cloth
	}
	return out;
}
// most of Seoul has black or dark brown hair, some dye it, and the old are grey
const DARK = ['#17110d', '#1b130e', '#24170f', '#2b1b11', '#33200f', '#45291a'], DYED = ['#6e4526', '#8a5a34', '#a5764a', '#77706a', '#b9a27c', '#7c2f2a', '#c77f93', '#4a5f86'];
export const hairOf = seed => rnd(seed, 3) < .84 ? pick(DARK, rnd(seed, 4)) : pick(DYED, rnd(seed, 5));

// ---------------------------------------------------------------- shape and things worn
const WOOL = ['#17181b', '#17181b', '#3a3d42', '#7b2326', '#c8b48c', '#b9b4a8', '#23395c', '#4b5a3a', '#b8782f', '#8b8f96'], CAPS = ['#17181b', '#1f2a44', '#e9e6dd', '#8f2b2b', '#4a5238', '#b7a07a'];
const WARM = /^(Business_(Female|Male)_0[1-5]|Male_Adult_(03|04|05|07|12|14|18)|Female_Adult_(04|08|15)|Delivery)/; // long sleeves: a scarf over a T-shirt looks odd
const bell = (s, k) => rnd(s, k) + rnd(s, k + .5) - 1; // -1 to 1, mostly near the middle
function outfit(name, look, seed, light) {
	const woman = /Female/.test(name), r = k => rnd(seed, k), w = {}, winter = cold() && !look.inside, // indoors coats, scarves and bags come off
		 covered = /Female_Adult_(06|10)$|Male_Adult_(16|17)$|Delivery/.test(name); // headscarf, hood or cap of their own
	const hatty = covered || /Business/.test(name) && !bald(name) ? 0 : (bald(name) ? .62 : woman ? .1 : .16);
	if (!covered && !/Business/.test(name) && look.hat === 'cap') w.hat = ['cap', look.hatColor];
	else if (r(52) < hatty) w.hat = winter && r(53) < .6 ? ['beanie', pick(WOOL, r(54))] : ['cap', pick(CAPS, r(54))];
	if (!/Business_Female_03/.test(name)) { const g = r(55); if (g < .13) w.glasses = ['square', '#16171a']; else if (g < .22) w.glasses = ['round', '#8d8a80']; }
	if (!w.hat && !covered && r(56) < .07) w.ears = ['phones', pick(['#e8e8ea', '#1a1b1e', '#c9b79c'], r(57))];
	if (!light || r(58) < .5) { if (!covered && r(59) < .13) w.mask = ['kf', r(60) < .7 ? '#f3f3f1' : '#1b1c1f']; }
	return { worn: w, scarf: winter && WARM.test(name) && r(61) < .3 ? pick(WOOL, r(62)) : null, bag: !look.inside && !/Business/.test(name) && r(63) < .24 ? pick(['#17181b', '#17181b', '#2b3a55', '#5a5f66', '#6b5a3f', '#7a2a2c', '#3f5140', '#c9b79c'], r(64)) : null };
}
const mats = new Map(), cloth = c => { if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: .92 })); return mats.get(c); };
let BAG = null, SCARF = null;
function rounded(w, h, d, r) { // a box with soft corners
	const g = new THREE.BoxGeometry(w, h, d, 6, 8, 5), P = g.attributes.position, v = new THREE.Vector3(), q = new THREE.Vector3();
	for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); q.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); v.sub(q); if (v.lengthSq() > 1e-9) v.setLength(r); v.add(q); P.setXYZ(i, v.x, v.y, v.z); }
	g.computeVertexNormals(); return g;
}
function backpack(col) {
	BAG ||= { sack: rounded(.29, .4, .13, .05), pocket: rounded(.22, .17, .05, .022), loop: new THREE.TorusGeometry(.03, .006, 6, 14, Math.PI) };
	const g = new THREE.Group(), m = cloth(col), a = new THREE.Mesh(BAG.sack, m), b = new THREE.Mesh(BAG.pocket, m), c = new THREE.Mesh(BAG.loop, m);
	a.position.set(0, -.04, -.075); b.position.set(0, -.13, -.15); c.position.set(0, .155, -.06); g.add(a, b, c); a.castShadow = true; g.matrixAutoUpdate = false; return g;
}
function scarf(col) {
	if (!SCARF) {
		const g = new THREE.TorusGeometry(1, .3, 10, 28).rotateX(Math.PI / 2), P = g.attributes.position; // two loose turns: the ring is lumpy, lower in front
		for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getX(i), P.getZ(i)); P.setY(i, P.getY(i) * (1.25 + .2 * Math.sin(a * 5)) - .22 * Math.cos(a)); } g.computeVertexNormals(); SCARF = { ring: g, end: rounded(.075, .26, .022, .01) };
	}
	const g = new THREE.Group(), m = cloth(col), a = new THREE.Mesh(SCARF.ring, m), b = new THREE.Mesh(SCARF.end, m); a.scale.set(.066, .062, .072); b.position.set(.03, -.155, .088); b.rotation.set(-.12, 0, .06); g.add(a, b); return g;
}
export const strip = R => { undo(R); R.worn?.removeFromParent(); R.worn = null; };
const undo = R => { for (const o of R.extra || []) o.removeFromParent(); R.extra = null; };

// a body has just been given to a person (assets.js); it may have belonged to somebody else before
export function apply(h, name, seed, light) {
	const u = h.userData, R = u.rig, look = u.look || {}; undo(R);
	const plain = !look.town; if (plain && !R.styled) return; // soldiers, gangs, champions ... keep the body as it was made
	R.styled = !plain; const k0 = h.scale.x, r = k => rnd(seed, k), old = bald(name) || /Male_Adult_05$/.test(name), f = k => Math.round(bell(seed, k) * 9) / 10;
	CU.shape(h, plain ? {} : { fat: Math.max(-.7, bell(seed, 70) * .8 + (old ? .15 : 0)), belly: Math.max(0, bell(seed, 71)) * (old ? .9 : .5), chest: f(72) * .6, legs: f(73) * .5, head: f(74) * .5, face: f(75), jaw: f(76) * .8, cheek: f(77) * .8, nose: f(78) * .7, noseup: f(79) * .7, eyes: f(80) * .35, brow: f(81), mouth: f(82) * .7 });
	h.scale.setScalar(k0); // how tall they are belongs to the person, not to the body (sizeOf)
	// the finer body near the camera is made from the whole one, so what a hat cut off comes back first
	R.av.traverse(o => { if (o.userData.lo) { o.geometry = o.userData.lo; delete o.userData.lo; } }); R.fine = undefined;
	const D = plain ? { worn: {} } : outfit(name, look, seed, light); CU.dress(h, D.worn);
	R.av.traverse(o => { if (o.userData.full && o.userData.full === o.geometry) delete o.userData.full; });
	if (D.scarf) { const q = CU.restOf(R.src), n = q.at('Neck'), g = scarf(D.scarf), box = new THREE.Group(), b = CU.bones(R).Neck; g.position.set(q.head.x, n.y + (q.head.y - n.y) * .35, n.z + (q.head.z - n.z) * .35); if (q.fwd < 0) g.rotation.y = Math.PI; box.add(g); box.matrixAutoUpdate = false; box.matrix.copy(q.inv.Neck); b.add(box); (R.extra ||= []).push(box); }
	if (D.bag) { const g = backpack(D.bag); wearOnBack(h, g); (R.extra ||= []).push(g); }
}
// how tall somebody is, set on the whole model, so the simple stand-in is as tall: about 1.55 to 1.88 m
export const sizeOf = seed => 1 + bell(seed, 90) * .065;
