// What every indoor room is made of: materials with scanned surfaces, a kit that merges parts, real furniture models (Poly Haven,
// assets/room/, fetched when a room needs them), and the light of a room, worked out once on the way in.
//   kit()                 add(material, geometry, x, y, z, rx, ry, rz) and real(model, x, y, z, turn, size); build() = one mesh per material
//                         material 'dye:#aabbcc' = cloth and 'gloss:#aabbcc' = plastic or paint in any colour, all in one draw
//   need(names)           fetches models; have(names) says whether they are here
//   place(group, list)    puts many copies of built pieces into a group, one instanced draw per material
//   lightOf(room)         how much lamp light reaches a point, for colouring floor and walls (soft shadows under furniture)
//   reflections(...)      a small picture of the room for everything shiny in it
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import * as T from './tex.js';
import * as MD from './models.js';
import { load } from './assets.js';

const M4 = THREE.Matrix4, V3 = THREE.Vector3;
let small = false; export const setSmall = v => { small = v; }; // phones: half-size textures, fewer models kept

// ---------------------------------------------------------------- scanned surfaces, fetched the first time anyone goes indoors
const waiting = []; let open = false;
function scan(file, srgb, tint = '#808080') {
	const c = document.createElement('canvas'); c.width = c.height = 4; const g = c.getContext('2d'); g.fillStyle = tint; g.fillRect(0, 0, 4, 4);
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace;
	const go = () => new THREE.TextureLoader().load('assets/tex/' + file + '.webp', q => {
		let i = q.image; if (small && i.width > 512) { const s = document.createElement('canvas'); s.width = i.width / 2; s.height = i.height / 2; s.getContext('2d').drawImage(i, 0, 0, s.width, s.height); i = s; }
		t.dispose(); t.image = i; t.needsUpdate = true;
	}, undefined, () => { });
	open ? go() : waiting.push(go); return t;
}
export function openSurfaces() { if (open) return; open = true; for (const f of waiting.splice(0)) f(); }
const _s = {};
const surf = (n, mean) => _s[n] ||= { map: scan('in_' + n + '_c', true, mean), normalMap: scan('in_' + n + '_n', false, '#8080ff') };
const rough = n => _s[n + '_r'] ||= scan('in_' + n + '_r', false, '#909090');
const photos = () => _s.photos ||= scan('in_photos', true, '#50606a');

