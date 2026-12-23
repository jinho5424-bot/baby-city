// Body armor: the five vest levels sold at the convenience store, the damage they take, and the vest worn on the body.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

// max = damage the vest can soak up before it breaks, absorb = share of each hit it takes, limb = chance to stop an arm/leg injury
export const VESTS = [
	null,
	{ name: '천 방탄조끼', price: 500, max: 100, absorb: .6, limb: 0, color: '#4a5a6c' },
	{ name: '경비용 방탄복', price: 5000, max: 160, absorb: .68, limb: .25, color: '#23282f' },
	{ name: '전술 방탄복', price: 25000, max: 240, absorb: .76, limb: .5, color: '#59603f' },
	{ name: '군용 플레이트', price: 90000, max: 340, absorb: .84, limb: .75, color: '#94805a' },
	{ name: '티타늄 강화 방탄복', price: 300000, max: 600, absorb: .93, limb: 1, color: '#1b1d22' },
];
const REPAIR = .3; // repairing a fully broken vest costs this share of its price
export const vestText = v => `피해 ${Math.round(v.absorb * 100)}% 흡수 · 내구도 ${v.max}${v.limb ? ` · 팔다리 부상 ${v.limb < 1 ? Math.round(v.limb * 100) + '% ' : '완전 '}방지` : ''}`;

// S.armor = durability left on the worn vest, S.vest = its level, S.vests[level] = durability of each owned vest
export function migrate(S) {
	if (!Array.isArray(S.vests)) S.vests = [];
	if (!VESTS[S.vest]) S.vest = S.armor > 0 ? 1 : 0; // saves from before vest levels
	if (S.vest) S.vests[S.vest] = S.armor = Math.min(VESTS[S.vest].max, Math.max(0, S.armor || 0));
	else S.armor = 0;
}
export const owns = (S, lv) => S.vests[lv] != null;
export const left = (S, lv) => lv === S.vest ? S.armor : S.vests[lv] ?? 0;
export function wear(S, lv) {
	if (S.vest) S.vests[S.vest] = S.armor;
	S.vest = lv; S.armor = lv ? S.vests[lv] ?? 0 : 0;
}
export function buy(S, lv) { S.vests[lv] = VESTS[lv].max; if (S.vest === lv) S.armor = VESTS[lv].max; else wear(S, lv); }
export const repairCost = (S, lv) => Math.ceil(VESTS[lv].price * REPAIR * (1 - left(S, lv) / VESTS[lv].max));
export function repair(S, lv) { S.vests[lv] = VESTS[lv].max; if (S.vest === lv) S.armor = VESTS[lv].max; }
export const blocksLimb = (S, r) => S.armor > 0 && r < (VESTS[S.vest]?.limb || 0);
// returns the damage that gets through and whether this hit broke the vest
export function soak(S, d) {
	if (!(S.armor > 0)) return { d, broke: false };
	const a = Math.min(S.armor, d * VESTS[S.vest].absorb);
	S.armor -= a; if (S.armor < .5) S.armor = 0;
	S.vests[S.vest] = S.armor;
	return { d: d - a, broke: S.armor === 0 };
}

