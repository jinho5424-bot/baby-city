// Phones close a page that uses too much memory without a word, and the game cannot catch that. So on phones it keeps a
// short note of what was going on. If the note was never signed off, the last visit ended in a crash: the start screen says
// so, shows the note (a screenshot of it is enough to look for the cause) and offers a lighter start.
const KEY = 'eungae-blackbox';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = n => { try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { } };

// c: { version, renderer, canvas, box (element on the start screen), quality(), state() -> text, save(), lighter() }
export function createBlackbox(c) {
	const last = read(), errors = [], acts = []; let from = 0, lost = false, timer = 0;
	if (last && !last.ok) show(last);
	const note = ok => { if (!from) return; const i = c.renderer.info; write({ ok, v: c.version, q: c.quality(), s: Math.round((performance.now() - from) / 1000), at: c.state(), px: c.canvas.width + 'x' + c.canvas.height, m: [i.memory.textures, i.memory.geometries, i.programs?.length].join('/'), acts, errors, lost, n: ok ? 0 : crashes }); };
	const crashes = last && !last.ok ? (last.n || 0) + 1 : 0;
	const say = e => { errors.push(String(e?.message || e).slice(0, 90)); if (errors.length > 3) errors.shift(); note(false); };
	addEventListener('error', e => say(e.error || e.message)); addEventListener('unhandledrejection', e => say(e.reason));
	// what was touched last, by the name of the button
	addEventListener('pointerdown', e => {
		const b = e.target?.closest?.('button,select,[id]'); if (!b) return; const a = (b.id || b.textContent || '').trim().slice(0, 14);
		if (acts[acts.length - 1] !== a) { acts.push(a); if (acts.length > 5) acts.shift(); } note(false);
	}, { capture: true, passive: true });
	addEventListener('pagehide', () => note(true));
	document.addEventListener('visibilitychange', () => note(document.hidden)); // a page in the background may be closed at any time
	// the graphics chip gave up on the page: nothing can be drawn any more, so open the game afresh
	c.canvas.addEventListener('webglcontextlost', e => { if (!from) return; e.preventDefault(); lost = true; note(false); from = 0; c.save(); setTimeout(() => location.reload(), 800); });

	function show(n) {
		const L = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }, { box } = c;
		const b = L('button', '가볍게 시작하도록 바꾸기 (화질 낮음)'); b.className = 'btn ghost'; b.type = 'button'; b.onclick = () => { c.lighter(); b.disabled = true; b.textContent = '바꿨어요 · 게임 시작을 누르세요'; };
		const code = L('p', [`${n.v} · ${n.q} · ${n.s}초 · ${n.px} · ${n.m}`, n.at, '누른 것: ' + (n.acts?.join(' > ') || '없음'), n.lost ? '그래픽 멈춤' : '페이지가 꺼짐', ...(n.errors || [])].join('\n')); code.className = 'small'; code.style.whiteSpace = 'pre-wrap';
		box.append(L('b', `지난번에 게임이 갑자기 꺼졌어요${n.n ? ` (연속 ${n.n + 1}번)` : ''}`), code, b); box.hidden = false;
	}
	return { low: !!crashes && /^low/.test(last.q || ''), start() { from = performance.now(); note(false); clearInterval(timer); timer = setInterval(() => { if (!document.hidden) note(false); }, 3000); } };
}

// ---------------------------------------------------------------- pictures that already are on the graphics chip
// The page keeps its own copy of every picture it sends there. On phones the big ones are let go after that; if the chip
// ever loses them the game is opened afresh (above), so nobody asks for the copy again.
// textures: all that use the picture (they are only let go when each has been sent)
export function letGo(textures) {
	const left = new Map();
	for (const t of new Set(textures)) { const s = t.source; if (!left.has(s)) left.set(s, new Set()); left.get(s).add(t); }
	for (const [s, set] of left) for (const t of set) t.onUpdate = () => {
		t.onUpdate = null; set.delete(t); if (set.size) return;
		const i = s.data; if (i?.close) i.close(); else if (i?.getContext) i.width = i.height = 1;
	};
}
