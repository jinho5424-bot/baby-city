// Real car models (assets/cars/*.glb, made by tools/cars). They replace the procedural stand-ins from models.js once loaded.
// Three levels: full detail next to the camera, medium a little further away, far = the whole car in 3-4 meshes.
// Everything except paint, glass and lamps shares one material (palette swatch by uv, ambient occlusion in the vertex colour),
// so a car next to the camera costs about 15 draw calls instead of 40.
// userData after the swap: real (holder), parts { paint, trim, glass, lens, head, tail, livery, door }, doorSide, seat, eye.
import { lean } from './stow.js';
import * as THREE from 'three';
import * as MD from './models.js';
import * as T from './tex.js';
import { load } from './assets.js';
import { lazy, lazyModel } from './perf.js';
import * as BIKES from './realbikes.js';
import * as TRUCKS from './realtrucks.js';
import { place } from './carlooks.js';
import { fitWheel, splitColumn, carve } from './steerwheel.js';
import { FINE, LIT, enrich, swatches } from './carfine.js';
import INDEX from './carindex.json';
import PALETTE from './carpalette.json';

const { Parts, rbox, box, cyl } = MD.shapes;
export const state = { on: false, light: false, loaded: 0 };
export const usable = V => state.on && (!!INDEX[V.real] || BIKES.usable(V) || TRUCKS.usable(V));

// ---------------------------------------------------------------- shared materials
let trimMat, lensMat, glassMat;
function materials() {
	if (trimMat) return;
	const n = 256, col = new Uint8Array(n * 4), mr = new Uint8Array(n * 4), c = new THREE.Color();
	const put = ([r, g, b, m, ro], i) => {
		c.setRGB(r, g, b).convertLinearToSRGB();
		col.set([c.r * 255, c.g * 255, c.b * 255, 255], i * 4); mr.set([0, ro * 255, m * 255, 255], i * 4);
	}; PALETTE.forEach(put); for (const [i, c] of swatches()) put(c, i);
	const tex = (d, srgb) => {
		const t = new THREE.DataTexture(d, n, 1); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
		t.repeat.set(1 / n, 1); t.offset.set(.5 / n, 0); t.needsUpdate = true; return t; // nearest filtering is the default
	};
	const mrt = tex(mr);
	trimMat = new THREE.MeshStandardMaterial({ map: tex(col, true), roughnessMap: mrt, metalnessMap: mrt, roughness: 1, metalness: 1, vertexColors: true });
	const glow = new Uint8Array(n * 4); glow.set([...LIT[1].map(v => v * 255), 255], LIT[0] * 4); trimMat.emissiveMap = tex(glow); trimMat.emissive.set(0xffffff); trimMat.emissiveIntensity = .35;
	trimMat.name = 'car trim';
	lensMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, transparent: true, opacity: .2, roughness: .03, envMapIntensity: 1.6, depthWrite: false });
	lensMat.name = 'car lens';
	glassMat = MD.mats().glass.clone(); glassMat.side = THREE.FrontSide; glassMat.opacity = .5; glassMat.name = 'car glass'; // one-sided: the driver looks out through clear glass
}

// the photo-mode ray tracer joins all geometry into plain floats and misreads the compact car format: hand it a float copy
const floated = new WeakMap();
export function floats(geo) {
	if (!geo.attributes.color?.normalized) return geo;
	if (!floated.has(geo)) {
		const g = new THREE.BufferGeometry(); g.setIndex(geo.index);
		for (const k in geo.attributes) {
			const a = geo.attributes[k], n = a.itemSize, d = new Float32Array(a.count * n);
			for (let i = 0; i < a.count; i++) for (let c = 0; c < n; c++) d[i * n + c] = a.getComponent(i, c);
			g.setAttribute(k, new THREE.BufferAttribute(d, n));
		}
		floated.set(geo, g);
	}
	return floated.get(geo);
}

export const glass = () => { materials(); return glassMat; };

