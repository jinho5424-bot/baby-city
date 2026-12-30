// Boats, yacht, helicopter and plane (v1.9). Procedural low-poly models + arcade physics.
// Kept apart from models.js so the realistic-model work there is untouched.
import * as SE from './seoulland.js';
import * as THREE from 'three';
import { decompose, trianglesOf, placed, edgeDist } from './hitbox.js';
import { partsOf } from './shapes.js';
import { world, groundY, floorY, solidsNear, CURB, TOWN, MAP, isLand, shoreAt, toLand, groundUnder } from './world.js';
import { createFlight } from './flight.js';
import { MILITARY, DEV_JET, count, devJetTick, tuned, makeMilitary } from './military.js';
import { createAirFx, SOUND } from './airfx.js';
import { createAvionics } from './avionics.js';
import { createEject } from './eject.js';
import { WATER_Y, footY, inWater } from './swim.js';
import { inSpace } from './space.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export const CRAFT = {
	speedboat: { name: '스피드보트', kind: 'boat', price: 18000, max: 30, acc: 9, turn: 1.1, L: 6.5, cam: [9, 3.2] },
	yacht: { name: '럭셔리 요트', kind: 'boat', price: 280000, max: 15, acc: 3, turn: .45, L: 20, cam: [24, 8] },
	// flying: m/s and rad/s. cruise = hands off, min = holding S, eye = [height, metres ahead] of the cockpit camera
	heli: { name: '헬리콥터', kind: 'heli', price: 1350000, max: 75, boost: 105, climb: 19, turn: 1.9, resp: 7, L: 11, cam: [16, 5], eye: [2.1, 2.6] },
	plane: { name: '경비행기', kind: 'plane', price: 1950000, min: 32, cruise: 75, max: 115, boost: 150, acc: 34, vto: 24, turn: 1.5, pitchR: 1.3, resp: 7, bank: 1.05, L: 9, cam: [17, 4.5], eye: [2.7, 2.4] },
	...MILITARY,
};
Object.defineProperty(CRAFT, DEV_JET, { value: MILITARY[DEV_JET] }); // looked up like the others, never listed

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
export const makeCraft = (t, color) => MAKERS[t] ? MAKERS[t]() : MILITARY[t] ? makeMilitary(t, color) : null;

// ---------------------------------------------------------------- world spots
// In Seoul the aircraft wait at the airfield one goes to (seoulplans.js); anywhere else at their old places
let field = null; const FIELDS = { gimpo: [-1, 60, 24], seoulair: [-1, 0, 14] };
function fieldNear(p) { for (const h of SE.halls) if (FIELDS[h.id] && Math.hypot(h.x - p.x, h.z - p.z) < 420) return h; return null; }
function fieldSpots(h) { const out = {}, L = ['plane', 'heli', ...Object.keys(MILITARY).filter(t => t !== DEV_JET)], air = h.id === 'gimpo'; L.forEach((t, i) => { const u = air ? h.w / 2 + 70 + i * 48 : -h.w / 2 + 10 + i * 46, v = air ? -h.d / 2 - 60 : -h.d / 2 - 20, [x, z] = SE.fromHall(h, u, v), [bx, bz] = SE.fromHall(h, u, v + 14); out[t] = { x, z, a: Math.PI - h.a, board: { x: bx, z: bz } }; }); return out; }
export function craftSpots() {
	if (field) return { ...homeSpots(), ...fieldSpots(field) }; return homeSpots();
}
function homeSpots() {
	const { X0, X1 } = world.bounds, I = world.island, px = (X0 + X1) / 2, pz = I.GZ1 + I.BEACH - 4;
	return {
		speedboat: { x: px + 9, z: pz + 34, a: 0, board: { x: px + 2, z: pz + 34 } },
		yacht: { x: px - 12, z: pz + 46, a: 0, board: { x: px + .5, z: pz + 46 } },
		heli: { x: px + 46, z: I.GZ1 + 12, a: Math.PI, board: { x: px + 46, z: I.GZ1 + 6 } },
		plane: { x: 6, z: TOWN.RZ.at(-1), a: Math.PI / 2, board: { x: 6, z: TOWN.RZ.at(-1) - 7 } },
		...world.airbase.slots,
	};
}
const pierBox = () => { const { X0, X1 } = world.bounds, I = world.island, px = (X0 + X1) / 2, pz = I.GZ1 + I.BEACH - 4; return [px - .5, pz - 2, px + 4.5, pz + 62]; };
function hitsSolid(p, r = 1) {
	for (const s of solidsNear(p.x, p.z, r + 2)) if (s.parts || s.src) { for (const k of partsOf(s) || []) if ((k.y1 - k.y0 > .7 || k.y1 > p.y + .1) && p.y < k.y1 + r * .5 && p.y > k.y0 - r && edgeDist(k.p, p.x, p.z).d < r) return true; } else if (p.x > s.x0 - r && p.x < s.x1 + r && p.z > s.z0 - r && p.z < s.z1 + r && p.y < s.h + CURB) return true;
	return false;
}

