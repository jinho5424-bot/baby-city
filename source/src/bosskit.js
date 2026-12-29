// Shapes and pictures of the raid: the first boss 철옹, a walking iron fortress of our own design (battlements, a keep that turns, four legs that
// stand on the four streets of a crossing), its flying guards 서슬, and what their attacks look like. Built when a raid starts, freed after it.
import * as THREE from 'three';
import { shapes } from './models.js';

export const { Parts, box, cyl } = shapes, rbox = (w, h, d, r) => shapes.rbox(w, h, d, r, 1); const V3 = THREE.Vector3, HALF = Math.PI / 2, TAU = Math.PI * 2, R = Math.random;
export const sph = (r, w = 16, h = 10) => new THREE.SphereGeometry(r, w, h);
export const tor = (r, t, a = 6, b = 24) => new THREE.TorusGeometry(r, t, a, b);
const KNEE = [10.4, 17.6], FOOT = 11.6, HULL_Y = 16.2; // knee: how far out, how high; foot: how far out

export function materials(o = {}) { // o: other colours for iron, rust, brass, fire
	const std = o => new THREE.MeshStandardMaterial(o), glow = (r, g, b) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });
	return { iron: std({ color: o.iron ?? 0x3a3e45, metalness: .72, roughness: .5 }), dark: std({ color: 0x17181b, metalness: .5, roughness: .62 }), rust: std({ color: o.rust ?? 0x6a3020, metalness: .4, roughness: .66 }), brass: std({ color: o.brass ?? 0xa8792c, metalness: .95, roughness: .34 }), fire: glow(...(o.fire || [3.2, .95, .18])), weak: glow(.45, 2.6, 3.2), off: std({ color: 0x0c0d0f, metalness: .3, roughness: .9 }) };
}
export function meshes(parts, M, shadow = true) { const g = new THREE.Group(), geo = parts.build(); for (const k in geo) { const m = new THREE.Mesh(geo[k], M[k]); m.castShadow = shadow && k !== 'fire' && k !== 'weak'; m.receiveShadow = m.castShadow; m.userData.k = k; g.add(m); } return g; }