// ---------------------------------------------------------------- shared materials (few, so a full room stays cheap)
const _m = {};
const std = (k, o) => _m[k] ||= Object.assign(new THREE.MeshStandardMaterial(o()), { name: 'kit:' + k }); // the name tells ultra how it treats light (ultra/materials.js)
const veneer = c => ({ color: c, ...surf('veneer', '#d8c8b8'), roughness: .5 });
const linen = (c, r = .95) => ({ color: c, ...surf('linen', '#c0c0c0'), roughness: r });
export const mat = {
	wood: () => std('wood', () => veneer(0xd9b083)),
	dark: () => std('dark', () => ({ ...veneer(0x6e4c36), roughness: .42 })),
	pale: () => std('pale', () => veneer(0xf4e2c6)),
	white: () => std('white', () => ({ color: 0xeeece6, roughness: .35 })),
	ceil: () => std('ceil', () => ({ color: 0xe9e6de, roughness: 1 })),
	black: () => std('black', () => ({ color: 0x17181b, roughness: .42, metalness: .1 })),
	metal: () => std('metal', () => ({ color: 0xb4b9be, roughness: .3, metalness: .85 })),
	chrome: () => std('chrome', () => ({ color: 0xe4e8ea, roughness: .1, metalness: 1 })),
	mirror: () => std('mirror', () => ({ color: 0xdfe6e8, roughness: .02, metalness: 1 })),
	gold: () => std('gold', () => ({ color: 0xd9ab45, roughness: .25, metalness: .9 })),
	leather: () => std('leather', () => ({ color: 0x1c1a19, roughness: .48, normalMap: surf('carpet').normalMap, normalScale: new THREE.Vector2(.25, .25) })),
	cloth: () => std('cloth', () => linen(0xefe9dc)),
	blue: () => std('blue', () => linen(0x4a6d8f)),
	red: () => std('red', () => linen(0xb43f39)),
	dye: () => std('dye', () => ({ ...linen(0xffffff), vertexColors: true })),
	gloss: () => std('gloss', () => ({ color: 0xffffff, roughness: .34, vertexColors: true })),
	rubber: () => std('rubber', () => ({ color: 0x26282b, roughness: .85 })),
	green: () => std('green', () => ({ color: 0x3f7a3d, roughness: .8 })),
	felt: () => std('felt', () => linen(0x2a9a63, 1)),
	tiles: () => std('tiles', () => ({ color: 0xffffff, map: T.tile().map, normalMap: T.tile().normalMap, roughness: .18 })),
	marble: () => std('marble', () => ({ color: 0xf2f0ec, map: tileTex(), roughness: .14 })),
	lamp: () => std('lamp', () => ({ color: 0xfff0d0, emissive: 0xffd79a, emissiveIntensity: 1.6, roughness: .6 })),
	panel: () => std('panel', () => ({ color: 0xffffff, emissive: 0xfff4e2, emissiveIntensity: 2.2, roughness: .5 })),
	neon: () => std('neon', () => ({ color: 0x220011, emissive: 0xff3aa8, emissiveIntensity: 3 })),
	neon2: () => std('neon2', () => ({ color: 0x001122, emissive: 0x2ac8ff, emissiveIntensity: 3 })),
	screen: () => std('screen', () => ({ color: 0x05070a, emissive: 0x2f6f9f, emissiveIntensity: .9, roughness: .15 })),
	photo: () => std('photo', () => ({ map: photos(), roughness: .55 })),
	tv: () => std('tv', () => ({ color: 0x050607, emissiveMap: photos(), emissive: 0xffffff, emissiveIntensity: 1.1, roughness: .12 })),
	sheer: () => _m.sheer ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, transparent: true, opacity: .62, side: THREE.DoubleSide, depthWrite: false }), { name: 'kit:sheer' }),
	glass: () => _m.glass ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0xbfd8e2, roughness: .05, metalness: .1, transparent: true, opacity: .18, depthWrite: false }), { name: 'kit:glass' }),
	water: () => _m.water ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x2f8fb8, emissive: 0x1c6f98, emissiveIntensity: .5, roughness: .1, transparent: true, opacity: .4, depthWrite: false }), { name: 'kit:water' }),
};
// other files add their own (goods.js: packs and displays)
export const addMat = (k, make) => { mat[k] = () => _m[k] ||= make(); };
const noCast = new Set(['glass', 'water', 'sheer', 'lamp', 'panel', 'photo', 'neon', 'neon2']);
// metres covered by one repeat of the scan. These get their texture coordinates from the shape itself, grain along the longest side.
const SPAN = { wood: 1.8, dark: 1.8, pale: 1.8, cloth: .5, blue: .5, red: .5, dye: .5, felt: .5, leather: .35, tiles: 1.6, marble: 1.2 };

let _tile = null;
export function tileTex() { if (_tile) return _tile; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f4f4f2'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#b9bcc233'; for (let i = 0; i < 14; i++) { g.lineWidth = .6 + (i % 3); g.beginPath(); let x = (i * 83) % 256, y = 0; g.moveTo(x, y); while (y < 256) { x += Math.sin(i * 9 + y * .05) * 18; y += 22; g.lineTo(x, y); } g.stroke(); } _tile = new THREE.CanvasTexture(c); _tile.wrapS = _tile.wrapT = THREE.RepeatWrapping; _tile.colorSpace = THREE.SRGBColorSpace; _tile.anisotropy = 4; return _tile; }