// ---------------------------------------------------------------- loading
const files = new Map();
// file -> { 'body.paint': geometry, ... }; decoded once, shared by every car of the type
export function geometries(file) {
	if (!files.has(file)) files.set(file, Promise.all([file, FINE.has(file.replace('_hi', '')) && file.endsWith('_hi') && file.replace('_hi', '_fine')].map((f, i) => f && (i ? read(f).catch(() => null) : read(f)))).then(([out, more]) => { // the fine details may be missing
		carve(file.replace('_hi', ''), out); if (more) enrich(file.replace('_hi', ''), out, more);
		for (const k in out) lean(out[k]); splitColumn(file.replace('_hi', ''), out); return out;
	}));
	return files.get(file);
}
function read(file) {
	return load('cars/' + file + '.glb').then(gl => {
		const out = {}; gl.scene.updateMatrixWorld(true);
		gl.scene.traverse(o => {
			if (!o.isMesh) return;
			const g = o.geometry.clone(), // the loader may hand out one geometry for both axles
				 M = o.matrixWorld, P = g.attributes.position, pos = new Float32Array(P.count * 3), v = new THREE.Vector3();
			for (let i = 0; i < P.count; i++) v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, i * 3); // plain metres, so parts can be dented
			g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.computeBoundingSphere(); g.computeBoundingBox();
			const name = gl.parser.json.nodes[gl.parser.associations.get(o)?.nodes]?.name || o.name, door = name === 'door.paint' && INDEX[file.replace(/_hi|_fine/, '')]?.door; out[name] = g;
			if (door) place(g, new THREE.Matrix4().makeTranslation(...door)); // painted patterns run on over the door
		});
		return out;
	});
}

// a car that was only looked at (carshop.js): its geometry leaves the memory again. Whatever still uses it simply uploads it once more
export function release(file) {
	for (const f of [file, file + '_hi']) { const p = files.get(f); if (!p) continue; files.delete(f); p.then(G => { for (const k in G) G[k].dispose(); }, () => { }); }
}

export function register(g) {
	const u = g.userData, I = INDEX[u.V.real];
	if (BIKES.usable(u.V)) return BIKES.register(g);
	if (TRUCKS.usable(u.V)) return TRUCKS.register(g);
	materials();
	u.seat = seatOf(I, u.V.real); u.eye = eyeOf(I); u.doorSide = Math.sign(u.seat[0]) || 1;
	geometries(u.V.real).then(G => { swap(g, G); state.loaded++; }).catch(e => { state.failed = (state.failed || 0) + 1; console.warn('car', u.V.real, e); });
}
function eyeOf(I) {
	const e = I.eye;
	if (e && e[1] > .5) return [e[0], e[1], e[2] - .06];
	return [I.steer[0], I.steer[1] + .3, I.steer[2] - .52];
}
const LEAN = { suv: .2, rally: .16, sport: .1, sedan: .06 }; // metres forward, off the headrest
function seatOf(I, name) { if (I.sit) return I.sit; const [x, y, z] = eyeOf(I); return [x, y - .8, z - .14 + (LEAN[name] || 0)]; }

