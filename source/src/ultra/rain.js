// Rain for ultra: every drop is a thin camera-facing streak moved on the graphics chip, lit by the sky and by nearby lamps.
import * as THREE from 'three';

export function createRain(U, count) {
	const g = new THREE.InstancedBufferGeometry();
	g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
	const r = new Float32Array(count * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
	g.setAttribute('seed', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = count;
	const n = U.uLampP.value.length;
	const m = new THREE.ShaderMaterial({
		transparent: true, depthWrite: false, side: THREE.DoubleSide,
		uniforms: { uWTime: U.uWTime, uRainNow: U.uRainNow, uAmbUp: U.uAmbUp, uLampP: U.uLampP, uLampC: U.uLampC, uKeyCol: U.uKeyCol, uRainRes: U.uRes, uRainV: U.uRainV, uRainO: U.uRainO },
		vertexShader: /* glsl */`
			attribute vec4 seed; uniform float uWTime, uRainNow; uniform vec4 uLampP[${n}]; uniform vec3 uLampC[${n}], uAmbUp, uKeyCol; uniform vec2 uRainRes; uniform vec3 uRainV, uRainO; varying vec3 vC; varying vec2 vQ; varying float vA;
			void main() {
				vec3 B = vec3(44., 26., 44.), v = uRainV - vec3(0., seed.w * 4., 0.); // metres per second, slanted by the wind
				vec3 p = seed.xyz * B + uRainO - vec3(0., seed.w * 4. * uWTime, 0.); p = mod(p - cameraPosition + B * .5, B) - B * .5 + cameraPosition;
				vec3 dir = normalize(v), to = p - cameraPosition; float d = length(to); vec3 side = normalize(cross(dir, to));
				float w = max(.0022, d * .55 / (projectionMatrix[1][1] * uRainRes.y)); // never thinner than about a pixel, dimmer instead
				vA = .0022 / w * smoothstep(.4, 1.6, d) * smoothstep(22., 13., d) * step(seed.w, uRainNow);
				vec3 q = p + side * position.x * w - dir * position.y * (.30 + .12 * seed.x);
				vC = uAmbUp * 1.1 + uKeyCol * .03;
				for (int i = 0; i < ${n}; i++) if (uLampP[i].w > 0.) { vec3 l = uLampP[i].xyz - p; float r2 = dot(l, l); vC += uLampC[i] * 60. / (4. + r2) * smoothstep(500., 60., r2); }
				vQ = position.xy; gl_Position = vA <= 0. ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.);
			}`,
		fragmentShader: 'varying vec3 vC; varying vec2 vQ; varying float vA; void main(){ float a = (1. - vQ.x * vQ.x) * smoothstep(0., .25, vQ.y) * smoothstep(1., .5, vQ.y) * min(1., vA * 1.6); gl_FragColor = vec4(vC * 1.6, a * .8); }',
	});
	const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 8; mesh.visible = false;
	return { mesh, dispose() { g.dispose(); m.dispose(); } };
}
