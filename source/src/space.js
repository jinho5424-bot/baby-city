// 개발자 공간: open ground that never ends, for developers only. It is a stretch of the same world far east of the
// town and of the rooms behind the doors, so walking, driving, flying and shooting work there as everywhere else.
// Whoever gets WRAP metres away from its middle is put back into the middle together with everything around:
// the ground repeats every PERIOD metres, so nothing changes on screen and the numbers stay small enough to be exact.
import * as THREE from 'three';
import * as T from './tex.js';

export const SPACE_X = 12000, CX = 20480, PERIOD = 4096, WRAP = PERIOD * 2; // the town and the rooms must stay below SPACE_X
export const SPACE_FAR = 9000; // metres the eye sees out here: not as far as the town
export const inSpace = x => x > SPACE_X;
export const MIDDLE = [CX, 0];

const TILE = PERIOD / 683, SIZE = SPACE_FAR * 2 + PERIOD + 1000;
let ground = null; const eyeY = { value: 2 };
function build(scene) {
	const g = T.grass(), mat = new THREE.MeshStandardMaterial({ map: g.map, normalMap: g.normalMap, roughness: .95 });
	// the same grass at two sizes and turned, mixed in patches, with paler and darker areas: no visible tiles up to the horizon
	mat.onBeforeCompile = s => {
		s.uniforms.eyeY = eyeY;
		s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vField;\nvarying float vFar;\nuniform float eyeY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvField = position.xz;\n{ float far = distance((modelMatrix * vec4(position, 1.)).xz, cameraPosition.xz); vFar = far; transformed.y += eyeY * smoothstep(4000., 8500., far); } // the far end rises to eye level, or a gap would show under the horizon from high up');
		s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vField;
varying float vFar;
float fHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fNoise(vec2 p, float n) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); // repeats every n cells
	vec2 a = mod(i, n), b = mod(i + 1., n); return mix(mix(fHash(a), fHash(vec2(b.x, a.y)), f.x), mix(fHash(vec2(a.x, b.y)), fHash(b), f.x), f.y); }`)
			.replace('#include <map_fragment>', `vec2 fUv = vField / ${TILE.toFixed(8)};
float fA = fNoise(vField / 16., 256.), fB = fNoise(vField / 64. + 7., 64.), fC = fNoise(vField / 256. + 3., 16.);
vec3 fCol = mix(texture2D(map, fUv).rgb, texture2D(map, vec2(fUv.y, -fUv.x) * (151. / 683.)).rgb, smoothstep(.3, .7, fA * .6 + fB * .4));
diffuseColor.rgb *= fCol * mix(vec3(.78, .84, .74), vec3(1.2, 1.12, .92), fA * .25 + fB * .4 + fC * .35);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.5, .58, .6), smoothstep(1500., 7500., vFar)); // pale with distance`);
	};
	ground = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE, 64, 64).rotateX(-Math.PI / 2), mat);
	{ const p = ground.geometry.attributes.position, uv = ground.geometry.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TILE, -p.getZ(i) / TILE); }
	ground.receiveShadow = true; ground.frustumCulled = false; scene.add(ground);
}
// keeps the ground under the eye, in whole periods so it never seems to move
export function showGround(scene, camera) {
	const eye = camera.position, on = inSpace(eye.x);
	if (on !== (camera.far === SPACE_FAR)) { camera.far = on ? SPACE_FAR : 4000; camera.updateProjectionMatrix(); }
	if (!on) { if (ground) ground.visible = false; return; }
	if (!ground) build(scene);
	ground.visible = true; eyeY.value = eye.y; ground.position.set(CX + Math.round((eye.x - CX) / PERIOD) * PERIOD, 0, Math.round(eye.z / PERIOD) * PERIOD);
}
// how far everything has to move to bring p back to the middle, or null while it is close enough
export function wrapBy(p) {
	const dx = Math.abs(p.x - CX) > WRAP ? -Math.sign(p.x - CX) * WRAP : 0, dz = Math.abs(p.z) > WRAP ? -Math.sign(p.z) * WRAP : 0;
	return dx || dz ? { x: dx, z: dz } : null;
}
