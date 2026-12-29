// Things to do on the continent: 응애버스 between the cities, flights to 응애비앤비, toll gates with 하이패스, raids on four hideouts,
// four sports in 스포츠 시티, shady bags, and the telescope of the observatory. trips.js is the only file that talks to it.
import { keymap } from './keymap.js';
import { did } from './daily.js';
import * as THREE from 'three';
import * as MD from './models.js';
import { CURB, OLD, south } from './land.js';
import { BLOCKS, CITIES, PADS, TOLLS, REGIONS2, DECKS, blockOf, cityAt } from './land2.js';
import { plan } from './route.js';
import { painted } from './regions.js';
import { HARD } from './locals.js';

const V3 = THREE.Vector3, H = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const BX = (x, y, z) => new THREE.BoxGeometry(x, y, z), CY = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n);
export const LOOT = { cartel: 300000, camp: 180000, bunker: 375000, depot: 225000 };
export const SAFE = { cartel: -16, camp: -18, bunker: -14, depot: -8 }; // where the safe stands, from the middle of the place
const TOLL = 30, PASS = 5000, BAG = 20000, MAXBAG = 5, REST = 600; // REST: seconds until a hideout has something to take again

export const DEALERS = CITIES.filter(c => !c.bare && c.id !== 'sport').map(c => ({ city: c, spots: BLOCKS.filter(b => b.city === c.id && b.kind.startsWith('q:') && !/beach|stadium|woods|farm/.test(b.kind)).map(b => ({ x: b.cx, z: b.cz })) })).filter(d => d.spots.length);
export const dealerSpot = (d, t = Date.now()) => d.spots[Math.floor(t / 1.2e6 + d.city.cx) % d.spots.length]; // moves on every 20 minutes, for everybody alike

