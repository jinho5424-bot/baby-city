// How the player's car drives: weight that shifts, tyres that grip up to a point and then slide, wet roads, and springs.
// Cars steered by the computer (traffic.js, wild.js, rally.js) keep the simple physics in Car.update; every car gets the springs.
//
// Axes: f = the car's nose, r = its right. u and v are the speed along those, w is how fast it turns to the right.
// Everything is per kilogram, so forces are accelerations (m/s²).
import * as THREE from 'three';
const G = 9.81, STEP = .005;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export const GEARS = [.15, .29, .46, .68, 1.08]; // top of each gear, as part of the top speed (the engine sound uses them too)

// ---------------------------------------------------------------- what a car is like. Works for any entry of VEHICLES; mass and drive are optional there
const specs = new WeakMap();
export const massOf = V => V.mass || (V.light ? 95 : V.bike ? 280 : Math.min(9000, 300 + V.L * V.W * V.H * 85));
export function specOf(V) {
	let s = specs.get(V); if (s) return s;
	const drive = V.bike ? 'R' : V.drive || 'F', front = V.front || (drive === 'F' ? .6 : V.model === 'hyper' || V.speed > 90 ? .44 : .52), tall = V.H / V.W;
	const soft = Math.pow(clamp(tall / .8, .65, 1.6), 1.5) / (1 + (V.susp || 0) * .07) * (1 - (V.set?.stiff || 0) * .09), brake = V.brake || 20;
	s = {
		drive, a: V.wb * (1 - front), b: V.wb * front, L: V.wb, h: V.H * .36,
		mu: (1 + .52 * Math.log(Math.max(V.grip, 3.5) / 5)) * (V.dry || 1),                 // how much the tyres hold: 1.1 for a hatchback, 2.2 with everything fitted
		muB: 1 + .38 * Math.max(0, Math.log2(brake / 20)), brake: brake * .62, // stronger brakes also heat the tyres into holding better
		abs: V.abs || 0, down: (V.down || (V.model === 'hyper' ? 7e-5 : 1.5e-5)) + (V.aero || 0) * 3e-5,
		turnIn: clamp(19 - massOf(V) / 700, 11, 18) * (1 + (V.set?.steer || 0) * .09), inertia: V.wb * V.wb * .25 * .9,
		electric: /전기/.test(V.name || ''), quick: V.acc > 18 || V.shift > 5, loose: (V.off || 0) + (V.tyre === 'loose' ? .34 : 0) - (V.set?.stiff || 0) * .012, rain: V.tyre === 'rain', bias: (V.set?.bias || 0) * .055, tail: V.tyre === 'drift' ? .85 : 1, launch: 1 + (V.launch || 0) * .1,
		soft, spring: 10 / Math.sqrt(soft), damp: clamp(.34 / Math.sqrt(soft) + (V.susp || 0) * .03, .24, .75),
	};
	specs.set(V, s); return s;
}
// a game car corners harder than a real one: sideways the tyres hold this much more than they do for braking and pulling away. BIKE: the same for motorcycles
export const CORNER = 1.45, BIKE = 1.3;
const PULL = .72; // the engines in VEHICLES are written for the simple physics; a real car has to be got moving

// how wet the road feels to these tyres. wet: 1 = dry, less = slippery
export const wetFor = (V, wet) => wet >= 1 ? wet : V.tyre === 'rain' ? 1 - (1 - wet) * .2 : V.tyre === 'slick' ? wet * wet * .94 : V.studs ? 1 - (1 - wet) * .2 : wet;
// a turbo needs revs and time before it pushes; c.psi: 0 to 1, c.blow: set when the driver lifts off a turbo that was pushing. Returns what the engine's force is multiplied by
export function spool(c, dt, u, maxS) {
	const T = c.V.turbo; if (!T) { c.psi = 0; return 1; }
	const g = c.gearN || 0, rev = clamp(Math.abs(u) / (maxS * GEARS[Math.min(4, g)]), 0, 1), th = Math.max(0, c.throttle || 0), was = c.psi || 0, to = th * (T.blow ? .25 + .75 * smooth(rev * 1.7) : 1);
	c.psi = was + (to - was) * (1 - Math.exp(-dt / (to > was ? T.lag : .12))); if (T.blow && th < .2 && (c.psiTh || 0) > .6 && was > .45) c.blow = was * T.blow; c.psiTh = th;
	return 1 + T.gain * c.psi;
}

