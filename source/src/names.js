// Nicknames over players' heads. They are page text on top of the picture, not part of it, so they stay sharp at any
// graphics setting, and one size however far away the player is. Behind a building they fade out, so nobody is given away.
import * as THREE from 'three';

export function nameTag(text, color = '#fff') { // a tag inside the 3D picture (bounty targets)
	const c = document.createElement('canvas'); c.width = 256; c.height = 64;
	const g = c.getContext('2d');
	g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
	const w = Math.min(250, g.measureText(text).width + 28);
	g.fillStyle = '#000a'; g.beginPath(); g.roundRect?.(128 - w / 2, 8, w, 48, 18); g.fill();
	g.fillStyle = color; g.fillText(text, 128, 33);
	const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
	s.scale.set(2.2, .55, 1); s.renderOrder = 10;
	return s;
}

// each frame: show(key, { text, color, x, y, z, range, cls: a class of its own, ax: how far to the left of the point it begins, in % }) for every player to name, then place() once the camera has moved
export function createNames(layer, canvas, camera, rayWalls) {
	const tags = new Map(), v = new THREE.Vector3(), d = new THREE.Vector3();
	return {
		tags,
		show(key, q) {
			let t = tags.get(key);
			if (!t) { t = { el: document.createElement('div'), clear: false, look: 0 }; t.el.className = 'off'; layer.append(t.el); tags.set(key, t); }
			if (t.text !== q.text) t.el.textContent = t.text = q.text;
			if (t.cls !== q.cls) { t.cls = q.cls; t.el.className = (q.cls || '') + (t.shown ? '' : ' off'); }
			if (t.color !== q.color) t.el.style.color = t.color = q.color;
			t.q = q; t.live = true;
		},
		place(on) {
			const W = canvas.clientWidth, H = canvas.clientHeight, now = performance.now();
			if (on) camera.updateMatrixWorld();
			for (const [key, t] of tags) {
				if (!t.live) { t.el.remove(); tags.delete(key); continue; }
				t.live = false;
				const dist = v.set(t.q.x, t.q.y, t.q.z).distanceTo(camera.position);
				let show = on && dist < t.q.range;
				if (show && now > t.look) { // walls are checked a few times a second
					t.look = now + 200 + Math.random() * 60; d.copy(v).sub(camera.position).divideScalar(dist || 1);
					t.clear = rayWalls(camera.position, d, dist) >= dist - .3;
				}
				v.project(camera); show &&= t.clear && v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.1;
				if (show !== t.shown) { t.shown = show; t.el.classList.toggle('off', !show); }
				if (show) t.el.style.transform = `translate(${((v.x + 1) / 2 * W).toFixed(1)}px,${((1 - v.y) / 2 * H).toFixed(1)}px) translate(${t.q.ax ?? -50}%,-100%) scale(${Math.max(.8, Math.min(1.1, 1.14 - dist / 300)).toFixed(2)})`;
			}
		},
	};
}
