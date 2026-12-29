// The city buses of Seoul (assets/cars/bus.glb, made by tools/cars/bus.mjs). They drive in the bus lanes in the middle of the big streets, stop at the lights and at the islands, and wait for whoever is in front of them.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { E, F, N, NAMES, ISLES } from './seoulland.js';
import { cornerOf } from './seoulmesh.js';
import { geometries } from './realcars.js';
import { prism } from './hitbox.js';
import { CURB } from './land.js';
import { did } from './daily.js';
import { nightBuses } from './daytime.js';

const LEN = 11.78, W = 2.54, FRONT = 2.57, BASE = 6.1, AXLES = { wheelF: 3.303, wheelR: -2.799 }, WR = .466, DOOR = 4.84; // front: from the front axle to the bumper; base: between the axles
const COLOR = { n: 0x24489a, b: 0x2f63c0, g: 0x3f9a4a, r: 0xc23a32 };
const LINES = { 강남대로: 'b140 b144 b145 b400 b402 b420 b421 b440 b470 b741 r9404 r9408', 종로: 'b101 b103 b143 b150 b160 b201 b260 b262 b270 b271 b273 b370 b601 b720 b721 g7212', 천호대로: 'b130 b370 g2016 g3216', 도봉로: 'b101 b106 b107 b140 b141 b142 b143 b150 b160', 송파대로: 'b302 b303 b333 b360 g3313 g3314', 통일로: 'b471 b701 b702 b703 b704 b720 g7019 r9701', 한강대로: 'b100 b150 b151 b152 b500 b501 b502 b504 b505 b506', 시흥대로: 'b150 b152 b500 b505 g5531 g5633', 양화로: 'b271 b602 b603 b604 g5712 g7711', 신촌로: 'b163 b171 b172 b270 b271 b273 g5711', 마포대로: 'b160 b260 b600 g7013', 공항대로: 'b601 b605 b654 g6629 g6631' };
const NIGHT = { 강남대로: ['nN37', 'nN75'], 종로: ['nN26', 'nN37'] }, LATE = ['nN13', 'nN15', 'nN16', 'nN26', 'nN30', 'nN61', 'nN62']; // after midnight
const SOME = 'b110 b153 b172 b261 b272 b340 b441 b461 b501 b606 b651 b710 g2012 g3412 g4319 g5513 g6716 g7016'.split(' ');
const V = { L: LEN, W, H: 3.2 };

