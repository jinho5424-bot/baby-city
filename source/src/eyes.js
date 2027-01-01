// Who saw it (v4.44): a deed only brings stars when somebody or a camera saw it and got the call through, and the police only know
// what they were told. Three parts:
//   1. deed(): who has a free line of sight to the player, or at least to the place where it happened: officers, people, drivers, cameras.
//   2. reports: people get over the shock, stop and phone; a camera's operator needs a moment. The first call that gets through is the star.
//      Whoever is down, dead or has his hands up does not call (drop(n) for anything else that keeps somebody from calling: hostages, bribes).
//   3. the description: game.known = { look, car }. Other clothes or another car, changed out of sight, and officers have to come close
//      to recognise the player (masked()). The army is not fooled.
// Numbers are at the top. Everything here is local to one player's game.
import * as THREE from 'three';
import { merge, xf } from './models.js';

const V3 = THREE.Vector3, rand = Math.random, clamp = (v, a, b) => v < a ? a : v > b ? b : v, wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const SEE = { day: 34, night: 23, loud: 10, air: 210, spot: 28, driver: 26, cop: 60, cam: 30 }; // metres
const CALL = { shock: [1.4, 2.2], man: [5.5, 2], driver: [7, 2.5], cam: [7, 2] };              // seconds, and up to so many more
const FAST = 3;              // how much faster the search ends while nobody recognises the player
const NEED = 3;              // how different clothes must be: see differs()
const FIX = 240;             // seconds until a broken camera is repaired
const SWING = .75, CONE = 1.05; // a camera turns this far to each side, and sees this far to each side of where it looks
export const PHONE = { p: [0, -.07, .03], r: [0, Math.PI / 2, 0] }; // how it lies in the hand
const hash = (x, z) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };

// ---------------------------------------------------------------- colours in words, for what the police are looking for
export function tint(hex) {
	if (hex == null || hex === '') return ''; const q = new THREE.Color(hex).getHSL({}, THREE.SRGBColorSpace);
	if (q.l < .13) return '검은색'; if (q.s < .13) return q.l > .78 ? '흰색' : q.l > .35 ? '회색' : '짙은 회색'; if (q.l > .9) return '흰색';
	const h = q.h * 360, dark = q.l < .24; if (h < 14 || h >= 345) return dark ? '검붉은색' : '빨간색'; if (h < 42) return q.l < .42 ? '갈색' : '주황색'; if (h < 68) return q.l < .4 ? '황갈색' : '노란색'; if (h < 165) return dark ? '짙은 초록색' : '초록색'; if (h < 200) return '청록색'; if (h < 255) return dark ? '남색' : '파란색'; if (h < 290) return '보라색'; return '분홍색';
}
const far = (a, b) => { if (!a !== !b) return true; if (!a || a === b) return false; const p = new THREE.Color(a), q = new THREE.Color(b); return Math.hypot(p.r - q.r, p.g - q.g, p.b - q.b) > .12; }; // a shade more or less is the same shirt to anybody
// a whole other person or costume: 4; the top 2; mask or glasses 2; trousers, hair, hat 1 each
export function differs(a, b) { return (a.body !== b.body ? 4 : 0) + (a.suit !== b.suit ? 4 : 0) + (far(a.top, b.top) ? 2 : 0) + (a.face !== b.face ? 2 : 0) + (far(a.bottom, b.bottom) ? 1 : 0) + (far(a.hair, b.hair) || a.long !== b.long ? 1 : 0) + (a.hat !== b.hat ? 1 : 0); }

