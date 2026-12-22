// Builds assets/anims/motion.bin + motion.json: every body motion of the game on one skeleton (Rocketbox names), 22 bones, 16-bit.
// Sources (not in the repository, see assets/CREDITS.md): node tools/motion/build.mjs <folder with rocketbox/*.fbx cmu/*.bvh ual1.glb ual2.glb>
import fs from 'fs';
import path from 'path';
import * as THREE from 'three';
globalThis.window = globalThis; globalThis.self = globalThis;
globalThis.document = { createElementNS: () => ({ addEventListener() { }, removeEventListener() { }, style: {} }) };
const { FBXLoader } = await import('three/examples/jsm/loaders/FBXLoader.js');
const { BVHLoader } = await import('three/examples/jsm/loaders/BVHLoader.js');
const SRC = process.argv[2], OUT = new URL('../../../assets/anims/', import.meta.url).pathname;
const V = THREE.Vector3, Q = THREE.Quaternion;

export const BONES = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'L Clavicle', 'L UpperArm', 'L Forearm', 'L Hand', 'R Clavicle', 'R UpperArm', 'R Forearm', 'R Hand', 'L Thigh', 'L Calf', 'L Foot', 'L Toe0', 'R Thigh', 'R Calf', 'R Foot', 'R Toe0'];
const CHILD = { 'UpperArm': 'Forearm', 'Forearm': 'Hand', 'Thigh': 'Calf', 'Calf': 'Foot' };

function readGlb(file) {
	const b = fs.readFileSync(file), n = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
	const nodes = j.nodes.map(d => { const o = new THREE.Object3D(); o.name = d.name || ''; if (d.translation) o.position.fromArray(d.translation); if (d.rotation) o.quaternion.fromArray(d.rotation); if (d.scale) o.scale.fromArray(d.scale); return o; });
	j.nodes.forEach((d, i) => (d.children || []).forEach(c => nodes[i].add(nodes[c])));
	const root = new THREE.Group(); for (const i of j.scenes[0].nodes) root.add(nodes[i]);
	const acc = i => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], c = { SCALAR: 1, VEC3: 3, VEC4: 4 }[a.type]; const o = (v.byteOffset || 0) + (a.byteOffset || 0); const out = new Float32Array(a.count * c); for (let k = 0; k < out.length; k++) out[k] = bin.readFloatLE(o + k * 4); return out; };
	const clips = {};
	for (const a of j.animations || []) {
		const ch = a.channels.map(c => ({ o: nodes[c.target.node], p: c.target.path, t: acc(a.samplers[c.sampler].input), v: acc(a.samplers[c.sampler].output) }));
		const dur = Math.max(...ch.map(c => c.t.at(-1)));
		clips[a.name] = { dur, at(t) { for (const c of ch) { let i = 0; while (i < c.t.length - 2 && c.t[i + 1] <= t) i++; const i2 = Math.min(i + 1, c.t.length - 1), f = i2 === i ? 0 : Math.max(0, Math.min(1, (t - c.t[i]) / (c.t[i2] - c.t[i]))); if (c.p === 'rotation') c.o.quaternion.fromArray(c.v, i * 4).slerp(new Q().fromArray(c.v, i2 * 4), f); else { const p = c.p === 'scale' ? c.o.scale : c.o.position; p.fromArray(c.v, i * 3).lerp(new V().fromArray(c.v, i2 * 3), f); } } root.updateMatrixWorld(true); } };
	}
	return { root, clips, find: nm => nodes.find(o => o.name === nm) };
}
const wq = o => o.getWorldQuaternion(new Q()), wp = o => o.getWorldPosition(new V());

// ---- the target skeleton: a Rocketbox avatar in its bind pose, turned to face +Z
function skeleton(file) {
	const g = readGlb(file), B = {}; g.root.traverse(o => { if (/^Bip01/.test(o.name)) B[o.name.replace('Bip01', '').trim() || 'root'] = o; });
	g.root.updateMatrixWorld(true);
	if (wp(B.LEye).z < wp(B.Head).z) { g.root.rotation.y = Math.PI; g.root.updateMatrixWorld(true); }
	const parent = BONES.map(n => { let o = B[n].parent; while (o && !BONES.some(k => B[k] === o)) o = o.parent; return o ? BONES.findIndex(k => B[k] === o) : -1; });
	const pos = BONES.map(n => wp(B[n]));
	return { bind: BONES.map(n => wq(B[n])), pos, parent, leg: pos[14].distanceTo(pos[15]) + pos[15].distanceTo(pos[16]), ankle: pos[16].y };
}
const T = skeleton(new URL('../../../assets/people/Male_Adult_01.glb', import.meta.url).pathname);

