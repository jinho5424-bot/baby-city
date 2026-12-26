// Search for the big map. Words are taken apart into single letters, so a half typed syllable, a wrong or missing letter, only the
// first consonants (ㅇㅎ) or Korean typed with the English keyboard on (dmsgod) still find the place. Other words for a place: places.js.
const CHO = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'], JUNG = [...'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'], JONG = ['', ...'ㄱㄲㄳㄴㄵㄶㄷㄹㄺㄻㄼㄽㄾㄿㅀㅁㅂㅄㅅㅆㅇㅈㅊㅋㅌㅍㅎ'];
const PARTS = { ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ', ㅘ: 'ㅗㅏ', ㅝ: 'ㅜㅓ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ' };
const SAME = { ㄲ: 'ㄱ', ㄸ: 'ㄷ', ㅃ: 'ㅂ', ㅆ: 'ㅅ', ㅉ: 'ㅈ', ㅔ: 'ㅐ', ㅖ: 'ㅐ', ㅒ: 'ㅐ', ㅙ: 'ㅚ', ㅞ: 'ㅚ' }; // often mixed up when typing: counted as the same
const QWERTY = Object.fromEntries([...'rRseEfaqQtTdwWczxvgkoiOjpuPhynbml'].map((k, i) => [k, 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎㅏㅐㅑㅒㅓㅔㅕㅖㅗㅛㅜㅠㅡㅣ'[i]]));
const FILLER = /(어디\s*(에\s*)?(있\S*|야|에요|예요|임|지|니)?|가장|제일|가까운|근처(에|의)?|주변(에|의)?|가는\s*길|찾아\s*(줘|주세요)?|찾기|가고\s*싶\S*|갈래|가자|가줘|좀|알려\s*(줘|주세요))(?=\s|$)/g;

const clean = s => String(s).normalize('NFC').toLowerCase().replace(/[^0-9a-z가-힣ㄱ-ㅎㅏ-ㅣ]/g, '');
const split = c => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? [c] : [CHO[n / 588 | 0], JUNG[(n % 588) / 28 | 0], JONG[n % 28]]; };
const letters = s => { let o = ''; for (const c of s) for (const j of split(c)) for (const q of PARTS[j] || j) o += SAME[q] || q; return o; };
const memo = new Map(), look = s => { let v = memo.get(s); if (!v) { const c = clean(s), at = [0]; for (const x of c) at.push(at.at(-1) + letters(x).length); memo.set(s, v = { c, j: letters(c), first: [...c].map(x => split(x)[0]).join(''), at: new Set(at) }); } return v; };

// fewest letters to change so that q stands somewhere in s (whole: that q is all of s)
function edits(q, s, whole) {
	let a = Array.from({ length: s.length + 1 }, (_, i) => (whole ? i : 0));
	for (let i = 1; i <= q.length; i++) { const b = [i]; for (let k = 1; k <= s.length; k++) b[k] = Math.min(a[k - 1] + (q[i - 1] === s[k - 1] ? 0 : 1), a[k] + 1, b[k - 1] + 1); a = b; }
	return whole ? a[s.length] : Math.min(...a);
}
// 0 to 1: how well the typed word fits a name. alias: s is a list of other words for a place
function like(q, s, alias) {
	const Q = look(q), S = look(s); if (!Q.c || !S.c) return 0; if (Q.c === S.c) return alias ? .9 : 1;
	if (alias) { if (Q.c.length < 2) return s.split(' ').includes(Q.c) ? .9 : 0; if (S.c.includes(Q.c)) return .9; if (S.j.includes(Q.j) && Q.j.length > 3) return .84; if (Q.j.length < 6) return 0; const v = 1 - edits(Q.j, S.j) / Q.j.length; return v < .72 ? 0 : v * .85; }
	if (S.c.startsWith(Q.c)) return .97; if (S.c.includes(Q.c)) return Q.c.length > 1 ? .93 : .84;
	if (/^[ㄱ-ㅎ]+$/.test(Q.c)) { const f = [...Q.c].flatMap(c => [...(PARTS[c] || c)]).join(''); return S.first === f ? .96 : S.first.startsWith(f) ? .9 : f.length > 1 && S.first.includes(f) ? .82 : f.length > 2 && edits(f, S.first) === 1 ? .6 : 0; }
	if (S.j.startsWith(Q.j)) return .92; for (let i = S.j.indexOf(Q.j); i >= 0; i = S.j.indexOf(Q.j, i + 1)) if (S.at.has(i)) return .86;
	let best = 0; const a = [...Q.c], b = [...S.c];
	if (a.length > 1) { // whole syllables and first consonants mixed (응ㄷㅎㄱ), or syllables left out (응교)
		const fits = (x, y) => x === y || split(y)[0] === x || letters(y).startsWith(letters(x)); let k = 0, gaps = 0, from = -1; for (let i = 0; i < b.length && k < a.length; i++) if (fits(a[k], b[i])) { if (from < 0) from = i; k++; } else if (from >= 0) gaps++;
		if (k === a.length) best = Math.max(.62, .85 - gaps * .06);
	}
	if (Q.j.length < 4) return best;
	const part = 1 - edits(Q.j, S.j) / Q.j.length, full = 1 - edits(Q.j, S.j, true) / Math.max(Q.j.length, S.j.length);
	return Math.max(best, part >= (Q.j.length < 6 ? .8 : .64) ? part * .88 : 0, full >= .6 ? full * .94 : 0);
}

const EACH = 8; // of places with the same name only the nearest are listed
// list: places.all(); answers [{ q: place, score, d: metres, note }], the most alike first and among those the nearest
export function find(text, list, x, z, max = 40) {
	text = text.replace(/[?!.~,]/g, ' '); let t = text.replace(FILLER, ' ').trim(); if (!clean(t)) t = text.trim(); if (!clean(t)) return [];
	const tries = [t]; if (/^[a-z\s]+$/i.test(t)) { const k = [...t].map(c => QWERTY[c] || QWERTY[c.toLowerCase()] || c).join(''); if (/[ㄱ-ㅣ]/.test(k)) tries.push(k); }
	const known = new Map(), fit = (q, s, alias) => { if (!s) return 0; const id = q + '\n' + (alias ? 1 : 0) + s; let v = known.get(id); if (v == null) known.set(id, v = like(q, s, alias)); return v; };
	const name = (w, q) => Math.max(fit(w, q.label), q.real ? fit(w, q.real) * .98 : 0, fit(w, q.words, true)), out = [];
	const words = t.split(/\s+/).filter(clean);
	for (const q of list) {
		let s = 0, note = ''; for (const w of tries) s = Math.max(s, name(w, q));
		if (words.length > 1) { let sum = 0, low = 1, own = 0; for (const w of words) { const a = name(w, q), b = q.area ? Math.max(...q.area.split('/').map(a => fit(w, a))) * .95 : 0, v = Math.max(a, b); own = Math.max(own, a); sum += v; low = Math.min(low, v); } if (low >= .6 && own >= .6) s = Math.max(s, sum / words.length * .98); }
		if (s < .9) for (const [l, i] of q.floors || []) { const v = Math.max(...tries.map(w => fit(w, l))) * .94; if (v > s && v > .62) { s = v; note = `${l} · ${i + 1}층`; } }
		if (s >= .52) out.push({ q, score: s, d: Math.hypot(q.x - x, q.z - z), note });
	}
	out.sort((a, b) => Math.round(b.score * 20) - Math.round(a.score * 20) || a.d - b.d);
	const best = out[0]?.score || 0, n = new Map(), kept = []; for (const o of out) { if (o.score < best - .3) break; const k = o.note ? o.note.split(' · ')[0] : o.q.label, c = (n.get(k) || 0) + 1; if (c > EACH || kept.some(p => p.q.label === o.q.label && !o.note && !p.note && Math.hypot(p.q.x - o.q.x, p.q.z - o.q.z) < 60 && (p.q.zone || o.q.zone))) continue; n.set(k, c); kept.push(o); if (kept.length >= max) break; }
	return kept;
}