// ---------------------------------------------------------------- 철옹
function legParts() { // from the hip (0, 0, 0) outwards along +z; the ground lies 14.4 below
	const p = new Parts(), kz = KNEE[0] - 4.6, ky = KNEE[1] - 14.4, fz = FOOT - 4.6, beam = (k, a, b, w, d) => { const v = new V3(0, b[1] - a[1], b[2] - a[2]), l = v.length(); p.add(k, rbox(w, l, d, .14), [a[0], (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [Math.atan2(v.z, v.y), 0, 0]); };
	p.add('dark', cyl(1.5, 1.5, 3, 20), [0, 0, 0], [0, 0, HALF]); p.add('brass', cyl(.8, .8, 3.3, 16), [0, 0, 0], [0, 0, HALF]);
	beam('iron', [0, 0, 0], [0, ky, kz], 1.9, 1.7); for (const s of [-1, 1]) { beam('rust', [s * 1.05, .3, .6], [s * 1.05, ky + .1, kz - .4], .3, 1.2); beam('brass', [s * .7, -1.2, .8], [s * .7, ky - 1.3, kz - .3], .24, .24); }
	p.add('dark', cyl(1.35, 1.35, 2.7, 20), [0, ky, kz], [0, 0, HALF]);
	const top = [0, ky, kz], foot = [0, -13.2, fz]; beam('iron', [0, ky - 1, kz + .1], [0, -6.4, fz - .4], 1.7, 1.9); beam('dark', [0, -5.6, fz - .4], foot, 1.05, 1.15);
	for (const s of [-1, 1]) { beam('rust', [s * .95, ky - 1.4, kz + .5], [s * .85, -5.6, fz + .3], .28, 1.5); beam('brass', [s * .62, -4, fz + .9], [s * .62, -12.6, fz + .9], .26, .26); }
	for (let i = 0; i < 3; i++) p.add('fire', box(.9, .16, .08), [0, -2.2 - i * .7, fz + .62], [.05, 0, 0]);
	p.add('dark', cyl(1.25, 1.7, 1, 16), [0, -13.3, fz]); for (let i = 0; i < 4; i++) { const a = i * HALF + HALF / 2; p.add('iron', rbox(1.1, .8, 2.3, .16), [Math.sin(a) * 1.5, -13.98, fz + Math.cos(a) * 1.5], [0, a, 0]); p.add('rust', rbox(.8, .34, .9, .08), [Math.sin(a) * 2.2, -13.5, fz + Math.cos(a) * 2.2], [.3, a, 0]); }
	for (const a of [0, 1, 2]) p.add('brass', tor(1.34, .1), [0, top[1], top[2]], [0, HALF, a * .9], [1, 1, 1 + a * .2]);
	return p;
}
function hullParts() { // the middle of the hull is the origin
	const p = new Parts(), O = Math.PI / 8;
	p.add('dark', cyl(4.6, 2.6, 2.2, 8), [0, -3.4, 0], [0, O, 0]); p.add('iron', cyl(6.6, 4.8, 1.6, 8), [0, -1.6, 0], [0, O, 0]); p.add('iron', cyl(6.4, 6.9, 3.4, 8), [0, .9, 0], [0, O, 0]); p.add('rust', cyl(7.05, 7.05, .5, 8), [0, -.75, 0], [0, O, 0]); p.add('brass', cyl(6.62, 6.62, .2, 8), [0, 2.5, 0], [0, O, 0]);
	p.add('iron', cyl(6.9, 6.5, .7, 8), [0, 2.95, 0], [0, O, 0]); p.add('dark', cyl(5.9, 5.9, .2, 8), [0, 3.36, 0], [0, O, 0]);
	for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, s = Math.sin(a), k = Math.cos(a), r = 6.05; // each side: battlements, a shield, slits of light
		for (const t of [-1.75, 0, 1.75]) p.add('iron', rbox(1.05, 1.3, .7, .08), [s * r + k * t, 3.85, k * r - s * t], [0, a, 0]);
		if (i) { p.add('rust', rbox(3.1, 2.3, .3, .1), [s * 6.32, .95, k * 6.32], [-.14, a, 0]); p.add('fire', box(2, .16, .1), [s * 6.52, 1.35, k * 6.52], [-.14, a, 0]); p.add('fire', box(1.2, .1, .1), [s * 6.58, .75, k * 6.58], [-.14, a, 0]); }
		for (const t of [-2.1, 2.1]) p.add('brass', sph(.13, 8, 6), [s * 6.75 + k * t, -.75, k * 6.75 - s * t]);
	}
	for (const s of [-1, 1]) { p.add('dark', cyl(.55, .7, 4.4, 14), [s * 2.2, 4.6, -4.6], [-.35, 0, 0]); p.add('brass', tor(.6, .1), [s * 2.2, 6.7, -5.35], [HALF - .35, 0, 0]); p.add('fire', cyl(.42, .42, .1, 14), [s * 2.2, 6.62, -5.34], [-.35, 0, 0]); } // chimneys
	p.add('dark', rbox(4.4, 1.5, 2, .12), [0, 4.1, -3.3]); for (let i = 0; i < 8; i++) p.add('fire', cyl(.2, .2, .06, 10), [-1.65 + (i % 4) * 1.1, 4.9, -3.8 + (i >> 2) * .9]); // missile rack
	// the gate in front, behind which the core sits: a round recess with a frame
	p.add('dark', cyl(2.5, 2.5, .5, 28), [0, .3, 5.7], [HALF, 0, 0]); p.add('brass', tor(2.5, .22, 10, 36), [0, .3, 6.6]); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; p.add('iron', rbox(.5, .9, .5, .08), [Math.sin(a) * 2.85, .3 + Math.cos(a) * 2.85, 6.5], [0, 0, -a]); }
	return p;
}
function keepParts() { // the tower that turns; its one wide eye looks along +z
	const p = new Parts(), O = Math.PI / 6;
	p.add('dark', cyl(3.3, 3.6, .6, 24), [0, .2, 0]); p.add('iron', cyl(2.5, 3.1, 2.8, 6), [0, 1.8, 0], [0, O, 0]); p.add('rust', cyl(3, 2.7, .5, 6), [0, 3.4, 0], [0, O, 0]); p.add('iron', cyl(1.2, 2.7, 1.5, 6), [0, 4.35, 0], [0, O, 0]); p.add('brass', cyl(.12, .3, 2.6, 10), [0, 6.2, 0]); p.add('brass', sph(.32, 12, 10), [0, 7.5, 0]);
	for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + O; p.add('iron', rbox(.8, .8, .5, .06), [Math.sin(a) * 2.6, 3.95, Math.cos(a) * 2.6], [0, a, 0]); }
	p.add('dark', rbox(3.6, 1.1, .8, .16), [0, 2.1, 2.45]); p.add('brass', rbox(3.8, .18, .9, .06), [0, 2.72, 2.5]); p.add('brass', rbox(3.8, .18, .9, .06), [0, 1.48, 2.5]); p.add('rust', rbox(4.2, .4, 1.2, .1), [0, 3, 2.4], [.24, 0, 0]);
	return p;
}
function cannonParts() { // twin barrels along +z, hung at a trunnion
	const p = new Parts(); p.add('dark', cyl(1.05, 1.05, 2.3, 18), [0, 0, 0], [0, 0, HALF]); p.add('iron', rbox(2, 1.8, 2.8, .2), [0, 0, .5]); p.add('rust', rbox(2.2, .3, 2.6, .1), [0, 1.0, .5]);
	for (const s of [-.5, .5]) { p.add('dark', cyl(.36, .42, 5.6, 16), [s, 0, 4.4], [HALF, 0, 0]); for (const z of [2.4, 4, 5.6]) p.add('brass', cyl(.47, .47, .22, 16), [s, 0, z], [HALF, 0, 0]); p.add('iron', cyl(.56, .5, .9, 16), [s, 0, 7], [HALF, 0, 0]); p.add('fire', cyl(.26, .26, .05, 14), [s, 0, 7.46], [HALF, 0, 0]); }
	return p;
}
function makeFort() {
	const M = materials(), g = new THREE.Group(), hull = new THREE.Group(), keep = new THREE.Group(), legs = [], guns = [], nodes = [], lp = legParts().build(); g.userData.skip = true;
	for (let i = 0; i < 4; i++) { const a = i * HALF, L = new THREE.Group(), hold = new THREE.Group(); hold.rotation.y = a; L.position.set(0, 14.4, 4.6); for (const k in lp) { const m = new THREE.Mesh(lp[k], M[k]); m.castShadow = m.receiveShadow = k !== 'fire'; L.add(m); } hold.add(L); g.add(hold); legs.push(L); }
	hull.position.y = HULL_Y; hull.add(meshes(hullParts(), M)); keep.position.y = 3.3; keep.add(meshes(keepParts(), M)); hull.add(keep); g.add(hull);
	const eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .8, .12), toneMapped: false }), eye = new THREE.Mesh(rbox(3, .5, .3, .12), eyeM); eye.position.set(0, 2.1, 2.86); keep.add(eye);
	const cg = cannonParts(); for (const s of [-1, 1]) { const q = meshes(cg, M); q.position.set(s * 5.1, 4.6, 1.4); hull.add(q); guns.push(q); }
	// weak points: on every knee a drive core in a cage; and the big one behind the gate
	const nodeG = sph(1, 20, 16), cage = new Parts(); for (let i = 0; i < 3; i++) cage.add('brass', tor(1.32, .1), [0, 0, 0], [0, i * Math.PI / 3, 0]); cage.add('brass', tor(1.32, .1), [0, 0, 0], [HALF, 0, 0]); const cageG = cage.build().brass;
	for (let i = 0; i < 4; i++) { const n = new THREE.Group(), m = new THREE.Mesh(nodeG, M.weak), k = new THREE.Mesh(cageG, M.brass), a = i * HALF; n.position.set(Math.sin(a) * (KNEE[0] + .5), KNEE[1] + 1.7, Math.cos(a) * (KNEE[0] + .5)); n.add(m, k); n.core = m; g.add(n); nodes.push(n); }
	const core = new THREE.Mesh(sph(1.75, 22, 16), M.weak), doors = []; core.position.set(0, .3, 5.2); hull.add(core);
	const dg = new Parts(); { const h = new THREE.CylinderGeometry(2.42, 2.42, .34, 28, 1, false, 0, Math.PI); dg.add('iron', h, [0, 0, 0], [HALF, 0, 0]); for (const y of [-1.3, 0, 1.3]) dg.add('rust', rbox(1.7, .5, .24, .08), [.95, y, .2]); dg.add('dark', box(.16, 4.8, .4), [.05, 0, 0]); }
	for (const s of [1, -1]) { const d = meshes(dg, M); d.scale.x = s; for (const m of d.children) if (s < 0) { m.material = m.material.clone(); m.material.side = THREE.DoubleSide; } d.position.set(0, .3, 6.75); hull.add(d); doors.push(d); }
	return {
		gate: 0, g, hull, keep, legs, guns, nodes, core, doors, eye, M,
		coreAt: v => core.getWorldPosition(v), eyeAt: v => eye.getWorldPosition(v), nodeAt: (i, v) => nodes[i].getWorldPosition(v), muzzle: (i, v) => guns[i].localToWorld(v.set(0, 0, 7.6)), rack: v => hull.localToWorld(v.set((R() - .5) * 3.4, 5.2, -3.4)),
		setNode(i, on) { nodes[i].core.material = on ? M.weak : M.off; nodes[i].core.scale.setScalar(on ? 1 : .82); },
		free() { g.removeFromParent(); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } }); },
	};
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v, smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export { clamp, smooth, wrap };
export const turn = (v, to, step) => v + clamp(wrap(to - v), -step, step);
export const FORT = {
	id: 'fort', name: '철옹', suit: 'fort', node: '구동핵', hint: '무릎에서 빛나는 구동핵 4개를 부수세요', bodyR: 7.6, nodeR: 1.9, coreR: 2.5, lands: true, leaps: true, make: makeFort,
	pos: (R, v) => v.set(R.px ?? R.x, (R.g || 0) + HULL_Y + R.y, R.pz ?? R.z),
	balls(R, M, f) { const x = R.px ?? R.x, z = R.pz ?? R.z, g = (R.g || 0) + R.y; f(x, HULL_Y + g, z, 6.8); for (let i = 0; i < 4; i++) for (const y of [2, 5, 8, 11, 14]) f(x + Math.sin(i * HALF) * 11, y + g, z + Math.cos(i * HALF) * 11, 1.5); },
	show(M, R, dt, A) {
		const gy = A.groundY(R.x, R.z), dead = R.st === 'dying', open = R.open > 0 && R.st === 'fight'; M.g.position.set(R.px, gy + R.y - (dead ? smooth(3.6, 6, R.t) * 22 : 0), R.pz); M.g.rotation.z = dead ? smooth(1, 4.2, R.t) * .16 : 0;
		M.hull.position.y = HULL_Y - M.sag * 1.7 + Math.sin(A.time * 1.3) * .12; const q = R.to && A.posOf(R.to) || A.at(), a = Math.atan2(q.x - R.px, q.z - R.pz), h = M.hull; if (!dead) { h.rotation.y = turn(h.rotation.y, a, (open ? .25 : .7) * dt); M.keep.rotation.y = turn(M.keep.rotation.y, wrap(a - h.rotation.y), 1.6 * dt); }
		const el = Math.atan2(q.y + 1 - (gy + HULL_Y + 4.6), Math.max(8, A.flat(q, R))); for (const g of M.guns) { g.rotation.x += (clamp(-el, -1.1, .5) - g.rotation.x) * (1 - Math.exp(-3 * dt)); g.position.z = 1.4 - R.kick; }
		M.doors.forEach((d, i) => { d.position.x = (i ? -1 : 1) * M.gate * 2.3; d.position.z = 6.75 + M.gate * .1; });
	},
	pick(A, { up, far }) { const L = up < 7 ? ['sv', 'sv', 'rk'] : ['rk', 'rk', 'rk']; if (far < 42 && up < 4) L.push('st', 'st'); if (A.R.ph >= 2) L.push('bm', up > 7 ? 'bm' : 'sv'); return L; },
	cast: (A, k) => k === 'st' ? { k, i: R() * 4 | 0, cd: .6 } : null,
	run(A, o) { // it stamps: a wave runs over the ground, to be jumped over
		if (o.k !== 'st') return false; const B = A.R, i = clamp(o.i | 0, 0, 3), a = i * HALF, p = new V3(B.x + Math.sin(a) * FOOT, 0, B.z + Math.cos(a) * FOOT); p.y = A.groundY(p.x, p.z); A.fx?.warn(p, 5, 1.15); if (A.near() && A.flat(A.at(), p) < 60) A.c.tell('raidst', ['발을 들었어요. 뛰어요!', '충격파가 와요. 위로!']); let down = false, hit = false;
		A.act({ tick() { const L = A.M?.legs?.[i]; if (this.t < 1.15) { if (L) L.rotation.x = -.34 * smooth(0, .8, this.t) * (1 - smooth(1.02, 1.15, this.t)); return false; } if (!down) { down = true; if (L) L.rotation.x = 0; A.fx?.wave(p, 44, 1.35); A.boomGround(p, 5); if (A.flat(A.at(), p) < 5.5 && A.chest().y < p.y + 6) { hit = true; A.sting(A.DMG.stomp * 1.6, null, 2); } } const r = 44 * (this.t - 1.15) / 1.35, q = A.at(), l = A.flat(q, p); if (!hit && l < r && l > r - 9 && q.y - A.groundY(q.x, q.z) < .45) { hit = true; A.sting(A.DMG.stomp * (1 - .5 * l / 44), null, 1.8); } return this.t > 2.5; } }); return true;
	},
};

