// Picture-neutral speedups for lighting and post processing: everything here gives the same picture as the stock
// three.js path, it just stops computing things twice or computing things nobody sees.
import * as THREE from 'three';
import { RUSH, RUSH_UNIFORMS } from './speedfx.js';
import { GTAOShader } from 'three/examples/jsm/shaders/GTAOShader.js';

const swap = (s, from, to, n = 1) => {
	const parts = s.split(from);
	if (parts.length !== n + 1) throw new Error('post.js: three.js shader changed: ' + from.slice(0, 60));
	return parts.join(to);
};

// ---------------------------------------------------------------- lights: skip what cannot change the pixel
// Stock three.js runs the full material math for every lamp on every pixel, even out of the lamp's reach (light 0),
// and takes 16 shadow samples on walls that face away from the sun (N·L = 0). Both add exactly nothing.
{
	let s = THREE.ShaderChunk.lights_fragment_begin;
	const direct = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );';
	s = swap(s, direct, `if ( directLight.visible ) { ${direct} }`, 3);
	// a clear coat has its own normal, so its side facing the sun can differ
	s = swap(s, 'directLight.color *= ( directLight.visible && receiveShadow ) ? getShadow( directionalShadowMap[ i ]',
		`#ifdef USE_CLEARCOAT
		bool sunFacing = true;
		#else
		bool sunFacing = dot( geometryNormal, directLight.direction ) > 0.0;
		#endif
		directLight.color *= ( directLight.visible && sunFacing && receiveShadow ) ? getShadow( directionalShadowMap[ i ]`);
	THREE.ShaderChunk.lights_fragment_begin = s;
}

// ---------------------------------------------------------------- soft sun shadows: 4 reads instead of 16
// The soft shadow is a 4x4 block of compared depths with weights (1-f, 1, 1, f) each way. The graphics chip compares and
// blends 2x2 texels in one read, so four reads at the right places add up to exactly those weights.
// three-patch.mjs gives the shadow map the depth texture this reads.
{
	let s = THREE.ShaderChunk.shadowmap_pars_fragment;
	s = swap(s, 'uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];', `#ifdef SHADOWMAP_TYPE_PCF_SOFT
		uniform highp sampler2DShadow directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#else
		uniform sampler2D directionalShadowMap[ NUM_DIR_LIGHT_SHADOWS ];
		#endif`);
	const at = s.lastIndexOf('#endif');
	THREE.ShaderChunk.shadowmap_pars_fragment = s.slice(0, at) + `
	#ifdef SHADOWMAP_TYPE_PCF_SOFT
	float getShadow( highp sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {
		shadowCoord.xyz /= shadowCoord.w;
		shadowCoord.z += shadowBias;
		if ( shadowCoord.x < 0.0 || shadowCoord.x > 1.0 || shadowCoord.y < 0.0 || shadowCoord.y > 1.0 || shadowCoord.z > 1.0 ) return 1.0;
		vec2 f = fract( shadowCoord.xy * shadowMapSize + 0.5 ), uv = shadowCoord.xy * shadowMapSize - f;
		vec2 wa = 2.0 - f, wb = 1.0 + f, a = ( uv - 1.0 + 1.0 / wa ) / shadowMapSize, b = ( uv + 1.0 + f / wb ) / shadowMapSize;
		float z = shadowCoord.z, shadow = ( wa.x * wa.y * texture( shadowMap, vec3( a, z ) ) + wb.x * wa.y * texture( shadowMap, vec3( b.x, a.y, z ) )
			+ wa.x * wb.y * texture( shadowMap, vec3( a.x, b.y, z ) ) + wb.x * wb.y * texture( shadowMap, vec3( b, z ) ) ) / 9.0;
		return mix( 1.0, shadow, shadowIntensity );
	}
	#endif
` + s.slice(at);
}

// ---------------------------------------------------------------- broken pixels
// One pixel whose colour is not a number is a dot nobody sees, but the glow blurs it over its whole reach: a black square in
// the middle of the picture (seen on an iPad, v2.53.0). So no material may write one, and the glow takes none in.
// Looks at the bits: a graphics chip may assume that isnan() is never true.
export const SOUND = /* glsl */`vec4 soundPx(vec4 c) { return any(equal(floatBitsToUint(c) & uvec4(0x7f800000u), uvec4(0x7f800000u))) ? vec4(0., 0., 0., 1.) : min(c, vec4(6e4)); }
`;
THREE.ShaderChunk.dithering_pars_fragment += '\n' + SOUND;
THREE.ShaderChunk.dithering_fragment += '\ngl_FragColor = soundPx( gl_FragColor );'; // the last step of every material of three.js
export function soundBloom(bloom) {
	const m = bloom.materialHighPassFilter; m.fragmentShader = SOUND + swap(m.fragmentShader, 'vec4 texel = texture2D( tDiffuse, vUv );', 'vec4 texel = soundPx( texture2D( tDiffuse, vUv ) );'); m.needsUpdate = true; return bloom;
}