function swap(g, G) {
	const u = g.userData; if (u.real) return;
	const I = INDEX[u.V.real], real = new THREE.Group(); real.name = 'real';
	const mat = { paint: u.bodyMat, trim: trimMat, glass: glassMat, lens: lensMat, head: u.head, tail: u.tail };
	const mesh = (key, parent) => {
		if (!G[key]) return null;
		const k = key.split('.')[1], o = new THREE.Mesh(G[key], mat[k]);
		o.castShadow = k === 'paint' || k === 'trim'; o.receiveShadow = true; o.userData.mid = G[key]; o.userData.key = key;
		parent.add(o); near.push(o); return o;
	};
	const near = [], parts = {};
	for (const k in mat) { const o = mesh('body.' + k, real); if (o) parts[k] = o; }
	if (I.door) {
		const door = new THREE.Group(); door.position.set(...I.door); door.name = 'door';
		for (const k in mat) mesh('door.' + k, door);
		real.add(door); parts.door = door; door.userData.swing = I.swing;
	}
	// the stand-in goes away for good; riders, light bar and body kit stay
	for (const o of [...u.body.children]) if (o.isMesh) o.removeFromParent();
	if (u.steerWheel) { u.steerWheel.removeFromParent(); u.steerWheel = null; }
	if (G['steer.trim']) {
		u.steerWheel = fitWheel(u.V.real, G['steer.trim'], I.steer, real, hold => mesh('steer.trim', hold));
		if (G['column.trim']) { const c = new THREE.Group(); c.position.set(...I.steer); mesh('column.trim', c); real.add(c); }
	}
	for (const w of u.wheels) {
		const front = w.pivot.position.z > 0, left = w.pivot.position.x > 0, at = front ? I.wF : I.wR;
		w.pivot.position.set(left ? at[0] : -at[0], at[1], at[2]); w.x0 = w.pivot.position.x; w.sus = 0;
		for (const o of [...w.spin.children, ...w.pivot.children]) if (o.isMesh || o !== w.spin) o.removeFromParent();
		const o = mesh(front ? 'wheelF.trim' : 'wheelR.trim', w.spin); if (!left) o.rotation.y = Math.PI;
		const hub = mesh(front ? 'hubF.trim' : 'hubR.trim', w.pivot); if (hub && !left) hub.scale.set(-1, 1, 1); // the brake calliper steers with the wheel but does not turn
		if (!hub && FINE.has(u.V.real)) { const b = new THREE.Mesh(NONE, trimMat); b.userData.mid = NONE; b.userData.key = front ? 'hubF.trim' : 'hubR.trim'; b.userData.only = true; b.visible = false; b.receiveShadow = true; if (!left) b.scale.set(-1, 1, 1); w.pivot.add(b); near.push(b); } // brakes that only the full model has (carfine.js)
	}
	// number plates
	const pm = MD.mats().plate.clone(); pm.map = T.plateTexture(MD.nextPlate()); pm.polygonOffset = true; pm.polygonOffsetFactor = -2;
	for (const [k, s] of [['plateF', 1], ['plateR', -1]]) {
		if (!I[k]) continue;
		const o = new THREE.Mesh(plateGeo, pm); o.position.set(I[k][0], I[k][1], I[k][2] + s * .02); if (s < 0) o.rotation.y = Math.PI; o.receiveShadow = true; real.add(o);
	}
	if (u.V.livery) { parts.livery = livery(parts.paint, u.V.livery, real); const d = near.find(o => o.userData.key === 'door.paint'); if (d) u.doorLivery = [livery(d, u.V.livery, parts.door, I.door), d]; }
	const roof = fitRoof(u, I, real);
	u.body.add(real); lazyModel(real); for (const w of u.wheels) lazyModel(w.spin);
	if (parts.door) lazy(parts.door);

	const far = lazy(new THREE.Group()); far.visible = false;
	for (const k in mat) if (G['far.' + k]) {
		const o = new THREE.Mesh(G['far.' + k], mat[k]); o.castShadow = k === 'paint' || k === 'trim'; o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; far.add(o);
		if (k === 'paint') u.farPaint = o;
	}
	if (u.V.livery && u.farPaint) livery(u.farPaint, u.V.livery, far);
	for (const o of roof) { const c = o.clone(); c.traverse(q => q.updateMatrix()); far.add(c); }
	if (u.far) g.remove(u.far);
	g.add(far); u.far = far; u.isFar = false; u.body.visible = true; for (const w of u.wheels) w.pivot.visible = true;
	u.real = real; u.parts = parts; u.near = near; u.level = 'mid'; u.paintRef = parts.paint; u.lod = lod;
	u.plateMat = pm; u.cabG = G; u.cabI = I; // cabin.js measures the windscreen and dashboard from these
	u.onReal?.();
	if (u.show) lod(g, false); // showroom cars are always seen from close by
}
const plateGeo = new THREE.PlaneGeometry(.52, .11), NONE = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0, 0, 0, 0], 3)).setIndex([0, 1, 2]);

// ---------------------------------------------------------------- detail levels
const HI = () => state.light ? 11 : 17; // metres
function lod(g, far) {
	const u = g.userData;
	if (u.kitG !== u.farKitOf) { // the far car wears its body kit too
		u.farKit?.removeFromParent(); u.farKitOf = u.kitG; u.farKit = null;
		if (u.kitG) { u.farKit = u.kitG.clone(); for (const o of [...u.farKit.children]) if (o.userData.noFar) o.removeFromParent(); u.far.add(u.farKit); }
	}
	if (u.isFar !== far) { u.isFar = far; u.far.visible = far; u.body.visible = !far; for (const w of u.wheels) w.pivot.visible = !far; }
	if (far) { if (u.farPaint.material !== u.parts.paint.material) u.farPaint.material = u.parts.paint.material; return; }
	const d = u.camD ?? 0, want = d < HI() * (u.level === 'hi' ? 1.15 : 1) ? 'hi' : 'mid';
	if (want === u.level) return;
	if (want === 'mid') { u.level = 'mid'; for (const o of u.near) { level(o, o.userData.mid); if (o.userData.only) o.visible = false; } relabel(u); return; }
	if (u.hiWait) return;
	u.hiWait = true;
	geometries(u.V.real + '_hi').then(H => {
		u.hiWait = false; u.level = 'hi';
		for (const o of u.near) { if (H[o.userData.key]) { level(o, H[o.userData.key]); if (o.userData.only) o.visible = true; } }
		relabel(u);
	}, () => { }); // no full model: the medium one stays
}

