// Ultra trees: grown from a trunk that forks into boughs and twigs, with clusters of leaf cards at the twigs, instead of a ball of
// cards around a solid blob. Built once when ultra is switched on and swapped into the town's instanced trees, so nothing moves:
// the trees stand where they stood. Every leaf vertex carries aShade (0 outside, 1 deep in the crown), which the leaf shader
// darkens by; the bent normals make the crown light like one soft volume. Leaf and needle pictures are drawn here at 512 px.
import * as THREE from 'three';

function rng(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// one growing mesh: tubes for wood, cards for leaves
class Grow {
	constructor() { this.p = []; this.n = []; this.u = []; this.s = []; this.i = []; }
	get count() { return this.p.length / 3; }
	tube(path, radii, sides) { // path: points, radii: per point
		const o = this.count, up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
		for (let k = 0; k < path.length; k++) {
			t.subVectors(path[Math.min(k + 1, path.length - 1)], path[Math.max(k - 1, 0)]).normalize();
			a.crossVectors(Math.abs(t.y) > .95 ? new THREE.Vector3(1, 0, 0) : up, t).normalize(); b.crossVectors(t, a);
			for (let j = 0; j <= sides; j++) {
				const w = j / sides * Math.PI * 2; q.copy(a).multiplyScalar(Math.cos(w)).addScaledVector(b, Math.sin(w));
				this.p.push(path[k].x + q.x * radii[k], path[k].y + q.y * radii[k], path[k].z + q.z * radii[k]); this.n.push(q.x, q.y, q.z); this.u.push(j / sides * Math.max(1, Math.round(radii[0] * 14)), path[k].y * .9); this.s.push(0);
			}
		}
		for (let k = 0; k < path.length - 1; k++) for (let j = 0; j < sides; j++) { const r = o + k * (sides + 1) + j, r2 = r + sides + 1; this.i.push(r, r2, r + 1, r + 1, r2, r2 + 1); }
	}
	card(c, normal, size, spin, shade, bend, centre) { // a square leaf card, normals bent towards "outward from the centre"
		const n = normal.clone().normalize(), a = new THREE.Vector3().crossVectors(Math.abs(n.y) > .9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), n).normalize(), b = new THREE.Vector3().crossVectors(n, a);
		const ca = Math.cos(spin), sa = Math.sin(spin), A = a.clone().multiplyScalar(ca).addScaledVector(b, sa).multiplyScalar(size / 2), B = b.clone().multiplyScalar(ca).addScaledVector(a, -sa).multiplyScalar(size / 2), o = this.count;
		for (const [x, y, u, v] of [[-1, -1, 0, 0], [1, -1, 1, 0], [-1, 1, 0, 1], [1, 1, 1, 1]]) {
			const p = c.clone().addScaledVector(A, x).addScaledVector(B, y), out = p.clone().sub(centre).normalize().lerp(n, 1 - bend).normalize();
			this.p.push(p.x, p.y, p.z); this.n.push(out.x, out.y, out.z); this.u.push(u, v); this.s.push(shade);
		}
		this.i.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
	}
	build() {
		const g = new THREE.BufferGeometry();
		g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('aShade', new THREE.Float32BufferAttribute(this.s, 1));
		g.setIndex(this.i); g.computeBoundingSphere(); g.computeBoundingBox(); return g;
	}
}
// a gently curving limb from p in direction d
function limb(p, d, len, r0, r1, steps, rnd, droop = 0) {
	const pts = [], rad = [], dir = d.clone().normalize(), at = p.clone();
	for (let k = 0; k <= steps; k++) {
		pts.push(at.clone()); rad.push(r0 + (r1 - r0) * k / steps);
		dir.x += (rnd() - .5) * .25; dir.z += (rnd() - .5) * .25; dir.y += (rnd() - .5) * .15 - droop; dir.normalize(); at.addScaledVector(dir, len / steps);
	}
	return { pts, rad, end: at.clone(), dir };
}

