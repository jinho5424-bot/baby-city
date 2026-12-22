// 게임 암호: everyone types the password when they open the game. There is no server to ask, so the password itself is the key.
// - world key: made from the password. It names the secret topic players meet on and encrypts everything they send, so online
//   play needs the real password even in a modified copy of the game. door.json holds only a salt and the key's hash.
// - it is kept for this tab only: a reload (every update reloads the game) doesn't ask again, opening the game again does.
// New password: npm run set-password
import DOOR from './door.json';
import { sub, sha, toHex, fromHex, passwordKey } from './doorcrypt.js';

const KEY = 'eungaecity_key';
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

export const door = {
	supported: !!globalThis.crypto?.subtle, // missing on plain http pages
	get open() { return !!world; },
	unlock: async password => useWorld(await passwordKey(password, DOOR.salt, DOOR.rounds)),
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
	if (door.supported) try { if (await useWorld(fromHex(sessionStorage.getItem(KEY) || ''))) return; } catch (e) { console.warn(e); }
	box.hidden = false; behind.forEach(e => { e.inert = true; });
	if (!door.supported) { input.disabled = go.disabled = true; msg.textContent = '이 주소에서는 열 수 없어요. https로 시작하는 주소로 열어 주세요.'; return new Promise(() => { }); }
	if (matchMedia('(pointer: fine)').matches) input.focus(); // on a phone this would only throw up the keyboard
	for (const t of ['keydown', 'keyup']) input.addEventListener(t, e => e.stopPropagation());
	await new Promise(done => {
		$('lockForm').onsubmit = async e => {
			e.preventDefault();
			if (go.disabled || !input.value.trim()) return;
			go.disabled = true; msg.textContent = '확인 중…';
			let ok = false;
			try { ok = await door.unlock(input.value); } catch (err) { console.warn(err); }
			go.disabled = false;
			if (ok) { msg.textContent = ''; done(); return; }
			msg.textContent = /[a-z]{4}/i.test(input.value) ? '암호가 틀렸어요. 한글 자판인지 확인해 주세요.' : '암호가 틀렸어요. 다시 입력해 주세요.';
			input.select();
		};
	});
	input.blur(); input.value = ''; box.hidden = true; behind.forEach(e => { e.inert = false; });
})();
