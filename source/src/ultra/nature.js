// Wind for ultra: crowns of trees bend and their leaves tremble, and lawns near the camera grow real blades of grass.
import * as THREE from 'three';
import { LOOK, FRESH } from '../seasons.js';
import { plant } from './trees.js';

export const WIND = /* glsl */`
#ifdef USE_INSTANCING
{
	vec3 wA = instanceMatrix[3].xyz; float wS = length(instanceMatrix[1].xyz), wH = max(0., transformed.y * wS - 1.4), wP = dot(wA.xz, vec2(.045, .06));
	float gust = .55 + .45 * sin(uWTime * .8 - wP) + .3 * sin(uWTime * 2.1 - wP * 2.3 + wA.x);
	vec3 wB = vec3(uWind.x, 0., uWind.y) * gust * wH * wH * .005 + sin(uWTime * vec3(4.7, 6.1, 5.3) + (wA + transformed) * vec3(2.9, 3.7, 2.3)) * .022 * LEAF * min(1., .3 + wH);
	transformed += transpose(mat3(instanceMatrix)) * wB * uWind.z / (wS * wS);
}
#endif`;
const bend = (s, leaf) => { s.vertexShader = `#define LEAF ${leaf ? '1.' : '0.'}\n` + 'uniform float uWTime; uniform vec3 uWind;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>' + WIND); };

