// Draws everything outside the old town from the plan in land.js: ground, beaches, streets, bridges, hills, and the skyline seen
// from far away. What stands inside each district is in districts.js. Static parts go into world.js's batches (B, addInst).
import { takesPart } from './seasons.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import * as T from './tex.js';
import * as MD from './models.js';
import { RX, RZ, ROAD, WALK, CURB, SEGS0 as SEGS, NODES0 as NODES, neighbors, nextNode, BRIDGES, bridgeY, NORTH, SOUTH, BEACH, PATCHES, OLD as MAP, SURF, surf, setPier, inTown, DISTRICTS, landNoise } from './land.js';
import { buildDistricts } from './districts.js';
import { blockKinds } from './blocks.js';

const V3 = THREE.Vector3;
const YEL = 0xe8b923, WHT = 0xeeeeea;

// ---------------------------------------------------------------- materials
export function canvas(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; }
export const tiled = (c, srgb = true) => { const t = T.canvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!srgb) t.colorSpace = THREE.NoColorSpace; return t; };
const pictures = []; // never drawn on again: phones let go of the source (blackbox.js)
// facades: one texture tile is 4 floors high and 4 windows wide. Which windows are lit at night is worked out per window in the shader
export function facade(night, draw, o) {
	const map = tiled(canvas(1024, 1024, g => { g.scale(2, 2); draw(g, 128, false); })), mask = tiled(canvas(256, 256, (g, w) => { g.fillStyle = '#000'; g.fillRect(0, 0, w, w); draw(g, w / 4, true); }), false);
	const deep = canvas(512, 512, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); g.filter = 'blur(1.2px) invert(1)'; g.drawImage(mask.image, 0, 0, w, w); }), { lit = .4, cool = '.3', ...look } = o; // the glass lies deeper than what holds it
	const m = new THREE.MeshStandardMaterial({ map, normalMap: T.normalFrom(deep, 2.2), emissiveMap: mask, emissive: 0xffffff, vertexColors: true, metalnessMap: mask, roughnessMap: null, ...look });
	pictures.push(m.map, mask, m.normalMap);
	m.onBeforeCompile = s => {
		s.uniforms.uNight = night.glow;
		s.fragmentShader = 'uniform float uNight; float fGlass = 0.; vec2 fTilt = vec2(0.);\n' + s.fragmentShader
			.replace('#include <color_fragment>', `#include <color_fragment>
				{ vec2 u = vMapUv * 4., c = floor(u), f = fract(u); float far = 1. - smoothstep(.12, .4, max(fwidth(u.x), fwidth(u.y))), a = fract(sin(dot(c, vec2(41.3, 289.1))) * 9187.3), b = fract(a * 57.3);
				fGlass = texture2D(metalnessMap, vMapUv).r; fTilt = (vec2(a, b) - .5) * .035 * fGlass * far; // no two panes hang quite alike, so each mirrors its own bit of the city
				float blind = step(.66, a) * step(1. - (.15 + .55 * b), f.y) * fGlass * far; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.42, .41, .38) * (.8 + .3 * step(.5, fract(f.y * 26.))), blind * .55); fGlass *= 1. - .55 * blind;
				diffuseColor.rgb *= mix(1., .86 + .28 * b, fGlass * far); }`)
			.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal = normalize(normal + vec3(fTilt, 0.));')
			.replace('#include <metalnessmap_fragment>', `float metalnessFactor = metalness * fGlass;`)
			.replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(.85, roughness, texture2D(metalnessMap, vMetalnessMapUv).r);`)
			.replace('#include <roughnessmap_fragment>', '')
			.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
				{ vec2 c = floor(vEmissiveMapUv * 4.); float h = fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); totalEmissiveRadiance *= step(h, ${(lit * .7).toFixed(2)}) * uNight * (.035 + .16 * pow(fract(h * 91.7), 2.)) * mix(vec3(1., .74, .44), vec3(.72, .86, 1.), step(${cool}, h)); }`);
	};
	return m;
}
function materials(M, night) {
	const glassy = (tint, line) => (g, s, mask) => { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const k = (i * 7 + j * 13) % 5; g.fillStyle = mask ? '#fff' : tint[k]; g.fillRect(i * s + s * .02, j * s + s * .16, s * .96, s * .82); if (mask) { g.fillStyle = '#ddd'; g.fillRect(i * s, j * s, s, s * .14); } else { g.fillStyle = line; g.fillRect(i * s, j * s, s, s * .14); g.fillRect(i * s - 1, j * s, 3, s); } } };
	const lit = { metalness: .72, roughness: .1, envMapIntensity: 1.5 };
	M.glassBlue = facade(night, glassy(['#6f9ab4', '#7aa6be', '#688fa9', '#82b0c6', '#729fb8'], '#3c5464'), { ...lit, lit: .42, cool: '.16' });
	M.glassDark = facade(night, glassy(['#5a6b78', '#647683', '#53636f', '#6b7e8b', '#5e707d'], '#2a3036'), { ...lit, lit: .36, cool: '.12' });
	M.glassGold = facade(night, glassy(['#b08a4a', '#bc9654', '#a37e42', '#c49e5c', '#ac864a'], '#6a4f24'), { ...lit, lit: .4 });
	M.office = facade(night, (g, s, mask) => { if (!mask) { g.fillStyle = '#e4e1da'; g.fillRect(0, 0, s * 4, s * 4); } for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { g.fillStyle = mask ? '#fff' : ['#43525c', '#4b5b66', '#3c4a53'][(i + j * 2) % 3]; g.fillRect(i * s + 3, j * s + s * .28, s - 6, s * .5); } }, { metalness: .8, roughness: .12, lit: .45, cool: '.1' });
	M.apt = facade(night, (g, s, mask) => { // balconies behind glass, a bedroom window, a strip of wall
		if (!mask) { g.fillStyle = '#f0ede6'; g.fillRect(0, 0, s * 4, s * 4); }
		for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i += 2) {
			const x = i * s, y = j * s;
			g.fillStyle = mask ? '#fff' : '#5d7480'; g.fillRect(x + s * .1, y + s * .16, s * 1.05, s * .56); g.fillRect(x + s * 1.4, y + s * .24, s * .42, s * .42);
			if (!mask) { g.fillStyle = '#8fa4ae'; g.fillRect(x + s * .1, y + s * .56, s * 1.05, s * .22); g.fillStyle = '#dcd8ce'; g.fillRect(x, y + s * .9, s * 2, s * .06); g.strokeStyle = '#f6f4ee'; g.lineWidth = 3; for (const q of [.1, .45, .8, 1.15]) { g.beginPath(); g.moveTo(x + s * q, y + s * .16); g.lineTo(x + s * q, y + s * .72); g.stroke(); } g.strokeRect(x + s * 1.4, y + s * .24, s * .42, s * .42); g.fillStyle = '#b9b5ab'; g.fillRect(x + s * 1.46, y + s * .7, s * .26, s * .14); }
		}
	}, { metalness: .6, roughness: .15, lit: .5, cool: '.42' });
	const gr = M.grass, std = o => new THREE.MeshStandardMaterial(o);
	M.rock = std({ map: M.gravel.map, normalMap: M.gravel.normalMap, roughness: 1, vertexColors: true });
	M.giwa = std({ map: M.roof.map, normalMap: M.roof.normalMap, roughness: .6, vertexColors: true, side: THREE.DoubleSide, color: 0x9aa0a8 });
	M.solidPaint = std({ roughness: .55, vertexColors: true });
	M.thatch = std({ map: M.woodProp.map, roughness: 1, vertexColors: true, side: THREE.DoubleSide });
	M.poly = std({ roughness: .3, transparent: true, opacity: .5, vertexColors: true, side: THREE.DoubleSide, depthWrite: false }); // greenhouse film
	// layers of paint on the flat ground, each a step nearer than the one below: field, then court / track / slab, then lines
	const layer = (k, map, normalMap, n) => { M[k] = std({ map, normalMap, color: k === 'field' || k === 'slab' || k === 'base' || k === 'floor' ? 0xbcbcb4 : 0xffffff, roughness: .93, vertexColors: true, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -4 * n }); };
	const grey = tiled(canvas(512, 512, (g, w) => { g.drawImage(gr.map.image, 0, 0, w, w); const d = g.getImageData(0, 0, w, w), p = d.data; let sum = 0; for (let i = 0; i < p.length; i += 4) { p[i] = p[i + 1] = p[i + 2] = p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11; sum += p[i]; } const k = 205 / (sum / (p.length / 4)); for (let i = 0; i < p.length; i += 4) p[i] = p[i + 1] = p[i + 2] = Math.min(255, p[i] * k * .6 + 205 * .4); g.putImageData(d, 0, 0); })); // grass without its colour, so a field can be any colour
	M.earth = std({ map: grey, color: 0xbcbcb4, normalMap: gr.normalMap, roughness: .96, vertexColors: true });
	layer('floor', M.plaster.map, M.plaster.normalMap, .25); layer('base', M.plaster.map, M.plaster.normalMap, .5); layer('field', grey, gr.normalMap, 1); layer('track', M.road.map, M.road.normalMap, 2); layer('court', M.walk.map, M.walk.normalMap, 2); layer('slab', M.plaster.map, M.plaster.normalMap, 2); layer('line', null, null, 3);
	takesPart(M.earth, 'GRASS', 2); takesPart(M.field, 'GRASS', 2);
	M.pond = std({ color: 0x24505c, roughness: .06, metalness: .2, vertexColors: true });
}

