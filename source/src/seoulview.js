// Seoul on screen. The plain data is in seoulland.js, its shapes are made in seoulmesh.js; here they get their materials and come and go
// with the player, because a million buildings can never all exist at once. Three rings: far away one rough piece of 2 km (a painted
// ground and the higher buildings), nearer tiles of 400 m with everything that stands there, and round the player pieces of 200 m with
// kerbs, paint, lamps, trees, shop fronts and all that one can bump into. A few milliseconds of building per frame.
import { schoolAt } from './schools.js';
import { spent } from './stow.js';
import { letGo } from './blackbox.js';
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { S, E, N, P, F, KIND, COVER, CHUNK, want, forgetChunks, chunkIJ, terrain, at, coverAt, edgesNear } from './seoulland.js';
import { Buf, TILE, area, hash, drape, ground, ponds, layStreets, paint, building, baseOf, lineOf, spot, tintOf, cornerOf, within } from './seoulmesh.js';
import { facade, tiled, canvas } from './regions.js';
import { prism } from './hitbox.js';
import { SHOPS } from './seoulnames.js';
import { signMaterial, upperSigns, banners, kerbSigns } from './seoulsigns.js';
import { FUEL, GARAGE, DEALER, PUMPS, byTile, holds, walled, shopWalls } from './fronts.js';
import { SVC } from './services.js';
import { letOut } from './tenants.js';
import { exitsNear, linesAt } from './metronet.js';
import * as T from './tex.js';

const V3 = THREE.Vector3, PIECE = 200;
const FONT = '"Apple SD Gothic Neo", "Malgun Gothic", "Noto Sans KR", sans-serif';
const fit = (g, t, x, y, w, h, c) => { let s = h; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = c; do g.font = `900 ${s}px ${FONT}`; while (g.measureText(t).width > w && --s > 6); g.fillText(t, x, y); };

// ---------------------------------------------------------------- materials
function materials(M, night, light) {
	const std = o => new THREE.MeshStandardMaterial(o), K = {}, off = n => ({ polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 2 }), rep = (t, n) => { const q = t.clone(); q.repeat.set(n, n); q.needsUpdate = true; return q; };
	K.soft = std({ map: M.earth.map, normalMap: M.earth.normalMap, roughness: .96, vertexColors: true });
	K.hard = std({ map: M.lot.map, normalMap: M.lot.normalMap, roughness: .92, vertexColors: true });
	K.road = std({ map: M.road.map, normalMap: M.road.normalMap, roughnessMap: M.road.roughnessMap, roughness: .95, vertexColors: true, ...off(2) }); K.road.defines = { ...K.road.defines, SNOW_ROAD: '' };
	K.walk = std({ map: M.walk.map, normalMap: M.walk.normalMap, roughness: .88, vertexColors: true, ...off(3) });
	K.plaza = std({ map: M.walk.map, normalMap: M.walk.normalMap, roughness: .88, vertexColors: true, ...off(1) }); // squares lie under the streets that cross them
	K.mark = std({ roughness: .6, vertexColors: true, ...off(5) }); K.mark.defines = { ...K.mark.defines, SNOW_ROAD: '' };
	K.lit = [K.road, K.walk, K.plaza, K.mark]; for (const m of K.lit) { m.emissive.set(0xffd2a0); m.emissiveMap = m.map; m.emissiveIntensity = 0; } // the street lamps together: real lights only stand near the player
	K.conc = std({ map: M.concrete.map, normalMap: M.concrete.normalMap, roughness: .88, vertexColors: true, color: 0xd8d6d0 }); K.plain = std({ map: M.plaster.map, normalMap: M.plaster.normalMap, roughness: .9, vertexColors: true, color: 0xf0eee8 });
	K.gravel = std({ map: M.gravel.map, normalMap: M.gravel.normalMap, roughness: 1, vertexColors: true, ...off(2) }); K.steel = std({ roughness: .4, metalness: .7, vertexColors: true, ...off(4) });
	K.light = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); K.pond = M.pond; K.roof = std({ map: M.plaster.map, normalMap: M.plaster.normalMap, roughness: .9, vertexColors: true }); K.tiled = std({ map: M.roof.map, normalMap: M.roof.normalMap, roughness: .7, vertexColors: true, color: 0xffffff }); K.sheet = std({ map: M.sheet.map, normalMap: M.sheet.normalMap, roughness: .8, metalness: .2, vertexColors: true });
	{ // the dark grey tiles of palaces and old houses: rounded rows running down the roof
		const t = T.canvasTexture(canvas(128, 128, g => { for (let i = 0; i < 8; i++) { const G = g.createLinearGradient(i * 16, 0, i * 16 + 16, 0); G.addColorStop(0, '#303133'); G.addColorStop(.3, '#3f4042'); G.addColorStop(.62, '#85868a'); G.addColorStop(.8, '#6c6d70'); G.addColorStop(1, '#303133'); g.fillStyle = G; g.fillRect(i * 16, 0, 16, 128); } g.fillStyle = 'rgba(18,20,24,.5)'; for (let j = 0; j < 8; j++) g.fillRect(0, j * 16, 128, 2); })); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
		K.giwa = std({ map: t, roughness: .82, vertexColors: true, side: THREE.DoubleSide });
	}
	for (const k of ['office', 'apt', 'glassBlue', 'glassDark', 'glassGold']) K[k] = M[k];
	// the brick house of three or four floors that most of Seoul lives in
	K.villa = facade(night, (g, s, mask) => { if (!mask) { g.fillStyle = '#a5684c'; g.fillRect(0, 0, s * 4, s * 4); let n = 7; const r = () => (n = n * 16807 % 2147483647) / 2147483647; for (let y = 0; y < s * 4; y += 4) for (let x = (y / 4 % 2) * -6; x < s * 4; x += 12) { const v = r(); g.fillStyle = `rgb(${150 + v * 34 | 0},${92 + v * 26 | 0},${66 + v * 22 | 0})`; g.fillRect(x + .6, y + .6, 10.8, 2.9); } for (let j = 0; j < 4; j++) { g.fillStyle = '#cfc6b6'; g.fillRect(0, j * s, s * 4, s * .055); } }
		for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const w = [.62, .4, .62, .5][i], x = (i + .5 - w / 2) * s, y = (j + .26) * s, h = (i === 1 ? .34 : .5) * s; if (!mask) { g.fillStyle = '#e6e0d4'; g.fillRect(x - 5, y - 5, w * s + 10, h + 13); } g.fillStyle = mask ? '#fff' : '#51636e'; g.fillRect(x, y, w * s, h); if (!mask) { g.fillStyle = '#f2f0ea'; g.fillRect(x + w * s / 2 - 1.5, y, 3, h); g.strokeStyle = '#d8d6d0'; g.lineWidth = 2; for (let k = 1; k < 7 && i !== 1; k++) { g.beginPath(); g.moveTo(x + w * s * k / 7, y + h * .5); g.lineTo(x + w * s * k / 7, y + h); g.stroke(); } if (i === 1) { g.fillStyle = '#dcdcd8'; g.fillRect(x + 4, y + h + 14, w * s * .8, s * .16); } } } }, { metalness: .5, roughness: .2, lit: .46, cool: '.35' });
	// a building full of shops. Its signs are not painted here: seoulsigns.js hangs one for everybody who really is inside
	K.sang = facade(night, (g, s, mask) => { if (!mask) { g.fillStyle = '#d9d4ca'; g.fillRect(0, 0, s * 4, s * 4); g.strokeStyle = 'rgba(120,114,104,.28)'; g.lineWidth = 1; for (let y = 0; y < s * 4; y += s / 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(s * 4, y); g.stroke(); } for (let x = 0; x < s * 4; x += s / 4) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, s * 4); g.stroke(); } }
		for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const k = j * 4 + i, x = i * s, y = j * s; if (!mask) { g.fillStyle = '#b4aea2'; g.fillRect(x + 2, y + s * .39, s - 4, s * .52); } g.fillStyle = mask ? '#fff' : ['#4a5c66', '#40505a', '#566a74'][k % 3]; g.fillRect(x + 5, y + s * .42, s - 10, s * .46); if (mask) continue; g.fillStyle = '#e4e2dc'; g.fillRect(x + s / 2 - 1.5, y + s * .42, 3, s * .46); } }, { metalness: .5, roughness: .18, lit: .6, cool: '.4' });
	// shop fronts at street level, one picture for all of them: 8 across, 8 down, sign above and glass with a door below
	const px = light ? 1024 : 2048, py = px * FRONTROWS / 8, all = glow => (g, w) => { const q = w / 8; SHOPS.forEach(([name, bg, fg], k) => shopFront(g, k % 8 * q, (k / 8 | 0) * q, q, name, bg, fg, k, glow)); }, front = canvas(px, py, all(false)), glow = canvas(px / 2, py / 2, all(true));
	const tex = c => { const t = T.canvasTexture(c); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t; };
	K.front = std({ map: tex(front), emissiveMap: tex(glow), emissive: 0xffffff, emissiveIntensity: 0, roughness: .35, metalness: .1, vertexColors: true });
	K.sign = signMaterial(light);
	for (const k in K) K[k].name ||= k; return K;
}
const FRONTROWS = Math.ceil(SHOPS.length / 8);
function shopFront(g, x, y, q, name, bg, fg, k, glow) {
	g.save(); g.beginPath(); g.rect(x, y, q, q); g.clip(); g.fillStyle = glow ? '#000' : '#c9c4ba'; g.fillRect(x, y, q, q);
	g.fillStyle = bg; g.globalAlpha = glow ? .8 : 1; g.fillRect(x + q * .012, y + q * .03, q * .976, q * .23); g.globalAlpha = 1; fit(g, name, x + q / 2, y + q * .15, q * .9, q * .16, fg);
	const W = [['#ffe9c0', '#e8b070'], ['#eaf4ff', '#a8c4d8'], ['#fff4dc', '#d8a878'], ['#f0ffe8', '#9cc49a']][k % 4], d = [.36, .1, .62, .42][k >> 2 & 3]; g.fillStyle = glow ? W[0] : '#3c464c'; if (glow) g.globalAlpha = .55; g.fillRect(x + q * .03, y + q * .3, q * .94, q * .66);
	if (!glow) { const G = g.createLinearGradient(0, y + q * .3, 0, y + q * .96); G.addColorStop(0, W[1]); G.addColorStop(1, '#4a4a48'); g.globalAlpha = .5; g.fillStyle = G; g.fillRect(x + q * .05, y + q * .32, q * .9, q * .62); g.globalAlpha = 1; for (let i = 0; i < 9; i++) { g.fillStyle = ['#d86a4a', '#e8c860', '#6aa0c8', '#e8e4da', '#7ab07a'][(i + k) % 5]; g.fillRect(x + q * (.07 + i * .1), y + q * (.6 + (i * 7 + k) % 3 * .06), q * .06, q * .12); } g.fillStyle = '#2a2e30'; g.fillRect(x + q * d, y + q * .34, q * .24, q * .62); g.fillStyle = '#93aab4'; g.fillRect(x + q * (d + .015), y + q * .36, q * .1, q * .56); g.fillRect(x + q * (d + .125), y + q * .36, q * .1, q * .56); g.fillStyle = '#e8e6e0'; for (const v of [.05, .34, .66, .945]) if (v < d - .03 || v > d + .24) g.fillRect(x + q * v, y + q * .3, q * .012, q * .66); }
	g.restore();
}