// ================================================================ the vest on the body
// The cloth part is a shell cut from the wearer's own torso and pushed outwards, so it fits every body and bends with it.
// Its outline (arm holes, neck) is cut by the alpha of a painted texture. Pouches and plates are solid parts on the chest.
const TW = 1024, TH = 512;
const texCache = new Map();
function vestMaterial(lv) {
	if (texCache.has(lv)) return texCache.get(lv);
	const c = document.createElement('canvas'); c.width = TW; c.height = TH;
	const g = c.getContext('2d'), v = VESTS[lv], H = TW / 2;
	for (const back of [0, 1]) {
		g.save(); g.translate(back * H, 0);
		const X = x => H / 2 + x * H / 3, Y = y => TH * (1 - y); // x: 1 = shoulder joint, y: 0 = waist, 1 = base of the neck
		const outline = () => {
			const n = back ? .9 : .74;
			g.beginPath(); g.moveTo(0, Y(.06)); g.lineTo(0, Y(.52));
			g.lineTo(X(-1.02), Y(.52)); g.quadraticCurveTo(X(-.74), Y(.6), X(-.8), Y(.985)); g.lineTo(X(-.5), Y(.985));
			g.quadraticCurveTo(X(-.44), Y(n), X(0), Y(n)); g.quadraticCurveTo(X(.44), Y(n), X(.5), Y(.985));
			g.lineTo(X(.8), Y(.985)); g.quadraticCurveTo(X(.74), Y(.6), X(1.02), Y(.52)); g.lineTo(H, Y(.52)); g.lineTo(H, Y(.06)); g.closePath();
		};
		outline(); g.save(); g.clip();
		g.fillStyle = v.color; g.fillRect(0, 0, H, TH);
		for (let i = 0; i < 5000; i++) { g.fillStyle = i % 2 ? '#ffffff0a' : '#0000000f'; g.fillRect(Math.random() * H, Math.random() * TH, 3, 2); } // weave
		if (lv === 1) { g.strokeStyle = '#00000040'; g.lineWidth = 3; for (let x = -1.4; x <= 1.4; x += .28) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), TH); g.stroke(); } }
		if (lv >= 3) for (let y = .12; y < .7; y += .085) { // webbing
			g.fillStyle = '#00000045'; g.fillRect(0, Y(y) - 2, H, 20); g.fillStyle = lv === 5 ? '#3a3d45' : '#ffffff1c'; g.fillRect(0, Y(y) - 2, H, 14);
			g.fillStyle = '#00000060'; for (let x = 0; x < H; x += 34) g.fillRect(x, Y(y) - 2, 3, 14);
		}
		// side straps
		g.fillStyle = '#00000055'; for (const y of [.2, .4]) for (const s of [-1.35, 1.05]) { g.fillRect(X(s), Y(y) - 14, H * .1, 28); }
		if (lv === 5) { g.strokeStyle = '#d9a93a'; g.lineWidth = 5; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X(s * .92), Y(.08)); g.lineTo(X(s * .8), Y(.5)); g.lineTo(X(s * .66), Y(.97)); g.stroke(); } }
		if (back) { g.fillStyle = lv === 5 ? '#d9a93a' : '#e8e4d8'; g.font = '900 46px system-ui,sans-serif'; g.textAlign = 'center'; g.fillText('응애', X(0), Y(.56)); }
		g.restore();
		outline(); g.strokeStyle = lv === 5 ? '#d9a93a' : '#00000090'; g.lineWidth = lv === 5 ? 9 : 14; g.stroke();
		g.restore();
	}
	const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
	const m = new THREE.MeshStandardMaterial({ map, alphaTest: .5, roughness: lv === 5 ? .55 : .88, metalness: lv === 5 ? .25 : 0, side: THREE.DoubleSide });
	texCache.set(lv, m); return m;
}
const solid = new Map();
const solidMat = (color, metal = 0, rough = .8) => { const k = color + metal + rough; if (!solid.has(k)) solid.set(k, new THREE.MeshStandardMaterial({ color, metalness: metal, roughness: rough })); return solid.get(k); };