export function createAmerica(c) {
	const { S, game, pressed, mouse, scene, world } = c, vc = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), glow = new THREE.MeshBasicMaterial({ vertexColors: true });
	const at = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; }, near = (q, r = 2.6) => { const p = c.player(); return !p.car && Math.hypot(q.x - p.pos.x, q.z - p.pos.z) < r; };
	const part = (list, m = vc) => { const q = new THREE.Mesh(painted(list), m); q.castShadow = true; q.receiveShadow = true; return q; };
	const pay = n => { S.cash += n; c.save(); };
	for (const q of CITIES) if (!q.bare) world.labels.push({ x: q.cx + 40, z: q.cz + 40, name: q.name, big: true });
	for (const [name, x, z] of REGIONS2) world.labels.push({ x, z, name, big: true });
	for (const b of BLOCKS) if (b.pad ? !b.pad.raid : /^(bigtower|club|square|theater|studio|casino|soccer|ballpark|courts|football|central)$/.test(b.kind) && !world.landmarks.some(l => l.name === b.name)) world.landmarks.push({ name: b.name, x: b.cx, z: b.pad ? b.cz : b.z1 + 4 });
	world.landmarks.push({ name: '응애우드 부두', x: DECKS[0].x1, z: 7200 }); for (const t of TOLLS) world.landmarks.push({ name: t.name, x: t.x, z: t.z });

	// ---------------------------------------------------------------- 응애버스
	const depots = BLOCKS.filter(b => b.kind === 'busdepot').map(b => ({ name: CITIES.find(q => q.id === b.city).name, x: b.cx, z: b.cz + 21 }));
	const STOPS = [{ name: '응애시티 강남', x: 300, z: 767 }, ...depots, { name: '스포츠 시티', x: 1731, z: 7211 }, { name: '응애비앤비 공항', x: 3138, z: 5116 }];
	for (const s of STOPS) { world.landmarks.push({ name: '응애버스 ' + s.name, x: s.x, z: s.z }); c.marker(s.x, c.groundY(s.x, s.z), s.z, 0x2a8af0); }
	let bus = null;
	const busMesh = () => {
		const g = new THREE.Group(), L = [], B = 0x1d6ab0, W = 0xf2f4f6; // front towards +z
		L.push([BX(2.55, 1.25, 11.6), B, [0, 1, 0]], [BX(2.5, .16, 11.5), 0xe8c33a, [0, 1.68, 0]], [BX(2.55, .5, 11.6), W, [0, 3, 0]], [BX(2.3, .22, 9), 0xd8dce0, [0, 3.34, -.6]], [BX(2.5, .12, 11.4), 0x3a4048, [0, .62, 0]]);
		for (const s of [-1, 1]) { for (let i = 0; i < 8; i++) L.push([BX(.1, 1.1, .16), W, [s * 1.22, 2.25, -5.6 + i * 1.6]]); for (const z of [-3.6, 3.7]) L.push([CY(.5, .5, .32, 20), 0x1c1e20, [s * 1.14, .5, z], [0, 0, H]], [CY(.24, .24, .34, 12), 0xb8bcc0, [s * 1.14, .5, z], [0, 0, H]]); L.push([BX(.34, .2, .08), 0xfff4d0, [s * .95, .85, 5.82]], [BX(.3, .3, .08), 0xc82a1e, [s * 1, 1.2, -5.82]], [BX(.1, .42, .24), 0x202428, [s * 1.45, 2.5, 5.7]]); }
		for (let r = 0; r < 8; r++) for (const x of [-.85, -.42, .42, .85]) L.push([BX(.4, .12, .42), 0x2a5a8a, [x, 1.72, -4.6 + r * 1.15]], [BX(.4, .6, .1), 0x2a5a8a, [x, 2.02, -4.82 + r * 1.15]]);
		g.add(part(L)); const gl = new THREE.Mesh(painted([[BX(.05, 1.05, 11.3), 0x9ac0d8, [-1.25, 2.25, 0]], [BX(.05, 1.05, 11.3), 0x9ac0d8, [1.25, 2.25, 0]], [BX(2.4, 1.3, .05), 0x9ac0d8, [0, 2.2, 5.79]], [BX(2.4, 1, .05), 0x9ac0d8, [0, 2.3, -5.79]]]), new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: .28, roughness: .1, metalness: .3, depthWrite: false })); g.add(gl);
		const cv = Object.assign(document.createElement('canvas'), { width: 512, height: 64 }), q = cv.getContext('2d'); q.fillStyle = '#16181c'; q.fillRect(0, 0, 512, 64); q.fillStyle = '#ffb43a'; q.font = 'bold 44px sans-serif'; q.textAlign = 'center'; q.fillText('응애버스', 256, 48); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t });
		for (const [x, y, z, r, w] of [[0, 3.02, 5.83, 0, 2.2], [1.29, 3.02, 0, H, 3.6], [-1.29, 3.02, 0, -H, 3.6]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, .42), m); p.position.set(x, y, z); p.rotation.y = r; g.add(p); }
		[[-.85, 1], [.42, 2], [.85, 5], [-.42, 6]].forEach(([x, r], k) => { const o = MD.makeOccupant({ skin: MD.SKINS[k % 5], hair: MD.HAIRS[k * 2 % 5], shirt: MD.SHIRTS[k * 3 % 7], pants: MD.PANTS[k % 5], longHair: k % 2 === 0 }); o.position.set(x, 1.78, -4.6 + r * 1.15); g.add(o); }); g.rotation.order = 'YXZ'; return g;
	};
	// the way as evenly timed points in the right-hand lane, corners rounded off
	function drive(a, b) {
		const L = plan(a.x, a.z, b.x, b.z).pts; if (L.length < 2) return null; const P = [], T = [0], seg = [];
		for (let i = 1; i < L.length; i++) { const dx = L[i][0] - L[i - 1][0], dz = L[i][1] - L[i - 1][1], l = Math.hypot(dx, dz); if (l < 1) continue; const u = dx / l, v = dz / l, o = seg.at(-1); if (o && u * o.u + v * o.v > .999) { o.b = L[i]; o.l += l; } else seg.push({ a: L[i - 1], b: L[i], l, u, v }); }
		seg.forEach((s, i) => { const off = 2.7, x = -s.v * off, z = s.u * off, cut = Math.min(11, s.l * .4), p = i ? cut : 0, q = i < seg.length - 1 ? cut : 0, sp = s.l > 500 ? 36 : 17, n = Math.max(1, Math.ceil((s.l - p - q) / 12)); for (let k = 0; k <= n; k++) { const t = p + (s.l - p - q) * k / n, e = Math.min(t - p, s.l - q - t); P.push({ x: s.a[0] + s.u * t + x, z: s.a[1] + s.v * t + z, v: Math.min(sp, (i ? 8 : 3) + e * .22, i === seg.length - 1 ? 3 + (s.l - t) * .2 : 99) }); }
			if (i < seg.length - 1) { const w = seg[i + 1], x2 = -w.v * off, z2 = w.u * off, cx = s.b[0] + x + x2, cz = s.b[1] + z + z2, A = P.at(-1), c2 = Math.min(11, w.l * .4), B = { x: w.a[0] + w.u * c2 + x2, z: w.a[1] + w.v * c2 + z2 }; for (let k = 1; k < 7; k++) { const t = k / 7, f = 1 - t; P.push({ x: f * f * A.x + 2 * f * t * cx + t * t * B.x, z: f * f * A.z + 2 * f * t * cz + t * t * B.z, v: 8 }); } } });
		for (let i = 1; i < P.length; i++) T.push(T[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z) / Math.max(3, (P[i].v + P[i - 1].v) / 2));
		return { P, T, secs: T.at(-1), km: L.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - L[i - 1][0], q[1] - L[i - 1][1]) : 0), 0) / 1000 };
	}
	const track = (R, t) => { const { P, T } = R; t = clamp(t, 0, T.at(-1)); let a = 0, b = T.length - 1; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } const f = (t - T[a]) / (T[b] - T[a] || 1); return [P[a].x + (P[b].x - P[a].x) * f, P[a].z + (P[b].z - P[a].z) * f]; };
	const ground = (x, z) => c.groundY(x, z);
	function ride(from, to) {
		const why = c.blocked(); if (why) { c.toast(why); return; } if (game.wanted) { c.toast('수배 중에는 탈 수 없어요'); return; } const R = drive(from, to); if (!R) { c.toast('지금은 버스가 다니지 않아요'); return; } const fare = fareOf(from, to); if (S.cash < fare) { c.toast(`요금이 ${c.fmt(fare)}예요`); return; }
		S.cash -= fare; did('ride'); c.save(); if (!bus) { bus = busMesh(); scene.add(bus); } bus.visible = true;
		const r = { name: `응애버스 ${to.name}행`, x: from.x, z: from.z, price: 0, air: false, cam: 13, secs: R.secs, end: [to.x, to.z],
			seat(st, T, t) { const [x, z] = track(R, t), [x1, z1] = track(R, t + .25), [x0, z0] = track(R, t - .25), y = ground(x, z), yaw = Math.atan2(x1 - x0, z1 - z0), l = Math.hypot(x1 - x0, z1 - z0) || 1; if (!r.y0 || Math.abs(r.y0 - y) > 3) r.y0 = y; r.y0 += (y - r.y0) * .2; r.yaw = r.yaw == null ? yaw : r.yaw + wrapA(yaw - r.yaw) * .2; const g = (ground(x + Math.sin(r.yaw) * 4, z + Math.cos(r.yaw) * 4) - ground(x - Math.sin(r.yaw) * 4, z - Math.cos(r.yaw) * 4)) / 8; r.p = (r.p || 0) + (Math.atan(g) - (r.p || 0)) * .15;
				bus.position.set(x, r.y0, z); bus.rotation.set(-r.p, r.yaw, 0); bus.updateMatrixWorld(true); const q = new V3(.85, 1.98, 1.35).applyMatrix4(bus.matrixWorld); return [q.x, q.y, q.z, r.yaw]; },
			exit(s) { s.t = R.secs; c.toast(`😴 푹 자고 일어나니 ${to.name}이에요`); return true; }, // asleep until the end
			hint: s => `🚌 ${to.name}행 · ${Math.ceil(Math.max(0, s.left) / 60)}분쯤 남음 · <kbd>F</kbd> 자고 가기 (바로 도착)` };
		game.seat = { r, t: 0, on: false }; riding = r;
	}
	let riding = null; const fareOf = (a, b) => Math.round((50 + Math.hypot(a.x - b.x, a.z - b.z) * .03) / 10) * 10;
	function busPage(from = STOPS.reduce((b, s) => Math.hypot(s.x - at().x, s.z - at().z) < Math.hypot(b.x - at().x, b.z - at().z) ? s : b)) {
		const sc = c.phonePage('🚌 응애버스', near(from, 12) ? `${from.name}에서 출발해요. 어디로 갈까요?` : '가까운 정류장에 가면 탈 수 있어요. 누르면 정류장까지 길을 표시해요.');
		if (near(from, 12)) { for (const s of STOPS) if (s !== from) c.phoneBtn(sc, s.name, `${(Math.hypot(s.x - from.x, s.z - from.z) / 1000).toFixed(1)}km`, null, true, () => { c.closePhone(); ride(from, s); }).querySelector('em').textContent = c.fmt(fareOf(from, s)); }
		else for (const s of [...STOPS].sort((a, b) => Math.hypot(a.x - at().x, a.z - at().z) - Math.hypot(b.x - at().x, b.z - at().z))) c.phoneBtn(sc, s.name, `${(Math.hypot(s.x - at().x, s.z - at().z) / 1000).toFixed(1)}km 떨어진 정류장`, null, true, () => { c.setWaypoint(null); c.setWaypoint(s.x, s.z); c.closePhone(); });
	}

	// ---------------------------------------------------------------- between the two airports
	const GATES = [{ name: '응애국제공항', to: '응애비앤비', x: 644, z: 1444 }, { name: '응애비앤비 공항', to: '응애국제공항', x: 3138, z: 5086 }], FARE = 1500;
	const WAYS = [ // [x, z, height, speed]
		[[60, 1862, 0, 3], [300, 1862, 0, 45], [760, 1862, 0, 78], [1000, 1862, 4, 84], [1500, 1900, 90, 100], [2100, 2300, 260, 130], [2300, 3300, 330, 140], [1700, 4100, 300, 140], [300, 4300, 260, 130], [-700, 4600, 210, 110], [-700, 5150, 165, 95], [300, 5240, 110, 85], [1300, 5240, 42, 78], [1900, 5240, 2, 72], [2100, 5240, 0, 60], [2700, 5240, 0, 22], [2960, 5240, 0, 5]],
		[[1920, 5240, 0, 3], [2160, 5240, 0, 45], [2640, 5240, 0, 78], [2900, 5240, 5, 84], [3500, 5150, 90, 100], [3900, 4500, 220, 125], [3300, 3300, 320, 140], [1500, 2750, 320, 140], [-300, 2700, 260, 130], [-1100, 2400, 190, 110], [-1250, 2000, 130, 90], [-800, 1870, 70, 80], [-250, 1862, 14, 74], [30, 1862, 0, 68], [420, 1862, 0, 34], [800, 1862, 0, 6]],
	];
	for (const g of GATES) { world.landmarks.push({ name: g.to + '행 비행기', x: g.x, z: g.z }); c.marker(g.x, c.groundY(g.x, g.z), g.z, 0xe8405a); }
	let jet = null;
	function fly(i) {
		const why = c.blocked(); if (why) { c.toast(why); return; } if (game.wanted) { c.toast('수배 중에는 탈 수 없어요'); return; } if (S.cash < FARE) { c.toast(`표가 ${c.fmt(FARE)}예요`); return; } S.cash -= FARE; did('ride'); c.save();
		if (!jet) { jet = world.airTour.planes[1].g.clone(true); jet.traverse(o => { o.visible = true; o.updateMatrixWorld = THREE.Object3D.prototype.updateMatrixWorld; o.matrixAutoUpdate = true; }); jet.rotation.order = 'YXZ'; scene.add(jet); } jet.visible = true;
		const K = WAYS[i], cv = new THREE.CatmullRomCurve3(K.map(k => new V3(k[0], k[2], k[1])), false, 'centripetal'), n = (K.length - 1) * 40, P = [], T = [0]; for (let q = 0; q <= n; q++) { const p = cv.getPoint(q / n), k = Math.min(K.length - 2, Math.floor(q / 40)), f = q / 40 - k; p.v = K[k][3] + (K[k + 1][3] - K[k][3]) * f; p.y = K[k][2] === 0 && K[k + 1][2] === 0 ? 0 : Math.max(0, p.y); P.push(p); if (q) T.push(T[q - 1] + p.distanceTo(P[q - 1]) / Math.max(3, (p.v + P[q - 1].v) / 2)); }
		const point = (t, o = new V3()) => { t = clamp(t, 0, T[n]); let a = 0, b = n; while (b - a > 1) { const m = (a + b) >> 1; T[m] <= t ? a = m : b = m; } return o.lerpVectors(P[a], P[b], (t - T[a]) / (T[b] - T[a] || 1)); }, g = GATES[1 - i]; let roll = 0;
		const r = { name: g.name + '행 비행기', x: GATES[i].x, z: GATES[i].z, air: true, cam: 46, secs: T[n], end: [g.x, g.z],
			seat(st, w, t) { const p = point(t), a = point(t + .5), b = point(t - .5), yaw = Math.atan2(a.x - b.x, a.z - b.z), a2 = point(t + 2), b2 = point(t - 2), turn = wrapA(Math.atan2(a2.x - p.x, a2.z - p.z) - Math.atan2(p.x - b2.x, p.z - b2.z)); roll += (clamp(-turn * 1.4, -.5, .5) * smooth(p.y / 40) - roll) * .05; jet.position.set(p.x, p.y + CURB, p.z); jet.rotation.set(-Math.atan2(a.y - b.y, Math.hypot(a.x - b.x, a.z - b.z)), yaw, roll); jet.updateMatrixWorld(true); const q = new V3(1.36, 3.33, 1.8).applyMatrix4(jet.matrixWorld); return [q.x, q.y, q.z, yaw]; },
			exit(s) { s.t = r.secs; c.toast(`😴 자고 일어나니 ${g.name}이에요`); return true; }, hint: s => `✈️ ${g.name}행 · ${Math.ceil(Math.max(0, s.left))}초 남음 · <kbd>F</kbd> 자고 가기 (바로 도착)` };
		game.seat = { r, t: 0, on: false }; riding = r;
	}

	// ---------------------------------------------------------------- toll gates
	let last = null;
	const arms = TOLLS.flatMap(t => [-6.9, -2.5, 2.5, 6.9].map(o => { const g = new THREE.Group(), L = []; for (let k = 0; k < 6; k++) L.push([BX(.6, .1, .1), k % 2 ? 0xf4f4f0 : 0xd8301e, [.3 + k * .6, 0, 0]]); g.add(part(L)); const inner = Math.abs(o) < 4, lane = o < 0 ? -1 : 1; const x0 = o - 1.8; g.position.set(t.h ? t.x : t.x + x0, t.y + 1.05, t.h ? t.z + x0 : t.z); g.rotation.order = 'YXZ'; g.rotation.y = t.h ? -H : 0; g.visible = false; scene.add(g); return { t, o, g, inner, lane, a: 0 }; }));
	function tolls(dt) {
		const p = c.player(), k = p.car, q = at(), t = TOLLS.find(t => Math.hypot(q.x - t.x, q.z - t.z) < 160); for (const a of arms) a.g.visible = !!t && a.t === t; if (!t) { last = null; return; }
		for (const a of arms) if (a.t === t) { let open = false; for (const v of c.cars) { const along = (t.h ? v.pos.x : v.pos.z) - (t.h ? t.x : t.z), side = (t.h ? v.pos.z : v.pos.x) - (t.h ? t.z : t.x); if (Math.abs(along) < 26 && Math.abs(side - a.o) < 2.4) open = true; } a.a += ((open ? 1.35 : 0) - a.a) * Math.min(1, dt * 9); a.g.rotation.z = a.a; }
		const along = (t.h ? q.x : q.z) - (t.h ? t.x : t.z), side = Math.abs((t.h ? q.z : q.x) - (t.h ? t.z : t.x)); if (k && last && last.t === t && last.v > 0 !== along > 0 && side < 9.4 && Math.abs(along) < 30) {
			const quick = side < 4.4, v = Math.abs(k.vf) * 3.6, fee = (n, msg) => { n = Math.min(n, Math.max(0, S.cash)); S.cash -= n; c.toast(msg(c.fmt(n))); c.save(); };
			if (k.police || k.type === 'police') c.toast('🚓 경찰차는 통행료가 없어요');
			else if (quick && S.hipass) { fee(TOLL / 2, n => `📟 띵동~ 하이패스 ${n} 결제 (50% 할인)`); c.sfx(1320); S.tolls = (S.tolls || 0) + 1; }
			else if (quick) { fee(TOLL * 10, n => `📷 단말기 없이 하이패스 차로를 지나 ${n}를 냈어요 · 폰 > 할 거리에서 단말기를 살 수 있어요`); c.tone(240, .4, 'square', .05); }
			else if (v > 60) { fee(TOLL * 5, n => `📷 돈을 안 내고 달려서 ${n}가 청구됐어요 · 천천히 지나가세요`); c.tone(240, .4, 'square', .05); }
			else { fee(TOLL, n => `🎫 통행료 ${n}를 냈어요`); c.sfx(880); }
		}
		last = { t, v: along };
	}

	// ---------------------------------------------------------------- 습격: taken from the broker. Go there, get through every wave and the boss, hold out at the safe, shake off the police
	const HIDE = PADS.filter(p => p.raid).map(p => ({ ...p, x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2, gate: { x: (p.x0 + p.x1) / 2, z: p.z1 + 6 }, safe: { x: (p.x0 + p.x1) / 2, z: (p.z0 + p.z1) / 2 + SAFE[p.id] }, pay: LOOT[p.id] })), NEAR = 110, OPEN = 30, AWAY = 600, FREE = 60; let R = null, safe = null;
	for (const h of HIDE) world.landmarks.push({ name: h.name, x: h.gate.x, z: h.gate.z });
	const wait = h => Math.max(0, ((S.raidRest ||= {})[h.id] || 0) + REST * 1000 - Date.now()), standing = h => { const g = c.hideout?.(h.id); return g ? [...g.mobs.values()].filter(n => !n.dead && !(n.mob?.st & 1)) : null; };
	const job = () => HIDE.find(h => h.id === S.raidJob) || null, guide = h => { c.setWaypoint(null); c.setWaypoint(h.gate.x, h.gate.z); };
	function take(h) {
		if (R) { c.toast('하던 습격을 먼저 끝내세요'); return; } if (S.raidJob === h.id) { S.raidJob = null; c.setWaypoint(null); c.save(); c.toast('습격 의뢰를 포기했어요'); return; }
		S.raidJob = h.id; c.save(); guide(h); c.toast(`🔥 습격 의뢰 수락 · ${h.name}으로 가세요`); c.sfx(520);
	}
	const contracts = () => HIDE.map(h => ({ title: `🔥 습격 · ${h.name}${S.raidJob === h.id ? ' · 받은 의뢰' : ''}`, off: !!wait(h) && S.raidJob !== h.id, pay: h.pay, go: () => take(h),
		desc: S.raidJob === h.id ? '다시 누르면 포기해요' : wait(h) ? `${Math.ceil(wait(h) / 60000)}분 뒤에 다시 받을 수 있어요` : `방탄조끼를 입은 경비 ${HARD.waves.length}무리와 두목, 금고 ${OPEN}초 버티기, 수배 5성 추격까지. 쓰러지면 실패.` }));
	function begin(h) {
		R = { h, t: 0, ask: 0, hold: 0, got: false, seen: false, clear: false }; if (!safe) { safe = new THREE.Group(); safe.add(part([[BX(1.5, 1.7, 1.2), 0x3a4048, [0, .85, 0]], [BX(1.3, 1.5, .08), 0x5a626a, [0, .85, .62]], [CY(.22, .22, .1, 20), 0xd8b23a, [.1, .9, .7], [H, 0, 0]], [BX(.08, .5, .1), 0xd8b23a, [-.4, .85, .7]]])); const b = new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 24, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xffc83a, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); b.position.y = 12; safe.add(b); scene.add(safe); }
		safe.position.set(h.safe.x, h.y + CURB, h.safe.z); safe.visible = true; c.setWaypoint(null); c.toast(`🔥 습격 시작 · ${h.name}의 경비를 모두 쓰러뜨리세요`); c.sfx(520);
	}
	function stopRaid(ok, msg) { const h = R?.h; R = null; S.raidJob = null; if (safe) safe.visible = false; if (ok) { pay(h.pay); did('heist'); S.hits = (S.hits || 0) + 1; (S.raidRest ||= {})[h.id] = Date.now(); c.toast(`💰 습격 성공! +${c.fmt(h.pay)}`); c.sfx(1320); } else if (msg) c.toast(msg); c.save(); }
	function raid(dt) {
		const p = c.player(), q = at();
		if (!R) { // on the way: anything goes, the bus and the plane as well
			const h = job(); if (!h || p.dead || game.inside || Math.hypot(q.x - h.x, q.z - h.z) > NEAR) return ''; const why = c.blocked(); if (why) return `🔥 ${h.name} · ${why}`; begin(h);
		}
		const h = R.h, d = Math.hypot(q.x - h.x, q.z - h.z); if (p.dead) { stopRaid(false, '습격 실패 · 브로커에게 다시 의뢰를 받으세요'); return ''; } if (game.inside) return '🔥 습격 중'; R.t += dt;
		if (R.got) { const cop = c.copsNear?.(FREE); if (d > AWAY && !cop) { stopRaid(true); return ''; } return d > AWAY ? `🚨 추격을 떼어내세요 · ${FREE}m 안에 경찰이 있어요` : `🔥 돈가방을 챙겼어요 · 멀리 달아나세요 (${Math.round(AWAY - d)}m)`; }
		if (d > 260) { stopRaid(false, '습격 실패 · 너무 멀리 떠났어요'); return ''; }
		const L = standing(h), M = c.hideout?.(h.id)?.meta, n = L?.length, W = HARD.waves.length; R.left = L || [];
		if (n && M?.raid) R.seen = true; else if (!R.seen && R.t > R.ask) { R.ask = R.t + 3; c.raidHideout?.(h.id); } // whoever runs the guards may not have heard it the first time
		if (!R.clear) {
			if (!(R.seen && M?.raid && M.w >= W && n === 0)) { const b = L?.find(n => n.mob.type === 1); return `🔥 ${h.name} · ${b ? `👑 두목 ${Math.ceil(b.mob.hp / b.mob.max * 100)}% · ` : ''}${M?.w || 1}/${W}번째 무리 · 남은 경비 ${n ?? '…'}명`; }
			R.clear = true; c.toast('🔓 금고를 여세요 · 열기 시작하면 지원군이 와요'); c.sfx(880);
		}
		if (!p.car && Math.hypot(p.pos.x - h.safe.x, p.pos.z - h.safe.z) < 4) {
			if (!R.called) { R.called = true; c.raidHideout?.(h.id, true); c.toast('🚨 지원군이 와요! 금고 앞에서 버티세요'); c.tone(300, .3, 'sawtooth', .05); }
			R.hold += dt; if ((R.hold * 5 | 0) !== ((R.hold - dt) * 5 | 0)) c.tone(900 + R.hold * 15, .03, 'square', .03); if (R.hold > OPEN) { R.got = true; safe.visible = false; c.crime?.(Math.max(0, 5 - game.wanted)); c.toast('🚨 경보가 울렸어요! 경찰이 총출동해요'); c.sfx(1100); } return `🔓 금고 여는 중 ${Math.round(R.hold / OPEN * 100)}%${n ? ` · 지원군 ${n}명` : ''}`;
		}
		R.hold = Math.max(0, R.hold - dt); return R.called ? `🔓 금고로 돌아가세요 · 진행이 줄고 있어요 ${Math.round(R.hold / OPEN * 100)}%` : '🔓 노란 빛이 나는 금고를 여세요';
	}

	// ---------------------------------------------------------------- sports: [name, throws, prize per point, most]. Hold to gather power, let go to shoot
	const blk = k => BLOCKS.find(b => b.kind === k), so = blk('soccer'), ba = blk('ballpark'), co = blk('courts'), fo = blk('football');
	const GAMES = {
		kick: { name: '승부차기', n: 5, per: 4000, max: 20000, x: so.cx + 52 - 11, z: so.cz, yaw: H, r: .11, v: [16, 17], up: .16, tip: '골키퍼를 피해 골대 안으로 차세요' },
		field: { name: '필드골', n: 5, per: 4000, max: 20000, x: fo.cx + 55 - 32, z: fo.cz, yaw: H, r: .13, v: [17, 14], up: .62, tip: '노란 기둥 사이로 높이 차세요' },
		three: { name: '3점 슛 대회', n: 10, per: 2000, max: 20000, x: co.x0 + 32 + 12.7 - 6.75, z: co.z0 + 30, yaw: H, r: .12, v: [6.6, 5], up: .86, tip: '골대 뒤판을 보고 힘을 맞춰 던지세요' },
		derby: { name: '홈런 더비', n: 10, per: 1500, max: 15000, x: ba.x0 + 44, z: ba.z0 + 44, yaw: Math.PI / 4, r: .05, tip: '공이 홈에 올 때 눌러서 치세요' },
	};
	for (const k in GAMES) { const g = GAMES[k]; world.landmarks.push({ name: g.name, x: g.x, z: g.z }); c.marker(g.x, CURB, g.z, 0x4adf7a); }
	let G = null, ball = null, keeper = null, bat = null; const fwd = a => new V3(Math.sin(a), 0, Math.cos(a));
	function play(id) {
		const why = c.blocked(); if (why) { c.toast(why); return; } if (game.wanted) { c.toast('수배 중에는 할 수 없어요'); return; } const g = GAMES[id], p = c.player();
		G = game.fair = { id: id === 'three' ? 'hoop' : id, kind: id, g, name: g.name, left: g.n, n: 0, cam: id === 'derby' ? 4.4 : 3.6, cross: id !== 'derby', wait: .6, pow: 0, wind: 0 }; pressed.delete('f'); mouse.clicked = false; c.snap(); c.tone(660, .12, 'sine', .08);
		p.pos.set(g.x - Math.sin(g.yaw) * .9, CURB, g.z - Math.cos(g.yaw) * .9); if (id === 'derby') p.pos.set(g.x - .75, CURB, g.z + .75); p.yaw = p.camYaw = g.yaw; p.camPitch = id === 'three' ? .12 : id === 'derby' ? -.06 : .05;
		if (!ball) { ball = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 })); ball.castShadow = true; scene.add(ball); } ball.visible = true; ball.scale.set(g.r, g.r, g.r * (id === 'field' ? 1.7 : 1)); ball.material.color.set({ kick: 0xf4f4f0, field: 0x8a4a26, three: 0xd8641e, derby: 0xf4f4f0 }[id]);
		if (id === 'kick') { if (!keeper) { const F = [], skin = 0xe0ac86; F.push([CY(.17, .2, .62, 14), 0xf2c23a, [0, 1.16, 0], [0, 0, 0], [1, 1, .7]], [new THREE.SphereGeometry(.13, 14, 10), skin, [0, 1.66, 0]], [new THREE.SphereGeometry(.137, 14, 8, 0, 6.283, 0, 1.6), 0x2a1c12, [0, 1.69, -.015]]); for (const s of [-1, 1]) F.push([CY(.055, .05, .62, 8), 0xf2c23a, [s * .42, 1.5, 0], [0, 0, -s * 1.05]], [BX(.12, .14, .08), 0xf4f4f0, [s * .72, 1.68, 0]], [CY(.08, .07, .82, 10), 0x24262a, [s * .12, .45, 0]], [BX(.1, .08, .26), 0x101214, [s * .12, .04, .06]]); keeper = part(F); scene.add(keeper); } keeper.visible = true; }
		if (id === 'derby') { if (!bat) { bat = part([[CY(.033, .018, .86, 12), 0xc89a5a, [0, .43, 0]]]); scene.add(bat); } bat.visible = true; } reset(); c.toast(`${g.name} · ${g.tip}`);
	}
	function reset() { const g = G.g; if (G.kind === 'field') G.wind = (Math.random() < .5 ? -1 : 1) * (1.5 + Math.random() * 4); G.live = false; G.pow = 0; G.v = new V3(); G.t = 0; if (G.kind === 'derby') { G.pitch = 1.1 + Math.random() * 1.1; G.sp = 24 + Math.random() * 13; G.curve = (Math.random() - .5) * .5; ball.visible = false; } else ball.position.set(g.x, CURB + (G.kind === 'three' ? 1.6 : g.r), g.z); }
	function leave(finished) {
		const p = c.player(), g = G.g; if (finished) { const prize = Math.min(g.max, G.n * g.per), key = 'us_' + G.kind, rec = G.n > ((S.fair ||= {})[key] || 0); if (rec) S.fair[key] = G.n; S.cash += prize; did('fair'); c.toast(`${g.name} · ${G.n}${G.kind === 'three' ? '점' : '개'} · 상금 ${c.fmt(prize)}${rec ? ' · 최고 기록!' : ''}`); c.tone(990, .2, 'sine', .1); c.save(); }
		for (const o of [ball, keeper, bat]) if (o) o.visible = false; G = game.fair = null; p.vel.set(0, 0, 0); p.pos.x -= Math.sin(g.yaw) * 1.5; p.pos.z -= Math.cos(g.yaw) * 1.5; c.snap();
	}
	const good = (n, msg) => { G.n += n; G.done = msg; c.tone(880, .16, 'sine', .12); setTimeout(() => c.tone(1320, .2, 'sine', .1), 120); game.hitMark = .15; c.toast(msg); }, bad = msg => { G.done = msg; c.toast(msg); c.tone(220, .2, 'sine', .06); };
	const force = t => { const u = (t * .85) % 2; return u < 1 ? u : 2 - u; };
	function hold(dt) {
		if (!G) return false; const p = c.player(), g = G.g; if (p.dead) { leave(false); return false; } p.vel.set(0, 0, 0); p.k = p.run = p.aim = 0; p.onGround = true; p.model.visible = true; p.model.userData.head.visible = c.view() !== 'first'; for (const t in p.guns) p.guns[t].visible = false; p.vm.group.visible = false; p.punch = Math.max(0, p.punch - dt * 2.4); p.yaw = G.kind === 'derby' ? g.yaw + 1.25 : p.camYaw; p.pose({}); G.wait -= dt; G.t += dt;
		if (keeper?.visible) { const gx = so.cx + 51.6, dive = G.live ? clamp((G.to ?? 0) - keeper.position.z + so.cz * 0, -3.2, 3.2) : 0; if (!G.live) keeper.position.set(gx, CURB, so.cz + Math.sin(performance.now() / 620) * 1.5); else keeper.position.z += clamp(dive, -1, 1) * 3.4 * dt; keeper.rotation.y = -H; keeper.rotation.z = G.live ? clamp((keeper.position.z - so.cz) * .32, -1, 1) : 0; }
		if (G.done) { G.end = (G.end || 0) + dt; if (G.live) move(dt); if (G.end > 1.5) { G.done = null; G.end = 0; if (--G.left <= 0) leave(true); else reset(); } return true; }
		if (G.kind === 'derby') { derby(dt); return true; }
		if (!G.live) {
			if (mouse.left && G.wait <= 0) G.pow += dt; else if (G.pow) {
				const k = force(G.pow), yaw = p.camYaw, e = clamp(p.camPitch + g.up, .02, 1.3), v = g.v[0] + g.v[1] * k; G.pow = 0; G.live = true; G.t = 0; p.punch = 1; G.v.set(Math.sin(yaw) * Math.cos(e) * v, Math.sin(e) * v, Math.cos(yaw) * Math.cos(e) * v); c.thud(.4);
				if (G.kind === 'three') ball.position.set(p.pos.x + Math.sin(yaw) * .4, CURB + 2.1, p.pos.z + Math.cos(yaw) * .4); else if (G.kind === 'kick') G.to = Math.random() < .62 ? g.z + (Math.cos(yaw) / Math.max(.2, Math.sin(yaw))) * 11 : g.z + (Math.random() - .5) * 7; // the keeper often guesses right
			} else if (G.kind === 'three') ball.position.set(p.pos.x + Math.sin(p.yaw) * .35, CURB + 1.25, p.pos.z + Math.cos(p.yaw) * .35);
		} else move(dt);
		return true;
	}
	function move(dt) {
		const g = G.g, b = ball.position; for (let s = 0; s < 4; s++) {
			const q = dt / 4, x0 = b.x, y0 = b.y, z0 = b.z; G.v.y -= 9.8 * q; if (G.wind) G.v.z += G.wind * q * .7; b.addScaledVector(G.v, q); ball.rotation.x += G.v.length() * q * 3; if (b.y < CURB + g.r && G.v.y < 0) { b.y = CURB + g.r; G.v.y *= -.5; G.v.x *= .86; G.v.z *= .86; }
			if (G.done) continue;
			if (G.kind === 'kick') { const X = so.cx + 51.4; if (x0 < X && b.x >= X && Math.hypot(b.z - keeper.position.z, Math.max(0, b.y - 1.7)) < .82) { G.v.x *= -.4; G.v.z += (b.z - keeper.position.z) * 6; bad('🧤 막혔어요!'); } const L = so.cx + 52; if (!G.done && x0 < L && b.x >= L) { if (Math.abs(b.z - so.cz) < 3.6 && b.y < 2.42) { good(1, '⚽ 골!'); G.v.multiplyScalar(.15); } else bad('빗나갔어요'); } }
			else if (G.kind === 'field') { const L = fo.cx + 55; if (x0 < L && b.x >= L) Math.abs(b.z - fo.cz) < 2.75 && b.y > 3.1 ? good(1, '🏈 성공!') : bad(b.y <= 3.1 ? '너무 낮았어요' : '빗나갔어요'); }
			else { const cx = co.x0 + 32 + 12.74, cy = CURB + 3.05, cz = co.z0 + 30, d = Math.hypot(b.x - cx, b.z - cz), n = new V3(b.x - cx, 0, b.z - cz); if (y0 >= cy && b.y < cy && d < .2) { good(G.left === 1 ? 2 : 1, '🏀 들어갔어요!'); G.v.set(G.v.x * .1, G.v.y * .4, G.v.z * .1); } else { n.setLength(.23); const e = new V3(b.x - cx - n.x, b.y - cy, b.z - cz - n.z), l = e.length(); if (l < g.r + .02 && l > 1e-4) { e.divideScalar(l); b.addScaledVector(e, g.r + .02 - l); const vn = G.v.dot(e); if (vn < 0) { G.v.addScaledVector(e, -1.5 * vn); c.tone(240, .05, 'square', .03); } } const W = co.x0 + 32 + 12.97 - g.r; if (b.x > W && x0 <= W + .3 && Math.abs(b.z - cz) < .95 && b.y > cy - .15 && b.y < cy + 1.1 && G.v.x > 0) { b.x = W; G.v.x *= -.5; c.thud(.15); } } }
		}
		if (!G.done && (G.t > 4.5 || b.y <= CURB + g.r + .01 && G.kind !== 'kick')) bad('아쉬워요');
	}
	function derby(dt) {
		const g = G.g, p = c.player(), f = fwd(g.yaw), b = ball.position, sw = G.swing || 0; G.swing = Math.max(0, sw - dt * 3.2); bat.position.set(p.pos.x + f.x * .15, CURB + 1.05, p.pos.z + f.z * .15); const a = sw > 0 ? g.yaw + 2.2 - (1 - sw) * 3.4 : g.yaw + 2.4; bat.rotation.set(0, 0, 0); bat.rotation.order = 'YXZ'; bat.rotation.y = a; bat.rotation.x = sw > 0 ? 1.45 : .35;
		if (G.live) { move2(dt); return; } G.pitch -= dt; if (G.pitch > 0) { if (mouse.clicked) mouse.clicked = false; return; }
		if (!ball.visible) { ball.visible = true; G.d = 18.4; } G.d -= G.sp * dt; const u = clamp(G.d / 18.4, -1, 1); b.set(g.x + f.x * G.d - f.z * G.curve * Math.sin(u * 3), CURB + .95 + .85 * u + .25 * Math.sin(Math.max(0, u) * 3.1), g.z + f.z * G.d + f.x * G.curve * Math.sin(u * 3));
		if (mouse.clicked && !sw) { mouse.clicked = false; G.swing = 1; c.tone(160, .1, 'sine', .08); const e = (G.d - .7) / G.sp; if (Math.abs(e) < .085) { // hit: the closer to the right moment, the harder and the straighter
			const k = 1 - Math.abs(e) / .085, v = 25 + 22 * k, yaw = g.yaw + e * 9, up = .32 + k * .2 + (Math.random() - .5) * .16; G.live = true; G.t = 0; G.v.set(Math.sin(yaw) * Math.cos(up) * v, Math.sin(up) * v, Math.cos(yaw) * Math.cos(up) * v); G.foul = Math.abs(e * 9) > Math.PI / 4; c.thud(.8); c.shake(.12); G.cam = 9; } }
		if (G.d < -3 && !G.live) { ball.visible = false; bad('⚾ 스트라이크'); }
	}
	function move2(dt) { const g = G.g, b = ball.position; G.v.y -= 9.8 * dt; G.v.multiplyScalar(1 - .06 * dt); b.addScaledVector(G.v, dt); const d = Math.hypot(b.x - g.x, b.z - g.z), p = c.player(); p.camYaw += wrapA(Math.atan2(b.x - p.pos.x, b.z - p.pos.z) - p.camYaw) * Math.min(1, dt * 3); if (!G.done && (d > 104 && b.y > 3.4 || b.y < CURB + .1)) { G.cam = 4.4; if (G.foul) bad('파울'); else if (b.y > 3.4) good(1, `💥 홈런! ${Math.round(d + b.y)}m`); else bad(`${Math.round(d)}m · 담장을 못 넘겼어요`); } }

	// ---------------------------------------------------------------- shady bags: bought in one city, worth more in another
	const dealer = () => { for (const d of DEALERS) { const q = dealerSpot(d); if (near(q, 3)) return { d, q, id: d.city.id + Math.floor(Date.now() / 1.2e6 + d.city.cx) }; } return null; };
	const worth = d => { const f = S.bags?.from, a = CITIES.find(q => q.id === f), k = Math.sin(Math.floor(Date.now() / 1.2e6) * 7.3 + d.city.cx) * .5 + .5; return a ? Math.round((BAG * 1.15 + Math.hypot(a.cx - d.city.cx, a.cz - d.city.cz) * 1.3 * (.6 + .8 * k)) / 100) * 100 : 0; };
	function deal() {
		const n = S.bags?.n || 0, D = dealer(); if (!D) return ''; if (S.snitch === D.id) return ''; const sell = n && S.bags.from !== D.d.city.id;
		if (pressed.has('r') && !n) { pressed.delete('r'); S.snitch = D.id; pay(15000); c.toast(`🚔 신고했어요 · 경찰이 마약상을 잡아갔어요 · 포상금 ${c.fmt(15000)}`); c.sfx(1100); c.dealerGone?.(D.d.city.id); return ''; }
		if (pressed.has('f')) {
			pressed.delete('f'); if (game.wanted) { c.toast('🕶 "경찰 달고 오면 거래 안 해."'); return ''; }
			if (sell) { const w = worth(D.d); S.bags.n--; pay(w); c.toast(`💼 가방을 넘겼어요 +${c.fmt(w)} · 남은 가방 ${S.bags.n}개`); c.sfx(990); if (Math.random() < .3) { c.crime?.(1); c.toast('🚨 누가 보고 신고했어요!'); } }
			else if (n >= MAXBAG) c.toast(`가방은 ${MAXBAG}개까지 들 수 있어요`); else if (S.cash < BAG) c.toast(`가방 하나에 ${c.fmt(BAG)}예요`); else { S.cash -= BAG; S.bags = { n: n + 1, from: D.d.city.id }; c.save(); c.toast(`💼 수상한 가방 ${n + 1}개 · 다른 도시의 마약상에게 넘기면 돈이 돼요`); c.sfx(700); if (Math.random() < .12) c.crime?.(1); }
			return '';
		}
		return sell ? `<kbd>F</kbd> 수상한 가방 넘기기 ${c.fmt(worth(D.d))} (${n}개)` : `<kbd>F</kbd> 수상한 가방 사기 ${c.fmt(BAG)}${n ? '' : ` · <kbd>R</kbd> 경찰에 신고 (포상금 ${c.fmt(15000)})`}`;
	}

	// ---------------------------------------------------------------- the big telescope
	const ob = PADS.find(p => p.id === 'observatory'), eye = { x: (ob.x0 + ob.x1) / 2, z: ob.z0 + 66 }; c.marker(eye.x, ob.y + CURB, eye.z, 0x9a7aff); let sky = null;
	const skyKey = e => { if (e.code !== 'Escape' && !keymap.is(e, 'f')) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) look(); };
	function look() { // drawn once per target, turned slowly
		if (sky) { sky.el.remove(); removeEventListener('keydown', skyKey, true); sky = null; c.setUi(null); return; } const el = document.createElement('div'); el.style.cssText = 'position:fixed;inset:0;z-index:40;background:#000;display:grid;place-items:center'; const cv = document.createElement('canvas'), n = cv.width = cv.height = Math.min(innerWidth, innerHeight) * Math.min(2, devicePixelRatio); cv.style.cssText = `width:${Math.min(innerWidth, innerHeight)}px;height:${Math.min(innerWidth, innerHeight)}px`;
		const tip = document.createElement('div'); tip.style.cssText = 'position:absolute;bottom:18px;left:0;right:0;text-align:center;color:#dfe6ff;font:600 16px sans-serif;text-shadow:0 1px 4px #000'; const b = (t, f) => { const q = document.createElement('button'); q.textContent = t; q.style.cssText = 'margin:0 6px;padding:9px 16px;border:0;border-radius:9px;background:#2a3a6a;color:#fff;font:600 15px sans-serif'; q.onclick = f; return q; };
		const name = document.createElement('div'); name.style.marginBottom = '9px'; tip.append(name, b('다음 별 보기', () => { sky.i = (sky.i + 1) % 5; }), b('그만 보기', () => look())); el.append(cv, tip); document.body.append(el); c.setUi('sky'); addEventListener('keydown', skyKey, true); sky = { el, cv, g: cv.getContext('2d'), n, i: 0, t: 0, name }; let t0 = performance.now(); const run = t => { if (!sky) return; drawSky(Math.min(.1, Math.max(0, t - t0) / 1000)); t0 = t; requestAnimationFrame(run); }; drawSky(0); requestAnimationFrame(run);
	}
	function drawSky(dt) {
		const { g, n, i } = sky; sky.t += dt; const R = n / 2, t = sky.t; g.save(); g.clearRect(0, 0, n, n); g.beginPath(); g.arc(R, R, R * .96, 0, 7); g.clip(); g.fillStyle = '#04060f'; g.fillRect(0, 0, n, n); let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
		for (let k = 0; k < 420; k++) { const x = (rnd() * n * 1.2 + t * n * .004) % (n * 1.2) - n * .1, y = rnd() * n, a = rnd(); g.fillStyle = `rgba(${200 + a * 55},${210 + a * 30},255,${.25 + a * .7 * (.75 + .25 * Math.sin(t * 3 + k))})`; g.beginPath(); g.arc(x, y, (.4 + a * a * 1.7) * n / 800, 0, 7); g.fill(); }
		const ball = (r, c0, c1) => { const q = g.createRadialGradient(R - r * .4, R - r * .4, r * .1, R, R, r); q.addColorStop(0, c0); q.addColorStop(.9, c1); q.addColorStop(1, '#05060a'); g.fillStyle = q; g.beginPath(); g.arc(R, R, r, 0, 7); g.fill(); };
		if (i === 0) { ball(R * .62, '#f4f1e6', '#a8a498'); for (let k = 0; k < 46; k++) { const a = rnd() * 6.28, d = Math.sqrt(rnd()) * R * .55, r = (.01 + rnd() * rnd() * .075) * R, x = R + Math.cos(a) * d, y = R + Math.sin(a) * d; g.fillStyle = `rgba(90,86,80,${.12 + rnd() * .22})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,252,240,.28)'; g.lineWidth = r * .16; g.beginPath(); g.arc(x, y, r, .6, 3.4); g.stroke(); } }
		else if (i === 1) { const ring = (a0, a1) => { for (let k = 0; k < 16; k++) { g.strokeStyle = `rgba(${220 - k * 4},${196 - k * 4},${150 - k * 3},${k === 9 ? .08 : .62})`; g.lineWidth = R * .013; g.beginPath(); g.ellipse(R, R, R * (.42 + k * .017), R * (.42 + k * .017) * .3, -.25, a0, a1); g.stroke(); } }; ring(Math.PI, Math.PI * 2); ball(R * .31, '#f4e0b0', '#b8955a'); ring(0, Math.PI); }
		else if (i === 2) { ball(R * .5, '#f0dcc0', '#a87850'); g.save(); g.beginPath(); g.arc(R, R, R * .5, 0, 7); g.clip(); for (let k = 0; k < 9; k++) { g.fillStyle = ['rgba(150,90,56,.42)', 'rgba(240,226,200,.3)'][k % 2]; g.beginPath(); g.ellipse(R, R * (.56 + k * .11), R * .52, R * (.03 + rnd() * .03), 0, 0, 7); g.fill(); } g.fillStyle = 'rgba(190,70,40,.75)'; g.beginPath(); g.ellipse(R + Math.sin(t * .15) * R * .3, R * 1.18, R * .11, R * .055, 0, 0, 7); g.fill(); g.restore(); for (let k = 0; k < 4; k++) { g.fillStyle = '#e8e4d8'; g.beginPath(); g.arc(R + Math.cos(t * .1 * (k + 1) + k * 2) * R * (.62 + k * .08), R + (k - 1.5) * R * .02, R * .012, 0, 7); g.fill(); } }
		else if (i === 3) { g.globalCompositeOperation = 'lighter'; for (let k = 0; k < 1500; k++) { const d = rnd(), a = d * 5.4 + (k % 2) * Math.PI + (rnd() + rnd() + rnd() - 1.5) * 1.5 + t * .02, r = d * R * .74, x = Math.cos(a) * r, y = Math.sin(a) * r * .5; g.fillStyle = d < .3 ? 'rgba(255,226,180,.16)' : 'rgba(130,160,255,.14)'; g.beginPath(); g.arc(R + x * .94 - y * .3, R + y * .94 + x * .3, (.008 + rnd() * .022) * R, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; const q = g.createRadialGradient(R, R, 0, R, R, R * .2); q.addColorStop(0, 'rgba(255,244,214,1)'); q.addColorStop(1, 'rgba(255,220,160,0)'); g.fillStyle = q; g.fillRect(0, 0, n, n); }
		else { ball(R * .3, '#f4a070', '#a8482a'); g.fillStyle = 'rgba(250,250,255,.85)'; g.beginPath(); g.ellipse(R, R * .725, R * .09, R * .022, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(90,34,20,.4)'; g.beginPath(); g.ellipse(R * 1.02, R * 1.04, R * .17, R * .06, .2, 0, 7); g.fill(); }
		g.restore(); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; g.beginPath(); g.moveTo(R, R * .06); g.lineTo(R, R * 1.94); g.moveTo(R * .06, R); g.lineTo(R * 1.94, R); g.stroke(); sky.name.textContent = '🔭 ' + ['달', '토성', '목성', '안드로메다 은하', '화성'][i];
	}

	// ---------------------------------------------------------------- for trips.js
	const LIST = () => { const sp = GAMES; return [
		['🚌 응애버스', '도시와 도시를 잇는 버스 · 자고 가면 바로 도착', null, () => busPage()],
		['📟 하이패스 단말기', S.hipass ? `달려 있어요 · 통행료 50% 할인 · ${S.tolls || 0}번 통과` : `${c.fmt(PASS)} · 파란 차로를 멈추지 않고 지나가요`, null, () => { if (S.hipass) c.toast('📟 이미 달려 있어요'); else if (S.cash < PASS) c.toast('돈이 모자라요'); else { S.cash -= PASS; S.hipass = true; c.save(); c.closePhone(); c.toast('📟 하이패스 단말기를 달았어요 · 모든 차에서 쓸 수 있어요'); c.sfx(1320); } }],
		...GATES.map(g => [`✈️ ${g.to}행 비행기`, `${g.name} · 표 ${c.fmt(FARE)}`, g]),
		job() ? [`🔥 습격 · ${job().name}`, `받은 의뢰 · ${c.fmt(job().pay)}`, job().gate] : ['🔥 습격', `뒷골목 브로커에게 의뢰를 받으세요 · 매우 어려움 · 최대 ${c.fmt(Math.max(...HIDE.map(h => h.pay)))}`, c.crimePoi()],
		...Object.entries(sp).map(([k, g]) => [`${{ kick: '⚽', field: '🏈', three: '🏀', derby: '⚾' }[k]} ${g.name}`, `스포츠 시티 · 상금 최대 ${c.fmt(g.max)}${S.fair?.['us_' + k] ? ` · 최고 ${S.fair['us_' + k]}` : ''}`, g]),
		['🔭 응애 천문대', '큰 망원경으로 달과 토성 보기 · 무료', eye],
		['🕶 수상한 사람', `도시마다 한 명 · 20분마다 자리를 옮겨요${S.bags?.n ? ` · 가방 ${S.bags.n}개` : ''}`, dealerSpot(DEALERS.reduce((a, d) => { const f = q => Math.hypot(dealerSpot(q).x - at().x, dealerSpot(q).z - at().z); return f(d) < f(a) ? d : a; }))],
		...[['🗼 응애타워', '뉴응애시티 · 가장 높은 빌딩, 승강기로 전망대까지', '응애타워'], ['💃 클럽 응애', '뉴응애시티의 밤', '클럽 응애'], ['🎬 응애우드 대극장', '별들의 거리', '응애우드 대극장'], ['🎰 피라미드 카지노', '라스응애스', '피라미드 카지노']].map(([t, d, n]) => { const b = blockOf(n); return [t, d, { x: b.cx, z: b.z1 + 4 }]; }),
	]; };
	return {
		LIST, contracts, take, hold, busPage, ride, fly, play, STOPS, HIDE, GAMES, get state() { return { G, R, ball }; },
		update(dt) {
			if (riding && (!game.seat || game.seat.r !== riding)) { riding = null; if (bus) bus.visible = false; if (jet) jet.visible = false; }
			if (south(at().x, at().z)) tolls(dt); else if (last) { last = null; for (const a of arms) a.g.visible = false; }
			if (c.player().dead && S.bags?.n) { S.bags = null; c.toast('💼 가방을 모두 빼앗겼어요'); }
			if (G) return `${G.name} · ${G.n}${G.kind === 'three' ? '점' : '개'} · 남은 기회 ${G.left}번${G.wind ? ` · 바람 ${G.wind > 0 ? '➡' : '⬅'} ${Math.abs(G.wind).toFixed(1)}m/s` : ''}${G.pow ? ' · ' + '▮'.repeat(Math.round(force(G.pow) * 12)).padEnd(12, '▯') : ''}`;
			return raid(dt);
		},
		prompt() {
			if (G) { if (pressed.has('f')) { pressed.delete('f'); leave(false); c.toast('그만뒀어요'); return ''; } return '<kbd>F</kbd> 그만하기'; }
			const p = c.player(); if (p.car) return ''; const hit = f => { if (!pressed.has('f')) return false; pressed.delete('f'); f(); return true; };
			for (const s of STOPS) if (near(s, 3)) return hit(() => { c.openPhone(); busPage(s); }) ? '' : `<kbd>F</kbd> 응애버스 타기 · ${s.name}`;
			for (const [i, g] of GATES.entries()) if (near(g)) return hit(() => fly(i)) ? '' : `<kbd>F</kbd> ${g.to}행 비행기 타기 ${c.fmt(FARE)}`;
			for (const k in GAMES) if (near(GAMES[k])) return hit(() => play(k)) ? '' : `<kbd>F</kbd> ${GAMES[k].name} · 무료 · 상금 최대 ${c.fmt(GAMES[k].max)}`;
			if (!job()) for (const h of HIDE) if (near(h.gate, 3.4)) return `${h.name} · 습격은 뒷골목 브로커에게 의뢰를 받아야 해요`;
			if (near(eye, 3)) return hit(look) ? '' : '<kbd>F</kbd> 큰 망원경으로 별 보기';
			return deal();
		},
		icons: () => [...(R && !R.got ? [{ x: R.h.safe.x, z: R.h.safe.z, col: '#ffc83a', label: '금고', r: 8 }, ...(R.left || []).map(n => ({ x: n.pos.x, z: n.pos.z, col: n.mob?.type ? '#ffd23a' : '#ff3030', label: '', r: n.mob?.type ? 9 : 6 }))] : []), ...DEALERS.map(d => dealerSpot(d)).filter(q => Math.hypot(q.x - at().x, q.z - at().z) < 420).map(q => ({ x: q.x, z: q.z, col: '#b08aff', label: '수상한 사람', r: 6 }))],
		get on() { return !!G || !!R; }, get hot() { return !!R; }, stop() { if (G) leave(false); if (R) stopRaid(false); if (sky) look(); },
	};
}
