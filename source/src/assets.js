// Real 3D assets loaded at runtime from assets/ (glTF + meshopt + WebP), swapped in over the procedural stand-ins.
// People: Microsoft Rocketbox avatars (MIT). Weapons: Poly Haven and OpenGameArt; street props: Poly Haven. See assets/CREDITS.md.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import * as TX from './tex.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { letGo } from './blackbox.js';
import { lean, discard } from './stow.js';
import { REAL, gunScope } from './models.js';
import { showHuman, slim } from './perf.js';
import * as MO from './motion.js';
import * as RC from './realcars.js';
import * as LK from './looks.js';
import * as SW from './sway.js';
import * as FB from './finebody.js';
import { makeFace, face } from './face.js';
import * as ST from './styles.js';

export const BASE = 'assets/';
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
// (the parser holds on to the whole file; only realcars.js asks it for the names of the parts)
const fetchModel = url => new Promise((res, rej) => loader.load(BASE + url, g => { if (!url.startsWith('cars/')) g.parser = null; res(g); }, undefined, rej));
// phones: models come one after another, and only once the game is on the screen. All at once takes more memory than a phone gives
let gate = null, line = Promise.resolve();
export function queueLoads(ready) { gate = ready; line = ready; }
export const load = url => { if (!gate) return fetchModel(url); const p = line.then(() => fetchModel(url)); line = p.then(() => new Promise(r => setTimeout(r, 30)), () => { }); return p; };
export const status = { people: 0, peopleTotal: 0, weapons: 0, props: 0, failed: 0 };
let aniso = 4, light = false; // light = phones: smaller textures, fewer bodies
// shrink a texture before it ever reaches the GPU (a 1024 map costs 5.3 MB of video memory, a 512 one 1.3 MB)
function shrink(t, max) {
	const i = t?.image, w = i?.width; if (!w || Math.max(w, i.height) <= max) return;
	const k = max / Math.max(w, i.height), c = document.createElement('canvas'); c.width = Math.round(w * k); c.height = Math.round(i.height * k);
	c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); i.close?.(); t.dispose(); t.image = c; t.needsUpdate = true;
}
function shrinkAll(root, max) {
	const done = new Set();
	root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) { const t = m[k]; if (t?.isTexture && !done.has(t.source)) { done.add(t.source); shrink(t, max); } } });
}
function tiny(i, n) { const c = document.createElement('canvas'); c.width = c.height = n; c.getContext('2d', { willReadFrequently: true }).drawImage(i, 0, 0, n, n); return c; }
function release(root) { // see blackbox.js
	const all = [];
	root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) if (m[k]?.isTexture) { all.push(m[k]); if (m.name === 'head' && k !== 'normalMap') m[k].userData.small ||= tiny(m[k].image, 96); } }); // looks.js reads the hair colour off the picture of a head: a small one will do
	letGo(all);
}
function prepMaterials(root, shadow = true, colour = 512) {
	if (light) { if (colour > 512) root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { shrink(m.normalMap, 512); shrink(m.roughnessMap, 512); } }); shrinkAll(root, colour); release(root); }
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
	// new ones go at the end: saved games and other players refer to people by number
	...[11, 12, 13, 14, 16, 17, 18, 20].map(i => 'Male_Adult_' + i), 'Female_Adult_15', 'Female_Adult_17', 'Female_Party_02',
	...[1, 2, 3, 4].map(i => 'Business_Female_0' + i), ...[1, 2, 4, 5, 6, 7].map(i => 'Business_Male_0' + i), 'Delivery_Male_01', 'Medical_Female_02', 'Sports_Male_04',
	...[3, 6, 7].map(i => 'Police_Male_0' + i), ...[2, 5, 6].map(i => 'Military_Male_0' + i), 'Medical_Male_02', 'Medical_Female_03', 'Fire_Male_03',
];
const team = re => PEOPLE.map((n, i) => re.test(n) ? i : -1).filter(i => i >= 0);
// people in uniform are fetched when the first of them comes close, and never walk about as citizens
export const POLICE = team(/^Police/), ARMY = team(/^Military/), MEDICS = team(/^Medical_(Male_02|Female_03)/), FIREMEN = team(/^Fire/), CITIZENS = team(/^(?!Police|Military|Fire|Medical_Male_02|Medical_Female_03)/);
const citizen = i => i < CITIZENS.length;
const isWoman = i => /Female/.test(PEOPLE[i]);
const allRigs = [];
const tpl = []; // loaded avatar templates by PEOPLE index
const ready = []; // indices that finished loading
const BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L Hand', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0'];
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
	return { gltf, yRot, sex: 'm', info: LK.prepare(gltf) };
}

