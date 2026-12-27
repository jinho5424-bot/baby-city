// Skips what is completely hidden behind buildings. The solid boxes of the nearest buildings are drawn into a small
// depth picture on the processor (a pixel counts only when a building covers all of it), then the box around each
// thing is looked up in it. When in doubt the thing is drawn, so nothing visible ever disappears.
// Hidden things still cast shadows: they are only left out while three.js collects what the camera sees.
import * as THREE from 'three';

const W = 256, H = 144, MAX = 90;
const EDGES = [0, 1, 1, 3, 3, 2, 2, 0, 4, 5, 5, 7, 7, 6, 6, 4, 0, 4, 1, 5, 2, 6, 3, 7];
const buf = new Float32Array(W * H), M = new THREE.Matrix4();
const cx = new Float64Array(8), cy = new Float64Array(8), cw = new Float64Array(8);
const px = new Float64Array(20), py = new Float64Array(20), order = new Int32Array(20), hull = new Int32Array(24);

// corners of a world box as (x*w, y*w, w) in picture coordinates
function project(e, x0, y0, z0, x1, y1, z1) {
	for (let i = 0; i < 8; i++) {
		const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0;
		const w = e[3] * x + e[7] * y + e[11] * z + e[15];
		cw[i] = w;
		cx[i] = ((e[0] * x + e[4] * y + e[8] * z + e[12]) * .5 + w * .5) * W;
		cy[i] = ((e[1] * x + e[5] * y + e[9] * z + e[13]) * .5 + w * .5) * H;
	}
}
function fillHull(n, far) {
	for (let i = 0; i < n; i++) order[i] = i;
	const o = order.subarray(0, n).sort((a, b) => px[a] - px[b] || py[a] - py[b]);
	const turn = (a, b, c) => (px[b] - px[a]) * (py[c] - py[a]) - (py[b] - py[a]) * (px[c] - px[a]);
	let k = 0;
	for (let i = 0; i < n; i++) { while (k >= 2 && turn(hull[k - 2], hull[k - 1], o[i]) <= 0) k--; hull[k++] = o[i]; }
	const low = k + 1;
	for (let i = n - 2; i >= 0; i--) { while (k >= low && turn(hull[k - 2], hull[k - 1], o[i]) <= 0) k--; hull[k++] = o[i]; }
	if (k < 4) return; // hull[k - 1] repeats the first point
	let top = -Infinity, bottom = Infinity;
	for (let i = 0; i < k - 1; i++) { const y = py[hull[i]]; if (y > top) top = y; if (y < bottom) bottom = y; }
	const r0 = Math.max(0, Math.ceil(bottom)), r1 = Math.min(H, Math.floor(top));
	for (let r = r0; r < r1; r++) {
		// the part of the row covered at both its lower and upper edge; a convex shape covers everything between
		let l = -Infinity, h = Infinity;
		for (let s = 0; s < 2; s++) {
			const y = r + s; let a = Infinity, b = -Infinity;
			for (let i = 0; i < k - 1; i++) {
				const p = hull[i], q = hull[i + 1], yp = py[p], yq = py[q];
				if ((yp < y && yq < y) || (yp > y && yq > y)) continue;
				if (yp === yq) { a = Math.min(a, px[p], px[q]); b = Math.max(b, px[p], px[q]); continue; }
				const x = px[p] + (px[q] - px[p]) * (y - yp) / (yq - yp);
				if (x < a) a = x; if (x > b) b = x;
			}
			if (a > l) l = a; if (b < h) h = b;
		}
		const c0 = Math.max(0, Math.ceil(l)), c1 = Math.min(W, Math.floor(h)), row = r * W;
		for (let c = c0; c < c1; c++) if (far < buf[row + c]) buf[row + c] = far;
	}
}
// true when every pixel the box may touch is covered by something nearer
function covered(e, b) {
	project(e, b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z);
	let near = Infinity, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
	for (let i = 0; i < 8; i++) {
		const w = cw[i]; if (w < .2) return false;
		if (w < near) near = w;
		const x = cx[i] / w, y = cy[i] / w;
		if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
	}
	const c0 = Math.max(0, Math.floor(x0)), c1 = Math.min(W, Math.ceil(x1)), r0 = Math.max(0, Math.floor(y0)), r1 = Math.min(H, Math.ceil(y1));
	if (c0 >= c1 || r0 >= r1) return false; // outside the picture: three.js skips it by itself
	for (let r = r1 - 1; r >= r0; r--) for (let i = r * W + c0, z = r * W + c1; i < z; i++) if (buf[i] >= near) return false;
	return true;
}