// ---------------------------------------------------------------- ambient occlusion
// The stock pass, reading depth from the finished picture, rebuilds the surface direction from 9 depth reads for the
// centre and again for each of the 16 blur samples. Here it is worked out once per pixel and handed on with the shade.
export function fastAO(gtao, scale) {
	const G = gtao.gtaoMaterial, P = gtao.pdMaterial;
	gtao._renderGBuffer = false;
	for (const m of [G, P]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.needsUpdate = true; }
	// a perspective matrix is mostly zeros: the same positions without multiplying by them
	const from = s => s.indexOf('vec3 getViewPosition('), place = `vec3 getViewPosition(const in vec2 p, const in float d) {
			return vec3((p * 2. - 1.) * vec2(cameraProjectionMatrixInverse[0][0], cameraProjectionMatrixInverse[1][1]), -1.) / (cameraProjectionMatrixInverse[2][3] * (d * 2. - 1.) + cameraProjectionMatrixInverse[3][3]);
		}
`, simple = s => { const a = from(s), b = s.indexOf('}', a) + 1; if (a < 0) throw new Error('post.js: getViewPosition changed'); return s.slice(0, a) + place + s.slice(b); };
	G.fragmentShader = swap(swap(simple(G.fragmentShader), 'vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);', ''),
		'sampleClipPos.xy / sampleClipPos.w * 0.5 + 0.5', 'vec2(cameraProjectionMatrix[0][0], cameraProjectionMatrix[1][1]) * sampleViewPos.xy / -sampleViewPos.z * 0.5 + 0.5');
	// the shade carries the direction and distance of its surface along, so the blur learns all about a neighbour in one read
	G.fragmentShader = swap(swap(G.fragmentShader, 'discard;', 'gl_FragColor = vec4(1., 0., 0., 6e4);', 2), 'gl_FragColor = FRAGMENT_OUTPUT;', 'gl_FragColor = vec4(mix(ao, 1., smoothstep(90., 200., -viewPos.z)), viewNormal.xy / max(1. + viewNormal.z, .02), -viewPos.z);');
	P.fragmentShader = [
		['vec4 sampleTexel = textureLod(tDiffuse, sampleUv, 0.0);', 'vec4 s = textureLod(tDiffuse, sampleUv, 0.); float l = dot(s.yz, s.yz);'],
		['float sampleDepth = getDepth(sampleUv);', ''],
		['vec3 sampleNormal = getViewNormal(sampleUv);', 'vec3 sampleNormal = vec3(2. * s.yz, 1. - l) / (1. + l);'],
		['sampleTexel.rgb', 's.rrr'],
		['getViewPosition(sampleUv, sampleDepth)', 'vec3((sampleUv * 2. - 1.) * vec2(cameraProjectionMatrixInverse[0][0], cameraProjectionMatrixInverse[1][1]), -1.) * s.a'],
		['vec4 texel = textureLod(tDiffuse, vUv, 0.0);', ''],
		['float depth = getDepth(vUv.xy);', 'vec4 texel = textureLod(tDiffuse, vUv, 0.0); float l = dot(texel.yz, texel.yz);'],
		['vec3 viewNormal = getViewNormal(vUv);', 'vec3 viewNormal = vec3(2. * texel.yz, 1. - l) / (1. + l);'],
		['depth == 1. || dot(viewNormal, viewNormal) == 0.', 'texel.a > 5e4'],
		['getViewPosition(vUv, depth)', 'vec3((vUv * 2. - 1.) * vec2(cameraProjectionMatrixInverse[0][0], cameraProjectionMatrixInverse[1][1]), -1.) * texel.a'],
		['vec3 center = texel.rgb;', 'vec3 center = texel.rrr;'],
		['vec3 denoised = texel.rgb;', 'vec3 denoised = texel.rrr;'],
	].reduce((s, [a, b]) => swap(s, a, b), simple(P.fragmentShader));
	const { setSize } = gtao;
	gtao.setSize = function (w, h) {
		w = Math.max(1, Math.round(w * scale)); h = Math.max(1, Math.round(h * scale));
		setSize.call(this, w, h);
	};
	gtao.needsSwap = false; // the shade is multiplied straight onto the picture instead of onto a copy of it
	gtao.render = function (renderer, write, read) {
		const cam = this.camera, u = G.uniforms;
		for (const m of [G, P]) { m.uniforms.tDepth.value = read.depthTexture; m.uniforms.cameraProjectionMatrixInverse.value.copy(cam.projectionMatrixInverse); }
		u.cameraNear.value = cam.near; u.cameraFar.value = cam.far;
		u.cameraProjectionMatrix.value.copy(cam.projectionMatrix); u.cameraWorldMatrix.value.copy(cam.matrixWorld);
		this.renderPass(renderer, G, this.gtaoRenderTarget, 0xffffff, 1);
		this.renderPass(renderer, P, this.pdRenderTarget, 0xffffff, 1);
		this.blendMaterial.uniforms.intensity.value = this.blendIntensity;
		this.blendMaterial.uniforms.tDiffuse.value = this.pdRenderTarget.texture;
		this.renderPass(renderer, this.blendMaterial, read);
	};
	return gtao;
}

