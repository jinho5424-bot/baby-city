// How the buttons on a phone's screen look, and which of them are there right now.
//  - A button is only on the screen while it can do something: no 조준 with bare hands, no 장전 with a full magazine, no 사격 at the wheel without a gun.
//  - What is needed now and then (시점, 메뉴, 모션, 라디오, 전조등 …) waits behind ⋯ in #tray. Nothing is lost: every key a button had, has one still.
//  - One look for all: a round, dark, see-through button with a white sign of our own. A button that is switched on turns white (lit).
//    What can be done right here (타기, 들어가기, 정비소 …) is the only button with words, a white capsule.
// A new button needs: an entry in ICON (or none, then it shows its text), and a place (--x, --y, --d) in template.html, or a home in #tray.
// Anybody may go on setting textContent on a button: the sign follows the text (WORD), and an unknown text is shown as it is.
const svg = (d, ink) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='${ink}' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'>${d.replaceAll('INK', ink)}</svg>`)}")`;
const p = (...d) => d.map(q => `<path d='${q}'/>`).join(''), o = (x, y, r, full) => `<circle cx='${x}' cy='${y}' r='${r}'${full ? " fill='INK' stroke='none'" : ''}/>`;
export const ICON = {
	bullet: p('M9 20.5h6V11c0-3.4-1.3-6-3-8-1.7 2-3 4.6-3 8z', 'M9 16.8h6'), fist: p('M5.5 14.8V9.7a1.75 1.75 0 0 1 3.5 0V8.2a1.75 1.75 0 0 1 3.5 0v.3a1.75 1.75 0 0 1 3.5 0v1.2a1.75 1.75 0 0 1 3.5 0v4.8c0 3.4-2.2 5.7-5.6 5.7h-2.8c-3.2 0-5.6-2-5.6-5.4z', 'M9 9.7v2.2M12.5 8.5v3.4M16 9.7v2.2', 'M5.5 14.3h5.8'),
	aim: o(12, 12, 6.2) + o(12, 12, 1.3, 1) + p('M12 2.8v4M12 17.2v4M2.8 12h4M17.2 12h4'), jump: p('M12 16V4.5M6.5 9.8 12 4.3l5.5 5.5', 'M6 20h12'), up: p('M12 19.5v-15M5.8 10.6 12 4.4l6.2 6.2'), down: p('M12 4.5v15M5.8 13.4l6.2 6.2 6.2-6.2'),
	gun: p('M3.2 7.4h17.3v4.3h-7.2l-1 3.2H8.9l-1.4 4.7H3.9l1.7-7.9H3.2z', 'M9.6 11.7l-.5 3.1'), reload: p('M19.3 13a7.4 7.4 0 1 1-1.9-6.2', 'M19.6 3.2v4.5h-4.5'), run: p('M6 12.4l6-6 6 6M6 18.4l6-6 6 6'),
	phone: "<rect x='6.8' y='2.6' width='10.4' height='18.8' rx='2.7'/>" + p('M10.7 18.3h2.6'), more: o(5.5, 12, 1.75, 1) + o(12, 12, 1.75, 1) + o(18.5, 12, 1.75, 1), close: p('M6.5 6.5l11 11M17.5 6.5l-11 11'),
	view: p('M4.6 8.2h3l1.5-2.4h5.8l1.5 2.4h3a1.6 1.6 0 0 1 1.6 1.6v7.6a1.6 1.6 0 0 1-1.6 1.6H4.6A1.6 1.6 0 0 1 3 17.4V9.8a1.6 1.6 0 0 1 1.6-1.6z') + o(12, 13.3, 3.3), menu: p('M4 7h8.7M17.3 7H20M4 17h2.7M11.3 17H20') + o(15, 7, 2.3) + o(9, 17, 2.3),
	gest: o(12, 4.9, 2.1) + p('M12 9.3v5.9M12 15.2l-3 5.6M12 15.2l3 5.6', 'M12 10.6 7.2 6.8M12 10.6l5 3'), crown: p('M4.8 16.8 3.6 7.9l4.7 3.7L12 5.2l3.7 6.4 4.7-3.7-1.2 8.9z', 'M5.5 20h13'), bolt: p('M13.2 2.8 5.8 13.4h5.5l-.7 7.8 7.6-11H12.6z'),
	horn: p('M4 9.9v4.2h3.3l5.7 3.9V6L7.3 9.9z', 'M16.3 9.5a3.6 3.6 0 0 1 0 5M18.9 7a7.2 7.2 0 0 1 0 10'), radio: p('M9.2 17.4V6l9.6-2v11.4') + o(6.8, 17.4, 2.4) + o(16.4, 15.4, 2.4),
	lamp: p('M12.5 5.5h2.7a6.5 6.5 0 0 1 0 13h-2.7z', 'M8.8 6.8 4 8.3M8.8 12 4 13.5M8.8 17.2 4 18.7'), high: p('M12.5 5.5h2.7a6.5 6.5 0 0 1 0 13h-2.7z', 'M8.8 7.3H4M8.8 12H4M8.8 16.7H4'),
	hand: o(12, 12, 5.8) + p('M12 9v3.6M12 15.1v.1', 'M4.8 6.2a9.6 9.6 0 0 0 0 11.6M19.2 6.2a9.6 9.6 0 0 1 0 11.6'), flame: p('M12.2 2.9c.7 3.9 5.2 5.5 5.2 10.7a5.4 5.4 0 0 1-10.8 0c0-2.2 1-3.7 2.2-4.9.3 1.4.9 2.1 1.7 2.4-.1-3.3.3-6 1.7-8.2z'),
	gas: "<rect x='7.8' y='2.8' width='8.4' height='18.4' rx='3.2'/>" + p('M10.8 7.3h2.4M10.8 10.8h2.4M10.8 14.3h2.4'), brake: "<rect x='3.2' y='6.2' width='17.6' height='11.6' rx='3.2'/>" + p('M7.8 9.8v4.4M12 9.8v4.4M16.2 9.8v4.4'), wheelie: p('M4 19.5h16', 'M5.2 14.8A9 9 0 0 1 17 6.9', 'M13.3 4.3l4.1 2.5-2.2 4.2'),
	remote: "<rect x='8' y='9.2' width='8' height='12' rx='2.6'/>" + o(12, 13.4, 1.5, 1) + p('M8.7 6a4.9 4.9 0 0 1 6.6 0M6.1 3.3a8.7 8.7 0 0 1 11.8 0'), bomb: o(10.4, 14.4, 6.2) + p('M14.9 9.9l2-2M17 7.8c1.3-1.4 2.3-.2 4-1.9'), missile: p('M12 2.8c2.3 2.4 3.3 5.2 3.3 8.5v5.5H8.7v-5.5c0-3.3 1-6.1 3.3-8.5z', 'M8.7 12.4 5.4 15.7v3l3.3-1.3M15.3 12.4l3.3 3.3v3l-3.3-1.3M12 19.5v1.7'),
	rain: p('M6 3.8v5M12 3.8v5M18 3.8v5', 'M6 12.5l1.6 3.2a1.8 1.8 0 1 1-3.2 0zM12 14.5l1.6 3.2a1.8 1.8 0 1 1-3.2 0zM18 12.5l1.6 3.2a1.8 1.8 0 1 1-3.2 0z'), flare: p('M12 3v4.6M12 16.4V21M3 12h4.6M16.4 12H21M5.7 5.7l3.2 3.2M15.1 15.1l3.2 3.2M18.3 5.7l-3.2 3.2M8.9 15.1l-3.2 3.2'),
	wing: p('M3 13.8 21 4l-5 16-4.3-5.6z', 'M21 4 11.7 14.4'), magnet: p('M6 4v8.2a6 6 0 0 0 12 0V4h-3.8v8.2a2.2 2.2 0 0 1-4.4 0V4z', 'M6 7.8h3.8M14.2 7.8H18'), touch: o(12, 12, 2.2, 1) + o(12, 12, 5.6) + p('M3.4 9.4a9 9 0 0 1 6-6M20.6 14.6a9 9 0 0 1-6 6'),
	shield: p('M12 3l7.2 2.7v5.2c0 4.7-2.9 8-7.2 9.9-4.3-1.9-7.2-5.2-7.2-9.9V5.7z'), dots: p('M12 3l7.2 2.7v5.2c0 4.7-2.9 8-7.2 9.9-4.3-1.9-7.2-5.2-7.2-9.9V5.7z') + o(9.5, 9.5, 1, 1) + o(14.5, 9.5, 1, 1) + o(12, 13, 1, 1), front: p('M7 3.5c5.3 3.3 5.3 13.7 0 17M13.5 3.5c5.3 3.3 5.3 13.7 0 17'),
	ray: p('M3.5 20.5 9 15M15 9l5.5-5.5', 'M9.5 9.5l5 5M9 15l6-6') + o(12, 12, 4.8), spear: p('M4 20 14.3 9.7', 'M12 6.5l8.2-2.7-2.7 8.2-2.6-2.9z'), stars: p('M10.5 4c.8 5 2.5 6.7 7.5 7.5-5 .8-6.7 2.5-7.5 7.5-.8-5-2.5-6.7-7.5-7.5 5-.8 6.7-2.5 7.5-7.5z', 'M18.8 15.7v5M16.3 18.2h5'),
	swarm: p('M12 3.2v7M9.3 5.9 12 3.2l2.7 2.7M6 10.5v7M3.3 13.2 6 10.5l2.7 2.7M18 10.5v7M15.3 13.2l2.7-2.7 2.7 2.7', 'M12 14.5v6'), blade: p('M4.2 19.8 16.5 5.3 20.5 3.5 18.7 7.5z', 'M6.5 13l4.5 4.5'), dash: p('M3.5 7.5h7M2.5 12h9M3.5 16.5h7', 'M13.5 5.5 20 12l-6.5 6.5'), emp: o(12, 12, 1.7, 1) + o(12, 12, 5) + p('M12 2.7a9.3 9.3 0 0 1 9.3 9.3M12 21.3A9.3 9.3 0 0 1 2.7 12'),
	cloud: p('M7.5 13.5a4 4 0 0 1-.3-8 5.2 5.2 0 0 1 9.9 1.2 3.5 3.5 0 0 1-.4 6.8', 'M12.8 10.5l-2.6 4.7h3.4l-2.2 5.3'), burst: p('M12 2.8l2 5.2 5-2.3-2.3 5 4.5 1.3-4.5 2 2.3 4.9-5-2.2-2 4.5-2-4.5-5 2.2 2.3-4.9-4.5-2 4.5-1.3-2.3-5 5 2.3z'),
	drone: o(5.5, 6, 2.6) + o(18.5, 6, 2.6) + o(5.5, 18, 2.6) + o(18.5, 18, 2.6) + p('M7.4 7.9l2.6 2.3M16.6 7.9 14 10.2M7.4 16.1 10 13.8M16.6 16.1 14 13.8') + "<rect x='9.5' y='9.8' width='5' height='4.4' rx='1.5'/>", swap: p('M4 8.5h15M15.5 5 19 8.5 15.5 12', 'M20 15.5H5M8.5 12 5 15.5 8.5 19'),
	auto: o(12, 12, 9) + p('M8.7 16.2 12 7.5l3.3 8.7M9.8 13.5h4.4'), kill: p('M12 3.8 21 19.5H3z', 'M12 9.8v4.4M12 16.9v.1'), chain: p('M10.3 13.7 13.7 10.3', 'M11.7 7.5l2.2-2.2a3.9 3.9 0 0 1 5.5 5.5l-2.2 2.2M12.3 16.5l-2.2 2.2a3.9 3.9 0 0 1-5.5-5.5l2.2-2.2'),
	blink: "<circle cx='7' cy='12' r='4' stroke-dasharray='1.2 3'/>" + o(17, 12, 4) + p('M11 5.5l3-2M11 18.5l3 2'), clock: o(12, 12, 8.8) + p('M12 7v5.2l3.5 2'), voice: p('M4 10v4M8 6.5v11M12 9v6M16 4.5v15M20 10v4'), wrench: p('M14.7 6.3a4.5 4.5 0 0 1 5.3-1.5l-2.9 2.9 1.2 1.2 2.9-2.9a4.5 4.5 0 0 1-6 5.7L8 18.9a2 2 0 0 1-2.9-2.9l7.2-7.2a4.5 4.5 0 0 1 2.4-2.5z'),
	cash: "<rect x='3' y='6.5' width='18' height='11' rx='2.2'/>" + o(12, 12, 2.7) + p('M6.2 12v.1M17.8 12v.1'),
	crouch: o(8.6, 6.2, 2.3) + p('M9 10.2 7.4 15h6.2l2.6 5', 'M9.2 11.4l5.3 1.6', 'M7.4 15l-3 4.6'), stand: o(12, 4.7, 2.1) + p('M12 8.6v6.2M12 14.8l-2.6 6M12 14.8l2.6 6M8.6 12.6 12 9.4l3.4 3.2'), whistle: o(7.2, 12, 3.4) + p('M13.2 8.8a5 5 0 0 1 0 6.4M16.4 6.2a9 9 0 0 1 0 11.6'),
	cover: p('M4 4.5v15M8 4.5v15M4 9.5h4M4 14.5h4') + o(14.5, 7.2, 2.3) + p('M12 12.2c2.8-1.6 5.6-.2 5.9 2.6l.4 4.7M12 12.2v4.2l2.6 3.1'), roll: p('M18.9 10.2A7.2 7.2 0 1 0 19 14', 'M19.6 5.6l-.5 4.8-4.7-.9', 'M5 21h14'), focus: p('M2.8 12S6.3 5.8 12 5.8 21.2 12 21.2 12 17.7 18.2 12 18.2 2.8 12 2.8 12z') + o(12, 12, 2.9) + o(12, 12, .9, 1),
	car: p('M8 4.5c2.4-1.3 5.6-1.3 8 0 1.3.9 1.6 2.6 1.6 4.3v7.6c0 1.7-.3 2.7-1.6 3.3-2.4 1-5.6 1-8 0-1.3-.6-1.6-1.6-1.6-3.3V8.8c0-1.7.3-3.4 1.6-4.3z', 'M7.8 10.2c2.6-1.1 5.8-1.1 8.4 0M8.3 16.3c2.3.7 5.1.7 7.4 0'),
	// the driving panel (deck.js)
	gasPad: p('M8.5 5.5h7M8.5 9h7M8.5 12.5h7M8.5 16h7M8.5 19.5h7'), brakePad: p('M5.5 8v8M9.8 8v8M14.2 8v8M18.5 8v8'),
	sigL: p('M13.5 5 5 12l8.5 7v-4.4H19V9.4h-5.5z'), sigR: p('M10.5 5 19 12l-8.5 7v-4.4H5V9.4h5.5z'), hazard: p('M12 4 21 19.5H3z', 'M12 9.2l4.3 7.4H7.7z'), power: p('M12 3.8v7.4M7.4 7a7.3 7.3 0 1 0 9.2 0'),
	pane: p('M4 19V12.2L9.2 5H20v14z', 'M4 12.5h16', 'M9.5 15.8h3.2'), gauge: p('M4.3 17.5a8.8 8.8 0 1 1 15.4 0', 'M12 13.6l3.8-4.6') + o(12, 13.8, 1.5, 1), seat: p('M8.2 3.8c1.7-.4 3 .5 3.3 2l1.3 7.4h3.6c1.8 0 2.6 1 2.8 2.6l.5 4.4H9.6c-1.4 0-2.2-.7-2.5-2L5.9 6.6c-.3-1.5.8-2.5 2.3-2.8z'),
	wiper: p('M3.5 9.5C8.8 5.4 15.2 5.4 20.5 9.5l-2.8 8.7c-3.6-1.6-7.8-1.6-11.4 0z', 'M12 17 7.2 9.2'), washer: p('M3.5 13.2c5.3-4 11.7-4 17 0l-1.8 6.2c-4.3-1.7-9.1-1.7-13.4 0z', 'M12 9.4V6.2M9 9.8C8.7 6.6 7.3 5 5 4.6M15 9.8c.3-3.2 1.7-4.8 4-5.2', 'M12 3.4v.1'),
	cruise: p('M4.6 17.8a8.8 8.8 0 1 1 14.8 0', 'M12 13.2l3.3-3.6') + o(12, 13.4, 1.4, 1) + p('M17.2 3.2l3.6 1-1.8 3.2'), passing: p('M12.5 6h2.4a6 6 0 0 1 0 12h-2.4z', 'M9 8H5M9 12H3M9 16H5', 'M19.5 3.5l1.8-1.6M21.2 12h1.5M19.5 20.5l1.8 1.6'), fuel: p('M5 20.5V5.3C5 4.3 5.7 3.6 6.7 3.6h5.6c1 0 1.7.7 1.7 1.7v15.2M3.6 20.5h11.8M7.6 10.2h3.8M14 11.5h1.6c1 0 1.6.6 1.6 1.6v3.6a1.5 1.5 0 0 0 3 0V8.9L17.4 6'),
	engine: p('M7.5 8.5h3V6H8.6M10.5 6h3.9M13 6v2.5h2.4l2.1 2.4h1.6v-1.6H21v7.4h-1.9v-1.6h-1.6v2.8h-7l-2.4-2.4H5.9V10.9h1.6zM3 10.6v5.6'), exit: p('M13.5 4H6.8C5.8 4 5 4.8 5 5.8v12.4c0 1 .8 1.8 1.8 1.8h6.7', 'M11 12h9.3M16.6 8.2l3.8 3.8-3.8 3.8'), stereo: p('M4 10v4M8 6.5v11M12 9v6M16 4.5v15M20 10v4'),
	ball: o(12, 12, 8.6) + p('M12 3.4v17.2M3.4 12h17.2M6 6c3.4 3.2 3.4 8.8 0 12M18 6c-3.4 3.2-3.4 8.8 0 12'), hammer: p('M5 5.5h9.5l3 3-3 3H5z', 'M9.7 11.5v9'), left: p('M15 5l-7 7 7 7'), right: p('M9 5l7 7-7 7'),
};
// what a button says -> its sign. By id where the sign never changes
const WORD = { 장전: 'reload', 세기: 'swap', 사격: 'bullet', 폭탄: 'bomb', 던지기: 'ball', 내리치기: 'hammer', 펀치: 'fist', 감기: 'reload', 조준: 'aim', 가드: 'shield', 점프: 'jump', 구르기: 'roll', 상승: 'up', '점프·비행': 'jump', 비행: 'up', 하강: 'down', 핸드브레이크: 'hand', 사이드브레이크: 'hand', 니트로: 'flame', 부스트: 'flame', '전력 질주': 'run', 윌리: 'wheelie', 회전: 'wheelie', 미사일: 'missile', 로켓: 'missile', 융단폭격: 'rain', 핵폭탄: 'bomb', 경적: 'horn', 충격파: 'emp' };
const SIGN = {
	lowBtn: 'stand', lowTray: 'crouch', whisBtn: 'whistle', runBtn: 'run', nosBtn: 'flame', flyUp: 'up', flyDn: 'down', flySight: 'aim', flyFlare: 'flare', detBtn: 'remote', coverBtn: 'cover', focusBtn: 'focus', gestBtn: 'gest', admBtn: 'crown', suitBtn: 'bolt', moreBtn: 'more', trayTab: 'gun', ctlBtn: 'car', trayFlare: 'flare', skyFlyBtn: 'wing', skyStickBtn: 'magnet', lampBtn: 'lamp',
	skSpear: 'spear', skRocket: 'missile', skSwarm: 'swarm', skShield: 'shield', skMore: 'stars', skDown: 'down', skKill: 'kill', skAuto: 'auto', skChain: 'chain', skUlt: 'bolt', skBlade: 'blade', skDash: 'dash', skHunt: 'aim', skEmp: 'emp', skSky: 'cloud', skBurst: 'burst', skNano: 'dots', skFront: 'front', skDrone: 'drone', skMode: 'swap', skBlink: 'blink', skSlow: 'clock', skVoice: 'voice', skRepair: 'wrench',
	v: 'view', t: 'phone', escape: 'menu', tab: 'gun', y: 'radio', w: 'gasPad', s: 'brakePad', a: 'left', d: 'right', g_: '',
};
const made = {}; const pic = n => made[n] ||= [svg(ICON[n], '#fff'), svg(ICON[n], '#15171b')];

