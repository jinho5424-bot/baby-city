// "미친운전": the autopilot drives flat out. It picks the route with the fewest corners, takes the racing line, and
// brakes for nothing but corners: people, cars and red lights don't count, it goes straight through (plough() in main.js).
// The ordinary autopilot at top speed is the same driver with manners (ap.law): it keeps to the right lane, stops at red
// lights, and about 15 times a second tries many ways through the traffic (where on the road, on the gas or on the
// brakes) and takes the fastest one that doesn't end in somebody's boot.
import { RX, RZ, ROAD, NODES as ALL, nextNode, neighbors, nearestNode, onStreet } from './world.js';
import { nodesNear } from './land.js';
import { inSeoul } from './seoulland.js';
import { plan as streets } from './route.js';
const STEP = 2;            // metres between two points of the driving line
const TURN = 5;            // seconds a corner costs when choosing the route
const CORNER = 40;         // sideways acceleration (m/s²) it dares in corners
const CORNER_LAW = 26;
const LANE = 2.4, STOP = 13.5; // right lane, and where to wait before a junction (from its centre)
const HAND = 5.5;          // the handbrake helps on straights
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

export function createWild({ cars, npcs, S, game, rand, horn, remotes, onRoute, signal }) {
	const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
	const NZ = RZ.length, xz = (i, j) => [RX[i], RZ[j]];


	// quickest way through the grid, corners cost time. start: [[i, j, dir, cost]], goal: street point. Returns the corner points
	function route(k, goal) {
		const P = onStreet(k.pos.x, k.pos.z), f = k.fwd, V = 40, dist = new Map(), open = [], key = (i, j, d) => (i * NZ + j) * 4 + d;
		const behind = d => { const c = DIRS[d][0] * f.x + DIRS[d][1] * f.y; return c < -.3 ? 4 + Math.abs(k.vf) * .3 : c < .5 ? 1 : 0; };
		const early = run => k.vf * k.vf > CORNER * grip(k) * 24 + 2 * (k.V.brake || 20) * grip(k) * .8 * Math.max(0, run - 20) ? 900 : 0; // too fast to make that corner
		const put = (i, j, d, c, from, run) => { const q = key(i, j, d), o = dist.get(q); if (o && o.c <= c) return; const s = { i, j, d, c, from, run }; dist.set(q, s); open.push(s); };
		let best = null;
		const finish = (s, d, c) => { if (!best || c < best.c) best = { c, s }; };
		for (const [i, j, d] of P.ends) {
			const [x, z] = xz(i, j), l = Math.abs(x - P.x) + Math.abs(z - P.z), ahead = (goal.x - P.x) * DIRS[d][0] + (goal.z - P.z) * DIRS[d][1], off = Math.abs((goal.x - P.x) * DIRS[d][1]) + Math.abs((goal.z - P.z) * DIRS[d][0]);
			if (off < .1 && ahead >= 0 && ahead <= l) finish(null, d, ahead / V + behind(d)); // it is on this very block
			put(i, j, d, l / V + behind(d), null, l);
		}
		while (open.length) {
			let m = 0; for (let q = 1; q < open.length; q++) if (open[q].c < open[m].c) m = q;
			const s = open.splice(m, 1)[0]; if (dist.get(key(s.i, s.j, s.d)) !== s) continue;
			if (best && s.c > best.c) break;
			const [x, z] = xz(s.i, s.j);
			for (const [a, b, d] of goal.ends) if (a === s.i && b === s.j) { const out = d ^ 1; if (out !== (s.d ^ 1)) finish(s, out, s.c + (Math.abs(goal.x - x) + Math.abs(goal.z - z)) / V + (out === s.d ? 0 : TURN + early(s.run))); }
			DIRS.forEach(([dx, dz], d) => {
				const to = d !== (s.d ^ 1) && nextNode(s.i, s.j, d); if (!to) return; const [i, j] = to;
				const l = dx ? Math.abs(RX[i] - x) : Math.abs(RZ[j] - z);
				put(i, j, d, s.c + l / V + (d === s.d ? 0 : TURN + early(s.run)), s, d === s.d ? s.run + l : Infinity);
			});
		}
		const pts = [[goal.x, goal.z]]; for (let s = best.s; s; s = s.from) pts.unshift(xz(s.i, s.j)); pts.unshift([P.x, P.z]);
		return pts;
	}

	const grip = k => k.wet || 1; // rain
	const brakes = k => (k.V.brake || 20) * grip(k) + (k.V.bike ? 0 : HAND);
	// the driving line: straight down the middle between both lanes, swinging wide before a corner and cutting it
	function line(pts, k, vTop, end, corner) {
		const V = []; // drop doubled points and the ones we just drive straight past
		for (const p of pts) {
			const a = V.at(-1), b = V.at(-2);
			if (a && Math.hypot(a[0] - p[0], a[1] - p[1]) < .5) continue;
			if (b && Math.abs((a[0] - b[0]) * (p[1] - a[1]) - (a[1] - b[1]) * (p[0] - a[0])) < 1) V.pop();
			V.push(p);
		}
		if (V.length < 2) { const f = k.fwd; V.push([V[0][0] + f.x, V[0][1] + f.y]); }
		const half = k.V.W / 2, room = ROAD - half - .35, wide = Math.max(0, Math.min(3.3, room - .3)), L = [], n = V.length - 1;
		for (let q = 0; q < n; q++) { const dx = V[q + 1][0] - V[q][0], dz = V[q + 1][1] - V[q][1], len = Math.hypot(dx, dz); L.push({ x: V[q][0], z: V[q][1], dx: dx / len, dz: dz / len, len }); }
		const turn = q => Math.sign(-L[q - 1].dz * L[q].dx + L[q - 1].dx * L[q].dz); // corner between L[q-1] and L[q]: 1 = to the right
		const C = [null];
		for (let q = 1; q < n; q++) {
			const tight = o => o > 0 && o < n && turn(o) !== turn(q), short = l => L[l].len < 90;
			const w = tight(q - 1) && short(q - 1) || tight(q + 1) && short(q) ? 0 : wide;
			const fit = l => (l === 0 || l === n - 1 ? L[l].len : L[l].len / 2) - 1;
			const R = Math.max(5, Math.min((Math.SQRT2 * (w + 5) - half - .8) / (Math.SQRT2 - 1), w + Math.min(fit(q - 1), fit(q))));
			C.push({ w, R, s: turn(q), t: Math.max(0, R - w) });
		}
		C.push(null);
		const P = [], add = (x, z, dx, dz, lo, hi) => P.push({ x, z, dx, dz, lo, hi, v: vTop });
		for (let q = 0; q < n; q++) {
			const l = L[q], a = C[q], b = C[q + 1], from = a ? a.t : 0, to = l.len - (b ? b.t : 0), oa = a ? -a.s * a.w : 0, ob = b ? -b.s * b.w : 0, span = Math.max(.1, to - from);
			const hold = a && b && a.s === b.s && span < 100, ease = Math.min(75, span / (a && b ? 2 : 1)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
			for (let s = from; s < to; s += STEP) {
				const o = hold ? oa : (a ? oa * (1 - sm((s - from) / ease)) : 0) + (b ? ob * (1 - sm((to - s) / ease)) : 0);
				add(l.x + l.dx * s - l.dz * o, l.z + l.dz * s + l.dx * o, l.dx, l.dz, -room - o, room - o);
			}
			if (!b) { add(l.x + l.dx * l.len, l.z + l.dz * l.len, l.dx, l.dz, -room, room); break; }
			const m = L[q + 1], x0 = l.x + l.dx * to - l.dz * ob, z0 = l.z + l.dz * to + l.dx * ob, steps = Math.ceil(b.R * Math.PI / 2 / STEP);
			for (let h = 0; h < steps; h++) {
				const g = h / steps * Math.PI / 2, sn = Math.sin(g), cs = 1 - Math.cos(g), inside = b.w * Math.abs(2 * h / steps - 1) + .2;
				add(x0 + (l.dx * sn + m.dx * cs) * b.R, z0 + (l.dz * sn + m.dz * cs) * b.R, l.dx * Math.cos(g) + m.dx * sn, l.dz * Math.cos(g) + m.dz * sn, b.s > 0 ? -.5 : -inside, b.s > 0 ? inside : .5);
				P.at(-1).v = Math.min(vTop, Math.sqrt(corner * b.R));
			}
		}
		// brake in time for every corner and for the finish
		const brake = ((k.V.brake || 20) * .8 + (k.V.bike ? 0 : HAND * .6)) * (k.wet || 1); // the handbrake is not always available
		if (end) P.at(-1).v = 0;
		let left = 0; P.at(-1).left = 0;
		for (let q = P.length - 2; q >= 0; q--) { const d = Math.hypot(P[q + 1].x - P[q].x, P[q + 1].z - P[q].z); left += d; P[q].left = left; P[q].v = Math.min(P[q].v, Math.sqrt(P[q + 1].v ** 2 + 2 * brake * d)); }
		return P;
	}

	// Seoul's streets bend as they like: the way over the map, a point every two metres with the corners rounded off
	function bendy(pts, k, vTop, end, corner, ai) {
		const X = [], Z = [], W = [], half = k.V.W / 2, lit = []; let rest = 0;
		for (let q = 1; q < pts.length; q++) {
			const [ax, az] = pts[q - 1], [bx, bz, hw = ROAD, light] = pts[q], l = Math.hypot(bx - ax, bz - az); let s = rest;
			for (; s < l; s += STEP) { X.push(ax + (bx - ax) * s / l); Z.push(az + (bz - az) * s / l); W.push(hw); } rest = s - l; if (light) lit.push(X.length - 1);
		}
		X.push(pts.at(-1)[0]); Z.push(pts.at(-1)[1]); W.push(W.at(-1) ?? ROAD); const n = X.length;
		const soft = A => { const S = [0]; for (const v of A) S.push(S.at(-1) + v); return A.map((_, i) => { const r = Math.min(4, i, n - 1 - i); return (S[i + r + 1] - S[i - r]) / (2 * r + 1); }); };
		const x = soft(soft(X)), z = soft(soft(Z)), P = [], brake = ((k.V.brake || 20) * .8 + (k.V.bike ? 0 : HAND * .6)) * grip(k), room = i => Math.max(.3, Math.min(W[i], W[Math.max(0, i - 4)], W[Math.min(n - 1, i + 4)]) - half - .35);
		const way = i => { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); return Math.atan2(x[b] - x[a], z[b] - z[a]); };
		for (let i = 0; i < n; i++) { const a = way(i), a0 = way(Math.max(0, i - 3)), a1 = way(Math.min(n - 1, i + 3)), c = Math.abs(wrapA(a1 - a0)) / (6 * STEP), r = room(i); P.push({ x: x[i], z: z[i], dx: Math.sin(a), dz: Math.cos(a), lo: -r, hi: r, w: W[i], v: Math.min(vTop, c > .002 ? Math.sqrt(corner / c) : vTop), left: 0 }); }
		if (end) P[n - 1].v = 0; for (let q = n - 2; q >= 0; q--) { const d = Math.hypot(P[q + 1].x - P[q].x, P[q + 1].z - P[q].z); P[q].left = P[q + 1].left + d; P[q].v = Math.min(P[q].v, Math.sqrt(P[q + 1].v ** 2 + 2 * brake * d)); }
		ai.stops = ai.law ? lit.map(i => i - Math.round(STOP / STEP)).filter(i => i > 0).map(i => ({ i, axis: Math.abs(P[i].dx) > Math.abs(P[i].dz) ? 'x' : 'z' })) : [];
		return P;
	}

	const ahead = k => k.vf * k.vf / (2 * (k.V.brake || 20) * grip(k) * .72) + 90; // look this far ahead before the route runs out
	function plan(k, ai) {
		if (S.waypoint) ai.fin = false;
		const wp = S.waypoint || (ai.fin ? { x: ai.wpx, z: ai.wpz } : null); let goal;
		if (wp) goal = onStreet(wp.x, wp.z);
		else { // nowhere to go: tear around town, always to a far corner
			const far = q => Math.hypot(q.x - k.pos.x, q.z - k.pos.z), need = ahead(k) + 120;
			if (!ai.roam || far(ai.roam) < need) { let b = null; const NODES = inSeoul(k.pos.x, k.pos.z) ? nodesNear(k.pos.x, k.pos.z, 1500).concat([nearestNode(k.pos.x, k.pos.z)]) : ALL; for (let t = 0; t < 30 && !(b && far(b) > need); t++) { const [i, j] = NODES[(rand() * NODES.length) | 0], q = onStreet(RX[i], RZ[j]); if (!b || far(q) > far(b)) b = q; } ai.roam = b; }
			goal = ai.roam;
		}
		const free = inSeoul(k.pos.x, k.pos.z) || inSeoul(goal.x, goal.z), corner = (ai.law ? CORNER_LAW : CORNER) * grip(k); let pts;
		if (free) { pts = streets(k.pos.x, k.pos.z, goal.x, goal.z, null, k.pos.y).pts; if (pts.length < 2) pts = [[k.pos.x, k.pos.z], [goal.x, goal.z]]; ai.path = bendy(pts, k, k.V.speed * 1.5, !!wp, corner, ai); }
		else { pts = route(k, goal); ai.path = line(pts, k, k.V.speed * 1.5, !!wp, corner); ai.stops = ai.law ? stops(pts, ai.path) : []; }
		 ai.at = 0; ai.planT = game.time; ai.wpx = wp?.x; ai.wpz = wp?.z; ai.lat = null; ai.thinkT = 0;
		onRoute?.(pts);
	}

	// where to wait on this route when the light is red
	function stops(pts, P) {
		const out = []; let from = 0;
		for (let q = 1; q < pts.length - 1; q++) {
			const [x, z] = pts[q], dx = x - pts[q - 1][0], dz = z - pts[q - 1][1], l = Math.hypot(dx, dz); if (l < STOP || neighbors(...nearestNode(x, z)).length < 3) continue; // a plain bend has no lights
			const sx = x - dx / l * STOP, sz = z - dz / l * STOP; let b = from, bd = Infinity;
			for (let i = from; i < P.length; i++) { const d = (P[i].x - sx) ** 2 + (P[i].z - sz) ** 2; if (d < bd) { bd = d; b = i; } else if (bd < 400 && d > bd + 900) break; }
			out.push({ i: b, axis: Math.abs(dx) > Math.abs(dz) ? 'x' : 'z' }); from = b;
		}
		return out;
	}
	// how fast may we go so that no light is run? Looks at what the light will show when we get there
	function lights(k, ai, v) {
		const brake = brakes(k) * .7, reach = v * v / (2 * brake) + 40; let top = Infinity;
		for (const s of ai.stops) {
			const d = (s.i - ai.at) * STEP; if (d < -2) continue; if (d > reach) break;
			if (v > 5 && v * v / (2 * brakes(k)) > d + 3) continue; // too late to stop
			const t = Math.max(0, d) / Math.max(4, (v + Math.min(k.V.speed, Math.sqrt(v * v + k.V.acc * Math.max(0, d)))) / 2);
			if (signal(s.axis, t) !== 'g') top = Math.min(top, d < 1.5 ? 0 : Math.sqrt(2 * brake * d));
		}
		return top;
	}

	// everything that can be hit in the next seconds, with its speed (measured, so it works for people and other players too)
	function obstacles(k, ai, reach) {
		const out = [], seen = new Map(), dt = game.time - (ai.seenT ?? -9), px = k.pos.x, pz = k.pos.z;
		const add = (o, L, W, a, m) => {
			const x = o.pos.x, z = o.pos.z; if (Math.abs(x - px) > reach || Math.abs(z - pz) > reach) return;
			seen.set(o, [x, z]); const b = ai.seen?.get(o); let vx = 0, vz = 0;
			if (b && dt > 0 && dt < .5) { vx = (x - b[0]) / dt; vz = (z - b[1]) / dt; if (vx * vx + vz * vz > 2e4) vx = vz = 0; }
			out.push({ x, z, vx, vz, L, W, sin: Math.sin(a), cos: Math.cos(a), m });
		};
		for (const o of cars) if (o !== k) add(o, o.V.L, o.V.W, o.a, .3);
		for (const n of npcs) if (!n.dead) add(n, .7, .7, 0, .8);
		for (const r of remotes()) if (r.pos) add(r, r.car ? 4.8 : .7, r.car ? 2 : .7, r.car?.a ?? 0, .5);
		ai.seen = seen; ai.seenT = game.time;
		return out;
	}

	// drive ahead in thought: move over to `lat`, stay on the gas for `gas` seconds, then brake. Returns the first thing hit, or null
	function tryOut(k, ai, obs, lat, gas, H) {
		const P = ai.path, V = k.V, acc = V.acc, brk = brakes(k) * .85, dt = .08;
		let v = Math.max(0, k.vf), s = ai.at, e = ai.err;
		for (let t = dt; t < H; t += dt) {
			const top = Math.min(ai.cap, P[Math.min(P.length - 1, Math.round(s))].v);
			v = t <= gas ? (v < top ? Math.min(top, v + acc * (1 - Math.min(1, v / (V.speed * 1.1)) * .65) * dt) : Math.max(top, v - brk * dt)) : v - brk * dt;
			if (v < 1.5) return null;
			s += v * dt / STEP; if (s >= P.length - 1) return null;
			const p = P[Math.round(s)]; e += (clamp(lat, p.lo, p.hi) - e) * (1 - Math.exp(-dt / .3));
			const x = p.x - p.dz * e, z = p.z + p.dx * e;
			for (const o of obs) {
				const ox = o.x + o.vx * t - x, oz = o.z + o.vz * t - z; if (ox > 14 || ox < -14 || oz > 14 || oz < -14) continue;
				const c = Math.abs(o.sin * p.dx + o.cos * p.dz), q = Math.abs(o.sin * p.dz - o.cos * p.dx);
				if (Math.abs(ox * p.dx + oz * p.dz) > (V.L + o.L * c + o.W * q + v * dt) / 2 + .4) continue;
				if (Math.abs(-ox * p.dz + oz * p.dx) > (V.W + o.W * c + o.L * q) / 2 + o.m) continue;
				return { t, v: Math.hypot(p.dx * v - o.vx, p.dz * v - o.vz), o };
			}
		}
		return null;
	}

	function think(k, ai) {
		if (!ai.law) { ai.lat = 0; ai.gas = true; return; } // whoever is in the way has bad luck
		const v = Math.max(0, k.vf), H = clamp(v / (k.V.brake || 20) * 1.15, 1.6, 4.2), obs = obstacles(k, ai, v * H + 45), P = ai.path;
		const here = P[ai.at], off = here.hi + here.lo, mid = off / 2; // middle of the road, seen from the driving line
		const far = P[Math.min(P.length - 1, ai.at + Math.round(clamp(v * .3, 5, 30) / STEP))], pref = clamp((far.lo + far.hi) / 2 + Math.max(LANE, (far.w || 0) * .45), far.lo, far.hi);
		let best = null;
		const lats = new Set([pref, 0, clamp(mid, here.lo, here.hi)]); for (let l = -4; l <= 4; l += .5) lats.add(clamp((pref > 4 ? pref : 0) + l, here.lo, here.hi)); if (ai.lat != null) lats.add(ai.lat);
		for (const lat of lats) {
			let cost = Math.abs(lat - pref) * .7 + Math.abs(lat - (ai.lat ?? ai.err)) * 1.1, gas = true;
			const a = tryOut(k, ai, obs, lat, 99, H);
			if (a) {
				cost += 10 + 14 * (1 - a.t / H);
				if (a.o.L < 1 && a.t < 2) { cost += 30; gas = false; } // somebody on foot: slow down instead of squeezing past
				if (tryOut(k, ai, obs, lat, .25, H)) { gas = false; const c = tryOut(k, ai, obs, lat, 0, H); cost += 45 + (c ? 40 + c.v * 3 + (1 - c.t / H) * 60 : 0); }
			}
			if (!best || cost < best.cost) best = { cost, lat, gas, hit: a };
		}
		ai.lat = best.lat; ai.gas = best.gas;
		if (best.cost > 9 && v > 12 && game.time > (ai.hornT || 0)) { ai.hornT = game.time + 1.6 + rand() * 2.5; horn(1); }
	}

	// is the nose (way = 1) or the tail (-1) about to leave the asphalt?
	function edge(k, ai, way) {
		const p = ai.path[ai.at], f = k.fwd, out = (-f.x * p.dz + f.y * p.dx) * way, side = -(k.pos.x - p.x) * p.dz + (k.pos.z - p.z) * p.dx - (p.lo + p.hi) / 2;
		const R = p.w || ROAD; return Math.abs(side) < R && Math.abs(out) > .3 && side * Math.sign(out) + Math.abs(out) * k.V.L / 2 > R - .5;
	}
	function drive(k, dt) {
		const ai = k.ap, wp = S.waypoint;
		const there = !wp && ai.wpx != null && (ai.fin || ai.path[ai.at].left < 60 || Math.hypot(ai.wpx - k.pos.x, ai.wpz - k.pos.z) < 80); if (there) ai.fin = true; // the map clears the pin shortly before the finish: carry on to the end
		if (!ai.path || !there && (ai.wpx !== wp?.x || ai.wpz !== wp?.z)) plan(k, ai);
		// stuck: back out, then look for a new way
		if (ai.back > 0) {
			ai.back -= dt; if (ai.law && edge(k, ai, -1)) ai.back = 0;
			k.throttle = -1; k.steer = ai.backSteer; k.nosOn = false;
			if (ai.back <= 0) { k.steer = 0; plan(k, ai); } return;
		}
		let P = ai.path;
		const dist = i => (P[i].x - k.pos.x) ** 2 + (P[i].z - k.pos.z) ** 2;
		{ let b = ai.at, bd = dist(b); for (let i = ai.at + 1; i < Math.min(P.length, ai.at + 14); i++) { const d = dist(i); if (d < bd) { bd = d; b = i; } } ai.at = b; }
		let p = P[ai.at];
		if (!(k.aloft && !ai.law) && (!wp && !there && p.left < ahead(k) && game.time - ai.planT > 1 || Math.sqrt(dist(ai.at)) > (ai.joined ? Math.max(8, (p.w || 0) + 4) : 60) && !(p.w && game.time - ai.planT < 2))) { ai.joined = false; plan(k, ai); P = ai.path; p = P[0]; }
		ai.err = -(k.pos.x - p.x) * p.dz + (k.pos.z - p.z) * p.dx;
		if (Math.abs(ai.err) < Math.max(4, p.w || 0)) ai.joined = true;
		if (ai.wpx != null && p.left < 5 && Math.abs(k.vf) < 4) { ai.done = true; k.throttle = 0; k.nosOn = false; return; }
		ai.cap = ai.law ? lights(k, ai, Math.max(0, k.vf)) : Infinity; // a red light
		if ((ai.thinkT -= dt) <= 0) { ai.thinkT = .066; think(k, ai); }
		// steer for a point ahead on the chosen line
		const v = Math.max(0, k.vf), look = clamp(v * .3, 5, 30), q = P[Math.min(P.length - 1, ai.at + Math.round(look / STEP))], lat = clamp(ai.lat, q.lo, q.hi);
		const last = q === P.at(-1) ? look : 0, tx = q.x - q.dz * lat + q.dx * last, tz = q.z + q.dx * lat + q.dz * last;
		const diff = wrapA(Math.atan2(tx - k.pos.x, tz - k.pos.z) - k.a), reach = Math.max(4, Math.hypot(tx - k.pos.x, tz - k.pos.z));
		if (k.aloft && !ai.law && v > 5) { // off a hilltop or a ramp the flight bends along with the road, or it would end in a house
			const have = Math.atan2(k.vel.x, k.vel.y), g = clamp(wrapA(Math.atan2(tx - k.pos.x, tz - k.pos.z) - have), -1.4 * dt, 1.4 * dt), s = Math.sin(g), c = Math.cos(g), { x, y } = k.vel;
			k.vel.set(x * c + y * s, y * c - x * s); k.a += wrapA(have + g - k.a) * (1 - Math.exp(-6 * dt)); k.steer = 0; k.throttle = 1; k.nosOn = false; ai.still = 0; return;
		}
		const lock = (k.V.bike ? .5 : .6) / (1 + v * .035), bend = Math.abs(diff) > 1.5 ? Math.sign(diff) : 2 * Math.sin(diff) / reach;
		k.steer = clamp(-Math.atan(bend * k.V.wb) / lock, -1, 1);
		// speed: as fast as the line allows
		let want = P[Math.min(P.length - 1, ai.at + Math.round(v * .06 / STEP))].v;
		if (Math.abs(diff) > .7) want = Math.min(want, 6); // still turning round, in several goes if the street is too narrow
		if (Math.abs(diff) > 1.1 && v < 8 && ai.law && edge(k, ai, 1)) { ai.back = 1; ai.backSteer = Math.sign(diff); }
		if (!ai.joined) want = Math.min(want, 9);
		want = Math.min(want, ai.cap);
		if (!ai.gas) want = 0;
		k.throttle = want > v + 1 ? 1 : clamp((want - v) * .8, -1, 1);
		if (want < .5 && v < .6) k.throttle = 0;
		k.hand = !k.V.bike && !k.drift && k.throttle < -.6 && v > 10 && Math.abs(k.steer) < .18;
		// nitro on the straights
		if (k.V.nitro) { k.nos = Math.min(1, (k.nos ?? 1) + dt / 12); k.nosOn = k.throttle === 1 && want > v + 10 && v > Math.max(12, k.V.speed * .25) && Math.abs(diff) < .12 && k.nos > (k.nosOn ? 0 : .25); if (k.nosOn) k.nos = Math.max(0, k.nos - dt / (2.5 + k.V.nitro * .7)); } else k.nosOn = false;
		// going nowhere for a while
		ai.still = Math.abs(k.vf) < .8 && ai.cap > 2 ? (ai.still || 0) + dt : 0;
		if (ai.still > (want > 2 ? .8 : 2)) { ai.still = 0; ai.back = .9 + rand() * .7; ai.backSteer = Math.abs(diff) > .3 ? Math.sign(diff) : rand() < .5 ? -.6 : .6; }
	}
	return { drive };
}
