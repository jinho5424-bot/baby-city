// The 119 vehicles (assets/cars/ambulance|firetruck.glb, made by tools/cars/trucks.*), used through realcars.js.
// One file per vehicle holds three levels. All of the body wears one texture atlas; glass, lamps and the roof lights are separate.
import * as THREE from 'three';
import * as MD from './models.js';
import * as T from './tex.js';
import { BASE } from './assets.js';
import { lazy, lazyModel } from './perf.js';
import { geometries, glass, level, state } from './realcars.js';
import INDEX from './truckindex.json';

export const usable = V => !!INDEX[V.real];
const EYE = { ambulance: [.47, 1.72, .98], firetruck: [.72, 2.42, 2.55] }; // the driver's

const trims = new Map();
function trim(name) {
	if (!trims.has(name)) {
		const L = new THREE.TextureLoader(), wait = [], get = f => { let t; wait.push(new Promise((ok, no) => { t = L.load(BASE + 'cars/' + name + f, ok, undefined, no); })); return t; };
		const map = get('.webp'), orm = get('_orm.webp');
		map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.flipY = orm.flipY = false;
		const m = new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: THREE.DoubleSide });
		m.name = 'truck trim'; trims.set(name, { m, ready: Promise.all(wait) });
	}
	return trims.get(name);
}
// fetched ahead of time, so that nobody sees the stand-in
export const preload = name => state.on ? Promise.all([geometries(name), trim(name).ready]) : Promise.resolve();

export function register(g) {
	const u = g.userData, e = EYE[u.V.real];
	u.eye = e; u.seat = [e[0], e[1] - .8, e[2] - .1]; u.doorSide = 1;
	preload(u.V.real).then(([G]) => { swap(g, G); state.loaded++; }).catch(err => { state.failed = (state.failed || 0) + 1; console.warn('truck', u.V.real, err); });
}

const plateGeo = new THREE.PlaneGeometry(.52, .11);
function swap(g, G) {
	const u = g.userData; if (u.real) return;
	const name = u.V.real, I = INDEX[name], real = new THREE.Group(), near = [], parts = {}; real.name = 'real';
	const mat = { trim: trim(name).m, glass: glass(), head: u.head, tail: u.tail, sr: u.siren.r, sb: u.siren.b };
	const add = (node, parent) => {
		for (const k in mat) {
			const key = node + '.' + k; if (!G[key]) continue;
			const o = new THREE.Mesh(G[key], mat[k]); o.castShadow = k === 'trim'; o.receiveShadow = true;
			o.userData.mid = G[key]; o.userData.hi = G[key + '_hi']; o.userData.key = key; parent.add(o); near.push(o); if (node === 'body') parts[k] = o;
		}
	};
	for (const o of [...u.body.children]) if (o.isMesh || o.userData.lightbar) o.removeFromParent(); // the stand-in; the crew stays
	if (u.steerWheel) { u.steerWheel.removeFromParent(); u.steerWheel = null; }
	add('body', real);
	for (const w of u.wheels) {
		const front = w.pivot.position.z > 0, left = w.pivot.position.x > 0, at = front ? I.wF : I.wR;
		for (const o of [...w.spin.children, ...w.pivot.children]) if (o !== w.spin) o.removeFromParent();
		w.pivot.position.set(left ? at[0] : -at[0], at[1], at[2]); w.x0 = w.pivot.position.x;
		const side = new THREE.Group(); if (!left) side.rotation.y = Math.PI; add(front ? 'wheelF' : 'wheelR', side); w.spin.add(side);
	}
	const pm = MD.mats().plate.clone(); pm.map = T.plateTexture(MD.nextPlate()); pm.polygonOffset = true; pm.polygonOffsetFactor = -2;
	for (const [k, s] of [['plateF', 1], ['plateR', -1]]) { const o = new THREE.Mesh(plateGeo, pm); o.position.set(I[k][0], I[k][1], I[k][2] + s * .03); if (s < 0) o.rotation.y = Math.PI; real.add(o); }
	u.body.add(real); lazyModel(real); for (const w of u.wheels) lazyModel(w.spin);

	const far = lazy(new THREE.Group()); far.visible = false; // wheels included
	for (const k in mat) if (G['far.' + k]) { const o = new THREE.Mesh(G['far.' + k], mat[k]); o.castShadow = k === 'trim'; o.receiveShadow = true; o.updateMatrix(); o.matrixAutoUpdate = false; far.add(o); }
	if (u.far) g.remove(u.far);
	g.add(far); u.far = far; u.isFar = false; u.body.visible = true; for (const w of u.wheels) w.pivot.visible = true;
	u.real = real; u.parts = parts; u.near = near; u.level = 'mid'; u.paintRef = parts.trim; u.lod = lod;
	u.onReal?.();
	if (u.show) lod(g, false);
}
function lod(g, far) {
	const u = g.userData;
	if (u.isFar !== far) { u.isFar = far; u.far.visible = far; u.body.visible = !far; for (const w of u.wheels) w.pivot.visible = !far; }
	if (far) return;
	const want = (u.camD ?? 0) < (state.light ? 12 : 19) * (u.level === 'hi' ? 1.15 : 1) ? 'hi' : 'mid';
	if (want === u.level) return;
	u.level = want;
	for (const o of u.near) if (o.userData[want]) level(o, o.userData[want]);
}
