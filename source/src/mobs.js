// Shared computer-controlled people (wanted criminals and their guards, soldiers, islanders) that every player in a group sees at the same place.
// One player's browser (the owner) runs their brains and sends small snapshots; the others follow and report the damage they deal.
// When the owner leaves or goes quiet, another member takes over with a higher epoch.
// Offline the same code runs with this browser as the owner.
import { settle } from './swim.js';

const SNAP_HZ = 5, QUIET = 2600; // ms without a snapshot before somebody else takes over
export const ST = { DEAD: 1, RUN: 2, AIM: 4, YIELD: 8, FALL: 16, HIDE: 32 };
const wrapA = a => Math.atan2(Math.sin(a), Math.cos(a));

export function createMobs(c) {
	const { online } = c;
	const groups = new Map(), spare = new Map(); // spare: look key -> bodies waiting to be reused
	const now = () => performance.now();

	// kind: { types: [{ hp, scale, look(seed), key, pad }], think(g, n, dt), draw(g, n, dt), local(g, n, dt), start(g), tick(g, dt), onKill(g, n, by), onHurt(g, n, dmg, by), onMsg(g, m) }
	function open(gid, kind, { own = false } = {}) {
		const g = { gid, kind, owner: null, epoch: 0, mobs: new Map(), peers: new Map(), meta: {}, nextId: 1, sendT: 0, hbT: 0, hits: new Map(), hitT: 0, lastSnap: now(), born: now() };
		groups.set(gid, g);
		online.subGame(gid);
		if (own || !online.on) claim(g); else online.sendGame(gid, { t: 'hb' });
		return g;
	}
	function close(g) {
		if (!g || !groups.has(g.gid)) return;
		if (g.owner === online.id) sendSnap(g);
		for (const n of [...g.mobs.values()]) drop(n);
		groups.delete(g.gid); online.sendGame(g.gid, { t: 'gone' }); online.unsubGame(g.gid);
	}
	const mine = g => g.owner === online.id;
	function claim(g) {
		const first = g.owner === null && !g.mobs.size && !g.started;
		g.epoch++; g.owner = online.id; g.sendT = 0; g.lastSnap = now();
		if (first || !g.started) { g.started = true; g.kind.start?.(g); }
		g.kind.onOwn?.(g);
	}

	// ---------------------------------------------------------------- bodies
	function spawn(g, type, x, z, { id = g.nextId++, hp, yaw = Math.random() * 6.28, seed = id } = {}) {
		g.nextId = Math.max(g.nextId, id + 1);
		const T = g.kind.types[type], key = T.key(seed);
		const n = spare.get(key)?.pop() || c.newHuman(T.look(seed), key);
		n.bodyKey = key;
		const max = hp ?? T.hp;
		Object.assign(n, { dead: false, deadT: 0, fall: 0, fallDir: 1, down: false, legHits: 0, armHurt: false, armed: false, hostile: 0, flee: 0, gang: null, coopGang: null, off: false, ko: 0, tied: 0, sus: 0, k: 0, run: 0, aim: 0, punch: 0, yaw, avSeed: seed });
		n.pos.set(x, c.groundY(x, z), z);
		n.model.scale.setScalar(T.scale || 1); n.tall = T.scale || 1;
		if (n.gun) n.gun.visible = false;
		n.mob = { g, id, type, T, hp: max, max: T.hp, st: 0, by: null, biteT: .6, seen: now(), net: null, seed };
		n.hp = max + (T.pad || 0);
		g.mobs.set(id, n); c.npcs.push(n); c.scene.add(n.model);
		return n;
	}
	function drop(n) {
		const g = n.mob.g; g.mobs.delete(n.mob.id);
		const i = c.npcs.indexOf(n); if (i >= 0) c.npcs.splice(i, 1);
		c.AS.tintRig(n.model, null); if (n.mob.T.person) c.AS.releaseAvatar(n.model); else c.AS.wantAvatar(n.model, false);
		n.model.visible = false; c.scene.remove(n.model); n.mob = null;
		const list = spare.get(n.bodyKey) || spare.set(n.bodyKey, []).get(n.bodyKey);
		list.push(n);
	}
	function die(g, n, by) {
		if (n.mob.st & ST.DEAD) return;
		n.mob.st = ST.DEAD; n.mob.hp = 0; n.mob.diedAt = now();
		if (!n.dead) c.killNPC(n);
		g.kind.onKill?.(g, n, by);
	}
	function hurt(g, n, dmg, by) {
		const m = n.mob; if (m.st & ST.DEAD) return;
		m.by = by; m.hp -= dmg;
		if (g.kind.onHurt?.(g, n, dmg, by)) return; // the mode decided what happens
		if (m.hp <= 0) die(g, n, by);
	}

	// called for every mob from updateNPC, once per frame
	function tick(n, dt) {
		const m = n.mob, g = m.g, pad = m.T.pad || 0;
		n.down = false; n.flee = 0; n.hostile = 0;
		// whatever hurt this body (bullets, fists, cars, blasts) shows up as missing hp
		const dealt = m.hp + pad - n.hp;
		if (dealt > .01 && !(m.st & ST.DEAD)) {
			if (mine(g)) hurt(g, n, dealt, online.id);
			else { g.hits.set(m.id, (g.hits.get(m.id) || 0) + dealt); m.hp = Math.max(0, m.hp - dealt); if (n.dead) m.predT = now(); }
		}
		n.hp = m.hp + pad;
		if (n.dead) {
			n.deadT += dt; n.k = 0; draw(n, dt);
			if (mine(g) && now() - (m.diedAt || 0) > (m.T.corpse || 6000)) drop(n);
			return;
		}
		if (n.fall > 0) { n.fall -= dt * (m.T.sturdy || 1.6); draw(n, dt); return; }
		m.biteT -= dt; if (n.captive) { n.captive.move?.(n, dt); draw(n, dt); return; } // sneak.js
		if (mine(g)) g.kind.think(g, n, dt);
		else if (m.net) {
			const q = m.net, age = Math.min(.45, (now() - q.t) / 1000), tx = q.x + q.vx * age, tz = q.z + q.vz * age;
			const px = n.pos.x, pz = n.pos.z, f = 1 - Math.exp(-9 * dt);
			if (Math.hypot(tx - px, tz - pz) > 12) n.pos.set(tx, 0, tz); else { n.pos.x += (tx - px) * f; n.pos.z += (tz - pz) * f; }
			n.pos.y = c.groundY(n.pos.x, n.pos.z); n.swim = settle(n.pos) === 1;
			n.yaw += wrapA(q.yaw - n.yaw) * Math.min(1, dt * 9);
			const sp = Math.hypot(n.pos.x - px, n.pos.z - pz) / Math.max(dt, 1e-3);
			n.k += ((sp > .25 ? 1 : 0) - n.k) * Math.min(1, dt * 8); n.run = m.st & ST.RUN ? 1 : 0; n.walkT += dt * Math.min(sp, 7) * 3.2;
		}
		g.kind.local?.(g, n, dt);
		draw(n, dt);
	}
	// walk towards a point; returns the distance left
	function walk(n, x, z, sp, dt) {
		if (n.swim) sp = Math.min(sp, 1.6);
		const dx = x - n.pos.x, dz = z - n.pos.z, d = Math.hypot(dx, dz);
		n.yaw += wrapA(Math.atan2(dx, dz) - n.yaw) * Math.min(1, dt * 7);
		if (d > .05) { const s = Math.min(sp * dt, d); n.pos.x += dx / d * s; n.pos.z += dz / d * s; }
		n.collide(.34); n.pos.y = c.groundY(n.pos.x, n.pos.z); n.swim = settle(n.pos) === 1;
		n.k = 1; n.walkT += dt * sp * 3.2;
		return d;
	}
	// towards a goal that may be behind buildings: straight when it is in sight, otherwise along the street grid
	function chase(n, x, z, sp, dt) {
		const m = n.mob, d = Math.hypot(x - n.pos.x, z - n.pos.z);
		if ((m.losT = (m.losT ?? Math.random() * .7) - dt) <= 0) {
			m.losT = .55 + Math.random() * .3;
			m.clear = d < 1.5 || d < 80 && c.raySolids(new c.V3(n.pos.x, 1, n.pos.z), new c.V3((x - n.pos.x) / d, 0, (z - n.pos.z) / d), d) >= d - .6;
			// blocked by a lamp post, bench or wall: step round it, and keep trying the same way for a moment
			if (Math.hypot(n.pos.x - (m.lx ?? 1e9), n.pos.z - (m.lz ?? 1e9)) < sp * .2) {
				m.stuck = (m.stuck || 0) + 1;
				if (m.stuck === 1 || m.stuck % 4 === 0) m.way = Math.random() < .5 ? -1 : 1;
				m.side = m.way * (1.1 + Math.random() * .7); m.sideT = .45 + Math.random() * .3 + m.stuck * .1;
				if (m.stuck > 5) { m.node = null; m.stuck = 0; m.stucks = (m.stucks || 0) + 1; }
			} else if (!(m.sideT > 0)) m.stuck = 0;
			m.lx = n.pos.x; m.lz = n.pos.z;
		}
		if (m.sideT > 0) { m.sideT -= dt; const a = Math.atan2(x - n.pos.x, z - n.pos.z) + m.side; walk(n, n.pos.x + Math.sin(a) * 3, n.pos.z + Math.cos(a) * 3, sp, dt); return d; }
		if (m.clear) { m.node = null; walk(n, x, z, sp, dt); return d; }
		if (!m.node) m.node = c.nearestNode(n.pos.x, n.pos.z);
		let N = c.nodeXZ(...m.node);
		if (Math.hypot(N.x - n.pos.x, N.y - n.pos.z) < 4) {
			m.node = c.neighbors(...m.node).reduce((b, o) => { const p = c.nodeXZ(...o), q = c.nodeXZ(...b); return Math.hypot(p.x - x, p.y - z) < Math.hypot(q.x - x, q.y - z) ? o : b; });
			N = c.nodeXZ(...m.node);
		}
		walk(n, N.x, N.y, sp, dt);
		return d;
	}
	function draw(n, dt) {
		const m = n.mob, T = m.T, h = n.model, dc = n.pos.distanceTo(c.camera.position);
		const vis = !(m.st & ST.HIDE) && dc < (c.isMobile ? 80 : 130);
		h.visible = vis;
		if (T.person) { if (vis) c.AS.wantAvatarIdx(h, T.person(m.seed), true); }
		else c.AS.wantAvatar(h, vis && dc < c.avDist() && n.avOk, n.avSeed, T.bodies);
		if (T.tint) c.AS.tintRig(h, T.tint);
		if (!vis) return;
		c.humanLod(h, dc);
		const every = dc < 16 ? 1 : dc < 34 ? 2 : 3;
		n.lod = (n.lod || 0) + 1;
		if (n.lod % every === 0) n.pose({ twoHand: T.twoHand, yield: !!(m.st & ST.YIELD) }); else h.position.copy(n.pos);
	}

	// ---------------------------------------------------------------- network
	function sendSnap(g) {
		const rows = [];
		for (const n of g.mobs.values()) { const m = n.mob; rows.push([m.id, m.type, Math.round(n.pos.x * 10), Math.round(n.pos.z * 10), Math.round(n.yaw * 100) % 629, Math.max(0, Math.round(m.hp)), (m.st & ~ST.FALL) | (n.fall > 0 ? ST.FALL : 0), m.seed]); }
		online.sendGame(g.gid, { t: 'snap', e: g.epoch, m: rows, x: g.meta });
	}
	function onGame(gid, msg) {
		const g = groups.get(gid); if (!g) return;
		if (msg.t === 'gone') { g.peers.delete(msg.i); if (g.owner === msg.i) g.lastSnap = -1e9; return; }
		g.peers.set(msg.i, now());
		if (msg.t === 'snap') {
			if (msg.e < g.epoch || (msg.e === g.epoch && g.owner && g.owner !== msg.i && g.owner < msg.i)) return; // an older or losing owner
			const was = mine(g);
			g.epoch = msg.e; g.owner = msg.i; g.lastSnap = now(); g.started = true;
			if (was) g.kind.onLost?.(g);
			const prev = g.meta; g.meta = msg.x || {}; g.kind.onMeta?.(g, prev);
			const seen = new Set();
			for (const [id, type, x, z, yaw, hp, st, seed] of msg.m) {
				if (!g.kind.types[type]) continue;
				seen.add(id);
				let n = g.mobs.get(id);
				if (!n) { if (st & ST.DEAD || g.mobs.size > 60) continue; n = spawn(g, type, x / 10, z / 10, { id, hp, yaw: yaw / 100, seed }); }
				const m = n.mob, t = now(), q = m.net, dts = q ? Math.max(.1, (t - q.t) / 1000) : 1;
				m.net = { x: x / 10, z: z / 10, yaw: yaw / 100, t, vx: q ? (x / 10 - q.x) / dts : 0, vz: q ? (z / 10 - q.z) / dts : 0 };
				if (Math.hypot(m.net.vx, m.net.vz) > 40) m.net.vx = m.net.vz = 0;
				if (st & ST.DEAD) { m.st = ST.DEAD; m.hp = 0; if (!n.dead) c.killNPC(n); }
				else {
					m.st = st & ~ST.FALL; if (st & ST.FALL && !(n.fall > 0) && !n.dead) n.fall = .8;
					if (n.dead && t - (m.predT || 0) > 1200) { n.dead = false; n.deadT = 0; } // we thought it died, the owner knows better
					if (!n.dead) { m.hp = Math.max(1, hp - (g.hits.get(id) || 0)); n.hp = m.hp + (m.T.pad || 0); }
				}
				m.seen = t;
			}
			for (const n of [...g.mobs.values()]) if (!seen.has(n.mob.id) && now() - n.mob.seen > 1500) drop(n);
		} else if (msg.t === 'hit' && mine(g)) { for (const [id, d] of msg.h || []) { const n = g.mobs.get(id); if (n && d > 0) { hurt(g, n, Math.min(d, 2000), msg.i); if (n.mob) n.hp = n.mob.hp + (n.mob.T.pad || 0); } } }
		else g.kind.onMsg?.(g, msg);
	}
	function update(dt) {
		const t = now();
		for (const g of [...groups.values()]) {
			for (const [id, at] of g.peers) if (t - at > 7000) g.peers.delete(id);
			if (g.hits.size && (g.hitT -= dt) <= 0) { g.hitT = .12; if (!mine(g)) online.sendGame(g.gid, { t: 'hit', h: [...g.hits].map(([id, d]) => [id, Math.round(d)]) }); g.hits.clear(); }
			if (mine(g)) {
				if ((g.sendT -= dt) <= 0) { g.sendT = g.peers.size ? 1 / SNAP_HZ : 1; sendSnap(g); }
			} else {
				if ((g.hbT -= dt) <= 0) { g.hbT = 1; online.sendGame(g.gid, { t: 'hb' }); }
				// members queue up by id, so only one of them takes over
				const rank = [...g.peers.keys()].filter(id => id !== g.owner && id < online.id).length;
				if (!online.on || t - g.lastSnap > (g.owner ? QUIET : 1100) + rank * 900) claim(g);
			}
			g.kind.tick?.(g, dt);
		}
	}
	return { open, close, spawn, drop, tick, update, onGame, mine, walk, chase, die, claim, groups, send: (g, m) => online.sendGame(g.gid, m) };
}
