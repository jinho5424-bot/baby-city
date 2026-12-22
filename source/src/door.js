// 온라인 입장 승인: only the owner of the game lets players online. There is no server to ask, so keys do the job.
// - world key: names the secret topic players meet on and encrypts everything they send. Never in the code;
//   door.json holds only its hash, so a browser can tell the real key from a fake one.
// - owner code: a private key that only the owner has. The world key is derived from it. Its public half is in door.json.
// - a new player "knocks" with a public key of their own; the owner's game answers with the world key, readable only by them.
// New owner code (undoes every approval): npm run new-owner-code
import DOOR from './door.json';
import { sub, sha, toHex, fromHex, b64, unb64, ownerJwk } from './doorcrypt.js';
import { Mqtt } from './mqtt.js';

const WORLD_KEY = 'eungaecity_world', ME_KEY = 'eungaecity_knock', OWNER_KEY = 'eungaecity_owner', OK_KEY = 'eungaecity_approved';
const KNOCK = 'eungaecity/v2/knock/', GRANT = 'eungaecity/v2/grant/';
const EC = { name: 'ECDH', namedCurve: 'P-256' }, PUB_LEN = 65, MAX_ASKS = 50, REASK_MS = 60000, RETRY_MS = 10000;
const enc = new TextEncoder(), dec = new TextDecoder();
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { } } };

const sleep = ms => new Promise(r => setTimeout(r, ms));
const aesKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
async function sealWith(key, topic, obj) {
	const iv = crypto.getRandomValues(new Uint8Array(12));
	const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: enc.encode(topic) }, key, enc.encode(JSON.stringify(obj))));
	const out = new Uint8Array(12 + ct.length); out.set(iv); out.set(ct, 12);
	return out;
}
// null for anything that was not sealed with the same key for the same topic
async function unsealWith(key, topic, bytes) {
	try { return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12), additionalData: enc.encode(topic) }, key, bytes.slice(12)))); } catch { return null; }
}
const importPub = raw => crypto.subtle.importKey('raw', raw, EC, false, []);
const sharedKey = async (priv, pubRaw) => aesKey(await crypto.subtle.deriveBits({ name: 'ECDH', public: await importPub(pubRaw) }, priv, 256));
const ridOf = async pubRaw => toHex((await sha(pubRaw)).slice(0, 10));

let world = null, worldAes = null, ownerPriv = null;
async function useWorld(w) {
	if (w?.length !== 32 || toHex(await sha(w)) !== DOOR.world) return false;
	worldAes = await aesKey(w); world = w; store.set(WORLD_KEY, toHex(w));
	return true;
}

export const door = {
	supported: !!globalThis.crypto?.subtle, // missing on plain http pages
	get open() { return !!world; },
	get isOwner() { return !!ownerPriv; },
	topic: async room => toHex((await sub(world, 'room:' + room)).slice(0, 16)),
	seal: (topic, obj) => sealWith(worldAes, topic, obj),
	unseal: (topic, bytes) => unsealWith(worldAes, topic, bytes),
	looksLikeOwnerCode: s => /^eungae-[\w-]{43}$/.test(String(s).trim()),
	async setOwner(code) {
		try {
			const d = String(code).trim().slice(7);
			if (!await useWorld(await sub(unb64(d), 'world'))) return false;
			ownerPriv = await crypto.subtle.importKey('jwk', ownerJwk(d, DOOR.owner), EC, false, ['deriveBits']);
			store.set(OWNER_KEY, String(code).trim());
			return true;
		} catch (e) { console.warn(e); return false; }
	},
};
door.ready = (async () => {
	if (!door.supported) return;
	try {
		await useWorld(fromHex(store.get(WORLD_KEY) || ''));
		if (store.get(OWNER_KEY)) await door.setOwner(store.get(OWNER_KEY));
	} catch (e) { console.warn(e); }
})();