// ---------------------------------------------------------------- the kit
export const box = (w, h, d, r = .025) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01));
export const slab = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const cyl = (a, b, h, s = 16) => new THREE.CylinderGeometry(a, b, h, s);
export const ball = (r, a = 14, b = 10) => new THREE.SphereGeometry(r, a, b);
export const turned = (pts, s = 18) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), s);
export const pipe = (pts, r, s = 24, q = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), s, r, q);
export function boxUV(g, span) {
	g.computeBoundingBox(); const s = g.boundingBox.getSize(new V3()).toArray(), P = g.attributes.position, N = g.attributes.normal, uv = new Float32Array(P.count * 2), L = s.indexOf(Math.max(...s)), p = [0, 0, 0];
	const shift = (s[0] * 7.3 + s[1] * 3.1 + s[2] * 5.7) % 1; // so that neighbouring boards don't show the same piece of wood
	for (let i = 0; i < P.count; i++) {
		p[0] = P.getX(i); p[1] = P.getY(i); p[2] = P.getZ(i); const n = [Math.abs(N.getX(i)), Math.abs(N.getY(i)), Math.abs(N.getZ(i))], k = n.indexOf(Math.max(...n)), o = [0, 1, 2].filter(q => q !== k), v = o.includes(L) ? L : o[1], u = o[0] === v ? o[1] : o[0];
		uv[i * 2] = p[u] / span + shift; uv[i * 2 + 1] = p[v] / span + shift * 2;
	}
	g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g;
}
const _c = new THREE.Color();
export function kit() {
	const by = {}, reals = [];
	const k = {
		add(m, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
			const [key, col] = m.split(':'); if (SPAN[key]) { if (!geo.attributes.normal) geo.computeVertexNormals(); boxUV(geo, SPAN[key]); }
			const g = MD.clean(MD.xf(geo, [x, y, z], [rx, ry, rz])); g.userData = { col }; (by[key] ||= []).push(g); return k;
		},
		real(name, x = 0, y = 0, z = 0, turn = 0, size = 1) { reals.push([name, new M4().compose(new V3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), turn), Array.isArray(size) ? new V3(...size) : new V3(size, size, size))]); return k; },
		model(name, m) { reals.push([name, m]); return k; },
		// another kit's contents, moved: small things built once and put on many shelves
		put(q, x = 0, y = 0, z = 0, ry = 0, m = new M4().makeRotationY(ry).setPosition(x, y, z)) { for (const [key, l] of q.parts()) for (const g of l) { const c = g.clone().applyMatrix4(m); c.userData = g.userData; (by[key] ||= []).push(c); } for (const [n, a] of q.models()) reals.push([n, m.clone().multiply(a)]); return k; },
		parts: () => Object.entries(by), models: () => reals,
		// [geometry, matrix] of everything in it, for working out what one can bump into (shapes.js)
		shapes(m) { const l = []; for (const [, q] of k.parts()) for (const g of q) l.push([g, m]); for (const [n, a] of reals) for (const s of tpl.get(n)?.meshes || []) l.push([s.geometry, m.clone().multiply(a).multiply(s.matrix)]); return l; },
		build(models = true) {
			const g = new THREE.Group();
			for (const m in by) {
				const geo = MD.merge(by[m]);
				if (mat[m]().vertexColors) { const a = new Float32Array(geo.attributes.position.count * 3); let i = 0; for (const q of by[m]) { _c.set(q.userData.col || '#ffffff'); for (let n = q.attributes.position.count; n--; i += 3) { a[i] = _c.r; a[i + 1] = _c.g; a[i + 2] = _c.b; } } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); }
				const o = new THREE.Mesh(geo, mat[m]()); o.castShadow = !noCast.has(m); o.receiveShadow = true; g.add(o);
			}
			const same = new Map(); if (models) for (const [name, m] of reals) same.has(name) ? same.get(name).push(m) : same.set(name, [m]);
			for (const [name, ms] of same) { const t = tpl.get(name); if (!t?.meshes) continue; t.used = ++clock; for (const s of t.meshes) g.add(many(s.geometry, s.material, ms.map(m => m.clone().multiply(s.matrix)), true, true)); }
			return g;
		},
	};
	return k;
}

