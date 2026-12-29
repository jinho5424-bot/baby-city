// The panels over the picture are written anew in every picture, though hardly any of them says something new. A browser throws the old text
// away all the same, measures the page and paints it again. Here a text or a switch that already is as asked is left alone.
const own = (o, k) => { while (o && !Object.getOwnPropertyDescriptor(o, k)) o = Object.getPrototypeOf(o); return o && [o, Object.getOwnPropertyDescriptor(o, k)]; };
{
	const [N, text] = own(HTMLElement.prototype, 'textContent') || [];
	if (text?.set) Object.defineProperty(N, 'textContent', { ...text, set(v) { const f = v != null && this.nodeType === 1 && this.firstChild; if (f && f.nodeType === 3 && !f.nextSibling && f.data === String(v)) return; text.set.call(this, v); } });
	const [H, hid] = own(HTMLElement.prototype, 'hidden') || [];
	if (hid?.set) Object.defineProperty(H, 'hidden', { ...hid, set(v) { if (v === hid.get.call(this)) return; hid.set.call(this, v); } });
}
const said = new WeakMap();
export function html(el, s) { if (said.get(el) === s) return; said.set(el, s); el.innerHTML = s; } // only for elements that nobody else writes into

// One small picture for every kind of point on the little map: painted once, then only put down. src size: twice as fine as it is shown
const DOTS = new Map();
export function dot(col, r, q0, e = '') {
	const k = col + r + '|' + q0 + e; let d = DOTS.get(k); if (d) return d; if (DOTS.size > 300) DOTS.clear();
	const h = Math.ceil(r + 3), c = document.createElement('canvas'), f = Math.max(1, q0) * 2; c.width = c.height = Math.ceil(h * 2 * f); const g = c.getContext('2d'); g.scale(c.width / h / 2, c.width / h / 2); g.translate(h, h);
	g.fillStyle = col; g.strokeStyle = '#000a'; g.lineWidth = 3; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.stroke();
	if (e) { g.font = '17px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#000'; g.fillText(e, 0, 1); }
	DOTS.set(k, d = { c, h }); return d;
}