// ---------------------------------------------------------------- controller
const MOVES = { has: t => t === 'plane' || t === 'heli' || t in MILITARY && t !== DEV_JET };
export function createCraft(ctx) {
	const { scene, camera } = ctx;
	const units = {}; // type -> { obj, pos, a, ... } (one of each in the world)
	const spotOf = type => craftSpots()[type] || craftSpots().jet, devOn = () => !!(ctx.S.admin && ctx.S.superDev);
	function discard(type) { const u = units[type]; if (!u) return; delete units[type]; fx.drop(u.obj); scene.remove(u.obj); outlines.delete(type); u.obj.traverse(o => o.isMesh && o.geometry.dispose()); }
	function unit(type) {
		if (units[type]) return units[type];
		const sp = spotOf(type), obj = makeCraft(type, ctx.S.craftMods?.[type]?.color);
		const u = units[type] = { type, D: MILITARY[type] ? tuned(type, ctx.S.craftMods?.[type]) : CRAFT[type], obj, pos: new V3(sp.x, 0, sp.z), a: sp.a, v: 0, vy: 0, vel: new V3(), pitch: 0, roll: 0, rpm: 0, thr: 0, air: false, t: Math.random() * 9 };
		u.pos.y = u.D.kind === 'boat' ? WATER_Y : groundY(sp.x, sp.z);
		u.plate = u.D.plate; scene.add(obj); place(u); return u;
	}
	// after buying an upgrade or a paint job
	function retune(type, repaint) {
		const u = unit(type), full = u.plate >= u.D.plate; u.D = tuned(type, ctx.S.craftMods?.[type]); if (full) u.plate = u.D.plate;
		u.ammo = u.flares = undefined;
		if (repaint) { fx.drop(u.obj); scene.remove(u.obj); u.obj.traverse(o => o.isMesh && o.geometry.dispose()); u.obj = makeCraft(type, ctx.S.craftMods?.[type]?.color); scene.add(u.obj); place(u); }
	}
	// hits on the player while flying land on the airframe. true = taken care of
	function damage(n) {
		const u = ctx.game.ride; if (!u?.D.plate) return false; if (u.D.tough) return true;
		u.plate -= n; ctx.shake(.25);
		if (u.plate < u.D.plate * .3 && !u.warned) { u.warned = true; ctx.toast('⚠️ 기체가 크게 부서졌어요!'); }
		if (u.plate <= 0) crash(u, '격추당했어요!');
		return true;
	}
	function place(u) {
		const bob = u.D.kind === 'boat' ? Math.sin(u.t * 1.6) * (u.type === 'yacht' ? .05 : .09) : 0;
		u.obj.position.set(u.pos.x, u.pos.y + bob, u.pos.z);
		u.obj.rotation.set(0, 0, 0); u.obj.rotateY(u.a); u.obj.rotateX(-u.pitch); u.obj.rotateZ(u.roll);
	}
	function respawn(type) { const u = units[type]; if (!u) return; if (u.D.dev) { discard(type); return; } const sp = craftSpots()[type]; u.pos.set(sp.x, u.D.kind === 'boat' ? WATER_Y : groundY(sp.x, sp.z), sp.z); u.a = sp.a; u.v = u.vy = u.pitch = u.roll = u.rpm = 0; u.vel.set(0, 0, 0); u.air = false; u.plate = u.D.plate; u.warned = false; u.ghost = 0; u.carpet = 0; fx.rest(u.obj); place(u); }
	const owned = type => MILITARY[type]?.dev ? devOn() : !!ctx.S.crafts?.[type];
	const standing = () => Object.values(units).filter(u => u !== ctx.game.ride && u.obj.visible && !(u.out > 0)); // what a bullet can hit
	// parked aircraft stop people and cars, in their own outline (wings are high enough to walk under)
	const outlines = new Map();
	function parked() {
		const out = [];
		for (const u of standing()) {
			if (u.D.kind === 'boat' || u.air || u.ghost || u.fly) continue; const p = ctx.player().pos; if (Math.abs(p.x - u.pos.x) > 40 || Math.abs(p.z - u.pos.z) > 40) continue;
			const now = !!u.obj.userData.dressed; if (outlines.get(u.type)?.dressed !== now) {
				const L = [], inv = new THREE.Matrix4(); u.obj.updateWorldMatrix(true, true); inv.copy(u.obj.matrixWorld).invert();
				u.obj.traverse(o => { if (!o.isMesh || o.userData.fine || !o.visible && !o.userData.hull || o.material.blending === THREE.AdditiveBlending || o.material.alphaTest) return; L.push(...decompose(trianglesOf(o.geometry, new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)))); });
				const l = L.filter(k => Math.max(k.x1 - k.x0, k.z1 - k.z0) > .15); l.dressed = now; outlines.set(u.type, l); if (u.solid) u.solid.key = '';
			}
			const key = u.pos.x + ',' + u.pos.y + ',' + u.pos.z + ',' + u.a; if (u.solid?.key !== key) {
				const c = Math.cos(u.a), s = Math.sin(u.a), parts = placed(outlines.get(u.type), [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, u.pos.x, u.pos.y, u.pos.z, 1]), R = (f, k) => f(...parts.map(q => q[k]));
				u.solid = { key, parts, kind: 'soft', big: true, h: 3, x0: R(Math.min, 'x0'), x1: R(Math.max, 'x1'), z0: R(Math.min, 'z0'), z1: R(Math.max, 'z1') };
			}
			out.push(u.solid);
		}
		return out;
	}
	(world.movable ||= []).push(parked);
	function init() { for (const t in CRAFT) unit(t); }

	// interaction prompt for the player on foot. returns html or ''
	function prompt() {
		const p = ctx.player(), F = fieldNear(p.pos); if (F !== field && (F || Math.hypot(p.pos.x - world.airbase.shop.x, p.pos.z - world.airbase.shop.z) < 900 || !SE.inSeoul(p.pos.x, p.pos.z))) { const was = field; field = F; for (const t in units) if (craftSpots()[t] && (F || was) && t !== ctx.game.ride?.type && MOVES.has(t)) respawn(t); } const sp = craftSpots();
		let best = null, bd = Infinity;
		for (const t of units[DEV_JET] ? [DEV_JET, ...Object.keys(CRAFT)] : Object.keys(CRAFT)) {
			const u = unit(t); if (u.ghost) continue; const d = Math.hypot(u.pos.x - p.pos.x, u.pos.z - p.pos.z), home = !!sp[t] && Math.hypot(u.pos.x - sp[t].x, u.pos.z - sp[t].z) < 3;
			if ((d < u.D.L * .55 + 2.5 || home && Math.hypot(sp[t].board.x - p.pos.x, sp[t].board.z - p.pos.z) < 4) && d < bd) { best = u; bd = d; }
		}
		const base = MILITARY[best?.type], hall = world.airbase.shop;
		if (Math.hypot(hall.x - p.pos.x, hall.z - p.pos.z) < 4) { if (ctx.pressed.has('f')) ctx.openHangar(); return '<kbd>F</kbd> 공군기지 격납고 · 전투기·폭격기 구매와 업그레이드'; }
		if (best) {
			const u = best, t = u.type;
			if (!owned(t)) {
				if (ctx.pressed.has('f')) { if (base) ctx.openHangar(t); else if (ctx.S.cash < u.D.price) ctx.toast(`현금이 부족합니다 · ${u.D.name} ${ctx.fmt(u.D.price)}`); else { ctx.S.cash -= u.D.price; (ctx.S.crafts ||= {})[t] = 1; ctx.save(); ctx.toast(`🎉 ${u.D.name} 구매 완료!`); board_(u); } }
				return `<kbd>F</kbd> ${u.D.name} 구매 · ${ctx.fmt(u.D.price)}`;
			}
			if (base && !base.dev && ctx.pressed.has('r')) { ctx.openHangar(t); return ''; }
			if (ctx.pressed.has('f')) board_(u);
			return `<kbd>F</kbd> ${u.D.name} 타기${base && !base.dev ? ' · <kbd>R</kbd> 업그레이드' : ''}`;
		}
		return '';
	}
	const HELP = {
		boat: '보트 · 가속/후진: W·S (엑셀·브레이크) · 방향: A·D (운전대) · 부두·해변에서 F로 내리기',
		heli: '마우스로 방향 · W·S 앞뒤 · SPACE 상승 · C 하강 · SHIFT 부스트 · 손을 떼면 제자리 비행',
		plane: '마우스로 가리키는 곳으로 날아가요 · W를 누를 때만 가속 · S 감속, 공중 정지, 땅 가까이에서는 착륙 · SHIFT 부스트 · 속도가 붙으면 저절로 이륙',
		gunship: '마우스로 조준 · W·S 앞뒤 · SPACE 상승 · C 하강 · SHIFT 부스트 · 좌클릭 기관포 · 우클릭 로켓 · G 플레어',
		devjet: '안 부서지는 기체 · 좌클릭 기관포 · 우클릭 미사일 12발(누르고 있으면 계속) · B 핵폭탄(누르고 있으면 계속) · SHIFT 부스트 · W를 누를 때만 가속 · S 감속, 공중 정지, 땅 가까이에서는 착륙 · G 플레어',
		jet: '마우스로 조준한 곳으로 날아가요 · W를 누를 때만 가속 · S 감속, 공중 정지, 땅 가까이에서는 착륙 · SHIFT 부스트 · 좌클릭 기관포 · 우클릭 미사일 · G 플레어',
		bomb: '마우스로 가리키는 곳으로 날아가요 · W를 누를 때만 가속 · S 감속, 공중 정지, 땅 가까이에서는 착륙 · 좌클릭 폭탄 (빨간 원에 떨어져요) · 우클릭 폭격 조준 · B 융단폭격 · G 플레어',
	};
	const TOUCH_HELP = {
		heli: '왼쪽 스틱: 앞뒤·회전 · 상승/하강 버튼 · 화면을 끌어도 방향이 바뀌어요 · 손을 떼면 제자리 비행',
		plane: '왼쪽 스틱으로 조종 · 엑셀을 누를 때만 빨라지고 저절로 이륙 · 브레이크로 공중 정지, 땅 가까이에서는 착륙 · 부스트로 더 빨리',
	};
	function board_(u) {
		const g = ctx.game;
		g.ride = u; u.thr = 0; u.rHeld = true; ctx.player().model.visible = false; ctx.player().vm.group.visible = false; ctx.camState.snap = true;
		if (flies(u)) flight.reset(u); u.ejectT = 0; u.carpet = 0; sam = 9; if (u.D.plate) avionics.reset();
		ctx.toast(ctx.isTouch && TOUCH_HELP[u.D.kind] || HELP[u.type] || HELP[u.D.weapon && u.D.kind === 'heli' ? 'gunship' : u.D.weapon] || HELP[u.D.kind]);
	}
	function leave(force = false) {
		const u = ctx.game.ride; if (!u) return;
		const p = ctx.player(), k = u.D.kind;
		if (!force) {
			if (k === 'boat') {
				const [a, b, c, d] = pierBox(), side = new V3(Math.cos(u.a), 0, -Math.sin(u.a));
				let spot = null;
				for (const s of [1, -1]) for (const r of [u.D.L * .2 + 3, u.D.L * .2 + 6, 10]) { const q = u.pos.clone().addScaledVector(side, s * r); if ((q.x > a && q.x < c && q.z > b && q.z < d) || isLand(q.x, q.z, -10)) { spot = q; break; } }
				if (!spot && Math.abs(u.v) > 6) { ctx.toast('속도를 줄인 뒤 내리세요'); return; }
				if (spot) p.pos.set(spot.x, .3, spot.z); else p.pos.copy(u.pos).addScaledVector(side, u.D.L * .2 + 1.6).setY(WATER_Y + .1); // over the side, for a swim
			} else {
				if (u.air && u.pos.y - groundY(u.pos.x, u.pos.z) > 6) { // in the air: a second press bails out
					if (ctx.game.time - (u.ejectT || -9) > 2) { u.ejectT = ctx.game.time; ctx.toast('F를 한 번 더 누르면 비상 탈출해요'); return; }
					bail(u); return;
				}
				if (u.air || Math.abs(u.v) > 3 || u.vel.length() > 3) { ctx.toast('완전히 착륙한 뒤 내리세요'); return; }
				const side = new V3(Math.cos(u.a), 0, -Math.sin(u.a)); p.pos.copy(u.pos).addScaledVector(side, k === 'plane' ? 6.5 : u.D.plate ? 4.5 : 3); p.pos.y = groundY(p.pos.x, p.pos.z);
				if (u.pos.y > p.pos.y + 1) p.pos.copy(u.pos).setY(u.pos.y + .3); // parked on a roof
			}
		}
		p.vel?.set(0, 0, 0); p.model.visible = true; p.yaw = p.camYaw = u.a; flight.off(u); ring.visible = false; ctx.game.ride = null; ctx.camState.snap = true; ctx.game.objOverride = null;
		if (force && u.air) { u.ghost = 25; u.fall = 0; } // nobody at the controls: it glides on and comes down by itself
	}
	const velOf = u => u.D.kind === 'heli' ? u.vel.clone() : new V3(Math.sin(u.a) * Math.cos(u.pitch), Math.sin(u.pitch), Math.cos(u.a) * Math.cos(u.pitch)).multiplyScalar(u.v);
	function bail(u) { const v = velOf(u); leave(true); eject.start(u, v); ctx.toast('비상 탈출! 낙하산은 저절로 펴져요 · SPACE로 먼저 펼 수 있어요'); }
	// an abandoned aircraft
	function drift(u, dt) {
		u.ghost -= dt; u.pitch = Math.max(-.7, u.pitch - dt * .22); u.roll += dt * .35; u.rpm = Math.max(0, u.rpm - dt * .1);
		if (u.D.kind === 'heli') u.vel.y = Math.max(-30, u.vel.y - 9 * dt); const v = velOf(u); if (u.D.kind === 'plane') v.y -= u.fall = Math.min(40, (u.fall || 0) + 9 * dt); // also one that was standing still
		const n = Math.max(1, Math.ceil(v.length() * dt / 4)); let hit = u.ghost <= 0;
		for (let i = 0; i < n && !hit; i++) { u.pos.addScaledVector(v, dt / n); hit = u.pos.y <= Math.max(groundY(u.pos.x, u.pos.z), WATER_Y) + .3 || hitsSolid(u.pos, 2); }
		if (!hit) { if (u.obj.userData.parts) fx.tick(u.obj, { v: u.v, g: .2, boost: 0, gear: 0, bay: 0, alt: 0 }, dt); return; }
		ctx.blast?.(u.pos.clone(), u.D.weapon ? 18 : 10, u.D.weapon ? 400 : 200); respawn(u.type);
	}
	// admin: board at once, aircraft already flying above the player, boats at the marina
	function launch(type) {
		if (CRAFT[type].dev && !devOn()) return; respawn(type); const u = unit(type), p = ctx.player();
		if (flies(u)) {
			u.a = p.camYaw; u.air = true; u.rpm = 1;
			let y = groundY(p.pos.x, p.pos.z) + (u.D.kind === 'heli' ? 40 : 160); u.pos.set(p.pos.x, y, p.pos.z);
			while (y < 600 && hitsSolid(u.pos, 6)) u.pos.y = y += 20;
			if (u.D.kind === 'plane') u.v = u.D.cruise;
		}
		board_(u); place(u);
	}
	const input = () => {
		const K = ctx.keys;
		return {
			steer: clamp((K.has('d') || K.has('arrowright') ? 1 : 0) - (K.has('a') || K.has('arrowleft') ? 1 : 0) + (ctx.isTouch ? ctx.wheelSteer() : 0) + (ctx.touchState.stickId === 'pad' ? ctx.touchState.mx : 0), -1, 1),
			fwd: (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0),
		};
	};
	function updateBoat(u, dt, inp) {
		const D = u.D, tgt = inp.fwd > 0 ? D.max : inp.fwd < 0 ? -D.max * .3 : 0;
		u.v += clamp(tgt - u.v, -D.acc * 1.4 * dt, D.acc * dt) * (inp.fwd ? 1 : .35);
		const turn = inp.steer * D.turn * clamp(Math.abs(u.v) / 6, 0, 1) * Math.sign(u.v || 1);
		u.a -= turn * dt;
		const f = new V3(Math.sin(u.a), 0, Math.cos(u.a)), next = u.pos.clone().addScaledVector(f, u.v * dt + Math.sign(u.v) * D.L * .45);
		const [a, b, c, d] = pierBox(), pier = next.x > a - 1 && next.x < c + 1 && next.z > b && next.z < d;
		if (shoreAt(next.x, next.z) || pier) { if (Math.abs(u.v) > 8) { ctx.shake(.4); ctx.toast('쿵! 육지에 부딪혔어요'); } u.v *= -.25; }
		else u.pos.addScaledVector(f, u.v * dt);
		u.pos.y = WATER_Y; u.pitch = lerp(u.pitch, clamp(u.v / D.max, -.3, 1) * (u.type === 'yacht' ? .03 : .12) + Math.sin(u.t * 1.3) * .02, 1 - Math.exp(-3 * dt));
		u.roll = lerp(u.roll, inp.steer * clamp(Math.abs(u.v) / D.max, 0, 1) * (u.type === 'yacht' ? .04 : .18) + Math.sin(u.t * .9) * .02, 1 - Math.exp(-3 * dt));
		ctx.setSpeedInfo(`<b>${D.name}</b>${Math.round(Math.abs(u.v) * 3.6)} km/h`);
	}
	const flies = u => u.D.kind !== 'boat';
	const fx = createAirFx(ctx);
	const avionics = createAvionics(Object.assign(Object.create(ctx), { threats: () => shells.filter(s => s.lock?.me), painted: () => ctx.remotes().some(r => r.s?.cr?.[6] === ctx.myId()) }));
	const eject = createEject(Object.assign(Object.create(ctx), { floorY: (x, z, y) => inWater(x, z, y) ? Math.max(footY(x, z, y), WATER_Y - .9) : footY(x, z, y), onLand: q => isLand(q.x, q.z), fire: q => ctx.flame(q, 2.2, .35, new V3(0, -9, 0)) }));
	const flight = createFlight(Object.assign(Object.create(ctx), {
		hits: hitsSolid, onLand: q => isLand(q.x, q.z), crash: u => crash(u), avionics, sight: u => u.D.weapon === 'bomb' && u.air && ctx.mouse.right && u.aimPt ? u.aimPt : null,
		ground: q => { const g = groundUnder(q.x, q.z, q.y); return g < 0 || !isLand(q.x, q.z) ? WATER_Y + .3 : g; },
	}));
	const boostTxt = u => ` · 부스트 ${Math.round(u.boost * 100)}%`;
	const armsTxt = u => !u.D.plate ? '' : ` · ${u.D.weapon === 'bomb' ? '폭탄' : u.D.kind === 'heli' ? '로켓' : '미사일'} ${count(u.ammo ?? u.D.shot[0])} · 내구도 ${Math.max(0, Math.round(u.plate / u.D.plate * 100))}%`;
	const mend = (u, dt) => { if (u.D.repair && u.plate < u.D.plate) { u.plate = Math.min(u.D.plate, u.plate + u.D.plate * u.D.repair * dt); if (u.plate > u.D.plate * .4) u.warned = false; } };
	function updateHeli(u, dt) {
		const f = flight.heli(u, dt);
		spin(u, dt); mend(u, dt); weapons(u, dt, f);
		ctx.setSpeedInfo(`<b>${u.D.name}</b>${!u.air ? 'SPACE(상승 버튼)로 이륙' : `고도 ${Math.round(u.pos.y - groundY(u.pos.x, u.pos.z))}m · ${Math.round(u.v * 3.6)} km/h${boostTxt(u)}`}${armsTxt(u)}`);
	}
	function spin(u, dt) { u.obj.userData.rotor.rotation.y += u.rpm * 32 * dt; u.obj.userData.tail.rotation.x += u.rpm * 40 * dt; }
	function crash(u, why = '추락!') {
		ctx.blast?.(u.pos.clone(), u.D.weapon ? 18 : 10, u.D.weapon ? 400 : 200);
		if (u.pos.y - groundY(u.pos.x, u.pos.z) > 45) { const v = velOf(u); leave(true); respawn(u.type); eject.start({ pos: ctx.player().pos.clone(), a: ctx.player().yaw }, v); ctx.shake(1); ctx.hurt?.(15); ctx.toast(`💥 ${why} 자동으로 비상 탈출했어요 · ${u.D.name}은(는) 격납고로 돌아갔어요`); return; }
		ctx.shake(1); ctx.toast(`💥 ${why} ${u.D.name}이(가) 격납고로 돌아갔어요`); leave(true); ctx.hurt?.(40);
		respawn(u.type); if (!inSpace(ctx.player().pos.x)) ctx.placePlayer?.(craftSpots()[u.type].board);
	}
	// ---- weapons: F-22 cannon + missiles, B-2 bombs (very strong on purpose)
	const ring = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3b2a, transparent: true, opacity: .85, depthWrite: false, depthTest: false, side: THREE.DoubleSide, toneMapped: false, forceSinglePass: true, fog: false }));
	ring.visible = false; ring.renderOrder = 8; scene.add(ring);
	const bombV = (u, f) => { const v = f.clone().multiplyScalar(u.v * .9); v.y = Math.min(v.y, 0); return v; };
	// where a bomb dropped right now would land
	function bombSight(u, f) {
		ring.visible = u.air; if (!u.air) return;
		const v = bombV(u, f), h = Math.max(0, u.pos.y), t = (v.y + Math.sqrt(v.y * v.y + 2 * BOMB_G * h)) / BOMB_G;
		const x = u.pos.x + v.x * t, z = u.pos.z + v.z * t; (u.aimPt ||= { p: new V3() }).p.set(x, groundY(x, z), z); u.aimPt.t = t; ring.position.set(x, groundY(x, z) + .3, z); ring.scale.setScalar(14 + h * .03);
	}
	const BOMB_G = 22;
	const shells = [];
	const shellGeo = { missile: new THREE.CylinderGeometry(.18, .18, 2.2, 8).rotateX(Math.PI / 2), bomb: new THREE.CapsuleGeometry(.45, 1.6, 4, 8).rotateX(Math.PI / 2) };
	const shellMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: .4, metalness: .6, emissive: 0x331100 });
	function weapons(u, dt, f) {
		const D = u.D; if (!D.weapon) return;
		const bomber = D.weapon === 'bomb', [cap, reload, r, power] = D.shot;
		u.gunT = (u.gunT || 0) - dt; u.shotT = (u.shotT || 0) - dt; u.ammo ??= cap;
		u.reloadT = u.ammo < cap ? (u.reloadT || 0) + dt : 0; if (u.reloadT > reload) { u.reloadT = 0; u.ammo++; }
		const aim = flight.aimDir(u, f), nose = u.pos.clone().addScaledVector(f, D.L * .55).add(new V3(0, 1.8, 0));
		const cone = .1 + D.homing * .05, seen = D.homing ? findTarget(nose, aim, cone, D.reach) : null, lock = avionics.track(seen, dt) ? seen : null; flight.lock(seen); u.lockId = lock?.id;
		// flares: every missile on the way loses the aircraft and chases the brightest flare
		const [fcap, fload] = D.flares; u.flares ??= fcap; u.flareT = u.flares < fcap ? (u.flareT || 0) + dt : 0; if (u.flareT > fload) { u.flareT = 0; u.flares++; }
		if (ctx.pressed.has('g')) { if (u.flares > 0) { u.flares--; const v = velOf(u), L = fx.flare(u.pos.clone().add(new V3(0, 1, 0)), v, u.a); for (const s of shells) if (s.lock?.me) { s.lock = L; s.turn *= 1.6; } ctx.tone(300, .18, 'triangle', .1); ctx.thud(.35); ctx.emit({ t: 'flare', p: [u.pos.x, u.pos.y, u.pos.z].map(Math.round), v: [v.x, v.y, v.z].map(Math.round), a: +u.a.toFixed(2) }); } else ctx.toast('플레어가 채워지는 중이에요'); }
		// left button: gun, or bombs while held. right button (mouse only, on touch it is the aim switch): one missile salvo per click. X does the same
		const M = ctx.mouse, left = M.left || M.clicked, right2 = !ctx.isTouch && M.right, launch = right2 && (D.rapid || !u.rHeld); u.rHeld = right2;
		if (ctx.peace?.()) { if (left || launch || ctx.pressed.has('x') || ctx.pressed.has('b')) ctx.provoke(); u.carpet = 0; return; } // over a school nothing is fired
		if (D.gun && left && u.gunT <= 0) {
			u.gunT = Math.max(0, u.gunT + D.gun[1]); ctx.attack();
			for (const sd of [-1, 1]) { const d = aim.clone().add(new V3((Math.random() - .5) * .012, (Math.random() - .5) * .012, (Math.random() - .5) * .012)).normalize(); ctx.gunRay?.(nose.clone().add(new V3(Math.cos(u.a) * sd * .6, 0, -Math.sin(u.a) * sd * .6)), d, D.gun[0], 700); }
		}
		u.bayT = Math.max(0, (u.bayT || 0) - dt); if (bomber && ctx.mouse.right && u.air) u.bayT = .6;
		if (bomber && ctx.pressed.has('b') && u.air) { if (u.ammo < 4) ctx.toast('폭탄이 부족해요'); else { u.carpet = Math.min(24, u.ammo); ctx.toast(`융단폭격! 폭탄 ${u.carpet}발`); } }
		if (u.carpet > 0 && (u.ammo < 1 || !u.air)) u.carpet = 0;
		if (D.nuke && (u.nukeT = Math.max(0, (u.nukeT || 0) - dt)) <= 0 && (ctx.pressed.has('b') || ctx.keys.has('b')) && u.air) { u.nukeT = D.nuke; ctx.attack(); ctx.tone(60, .9, 'sawtooth', .09); fireShell('bomb', u.pos.clone().add(new V3(0, -1, 0)), bombV(u, f).add(new V3(0, -280, 0)), { r: 0, power: 0, nuke: true, last: 10 }); }
		if (!(u.carpet > 0 || ctx.pressed.has('x') || D.rapid && ctx.keys.has('x') || (bomber ? left || ctx.keys.has('x') : launch)) || u.shotT > 0 || u.ammo < 1) return;
		ctx.attack();
		if (bomber) {
			u.ammo--; u.shotT = D.dropT; u.bayT = 1.3; const v = bombV(u, f), side = u.carpet > 0 ? ((u.carpet % 3) - 1) * 9 : 0; if (u.carpet > 0) { u.carpet--; u.shotT = Math.min(D.dropT, .09); } v.x += Math.cos(u.a) * side; v.z -= Math.sin(u.a) * side;
			// a guided bomb picks the target closest to where it would land
			let lock = null, bd = 25 + D.guide * 35; if (D.guide && u.aimPt) for (const t of ctx.targets()) { const d = Math.hypot(t.pos.x - u.aimPt.p.x, t.pos.z - u.aimPt.p.z) - (t.foe ? 20 : 0); if (d < bd) { bd = d; lock = t; } }
			fireShell('bomb', u.pos.clone().add(new V3(0, .2, 0)), v, { r, power, cluster: D.cluster, lock }); return;
		}
		const n = Math.min(D.salvo, u.ammo), right = new V3(-Math.cos(u.a), 0, Math.sin(u.a)); u.ammo -= n; u.shotT = D.rapid ? D.rapid * (ctx.isTouch ? 1.6 : 1) : .35;
		if (D.rapid) for (let k = shells.length - (ctx.isTouch ? 36 : 84); k >= 0; k--) { const j = shells.findIndex(s => s.kind === 'missile' && !s.sam && !s.ghost); if (j < 0) break; endShell(shells[j], j); } // no ammo limit, so the oldest make room
		const many = D.spread && lock ? targetsIn(nose, aim, cone, D.reach).slice(0, n) : null; // one missile for each target in sight
		for (let i = 0; i < n; i++) {
			const aimAt = many?.length ? many[i % many.length] : lock, side = i - (n - 1) / 2, d = aim.clone().addScaledVector(right, side * (lock ? .05 : .018)).normalize();
			const p0 = nose.clone().addScaledVector(right, side * 1.6 || (u.side = -(u.side || 1)) * .8), v0 = d.multiplyScalar(Math.max(u.v, 0) + 190), turn = .7 + D.homing * .55;
			fireShell('missile', p0, v0, { r, power, lock: aimAt, turn, smart: !!D.rapid, last: D.rapid ? 9 : 0 });
			if (!D.rapid || aimAt?.id || i % 3 === 0) ctx.emit({ t: 'msl', p: [p0.x, p0.y, p0.z].map(q => +q.toFixed(1)), v: [v0.x, v0.y, v0.z].map(Math.round), to: aimAt?.id, k: +turn.toFixed(2), o: D.rapid ? 1 : 0 }); // others see it fly, and hear the alarm if it follows them
		}
	}
	// the enemy closest to the ring: other players, police, then any car
	function findTarget(o, dir, cone, reach = 1100) {
		let best = null, bs = Infinity; const q = new V3();
		for (const t of ctx.targets()) { q.copy(t.pos).sub(o); const d = q.length(); if (d < 25 || d > reach) continue; const a = q.angleTo(dir); if (a < cone) { const w = a * (t.foe ? .4 : 1) + d * .00002; if (w < bs) { bs = w; best = t; } } }
		return best;
	}
	const targetsIn = (o, dir, cone, reach = 1100) => { const q = new V3(); return ctx.targets().filter(t => { q.copy(t.pos).sub(o); const d = q.length(); return d > 25 && d < reach && q.angleTo(dir) < cone; }).sort((a, b) => (b.foe ? 1 : 0) - (a.foe ? 1 : 0) || a.pos.distanceToSquared(o) - b.pos.distanceToSquared(o)); };
	function fireShell(kind, p, v, o) {
		const m = new THREE.Mesh(shellGeo[kind], shellMat); m.position.copy(p); m.castShadow = true; if (o.small) m.scale.setScalar(.5); scene.add(m);
		shells.push({ kind, m, p: p.clone(), v, t: 0, trail: kind === 'missile' ? fx.trail({ w0: .5, w1: 3.2, life: 2.4, col: .82 }) : null, ...o });
	}
	const me = () => { const u = ctx.game.ride; return { me: true, pos: u.pos, gone: () => ctx.game.ride !== u || !u.air }; };
	// ---- surface-to-air missiles: three stars and more in a military aircraft, offline and online
	let sam = 9;
	function airDefence(u, dt) {
		if (!u.D.plate || !u.air || ctx.game.wanted < 3 || u.pos.y - groundY(u.pos.x, u.pos.z) < 25) { sam = Math.max(sam, 5); return; }
		if ((sam -= dt * (ctx.game.wanted >= 6 ? 2.4 : ctx.game.wanted >= 5 ? 1.5 : 1) / (1 + (u.D.stealth || 0) * .4)) > 0) return; sam = 13 + Math.random() * 6;
		const a = u.a + (Math.random() - .5) * 2.4, d = 450 + Math.random() * 250, p = new V3(clamp(u.pos.x + Math.sin(a) * d, MAP.x0, MAP.x1), 0, clamp(u.pos.z + Math.cos(a) * d, MAP.z0, MAP.z1)); p.y = groundY(p.x, p.z) + 3;
		if (p.distanceTo(u.pos) > 1100) return;
		fireShell('missile', p, u.pos.clone().sub(p).normalize().multiplyScalar(235), { sam: true, lock: me(), turn: .52, r: 9, power: 0, last: 9 }); ctx.thud(.5);
		if (!ctx.game.samSeen) { ctx.game.samSeen = 1; ctx.toast(`경찰이 지대공 미사일을 쐈어요! ${ctx.isTouch ? '플레어 버튼을' : 'G를'} 누르거나 급하게 꺾어서 피하세요`); }
	}
	// from other players: a missile they fired, or their flares
	function remoteEvent(m) {
		const ok = a => Array.isArray(a) && a.length === 3 && a.every(Number.isFinite); if (!ok(m.p) || !ok(m.v)) return; const p = new V3(...m.p), v = new V3(...m.v).clampLength(0, 1600);
		if (m.t === 'flare') { const L = fx.flare(p, v, +m.a || 0); for (const s of shells) if (s.lock?.id === m.i || s.lock?.of === m.i) s.lock = L; return; }
		if (shells.length > 80) return; const r = m.to && ctx.remotes().find(r => r.id === m.to), lock = m.to === ctx.myId() ? (ctx.game.ride?.air ? me() : null) : r ? { of: r.id, pos: r.pos, gone: () => false } : null;
		fireShell('missile', p, v, { ghost: true, lock, turn: clamp(+m.k || 1, .3, 6), r: 0, power: 0, smart: m.o === 1, last: m.o === 1 ? 9 : 0 });
	}
	const endShell = (s, i) => { if (s.trail) s.trail.done = true; scene.remove(s.m); shells.splice(i, 1); };
	// a missile that finds its own way: over whatever stands between it and the target, slower for the last stretch so that it can turn in
	const to_ = new V3(), at_ = new V3();
	function seek(s, dt) {
		to_.copy(s.lock.pos).sub(s.p); to_.y += 1; const d = to_.length(), flat = Math.hypot(to_.x, to_.z), sp = lerp(s.v.length(), clamp(d * 1.6, 200, 1500), 1 - Math.exp(-5 * dt)); to_.divideScalar(Math.max(d, .1));
		const look = Math.min(d - 5, Math.max(60, sp * .4)); let wall = false;
		for (let q = 6; q < look && !wall; q += 9) wall = hitsSolid(at_.copy(s.p).addScaledVector(to_, q), 1.5);
		if (wall) { // level towards the target while that is free, else climb
			const k = 1 / Math.max(flat, 1), fx_ = to_.x * d * k, fz = to_.z * d * k; let ahead = false;
			for (let q = 6; q < Math.min(flat, look) && !ahead; q += 9) ahead = hitsSolid(at_.set(s.p.x + fx_ * q, s.p.y - 2, s.p.z + fz * q), 1.5);
			to_.set(fx_, ahead ? 2.2 : 0, fz).normalize();
		}
		const a = s.v.angleTo(to_); s.v.normalize(); if (a > 1e-3) { if (a > 3) s.v.y += .2; s.v.lerp(to_, Math.min(1, s.turn * 2.4 * dt / a)).normalize(); } s.v.multiplyScalar(sp);
	}
	function updateShells(dt) {
		for (let i = shells.length - 1; i >= 0; i--) {
			const s = shells[i]; s.t += dt;
			if (s.lock?.gone()) s.lock = null;
			if (s.lock && s.kind === 'bomb') { // fins bring a guided bomb over its target
				const h = Math.max(.1, s.p.y - s.lock.pos.y), t = Math.max(.15, (s.v.y + Math.sqrt(s.v.y * s.v.y + 2 * BOMB_G * h)) / BOMB_G), k = 1 - Math.exp(-3 * dt);
				s.v.x = lerp(s.v.x, (s.lock.pos.x - s.p.x) / t, k); s.v.z = lerp(s.v.z, (s.lock.pos.z - s.p.z) / t, k);
			} else if (s.lock && s.smart) seek(s, dt);
			else if (s.lock) { // steer towards the target; one that has flown past goes straight on
				const sp = s.v.length(), to = s.lock.pos.clone().sub(s.p); to.y += 1; const a = s.v.angleTo(to);
				if (a > 1.6) s.lock = null; else if (a > 1e-3) s.v.normalize().lerp(to.normalize(), Math.min(1, s.turn * 2.4 * dt / a)).normalize().multiplyScalar(sp);
			}
			if (s.kind === 'bomb') s.v.y -= BOMB_G * dt; else if (!s.sam && !(s.smart && s.lock)) s.v.multiplyScalar(1 + dt * .4);
			// short steps: a missile covers 20 m in one slow frame
			let boom = s.t > (s.last || (s.kind === 'bomb' ? 20 : 6)), ground = 0, struck = false; const u = ctx.game.ride; const n = Math.max(1, Math.ceil(s.v.length() * dt / 4));
			for (let k = 0; k < n && !boom; k++) {
				s.p.addScaledVector(s.v, dt / n); ground = isLand(s.p.x, s.p.z) ? groundUnder(s.p.x, s.p.z, s.p.y) : WATER_Y;
				if (s.smart && s.lock && !(s.p.distanceTo(s.lock.pos) < 6) && hitsSolid(s.p, .5)) { // still met a wall: up along it
					s.p.addScaledVector(s.v, -dt / n); s.p.y += s.v.length() * dt / n; continue;
				}
				boom = s.p.y <= ground + .3 || hitsSolid(s.p, .5) || (s.sam ? struck = !!u?.air && s.p.distanceTo(u.pos) < 5 + u.D.L * .12 : s.ghost ? !!s.lock?.pos && s.p.distanceTo(s.lock.pos) < 5 : s.t > .15 && ctx.hitTest?.(s.p, s.kind === 'bomb' ? 3 : 4));
			}
			s.m.position.copy(s.p); s.m.lookAt(s.p.clone().add(s.v)); s.trail?.push(s.p, .55, s.v.length());
			if (boom && s.ghost) endShell(s, i); // the shooter's game decides what it hit
			else if (boom && s.sam) { ctx.boomFx(s.p.clone(), 9); endShell(s, i); if (struck) ctx.hurtAir(MILITARY[u.type].plate * .38); }
			else if (boom) { if (s.p.y <= ground + .3) s.p.y = ground + .3; if (s.nuke) { if (!ctx.safeAt?.(s.p)) ctx.nuke(s.p.clone()); } else ctx.blast?.(s.p.clone(), s.r, s.power, true); endShell(s, i);
				for (let k = 0; k < (s.cluster || 0); k++) { const a = k / s.cluster * 6.28 + Math.random(), h = 7 + Math.random() * 6; fireShell('bomb', s.p.clone().add(new V3(0, 1.5, 0)), new V3(Math.cos(a) * h, 10 + Math.random() * 4, Math.sin(a) * h), { r: s.r * .5, power: s.power * .4, small: true, quiet: true }); }
			}
		}
	}
	function updatePlane(u, dt) {
		const D = u.D, f = flight.plane(u, dt); if (!f) return; // crashed
		if (u.obj.userData.prop) u.obj.userData.prop.rotation.z += (u.thr * 40 + 3) * dt;
		if (u.obj.userData.glow) u.obj.userData.glow.color.setHSL(.07, 1, .3 + u.thr * .3 + u.kick * .3);
		if (D.weapon === 'bomb') bombSight(u, f);
		mend(u, dt);
		weapons(u, dt, f);
		ctx.setSpeedInfo(`<b>${D.name}</b>${u.air ? `${u.v < 1 ? '공중 정지' : Math.round(u.v * 3.6) + ' km/h'} · 고도 ${Math.round(u.pos.y - groundY(u.pos.x, u.pos.z))}m${boostTxt(u)}` : `W(엑셀)를 누르고 있으면 이륙 · ${Math.round(u.v * 3.6)} km/h`}${armsTxt(u)}`);
	}
	function update(dt) {
		updateShells(dt); fx.update(dt); devJetTick(dt);
		if (units[DEV_JET] && !devOn()) { const u = units[DEV_JET]; if (ctx.game.ride === u) { if (u.air) bail(u); else leave(true); } discard(DEV_JET); }
		for (const t in units) { const u = units[t]; u.t += dt; if (u.out > 0) { u.out -= dt; if (u === ctx.game.ride) u.out = 0; } u.owned = owned(u.type); if (u !== ctx.game.ride) { if (u.ghost) drift(u, dt); if (u.D.kind === 'heli') { u.rpm = Math.max(0, u.rpm - dt * .3); spin(u, dt); } place(u); u.obj.visible = u.pos.distanceTo(camera.position) < 420 + u.D.L * 8 && !(u.out > 0); } }
		const u = ctx.game.ride; if (!u) return;
		if (ctx.pressed.has('f')) { ctx.pressed.delete('f'); leave(); if (!ctx.game.ride) return; }
		if (u.D.kind === 'boat') updateBoat(u, dt, input()); else if (u.D.kind === 'heli') updateHeli(u, dt); else updatePlane(u, dt);
		if (ctx.game.ride !== u) return; // crashed
		place(u); if (u.D.plate) systems(u, dt);
		const p = ctx.player(); p.pos.set(u.pos.x, Math.max(u.pos.y, 0), u.pos.z); p.yaw = u.a; p.camYaw = flies(u) ? u.aimA : u.a; // the minimap turns with it
	}
	// everything on a military aircraft that moves by itself
	function systems(u, dt) {
		airDefence(u, dt); avionics.update(u, dt);
		const alt = u.pos.y - groundY(u.pos.x, u.pos.z), slow = ctx.keys.has('s') && alt < 70; u.gear = !u.air || slow || alt < 9 && u.v < u.D.vto * 1.3;
		fx.tick(u.obj, { v: u.v, g: u.load || 0, boost: u.kick, gear: u.gear, bay: u.bayT > 0, alt: u.air ? alt : 0 }, dt);
		if (u.v > SOUND && !u.sonic) { u.sonic = true; ctx.boom(.9); ctx.shake(.5); ctx.toast('💥 음속 돌파!'); ctx.emit({ t: 'sonic', p: [u.pos.x, u.pos.y, u.pos.z].map(Math.round) }); } else if (u.v < SOUND * .94) u.sonic = false;
		if (u.plate < u.D.plate * .35 && (u.smokeT = (u.smokeT || 0) - dt) < 0) { u.smokeT = .07; ctx.smoke(u.pos.clone().add(new V3(0, 1.8, 0)), 0x14110f, 2.4, 1.6); }
	}
	// another player's aircraft, once per frame
	function remote(r, dt) {
		const o = r.air; if (!o.userData.parts || !o.visible) return; const [, p = 0, , , , fl = 0] = r.s.cr || [], sp = r.vel.length(), turn = Math.abs(wrapA(r.yaw - (r.yaw0 ?? r.yaw))) / Math.max(dt, .001); r.yaw0 = r.yaw; r.turnK = lerp(r.turnK || 0, clamp(turn / 1.5, 0, 1), Math.min(1, dt * 5));
		fx.tick(o, { v: sp, g: r.turnK, boost: fl & 4 ? 1 : 0, gear: fl & 1, bay: fl & 2, alt: r.pos.y }, dt);
	}
	// chase camera
	const camPos = new V3();
	function camera_(dt, yawOff, snap) {
		const u = ctx.game.ride; if (!u) return false;
		if (flies(u)) { flight.view(dt, snap); return true; }
		const [dist, h] = u.D.cam, yaw = u.a + yawOff, back = new V3(-Math.sin(yaw), 0, -Math.cos(yaw));
		const want = u.pos.clone().addScaledVector(back, dist); want.y += h;
		want.y = Math.max(want.y, groundY(want.x, want.z) + .8);
		camPos.lerp(want, snap ? 1 : 1 - Math.exp(-6 * dt));
		camera.position.copy(camPos);
		camera.lookAt(u.pos.x, u.pos.y + h * .45, u.pos.z);
		return true;
	}
	// everything in the air jumps by d (space.js): vapour trails would be drawn right across, so they start afresh
	function shift(d) { for (const s of shells) { s.p.x += d.x; s.p.z += d.z; } if (ctx.game.ride) { fx.drop(ctx.game.ride.obj); place(ctx.game.ride); } }
	// the suit can shoot down or drop what stands about: it goes up, and a new one is at its place half a minute later
	const wreck = u => { ctx.blast?.(u.pos.clone(), u.D.weapon ? 14 : 9, 300); u.fly = false; const T = u.type; respawn(T); if (units[T]) units[T].out = 30; };
	const setDown = u => { u.v = u.vy = u.roll = u.pitch = 0; u.air = false; if (u.D.kind === 'boat') respawn(u.type); else u.pos.y = Math.max(groundY(u.pos.x, u.pos.z), WATER_Y); };
	return { standing, wreck, setDown, shift, eject, remote, remoteEvent, dropFx: o => fx.drop(o), get state() { const u = ctx.game.ride; return [(u.gear ? 1 : 0) | (u.bayT > 0 ? 2 : 0) | (u.boosting ? 4 : 0), u.D.homing && u.lockId || 0]; }, fxCount: fx.count, shells, retune, damage, launch, get threat() { return shells.some(s => s.lock?.me) || !!ctx.game.ride?.air && ctx.remotes().some(r => r.s?.cr?.[6] === ctx.myId()); }, get stealth() { const u = ctx.game.ride; return u?.air && u.D.stealth || 0; }, init, prompt, update, camera: camera_, sound: () => ctx.game.ride && flies(ctx.game.ride) ? flight.sound(ctx.game.ride) : null, leave, respawn, units, owned, giveAll: () => { ctx.S.crafts = Object.fromEntries(Object.keys(CRAFT).map(k => [k, 1])); } };
}
