// The driving screen: the panel with everything one can set in a car (차 조작), and the little lamps in the speedometer.
// Only what is needed all the time (wheel, pedals, gear, hand brake) has a button of its own on the screen. Everything else is a tile in here,
// one tap away: six pages down the left side, at most eight tiles on a page, one look for all.
//
// HOW TO ADD SOMETHING (a roof, a trunk, a gearbox …): one call, no HTML and no CSS. It works by touch, mouse, keyboard and gamepad at once.
//   deck.add({ id: 'roof', page: 'body', at: 40, icon: 'roof', name: '지붕', show: c => c.V.spider, on: c => c.roof > .5, text: c => c.roof > .5 ? '열림' : '닫힘', press: c => toggleRoof(c) })
//     page   light, glass, drive, cabin, body or game (PAGES). at: its place on the page, small ones first. Eight to a page is the limit for a phone
//     icon   a name of ICON in touchui.js, or the inside of an <svg viewBox="0 0 24 24"> drawn with lines
//     name   a word or two; text(c) what it is set to now; on(c) lights the tile; show(c) whether this car has it; warn: lights up red instead of white
//   deck.lamp({ id: 'roof', icon: 'roof', tone: 'amber', on: c => c.roofMoving, text: c => '' })   a lamp in the speedometer: green, blue, amber, red or white
// A pedal or lever that is held all the time is a button of its own. Free places on a phone: pad gets the class .manual and the gear letter, this
// panel's button and the way out move to the left, which leaves the place of a third pedal beside the brake (.pedal.clutch in template.html).
// Keys: O opens it, the numbers press the tiles, [ and ] turn the page. Gamepad: SHARE, the cross, X presses, L1 and R1 turn the page.
import { ICON } from './touchui.js';

