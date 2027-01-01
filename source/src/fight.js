// Underground fight club: a caged ring, a betting desk and six opponents that unlock one after another.
import { did } from './daily.js';
import * as THREE from 'three';
import * as T from './tex.js';
import * as MD from './models.js';
import * as AS from './assets.js';
import * as LOD from './perf.js';
import { kit, mat, wallMesh, CX } from './home.js';

const V3 = THREE.Vector3;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));
const W = 20, D = 18, H = 5.2, RING = 4.6, RZ0 = 1.5; // ring centre is RZ0 in front of the room's middle

// hp, damage, wind = seconds of warning before a punch lands, rest = pause between attacks, block = chance to guard
export const FIGHTERS = [
	{ name: '동네 싸움꾼 봉구', odds: 1.4, max: 500, hp: 120, dmg: 8, wind: 0.62, rest: 1.25, block: 0.1, speed: 1.9, look: { shirt: '#a54948', pants: '#414e60', skin: MD.SKINS[1] } },
	{ name: '부두꾼 마루', odds: 1.5, max: 1000, hp: 150, dmg: 10, wind: 0.55, rest: 1.05, block: 0.2, speed: 2, look: { shirt: '#637b47', pants: '#514c46', skin: MD.SKINS[2], short: true } },
	{ name: '전직 복서 태풍', odds: 1.6, max: 2000, hp: 175, dmg: 12, wind: 0.46, rest: 0.85, block: 0.34, speed: 2.5, look: { shirt: '#e9e6df', pants: '#a02020', skin: MD.SKINS[0], short: true } },
	{ name: '레슬러 곰탱이', odds: 1.8, max: 4000, hp: 270, dmg: 17, wind: 0.6, rest: 0.95, block: 0.24, speed: 1.9, big: 1.12, look: { shirt: '#283542', pants: '#1b1b1b', skin: MD.SKINS[1], short: true } },
	{ name: '행동대장 칼바람', odds: 2, max: 7000, hp: 230, dmg: 19, wind: 0.36, rest: 0.65, block: 0.4, speed: 2.9, look: { shirt: '#1b1715', pants: '#252c39', skin: MD.SKINS[3], jacket: '#1b1715' } },
	{ name: '무패 챔피언 철권', odds: 2.2, max: 12000, hp: 300, dmg: 25, wind: 0.31, rest: 0.5, block: 0.46, speed: 3.1, big: 1.06, look: { shirt: '#d8b25c', pants: '#1b1b1b', skin: MD.SKINS[4], short: true } },
];
const BETS = [100, 500, 1000, 2000, 4000, 7000, 12000];

