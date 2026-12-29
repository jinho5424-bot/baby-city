// 브론테: the assistant of the suit's owner (super developer only). Named after the thunder that comes with Astrape, the lightning.
// This file is its voice: short Korean lines with a subtitle and a small sign. What it notices and does is in astrape.js.
// The phrases are spoken beforehand (assets/sound/n.bin, one MP3 each; made by tools/sound/lines.mjs and lines.py) and a line is put
// together from them. A new or changed line needs both tools run again: a phrase without a recording stays silent, its subtitle shows.
// Only when the file can't be had does the device's own Korean speech voice take over.
import AT from './lines.json';
import { assetUrl } from './offline.js';
export const AIDE = '브론테'; // the only place the name stands

const pick = (L, was) => { if (!Array.isArray(L)) return L; if (L.length < 2) return L[0]; let t; do t = L[Math.random() * L.length | 0]; while (t === was); return t; };

// the recorded phrases a line is made of, the longest that fits first
export function phrases(t) {
	const L = [], words = t.split(' '); let i = 0;
	while (i < words.length) { let n = words.length; while (n > i && !AT[words.slice(i, n).join(' ')]) n--; if (n > i) { L.push(words.slice(i, n).join(' ')); i = n; } else i++; }
	return L;
}

export function createAide(c) { // c: { lane(): the sound context once it runs, S, right(): may it be here at all, touch(), tone, el: where the subtitle hangs }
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
	function device(t) {
		if (!syn || !voice || S.aideVoice === false || !open || document.hidden) return false; const v = Math.min(1, .95 * (S.volSfx ?? 1)); if (v <= .01) return false;
		try { const busy = syn.speaking || syn.pending; if (busy) syn.cancel(); const u = new SpeechSynthesisUtterance(t.replace(/·/g, ', ')); u.voice = voice; u.lang = 'ko-KR'; u.rate = 1.14; u.pitch = 1.18; u.volume = v; if (busy) setTimeout(() => syn.speak(u), 70); else syn.speak(u); return true; } catch { return false; }
	}
	let file = null, busyT = 0, turn = 0, now_ = []; const kept = new Map(); // the pack, one try at a time; the line being said; phrases already decoded
	const fetch_ = () => { if (file || performance.now() < busyT) return file; return file = fetch(assetUrl('assets/sound/n.bin')).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).catch(() => { file = null; busyT = performance.now() + 15000; return null; }); };
	function clip(ctx, k, data) {
		let b = kept.get(k); if (b) { kept.delete(k); kept.set(k, b); return b; }
		b = new Promise((ok, no) => { const p = ctx.decodeAudioData(data.slice(AT[k][0], AT[k][0] + AT[k][1]), ok, no); p?.catch?.(no); }).then(buf => { // the codec puts a little silence in front and behind
			const d = buf.getChannelData(0); let a = 0, z = d.length - 1; while (a < z && Math.abs(d[a]) < .004) a++; while (z > a && Math.abs(d[z]) < .004) z--; return { buf, a: a / buf.sampleRate, l: (z - a) / buf.sampleRate };
		});
		b.catch(() => kept.delete(k)); kept.set(k, b); if (kept.size > 40) kept.delete(kept.keys().next().value); return b;
	}
	function quit() { turn++; for (const n of now_) try { const t = n.ctx.currentTime; n.g.gain.setTargetAtTime(0, t, .012); n.src.stop(t + .07); } catch { /* it is over */ } now_ = []; try { syn?.cancel(); } catch { /* nothing to stop */ } }
	async function speak(t) {
		quit(); const v = S.volSfx ?? 1; if (S.aideVoice === false || document.hidden || v <= .01) return; const my = turn, ctx = c.lane?.(), L = phrases(t), t0 = time;
		if (!ctx) { device(t); return; } if (!L.length) return;
		const data = await Promise.race([fetch_(), new Promise(ok => setTimeout(ok, 3000))]); if (my !== turn) return; if (!data) { device(t); return; }
		let B; try { B = await Promise.all(L.map(k => clip(ctx, k, data))); } catch { if (my === turn) device(t); return; } if (my !== turn || time - t0 > 4 || ctx.state !== 'running') return;
		let at = ctx.currentTime + .02; const from = at;
		B.forEach((b, i) => { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = b.buf; g.gain.value = v; src.connect(g); g.connect(ctx.destination); src.start(at, b.a, b.l); src.onended = () => g.disconnect(); now_.push({ src, g, ctx }); at += b.l + (L[i].endsWith(',') ? .07 : .2); });
		until = time + (at - from) + .3; quiet = until + (pri > 2 ? 1 : 2.5);
	}
	// kind: what it is about (the same thing is not said again within gap seconds); a line is a text, or { t: subtitle, v: what is said }; p: 1 talk, 2 useful now, 3 danger: it may interrupt
	function say(kind, lines, { p = 1, gap = 8, key = kind } = {}) {
		if (!on() || time - (last[key] ?? -1e9) < gap) return false; if (time < until && p <= pri) return false; if (p < 2 && time < quiet) return false;
		const o = pick(lines, was[kind]), t = o?.t || o; if (!t) return false; last[key] = time; was[kind] = o; pri = p; until = time + 1 + t.length * .115; quiet = until + (p > 2 ? 1 : 2.5);
		line.textContent = t; box.hidden = false; box.classList.toggle('hot', p > 2); if (S.aideVoice !== false) { c.tone(p > 2 ? 1180 : 880, .06, 'sine', .035); c.tone(p > 2 ? 1570 : 1320, .09, 'sine', .022); } speak(o.v || t); return true;
	}
	return {
		say, on, get name() { return AIDE; }, get talking() { return now_.length && c.lane?.() ? time < until - .3 : false; }, get line() { return box.hidden ? '' : line.textContent; }, hush: quit,
		tick(dt) { time += dt; if (!file && on() && S.aideVoice !== false && c.lane?.()) fetch_(); if (!box.hidden && (time > until + .8 || !on())) { box.hidden = true; pri = 0; } },
		forget(k) { delete last[k]; },
	};
}
