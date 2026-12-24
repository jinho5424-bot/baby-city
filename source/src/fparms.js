// The player's own arms in first person, cut from their real body: the same sleeves, skin and build as the third-person avatar.
// Each arm is a small skinned mesh (only the triangles of that arm) on a flat skeleton whose bones are placed directly:
// the hand where the view model wants it, the elbow found by two-bone IK, the fingers closed round what the hand holds.
import * as THREE from 'three';

const V3 = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion;
const nm = b => b.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ');
const _a = new V3(), _b = new V3(), _c = new V3(), _d = new V3(), _e = new V3(), _s = new V3(), _w = new V3(), _el = new V3();
const _m = new M4(), _m2 = new M4(), _m3 = new M4(), _q = new Q(), _q2 = new Q(), _q3 = new Q(), _one = new V3(1, 1, 1);
const basisM = (x, y, z) => new M4().makeBasis(x, y, z);
const pos = m => new V3().setFromMatrixPosition(m);

// the body mesh of a rig: the skinned mesh with the most of this arm in it
function bodyOf(R) {
	let best = null, most = 0;
	R.av.traverse(o => {
		if (!o.isSkinnedMesh || !o.visible || o.userData.soft || [].concat(o.material)[0]?.transparent) return;
		const B = o.skeleton.bones, SI = o.geometry.attributes.skinIndex, SW = o.geometry.attributes.skinWeight; let n = 0;
		for (let i = 0; i < SI.count; i++) for (let k = 0; k < 4; k++) if (SW.getComponent(i, k) > .5 && /Forearm/.test(B[SI.getComponent(i, k)]?.name)) n++;
		if (n > most) { most = n; best = o; }
	});
	return best;
}

function buildArm(R, body, S, right) {
	const sk = body.skeleton, B = sk.bones, names = B.map(nm), plain = sk.plainInverses || sk.boneInverses;
	const idx = n => names.indexOf(n), chain = new Set(names.map((n, i) => (n.startsWith(S + ' ') && /UpperArm|Forearm|Hand|Finger/.test(n)) ? i : -1).filter(i => i >= 0));
	const G = body.geometry, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, NV = SI.count;
	const keepV = new Uint8Array(NV);
	for (let i = 0; i < NV; i++) { let w = 0; for (let k = 0; k < 4; k++) if (chain.has(SI.getComponent(i, k))) w += SW.getComponent(i, k); keepV[i] = w > .5 ? 1 : 0; }
	const I = G.index ? G.index.array : Array.from({ length: NV }, (_, i) => i), tris = [];
	for (let t = 0; t < I.length; t += 3) if (keepV[I[t]] && keepV[I[t + 1]] && keepV[I[t + 2]]) tris.push(I[t], I[t + 1], I[t + 2]);
	if (tris.length < 30) return null;
	// a small geometry with only the kept vertices, and a skeleton with only the bones they use
	const remap = new Map(), used = new Map(), order = [];
	for (const v of tris) if (!remap.has(v)) { remap.set(v, order.length); order.push(v); }
	for (const v of order) for (let k = 0; k < 4; k++) if (SW.getComponent(v, k) > 0) { const b = SI.getComponent(v, k); if (!used.has(b)) used.set(b, used.size); }
	for (const n of ['UpperArm', 'Forearm', 'Hand']) { const b = idx(S + ' ' + n); if (b >= 0 && !used.has(b)) used.set(b, used.size); }
	const g = new THREE.BufferGeometry();
	for (const k of ['position', 'normal', 'uv', 'tangent']) {
		const A = G.attributes[k]; if (!A) continue;
		const a = new Float32Array(order.length * A.itemSize); order.forEach((v, i) => { for (let c = 0; c < A.itemSize; c++) a[i * A.itemSize + c] = A.getComponent(v, c); });
		g.setAttribute(k, new THREE.BufferAttribute(a, A.itemSize));
	}
	const si = new Uint16Array(order.length * 4), sw = new Float32Array(order.length * 4);
	order.forEach((v, i) => { for (let k = 0; k < 4; k++) { const w = SW.getComponent(v, k); sw[i * 4 + k] = w; si[i * 4 + k] = w > 0 ? used.get(SI.getComponent(v, k)) : 0; } });
	g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
	g.setIndex(tris.map(v => remap.get(v)));
	const list = [...used.keys()], bones = list.map(i => { const b = new THREE.Bone(); b.name = B[i].name; b.matrixAutoUpdate = false; return b; });
	const rest = list.map(i => plain[i].clone().invert()); // where each bone stood when the body was made
	const skel = new THREE.Skeleton(bones, list.map(i => sk.boneInverses[i].clone()));
	const root = new THREE.Group(); root.add(...bones);
	const mesh = new THREE.SkinnedMesh(g, body.material); mesh.bind(skel, body.bindMatrix.clone());
	mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true; root.add(mesh);
	const at = n => list.indexOf(idx(S + ' ' + n)), restAt = n => { const i = idx(S + ' ' + n); return i >= 0 ? plain[i].clone().invert() : null; };
	const U = at('UpperArm'), F = at('Forearm'), H = at('Hand');
	const jU = pos(rest[U]), jF = pos(rest[F]), jH = pos(rest[H]);
	// the hand, read off its knuckles and the way its fingers close
	const k2 = restAt('Finger2') || restAt('Finger1'), k1 = restAt('Finger1') || k2, k4 = restAt('Finger4') || restAt('Finger3') || k2, t2 = restAt('Finger21');
	const fwd = pos(k2).sub(jH).normalize(), hl = pos(k2).distanceTo(jH);
	let palm;
	if (t2) { const tip = pos(t2), j = pos(k2), ax = new V3().setFromMatrixColumn(k2, 2).normalize(); palm = tip.clone().sub(j).applyAxisAngle(ax, -1).add(j).sub(tip); }
	else palm = new V3().crossVectors(fwd, pos(k1).sub(pos(k4)));
	palm.addScaledVector(fwd, -palm.dot(fwd)).normalize();
	const side = new V3().crossVectors(fwd, palm).multiplyScalar(right ? 1 : -1);
	const handRest = basisM(fwd, palm, side), handRestInv = handRest.clone().transpose();
	// fingers: the rest offset of each joint from its parent, and how much it closes
	const fingers = [];
	for (const f of ['0', '1', '2', '3', '4']) for (const k of ['', '1', '2']) {
		const n = 'Finger' + f + k, i = at(n); if (i < 0) continue;
		const p = at(k === '' ? 'Hand' : 'Finger' + f + (k === '2' ? '1' : '')); if (p < 0) continue;
		fingers.push({ i, p, rel: rest[p].clone().invert().multiply(rest[i]), thumb: f === '0', curl: k === '' ? 1.1 : 1.25 });
	}
	// rest front of the body (towards the face), so the elbow bends the right way
	const hd = idx('Head'), ey = idx('LEye') >= 0 ? idx('LEye') : idx('MNose'), uR = jF.clone().sub(jU).normalize();
	const front = hd >= 0 && ey >= 0 ? pos(plain[ey].clone().invert()).sub(pos(plain[hd].clone().invert())) : new V3(0, 0, 1);
	front.addScaledVector(uR, -front.dot(uR)).normalize();
	const upRest = basisM(uR, front, new V3().crossVectors(uR, front)).transpose();
	return { root, mesh, bones, rest, U, F, H, jU, jF, jH, L1: jF.distanceTo(jU), L2: jH.distanceTo(jF), hl, handRestInv, upRest, fingers, right };
}