// ---------------------------------------------------------------- plants and props that repeat, drawn as instances
function leafCard(kind) { // a whole tree on one card, for the thousands on the hills
	return tiled(canvas(256, 256, (g, w) => {
		let s = kind * 977 + 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
		const blob = (x, y, q, l) => { g.fillStyle = `hsl(${kind === 'x' ? 0 : [104, 88, 78][kind] + r() * 22},${30 + r() * 16}%,${l + r() * 9}%)`; g.beginPath(); g.ellipse(x, y, q, q * .62, r() * 3, 0, 7); g.fill(); };
		g.fillStyle = '#4a3a2c'; g.fillRect(w * .48, w * .62, w * .04, w * .38);
		if (kind === 0) for (let i = 0; i < 900; i++) { const t = Math.pow(r(), .75), y = w * (.03 + t * .84), half = w * (.02 + t * .36) * (.72 + .28 * Math.abs(Math.sin(t * 22))); const x = w / 2 + (r() * 2 - 1) * half; blob(x, y, 4 + t * 7, 14 + (1 - Math.abs(x - w / 2) / half) * 5 + (r() < .3 ? 8 : 0)); }
		else for (let i = 0; i < 950; i++) { const a = r() * 6.28, q = Math.sqrt(r()), x = w / 2 + Math.cos(a) * q * w * .42 * (.85 + .15 * Math.sin(a * 5)), y = w * .38 + Math.sin(a) * q * w * .33; blob(x, y, 6 + r() * 7, 17 + (w * .7 - y) / w * 20); }
	}));
}
function cardGeo(w, h, n = 3) { const l = []; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - .25, 0); g.rotateY(i * Math.PI / n); const N = g.attributes.normal; for (let k = 0; k < N.count; k++) { const v = new V3(g.attributes.position.getX(k), h * .35, g.attributes.position.getZ(k)).normalize(); N.setXYZ(k, v.x, v.y, v.z); } l.push(g); } return mergeGeometries(l); }
// painted parts: [geometry, colour, position, rotation, scale] in one geometry with vertex colours
export function painted(parts) {
	const col = new THREE.Color();
	return mergeGeometries(parts.map(([g, c, p, r, s]) => { g = MD.clean(MD.xf(g, p, r, typeof s === 'number' ? [s, s, s] : s)); const n = g.attributes.position.count, a = new Float32Array(n * 3); col.set(c); for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }), false);
}

