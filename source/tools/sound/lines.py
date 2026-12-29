# Speaks the phrases of lines.mjs with Supertonic 3 (Supertone, OpenRAIL-M; runs on this computer) and packs them.
# One MP3 per phrase, all in one file, so that the game can decode just the phrase it needs: src/lines.json says [first byte, bytes].
#   python3 lines.py speak <model dir> <lines.json> <work dir> <part> <parts>   (parts can run side by side)
#   python3 lines.py pack <lines.json> <work dir>                               (writes assets/sound/n.bin and src/lines.json)
# Needs supertonic, numpy, soundfile, lameenc.
import hashlib, json, os, sys
import numpy as np, soundfile as sf

VOICE, SPEED, STEPS = 'F1', 1.1, 12
HERE = os.path.dirname(os.path.abspath(__file__))
name = lambda said: hashlib.sha1(said.encode()).hexdigest()[:16] + '.wav'


def tidy(x, sr):  # cut the silence off both ends, bring to an even loudness
    n = int(sr * .01); e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); on = np.where(e > max(.006, e.max() * .025))[0]
    x = x[max(0, on[0] - int(sr * .02)):on[-1] + int(sr * .07)].copy()
    loud = np.sqrt(np.mean(x[np.abs(x) > .01] ** 2)); x *= .13 / loud; x = np.tanh(x * 1.0 / .95) * .95
    a, b = int(sr * .008), int(sr * .04); x[:a] *= np.linspace(0, 1, a); x[-b:] *= np.linspace(1, 0, b)
    return x


def speak(model, lines, work, part, parts):
    from supertonic import TTS
    t = TTS(model='supertonic-3', model_dir=model, auto_download=False, intra_op_num_threads=2); st = t.get_voice_style(VOICE); os.makedirs(work, exist_ok=True)
    for said in sorted(set(json.load(open(lines)).values()))[int(part)::int(parts)]:
        f = os.path.join(work, name(said))
        if os.path.exists(f): continue
        w, _ = t.synthesize(said, voice_style=st, lang='ko', total_steps=STEPS, speed=SPEED)
        sf.write(f, tidy(w.squeeze(), t.sample_rate), t.sample_rate)


def pack(lines, work):
    import lameenc
    L = json.load(open(lines)); blob, idx, at, odd = b'', {}, {}, []
    for key, said in L.items():
        if said not in at:
            x, sr = sf.read(os.path.join(work, name(said))); e = lameenc.Encoder(); e.set_bit_rate(56); e.set_in_sample_rate(sr); e.set_out_sample_rate(32000); e.set_channels(1); e.set_quality(2); e.silence()
            m = bytes(e.encode((x * 32767).astype('<i2').tobytes()) + e.flush()); at[said] = [len(blob), len(m)]; blob += m
            k = len([c for c in said if '가' <= c <= '힣']); r = len(x) / sr / (k + 1); odd.append((r, said, len(x) / sr))
        idx[key] = at[said]
    open(os.path.join(HERE, '../../../assets/sound/n.bin'), 'wb').write(blob)
    json.dump(idx, open(os.path.join(HERE, '../../src/lines.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
    odd.sort(); print(len(idx), 'phrases', len(blob), 'bytes', round(sum(o[2] for o in odd)), 's'); print('fastest', odd[:8]); print('slowest', odd[-12:])


if sys.argv[1] == 'speak': speak(*sys.argv[2:])
else: pack(*sys.argv[2:])
