// Custom touch layout: players drag every on-screen control where they like and resize it.
// Saved per screen shape (landscape / portrait) and per mode (on foot / driving / flying).
// A position is kept as [ax, dx, ay, dy, scale]: the centre as a pixel offset from the nearest edge or the middle
// (ax, ay = 0, .5 or 1), so the layout survives a change of window size.
const MODES = [['foot', '걷기'], ['drive', '운전'], ['fly', '비행'], ['suit', '슈트'], ['more', '슈트 스킬']]; // the last two only for whoever has the suit
const MIN = .6, MAX = 1.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPadEditor({ $, getLayout, setLayout, rot, suit, onClose }) {
	const pad = $('pad'), ed = $('padEd'), bar = $('padBar');
	const items = [...pad.querySelectorAll('#stick,#steer,#gears,button')].filter(el => el.id === 'gears' || !el.closest('#gears'))
		.map(el => ({ el, id: el.id || (el.dataset.key === ' ' ? 'space' : el.dataset.key) }));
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
	// called every frame; only does work when the visible controls or the screen changed
	function update() {
		if (pad.hidden) return;
		let s = slot() + W0 + 'x' + H0 + pad.className + document.body.className;
		for (const it of items) s += it.el.hidden ? 1 : 0;
		if (s === sig) return;
		sig = s; apply();
	}
	// any change stores every visible control, so the saved screen looks exactly like the edited one
	function store() {
		const L = draft[slot()] ||= {}, W = pad.clientWidth, H = pad.clientHeight, near = (v, n) => v < n / 3 ? 0 : v > n * 2 / 3 ? 1 : .5;
		for (const it of items) if (it.on) { const ax = near(it.x, W), ay = near(it.y, H); L[it.id] = [ax, Math.round(it.x - ax * W), ay, Math.round(it.y - ay * H), it.s]; }
	}
	function select(it) {
		sel?.el.classList.remove('sel'); sel = it; sel?.el.classList.add('sel');
		$('padSize').textContent = sel ? Math.round(sel.s * 100) + '%' : '크기';
		$('padMinus').disabled = $('padPlus').disabled = !sel;
	}
	function setMode(m) {
		editMode = m; select(null);
		pad.classList.toggle('driving', m === 'drive' || m === 'fly'); pad.classList.toggle('suited', m === 'suit' || m === 'more'); pad.classList.toggle('more', m === 'more'); pad.classList.toggle('flying', m === 'fly'); pad.classList.toggle('riding', m === 'fly');
		for (const b of $('padTabs').children) b.classList.toggle('on', b.dataset.m === m);
		sig = ''; update();
	}
	function resize(d) {
		if (!sel) return;
		place(sel, sel.x, sel.y, clamp(Math.round((sel.s + d) * 10) / 10, MIN, MAX)); store(); select(sel);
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
			const hit = items.filter(i => i.on && Math.abs(x - i.x) < i.w + 6 && Math.abs(y - i.y) < i.h + 6).sort((a, b) => a.w * a.h - b.w * b.h)[0];
			select(hit || null);
			if (!hit) return;
			drag = { id: e.pointerId, x: x - hit.x, y: y - hit.y };
			ed.classList.add('dragging');
		}
		ed.setPointerCapture(e.pointerId);
	});
	ed.addEventListener('pointermove', e => {
		if (!drag || e.pointerId !== drag.id) return;
		const [x, y] = toUi(e);
		if (drag.bar) {
			const mx = pad.clientWidth / 2 - 60, my = pad.clientHeight / 2 - 30;
			bar.style.translate = `${clamp(x - drag.x, -mx, mx)}px ${clamp(y - drag.y, -my, my)}px`;
		} else { place(sel, x - drag.x, y - drag.y, sel.s); drag.moved = true; }
	});
	const end = e => {
		if (!drag || e.pointerId !== drag.id) return;
		if (drag.moved) store();
		drag = null; ed.classList.remove('dragging');
	};
	ed.addEventListener('pointerup', end); ed.addEventListener('pointercancel', end);

	for (const [m, label] of MODES) {
		const b = document.createElement('button'); b.textContent = label; b.dataset.m = m; b.onclick = () => setMode(m); $('padTabs').append(b);
	}
	$('padMinus').onclick = () => resize(-.1); $('padPlus').onclick = () => resize(.1);
	$('padReset').onclick = () => { delete draft[slot()]; select(null); apply(); };
	$('padCancel').onclick = () => close(false); $('padSave').onclick = () => close(true);

	function open() {
		draft = structuredClone(getLayout() || {});
		pad.dataset.was = pad.className; pad.classList.add('editing'); pad.hidden = false;
		ed.hidden = false; bar.style.translate = '';
		for (const b of $('padTabs').children) b.hidden = (b.dataset.m === 'suit' || b.dataset.m === 'more') && !suit?.();
		setMode(mode0());
	}
	const mode0 = () => /flying/.test(pad.dataset.was) ? 'fly' : /driving/.test(pad.dataset.was) ? 'drive' : /suited/.test(pad.dataset.was) ? 'suit' : 'foot';
	function close(keep) {
		if (!draft) return;
		if (keep) setLayout(draft);
		select(null); drag = null; draft = null; ed.classList.remove('dragging'); ed.hidden = true;
		pad.className = pad.dataset.was; sig = '';
		onClose(keep);
	}
	return { open, close, update };
}