// a broad-leaved street tree: about the size of models.js treeGeo (trunk 2.6 m, crown round 3.7 m up)
export function broadleaf(seed = 7, lite = false) { // lite: the same tree for further away, with fewer pieces
	const rnd = rng(seed), wood = new Grow(), leaf = new Grow(), C = new THREE.Vector3(0, 3.9, 0), R = 2.5, tips = [];
	const trunk = limb(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(.04, 1, .02), 3.0, .21, .13, 7, rnd);
	trunk.rad[0] *= 1.45; trunk.rad[1] *= 1.12; wood.tube(trunk.pts, trunk.rad, lite ? 6 : 9); // a flared foot
	const lead = limb(trunk.end, new THREE.Vector3(0, 1, 0), 1.5, .13, .05, 4, rnd); wood.tube(lead.pts, lead.rad, 7); tips.push(lead.end);
	const N = 6;
	for (let i = 0; i < N; i++) {
		const az = i / N * Math.PI * 2 + rnd() * .6, el = .55 + rnd() * .5, from = trunk.pts[4 + (i % 3)].clone();
		const d = new THREE.Vector3(Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el));
		const bough = limb(from, d, 1.7 + rnd() * .7, .09, .035, 5, rnd); wood.tube(bough.pts, bough.rad, lite ? 4 : 6); tips.push(bough.end);
		for (let k = 0; k < 3; k++) {
			const at = bough.pts[2 + k], dd = bough.dir.clone().add(new THREE.Vector3(rnd() - .5, rnd() * .6, rnd() - .5).multiplyScalar(1.4));
			const twig = limb(at, dd, .8 + rnd() * .6, .035, .012, 3, rnd); if (!lite) wood.tube(twig.pts, twig.rad, 4); tips.push(twig.end, twig.pts[2]); // far away twigs are thinner than a pixel
		}
	}
	// leaf clusters at the twigs; a few deeper ones fill the crown
	for (const t of tips) for (let k = 0; k < (lite ? 2 : 5); k++) {
		const c = t.clone().add(new THREE.Vector3(rnd() - .5, rnd() - .4, rnd() - .5).multiplyScalar(1.0)), out = c.clone().sub(C);
		const deep = 1 - Math.min(1, out.length() / R), low = Math.max(0, (C.y - c.y) / R);
		leaf.card(c, out.clone().normalize().add(new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(1.3)), (.95 + rnd() * .6) * (lite ? 1.5 : 1), rnd() * 6.3, Math.min(1, deep * 1.1 + low * .35), .65, C);
	}
	for (let k = 0; k < (lite ? 8 : 18); k++) { const c = C.clone().add(new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).multiplyScalar(2.2)); leaf.card(c, new THREE.Vector3(rnd() - .5, rnd() - .5, rnd() - .5), 1.2 + rnd() * .5, rnd() * 6.3, .9, .4, C); }
	const fill = new THREE.IcosahedronGeometry(1.05, 1); fill.scale(1.1, .8, 1.1); fill.translate(C.x, C.y, C.z); const P = fill.attributes.position; for (let i = 0; i < P.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(P, i).sub(C); v.multiplyScalar(.8 + .35 * Math.sin(v.x * 4.1 + v.y * 3.3) * Math.cos(v.z * 3.7)); P.setXYZ(i, v.x + C.x, v.y + C.y, v.z + C.z); } fill.computeVertexNormals(); fill.setAttribute('aShade', new THREE.Float32BufferAttribute(new Float32Array(P.count).fill(1), 1));
	return { bark: wood.build(), leaves: leaf.build(), leafBlob: fill };
}

