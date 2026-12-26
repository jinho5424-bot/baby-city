// 친구: a list of browser ids (the same id that bans use). There is no server and no account, so the two games settle everything between themselves.
// - Every pair has one letter in each direction: a retained message on <room>/m/<to>/<from> that always holds the sender's whole side.
//   Reading one twice changes nothing, and it is sent again whenever the friend turns up, because public brokers may forget it.
// - Everybody who plays has the world key (door.js), so a letter between friends has a part `x` only the two can read: each browser makes a
//   key pair, the request and the answer carry the public halves, and the shared secret (ECDH) locks `x`. It also proves who wrote it.
// - Chat travels in the same letter, so it reaches friends on another server and friends who are away: `o` holds every message the friend has
//   not confirmed yet, `a` confirms the ones from him. The sender keeps them, too, until then, and sends them again whenever both are there.
// letter: { k: public key, n: name, q: number of this friendship (the newest counts), r: 'req' | 'ok' | 'no', x: locked { q, r, a, o } }
// entry:  { n, q, st: 'out' asked | 'in' was asked | 'on' friends, pk: the friend's public key, o: [[id, text]] not confirmed, s: last id sent, g: last id received }
import { sha } from './doorcrypt.js';

const KEY = 'eungaecity_friends', PID = /^[a-z0-9]{8,32}$/, MAX = 60, HOLD = 30, CURVE = { name: 'ECDH', namedCurve: 'P-256' };
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...b)), un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const cut = n => String(n || '???').slice(0, 12);