// lawns: gusts roll across the grass as lighter waves, where the blades lean over and show their paler side
export const lawn = (U, uWind) => s => {
	s.uniforms.uWTime = U.uWTime; s.uniforms.uWind = uWind;
	s.fragmentShader = 'uniform float uWTime; uniform vec3 uWind;\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
	{
		float up = step(.6, vWN.y), d = length(vViewPosition), ws = length(uWind.xy); vec2 wd = ws > 1e-3 ? uWind.xy / ws : vec2(1., 0.);
		float ph = dot(vWP.xz, wd) * .28 - uWTime * (1.2 + uWind.z * 1.4) + texture2D(uNoise, vWP.xz / 40.).r * 6.;
		float sheen = pow(max(0., .5 + .5 * sin(ph)), 4.) * (.35 + uWind.z) * up * smoothstep(420., 30., d) * (.6 + .8 * texture2D(uNoise, vWP.xz / 13. + wd * uWTime * .05).g);
		diffuseColor.rgb *= 1. + .22 * sheen; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.08, 1.12, .85), .3 * min(sheen, 1.)); roughnessFactor = mix(roughnessFactor, .7, .3 * min(sheen, 1.));
	}`);
};
export function createNature(U, light) {
	const uWind = { value: new THREE.Vector3(.8, .6, .35) };
	const sway = leaf => s => { s.uniforms.uWTime = U.uWTime; s.uniforms.uWind = uWind; bend(s, leaf); if (leaf) s.fragmentShader = '#define FEW_TWIGS\n' + s.fragmentShader; }, crown = sway(true), wood = sway(false);
	// leaves: deep in the crown darker (aShade from trees.js), each tree a slightly different green, and light shining through when the sun is behind
	const look = s => {
		s.vertexShader = 'attribute float aShade; varying float vShade, vTint;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
			vShade = aShade; vTint = .5;
			#ifdef USE_INSTANCING
				vTint = fract(sin(dot(instanceMatrix[3].xz, vec2(12.99, 78.23))) * 43758.5);
			#endif`);
		s.fragmentShader = 'varying float vShade, vTint;\n' + s.fragmentShader
			.replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= mix(vec3(1.), vec3(.40, .46, .38), vShade) * mix(vec3(.88, 1., .84), vec3(1.10, 1.05, .86), vTint);')
			.replace('#include <opaque_fragment>', `#if NUM_DIR_LIGHTS > 0
				{ float bl = pow(max(0., dot(directionalLights[0].direction, -normalize(vViewPosition))), 3.); outgoingLight += diffuseColor.rgb * directionalLights[0].color * vec3(1., 1.12, .55) * bl * .5 * (1. - .75 * vShade); }
			#endif
			#include <opaque_fragment>`);
	}, foliage = s => { crown(s); look(s); };
	let unplant = null;
	// shadows move with the leaves
	const given = [], depths = new Map();
	function trees(world, patch) {
		if (!unplant) unplant = plant(world); // branching trees with real leaves in place of the simple ones (trees.js)
		for (const k of ['tree', 'pine', 'bush']) for (const im of world.instanced[k] || []) {
			const m = im.material, leaf = !m.normalMap, how = leaf ? crown : wood, key = leaf ? 'sway' : 'swaywood'; // only bark has a relief
			patch(m, leaf ? 'foliage' : key, leaf ? foliage : how);
			if (!depths.has(m)) { const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: m.alphaTest, side: m.side }); if (m.defines?.SEASON_LEAF) d.defines = { SEASON_LEAF: m.defines.SEASON_LEAF }; d.onBeforeCompile = how; d.customProgramCacheKey = () => 'ultra-' + key; depths.set(m, d); }
			im.customDepthMaterial = depths.get(m); given.push(im);
		}
	}
	// ---- grass. A small map of the ground around the camera says where lawn is, how high it lies and its colour; it is
	// redrawn only after moving on, and the blades look themselves up in it
	const SPAN = 150, SIZE = 1024, rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
	const plan = new THREE.OrthographicCamera(-SPAN / 2, SPAN / 2, SPAN / 2, -SPAN / 2, 1, 400), ground = new THREE.Scene(), centre = new THREE.Vector2(1e6, 0), clearC = new THREE.Color();
	plan.up.set(0, 0, -1); ground.matrixWorldAutoUpdate = false;
	const lawn = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: 'varying vec3 vC; varying float vY; void main(){ vC = color; vec4 w = modelMatrix * vec4(position, 1.); vY = w.y; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: 'varying vec3 vC; varying float vY; void main(){ gl_FragColor = vec4(vC, vY + 2.); }' });
	// the fields of the new districts are painted in many colours: only the green ones grow grass
	const meadow = new THREE.ShaderMaterial({ vertexColors: true, side: THREE.DoubleSide, vertexShader: lawn.vertexShader, fragmentShader: 'varying vec3 vC; varying float vY; void main(){ gl_FragColor = vC.g > vC.r * 1.15 ? vec4(vC * vec3(4.4, 3.2, 8.), vY + 2.) : vec4(0.); }' });
	const block = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: '#include <common>\nvoid main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' });
	function survey(scene, world) {
		ground.clear(); const M = world.materials;
		scene.traverse(o => { if (!o.isMesh || o.isInstancedMesh || !o.userData.static) return; const m = new THREE.Mesh(o.geometry, o.material === M.grass ? lawn : o.material === M.field ? meadow : block); m.matrixAutoUpdate = false; m.matrixWorld.copy(o.matrixWorld); m.matrix.copy(o.matrixWorld); ground.add(m); });
		centre.x = 1e6;
	}
	const uMap = { value: new THREE.Vector4(0, 0, 1 / SPAN, 0) }, tLawn = { value: rt.texture }, uLampG = { value: 0 }, meshes = [], at = new THREE.Vector3(); let shown = false;
	const BL = light ? 3 : 5, pos = [], idx = []; // a tuft: blades of five corners, bending outwards
	for (let b = 0; b < BL; b++) { const o = pos.length / 3; for (const [x, y] of [[-1, 0], [1, 0], [-.7, .55], [.7, .55], [0, 1]]) pos.push(x, y, b); idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3, o + 2, o + 3, o + 4); }
	const nl = U.uLampP.value.length;
	for (const [box, count, tall] of light ? [[34, 7000, 1]] : [[34, 24000, 1], [84, 26000, 1.25]]) {
		const P = new THREE.Float32BufferAttribute(pos, 3), I = new THREE.Uint16BufferAttribute(idx, 1);
		const m = new THREE.ShaderMaterial({
			side: THREE.DoubleSide, uniforms: { uWTime: U.uWTime, uWind, uMap, tLawn, uLampG, uKeyDir: U.uKeyDir, uKeyCol: U.uKeyCol, uAmbUp: U.uAmbUp, uAmbLow: U.uAmbLow, uShadowMap: U.uShadowMap, uShadowM: U.uShadowM, uShadowOn: U.uShadowOn, uLampP: U.uLampP, uLampC: U.uLampC, uWet: U.uWet, uSnow: U.uSnow, uSeason: { value: LOOK }, uFresh: { value: FRESH } },
			vertexShader: '#include <common>\n#include <packing>\n' + /* glsl */`
				attribute vec4 seed; uniform vec4 uSnow, uSeason; uniform vec2 uFresh; uniform float uWTime, uShadowOn, uLampG, uWet; uniform vec3 uWind, uKeyDir, uKeyCol, uAmbUp, uAmbLow, uLampC[${nl}]; uniform vec4 uMap, uLampP[${nl}]; uniform sampler2D tLawn; uniform highp sampler2D uShadowMap; uniform mat4 uShadowM; varying vec3 vC;
				void main() {
					const float B = ${box.toFixed(1)}; gl_Position = vec4(0., 0., 2., 1.); vC = vec3(0.);
					vec2 p = mod(seed.xy * B - cameraPosition.xz + B * .5, B) - B * .5 + cameraPosition.xz; float d = distance(p, cameraPosition.xz), grow = smoothstep(B * .5, B * .36, d);
					vec2 u = (p - uMap.xy) * uMap.z + .5; u.y = 1. - u.y; vec4 l = texture2D(tLawn, u); if (l.a < .5 || grow <= 0.) return;
					vec4 cp = projectionMatrix * viewMatrix * vec4(p.x, l.a - 2., p.y, 1.); vec2 room = abs(cp.xy) - cp.w - .7 * (1. + vec2(projectionMatrix[0][0], projectionMatrix[1][1])); if (max(room.x, room.y) > 0.) return; // out of the picture
					float a = seed.z * 6.283 + position.z * 2.4, h = (.07 + .11 * seed.w * fract(seed.z * 7.3 + position.z * .37)) * ${tall.toFixed(2)} * grow, y = position.y;
					vec2 o = vec2(cos(a), sin(a)), side = vec2(-o.y, o.x); vec3 q = vec3(p.x, l.a - 2., p.y);
					float gust = .5 + .5 * sin(uWTime * 1.7 - dot(p, vec2(.35, .28))) + .35 * sin(uWTime * 5.3 + seed.w * 40.);
					vec2 lean = o * (.35 + .5 * seed.w) * y * y * h + uWind.xy * uWind.z * gust * y * y * h * .9;
					q.xz += o * (.02 + .09 * fract(seed.w * 5.1 + position.z * .61)) + side * position.x * max(.0045, d * .0009) + lean; q.y += y * h * (1. - .3 * dot(lean, lean) / (h * h + 1e-4));
					float lit = 1.; vec3 c = (uShadowM * vec4(p.x, q.y + .05, p.y, 1.)).xyz; if (uShadowOn > .5 && all(greaterThan(c.xy, vec2(0.))) && all(lessThan(c.xy, vec2(1.)))) lit = step(c.z - .003, unpackRGBAToDepth(texture2D(uShadowMap, c.xy)));
					vec3 alb = l.rgb * mix(vec3(.050, .085, .020), vec3(.13, .19, .050), y) * (.75 + .5 * fract(seed.w * 3.7)); alb = mix(alb, alb.ggg * vec3(1.35, 1.05, .5), step(.93, fract(seed.z * 11.))) * mix(1., .75, uWet); { float gl = dot(alb, vec3(.2126, .7152, .0722)); alb = mix(alb, gl * vec3(.95, 1.09, .30), uFresh.x * .45); alb = mix(alb, gl * vec3(1.95, 1.42, .80), uSeason.w * .85); } alb = mix(alb, vec3(.72, .77, .84), uSnow.x * .85); // bent down and white under snow
					q.y -= y * h * .55 * uSnow.x;
					vec3 V = normalize(cameraPosition - q); float through = pow(max(0., dot(-V, uKeyDir)), 4.) * y; // blades glow when the sun is behind them
					vec3 e = uKeyCol * .3183 * lit * (max(.15, uKeyDir.y) + through * 1.6) + mix(uAmbLow, uAmbUp, .6 + .4 * y);
					for (int i = 0; i < ${nl}; i++) if (uLampP[i].w > 0.) { vec3 t = uLampP[i].xyz - q; float r2 = dot(t, t); e += uLampC[i] * uLampG * .3183 * max(0., t.y) / sqrt(r2) / (r2 + 1.) * smoothstep(900., 80., r2); }
					vC = alb * e; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.);
				}`,
			fragmentShader: 'varying vec3 vC; void main(){ gl_FragColor = vec4(vC, 1.); }',
		});
		// the lawn is a carpet of N x N squares that wraps around the camera: only squares inside the picture are drawn
		const N = 4, each = Math.round(count / N / N);
		for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
			const r = new Float32Array(each * 4); for (let k = 0; k < r.length; k += 4) { r[k] = (i + Math.random()) / N; r[k + 1] = (j + Math.random()) / N; r[k + 2] = Math.random(); r[k + 3] = Math.random(); }
			const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', P); g.setIndex(I); g.setAttribute('seed', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = each;
			const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.userData.skip = true; mesh.renderOrder = 3; mesh.userData.square = [box, i * box / N, j * box / N, box / N]; meshes.push(mesh);
		}
	}
	const frustum = new THREE.Frustum(), pv = new THREE.Matrix4(), part = new THREE.Box3();
	// where the square lies around this camera (cut in two or four where it wraps), and whether any of it is in the picture
	function inView([B, a, b, w], c) {
		for (let x = a + Math.floor((c.x - B / 2 - a) / B) * B; x < c.x + B / 2; x += B) for (let z = b + Math.floor((c.z - B / 2 - b) / B) * B; z < c.z + B / 2; z += B) {
			const x0 = Math.max(x, c.x - B / 2), x1 = Math.min(x + w, c.x + B / 2), z0 = Math.max(z, c.z - B / 2), z1 = Math.min(z + w, c.z + B / 2); if (x0 >= x1 || z0 >= z1) continue;
			const dx = Math.max(x0 - c.x, 0, c.x - x1), dz = Math.max(z0 - c.z, 0, c.z - z1); if (dx * dx + dz * dz > B * B / 4) continue; // the blades end in a circle
			part.min.set(x0 - .6, -4, z0 - .6); part.max.set(x1 + .6, 320, z1 + .6); if (frustum.intersectsBox(part)) return true;
		}
		return false;
	}
	return {
		meshes, trees, survey, uWind,
		cull(cam) { if (!shown) return; frustum.setFromProjectionMatrix(pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const c = at.setFromMatrixPosition(cam.matrixWorld); for (const m of meshes) m.visible = inView(m.userData.square, c); },
		update(r, cam, wx, air, show, wind) {
			// the trees lean the way the wind blows, and each gust bends them further (wind: m/s from weather.js, gusts included)
			const ws = wind ? Math.hypot(wind.x, wind.z) : 0; if (ws > .3) { const k = Math.min(1, .02 + ws * .004); uWind.value.x += (wind.x / ws - uWind.value.x) * k; uWind.value.y += (wind.z / ws - uWind.value.y) * k; }
			const want = .35 + .45 * Math.min(1, wx.rain) + (wx.rain > 1 ? .7 : 0) + wx.wind * 1.2 + ws * .06; uWind.value.z += (want - uWind.value.z) * (want > uWind.value.z ? .05 : .015); uLampG.value = air > 0 ? 1 / (air * .22) : 0;
			show = show && cam.position.y < 45 && ground.children.length > 0; shown = show; if (!show) { for (const m of meshes) m.visible = false; return; }
			const { x, z } = cam.position; if (Math.hypot(x - centre.x, z - centre.y) < 28) return; centre.set(x, z);
			plan.position.set(x, 200, z); plan.lookAt(x, 0, z); plan.updateMatrixWorld(); uMap.value.x = x; uMap.value.y = z;
			const old = r.getRenderTarget(), a = r.getClearAlpha(), ac = r.autoClear; r.getClearColor(clearC); r.setClearColor(0, 0); r.autoClear = true; r.setRenderTarget(rt); r.render(ground, plan); r.setRenderTarget(old); r.setClearColor(clearC, a); r.autoClear = ac;
		},
		dispose() { unplant?.(); unplant = null; for (const im of given) im.customDepthMaterial = im.userData.depth; for (const d of depths.values()) d.dispose(); rt.dispose(); lawn.dispose(); meadow.dispose(); block.dispose(); for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } shown = false; ground.clear(); },
	};
}
