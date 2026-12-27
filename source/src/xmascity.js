// Christmas in town (December to January 6): the big tree in the park by the player's home, lights zigzagging over the streets, wreaths on
// the lamp posts, snowmen, snowball fights with whoever happens to walk by, and thirty presents hidden all over the map (S.xmas.gifts).
// Everything is drawn with a few instanced meshes per piece of town, so a phone does not notice. xmas.js holds it.
import * as THREE from 'three';
import { world, solidsNear, buildGrid, groundY, CURB, EDGES } from './world.js';
import { onStreet, ROAD } from './land.js';
import { WEAPONS } from './models.js';
import { mats, gift, join, tint, at, curve, hang, fluffy, cane } from './xmaskit.js';

const V3 = THREE.Vector3, UP = new V3(0, 1, 0), rnd = (n, k = 0) => { const x = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return x - Math.floor(x); }, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
export const TREE = { x: 158, z: 96, h: 17 }, PRESENTS = 30, EACH = 3000, ALL = 200000, FIGHT = 60, FIGHT_PRIZE = 10000;

// ---------------------------------------------------------------- shapes
// a fir: skirts of drooping branches, dark inside, lighter at the tips, with snow lying on top
export function firGeo(H = 14.5, R = 4.3, tiers = 17) {
	const pos = [], col = [], uv = [], idx = [], c = new THREE.Color(), white = new THREE.Color(.74, .8, .87), n = 108, rings = 5;
	for (let j = 0; j < tiers; j++) {
		const t = j / (tiers - 1), y = Math.pow(t, .92) * (H - 1.5), r = R * Math.pow(1 - t, .85) + .3, drop = .5 + r * .32, base = pos.length / 3;
		for (let q = 0; q <= rings; q++) for (let i = 0; i <= n; i++) {
			const u = q / rings, k = i % n, a = k / n * Math.PI * 2 + j * .7, big = Math.abs((k / 6 + rnd(j, 2)) % 1 - .5) * 2, arm = .74 + .2 * big + (k % 2 ? .07 : -.03) + (rnd(k + j * 91) - .5) * .1, rr = (.1 + u * arm) * r, sag = Math.pow(u, 1.5) * drop * (.92 + .16 * rnd(Math.floor(k / 6), j)) - big * .1 * u * r * .4 + (k % 2 ? .05 : 0) * u; // six points make one branch, its middle stands a little higher
			pos.push(Math.sin(a) * rr, y + 1.5 - sag, Math.cos(a) * rr); uv.push(k / n * 14, u * r * .8); const snow = u > .35 && big > .45 ? Math.max(0, rnd(Math.floor(k / 6), j + 5) * 1.7 - .95) * u : 0; c.setRGB(.012 + .035 * u * u, .05 + .11 * u * u, .022 + .035 * u * u).lerp(white, Math.min(.85, snow)); col.push(c.r, c.g, c.b);
		}
		for (let q = 0; q < rings; q++) for (let i = 0; i < n; i++) { const a = base + q * (n + 1) + i, b = a + n + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
	}
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function needles() { // short strokes running outwards, light over dark: breaks the skirts up into needles
	const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, 256, 256); g.lineCap = 'round';
	for (let i = 0; i < 2600; i++) { const x = Math.random() * 256, y = Math.random() * 256, l = 9 + Math.random() * 15, v = 60 + i / 2600 * 150 + Math.random() * 45, s = (Math.random() - .5) * 11; g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 1 + Math.random() * 1.2; for (const dy of [0, -256]) { g.beginPath(); g.moveTo(x, y + dy); g.lineTo(x + s, y + dy + l); g.stroke(); } }
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.colorSpace = THREE.SRGBColorSpace; return t;
}
const edgeAt = (t, H, R) => [R * Math.pow(1 - t, .85) + .3, Math.pow(t, .92) * (H - 1.5) + 1.5]; // radius and height of the outline, t 0..1 from the bottom
export function treeParts(H = 14.5, R = 4.3) {
	const balls = [], lights = [[], [], []], cols = ['#c4161e', '#d9a72e', '#1f5fb0', '#c9ccd2', '#8a1f7a'];
	for (let i = 0; i < 130; i++) { const t = Math.pow(rnd(i, 3), 1.25) * .93, [r, y] = edgeAt(t, H, R), a = i * 2.39996, k = r * (.9 + rnd(i, 4) * .06); balls.push(tint(new THREE.SphereGeometry(.1 + rnd(i, 5) * .1, 12, 8).translate(Math.sin(a) * k, y - (.5 + r * .3) * .82, Math.cos(a) * k), cols[i % 5])); }
	for (let i = 0; i < 420; i++) { const t = Math.pow(i / 420, 1.12) * .97, [r, y] = edgeAt(t, H, R), a = i / 420 * Math.PI * 2 * 11, k = r * .97; lights[i % 3].push(tint(new THREE.OctahedronGeometry(.08, 0).translate(Math.sin(a) * k, y - (.5 + r * .3) * .8 + Math.sin(i * 1.7) * .1, Math.cos(a) * k), i % 3 === 0 ? 0xffd27a : i % 3 === 1 ? 0xff5a4a : 0x7ab8ff, 2.4)); }
	const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5, r = i % 2 ? .38 : .95; i ? s.lineTo(Math.sin(a) * r, Math.cos(a) * r) : s.moveTo(0, r); } s.closePath();
	return { fir: firGeo(H, R), balls: join(balls), lights: lights.map(join), star: tint(new THREE.ExtrudeGeometry(s, { depth: .16, bevelEnabled: true, bevelThickness: .1, bevelSize: .06, bevelSegments: 2 }).translate(0, 0, -.08), 0xffc84a, 1.7) };
}
export function snowmanParts() { // about 1.75 m tall, looks along +z
	const snow = '#eef3f8', body = [[.46, .4], [.34, 1.0], [.235, 1.46]].map(([r, y], i) => tint(at(new THREE.SphereGeometry(r, 22, 16), 0, y, 0, 0, 0, 0, [1, .93, 1]), snow, 1 - i * .01)), bits = [];
	const coal = (x, y, z, r = .024) => bits.push(tint(at(new THREE.DodecahedronGeometry(r, 0), x, y, z), '#15161a')); coal(-.085, 1.53, .205, .028); coal(.085, 1.53, .205, .028); for (let i = -2; i <= 2; i++) coal(i * .04, 1.385 - .018 * (2 - Math.abs(i)) + .012, .212, .014); for (let i = 0; i < 3; i++) coal(0, 1.17 - i * .13, .315 + (i === 1 ? .012 : 0));
	bits.push(tint(at(new THREE.ConeGeometry(.034, .24, 10), 0, 1.465, .32, Math.PI / 2), '#e8731a')); bits.push(tint(at(new THREE.TorusGeometry(.215, .052, 10, 28), 0, 1.265, 0, Math.PI / 2, 0, 0, [1, 1, 1.1]), '#b8141c'), tint(at(new THREE.BoxGeometry(.11, .42, .04), .13, 1.06, .3, -.12, .3, .1), '#b8141c'));
	bits.push(tint(at(new THREE.CylinderGeometry(.3, .3, .03, 24), 0, 1.655, 0, .06), '#1b1c20'), tint(at(new THREE.CylinderGeometry(.2, .19, .28, 24), 0, 1.79, .008, .06), '#1b1c20'), tint(at(new THREE.CylinderGeometry(.203, .197, .06, 24), 0, 1.69, 0, .06), '#b8141c'));
	for (const s of [-1, 1]) for (const p of [[[s * .3, 1.08, 0], [s * .55, 1.25, .04], [s * .8, 1.38, .02]], [[s * .66, 1.31, .03], [s * .72, 1.44, .06]], [[s * .66, 1.31, .03], [s * .8, 1.27, .1]]]) bits.push(tint(curve(p, .014, 6, 5), '#4a3220')); return { body: join(body), bits: join(bits) };
}
export function wreathParts() { // hangs in front of a post, looks along +z
	const g = tint(fluffy(new THREE.TorusGeometry(.4, .11, 6, 20), .045), '#14562c'), red = [tint(at(new THREE.TorusGeometry(.1, .032, 4, 9), -.1, -.4, .1, 0, 0, .5, [1.3, .8, 1]), '#c4161e'), tint(at(new THREE.TorusGeometry(.1, .032, 4, 9), .1, -.4, .1, 0, 0, -.5, [1.3, .8, 1]), '#c4161e'), tint(at(new THREE.BoxGeometry(.055, .34, .02), -.07, -.6, .1, 0, 0, -.25), '#c4161e'), tint(at(new THREE.BoxGeometry(.055, .34, .02), .07, -.6, .1, 0, 0, .25), '#c4161e')], b = []; for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .3; b.push(tint(at(new THREE.OctahedronGeometry(.045, 0), Math.sin(a) * .4, Math.cos(a) * .4, .13), i % 2 ? 0xffc86a : 0xff4a3a, 2.2)); }
	return { green: join([g, ...red]), glow: join(b) };
}
const LEN = 15; // a string of lights, made this long and stretched a little to fit
export function stringParts() { const f = hang([0, 0, 0], [LEN, 0, 0], .62), b = []; for (let i = 0; i < 17; i++) { const p = f((i + .5) / 17); b.push(tint(at(new THREE.OctahedronGeometry(.115, 0), p[0], p[1] - .09, 0), [0xffc86a, 0xff4a3a, 0xffc86a, 0x4aff7a, 0xffc86a, 0x5aa8ff][i % 6], 2.2)); } return { wire: tint(curve(Array.from({ length: 7 }, (_, i) => f(i / 6)), .012, 12, 3), '#101a12'), glow: join(b) }; }