// ---------------------------------------------------------------- real models
const tpl = new Map(); let clock = 0;
export const have = names => names.every(n => tpl.get(n)?.meshes);
export function need(names) { return Promise.all(names.map(one)); }
function one(name) {
	const old = tpl.get(name); if (old) { old.used = ++clock; return old.p; }
	const t = { used: ++clock, meshes: null }; tpl.set(name, t);
	return t.p = load((name.includes('/') ? name : 'room/' + name) + '.glb').then(gl => {
		gl.scene.updateMatrixWorld(true); const l = [];
		gl.scene.traverse(o => { if (!o.isMesh) return; const m = o.material; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) if (m[k]) { m[k].anisotropy = 4; if (small) half(m[k]); } if (m.transparent) m.depthWrite = false; o.geometry.morphAttributes = {}; l.push({ geometry: o.geometry, material: m, matrix: o.matrixWorld.clone() }); });
		t.meshes = l; return true;
	}).catch(e => { tpl.delete(name); console.warn('room model', name, e); return false; });
}
function half(t) { const i = t.image, w = i?.width; if (!w || w <= 256 || t.userData.half) return; t.userData.half = true; const c = document.createElement('canvas'); c.width = w / 2; c.height = i.height / 2; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close?.(); t.image = c; t.needsUpdate = true; }
// after leaving a room: the models that were not used for longest go. They come back from the browser's own store
export function tidy() {
	const cap = small ? 12 : 40, l = [...tpl].filter(([, t]) => t.meshes).sort((a, b) => a[1].used - b[1].used);
	for (const [n, t] of l.slice(0, Math.max(0, l.length - cap))) { for (const s of t.meshes) { s.geometry.dispose(); for (const k in s.material) if (s.material[k]?.isTexture) { s.material[k].source.data?.close?.(); s.material[k].dispose(); } s.material.dispose(); } tpl.delete(n); }
}

