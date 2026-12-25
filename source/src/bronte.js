// 브론테: the assistant of the suit's owner (super developer only). Named after the thunder that comes with Astrape, the lightning.
// This file is its voice: short Korean lines, spoken by the device's own Korean speech voice, with a subtitle and a small sign.
// Without a Korean voice on the device the subtitle and a short sound are all there is. What it notices and does is in astrape.js.
export const AIDE = '브론테'; // the only place the name stands

const pick = (L, was) => { if (!Array.isArray(L)) return L; if (L.length < 2) return L[0]; let t; do t = L[Math.random() * L.length | 0]; while (t === was); return t; };

export function createAide(c) { // c: { S, right(): may it be here at all, touch(), tone, el: where the subtitle hangs }
	const { S } = c, syn = typeof window !== 'undefined' && window.speechSynthesis && typeof window.SpeechSynthesisUtterance === 'function' ? window.speechSynthesis : null;
	for (const k of ['aide', 'aideVoice', 'aideAim', 'aideDodge', 'aideSlow']) if (S[k] === undefined) S[k] = true;
	const on = () => c.right() && S.aide !== false; let voice = null, open = false, time = 0, until = 0, quiet = 0, pri = 0; const last = {}, was = {};
	const find = () => { if (!syn) return; const L = syn.getVoices().filter(v => /^ko/i.test(v.lang)); voice = L.find(v => v.localService && !/compact/i.test(v.voiceURI)) || L[0] || null; };
	if (syn) { find(); syn.addEventListener?.('voiceschanged', find); }
	// phones let a page speak only after it has spoken once inside a touch: a silent word does that
	const unlock = () => { if (open || !syn || !c.right()) return; open = true; find(); try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; u.lang = 'ko-KR'; syn.speak(u); } catch { /* subtitles stay */ } };
	for (const e of ['touchend', 'click', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });

	// the subtitle: a sign of our own (two bent strokes round a spark, they beat while it speaks), its name, the line
	const box = document.createElement('div'); box.id = 'aide'; box.hidden = true; box.innerHTML = '<i><b></b><b></b><b></b></i><span><em></em><q></q></span>'; box.querySelector('em').textContent = AIDE; c.el?.append(box); const line = box.querySelector('q');
	function speak(t) {
		if (!syn || !voice || S.aideVoice === false || !open || document.hidden) return false; const v = Math.min(1, .95 * (S.volSfx ?? 1)); if (v <= .01) return false;
		try { const busy = syn.speaking || syn.pending; if (busy) syn.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/·/g, ', ')); u.voice = voice; u.lang = 'ko-KR'; u.rate = 1.14; u.pitch = 1.18; u.volume = v; if (busy) setTimeout(() => syn.speak(u), 70); else syn.speak(u); return true; } catch { return false; }
	}
	// kind: what it is about (the same thing is not said again within gap seconds); p: 1 talk, 2 useful now, 3 danger: it may interrupt
	function say(kind, lines, { p = 1, gap = 8, key = kind } = {}) {
		if (!on() || time - (last[key] ?? -1e9) < gap) return false; if (time < until && p <= pri) return false; if (p < 2 && time < quiet) return false;
		const t = pick(lines, was[kind]); if (!t) return false; last[key] = time; was[kind] = t; pri = p; until = time + 1 + t.length * .115; quiet = until + (p > 2 ? 1 : 2.5);
		line.textContent = t; box.hidden = false; box.classList.toggle('hot', p > 2); if (S.aideVoice !== false) { c.tone(p > 2 ? 1180 : 880, .06, 'sine', .035); c.tone(p > 2 ? 1570 : 1320, .09, 'sine', .022); } speak(t); return true;
	}
	return {
		say, on, get name() { return AIDE; }, get speaks() { return !!(syn && voice); }, get line() { return box.hidden ? '' : line.textContent; }, hush() { try { syn?.cancel(); } catch { /* nothing to stop */ } },
		tick(dt) { time += dt; if (!box.hidden && (time > until + .8 || !on())) { box.hidden = true; pri = 0; } },
		forget(k) { delete last[k]; },
	};
}
