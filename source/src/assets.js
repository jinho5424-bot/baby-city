// Real 3D assets loaded at runtime from assets/ (glTF + meshopt + WebP), swapped in over the procedural stand-ins.
// People: Microsoft Rocketbox avatars (MIT). Weapons and street props: Poly Haven (CC0). See assets/CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';

const BASE = 'assets/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const load = url => new Promise((res, rej) => loader.load(BASE + url, res, undefined, rej));
export const status = { people: 0, peopleTotal: 0, weapons: 0, props: 0, failed: 0 };
let aniso = 4;
function prepMaterials(root, shadow = true) {
	root.traverse(o => {
		if (!o.isMesh) return;
		o.castShadow = shadow; o.receiveShadow = true;
		for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap']) if (m[k]) m[k].anisotropy = aniso;
	});
}

// ================================================================ people
export const PEOPLE = [
	...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => 'Male_Adult_' + String(i).padStart(2, '0')),
	...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14].map(i => 'Female_Adult_' + String(i).padStart(2, '0')),
];
const tpl = []; // loaded avatar templates by PEOPLE index
const ready = []; // indices that finished loading
const pool = new Map(); // idx -> [free clones]

// driver joint (procedural rig in models.js) -> Rocketbox bone; L/R resolved by side at bind time
const MAP = [
	['hips', 'Pelvis'], ['spine', 'Spine'], ['neck', 'Neck'], ['head', 'Head'],
	['sh', 'UpperArm', 1], ['el', 'Forearm', 1], ['hand', 'Hand', 1],
	['hip', 'Thigh', 1], ['knee', 'Calf', 1], ['foot', 'Foot', 1],
];
// limbs whose rest direction is re-aimed onto the driver's rest direction (driver limbs hang straight down)
const AIM = { UpperArm: 'Forearm', Forearm: 'Hand', Thigh: 'Calf', Calf: 'Foot' };

function bindTemplate(gltf) {
	const scene = gltf.scene;
	const bones = {};
	scene.traverse(o => { if (o.isBone || /^Bip01/.test(o.name)) bones[o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] = o; });
	scene.updateMatrixWorld(true);
	// face +Z like the procedural rig
	const eye = new THREE.Vector3(), head = new THREE.Vector3();
	(bones.LEye || bones.MNose).getWorldPosition(eye); bones.Head.getWorldPosition(head);
	const yRot = eye.z < head.z ? Math.PI : 0;
	return { gltf, yRot };
}

