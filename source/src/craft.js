// Boats, yacht, helicopter and plane (v1.9). Procedural low-poly models + arcade physics.
// Kept apart from models.js so the realistic-model work there is untouched.
import * as THREE from 'three';
import { world, groundY, solidsNear, CURB, RZ } from './world.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const WATER_Y = -.45;

export const CRAFT = {
	speedboat: { name: '스피드보트', kind: 'boat', price: 18000, max: 30, acc: 9, turn: 1.1, L: 6.5, cam: [9, 3.2] },
	yacht: { name: '럭셔리 요트', kind: 'boat', price: 280000, max: 15, acc: 3, turn: .45, L: 20, cam: [24, 8] },
	heli: { name: '헬리콥터', kind: 'heli', price: 450000, max: 42, L: 11, cam: [15, 5] },
	plane: { name: '경비행기', kind: 'plane', price: 650000, max: 75, L: 9, cam: [17, 4.5] },
};

// ---------------------------------------------------------------- models
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: o.r ?? .45, metalness: o.m ?? .1, ...(o.t ? { transparent: true, opacity: o.t } : {}) });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; k.receiveShadow = true; return k; };
function hullGeo(L, W, H, bow = .28) {
	const s = new THREE.Shape();
	s.moveTo(-W / 2, -L / 2); s.lineTo(W / 2, -L / 2); s.lineTo(W / 2, L * bow); s.quadraticCurveTo(W * .42, L * .46, 0, L / 2); s.quadraticCurveTo(-W * .42, L * .46, -W / 2, L * bow); s.closePath();
	const g = new THREE.ExtrudeGeometry(s, { depth: H, bevelEnabled: false });
	g.rotateX(Math.PI / 2); g.translate(0, H, 0); g.computeVertexNormals(); return g;
}
function makeSpeedboat() {
	const g = new THREE.Group(), white = M(0xf2f0ea, { r: .3 }), red = M(0xc8342c, { r: .35 }), dark = M(0x1c2226, { r: .6 }), glass = M(0x9fc4d6, { r: .05, m: .3, t: .55 });
	g.add(mesh(hullGeo(6.5, 2.3, .9), white, 0, -.35));
	const stripe = mesh(hullGeo(6.6, 2.34, .14), red, 0, -.05); g.add(stripe);
	g.add(mesh(new THREE.BoxGeometry(2, .5, 1.6), dark, 0, .75, -1.3));
	const ws = mesh(new THREE.BoxGeometry(2.1, .7, .08), glass, 0, 1, .1); ws.rotation.x = -.5; g.add(ws);
	g.add(mesh(new THREE.BoxGeometry(.6, .9, .6), dark, 0, .4, -3.2));
	return g;
}
function makeYacht() {
	const g = new THREE.Group(), white = M(0xf6f5f1, { r: .25 }), navy = M(0x1d2b45, { r: .35 }), win = M(0x16222c, { r: .1, m: .4 }), teak = M(0xa47a4c, { r: .7 }), chrome = M(0xcfd4d8, { r: .15, m: .9 });
	g.add(mesh(hullGeo(20, 5.4, 2.4, .2), navy, 0, -1.6));
	g.add(mesh(hullGeo(20.1, 5.5, .5, .2), white, 0, .8));
	g.add(mesh(hullGeo(18.5, 5, .1, .2), teak, 0, 1.31));
	g.add(mesh(new THREE.BoxGeometry(4.4, 1.9, 9), white, 0, 2.3, -2.2));
	g.add(mesh(new THREE.BoxGeometry(4.5, .7, 8.4), win, 0, 2.5, -2.2));
	g.add(mesh(new THREE.BoxGeometry(3.6, 1.6, 5.5), white, 0, 3.9, -3));
	g.add(mesh(new THREE.BoxGeometry(3.7, .55, 5), win, 0, 4.1, -2.8));
	g.add(mesh(new THREE.CylinderGeometry(.08, .08, 3, 8), chrome, 0, 6.1, -3.4));
	g.add(mesh(new THREE.BoxGeometry(1.6, .12, .3), chrome, 0, 7, -3.4));
	for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(.06, .5, 12), chrome, s * 2.55, 1.6, 2));
	return g;
}
function makeHeli() {
	const g = new THREE.Group(), body = M(0x2f4f7a, { r: .3, m: .3 }), white = M(0xeeeeee, { r: .3 }), glass = M(0x7fa8c0, { r: .05, m: .3, t: .6 }), dark = M(0x222222, { r: .5, m: .5 });
	const cab = mesh(new THREE.SphereGeometry(1.5, 20, 14), body, 0, 1.7, .4); cab.scale.set(1, .95, 1.6); g.add(cab);
	const gl = mesh(new THREE.SphereGeometry(1.42, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2.2), glass, 0, 1.85, 1.3); gl.rotation.x = Math.PI / 2.3; gl.scale.set(1, 1, .9); g.add(gl);
	const boom = mesh(new THREE.CylinderGeometry(.18, .38, 5.8, 10), body, 0, 2, -3.6); boom.rotation.x = Math.PI / 2; g.add(boom);
	g.add(mesh(new THREE.BoxGeometry(.12, 1.4, .9), white, 0, 2.5, -6.3));
	const tr = new THREE.Group(); tr.position.set(.2, 2.6, -6.4); for (let k = 0; k < 2; k++) { const b = mesh(new THREE.BoxGeometry(.05, 1.3, .12), dark); b.rotation.x = k * Math.PI / 2; tr.add(b); } g.add(tr);
	g.add(mesh(new THREE.CylinderGeometry(.14, .14, .7, 8), dark, 0, 3.4, .3));
	const rot = new THREE.Group(); rot.position.set(0, 3.75, .3); for (let k = 0; k < 4; k++) { const b = mesh(new THREE.BoxGeometry(.32, .05, 5.4), dark); b.position.z = 2.7; const arm = new THREE.Group(); arm.rotation.y = k * Math.PI / 2; arm.add(b); rot.add(arm); } g.add(rot);
	for (const s of [-1, 1]) { g.add(mesh(new THREE.BoxGeometry(.12, .12, 3.6), dark, s * 1.1, .08, .3)); for (const z of [-.6, 1.2]) g.add(mesh(new THREE.BoxGeometry(.08, .7, .08), dark, s * 1, .45, z)); }
	g.userData.rotor = rot; g.userData.tail = tr; return g;
}
function makePlane() {
	const g = new THREE.Group(), white = M(0xf3f3ef, { r: .3, m: .2 }), red = M(0xb8312c, { r: .35 }), glass = M(0x6f94ab, { r: .05, m: .3, t: .6 }), dark = M(0x262626, { r: .5, m: .5 });
	const fus = mesh(new THREE.CylinderGeometry(.75, .45, 7.6, 14), white, 0, 1.6, 0); fus.rotation.x = Math.PI / 2; g.add(fus);
	const nose = mesh(new THREE.SphereGeometry(.75, 14, 10), white, 0, 1.6, 3.8); nose.scale.z = .8; g.add(nose);
	const cock = mesh(new THREE.SphereGeometry(.7, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), glass, 0, 2.05, 1.6); cock.scale.set(.95, .8, 1.6); g.add(cock);
	g.add(mesh(new THREE.BoxGeometry(11, .14, 1.6), white, 0, 2.3, 1.1));
	for (const s of [-1, 1]) g.add(mesh(new THREE.BoxGeometry(1.4, .16, 1.62), red, s * 4.8, 2.31, 1.1));
	g.add(mesh(new THREE.BoxGeometry(3.6, .1, 1), white, 0, 1.8, -3.5));
	g.add(mesh(new THREE.BoxGeometry(.12, 1.5, 1.1), red, 0, 2.5, -3.6));
	const prop = new THREE.Group(); prop.position.set(0, 1.6, 4.45); for (let k = 0; k < 2; k++) { const b = mesh(new THREE.BoxGeometry(.14, 2, .06), dark); b.rotation.z = k * Math.PI / 2; prop.add(b); } g.add(prop);
	for (const s of [-1, 1]) { g.add(mesh(new THREE.CylinderGeometry(.04, .04, 1, 6), dark, s * 1, .7, 1)); g.add(mesh(new THREE.CylinderGeometry(.3, .3, .2, 12).rotateZ(Math.PI / 2), dark, s * 1, .3, 1)); }
	g.add(mesh(new THREE.CylinderGeometry(.04, .04, .9, 6), dark, 0, .75, 3.2)); g.add(mesh(new THREE.CylinderGeometry(.22, .22, .16, 12).rotateZ(Math.PI / 2), dark, 0, .25, 3.2));
	g.userData.prop = prop; return g;
}
const MAKERS = { speedboat: makeSpeedboat, yacht: makeYacht, heli: makeHeli, plane: makePlane };

