# Women's cries in assets/sound/human.mp3 (hurt_f, death_f): cuts the short, sharp ones out of the recordings
# listed in assets/CREDITS.md and puts them where the old ones were, so every other clip keeps its time.
# usage: python3 women.py <folder with 218190.mp3 855460.mp3 615023.mp3 826718.mp3 aura.mp3>   (needs numpy, scipy, ffmpeg)
import json, subprocess, sys, pathlib
import numpy as np
from scipy.signal import butter, sosfiltfilt
ROOT = pathlib.Path(__file__).resolve().parents[3]; SR = 32000; SRC = pathlib.Path(sys.argv[1])
PACK = ROOT / 'assets/sound/human.mp3'; TABLE = ROOT / 'source/src/sounds.json'
CUTS = {  # file, start, length
	'hurt_f': [('218190', 3.43, .29), ('218190', 8.17, .35), ('218190', 9.88, .32), ('218190', 11.44, .22), ('218190', 13.0, .23), ('855460', .58, .29), ('855460', 2.07, .24), ('855460', 6.61, .23)],
	'death_f': [('aura', 11.7, .8), ('aura', 7.36, .68), ('aura', 4.97, 1.09), ('615023', 7.7, .77), ('826718', .51, .26)],
}
def load(f): return np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4').astype('f8')
def cut(name, at, n):
	y = sosfiltfilt(butter(4, 170, 'hp', fs=SR, output='sos'), load(SRC / f'{name}.mp3'))
	q = y[int(max(0, at - .02) * SR):int((at + n + .09) * SR)].copy()  # a hair before the cry, and its natural tail
	q /= abs(q).max(); q = np.tanh(q * 1.7) / np.tanh(1.7)              # evens out the peaks, as loud as the men's
	a, b = int(.008 * SR), int(.07 * SR); q[:a] *= np.linspace(0, 1, a); q[-b:] *= np.linspace(1, 0, b) ** 2
	r = np.sqrt((q ** 2).mean()); return q * min(.9, .24 / r)
raw = PACK.read_bytes(); y = load(PACK); T = json.loads(TABLE.read_text()); H = T['human']
old = H['hurt_f'] + H['death_f']; lo = min(c[0] for c in old) - .04; end = max(c[0] + c[1] for c in old) + .04
assert not any(k not in CUTS and c[0] < end and c[0] + c[1] > lo for k in H for c in H[k]), 'another clip sits in the way'
y = y.copy(); y[int(lo * SR):int(end * SR)] = 0; t = lo + .04
for k, L in CUTS.items():
	H[k] = []
	for c in L:
		q = cut(*c); i = int(t * SR); assert i + len(q) < int(end * SR), 'no room left'
		y[i:i + len(q)] = q; H[k].append([round(i / SR, 4), round(len(q) / SR, 4)]); t += len(q) / SR + .08
subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-c:a', 'libmp3lame', '-b:a', '96k', str(PACK)], input=np.clip(y, -1, 1).astype('f4').tobytes(), check=True)
TABLE.write_text(json.dumps(T, separators=(',', ':'), ensure_ascii=False) + ('\n' if TABLE.read_text().endswith('\n') else ''))
print(len(raw), '->', PACK.stat().st_size, H['hurt_f'], H['death_f'])