function makeRig(t) {
	const av = skClone(t.gltf.scene);
	av.rotation.y = t.yRot;
	av.updateMatrixWorld(true);
	const bones = {};
	av.traverse(o => {
		if (/^Bip01/.test(o.name)) bones[o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] = o;
		if (o.isMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; }
	});
	const inv = new THREE.Matrix4().copy(av.matrixWorld).invert();
	const rq = o => o.getWorldQuaternion(new THREE.Quaternion()); // av has no parent yet => root-relative
	const rp = o => o.getWorldPosition(new THREE.Vector3());
	const map = new Map();
	for (const [d, b, sided] of MAP) {
		for (const S of sided ? ['L', 'R'] : ['']) {
			const bone = bones[sided ? S + ' ' + b : b];
			if (!bone) continue;
			// procedural 'L' side sits at -x; pick the bone on the same side
			const x = rp(bone).x, dk = sided ? d + (x < 0 ? 'R' : 'L') : d; // rig is mirrored onto the avatar so guns sit in the right hand
			let pre = rq(bone);
			const child = AIM[b] && bones[S + ' ' + AIM[b]];
			if (child) {
				const dir = rp(child).sub(rp(bone)).normalize();
				pre = new THREE.Quaternion().setFromUnitVectors(dir, new THREE.Vector3(0, -1, 0)).multiply(pre);
			}
			if (b === 'Hand') pre = map.get(bones[S + ' Forearm'])?.align.clone().multiply(rq(bone)) || pre;
			const align = pre.clone().multiply(rq(bone).invert());
			map.set(bone, { d: dk, pre, align });
		}
	}
	// ordered list: mapped bones + their ancestors (parents first)
	const order = [], seen = new Set();
	const add = o => { if (!o || o === av || seen.has(o)) return; add(o.parent); seen.add(o); order.push(o); };
	for (const b of map.keys()) add(b);
	const items = order.map(o => ({ o, m: map.get(o), pi: order.indexOf(o.parent), lq: o.quaternion.clone() }));
	const pelvis = bones.Pelvis;
	const rs = rp(bones['R Hand']).x < 0 ? 'R' : 'L'; // the avatar's right hand sits at -x after facing +Z
	const fingers = [];
	for (const f of ['1', '2', '3', '4']) for (const k of ['', '1', '2']) { const b = bones[rs + ' Finger' + f + k]; if (b) fingers.push({ b, q0: b.quaternion.clone(), curl: k === '' ? 1.1 : 1.25 }); }
	for (const k of ['0', '01', '02']) { const b = bones[rs + ' Finger' + k]; if (b) fingers.push({ b, q0: b.quaternion.clone(), curl: .35, thumb: true }); }
	const hi = items.findIndex(it => it.o === bones[rs + ' Hand']), fi = items.findIndex(it => it.o === bones[rs + ' Forearm']);
	return { av, items, pelvis, fingers, hi, fi, grip: -1, p0: pelvis.position.clone(), headBone: bones.Head, rr: items.map(() => new THREE.Quaternion()), inv };
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3();
const DQ = {};
// call after poseHuman: copies the procedural joint rotations onto the skinned skeleton
export function syncAvatar(h) {
	const u = h.userData, R = u.rig;
	if (!R) return;
	// root-relative driver rotations
	DQ.hips = (DQ.hips || new THREE.Quaternion()).copy(u.hips.quaternion);
	DQ.spine = (DQ.spine || new THREE.Quaternion()).multiplyQuaternions(DQ.hips, u.spine.quaternion);
	DQ.neck = (DQ.neck || new THREE.Quaternion()).multiplyQuaternions(DQ.spine, u.neck.quaternion);
	DQ.head = (DQ.head || new THREE.Quaternion()).multiplyQuaternions(DQ.neck, u.head.quaternion);
	for (const S of ['L', 'R']) {
		const sh = DQ['sh' + S] = (DQ['sh' + S] || new THREE.Quaternion()).multiplyQuaternions(DQ.spine, u['sh' + S].quaternion);
		const el = DQ['el' + S] = (DQ['el' + S] || new THREE.Quaternion()).multiplyQuaternions(sh, u['el' + S].quaternion);
		DQ['hand' + S] = (DQ['hand' + S] || new THREE.Quaternion()).multiplyQuaternions(el, u['hand' + S].quaternion);
		const hp = DQ['hip' + S] = (DQ['hip' + S] || new THREE.Quaternion()).multiplyQuaternions(DQ.hips, u['hip' + S].quaternion);
		const kn = DQ['knee' + S] = (DQ['knee' + S] || new THREE.Quaternion()).multiplyQuaternions(hp, u['knee' + S].quaternion);
		DQ['foot' + S] = (DQ['foot' + S] || new THREE.Quaternion()).multiplyQuaternions(kn, u['foot' + S].quaternion);
	}
	// mirror the procedural pose across the body's centre plane (the stand-in rig holds guns at +x, the avatar's left)
	for (const k in DQ) { const q = DQ[k]; q.y = -q.y; q.z = -q.z; }
	const avq = R.av.quaternion;
	for (let i = 0; i < R.items.length; i++) {
		const it = R.items[i], parentRR = it.pi < 0 ? avq : R.rr[it.pi];
		if (it.m) {
			R.rr[i].multiplyQuaternions(DQ[it.m.d], it.m.pre);
			it.o.quaternion.copy(_q.copy(parentRR).invert().multiply(R.rr[i]));
		} else R.rr[i].multiplyQuaternions(parentRR, it.lq);
	}
	// gripping: roll the right hand so the palm faces inward and close the fingers round the grip
	const hm0 = R.handM, holding = hm0 && hm0.children.some(c => c.visible);
	if (holding && R.hi >= 0) {
		const hb = R.items[R.hi];
		_v.set(0, -1, 0).applyQuaternion(DQ.handR).normalize(); // arm axis (mirrored pose)
		_q.setFromAxisAngle(_v, HAND_ROLL);
		R.rr[R.hi].premultiply(_q);
		hb.o.quaternion.copy(_q2.copy(R.rr[hb.pi] || avq).invert().multiply(R.rr[R.hi]));
	}
	if (R.grip !== holding) { R.grip = holding; for (const f of R.fingers) { f.b.quaternion.copy(f.q0); if (holding) f.b.quaternion.multiply(f.thumb ? _q.setFromAxisAngle(AX_T, TUNE.thumb) : _q.setFromAxisAngle(AX_F, f.curl * FCURL)); } }
	// pelvis follows the driver hip height (bob, sitting)
	const pi = R.items.findIndex(it => it.o === R.pelvis);
	const parentRR = R.items[pi].pi < 0 ? avq : R.rr[R.items[pi].pi];
	_v.set(-u.hips.position.x, u.hips.position.y - .98, u.hips.position.z).applyQuaternion(_q2.copy(parentRR).invert());
	R.pelvis.position.copy(R.p0).add(_v);
	R.headBone.scale.setScalar(u.head.visible ? 1 : .001);
	// held items follow the mirrored right hand
	const hr = u.handR, hm = R.handM;
	if (hr.children.length) for (const c of [...hr.children]) if (!c.isMesh) hm.add(c);
	if (hm.children.length && hm.children.some(c => c.visible)) {
		hr.updateWorldMatrix(true, false);
		_m.copy(h.matrixWorld).invert().multiply(hr.matrixWorld);
		hm.matrix.multiplyMatrices(MIR, _m).multiply(MIR).multiply(GRIP);
	}
}
const MIR = new THREE.Matrix4().makeScale(-1, 1, 1), _m = new THREE.Matrix4();
export const TUNE = { roll: 1.5708, fcurl: -1, gripOff: [0, .045, -.07], thumbAx: [0, 1, 0], thumb: .6 };
let HAND_ROLL = TUNE.roll, FCURL = TUNE.fcurl;
const AX_F = new THREE.Vector3(0, 0, 1), AX_T = new THREE.Vector3(0, 1, 0), GRIP = new THREE.Matrix4();
export function retune() { HAND_ROLL = TUNE.roll; FCURL = TUNE.fcurl; GRIP.makeTranslation(...TUNE.gripOff); AX_T.set(...TUNE.thumbAx); }
retune();
function handMirror(h, R) {
	if (!R.handM) { R.handM = new THREE.Group(); R.handM.matrixAutoUpdate = false; }
	h.add(R.handM);
}
function handRestore(h, R) {
	const u = h.userData;
	if (R.handM) { for (const c of [...R.handM.children]) u.handR.add(c); h.remove(R.handM); }
}

function setProcVisible(u, on) {
	if (!on) { u.procVis = u.all.map(o => o.visible); for (const o of u.all) o.visible = false; for (const o of u.det) o.visible = false; return; }
	u.all.forEach((o, i) => o.visible = u.procVis ? u.procVis[i] : true);
	for (const o of u.det) o.visible = !!u.lodD;
}
// give (or take back) a realistic body; idx is any integer (picked mod the loaded set)
export function wantAvatar(h, on, seed = 0) {
	const u = h.userData;
	if (on && !u.rig) {
		if (!ready.length) return;
		const idx = ready[Math.abs(seed | 0) % ready.length];
		const free = pool.get(idx);
		const rig = free && free.length ? free.pop() : makeRig(tpl[idx]);
		rig.idx = idx;
		h.add(rig.av); u.rig = rig; u.avOn = true; handMirror(h, rig);
		setProcVisible(u, false);
		syncAvatar(h);
	} else if (!on && u.rig) {
		const rig = u.rig; h.remove(rig.av); handRestore(h, rig); u.rig = null; u.avOn = false;
		if (!pool.has(rig.idx)) pool.set(rig.idx, []);
		pool.get(rig.idx).push(rig);
		setProcVisible(u, true);
	}
}
// fixed body (player): waits until that avatar has loaded
export function wantAvatarIdx(h, idx) {
	const u = h.userData;
	idx = ((idx | 0) % PEOPLE.length + PEOPLE.length) % PEOPLE.length;
	if (u.rig && u.rig.idx === -1 - idx) return;
	if (!tpl[idx]) { if (!pending.has(idx)) pending.add(idx); return; }
	if (u.rig) wantAvatar(h, false);
	const rig = makeRig(tpl[idx]); rig.idx = -1 - idx; // never pooled with NPC bodies
	h.add(rig.av); u.rig = rig; u.avOn = true; handMirror(h, rig); setProcVisible(u, false); syncAvatar(h);
}
const pending = new Set();
export function avatarShadow(h, on) { const r = h.userData.rig; if (r && r.sh !== on) { r.sh = on; r.av.traverse(o => { if (o.isMesh) o.castShadow = on; }); } }
export const peopleReady = () => ready.length;

// ================================================================ weapons
// procedural gun groups register here; when the real model arrives it replaces the stand-in meshes
const GUNS = {
	pistol: { file: 'service_pistol', rotY: -Math.PI / 2 },
	sniper: { file: 'bolt_action_rifle_7_62', rotY: -Math.PI / 2 },
	bat: { file: 'baseball_bat', rotX: Math.PI / 2 },
	machete: { file: 'machete', rotX: Math.PI / 2 },
	axe: { file: 'wooden_axe', rotX: Math.PI / 2 },
	katana: { file: 'antique_katana_01', rotX: Math.PI / 2 },
};
const gunGroups = {}, gunTpl = {};
export function registerGun(g, type) {
	if (!g || !GUNS[type]) return g;
	(gunGroups[type] ||= []).push(g);
	if (gunTpl[type]) swapGun(g, type);
	return g;
}
function swapGun(g, type) {
	if (g.userData.real) return;
	const att = new Set(Object.values(g.userData.att || {}));
	const proc = g.children.filter(o => o.isMesh && !att.has(o));
	const box = new THREE.Box3();
	for (const o of proc) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); }
	const t = gunTpl[type], real = t.scene.clone();
	const holder = new THREE.Group(); holder.add(real);
	real.rotation.set(GUNS[type].rotX || 0, GUNS[type].rotY || 0, 0);
	real.updateMatrixWorld(true);
	const rb = new THREE.Box3().setFromObject(real);
	const s = (box.max.z - box.min.z) / (rb.max.z - rb.min.z);
	holder.scale.setScalar(s);
	const pc = box.getCenter(new THREE.Vector3()), rc = rb.getCenter(new THREE.Vector3());
	holder.position.set(pc.x - rc.x * s, pc.y - rc.y * s, pc.z - rc.z * s);
	const cast = proc.some(o => o.castShadow);
	holder.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = true; } });
	for (const o of proc) o.visible = false;
	g.add(holder); g.userData.real = holder;
}
async function loadGuns() {
	for (const type in GUNS) {
		try {
			const gl = await load('weapons/' + GUNS[type].file + '.glb');
			prepMaterials(gl.scene);
			gunTpl[type] = gl;
			for (const g of gunGroups[type] || []) swapGun(g, type);
			status.weapons++;
		} catch (e) { status.failed++; console.warn('gun asset', type, e); }
	}
}

