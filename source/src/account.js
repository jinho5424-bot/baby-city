// 이메일 로그인: progress belongs to an account, not to the browser. Firebase does the work (free plan, no server of our own): its sign-in
// service holds addresses and passwords, and Firestore holds one document per account, saves/<uid>. tools/firestore.rules lets nobody but the
// owner read or write it. The key in account.json is an address, not a secret; those rules are the lock. With an empty account.json all of this is off.
// - What the browser keeps is a working copy, so that playing without internet goes on. It is sent up every EVERY seconds when something changed.
// - Every write names the version it is based on (rev). If the account has moved on meanwhile, another device is playing: this one stops saving.
// - main.js reads the save while it loads, before anybody has signed in, so a save that came down from the account needs one reload.
// Never sent up: eungaecity_pass / eungaecity_key (the way into the game on this device).
import { door } from './door.js';
import CFG from './account.json';

const ME = 'eungae-account', SAVE = 'eungae-realistic-v4', PALS = 'eungaecity_friends', PID = 'eungaecity_pid', BANS = 'eungaecity_bans', STASH = 'eungae-stash-', CODE = 'eungae-code';
const EVERY = 60e3, WAIT = 9000, PASS_MIN = 8;
const AUTH = CFG.auth || 'https://identitytoolkit.googleapis.com', TOKEN = CFG.token || 'https://securetoken.googleapis.com', STORE = CFG.store || 'https://firestore.googleapis.com';
const $ = id => document.getElementById(id);
const get = k => { try { return localStorage.getItem(k) || ''; } catch { return ''; } };
const put = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return get(k) === (v || ''); } catch { return false; } };
const parse = t => { try { return JSON.parse(t) || {}; } catch { return {}; } };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => (b % 36).toString(36)).join('');
const sumOf = c => { let a = 0x811c9dc5, b = 5381; for (const ch of JSON.stringify(c)) { const n = ch.charCodeAt(0); a = Math.imul(a ^ n, 16777619); b = Math.imul(b, 33) + n | 0; } return (a >>> 0).toString(36) + (b >>> 0).toString(36); };

// me: { uid, email, refresh, ok: address confirmed, rev, sum: what was last sent, loose: played without reaching the account, pidOf: whose browser id this is }
let me = parse(get(ME)), token = '', tokenEnd = 0, hooks = {}, busy = null, here = false;
const dev = newId(); // this page; tells our own lost answers from another device's writes
const keepMe = () => put(ME, JSON.stringify(me));
class Fail extends Error { constructor(code) { super(code); this.code = code; } }

// ---------------------------------------------------------------- the service
async function ask(url, opt = {}) {
	const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), WAIT);
	let r, j;
	try { r = await fetch(url, { ...opt, signal: ctl.signal }); j = await r.json().catch(() => ({})); } catch { throw new Fail('NET'); } finally { clearTimeout(t); }
	if (r.ok) return j;
	const e = (Array.isArray(j) ? j[0] : j)?.error || {}, said = String(e.message || '').split(/[ :]/)[0];
	throw new Fail(r.status === 429 || r.status >= 500 ? 'NET' : url.startsWith(STORE) ? String(e.status || r.status) : said || String(r.status));
}
const auth = (what, body) => ask(`${AUTH}/v1/accounts:${what}?key=${CFG.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Firebase-Locale': 'ko' }, body: JSON.stringify(body) });
const mail = (type, more) => auth('sendOobCode', { requestType: type, ...more });
function signed(r) { token = r.idToken; tokenEnd = Date.now() + (+r.expiresIn - 120) * 1000; }
async function idToken() {
	if (token && Date.now() < tokenEnd) return token;
	if (!me.refresh) throw new Fail('SIGNED_OUT');
	const r = await ask(`${TOKEN}/v1/token?key=${CFG.apiKey}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=refresh_token&refresh_token=' + encodeURIComponent(me.refresh) })
		.catch(e => { throw e.code === 'NET' ? e : new Fail('SIGNED_OUT'); }); // the password was changed, or the account is gone
	signed({ idToken: r.id_token, expiresIn: r.expires_in }); me.refresh = r.refresh_token; keepMe();
	return token;
}
const docUrl = () => `${STORE}/v1/projects/${CFG.projectId}/databases/(default)/documents/saves/${me.uid}`;
async function read() {
	const headers = { Authorization: 'Bearer ' + await idToken() };
	try { const r = await ask(docUrl(), { headers, cache: 'no-store' }), o = { rev: r.updateTime }; for (const [k, v] of Object.entries(r.fields || {})) o[k] = v.stringValue ?? +v.integerValue; return o; }
	catch (e) { if (e.code === 'NOT_FOUND') return null; throw e; }
}
async function write(c, rev) { // refused when the document is no longer the version we know
	const fields = { v: { integerValue: '1' }, at: { integerValue: String(Date.now()) }, dev: { stringValue: dev } }; for (const [k, v] of Object.entries(c)) fields[k] = { stringValue: v };
	const url = docUrl(), root = url.slice(0, url.lastIndexOf('/saves/')), name = url.slice(url.indexOf('projects/'));
	const body = JSON.stringify({ writes: [{ update: { name, fields }, currentDocument: rev ? { updateTime: rev } : { exists: false } }] });
	const r = await ask(root + ':commit', { method: 'POST', headers: { Authorization: 'Bearer ' + await idToken(), 'Content-Type': 'application/json' }, body, keepalive: body.length < 20000 });
	return r.writeResults[0].updateTime;
}

