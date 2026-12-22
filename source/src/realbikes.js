// Real motorcycle models (assets/cars/street|superbike|cruiser|scooter.glb, made by tools/cars/bikes.*), used through realcars.js.
// One file per bike holds three levels. trim wears the bike's texture atlas, paint takes the player's colour.
// The fork, handlebar and front wheel turn together around the steering axis, and everything leans with the body.
import * as THREE from 'three';
import * as MD from './models.js';
import * as T from './tex.js';
import { BASE } from './assets.js';
import { lazy, lazyModel } from './perf.js';
import { geometries, glass, level, state } from './realcars.js';
import INDEX from './bikeindex.json';

// saddle: rider's hip height and z; head: a point on the steering axis (y, z); rake: its angle from upright
const RIDE = {
	street: { saddle: [.79, -.16], head: [.98, .5], rake: .42 },
	superbike: { saddle: [.93, -.3], head: [1.06, .46], rake: .44 },
	cruiser: { saddle: [.72, -.26], head: [1.08, .36], rake: .56 },
	scooter: { saddle: [.82, -.2], head: [.98, .36], rake: .36 },
};
export const usable = V => !!INDEX[V.real];

const trims = new Map();
function trim(name) {
	if (!trims.has(name)) {
		const L = new THREE.TextureLoader(), wait = [], get = f => { let t; wait.push(new Promise((ok, no) => { t = L.load(BASE + 'cars/' + name + f, ok, undefined, no); })); return t; };
		const map = get('.webp'), orm = get('_orm.webp');
		map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; map.flipY = orm.flipY = false;
		const m = new THREE.MeshStandardMaterial({ map, roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, side: THREE.DoubleSide });
		m.name = 'bike trim'; trims.set(name, { m, ready: Promise.all(wait) });
	}
	return trims.get(name);
}

export function register(g) {
	const u = g.userData, R = RIDE[u.V.real], [y, z] = R.saddle;
	u.seat = [0, y + .28, z - .02]; u.eye = [0, y + .72, z - .1]; u.doorSide = 1;
	Promise.all([geometries(u.V.real), trim(u.V.real).ready]).then(([G]) => { swap(g, G); state.loaded++; }).catch(e => { state.failed = (state.failed || 0) + 1; console.warn('bike', u.V.real, e); });
}

const plateGeo = new THREE.PlaneGeometry(.21, .11);
function swap(g, G) {
	const u = g.userData; if (u.real) return;
	const name = u.V.real, I = INDEX[name], R = RIDE[name], real = new THREE.Group(), near = [], parts = {}; real.name = 'real';
	const mat = { paint: u.bodyMat, trim: trim(name).m, glass: glass(), head: u.head, tail: u.tail };
	const add = (node, parent) => {
		for (const k in mat) {
			const key = node + '.' + k; if (!G[key]) continue;
			const o = new THREE.Mesh(G[key], mat[k]); o.castShadow = k === 'paint' || k === 'trim'; o.receiveShadow = true;
			o.userData.mid = G[key]; o.userData.hi = G[key + '_hi']; o.userData.key = key; parent.add(o); near.push(o); if (node === 'body') parts[k] = o;
		}
	};
	for (const o of [...u.body.children]) if (o.isMesh) o.removeFromParent(); // the stand-in; riders stay
	add('body', real);
	const [hy, hz] = R.head;
	for (const w of u.wheels) {
		for (const o of [...w.spin.children, ...w.pivot.children]) if (o !== w.spin) o.removeFromParent();
		const at = w.front ? I.wF : I.wR; w.x0 = 0; w.pivot.visible = true; // hidden if the stand-in was far away when the model arrived
		if (w.front) { // steering axis > pivot (turned by the game) > level again > fork and wheel
			const axis = new THREE.Group(), level = new THREE.Group(), fork = new THREE.Group();
			axis.position.set(0, hy, hz); axis.rotation.x = -R.rake; level.rotation.x = R.rake; fork.position.set(0, -hy, -hz);
			w.pivot.position.set(0, 0, 0); w.pivot.rotation.set(0, 0, 0); w.spin.position.set(...at);
			add('fork', fork); add('wheelF', w.spin); fork.add(w.spin); level.add(fork); w.pivot.add(level); axis.add(w.pivot); real.add(axis);
			lazy(fork); parts.fork = fork;
		} else { w.pivot.position.set(...at); w.pivot.rotation.set(0, 0, 0); add('wheelR', w.spin); real.add(w.pivot); }
	}
	const pm = MD.mats().plate.clone(); pm.map = T.plateTexture(MD.nextPlate()); pm.side = THREE.DoubleSide;
	const plate = new THREE.Mesh(plateGeo, pm); plate.position.set(...I.plate); plate.rotation.set(.3, Math.PI, 0); real.add(plate);
	u.body.add(real); lazyModel(real);

	const far = lazy(new THREE.Group()); far.visible = false;
	for (const k in mat) if (G['far.' + k]) { const o = new THREE.Mesh(G['far.' + k], mat[k]); o.castShadow = k === 'paint' || k === 'trim'; o.receiveShadow = true; o.matrixAutoUpdate = false; far.add(o); if (k === 'paint') u.farPaint = o; }
	if (u.far) g.remove(u.far);
	u.body.add(far); u.far = far; u.isFar = false; u.body.visible = true; // on the body, so that it leans and keeps its rider
	u.real = real; u.parts = parts; u.near = near; u.level = 'mid'; u.paintRef = parts.paint; u.lod = lod;
	u.onReal?.();
	if (u.show) lod(g, false);
}
function lod(g, far) {
	const u = g.userData;
	if (u.isFar !== far) { u.isFar = far; u.far.visible = far; u.real.visible = !far; }
	if (far) { if (u.farPaint.material !== u.parts.paint.material) u.farPaint.material = u.parts.paint.material; return; }
	const want = (u.camD ?? 0) < (state.light ? 8 : 14) * (u.level === 'hi' ? 1.15 : 1) ? 'hi' : 'mid';
	if (want === u.level) return;
	u.level = want;
	for (const o of u.near) if (o.userData[want]) level(o, o.userData[want]);
}