// ================================================================ street props (instanced)
// key in world.instanced -> file; fit = target height in metres
export const PROPS = {
	hydrant: { file: 'fire_hydrant', h: .8 },
	bench: { file: 'painted_wooden_bench', h: .89 },
};
// extra scattered props: built from existing anchors
// placed beside street lamps (offset along the lamp's local x, i.e. along the kerb)
const EXTRA = [
	{ file: 'utility_box_02', p: .16, dx: 1.6 }, { file: 'utility_box_01', p: .1, dx: -1.5 }, { file: 'planter_box_01', p: .2, dx: 2.6 },
	{ file: 'Barrel_01', p: .05, dx: -2.4 }, { file: 'cardboard_box_01', p: .06, dx: -1.2, dz: -.9 }, { file: 'korean_fire_extinguisher_01', p: .03, dx: 1.1, dz: -.9 },
];
const box3 = (o) => new THREE.Box3().setFromObject(o);
export async function swapProps(scene, world) {
	const _p = new THREE.Vector3();
	for (const key in PROPS) {
		const list = world.instanced?.[key]; if (!list?.length) continue;
		let gl; try { gl = await loadProp(PROPS[key].file); } catch (e) { status.failed++; continue; }
		const pb = new THREE.Box3();
		for (const g of new Set(list.map(im => im.geometry))) { g.computeBoundingBox(); pb.union(g.boundingBox); }
		gl.scene.updateMatrixWorld(true);
		const ab = box3(gl.scene), as = ab.getSize(new THREE.Vector3()), ps = pb.getSize(new THREE.Vector3());
		const sy = ps.y / as.y, sx = ps.x / as.x, sz = ps.z / as.z, s = Math.min(sx, sy, sz) > 0 ? sy : 1;
		const fit = new THREE.Matrix4().makeTranslation(pb.getCenter(_p).x, pb.min.y, pb.getCenter(_p).z)
			.multiply(new THREE.Matrix4().makeScale(key === 'bench' ? sx : s, sy, key === 'bench' ? sz : s))
			.multiply(new THREE.Matrix4().makeTranslation(-ab.getCenter(_p).x, -ab.min.y, -ab.getCenter(_p).z));
		const g0 = list[0].geometry, out = [];
		for (const a of list) {
			if (a.geometry !== g0) continue;
			const mats = []; for (let i = 0; i < a.count; i++) { const m = new THREE.Matrix4(); a.getMatrixAt(i, m); mats.push(m); }
			for (const im of instanceProp(gl, mats, fit)) { im.userData.chunk = a.userData.chunk; scene.add(im); out.push(im); }
		}
		for (const im of list) { scene.remove(im); }
		world.instanced[key] = out;
		status.props++;
	}
	// extra street furniture next to lamps
	const lamps = world.instanced?.lamp; if (!lamps?.length) return;
	const g0 = lamps[0].geometry;
	let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
	for (const ex of EXTRA) {
		let gl; try { gl = await loadProp(ex.file); } catch (e) { status.failed++; continue; }
		for (const a of lamps) {
			if (a.geometry !== g0) continue;
			const mats = [];
			for (let i = 0; i < a.count; i++) {
				if (rnd() > ex.p) continue;
				const m = new THREE.Matrix4(); a.getMatrixAt(i, m);
				m.multiply(new THREE.Matrix4().makeTranslation(ex.dx, 0, ex.dz ?? -.4)).multiply(new THREE.Matrix4().makeRotationY((rnd() - .5) * .3));
				mats.push(m);
			}
			if (!mats.length) continue;
			for (const im of instanceProp(gl, mats)) { im.userData.chunk = a.userData.chunk; scene.add(im); }
		}
		status.props++;
	}
}
const propTpl = {};
export async function loadProp(file) {
	if (!propTpl[file]) propTpl[file] = load('props/' + file + '.glb').then(gl => { prepMaterials(gl.scene); return gl; });
	return propTpl[file];
}
// turn a glTF scene into instanced meshes for a list of matrices
export function instanceProp(gl, mats, fitMatrix) {
	const out = [];
	gl.scene.updateMatrixWorld(true);
	gl.scene.traverse(o => {
		if (!o.isMesh) return;
		const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
		if (fitMatrix) geo.applyMatrix4(fitMatrix);
		const im = new THREE.InstancedMesh(geo, o.material, mats.length);
		mats.forEach((m, i) => im.setMatrixAt(i, m));
		im.castShadow = true; im.receiveShadow = true;
		im.computeBoundingSphere();
		out.push(im);
	});
	return out;
}

// ================================================================ start
export function start(opts = {}) {
	if (status.started) return; status.started = true;
	aniso = opts.aniso || 4;
	status.peopleTotal = PEOPLE.length;
	const people = async () => {
		// shuffle so each visit shows a different mix first
		const order = PEOPLE.map((_, i) => i).sort(() => Math.random() - .5);
		const first = opts.player ?? 0; order.splice(order.indexOf(first), 1); order.unshift(first);
		for (const i of order) {
			try {
				const gl = await load('people/' + PEOPLE[i] + '.glb');
				gl.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = aniso; m.envMapIntensity = .8; } });
				tpl[i] = bindTemplate(gl); ready.push(i); status.people++;
			} catch (e) { status.failed++; console.warn('avatar', PEOPLE[i], e); }
		}
	};
	people();
	loadGuns();
}