// the engine: torque falls off with speed, and there is a short gap at every gear change
function engine(c, s, u, maxS, boost, dt) {
	const th = c.thr = (c.thr || 0) + ((c.throttle || 0) - (c.thr || 0)) * (1 - Math.exp(-dt * (s.electric ? 14 : 7)));
	if (!s.electric) {
		let g = c.gearN || 0; const v = Math.abs(u); while (g < 4 && v > maxS * GEARS[g] * .97) g++; while (g > 0 && v < maxS * GEARS[g - 1] * .72) g--;
		if (g > (c.gearN || 0) && th > .5) c.shiftT = s.quick ? .07 : .2 - (c.V.shift || 0) * .02; c.gearN = g;
	}
	c.shiftT = Math.max(0, (c.shiftT || 0) - dt);
	const x = Math.max(0, u) / maxS; boost *= spool(c, dt, u, maxS);
	return x >= 1 ? 0 : c.V.acc * PULL * boost * th * (1 - x * .65) * (c.shiftT > 0 ? .2 : 1);
}

// one frame of a car on its tyres. o: { surface: { mu, rough, soft }, wet, maxS, boost, hold (driving skill) }
export function stepCar(c, dt, o) {
	const V = c.V, s = specOf(V), sin = Math.sin(c.a), cos = Math.cos(c.a);
	let u = c.vel.x * sin + c.vel.y * cos, v = -c.vel.x * cos + c.vel.y * sin, w = c.yawV || 0;
	const ground = o.surface.mu < 1 ? Math.min(1, o.surface.mu + s.loose) : 1, flood = o.wet < 1 && !s.rain && o.surface.mu === 1 ? 1 - .22 * smooth((Math.abs(u) - 22) / 22) : 1; // fast on a wet road the tyres start to float
	const mu = s.mu * (o.hold || 1) * ground * o.wet * flood, grav = G + s.down * G * u * u;
	const back = c.gear === 'R', pull = c.gear === 'D' || back ? engine(c, s, back ? -u * 8 : u, o.maxS, o.boost, dt) : (c.thr = 0);
	c.brk = (c.brk || 0) + ((c.brakeIn || 0) - (c.brk || 0)) * (1 - Math.exp(-dt * 11));
	const speed0 = Math.hypot(u, v); let skid = 0, spin = 0, ax = c.axS || 0, ay = 0;
	// steering: a key is all or nothing, so full lock means "as much as the tyres can use at this speed", and a bit more on a slippery road
	const reach = Math.min(.6, Math.atan(s.L * s.mu * CORNER * G / Math.max(u * u, 1)) + .15 + (c.hand ? .08 : 0));
	const beta0 = speed0 > 3 && u > 0 ? Math.atan2(v, u) : 0, catching = Math.abs(beta0) > .1 ? beta0 * (c.drift ? .8 : .5) : 0; // hands let the wheel run back towards where the car is sliding
	const aim = clamp((c.steer || 0) * reach + catching, -.62, .62);
	c.steerA += (aim - c.steerA) * (1 - Math.exp(-dt * (Math.abs(aim) < Math.abs(c.steerA) || c.drift ? Math.max(14, s.turnIn) : s.turnIn)));
	const bite = c.hand || c.drift ? 1.1 : CORNER; // the tail still comes out when it is asked to
	const n = Math.max(1, Math.ceil(dt / STEP)), h = dt / n, d = c.steerA, cd = Math.cos(d), sd = Math.sin(d), way = u < -.3 ? -1 : 1;
	for (let i = 0; i < n; i++) {
		const slide = Math.hypot(u, v) > 5 && u > 0 ? Math.atan2(v, u) : 0, esc = c.hand || c.drift ? 0 : smooth((Math.abs(slide) - .07) / .1); // stability control: eases off the gas and straightens the car before the tail comes round
		// weight on the axles: braking loads the front, pulling away the rear
		const shift = clamp(ax * s.h / s.L, -.42 * G, .42 * G), nf = grav * s.b / s.L - shift, nr = grav * s.a / s.L + shift, Lf = mu * nf, Lr = mu * nr * s.tail;
		// along the car
		let ff = 0, fr = 0, holdF = 1, holdR = 1; const au = Math.abs(u), dir = Math.sign(u) || 1;
		if (pull > 0) {
			const want = back ? (u > -11 ? -Math.max(pull, 3) : 0) : pull * (1 - .85 * esc), share = s.drive === 'F' ? 1 : s.drive === 'R' ? 0 : .45;
			const sideF = c.useF || 0, sideR = c.useR || 0, give = (F, L, side) => { // traction control: what the corner needs comes first, unless the tail is out on purpose
				if (!F) return 0; const cap = L * (au < 14 ? s.launch : 1) * (c.drift || c.hand ? .9 : Math.sqrt(Math.max(.25, 1 - side * side * .95))); if (Math.abs(F) > cap) { if (au < 9 || c.drift) spin = Math.max(spin, clamp(Math.abs(F) / cap - 1, 0, 1)); return cap * Math.sign(F); } return F;
			};
			ff = give(want * share, Lf, sideF); fr = give(want * (1 - share), Lr, sideR);
		}
		if (c.brk > .02 && au > .05) {
			const lim = (Lf + Lr) * s.muB * .93, ask = s.brake * c.brk, k = Math.min(ask, lim) / (Lf + Lr);
			ff = -dir * k * Lf * (1 + s.bias); fr = -dir * k * (Lr - Lf * s.bias);
			if (ask > lim * .97 && au > 3) { const q = .5 + s.abs * .09; holdF = q; holdR = Math.min(1, q + .22); skid = Math.max(skid, (1 - q) * 1.1); } // on the limit: the wheels nearly lock and the car steers badly
		}
		if (c.hand && au > .05) { fr = -dir * Lr * .72; holdR = Math.min(holdR, .34); skid = Math.max(skid, clamp(speed0 / 10, 0, 1) * .8); }
		// across the car: the tyre bites harder the more it slips, up to about 8 degrees, and lets go slowly after that
		const vf = v + w * s.a, vr = v - w * s.b, base = Math.max(au, 1.2), sf = d * way - Math.atan2(vf, base), sr = -Math.atan2(vr, base);
		const rest = (F, L, m) => Math.sqrt(Math.max(.16, 1 - Math.min(1, (F / (L * m)) ** 2)));
		const yf = Math.sin(1.42 * Math.atan(11.5 * sf)) * Lf * bite * (holdF < 1 ? holdF : rest(ff, Lf, s.muB)), yr = Math.sin(1.42 * Math.atan(13.5 * sr)) * Lr * bite * (holdR < 1 ? holdR : rest(fr, Lr, s.muB)) * (c.drift && !c.hand ? .86 : 1);
		c.useF = Math.min(1, Math.abs(yf) / (Lf * bite)); c.useR = Math.min(1, Math.abs(yr) / (Lr * bite));
		// air, rolling and the engine holding back
		const drag = V.acc * PULL * .3 * (u / o.maxS) ** 2 + (V.airbrake && c.brk > .5 && u > 25 ? u * .12 * V.airbrake : 0) + (V.chute && c.brk > .5 && u > 42 ? u * .9 : 0);
		const roll = .35 + (pull > 0 ? 0 : c.gear === 'N' ? 0 : .9) + (o.surface.soft || 0) * Math.min(1, au / 6) + (c.gear === 'P' ? 12 : 0);
		let du = ff * cd - yf * sd * way * (c.drift ? 1 : .6) + fr; const dv = yf * cd + ff * sd + yr;
		ax += (du - ax) * (1 - Math.exp(-h * 9)); // the body needs a moment to lean onto its springs
		ay = dv;
		const slow = (drag + roll) * h, u0 = u;
		u += (du + v * w) * h; u -= Math.sign(u) * Math.min(Math.abs(u), slow);
		if ((c.brk > .02 || c.hand) && !(pull > 0) && u0 * u < 0) u = 0; // brakes stop a car, they don't push it back
		v += (dv - u0 * w) * h; w += (s.a * (yf * cd + ff * sd) - s.b * yr) / (s.inertia * (c.hand || c.drift ? 1.25 : 1)) * h;
		// stability: damp a turn that is more than the road allows, unless the driver is sliding on purpose
		if (!c.hand && !c.drift) { const most = mu * CORNER * G / Math.max(au, 4); if (Math.abs(w) > most) w += (Math.sign(w) * most - w) * (1 - Math.exp(-h * 5)); w += slide * 5 * esc * h * 2; } else w *= Math.exp(-h * (c.hand ? .5 : 1.5));
		// walking pace: no tyre slip to speak of, the car simply follows its wheels
		const roll0 = 1 - smooth((Math.hypot(u, v) - 1.5) / 4); if (roll0 > 0) { const wk = u * Math.tan(d) / s.L, k = roll0 * (1 - Math.exp(-h * 16)); w += (wk - w) * k; v += (wk * s.b - v) * k; }
		c.a -= w * h;
	}
	const speed = Math.hypot(u, v), beta = speed > 1 ? Math.atan2(v, Math.max(Math.abs(u), .1)) : 0, S = Math.sin(c.a), C = Math.cos(c.a);
	if (c.hand && !pull && speed < .25 || c.gear === 'P' && speed < .4) { u = v = w = 0; }
	// sliding on purpose, or by accident: counts for points, smoke and the way the wheel is caught
	if (!c.drift && speed > 7 && u > 0 && Math.abs(beta) > .2) { c.drift = 1; c.driftT = 0; } else if (c.drift && (speed < 4.5 || Math.abs(beta) < .08 && !c.hand && c.driftT > .3)) c.drift = 0;
	if (c.drift) c.driftT = (c.driftT || 0) + dt;
	const over = Math.max(Math.abs(c.steerA * way - Math.atan2(v + w * s.a, Math.max(Math.abs(u), 1.2))), Math.abs(Math.atan2(v - w * s.b, Math.max(Math.abs(u), 1.2)))); // slip of the worse axle
	if (speed > 5) skid = Math.max(skid, smooth((over - .13) / .2)); skid = Math.max(skid, spin * .8);
	c.skid = (c.skid || 0) + ((o.surface.mu < 1 ? skid * .25 : skid) - (c.skid || 0)) * (1 - Math.exp(-dt * 14)); c.slideNow = skid; c.spinNow = spin;
	c.vel.set(S * u - C * v, C * u + S * v); c.vf = u; c.yawV = w; c.slip = beta; c.axS = ax; c.latA = speed > 1 ? ay : 0;
}