const s_ = b => Math.sin(b.yaw), c_ = b => Math.cos(b.yaw);
export function createBuses({ scene, isMobile, cars, signalGreen, addToGrid, removeFromGrid, S, game, pressed, toast, fmt, save, off, night, camera, npcs, hit, wall }) { // hit: { player(speed, vx, vz), person(n, speed, vx, vz), rammed(bus, car, speed) }
	const list = [], MAX = isMobile ? 4 : 8, FAR = isMobile ? 230 : 330, all = [], skins = new Map(), signs = new Map(); let wait = 0, asked = 0;
	const std = o => new THREE.MeshStandardMaterial(o), trim = std({ vertexColors: true, roughness: .5, metalness: .05 }), glass = std({ color: 0x10161c, roughness: .06, metalness: .4, transparent: true, opacity: .62 }), head = new THREE.MeshBasicMaterial({ color: 0xfff2d2 }), tail = new THREE.MeshBasicMaterial({ color: 0x8a120c }), brake = new THREE.MeshBasicMaterial({ color: 0xff2a18 });
	let G = null; const fetch = () => geometries('bus').then(g => { G = g; }, () => setTimeout(fetch, 15000)); fetch(); // no buses before their model is here
	function numbers(no) { // the number in front, behind and on the side of the doors
		if (signs.has(no)) return signs.get(no); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#101216'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffb648'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no.slice(1), 128, 35);
		const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: true }); signs.set(no, m); return m;
	}
	const board = new THREE.PlaneGeometry(1.5, .375), small = new THREE.PlaneGeometry(1, .25), plain = new THREE.PlaneGeometry(2.6, .52); let firm = null;
	function company() { // the name of the bus company along the sides
		if (firm) return firm; const cv = document.createElement('canvas'); cv.width = 512; cv.height = 102; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.font = 'bold 66px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('응애교통  SEOUL', 256, 54); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
		return firm = std({ map: t, transparent: true, roughness: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
	}
	function build(no) {
		const c = no[0]; if (!skins.has(c)) skins.set(c, std({ color: COLOR[c], roughness: .3, metalness: .1 })); const mat = { paint: skins.get(c), trim, glass, head, tail };
		const g = new THREE.Group(), body = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group(), parts = [], A = [], tails = []; g.add(body); body.add(near, far); far.visible = false;
		const mesh = (key, to) => { const k = key.split('.')[1]; if (!G[key]) return null; const o = new THREE.Mesh(G[key], mat[k]); o.castShadow = k === 'paint' || k === 'trim'; o.receiveShadow = true; if (k === 'tail') tails.push(o); to.add(o); return o; }, both = (key, to) => { const o = mesh(key, to); if (o) parts.push([o, G[key], G[key + '_hi'] || G[key]]); };
		for (const k in mat) { both('body.' + k, near); mesh('far.' + k, far); } for (const w in AXLES) { const a = new THREE.Group(); a.position.set(0, WR, AXLES[w]); both(w + '.trim', a); g.add(a); A.push(a); }
		const M = numbers(no), put = (o, m, x, y, z, turn) => { const k = new THREE.Mesh(o, m); k.position.set(x, y, z); k.rotation.y = turn; body.add(k); }; put(board, M, 0, 2.7, LEN / 2 + .01, 0); put(board, M, 0, 2.72, -LEN / 2 - .04, Math.PI); put(small, M, -W / 2 - .015, 2.27, 3.3, -Math.PI / 2); for (const x of [-1, 1]) put(plain, company(), x * (W / 2 + .012), 1.08, x < 0 ? -1.4 : .6, x * Math.PI / 2);
		g.rotation.order = 'YXZ'; scene.add(g); return { g, A, body, near, far, parts, tails, level: 1 };
	}
	function detail(b, d) { // three levels: with every bolt, medium, and a handful of triangles
		const l = !isMobile && d < (b.level === 2 ? 24 : 20) ? 2 : d < (isMobile ? 42 : 75) * (b.level ? 1.08 : 1) ? 1 : 0; if (l === b.level) return; b.level = l; b.near.visible = l > 0; b.far.visible = !l; for (const a of b.A) a.visible = l > 0; if (l) for (const [o, mid, hi] of b.parts) o.geometry = l > 1 ? hi : mid;
	}
	const laneOf = e => { const n = E.lanes[e], one = E.f[e] & F.ONE; return one ? n > 1 ? -E.hw[e] + E.hw[e] / n : 0 : E.hw[e] / Math.max(1, n >> 1) / 2; };
	const go = (b, e) => { b.e = e; b.w = SE.rightWay(e); b.halts = (ISLES.get(e)?.at || []).map(q => q[1] - 3); };
	function next(b) { // straight on, along the bus lanes where there are any
		const k = E.b[b.e], a = SE.along(b.w, b.w.len), dx = a.dx, dz = a.dz; let best = -1, bs = .45; for (let i = N.first[k]; i < N.first[k + 1]; i++) { const e = N.list[i]; if (E.a[e] !== k || E.c[e] > 4 || E.c[e] < 1 || !(E.f[e] & F.ONE)) continue; const q = SE.along(SE.rightWay(e), 0), s = q.dx * dx + q.dz * dz; if (s < .45) continue; const v = s + (E.f[e] & F.BUS ? .6 : 0) + (E.name[e] === E.name[b.e] ? .3 : 0); if (v > bs) { bs = v; best = e; } } return best;
	}
	function add(P) {
		if (!G) return;
		const L = [...SE.edgesNear(P.x, P.z, FAR)].filter(e => E.f[e] & F.BUS && E.f[e] & F.ONE && !(E.f[e] & F.TUNNEL) && E.len[e] > 25); if (!L.length) return;
		for (let i = 0; i < 12; i++) { const e = L[Math.random() * L.length | 0], w = SE.rightWay(e), t = 9 + Math.random() * (w.len - 12), q = SE.along(w, t), o = SE.shift(e, t, laneOf(e)), x = q.x - q.dz * o, z = q.z + q.dx * o, d = Math.hypot(x - P.x, z - P.z); if (d > FAR || d < Math.min(90, asked++ < 40 ? 40 : 90) || all.some(b => Math.hypot(b.x - x, b.z - z) < 28) || cars.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 11)) continue;
			const st = NAMES[E.name[e]], own = nightBuses(S.clock) ? NIGHT[st] || LATE : LINES[st]?.split(' ') || SOME, no = own[Math.random() * own.length | 0], b = { ...build(no), no, t, o, v: 6, x, z, rx: x - q.dx * BASE, rz: z - q.dz * BASE, y: q.y, hold: 0, done: -1, spin: 0, mv: { x: 0, z: 0 }, rock: 0, rockV: 0, dip: 0, dipV: 0, halt: 0, wait: 0, jam: 0, sway: 28, car: { bus: true, pos: { x, y: q.y, z }, vel: { x: 0, y: 0 }, vf: 0, a: 0, V, ai: { queue: false }, driver: 'npc' } }; go(b, e); b.done = b.halts.findLastIndex(h => h < t + FRONT); all.push(b); return; }
	}
	const aboard = b => game.seat?.r.bus === b, FARE = 2;
	function drop(b) { if (aboard(b)) { off(); toast('종점이에요. 내려 주세요'); } if (b.s) removeFromGrid([b.s]); scene.remove(b.g); all.splice(all.indexOf(b), 1); } // what it is made of is shared by all
	function block(b, near) { // what stops people, cars and bullets
		if (!near) { if (b.s) { removeFromGrid([b.s]); b.s = null; } return; } if (b.s && Math.hypot(b.sx - b.x, b.sz - b.z) < .04 && Math.random() > .03) return; /* now and then all the same: the grid may have been laid out anew */ if (b.s) removeFromGrid([b.s]);
		const s = Math.sin(b.yaw), c = Math.cos(b.yaw), p = [], h = LEN / 2; for (const [u, v] of [[-W / 2, -h], [W / 2, -h], [W / 2, h], [-W / 2, h]]) p.push(b.cx + u * c + v * s, b.cz - u * s + v * c); let A = 0; for (let i = 0, j = 6; i < 8; j = i, i += 2) A += p[j] * p[i + 1] - p[i] * p[j + 1]; const k = prism(A > 0 ? p : [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], b.y + .2, b.y + 3.2);
		b.s = { x0: k.x0, z0: k.z0, x1: k.x1, z1: k.z1, h: b.y + 3.2 - CURB, kind: 'wall', parts: [k], mv: b.mv, ram: c => ram(b, c), hit: (v, c, nx, nz) => struck(b, v, c, nx, nz) }; b.sx = b.x; b.sz = b.z; addToGrid([b.s]);
	}
	function struck(b, v, c, nx, nz) { // a car ran into it, or it into a car: the big thing sways, and stops if it was bad
		if (v < 1.5) return; const s = s_(b), k = c_(b), k1 = Math.min(1, v / 25) * Math.min(1.4, c.V.L / 4.5); b.rockV += (nx * k - nz * s) * k1 * .9; b.dipV += (nx * s + nz * k) * k1 * .35; b.v *= 1 - .6 * Math.min(1, v / 18); if (v > 5) b.halt = Math.max(b.halt, 3 + Math.min(5, v * .2)); hit.rammed(b, c, v);
	}
	function ram(b, c) { // 미친운전 doesn't stop for a bus: it slides out of the way. Returns how hard it was hit, 0 while it is still sliding from the last time
		if (b.slide > .2) return 0; const f = c.fwd, v = Math.abs(c.vf), side = Math.sign((b.cx - c.pos.x) * -f.y + (b.cz - c.pos.z) * f.x) || 1;
		struck(b, v, c, f.x, f.y); b.slide = 1.2; b.slideV = Math.max(-1, Math.min(1, -(f.x * .6 - f.y * side) * c_(b) + (f.y * .6 + f.x * side) * s_(b))) * Math.min(14, v * .4); return v;
	}
	function touch(b, player) { // whoever is in front of it when it cannot stop in time
		if (b.v < 3) return; const s = s_(b), c = c_(b), at = (q, r) => { const dx = q.x - b.cx, dz = q.z - b.cz, a = dx * s + dz * c; return a > LEN / 2 - .9 && a < LEN / 2 + r && Math.abs(dx * c - dz * s) < W / 2 + r * .6 && q.y > b.y - 1 && q.y < b.y + 2.7; };
		if (!aboard(b) && !player.car && !game.ride && !player.dead && at(player.pos, .5)) hit.player(b.v, b.mv.x, b.mv.z);
		for (const n of npcs) if (!n.dead && !n.bike && Math.abs(n.pos.x - b.x) < 8 && Math.abs(n.pos.z - b.z) < 8 && at(n.pos, .4)) hit.person(n, b.v, b.mv.x, b.mv.z);
	}
	function drive(b, dt, player) {
		const nose = b.t + FRONT, left = b.w.len - b.t; let v = 13.5, room = 1e9; const bar = SE.nextBar(b.w, nose - 1.5); if (bar && signalGreen(bar[1]) !== 'g') room = Math.min(room, bar[0] - nose);
		const i = b.halts.findIndex((h, i) => i > b.done && h > nose - 2); if (i >= 0) { const d = b.halts[i] - nose; room = Math.min(room, d); if (d < .7 && b.v < .4) { b.hold += dt; if (b.bell && aboard(b) && b.hold > .6) { off(); toast('🚌 내렸어요'); b.hold = 3; } if (b.hold > 7) { b.done = i; b.hold = 0; } } }
		const fx = Math.sin(b.yaw ?? 0), fz = Math.cos(b.yaw ?? 0), ahead = (x, z, r, y) => { const dx = x - b.x, dz = z - b.z, a = dx * fx + dz * fz; if (a > 0 && a < 34 && Math.abs(dx * fz - dz * fx) < W / 2 + r && Math.abs(y - b.y) < 4) { room = Math.min(room, a - FRONT - r - 1.6); return true; } };
		if (!aboard(b)) { b.bell = 0; ahead(player.pos.x, player.pos.z, .5, player.pos.y); } else if (b.bell && (b.bell += dt) > 12 && i < 0) { room = 0; if (b.v < .2) { b.kerb = true; off(); b.kerb = false; toast('🚌 길가에 내려 줬어요'); } } // no stop ahead on this street
		const free = room, shove = b.push > 0; // a car left across the lane is pushed aside after a while, longer than any red light
		const big = wall?.(); if (big) ahead(big.x, big.z, 14, big.y); // a raid boss stands in the street
		if (!shove) for (const c of cars) ahead(c.pos.x, c.pos.z, c.V.L * .45, c.pos.y); for (const o of all) if (o !== b && !(shove && Math.cos(o.yaw - b.yaw) < .5)) ahead(o.rx, o.rz, 3.2, o.y);
		if (b.v > 2) b.jam = 0; else if (room < free && b.v < .3 && !(b.halt > 0)) { b.jam += dt; if (b.jam > b.sway) { b.sway += 12; b.push = 3; } } if (!b.jam) b.sway = 28;
		if (b.push > 0) { if ((b.push -= dt) > 0) v = 1.2; } else { // people on foot; those who will not go away are pushed aside slowly
			let folk = false; for (const n of npcs) if (!n.dead && Math.abs(n.pos.x - b.x) < 34 && Math.abs(n.pos.z - b.z) < 34 && ahead(n.pos.x, n.pos.z, .25, n.pos.y)) folk = true;
			b.wait = folk && b.v < .3 ? b.wait + dt : 0; if (b.wait > 8) { b.wait = 0; b.push = 3; }
		}
		if ((b.halt -= dt) > 0) room = 0;
		v = Math.min(v, room <= .3 ? 0 : Math.sqrt(2 * 1.9 * (room - .2))); const v0 = b.v; b.v += Math.max(-7 * dt, Math.min(1.5 * dt, v - b.v)); if (b.v < .02 && v === 0) b.v = 0;
		b.t += b.v * dt; if (left < .5 || b.t >= b.w.len) { const e = next(b); if (e < 0) return false; const x = b.x, z = b.z; go(b, e); const q = SE.project(b.w, x, z); b.t = Math.max(.01, q.s); b.o = q.side; b.done = -1; b.hold = 0; }
		const want = SE.shift(b.e, b.t, laneOf(b.e)), k = b.slide > 0 ? 0 : Math.max(.03, b.v * .14) * dt; if (b.slide > 0) { b.slide -= dt; b.o += b.slideV * dt; b.slideV *= Math.exp(-2.5 * dt); } b.o += Math.max(-k, Math.min(k, want - b.o)); const q = SE.along(b.w, b.t); b.x = q.x - q.dz * b.o; b.z = q.z + q.dx * b.o; const y0 = SE.groundAt(b.x, b.z, q.y + 1);
		let dx = b.x - b.rx, dz = b.z - b.rz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; b.rx = b.x - dx * BASE; b.rz = b.z - dz * BASE; b.yaw = Math.atan2(dx, dz); const y1 = SE.groundAt(b.rx, b.rz, y0 + 1); b.y = (y0 + y1) / 2; b.cx = b.x + dx * (FRONT - LEN / 2); b.cz = b.z + dz * (FRONT - LEN / 2);
		b.mv.x = dx * b.v; b.mv.z = dz * b.v; const Q = b.car; Q.pos.x = b.cx; Q.pos.y = b.y; Q.pos.z = b.cz; Q.vel.x = b.mv.x; Q.vel.y = b.mv.z; Q.vf = b.v; Q.a = b.yaw; Q.ai.queue = b.v < 1; Q.e = b.e; Q.t = b.t + FRONT - LEN / 2; Q.o = b.o;
		b.rockV += (-60 * b.rock - 5 * b.rockV) * dt; b.rock += b.rockV * dt; b.dipV += ((v0 - b.v) / Math.max(dt, .001) * .12 - 60 * b.dip - 7 * b.dipV) * dt; b.dip += b.dipV * dt; b.body.rotation.set(b.dip, 0, b.rock); const stop = b.v < v0 - .01 || b.v < .1; if (stop !== b.stop) { b.stop = stop; for (const o of b.tails) o.material = stop ? brake : tail; }
		b.g.position.set(b.cx, b.y, b.cz); b.g.rotation.set(-Math.atan2(y0 - y1, BASE), b.yaw, 0); b.spin += b.v * dt / WR; for (const a of b.A) a.rotation.x = b.spin; return true;
	}
	return {
		all: () => all, cars: () => list, // cars(): as the rest of the traffic sees them
		// next to a door of a bus that stands at its stop
		prompt(p) {
			if (p.car) return ''; for (const b of all) { if (!(b.hold > 0) || b.v > .3 || Math.hypot(b.x - p.pos.x, b.z - p.pos.z) > 13 || Math.abs(b.y - p.pos.y) > 2.5) continue; const dx = p.pos.x - b.cx, dz = p.pos.z - b.cz, s = Math.sin(b.yaw), c = Math.cos(b.yaw), a = dx * s + dz * c, r = -dx * c + dz * s; if (r < 0 || r > 3.4 || Math.abs(a) > 6) continue;
				if (!pressed.has('f')) return `<kbd>F</kbd> ${b.no.slice(1)}번 버스 타기 ${fmt(FARE)}`; pressed.delete('f'); if (game.wanted) { toast('수배 중에는 탈 수 없어요'); return ''; } if (S.cash < FARE) { toast(`버스 요금은 ${fmt(FARE)}예요`); return ''; }
				S.cash -= FARE; did('ride'); save(); b.bell = 0; b.hold = Math.max(b.hold, 5); const out = () => { if (!b.kerb) return door(W / 2 + .8); const q = SE.along(b.w, b.t), o = Math.max(SE.walkOff(b.e), E.hw[b.e] + 1.2); return [q.x - q.dz * o, q.z + q.dx * o]; }, door = q => [b.cx + s_(b) * DOOR - c_(b) * q, b.cz + c_(b) * DOOR + s_(b) * q];
				game.seat = { t: 0, on: false, r: { bus: b, name: `${b.no.slice(1)}번 버스`, get x() { return out()[0]; }, get z() { return out()[1]; }, price: 0, air: false, cam: 13, rise: 2.6, secs: 1e7, seat: () => [b.cx - c_(b) * .7 + s_(b) * 1.4, b.y + 1.35, b.cz + s_(b) * .7 + c_(b) * 1.4, b.yaw],
					exit() { if (b.v < .3 && b.hold > 0) return false; if (!b.bell) { b.bell = .01; toast('🔔 하차벨을 눌렀어요. 다음 정류장에서 내려요'); } return true; }, hint: () => `🚌 ${b.no.slice(1)}번 버스 · ${NAMES[E.name[b.e]] || '서울'} · ${b.bell ? '이번에 내려요' : '<kbd>F</kbd> 하차벨'}` } }; return ''; }
			return '';
		},
		update(dt, player, away) {
			if (!SE.S.ready || away || !player || !SE.inSeoul(player.pos.x, player.pos.z)) { while (all.length) drop(all[0]); list.length = 0; return; } const P = player.pos;
			for (const b of [...all]) { const ok = drive(b, Math.min(dt, .05), player), d = Math.hypot(b.x - P.x, b.z - P.z); if ((d > FAR + 50 || b.jam > 55 && d > 60) && !aboard(b) || !ok) { drop(b); continue; } b.g.visible = d < FAR; detail(b, Math.hypot(b.cx - camera.position.x, b.y + 1.5 - camera.position.y, b.cz - camera.position.z)); touch(b, player); block(b, d < 70 || cars.some(c => Math.abs(c.pos.x - b.x) < 14 && Math.abs(c.pos.z - b.z) < 14)); }
			list.length = 0; for (const b of all) if (b.yaw !== undefined) list.push(b.car);
			glass.emissive.setHex(0xffe2b0); glass.emissiveIntensity = night.value * .2; // the lights inside
			if ((wait -= dt) < 0 && all.length < (nightBuses(S.clock) ? 2 : MAX)) { wait = .6; add(P); }
		},
	};
}
