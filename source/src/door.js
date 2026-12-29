// 게임 암호: everyone types the password when they open the game. There is no server to ask, so the password itself is the key.
// - world key: made from the password. It names the secret topic players meet on and encrypts everything they send, so online
//   play needs the real password even in a modified copy of the game. door.json holds only a salt and the key's hash.
// - it is kept for this tab only: a reload (every update reloads the game) doesn't ask again, opening the game again does.
// - who has a developer code doesn't need the password: the code opens a sealed copy of the world key (door.json, keys), and the
//   device keeps the key (PASS) for as long as developer mode is on there. main.js says so through door.keep().
// New password: npm run set-password, then npm run set-codes, which seals it for the codes
import DOOR from './door.json';
import { sub, sha, toHex, fromHex, passwordKey, asKorean, openWorld } from './doorcrypt.js';
import { readCode, DEV_ID, SUPER_ID } from './codes.js';

const KEY = 'eungaecity_key', PASS = 'eungaecity_pass', IDS = { dev: DEV_ID, super: SUPER_ID };
const enc = new TextEncoder(), dec = new TextDecoder();
// left over from the time when the owner approved each player
try { for (const k of ['world', 'knock', 'owner', 'approved']) localStorage.removeItem('eungaecity_' + k); } catch { }

const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
let world = null, worldAes = null;
async function useWorld(w) {
	if (w.length !== 32 || toHex(await sha(w)) !== DOOR.world) return false;
	worldAes = await aesKey(w); world = w;
	try { sessionStorage.setItem(KEY, toHex(w)); } catch { }
	return true;
}

const getPass = () => { try { const p = JSON.parse(localStorage.getItem(PASS)); return p && IDS[p.k] && p.id === IDS[p.k] ? p : null; } catch { return null; } };
// may this browser use that code instead of the password? The same records as online.js reads
function welcome(kind) {
	if (kind === 'super') return true; if (kind !== 'dev') return false;
	try { const q = JSON.parse(localStorage.getItem('eungaecity_bans'))?.[localStorage.getItem('eungaecity_pid')]; return !(q?.a || q?.b); } catch { return true; }
}
let byPass = false; // in without the password, so out again together with developer mode

export const door = {
	code: null, // the kind of code typed on the password screen
	// developer mode is on ('dev', 'super') or off (null) in this browser
	keep(kind) {
		try {
			if (kind && world) localStorage.setItem(PASS, JSON.stringify({ k: kind, id: IDS[kind], w: toHex(world), c: byPass ? 1 : 0 }));
			else if (!kind) { if (byPass || getPass()?.c) sessionStorage.removeItem(KEY); localStorage.removeItem(PASS); byPass = false; }
		} catch { }
	},
	async unlockCode(text) {
		const q = await readCode(text), sealed = DOOR.keys?.[q?.kind]; if (!sealed || !welcome(q.kind)) return false;
		const w = await openWorld(q.key, sealed); if (!w || !await useWorld(w)) return false;
		byPass = true; this.code = q.kind; return true;
	},
	supported: !!globalThis.crypto?.subtle, // missing on plain http pages
	get open() { return !!world; },
	// as typed, as Korean keys, and the same with Caps Lock left on
	async unlock(password) {
		for (const p of new Set([password, asKorean(password), asKorean(password.toLowerCase())])) if (await useWorld(await passwordKey(p, DOOR.salt, DOOR.rounds))) return true;
		return false;
	},
	topic: async room => toHex((await sub(world, 'room:' + room)).slice(0, 16)),
	async seal(topic, obj) {
		const iv = crypto.getRandomValues(new Uint8Array(12));
		const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(topic) }, worldAes, enc.encode(JSON.stringify(obj))));
		const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
		return out;
	},
	// null for anything that was not sealed with the same key for the same topic
	async unseal(topic, bytes) {
		try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(topic) }, worldAes, bytes.slice(12)))); } catch { return null; }
	},
};

// The password screen. door.ready resolves once the right password is in.
const $ = id => document.getElementById(id);
door.ready = (async () => {
	const box = $('lock'), input = $('lockIn'), msg = $('lockMsg'), go = $('lockGo');
	const behind = ['intro', 'notes'].map($); // Tab must not reach the start button under the password screen
	if (door.supported) try {
		if (await useWorld(fromHex(sessionStorage.getItem(KEY) || ''))) { byPass = !!getPass()?.c; return; }
		const p = getPass(); if (p && welcome(p.k) && await useWorld(fromHex(p.w))) { byPass = true; return; }
	} catch (e) { console.warn(e); }
	box.hidden = false; behind.forEach(e => { e.inert = true; });
	if (!door.supported) { input.disabled = go.disabled = true; msg.textContent = '이 주소에서는 열 수 없어요. https로 시작하는 주소로 열어 주세요.'; return new Promise(() => { }); }
	if (matchMedia('(pointer: fine)').matches) input.focus(); // on a phone this would only throw up the keyboard
	for (const t of ['keydown', 'keyup']) input.addEventListener(t, e => e.stopPropagation());
	const eye = $('lockEye');
	const show = on => { input.classList.toggle('shown', on); eye.textContent = on ? '🙈 가리기' : '👁 보기'; eye.setAttribute('aria-pressed', on); };
	eye.onpointerdown = e => e.preventDefault(); // keep the keyboard open and the half-typed syllable alive
	eye.onclick = () => show(!input.classList.contains('shown'));
	await new Promise(done => {
		$('lockForm').onsubmit = async e => {
			e.preventDefault();
			if (go.disabled || !input.value.trim()) return;
			go.disabled = true; msg.textContent = '확인 중…';
			let ok = false;
			try { ok = await door.unlock(input.value) || await door.unlockCode(input.value); } catch (err) { console.warn(err); }
			go.disabled = false;
			if (ok) { msg.textContent = ''; done(); return; }
			msg.textContent = '암호가 틀렸어요. 👁 버튼으로 친 글자를 확인해 보세요.';
			input.select();
		};
	});
	input.blur(); input.value = ''; show(false); box.hidden = true; behind.forEach(e => { e.inert = false; });
})();