// a board that reads the right way round from either side: two faces back to back in one mesh
function bothWays(w, h) {
	const a = new THREE.PlaneGeometry(w, h), P = [...a.attributes.position.array], N = [...a.attributes.normal.array], U = [...a.attributes.uv.array]; for (let i = 0; i < 4; i++) { P.push(-P[i * 3], P[i * 3 + 1], -.01); N.push(0, 0, -1); U.push(U[i * 2], U[i * 2 + 1]); }
	a.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); a.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); a.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); a.setIndex([0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5]); return a;
}
export function createSeoul({ scene, world, kit, isMobile, changed, addToGrid, removeFromGrid, viewR, night }) {
	const root = new THREE.Group(); scene.add(root); // everything of the city, to put it out of sight at once (down in the subway)
	const K = materials(kit.M, night, isMobile); if (isMobile) { const old = new Set(Object.values(kit.M)), pics = m => ['map', 'emissiveMap', 'normalMap', 'roughnessMap'].map(k => m?.[k]).filter(t => t?.image?.getContext), used = new Set([...old].flatMap(pics).map(t => t.source)); letGo(Object.values(K).filter(m => !old.has(m)).flatMap(pics).filter(t => !used.has(t.source))); } // the city's own walls and signs: the chip has them
	const far = isMobile ? .72 : 1, R = { near: 330 * far, tile: 1300 * far, chunk: isMobile ? 2300 : 3100 }, minL = isMobile ? 5 : 3;
	const { addInst, solid, kinds, chunkMats, propMats, bulbGeo } = kit;
	const tri = p => { const n = p.length / 2; if (n === 4 || n === 3) return n === 3 ? [0, 2, 1] : [0, 2, 1, 0, 3, 2]; const c = []; for (let i = 0; i < p.length; i += 2) c.push(new THREE.Vector2(p[i], p[i + 1])); return THREE.ShapeUtils.triangulateShape(c, []).flatMap(([a, b, d]) => [a, d, b]); };
	const heaps = (x, z) => { const m = new Map(), f = k => { let b = m.get(k); if (!b) m.set(k, b = new Buf(x, z)); return b; }; f.all = m; return f; };
	const SHADE = new Set(['giwa', 'conc', 'plain', 'roof', 'tiled', 'sheet', 'office', 'apt', 'villa', 'sang', 'glassBlue', 'glassDark', 'glassGold', 'front']), FLAT = new Set(['soft', 'hard', 'road', 'walk', 'mark', 'gravel', 'steel', 'pond']);
	function mesh(k, B, keep = false) {
		const g = new THREE.BufferGeometry(), n = B.n; g.setAttribute('position', new THREE.BufferAttribute(B.p.slice(0, n * 3), 3)); g.setAttribute('normal', new THREE.BufferAttribute(B.q.slice(0, n * 4), 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(B.u.slice(0, n * 2), 2)); g.setAttribute('color', new THREE.BufferAttribute(B.c.slice(0, n * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(n < 65536 ? new Uint16Array(B.i.subarray(0, B.m)) : B.i.slice(0, B.m), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); spent(g, !keep); // the chip has it now, and nobody changes it: the ruins and doors of the city work on other things
		const m = new THREE.Mesh(g, K[k]); m.position.set(B.ox, 0, B.oz); m.updateMatrixWorld(); m.matrixAutoUpdate = false; m.castShadow = SHADE.has(k); m.receiveShadow = k !== 'light'; m.userData.seoul = k; m.userData.noTrace = !!keep; if (FLAT.has(k)) m.renderOrder = k === 'soft' || k === 'hard' ? .6 : .5; root.add(m); return m;
	}
	const drop = m => { m.removeFromParent(); if (m.isInstancedMesh) m.dispose(); else m.geometry.dispose(); };

	// ---------------------------------------------------------------- the distance: 2 km at a time
	const chunks = new Map(), tiles = new Map(), pieces = new Map(), dx = (o, x, z, s) => Math.hypot(Math.max(o.x0 - x, 0, x - o.x0 - s), Math.max(o.z0 - z, 0, z - o.z0 - s));
	function picture(c) { // the ground as seen from an aeroplane
		const n = isMobile ? 256 : 512, k = n / CHUNK, cv = canvas(n, n, g => { const im = g.createImageData(200, 200), d = im.data; for (let q = 0; q < 40000; q++) { const t = tintOf(c.cov[q]), v = .92 + .14 * hash(q, c.i); d[q * 4] = t[0] * v * .82; d[q * 4 + 1] = t[1] * v * .82; d[q * 4 + 2] = t[2] * v * .82; d[q * 4 + 3] = 255; } const s = canvas(200, 200, h => h.putImageData(im, 0, 0)); g.drawImage(s, 0, 0, n, n);
			for (const cl of [7, 6, 5, 4, 3, 2, 1, 0]) { g.strokeStyle = cl > 5 ? 'rgba(120,120,118,.55)' : '#6a6c70'; for (const e of edgesNear(c.x0 + 1000, c.z0 + 1000, 1000)) { if (E.c[e] !== cl || E.f[e] & F.TUNNEL) continue; g.lineWidth = Math.max(.8, E.hw[e] * 2 * k); g.beginPath(); for (let i = E.p0[e]; i < E.p0[e + 1]; i++) g[i === E.p0[e] ? 'moveTo' : 'lineTo']((P.x[i] - c.x0) * k, (P.z[i] - c.z0) * k); g.stroke(); } } });
		const t = T.canvasTexture(cv); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; return t;
	}
	function* chunk(q) {
		const c = q.data, ox = c.x0 + 1000, oz = c.z0 + 1000, B = new Buf(ox, oz), H = heaps(ox, oz), parts = [], from = {}; const map = picture(c); yield;
		for (let t = 0; t < 25; t++) { const a = B.m, X = c.x0 + t % 5 * TILE, Z = c.z0 + (t / 5 | 0) * TILE, n0 = B.n; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const x = X + i * 100, z = Z + j * 100, gx = (terrain(x + 40, z) - terrain(x - 40, z)) / 80, gz = (terrain(x, z + 40) - terrain(x, z - 40)) / 80, l = 1 / Math.hypot(gx, 1, gz); B.v(x, terrain(x, z) - .4, z, -gx * l, l, -gz * l, (x - c.x0) / CHUNK, 1 - (z - c.z0) / CHUNK, 255, 255, 255); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const v = n0 + j * 5 + i; if (Z + j * 100 > S.z1 - 14) continue; B.t(v, v + 5, v + 1); B.t(v + 1, v + 5, v + 6); } parts.push([a, B.m]); }
		const list = byTile(c); for (let t = 0; t < 25; t++) { for (const b of list[t]) if (b.L >= minL || b.h > 14) building(k => H(k === 'plain' || k === 'conc' || k === 'tiled' || k === 'giwa' ? 'roof' : k), b, tri, false); for (const [k, h] of H.all) (from[k] ??= [])[t] = h.m; if (t % 4 === 3) yield; }
		if (!q.alive) { map.dispose(); return; } const m = mesh('soft', B, true); m.material = new THREE.MeshStandardMaterial({ map, roughness: .96 }); m.material.name = 'soft'; m.renderOrder = .65; m.castShadow = false; q.own = m.material; q.meshes = [m]; if (isMobile) letGo([map]); m.userData.parts = parts; m.userData.all = m.geometry.index.array.slice();
		for (const [k, h] of H.all) { if (!h.m) continue; const o = mesh(k, h, true); o.castShadow = false; let a = 0; o.userData.parts = Array.from({ length: 25 }, (_, t) => { const b = from[k][t] ?? a, r = [a, b]; a = b; return r; }); o.userData.all = o.geometry.index.array.slice(); q.meshes.push(o); yield; }
		mask(q);
	}
	function mask(q) { // leaves out the tiles that exist in full
		for (const m of q.meshes || []) { const ix = m.geometry.index, A = m.userData.all; let n = 0; m.userData.parts.forEach(([a, b], t) => { if (b > a && !tiles.get(tkey(q.i * 5 + t % 5, q.j * 5 + (t / 5 | 0)))?.done) { ix.array.set(A.subarray(a, b), n); n += b - a; } }); ix.needsUpdate = true; m.geometry.setDrawRange(0, n); m.visible = n > 0; }
	}
	const tkey = (i, j) => i * 1000 + j;

	// ---------------------------------------------------------------- 400 m with everything on it
	function* tile(q) {
		const c = q.data, x0 = q.x0, z0 = q.z0, H = heaps(x0 + TILE / 2, z0 + TILE / 2); q.meshes = []; const show = () => { for (const [k, h] of H.all) if (h.m) q.meshes.push(mesh(k, h)); H.all.clear(); for (const m of q.meshes) m.visible = !!q.done; };
		yield* ground(H('soft'), H('hard'), x0, z0); ponds(H('pond'), x0, z0); yield; areas(H, c, x0, z0); yield; show(); yield;
		q.rails = yield* layStreets({ road: H('road'), walk: H('walk'), conc: H('conc'), light: H('light'), gravel: H('gravel'), steel: H('steel') }, x0, z0, TILE, false); yield; show(); yield;
		let n = 0; for (const b of byTile(c)[q.t]) { building(H, b, tri, true); if (++n % 8 === 0) yield; } show(); yield;
		trees(q, x0, z0); if (!q.alive) return; q.done = true; for (const m of q.meshes) m.visible = true; const f = chunks.get(q.c); if (f) mask(f);
	}
	const AREA = { 1: [[120, 158, 92], 'soft'], 2: [[132, 134, 136], 'road'], 3: [[190, 190, 188], 'hard'], 4: [[150, 152, 156], 'road'], 5: [[170, 172, 174], 'road'], 6: [[214, 206, 194], 'walk'], 7: [[206, 150, 110], 'hard'], 8: [[90, 170, 196], 'hard'] };
	function areas(H, c, x0, z0) { // playing fields, car parks, runways, squares
		for (const a of c.A) { let ax = 1e9, bx = -1e9, az = 1e9, bz = -1e9; for (let i = 0; i < a.p.length; i += 2) { ax = Math.min(ax, a.p[i]); bx = Math.max(bx, a.p[i]); az = Math.min(az, a.p[i + 1]); bz = Math.max(bz, a.p[i + 1]); } if (bx < x0 || ax > x0 + TILE || bz < z0 || az > z0 + TILE) continue;
			const [col, k] = AREA[a.k] || AREA[6], T3 = a.tri ??= tri(a.p), lift = a.k === 2 ? .008 : .012; for (let i = 0; i < T3.length; i += 3) { let p = [T3[i], T3[i + 1], T3[i + 2]].flatMap(v => [a.p[v * 2], a.p[v * 2 + 1]]); for (const f of [x => x - x0, x => x0 + TILE - x, (x, z) => z - z0, (x, z) => z0 + TILE - z]) p = clip(p, f); if (p.length >= 6) drape(H(k === 'soft' || k === 'walk' ? 'plaza' : k), p, lift, col, k === 'road' ? 8 : 4); } }
	}
	const clip = (p, f) => { const o = [], n = p.length; for (let i = 0; i < n; i += 2) { const a = [p[(i + n - 2) % n], p[(i + n - 1) % n]], b = [p[i], p[i + 1]], u = f(...a), v = f(...b); if (u >= 0 !== v >= 0) { const t = u / (u - v); o.push(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t); } if (v >= 0) o.push(...b); } return o; };
	const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new V3(0, 1, 0), S0 = new V3();
	function trees(q, x0, z0) { // the woods on the hills and the trees in the parks: cards, as in the rest of the world
		const L = { wfir: [], woak: [] }, step = isMobile ? 13 : 9.5; let n = 0;
		for (let z = z0 + step / 2; z < z0 + TILE; z += step) for (let x = x0 + step / 2; x < x0 + TILE; x += step) { const a = hash(x * 3 | 0, z * 3 | 0), b = hash(z * 3 | 0, x * 3 | 0), X = x + (a - .5) * step, Z = z + (b - .5) * step, k = coverAt(X, Z); if (k !== 3 && !(k === 4 && a < .1) && !(k === 10 && a < .06)) continue; if (Z > S.z1 - 4) continue; const u = at(X, Z, 1e4); if (u.road || u.walk || u.up || byTile(q.data)[q.t].some(b => X > b.x0 && X < b.x1 && Z > b.z0 && Z < b.z1)) continue; L[hash(X * 7 | 0, 5) < .42 ? 'wfir' : 'woak'].push([X, terrain(X, Z) - .2, Z, .75 + b * .75, a * 6.28]); }
		for (const k in L) { if (!L[k].length) continue; const m = new THREE.InstancedMesh(kinds[k][k], chunkMats[k], L[k].length); L[k].forEach(([x, y, z, s, r], i) => m.setMatrixAt(i, M4.compose(new V3(x, y, z), Q.setFromAxisAngle(UP, r), S0.setScalar(s)))); m.receiveShadow = true; m.castShadow = !isMobile; m.computeBoundingSphere(); m.userData.noTrace = true; m.visible = false; root.add(m); q.meshes.push(m); }
	}

	// ---------------------------------------------------------------- 200 m to walk about in
	const bulbs = [5.12, 4.8, 4.48], H2 = Math.PI / 2;
	function* piece(q) {
		const x0 = q.x0, z0 = q.z0, cx = x0 + PIECE / 2, cz = z0 + PIECE / 2, H = heaps(cx, cz), inside = (x, z) => x >= x0 && x < x0 + PIECE && z >= z0 && z < z0 + PIECE, c = q.data; q.meshes = [];
		const near = [], sink = new Buf(cx, cz), none = { road: sink, walk: sink, light: sink, gravel: sink, steel: sink }; const rails = yield* layStreets({ ...none, conc: { ...H('conc'), wall: (...a) => H('conc').wall(...a), flat() { }, box() { }, v: () => 0, t() { } } }, x0, z0, PIECE, true); yield; const down = exitsNear(cx, cz, 175); paint(H('mark'), x0, z0, PIECE, (x, z) => down.some(e => Math.hypot(e.x - x, e.z - z) < 5)); yield;
		for (const [k, h] of H.all) if (h.m) q.meshes.push(mesh(k, h)); H.all.clear(); for (const m of q.meshes) if (m.userData.seoul === 'conc') m.castShadow = false; yield;
		const tiles4 = byTile(c)[((q.j / 2 | 0) % 5) * 5 + (q.i / 2 | 0) % 5]; for (const b of tiles4) if (inside((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) || (b.x0 + b.x1) / 2 < x0 + .001 && q.i % 2 === 0 && (b.z0 + b.z1) / 2 >= z0 && (b.z0 + b.z1) / 2 < z0 + PIECE) near.push(b); let n = 0;
		q.fronts = []; for (const b of near) { shops(H, b, q.fronts); if (++n % 6 === 0) yield; } { const told = new Set(); for (const f of q.fronts) { const sc = schoolOf(f.b), s = sc ? { name: sc, k: 4 } : SE.sightOf(f.b); if (!s || told.has(f.b) || s.k === SE.SIGHT.apt && told.has(s)) continue; told.add(f.b).add(s); const y = terrain(f.x + f.nx * .6, f.z + f.nz * .6), w = Math.min(6, Math.max(3.2, s.name.length * .42)); board(q, s.name, f.x + f.nx * .32, y + (f.s < 0 ? 3.25 : 4.4), f.z + f.nz * .32, Math.atan2(f.nx, f.nz), w, ['#1c3a5e', '#5a3a20', '#4a2a4a', '#2a5a3a', '#1c3a6e', '#0a6a5a', '#1c4a7a', '', '#4a4e56', '#8a3a1e'][s.k] || '#1c3a5e', false); } } yield; banners(H, q, { cx, cz, inside, x0, z0, ways: exitsNear(cx, cz, 175) }); q.drive = kerbSigns(H, q, { inside, fronts: q.fronts, pumps: PUMPS }); yield; const ways = exitsNear(cx, cz, 160).filter(e => inside(e.x, e.z)); for (const e of ways) wayDown(H, q, e); q.stops = c.real.stops.filter(s => inside(s[0], s[1])).map(s => busStop(H, q, s)).filter(Boolean); for (const e of edgesNear(cx, cz, 145)) for (const g of SE.ISLES.get(e)?.at || []) { const o = island(H, q, e, g, inside, c.real.stops); if (o) q.stops.push(...o); } const sig = { x: [[], [], []], z: [[], [], []] }; q.posts = walkLights(H, sig, inside, cx, cz); for (const [k, h] of H.all) if (h.m) q.meshes.push(mesh(k, h)); yield;
		// from here on with the tools of the old town, so that lamps, trees and lights are the same things as there
		const end = kit.begin({ c: new V3(cx, terrain(cx, cz), cz) }, (q.i * 977 + q.j * 131) % 60000 + 7); let e; try { furniture(q, inside, sig, near); for (const b of near) bump(b); for (const s of q.stops) for (const w of s.walls) rail(w); for (const w of q.posts) rail(w); for (const w of q.signWalls) rail(w); for (const r of rails) rail(r); for (const e of ways) for (const w of e.walls) rail(w); } finally { e = end(); }
		q.lists = e.added; const L = e.added.get(world.solids) || []; for (const s of L) if (s.parts === undefined) s.parts = null; addToGrid(L); yield;
		for (const s of e.steps) { const l = s(); for (const m of l) q.meshes.push(m); changed(l, true); yield; }
		for (const ax of ['x', 'z']) sig[ax].forEach((l, k) => { if (!l.length) return; const im = new THREE.InstancedMesh(bulbGeo, world.signals[ax][k], l.length); l.forEach(([p, ry], i) => im.setMatrixAt(i, M4.compose(p, Q.setFromAxisAngle(UP, ry), S0.setScalar(1)))); im.computeBoundingSphere(); im.userData.noTrace = true; root.add(im); q.meshes.push(im); });
		q.done = true; if (world.tileHooks) for (const f of world.tileHooks) f(q.hook = { x0, z0, x1: x0 + PIECE, z1: z0 + PIECE, on: { meshes: q.meshes } }, true);
	}
	function furniture(q, inside, sig, near) {
		q.names = q.guides = 0;
		const real = q.data.real.trees.filter(t => inside(t[0], t[1])), stop = (p, r) => q.stops.some(s => Math.hypot(s.x - p[0], s.z - p[1]) < r), byTree = p => real.some(t => Math.hypot(t[0] - p[0], t[1] - p[1]) < 9), down = exitsNear(q.x0 + 100, q.z0 + 100, 175), way = (p, r = 0) => down.some(e => { const a = (p[0] - e.x) * e.dx + (p[1] - e.z) * e.dz, b = (p[1] - e.z) * e.dx - (p[0] - e.x) * e.dz; return a > -5 - r && a < 9 + r && Math.abs(b) < 3 + r; }), house = (p, r) => near.some(b => p[0] > b.x0 - r && p[0] < b.x1 + r && p[1] > b.z0 - r && p[1] < b.z1 + r && SE.inRing(b.p, p[0], p[1], r)); // nothing grows in the way down to the subway or in a house
		for (const [x, z] of real) { const u = at(x, z, 1e4); if (u.road || u.up || stop([x, z], 3.4) || way([x, z], 1) || SE.crossAt(x, z, .8) || near.some(b => x > b.x0 - .6 && x < b.x1 + .6 && z > b.z0 - .6 && z < b.z1 + .6)) continue; addInst('tree', x, u.y, z, hash(x * 7 | 0, z * 7 | 0) * 6.28, .74 + hash(z * 7 | 0, x * 7 | 0) * .36); solid(x - .2, z - .2, x + .2, z + .2, u.y + 3, 'trunk'); }
		const pole = (x, z, y, h = 6, r = .15, kind = 'pole') => { solid(x - r, z - r, x + r, z + r, y + h, kind); };
		for (const e of edgesNear(q.x0 + 100, q.z0 + 100, 145)) {
			const cl = E.c[e]; if (cl > 6 || E.f[e] & F.TUNNEL || E.len[e] < 6) continue; const w = lineOf(e), a = cornerOf(E.a[e]).get(e * 2), b = cornerOf(E.b[e]).get(e * 2 + 1), s0 = Math.max(0, a.out[0], a.out[1]) + 3, s1 = w.len - Math.max(0, b.out[0], b.out[1]) - 3, off = w.walk > 1 ? w.hw + .55 : w.hw - .2;
			if (cl > 1 || !w.up) for (const s of [-1, 1]) { const step = cl < 6 ? 32 : 40, strip = w.dual && s < 0; let n = 0; if (cl === 6 && s > 0 || strip && (w.med < 1.3 || within(e) || SE.innerE(e))) continue; if (!strip) for (let t = s0 + 3 + (s > 0 ? step / 2 : 0); t < s1; t += step, n++) { const p = spot(w, t, s * off); if (!inside(p[0], p[1]) || stop(p, 2.6) || way(p) || SE.crossAt(p[0], p[1], .8)) continue; const u = at(p[0], p[1], 1e4), y = u.y; if (u.road && w.walk > 1 && !w.up) continue; addInst('lamp', p[0], y, p[1], Math.atan2(-s * -p[3], -s * p[2]) - H2 + H2); world.lamps.push(new V3(p[0] + s * p[3] * 1.45, y + 5.85, p[1] - s * p[2] * 1.45)); pole(p[0], p[1], y); }
				if ((strip || w.walk > 1.8) && cl > 1) for (let t = s0 + 7, k = 0; t < s1; t += isMobile ? 16 : 10.5, k++) { const p = spot(w, t, s * (w.hw + 1.05)); if (!inside(p[0], p[1]) || stop(p, 3.4) || way(p, 1) || byTree(p) || q.flags.some(f => Math.hypot(f[0] - p[0], f[1] - p[1]) < 2.8) || house(p, .8) || SE.crossAt(p[0], p[1], .8)) continue; const u = at(p[0], p[1], 1e4), y = u.y; if (u.road) continue; addInst('tree', p[0], y, p[1], hash(e, k) * 6.28, .74 + hash(k, e) * .3); solid(p[0] - .2, p[1] - .2, p[0] + .2, p[1] + .2, y + 3, 'trunk'); if (k % 5 === 2 && !strip && !way(spot(w, t + 3.5, s * (w.hw + w.walk - .5)), .5)) { const r = spot(w, t + 3.5, s * (w.hw + w.walk - .5)), o = at(r[0], r[1], 1e4).y; addInst(k % 2 ? 'bench' : 'bin', r[0], o, r[1], Math.atan2(-s * -p[3], -s * p[2])); solid(r[0] - .4, r[1] - .4, r[0] + .4, r[1] + .4, o + .7, 'prop'); } } }
			if (cl > 1 && cl < 4 && !(E.f[e] & F.LINK) && N.sig[E.b[e]] && !w.up && w.len - Math.max(0, b.in[0], b.in[1]) > 34 && q.guides < 6) { const t = Math.max(12, w.len - Math.max(0, b.in[0], b.in[1]) - 46), p = spot(w, t, w.hw + .75); if (inside(p[0], p[1])) guide(q, e, w, t, p, pole); }
			for (const [, , , c] of SE.ON.get(e) || []) { if (c.e !== e) continue; // the lights for the cars: on the right, in front of every crossing
				const one = E.f[e] & F.ONE, ways = [...c.at !== 1 && (!one || true) ? [1] : [], ...c.at !== 2 && !one || c.e2 >= 0 && c.back && c.at2 !== 1 ? [-1] : []]; if (c.r - c.l < 4.6) continue; for (const f of ways) { const o = f > 0 ? c.r + .7 : c.l - .7, d = -f * (c.w + .9), x = c.x + c.ux * d + c.nx * o, z = c.z + c.uz * d + c.nz * o; if (!inside(x, z) || at(x, z, 1e4).road || down.some(e => Math.hypot(e.x - x, e.z - z) < 3.4)) continue; const tx = c.ux * f, tz = c.uz * f, ry = Math.atan2(tz, -tx), y = at(x, z, 1e4).y; addInst('signal', x, y, z, ry); pole(x, z, y);
					if (cl < 5 && c.at) { const k = c.at === 2 ? E.b[e] : E.a[e]; let nm = ''; for (let i = N.first[k]; i < N.first[k + 1]; i++) { const o = E.name[N.list[i]]; if (o && o !== E.name[e]) nm = SE.NAMES[o]; } nm ||= SE.NAMES[E.name[e]]; if (nm && q.names++ < 6) { const h = new V3(.12, 6.35, 2.2).applyMatrix4(new THREE.Matrix4().makeRotationY(ry)); board(q, nm, x + h.x, y + h.y, z + h.z, ry + Math.PI / 2, 2.4, '#1f5fb0'); } }
					const m = new THREE.Matrix4().makeRotationY(ry); bulbs.forEach((h, i) => sig[c.axis][i].push([new V3(.28, h, 3.9).applyMatrix4(m).add(new V3(x, y, z)), ry])); } }
		}
	}
	// the blue sign over the lanes in front of a junction: where straight on, left and right lead to
	const PIPE = new THREE.CylinderGeometry(.11, .14, 1, 10), BACK = new THREE.BoxGeometry(1, 1, .08);
	function guide(q, e, w, t, p, pole) {
		const to = SE.ways3(e); if (!to.ahead?.place || !to.left && !to.right) return; q.guides++; const y = at(p[0], p[1], 1e4).y, L = Math.min(w.hw * (E.f[e] & F.ONE ? 1.1 : .75), 8), m = spot(w, t, w.hw - L + 1.6), ry = Math.atan2(-p[2], -p[3]);
		const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d'); g.fillStyle = '#1a4f9c'; g.fillRect(0, 0, 512, 256); g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 6; g.strokeRect(8, 8, 496, 240); g.lineWidth = 16; g.beginPath(); g.moveTo(256, 238); g.lineTo(256, 112); if (to.left) { g.moveTo(256, 178); g.lineTo(196, 178); } if (to.right) { g.moveTo(256, 178); g.lineTo(316, 178); } g.stroke();
		const tip = (x, z, a) => { g.save(); g.translate(x, z); g.rotate(a); g.beginPath(); g.moveTo(0, -24); g.lineTo(22, 10); g.lineTo(-22, 10); g.fill(); g.restore(); }; tip(256, 106, 0); if (to.left) tip(190, 178, -Math.PI / 2); if (to.right) tip(322, 178, Math.PI / 2);
		const say = (s, x, z, max, px) => { do g.font = `800 ${px}px "Apple SD Gothic Neo", "Malgun Gothic", system-ui, sans-serif`; while (g.measureText(s).width > max && (px -= 2) > 14); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, z); }; say(to.ahead.place, 256, 50, 440, 50); for (const [k, x] of [['left', 92], ['right', 420]]) if (to[k]) { say(to[k].place, x, 164, 142, 42); if (to[k].name && to[k].name !== to[k].place) say(to[k].name, x, 212, 142, 24); }
		const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const face = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 2.3), new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: .22, roughness: .6 })); face.material.userData.own = true;
		const add = o => { o.userData.noTrace = true; root.add(o); q.meshes.push(o); return o; }, tube = (l, x, h, z) => { const o = new THREE.Mesh(PIPE, K.steel2 ||= new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: .5, metalness: .5 })); o.userData.shared = true; o.scale.y = l; o.position.set(x, h, z); o.castShadow = true; return add(o); };
		face.position.set(m[0] - m[2] * .16, y + 6.5, m[1] - m[3] * .16); face.rotation.y = ry; add(face); const back = new THREE.Mesh(BACK, K.steel2 ||= new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: .5, metalness: .5 })); back.userData.shared = true; back.scale.set(4.66, 2.36, 1); back.position.set(m[0] - m[2] * .1, y + 6.5, m[1] - m[3] * .1); back.rotation.y = ry; add(back);
		tube(7.4, p[0], y + 3.7, p[1]); const n = spot(w, t, w.hw - L - .6), l = Math.hypot(n[0] - p[0], n[1] - p[1]); for (const h of [6, 7]) { const o = tube(l, (p[0] + n[0]) / 2, y + h, (p[1] + n[1]) / 2); o.scale.set(.6, l, .6); o.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3((n[0] - p[0]) / l, 0, (n[1] - p[1]) / l)); } pole(p[0], p[1], y, 7, .2);
	}
	// the lights for people on foot: one at either end of every crossing, red above green. They may walk when the cars of this street have to wait
	function walkLights(H, sig, inside, cx, cz) {
		const seen = new Set(), walls = [], DK = [44, 48, 54], GR = [176, 180, 184]; for (const e of edgesNear(cx, cz, 145)) for (const [, , , c] of SE.ON.get(e) || []) { if (seen.has(c)) continue; seen.add(c); const other = c.axis === 'x' ? 'z' : 'x';
			for (const s of [-1, 1]) { const o = s < 0 ? c.l - .55 : c.r + .55, a = s * (c.w + .35), x = c.x + c.ux * a + c.nx * o, z = c.z + c.uz * a + c.nz * o; if (!inside(x, z)) continue; const u = at(x, z, 1e4), y = u.y, fx = -c.nx * s, fz = -c.nz * s, f = { x, z, dx: fx, dz: fz }; // it looks across the street
				const slab = (k, a0, b0, a1, b1, y0, y1, C) => { const p = quad(f, a0, b0, a1, b1), B = H(k); for (let i = 0, j = 6; i < 8; j = i, i += 2) B.wall(p[j], p[j + 1], p[i], p[i + 1], y + y0, y + y1, y + y0, y + y1, 0, 1, 0, .4, 0, .4, C); B.flat(p, y + y1, C); };
				slab('steel', -.05, -.05, .05, .05, -.1, 3.05, GR); slab('steel', .02, -.17, .2, .17, 2.3, 3, DK); slab('steel', .2, -.17, .3, .17, 2.98, 3.02, DK); slab('steel', .03, -.09, .11, .09, 1, 1.24, [236, 184, 44]);
				const ry = Math.atan2(-fz, fx), put = (h, k) => sig[other][k].push([new V3(x + fx * .2, y + h, z + fz * .2), ry]); put(2.82, 0); put(2.48, 2); walls.push([[x - .05, z], [x + .05, z], y - .5, y + 3, .06]); } } return walls;
	}
	const CURB = .15;
	function bump(b) { // what stops people, cars and bullets: the outline of the building itself
		if (b.k === KIND.roof) return; baseOf(b); const p = b.p, parts = [], T3 = tri(p); if (p.length === 8 || p.length === 6) parts.push(prism([...p], b.y0 - 3, b.y1)); else for (let i = 0; i < T3.length; i += 3) { const q = [T3[i], T3[i + 2], T3[i + 1]].flatMap(v => [p[v * 2], p[v * 2 + 1]]); const a = area(q); if (Math.abs(a) > .05) parts.push(prism(a > 0 ? q : [q[0], q[1], q[4], q[5], q[2], q[3]], b.y0 - 3, b.y1)); }
		const s = solid(b.x0, b.z0, b.x1, b.z1, b.y1 - CURB); s.parts = parts; s.seoul = b;
	}
	function rail([p, q, y0, y1, r]) { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, w = r || .15, nx = (q[1] - p[1]) / l * w, nz = -(q[0] - p[0]) / l * w, o = [p[0] - nx, p[1] - nz, q[0] - nx, q[1] - nz, q[0] + nx, q[1] + nz, p[0] + nx, p[1] + nz], P1 = area(o) > 0 ? o : [o[6], o[7], o[4], o[5], o[2], o[3], o[0], o[1]], k = prism(P1, y0, y1), s = solid(k.x0, k.z0, k.x1, k.z1, y1 - CURB, 'wall'); s.parts = [k]; }
	const quad = (e, a0, b0, a1, b1) => { const P = (a, b) => [e.x + e.dx * a - e.dz * b, e.z + e.dz * a + e.dx * b], p = [...P(a0, b0), ...P(a1, b0), ...P(a1, b1), ...P(a0, b1)]; return area(p) > 0 ? p : [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]]; };
	const board = (q, text, x, y, z, ry, w, bg, both = true) => { const t = T.signTexture(text, bg, '#ffffff'), m = new THREE.Mesh(both ? bothWays(w, w / 4) : new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .35, roughness: .5 })); m.material.userData.own = true; m.position.set(x, y, z); m.rotation.y = ry; m.userData.noTrace = true; root.add(m); q.meshes.push(m); };
	const middle = (x, z) => { for (const e of edgesNear(x, z, 30)) { const g = SE.ISLES.get(e); if (!g) continue; const o = SE.project(SE.rightWay(e), x, z); if (o.d < E.hw[e] + E.med[e] + 1 && o.side < E.hw[e] * .3 && g.at.some(([a, b]) => o.s > a - 25 && o.s < b + 25)) return true; } return false; };
	function island(H, q, e, [t0, t1], inside, stops) { // two long roofs, benches, the name and the numbers of the buses
		const g = SE.ISLES.get(e), w = lineOf(e), out = [], c = spot(w, (t0 + t1) / 2, 0); let name = '', bd = 60; for (const s of stops) { const d = Math.hypot(s[0] - c[0], s[1] - c[1]); if (d < bd && s[2]) { bd = d; name = s[2]; } }
		for (const t of [t0 + 11, t1 - 11]) { const m = spot(w, t, g.b + g.G / 2 - w.hw); if (!inside(m[0], m[1])) continue; const f = { x: m[0], z: m[1], dx: m[2], dz: m[3] }, y = at(m[0], m[1], 1e4).y, h = g.G / 2, K0 = [58, 64, 70], W = [220, 224, 226], walls = [], end = (a, b) => [f.x + f.dx * a - f.dz * b, f.z + f.dz * a + f.dx * b];
			const slab = (k, a0, b0, a1, b1, y0, y1, c) => { const p = quad(f, a0, b0, a1, b1), B = H(k); for (let i = 0, j = 6; i < 8; j = i, i += 2) B.wall(p[j], p[j + 1], p[i], p[i + 1], y + y0, y + y1, y + y0, y + y1, 0, 1, 0, .4, 0, .4, c); B.flat(p, y + y1, c); B.flat([p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], y + y0, c, 4, -1); };
			slab('conc', -7, -h + .1, 7, h, 2.75, 2.9, W); slab('steel', -7, -h + .05, 7, -h + .12, 2.6, 2.9, [40, 90, 170]); for (const a of [-6, -2, 2, 6]) { slab('steel', a - .06, h - .5, a + .06, h - .38, 0, 2.75, K0); walls.push([end(a - .06, h - .44), end(a + .06, h - .44), y - .4, y + 2.7, .06]); }
			for (const a of [-4, 4]) { slab('conc', a - 1.2, h - .85, a + 1.2, h - .5, .4, .48, [150, 104, 66]); for (const k of [-1, .92]) slab('steel', a + k, h - .75, a + k + .08, h - .6, 0, .4, K0); walls.push([end(a - 1.2, h - .67), end(a + 1.2, h - .67), y - .4, y + .48, .18]); }
			const s = end(0, -h - .0), r = Math.atan2(f.dz, -f.dx); board(q, name || '버스정류장', s[0], y + 2.45, s[1], r, 2.2, '#1d5fa8'); const u = end(7.2, 0); board(q, name || '버스정류장', u[0], y + 2.45, u[1], Math.atan2(f.dx, f.dz), 1.8, '#1d5fa8'); out.push({ x: m[0], z: m[1], walls }); }
		return out;
	}
	function busStop(H, q, [x, z, name]) { if (middle(x, z)) return null; // those stand on an island in the street
	 // glass, a bench, a roof and the real name, on the kerb of the street it belongs to
		let s = -1, sd = 28; SE.stretches(x, z, (i, d) => { const e = P.e[i], c = E.c[e]; if (c > 1 && c < 7 && !(E.f[e] & F.TUNNEL) && !SE.lifted(i) && d - E.hw[e] * .5 < sd) { s = i; sd = d - E.hw[e] * .5; } }); if (s < 0) return null;
		const e = P.e[s], l = Math.hypot(P.x[s + 1] - P.x[s], P.z[s + 1] - P.z[s]) || 1; let dx = (P.x[s + 1] - P.x[s]) / l, dz = (P.z[s + 1] - P.z[s]) / l; const t = Math.max(0, Math.min(l, (x - P.x[s]) * dx + (z - P.z[s]) * dz)); if ((x - P.x[s]) * -dz + (z - P.z[s]) * dx < 0) { dx = -dx; dz = -dz; } // now the kerb lies to the right: across = (-dz, dx)
		const mx = P.x[s] + (P.x[s + 1] - P.x[s]) * t / l, mz = P.z[s] + (P.z[s + 1] - P.z[s]) * t / l, wide = E.f[e] & F.DUAL && (z - P.z[s]) * (P.x[s + 1] - P.x[s]) - (x - P.x[s]) * (P.z[s + 1] - P.z[s]) < 0 ? E.med[e] > 2.2 : E.walk[e] > 2.4, o = E.hw[e] + (wide ? 1.15 : .35), [X, Z] = [0, 5, -5, 9, -9, 13, -13].map(v => [mx - dz * o + dx * v, mz + dx * o + dz * v]).find(p => !SE.crossAt(p[0], p[1], 3) && !at(p[0], p[1], 1e4).road) || [mx - dz * o, mz + dx * o], u = at(X, Z, 1e4); if (u.road && wide) return null; const y = u.y, W = [214, 218, 220], K0 = [58, 64, 70], f = { x: X, z: Z, dx, dz }, slab = (k, a0, b0, a1, b1, y0, y1, c) => { const p = quad(f, a0, b0, a1, b1), B = H(k); for (let i = 0, j = 6; i < 8; j = i, i += 2) B.wall(p[j], p[j + 1], p[i], p[i + 1], y + y0, y + y1, y + y0, y + y1, 0, 1, 0, .4, 0, .4, c); B.flat(p, y + y1, c); B.flat([p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], y + y0, c, 4, -1); }, end = (a, b) => [X + dx * a - dz * b, Z + dz * a + dx * b], walls = [], ry = Math.atan2(dz, -dx);
		if (wide) { for (const a of [-2, 1.92]) slab('steel', a, .62, a + .08, .7, 0, 2.5, K0); slab('steel', -2, .64, 2, .68, .35, .42, K0); slab('steel', -2, .64, 2, .68, 2.05, 2.12, K0); slab('conc', -2.2, -.6, 2.2, .9, 2.5, 2.62, K0); slab('conc', -1.4, .2, 1.4, .58, .4, .48, [150, 104, 66]); for (const a of [-1.2, 1.1]) slab('steel', a, .32, a + .08, .46, 0, .4, K0); walls.push([end(-2, .66), end(2, .66), y - .5, y + 2.4], [end(-1.4, .4), end(1.4, .4), y - .5, y + .48, .18]); const [bx, bz] = end(0, -.62); if (name) board(q, name, bx, y + 2.32, bz, ry, 1.5, '#1d5fa8'); }
		const a = wide ? 2.7 : 0; slab('steel', a - .04, -.04, a + .04, .04, 0, 2.9, W); walls.push([end(a - .06, 0), end(a + .06, 0), y - .5, y + 2.9, .06]); const [sx, sz] = end(a, 0); board(q, name || '버스정류장', sx, y + 2.72, sz, Math.atan2(dx, dz), 1.2, '#2a8a4a'); return { x: X, z: Z, walls };
	}
	function wayDown(H, q, e) { // the way down to the subway: walls, a roof in the colour of the line, dark steps and the name
		const y = at(e.x, e.z, 1e4).y, L = linesAt(e.st), C = new THREE.Color(L[0].color), col = [C.r, C.g, C.b].map(v => Math.min(255, v * 255 | 0)), slab = (k, a0, b0, a1, b1, y0, y1, c) => { const p = quad(e, a0, b0, a1, b1), B = H(k); for (let i = 0, j = 6; i < 8; j = i, i += 2) B.wall(p[j], p[j + 1], p[i], p[i + 1], y + y0, y + y1, y + y0, y + y1, 0, 1, 0, .4, 0, .4, c); B.flat(p, y + y1, c); B.flat([p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], y + y0, c, 4, -1); };
		const W = [214, 214, 208], end = (a, b) => [e.x + e.dx * a - e.dz * b, e.z + e.dz * a + e.dx * b]; for (const b of [-1.2, 1.08]) { slab('conc', -3, b, 2.6, b + .12, -.6, 1.05, W); slab('steel', -3, b + .04, 2.6, b + .08, 1.9, 1.96, [200, 205, 208]); for (const a of [-2.9, -1.1, .7, 2.5]) slab('steel', a, b + .03, a + .08, b + .09, 1.05, 2.5, [200, 205, 208]); } slab('conc', -3.12, -1.2, -3, 1.2, -.6, 2.5, W); slab('mark', -3.3, -1.4, 2.9, 1.4, 2.5, 2.68, col);
		for (let k = 0; k < 9; k++) H('light').flat(quad(e, 2 - k * .56, -1.08, 2.56 - k * .56, 1.08), y + .03, [20, 16, 13, 10, 8, 6, 4, 3, 2].slice(k, k + 1).flatMap(v => [v, v, v])); slab('steel', 2.72, -1.36, 2.86, -1.22, 0, 3.4, [200, 205, 208]);
		e.walls = [[end(-3, -1.14), end(2.6, -1.14), y - 1, y + 2.5], [end(-3, 1.14), end(2.6, 1.14), y - 1, y + 2.5], [end(-3.06, -1.2), end(-3.06, 1.2), y - 1, y + 2.5]];
		const put = (text, a, b, h, w, bg) => { const t = T.signTexture(text, bg, '#ffffff'), m = new THREE.Mesh(bothWays(w, w / 4), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .35, roughness: .5 })); const [x, z] = end(a, b); m.material.userData.own = true; m.position.set(x, y + h, z); m.rotation.y = Math.atan2(e.dx, e.dz); m.userData.noTrace = true; root.add(m); q.meshes.push(m); };
		put(`${e.st.name}역${e.n ? ' ' + e.n : ''}`, 2.93, 0, 2.95, 2.6, L[0].color); put(L.length > 1 ? L.slice(0, 3).map(l => l.name).join(' · ') : L[0].name, 2.9, -1.29, 3.6, 1.6, L[0].color);
	}
	// ---------------------------------------------------------------- the doors: a shop, an office or a stairwell behind every front
	const TR = ['retail', 'retail', 'retail', 'retail', 'cafe', 'cafe', 'cafe', 'cafe', ...Array(8).fill('food'), 'bank', 'bank', 'medical', 'medical', 'dental', 'medical', 'clothes', 'clothes', 'clothes', 'clothes', 'retail', 'shop', 'retail', 'police', 'club', 'karaoke', 'karaoke', 'barber', 'barber', 'barber', 'hotel', 'hotel', 'medical', 'workshop', 'workshop', 'electronics', 'electronics', 'gym', 'gym', 'pc', 'music', 'shop', 'library', 'shop', 'shop', 'office', 'office', 'shop', 'shop', 'dojo', 'academy', 'academy', 'retail', 'food', 'food', 'food', 'retail', 'food', 'dealer', 'guns', 'workshop', 'play'], LOBBY = { [KIND.shop]: '상가', [KIND.mall]: '상가', [KIND.hotel]: '호텔', [KIND.apt]: '아파트', [KIND.villa]: '빌라', [KIND.house]: '주택', [KIND.office]: '오피스', [KIND.hospital]: '응애병원', [KIND.school]: '학교', [KIND.civic]: '관공서', [KIND.plant]: '공장', [KIND.church]: '교회', [KIND.station]: '역 사무소', [KIND.hanok]: '한옥' };
	const schoolOf = b => b.k === KIND.school && schoolAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)?.name || '';
	const TYPES = { [KIND.apt]: 'lobby', [KIND.villa]: 'lobby', [KIND.house]: 'house', [KIND.hanok]: 'house', [KIND.church]: 'church' }, TRADE = { [KIND.hospital]: 'medical', [KIND.school]: 'school', [KIND.plant]: 'depot' }, rooms = new Map();
	function fit(f, w, deep) { // the largest room behind this door that stays within the walls, if a room of a usable size does
		const ok = (w, d) => { for (let v = .5; v <= d + .5; v += .5) for (const u of [-.5, -.25, 0, .25, .5]) if (!holds(f.b.p, f.x - f.nx * v - f.nz * u * w, f.z - f.nz * v + f.nx * u * w)) return false; return true; };
		let best = null; for (let a = w; a >= 8; a -= 1) for (let d = deep; d >= 7; d -= .5) if (ok(a + .6, d)) { if (!best || a * d > best[0] * best[1]) best = [a, d]; break; } return best || [8, 7.5];
	}
	function schoolRoom(f, area) { // a school: as long as the house, and low wide halls are gyms
		const b = f.b, H = b.y1 - b.y0, floors = Math.max(1, Math.round(H / 3.6)), side = Math.max(b.x1 - b.x0, b.z1 - b.z0), gym = H > 5 && H < 14.5 && area > 340 && area < 1500 && (floors < 3 || area / side / side > .42), [w, deep] = fit(f, gym ? 28 : 40, gym ? 20 : 12.5);
		const big = gym && w >= 14 && deep >= 10; return { w, deep, floors: big ? 1 : floors, school: { k: schoolAt((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2)?.k || 0, gym: big ? Math.min(6.4, H - .5) : 0 } };
	}
	function useOf(b, name) { // what kind of house it is, for the floors above the street (floorplan.js)
		if (b.k === KIND.shop || b.k === KIND.school) return ''; const has = r => r.test(name), s = SE.sightOf(b)?.k;
		if (s === SE.SIGHT.museum) return 'museum'; if (s === SE.SIGHT.library || has(/도서관/)) return 'library'; if (has(/보건소/)) return 'health'; if (s === SE.SIGHT.hospital || b.k === KIND.hospital) return 'hospital';
		if (s === SE.SIGHT.civic || b.k === KIND.civic) return has(/지구대|파출소|치안센터/) ? 'box' : has(/경찰/) ? 'police' : has(/소방|안전센터/) ? 'fire' : has(/우체국|우편/) ? 'post' : has(/법원|검찰/) ? 'court' : has(/주민센터|행정복지/) ? 'community' : 'hall';
		return { [KIND.hotel]: 'hotel', [KIND.office]: 'office', [KIND.plant]: 'plant', [KIND.mall]: 'mall', [KIND.station]: 'station' }[b.k] || '';
	}
	const FRONT = { hospital: 'medical', health: 'medical', community: 'civil', hall: 'civil', court: 'civil', police: 'police', box: 'police', fire: 'fire', post: 'post', library: 'library', museum: 'gallery', hotel: 'hotel', plant: 'depot' };
	function roomOf(f) { // the building of the old town that this door stands for; made when somebody comes near
		const key = Math.round(f.x * 5) * 1e6 + Math.round(f.z * 5); let r = rooms.get(key); if (r) return r; const b = f.b, d = SHOPS[f.s], S_ = !d && b.k === KIND.school ? schoolRoom(f, Math.abs(area(b.p))) : null, name = d ? d[0] : schoolOf(b) || SE.sightOf(b)?.name || LOBBY[b.k] || '건물', use = useOf(b, name), hall = !d && FRONT[use], [w, deep] = S_ ? [S_.w, S_.deep] : hall || f.s === DEALER ? fit(f, 18, 14) : f.s === 56 || f.s === 57 ? fit(f, 16, 12) : fit(f, Math.max(8, Math.min(18, f.w * 1.7)), Math.min(12, Math.max(7.5, Math.abs(area(b.p)) / Math.max(6, f.l)))), H = b.y1 - b.y0, yaw = Math.atan2(f.nx, f.nz), y = at(f.x + f.nx, f.z + f.nz, b.y0 + 1.5).y;
		r = { seoul: b, at: [f.x, f.z], wide: f.l || f.w, x0: f.x - w / 2, x1: f.x + w / 2, z0: f.z - deep, z1: f.z, front: 0, yaw, door: new V3(f.x + f.nx * 1.3, 0, f.z + f.nz * 1.3), floors: Math.max(1, Math.min(120, Math.round(H / (b.k === KIND.apt || b.k === KIND.villa ? 2.95 : 3.6)))), fh: 3.2, name: d ? d[0] : schoolOf(b) || SE.sightOf(b)?.name || LOBBY[b.k] || '건물', type: d ? 'shop' : TYPES[b.k] || 'shop', trade: d ? TR[f.s] : [, , 'gallery', 'library', , 'medical'][SE.sightOf(b)?.k] || TRADE[b.k] || (TYPES[b.k] ? undefined : 'office'), title: d ? d[0] : schoolOf(b) || SE.sightOf(b)?.name || LOBBY[b.k] || '건물', y };
		const rx = f.x - f.nx * 1.7, rz = f.z - f.nz * 1.7; if (b.k !== KIND.church && b.k !== KIND.house && b.k !== KIND.hanok) r.roof = Object.assign(new V3(rx, b.y1 + .05, rz), { yaw: yaw + Math.PI }); if (rooms.size > 60) rooms.delete(rooms.keys().next().value); r.use = use; if (d) { r.svc = SVC[f.s]; r.ac = f.s === 56 ? 'english' : f.s === 57 ? 'math' : null; } if (letOut(b)) { r.floors = b.L; r.fh = b.h / b.L; r.up = fit(f, 17, 12); } if (hall) { r.type = 'shop'; r.trade = hall; } if (S_) { r.floors = S_.floors; r.school = S_.school; } rooms.set(key, r); return r;
	}
	function doorsNear(p, r = 3) { const o = [...rooms.values()].filter(b => Math.hypot(b.door.x - p.x, b.door.z - p.z) < 40), i = Math.floor((p.x - S.x0) / PIECE), j = Math.floor((p.z - S.z0) / PIECE); for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) for (const f of pieces.get(tkey(i + a, j + b))?.fronts || []) if (Math.hypot(f.x + f.nx * 1.3 - p.x, f.z + f.nz * 1.3 - p.z) < r) { const q = roomOf(f); if (!o.includes(q)) o.push(q); } return o; }
	function entrance(H, b, fronts) { // houses without shops: a glass door under a small roof on the side of the street
		if (b.k === KIND.roof) return; baseOf(b); const p = b.p, n = p.length; let best = null; for (let i = 0, j = n - 2; i < n; j = i, i += 2) { const ex = p[i] - p[j], ez = p[i + 1] - p[j + 1], l = Math.hypot(ex, ez); if (l < 3) continue; const nx = ez / l, nz = -ex / l, mx = p[j] + ex / 2, mz = p[j + 1] + ez / 2; let open = 40; SE.stretches(mx + nx * 3, mz + nz * 3, (v, d) => { if (!SE.lifted(v)) open = Math.min(open, d); }); const w = b.k === KIND.school ? open * .2 - Math.min(l, 45) : open - Math.min(l, 14) * .3; if (w > 38 || best && w >= best.w0) continue; for (const t of l > 5 ? [0, -.25, .25] : [0]) { const X = mx + ex * t, Z = mz + ez * t; if (!walled(b, X, Z, nx, nz)) { best = { w0: w, x: X, z: Z, nx, nz, l }; break; } } }
		if (!best || best.w0 > 38) return; const { x, z, nx, nz } = best, y = terrain(x + nx * .6, z + nz * .6), tx = -nz, tz = nx, w = b.k === KIND.villa || b.k === KIND.house ? .65 : 1.5, P = (a, o) => [x + tx * a + nx * o, z + tz * a + nz * o], face = (a0, a1, o, y0, y1, c) => { const [ax, az] = P(a0, o), [bx, bz] = P(a1, o); H('mark').wall(ax, az, bx, bz, y + y0, y + y1, y + y0, y + y1, 0, 1, 0, 1, 0, 1, c); };
		face(-w - .12, w + .12, .05, -.4, 2.5, [206, 204, 198]); face(-w, -.03, .09, .02, 2.36, [46, 60, 70]); face(.03, w, .09, .02, 2.36, [46, 60, 70]); const c = [...P(-w - .4, .02), ...P(w + .4, .02), ...P(w + .4, 1.1), ...P(-w - .4, 1.1)], q = area(c) > 0 ? c : [c[6], c[7], c[4], c[5], c[2], c[3], c[0], c[1]]; for (let i = 0, j = 6; i < 8; j = i, i += 2) H('conc').wall(q[j], q[j + 1], q[i], q[i + 1], y + 2.55, y + 2.72, y + 2.55, y + 2.72, 0, 1, 0, .1, 0, .1, [190, 188, 182]); H('conc').flat(q, y + 2.72, [190, 188, 182]); H('conc').flat([q[6], q[7], q[4], q[5], q[2], q[3], q[0], q[1]], y + 2.55, [170, 168, 162], 4, -1);
		fronts.push({ x, z, nx, nz, w: 6, l: best.l, b, s: -1 });
	}
	function shops(H, b, fronts) { // glass and signs on every side that looks onto a street
		if (b.from > 1) return; // a part of a building high up
		if (b.k !== KIND.roof) baseOf(b); const walls = shopWalls(b); if (!walls) return entrance(H, b, fronts);
		for (const w of walls) for (const { x1, z1, x2, z2, x, z, s } of w.parts) { const { nx, nz, l, m } = w, h = Math.min(3.5, b.h - .1), o = .1, y = Math.max(terrain(x1, z1), terrain(x2, z2)) - .02, U = s % 8 / 8 + .002, V = 1 - (s / 8 | 0) / FRONTROWS - .002, W = .125 - .004, T_ = 1 / FRONTROWS - .004; H('front').wall(x1, z1, x2, z2, y - .4, y + h, y - .4, y + h, U + W, U, V - T_, V, V - T_, V, [255, 255, 255]); H('front').flat([x1, z1, x2, z2, x2 - nx * o, z2 - nz * o, x1 - nx * o, z1 - nz * o], y + h, [170, 168, 160], 1e6); fronts.push({ x, z, nx, nz, w: l / m, l, b, s }); }
		upperSigns(H, b, walls);
	}

	// ---------------------------------------------------------------- coming and going
	const gone = q => { q.alive = false; if (q.hook) for (const f of world.tileHooks) f(q.hook, false); const ms = q.meshes || []; for (const m of ms) if (m.userData.propKey) prune(world.instanced[m.userData.propKey], new Set([m])); const kitMade = ms.filter(m => m.userData.chunk); if (kitMade.length) changed(kitMade, false); for (const m of ms) { if (m.material.userData.own) { m.material.map?.dispose(); m.material.dispose(); prune(world.signMats, new Set([m.material])); } drop(m); } q.own?.map.dispose(); q.own?.dispose(); if (q.lists) { removeFromGrid(q.lists.get(world.solids) || []); for (const [list, L] of q.lists) prune(list, new Set(L)); } q.meshes = []; };
	const prune = (list, set) => { if (!list || !set.size) return; let n = 0; for (let i = 0; i < list.length; i++) if (!set.has(list[i])) list[n++] = list[i]; list.length = n; };
	const LEVELS = [ // which pieces there are, how big, how far they reach, how they are made
		{ map: chunks, size: CHUNK, make: chunk, r: () => R.chunk, key: (i, j) => i * 100 + j, data: (i, j) => [i, j] }, { map: tiles, size: TILE, make: tile, r: () => R.tile, key: tkey, data: (i, j) => [Math.floor(i / 5), Math.floor(j / 5)] }, { map: pieces, size: PIECE, make: piece, r: () => Math.min(420, R.near * viewR()), key: tkey, data: (i, j) => [Math.floor(i / 10), Math.floor(j / 10)] },
	];
	let work = [], tick = 0, lx = 1e9, lz = 1e9;
	function plan(x, z) {
		work = work.filter(w => w.q.alive); for (const [lv, L] of LEVELS.entries()) { const r = L.r(), s = L.size;
			for (const [k, q] of L.map) if (dx(q, x, z, s) > r * 1.12 + 30) { L.map.delete(k); gone(q); if (lv === 1) { const f = chunks.get(q.c); if (f) mask(f); } }
			for (let j = Math.floor((z - r - S.z0) / s); j <= Math.floor((z + r - S.z0) / s); j++) for (let i = Math.floor((x - r - S.x0) / s); i <= Math.floor((x + r - S.x0) / s); i++) { if (i < 0 || j < 0) continue; const k = L.key(i, j); if (L.map.has(k)) continue; const x0 = S.x0 + i * s, z0 = S.z0 + j * s; if (x0 >= S.x1 || z0 >= S.z1) continue; const o = { x0, z0 }, d = dx(o, x, z, s); if (d > r) continue; const [ci, cj] = L.data(i, j), c = want(ci, cj); if (!c || c.then) continue;
				const q = { i, j, x0, z0, data: c, c: ci * 100 + cj, t: (j % 5) * 5 + i % 5, alive: true, meshes: [] }; L.map.set(k, q); work.push({ q, lv, run: L.make(q) }); } }
		for (const w of work) w.d = dx(w.q, x, z, LEVELS[w.lv].size) / [6, 1.6, 1][w.lv] - (w.lv === 1 ? 120 : 0); work.sort((a, b) => a.d - b.d); forgetChunks(x, z, R.chunk + 900);
	}
	const go = w => { let r; try { r = w.run.next(); } catch (e) { console.error('seoul', e); r = { done: true }; } if (r.done || !w.q.alive) work.splice(work.indexOf(w), 1); };
	const api = {
		doorsNear, root,
		// drive-in services by the kerb: [sign, x, z]
		driveIn(p, r = 14) { let best = null; const i = Math.floor((p.x - S.x0) / PIECE), j = Math.floor((p.z - S.z0) / PIECE); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const q of pieces.get(tkey(i + a, j + b))?.drive || []) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < r) { r = d; best = q; } } return best; },
		on: true, K, R, chunks, tiles, pieces, stats: () => ({ chunks: chunks.size, tiles: tiles.size, pieces: pieces.size, waiting: work.length }),
		get busy() { return work.length > 0; },
		update(p) {
			K.front.emissiveIntensity = night.value * 1.1; K.sign.emissiveIntensity = night.value * .75; for (const m of K.lit) m.emissiveIntensity = night.value * (world.power ?? 1) * (m === K.mark ? .16 : m === K.road ? .85 : .3); K.light.color.setScalar(1.3); if (!api.on || p.x > 5000) return; const jump = Math.hypot(p.x - lx, p.z - lz) > 300;
			if (++tick % 10 === 0 || jump) { lx = p.x; lz = p.z; plan(p.x, p.z); }
			const t0 = performance.now(), w = work[0], limit = w && w.d < 40 ? 14 : 4; while (work.length && performance.now() - t0 < limit) go(work[0]);
		},
		redo() { for (const [k, q] of pieces) { pieces.delete(k); gone(q); } }, // the simple street furniture has been replaced by downloaded models
		async ready(x, z, r = 260) { // everything close to a place, before somebody appears there
			await Promise.all([-1, 0, 1].flatMap(j => [-1, 0, 1].map(i => want(Math.floor((x - S.x0) / CHUNK) + i, Math.floor((z - S.z0) / CHUNK) + j)))); lx = x; lz = z; plan(x, z); let n = 0; for (const w of [...work]) if (w.lv && dx(w.q, x, z, LEVELS[w.lv].size) < r) while (work.includes(w)) { go(w); if (++n % 6 === 0) await new Promise(f => setTimeout(f)); }
		},
	};
	return api;
}
