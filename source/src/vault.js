// The vault on the ground floor of every bank, of the jeweller and of the brokerages: anybody can drill it or blow it open, without a job from the broker, and walk off with
// what is inside. Cash is the player's at once; gold bars go into a bag (S.gold) and are sold at the hide-out (world.pois.crime).
// buildings.js calls build() while it makes the room and interact() every frame in it; living.js calls update(), main.js blast() and lose().
// What was taken is kept in S.vaults, by the place of the bank's door: { t: when it was opened (real time), c: bricks of cash left, g: bars left }.
// Until REFILL has passed the door stays open with what is left behind it.
import { did } from './daily.js';
import * as THREE from 'three';
import { kit, mat, slab, cyl } from './roomkit.js';

export const CASH = 2500, BAR = 15000, BAG = 40, REFILL = 20 * 60e3; // dollars in a brick of notes and for a bar, bars one can carry, ms
const KIND = { small: { cash: 100, gold: 40, drill: 9, stars: 4 }, big: { cash: 200, gold: 80, drill: 14, stars: 5 }, gem: { cash: 30, gold: 32, drill: 7, stars: 3 }, broker: { cash: 100, gold: 14, drill: 7, stars: 3 } };
// which vault a building has, if any: banks, the jeweller and the brokerages that are wide enough for one
export const vaultOf = b => b.name === '은행' ? b.floors > 9 ? 'big' : 'small' : b.name === '보석상' ? 'gem' : b.name === '증권사' && (b.front < 2 ? b.x1 - b.x0 : b.z1 - b.z0) > 10.4 ? 'broker' : null;
const PER_PILE = { cash: 100, gold: 40 }, TAKE = { cash: .035, gold: .1 }, SUIT = 3, TOUGH = 60, BLAST = 15, SC = 1.4; // seconds for one brick or bar; seconds the flying suit needs for the door; the door in the central bank job, and what one explosion saves there
const R1 = 1.08, R0 = R1 * SC, HY = 1.56, WALL = .5, TOP = 3.7, PI = Math.PI; // the leaf is drawn with radius R1 and enlarged by SC; TOP: ceiling of the vault

const face = (k, w, x, z, ry) => { // a wall of deposit boxes, front towards +z before turning
	const q = kit().add('metal', slab(w, 2.3, .3), 0, 1.15, 0), nx = Math.round(w / .4), ny = 8;
	for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const X = -w / 2 + (i + .5) * w / nx, Y = .17 + j * .28; q.add((i * 3 + j * 5) % 7 ? 'gloss:#a98f58' : 'gloss:#8d7646', slab(w / nx - .03, .25, .02), X, Y, .155).add('black', slab(.03, .05, .012), X + .1, Y, .17); }
	k.put(q, x, 0, z, ry);
};
let brickGeo = null, barGeo = null;
export const brick = () => (brickGeo ||= kit().add('gloss:#7f9f78', slab(.3, .12, .165)).add('gloss:#f1ead6', slab(.07, .123, .168)).add('gloss:#5f7f5c', slab(.302, .012, .167), 0, .03).add('gloss:#5f7f5c', slab(.302, .012, .167), 0, -.03).build().children[0].geometry).clone();
const bar = () => { if (!barGeo) { barGeo = new THREE.BoxGeometry(.27, .075, .115); const P = barGeo.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * .86); P.setZ(i, P.getZ(i) * .72); } barGeo.computeVertexNormals(); } return barGeo.clone(); };