// ---------------------------------------------------------------- 서슬: an armoured lancer that hovers on a ring of fire, two blades for arms
export function makeGuardKit() {
	const M = materials(), p = new Parts();
	p.add('iron', rbox(.86, .8, .56, .12), [0, .35, 0]); p.add('rust', rbox(.62, .5, .2, .08), [0, .42, .27], [-.12, 0, 0]); p.add('dark', cyl(.24, .34, .5, 12), [0, -.25, 0]); p.add('iron', cyl(.36, .1, .95, 10), [0, -.8, 0]); p.add('brass', tor(.35, .04), [0, -.36, 0], [HALF, 0, 0]);
	p.add('iron', cyl(.17, .24, .42, 6), [0, .98, .02], [0, .52, 0]); p.add('rust', box(.07, .34, .42), [0, 1.2, -.04], [-.15, 0, 0]); p.add('fire', box(.3, .06, .06), [0, .98, .22]); for (const s of [-1, 1]) p.add('fire', box(.05, .3, .04), [s * .2, .44, .38], [-.12, 0, s * -.35]);
	for (const s of [-1, 1]) { p.add('iron', rbox(.42, .42, .56, .12), [s * .66, .66, 0], [0, 0, s * -.3]); p.add('dark', cyl(.09, .11, .62, 10), [s * .78, .28, .08], [-.25, 0, s * .12]); p.add('iron', rbox(.24, .5, .28, .06), [s * .84, -.06, .3], [-.9, 0, 0]); p.add('brass', box(.06, .16, 1.5), [s * .86, -.16, 1.05], [.06, 0, 0]); p.add('fire', box(.02, .05, 1.42), [s * .86, -.26, 1.08], [.06, 0, 0]); p.add('rust', rbox(.1, .9, .34, .04), [s * .5, .5, -.44], [.4, 0, s * -.5]); }
	p.add('dark', tor(.52, .09, 8, 24), [0, .3, -.42]); p.add('fire', tor(.52, .035, 6, 24), [0, .3, -.52]);
	const geo = p.build();
	return { make() { const g = new THREE.Group(); g.userData.skip = true; for (const k in geo) { const m = new THREE.Mesh(geo[k], M[k]); m.castShadow = k !== 'fire'; g.add(m); } g.scale.setScalar(1.5); return g; }, free() { for (const k in geo) geo[k].dispose(); for (const k in M) M[k].dispose(); } };
}