// c: { $, vibrate, at(id): where a button is ({ x, y, w, h } in the pad), horn() }
export function createTouchUI(c) {
	const { $ } = c, pad = $('pad'), tray = $('tray'), more = $('moreBtn'), gears = $('gears'), F = pad.querySelector('[data-key="f"]'), act = $('actBtn'), T = { f: $('trayF'), tab: $('trayTab') };
	const btn = k => pad.querySelector(`[data-key="${k}"]`), words = [F, act, $('giveBtn')], key = b => b.id || b.dataset.key;
	const B = { fire: $('fireBtn'), aim: $('aimBtn'), space: pad.querySelector('.right>[data-key=" "]'), tab: btn('tab'), r: btn('r') === act ? pad.querySelector('.right [data-key="r"]') : btn('r'), flare: $('flyFlare'), ult: $('skUlt'), gas: btn('w'), brk: btn('s'), radio: tray.querySelector('[data-key="y"]'), horn: $('hornBtn'), run: $('runBtn'), cover: $('coverBtn'), focus: $('focusBtn') };
	// ---------------------------------------------------------------- signs
	let melee = true, suited = false, cash = false, was = null;
	function sign(b) {
		if (words.includes(b) || b.closest('#gears') || b === T.f) return; const t = (b === B.space ? $(pad.classList.contains('driving') ? 'handBtn' : 'jetBtn') : b).textContent.replace(/[^가-힣· ]/g, '').trim(), id = key(b);
		let n = id === 'more' ? 'more' : id === 'fireBtn' ? t === '사격' && cash ? 'cash' : t === '사격' && melee ? 'fist' : WORD[t] || (suited ? 'bolt' : '') : id === 'aimBtn' ? WORD[t] || (suited ? 'ray' : '') : id === 'lampBtn' ? b.dataset.lamp === '2' ? 'high' : 'lamp' : id === 'moreBtn' && pad.classList.contains('traying') || id === 'skMore' && pad.classList.contains('more') ? 'close' : id === 'skChain' && t === '던지기' ? 'ball' : SIGN[id] ?? WORD[t.replace(/ /g, '')] ?? WORD[t] ?? '';
		if (b.sign === n) return; b.sign = n; b.classList.toggle('txt', !n); const [w, k] = n ? pic(n) : ['none', 'none']; b.style.setProperty('--g', w); b.style.setProperty('--k', k);
	}
	const all = [...pad.querySelectorAll('button')]; const signs = () => all.forEach(sign);
	T.f.style.setProperty('--g', pic('touch')[0]); T.f.style.setProperty('--k', pic('touch')[1]); signs();
	new MutationObserver(L => { for (const m of L) { const b = (m.target.nodeType === 1 ? m.target : m.target.parentElement)?.closest?.('#pad button'); if (b) sign(b); } }).observe(pad, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['data-lamp'] });

	// ---------------------------------------------------------------- ⋯
	let open = false;
	function show(on) {
		if (open === on) return; open = on; pad.classList.toggle('traying', on); sign(more); more.setAttribute('aria-expanded', on); if (!on) return;
		const q = c.at('moreBtn'), W = pad.clientWidth, H = pad.clientHeight; if (!q?.on || !W) return; tray.style.left = tray.style.top = '0px'; const w = tray.offsetWidth, h = tray.offsetHeight, below = q.y < H / 2; // next to its button, wherever the player put that
		tray.style.left = Math.round(Math.max(10, Math.min(W - w - 10, q.x < W / 2 ? q.x - q.w : q.x + q.w - w))) + 'px'; tray.style.top = Math.round(Math.max(8, Math.min(H - h - 8, below ? q.y + q.h + 10 : q.y - q.h - 10 - h))) + 'px';
	}
	more.addEventListener('touchstart', e => { e.preventDefault(); e.stopPropagation(); c.vibrate(); show(!open); }, { passive: false });
	addEventListener('touchstart', e => { if (open && !tray.contains(e.target) && e.target !== more) show(false); gearsOpen && !gears.contains(e.target) && shift(false); }, { capture: true, passive: true });
	tray.addEventListener('touchend', e => { const b = e.target.closest('button'); if (b && !b.classList.contains('stay')) setTimeout(() => show(false), 60); }); // the ones that stay are pressed again and again
	tray.addEventListener('click', () => show(false));

	// ---------------------------------------------------------------- the gear: one letter. A tap goes between D and R, holding it opens P R N D
	let gearsOpen = false, held = 0;
	const shift = on => { gearsOpen = on; gears.classList.toggle('open', on); };
	for (const b of gears.querySelectorAll('button')) {
		b.addEventListener('touchstart', e => {
			e.preventDefault(); if (gearsOpen) { setTimeout(() => shift(false), 160); return; } // the button does its own work
			e.stopImmediatePropagation(); c.vibrate(); clearTimeout(held); b.classList.add('on2'); held = setTimeout(() => { held = 0; shift(true); c.vibrate(); }, 380);
		}, { passive: false, capture: true });
		b.addEventListener('touchend', e => { b.classList.remove('on2'); if (!held) return; e.preventDefault(); clearTimeout(held); held = 0; c.gear(gears.querySelector('.on')?.dataset.key === 'g_d' ? 'g_r' : 'g_d'); });
		b.addEventListener('touchcancel', () => { b.classList.remove('on2'); clearTimeout(held); held = 0; });
	}

	// ---------------------------------------------------------------- which are there. off: not now (they all show while the player moves them about)
	const off = (b, v) => { if (b && b.isOff !== v) { b.isOff = v; b.classList.toggle('off', v); } };
	// s: { foot, car, ride: 'heli' | 'plane' | 'boat' | '', air, gun, cash: the money gun (its R sets how much), melee, mag, res, cap, reloading, owned, fight, suited, ult, threat, armed: the craft has something to fire, gym: in the middle of a set, swim: in the water, deep: and he can go under (the fire button then says 하강), asked: F is in the hint, stuck: F does something without a hint, racer: flying a racing drone (fpv.js) }
	function update(s) {
		if (melee !== s.melee || suited !== s.suited || cash !== s.cash) { if (cash !== s.cash) B.r.textContent = s.cash ? '세기' : '장전'; cash = s.cash; melee = s.melee; suited = s.suited; sign(B.fire); sign(B.aim); }
		const wheels = !!s.car, deck = !!s.deck; pad.classList.toggle('deck', deck); pad.classList.toggle('sky', !!s.car?.V.sky); if (was !== wheels) { was = wheels; sign(B.space); } pad.classList.toggle('heli', s.ride === 'heli'); pad.classList.toggle('boat', s.ride === 'boat');
		const f = s.asked || wheels && !(deck && Math.abs(s.car.vf) > 4) || !!s.ride && !s.air || s.stuck; off(F, !f); off(T.f, f); F.classList.toggle('hot', s.asked); act.classList.toggle('hot', !act.hidden);
		off(B.fire, s.gym || s.racer || (s.swim ? !s.deep : wheels ? !s.gun : !!s.ride && !s.armed)); off(B.aim, !(s.suited || s.gun || s.fight || B.aim.textContent !== '조준'));
		off(more, deck); off(B.tab, s.gym || s.racer || wheels || !!s.ride || s.suited || s.fight || s.swim || s.owned < 2); off(T.tab, !wheels || s.owned < 2);
		off(B.r, !(s.cash && !s.swim || s.gun && s.cap && s.mag < s.cap && s.res > 0 && !s.reloading) || !act.hidden); off(B.space, !!s.ride || s.gym);
		const quiet = wheels || !!s.ride || s.suited || s.fight || s.swim || s.gym; off(B.cover, quiet || !s.cover); off(B.focus, quiet || !s.focus); B.cover.classList.toggle('lit', !!s.covered); B.focus.classList.toggle('lit', !!s.focusing);
		off(B.flare, !s.threat); off(T.flare ||= $('trayFlare'), s.threat || B.flare.hidden); off(B.ult, !s.ult); off(B.gas, s.ride === 'heli'); off(B.brk, s.ride === 'heli'); off(B.radio, !wheels); off(B.horn, !wheels);
		if (open && (pad.hidden || s.key !== show.key)) show(false); show.key = s.key; if (gearsOpen && !wheels) shift(false);
	}
	return { update, close: () => { show(false); shift(false); }, get open() { return open; } };
}