// ---------------------------------------------------------------- world spots
export function craftSpots() {
	const { X0, X1 } = world.bounds, I = world.island, px = (X0 + X1) / 2, pz = I.GZ1 + I.BEACH - 4;
	return {
		speedboat: { x: px + 9, z: pz + 34, a: 0, board: { x: px + 2, z: pz + 34 } },
		yacht: { x: px - 12, z: pz + 46, a: 0, board: { x: px + .5, z: pz + 46 } },
		heli: { x: px + 46, z: I.GZ1 + 12, a: Math.PI, board: { x: px + 46, z: I.GZ1 + 6 } },
		plane: { x: 6, z: RZ.at(-1), a: Math.PI / 2, board: { x: 6, z: RZ.at(-1) - 7 } },
	};
}
const pierBox = () => { const { X0, X1 } = world.bounds, I = world.island, px = (X0 + X1) / 2, pz = I.GZ1 + I.BEACH - 4; return [px - .5, pz - 2, px + 4.5, pz + 62]; };
function isLand(x, z, pad = 0) {
	const I = world.island; if (!I) return false;
	return x > I.GX0 - I.BEACH - 8 - pad && x < I.GX1 + I.BEACH + 8 + pad && z > I.GZ0 - I.BEACH - 8 - pad && z < I.GZ1 + I.BEACH + 8 + pad;
}
function hitsSolid(p, r = 1) {
	for (const s of solidsNear(p.x, p.z, r + 2)) if (p.x > s.x0 - r && p.x < s.x1 + r && p.z > s.z0 - r && p.z < s.z1 + r && p.y < s.h + CURB) return true;
	return false;
}