// ---------------------------------------------------------------- this browser's copy
// ban: this id's own record, so that it holds on a new device before the first connection
const collect = () => ({ save: get(SAVE), friends: get(PALS), pid: get(PID), ban: JSON.stringify(parse(get(BANS))[get(PID)] || '') });
function apply(c) {
	const ok = put(SAVE, c.save) && put(PALS, c.friends) && put(PID, c.pid);
	const b = parse(c.ban); if (b.t) { const all = parse(get(BANS)); if (!(all[c.pid]?.t >= b.t)) { all[c.pid] = b; put(BANS, JSON.stringify(all)); } }
	if (!ok) throw new Fail('FULL');
}
async function send(c) {
	try { me.rev = await write(c, me.rev); }
	catch (e) {
		if (!['FAILED_PRECONDITION', 'ALREADY_EXISTS', 'ABORTED'].includes(e.code)) throw e;
		const now = await read(); // the answer to our last write may have been lost on the way
		if (now?.dev !== dev) throw new Fail('MOVED');
		me.rev = await write(c, now.rev);
	}
	me.sum = sumOf(c); delete me.loose; keepMe();
}

// after signing in, and at every start: which copy counts? true: the page must be loaded again
async function settle() {
	const cloud = await read(), old = collect();
	if (me.owner && me.owner !== me.uid) { // somebody else's copy is still here
		if (sumOf(old) !== me.sum) put(STASH + me.owner, JSON.stringify({ ...old, rev: me.rev }));
		put(SAVE, ''); put(PALS, ''); me.rev = me.sum = undefined; delete me.loose;
	}
	const st = parse(get(STASH + me.uid));
	if (st.pid) { put(SAVE, st.save); put(PALS, st.friends); me.rev = st.rev; me.sum = ''; me.loose = 1; }
	const first = !me.owner && !st.pid, mine = collect(), changed = sumOf(mine) !== me.sum;
	let c = mine;
	if (!cloud) { // a new account takes over what was played here; a second one on this device gets an id of its own, unless the id is banned
		me.rev = undefined;
		if (me.pidOf && me.pidOf !== me.uid && !parse(mine.ban).b) c = { ...mine, pid: newId(), ban: '""' };
	} else if (first || cloud.rev !== me.rev) {
		c = { save: cloud.save, friends: cloud.friends, pid: cloud.pid, ban: cloud.ban };
		if (mine.save && cloud.save && mine.save !== cloud.save && (first || me.loose && changed) && await choose(cloud, mine.save) === 'device') c.save = mine.save;
		else if (first && mine.save && !cloud.save) c.save = mine.save;
		me.rev = cloud.rev;
	}
	apply(c); me.owner = me.pidOf = me.uid;
	await send(collect()); // also tells other devices that this one plays now
	put(STASH + me.uid, '');
	return ['save', 'friends', 'pid'].some(k => (c[k] || '') !== (old[k] || ''));
}