function makeRig(t) {
	const av = skClone(t.gltf.scene);
	av.traverse(o => { if (o.isSkinnedMesh) o.updateMorphTargets?.(); });
	av.rotation.y = t.yRot;
	av.updateMatrixWorld(true);
	const wear = LK.own(av, t.sex === 'f');
	const bones = {};
	av.traverse(o => {
		if (/^Bip01/.test(o.name)) bones[o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] = o;
		if (o.isMesh) {
			o.castShadow = !o.userData.soft; o.receiveShadow = true;
			// fixed bounds round the whole body, so people behind the camera are not drawn
			const inv = new THREE.Matrix4().copy(o.matrixWorld).invert();
			o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, .95, 0), 1.5).applyMatrix4(inv);
			o.boundingBox = new THREE.Box3(new THREE.Vector3(-1.3, -.6, -1.3), new THREE.Vector3(1.3, 2.3, 1.3)).applyMatrix4(inv);
		}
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
	const armSet = new Set(); for (const S of ['L', 'R']) for (const b of ['UpperArm', 'Forearm', 'Hand']) if (bones[S + ' ' + b]) armSet.add(bones[S + ' ' + b]);
	for (const it of items) { it.arm = armSet.has(it.o); it.offArm = it.arm && it.m && /L$/.test(it.m.d); } // offArm = the non-gun arm
	const R = { src: t.gltf.scene, av, items, pelvis, fingers, hi, fi, grip: -1, sex: t.sex, variant: (Math.random() * 97) | 0, handBone: bones[rs + ' Hand'], preHand: map.get(bones[rs + ' Hand'])?.pre.clone(), p0: pelvis.position.clone(), headBone: bones.Head, armBones: [bones['L UpperArm'], bones['R UpperArm']].filter(Boolean), rr: items.map(() => new THREE.Quaternion()), inv };
	R.wear = wear.U; R.soft = wear.soft; R.hair = wear.hair; R.info = t.info; R.face = makeFace(bones);
	// recorded motion writes straight to these 22 bones; the face and the fingers stay as they are, so their matrices are made once
	R.bones = BONES.map(n => bones[n]); R.headRest = rq(bones.Head);
	R.K = MO.measure(R.bones, R.sex, rp(bones['L Foot']).y);
	R.K.handC = R.preHand.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, -1, 0), -HAND_ROLL)); R.K.handInv = R.K.handC.clone().invert().toArray(); R.K.handC = R.K.handC.toArray();
	{ // the supporting hand, described by where its fingers point and where its palm faces (read off the knuckles and the thumb)
		const s = rs === 'R' ? 'L' : 'R', hb = bones[s + ' Hand'], h0 = rp(hb), f = rp(bones[s + ' Finger2']).sub(h0).normalize(), p = f.clone().cross(rp(bones[s + ' Finger01'] || bones[s + ' Finger0']).sub(h0)).normalize();
		R.K.offInv = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.clone().negate(), f.clone().negate(), p.clone().cross(f))).invert().multiply(rq(hb)).toArray();
	}
	R.top = pelvis.parent.getWorldQuaternion(new THREE.Quaternion()).invert(); R.topP = rp(pelvis.parent);
	R.off = []; for (const f of ['1', '2', '3', '4']) for (const k of ['', '1', '2']) { const b = bones[(rs === 'R' ? 'L' : 'R') + ' Finger' + f + k]; if (b) R.off.push({ b, q0: b.quaternion.clone(), curl: k === '' ? 1 : 1.15 }); }
	const moving = new Set([...R.bones]); av.traverse(o => { if (o.isBone && !moving.has(o)) { o.updateMatrix(); o.matrixAutoUpdate = false; } });
	if (!stand.K) learnStand(R);
	allRigs.push(R);
	return R;
}

