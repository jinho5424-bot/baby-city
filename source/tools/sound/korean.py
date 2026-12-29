"""Everything people say, in Korean: writes assets/sound/v-*.mp3 and their entries in src/sounds.json.
Synthetic speech made with Supertonic 3 (Supertone, OpenRAIL-M), nobody's recorded voice. Needs: pip install supertonic lameenc
  python3 korean.py say <model folder> <work folder> m1 m2 …   speaks the lines of those voices (run several at once)
  python3 korean.py pack <work folder>                          cuts, evens out, packs all voices
No slurs against groups of people: only plain swearing."""
import json, pathlib, sys, zlib
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parents[3]; SR = 44100; OUT = 24000
# voice: (style, second style mixed in, share of it, speed, pitch)
V = {'m1': ('M1', None, 0, 1.2, 1), 'm2': ('M2', None, 0, 1.2, 1), 'm3': ('M3', None, 0, 1.25, 1), 'm4': ('M4', None, 0, 1.2, 1), 'm5': ('M5', None, 0, 1.25, 1), 'm6': ('M1', 'M4', .5, 1.3, .95), 'm7': ('M2', 'M5', .5, 1.2, 1.05), 'm8': ('M3', 'M1', .5, 1.15, .93),
     'f1': ('F1', None, 0, 1.2, 1), 'f2': ('F2', None, 0, 1.2, 1), 'f3': ('F3', None, 0, 1.25, 1), 'f4': ('F4', None, 0, 1.2, 1), 'f5': ('F5', None, 0, 1.25, 1), 'f6': ('F2', 'F4', .5, 1.3, 1.04),
     'p1': ('M3', 'M5', .4, 1.25, .95), 'p2': ('M2', 'M1', .4, 1.25, .97), 'p3': ('M4', 'M3', .5, 1.3, .98)}
POOL = {
    'swear': (9, ['아, 씨발!', '야, 이 개새끼야!', '미친 새끼 아냐?!', '아, 존나 아파!', '이런 씨발 새끼가!', '뒤질래, 진짜?!', '꺼져, 이 새끼야!', '지랄하고 있네!', '아, 좆같네, 진짜!', '눈깔을 어디다 두고 다녀!', '야, 씨발, 미쳤냐?!', '너 이 새끼, 죽을래?!', '아이, 씨, 뭐야!', '염병하네, 진짜!', '뭐 이런 미친놈이 다 있어!', '엿이나 먹어, 개새끼야!']),
    'driver': (4, ['야, 운전 똑바로 해!', '비켜, 이 새끼야!', '면허 어디서 땄냐, 씨발!', '아, 빵빵거리지 마, 미친놈아!', '야, 차 좀 빼라고!', '아, 저 미친 새끼 진짜!']),
    'taunt': (3, ['넌 이제 뒤졌어!', '이리 와, 이 새끼야!', '사람 잘못 건드렸어!', '여기가 어디라고 와, 씨발!', '오늘 네 제삿날이다!']),
    'surrender': (3, ['쏘지 마세요, 제발!', '살려 주세요!', '알았어, 알았어, 항복!', '시키는 대로 할게요!']),
    'call': (2, ['여보세요, 경찰이죠? 여기 총 쏴요!', '빨리 좀 와 주세요! 사람 죽어요!', '신고요! 여기 미친놈이 있어요!']),
    'money': (3, ['돈이다, 돈!', '우와, 대박!', '비켜, 내 거야!', '씨발, 이게 웬 떡이야!', '감사합니다, 형님!']),
}
COP = {
    'cop_stop': (4, ['경찰이다! 꼼짝 마!', '무기 버려! 당장!', '바닥에 엎드려, 새끼야!', '손 들어! 움직이면 쏜다!']),
    'cop_cover': (3, ['엄호해!', '이동한다!', '지원 불러, 빨리!']),
    'cop_lost': (3, ['놓쳤다!', '용의자 사라졌다. 계속 찾아!', '아, 씨발, 어디 갔어!']),
    'swear': (9, ['아, 씨발!', '야, 이 개새끼야!', '너 이 새끼, 거기 안 서?!', '이런 미친 새끼가!', '넌 뒤졌어, 새끼야!', '아, 좆같네, 진짜!', '경찰이 우습냐, 씨발?!', '야, 너 이리 와, 이 새끼야!', '아, 저 또라이 새끼!']),
}
def lines(v): # each voice has its own choice out of the pool
    for kind, (n, L) in (COP if v[0] == 'p' else POOL).items():
        r = np.random.default_rng(zlib.crc32((v + kind).encode())); yield kind, [L[i] for i in sorted(r.permutation(len(L))[:n])]