// src: { verts: [{ p, n, ok, copy }], tris: [a, b, c...], f: { y0, y1, w, cz } } in body space (metres, +Z = front)
// unproject(vertex, point) turns a body-space point back into the space the mesh is drawn in
function buildShell({ verts, tris, f }, lv, unproject) {
	const V = [], idOf = new Map(), remap = verts.map((v, i) => {
		const k = v.p.toArray().map(a => Math.round(a * 2000)).join();
		if (!idOf.has(k)) { idOf.set(k, V.length); V.push({ p: v.p.clone(), n: new THREE.Vector3(), near: new Set() }); }
		V[idOf.get(k)].n.add(v.n); return idOf.get(k);
	});
	const keep = [];
	for (let i = 0; i < tris.length; i += 3) {
		const t = [tris[i], tris[i + 1], tris[i + 2]];
		// two-sided cloth (scarf fringes) has opposite normals on one spot: no direction to grow in, and a zero normal blacks out the screen
		if (!t.every(a => verts[a].ok && V[remap[a]].n.lengthSq() > 1e-4)) continue;
		keep.push(t); const q = t.map(a => remap[a]);
		for (const a of q) for (const b of q) if (a !== b) V[a].near.add(b);
	}
	for (let it = 0; it < 8; it++) { // iron out the folds of the clothes underneath
		const np = V.map(v => { if (!v.near.size) return v.p; const s = new THREE.Vector3(); for (const b of v.near) s.add(V[b].p); return s.divideScalar(v.near.size).lerp(v.p, .5); });
		V.forEach((v, i) => { v.q ||= v.p.clone(); v.p = np[i]; });
	}
	const thick = .016 + lv * .003;
	for (const v of V) { v.n.normalize(); const shrunk = v.q ? Math.max(0, v.q.clone().sub(v.p).dot(v.n)) : 0; v.p.addScaledVector(v.n, thick + shrunk); }
	const pos = [], nor = [], uv = [], order = [];
	for (const t of keep) {
		const cz = (V[remap[t[0]]].p.z + V[remap[t[1]]].p.z + V[remap[t[2]]].p.z) / 3, back = cz < f.cz ? 1 : 0;
		for (const a of t) {
			const v = V[remap[a]], x = v.p.x / f.w, o = unproject(verts[a], v.p), o2 = unproject(verts[a], v.p.clone().add(v.n)).sub(o).normalize();
			pos.push(o.x, o.y, o.z); nor.push(o2.x, o2.y, o2.z);
			uv.push(back * .5 + THREE.MathUtils.clamp(.25 + (back ? -x : x) / 6, .002, .498), (v.p.y - f.y0) / (f.y1 - f.y0)); order.push(a);
		}
	}
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
	// front surface depth at (x, y), so solid parts sit on the vest
	const surf = (x, y, r = .035) => {
		for (; r < .2; r *= 1.5) { let z = -1; for (const v of V) if (v.near.size && v.p.z > f.cz && Math.abs(v.p.x - x) < r && Math.abs(v.p.y - y) < r) z = Math.max(z, v.p.z); if (z > -1) return z; }
		return f.cz + .12;
	};
	return { g, order, surf };
}
// pouches and plates, in body space; returns [{ geo, mat }]
function buildParts(lv, f, surf) {
	const by = new Map(), Y = y => f.y0 + (f.y1 - f.y0) * y;
	const add = (mat, w, h, d, x, y, z = 0) => {
		const yy = Y(y), g = new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * .3), zz = surf(x, yy, Math.min(.05, Math.max(w, h) / 2));
		const slope = THREE.MathUtils.clamp(Math.atan2(surf(x, yy - .04) - surf(x, yy + .04), .08), -.35, .35);
		g.rotateX(-slope); g.translate(x, yy, zz + d * .3 + z);
		if (!by.has(mat)) by.set(mat, []); by.get(mat).push(g);
	};
	const w = f.w;
	if (lv === 2) { const m = solidMat('#15181c'); add(m, .07, .035, .012, -w * .45, .66); add(m, .05, .08, .028, w * .5, .5); }
	if (lv === 3 || lv === 4) {
		const m = solidMat(lv === 3 ? '#474d33' : '#7b6a49'), d = solidMat(lv === 3 ? '#363b28' : '#5f5239'), b = solidMat('#17181a', .2, .5);
		if (lv === 4) add(m, w * 1.15, .15, .022, 0, .56);
		for (const x of [-.52, 0, .52]) { add(m, .068, .11, .034, x * w, .26); add(d, .072, .032, .04, x * w, .36, .003); }
		add(b, .036, .075, .028, w * .55, .68, lv === 4 ? .008 : 0);
	}
	if (lv === 5) {
		const t = solidMat('#5b616b', .85, .32), k = solidMat('#24272d', .6, .4), gold = solidMat('#d9a93a', .9, .3);
		for (const s of [-1, 1]) { add(t, w * .56, .13, .026, s * w * .31, .58); add(k, w * .5, .05, .024, s * w * .28, .355); add(k, w * .46, .05, .024, s * w * .26, .225); }
		add(gold, .016, .13, .03, 0, .58, .004); add(gold, .045, .02, .02, 0, .3, .006);
	}
	return [...by].map(([mat, l]) => ({ mat, geo: mergeGeometries(l) }));
}

