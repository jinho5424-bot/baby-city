// Ultra storms: the lightning itself. Each stroke is a jagged, forking channel from the cloud base to the ground somewhere around the
// town, drawn as glowing ribbons that flicker with the flash (weather.js restrikes). While it burns it is also the key light, so
// buildings, trees and people throw sharp shadows away from it for that moment.
import * as THREE from 'three';

export function createStorm() {
	const uI = { value: 0 }, at = new THREE.Vector3(), dir = new THREE.Vector3(0, 1, 0);
	const mat = new THREE.ShaderMaterial({
		uniforms: { uI }, transparent: true, depthWrite: false, side: THREE.DoubleSide,
		// adds light; the alpha (mirror strength for the ultra passes) is left alone
		blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
		vertexShader: 'attribute float aGlow; varying vec2 vU; varying float vG; void main(){ vU = uv; vG = aGlow; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
		fragmentShader: 'uniform float uI; varying vec2 vU; varying float vG; void main(){ float x = vU.x * 2. - 1., core = exp(-x * x * 18.), halo = exp(-x * x * 2.5); vec3 c = vec3(.78, .84, 1.) * (core * 30. + halo * 1.6) * vG; gl_FragColor = vec4(c * uI, 0.); }',
	});
	const mesh = new THREE.Mesh(new THREE.BufferGeometry(), mat); mesh.frustumCulled = false; mesh.visible = false; mesh.renderOrder = 6; mesh.userData.skip = true;
	let last = -1;
	// a channel from a to b, broken into crooked steps, with forks that die out
	function grow(cam) {
		const p = [], n = [], u = [], gl = [], ix = [], az = Math.random() * Math.PI * 2, dist = 320 + Math.random() * 420;
		const ground = new THREE.Vector3(cam.x + Math.cos(az) * dist, 0, cam.z + Math.sin(az) * dist), top = ground.clone().add(new THREE.Vector3((Math.random() - .5) * 160, 330 + Math.random() * 120, (Math.random() - .5) * 160));
		const view = ground.clone().sub(cam).setY(0).normalize(), side = new THREE.Vector3(-view.z, 0, view.x);
		const ribbon = (pts, width, glow) => {
			for (let i = 0; i < pts.length - 1; i++) {
				const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), s = new THREE.Vector3().crossVectors(d, view).normalize().multiplyScalar(width * (1 - .35 * i / pts.length)), o = p.length / 3;
				for (const [q, k] of [[a, 0], [b, 1]]) for (const sg of [-1, 1]) { p.push(q.x + s.x * sg, q.y + s.y * sg, q.z + s.z * sg); u.push(sg < 0 ? 0 : 1, k); gl.push(glow * (1 - .5 * i / pts.length)); }
				ix.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
			}
		};
		const walk = (a, b, steps, jag) => { const out = [a.clone()]; for (let i = 1; i < steps; i++) { const t = i / steps, q = a.clone().lerp(b, t); q.addScaledVector(side, (Math.random() - .5) * jag).add(new THREE.Vector3(0, (Math.random() - .5) * jag * .4, 0)).addScaledVector(view, (Math.random() - .5) * jag * .5); out.push(q); } out.push(b.clone()); return out; };
		const main = walk(top, ground, 34, 26); ribbon(main, 2.6, 1);
		const forks = 2 + (Math.random() * 4 | 0);
		for (let f = 0; f < forks; f++) {
			const k = 3 + (Math.random() * (main.length * .6) | 0), a = main[k], len = 60 + Math.random() * 120, end = a.clone().addScaledVector(side, (Math.random() - .5) * len * 1.4).add(new THREE.Vector3(0, -len, 0));
			ribbon(walk(a, end, 12, 14), 1.3, .55);
		}
		const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('aGlow', new THREE.Float32BufferAttribute(gl, 1)); g.setIndex(ix);
		mesh.geometry.dispose(); mesh.geometry = g;
		at.copy(main[(main.length * .55) | 0]); dir.copy(at).sub(cam).normalize(); dir.y = Math.max(dir.y, .3); dir.normalize();
	}
	return {
		mesh,
		// flash: 0..1 from weather.js, bolt: counts strokes. Returns how strongly the stroke lights the town, 0 when none
		update(cam, flash, bolt, show) {
			if (bolt !== last) { if (last >= 0 && flash > .5) grow(cam); last = bolt; }
			const on = show && flash > .01 && mesh.geometry.index; mesh.visible = !!on; uI.value = on ? Math.pow(flash, 1.5) : 0;
			return on ? flash : 0;
		},
		get dir() { return dir; },
		dispose() { mesh.geometry.dispose(); mat.dispose(); },
	};
}
