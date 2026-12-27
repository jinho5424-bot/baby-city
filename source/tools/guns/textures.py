# The guns' pictures -> color.png, normal.png and orm.png (r shade, g rough, b metal) next to each m.glb of extract.py.
#   python textures.py <folder with the downloads> <out folder of extract.py> [gun ...]
# guns.json "tex": size; set = one entry per material (at: [x, y, width] in the shared picture). all = Substance names; gloss/spec = the older kind of material;
# flat = [rough, metal] when there is no picture; calm = less orange wood; blackIsMetal = brightness of the metal that the colour picture leaves black. @name = came out of the .blend
import json, os, sys
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
src, out, *only = sys.argv[1:]
LIST = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guns.json')))
for name in only or LIST:
	T = LIST[name].get('tex')
	if not T: continue
	W, H = T['size'] if isinstance(T['size'], list) else (T['size'],) * 2; C = Image.new('RGB', (W, H), (40, 40, 42)); N = Image.new('RGB', (W, H), (128, 128, 255)); R = Image.new('RGB', (W, H), (255, 128, 0)); bumps = False
	for s in T['set']:
		x, y, w = s.get('at', [0, 0, W])
		if 'all' in s: s = {**s, 'color': s['all'].replace('*', 'BaseColor'), 'rough': s['all'].replace('*', 'Roughness'), 'metal': s['all'].replace('*', 'Metallic')}
		def pic(k, mode):
			if k not in s: return None
			f = os.path.join(out, name, s[k][1:].replace('.png', '') + '.png') if s[k][0] == '@' else os.path.join(src, s[k])
			im = Image.open(f)
			if im.mode.startswith('I'): im = Image.fromarray((np.asarray(im).astype(np.uint32) >> 8).astype(np.uint8))
			return np.asarray(im.convert(mode).resize((w, w), Image.LANCZOS)).astype(np.float32) / 255
		c = pic('color', 'RGB'); rough = pic('rough', 'L'); metal = pic('metal', 'L'); ao = pic('ao', 'L'); fr, fm = s.get('flat', [.5, 0]); full = np.ones((w, w), np.float32)
		if 'gloss' in s:
			sp = pic('spec', 'RGB'); rough = 1 - pic('gloss', 'L') * .85; metal = np.clip((sp.max(2) - .16) / .14, 0, 1); c = c * (1 - metal[..., None]) + np.maximum(sp, c) * metal[..., None]
		if 'blackIsMetal' in s:
			m = 1 - np.clip((c.max(2) - .02) / .04, 0, 1); c = np.clip(c * s['gain'], 0, 1) * (1 - m[..., None]) + s['blackIsMetal'] * m[..., None]; metal = m * .95; rough = rough * (.75 - .2 * m) if rough is not None else None
		if 'calm' in s:
			g = c.mean(2, keepdims=True); wood = np.clip((c.max(2, keepdims=True) - c.min(2, keepdims=True)) * 3, 0, 1) * s['calm']; c = c * (1 - wood) + (g * .55 + c * .45) * .8 * wood
		if metal is None: metal = full * fm
		if rough is None: rough = full * fr
		orm = np.stack([full if ao is None else ao, rough, metal], 2)
		to = lambda a: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8))
		C.paste(to(c), (x, y)); R.paste(to(orm), (x, y))
		n = pic('normal', 'RGB')
		if n is not None:
			bumps = True
			if s.get('dx'): n[..., 1] = 1 - n[..., 1]
			N.paste(to(n), (x, y))
	d = os.path.join(out, name); C.save(d + '/color.png'); R.save(d + '/orm.png')
	if bumps: N.save(d + '/normal.png')
	elif os.path.exists(d + '/normal.png'): os.remove(d + '/normal.png')
	print(name, W, H, 'bumps' if bumps else '')
