// Recorded sound: guns, engines, footsteps, crashes, weather, city and sea, radio music and voices.
// Files live in assets/sound/ as short MP3 packs (MP3 because every iPhone can decode it) and load only when first
// needed. sounds.json says where each clip sits: [start, length, loopOffset?, loopLength?] in seconds, or
// [start, length, words] for a voice. Until a pack has arrived every call returns false/null and the caller falls
// back to the small synthesised effect. Sources and licences: assets/CREDITS.md.
// Space (v2.33): the city's traffic and the murmur of people come from where the cars and the people are, in four
// quarters round you; rain is wide and drums on a roof above you; cars behind a building sound dull; a closed car or a
// room muffles what happens outside; every sound echoes off the street's walls, or the room's (not on low settings).
import { offshore } from './swim.js';
import CLIPS from './sounds.json';
import { assetUrl } from './offline.js';
import { GEARS } from './drive.js';
const BASE = 'assets/sound/';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const STATIONS = [
	{ name: '응애 FM 펑키', tracks: ['cruiser', 'drive', 'sweet70s', 'wednesday'] },
	{ name: '하버 테크노', tracks: ['prowler', 'nightclub', 'rush'] },
	{ name: '로파이 라디오', tracks: ['shopping', 'walk', 'upallnight'] },
	{ name: '재즈 바 라운지', tracks: ['coffee', 'jazzy36'] },
	{ name: '언더그라운드 록', tracks: ['bladehand', 'nightmurder'] },
	{ name: '스트리트 힙합', tracks: ['hiphop'] },
];
const MEN = ['m1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8'], WOMEN = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6'], COPS = ['p1', 'p2', 'p3'];
// top of each gear as a share of the car's top speed
const REC_RPM = 2600; // engine speed in the recording

