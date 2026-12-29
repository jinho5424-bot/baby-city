// Sets the developer code and the connection code (typed on the network error screen, it lets a banned browser back in):
// npm run set-codes, type each when asked, and the game password, which is sealed for the first two (src/door.json). An empty line keeps
// that code as it is; its seal stays too. Then build and release.
// Only a salt and hashes go into src/codes.json. Never write the codes themselves into a file: this repository is public.
import fs from 'fs';
import readline from 'readline/promises';
import { passwordKey, sub, sha, sealWorld, toHex } from '../src/doorcrypt.js';
const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const ask = async what => { process.stdout.write(what + ': '); return (await lines.next()).value?.trim(); };
const at = f => new URL('../src/' + f, import.meta.url), read = f => JSON.parse(fs.readFileSync(at(f)));
const codes = read('codes.json'), door = read('door.json'), typed = { dev: await ask('developer code'), super: await ask('super developer code'), link: await ask('connection code') };
const password = await ask('game password'), world = await passwordKey(password || '', door.salt, door.rounds);
if (toHex(await sha(world)) !== door.world) { console.error('that is not the game password'); process.exit(1); }
const given = Object.values(typed).filter(Boolean); if (new Set([...given, password]).size <= given.length) console.warn('WARNING: two of these are the same; whoever knows the game password could be an admin');
door.keys ||= {};
for (const k in typed) if (typed[k]) {
	const key = await passwordKey(typed[k], codes.salt, codes.rounds); codes[k] = toHex(await sub(key, k));
	if (k !== 'link') door.keys[k] = await sealWorld(key, world);
}
fs.writeFileSync(at('codes.json'), JSON.stringify(codes) + '\n'); fs.writeFileSync(at('door.json'), JSON.stringify(door) + '\n');
console.log('ok: src/codes.json, src/door.json');
process.exit(0);