// recorded motion for a body: with an avatar on, its skeleton; otherwise the stand-in's joints. false = not possible (yet), use poseHuman
export function motion(h, s, owner) {
	if (!MO.ready() || s.sit) return false;
	const R = h.userData.rig; if (!R && !stand.K) return false;
	const K = R ? R.K : stand.K; if (!MO.pose(h, s, K, owner)) return false;
	if (!finite(MO.out.W, MO.NB * 4) || !finite(MO.out.P, 3)) { MO.forget(h); return false; } // a broken pose (NaN) would make limbs vanish and stay gone: start this body's motion over
	h.userData.ps = s;
	show(h, R); return true;
}
function finite(a, n) { for (let i = 0; i < n; i++) if (!Number.isFinite(a[i])) return false; return true; }
// the driver of the player's car
export function seated(h, s) { const R = h.userData.rig; if (!MO.ready() || !(R || stand.K)) return; MO.seat(h, s, R ? R.K : stand.K); show(h, R, !s.bike); if (R) avatarShadow(h, false); }
function show(h, R, shelter) {
	const W = MO.out.W, P = MO.out.P;
	if (!R) { standIn(h, W, P); return; }
	for (let i = 0; i < MO.NB; i++) {
		const q = R.bones[i].quaternion, a = MO.PARENT[i]; _q.fromArray(W, i * 4);
		if (a < 0) { q.multiplyQuaternions(R.top, _q); R.bones[0].position.set(P[0] - R.topP.x, P[1] - R.topP.y, P[2] - R.topP.z).applyQuaternion(R.top); }
		else q.multiplyQuaternions(_q2.fromArray(W, a * 4).conjugate(), _q);
	}
	R.headBone.scale.setScalar(h.userData.head.visible ? 1 : .001); for (const b of R.armBones) b.scale.setScalar(h.userData.armsOff ? .001 : 1);
	fingers(R, h.userData.mo); alive(h, R); carry(h, R); SW.move(h, R.wear, P, W, MO.B.head, MO.B.pelvis, R.headRest, !!h.userData.lodD, shelter);
}
// what only shows close up: the face and the finest hair
function alive(h, R) {
	const u = h.userData; if (R.soft) R.soft.visible = !!u.lodD && !light && !u.noHair;
	const m = u.mo; if (R.wear.uMood) R.wear.uMood.value.set(m?.dr || 0, m?.ti || 0); if (R.face) face(R.face, u, u.ps);
}
// fingers during a gesture (motion.js): how far index, middle, ring and little finger are bent (0-1), and the thumb's angle
const SHAPES = { fuck: [1.12, 0, 1.12, 1.15, .75], thumb: [1.12, 1.12, 1.12, 1.12, -.25], money: [.25, .3, .5, .6, .3], wave: [.05, .03, .05, .08, 0], clap: [.08, .05, .08, .1, 0], cheer: [.05, .03, .05, .08, 0] }, LSHAPES = { money: [.35, .35, .4, .45], wave: null, clap: SHAPES.clap, cheer: SHAPES.cheer };
function fingers(R, m) {
	// loose while walking, half closed while running, fists in a fight, and everybody's hands hang a little differently
	const holding = !!R.handM?.children.some(c => c.visible), fist = m?.fist || 0, own = .22 + ((m?.r || 0) * 5 % 1) * .2, want = Math.max(own, fist), left = m?.leftGrip > .4 && m.gun ? 1 : want;
	const go = (now, to) => now === undefined || Math.abs(to - now) < .03 ? to : now + (to - now) * .25; const a = go(R.fa, holding ? 1 : want), b = go(R.fb, left);
	const hs = m?.hs || '', SR = SHAPES[hs], SL = LSHAPES[hs]; if (R.fkey === 1 && a === R.fa && b === R.fb && hs === R.fs) return; R.fkey = 1; R.fa = a; R.fb = b; R.fs = hs;
	if (SR) for (const [i, f] of R.fingers.entries()) { f.b.quaternion.copy(f.q0).multiply(f.thumb ? _q.setFromAxisAngle(AX_T, SR[4]) : _q.setFromAxisAngle(AX_F, f.curl * FCURL * SR[i / 3 | 0])); f.b.updateMatrix(); } else
	for (const [i, f] of R.fingers.entries()) { f.b.quaternion.copy(f.q0).multiply(f.thumb ? _q.setFromAxisAngle(AX_T, holding ? TUNE.thumb : a * .4) : _q.setFromAxisAngle(AX_F, f.curl * FCURL * (holding ? 1 : a * (.8 + (i / 3 | 0) * .13)))); f.b.updateMatrix(); }
	for (const [i, f] of R.off.entries()) { f.b.quaternion.copy(f.q0).multiply(_q.setFromAxisAngle(AX_F, f.curl * FCURL * (SL ? SL[i / 3 | 0] : b === 1 ? 1 : b * (.8 + (i / 3 | 0) * .13)))); f.b.updateMatrix(); }
}
// the stand-in's joints: straight limbs, mirrored (its gun hand is on the other side)
const stand = { K: null, pre: null };
function learnStand(R) { // measured once, from the first avatar that loads
	stand.pre = new Map(R.items.filter(it => it.m).map(it => [it.m.d, [R.bones.indexOf(it.o), it.m.pre.clone().invert()]])); stand.K = R.K;
}
const SJ = [['hips', null], ['spine', 'hips'], ['neck', 'spine'], ['head', 'neck'], ['shL', 'spine'], ['elL', 'shL'], ['handL', 'elL'], ['shR', 'spine'], ['elR', 'shR'], ['handR', 'elR'], ['hipL', 'hips'], ['kneeL', 'hipL'], ['footL', 'kneeL'], ['hipR', 'hips'], ['kneeR', 'hipR'], ['footR', 'kneeR']];
function standIn(h, W, P) {
	const u = h.userData;
	for (const [j, par] of SJ) { const [i, pre] = stand.pre.get(j), q = DQ[j] ||= new THREE.Quaternion(); q.fromArray(W, i * 4).multiply(pre); q.y = -q.y; q.z = -q.z; if (par) u[j].quaternion.copy(DQ[par]).conjugate().multiply(q); else u[j].quaternion.copy(q); }
	u.hips.position.set(-P[0], P[1] * 1.03 + .01, P[2]);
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
	const armsProc = true; R.fkey = null;
	for (let i = 0; i < R.items.length; i++) {
		const it = R.items[i], parentRR = it.pi < 0 ? avq : R.rr[it.pi];
		if (it.m) {
			R.rr[i].multiplyQuaternions(DQ[it.m.d], it.m.pre);
			it.o.quaternion.copy(_q.copy(parentRR).invert().multiply(R.rr[i]));
		} else { it.o.quaternion.copy(it.lq); R.rr[i].multiplyQuaternions(parentRR, it.lq); }
	}
	// gripping: roll the right hand so the palm faces inward and close the fingers round the grip
	const hm0 = R.handM, holding = hm0 && hm0.children.some(c => c.visible);
	if (holding && R.hi >= 0 && armsProc) {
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
	R.headBone.scale.setScalar(u.head.visible ? 1 : .001); for (const b of R.armBones) b.scale.setScalar(u.armsOff ? .001 : 1);
	for (const f of R.fingers) f.b.updateMatrix();
	alive(h, R); carry(h, R);
}
// held items follow the avatar's right hand
function carry(h, R) {
	const u = h.userData;
	const hr = u.handR, hm = R.handM;
	if (hr.children.length) for (const c of [...hr.children]) if (!c.isMesh) hm.add(c);
	if (hm.children.length && hm.children.some(c => c.visible)) {
		// gun frame = hand bone rotation with the bind-time alignment (and the grip roll) taken back out
		R.handBone.updateWorldMatrix(true, false);
		_m.copy(h.matrixWorld).invert().multiply(R.handBone.matrixWorld);
		_v.setFromMatrixPosition(_m); _q.setFromRotationMatrix(_m);
		if (!R.handC) R.handC = R.preHand.clone().invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, -1, 0), -HAND_ROLL));
		_q.multiply(R.handC);
		hm.matrix.compose(_v, _q, _one).multiply(GRIP);
	}
}
const _one = new THREE.Vector3(1, 1, 1), _m = new THREE.Matrix4();
// fingers close about their own z (a positive turn bends them towards the palm on both hands of every body file); the thumb about its z as well,
// which folds it in over the palm on either side (about y it closed on one hand and opened on the other)
export const TUNE = { roll: 1.5708, fcurl: 1, gripOff: [0, -.035, 0], thumbAx: [0, 0, 1], thumb: .5 };
let HAND_ROLL = TUNE.roll, FCURL = TUNE.fcurl;
const AX_F = new THREE.Vector3(0, 0, 1), AX_T = new THREE.Vector3(...TUNE.thumbAx), GRIP = new THREE.Matrix4();
export function retune() { for (const r of allRigs) r.handC = null; HAND_ROLL = TUNE.roll; FCURL = TUNE.fcurl; GRIP.makeTranslation(...TUNE.gripOff); AX_T.set(...TUNE.thumbAx); }
retune();
function handMirror(h, R) {
	if (!R.handM) { R.handM = new THREE.Group(); R.handM.matrixAutoUpdate = false; }
	h.add(R.handM);
}
function handRestore(h, R) {
	const u = h.userData;
	if (R.handM) { for (const c of [...R.handM.children]) u.handR.add(c); h.remove(R.handM); }
}

