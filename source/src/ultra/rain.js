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
		uniforms: { uWTime: U.uWTime, uRainNow: U.uRainNow, uAmbUp: U.uAmbUp, uLampP: U.uLampP, uLampC: U.uLampC, uKeyCol: U.uKeyCol, uKeyDir: U.uKeyDir, uRainRes: U.uRes, uRainV: U.uRainV, uRainO: U.uRainO, uHeadP: U.uHeadP, uHeadD: U.uHeadD },
		vertexShader: /* glsl */`
			attribute vec4 seed; uniform float uWTime, uRainNow; uniform vec4 uLampP[${n}], uHeadP; uniform vec3 uLampC[${n}], uAmbUp, uKeyCol, uKeyDir, uHeadD; uniform vec2 uRainRes; uniform vec3 uRainV, uRainO; varying vec3 vC; varying vec2 vQ; varying float vA;
			void main() {
				vec3 B = vec3(44., 26., 44.), v = uRainV - vec3(0., seed.w * 4., 0.); // metres per second, slanted by the wind
				vec3 p = seed.xyz * B + uRainO - vec3(0., seed.w * 4. * uWTime, 0.); p = mod(p - cameraPosition + B * .5, B) - B * .5 + cameraPosition;
				vec3 dir = normalize(v), to = p - cameraPosition; float d = length(to); vec3 side = normalize(cross(dir, to));
				float w = max(.0022, d * .55 / (projectionMatrix[1][1] * uRainRes.y)); // never thinner than about a pixel, dimmer instead
				vA = .0022 / w * smoothstep(.4, 1.6, d) * smoothstep(22., 13., d) * step(seed.w, uRainNow);
				vec3 q = p + side * position.x * w - dir * position.y * (.30 + .12 * seed.x);
				vC = uAmbUp * 1.1 + uKeyCol * .03;
				vec3 V = normalize(p - cameraPosition);
				for (int i = 0; i < ${n}; i++) if (uLampP[i].w > 0.) {
					vec3 l = uLampP[i].xyz - p; float r2 = dot(l, l), r = sqrt(r2);
					float cone = uLampP[i].w > 1.5 ? 1. : mix(.3, 1.5, smoothstep(.1, .8, -l.y / (r + .01))); // street lamps shine down: drops under them catch the most
					float glint = 1. + 5. * pow(max(0., dot(l / (r + .01), V)), 10.); // a drop between you and the lamp lights up like a thread of glass
					vC += uLampC[i] * 60. / (4. + r2) * smoothstep(500., 60., r2) * cone * glint;
				}
				if (uHeadP.w > 0.) { vec3 h = p - uHeadP.xyz; float hl = length(h), c = dot(h / max(hl, .01), uHeadD); vC += vec3(1., .94, .82) * smoothstep(.88, .98, c) * uHeadP.w * 1.2 / (1. + hl * hl * .03) * (1. + 3. * pow(max(0., -dot(V, h / max(hl, .01))), 6.)); } // in the beam of the headlights
				vC += uKeyCol * .25 * pow(max(0., dot(uKeyDir, -V)), 12.); // and against the light of a lightning stroke
				vQ = position.xy; gl_Position = vA <= 0. ? vec4(0., 0., 2., 1.) : projectionMatrix * viewMatrix * vec4(q, 1.);
			}`,
		fragmentShader: 'varying vec3 vC; varying vec2 vQ; varying float vA; void main(){ float a = (1. - vQ.x * vQ.x) * smoothstep(0., .25, vQ.y) * smoothstep(1., .5, vQ.y) * min(1., vA * 1.6); gl_FragColor = vec4(vC * 1.6, a * .8); }',
	});
	const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 8; mesh.visible = false;
	return { mesh, dispose() { g.dispose(); m.dispose(); } };
}
