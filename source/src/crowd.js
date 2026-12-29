// The crowd further off: everybody who walks the town but is too far away to be drawn one by one (beyond 45 m on phones, 75 m
// otherwise) is drawn here instead, in one go: a simple walking figure in that person's own skin, hair and clothes, legs and arms
// swinging in step on the graphics card. Nobody pops in or out at the edge where the full body takes over: same place, same colours.
import * as THREE from 'three';

// one figure, standing on its soles, facing +z; part: 0 skin 1 top 2 bottom 3 hair 4 shoes 5 forearm (skin or sleeve) 6 long hair
// limb: 0 none 1/2 left/right leg 3/4 left/right arm, swung about the hip or the shoulder
function figure() {
	const P = [], N = [], A = [], idx = []; let base = 0;
	const add = (g, m, part, limb) => {
		g.applyMatrix4(m); const p = g.attributes.position, n = g.attributes.normal, ix = g.index;
		for (let i = 0; i < p.count; i++) { P.push(p.getX(i), p.getY(i), p.getZ(i)); N.push(n.getX(i), n.getY(i), n.getZ(i)); A.push(part, limb); }
		for (let i = 0; i < ix.count; i++) idx.push(base + ix.getX(i)); base += p.count;
	};
	const M = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
	const cyl = (r0, r1, h, s = 7) => new THREE.CylinderGeometry(r1, r0, h, s, 1);
	for (const [sx, limb] of [[-1, 1], [1, 2]]) {
		add(new THREE.BoxGeometry(.1, .08, .26), M(sx * .095, .04, .04), 4, limb); // shoe
		add(cyl(.058, .08, .45), M(sx * .095, .305, 0), 2, limb); // shin
		add(cyl(.08, .1, .42), M(sx * .095, .72, 0), 2, limb); // thigh
	}
	add(cyl(.17, .16, .2, 8), M(0, .93, 0, 1, 1, .72), 2, 0); // hips
	add(cyl(.16, .2, .52, 8), M(0, 1.28, 0, 1, 1, .66), 1, 0); // torso
	add(new THREE.SphereGeometry(.2, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), M(0, 1.52, 0, 1, .35, .66), 1, 0); // shoulders
	for (const [sx, limb] of [[-1, 3], [1, 4]]) {
		add(cyl(.05, .058, .3), M(sx * .225, 1.36, 0), 1, limb); // upper arm (sleeve)
		add(cyl(.042, .05, .27), M(sx * .225, 1.075, 0), 5, limb); // forearm
		add(new THREE.SphereGeometry(.048, 6, 4), M(sx * .225, .9, .01, .8, 1.15, .9), 0, limb); // hand
	}
	add(cyl(.05, .055, .1), M(0, 1.58, 0), 0, 0); // neck
	add(new THREE.SphereGeometry(.105, 10, 8), M(0, 1.7, .01, .88, 1.1, 1), 0, 0); // head
	add(new THREE.SphereGeometry(.113, 10, 6, 0, Math.PI * 2, 0, Math.PI * .55).rotateX(-.38), M(0, 1.712, -.008, .93, 1.1, 1.04), 3, 0); // hair on top, down to the neck behind
	for (const s of [-1, 1]) add(new THREE.SphereGeometry(.013, 5, 4), M(s * .035, 1.71, .108, 1.2, .8, .5), 3, 0); // eyes, as dark as the hair
	add(new THREE.BoxGeometry(.2, .32, .07), M(0, 1.56, -.085), 6, 0); // long hair down the back
	add(new THREE.ConeGeometry(.56, .24, 12, 1, true), M(.12, 2.1, .12), 7, 0); add(new THREE.CylinderGeometry(.008, .008, .95, 4), M(.12, 1.6, .12), 7, 0); // an umbrella, folded away when dry
	const g = new THREE.BufferGeometry();
	g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
	g.setAttribute('aPart', new THREE.Float32BufferAttribute(A, 2)); g.setIndex(idx);
	return g;
}