// c: { online, page, btn, toast, sfx, goServer(v), goOnline(), onPage(): is the phone open on this app, onWait(n): requests not answered yet,
//      way(remote): metres to another player, guide(remote): show the way there, version: of this game,
//      chat: { got(u, texts), sent(u) when a message has arrived there, gone(u), open(u), unread(u) } }
export function createFriends(c) {
	const { online } = c, me = online.pid;
	let D = { f: {}, no: {}, bl: {} }, mine = null, view = null, sure = '', drawn = '', since = 0;
	try { const d = JSON.parse(localStorage.getItem(KEY)); if (d) for (const k of ['f', 'no', 'bl', 'key']) if (d[k] && typeof d[k] === 'object') D[k] = d[k]; } catch { }
	const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch { } };
	const F = D.f, here = new Map(), tried = new Map(), locks = new Map();
	for (const u of Object.keys(F)) if (!PID.test(u) || !F[u]?.st) delete F[u];

	// ---------------------------------------------------------------- keys
	const ownKey = () => mine ||= (async () => {
		if (D.key) try { return { pub: D.key.pub, priv: await crypto.subtle.importKey('pkcs8', un64(D.key.priv), CURVE, false, ['deriveBits']) }; } catch (e) { console.warn(e); }
		const p = await crypto.subtle.generateKey(CURVE, true, ['deriveBits']);
		D.key = { pub: b64(new Uint8Array(await crypto.subtle.exportKey('raw', p.publicKey))), priv: b64(new Uint8Array(await crypto.subtle.exportKey('pkcs8', p.privateKey))) }; keep();
		return { pub: D.key.pub, priv: p.privateKey };
	})();
	function lockWith(pk) {
		if (!locks.has(pk)) { if (locks.size > 200) locks.clear(); locks.set(pk, (async () => { const s = await crypto.subtle.deriveBits({ name: 'ECDH', public: await crypto.subtle.importKey('raw', un64(pk), CURVE, false, []) }, (await ownKey()).priv, 256); return crypto.subtle.importKey('raw', await sha(new Uint8Array(s)), 'AES-GCM', false, ['encrypt', 'decrypt']); })()); }
		return locks.get(pk);
	}
	const way = (from, to) => enc.encode(from + '>' + to);
	async function lock(pk, to, o) { const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: way(me, to) }, await lockWith(pk), enc.encode(JSON.stringify(o)))), b = new Uint8Array(12 + ct.length); b.set(iv); b.set(ct, 12); return b64(b); }
	async function unlock(pk, from, x) { try { const b = un64(x); return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: way(from, me) }, await lockWith(pk), b.slice(12)))); } catch { return null; } }

	// ---------------------------------------------------------------- letters
	let line = Promise.resolve(); const queue = f => line = line.then(f).catch(e => console.warn('friends', e)); // one after the other, so that a letter never overtakes an older one
	const send = u => queue(async () => { const f = F[u]; if (!online.on || !f || f.st === 'in') return; const r = f.st === 'on' ? 'ok' : 'req', m = { k: (await ownKey()).pub, n: online.name, q: f.q, r }; tried.set(u, performance.now()); if (f.pk) m.x = await lock(f.pk, u, { q: f.q, r, a: f.g || 0, o: f.o || [] }); online.mail(u, m); });
	const refuse = (u, q, pk) => queue(async () => { if (!online.on) return; const m = { k: (await ownKey()).pub, n: '', q, r: 'no' }; if (pk) m.x = await lock(pk, u, { q, r: 'no' }); online.mail(u, m); });
	const fresh = u => Math.max(Date.now(), (D.no[u] || 0) + 1, (F[u]?.q || 0) + 1);
	const end = (u, q) => { delete F[u]; c.chat.gone(u); D.no[u] = Math.max(D.no[u] || 0, q); const L = Object.keys(D.no); if (L.length > 300) delete D.no[L[0]]; };
	const became = (u, f, n) => { f.st = 'on'; f.n = cut(n || f.n); c.toast(`🤝 ${f.n}님과 친구가 됐어요`); c.sfx(1180); };
	const receive = (u, m) => queue(async () => {
		if (!PID.test(u) || u === me || !m || typeof m.k !== 'string' || m.k.length > 120 || !(m.q > 0) || m.q > Date.now() + 864e5) return;
		const f = F[u], q = m.q;
		if (m.r === 'req') {
			if (D.bl[u] || q <= (D.no[u] || 0)) return;
			if (f?.st === 'on') { if (q > f.q && m.k === f.pk) { f.q = q; keep(); send(u); } return; } // he asks again: his list was lost, ours was not
			if (f?.st === 'out') { f.q = Math.max(f.q, q); f.pk = m.k; became(u, f, m.n); keep(); send(u); changed(); return; } // both asked
			if (f && f.q >= q || !f && Object.keys(F).length >= MAX) return;
			F[u] = { n: cut(m.n), q, st: 'in', pk: m.k }; keep(); c.toast(`🤝 ${F[u].n}님이 친구가 되고 싶대요 · 폰 > 온라인 > 친구`); c.sfx(880); changed(); return;
		}
		if (m.r === 'no') {
			if (!f || q < f.q) return;
			if (f.st === 'on') { const x = await unlock(f.pk, u, m.x); if (x?.r !== 'no' || x.q !== q || F[u] !== f) return; }
			else if (f.st === 'out') c.toast(`${f.n}님이 친구 요청을 받지 않았어요`);
			end(u, q); keep(); changed(); return;
		}
		if (m.r !== 'ok' || !m.x) return;
		const x = await unlock(f?.pk || m.k, u, m.x); if (x?.r !== 'ok' || F[u] !== f) return;
		if (!f) { if (q <= (D.no[u] || 0) || D.bl[u]) refuse(u, Math.max(q, D.no[u] || 0), m.k); return; } // he has not heard yet that it is over
		if (f.st === 'in') return;
		if (x.q < f.q) return; const n = cut(m.n), first = f.st === 'out', known = f.n === n && f.q === x.q; f.q = x.q;
		if (first) { f.pk = m.k; became(u, f, n); } else f.n = n;
		const kept = f.o || [], left = kept.filter(o => !(o[0] <= x.a)), news = (Array.isArray(x.o) ? x.o : []).slice(0, HOLD).filter(o => Array.isArray(o) && o[0] > (f.g || 0) && o[0] < Date.now() + 864e5).sort((a, b) => a[0] - b[0]);
		f.o = left; if (news.length) { c.chat.got(u, news.map(o => String(o[1]).slice(0, 200))); f.g = news.at(-1)[0]; }
		if (first || !known || news.length || left.length < kept.length) keep(); if (first || news.length) send(u);
		if (left.length < kept.length) c.chat.sent(u); if (first || !known || news.length) changed();
	});

	// ---------------------------------------------------------------- what the player does
	const all = st => Object.entries(F).filter(([, f]) => f.st === st).map(([u, f]) => ({ u, ...f, v: online.on ? online.where(u) : 0 })).sort((a, b) => !!b.v - !!a.v || a.n.localeCompare(b.n));
	function ask(u, n) {
		if (!online.on || !PID.test(u || '') || u === me) return false; const f = F[u];
		if (f?.st === 'in') return accept(u); if (f) return false;
		if (Object.keys(F).length >= MAX) { c.toast(`친구는 ${MAX}명까지예요`); return false; }
		delete D.bl[u]; F[u] = { n: cut(n), q: fresh(u), st: 'out' }; keep(); send(u); c.toast(`🤝 ${F[u].n}님에게 친구 요청을 보냈어요`); changed(); return true;
	}
	function accept(u) { const f = F[u]; if (f?.st !== 'in' || !need()) return false; became(u, f); keep(); send(u); changed(); return true; }
	function drop(u) { const f = F[u]; if (!f || !need()) return false; const q = fresh(u); refuse(u, f.st === 'on' ? q : f.q, f.pk); end(u, f.st === 'on' ? q : f.q); keep(); changed(); return true; }
	function block(u) { const f = F[u]; if (!f || !drop(u)) return; D.bl[u] = f.n; keep(); changed(); }
	// a message for a friend, there or not: gives its id, or 0
	function say(u, text) {
		const f = F[u]; if (f?.st !== 'on') return 0; f.o ||= []; if (f.o.length >= HOLD) return -1;
		f.s = Math.max(Date.now(), (f.s || 0) + 1); f.o.push([f.s, String(text).slice(0, 200)]); keep(); send(u); return f.s;
	}
	const need = () => { if (!online.on) c.toast('온라인에 접속한 뒤에 할 수 있어요'); return online.on; };

	// ---------------------------------------------------------------- who is there
	function look() { // a friend who turns up gets our letter again, in case the broker lost it
		const now = performance.now();
		for (const u of Object.keys(F)) {
			const v = online.on ? online.where(u) : 0, was = here.get(u) || 0; if (v && F[u].o?.length && now - (tried.get(u) || 0) > 8000) send(u); if (v === was) continue; v ? here.set(u, v) : here.delete(u);
			if (v && !was) { send(u); if (F[u].st === 'on' && now - since > 6000) { c.toast(`🟢 ${F[u].n}님이 ${v}서버에 들어왔어요`); c.sfx(990); } }
		}
		draw();
	}
	function onStatus(s) { if (s === 'on') { since = performance.now(); here.clear(); for (const u of Object.keys(F)) if (F[u].st === 'out' || F[u].o?.length) send(u); } changed(); }
	const waiting = () => all('in').length;
	function changed() { c.onWait(waiting()); draw(); }
	setInterval(look, 2000);

	// ---------------------------------------------------------------- the app on the phone
	const stamp = () => JSON.stringify([view, sure, online.status, F, D.bl, online.crowd(), view && online.where(view), Object.keys(F).map(u => [c.chat.unread(u), online.away(u), metres(u), online.version(u)])]);
	function draw(force) {
		if (!force && (!c.onPage() || drawn === stamp())) return; const top = c.onPage() ? c.onPage().scrollTop : 0;
		if (view && F[view]?.st === 'on') one(view, F[view]); else { view = null; list(); }
		drawn = stamp(); c.onPage().scrollTop = top;
	}
	// where a friend is, in words
	const old = u => { const v = online.version(u); return v === c.version ? '' : v ? ` · 버전이 달라요 (${v})` : ' · 예전 버전이에요'; };
	const metres = u => { const r = online.on && online.near(u); return r ? Math.round(c.way(r) / 10) * 10 : null; };
	const place = (u, v) => (online.away(u) ? `💤 ${v}서버 · 게임 화면을 꺼 뒀어요` : v !== online.server ? `${v}서버에 있어요` : metres(u) === null ? '같은 서버 · 연결하는 중이에요' : `같은 서버 · ${metres(u)}m 떨어져 있어요`) + old(u);
	const show = v => { view = v; sure = ''; draw(true); c.onPage().scrollTop = 0; };
	function head(sc, t) { const h = document.createElement('h3'); h.textContent = t; sc.append(h); }
	function list() {
		const sc = c.page('친구', online.on ? `나는 지금 ${online.server}서버에 있어요. 친구를 누르면 따라갈 수 있어요.` : ''), B = (a, b, f, ok = true) => c.btn(sc, a, b, null, ok, f); sc.classList.add('phPal');
		if (!online.on) B(online.status === 'connecting' ? '🌐 접속하는 중…' : '🌐 온라인으로 들어가기', '친구가 어디 있는지 보고 친구를 추가하려면 접속해야 해요', c.goOnline, online.status !== 'connecting');
		for (const f of all('in')) { B(`✅ ${f.n}님 요청 받기`, '친구가 되면 서로 어느 서버에 있는지 보여요', () => accept(f.u)); B(`✖ ${f.n}님 요청 거절`, '', () => drop(f.u)); }
		const L = all('on'); if (L.length) head(sc, `내 친구 ${L.length}명`); else { const p = document.createElement('p'); p.textContent = '아직 친구가 없어요. 접속한 사람을 눌러 친구 요청을 보내 보세요.'; sc.append(p); }
		for (const f of L) B(`${f.v ? '🟢' : '⚪'} ${f.n}${c.chat.unread(f.u) ? ` 🔴 ${c.chat.unread(f.u)}` : ''}`, f.v ? place(f.u, f.v) : online.on ? '지금은 접속하지 않았어요 · 메시지는 남길 수 있어요' : '', () => show(f.u));
		for (const f of all('out')) B(`⏳ ${f.n}`, sure === f.u ? '한 번 더 누르면 요청을 취소해요' : '답을 기다리는 중', () => { if (sure === f.u) { sure = ''; drop(f.u); } else { sure = f.u; draw(); } });
		const near = online.on ? online.crowd().filter(q => !F[q.u] && !D.bl[q.u]).sort((a, b) => a.v - b.v || a.n.localeCompare(b.n)) : [];
		if (online.on) { head(sc, '접속한 사람'); if (!near.length) { const p = document.createElement('p'); p.textContent = '친구 요청을 보낼 수 있는 사람이 지금은 없어요.'; sc.append(p); } }
		for (const q of near.slice(0, 40)) B(`➕ ${q.n}`, `${q.v}서버 · 눌러서 친구 요청 보내기`, () => ask(q.u, q.n));
		const bl = Object.entries(D.bl); if (bl.length) head(sc, '차단한 사람'); for (const [u, n] of bl) B(`🚫 ${n}`, '눌러서 차단 풀기', () => { delete D.bl[u]; keep(); changed(); });
	}
	function one(u, f) {
		const v = online.on ? online.where(u) : 0, sc = c.page(f.n, v ? place(u, v) + (old(u) ? '. 게임을 새로 열면 같은 버전이 돼요.' : '') : '⚪ 지금은 접속하지 않았어요'), B = (a, b, g, ok = true) => c.btn(sc, a, b, null, ok, g); sc.classList.add('phPal');
		const back = sc.querySelector('.phBack'); back.textContent = '‹ 친구'; back.onclick = () => show(null);
		if (v && v === online.server) B('📍 친구한테 길 안내', metres(u) === null ? '친구가 보이면 누를 수 있어요' : `${metres(u)}m 떨어져 있어요`, () => c.guide(online.near(u)), metres(u) !== null);
		else B(v ? `🌐 ${v}서버로 따라가기` : '🌐 친구 서버로 따라가기', v ? '' : '친구가 접속하면 누를 수 있어요', () => c.goServer(v), !!v);
		B(`💬 채팅${c.chat.unread(u) ? ` 🔴 ${c.chat.unread(u)}` : ''}`, v ? '' : '지금 남기면 친구가 들어올 때 보여요', () => c.chat.open(u));
		B(sure === 'end' ? '정말 친구를 끊을까요?' : '친구 끊기', sure === 'end' ? '한 번 더 누르면 끊어요' : '', () => { if (sure === 'end') { sure = ''; drop(u); } else { sure = 'end'; draw(); } });
		B(sure === 'bl' ? '정말 차단할까요?' : '🚫 차단하기', sure === 'bl' ? '한 번 더 누르면 차단해요' : '친구를 끊고, 요청과 채팅이 더는 안 보여요', () => { if (sure === 'bl') { sure = ''; block(u); } else { sure = 'bl'; draw(); } });
	}
	return {
		say, late: (u, id) => !!F[u]?.o?.some(o => o[0] === id), name: u => F[u]?.n || '', friends: () => all('on'),
		receive, onStatus, look, waiting, ask, accept, drop, block, app: () => show(null),
		state: u => D.bl[u] ? 'blocked' : F[u]?.st || '', muted: u => !!D.bl[u],
	};
}
