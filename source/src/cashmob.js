// Free money: who sees it, who comes running, and what goes on where it rains. Before, only people within ten metres of a note that
// already lay on the ground went for it, five at most; now the whole street comes, more of them the more money there is, and
// from round the corner too. They run with their arms up, scoop up what lies there, dance in it, film it and leave with a handful.
import * as THREE from 'three';
const V3 = THREE.Vector3, rand = Math.random, SEE = [35, 55, 85, 120], WANT = [8, 18, 34, 60], WANT_M = [7, 14, 24, 38]; // how far one can be and still come, and how many, by the sum
const SCOOP = [1, 3, 8, 14];

// c: createGestures' own, cash: cashrain.js
export function createCashMob(c, cash) {
	const { scene, game, MO } = c, L = [], M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new V3(), S1 = new V3(), dir = new V3(), WADS = 40;
	let wads = null, roarT = 0, shoutT = 0, sepT = 0;
	const fine = (A, n) => A.calm(n, true) && !n.cop && !A.isGang(n) && !n.robber && !n.thief && !n.rest && !n.onStage && n.model.parent === scene && !['grab', 'hands', 'cower', 'aid'].includes(n.mind?.act);
	const behind = (x, y, z) => { c.camera.getWorldDirection(dir); return dir.x * (x - c.camera.position.x) + dir.z * (z - c.camera.position.z) < 0; }; // out of the picture

	// at: where it is thrown, level: 0..3, spot: where the money comes down. first: called for the first time in this throw
	function call(at, level, spot, first) {
		const A = c.ai(); if (!A || c.peace()) return 0; const R = SEE[level], want = (c.isMobile ? WANT_M : WANT)[level]; let have = 0, fresh = 0; for (const n of L) if (n.mind?.act === 'grab' && n.pos.distanceToSquared(at) < 1e4) have++;
		const near = []; A.near(at.x, at.z, R, (n, dx, dz) => { const d = Math.hypot(dx, dz); if (fine(A, n) && Math.abs(n.pos.y - at.y) < 1.6 + d * .14) near.push([d + rand() * 6, n]); }); near.sort((a, b) => a[0] - b[0]);
		for (const [d, n] of near) { if (have >= want) break; if (d > 45 && !A.sees(n.pos.x, n.pos.y + 1.4, n.pos.z, at.x, at.y + 1.6, at.z) && rand() < .5) continue; join(A, n, level, spot, d); have++; fresh++; }
		if (level && have < want) for (const n of c.npcs) { // word gets round: people from further off come round the corner, never out of thin air in front of one's eyes
			if (have >= want || fresh > want) break; if (n.dead || n.mob || n.cop || n.held || n.bed || n.bike || n.fly || n.robber || n.thief || n.waitHelp || n.onStage || A.isGang(n) || n.model.visible || n.mind?.act === 'grab' || n.pos.distanceToSquared(at) < R * R) continue;
			let ok = false; for (let t = 0; t < 5 && !ok; t++) { c.placeNPC(n, at); const d = Math.hypot(n.pos.x - at.x, n.pos.z - at.z); ok = d > 32 && d < R + 25 && Math.abs(n.pos.y - at.y) < 1.6 + d * .14 && (d > 60 || behind(n.pos.x, n.pos.y, n.pos.z) || !A.sees(n.pos.x, n.pos.y + 1.2, n.pos.z, c.camera.position.x, c.camera.position.y, c.camera.position.z)); }
			n.model.visible = false; if (ok && fine(A, n)) { join(A, n, level, spot, 50); have++; } fresh++;
		}
		if (first && have) c.roar(Math.min(.5, .06 + have * .011), .8); return have;
	}
	function join(A, n, level, spot, d) {
		if (!A.grab(n, move, 26 + level * 7 + rand() * 8)) return; const q = n.rush = { level, t: 0, wait: .1 + rand() * .4 + d * .008, got: 0, dry: 0, pile: null, pick: 0, sp: 5.2 + rand() * 1.8, party: 0, role: rand() < .12 ? 'film' : 'scoop', x: 0, z: 0 };
		const a = rand() * 6.283, r = Math.sqrt(rand()) * (2 + level * 1.6); q.x = spot.x + Math.sin(a) * r; q.z = spot.z + Math.cos(a) * r; if (!L.includes(n)) L.push(n);
	}
	const gest = (n, id, over) => { n.gest = { id, at: game.time + (over || 0) }; };
	function leave(n) { const q = n.rush; if (q?.pile) { q.pile.by--; q.pile = null; } n.crouch = 0; n.run = 0; n.phone = 0; }
	// one person, one step (ai.js calls it while his act is 'grab'); false: he has had enough
	function move(n, m, dt, A) {
		const q = n.rush; if (!q) return false; q.t += dt; n.crouch = 0; n.phone = 0; n.brolly = 0;
		if (q.wait > 0) { q.wait -= dt; A.face(n, q.x, q.z, dt); if (q.wait <= 0) { if (rand() < .45) gest(n, 'cheer'); if (rand() < .5) A.say(n, 'money', L.length < 6); } return true; } // looks round: is that money?
		if (q.party > 0) { q.party -= dt; if (n.gest?.id === 'cheer' && game.time - n.gest.at > 2.3) gest(n, 'cheer'); return true; }
		if (q.role === 'film') { const d = Math.hypot(q.x - n.pos.x, q.z - n.pos.z); if (d > 6.5) { A.go(n, q.x, q.z, q.sp, dt); n.run = 1; return true; } A.face(n, q.x, q.z, dt); n.phone = .5; return cash.left() > 0 || q.t < 9; }
		if (q.pile && !q.pile.n) { q.pile.by--; q.pile = null; }
		if (!q.pile) { const far = Math.hypot(q.x - n.pos.x, q.z - n.pos.z); if (far < 13 || q.lost) { q.pile = cash.pile(n.pos.x, n.pos.y, n.pos.z, q.lost ? 60 : 16); if (q.pile) { q.pile.by++; const a = rand() * 6.283; q.px = q.pile.x + Math.sin(a) * .45; q.pz = q.pile.z + Math.cos(a) * .45; q.pick = 0; q.near = 0; } else if (far < 3) { if (q.lost || q.t > 12) return finish(n, q); q.lost = q.t > 5; } } }
		if (!q.pile) { const d = A.go(n, q.x, q.z, q.sp, dt); n.run = 1; if (d < 1.2) { n.run = 0; q.party = 1; gest(n, 'cheer'); } else if (d < 22 && !(n.gest && game.time - n.gest.at < 6) && rand() < dt * .35) gest(n, 'cheer'); return true; } // arms up on the way
		const d = Math.hypot(q.px - n.pos.x, q.pz - n.pos.z); if (d > .55 && (q.near += dt) < 6) { A.go(n, q.px, q.pz, d > 3 ? q.sp : 3.2, dt); n.run = 1; return true; }
		A.face(n, q.pile.x, q.pile.z, dt); n.crouch = 1; if ((q.pick += dt) < .55) return true;
		q.pick = -.1; const g = cash.take(q.pile, SCOOP[q.level]); q.got += g; if (rand() < .3) A.say(n, 'money'); if (!g && ++q.dry > 3) { q.pile.by--; q.pile = null; q.dry = 0; } else if (g) q.dry = 0;
		if (q.got && rand() < .13) { n.crouch = 0; const dance = rand() < .35; q.party = dance ? 4 : 2; gest(n, dance ? 'dance' : 'cheer'); A.say(n, 'money'); if (q.level > 1 && rand() < .6) q.fling = .35; } // too happy to go on: throws some of it up again
		if (q.pile && rand() < .3) { q.pile.by--; q.pile = null; } return true;
	}
	function finish(n, q) { leave(n); if (q.got && rand() < .75) gest(n, rand() < .4 ? 'dance' : 'cheer'); return false; }

	function update(dt, who) { // who: somebody is throwing right now
		const A = c.ai(); if (!A) return; const t = game.time; let k = 0, on = 0;
		for (let i = L.length - 1; i >= 0; i--) { const n = L[i], q = n.rush; if (!q || n.dead || n.mind?.act !== 'grab') { if (q && !q.off) { leave(n); q.off = t + 14; } if (!q || t > q.off || n.dead || n.flee > 0) { n.rush = null; L.splice(i, 1); } continue; } on++; if (q.fling && (q.fling -= dt) <= 0) { q.fling = 0; const g = Math.min(20, q.got); if (g > 2 && n.model.visible) { q.got -= g; P.copy(n.pos); P.y += 1.9; cash.fan(cash.place(P.clone(), n.pos.y, c.low(n.pos)), P, n.yaw, g, { r: .2, R: 2.2, up: 3, wide: 3 }, 14); } } }
		if (L.length && (sepT -= dt) <= 0) { sepT = .05; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const a = L[i], b = L[j], dx = a.pos.x - b.pos.x, dz = a.pos.z - b.pos.z, d = dx * dx + dz * dz; if (d < .27 && d > 1e-6 && Math.abs(a.pos.y - b.pos.y) < 1 && !a.dead && !b.dead) { const l = Math.sqrt(d), s = (.52 - l) / l * .25; a.pos.x += dx * s; a.pos.z += dz * s; b.pos.x -= dx * s; b.pos.z -= dz * s; } } } // shoulder to shoulder, not through each other
		if (on) {
			if ((roarT -= dt) <= 0) { roarT = 2.6 + rand() * 1.6; let here = 0; const p = c.player().pos; for (const n of L) if (n.mind?.act === 'grab' && n.pos.distanceToSquared(p) < 900) here++; if (here > 3) c.roar(Math.min(.55, here * .013), .8); }
			if ((shoutT -= dt) <= 0) { shoutT = .55 + rand() * .7; const n = L[rand() * L.length | 0]; if (n.mind?.act === 'grab' && !(n.rush.wait > 0)) A.say(n, 'money', true); }
		} else roarT = 0;
		// the handful each of them holds, and goes on holding for a while afterwards
		if (L.length && !wads) { wads = new THREE.InstancedMesh(new THREE.BoxGeometry(.17, .022, .074), cash.stack, WADS); wads.frustumCulled = false; wads.userData.skip = true; c.scene.add(wads); }
		if (wads) { for (const n of L) { const g = n.rush?.got; if (!g || k >= WADS || !n.model.visible || n.phone) continue; const h = n.model.userData.handL || n.model.userData.handR; if (!h) continue; h.updateWorldMatrix?.(true, false); P.setFromMatrixPosition(h.matrixWorld); if (P.distanceToSquared(n.pos) > 9) continue; S1.set(1, Math.min(2.2, .15 + g * .012), 1); M.compose(P.add(dir.set(0, -.06, 0)), Q.setFromEuler(E.set(.3, n.yaw, .5)), S1); wads.setMatrixAt(k++, M); } wads.count = k; wads.visible = k > 0; if (k) wads.instanceMatrix.needsUpdate = true; }
	}
	return { call, update, get list() { return L; }, get busy() { return L.length; } };
}