// one mesh, or one instanced mesh for more copies
function many(geo, material, ms, cast, shared) {
	const o = ms.length > 1 ? new THREE.InstancedMesh(geo, material, ms.length) : new THREE.Mesh(geo, material);
	if (ms.length > 1) { ms.forEach((m, i) => o.setMatrixAt(i, m)); o.computeBoundingSphere(); } else { o.matrixAutoUpdate = false; o.matrix.copy(ms[0]); }
	o.castShadow = cast; o.receiveShadow = true; if (shared) o.userData.shared = true; return o;
}
// list: [built group, [matrix, ...]]. Every mesh of the group is drawn once for all its copies
export function place(g, list) {
	const a = new M4();
	for (const [o, ms] of list) for (const c of [...o.children]) {
		if (!c.isMesh || c.children.length) { ms.forEach((m, i) => { const q = i ? c.clone() : c; q.applyMatrix4(m); g.add(q); }); continue; }
		if (c.matrixAutoUpdate) c.updateMatrix(); const at = []; if (c.isInstancedMesh) for (let i = 0; i < c.count; i++) { c.getMatrixAt(i, a); at.push(c.matrix.clone().multiply(a)); } else at.push(c.matrix);
		g.add(many(c.geometry, c.material, ms.flatMap(m => at.map(q => m.clone().multiply(q))), c.castShadow, c.userData.shared));
	}
}
// frees what a room made for itself; downloaded models stay
export function free(g) { g.traverse(o => { if (o.isInstancedMesh) o.dispose(); if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); }

// ---------------------------------------------------------------- light
// lamps: [x, y, z, strength], solids: { x0, x1, z0, z1, h, kind } in room coordinates. Returns brightness around 1 for a point and its normal
export function lightOf(lamps, solids, base = .3) {
	const seen = (x, y, z, L) => { let v = 1; for (const s of solids) {
		let a = .02, b = .98; const dx = L[0] - x, dz = L[2] - z, dy = L[1] - y;
		for (const [o, d, p, q] of [[x, dx, s.x0, s.x1], [z, dz, s.z0, s.z1], [y, dy, -1, s.h]]) { if (Math.abs(d) < 1e-6) { if (o < p || o > q) { a = 2; break; } continue; } let t0 = (p - o) / d, t1 = (q - o) / d; if (t0 > t1) [t0, t1] = [t1, t0]; if (t0 > a) a = t0; if (t1 < b) b = t1; if (a >= b) break; }
		if (a < b) { if (s.kind === 'building') return 0; v *= .5; if (v < .1) return v; }
	} return v; };
	const at = (x, y, z, nx, ny, nz) => { let e = 0; for (const L of lamps) { const dx = L[0] - x, dy = L[1] - y, dz = L[2] - z, r2 = dx * dx + dy * dy + dz * dz + .4, r = Math.sqrt(r2), c = (dx * nx + dy * ny + dz * nz) / r; if (c <= 0 || r2 > 150) continue; const q = L[3] * (c * .85 + .15) * (dy / r * .8 + .2) / r2; if (q > .004) e += q * seen(x, y, z, L); } return e; };
	// what an open bit of floor gets counts as full light
	let ref = 0; for (const L of lamps.slice(0, 40)) ref = Math.max(ref, lamps.reduce((e, l) => { const dx = l[0] - L[0], dz = l[2] - L[2], r2 = dx * dx + dz * dz + L[1] * L[1] + .4, c = L[1] / Math.sqrt(r2); return e + l[3] * (c * .85 + .15) * (c * .8 + .2) / r2; }, 0));
	return (x, y, z, nx, ny, nz) => base + (1.12 - base) * Math.min(1.25, at(x, y, z, nx, ny, nz) / (ref || 1));
}
// colours a geometry (positions in room coordinates) with it
export function lit(g, light, tint = null) {
	const P = g.attributes.position, N = g.attributes.normal, a = new Float32Array(P.count * 3), memo = new Map();
	for (let i = 0; i < P.count; i++) { const v = [P.getX(i), P.getY(i), P.getZ(i), N.getX(i), N.getY(i), N.getZ(i)], key = v.map(q => Math.round(q * 50)).join(); let e = memo.get(key); if (e === undefined) memo.set(key, e = light(...v)); a[i * 3] = e * (tint ? tint.r : 1); a[i * 3 + 1] = e * (tint ? tint.g : 1); a[i * 3 + 2] = e * (tint ? tint.b : 1); }
	g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}

// a simple stand-in of the room (coloured boxes, glowing lamps and windows) drawn once around its middle
let pm = null;
export function reflections(renderer, { w, d, h, floor, wall, ceil = 0xe4e0d8, lamps, lampSize = [1.2, .6], glow = 9, warm = 0xfff0dc, windows = [], sky = 1.5, boxes = [] }) {
	pm ||= new THREE.PMREMGenerator(renderer);
	const s = new THREE.Scene(), own = [], m = (c, k = 1, side = THREE.FrontSide) => { const q = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side }); own.push(q); return q; };
	const add = (g, q, x, y, z) => { own.push(g); const o = new THREE.Mesh(g, q); o.position.set(x, y - 1.45, z); s.add(o); return o; };
	const W = m(wall, .55, THREE.BackSide); add(new THREE.BoxGeometry(w, h, d), [W, W, m(ceil, .55, THREE.BackSide), m(floor, .5, THREE.BackSide), W, W], 0, h / 2, 0);
	const lg = new THREE.BoxGeometry(lampSize[0], .04, lampSize[1]), lm = m(warm, glow); for (const [x, y, z] of lamps) add(lg, lm, x, Math.min(y, h - .03), z);
	const wm = m(0xdfeaff, sky); for (const [x, y, z, ww, hh, side] of windows) add(new THREE.BoxGeometry(side ? .04 : ww, hh, side ? ww : .04), wm, x, y, z);
	const bm = m(0x6a5a4c, .45); for (const b of boxes) if (b.h && b.kind !== 'building' && Math.hypot((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2) > 1.4) add(new THREE.BoxGeometry(b.x1 - b.x0, b.h, b.z1 - b.z0), bm, (b.x0 + b.x1) / 2, b.h / 2, (b.z0 + b.z1) / 2);
	const tm = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping; const rt = pm.fromScene(s, .012, .05, 60); renderer.toneMapping = tm; for (const o of own) o.dispose(); return rt;
}
// floors mirror the lamps where they really hang: the reflected ray is followed to the walls of the room (cx = middle of the room, w x h x d)
export function boxed(m, cx, w, h, d) {
	const U = { uRoom: { value: new V3(w / 2, h, d / 2) }, uRoomAt: { value: new THREE.Matrix4().makeTranslation(-cx, 0, 0) } }; m.userData.at = U.uRoomAt.value;
	m.onBeforeCompile = s => {
		Object.assign(s.uniforms, U);
		s.vertexShader = 'varying vec3 vRoomP;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n vRoomP = (modelMatrix * vec4(transformed, 1.)).xyz;');
		s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment.replace('reflectVec = inverseTransformDirection( reflectVec, viewMatrix );', `reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
			reflectVec = mat3(uRoomAt) * reflectVec; { vec3 p = (uRoomAt * vec4(vRoomP, 1.)).xyz, a = (vec3(uRoom.x, uRoom.y, uRoom.z) - p) / reflectVec, b = (vec3(-uRoom.x, 0., -uRoom.z) - p) / reflectVec, f = max(a, b); reflectVec = p + reflectVec * max(.01, min(f.x, min(f.y, f.z))) - vec3(0., 1.45, 0.); }`));
		s.fragmentShader = 'varying vec3 vRoomP; uniform vec3 uRoom; uniform mat4 uRoomAt;\n' + s.fragmentShader;
	};
	m.customProgramCacheKey = () => 'roomfloor'; return m;
}

