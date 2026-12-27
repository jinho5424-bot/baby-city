// The continent on screen (what it consists of is in land2.js, what stands on its blocks in blocks.js). It is far too big to exist all at
// once, so it is a list of items (a piece of ground, a stretch of road, a crossing, a block), each built when the player comes near and
// taken away again when they have left. At most a few milliseconds of building per frame; never a gap close by.
import * as THREE from 'three';
import { CURB, STEP, TILE, N, SEAM, BOX2, CITIES, PADS, DECKS, TOLLS, LAKES, HWY, ROADS2, BLOCKS, coast, desert, cloud, hash2, height, tileAt, cut, roadY, roadAt, placeAt, cityAt, smooth2 as smooth } from './land2.js';
import { RX, RZ, NODES, isMid, nextNode, isNode, surf, SURF, groundY, nearestLine } from './land.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import SKY from './skyline.json';

const H = Math.PI / 2, V3 = THREE.Vector3, WHT = 0xf2f2ec, YEL = 0xf2c94a, mix = (a, b, t) => a + (b - a) * t;
const flatAt = (x, z) => { const p = placeAt(x, z); return p && !p.deck; };

// ---------------------------------------------------------------- what grows where
const PATCHY = (x, z) => cloud(x / 260 + 31, z / 260);
export function wood(x, z) { // 0..1: how thick the forest is
	if (desert(x, z) > .3) return 0; let f = smooth((PATCHY(x, z) - .5) / .16) * .5;
	for (const [a, b, rx, rz, k] of [[-3550, 5250, 1100, 1750, 1], [-5700, 4500, 620, 1600, 1], [2560, 9050, 700, 1550, .9], [-5000, 6050, 700, 480, .45], [-2200, 3200, 700, 600, .7]]) { const d = Math.hypot((x - a) / rx, (z - b) / rz); if (d < 1) f = Math.max(f, k * smooth((1 - d) * 3) * smooth((PATCHY(x, z) - .3) / .2)); }
	return f;
}
const C = { sand: [.93, .8, .58], dune: [.86, .56, .36], mesa: [.72, .38, .24], grass: [.52, .64, .33], dry: [.72, .7, .42], leaf: [.33, .46, .24], rock: [.55, .53, .5], snow: [1.12, 1.15, 1.2] };
const lerp3 = (o, c, t) => { for (let i = 0; i < 3; i++) o[i] += (c[i] - o[i]) * t; };
const cool = (x, z) => smooth(1 - Math.hypot(x + 2200, z - 3200) / 900); // the snowy town in the north
export function groundColour(x, z, y, steep, out = [0, 0, 0]) {
	const g = cloud(x / 90, z / 90), D = desert(x, z), c = coast(x, z);
	out[0] = C.grass[0]; out[1] = C.grass[1]; out[2] = C.grass[2]; lerp3(out, C.dry, smooth((cloud(x / 420 + 3, z / 420) - .42) / .2) * .75); lerp3(out, C.leaf, wood(x, z) * .8);
	if (D > 0) { lerp3(out, C.dune, D); lerp3(out, C.mesa, D * smooth((steep - .5) / .5)); }
	else lerp3(out, C.rock, smooth((steep - .62) / .35));
	const s = Math.max(smooth((y - 235 - 60 * g) / 50) * (1 - smooth((steep - .9) / .5) * .8), cool(x, z) * .92 * (1 - smooth((steep - .8) / .4))); if (s > 0 && D < .3) lerp3(out, C.snow, s);
	if (c < 46) lerp3(out, C.sand, smooth((46 - c) / 20)); const k = .88 + .26 * g; out[0] *= k; out[1] *= k; out[2] *= k; return out;
}

