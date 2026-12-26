"""The engines of our own supercars, made from nothing: every cylinder fires a pulse at its own moment of the crank's two
turns, the pulses run through the pipes of their bank and are heard at the tailpipe together with the intake and the valve gear.
A whole number of engine cycles in a circle, so the loop has no seam.   python3 tools/sound/engines.py   (numpy, ffmpeg)
Writes assets/sound/supers.mp3 and its entry in src/sounds.json."""
import json, os, subprocess, sys, numpy as np
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); SR = 44100; rng = np.random.default_rng(7)

def spectrum(n): return np.fft.rfftfreq(n, 1 / SR)
def peak(f, f0, q, g): return g / (1 + (q * (f / f0 - f0 / np.maximum(f, 1e-3))) ** 2)
def pipe(f, L, r, c=520.):                                                        # a tube open at one end: echoes of alternating sign, duller each time
    d = 2 * L / c; loss = r * np.exp(-f / 5200.); return 1 / (1 + loss * np.exp(-2j * np.pi * f * d))

def engine(rpm, fire, secs, pipes, body, tilt, rough=.05, uneven=.05, noise=.10, whine=(), width=.32, intake=(0, 0, 1), bands=None):
    """fire: [(crank angle 0..720, bank)]; pipes: [(metres, reflection)] per bank; body: resonances (Hz, q, gain); bands: how the loudness is spread from low to high (dB), like in a recording made behind such a car"""
    cyc = 120. / rpm; k = round(secs / cyc); n = round(k * cyc * SR); f = spectrum(n); t = np.arange(n) / SR; T = n / SR; k_ = k / T
    out = np.zeros(len(f), complex); trims = 1 + uneven * rng.normal(size=len(fire)) * 2.5
    for b, (L, r) in enumerate(pipes):
        x = np.zeros(n)
        for c in range(k):
            for i, (a, bank) in enumerate(fire):
                if bank != b: continue
                p = ((c + a / 720) / k * n + rng.normal() * rough * SR * cyc / len(fire) * .20) % n; A = trims[i] * (1 + rough * rng.normal()); j = int(p); fr = p - j; x[j % n] += A * (1 - fr); x[(j + 1) % n] += A * fr
        X = np.fft.rfft(x); w = width * cyc / len(fire); pulse = 1 / (1 + (2 * np.pi * f * w * .35) ** 2) ** .75 * np.exp(-(f * w * .55) ** 2 * .35)                          # the pressure wave of one cylinder
        hiss = np.fft.rfft(rng.normal(size=n) * (.35 + np.abs(np.fft.irfft(X * np.exp(-(f * w) ** 2 * .6), n)))) / np.sqrt(n) * noise * np.sqrt(len(fire) * k) * 1.0
        H = pipe(f, L, r); out += (X * pulse + hiss * peak(f, 2600, .5, 1)) * H
    if intake[0]: x = np.zeros(n); [x.__setitem__(int((c + a / 720) / k * n + .15 * cyc / len(fire) * SR) % n, 1.) for c in range(k) for a, _ in fire]; X = np.fft.rfft(x); out += X * intake[0] * (peak(f, intake[1], intake[2], 1) + .5 * peak(f, intake[1] * 2.1, intake[2] * 1.4, 1)) * np.exp(1j * 1.1)
    out *= sum(peak(f, *b) for b in body) + .25; out *= (np.maximum(f, 30) / 300) ** tilt * (f / (f + 28)) ** 3 / (1 + (f / 11500) ** 6)
    y = np.fft.irfft(out, n); y /= np.sqrt((y ** 2).mean()) + 1e-9
    edge = [0, 120, 300, 700, 1500, 3500, 9000, 20000]; mid = np.log([75, 190, 460, 1020, 2300, 5600, 13000]); eq = np.zeros(7)
    for _ in range(5):                                                            # drive it into the steel, then set the balance
        z = np.fft.irfft(np.fft.rfft(y) * 10 ** (np.interp(np.log(np.maximum(f, 20)), mid, eq) / 20), n); z /= np.sqrt((z ** 2).mean()); z = np.tanh(z * .8 + .18) - np.tanh(.18); P = np.abs(np.fft.rfft(z)) ** 2
        eq += .8 * (np.array(bands) - np.array([10 * np.log10(P[(f >= a) & (f < b)].sum() / P.sum() + 1e-9) for a, b in zip(edge, edge[1:])]))
    y = z / np.sqrt((z ** 2).mean())
    for order, amp, wob in whine: fr = round(order * rpm / 60 * T) / T; y += amp * np.sin(2 * np.pi * fr * t + wob * np.sin(2 * np.pi * round(5 * T) / T * t)) + amp * .4 * np.sin(4 * np.pi * fr * t)
    y -= y.mean(); return y / np.sqrt((y ** 2).mean()) * .16