// ---------------------------------------------------------------- floors
const FL = { tile: ['floor', 1.8, '#dbd9d6', .5], wood: ['oak', 1.7, '#ad8764', .5], parquet: ['parquet', 3.4, '#9e7d5e', .42], rug: ['carpet', .9, '#8f8f8f', 1], concrete: ['cement', 2.4, '#94908a', .72] };
export function floorMat(kind, color, room) { // room: { cx, w, h, d }
	const [n, , mean, r] = FL[kind], o = { color, ...surf(n, mean), roughness: r, vertexColors: true }; if (kind === 'tile') o.roughnessMap = rough(n);
	const m = new THREE.MeshStandardMaterial(o); return kind === 'rug' ? m : boxed(m, room.cx, room.w, room.h, room.d);
}
export function floorGeo(kind, w, d) {
	const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / .4), Math.ceil(d / .4)).rotateX(-Math.PI / 2), uv = g.attributes.uv, P = g.attributes.position, s = FL[kind][1];
	for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / s, -P.getZ(i) / s); return g;
}
export const wallMat = c => new THREE.MeshStandardMaterial({ color: c, ...surf('paint', '#ededed'), roughness: .88, normalScale: new THREE.Vector2(.5, .5), vertexColors: true });
// one flat inner face of a wall, len x h, looking along +z before turning
export function wallGeo(len, h, x, z, ry, y0 = 0) {
	const g = new THREE.PlaneGeometry(len, h, Math.ceil(len / .5), Math.ceil(h / .35)), uv = g.attributes.uv, P = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 1.2, P.getY(i) / 1.2);
	return MD.xf(g, [x, y0 + h / 2, z], [0, ry, 0]);
}

