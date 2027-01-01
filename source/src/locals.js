// People who belong to one place: soldiers at the army base, and the few islanders on 식인종 섬. They exist only while somebody is near,
// and everybody online sees the same ones (mobs.js).
import * as THREE from 'three';
import { ST } from './mobs.js';
import { world } from './world.js';
import { WARBASE } from './land.js';
import { painted } from './regions.js';
import { PADS } from './land2.js';
import { showVest } from './armor.js';
import { DEALERS, dealerSpot } from './america.js';

export const HARD = { waves: [12, 12, 10], more: 8, hp: 260, boss: 3200, apart: .12, gun: { range: 62, gap: .9, hit: .45, dmg: 12 }, big: { range: 70, gap: .6, hit: .55, dmg: 18 } };
const V3 = THREE.Vector3, TAU = Math.PI * 2;

export function createLocals(c, mobs) {
	const { online, S, game } = c, me = () => c.player();
	const at = () => { const p = me(); return p.car ? p.car.pos : p.pos; };
	const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, side: THREE.DoubleSide });
	// one merged piece on the head and one round the waist, on top of whichever body the person has
	const gear = { army: null, isle: null };
	const parts = {
		army: () => [painted([[new THREE.SphereGeometry(.145, 16, 8, 0, TAU, 0, Math.PI * .55), '#4c5638', [0, .09, 0], [0, 0, 0], [1, .92, 1.12]], [new THREE.CylinderGeometry(.152, .16, .03, 16), '#434c31', [0, .075, 0], [0, 0, 0], [1, 1, 1.12]]]), null],
		isle: () => {
			const leaf = [], skirt = []; for (let k = 0; k < 9; k++) { const a = (k / 8 - .5) * 2.6; leaf.push([new THREE.ConeGeometry(.03, .26 - Math.abs(a) * .04, 4), ['#c8402a', '#e8b83a', '#3a8a5a'][k % 3], [Math.sin(a) * .12, .24 + Math.cos(a) * .03, -.02], [0, 0, -a * .5]]); }
			leaf.push([new THREE.TorusGeometry(.125, .02, 6, 16), '#7a4a26', [0, .12, 0], [Math.PI / 2, 0, 0]], [new THREE.CylinderGeometry(.115, .09, .28, 8, 1, false), '#8a5a30', [0, .02, .055], [0, 0, 0], [1, 1, .75]], [new THREE.BoxGeometry(.05, .02, .02), '#f4ead0', [-.045, .06, .145]], [new THREE.BoxGeometry(.05, .02, .02), '#f4ead0', [.045, .06, .145]], [new THREE.BoxGeometry(.09, .03, .02), '#c8402a', [0, -.05, .135]]);
			for (let k = 0; k < 22; k++) { const a = k / 22 * TAU; skirt.push([new THREE.BoxGeometry(.055, .42, .012), k % 2 ? '#a8a04a' : '#8a8a3a', [Math.sin(a) * .2, -.2, Math.cos(a) * .17], [-Math.cos(a) * .2, a, 0]]); }
			return [painted(leaf), painted(skirt)];
		},
	};
	function dress(n, k) {
		if (n.dressed) { for (const m of n.dressed) m.visible = true; return; }
		const [h, w] = gear[k] ||= parts[k](), u = n.model.userData; n.dressed = [];
		for (const [g, to] of [[h, u.head], [w, u.hips]]) if (g) { const m = new THREE.Mesh(g, cloth); m.castShadow = true; to.add(m); n.dressed.push(m); }
	}
	// players in reach, as positions
	function people() { const out = [], p = me(); if (!p.dead && !game.ride && !game.inside) out.push({ id: online.id, pos: at(), foot: !p.car }); for (const r of online.remotes()) if (!r.s?.d) out.push({ id: r.id, pos: r.pos, foot: !r.car }); return out; }
	const nearest = (n, only) => { let b = null, bd = 1e9; for (const h of people()) { if (only && h.id !== only) continue; const d = Math.hypot(h.pos.x - n.pos.x, h.pos.z - n.pos.z); if (d < bd) { bd = d; b = h; } } return [b, bd]; };
	const turn = (n, a, dt) => { n.yaw += Math.atan2(Math.sin(a - n.yaw), Math.cos(a - n.yaw)) * Math.min(1, dt * 7); };

	// ---------------------------------------------------------------- soldiers: a marching platoon, sentries at the gate, a patrol
	const look = s => ({ skin: c.MD.SKINS[s % 5], hair: '#1a1814', shirt: '#56603e', pants: '#4a5436', shoes: '#17160f' });
	const COLS = 4, box = () => { const A = world.army; return [A.x0 + 156, 74, A.x0 + 306, 186]; };
	const lap = t => { const [a, b, x, z] = box(), W = x - a, H = z - b, L = 2 * (W + H), q = ((t % L) + L) % L; return q < W ? [a + q, b, Math.PI / 2] : q < W + H ? [x, b + q - W, 0] : q < 2 * W + H ? [x - (q - W - H), z, -Math.PI / 2] : [a, z - (q - 2 * W - H), Math.PI]; };
	// guards who walk up and down between two points and look round at each end: [x, z, x, z]
	const beats = () => { const { x0, z0, z1, gate } = world.army, gz = gate[1]; return [[x0 + 150, gz + 20, x0 + 300, gz + 20], [x0 + 160, z1 - 27, x0 + 296, z1 - 27], [x0 + 350, z0 + 58, x0 + 468, z0 + 58], [x0 + 26, gz - 38, x0 + 104, gz - 38], [x0 + 20, z1 - 66, x0 + 104, z1 - 66], [x0 + 330, gz + 30, x0 + 330, z1 - 24]]; };
	const beats2 = () => [[2650, 32, 2980, 32], [3036, 292, 3104, 292], [2616, 218, 2800, 218], [2600, 214, 2600, 90], [3100, 32, 3380, 32], [3086, 146, 3240, 146], [2620, 240, 2790, 240], [2850, 346, 2980, 346]]; // in the extension (warbase.js)
	const army = {
		types: [0, 1, 2, 3].map(() => ({ hp: 130, corpse: 9000, bodies: c.AS.ARMY, twoHand: true, key: s => 'soldier' + s % 5, look })),
		start(g) {
			const A = world.army, [gx, gz] = A.gate, n = c.isMobile || c.lite() ? 8 : 16; g.meta = { t: Math.round(game.time) % 500, foe: 0 };
			for (let k = 0; k < n; k++) mobs.spawn(g, 0, A.x0 + 160, 80 + k, { id: 1 + k }); for (const s of [-1, 1]) mobs.spawn(g, 1, gx - .8, gz + s * 5.6, { id: 30 + s, yaw: -Math.PI / 2 });
			for (let k = 0; k < 3; k++) mobs.spawn(g, 2, A.x0 + 122, 60 + k * 60, { id: 40 + k });
			beats().slice(0, n > 8 ? 6 : 3).forEach((b, k) => mobs.spawn(g, 3, b[0], b[1], { id: 50 + k }));
		},
		onHurt(g, n, dmg, by) { g.meta.foe = by; g.angry = 25; g.sendT = 0; return false; },
		onMsg(g, m) { if (m.t === 'spot' && mobs.mine(g)) army.onHurt(g, null, 0, m.i); }, // somebody sneaking about was seen (raid.js)
		tick(g, dt) { if (!mobs.mine(g)) return; g.meta.t = (g.meta.t || 0) + dt; if (g.meta.foe && (g.angry = (g.angry ?? 25) - dt) <= 0) { g.meta.foe = 0; g.sendT = 0; } },
		think(g, n, dt) {
			const m = n.mob, foe = g.meta.foe; n.run = 0; n.aim = 0;
			if (foe) {
				const [h, d] = nearest(n, foe); if (h && d < 110) {
					if (d > 26 || m.clear === false) { m.st = ST.RUN; n.run = 1; mobs.chase(n, h.pos.x, h.pos.z, 4.6, dt); } else { m.st = ST.AIM; n.k = 0; n.aim = 1; turn(n, Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z), dt); }
					if ((m.chk = (m.chk || 0) - dt) < 0) { m.chk = .7; m.clear = c.raySolids(new V3(n.pos.x, n.pos.y + 1.4, n.pos.z), new V3((h.pos.x - n.pos.x) / d, 0, (h.pos.z - n.pos.z) / d), d) >= d - 1; } return;
				}
			}
			m.st = 0; if (m.lure?.(n, dt)) return; // somebody whistled (sneak.js)
			if (m.type === 1) { const A = world.army, x = A.gate[0] - .8, z = A.gate[1] + (m.id - 30) * 5.6; if (Math.hypot(x - n.pos.x, z - n.pos.z) > .3) mobs.walk(n, x, z, 1.5, dt); else { n.k = 0; turn(n, -Math.PI / 2, dt); } return; }
			if (m.type === 2) { const A = world.army, z = A.z0 + 24 + (Math.sin(g.meta.t * .012 + m.id * 2.1) * .5 + .5) * (A.z1 - A.z0 - 48); mobs.walk(n, A.x0 + 122 + (m.id - 41) * .9, z, 1.4, dt); if (Math.abs(z - n.pos.z) < .3) n.k = .6; return; }
			if (m.type === 3) {
				const b = m.id < 70 ? beats()[m.id - 50] : beats2()[m.id - 70]; if (m.rest > 0) { m.rest -= dt; n.k = 0; n.yaw += Math.sin(m.rest * 1.4) * dt * .9; return; }
				const e = m.back ? 0 : 2; if (mobs.walk(n, b[e], b[e + 1], 1.4, dt) < .4) { m.back = !m.back; m.rest = 3 + Math.random() * 2; } else if ((m.goT = (m.goT || 0) + dt) > 130) { m.goT = 0; m.back = !m.back; } return;
			}
			const k = m.id - 1, row = (k / COLS) | 0, col = k % COLS - (COLS - 1) / 2, [x, z, a] = lap(g.meta.t * 1.35 - row * 1.5), tx = x + Math.cos(a) * col * 1.15, tz = z - Math.sin(a) * col * 1.15, d = Math.hypot(tx - n.pos.x, tz - n.pos.z);
			mobs.walk(n, tx, tz, d > 1.2 ? 3.4 : 1.4, dt); if (d < 1.2) { turn(n, a, dt); n.walkT = g.meta.t * 1.35 * 3.2; } // everyone in step
		},
		local(g, n, dt) {
			dress(n, 'army'); for (const m of n.dressed) m.visible = !n.model.userData.rig; // the real soldiers wear their own cap
			shoot(g, n, dt);
		},
	};
	function shoot(g, n, dt, H) { // H: harder guards (HARD in this file)
		 if (!n.gun) c.npcGun(n); n.gun.visible = !n.dead; const m = n.mob, p = me(); n.aim = m.st & ST.AIM ? 1 : 0;
			if (!n.aim || p.dead || g.meta.foe !== online.id) return;
			const d = at().distanceTo(n.pos); if (d > (H ? H.range : 50) || (m.shootT = (m.shootT ?? .8 + Math.random()) - dt) > 0) return; m.shootT = H ? H.gap * (.7 + Math.random() * .6) : 1 + Math.random() * 1.4; if (H && !m.type) { if (game.time < (g.shotAt || 0)) { m.shootT = .1 + Math.random() * .2; return; } g.shotAt = game.time + HARD.apart; } // not all of them in the same moment
			const from = n.pos.clone().add(new V3(0, 1.4, 0)), to = at().clone().add(new V3((Math.random() - .5) * .8, 1 + Math.random() * .6, (Math.random() - .5) * .8)), dir = to.clone().sub(from).normalize(); if (c.raySolids(from, dir, d) < d - 1) return;
			c.tracer(from, to); c.muzzleFlash(from.clone().addScaledVector(dir, .5), dir); c.sfxShot('rifle', Math.max(.2, 1 - d / 60), 'rifle', false, from);
			if (H) { if (Math.random() < H.hit * (d < 14 ? 1 : d < 30 ? .75 : .5)) { if (p.car) p.car.health = Math.max(0, p.car.health - H.dmg * .5 * (p.car.V.armorK || 1)); c.hurtPlayer(H.dmg * (p.car ? .4 : 1), !p.car, from); } return; }
			if (Math.random() < (d < 12 ? .35 : .2)) { if (p.car) p.car.health = Math.max(5, p.car.health - 3); else c.hurtPlayer(5, true, from); }
	}

	// guards of the extension: the same soldiers, only walking up and down
	const yard = { ...army, start(g) { g.meta = { t: 0, foe: 0 }; beats2().slice(0, c.isMobile || c.lite() ? 4 : 8).forEach((b, k) => { mobs.spawn(g, 3, b[0], b[1], { id: 70 + k }); }); } };

	// ---------------------------------------------------------------- the islanders: dance round the pot until somebody lands
	const CREW = 6, HOME = 37;
	const isle = {
		types: [{ hp: 75, corpse: 9000, tint: 'isle', key: s => 'isle' + s % 5, look: s => ({ skin: c.MD.SKINS[s % 5], hair: '#1a1410', shirt: c.MD.SKINS[s % 5], pants: '#7a6a3a', shoes: c.MD.SKINS[s % 5], longHair: s % 2 === 0 }) }],
		start(g) { const I = world.isle; for (let k = 0; k < CREW; k++) { const a = k / CREW * TAU; mobs.spawn(g, 0, I.x + 1 + Math.cos(a) * 5, I.z + 1 + Math.sin(a) * 5, { id: 1 + k }); } g.meta = {}; },
		think(g, n, dt) {
			const I = world.isle, m = n.mob, [h, d] = nearest(n), on = h && h.foot && h.pos.y < c.groundY(h.pos.x, h.pos.z) + 3 && Math.hypot(h.pos.x - I.x, h.pos.z - I.z) < HOME; n.run = 0;
			if (on && (d < 24 || m.mad > 0)) { m.mad = 6; m.st = ST.RUN; n.run = 1; if (d > 1.15) mobs.walk(n, h.pos.x + Math.sin(m.id * 2) * .5, h.pos.z + Math.cos(m.id * 2) * .5, 4.7 + m.id % 3 * .35, dt); else { n.k = 0; turn(n, Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z), dt); } return; }
			m.mad = (m.mad || 0) - dt; m.st = 0; const a = game.time * .28 + m.id / CREW * TAU, x = I.x + 1 + Math.cos(a) * 4.6, z = I.z + 1 + Math.sin(a) * 4.6; mobs.walk(n, x, z, 2, dt);
		},
		local(g, n, dt) {
			dress(n, 'isle'); const m = n.mob, p = me(); n.punch = Math.max(0, (n.punch || 0) - dt * 2.6);
			if (!(m.st & ST.RUN)) { n.pos.y += Math.abs(Math.sin(game.time * 5 + m.id)) * .16; return; }
			if (p.dead || p.car || game.ride || m.biteT > 0 || p.pos.distanceTo(n.pos) > 1.7) return; m.biteT = 1.5; n.punch = 1; c.sfxThud(.5); c.hurtPlayer(4, false, n.pos);
		},
	};

	// ---------------------------------------------------------------- the hideouts of the continent (america.js): guards who go for anybody they see
	const black = s => ({ skin: c.MD.SKINS[s % 5], hair: '#14110e', shirt: ['#2a2c30', '#4a2a2a', '#3a3a28', '#26303a'][s % 4], pants: '#23252a', shoes: '#0e0f10' }), POST = [[-30, 34], [28, 30], [-14, 22], [12, 20], [-34, 2], [34, 6], [-20, -6], [22, -4], [4, 8], [-6, -2], [40, 40], [-42, 24]];
	// a contract from the broker (america.js) makes them this hard. waves: how many at a time, the boss comes with the last one; more: whoever comes while the safe is being opened
	const gang = pad => { const cx = (pad.x0 + pad.x1) / 2, cz = (pad.z0 + pad.z1) / 2; const kind = {
		types: [{ hp: 120, corpse: 9000, twoHand: true, key: s => 'gang' + s % 4, look: black }, { hp: HARD.boss, pad: 1e6, scale: 1.14, sturdy: 3, corpse: 9000, twoHand: true, key: () => 'gangboss', look: () => ({ ...black(1), shirt: '#6a1414', pants: '#121316' }) }],
		start(g) { g.meta = { foe: 0 }; POST.slice(0, c.isMobile || c.lite() ? 8 : 12).forEach(([x, z], k) => mobs.spawn(g, 0, cx + x, cz + z, { id: 1 + k })); },
		onHurt: army.onHurt, onMsg(g, m) { if (m.t === 'raid' && mobs.mine(g)) raid(g, m.i, !!m.more); else army.onMsg(g, m); },
		tick(g, dt) {
			if (!mobs.mine(g)) return; const M = g.meta;
			if (M.raid) { // a contract is on: wave after wave, and nobody calms down as long as a player is around
				const P = people().filter(h => Math.hypot(h.pos.x - cx, h.pos.z - cz) < 200); g.alone = P.length ? 0 : (g.alone || 0) + dt; if (g.alone > 6) { g.meta = { foe: 0 }; g.sendT = 0; return; }
				if (P.length && !P.some(h => h.id === M.foe)) { M.foe = P[0].id; g.sendT = 0; }
				if (M.w < HARD.waves.length && !standing(g)) { g.rest = (g.rest ?? 4) - dt; if (g.rest <= 0) { g.rest = 4; M.w++; wave(g, HARD.waves[M.w - 1]); if (M.w === HARD.waves.length) wave(g, 1, 1); g.sendT = 0; } }
				return;
			}
			if (M.foe && (g.angry = (g.angry ?? 25) - dt) <= 0) { M.foe = 0; g.sendT = 0; }
		},
		think(g, n, dt) {
			const m = n.mob; n.run = 0; n.aim = 0; const hard = g.meta.raid, [h, d] = nearest(n, g.meta.foe || undefined);
			if (h && d < (hard ? 200 : g.meta.foe ? 95 : 30)) {
				if ((m.chk = (m.chk || 0) - dt) < 0) { m.chk = .6; m.clear = c.raySolids(new V3(n.pos.x, n.pos.y + 1.4, n.pos.z), new V3((h.pos.x - n.pos.x) / d, (h.pos.y - n.pos.y) / d, (h.pos.z - n.pos.z) / d), d) >= d - 1; if (m.clear) { g.meta.foe = h.id; g.angry = 25; } }
				if (g.meta.foe) { if (d > (hard ? 34 : 24) || !m.clear) {
					m.st = ST.RUN; n.run = 1; let x = h.pos.x + Math.sin(m.id * 2.4) * 6, z = h.pos.z + Math.cos(m.id * 2.4) * 6;
					if ((m.goT = (m.goT ?? .8) - dt) <= 0) { if (Math.hypot(n.pos.x - (m.gx ?? 1e9), n.pos.z - (m.gz ?? 1e9)) < 1.2) { m.turn = (Math.random() < .5 ? -1 : 1) * (1.2 + Math.random() * .8); m.goT = 1.6; } else { m.turn = 0; m.goT = .8; } m.gx = n.pos.x; m.gz = n.pos.z; } // stuck on a wall: round it
					if (m.turn) { const a = Math.atan2(x - n.pos.x, z - n.pos.z) + m.turn; x = n.pos.x + Math.sin(a) * 5; z = n.pos.z + Math.cos(a) * 5; } mobs.walk(n, x, z, hard ? 5.2 : 4.4, dt);
				} else { m.st = ST.AIM; n.k = 0; n.aim = 1; turn(n, Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z), dt); } return; }
			}
			m.st = 0; const P = POST[(m.id - 1) % POST.length], x = cx + P[0] + Math.sin(game.time * .13 + m.id) * 7, z = cz + P[1] + Math.cos(game.time * .11 + m.id) * 5; if (Math.hypot(x - n.pos.x, z - n.pos.z) > 1) mobs.walk(n, x, z, 1.4, dt); else n.k = 0;
		},
		local(g, n, dt) { n.dressed = []; const hard = !!g.meta.raid; n.vest = hard && !n.mob.type ? 3 : 0; if (n.vest !== n.mob.vest) { n.mob.vest = n.vest; showVest(n.model, n.vest); } shoot(g, n, dt, hard && (n.mob.type ? HARD.big : HARD.gun)); }, // a vest: only a shot in the head kills at once
	};
	const standing = g => [...g.mobs.values()].filter(n => !n.dead && !(n.mob.st & ST.DEAD)).length;
	function wave(g, n, type = 0) { // they come from wherever no player is looking on from close by
		const few = c.isMobile || c.lite(), far = P => Math.min(99, ...people().map(h => Math.hypot(h.pos.x - cx - P[0], h.pos.z - cz - P[1]))), L = [...POST].sort((a, b) => far(b) - far(a)).slice(0, 7);
		n = type ? 1 : few ? Math.ceil(n * .65) : n; for (let k = 0; k < n; k++) { const P = L[k % L.length], q = mobs.spawn(g, type, cx + P[0] + Math.random() * 3, cz + P[1] + Math.random() * 3, type ? {} : { hp: HARD.hp }); if (!type) q.mob.max = HARD.hp; }
	}
	function raid(g, by, more) {
		const M = g.meta; g.angry = 25; g.alone = 0;
		if (more) { if (M.raid) { M.more = (M.more || 0) + 1; wave(g, HARD.more); } }
		else if (!M.raid || M.w >= HARD.waves.length && !standing(g)) { // those on guard put on their vests, and the first wave fills them up
			g.meta = { foe: by, raid: 1, w: 1 }; g.rest = 4; for (const n of g.mobs.values()) if (!n.dead && !n.mob.type) { n.mob.hp = n.mob.max = HARD.hp; n.hp = HARD.hp; }
			const lack = HARD.waves[0] - standing(g); if (lack > 0) wave(g, lack);
		}
		g.sendT = 0;
	}
	kind.raid = raid; return kind; };
	// ---------------------------------------------------------------- one shady person in every city
	const shady = d => ({
		types: [{ hp: 90, corpse: 9000, key: s => 'shady' + s % 3, look: s => ({ skin: c.MD.SKINS[s % 5], hair: '#14110e', shirt: ['#1e1e24', '#2e2436', '#24302a'][s % 3], pants: '#1c1d20', shoes: '#0e0f10' }) }],
		start(g) { const q = dealerSpot(d); g.meta = {}; mobs.spawn(g, 0, q.x, q.z - .9, { id: 1 }); }, onHurt(g, n) { n.mob.scared = 20; return false; },
		think(g, n, dt) { const m = n.mob, [h, dd] = nearest(n); n.k = 0; if (m.scared > 0 && h) { m.scared -= dt; m.st = ST.RUN; n.run = 1; mobs.walk(n, n.pos.x * 2 - h.pos.x, n.pos.z * 2 - h.pos.z, 5, dt); return; } m.st = 0; const q = dealerSpot(d); if (Math.hypot(q.x - n.pos.x, q.z - .9 - n.pos.z) > .6) mobs.walk(n, q.x, q.z - .9, 1.4, dt); else if (h && dd < 12) turn(n, Math.atan2(h.pos.x - n.pos.x, h.pos.z - n.pos.z), dt); },
	});

	// ---------------------------------------------------------------- open while somebody is near, closed when they leave
	const places = [{ gid: 'army', kind: army, in: 90, out: 150, d: p => { const A = world.army; return Math.hypot(Math.max(A.x0 - p.x, 0, p.x - WARBASE[0]), Math.max(A.z0 - p.z, 0, p.z - A.z1)); } }, { gid: 'isle', kind: isle, in: 150, out: 210, d: p => Math.hypot(p.x - world.isle.x, p.z - world.isle.z) }, { gid: 'yard', kind: yard, in: 90, out: 150, d: p => { const [a, b, x, z] = WARBASE; return Math.hypot(Math.max(a - p.x, 0, p.x - x), Math.max(b - p.z, 0, p.z - z)); } }];
	for (const pad of PADS) if (pad.raid) places.push({ gid: 'hide_' + pad.id, kind: gang(pad), in: 110, out: 190, d: p => Math.hypot(Math.max(pad.x0 - p.x, 0, p.x - pad.x1), Math.max(pad.z0 - p.z, 0, p.z - pad.z1)) });
	for (const d of DEALERS) places.push({ gid: 'shady_' + d.city.id, kind: shady(d), in: 90, out: 130, d: p => { if (places.gone === d.city.id) return 1e9; const q = dealerSpot(d); return Math.hypot(p.x - q.x, p.z - q.z); } });
	let tick = 0, drum = 0, beat = 0, chest = null;
	function update(dt) {
		const p = at();
		if ((tick -= dt) <= 0) { tick = .5; for (const q of places) { const d = q.d(p); if (!q.g && d < q.in) q.g = mobs.open(q.gid, q.kind); else if (q.g && d > q.out) { mobs.close(q.g); q.g = null; } } }
		const I = world.isle, d = Math.hypot(p.x - I.x, p.z - I.z);
		if (!chest && d < 200) { chest = new THREE.Mesh(painted([[new THREE.BoxGeometry(.9, .45, .55), '#6a4426', [0, .22, 0]], [new THREE.CylinderGeometry(.275, .275, .9, 12, 1, false, 0, Math.PI), '#7a5030', [0, .45, 0], [0, 0, Math.PI / 2]], ...[-.32, 0, .32].map(x => [new THREE.BoxGeometry(.07, .74, .58), '#d8b040', [x, .36, 0]]), [new THREE.BoxGeometry(.14, .16, .06), '#f0cc58', [0, .42, .29]]]), cloth); chest.position.set(I.x - 7, c.groundY(I.x - 7, I.z - 11), I.z - 11); chest.castShadow = true; c.scene.add(chest); }
		if (chest) chest.visible = d < 200;
		if (places[1].g && d < 90 && !me().dead && (drum -= dt) <= 0) { drum = [.42, .21, .21, .42][beat++ % 4]; c.sfxDrum?.(Math.max(.03, .16 * (1 - d / 90)), beat % 4 === 1); }
		if (d < 40 && !me().car && !game.ride && Math.hypot(p.x - chest.position.x, p.z - chest.position.z) < 2) {
			const today = new Date().toDateString(); if (S.isleChest === today) return '보물 상자는 비었어요 · 내일 다시 채워집니다';
			if (c.pressed.has('f')) { S.isleChest = today; S.cash += 5000; c.save(); c.toast(`💰 식인종의 보물 +${c.fmt(5000)}`); c.sfx(1320); return ''; } return '<kbd>F</kbd> 보물 상자 열기';
		}
		return '';
	}
	// everybody at the base goes after this player
	function alarm(g) { if (mobs.mine(g)) army.onHurt(g, null, 0, online.id); else mobs.send(g, { t: 'spot' }); }
	const place = id => places.find(q => q.gid === id)?.g;
	return { hideout: id => place('hide_' + id), raidAt(id, more) { const g = place('hide_' + id); if (g) mobs.mine(g) ? g.kind.raid(g, online.id, more) : mobs.send(g, { t: 'raid', more: more ? 1 : 0 }); }, dealerGone(id) { places.gone = id; const q = places.find(q => q.gid === 'shady_' + id); if (q.g) { mobs.close(q.g); q.g = null; } setTimeout(() => { places.gone = null; }, 9e5); }, update, alarm, get army() { return places[0].g; }, get isle() { return places[1].g; } };
}