// The entrance: one connection that either waits for an answer (player) or shows who is asking (owner).
export function createLobby(ctx) {
	// ctx: { brokers, onGranted(), onDenied(), onAsks(list of { rid, name }), onWatch() }
	let cli = null, run = 0, watching = new Set(), mode = null, me = null, name = '', askId = '', timer = 0;
	const asks = new Map(); // rid -> { rid, name, q, key, c: the connection it came in on }
	let approved = new Set(); try { approved = new Set(JSON.parse(store.get(OK_KEY)) || []); } catch { }
	const changed = () => ctx.onAsks?.([...asks.values()].map(a => ({ rid: a.rid, name: a.name })));

	async function identity() {
		if (me) return me;
		let priv, pubRaw;
		try {
			const s = JSON.parse(store.get(ME_KEY));
			priv = await crypto.subtle.importKey('jwk', s.k, EC, false, ['deriveBits']); pubRaw = unb64(s.p);
		} catch {
			const kp = await crypto.subtle.generateKey(EC, true, ['deriveBits']);
			priv = kp.privateKey; pubRaw = new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey));
			store.set(ME_KEY, JSON.stringify({ k: await crypto.subtle.exportKey('jwk', kp.privateKey), p: b64(pubRaw) }));
		}
		return me = { pubRaw, rid: await ridOf(pubRaw), key: await sharedKey(priv, unb64(DOOR.owner)) };
	}

	// ---- player side
	async function knock() {
		const c = cli; if (!c || mode !== 'ask') return;
		const t = KNOCK + me.rid, body = await sealWith(me.key, t, { n: name, q: askId });
		const out = new Uint8Array(PUB_LEN + body.length); out.set(me.pubRaw); out.set(body, PUB_LEN);
		if (cli === c && mode === 'ask') c.publish(t, out, true); // retained, so the owner sees it later too
	}
	async function onGrant(topic, bytes) {
		if (!bytes.length) return;
		const m = await unsealWith(me.key, topic, bytes);
		if (!m || mode !== 'ask') return;
		if (m.w ? !await useWorld(fromHex(m.w)) : m.q !== askId) return;
		cli?.publish(topic, '', true); cli?.publish(KNOCK + me.rid, '', true); // tidy up the public broker
		stop();
		if (m.w) ctx.onGranted?.(); else ctx.onDenied?.();
	}

	// ---- owner side
	async function onKnock(c, topic, bytes) {
		const rid = topic.slice(KNOCK.length);
		if (!bytes.length) { if (asks.get(rid)?.c === c && asks.delete(rid)) changed(); return; }
		if (bytes.length < PUB_LEN + 28 || bytes.length > 1000) return;
		const pubRaw = bytes.slice(0, PUB_LEN);
		if (await ridOf(pubRaw) !== rid) return;
		const key = await sharedKey(ownerPriv, pubRaw), m = await unsealWith(key, topic, bytes.slice(PUB_LEN));
		if (!m || mode !== 'owner') return;
		const a = { rid, key, c, q: String(m.q || ''), name: String(m.n || '').trim().slice(0, 12) || '???' };
		if (approved.has(rid)) { answer(a, true); return; } // approved before, but the answer got lost
		if (!asks.has(rid) && asks.size >= MAX_ASKS) return;
		asks.set(rid, a); changed();
	}
	async function answer(a, yes) {
		const c = a.c; if (!c.connected) return false;
		const t = GRANT + a.rid, body = await sealWith(a.key, t, yes ? { w: toHex(world) } : { q: a.q });
		if (!c.connected) return false;
		c.publish(t, body, true); c.publish(KNOCK + a.rid, '', true);
		if (yes) { approved.add(a.rid); store.set(OK_KEY, JSON.stringify([...approved])); }
		if (asks.delete(a.rid)) changed();
		return true;
	}

	// ---- connection
	// the owner listens on every broker, because a player's network may only reach one of them
	function openAll() {
		const my = ++run;
		for (const url of ctx.brokers) (async () => {
			while (my === run) {
				const c = new Mqtt(url, { clientId: 'ek-' + Math.random().toString(36).slice(2, 12) });
				try { await c.connect(); } catch { await sleep(RETRY_MS * 3); continue; }
				if (my !== run) { c.close(); return; }
				watching.add(c); ctx.onWatch?.();
				const closed = new Promise(r => { c.onclose = r; });
				let inbox = Promise.resolve();
				c.onmessage = (topic, bytes) => { inbox = inbox.then(() => mode === 'owner' && onKnock(c, topic, bytes)).catch(e => console.warn(e)); };
				c.subscribe(KNOCK + '+');
				await closed;
				watching.delete(c); ctx.onWatch?.();
				await sleep(2000);
			}
		})();
	}
	async function open() {
		const my = ++run; clearInterval(timer);
		while (my === run) {
			for (const url of ctx.brokers) {
				const c = new Mqtt(url, { clientId: 'ek-' + Math.random().toString(36).slice(2, 12) });
				try { await c.connect(); } catch { if (my !== run) return; continue; }
				if (my !== run) { c.close(); return; }
				cli = c;
				let inbox = Promise.resolve();
				c.onmessage = (topic, bytes) => { inbox = inbox.then(() => cli === c && mode === 'ask' && onGrant(topic, bytes)).catch(e => console.warn(e)); };
				c.onclose = () => { if (cli === c) { cli = null; setTimeout(() => my === run && open(), 2000); } };
				c.subscribe(GRANT + me.rid); setTimeout(() => cli === c && knock(), 1000); timer = setInterval(knock, REASK_MS); // an answer may already be waiting
				return;
			}
			await sleep(RETRY_MS);
		}
	}
	function stop() { run++; mode = null; clearInterval(timer); const c = cli; cli = null; if (c) setTimeout(() => c.close(), 100); }

	return {
		get watching() { return watching.size > 0; },
		get waiting() { return mode === 'ask'; },
		async ask(n) {
			await door.ready;
			if (!door.supported || door.open) return;
			name = n;
			if (mode === 'ask') { knock(); return; }
			mode = 'ask'; askId = Math.random().toString(36).slice(2, 10);
			await identity();
			if (mode === 'ask') open();
		},
		cancel() { if (mode !== 'ask') return; if (me) cli?.publish(KNOCK + me.rid, '', true); stop(); },
		watch() { if (door.isOwner && mode !== 'owner') { stop(); mode = 'owner'; openAll(); } },
		answer: (rid, yes) => { const a = asks.get(rid); return a ? answer(a, yes) : Promise.resolve(false); },
	};
}
