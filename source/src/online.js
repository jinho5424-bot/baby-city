// 온라인: other players in the same room, synced through a free public MQTT broker (no server).
// Every payload is encrypted with the world key, which comes from the game password: see door.js.
// Each client keeps its own NPCs/traffic; only players (position, car, weapon, shots, hits, chat) are shared.
import { carLod, showHuman } from './perf.js';
import { LAMPS } from './headlights.js';
import { registerCar } from './assets.js';
import * as THREE from 'three';
import * as MD from './models.js';
import { showVest } from './armor.js';
import * as AS from './assets.js';
import * as CU from './custom.js';
import * as MO from './motion.js';
import { Mqtt } from './mqtt.js';
import { door } from './door.js';
import { nameTag } from './names.js';
import { rayHuman } from './hitbox.js';
import { rayCar, rayObject } from './shapes.js';
import { raise } from './wheelie.js';

export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const QB = typeof location !== 'undefined' && new URLSearchParams(location.search).get('broker');
if (QB) BROKERS.unshift(QB);
const ROOT = 'eungaecity/v2/';
const SEND_HZ = 8, TIMEOUT = 7, MAX_REMOTE = 24;
export const SERVERS = 3; // all in the same world (one ban list, ranking, time and weather), but only players on the same server meet
const HERE = 20, GONE = 50; // seconds: how often a player says which server they are on, and how long that is believed
const V3 = THREE.Vector3;
const r2 = v => Math.round(v * 100) / 100;
const lerpA = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const SHIRTS = ['#c0392b', '#2471a3', '#d4ac0d', '#7d3c98', '#17a589', '#e67e22', '#ec407a', '#5d6d7e', '#1e8449', '#f5f5f5'];
const hash = s => { let h = 7; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };
export const cleanRoom = s => (s || '').trim().replace(/[#+/\s]+/g, '-').slice(0, 24) || '광장';

// ---- bans: one retained message per banned browser on <room>/b/<pid>; the newest timestamp wins, b:0 lifts it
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
	let cli = null, root = '', base = '', room = '', server = 0, hereT = 0, askT = 0, name = '', sendT = 0, status = 'off', lastErr = '';
	const pid = browserId();
	const bans = new Map(), pidOf = new Map(); // pid -> { b, t, n }, session id -> pid
	try { for (const [u, v] of Object.entries(JSON.parse(store.get(BAN_KEY)) || {})) if (PID_RE.test(u) && v && Number.isFinite(v.t)) bans.set(u, v); } catch { }
	let banSeen = new Set(), attempt = 0, errShown = false, staleBan = false; // staleBan: the room may still hold a ban of this browser that has been lifted here
	const isBanned = u => !!bans.get(u)?.b;
	// who is on which server: everyone says it on <room>/n, whatever server they are on. Browser id -> { n: name, v: server, t: when we heard it }
	const crowd = new Map();
	const srv = v => Number.isInteger(+v) && +v >= 1 && +v <= SERVERS ? +v : 1;
	const there = () => { const now = performance.now(); for (const [u, q] of crowd) if (now - q.t > GONE * 1000) crowd.delete(u); return crowd; };
	function onHere(m) {
		if (m.q) { if (cli && !askT) askT = .1 + Math.random() * .9; return; } // somebody wants to see the list; not all at once
		if (!PID_RE.test(m.u || '') || m.u === pid || isBanned(m.u)) return;
		if (m.v) crowd.set(m.u, { n: String(m.n || '???').slice(0, 12), v: srv(m.v), t: performance.now() }); else crowd.delete(m.u);
		ctx.onCrowd?.(m.u);
	}
	const sayHere = v => pub(cli, root + 'n', { u: pid, n: name, v });
	// This browser may not play at all, online or offline. It stays quiet until the password is in, because a lifted ban can't be read before that.
	const blocked = () => isBanned(pid) && door.open && !ctx.isAdmin?.();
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
		if (r.chute) ctx.scene.remove(r.chute); ctx.suitGone?.(r);
		MO.reset(r); AS.releaseAvatar(r.model); ctx.scene.remove(r.model);
		if (r.car) ctx.scene.remove(r.car.obj);
		setCraft(r, null);
		remotes.delete(r.id);
		ctx.onStatus?.();
	}
	function setCar(r, c) {
		const key = c ? c.t + c.col : '';
		if (key === r.carKey) return;
		if (r.car) { ctx.scene.remove(r.car.obj); r.car = null; }
		r.carKey = key;
		if (!c || !MD.VEHICLES[c.t]) return;
		const obj = MD.makeVehicle(c.t, c.col || MD.VEHICLES[c.t].color, { police: c.t === 'police' });
		registerCar(obj);
		const u = obj.userData;
		if (MD.VEHICLES[c.t].light) { ctx.scene.add(obj); r.car = { obj, a: c.a, vf: 0, throttle: 0, driver: 'npc', roll: 0, pos: r.pos, V: MD.VEHICLES[c.t] }; return; } // his own body rides it
		const occ = MD.makeOccupant(r.look); if (u.seat) occ.position.set(...MD.riderAt(u, u.V)); (u.body || obj).add(occ);
		ctx.scene.add(obj);
		r.car = { obj, a: c.a, vf: 0, roll: 0, pos: r.pos, V: MD.VEHICLES[c.t] };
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
		const np = new V3(...m.p), fast = !!MD.VEHICLES[m.c?.t]?.dev, flies = Array.isArray(m.as) && m.as[4] & 1;
		r.vel.copy(np).sub(r.tgt).divideScalar(dts); if (r.vel.length() > (m.cr ? 700 : fast ? 1100 : flies ? 2400 : 120)) r.vel.set(0, 0, 0);
		if (np.distanceTo(r.pos) > (m.cr ? 250 : fast ? 500 : flies ? 600 : 40)) r.pos.copy(np);
		{ const a0 = r.s?.c?.a, a1 = m.c?.a; r.turn = a0 === undefined || a1 === undefined ? 0 : Math.max(-3, Math.min(3, Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) / dts)); }
		r.tgt.copy(np); r.last = now;
		r.s = m; if (typeof m.lk === 'string') r.lk = m.lk; r.hp = m.h ?? 100;
		setCar(r, m.c); setCraft(r, m.cr);
	}
	function onEvent(m) {
		if (m.t === 'chat') ctx.onChat?.(`${m.n}: ${String(m.x).slice(0, 120)}`, true);
		else if (m.t === 'bye') { const r = remotes.get(m.i); if (r) { ctx.onChat?.(`🌐 ${r.name}님이 나갔습니다`); dropRemote(r); } }
		else if (m.t === 'hit' && m.to === id) ctx.onHit?.(m.d, m.n, !!m.car, m.i, Array.isArray(m.ro) ? [+m.ro[0] || 0, +m.ro[1] || 0] : null);
		else if (m.t === 'pay' && m.to === id) ctx.onPay?.(Math.max(0, Math.floor(+m.amt || 0)), m.n, m.i, String(m.memo || '').slice(0, 60));
		else if (m.t === 'dm' && m.to === id) ctx.onDM?.(m.n, String(m.x).slice(0, 200), m.i);
		else if (m.t === 'kill') { if (m.by === id) ctx.onPlayerKill?.(); ctx.onChat?.(m.by === id ? `💀 ${m.n}님을 쓰러뜨렸습니다!` : `💀 ${m.byn || '누군가'} → ${m.n}`); }
		else if (ctx.onEvent?.(m)) { /* handled by game systems (crews, co-op, races) */ }
		else if (m.t === 'shot') { const s = remotes.get(m.i); if (s) s.flash = true; const a = new V3(...m.a), b = new V3(...m.b); ctx.shotFx?.(a, b, m.w, a.distanceTo(ctx.camera.position)); }
	}

	function applyBan(u, m) {
		if (!PID_RE.test(u) || !Number.isFinite(m.t)) return;
		banSeen.add(u);
		const cur = bans.get(u); if (cur && cur.t >= m.t) { if (u === pid && m.b && !cur.b) staleBan = true; return; }
		bans.set(u, { b: m.b ? 1 : 0, t: m.t, n: String(m.n || '').slice(0, 12) });
		store.set(BAN_KEY, JSON.stringify(Object.fromEntries(bans)));
		if (u === pid) ctx.onBlocked?.();
		if (!m.b) return;
		if (u === pid) { if (cli) checkSelf(); }
		else for (const r of [...remotes.values()]) if (pidOf.get(r.id) === u) { ctx.onChat?.(`🌐 ${r.name}님이 나갔습니다`); dropRemote(r); }
	}
	function setBan(u, n, b) {
		if (!cli || !ctx.isAdmin?.() || !PID_RE.test(u || '')) return false;
		const m = { b: b ? 1 : 0, t: Math.max(Date.now(), (bans.get(u)?.t || 0) + 1), n };
		pub(cli, root + 'b/' + u, m, true); applyBan(u, m);
		return true;
	}
	// a banned player only ever sees an ordinary network error; admins can't be locked out
	function checkSelf() {
		if (!isBanned(pid)) return;
		if (ctx.isAdmin?.()) { setBan(pid, name, false); return; }
		const c = cli; cli = null; c?.close();
		for (const r of [...remotes.values()]) dropRemote(r);
		status = 'lost'; netError('연결이 끊겼습니다 · 다시 접속 중…'); ctx.onStatus?.();
	}

	// the connection code (codes.js) lifts this browser's own ban: here at once, and in the room as soon as the server can be reached
	async function relink(rm) {
		await door.ready;
		if (!isBanned(pid)) return;
		const m = { b: 0, t: Math.max(Date.now(), (bans.get(pid)?.t || 0) + 1), n: bans.get(pid)?.n || '' };
		applyBan(pid, m); staleBan = true;
		await recheck(rm);
	}

	// encrypt, then publish; the chain keeps messages in the order they were sent
	function pub(c, topic, obj, retain) { c.out = (c.out || Promise.resolve()).then(() => door.seal(topic, obj)).then(b => c.publish(topic, b, retain)).catch(e => console.warn(e)); }

	async function connect(nm, rm, sv = 1) {
		leave(true);
		const my = ++attempt;
		await door.ready;
		if (my !== attempt) return false;
		const stale = () => my !== attempt || status !== 'connecting';
		name = (nm || '').trim().slice(0, 12) || '플레이어' + id.slice(0, 3); room = cleanRoom(rm); server = srv(sv);
		status = 'connecting'; ctx.onStatus?.();
		const top = ROOT + await door.topic(room) + '/';
		if (stale()) return false;
		root = top; const at = base = server > 1 ? root + 'v' + server + '/' : root; // the first server is where versions without servers play
		if (blocked()) { status = 'fail'; netError('온라인에 접속하지 못했습니다'); ctx.onStatus?.(); return false; } // recheck() notices when the ban is lifted
		for (const url of BROKERS) {
			const c = new Mqtt(url, { clientId: 'ec-' + id + '-' + Math.random().toString(36).slice(2, 6), will: { topic: at + 'e', payload: await door.seal(at + 'e', { i: id, t: 'bye' }) } });
			try { await c.connect(); } catch (e) { lastErr = e.message; continue; }
			if (stale()) { c.close(); return false; } // left while connecting
			banSeen = new Set();
			let inbox = Promise.resolve();
			c.onmessage = (topic, bytes) => { const m = door.unseal(topic, bytes); inbox = inbox.then(async () => receive(topic, await m)).catch(e => console.warn(e)); };
			const receive = (topic, m) => {
				if (!m) return;
				if (topic.startsWith(root + 'b/')) { applyBan(topic.slice(root.length + 2), m); return; }
				if (topic.startsWith(root + 'r/')) { ctx.onRank?.(topic.slice(root.length + 2), m); return; }
				if (topic === root + 'w') { ctx.onWorld?.(m); return; }
				if (topic === root + 'n') { onHere(m); return; }
				if (topic.startsWith(root + 'm/' + pid + '/')) { ctx.onMail?.(topic.slice(root.length + pid.length + 3), m); return; }
				if (cli !== c || m.i === id) return;
				if (m.u) pidOf.set(m.i, m.u);
				if (isBanned(pidOf.get(m.i))) return;
				if (/^(chat|dm|cinv)$/.test(m.t) && ctx.muted?.(pidOf.get(m.i))) return;
				if (topic.endsWith('/s')) onState(m); else if (topic.startsWith(at + 'g/')) ctx.onGame?.(topic.slice(at.length + 2), m); else onEvent(m);
			};
			c.onclose = () => { if (cli === c) { cli = null; status = 'lost'; for (const r of [...remotes.values()]) dropRemote(r); netError('연결이 끊겼습니다 · 다시 접속 중…'); ctx.onStatus?.(); } };
			// read the ban list before showing up in the room
			c.subscribe(root + 'b/+'); c.subscribe(root + 'w');
			const until = performance.now() + 800;
			while (performance.now() < until && !(banSeen.has(pid))) await sleep(50);
			if (stale()) { c.close(); return false; }
			if (!c.connected) { lastErr = 'closed'; continue; }
			if (isBanned(pid) && !ctx.isAdmin?.()) { c.close(); break; }
			if (staleBan) { staleBan = false; pub(c, root + 'b/' + pid, bans.get(pid), true); }
			cli = c; errShown = false; checkSelf();
			c.subscribe(at + 's'); c.subscribe(at + 'e'); c.subscribe(root + 'r/+'); c.subscribe(root + 'n'); c.subscribe(root + 'm/' + pid + '/+'); for (const g of games) c.subscribe(at + 'g/' + g);
			hereT = askT = 0; pub(c, root + 'n', { q: 1 });
			// public brokers may forget retained messages: admins put missing entries back
			setTimeout(() => { if (cli === c && ctx.isAdmin?.()) for (const [u, v] of bans) if (!banSeen.has(u)) pub(c, root + 'b/' + u, v, true); }, 4000);
			status = 'on'; ctx.onStatus?.();
			onSince = performance.now(); ctx.onChat?.(`🌐 ${server}서버에 접속했습니다 · 채팅은 폰에서 (키보드: Enter)`);
			sendT = 0;
			return true;
		}
		status = 'fail'; netError('온라인에 접속하지 못했습니다'); ctx.onStatus?.();
		return false;
	}
	// read this browser's own ban without joining: for offline players, and to notice a lifted ban. true when the server was reached
	async function recheck(rm) {
		await door.ready;
		if (cli || !door.open) return false;
		const top = ROOT + await door.topic(cleanRoom(rm)) + '/', topic = top + 'b/' + pid, list = top + 'n';
		for (const url of BROKERS) {
			const c = new Mqtt(url, { clientId: 'eb-' + Math.random().toString(36).slice(2, 12) });
			try { await c.connect(); } catch { continue; }
			c.onmessage = async (t, bytes) => { const m = (t === topic || t === list) && await door.unseal(t, bytes); if (m) t === list ? onHere(m) : applyBan(pid, m); };
			c.subscribe(topic); c.subscribe(list); pub(c, list, { q: 1 }); await sleep(2000);
			if (staleBan) { staleBan = false; pub(c, topic, bans.get(pid), true); await sleep(600); }
			c.close();
			return true;
		}
		return false;
	}
	function leave(silent) {
		if (cli) { emit({ t: 'bye' }); sayHere(0); const c = cli; cli = null; setTimeout(() => c.close(), 100); }
		for (const r of [...remotes.values()]) dropRemote(r);
		if (status !== 'off' && !silent) ctx.onChat?.('🌐 오프라인으로 전환했습니다');
		status = 'off'; ctx.onStatus?.();
	}
	function emit(ev) { if (cli) pub(cli, base + 'e', { i: id, n: name, ...ev }); }

	function update(dt) {
		if (!cli) return;
		const now = performance.now();
		if ((hereT -= dt) <= 0 || askT > 0 && (askT -= dt) <= 0) { hereT = HERE; askT = 0; sayHere(server); }
		// send own state
		if ((sendT -= dt) <= 0) {
			sendT = 1 / (ctx.carrying?.() ? 14 : SEND_HZ); // smoother for the people in the car
			const L = ctx.getLocal();
			const m = { i: id, u: pid, n: name, p: L.p.map(r2), y: r2(L.yaw), k: r2(L.k), r: r2(L.run), a: r2(L.aim), g: L.ground ? 1 : 0, w: L.weapon, wb: L.weaponBase, pc: r2(L.pitch), d: L.dead ? 1 : 0, h: Math.round(L.health), l: myLook() };
			if (ctx.isAdmin?.()) m.ad = 1;
			if (L.x) Object.assign(m, L.x);
			if (L.car) m.c = { t: L.car.type, col: L.car.color, sr: L.car.siren ? 1 : 0, a: r2(L.car.a), vf: r2(L.car.vf), st: r2(L.car.steer || 0), lt: L.car.lamp, wh: L.car.wh > .01 ? r2(L.car.wh) : undefined }; if (L.car?.pedal) m.c.th = 1;
			if (ctx.carrying?.()) m.tm = Math.round(now) / 1000;
			pub(cli, base + 's', m);
		}
		// animate remotes
		const cam = ctx.camera.position, riding = [];
		for (const r of [...remotes.values()]) {
			if ((now - r.last) / 1000 > TIMEOUT) { ctx.onChat?.(`🌐 ${r.name}님의 연결이 끊겼습니다`); dropRemote(r); continue; }
			const m = r.s || {}, age = Math.min(.35, (now - r.last) / 1000);
			const want = r.tgt.clone().addScaledVector(r.vel, age);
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
				o.position.copy(r.pos); o.rotation.set(0, r.car.a, 0, 'YXZ');
				if (r.car.V.bike) { const w = Math.max(0, Math.min(1.15, +c.wh || 0)); r.car.wh = (r.car.wh || 0) + (w - (r.car.wh || 0)) * (1 - Math.exp(-10 * dt)); if (!w && r.car.wh < .004) r.car.wh = 0; raise(o, r.car.a, r.car.wh); }
				if (u.head) { r.car.lamp = LAMPS[c.lt] ? c.lt : undefined; const k = ctx.lamp(r.car); u.head.emissiveIntensity = LAMPS[k].glass; u.tail.emissiveIntensity = k ? 1.6 : .3; ctx.dazzle(r.car, k); }
				for (const w of u.wheels || []) { w.spin.rotation.x += (c.vf || 0) / (r.car.V.wr || .33) * dt; if (w.front) w.pivot.rotation.y = -(c.st || 0); }
				if (u.siren) { const on = c.sr && Math.floor(now / 170) % 2; u.siren.r.emissiveIntensity = c.sr ? (on ? 12 : .5) : 0; u.siren.b.emissiveIntensity = c.sr ? (on ? .5 : 12) : 0; }
				r.model.visible = false; if (r.car.V.light) { const q = r.car; q.vf = c.vf || 0; q.throttle = c.th || 0; q.steerA = (c.st || 0) * .5 / (1 + Math.abs(q.vf) * .035); const want = Math.max(-.6, Math.min(.6, Math.atan(q.vf * q.vf * Math.tan(q.steerA) / q.V.wb / 9.81))); q.roll = (q.roll || 0) + (want - (q.roll || 0)) * (1 - Math.exp(-6 * dt)); for (const w of u.wheels) if (w.front) w.pivot.rotation.y = -q.steerA; u.move(q, dt); r.model.visible = true; ctx.ride?.(q, r.model); }
				o.userData.camD = cam.distanceTo(r.pos); carLod(o, cam.distanceTo(r.pos) > 50);
				r.tagY = (r.car.V.H || 1.5) + .5;
			} else {
				r.yaw = lerpA(r.yaw, m.y ?? r.yaw, 1 - Math.exp(-14 * dt));
				r.walkT += dt * Math.min(moved, 9) * 2.9;
				r.k += ((m.k ?? 0) - r.k) * Math.min(1, dt * 10); r.run += ((m.r ?? 0) - r.run) * Math.min(1, dt * 6); r.aim += ((m.a ?? 0) - r.aim) * Math.min(1, dt * 14);
				const h = r.model, sp = ctx.suitPose?.(r, m); h.visible = cam.distanceTo(r.pos) < 260; if (!h.userData.rig) showHuman(h, cam.distanceTo(r.pos) < 25 ? 'near' : 'far');
				const near = h.visible && cam.distanceTo(r.pos) < (ctx.avDist?.() || 0); if (near) { AS.wantAvatarIdx(h, m.bd ?? hash(m.n || '') % AS.CITIZENS.length, true); if (h.userData.rig) CU.put(h, r.lk, m.ad, now / 1000, AS); if (h.userData.rig) AS.avatarShadow(h, cam.distanceTo(r.pos) < 30); } else if (h.userData.rig) AS.releaseAvatar(h);
				h.position.copy(r.pos); h.rotation.set(0, r.yaw, 0);
				const wt = m.w && m.w !== 'fist' && !m.sw ? m.w : null;
				if (wt && !r.guns[wt] && h.userData.handR) { const gun = MD.makeGun(wt, true); gun.position.set(0, -.08, .02); gun.rotation.set(Math.PI / 2, 0, 0); h.userData.handR.add(gun); r.guns[wt] = gun; }
				for (const t in r.guns) r.guns[t].visible = t === wt;
				const rl = wt && cam.distanceTo(r.pos) < 60 ? ctx.handle?.(r, r.guns[wt], wt, !!m.rl, dt) : null; if (r.flash) { r.flash = false; MO.shot(r); }
				const melee = m.wb === 'melee'; if ((m.pn || 0) > (r.pn || 0) + .3) r.punch = 1; r.pn = m.pn || 0; r.punch = Math.max(0, (r.punch || 0) - dt * 2.5);
				r.fall = m.fl ? Math.max(.01, r.fall > 0 ? r.fall - dt : m.fl) : 0; const lying = m.d || m.fl;
				if (!(cam.distanceTo(r.pos) < 60 && AS.motion(h, { k: r.k, run: r.run, aim: r.aim, pitch: m.pc, punch: r.punch, melee, blade: melee && m.w !== 'bat' && m.w !== 'pipe', gun: wt && !melee && m.wb !== 'throw' ? m.wb : null, reload: m.rl, rl, air: !m.g, dead: !!m.d, fall: r.fall, swim: m.sw, near: cam.distanceTo(r.pos) < 10, ...sp }))) MD.poseHuman(h, { t: r.walkT, k: r.k, run: r.run, aim: r.aim, pitch: m.pc, twoHand: !!wt && !MD.oneHanded(m.wb), air: !m.g }), lying && (h.rotation.x = -Math.PI / 2, h.position.y += .15);
				if (!!m.ch !== !!r.chute) { if (m.ch) ctx.scene.add(r.chute = ctx.makeChute()); else { ctx.scene.remove(r.chute); r.chute = null; } } if (r.chute) { r.chute.position.copy(r.pos); r.chute.rotation.y = r.yaw; h.visible = cam.distanceTo(r.pos) < 600; }
				showVest(h, cam.distanceTo(r.pos) < 60 && !sp ? m.av : 0);
				r.tagY = m.d ? .8 : 2;
			}
			ctx.suit?.(r, dt, cam.distanceTo(r.pos)); ctx.showName?.(r);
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
			if (r.s?.d || ctx.mate?.(r) || r.s?.rd && !r.car && ctx.cabOf?.(r.s.rd[0]) && !ctx.exposed?.(r)) continue; // people inside a car are behind its bodywork
			if (r.air) { const h = rayObject(r.air, o, d, best.t); if (h) best = { t: h.t, remote: r, air: true }; }
			else if (r.car) { const t = rayCar(r.car.V, r.car.obj.userData, r.pos, r.car.a, o, d, best.t); if (t < best.t) best = { t, remote: r, car: true }; }
			else { const h = rayHuman(r.model, r.pos, o, d, best.t, 1, fat); if (h) best = { t: h.t, remote: r, head: h.zone === 'head' }; }
		}
		return best.remote ? best : null;
	}

	return {
		id, connect, leave, update, rayHit, recheck, relink,
		get blocked() { return blocked(); },
		get on() { return !!cli; }, get status() { return status; }, get room() { return room; }, get server() { return server; },
		// how many play on a server; on our own one the players in sight count too, because older versions do not say where they are
		count: v => { const n = [...there().values()].filter(q => q.v === v).length; return cli && v === server ? Math.max(n, remotes.size) + 1 : n; },
		where: u => there().get(u)?.v || 0,
		crowd: () => [...there()].map(([u, q]) => ({ u, n: q.n, v: q.v })),
		// a letter of friends.js: it waits at the broker for a player who is away
		mail: (u, m) => { if (cli && PID_RE.test(u)) pub(cli, root + 'm/' + u + '/' + pid, m, true); }, get name() { return name; }, get error() { return lastErr; },
		nameTag, pid, pidOf: r => pidOf.get(r.id), isBanned,
		putRank: (u, m) => { if (cli) pub(cli, root + 'r/' + u, m, true); },
		putWorld: m => { if (cli) pub(cli, root + 'w', m, true); },
		subGame: g => { games.add(g); cli?.subscribe(base + 'g/' + g); }, unsubGame: g => { games.delete(g); cli?.unsubscribe(base + 'g/' + g); },
		sendGame: (g, m) => { if (cli) pub(cli, base + 'g/' + g, { i: id, n: name, ...m }); },
		emit: ev => { if (!cli) return false; emit(ev); return true; },
		remotes: () => [...remotes.values()],
		positions: () => [...remotes.values()].map(r => r.pos),
		players: () => [...remotes.values()].map(r => r.name),
		chat: text => { text = String(text).trim().slice(0, 120); if (!text || !cli) return false; emit({ t: 'chat', x: text }); ctx.onChat?.(`${name}: ${text}`, true); return true; },
		hit: (r, dmg, car) => emit({ t: 'hit', to: r.id, d: Math.round(dmg), car: car ? 1 : 0 }),
		runOver: (r, dmg, vel) => emit({ t: 'hit', to: r.id, d: Math.round(dmg), car: 0, ro: [r2(vel.x), r2(vel.y)] }),
		shot: (a, b, w) => emit({ t: 'shot', a: [a.x, a.y, a.z].map(r2), b: [b.x, b.y, b.z].map(r2), w }),
		killed: (byId, byName) => emit({ t: 'kill', by: byId, byn: byName }),
		// money transfer to another online player (caller deducts own cash first)
		pay: (toName, amt, memo = '') => { const r = [...remotes.values()].find(r => r.name === toName || r.id === toName); if (!r || !cli || !(amt > 0)) return false; emit({ t: 'pay', to: r.id, amt: Math.floor(amt), memo }); return true; },
		dm: (toName, text) => { const r = [...remotes.values()].find(r => r.name === toName || r.id === toName); if (!r || !cli) return false; emit({ t: 'dm', to: r.id, x: String(text).slice(0, 200) }); return true; },
		// admin moderation (r = one of remotes()); canBan is false for admins and for old clients that send no browser id
		canBan: r => PID_RE.test(pidOf.get(r.id) || '') && !r.s?.ad,
		ban: r => setBan(pidOf.get(r.id), r.name, true),
		unban: u => setBan(u, bans.get(u)?.n || '', false),
		banned: () => [...bans].filter(([, v]) => v.b).map(([u, v]) => ({ pid: u, name: v.n || '???' })),
		remoteIdByName: n => [...remotes.values()].find(r => r.name === n)?.id,
	};
}
