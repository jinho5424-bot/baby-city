"""Motorcycles, step 1: CARLA's Unreal source assets (CC-BY 4.0) -> raw triangles and one texture atlas per bike.
   python3 tools/cars/bikes.py <download dir> <raw dir>      (run in source/; needs numpy and Pillow)
   Downloads: https://bitbucket.org/carla-simulator/carla-content, Static/Motorcycle/<files named below>, saved flat as <folder>_<file>.uasset
Then: node tools/cars/bikes.mjs <raw dir>
The .uasset files are uncooked, so they still hold the imported mesh (skeletal: raw import data, static: FMeshDescription) and the PNG textures."""
import sys, os, io, re, struct, zlib, json
import numpy as np
from PIL import Image, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]
TEX = '../assets/cars'
# tiles: material group -> tile of the 2x2 atlas; tyre: where the tyre starts, metres from the axle
BIKES = {
    'superbike': dict(mesh='Yamaha_SM_Yamaha_v1', rig=True, tyre=(.236, .246), tiles=[('Yamaha_T_Bodywork_Yamaha_d', 'Yamaha_hih_yamahaMetal_mat_ORM'), ('Yamaha_hih_yamahaOthers_mat_BaseColor', 'Yamaha_hih_yamahaOthers_mat_ORM')], tile={0: 0, 1: 1}),
    'cruiser': dict(mesh='Harley_HarleyRig', rig=True, tyre=(.262, .262), tiles=[('Harley_T_HarleyWheels_c', 'Harley_T_HarleyWheels_orm'), ('Harley_T_T_HarleyBody__D', 'Harley_T_T_HarleyBody__ORM'), ('Harley_T_HarleyLIGHTmat__', None), ('Harley_T_Harley_LSupport_c', 'Harley_T_Harley_LSupport_orm')], tile={0: 0, 1: 1, 3: 2, 4: 3}),
    'street': dict(mesh='kawasakiNinja_SM_Kawasaki', rig=False, tyre=(.232, .232), tiles=[('kawasakiNinja_RuedasMat_BaseColor', 'kawasakiNinja_RuedasMat_ORM'), ('kawasakiNinja_MetalMat_BaseColor', 'kawasakiNinja_MetalMat_ORM'), ('kawasakiNinja_BodyMat_BaseColor', 'kawasakiNinja_BodyMat_ORM'), ('kawasakiNinja_PlasticMat_BaseColor', 'kawasakiNinja_PlasticMat_ORM')], tile={0: 0, 1: 1, 3: 2, 4: 3}),
    'scooter': dict(mesh='Vespa_SM_Vespa', rig=False, tyre=(.146, .146), tiles=[('Vespa_MetalMat_BaseColor', 'Vespa_MetalMat_ORM'), ('Vespa_BodyMat_basecolortext', 'Vespa_BodyMat_ORM'), ('Vespa_LightMat_BaseColor', None), ('Vespa_WheelMat_BaseColor', 'Vespa_WheelMat_ORM')], tile={0: 0, 2: 1, 3: 2, 5: 3}),
}
SEAT = (.99, .985)  # atlas spots for plain materials: seat leather and tyre rubber


def chunks(b):  # every zlib-packed block of the file
    out, i = [], 0
    while (i := b.find(b'\xc1\x83\x2a\x9e', i)) >= 0:
        try:
            _, bs, cs, us = struct.unpack_from('<4q', b, i)
            if not 0 < us < 1 << 28 or not 0 < bs: raise ValueError
            n = (us + bs - 1) // bs; o = i + 32 + 16 * n; r = b''
            for k in range(n):
                c, _ = struct.unpack_from('<2q', b, i + 32 + 16 * k); r += zlib.decompress(b[o:o + c]); o += c
            out.append(r); i = o
        except (ValueError, struct.error, zlib.error): i += 4
    return out