// a conifer: whorls of drooping boughs, each carrying sprays of needles (about the size of models.js pineGeo, 7 m)
export function conifer(seed = 11, lite = false) {
	const rnd = rng(seed), wood = new Grow(), leaf = new Grow(), fill = new Grow(), C = new THREE.Vector3(0, 3.8, 0);
	const trunk = limb(new THREE.Vector3(0, -.05, 0), new THREE.Vector3(0, 1, 0), 7.2, .22, .03, 9, () => .5 + (rnd() - .5) * .2); trunk.rad[0] *= 1.35; wood.tube(trunk.pts, trunk.rad, 8);
	for (let w = 0; w < 9; w++) {
		const y = 1.3 + w * .65, top = (y - 1.3) / 6, reach = .45 + 2.0 * (1 - top), n = 6 + (w % 2);
		for (let i = 0; i < n; i++) {
			const az = i / n * Math.PI * 2 + w * .7 + rnd() * .4, d = new THREE.Vector3(Math.cos(az), .05 + rnd() * .1, Math.sin(az));
			const b = limb(new THREE.Vector3(0, y, 0), d, reach, .05 * (1 - top * .6), .01, 3, rnd, .06); if (!lite) wood.tube(b.pts.slice(0, 3), b.rad.slice(0, 3), 3); // the thin end is hidden under the needles
			for (let k = lite ? 2 : 1; k <= 3; k++) { // sprays lie flat along the bough and hang a little at the tip
				const t = b.pts[k], dir = b.pts[Math.min(k + 1, 3)].clone().sub(b.pts[k - 1]).setY(0).normalize(), a = .75 + rnd() * .35; // the spray hangs: its face tips outwards and down
				const out = t.clone().sub(new THREE.Vector3(0, t.y, 0)), deep = 1 - Math.min(1, out.length() / (reach + .2)), sh = Math.min(1, deep * .8 + .15), size = (.95 + .6 * (1 - top)) * (1 + rnd() * .3) * (lite && k === 2 ? 1.5 : 1), mid = t.clone().addScaledVector(dir, .15).add(new THREE.Vector3(0, -.12, 0)), C2 = new THREE.Vector3(0, t.y - .6, 0);
				leaf.card(mid, new THREE.Vector3(0, Math.cos(a), 0).addScaledVector(dir, Math.sin(a)), size, rnd() * .5, sh, .5, C2);
				if (!lite || k === 3) leaf.card(mid, new THREE.Vector3(-dir.z, (rnd() - .5) * .3, dir.x), size * .85, rnd() * .6, sh, .5, C2); // and one on edge, so it has body from the side
			}
		}
	}
	// a dark core so the sky does not show through the middle
	for (let w = 0; w < 4; w++) { const y = 1.6 + w * 1.4, r = .6 * (1 - w / 4.4); const g = limb(new THREE.Vector3(0, y, 0), new THREE.Vector3(0, 1, 0), 1.4, r, r * .55, 2, () => .5); fill.tube(g.pts, g.rad, 7); }
	const f = fill.build(); f.attributes.aShade.array.fill(1);
	return { bark: wood.build(), leaves: leaf.build(), pineNeedle: f };
}

