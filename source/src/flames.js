// A patch of burning ground: tongues of flame as upright cards that turn to the camera, drawn by the graphics card in one call per fire.
import * as THREE from 'three';
const N = 34;
let geo = null;
const vert = `
attribute vec4 seat; uniform float time, power; varying vec2 vUv; varying float vSeed; varying float vFar;
void main() {
	vUv = uv; vSeed = seat.w;
	float beat = .82 + .18 * sin(time * (5. + seat.w * 4.) + seat.w * 40.);
	vec3 at = (modelMatrix * vec4(seat.x, 0., seat.y, 1.)).xyz;
	vec3 side = normalize(vec3(cameraPosition.z - at.z, 0., at.x - cameraPosition.x) + 1e-5);
	float h = seat.z * beat * power;
	vec3 p = at + side * (uv.x - .5) * seat.z * .95 * (.5 + .5 * power) + vec3(0., (uv.y - .04) * h * 1.35, 0.);
	vec4 v = viewMatrix * vec4(p, 1.); vFar = -v.z; gl_Position = projectionMatrix * v;
}`;
const frag = `
uniform float time, power; varying vec2 vUv; varying float vSeed; varying float vFar;
float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }
void main() {
	vec2 q = vUv; float s = vSeed * 37.;
	float n = noise(vec2(q.x * 4. + s, q.y * 3. - time * 2.6 + s)) * .6 + noise(vec2(q.x * 9. - s, q.y * 7. - time * 4.6)) * .4;
	float x = (q.x - .5) * 2. + (n - .5) * .9 * q.y;
	float wide = (1. - q.y) * .72 * smoothstep(0., .16, q.y + .06);
	float body = smoothstep(wide, wide * .25, abs(x)) * smoothstep(1., .45, q.y + (n - .5) * .7);
	float hot = body * (1.15 - q.y * .9) + (n - .5) * .35;
	vec3 col = mix(vec3(.9, .1, .01), vec3(1., .42, .05), smoothstep(.15, .5, hot)); col = mix(col, vec3(1., .85, .42), smoothstep(.55, .95, hot));
	float a = body * smoothstep(.02, .25, hot) * min(1., power * 1.4) * .85;
	if (a < .01) discard;
	gl_FragColor = vec4(col * 1.7, a);
	#include <colorspace_fragment>
}`;
export function makeFlames(r) {
	if (!geo) {
		geo = new THREE.InstancedBufferGeometry(); const q = new THREE.PlaneGeometry(1, 1); geo.index = q.index; geo.setAttribute('position', q.attributes.position); geo.setAttribute('uv', q.attributes.uv);
		const seats = new Float32Array(N * 4); // place in a unit circle, height in metres, seed
		for (let i = 0; i < N; i++) { const a = i * 2.39996, d = Math.sqrt((i + .5) / N); seats.set([Math.cos(a) * d, Math.sin(a) * d, (1.75 - d * .95) * (.75 + Math.random() * .5) , Math.random()], i * 4); }
		geo.setAttribute('seat', new THREE.InstancedBufferAttribute(seats, 4)); geo.instanceCount = N;
	}
	const mat = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { time: { value: Math.random() * 50 }, power: { value: 0 } } });
	const m = new THREE.Mesh(geo, mat); m.scale.set(r * .92, 1, r * .92); m.frustumCulled = false; m.renderOrder = 6;
	return { mesh: m, set(t, power) { mat.uniforms.time.value += t; mat.uniforms.power.value = power; }, free() { m.removeFromParent(); mat.dispose(); } };
}