// a wall with openings, inner face only, looking along -z before it is turned (the same way round as wallMesh in home.js). holes: [x, y, w, h]
export function wallFace(len, h, holes = []) {
	const cut = (a, b, step, at) => { const l = [a, b, ...at.filter(v => v > a && v < b)].sort((x, y) => x - y), o = [l[0]]; for (let i = 1; i < l.length; i++) { const n = Math.ceil((l[i] - l[i - 1]) / step - .001); for (let q = 1; q <= n; q++) o.push(l[i - 1] + (l[i] - l[i - 1]) * q / n); } return o; };
	const X = cut(-len / 2, len / 2, .5, holes.flatMap(q => [q[0] - q[2] / 2, q[0] + q[2] / 2])), Y = cut(0, h, .35, holes.flatMap(q => [q[1], q[1] + q[3]])), P = [], N = [], uv = [], idx = [], w = X.length;
	for (const y of Y) for (const x of X) { P.push(x, y, 0); N.push(0, 0, -1); uv.push(x / 1.2, y / 1.2); }
	for (let j = 0; j < Y.length - 1; j++) for (let i = 0; i < w - 1; i++) { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2; if (holes.some(q => Math.abs(x - q[0]) < q[2] / 2 && y > q[1] && y < q[1] + q[3])) continue; const a = j * w + i; idx.push(a, a + w, a + 1, a + 1, a + w, a + w + 1); }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
// the lower part of a wall: 'tile', 'wood' or plain 'paint' in another colour
export const dadoMat = (kind, c) => kind === 'paint' ? wallMat(c) : new THREE.MeshStandardMaterial(kind === 'tile' ? { color: c, map: T.tile().map, normalMap: T.tile().normalMap, roughness: .2, vertexColors: true } : { ...veneer(c), vertexColors: true });

// ---------------------------------------------------------------- ceilings
let _ac = null;
function acoustic() { // mineral fibre tiles in a metal grid, one tile a repeat
	if (_ac) return _ac; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f0efeb'; g.fillRect(0, 0, 256, 256);
	for (let i = 0, a = 7; i < 1500; i++) { a = (a * 16807) % 2147483647; const x = a % 256, y = (a >> 8) % 256, r = .5 + (a >> 16) % 10 / 9; g.fillStyle = i % 3 ? '#c9c7c0' : '#b2afa7'; g.beginPath(); g.ellipse(x, y, r * 1.5, r, a % 7, 0, 7); g.fill(); }
	g.strokeStyle = '#fdfdfc'; g.lineWidth = 11; g.strokeRect(0, 0, 256, 256); g.strokeStyle = '#a9a7a1'; g.lineWidth = 1.6; g.strokeRect(6, 6, 244, 244);
	_ac = new THREE.CanvasTexture(c); _ac.wrapS = _ac.wrapT = THREE.RepeatWrapping; _ac.colorSpace = THREE.SRGBColorSpace; _ac.anisotropy = 8; return _ac;
}
export const ceilMat = (kind, c) => new THREE.MeshStandardMaterial(kind === 'grid' ? { color: c, map: acoustic(), roughness: 1, vertexColors: true } : { color: new THREE.Color(c).multiplyScalar(kind === 'raw' ? 2.1 : 1), ...surf(kind === 'raw' ? 'cement' : 'paint', '#d0cec8'), roughness: 1, vertexColors: true });
export function ceilGeo(kind, w, d, h) {
	const g = new THREE.PlaneGeometry(w, d, Math.ceil(w / .6), Math.ceil(d / .6)).rotateX(Math.PI / 2), P = g.attributes.position, uv = g.attributes.uv, s = kind === 'grid' ? .6 : kind === 'raw' ? 2.4 : 1.2; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / s, P.getZ(i) / s); return g.translate(0, h, 0);
}
// light on a ceiling: bounced up from the floor, a pool round each hanging lamp, darker towards the corners
export const ceilLight = (lamps, w, d, h) => (x, y, z) => { const c = v => Math.min(1.1, .85 + v * .2); let e = 0; for (const [a, b, q] of lamps) if (b < h - .25) e += .3 * Math.exp(-((a - x) ** 2 + (q - z) ** 2) * 1.1); return c(w / 2 - Math.abs(x)) * c(d / 2 - Math.abs(z)) + e; };

// a curtain hanging from y1 down to y0, w wide
export function curtain(w, y0, y1, seed = 0) {
	const n = Math.max(12, Math.round(w / .022)), g = new THREE.PlaneGeometry(w, y1 - y0, n, 6), P = g.attributes.position;
	for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i) / (y1 - y0) + .5; P.setZ(i, Math.sin(x * 46 + seed + Math.sin(x * 9 + seed) * 1.3) * .032 * (1.15 - y * .45) + Math.sin(x * 21 + seed * 2 + y * 2) * .01); }
	g.translate(0, (y0 + y1) / 2, 0); g.computeVertexNormals(); return g;
}
