// Sets the game password: npm run set-password, type it, Enter. Then build and release.
// Only a salt and a hash go into src/door.json. Never write the password itself into a file: this repository is public.
// A new password also moves online play to a new place; bans follow once an admin's browser or the banned browser itself comes back.
import fs from 'fs';
import readline from 'readline/promises';
import { passwordKey, sha, toHex } from '../src/doorcrypt.js';
const rl = readline.createInterface({ input: process.stdin });
process.stdout.write('password: ');
const password = (await rl[Symbol.asyncIterator]().next()).value?.trim();
rl.close();
if (!password) { console.error('no password given'); process.exit(1); }
const salt = toHex(crypto.getRandomValues(new Uint8Array(16))), rounds = 600000;
const world = toHex(await sha(await passwordKey(password, salt, rounds)));
fs.writeFileSync(new URL('../src/door.json', import.meta.url), JSON.stringify({ salt, rounds, world }) + '\n');
console.log('ok: src/door.json. Now run set-codes, or the codes no longer open the game without the password');
