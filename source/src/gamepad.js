// PlayStation and Xbox pads, on computers and phones (Gamepad API, "standard" layout).
// In the town a pad presses the same keys a keyboard would, so everything that listens to keys works; only the sticks and the
// triggers are analogue: the left stick is touchState with stickId 'pad', the right one moves the mouse, drive() is for cars.
// In windows (phone, shop, menu, map) the left stick or the cross moves a frame from button to button.
const B = { A: 0, B: 1, X: 2, Y: 3, L1: 4, R1: 5, L2: 6, R2: 7, SHARE: 8, MENU: 9, L3: 10, R3: 11, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15, TOUCH: 17 };
const NAMES = {
	ps: { A: '✕', B: '○', X: '□', Y: '△', L1: 'L1', R1: 'R1', L2: 'L2', R2: 'R2', SHARE: 'CREATE', MENU: 'OPTIONS', L3: 'L3', R3: 'R3', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶', TOUCH: '터치패드', LS: 'L 스틱', RS: 'R 스틱' },
	xbox: { A: 'A', B: 'B', X: 'X', Y: 'Y', L1: 'LB', R1: 'RB', L2: 'LT', R2: 'RT', SHARE: 'VIEW', MENU: 'MENU', L3: 'LS 누르기', R3: 'RS 누르기', UP: '▲', DOWN: '▼', LEFT: '◀', RIGHT: '▶', LS: 'L 스틱', RS: 'R 스틱' },
};
// what a button does in each situation: a key of the keyboard, or '!left' / '!right' for the mouse buttons
const COMMON = { MENU: '!menu', UP: 't', RIGHT: 'm', SHARE: 'm', TOUCH: 't', R3: 'v' };
const MAPS = {
	foot: { ...COMMON, A: ' ', B: 'x', X: 'r', Y: 'f', L1: 'q', R1: 'e', L2: '!right', R2: '!left', L3: '!run', LEFT: 'z', DOWN: 'g' },
	suit: { ...COMMON, A: ' ', B: 'c', X: 'x', Y: 'f', L1: 'b', R1: 'e', L2: '!right', R2: '!left', L3: '!run', LEFT: '7', DOWN: '4', RIGHT: '1', SHARE: 'r' },
	dive: { ...COMMON, A: ' ', B: 'c', X: 'r', Y: 'f', R2: ' ', L2: 'c', L3: '!run', LEFT: 'z' },
	drone: { ...COMMON, UP: null, TOUCH: null, A: ' ', B: 'c', R2: ' ', L2: 'c', Y: 'f', L3: 'shift' },
	car: { ...COMMON, A: ' ', B: 'tab', X: 'r', Y: 'f', L1: 'n', R1: '!left', L3: 'h', LEFT: 'b', DOWN: 'y', SHARE: '!ctl' },
	ctl: { ...COMMON, A: ' ', B: '!ctl', X: 'dk_ok', Y: 'f', L1: 'dk_prev', R1: 'dk_next', L3: 'h', LEFT: 'dk_left', RIGHT: 'dk_right', UP: 'dk_up', DOWN: 'dk_down', SHARE: '!ctl' }, // the panel with the car's functions is open (deck.js)
	bike: { ...COMMON, A: ' ', B: 'c', X: 'r', Y: 'f', L1: 'n', R1: '!left', L3: 'h', LEFT: 'b', DOWN: 'y' },
	sky: { ...COMMON, A: ' ', B: 'x', X: 'c', Y: 'f', L1: 'n', R1: '!left', L3: 'h', LEFT: 'b', DOWN: 'i', SHARE: 'o' },
	devcar: { ...COMMON, A: ' ', B: 'x', X: 'r', Y: 'f', L1: 'n', R1: '!left', L3: 'h', LEFT: 'b', DOWN: 'y' },
	craft: { ...COMMON, A: ' ', B: 'c', X: 'n', Y: 'f', L1: 'x', R1: '!left', L2: 's', R2: 'w', LEFT: 'b', DOWN: 'g', L3: '!sight' },
	photo: { A: 'f', B: 'p', X: 'r', Y: 't', L1: '!slower', R1: '!faster', L2: 'q', R2: 'e', L3: 'shift', UP: 'h', MENU: 'p' },
};
// the keyboard's name in a prompt -> the button that does the same
const LABEL = { F: 'Y', R: 'X', SPACE: 'A', V: 'R3', M: 'RIGHT', T: 'UP', ESC: 'MENU', 좌클릭: 'R2', 우클릭: 'L2', 클릭: 'R2', WASD: 'LS', SHIFT: 'L3', Q: 'L1', E: 'R1', X: 'B', G: 'DOWN', Z: 'LEFT' };
const HELP = [
	['걸을 때', [['LS', '이동'], ['L3', '달리기'], ['RS', '둘러보기'], ['A', '점프 · 오르기 · 조준 중에는 구르기'], ['Y', '타기 · 들어가기 · 말 걸기'], ['X', '장전 · 다른 행동'], ['L2', '조준'], ['R2', '쏘기 · 때리기'], ['L1', '이전 무기 · 꾹 누르면 원에서 고르기'], ['R1', '다음 무기 · 꾹 누르면 원에서 고르기'], ['B', '웅크리기 · 싸울 때 벽 옆에서는 숨기 · 그만하기'], ['R3', '1인칭 · 3인칭'], ['DOWN', '리모컨 폭탄 터뜨리기 · 웅크렸을 때 휘파람'], ['LEFT', '슬로우 모션 · 조준 중에는 집중 (L3도 돼요)']]],
	['운전할 때', [['LS', '핸들'], ['R2', '가속'], ['L2', '브레이크 · 멈춘 뒤 후진'], ['A', '핸드브레이크'], ['L1', '니트로 · 전력 질주'], ['R1', '창밖으로 쏘기'], ['B', '무기 바꾸기 (꾹 누르면 원에서 고르기) · 오토바이는 윌리'], ['Y', '내리기'], ['X', '주유 · 정비소'], ['L3', '경적'], ['LEFT', '전조등'], ['DOWN', '라디오'], ['SHARE', '차 조작 창 · 열린 동안 십자키로 고르고 □(X)로 누르기, L1과 R1로 쪽 넘기기']]],
	['삼족오 (하늘을 나는 차)', [['DOWN', '날기 켜기 · 끄기'], ['SHARE', '벽 붙기 켜기 · 끄기'], ['A', '점프 (날기를 켜면 상승) · 벽 박차기'], ['B', '하강 · 핸드브레이크'], ['X', '공중제비 (스틱 방향으로 돌기)'], ['L1', '추진']]],
	['비행기 · 헬기 · 배', [['LS', '방향'], ['RS', '정밀 조준'], ['R2', '가속'], ['L2', '감속 · 착륙'], ['A', '상승'], ['B', '하강'], ['X', '부스트'], ['R1', '기관총 · 폭탄'], ['L1', '미사일 · 로켓'], ['DOWN', '플레어'], ['LEFT', '융단폭격'], ['L3', '폭격 조준경'], ['Y', '내리기']]],
	['어디서나', [['UP', '휴대폰'], ['RIGHT', '지도'], ['MENU', '메뉴'], ['A', '창에서 고르기'], ['B', '창에서 뒤로']]],
];

export function createGamepad(c) { // c: { S, $, game, toast, save, keys, pressed, mouse, touchState, player(), ui(), suit(): wearing the flying suit, rot(), audio(), escape(), cycle(d), photo(), photoSpeed(d), map: { pan, zoom, draw, mark }, changed(on) }
	const { S, $, game, keys, pressed, mouse, touchState } = c, doc = document;
	const O = () => { const o = (S.pad ||= {}); o.sens ??= 1; o.inv ??= false; o.rumble ??= true; return o; };
	let on = false, kind = 'xbox', index = -1, seen = false, scanT = 0, run = false, eat = new Set(), was = [], mode = '';
	const held = new Map(), out = { st: 0, gas: 0, brk: 0 }, now = () => performance.now();
	const kindOf = id => (/xbox|xinput|045e|microsoft/i.test(id) ? 'xbox' : /sony|playstation|dualsense|dualshock|054c|wireless controller/i.test(id) ? 'ps' : 'xbox');
	const list = () => { try { return [...(navigator.getGamepads?.() || [])].filter(g => g && g.connected !== false && g.buttons.length >= 10); } catch { return []; } };
	const val = (g, i) => { const b = g.buttons[i]; return b ? typeof b === 'number' ? b : Math.max(b.value || 0, b.pressed ? 1 : 0) : 0; };
	const stick = (g, i, dead) => { const x = g.axes[i] || 0, y = g.axes[i + 1] || 0, m = Math.hypot(x, y); if (!(m > dead)) return [0, 0, 0]; const k = Math.min(1, (m - dead) / (.96 - dead)); return [x / m * k, y / m * k, k]; }; // nothing near the centre, all of it a little before the edge
	const busy = g => g.buttons.some((b, i) => val(g, i) > .5) || Math.hypot(g.axes[0] || 0, g.axes[1] || 0) > .4 || Math.hypot(g.axes[2] || 0, g.axes[3] || 0) > .4;

	// ---------------------------------------------------------------- who is playing: the pad, or keyboard, mouse and fingers
	function start(g) { index = g.index; kind = kindOf(g.id || ''); if (on) return; on = mouse.pad = true; doc.body.classList.add('padplay'); help(); c.changed(true); }
	function stop() { if (!on) return; releaseAll(); on = mouse.pad = false; run = false; unselect(); dot(false); doc.body.classList.remove('padplay'); c.changed(false); }
	for (const [t, f] of [['keydown', e => e.isTrusted !== false], ['mousedown', e => e.isTrusted !== false], ['touchstart', e => e.isTrusted !== false], ['mousemove', e => mouse.locked && Math.abs(e.movementX) + Math.abs(e.movementY) > 6]]) addEventListener(t, e => { if (on && f(e)) stop(); }, { capture: true, passive: true });
	addEventListener('gamepadconnected', e => { seen = true; const k = kindOf(e.gamepad?.id || ''); c.toast(`🎮 ${k === 'ps' ? '플레이스테이션' : /xbox|045e|xinput/i.test(e.gamepad?.id || '') ? '엑스박스' : ''} 패드가 연결됐어요 · 버튼은 폰 > 설정 > 게임패드에서 볼 수 있어요`.replace('  ', ' ')); });
	addEventListener('gamepaddisconnected', e => { if (e.gamepad?.index !== index) return; index = -1; const mine = on; stop(); if (mine && game.started) { c.toast('🎮 패드 연결이 끊겼어요'); if (!c.ui() && !c.photo()) c.escape(); } });

	// ---------------------------------------------------------------- keys on the pad's behalf
	function press(b, k) {
		if (!k) return;
		if (k === '!left') { mouse.left = mouse.clicked = true; held.set(b, k); } else if (k === '!right') { mouse.right = true; held.set(b, k); }
		else if (k === '!run') { if (mode === 'foot' && c.focus?.()) pressed.add('z'); else run = !run; } else if (k === '!sight') { if (game.ride?.D.weapon === 'bomb') mouse.right = !mouse.right; } else if (k === '!menu') c.escape(); else if (k === '!ctl') c.ctl?.toggle(); else if (k === '!slower') c.photoSpeed(-1); else if (k === '!faster') c.photoSpeed(1);
		else { if (!keys.has(k)) pressed.add(k); keys.add(k); held.set(b, k); }
	}
	function release(b) { const k = held.get(b); if (!k) return; held.delete(b); if (k === '!left') mouse.left = false; else if (k === '!right') mouse.right = false; else if (![...held.values()].includes(k)) keys.delete(k); }
	function releaseAll() { for (const b of [...held.keys()]) release(b); if (run) keys.delete('shift'); run = false; if (touchState.stickId === 'pad') { touchState.stickId = null; touchState.mx = touchState.my = 0; } out.st = out.gas = out.brk = 0; if (mouse.right && mode === 'craft') mouse.right = false; }
	const where = () => { const p = c.player(); return c.photo() ? 'photo' : c.ui() || !game.started || overlay() ? 'ui' : game.drone ? 'drone' : game.ride ? 'craft' : p?.car && !p.dead ? p.car.V.dev ? 'devcar' : p.car.V.sky ? 'sky' : p.car.V.bike || p.car.V.light ? 'bike' : c.ctl?.open() ? 'ctl' : 'car' : c.suit?.() ? 'suit' : c.diving?.() ? 'dive' : 'foot'; };

	function rumble(strong, weak, ms) { if (!on || !O().rumble) return; const g = list().find(g => g.index === index), a = g?.vibrationActuator; try { a?.playEffect?.('dual-rumble', { startDelay: 0, duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => { }); } catch { } }
	let shook = 0;

	// ---------------------------------------------------------------- every frame, before the town moves
	function poll(dt) {
		if (!seen && (scanT -= dt) > 0) return; scanT = 1; // no pad so far: look once a second
		const all = list(); if (!all.length) { if (on) stop(); return; } seen = true;
		const g = on && all.find(g => g.index === index) || all.find(busy); if (!g) return; if (!on) { was = g.buttons.map((_, i) => val(g, i) > .5); start(g); c.audio(); was.forEach((v, i) => v && eat.add(i)); }
		else { const o = all.find(q => q.index !== index && busy(q)); if (o && !busy(g)) { releaseAll(); index = o.index; kind = kindOf(o.id || ''); help(); return; } } // someone picked up the other pad
		const m = where(); if (m !== mode) { releaseAll(); mode = m; unselect(); if (m !== 'ui') dot(false); g.buttons.forEach((_, i) => { if (val(g, i) > .3 && !(m !== 'ui' && m !== 'photo' && (i === B.L2 || i === B.R2))) eat.add(i); }); }
		const down = i => val(g, i) > (was[i] ? .25 : .4), hit = [], up = [];
		for (let i = 0; i < g.buttons.length; i++) { const d = down(i); if (eat.has(i)) { if (!d) eat.delete(i); was[i] = d; continue; } if (d && !was[i]) hit.push(i); else if (!d && was[i]) up.push(i); was[i] = d; }
		if (hit.length) c.audio();
		const [lx, ly, lm] = stick(g, 0, .16), [rx, ry, rm] = stick(g, 2, .12); out.look = [rx, ry];
		if (m === 'ui') { ui(dt, hit, up, lx, ly, lm, rx, ry, rm, g); return; }
		for (const b of up) release(b);
		const M = MAPS[m], name = i => Object.keys(B).find(k => B[k] === i), ask = m !== 'photo' && asking();
		for (const b of hit) { const n = name(b); if (ask && (n === 'RIGHT' || n === 'LEFT')) { ask[n === 'RIGHT' ? 0 : 1].click(); eat.add(b); continue; } if (M[n] !== undefined) press(b, M[n]); }
		// sticks and triggers
		const wheels = m === 'car' || m === 'ctl' || m === 'bike' || m === 'devcar' || m === 'sky';
		if (wheels) { out.st = Math.sign(lx) * Math.abs(lx) ** 1.5; const t = i => eat.has(i) ? 0 : Math.max(0, (val(g, i) - .06) / .94); out.gas = t(B.R2); out.brk = t(B.L2); }
		else {
			out.st = m === 'craft' ? lx : 0; out.gas = out.brk = 0;
			if (touchState.stickId === null || touchState.stickId === 'pad') { if (lm) { touchState.stickId = 'pad'; touchState.mx = lx; touchState.my = ly; } else if (touchState.stickId === 'pad') { touchState.stickId = null; touchState.mx = touchState.my = 0; } }
			if (m === 'foot' || m === 'suit' || m === 'dive') { if (lm < .25) { if (run) keys.delete('shift'); run = false; } else if (run) keys.add('shift'); else if (![...held.values()].includes('shift')) keys.delete('shift'); }
		}
		if (rm) {
			const o = O(), k = rm ** .8, v = (m === 'photo' ? 620 : 1250 / (S.sens || 1)) * o.sens * dt * k; // full stick: half a turn in about a second
			mouse.dx += rx * v; mouse.dy += ry * v * .68 * (o.inv && m !== 'craft' ? -1 : 1); mouse.lastMove = now();
		}
		const sh = game.shake || 0; if (sh > shook + .06) rumble(sh * .9, sh * .5, 90 + sh * 220); shook = sh;
	}
	const visible = e => e && !e.hidden && e.offsetParent !== null;
	const asking = () => { for (const [q, y, n] of [['askBar', 'askYes', 'askNo'], ['netInvite', 'netInviteYes', 'netInviteNo']]) if ($(q) && !$(q).hidden) return [$(y), $(n)]; return null; };

	// ---------------------------------------------------------------- windows: a frame that walks over the buttons
	const IDS = { pause: 'pause', shop: 'shop', phone: 'phone', map: 'bigmap', net: 'net', rank: 'rank', admin: 'admin', mini: 'mini', keys: 'keyset' };
	const overlay = () => { for (const id of ['netErr', 'notes']) { const e = $(id); if (e && !e.hidden) return e; } return null; };
	const root = () => overlay() || (game.started ? $(IDS[c.ui()] || '') : $('lock') && !$('lock').hidden ? $('lock') : $('intro'));
	let cur = null, last = null, rootWas = null, goT = 0, dir = '';
	// positions as the player sees them: on a phone the page can be turned by 90 degrees
	const box = e => { const r = e.getBoundingClientRect(), q = c.rot(); return q === 90 ? { x0: r.top, x1: r.bottom, y0: innerWidth - r.right, y1: innerWidth - r.left } : q === -90 ? { x0: innerHeight - r.bottom, x1: innerHeight - r.top, y0: r.left, y1: r.right } : { x0: r.left, x1: r.right, y0: r.top, y1: r.bottom }; };
	const items = R => [...R.querySelectorAll('button,select,input,textarea,a[href]')].filter(e => !e.disabled && e.type !== 'hidden' && e.offsetParent !== null && e.getBoundingClientRect().width > 1);
	function unselect() { cur?.classList.remove('padsel'); cur = null; }
	function select(e, quiet) { if (e === cur) return; unselect(); if (!e) return; cur = e; e.classList.add('padsel'); e.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); last = box(e); if (!quiet) c.tick(); }
	const near = (L, b) => { let best = null, bd = 1e9; const x = (b.x0 + b.x1) / 2, y = (b.y0 + b.y1) / 2; for (const e of L) { const q = box(e), d = Math.hypot((q.x0 + q.x1) / 2 - x, (q.y0 + q.y1) / 2 - y); if (d < bd) { bd = d; best = e; } } return best; };
	const first = L => L.find(e => e.id === 'resume' || e.id === 'start') || L.find(e => /\b(phApp|item|phBack|btn)\b/.test(e.className) && !/xclose/.test(e.className)) || L.find(e => !/xclose/.test(e.className)) || L[0];
	function step(dx, dy, R) {
		const L = items(R); if (!L.length) return; if (!cur || !cur.isConnected || !L.includes(cur)) { select(first(L)); return; }
		const a = box(cur); let best = null, bd = 1e9;
		for (const e of L) {
			if (e === cur) continue; const b = box(e), cx = (b.x0 + b.x1 - a.x0 - a.x1) / 2, cy = (b.y0 + b.y1 - a.y0 - a.y1) / 2, along = dx ? cx * dx : cy * dy; if (along < 4) continue;
			const gap = Math.max(0, dx > 0 ? b.x0 - a.x1 : dx < 0 ? a.x0 - b.x1 : dy > 0 ? b.y0 - a.y1 : a.y0 - b.y1), side = Math.max(0, dx ? Math.max(b.y0 - a.y1, a.y0 - b.y1) : Math.max(b.x0 - a.x1, a.x0 - b.x1));
			if (dx && side > 0) continue; // left and right stay in the row
			const d = gap + side * 2.5 + Math.abs(dx ? cy : cx) * .25; if (d < bd) { bd = d; best = e; }
		}
		if (best) select(best); else if (dy) scroll(R, dy * 90);
	}
	function change(e, d) { // a slider, a list or a tick box, one step on
		if (e.tagName === 'SELECT') { const n = e.options.length; let i = e.selectedIndex; for (let k = 0; k < n; k++) { i = (i + d + n) % n; if (!e.options[i].disabled && !e.options[i].hidden) break; } if (i === e.selectedIndex) return; e.selectedIndex = i; }
		else { const lo = +e.min || 0, hi = +e.max || 100, s = +e.step || 1, w = Math.max(s, Math.round((hi - lo) / 20 / s) * s); e.value = Math.max(lo, Math.min(hi, +e.value + d * w)); }
		c.tick(); for (const t of ['input', 'change']) e.dispatchEvent(new Event(t, { bubbles: true }));
	}
	function scroll(R, px) { const can = e => e.scrollHeight > e.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(e).overflowY); let e = cur?.isConnected ? cur : null; while (e && e !== R && !can(e)) e = e.parentElement; if (!e || !can(e)) e = [R, ...R.querySelectorAll('div,section,form')].find(can); if (e) e.scrollTop += px; }
	function back(R) {
		if (doc.activeElement && /^(INPUT|TEXTAREA)$/.test(doc.activeElement.tagName) && doc.activeElement.type !== 'range') { doc.activeElement.blur(); return; }
		if (R?.id === 'notes') { $('notesClose').click(); return; }
		const b = R?.querySelector('.phBack'); if (R?.id === 'phone' && visible(b)) { b.click(); return; }
		if (game.started) c.escape();
	}
	function ui(dt, hit, up, lx, ly, lm, rx, ry, rm, g) {
		const R = root(); if (R !== rootWas) { rootWas = R; unselect(); last = null; }
		if (hit.includes(B.MENU) && game.started) { c.escape(); return; } if (hit.includes(B.B)) { back(R); return; }
		if (!R) return;
		if (R.id === 'bigmap' && c.ui() === 'map') {
			const d = [B.UP, B.DOWN, B.LEFT, B.RIGHT].map(i => (was[i] && !eat.has(i) ? 1 : 0)), px = d[3] - d[2] + lx, py = d[1] - d[0] + ly, z = val(g, B.R2) - val(g, B.L2) - ry; if (px || py) c.map.pan(-px * 560 * dt, -py * 560 * dt); if (Math.abs(z) > .08) c.map.zoom(Math.exp(z * 1.7 * dt)); if (px || py || Math.abs(z) > .08) c.map.draw();
			if (hit.includes(B.A)) c.map.mark(); if (hit.includes(B.SHARE)) c.escape(); return;
		}
		if (R.id === 'mini') { mini(dt, hit, up, lx, ly, rx, ry); return; }
		if (!cur || !cur.isConnected || cur.disabled || cur.offsetParent === null) { const L = items(R), l = last; cur?.classList.remove('padsel'); cur = null; if (L.length) select(l ? near(L, l) : first(L), true); }
		const d = was[B.UP] && !eat.has(B.UP) ? 'u' : was[B.DOWN] && !eat.has(B.DOWN) ? 'd' : was[B.LEFT] && !eat.has(B.LEFT) ? 'l' : was[B.RIGHT] && !eat.has(B.RIGHT) ? 'r' : lm > .5 ? Math.abs(lx) > Math.abs(ly) ? lx > 0 ? 'r' : 'l' : ly > 0 ? 'd' : 'u' : '';
		if (d !== dir) { dir = d; goT = 0; }
		if (d && (goT -= dt) <= 0) {
			goT = dir === ui.d ? .1 : .36; ui.d = dir; const sx = d === 'l' ? -1 : d === 'r' ? 1 : 0, sy = d === 'u' ? -1 : d === 'd' ? 1 : 0;
			if (sx && cur && (cur.tagName === 'SELECT' || cur.type === 'range')) change(cur, sx); else step(sx, sy, R);
		} else if (!d) ui.d = '';
		if (hit.includes(B.A) && cur) { if (cur.tagName === 'SELECT') change(cur, 1); else if (/^(text|search|password|number|)$/.test(cur.type) && cur.tagName !== 'BUTTON' && cur.tagName !== 'A' || cur.tagName === 'TEXTAREA') cur.focus(); else if (cur.type !== 'range') { last = box(cur); c.tick(); cur.click(); } }
		if (rm) scroll(R, ry * 900 * dt);
	}

	// ---------------------------------------------------------------- bowling and golf are played by dragging on a picture: a point stands in for the finger
	let point = null;
	function dot(show, x, y) { const e = $('padDot'); if (e) { e.hidden = !show; if (show) { e.style.left = x + 'px'; e.style.top = y + 'px'; } } if (!show) point = null; }
	function mini(dt, hit, up, lx, ly, rx, ry) {
		const cv = $('miniCv'); if (!cv) return; if (!point) { point = { u: .5, v: .88, d: false }; $('miniHelp').textContent = `${N('LS')}으로 점을 움직이고, ${N('A')}를 누른 채 조준한 다음 놓으면 돼요. ${N('B')}는 그만하기예요.`; } const q = c.rot(), r = cv.getBoundingClientRect();
		point.u = Math.max(0, Math.min(1, point.u + (lx + rx) * .55 * dt)); point.v = Math.max(0, Math.min(1, point.v + (ly + ry) * .36 * dt));
		const [fx, fy] = q === 90 ? [1 - point.v, point.u] : q === -90 ? [point.v, 1 - point.u] : [point.u, point.v], e = { clientX: r.left + fx * r.width, clientY: r.top + fy * r.height, preventDefault() { }, stopPropagation() { } };
		if (hit.includes(B.A)) { point.d = true; cv.onpointerdown?.(e); } if (point.d) cv.onpointermove?.(e); if (up.includes(B.A) && point.d) { point.d = false; cv.onpointerup?.(e); }
		const w = box(cv); dot(true, w.x0 + point.u * (w.x1 - w.x0), w.y0 + point.v * (w.y1 - w.y0));
	}

	// ---------------------------------------------------------------- texts
	const N = k => NAMES[kind][k] || k;
	const label = html => (!on || !html ? html : String(html).replace(/<kbd>([^<]+)<\/kbd>/g, (all, k) => { const m = MAPS[mode] || MAPS.foot, key = { SPACE: ' ', ESC: '', 좌클릭: '!left', 우클릭: '!right' }[k] ?? k.toLowerCase(), b = key && Object.keys(m).find(q => m[q] === key) || LABEL[k]; return b ? `<kbd>${N(b)}</kbd>` : all; }));
	function help() { const e = $('controlsPad'); if (e) e.innerHTML = [['이동 / 달리기 / 점프', 'LS', 'L3', 'A'], ['탑승·상호작용', 'Y'], ['무기 / 조준 / 사격 / 장전', 'L1', 'R1', 'L2', 'R2', 'X'], ['1인칭 · 3인칭', 'R3'], ['운전 가속 / 브레이크', 'R2', 'L2'], ['휴대폰 / 지도 / 메뉴', 'UP', 'RIGHT', 'MENU']].map(([t, ...k]) => `<div><span>${t}</span><span>${k.map(q => `<kbd>${N(q)}</kbd>`).join('')}</span></div>`).join(''); }
	function app() {
		const o = O(), G = list(), sc = c.phonePage('🎮 게임패드', G.length ? `${kindOf(G[0].id || '') === 'ps' ? '플레이스테이션' : '엑스박스'} 방식 패드가 연결돼 있어요` : '패드를 블루투스나 USB로 연결하고 아무 버튼이나 누르세요'), head = s => { const h = doc.createElement('div'); h.className = 'shopHead'; h.textContent = s; sc.append(h); };
		const row = (name, sub, tag, act) => { const b = c.phoneBtn(sc, name, sub, null, true, () => { act(); c.save(); const t = sc.scrollTop; app(); sc.scrollTop = t; }); b.querySelector('em').textContent = tag; };
		const V = [.5, .75, 1, 1.25, 1.5, 2];
		row('둘러보기 속도', '오른쪽 스틱으로 화면을 돌리는 빠르기', `${Math.round(o.sens * 100)}%`, () => { o.sens = V[(V.indexOf(o.sens) + 1) % V.length]; });
		row('위아래 반대로', '오른쪽 스틱을 올리면 아래를 봐요', o.inv ? '켜짐' : '꺼짐', () => { o.inv = !o.inv; });
		row('진동', '충돌, 폭발, 사격 때 패드가 떨려요 (지원하는 기기만)', o.rumble ? '켜짐' : '꺼짐', () => { o.rumble = !o.rumble; rumble(.6, .6, 200); });
		const K = !on && G[0] ? kindOf(G[0].id || '') : kind;
		for (const [t, L] of HELP) { head(t); const g = doc.createElement('div'); g.className = 'padKeys'; for (const [k, what] of L) { const a = doc.createElement('kbd'), s = doc.createElement('span'); a.textContent = NAMES[K][k]; s.textContent = what; g.append(a, s); } sc.append(g); }
	}
	return { poll, label, app, rumble, stop, get on() { return on; }, get drive() { return on ? out : null; }, get look() { return on ? out.look : null; }, name: N };
}
