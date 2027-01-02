// Headlights of the car one sits in: off, low beam, high beam.
// c.lamp is what the driver picked for that car (0, 1, 2); undefined = the lights still look after themselves: low beam after dark.
import * as THREE from 'three';

export const LAMPS = [
	{ name: '전조등 꺼짐', glass: 0 },
	// low: a wide pool on the road just ahead that ends early
	{ name: '하향등', glass: 5, flare: .8, shine: .6, color: 0xffe9c4, power: 150, lift: .8, reach: 45, angle: .5, soft: .9, fall: .95, drop: .15, air: .25 },
	// high: level, white and strong, far down the road
	{ name: '상향등', glass: 22, flare: 3, shine: 1, color: 0xf2f6ff, power: 210, lift: 1.1, reach: 260, angle: .34, soft: 1, fall: .55, drop: .03, air: .45 },
];

function glare() {
	const c = document.createElement('canvas'), n = c.width = c.height = 128, g = c.getContext('2d'), r = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
	for (let i = 0; i <= 16; i++) { const t = i / 16; r.addColorStop(t, `rgba(255,255,255,${((1 - t) ** 2 * (.12 + .88 * Math.exp(-t * t * 40))).toFixed(4)})`); }
	g.fillStyle = r; g.fillRect(0, 0, n, n);
	const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function createHeadlights({ light, target, night, camera }) {
	let sprite = null; // a small white core in a wide soft glow
	const at = new THREE.Vector3(), dir = new THREE.Vector3(), box = new THREE.Box3();
	// where the lamps sit, in the space of the car's body: read from the lamp glass of the model
	function lampSpots(u) {
		let glass = null;
		u.body.traverse(o => { if (!glass && o.isMesh && o.material === u.head) glass = o; });
		if (!glass) return null;
		u.body.updateWorldMatrix(true, true); glass.geometry.computeBoundingBox();
		box.copy(glass.geometry.boundingBox).applyMatrix4(glass.matrixWorld).applyMatrix4(u.body.matrixWorld.clone().invert());
		const w = Math.max(-box.min.x, box.max.x), y = box.max.y - box.min.y < .6 ? (box.min.y + box.max.y) / 2 : .85, z = box.max.z + .06; // a tall box also holds marker lamps on the roof
		return w < .3 ? [[(box.min.x + box.max.x) / 2, y, z]] : [[-Math.min(w, 1) * .84, y, z], [Math.min(w, 1) * .84, y, z]];
	}
	const f = new THREE.Vector3();
	// a car that went back to the traffic (it has an ai and is not the player's) drives with automatic lights again
	const state = (c, mine) => c.flashT > 0 ? 2 : (mine || !c.ai ? c.lamp : undefined) ?? (night.value > .25 ? 1 : 0);
	return {
		state,
		// the dazzle of the lamps for whoever looks into them; a high beam is far bigger
		dazzle(c, lamp) {
			const u = c.obj.userData, b = LAMPS[c.lightsOut || c.wrecked ? 0 : lamp];
			if (!b.flare) { if (u.flares) for (const o of u.flares) o.visible = false; return; }
			// the detailed model comes later than the stand-in, with its lamps elsewhere
			if (!u.flares || u.flaresReal !== !!u.real) {
				const spots = lampSpots(u); if (!spots) return;
				if (u.flares) { u.flares[0].material.dispose(); for (const o of u.flares) o.removeFromParent(); }
				const m = new THREE.SpriteMaterial({ map: sprite ||= glare(), transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }); // alpha stays as it is: ultra keeps mirrors in it
				u.flares = spots.map(p => { const o = new THREE.Sprite(m); o.position.set(...p); u.body.add(o); return o; }); u.flaresReal = !!u.real;
			}
			dir.copy(camera.position).sub(c.pos).normalize(); at.set(Math.sin(c.a), 0, Math.cos(c.a));
			const face = THREE.MathUtils.smoothstep(dir.dot(at), .1, .95), m = u.flares[0].material;
			m.color.set(u.lampCol || b.color).multiplyScalar(2.5 * b.shine); m.opacity = face * (.3 + .7 * night.value);
			for (const o of u.flares) { o.visible = face > .01; o.scale.setScalar(b.flare * (.5 + .5 * face) * (c.V.light ? .5 : 1)); }
		},
		next: c => c.lamp = (state(c, true) + 1) % LAMPS.length,
		// c: the car one sits in, or nothing
		shine(c) {
			const b = LAMPS[c ? state(c, true) : 0]; light.userData.air = b.air || 0;
			if (!b.power) { light.intensity = 0; return; }
			const tilt = (c.tilt || 0) + (c.wh || 0);
			f.set(Math.sin(c.a) * Math.cos(tilt), Math.sin(tilt), Math.cos(c.a) * Math.cos(tilt));
			light.position.copy(c.pos).addScaledVector(f, c.V.L / 2); light.position.y += b.lift + Math.sin(c.wh || 0) * c.V.wb / 2;
			target.position.copy(light.position).addScaledVector(f, 30); target.position.y -= 30 * b.drop;
			light.color.set(c.obj.userData.lampCol || b.color); light.distance = b.reach; light.angle = b.angle; light.penumbra = b.soft; light.decay = b.fall;
			light.intensity = b.power * (c.V.light ? .5 : 1); // the small lamp of a bicycle or e-scooter
		},
	};
}