const setProcVisible = (h, on) => showHuman(h, on ? 'near' : 'none');
// give (or take back) a realistic body; seed is any integer (picked mod the loaded set). bodies = a test on the number, or a team (POLICE, ARMY)
let lastRig = 0, allIn = false;
const live = []; // how many people wear each body now
export function wantAvatar(h, on, seed = 0, bodies = null) {
	const u = h.userData;
	if (on && !u.rig) {
				let from;
		if (Array.isArray(bodies)) { const i = bodies[Math.abs(seed | 0) % bodies.length]; if (!tpl[i]) { person?.(i); return; } from = [i]; }
		else from = ready.filter(bodies ? i => citizen(i) && bodies(i) : citizen);
		if (!from.length) return;
		const idx = Array.isArray(bodies) ? from[0] : ST.choose(from, live, PEOPLE, u, seed); if (!allIn && !bodies && live[idx] > 0) { u.body = undefined; return; } // still loading: the first bodies to arrive are not handed to the whole street, the simple stand-in waits
		const free = pool.get(idx);
		if (!(free && free.length)) { const now = performance.now(); if (now - lastRig < 60) return; lastRig = now; } // building a body takes a few ms: never several in one frame
		const rig = free && free.length ? free.pop() : makeRig(tpl[idx]);
		rig.idx = idx; if (u.look?.town && !light) LK.scalp(rig.info, rig.av); LK.colour(rig.wear, rig.info, PEOPLE[idx], u.look, seed); live[idx] = (live[idx] || 0) + 1;
		h.add(rig.av); u.rig = rig; u.avOn = true; handMirror(h, rig); ST.apply(h, PEOPLE[idx], seed, light);
		setProcVisible(h, false);
		syncAvatar(h);
	} else if (!on && u.rig) {
		detail(h, false); tintRig(h, null); const rig = u.rig; h.remove(rig.av); handRestore(h, rig); u.rig = null; u.avOn = false;
		live[rig.idx]--; if (!pool.has(rig.idx)) pool.set(rig.idx, []);
		pool.get(rig.idx).push(rig);
		setProcVisible(h, true);
	}
}
// recoloured body (soldiers, islanders): swaps in tinted copies of the materials, shared by everyone with the same body
const tints = new Map(), TINT = { army: 0xb4bc8c, isle: 0xd8a878 };
export function tintRig(h, kind) {
	const R = h.userData.rig; if (!R || (R.tint || null) === kind) return;
	R.tint = kind; const T = TINT[kind];
	R.av.traverse(o => {
		if (!o.isMesh) return;
		o.userData.plain ||= o.material;
		const one = m => { if (!kind) return m; const id = kind + m.uuid; if (!tints.has(id)) { const t = LK.fit(m.clone(), m.look); t.color.multiply(new THREE.Color(T)).multiplyScalar(.85); t.roughness = Math.min(1, (t.roughness ?? .8) + .15); tints.set(id, t); } return tints.get(id); };
		o.material = Array.isArray(o.userData.plain) ? o.userData.plain.map(one) : one(o.userData.plain);
	});
}
// fixed body (player): waits until that avatar has loaded
export function wantAvatarIdx(h, idx, load = false) {
	const u = h.userData;
	idx = ((idx | 0) % PEOPLE.length + PEOPLE.length) % PEOPLE.length;
	if (u.rig && u.rig.idx === -1 - idx) return;
	if (!tpl[idx]) { if (!pending.has(idx)) { pending.add(idx); if (load) person?.(idx); } return; }
	if (u.rig) releaseAvatar(h);
	const rig = makeRig(tpl[idx]); rig.idx = -1 - idx; // never pooled with NPC bodies
	h.add(rig.av); u.rig = rig; u.avOn = true; handMirror(h, rig); setProcVisible(h, false); syncAvatar(h);
}
// only some of the bodies fit into memory at a time: now and then one that nobody wears makes room for one that has not been seen yet
let swapping = false; const seen = new Set();
export async function swap() {
	if (swapping) return false; swapping = true;
	try {
		const busy = new Set(allRigs.filter(r => r.idx < 0 || r.av.parent).map(r => r.src)), old = ready.filter(i => citizen(i) && !(live[i] > 0) && tpl[i] && !busy.has(tpl[i].gltf.scene));
		for (const i of ready) seen.add(i); let next = CITIZENS.filter(i => !tpl[i] && !people1[i]); const fresh = next.filter(i => !seen.has(i)); if (fresh.length) next = fresh; else seen.clear();
		if (!old.length || !next.length) return false;
		// women and men stay in balance, and so do the bald
		const out = old[0], like = next.filter(i => isWoman(i) === isWoman(out) && (!ST.bald(PEOPLE[i]) || Math.random() < .3)); if (!like.length) return false;
		retire(out); await person(like[Math.random() * like.length | 0]); return true;
	} finally { swapping = false; }
}
function retire(i) {
	const T = tpl[i], done = new Set(), drop = o => { if (o && !done.has(o)) { done.add(o); if (o.isBufferGeometry) discard(o); else o.dispose(); } }; tpl[i] = null; people1[i] = null; pending.delete(i); ready.splice(ready.indexOf(i), 1); status.people--;
	const gone = r => r.traverse(o => { if (!o.isMesh) return; for (const g of [o.geometry, o.userData.lo, o.userData.full]) if (g) { drop(g); drop(FB.made(g)); } for (const m of [].concat(o.material)) { for (const k in m) if (m[k]?.isTexture) drop(m[k]); drop(m); } if (o.skeleton) o.skeleton.dispose(); });
	for (const r of pool.get(i) || []) { ST.strip(r); gone(r.av); const k = allRigs.indexOf(r); if (k >= 0) allRigs.splice(k, 1); } pool.delete(i); gone(T.gltf.scene);
}
const pending = new Set(), people1 = [];
let person = null; // loads one body, once
// drop a body for good (player outfit rebuilds): held items go back to the stand-in hand
export function releaseAvatar(h) {
	const u = h.userData, rig = u.rig; if (!rig) return;
	h.remove(rig.av); handRestore(h, rig); u.rig = null; u.avOn = false; setProcVisible(h, true);
	if (rig.idx >= 0) live[rig.idx]--; const i = allRigs.indexOf(rig); if (i >= 0) allRigs.splice(i, 1);
}
// loads one body on demand (clothing shop); false when it could not be fetched
export async function ensureBody(i) { await person?.(i); return !!tpl[i]; }
export const PEOPLE_LABELS = PEOPLE.map((_, i) => { const w = isWoman(i); return (w ? '여자 ' : '남자 ') + PEOPLE.slice(0, i + 1).filter((_, k) => isWoman(k) === w).length; });
// close to the camera: the finer body and head (finebody.js); never on the player's own body, nor on a suit that trims it
export function detail(h, on) {
	const u = h.userData, r = u.rig; if (!r || r.fine === on || (on && u.suit)) return;
	let all = true;
	r.av.traverse(o => { if (!FB.wants(o) && !o.userData.lo) return; o.userData.lo ||= o.geometry; const g = on ? FB.fineOf(o.userData.lo) : o.userData.lo; if (g) o.geometry = g; else all = false; });
	if (all || !on) r.fine = on;
}
export function avatarShadow(h, on) { const r = h.userData.rig; if (r && r.sh !== on) { r.sh = on; r.av.traverse(o => { if (o.isMesh && !o.userData.soft) o.castShadow = on; }); } }
// colours of one person's clothes, shoes, hair and skin (see looks.js); call again when the body changes
export function wear(h, w) { const r = h.userData.rig; if (r) { if (w.hair) LK.scalp(r.info, r.av); LK.paint(r.wear, r.info, { ...w, scalp: true }); } return !!r; }
// the brightness of glowing clothes alone, cheap enough for every frame
export function glow(h, power) { const r = h.userData.rig; if (r) r.wear.uGlow.value = power; }
// for hats: takes the separate hair off (hair painted on the head stays). Call again when the body changes
export function hideHair(h, on) { const u = h.userData, r = u.rig; u.noHair = !!on; if (r?.hair) r.hair.visible = !on; if (r?.soft && on) r.soft.visible = false; }
export const canDye = h => { const r = h.userData.rig; if (r) LK.scalp(r.info, r.av); return r ? LK.canPaint(r.info) : null; };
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
// made by tools/guns: already in gun space, one mesh per moving part. Their measures are REAL in models.js
for (const t in REAL) GUNS[t] = { file: t, made: true };
const gunGroups = {}, gunTpl = {}, asked = {};
export function registerGun(g, type) {
	if (!g || !GUNS[type]) return g;
	if (gunTpl[type]) { swapGun(g, type); return g; }
	(gunGroups[type] ||= []).push(g);
	if (light) g.traverse(o => { if (o.isMesh) o.onBeforeRender = () => { wantGun(type); }; }); // phones fetch a gun when one is first seen
	return g;
}
// one float geometry per part, in gun space; `all` is every part in one, for guns nobody reloads on screen
function bakeGun(gl) {
	gl.scene.updateMatrixWorld(true); const parts = {}, v = new THREE.Vector3();
	gl.scene.traverse(o => {
		if (!o.isMesh) return; let n = o; while (n && !/^(body|mag|slide|bolt|pump|cyl|barrels|cover|head)$/.test(n.name)) n = n.parent;
		const g = o.geometry, q = new THREE.BufferGeometry(), count = g.attributes.position.count, P = new Float32Array(count * 3), N = new Float32Array(count * 3), U = new Float32Array(count * 2), M = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
		for (let i = 0; i < count; i++) { v.fromBufferAttribute(g.attributes.position, i).applyMatrix4(o.matrixWorld).toArray(P, i * 3); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(M).normalize().toArray(N, i * 3); if (g.attributes.uv) { U[i * 2] = g.attributes.uv.getX(i); U[i * 2 + 1] = g.attributes.uv.getY(i); } }
		q.setAttribute('position', new THREE.BufferAttribute(P, 3)); q.setAttribute('normal', new THREE.BufferAttribute(N, 3)); q.setAttribute('uv', new THREE.BufferAttribute(U, 2)); q.setIndex(Array.from(g.index.array)); g.dispose();
		(parts[n?.name || 'body'] ||= []).push([q, o.material]);
	});
	for (const e of parts.mag || []) { e[1] = e[1].clone(); e[1].side = THREE.DoubleSide; } // open at the top, and seen from there in the hand
	const by = new Map(); for (const k in parts) for (const [q, m] of parts[k]) by.has(m) ? by.get(m).push(q) : by.set(m, [q]);
	const all = [...by].map(([m, l]) => [mergeGeometries(l), m]); for (const [q] of all) lean(q); for (const k in parts) for (const [q] of parts[k]) lean(q);
	return { parts, all, pivots: {} };
}
function swapMade(g, type) {
	const T = gunTpl[type], u = g.userData, R = REAL[type], keep = new Set(Object.values(u.att || {})), P = u.parts; let cast = false; u.real = true;
	const drop = o => { if (o.isMesh) { cast ||= o.castShadow; o.geometry.dispose(); } o.removeFromParent(); };
	for (const o of [...g.children]) if (o.isMesh) drop(o);
	const put = (to, list, at) => { for (const [q, m] of list) { const o = new THREE.Mesh(q, m); o.castShadow = cast; o.receiveShadow = true; if (T.pics) o.onBeforeRender = () => drawn(type); if (at) o.position.copy(at).negate(); to.add(o); } };
	if (!P) put(g, T.all);
	else {
		for (const k in P) for (const o of [...P[k].children]) if (!keep.has(o)) drop(o);
		put(g, T.parts.body);
		for (const k in T.parts) {
			if (k === 'body') continue;
			const G = P[k] ||= new THREE.Group(), at = R.pivot?.[k] || G.userData.home?.toArray() || (T.pivots[k] ||= middle(T.parts[k]));
			G.position.set(...at); G.userData = { home: G.position.clone(), hidden: false }; G.visible = true; if (!G.parent) g.add(G); put(G, T.parts[k], G.position);
		}
		for (const k in P) if (!T.parts[k]) { P[k].removeFromParent(); delete P[k]; }
		const e = u.att?.ext; if (e && P.mag) { P.mag.add(e); e.position.copy(P.mag.position).negate(); }
	}
	const s = gunScope(type); if (s) { s.traverse(o => { o.castShadow = cast; }); g.add(s); }
}
const middle = list => { const b = new THREE.Box3(); for (const [q] of list) { q.computeBoundingBox(); b.union(q.boundingBox); } return b.getCenter(new THREE.Vector3()).toArray(); };
function swapGun(g, type) {
	if (g.userData.real) return;
	if (GUNS[type].made) return swapMade(g, type);
	const att = new Set(Object.values(g.userData.att || {}));
	const proc = g.children.filter(o => o.isMesh && !att.has(o)), parts = g.userData.parts, own = [];
	const box = new THREE.Box3();
	for (const k in parts) for (const o of parts[k].children) if (o.isMesh) { own.push([k, o]); if (!parts[k].userData.hidden) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().translate(parts[k].position)); } }
	for (const o of proc) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrix)); }
	const t = gunTpl[type], real = t.scene.clone(); if (t.pics) real.traverse(o => { if (o.isMesh) o.onBeforeRender = () => drawn(type); });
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
	for (const k in parts) { // the moving parts are cut out of the real model; what it has no trace of (a pistol's magazine) stays as drawn
		if (!CUT[type]?.[k]) continue;
		for (const [n, o] of own) if (n === k) o.visible = false;
		const piece = holder.clone(), home = parts[k].userData.home; let any = false;
		const pair = (a, b) => { if (a.isMesh) { const c = cutOut(a, type, k); if (c) { a.geometry = c.rest; b.geometry = c.part; any = true; } else b.visible = false; } a.children.forEach((q, i) => pair(q, b.children[i])); };
		pair(holder, piece); if (!any) continue;
		piece.position.sub(home); parts[k].add(piece); parts[k].userData.hidden = false; parts[k].visible = true;
	}
	const bolt = cuts.get(type + 'bolt'); if (bolt && parts?.bolt) { real.updateMatrix(); holder.updateMatrix(); g.userData.knob = new THREE.Vector3((bolt.min.x + bolt.max.x) / 2, bolt.min.y + .012, bolt.max.z - .005).applyMatrix4(real.matrix).applyMatrix4(holder.matrix); }
	const m = parts?.mag && cuts.get(type + 'mag'); if (m && CUT[type]?.mag) { const w = new THREE.Mesh(new THREE.BoxGeometry((m.max.x - m.min.x) * .94, .003, (m.max.z - m.min.z) * .9), new THREE.MeshStandardMaterial({ color: 0x050505, roughness: .9 })); m.getCenter(w.position); w.position.y = m.max.y + .001; real.add(w); } // the dark well behind the magazine
}
// where the moving parts sit in the downloaded models (in the model's own metres). v: all three corners of a triangle; piece: the loose shell it belongs to
const CUT = {
	pistol: { slide: (v, piece) => piece.min.y > .0445 && !(piece.max.x < -.022 && piece.max.z - piece.min.z < .006) },
	sniper: {
		mag: v => v.every(p => p.x > -.243 && p.x < -.157 && p.y < .0062),
		bolt: v => v.every(p => p.x > -.235 && p.x < -.213 && p.z > .0212),
	},
};
const cuts = new Map();
function cutOut(mesh, type, k) {
	const key = mesh.geometry.uuid + k; if (cuts.has(key)) return cuts.get(key);
	const g = mesh.geometry, P = g.attributes.position, I = g.index, M = mesh.matrix, n = P.count, pts = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(M));
	const par = new Uint32Array(n).map((_, i) => i), top = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, seen = new Map();
	pts.forEach((p, i) => { const h = p.toArray().map(v => v.toFixed(5)).join(); if (seen.has(h)) par[top(i)] = top(seen.get(h)); else seen.set(h, i); });
	for (let i = 0; i < I.count; i += 3) { par[top(I.getX(i))] = top(I.getX(i + 1)); par[top(I.getX(i + 1))] = top(I.getX(i + 2)); }
	const boxes = new Map(); pts.forEach((p, i) => { const r = top(i); if (!boxes.has(r)) boxes.set(r, new THREE.Box3()); boxes.get(r).expandByPoint(p); });
	const a = [], b = [];
	for (let i = 0; i < I.count; i += 3) { const t = [I.getX(i), I.getX(i + 1), I.getX(i + 2)]; (CUT[type][k](t.map(j => pts[j]), boxes.get(top(t[0]))) ? a : b).push(...t); }
	const sub = list => { const q = new THREE.BufferGeometry(); for (const n in g.attributes) q.setAttribute(n, g.attributes[n]); q.setIndex(list); const s = new THREE.Box3(); for (const j of list) s.expandByPoint(pts[j]); q.boundingSphere = s.applyMatrix4(M.clone().invert()).getBoundingSphere(new THREE.Sphere()); return q; };
	const out = a.length ? { part: sub(a), rest: sub(b) } : null; cuts.set(key, out); if (out) { const s = new THREE.Box3(); for (const j of a) s.expandByPoint(pts[j]); cuts.set(type + k, s); } return out;
}
async function wantGun(type) {
	if (asked[type]) return; asked[type] = true;
	try {
		const gl = await load('weapons/' + GUNS[type].file + '.glb');
		prepMaterials(gl.scene, true, GUNS[type].made ? 1024 : 512); // held right in front of the eye: the colours stay sharp on phones too
		const pics = light && picsOf(gl.scene); gunTpl[type] = GUNS[type].made ? bakeGun(gl) : gl; if (pics) { for (const t of pics) t.userData.tiny ||= tiny(t.image, 32); gl.scene.traverse(o => { const t = o.isMesh && o.material.map; if (t) t.userData.hue ||= tiny(t.image, 96).getContext('2d').getImageData(0, 0, 96, 96).data; }); Object.assign(gunTpl[type], { pics, seen: performance.now(), cold: false }); }
		for (const g of gunGroups[type] || []) { g.traverse(o => { if (o.isMesh) o.onBeforeRender = THREE.Object3D.prototype.onBeforeRender; }); swapGun(g, type); }
		delete gunGroups[type]; status.weapons++;
	} catch (e) { status.failed++; console.warn('gun asset', type, e); }
}
// Phones: the pictures of a gun that nobody has looked at for a while leave the graphics chip (4 MB a gun, and some players carry them all).
// They come back when it is drawn again; until they are here a very small copy fills in.
const picsOf = root => { const l = []; root.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k in m) if (m[k]?.isTexture) l.push(m[k]); }); return l; };
function drawn(type) { const T = gunTpl[type]; T.seen = performance.now(); if (!T.cold || T.busy) return; T.busy = true;
	load('weapons/' + GUNS[type].file + '.glb').then(gl => {
		prepMaterials(gl.scene, true, GUNS[type].made ? 1024 : 512); const l = picsOf(gl.scene); if (l.length !== T.pics.length) throw new Error('pictures');
		new Set(T.pics).forEach(t => { const n = l[T.pics.indexOf(t)]; t.dispose(); t.source = n.source; t.needsUpdate = true; n.onUpdate = null; }); letGo(T.pics); T.cold = false;
	}).catch(e => console.warn('gun pictures', type, e)).finally(() => { T.busy = false; });
}
function chill(T) { T.cold = true; const old = new Set(); for (const t of new Set(T.pics)) { old.add(t.source.data); t.dispose(); t.onUpdate = null; t.source = new THREE.Source(t.userData.tiny); t.needsUpdate = true; } for (const i of old) if (i?.close) i.close(); else if (i?.getContext) i.width = i.height = 1; }
// the real models of these, one after the other, also on a phone. There only the shapes are wanted (gunwall.js): the pictures go again at once
export async function fetchGuns(types) { if (!enabled || !status.started) return; for (const t of types) if (GUNS[t] && !asked[t]) { await wantGun(t); const T = gunTpl[t]; if (T?.pics && !T.cold && !T.busy) chill(T); } }
export const phone = () => light;
function coolGuns() {
	const now = performance.now();
	for (const type in gunTpl) { const T = gunTpl[type]; if (!T.pics || T.cold || T.busy || now - T.seen < 20000) continue; chill(T); }
	const used = new Set(); for (const r of allRigs) if (r.fine) r.av.traverse(o => { if (o.isMesh) used.add(o.geometry); }); FB.tidy(used);
}
async function loadGuns() { if (light) setInterval(coolGuns, 10000);
	if (!light) for (const type in GUNS) await wantGun(type); }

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
export async function swapProps(scene, world, player, each) { // player: phones fetch the furniture of the old town when the player comes near some. each(all over the country): called whenever some have been put up
	const near = l => !player ? null : new Promise(r => { const t = setInterval(() => { const p = player(); if (p && l.some(im => { const s = im.boundingSphere || (im.computeBoundingSphere(), im.boundingSphere); return Math.hypot(s.center.x - p.x, s.center.z - p.z) < s.radius + 110; })) { clearInterval(t); r(); } }, 700); });
	const _p = new THREE.Vector3(), jobs = [];
	for (const key in PROPS) jobs.push((async () => {
		const list = world.instanced?.[key]; if (!list?.length) return; // these two stand all over the country
		let gl; try { gl = await loadProp(PROPS[key].file); } catch (e) { status.failed++; return; }
		const pb = new THREE.Box3();
		for (const g of new Set(list.map(im => im.geometry))) { g.computeBoundingBox(); pb.union(g.boundingBox); }
		gl.scene.updateMatrixWorld(true);
		const ab = box3(gl.scene), as = ab.getSize(new THREE.Vector3()), ps = pb.getSize(new THREE.Vector3());
		const sy = ps.y / as.y, sx = ps.x / as.x, sz = ps.z / as.z, s = Math.min(sx, sy, sz) > 0 ? sy : 1;
		const fit = new THREE.Matrix4().makeTranslation(pb.getCenter(_p).x, pb.min.y, pb.getCenter(_p).z)
			.multiply(new THREE.Matrix4().makeScale(key === 'bench' ? sx : s, sy, key === 'bench' ? sz : s))
			.multiply(new THREE.Matrix4().makeTranslation(-ab.getCenter(_p).x, -ab.min.y, -ab.getCenter(_p).z));
		const g0 = list[0].geometry, out = []; (world.swapped ??= {})[key] = [];
		for (const a of list) {
			if (a.geometry !== g0) continue;
			const mats = []; for (let i = 0; i < a.count; i++) { const m = new THREE.Matrix4(); a.getMatrixAt(i, m); mats.push(m); }
			const made = instanceProp(gl, mats, fit); for (const im of made) { im.userData.chunk = a.userData.chunk; scene.add(im); out.push(im); } if (!world.swapped[key].length) world.swapped[key] = made;
		}
		for (const im of list) { scene.remove(im); }
		for (const im of out) im.userData.lod.hide = key === 'bench' ? 90 : 70;
		world.instanced[key] = out;
		status.props++; each?.(true);
	})());
	// extra street furniture next to lamps
	const lamps = world.instanced?.lamp || [];
	const g0 = lamps[0]?.geometry;
	let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
	for (const ex of EXTRA) {
		const spots = [];
		for (const a of lamps) {
			if (a.geometry !== g0) continue;
			const mats = [];
			for (let i = 0; i < a.count; i++) {
				if (rnd() > ex.p) continue;
				const m = new THREE.Matrix4(); a.getMatrixAt(i, m);
				m.multiply(new THREE.Matrix4().makeTranslation(ex.dx, 0, ex.dz ?? -.4)).multiply(new THREE.Matrix4().makeRotationY((rnd() - .5) * .3));
				mats.push(m);
			}
			if (mats.length) spots.push([a, mats]);
		}
		if (spots.length) jobs.push((async () => {
			await near(spots.map(q => q[0])); let gl; try { gl = await loadProp(ex.file); } catch (e) { status.failed++; return; }
			for (const [a, mats] of spots) for (const im of instanceProp(gl, mats)) { im.userData.chunk = a.userData.chunk; im.userData.lod.hide = 70; scene.add(im); }
			status.props++; each?.();
		})());
	}
	await Promise.all(jobs);
}
const propTpl = {}, propGeo = new Map();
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
		const src = light ? slim(o.geometry, .35) : o.geometry, key = src.uuid + o.matrixWorld.elements.map(e => e.toFixed(5)) + (fitMatrix ? fitMatrix.elements.map(e => e.toFixed(5)) : ''); let geo = propGeo.get(key); // every street block uses the same shape
		if (!geo) { geo = src.clone(); geo.applyMatrix4(o.matrixWorld); if (fitMatrix) geo.applyMatrix4(fitMatrix); propGeo.set(key, geo); geo.userData.far = slim(geo, .15, .1); lean(geo); lean(geo.userData.far); }
		const im = new THREE.InstancedMesh(geo, o.material, mats.length);
		mats.forEach((m, i) => im.setMatrixAt(i, m));
		im.castShadow = true; im.receiveShadow = true;
		im.computeBoundingSphere();
		im.userData.lod = { near: geo, far: geo.userData.far, at: 10 };
		out.push(im);
	});
	return out;
}