def say(model, work, voices):
    from supertonic import TTS
    from supertonic.core import Style
    T = TTS(model_dir=model, auto_download=False, intra_op_num_threads=2, inter_op_num_threads=1); work = pathlib.Path(work); work.mkdir(exist_ok=True)
    for v in voices:
        a, b, k, speed, _ = V[v]; s = T.get_voice_style(a)
        if b: o = T.get_voice_style(b); s = Style(s.ttl * (1 - k) + o.ttl * k, s.dp * (1 - k) + o.dp * k)
        out = {}; np.random.seed(zlib.crc32(v.encode()))
        for kind, L in lines(v):
            for i, t in enumerate(L): out[f'{kind}|{i}|{t}'] = np.asarray(T.synthesize(t, voice_style=s, lang='ko', total_steps=12, speed=speed)[0]).ravel().astype('f4')
        np.savez(work / f'{v}.npz', **out); print(v, len(out), flush=True)

def clean(x, pitch):
    n = 441; e = np.sqrt(np.convolve(x ** 2, np.ones(n) / n, 'same')); on = np.where(e > e.max() * .03)[0]; x = x[max(0, on[0] - 300):on[-1] + 2600].copy()
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); X *= (f / (f + 90)) ** 2 * (1 + .5 * np.exp(-((np.log2(np.maximum(f, 1) / 2600)) ** 2))); X[f > OUT * .47] = 0  # shouted: less chest, more edge
    x = np.fft.irfft(X, len(x)); x /= abs(x).max(); x = np.tanh(x * 2.2); m = int(len(x) / pitch * OUT / SR); x = np.interp(np.arange(m) * pitch * SR / OUT, np.arange(len(x)), x)
    x[:40] *= np.linspace(0, 1, 40); x[-900:] *= np.linspace(1, 0, 900) ** 2; return x * min(.92 / abs(x).max(), .2 / np.sqrt((x ** 2).mean()))

def pack(work):
    import lameenc
    p = ROOT / 'source/src/sounds.json'; raw = p.read_text(); J = json.loads(raw)
    for v in V:
        z = np.load(pathlib.Path(work) / f'{v}.npz'); y = [np.zeros(int(.08 * OUT))]; t = .08; idx = {}
        for key in z.files:
            kind, _, words = key.split('|'); q = clean(z[key].astype('f8'), V[v][4]); d = len(q) / OUT; idx.setdefault(kind, []).append([round(t, 4), round(d, 4), words]); y += [q, np.zeros(int(.08 * OUT))]; t = sum(map(len, y)) / OUT
        e = lameenc.Encoder(); e.set_bit_rate(48); e.set_in_sample_rate(OUT); e.set_channels(1); e.set_quality(2); e.silence()
        (ROOT / f'assets/sound/v-{v}.mp3').write_bytes(bytes(e.encode((np.concatenate(y) * 32767).astype('<i2').tobytes()) + e.flush())); J['v-' + v] = idx
        L = [c[1] for k in idx.values() for c in k]; print(v, len(L), 'lines', round(t, 1), 's, shortest', min(L), 'longest', max(L))
    for k in [k for k in J['human'] if k.startswith('swear_')]: del J['human'][k]  # the English ones
    p.write_text(json.dumps(J, separators=(',', ':'), ensure_ascii=False) + ('\n' if raw.endswith('\n') else ''))

if __name__ == '__main__': say(sys.argv[2], sys.argv[3], sys.argv[4:]) if sys.argv[1] == 'say' else pack(sys.argv[2])