const VERT = /* glsl */`
attribute vec2 aPart; attribute vec4 aWalk, aSkin, aTop, aBot, aHair; uniform float uTime; varying vec3 vCrowd;
// the swing of one limb: legs opposite each other, arms opposite their legs
float cSwing(vec2 a) { float s = sin(uTime * 7.2 * aWalk.w + aWalk.x) * aWalk.y; return a.y == 1. ? s * .42 : a.y == 2. ? -s * .42 : a.y == 3. ? -s * .3 : a.y == 4. ? s * .3 : 0.; }
vec3 cTurn(vec3 v, float a) { float c = cos(a), s = sin(a); return vec3(v.x, v.y * c - v.z * s, v.y * s + v.z * c); }
`;

export function createCrowd(scene, max) {
	const geo = new THREE.InstancedBufferGeometry().copy(figure()); // an InstancedMesh reads its extra attributes from the geometry
	const att = {}; for (const k of ['aWalk', 'aSkin', 'aTop', 'aBot', 'aHair']) { att[k] = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4); att[k].setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, att[k]); }
	const U = { uTime: { value: 0 } };
	const mat = new THREE.MeshStandardMaterial({ roughness: .82, metalness: 0 });
	mat.onBeforeCompile = s => {
		s.uniforms.uTime = U.uTime;
		s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + VERT)
			.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
				float cA = cSwing(aPart); objectNormal = cTurn(objectNormal, cA);`)
			.replace('#include <begin_vertex>', `#include <begin_vertex>
				float cPiv = aPart.y > 2.5 ? 1.45 : .9; transformed.y -= cPiv; transformed = cTurn(transformed, cA); transformed.y += cPiv;
				transformed *= aWalk.z; transformed.y += abs(cos(uTime * 7.2 * aWalk.w + aWalk.x)) * .035 * aWalk.y;
				if (aPart.x == 6. && aHair.w < .5 || aPart.x == 7. && aSkin.w < .5) transformed = vec3(0., 1.7 * aWalk.z, 0.); // short hair, or no umbrella: the part folds away
				vCrowd = aPart.x == 0. ? aSkin.rgb : aPart.x == 1. ? aTop.rgb : aPart.x == 2. ? aBot.rgb : aPart.x == 3. || aPart.x == 6. ? aHair.rgb : aPart.x == 4. ? vec3(aBot.w, aBot.w * .9, aBot.w * .85) : aPart.x == 7. ? vec3(.025, .03, .04) : mix(aSkin.rgb, aTop.rgb, aTop.w);`);
		s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCrowd;')
			.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = vCrowd;');
	};
	mat.customProgramCacheKey = () => 'crowd';
	const im = new THREE.InstancedMesh(geo, mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.name = 'crowd';
	im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(im);
	const c = new THREE.Color(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
	const lin = (hex, a, i) => { c.set(hex || '#777'); a.array[i] = c.r; a.array[i + 1] = c.g; a.array[i + 2] = c.b; };
	return {
		mesh: im,
		// list: people to draw this frame, each { pos, yaw, k (walking 0..1), look, seed }
		update(list, t) {
			U.uTime.value = t; const n = Math.min(list.length, max); im.count = n;
			for (let j = 0; j < n; j++) {
				const p = list[j], L = p.model.userData.look || {}, s = p.avSeed ?? j, i = j * 4;
				m4.compose(v.set(p.pos.x, p.pos.y, p.pos.z), q.setFromAxisAngle(up, p.yaw || 0), one); im.setMatrixAt(j, m4);
				const W = att.aWalk.array; W[i] = (s * 1.618) % 6.283; W[i + 1] = Math.min(1, (p.k ?? 1) * 1.5); W[i + 2] = p.model.scale.x; // as tall as close up
				 W[i + 3] = .85 + (s * .71 % 1) * .3;
				lin(L.skin, att.aSkin, i); att.aSkin.array[i + 3] = p.brolly ? 1 : 0; lin(L.shirt, att.aTop, i); lin(L.pants, att.aBot, i); lin(L.hair, att.aHair, i);
				att.aTop.array[i + 3] = (s * .53 % 1) < .55 ? 0 : 1; att.aBot.array[i + 3] = (s * .29 % 1) < .5 ? .07 : .85; att.aHair.array[i + 3] = L.longHair ? 1 : 0; // sleeves, dark or white trainers, long hair
			}
			im.instanceMatrix.needsUpdate = true; for (const k in att) att[k].needsUpdate = true;
		},
		dispose() { scene.remove(im); geo.dispose(); mat.dispose(); },
	};
}
