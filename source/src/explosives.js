// 폭발물: grenades, petrol bombs, remote charges, mines, launched grenades and rockets.
// The thrower's browser flies the projectile and works out who is hit (blast() in main.js tells the others, as for bombs from aircraft).
// Everybody else only sees a copy fly ("ghost"); fires are the exception: each player decides whether he himself stands in one.
import * as THREE from 'three';
import * as MD from './models.js';
import { makeFlames } from './flames.js';

const V3 = THREE.Vector3;
const GRAVITY = 13, MAX_CHARGES = 12, FIRE_TIME = 9, UP = new V3(0, 1, 0);
// v: speed when thrown, up: added upwards, r: size, fuse: seconds until it goes off by itself, touch: goes off on contact, fly: no gravity
const PROJ = {
	grenade: { v: 19, up: 3.2, r: .05, fuse: 3 },
	molotov: { v: 17, up: 3.4, r: .05, fuse: 8, touch: true },
	c4: { v: 9, up: 1.6, r: .05, fuse: 20, stick: true },
	shell40: { v: 46, up: 1.5, r: .04, fuse: 6, touch: true, model: 'p_shell40' },
	rocket: { v: 58, up: 0, r: .06, fuse: 6, touch: true, fly: true, smoke: true, model: 'p_rocket' },
	gift: { v: 44, up: 2.2, r: .09, fuse: 5, touch: true, model: 'p_gift', paper: true },
	snow: { v: 25, up: 2.6, r: .05, fuse: 5, touch: true, model: 'snowball', soft: true },
	hole: { v: 75, up: 1, r: .1, fuse: 4, touch: true, model: 'p_hole' },
	nuke: { v: 420, up: 1, r: .16, fuse: 5, touch: true, smoke: true, model: 'p_nuke' },
};
const r1 = v => Math.round(v * 10) / 10, arr = p => [r1(p.x), r1(p.y), r1(p.z)];
const vec = a => { const q = Array.isArray(a) && a.length === 3 ? a.map(Number) : []; return q.length === 3 && q.every(Number.isFinite) ? new V3(...q) : null; };

