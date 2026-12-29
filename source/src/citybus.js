// The city buses of Seoul. They drive in the bus lanes in the middle of the big streets, stop at the lights and at the islands, and wait for whoever is in front of them.
import * as THREE from 'three';
import * as SE from './seoulland.js';
import { E, F, N, NAMES, ISLES } from './seoulland.js';
import { cornerOf } from './seoulmesh.js';
import { painted } from './regions.js';
import { prism } from './hitbox.js';
import { CURB } from './land.js';
import { did } from './daily.js';
import { nightBuses } from './daytime.js';

const LEN = 10.9, W = 2.5, FRONT = 2.6, BASE = 5.6; // front: from the front axle to the bumper; base: between the axles
const COLOR = { n: 0x24489a, b: 0x2f63c0, g: 0x3f9a4a, r: 0xc23a32 };
const LINES = { 강남대로: 'b140 b144 b145 b400 b402 b420 b421 b440 b470 b741 r9404 r9408', 종로: 'b101 b103 b143 b150 b160 b201 b260 b262 b270 b271 b273 b370 b601 b720 b721 g7212', 천호대로: 'b130 b370 g2016 g3216', 도봉로: 'b101 b106 b107 b140 b141 b142 b143 b150 b160', 송파대로: 'b302 b303 b333 b360 g3313 g3314', 통일로: 'b471 b701 b702 b703 b704 b720 g7019 r9701', 한강대로: 'b100 b150 b151 b152 b500 b501 b502 b504 b505 b506', 시흥대로: 'b150 b152 b500 b505 g5531 g5633', 양화로: 'b271 b602 b603 b604 g5712 g7711', 신촌로: 'b163 b171 b172 b270 b271 b273 g5711', 마포대로: 'b160 b260 b600 g7013', 공항대로: 'b601 b605 b654 g6629 g6631' };
const NIGHT = { 강남대로: ['nN37', 'nN75'], 종로: ['nN26', 'nN37'] }, LATE = ['nN13', 'nN15', 'nN16', 'nN26', 'nN30', 'nN61', 'nN62']; // after midnight
const SOME = 'b110 b153 b172 b261 b272 b340 b441 b461 b501 b606 b651 b710 g2012 g3412 g4319 g5513 g6716 g7016'.split(' ');
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tube = (r, h) => new THREE.CylinderGeometry(r, r, h, 20);