// c: what xmas.js has, and npcs, ai(): the brains (ai.js), hold(type): a weapon into the hand, blocked(): why nothing can start now
export function createXmasCity(c, paper) {
	const { S, scene, camera } = c, X = () => (S.xmas ||= {}), M = mats(), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), a3 = new V3(), b3 = new V3(), one = new V3(1, 1, 1), NONE = new THREE.Matrix4().makeScale(0, 0, 0), chunks = [], mesh = (g, m, shadow = true) => { const o = new THREE.Mesh(g, m); o.castShadow = shadow; o.receiveShadow = shadow; scene.add(o); return o; };
	// bulbs are drawn as they are, so by day they are turned down
	const glow = M.glow, twinkle = [0, 1, 2].map(() => glow.clone());
	const free = (x, z, r) => !solidsNear(x, z, r + 1).some(s => x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r), solid = (x, z, r, h) => { const s = { x0: x - r, z0: z - r, x1: x + r, z1: z + r, h, kind: 'prop', box: true }; world.solids.push(s); return s; };

	// ---------------------------------------------------------------- the tree, standing on the park's fountain
	const T = treeParts(TREE.h - 2.5), ty = CURB + 1.1; {
		const put = (o, y = ty) => { o.position.set(TREE.x, y, TREE.z); o.updateMatrixWorld(); return o; }, firM = M.matt.clone(); firM.side = THREE.DoubleSide; firM.map = needles(); firM.color.setScalar(1.7); put(mesh(T.fir, firM)); put(mesh(T.balls, M.shine, false)); T.lights.forEach((g, i) => put(mesh(g, twinkle[i], false)));
		put(mesh(join([tint(new THREE.CylinderGeometry(3.45, 3.6, 1.0, 40).translate(0, .5, 0), '#7a1418'), tint(new THREE.TorusGeometry(3.45, .13, 10, 48).rotateX(Math.PI / 2).translate(0, 1, 0), '#d9a72e'), tint(new THREE.CylinderGeometry(3.4, 3.4, .04, 40).translate(0, 1.0, 0), '#e9eff5'), tint(new THREE.CylinderGeometry(.34, .42, 3, 14).translate(0, 2.2, 0), '#3a2416')]), M.paint), CURB);
		const gifts = [[], []], cs = [['#0f6b34', '#f2c14a'], ['#b8141c', '#f4f1ec'], ['#1f4fa8', '#e9e4da'], ['#c99a2a', '#b8141c'], ['#5a2a8a', '#f2c14a']]; for (let i = 0; i < 18; i++) { const a = i / 18 * 6.283, G = gift(.5 + rnd(i, 1) * .5, .6 + rnd(i, 2) * .7), r = i % 3 ? 2.7 : 4.2; for (const [k, g] of [G.box, G.ribbon].entries()) gifts[0].push(tint(g, cs[i % 5][k]).rotateY(a * 3).translate(Math.sin(a) * r, i % 3 ? 1.02 : 0, Math.cos(a) * r)); }
		for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .26; gifts[1].push(cane(1.7, .075, .33).rotateY(a).translate(Math.sin(a) * 4.7, 0, Math.cos(a) * 4.7)); } put(mesh(join(gifts[0]), M.paint), CURB); put(mesh(join(gifts[1]), M.cane), CURB);
		T.top = put(mesh(T.star, glow, false), ty + TREE.h - 2.5 + .75); solid(TREE.x, TREE.z, 3.5, 1); solid(TREE.x, TREE.z, 1.5, 9); for (const [x, z] of [[-6, -5], [6, -5], [-6, 5], [6, 5]]) world.lamps.push(new V3(TREE.x + x, 6, TREE.z + z));
	}

	// ---------------------------------------------------------------- lights over the streets, wreaths on the posts
	const posts = [], lines = new Map(); for (const l of world.lamps) {
		const s = l.y > 5 && l.x < 5000 && onStreet(l.x, l.z), d = s ? Math.hypot(l.x - s.x, l.z - s.z) : 0; if (d < 3 || d > 5.2) continue; // the heads hang 4.25 m from the middle of the road
		const h = s.e.h, side = Math.sign(h ? l.z - s.z : l.x - s.x), t = h ? l.x : l.z, id = (h ? 'h' + s.e.z0 : 'v' + s.e.x0), p = { l, h, side, t, x: h ? l.x : s.x + side * (ROAD + .7), z: h ? s.z + side * (ROAD + .7) : l.z }; posts.push(p); (lines.get(id) || lines.set(id, []).get(id)).push(p);
	}
	const strings = []; for (const L of lines.values()) { L.sort((a, b) => a.t - b.t); for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], d = Math.hypot(a.l.x - b.l.x, a.l.z - b.l.z); if (a.side !== b.side && d > 10 && d < 21) strings.push([a, b, d]); } }
	const W = wreathParts(), Q = stringParts(), CELL = 180, cells = new Map(), cellOf = (x, z) => { const k = Math.floor(x / CELL) + ',' + Math.floor(z / CELL); let o = cells.get(k); if (!o) cells.set(k, o = { x: (Math.floor(x / CELL) + .5) * CELL, z: (Math.floor(z / CELL) + .5) * CELL, posts: [], strings: [] }); return o; };
	posts.forEach((p, i) => { if (i % 2) cellOf(p.x, p.z).posts.push(p); }); for (const s of strings) cellOf((s[0].x + s[1].x) / 2, (s[0].z + s[1].z) / 2).strings.push(s);
	for (const k of cells.values()) {
		const many = (geo, mat, list, f) => { if (!list.length) return null; const I = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((p, i) => I.setMatrixAt(i, f(p))); I.computeBoundingSphere(); I.userData.skip = mat === glow; I.matrixAutoUpdate = false; I.visible = false; scene.add(I); return I; };
		const wreath = p => m4.compose(a3.set(p.x - (p.h ? 0 : p.side * .16), groundY(p.x, p.z) + 3.5, p.z - (p.h ? p.side * .16 : 0)), q4.setFromAxisAngle(UP, p.h ? (p.side > 0 ? Math.PI : 0) : -p.side * Math.PI / 2), one), string = ([a, b, d]) => { b3.set(b.l.x - a.l.x, b.l.y - a.l.y, b.l.z - a.l.z).normalize(); return m4.compose(a3.set(a.l.x, a.l.y + .1, a.l.z), q4.setFromAxisAngle(UP, Math.atan2(-b3.z, b3.x)), new V3(d / LEN, 1, 1)); };
		k.all = [many(W.green, M.matt, k.posts, wreath), many(W.glow, glow, k.posts, wreath), many(Q.wire, M.matt, k.strings, string), many(Q.glow, glow, k.strings, string)]; k.down = 0; k.fix = () => { // a post that was knocked over takes its lights along
			const n = k.posts.reduce((s, p) => s + (p.l.off ? 1 : 0), 0) + k.strings.reduce((s, [a, b]) => s + (a.l.off || b.l.off ? 1 : 0), 0); if (n === k.down) return; k.down = n; for (const I of k.all.slice(0, 2)) if (I) { k.posts.forEach((p, i) => I.setMatrixAt(i, p.l.off ? NONE : wreath(p))); I.instanceMatrix.needsUpdate = true; } for (const I of k.all.slice(2)) if (I) { k.strings.forEach((p, i) => I.setMatrixAt(i, p[0].l.off || p[1].l.off ? NONE : string(p))); I.instanceMatrix.needsUpdate = true; }
		}; chunks.push(k);
	}

	// ---------------------------------------------------------------- snowmen: one in most gardens and parks, looking at the street
	const men = []; for (const [i, L] of world.lots.entries()) {
		if (!['park', 'woods', 'home', 'homes', 'plaza', 'church', 'school', 'pitch', 'farm', 'hospital'].includes(L.special) || L.special === 'homes' && i % 2) continue;
		for (let k = 0; k < 14; k++) { const x = L.x0 + 2.5 + rnd(i, k) * (L.x1 - L.x0 - 5), z = k % 2 ? L.z1 - 2.2 - rnd(i, k + 40) * 3 : L.z0 + 2.2 + rnd(i, k + 40) * 3; if (Math.hypot(x - TREE.x, z - TREE.z) < 8 || !free(x, z, 1)) continue; men.push({ x, z, a: (k % 2 ? 0 : Math.PI) + (rnd(i, k + 9) - .5), s: .85 + rnd(i, 7) * .35, t: 0 }); break; }
	}
	for (const [x, z, a] of [[TREE.x - 6.5, TREE.z + 13, .2], [TREE.x + 7, TREE.z + 13.5, -.3]]) if (free(x, z, .8)) men.push({ x, z, a, s: 1.15, t: 0 });
	const P = snowmanParts(), manM = [new THREE.InstancedMesh(P.body, M.matt, men.length), new THREE.InstancedMesh(P.bits, M.matt, men.length)]; for (const I of manM) { I.castShadow = I.receiveShadow = true; I.frustumCulled = false; scene.add(I); }
	const drawMen = () => { let n = 0; for (const o of men) if (Math.hypot(o.x - camera.position.x, o.z - camera.position.z) < 150) { m4.compose(a3.set(o.x, groundY(o.x, o.z) + .01, o.z), q4.setFromAxisAngle(UP, o.a), b3.setScalar(o.s * (o.t > 0 ? Math.max(0, 1 - o.t) : 1))); for (const I of manM) I.setMatrixAt(n, m4); n++; } for (const I of manM) { I.count = n; I.instanceMatrix.needsUpdate = true; } }; // only the ones close by
	for (const o of men) o.solid = solid(o.x, o.z, .34 * o.s, 1.6 * o.s);

	// ---------------------------------------------------------------- thirty presents: behind houses, in parks, on far pavements. The places are the same for everybody
	const spots = []; {
		const lots = world.lots.filter(L => L.x1 - L.x0 > 20), far = EDGES.filter(e => e.z1 < 2010 && (e.x0 > 700 || e.z0 > 740) && Math.hypot(e.x1 - e.x0, e.z1 - e.z0) > 60);
		for (let i = 0; spots.length < 20 && i < lots.length; i++) { const L = lots[(i * 37 + 11) % lots.length]; for (let k = 0; k < 10; k++) { const x = rnd(i, k + 60) < .5 ? L.x0 + 1.4 + rnd(i, k) * 4 : L.x1 - 1.4 - rnd(i, k) * 4, z = L.z0 + 1.4 + rnd(i, k + 20) * (L.z1 - L.z0 - 2.8); if (free(x, z, .6) && !spots.some(q => Math.hypot(q.x - x, q.z - z) < 90)) { spots.push({ x, z }); break; } } }
		for (let i = 0; spots.length < PRESENTS && i < far.length * 3; i++) { const e = far[(i * 7 + 3) % far.length], t = .25 + rnd(i, 1) * .5, s = rnd(i, 2) < .5 ? -7.1 : 7.1, x = e.x0 + (e.x1 - e.x0) * t + (e.h ? 0 : s), z = e.z0 + (e.z1 - e.z0) * t + (e.h ? s : 0); if (free(x, z, .5) && groundY(x, z) < 3 && !spots.some(q => Math.hypot(q.x - x, q.z - z) < 90)) spots.push({ x, z }); }
	}
	const G = gift(.62, .9), giftM = [tint(G.box, 0xffffff), tint(G.ribbon, '#f6d27a')].map((g, i) => { const I = new THREE.InstancedMesh(g, i ? M.shine : M.paint, spots.length); I.castShadow = true; I.frustumCulled = false; scene.add(I); return I; }), got = i => X().gifts?.includes(i), count = () => X().gifts?.length || 0;
	const setGift = i => { const o = spots[i], y = groundY(o.x, o.z); m4.compose(a3.set(o.x, y + .02, o.z), q4.setFromAxisAngle(UP, i * 1.3), one); for (const I of giftM) { I.setMatrixAt(i, got(i) ? NONE : m4); I.instanceMatrix.needsUpdate = true; } }; { const k = ['#c4161e', '#0f6b34', '#1f4fa8', '#7a2a9a', '#e8e4dc'].map(q => new THREE.Color(q)); spots.forEach((_, i) => { setGift(i); giftM[0].setColorAt(i, k[i % 5]); }); }
	function open(i) {
		const o = spots[i]; (X().gifts ||= []).push(i); setGift(i); S.cash += EACH; paper.burst(b3.set(o.x, groundY(o.x, o.z) + .8, o.z), 90, 7, 5); [1047, 1319, 1568].forEach((f, k) => setTimeout(() => c.tone(f, .22, 'sine', .09), k * 90)); const n = count();
		if (n >= spots.length) { S.cash += ALL; X().all = true; c.toast(`🎁 선물 상자를 모두 찾았어요! ${c.fmt(EACH + ALL)} + 한정판 트리 모자 (옷가게 액세서리)`); } else c.toast(`🎁 선물 상자 ${n}/${spots.length} · ${c.fmt(EACH)}`); c.save();
	}
	buildGrid();

	// ---------------------------------------------------------------- snowballs. The player's own are thrown by explosives.js, which tells hit() where one burst
	const GUN = WEAPONS.findIndex(w => w.type === 'snowball'), balls = [], ballM = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.065, 1), new THREE.MeshStandardMaterial({ color: 0xf2f6fa, roughness: 1 }), 40), NPC = n => !n.mob && !n.cop && !n.dead && !n.down && !n.bike && !n.bed && !n.held && !n.fly && !n.waitHelp && !n.hostile && !n.gang && !n.coopGang && !n.robber && !n.thief; ballM.frustumCulled = false; ballM.count = 0; ballM.castShadow = true; scene.add(ballM);
	let fight = null, wet = null, wetT = 0, time = 0, slow = 0, chime = 0, spark = 0;
	const splat = (p, n = 16) => { paper.burst(p, n, 3.2, 1.2, 0, 0xe6eef6); if (camera.position.distanceTo(p) < 40) c.thud(.12); };
	function join_(n, t) { if (!NPC(n)) return; const s = n.snow ||= { t: 0, cd: .6 + Math.random() }; s.t = Math.max(s.t, t); }
	function hit(p, ghost) { // one of the player's (or, ghost, of somebody else online) burst at p
		splat(p); const me = c.player();
		if (ghost) { if (!me.dead && !me.car && Math.hypot(me.pos.x - p.x, me.pos.z - p.z) < .9 && p.y - me.pos.y < 2.2) struck(); return; }
		let best = null, bd = 1.1; for (const n of c.npcs) { if (n.dead) continue; const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < bd && Math.abs(p.y - n.pos.y - 1) < 1.4) { bd = d; best = n; } }
		if (best) { c.game.hitMark = .15; X().hits = (X().hits || 0) + 1; if (NPC(best)) { best.snowed = 1; join_(best, 14); if (fight) fight.me++; c.ai().near(p.x, p.z, 11, n => { if (n !== best && Math.random() < .35) join_(n, 9); }); } return; }
		const i = men.findIndex(o => !o.t && Math.hypot(o.x - p.x, o.z - p.z) < .75 * o.s + .15 && p.y < 2.3); if (i >= 0) { const o = men[i]; if ((o.hp = (o.hp ?? 3) - 1) <= 0) { o.t = 25; o.hp = 3; o.solid.off = true; drawMen(); for (let k = 0; k < 3; k++) paper.burst(b3.set(o.x, groundY(o.x, o.z) + .4 + k * .5, o.z), 45, 4, 2, 0, 0xe6eef6); c.toast('⛄ 눈사람이 와르르! 조금 뒤에 다시 일어나요'); } }
	}
	function struck() { if (wetT > .35) return; if (fight) fight.foe++; wetT = 1; c.thud(.3); c.shake(.25); if (!wet) { wet = document.createElement('div'); wet.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:4;opacity:0;background:radial-gradient(circle at 32% 38%,#f4f8fcf2 0 7%,#f4f8fc00 17%),radial-gradient(circle at 66% 58%,#f4f8fce6 0 5%,#f4f8fc00 13%),radial-gradient(circle at 54% 24%,#f4f8fcd9 0 3%,#f4f8fc00 9%),radial-gradient(circle at 22% 72%,#f4f8fccc 0 3%,#f4f8fc00 8%)'; document.body.append(wet); } }
	function npcThrow(n, p) {
		if (balls.length >= 40) return; const f = new V3(n.pos.x + Math.sin(n.yaw) * .5, n.pos.y + 1.5, n.pos.z + Math.cos(n.yaw) * .5), q = new V3(p.x, p.y + 1.15, p.z), d = f.distanceTo(q), v = 15 + d * .25, t = d / v, off = .35 + d * .07; q.x += (Math.random() - .5) * off * 2 + (p.vx || 0) * t * .7; q.z += (Math.random() - .5) * off * 2 + (p.vz || 0) * t * .7; q.y += (Math.random() - .5) * off;
		balls.push({ p: f, v: q.sub(f).divideScalar(t).setY(q.y / t + 4.9 * t), t: 0 }); n.punch = 1;
	}
	// called for a pedestrian instead of his everyday brain while he is in a snowball fight; true = handled
	function npc(n, dt) {
		const s = n.snow; if (!s) return false; const me = c.player(), at = me.car ? me.car.pos : me.pos, d = Math.hypot(at.x - n.pos.x, at.z - n.pos.z), A = c.ai(); n.punch = Math.max(0, (n.punch || 0) - dt * 2.4);
		if ((s.t -= dt) <= 0 || !NPC(n) || n.flee > 0 || me.dead || d > 45) { n.snow = null; n.crouch = 0; n.punch = 0; A.rejoin(n); return false; }
		if (n.snowed > 0) { n.snowed -= dt * 1.6; n.crouch = .35; n.k = 0; A.face(n, at.x, at.z, dt); return true; } n.crouch = 0; // shakes it off
		const want = 6.5 + (n.avSeed || 0) % 5, face = Math.atan2(at.x - n.pos.x, at.z - n.pos.z); if ((s.w = (s.w || 0) - dt) <= 0) { s.w = 1 + Math.random() * 1.6; s.a = (Math.random() - .5) * 2.2; }
		const go = d > want + 3 ? 0 : d < want - 2.5 ? Math.PI : s.a * 1.3, a = face + go, v = d > want + 6 ? 4.2 : Math.abs(s.a) > .45 || d > want + 3 || d < want - 2.5 ? 2 : 0; n.run = v > 3 ? 1 : 0; if (v) A.step(n, n.pos.x + Math.sin(a) * 3, n.pos.z + Math.cos(a) * 3, v, dt, face); else { n.k = 0; A.face(n, at.x, at.z, dt); }
		if ((s.cd -= dt) <= 0 && d < 24 && Math.abs(wrapA(face - n.yaw)) < .5) { s.cd = 2 + Math.random() * 2.4; npcThrow(n, { x: at.x, y: at.y, z: at.z, vx: me.car ? me.car.vel.x : me.vel.x, vz: me.car ? me.car.vel.y : me.vel.z }); } return true;
	}
	function flyBalls(dt) {
		const me = c.player(), dir = a3; for (let i = balls.length - 1; i >= 0; i--) {
			const b = balls[i]; b.t += dt; b.v.y -= 9.8 * dt; const len = b.v.length() * dt; dir.copy(b.v).normalize(); let end = b.t > 4; const w = c.raySolids(b.p, dir, len + .06); if (w < len + .05) { b.p.addScaledVector(dir, w); end = true; } else b.p.addScaledVector(b.v, dt);
			if (!end && b.p.y < groundY(b.p.x, b.p.z) + .04) end = true; if (!end && !me.dead) { if (me.car) { const k = me.car; if (Math.hypot(k.pos.x - b.p.x, k.pos.z - b.p.z) < k.V.W * .75 && b.p.y < k.pos.y + k.V.H) { end = true; if (Math.random() < .4) wetT = Math.max(wetT, .5); } } else if (Math.hypot(me.pos.x - b.p.x, me.pos.z - b.p.z) < .42 && b.p.y > me.pos.y && b.p.y < me.pos.y + 1.9) { end = true; struck(); } }
			if (end) { splat(b.p, 12); balls.splice(i, 1); }
		}
		ballM.count = balls.length; balls.forEach((b, i) => ballM.setMatrixAt(i, m4.makeTranslation(b.p.x, b.p.y, b.p.z))); if (balls.length) ballM.instanceMatrix.needsUpdate = true;
	}
	function start() {
		const why = c.blocked(), p = c.player(); if (why) { c.toast(why); return; } if (c.game.inside || p.car) { c.toast(p.car ? '차에서 내린 뒤 시작하세요' : '밖에 나가서 시작할 수 있어요'); return; }
		const near = c.npcs.filter(n => NPC(n) && n.model).sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos)).slice(0, 6); if (near.length < 3) { c.toast('근처에 같이 할 사람이 없어요. 사람이 많은 거리에서 다시 해 보세요'); return; }
		near.forEach((n, i) => { if (n.pos.distanceTo(p.pos) > 22) for (let k = 0; k < 12; k++) { const a = i / near.length * 6.283 + k * .5, r = 12 + k % 3 * 3, x = p.pos.x + Math.sin(a) * r, z = p.pos.z + Math.cos(a) * r; if (free(x, z, .6)) { n.pos.set(x, groundY(x, z), z); break; } } n.flee = 0; join_(n, FIGHT + 6); });
		fight = { t: FIGHT + 3, me: 0, foe: 0, who: near, beep: 4 }; c.hold('snowball'); c.toast(`❄️ 눈싸움! ${FIGHT}초 동안 맞은 것보다 많이 맞히세요`);
	}
	function stop() { if (!fight) return; for (const n of fight.who) if (n.snow) n.snow.t = 2; fight = null; }
	function fighting(dt) {
		const p = c.player(); if (p.dead || p.car || c.game.inside) { stop(); c.toast('눈싸움이 끝났어요'); return ''; } fight.t -= dt; const w = Math.ceil(fight.t - FIGHT); if (w > 0) { if (w < fight.beep) { fight.beep = w; c.tone(520, .16, 'sine', .1); } fight.me = fight.foe = 0; return `❄️ 눈싸움 준비 ${w}`; }
		for (const n of fight.who) if (NPC(n) && !n.snow) join_(n, fight.t + 2);
		if (fight.t <= 0) { const { me, foe } = fight, won = me > foe, pay = won ? FIGHT_PRIZE + Math.min(20, me - foe) * 500 : 1000; stop(); if (won) X().fights = (X().fights || 0) + 1; S.cash += pay; c.toast(`❄️ ${me} : ${foe} · ${won ? '이겼어요!' : me === foe ? '비겼어요' : '졌어요'} · ${c.fmt(pay)}`); if (won) paper.burst(b3.copy(p.pos).setY(p.pos.y + 3), 120, 8, 4); c.sfx(won ? 1320 : 660); c.save(); return ''; }
		return `❄️ 눈싸움 · 나 ${fight.me} : ${fight.foe} 상대 · ${Math.ceil(fight.t)}초`;
	}

	// ---------------------------------------------------------------- once per frame
	function update(dt) {
		time += dt; const n = c.night(), k = .5 + .5 * n; glow.color.setScalar(k); twinkle.forEach((m, i) => m.color.setScalar(k * (.35 + .65 * Math.max(0, Math.sin(time * 2.2 + i * 2.1))))); T.top.rotation.y = time * .5; T.top.updateMatrixWorld();
		if (S.weapons[GUN]) S.ammo[GUN].res = WEAPONS[GUN].reserve; else { S.weapons[GUN] = true; S.ammo[GUN] = { mag: 1, res: WEAPONS[GUN].reserve }; }
		const p = c.player(), at = p.car ? p.car.pos : p.pos, reach = c.light ? 230 : 380;
		if ((slow -= dt) <= 0) { slow = .5; for (const q of chunks) { const on = Math.max(Math.abs(camera.position.x - q.x), Math.abs(camera.position.z - q.z)) - CELL / 2 < reach; for (const I of q.all) if (I) I.visible = on; if (on) q.fix(); } const far = camera.position.x > 5000; for (const I of [...manM, ...giftM]) I.visible = !far; drawMen(); }
		for (let i = 0; i < men.length; i++) if (men[i].t > 0) { const o = men[i]; o.t = Math.max(0, o.t - dt); if (o.t < 1) { if (Math.hypot(at.x - o.x, at.z - o.z) < 1) o.t = 1; else drawMen(); } if (!o.t) o.solid.off = false; }
		if (balls.length || ballM.count) flyBalls(dt); if (wetT > 0 || wet && wet.style.opacity !== '0') { wetT = Math.max(0, wetT - dt * .8); if (wet) wet.style.opacity = c.view() === 'first' ? Math.min(1, wetT * 1.4) : Math.min(.55, wetT); }
		if (!p.dead && !c.game.inside && !c.game.ride) { let b = -1, bd = 40; spots.forEach((o, i) => { if (got(i)) return; const d = Math.hypot(o.x - at.x, o.z - at.z); if (d < bd) { bd = d; b = i; } }); if (b >= 0) { if (bd < (p.car ? 2.6 : 1.5) && Math.abs(at.y - groundY(spots[b].x, spots[b].z)) < 2.5) open(b); else { if ((spark -= dt) <= 0) { spark = .5; paper.burst(b3.set(spots[b].x, groundY(spots[b].x, spots[b].z) + .7, spots[b].z), 3, 1.2, 1.4, 1, 0xffd27a); } if ((chime -= dt) <= 0) { chime = 2.4; c.tone(1975, .25, 'sine', .035 * (1 - bd / 45)); } } } }
		return fight ? fighting(dt) : '';
	}
	return {
		update, npc, hit, start, stop, spots, men, strings, posts, get fighting() { return !!fight; },
		icons: () => { const p = c.player(), at = p.car ? p.car.pos : p.pos; return spots.flatMap((o, i) => !got(i) && Math.hypot(o.x - at.x, o.z - at.z) < 90 ? [{ x: o.x, z: o.z, col: '#ff5a4a', label: '선물 상자', r: 6, near: true }] : []); },
		app(sc) {
			c.phoneBtn(sc, '❄️ 눈싸움 한 판', `${FIGHT}초 · 이기면 ${c.fmt(FIGHT_PRIZE)}부터${X().fights ? ` · ${X().fights}번 이김` : ''} · 평소에도 눈덩이를 던지면 시민들이 받아쳐요`, null, !c.player().car, () => { c.closePhone(); start(); });
			c.phoneBtn(sc, '🎁 선물 상자 찾기', count() >= spots.length ? `${spots.length}개 모두 찾음 · 트리 모자 획득` : `${count()}/${spots.length} · 가까이 가면 반짝이고 종소리가 나요 · 모두 찾으면 ${c.fmt(ALL)}와 한정판 모자`, null, false, () => { });
			c.phoneBtn(sc, '🎄 대형 트리로 가는 길', '우리 집 앞 꽃길 공원', null, true, () => { c.setWaypoint(null); c.setWaypoint(TREE.x, TREE.z + 12); c.closePhone(); });
		},
	};
}
