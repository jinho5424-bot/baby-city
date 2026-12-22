// Service worker: lets the game open and run without internet. build.mjs copies this file to the site root as is.
// - the page itself always comes from the network when there is one, so a release still reaches everyone at once;
//   the saved copy is only used when the network fails or takes too long to answer.
// - files under assets/ are asked for as path?h=<hash of the content> (see offline.js), so a saved one can never be out of date.
// - everything else (version.json, other sites) goes straight to the network.
const CACHE = 'eungae-files'; // same name as in offline.js
const PAGE = './', SHELL = ['manifest.json', 'icon.png', 'apple-touch-icon.png'];
const SLOW = 6000, SLOW_UPDATE = 25000; // ms to wait for the page; longer when the game reloads to get a new version (?v=)

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', e => {
	const r = e.request, u = new URL(r.url), root = new URL(self.registration.scope);
	if (r.method !== 'GET' || u.origin !== root.origin || !u.pathname.startsWith(root.pathname)) return;
	const path = u.pathname.slice(root.pathname.length);
	if (r.mode === 'navigate') { if (path === '' || path === 'index.html') e.respondWith(page(e, u)); }
	else if (path.startsWith('assets/') && u.searchParams.has('h')) e.respondWith(asset(e, path));
	else if (SHELL.includes(path)) e.respondWith(shell(e, path));
});

const keep = (key, res) => caches.open(CACHE).then(c => c.put(key, res)).catch(() => { }); // a full disk must not stop the game
const saved = (key, opt) => caches.open(CACHE).then(c => c.match(key, { ignoreVary: true, ...opt })).catch(() => undefined);

async function page(e, u) {
	const net = fetch(u.href, { cache: 'no-cache' }).then(res => {
		if (!res.ok) throw new Error('page ' + res.status);
		e.waitUntil(keep(PAGE, res.clone()));
		return res;
	});
	e.waitUntil(net.catch(() => { })); // a slow answer is still saved for next time
	const old = await saved(PAGE);
	if (!old) return net.catch(() => fetch(e.request));
	const slow = new Promise(ok => setTimeout(ok, u.searchParams.has('v') ? SLOW_UPDATE : SLOW, old));
	return Promise.race([net, slow]).catch(() => old);
}

async function shell(e, path) {
	try { const res = await fetch(e.request); if (res.ok) e.waitUntil(keep(path, res.clone())); return res; }
	catch (err) { const old = await saved(path); if (old) return old; throw err; }
}

async function asset(e, path) {
	const r = e.request, range = r.headers.get('range');
	const hit = await saved(r.url);
	if (hit) return range ? part(hit, range) : hit;
	try {
		const res = await fetch(r);
		if (res.status === 200 && !range) e.waitUntil(keep(r.url, res.clone()));
		return res;
	} catch (err) {
		// no internet and this version of the file was never saved: an older one is better than nothing. Not for sound packs, whose clip times are in the page
		const old = !path.startsWith('assets/sound/') && await saved(r.url, { ignoreSearch: true });
		if (old) return range ? part(old, range) : old;
		throw err;
	}
}

// the radio asks for pieces of a file, and iPhones refuse to play when they get the whole file instead
async function part(res, range) {
	const b = await res.blob(), m = /^bytes=(\d*)-(\d*)$/.exec(range);
	let a = 0, z = b.size - 1;
	if (m && m[1]) { a = +m[1]; if (m[2]) z = Math.min(z, +m[2]); } else if (m && m[2]) a = Math.max(0, b.size - m[2]);
	if (a > z) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${b.size}` } });
	return new Response(b.slice(a, z + 1), { status: 206, headers: { 'Content-Type': res.headers.get('Content-Type') || 'audio/mpeg', 'Content-Length': z - a + 1, 'Content-Range': `bytes ${a}-${z}/${b.size}`, 'Accept-Ranges': 'bytes' } });
}