// ================================================================ cars
// body type -> real car (loaded the first time such a car is built). wheel centres in the model: front +1.49, rear -1.31, height .38
const CARS = { hyper: { file: 'concept', front: 1.49, rear: -1.31, wy: .38 } };
const carTpl = {}, carWait = {};
let enabled = false;
export function registerCar(g) {
	if (RC.usable(g.userData.V)) return RC.register(g);
	const t = g.userData.type, C = CARS[t];
	if (!enabled) return;
	if (!C) { if (!g.userData.V.bike) wantWheels(g); return; }
	if (carTpl[t]) return swapCar(g, t);
	(carWait[t] ||= []).push(g);
	if (carWait[t].length === 1) load('cars/' + C.file + '.glb').then(gl => {
		prepMaterials(gl.scene);
		carTpl[t] = gl; status.cars = (status.cars || 0) + 1;
		for (const w of carWait[t]) swapCar(w, t);
	}).catch(e => { status.failed++; console.warn('car', t, e); });
}
// every other car keeps its body but gets the real alloy wheels + tyres (radius .384 m in the file)
let wheelTpl = null; const wheelWait = [];
function wantWheels(g) {
	if (wheelTpl) return swapWheels(g);
	wheelWait.push(g);
	if (wheelWait.length === 1) load('cars/wheel.glb').then(gl => { prepMaterials(gl.scene); wheelTpl = gl; for (const w of wheelWait) swapWheels(w); }).catch(e => { status.failed++; console.warn('wheel', e); });
}
function swapWheels(g) {
	const u = g.userData; if (u.realWheels) return; u.realWheels = true;
	const s = u.V.wr / .384;
	for (const w of u.wheels) {
		for (const o of [...w.spin.children, ...w.pivot.children]) if (o.isMesh) o.visible = false;
		const wrap = new THREE.Group(); wrap.scale.set(s * .9, s, s);
		if (w.pivot.position.x < 0) wrap.rotation.y = Math.PI;
		const wc = wheelTpl.scene.clone(true); wc.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
		wrap.add(wc); w.spin.add(wrap);
	}
}
const DARK = new THREE.MeshPhysicalMaterial({ color: 0x15171a, metalness: .4, roughness: .35, clearcoat: 1, clearcoatRoughness: .05 });
function swapCar(g, t) {
	const u = g.userData, C = CARS[t], V = u.V;
	if (u.real) return;
	const s = V.wb / (C.front - C.rear);
	const real = carTpl[t].scene.clone(true);
	// pull the wheels out of the body
	const wheels = {};
	real.traverse(o => { const m = /^Wheel(Front|Rear)(L|R)$/.exec(o.name); if (m) wheels[m[1] + m[2]] = o; });
	for (const k in wheels) wheels[k].removeFromParent();
	const swapMat = o => {
		if (!o.isMesh) return;
		const n = o.material.name || '';
		if (/^Paint 1/.test(n)) o.material = u.bodyMat;
		else if (/^Paint 2/.test(n)) o.material = DARK;
		else if (/Headlight/.test(n)) o.material = u.head;
		else if (/Brakelight/.test(n)) o.material = u.tail;
		o.castShadow = true; o.receiveShadow = true;
	};
	real.traverse(swapMat);
	const holder = new THREE.Group();
	holder.scale.setScalar(s);
	holder.position.set(0, V.wr - C.wy * s, -(C.front + C.rear) / 2 * s);
	holder.add(real);
	for (const o of [...u.body.children]) if (o.isMesh) o.visible = false;
	u.body.add(holder);
	// wheels: real tyre + rim + disc spin, the calliper stays with the hub
	for (const w of u.wheels) {
		const side = w.pivot.position.x >= 0 ? 'L' : 'R', key = (w.pivot.position.z > 0 ? 'Front' : 'Rear') + side;
		const src = wheels[key]; if (!src) continue;
		for (const o of [...w.spin.children, ...w.pivot.children]) if (o.isMesh) o.visible = false;
		const wrap = new THREE.Group(); wrap.rotation.x = -Math.PI / 2; wrap.scale.setScalar(s);
		const wc = src.clone(true); wc.position.set(0, 0, 0); wc.quaternion.identity();
		wc.traverse(swapMat);
		wrap.add(wc); w.spin.add(wrap);
	}
	u.real = holder;
	u.onReal?.();
}