// ---------------------------------------------------------------- tone mapping and colour grade in one pass
// Replaces OutputPass + the grade pass (one full-size picture less to write and read back).
export function finalGrade(light) { // light: phones and low quality take fewer samples
	return new THREE.RawShaderMaterial({
		name: 'FinalGrade', depthTest: false, depthWrite: false,
		uniforms: { tDiffuse: { value: null }, toneMappingExposure: { value: 1 }, time: { value: 0 }, vig: { value: .32 }, hurt: { value: 0 }, ...RUSH_UNIFORMS() },
		vertexShader: `precision highp float; uniform mat4 modelViewMatrix, projectionMatrix; attribute vec3 position; attribute vec2 uv; varying vec2 vUv;
	void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
		fragmentShader: `precision highp float; uniform sampler2D tDiffuse; uniform float time, vig, hurt; varying vec2 vUv;
	#include <tonemapping_pars_fragment>
	#include <colorspace_pars_fragment>
	float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
	vec3 tone(vec2 uv){ return sRGBTransferOETF(vec4(ACESFilmicToneMapping(texture2D(tDiffuse, uv).rgb), 1.)).rgb; }
${RUSH(light ? 7 : 14)}
	void main(){
		vec2 d = vUv-.5;
		float ca = .0018*length(d)*2.;
		vec3 c = vec3(tone(vUv - d*ca).r, tone(vUv).g, tone(vUv + d*ca).b);
		c = filmed(rushed(c, vUv));
		c *= 1. - vig*dot(d,d)*2.2;
		c += (h(vUv*1000.+time)-.5)*.018;
		float g = dot(c, vec3(.299,.587,.114));
		c = mix(c, vec3(g,g*.3,g*.25)+vec3(.15,0.,0.), hurt*.55);
		gl_FragColor = vec4(c,1.);
	}`,
	});
}

// ---------------------------------------------------------------- fps display (settings > FPS 표시)
// Numbers that tell what limits a device: the browser's frame rate, the processor's share and the graphics chip's
// share of a frame (the last one only where the browser can measure it).
export function createFpsMeter(renderer, el) {
	const gl = renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
	let t = 0, frames = 0, cpu = 0, gpu = 0, gpuN = 0, calls = 0, query = null, open = false, from = 0;
	return {
		on: false,
		set(v) { this.on = v; el.hidden = !v; t = 0; el.textContent = 'FPS …'; },
		begin() { // start of a frame's work
			if (!this.on) return;
			from = performance.now();
			if (query && !open && gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) {
				if (!gl.getParameter(ext.GPU_DISJOINT_EXT)) { gpu += gl.getQueryParameter(query, gl.QUERY_RESULT) / 1e6; gpuN++; }
				gl.deleteQuery(query); query = null;
			}
			if (ext && !query) { query = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, query); open = true; }
		},
		end(quality) {
			if (open) { gl.endQuery(ext.TIME_ELAPSED_EXT); open = false; }
			if (!this.on) return;
			const now = performance.now();
			if (!t) { t = now; frames = cpu = gpu = gpuN = calls = 0; return; }
			frames++; cpu += now - from; calls += renderer.info.render.calls;
			if (now - t < 500) return;
			const c = renderer.domElement;
			el.textContent = `FPS ${Math.round(frames * 1000 / (now - t))} · ${quality} ${c.width}×${c.height}\nCPU ${(cpu / frames).toFixed(1)}ms${gpuN ? ` · GPU ${(gpu / gpuN).toFixed(1)}ms` : ''} · 그리기 ${Math.round(calls / frames)}회`;
			t = now; frames = cpu = gpu = gpuN = calls = 0;
		},
	};
}
