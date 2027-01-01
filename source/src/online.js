// 온라인: other players in the same room, synced through a free public MQTT broker (no server).
// Every payload is encrypted with the world key, which comes from the game password: see door.js.
// Each client keeps its own NPCs/traffic; only players (position, car, weapon, shots, hits, chat) are shared.
import { tip as bodyTip } from './dive.js';
import { remotePose } from './skycar.js';
import { carLod, showHuman } from './perf.js';
import { LAMPS } from './headlights.js';
import { registerCar } from './assets.js';
import * as THREE from 'three';
import { dress, unpack } from './carlooks.js';
import * as MD from './models.js';
import { showVest } from './armor.js';
import * as AS from './assets.js';
import * as CU from './custom.js';
import * as MO from './motion.js';
import { Mqtt } from './mqtt.js';
import { door } from './door.js';
import { nameTag } from './names.js';
import { foreEnd } from './gunplay.js';
import { rayHuman } from './hitbox.js';
import { rayCar, rayObject } from './shapes.js';
import { raise } from './wheelie.js';

export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const QB = typeof location !== 'undefined' && new URLSearchParams(location.search).get('broker');
if (QB) BROKERS.splice(0, BROKERS.length, QB);
const ROOT = 'eungaecity/v2/';
const SEND_HZ = 8, TIMEOUT = 7, MAX_REMOTE = 24;
export const SERVERS = 3; // all in the same world (one ban list, ranking, time and weather), but only players on the same server meet
const DEAF = 7000; // ms without an echo
const HERE = 20, GONE = 50; // seconds: how often a player says which server they are on, and how long that is believed
const V3 = THREE.Vector3;
const r2 = v => Math.round(v * 100) / 100;
const lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const SHIRTS = ['#c0392b', '#2471a3', '#d4ac0d', '#7d3c98', '#17a589', '#e67e22', '#ec407a', '#5d6d7e', '#1e8449', '#f5f5f5'];
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export const cleanRoom = s => (s || '').trim().replace(/[#+/\s]+/g, '-').slice(0, 24) || '광장';

// ---- bans: one retained message per banned browser on <room>/b/<pid>; the newest timestamp wins, b:0 lifts it
// f:1 holds for everybody, a:1 leaves the browser without the tools of the developer code; both come from ctx.isTop() only
const PID_RE = /^[a-z0-9]{8,32}$/, PID_KEY = 'eungaecity_pid', BAN_KEY = 'eungaecity_bans';
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
function browserId() {
	let p = store.get(PID_KEY);
	if (!PID_RE.test(p || '')) { p = Array.from({ length: 16 }, () => Math.floor(Math.random() * 36).toString(36)).join(''); store.set(PID_KEY, p); }
	return p;
}

export function createOnline(ctx) {
	// ctx: { scene, camera, getLocal(), onHit(dmg, fromName, inCar, fromId, push: [vx, vz] when run over by a car), onChat(line), onStatus(), isAdmin(), onNetError(text), onBlocked() when online.blocked may have changed, shotFx(a, b, base, dist), onRank(browser id, record), onPlayerKill(), showName(remote) each frame, cabOf(id), sit(remote, cab), aboard(remote) = this player rides in his car, mate(remote) = same vehicle, carrying(), moved(dt) once everybody is in place (carpool.js) }
	const id = Math.random().toString(36).slice(2, 10);
	const remotes = new Map();
	const games = new Set(); // extra topics for the members of one game (bounty target, soldiers, islanders)
	let links = [], chain = Promise.resolve(), seq = 0, ways = [], wayT = 0, ticked = 0, root = '', base = '', room = '', server = 0, hereT = 0, askT = 0, name = '', sendT = 0, status = 'off', lastErr = '';
	const pid = browserId(), kept = new Map(); // kept: the retained messages of this session, topic -> message
	const online = () => status === 'on' && links.some(L => L.up);
	const bans = new Map(), pidOf = new Map(); // pid -> { b, t, n }, session id -> pid
	try { for (const [u, v] of Object.entries(JSON.parse(store.get(BAN_KEY)) || {})) if (PID_RE.test(u) && v && Number.isFinite(v.t)) bans.set(u, v); } catch { }
	let attempt = 0, errShown = false, staleBan = false; // staleBan: the room may still hold a ban of this browser that has been lifted here
	const isBanned = u => !!bans.get(u)?.b, isTop = () => !!ctx.isTop?.(), exempt = () => isTop() || !!ctx.isAdmin?.() && !bans.get(pid)?.f;
	// who is on which server: everyone says it on <room>/n, whatever server they are on. Browser id -> { n: name, v: server, t: when we heard it }
	const crowd = new Map();
	const srv = v => Number.isInteger(+v) && +v >= 1 && +v <= SERVERS ? +v : 1;
	const there = () => { const now = performance.now(); for (const [u, q] of crowd) if (now - q.t > GONE * 1000) crowd.delete(u); return crowd; };
	function onHere(m, k) {
		if (m.q) { if (online() && !askT) askT = .1 + Math.random() * .9; return; } // somebody wants to see the list; not all at once
		if (!PID_RE.test(m.u || '') || m.u === pid || isBanned(m.u)) return;
		const now = performance.now(), was = crowd.get(m.u); if (!m.v) { if (!crowd.delete(m.u)) return; }
		else crowd.set(m.u, { n: String(m.n || '???').slice(0, 12), v: srv(m.v), t: now, b: Array.isArray(m.b) ? m.b.filter(x => x >= 0 && x < BROKERS.length) : null, h: { ...was?.h, [k]: now }, away: !!m.a, ver: String(m.g || '').slice(0, 12) });
		wayT = 0; ctx.onCrowd?.(m.u);
	}
	const sayHere = () => pub(root + 'n', { u: pid, n: name, v: server, b: good().map(L => L.k), a: document.hidden ? 1 : undefined, g: ctx.version, i: id });
	document.addEventListener('visibilitychange', () => { if (online()) { hereT = HERE; sayHere(); } }); // a phone in the pocket stops the game: friends see that
	// This browser may not play at all, online or offline. It stays quiet until the password is in, because a lifted ban can't be read before that.
	const blocked = () => isBanned(pid) && door.open && !exempt();
	const netError = text => { if (!errShown) { errShown = true; ctx.onNetError?.(text); } };
	const myLook = () => ({ shirt: SHIRTS[hash(name) % SHIRTS.length] });

	function makeRemote(m) {
		const look = { shirt: m.l?.shirt || SHIRTS[hash(m.n || '') % SHIRTS.length], pants: '#253139', skin: MD.SKINS[hash(m.n || '') % MD.SKINS.length], hair: MD.HAIRS[hash(m.i) % MD.HAIRS.length] };
		const model = MD.makeHuman(look); ctx.scene.add(model);
		const r = { id: m.i, name: m.n || '???', look, model, tagY: 2, guns: {}, pos: new V3(...m.p), tgt: new V3(...m.p), vel: new V3(), yaw: m.y || 0, walkT: 0, k: 0, run: 0, aim: 0, last: performance.now(), car: null, carKey: '', hp: 100 };
		remotes.set(m.i, r);
		return r;
	}
	function dropRemote(r) {
		if (r.chute) ctx.scene.remove(r.chute); ctx.suitGone?.(r); ctx.gymGone?.(r);
		MO.reset(r); AS.releaseAvatar(r.model); ctx.scene.remove(r.model);
		if (r.car) ctx.scene.remove(r.car.obj);
		setCraft(r, null);
		remotes.delete(r.id);
		ctx.onStatus?.();
	}
	function setCar(r, c) {
		const key = c ? c.t + c.col + (c.tu || '') : '';
		if (key === r.carKey) return;
		const fit = () => { const q = r.car, V = q.V; if (!V.light && !V.dev && (c.tu || q.obj.userData.tuned)) { q.obj.userData.tuned = true; const f = () => dress(q.obj, V, unpack(c.tu, /^#[0-9a-f]{6}$/i.test(c.col) ? c.col : V.color)); f(); q.obj.userData.onReal = f; } }; // the detailed model comes later than the stand-in
		if (r.car && c && r.car.type === c.t && r.car.obj.userData.tuned) { r.carKey = key; fit(); return; } // changed in the workshop: the car stays
		if (r.car) { ctx.scene.remove(r.car.obj); r.car = null; }
		r.carKey = key;
		if (!c || !MD.VEHICLES[c.t]) return;
		const obj = MD.makeVehicle(c.t, c.col || MD.VEHICLES[c.t].color, { police: c.t === 'police' });
		registerCar(obj);
		const u = obj.userData;
		if (MD.VEHICLES[c.t].light) { ctx.scene.add(obj); r.car = { obj, a: c.a, vf: 0, throttle: 0, driver: 'npc', roll: 0, pos: r.pos, V: MD.VEHICLES[c.t] }; return; } // his own body rides it
		const occ = MD.makeOccupant(r.look); if (u.seat) occ.position.set(...MD.riderAt(u, u.V)); (u.body || obj).add(occ);
		ctx.scene.add(obj);
		r.car = { obj, type: c.t, a: c.a, vf: 0, roll: 0, pos: r.pos, V: MD.VEHICLES[c.t] }; fit();
	}

	// aircraft: [type, pitch, roll, colour, throttle]
	function setCraft(r, a) {
		const key = Array.isArray(a) ? a[0] + (a[3] || '') : '';
		if (key === (r.airKey || '')) return;
		if (r.air) { ctx.airGone?.(r.air); ctx.scene.remove(r.air); r.air.traverse(o => o.isMesh && o.geometry.dispose()); r.air = null; }
		r.airKey = key; if (key) { r.air = ctx.makeCraft?.(a[0], /^#[0-9a-f]{6}$/i.test(a[3]) ? a[3] : null) || null; if (r.air) ctx.scene.add(r.air); }
	}
	let onSince = 0;
	function onState(m) {
		if (!Array.isArray(m.p)) return;
		let r = remotes.get(m.i);
		if (!r) { if (remotes.size >= MAX_REMOTE) return; r = makeRemote(m); if (performance.now() - onSince > 6000) ctx.onChat?.(`🌐 ${r.name}님이 들어왔습니다`); /* whoever was here before us did not just come in */ ctx.onStatus?.(); }
		const now = performance.now(), sent = m.tm - r.s?.tm, dts = sent > .02 && sent < 1 ? sent : Math.max(.05, (now - r.last) / 1000); // tm: the sender's own clock, so uneven delivery does not look like uneven speed
		// indoors m.p is the street door (for the map and for older versions), m.rm says which room and where in it
		if (!(Array.isArray(m.rm) && typeof m.rm[0] === 'string' && m.rm.slice(1).length === 3 && m.rm.slice(1).every(Number.isFinite) && m.rm[1] > 6000 && m.rm[1] < 9000)) m.rm = null;
		const sameRoom = m.rm && r.s?.rm?.[0] === m.rm[0], op = sameRoom ? r.loc : r.tgt, np = m.rm ? new V3(...m.rm.slice(1)) : new V3(...m.p), fast = !!(MD.VEHICLES[m.c?.t]?.dev || MD.VEHICLES[m.c?.t]?.sky), flies = Array.isArray(m.as) && m.as[4] & 1;
		r.vel.copy(np).sub(op).divideScalar(dts); if (!!m.rm !== !!r.s?.rm || m.rm && !sameRoom) r.vel.set(0, 0, 0); if (r.vel.length() > (m.cr ? 700 : fast ? 1100 : flies ? 2400 : 120)) r.vel.set(0, 0, 0);
		if (!m.rm && np.distanceTo(r.pos) > (m.cr ? 250 : fast ? 500 : flies ? 600 : 40)) r.pos.copy(np);
		{ const a0 = r.s?.c?.a, a1 = m.c?.a; r.turn = a0 === undefined || a1 === undefined ? 0 : Math.max(-3, Math.min(3, Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) / dts)); }
		if (m.rm) { r.loc = np; r.tgt.set(...m.p); } else r.tgt.copy(np); r.last = now;
		r.s = m; if (typeof m.lk === 'string') r.lk = m.lk; r.hp = m.h ?? 100;
		setCar(r, m.c); setCraft(r, m.cr);
	}
	function onEvent(m) {
		if (m.t === 'chat') ctx.onChat?.(`${m.n}: ${String(m.x).slice(0, 120)}`, true);
		else if (m.t === 'bye') { const r = remotes.get(m.i); if (r) { ctx.onChat?.(`🌐 ${r.name}님이 나갔습니다`); dropRemote(r); } }
		else if (m.t === 'hit' && m.to === id) ctx.onHit?.(m.d, m.n, !!m.car, m.i, Array.isArray(m.ro) ? [+m.ro[0] || 0, +m.ro[1] || 0] : null, !!m.bo);
		else if (m.t === 'pay' && m.to === id) ctx.onPay?.(Math.max(0, Math.floor(+m.amt || 0)), m.n, m.i, String(m.memo || '').slice(0, 60));
		else if (m.t === 'dm' && m.to === id) ctx.onDM?.(m.n, String(m.x).slice(0, 200), m.i);
		else if (m.t === 'kill') { if (m.by === id) ctx.onPlayerKill?.(Math.min(1e12, Math.max(0, Math.floor(+m.amt || 0))), m.n); ctx.onChat?.(m.by === id ? `💀 ${m.n}님을 쓰러뜨렸습니다!` : `💀 ${m.byn || '누군가'} → ${m.n}`); }
		else if (ctx.onEvent?.(m)) { /* handled by game systems (crews, co-op, races) */ }
		else if (m.t === 'shot') { const s = remotes.get(m.i); if (s) s.flash = true; const a = new V3(...m.a), b = new V3(...m.b); ctx.shotFx?.(a, b, m.w, a.distanceTo(ctx.camera.position)); }
	}

	const record = m => { const q = { b: m.b ? 1 : 0, t: m.t, n: String(m.n || '').slice(0, 12) }; if (m.b && m.f) q.f = 1; if (m.a) q.a = 1; return q; };
	function applyBan(u, m) {
		if (!PID_RE.test(u) || !Number.isFinite(m.t)) return;
		const cur = bans.get(u); if (cur && cur.t >= m.t) { if (u === pid && m.b && !cur.b) staleBan = true; return; }
		bans.set(u, record(m));
		store.set(BAN_KEY, JSON.stringify(Object.fromEntries(bans)));
		if (u === pid) ctx.onBlocked?.();
		if (u === pid && m.a && isTop() && online()) { checkSelf(); return; }
		if (!m.b) return;
		if (u === pid) { if (links.length) checkSelf(); }
		else for (const r of [...remotes.values()]) if (pidOf.get(r.id) === u) { ctx.onChat?.(`🌐 ${r.name}님이 나갔습니다`); dropRemote(r); }
	}
	function setBan(u, n, b, { f = 0, a = bans.get(u)?.a } = {}) {
		if (!online() || !ctx.isAdmin?.() || !PID_RE.test(u || '')) return false;
		const cur = bans.get(u); if (!isTop() && (f || cur?.f || !a !== !cur?.a)) return false;
		const m = record({ b, f, a, t: Math.max(Date.now(), (cur?.t || 0) + 1), n });
		pubKept(root + 'b/' + u, m); applyBan(u, m);
		return true;
	}
	// a banned player only ever sees an ordinary network error; admins can't be locked out
	function checkSelf() {
		if (isTop()) { if (isBanned(pid) || bans.get(pid)?.a) setBan(pid, name, false, { a: 0 }); return; }
		if (!isBanned(pid)) return;
		if (exempt()) { setBan(pid, name, false); return; }
		closeAll();
		for (const r of [...remotes.values()]) dropRemote(r);
		status = 'lost'; netError('연결이 끊겼습니다 · 다시 접속 중…'); ctx.onStatus?.();
	}

	// the connection code (codes.js) lifts this browser's own ban: here at once, and in the room as soon as the server can be reached
	async function relink(rm) {
		await door.ready;
		if (!isBanned(pid)) return;
		const m = record({ ...bans.get(pid), b: 0, t: Math.max(Date.now(), (bans.get(pid)?.t || 0) + 1) });
		applyBan(pid, m); staleBan = true;
		await recheck(rm);
	}

	// ---------------------------------------------------------------- brokers
	// Players used to stop at the first broker that answered, and two who reached different ones never met. Now every game is connected to all it can
	// reach and listens to all of them, but sends the fast messages (`fast`) only where they are needed: on the first broker it has, and on another one
	// for everybody who does not have that. Each message of a player carries a number (z), so whatever arrives twice counts once.
	const up = () => links.filter(L => L.up);
	const good = () => { const L = up(), q = L.filter(l => l.ok); return q.length ? q : L; }; // the ones that also gave our own words back
	const say = (L, topic, bytes, retain) => L.c.publish(topic, bytes, retain);
	// encrypt, then publish; the chain keeps messages in the order they were sent
	function pub(topic, obj, { fast, retain, only } = {}) { const S_ = links; chain = chain.then(() => door.seal(topic, obj)).then(b => { for (const L of only ? [only] : fast ? route(S_) : S_) if (L.up || only) say(L, topic, b, retain); }).catch(e => console.warn(e)); }
	const pubFast = (topic, m) => pub(topic, { ...m, z: ++seq }, { fast: true });
	function pubKept(topic, obj) { kept.set(topic, obj); pub(topic, obj, { retain: true }); } // again on a broker that comes up later
	function reach() { // which brokers the fast messages go to
		there(); const mine = good().map(L => L.k); ways = mine.slice(0, 1); wayT = .5; if (!mine.length) return;
		const now = performance.now(), need = has => { if (has.length && !has.some(k => ways.includes(k))) { const k = mine.find(k => has.includes(k)); if (k !== undefined) ways.push(k); } };
		const late = h => BROKERS.map((_, k) => k).filter(k => now - (h?.[k] ?? -1e9) < 30e3); // versions before this one do not say where they are connected: where we heard them
		for (const q of crowd.values()) if (q.v === server) need(q.b || late(q.h));
		for (const r of remotes.values()) if (!crowd.get(pidOf.get(r.id))?.b) need(late(r.h));
	}
	const route = L => L.filter(q => { const on = ways.includes(q.k); if (on && q.up && !q.sent) q.sent = performance.now(); return on; });
	const last = new Map(); // session id -> { s: number of the newest state, e: numbers of the other messages }
	function twice(m, state) {
		if (!Number.isFinite(m.z)) return false; // an older version, which is on one broker only
		let q = last.get(m.i); if (!q) { if (last.size > 300) last.delete(last.keys().next().value); last.set(m.i, q = { s: 0, e: new Set(), bye: 0 }); }
		if (m.z <= q.bye) return true;
		if (state) { if (m.z <= q.s) return true; q.s = m.z; return false; }
		if (q.e.has(m.z)) return true; q.e.add(m.z); if (q.e.size > 600) q.e.delete(q.e.values().next().value); if (m.t === 'bye') q.bye = m.z; return false;
	}

	async function connect(nm, rm, sv = 1) {
		leave(true);
		const my = ++attempt;
		await door.ready;
		if (my !== attempt) return false;
		name = (nm || '').trim().slice(0, 12) || '플레이어' + id.slice(0, 3); room = cleanRoom(rm); server = srv(sv);
		status = 'connecting'; ctx.onStatus?.();
		const top = ROOT + await door.topic(room) + '/';
		if (my !== attempt || status !== 'connecting') return false;
		if (root !== top) kept.clear();
		root = top; base = server > 1 ? root + 'v' + server + '/' : root; // the first server is where versions without servers play
		if (blocked()) { status = 'fail'; netError('온라인에 접속하지 못했습니다'); ctx.onStatus?.(); return false; } // recheck() notices when the ban is lifted
		links = BROKERS.map((url, k) => ({ url, k, up: false, wait: 4, seen: new Map(), sent: 0 }));
		const first = await new Promise(done => { let n = links.length; for (const L of links) open(L, my).then(ok => { if (ok) done(true); else if (!--n) done(false); }); });
		if (first) return true;
		if (my !== attempt || status !== 'connecting') return false;
		links = []; attempt++; status = 'fail'; netError('온라인에 접속하지 못했습니다'); ctx.onStatus?.();
		return false;
	}
	// one broker; true once we are in the room there. It is tried again for as long as this connection lasts.
	async function open(L, my) {
		const c = L.c = new Mqtt(L.url, { clientId: 'ec-' + id + '-' + Math.random().toString(36).slice(2, 6) }), at = base, stale = () => my !== attempt || L.c !== c;
		const again = () => { if (stale() || L.timer) return; if (L.upAt && performance.now() - L.upAt > 30e3) L.wait = 4; L.upAt = 0; L.timer = setTimeout(() => { L.timer = 0; if (!stale()) open(L, my); }, L.wait * 1000); L.wait = Math.min(60, L.wait * 2); };
		L.up = L.ok = false; L.sent = L.echo = 0; L.seen = new Map();
		try { await c.connect(); } catch (e) { lastErr = e.message; again(); return false; }
		if (stale()) { c.close(); return false; } // left while connecting
		let inbox = Promise.resolve();
		c.onmessage = (topic, bytes) => { const m = door.unseal(topic, bytes); inbox = inbox.then(async () => receive(topic, await m)).catch(e => console.warn(e)); };
		const receive = (topic, m) => {
			if (!m || stale()) return;
			if (/^\/[brw](\/|$)/.test(topic.slice(root.length - 1))) L.seen.set(topic, Math.max(L.seen.get(topic) || 0, +m.t || 0));
			if (topic.startsWith(root + 'b/')) { applyBan(topic.slice(root.length + 2), m); return; }
			if (topic.startsWith(root + 'r/')) { ctx.onRank?.(topic.slice(root.length + 2), m); return; }
			if (topic === root + 'w') { ctx.onWorld?.(m); return; }
			if (topic === root + 'n') { if (m.i !== id) onHere(m, L.k); else { L.echo = performance.now(); if (!L.ok && L.up) { L.ok = true; hereT = wayT = 0; } } return; }
			if (topic.startsWith(root + 'm/' + pid + '/')) { ctx.onMail?.(topic.slice(root.length + pid.length + 3), m); return; }
			if (m.i === id) { L.echo = performance.now(); return; }
			const state = topic.endsWith('/s');
			if (!L.up || !m.i || twice(m, state)) return;
			if (m.u) pidOf.set(m.i, m.u);
			if (isBanned(pidOf.get(m.i))) return;
			if (/^(chat|dm|cinv)$/.test(m.t) && ctx.muted?.(pidOf.get(m.i))) return;
			if (state) { onState(m); const r = remotes.get(m.i); if (r) (r.h ||= {})[L.k] = performance.now(); } else if (topic.startsWith(at + 'g/')) ctx.onGame?.(topic.slice(at.length + 2), m); else onEvent(m);
		};
		c.onclose = () => { if (stale()) return; L.up = false; again(); changedLinks(); };
		// read the ban list before showing up in the room
		c.subscribe(root + 'b/+'); c.subscribe(root + 'w');
		const until = performance.now() + 800;
		while (performance.now() < until && !L.seen.has(root + 'b/' + pid)) await sleep(50);
		if (stale()) { c.close(); return false; }
		if (!c.connected) { lastErr = 'closed'; again(); return false; }
		if (isBanned(pid) && !exempt()) { checkSelf(); return false; }
		if (staleBan) { staleBan = false; pubKept(root + 'b/' + pid, bans.get(pid)); pub(root + 'b/' + pid, bans.get(pid), { retain: true, only: L }); }
		L.up = true; L.upAt = performance.now();
		c.subscribe(at + 's'); c.subscribe(at + 'e'); c.subscribe(root + 'r/+'); c.subscribe(root + 'n'); c.subscribe(root + 'm/' + pid + '/+'); for (const g of games) c.subscribe(at + 'g/' + g);
		// public brokers may forget retained messages, and one that was away missed them: put back what is newer here; admins do it for every ban
		setTimeout(() => {
			if (stale() || !L.up) return;
			const old = (t, m) => !((L.seen.get(t) || 0) >= (m.t || Infinity));
			if (ctx.isAdmin?.()) for (const [u, v] of bans) if (old(root + 'b/' + u, v)) pub(root + 'b/' + u, v, { retain: true, only: L });
			for (const [t, m] of kept) if (old(t, m)) pub(t, m, { retain: true, only: L });
		}, 4000);
		changedLinks(); pub(root + 'n', { q: 1, i: id }, { only: L }); checkSelf();
		return my === attempt;
	}
	// a broker came or went: we are online as long as one is left
	function changedLinks() {
		const n = up().length; reach();
		if (n && status !== 'on') {
			errShown = false; status = 'on'; ctx.onStatus?.();
			onSince = ticked = performance.now(); ctx.onChat?.(`🌐 ${server}서버에 접속했습니다 · 채팅은 폰에서 (키보드: Enter)`);
			sendT = 0;
		} else if (!n && status === 'on') { status = 'lost'; for (const r of [...remotes.values()]) dropRemote(r); netError('연결이 끊겼습니다 · 다시 접속 중…'); ctx.onStatus?.(); return; }
		if (n) hereT = 0;
	}
	// read this browser's own ban without joining: for offline players, and to notice a lifted ban. true when a broker was reached
	async function recheck(rm) {
		await door.ready;
		if (online() || !door.open) return false;
		const top = ROOT + await door.topic(cleanRoom(rm)) + '/', topic = top + 'b/' + pid, list = top + 'n', lift = staleBan;
		const got = await Promise.all(BROKERS.map(async (url, k) => {
			const c = new Mqtt(url, { clientId: 'eb-' + Math.random().toString(36).slice(2, 12) });
			try { await c.connect(); } catch { return false; }
			c.onmessage = async (t, bytes) => { const m = (t === topic || t === list) && await door.unseal(t, bytes); if (m) t === list ? onHere(m, k) : applyBan(pid, m); };
			c.subscribe(topic); c.subscribe(list); c.publish(list, await door.seal(list, { q: 1 })); await sleep(2000);
			if (staleBan || lift) { c.publish(topic, await door.seal(topic, bans.get(pid)), true); await sleep(600); }
			c.close();
			return true;
		}));
		if (got.some(Boolean)) staleBan = false;
		return got.some(Boolean);
	}
	function closeAll() { const L = links; attempt++; links = []; ways = []; for (const q of L) { clearTimeout(q.timer); q.up = false; } setTimeout(() => { for (const q of L) q.c?.close(); }, 100); }
	function leave(silent) {
		if (links.length) {
			if (online()) { const L = up(), e = base + 'e', n = root + 'n', bye = { i: id, n: name, t: 'bye', z: ++seq }; chain = chain.then(async () => { for (const [t, m] of [[e, bye], [n, { u: pid, n: name, v: 0 }]]) { const b = await door.seal(t, m); for (const q of L) say(q, t, b); } }).catch(() => { }); }
			closeAll();
		}
		for (const r of [...remotes.values()]) dropRemote(r);
		if (status !== 'off' && !silent) ctx.onChat?.('🌐 오프라인으로 전환했습니다');
		status = 'off'; ctx.onStatus?.();
	}
	function emit(ev) { if (online()) pubFast(base + 'e', { i: id, n: name, ...ev }); }

	function update(dt) {
		if (!online()) return;
		const now = performance.now();
		if (now - ticked > 2500) { for (const L of links) L.sent = 0; for (const r of remotes.values()) r.last = now; hereT = 0; } ticked = now; // the game stood still (a phone in the pocket): nobody else is to blame
		if ((hereT -= dt) <= 0 || askT > 0 && (askT -= dt) <= 0) { hereT = HERE; askT = 0; sayHere(); }
		if ((wayT -= dt) <= 0) {
			reach();
			// our own messages come back from the broker; when they stop, the line is dead, long before the socket notices
			for (const L of links) if (!ways.includes(L.k)) L.sent = 0; else if (L.up && L.sent && now - Math.max(L.sent, L.echo) > DEAF) L.c.dead();
			if (!online()) return;
		}
		// send own state
		if ((sendT -= dt) <= 0) {
			sendT = 1 / (ctx.carrying?.() ? 14 : SEND_HZ); // smoother for the people in the car
			const L = ctx.getLocal();
			const m = { i: id, u: pid, n: name, p: L.p.map(r2), y: r2(L.yaw), k: r2(L.k), r: r2(L.run), a: r2(L.aim), g: L.ground ? 1 : 0, w: L.weapon, wb: L.weaponBase, pc: r2(L.pitch), d: L.dead ? 1 : 0, h: Math.round(L.health), l: myLook() };
			if (ctx.isAdmin?.()) m.ad = 1;
			if (L.x) Object.assign(m, L.x);
			if (L.car) m.c = { t: L.car.type, col: L.car.color, sr: L.car.siren ? 1 : 0, a: r2(L.car.a), vf: r2(L.car.vf), st: r2(L.car.steer || 0), lt: L.car.lamp, wh: L.car.wh > .01 ? r2(L.car.wh) : undefined, q: L.car.q, tu: L.car.tu, no: L.car.nosOn ? 1 : undefined, ti: Math.abs(L.car.tilt || 0) > .03 ? r2(L.car.tilt) : undefined }; if (L.car?.pedal) m.c.th = 1; if (L.car?.ctl) Object.assign(m.c, L.car.ctl);
			if (ctx.carrying?.()) m.tm = Math.round(now) / 1000;
			pubFast(base + 's', m);
		}
		// animate remotes
		const cam = ctx.camera.position, riding = [];
		for (const r of [...remotes.values()]) {
			if ((now - r.last) / 1000 > TIMEOUT) { ctx.onChat?.(`🌐 ${r.name}님의 연결이 끊겼습니다`); dropRemote(r); continue; }
			const m = r.s || {}, age = Math.min(.35, (now - r.last) / 1000);
			const inn = m.rm ? ctx.seen?.(m.rm[0], r.loc.clone().addScaledVector(r.vel, age)) || null : null, want = inn ? inn[0] : r.tgt.clone().addScaledVector(r.vel, m.rm ? 0 : age), way = inn ? inn[2] : 0, myaw = (m.ry ?? m.y ?? r.yaw) + (inn ? inn[1] : 0);
			if (way !== (r.way || 0) || inn && r.pos.distanceTo(want) > 12) { r.pos.copy(want); r.yaw = myaw; } r.way = way; r.inn = way === 1; r.hid = !!m.rm && !inn; // somebody in another room or on another floor is not to be seen
			const before = r.pos.clone();
			const near_ = r.car && ctx.aboard?.(r); if (near_) { const q = r.glide ||= { v: r.vel.clone(), w: 0 }, e = 1 - Math.exp(-7 * dt); q.v.lerp(r.vel, e); q.w += (r.turn - q.w) * e; r.pos.addScaledVector(q.v, dt); } else r.glide = null; // sitting in it, every jerk shows
			r.pos.lerp(want, 1 - Math.exp(-(near_ ? 3.5 : 12) * dt));
			if (Array.isArray(m.rd) && !r.car && !r.air) { const cab = ctx.cabOf?.(m.rd[0]); if (cab) { riding.push([r, cab]); continue; } }
			const moved = Math.hypot(r.pos.x - before.x, r.pos.z - before.z) / Math.max(dt, 1e-4);
			if (r.air) {
				const o = r.air, u = o.userData, [, p = 0, ro = 0, , th = 0] = m.cr || [];
				r.yaw = lerpA(r.yaw, m.y ?? r.yaw, 1 - Math.exp(-12 * dt)); r.ap = (r.ap || 0) + (p - (r.ap || 0)) * Math.min(1, dt * 10); r.ar = (r.ar || 0) + (ro - (r.ar || 0)) * Math.min(1, dt * 10);
				o.position.copy(r.pos); o.rotation.set(0, 0, 0); o.rotateY(r.yaw); o.rotateX(-r.ap); o.rotateZ(r.ar); o.visible = cam.distanceTo(r.pos) < 1500;
				if (u.rotor) { u.rotor.rotation.y += 32 * dt; u.tail.rotation.x += 40 * dt; } if (u.prop) u.prop.rotation.z += 40 * dt; u.glow?.color.setHSL(.07, 1, .3 + th * .35);
				ctx.airTick?.(r, dt); r.model.visible = false; r.tagY = 5;
			} else if (r.car) {
				const o = r.car.obj, u = o.userData, c = m.c || {};
				if (near_) r.car.a += r.glide.w * dt; r.car.a = lerpA(r.car.a, (c.a ?? r.car.a) + (near_ ? r.turn * age : 0), 1 - Math.exp(-(near_ ? 6 : 12) * dt)); r.car.vf = c.vf || 0;
				r.car.nosOn = !!c.no; r.car.tilt = (r.car.tilt || 0) + (Math.max(-.7, Math.min(.7, +c.ti || 0)) - (r.car.tilt || 0)) * (1 - Math.exp(-8 * dt)); o.position.copy(r.pos); o.rotation.set(-r.car.tilt, r.car.a, 0, 'YXZ'); if (r.car.V.sky) remotePose(o, r.car, c.q, dt);
				if (r.car.V.bike) { const w = Math.max(0, Math.min(1.15, +c.wh || 0)); r.car.wh = (r.car.wh || 0) + (w - (r.car.wh || 0)) * (1 - Math.exp(-10 * dt)); if (!w && r.car.wh < .004) r.car.wh = 0; raise(o, r.car.a, r.car.wh); }
				ctx.carCtl?.(r.car, c);
				if (u.head) { r.car.lamp = LAMPS[c.lt] ? c.lt : undefined; const k = ctx.lamp(r.car); u.head.emissiveIntensity = LAMPS[k].glass; u.tail.emissiveIntensity = k ? 1.6 : .3; ctx.dazzle(r.car, k); }
				for (const w of u.wheels || []) { w.spin.rotation.x += (c.vf || 0) / (r.car.V.wr || .33) * dt; if (w.front) w.pivot.rotation.y = -(c.st || 0); }
				if (u.siren) { const on = c.sr && Math.floor(now / 170) % 2; u.siren.r.emissiveIntensity = c.sr ? (on ? 12 : .5) : 0; u.siren.b.emissiveIntensity = c.sr ? (on ? .5 : 12) : 0; }
				r.model.visible = false; if (r.car.V.light) { const q = r.car; q.vf = c.vf || 0; q.throttle = c.th || 0; q.steerA = (c.st || 0) * .5 / (1 + Math.abs(q.vf) * .035); const want = Math.max(-.6, Math.min(.6, Math.atan(q.vf * q.vf * Math.tan(q.steerA) / q.V.wb / 9.81))); q.roll = (q.roll || 0) + (want - (q.roll || 0)) * (1 - Math.exp(-6 * dt)); for (const w of u.wheels) if (w.front) w.pivot.rotation.y = -q.steerA; u.move(q, dt); r.model.visible = true; ctx.ride?.(q, r.model); }
				o.userData.camD = cam.distanceTo(r.pos); carLod(o, cam.distanceTo(r.pos) > 50);
				r.tagY = (r.car.V.H || 1.5) + .5;
			} else {
				r.yaw = lerpA(r.yaw, myaw, 1 - Math.exp(-14 * dt));
				r.walkT += dt * Math.min(moved, 9) * 2.9;
				r.k += ((m.k ?? 0) - r.k) * Math.min(1, dt * 10); r.run += ((m.r ?? 0) - r.run) * Math.min(1, dt * 6); r.aim += ((m.a ?? 0) - r.aim) * Math.min(1, dt * 14);
				const h = r.model, sp = ctx.suitPose?.(r, m), gp = ctx.gunpoint?.(r, m, dt), cp = ctx.coverPose?.(r, m, dt); h.visible = !r.hid && cam.distanceTo(r.pos) < 260; if (!h.userData.rig) showHuman(h, cam.distanceTo(r.pos) < 25 ? 'near' : 'far');
				const near = h.visible && cam.distanceTo(r.pos) < (ctx.avDist?.() || 0); if (near) { AS.wantAvatarIdx(h, m.bd ?? hash(m.n || '') % AS.CITIZENS.length, true); if (h.userData.rig) CU.put(h, r.lk, m.ad, now / 1000, AS); if (h.userData.rig) AS.avatarShadow(h, cam.distanceTo(r.pos) < 30); } else if (h.userData.rig) AS.releaseAvatar(h);
				h.position.copy(r.pos); h.rotation.set(0, r.yaw, 0); const dv = m.sw && +m.dv ? Math.max(-1.3, Math.min(1.3, +m.dv)) : 0; r.dv = dv ? (r.dv || 0) + (dv - (r.dv || 0)) * (1 - Math.exp(-6 * dt)) : 0; bodyTip(h, r.dv);
				const gest = ctx.gest?.(r, m), fm = m.fm || r.bend ? ctx.farmPose?.(r, m) : null, gy = ctx.gymPose?.(r, m), wt = !m.fm && m.w && m.w !== 'fist' && !m.sw && !gest ? m.w : null;
				if (wt && !r.guns[wt] && h.userData.handR) { const gun = AS.registerGun(MD.makeGun(wt, true), wt); gun.position.set(0, -.08, .02); gun.rotation.set(Math.PI / 2, 0, 0); h.userData.handR.add(gun); r.guns[wt] = gun; }
				for (const t in r.guns) r.guns[t].visible = t === wt;
				const rl = wt && cam.distanceTo(r.pos) < 60 ? ctx.handle?.(r, r.guns[wt], wt, !!m.rl, dt) : null; if (r.flash) { r.flash = false; MO.shot(r); }
				const melee = m.wb === 'melee'; if ((m.pn || 0) > (r.pn || 0) + .3) r.punch = 1; r.pn = m.pn || 0; r.punch = Math.max(0, (r.punch || 0) - dt * 2.5);
				r.fall = m.fl ? Math.max(.01, r.fall > 0 ? r.fall - dt : m.fl) : 0; const lying = m.d || m.fl;
				if (!(cam.distanceTo(r.pos) < 60 && AS.motion(h, { k: r.k, run: r.run, aim: r.aim, pitch: m.pc, punch: r.punch, melee, blade: melee && m.w !== 'bat' && m.w !== 'pipe', gun: wt && !melee && m.wb !== 'throw' ? m.wb : null, reload: m.rl, rl, fore: foreEnd(wt), air: !m.g, dead: !!m.d, quick: true, fall: r.fall, swim: m.sw, gest, near: cam.distanceTo(r.pos) < 10, ...cp, ...sp, ...fm, ...gy, ...gp }))) MD.poseHuman(h, { t: r.walkT, k: r.k, run: r.run, aim: r.aim, pitch: m.pc, twoHand: !!wt && !MD.oneHanded(m.wb), air: !m.g, ...cp, ...fm, ...gp }), lying && (h.rotation.x = -Math.PI / 2, h.position.y += .15);
				if (!lying) ctx.coverRoll?.(r); ctx.gymDone?.(r); if (!!m.ch !== !!r.chute) { if (m.ch) ctx.scene.add(r.chute = ctx.makeChute()); else { ctx.scene.remove(r.chute); r.chute = null; } } if (r.chute) { r.chute.position.copy(r.pos); r.chute.rotation.y = r.yaw; h.visible = cam.distanceTo(r.pos) < 600; }
				showVest(h, cam.distanceTo(r.pos) < 60 && !sp ? m.av : 0);
				r.tagY = m.d ? .8 : 2;
			}
			ctx.suit?.(r, dt, r.hid ? 1e5 : cam.distanceTo(r.pos)); if (!r.hid) ctx.showName?.(r);
		}
		for (const [r, cab] of riding) { // passengers, once every vehicle is in its place
			const h = r.model, d = cam.distanceTo(cab.pos); r.pos.copy(cab.pos); h.visible = d < 90; r.tagY = (cab.V.H || 1.5) + .5 + r.s.rd[1] * .32;
			if (h.visible) {
				if (!h.userData.rig) showHuman(h, d < 25 ? 'near' : 'far'); if (d < Math.min(60, ctx.avDist?.() || 0)) AS.wantAvatarIdx(h, r.s.bd ?? hash(r.s.n || '') % AS.CITIZENS.length, true); else if (h.userData.rig) AS.releaseAvatar(h); if (h.userData.rig) CU.put(h, r.lk, r.s.ad, now / 1000, AS);
				for (const t in r.guns) r.guns[t].visible = false; r.k = r.run = r.aim = r.fall = 0; showVest(h, 0); if (r.chute) { ctx.scene.remove(r.chute); r.chute = null; }
				ctx.sit(r, cab);
			}
			ctx.showName?.(r);
		}
		ctx.moved?.(dt);
	}

	// ray vs remote players (for PvP shooting): returns { t, remote, car }
	function rayHit(o, d, maxT, fat = .012) { // fat: wider limbs, for fists and touch screens
		let best = { t: maxT };
		for (const r of remotes.values()) {
			if (r.s?.d || r.hid || ctx.mate?.(r) || r.s?.rd && !r.car && ctx.cabOf?.(r.s.rd[0]) && !ctx.exposed?.(r)) continue; // people inside a car are behind its bodywork
			if (r.air) { const h = rayObject(r.air, o, d, best.t); if (h) best = { t: h.t, remote: r, air: true }; }
			else if (r.car) { const t = rayCar(r.car.V, r.car.obj.userData, r.pos, r.car.a, o, d, best.t); if (t < best.t) best = { t, remote: r, car: true }; }
			else { const h = rayHuman(r.model, r.pos, o, d, best.t, 1, fat); if (h) best = { t: h.t, remote: r, head: h.zone === 'head' }; }
		}
		return best.remote ? best : null;
	}

	return {
		id, connect, leave, update, rayHit, recheck, relink,
		get blocked() { return blocked(); },
		get on() { return online(); }, get status() { return status; }, get room() { return room; }, get server() { return server; },
		// how many play on a server; on our own one the players in sight count too, because older versions do not say where they are
		count: v => { const n = [...there().values()].filter(q => q.v === v).length; return online() && v === server ? Math.max(n, remotes.size) + 1 : n; },
		where: u => there().get(u)?.v || 0,
		away: u => !!there().get(u)?.away, version: u => there().get(u)?.ver || '', near: u => [...remotes.values()].find(r => pidOf.get(r.id) === u) || null,
		brokers: () => up().map(L => L.k),
		crowd: () => [...there()].map(([u, q]) => ({ u, n: q.n, v: q.v })),
		// a letter of friends.js: it waits at the broker for a player who is away
		mail: (u, m) => { if (online() && PID_RE.test(u)) pubKept(root + 'm/' + u + '/' + pid, m); }, get name() { return name; }, get error() { return lastErr; },
		nameTag, pid, pidOf: r => pidOf.get(r.id), isBanned,
		putRank: (u, m) => { if (online()) pubKept(root + 'r/' + u, m); },
		putWorld: m => { if (online()) pubKept(root + 'w', m); },
		subGame: g => { games.add(g); for (const L of up()) L.c.subscribe(base + 'g/' + g); }, unsubGame: g => { games.delete(g); for (const L of up()) L.c.unsubscribe(base + 'g/' + g); },
		sendGame: (g, m) => { if (online()) pubFast(base + 'g/' + g, { i: id, n: name, ...m }); },
		emit: ev => { if (!online()) return false; emit(ev); return true; },
		remotes: () => [...remotes.values()],
		positions: () => [...remotes.values()].map(r => r.pos),
		players: () => [...remotes.values()].map(r => r.name),
		chat: text => { text = String(text).trim().slice(0, 120); if (!text || !online()) return false; emit({ t: 'chat', x: text }); ctx.onChat?.(`${name}: ${text}`, true); return true; },
		hit: (r, dmg, car, boom) => emit({ t: 'hit', to: r.id, d: Math.round(dmg), car: car ? 1 : 0, bo: boom ? 1 : undefined }),
		runOver: (r, dmg, vel) => emit({ t: 'hit', to: r.id, d: Math.round(dmg), car: 0, ro: [r2(vel.x), r2(vel.y)] }),
		shot: (a, b, w) => emit({ t: 'shot', a: [a.x, a.y, a.z].map(r2), b: [b.x, b.y, b.z].map(r2), w }),
		killed: (byId, byName, amt = 0) => emit({ t: 'kill', by: byId, byn: byName, amt }), // amt: the cash the killer takes
		// money transfer to another online player (caller deducts own cash first)
		pay: (toName, amt, memo = '') => { const r = [...remotes.values()].find(r => r.name === toName || r.id === toName); if (!r || !online() || !(amt > 0)) return false; emit({ t: 'pay', to: r.id, amt: Math.floor(amt), memo }); return true; },
		dm: (toName, text) => { const r = [...remotes.values()].find(r => r.name === toName || r.id === toName); if (!r || !online()) return false; emit({ t: 'dm', to: r.id, x: String(text).slice(0, 200) }); return true; },
		// admin moderation (r = one of remotes()); canBan is false for admins (unless isTop) and for old clients that send no browser id
		canBan: r => PID_RE.test(pidOf.get(r.id) || '') && (!r.s?.ad || isTop()),
		ban: r => setBan(pidOf.get(r.id), r.name, true, { f: r.s?.ad ? 1 : 0 }),
		unban: u => setBan(u, bans.get(u)?.n || '', false),
		get plain() { return !!bans.get(pid)?.a; }, // without the tools of the developer code, whatever is typed
		banId: (u, n) => setBan(u, n, true, { f: 1 }),
		setPlain: (u, n, on) => setBan(u, n, isBanned(u), { f: bans.get(u)?.f || 0, a: on ? 1 : 0 }),
		plains: () => isTop() ? [...bans].filter(([, v]) => v.a).map(([u, v]) => ({ pid: u, name: v.n || '???' })) : [],
		banned: () => [...bans].filter(([, v]) => v.b && (!v.f || isTop())).map(([u, v]) => ({ pid: u, name: v.n || '???' })),
		remoteIdByName: n => [...remotes.values()].find(r => r.name === n)?.id,
	};
}