// ================================================================ ground & wall textures (Poly Haven CC0 scans replace the canvas-painted ones in place)
const SURF = { street: 'street', paving: 'paving', brick: 'brick', cladding: 'cladding', stone: 'stone', tile: 'tile', panel: 'concrete', sheet: 'metal', asphalt: 'asphalt', sidewalk: 'sidewalk', sand: 'sand', plaster: 'plaster', roofTiles: 'roof' };
export async function swapTextures(world) {
	await gate;
	const tl = new THREE.TextureLoader();
	const img = f => new Promise((res, rej) => tl.load(BASE + 'tex/' + f + '.webp', t => res(t.image), undefined, rej));
	for (const fn in SURF) {
		try {
			const set = TX[fn](), k = SURF[fn];
			const [c, n] = await Promise.all([img(k + '_c'), img(k + '_n')]);
			const ground = k === 'asphalt' || k === 'sidewalk' || k === 'street' || k === 'paving';
			set.map.dispose(); set.map.image = c; if (light && !ground) shrink(set.map, 512); set.map.needsUpdate = true;
			if (set.normalMap) { set.normalMap.dispose(); set.normalMap.image = n; if (light) shrink(set.normalMap, 512); set.normalMap.needsUpdate = true; }
			if (set.roughnessMap) { set.roughnessMap.dispose(); set.roughnessMap.image = await img(k + '_r'); if (light) shrink(set.roughnessMap, 512); set.roughnessMap.needsUpdate = true; }
			if (light) letGo([set.map, set.normalMap, set.roughnessMap].filter(Boolean));
			status.tex = (status.tex || 0) + 1;
		} catch (e) { status.failed++; console.warn('texture', fn, e); }
	}
}

