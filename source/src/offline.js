// 데이터 없이 하기: saves the whole game on the device so that it opens without internet. sw.js answers from the saved files.
// ASSET_FILES is made by build.mjs: { 'assets/…': [hash of the content, bytes] }. The hash goes into the address, so a
// changed file has a new address and unchanged ones are never downloaded twice, not even across releases.
import * as THREE from 'three';
const FILES = ASSET_FILES;
const CACHE = 'eungae-files', WANT = 'eungae-offline'; // WANT: the player asked for it, so later versions keep it complete
export const assetUrl = p => FILES[p] ? `${p}?h=${FILES[p][0]}` : p;
THREE.DefaultLoadingManager.setURLModifier(assetUrl); // models and textures; sound.js and bounty.js call assetUrl themselves

// what the game needs most comes first, the radio last
const ORDER = ['tex', 'anims', 'weapons', 'people', 'cars', 'props', 'sound', 'mugs'];
const rank = p => p.startsWith('assets/sound/r-') ? 99 : ORDER.indexOf(p.split('/')[1]);
const LIST = Object.keys(FILES).sort((a, b) => rank(a) - rank(b));
const TOTAL = LIST.reduce((n, p) => n + FILES[p][1], 0);
const mb = n => Math.max(1, Math.round(n / 1e6)) + 'MB';
const abs = u => new URL(u, document.baseURI).href;

export function initOffline(ready) {
	const boxes = [...document.querySelectorAll('.offBox')];
	if (!navigator.serviceWorker || !globalThis.caches || !isSecureContext) return; // the boxes stay hidden
	let want = false, busy = false, stop = null, note = '', left = null, got = 0, wait = 0;
	try { want = localStorage.getItem(WANT) === '1'; } catch { }
	const setWant = v => { want = v; try { localStorage.setItem(WANT, v ? '1' : '0'); } catch { } };

	function draw() {
		if (!left) return;
		const bytes = left.reduce((n, p) => n + FILES[p][1], 0), done = !left.length, pct = Math.min(99, Math.floor((TOTAL - bytes + got) / TOTAL * 100));
		for (const b of boxes) {
			const go = b.querySelector('button'), tx = b.querySelector('p');
			b.hidden = false; go.disabled = done;
			go.textContent = done ? '✅ 데이터 없이 할 수 있어요' : busy ? `📥 받는 중 ${pct}% · 누르면 멈춤` : want || pct > 0 ? `📥 이어 받기 (${mb(bytes)} 남음)` : `📥 데이터 없이 하기 · 받기 (${mb(bytes)})`;
			tx.textContent = done ? "인터넷이 없으면 플레이 모드에서 '오프라인'을 고르세요."
				: note || (busy ? '받는 동안 게임을 해도 돼요. 화면을 끄면 잠깐 멈출 수 있어요.' : '와이파이에서 한 번만 받아 두면 인터넷 없이도 오프라인 모드를 할 수 있어요.');
		}
	}
	async function missing(c) {
		const have = new Set((await c.keys()).map(r => r.url));
		return LIST.filter(p => !have.has(abs(assetUrl(p))));
	}
	// the page and its icons. sw.js keeps the page fresh, but it wasn't running yet when the very first visit loaded
	async function saveShell(c) {
		if (!await c.match(abs('./'))) { const r = await fetch(location.href, { cache: 'force-cache' }); if (!r.ok) throw new Error('page'); await c.put(abs('./'), r); }
		for (const f of ['manifest.json', 'icon.png', 'apple-touch-icon.png']) if (!await c.match(abs(f))) { const r = await fetch(f); if (r.ok) await c.put(abs(f), r); }
	}
	// drop files that a newer one has replaced
	async function tidy(c) {
		const keys = await c.keys(), have = new Set(keys.map(r => r.url)), root = abs('./');
		for (const r of keys) {
			const p = decodeURIComponent(r.url.slice(root.length).split('?')[0]);
			if (p.startsWith('assets/') && r.url !== abs(assetUrl(p)) && (!FILES[p] || have.has(abs(assetUrl(p))))) await c.delete(r);
		}
	}
	async function run() {
		if (busy) return;
		busy = true; note = ''; got = 0; clearTimeout(wait);
		const ctl = stop = new AbortController(); draw();
		try {
			navigator.storage?.persist?.().catch(() => { }); // ask the browser not to clear it when space runs low
			const c = await caches.open(CACHE);
			await saveShell(c);
			const todo = left = await missing(c); draw();
			let i = 0;
			const worker = async () => {
				while (i < todo.length && !ctl.signal.aborted) {
					const p = todo[i++], url = assetUrl(p);
					// the service worker may be saving the same file for the running game
					if (!await c.match(abs(url))) {
						const r = await fetch(url, { signal: ctl.signal }); if (!r.ok) throw new Error(p + ' ' + r.status);
						const data = await r.blob(); // whole file first: a broken download is never saved
						await c.put(abs(url), new Response(data, { headers: { 'Content-Type': r.headers.get('Content-Type') || '', 'Content-Length': data.size } }));
					}
					got += FILES[p][1]; draw();
				}
			};
			await Promise.all([worker(), worker(), worker()]);
			await tidy(c);
		} catch (e) {
			const mine = ctl.signal.aborted; ctl.abort();
			if (!mine) {
				console.warn('offline', e);
				if (e?.name === 'QuotaExceededError') { note = '기기에 저장 공간이 부족해요. 공간을 비우고 다시 눌러 주세요.'; setWant(false); }
				else { note = '인터넷이 끊겨서 멈췄어요. 연결되면 이어서 받아요.'; wait = setTimeout(resume, 30e3); }
			}
		}
		got = 0; try { left = await missing(await caches.open(CACHE)); } catch { }
		busy = false; draw();
	}
	const resume = () => { if (want && !busy && left?.length && navigator.onLine && !document.hidden && !navigator.connection?.saveData) run(); };
	for (const b of boxes) b.querySelector('button').onclick = () => { if (busy) { setWant(false); stop.abort(); } else { setWant(true); run(); } };
	addEventListener('online', resume);
	document.addEventListener('visibilitychange', resume);

	(async () => {
		await navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
		const c = await caches.open(CACHE);
		left = await missing(c); draw();
		await ready;
		await saveShell(c).catch(() => { });
		await tidy(c);
		setTimeout(resume, 8000); // after the game has fetched what it needs right now
	})().catch(e => console.warn('offline', e));
}