export function createExplosives(c) {
	// c: { scene, camera, cars, npcs, game, player(), online, shootRay, normalAt(point, dir), floorY, blast, nuke(p), hurtPlayer, killNPC, crime, friendly, attack(), aimRay, muzzle, flame, smoke, glow(p), tone, thud, glass(p), shot(kind), toast, touch() }
	const flying = [], charges = [], fires = [], ghosts = new Map(); // ghosts: "player:number" -> somebody else's planted charge
	const tpl = {};
	let nextId = 1, checkT = 0, burnT = 0, sweepT = 0;
	const model = t => { const g = (tpl[t] ||= MD.makeGun(t)).clone(); c.scene.add(g); return g; };
	const say = m => c.online.on && c.online.emit(m);

	// ---------------------------------------------------------------- throwing and planting
	function launch(w) {
		if (c.peace?.()) { c.provoke?.(); return; }
		const p = c.player(), { d } = c.aimRay();
		if (w.proj === 'mine') { plantMine(w); return; }
		const P = PROJ[w.proj], from = w.base === 'throw' && !p.car ? p.pos.clone().add(new V3(Math.sin(p.camYaw) * .35 - Math.cos(p.camYaw) * .22, 1.5, Math.cos(p.camYaw) * .35 + Math.sin(p.camYaw) * .22)) : c.muzzle();
		// aim where the crosshair points, not parallel to it from the shoulder
		const far = c.shootRay(c.aimRay().o, d, 300), at = c.camera.position.clone().addScaledVector(d, Math.max(12, far.t)), v = at.sub(from).normalize().multiplyScalar(P.v); v.y += P.up;
		// the hand or the barrel may poke through a wall: start on this side of it
		const eye = p.car ? from.clone() : p.pos.clone().add(new V3(0, 1.45, 0)), way = from.clone().sub(eye), len = way.length();
		if (len > .05) { way.divideScalar(len); const t = c.shootRay(eye, way, len + .1).t; if (t < len) from.copy(eye).addScaledVector(way, Math.max(0, t - .1)); }
		fly(w.proj, from, v, { w });
		say({ t: 'xp', k: w.proj, p: arr(from), v: arr(v) });
		if (w.base === 'throw') { p.punch = 1; c.tone(260, .12, 'sine', .05); } else c.shot(w.proj);
	}
	function fly(kind, p, v, o = {}) {
		const P = PROJ[kind]; if (flying.length > 60) return;
		const m = model(P.model || kind); m.position.copy(p);
		flying.push({ kind, P, m, p: p.clone(), v: v.clone(), t: 0, spin: new V3(Math.random() * 6, Math.random() * 4, Math.random() * 6), puffT: 0, ...o });
	}
	function plantMine(w) {
		const p = c.player(), a = p.camYaw, q = p.car ? p.car.pos.clone().add(new V3(-Math.sin(p.car.a) * (p.car.V.L / 2 + .8), 0, -Math.cos(p.car.a) * (p.car.V.L / 2 + .8))) : p.pos.clone().add(new V3(Math.sin(a) * .8, 0, Math.cos(a) * .8));
		if (!p.car && c.shootRay(p.pos.clone().add(new V3(0, .5, 0)), new V3(Math.sin(a), 0, Math.cos(a)), 1).t < .95) q.copy(p.pos); // a wall in front: right under the feet
		q.y = c.floorY(q.x, q.z, (p.car || p).pos.y + .4);
		plant('mine', w, q, UP.clone(), null, { yaw: a, armT: 1.5 });
		c.toast('지뢰 설치 · 1.5초 뒤에 켜져요');
	}
	function plant(kind, w, p, n, car, o = {}) {
		if (charges.length >= MAX_CHARGES) { remove(charges.shift()); c.toast(`설치는 ${MAX_CHARGES}개까지 · 가장 오래된 것이 사라졌어요`); }
		const m = o.m || model(kind), k = { id: nextId++, kind, w, p, n, car, m, armT: 0, ...o };
		if (kind === 'mine') { m.position.copy(p).add(new V3(0, .02, 0)); m.rotation.set(0, o.yaw || 0, 0); }
		else {
			m.quaternion.setFromUnitVectors(UP, n); m.position.copy(p).addScaledVector(n, .025);
			if (car) { k.at = car.obj.worldToLocal(m.position.clone()); k.q = car.obj.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(m.quaternion); }
		}
		charges.push(k); c.tone(1400, .05, 'square', .04);
		if (!car) say({ t: 'xs', id: k.id, k: kind, p: arr(p), n: arr(n) });
		return k;
	}
	function remove(k) { c.scene.remove(k.m); say({ t: 'xe', id: k.id }); }
	function setOff(k) {
		const i = charges.indexOf(k); if (i < 0) return;
		charges.splice(i, 1); remove(k); c.attack();
		c.blast(k.p.clone().addScaledVector(k.n, .3), k.w.blast, k.w.dmg, true); c.crime(1);
	}
	const remote = () => charges.filter(k => k.kind === 'c4');
	let queue = [], queueT = 0; // a short gap between charges, so a dozen don't fall into one frame
	function detonate() {
		const l = remote(); if (!l.length) return false;
		queue = l; queueT = 0; c.tone(1900, .06, 'square', .06); return true;
	}

	// ---------------------------------------------------------------- petrol fires
	function burn(p, mine, from) {
		p.y = c.floorY(p.x, p.z, p.y + .5);
		if (fires.length > 12) fires.shift().fl.free();
		const fl = makeFlames(4); fl.mesh.position.copy(p).setY(p.y + .02); c.scene.add(fl.mesh);
		fires.push({ p, r: 4, t: FIRE_TIME, mine, from, puff: 0, fl });
		c.glass(p); c.thud(.5);
	}
	function burnTick(f) {
		const inside = (q, r = 0) => Math.abs(q.y - f.p.y) < 2.2 && Math.hypot(q.x - f.p.x, q.z - f.p.z) < f.r + r;
		const p = c.player();
		if (!p.dead && !c.game.ride && !c.game.inside && inside(p.car ? p.car.pos : p.pos, p.car ? 1 : 0)) {
			if (f.from) { if (!c.friendly(f.from)) { c.game.pvp = { id: f.from.id, name: f.from.name, t: c.game.time }; hurtIn(p, 7); } } else hurtIn(p, 7);
		}
		// citizens exist in every browser separately: only the thrower's own die (and count as his crime), elsewhere they run from the flames
		let hit = false;
		for (const n of c.npcs) { if (n.dead || !inside(n.pos)) continue; if (!f.mine) { if (!n.mob) n.flee = 8; continue; } n.hp -= 16; hit = true; if (n.hp <= 0) { n.fallDir = 1; c.killNPC(n); } else { n.flee = 8; n.hostile = 0; } }
		for (const k of c.cars) { if (k.wrecked || k === p.car || !inside(k.pos, 1)) continue; k.health = Math.max(0, k.health - 7); if (f.mine) k.shotByPlayer = true; hit = true; }
		if (hit && f.mine) c.crime(.3);
	}
	function hurtIn(p, d) { if (p.car) p.car.health = Math.max(0, p.car.health - d); else c.hurtPlayer(d); }

	// ---------------------------------------------------------------- flight
	const dir = new V3();
	function end(s) {
		c.scene.remove(s.m);
		if (s.P.soft) { c.snow(s.p, s.ghost); return; } // hurts nobody (xmascity.js)
		if (s.kind === 'molotov' && c.safeAt?.(s.p)) { if (!s.ghost) c.provoke?.(); return; }
		if (s.kind === 'molotov') { burn(s.p.clone(), !s.ghost, s.from); return; }
		if (s.P.paper) { c.paper(s.p, 90, 10, 5); c.paper(s.p, 50, 14, 2, 1, 0xffd23a); }
		if (s.ghost) return; // the owner's blast arrives as its own message
		c.attack();
		if (c.safeAt?.(s.p)) { c.smoke(s.p.clone(), 0xffffff, 1.5, 1); c.provoke?.(); return; } if (s.kind === 'nuke') c.nuke(s.p.clone(), s.w); else if (s.kind === 'hole') c.hole(s.p.clone(), s.w); else c.blast(s.p.clone(), s.w.blast, s.w.dmg, true);
		c.crime(1);
	}
	// returns true when it is finished
	function move(s, dt) {
		const { P } = s; s.t += dt;
		if (s.t > P.fuse) { end(s); return true; }
		if (!P.fly) s.v.y -= GRAVITY * dt;
		const len = s.v.length() * dt;
		if (len > 1e-4) {
			dir.copy(s.v).normalize();
			const h = c.shootRay(s.p, dir, len + P.r), hit = h.t < len + P.r, fy = c.floorY(s.p.x + dir.x * len, s.p.z + dir.z * len, s.p.y), low = s.p.y + dir.y * len < fy + P.r;
			if (hit || low) {
				const wall = hit && h.kind === 'world' && h.point.y > fy + .12, n = low && !wall ? UP.clone() : hit && h.kind !== 'world' ? dir.clone().negate() : c.normalAt(h.point, dir);
				s.p.addScaledVector(dir, Math.max(0, Math.min(len, hit ? h.t - P.r : len))); if (low && !wall) s.p.y = Math.max(s.p.y, fy + P.r);
				if (P.touch) { end(s); return true; }
				if (P.stick && (wall || low || h.kind === 'car' || h.kind === 'prop')) {
					if (s.ghost) { c.scene.remove(s.m); return true; }
					if (h.kind === 'car' && h.car) { n.set(h.point.x - h.car.pos.x, .3, h.point.z - h.car.pos.z).normalize(); if (h.point.y > h.car.pos.y + h.car.V.H * .8) n.set(0, 1, 0); }
					plant('c4', s.w, hit && h.kind !== 'world' ? h.point.clone() : s.p.clone().addScaledVector(n, -P.r), n, h.kind === 'car' ? h.car : null, { m: s.m });
					const k = remote().length; c.toast(`리모컨 폭탄 ${k}개 · ${c.touch() ? '기폭 버튼' : 'G키'}으로 폭파`); return true;
				}
				// bounce, and roll to a stop on the ground
				const into = s.v.dot(n); if (into < 0) s.v.addScaledVector(n, -into * (into < -1.5 ? 1.42 : 1));
				s.v.multiplyScalar(n.y > .5 ? .72 : .6); s.spin.multiplyScalar(.6);
				if (into < -1.5) c.tone(500 + Math.random() * 200, .03, 'triangle', .04);
			} else s.p.addScaledVector(dir, len);
		}
		s.m.position.copy(s.p);
		if (P.smoke || s.kind === 'shell40') s.m.lookAt(s.p.clone().add(s.v)); else { s.m.rotation.x += s.spin.x * dt; s.m.rotation.y += s.spin.y * dt; s.m.rotation.z += s.spin.z * dt; }
		if ((s.puffT -= dt) <= 0 && s.p.distanceTo(c.camera.position) < 200) {
			if (P.smoke) { s.puffT = .03; const q = s.p.clone().addScaledVector(dir, -.5); c.smoke(q, 0xb8b4ae, .9, 1.4); c.flame(q, .5, .12, new V3(), 0xffb060); }
			else if (P.paper) { s.puffT = .05; c.paper(s.p, 2, .6, 0); }
			else if (s.kind === 'molotov') { s.puffT = .04; c.flame(s.p.clone(), .35, .25, new V3(0, .8, 0)); }
		}
		return false;
	}

	function mines(dt) {
		for (const k of charges) if (k.armT > 0 && (k.armT -= dt) <= 0) c.tone(1900, .06, 'square', .05);
		if ((checkT -= dt) > 0) return; checkT = .08;
		const p = c.player(), live = charges.filter(k => k.kind === 'mine' && !(k.armT > 0) && k.p.distanceTo(p.pos) < 260);
		for (const k of live) {
			const on = (q, r) => Math.abs(q.y - k.p.y) < 1.5 && Math.hypot(q.x - k.p.x, q.z - k.p.z) < r;
			if (c.npcs.some(n => !n.dead && on(n.pos, 1.1)) || c.cars.some(o => o !== p.car && !o.wrecked && o.vel.lengthSq() > 1 && on(o.pos, o.V.L * .5)) || c.online.on && c.online.remotes().some(r => !r.s?.d && !r.air && !c.friendly(r) && on(r.pos, r.car ? r.car.V.L * .5 : 1.2))) setOff(k);
		}
	}

	// ---------------------------------------------------------------- called once per frame
	function update(dt) {
		// one thing that fails is thrown away: left in the list it would fail again every frame and stop the whole game
		for (let i = flying.length - 1; i >= 0; i--) { const s = flying[i]; let done = true; try { done = move(s, dt); } catch (e) { oops(e); c.scene.remove(s.m); } if (done) flying.splice(flying.indexOf(s), 1); }
		for (const k of [...charges]) if (k.car) { // stuck to a car: rides along
			if (!k.car.obj.parent) { charges.splice(charges.indexOf(k), 1); remove(k); continue; }
			k.car.obj.updateWorldMatrix(true, false); k.m.position.copy(k.at).applyMatrix4(k.car.obj.matrixWorld); k.m.quaternion.copy(k.car.obj.quaternion).multiply(k.q); k.p.copy(k.m.position); k.m.visible = k.car.obj.visible;
		}
		if (charges.length) try { mines(dt); } catch (e) { oops(e); }
		if (queue.length && (queueT -= dt) <= 0) { queueT = .12; try { setOff(queue.shift()); } catch (e) { oops(e); } }
		if (fires.length) {
			const tick = (burnT -= dt) <= 0; if (tick) burnT = .5;
			for (const f of [...fires]) {
				if ((f.t -= dt) <= 0) { f.fl.free(); fires.splice(fires.indexOf(f), 1); continue; }
				if (tick) try { burnTick(f); } catch (e) { oops(e); }
				const d = f.p.distanceTo(c.camera.position), near = f.fl.mesh.visible = d < 220; if (!near) continue;
				f.fl.set(dt, Math.min(1, (FIRE_TIME - f.t) * 3 + .2, f.t / 1.6));
				if ((f.puff -= dt) <= 0) { f.puff = d < 60 ? .16 : .3; const a = Math.random() * 6.28, q = Math.random() * f.r * .7; c.smoke(f.p.clone().add(new V3(Math.cos(a) * q, 2, Math.sin(a) * q)), 0x1c1a18, 2.2, 3); }
			}
			const n = fires.reduce((b, f) => !b || f.p.distanceTo(c.camera.position) < b.p.distanceTo(c.camera.position) ? f : b, null); if (n) c.glow(n.p);
		}
		if ((sweepT -= dt) <= 0) { sweepT = 2; const here = new Set(c.online.on ? c.online.remotes().map(r => r.id) : []); for (const [k, g] of ghosts) if (!here.has(g.by)) dropGhost(k); }
	}
	let told = 0; function oops(e) { if (told++ < 5) console.error('explosives:', e); }
	function dropGhost(k) { const g = ghosts.get(k); if (g) { c.scene.remove(g.m); ghosts.delete(k); } }

	// messages from the other players; true when it was one of ours
	function onEvent(m) {
		if (m.t === 'xp') {
			const p = vec(m.p), v = vec(m.v), from = c.online.remotes().find(r => r.id === m.i);
			if (p && v && Object.hasOwn(PROJ, m.k) && v.length() < 90 && p.distanceTo(c.camera.position) < 500) fly(m.k, p, v, { ghost: true, from: from || { id: m.i, name: m.n } });
			return true;
		}
		if (m.t === 'xs') {
			const p = vec(m.p), n = vec(m.n); if (!p || !n || (m.k !== 'c4' && m.k !== 'mine') || ghosts.size > 150) return true;
			const key = m.i + ':' + m.id; dropGhost(key);
			const g = model(m.k); g.position.copy(p).addScaledVector(n, .02); if (m.k === 'c4' && n.lengthSq() > .1) g.quaternion.setFromUnitVectors(UP, n.normalize());
			ghosts.set(key, { m: g, by: m.i }); return true;
		}
		if (m.t === 'xe') { dropGhost(m.i + ':' + m.id); return true; }
		return false;
	}
	return { launch, detonate, update, onEvent, fires, charges, flying, ghosts, get armed() { return remote().length; } };
}