// world rotations of the 22 bones + pelvis position (in leg lengths, height counted from the ankle at rest) -> stored frame
const frames = (world, pelvis) => ({ q: world.map((q, i) => i ? world[T.parent[i]].clone().invert().multiply(q) : q.clone()), p: pelvis });

function rocketbox(name) {
	const buf = fs.readFileSync(path.join(SRC, 'rocketbox', name + '.fbx'));
	const g = new FBXLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length), '');
	const B = {}; g.traverse(o => { if (/^Bip01/.test(o.name)) B[o.name.replace('Bip01', '').replace(/_/g, ' ').trim() || 'root'] ||= o; });
	const clip = g.animations.reduce((a, b) => a && a.tracks.length >= b.tracks.length ? a : b), mix = new THREE.AnimationMixer(g); mix.clipAction(clip).play();
	const wrap = new THREE.Group(); wrap.add(g);
	const at = t => { mix.setTime(Math.min(t, clip.duration - 1e-4)); wrap.updateMatrixWorld(true); };
	at(0);
	// unit and facing are read off the body itself
	const unit = wp(B.Pelvis).distanceTo(wp(B.Head)) > 5 ? .01 : 1, leg = (wp(B['L Thigh']).distanceTo(wp(B['L Calf'])) + wp(B['L Calf']).distanceTo(wp(B['L Foot']))) * unit;
	const left = wp(B['L Thigh']).sub(wp(B['R Thigh'])); left.y = 0;
	const yaw = -Math.atan2(-left.z, left.x); // left hip must point to +X when facing +Z
	const fix = new Q().setFromAxisAngle(new V(0, 1, 0), Math.round(yaw / (Math.PI / 2)) * Math.PI / 2);
	return { dur: clip.duration, at(t) { at(t); return frames(BONES.map(n => fix.clone().multiply(wq(B[n]))), wp(B.Pelvis).applyQuaternion(fix).multiplyScalar(unit).sub(new V(0, T.ankle, 0)).divideScalar(leg)); } };
}
// anything else: rotation away from the source's rest pose, put on our bind pose after its limbs are turned to the same rest directions
function retarget(names, rest, at, dur, scale) {
	rest();
	const S = BONES.map(b => names[b]), srcRest = S.map(o => o && wq(o)), left = wp(names['L Thigh']).sub(wp(names['R Thigh'])); left.y = 0;
	const fix = new Q().setFromAxisAngle(new V(0, 1, 0), Math.round(-Math.atan2(-left.z, left.x) / (Math.PI / 2)) * Math.PI / 2);
	const restPos = S.map(o => o && wp(o).applyQuaternion(fix));
	const base = BONES.map((b, i) => {
		const c = CHILD[b.slice(2)], q = T.bind[i].clone(); if (!c) return q;
		const j = BONES.indexOf(b.slice(0, 2) + c);
		return new Q().setFromUnitVectors(T.pos[j].clone().sub(T.pos[i]).normalize(), restPos[j].clone().sub(restPos[i]).normalize()).multiply(q);
	});
	for (const s of ['L', 'R']) { const h = BONES.indexOf(s + ' Hand'), f = BONES.indexOf(s + ' Forearm'); base[h] = base[f].clone().multiply(T.bind[f].clone().invert()).multiply(T.bind[h]); }
	const legS = restPos[14].distanceTo(restPos[15]) + restPos[15].distanceTo(restPos[16]), dy = (T.pos[0].y - T.pos[14].y) / T.leg - (restPos[0].y - restPos[14].y) / legS; // hip centre sits at a different height above the thighs
	const footS = scale?.ground ?? Math.min(restPos[16].y, restPos[20].y);
	return { dur, at(t) {
		at(t); const w = [];
		BONES.forEach((b, i) => { const o = S[i]; if (!o) { const p = T.parent[i]; w[i] = w[p].clone().multiply(T.bind[p].clone().invert()).multiply(T.bind[i]); return; } w[i] = fix.clone().multiply(wq(o)).multiply(srcRest[i].clone().invert()).multiply(fix.clone().invert()).multiply(base[i]); });
		const p = wp(S[0]).applyQuaternion(fix); p.y -= footS; p.divideScalar(legS); p.y += dy; return frames(w, p);
	} };
}
const g1 = readGlb(path.join(SRC, 'ual1.glb')), g2 = readGlb(path.join(SRC, 'ual2.glb'));
const N1 = {}, N2 = {};
for (const s of ['L', 'R']) { const l = s.toLowerCase();
	for (const [b, a, c] of [['Clavicle', 'shoulder', 'clavicle'], ['UpperArm', 'upper_arm', 'upperarm'], ['Forearm', 'forearm', 'lowerarm'], ['Hand', 'hand', 'hand'], ['Thigh', 'thigh', 'thigh'], ['Calf', 'shin', 'calf'], ['Foot', 'foot', 'foot'], ['Toe0', 'toe', 'ball']]) { N1[s + ' ' + b] = g1.find(`DEF-${a}.${s}`); N2[s + ' ' + b] = g2.find(`${c}_${l}`); } }
