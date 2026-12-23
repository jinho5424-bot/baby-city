# Textures for one Rocketbox avatar: python3 -I textures.py <Textures folder> <FBX2glTF .glb> <out folder> [overrides json]
# Writes body_c/body_n/body_m, head_c/head_n/head_m, hair_c (+ any extra material) as WebP and info.json.
# The _m maps: G = roughness (from the specular map), body R = upper clothes, B = lower clothes, both = shoes, alpha 1..0.5 = no skin..skin, head R = eyeballs, head B = skin.
import sys, json, struct, glob, os, re
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
src, glb, out = sys.argv[1:4]
opt = json.loads(sys.argv[4]) if len(sys.argv) > 4 else {}
os.makedirs(out, exist_ok=True)
b = open(glb, 'rb').read(); k = struct.unpack('<I', b[12:16])[0]; J = json.loads(b[20:20 + k]); BIN = b[28 + k:]
DT = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}; NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
def acc(i):
    a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; d = np.dtype(DT[a['componentType']]); n = NC[a['type']]
    st = v.get('byteStride', d.itemsize * n); o = v.get('byteOffset', 0) + a.get('byteOffset', 0)
    raw = np.frombuffer(BIN, 'u1', count=st * (a['count'] - 1) + d.itemsize * n, offset=o)
    return np.lib.stride_tricks.as_strided(raw, (a['count'], d.itemsize * n), (st, 1)).copy().view(d).reshape(a['count'], n)
pre = ''
def tex(mat, kind): # some folders hold the textures of two people, so the number in front counts too
    f = [p for p in glob.glob(os.path.join(src, '*.tga')) if re.search(r'^[^_]+_' + mat.replace('equpiment', 'equipment') + '_' + kind + r'(_acu)?\.tga$', os.path.basename(p), re.I)]
    f.sort(key=lambda p: (not os.path.basename(p).startswith(pre + '_'), p)); return Image.open(f[0]) if f else None
node = next(n for n in J['nodes'] if 'mesh' in n and 'hipoly' in n.get('name', ''))
mesh, skin = J['meshes'][node['mesh']], J['skins'][node['skin']]
bones = [J['nodes'][i].get('name', '') for i in skin['joints']]
def cls(n):
    if re.search('Hand|Finger', n): return 3
    if re.search('Foot|Toe', n): return 2
    if re.search('Thigh|Calf', n): return 1
    if re.search('Pelvis', n): return 4
    return 0
B = np.array([cls(n) for n in bones])
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
info = {}
Q = dict(quality=82, method=6)
def save(im, name, q=82): im.save(os.path.join(out, name + '.webp'), quality=q, method=6)
def rough(mat, size, lo, hi, gain):
    s = tex(mat, 'specular')
    if s is None: return np.full((size, size), hi)
    v = np.asarray(s.convert('L').resize((size, size), Image.BOX), float) / 255
    return hi - (hi - lo) * np.clip(v * gain, 0, 1) ** .6