// one pair of arms for a rig (rebuilt when the body or its build changes)
export function armsFor(R) {
	if (!R) return null;
	const A0 = R.fpArms; if (A0 && A0.key === A0.body.skeleton.boneInverses) return A0;
	if (R.fpFail === R.av) return null;
	const body = bodyOf(R); if (!body) { R.fpFail = R.av; return null; }
	const key = body.skeleton.boneInverses;
	if (A0) dispose(A0);
	const rs = /(^|[ _])L[ _]Hand$/.test(R.handBone?.name || '') ? 'L' : 'R', ls = rs === 'R' ? 'L' : 'R';
	const r = buildArm(R, body, rs, true), l = buildArm(R, body, ls, false);
	if (!r || !l) { R.fpFail = R.av; return null; }
	const group = new THREE.Group(); group.add(r.root, l.root);
	return R.fpArms = { key, body, group, r, l };
}
export function dispose(A) { A.group.removeFromParent(); for (const a of [A.r, A.l]) { a.mesh.geometry.dispose(); a.mesh.skeleton.dispose(); } }

const AX_F = new V3(0, 0, 1), AX_T = new V3(0, 0, 1); // both close towards the palm with a positive turn (assets.js TUNE)
const PF = new V3(-1, 0, 0), PP = new V3(0, 1, 0);
// p, q: where the held thing's axis runs through the hand and how the hand lies round it (the view model's grip frame, see viewarms.js)
// sh: the shoulder, e: which way the elbow points, curl: 0 open .. 1 closed (all in the space of the arms' parent)
export function place(a, p, q, sh, e, curl = 1, T = {}) {
	const { rest, bones } = a;
	// hand: its fingers along -x of the grip frame, palm towards +y, thumb side towards -z (right) / +z (left)
	_a.copy(PF).applyQuaternion(q); _b.copy(PP).applyQuaternion(q); _c.crossVectors(_a, _b).multiplyScalar(a.right ? 1 : -1);
	const Rh = _m.makeBasis(_a, _b, _c).multiply(a.handRestInv); // rest hand frame -> wanted hand frame
	const back = (T.back ?? .74) * a.hl, below = T.below ?? .034;
	_w.set(p[0], p[1], p[2]).addScaledVector(_a, -back).addScaledVector(_b, -below); // the wrist
	// two-bone IK, shoulder -> elbow -> wrist; a shoulder out of reach is brought nearer
	const L1 = a.L1, L2 = a.L2; _s.copy(sh); _d.subVectors(_w, _s); let d = _d.length(); const maxD = (L1 + L2) * .985;
	if (d > maxD) { _s.addScaledVector(_d, (d - maxD) / d); d = maxD; }
	d = Math.max(d, Math.abs(L1 - L2) + .02); _d.normalize();
	_e.subVectors(e, _s); _e.addScaledVector(_d, -_e.dot(_d)); if (_e.lengthSq() < 1e-8) _e.set(0, -1, 0).addScaledVector(_d, -_d.y); _e.normalize();
	const ca = Math.min(1, Math.max(-1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), sa = Math.sqrt(1 - ca * ca);
	_el.copy(_s).addScaledVector(_d, ca * L1).addScaledVector(_e, sa * L1);
	if (T.align != null) { // the forearm in line with the hand, a little below it (as a wrist holds a grip), and the shoulder follows: it is out of sight
		const t = T.align; _c.crossVectors(_a, _b).multiplyScalar(a.right ? 1 : -1); // towards the back of the hand: the elbow sits below the grip
		_d.copy(_a).multiplyScalar(Math.cos(t)).addScaledVector(_c, Math.sin(t)).normalize(); // elbow -> wrist
		_el.copy(_w).addScaledVector(_d, -L2);
		_d.subVectors(sh, _el); if (_d.lengthSq() < 1e-6) _d.set(0, -1, 1); _d.normalize(); _s.copy(_el).addScaledVector(_d, L1);
	}
	// upper arm: rest bone direction onto shoulder->elbow, bent in the plane of the arm
	const uD = _b.subVectors(_el, _s).normalize().clone(), bend = new V3().subVectors(_w, _el); bend.addScaledVector(uD, -bend.dot(uD));
	if (bend.lengthSq() < 1e-6) bend.copy(_e).negate(); bend.normalize();
	const qU = _q.setFromRotationMatrix(_m3.makeBasis(uD, bend, new V3().crossVectors(uD, bend)).multiply(a.upRest));
	// the elbow bends in the plane that holds the wrist: turn the arm about its own axis so the rest forearm swings into it
	const fR = _c.subVectors(a.jH, a.jF).normalize().applyQuaternion(qU), fD = _d.subVectors(_w, _el).normalize().clone();
	const qF0 = _q2.setFromUnitVectors(fR, fD).multiply(qU);
	// the forearm takes half of the hand's roll about the forearm, so the wrist does not wring
	const qH = new Q().setFromRotationMatrix(Rh), rel = _q3.copy(qF0).invert().premultiply(qH); // hand relative to forearm (world-side)
	const ax = fD, tw = new Q(rel.x, rel.y, rel.z, rel.w); { const pr = ax.x * tw.x + ax.y * tw.y + ax.z * tw.z; tw.set(ax.x * pr, ax.y * pr, ax.z * pr, tw.w).normalize(); }
	const half = new Q().slerp(tw, .5), qF = half.multiply(qF0);
	const rig = (qq, from, to) => _m2.compose(to, qq, _one).multiply(_m3.makeTranslation(-from.x, -from.y, -from.z));
	const XU = rig(qU, a.jU, _s).clone(), XF = rig(qF, a.jF, _el).clone(), XH = rig(qH, a.jH, _w).clone();
	for (let i = 0; i < bones.length; i++) bones[i].matrix.multiplyMatrices(XU, rest[i]);
	bones[a.F].matrix.multiplyMatrices(XF, rest[a.F]); bones[a.H].matrix.multiplyMatrices(XH, rest[a.H]);
	for (const f of a.fingers) {
		_q.setFromAxisAngle(f.thumb ? AX_T : AX_F, f.thumb ? (T.thumb ?? .5) * curl : f.curl * curl * (T.fcurl ?? 1));
		bones[f.i].matrix.multiplyMatrices(bones[f.p].matrix, f.rel).multiply(_m3.makeRotationFromQuaternion(_q));
	}
	for (const b of bones) b.matrixWorldNeedsUpdate = true;
}
