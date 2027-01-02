// The keyboard, laid out as the player likes it. The rest of the game keeps asking for the keys it always did ('f', ' ', 'shift' …, called
// logical keys here); this file turns the key that was pressed into the one the game means, and writes the player's own keys into every hint.
// There is one layout for each situation, because C means one thing on foot and another in a helicopter. A key of the keyboard does only one
// thing in a situation: taking a key that is in use swaps the two. A new key in the game needs a line in ROWS, or players cannot change it.
const ALL = ['foot', 'drive', 'fly', 'suit'], NOSUIT = ['foot', 'drive', 'fly'];
export const TABS = [['all', '공통'], ['foot', '걷기'], ['drive', '운전'], ['fly', '비행 · 배'], ['suit', '슈트']];
// logical key, what it does, where
const ROWS = [
	['w', '앞으로 · 가속', ALL], ['s', '뒤로 · 브레이크', ALL], ['a', '왼쪽', ALL], ['d', '오른쪽', ALL], ['shift', '달리기 · 니트로 · 부스트', ALL],
	['f', '타기 · 내리기 · 들어가기 · 말 걸기', ALL], ['m', '지도', ALL], ['t', '휴대폰', ALL], ['v', '1인칭 · 3인칭', ALL], ['enter', '채팅', ALL],
	['!left', '사격 (좌클릭 말고 하나 더)', ALL], ['!right', '조준 (우클릭 말고 하나 더)', ALL],
	['j', '스토리 미션', ALL], ['l', '리더보드', ALL], ['k', '온라인 창', ALL], ['p', '포토 모드', ALL], ['z', '슬로우 모션 (오프라인) · 조준 중에는 집중', NOSUIT], ['`', '관리자 화면', ALL],
	[' ', '점프 · 조준 중에는 구르기 · 달리다 차 옆에서는 보닛 넘기', ['foot']], ['r', '장전 · 시비 걸기 · 다른 행동', ['foot']], ['e', '다음 무기', ['foot']], ['q', '이전 무기', ['foot']], ['g', '리모컨 폭탄 터뜨리기', ['foot', 'drive']],
	['tab', '무기 바꾸기 · 꾹 누르면 원에서 고르기', ['foot', 'drive']], ['x', '벽 뒤에 숨기 · 그만하기', ['foot']], ['c', '웅크리기 · 잠수 (물속)', ['foot']], ['y', '휘파람 불기', ['foot']], ['b', '모션 (돈 뿌리기, 뻐큐 …)', ['foot']], ['u', '슈트 입기 · 벗기', ['foot', 'suit']], ['h', '경찰에 항복하기 (수배 중)', ['foot']],
	[' ', '핸드브레이크 · 점프와 상승 (나는 차)', ['drive']], ['e', '기어 올리기', ['drive']], ['q', '기어 내리기', ['drive']], ['h', '경적', ['drive']], ['b', '전조등', ['drive']], ['y', '라디오', ['drive']],
	['c', '크루즈 컨트롤 · 윌리 (이륜차) · 공중제비 (나는 차)', ['drive']], ['x', '시동 켜고 끄기 · 하강과 사이드 브레이크 (나는 차)', ['drive']], ['i', '와이퍼 · 꾹 누르면 워셔액 · 날기 켜고 끄기 (나는 차)', ['drive']], ['o', '차 조작 창 · 벽에 붙기 켜고 끄기 (나는 차)', ['drive']], ['r', '주유 · 정비소', ['drive']],
	['u', '창문 · 꾹 누르면 모두', ['drive']], [',', '왼쪽 깜빡이', ['drive']], ['.', '오른쪽 깜빡이', ['drive']], ['/', '비상등', ['drive']], ['-', '크루즈 속도 내리기', ['drive']], ['=', '크루즈 속도 올리기', ['drive']], ['[', '차 조작 창 앞 쪽', ['drive']], [']', '차 조작 창 다음 쪽', ['drive']],
	[' ', '상승', ['fly']], ['c', '하강', ['fly']], ['x', '미사일 · 로켓 · 폭탄', ['fly']], ['b', '융단폭격', ['fly']], ['g', '플레어', ['fly']],
	[' ', '날기 · 상승', ['suit']], ['c', '하강', ['suit']],
	...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => [String(n), `${n || 10}번째 무기`, ['foot', 'drive']]),
];
const NAMES = { ' ': 'SPACE', shift: 'SHIFT', tab: 'TAB', enter: 'ENTER', escape: 'ESC', backspace: '⌫', arrowup: '↑', arrowdown: '↓', arrowleft: '←', arrowright: '→', mouse1: '휠 클릭', mouse3: '마우스 뒤로', mouse4: '마우스 앞으로' };
const WORDS = { SPACE: ' ', SHIFT: 'shift', Shift: 'shift', TAB: 'tab', ENTER: 'enter' };
const PUNCT = { Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/' };
const NEVER = /^(escape|meta|control|alt|altgraph|capslock|contextmenu|f\d+|hangulmode|hanjamode|convert|nonconvert|kanamode|process|unidentified|dead|numlock|)$/; // the browser or the system wants these
const isAlias = k => /^arrow/.test(k) || k === 'n'; // second keys for something that has its own line: taken over without a swap

export const nameOf = p => p == null ? '없음' : NAMES[p] || p.toUpperCase();
// the physical key (e.code), so that it works the same with a Korean input source
export function keyOf(e) {
	const c = e.code || '';
	if (/^Key[A-Z]$/.test(c)) return c.slice(3).toLowerCase();
	if (/^Digit[0-9]$/.test(c)) return c.slice(5);
	if (/^Numpad[0-9]$/.test(c)) return c.slice(6);
	if (PUNCT[c]) return PUNCT[c];
	if (c === 'Space') return ' ';
	if (c === 'Tab') return 'tab';
	if (c === 'Escape') return 'escape';
	if (c === 'Enter' || c === 'NumpadEnter') return 'enter';
	if (/^Shift/.test(c)) return 'shift';
	if (/^Control/.test(c)) return 'control';
	if (/^Alt/.test(c)) return 'alt';
	if (/^Meta/.test(c) || c === 'OSLeft' || c === 'OSRight') return 'meta';
	if (/^Arrow/.test(c)) return c.toLowerCase();
	return (e.key || '').toLowerCase();
}

let S = {}, mode = () => 'foot', extra = () => [], shows = () => true;
const map = m => S.keys?.[m] || {};
export const keymap = {
	// S.keys = { foot: { logical: physical } …}, only what was changed. extra(): lines for the suit's skills, shows(logical): false hides a line
	init(o) { S = o.S; mode = o.mode; extra = o.extra; shows = o.shows; },
	get changed() { return ALL.some(m => Object.keys(map(m)).length); },
	// what a pressed key means now (null: nothing)
	to(p, m = mode()) { const M = map(m); for (const k in M) if (M[k] === p) return k; return Object.hasOwn(M, p) ? null : p; },
	// which key does this now
	at(k, m = mode()) { const M = map(m); return Object.hasOwn(M, k) ? M[k] : k[0] === '!' ? null : k; },
	name(k, m = mode()) { return nameOf(this.at(k, m)); },
	is(e, k) { return this.to(keyOf(e)) === k; },
	taken(p) { const M = map(mode()); return Object.values(M).includes(p); }, // a key the browser must keep its hands off
	rows() { const x = extra(), ks = new Set(x.map(r => r[0])); return [...ROWS.map(r => ks.has(r[0]) && r[2].length > 2 ? [r[0], r[1], r[2].filter(m => m !== 'suit')] : r), ...x.map(([k, t]) => [k, t, ['suit']])].filter(r => shows(r[0], r)); },
	allowed: p => !NEVER.test(p),
	// put `p` on the line [k, , where]; returns the lines that got the old key in exchange
	set([k, , where], p) {
		const R = this.rows(), row = (q, m) => R.find(r => r[0] === q && r[2].includes(m)), old = this.at(k, where[0]), M = new Set(where), out = new Set();
		if (p === old) return [];
		// a line that counts in several situations keeps one key in all of them, so the exchange spreads to those
		for (const m of M) for (const q of [p, old]) if (q != null) row(this.to(q, m), m)?.[2].forEach(n => M.add(n));
		for (const m of M) {
			const T = (S.keys ||= {})[m] ||= {}, a = where.includes(m) ? k : old == null ? null : this.to(old, m), b = this.to(p, m), put = (q, v) => { if (v === q || v == null && q[0] === '!') delete T[q]; else T[q] = v; };
			if (a === b) continue;
			if (a) put(a, p);
			if (b) { const r = row(b, m); put(b, isAlias(b) && !r ? null : old); if (r && r[0] !== k) out.add(r); }
		}
		this.tidy(); return [...out];
	},
	clear(r) { // only for the extra keys of the mouse buttons; what had to give up its key for it gets it back
		for (const m of r[2]) { const T = S.keys?.[m]; if (!T) continue; delete T[r[0]]; for (const q in T) if (T[q] === null && !Object.values(T).includes(q)) delete T[q]; } this.tidy();
	},
	reset() { delete S.keys; },
	tidy() { for (const m of ALL) if (S.keys?.[m] && !Object.keys(S.keys[m]).length) delete S.keys[m]; if (S.keys && !Object.keys(S.keys).length) delete S.keys; },
	// ---------------------------------------------------------------- hints
	word(t, m) { // 'F', 'SPACE', 'Q/E', 'WASD' as written in the game -> the player's keys
		if (t === 'WASD') { const n = ['w', 'a', 's', 'd'].map(k => this.name(k, m)); return n.every(q => q.length === 1) ? n.join('') : n.join(' '); }
		if (/^.\/.$/.test(t)) return t.split('/').map(q => this.word(q, m)).join('/');
		const k = WORDS[t] || (/^[A-Z0-9`,./]$/.test(t) ? t.toLowerCase() : null); return k ? this.name(k, m) : t;
	},
	kbd(html, m = mode()) { return !S.keys || !html ? html : String(html).replace(/<kbd>([^<]+)<\/kbd>/g, (_, t) => `<kbd>${this.word(t, m)}</kbd>`); },
	// keys in the middle of a sentence: "R로 가구를", "SPACE 상승 · C 하강", "J 키"
	say(text, m = mode()) {
		if (!S.keys || !text) return text;
		return String(text).replace(/W·A·S·D/g, () => this.word('WASD', m)).replace(/(?<![\w.$'"-])(WASD|SPACE|SHIFT|Shift|TAB|ENTER|[A-Z]\/[A-Z]|[A-Z])(?= ?키|를|을|로|으로| 를| 을| 로| 는| 은)/g, t => this.word(t, m))
			.replace(/((?:^|[·:,(>] ?))(WASD|SPACE|SHIFT|Shift|TAB|[A-Z]\/[A-Z]|[A-Z]·[A-Z]|[A-Z])(?=:? [가-힣])/g, (_, a, t) => a + t.split('·').map(q => this.word(q, m)).join('·'));
	},
};

// ---------------------------------------------------------------- the window
// c: { $, S, save, toast, touch(), changed(), layout(tab?): opens the screen editor, size(id, v?): reads or sets how big the small map ('map') or the speedometer ('speed') is, suit(): has a suit, close() }
export function createKeyPanel(c) {
	const { $, S } = c, el = (t, cls, txt) => { const e = document.createElement(t); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
	const list = $('ksList'), tabs = $('ksTabs'), msg = $('ksMsg'); const SIZES = [['ksMap', 'map'], ['ksSpeed', 'speed']]; let tab = 'all', wait = null, sure = 0;
	const tabOf = r => r[2].length > 2 ? 'all' : null, inTab = (r, t) => t === 'all' ? !!tabOf(r) : !tabOf(r) && r[2].includes(t);
	const say = (t, bad) => { msg.textContent = t; msg.classList.toggle('bad', !!bad); };
	function draw() {
		const top = list.scrollTop; list.replaceChildren(); tabs.replaceChildren(); if (tab === 'suit' && !c.suit()) tab = 'all';
		for (const [id, t] of TABS) { if (id === 'suit' && !c.suit()) continue; const b = el('button', id === tab ? 'on' : '', t); b.onclick = () => { stop(); tab = id; say(''); draw(); list.scrollTop = 0; }; tabs.append(b); }
		for (const r of keymap.rows()) {
			if (!inTab(r, tab)) continue;
			const m = tab === 'all' ? r[2][0] : tab, p = keymap.at(r[0], m), row = el('div', 'ksRow'), b = el('button', 'ksKey', nameOf(p)), extraKey = r[0][0] === '!';
			row.append(el('span', '', r[1]));
			if (extraKey && p != null) { const x = el('button', 'ksX', '✕'); x.setAttribute('aria-label', `${r[1]} 키 지우기`); x.onclick = () => { stop(); keymap.clear(r); done(); say(`${r[1]}: 추가 키를 지웠어요`); }; row.append(x); }
			b.classList.toggle('mine', p !== (extraKey ? null : r[0])); b.classList.toggle('none', p == null); b.setAttribute('aria-label', `${r[1]}: ${nameOf(p)}. 눌러서 바꾸기`);
			b.onclick = () => { if (wait?.b === b) return; stop(); wait = { r, b }; b.classList.add('wait'); b.textContent = '키를 누르세요'; say('바꿀 키를 누르세요. ESC를 누르면 그대로 둬요.'); };
			row.append(b); list.append(row);
		}
		list.scrollTop = top; for (const [e, id] of SIZES) { const v = Math.round(c.size(id) * 100); $(e).value = v; $(e + 'V').textContent = v + '%'; } $('ksReset').textContent = '키 모두 기본값으로'; sure = 0;
	}
	function stop() { if (!wait) return; wait = null; draw(); }
	function done() { c.save(); c.changed(); draw(); }
	function take(p) {
		const { r } = wait; if (p === 'escape') { stop(); say(''); return; }
		if (!keymap.allowed(p)) { say('그 키는 브라우저나 컴퓨터가 쓰는 키라서 고를 수 없어요. 다른 키를 누르세요.', true); return; }
		const old = keymap.at(r[0], r[2][0]), swapped = keymap.set(r, p); wait = null; done();
		say(`${r[1]}: ${nameOf(p)}` + (swapped.length ? ` · 쓰던 키라서 ${swapped.map(q => `「${q[1]}」`).join(', ')}은(는) ${old == null ? '키가 없어졌어요. 새로 정해 주세요' : nameOf(old) + '(으)로 바뀌었어요'}` : ''), swapped.length && old == null);
	}
	addEventListener('keydown', e => { if (!wait || $('keyset').hidden) return; e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) take(keyOf(e)); }, true);
	addEventListener('mousedown', e => { if (!wait || ![1, 3, 4].includes(e.button)) return; e.preventDefault(); e.stopImmediatePropagation(); take('mouse' + e.button); }, true);
	for (const [e, id] of SIZES) { $(e).oninput = () => { const v = +$(e).value; c.size(id, v / 100); $(e + 'V').textContent = v + '%'; }; $(e).onchange = () => c.save(); }
	for (const [e, at] of [['ksLayout', 'foot'], ['ksDrive', 'drive']]) $(e).onclick = () => { stop(); $('keyset').hidden = true; c.layout(at); };
	$('ksReset').onclick = () => { if (performance.now() - sure > 4000) { sure = performance.now(); $('ksReset').textContent = '한 번 더 누르면 기본값으로 돌아가요'; return; } stop(); keymap.reset(); done(); say('키를 모두 기본값으로 되돌렸어요'); };
	const close = () => { stop(); $('keyset').hidden = true; c.close(); }; $('ksX').onclick = $('ksDone').onclick = close;
	return { open() { say(c.touch() ? '키보드를 연결했을 때 쓰는 키예요. 화면 버튼은 위의 「걷기 화면」과 「운전 화면」에서 옮기세요.' : '바꾸고 싶은 키를 누른 다음 새 키를 누르세요.'); $('keyset').hidden = false; draw(); list.scrollTop = 0; }, close };
}
