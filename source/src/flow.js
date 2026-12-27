// Traffic further off: hundreds of cars that keep to their lane on the street grid, queue behind each other and behind real cars,
// stop at red lights and turn at the crossings, drawn all at once per car type. Close to the player they hand over to real
// cars (physics, drivers, crashes) and real cars that fall behind come back into the flow, so the streets fill up without the
// cost of a few hundred cars with physics. Real cars brake for them too (traffic.js looks at ghosts() as well as cars).
import * as THREE from 'three';
import { RX, RZ, EDGES, neighbors, groundY, isHighway, isMid, laneFor, straightOn } from './world.js';

const LANE = 2.5, J = 9, STOP = 12; // lane offset, where a crossing begins (from its centre), where cars wait at a red light
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const keyOf = (a, b) => ((a[0] * 1000 + a[1]) * 1e6) + b[0] * 1000 + b[1];

const laneKey = (a, b, l) => keyOf(a, b) + (l > 4 ? .5 : 0); // the two lanes of a highway are queues of their own
const _view = new THREE.Frustum(), _ball = new THREE.Sphere(undefined, 3.2);
export function createFlow(o) {
	const { scene, cars, Car, player, camera, signalGreen, rand, types, palette, total, realCap, rIn, rFar, onReal, vehicles, sample, drawMax = 160 } = o;
	const ghosts = [], buckets = new Map(), pool = new Map(), looks = new Map(), N = Math.max(1, total);
	let realN = 0, tick = 0, reach = rFar + 60; // reach: how far these cars are drawn; shorter while too many are in the picture at once

	// -------------------------------------------------------------- drawing: one instanced copy of each part of each car type
	const miss = new Map(), samples = new Map(); // samples: a car that is never put on the street, for types nobody nearby drives
	function look(type) {
		if (looks.has(type)) return looks.get(type); if (miss.get(type) === tick) return null;
		const src = cars.find(c => c.type === type && c.obj.userData.far && !c.V.livery) || spare(type); if (!src) { miss.set(type, tick); return null; }
		const u = src.obj.userData, parts = [];
		u.far.updateMatrix(); u.far.traverse(m => { if (!m.isMesh || !m.geometry) return; m.updateMatrix();
			const local = new THREE.Matrix4(); for (let q = m; q && q !== src.obj; q = q.parent) local.premultiply(q.matrix);
			const paint = m === u.farPaint || m.material === u.bodyMat, lamp = m.material === u.head || m.material === u.tail, mat = Array.isArray(m.material) ? m.material.map(q => q.clone()) : m.material.clone(); if (paint) for (const q of [].concat(mat)) q.color?.set(0xffffff);
			const im = new THREE.InstancedMesh(m.geometry, mat, N); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.name = 'flow-' + type;
			im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); if (paint) im.setColorAt(0, new THREE.Color());
			scene.add(im); parts.push({ im, local, paint, lamp });
		});
		const L = { parts, V: src.V }; looks.set(type, L); return L;
	}

	function spare(type) {
		if (!sample || cars.some(c => c.type === type)) return null; // the one nearby is still loading
		if (!samples.has(type)) samples.set(type, sample(type)); const obj = samples.get(type); return obj?.userData.far ? { obj, V: vehicles[type] } : null;
	}

	// -------------------------------------------------------------- lanes
	const xz = n => new THREE.Vector2(RX[n[0]], RZ[n[1]]);
	function lane(g) { // straight part of the lane from g.from to g.to
		const A = xz(g.from), B = xz(g.to), d = B.clone().sub(A); g.full = d.length(); d.normalize(); g.A = A; g.d = d; g.r = new THREE.Vector2(-d.y, d.x);
		g.hw = isHighway(g.from, g.to); g.lane = g.nl ?? laneFor(g.from, g.to, rand); g.nl = undefined; g.mid = isMid(g.to); g.stop = neighbors(...g.to).some(n => isHighway(g.to, n)) ? 16 : STOP;
		g.k = laneKey(g.from, g.to, g.lane); g.axis = Math.abs(d.x) > .5 ? 'x' : 'z';
		const opts = neighbors(...g.to).filter(n => !same(n, g.from)); g.next = opts.length ? (g.hw && rand() < .7 && straightOn(g.from, g.to, opts)) || opts[(rand() * opts.length) | 0] : g.from; g.nl = g.hw && isHighway(g.to, g.next) && straightOn(g.from, g.to, [g.next]) ? g.lane : laneFor(g.to, g.next, rand, true);
	}
	function arc(g) { // the curve through the crossing onto the next street
		const B = xz(g.to), N2 = xz(g.next), d2 = N2.clone().sub(B).normalize(), r2 = new THREE.Vector2(-d2.y, d2.x);
		const P0 = g.A.clone().addScaledVector(g.d, g.full - J).addScaledVector(g.r, g.lane), P2 = B.clone().addScaledVector(d2, J).addScaledVector(r2, g.nl);
		const dt = g.d.dot(d2); let P1;
		if (dt > .9) P1 = P0.clone().add(P2).multiplyScalar(.5);
		else if (dt < -.9) P1 = B.clone().addScaledVector(g.d, 6);
		else P1 = P0.clone().addScaledVector(g.d, P2.clone().sub(P0).dot(g.d));
		g.turn = { din: g.d.clone(), dout: d2, rin: g.r.clone(), P0, P1, P2, L: (P0.distanceTo(P1) + P1.distanceTo(P2) + P0.distanceTo(P2)) / 2 || 1, s: 0 };
	}
	const at = new THREE.Vector2(), tan = new THREE.Vector2();
	function place(g) {
		if (g.turn) {
			const T = g.turn, u = Math.min(1, T.s / T.L), w = 1 - u;
			at.set(T.P0.x * w * w + 2 * T.P1.x * w * u + T.P2.x * u * u, T.P0.y * w * w + 2 * T.P1.y * w * u + T.P2.y * u * u);
			tan.set((T.P1.x - T.P0.x) * w + (T.P2.x - T.P1.x) * u, (T.P1.y - T.P0.y) * w + (T.P2.y - T.P1.y) * u).normalize();
		} else { at.copy(g.A).addScaledVector(g.d, g.t).addScaledVector(g.r, g.lane); tan.copy(g.d); }
		g.a = Math.atan2(tan.x, tan.y); g.pos.x = at.x; g.pos.z = at.y; g.vel.x = tan.x * g.vf; g.vel.y = tan.y * g.vf;
	}
	const spot = g => g.turn ? J - (g.turn.L - g.turn.s) : g.t; // place in its bucket: turning cars already count on the next street
	const bucketOf = g => g.turn ? laneKey(g.to, g.next, g.nl) : g.k;

	function ghost(type, color) {
		return { ghost: true, type, color: new THREE.Color(color), pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0 }, a: 0, vf: 0, V: vehicles?.[type] || { L: 4.4, W: 1.9 }, ai: { queue: false }, driver: 'npc', cruise: 9.8 + rand() * 3.4, t: 0 };
	}
	let at0 = null, list0 = [], r0 = 0; // the streets around the player, looked up again after a while of driving
	const nearEdges = (P, r) => { if (!at0 || r !== r0 || Math.hypot(at0.x - P.x, at0.z - P.z) > 60) { at0 = { x: P.x, z: P.z }; r0 = r; list0 = EDGES.filter(e => Math.hypot(Math.max(e.x0 - P.x, 0, P.x - e.x1), Math.max(e.z0 - P.z, 0, P.z - e.z1)) < r); } return list0; };
	// somewhere on a street between rMin and rMax from the player, not on top of another car
	function drop(g, rMin, rMax) {
		const P = player().pos, near = nearEdges(P, rMax); if (!near.length) return false;
		for (let n = 0; n < 40; n++) {
			const e = near[(rand() * near.length) | 0], f = rand() < .5; g.from = f ? e.b : e.a; g.to = f ? e.a : e.b; g.turn = null; g.nl = undefined; lane(g);
			if (g.full < 2 * J + 4) continue;
			g.t = J + rand() * (g.full - 2 * J); place(g);
			const d = Math.hypot(g.pos.x - P.x, g.pos.z - P.z); if (d < rMin || d > rMax) continue;
			if (ghosts.some(h => h !== g && Math.abs(h.pos.x - g.pos.x) < 9 && Math.abs(h.pos.z - g.pos.z) < 9) || cars.some(c => Math.abs(c.pos.x - g.pos.x) < 9 && Math.abs(c.pos.z - g.pos.z) < 9)) continue;
			g.vf = g.cruise * .6; return true;
		}
		return false;
	}

	// -------------------------------------------------------------- hand-over to and from real cars
	const free = (c, P, C) => c.ai?.mode === 'traffic' && c.driver === 'npc' && !c.police && !c.V.ems && !c.V.bike && !c.owned && !c.forSale && !c.stolen && !c.oneOff && !c.block && !c.wrecked && !c.parked
		&& !c.modeCar && !c.rescue && !c.scene && c.health >= 95 && !(c.damage > 5) && types.includes(c.type) && Math.hypot(c.pos.x - P.x, c.pos.z - P.z) > rIn + 45 && Math.hypot(c.pos.x - C.x, c.pos.z - C.z) > rIn + 25;
	function toGhost(c) {
		const ai = c.ai; if (!ai?.from || !ai?.to) return false;
		if (ghosts.some(h => Math.abs(h.pos.x - c.pos.x) < 8 && Math.abs(h.pos.z - c.pos.z) < 8)) return false;
		const g = ghost(c.type, c.obj.userData.bodyMat?.color || '#888'); g.from = ai.from; g.to = ai.to; g.nl = ai.lane; lane(g);
		g.t = (c.pos.x - g.A.x) * g.d.x + (c.pos.z - g.A.y) * g.d.y; if (g.t < J || g.t > g.full - J) return false;
		g.vf = Math.max(0, c.vel.x * g.d.x + c.vel.y * g.d.y); g.cruise = ai.cruise || g.cruise; place(g);
		c.remove(); (pool.get(c.type) || pool.set(c.type, []).get(c.type)).push(c); realN = Math.max(0, realN - 1);
		ghosts.push(g); return true;
	}
	function toReal(g) {
		if (cars.some(c => Math.abs(c.pos.x - g.pos.x) < 8 && Math.abs(c.pos.z - g.pos.z) < 8)) return false;
		const live = cars.filter(c => c.ai?.mode === 'traffic' && c.driver === 'npc').length; let c = pool.get(g.type)?.pop();
		if (!c) { if (live >= realCap) return false; c = new Car(g.type, '#' + g.color.getHexString(), g.pos.x, g.pos.z, g.a, { ai: { mode: 'traffic' } }); }
		else { scene.add(c.obj); cars.push(c); }
		c.obj.userData.bodyMat?.color.copy(g.color);
		c.pos.set(g.pos.x, groundY(g.pos.x, g.pos.z), g.pos.z); c.a = g.a; c.vel.set(g.vel.x, g.vel.y); c.vf = g.vf; c.health = 100; c.stuck = 0; c.throttle = 0;
		c.ai = g.turn ? { mode: 'traffic', from: g.to, to: g.next, cruise: g.cruise, lane: g.nl, on: g.to } : { mode: 'traffic', from: g.from, to: g.to, cruise: g.cruise, lane: g.lane, on: g.from };
		onReal?.(c); realN++;
		return true;
	}

	// -------------------------------------------------------------- driving
	const obst = [], inside = new Map(); // who is in which crossing right now
	const kind = (din, dout, rin) => din.dot(dout) > .9 ? 's' : rin.dot(dout) > .5 ? 'r' : din.dot(dout) < -.9 ? 'u' : 'l';
	function canEnter(g) { // only paths that do not cross share a crossing
		if (g.mid) return true; const nb = buckets.get(laneKey(g.to, g.next, g.nl)), rear = nb?.[0]; if (rear && rear.s - (rear.V?.L || 4.4) < J + 4) return false; // no room on the far side: don't block the crossing
		const list = inside.get(g.to[0] * 1000 + g.to[1]); if (!list) return true;
		const dout = xz(g.next).sub(xz(g.to)).normalize(), me = kind(g.d, dout, g.r);
		for (const o of list) { if (o === g || !o.turn) continue; const T = o.turn, ot = kind(T.din, T.dout, T.rin), dd = g.d.dot(T.din);
			if (dd > .9) { if (o.turn.s < 9) return false; continue; } // the same approach: one behind the other
			if (dd < -.9 && me !== 'l' && me !== 'u' && ot !== 'l' && ot !== 'u') continue; // from opposite sides, nobody crossing over
			if (Math.abs(dd) < .3 && me === 'r' && ot === 'r') continue; // two right turns
			return false; }
		return true;
	}
	function update(dt, night, hidden) {
		const P = player().pos, C = camera.position; tick++;
		for (const L of looks.values()) for (const p of L.parts) p.im.visible = !hidden;
		if (hidden) return;
		// real cars that fell behind go back into the flow (a few per frame)
		if (tick % 10 === 0) for (const c of [...cars]) if (free(c, P, C) && toGhost(c)) break;
		// buckets: who is in which lane, front to back
		buckets.clear();
		const put = (k, e) => { let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(e); };
		for (const g of ghosts) { g.s = spot(g); put(bucketOf(g), g); }
		obst.length = 0;
		for (const c of cars) { const ai = c.ai; if (!ai?.from || !ai?.to || Math.abs(c.pos.x - P.x) > rFar + 60 || Math.abs(c.pos.z - P.z) > rFar + 60) continue;
			const A = xz(ai.from), B = xz(ai.to), d = B.sub(A).normalize(), s = (c.pos.x - A.x) * d.x + (c.pos.z - A.y) * d.y, side = -(c.pos.x - A.x) * d.y + (c.pos.z - A.y) * d.x;
			if (Math.abs(side - (ai.lane || LANE)) > 2.4) continue; const e = { s, vf: Math.max(0, c.vel.x * d.x + c.vel.y * d.y), V: c.V, real: true }; obst.push(e); put(laneKey(ai.from, ai.to, ai.lane || LANE), e); }
		for (const b of buckets.values()) b.sort((p, q) => p.s - q.s);
		inside.clear(); for (const g of ghosts) if (g.turn) { const n = g.to[0] * 1000 + g.to[1]; let l = inside.get(n); if (!l) inside.set(n, l = []); l.push(g); }
		const lightOf = (axis) => signalGreen(axis);
		for (let i = ghosts.length - 1; i >= 0; i--) {
			const g = ghosts[i], b = buckets.get(bucketOf(g)), j = b.indexOf(g);
			let gap = 1e9, lv = 0;
			if (j < b.length - 1) { const o = b[j + 1]; gap = o.s - g.s - (g.V.L + o.V.L) / 2; lv = o.vf; }
			else if (!g.turn) { const nb = buckets.get(laneKey(g.to, g.next, g.nl)); if (nb?.length) { const o = nb[0]; gap = g.full - J - g.t + (o.s - J) + 12 - (g.V.L + o.V.L) / 2; lv = o.vf; } }
			let v = g.cruise * (g.hw ? 2 : 1);
			if (!g.turn) {
				const remain = g.full - g.t;
				if (remain < J + 18 && !(g.d.dot(xz(g.next).sub(xz(g.to)).normalize()) > .9)) v = Math.min(v, 7); // slow for the turn
				const light = lightOf(g.axis), toStop = remain - g.stop;
				if (!g.mid && light !== 'g' && toStop > -.5 && toStop < (light === 'y' ? 6 : g.hw ? 40 : 16)) v = Math.min(v, Math.max(0, toStop * 1.2));
				const toArc = remain - J; if (toArc < 12 && !canEnter(g)) { v = Math.min(v, Math.max(0, (toArc - .5) * 1.2)); g.wait = true; } else g.wait = false;
			} else if (!g.mid) v = Math.min(v, 8);
			v = Math.min(v, Math.max(0, lv + (gap - 2.6) * .9));
			g.ai.queue = v < 1;
			g.vf += Math.max(-7 * dt, Math.min(2.6 * dt, v - g.vf)); if (gap < .5) g.vf = Math.min(g.vf, lv);
			const step = Math.max(0, g.vf) * dt;
			if (g.turn) { g.turn.s += step; if (g.turn.s >= g.turn.L) { const over = g.turn.s - g.turn.L; g.from = g.to; g.to = g.next; g.turn = null; lane(g); g.t = J + over; } }
			else { g.t += step; if (g.t >= g.full - J) { if (g.wait) { g.t = g.full - J; g.vf = 0; } else { arc(g); g.turn.s = g.t - (g.full - J); const n = g.to[0] * 1000 + g.to[1]; let l = inside.get(n); if (!l) inside.set(n, l = []); l.push(g); } } }
			place(g);
			const d = Math.hypot(g.pos.x - P.x, g.pos.z - P.z);
			if (d < rIn && toReal(g)) { ghosts.splice(i, 1); continue; }
			if ((d > rFar + 40 || d < rIn - 30) && (tick + i) % 20 === 0) drop(g, rIn + 30, rFar); // too far, or the hand-over could not happen: somewhere else (a few at a time)
		}
		// draw
		const counts = new Map(), _eye = camera.position; let seen = 0; camera.updateMatrixWorld(); _view.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, _n.copy(camera.matrixWorld).invert()));
		for (const g of ghosts) {
			const L = look(g.type) || looks.values().next().value; if (!L) continue;
			if (!(tick % 30) || g.y == null) g.y = groundY(g.pos.x, g.pos.z);
			_ball.center.set(g.pos.x, g.y + .7, g.pos.z); if (!_view.intersectsSphere(_ball) || (g.pos.x - _eye.x) ** 2 + (g.pos.z - _eye.z) ** 2 > reach * reach) continue; seen++; // only the ones in the picture: a phone would not manage all of them
			const n = counts.get(L) || 0; counts.set(L, n + 1);
			_m.makeRotationY(g.a).setPosition(g.pos.x, g.y, g.pos.z);
			for (const p of L.parts) { _n.multiplyMatrices(_m, p.local); p.im.setMatrixAt(n, _n); if (p.paint) p.im.setColorAt(n, g.color); }
		}
		reach = seen > drawMax ? Math.max(rIn + 40, reach * .97) : Math.min(rFar + 60, reach + .5);
		for (const L of looks.values()) { const n = counts.get(L) || 0; for (const p of L.parts) { p.im.count = n; p.im.instanceMatrix.needsUpdate = true; if (p.paint && p.im.instanceColor) p.im.instanceColor.needsUpdate = true; if (p.lamp && p.im.material.emissive) p.im.material.emissiveIntensity = .2 + night * 2.2; } }
	}
	const _m = new THREE.Matrix4(), _n = new THREE.Matrix4();

	// the first spread: cars everywhere round the player, out to rFar
	for (let i = 0; i < total; i++) { const t = types[i % types.length], g = ghost(t, t === 'taxi' ? '#f2c21b' : vehicles?.[t]?.low ? vehicles[t].color : palette[(rand() * palette.length) | 0]); if (drop(g, rIn + 20, rFar)) ghosts.push(g); }
	return { update, ghosts: () => ghosts, get count() { return ghosts.length + realN; } };
}