// motorcycles don't slide: they lean, and can turn no tighter than the tyres hold
export function stepBike(c, dt, o) {
	const V = c.V, s = specOf(V), sin = Math.sin(c.a), cos = Math.cos(c.a), back = c.gear === 'R'; let u = c.vel.x * sin + c.vel.y * cos, v = -c.vel.x * cos + c.vel.y * sin;
	const mu = s.mu * (o.hold || 1) * (o.surface.mu < 1 ? o.surface.mu : 1) * o.wet, pull = c.gear === 'D' || back ? engine(c, s, back ? -u * 12 : u, o.maxS, o.boost, dt) : (c.thr = 0), u0 = u;
	c.brk = (c.brk || 0) + ((c.brakeIn || 0) - (c.brk || 0)) * (1 - Math.exp(-dt * 9));
	if (pull > 0) u += back ? (u > -2.5 ? -2 * dt : 0) : Math.min(pull, mu * G * .85) * dt;
	const slow = Math.min(s.brake * c.brk, mu * s.muB * G * .85) + (c.hand ? mu * G * .4 : 0) + V.acc * PULL * .3 * (u / o.maxS) ** 2 + .3 + (pull > 0 ? 0 : .9) + (o.surface.soft || 0) + (c.gear === 'P' ? 12 : 0);
	u -= Math.sign(u) * Math.min(Math.abs(u), slow * dt);
	const most = Math.atan(V.wb * mu * BIKE * G * .92 / Math.max(u * u, 1)); c.steerA += ((c.steer || 0) * Math.min(.5, most) - c.steerA) * (1 - Math.exp(-dt * 11));
	const w = u * Math.tan(c.steerA) / V.wb; v *= Math.exp(-dt * 9 * mu); c.a -= w * dt;
	const S = Math.sin(c.a), C = Math.cos(c.a); c.vel.set(S * u - C * v, C * u + S * v);
	c.vf = u; c.yawV = 0; c.drift = 0; c.slip = Math.atan2(v, Math.max(Math.abs(u), .1)); c.latA = w * u; c.axS = (u - u0) / Math.max(dt, 1e-3);
	const lock = c.hand || s.brake * c.brk > mu * s.muB * G * .85; c.slideNow = lock && u > 5 ? .5 : 0; c.skid = (c.skid || 0) + (c.slideNow - (c.skid || 0)) * (1 - Math.exp(-dt * 14));
}

