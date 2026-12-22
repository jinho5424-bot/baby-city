// 온라인: other players in the same room, synced through a free public MQTT broker (no server).
// Every payload is encrypted with the world key, which comes from the game password: see door.js.
// Each client keeps its own NPCs/traffic; only players (position, car, weapon, shots, hits, chat) are shared.
import { carLod, showHuman } from './perf.js';
import { registerCar } from './assets.js';
import * as THREE from 'three';
import * as MD from './models.js';
import { showVest } from './armor.js';
import * as AS from './assets.js';
import * as MO from './motion.js';
import { Mqtt } from './mqtt.js';
import { door } from './door.js';

export const BROKERS = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt', 'wss://test.mosquitto.org:8081/mqtt'];
const QB = typeof location !== 'undefined' && new URLSearchParams(location.search).get('broker');
if (QB) BROKERS.unshift(QB);
const ROOT = 'eungaecity/v2/';
const SEND_HZ = 8, TIMEOUT = 7, MAX_REMOTE = 24;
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
	// ctx: { scene, camera, getLocal(), onHit(dmg, fromName, inCar, fromId, push: [vx, vz] when run over by a car), onChat(line), onStatus(), isAdmin(), onNetError(text), onBlocked() when online.blocked may have changed, shotFx(a, b, base, dist) }
	const id = Math.random().toString(36).slice(2, 10);
	const remotes = new Map();
	const games = new Set(); // extra topics for the members of one game (zombie horde, bounty target)
	let cli = null, base = '', room = '', name = '', sendT = 0, status = 'off', lastErr = '';
	const pid = browserId();
	const bans = new Map(), pidOf = new Map(); // pid -> { b, t, n }, session id -> pid
	try { for (const [u, v] of Object.entries(JSON.parse(store.get(BAN_KEY)) || {})) if (PID_RE.test(u) && v && Number.isFinite(v.t)) bans.set(u, v); } catch { }
	let banSeen = new Set(), attempt = 0, errShown = false;
	const isBanned = u => !!bans.get(u)?.b;
	// This browser may not play at all, online or offline. It stays quiet until the password is in, because a lifted ban can't be read before that.
	const blocked = () => isBanned(pid) && door.open && !ctx.isAdmin?.();
	const netError = text => { if (!errShown) { errShown = true; ctx.onNetError?.(text); } };
	const myLook = () => ({ shirt: SHIRTS[hash(name) % SHIRTS.length] });

	function nameTag(text, color = '#fff') {
		const c = document.createElement('canvas'); c.width = 256; c.height = 64;
		const g = c.getContext('2d');
		g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
		const w = Math.min(250, g.measureText(text).width + 28);
		g.fillStyle = '#000a'; g.beginPath(); g.roundRect?.(128 - w / 2, 8, w, 48, 18); g.fill();
		g.fillStyle = color; g.fillText(text, 128, 33);
		const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
		const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true, toneMapped: false, fog: false }));
		s.scale.set(2.2, .55, 1); s.renderOrder = 10;
		return s;
	}

	function makeRemote(m) {
		const look = { shirt: m.l?.shirt || SHIRTS[hash(m.n || '') % SHIRTS.length], pants: '#253139', skin: MD.SKINS[hash(m.n || '') % MD.SKINS.length], hair: MD.HAIRS[hash(m.i) % MD.HAIRS.length] };
		const model = MD.makeHuman(look); ctx.scene.add(model);
		const tag = nameTag(m.n || '???'); ctx.scene.add(tag);
		const r = { id: m.i, name: m.n || '???', look, model, tag, guns: {}, pos: new V3(...m.p), tgt: new V3(...m.p), vel: new V3(), yaw: m.y || 0, walkT: 0, k: 0, run: 0, aim: 0, last: performance.now(), car: null, carKey: '', hp: 100 };
		remotes.set(m.i, r);
		return r;
	}
	function dropRemote(r) {
		if (r.chute) ctx.scene.remove(r.chute);
		MO.reset(r); AS.releaseAvatar(r.model); ctx.scene.remove(r.model, r.tag); r.tag.material.map.dispose();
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
		if (MD.VEHICLES[c.t].light) { ctx.scene.add(obj); r.car = { obj, a: c.a, vf: 0, throttle: 0, driver: 'npc', V: MD.VEHICLES[c.t] }; return; } // his own body rides it
		const occ = MD.makeOccupant(r.look); if (u.seat) occ.position.set(...MD.riderAt(u, u.V)); (u.body || obj).add(occ);
		ctx.scene.add(obj);
		r.car = { obj, a: c.a, vf: 0, V: MD.VEHICLES[c.t] };
	}

	// aircraft: [type, pitch, roll, colour, throttle]
	function setCraft(r, a) {
		const key = Array.isArray(a) ? a[0] + (a[3] || '') : '';
		if (key === (r.airKey || '')) return;
		if (r.air) { ctx.airGone?.(r.air); ctx.scene.remove(r.air); r.air.traverse(o => o.isMesh && o.geometry.dispose()); r.air = null; }
		r.airKey = key; if (key) { r.air = ctx.makeCraft?.(a[0], /^#[0-9a-f]{6}$/i.test(a[3]) ? a[3] : null) || null; if (r.air) ctx.scene.add(r.air); }
	}
	function onState(m) {
		if (!Array.isArray(m.p)) return;
		let r = remotes.get(m.i);
		if (!r) { if (remotes.size >= MAX_REMOTE) return; r = makeRemote(m); ctx.onChat?.(`🌐 ${r.name}님이 들어왔습니다`); ctx.onStatus?.(); }
		const now = performance.now(), dts = Math.max(.05, (now - r.last) / 1000);
		const np = new V3(...m.p);
		r.vel.copy(np).sub(r.tgt).divideScalar(dts); if (r.vel.length() > (m.cr ? 700 : 120)) r.vel.set(0, 0, 0);
		if (np.distanceTo(r.pos) > (m.cr ? 250 : 40)) r.pos.copy(np);
		r.tgt.copy(np); r.last = now;
		r.s = m; r.hp = m.h ?? 100;
		// name tag text/colour can depend on crew etc. (ctx.tagStyle) — rebuild when it changes
		const ts = ctx.tagStyle?.(r) || { text: r.name, color: '#fff' }, tk = ts.text + ts.color;
		if (tk !== r.tagKey) { { const v = r.tag.visible, pos = r.tag.position.clone(); ctx.scene.remove(r.tag); r.tag.material.map.dispose(); r.tag = nameTag(ts.text, ts.color); r.tag.position.copy(pos); r.tag.visible = v; ctx.scene.add(r.tag); } r.tagKey = tk; }
		setCar(r, m.c); setCraft(r, m.cr);
	}
	function onEvent(m) {
		if (m.t === 'chat') ctx.onChat?.(`${m.n}: ${String(m.x).slice(0, 120)}`, true);
		else if (m.t === 'bye') { const r = remotes.get(m.i); if (r) { ctx.onChat?.(`🌐 ${r.name}님이 나갔습니다`); dropRemote(r); } }
		else if (m.t === 'hit' && m.to === id) ctx.onHit?.(m.d, m.n, !!m.car, m.i, Array.isArray(m.ro) ? [+m.ro[0] || 0, +m.ro[1] || 0] : null);
		else if (m.t === 'pay' && m.to === id) ctx.onPay?.(Math.max(0, Math.floor(+m.amt || 0)), m.n, m.i, String(m.memo || '').slice(0, 60));
		else if (m.t === 'dm' && m.to === id) ctx.onDM?.(m.n, String(m.x).slice(0, 200), m.i);
		else if (m.t === 'kill') ctx.onChat?.(m.by === id ? `💀 ${m.n}님을 쓰러뜨렸습니다!` : `💀 ${m.byn || '누군가'} → ${m.n}`);
		else if (ctx.onEvent?.(m)) { /* handled by game systems (crews, co-op, races) */ }
		else if (m.t === 'shot') { const s = remotes.get(m.i); if (s) s.flash = true; const a = new V3(...m.a), b = new V3(...m.b); ctx.shotFx?.(a, b, m.w, a.distanceTo(ctx.camera.position)); }
	}

	function applyBan(u, m) {
		if (!PID_RE.test(u) || !Number.isFinite(m.t)) return;
		banSeen.add(u);
		const cur = bans.get(u); if (cur && cur.t >= m.t) return;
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
		pub(cli, base + 'b/' + u, m, true); applyBan(u, m);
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

	// encrypt, then publish; the chain keeps messages in the order they were sent
	function pub(c, topic, obj, retain) { c.out = (c.out || Promise.resolve()).then(() => door.seal(topic, obj)).then(b => c.publish(topic, b, retain)).catch(e => console.warn(e)); }

	async function connect(nm, rm) {
		leave(true);
		const my = ++attempt;
		await door.ready;
		if (my !== attempt) return false;
		const stale = () => my !== attempt || status !== 'connecting';
		name = (nm || '').trim().slice(0, 12) || '플레이어' + id.slice(0, 3); room = cleanRoom(rm);
		status = 'connecting'; ctx.onStatus?.();
		const root = ROOT + await door.topic(room) + '/';
		if (stale()) return false;
		base = root;
		if (blocked()) { status = 'fail'; netError('온라인에 접속하지 못했습니다'); ctx.onStatus?.(); return false; } // recheck() notices when the ban is lifted
		for (const url of BROKERS) {
			const c = new Mqtt(url, { clientId: 'ec-' + id + '-' + Math.random().toString(36).slice(2, 6), will: { topic: root + 'e', payload: await door.seal(root + 'e', { i: id, t: 'bye' }) } });
			try { await c.connect(); } catch (e) { lastErr = e.message; continue; }
			if (stale()) { c.close(); return false; } // left while connecting
			banSeen = new Set();
			let inbox = Promise.resolve();
			c.onmessage = (topic, bytes) => { const m = door.unseal(topic, bytes); inbox = inbox.then(async () => receive(topic, await m)).catch(e => console.warn(e)); };
			const receive = (topic, m) => {
				if (!m) return;
				if (topic.startsWith(root + 'b/')) { applyBan(topic.slice(root.length + 2), m); return; }
				if (cli !== c || m.i === id) return;
				if (m.u) pidOf.set(m.i, m.u);
				if (isBanned(pidOf.get(m.i))) return;
				if (topic.endsWith('/s')) onState(m); else if (topic.startsWith(root + 'g/')) ctx.onGame?.(topic.slice(root.length + 2), m); else onEvent(m);
			};
			c.onclose = () => { if (cli === c) { cli = null; status = 'lost'; for (const r of [...remotes.values()]) dropRemote(r); netError('연결이 끊겼습니다 · 다시 접속 중…'); ctx.onStatus?.(); } };
			// read the ban list before showing up in the room
			c.subscribe(root + 'b/+');
			const until = performance.now() + 800;
			while (performance.now() < until && !(banSeen.has(pid))) await sleep(50);
			if (stale()) { c.close(); return false; }
			if (!c.connected) { lastErr = 'closed'; continue; }
			if (isBanned(pid) && !ctx.isAdmin?.()) { c.close(); break; }
			cli = c; errShown = false; checkSelf();
			c.subscribe(root + 's'); c.subscribe(root + 'e'); for (const g of games) c.subscribe(root + 'g/' + g);
			// public brokers may forget retained messages: admins put missing entries back
			setTimeout(() => { if (cli === c && ctx.isAdmin?.()) for (const [u, v] of bans) if (!banSeen.has(u)) pub(c, root + 'b/' + u, v, true); }, 4000);
			status = 'on'; ctx.onStatus?.();
			ctx.onChat?.(`🌐 온라인 서버 접속 · ${name} · Enter(모바일: 채팅 버튼)로 채팅`);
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
		const topic = ROOT + await door.topic(cleanRoom(rm)) + '/b/' + pid;
		for (const url of BROKERS) {
			const c = new Mqtt(url, { clientId: 'eb-' + Math.random().toString(36).slice(2, 12) });
			try { await c.connect(); } catch { continue; }
			c.onmessage = async (t, bytes) => { const m = t === topic && await door.unseal(t, bytes); if (m) applyBan(pid, m); };
			c.subscribe(topic); await sleep(2000); c.close();
			return true;
		}
		return false;
	}
	function leave(silent) {
		if (cli) { emit({ t: 'bye' }); const c = cli; cli = null; setTimeout(() => c.close(), 100); }
		for (const r of [...remotes.values()]) dropRemote(r);
		if (status !== 'off' && !silent) ctx.onChat?.('🌐 오프라인으로 전환했습니다');
		status = 'off'; ctx.onStatus?.();
	}
	function emit(ev) { if (cli) pub(cli, base + 'e', { i: id, n: name, ...ev }); }

	function update(dt) {
		if (!cli) return;
		const now = performance.now();
		// send own state
		if ((sendT -= dt) <= 0) {
			sendT = 1 / SEND_HZ;
			const L = ctx.getLocal();
			const m = { i: id, u: pid, n: name, p: L.p.map(r2), y: r2(L.yaw), k: r2(L.k), r: r2(L.run), a: r2(L.aim), g: L.ground ? 1 : 0, w: L.weapon, wb: L.weaponBase, pc: r2(L.pitch), d: L.dead ? 1 : 0, h: Math.round(L.health), l: myLook() };
			if (ctx.isAdmin?.()) m.ad = 1;
			if (L.x) Object.assign(m, L.x);
			if (L.car) m.c = { t: L.car.type, col: L.car.color, sr: L.car.siren ? 1 : 0, a: r2(L.car.a), vf: r2(L.car.vf), st: r2(L.car.steer || 0) }; if (L.car?.V.light && L.car.throttle > 0) m.c.th = 1;
			pub(cli, base + 's', m);
		}
		// animate remotes
		const cam = ctx.camera.position;
		for (const r of [...remotes.values()]) {
			if ((now - r.last) / 1000 > TIMEOUT) { ctx.onChat?.(`🌐 ${r.name}님의 연결이 끊겼습니다`); dropRemote(r); continue; }
			const m = r.s || {}, age = Math.min(.35, (now - r.last) / 1000);
			const want = r.tgt.clone().addScaledVector(r.vel, age);
			const before = r.pos.clone();
			r.pos.lerp(want, 1 - Math.exp(-12 * dt));
			const moved = Math.hypot(r.pos.x - before.x, r.pos.z - before.z) / Math.max(dt, 1e-4);
			if (r.air) {
				const o = r.air, u = o.userData, [, p = 0, ro = 0, , th = 0] = m.cr || [];
				r.yaw = lerpA(r.yaw, m.y ?? r.yaw, 1 - Math.exp(-12 * dt)); r.ap = (r.ap || 0) + (p - (r.ap || 0)) * Math.min(1, dt * 10); r.ar = (r.ar || 0) + (ro - (r.ar || 0)) * Math.min(1, dt * 10);
				o.position.copy(r.pos); o.rotation.set(0, 0, 0); o.rotateY(r.yaw); o.rotateX(-r.ap); o.rotateZ(r.ar); o.visible = cam.distanceTo(r.pos) < 1500;
				if (u.rotor) { u.rotor.rotation.y += 32 * dt; u.tail.rotation.x += 40 * dt; } if (u.prop) u.prop.rotation.z += 40 * dt; u.glow?.color.setHSL(.07, 1, .3 + th * .35);
				ctx.airTick?.(r, dt); r.model.visible = false; r.tag.position.set(r.pos.x, r.pos.y + 6, r.pos.z);
			} else if (r.car) {
				const o = r.car.obj, u = o.userData, c = m.c || {};
				r.car.a = lerpA(r.car.a, c.a ?? r.car.a, 1 - Math.exp(-12 * dt));
				o.position.copy(r.pos); o.rotation.set(0, r.car.a, 0);
				for (const w of u.wheels || []) { w.spin.rotation.x += (c.vf || 0) / (r.car.V.wr || .33) * dt; if (w.front) w.pivot.rotation.y = (c.st || 0) * .5; }
				if (u.siren) { const on = c.sr && Math.floor(now / 170) % 2; u.siren.r.emissiveIntensity = c.sr ? (on ? 12 : .5) : 0; u.siren.b.emissiveIntensity = c.sr ? (on ? .5 : 12) : 0; }
				r.model.visible = false; if (r.car.V.light) { const q = r.car; q.vf = c.vf || 0; q.throttle = c.th || 0; q.steerA = (c.st || 0) * .5 / (1 + Math.abs(q.vf) * .035); const want = Math.max(-.6, Math.min(.6, q.vf * q.vf * Math.tan(q.steerA) / q.V.wb * -.021)); q.roll = (q.roll || 0) + (want - (q.roll || 0)) * (1 - Math.exp(-6 * dt)); for (const w of u.wheels) if (w.front) w.pivot.rotation.y = q.steerA; u.move(q, dt); r.model.visible = true; ctx.ride?.(q, r.model); }
				o.userData.camD = cam.distanceTo(r.pos); carLod(o, cam.distanceTo(r.pos) > 50);
				r.tag.position.set(r.pos.x, r.pos.y + (r.car.V.H || 1.5) + .9, r.pos.z);
			} else {
				r.yaw = lerpA(r.yaw, m.y ?? r.yaw, 1 - Math.exp(-14 * dt));
				r.walkT += dt * Math.min(moved, 9) * 2.9;
				r.k += ((m.k ?? 0) - r.k) * Math.min(1, dt * 10); r.run += ((m.r ?? 0) - r.run) * Math.min(1, dt * 6); r.aim += ((m.a ?? 0) - r.aim) * Math.min(1, dt * 14);
				const h = r.model; h.visible = cam.distanceTo(r.pos) < 260; if (!h.userData.rig) showHuman(h, cam.distanceTo(r.pos) < 25 ? 'near' : 'far');
				const near = h.visible && cam.distanceTo(r.pos) < (ctx.avDist?.() || 0); if (near) { AS.wantAvatarIdx(h, m.bd ?? hash(m.n || '') % AS.PEOPLE.length, true); if (h.userData.rig) AS.avatarShadow(h, cam.distanceTo(r.pos) < 30); } else if (h.userData.rig) AS.releaseAvatar(h);
				h.position.copy(r.pos); h.rotation.set(0, r.yaw, 0);
				const wt = m.w && m.w !== 'fist' ? m.w : null;
				if (wt && !r.guns[wt] && h.userData.handR) { const gun = MD.makeGun(wt); gun.position.set(0, -.08, .02); gun.rotation.set(Math.PI / 2, 0, 0); h.userData.handR.add(gun); r.guns[wt] = gun; }
				for (const t in r.guns) r.guns[t].visible = t === wt;
				if (r.flash) { r.flash = false; MO.shot(r); }
				const melee = m.wb === 'melee'; if ((m.pn || 0) > (r.pn || 0) + .3) r.punch = 1; r.pn = m.pn || 0; r.punch = Math.max(0, (r.punch || 0) - dt * 2.5);
				r.fall = m.fl ? Math.max(.01, r.fall > 0 ? r.fall - dt : m.fl) : 0; const lying = m.d || m.fl;
				if (!(cam.distanceTo(r.pos) < 60 && AS.motion(h, { k: r.k, run: r.run, aim: r.aim, pitch: m.pc, punch: r.punch, melee, blade: melee && m.w !== 'bat' && m.w !== 'pipe', gun: wt && !melee ? m.wb : null, reload: m.rl, air: !m.g, dead: !!m.d, fall: r.fall, near: cam.distanceTo(r.pos) < 10 }))) MD.poseHuman(h, { t: r.walkT, k: r.k, run: r.run, aim: r.aim, pitch: m.pc, twoHand: !!wt && !['pistol', 'melee'].includes(m.wb), air: !m.g }), lying && (h.rotation.x = -Math.PI / 2, h.position.y += .15);
				if (!!m.ch !== !!r.chute) { if (m.ch) ctx.scene.add(r.chute = ctx.makeChute()); else { ctx.scene.remove(r.chute); r.chute = null; } } if (r.chute) { r.chute.position.copy(r.pos); r.chute.rotation.y = r.yaw; h.visible = cam.distanceTo(r.pos) < 600; }
				showVest(h, cam.distanceTo(r.pos) < 60 ? m.av : 0);
				r.tag.position.set(r.pos.x, r.pos.y + 2.15, r.pos.z);
			}
			r.tag.visible = cam.distanceTo(r.pos) < (r.air ? 500 : 160) && !ctx.tagHidden?.(r);
		}
	}

	// ray vs remote players (for PvP shooting): returns { t, remote, car }
	function rayHit(o, d, maxT) {
		let best = { t: maxT };
		for (const r of remotes.values()) {
			if (r.s?.d) continue;
			if (r.air) { // a generous ball around the airframe
				const R = 5, oc = new V3(r.pos.x, r.pos.y + 2, r.pos.z).sub(o), b = oc.dot(d), q = oc.lengthSq() - b * b;
				if (b > 0 && q < R * R) { const t = b - Math.sqrt(R * R - q); if (t < best.t) best = { t: Math.max(0, t), remote: r, air: true }; }
			} else if (r.car) {
				const V = r.car.V, inv = new THREE.Matrix4().makeRotationY(-r.car.a);
				const lo = o.clone().sub(r.pos).applyMatrix4(inv), ld = d.clone().applyMatrix4(inv);
				const t = rayBoxT(lo, ld, -V.W / 2, .25, -V.L / 2, V.W / 2, V.H, V.L / 2);
				if (t < best.t) best = { t, remote: r, car: true };
			} else {
				for (let i = 0; i < 4; i++) {
					const c = new V3(r.pos.x, r.pos.y + .32 + 1.11 * i / 3, r.pos.z);
					const oc = o.clone().sub(c), b = oc.dot(d), cc = oc.lengthSq() - .1024, disc = b * b - cc;
					if (disc > 0) { const t = -b - Math.sqrt(disc); if (t > 0 && t < best.t) best = { t, remote: r, head: i === 3 }; }
				}
			}
		}
		return best.remote ? best : null;
	}
	function rayBoxT(o, d, x0, y0, z0, x1, y1, z1) {
		let tmin = 0, tmax = Infinity;
		for (const [oa, da, a0, a1] of [[o.x, d.x, x0, x1], [o.y, d.y, y0, y1], [o.z, d.z, z0, z1]]) {
			if (Math.abs(da) < 1e-9) { if (oa < a0 || oa > a1) return Infinity; continue; }
			let t0 = (a0 - oa) / da, t1 = (a1 - oa) / da; if (t0 > t1) [t0, t1] = [t1, t0];
			tmin = Math.max(tmin, t0); tmax = Math.min(tmax, t1); if (tmin > tmax) return Infinity;
		}
		return tmin;
	}

	return {
		id, connect, leave, update, rayHit, recheck,
		get blocked() { return blocked(); },
		get on() { return !!cli; }, get status() { return status; }, get room() { return room; }, get name() { return name; }, get error() { return lastErr; },
		nameTag,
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
