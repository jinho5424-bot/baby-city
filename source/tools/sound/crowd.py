# Builds assets/sound/crowd.mp3: the murmur of people on a busy street, a seamless loop of 30 s (sounds.json: [0, 31, .25, 30]).
# Made only from the game's own voice packs (assets/sound/v-*.mp3): many short lines, most of them played backwards
# and slowed, all overlapping, pitched apart, low-passed by distance and put in a little street reverb, so that no
# word can be made out. Run: python3 source/tools/sound/crowd.py  (needs ffmpeg and numpy)
import json, os, subprocess, sys
import numpy as np

ROOT = os.path.join(os.path.dirname(__file__), '..', '..', '..')
SND = os.path.join(ROOT, 'assets', 'sound')
CLIPS = json.load(open(os.path.join(ROOT, 'source', 'src', 'sounds.json')))
SR = 32000
LEN = 30.0  # seconds of loop
TALKERS = 16  # people talking at once, on average
rng = np.random.default_rng(7)


def load(name):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', os.path.join(SND, name + '.mp3'), '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32)


def resample(x, r):  # r > 1 = higher and shorter
    n = int(len(x) / r)
    return np.interp(np.arange(n) * r, np.arange(len(x)), x).astype(np.float32)


def onepole(x, fc, high=False):
    a = np.exp(-2 * np.pi * fc / SR)
    y = np.empty_like(x); s = 0.0
    for i in range(len(x)):
        s = (1 - a) * x[i] + a * s
        y[i] = s
    return x - y if high else y


snips = []
for v in [k for k in CLIPS if k.startswith('v-')]:
    buf = load(v)
    for kind, lst in CLIPS[v].items():
        for q in lst:
            a, n = int(q[0] * SR), int(q[1] * SR)
            s = buf[a:a + n].copy()
            if len(s) > SR * .3:
                snips.append((s, v[2] == 'f'))
print(len(snips), 'snippets', file=sys.stderr)

N = int(LEN * SR)
out = np.zeros(N + SR * 4, dtype=np.float32)
t = 0.0
while t < LEN:
    s, f = snips[rng.integers(len(snips))]
    s = s[::-1] if rng.random() < .75 else s  # backwards: sounds like talk, says nothing
    s = resample(s, rng.uniform(.82, 1.08) * (1.04 if f else .97))
    g = rng.uniform(.25, 1) ** 1.6 * (1 if rng.random() < .85 else 1.8)  # most far, a few closer
    fade = np.minimum(1, np.minimum(np.arange(len(s)), np.arange(len(s))[::-1]) / (SR * .04))
    a = int(t * SR)
    out[a:a + len(s)] += s * g * fade
    t += rng.exponential(LEN / (TALKERS * LEN / 1.1))  # about TALKERS lines overlap at any time
# wrap the tail round so that the loop has no seam
tail = out[N:]
out = out[:N]; out[:len(tail)] += tail
# distance: less highs and lows, then a short street reverb (exponential noise tail, 0.9 s)
out = onepole(out, 2600)
out = onepole(out, 170, high=True)
ir_n = int(.9 * SR)
ir = rng.standard_normal(ir_n).astype(np.float32) * np.exp(-np.arange(ir_n) / (SR * .16)).astype(np.float32)
ir = onepole(ir, 3000); ir /= np.sqrt((ir ** 2).sum())
L = 1 << int(np.ceil(np.log2(N + ir_n)))
wet = np.fft.irfft(np.fft.rfft(out, L) * np.fft.rfft(ir, L), L)[:N + ir_n]
wet[:ir_n] += wet[N:N + ir_n]  # circular, again for the loop
mix = out * .75 + wet[:N].astype(np.float32) * .45
# keep the level steady: slow gain riding so that a burst of lines does not jump out
env = np.sqrt(np.convolve(mix ** 2, np.ones(SR // 2) / (SR // 2), mode='same')) + 1e-4
mix = mix / env ** .6
mix = mix / np.abs(mix).max() * .7
mix = np.concatenate([mix, mix[:SR]])  # one second more, so that the loop can start past the encoder's delay
dst = os.path.join(SND, 'crowd.mp3')
p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-b:a', '48k', dst], input=mix.astype(np.float32).tobytes(), check=True)
print('wrote', dst, LEN, 's', file=sys.stderr)