// a knock away from the middle turns the car round. (nx, nz) is the push on it, at the point (x, z), dv how strong
export function knock(c, x, z, nx, nz, dv) {
	if (c.V.bike || c.V.light) return; const rx = x - c.pos.x, rz = z - c.pos.z, k = specOf(c.V).inertia * 1.6;
	c.yawV = clamp((c.yawV || 0) - (rz * nx - rx * nz) * dv / k, -5, 5);
}

// ---------------------------------------------------------------- springs
// Moves the body on its springs and the wheels over kerbs and bumps. ax, ay: how hard the car pulls along and across (m/s²)
// ground(x, z) is only given close to the camera; rough: how uneven the ground is there
export function suspend(c, dt, ax, ay, ground, rough = 0) {
	const u = c.obj.userData, V = c.V, s = specOf(V), q = c.sus ||= { y: 0, vy: 0, p: 0, vp: 0, r: 0, vr: 0, run: Math.random() * 50, k: false };
	if (dt <= 0) return; ax = clamp(ax, -16, 16); ay = clamp(ay, -16, 16);
	if (V.bike) { // the whole machine leans into the turn
		const lean = clamp(Math.atan(ay / G), -.95, .95), k = 1 - Math.exp(-7 * dt); c.roll += (lean - c.roll) * k; q.p += (clamp(-ax * .006, -.07, .07) - q.p) * k; c.pitch = q.p; return;
	}
	let hy = 0, hp = 0, hr = 0;
	if (ground) {
		const S = Math.sin(c.a), C = Math.cos(c.a), t = Math.sin(c.tilt || 0), ws = u.wheels, n = ws.length; q.run += Math.abs(c.vf) * dt; let F = 0, B = 0, Lf = 0, R = 0;
		for (let i = 0; i < n; i++) {
			const w = ws[i], x = w.pivot.position.x, z = w.pivot.position.z, m = q.run - z, side = x > 0 ? 7.3 : 0;
			const bump = rough * (Math.sin(m * 1.9 + side) * .5 + Math.sin(m * 4.7 + side * 2) * .3 + Math.sin(m * .61 + side * 3) * .6);
			const want = clamp(ground(c.pos.x + x * C + z * S, c.pos.z - x * S + z * C) - (c.pos.y + t * z), -.16, .16) + (Math.abs(c.vf) > .5 ? bump : 0), was = w.sus || 0;
			w.sus = was + (want - was) * (1 - Math.exp(-dt * 34)); w.pivot.position.y += w.sus - was; hy += w.sus / n; if (z > 0) F += w.sus / 2; else B += w.sus / 2; if (x > 0) Lf += w.sus / 2; else R += w.sus / 2;
		}
		hp = (B - F) / V.wb; hr = (Lf - R) / (V.W * .84); q.k = true;
	} else if (q.k) { for (const w of u.wheels) { w.pivot.position.y -= w.sus || 0; w.sus = 0; } q.k = false; }
	const n = Math.max(1, Math.ceil(dt / .012)), h = dt / n, k = s.spring * s.spring, d = 2 * s.damp * s.spring;
	const tp = clamp(-ax * .0044 * s.soft, -.085, .085) + hp, tr = clamp(-ay * .0062 * s.soft, -.12, .12) + hr;
	for (let i = 0; i < n; i++) {
		q.vy += (k * 1.3 * (hy - q.y) - d * 1.15 * q.vy) * h; q.y += q.vy * h; q.vp += (k * (tp - q.p) - d * q.vp) * h; q.p += q.vp * h; q.vr += (k * (tr - q.r) - d * q.vr) * h; q.r += q.vr * h;
	}
	q.y = clamp(q.y, -.14, .2); c.pitch = q.p = clamp(q.p, -.2, .2); c.roll = q.r = clamp(q.r, -.22, .22);
}