const cache = new Map();
const mesh = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m; };
const TRUNK = /Spine|Clavicle/;

// the resting body behind a rig, measured in body space (y up, z to the front): joints, and what puts a thing on a bone
function restBody(rig) {
	const root = rig.src, turn = new THREE.Matrix4().makeRotationY(rig.av.rotation.y);
	root.updateMatrixWorld(true);
	const toRoot = turn.multiply(new THREE.Matrix4().copy(root.matrixWorld).invert());
	const at = o => new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).applyMatrix4(toRoot);
	const bone = {}; root.traverse(o => { if (/^Bip01/.test(o.name)) bone[o.name.replace(/^Bip01[ _]?/, '').replace(/_/g, ' ')] = o; });
	const bindInv = b => new THREE.Matrix4().copy(b.matrixWorld).invert().multiply(new THREE.Matrix4().copy(toRoot).invert());
	return { root, toRoot, at, bone, bindInv, chest: bone.Spine2 || bone.Spine1 || bone.Spine };
}
// matrices that bring a skinned mesh's points into body space, one per bone (at rest a bone moves all its points alike)
const restSkin = (o, toRoot) => o.skeleton.bones.map((b, i) => new THREE.Matrix4().copy(toRoot).multiply(o.matrixWorld).multiply(o.bindMatrixInverse).multiply(b.matrixWorld).multiply(o.skeleton.boneInverses[i]).multiply(o.bindMatrix));

// Something carried on the back (the jet pack). o: its origin touches the back between the shoulder blades, z to the front.
// Call every frame; it only does something when the body or the vest changes.
export function wearOnBack(h, o) {
	const u = h.userData, vest = !!u.vest?.lv, W = o.userData;
	if (W.on === h && W.rig === u.rig && W.vest === vest && o.parent) { W.follow?.(); return; }
	W.on = h; W.rig = u.rig; W.vest = vest; W.follow = null; const gap = vest ? .045 : 0; // on top of the vest
	if (!u.rig) { // simple body: the torso hangs from the spine
		if (u.backZ == null) { const P = u.torso.geometry.attributes.position; u.backZ = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i)) < .1 && P.getY(i) > .2 && P.getY(i) < .45) u.backZ = Math.min(u.backZ, P.getZ(i)); }
		o.matrix.makeTranslation(0, .33, u.backZ - gap); u.spine.add(o);
	} else {
		const key = 'back' + u.rig.src.uuid; let C = cache.get(key);
		if (!C) {
			const { root, toRoot, at, bone, bindInv, chest } = restBody(u.rig), hip = at(bone.Pelvis).y, neck = at(bone.Neck).y, y = hip + (neck - hip) * .68, z = [], p = new THREE.Vector3();
			root.traverse(m => {
				if (!m.isSkinnedMesh) return; const G = m.geometry, P = G.attributes.position, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, fwd = restSkin(m, toRoot);
				for (let i = 0; i < P.count; i++) {
					let best = 0, bw = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > bw) { bw = w; best = SI.getComponent(i, k); } }
					if (!TRUNK.test(m.skeleton.bones[best].name)) continue; // no hair, no arms
					p.fromBufferAttribute(P, i).applyMatrix4(fwd[best]); if (Math.abs(p.x) < .12 && Math.abs(p.y - y) < .12) z.push(p.z);
				}
			});
			C = { bone: chest.name, y, z: z.length ? Math.min(...z) : -.12, inv: bindInv(chest), low: bone.Spine.name, lowInv: bindInv(bone.Spine) }; cache.set(key, C);
		}
		let b = null, low = null; u.rig.av.traverse(q => { if (q.name === C.bone) b ||= q; if (q.name === C.low) low ||= q; }); b.add(o);
		// the top hangs on the chest and the bottom follows the lower back, so it stays flat on a bent back
		const base = new THREE.Matrix4().makeTranslation(0, C.y, C.z - gap).premultiply(C.inv), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), len = Y.setFromMatrixColumn(base, 1).length();
		const top = new THREE.Vector3(0, C.y + .12, C.z - gap).applyMatrix4(C.inv), foot = new THREE.Vector3(0, C.y - .24, C.z - gap).applyMatrix4(C.lowInv), M = new THREE.Matrix4(), chain = []; for (let q = b; q && q !== low; q = q.parent) chain.unshift(q);
		W.follow = () => {
			M.identity(); for (const q of chain) { q.updateMatrix(); M.multiply(q.matrix); }
			Y.copy(top).sub(Z.copy(foot).applyMatrix4(M.invert())).normalize(); X.setFromMatrixColumn(base, 0).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z);
			o.matrix.makeBasis(X.multiplyScalar(len), Y.multiplyScalar(len), Z.multiplyScalar(len)).setPosition(Z.copy(top).addScaledVector(Y, -.12)); o.matrixWorldNeedsUpdate = true;
		};
		W.follow();
	}
	o.matrixAutoUpdate = false; o.matrixWorldNeedsUpdate = true;
}

