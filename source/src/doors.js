// Walking into a building without a break. The room (buildings.js) is put up in small steps while the player comes near and stands
// in its building, turned the way the street door faces. The door of the city model makes way for one that swings, the closed box of
// the building for the walls and the furniture of the room. Once the player and the camera are inside and the door has shut behind
// them, the room, the player and the camera are moved together to where rooms normally stand (CX): nothing changes on the screen,
// and from there everything works as in any other room. Going out is the same the other way round.
// How one looks in: the room is drawn first, behind a mask with a hole the size of the door; then the hole is sealed in the depth
// buffer, so the wall of the city model behind it stays away while whatever stands in front of the door covers it as usual.
import * as THREE from 'three';
import { world, groundY, solidsNear } from './world.js';
import { CX } from './home.js';
import { mat } from './roomkit.js';
import { DOOR } from './bankfront.js';
import { indoor, baseY } from './land.js';
import { prism } from './hitbox.js';
import { setDryRoom } from './snowcover.js';

const V3 = THREE.Vector3, NEAR = 7, FAR = 15, GAP = .4, OUT = .13; // metres: from here a room is built, kept; wall between street and room; how far the seal stands off the wall
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false }), depthNear = new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }), // ahead of the paving, whose layers are pulled towards the eye as well (regions.js)
	 shade = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide });
const undo = new THREE.MeshBasicMaterial({ colorWrite: false, depthFunc: THREE.AlwaysDepth }); undo.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z = gl_Position.w * .999999;'); }; // as if nothing had been drawn there
const quads = (list, m) => { // [corner, corner, corner, corner] each, seen from the side where they run anticlockwise
	const P = [], N = [], U = [], a = new V3(), b = new V3(); for (const q of list) { const [A, B, C, D] = q.map(v => new V3(...v)), n = a.subVectors(B, A).cross(b.subVectors(C, A)).normalize(); for (const v of [A, B, C, A, C, D]) { P.push(v.x, v.y, v.z); N.push(n.x, n.y, n.z); U.push(v.x + v.z, v.y + v.z); } }
	const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); return new THREE.Mesh(g, m);
};
const rect = (x0, y0, x1, y1, z) => [[x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z]]; // faces the street (-z)

