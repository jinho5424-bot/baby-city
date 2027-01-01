// How the small ones live: butterflies flit from flower to flower, dragonflies dart and hang in the air, cicadas and beetles sit on trunks,
// grasshoppers and frogs leap away, snakes wind through the grass, crabs run sideways to the sea. What they look like is in smallkinds.js.
// Only what is within some thirty metres exists; a kind that has gone takes its shape and its picture with it. All of it is part of animals.js.
// Whoever comes slowly can catch one with F; it goes in the book (S.hunt.dex[id] = { n, best: centimetres }) and the finder is paid at once.
import * as THREE from 'three';
import { SMALL, GLOW, makeKind } from './smallkinds.js';
import { did } from './daily.js';
const V3 = THREE.Vector3, { sin, cos, hypot, atan2, abs, min, max, PI, random: rnd } = Math, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrap = a => atan2(sin(a), cos(a));
const HOMES = {}; for (const [id, K] of Object.entries(SMALL)) for (const q of K.at.split(' ')) { const [, place, n] = q.match(/^([a-z]+)([\d.]+)$/); (HOMES[place] ||= []).push([id, +n]); }
const FLY = { flit: { v: 1.5, beat: 9, amp: 1.05, rest: .25, hi: 1.6, turn: 3.2 }, dart: { v: 6, beat: 70, amp: .22, rest: .05, hi: 2.2, turn: 9 }, buzz: { v: 2.4, beat: 95, amp: .6, hi: 1.3, turn: 7 }, hover: { v: 4, beat: 90, amp: .6, hi: 1.2, turn: 8 }, glow: { v: .6, beat: 60, amp: .7, hi: 1.7, turn: 1.6 } };
const CAP = 10, LEG = { crawl: 16, line: 22, side: 24 };

