// Shapes and light that everything for Christmas shares: striped candy canes, gift boxes, strings of bulbs, fir garlands,
// white fur, and the confetti that comes out of gifts. Season: December and the first week of January, by the player's own clock.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export const season = (d = new Date()) => d.getMonth() === 11 || d.getMonth() === 0 && d.getDate() <= 6;
export const BULBS = [0xff3a2a, 0xffc23a, 0x3aff6a, 0x3a9cff, 0xff5ad0];
const V3 = THREE.Vector3, col = new THREE.Color();
export const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) => g.applyMatrix4(new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), Array.isArray(s) ? new V3(...s) : new V3(s, s, s)));
export const tint = (g, c, k = 1) => { col.set(c).multiplyScalar(k); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set([col.r, col.g, col.b], i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
// many pieces to one geometry; all of them get the same attributes first
export function join(list) {
	const all = list.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; }), c = all.some(g => g.attributes.color);
	if (c) for (const g of all) if (!g.attributes.color) tint(g, 0xffffff); return mergeGeometries(all);
}
export const curve = (pts, r, n = 24, k = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => new V3(...p))), n, r, k);

let M = null;
export function mats() {
	if (M) return M; const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f4f1ec'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#b8141c';
	for (let i = -1; i < 2; i++) { g.beginPath(); g.moveTo(0, i * 64 + 4); g.lineTo(64, i * 64 + 68); g.lineTo(64, i * 64 + 36 + 64); g.lineTo(0, i * 64 + 36); g.fill(); } // runs round the stick once per turn, so it winds up it
	const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
	return M = {
		cane: new THREE.MeshPhysicalMaterial({ map: t, roughness: .22, clearcoat: 1, clearcoatRoughness: .1 }),
		paint: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .45 }),              // coloured by its vertices
		matt: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 }),
		shine: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .18, metalness: .85 }), // foil and glass balls
		glow: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),               // bulbs
	};
}
// a stick with a hook: stands at the origin, the hook reaches towards +x
export function cane(h = 5, r = .16, R = 1.1) {
	const p = [[0, 0, 0], [0, h * .5, 0], [0, h, 0]]; for (let i = 1; i <= 6; i++) { const a = Math.PI * i / 6; p.push([R - Math.cos(a) * R, h + Math.sin(a) * R, 0]); } p.push([R * 2, h - R * .5, 0]);
	const g = curve(p, r, 48, 10), uv = g.attributes.uv, len = h + Math.PI * R + R * .5; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i) * len / (r * 7)); return g;
}
// a wrapped box standing on the ground, s metres wide: { box, ribbon } so each can have its own material
export function gift(s = .5, h = 1) {
	const H = s * h, w = s * .16, box = at(new THREE.BoxGeometry(s, H, s), 0, H / 2, 0), lid = at(new THREE.BoxGeometry(s * 1.06, H * .18, s * 1.06), 0, H * .92, 0), rib = [at(new THREE.BoxGeometry(w, H * 1.03, s * 1.08), 0, H * .51, 0), at(new THREE.BoxGeometry(s * 1.08, H * 1.03, w), 0, H * .51, 0)];
	for (let i = 0; i < 4; i++) rib.push(at(new THREE.TorusGeometry(s * .15, s * .04, 6, 14), 0, 0, 0, 0, 0, 0, [1.35, .8, 1.5]).translate(s * .2, 0, 0).rotateZ(.5).rotateY(i * Math.PI / 2 + .4).translate(0, H * 1.03, 0)); rib.push(at(new THREE.SphereGeometry(s * .07, 10, 8), 0, H * 1.07, 0));
	return { box: join([box, lid]), ribbon: join(rib) };
}
// hanging line between two points, sag metres deep in the middle: [x, y, z] at t
export const hang = (a, b, sag) => t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
export const bulb = (x, y, z, i, s = .07, k = 2.2) => tint(at(new THREE.OctahedronGeometry(s, 1), x, y, z), BULBS[i % BULBS.length], k);
// a round sausage with a rough surface: fur trims (white) and fir garlands (green)
export function fluffy(g, by = .02, seed = 1) { const P = g.attributes.position, N = g.attributes.normal; for (let i = 0; i < P.count; i++) { const h = Math.sin(P.getX(i) * 91 + P.getY(i) * 57 + seed) * Math.sin(P.getZ(i) * 83 + P.getY(i) * 41 + seed * 2); P.setXYZ(i, P.getX(i) + N.getX(i) * h * by, P.getY(i) + N.getY(i) * h * by, P.getZ(i) + N.getZ(i) * h * by); } g.computeVertexNormals(); return g; }

// ---------------------------------------------------------------- confetti: one cloud of paper bits, the oldest are used again
export function createConfetti(scene, camera, max = 900) {
	const pos = new Float32Array(max * 3), c = new Float32Array(max * 3), vel = new Float32Array(max * 3), life = new Float32Array(max), kind = new Uint8Array(max); let next = 0, alive = 0, pts = null; pos.fill(-999);
	const make = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('color', new THREE.BufferAttribute(c, 3).setUsage(THREE.DynamicDrawUsage)); pts = new THREE.Points(g, new THREE.PointsMaterial({ size: .16, vertexColors: true, toneMapped: false, transparent: true, depthWrite: false })); pts.frustumCulled = false; pts.userData.skip = true; scene.add(pts); };
	// n bits from p, v: how fast they fly out, up: added upwards, spark: 1 = a firework that burns out instead of paper that flutters down
	function burst(p, n = 60, v = 7, up = 4, spark = 0, tone = null) {
		if (camera.position.distanceToSquared(p) > 9e4) return; if (!pts) make();
		for (let q = 0; q < n; q++) {
			const i = next, a = Math.random() * 6.283, s = Math.random() * 2 - 1, r = Math.sqrt(1 - s * s), k = v * (spark ? .85 + Math.random() * .3 : .3 + Math.random()); next = (next + 1) % max; if (life[i] <= 0) alive++;
			pos.set([p.x, p.y, p.z], i * 3); vel.set([Math.cos(a) * r * k, s * k + up, Math.sin(a) * r * k], i * 3); life[i] = spark ? 1.1 + Math.random() * .5 : 2 + Math.random() * 1.5; kind[i] = spark;
			col.set(tone ?? BULBS[Math.random() * BULBS.length | 0]).multiplyScalar(spark ? 2.6 : 1.15); c.set([col.r, col.g, col.b], i * 3);
		}
	}
	function update(dt) {
		if (!alive || !dt) { if (pts) pts.visible = false; return; } pts.visible = true; alive = 0;
		for (let i = 0; i < max; i++) {
			if (life[i] <= 0) continue; const j = i * 3; if ((life[i] -= dt) <= 0) { pos[j + 1] = -999; continue; } alive++;
			const d = Math.exp(-dt * (kind[i] ? 1.6 : 2.4)); vel[j] *= d; vel[j + 2] *= d; vel[j + 1] = vel[j + 1] * d - (kind[i] ? 2.5 : 4.2) * dt;
			pos[j] += vel[j] * dt + (kind[i] ? 0 : Math.sin(life[i] * 9 + i) * .6 * dt); pos[j + 1] += vel[j + 1] * dt; pos[j + 2] += vel[j + 2] * dt;
			if (kind[i] && life[i] < .6) { const f = Math.exp(-dt * 4); c[j] *= f; c[j + 1] *= f; c[j + 2] *= f; }
		}
		pts.geometry.attributes.position.needsUpdate = pts.geometry.attributes.color.needsUpdate = true;
	}
	return { burst, update };
}
