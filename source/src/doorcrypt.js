// Password -> key, shared by the game (door.js) and tools/set-password.mjs. Works in browsers and Node.
const enc = new TextEncoder();
export const toHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const fromHex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
export const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
export function sub(secret, label) {
	const l = enc.encode(label), b = new Uint8Array(secret.length + l.length);
	b.set(secret); b.set(l, secret.length);
	return sha(b);
}
// Keyboards send the same Hangul in different Unicode forms, digits can be full-width, phones add spaces and pasting can bring
// invisible characters: all of that counts as equal.
const tidy = s => String(s).normalize('NFKC').replace(/[\s\p{Cf}]+/gu, '').toLowerCase();

// The dots on the password screen hide it when the keyboard is in English mode or sends loose letters (ㅇㅡㅇ), so the typed keys
// are also read the way a standard Korean (두벌식) keyboard would put them together.
const LEAD = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ', VOWEL = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ', TAIL = ' ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ';
const PAIR = { ㅗㅏ: 'ㅘ', ㅗㅐ: 'ㅙ', ㅗㅣ: 'ㅚ', ㅜㅓ: 'ㅝ', ㅜㅔ: 'ㅞ', ㅜㅣ: 'ㅟ', ㅡㅣ: 'ㅢ', ㄱㅅ: 'ㄳ', ㄴㅈ: 'ㄵ', ㄴㅎ: 'ㄶ', ㄹㄱ: 'ㄺ', ㄹㅁ: 'ㄻ', ㄹㅂ: 'ㄼ', ㄹㅅ: 'ㄽ', ㄹㅌ: 'ㄾ', ㄹㅍ: 'ㄿ', ㄹㅎ: 'ㅀ', ㅂㅅ: 'ㅄ' };
const SPLIT = Object.fromEntries(Object.entries(PAIR).map(([k, v]) => [v, k]));
const KEYS = Object.fromEntries([...'qwertyuiopasdfghjklzxcvbnm'].map((k, i) => [k, 'ㅂㅈㄷㄱㅅㅛㅕㅑㅐㅔㅁㄴㅇㄹㅎㅗㅓㅏㅣㅋㅌㅊㅍㅠㅜㅡ'[i]]));
Object.assign(KEYS, { Q: 'ㅃ', W: 'ㅉ', E: 'ㄸ', R: 'ㄲ', T: 'ㅆ', O: 'ㅒ', P: 'ㅖ' });
export function asKorean(text) {
	const jamo = [...String(text).normalize('NFC').replace(/[\s\p{Cf}]+/gu, '')].flatMap(ch => {
		const n = ch.charCodeAt(0) - 0xac00;
		const parts = n >= 0 && n < 11172 ? [LEAD[Math.floor(n / 588)], VOWEL[Math.floor(n / 28) % 21], TAIL[n % 28].trim()] : [KEYS[ch] || KEYS[ch.toLowerCase()] || ch];
		return parts.flatMap(p => [...(SPLIT[p] || p)]);
	});
	let out = '', l = '', v = '', t = '';
	const flush = () => { out += l && v ? String.fromCharCode(0xac00 + (LEAD.indexOf(l) * 21 + VOWEL.indexOf(v)) * 28 + (t ? TAIL.indexOf(t) : 0)) : l + v; l = v = t = ''; };
	for (const c of jamo) {
		if (VOWEL.includes(c)) {
			if (t) { const two = SPLIT[t] || t, next = two[two.length - 1]; t = two.slice(0, -1); flush(); l = next; v = c; } // the last consonant moves on: 응ㅐ -> 으ㅇㅐ
			else if (v && PAIR[v + c]) v = PAIR[v + c];
			else { if (v) flush(); v = c; }
		} else if (LEAD.includes(c)) {
			if (l && v && !t && TAIL.includes(c)) t = c;
			else if (t && PAIR[t + c]) t = PAIR[t + c];
			else { flush(); l = c; }
		} else { flush(); out += c; }
	}
	flush();
	return out;
}
// the world key sealed for a code: whoever types the code gets in without the password, and nobody can read either out of it
const box = async (codeKey, use) => crypto.subtle.importKey('raw', await sub(codeKey, 'door'), 'AES-GCM', false, [use]);
export async function sealWorld(codeKey, world) {
	const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await box(codeKey, 'encrypt'), world));
	return toHex(iv) + toHex(ct);
}
export async function openWorld(codeKey, hex) {
	const b = fromHex(hex); try { return new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, await box(codeKey, 'decrypt'), b.slice(12))); } catch { return null; }
}
// slow on purpose, so that guessing from the hash in door.json takes longer
export async function passwordKey(password, saltHex, rounds) {
	const k = await crypto.subtle.importKey('raw', enc.encode(tidy(password)), 'PBKDF2', false, ['deriveBits']);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: rounds }, k, 256));
}