for (const [b, a, c] of [['Pelvis', 'DEF-hips', 'pelvis'], ['Spine', 'DEF-spine.001', 'spine_01'], ['Spine1', 'DEF-spine.002', 'spine_02'], ['Spine2', 'DEF-spine.003', 'spine_03'], ['Neck', 'DEF-neck', 'neck_01'], ['Head', 'DEF-head', 'Head']]) { N1[b] = g1.find(a); N2[b] = g2.find(c); }
const ual = (g, N) => name => { const c = g.clips[name]; if (!c) throw new Error('no clip ' + name); return retarget(N, () => g.clips.A_TPose.at(0), t => c.at(t), c.dur); };
const u1 = ual(g1, N1), u2 = ual(g2, N2);
function cmu(name) {
	const { skeleton: sk, clip } = new BVHLoader().parse(fs.readFileSync(path.join(SRC, 'cmu', name + '.bvh'), 'utf8'));
	const root = new THREE.Group(); root.add(sk.bones[0]); const f = n => sk.bones.find(b => b.name === n), N = { Pelvis: f('Hips'), Spine: f('LowerBack'), Spine1: f('Spine'), Spine2: f('Spine1'), Neck: f('Neck'), Head: f('Head') };
	for (const [s, w] of [['L', 'Left'], ['R', 'Right']]) for (const [b, a] of [['Clavicle', 'Shoulder'], ['UpperArm', 'Arm'], ['Forearm', 'ForeArm'], ['Hand', 'Hand'], ['Thigh', 'UpLeg'], ['Calf', 'Leg'], ['Foot', 'Foot'], ['Toe0', 'ToeBase']]) N[s + ' ' + b] = f(w + a);
	const mix = new THREE.AnimationMixer(sk.bones[0]); const act = mix.clipAction(clip); act.play();
	const at = t => { mix.setTime(Math.min(t, clip.duration - 1e-4)); root.updateMatrixWorld(true); };
	// floor height: lowest ankle over the whole take
	let lo = 1e9; for (let t = .1; t < clip.duration; t += .1) { at(t); lo = Math.min(lo, wp(N['L Foot']).y, wp(N['R Foot']).y); }
	return retarget(N, () => { act.stop(); for (const b of sk.bones) b.quaternion.identity(); root.updateMatrixWorld(true); act.play(); }, at, clip.duration, { ground: lo });
}