export const account = {
	code: null, // the kind of code typed on the password screen before that reload
	on: !!CFG.apiKey, frozen: false, // frozen: nothing may be saved here any more
	get open() { return !this.on || here; },
	// hooks: { save(): write the running game to the browser, stop(): it goes on elsewhere, toast(text) }
	start(h) {
		hooks = h; if (!this.on) return;
		setInterval(sync, EVERY);
		document.addEventListener('visibilitychange', () => { if (document.hidden) sync(); });
		addEventListener('pagehide', () => { sync(); });
	},
	sync: () => sync(),
};
// 'ok' | 'off' | an error code
function sync() {
	if (!account.on || !here || !me.refresh || account.frozen) return Promise.resolve('off');
	return busy ||= (async () => {
		const c = collect();
		if (sumOf(c) === me.sum) return 'ok';
		try { await send(c); return 'ok'; }
		catch (e) {
			console.warn('account', e.code || e);
			if (e.code === 'MOVED') { stopHere(); return e.code; }
			if (e.code === 'SIGNED_OUT') { delete me.refresh; hooks.toast?.('로그인이 풀렸어요. 게임을 다시 열어서 로그인해 주세요'); draw(); }
			me.loose = 1; keepMe(); return e.code || 'ERR';
		}
	})().finally(() => { busy = null; });
}
function stopHere() {
	account.frozen = true; keepMe(); document.exitPointerLock?.(); hooks.stop?.();
	show('moved', { title: '📱 다른 기기에서 하는 중', text: '이 계정으로 다른 기기나 창에서 게임을 켰어요. 기록이 꼬이지 않게 여기서는 멈췄어요.', go: '여기서 계속하기' }, async () => { location.reload(); await new Promise(() => { }); });
}

