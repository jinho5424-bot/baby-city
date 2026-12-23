// Wheelies on everything with two wheels: hold C (or the 윌리 button), let go and the front comes down again.
// c.wh is how far the front is up, in radians. The machine turns round its rear axle, so the rear wheel stays on the road.
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), COUNTS = .2; // radians from which it counts as a wheelie
// how high each one goes: light and strong is high, long and heavy is low
const HIGH = { bicycle: .74, kick: .5, street: .8, superbike: .88, cruiser: .56, scooter: .6 };
const highest = V => HIGH[V.light || V.real] ?? .6;

// one frame. c.pull: the rider is pulling. Returns what has just ended: { hit: how hard the wheel landed, m, t: length of the wheelie }, or null
export function step(c, dt) {
	let w = c.wh || 0, q = c.whV || 0; if (!w && !c.pull) return null;
	const pull = c.pull && c.driver && !c.wrecked && !c.toss && !c.air && !c.hand && c.gear !== 'R' && c.vf > (w ? 1 : 1.6);
	if (pull) {
		c.whT = (c.whT || 0) + dt; // it never stands quite still: the rider keeps catching the balance
		const aim = highest(c.V) + (c.throttle > 0 ? .08 : 0) - (c.brakeIn || 0) * .4 + Math.sin(c.whT * 2.3) * .03 + Math.sin(c.whT * 5.1) * .012;
		q += ((aim - w) * 15 - q * 5.6) * dt;
	} else q -= (5.5 * Math.cos(w) + (c.brakeIn || 0) * 4 + q * .8) * dt;
	w = clamp(w + q * dt, 0, 1.15);
	if (w > COUNTS) { c.whM = (c.whM || 0) + Math.abs(c.vf) * dt; c.whS = (c.whS || 0) + dt; }
	let end = null;
	if (!w) { end = { hit: Math.max(0, -q), m: c.whM || 0, t: c.whS || 0 }; q = c.whM = c.whS = c.whT = 0; }
	c.wh = w; c.whV = q; return end;
}
// with the front wheel in the air one only steers by leaning
export const steering = c => 1 - .55 * Math.min(1, (c.wh || 0) / .35);

// tips the model back round its rear axle. Call it after position and rotation are set; tilt: the slope of the hill
export function raise(o, a, w, tilt = 0) {
	if (!w) return; const p = o.userData.wheels.find(q => !q.front)?.pivot.position; if (!p) return;
	const s0 = Math.sin(tilt), c0 = Math.cos(tilt), s1 = Math.sin(tilt + w), c1 = Math.cos(tilt + w);
	const dy = p.y * (c0 - c1) + p.z * (s0 - s1), dz = p.y * (s1 - s0) + p.z * (c0 - c1);
	o.position.x += Math.sin(a) * dz; o.position.y += dy; o.position.z += Math.cos(a) * dz; o.rotation.x = -(tilt + w);
}
