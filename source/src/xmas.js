// The Christmas special quest: Rudolph GT, a red car with antlers, has to be back at the tree within two minutes after a lap through
// town and over two bridges. Whoever makes it keeps the limited costume (custom.js: SUITS 'santa') and the present cannon
// (models.js: WEAPONS 'gift') for good; both stay in the save after the season is over. trips.js holds it, S.xmas is its place in the save.
import * as THREE from 'three';
import { VEHICLES, WEAPONS } from './models.js';
import { today } from './calendar.js';
import { createXmasCity } from './xmascity.js';
import { season, mats, cane, gift, join, tint, at, curve, hang, bulb, fluffy, createConfetti } from './xmaskit.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrapA = a => Math.atan2(Math.sin(a), Math.cos(a)), STEP = 3, HALF = 5;
export const LIMIT = 120, PRIZE = 50000, LATE = 10000, RECORD = 15000;
export const START = { x: 158, z: 115.5 };
// crossings of the lap; every one lies on a street that exists (land.js)
export const LAP = [[158, 122], [354, 122], [354, 226], [690, 226], [690, 760], [130, 760], [130, 122], [158, 122]];
// points STEP metres apart, corners rounded
export function lap(P = LAP, r = 9) {
	const o = [P[0]], out = []; let c = 0;
	for (let i = 1; i < P.length - 1; i++) { const p = P[i], to = q => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]); return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; }, u = to(P[i - 1]), v = to(P[i + 1]); for (let k = 0; k <= 6; k++) { const t = k / 6, A = [p[0] + u[0] * r * (1 - t), p[1] + u[1] * r * (1 - t)], B = [p[0] + v[0] * r * t, p[1] + v[1] * r * t]; o.push([A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t]); } }
	o.push(P.at(-1)); for (let i = 1; i < o.length; i++) { const a = o[i - 1], b = o[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (c <= l) { const t = l ? c / l : 0; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); c += STEP; } c -= l; }
	return out;
}
const MIN = `${LIMIT / 60}분`, clock = t => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, '0')}`;

// ---------------------------------------------------------------- the car
export const RUDOLPH = { ...VEHICLES.sport, name: '루돌프 GT', acc: 18, grip: 10, nitro: 3, drive: 'A', mass: 1500, noSale: true, studs: true, price: 0 }; // studs: winter tyres, snow and rain hardly matter
let kit = null;
export function dressCar(car) {
	const { L, W, H } = car.V, m = mats(), g = new THREE.Group(); g.userData.occ = true; // like the people inside: no dents in it
	if (!kit) {
		const horn = s => [curve([[s * .14, 0, 0], [s * .3, .2, -.02], [s * .42, .46, -.1], [s * .36, .74, -.06]], .028, 16, 7), curve([[s * .3, .2, -.02], [s * .52, .3, .08], [s * .62, .46, .1]], .022, 10, 6), curve([[s * .42, .46, -.1], [s * .6, .6, -.16], [s * .64, .74, -.14]], .02, 10, 6)];
		const line = []; const wire = []; for (const s of [-1, 1]) { const f = t => { const z = .08 - t * 1.1, k = (z + .45) / .55; return [s * (.54 - .03 * k * k), H - .035 - .075 * k * k, z]; }; for (let i = 0; i <= 8; i++) { const p = f(i / 8); line.push(bulb(p[0], p[1] + .02, p[2], i + (s > 0 ? 2 : 0), .026)); } wire.push(curve([0, .25, .5, .75, 1].map(f), .006, 16, 4)); }
		const gifts = [[-.32, .1, .34, .8, 0], [.3, -.02, .4, .7, 2], [0, -.34, .3, .9, 1]].map(([x, z, s, h, c]) => { const q = gift(s, h), cs = [['#0f6b34', '#f2c14a'], ['#e9e4da', '#b8141c'], ['#1f4fa8', '#e9e4da']][c]; return [tint(q.box, cs[0]).rotateY(x * 2).translate(x, 0, z), tint(q.ribbon, cs[1]).rotateY(x * 2).translate(x, 0, z)]; }).flat();
		kit = { horn: tint(join([...horn(1), ...horn(-1)]), '#6b4426'), glow: join(line), wire: tint(join(wire), '#0f3a1c'), gifts: join(gifts), nose: new THREE.SphereGeometry(.13, 20, 14), scarf: tint(fluffy(at(new THREE.TorusGeometry(.17, .045, 8, 26), 0, 0, 0, Math.PI / 2, 0, 0, [1.5, 1, 1]), .012), '#f4f1ec') };
	}
	const add = (geo, mat, x, y, z) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = mat !== m.glow; g.add(o); return o; };
	add(kit.horn, m.matt, 0, H - .06, -.3); add(kit.scarf, m.matt, 0, H - .01, -.3); add(kit.glow, m.glow, 0, 0, 0); add(kit.wire, m.matt, 0, 0, 0); add(kit.gifts, m.paint, 0, H * .72, -L / 2 + .55);
	const nose = add(kit.nose, new THREE.MeshStandardMaterial({ color: 0x8a0a08, emissive: 0xff1a10, emissiveIntensity: 2.6, roughness: .2 }), 0, H * .44, L / 2 + .02); car.nose = nose.material;
	car.obj.userData.body.add(g); return g;
}

// c: what trips.js gets from main.js, and leave(): out of the car one sits in, reward(): hands over costume and gun, wear(on): costume on or off
export function createXmas(c) {
	const { S, cars } = c, on = season(), save = () => (S.xmas ||= {}), P = lap(), N = P.length, total = N - 4; let R = null, scene = null, gate = null;
	const g = i => P[clamp(i, 0, N - 1)], dir = i => { const a = g(Math.min(i, N - 2)), b = g(Math.min(i, N - 2) + 1); return Math.atan2(b[0] - a[0], b[1] - a[1]); };
	const paper = createConfetti(c.scene, c.camera), v3 = new THREE.Vector3(), q4 = new THREE.Quaternion(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);

	// a new Christmas hides the presents again; what was won stays
	if (on) { const X = save(), n = today(), y = n.m === 1 ? n.y - 1 : n.y; if (X.y !== undefined && X.y !== y) X.gifts = []; X.y = y; }
	let city = null; if (on) try { city = createXmasCity(c, paper); } catch (e) { console.error('xmas city:', e); } // without it the race still runs
	else { const i = WEAPONS.findIndex(w => w.type === 'snowball'); S.weapons[i] = false; } // snow melts

	// ---------------------------------------------------------------- along the way: arches of candy canes and presents that fill the nitro
	const straight = i => Math.abs(wrapA(dir(i + 4) - dir(i - 4))) < .02;
	function build() {
		const m = mats(), arch = [], w = HALF + .45, line = [], fir = []; scene = new THREE.Group();
		const l = at(cane(5.2, .17, 1.25), -w, 0, 0), r = at(cane(5.2, .17, 1.25), 0, 0, 0, 0, Math.PI, 0).translate(w, 0, 0); arch.push(l, r);
		const f = hang([-w + 1, 6.35, 0], [w - 1, 6.35, 0], .55); fir.push(tint(fluffy(curve(Array.from({ length: 9 }, (_, i) => f(i / 8)), .13, 60, 8), .05), '#14522a')); for (let i = 0; i < 24; i++) { const p = f((i + .5) / 24); line.push(bulb(p[0], p[1] - .12 + (i % 3) * .08, p[2] + (i % 2 ? .13 : -.13), i, .075)); }
		const spots = []; for (let i = 8; i < total - 8; i += 34) { let k = i; while (k < total - 8 && !straight(k)) k++; spots.push(k); } spots.push(total);
		for (const [geo, mat] of [[join(arch), m.cane], [join(fir), m.matt], [join(line), m.glow]]) {
			const I = new THREE.InstancedMesh(geo, mat, spots.length); I.castShadow = mat === m.cane; I.frustumCulled = false; I.userData.skip = true;
			spots.forEach((k, n) => { const [x, z] = g(k); I.setMatrixAt(n, m4.compose(v3.set(x, c.groundY(x, z) + .02, z), q4.setFromAxisAngle(UP, dir(k)), one)); }); scene.add(I);
		}
		const G = gift(.9, .95), gifts = []; for (let i = 26; i < total - 20; i += 52) { let k = i; while (!straight(k)) k++; const a = dir(k), s = (gifts.length % 2 ? 1 : -1) * 2.3, [x, z] = g(k); gifts.push({ x: x - Math.cos(a) * s, z: z + Math.sin(a) * s, got: false }); }
		scene.gifts = gifts; scene.parts = [[tint(G.box, '#c99a2a'), m.shine], [tint(G.ribbon, '#c4161e'), m.paint]].map(([geo, mat]) => { const I = new THREE.InstancedMesh(geo, mat, gifts.length); I.frustumCulled = false; I.userData.skip = true; scene.add(I); return I; });
		gate = new THREE.Mesh(new THREE.TorusGeometry(HALF + .9, .06, 8, 40, Math.PI), new THREE.MeshBasicMaterial({ color: 0x4aff8a, transparent: true, opacity: .8, fog: false })); gate.userData.skip = true; scene.add(gate); c.scene.add(scene);
	}
	function presents(t) {
		const no = m4.makeScale(0, 0, 0).clone(); scene.gifts.forEach((b, i) => { const k = b.got ? no : m4.compose(v3.set(b.x, c.groundY(b.x, b.z) + .45 + Math.sin(t * 2.4 + i) * .15, b.z), q4.setFromAxisAngle(UP, t * 1.6 + i), one); for (const I of scene.parts) I.setMatrixAt(i, k); }); for (const I of scene.parts) I.instanceMatrix.needsUpdate = true;
	}
	function mark() { const G = 34, k = Math.min(total, (Math.floor(R.i / G) + 1) * G), [x, z] = g(k); gate.material.color.setHex(k >= total ? 0xffd23a : 0x4aff8a); gate.position.set(x, c.groundY(x, z), z); gate.rotation.y = dir(k); R.gate = { x, z }; }

	// ---------------------------------------------------------------- the road is closed for the race: traffic on the next stretch goes elsewhere
	const near = (x, z, a, b, r) => { for (let i = Math.max(0, a); i < Math.min(N, b); i += 2) if (Math.abs(P[i][0] - x) < r && Math.abs(P[i][1] - z) < r) return true; return false; };
	const closed = (x, z) => !!R && near(x, z, R.i - 4, R.i + 170, 9);
	function sweep(all) { for (const o of cars.slice()) { if (o === R.car || o.owned || o.modeCar || o.ai?.mode !== 'traffic' || !near(o.pos.x, o.pos.z, R.i - 6, R.i + (all ? 170 : 110), 9)) continue; if (all || Math.hypot(o.pos.x - R.car.pos.x, o.pos.z - R.car.pos.z) > 75) c.spawnTraffic(o, true); } }

	const put = (car, i) => { const [x, z] = g(i); car.pos.set(x, c.groundY(x, z), z); car.a = dir(i); car.vel.set(0, 0); car.vf = car.steerA = car.steer = car.yawV = car.drift = car.tilt = 0; car.sync(); };
	function begin() {
		if (!on) return; const why = c.blocked(); if (why) { c.toast(why); return; } if (c.game.inside) { c.toast('밖에 나가서 시작할 수 있어요'); return; }
		let car = c.player().car; for (const o of cars.slice()) if (o.rudolph && o !== car) o.remove(); if (!car?.rudolph) { if (car) c.leave(); car = new c.Car('sport', '#b3121a', START.x, 122, 0, {}); car.V = { ...RUDOLPH }; car.oneOff = car.rudolph = true; dressCar(car); c.board(car); }
		if (!scene) build(); scene.visible = true; for (const b of scene.gifts) b.got = false;
		car.ap = null; car.gear = 'D'; car.health = 100; car.damage = 0; car.nos = 1; car.fuel = undefined; car.wrecked = false; car.racing = true; R = { car, t: -3.6, i: 1, off: 0, beep: 4, tick: 0 }; put(car, 1); sweep(true); c.snap(); c.toast(`🎄 산타의 선물 레이스 · ${MIN} 안에 트리로 돌아오세요`);
	}
	function stop(msg) { city?.stop(); const r = R; R = null; if (scene) scene.visible = false; if (r) r.car.racing = false; if (msg) c.toast(msg); }
	function finish() {
		const X = save(), t = Math.round(R.t * 100) / 100, won = t <= LIMIT, first = won && !X.won, rec = X.best == null || t < X.best, pay = (won ? PRIZE : LATE) + (rec && X.best != null ? RECORD : 0), p = R.car.pos.clone(); if (rec) X.best = t; S.cash += pay; stop();
		for (let k = 0; k < (won ? 6 : 1); k++) paper.burst(p.clone().add(new THREE.Vector3(Math.random() * 12 - 6, 3 + k * 1.6, Math.random() * 12 - 6)), 90, 9, 5); if (won) show = 5;
		if (first) { X.won = true; X.at = Date.now(); c.reward(); card('🎅 한정판 획득!', '산타 레이서 슈트 + 선물 대포', `${clock(t)} 완주 · 상금 ${c.fmt(pay)} · 슈트는 폰 > 놀이 > 크리스마스와 옷가게에서 입고 벗어요`); }
		else c.toast(won ? `🎄 ${clock(t)} 완주 · 상금 ${c.fmt(pay)}${rec ? ' · 최고 기록!' : ''}` : `${clock(t)} 완주 · ${MIN} 안에 들어오면 한정판 슈트와 무기를 받아요 · 참가상 ${c.fmt(pay)}`);
		[784, 988, 1175, 1568].forEach((f, i) => setTimeout(() => c.tone(f, .35, 'sine', .1), i * 130)); c.save();
	}
	function card(a, b, d) { const e = document.createElement('div'); e.className = 'toast glass show'; e.style.cssText = 'top:30%;z-index:30;padding:18px 26px;pointer-events:none'; for (const [t, s] of [[a, 24], [b, 19], [d, 13]]) { const q = document.createElement('div'); q.textContent = t; q.style.cssText = `font-size:${s}px;margin:3px 0`; e.append(q); } document.getElementById('toast').parentElement.append(e); setTimeout(() => e.remove(), 7000); }

	let show = 0, showT = 0, time = 0, bad = 0; const _f = new THREE.Vector3();
	function update(dt) {
		time += dt; paper.update(dt); if (show > 0 && (showT -= dt) <= 0) { show--; showT = .55; _f.set(START.x + Math.random() * 24 - 12, 24 + Math.random() * 12, 96 + Math.random() * 20 - 10); paper.burst(_f, 110, 13, 0, 1, [0xff4a3a, 0x4aff7a, 0xffd23a, 0x6ab8ff][show % 4]); c.thud(.35); }
		let txt = ''; if (city) try { txt = city.update(dt); } catch (e) { console.error('xmas city:', e); city.stop(); if (++bad > 20) city = null; }
		if (!R) return txt; const p = c.player(), car = R.car, k0 = R.t; if (p.dead) { stop('레이스 실패'); return ''; } if (p.car !== car) { stop('차에서 내려서 레이스가 끝났어요'); return ''; } if (car.ap) { car.ap = null; c.toast('레이스는 직접 운전해야 해요'); }
		R.t += dt; car.health = 100; car.nose.emissiveIntensity = 2.6 + Math.sin(time * 6); presents(time); mark();
		if (R.t < 0) { car.vel.set(0, 0); car.vf = 0; const n = Math.ceil(-R.t); if (n < R.beep && n <= 3) { R.beep = n; c.tone(520, .16, 'sine', .1); } return `🎄 ${n > 3 ? '준비' : n}`; }
		if (k0 < 0) { c.tone(1040, .4, 'sine', .12); c.toast('출발! 🎁 금색 선물을 먹으면 부스터가 꽉 차요'); }
		if ((R.tick -= dt) <= 0) { R.tick = .25; sweep(false); }
		const wide = 14 + Math.ceil(Math.abs(car.vf) * dt / STEP * 1.5); let b = R.i, bd = 1e9; for (let i = R.i - 6; i <= R.i + wide; i++) { if (i < 0 || i >= N) continue; const d = Math.hypot(P[i][0] - car.pos.x, P[i][1] - car.pos.z); if (d < bd) { bd = d; b = i; } } R.off = bd; if (bd < HALF + 8) R.i = b; if (R.i >= total) { finish(); return ''; }
		for (const b of scene.gifts) if (!b.got && Math.hypot(b.x - car.pos.x, b.z - car.pos.z) < 2.6) { b.got = true; car.nos = 1; paper.burst(_f.set(b.x, c.groundY(b.x, b.z) + 1.2, b.z), 40, 6, 3, 0); c.tone(1320, .12, 'sine', .1); c.tone(1760, .2, 'sine', .08); }
		R.lost = bd > HALF + 7 ? (R.lost || 0) + dt : 0; if (c.pressed.has('r') || R.lost > 6) { R.lost = 0; put(car, R.i); c.snap(); }
		const left = LIMIT - R.t; if (left < 10 && left > 0 && Math.ceil(left) !== R.last) { R.last = Math.ceil(left); c.tone(700, .08, 'square', .05); }
		return `🎄 ${clock(R.t)} · ${left > 0 ? `한정판까지 남은 시간 ${left.toFixed(1)}초` : '시간 초과 · 완주하면 참가상'} · ${Math.round(R.i / total * 100)}%`;
	}
	const state = () => { const X = S.xmas || {}; return `${X.won ? '한정판 획득 완료' : `${MIN} 안에 완주하면 한정판 슈트와 무기`}${X.best == null ? '' : ` · 최고 ${clock(X.best)}`}`; };
	return {
		on, update, begin, stop, closed, state, paper, get racing() { return !!R; }, get fighting() { return !!city?.fighting; }, npc: (n, dt) => !!city && city.npc(n, dt), snow: (p, ghost) => city?.hit(p, ghost), get won() { return !!S.xmas?.won; },
		icons: () => R ? [{ ...R.gate, col: '#4aff8a', label: '다음 지점', r: 7 }] : city ? city.icons() : [],
		prompt() {
			if (R) return R.t > 2 && (R.off > HALF || Math.abs(R.car.vf) < 3) ? '<kbd>R</kbd> 길로 돌아가기' : ''; if (!on) return ''; const p = c.player(), q = p.car ? p.car.pos : p.pos; if (Math.hypot(START.x - q.x, START.z - q.z) > (p.car ? 9 : 4) || p.car && Math.abs(p.car.vf) > 9) return '';
			if (c.pressed.has('r')) { begin(); return ''; } return `<kbd>R</kbd> 🎄 산타의 선물 레이스 · ${state()}`;
		},
		app() {
			const sc = c.phonePage('크리스마스', `루돌프 GT를 타고 시내와 다리 두 개를 돌아 ${MIN} 안에 트리로 돌아오면 한정판 슈트와 무기를 받아요. 차는 빌려줘요.`);
			if (on) c.phoneBtn(sc, '🏁 산타의 선물 레이스 시작', state(), null, true, () => { c.closePhone(); begin(); });
			if (city) city.app(sc); const w = !!S.xmas?.won; c.phoneBtn(sc, '🎅 산타 레이서 슈트', w ? S.eventSuit === 'santa' ? '입고 있어요 · 눌러서 벗기' : '눌러서 입기' : '🔒 레이스 보상', null, w, () => { c.wear(S.eventSuit !== 'santa'); sc.isConnected && this.app(); }); c.phoneBtn(sc, '🎁 선물 대포', w ? '눌러서 손에 들기 · 탄약은 총포사에서 무료' : '🔒 레이스 보상', null, w, () => { c.hold('gift'); c.closePhone(); });
		},
	};
}
