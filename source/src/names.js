// Nicknames floating over players' heads.
import * as THREE from 'three';

const H = 128, FONT = '800 68px system-ui, sans-serif';
let ruler = null;
export function nameTag(text, color = '#fff') {
	ruler ||= document.createElement('canvas').getContext('2d'); ruler.font = FONT;
	const c = document.createElement('canvas'); c.width = Math.min(1024, Math.ceil(ruler.measureText(text).width) + 64); c.height = H; // as wide as the name, so "[crew] name" is never cut off
	const g = c.getContext('2d');
	g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
	g.fillStyle = '#000a'; g.beginPath(); g.roundRect?.(4, 14, c.width - 8, 100, 38); g.fill();
	g.lineJoin = 'round'; g.lineWidth = 9; g.strokeStyle = '#000c'; g.strokeText(text, c.width / 2, 67, c.width - 40);
	g.fillStyle = color; g.fillText(text, c.width / 2, 67, c.width - 40);
	const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
	const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
	s.userData.aspect = c.width / H; s.renderOrder = 10;
	s.scale.set(.55 * s.userData.aspect, .55, 1);
	return s;
}
export function dropTag(s) { s.parent?.remove(s); s.material.map.dispose(); s.material.dispose(); }

// The tag stands on its position (just over the head) and grows with distance, so a far name stays readable.
export function sizeTag(s, dist) {
	const h = Math.max(.36, .06 * Math.pow(dist, .93));
	s.center.set(.5, 0); s.scale.set(h * s.userData.aspect, h, 1);
}

// your own nickname over your own head; at() gives { text, color, pos } or null
export function createSelfTag(scene, camera, at) {
	let tag = null, key = '';
	return () => {
		const q = at();
		if (!q) { if (tag) tag.visible = false; return; }
		if (key !== q.text + q.color) { if (tag) dropTag(tag); scene.add(tag = nameTag(q.text, q.color)); key = q.text + q.color; }
		tag.visible = true; tag.position.set(q.pos.x, q.pos.y + 1.95, q.pos.z); sizeTag(tag, camera.position.distanceTo(q.pos));
	};
}
