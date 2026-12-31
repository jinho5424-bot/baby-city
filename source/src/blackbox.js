// Phones close a page that uses too much memory without a word, and the game cannot catch that. So on phones it keeps a
// short note of what was going on. If the note was never signed off, the last visit ended in a crash: the start screen says
// so, shows the note (a screenshot of it is enough to look for the cause) and offers a lighter start.
const KEY = 'eungae-blackbox';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; } };
const write = n => { try { localStorage.setItem(KEY, JSON.stringify(n)); } catch { } };

// The game has broken off again and again: how carefully the next start goes about it. 0: as always, 1: fewer people, one step less
// graphics, 2: the lightest. It is worked out from the last note, and goes down again once a visit has lasted five minutes.
export const careful = last => !last ? 0 : !last.ok ? Math.max(last.safe || 0, (last.n || 0) >= 3 ? 2 : (last.n || 0) >= 1 ? 1 : 0) : Math.max(0, (last.safe || 0) - (last.s >= 300 ? 1 : 0));
const LESS = { ultra: 'high', high: 'medium', medium: 'low', low: 'low', min: 'min' };

// c: { version, renderer, canvas, box (element on the start screen), quality(), state() -> text, busy() -> text (what is going on, how much of it), save(), choose(quality) }
export function createBlackbox(c) {
	const last = read(), errors = [], acts = [], mem = [], safe = careful(last), quality = safe > 1 ? 'low' : safe && !last.ok ? LESS[(last.q || '').split(' ')[0]] : null; let from = 0, lost = false, timer = 0, worst = 0, frames = 0, seen = 0, fps = 0;
	const olds = (last?.olds || []).slice(0, 5); if (last && !last.ok) olds.unshift(brief(last)); olds.length = Math.min(olds.length, 5);
	const crashes = last && !last.ok ? (last.n || 0) + 1 : 0;
	if (last && !last.ok) show(last);
	// roughly the megabytes on the graphics chip: shapes + pictures (three-patch.mjs counts them)
	const chip = () => { const q = globalThis.eungaeChip; return q ? [q.shapes, q.pictures].map(v => Math.round(v / 1e6)).join('+') : ''; };
	const note = ok => { if (!from) return; const i = c.renderer.info; write({ ok, v: c.version, q: c.quality(), s: Math.round((performance.now() - from) / 1000), at: c.state(), busy: c.busy?.(), px: c.canvas.width + 'x' + c.canvas.height, m: [i.memory.textures, i.memory.geometries, i.programs?.length].join('/'), mem, chip: chip(), fps, worst: Math.round(worst), acts, errors, lost, n: ok ? 0 : crashes, safe, olds }); };
	const say = e => { errors.push(String(e?.message || e).slice(0, 90)); if (errors.length > 3) errors.shift(); note(false); };
	addEventListener('error', e => say(e.error || e.message)); addEventListener('unhandledrejection', e => say(e.reason));
	// what was touched last, by the name of the button
	addEventListener('pointerdown', e => {
		const b = e.target?.closest?.('button,select,[id]'); if (!b) return; const a = (b.id || b.textContent || '').trim().slice(0, 14);
		if (acts[acts.length - 1] !== a) { acts.push(a); if (acts.length > 5) acts.shift(); } note(false);
	}, { capture: true, passive: true });
	addEventListener('pagehide', () => note(true));
	document.addEventListener('visibilitychange', () => { seen = 0; note(document.hidden); }); // a page in the background may be closed at any time
	// the graphics chip gave up on the page: nothing can be drawn any more, so open the game afresh
	c.canvas.addEventListener('webglcontextlost', e => { if (!from) return; e.preventDefault(); lost = true; note(false); from = 0; c.save(); setTimeout(() => location.reload(), 800); });
	// one line about a visit that broke off
	function brief(n) { return `${n.v} · ${n.q} · ${n.s}초 · ${(n.at || '').split(' · ').slice(0, 2).join(' ')} · ${n.chip ? n.chip + 'MB' : n.m}${n.lost ? ' · 그래픽 멈춤' : ''}`; }

	function show(n) {
		const L = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; }, { box } = c, small = text => { const e = L('p', text); e.className = 'small'; e.style.whiteSpace = 'pre-wrap'; return e; };
		box.append(L('b', `지난번에 게임이 갑자기 꺼졌어요${n.n ? ` (연속 ${n.n + 1}번)` : ''}`));
		if (safe) box.append(L('p', safe > 1 ? '이번에는 가장 가볍게 켤게요. 화질은 낮음이고 거리의 사람도 줄어요.' : `이번에는 조금 가볍게 켤게요. ${quality ? '화질이 한 단계 내려가고 ' : ''}거리의 사람이 줄어요.`), L('p', '5분 넘게 안 꺼지면 다음부터 원래대로 돌아가요. 화질은 아래에서 바로 바꿀 수도 있어요.'));
		else { const b = L('button', '가볍게 시작하도록 바꾸기 (화질 낮음)'); b.className = 'btn ghost'; b.type = 'button'; b.onclick = () => { c.choose('low'); b.disabled = true; b.textContent = '바꿨어요 · 게임 시작을 누르세요'; }; box.append(b); }
		box.append(small([`${n.v} · ${n.q} · ${n.s}초 · ${n.px} · ${n.m}`, n.at, n.busy, n.chip && `그래픽 ${n.chip}MB · 흐름 ${(n.mem || []).join(' > ')} · ${n.fps}프레임 · 가장 긴 멈춤 ${n.worst}ms${n.safe ? ` · 가볍게 ${n.safe}` : ''}`, '누른 것: ' + (n.acts?.join(' > ') || '없음'), n.lost ? '그래픽 멈춤' : '페이지가 꺼짐', ...(n.errors || []), ...(olds.length > 1 ? ['그 전 기록', ...olds.slice(1)] : [])].filter(Boolean).join('\n')));
		box.hidden = false;
	}
	const beat = t => { if (!from) return; if (seen) { const d = t - seen; if (d > worst && d < 60000) worst = d; frames++; } seen = t; requestAnimationFrame(beat); };
	return {
		low: !!crashes && /^low/.test(last.q || ''), safe, quality, broke: !!crashes,
		start() {
			from = performance.now(); note(false); clearInterval(timer); let k = 0; requestAnimationFrame(beat);
			timer = setInterval(() => { if (document.hidden) return; fps = Math.round(frames / 3); frames = 0; if (k++ % 5 === 0) { mem.push(chip()); if (mem.length > 6) mem.splice(1, 1); } note(false); if (k % 10 === 0) worst = 0; }, 3000);
		},
	};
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