// c: { game, npcs, cars, scene, mobile, player(), ride(): the vehicle one sits in or null, ai(), night(), look(): what the player wears, paint(car), poles(): [{ x, y, z, ry }], fallen(x, z),
//      low(): how far one is seen while crouching, 1 standing, suit(): the flying suit is on, armed(): a gun is raised, off(): no police at all now, star(report): the call got through, toast, spark, tone }
export function createEyes(c) {
	const { game, npcs, cars, scene } = c, _a = new V3(), _b = new V3();
	let reports = [], noise = { t: -9, x: 0, z: 0, r: 0 }, lastEye = -99, susp = 0, told = -99, quietT = -99, copT = 0, copNear = 0, hinted = 0, was = false;
	const me = () => { const v = c.ride(), p = v ? v.pos : c.player().pos; return _a.set(p.x, p.y + (v ? (v.V?.H || 1.4) * .75 : 1.3), p.z); };
	const open = v => !v || !!(v.V && (v.V.bike || v.V.light)); // everybody can see who sits on it
	const air = () => c.suit() || !!game.ride;
	const human = n => !(n.dead || n.down || n.mob || n.cop || n.gang || n.coopGang || n.robber || n.thief || n.held || n.bed || n.rest || n.fly || n.bike || n.safe);
	const facing = (yaw, dx, dz, w) => Math.abs(wrapA(Math.atan2(dx, dz) - yaw)) < w;
	const now = () => ({ look: c.look(), car: c.ride() });
	const carOf = v => v ? { o: v, paint: c.paint(v), name: v.V?.name || v.D?.name || '탈것' } : null;

	// ---------------------------------------------------------------- 1. who saw it
	// at: where it happened, if that is not where the player is. Returns { cops, me: [...], spot: [...] }
	function look(at) {
		const p = me().clone(), loud = game.time - noise.t < 1.1, up = air(), R = up ? SEE.air : (c.night() > .55 ? SEE.night : SEE.day) * (loud ? 1 : c.low?.() || 1) + (loud ? SEE.loud : 0), sees = c.ai().sees, out = { cops: false, me: [], spot: [] };
		const s = at && Math.hypot(at.x - p.x, at.z - p.z) > 6 ? _b.set(at.x, at.y + .8, at.z).clone() : null, list = [];
		for (const n of npcs) {
			const dx = p.x - n.pos.x, dz = p.z - n.pos.z, d = Math.hypot(dx, dz), e = s ? Math.hypot(s.x - n.pos.x, s.z - n.pos.z) : 1e9;
			if (n.cop) { if (!n.cop.ems && !n.dead && !n.down && d < SEE.cop && !out.cops && sees(n.pos.x, n.pos.y + 1.5, n.pos.z, p.x, p.y, p.z)) out.cops = true; continue; }
			if (human(n) && (d < R || e < SEE.spot)) list.push({ n, d, e, dx, dz, k: Math.min(d, e) });
		}
		list.sort((a, b) => a.k - b.k);
		for (const q of list.slice(0, 16)) {
			const { n } = q, y = n.pos.y + 1.5;
			if (q.d < R && (loud || up || q.d < 5 || facing(n.yaw, q.dx, q.dz, 1.75)) && sees(n.pos.x, y, n.pos.z, p.x, p.y, p.z)) out.me.push({ n, d: q.d });
			else if (s && q.e < SEE.spot && (loud || q.e < 7 || facing(n.yaw, s.x - n.pos.x, s.z - n.pos.z, 1.75)) && sees(n.pos.x, y, n.pos.z, s.x, s.y, s.z)) out.spot.push({ n, d: q.e });
		}
		const mine = c.ride(); for (const k of cars) {
			if (k === mine || k.wrecked || k.fly || !k.occ?.length || !k.ai) continue; const dx = p.x - k.pos.x, dz = p.z - k.pos.z, d = Math.hypot(dx, dz); if (d > (k.police ? 55 : SEE.driver) || !k.police && !facing(k.a, dx, dz, 1.3)) continue;
			if (!sees(k.pos.x, k.pos.y + 1.2, k.pos.z, p.x, p.y, p.z)) continue; if (k.police) out.cops = true; else out.me.push({ car: k, d: d + 12 });
		}
		for (const m of cams) if (!m.off && inView(m, p)) out.me.push({ cam: m, d: 40 });
		return out;
	}
	// → null: nobody saw it. { me: the player himself was seen, now: the police know at once }. With no stars yet a report starts instead, and that is null, too
	function deed(amount, at) {
		if (c.off()) return null;
		const L = look(at); if (L.cops) { sighted(); reports.length = 0; return { me: true, now: true }; }
		const seen = L.me.length + L.spot.length; if (!seen) { if (amount >= 1 && !reports.length && !game.wanted && game.time - quietT > 5) { quietT = game.time; c.toast('🤫 아무도 못 봤어요'); } return null; }
		if (game.wanted) { if (L.me.length) learn(); return { me: L.me.length > 0, now: true }; } // they are on the phone with somebody already
		game.heat += amount; if (game.heat < 1) return null;
		const fresh = !reports.length, P = c.ride(), at0 = at && !L.me.length ? at : P ? P.pos : c.player().pos, know = L.me.length ? { look: open(P) ? c.look() : null, car: carOf(P) } : {};
		const people = [...L.me, ...L.spot.map(q => ({ ...q, blind: true }))].sort((a, b) => a.d - b.d); let men = reports.filter(r => !r.cam).length;
		for (const q of people) {
			const had = reports.find(r => q.n ? r.n === q.n : q.cam ? r.cam === q.cam : r.car === q.car); if (had) { if (!q.blind) had.know = { look: know.look || had.know.look, car: know.car || had.know.car }; continue; }
			if (q.cam ? reports.some(r => r.cam) : men >= 3) continue; if (!q.cam) men++;
			const [t, more] = q.cam ? CALL.cam : q.car ? CALL.driver : CALL.man;
			reports.push({ n: q.n, car: q.car, cam: q.cam, know: q.blind ? {} : know, x: at0.x, z: at0.z, t: 0, done: 0, need: t + rand() * more, shock: q.n ? CALL.shock[0] + rand() * CALL.shock[1] : 0, calling: !q.n, lx: q.n?.pos.x, lz: q.n?.pos.z });
		}
		if (fresh && reports.length) {
			const who = reports.filter(r => !r.cam).length, cam = reports.length > who, blind = who && !L.me.length; c.tone(620, .09, .05);
			c.toast(blind ? `👀 ${who}명이 신고하려고 해요 · 누가 그랬는지는 못 봤어요` : who ? `👀 ${who}명이 봤어요${cam ? ' · CCTV에도 찍혔어요' : ''} · 신고를 막거나 달아나세요` : '📹 CCTV에 찍혔어요 · 곧 경찰에 알려져요');
		}
		return null;
	}

	// ---------------------------------------------------------------- 2. the calls
	function drop(n) { const i = reports.findIndex(r => r.n === n); if (i < 0) return false; reports.splice(i, 1); if (!reports.length) { game.heat = 0; c.toast('🤐 신고를 막았어요'); } return true; }
	function clear() { reports.length = 0; }
	function call(r) {
		const others = reports.filter(q => q.know.look || q.know.car), k = r.know.look || r.know.car || !others.length ? r.know : {}; reports.length = 0;
		game.known = { look: k.look || null, car: k.car || null }; lastEye = -99; susp = 0; hinted = 0; was = false; c.star({ x: r.x, z: r.z, by: r.cam ? 'cam' : 'man' });
	}
	function calls(dt) {
		if (!reports.length) return; const A = c.ai();
		if (game.wanted || c.off() || c.player().dead) { clear(); return; }
		for (const r of [...reports]) {
			r.t += dt;
			if (r.cam) { if (r.cam.off) { lose(r, '📹 CCTV를 부숴서 신고를 막았어요'); continue; } r.done += dt; }
			else if (r.car) { if (r.car.wrecked || !r.car.occ.length || !cars.includes(r.car)) { lose(r, '🤐 신고를 막았어요'); continue; } r.done += dt; }
			else {
				const n = r.n, m = A.mind(n); if (Math.hypot(n.pos.x - r.lx, n.pos.z - r.lz) > 25) { call(r); return; } r.lx = n.pos.x; r.lz = n.pos.z; // far away by now, nobody stopped him
				if (n.dead || n.down || n.held || n.waitHelp) { lose(r, '🤐 신고를 막았어요'); continue; }
				if (m.act === 'hands') { lose(r, '🤐 겁을 먹고 신고를 그만뒀어요'); continue; }
				if (n.fall > 0 || m.act === 'cower' || m.dodge || n.hostile > 0) { r.calling = false; continue; }
				if (!r.calling) { // running, until it feels safe
					if ((r.shock -= dt) > 0) continue; const p = c.player().pos; if (Math.hypot(p.x - n.pos.x, p.z - n.pos.z) < 6 && r.t < 7) { if (!(n.flee > 1)) { m.tx = p.x; m.tz = p.z; n.flee = 2; } continue; }
					n.flee = 0; n.run = 0; m.react = null; m.ran = false; A.setAct(n, 'call', r.need + 1); A.say(n, 'call', true); r.calling = true;
				} else if (n.flee > 0) { r.calling = false; r.shock = 1 + rand(); r.done = Math.max(0, r.done - 1.5); continue; } // frightened again
				else { if (m.act !== 'call') A.setAct(n, 'call', r.need - r.done + 1); r.done += dt; }
			}
			if (r.done >= r.need) { call(r); return; }
		}
	}
	function lose(r, text) { reports.splice(reports.indexOf(r), 1); if (!reports.length) { game.heat = 0; c.toast(text); } }

	// ---------------------------------------------------------------- 3. what the police know
	function learn() { // whoever looks now sees this
		const v = c.ride(), k = game.known ||= { look: null, car: null }; if (v) k.car = carOf(v); if (open(v)) k.look = c.look();
	}
	function sighted() { lastEye = game.time; susp = 0; learn(); }
	const knowAll = () => { game.known = { look: c.look(), car: carOf(c.ride()) }; };
	const sameCar = v => { const k = game.known?.car; return !!k && !!v && k.o === v && !far(k.paint, c.paint(v)); };
	function officer(r) { // the nearest officer with a free view within r metres
		const p = me().clone(), sees = c.ai().sees; let b = 0;
		for (const n of npcs) if (n.cop && !n.cop.ems && !n.dead && !n.down) { const d = Math.hypot(n.pos.x - p.x, n.pos.z - p.z); if (d < r && (!b || d < b) && sees(n.pos.x, n.pos.y + 1.5, n.pos.z, p.x, p.y, p.z)) b = d || .1; }
		for (const k of cars) if (k.police && k !== c.ride() && k.occ.length && !k.wrecked) { const d = Math.hypot(k.pos.x - p.x, k.pos.z - p.z); if (d < r && (!b || d < b) && sees(k.pos.x, k.pos.y + 1.3, k.pos.z, p.x, p.y, p.z)) b = d || .1; }
		return b;
	}
	// once a frame while there are stars: true if an officer who sees the player does not know that this is the one
	function masked(dt) {
		if (!game.wanted) { game.known = null; susp = 0; was = false; return false; }
		if (!game.known) knowAll();
		if (game.wanted >= 6 || c.suit()) { was = false; return false; }
		const v = c.ride(), L = c.look(), K = game.known, clothes = !!K.look && differs(K.look, L) < NEED;
		if (sameCar(v) || open(v) && clothes) { susp = 0; if (K.look && hinted < 1 && differs(K.look, L) > 0) { hinted = 1; c.toast('👕 이 정도로는 알아봐요 · 윗옷과 하나 더 바꾸세요'); } was = false; return false; }
		if (game.time - lastEye < 1.2) { learn(); lastEye = game.time - 1; if (game.time - told > 8 && !was) { told = game.time; if (!open(v)) c.toast('👮 경찰이 차를 바꾸는 걸 봤어요'); } return false; } // changed before their eyes
		if (!was) { was = true; if (hinted < 2) { hinted = 2; c.toast(v ? '🚗 경찰이 모르는 차예요 · 가까이만 가지 마세요' : '🕶️ 경찰이 못 알아봐요 · 가까이만 가지 마세요'); } }
		const gun = !v && c.armed(), r = gun ? 40 : v && clothes ? 18 : v ? 7 : 9, T = gun ? .5 : v && clothes ? 1.5 : 3.5;
		if ((copT -= dt) <= 0) { copT = .25; copNear = officer(r); }
		susp = clamp(susp + (copNear ? dt / T * (1 + (r - copNear) / r) : -dt / 2), 0, 1);
		if (susp >= 1) { sighted(); was = false; c.toast('👮 경찰이 알아봤어요!'); return false; }
		return true;
	}
	function wantedFor() { // for the line under the stars
		const K = game.known; if (!K) return ''; const L = [];
		if (K.car) L.push(`${tint(K.car.paint)} ${K.car.name}`.trim()); if (K.look) L.push(K.look.suit ? '특별한 옷' : K.look.top ? `${tint(K.look.top)} 윗옷` : '지금 옷차림'.replace('지금', K.look && differs(K.look, c.look()) ? '아까' : '지금'));
		return L.join(', ');
	}

	// ---------------------------------------------------------------- cameras on the poles of the traffic lights
	const MAX = c.mobile ? 14 : 26, broken = new Map(); let cams = [], kit = null, scanT = 0, blink = 0;
	const at = (q, x, y, z) => { const s = Math.sin(q.ry), k = Math.cos(q.ry); return new V3(q.x + x * k + z * s, q.y + y, q.z - x * s + z * k); };
	function inView(m, p) { const dx = p.x - m.p.x, dz = p.z - m.p.z, d = Math.hypot(dx, dz); return d < SEE.cam && d > 1.2 && p.y < m.p.y + 1 && facing(m.yaw, dx, dz, CONE) && c.ai().sees(m.p.x, m.p.y, m.p.z, p.x, p.y, p.z); }
	function build() {
		const B = (w, h, d) => new THREE.BoxGeometry(w, h, d), Y = (r, l, n = 16, r2 = r) => new THREE.CylinderGeometry(r, r2, l, n), H = Math.PI / 2;
		const join = list => { const g = merge(list.map(([q]) => q)), a = new Float32Array(g.attributes.position.count * 3); let i = 0; for (const [q, hex] of list) { const k = new THREE.Color(hex), n = (q.index || q.attributes.position).count; for (let j = 0; j < n; j++, i++) a.set([k.r, k.g, k.b], i * 3); } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
		// looks along +z: housing, sun shield, glass and lens, screws of the front ring, cable gland
		const head = join([[xf(B(.13, .125, .34), [0, 0, 0]), 0xe6e8ea], [xf(B(.158, .012, .43), [0, .074, .03]), 0xf4f5f6], [xf(B(.012, .06, .4), [.079, .045, .03]), 0xf4f5f6], [xf(B(.012, .06, .4), [-.079, .045, .03]), 0xf4f5f6], [xf(B(.112, .104, .012), [0, 0, .174]), 0x0b0c0f], [xf(Y(.034, .02, 20), [0, .004, .184], [H, 0, 0]), 0x23262b], [xf(Y(.022, .006, 20), [0, .004, .196], [H, 0, 0]), 0x1a2c4a],
			...[-1, 1].flatMap(s => [-1, 1].map(t => [xf(Y(.006, .006, 8), [s * .044, t * .04, .182], [H, 0, 0]), 0x5a1410])), [xf(Y(.012, .05, 10), [0, -.02, -.19], [H, 0, 0]), 0x2a2c30], [xf(Y(.022, .07, 12), [0, -.09, -.06]), 0xb8bcc0]]);
		// from the pole outwards along +x: clamp bands, arm, elbow, junction box with its cable
		const arm = join([[xf(new THREE.TorusGeometry(.1, .012, 8, 24), [0, .06, 0], [H, 0, 0]), 0x9aa0a6], [xf(new THREE.TorusGeometry(.1, .012, 8, 24), [0, -.1, 0], [H, 0, 0]), 0x9aa0a6], [xf(B(.03, .24, .1), [.105, -.02, 0]), 0xb8bcc0], [xf(Y(.02, .42, 12), [.32, -.05, 0], [0, 0, H]), 0xc4c8cc], [xf(new THREE.SphereGeometry(.03, 14, 10), [.53, -.05, 0]), 0xb8bcc0], [xf(B(.16, .24, .2), [-.17, -.55, 0]), 0xcfd3d6], [xf(B(.17, .012, .21), [-.17, -.425, 0]), 0xe2e5e7], [xf(Y(.008, .5, 8), [-.11, -.22, .05], [0, 0, -.12]), 0x1b1c1f]]);
		const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const g = cv.getContext('2d'); g.fillStyle = '#f4f6f8'; g.fillRect(0, 0, 256, 192); g.fillStyle = '#12499a'; g.fillRect(0, 0, 256, 74); g.strokeStyle = '#12499a'; g.lineWidth = 8; g.strokeRect(4, 4, 248, 184); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '800 48px system-ui,"Apple SD Gothic Neo",sans-serif'; g.fillText('CCTV', 128, 41); g.fillStyle = '#14181e'; g.font = '800 38px system-ui,"Apple SD Gothic Neo",sans-serif'; g.fillText('촬영 중', 128, 110); g.font = '600 21px system-ui,"Apple SD Gothic Neo",sans-serif'; g.fillStyle = '#4a525c'; g.fillText('방범용 · 24시간', 128, 156);
		const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
		const paint = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .15 }), sign = new THREE.MeshStandardMaterial({ map: tex, roughness: .6 }), led = new THREE.MeshBasicMaterial({ color: 0xff2a1a });
		const I = (geo, mat, shade) => { const m = new THREE.InstancedMesh(geo, mat, MAX); m.count = 0; m.frustumCulled = false; m.castShadow = !!shade; m.receiveShadow = !!shade; m.userData.noTrace = true; m.userData.skip = true; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
		kit = { arm: I(arm, paint, true), head: I(head, paint, true), sign: I(xf(B(.42, .315, .012), [0, 0, 0], [0, H, 0]), sign, false), led: I(new THREE.SphereGeometry(.009, 8, 6), led, false) }; // the sign faces the traffic
	}
	const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _1 = new V3(1, 1, 1);
	function scan() {
		const p = me(), L = []; for (const q of c.poles()) { const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < 135 && hash(q.x, q.z) < .5) L.push([d, q]); } L.sort((a, b) => a[0] - b[0]);
		const old = new Map(cams.map(m => [m.key, m])); cams = [];
		for (const [, q] of L.slice(0, MAX)) { const key = Math.round(q.x * 10) + ',' + Math.round(q.z * 10); if (c.fallen(q.x, q.z)) continue; const t = broken.get(key); if (t && game.time - t > FIX) broken.delete(key); const m = old.get(key) || { key, q, p: at(q, .53, 3.82, 0), base: q.ry + Math.PI / 2, ph: hash(q.z, q.x) * 6.28, yaw: 0, track: 0 }; m.off = broken.has(key); cams.push(m); }
	}
	function cameras(dt, inside) {
		if (!kit) { if (!c.poles()?.length) return; build(); } const on = !inside; for (const k in kit) kit[k].visible = on; if (!on) { cams = []; return; }
		if ((scanT -= dt) <= 0) { scanT = .8; scan(); } blink += dt; let n = 0, l = 0; const p = me().clone(), hot = game.wanted > 0 && !game.masked;
		for (const m of cams) {
			let yaw = m.base + Math.sin(game.time * .32 + m.ph) * SWING, pitch = .34;
			if (m.off) { yaw = m.base + .4; pitch = 1.25; } else if ((hot || reports.some(r => r.cam === m)) && Math.hypot(p.x - m.p.x, p.z - m.p.z) < SEE.cam && facing(m.base, p.x - m.p.x, p.z - m.p.z, SWING + .5)) { yaw = Math.atan2(p.x - m.p.x, p.z - m.p.z); pitch = clamp(Math.atan2(m.p.y - p.y, Math.hypot(p.x - m.p.x, p.z - m.p.z)), -.1, 1); }
			m.yaw = m.yaw ? m.yaw + clamp(wrapA(yaw - m.yaw), -1.4 * dt, 1.4 * dt) : yaw; m.pitch = (m.pitch ?? pitch) + clamp(pitch - (m.pitch ?? pitch), -2.5 * dt, 2.5 * dt);
			kit.arm.setMatrixAt(n, _m.compose(_b.set(m.q.x, m.q.y + 3.82 + .05, m.q.z), _q.setFromEuler(_e.set(0, m.q.ry, 0)), _1)); kit.sign.setMatrixAt(n, _m.compose(at(m.q, .125, 2.45, 0), _q, _1));
			kit.head.setMatrixAt(n, _m.compose(_b.copy(m.p).setY(m.p.y + .12), _q.setFromEuler(_e.set(m.pitch, m.yaw, 0)), _1)); if (!m.off && (blink + m.ph) % 1.6 < 1.1) kit.led.setMatrixAt(l++, _m.compose(_b.set(.04, -.035, .184).applyQuaternion(_q).add(m.p).setY(_b.y + .12), _q, _1)); n++;
		}
		kit.arm.count = kit.head.count = kit.sign.count = n; kit.led.count = l; for (const k in kit) kit[k].instanceMatrix.needsUpdate = true;
	}
	let campT = 0;
	// while the search is on: a camera that has the player in view tells the police where he is. → the place, now and then
	function spotted(dt) { if ((campT -= dt) > 0) return null; campT = .5; const p = me().clone(); for (const m of cams) if (!m.off && inView(m, p)) { campT = 6; return m; } return null; }
	function ray(o, d, max) { // a bullet against the housings
		let b = null; for (const m of cams) { if (m.off) continue; const x = m.p.x - o.x, y = m.p.y + .12 - o.y, z = m.p.z - o.z, t = x * d.x + y * d.y + z * d.z; if (t < 0 || t > max) continue; const q = x * x + y * y + z * z - t * t; if (q < (c.mobile ? .07 : .045) && (!b || t < b.t)) b = { t, cam: m }; } return b;
	}
	function hit(m) { if (m.off) return; m.off = true; broken.set(m.key, game.time); for (let i = 0; i < 9; i++) c.spark(m.p.clone(), new V3((rand() - .5) * 5, rand() * 3, (rand() - .5) * 5), i % 2 ? 0xffd080 : 0x9fd0ff); c.tone(1900, .05, .06); if (!reports.some(r => r.cam === m)) c.toast('📹 CCTV를 부쉈어요'); }

	// ---------------------------------------------------------------- the signs over the heads of those who are about to call
	const tags = [];
	function tag(i) {
		if (tags[i]) return tags[i]; const cv = document.createElement('canvas'); cv.width = cv.height = 96; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 997; s.userData.skip = s.userData.noTrace = true; s.visible = false; scene.add(s); return tags[i] = { s, cv, tex, k: '' };
	}
	function draw(T, phone, part) {
		const k = (phone ? 'p' : 'e') + Math.round(part * 24); if (T.k === k) return; T.k = k; const g = T.cv.getContext('2d'); g.clearRect(0, 0, 96, 96); g.beginPath(); g.arc(48, 48, 34, 0, 7); g.fillStyle = 'rgba(14,16,22,.82)'; g.fill();
		g.lineWidth = 8; g.strokeStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.arc(48, 48, 39, 0, 7); g.stroke(); g.strokeStyle = part > .66 ? '#ff4a3a' : '#ffb020'; g.lineCap = 'round'; if (part > .01) { g.beginPath(); g.arc(48, 48, 39, -Math.PI / 2, -Math.PI / 2 + part * Math.PI * 2); g.stroke(); }
		g.strokeStyle = g.fillStyle = '#fff'; g.lineWidth = 5; g.lineJoin = 'round';
		if (phone) { g.beginPath(); g.roundRect(37, 27, 22, 42, 5); g.stroke(); g.beginPath(); g.arc(48, 61, 2.6, 0, 7); g.fill(); g.lineWidth = 4; for (const r of [9, 16]) for (const q of [-1, 1]) { g.beginPath(); g.arc(48 + q * 13, 42, r * .6, q > 0 ? -.7 : Math.PI - .7, q > 0 ? .7 : Math.PI + .7); g.stroke(); } }
		else { g.beginPath(); g.moveTo(24, 48); g.quadraticCurveTo(48, 26, 72, 48); g.quadraticCurveTo(48, 70, 24, 48); g.stroke(); g.beginPath(); g.arc(48, 48, 8, 0, 7); g.fill(); }
		T.tex.needsUpdate = true;
	}
	function signs(camera) {
		let i = 0; for (const r of reports) { if (i > 4) break; const T = tag(i++), p = r.n ? r.n.pos : r.car ? r.car.pos : r.cam.p; draw(T, r.calling && !r.cam, r.done / r.need); T.s.visible = true; T.s.position.set(p.x, p.y + (r.n ? 2.25 * (r.n.tall || 1) : r.car ? (r.car.V.H || 1.5) + .7 : .6), p.z); const d = T.s.position.distanceTo(camera.position); T.s.scale.setScalar(clamp(d * .055, .42, 3.4)); }
		for (; i < tags.length; i++) tags[i].s.visible = false;
	}

	// the phone at the ear: a real one in the hand, as long as the call lasts
	const phones = []; let slab = null;
	function handsets() {
		let i = 0; for (const r of reports) { const hand = r.n && r.calling && r.n.model?.userData.handR; if (!hand) continue; slab ||= [new THREE.BoxGeometry(.074, .152, .009), new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: .25, metalness: .4 }), new THREE.PlaneGeometry(.066, .142).translate(0, 0, .0052), new THREE.MeshBasicMaterial({ color: 0x9fc4e8 })];
			let q = phones[i]; if (!q) { q = phones[i] = new THREE.Mesh(slab[0], slab[1]); q.add(new THREE.Mesh(slab[2], slab[3])); q.position.set(...PHONE.p); q.rotation.set(...PHONE.r); } if (q.parent !== hand) hand.add(q); i++; }
		for (; i < phones.length; i++) phones[i].removeFromParent();
	}
	function update(dt, camera, inside) { handsets(); cameras(dt, inside); if (!inside) calls(dt); signs(camera); }
	// on the round map: who is about to call, and what the cameras see
	function map(g, toMap, icon) {
		const p = me(); if (reports.length || game.wanted || c.armed()) for (const m of cams) { if (m.off || Math.hypot(m.p.x - p.x, m.p.z - p.z) > 80) continue; const [x, y] = toMap(m.p.x, m.p.z); g.beginPath(); g.moveTo(x, y); for (let i = -3; i <= 3; i++) { const a = m.yaw + i / 3 * CONE; g.lineTo(...toMap(m.p.x + Math.sin(a) * SEE.cam * .8, m.p.z + Math.cos(a) * SEE.cam * .8)); } g.closePath(); g.fillStyle = 'rgba(120,200,255,.2)'; g.fill(); icon(m.p.x, m.p.z, '#8fd0ff', 4, false); }
		for (const r of reports) if (!r.cam) { const q = (r.n || r.car).pos; icon(q.x, q.z, Math.floor(game.time * 4) % 2 ? '#ffb020' : '#fff2c0', 8); }
	}
	return {
		deed, drop, clear, update, map, ray, hit, masked, sighted, knowAll, spotted, wantedFor, FAST,
		heard(p, r) { noise = { t: game.time, x: p.x, z: p.z, r }; },
		get calls() { return reports; }, get cams() { return cams; }, get doubt() { return susp; },
		// for the display: how many are calling, how far the first one is, how long that takes
		get pending() { if (!reports.length) return null; let b = reports[0]; for (const r of reports) if (r.need - r.done < b.need - b.done) b = r; const men = reports.filter(r => !r.cam).length; return { men, part: b.done / b.need, left: Math.ceil(b.need - b.done + Math.max(0, b.shock || 0) * (b.calling ? 0 : 1)) }; },
	};
}
