// 응애 지하철 1호선: the platform with its trains, a room like the inside of a house (the street entrances are in stations.js).
// One platform between two tracks. Trains run on a clock; when the player is on board, the train stands still and the platform
// slides away instead, tunnel lamps rush past, and the next station slides in.
import { did } from './daily.js';
import * as THREE from 'three';
import * as T from './tex.js';
import { painted } from './regions.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import { STATIONS } from './land.js';
import { linesAt, exitsNear } from './metronet.js';
import { CX } from './home.js';

const V3 = THREE.Vector3, BX = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const FARE = 2;

// ---------------------------------------------------------------- below
export function createMetro(ctx) {
	const { S, game, toast, fmt, save, pressed, scene } = ctx;
	const LEN = 46, HALF = LEN / 2, PW = 4.4, DOORS = [-15, -9, -3, 3, 9, 15], H = 3.9; // platform half width, train doors along z
	let R = null;
	// the two ways on from a station. Whoever has just come from one side goes on to another one in the same direction
	const lead = (L, st, s, from, was) => { const n = L.to.get(st), on = n.filter(q => q !== from); return from ? s === was ? on[(R?.turn || 0) % (on.length || 1)] || from : from : s < 0 ? n[0] : n[1] || n[0]; };
	const next = s => lead(R.line, R.st, s, R.from, R.was), nameOf = st => /역$/.test(st.name) ? st.name : st.name + '역';

	function enter(st, back) {
		if (S.cash < FARE) { toast(`지하철 요금 ${fmt(FARE)}가 필요해요`); return; }
		S.cash -= FARE; S.metroRides = (S.metroRides || 0) + 1; did('metro'); save(); open(st, linesAt(st)[0], back);
	}
	function open(st, line, back) {
		if (typeof st === 'number') st = STATIONS[st]; line ||= linesAt(st)[0]; const HEX = new THREE.Color(line.color).getHex(); back ||= { x: st.sx ?? st.x, z: st.sz ?? st.z, yaw: st.yaw || 0 };
		const g = new THREE.Group(); g.userData.indoor = true; const plat = new THREE.Group(), own = [], solids = [], mat = o => { const m = new THREE.MeshStandardMaterial(o); own.push(m); return m; }; g.add(plat);
		const vc = mat({ vertexColors: true, roughness: .6 }), lit = new THREE.MeshBasicMaterial({ vertexColors: true }), tile = mat({ map: T.sidewalk().map, vertexColors: true, roughness: .35 }), glass = mat({ color: 0xa8c8d0, transparent: true, opacity: .22, roughness: .05, metalness: .2, depthWrite: false }); own.push(lit);
		const mesh = (parts, m, to = plat) => { const o = new THREE.Mesh(painted(parts), m); o.receiveShadow = true; o.position.x = CX; to.add(o); return o; };
		// platform: floor, pillars, benches, ceiling with light strips, tunnel walls, screen doors
		const P = [], L = [], F = [[BX(PW * 2, .2, LEN), 0xd8d6ce, [0, -.1, 0]]];
		for (const s of [-1, 1]) {
			F.push([BX(.5, .012, LEN), 0xe8c33a, [s * (PW - .75), .006, 0]]);
			P.push([BX(.3, H + 1.4, LEN + 40), 0xb8bcb8, [s * 8.4, H / 2 - .7, 0]], [BX(.05, .5, LEN), HEX, [s * 8.22, 2.1, 0]], [BX(4, .1, LEN + 40), 0x2c2c2a, [s * 6.4, -1.2, 0]], [BX(.12, .16, LEN + 40), 0x8a8478, [s * 5.6, -1.08, 0]], [BX(.12, .16, LEN + 40), 0x8a8478, [s * 7.1, -1.08, 0]], [BX(.2, 1.2, LEN), 0x6a6a66, [s * PW, -.6, 0]]);
			let z = -HALF; for (const d of [...DOORS, null]) { const e = d === null ? HALF : d - .8; P.push([BX(.1, .5, e - z), 0xc8ccd0, [s * PW, .25, (z + e) / 2]], [BX(.12, .12, .12), 0xc8ccd0, [s * PW, 1.2, z]]); const pane = new THREE.Mesh(BX(.05, 1.75, e - z), glass); pane.position.set(CX + s * PW, 1.38, (z + e) / 2); plat.add(pane); solids.push({ x0: CX + s * PW - .15, x1: CX + s * PW + .15, z0: z, z1: e, h: 9 }); if (d !== null) z = d + .8; }
			P.push([BX(.3, .6, LEN), 0xe4e6e4, [s * PW, 2.6, 0]], [BX(.32, .16, LEN), HEX, [s * PW, 2.52, 0]]);
		}
		L.push([BX(17, .2, LEN), 0x8e9094, [0, H + .1, 0]]); for (let z = -HALF + 3; z < HALF; z += 6) for (const x of [-2.6, 2.6]) L.push([BX(.3, .06, 4.4), 0xffffff, [x, H - .04, z]]);
		for (const z of [-14, -6, 6, 14]) { P.push([BX(.8, H, .8), 0xe8e4da, [0, H / 2, z]], [BX(.84, .5, .84), HEX, [0, 2.4, z]]); solids.push({ x0: CX - .45, x1: CX + .45, z0: z - .45, z1: z + .45, h: 9 }); }
		for (const z of [-10, 10]) { P.push([BX(1, .08, 3), 0x9a7a50, [0, .45, z]], [BX(.7, .42, 2.6), 0x4a4e52, [0, .22, z]]); solids.push({ x0: CX - .55, x1: CX + .55, z0: z - 1.55, z1: z + 1.55, h: .5 }); }
		for (let k = 0; k < 12; k++) P.push([BX(3, .18 * (k + 1), .32), k % 2 ? 0xb8b4aa : 0xc8c4ba, [0, .09 * (k + 1), HALF - 3.9 + k * .32]]); for (const x of [-1.6, 1.6]) { P.push([BX(.15, 3, 4), 0xdadcda, [x, 1.5, HALF - 2]]); solids.push({ x0: CX + x - .1, x1: CX + x + .1, z0: HALF - 4, z1: HALF, h: 9 }); } solids.push({ x0: CX - 1.6, x1: CX + 1.6, z0: HALF - 3.4, z1: HALF, h: 9 });
		for (const s of [-1, 1]) { P.push([BX(PW * 2 + .4, H, .2), 0xd8dcd8, [0, H / 2, s * HALF]]); solids.push({ x0: CX - 9, x1: CX + 9, z0: s > 0 ? HALF - .1 : -HALF - 1, z1: s > 0 ? HALF + 1 : -HALF + .1, h: 9 }); }
		const uv = mesh(F, tile).geometry.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 3, uv.getY(k) * 15); mesh(P, vc); mesh(L, lit); // floor tiles of 3 m
		// signs are redrawn for every station
		const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 256; const tex = T.canvasTexture(cv), sm = new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }); own.push(sm);
		for (const z of [-12, 0, 12]) for (const s of [-1, 1]) for (const f of [-1, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4, 1), sm); m.position.set(CX + s * 2.4, 3.1, z + f * .04); m.rotation.y = f > 0 ? 0 : Math.PI; plat.add(m); }
		for (const s of [-1, 1]) for (const z of [-12, 0, 12]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(4.8, 1.2), sm); m.position.set(CX + s * 8.22, 1.3, z); m.rotation.y = -s * Math.PI / 2; plat.add(m); }
		const exitS = new THREE.Mesh(new THREE.PlaneGeometry(2.4, .6), new THREE.MeshBasicMaterial({ map: T.signTexture('나가는 곳', '#e8c33a', '#1c1c1c') })); exitS.position.set(CX, 2.9, HALF - 4.05); exitS.rotation.y = Math.PI; plat.add(exitS); own.push(exitS.material);
		// two trains; the side facing the platform has the doors
		const doorG = painted([[BX(.06, 1.95, .74), 0xc4cacc, [0, 1.0, 0]], [BX(.08, .8, .4), 0x24323a, [0, 1.35, 0]]]), trains = [-1, 1].map(s => {
			const G = new THREE.Group(), x0 = s * (PW + .32), x1 = s * (PW + 3.1), xm = (x0 + x1) / 2, B = [], I = [[BX(2.9, .12, 38), 0xa4a8aa, [xm, 2.55, 0]]]; const shell = (x, holes) => { let z = -19; for (const d of [...(holes ? DOORS : []), null]) { const e = d === null ? 19 : d - .75; B.push([BX(.1, .95, e - z), 0xdfe4e6, [x, .47, (z + e) / 2]], [BX(.12, .22, e - z), HEX, [x, .85, (z + e) / 2]], [BX(.1, .55, e - z), 0xdfe4e6, [x, 2.22, (z + e) / 2]]); for (let q = z; q <= e + .01; q += (e - z) / Math.max(1, Math.round((e - z) / 1.6))) B.push([BX(.1, 1.1, .16), 0xdfe4e6, [x, 1.45, q]]); if (d !== null) { B.push([BX(.1, .42, 1.5), 0xdfe4e6, [x, 2.3, d]]); z = d + .75; } } const w = new THREE.Mesh(BX(.03, 1.06, 38), glass); if (!holes) { w.position.set(CX + x, 1.45, 0); G.add(w); } };
			shell(x0, true); shell(x1, false); B.push([BX(2.9, .1, 38), 0x8a8e90, [xm, -.06, 0]], [BX(2.7, .5, 36), 0x34383a, [xm, -.4, 0]]); for (const z of [-19, 19]) { B.push([BX(2.9, 2.6, .12), 0xdfe4e6, [xm, 1.25, z]]); B.push([BX(2.2, .9, .16), 0x1c262c, [xm, 1.6, z]]); }
			const bench = (x, z0, z1) => B.push([BX(.5, .1, z1 - z0), 0x3a7a9a, [x, .45, (z0 + z1) / 2]], [BX(.1, .5, z1 - z0), 0x3a7a9a, [x + Math.sign(x - xm) * .22, .78, (z0 + z1) / 2]], [BX(.44, .4, z1 - z0 - .3), 0xb8bcbe, [x, .2, (z0 + z1) / 2]]); bench(x1 - s * .34, -18.5, 18.5); for (let k = 0; k < DOORS.length - 1; k++) bench(x0 + s * .34, DOORS[k] + 1.2, DOORS[k + 1] - 1.2);
			for (const d of DOORS) for (const q of [-1, 1]) B.push([new THREE.CylinderGeometry(.025, .025, 2.5, 8), 0xd8c060, [x0 + s * .55, 1.25, d + q * .95]]); for (const x of [xm - .55, xm + .55]) { B.push([new THREE.CylinderGeometry(.018, .018, 36, 6), 0xd8dcdc, [x, 2.05, 0], [Math.PI / 2, 0, 0]]); for (let z = -17; z < 18; z += 1) B.push([BX(.02, .15, .09), 0xf2f2ee, [x, 1.96, z]]); } for (const x of [xm]) I.push([BX(.34, .03, 35), 0xffffff, [x, 2.47, 0]]);
			for (const z of [-19.08, 19.08]) for (const q of [-.8, .8]) I.push([BX(.3, .16, .04), 0xfff6d8, [xm + q, .7, z]]);
			mesh(B, vc, G); mesh(I, lit, G); const doors = DOORS.flatMap(d => [-1, 1].map(q => { const m = new THREE.Mesh(doorG, vc); m.position.set(CX + x0, .02, d + q * .37); m.userData = { d, q }; G.add(m); return m; })); g.add(G);
			const wallS = [{ x0: CX + Math.min(x1 - s * .62, x1 + s * .5), x1: CX + Math.max(x1 - s * .62, x1 + s * .5), z0: -20, z1: 20, h: 9 }, ...[-1, 1].map(q => ({ x0: CX + Math.min(x0, x1), x1: CX + Math.max(x0, x1), z0: q > 0 ? 18.9 : -20, z1: q > 0 ? 20 : -18.9, h: 9 }))]; let z = -HALF; for (const d of [...DOORS, null]) { const e = d === null ? HALF : d - .75; wallS.push({ x0: CX + x0 - .1, x1: CX + x0 + .1, z0: z, z1: e, h: 9 }); if (d !== null) z = d + .75; } solids.push(...wallS);
			const shut = DOORS.map(d => ({ x0: CX + s * PW - .2, x1: CX + s * PW + .2, z0: d - .8, z1: d + .8, h: 9 })).concat([{ x0: CX + Math.min(s * PW, x0) - .3, x1: CX + Math.max(s * PW, x0) + .3, z0: -HALF, z1: HALF, h: -1 }]);
			return { s, G, doors, shut: shut.slice(0, DOORS.length), t: s < 0 ? 0 : 11, open: 0, xm };
		});
		// tunnel lamps for the ride
		const tun = new THREE.Group(), lamp = []; for (const s of [-1, 1]) for (let k = 0; k < 14; k++) { lamp.push([BX(.08, .12, 1.4), 0xffe6b0, [s * 8.2, 2.2, -84 + k * 12]], [BX(.08, .12, 1.4), 0xffe6b0, [s * .6, 2.2, -78 + k * 12]]); } const tw = []; for (const s of [-1, 1]) for (const x of [8.4, .3]) tw.push([BX(.3, 6, 190), 0x3a3a38, [s * x, 1.5, 0]]); for (let k = 0; k < 32; k++) for (const s of [-1, 1]) tw.push([BX(.36, 6, .5), 0x4a4a46, [s * 8.3, 1.5, -93 + k * 6]], [BX(.36, 6, .5), 0x4a4a46, [s * .4, 1.5, -93 + k * 6]]); mesh(lamp, lit, tun); mesh(tw, vc, tun); tun.visible = false; g.add(tun);
		R = { st, line, back, from: null, was: 0, turn: 0, g, plat, trains, tun, own, solids, base: [...solids], cv, tex, ride: null, people: [], doorG };
		const n = ctx.isMobile ? 3 : 8; for (let k = 0; k < n; k++) { const s = k % 2 ? 1 : -1, sit = k > 3, e = new ctx.Human({ shirt: MD.SHIRTS[k * 3 % 7], pants: MD.PANTS[k % 5], skin: MD.SKINS[k * 2 % 5], hair: MD.HAIRS[k % 5], longHair: k % 3 === 0 }, CX, 0); const tr = sit ? trains[k % 2] : null; e.home = sit ? [tr.s * (PW + 2.75), -14 + k * 4.4] : [s * (1.6 + k * .4), -8 + k * 5.5]; e.tr = tr; e.sit = sit; e.yaw = sit ? -tr.s * Math.PI / 2 : s * Math.PI / 2; e.pos.set(CX + e.home[0], sit ? .02 : 0, e.home[1]); e.seed = 311 + k * 97; e.model.userData.indoor = true; R.people.push(e); }
		paint(); ctx.openZone({ kind: 'metro', name: `${nameOf(st)} · ${line.name}`, back: new V3(back.x, 0, back.z), backYaw: back.yaw, group: g, solids, h: H, spawn: new V3(CX, 0, HALF - 4.8), yaw: Math.PI, light: { y: H - .6, z: 0, i: 60, color: 0xf4f6ff, dist: 40 }, env: .55, hemi: 1.25, sun: false });
		if (!S.metroTip) { S.metroTip = 1; toast(`🚇 ${side(-1)} 방면은 한쪽, ${side(1)} 방면은 반대쪽이에요. 문이 열리면 걸어서 타세요`); }
	}
	const side = s => next(s).name;
	function paint() { // the station name board: previous < here > next
		const g = R.cv.getContext('2d'), W = 1024; g.fillStyle = '#f6f8f6'; g.fillRect(0, 0, W, 256); g.fillStyle = R.line.color; g.fillRect(0, 150, W, 26); g.fillStyle = '#fff'; g.strokeStyle = R.line.color; g.lineWidth = 10; g.beginPath(); g.arc(W / 2, 163, 26, 0, 7); g.fill(); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#14281c'; g.font = '900 92px system-ui,"Apple SD Gothic Neo",sans-serif'; g.fillText(R.st.name, W / 2, 80, 960); g.font = '700 44px system-ui,"Apple SD Gothic Neo",sans-serif'; g.textAlign = 'left'; g.fillText('‹ ' + side(-1), 40, 214); g.textAlign = 'right'; g.fillText(side(1) + ' ›', W - 40, 214); R.tex.needsUpdate = true;
	}
	const IN = 5, STOP = 11, OUT = 5, GONE = 9, LOOP = IN + STOP + OUT + GONE;
	const away = u => 90 * u * u; // metres from the stop, u 0..1

	function interact(dt) {
		const p = ctx.player(); if (!R) return ''; let msg = '';
		R.solids.length = 0; R.solids.push(...R.base);
		const lx = p.pos.x - CX, aboard = Math.abs(lx) > PW + .25;
		for (const t of R.trains) {
			const riding = R.ride?.t === t; let off = 0, want = 0;
			if (!riding) { if (!R.ride) t.t += dt; const u = t.t % LOOP; if (u < IN) off = -away(1 - u / IN); else if (u < IN + STOP) { want = u - IN > .6 && u - IN < STOP - 1.6 ? 1 : 0; t.left = IN + STOP - u; } else if (u < IN + STOP + OUT) { off = away((u - IN - STOP) / OUT); if (aboard && Math.sign(lx) === t.s && t.open < .05 && !R.ride) { R.ride = { t, u: 0 }; off = 0; ctx.tone(660, .12, 'sine', .05); } } else off = 999; t.G.visible = off < 200; t.G.position.z = off === 999 ? 0 : -t.s * off; }
			t.open += Math.max(-dt * 1.2, Math.min(dt * 1.2, want - t.open)); for (const d of t.doors) d.position.z = d.userData.d + d.userData.q * (.37 + t.open * .72); if (t.open < .75) R.solids.push(...t.shut); if (want && !t.was) { ctx.tone(880, .1, 'sine', .05); setTimeout(() => ctx.tone(1175, .16, 'sine', .05), 130); } t.was = want;
		}
		if (R.ride) { // the station leaves, the tunnel passes, the next one comes
			const r = R.ride, t = r.t, T0 = 6, T1 = 11, T2 = 17; r.u += dt; let z = 0; for (const o of R.trains) if (o !== t) o.G.visible = false;
			if (r.u < T0) z = t.s * away(r.u / T0) * 1.3; else if (r.u < T1) z = 999; else { if (!r.got) { r.got = true; const to = next(t.s); R.from = R.st; R.was = t.s; R.st = to; R.turn++; paint(); const more = linesAt(to).filter(l => l !== R.line).map(l => l.name); toast(`이번 역은 ${nameOf(to)}입니다${more.length ? ` · ${more.join(', ')} 갈아타는 곳` : ''}`); } z = -t.s * away(1 - (r.u - T1) / (T2 - T1)) * 1.3; }
			R.plat.visible = Math.abs(z) < 115; R.plat.position.z = z === 999 ? 0 : z; R.tun.visible = Math.abs(z) > 24; const speed = Math.min(1, r.u / T0, Math.max(0, (T2 - r.u) / 6)) * 26; r.z = (r.z || 0) + speed * dt; R.tun.position.z = t.s * (r.z % 12); if (speed > 2) { t.G.position.y = Math.sin(r.u * 19) * .006; game.shake = Math.max(game.shake || 0, .05); }
			msg = r.u < T1 ? `다음 역 · ${(r.got ? R.st : next(t.s)).name}` : `이번 역 · ${R.st.name}`;
			if (r.u >= T2) { R.plat.position.z = 0; R.plat.visible = true; R.tun.visible = false; t.G.position.y = 0; t.t = Math.floor(t.t / LOOP) * LOOP + IN; R.ride = null; const st = R.st, b = wayOut(st); game.inside.name = `${nameOf(st)} · ${R.line.name}`; game.inside.back.set(b.x, 0, b.z); game.inside.backYaw = b.yaw; for (const o of R.trains) if (o !== t) o.t = IN + STOP + OUT + 1; }
		} else {
			const t = R.trains.find(q => q.s === Math.sign(lx || 1)), other = R.trains.find(q => q !== t);
			if (aboard) msg = `곧 출발합니다 · 다음 역 ${side(t.s)}`;
			else if (p.pos.z > HALF - 5.6 && Math.abs(lx) < 2) { const L = linesAt(R.st), to = L[(L.indexOf(R.line) + 1) % L.length]; msg = '<kbd>F</kbd> 지상으로 나가기 · ' + R.st.name + (L.length > 1 ? ` · <kbd>R</kbd> ${to.name} 갈아타기` : ''); if (pressed.has('f')) { ctx.leave(); return ''; } if (L.length > 1 && pressed.has('r')) { pressed.delete('r'); const q = R.st, b = game.inside.back, back = { x: b.x, z: b.z, yaw: game.inside.backYaw }; scene.remove(R.g); dispose(); open(q, to, back); return ''; } }
			else { const w = q => { const u = q.t % LOOP; return u >= IN && u < IN + STOP - 2 ? '지금 타세요' : `${Math.ceil(u < IN ? IN - u : LOOP - u + IN)}초 뒤`; }; msg = `${side(t.s)} 방면 ${w(t)} · 반대쪽 ${side(other.s)} 방면 ${w(other)}`; }
		}
		for (const e of R.people) { const vis = e.tr ? e.tr.G.visible : R.plat.visible; e.model.visible = vis; e.pos.z = e.home[1] + (e.tr ? e.tr.G.position.z : R.plat.position.z); if (vis) { e.pose({ sit: e.sit }); if (ctx.real()) AS.wantAvatar(e.model, true, e.seed); e.model.visible = true; } }
		return msg;
	}
	const wayOut = st => { if (STATIONS.includes(st)) return st; let b = null, bd = 1e9; for (const e of exitsNear(st.x, st.z, 330)) { if (e.st !== st) continue; const d = Math.hypot(e.sx - st.x, e.sz - st.z); if (d < bd) { bd = d; b = e; } } return b ? { x: b.sx, z: b.sz, yaw: b.yaw } : { x: st.x, z: st.z, yaw: 0 }; };
	function dispose() { if (!R) return; for (const e of R.people) { AS.wantAvatar(e.model, false); scene.remove(e.model); } R.g.traverse(o => o.geometry?.dispose()); R.tex.dispose(); for (const m of R.own) m.dispose(); R = null; }
	function prompt() {
		const p = ctx.player().pos, at = STATIONS.find(st => Math.hypot(st.x - p.x, st.z - p.z) < 2.4) || exitsNear(p.x, p.z, 8).find(e => Math.hypot(e.sx - p.x, e.sz - p.z) < 2.4); if (!at) return ''; const st = at.st || at;
		if (game.wanted) return '수배 중에는 개찰구를 지날 수 없어요'; if (pressed.has('f')) { pressed.delete('f'); enter(st, { x: at.sx ?? at.x, z: at.sz ?? at.z, yaw: at.yaw }); return ''; } return `<kbd>F</kbd> ${nameOf(st)}${at.n ? ` ${at.n}번 출구` : ''} · ${linesAt(st).map(l => l.name).join(', ')} 타기 ${fmt(FARE)}`;
	}
	return { interact, dispose, prompt, shop: () => false, open, get room() { return R; } };
}