export function createVault(c) {
	const { S, game, toast, fmt } = c, V3 = THREE.Vector3;
	let cur = null, alarm = 0, beep = 0, red = 0;
	const keyOf = b => Math.round(b.door.x) + ',' + Math.round(b.door.z);
	const left = b => { const r = S.vaults?.[keyOf(b)], age = r ? Date.now() - r.t : -1; return r && age >= 0 && age < REFILL ? r : null; };

	// room: x and z around its middle; k: the kit of the room; g: its group; cx: where the middle is in the world
	function build(b, { k, g, w, d, h, cx, solids, taken }) {
		const kind = vaultOf(b), big = kind === 'big', K = KIND[kind], x1 = w / 2, x0 = x1 - Math.min(big ? 9 : 7, w / 2 - 1.15), z1 = d / 2 - 2.5, z0 = z1 - (big ? 6.4 : Math.min(4.6, d - 6.3)), dx = (x0 + x1) / 2, vw = x1 - x0;
		// ---- steel front with a round hole, side and back wall
		const s = new THREE.Shape([[-vw / 2, 0], [vw / 2, 0], [vw / 2, h], [-vw / 2, h]].map(p => new THREE.Vector2(...p))), hole = new THREE.Path(); hole.absarc(0, HY, R0, 0, PI * 2, true); s.holes.push(hole);
		k.add('gloss:#7d868d', new THREE.ExtrudeGeometry(s, { depth: WALL, bevelEnabled: false, curveSegments: 40 }), dx, 0, z0);
		k.add('gloss:#8b9399', slab(.2, h, z1 - z0 - .01), x0 + .1, h / 2, (z0 + z1) / 2 + .005).add('gloss:#8b9399', slab(vw, h, .2), dx, h / 2, z1 - .1);
		k.add('chrome', new THREE.TorusGeometry(R0 + .07, .075, 10, 48), dx, HY, z0); for (let i = 0; i < 20; i++) { const a = i / 20 * PI * 2; if (Math.sin(a) > -.86) k.add('metal', cyl(.032, .032, .05, 8), dx + Math.cos(a) * (R0 + .24), HY + Math.sin(a) * (R0 + .24), z0 - .02, PI / 2); }
		for (const q of [-1, 1]) k.add('gloss:#5d666d', slab(.12, h, .08), dx + q * (vw / 2 - .06), h / 2, z0 - .04); k.add('gloss:#d6a52a', slab(vw, .1, .03), dx, .05, z0 - .015).add('metal', slab(2, .03, WALL + .6), dx, .015, z0 + WALL / 2).add('gold', slab(vw, .12, .06), dx, TOP + .5, z0 - .02).add('gloss:#efe6d3', slab(vw + .06, h - TOP - .55, .05), dx, (h + TOP + .55) / 2, z0 - .02).add('gloss:#c9cdd0', slab(vw - .3, .1, z1 - z0 - WALL), dx + .1, TOP + .05, (z0 + z1 + WALL) / 2);
		face(k, vw - .5, dx, z1 - .36, PI); face(k, z1 - z0 - WALL - .75, x1 - .16, (z0 + WALL + z1 - .5) / 2, -PI / 2);
		for (const q of [-1, 1]) k.add('panel', slab(vw * .7, .03, .16), dx, TOP - .02, (z0 + z1) / 2 + .1 + q * .9);
		const solid = (a, e, f, i, hh, kind = 'building') => { const q = { x0: cx + a, z0: e, x1: cx + f, z1: i, h: hh, kind }; solids.push(q); return q; };
		solid(x0, z0, dx - 1.1, z0 + WALL, 9); solid(dx + 1.1, z0, x1, z0 + WALL, 9); solid(x0, z0, x0 + .2, z1, 9); solid(x0, z1 - .52, x1, z1, 9); solid(x1 - .32, z0, x1, z1, 9);
		taken.push([x0 - .1, z0 - .1, x1, z1 + .1], [.8, z0 - 3, dx + 1.7, z0]);

		// ---- what is in it
		const rec = left(b), have = { cash: rec ? rec.c : K.cash, gold: rec ? rec.g : K.gold }, piles = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), one = new V3(1, 1, 1);
		const pile = (kind, x, z, turn) => {
			const N = PER_PILE[kind], n = Math.min(N, have[kind]); have[kind] -= n; const mesh = new THREE.InstancedMesh(kind === 'cash' ? brick() : bar(), kind === 'cash' ? mat.gloss() : mat.gold(), N), top = kind === 'cash' ? .13 : .82;
			for (let i = 0; i < N; i++) { // bottom layer first, so the top goes first; a little crooked
				const wob = Math.sin(i * 12.9) * .05, l = kind === 'cash' ? i / 20 | 0 : i / 10 | 0, j = kind === 'cash' ? i % 20 : i % 10, cross = kind === 'gold' && l % 2;
				const a = kind === 'cash' ? ((j % 5) - 2) * .315 : cross ? (j - 4.5) * .135 : ((j % 5) - 2) * .285, e = kind === 'cash' ? ((j / 5 | 0) - 1.5) * .185 : cross ? 0 : ((j / 5 | 0) - .5) * .13;
				M.compose(new V3(turn ? e : a, top + (kind === 'cash' ? .062 + l * .124 : .04 + l * .078), turn ? -a : e), Q.setFromEuler(E.set(0, (turn ? PI / 2 : 0) + (cross ? PI / 2 : 0) + wob, 0)), one); mesh.setMatrixAt(i, M);
			}
			mesh.position.set(cx + x, 0, z); mesh.count = n; mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh);
			const hw = kind === 'cash' ? .85 : .75, hd = kind === 'cash' ? .45 : .28;
			const q = kit(); if (kind === 'cash') { for (const s of [-1, 0, 1]) q.add('wood', slab(1.7, .08, .14), 0, .04, s * .36); for (let i = 0; i < 6; i++) q.add('wood', slab(.2, .04, .9), -.75 + i * .3, .1, 0); }
			else { q.add('black', slab(1.5, .04, .52), 0, .8, 0).add('gloss:#5a1620', slab(1.46, .01, .48), 0, .822, 0).add('metal', slab(1.4, .03, .46), 0, .3, 0); for (const X of [-.7, .7]) for (const Z of [-.22, .22]) q.add('metal', slab(.05, .8, .05), X, .4, Z); }
			k.put(q, x, 0, z, turn ? PI / 2 : 0); const [HW, HD] = turn ? [hd, hw] : [hw, hd]; solid(x - HW, z - HD, x + HW, z + HD, .8, 'prop'); piles.push({ kind, mesh, n, x: cx + x, z, hw: HW, hd: HD });
		};
		const inX = x1 - .95; pile('cash', x0 + 1.2, z1 - 1.1); if (big) pile('cash', x0 + 1.2, z1 - 2.6); pile('gold', inX, z1 - (big ? 1.5 : 1.55), true); if (big) pile('gold', inX, z1 - 3.3, true);

		// ---- the door: a steel plug on a hinge at its right, seen from outside; its wheel turns before it opens
		const door = new THREE.Group(), leaf = kit(), wheel = new THREE.Group(), wk = kit();
		leaf.add('metal', cyl(R1 - .01, R1 - .01, .16, 48), 0, 0, -.02, PI / 2).add('gloss:#99a2a8', cyl(R1 - .1, R1 - .1, .3, 48), 0, 0, .06, PI / 2).add('chrome', new THREE.TorusGeometry(R1 - .08, .035, 8, 48), 0, 0, -.1).add('gloss:#5d666d', new THREE.TorusGeometry(.62, .02, 8, 40), 0, 0, -.1).add('gold', cyl(.1, .1, .05, 24), -.45, .42, -.12, PI / 2).add('black', cyl(.07, .07, .02, 20), -.45, .42, -.15, PI / 2);
		for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2; leaf.add('chrome', cyl(.045, .045, .3, 10), Math.cos(a) * .92, Math.sin(a) * .92, .16, 0, 0, a + PI / 2).add('metal', cyl(.03, .03, .03, 8), Math.cos(a) * .8, Math.sin(a) * .8, -.105, PI / 2); }
		for (const y of [-.5, .5]) leaf.add('gloss:#5d666d', slab(.42, .2, .16), R1 - .06, y, -.12).add('chrome', cyl(.07, .07, .34, 14), R1 + .1, y, -.1);
		wk.add('chrome', new THREE.TorusGeometry(.32, .028, 10, 36)).add('chrome', cyl(.09, .09, .12, 18), 0, 0, .03, PI / 2); for (let i = 0; i < 5; i++) { const a = i / 5 * PI * 2; wk.add('chrome', cyl(.018, .018, .34, 8), Math.cos(a) * .17, Math.sin(a) * .17, 0, 0, 0, a + PI / 2).add('black', cyl(.03, .03, .1, 10), Math.cos(a) * .32, Math.sin(a) * .32, -.05, PI / 2); }
		wheel.add(wk.build()); wheel.position.set(0, 0, -.22); const lb = leaf.build(); lb.add(wheel); lb.scale.setScalar(SC); lb.position.x = -R0 - .14; door.add(lb); door.position.set(cx + dx + R0 + .14, HY, z0 + .02); g.add(door);

		cur = { b, K, big, lo: x0, piles, door, wheel, g, x: cx + dx, z: z0, st: rec ? 'open' : 'shut', t: 0, ang: rec ? 1.75 : 0, got: 0, rig: null, acc: 0, solids, plug: rec ? null : solid(dx - 1.12, z0 - .16, dx + 1.12, z0 + WALL, 9) };
		door.rotation.y = -cur.ang; return cur;
	}
	const tough = () => !!game.heist?.big && game.heist.bank === cur.b; // the central bank job: a far stronger door
	const need = () => tough() ? c.suitOn?.() ? TOUGH / 3 : TOUGH : c.suitOn?.() ? SUIT : cur.K.drill;
	function ring() { // the alarm goes off: stars, and whoever is in the bank puts his hands up
		if (alarm) return; alarm = 1; beep = 0; c.addWanted(Math.max(0, (tough() ? 5 : cur.K.stars) - game.wanted)); toast('🚨 경보가 울렸어요 · 경찰이 오고 있어요'); c.robbed?.(cur.b);
	}
	function start() {
		const why = c.robWhy?.(); if (why) { toast(why); return; }
		ring(); cur.st = 'drill'; cur.t = 0; cur.need = need(); if (c.suitOn?.()) return;
		const r = cur.rig = new THREE.Group(), q = kit().add('gloss:#e6ab1e', slab(.24, .24, .34), 0, 0, -.42).add('black', cyl(.07, .09, .16, 14), 0, 0, -.18, PI / 2).add('black', slab(.06, .2, .1), 0, -.2, -.5).add('screen', slab(.12, .08, .01), 0, .06, -.595); // drill, held by three legs
		for (const a of [.5, PI - .5, -PI / 2]) q.add('metal', cyl(.018, .018, .5, 8), Math.cos(a) * .2, Math.sin(a) * .2, -.2, PI / 2 - Math.sin(a) * .5, 0, Math.cos(a) * .5).add('black', cyl(.05, .05, .02, 12), Math.cos(a) * .3, Math.sin(a) * .3, .03, PI / 2);
		cur.bit = kit().add('chrome', cyl(.03, .012, .2, 6), 0, 0, 0, -PI / 2).build(); r.add(q.build(), cur.bit); r.scale.setScalar(1.25); r.position.set(cur.x - .7, HY - .1, cur.z - .26); cur.g.add(r);
	}
	function open(blown) {
		if (cur.rig) { cur.g.remove(cur.rig); cur.rig.traverse(o => o.geometry?.dispose()); cur.rig = null; }
		const i = cur.solids.indexOf(cur.plug); if (i >= 0) cur.solids.splice(i, 1); cur.plug = null;
		cur.st = 'open'; cur.blown = blown; (S.vaults ||= {})[keyOf(cur.b)] = { t: Date.now(), c: cur.K.cash, g: cur.K.gold }; for (const k in S.vaults) if (!(Date.now() - S.vaults[k].t < REFILL)) delete S.vaults[k];
		c.thud(1); c.tone(90, .5, 'sawtooth', .08); toast('💰 금고가 열렸어요 · 돈과 금괴 앞에 서면 저절로 담겨요'); c.save(); c.opened?.(cur.b);
	}
	function openFor(b) { // a crew mate opened it: it is open here as well, with a share of its own
		if (cur && cur.b === b && game.inside) { if (cur.st !== 'open') open(true); return; } if (left(b)) return;
		const K = KIND[vaultOf(b)]; if (!K) return; (S.vaults ||= {})[keyOf(b)] = { t: Date.now(), c: K.cash, g: K.gold };
	}
	const refill = b => { if (S.vaults) delete S.vaults[keyOf(b)]; }; // for a job: there is always something in it
	// an explosion anywhere: one close to the door blows it open
	function blast(p, r, power) {
		if (!cur || !game.inside || cur.st === 'open' || power < 60 || Math.hypot(p.x - cur.x, p.z - cur.z) > Math.min(3.5, r * .6) || c.robWhy?.()) return;
		if (tough()) { if (cur.st === 'shut') start(); if (cur.st !== 'drill') return; cur.t += BLAST; if (cur.t < cur.need) { toast(`💥 금고 문이 흔들려요 · ${Math.ceil(cur.need - cur.t)}초 남았어요`); return; } }
		ring(); open(true); for (let i = 0; i < 5; i++) c.boom.smoke(new V3(cur.x + (Math.random() - .5) * 1.6, .6 + Math.random() * 1.4, cur.z - .3), 0x6a665f, 1.6, 3);
	}
	function take(dt, p) {
		let near = null, bd = 1.05; for (const q of cur.piles) if (q.n > 0) { const e = Math.hypot(Math.max(0, Math.abs(p.pos.x - q.x) - q.hw), Math.max(0, Math.abs(p.pos.z - q.z) - q.hd)); if (e < bd && !(q.kind === 'gold' && (S.gold || 0) >= BAG)) { bd = e; near = q; } else if (e < 1.05) cur.full = game.time; }
		if (!near) { cur.acc = 0; return ''; }
		const why = c.robWhy?.(); if (why) return why; ring(); // also for whoever comes back for the rest
		const rec = (S.vaults ||= {})[keyOf(cur.b)] ||= { t: Date.now(), c: cur.K.cash, g: cur.K.gold }; cur.acc += dt; let n = 0;
		while (cur.acc > TAKE[near.kind] && near.n > 0) {
			cur.acc -= TAKE[near.kind]; if (near.kind === 'gold' && (S.gold || 0) >= BAG) break; near.n--; n++;
			if (near.kind === 'cash') { S.cash += CASH; did('vault', CASH); cur.got += CASH; rec.c = Math.max(0, rec.c - 1); } else { S.gold = (S.gold || 0) + 1; rec.g = Math.max(0, rec.g - 1); }
		}
		near.mesh.count = near.n; if (n && (cur.tick = (cur.tick || 0) + 1) % (near.kind === 'gold' ? 1 : 3) === 0) near.kind === 'gold' ? c.tone(1500 + Math.random() * 500, .07, 'triangle', .05) : c.tone(320 + Math.random() * 120, .03, 'triangle', .04);
		return near.kind === 'cash' ? `💵 현금 담는 중 · +${fmt(cur.got)}` : `🟨 금괴 담는 중 · ${S.gold}/${BAG}개`;
	}
	// every frame in the bank: what the prompt says
	function interact(dt, p, F, room) {
		if (!cur || p.dead) return '';
		if (alarm) for (const e of room.people) e.handsUp = 1;
		if (cur.st === 'drill') {
			cur.t += dt; const at = new V3(cur.x - .7, HY - .1, cur.z - .14);
			if (cur.rig) { cur.bit.rotation.z += dt * 40; cur.rig.position.x = cur.x - .7 + Math.sin(game.time * 90) * .004; }
			if (Math.random() < dt * 26) c.boom.spark(at, new V3((Math.random() - .5) * 3, Math.random() * 2.5, -1 - Math.random() * 3), 0xffc070);
			if (Math.random() < dt * 2.5) c.boom.smoke(at.clone(), 0x8a857c, .35, 1.2);
			if ((cur.hum = (cur.hum || 0) - dt) <= 0) { cur.hum = .12; c.tone(150 + Math.random() * 25 + cur.t * 4, .14, 'sawtooth', .025); }
			if (cur.t >= cur.need) open(false); else return `금고 뚫는 중 ${Math.floor(cur.t / cur.need * 100)}%`;
		}
		if (cur.st === 'open') {
			if (cur.ang < 1.75) { const fast = cur.blown ? 5 : 1.1; cur.wheel.rotation.z += dt * 5; cur.ang = Math.min(1.75, cur.ang + dt * fast); cur.door.rotation.y = -cur.ang; if (cur.ang >= 1.75) c.thud(.6); }
			const t = take(dt, p); if (t) return t;
			if (cur.full > game.time - .2) return `가방이 가득 찼어요 · 금괴 ${BAG}개`;
			return '';
		}
		if (Math.hypot(p.pos.x - cur.x, p.pos.z - cur.z + 1) < 2 && p.pos.z < cur.z + .1) { if (F) { start(); return ''; } return `<kbd>F</kbd> 금고 뚫기 · ${need()}초`; }
		return '';
	}
	function sell() {
		const n = S.gold, pay = n * BAR; S.gold = 0; S.cash += pay; did('gold', n); toast(`🟨 금괴 ${n}개를 팔았어요 · +${fmt(pay)}`); c.tone(880, .15, 'sine', .12); c.tone(1320, .25, 'sine', .1);
		const q = c.hideout(); if (S.waypoint && Math.hypot(S.waypoint.x - q.x, S.waypoint.z - q.z) < 3) c.setWaypoint(null); c.save();
	}
	// every frame, indoors and out
	function update(dt) {
		const z = game.inside;
		if (z) {
			const on = !!(cur && alarm && z.of === cur.b); if (!on) return;
			if (alarm < 45) { alarm += dt; if ((beep -= dt) <= 0) { beep = .5; red ^= 1; c.tone(red ? 980 : 740, .24, 'square', .03); } }
			z.light.color = 0xff2a20; z.light.i = red && alarm < 45 ? 22 : .01; return;
		}
		if (alarm) { // out in the street: the first cars are already on their way
			alarm = 0; game.dispatchAt = Math.min(game.dispatchAt || 0, game.time); game.lastCop = 0;
			if (S.gold) { const q = c.hideout(); c.setWaypoint(null); c.setWaypoint(q.x, q.z); toast(`🟨 금괴 ${S.gold}개 · 지도에 표시한 아지트에 가면 ${fmt(S.gold * BAR)}에 팔려요`); }
		}
		const p = c.player(), q = S.gold && !p.dead && c.hideout(); if (q) { const at = p.car ? p.car.pos : p.pos; if (Math.hypot(at.x - q.x, at.z - q.z) < (p.car ? 6 : 3.2)) sell(); }
	}
	function lose() { if (S.gold) { toast(`금괴 ${S.gold}개를 잃었어요`); S.gold = 0; } }
	function hud() {
		if (game.inside && cur && game.inside.of === cur.b) return cur.st === 'open' ? `<b>금고 털이</b>현금과 금괴를 담고 달아나세요 · 금괴 ${S.gold || 0}/${BAG}개` : `<b>${game.inside.name}</b>오른쪽 금고를 드릴이나 폭탄으로 열면 돈과 금괴를 훔칠 수 있어요.`;
		return !game.inside && S.gold ? `<b>금괴 ${S.gold}개</b>아지트에 가져가면 ${fmt(S.gold * BAR)}에 팔려요. 쓰러지거나 체포되면 모두 잃어요.` : '';
	}
	return { build, interact, update, refill, openFor, blast, lose, hud, close() { cur = null; }, get now() { return cur; }, get alarm() { return alarm; } };
}
