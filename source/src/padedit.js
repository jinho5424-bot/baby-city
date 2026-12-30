// Custom touch layout: players drag every on-screen control where they like and resize it.
// Saved per screen shape (landscape / portrait) and per mode (on foot / driving / flying).
// A position is kept as [ax, dx, ay, dy, scale]: the centre as a pixel offset from the nearest edge or the middle
// (ax, ay = 0, .5 or 1), so the layout survives a change of window size.
const MODES = [['foot', '걷기'], ['drive', '운전'], ['fly', '비행'], ['suit', '슈트'], ['more', '슈트 스킬']]; // the last two only for whoever has the suit
const MIN = .6, MAX = 1.8, HUDMIN = .4;
// The rest of the screen, on phones and computers: the map, the status box and so on. They are saved apart from the buttons, in a slot
// ending in _hud, as [ax, dx, ay, dy, scale] of the edge (or middle) nearest to them, so a box that grows with its text stays in its corner.
// They are moved with the CSS properties translate and scale, which leave the transform of the stylesheet alone.
const HUD = [ // id or selector, key in the save, largest size, only in this mode, sample text while editing
	['#mapTap', 'map', 3], ['.stats', 'stats', 2], ['#adminBadge', 'admin', 2.5], ['#onBadge', 'on', 2.5, , '🌐 온라인'], ['#hud>.top', 'loc', 2], ['#objective', 'todo', 2],
	['#chatLog', 'chat', 2], ['#prompt', 'prompt', 2, , 'F 안내 글자'], ['#speedo', 'speed', 2, 'drive'], ['#controls', 'help', 1.6, 'foot'],
];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPadEditor({ $, getLayout, setLayout, rot, suit, touch, admin, onScale, onClose }) {
	const pad = $('pad'), ed = $('padEd'), bar = $('padBar');
	const items = [...pad.querySelectorAll('#stick,#steer,#gears,button')].filter(el => el.id === 'gears' || !el.closest('#gears,#tray')) // what is in ⋯ has no place of its own
		.map(el => ({ el, id: el.id || (el.dataset.key === ' ' ? 'space' : el.dataset.key) }));
	const hud = HUD.map(([q, id, max, only, text]) => ({ el: document.querySelector(q), id, max, only, text, hud: true, s: 1 })), screen = $('hud');
	let draft = null, editMode = 'foot', sel = null, drag = null, sig = '';

	const mode = () => draft ? editMode === 'more' ? 'suit' : editMode : pad.classList.contains('flying') ? 'fly' : pad.classList.contains('driving') ? 'drive' : pad.classList.contains('suited') ? 'suit' : 'foot';
	let W0 = 0, H0 = 0, asked = -1e9; // asking the page for its size makes it work out everything anew, so not in every frame
	addEventListener('resize', () => { asked = -1e9; }); const size = () => { const t = performance.now(); if (draft || t - asked > 400) { asked = t; W0 = pad.clientWidth; H0 = pad.clientHeight; } }, slot = () => { size(); return (H0 > W0 ? 'p' : 'l') + '_' + mode(); };
	const layout = () => (draft || getLayout() || {})[slot()];
	// where the stylesheet puts a control (offsets ignore transforms, also the 90° page rotation)
	function home(el) {
		let x = el.offsetWidth / 2, y = el.offsetHeight / 2;
		for (let n = el; n && n !== pad; n = n.offsetParent) { x += n.offsetLeft; y += n.offsetTop; }
		return [x, y];
	}
	function place(it, x, y, s) {
		const W = pad.clientWidth, H = pad.clientHeight, w = it.el.offsetWidth * s / 2, h = it.el.offsetHeight * s / 2;
		x = clamp(x, w, Math.max(w, W - w)); y = clamp(y, h, Math.max(h, H - h));
		const [hx, hy] = home(it.el);
		it.el.style.transform = `translate(${(x - hx).toFixed(1)}px,${(y - hy).toFixed(1)}px) scale(${s})`;
		Object.assign(it, { x, y, s, w, h });
	}
	function apply() {
		const L = layout(), W = pad.clientWidth, H = pad.clientHeight;
		for (const it of items) {
			it.on = !!it.el.offsetParent;
			const p = L?.[it.id];
			if (!it.on) continue;
			if (p) place(it, p[0] * W + p[1], p[2] * H + p[3], p[4]);
			else { it.el.style.transform = ''; [it.x, it.y] = home(it.el); it.s = 1; it.w = it.el.offsetWidth / 2; it.h = it.el.offsetHeight / 2; }
		}
	}
	// ---------------------------------------------------------------- the rest of the screen
	const hudSlot = () => (touch() ? screen.clientHeight > screen.clientWidth ? 'p' : 'l' : 'pc') + '_hud', hudLayout = () => (draft || getLayout() || {})[hudSlot()];
	// where something is as the player sees it: on a phone the page can be turned by 90 degrees
	const box = el => { const r = el.getBoundingClientRect(), q = rot(); return q === 90 ? { l: r.top, t: innerWidth - r.right, w: r.height, h: r.width } : q === -90 ? { l: innerHeight - r.bottom, t: r.left, w: r.height, h: r.width } : { l: r.left, t: r.top, w: r.width, h: r.height }; };
	const near = (v, n) => v < n / 3 ? 0 : v > n * 2 / 3 ? 1 : .5;
	const seen = el => el.getClientRects().length > 0;
	function placeHud(it, at, s) { // at(w, h): where its top left corner should be
		const W = screen.clientWidth, H = screen.clientHeight, st = it.el.style; st.translate = ''; st.scale = ''; const n = box(it.el); if (!n.w || !n.h) return;
		s = clamp(Math.min(s, W * .96 / n.w, H * .96 / n.h), HUDMIN, it.max); st.scale = s; const b = box(it.el), [l, t] = at(b.w, b.h), x = clamp(l, 0, Math.max(0, W - b.w)), y = clamp(t, 0, Math.max(0, H - b.h));
		st.translate = `${(x - b.l).toFixed(1)}px ${(y - b.t).toFixed(1)}px`; Object.assign(it, { x: x + b.w / 2, y: y + b.h / 2, w: b.w / 2, h: b.h / 2, s });
	}
	function applyHud() {
		const L = hudLayout(), W = screen.clientWidth, H = screen.clientHeight; if (!W) return;
		for (const it of hud) {
			it.on = seen(it.el); const p = L?.[it.id];
			if (!p) { if (it.el.style.scale || it.el.style.translate) it.el.style.scale = it.el.style.translate = ''; it.s = 1; }
			if (!it.on) continue;
			if (p) placeHud(it, (w, h) => [p[0] * W + p[1] - p[0] * w, p[2] * H + p[3] - p[2] * h], p[4]);
			else if (draft) { const b = box(it.el); Object.assign(it, { x: b.l + b.w / 2, y: b.t + b.h / 2, w: b.w / 2, h: b.h / 2 }); }
		}
		makeRoom();
	}
	// what sits next to the map in the stylesheet moves on when the map grows
	function makeRoom() {
		const m = hud[0], st = document.documentElement.style, W = screen.clientWidth, H = screen.clientHeight, L = hudLayout()?.map; let up = 0, right = 0, down = 0;
		if (L && m.on) { const left = m.x < W / 2; if (!touch()) { if (left && m.y > H / 2) { up = Math.max(0, H - (m.y - m.h) - 236); right = Math.max(0, m.x + m.w - 236); } } else if (left && m.y < H / 2) down = Math.max(0, m.y + m.h - 132); }
		const key = [up, right, down].map(Math.round).join(); if (key !== makeRoom.key) { makeRoom.key = key; st.setProperty('--mapUp', Math.min(up, H * .5) + 'px'); st.setProperty('--mapRight', Math.min(right, W * .3) + 'px'); st.setProperty('--mapDown', Math.min(down, H * .5) + 'px'); }
		onScale?.(m.s);
	}
	function storeHud(it) {
		const L = draft[hudSlot()] ||= {}, W = screen.clientWidth, H = screen.clientHeight, ax = near(it.x, W), ay = near(it.y, H);
		L[it.id] = [ax, Math.round(it.x - it.w + ax * it.w * 2 - ax * W), ay, Math.round(it.y - it.h + ay * it.h * 2 - ay * H), Math.round(it.s * 100) / 100];
	}
	function grow(it, s) { // away from the nearest edges, so it stays in its corner
		if (!it.hud) return place(it, it.x, it.y, s); const ax = near(it.x, screen.clientWidth), ay = near(it.y, screen.clientHeight), x = it.x + (ax * 2 - 1) * it.w, y = it.y + (ay * 2 - 1) * it.h; placeHud(it, (w, h) => [x - ax * w, y - ay * h], s);
	}
	const move = (it, x, y, s) => it.hud ? placeHud(it, (w, h) => [x - w / 2, y - h / 2], s) : place(it, x, y, s), keep = it => it.hud ? (storeHud(it), makeRoom()) : store();
	{ const ro = new ResizeObserver(() => { if (!drag) applyHud(); }); ro.observe(screen); for (const it of hud) ro.observe(it.el); } // also when one is shown or hidden; runs before the picture is painted
	addEventListener('resize', () => { if (!drag) applyHud(); });
	let shown = null; // what was hidden before editing
	function samples(on) {
		document.body.classList.toggle('hudedit', on);
		if (!on) { for (const [el, was] of shown || []) el.hidden = was; for (const it of hud) { delete it.el.dataset.sample; it.el.classList.remove('hudIt'); } shown = null; applyHud(); return; }
		shown ||= hud.map(it => [it.el, it.el.hidden]);
		for (const it of hud) { it.el.classList.add('hudIt'); if (it.text && !it.el.textContent.trim()) it.el.dataset.sample = it.text; it.el.hidden = it.id === 'admin' ? !admin() : !!it.only && it.only !== (editMode === 'fly' ? 'drive' : editMode === 'drive' ? 'drive' : 'foot'); }
		applyHud();
	}
	// called every frame; only does work when the visible controls or the screen changed
	function update() {
		if (pad.hidden) return;
		let s = slot() + W0 + 'x' + H0 + pad.className + document.body.className;
		for (const it of items) s += it.el.hidden || it.el.isOff ? 1 : 0;
		if (s === sig) return;
		sig = s; apply();
	}
	// any change stores every visible control, so the saved screen looks exactly like the edited one
	function store() {
		const L = draft[slot()] ||= {}, W = pad.clientWidth, H = pad.clientHeight;
		for (const it of items) if (it.on) { const ax = near(it.x, W), ay = near(it.y, H); L[it.id] = [ax, Math.round(it.x - ax * W), ay, Math.round(it.y - ay * H), it.s]; }
	}
	function select(it) {
		sel?.el.classList.remove('sel'); sel = it; sel?.el.classList.add('sel');
		$('padSize').textContent = sel ? Math.round(sel.s * 100) + '%' : '크기';
		$('padMinus').disabled = $('padPlus').disabled = !sel; $('padReset').textContent = sel ? '이것만 기본값' : '모두 기본값';
	}
	function setMode(m) {
		editMode = m; select(null);
		pad.classList.toggle('driving', m === 'drive' || m === 'fly'); pad.classList.toggle('suited', m === 'suit' || m === 'more'); pad.classList.toggle('more', m === 'more'); pad.classList.toggle('flying', m === 'fly'); pad.classList.toggle('riding', m === 'fly');
		for (const b of $('padTabs').children) b.classList.toggle('on', b.dataset.m === m);
		sig = ''; update(); samples(true);
	}
	function resize(d) {
		if (!sel) return;
		grow(sel, clamp(Math.round((sel.s + d) * 10) / 10, sel.hud ? HUDMIN : MIN, sel.max || MAX)); keep(sel); select(sel);
	}
	// pointer position in game-view coordinates (the page may be rotated 90° on phones)
	const toUi = e => rot() === 90 ? [e.clientY, innerWidth - e.clientX] : rot() === -90 ? [innerHeight - e.clientY, e.clientX] : [e.clientX, e.clientY];

	ed.addEventListener('pointerdown', e => {
		if (!draft || drag || e.target.closest('button')) return;
		e.preventDefault();
		const [x, y] = toUi(e);
		if (e.target.closest('#padBar')) {
			const t = (bar.style.translate || '0px 0px').split(' ').map(parseFloat);
			drag = { id: e.pointerId, bar: true, x: x - t[0], y: y - (t[1] || 0) };
		} else {
			for (const i of hud) if (i.on = seen(i.el)) { const b = box(i.el); Object.assign(i, { x: b.l + b.w / 2, y: b.t + b.h / 2, w: b.w / 2, h: b.h / 2 }); }
			const under = [...items, ...hud].filter(i => i.on && Math.abs(x - i.x) < i.w + 6 && Math.abs(y - i.y) < i.h + 6).sort((a, b) => a.w * a.h - b.w * b.h);
			// where things lie over each other a drag moves the chosen one, a tap chooses the smallest
			const hit = under.includes(sel) ? sel : under[0]; select(hit || null);
			if (!hit) return;
			drag = { id: e.pointerId, x: x - hit.x, y: y - hit.y, x0: x, y0: y, tap: under[0] };
			ed.classList.add('dragging');
		}
		ed.setPointerCapture(e.pointerId);
	});
	ed.addEventListener('pointermove', e => {
		if (!drag || e.pointerId !== drag.id) return;
		const [x, y] = toUi(e);
		if (drag.bar) {
			const mx = ed.clientWidth / 2 - 60, my = ed.clientHeight / 2 - 30;
			bar.style.translate = `${clamp(x - drag.x, -mx, mx)}px ${clamp(y - drag.y, -my, my)}px`;
		} else if (drag.moved || Math.hypot(x - drag.x0, y - drag.y0) > 4) { move(sel, x - drag.x, y - drag.y, sel.s); drag.moved = true; }
	});
	const end = e => {
		if (!drag || e.pointerId !== drag.id) return;
		if (drag.moved) keep(sel); else if (drag.tap && drag.tap !== sel) select(drag.tap);
		drag = null; ed.classList.remove('dragging');
	};
	ed.addEventListener('pointerup', end); ed.addEventListener('pointercancel', end);

	for (const [m, label] of MODES) {
		const b = document.createElement('button'); b.textContent = label; b.dataset.m = m; b.onclick = () => setMode(m); $('padTabs').append(b);
	}
	$('padMinus').onclick = () => resize(-.1); $('padPlus').onclick = () => resize(.1);
	$('padReset').onclick = () => {
		if (sel) { delete draft[sel.hud ? hudSlot() : slot()]?.[sel.id]; if (sel.hud) applyHud(); else apply(); select(sel); return; }
		delete draft[slot()]; delete draft[hudSlot()]; apply(); applyHud();
	};
	$('padCancel').onclick = () => close(false); $('padSave').onclick = () => close(true);

	function open(at) { // at: the tab to begin with, or else what the player is doing
		draft = structuredClone(getLayout() || {});
		pad.dataset.was = pad.className; pad.classList.add('editing'); pad.hidden = !touch();
		ed.hidden = false; bar.style.translate = '';
		for (const b of $('padTabs').children) b.hidden = b.dataset.m === 'fly' ? !touch() : (b.dataset.m === 'suit' || b.dataset.m === 'more') && !(touch() && suit?.());
		setMode(at || mode0()); select(hud.find(i => i.id === (editMode === 'drive' ? 'speed' : 'map'))); // the map, what people come to change most
	}
	const mode0 = () => /flying/.test(pad.dataset.was) ? 'fly' : /driving/.test(pad.dataset.was) ? 'drive' : /suited/.test(pad.dataset.was) ? 'suit' : 'foot';
	function close(keep) {
		if (!draft) return;
		if (keep) setLayout(draft);
		select(null); drag = null; draft = null; ed.classList.remove('dragging'); ed.hidden = true;
		pad.className = pad.dataset.was; sig = ''; samples(false);
		onClose(keep);
	}
	// the size of one thing alone, for the sliders in the key window; the speedometer is hidden while on foot
	function hudSize(id, v) {
		const it = hud.find(i => i.id === id), was = getLayout()?.[hudSlot()]?.[id]; if (v === undefined) return was?.[4] || 1;
		const L = structuredClone(getLayout() || {}), off = it.el.hidden; it.el.hidden = false; if (!seen(it.el)) { it.el.hidden = off; return 1; }
		applyHud(); const b = box(it.el); Object.assign(it, { x: b.l + b.w / 2, y: b.t + b.h / 2, w: b.w / 2, h: b.h / 2 }); grow(it, clamp(v, HUDMIN, it.max)); draft = L; storeHud(it); draft = null;
		const p = L[hudSlot()][id]; if (was) { p[0] = was[0]; p[2] = was[2]; const W = screen.clientWidth, H = screen.clientHeight; p[1] = Math.round(it.x - it.w + p[0] * it.w * 2 - p[0] * W); p[3] = Math.round(it.y - it.h + p[2] * it.h * 2 - p[2] * H); }
		else if (Math.abs(v - 1) < .03) delete L[hudSlot()][id];
		setLayout(L); it.el.hidden = off; applyHud(); return p[4];
	}
	return { open, close, update, hudSize, at: id => items.find(i => i.id === id) };
}