def read(f):
    with open(os.path.join(SRC, f + '.uasset'), 'rb') as fh: return fh.read()


def texture(f, size=512):
    b = read(f); im = None
    for r in chunks(b):
        if (i := r.find(b'\x89PNG')) >= 0: im = Image.open(io.BytesIO(r[i:]))
    if im is None: raise ValueError(f + ': no picture')
    r, g, b_ = im.convert('RGB').split()  # stored blue first
    return Image.merge('RGB', (b_, g, r)).resize((size, size), Image.LANCZOS)


def rig(f):  # raw import data of a skeletal mesh; also says which bone owns each triangle
    r = max(chunks(read(f)), key=len); i4 = lambda o: struct.unpack_from('<i', r, o)[0]
    n = i4(36); a = np.frombuffer(r, np.uint8, n * 127, 40).reshape(n, 127); o = 40 + n * 127
    W, N, mat = a[:, 7:19].copy().view('<u4'), a[:, 91:127].copy().view('<f4').reshape(n, 3, 3), a[:, 0]
    c = i4(o); w = np.frombuffer(r, '<f4', c * 3, o + 4).reshape(c, 3)[:, 0]; vb = np.frombuffer(r, '<i4', c * 3, o + 4).reshape(c, 3)[:, 1:]; o += 4 + c * 12
    c = i4(o); o += 4
    for _ in range(c): o += 4 + i4(o)
    c = i4(o); P = np.frombuffer(r, '<f4', c * 3, o + 4).reshape(c, 3); o += 4 + c * 12
    o += 4 + i4(o) * 4
    c = i4(o); o += 4; names = []
    for _ in range(c): l = i4(o); names.append(r[o + 4:o + 3 + l].decode()); o += 4 + l + 52
    c = i4(o); v = np.frombuffer(r, np.uint8, c * 42, o + 4).reshape(c, 42); vi, uv = v[:, :4].copy().view('<i4')[:, 0], v[:, 10:18].copy().view('<f4')
    bone = np.zeros(len(P), int); order = np.argsort(w); bone[vb[order, 0]] = vb[order, 1]  # the strongest influence wins
    t = vi[W]; return P[t], N, uv[W], mat.astype(int), np.array(names)[bone[t[:, 0]]]


def static(f):  # FMeshDescription of a static mesh
    r = max(chunks(read(f)), key=len); o = 0
    def bits():
        nonlocal o
        n, = struct.unpack_from('<i', r, o); o += 4 + 4 * ((n + 31) // 32); return n
    nv = bits(); ni = bits(); vi = np.frombuffer(r, '<i4', ni, o); o += 4 * ni; ne = bits(); o += 8 * ne; n = bits()
    mat = np.frombuffer(r, '<i4', n * 2, o)[1::2]
    def attr(name, count, w):
        i = r.find(name + b'\0') + len(name) + 1; k = struct.pack('<i', count); j = r.find(k, r.find(k, i) + 4)
        return np.frombuffer(r, '<f4', count * w, j + 4).reshape(count, w)
    return attr(b'Position ', nv, 3)[vi].reshape(-1, 3, 3), attr(b'Normal', ni, 3).reshape(-1, 3, 3), attr(b'TextureCoordinate', ni, 2).reshape(-1, 3, 2), mat, None


def islands(P):
    q = np.round(P.reshape(-1, 3) * 4000).astype(np.int64); _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1, 3); par = np.arange(inv.max() + 1)
    def f(a):
        while par[a] != a: par[a] = par[par[a]]; a = par[a]
        return a
    for a, b, c in inv: a, b, c = f(a), f(b), f(c); par[b] = a; par[f(c)] = a
    return np.array([f(a) for a in inv[:, 0]])