export function createBugs(c) { // c: what animals.js was given, and { free, unseen, voice, book }
	const list = [], kinds = new Map(), { S, game, scene } = c, _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _s = new V3(), _x = new V3(), _y = new V3(), _z = new V3(); let lookT = 1, tick = 0, halo = null, bit = -9;
	const groups = () => new Set(list.map(b => b.herd)).size, me = () => c.player().pos;
	const roll = L => { let s = 0; for (const q of L) s += q[1]; let r = rnd() * s; for (const q of L) if ((r -= q[1]) <= 0) return q[0]; return L[0][0]; };
	function populate(dark) {
		const p = me(), most = c.mobile ? 4 : c.low() ? 5 : 8; if (groups() >= most) return; if (c.ride() && hypot(c.ride().vel?.x || 0, c.ride().vel?.y || 0) > 9) return; const storm = ['rain', 'storm', 'typhoon', 'snow', 'blizzard'].includes(S.weather);
		for (let t = 0; t < 6; t++) { const a = rnd() * 6.283, d = 6 + rnd() * 17, x = p.x + sin(a) * d, z = p.z + cos(a) * d, L = HOMES[c.land(x, z)]; if (!L) continue; if (d < 15 && !c.unseen(x, z, d)) continue; const ok = L.filter(([k]) => { const K = SMALL[k]; return !(K.day && dark || K.night && !dark || storm && (FLY[K.m] || K.m === 'trunk') || kinds.has(k)); }); if (!ok.length) continue; spawn(roll(ok), x, z); return; }
	}
	function spawn(id, x, z, n) { // n: for tests
		const K = SMALL[id]; if (!K) return []; let bark = null; if (K.m === 'trunk') { const L = c.solids(x, z, 12).filter(s => s.kind === 'trunk' && s.x1 - s.x0 < 1.2); if (!L.length) return []; bark = L[rnd() * L.length | 0]; } else if (!c.free(x, z, .3)) return [];
		let k = kinds.get(id); if (!k) { k = makeKind(id, CAP); k.idle = 0; kinds.set(id, k); scene.add(k.mesh); } const m = n || K.n[0] + (rnd() * (K.n[1] - K.n[0] + 1) | 0), herd = { x, z, a: rnd() * 6.283 }, out = [], have = list.filter(b => b.id === id).length;
		for (let i = 0; i < m && have + i < CAP; i++) {
			const a = rnd() * 6.283, r = K.m === 'line' ? 0 : K.m === 'glow' ? rnd() * 6 : rnd() * 2.6, X = x + sin(a) * r, Z = z + cos(a) * r, u = rnd(), b = { id, K, k, herd, i, p: new V3(X, 0, Z), v: new V3(), yaw: rnd() * 6.283, pitch: 0, bank: 0, t: rnd() * 3, act: 'sit', flap: 0, fold: 1, ph: rnd() * 6, legs: rnd() * 6, w: 0, r: rnd(), scale: K.size * (.84 + .36 * u), cm: Math.round(K.size * (.84 + .36 * u) * 1000) / 10 * (K.glow || K.size < .04 ? .5 : 1), hp: K.hp || 0, vy: 0 };
			b.cm = Math.round(b.cm * 10) / 10; if (bark) { b.bark = bark; b.a = rnd() * 6.283; b.h = .7 + rnd() * .8; b.g = c.ground((bark.x0 + bark.x1) / 2, (bark.z0 + bark.z1) / 2, 1e3); b.head = rnd() < .8 ? 1 : -1; } else if (!c.free(X, Z, .1)) continue; b.p.y = floor(b, 1e3); if (FLY[K.m]) { b.act = 'fly'; b.p.y += .5 + rnd(); aim(b); } list.push(b); out.push(b);
		} return out;
	}
	const floor = (b, y = b.p.y) => b.K.m === 'skate' || b.K.m === 'swim' || c.land(b.p.x, b.p.z) === 'water' ? c.water(b.p.x, b.p.z) : c.ground(b.p.x, b.p.z, y);
	function aim(b, from) { const F = FLY[b.K.m] || FLY.buzz, h = b.herd, a = rnd() * 6.283, r = b.K.m === 'buzz' ? 1.6 : b.K.m === 'dart' ? 4.5 : 3.4; b.to ||= new V3(); if (from) { const d = atan2(b.p.x - from.x, b.p.z - from.z) + (rnd() - .5); b.to.set(b.p.x + sin(d) * 7, 0, b.p.z + cos(d) * 7); h.x += sin(d) * 2; h.z += cos(d) * 2; } else b.to.set(h.x + sin(a) * r * rnd(), 0, h.z + cos(a) * r * rnd()); b.lift = .35 + rnd() * F.hi * (from ? 1.5 : 1); b.to.y = c.ground(b.to.x, b.to.z, b.p.y + .5) + b.lift; }
	const kill = (b, gone) => { if (gone) { const i = list.indexOf(b); if (i >= 0) list.splice(i, 1); return; } b.act = 'dead'; b.t = 0; b.bark = null; b.flap = b.K.m === 'flit' ? .2 : 0; };

	// ---------------------------------------------------------------- one of them
	function step(b, dt, dark) {
		const { K } = b, p = me(), dx = b.p.x - p.x, dz = b.p.z - p.z, d = hypot(dx, dz, (b.p.y - p.y - .8) * .5), q = c.player().vel, sp = c.ride() ? 9 : hypot(q.x, q.z), shy = (K.shy || (FLY[K.m] ? 1.9 : K.m === 'hop' ? 2.4 : 1.6)) * (c.sneak() ? .36 : sp > 4.2 ? 1.9 : sp > 1.9 ? 1.1 : .42), near = d < shy && !c.player().dead; b.d = d; b.t -= dt;
		if (b.act === 'dead') { b.vy -= 9 * dt; b.p.y = max(floor(b) + .004, b.p.y + b.vy * dt); b.roll = min(PI, (b.roll || 0) + dt * 9); b.fold += (.6 - b.fold) * min(1, dt * 4); b.w *= .9; if (b.t < -9) kill(b, true); return; }
		if (K.sting && d < (K.angry ? 2.6 : .95) && game.time - bit > 2.5 && !c.ride() && c.quiet() !== 'peace' && (K.angry || sp > 1.9 || b.hurt)) { if (!K.angry || d < .9) { bit = game.time; c.hurt(K.sting, false, b.p); c.toast(`${K.name}에게 ${K.f === 'bee' ? '쏘였어요' : '물렸어요'}!`); if (K.id === 'bee') kill(b); } else if (b.to) { b.to.copy(p); b.to.y += 1.4; b.act = 'fly'; b.t = .5; } }
		const F = FLY[K.m] || b.bark === undefined && null || b.loose && FLY.buzz;
		if (F && b.act === 'fly') { fly(b, F, dt, near, dark); return; }
		if (F && b.act === 'sit') { b.fold += ((K.up ? .5 : K.f === 'butterfly' || K.m === 'dart' ? 0 : 1) - b.fold) * min(1, dt * 8); b.flap += ((K.f === 'butterfly' ? K.moth ? .08 : .75 + .6 * sin(game.time * 1.3 + b.r * 9) : K.up ? .9 : .05) - b.flap) * min(1, dt * 6); b.pitch *= .9; b.bank = 0; if (near || b.t <= 0) { b.act = 'fly'; b.t = 3 + rnd() * 6; aim(b, near ? p : null); } return; }
		if (b.bark) { b.fold = 1; b.flap = K.f === 'cicada' ? -.04 : 0; if (near && K.f !== 'beetle' || near && sp > 4.2) { b.bark = null; b.loose = true; b.act = 'fly'; b.t = 2.2; aim(b, p); b.to.y += 2; if (K.song) c.voice(K.song, b.p, .7); } else if (b.t <= 0 && K.f === 'beetle') { b.h = clamp(b.h + b.head * .05 * dt * 2, .5, 1.6); b.legs += dt * 5; if (b.t < -3) { b.t = 4 + rnd() * 9; } } return; }
		b.fold = 1;
		if (K.m === 'hop') { if (b.air > 0 || b.vy > 0) { b.vy -= 9.8 * dt; b.p.x += b.v.x * dt; b.p.z += b.v.z * dt; b.p.y += b.vy * dt; const g = floor(b); b.w = clamp(b.w - dt * 1.1, .15, 1); b.pitch = -b.vy * .12; if (b.p.y <= g && b.vy < 0) { b.p.y = g; b.air = b.vy = 0; b.w = .5; b.pitch = 0; b.t = .6 + rnd() * 5; } return; } b.w *= Math.exp(-9 * dt); if (near || b.t <= 0) { const a = near ? atan2(dx, dz) + (rnd() - .5) * 1.1 : rnd() < .5 ? atan2(b.herd.x - b.p.x, b.herd.z - b.p.z) : rnd() * 6.283, J = (K.jump || 1) * (near ? 1 : .55); if (!c.free(b.p.x + sin(a) * J, b.p.z + cos(a) * J, .15)) { b.t = .2; return; } b.yaw = a; b.vy = 2.6 * J ** .5 * (near ? 1 : .75); b.v.set(sin(a) * 2.5 * J, 0, cos(a) * 2.5 * J); b.air = 1; b.w = 1; b.t = 1; } return; }
		// those that walk, wind or glide over the water
		const skate = K.m === 'skate' || K.m === 'swim'; if (b.t <= 0) { b.go = !b.go; b.t = K.m === 'line' ? 9 : b.go ? 1 + rnd() * 4 : K.m === 'slide' ? 1 + rnd() * 2 : .6 + rnd() * 5; b.dir = hypot(b.p.x - b.herd.x, b.p.z - b.herd.z) > 4 ? atan2(b.herd.x - b.p.x, b.herd.z - b.p.z) : b.yaw + (rnd() - .5) * 2; }
		if (K.m === 'line') { const L = b.i ? list.find(o => o.herd === b.herd && o.i === b.i - 1 && o.act !== 'dead') : null; if (L) { const X = L.p.x - b.p.x, Z = L.p.z - b.p.z, D = hypot(X, Z); b.dir = atan2(X, Z); b.go = D > .045; } else { b.go = true; if (b.t > 8.9) b.dir = b.yaw + (rnd() - .5); } }
		let v = b.go ? K.v || .2 : 0; const run = near && !K.hp || near && sp > 1.9; if (run && K.m !== 'line') { v = max(K.v || .2, .05) * (K.m === 'slide' ? 2.4 : 2.2); b.dir = atan2(dx, dz); b.go = true; b.t = max(b.t, .6); if (K.song === 'rattle' && rnd() < dt * 1.5) c.voice('rattle', b.p, 1); }
		if (skate) { b.push = max(0, (b.push || 0) - dt * 2.2); if (rnd() < dt * (run ? 5 : .8)) { b.push = 1; b.dir = run ? b.dir : b.yaw + (rnd() - .5) * 2.4; b.yaw = b.dir; } v = b.push * (K.m === 'swim' ? .5 : .9); b.legs += v * dt * 9; }
		if (v > 0) { const turn = K.m === 'side' ? 9 : run ? 8 : 2.4; b.yaw += clamp(wrap((b.dir ?? b.yaw) + (K.m === 'side' ? PI / 2 : 0) - b.yaw), -turn * dt, turn * dt); const a = K.m === 'side' ? b.yaw - PI / 2 : b.yaw, s = K.back ? -1 : 1, X = b.p.x + sin(a) * v * dt * s, Z = b.p.z + cos(a) * v * dt * s; if (c.free(X, Z, .04) && (skate ? c.land(X, Z) === 'water' : c.dry(X, Z) || K.f === 'turtle')) { b.p.x = X; b.p.z = Z; } else { b.dir = b.yaw + 2 + rnd(); b.yaw = skate ? b.dir : b.yaw; b.t = 1; } const k = K.m === 'slide' ? 19 / b.scale : K.f === 'centipede' ? 14 / b.scale : LEG[K.m] ? 7 / b.scale : 5; if (!skate) b.legs += v * dt * k; }
		const g = floor(b); b.p.y += abs(g - b.p.y) > .6 ? g - b.p.y : (g - b.p.y) * min(1, dt * 16); if (b.near2 && !skate) { const l = .06 + b.scale * .5, h = c.ground(b.p.x + sin(b.yaw) * l, b.p.z + cos(b.yaw) * l, b.p.y) - c.ground(b.p.x - sin(b.yaw) * l, b.p.z - cos(b.yaw) * l, b.p.y); b.pitch += (clamp(-h / (2 * l), -.9, .9) - b.pitch) * min(1, dt * 8); }
	}
	function fly(b, F, dt, near, dark) {
		const { K } = b, X = b.to.x - b.p.x, Y = b.to.y - b.p.y, Z = b.to.z - b.p.z, l = hypot(X, Y, Z) || 1, flit = K.m === 'flit', fast = near ? 1.9 : 1; let v = F.v * fast * (K.size > .12 && flit ? 1.25 : 1); if (K.m === 'dart' || K.m === 'hover') { b.hang = max(0, (b.hang || 0) - dt); if (l < .25 && b.hang <= 0) { b.hang = .5 + rnd() * 2; aim(b); } if (b.hang > 0 && !near) v = .15; }
		const k = min(1, dt * (flit ? 2.6 : 5)); b.v.x += (X / l * v - b.v.x) * k; b.v.z += (Z / l * v - b.v.z) * k; b.v.y += (clamp(Y * 1.6, -1.2, 1.6) - b.v.y) * k; b.p.addScaledVector(b.v, dt); const beat = F.beat * (K.size > .12 && flit ? .7 : 1); b.ph += dt * beat * (flit ? .8 + .5 * sin(game.time * 2 + b.r * 20) : 1);
		if (flit) { b.p.y += cos(b.ph) * dt * .7; b.p.x += sin(game.time * 5.1 + b.r * 30) * dt * .5; b.p.z += cos(game.time * 4.3 + b.r * 50) * dt * .5; } if (K.m === 'buzz') { b.p.x += sin(game.time * 9 + b.r * 30) * dt * .7; b.p.y += sin(game.time * 7 + b.r * 9) * dt * .4; }
		const g = floor(b); if (b.p.y < g + .06) { b.p.y = g + .06; b.v.y = max(0, b.v.y); } const sp = hypot(b.v.x, b.v.z); if (sp > .2) { const a = atan2(b.v.x, b.v.z), dw = wrap(a - b.yaw); b.yaw += clamp(dw, -F.turn * dt, F.turn * dt); b.bank += (clamp(-dw * .8, -.7, .7) - b.bank) * min(1, dt * 5); } b.pitch += ((flit ? -.35 : K.m === 'buzz' || K.m === 'glow' ? -.3 : 0) - b.pitch) * min(1, dt * 4); b.fold += (0 - b.fold) * min(1, dt * 14); b.flap = sin(b.ph) * F.amp + F.amp * (flit ? .35 : .1);
		if (K.glow) { const T = (game.time * .55 + b.r * 3) % 1; b.w = dark ? max(0, sin(T * PI * 2)) ** 1.5 : 0; } if (near && (b.fear = (b.fear || 0) - dt) <= 0) { b.fear = .5; aim(b, me()); } else if (l < .35 && K.m !== 'dart' && K.m !== 'hover') aim(b);
		if (!c.free(b.p.x, b.p.z, .1)) { const S0 = c.solids(b.p.x, b.p.z, .1).some(s => b.p.y < s.h && b.p.x > s.x0 - .1 && b.p.x < s.x1 + .1 && b.p.z > s.z0 - .1 && b.p.z < s.z1 + .1); if (S0) { b.p.x -= b.v.x * dt * 2; b.p.z -= b.v.z * dt * 2; b.v.multiplyScalar(-.6); aim(b, { x: b.p.x + b.v.x * -1, z: b.p.z + b.v.z * -1 }); } }
		if (b.t <= 0 && !near) { if (b.loose) { if (b.d > 12) kill(b, true); b.t = 1; aim(b, me()); } else if (K.m === 'glow' || K.m === 'hover') b.t = 5; else { b.to.y = g + .05; b.to.x = b.p.x + b.v.x * .4; b.to.z = b.p.z + b.v.z * .4; if (b.p.y - g < .14) { b.act = 'sit'; b.p.y = g + .01; b.v.set(0, 0, 0); b.t = 2 + rnd() * 6; } } }
	}
	function place(b) { // where it is, as a matrix
		if (b.bark) { const s = b.bark, r = .17 + b.scale * .02, n = _y.set(sin(b.a), 0, cos(b.a)), f = _z.set(0, b.head, 0), x = _x.crossVectors(n, f); _m.makeBasis(x, n, f).scale(_s.setScalar(b.scale)); b.p.set((s.x0 + s.x1) / 2 + n.x * r, b.g + b.h, (s.z0 + s.z1) / 2 + n.z * r); _m.setPosition(b.p); return; }
		_e.set(b.pitch, b.yaw, b.act === 'dead' ? b.roll : b.bank); _q.setFromEuler(_e); _m.compose(b.p, _q, _s.setScalar(b.scale)); if (b.act === 'dead') _m.elements[13] += b.scale * .2 * min(1, b.roll / PI);
	}
	function update(dt, off) {
		tick++; if (off) { if (list.length) clear(); return; } const p = me(), cam = c.camera.position, dark = c.night() > .5; GLOW.value = dark ? 1 : 0; if ((lookT -= dt) <= 0) { lookT = .6; populate(dark); }
		for (let i = list.length; i--;) { const b = list[i], d = hypot(b.p.x - p.x, b.p.z - p.z); if (d > 34 || d > 20 && (b.K.day && dark || b.K.night && !dark)) { list.splice(i, 1); continue; } b.near2 = d < 14; if (d < 16 || (tick + i) % 2 === 0) step(b, d < 16 ? dt : dt * 2, dark); if (b.K.song && b.act !== 'dead' && rnd() < dt * (b.K.song === 'buzz' ? d < 5 ? .5 : 0 : b.K.song === 'rattle' ? 0 : .13)) c.voice(b.K.song, b.p, b.K.song === 'buzz' ? .3 : .55); }
		for (const k of c.cars) { const v = hypot(k.vel.x, k.vel.y); if (v > 3 && hypot(k.pos.x - p.x, k.pos.z - p.z) < 34) for (const b of list) if (b.act !== 'dead' && hypot(b.p.x - k.pos.x, b.p.z - k.pos.z) < 1.1 && abs(b.p.y - k.pos.y) < 1.3) { kill(b); b.vy = 1.5; } }
		const n = new Map(); let lamps = 0; for (const b of list) { const i = n.get(b.k) || 0; if (i >= CAP || b.p.distanceToSquared(cam) > 1600) continue; place(b); b.k.set(i, _m, b.flap, b.fold, b.legs, b.w); n.set(b.k, i + 1); if (b.K.glow && b.w > .02) { halo ||= shine(); const P = halo.geometry.attributes.position; if (lamps < CAP) { P.setXYZ(lamps, b.p.x, b.p.y, b.p.z); halo.geometry.attributes.a.setX(lamps++, b.w); } } }
		if (halo) { halo.geometry.setDrawRange(0, lamps); halo.visible = lamps > 0; if (lamps) halo.geometry.attributes.position.needsUpdate = halo.geometry.attributes.a.needsUpdate = true; }
		for (const [id, k] of kinds) { const m = n.get(k) || 0; k.done(m); k.idle = m || list.some(b => b.k === k) ? 0 : k.idle + dt; if (k.idle > 8) { k.drop(); kinds.delete(id); } }
	}
	function shine() { // the glow in the air around a firefly
		const g = new THREE.BufferGeometry(); for (const [n, s] of [['position', 3], ['a', 1]]) { const a = new THREE.Float32BufferAttribute(new Float32Array(CAP * s), s); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); } const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float a; varying float v; void main() { v = a; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = clamp(projectionMatrix[1][1] * 190. / -p.z, 3., 90.); }', fragmentShader: 'varying float v; void main() { float d = length(gl_PointCoord - .5) * 2., k = max(0., 1. - d); gl_FragColor = vec4(vec3(.55, .95, .16) * v * (k * k * .55 + smoothstep(.16, .0, d) * 1.2), 1.); }' });
		const o = new THREE.Points(g, m); o.frustumCulled = false; o.userData.keep = true; o.raycast = () => { }; scene.add(o); return o;
	}

	// ---------------------------------------------------------------- what the player does
	function ray(o, d, best) { let out = null; for (const b of list) { if (b.act === 'dead') continue; const x = b.p.x - o.x, y = b.p.y + b.scale * .12 - o.y, z = b.p.z - o.z, a = x * d.x + y * d.y + z * d.z; if (a < 0 || a > best) continue; const R = (b.K.m === 'slide' ? b.scale * .2 : b.scale * .5) + (c.mobile ? .07 : .035); if (x * x + y * y + z * z - a * a < R * R) { best = a; out = { t: a, bug: b, zone: 'body' }; } } return out; }
	function shot(b) { if (b.act === 'dead') return false; if (b.hp-- > 0) { b.hurt = true; b.go = true; b.t = 4; return false; } kill(b); b.vy = 1.2; if (b.K.sting > 5) note(b); for (const o of list) if (o !== b && hypot(o.p.x - b.p.x, o.p.z - b.p.z) < 6 && o.act === 'sit' && FLY[o.K.m]) o.t = 0; return true; }
	function scatter(p, r) { for (const b of list) if (b.act !== 'dead' && hypot(b.p.x - p.x, b.p.z - p.z) < min(r, 18)) { if (FLY[b.K.m]) { b.act = 'fly'; b.t = 4; b.to && aim(b, p); } else if (b.K.m === 'hop' && !(b.air > 0)) b.t = 0; } }
	function blast(p, r) { for (const b of list) if (b.act !== 'dead' && b.p.distanceTo(p) < r) { kill(b); b.vy = 3; } }
	function nearest() { const p = me(); let b = null, bd = 1.75; for (const o of list) if (o.act !== 'dead') { const d = hypot(o.p.x - p.x, o.p.z - p.z); if (d < bd && abs(o.p.y - p.y - .9) < 1.9) { bd = d; b = o; } } return b; }
	function note(b) { // into the book, and the money for it. Those that sting are entered when they have been dealt with
		const { K } = b, h = S.hunt ||= {}, D = h.dex ||= {}, x = D[b.id] ||= { n: 0, best: 0 }, first = !x.n, best = b.cm > x.best, pay = K.per * (first ? 3 : 1); x.n++; x.best = max(x.best, b.cm); S.cash += pay; did('bug'); c.toast(`${K.g === 'bug' ? '🦋' : '🐸'} ${K.name} ${b.cm}cm · +${c.fmt(pay)}${first ? ' · 새 도감!' : best ? ' · 최고 기록!' : ''}`); c.tone(988, .12, 'sine', .07); c.tone(1318, .2, 'sine', .07); c.save();
	}
	function prompt(pressed) {
		const q = c.player().vel; if (c.ride() || hypot(q.x, q.z) > 2.2) return ''; const b = nearest(); if (!b) return ''; const { K } = b; if (K.sting > 5) return `${K.name} · 독이 있으니 물러나세요`;
		if (pressed.has('f')) { pressed.delete('f'); kill(b, true); note(b); }
		return `<kbd>F</kbd> 잡기 · ${K.name} ${b.cm}cm`;
	}
	function clear() { list.length = 0; for (const k of kinds.values()) k.drop(); kinds.clear(); if (halo) halo.visible = false; }
	return { update, ray, shot, blast, scatter, prompt, clear, spawn, list, kinds };
}
// for the book: what there is, by chapter
export const CHAPTERS = [['bug', '🦋 곤충'], ['small', '🐸 개구리, 뱀, 작은 동물']]; export const SMALLKINDS = SMALL;
const PLACE = { park: '공원', field: '들판', street: '거리', plain: '대평원', seoul: '서울의 산', forest: '숲', mountain: '응애산', rock: '바위산', rocky: '로키 응애산맥', desert: '사막', beach: '바닷가', water: '물가' };
export const whereOf = K => K.at.split(' ').map(q => q.match(/^([a-z]+)([\d.]+)$/)).sort((a, b) => b[2] - a[2]).slice(0, 3).map(q => PLACE[q[1]]).join(', ') + (K.night ? ' · 밤에' : K.day ? ' · 낮에' : '');