// a dented part keeps its own copy (dents.js); a repair then hands back the level that is right by now
export function level(o, geo) { if (o.userData.wearSrc) o.userData.wearSrc = geo; else o.geometry = geo; }
function relabel(u) { // the printed film follows the level of the paint below it
	const from = o => o.userData.wearSrc || o.geometry;
	if (u.parts.livery) level(u.parts.livery, liveryGeo(from(u.parts.paint), u.V.livery));
	if (u.doorLivery) level(u.doorLivery[0], liveryGeo(from(u.doorLivery[1]), u.V.livery, INDEX[u.V.real].door));
}

// ---------------------------------------------------------------- police livery: the side panels again, with a printed film over the paint
let film;
function filmMat() {
	if (film) return film;
	const c = document.createElement('canvas'); c.width = 1024; c.height = 256;
	const x = c.getContext('2d');
	x.fillStyle = '#123a8f'; x.beginPath(); x.moveTo(0, 88); x.lineTo(1024, 88); x.lineTo(1024, 176); x.lineTo(0, 176); x.fill();
	x.fillStyle = '#ffd21f'; x.beginPath(); x.moveTo(0, 186); x.lineTo(1024, 186); x.lineTo(1024, 208); x.lineTo(0, 208); x.fill();
	x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 66px system-ui, sans-serif'; x.fillText('경찰  POLICE', 512, 134);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
	film = new THREE.MeshPhysicalMaterial({ map: t, transparent: true, roughness: .35, metalness: 0, clearcoat: 1, clearcoatRoughness: .05, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2, depthWrite: false });
	return film;
}
const liveryCache = new WeakMap();
// picks the triangles that face sideways; the picture is projected along x and reads forwards on both sides
function liveryGeo(src, { z, y }, [ox, oy, oz] = [0, 0, 0]) {
	if (liveryCache.has(src)) return liveryCache.get(src);
	const P = src.attributes.position, N = src.attributes.normal, I = src.index, pos = [], nor = [], uv = [];
	for (let i = 0; i < I.count; i += 3) {
		const v = [I.getX(i), I.getX(i + 1), I.getX(i + 2)], nx = v.reduce((a, k) => a + N.getX(k), 0) / 3, cx = v.reduce((a, k) => a + P.getX(k), 0) / 3 + ox;
		if (Math.abs(nx) < .5 || Math.abs(cx) < .6 || nx * cx < 0) continue;
		if (v.every(k => P.getY(k) + oy < y[0]) || v.every(k => P.getY(k) + oy > y[1])) continue;
		for (const k of v) {
			pos.push(P.getX(k), P.getY(k), P.getZ(k)); nor.push(N.getX(k), N.getY(k), N.getZ(k));
			const s = (P.getZ(k) + oz - z[0]) / (z[1] - z[0]);
			uv.push(cx > 0 ? 1 - s : s, (P.getY(k) + oy - y[0]) / (y[1] - y[0]));
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	liveryCache.set(src, g); return g;
}
function livery(paint, cfg, parent, at) {
	const o = new THREE.Mesh(liveryGeo(paint.geometry, cfg, at), filmMat()); o.receiveShadow = true; o.renderOrder = 1; o.updateMatrix(); o.matrixAutoUpdate = false; parent.add(o); return o;
}

// ---------------------------------------------------------------- things on the roof
let taxiMat;
function fitRoof(u, I, real) {
	const F = I.fit, z = (I.eye?.[2] || 0) - .15, on = [];
	const bar = u.body.children.find(o => o.userData.lightbar); if (bar) { bar.position.set(0, F.roof + .06, z); on.push(bar); }
	if (u.V.taxi) {
		if (!taxiMat) {
			const c = document.createElement('canvas'); c.width = 256; c.height = 96; const x = c.getContext('2d');
			x.fillStyle = '#f7f3e4'; x.fillRect(0, 0, 256, 96); x.fillStyle = '#d3541b'; x.fillRect(0, 74, 256, 22); x.fillStyle = '#1b1b1b'; x.font = '900 58px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('택시', 128, 40);
			const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
			taxiMat = [new THREE.MeshStandardMaterial({ color: 0xf7f3e4, roughness: .4 }), new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .55, roughness: .4 })];
		}
		const o = new THREE.Mesh(new THREE.BoxGeometry(.42, .15, .16), [taxiMat[0], taxiMat[0], taxiMat[0], taxiMat[0], taxiMat[1], taxiMat[1]]); o.position.set(0, F.roof + .07, z); o.castShadow = true; real.add(o); on.push(o);
	}
	return on; // also worn by the far car
}