// ================================================================ start
export function start(opts = {}) {
	if (status.started) return; status.started = true; enabled = !opts.lite;
	aniso = opts.aniso || 4; light = !!opts.light;
	status.peopleTotal = PEOPLE.length;
	const people = async () => {
		// each visit shows a different mix first (styles.js)
		const order = ST.order(CITIZENS, PEOPLE), first = opts.player ?? 0; const at = order.indexOf(first); if (at >= 0) order.splice(at, 1); order.unshift(first);
		order.length = Math.min(order.length, opts.people || order.length);
		for (const i of order) await person(i); allIn = true;
		if (order.length < CITIZENS.length) setInterval(() => { if (!document.hidden) swap().catch(e => console.warn('swap', e)); }, light ? 90000 : 35000);
	};
	person = i => people1[i] ||= (async () => {
			try {
				const gl = await load('people/' + PEOPLE[i] + '.glb');
				if (opts.lite) gl.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { m.normalMap?.dispose(); m.normalMap = null; if (m.name !== 'body') shrink(m.map, 256); } }); // about 3 MB a body
				if (light) shrinkAll(gl.scene, 512);
				gl.scene.traverse(o => { if (o.isMesh) for (const m of [].concat(o.material)) { if (m.map) m.map.anisotropy = aniso; shrink(m.roughnessMap, m.name === 'head' || light ? 256 : 512); } });
				if (light) release(gl.scene);
				gl.scene.traverse(o => { if (o.isMesh) lean(o.geometry); }); tpl[i] = bindTemplate(gl); tpl[i].sex = isWoman(i) ? 'f' : 'm'; ready.push(i); status.people++;
			} catch (e) { status.failed++; people1[i] = null; console.warn('avatar', PEOPLE[i], e); }
	})();
	MO.load(BASE + 'anims/').catch(e => { status.failed++; console.warn('motion', e); }); people();
	if (!opts.lite) loadGuns();
}