// realistic (skinned) body
function avatarVest(rig, lv) {
	const key = rig.src.uuid + lv;
	let C = cache.get(key);
	if (!C) {
		const { root, toRoot, at, bone, bindInv, chest } = restBody(rig), hip = at(bone.Pelvis), neck = at(bone.Neck), arm = at(bone['L UpperArm']);
		const f = { y0: hip.y + .04, y1: neck.y + .02, w: Math.abs(arm.x), cz: arm.z };
		C = { shells: [], parts: [], chest: chest.name };
		let surf = null, most = 0;
		root.traverse(o => {
			if (!o.isSkinnedMesh) return;
			const G = o.geometry, P = G.attributes.position, N = G.attributes.normal, SI = G.attributes.skinIndex, SW = G.attributes.skinWeight, bones = o.skeleton.bones;
			const fwd = restSkin(o, toRoot), inv = fwd.map(m => m.clone().invert()), nm = fwd.map(m => new THREE.Matrix3().getNormalMatrix(m));
			const verts = [];
			for (let i = 0; i < P.count; i++) {
				let best = 0, bw = -1, trunk = 0;
				for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k), b = SI.getComponent(i, k); if (w > bw) { bw = w; best = b; } if (w > 0 && (TRUNK.test(bones[b].name) || /Pelvis/.test(bones[b].name))) trunk += w; }
				const p = new THREE.Vector3().fromBufferAttribute(P, i).applyMatrix4(fwd[best]);
				verts.push({ p, n: new THREE.Vector3().fromBufferAttribute(N, i).applyMatrix3(nm[best]).normalize(), b: best, ok: trunk > .45 && p.y > f.y0 - .03 && p.y < f.y1 + .05 && Math.abs(p.x) < f.w * 1.25 });
			}
			const tris = G.index ? Array.from(G.index.array) : verts.map((_, i) => i);
			if (!verts.some(v => v.ok)) return;
			const s = buildShell({ verts, tris, f }, lv, (v, p) => p.clone().applyMatrix4(inv[v.b]));
			if (!s.order.length) return;
			for (const [name, A, T] of [['skinIndex', SI, Uint16Array], ['skinWeight', SW, Float32Array]]) {
				const a = new T(s.order.length * 4); s.order.forEach((v, i) => { for (let k = 0; k < 4; k++) a[i * 4 + k] = A.getComponent(v, k); });
				s.g.setAttribute(name, new THREE.BufferAttribute(a, 4));
			}
			C.shells.push({ name: o.name, g: s.g }); if (s.order.length > most) { most = s.order.length; surf = s.surf; }
		});
		if (surf) for (const p of buildParts(lv, f, surf)) C.parts.push({ ...p, m: bindInv(chest) });
		cache.set(key, C);
	}
	const made = [], byName = {}; rig.av.traverse(o => { byName[o.name] ||= o; });
	const put = (parent, m) => { parent.add(m); made.push(m); return m; };
	for (const s of C.shells) {
		const body = byName[s.name], m = new THREE.SkinnedMesh(s.g, vestMaterial(lv));
		m.position.copy(body.position); m.quaternion.copy(body.quaternion); m.scale.copy(body.scale);
		m.bind(body.skeleton, body.bindMatrix); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; put(body.parent, m);
	}
	const fixed = (parent, geo, mat, mtx) => { const m = put(parent, mesh(geo, mat)); m.matrixAutoUpdate = false; m.matrix.copy(mtx); };
	for (const p of C.parts) fixed(byName[C.chest], p.geo, p.mat, p.m);
	return made;
}
// simple body (low quality, other players)
function plainVest(u, lv) {
	const key = 'plain' + lv;
	let C = cache.get(key);
	if (!C) {
		// the simple torso is a pile of overlapping shapes: wrap one smooth tube round the outside of them first
		const P = u.torso.geometry.attributes.position, f = { y0: -.02, y1: .53, w: .22, cz: 0 }, verts = [], tris = [], A = 40, R = 18, TOP = .5;
		const r = Array.from({ length: R + 1 }, () => new Array(A).fill(0));
		for (let i = 0; i < P.count; i++) {
			const x = P.getX(i), z = P.getZ(i), a = Math.round((Math.atan2(x, z) / (Math.PI * 2) + 1) * A), k = Math.round((P.getY(i) - f.y0) / (TOP - f.y0) * R);
			if (Math.abs(x) > .19) continue; // shoulder caps stay outside the vest
			for (let dk = -1; dk <= 1; dk++) for (let da = -1; da <= 1; da++) if (r[k + dk]) { const q = r[k + dk], c = (a + da + A) % A; q[c] = Math.max(q[c], Math.hypot(x, z)); }
		}
		for (let a = 0; a < A; a++) { // the capsule has long faces without points in between: bridge the gaps
			const known = r.map((q, k) => q[a] ? k : -1).filter(k => k >= 0);
			for (let k = 0; k <= R; k++) if (!r[k][a]) { const lo = known.filter(q => q < k).pop() ?? known[0], hi = known.find(q => q > k) ?? lo; r[k][a] = lo === hi ? r[lo][a] : r[lo][a] + (r[hi][a] - r[lo][a]) * (k - lo) / (hi - lo); }
		}
		for (let k = 0; k <= R + 1; k++) for (let a = 0; a < A; a++) {
			const t = a / A * Math.PI * 2, d = k > R ? r[R][a] * .35 : r[k][a], y = k > R ? TOP + .03 : f.y0 + (TOP - f.y0) * k / R;
			verts.push({ p: new THREE.Vector3(Math.sin(t) * d, y, Math.cos(t) * d), n: new THREE.Vector3(Math.sin(t), k > R ? 2 : 0, Math.cos(t)).normalize(), ok: true });
			if (k <= R) { const o = k * A, b = (a + 1) % A; tris.push(o + a, o + b, o + A + a, o + b, o + A + b, o + A + a); }
		}
		const s = buildShell({ verts, tris, f }, lv, (v, p) => p.clone());
		C = { shell: s.g, parts: buildParts(lv, f, s.surf) }; cache.set(key, C);
	}
	const made = [mesh(C.shell, vestMaterial(lv)), ...C.parts.map(p => mesh(p.geo, p.mat))];
	for (const m of made) u.spine.add(m);
	return made;
}
// call every frame: rebuilds only when the level or the body changes
export function showVest(h, lv) {
	const u = h.userData, on = VESTS[lv] ? lv : 0, V = u.vest;
	if (V && V.lv === on && V.rig === u.rig) return;
	if (V) for (const m of V.made) m.parent?.remove(m);
	u.vest = { lv: on, rig: u.rig, made: !on ? [] : u.rig ? avatarVest(u.rig, on) : plainVest(u, on) };
}
