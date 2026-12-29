// The pictures on the cards of the car shop (assets/shop/<type>.webp), taken by the game itself.
//   node tools/cars/shop.mjs [folder with a built game] [port]
// then start the game at http://localhost:8790, go to the car shop, and in the browser's console:
//   for (const t of __game.carShop.forSale()) await fetch('/shot/' + t, { method: 'POST', body: await (await fetch(await __game.carShop.photo(t))).blob() });
// Build again afterwards. A vehicle without a picture is photographed in the shop instead, so this only saves the players time.
import fs from 'fs';
import http from 'http';
import path from 'path';
const root = path.resolve(process.argv[2] || '..'), port = +process.argv[3] || 8790, out = new URL('../../../assets/shop/', import.meta.url);
const TYPE = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.glb': 'model/gltf-binary', '.wasm': 'application/wasm' };
http.createServer((q, r) => {
	const p = decodeURIComponent(q.url.split('?')[0]), t = p.match(/^\/shot\/(\w+)$/)?.[1];
	if (q.method === 'POST' && t) { const b = []; q.on('data', d => b.push(d)).on('end', () => { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(new URL(t + '.webp', out), Buffer.concat(b)); console.log(t); r.end('ok'); }); return; }
	const f = path.join(root, p.endsWith('/') ? p + 'index.html' : p); if (!f.startsWith(root + path.sep)) { r.writeHead(403).end(); return; }
	fs.readFile(f, (e, d) => { if (e) r.writeHead(404).end(); else r.writeHead(200, { 'content-type': TYPE[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' }).end(d); });
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