export function createContinent({ scene, world, kit, isMobile, changed, viewR, addToGrid, removeFromGrid }) {
	const { B, M, kinds, chunkMats, propMats, put, box, sign, solid, flat, at, addInst, pave, disc, board, BX, CY, SP } = kit;
	for (const k of ['fir', 'oak']) { // cards that are lit alike from both sides
		const g = kinds[k][k].clone().toNonIndexed(), n = g.attributes.position.count, back = g.clone(), turn = a => { const w = a.itemSize; for (let i = 0; i < n; i += 3) for (let c = 0; c < w; c++) { const t = a.array[(i + 1) * w + c]; a.array[(i + 1) * w + c] = a.array[(i + 2) * w + c]; a.array[(i + 2) * w + c] = t; } }; for (const a in back.attributes) turn(back.attributes[a]);
		const both = mergeGeometries([g, back], false), N = both.attributes.normal; for (let i = 0; i < N.count; i++) N.setXYZ(i, N.getX(i) * .35, .94, N.getZ(i) * .35); kinds['w' + k] = { ['w' + k]: both }; (chunkMats['w' + k] = chunkMats[k].clone()).side = THREE.FrontSide;
	}
	const far = isMobile ? .62 : 1, items = [], tint = new THREE.Color();
	const item = (kind, x0, z0, x1, z1, r, build, o = {}) => { const q = { kind, x0, z0, x1, z1, r: r * far, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, build, on: null, ...o }; items.push(q); return q; };
	const hex = c => tint.setRGB(...c.map(v => Math.min(1, v)), THREE.SRGBColorSpace).getHex(), lin = v => Math.pow(v, 2.2);
	world.tileHooks = []; // (piece { x0, z0, x1, z1, on: { meshes } }, there) => void: a piece with scenery has just been built, or is about to go

	// a piece made with the tools of the old town: everything it adds, to the scene and to the lists of the world, is remembered
	function piece(q, seed, make) {
		const end = kit.begin({ c: new V3(q.cx, 0, q.cz) }, seed); let e; try { make(); } finally { e = end(); }
		const lists = e.added; for (const s of lists.get(world.solids) || []) s.parts = null; addToGrid(lists.get(world.solids) || []);
		return { lists, steps: e.steps, meshes: [] };
	}
	const show = (q, meshes) => { for (const m of meshes) { m.userData.keep = true; q.on.meshes.push(m); } changed(meshes, true); };

	// ---------------------------------------------------------------- ground
	const LAND = M.earth.clone(); LAND.name = M.earth.name; LAND.customProgramCacheKey = () => 'land2'; // steep rock takes its pattern from the side, or it would be drawn out into long streaks
	LAND.onBeforeCompile = s => {
		s.vertexShader = 'varying vec3 vLandP, vLandN;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLandP = position; vLandN = normal;');
		s.fragmentShader = 'varying vec3 vLandP, vLandN;\n' + s.fragmentShader.replace('#include <map_fragment>', /* glsl */`
			vec3 landW = pow(abs(normalize(vLandN)), vec3(4.)); landW /= landW.x + landW.y + landW.z; float landS = 1. - landW.y;
			vec3 landC = texture2D(map, vMapUv).rgb * landW.y + texture2D(map, vLandP.zy / 9.).rgb * landW.x + texture2D(map, vLandP.xy / 9.).rgb * landW.z;
			landC *= 1. + landS * (texture2D(map, vec2(vLandP.x + vLandP.z, vLandP.y * 2.6) / 90.).r - .5) * .9; diffuseColor.rgb *= landC;`)
			.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(mix(normal, nonPerturbedNormal, landS));');
	};
	const mesh = (pos, col, idx, uvs) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uvs, 2)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, LAND); m.receiveShadow = true; m.renderOrder = .5; m.userData.static = m.userData.ground = true; return m; };
	function ground(x0, z0, step, n, h, holes) { // h: heights with one row more on every side, so that neighbours share their normals
		const W = n + 1, pos = new Float32Array(W * W * 3), col = new Float32Array(W * W * 3), uv = new Float32Array(W * W * 2), idx = [], c = [0, 0, 0];
		for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
			const k = j * W + i, x = x0 + i * step, z = z0 + j * step, y = h[k], r = Math.min(n, i + 1), d = Math.min(n, j + 1), steep = Math.hypot(h[j * W + r] - h[j * W + Math.max(0, r - 2)], h[d * W + i] - h[Math.max(0, d - 2) * W + i]) / (2 * step);
			pos[k * 3] = x; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z; uv[k * 2] = x / 7; uv[k * 2 + 1] = z / 7;
			groundColour(x, z, y, steep, c); if (!holes) { const rd = roadAt(x, z), p = placeAt(x, z); if (p?.city || rd && Math.abs(rd.h ? z - rd.line : x - rd.line) < 13) c.fill(p?.city && !p.bare ? .66 : .5); } col[k * 3] = lin(c[0]); col[k * 3 + 1] = lin(c[1]); col[k * 3 + 2] = lin(c[2]);
		}
		for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { if (holes && holes(x0 + (i + .5) * step, z0 + (j + .5) * step)) continue; const k = j * W + i; if (h[k] < -4 && h[k + 1] < -4 && h[k + W] < -4 && h[k + W + 1] < -4) continue; idx.push(k, k + W, k + 1, k + 1, k + W, k + W + 1); }
		return idx.length ? mesh(pos, col, idx, uv) : null;
	}
	const trees = new Map(); // positions of what grows on a tile, the same every time
	function growth(X, Z) {
		const k = X + ',' + Z; let L = trees.get(k); if (L) return L; L = { fir: [], oak: [], palm: [], cactus: [], boulder: [], redrock: [] };
		const t = tileAt(X + 1, Z + 1), W = N + 1, G = 12, n = TILE / G;
		for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
			const a = hash2(X / G + i, Z / G + j), b = hash2(Z / G + j + 991, X / G + i), x = X + (i + .1 + a * .8) * G, z = Z + (j + .1 + b * .8) * G, r = hash2(X / G + i + 77, Z / G + j + 13); if (cut(x, z)) continue;
			const ci = Math.min(N - 1, (x - X) / STEP | 0), cj = Math.min(N - 1, (z - Z) / STEP | 0), q = cj * W + ci, y = t.h[q], steep = Math.hypot(t.h[q + 1] - y, t.h[q + W] - y) / STEP; if (y < .9) continue;
			const s = .75 + hash2(X / G + i + 5, Z / G + j + 5) * .7, D = desert(x, z), p = [x, groundY(x, z), z, a * 6.28, s];
			if (D > .3) { if (r < .05 && steep < .5) L.cactus.push(p); else if (r > .985) L.redrock.push(p); continue; }
			if (steep > .85 || y > 290) { if (r < .05) L.boulder.push(p); continue; }
			const c = coast(x, z); if (c < 60) { if (r < .05 && x < -4000) L.palm.push(p); continue; }
			const f = wood(x, z); if (r < f * .62 + .012) (y > 60 || x < -5250 || z < 4200 || cool(x, z) > .1 ? hash2(i, j) < .85 ? L.fir : L.oak : hash2(i, j) < .25 ? L.fir : L.oak).push(p); else if (r > .994) L.boulder.push(p);
		}
		if (trees.size > 120) trees.delete(trees.keys().next().value); trees.set(k, L); return L;
	}
	const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), P0 = new V3(), S0 = new V3();
	function many(name, list, shadow = true) { const out = []; if (!list.length) return out; const geos = kinds[name]; for (const part in geos) { const im = new THREE.InstancedMesh(geos[part], chunkMats[part] || propMats[part], list.length); list.forEach(([x, y, z, a, s], i) => im.setMatrixAt(i, M4.compose(P0.set(x, y - .1, z), Q.setFromAxisAngle(UP, a), S0.setScalar(s)))); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); im.userData.noTrace = true; im.userData.propKey = name; im.userData.part = part; out.push(im); } return out; }
	for (let Z = Math.floor(BOX2.z0 / TILE) * TILE; Z < BOX2.z1; Z += TILE) for (let X = Math.floor(BOX2.x0 / TILE) * TILE; X < BOX2.x1; X += TILE) {
		let land = false; for (let a = 0; a <= 4 && !land; a++) for (let b = 0; b <= 4 && !land; b++) land = coast(X + a * 120, Z + b * 120) > -35; if (!land) continue;
		const rect = [X, Z, X + TILE, Z + TILE], seam = Z < SEAM ? (x, z) => z < SEAM || cut(x, z) : cut;
		const rough = item('rough', ...rect, 2700, q => { const n = 24, s = 20, W = n + 1, h = new Float32Array(W * W); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const x = X + i * s, z = Z + j * s; h[j * W + i] = z < SEAM ? -7 : cut(x, z) ? (flatAt(x, z) ? placeAt(x, z).y : height(x, z)) - .7 : height(x, z); } const m = ground(X, Z, s, n, h, null); q.on = { meshes: [] }; if (m) { scene.add(m); show(q, [m]); m.visible = !fine.on; } });
		const fine = item('fine', ...rect, 470, q => {
			const t = tileAt(X + 1, Z + 1), m = ground(X, Z, STEP, N, t.h, seam), g = growth(X, Z), solids = []; q.on = { meshes: [], lists: new Map([[world.solids, solids]]) };
			for (const k of ['fir', 'oak', 'palm', 'cactus', 'boulder', 'redrock']) for (const [x, y, z, , s] of g[k]) { const w = { fir: .3, oak: .35, palm: .25, cactus: .3, boulder: 1, redrock: 1.1 }[k] * s, rock = k === 'boulder' || k === 'redrock'; solids.push({ x0: x - w, z0: z - w, x1: x + w, z1: z + w, h: y - CURB + (rock ? 1.1 * s : 4), kind: rock ? 'wall' : 'trunk', parts: null }); }
			for (const s of solids) world.solids.push(s); addToGrid(solids);
			const L = [...(m ? [m] : []), ...many('cactus', g.cactus), ...many('boulder', g.boulder), ...many('redrock', g.redrock)]; if (L.length) scene.add(...L); show(q, L); for (const r of rough.on?.meshes || []) r.visible = false;
		}, { off: () => { for (const r of rough.on?.meshes || []) r.visible = true; }, touch: true });
		item('trees', ...rect, 950, q => { const g = growth(X, Z), L = [...many('wfir', g.fir), ...many('woak', g.oak), ...many('palm', g.palm)]; q.on = { meshes: [] }; if (L.length) scene.add(...L); show(q, L); });
	}

	// ---------------------------------------------------------------- roads through the open country
	const nodes = NODES.map(([i, j]) => ({ x: RX[i], z: RZ[j], mid: isMid([i, j]) }));
	const strip = (key, r, t0, t1, a, b, dy, color, uv = 6) => { // a band along the road between the offsets a and b, following its height
		const P = [], U = [], n = Math.max(1, Math.round((t1 - t0) / STEP)), pt = (t, o) => r.h ? [t, roadY(r, t) + (typeof dy === 'function' ? dy(o) : dy), r.line + o] : [r.line + o, roadY(r, t) + (typeof dy === 'function' ? dy(o) : dy), t];
		for (let i = 0; i < n; i++) { const u = t0 + (t1 - t0) * i / n, v = t0 + (t1 - t0) * (i + 1) / n, q = [pt(u, a), pt(u, b), pt(v, a), pt(v, b)], tri = r.h ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]; for (const k of tri) { P.push(...q[k]); U.push(q[k][0] / uv, q[k][2] / uv); } }
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); B.add(key, g, color);
	};
	const runs = (r, t0, t1, ok) => { const L = []; let s = null; for (let t = t0; t < t1; t += STEP) { const g = ok(t + STEP / 2); if (g && s === null) s = t; if (!g && s !== null) { L.push([s, t]); s = null; } } if (s !== null) L.push([s, t1]); return L; };
	const toBig = (r, t) => { let d = 1e9; for (const o of ROADS2) if (o !== r && o.big && o.h !== r.h && r.line > o.a - 1 && r.line < o.b + 1) d = Math.min(d, Math.abs(o.line - t)); return d; };
	for (const r of ROADS2) for (let t0 = r.a; t0 < r.b; t0 += TILE) {
		const t1 = Math.min(r.b, t0 + TILE), open = t => !flatAt(...(r.h ? [t, r.line] : [r.line, t])) && (r.big || toBig(r, t) > HWY.cor), rr = runs(r, t0, t1, open); if (!rr.length) continue;
		const mids = nodes.filter(n => n.mid && (r.h ? Math.abs(n.z - r.line) < 1 && n.x > t0 - 20 && n.x < t1 + 20 : Math.abs(n.x - r.line) < 1 && n.z > t0 - 20 && n.z < t1 + 20)).map(n => r.h ? n.x : n.z), tolls = TOLLS.filter(q => q.h === r.h && q.line === r.line).map(q => q.at);
		const w = r.cor; item('road', ...(r.h ? [t0, r.line - w, t1, r.line + w] : [r.line - w, t0, r.line + w, t1]), 1000, q => {
			q.on = piece(q, 11 + t0, () => {
				for (const [a, b] of rr) {
					const W = r.hw; strip('road', r, a, b, -W, W, 0, 0xffffff);
					for (const s of [-1, 1]) { const lo = (u, v) => s > 0 ? [u, v] : [-v, -u]; strip('gravel', r, a, b, ...lo(W, W + 2), o => CURB * Math.min(1, (Math.abs(o) - W) / 2), 0xb0aca0, 4); for (let t = a; t < b; t += 40) { const e = Math.min(b, t + 40), [x, z] = r.h ? [t, r.line] : [r.line, t]; strip('earth', r, t, e, ...lo(W + 2, r.cor), CURB, hex(groundColour(x, z, roadY(r, t), 0)), 7); } }
					if (r.big) {
						for (const s of [-1, 1]) { strip('mark', r, a, b, s * (W - .55) - .09, s * (W - .55) + .09, .014, WHT); strip('mark', r, a, b, s * .75 - .07, s * .75 + .07, .014, YEL); for (let t = Math.ceil(a / 20) * 20; t + 10 <= b; t += 20) strip('mark', r, t + 2, t + 8, s * 4.5 - .08, s * 4.5 + .08, .014, WHT); }
						for (let t = a; t < b; t += STEP) { if (mids.some(m => Math.abs(m - t - 5) < 14) || tolls.some(m => Math.abs(m - t - 5) < 26)) continue; const y0 = roadY(r, t), y1 = roadY(r, Math.min(b, t + STEP)), y = Math.min(y0, y1), top = Math.max(y0, y1) + .82; for (const [u, v0, v1] of [[.3, y - .1, y + .38], [.14, y + .38, top]]) r.h ? box('concrete', t, v0, r.line - u, t + STEP, v1, r.line + u, 0xd4d1c8, 3) : box('concrete', r.line - u, v0, t, r.line + u, v1, t + STEP, 0xd4d1c8, 3); r.h ? solid(t, r.line - .3, t + STEP, r.line + .3, top - CURB, 'wall') : solid(r.line - .3, t, r.line + .3, t + STEP, top - CURB, 'wall'); }
						for (let t = Math.ceil(a / 80) * 80 + 40; t < b - 10; t += 80) { if (mids.some(m => Math.abs(m - t) < 16) || tolls.some(m => Math.abs(m - t) < 30)) continue; const x = r.h ? t : r.line, z = r.h ? r.line : t, y = roadY(r, t); addInst('hwlamp', x, y + .6, z, r.h ? H : 0); for (const s of [-1, 1]) world.lamps.push(r.h ? new V3(x, y + 11, z + s * 4) : new V3(x + s * 4, y + 11, z)); }
					} else { for (const s of [-.12, .12]) strip('mark', r, a, b, s - .06, s + .06, .014, YEL); for (const s of [-1, 1]) strip('mark', r, a, b, s * (W - .35) - .07, s * (W - .35) + .07, .014, WHT); }
				}
			});
		});
	}
	// big green signs over the road, before every city: what is ahead and how far
	for (const r of ROADS2) if (r.big) for (const d of [-1, 1]) {
		const stops = CITIES.filter(c => (r.h ? c.cz : c.cx) === r.line && !c.bare).map(c => ({ c, t: r.h ? c.cx : c.cz, e: d > 0 ? (r.h ? c.x0 : c.z0) : (r.h ? c.x1 : c.z1) }));
		for (const s of stops) for (const off of [1500, 420]) {
			const t = Math.round((s.e - d * off) / 10) * 10 + 5, [x, z] = r.h ? [t, r.line] : [r.line, t]; if (t < r.a + 40 || t > r.b - 40 || placeAt(x, z) || TOLLS.some(q => q.h === r.h && q.line === r.line && Math.abs(q.at - t) < 80)) continue;
			const side = (r.h ? d : -d); // drivers keep to the right
			item('sign', x - 12, z - 12, x + 12, z + 12, 520, q => { q.on = piece(q, 5, () => {
				const y = roadY(r, t), wd = 13, P = o => r.h ? [x, z + side * o] : [x + side * o, z], ry = r.h ? (d > 0 ? -H : H) : (d > 0 ? Math.PI : 0), post = o => { const [a, b] = P(o); box('metal', a - .22, y, b - .22, a + .22, y + 8.6, b + .22, 0x9aa2a8); solid(a - .25, b - .25, a + .25, b + .25, y + 8.4, 'pole'); }; post(10.6);
				const [a0, b0] = P(.6), [a1, b1] = P(10.8); box('metal', Math.min(a0, a1) - .12, y + 7.6, Math.min(b0, b1) - .12, Math.max(a0, a1) + .12, y + 8, Math.max(b0, b1) + .12, 0x9aa2a8); box('metal', Math.min(a0, a1) - .12, y + 6, Math.min(b0, b1) - .12, Math.max(a0, a1) + .12, y + 6.3, Math.max(b0, b1) + .12, 0x9aa2a8);
				const [m, n] = P(5.4), back = .3 * d; sign(`${s.c.name} ${off > 1000 ? '2km' : '출구'}`, m - (r.h ? back : 0), y + 7, n - (r.h ? 0 : back), ry, 9.6, '#0e6a3c', '#ffffff');
			}); });
		}
	}

	// ---------------------------------------------------------------- toll gates: the blue lane is 하이패스
	for (const q0 of TOLLS) { const r = ROADS2.find(r => r.h === q0.h && r.line === q0.line), y = roadY(r, q0.at), [cx, cz] = q0.h ? [q0.at, q0.line] : [q0.line, q0.at]; Object.assign(q0, { x: cx, z: cz, y });
		item('toll', cx - 26, cz - 26, cx + 26, cz + 26, 560, q => { q.on = piece(q, 3, () => {
			const bx = (k, a0, y0, o0, a1, y1, o1, c, uv) => q0.h ? box(k, cx + a0, y + y0, cz + o0, cx + a1, y + y1, cz + o1, c, uv) : box(k, cx + o0, y + y0, cz + a0, cx + o1, y + y1, cz + a1, c, uv), so = (a0, o0, a1, o1, h) => q0.h ? solid(cx + a0, cz + o0, cx + a1, cz + o1, y + h, 'wall') : solid(cx + o0, cz + a0, cx + o1, cz + a1, y + h, 'wall');
			bx('metal', -7, 6.4, -17, 7, 7.3, 17, 0xeef2f4, 4); bx('sign', -7.1, 6.2, -17.1, 7.1, 6.5, 17.1, 0x1d6ae0);
			for (const o of [-14, -9.6, -4.5, 0, 4.5, 9.6, 14]) { const w = Math.abs(o) === 4.5 ? .42 : .55; bx('concrete', -9, 0, o - w, 9, .35, o + w, 0xe8c33a, 2); for (const a of [-5.6, 5.6]) bx('metal', a - .2, 0, o - .2, a + .2, 6.4, o + .2, 0xc8ccd0); so(-9, o - w, 9, o + w, .8); if (Math.abs(o) !== 0) { bx('panel', -1.6, .35, o - w, 1.6, 2.9, o + w, 0xf2f4f6, 2); bx('glassDark', -1.2, 1.3, o - w - .02, 1.2, 2.4, o + w + .02, 0xffffff); } }
			for (const s of [-1, 1]) { const g = (o0, o1, c) => strip('court', r, q0.at - 60, q0.at + 60, Math.min(s * o0, s * o1), Math.max(s * o0, s * o1), .01, c); g(1.4, 3.9, 0x2a62d8); }
			for (const d of [-1, 1]) { const side = q0.h ? d : -d, ry = q0.h ? (d > 0 ? -H : H) : (d > 0 ? Math.PI : 0), S = (txt, o, bg, w) => { const a = -d * 7.3; q0.h ? sign(txt, cx + a, y + 5.2, cz + side * o, ry, w, bg, '#ffffff') : sign(txt, cx + side * o, y + 5.2, cz + a, ry, w, bg, '#ffffff'); }; S('하이패스', 2.5, '#1d4ed8', 3.8); S('일반 현금', 7, '#2a7a4a', 3.8); const a = -d * 7.3; q0.h ? sign(q0.name, cx + a, y + 8.7, cz, ry, 13, '#12343f', '#ffffff') : sign(q0.name, cx, y + 8.7, cz + a, ry, 13, '#12343f', '#ffffff'); }
			for (const s of [-1, 1]) { const o = s * 24; bx('panel', -8, 0, o - 3, 8, 5, o + 3, 0xdce4e8, 4); so(-8, o - 3, 8, o + 3, 5); }
		}); });
	}

	// ---------------------------------------------------------------- cities: streets, pavements, and what is painted on them
	const at2 = (L, v) => { const i = nearestLine(L, v); return Math.abs(L[i] - v) < .5 ? i : -1; };
	const rectangles = (c, visit) => { // cells between all the edges there are, joined along x
		const cuts = (L, a, b) => [...new Set([a, b, ...L.flatMap(l => [l.v - l.walk, l.v - l.hw, l.v + l.hw, l.v + l.walk])])].filter(v => v >= a && v <= b).sort((p, q) => p - q), XS = cuts(c.X, c.x0, c.x1), ZS = cuts(c.Z, c.z0, c.z1);
		const K = ZS.slice(1).map((z1, j) => XS.slice(1).map((x1, i) => surf((XS[i] + x1) / 2, (ZS[j] + z1) / 2)));
		for (let j = 0; j < K.length; j++) for (let i = 0; i < K[j].length;) { let e = i + 1; while (e < K[j].length && K[j][e] === K[j][i] && XS[e + 1] - XS[i] < 130) e++; visit(K[j][i], XS[i], ZS[j], XS[e], ZS[j + 1]); i = e; }
		// the sides of the kerbs
		const P = [], U = [], q = (a, b, c2, d) => { const y0 = -.02, y1 = CURB; for (const [x, y, z] of [[a, y0, b], [c2, y0, d], [a, y1, b], [a, y1, b], [c2, y0, d], [c2, y1, d]]) { P.push(x, y, z); U.push((x + z) / 3, y / 3); } }, R = k => k === SURF.ROAD;
		for (let j = 0; j < K.length; j++) for (let i = 0; i < K[j].length; i++) { if (!R(K[j][i])) continue; if (i && !R(K[j][i - 1])) q(XS[i], ZS[j + 1], XS[i], ZS[j]); if (i < K[j].length - 1 && !R(K[j][i + 1])) q(XS[i + 1], ZS[j], XS[i + 1], ZS[j + 1]); if (j && !R(K[j - 1][i])) q(XS[i], ZS[j], XS[i + 1], ZS[j]); if (j < K.length - 1 && !R(K[j + 1][i])) q(XS[i + 1], ZS[j + 1], XS[i], ZS[j + 1]); }
		if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.computeVertexNormals(); B.add('walk', g, 0xc8c5bc); }
	};
	for (const c of CITIES) item('city', c.x0, c.z0, c.x1, c.z1, 1300, q => { q.on = piece(q, 1, () => {
		const paved = c.id === 'ny' || c.id === 'port' || c.id === 'sport'; rectangles(c, (k, x0, z0, x1, z1) => { if (k === SURF.ROAD) flat('road', x0, z0, x1, z1, 0, 0xffffff); else if (k === SURF.WALK) flat('walk', x0, z0, x1, z1, CURB, 0xe0ddd6); else { const outer = x0 < c.X[0].v || x1 > c.X.at(-1).v || z0 < c.Z[0].v || z1 > c.Z.at(-1).v; for (let x = x0; x < x1; x += 60) { const e = Math.min(x1, x + 60); flat(paved && !outer ? 'floor' : 'earth', x, z0, e, z1, CURB, paved && !outer ? 0xb8b6ae : hex(groundColour((x + e) / 2, (z0 + z1) / 2, 0, 0))); } } });
		const paint = (L, O, h) => { for (const l of L) { // between one crossing and the next
			const stops = [...(l.big ? [(h ? c.x0 : c.z0) - 99] : []), ...O.map(o => o.v), ...(l.big ? [(h ? c.x1 : c.z1) + 99] : [])], walk = v => O.find(o => o.v === v)?.walk ?? 0; for (let i = 1; i < stops.length; i++) { let a = stops[i - 1], b = stops[i]; a = Math.max(a + walk(a) + 3, h ? c.x0 : c.z0); b = Math.min(b - walk(b) - 3, h ? c.x1 : c.z1); if (b - a < 4) continue;
				const m = (o, w, col, p = a, s = b) => h ? flat('mark', p, l.v + o - w, s, l.v + o + w, .012, col) : flat('mark', l.v + o - w, p, l.v + o + w, s, .012, col);
				for (const o of [-.13, .13]) m(o, .06, YEL); for (const s of [-1, 1]) { m(s * (l.hw - .35), .075, WHT); if (l.big) for (let p = a + 3; p < b - 6; p += 14) m(s * 4.5, .07, WHT, p, p + 5); }
			} } }; paint(c.X, c.Z, false); paint(c.Z, c.X, true);
	}); });
	// crossings: signals, stripes, lamps and trees along the two streets that start here
	const bulbs = [5.12, 4.8, 4.48];
	for (const c of CITIES) for (const [a, X] of c.X.entries()) for (const [b, Z] of c.Z.entries()) {
		const x = X.v, z = Z.v, i = at2(RX, x), j = at2(RZ, z), nx = c.X[a + 1], nz = c.Z[b + 1]; if (!isNode(i, j)) continue;
		item('cross', x - 14, z - 14, nx ? nx.v - 12 : x + 14, nz ? nz.v - 12 : z + 14, 360, q => { const S = { x: [[], [], []], z: [[], [], []] }; q.on = piece(q, a * 31 + b, () => {
			const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((_, d) => nextNode(i, j, d)), full = dirs.length > 2;
			if (full) for (const [dx, dz] of dirs) {
				const w = (dx ? Z : X).hw, s0 = (dx ? X : Z).walk; // across the street that leaves in this direction
				for (let o = -w + .8; o <= w - .7; o += 1.05) { const p = s0 + .4, r = s0 + 2.8; dx ? flat('mark', x + Math.min(dx * p, dx * r), z + o - .3, x + Math.max(dx * p, dx * r), z + o + .3, .013, WHT) : flat('mark', x + o - .3, z + Math.min(dz * p, dz * r), x + o + .3, z + Math.max(dz * p, dz * r), .013, WHT); }
				const s = s0 + 3.3, e = s + .4; dx ? flat('mark', x + Math.min(dx * s, dx * e), z + (dx > 0 ? -w : 0), x + Math.max(dx * s, dx * e), z + (dx > 0 ? 0 : w), .013, WHT) : flat('mark', x + (dz < 0 ? -w : 0), z + Math.min(dz * s, dz * e), x + (dz < 0 ? 0 : w), z + Math.max(dz * s, dz * e), .013, WHT);
				const tx = -dx, tz = -dz, rx = -tz, rz = tx, px = x - tx * (s0 + 3.8) + rx * (w + .9), pz = z - tz * (s0 + 3.8) + rz * (w + .9), ry = Math.atan2(tz, -tx); addInst('signal', px, CURB, pz, ry); solid(px - .15, pz - .15, px + .15, pz + .15, 6, 'pole');
				const m = new THREE.Matrix4().makeRotationY(ry); bulbs.forEach((y, k) => S[dx ? 'x' : 'z'][k].push([new V3(.28, y, 3.9).applyMatrix4(m).add(new V3(px, CURB, pz)), ry]));
			}
			const row = (h, l, from, to) => { let n = 0; for (let v = from + 8; v < to - 4; v += 30) for (const d of [-1, 1]) { const w = v + (d > 0 ? 15 : 0); if (w > to - 3) continue; const X = h ? w : l.v + d * (l.hw + .7), Z = h ? l.v + d * (l.hw + .7) : w; addInst('lamp', X, CURB, Z, h ? d > 0 ? Math.PI : 0 : d > 0 ? -H : H); world.lamps.push(h ? new V3(X, 6, Z - d * 1.45) : new V3(X - d * 1.45, 6, Z)); solid(X - .15, Z - .15, X + .15, Z + .15, 6, 'pole');
				if (n++ % 2 === 0 && w + 8 < to) { const tx = h ? w + 7 : l.v + d * (l.hw + 2.1), tz = h ? l.v + d * (l.hw + 2.1) : w + 7, west = ['wood', 'sunset', 'vegas'].includes(c.id); addInst(west ? 'palm' : c.id === 'snow' ? 'fir' : 'tree', tx, CURB, tz, w, (c.id === 'snow' ? .55 : .8) + hash2(w | 0, l.v) * .3); solid(tx - .2, tz - .2, tx + .2, tz + .2, 3, 'trunk'); } } };
			if (nx) row(true, Z, x + X.walk + 3, nx.v - nx.walk - 3); if (nz) row(false, X, z + Z.walk + 3, nz.v - nz.walk - 3);
		}); for (const ax of ['x', 'z']) S[ax].forEach((L, k) => { if (!L.length) return; const im = new THREE.InstancedMesh(kit.bulbGeo, world.signals[ax][k], L.length); L.forEach(([p, ry], n) => im.setMatrixAt(n, M4.compose(p, Q.setFromAxisAngle(UP, ry), S0.setScalar(1)))); im.computeBoundingSphere(); im.userData.noTrace = true; scene.add(im); show(q, [im]); }); });
	}

	// ---------------------------------------------------------------- blocks and level places
	for (const b of BLOCKS) item('block', b.x0, b.z0, b.x1, b.z1, 430, q => { q.on = piece(q, b.seed, () => { if (b.pad && b.y) for (const [k, w] of [[0, 1]]) flat('earth', b.x0, b.z0, b.x1, b.z1, b.y + CURB - .02, hex(groundColour(b.cx, b.cz, 0, 0))); kit.build(b); }); sky.hide(b, true); }, { off: () => sky.hide(b, false), touch: true, block: b });
	item('pier', -6100, 7180, -5880, 7220, 900, q => { q.on = piece(q, 9, () => {
		for (let x = -6100; x < -5900; x += 20) { box('woodProp', x, CURB - .3, 7180, x + 20, CURB, 7220, 0xc8a878, 3); for (const z of [7183, 7200, 7217]) box('woodDark', x + 9.6, -7, z - .3, x + 10.4, CURB - .3, z + .3, 0x7a6048, 2); }
		const rail = (x0, z0, x1, z1) => { box('woodProp', x0, CURB + .95, z0, x1, CURB + 1.08, z1, 0xe8e0d0, 2); solid(x0, z0, x1, z1, 1.05, 'wall'); }; rail(-6100, 7180, -5905, 7180.2); rail(-6100, 7219.8, -5905, 7220); rail(-6100, 7180, -6099.8, 7220);
		const wx = -6068, wy = 21, wz = 7200; for (const d of [-1.6, 1.6]) { at(new THREE.TorusGeometry(17, .22, 6, 48), 'neon', 0xff5a9a, wx, wy, wz + d); for (let k = 0; k < 12; k++) { const g = BX(.16, 17, .16); g.translate(0, 8.5, 0); g.rotateZ(k * Math.PI / 6); at(g, 'metal', 0xf2f0ea, wx, wy, wz + d); } for (const s of [-1, 1]) { const g = BX(.6, 23, .6); g.rotateZ(s * .34); at(g, 'metal', 0xe8e4da, wx + s * 3.8, 10.2, wz + d * 1.7); } } for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; at(BX(2, 2, 2.4), 'solidPaint', [0xd8402e, 0x2a7ac8, 0xe8c33a, 0x3a9a5a][k % 4], wx + Math.sin(a) * 17, wy + Math.cos(a) * 17 - 1.2, wz); } solid(wx - 8, wz - 3.4, wx + 8, wz + 3.4, 3.4, 'wall');
		for (const [k, [x, n, c]] of [[-6020, '핫도그', '#c8301e'], [-5995, '솜사탕', '#e86aa8'], [-5970, '기념품', '#1d6ab0']].entries()) { box('woodProp', x - 4, CURB, 7184, x + 4, 3.6, 7189, [0xe8b0a0, 0xf0c8dc, 0xa8c8e8][k], 3); solid(x - 4, 7184, x + 4, 7189, 3.4); sign(n, x, 4.1, 7189.3, 0, 6, c, '#ffffff'); } sign('응애우드 부두', -5903, 6.4, 7200, H, 16, '#1d6ab0', '#ffe89a'); for (const z of [7191, 7209]) { box('metal', -5903.2, 0, z - .2, -5902.8, 8, z + .2, 0xf2f0ea); solid(-5903.2, z - .2, -5902.8, z + .2, 8, 'pole'); }
	}); });
	// the white letters on the hill
	{ const lx = -5130, lz = 6440, W = 40, S = 36; item('letters', lx - 100, lz - 6, lx + 100, lz + 6, 2600, q => { q.on = piece(q, 9, () => {
		const bar = (n, x0, y0, x1, y1) => { const ox = lx + (n - 1.5) * (W + 7), y = groundY(ox, lz) - 1; box('neon', ox + x0 * S - S / 2, y + y0 * S + 3, lz - .7, ox + x1 * S - S / 2, y + y1 * S + 3, lz + .7, 0xf4f2ec); }, ring = (n, x, y, r) => { const ox = lx + (n - 1.5) * (W + 7); at(new THREE.TorusGeometry(r * S, .075 * S, 6, 28), 'neon', 0xf4f2ec, ox + x * S - S / 2, groundY(ox, lz) + 2 + y * S, lz); };
		ring(0, .5, .8, .15); bar(0, .02, .43, .98, .55); ring(0, .5, .17, .15); ring(1, .24, .52, .2); bar(1, .56, .02, .68, .98); bar(1, .68, .45, .84, .57); bar(1, .84, 0, .96, 1); ring(2, .5, .78, .18); bar(2, .02, .36, .98, .48); bar(2, .44, 0, .56, .38); bar(3, .14, .86, .86, .98); bar(3, .14, .4, .26, .98); bar(3, .14, .4, .86, .52); bar(3, .02, .08, .98, .2);
		for (let n = 0; n < 4; n++) for (const s of [-10, 10]) { const ox = lx + (n - 1.5) * (W + 7) + s, y = groundY(ox, lz); box('metal', ox - .3, y - 2, lz - 1.6, ox + .3, y + 14, lz - 1, 0x8a8e90); solid(ox - .4, lz - 1.7, ox + .4, lz - .5, y + 14, 'pole'); }
	}); }); }

	// ---------------------------------------------------------------- skylines: plain boxes for the blocks that are too far away to exist (skyline.json is made by tools/skyline.mjs)
	const meshes = [], sky = (() => {
		const parts = new Map(); const g1 = new THREE.BoxGeometry(1, 1, 1).toNonIndexed(), P1 = g1.attributes.position, N1 = g1.attributes.normal, n1 = P1.count, col = new THREE.Color();
		for (const c of [...CITIES.filter(c => !c.bare), { id: null }]) { const by = {};
			for (const b of BLOCKS) if (c.id ? b.city === c.id : b.pad) for (const q of SKY.blocks[b.id] || []) (by[SKY.skins[q[5]]] ??= []).push([b, q]);
			for (const skin in by) { const L = by[skin], pos = new Float32Array(L.length * n1 * 3), nor = new Float32Array(pos.length), cl = new Float32Array(pos.length), uv = new Float32Array(L.length * n1 * 2);
				L.forEach(([b, [x0, z0, w, d, h, , tn]], k) => { const X = b.x0 + x0 / 2, Z = b.z0 + z0 / 2, y0 = b.y ? b.y : 0, H1 = h / 2 - y0, o = k * n1; col.set(tn ?? 0xcfc8ba); for (let i = 0; i < n1; i++) { const x = X + (P1.getX(i) + .5) * w / 2, y = y0 + (P1.getY(i) + .5) * H1, z = Z + (P1.getZ(i) + .5) * d / 2, top = N1.getY(i) > .5; pos.set([x, y, z], (o + i) * 3); nor.set([N1.getX(i), N1.getY(i), N1.getZ(i)], (o + i) * 3); cl.set(top ? [.55, .55, .53] : [col.r, col.g, col.b], (o + i) * 3); uv.set(top ? [.001, .001] : [(Math.abs(N1.getX(i)) > .5 ? z : x) / 13, y / 13], (o + i) * 2); } if (!parts.has(b)) parts.set(b, []); });
				const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(cl, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.computeBoundingSphere();
				const m = new THREE.Mesh(g, M[skin] || M.office); m.userData.static = m.userData.noTrace = true; m.userData.cityFar = c; scene.add(m); m.updateMatrixWorld(); m.matrixAutoUpdate = false; meshes.push(m);
				L.forEach(([b], k) => parts.get(b).push({ a: g.attributes.position, from: k * n1 * 3, keep: pos.slice(k * n1 * 3, (k + 1) * n1 * 3) }));
			} }
		return { hide(b, off) { for (const p of parts.get(b) || []) { off ? p.a.array.fill(-50, p.from, p.from + p.keep.length) : p.a.array.set(p.keep, p.from); p.a.addUpdateRange(p.from, p.keep.length); p.a.needsUpdate = true; } } };
	})();


	// ---------------------------------------------------------------- coming and going
	function remove(q) {
		const on = q.on; if (!on) return; for (const f of world.tileHooks) f(q, false); for (const m of on.meshes) if (m.userData.propKey) drop(world.instanced[m.userData.propKey], new Set([m])); q.off?.(); changed(on.meshes, false); q.on = null;
		for (const m of on.meshes) { scene.remove(m); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); if (m.material.userData.own) { m.material.map?.dispose(); m.material.dispose(); drop(world.signMats, new Set([m.material])); } }
		const gone = new Set(on.meshes); drop(world.winGlass, gone);
		if (on.lists) { removeFromGrid(on.lists.get(world.solids) || []); for (const [list, L] of on.lists) drop(list, new Set(L)); }
	}
	const drop = (list, set) => { if (!list || !set.size) return; let n = 0; for (let i = 0; i < list.length; i++) if (!set.has(list[i])) list[n++] = list[i]; list.length = n; };
	const gap = (q, x, z) => Math.hypot(Math.max(q.x0 - x, 0, x - q.x1), Math.max(q.z0 - z, 0, z - q.z1));
	const work = [], todo = []; let turn = 0, lx = 1e9, lz = 1e9;
	const finish = q => { while (q.on.steps?.length) show(q, q.on.steps.shift()()); q.on.steps = null; for (const f of world.tileHooks) f(q, true); };
	function step() { // one small piece of building; true if there was any
		const w = work[0]; if (w) { if (w.on?.steps?.length) { show(w, w.on.steps.shift()()); if (w.on.steps.length) return true; } work.shift(); if (w.on) { w.on.steps = null; for (const f of world.tileHooks) f(w, true); } return true; }
		const q = todo.shift(); if (!q) return false; if (!q.on) { q.build(q); work.push(q); } return true;
	}
	const api = {
		items, on: true, stats: () => { const n = {}; for (const q of items) if (q.on) n[q.kind] = (n[q.kind] || 0) + 1; return { ...n, waiting: todo.length + work.length }; },
		update(p) { // p: where the player is
			if (!api.on || p.x > 5000 || !p) return; const away = p.z < SEAM - 2700; // from most of the old town nothing of it can be seen
			if (++turn % 8 === 0 || Math.hypot(p.x - lx, p.z - lz) > 60) {
				const jump = Math.hypot(p.x - lx, p.z - lz) > 200; lx = p.x; lz = p.z; todo.length = 0; const lim = viewR ? viewR() : 1;
				for (const q of items) { const d = gap(q, p.x, p.z), r = q.kind === 'block' ? q.r * lim : q.r; if (q.on) { if (d > r * 1.18 + 40 && !work.includes(q)) remove(q); } else if (!away && d < r) { q.d = d / q.r + (d < 40 ? -5 : 0) + (q.kind === 'rough' ? -.5 : 0); q.dist = d; todo.push(q); } }
				todo.sort((a, b) => a.d - b.d); for (const m of meshes) { const c = m.geometry.boundingSphere; m.visible = Math.hypot(c.center.x - p.x, c.center.z - p.z) < c.radius + 2900; }
				if (jump) api.now(p.x, p.z, 45);
			}
			const t0 = performance.now(), hurry = (work[0]?.dist ?? todo[0]?.dist ?? 1e9) < 60, limit = hurry ? 24 : 3; while (performance.now() - t0 < limit) if (!step()) break;
		},
		redo() { for (const q of items) if (q.on && !work.includes(q) && ['cross', 'block'].includes(q.kind)) remove(q); lx = 1e9; }, // the simple street props have been replaced by downloaded ones
		now(x, z, r = 60) { for (const q of items) if (!q.on && gap(q, x, z) < Math.min(r, q.r)) { q.build(q); finish(q); } }, // before somebody appears there
	};
	return api;
}