even = lambda n, banks: [(720 / n * i, banks[i % len(banks)]) for i in range(n)]
V = {
    # deep and uneven: a cross-plane V8, whose left and right pipes never fire in turn
    'v8': dict(rpm=3000, bands=(-9, -4, -5, -9, -13, -19, -29), fire=[(90 * i, b) for i, b in enumerate((0, 1, 0, 0, 1, 0, 1, 1))], secs=3.2, pipes=[(1.55, .55), (1.62, .55)], body=[(95, .9, 1.7), (190, 1.0, 1.4), (420, 1.0, .8), (1300, .8, .35)], tilt=.02, rough=.09, uneven=.07, noise=.10, width=.42),
    # light and bright: a flat-plane V8 with eight open trumpets
    'v8r': dict(rpm=6000, bands=(-19, -11, -6, -5, -7, -12, -23), fire=even(8, (0, 1)), secs=2.4, pipes=[(.62, .62), (.64, .62)], body=[(400, 1.0, 1.2), (820, 1.1, 1.5), (1650, 1.0, 1.2), (3300, 1.0, .6)], tilt=.30, rough=.05, uneven=.09, noise=.07, width=.30, intake=(.10, 620, 2.2)),
    # twelve even pulses that run together into one note
    'v12': dict(rpm=5600, bands=(-21, -11, -5, -4.5, -8, -14, -26), fire=even(12, (0, 1)), secs=2.6, pipes=[(.78, .58), (.80, .58)], body=[(280, .9, 1.0), (560, 1.2, 1.7), (1120, 1.1, 1.5), (2300, 1.0, .8), (4200, 1.0, .3)], tilt=.26, rough=.045, uneven=.07, noise=.06, width=.34, intake=(.05, 760, 2.0)),
    # hard and hoarse, with the turbo whistling over it
    'v6t': dict(rpm=5400, bands=(-14, -7, -4.5, -7, -10, -15, -25), fire=[(0, 0), (90, 1), (240, 0), (330, 1), (480, 0), (570, 1)], secs=2.6, pipes=[(1.05, .45), (1.05, .45)], body=[(220, .9, 1.5), (520, 1.1, 1.3), (980, 1.0, .9), (2400, .9, .5)], tilt=.12, rough=.08, uneven=.06, noise=.17, width=.36, whine=((27.3, .035, .5), (41.7, .014, .8))),
    # sixteen cylinders and four turbos: too many pulses to count, a deep wall of sound with a slow beat between the two halves
    'x16': dict(rpm=4200, bands=(-10, -4.5, -4.5, -7.5, -11, -17, -27), fire=even(16, (0, 1, 1, 0)), secs=2.8, pipes=[(1.35, .52), (1.44, .52)], body=[(130, .9, 1.8), (280, 1.0, 1.5), (560, 1.1, 1.2), (1150, .9, .7), (2600, .9, .3)], tilt=.08, rough=.08, uneven=.10, noise=.13, width=.40, whine=((19.6, .030, .4), (20.1, .020, .7), (33.4, .010, .9))),
}
def crackle():                                                                    # unburnt fuel going off in the hot pipe
    n = int(.62 * SR); y = np.zeros(n); t0 = .012; m = rng.integers(3, 6)
    for i in range(m):
        j = int(t0 * SR); L = min(n - j, int(.16 * SR)); t = np.arange(L) / SR; e = np.exp(-t / rng.uniform(.012, .024)); A = rng.uniform(.5, 1) * (1 if i else 1.1); h = np.fft.irfft(np.fft.rfft(rng.normal(size=L)) * sum(peak(spectrum(L), *b) for b in ((rng.uniform(140, 220), 1.2, 2.2), (rng.uniform(600, 950), 1.0, 1.2), (2600, .8, .5))), L)
        y[j:j + L] += A * e * (h / np.abs(h).max() + .7 * np.sin(2 * np.pi * rng.uniform(85, 125) * t)); t0 += rng.uniform(.045, .13)
    y *= np.minimum(1, (n - np.arange(n)) / (.05 * SR)); return np.tanh(y * 1.4) * .62

if __name__ == '__main__':
    gap = np.zeros(int(.09 * SR)); out = [np.zeros(int(.08 * SR))]; idx = {}; at = lambda: sum(map(len, out)) / SR
    for name, q in V.items():
        y = engine(**q); L = len(y); lead = int(.25 * SR); z = np.concatenate([y[-lead:], y, y[:lead]]); idx[name] = [[round(at(), 4), round(len(z) / SR, 4), .25, round(L / SR, 5)]]; out += [z, gap]
    for name, q in V.items():                                                     # and the same engines idling: slow, soft and a little uneven
        q = {**q, 'rpm': 1300, 'secs': 1.85, 'rough': .14, 'uneven': q['uneven'] * 1.6, 'width': .16, 'whine': (), 'bands': (-8, -4, -6, -9, -14, -20, -30) if name in ('v8', 'v6t', 'x16') else (-13, -6, -5, -7, -11, -17, -27)}
        y = engine(**q); L = len(y); lead = int(.25 * SR); z = np.concatenate([y[-lead:], y, y[:lead]]) * .8; idx[name + 'i'] = [[round(at(), 4), round(len(z) / SR, 4), .25, round(L / SR, 5)]]; out += [z, gap]
    idx['pop'] = []
    for _ in range(4): y = crackle(); idx['pop'].append([round(at(), 4), round(len(y) / SR, 4)]); out += [y, gap]
    pcm = (np.clip(np.concatenate(out), -1, 1) * 32767).astype('<i2').tobytes(); to = os.path.join(ROOT, '../assets/sound/supers.mp3')
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', to], input=pcm, check=True)
    p = os.path.join(ROOT, 'src/sounds.json'); s = open(p).read().rstrip(); J = json.loads(s); J['supers'] = idx; print(idx, os.path.getsize(to) // 1024, 'KB'); json.dump(J, open(p, 'w'), separators=(',', ':'), ensure_ascii=False)
