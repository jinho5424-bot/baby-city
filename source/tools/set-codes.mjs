// Sets the developer code and the connection code (typed on the network error screen, it lets a banned browser back in):
// npm run set-codes, type one, Enter, type the other, Enter. Then build and release.
// Only a salt and hashes go into src/codes.json. Never write the codes themselves into a file: this repository is public.
import fs from 'fs';
import readline from 'readline/promises';
import { passwordKey, sub, toHex } from '../src/doorcrypt.js';
const lines = readline.createInterface({ input: process.stdin })[Symbol.asyncIterator]();
const ask = async what => { process.stdout.write(what + ': '); return (await lines.next()).value?.trim(); };
const dev = await ask('developer code'), sup = await ask('super developer code'), link = await ask('connection code');
if (!dev || !sup || !link || new Set([dev, sup, link]).size < 3) { console.error('three different codes are needed'); process.exit(1); }
const salt = toHex(crypto.getRandomValues(new Uint8Array(16))), rounds = 600000;
const hash = async (code, label) => toHex(await sub(await passwordKey(code, salt, rounds), label));
fs.writeFileSync(new URL('../src/codes.json', import.meta.url), JSON.stringify({ salt, rounds, dev: await hash(dev, 'dev'), super: await hash(sup, 'super'), link: await hash(link, 'link') }) + '\n');
console.log('ok: src/codes.json');
process.exit(0);