// c: { audio, S, camera, cars, npcs, game, isMobile, player(), rain(), ground(x, z), sea(x, z), sexOf(n), blocked() }
export function createSound(c) {
	const { audio, S } = c;
	const packs = new Map(); // name -> { buf, busy, used }
	const live = new Set(); // one-shots playing now
	const maxLive = () => c.isMobile ? 16 : 32, maxVoices = () => c.isMobile ? 5 : 14;
	let bus = null, ctx = null, music = null, musicEl = null, elG = null, elF = null, hallIn = null; // elG, elF: loudness and dullness of the music element, hallIn: into the echo of the concert hall

	function init() {
		if (ctx || !audio.ctx) return;
		ctx = audio.ctx;
		bus = ctx.createGain();
		const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 8; lim.attack.value = .002; lim.release.value = .18;
		bus.connect(lim); lim.connect(ctx.destination);
		space(false);
		music = ctx.createGain(); music.connect(ctx.destination);
		volume();
		// iPhone: play even when the ring switch is on silent, like other games
		try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
		unlock();
		// iOS stops the context after a call, Siri or switching apps; any later tap brings it back
		for (const e of ['touchend', 'pointerup', 'click', 'keydown']) addEventListener(e, unlock, { capture: true, passive: true });
		document.addEventListener('visibilitychange', () => { if (document.hidden) musicEl?.pause(); else tune.on = false; });
		need('steps'); need('hits'); need('human'); need('car'); need('city');
		setTimeout(() => { need('guns'); need('reload'); need('foley'); }, 2500); setTimeout(() => need('blast'), 6000);
	}
	function volume() {
		if (audio.master) audio.master.gain.value = .5 * (S.volSfx ?? 1);
		if (bus) bus.gain.value = .9 * (S.volSfx ?? 1);
		if (music) music.gain.value = .5 * (S.volMusic ?? 1);
	}
	function unlock() {
		if (!ctx || c.blocked?.()) return;
		if (ctx.state !== 'running') ctx.resume?.().catch?.(() => { });
		if (musicEl) return;
		// one element for the radio, started inside the tap so that it may play later without one
		musicEl = new Audio(); musicEl.preload = 'none'; musicEl.playsInline = true;
		const w = new DataView(new ArrayBuffer(44 + 1600)); // a tenth of a second of silence
		[0x52494646, 0, 0x57415645, 0x666d7420].forEach((v, i) => w.setUint32(i * 4, v)); w.setUint32(4, 1636, true); w.setUint32(16, 16, true); w.setUint16(20, 1, true); w.setUint16(22, 1, true);
		w.setUint32(24, 8000, true); w.setUint32(28, 16000, true); w.setUint16(32, 2, true); w.setUint16(34, 16, true); w.setUint32(36, 0x64617461); w.setUint32(40, 1600, true);
		musicEl.src = URL.createObjectURL(new Blob([w], { type: 'audio/wav' }));
		const pr = musicEl.play(); pr?.catch?.(() => { });
		try { const src = ctx.createMediaElementSource(musicEl); elG = ctx.createGain(); elF = ctx.createBiquadFilter(); elF.type = 'lowpass'; elF.frequency.value = 20000; src.connect(elG); elG.connect(elF); elF.connect(music); } catch { }
		musicEl.addEventListener('ended', () => { tune.i++; tune.on = false; });
	}

	// ------------------------------------------------------------ loading
	// Voices are decoded at 24 kHz: half the memory, and they hold nothing above that anyway
	function decode(data, rate) {
		let d = ctx; if (rate) try { d = new OfflineAudioContext(1, 1, rate); } catch { }
		return new Promise((ok, no) => { const p = d.decodeAudioData(data, ok, no); p?.catch?.(no); });
	}
	// codecs add a few ms in front, differently in each browser: find the real first sample of each clip
	function align(name, buf) {
		const d = buf.getChannelData(0), sr = buf.sampleRate, at = {};
		for (const k in CLIPS[name]) at[k] = CLIPS[name][k].map(q => {
			if (typeof q[2] === 'number') return q[0]; // loops wrap around, so an offset does not matter
			const a = Math.max(0, Math.floor((q[0] - .05) * sr)), b = Math.min(d.length, Math.floor((q[0] + .08) * sr));
			for (let i = a; i < b; i++) if (Math.abs(d[i]) > .02) return Math.max(0, i / sr - .002);
			return q[0];
		});
		return at;
	}
	function need(name) {
		let p = packs.get(name);
		if (p) { p.used = performance.now(); return p.buf ? p : null; }
		if (!ctx) return null;
		packs.set(name, p = { buf: null, at: null, used: performance.now() });
		fetch(assetUrl(BASE + name + '.mp3')).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(a => decode(a, name[1] === '-' ? 24000 : c.isMobile ? 32000 : 0)) // phones: everything up to 16 kHz, a third less memory
			.then(b => { p.at = align(name, b); p.buf = b; if (name[1] === '-') trim(); })
			.catch(() => setTimeout(() => packs.delete(name), 15000)); // offline or a bad connection: try again later
		return null;
	}
	function trim() {
		const v = [...packs].filter(([n, p]) => n[1] === '-' && p.buf).sort((a, b) => a[1].used - b[1].used);
		while (v.length > maxVoices()) packs.delete(v.shift()[0]);
	}

	// phones: a sound that has not been heard for a while leaves the memory, and is fetched again when it is wanted
	const STAY = new Set(['steps', 'hits', 'human', 'car', 'city', 'guns', 'reload']); let tidyT = 0;
	function tidy(now) {
		if (!c.isMobile || now < tidyT) return; tidyT = now + 15000; const busy = new Set(Object.values(loops).map(L => L.name));
		for (const [n, p] of packs) if (p.buf && n[1] !== '-' && !STAY.has(n) && !busy.has(n) && now - p.used > 60000) packs.delete(n);
	}

	// ------------------------------------------------------------ space: echoes off the street's walls, or the room's
	// One convolver, fed by a send from every one-shot. Outdoors its tail is a few distinct slaps off the buildings and a
	// dark diffuse wash, louder in a narrow street than in a square; indoors a short bright room. Off on low and min.
	let verb = null, verbIn = null, verbOut = null, verbKind = '', verbReady = false, open = 1, box = 0; // box: 0 open air, 1 in a closed car, 2 indoors
	const lowQ = () => S.quality === 'low' || S.quality === 'min';
	const verbOn = () => verbReady && !lowQ();
	function makeIR(room) {
		const sr = ctx.sampleRate, len = Math.floor(sr * (room ? .55 : c.isMobile ? .95 : 1.35)), b = ctx.createBuffer(2, len, sr);
		const pre = Math.floor(sr * (room ? .004 : .016)), tau = sr * (room ? .1 : .3), a = room ? .5 : .3; // a: how bright the wash is
		for (let ch = 0; ch < 2; ch++) {
			const d = b.getChannelData(ch); let lp = 0;
			for (let i = pre; i < len; i++) { lp += (Math.random() * 2 - 1 - lp) * a; d[i] = lp * Math.exp(-(i - pre) / tau) * .6; }
			// the first echoes, a little different in each ear: the walls across the street, or the room's walls
			const E = room ? [.009, .014, .021, .029, .038] : [.042, .067, .098, .14, .2, .27];
			E.forEach((t, k) => { const i = Math.floor(sr * t * (1 + (ch ? .06 : -.05) * (k % 3))); if (i < len) d[i] += (room ? .45 : .8) * Math.exp(-k * (room ? .5 : .38)) * (ch === k % 2 ? 1 : .6); });
		}
		return b;
	}
	function space(inside) {
		if (!ctx || lowQ() || !ctx.createConvolver) return;
		if (!verb) { verbIn = ctx.createGain(); verb = ctx.createConvolver(); verbOut = ctx.createGain(); verbOut.gain.value = 0; verbIn.connect(verb); verb.connect(verbOut); verbOut.connect(bus); }
		const k = inside ? 'room' : 'street'; if (k === verbKind) return;
		verbKind = k; verbReady = false; verbOut.gain.setTargetAtTime(0, ctx.currentTime, .03);
		setTimeout(() => { try { verb.buffer = makeIR(inside); verbReady = true; } catch { } }, 150); // swap while it is silent: no click
	}

	// ------------------------------------------------------------ playing
	// how loud, how muffled and how far left or right something at pos sounds
	const heard = { g: 1, pan: 0, d: 0 };
	function hear(pos, ref, max) {
		if (!pos) { heard.g = 1; heard.pan = 0; heard.d = 0; return heard; }
		const e = c.camera.matrixWorld.elements, x = pos.x - e[12], y = (pos.y || 0) + 1.2 - e[13], z = pos.z - e[14], d = Math.hypot(x, y, z);
		heard.d = d; heard.g = d >= max ? 0 : ref / (ref + Math.max(0, d - ref)) * Math.min(1, (max - d) / (max * .25));
		heard.pan = d < .5 ? 0 : clamp((x * e[0] + y * e[1] + z * e[2]) / d, -1, 1) * .8 * Math.min(1, d / 3);
		return heard;
	}
	const muffle = d => clamp(20000 * Math.exp(-d / 45), 700, 20000);
	function play(name, key, o = {}) {
		if (!ctx || ctx.state !== 'running') return null;
		const p = need(name); if (!p) return null;
		const list = CLIPS[name][key]; if (!list) return null;
		const h = hear(o.pos, o.ref || 5, o.max || 70), vol = h.g * (o.vol ?? 1) * (o.near ?? 1); if (vol < .004) return false;
		if (live.size >= maxLive() && !o.must) return false;
		let i = o.i ?? (Math.random() * list.length) | 0; if (list.length > 1 && o.i == null && p['l' + key] === i) i = (i + 1) % list.length;
		p['l' + key] = i;
		const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = p.buf;
		src.playbackRate.value = (o.rate || 1) * (1 + (Math.random() - .5) * (o.vary ?? .06));
		g.gain.value = vol; let out = src;
		let cut = o.cut || (h.d > 12 ? muffle(h.d) : 0), v2 = vol;
		// heard through a car's shell or a building's walls: dull and quieter
		if (o.pos && box === 1 && h.d > 4) { cut = Math.min(cut || 20000, 2600); v2 *= .72; }
		if (o.pos && box === 2 && h.d > 25) { cut = Math.min(cut || 20000, 650); v2 *= .45; }
		if (o.dull) cut = Math.min(cut || 20000, o.dull);
		g.gain.value = v2;
		if (cut) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = cut; out.connect(f); out = f; }
		out.connect(g); out = g;
		let send = null; // far things are mostly echo, near ones mostly direct
		if (verbOn() && o.verb !== 0) { send = ctx.createGain(); send.gain.value = (o.pos ? .14 + .42 * Math.min(1, h.d / 90) : .18) * (o.verb ?? 1); g.connect(send); send.connect(verbIn); }
		if (Math.abs(h.pan) > .03 && ctx.createStereoPanner) { const s = ctx.createStereoPanner(); s.pan.value = h.pan; out.connect(s); out = s; }
		out.connect(bus);
		// far shots and blasts arrive late, at the speed of sound
		const t = ctx.currentTime + (o.travel ? Math.min(.6, h.d / 340) : 0) + (o.delay || 0);
		src.start(t, p.at[key][i], list[i][1]);
		const n = { src, g, words: list[i][2], end: t + list[i][1] / src.playbackRate.value };
		live.add(n); src.onended = () => { live.delete(n); out.disconnect(); send?.disconnect(); };
		return n;
	}
	const ok = r => r !== null; // null = the recording is not here yet, false = too quiet to hear

	// ------------------------------------------------------------ one-shots used by the game
	const GUN = { pistol: 'pistol', smg: 'smg', rifle: 'rifle', shotgun: 'shotgun', sniper: 'sniper' };
	const GUNV = { sniper: 1, shotgun: .95, dbshotgun: 1, dmr: .95, heavy: .9, revolver: .9, smg: .6, mp: .55 };
	// kind: the weapon's type or base; near: loudness the caller worked out from the distance
	function shot(kind, near = 1, quiet = false, pos = null) {
		const K = CLIPS.guns[kind] ? kind : ({ dbshotgun: 'shotgun', lmg: 'ak' })[kind] || GUN[kind] || 'pistol';
		if (quiet) return ok(play('guns', 'quiet', { vol: .5, must: true }));
		return ok(play('guns', K, { vol: (GUNV[kind] || .8), near: pos ? 1 : near, pos, ref: 14, max: 320, travel: true, must: near >= 1, cut: !pos && near < .9 ? 500 + 9000 * near * near : 0, rate: kind === 'lmg' ? .92 : kind === 'dbshotgun' ? .9 : 1, vary: .05 }));
	}
	const reload = w => ok(play('guns', w.base === 'shotgun' ? 'pump' : 'reload', { vol: .5 }));
	// one step of handling a gun: magout, magin, slide, charge, boltback, boltfwd, shell, cylopen, cyleject, cylclose, breakopen, breakclose, pump; case and hull = hitting the ground
	const gun = (key, pos = null, vol = 1, delay = 0) => ok(play(key === 'pump' ? 'guns' : 'reload', key, { vol: vol * (key === 'case' ? .5 : key === 'hull' ? .4 : .55), pos, ref: 2.5, max: 24, vary: .08, delay }));
	const dry = () => ok(play('guns', 'dry', { vol: .5, vary: .02 }));
	const thud = vol => ok(play('hits', 'punch', { vol: Math.min(1, vol * .9) }));
	let crashT = 0;
	function crash(v, pos) { // scraping along a wall is one knock, not a drum roll
		if (ctx && !pos) { if (ctx.currentTime - crashT < .14 && v < 12) return true; crashT = ctx.currentTime; }
		return ok(play('hits', v > 9 ? 'crash' : 'bump', { vol: clamp(v / 18, .25, 1), pos, ref: 8, max: 130, must: true }));
	}
	const boom = (near, pos) => ok(play('blast', 'boom', { vol: 1, near: pos ? 1 : near, pos, ref: 25, max: 420, travel: true, must: true, vary: .15, cut: !pos && near < .8 ? 300 + 7000 * near * near : 0 }));
	const thunder = () => { if (!need('thunder')) return false; play('thunder', 'thunder', { vol: .8, vary: .2, must: true, dull: box === 2 ? 420 : box === 1 ? 1700 : 0 }); return true; };
	const alarm = () => { if (!need('storm')) return false; play('storm', 'alarm', { vol: .55, vary: 0, must: true }); return true; }; // the city's sirens
	const at = (key, pos, vol = 1) => ok(play('hits', key, { vol, pos, ref: 5, max: 80 })); // glass, metal, stone, wood
	const horn = (vol = 1, pos = null) => ok(play('car', 'horn', { vol: vol * .7, pos, ref: 9, max: 120, vary: pos ? .12 : 0 }));
	const swing = blade => ok(play('foley', 'whoosh', { vol: .8, rate: blade ? 1.2 : 1, vary: .2 }));
	const foley = (key, vol = 1, pos = null) => ok(play('foley', key, { vol, pos, ref: 5, max: 70 })); // cash, chute, splash, swim
	const door = shut => ok(play('car', shut ? 'close' : 'open', { vol: .7 }));

	// ------------------------------------------------------------ voices
	// Everyone keeps one voice for life. Screams, groans and death cries are recordings of real people; everything
	// said in words is synthetic Korean speech (tools/sound/korean.py).
	const talk = new WeakMap();
	const hash = n => Math.abs((n.avSeed | 0) * 2654435761 % 9973 | 0);
	const voiceOf = (n, cop) => { const L = cop ? COPS : c.sexOf(n) === 'f' ? WOMEN : MEN; return 'v-' + L[hash(n) % L.length]; };
	const FALL = { driver: 'swear', taunt: 'swear', surrender: 'hurt', call: 'hurt' };
	function voice(n, kind) {
		if (!ctx || !n?.pos || (S.volSfx ?? 1) <= 0) return null;
		if (kind === 'hit') kind = c.sexOf(n) === 'f' && !n.mob ? 'hurt' : 'swear'; // struck, women cry out and curse afterwards
		const was = talk.get(n), now = ctx.currentTime;
		if (was && was.end > now) { if (kind !== 'death') return null; hush(was); }
		const f = c.sexOf(n) === 'f', far = { pos: n.pos, ref: 3.5, max: 55, vary: 0 };
		let r = null;
		if (kind === 'scream' || kind === 'death' || kind === 'hurt') r = human(kind, f, n, far);
		else {
			const cop = kind.startsWith('cop_') || n.police || n.cop, v = voiceOf(n, cop), k = CLIPS[v][kind] ? kind : FALL[kind];
			if (CLIPS[v][k]) r = play(v, k, { ...far, vol: 1.1, must: true });
			if (r === null && !packs.get(v)?.buf) { // the voice is still loading: a real cry first, the words right after it
				if (k === 'swear' || k === 'surrender') r = human('hurt', f, n, far);
				if (r) { const cry = r; let tries = 0; const wait = setInterval(() => {
					if (++tries > 12 || n.dead || talk.get(n) !== cry) return clearInterval(wait);
					if (!packs.get(v)?.buf || cry.end > ctx.currentTime) return;
					clearInterval(wait); const w = play(v, k, { ...far, vol: 1.1, must: true }); if (w) talk.set(n, w);
				}, 100); }
			}
		}
		if (!r) return null;
		talk.set(n, r); return r.words || '';
	}
	function human(kind, f, n, far) {
		return play('human', kind + (f ? '_f' : '_m'), { ...far, vol: kind === 'hurt' ? .7 : .9, rate: .94 + (hash(n) % 7) * .02 });
	}
	function hush(n) { const t = ctx.currentTime; n.g.gain.cancelScheduledValues(t); n.g.gain.setTargetAtTime(0, t, .02); try { n.src.stop(t + .1); } catch { } n.end = 0; }

	// ------------------------------------------------------------ loops
	const loops = {};
	// a loop that starts when it is first heard and stops again after two silent seconds
	function loop(id, name, key, vol, rate = 1, pan = 0, cut = 20000) {
		let L = loops[id];
		if (L && name && (L.name !== name || L.key !== key)) { L.g.gain.setTargetAtTime(0, ctx.currentTime, .04); try { L.src.stop(ctx.currentTime + .25); } catch { } delete loops[id]; L = null; }
		if (vol < .003) {
			if (L) { L.g.gain.setTargetAtTime(0, ctx.currentTime, .12); if ((L.idle += 1) > 120) { try { L.src.stop(); } catch { } L.pan?.disconnect(); L.g.disconnect(); delete loops[id]; } }
			return;
		}
		if (!L) {
			const p = need(name); if (!p) return;
			const q = CLIPS[name][key][0], src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), s = ctx.createStereoPanner?.();
			src.buffer = p.buf; src.loop = true; src.loopStart = q[0] + q[2]; src.loopEnd = q[0] + q[2] + q[3]; f.type = 'lowpass'; g.gain.value = 0;
			src.connect(f); f.connect(g); if (s) { g.connect(s); s.connect(bus); } else g.connect(bus);
			src.start(0, src.loopStart + Math.random() * q[3] * .9);
			L = loops[id] = { src, f, g, pan: s, idle: 0, name, key };
		}
		const t = ctx.currentTime; L.idle = 0;
		L.g.gain.setTargetAtTime(vol, t, .08); L.src.playbackRate.setTargetAtTime(rate, t, .05); L.f.frequency.setTargetAtTime(cut, t, .08); L.pan?.pan.setTargetAtTime(pan, t, .06);
	}
	const quiet = id => { if (loops[id]) loop(id, '', '', 0); };

	let gear = 0, rpm = 900, near = [], nearT = 0, stepD = 0, last = null, wasCar = null;
	function engineRpm(car, dt) {
		const top = car.V.speed || 40, v = Math.abs(car.vf), th = Math.abs(car.throttle || 0);
		let g = car.gearN ?? gear; if (car.gearN == null) while (g < 4 && v > top * GEARS[g] * .97) g++; if (car.gearN == null) while (g > 0 && v < top * GEARS[g - 1] * .72) g--;
		if (/전기/.test(car.V.name || '')) { gear = 0; rpm += (300 + v / top * 7000 - rpm) * Math.min(1, dt * 8); return rpm; } // no gears
		if (g !== gear) { if (g > gear && v > 3) play('car', 'gear', { vol: .16 }); gear = g; }
		const want = Math.max(850 + th * 1500 * (v < 2 ? 1 : .3), 1100 + v / (top * GEARS[g]) * 5000 - (g ? 300 : 900));
		rpm += (want - rpm) * Math.min(1, dt * (want > rpm ? 7 : 5)); return rpm;
	}
	// which recording a vehicle uses, the engine speed it was recorded at, its loudness and the playback range that still sounds real
	const KIND = {
		car: { p: 'car', k: 'engine', rpm: REC_RPM, vol: 1, lo: .4, hi: 2.4 },
		sport: { p: 'sport', k: 'engine', rpm: 4200, vol: .95, lo: .34, hi: 1.75 },
		moto: { p: 'moto', k: 'ride', rpm: 4600, vol: .85, lo: .5, hi: 1.7 },
		truck: { p: 'truck', k: 'engine', rpm: 1700, vol: 1.1, lo: .6, hi: 1.9 },
		electric: { p: 'sport', k: 'electric', rpm: 3000, vol: .4, lo: .3, hi: 2.6 },
		// our own supercars, each with its own engine (tools/sound/engines.py); rev: how high it turns against an ordinary one
		v8: { p: 'supers', k: 'v8', rpm: 3000, vol: 1.15, lo: .3, hi: 2.3, rev: 1 },
		v8r: { p: 'supers', k: 'v8r', rpm: 6000, vol: .95, lo: .2, hi: 1.55, rev: 1.35 },
		v12: { p: 'supers', k: 'v12', rpm: 5600, vol: 1, lo: .2, hi: 1.6, rev: 1.3 },
		v6t: { p: 'supers', k: 'v6t', rpm: 5400, vol: 1.05, lo: .22, hi: 1.55, rev: 1.2 },
		x16: { p: 'supers', k: 'x16', rpm: 4200, vol: 1.2, lo: .25, hi: 1.7, rev: 1.05 },
	};
	const kindOf = car => { const V = car.V; return V.snd ? V.snd : V.real === 'scooter' ? 'scooter' : V.bike ? 'moto' : /전기/.test(V.name || '') ? 'electric' : V.model === 'hyper' || V.real === 'sport' ? 'sport' : V.model === 'pickup' || V.real === 'van' || (V.L || 4.5) > 5.4 ? 'truck' : 'car'; };
	const motor = car => { const k = kindOf(car); return k === 'scooter' ? { ...KIND.moto, k: 'idle', rpm: 1500, vol: .8, lo: .8, hi: 2.6 } : KIND[k]; };

	const slow = (m, r, id) => m.p === 'supers' && r < (loops[id]?.key === m.k + 'i' ? 2300 : 1900) ? { ...m, k: m.k + 'i', rpm: 1300, lo: .65, hi: 1.8 } : m; // a supercar's idle is a recording of its own

	// other players' cars, in the same shape as ours
	const wraps = new WeakMap();
	const others = () => (c.remotes?.() || []).filter(r => r.car?.V && !r.air).map(r => { let w = wraps.get(r); if (!w) wraps.set(r, w = { r }); w.pos = r.pos; w.V = r.car.V; w.vf = r.s?.c?.vf || 0; w.vel = null; return w; });
	let green = 0, cash = null, cashT = 0;

	// still: a menu or the photo mode is open, the world is not moving
	function update(dt, still = false) {
		if (!ctx) return;
		radio(); tidy(performance.now());
		if (ctx.state !== 'running') return;
		const p = c.player(), pc = p?.car, G = c.game, inside = !!G.inside, dead = !p || p.dead;
		box = inside ? 2 : pc && !pc.V.bike && !pc.V.light && !pc.wrecked ? 1 : 0;
		space(inside);
		if (verbOn()) verbOut.gain.setTargetAtTime(inside ? .5 : .1 + (1 - open) * .5, ctx.currentTime, .4); else if (verb) verbOut.gain.value = 0;
		// paying in a shop
		if (cash != null && S.cash < cash && still && ctx.currentTime > cashT) { cashT = ctx.currentTime + .6; foley('cash', .7); } cash = S.cash;
		if (still) { for (const id in loops) if (!AMB.test(id)) quiet(id); return; }
		// own car
		if (pc !== wasCar) { if (pc?.V.light || wasCar?.V.light) ; else if (pc && !pc.V.bike) { door(true); if (kindOf(pc) !== 'electric' && !pc.warm && !pc.engOff) play('car', 'start', { vol: .5, delay: .25 }); pc.warm = false; } else if (wasCar && !dead) door(true); wasCar = pc; gear = 0; rpm = 900; }
		if (pc?.V.light && !inside) { quiet('eng'); quiet('skid'); small('own', pc, .9, 0, 20000); }
		else quiet('own');
		if (pc && !pc.V.light && !inside && !pc.wrecked && !(pc.fuel <= 0) && !pc.engOff) {
			let m = motor(pc); const r = engineRpm(pc, dt) * (m.rev || 1), th = clamp(Math.abs(pc.throttle || 0), 0, 1), first = S.view === 'first';
			// a motorcycle idles on its own recording
			m = slow(m, r, 'eng');
			if (m.p === 'moto' && m.k === 'ride' && r < (loops.eng?.key === 'idle' ? 2000 : 1500)) m = { ...m, k: 'idle', rpm: 1100, lo: .8, hi: 1.9, vol: 1 };
			loop('eng', m.p, m.k, (.34 + th * .34 + r / 6500 * .26) * m.vol * (first ? .8 : 1), clamp(r / m.rpm, m.lo, m.hi), 0, (first && !pc.V.bike ? 700 : 1400) + r * .6 + th * 2800);
			const sl = Math.abs(pc.slip || 0), v = Math.abs(pc.vf), sk = pc.skid != null ? (v > 1.5 || pc.spinNow ? pc.skid * (c.rain() ? .35 : 1) : 0) : v > 6 ? clamp((pc.drift ? .5 : 0) + (pc.hand ? .45 : 0) + (sl - .14) * 2.5, 0, 1) : 0;
			loop('skid', 'car', 'skid', sk * .55, .9 + v * .006, 0, 9000);
		} else if (!pc?.V.light) { quiet('eng'); quiet('skid'); }
		// the closest other things that move: cars, and the police helicopter
		if ((nearT -= dt) <= 0) {
			nearT = .4; const N = c.isMobile ? 2 : 3, e = c.camera.matrixWorld.elements;
			const dd = q => (q.pos.x - e[12]) ** 2 + (q.pos.z - e[14]) ** 2;
			const got = inside ? [] : [...c.cars.filter(q => q !== pc && (q.driver || q.idling) && !q.V.light && !q.wrecked), ...others().filter(q => !q.V.light)].filter(q => dd(q) < 2500).sort((a, b) => dd(a) - dd(b)).slice(0, N);
			near = Array.from({ length: N }, (_, i) => near[i] && got.includes(near[i]) ? near[i] : null);
			for (const q of got) if (!near.includes(q)) near[near.indexOf(null)] = q;
			rider = inside ? null : [...c.cars.filter(q => q !== pc && q.driver), ...others()].filter(q => q.V.light && dd(q) < 900).sort((a, b) => dd(a) - dd(b))[0] || null;
			for (const q of near) if (q) q._occT = hidden(e, q.pos);
			const sc = c.siren?.(); sirenOcc = sc && !inside ? hidden(e, sc.pos) : 0;
			walkers = inside ? [] : [...c.npcs, ...(c.remotes?.() || [])].filter(n => !n.dead && !n.down && !n.car && !n.air && n.pos && n.model?.visible && dd(n) < 120).slice(0, c.isMobile ? 2 : 4);
			// fetch the voices of the people right next to you before they have to speak
			let k = 0; for (const n of c.npcs) if (!n.dead && dd(n) < 200 && k++ < 3) need(voiceOf(n, false));
			if (G.wanted) need('v-p1');
		}
		near.forEach((q, i) => {
			if (!q) return quiet('c' + i);
			const h = hear(q.pos, 5, 50), v = Math.abs(q.vf); let m = motor(q); const r = kindOf(q) === 'electric' ? 300 + v * 80 : (1000 + (v % 13) * 130 + v * 45) * (m.rev || 1); m = slow(m, r, 'c' + i);
			// coming closer sounds higher, driving away lower
			const e = c.camera.matrixWorld.elements, vx = q.vel?.x || 0, vz = q.vel?.y || 0, near_ = h.d > 1 ? (vx * (e[12] - q.pos.x) + vz * (e[14] - q.pos.z)) / h.d : 0;
			// behind a building: the sound comes round it, quieter and without its highs
			const oc = q._occ = (q._occ || 0) + ((q._occT || 0) - (q._occ || 0)) * Math.min(1, dt * 4), cut = Math.min(muffle(h.d), 1200 + v * 220);
			loop('c' + i, m.p, m.k, h.g * (.15 + Math.min(.27, v * .02)) * m.vol * (1 - oc * .45), clamp(r / m.rpm, m.lo, m.hi) * clamp(1 + near_ / 340, .85, 1.18), h.pan, cut + (Math.min(cut, 800) - cut) * oc);
		});
		if (rider) { const h = hear(rider.pos, 3, 30); small('rider', rider, h.g, h.pan, muffle(h.d)); } else quiet('rider');
		const hz = c.hosing?.(); if (hz && !inside) { const h = hear(hz.pos, 8, 90); loop('hose', 'rain', 'loop', h.g * .55, 1.55, h.pan, muffle(h.d * .7)); } else quiet('hose');
		const cop = c.siren?.(); if (cop && !inside) { const h = hear(cop.pos, 12, 260), oc = sirenOc += (sirenOcc - sirenOc) * Math.min(1, dt * 3), cut = muffle(h.d * .7); loop('siren', 'siren', 'wail', h.g * .5 * (1 - oc * .4), 1, h.pan, cut + (Math.min(cut, 1100) - cut) * oc); } else quiet('siren');
		// aircraft: your own (louder and higher with the throttle), or the police helicopter
		const R = !inside && G.ride, own = R && (R.D?.kind === 'heli' || R.D?.kind === 'plane') ? R : null, thr = clamp(own?.D.kind === 'heli' ? own.rpm || 0 : own?.thr || 0, 0, 1), boost = own?.kick || 0;
		// another player's aircraft
		const ra = inside ? null : (c.remotes?.() || []).find(q => q.air && hear(q.pos, 40, 700).g > .01);
		if (ra) { const h = hear(ra.pos, 40, 700), hel = !!ra.air.userData.rotor, pr = !!ra.air.userData.prop; loop('rair', hel ? 'car' : 'air', hel ? 'heli' : pr ? 'prop' : 'jet', h.g * .7, 1, h.pan, muffle(h.d * .4)); } else quiet('rair');
		const heli = !inside && !own && G.heli?.pos;
		if (heli) { const h = hear(heli, 22, 300); loop('heli', 'car', 'heli', h.g * .7, 1, h.pan, muffle(h.d * .6)); }
		else if (own?.D.kind === 'heli') loop('heli', 'car', 'heli', thr * .5, .55 + thr * .5, 0, 5000); else quiet('heli');
		const prop = own?.D.name === '경비행기';
		if (own?.D.kind === 'plane' && !prop) loop('jet', 'air', 'jet', .16 + thr * .26 + boost * .15, .7 + thr * .4 + boost * .2, 0, 2500 + thr * 8000 + boost * 4000); else quiet('jet');
		if (G.drone?.race) { const t = G.drone.thr || 0; loop('fpv', 'air', 'prop', .1 + t * .16, 1.7 + t * .9, 0, 9000); } else quiet('fpv');
		if (prop) loop('prop', 'air', 'prop', .22 + thr * .25, .65 + thr * .45 + boost * .1, 0, 6000); else quiet('prop');
		if (G.ride?.D?.kind === 'boat' && !inside) loop('boat', 'car', 'engine', .3, clamp(.45 + Math.abs(G.ride.v ?? G.ride.sp ?? 0) * .022, .45, 1.3), 0, 1600); else quiet('boat');
		// surroundings; air: how far a window of the car is down
		const wide = pc && !inside ? c.air?.(pc) || 0 : 0, rush = wide * clamp((Math.abs(pc?.vf || 0) - 6) / 34, 0, 1); if (rush > .02 || loops.gust) loop('gust', 'storm', 'wind', rush * .34, .9 + rush * .35, 0, 1500 + rush * 2600);
		const night = c.night?.() || 0, rain = c.rain() || 0, sea = inside || dead ? 0 : c.sea(c.camera.matrixWorld.elements[12], c.camera.matrixWorld.elements[14]), high = clamp(1 - c.camera.matrixWorld.elements[13] / 160, .1, 1);
		cityField(dt, (.5 - night * .2) * (1 - sea * .75) * (1 - green * .45) * high * (inside ? .35 : pc ? .45 + .4 * wide : 1), inside, pc, night, rain, sea, high);
		if (sea > .02 || loops.sea) loop('sea', 'sea', 'loop', sea * .4 * high, 1, 0, 9000);
		if (rain || loops.rain || loops.rainL) {
			// out in it: two copies of the recording, one in each ear, so the rain is all round you and not in the middle of your head.
			// Under a car's roof: the drumming right above you, nearer and brighter, and the street outside, dull. Indoors: a low drum on the roof.
			const rv = rain ? (rain > 1 ? .5 : .32) : 0, roof = box === 1;
			loop('rain', 'rain', 'loop', inside ? rv * .6 : roof ? rv * .7 : 0, inside ? .82 : 1.14, 0, inside ? 600 : 5200);
			const side = inside ? 0 : rv * (roof ? .3 : pc ? .45 : .74);
			loop('rainL', 'rain', 'loop', side, 1, -.72, roof ? 1300 + wide * 5000 : pc ? 1600 : 12000);
			loop('rainR', 'rain', 'loop', side, 1.003, .72, roof ? 1300 + wide * 5000 : pc ? 1600 : 12000);
		}
		// storms, tornado, earthquake
		const w = c.storm?.(), air = inside ? .35 : pc ? .55 : 1; if (w) { const cut = inside ? 500 : pc ? 1500 : 12000; if (w.wind > .02 || loops.wind) loop('wind', 'storm', 'wind', w.wind * air, .92 + w.rush * .25, 0, cut); if (w.howl > .02 || loops.howl) loop('howl', 'storm', 'howl', w.howl * air, 1, 0, cut); if (w.quake > .02 || loops.quake || w.rush > .3) loop('quake', 'storm', 'quake', Math.max(w.quake * 1.2, (w.rush - .3) * .8), 1, 0, 9000); }
		// parks and woods: birds by day, crickets by night
		const e = c.camera.matrixWorld.elements, park = !inside && !rain && !R && c.ground(e[12], e[14]) === 'grass'; green += ((park ? 1 : 0) - green) * Math.min(1, dt * .7);
		if (green > .02 || loops.birds || loops.crickets) { const k = green * high * (pc ? .3 + .5 * wide : 1); loop('birds', 'nature', 'birds', k * .5 * clamp(1 - night * 2, 0, 1), 1, 0, 14000); loop('crickets', 'nature', 'crickets', k * .45 * clamp(night * 2 - 1, 0, 1), 1, 0, 14000); }
		// footsteps
		if (p && !pc && !dead && !G.ride && !G.drone) {
			if (last) { const m = Math.hypot(p.pos.x - last.x, p.pos.z - last.z); if (m < 2 && p.onGround !== false && !p.swim) stepD += m; }
			last = last || {}; last.x = p.pos.x; last.z = p.pos.z;
			const run = (p.run || 0) > .5, len = run ? 1.25 : .78;
			if (stepD > len) { stepD = 0; step(p.pos, run ? .62 : .4, inside, true); }
			if (p.onGround && !p.swim && !last.g && last.air > .25) step(p.pos, .7, inside, true);
			last.air = p.onGround ? 0 : (last.air || 0) + dt; last.g = p.onGround;
		} else last = null;
		for (const n of walkers) {
			if (n.swim) continue; const run = n.run > .5, q = n._st || (n._st = { x: n.pos.x, z: n.pos.z, d: Math.random() * .7 }), m = Math.hypot(n.pos.x - q.x, n.pos.z - q.z); q.x = n.pos.x; q.z = n.pos.z;
			if (m < 1 && (q.d += m) > (run ? 1.2 : .74)) { q.d = 0; step(n.pos, run ? .55 : .32, false, false); }
		}
	}
	let walkers = [], rider = null, sirenOcc = 0, sirenOc = 0;
	const AMB = /^(city|crowd|rain|sea|wind)/; // ambience that goes on while a menu is open

	// is there a building between the listener and p? (a flat ray at ear height, so you hear over low walls and from roofs)
	const _o = { x: 0, y: 0, z: 0 }, _d = { x: 0, y: 0, z: 0 };
	function hidden(e, p) {
		if (!c.wall || !p) return 0;
		const dx = p.x - e[12], dz = p.z - e[14], d = Math.hypot(dx, dz); if (d < 5) return 0;
		_o.x = e[12]; _o.y = Math.max(1.3, e[13]); _o.z = e[14]; _d.x = dx / d; _d.y = 0; _d.z = dz / d;
		return c.wall(_o, _d, d) < d - 3 ? 1 : 0;
	}

	// ------------------------------------------------------------ the city round you
	// Four quarters in world directions (east, south, west, north). Each plays its own copy of the traffic recording and of
	// the crowd, as loud as the cars and people in that quarter, panned to where that quarter is from your ears, duller
	// behind you, duller where a wall stands right beside you. Plus the far city, the same from every side.
	const FD = [[1, 0], [0, 1], [-1, 0], [0, -1]];
	const F = { car: [0, 0, 0, 0], ppl: [0, 0, 0, 0], cd: [0, 0, 0, 0], pd: [0, 0, 0, 0], ray: [60, 60, 60, 60, 60, 60, 60, 60], t: 0, rt: 0 };
	function spread(W, D, ux, uz, w, d) {
		for (let k = 0; k < 4; k++) { const q = ux * FD[k][0] + uz * FD[k][1] + .25; if (q > 0) { const s = w * q * q; W[k] += s; D[k] += s * d; } }
	}
	function survey(e, inside) {
		const x = e[12], z = e[14];
		for (let k = 0; k < 4; k++) F.car[k] = F.ppl[k] = F.cd[k] = F.pd[k] = 0;
		if (inside) return;
		for (const q of c.cars) {
			if (!q.driver || q.wrecked || q.V.light || q === c.player()?.car || !q.pos) continue;
			const dx = q.pos.x - x, dz = q.pos.z - z, d = Math.hypot(dx, dz); if (d > 260 || d < 1) continue;
			spread(F.car, F.cd, dx / d, dz / d, (.3 + Math.min(1, Math.abs(q.vf || 0) / 14)) / (1 + d / 28), d);
		}
		for (const n of c.npcs) {
			if (n.dead || n.down || n.car || n.air || !n.pos) continue;
			const dx = n.pos.x - x, dz = n.pos.z - z, d = Math.hypot(dx, dz); if (d > 90 || d < .5) continue;
			spread(F.ppl, F.pd, dx / d, dz / d, 1 / (1 + d / 11), d);
		}
	}
	// how enclosed the street is: eight flat rays at ear height (every second)
	function walls(e) {
		if (!c.wall) return;
		_o.x = e[12]; _o.y = Math.max(1.6, e[13]); _o.z = e[14]; let sum = 0;
		for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; _d.x = Math.cos(a); _d.y = 0; _d.z = Math.sin(a); sum += F.ray[k] = Math.min(60, c.wall(_o, _d, 60)); }
		open += (clamp(sum / 8 / 60 + Math.max(0, e[13] - 25) / 60, 0, 1) - open) * .5;
	}
	function cityField(dt, base, inside, pc, night, rain, sea, high) {
		const e = c.camera.matrixWorld.elements;
		if ((F.t -= dt) <= 0) { F.t = .5; survey(e, inside); }
		if ((F.rt -= dt) <= 0) { F.rt = 1; if (!inside) walls(e); else open = 1; }
		let rx = e[0], rz = e[2], fx = -e[8], fz = -e[10]; const rl = Math.hypot(rx, rz) || 1, fl = Math.hypot(fx, fz) || 1; rx /= rl; rz /= rl; fx /= fl; fz /= fl;
		const cars = F.car[0] + F.car[1] + F.car[2] + F.car[3], far = .35 + night * .1; // far: the rest of the city, from all round
		const total = base * clamp(.62 + cars * .14, .62, 1.12);
		const ppl = F.ppl[0] + F.ppl[1] + F.ppl[2] + F.ppl[3];
		const crowd = inside || dead() ? 0 : clamp(ppl / 3.2, 0, 1.15) * .4 * (1 - night * .55) * (rain ? .45 : 1) * (1 - sea * .6) * high * (pc && box === 1 ? .32 : pc ? .7 : 1);
		for (let k = 0; k < 4; k++) {
			const pan = clamp(FD[k][0] * rx + FD[k][1] * rz, -1, 1) * .85, back = FD[k][0] * fx + FD[k][1] * fz < -.4, wall = F.ray[k * 2] < 10;
			const md = F.car[k] > .01 ? F.cd[k] / F.car[k] : 140;
			let cut = inside ? 500 : pc && box === 1 ? 2500 : Math.min(9000, muffle(md * .55)); if (back) cut *= .62; if (wall && !inside) cut = Math.min(cut, 1500);
			loop('city' + k, 'city', 'loop', total * Math.sqrt((F.car[k] + far) / (cars + far * 4)) * (wall && !inside ? .7 : 1), 1, inside ? pan * .3 : pan, cut);
			const pd = F.ppl[k] > .01 ? F.pd[k] / F.ppl[k] : 40;
			let pc_ = pc && box === 1 ? 1300 : Math.min(7000, muffle(pd * .9)); if (back) pc_ *= .7; if (wall) pc_ = Math.min(pc_, 1600);
			loop('crowd' + k, 'crowd', 'loop', ppl > .01 ? crowd * Math.sqrt(F.ppl[k] / ppl) : 0, 1, pan * 1.05, pc_);
		}
	}
	const dead = () => { const p = c.player(); return !p || p.dead; };
	// e-scooter motor, or a bicycle wheel: the freewheel ticks when nobody pedals
	function small(id, q, g, pan, cut) {
		const v = Math.abs(q.vf), kick = q.V.light === 'kick', L = loops[id]; if (L && L.kick !== kick) { quiet(id); if (L.g.gain.value > .02) return; try { L.src.stop(); } catch { } L.g.disconnect(); delete loops[id]; }
		loop(id, 'micro', kick ? 'kick' : 'wheel', v < .3 ? 0 : g * (kick ? .1 + Math.min(.22, v * .018) + (q.throttle > 0 ? .06 : 0) : q.throttle > 0 ? .07 : .3), kick ? .55 + v * .075 : clamp(.35 + v * .1, .4, 1.7), pan, cut); if (loops[id]) loops[id].kick = kick;
	}
	const bell = (pos = null) => ok(play('micro', 'bell', { vol: .7, pos, ref: 6, max: 60, vary: pos ? .16 : .02 }));
	function step(pos, vol, inside, own) {
		const k = inside ? 'wood' : c.ground(pos.x, pos.z), wet = k === 'hard' && c.rain() > 0;
		play('steps', wet && Math.random() < .5 || !inside && offshore(pos.x, pos.z, pos.y) > 1.8 ? 'water' : k, { vol, vary: .16, ...(own ? {} : { pos, ref: 2.5, max: 16 }) });
	}

	// ------------------------------------------------------------ car radio: real tracks, streamed
	const tune = { st: -1, i: 0, on: false };
	function radio() {
		const p = c.player(), on = tune.st >= 0 && p?.car && !p.dead && ctx.state === 'running' && !document.hidden && (S.volMusic ?? 1) > 0;
		if (!musicEl) return;
		if (gigging(on)) return;
		if (!on) { if (tune.on) { tune.on = false; musicEl.pause(); } return; }
		if (tune.on) return;
		tune.on = true;
		const T = STATIONS[tune.st].tracks, url = assetUrl(BASE + 'r-' + T[tune.i % T.length] + '.mp3');
		if (!musicEl.src.endsWith(url)) musicEl.src = url;
		musicEl.play()?.catch?.(() => { });
	}
	// ------------------------------------------------------------ the concert hall (concert.js): the same element plays the song of the show, at the place where the show is
	let show = null, shown = false; // { file, at: seconds into the song, vol, cut: how dull, wet }
	function gig(q, crowd = 0) { show = q; loop('gig', 'crowd', 'loop', crowd, 1.12, 0, 9000); }
	function gigging(radioOn) {
		const on = show && !radioOn && ctx.state === 'running' && !document.hidden && (S.volMusic ?? 1) > 0;
		if (!on) { if (shown) { shown = false; musicEl.pause(); elG?.gain.setValueAtTime(1, ctx.currentTime); elF?.frequency.setValueAtTime(20000, ctx.currentTime); hallIn?.gain.setValueAtTime(0, ctx.currentTime); } return false; }
		tune.on = false; const url = assetUrl(BASE + show.file + '.mp3'), t = ctx.currentTime; if (!musicEl.src.endsWith(url)) { musicEl.src = url; shown = false; } if (!shown) { shown = true; elG?.gain.setValueAtTime(0, t); musicEl.play()?.catch?.(() => { shown = false; }); }
		if (musicEl.readyState > 0 && !musicEl.seeking && Math.abs(musicEl.currentTime - show.at) > .4 && show.at < (musicEl.duration || 1e9) - .5 && t > (gigging.next || 0)) { gigging.next = t + 2; musicEl.currentTime = show.at + .05; } // one try every two seconds: a slow connection needs time
		if (!hallIn && !lowQ() && elG && ctx.createConvolver) { const sr = ctx.sampleRate, n = Math.floor(sr * 2.4), b = ctx.createBuffer(2, n, sr), v = ctx.createConvolver(); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = Math.floor(sr * .035); i < n; i++) { lp += (Math.random() * 2 - 1 - lp) * .35; d[i] = lp * Math.exp(-i / sr / .55); } } v.buffer = b; hallIn = ctx.createGain(); hallIn.gain.value = 0; elG.connect(hallIn); hallIn.connect(v); v.connect(music); }
		elG?.gain.setTargetAtTime(show.vol * 1.25, t, .15); elF?.frequency.setTargetAtTime(show.cut, t, .15); hallIn?.gain.setTargetAtTime(show.cut > 3000 ? .3 : 0, t, .3); return true;
	}
	// thousands of people cheering: many voices that slide up and down, and the rush of all the others. Made once
	let cheerB = null; function roar(vol = 1, len = 1) {
		if (!ctx || ctx.state !== 'running' || vol < .02) return; if (!cheerB) { const sr = 16000, n = sr * 4; cheerB = ctx.createBuffer(2, n, sr); for (let ch = 0; ch < 2; ch++) { const d = cheerB.getChannelData(ch); let a = 0, b = 0; for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a += (w - a) * .42; b += (a - b) * .12; d[i] = (a - b) * .5; } for (let k = 0; k < 13; k++) { const f0 = 330 + Math.random() * 420, at = Math.random() * 1.4, l = 1 + Math.random() * 1.6, g = .02 + Math.random() * .035, vib = 4 + Math.random() * 3; let ph = 0; for (let i = Math.floor(at * sr), e = Math.min(n, i + l * sr | 0), s = i; i < e; i++) { const t = (i - s) / (e - s), f = f0 * (1 + .55 * Math.sin(t * Math.PI) + .015 * Math.sin(i / sr * vib * 6.28)); ph += f / sr * 6.2832; d[i] += (Math.sin(ph) + .5 * Math.sin(ph * 2) + .22 * Math.sin(ph * 3)) * g * Math.sin(t * Math.PI); } } } }
		const s = ctx.createBufferSource(), g = ctx.createGain(), t = ctx.currentTime, v = .5 * vol; s.buffer = cheerB; s.playbackRate.value = .95 + Math.random() * .1; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .35); g.gain.setValueAtTime(v, t + 1.4 * len); g.gain.linearRampToValueAtTime(0, t + 3.7 * len); s.connect(g); g.connect(bus); if (hallIn) { const w = ctx.createGain(); w.gain.value = .25; g.connect(w); w.connect(hallIn); } s.start(t); s.stop(t + 3.9);
	}
	function radioNext() {
		tune.st = tune.st + 1 >= STATIONS.length ? -1 : tune.st + 1; tune.on = false; musicEl?.pause();
		if (tune.st >= 0) tune.i = (Math.random() * STATIONS[tune.st].tracks.length) | 0;
		return tune.st < 0 ? null : STATIONS[tune.st].name;
	}
	const flying = () => { const k = c.game.ride?.D?.kind; return k === 'heli' ? !!packs.get('car')?.buf : k === 'plane' && !!packs.get('air')?.buf; }; // the recording covers this aircraft
	const station = () => tune.st < 0 ? '' : STATIONS[tune.st].name;
	const info = () => ({ state: ctx?.state, packs: [...packs].map(([n, p]) => n + (p.buf ? '' : '…')), loops: Object.keys(loops), live: live.size, radio: tune.st < 0 ? null : musicEl?.src.split('/').pop(), radioTime: musicEl?.currentTime, gear, rpm });

	const crank = c => kindOf(c) === 'electric' ? !!play('car', 'gear', { vol: .12 }) || true : !!play('car', 'start', { vol: .5 }); // the starter on its own (carctl.js)
	return { crank, lane: () => ctx?.state === 'running' ? ctx : null, gig, roar, rpm: () => rpm, gear: () => gear, init, update, volume, pop: (pos, k = 1) => play('supers', 'pop', { vol: .5 * k, pos, ref: 8, max: 120, vary: .12 }), shot, reload, gun, dry, thud, crash, boom, thunder, alarm, at, horn, bell, door, swing, foley, voice, radioNext, station, flying, info, need, has: n => !!packs.get(n)?.buf };
}