// ---------------------------------------------------------------- black marks on the road: one mesh, the oldest pieces are used again
export function createMarks(scene, max = 700) {
	const pos = new Float32Array(max * 12), col = new Float32Array(max * 16), idx = new Uint32Array(max * 6), geo = new THREE.BufferGeometry();
	for (let i = 0; i < max; i++) idx.set([0, 1, 2, 2, 1, 3].map(k => k + i * 4), i * 6);
	const P = new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage), K = new THREE.BufferAttribute(col, 4).setUsage(THREE.DynamicDrawUsage);
	geo.setAttribute('position', P); geo.setAttribute('color', K); geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.setDrawRange(0, 0);
	const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
	mesh.frustumCulled = false; mesh.visible = false; mesh.userData.skip = true; mesh.renderOrder = 1; scene.add(mesh);
	let at = 0, used = 0;
	return {
		mesh,
		// c: the car, y(x, z): height of the drawn road, dark: 0-1, all: every wheel or only the rear ones
		lay(c, y, dark, all, wide = .2) {
			const T = c.trail ||= [], S = Math.sin(c.a), C = Math.cos(c.a);
			c.obj.userData.wheels.forEach((w, i) => {
				if (dark < .12 || !all && w.pivot.position.z > 0) { T[i] = null; return; }
				const px = w.pivot.position.x, pz = w.pivot.position.z, x = c.pos.x + px * C + pz * S, z = c.pos.z - px * S + pz * C, o = T[i]; if (!o) { T[i] = { x, z, k: 0 }; return; }
				const dx = x - o.x, dz = z - o.z, l = Math.hypot(dx, dz); if (l < .3) return; if (l > 4) { T[i] = { x, z, k: 0 }; return; }
				const ox = -dz / l * wide / 2, oz = dx / l * wide / 2, a = o.e || [o.x - ox, o.z - oz, o.x + ox, o.z + oz], b = [x - ox, z - oz, x + ox, z + oz], k = Math.min(.55, dark * .6), j = at * 12;
				[a[0], y(a[0], a[1]), a[1], a[2], y(a[2], a[3]), a[3], b[0], y(b[0], b[1]), b[1], b[2], y(b[2], b[3]), b[3]].forEach((q, n) => { pos[j + n] = q; });
				for (let n = 0; n < 4; n++) col.set([.012, .012, .013, n < 2 ? o.k : k], at * 16 + n * 4);
				P.addUpdateRange(j, 12); K.addUpdateRange(at * 16, 16); P.needsUpdate = K.needsUpdate = true;
				at = (at + 1) % max; used = Math.min(max, used + 1); geo.setDrawRange(0, used * 6); mesh.visible = true; T[i] = { x, z, k, e: b };
			});
		},
	};
}