// name: [source, options] · loop, fps, from/to (seconds), gait (feet measured), still (take the root drift out)
const L = { loop: 1, fps: 10, max: 9 }, G = { loop: 1, gait: 1, fps: 30 };
const LIST = {};
for (const g of ['m', 'f']) Object.assign(LIST, {
	[g + '_idle0']: [rocketbox, g + '_idle_neutral_01', L], [g + '_idle1']: [rocketbox, g + '_idle_look_around_01', L], [g + '_idle2']: [rocketbox, g + '_idle_breathe_01', L], [g + '_idle3']: [rocketbox, g + '_idle_waiting_01', L],
	[g + '_talk']: [rocketbox, g + '_gestic_talk_neutral_01', L],
	[g + '_walk0']: [rocketbox, g + '_walk_neutral_01', G], [g + '_walk1']: [rocketbox, g + '_walk_neutral_02', G], [g + '_fast']: [rocketbox, g + '_walk_fast_01', G], [g + '_jog']: [rocketbox, g + '_run_slow_01', G], [g + '_run']: [rocketbox, g + '_run_neutral_01', G], [g + '_sprint']: [rocketbox, g + '_run_fast_01', G],
	[g + '_limp']: [rocketbox, g === 'm' ? 'm_walk_bruised' : 'f_walk_injured', G], [g + '_limprun']: [rocketbox, g + '_run_injured', G],
	[g + '_phone']: [rocketbox, g === 'm' ? 'm_cell_phone_listen_01' : 'f_cell_phone_talk_01', L],
});
Object.assign(LIST, {
	turnL: [rocketbox, 'm_turn_left_90', { fps: 24 }], turnR: [rocketbox, 'm_turn_right_90', { fps: 24 }],
	cover: [rocketbox, 'm_crouch_idle', L], door: [rocketbox, 'm_try_door_outwards', { fps: 24 }],
	sitL: [rocketbox, 'm_sit_down_chair_left', { fps: 24 }], sitR: [rocketbox, 'm_sit_down_chair_right', { fps: 24 }], standL: [rocketbox, 'm_sit_stand_up_chair_left', { fps: 24 }], standR: [rocketbox, 'm_sit_stand_up_chair_right', { fps: 24 }],
	crouch: [u1, 'Crouch_Idle_Loop', L], crouchwalk: [u1, 'Crouch_Fwd_Loop', { ...G, fps: 20 }],
	aimU: [u1, 'Pistol_Aim_Up', { fps: 1, max: 0 }], aimN: [u1, 'Pistol_Aim_Neutral', { fps: 1, max: 0 }], aimD: [u1, 'Pistol_Aim_Down', { fps: 1, max: 0 }],
	reload: [u1, 'Pistol_Reload', { fps: 24 }], death: [u1, 'Death01', { fps: 24 }],
	hitChest: [u1, 'Hit_Chest', { fps: 24 }], hitHead: [u1, 'Hit_Head', { fps: 24 }], knock: [u2, 'Hit_Knockback', { fps: 24 }],
	jumpUp: [u1, 'Jump_Start', { fps: 24 }], jumpAir: [u1, 'Jump_Loop', { loop: 1, fps: 10 }], land: [u1, 'Jump_Land', { fps: 24 }],
	jab: [u1, 'Punch_Jab', { fps: 30 }], cross: [u1, 'Punch_Cross', { fps: 30 }], hook: [u2, 'Melee_Hook', { fps: 30 }], fists: [u1, 'Punch_Enter', { fps: 24 }],
	slashA: [u2, 'Sword_Regular_A', { fps: 30 }], slashB: [u2, 'Sword_Regular_B', { fps: 30 }], swing: [u1, 'Sword_Attack', { fps: 30 }], throw: [u2, 'OverhandThrow', { fps: 24 }],
	swim: [u1, 'Swim_Fwd_Loop', L], tread: [u1, 'Swim_Idle_Loop', L],
	drive: [u1, 'Driving_Loop', L], sit: [u1, 'Sitting_Idle_Loop', L], sitdown: [u1, 'Sitting_Enter', { fps: 24 }], situp: [u1, 'Sitting_Exit', { fps: 24 }],
	zidle: [u2, 'Zombie_Idle_Loop', { loop: 1, fps: 20 }], zwalk: [u2, 'Zombie_Walk_Fwd_Loop', { loop: 1, fps: 24, gait: 1 }], zbite: [u2, 'Zombie_Scratch', { fps: 24 }],
	upBack: [u2, 'LayToIdle', { fps: 24 }],
	...Object.fromEntries((process.env.TRY || '').split(',').filter(Boolean).map(n => ['try_' + n, [cmu, n, { fps: 15 }]])),
});
if (fs.existsSync(new URL('cmu.json', import.meta.url))) for (const [k, [f, o]] of Object.entries(JSON.parse(fs.readFileSync(new URL('cmu.json', import.meta.url))))) LIST[k] = [cmu, f, o];