export function createOcclusion(renderer, boxes) {
	let turn = 0;
	const hidden = [], tmp = new THREE.Box3(), pick = [];
	// three.js calls this right after it has collected what the camera sees and before it draws shadows
	const shadows = renderer.shadowMap, draw = shadows.render;
	const show = () => { for (const o of hidden) o.visible = true; hidden.length = 0; };
	shadows.render = function (...a) { show(); return draw.apply(this, a); };
	const boxOf = o => {
		let b = o.userData.occBox;
		if (b === undefined) {
			o.updateWorldMatrix(true, false);
			const g = o.isInstancedMesh ? o : o.geometry;
			if (!g?.computeBoundingBox) b = null;
			else { if (!g.boundingBox) g.computeBoundingBox(); b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); if (b.isEmpty()) b = null; }
			o.userData.occBox = b;
		}
		return b;
	};
	return {
		on: true, show, count: 0, boxOf,
		// fixed: things that never move; moving: calls test(object, x, y, z, radius) for each one
		// reach: how far from the camera a 120 m piece of the city is still drawn; a wall that is not drawn hides nothing
		update(camera, fixed, moving, reach) {
			show(); this.count = 0;
			if (!this.on) return;
			camera.updateMatrixWorld();
			const e = M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, c = camera.position;
			pick.length = 0;
			for (const b of boxes) {
				if (b.off || b.open) continue; // in ruins it hides nothing; through an open door one looks into it (doors.js)
				b.cx ??= Math.floor((b.x0 + b.x1) / 240) * 120 + 60; b.cz ??= Math.floor((b.z0 + b.z1) / 240) * 120 + 60;
				if (Math.hypot(b.cx - c.x, b.cz - c.z) > reach) continue;
				const dx = Math.max(b.x0 - c.x, 0, c.x - b.x1), dz = Math.max(b.z0 - c.z, 0, c.z - b.z1), d = dx * dx + dz * dz;
				if (d < .25 && c.y < b.y1 + .5) continue; // inside or touching it
				b.rank = d / ((b.x1 - b.x0 + b.z1 - b.z0) * (b.y1 - b.y0)); pick.push(b);
			}
			pick.sort((a, b) => a.rank - b.rank);
			buf.fill(Infinity);
			for (let i = 0, used = 0; i < pick.length && used < MAX; i++) {
				const b = pick[i]; project(e, b.x0, b.y0, b.z0, b.x1, b.y1, b.z1);
				let n = 0, far = 0;
				for (let k = 0; k < 8; k++) { if (cw[k] > far) far = cw[k]; if (cw[k] >= .1) { px[n] = cx[k] / cw[k]; py[n++] = cy[k] / cw[k]; } }
				if (!n) continue;
				if (n < 8) for (let k = 0; k < 24; k += 2) { // cut off what is behind the camera
					const p = EDGES[k], q = EDGES[k + 1]; if ((cw[p] >= .1) === (cw[q] >= .1)) continue;
					const t = (.1 - cw[p]) / (cw[q] - cw[p]);
					px[n] = (cx[p] + (cx[q] - cx[p]) * t) / .1; py[n++] = (cy[p] + (cy[q] - cy[p]) * t) / .1;
				}
				fillHull(n, far); used++;
			}
			turn++;
			const hide = o => { o.visible = false; hidden.push(o); this.count++; };
			// hidden things are checked again every frame; things in plain view only every fourth, a quarter of them at a time
			for (let i = 0; i < fixed.length; i++) {
				const o = fixed[i]; if (!o.visible) continue;
				const u = o.userData; if (!u.occ && (i + turn) % 4) continue;
				const b = boxOf(o); if (u.occ = !!b && covered(e, b)) hide(o);
			}
			moving?.((o, x, y, z, r) => { if (!o.visible) return; tmp.min.set(x - r, y - r, z - r); tmp.max.set(x + r, y + r, z + r); if (covered(e, tmp)) hide(o); });
		},
	};
}