// ---------------------------------------------------------------- leaf pictures
function draw(S, fn) { const c = document.createElement('canvas'); c.width = c.height = S; fn(c.getContext('2d'), S); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
export function leafPicture() { // a spray of pointed leaves on thin stalks, each lit from one side with a pale midrib
	return draw(512, (g, S) => {
		const rnd = rng(271); g.clearRect(0, 0, S, S); g.lineCap = 'round';
		for (let i = 0; i < 95; i++) {
			const r = Math.sqrt(rnd()) * S * .42, a = rnd() * Math.PI * 2, x = S / 2 + Math.cos(a) * r, y = S / 2 + Math.sin(a) * r * .95, l = 26 + rnd() * 20, w = l * (.36 + rnd() * .1), rot = a + (rnd() - .5) * 1.2;
			const hue = 82 + rnd() * 28 - (rnd() < .08 ? 30 : 0), sat = 38 + rnd() * 22, lit = 20 + rnd() * 16;
			g.save(); g.translate(x, y); g.rotate(rot);
			g.strokeStyle = `hsl(${hue},${sat}%,${lit - 6}%)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-l * .9, 0); g.lineTo(-l * .45, 0); g.stroke(); // stalk
			const grd = g.createLinearGradient(0, -w, 0, w); grd.addColorStop(0, `hsl(${hue},${sat}%,${lit + 10}%)`); grd.addColorStop(.5, `hsl(${hue},${sat}%,${lit + 3}%)`); grd.addColorStop(1, `hsl(${hue},${sat}%,${lit - 7}%)`);
			g.fillStyle = grd; g.beginPath(); g.moveTo(-l * .48, 0); g.bezierCurveTo(-l * .25, -w, l * .3, -w * .8, l * .55, 0); g.bezierCurveTo(l * .3, w * .8, -l * .25, w, -l * .48, 0); g.fill();
			g.strokeStyle = `hsla(${hue},${sat - 10}%,${lit + 22}%,.55)`; g.lineWidth = 1; g.beginPath(); g.moveTo(-l * .46, 0); g.lineTo(l * .5, 0); g.stroke(); // midrib
			g.strokeStyle = `hsla(${hue},${sat}%,${lit - 10}%,.35)`; g.lineWidth = .7; for (let v = -2; v <= 2; v++) { if (!v) continue; g.beginPath(); g.moveTo(v * l * .12, 0); g.lineTo(v * l * .12 + l * .14, Math.sign(v) * w * .55); g.moveTo(v * l * .12, 0); g.lineTo(v * l * .12 + l * .14, -Math.sign(v) * w * .55); g.stroke(); }
			g.restore();
		}
	});
}
export function needlePicture() { // a twig with fine needles on both sides, darker blue-green
	return draw(512, (g, S) => {
		const rnd = rng(613); g.clearRect(0, 0, S, S); g.lineCap = 'round';
		for (let s = 0; s < 7; s++) {
			const y0 = S * (.18 + s * .11) + (rnd() - .5) * 20, x0 = S * .08 + rnd() * 30, len = S * (.72 + rnd() * .15), sag = 18 + rnd() * 20;
			const at = t => [x0 + len * t, y0 + sag * t * t], tw = `hsl(${30 + rnd() * 10},30%,${20 + rnd() * 8}%)`;
			g.strokeStyle = tw; g.lineWidth = 2.2; g.beginPath(); g.moveTo(...at(0)); for (let t = .05; t <= 1; t += .05) g.lineTo(...at(t)); g.stroke();
			for (let k = 0; k < 190; k++) {
				const t = rnd(), [x, y] = at(t), side = k % 2 ? 1 : -1, nl = (14 + rnd() * 10) * (1 - t * .45), ang = side * (.9 + rnd() * .5) + .25;
				g.strokeStyle = `hsl(${128 + rnd() * 30},${30 + rnd() * 20}%,${14 + rnd() * 16}%)`; g.lineWidth = 2 + rnd() * 1.2;
				g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * nl * .5 + nl * .25, y + Math.sin(ang) * nl); g.stroke();
			}
		}
	});
}

// swap the town's trees for these while ultra is on; returns a function that puts everything back
export function plant(world) {
	const back = [], kinds = { tree: broadleaf(), pine: conifer() }, lite = { tree: broadleaf(7, true), pine: conifer(11, true) }, pics = { tree: leafPicture(), pine: needlePicture() };
	for (const k in kinds) for (const im of world.instanced[k] || []) {
		const part = im.userData.part; if (!kinds[k][part]) continue;
		back.push([im, im.geometry], [im.userData, im.userData.lod, 'lod']); im.geometry = kinds[k][part]; im.computeBoundingSphere();
		im.userData.lod = { near: kinds[k][part], far: lite[k][part], at: 40 }; // blocks further off get the lighter tree (main.js cullChunks)
		if (part === 'leaves' && im.material.map !== pics[k]) { back.push([im.material, im.material.map, 'map']); im.material.map = pics[k]; }
	}
	return () => {
		for (const [o, v, key] of back.reverse()) { if (key) o[key] = v; else { o.geometry = v; o.computeBoundingSphere(); } }
		for (const set of [kinds, lite]) for (const k in set) for (const p in set[k]) set[k][p].dispose(); for (const k in pics) pics[k].dispose();
	};
}