// ---------------------------------------------------------------- the screen
const SAY = {
	NET: '인터넷이나 로그인 서버에 연결하지 못했어요. 잠시 뒤에 다시 해 보세요.', INVALID_LOGIN_CREDENTIALS: '이메일이나 비밀번호가 맞지 않아요.', INVALID_EMAIL: '이메일 주소를 다시 확인해 주세요.', MISSING_EMAIL: '이메일을 적어 주세요.',
	EMAIL_EXISTS: '이미 가입한 이메일이에요. 로그인을 눌러 주세요.', TOO_MANY_ATTEMPTS_TRY_LATER: '너무 여러 번 틀렸어요. 조금 뒤에 다시 해 보세요.', USER_DISABLED: '사용할 수 없는 계정이에요.', WEAK_PASSWORD: '비밀번호를 더 길게 만들어 주세요.',
	SIGNED_OUT: '다시 로그인해 주세요.', MOVED: '다른 기기에서 방금 저장했어요. 다시 눌러 주세요.', FULL: '이 브라우저가 저장을 막고 있어요. 공간을 비우거나 비공개 창이 아닌 곳에서 열어 주세요.', SAME: '게임 암호는 친구들도 알아요. 나만 아는 다른 비밀번호를 만들어 주세요.',
};
SAY.EMAIL_NOT_FOUND = SAY.INVALID_PASSWORD = SAY.INVALID_LOGIN_CREDENTIALS;
const FORMS = {
	in: { title: '📧 로그인', text: '이메일로 로그인하면 다른 기기에서도 이어서 할 수 있어요.', go: '로그인', mail: 1, pass: 'current-password', links: ['up', 'forgot'] },
	up: { title: '📧 처음 가입하기', text: `이메일과 비밀번호만 있으면 돼요. 비밀번호는 ${PASS_MIN}자 이상, 다른 곳에서 안 쓰는 걸로 만들어 주세요. 이 기기에서 하던 기록은 계정으로 옮겨져요.`, go: '가입하고 시작', mail: 1, pass: 'new-password', links: ['in'], small: '이메일, 비밀번호(암호로 바꾼 값), 게임 기록만 구글 Firebase에 저장해요. 다른 사람은 볼 수 없고, 메뉴에서 언제든 계정을 지울 수 있어요.' },
	forgot: { title: '🔑 비밀번호 찾기', text: '가입한 이메일을 적으면 비밀번호를 새로 정하는 메일을 보내 드려요.', go: '메일 보내기', mail: 1, links: ['in'] },
};
const LINK = { up: '처음이에요 (가입하기)', in: '이미 계정이 있어요 (로그인)', forgot: '비밀번호를 잊었어요' };
const behind = () => ['intro', 'notes', 'pause'].map($).filter(Boolean);
let onGo = null, form = null, guest = null;
function show(name, f, go) {
	form = name; onGo = go;
	$('acct').hidden = false; behind().forEach(e => { e.inert = true; });
	$('acTitle').textContent = f.title; $('acText').textContent = f.text || ''; $('acSmall').textContent = f.small || ''; $('acMsg').textContent = '';
	$('acMail').hidden = $('acMail').disabled = !f.mail; $('acPassRow').hidden = $('acPass').disabled = !f.pass; if (f.pass) $('acPass').autocomplete = f.pass; $('acPass').value = '';
	$('acGo').hidden = !f.go; $('acGo').textContent = f.go || ''; $('acGo').disabled = false; $('acAlt').hidden = !f.alt; $('acAlt').textContent = f.alt || '';
	$('acLinks').replaceChildren(...(f.links || []).map(k => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btn ghost'; b.textContent = LINK[k]; b.onclick = () => entry(k); return b; }));
	$('acGuest').hidden = true;
}
function hide() { form = null; $('acct').hidden = true; behind().forEach(e => { e.inert = false; }); }
const say = e => { $('acMsg').textContent = SAY[e.code] || `잘 안 됐어요. 다시 해 보세요. (${e.code || e.message})`; if (e.code === 'NET' && guest) $('acGuest').hidden = false; };
const money = n => '$' + Math.floor(+n || 0).toLocaleString('en-US');
const tell = t => { const s = parse(t); return `현금 ${money(s.cash)} · 저축 ${money(s.savings)} · 집 ${s.houses?.length || 0}채 · 차 ${s.cars?.length || 0}대`; };
// two different games: the player picks one
const choose = (cloud, local) => new Promise(done => {
	const when = new Date(cloud.at || 0).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
	show('ask', { title: '어느 기록으로 할까요?', text: `계정의 기록 (${when})\n${tell(cloud.save)}\n\n이 기기의 기록\n${tell(local)}\n\n고르지 않은 기록은 사라져요.`, go: '계정의 기록으로', alt: '이 기기의 기록으로' }, async () => { $('acGo').disabled = true; $('acAlt').hidden = true; done('account'); });
	$('acAlt').onclick = () => { $('acGo').disabled = true; $('acAlt').hidden = true; done('device'); };
});
let letIn = null;
async function enter() { // signed in: fetch the account and go on
	if (await settle()) {
		if (door.code) try { door.keep(door.code); sessionStorage.setItem(CODE, door.code); } catch { } // a code typed instead of the password counts after the reload, too
		account.frozen = true; location.reload(); return new Promise(() => { }); }
	here = true; hide(); draw(); letIn();
}
function entry(name, note) {
	show(name, FORMS[name], async () => {
		const email = $('acMail').value.trim(), password = $('acPass').value;
		if (!email) throw new Fail('MISSING_EMAIL');
		if (name === 'forgot') {
			await mail('PASSWORD_RESET', { email }).catch(e => { if (e.code !== 'EMAIL_NOT_FOUND') throw e; }); // never tells whether the address has an account
			entry('in', '메일을 보냈어요. 메일의 링크에서 새 비밀번호를 정한 뒤 로그인하세요. 안 보이면 스팸함도 확인해 주세요.'); return;
		}
		if (name === 'up') {
			if (password.length < PASS_MIN) { $('acMsg').textContent = `비밀번호는 ${PASS_MIN}자 이상이어야 해요.`; return; }
			if (await door.unlock(password)) throw new Fail('SAME');
		}
		if (!password) { $('acMsg').textContent = '비밀번호를 적어 주세요.'; return; }
		const r = await auth(name === 'up' ? 'signUp' : 'signInWithPassword', { email, password, returnSecureToken: true });
		signed(r); Object.assign(me, { uid: r.localId, email: r.email || email, refresh: r.refreshToken, ok: 0 }); keepMe();
		if (name === 'up') mail('VERIFY_EMAIL', { idToken: r.idToken }).catch(e => console.warn(e));
		$('acMsg').textContent = '기록을 불러오는 중…';
		await enter();
	});
	if (note) $('acMsg').textContent = note;
	if (me.email && !$('acMail').value) $('acMail').value = me.email;
	if (matchMedia('(pointer: fine)').matches) $('acMail').focus();
}

try { account.code = sessionStorage.getItem(CODE); sessionStorage.removeItem(CODE); } catch { }
account.ready = (async () => {
	await door.ready;
	if (!account.on) return;
	const f = $('acForm');
	for (const t of ['keydown', 'keyup', 'keypress']) $('acct').addEventListener(t, e => e.stopPropagation());
	f.onsubmit = async e => {
		e.preventDefault(); if ($('acGo').disabled) return;
		const was = form; $('acGo').disabled = true; $('acMsg').textContent = '잠시만요…';
		try { const go = onGo; await go(); if ($('acMsg').textContent === '잠시만요…') $('acMsg').textContent = ''; } catch (err) { console.warn('account', err.code || err); say(err); }
		if (form === was && was !== 'ask') $('acGo').disabled = false;
	};
	$('acEye').onpointerdown = e => e.preventDefault();
	$('acEye').onclick = () => { const on = $('acPass').type === 'password'; $('acPass').type = on ? 'text' : 'password'; $('acEye').textContent = on ? '🙈 가리기' : '👁 보기'; };
	const inside = new Promise(done => { letIn = done; });
	guest = () => { delete me.refresh; delete me.uid; me.loose = 1; keepMe(); here = true; hide(); draw(); letIn(); };
	$('acGuest').onclick = () => guest();
	wireBoxes();
	if (me.refresh) {
		show('wait', { title: '📧 로그인 중', text: '계정에서 기록을 불러오고 있어요.' });
		try { await enter(); }
		catch (e) {
			console.warn('account', e.code || e);
			if (e.code === 'SIGNED_OUT') { delete me.refresh; keepMe(); entry('in', SAY.SIGNED_OUT); }
			else if (me.owner === me.uid) { me.loose = 1; keepMe(); here = true; hide(); draw(); letIn(); } // no internet: this account's copy is here, go on with it
			else { entry('in'); say(e); }
		}
	} else entry(me.uid ? 'in' : 'up');
	await inside; guest = null;
	if (me.refresh && !me.ok && token) auth('lookup', { idToken: token }).then(r => { me.ok = r.users?.[0]?.emailVerified ? 1 : 0; keepMe(); draw(); }).catch(() => { });
})();

// ---------------------------------------------------------------- the box on the start screen and in the menu
const boxes = () => [...document.querySelectorAll('.acctBox')];
function draw() {
	for (const b of boxes()) {
		b.hidden = false; const q = s => b.querySelector(s), on = !!me.refresh;
		q('.acWho').textContent = on ? `📧 ${me.email}` : '📧 로그인하지 않았어요';
		q('.acNote').textContent = !on ? '지금 기록은 이 기기에만 있어요. 게임을 다시 열면 로그인할 수 있어요.' : me.ok ? '기록은 이 계정에 저장돼요.' : '기록은 이 계정에 저장돼요. 메일함에서 확인 링크를 눌러 두면 비밀번호를 잊어도 찾을 수 있어요.';
		q('.acVerify').hidden = !on || !!me.ok; q('.acOut').hidden = q('.acPw').hidden = q('.acDel').hidden = !on;
	}
}
function wireBoxes() {
	const note = t => boxes().forEach(b => { b.querySelector('.acNote').textContent = t; });
	const run = fn => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (err) { note(SAY[err.code] || '잘 안 됐어요. 다시 해 보세요.'); } b.disabled = false; };
	for (const b of boxes()) {
		b.querySelector('.acVerify').onclick = run(async () => { await mail('VERIFY_EMAIL', { idToken: await idToken() }); note('확인 메일을 보냈어요. 안 보이면 스팸함도 확인해 주세요.'); });
		b.querySelector('.acPw').onclick = run(async () => { await mail('PASSWORD_RESET', { email: me.email }); note('비밀번호를 바꾸는 메일을 보냈어요.'); });
		b.querySelector('.acOut').onclick = run(async () => {
			if (!confirm('로그아웃할까요? 기록은 계정에 남고, 이 기기에서는 지워져요.')) return;
			hooks.save?.(); if (busy) await busy;
			const r = await sync(); if (r === 'MOVED') return;
			if (r !== 'ok') put(STASH + me.uid, JSON.stringify({ ...collect(), rev: me.rev })); // comes back when the same account signs in here
			clear();
		});
		b.querySelector('.acDel').onclick = () => {
			show('del', { title: '🗑 계정 지우기', text: `${me.email} 계정과 게임 기록이 모두 지워지고 되돌릴 수 없어요. 지우려면 비밀번호를 적어 주세요.`, go: '계정 지우기', pass: 'current-password', alt: '그만두기' }, async () => {
				const r = await auth('signInWithPassword', { email: me.email, password: $('acPass').value, returnSecureToken: true }); signed(r);
				account.frozen = true;
				try { if (busy) await busy; await ask(docUrl(), { method: 'DELETE', headers: { Authorization: 'Bearer ' + r.idToken } }); await auth('delete', { idToken: r.idToken }); } catch (e) { account.frozen = false; throw e; }
				put(STASH + me.uid, ''); clear(); await new Promise(() => { });
			});
			$('acAlt').onclick = hide;
		};
	}
}
function clear() { // leaves nothing of the player on this device but the browser id, which bans are tied to
	account.frozen = true; put(SAVE, ''); put(PALS, ''); put(ME, JSON.stringify({ pidOf: me.uid })); location.reload();
}