export function createDoors(ctx, bldg, { home, openZone, letGo, mirror }) {
	const { scene, camera, game, npcs, renderer } = ctx, frames = new WeakMap(), parts = new WeakMap();
	let cur = null, tick = 0, allowed = 0, away = false;
	const of = b => b?.type === 'myhome' ? home : bldg; // who makes the room of this building: home.js or buildings.js, with the same handles
	const door = z => z?.of && (z.kind === 'home' || bldg.room?.n === 1) && frame(z.of); // the way out of the room one is in: its frame, or null

	// the crowns of street trees reach into the buildings: while a room stands there, what is inside the building is left out
	const cut = [0, 1, 2, 3, 4].map(() => new THREE.Plane(new V3(0, 1, 0), 1e6)); renderer.localClippingEnabled = true;
	for (const k in world.instanced) for (const im of world.instanced[k]) if (['tree', 'pine', 'bush'].includes(k) && !im.material.normalMap) { im.material.clippingPlanes = cut; im.material.clipIntersection = true; }
	const trim = c => { if (!c) { for (const q of cut) q.constant = 1e6; return; } if (c.b.seoul) { const { F, z } = c, X = z.look.w / 2 + GAP + Math.abs(z.ox || 0), a = F.x * F.c - F.z * F.s, b = F.x * F.s + F.z * F.c; [[F.c, 0, -F.s, -a - X], [-F.c, 0, F.s, a - X], [F.s, 0, F.c, -b - GAP * 2 - z.look.d], [-F.s, 0, -F.c, b], [0, 1, 0, -F.y - z.look.h - .1]].forEach(([x, y, z, k], i) => cut[i].set(m1.set(x, y, z), k)); return; } const { x0, x1, z0, z1 } = c.b; [[-1, 0, 0, x0], [1, 0, 0, -x1], [0, 0, -1, z0], [0, 0, 1, -z1], [0, 1, 0, -c.F.y - c.z.look.h - .1]].forEach(([x, y, z, k], i) => cut[i].set(m1.set(x, y, z), k)); }, m1 = new V3();

	// ------------------------------------------------ where a room would stand
	function seoulFrame(b) { // a house of Seoul stands as the street runs, and its door is where the front looks onto it
		const [x, z] = b.at; if (world.damaged?.({ x0: x - 6, x1: x + 6, z0: z - 6, z1: z + 6 })) return null; if (frames.has(b)) return frames.get(b);
		const sol = solidsNear(x, z, 3).find(s => s.seoul === b.seoul), a = b.yaw + Math.PI, y = baseY(b.door.x - Math.sin(b.yaw) * .7, b.door.z - Math.cos(b.yaw) * .7); if (!sol) return null; // not put up yet: ask again
		let F = { x, z, y: y + .012, a, c: Math.cos(a), s: Math.sin(a), sol, shop: true, W: .9, H: 2.39, y0: .02, out: OUT + .02, w: .83, E: 0 };
		if (Math.abs(y - baseY(b.door.x, b.door.z)) > .3 || sol.h < y + 2.6 || solidsNear(x, z, 2).some(s => s !== sol && s.h > y + .5 && (s.seoul || s.x1 - s.x0 > .7 || s.z1 - s.z0 > .7) && corners(F, s).some(q => meets(q, [[-.6, -1.2], [.6, -1.2], [.6, -.02], [-.6, -.02]])))) F = null;
		frames.set(b, F); return F;
	}
	const corners = (F, s) => (s.parts || [{ p: [s.x0, s.z0, s.x1, s.z0, s.x1, s.z1, s.x0, s.z1] }]).map(k => { const q = []; for (let i = 0; i < k.p.length; i += 2) q.push(local(F, k.p[i], k.p[i + 1])); return q; });
	function others(c) { // other houses that reach into the room behind this door: they too make way while it stands open
		const { b, F, z } = c, X = z.look.w / 2 + Math.abs(z.ox || 0) + .3, D = GAP + z.look.d + .3, m = place(F, 0, D / 2); return solidsNear(m[0], m[1], Math.hypot(X, D / 2)).filter(s => s !== F.sol && s !== c.doorway?.gate && !c.doorway?.solids.includes(s) && !s.hall && s.h > F.y + .3 && corners(F, s).some(q => meets(q, [[-X, .02], [X, .02], [X, D], [-X, D]])));
	}
	const meets = (A, B) => { for (const P of [A, B]) for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], n = [b[1] - a[1], a[0] - b[0]], r = Q => Q.map(v => v[0] * n[0] + v[1] * n[1]), p = r(A), q = r(B); if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return false; } return true; }; // two convex outlines
	function frame(b) { // null: this building's room does not fit into it
		if (b.seoul) return seoulFrame(b);
		if (world.damaged?.(b)) return null; // holes or rubble: it is mended first (ruin.js)
		if (frames.has(b)) return frames.get(b); let F = null;
		const along = b.front < 2, W = along ? b.x1 - b.x0 : b.z1 - b.z0, D = along ? b.z1 - b.z0 : b.x1 - b.x0, n = [Math.sin(b.yaw), Math.cos(b.yaw)];
		const x = b.front === 2 ? b.x1 : b.front === 3 ? b.x0 : (b.x0 + b.x1) / 2, z = b.front === 0 ? b.z1 : b.front === 1 ? b.z0 : (b.z0 + b.z1) / 2;
		const sol = solidsNear((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, 1).find(s => Math.abs(s.x0 - b.x0) + Math.abs(s.x1 - b.x1) + Math.abs(s.z0 - b.z0) + Math.abs(s.z1 - b.z1) < .2);
		const E = b.deep || 0; // a tower stands in front: so far from its door to the wall
		if (sol && W >= 7.8 && D >= 6.7 && Math.hypot(b.door.x - x - n[0] * (1.3 + E), b.door.z - z - n[1] * (1.3 + E)) < .3) { const a = b.yaw + Math.PI, wall = (b.grand || E) && solidsNear(x + n[0] * E / 2, z + n[1] * E / 2, 2).find(s => s !== sol && (E ? s.h > 9 : s.kind === 'wall') && s.x0 < x + .5 && s.x1 > x - .5 && s.z0 < z + n[1] * E / 2 + .5 && s.z1 > z + n[1] * E / 2 - .5); F = { x, z, y: groundY(b.door.x, b.door.z) + .012, a, c: Math.cos(a), s: Math.sin(a), sol, shop: !!b.sign, W: b.sign ? .9 : .8, H: b.sign ? 2.39 : 2.43, y0: b.sign ? .02 : .13, out: OUT + E, w: .83, E }; if (E) F.wall = wall; else if (wall) Object.assign(F, { wall, bank: true, W: 1.27, H: DOOR.h, out: .62, w: 1.2 }); // a bank has a stone wall and a pair of bronze doors in front (bankfront.js)
			 if (solidsNear(x, z, 2).some(s => { if (s === sol || s === wall || b.also?.includes(s) || s.h < .6) return false; const p = local(F, s.x0, s.z0), q = local(F, s.x1, s.z1); return Math.min(p[0], q[0]) < .7 && Math.max(p[0], q[0]) > -.7 && Math.min(p[1], q[1]) < 0 && Math.max(p[1], q[1]) > -1.2; })) F = null; }
		frames.set(b, F); return F;
	}
	const local = (F, x, z) => [(x - F.x) * F.c - (z - F.z) * F.s, (x - F.x) * F.s + (z - F.z) * F.c]; // [to the side, how far in from the street wall]
	const place = (F, x, z) => [F.x + x * F.c + z * F.s, F.z - x * F.s + z * F.c];

	// ------------------------------------------------ the parts of the city model that give way: the leaf of the door, and what runs through the building at floor height
	function* findParts(b, F, h) {
		if (parts.has(b)) return parts.get(b); const out = [], M = world.materials, top = F.y + h + .15;
		for (const o of scene.children) {
			if (!o.userData.static || !o.isMesh || o.isInstancedMesh || !([M.leaf, M.metal, M.concrete].includes(o.material) || F.bank && o.material === M.dark)) continue;
			const c = o.userData.chunk; if (!c || Math.abs(c.x - F.x) > 90 || Math.abs(c.z - F.z) > 90) continue;
			const P = o.geometry.attributes.position.array, L = [];
			for (let i = 0; i < P.length; i += 9) {
				if (Math.abs(P[i] - F.x) > 30 || Math.abs(P[i + 2] - F.z) > 30 || P[i + 1] > top + 1) continue;
				let door = true, inside = true, flat = true;
				for (let k = 0; k < 9 && (door || inside); k += 3) {
					const x = P[i + k], y = P[i + k + 1], z = P[i + k + 2];
					if (door) { const [u, v_] = local(F, x, z), v = v_ + F.E; if (F.bank ? Math.abs(u) > (o.material === M.metal ? 1.235 : 1.28) || y < F.y - .1 || y > F.y + F.H + .02 || v < -.66 || v > -.3 : Math.abs(u) > (F.shop ? .965 : .806) || y < F.y - .1 || y > F.y + (F.shop ? 2.47 : 2.44) || v < -.35 || v > .1) door = false; }
					if (inside && (x < b.x0 - .12 || x > b.x1 + .12 || z < b.z0 - .12 || z > b.z1 + .12 || y > top || Math.abs(y - P[i + 1]) > .001)) inside = false;
				}
				if (door) L.push(i, 1); else if (inside && flat) L.push(i, 0);
			}
			if (L.length) { const was = new Float32Array(L.length / 2 * 9); for (let k = 0; k < L.length; k += 2) was.set(P.subarray(L[k], L[k] + 9), k / 2 * 9); out.push({ o, L, was }); }
			yield;
		}
		parts.set(b, out); return out;
	}
	function swap(list, away) { // folds the triangles to nothing, or puts them back
		for (const { o, L, was } of list) {
			const A = o.geometry.attributes.position, P = A.array; let from = -1, to = -1; // ranges already waiting are kept: ruin.js may have changed the same mesh
			for (let k = 0; k < L.length; k += 2) { const i = L[k]; for (let q = 0; q < 9; q++) P[i + q] = away ? was[k / 2 * 9 + q % 3] : was[k / 2 * 9 + q]; if (i !== to) { if (from >= 0) A.addUpdateRange(from, to - from); from = i; } to = i + 9; }
			if (from >= 0) A.addUpdateRange(from, to - from); A.needsUpdate = true;
		}
	}
	// ------------------------------------------------ the front: mask, seal, the depth of the wall, the leaves
	function front(b, F, z, list) {
		const g = new THREE.Group(), { w, d, h } = z.look, { W, H, y0 } = F, own = []; g.position.set(F.x, F.y, F.z); g.rotation.y = F.a; g.userData.indoor = true;
		const add = (o, order) => { const q = new THREE.Group(); q.renderOrder = order; q.add(o); g.add(q); own.push(o.geometry); return o; }, ox = z.ox || 0, XL = -w / 2 - GAP - ox, XR = w / 2 + GAP - ox, I = F.E ? z.look.door[0] : W, J = F.E ? z.look.door[1] : H; // I, J: the hole in the wall of the building itself
		const A = b.seoul ? 30 : 0, B = b.seoul ? 4 : 0; add(quads([rect(XL - A, -.1 - B, -I, h + .3 + B, .06), rect(I, -.1 - B, XR + A, h + .3 + B, .06), rect(-I, J, I, h + .3 + B, .06), rect(-I, -.1 - B, I, 0, .06)], depthOnly), -3);
		if (b.seoul) add(quads([rect(XL - A, -.1 - B, XR + A, h + .3 + B, .06)], undo), -1.5); // the wall of a house in Seoul may end before the room does: beside it the street goes on
		const soil = [], high = (u, v) => b.seoul ? baseY(...place(F, u, v)) - F.y : 0; { // over the ground that runs on under the house, piece by piece as high as it is there
			const U = b.seoul ? [XL, (XL - 1.1) / 2, -1.1, 0, 1.1, (XR + 1.1) / 2, XR] : [XL, XR], V = b.seoul ? [.02, .7, 1.6, 3, 5, 7.5, 10, 14].filter(v => v < GAP + d - .5).concat(GAP + d) : [.02, GAP + d];
			for (let i = 1; i < U.length; i++) for (let k = 1; k < V.length; k++) { const at = (u, v) => [u, .09 + Math.max(0, high(u, v)), v], q = [at(U[i - 1], V[k - 1]), at(U[i - 1], V[k]), at(U[i], V[k]), at(U[i], V[k - 1])]; if (q.some(p => p[1] > 1.3)) return null; soil.push([q[0], q[1], q[2], q[0]], [q[0], q[2], q[3], q[0]]); } }
		const seal = add(quads([rect(-W, y0, W, H, -F.out)], depthOnly), -1);
		if (F.E) add(quads([rect(-1.75, 0, 1.75, 3.4, -.14)], depthOnly), -1); // the wall of the nave, for whoever stands in the tower
		const slabs = add(quads([...soil, [[XL, h - .03, .02], [XR, h - .03, .02], [XR, h - .03, GAP + d], [XL, h - .03, GAP + d]], ...F.E ? [[[-1.75, .09, .1 - F.E], [-1.75, .09, .02], [1.75, .09, .02], [1.75, .09, .1 - F.E]]] : []], depthOnly), b.seoul ? -1.7 : -1); // the lawn of the lot runs on under the house, the slab of the roof hangs in at the top
		// what one walks through: from the size of the door outside to that of the opening in the room
		const m = new THREE.MeshStandardMaterial({ color: F.shop ? 0xb9bcbe : 0xd6d2c8, roughness: .7 }), fm = new THREE.MeshStandardMaterial({ color: 0x77736c, roughness: .6 }), R = F.E ? .835 : z.look.door[0] + .005, T = F.E ? 2.325 : z.look.door[1] + .005, a = -F.out, e = F.E ? .3 - F.E : GAP + .012, Q = W + .02, V = H + .01; own.push(m, fm);
		add(quads([[[-Q, 0, a], [-Q, V, a], [-R, T, e], [-R, 0, e]], [[Q, 0, a], [R, 0, e], [R, T, e], [Q, V, a]], [[-Q, V, a], [Q, V, a], [R, T, e], [-R, T, e]]], m), -2); add(quads([[[-Q, .002, a], [-R, .002, e], [R, .002, e], [Q, .002, a]]], fm), -2); m.side = fm.side = THREE.DoubleSide;
		// keeps the sun off the room, except through the door
		const z0 = .05, z1 = GAP + d + .1, S = quads([[[XL, 0, z0], [XL, h + .2, z0], [XL, h + .2, z1], [XL, 0, z1]], [[XR, 0, z0], [XR, 0, z1], [XR, h + .2, z1], [XR, h + .2, z0]], [[XL, 0, z1], [XL, h + .2, z1], [XR, h + .2, z1], [XR, 0, z1]], [[XL, h + .2, z0], [XR, h + .2, z0], [XR, h + .2, z1], [XL, h + .2, z1]], rect(XL, 0, -I, h + .2, z0), rect(I, 0, XR, h + .2, z0), rect(-I, J, I, h + .2, z0)], shade); S.castShadow = true; add(S, 0);
		const leaves = [], M = world.materials;
		const leaf = (x, dir) => { const q = new THREE.Group(); q.renderOrder = -2; q.position.x = x; g.add(q); leaves.push([q, dir]); return q; };
		const piece = (to, geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; to.add(o); own.push(geo); };
		if (F.bank) for (const s of [-1, 1]) { // the bronze leaves of the bank, each on its own side
			const q = leaf(s * 1.22, s); q.position.z = -.42; for (const p of list) if (p.o.material === M.metal) lift(p, q, s * 1.22, -.42, u => u * s > 0);
		} else if (F.shop) for (const s of [-1, 1]) { // a glass leaf in a metal frame, like the one the city model has
			const q = leaf(s * W, s), P = [], bar = (x, y, bw, bh, t = .05, zz = 0) => { const k = new THREE.BoxGeometry(bw, bh, t); k.translate(-s * x, y, -.09 + zz); P.push(k.toNonIndexed()); };
			bar(W / 2, H - .04, W - .01, .07); bar(W / 2, .12, W - .01, .2); bar(.03, H / 2 + .01, .05, H - .03); bar(W - .032, H / 2 + .01, .05, H - .03); bar(W - .13, 1.15, .035, .7, .05, -.05); bar(W - .13, 1.15, .035, .7, .05, .05);
			const n = P.reduce((t, k) => t + k.attributes.position.count, 0), G = new THREE.BufferGeometry(); for (const [k, c] of [['position', 3], ['normal', 3], ['uv', 2]]) { const A = new Float32Array(n * c); let at = 0; for (const p of P) { A.set(p.attributes[k].array, at); at += p.attributes[k].array.length; } G.setAttribute(k, new THREE.BufferAttribute(A, c)); }
			const C = new Float32Array(n * 3); for (let i = 0; i < n; i++) new THREE.Color(0xd8dadc).toArray(C, i * 3); G.setAttribute('color', new THREE.BufferAttribute(C, 3)); piece(q, G, M.metal);
			const pane = new THREE.PlaneGeometry(W - .08, H - .28); pane.translate(-s * W / 2, (H + .2) / 2, -.09); const po = new THREE.Mesh(pane, mat.glass()); q.add(po); own.push(pane);
		} else { // the leaf of the city model itself, on its hinges
			const q = leaf(W, 1); q.position.z = -F.E; for (const p of list) lift(p, q, W, -F.E);
			if (!q.children.length) return null;
		}
		return { g, leaves, own, seal, slabs };
		function lift({ o, L, was }, q, hx, hz, mine) { // the pieces of the door, taken out of the city model
				const A = o.geometry.attributes, I = []; for (let k = 0; k < L.length; k += 2) if (L[k + 1] && (!mine || mine(local(F, was[k / 2 * 9], was[k / 2 * 9 + 2])[0]))) I.push(k / 2); if (!I.length) return;
				const G = new THREE.BufferGeometry(), n = I.length * 3, P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3), U = new Float32Array(n * 2); let v = 0;
				for (const k of I) for (let j = 0; j < 3; j++, v++) { const i = L[k * 2] / 3 + j, [x, zz] = local(F, was[k * 9 + j * 3], was[k * 9 + j * 3 + 2]), nx = A.normal.getX(i), nz = A.normal.getZ(i); P.set([x - hx, was[k * 9 + j * 3 + 1] - F.y, zz - hz], v * 3); N.set([nx * F.c - nz * F.s, A.normal.getY(i), nx * F.s + nz * F.c], v * 3); C.set([A.color.getX(i), A.color.getY(i), A.color.getZ(i)], v * 3); U.set([A.uv.getX(i), A.uv.getY(i)], v * 2); }
				for (const [k, a, c] of [['position', P, 3], ['normal', N, 3], ['color', C, 3], ['uv', U, 2]]) G.setAttribute(k, new THREE.BufferAttribute(a, c)); piece(q, G, o.material);
		}
	}
	const turn = (c, k) => { const e = k * k * (3 - 2 * k) * (c.F.bank ? 1.52 : 1.72); for (const [q, dir] of c.front.leaves) q.rotation.y = dir * e; };
	// the light of the room on its own surfaces, while the city has another one
	function dress(c, on) {
		if (!on) { for (const [m, k] of c.lit) { m.envMap = null; m.envMapIntensity = k; m.envMapRotation.y = 0; if (m.userData.at) m.userData.at.makeTranslation(-CX, 0, 0); } c.lit = null; c.glow = 1; return; }
		if (c.lit) return; c.lit = []; c.glow = 1; const seen = new Set(), inv = new THREE.Matrix4();
		const go = o => { if (o === of(c.b).room?.crowd) return; for (const m of o.material ? [].concat(o.material) : []) if (!seen.has(m) && m.isMeshStandardMaterial && !m.envMap) { seen.add(m); c.lit.push([m, m.envMapIntensity]); m.envMap = c.z.mirror.texture; m.envMapIntensity = c.z.env * 1.25; if (m.userData.at) m.userData.at.copy(inv); else m.envMapRotation.y = c.F.a; } o.children.forEach(go); };
		c.z.group.updateMatrixWorld(true); inv.copy(c.z.group.matrixWorld).invert().premultiply(new THREE.Matrix4().makeTranslation(-CX, 0, 0)); go(c.z.group);
		for (const o of c.front.g.children) if (o.children[0]?.material?.isMeshStandardMaterial && o.renderOrder === -2) { const m = o.children[0].material; if (c.front.own.includes(m)) { m.envMap = c.z.mirror.texture; m.envMapIntensity = c.z.env * 1.1; m.envMapRotation.y = c.F.a; } }
	}
	// after dark the eye is set for the street and the lit room would be glaring
	function glow(c) { const e = Math.min(1.3, 1.05 / Math.max(.4, renderer.toneMappingExposure)); if (!c.lit || Math.abs(e - (c.glow || 1)) < .02) return; const k = e / (c.glow || 1); c.glow = e; for (const [m] of c.lit) m.envMapIntensity *= k; for (const m of c.front.own) if (m.isMeshStandardMaterial) m.envMapIntensity *= k; }
	const first = o => { if (o.isGroup) o.renderOrder = -2; o.children.forEach(first); };
	function stand(c) { // the room stands in its building
		const { z, F } = c, { d } = z.look, g = z.group, k = GAP + d / 2, [x, zz] = place(F, -CX - (z.ox || 0), k); g.position.set(x, F.y, zz); g.rotation.y = F.a; first(g); dress(c, true); ctx.cityView.turn.set(F.c, F.s);
		if (of(c.b).room?.shut) of(c.b).room.shut.visible = false; glow(c); trim(c); if (!g.parent) scene.add(g); if (!c.front.g.parent) scene.add(c.front.g);
	}
	function solids(c) { // walls and furniture where the closed box of the building was
		const { F, z, b } = c, { w, d, h } = z.look, L = [], put = b.seoul ? (x0, z0, x1, z1, H, kind) => { const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].flatMap(([u, v]) => place(F, u, v)); let a = 0; for (let i = 0; i < 8; i += 2) a += q[i] * q[(i + 3) % 8] - q[(i + 2) % 8] * q[i + 1]; const k = prism(a > 0 ? q : [q[6], q[7], q[4], q[5], q[2], q[3], q[0], q[1]], F.y - 1, F.y + H); L.push({ x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z1, h: F.y + H, kind, parts: [k] }); } : (x0, z0, x1, z1, H, kind) => { const p = place(F, x0, z0), q = place(F, x1, z1); L.push({ x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]), h: H, kind, box: true }); };
		const X = b.seoul ? Math.max(w / 2 + Math.abs(z.ox || 0) + 1, Math.min(30, b.wide / 2 + 1)) : (b.front < 2 ? b.x1 - b.x0 : b.z1 - b.z0) / 2, D = b.seoul ? GAP + d + 1.2 : b.front < 2 ? b.z1 - b.z0 : b.x1 - b.x0, H = b.seoul ? F.sol.h - F.y : F.sol.h, W = F.w, k = GAP + d / 2, E = F.E, I = E ? z.look.door[0] - .03 : W, ox = z.ox || 0, Q = 2.2, P = 1.72; // Q, P: the tower outside and inside
		put(-X, 0, -I, GAP, H, 'building'); put(I, 0, X, GAP, H, 'building'); if (E) for (const s of [-1, 1]) { put(s * W, -E, s * Q, .3 - E, 20, 'building'); put(s * P, -E, s * Q, 0, 20, 'building'); } if (F.bank) { put(-X, -.4, -W, 0, H, 'wall'); put(W, -.4, X, 0, H, 'wall'); } put(-X, 0, -w / 2 - ox, D, H, 'building'); put(w / 2 - ox, 0, X, D, H, 'building'); put(-X, GAP + d, X, D, H, 'building');
		for (const s of z.solids) if (Math.abs((s.x0 + s.x1) / 2 - CX) < w / 2 && Math.abs((s.z0 + s.z1) / 2) < d / 2) { put(s.x0 - CX - ox, s.z0 + k, s.x1 - CX - ox, s.z1 + k, s.h, s.kind); L.at(-1).of = s; L.at(-1).off = s.off; }
		put(-W, F.bank ? -.45 : -E, W, .12 - E, H, 'building'); const gate = L.at(-1); // the closed door
		put(-I, 0, I, GAP + .35, H, 'building'); const stop = L.at(-1); stop.off = true; // brings the camera in after a player who has walked on
		if (b.seoul) return { gate, stop, solids: L, x0: Math.min(...L.map(s => s.x0)), x1: Math.max(...L.map(s => s.x1)), z0: Math.min(...L.map(s => s.z0)), z1: Math.max(...L.map(s => s.z1)), top: F.y + h };
		return { gate, stop, solids: L, x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z1, top: F.y + h };
	}
	const cover = c => { const { w, d, h } = c.z.look, [x, z] = place(c.F, -(c.z.ox || 0), GAP + d / 2); setDryRoom({ x, z, a: -c.F.a, w: w + GAP * 2 + 1.2, d: d + GAP * 2 + 1.2, lid: c.F.y + h + .2 }); };
	const passable = (c, on) => { if (on === !!c.way) return; if (on && c.b.seoul) c.b.also = others(c); c.way = on; c.F.sol.off = on; if (c.F.wall) c.F.wall.off = on; for (const s of c.b.also || []) s.off = on; world.doorway = on ? c.doorway ||= solids(c) : null; indoor.y = on && c.b.seoul ? (x, z) => { const [u, v] = local(c.F, x, z), q = c.z.look; return v > -.05 && v < GAP + q.d + .4 && Math.abs(u + (c.z.ox || 0)) < q.w / 2 + .5 ? c.F.y : null; } : null; for (const q of c.boxes ||= world.walls.filter(q => q.x0 > c.b.x0 - .4 && q.x1 < c.b.x1 + .4 && q.z0 > c.b.z0 - .4 && q.z1 < c.b.z1 + .4)) q.open = on; };

	// ------------------------------------------------ putting a room up, step by step
	function* prepare(c) {
		const z = c.z ||= yield* of(c.b).make(c.b, 1, 'door', true); yield;
		z.mirror ||= mirror(z.look); yield;
		c.parts = c.b.seoul ? [] : yield* findParts(c.b, c.F, z.h); c.front = front(c.b, c.F, z, c.parts); if (!c.front) { c.bad = true; return; } yield;
		stand(c); turn(c, 0); const L = []; for (const r of [z.group, c.front.g]) r.traverse(o => { if (o.material && o.visible) { o.visible = false; L.push(o); } }); yield;
		let ok = false; for (const o of L) o.visible = true; renderer.compileAsync(z.group, camera, scene).then(() => { ok = true; }, () => { ok = true; }); for (const o of L) o.visible = false; for (const t = performance.now(); !ok && performance.now() - t < 3000;) yield 'wait';
		const tex = new Set(); for (const o of L) for (const m of [].concat(o.material)) for (const k of ['map', 'normalMap', 'roughnessMap', 'emissiveMap', 'aoMap']) if (m[k]?.image && !tex.has(m[k])) { tex.add(m[k]); renderer.initTexture(m[k]); yield; }
		of(c.b).look(); yield 'wait'; for (let i = 0; i < L.length; i++) { L[i].visible = true; if (i % 4 === 3) yield 'wait'; }
		swap(c.parts, true); c.swapped = true; c.ready = true; cover(c);
	}
	function run(c, ms) { const t = performance.now(); do { const q = c.it.next(); if (globalThis.__doorLog) globalThis.__doorLog(c); if (q.done) { c.it = null; break; } if (q.value === 'wait') break; } while (performance.now() - t < ms); }
	function begin(b) { const F = frame(b); if (!F || F.bad) return null; drop(); cur = { b, F, open: 0, want: false, walk: 0 }; cur.it = prepare(cur); return cur; }
	function forget() { // everything but the room itself
		const c = cur; if (!c) return; cur = null; away = false; trim(null); setDryRoom(null); c.it?.return?.(); passable(c, false); if (c.swapped) swap(c.parts, false); if (c.lit) dress(c, false); ctx.cityView.turn.set(1, 0);
		c.front?.g.removeFromParent(); for (const q of c.front?.own || []) q.dispose(); c.z?.mirror?.dispose(); if (c.z) c.z.mirror = null; layer(true);
	}
	function drop() { const c = cur; if (!c) { return; } const inside = game.inside; forget(); if (!inside) { c.z?.group.removeFromParent(); of(c.b).dispose(); } }

	// ------------------------------------------------ in and out of the room's own place
	const shift = (f, a) => { const p = ctx.player(), s = Math.sin(a), k = Math.cos(a), v = p.vel, vx = v.x; for (const q of new Set([p.pos, camera.position, ctx.camPos()])) f(q); v.x = vx * k + v.z * s; v.z = v.z * k - vx * s; p.yaw = wrap(p.yaw + a); p.camYaw = wrap(p.camYaw + a); p.model.position.copy(p.pos); };
	function settle(c) {
		const { F, z } = c, d = z.look.d, ox = z.ox || 0; shift(q => { const [x, zz] = local(F, q.x, q.z); q.set(x + CX + ox, q.y - F.y, zz - GAP - d / 2); }, -F.a); ctx.player().pos.y = Math.max(0, ctx.player().pos.y);
		passable(c, false); dress(c, false); c.front.g.removeFromParent(); z.group.position.set(0, 0, 0); z.group.rotation.y = 0; ctx.cityView.turn.set(1, 0); if (of(c.b).room.shut) of(c.b).room.shut.visible = true; layer(true); trim(null); setDryRoom(null);
		c.in = true; c.walk = 0; c.want = false; openZone(z, true);
	}
	function unsettle(c) {
		const { F } = c, z = letGo(), d = z.look.d; c.z = z; c.in = false; c.doorway = null; away = false; // furniture may have been moved
		if (!c.front) { let q = { value: [] }; if (!c.b.seoul) { const g = findParts(c.b, F, z.h); do q = g.next(); while (!q.done); } c.parts = q.value; c.front = front(c.b, F, z, c.parts); z.mirror ||= mirror(z.look); swap(c.parts, true); c.swapped = true; c.ready = true; }
		shift(q => { const [x, zz] = place(F, q.x - CX - (z.ox || 0), q.z + GAP + d / 2); q.set(x, q.y + F.y, zz); }, F.a); stand(c); cover(c); turn(c, 0); c.open = 0; c.want = true; c.hold = .9; passable(c, true); c.doorway.gate.off = false; ctx.recull();
	}
	// people in the doorway or in the room belong to the first layer, like the room (see the top of this file)
	let layered = new Set();
	const order = (o, v) => { if (o.isGroup) o.renderOrder = v; for (const q of o.children) order(q, v); };
	function layer(none = false) {
		const now = new Set(); if (!none && cur?.open > 0) { const { F, z } = cur, { w, d } = z.look, in_ = q => { const [x, zz] = local(F, q.x, q.z); return Math.abs(x + (z.ox || 0)) < w / 2 + .5 && zz > -1.6 - F.E && zz < d + 1; }; for (const e of [ctx.player(), ...npcs, ...ctx.remotes()]) if (e?.model && in_(e.pos)) now.add(e.model); }
		for (const m of layered) if (!now.has(m)) order(m, 0); for (const m of now) order(m, -2); layered = now;
	}
	let snd = 0; const sound = open => { const t = performance.now(); if (t - snd < 250) return; snd = t; ctx.tone(open ? 190 : 150, .16, 'triangle', .035); ctx.thud(open ? .08 : .16); };

	function update(dt) {
		const p = ctx.player(); if (!p) return;
		if (game.inside) { // walking towards the door from within
			const z = game.inside, D = door(z); if (!D || p.dead || of(z.of).busy?.()) { away = false; return; }
			const x = p.pos.x - CX - (z.ox || 0), zz = p.pos.z + z.look.d / 2; away = Math.abs(x) < D.w + .27 && zz < 2.4 && (p.wz < -.3 || cur?.leave); if (away && zz < 1.5 && Math.abs(x) < D.w + .12 && p.wz < -.5 || cur?.leave) go = true;
			return;
		}
		const foot = !p.car && !p.dead && !game.ride && !game.drone && !p.swim && p.pos.y < groundY(p.pos.x, p.pos.z) + 1.5;
		if (++tick % 5 === 0 && foot && game.time - allowed < .3) { // which door is the player heading for?
			let best = null, bs = NEAR; for (const b of [...world.buildings, ...ctx.moreDoors?.(p.pos, NEAR) || []]) { const dx = b.door.x - p.pos.x, dz = b.door.z - p.pos.z, e = Math.hypot(dx, dz); if (e > NEAR) continue; const to = e < .1 ? 1 : (dx * Math.sin(p.camYaw) + dz * Math.cos(p.camYaw)) / e, s = e * (1.5 - .5 * to); if ((e < 1.6 || to > .55) && s < bs && frame(b) && !frame(b).bad) { bs = s; best = b; } }
			if (best && best !== cur?.b && !(cur?.open > 0) && !(cur?.want)) begin(best);
		}
		const c = cur; if (!c) return; const { F, z } = c, [x, zz] = local(F, p.pos.x, p.pos.z), E = F.E, inRoom = c.way && zz > -E - .05 && z && Math.abs(x + (z.ox || 0)) < z.look.w / 2 + .3 && (zz > -.05 || Math.abs(x) < 2) && zz < GAP + z.look.d + .3;
		if (c.bad) { F.bad = true; const w = c.want; drop(); if (w) of(c.b).enter(c.b); return; }
		if (c.it) run(c, c.want ? 16 : (ctx.isMobile ? 5 : 6) * (Math.hypot(x, zz + E) < 4 ? 1.6 : 1));
		if (!inRoom && Math.hypot(x, zz + (zz < 0 ? E : 0)) > (c.open > 0 ? 40 : FAR) || !foot && !c.open) { drop(); return; }
		if (c.walk > 0) c.walk -= c.open > .4 ? dt : 0;
		const at = Math.abs(x) < F.w - .03 && zz + E < 0 && zz + E > -1.3; if (foot && at && game.time - allowed < .3 && (p.wx || 0) * F.s + (p.wz || 0) * F.c > .6) { c.push = (c.push || 0) + dt; if (c.push > .12) c.want = true; } else c.push = 0;
		if (!c.ready) return;
		{ const [, z0] = local(F, camera.position.x, camera.position.z); c.front.seal.position.z = clamp(z0 + camera.near + .12, -F.out, -.002) + F.out; c.front.slabs.material = z0 > .05 ? depthNear : depthOnly; } // right in the doorway it has to stay ahead of the eye
		const [cx, cz] = local(F, camera.position.x, camera.position.z), deep = inRoom && zz > GAP + 1 && (cz > GAP + .3 || zz > GAP + 4.6);
		if (c.doorway) c.doorway.stop.off = !(inRoom && !(c.hold > 0) && !(c.walk > 0 && c.aim < 0) && zz > GAP + 1 && p.wx * F.s + p.wz * F.c > -.4);
		c.hold = Math.max(0, (c.hold || 0) - dt); const out = c.hold > 0 || c.walk > 0 && c.aim < 0; // on the way out
		if (inRoom) c.want = out || !(deep && !(p.wx * F.s + p.wz * F.c < -.4 && zz < 2.6)); else if (Math.abs(x) < 1.5 && zz + E > -2.2) { if (c.open > .1) c.want = true; } else c.want = c.walk > 0 && c.aim > 0;
		const thru = q => { const [u, v] = local(F, q.x, q.z); return Math.abs(u) < F.w + .17 && v > -1.2 - E && v < GAP + 1.2; }; if (!c.want && !inRoom && ctx.remotes().some(r => !r.car && !r.hid && thru(r.pos))) c.want = true; // a friend walks through it
		if (!c.want && Math.abs(x) < F.w + .27 && zz > -F.out - .47 && zz < GAP + .9) c.want = true; // nobody is shut in the door
		const was = c.open; c.open = clamp(c.open + (c.want ? dt / .42 : -dt / .38), 0, 1); if (c.open !== was) { turn(c, c.open); if (!was) sound(true); else if (!c.open) sound(false); }
		if (c.open > .25 || inRoom) { passable(c, true); c.doorway.gate.off = c.open > .25; } else if (!c.want) passable(c, false); else if (c.doorway) c.doorway.gate.off = false;
		if (tick % 6 === 0) glow(c);
		if (c.open > 0 || inRoom) { layer(); of(c.b).pose(); if (tick % 30 === 0) first(z.group); } else if (layered.size) layer(true);
		if (inRoom && !c.open && deep) go = true;
	}
	// something wants to break the building of the room that is up: the city model gets its door back first. false while somebody is in the doorway or in the room
	world.giveWay = (x0, z0, x1, z1) => { const c = cur; const m = 1.5 + (c?.F.E || 0); if (!c || (c.b.seoul ? x1 < c.F.x - 16 || x0 > c.F.x + 16 || z1 < c.F.z - 16 || z0 > c.F.z + 16 : false) || !c.b.seoul && (x1 < c.b.x0 - m || x0 > c.b.x1 + m || z1 < c.b.z0 - m || z0 > c.b.z1 + m)) return true; if (!game.inside && (c.open > 0 || c.way)) return false; drop(); return true; };
	// an explosion in the room while it stands in its building: f gets the room and the place as they are in the room's own place
	world.inOpenRoom = (p, f) => {
		const c = cur; if (!c?.way || !c.z || game.inside) return false; const [x, zz] = local(c.F, p.x, p.z), { w, d, h } = c.z.look; if (zz < 0 || zz > GAP + d || Math.abs(x + (c.z.ox || 0)) > w / 2 || p.y > c.F.y + h) return false;
		const g = c.z.group, at = g.position.clone(), a = g.rotation.y; g.position.set(0, 0, 0); g.rotation.y = 0; f({ group: g, solids: c.z.solids, h: c.z.h }, new V3(x + CX + (c.z.ox || 0), Math.max(0, p.y - c.F.y), zz - GAP - d / 2));
		g.position.copy(at); g.rotation.y = a; g.updateMatrixWorld(true); for (const s of c.doorway?.solids || []) if (s.of) s.off = s.of.off; return true;
	};
	let go = false; // at the start of the next frame, before anything has looked at where the player is
	function frameStart() {
		if (!go) return; go = false; const p = ctx.player();
		if (game.inside) { const z = game.inside; if (!door(z)) return; if (!cur) cur = { b: z.of, F: frame(z.of), open: 0, want: false, walk: 0 }; const l = cur.leave; cur.leave = false; unsettle(cur); if (l) { cur.walk = 2.4 + cur.F.E / 2.4; cur.aim = -2.5 - cur.F.E; } }
		else if (cur?.ready && !p.dead) settle(cur);
	}
	const m_ = new V3();
	return {
		inner(p) { const c = cur; if (!c?.way || !c.z || game.inside) return null; const [x, zz] = local(c.F, p.x, p.z), { w, d } = c.z.look; return zz > 0 && zz < GAP + d && Math.abs(x + (c.z.ox || 0)) < w / 2 + .1 ? m_.set(x + CX + (c.z.ox || 0), Math.max(0, p.y - c.F.y), zz - GAP - d / 2).clone() : null; },
		outer(v) { const c = cur, [x, z] = place(c.F, v.x - CX - (c.z.ox || 0), v.z + GAP + c.z.look.d / 2); return new V3(x, v.y + c.F.y, z); },
		update, frameStart, drop, forget, leaving: () => away, get cur() { return cur; }, fits: b => { const F = frame(b); return !!F && !F.bad; }, frame,
		seen() { allowed = game.time; },
		wide: b => cur?.b === b && cur.open > .5,
		ask(b) { if (!frame(b) || frame(b).bad) return false; if (cur?.b !== b && !begin(b)) return false; cur.want = true; cur.walk = 3 + cur.F.E / 2.4; cur.aim = GAP + 2.2; return true; }, // F at the door: it opens and one walks in
		askOut() { const z = game.inside; if (!door(z)) return false; cur ||= { b: z.of, F: frame(z.of), open: 0, want: false, walk: 0 }; cur.leave = true; return true; },
		step(p) { const c = cur; if (!c || !(c.walk > 0) || c.open < .4 || game.inside) return null; const [x, zz] = local(c.F, p.pos.x, p.pos.z), dz = c.aim - zz, near = Math.min(Math.abs(zz), Math.abs(zz + c.F.E)) < 1.2 && Math.abs(x) > .45; if (Math.abs(dz) < .15) { c.walk = 0; return null; } const dx = -x * 1.5, l = Math.hypot(dx, dz) || 1, lx = dx / l, lz = near ? 0 : dz / l; return new V3(lx * c.F.c + lz * c.F.s, 0, -lx * c.F.s + lz * c.F.c); },
	};
}
