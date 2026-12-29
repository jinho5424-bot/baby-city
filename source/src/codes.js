// Developer code and connection code. The repository is public, so codes.json only holds a salt and hashes; the codes themselves
// are written down nowhere. New codes: npm run set-codes. Changing the developer code switches developer mode off for everyone
// who typed the old one, until they type the new one.
import CODES from './codes.json';
import { passwordKey, sub, toHex, asKorean } from './doorcrypt.js';

// 'dev', 'super', 'link' or null; reads the keys the way the game password does (English keyboard mode, Caps Lock)
export const whichCode = async text => (await readCode(text))?.kind || null;
export async function readCode(text) { // { kind, key }: the key opens what is sealed for that code (door.js)
	if (!text.trim() || !globalThis.crypto?.subtle) return null;
	for (const t of new Set([text, asKorean(text), asKorean(text.toLowerCase())])) {
		const key = await passwordKey(t, CODES.salt, CODES.rounds);
		for (const k of ['dev', 'super', 'link']) if (CODES[k] && toHex(await sub(key, k)) === CODES[k]) return { kind: k, key };
	}
	return null;
}
export const DEV_ID = CODES.dev.slice(0, 12); // kept in the save next to admin: true
export const SUPER_ID = (CODES.super || '').slice(0, 12); // the same for the super developer (superDev: true)
