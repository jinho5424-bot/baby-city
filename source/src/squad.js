// Fighters: gang members, robbers and police officers. They look for cover, take turns shooting, go round the side,
// fall back when hurt, call friends and search the last place they saw you. How hard they hit is unchanged from before.
import * as SE from './seoulland.js';
import * as THREE from 'three';
import { cops } from './cops.js';
import { showVest } from './armor.js';
const V3 = THREE.Vector3;

export function createSquad(A) {
	const { c, rand, clamp, wrapA } = A, { game, npcs, cars } = c;
	// what a group knows together: where the player was last seen, who shoots now
	const boards = new Map();
	const board = id => { let b = boards.get(id); if (!b) boards.set(id, b = { id, x: 0, z: 0, t: -99, shooters: new Set(), n: 0, bear: 0 }); return b; };
	const groupOf = n => n.cop ? n.cop.army ? 'army' : 'cop' : n.coopGang ? 'coop' : n.gang || 'solo';
	const F = () => game.force || cops(game.wanted, c.isMobile); // how strong the police are now (cops.js)
	const maxShoot = b => b.id === 'cop' ? F().guns : b.id === 'army' ? (c.isMobile ? 5 : 10) : 3;
	let searches = 0;

	// ---------------------------------------------------------------- cover
	// does the box [x0..x1, z0..z1] cut the line from a to b? (seen from above)
	function cuts(s, ax, az, bx, bz) {
		let t0 = 0, t1 = 1; const dx = bx - ax, dz = bz - az;
		for (const [o, d, lo, hi] of [[ax, dx, s.x0, s.x1], [az, dz, s.z0, s.z1]]) {
			if (Math.abs(d) < 1e-6) { if (o < lo || o > hi) return false; continue; }
			let a = (lo - o) / d, b = (hi - o) / d; if (a > b) [a, b] = [b, a];
			t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return false;
		}
		return true;
	}
	const inside = (s, x, z, m = .3) => x > s.x0 - m && x < s.x1 + m && z > s.z0 - m && z < s.z1 + m;
	// want: { min, max } distance to the threat, side: bearing to prefer (flanking)
	function findCover(n, tx, tz, want = {}) {
		if (searches >= 2) return null; searches++; // at most two searches per frame in the whole city
		const boxes = [], R = want.reach || 17, all = A.solidsNear(n.pos.x, n.pos.z, R).filter(s => !s.hall || !s.slab && s.parts[0].y0 < n.pos.y + .7 && s.parts[0].y1 > n.pos.y + .75).map(s => s.hall ? { x0: s.x0, x1: s.x1, z0: s.z0, z1: s.z1, h: s.parts[0].y1 - n.pos.y } : s); // indoors: only what stands on this floor
		for (const s of all) {
			const w = s.x1 - s.x0, d = s.z1 - s.z0;
			if (s.h < .75 || Math.max(w, d) < .7) continue;
			const dx = Math.max(s.x0 - n.pos.x, 0, n.pos.x - s.x1), dz = Math.max(s.z0 - n.pos.z, 0, n.pos.z - s.z1);
			if (dx * dx + dz * dz < R * R) boxes.push(s);
		}
		for (const k of cars) {
			if (Math.abs(k.pos.x - n.pos.x) > R || Math.abs(k.pos.z - n.pos.z) > R || Math.hypot(k.vel.x, k.vel.y) > .8 || k === c.player().car || k.V.bike || k.burn > 0) continue;
			const f = Math.abs(Math.sin(k.a)), g = Math.abs(Math.cos(k.a)), hx = (k.V.W * g + k.V.L * f) / 2, hz = (k.V.W * f + k.V.L * g) / 2;
			boxes.push({ x0: k.pos.x - hx, x1: k.pos.x + hx, z0: k.pos.z - hz, z1: k.pos.z + hz, h: 1.1, car: k });
		}
		let best = null; const list = [];
		for (const s of boxes) {
			const low = s.h < 1.5, m = .55, mx = (s.x0 + s.x1) / 2, mz = (s.z0 + s.z1) / 2;
			// corners of tall things (to lean out), the middle of low ones (to stand up behind)
			const pts = low ? [[mx, s.z0 - m], [mx, s.z1 + m], [s.x0 - m, mz], [s.x1 + m, mz]]
				: [[s.x0 + .5, s.z0 - m], [s.x1 - .5, s.z0 - m], [s.x0 + .5, s.z1 + m], [s.x1 - .5, s.z1 + m], [s.x0 - m, s.z0 + .5], [s.x0 - m, s.z1 - .5], [s.x1 + m, s.z0 + .5], [s.x1 + m, s.z1 - .5]];
			for (const [x, z] of pts) {
				const go = Math.hypot(x - n.pos.x, z - n.pos.z), d = Math.hypot(x - tx, z - tz);
				if (go > R || d < (want.min ?? 7) || d > (want.max ?? 34) || !cuts(s, x, z, tx, tz) || want.not && Math.hypot(want.not.x - x, want.not.z - z) < 3) continue;
				let score = go + Math.abs(d - (want.like ?? 15)) * .5 + (low ? -1 : 0);
				if (want.side !== undefined) score += Math.abs(Math.abs(wrapA(Math.atan2(x - tx, z - tz) - want.side)) - 1.4) * 7;
				list.push({ s, x, z, low, score });
			}
		}
		list.sort((a, b) => a.score - b.score);
		for (const p of list.slice(0, 14)) {
			if (all.some(q => q !== p.s && q.h > .4 && inside(q, p.x, p.z))) continue;
			if (npcs.some(o => o !== n && !o.dead && o.squad?.cover && Math.hypot(o.squad.cover.x - p.x, o.squad.cover.z - p.z) < 1.3)) continue; // taken
			if (p.low) { p.px = p.x; p.pz = p.z; best = p; break; }
			// lean out along the wall towards the nearer corner
			const { s } = p, alongX = p.z < s.z0 || p.z > s.z1;
			if (alongX) { p.px = p.x < (s.x0 + s.x1) / 2 ? s.x0 - .55 : s.x1 + .55; p.pz = p.z; } else { p.pz = p.z < (s.z0 + s.z1) / 2 ? s.z0 - .55 : s.z1 + .55; p.px = p.x; }
			if (cuts(s, p.px, p.pz, tx, tz) || all.some(q => q !== s && q.h > .4 && inside(q, p.px, p.pz))) continue;
			best = p; break;
		}
		return best;
	}

	// ---------------------------------------------------------------- shooting
	function shoot(n, P, d) {
		if (c.peace?.() || n.safe) return;
		const p = c.player(), t = A.target(), from = n.pos.clone().setY(n.pos.y + (n.crouch > .5 ? 1.05 : 1.4)), hit = rand() < P.hit(d);
		const tgt = new V3(t.x + (rand() - .5) * .8, t.y + 1 + rand() * .6, t.z + (rand() - .5) * .8), dir = tgt.clone().sub(from).normalize();
		n.shot = true; // the body plays the recoil
		c.tracer(from, tgt); c.muzzleFlash(from.clone().addScaledVector(dir, .5), dir); c.sfxShot(P.snd || 'pistol', clamp(1 - d / 60, .2, 1), P.snd || 'pistol', false, from);
		if (hit) { if (p.car) { p.car.health = Math.max(0, p.car.health - 3); } c.hurtPlayer(P.dmg() * (p.car ? .5 : 1), !p.car, n.pos); }
	}
	const GANG = { hit: d => d < 12 ? .45 : .25, dmg: () => 6 + rand() * 4, gap: () => 1.1 + rand() * 1.2, range: 45 };
	const COP = { hit: d => F().hit * (d < 14 ? 1 : d < 28 ? .8 : .6), dmg: () => F().dmg, gap: () => F().wait + rand(), range: 55 };

	const SOLDIER = { hit: d => d < 16 ? .5 : d < 32 ? .38 : .26, dmg: () => 10 * hard * c.armyForce(), gap: () => .5 + rand() * .6, range: 72, snd: 'rifle' }; let hard = 1;

	function drop(n) { const f = n.squad; if (f) board(f.g).shooters.delete(n); n.squad = null; A.relax(n); n.run = 0; if (n.gun) n.gun.visible = false; }

	// one fighter, every frame. false: gives up and goes back to normal life
	function brawl(n, dt, P, mayFire) {
		const p = c.player(), t = A.target(), dx = t.x - n.pos.x, dz = t.z - n.pos.z, d = Math.hypot(dx, dz), g = groupOf(n), b = board(g);
		const f = n.squad ||= { st: 'think', t: rand() * .3, g, losT: 0, sees: false, gap: .6 + rand(), cover: null, bold: rand() };
		if (p.dead || d > 75) { drop(n); return false; }
		c.npcGun(n);
		// eyes
		if ((f.losT -= dt) <= 0) {
			f.losT = .22 + rand() * .12;
			f.sees = d < (game.low ? 30 : 55) && !(n.cop && game.masked) && !game.hiding && !game.inside && A.sees(n.pos.x, n.pos.y + 1.5, n.pos.z, t.x, t.y + (c.low?.() ? .55 : 1.2), t.z);
			if (f.sees) { b.x = t.x; b.z = t.z; b.t = game.time; }
		}
		if (c.peace?.()) { // at a school nobody shoots: officers run up and catch him
			b.shooters.delete(n); if (n.gun) n.gun.visible = false; if (!n.cop) { drop(n); return false; }
			f.st = 'think'; f.t = .1; n.aim = 0; n.crouch = 0; n.run = 1; if (d > 1.1) A.go(n, t.x, t.z, 5.4, dt); else { n.k = 0; n.run = 0; A.face(n, t.x, t.z, dt); } return true;
		}
		const known = game.time - b.t;
		if (b.t < 0 || known > 60) { const o = n.cop && game.trail || t; b.x = o.x; b.z = o.z; b.t = game.time - 2; } // starts the hunt with a rough idea
		const lookYaw = Math.atan2(b.x - n.pos.x, b.z - n.pos.z);
		if (known > 3.5 && f.st !== 'search' && f.st !== 'move') { f.st = 'search'; f.t = 13; f.spot = null; if (rand() < .4) A.say(n, n.cop ? rand() < .4 ? 'swear' : 'cop_lost' : 'taunt'); }
		if (n.legHits && f.st === 'think') f.slow = .4;
		const run = 4.3 * (f.slow || 1);
		// badly hurt: fall back once and shout for help
		if (n.hp < (n.vest ? 60 : 40) && !f.fell && f.sees) {
			f.fell = true; const k = findCover(n, b.x, b.z, { min: d + 2, max: d + 26, like: d + 12, reach: 22 });
			if (k) { f.cover = k; f.st = 'move'; f.t = 7; b.shooters.delete(n); }
			if (n.gang) { let k = 0; A.near(n.pos.x, n.pos.z, 45, o => { if (o.gang === n.gang && !(o.hostile > 0) && k < 3) { o.hostile = 25; k++; } }); }
			A.say(n, n.cop && rand() < .5 ? 'cop_cover' : 'swear');
		}
		f.t -= dt;
		switch (f.st) {
			case 'think': {
				n.k = 0; n.run = 0; n.aim = 1; A.face(n, b.x, b.z, dt);
				if (f.t > 0) break;
				// one of three goes round the side while the others keep the player busy
				const flank = b.n >= 2 && f.bold > .62 && b.shooters.size > 0;
				f.cover = findCover(n, b.x, b.z, flank ? { side: b.bear, reach: 24, like: 12 } : { like: f.push ? Math.max(8, d - 6) : n.cop ? 16 : 13, not: f.push && f.last });
				f.push = false; f.last = f.cover;
				if (f.cover) { f.st = 'move'; f.t = 8; if (n.cop && rand() < .5) A.say(n, rand() < .4 ? 'swear' : 'cop_cover'); }
				else { f.st = 'open'; f.t = 2 + rand() * 1.5; f.dir = rand() < .5 ? -1 : 1; }
				break;
			}
			case 'move': {
				n.aim = 0; n.crouch = 0; n.run = 1;
				const k = f.cover; if (!k) { f.st = 'think'; f.t = .2; break; }
				if (k.s.car && Math.hypot(k.s.car.vel.x, k.s.car.vel.y) > 2) { f.cover = null; f.st = 'think'; f.t = .1; break; } // the cover drove off
				if (A.go(n, k.x, k.z, run, dt) < .3) { f.st = 'hide'; f.t = .5 + rand() * .9; }
				else if (f.t <= 0) { f.cover = null; f.st = 'open'; f.t = 2; f.dir = 1; }
				break;
			}
			case 'hide': {
				const k = f.cover; n.k = 0; n.run = 0; n.aim = 0; n.crouch = k.low ? 1 : .35;
				n.yaw += wrapA(lookYaw - n.yaw) * Math.min(1, dt * 8);
				if (Math.hypot(n.pos.x - k.x, n.pos.z - k.z) > .35) { A.step(n, k.x, k.z, 2.4, dt, lookYaw); }
				if (f.t > 0) break;
				// does it still hide me? the player may have walked round
				if (!cuts(k.s, k.x, k.z, b.x, b.z) || d < 4.5 || d > 38 || k.s.car && Math.hypot(k.s.car.vel.x, k.s.car.vel.y) > 1) { f.cover = null; f.st = 'think'; f.t = 0; break; }
				if (mayFire && b.shooters.size < maxShoot(b)) { b.shooters.add(n); f.st = 'peek'; f.t = 3.2; f.shots = 1 + (rand() * 3 | 0); f.gap = .45 + rand() * .3; if (rand() < .25) A.say(n, n.cop ? 'swear' : 'taunt'); }
				else f.t = .3 + rand() * .3;
				break;
			}
			case 'peek': {
				const k = f.cover; n.crouch = 0; n.aim = 1; n.run = 0; n.k = 0;
				if (Math.hypot(n.pos.x - k.px, n.pos.z - k.pz) > .12) A.step(n, k.px, k.pz, 2.6, dt, lookYaw); else A.face(n, b.x, b.z, dt);
				if ((f.gap -= dt) <= 0) { f.gap = P.gap(); if (f.sees && d < P.range) { shoot(n, P, d); f.shots--; } }
				if (f.t <= 0 || f.shots <= 0 || n.hitT > game.time - .1) { b.shooters.delete(n); f.st = 'hide'; f.t = .7 + rand() * 1.4; if (rand() < .16) { f.push = true; f.cover = null; // move up to the next cover
					 f.st = 'think'; f.t = .1; } }
				break;
			}
			case 'open': { // nothing to hide behind: keep moving sideways while firing
				n.crouch = 0; n.aim = 1; n.run = 0;
				const a = lookYaw + f.dir * (d < 7 ? 2.4 : d > 22 ? .5 : 1.5);
				A.step(n, n.pos.x + Math.sin(a) * 2, n.pos.z + Math.cos(a) * 2, 1.7 * (f.slow || 1), dt, lookYaw);
				if (mayFire && f.sees && d < P.range && (b.shooters.has(n) || b.shooters.size < maxShoot(b))) { b.shooters.add(n); if ((f.gap -= dt) <= 0) { f.gap = P.gap(); shoot(n, P, d); } }
				if (f.t <= 0) { b.shooters.delete(n); f.st = 'think'; f.t = 0; }
				break;
			}
			case 'search': { // spread out round the last place anyone saw the player
				n.crouch = 0; n.aim = .6; n.run = 0;
				if (f.sees || known < 1) { f.st = 'think'; f.t = 0; break; }
				if (!f.spot) { const a = rand() * 6.28, r = f.t > 9 ? 2 : 5 + rand() * 9; f.spot = [b.x + Math.cos(a) * r, b.z + Math.sin(a) * r]; f.spotT = 5; }
				if (A.go(n, f.spot[0], f.spot[1], f.t > 9 ? 3 : 1.9, dt) < 1.2 || (f.spotT -= dt) <= 0) f.spot = null;
				if (f.t <= 0) { drop(n); return false; }
				break;
			}
		}
		if (f.st !== 'peek' && f.st !== 'open') b.shooters.delete(n);
		return true;
	}
	function fight(n, dt) {
		if (!(n.squad && game.time - board(n.squad.g).t < 4)) n.hostile -= dt; // as long as someone sees the player nobody goes home
		if (brawl(n, dt, GANG, true)) return true;
		n.hostile = 0; return false;
	}

	// ================================================================ police officers on foot
	// Two officers sit in every police car. When the player is on foot nearby they get out, work as a group, and drive on when the player does.
	const spare = [], CAP = c.isMobile ? 6 : 12;
	let out = 0;
	const officer = (car, i) => {
		const n = spare.pop() || c.newHuman({ skin: c.MD.SKINS[(rand() * 5) | 0], hair: c.MD.HAIRS[0], shirt: '#1c2a44', pants: '#1a1d24', shoes: '#101114', hat: 'cap', hatColor: '#141f38' });
		const s = i ? -1 : 1, fx = Math.sin(car.a), fz = Math.cos(car.a);
		Object.assign(n, { dead: false, deadT: 0, fall: 0, fallDir: 1, down: false, legHits: 0, armHurt: false, armed: true, hostile: 0, flee: 0, gang: null, coopGang: null, off: false, k: 0, run: 0, hp: 100, horiz: false, dir: 1, line: 0, speed: 1.1, avSeed: (rand() * 997) | 0, near: true });
		n.hp = F().health; n.vest = F().vest; A.reset(n); n.cop = { car, seat: i, mode: 'on' }; n.yaw = car.a;
		n.pos.set(car.pos.x + fz * s * (car.V.W / 2 + .5), 0, car.pos.z - fx * s * (car.V.W / 2 + .5)); n.collide(.34); SE.level.y = car.pos.y + 1; n.pos.y = c.groundY(n.pos.x, n.pos.z);
		if (!npcs.includes(n)) { npcs.push(n); c.scene.add(n.model); }
		n.model.visible = true; n.model.rotation.x = 0; return n;
	};
	function recycle(n) {
		if (n.squad) board(n.squad.g).shooters.delete(n);
		const i = npcs.indexOf(n); if (i >= 0) npcs.splice(i, 1);
		n.model.visible = false; c.scene.remove(n.model); if (n.gun) n.gun.visible = false;
		const army = n.cop?.army; if (n.cop) { const k = n.cop.car; if (k?.crew) k.crew = k.crew.filter(o => o !== n); if (n.cop.chute) n.cop.chute.removeFromParent(); } n.cop = null; n.vest = 0; A.reset(n); (army ? men : spare).push(n);
	}
	// ---------------------------------------------------------------- paratroopers (army.js): they come down round the player and fight like the police, only harder
	const men = [];
	function troops(max, k) { // one more, if there are fewer than max
		hard = k; const p = c.player(); if (p.dead || game.inside || npcs.reduce((a, n) => a + (n.cop?.army && !n.dead && !n.down ? 1 : 0), 0) >= max || npcs.reduce((a, n) => a + (n.cop?.army ? 1 : 0), 0) >= max + 6) return;
		const t = game.trail || A.target(); let x = 0, z = 0, ok = false;
		for (let i = 0; i < 8 && !ok; i++) { const a = rand() * 6.28, r = 18 + rand() * 32; x = t.x + Math.cos(a) * r; z = t.z + Math.sin(a) * r; ok = c.walkable(x, z) && !A.solidsNear(x, z, 1).some(s => inside(s, x, z, .6)); } if (!ok) return;
		const n = men.pop() || c.newHuman({ skin: c.MD.SKINS[(rand() * 5) | 0], hair: '#1a1814', shirt: '#56603e', pants: '#4a5436', shoes: '#17160f', hat: 'cap', hatColor: '#4c5638' });
		Object.assign(n, { dead: false, deadT: 0, fall: 0, fallDir: 1, down: false, legHits: 0, armHurt: false, armed: true, hostile: 1, flee: 0, gang: null, coopGang: null, off: false, k: 0, run: 0, hp: 320 * k, vest: 3, horiz: false, dir: 1, line: 0, speed: 1.1, avSeed: (rand() * 997) | 0, near: true, gunType: 'rifle' });
		A.reset(n); n.cop = { army: true, team: c.AS.ARMY, car: null, mode: 'on', air: true, chute: c.makeChute() }; n.yaw = rand() * 6.28; n.pos.set(x, c.groundY(x, z) + 42 + rand() * 16, z);
		if (!npcs.includes(n)) { npcs.push(n); c.scene.add(n.model); } n.model.visible = true; n.model.rotation.x = 0; n.cop.chute.scale.setScalar(.8); c.scene.add(n.cop.chute);
	}
	function soldier(n, dt) {
		const o = n.cop, t = A.target(), dP = Math.hypot(t.x - n.pos.x, t.z - n.pos.z), p = c.player(), dc = Math.hypot(n.pos.x - c.camera.position.x, n.pos.z - c.camera.position.z);
		if (o.air) { // on the way down
			n.k = 0; n.run = 0; n.aim = .6; n.pos.y -= 9 * dt; n.pos.x += Math.sin(game.time * .8 + n.avSeed) * .5 * dt; n.yaw += wrapA(Math.atan2(t.x - n.pos.x, t.z - n.pos.z) - n.yaw) * Math.min(1, dt * 2); const y = c.groundY(n.pos.x, n.pos.z);
			o.chute.position.copy(n.pos); o.chute.rotation.z = Math.sin(game.time * 1.3 + n.avSeed) * .12; if (n.pos.y <= y) { n.pos.y = y; o.air = false; o.chute.removeFromParent(); o.chute = null; n.collide(.34); } return;
		}
		showVest(n.model, dc < 45 ? 3 : 0);
		if (game.wanted < 6 || dP > 190) { n.hostile = 0; if (n.squad) drop(n); A.relax(n); n.run = 1; if (dc > 55) { o.leave = true; return; } A.go(n, n.pos.x + (n.pos.x - t.x), n.pos.z + (n.pos.z - t.z), 4, dt); return; }
		n.hostile = 1; if (n.armHurt) { n.armHurt = false; n.armed = true; } // one hand is enough
		if (c.standoff(n, dt, A, dP)) return;
		if (p.dead) { A.relax(n); n.k = 0; return; }
		if (dP > 60) { if (n.squad) drop(n); n.run = 1; n.aim = 0; A.go(n, t.x, t.z, 5.4, dt); return; }
		brawl(n, dt, SOLDIER, true);
	}
	function getOut(car) {
		if (!car.occ.length || out + 2 > CAP) return false;
		const k = Math.min(2, car.occ.length); car.clearOcc(); car.crew = [];
		for (let i = 0; i < k; i++) car.crew.push(officer(car, i));
		car.parked = true; out += k; A.say(car.crew[0], 'cop_stop', true);
		return true;
	}
	function cop(n, dt) {
		if (n.cop.army) { soldier(n, dt); return; }
		const o = n.cop, car = o.car, V = c.halls?.nav, gone = !car || car.wrecked || !cars.includes(car) || car === c.player().car || !!car.owned;
		const t = A.target(), dP = Math.hypot(t.x - n.pos.x, t.z - n.pos.z), p = c.player();
		showVest(n.model, Math.hypot(n.pos.x - c.camera.position.x, n.pos.z - c.camera.position.z) < 45 ? n.vest : 0);
		const back = !game.wanted || p.dead || game.ride || dP > (V?.inside(t) ? 190 : 62) || p.car && dP > 30 && Math.abs(p.car.vf) > 6;
		if (!back) {
			n.hostile = 1;
			if (n.armHurt) { // disarmed: stay down behind the car
				n.aim = 0; n.crouch = 1; n.k = 0; if (n.gun) n.gun.visible = false; return;
			}
			if (c.standoff(n, dt, A, dP)) return; // a hostage, or the player gives himself up (stickup.js)
			if ((dP > 45 || Math.abs(n.pos.y - t.y) > 2.6) && !n.squad?.sees && V?.inside(t)) { n.run = 1; n.aim = 0; n.crouch = 0; A.go(n, t.x, t.z, 5, dt); if (n.squad) drop(n); return; }
			brawl(n, dt, COP, game.wanted >= 2); return;
		}
		n.hostile = 0; if (n.squad) drop(n); A.relax(n);
		if (o.guard) { n.run = 0; n.crouch = 0; if ((o.look = (o.look || 0) - dt) > 0) { n.k = 0; return; } const w = V?.stroll(o.guard, n, null); if (!w) { n.k = 0; o.look = 3 + rand() * 6; return; } A.step(n, w.x, w.z, 1.05, dt); return; } // on duty in one of the big buildings
		const dc = Math.hypot(n.pos.x - c.camera.position.x, n.pos.z - c.camera.position.z);
		if (gone || n.armHurt && !game.wanted) { // no car to go back to: walk off
			if (dc > 60) { n.cop.leave = true; return; }
			A.go(n, n.pos.x + (n.pos.x - t.x), n.pos.z + (n.pos.z - t.z), game.wanted ? 3 : 1.3, dt); return;
		}
		n.run = 1;
		if (A.go(n, car.pos.x, car.pos.z, 4.6, dt) < car.V.W / 2 + 1.5 || dc > 95) o.leave = true;
	}
	const camD = n => Math.hypot(n.pos.x - c.camera.position.x, n.pos.z - c.camera.position.z);
	// an officer on duty in one of the big buildings (seoulhalls.js)
	function guard(h, at) { const n = officer({ a: 0, pos: { x: at.x, y: at.y, z: at.z }, V: { W: 0 } }, 0); n.cop = { car: null, guard: h, mode: 'on', team: h.army ? c.AS.ARMY : undefined }; if (h.army) { n.hp = 240; n.vest = 3; } n.pos.set(at.x, at.y, at.z); return n; }
	function frame() {
		searches = 0; out = 0;
		for (const b of boards.values()) { b.n = 0; for (const n of b.shooters) if (n.dead || n.down || !n.squad || !npcs.includes(n)) b.shooters.delete(n); }
		const t = A.target(); let sx = 0, sz = 0, sb = null;
		for (let i = npcs.length - 1; i >= 0; i--) {
			const n = npcs[i];
			if (n.squad && !n.dead) { const b = board(n.squad.g); b.n++; if (b !== sb) { sb = b; sx = sz = 0; } sx += n.pos.x - t.x; sz += n.pos.z - t.z; b.bear = Math.atan2(sx, sz); }
			if (!n.cop || n.cop.ems) continue;
			if (n.cop.guard && camD(n) > 260) { recycle(n); continue; }
			if (!n.cop.army) { if (!n.cop.guard) out++; } else if (n.dead || n.down) { if (n.cop.chute) { n.cop.chute.removeFromParent(); n.cop.chute = null; n.pos.y = c.groundY(n.pos.x, n.pos.z); } if (n.down) n.deadT = (n.deadT || 0) + .016; if (n.dead && n.deadT > 9 || n.down && !n.dead && (n.cop.lie = (n.cop.lie || 0) + .016) > 9) { recycle(n); continue; } }
			const o = n.cop, far = Math.hypot(n.pos.x - c.camera.position.x, n.pos.z - c.camera.position.z);
			if ((n.dead || n.down) && (n.dead ? n.deadT > 30 : !game.wanted) && far > 45 && !n.held && !n.bed || far > 230) { if (!n.cop.army && !n.cop.guard) out--; recycle(n); continue; }
			if (o.leave) { // back in the seat
				const car = o.car; if (!o.army) out--; recycle(n); if (!car) continue;
				if (cars.includes(car) && !car.wrecked && car !== c.player().car && !car.crew?.some(q => !q.dead && !q.down)) { car.crew = null; car.parked = false; if (car.driver === 'npc' && !car.occ.length) car.addOccupants(); }
			}
		}
		for (const k of cars) if (k.parked && k.crew && !k.crew.some(q => !q.dead && !q.down)) k.crewless = true; // nobody left to drive it
	}
	// called for every police car on duty. true: the officers are out, so the car itself does not shoot
	function patrol(car, d, clear) {
		if (car.parked) return true;
		const p = c.player();
		const h = !p.car && !game.masked && c.halls?.nav.inside(p.pos), q = h && SE.toHall(h, car.pos.x, car.pos.z); if (h && !p.dead && !game.hiding && Math.abs(car.vf) < 3.5 && (h.under ? p.hallDoor && Math.hypot(car.pos.x - p.hallDoor.x, car.pos.z - p.hallDoor.z) < 45 : Math.max(Math.abs(q[0]) - h.w / 2, Math.abs(q[1]) - h.d / 2) < 48)) return getOut(car); // the player is indoors: in they go
		if (p.car || p.dead || game.ride || game.hiding || game.inside || d > 27 || Math.abs(car.vf) > 2.5 || !clear) return false;
		return getOut(car);
	}
	const seesPlayer = () => npcs.some(n => n.cop && !n.cop.ems && !n.dead && n.squad?.sees);
	return { guard, troops, fight, drop, cop, frame, patrol, seesPlayer, recycle, getOut, findCover, boards };
}
