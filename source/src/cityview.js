// What you see through the windows of a room: the real city, drawn once from that floor when you arrive (rooms themselves stand
// far out at sea). The panes look it up by viewing direction, so near the glass it shifts like a real view and costs one texture read.
import * as THREE from 'three';
import { world } from './world.js';

const TAN_V = .8, ASPECT = 1.8;
export function createCityView({ scene, renderer, sun, lamps, night, cars, light }) {
	const cam = new THREE.PerspectiveCamera(Math.atan(TAN_V) * 2 * 180 / Math.PI, ASPECT, .3, 5000);
	let rt = null;
	const uniforms = { map: { value: null }, gain: { value: 0 }, turn: { value: new THREE.Vector2(1, 0) } }, make = back => new THREE.ShaderMaterial({ // back: for windows in the wall opposite
		uniforms, defines: back ? { BACK: 1 } : {},
		vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
		fragmentShader: `uniform sampler2D map; uniform float gain; uniform vec2 turn; varying vec3 vW;
			void main(){ vec3 d = vW - cameraPosition; d.xz = vec2(d.x * turn.x - d.z * turn.y, d.x * turn.y + d.z * turn.x); // turn: the room stands turned, in its building
				#ifdef BACK
				d.xz = -d.xz;
				#endif
				vec2 p = d.xy / max(-d.z, .02) / vec2(${(TAN_V * ASPECT).toFixed(3)}, ${TAN_V.toFixed(3)});
				gl_FragColor = vec4(texture2D(map, clamp(p * .5 + .5, .002, .998)).rgb * gain * vec3(.93, .97, .96) + .004, 1.);
				#include <tonemapping_fragment>
				#include <colorspace_fragment>
			}`,
	});
	const mat = make(false), back = make(true);
	// x, y, z: just outside the front wall, yaw: the way the front faces. Call while the lights are set for outdoors.
	function shoot(x, y, z, yaw) {
		if (!rt) { rt = new THREE.WebGLRenderTarget(1152, 640, { type: THREE.HalfFloatType }); mat.uniforms.map.value = rt.texture; }
		cam.position.set(x, y, z); cam.rotation.set(0, yaw + Math.PI, 0); cam.updateMatrixWorld();
		const was = [], show = (o, v) => { was.push([o, o.visible]); o.visible = v; }, moved = [], carry = o => { moved.push([o, o.position.clone()]); o.position.copy(cam.position); };
		const nx = Math.sin(yaw), nz = Math.cos(yaw), reach = light ? 300 : 480;
		scene.traverse(o => {
			const c = o.userData.chunk, L = o.userData.lod;
			if (c) {
				const dx = c.x - x, dz = c.z - z, d = Math.hypot(dx, dz); if (o.userData.proxy) { show(o, d >= reach && dx * nx + dz * nz > -90); return; } show(o, d < reach && dx * nx + dz * nz > -90 && !(L?.hide && d - 85 > L.hide));
				if (L) o.geometry = d - 85 > L.at ? L.far : L.near;
			} else if (o.userData.water) show(o, !o.material.isShaderMaterial); // never the mirror: it would draw everything twice
			else if (o.userData.ultraSky) show(o, true);
			else if (o.userData.indoor) show(o, false);
			else if (o.material?.isPoints || o.isPoints || o.material?.uniforms?.rayleigh) { if (o.parent === scene) carry(o); }
			else if (o.userData.skip) show(o, false);
		});
		for (const c of cars) if (Math.hypot(c.pos.x - x, c.pos.z - z) < 150) show(c.obj, true);
		world.clutter?.update(cam);
		const n = night.value;
		if (n > .08) { const near = world.lamps.map(l => [l.distanceToSquared(cam.position), l]).sort((a, b) => a[0] - b[0]); lamps.forEach((l, i) => { if (near[i]) l.position.copy(near[i][1]); }); }
		const sh = renderer.shadowMap;
		if (sh.enabled) { const off = sun.position.clone().sub(sun.target.position); sun.target.position.set(x + nx * 45, 0, z + nz * 45); sun.position.copy(sun.target.position).add(off); sh.needsUpdate = true; }
		const fog = scene.fog.density; if (scene.userData.viewFog) scene.fog.density = scene.userData.viewFog; // ultra normally adds its haze afterwards
		const old = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(old); scene.fog.density = fog;
		for (const [o, v] of was) o.visible = v;
		for (const [o, p] of moved) o.position.copy(p);
		sh.needsUpdate = true;
		mat.uniforms.gain.value = renderer.toneMappingExposure / 1.05;
	}
	return { mat, back, shoot, turn: uniforms.turn.value };
}