// ---------------------------------------------------------------- body kits, fitted to the measured outline of each model (fit in carindex.json)
const heightAt = (F, z) => { const t = (z - F.z0) / .05, i = Math.max(0, Math.min(F.top.length - 2, Math.floor(t))), a = F.top[i] ?? 0, b = F.top[i + 1] ?? a; return a + (b - a) * Math.min(1, Math.max(0, t - i)); };
const minOf = a => Math.min(...a.filter(v => v != null)), maxOf = a => Math.max(...a.filter(v => v != null));
// where the tailpipes of a tuned exhaust end, for its flames
MD.kitFit.pipes = (V, kit) => { const F = usable(V) && INDEX[V.real]?.fit; if (!F) return null; const ry = Math.max(.2, F.bottom[1]), z = minOf(F.rear) - .02; return (kit.exhaust === 2 ? [-.42, -.31, .31, .42] : [-.36, .36]).map(x => [x * V.W / 1.86, ry + .035, z]); };
export function kitParts(V, kit) {
	const I = INDEX[V.real], F = I.fit, p = new Parts(), W = V.W, half = Math.max(F.width / 2, F.side);
	const rearZ = minOf(F.rear), frontZ = maxOf(F.front), zf = I.wF[2], zr = I.wR[2], r = I.wF[1];
	// where a rear wing sits
	let dz, dy; const roofEnd = V.wing !== 'trunk';
	if (V.wing === 'roof') { let z = 0; while (heightAt(F, z - .05) > F.roof - .15 && z > rearZ + .1) z -= .05; dz = z + .04; dy = heightAt(F, dz); }
	else { dz = rearZ + (V.wing === 'bed' ? .12 : .26); dy = V.wing === 'bed' ? Math.max(...[0, .05, .1, .15, .2].map(k => heightAt(F, rearZ + k))) : heightAt(F, dz); }
	const s = kit.spoiler | 0;
	if (s === 1) p.add('body', rbox(W * .72, .045, roofEnd ? .28 : .17, .02), [0, dy + .025, dz - .06], [roofEnd ? .1 : -.3, 0, 0]);
	else if (s >= 2) {
		const big = s === 3, up = (big ? .3 : .2) * (roofEnd ? .6 : 1), span = W * (big ? .94 : .84);
		for (const sx of [-1, 1]) p.add('blackPlastic', rbox(.035, up + .06, big ? .14 : .1, .01), [sx * W * .27, dy + up / 2 - .02, dz + .02], [-.15, 0, 0]);
		p.add('carbon', rbox(span, .035, big ? .32 : .26, .015), [0, dy + up + .02, dz - .04], [.1, 0, 0]);
		if (big) p.add('carbon', rbox(span, .025, .15, .01), [0, dy + up + .1, dz - .2], [.45, 0, 0]);
		for (const sx of [-1, 1]) p.add('carbon', rbox(.018, big ? .22 : .14, big ? .44 : .3, .006), [sx * span / 2, dy + up + .03, dz - .07]);
	}
	// a flat blade whose outer edge follows the curve of the bumper (dir 1 = front, -1 = rear)
	const blade = (ends, dir, w, out, depth, y) => {
		const z0 = dir > 0 ? maxOf(ends) : minOf(ends), mid = dir > 0 ? maxOf(ends.filter((_, i) => i % 2)) : minOf(ends.filter((_, i) => i % 2)), c = Math.max(.1, Math.abs(z0 - mid) / .28);
		const sh = new THREE.Shape(), n = 12, edge = x => Math.abs(z0) - c * x * x - Math.max(0, Math.abs(x) - W * .36) * 1.2 + out;
		sh.moveTo(-w / 2, Math.abs(z0) - depth);
		for (let i = 0; i <= n; i++) { const x = -w / 2 + w * i / n; sh.lineTo(x, edge(x)); }
		sh.lineTo(w / 2, Math.abs(z0) - depth);
		const g = new THREE.ExtrudeGeometry(sh, { depth: .018, bevelEnabled: false }); g.rotateX(Math.PI / 2); if (dir < 0) g.rotateY(Math.PI); g.translate(0, y, 0);
		return { g, tip: edge(w / 2) * dir };
	};
	const lip = kit.lip | 0, by = Math.max(.12, F.bottom[0]);
	if (lip) {
		const w = W * (lip === 2 ? .92 : .84), { g, tip } = blade(F.front, 1, w, lip === 2 ? .075 : .035, .6, by + .004); p.add('carbon', g);
		if (lip === 2) for (const sx of [-1, 1]) p.add('carbon', rbox(.014, .08, .2, .005), [sx * w / 2, by + .03, tip - .1]);
	}
	const sk = kit.skirt | 0;
	if (sk) {
		const z0 = zr + r + .14, z1 = zf - r - .14, zc = (z0 + z1) / 2;
		for (const sx of [-1, 1]) {
			p.add(sk === 2 ? 'carbon' : 'body', rbox(.07, .11, z1 - z0, .025), [sx * (half - .06), F.sill + .03, zc]);
			if (sk === 2) p.add('carbon', rbox(.12, .014, z1 - z0, .005), [sx * (half - .02), F.sill - .015, zc]);
		}
	}
	const hd = F.hood ? kit.hood | 0 : 0;
	if (hd) {
		const { z: [za, zb], w, y } = F.hood, n = y.length - 1, at = (i, j) => y[i][j] ?? y[i][Math.min(7, Math.max(1, j))] ?? y[i][4];
		if (hd === 2) { // a carbon skin that follows the real bonnet, 6 mm above it
			const g = new THREE.PlaneGeometry(1, 1, 6, n), P = g.attributes.position;
			for (let i = 0, k = 0; i <= n; i++) for (let j = 1; j < 8; j++, k++) P.setXYZ(k, w * (j / 4 - 1), Math.max(at(i, j), i ? 0 : at(1, j)) + .006, za + (zb - za) * i / n);
			g.computeVertexNormals(); p.add('carbon', g);
		}
		const i = Math.round(n * .55), vy = Math.min(at(i, 2), at(i, 6)), slope = Math.atan2(at(i - 1, 2) - at(i + 1, 2), (zb - za) * 2 / n), vz = za + (zb - za) * i / n, ww = Math.min(.3, w * .42);
		for (const sx of [-1, 1]) {
			p.add('blackPlastic', rbox(ww, .03, .3, .012), [sx * w * .5, vy + .006, vz], [slope, 0, 0]);
			for (let k = 0; k < 5; k++) { const dz2 = -.11 + k * .055; p.add('carbon', box(ww * .92, .008, .022), [sx * w * .5, vy + .024 - dz2 * Math.tan(slope), vz + dz2], [.5 + slope, 0, 0]); }
		}
		if (hd === 1) p.add('blackPlastic', rbox(.44, .06, .34, .025), [0, at(2, 4) + .015, za + (zb - za) * .28], [Math.atan2(at(1, 4) - at(3, 4), (zb - za) * 2 / n), 0, 0]); // scoop
	}
	if (kit.wide) [[zf, 0], [zr, 1]].forEach(([cz, k]) => {
		const x = Math.max(F.arch[k], half - .06);
		for (const sx of [-1, 1]) p.add('body', new THREE.TorusGeometry(r + .1, .06, 8, 24, Math.PI), [sx * x, r, cz], [0, Math.PI / 2, 0], [1, 1, .75]);
	});
	const ry = Math.max(.2, F.bottom[1]);
	if (kit.diff) {
		const w = W * .66; p.add('carbon', blade(F.rear, -1, w, -.03, .5, ry - .01).g);
		for (let i = 0; i < 5; i++) p.add('carbon', box(.012, .1, .34), [-w / 2 + w * (i + .5) / 5, ry - .03, rearZ + .26]);
	}
	const ex = kit.exhaust | 0;
	if (ex) for (const x of ex === 2 ? [-.42, -.31, .31, .42] : [-.36, .36]) {
		p.add('ti', cyl(.05, .046, .3, 16, true), [x * W / 1.86, ry + .035, rearZ + .15], [Math.PI / 2, 0, 0]);
		p.add('undercarriage', cyl(.044, .044, .01, 12), [x * W / 1.86, ry + .035, rearZ + .06], [Math.PI / 2, 0, 0]);
	}
	return p.build();
}
MD.kitFit.fn = V => usable(V) ? kitParts : null;