for name, B in BIKES.items():
    P, N, uv, g, bone = (rig if B['rig'] else static)(B['mesh'])
    axes = lambda a: a[..., [1, 2, 0]] * np.float32([-1, 1, 1])  # Unreal: x forward, y right, z up
    P, N, uv = axes(P) / 100, axes(N), uv.copy()
    P -= np.float32([0, P[..., 1].min(), 0])
    c, isl = P.mean(1), np.zeros(len(P), int); x, y, z = c.T
    for k in np.unique(g): isl[g == k] = islands(P[g == k]) + k * 10 ** 6
    # ---- which part moves with what
    node = np.full(len(P), 'body', object)
    if bone is not None:
        for b, k in (('FrontWheelGeo', 'wheelF'), ('RearWheelGeo', 'wheelR'), ('HandlerGeo', 'fork')): node[bone == b] = k
    else:
        tyres = [k for k in np.unique(isl) if (isl == k).sum() in (600, 360) and np.ptp(P[isl == k][..., 0]) < .16 and P[isl == k][..., 1].min() < .02]
        for k in tyres:
            q = P[isl == k]; m = (q.min((0, 1)) + q.max((0, 1))) / 2; R = np.ptp(q[..., 1]) / 2; w = 'wheelF' if m[2] > 0 else 'wheelR'
            for i in np.unique(isl):
                p = P[isl == i] - m
                if np.hypot(p[..., 1], p[..., 2]).max() < R * 1.02 and np.abs(p[..., 0]).max() < .14 and (name == 'street' or g[isl == i][0] == 5): node[isl == i] = w
        if name == 'street':
            for i in np.unique(isl):
                s = isl == i; k, n, zz = g[s][0], s.sum(), z[s].mean()
                if node[s][0] == 'body' and zz > .3 and (k == 1 and n in (1592, 312, 32) or k == 3 and n == 572): node[s] = 'fork'
        else:
            head = (z > .1) & (y > .97) | (isl == isl[np.argmax((g == 2) & (z > .8))]) | (z > .55) & (y < .45)
            node[head & (node == 'body')] = 'fork'
    # ---- texture atlas
    atlas, orm = Image.new('RGB', (1024, 1024)), Image.new('RGB', (512, 512), (255, 110, 0))
    for i, (col, o) in enumerate(B['tiles']):
        at = (i % 2, i // 2); im = texture(col)
        if name == 'superbike' and i == 0:
            d = ImageDraw.Draw(im); d.polygon([(30, 50), (185, 50), (172, 135), (40, 135)], fill=(12, 12, 13))  # maker's name on the belly pan
            for b in ((158, 268, 268, 336), (404, 400, 460, 511), (325, 218, 378, 252), (325, 316, 378, 346)): d.rectangle(b, fill=(255, 255, 255))  # model name, tank emblems
        if name == 'cruiser' and i == 0: ImageDraw.Draw(im).rectangle([410, 145, 511, 240], fill=(12, 12, 13))
        atlas.paste(im, (at[0] * 512, at[1] * 512))
        if o: orm.paste(texture(o, 256), (at[0] * 256, at[1] * 256))
    px = np.asarray(atlas)
    f = c * 0; mat = np.full(len(P), 'trim', object); plain = {}
    uv = np.clip(np.nan_to_num(uv), .002, .998); flat = np.ones(len(P), bool)
    for k, t in B['tile'].items(): s = g == k; uv[s] = (uv[s] + [t % 2, t // 2]) / 2; flat[s] = False
    m3 = uv.mean(1); col = px[(m3[:, 1] * 1023).astype(int), (m3[:, 0] * 1023).astype(int)].astype(float) / 255; lum = col.max(1); red = (col[:, 0] > .35) & (col[:, 1] < .2) & (col[:, 2] < .2)
    wheel = np.isin(node, ['wheelF', 'wheelR'])
    drop = np.zeros(len(P), bool)
    if name == 'superbike':
        mat[(g == 0) & (lum > .85) & ~wheel & (y > .2)] = 'paint'
        mat[g == 2] = 'glass'; mat[(g == 2) & (z > .6) & (y < .98) & (np.abs(x) < .24)] = 'head'; mat[(g == 2) & (z < -.8) & (y > 1)] = 'tail'
        plate = g == 3
    elif name == 'cruiser':
        size = {i: (isl == i).sum() for i in np.unique(isl)}; n = np.array([size[i] for i in isl])
        mat[g == 6] = 'paint'; drop |= (g == 0) & (n == 215); uv[(g == 0) & (n == 300)] = SEAT[0]  # tank badges off, black seat
        mat[(g == 3) & red] = 'tail'; mat[g == 5] = 'head'; plate = g == 2
    elif name == 'street':
        s = g == 3; u = m3 * 2 - [0, 1]; mat[s] = 'paint'; mat[s & (lum > .2) & (u[:, 0] < .16) & (u[:, 1] < .16)] = 'head'; mat[s & red] = 'tail'; mat[s & np.isin(isl, [i for i in np.unique(isl) if (isl == i).sum() == 32]) & (z > .7)] = 'head'  # headlamp cover
        mat[(g == 1) & (z > .4) & np.isin(isl, [i for i in np.unique(isl) if (isl == i).sum() == 140])] = 'glass'; plate = g == 2
    else:
        s = g == 2; mat[s & (lum < .12)] = 'paint'; mat[(g == 3) & red] = 'tail'; mat[(g == 3) & (z > .3) & (y > .95)] = 'head'; plate = (g == 1) & (z < 0); uv[g == 4] = SEAT[0]; uv[(g == 1) & (z > 0)] = SEAT[0]; flat[(g == 4) | (g == 1)] = False
    head = dict(plate=[float(v) for v in (P[plate].min((0, 1)) + P[plate].max((0, 1))) / 2] if plate.any() else None)
    drop |= plate
    uv[flat & (mat == 'trim')] = SEAT[0]
    for w in ('wheelF', 'wheelR'):
        q = P[node == w]; a = (q.min((0, 1)) + q.max((0, 1))) / 2; a[0] = 0; R = float(np.ptp(q[..., 1]) / 2); half = float(np.abs(q[..., 0]).max()); rt = B['tyre'][w == 'wheelR']
        ty = np.hypot(q[..., 1] - a[1], q[..., 2] - a[2]).mean(1) > rt; half = float(np.abs(q[ty][..., 0]).max())
        s = np.flatnonzero(node == w)[ty]; drop[s] = True; head[w] = dict(at=[float(v) for v in a], R=R, rim=rt, half=half)
    im = ImageDraw.Draw(atlas); im.rectangle([1000, 1000, 1023, 1023], fill=(17, 17, 18)); ImageDraw.Draw(orm).rectangle([500, 500, 511, 511], fill=(255, 205, 0))
    atlas.save(f'{TEX}/{name}.webp', quality=86, method=6); orm.save(f'{TEX}/{name}_orm.webp', quality=84, method=6)
    parts = []
    for nd in ('body', 'fork', 'wheelF', 'wheelR'):
        for m in ('paint', 'trim', 'glass', 'head', 'tail'):
            s = (node == nd) & (mat == m) & ~drop
            if not s.any(): continue
            parts.append(dict(node=nd, mat=m, tris=int(s.sum())))
            with open(f'{OUT}/{name}.{nd}.{m}.bin', 'wb') as fh:
                for arr in (P[s], N[s], uv[s]): fh.write(arr.astype('<f4').tobytes())
    head.update(parts=parts, rubber=list(SEAT), size=[P.min((0, 1)).tolist(), P.max((0, 1)).tolist()])
    json.dump(head, open(f'{OUT}/{name}.json', 'w')); print(name, {f"{p['node']}.{p['mat']}": p['tris'] for p in parts}, 'plate', head['plate'], np.round(head['size'], 2).tolist(), {k: head[k] for k in ('wheelF', 'wheelR')})