const s_ = b => Math.sin(b.yaw), c_ = b => Math.cos(b.yaw);
export function createBuses({ scene, isMobile, cars, signalGreen, addToGrid, removeFromGrid, S, game, pressed, toast, fmt, save, off, night }) {
	const MAX = isMobile ? 4 : 8, FAR = isMobile ? 230 : 330, all = [], skins = new Map(), signs = new Map(); let wait = 0, asked = 0;
	const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .38, metalness: .1 }), glass = new THREE.MeshStandardMaterial({ color: 0x141b22, roughness: .08, metalness: .5 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
	let panes = null, lamps = null, wheel = null;
	function model(c) { // the front looks along +z, the doors are on the right (-x)
		const K = COLOR[c], S = 0xf2f4f6, D = 0x23272c, L = [[box(2.5, .95, LEN), K, [0, .85, 0]], [box(2.5, .42, LEN), K, [0, 2.86, 0]], [box(2.52, .09, LEN + .02), S, [0, 1.28, 0]], [box(2.3, .24, 5.6), S, [0, 3.18, -1]], [box(2.44, .2, LEN - .1), D, [0, .32, 0]]];
		for (const s of [-1, 1]) { for (const z of [-5.35, -3.9, -2.1, -.3, 1.5, 3.3, 5.3]) L.push([box(.1, 1.36, z < -5 || z > 5 ? .22 : .1), K, [s * 1.2, 2, z]]); L.push([box(.1, .5, .26), D, [s * 1.42, 2.35, 5.45]]); for (const z of [-3.05, 2.55]) L.push([box(.06, .62, 1.2), D, [s * 1.23, .66, z]]); }
		for (const z of [4.35, -.6]) { L.push([box(.05, 2.05, 1.25), D, [-1.245, 1.52, z]]); for (const k of [-.62, 0, .62]) L.push([box(.07, 2.05, .05), S, [-1.25, 1.52, z + k]]); }
		L.push([box(1.5, .2, .04), S, [0, .72, LEN / 2 + .01]], [box(.6, .16, .04), S, [0, .72, -LEN / 2 - .01]]); return painted(L);
	}
	function numbers(no) { // the number in front, behind and on the side of the doors
		if (signs.has(no)) return signs.get(no); const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#101216'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#ffb648'; g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(no.slice(1), 128, 35);
		const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t, toneMapped: true }); signs.set(no, m); return m;
	}
	const board = new THREE.PlaneGeometry(1.5, .375);
	function build(no) {
		const c = no[0]; if (!skins.has(c)) skins.set(c, model(c)); panes ||= painted([[box(2.42, 1.36, LEN - .12), 0xffffff, [0, 2, 0]]]); wheel ||= painted([-1, 1].flatMap(s => [[tube(.49, .3), 0x17181a, [s * 1.08, 0, 0], [0, 0, Math.PI / 2]], [tube(.26, .32), 0xb4b8bc, [s * 1.08, 0, 0], [0, 0, Math.PI / 2]], [box(.33, .1, .4), 0x74787c, [s * 1.08, 0, 0]]]));
		lamps ||= painted([-1, 1].flatMap(s => [[box(.36, .18, .04), 0xfff2d2, [s * .98, .74, LEN / 2 + .01]], [box(.22, .34, .04), 0xb01810, [s * 1.08, 1.05, -LEN / 2 - .01]]]));
		const g = new THREE.Group(), put = (o, m) => { const k = new THREE.Mesh(o, m); g.add(k); return k; }; put(skins.get(c), paint).castShadow = true; put(panes, glass); put(lamps, glow); const M = numbers(no); put(board, M).position.set(0, 2.88, LEN / 2 + .015); const b = put(board, M); b.position.set(0, 2.88, -LEN / 2 - .015); b.rotation.y = Math.PI; const r = put(board, M); r.position.set(-1.262, 2.86, 2.9); r.rotation.y = -Math.PI / 2;
		const A = [2.55 + .29, -3.05].map(z => { const k = put(wheel, paint); k.position.set(0, .49, z); return k; }); g.rotation.order = 'YXZ'; scene.add(g); return { g, A };
	}
	const laneOf = e => { const n = E.lanes[e], one = E.f[e] & F.ONE; return one ? n > 1 ? -E.hw[e] + E.hw[e] / n : 0 : E.hw[e] / Math.max(1, n >> 1) / 2; };
	const go = (b, e) => { b.e = e; b.w = SE.rightWay(e); b.halts = (ISLES.get(e)?.at || []).map(q => q[1] - 3); };
	function next(b) { // straight on, along the bus lanes where there are any
		const k = E.b[b.e], a = SE.along(b.w, b.w.len), dx = a.dx, dz = a.dz; let best = -1, bs = .45; for (let i = N.first[k]; i < N.first[k + 1]; i++) { const e = N.list[i]; if (E.a[e] !== k || E.c[e] > 4 || E.c[e] < 1 || !(E.f[e] & F.ONE)) continue; const q = SE.along(SE.rightWay(e), 0), s = q.dx * dx + q.dz * dz; if (s < .45) continue; const v = s + (E.f[e] & F.BUS ? .6 : 0) + (E.name[e] === E.name[b.e] ? .3 : 0); if (v > bs) { bs = v; best = e; } } return best;
	}
	function add(P) {
		const L = [...SE.edgesNear(P.x, P.z, FAR)].filter(e => E.f[e] & F.BUS && E.f[e] & F.ONE && !(E.f[e] & F.TUNNEL) && E.len[e] > 25); if (!L.length) return;
		for (let i = 0; i < 12; i++) { const e = L[Math.random() * L.length | 0], w = SE.rightWay(e), t = 9 + Math.random() * (w.len - 12), q = SE.along(w, t), o = SE.shift(e, t, laneOf(e)), x = q.x - q.dz * o, z = q.z + q.dx * o, d = Math.hypot(x - P.x, z - P.z); if (d > FAR || d < Math.min(90, asked++ < 40 ? 40 : 90) || all.some(b => Math.hypot(b.x - x, b.z - z) < 28) || cars.some(c => Math.hypot(c.pos.x - x, c.pos.z - z) < 11)) continue;
			const st = NAMES[E.name[e]], own = nightBuses(S.clock) ? NIGHT[st] || LATE : LINES[st]?.split(' ') || SOME, no = own[Math.random() * own.length | 0], b = { ...build(no), no, t, o, v: 6, x, z, rx: x - q.dx * BASE, rz: z - q.dz * BASE, y: q.y, hold: 0, done: -1, spin: 0 }; go(b, e); b.done = b.halts.findLastIndex(h => h < t + FRONT); all.push(b); return; }
	}
	const aboard = b => game.seat?.r.bus === b, FARE = 2;
	function drop(b) { if (aboard(b)) { off(); toast('종점이에요. 내려 주세요'); } if (b.s) removeFromGrid([b.s]); scene.remove(b.g); all.splice(all.indexOf(b), 1); } // what it is made of is shared by all
	function block(b, near) { // what stops people, cars and bullets
		if (!near) { if (b.s) { removeFromGrid([b.s]); b.s = null; } return; } if (b.s && Math.hypot(b.sx - b.x, b.sz - b.z) < .04) return; if (b.s) removeFromGrid([b.s]);
		const s = Math.sin(b.yaw), c = Math.cos(b.yaw), p = [], h = LEN / 2; for (const [u, v] of [[-W / 2, -h], [W / 2, -h], [W / 2, h], [-W / 2, h]]) p.push(b.cx + u * c + v * s, b.cz - u * s + v * c); let A = 0; for (let i = 0, j = 6; i < 8; j = i, i += 2) A += p[j] * p[i + 1] - p[i] * p[j + 1]; const k = prism(A > 0 ? p : [p[6], p[7], p[4], p[5], p[2], p[3], p[0], p[1]], b.y + .2, b.y + 3.2);
		b.s = { x0: k.x0, z0: k.z0, x1: k.x1, z1: k.z1, h: b.y + 3.2 - CURB, kind: 'wall', parts: [k], ram: c => ram(b, c) }; b.sx = b.x; b.sz = b.z; addToGrid([b.s]);
	}
	function ram(b, c) { // 미친운전 into a bus: it slides out of the way and stands there for a moment
		if (b.stun > 2.5) return 0; const f = c.fwd, v = Math.abs(c.vf), rx = -Math.cos(b.yaw), rz = Math.sin(b.yaw), side = Math.sign((b.cx - c.pos.x) * -f.y + (b.cz - c.pos.z) * f.x) || 1;
		b.shove = Math.max(-1, Math.min(1, (f.x * .6 - f.y * side) * rx + (f.y * .6 + f.x * side) * rz)) * Math.min(14, v * .4); b.stun = 3; b.v *= .3; return v;
	}
	function drive(b, dt, player) {
		const nose = b.t + FRONT, left = b.w.len - b.t; let v = 13.5, room = 1e9; const bar = SE.nextBar(b.w, nose - 1.5); if (bar && signalGreen(bar[1]) !== 'g') room = Math.min(room, bar[0] - nose);
		const i = b.halts.findIndex((h, i) => i > b.done && h > nose - 2); if (i >= 0) { const d = b.halts[i] - nose; room = Math.min(room, d); if (d < .7 && b.v < .4) { b.hold += dt; if (b.bell && aboard(b) && b.hold > .6) { off(); toast('🚌 내렸어요'); b.hold = 3; } if (b.hold > 7) { b.done = i; b.hold = 0; } } }
		const fx = Math.sin(b.yaw ?? 0), fz = Math.cos(b.yaw ?? 0), ahead = (x, z, r, y) => { const dx = x - b.x, dz = z - b.z, a = dx * fx + dz * fz; if (a > 0 && a < 34 && Math.abs(dx * fz - dz * fx) < W / 2 + r && Math.abs(y - b.y) < 4) room = Math.min(room, a - FRONT - r - 1.6); };
		if (!aboard(b)) { b.bell = 0; ahead(player.pos.x, player.pos.z, .5, player.pos.y); } else if (b.bell && (b.bell += dt) > 12 && i < 0) { room = 0; if (b.v < .2) { b.kerb = true; off(); b.kerb = false; toast('🚌 길가에 내려 줬어요'); } } // no stop ahead on this street
		for (const c of cars) ahead(c.pos.x, c.pos.z, c.V.L * .45, c.pos.y); for (const o of all) if (o !== b) ahead(o.rx, o.rz, 2.4, o.y);
		if (b.stun > 0) { b.stun -= dt; room = 0; b.o += b.shove * dt; b.shove *= Math.exp(-2.5 * dt); }
		v = Math.min(v, room <= .3 ? 0 : Math.sqrt(2 * 1.9 * (room - .2))); b.v += Math.max(-7 * dt, Math.min(1.5 * dt, v - b.v)); if (b.v < .02 && v === 0) b.v = 0;
		b.t += b.v * dt; if (left < .5 || b.t >= b.w.len) { const e = next(b); if (e < 0) return false; const x = b.x, z = b.z; go(b, e); const q = SE.project(b.w, x, z); b.t = Math.max(.01, q.s); b.o = q.side; b.done = -1; b.hold = 0; }
		const want = SE.shift(b.e, b.t, laneOf(b.e)), k = b.stun > 0 ? 0 : Math.max(.03, b.v * .14) * dt; b.o += Math.max(-k, Math.min(k, want - b.o)); const q = SE.along(b.w, b.t); b.x = q.x - q.dz * b.o; b.z = q.z + q.dx * b.o; const y0 = SE.groundAt(b.x, b.z, q.y + 1);
		let dx = b.x - b.rx, dz = b.z - b.rz; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; b.rx = b.x - dx * BASE; b.rz = b.z - dz * BASE; b.yaw = Math.atan2(dx, dz); const y1 = SE.groundAt(b.rx, b.rz, y0 + 1); b.y = (y0 + y1) / 2; b.cx = b.x + dx * (FRONT - LEN / 2); b.cz = b.z + dz * (FRONT - LEN / 2);
		b.g.position.set(b.cx, b.y, b.cz); b.g.rotation.set(-Math.atan2(y0 - y1, BASE), b.yaw, 0); b.spin += b.v * dt / .49; for (const a of b.A) a.rotation.x = b.spin; return true;
	}
	return {
		all: () => all,
		// next to a door of a bus that stands at its stop
		prompt(p) {
			if (p.car) return ''; for (const b of all) { if (!(b.hold > 0) || b.v > .3 || Math.hypot(b.x - p.pos.x, b.z - p.pos.z) > 13 || Math.abs(b.y - p.pos.y) > 2.5) continue; const dx = p.pos.x - b.cx, dz = p.pos.z - b.cz, s = Math.sin(b.yaw), c = Math.cos(b.yaw), a = dx * s + dz * c, r = -dx * c + dz * s; if (r < 0 || r > 3.4 || Math.abs(a) > 6) continue;
				if (!pressed.has('f')) return `<kbd>F</kbd> ${b.no.slice(1)}번 버스 타기 ${fmt(FARE)}`; pressed.delete('f'); if (game.wanted) { toast('수배 중에는 탈 수 없어요'); return ''; } if (S.cash < FARE) { toast(`버스 요금은 ${fmt(FARE)}예요`); return ''; }
				S.cash -= FARE; did('ride'); save(); b.bell = 0; b.hold = Math.max(b.hold, 5); const out = () => { if (!b.kerb) return door(W / 2 + .8); const q = SE.along(b.w, b.t), o = Math.max(SE.walkOff(b.e), E.hw[b.e] + 1.2); return [q.x - q.dz * o, q.z + q.dx * o]; }, door = q => [b.cx + s_(b) * 4.35 - c_(b) * q, b.cz + c_(b) * 4.35 + s_(b) * q];
				game.seat = { t: 0, on: false, r: { bus: b, name: `${b.no.slice(1)}번 버스`, get x() { return out()[0]; }, get z() { return out()[1]; }, price: 0, air: false, cam: 12, secs: 1e7, seat: () => [b.cx - c_(b) * .7 + s_(b) * 1.4, b.y + 1.35, b.cz + s_(b) * .7 + c_(b) * 1.4, b.yaw],
					exit() { if (b.v < .3 && b.hold > 0) return false; if (!b.bell) { b.bell = .01; toast('🔔 하차벨을 눌렀어요. 다음 정류장에서 내려요'); } return true; }, hint: () => `🚌 ${b.no.slice(1)}번 버스 · ${NAMES[E.name[b.e]] || '서울'} · ${b.bell ? '이번에 내려요' : '<kbd>F</kbd> 하차벨'}` } }; return ''; }
			return '';
		},
		update(dt, player, away) {
			if (!SE.S.ready || away || !player || !SE.inSeoul(player.pos.x, player.pos.z)) { while (all.length) drop(all[0]); return; } const P = player.pos;
			for (const b of [...all]) { const ok = drive(b, Math.min(dt, .05), player), d = Math.hypot(b.x - P.x, b.z - P.z); if (d > FAR + 50 && !aboard(b) || !ok) { drop(b); continue; } b.g.visible = d < FAR; block(b, d < 70 || cars.some(c => Math.abs(c.pos.x - b.x) < 14 && Math.abs(c.pos.z - b.z) < 14)); }
			glass.emissive.setHex(0xffe2b0); glass.emissiveIntensity = night.value * .2; // the lights inside
			if ((wait -= dt) < 0 && all.length < (nightBuses(S.clock) ? 2 : MAX)) { wait = .6; add(P); }
		},
	};
}
