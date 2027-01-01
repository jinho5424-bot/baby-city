// Sneaking into the army base: get through the hole in the fence, copy five secret files without being seen, and get out again.
// The soldiers are the ones who are always there (locals.js); here is only what they notice.
import { did } from './daily.js';
import * as THREE from 'three';
import { world } from './world.js';

const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const QUIET = 200000, LOUD = 120000, FILES = 5;
const HOLD = 6, REST = 20 * 60e3, SOON = .25; // the papers are worth less when the last ones were stolen only just now

export function createRaid(c) {
	const { S, game } = c; let R = null; const cases = [];
	const start = () => ({ x: 1968, z: 428 }), hole = () => ({ x: world.army.hole, z: world.army.z1 });
	const spots = () => { const { x0, z0, z1, gate } = world.army, gz = gate[1]; return [[x0 + 54, gz - 40, '사령부 앞'], [x0 + 480, z0 + 68, '레이더 기지'], [x0 + 218, z1 - 29.6, '탄약고'], [x0 + 55, z1 - 32, '전차 정비고'], [x0 + 394, z0 + 57, '미사일 발사대'], [x0 + 93, z0 + 48, '병영식당 뒤'], [x0 + 218, gz + 62, '헬기장']]; };
	const outside = p => { const A = world.army; return Math.hypot(Math.max(A.x0 - p.x, 0, p.x - A.x1), Math.max(A.z0 - p.z, 0, p.z - A.z1)); };
	const at = () => { const p = c.player(); return p.car ? p.car.pos : p.pos; };

	function show() { // the cases with the files, and a light over each
		R.files.forEach((f, i) => {
			let g = cases[i]; if (!g) {
				g = cases[i] = new THREE.Group(); const dark = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: .45, metalness: .5 }), red = new THREE.MeshStandardMaterial({ color: 0xc8281e, roughness: .6, emissive: 0xc8281e, emissiveIntensity: .5 });
				const add = (geo, m, x, y, z) => { const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = true; g.add(q); }; add(new THREE.BoxGeometry(.8, .7, .6), dark, 0, .35, 0); add(new THREE.BoxGeometry(.62, .12, .44), dark, 0, .78, 0); add(new THREE.BoxGeometry(.82, .1, .62), red, 0, .5, 0);
				const beam = new THREE.Mesh(new THREE.CylinderGeometry(.3, .3, 18, 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: .22, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beam.position.y = 9; g.add(beam); c.scene.add(g);
			}
			g.position.set(f.x, c.groundY(f.x, f.z), f.z); g.visible = !f.got;
		});
	}
	function begin() {
		const why = c.blocked(); if (why) { c.toast(why); return; }
		const all = spots(), files = []; while (files.length < FILES) { const [x, z, name] = all.splice(Math.random() * all.length | 0, 1)[0]; files.push({ x, z, name, got: false }); }
		R = { files, see: 0, loud: false, t: 0, hold: 0, in: false, foeT: 0, say: 0 }; show(); c.toast('🪖 잠입 시작 · 철조망에 뚫린 구멍으로 들어가세요'); c.sfx(520);
	}
	function end(ok, msg) {
		const r = R; R = null; for (const g of cases) g.visible = false; if (!ok) { c.toast(msg); return; }
		const soon = Date.now() - (S.campAt || 0) < REST, pay = (r.loud ? LOUD : QUIET) * (soon ? SOON : 1); S.campAt = soon ? S.campAt : Date.now(); S.cash += pay; did('camp'); S.raids = (S.raids || 0) + 1; if (!r.loud) S.raidGhost = (S.raidGhost || 0) + 1; c.toast((r.loud ? `🪖 탈출 성공 · 보수 ${c.fmt(pay)}` : `🥷 아무도 모르게 탈출! 보수 ${c.fmt(pay)}`) + (soon ? ' (방금 훔쳐서 25%만)' : '')); c.sfx(1320); c.save();
	}
	// how much the soldier who sees best sees, 0 to 1
	function seen(g) {
		const p = c.player(), q = at(), night = c.night(), reach = (p.car ? 70 : p.run > .5 ? 52 : 38) * (game.low ? .6 : 1) * (1 - .35 * night); let best = 0;
		for (const n of g.mobs.values()) {
			if (n.dead || n.fall > 0 || n.captive) continue; const dx = q.x - n.pos.x, dz = q.z - n.pos.z, d = Math.hypot(dx, dz); if (d > reach) continue;
			const ear = d < (p.run > .5 || p.car ? 16 : game.low ? 1 : 3.5), front = (dx * Math.sin(n.yaw) + dz * Math.cos(n.yaw)) / (d || 1); if (!ear && front < .55) continue;
			const o = new V3(n.pos.x, n.pos.y + 1.55, n.pos.z), v = new V3(dx, q.y + 1.1 - o.y, dz).normalize(); if (d > 1.5 && c.raySolids(o, v, d) < d - .8) continue;
			best = Math.max(best, ear ? 1 : 1.15 - d / reach);
		}
		return Math.min(1, best);
	}
	function update(dt) {
		if (!R) return ''; const p = c.player(), q = at(); if (p.dead) { end(false, '잠입 실패 · 쓰러졌어요'); return ''; } if (game.inside) return '🪖 잠입 중'; R.t += dt;
		const out = outside(q), g = c.army(), n = R.files.filter(f => f.got).length; if (out <= 0) R.in = true;
		if (out > 420) { end(false, '너무 멀리 떠나서 잠입이 취소됐어요'); return ''; }
		if (g && out < 30) {
			if ((R.lookT = (R.lookT || 0) - dt) <= 0) { R.lookT = .12; R.now = out <= 0 && !game.hiding ? seen(g) : 0; }
			if (!R.loud) { R.see = clamp(R.see + (R.now ? (R.now * 1.7 + .15) * dt : -.2 * dt), 0, 1); if (R.see > .15 && (R.say -= dt) <= 0) { R.say = .55 - R.see * .35; c.tone(620 + R.see * 500, .06, 'sine', .05); } }
			if (!R.loud && (R.see >= 1 || g.meta.foe === c.online.id)) { R.loud = true; c.crime(Math.max(0, 5 - game.wanted)); c.toast('🚨 들켰어요! 군인과 경찰이 모두 쫓아와요'); }
			if (R.loud && out < 4 && (R.foeT -= dt) <= 0) { R.foeT = 4; c.alarm(g); }
			if (R.loud && (R.wail = (R.wail || 0) - dt) <= 0) { R.wail = .9; c.tone(R.hi ? 760 : 540, .7, 'sawtooth', .022); R.hi = !R.hi; }
		}
		if (n === FILES) { if (out > 20 && R.loud && c.copsNear(60)) return '🚨 추격을 떼어내야 끝나요 · 60m 안에 경찰이 있어요'; if (out > 20) { end(true); return ''; } return `🪖 서류를 다 모았어요 · 부대 밖으로 나가세요${bar()}`; }
		const f = R.files.find(f => !f.got && Math.hypot(f.x - q.x, f.z - q.z) < 2.6 && !p.car);
		if (f) { R.hold += dt; if ((R.hold * 4 | 0) !== ((R.hold - dt) * 4 | 0)) c.tone(980, .03, 'square', .025); if (R.hold > HOLD) { f.got = true; R.hold = 0; show(); c.sfx(1100); c.toast(`📁 ${f.name} 서류 확보 (${n + 1}/${FILES})`); } return `📁 서류 복사 중 ${Math.round(R.hold / HOLD * 100)}%${bar()}`; }
		R.hold = 0; return `🪖 기밀 서류 ${n}/${FILES} · ${out > 0 && !R.in ? '철조망 구멍으로 들어가세요' : '빨간 빛을 찾으세요'}${bar()}`;
	}
	const bar = () => R.loud ? ' · 🚨 들킴' : ` · 👁 ${'▮'.repeat(Math.round(R.see * 8))}${'▯'.repeat(8 - Math.round(R.see * 8))}`;
	return {
		update, get on() { return !!R; }, get hot() { return !!R?.loud; }, stop() { if (R) end(false, '잠입이 취소됐어요'); }, start,
		prompt() { const p = c.player(), s = start(); if (Math.hypot(p.pos.x - s.x, p.pos.z - s.z) > 3 || p.car) return ''; if (R) return c.pressed.has('f') ? (end(false, '잠입을 그만뒀어요'), '') : '<kbd>F</kbd> 잠입 그만두기'; if (c.pressed.has('f')) { begin(); return ''; } return `<kbd>F</kbd> 군부대 잠입 · 안 들키면 ${c.fmt(QUIET)}`; },
		icons: () => R ? [...R.files.filter(f => !f.got).map(f => ({ x: f.x, z: f.z, col: '#ff4a3a', label: f.name, r: 8 })), ...(R.in ? [] : [{ ...hole(), col: '#ffd23a', label: '철조망 구멍', r: 7 }])] : [],
	};
}
