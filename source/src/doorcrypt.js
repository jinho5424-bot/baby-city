// Small key helpers shared by the game (door.js) and tools/new-owner-code.mjs. Works in browsers and Node.
const enc = new TextEncoder();
export const toHex = b => Array.from(b, x => x.toString(16).padStart(2, '0')).join('');
export const fromHex = h => new Uint8Array((h.match(/../g) || []).map(x => parseInt(x, 16)));
export const b64 = b => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
export const sha = async b => new Uint8Array(await crypto.subtle.digest('SHA-256', b));
export function sub(secret, label) {
	const l = enc.encode(label), b = new Uint8Array(secret.length + l.length);
	b.set(secret); b.set(l, secret.length);
	return sha(b);
}
// private key d + the uncompressed public point (04 | x | y) -> JWK
export const ownerJwk = (d, pub) => { const p = unb64(pub); return { kty: 'EC', crv: 'P-256', d, x: b64(p.slice(1, 33)), y: b64(p.slice(33, 65)) }; };