// ---------------------------------------------------------------- ground
// covers all cells of the kinds asked for with as few rectangles as possible, in one walk over the map. kinds: { kind: which cells to leave out }
function rects(kinds, x0, z0, x1, z1) {
	const W = x1 - x0, lay = new Uint8Array(W * (z1 - z0)), out = {}, NONE = 255; for (const k in kinds) out[k] = [];
	for (let z = z0, i = 0; z < z1; z++) for (let x = x0; x < x1; x++, i++) { const k = surf(x + .5, z + .5), skip = kinds[k]; lay[i] = !skip || skip(x, z) ? NONE : k; }
	for (let z = z0, i = 0; z < z1; z++) for (let x = x0; x < x1; x++, i++) {
		const k = lay[i]; if (k === NONE) continue;
		let n = 1; while (x + n < x1 && n < 240 && lay[i + n] === k) n++;
		let b = z + 1; grow: for (let j = i + W; b < z1 && b - z < 240; b++, j += W) for (let q = 0; q < n; q++) if (lay[j + q] !== k) break grow;
		for (let j = i, w = z; w < b; w++, j += W) lay.fill(NONE, j, j + n);
		out[k].push([x, z, x + n, b]); x += n - 1; i += n - 1;
	}
	return out;
}

export function buildRegions(tools) {
	const { scene, B, M, world, night, addInst, solid, sig, boxAt, planeAt, worldUV, sign } = tools;
	materials(M, night); (world.bigPictures ??= []).push(...pictures);
	const rnd = T.rnd, box = (k, x0, y0, z0, x1, y1, z1, c = 0xffffff, uv = 4) => B.add(k, boxAt(x0, y0, z0, x1, y1, z1, uv), c), flat = (k, x0, z0, x1, z1, y, c = 0xffffff, uv = 6) => { // big ones in pieces, so each lies in its own 120 m block
		if (B.ground) return B.add(k, planeAt(x0, z0, x1, z1, y, uv), c); const nx = Math.ceil((x1 - x0) / 64), nz = Math.ceil((z1 - z0) / 64), w = (x1 - x0) / nx, d = (z1 - z0) / nz;
		for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) B.add(k, planeAt(x0 + i * w, z0 + j * d, x0 + i * w + w, z0 + j * d + d, y, uv), c);
	};
	// a sign that stands by itself: two posts and the text on both sides
	const board = (text, x, y, z, ry, w, bg, fg) => { const c = Math.cos(ry), n = Math.sin(ry); sign(text, x + n * .07, y, z + c * .07, ry, w, bg, fg); sign(text, x - n * .07, y, z - c * .07, ry + Math.PI, w, bg, fg); for (const s of [-1, 1]) { const px = x + c * s * w * .4, pz = z - n * s * w * .4; box('metal', px - .06, 0, pz - .06, px + .06, y, pz + .06, 0x8a9096); solid(px - .08, pz - .08, px + .08, pz + .08, y, 'pole'); } };
	const outside = (x, z) => x < 748 && z < 520; // the old town draws itself

	B.ground = true; // large and always there: never hidden with its block
	const R = rects({ [SURF.LAND]: outside, [SURF.WALK]: outside, [SURF.ROAD]: (x, z) => x < 725 && z < 469 }, MAP.x0, MAP.z0, MAP.x1, MAP.z1);
	for (const [x0, z0, x1, z1] of R[SURF.LAND]) flat('earth', x0, z0, x1, z1, CURB - .02, 0x86a652);
	for (const [x0, z0, x1, z1] of R[SURF.WALK]) box('walk', x0, -.2, z0, x1, CURB, z1, 0xe6e4de, 3);
	for (const [x0, z0, x1, z1] of R[SURF.ROAD]) flat('road', x0, z0, x1, z1, 0, 0xffffff, 8);
	// shores: a strip of sand, then down into the water
	const sand = (x0, z0, x1, z1) => flat('sand', x0, z0, x1, z1, -.12);
	const run = 14, drop = 2.2, tilt = Math.atan2(drop, run);
	const slope = (len, cx, cz, ry) => { const g = new THREE.PlaneGeometry(len, Math.hypot(run, drop)); g.rotateX(-Math.PI / 2 + tilt); g.translate(0, -drop / 2 - .13, run / 2); g.rotateY(ry); g.translate(cx, 0, cz); B.add('sand', worldUV(g.ni(), 6), 0xd8c8a8); };
	for (const [R, x0] of [[NORTH, 795], [SOUTH, SOUTH.x0]]) {
		const { x1, z0, z1 } = R, w = R === SOUTH;
		sand(x0 - (w ? BEACH : 0), z0 - BEACH, x1 + BEACH, z0 + 4); sand(x0 - (w ? BEACH : 0), z1 - 4, x1 + BEACH, z1 + BEACH); sand(x1 - 4, z0, x1 + BEACH, z1); if (w) sand(x0 - BEACH, z0, x0 + 4, z1);
		const a = x0 - (w ? BEACH + run : 0), b = x1 + BEACH + run; slope(b - a, (a + b) / 2, z1 + BEACH, 0); slope(b - a, (a + b) / 2, z0 - BEACH, Math.PI); slope(z1 - z0 + 2 * BEACH, x1 + BEACH, (z0 + z1) / 2, Math.PI / 2); if (w) slope(z1 - z0 + 2 * BEACH, x0 - BEACH, (z0 + z1) / 2, -Math.PI / 2);
	}

	B.ground = false;
	// ---------------------------------------------------------------- hills, lake and island
	const tint = new THREE.Color(), C = h => new THREE.Color(h);
	const col2 = new THREE.Color(), ROCK = C(0xb0a698), SAND = C(0xe6d6b0), MUD = C(0x8a7a5c), DIRT = C(0xa8926a);
	const NG = [C(0x86a652), C(0x6a8c42)];
	for (const p of PATCHES) {
		const W = p.nx + 1, h = (i, j) => p.h[Math.max(0, Math.min(p.nz, j)) * W + Math.max(0, Math.min(p.nx, i))], n = new V3(), STEP = Math.round(480 / p.step); // few big pieces: each is one draw
		const colour = (x, y, z, up) => { // from the slope and the height
			const steep = 1 - up, k = landNoise(x / 40, z / 40); tint.copy(NG[0]).lerp(NG[1], k); if (p.id === 'drill') tint.lerp(DIRT, .45 + .4 * k); if (p.id === 'rock') tint.lerp(ROCK, Math.min(.6, y / 260));
			const wet = p.type === 'isle' ? 1 - (y - .5) / .5 : p.type === 'lake' ? 1 - (y + .25) / .35 : 0; if (wet > 0) tint.lerp(p.type === 'lake' ? MUD : SAND, Math.min(1, wet));
			const a = p.id === 'rock' ? .1 : .24, r = Math.max(0, Math.min(1, (steep - a) / .12)); if (r) tint.lerp(col2.copy(ROCK).multiplyScalar(.62 + landNoise(x / 9, z / 9) * .55), r); return tint;
		};
		for (let bj = 0; bj < p.nz; bj += STEP) for (let bi = 0; bi < p.nx; bi += STEP) {
			const ni = Math.min(STEP, p.nx - bi), nj = Math.min(STEP, p.nz - bj), pos = [], nor = [], uv = [], cl = [], ix = [];
			for (let j = 0; j <= nj; j++) for (let i = 0; i <= ni; i++) { const a = bi + i, b = bj + j, x = p.x0 + a * p.step, y = h(a, b), z = p.z0 + b * p.step; n.set(h(a - 1, b) - h(a + 1, b), 2 * p.step, h(a, b - 1) - h(a, b + 1)).normalize(); pos.push(x, y, z); nor.push(n.x, n.y, n.z); uv.push(x / 6, z / 6); const c = colour(x, y, z, n.y); cl.push(c.r, c.g, c.b); }
			for (let j = 0; j < nj; j++) for (let i = 0; i < ni; i++) { const k = j * (ni + 1) + i; ix.push(k, k + ni + 1, k + 1, k + 1, k + ni + 1, k + ni + 2); }
			const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3)); g.setIndex(ix);
			const m = new THREE.Mesh(g, M.earth); m.receiveShadow = true; m.renderOrder = .5; m.userData.static = true; m.userData.ground = true; scene.add(m);
		}
	}
	// a ribbon of road over uneven ground: path = [[x, z], ...], half width, height above the ground
	function ribbon(key, path, half, y, color = 0xffffff, uv = 8, closed = false) {
		const n = path.length, geos = [], P = i => path[closed ? (i + n) % n : Math.max(0, Math.min(n - 1, i))];
		const side = i => { const a = P(i - 1), b = P(i + 1), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
		for (let i = 0; i < (closed ? n : n - 1); i++) {
			const a = P(i), b = P(i + 1), s = side(i), t = side(i + 1), V = [[a[0] + s[0] * half, a[1] + s[1] * half], [a[0] - s[0] * half, a[1] - s[1] * half], [b[0] + t[0] * half, b[1] + t[1] * half], [b[0] - t[0] * half, b[1] - t[1] * half]].map(([x, z]) => [x, y(x, z), z]);
			const g = new THREE.BufferGeometry(), v = [V[0], V[2], V[1], V[1], V[2], V[3]]; g.setAttribute('position', new THREE.Float32BufferAttribute(v.flat(), 3)); g.computeVertexNormals(); if (g.attributes.normal.getY(0) < 0) { const w = [V[0], V[1], V[2], V[1], V[3], V[2]]; g.setAttribute('position', new THREE.Float32BufferAttribute(w.flat(), 3)); g.computeVertexNormals(); }
			g.setAttribute('uv', new THREE.Float32BufferAttribute([...Array(6)].flatMap((_, k) => [g.attributes.position.getX(k) / uv, g.attributes.position.getZ(k) / uv]), 2)); geos.push(g);
		}
		for (const g of geos) B.add(key, g, color);
	}

	// ---------------------------------------------------------------- street markings, lights and trees on the new streets
	const isNew = s => s.a < 0 || !(s.h ? s.line <= 434 && s.b <= 690 : s.line <= 690 && s.b <= 434), onDeck = z => bridgeY(z);
	const mark = (h, line, a, b, off, w, c, y) => { for (let v = a; v < b; v += 24) { const e = Math.min(b, v + 24), g = h ? planeAt(v, line + off - w / 2, e, line + off + w / 2, .012) : planeAt(line + off - w / 2, v, line + off + w / 2, e, .012); B.add('mark', g, c); } };
	for (const s of SEGS) if (s.a < 0 && s.line < 690) { flat('road', s.line - ROAD - .3, s.a - 1, s.line + ROAD + .3, -14, .004); for (const o of [-ROAD - 2.2, ROAD]) flat('walk', s.line + o, s.a - 1, s.line + o + 2.2, -14, CURB, 0xe0ddd6); } // through the green belt to Seoul
	for (const s of SEGS) {
		if (!isNew(s)) continue;
		const cuts = NODES.filter(([i, j]) => s.h ? RZ[j] === s.line && RX[i] >= s.a && RX[i] <= s.b : RX[i] === s.line && RZ[j] >= s.a && RZ[j] <= s.b).map(([i, j]) => s.h ? RX[i] : RZ[j]).sort((p, q) => p - q);
		const deck = !s.h && s.a === 434 && s.b === 760;
		for (let q = 1; q < cuts.length; q++) {
			const a = cuts[q - 1] + WALK + 3, b = cuts[q] - WALK - 3, parts = deck ? [[a, 474], [746, b]] : [[a, b]];
			for (const [u, v] of parts) { for (const o of [-.12, .12]) mark(s.h, s.line, u, v, o, .12, YEL); for (const o of [-ROAD + .35, ROAD - .35]) mark(s.h, s.line, u, v, o, .15, WHT); }
			if (deck) continue;
			let n = 0; for (let v = a + 6; v < b - 4; v += 30) for (const d of [-1, 1]) {
				const w = v + (d > 0 ? 15 : 0); if (w > b - 3) continue; const x = s.h ? w : s.line + d * (ROAD + .7), z = s.h ? s.line + d * (ROAD + .7) : w;
				addInst('lamp', x, CURB, z, s.h ? d > 0 ? Math.PI : 0 : d > 0 ? -Math.PI / 2 : Math.PI / 2); world.lamps.push(s.h ? new V3(x, 6, z - d * 1.45) : new V3(x - d * 1.45, 6, z)); solid(x - .15, z - .15, x + .15, z + .15, 6, 'pole');
				if (n++ % 2 === 0 && w + 8 < b) { const tx = s.h ? w + 7 : s.line + d * 7.1, tz = s.h ? s.line + d * 7.1 : w + 7; addInst('tree', tx, CURB, tz, rnd() * 6, .8 + rnd() * .3); solid(tx - .2, tz - .2, tx + .2, tz + .2, 3, 'trunk'); }
			}
		}
	}
	const bulbs = [5.12, 4.8, 4.48];
	for (const [i, j] of NODES) {
		const x = RX[i], z = RZ[j]; if (inTown(x, z) && x < 690 && z < 434) continue;
		const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter((_, d) => nextNode(i, j, d)), full = dirs.length > 2;
		for (const [dx, dz] of dirs) {
			if (x <= 690 && z <= 434 && inTown(x + dx * 20, z + dz * 20) && !(x === 690 && dx > 0) && !(z === 434 && dz > 0)) continue; // that side is the old town's
			if (full) {
				for (let k = -4; k <= 4; k++) { const o = k * 1.05, a = WALK + .4, b = WALK + 2.8; if (dx) flat('mark', x + Math.min(dx * a, dx * b), z + o - .3, x + Math.max(dx * a, dx * b), z + o + .3, .012, WHT); else flat('mark', x + o - .3, z + Math.min(dz * a, dz * b), x + o + .3, z + Math.max(dz * a, dz * b), .012, WHT); }
				const s = WALK + 3.3, e = s + .4; if (dx) flat('mark', x + Math.min(dx * s, dx * e), z + (dx > 0 ? -ROAD : 0), x + Math.max(dx * s, dx * e), z + (dx > 0 ? 0 : ROAD), .012, WHT); else flat('mark', x + (dz < 0 ? -ROAD : 0), z + Math.min(dz * s, dz * e), x + (dz < 0 ? 0 : ROAD), z + Math.max(dz * s, dz * e), .012, WHT);
				// the light for traffic coming from that side
				const tx = -dx, tz = -dz, rx = -tz, rz = tx, px = x - tx * (WALK + 3.8) + rx * (ROAD + .9), pz = z - tz * (WALK + 3.8) + rz * (ROAD + .9), ry = Math.atan2(tz, -tx);
				addInst('signal', px, CURB, pz, ry); solid(px - .15, pz - .15, px + .15, pz + .15, 6, 'pole');
				const m = new THREE.Matrix4().makeRotationY(ry); bulbs.forEach((y, q) => sig[dx ? 'x' : 'z'].push([new V3(.28, y, 3.9).applyMatrix4(m).add(new V3(px, CURB, pz)), q, ry]));
			}
		}
	}

	// ---------------------------------------------------------------- bridges over the river
	for (const [k, b] of BRIDGES.entries()) {
		const n = 34, L = (b.z1 - b.z0) / n, col = [0xd8dcde, 0xc8483a, 0x3a6ea8, 0x3f9a6a][k], y = (x, z) => onDeck(z);
		const path = Array.from({ length: n + 1 }, (_, i) => [b.x, b.z0 + i * L]);
		ribbon('road', path, ROAD, (x, z) => onDeck(z) + .004);
		for (const o of [-.12, .12]) ribbon('mark', path.map(([x, z]) => [x + o, z]), .06, (x, z) => onDeck(z) + .02, YEL);
		for (const s of [-1, 1]) {
			ribbon('mark', path.map(([x, z]) => [x + s * (ROAD - .35), z]), .075, (x, z) => onDeck(z) + .02, WHT);
			ribbon('walk', path.map(([x, z]) => [x + s * (ROAD + 1.1), z]), 1.1, (x, z) => onDeck(z) + CURB, 0xe0ddd6, 3);
			for (let i = 0; i < n; i++) {
				const za = b.z0 + i * L, zb = za + L, ya = onDeck(za), yb = onDeck(zb), ym = (ya + yb) / 2, X = b.x + s * (ROAD + 2.3), g = (key, x, w, y0, h, c) => { const q = new THREE.BoxGeometry(w, h, L + .05), P = q.attributes.position; for (let m = 0; m < P.count; m++) { P.setX(m, P.getX(m) + x); P.setY(m, P.getY(m) + y0 + (P.getZ(m) < 0 ? ya : yb)); P.setZ(m, P.getZ(m) + (za + zb) / 2); } q.computeVertexNormals(); B.add(key, worldUV(q.ni(), 4), c); };
				g('concrete', X, .5, -.6, 1.5, 0xc9c6be); g('metal', X, .1, 1.05, .09, col); g('metal', X, .06, .62, .06, col);
				box('metal', X - .06, ym - .1, za - .06, X + .06, ym + 1.1, za + .06, col);
				solid(X - .3, za, X + .3, zb, ym + 1.05 - CURB, 'wall');
				if (za < 540 || zb > 700) box('concrete', b.x + s * (ROAD + 2.05) - .3, -2.4, za, b.x + s * (ROAD + 2.05) + .3, Math.min(ya, yb) + .1, zb, 0xb4b0a6, 5); // embankment
			}
			ribbon('concrete', path.map(([x, z]) => [x + s * 3.9, z]), 3.9, (x, z) => onDeck(z) - 1.15, 0x9a968c, 5);
		}
		for (let z = 560; z <= 680; z += 40) { box('concrete', b.x - 5.6, -4, z - 1.6, b.x + 5.6, onDeck(z) - 1, z + 1.6, 0xb8b4aa, 5); box('concrete', b.x - 7, -4, z - 2.6, b.x + 7, .4, z + 2.6, 0xa6a299, 5); }
		for (let i = 2; i < n - 1; i += 4) for (const s of [-1, 1]) { const z = b.z0 + i * L + (s > 0 ? L * 2 : 0), x = b.x + s * (ROAD + .7); addInst('lamp', x, onDeck(z), z, s > 0 ? -Math.PI / 2 : Math.PI / 2); world.lamps.push(new V3(x - s * 1.45, onDeck(z) + 6, z)); }
		if (k === 0 || k === 2) { // cable-stayed: two towers with fans of cables
			for (const z of [578, 642]) for (const s of [-1, 1]) {
				const X = b.x + s * 7.9, y0 = onDeck(z); box('concrete', X - .9, -4, z - 1.3, X + .9, y0 + 34, z + 1.3, 0xe6e4de, 5); solid(X - .9, z - 1.3, X + .9, z + 1.3, y0 + 34, 'wall');
				for (let c = 1; c <= 6; c++) for (const d of [-1, 1]) { const ez = z + d * c * 9.5; if (ez < 480 || ez > 740) continue; const ay = y0 + 33 - c * 1.6, ey = onDeck(ez) + 1, l = Math.hypot(ez - z, ay - ey), g = new THREE.CylinderGeometry(.09, .09, l, 5); g.rotateX(Math.atan2(ez - z, ey - ay)); g.translate(b.x + s * 7.4, (ay + ey) / 2, (z + ez) / 2); B.add('metal', worldUV(g.ni(), 4), 0xf2f0ea); }
				if (s > 0) box('concrete', b.x - 8.6, y0 + 26, z - .8, b.x + 8.6, y0 + 28, z + .8, 0xe6e4de, 5);
			}
		} else for (const s of [-1, 1]) for (let i = 0; i < 24; i++) { // arches above the deck
			const f = q => { const t = q / 24, z = 540 + t * 140; return [z, onDeck(z) + 1 + Math.sin(t * Math.PI) * 17]; }, [za, ya] = f(i), [zb, yb] = f(i + 1), X = b.x + s * 7.7, l = Math.hypot(zb - za, yb - ya), g = new THREE.BoxGeometry(.7, .9, l + .3); g.rotateX(-Math.atan2(yb - ya, zb - za)); g.translate(X, (ya + yb) / 2, (za + zb) / 2); B.add('metal', worldUV(g.ni(), 4), col); if (i && i % 2 === 0) box('metal', X - .06, onDeck(za), za - .06, X + .06, ya, za + .06, 0xe0e0dc);
		}
		board(b.name, b.x + ROAD + 4.6, 3.4, 470, 0, 5, '#1d5a3a', '#ffffff'); board(b.name, b.x - ROAD - 4.6, 3.4, 750, Math.PI, 5, '#1d5a3a', '#ffffff');
	}
	// quay wall lights and grass along both banks
	for (let x = -60; x < 2560; x += 26) for (const z of [742, 480]) { if (z < 500 && x < 800 || BRIDGES.some(b => Math.abs(b.x - x) < 14)) continue; addInst('tree', x + rnd() * 8, CURB, z + (z > 600 ? -6 : 0) + rnd() * 5, rnd() * 6, .9 + rnd() * .4); if (rnd() < .4) tools.bench(x + 12, z > 600 ? 733 : 484, z > 600 ? Math.PI : 0); }

	// ---------------------------------------------------------------- districts
	const movers = [], later = [], kinds = {}, mats = {}, hide = {}; world.landmarks = []; world.mountainRoad = PATCHES.find(p => p.path).path;
	const landmark = (name, x, z) => world.landmarks.push({ name, x, z });
	mats.fir = new THREE.MeshStandardMaterial({ map: leafCard(0), alphaTest: .5, side: THREE.DoubleSide, roughness: .95 });
	mats.oak = new THREE.MeshStandardMaterial({ map: leafCard(1), alphaTest: .5, side: THREE.DoubleSide, roughness: .95 });
	mats.vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8, side: THREE.DoubleSide });
	kinds.fir = { fir: cardGeo(6.4, 10) }; kinds.oak = { oak: cardGeo(7.5, 7.5) };
	const kit = buildDistricts({ ...tools, board, box, flat, ribbon, movers, later, kinds, mats, hide, painted, canvas, tiled, rnd, landmark, pier: setPier });

	blockKinds(kit); box('concrete', 1640, -3, 1939, 1780, CURB - .04, 2010, 0xb4b0a6, 5); // the bank under the road to the continent
	for (const [kind, name, x0, z0, x1, z1] of DISTRICTS) if (!['drill', 'tower', 'villas', 'gas2'].includes(kind)) world.labels.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, name, big: x1 - x0 > 150 });

	// ---------------------------------------------------------------- the skyline: plain boxes that stand in for blocks too far away to draw
	const far = {};
	for (const s of world.solids) {
		if (s.kind !== 'building' || s.noProxy || s.h < 4 || s.x1 - s.x0 < 5 || s.z1 - s.z0 < 5) continue;
		const g = boxAt(s.x0, s.gable ? 0 : CURB, s.z0, s.x1, CURB + s.h + (s.gable ? s.gable.rise * .5 : 0), s.z1, 13), n = g.attributes.position.count, c = new Float32Array(n * 3), N = g.attributes.normal, UV = g.attributes.uv;
		tint.set(s.tint ?? 0xcfc8ba); for (let i = 0; i < n; i++) { const top = N.getY(i) > .5; c.set(top ? [.55, .55, .53] : [tint.r, tint.g, tint.b], i * 3); if (top) UV.setXY(i, .001, .001); } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
		const mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2, key = Math.floor(mx / 120) + ',' + Math.floor(mz / 120) + '|' + (s.skin || 'office'); (far[key] ||= []).push(g);
	}
	for (const key in far) { const [ck, mat] = key.split('|'), [ix, iz] = ck.split(',').map(Number), m = new THREE.Mesh(mergeGeometries(far[key], false), M[mat]); m.userData.chunk = new V3(ix * 120 + 60, 0, iz * 120 + 60); m.userData.proxy = true; m.userData.static = true; m.visible = false; scene.add(m); }

	return {
		kinds, mats, hide, later, kit,
		update(t, dt, cam, inside) { if (inside) return; for (const m of movers) { if (m.off) { m.obj.visible = false; continue; } const d = Math.hypot(m.x - cam.x, m.z - cam.z), on = d < (m.r || 700); if (m.obj && m.obj.visible !== on) m.obj.visible = on; if (on) m.tick(t, dt, d); } },
		movers,
	};
}
