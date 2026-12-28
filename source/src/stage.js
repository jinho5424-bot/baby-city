// The panel for the small games of the neighbourhoods (hoods.js): a picture, a line of help and big buttons, over the running city.
// While it is open its keys never reach the rest of the game; the menu (Esc with a locked mouse) lies above it.
const CSS = `#stage{position:fixed;inset:0;z-index:9;display:flex;align-items:flex-end;justify-content:center;pointer-events:auto;touch-action:none;user-select:none;-webkit-user-select:none;padding:0 calc(10px + var(--sar)) calc(12px + var(--sab)) calc(10px + var(--sal))}#stage[hidden]{display:none}
#stage>div{width:min(600px,100%);background:#0d1615e8;border:1px solid #ffffff2e;border-radius:16px;padding:10px;color:#fff;font:600 13px system-ui}#stage header{display:flex;align-items:center;gap:10px;margin-bottom:6px}#stage header b{font-size:15px}#stage header span{flex:1;opacity:.75;font-weight:500}
#stage canvas{display:block;width:100%;height:min(230px,calc(44 * var(--vh)));border-radius:10px;background:#081010}#stage nav{display:flex;gap:8px;margin-top:8px}#stage button{flex:1;border:0;border-radius:12px;padding:14px 4px;background:#2b3a38;color:#fff;font:800 16px system-ui;touch-action:none}#stage button.x{flex:none;width:44px;height:36px;padding:0;background:#ffffff1c}#stage button.on{filter:brightness(1.7)}`;
let el = null, cur = null;
function make() {
	const st = document.createElement('style'); st.textContent = CSS; document.head.append(st);
	el = document.createElement('div'); el.id = 'stage'; el.hidden = true; el.innerHTML = '<div><header><b></b><span></span><button class="x">✕</button></header><canvas></canvas><nav></nav></div>'; document.body.append(el);
	el.querySelector('.x').onclick = () => cur?.quit();
}
// before any other listener of the game, because this module is read before main.js runs
if (typeof addEventListener === 'function') addEventListener('keydown', e => {
	if (!cur || cur.off() || e.metaKey || e.ctrlKey || e.altKey) return;
	if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); cur.quit(); return; }
	if (/^F\d+$/.test(e.code)) return; e.stopImmediatePropagation(); e.preventDefault(); if (!e.repeat) { const i = cur.keys.findIndex(k => k.includes(e.code)); if (i >= 0) hit(i); }
}, true);
function hit(i) { const b = el.querySelectorAll('nav button')[i]; b?.classList.add('on'); setTimeout(() => b?.classList.remove('on'), 90); cur.act(i); }
// o: { title, help, buttons: [[text, colour, [key codes]]], act(number), quit(), off(): something else is open above }
export function openStage(o) {
	if (!el) make(); cur = { ...o, keys: o.buttons.map(b => b[2]) }; el.querySelector('b').textContent = o.title; el.querySelector('header span').textContent = o.help;
	el.querySelector('nav').replaceChildren(...o.buttons.map(([t, col], i) => { const b = document.createElement('button'); b.textContent = t; b.style.background = col; b.onpointerdown = e => { e.preventDefault(); if (!cur?.off()) hit(i); }; return b; })); el.hidden = false;
}
export const label = (i, t, col) => { const b = el.querySelectorAll('nav button')[i]; if (b && b.textContent !== t) b.textContent = t; if (b && col) b.style.background = col; };
export function closeStage() { cur = null; if (el) el.hidden = true; }
// the picture, 600 wide; f(g, width, height)
export function paint(f) {
	const cv = el.querySelector('canvas'), h = Math.round(600 * (cv.clientHeight || 230) / (cv.clientWidth || 580)), k = Math.min(2, (cv.clientWidth || 580) * (devicePixelRatio || 1) / 600); if (cv.width !== Math.round(600 * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(600 * k); cv.height = Math.round(h * k); }
	const g = cv.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 600, h); f(g, 600, h);
}