// model-space joint positions of a stored frame on our skeleton
function fk(f) {
	const w = [], p = []; f.q.forEach((q, i) => { const a = T.parent[i]; if (a < 0) { w[i] = q.clone(); p[i] = f.p.clone().multiplyScalar(T.leg); p[i].y += T.ankle; return; } w[i] = w[a].clone().multiply(q); p[i] = T.pos[i].clone().sub(T.pos[a]).applyQuaternion(T.bind[a].clone().invert()).applyQuaternion(w[a]).add(p[a]); });
	return { w, p };
}
const chunks = [], meta = {}; let off = 0;
for (const [name, [fn, src, o]] of Object.entries(LIST)) {
	const c = fn(src), from = o.from || 0, to = Math.min(o.to ?? c.dur, from + (o.max ?? 99)), dur = to - from, n = Math.max(1, Math.round(dur * o.fps) + (o.loop ? 0 : 1));
	const fr = []; for (let i = 0; i < n; i++) fr.push(c.at(from + (o.loop ? dur * i / n : n > 1 ? dur * i / (n - 1) : 0)));
	if (o.loop && to < c.dur - .05) for (let i = 0, m = Math.round(o.fps * .8); i < m; i++) { const a = fr[n - m + i], k = (i + 1) / (m + 1), b = c.at(Math.max(0, from - dur * 0 + 0)); a.q.forEach((q, j) => q.slerp(b.q[j].dot ? b.q[j] : q, k * k * (3 - 2 * k))); a.p.lerp(b.p, k * k * (3 - 2 * k)); } // cut-off loops glide back to their first frame
	if (o.turn) for (const f of fr) { const r = new Q().setFromAxisAngle(new V(0, 1, 0), o.turn * Math.PI / 180); f.q[0].premultiply(r); f.p.applyQuaternion(r); }
	const e = { n, d: +dur.toFixed(3), o: off }; if (o.loop) e.l = 1;
	if (o.gait && Math.abs(c.at(from + dur).p.z - fr[0].p.z) > .3) { e.v = +((c.at(from + dur).p.z - fr[0].p.z) / dur).toFixed(2); fr.forEach((f, i) => f.p.z -= e.v * dur * i / n); } // walks on the spot; e.v = speed in leg lengths per second
	if (o.still) for (const f of fr) { f.p.x -= fr.at(-1).p.x; f.p.z -= fr.at(-1).p.z; }
	const F = fr.map(fk);
	if (o.gait) { // speed = how fast the planted foot slides back; phase = when the left foot lands (furthest forward)
		let s = 0, m = 0, best = -1e9, ph = 0; for (let i = 0; i < n; i++) { const a = F[i], b = F[(i + 1) % n]; const k = a.p[17].y < a.p[21].y ? 17 : 21; const v = (a.p[k].z - b.p[k].z) * n / dur; if (a.p[k].y < .05) { s += v; m++; } const dz = a.p[16].z - a.p[20].z; if (dz > best) { best = dz; ph = i / n; } }
		e.v ??= +(s / Math.max(1, m) / T.leg).toFixed(2); e.ph = +ph.toFixed(3);
	}
	const low = Math.min(...F.map(f => Math.min(f.p[16].y, f.p[20].y))), last = F.at(-1);
	const a = new Int16Array(n * (22 * 4 + 3)); let i = 0;
	let prev = null; for (const f of fr) { f.q.forEach((q, j) => { if (prev && prev.q[j].dot(q) < 0) q.set(-q.x, -q.y, -q.z, -q.w); for (const v of [q.x, q.y, q.z, q.w]) a[i++] = Math.round(v * 32767); }); for (const v of [f.p.x, f.p.y, f.p.z]) a[i++] = Math.round(v * 8000); prev = f; }
	chunks.push(Buffer.from(a.buffer)); off += a.length; meta[name] = e;
	const P = f => [f.p[0].x, f.p[0].y, f.p[0].z].map(v => v.toFixed(2)).join(' ');
	console.log(name.padEnd(12), src.padEnd(26), dur.toFixed(2) + 's', 'n' + n, 'hip', P(F[0]), '→', P(last), 'ankle min', low.toFixed(3), 'head', F[0].p[5].y.toFixed(2), last.p[5].y.toFixed(2), e.v !== undefined ? `v ${e.v} ph ${e.ph}` : '');
}
fs.writeFileSync(path.join(OUT, 'motion.bin'), Buffer.concat(chunks));
fs.writeFileSync(path.join(OUT, 'motion.json'), JSON.stringify({ bones: BONES, parent: T.parent, clips: meta }) + '\n');
console.log((off * 2 / 1024).toFixed(0) + ' KB', Object.keys(meta).length + ' clips');