export const PAGES = [['light', '조명', 'lamp'], ['glass', '창문', 'pane'], ['drive', '주행', 'gauge'], ['cabin', '실내', 'seat'], ['body', '차체', 'car'], ['game', '화면', 'menu']];
const STAY = 9; // seconds it stays open after the last touch
const svg = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${(ICON[n] || n).replaceAll('INK', 'currentColor')}</svg>`;

// c: { $, keys, pressed, car(): the car at whose wheel the player sits, or null, isTouch(), pad(): a gamepad is in use, hide(): another window is open, key(k): the player's own key for k, tone }
export function createDeck(c) {
	const { $, pressed } = c, items = [], lamps = [], el = $('deck'), rail = el.querySelector('.dkRail'), grid = el.querySelector('.dkGrid'), title = el.querySelector('.dkName'), row = $('dashLamps');
	let page = 'light', t = 0, shown = [], sig = '', at = 0, lampSig = '', car = null;
	const add = o => { const i = items.findIndex(q => q.id === o.id); if (i >= 0) items[i] = o; else items.push(o); items.sort((a, b) => (a.at ?? 50) - (b.at ?? 50)); sig = ''; };
	const lamp = o => { lamps.push(o); lampSig = ''; };
	const list = (c, p) => items.filter(o => o.page === p && (!o.show || o.show(c))), pages = c => PAGES.filter(([id]) => list(c, id).length);
	const val = (v, ...a) => typeof v === 'function' ? v(...a) : v;

	function build(me) { // the tiles of this page for this car
		const P = pages(me); if (!P.some(q => q[0] === page)) page = P[0]?.[0]; shown = list(me, page); const s = page + P.map(q => q[0]) + shown.map(o => o.id) + me.type; if (s === sig) return; sig = s; at = Math.min(at, Math.max(0, shown.length - 1));
		rail.innerHTML = P.map(([id, name, icon]) => `<button data-p="${id}" role="tab" aria-selected="${id === page}" aria-label="${name}">${svg(icon)}</button>`).join('');
		title.textContent = PAGES.find(q => q[0] === page)[1]; grid.replaceChildren(); el.dataset.page = page;
		shown.forEach((o, i) => { // a tile of its own shape (the car with its windows) draws itself
			if (o.draw) { o.el = o.draw(); grid.append(o.el); return; }
			const b = o.el = document.createElement('button'); b.dataset.i = i; b.className = 'dkTile'; b.innerHTML = `<i>${svg(o.icon)}</i><b></b><small></small>${i < 10 ? `<kbd>${(i + 1) % 10}</kbd>` : ''}`; o.was = null; grid.append(b);
		});
	}
	function paint(me) {
		shown.forEach((o, i) => {
			if (o.paint) { o.paint(me, o.el); return; } const on = !!o.on?.(me), name = val(o.name, me), text = o.text?.(me) ?? '', s = `${on}|${name}|${text}|${i === at && c.pad()}`; if (o.was === s) return; o.was = s;
			o.el.classList.toggle('lit', on); o.el.classList.toggle('warn', !!o.warn); o.el.classList.toggle('at', i === at && c.pad()); o.el.children[1].textContent = name; o.el.children[2].textContent = text; o.el.setAttribute('aria-label', text ? `${name}: ${text}` : name); if (o.on) o.el.setAttribute('aria-pressed', on);
		});
	}
	function press(i) { const o = shown[i], me = c.car(); if (!o || !me) return; t = STAY; at = i; o.press?.(me); if (o.shut) t = 0; }
	const turn = d => { const P = pages(c.car()), i = P.findIndex(q => q[0] === page); page = P[(i + d + P.length) % P.length][0]; at = 0; t = STAY; c.tone(900, .02, 'sine', .03); };
	const open = () => t > 0 && !el.hidden;
	const toggle = p => { const me = c.car(); if (!me) return; if (t > 0 && (!p || p === page)) { t = 0; return; } if (p) page = p; t = STAY; c.tone(1100, .025, 'sine', .035); };

	const hit = e => { // finger or mouse
		const b = e.target.closest?.('button'); if (e.type === 'touchstart') e.stopPropagation(); if (!b) { t = STAY; return; } e.preventDefault(); navigator.vibrate?.(8); t = STAY;
		if (b.dataset.p) { if (page !== b.dataset.p) { page = b.dataset.p; at = 0; } } else if (b.dataset.i != null) press(+b.dataset.i); else shown.find(o => o.el?.contains(b))?.tap?.(c.car(), b);
	};
	el.addEventListener('touchstart', hit, { passive: false }); el.addEventListener('click', hit);

	// the keys while it is open; called before anything else of the car looks at them
	function keys() {
		if (pressed.has('o')) { pressed.delete('o'); toggle(); } if (!(t > 0)) return;
		for (let i = 0; i < 10; i++) { const k = String((i + 1) % 10); if (pressed.has(k)) { pressed.delete(k); press(i); } }
		if (pressed.has('[') || pressed.has('dk_prev')) turn(-1); if (pressed.has(']') || pressed.has('dk_next')) turn(1);
		const n = shown.length, go = d => { at = (at + d + n) % n; t = STAY; }; if (!n) return; if (pressed.has('dk_left')) go(-1); if (pressed.has('dk_right')) go(1); if (pressed.has('dk_up')) go(at < 4 ? 0 : -4); if (pressed.has('dk_down')) go(at + 4 < n ? 4 : 0); if (pressed.has('dk_ok')) press(at);
	}
	function update(dt) {
		const me = c.car(); if (t > 0) t -= dt; if (me !== car) { car = me; t = 0; sig = ''; }
		const on = t > 0 && !!me && !c.hide(); if (el.hidden === on) { el.hidden = !on; document.body.classList.toggle('decked', on); } if (on) { build(me); paint(me); $('dkSpeed').textContent = Math.round(Math.abs(me.vf) * 3.6); }
		if (!me) return; let s = ''; const L = []; for (const o of lamps) if (o.on(me)) { const x = o.text?.(me) ?? ''; L.push([o, x]); s += o.id + x + ','; }
		if (s !== lampSig) { lampSig = s; row.innerHTML = L.map(([o, x]) => `<i class="${o.tone || 'white'}${o.blink ? ' blink' : ''}" title="${o.name || ''}">${svg(o.icon)}${x ? `<b>${x}</b>` : ''}</i>`).join(''); }
	}
	return { add, lamp, toggle, update, keys, press: id => { const me = c.car(), o = items.find(q => q.id === id); if (me && o && (!o.show || o.show(me))) o.press(me); }, get open() { return open(); }, get page() { return page; }, set page(p) { page = p; }, shut() { t = 0; }, items, lamps };
}
