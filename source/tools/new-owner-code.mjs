// Makes a new owner code (주인 코드) and writes its public half to src/door.json. Every earlier approval stops working.
// The code is printed once and saved nowhere: never commit it, this repository is public.
import fs from 'fs';
import { sub, sha, toHex, b64, unb64 } from '../src/doorcrypt.js';
const kp = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
const { d } = await crypto.subtle.exportKey('jwk', kp.privateKey);
const owner = b64(new Uint8Array(await crypto.subtle.exportKey('raw', kp.publicKey)));
const world = toHex(await sha(await sub(unb64(d), 'world')));
fs.writeFileSync(new URL('../src/door.json', import.meta.url), JSON.stringify({ owner, world }) + '\n');
console.log('eungae-' + d);
