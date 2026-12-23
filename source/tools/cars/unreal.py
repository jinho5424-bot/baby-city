"""Reads CARLA's uncooked Unreal .uasset files, which still hold the imported mesh (skeletal: raw import data, static: FMeshDescription)
and the PNG textures. Used by bikes.py and trucks.py; needs numpy and Pillow."""
import io, os, struct, zlib
import numpy as np
from PIL import Image

SRC = '.'  # the download folder, set by the caller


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