// ---------------------------------------------------------------- what the attacks look like
export function createRaidFx(scene, groundY, few) {
	const add = (r, g, b, o) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false, fog: false, forceSinglePass: true });
	const plain = (hex, o) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false });
	const G = { edge: new THREE.RingGeometry(.93, 1, 48).rotateX(-HALF), fill: new THREE.CircleGeometry(1, 40).rotateX(-HALF), wave: new THREE.CylinderGeometry(1, 1, 1, 56, 1, true).translate(0, .5, 0), beam: new THREE.CylinderGeometry(1, 1, 1, 14, 1, true).rotateX(HALF).translate(0, 0, .5), shell: sph(.55, 12, 9).scale(1, 1, 1.9), bolt: sph(.2, 8, 6).scale(1, 1, 5), mine: new THREE.IcosahedronGeometry(.75, 0), lane: new THREE.PlaneGeometry(1, 1).rotateX(-HALF).translate(0, 0, .5), rocket: new THREE.ConeGeometry(.3, 1.9, 10).rotateX(HALF) };
	const Ms = { edge: plain(0xff3a1c, .95), fill: plain(0xff2a10, .3), wave: add(2.4, .8, .2, .5), core: add(4, 2.6, 1.4, .95), glow: add(2.4, .55, .1, .4), aim: add(2.4, .2, .1, .7), shell: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 1.1, .3), toneMapped: false }) };
	const all = new Set(), mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.userData.skip = true; m.renderOrder = 3; scene.add(m); all.add(m); return m; }, off = m => { m.removeFromParent(); all.delete(m); };
	const rings = [], waves = [], Q = new THREE.Quaternion(), Z = new V3(0, 0, 1), d_ = new V3();
	return {
		// a circle on the ground that fills up: when it is full, it hits
		warn(p, r, time) { const a = mk(G.edge, Ms.edge), b = mk(G.fill, Ms.fill), y = Math.max(groundY(p.x, p.z), groundY(p.x + r * .7, p.z), groundY(p.x - r * .7, p.z), groundY(p.x, p.z + r * .7), groundY(p.x, p.z - r * .7)) + .1; a.position.set(p.x, y, p.z); b.position.copy(a.position); a.scale.setScalar(r); b.scale.setScalar(.01); rings.push({ a, b, r, t: 0, time }); },
		// a strip on the ground from a to b that fills up
		lane(a, b, w, time) { const y = Math.max(groundY(a.x, a.z), groundY(b.x, b.z), groundY((a.x + b.x) / 2, (a.z + b.z) / 2)) + .12, l = Math.hypot(b.x - a.x, b.z - a.z), m = mk(G.lane, Ms.fill), k = mk(G.lane, Ms.fill); for (const q of [m, k]) { q.position.set(a.x, y, a.z); q.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); q.scale.set(w, 1, l); } k.position.y += .02; rings.push({ a: m, b: k, lane: l, w, t: 0, time }); },
		wave(p, r1, time, h = 1.6) { const m = mk(G.wave, Ms.wave.clone()); m.position.copy(p); waves.push({ m, r1, t: 0, time, h }); },
		thing(kind) { return mk(G[kind], Ms.shell); }, off,
		aimLine() { return mk(G.beam, Ms.aim); }, beam() { return [mk(G.beam, Ms.core), mk(G.beam, Ms.glow)]; },
		lay(m, from, dir, len, w) { m.position.copy(from); m.quaternion.setFromUnitVectors(Z, dir); m.scale.set(w, w, len); },
		point(m, p, v) { m.position.copy(p); m.quaternion.copy(Q.setFromUnitVectors(Z, d_.copy(v).normalize())); },
		tick(dt) {
			for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.t += dt; const k = Math.min(1, q.t / q.time); if (q.lane) q.b.scale.set(q.w, 1, Math.max(.01, q.lane * k)); else q.b.scale.setScalar(Math.max(.01, q.r * k)); if (q.t >= q.time) { off(q.a); off(q.b); rings.splice(i, 1); } }
			for (let i = waves.length - 1; i >= 0; i--) { const q = waves[i]; q.t += dt; const k = q.t / q.time; if (k >= 1) { q.m.material.dispose(); off(q.m); waves.splice(i, 1); continue; } const r = Math.max(.1, q.r1 * k); q.m.scale.set(r, q.h * (1 - k * .5), r); q.m.material.opacity = .55 * (1 - k * k); }
		},
		free() { for (const m of [...all]) off(m); for (const q of waves) q.m.material.dispose(); rings.length = waves.length = 0; for (const k in G) G[k].dispose(); for (const k in Ms) Ms[k].dispose(); },
	};
}

// the games that do not run the boss let its body follow what the owner sent
export function follow(b, dt) { const q = b.net, t = Math.min(.5, (performance.now() - q.t) / 1000), e = 1 - Math.exp(-7 * dt); b.x += q.vx * dt; b.y += q.vy * dt; b.z += q.vz * dt; b.x += (q.x + q.vx * t - b.x) * e; b.y += (q.y + q.vy * t - b.y) * e; b.z += (q.z + q.vz * t - b.z) * e; b.yaw += wrap(q.yaw - b.yaw) * e; b.pitch += ((q.pitch || 0) - b.pitch) * e; }