export function createFight(ctx) {
	const { S, game, toast, fmt, save, pressed, mouse, scene } = ctx;
	S.fight ||= { best: 0, w: 0, l: 0 };
	let room = null, f = null, hud = null, bet = 500, armed = false;
	const ringC = () => new V3(CX, 0, RZ0);

	// spectators: a few people baked into plain meshes and instanced, so 44 of them cost 6 draw calls
	const crowdGeo = [];
	function bakeCrowd() {
		if (crowdGeo.length || !LOD.enabled()) return;
		for (let i = 0; i < 6; i++) {
			const h = MD.makeHuman({ skin: MD.SKINS[i % 5], hair: MD.HAIRS[(i * 3) % 5], shirt: MD.SHIRTS[i], pants: MD.PANTS[i % 5], longHair: i % 3 === 1, hat: i === 4 ? 'cap' : null });
			MD.poseHuman(h, { t: i, k: 0 }); const u = h.userData;
			if (i % 2) { u.shL.rotation.set(-2.7, 0, .25); u.shR.rotation.set(-2.5, 0, -.3); u.elL.rotation.x = -.4; u.elR.rotation.x = -.7; } else { u.shL.rotation.set(-.9, 0, -.35); u.shR.rotation.set(-.9, 0, .35); u.elL.rotation.x = u.elR.rotation.x = -1.4; }
			LOD.showHuman(h, 'far'); h.updateMatrixWorld(true); const m = u.farMesh; if (!m) continue;
			const g = m.geometry.clone(), P = g.attributes.position, N = g.attributes.normal, J = g.attributes.skinIndex, v = new V3(), nm = m.skeleton.bones.map(b => new THREE.Matrix3().getNormalMatrix(b.matrixWorld));
			for (let k = 0; k < P.count; k++) { const j = J.getX(k); v.fromBufferAttribute(P, k).applyMatrix4(m.skeleton.bones[j].matrixWorld); P.setXYZ(k, v.x, v.y, v.z); v.fromBufferAttribute(N, k).applyMatrix3(nm[j]).normalize(); N.setXYZ(k, v.x, v.y, v.z); }
			g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight'); g.computeBoundingSphere(); crowdGeo.push(g);
		}
	}
	function enter(back) {
		const g = new THREE.Group(), pl = T.plaster(), br = T.brick();
		const wall = new THREE.MeshStandardMaterial({ color: 0x8a7468, map: br.map, normalMap: br.normalMap, roughness: .95 }), conc = new THREE.MeshStandardMaterial({ color: 0x6a6a6c, map: pl.map, normalMap: pl.normalMap, roughness: .85 });
		const canvasM = new THREE.MeshStandardMaterial({ color: 0xb9b2a2, roughness: .95, normalMap: T.fabric().normalMap });
		const plane = (w, d, m, y, rot, rep) => { const q = new THREE.PlaneGeometry(w, d).rotateX(rot), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / rep, uv.getY(i) * d / rep); const o = new THREE.Mesh(q, m); o.position.set(CX, y, 0); o.receiveShadow = true; g.add(o); };
		plane(W, D, conc, 0, -Math.PI / 2, 3); plane(W, D, conc, H, Math.PI / 2, 4);
		for (const [l, x, z, r] of [[W, 0, D / 2, 0], [W, 0, -D / 2, Math.PI], [D, W / 2, 0, Math.PI / 2], [D, -W / 2, 0, -Math.PI / 2]]) { const m = wallMesh(l, H, [], wall); m.position.set(CX + x, 0, z); m.rotation.y = r; g.add(m); }
		// ring: canvas floor, padded posts, chain-link fence
		const floor = new THREE.Mesh(new THREE.CylinderGeometry(RING, RING + .1, .1, 8), canvasM); floor.position.set(CX, .0, RZ0); floor.rotation.y = Math.PI / 8; floor.receiveShadow = true; g.add(floor);
		const c = document.createElement('canvas'); c.width = c.height = 64; const q = c.getContext('2d'); q.strokeStyle = '#c9ced2'; q.lineWidth = 4; for (const s of [0, 1]) { q.beginPath(); q.moveTo(s ? 64 : 0, 0); q.lineTo(s ? 0 : 64, 64); q.stroke(); }
		const link = new THREE.CanvasTexture(c); link.wrapS = link.wrapT = THREE.RepeatWrapping; link.repeat.set(26, 13);
		const fence = new THREE.MeshStandardMaterial({ map: link, alphaTest: .4, transparent: false, side: THREE.DoubleSide, metalness: .6, roughness: .5 }), side = 2 * RING * Math.sin(Math.PI / 8), ap = RING * Math.cos(Math.PI / 8);
		const k = kit(), panels = [];
		for (let i = 0; i < 8; i++) {
			const a = i / 8 * Math.PI * 2, x = Math.sin(a) * ap, z = Math.cos(a) * ap + RZ0, p = new THREE.Mesh(new THREE.PlaneGeometry(side, 1.9), fence); p.position.set(CX + x, 1, z); p.rotation.y = a; g.add(p); const rail = new THREE.Mesh(new THREE.BoxGeometry(side, .09, .09), mat.red()); rail.position.y = .96; p.add(rail); panels.push([p, Math.sin(a), Math.cos(a)]);
			const b = a + Math.PI / 8; k.add('black', new THREE.CylinderGeometry(.07, .07, 2.1, 10), Math.sin(b) * RING, 1.05, Math.cos(b) * RING + RZ0).add(i % 2 ? 'red' : 'blue', new THREE.CylinderGeometry(.1, .1, 1.2, 10), Math.sin(b) * RING, .9, Math.cos(b) * RING + RZ0);
		}
		// betting desk, lamps, pipes, barrels, exit
		k.add('dark', new THREE.BoxGeometry(2.6, 1.05, .7), -5.4, .52, -6.4).add('black', new THREE.BoxGeometry(2.7, .06, .8), -5.4, 1.08, -6.4).add('green', new THREE.BoxGeometry(.3, .07, .16), -5.8, 1.14, -6.3).add('green', new THREE.BoxGeometry(.3, .07, .16), -5.45, 1.14, -6.4).add('screen', new THREE.BoxGeometry(.5, .32, .03), -4.7, 1.32, -6.5);
		for (const [x, z] of [[8.8, -7.6], [8.1, -7.9], [-8.9, 7.8]]) k.add('red', new THREE.CylinderGeometry(.32, .32, .95, 18), x, .48, z);
		for (const x of [-6, 6]) k.add('metal', new THREE.CylinderGeometry(.09, .09, D, 10), x, H - .35, 0, Math.PI / 2);
		k.add('black', new THREE.CylinderGeometry(.55, .7, .35, 20, 1, true), 0, H - .8, RZ0).add('lamp', new THREE.CylinderGeometry(.5, .5, .04, 20), 0, H - .92, RZ0).add('black', new THREE.CylinderGeometry(.02, .02, .7, 6), 0, H - .35, RZ0);
		k.add('metal', new THREE.BoxGeometry(1.3, 2.3, .08), 4, 1.15, -D / 2 + .04).add('gold', new THREE.BoxGeometry(.05, .3, .07), 3.55, 1.1, -D / 2 + .1);
		const fx = k.build(); fx.position.x = CX; g.add(fx);
		const sign = (t, x, y, z, w, bg, fg) => { const tx = T.signTexture(t, bg, fg), m = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 4), new THREE.MeshStandardMaterial({ map: tx, emissiveMap: tx, emissive: 0xffffff, emissiveIntensity: 1.1 })); m.position.set(CX + x, y, z); g.add(m); };
		sign('응애 격투장', 0, 4.1, -D / 2 + .03, 4.4, '#160b0b', '#ff4a3a'); sign('베팅', -5.4, 2.5, -D / 2 + .03, 1.7, '#101410', '#ffd23a'); sign('출구', 4, 2.62, -D / 2 + .03, 1, '#0b1a10', '#5dff9a');
		const cone = new THREE.Mesh(new THREE.CylinderGeometry(.5, RING * .95, H - 1, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe9c0, transparent: true, opacity: .035, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true })); cone.position.set(CX, (H - 1) / 2 + .1, RZ0); g.add(cone);
		// crowd around three sides
		bakeCrowd(); const crowd = [], cm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .8 }), spots = [];
		for (let r = 0; r < 2; r++) for (let i = 0; i < 24; i++) { const a = -2.15 + 4.3 * (i + r * .5) / 24; const R = RING + 1.05 + r * .95; spots.push([Math.sin(a) * R, Math.cos(a) * R + RZ0, a + Math.PI]); }
		crowdGeo.forEach((geo, i) => { const list = spots.filter((_, n) => (n * 7 + (n >> 3)) % crowdGeo.length === i), im = new THREE.InstancedMesh(geo, cm, list.length); im.frustumCulled = false; im.userData.shared = true; g.add(im); crowd.push({ im, list }); });
		const solids = [[-W / 2 - 1, -D / 2 - 1, W / 2 + 1, -D / 2], [-W / 2 - 1, D / 2, W / 2 + 1, D / 2 + 1], [-W / 2 - 1, -D / 2, -W / 2, D / 2], [W / 2, -D / 2, W / 2 + 1, D / 2]].map(([x0, z0, x1, z1]) => ({ x0: CX + x0, z0, x1: CX + x1, z1, h: 9 }));
		solids.push({ x0: CX - 6.8, x1: CX - 4, z0: -6.8, z1: -6, h: 1.1 });
		room = { group: g, crowd, panels, own: [wall, conc, canvasM, fence, cm], excite: .3 };
		ctx.openZone({ kind: 'fight', name: '지하 격투장', back, group: g, solids, h: H, spawn: new V3(CX + 4, 0, -D / 2 + 1.6), yaw: -.35, light: { y: H - 1, z: RZ0, i: 150, color: 0xffdcae, dist: 34 }, env: .2, hemi: .28, sun: false });
		if (!S.fightTip) { S.fightTip = 1; toast('🥊 왼쪽 베팅 책상에서 상대를 고르세요'); }
	}
	function dispose() { if (!room) return; endFight(false); room.group.traverse(o => { if (o.geometry && !o.userData.shared) o.geometry.dispose(); }); for (const c of room.crowd) c.im.dispose(); for (const m of room.own) { m.map?.isCanvasTexture && m.alphaTest && m.map.dispose(); m.dispose(); } room = null; }

	const outRing = () => { const p = ctx.player(), c = ringC(), dx = p.pos.x - c.x, dz = p.pos.z - c.z, d = Math.hypot(dx, dz) || 1; if (d < RING + .35) { p.pos.x = c.x + dx / d * (RING + .35); p.pos.z = c.z + dz / d * (RING + .35); } };
	// ------------------------------------------------ the match
	const meleeOwned = () => { const p = ctx.player().weapon; if (MD.WEAPONS[p].base === 'melee') return p; const i = MD.WEAPONS.findIndex((w, i) => w.base === 'melee' && S.weapons[i]); return i; };
	function start(i) {
		const F = FIGHTERS[i], p = ctx.player(), stake = Math.min(bet, F.max); if (S.cash < stake) { toast('판돈이 부족해요'); return; }
		S.cash -= stake; save(); ctx.closeShop();
		const c = ringC(), e = new ctx.Human(F.look, c.x, c.z + 2.4); e.pos.y = .05; e.yaw = Math.PI; e.model.scale.setScalar(F.big || 1);
		const w = armed ? meleeOwned() : -1, prev = p.weapon; p.weapon = Math.max(0, w);
		if (w > 0) { const t = ['bat', 'pipe', 'machete', 'bat', 'katana', 'axe'][i], gun = AS.registerGun(MD.makeGun(t), t); gun.position.set(0, -.08, .02); gun.rotation.set(Math.PI / 2, 0, 0); e.model.userData.handR.add(gun); }
		p.pos.set(c.x, .05, c.z - 2.4); p.vel.set(0, 0, 0); p.yaw = p.camYaw = 0; p.camPitch = -.1; mouse.right = false; ctx.snap(); document.body.classList.add('fighting');
		f = game.fight = { i, F, e, stake, armed: w > 0, prev, view: S.view, hp: 100, ehp: F.hp, st: 100, t: 3.2, phase: 'count', ai: 'move', at: 1, side: 1, seed: 11 + i * 9, combo: 0, comboT: 0, drop: 0, poise: 0, msg: '', msgT: 0 };
		S.view = 'third'; ctx.tone(520, .3, 'triangle', .1);
	}
	function endFight(won) {
		if (!f) return; const g = f, p = ctx.player(); f = game.fight = null; game.faceYaw = null; AS.wantAvatar(g.e.model, false); scene.remove(g.e.model);
		p.weapon = g.prev; p.guard = 0; mouse.right = false; if (hud) hud.hidden = true; document.body.classList.remove('fighting'); S.view = g.view; ctx.touchLabels(null); p.dead = false; p.fall = 0; p.model.rotation.x = 0;
		if (g.phase === 'over') { outRing(); p.pos.set(CX - 3, 0, -5.6); p.yaw = p.camYaw = 0; ctx.snap(); }
		else if (won === false && g.phase !== 'over') S.fight.l++;
	}
	const say = (m, t = 1) => { f.msg = m; f.msgT = t; };
	function hitFx(at, big) { ctx.thud(big ? .9 : .55); ctx.blood(at, big ? 5 : 2); room.excite = Math.min(1, room.excite + (big ? .5 : .2)); if (big) game.shake = Math.max(game.shake || 0, .35); }
	function playerHit() { // the player's punch connects
		const p = ctx.player(), e = f.e, d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z), w = MD.WEAPONS[p.weapon], reach = f.armed ? 2.1 : 1.65;
		if (d > reach) return;
		const heavy = f.combo % 3 === 0, base = f.armed ? 9 + w.dmg * .12 : 8, counter = f.ai === 'wind';
		let dm = base * (1 + ctx.skill('strength') * .6) * ctx.body.power() * ctx.buffM('dmg') * (heavy ? 1.6 : 1) * (counter ? 1.5 : 1);
		if (!counter && f.ai !== 'stun' && Math.random() < f.F.block) { f.ai = 'block'; f.at = .45; ctx.thud(.25); say('막혔어요', .5); f.ehp -= dm * .15; ctx.tone(140, .06, 'square', .05); return; }
		f.ehp -= dm; ctx.skillUp('strength', .15); hitFx(e.pos.clone().add(new V3(0, 1.45, 0)), heavy || counter); game.hitMark = .15;
		if ((counter || heavy) && f.poise <= 0) { f.ai = 'stun'; f.at = counter ? .9 : .5; f.poise = 3.2; } // a stagger can't be chained
		if (counter) say('카운터!', .8); else if (heavy) say('강타!', .6);
		e.pos.x += Math.sin(p.yaw) * (heavy ? .35 : .12); e.pos.z += Math.cos(p.yaw) * (heavy ? .35 : .12);
	}
	function enemyHit() {
		const p = ctx.player(), e = f.e, d = Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z); if (d > (f.armed ? 2.15 : 1.75)) { say('피했어요!', .5); return; }
		let dm = f.F.dmg * (.85 + Math.random() * .3) * (f.armed ? 1.3 : 1) * ctx.buffM('tough');
		if (p.guard > .5) { dm *= .18; f.st -= 14; ctx.thud(.3); say('막았어요!', .5); f.rest = .9; } else { game.hurt = Math.min(1, (game.hurt || 0) + .45); hitFx(p.pos.clone().add(new V3(0, 1.45, 0)), dm > 12); p.vel.x += Math.sin(e.yaw) * 3; p.vel.z += Math.cos(e.yaw) * 3; f.combo = 0; navigator.vibrate?.(40); }
		f.hp -= dm;
	}
	function update(dt) { // after the player has moved, before the camera
		const p = ctx.player(), e = f.e, F = f.F, c = ringC(), dx = p.pos.x - e.pos.x, dz = p.pos.z - e.pos.z, d = Math.hypot(dx, dz) || .01;
		f.msgT -= dt; f.t -= dt; f.drop -= dt; f.poise -= dt;
		game.faceYaw = Math.atan2(-dx, -dz);
		if (performance.now() - mouse.lastMove > 500) p.camYaw += wrapA(game.faceYaw + .16 - p.camYaw) * Math.min(1, dt * 4); // keeps the opponent in view
		const live = f.phase === 'live';
		if (f.phase === 'count') { const n = Math.ceil(f.t); if (n !== f.n && n > 0) { f.n = n; ctx.tone(440, .12, 'square', .07); } if (f.t <= 0) { f.phase = 'live'; say('시작!', .8); ctx.tone(880, .5, 'triangle', .12); room.excite = 1; } p.vel.x = p.vel.z = 0; p.pos.x = c.x; p.pos.z = c.z - 2.4; }
		// player: punch on the trigger, guard on aim
		f.st = Math.min(100, f.st + dt * (p.guard > .5 ? 12 : 26)); f.comboT -= dt; if (f.comboT < 0) f.combo = 0;
		if (live && mouse.clicked && p.fireT <= 0) {
			const w = f.armed ? MD.WEAPONS[p.weapon] : MD.WEAPONS[0];
			if (f.st < 9) say('숨이 차요', .5); else { p.fireT = f.armed ? w.rate * .9 : .34; f.st -= f.armed ? 14 : 9; f.combo++; f.comboT = 1.1; f.drop = .3; if (!f.armed && f.combo % 2 === 0) p.punchL = 1; else p.punch = 1; f.land = .11; if (!ctx.swing(f.armed && w.blade)) ctx.tone(160, .05, 'triangle', .07); }
		}
		if (f.land > 0 && (f.land -= dt) <= 0 && live) playerHit();
		p.guard = lerp(p.guard || 0, live && mouse.right && f.drop <= 0 && f.st > 3 ? 1 : f.phase === 'over' ? 0 : .35, 1 - Math.exp(-16 * dt)); p.punchL = Math.max(0, (p.punchL || 0) - dt * 2.5);
		// opponent
		e.punch = Math.max(0, e.punch - dt * 2.6); e.punchL = Math.max(0, (e.punchL || 0) - dt * 2.6); f.at -= dt; let mv = 0, st = 0;
		const want = Math.atan2(dx, dz); e.yaw += wrapA(want - e.yaw) * Math.min(1, dt * (f.ai === 'stun' ? 1 : 9));
		if (live) {
			if (f.ai === 'move') { const R = f.armed ? 1.6 : 1.25; mv = d > R ? F.speed : d < R * .75 ? -F.speed * .7 : 0; st = d < 2.6 ? .7 * f.side : 0; if (Math.random() < dt * .7) f.side *= -1; if (f.at <= 0 && d < R + .3) { f.ai = 'wind'; f.at = F.wind; f.left = !f.armed && Math.random() < .45; } }
			else if (f.ai === 'wind') { mv = d > 1.3 ? F.speed * .8 : 0; if (f.at <= 0) { f.ai = 'strike'; f.at = .2; if (f.left) e.punchL = 1; else e.punch = 1; f.eland = .1; } }
			else if (f.ai === 'strike') { if (f.eland > 0 && (f.eland -= dt) <= 0) enemyHit(); if (f.at <= 0) { f.ai = 'move'; f.at = F.rest * (.6 + Math.random() * .7) + (f.rest || 0); f.rest = 0; if (Math.random() < .3 && F.odds >= 2) f.at = .12; } }
			else if (f.at <= 0) { f.ai = 'move'; f.at = .35 + Math.random() * F.rest * .5; }
		}
		e.vel.x = lerp(e.vel.x, Math.sin(e.yaw) * mv + Math.cos(e.yaw) * st, 1 - Math.exp(-9 * dt)); e.vel.z = lerp(e.vel.z, Math.cos(e.yaw) * mv - Math.sin(e.yaw) * st, 1 - Math.exp(-9 * dt));
		if (f.phase !== 'over') { e.pos.x += e.vel.x * dt; e.pos.z += e.vel.z * dt; }
		if (d < .8 && f.phase !== 'over') { const k = (.8 - d) / 2 / d; e.pos.x -= dx * k; e.pos.z -= dz * k; p.pos.x += dx * k; p.pos.z += dz * k; }
		for (const o of [p, e]) { const x = o.pos.x - c.x, z = o.pos.z - c.z, r = Math.hypot(x, z), R = RING * .9 - .3; if (r > R) { o.pos.x = c.x + x / r * R; o.pos.z = c.z + z / r * R; } if (o === e || o.pos.y < .05) o.pos.y = .05; }
		const sp = Math.hypot(e.vel.x, e.vel.z); e.k = lerp(e.k, Math.min(1, sp / 2.2), 1 - Math.exp(-10 * dt)); e.walkT += dt * sp * 2.9; e.onGround = true;
		e.guard = f.ai === 'block' ? 1 : f.ai === 'wind' ? .05 : f.ai === 'stun' || e.dead ? 0 : .5; e.lean = f.ai === 'wind' ? -.22 : f.ai === 'stun' ? -.3 : e.punch + e.punchL > 0 ? .2 : 0;
		if (e.dead) e.deadT += dt; if (p.dead) p.deadT += dt;
		e.pose(); if (ctx.real()) AS.wantAvatar(e.model, true, f.seed); p.pose({ twoHand: false });
		// result
		if (live && (f.hp <= 0 || f.ehp <= 0)) {
			const won = f.ehp <= 0; f.phase = 'over'; f.t = 3.4; f.won = won; room.excite = 1; const l = won ? e : p; l.dead = true; l.deadT = 0; l.fallDir = 1; p.vel.set(0, 0, 0); game.shake = .6; ctx.thud(1);
			if (won) { const pay = Math.round(f.stake * F.odds), first = f.i + 1 > S.fight.best; S.cash += pay; did('fight'); S.fight.w++; S.fight.best = Math.max(S.fight.best, f.i + 1); ctx.skillUp('strength', 1); say(`KO 승리! +${fmt(pay)}`, 9); [523, 659, 784, 1047].forEach((q, i) => setTimeout(() => ctx.tone(q, .22, 'triangle', .12), i * 120)); if (first) toast(FIGHTERS[f.i + 1] ? `🥊 다음 상대 등장: ${FIGHTERS[f.i + 1].name}` : '🏆 격투장 챔피언이 됐어요!'); }
			else { S.fight.l++; say(`KO 패배 · -${fmt(f.stake)}`, 9); ctx.tone(160, .7, 'sawtooth', .1); }
			save();
		}
		if (f.phase === 'over' && f.t <= 0) { endFight(); return; }
		drawHud();
	}
	function drawHud() {
		if (!hud) { hud = document.createElement('div'); hud.id = 'fightHud'; hud.innerHTML = '<div class="fRow"><div class="fSide"><b>나</b><div class="fBar g" id="fMe"><i></i></div><div class="fBar s" id="fSt"><i></i></div></div><strong id="fVs">VS</strong><div class="fSide r"><b id="fName"></b><div class="fBar" id="fEn"><i></i></div><small id="fBet"></small></div></div><div id="fMsg"></div>'; document.body.append(hud); }
		hud.hidden = false; const q = s => hud.querySelector(s); q('#fMe i').style.width = clamp(f.hp, 0, 100) + '%'; q('#fSt i').style.width = f.st + '%'; q('#fEn i').style.width = clamp(f.ehp / f.F.hp * 100, 0, 100) + '%'; q('#fName').textContent = f.F.name; q('#fBet').textContent = `판돈 ${fmt(f.stake)} · ${f.F.odds}배`;
		q('#fMsg').textContent = f.phase === 'count' ? Math.max(1, Math.ceil(f.t)) : f.msgT > 0 ? f.msg : f.ai === 'wind' ? '⚠️' : '';
		ctx.touchLabels({ fire: '펀치', aim: '가드' });
	}
	const m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), up = new V3(0, 1, 0), one = new V3(1, 1, 1), ps = new V3();
	function interact(dt) {
		const p = ctx.player(); room.excite = Math.max(f ? .3 : .12, room.excite - dt * .35);
		for (const { im, list } of room.crowd) { list.forEach(([x, z, a], i) => { const h = Math.sin(game.time * (4 + (i * 37 % 5) * .5) + i * 2.1 + x) * .5 + .5; ps.set(CX + x, h * h * .22 * room.excite, z); qt.setFromAxisAngle(up, a + Math.sin(game.time * .7 + i) * .12); im.setMatrixAt(i, m4.compose(ps, qt, one)); }); im.instanceMatrix.needsUpdate = true; }
		for (const [m, nx, nz] of room.panels) m.visible = !f || nx * (ctx.camera.position.x - CX) + nz * (ctx.camera.position.z - RZ0) < RING * .9; // never look through the fence at the match
		if (f) { update(dt); return f && f.phase === 'live' && f.i === 0 && !S.fight.w ? (ctx.isTouch ? '펀치 버튼으로 때리고, 가드 버튼으로 막아요 · ⚠️가 뜨면 막거나 물러서세요' : '<kbd>좌클릭</kbd> 펀치 · <kbd>우클릭</kbd> 가드 · ⚠️가 뜨면 막거나 물러서세요') : ''; }
		outRing();
		if (Math.hypot(p.pos.x - CX - 4, p.pos.z + D / 2) < 1.5) { if (pressed.has('f')) { ctx.leave(); return ''; } return '<kbd>F</kbd> 밖으로 나가기'; }
		if (Math.hypot(clamp(p.pos.x, CX - 6.8, CX - 4) - p.pos.x, clamp(p.pos.z, -6.8, -6) - p.pos.z) < 1.3) { if (pressed.has('f')) ctx.openShop('fightdesk'); return '<kbd>F</kbd> 베팅 책상 · 상대 고르기'; }
		return '';
	}
	function shop(kind, list) {
		if (kind !== 'fightdesk') return false;
		if (bet > S.cash) bet = [...BETS].reverse().find(b => b <= S.cash) || BETS[0];
		ctx.title('🥊 응애 격투장', `전적 ${S.fight.w}승 ${S.fight.l}패. 먼저 판돈과 규칙을 정하고 상대를 고르세요. 이기면 판돈에 배당을 곱해서 받아요. 져도 병원에는 안 가요.`);
		const mw = meleeOwned();
		ctx.item(list, '#ecd79b', `판돈 ${fmt(bet)}`, '눌러서 바꾸기', null, true, () => { bet = BETS[(BETS.indexOf(bet) + 1) % BETS.length]; if (bet > S.cash) bet = BETS[0]; ctx.reopen('fightdesk'); }, '변경');
		ctx.item(list, '#9aa0a6', armed && mw > 0 ? `근접무기 경기 · ${MD.WEAPONS[mw].name}` : '맨손 경기', mw > 0 ? '눌러서 바꾸기 · 근접무기 경기는 서로 더 아파요' : '근접무기를 사면 무기 경기도 할 수 있어요', null, mw > 0, () => { armed = !armed; ctx.reopen('fightdesk'); }, mw > 0 ? '변경' : '');
		ctx.head(list, '상대 선택');
		FIGHTERS.forEach((F, i) => { const open = i <= S.fight.best, st = Math.min(bet, F.max); ctx.item(list, F.look.shirt, open ? F.name + (i < S.fight.best ? ' ✓' : '') : '🔒 ???', open ? `체력 ${F.hp} · 공격 ${F.dmg} · 판돈 최대 ${fmt(F.max)}` : '앞 상대를 이기면 열려요', null, open && S.cash >= st, () => start(i), open ? `${fmt(st)} → ${fmt(Math.round(st * F.odds))}` : ''); });
		return true;
	}
	return { enter, interact, shop, dispose, start, get cur() { return f; }, get room() { return room; } };
}