for p in mesh['primitives']:
    name = J['materials'][p['material']]['name']; pre = name.split('_')[0]; mat = name.split('_', 1)[1] if '_' in name else name; mat = re.sub('_acu$', '', mat)
    kind = 'hair' if mat == 'opacity' else mat
    C = tex(mat, 'color') or tex(mat, 'opacity_color'); N = tex(mat, 'normal')
    small = kind not in ('body', 'head', 'hair')
    if kind == 'hair':
        im = C.convert('RGBA').resize((1024, 1024), Image.LANCZOS); a = np.asarray(im).copy(); al = a[..., 3] > 40
        # colour spreads under the transparent part, so strands have no pale rim
        rgb = Image.fromarray(np.where(al[..., None], a[..., :3], 0).astype('u1')); w = Image.fromarray((al * 255).astype('u1'))
        fr = np.asarray(rgb.filter(ImageFilter.BoxBlur(12)), float); fw = np.asarray(w.filter(ImageFilter.BoxBlur(12)), float)[..., None] / 255
        a[..., :3] = np.where(al[..., None], a[..., :3], np.where(fw > .004, np.clip(fr / np.maximum(fw, .004), 0, 255), a[..., :3][al].mean(0) if al.any() else 60))
        save(Image.fromarray(a), 'hair_c', 78)
        info['hair'] = [round(float(x), 4) for x in lin(a[..., :3][al] / 255).mean(0)] if al.any() else [.05, .04, .03]
        continue
    size = 512 if small else 1024
    if kind == 'body' and 'cover' in opt: # a national flag on the sleeve: cloth from further down the arm goes over it (pixels of a 1024 map)
        x0, y0, x1, y1, dx, dy = opt['cover']; f = C.width / 1024; box = [round(v * f) for v in (x0, y0, x1, y1)]; C = C.convert('RGB')
        bit = C.crop([round(v * f) for v in (x0 + dx, y0 + dy, x1 + dx, y1 + dy)]).resize((box[2] - box[0], box[3] - box[1])); m = Image.new('L', bit.size, 0); r = round(5 * f)
        m.paste(255, (r, r, bit.width - r, bit.height - r)); C.paste(bit, box[:2], m.filter(ImageFilter.GaussianBlur(r / 2)))
    save(C.convert('RGBA' if small and 'A' in C.getbands() else 'RGB').resize((size, size), Image.LANCZOS), kind + '_c', 84 if kind == 'head' else 80)
    if N: save(N.convert('RGB').resize((size // 2 if small or kind == 'head' else size,) * 2, Image.LANCZOS), kind + '_n', 80)
    if small: continue
    S = 512; col = np.asarray(C.convert('RGB').resize((S, S), Image.BOX), float) / 255
    uv = acc(p['attributes']['TEXCOORD_0']); idx = acc(p['indices']).reshape(-1, 3).astype(int); jo = acc(p['attributes']['JOINTS_0']); we = acc(p['attributes']['WEIGHTS_0'])
    M = np.zeros((S, S, 3))
    if kind == 'body':
        # UV islands, each given to the part of the body it mostly covers
        _, w = np.unique(np.round(uv * 4096).astype(int), axis=0, return_inverse=True); w = w.reshape(-1); par = list(range(w.max() + 1))
        def find(x):
            while par[x] != x: par[x] = par[par[x]]; x = par[x]
            return x
        for t in idx: a0, b0, c0 = (find(w[i]) for i in t); par[b0] = a0; par[find(c0)] = a0
        isl = np.array([find(w[t[0]]) for t in idx]); lab = np.zeros((S, S), int) ; im = Image.new('I', (S, S), 0); d = ImageDraw.Draw(im)
        ids = {q: i + 1 for i, q in enumerate(np.unique(isl))}
        px = (uv % 1.0001) * S
        for t, q in zip(idx, isl): d.polygon([tuple(px[i]) for i in t], fill=ids[q], outline=ids[q])
        lab = np.asarray(im); vc = B[jo]
        kinds = {}
        for q, i in ids.items():
            vs = idx[isl == q].reshape(-1); s = [float((we[vs] * (vc[vs] == c)).sum()) for c in range(5)]
            kinds[i] = 0 if s[0] >= max(s[1:4]) else 1 + int(np.argmax(s[1:4]))
            if s[4] > sum(s[:4]): kinds[i] = 1
        hands = np.isin(lab, [i for i, v in kinds.items() if v == 3])
        L = np.asarray(Image.fromarray((col * 255).astype('u1')).convert('LAB'), float); L[..., 1:] = (L[..., 1:] + 128) % 256 - 128
        ref = np.median(L[hands], 0) if hands.sum() > 50 else np.array(opt.get('skin', [160, 12, 18]))
        dist = np.hypot(np.hypot(L[..., 1] - ref[1], L[..., 2] - ref[2]) * 1.6, (L[..., 0] - ref[0]) * .28)
        sk = np.clip((opt.get('near', 21) - dist) / 5, 0, 1)
        sk = np.asarray(Image.fromarray((sk * 255).astype('u1')).filter(ImageFilter.MedianFilter(5)), float) / 255
        for r, c in ((0, [0]), (1, [2]), (2, [0, 2])):
            m = np.isin(lab, [i for i, v in kinds.items() if v == r]).astype(float)
            if not opt.get('cloth' + 'TBF'[r]): m *= 1 - sk
            lum = lin(col) @ [.2126, .7152, .0722]
            if (m > .8).sum() > 400: m *= np.clip((5.5 - lum / max(np.median(lum[m > .8]), .012)) / 2, 0, 1) # the white shirt inside a dark jacket keeps its colour
            m = np.asarray(Image.fromarray((m * 255).astype('u1')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6)), float) / 255
            for ch in c: M[..., ch] = np.maximum(M[..., ch], m)
            full = m > .8
            if full.sum() > 400:
                q = lin(col[full]); info['TBF'[r]] = [round(float(x), 4) for x in q.mean(0)]; info['TBF'[r] + 'a'] = round(float(full.mean()), 3)
        bare = np.where(np.isin(lab, [i for i, v in kinds.items() if v == 3]), 1, sk * (M[..., 0] < .5) * (M[..., 2] < .5)); bare = np.asarray(Image.fromarray((bare * 255).astype('u1')).filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(.6)), float) / 255
        info['skin'] = [round(float(x), 4) for x in lin(col[hands]).mean(0)] if hands.sum() > 50 else None
        M[..., 1] = rough(mat, S, .38, .92, 2.2)
    else:
        r, g, bl = lin(col).transpose(2, 0, 1); rg = r / np.maximum(g, 1e-3); lum = r * .3 + g * .59 + bl * .11
        M[..., 2] = np.clip((rg - 1.15) / .3, 0, 1) * np.clip((r - .015) / .05, 0, 1)
        M[..., 1] = rough(mat, S, .3, .74, 2.6); f = M[..., 2] > .7; info['face'] = [round(float(x), 4) for x in np.median(lin(col)[f], 0)]; bare = None
        # the eyeballs are wet
        eye = np.array([bool(re.search('[LR]Eye$', n)) for n in bones]); ew = (we * eye[jo]).sum(1); im = Image.new('L', (S, S), 0); d = ImageDraw.Draw(im); px = (uv % 1.0001) * S
        for t in idx:
            if ew[t].min() > .5: d.polygon([tuple(px[i]) for i in t], fill=255, outline=255)
        e = np.asarray(im) > 0; M[e] = [1, .06, 0]
    if bare is not None: M = np.dstack([M, 1 - .5 * bare])
    save(Image.fromarray((np.clip(M, 0, 1) * 255).astype('u1')), kind + '_m', 72)
json.dump(info, open(os.path.join(out, 'info.json'), 'w'))
print(os.path.basename(out), info)
