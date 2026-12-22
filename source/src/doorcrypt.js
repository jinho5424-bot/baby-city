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
// Keyboards send the same Hangul in different Unicode forms, digits can be full-width and phones add spaces: all of that counts as equal.
const tidy = s => String(s).normalize('NFKC').replace(/\s+/g, '').toLowerCase();
// slow on purpose, so that guessing from the hash in door.json takes longer
export async function passwordKey(password, saltHex, rounds) {
	const k = await crypto.subtle.importKey('raw', enc.encode(tidy(password)), 'PBKDF2', false, ['deriveBits']);
	return new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: fromHex(saltHex), iterations: rounds }, k, 256));
}