// ---------------------------------------------------------------- controller
export function createCraft(ctx) {
	const { scene, camera } = ctx;
	const units = {}; // type -> { obj, pos, a, ... } (one of each in the world)
	function unit(type) {
		if (units[type]) return units[type];
		const sp = craftSpots()[type], obj = MAKERS[type]();
		const u = units[type] = { type, D: CRAFT[type], obj, pos: new V3(sp.x, 0, sp.z), a: sp.a, v: 0, vy: 0, vel: new V3(), pitch: 0, roll: 0, rpm: 0, thr: 0, air: false, t: Math.random() * 9 };
		u.pos.y = u.D.kind === 'boat' ? WATER_Y : groundY(sp.x, sp.z);
		scene.add(obj); place(u); return u;
	}
	function place(u) {
		const bob = u.D.kind === 'boat' ? Math.sin(u.t * 1.6) * (u.type === 'yacht' ? .05 : .09) : 0;
		u.obj.position.set(u.pos.x, u.pos.y + bob, u.pos.z);
		u.obj.rotation.set(0, 0, 0); u.obj.rotateY(u.a); u.obj.rotateX(-u.pitch); u.obj.rotateZ(u.roll);
	}
	function respawn(type) { const u = units[type]; if (!u) return; const sp = craftSpots()[type]; u.pos.set(sp.x, u.D.kind === 'boat' ? WATER_Y : groundY(sp.x, sp.z), sp.z); u.a = sp.a; u.v = u.vy = u.pitch = u.roll = u.rpm = 0; u.vel.set(0, 0, 0); u.air = false; place(u); }
	const owned = type => !!ctx.S.crafts?.[type];
	function init() { for (const t in CRAFT) unit(t); }

	// interaction prompt for the player on foot. returns html or ''
	function prompt() {
		const p = ctx.player(), sp = craftSpots();
		for (const t in CRAFT) {
			const u = unit(t), board = Math.hypot(sp[t].board.x - p.pos.x, sp[t].board.z - p.pos.z) < 4 && Math.hypot(u.pos.x - sp[t].x, u.pos.z - sp[t].z) < 3;
			const near = board || Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z) < u.D.L * .55 + 2.5;
			if (!near) continue;
			if (!owned(t)) {
				if (ctx.pressed.has('f')) { if (ctx.S.cash < u.D.price) ctx.toast(`현금이 부족합니다 · ${u.D.name} ${ctx.fmt(u.D.price)}`); else { ctx.S.cash -= u.D.price; (ctx.S.crafts ||= {})[t] = 1; ctx.save(); ctx.toast(`🎉 ${u.D.name} 구매 완료!`); board_(u); } }
				return `<kbd>F</kbd> ${u.D.name} 구매 · ${ctx.fmt(u.D.price)}`;
			}
			if (ctx.pressed.has('f')) board_(u);
			return `<kbd>F</kbd> ${u.D.name} 타기`;
		}
		return '';
	}
	const HELP = {
		boat: '보트 · 가속/후진: W·S (엑셀·브레이크) · 방향: A·D (운전대) · 부두·해변에서 F로 내리기',
		heli: '헬기 · 상승: SPACE · 하강: C · 앞뒤: W·S · 회전: A·D (운전대) · 땅에 내려서 F',
		plane: '비행기 · 출력: W·S (엑셀·브레이크) · 기수 올림/내림: SPACE·C · 선회: A·D (운전대) · 활주로에서 이륙',
	};
	function board_(u) {
		const g = ctx.game;
		g.ride = u; u.thr = 0; ctx.player().model.visible = false; ctx.player().vm.group.visible = false; ctx.camState.snap = true;
		ctx.toast(HELP[u.D.kind]);
	}
	function leave(force = false) {
		const u = ctx.game.ride; if (!u) return;
		const p = ctx.player(), k = u.D.kind;
		if (!force) {
			if (k === 'boat') {
				const [a, b, c, d] = pierBox(), side = new V3(Math.cos(u.a), 0, -Math.sin(u.a));
				let spot = null;
				for (const s of [1, -1]) for (const r of [u.D.L * .2 + 3, u.D.L * .2 + 6, 10]) { const q = u.pos.clone().addScaledVector(side, s * r); if ((q.x > a && q.x < c && q.z > b && q.z < d) || isLand(q.x, q.z, -10)) { spot = q; break; } }
				if (!spot) { ctx.toast('물 위에서는 내릴 수 없어요 · 부두나 해변 가까이 가세요'); return; }
				p.pos.set(spot.x, .3, spot.z);
			} else {
				if (u.air || Math.abs(u.v) > 3 || u.vel.length() > 3) { ctx.toast('완전히 착륙한 뒤 내리세요'); return; }
				const side = new V3(Math.cos(u.a), 0, -Math.sin(u.a)); p.pos.copy(u.pos).addScaledVector(side, k === 'plane' ? 6.5 : 3); p.pos.y = groundY(p.pos.x, p.pos.z);
			}
		}
		p.vel?.set(0, 0, 0); p.model.visible = true; p.yaw = p.camYaw = u.a; ctx.game.ride = null; ctx.camState.snap = true; ctx.game.objOverride = null;
	}
	const input = () => {
		const K = ctx.keys, ts = ctx.touchState;
		const steer = clamp((K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0) + (ctx.isTouch ? ctx.wheelSteer() : 0), -1, 1);
		const fwd = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0);
		const up = (K.has(' ') ? 1 : 0) - (K.has('c') || K.has('shift') ? 1 : 0);
		return { steer, fwd, up, sx: ts.stickId != null ? ts.mx : 0, sy: ts.stickId != null ? ts.my : 0 };
	};
	function updateBoat(u, dt, inp) {
		const D = u.D, tgt = inp.fwd > 0 ? D.max : inp.fwd < 0 ? -D.max * .3 : 0;
		u.v += clamp(tgt - u.v, -D.acc * 1.4 * dt, D.acc * dt) * (inp.fwd ? 1 : .35);
		const turn = inp.steer * D.turn * clamp(Math.abs(u.v) / 6, 0, 1) * Math.sign(u.v || 1);
		u.a -= turn * dt;
		const f = new V3(Math.sin(u.a), 0, Math.cos(u.a)), next = u.pos.clone().addScaledVector(f, u.v * dt + Math.sign(u.v) * D.L * .45);
		const [a, b, c, d] = pierBox(), pier = next.x > a - 1 && next.x < c + 1 && next.z > b && next.z < d;
		if (isLand(next.x, next.z) || pier) { if (Math.abs(u.v) > 8) { ctx.shake(.4); ctx.toast('쿵! 육지에 부딪혔어요'); } u.v *= -.25; }
		else u.pos.addScaledVector(f, u.v * dt);
		u.pos.y = WATER_Y; u.pitch = lerp(u.pitch, clamp(u.v / D.max, -.3, 1) * (u.type === 'yacht' ? .03 : .12) + Math.sin(u.t * 1.3) * .02, 1 - Math.exp(-3 * dt));
		u.roll = lerp(u.roll, inp.steer * clamp(Math.abs(u.v) / D.max, 0, 1) * (u.type === 'yacht' ? .04 : .18) + Math.sin(u.t * .9) * .02, 1 - Math.exp(-3 * dt));
		ctx.setSpeedInfo(`<b>${D.name}</b>${Math.round(Math.abs(u.v) * 3.6)} km/h`);
	}
	function updateHeli(u, dt, inp) {
		const ground = Math.max(groundY(u.pos.x, u.pos.z), isLand(u.pos.x, u.pos.z) ? 0 : WATER_Y + .3);
		u.rpm = clamp(u.rpm + (inp.up > 0 || u.air ? 1 : -.4) * dt / 2.5, 0, 1);
		const lift = u.rpm > .85 ? inp.up : Math.min(0, inp.up) - (u.air ? 1 : 0);
		u.vel.y = lerp(u.vel.y, lift * 9 - (u.rpm < .85 && u.air ? 6 : 0), 1 - Math.exp(-2.5 * dt));
		const mz = clamp(inp.fwd - inp.sy, -1, 1), mx = clamp(inp.sx, -1, 1);
		const f = new V3(Math.sin(u.a), 0, Math.cos(u.a)), r = new V3(-Math.cos(u.a), 0, Math.sin(u.a));
		if (u.air) {
			u.a -= (inp.steer * 1.4) * dt;
			const want = f.clone().multiplyScalar(mz * u.D.max).addScaledVector(r, mx * 14);
			u.vel.x = lerp(u.vel.x, want.x, 1 - Math.exp(-.9 * dt)); u.vel.z = lerp(u.vel.z, want.z, 1 - Math.exp(-.9 * dt));
		} else { u.vel.x *= Math.exp(-6 * dt); u.vel.z *= Math.exp(-6 * dt); }
		if (u.pos.y - ground < 8 && u.vel.y < -3.5) u.vel.y = -3.5; // auto flare near the ground
		const next = u.pos.clone().addScaledVector(u.vel, dt);
		if (hitsSolid(next, 3.5)) { if (u.vel.length() > 12) { ctx.shake(.6); ctx.toast('쿵! 건물에 부딪혔어요'); } u.vel.multiplyScalar(-.3); }
		else u.pos.copy(next);
		if (u.pos.y <= ground) { if (u.vel.y < -7) { ctx.shake(.7); ctx.toast('거친 착륙!'); ctx.hurt?.(15); } u.pos.y = ground; u.vel.y = Math.max(0, u.vel.y); u.air = false; } else if (u.pos.y > ground + .4) u.air = true;
		u.pos.y = Math.min(u.pos.y, 700);
		u.pitch = lerp(u.pitch, -mz * .22 * (u.air ? 1 : 0), 1 - Math.exp(-3 * dt)); u.roll = lerp(u.roll, (mx * .2 + inp.steer * .12) * (u.air ? 1 : 0), 1 - Math.exp(-3 * dt));
		u.obj.userData.rotor.rotation.y += u.rpm * 32 * dt; u.obj.userData.tail.rotation.x += u.rpm * 40 * dt;
		ctx.setSpeedInfo(`<b>${u.D.name}</b>${u.rpm < .85 ? `시동 ${Math.round(u.rpm * 100)}% · SPACE로 상승` : `고도 ${Math.round(u.pos.y - ground)}m · ${Math.round(Math.hypot(u.vel.x, u.vel.z) * 3.6)} km/h`}`);
	}
	function updatePlane(u, dt, inp) {
		const D = u.D, ground = Math.max(groundY(u.pos.x, u.pos.z), isLand(u.pos.x, u.pos.z) ? 0 : WATER_Y);
		u.thr = clamp(u.thr + inp.fwd * dt * .6, 0, 1);
		u.v += ((u.thr * D.max - u.v) * .18 - (u.air ? Math.sin(u.pitch) * 9.8 : 0) - (!u.air && inp.fwd < 0 ? 12 : 0)) * dt;
		u.v = Math.max(0, u.v);
		const pitchIn = clamp(inp.up + inp.sy, -1, 1), rollIn = clamp(inp.steer + inp.sx, -1, 1);
		if (!u.air) {
			u.a -= rollIn * clamp(u.v / 8, 0, 1) * .6 * dt; u.roll = lerp(u.roll, 0, 1 - Math.exp(-5 * dt));
			u.pitch = lerp(u.pitch, u.v > 28 ? Math.max(0, pitchIn) * .3 : 0, 1 - Math.exp(-3 * dt));
			if (u.v > 30 && pitchIn > 0) u.air = true;
		} else {
			u.roll = lerp(u.roll, rollIn * .9, 1 - Math.exp(-2 * dt));
			u.pitch = clamp(u.pitch + pitchIn * .5 * dt * clamp(u.v / 35, .3, 1), -.75, .7);
			if (u.v < 24) u.pitch = lerp(u.pitch, -.5, 1 - Math.exp(-.8 * dt)); // stall: nose drops
			u.a -= Math.tan(u.roll) * 9.8 / Math.max(u.v, 20) * dt;
		}
		const f = new V3(Math.sin(u.a) * Math.cos(u.pitch), Math.sin(u.pitch), Math.cos(u.a) * Math.cos(u.pitch));
		const sink = u.air && u.v < 24 ? (24 - u.v) * .4 : 0;
		const next = u.pos.clone().addScaledVector(f, u.v * dt); next.y -= sink * dt;
		if (hitsSolid(next, 2.5)) { ctx.shake(1); ctx.toast('💥 추락! 비행기가 격납고로 돌아갔어요'); ctx.hurt?.(40); leave(true); respawn(u.type); ctx.placePlayer?.(craftSpots().plane.board); return; }
		u.pos.copy(next);
		if (u.pos.y <= ground) {
			const vy = u.v * Math.sin(u.pitch) - sink;
			if (u.air && (vy < -9 || Math.abs(u.roll) > .6)) { ctx.shake(1); ctx.toast('💥 추락! 비행기가 격납고로 돌아갔어요'); ctx.hurt?.(40); leave(true); respawn(u.type); ctx.placePlayer?.(craftSpots().plane.board); return; }
			if (u.air) ctx.toast('착륙!');
			u.pos.y = ground; u.air = false; u.pitch = Math.max(0, u.pitch) * .5;
			if (!isLand(u.pos.x, u.pos.z)) { u.v *= Math.exp(-3 * dt); }
		}
		u.pos.y = Math.min(u.pos.y, 900);
		u.obj.userData.prop.rotation.z += (u.thr * 40 + 3) * dt;
		ctx.setSpeedInfo(`<b>${D.name}</b>출력 ${Math.round(u.thr * 100)}% · ${Math.round(u.v * 3.6)} km/h${u.air ? ` · 고도 ${Math.round(u.pos.y - ground)}m` : u.v > 20 ? ' · SPACE로 이륙' : ''}`);
	}
	function update(dt) {
		for (const t in units) { const u = units[t]; u.t += dt; if (u !== ctx.game.ride) { if (u.D.kind === 'heli') { u.rpm = Math.max(0, u.rpm - dt * .3); u.obj.userData.rotor.rotation.y += u.rpm * 32 * dt; } place(u); } }
		const u = ctx.game.ride; if (!u) return;
		if (ctx.pressed.has('f')) { ctx.pressed.delete('f'); leave(); if (!ctx.game.ride) return; }
		const inp = input();
		if (u.D.kind === 'boat') updateBoat(u, dt, inp); else if (u.D.kind === 'heli') updateHeli(u, dt, inp); else updatePlane(u, dt, inp);
		place(u);
		const p = ctx.player(); p.pos.set(u.pos.x, Math.max(u.pos.y, 0), u.pos.z);
	}
	// chase camera
	const camPos = new V3();
	function camera_(dt, yawOff, snap) {
		const u = ctx.game.ride; if (!u) return false;
		const [dist, h] = u.D.cam, yaw = u.a + yawOff, pit = u.D.kind === 'plane' && u.air ? u.pitch * .6 : 0;
		const back = new V3(-Math.sin(yaw) * Math.cos(pit), -Math.sin(pit), -Math.cos(yaw) * Math.cos(pit));
		const want = u.pos.clone().addScaledVector(back, dist); want.y += h;
		want.y = Math.max(want.y, groundY(want.x, want.z) + .8);
		camPos.lerp(want, snap ? 1 : 1 - Math.exp(-6 * dt));
		camera.position.copy(camPos);
		camera.lookAt(u.pos.x, u.pos.y + h * .45, u.pos.z);
		return true;
	}
	return { init, prompt, update, camera: camera_, leave, respawn, units, owned, giveAll: () => { ctx.S.crafts = Object.fromEntries(Object.keys(CRAFT).map(k => [k, 1])); } };
}
