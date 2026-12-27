"""parts of a car -> assets/cars/<name>.glb (medium and far level), <name>_hi.glb (near) and its entry in src/carindex.json.
   python3 tools/cars/super/export.py <name> ...     (run in source/; needs numpy, scipy, bpy, meshoptimizer)
The files look exactly like those of tools/cars/build.mjs, so that the game treats these cars like every other one."""
import ctypes, sys, os, json, struct, importlib, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); ROOT = os.path.join(HERE, '../../..')
import bpy, meshoptimizer as mo
from meshoptimizer._loader import lib as _L
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from kit import *
from car import SW, SPECIAL
_U, _FP, _Z, _UB = ctypes.POINTER(ctypes.c_uint), ctypes.POINTER(ctypes.c_float), ctypes.c_size_t, ctypes.POINTER(ctypes.c_ubyte)      # the package leaves these out
_L.meshopt_simplifyWithAttributes.argtypes = [_U, _U, _Z, _FP, _Z, _Z, _FP, _Z, _FP, _Z, _UB, _Z, ctypes.c_float, ctypes.c_uint, _FP]; _L.meshopt_simplifyWithAttributes.restype = _Z
PAL = os.path.join(ROOT, 'src/carpalette.json'); IDX = os.path.join(ROOT, 'src/carindex.json')

def palette():
    P = json.load(open(PAL)); out = {}
    for k, (r, g_, b, m, ro) in SW.items():
        q = [round(float(v), 3) for v in (r, g_, b)] + [m, ro]
        if q not in P: P.append(q)
        out[k] = P.index(q)
    assert len(P) <= 256; json.dump(P, open(PAL, 'w'), separators=(',', ':')); return out

def weld(P, N, S, F, soft=40):
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); ok = np.linalg.norm(f, axis=1) > 1e-10; F, f = F[ok], f[ok]; w = (f * N[F].sum(1)).sum(1) < 0; F = F.copy(); F[w] = F[w][:, ::-1]
    k = np.concatenate([np.round(P * 2e4), np.round(N * soft), S[:, None]], 1).astype(np.int64); _, i, inv = np.unique(k, axis=0, return_index=True, return_inverse=True); F = inv.ravel()[F]; F = F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]; return P[i], N[i], S[i], F
def simplify(m, err, tris=0, prune=True, wn=.25, sloppy=False):
    P, N, S, F = m
    if not len(F): return m
    A = np.concatenate([N, S[:, None]], 1).astype(np.float32).copy(order='C'); d = np.zeros(F.size, np.uint32); n = mo.simplify_with_attributes(d, F.astype(np.uint32).ravel().copy(), P.astype(np.float32).copy(order='C'), A, np.array([wn, wn, wn, .05], np.float32), target_index_count=int(tris) * 3, target_error=float(err), options=mo.SIMPLIFY_ERROR_ABSOLUTE | (mo.SIMPLIFY_PRUNE if prune else 0)); d = d[:n]
    if not n: return P[:0], N[:0], S[:0], np.zeros((0, 3), int)
    u, inv = np.unique(d, return_inverse=True); return P[u], N[u], S[u], inv.reshape(-1, 3)
def split(m):                                                                     # one piece per colour: corners shared by two colours would never be simplified
    P, N, S, F = m; out = []
    for k in np.unique(S[F[:, 0]]) if len(F) else []: f = F[S[F[:, 0]] == k]; u, i = np.unique(f, return_inverse=True); out.append((P[u], N[u], S[u], i.reshape(-1, 3)))
    return out
def thin(L, err, wn=.25): return cat([simplify(m, err, wn=wn) for m in L])
def lamp(m, tris, e=.0006):                                                       # lamps and the steering wheel never disappear, however small they are
    while True:
        q = simplify(m, e, prune=False, wn=.05)
        if len(q[3]) <= tris or e > .05: return q
        e *= 1.4
def big(m, d):                                                                    # without the loose parts smaller than d
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components as cc
    P, N, S, F = m; _, w = np.unique(np.round(P * 5e3).astype(int), axis=0, return_inverse=True); w = w.ravel(); f = w[F]; n = w.max() + 1; lab = cc(coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), (n, n)), False)[1][w]
    lo = np.full((lab.max() + 1, 3), 9.); hi = -lo; np.minimum.at(lo, lab, P); np.maximum.at(hi, lab, P); return P, N, S, F[np.linalg.norm(hi - lo, axis=1)[lab[F[:, 0]]] > d]
def cat(ms):
    ms = [m for m in ms if len(m[3])]; o, F = 0, []
    if not ms: return np.zeros((0, 3)), np.zeros((0, 3)), np.zeros(0), np.zeros((0, 3), int)
    for m in ms: F.append(m[3] + o); o += len(m[0])
    return np.vstack([m[0] for m in ms]), np.vstack([m[1] for m in ms]), np.concatenate([m[2] for m in ms]), np.vstack(F)

def ao(P, N, bvh, D):                                                             # share of the sky each corner sees
    k = np.unique(np.round(np.concatenate([P * 400, N * 4], 1)).astype(np.int64), axis=0, return_index=True, return_inverse=True); first, inv = k[1], k[2].ravel(); a = np.empty(len(first))
    for i, f in enumerate(first):
        n = N[f]; o = Vector((P[f] + n * .006).tolist()); w = D @ n; h = 0.
        for d, q in zip(D, w):
            if bvh.ray_cast(o, Vector((d if q > 0 else -d).tolist()), 1.2)[0] is None: h += abs(q)
        a[i] = h / np.abs(w).sum()
    return np.clip(.25 + .75 * a[inv] ** .8, 0, 1)

class Glb:
    def __init__(s): s.bin, s.J = bytearray(), dict(asset=dict(version='2.0', generator='baby-city supercars'), extensionsUsed=['EXT_meshopt_compression', 'KHR_mesh_quantization'], extensionsRequired=['EXT_meshopt_compression', 'KHR_mesh_quantization'], scene=0, scenes=[dict(nodes=[])], nodes=[], meshes=[], materials=[], accessors=[], bufferViews=[], buffers=[]); s.mats, s.raw, s.tris = {}, 0, {}
    def view(s, data, count, stride, mode, target):
        if mode == 'ATTRIBUTES': mo.encode_vertex_version(0); enc = mo.encode_vertex_buffer(np.ascontiguousarray(data), count, stride)
        else: mo.encode_index_version(1); enc = mo.encode_index_buffer(np.ascontiguousarray(data), count, int(data.max()) + 1)
        while len(s.bin) % 4: s.bin.append(0)
        o = len(s.bin); s.bin += enc; n = count * stride; s.J['bufferViews'].append(dict(buffer=1, byteOffset=s.raw, byteLength=n, **(dict(byteStride=stride) if mode == 'ATTRIBUTES' else {}), target=target, extensions=dict(EXT_meshopt_compression=dict(buffer=0, byteOffset=o, byteLength=len(enc), byteStride=stride, count=count, mode=mode)))); s.raw += (n + 3) // 4 * 4; return len(s.J['bufferViews']) - 1
    def acc(s, v, ct, n, typ, **k): s.J['accessors'].append(dict(bufferView=v, componentType=ct, count=n, type=typ, **k)); return len(s.J['accessors']) - 1
    def put(s, name, m, occ=None):
        P, N, S, F = m
        if not len(F): return
        idx = F.astype(np.uint32).ravel().copy(); d = np.zeros_like(idx); mo.optimize_vertex_cache(d, idx, len(idx), len(P)); re = np.zeros(len(P), np.uint32); mo.optimize_vertex_fetch_remap(re, d, len(d), len(P)); o = np.empty(len(P), int); o[re] = np.arange(len(P)); P, N, S = P[o], N[o], S[o]; occ = None if occ is None else occ[o]; idx = re[d]
        # start every triangle where the index codec likes it: keep the order as it is
        c, h = (P.max(0) + P.min(0)) / 2, float((P.max(0) - P.min(0)).max() / 2) or 1; n = len(P); q = np.zeros((n, 4), np.int16); q[:, :3] = np.round((P - c) / h * 32767); nn = np.zeros((n, 4), np.int16); nn[:, :3] = np.round(N * 2047) * 16
        big = n > 65535; I = idx.astype(np.uint32); A = dict(POSITION=s.acc(s.view(q, n, 8, 'ATTRIBUTES', 34962), 5122, n, 'VEC3', normalized=True, min=q[:, :3].min(0).tolist(), max=q[:, :3].max(0).tolist()), NORMAL=s.acc(s.view(nn, n, 8, 'ATTRIBUTES', 34962), 5122, n, 'VEC3', normalized=True)); mat = name.split('.')[1]
        if mat == 'trim': uv = np.zeros((n, 2), np.float32); uv[:, 0] = S; A['TEXCOORD_0'] = s.acc(s.view(uv, n, 8, 'ATTRIBUTES', 34962), 5126, n, 'VEC2'); co = np.full((n, 4), 255, np.uint8); co[:, :3] = np.round((np.ones(n) if occ is None else occ) * 255)[:, None]; A['COLOR_0'] = s.acc(s.view(co, n, 4, 'ATTRIBUTES', 34962), 5121, n, 'VEC4', normalized=True)
        st = 4 if big else 2; ii = s.view(I, len(I), st, 'TRIANGLES', 34963); 
        if mat not in s.mats: s.mats[mat] = len(s.J['materials']); s.J['materials'].append(dict(name=mat))
        s.J['meshes'].append(dict(name=name, primitives=[dict(attributes=A, indices=s.acc(ii, 5125 if big else 5123, len(I), 'SCALAR'), material=s.mats[mat])])); s.J['nodes'].append(dict(name=name, mesh=len(s.J['meshes']) - 1, translation=[float(v) for v in c], scale=[h] * 3)); s.J['scenes'][0]['nodes'].append(len(s.J['nodes']) - 1); s.tris[name] = len(F)
    def save(s, path):
        while len(s.bin) % 4: s.bin.append(0)
        s.J['buffers'] = [dict(byteLength=len(s.bin)), dict(byteLength=s.raw, extensions=dict(EXT_meshopt_compression=dict(fallback=True)))]; j = json.dumps(s.J, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); b = struct.pack('<III', 0x46546C67, 2, 28 + len(j) + len(s.bin)) + struct.pack('<II', len(j), 0x4E4F534A) + j + struct.pack('<II', len(s.bin), 0x004E4942) + bytes(s.bin); open(path, 'wb').write(b); return len(b)

def outline(G, at):                                                               # the numbers body kits and seats are fitted to, measured with rays (as in extract.py)
    pts = [(P[F], k) for (nd, k), (P, N, S, F) in G.items() if nd in ('body', 'door') and k != 'lens']; al = np.vstack([p.reshape(-1, 3) for p, _ in pts]); bv = BVHTree.FromPolygons(al.tolist(), np.arange(len(al)).reshape(-1, 3).tolist())
    pn = np.vstack([p.reshape(-1, 3) for p, k in pts if k in ('paint', 'glass')]); zmin, zmax = al[:, 2].min(), al[:, 2].max()
    def ray(o, d, a): h = bv.ray_cast(Vector(o), Vector(d), 20); return None if h[0] is None else h[0][a]
    f = lambda v: None if v is None else round(float(v), 3); wF, wR = at['wF'], at['wR']; r = wF[1]; Z = [round(float(zmin) + .02 + i * .05, 3) for i in range(int((zmax - zmin - .04) / .05) + 1)]; m = {'z0': f(Z[0]), 'top': [f(ray((.12, 6, z), (0, -1, 0), 1)) for z in Z]}; side = lambda y, z: ray((5, y, z), (-1, 0, 0), 0); mid = (wF[2] + wR[2]) / 2
    m['side'] = f(side(r + .12, mid)); m['sill'] = f(ray((m['side'] - .12, -1, mid + .1), (0, 1, 0), 1)); m['arch'] = [f(max(filter(None, (side(r + rr, w[2]) for rr in (r + .05, r + .09, r + .13))), default=0)) for w in (wF, wR)]
    m['front'] = [f(ray((x, y, 9), (0, 0, -1), 2)) for y in (.22, .3, .4) for x in (.0, .55)]; m['rear'] = [f(ray((x, y, -9), (0, 0, 1), 2)) for y in (.3, .4, .5) for x in (.0, .5)]; m['bottom'] = [f(ray((.05, -1, z), (0, 1, 0), 1)) for z in (zmax - .15, zmin + .25)]; m['roof'] = f(ray((0, 6, at['eye'][2] - .15), (0, -1, 0), 1)); m['width'] = f(max(filter(None, (side(y, z) for y in (.5, .6, .7, .8) for z in (-.9, -.4, 0, .3)))) * 2)
    return m, [pn.min(0).round(3).tolist(), pn.max(0).round(3).tolist()]

def run(name):
    c = importlib.import_module(name).make(); pal = palette() if '--nopal' not in sys.argv else {k: i for i, k in enumerate(SW)}; at = c.at; piv = {'door': at['door'], 'steer': at['steer']}; G = {}
    by = {}
    for m, k, nd in c.parts: by.setdefault((nd, k if k in SPECIAL else 'trim'), []).append((m.P, m.N, np.full(len(m.P), 0 if k in SPECIAL else pal[k]), m.F))
    for k, L in by.items(): G[k] = weld(*cat(L))
    lamps = lambda lvl: {k: [(m.P, m.N, np.zeros(len(m.P)), m.F) for l, m, a, b in c.low if (l, b, a) == (lvl, *k)] for k in G if k[1] in ('head', 'tail')}
    solid = {k: weld(*cat([(m.P, m.N, np.zeros(len(m.P)), m.F) for m, a, b in c.parts if (b, a) == k and not m.bar])) for k in G if k[1] in ('head', 'tail')}
    INSIDE = lambda P: (np.abs(P[:, 0]) < .80) & (P[:, 1] < 1.2) & (P[:, 2] < 1.0) & (P[:, 2] > -1.2)
    small = {k: big(m, .035) if k[1] == 'trim' and k[0] in ('body', 'door') else m for k, m in G.items()}                     # bolts and rivets are only there up close
    def level(budget, wheel, e0):                                                 # one error for the whole car, found so that it comes out at the budget
        few = {k: lamp(m, 900 if budget > 20000 else 240) if k[0] == 'steer' or budget > 20000 else cat([lamp(solid[k], 160)] + lamps('mid')[k]) for k, m in G.items() if k[1] in ('head', 'tail') or k[0] == 'steer'}; budget -= sum(len(m[3]) for m in few.values())
        body = {k: m for k, m in (G if budget > 20000 else small).items() if k[0] in ('body', 'door') and k not in few}; body = {k: split(m) if k[1] == 'trim' else [m] for k, m in body.items()}; lo, hi, best = e0 / 40, e0 * 40, None
        for _ in range(9):
            e = (lo * hi) ** .5; L = {k: thin(m, e * (.4 if k[1] in ('paint', 'glass') else 3)) for k, m in body.items()}; n = sum(len(m[3]) for m in L.values())
            if n > budget: lo = e
            else: hi = e; best = L
        best.update(few)
        for k, m in G.items():
            if k[0][:5] == 'wheel' or k[0][:3] == 'hub':
                e = .0004
                for _ in range(14):
                    q = simplify(m, e)
                    if len(q[3]) <= (wheel if k[0][0] == 'w' else wheel * .10): break
                    e *= 1.35
                best[k] = q
        return best, e
    rng = np.random.default_rng(1); D = unit(rng.normal(size=(24, 3)))
    HI, eh = level(getattr(c, 'hi', 30000), 2600, .001); MID, em = level(getattr(c, 'mid', 10500), 900, .003)
    T = np.vstack([m[0][m[3]].reshape(-1, 3) for k, m in MID.items() if k[0] in ('body', 'door') and k[1] in ('trim', 'paint')]); bvh = BVHTree.FromPolygons(T.tolist(), np.arange(len(T)).reshape(-1, 3).tolist())
    def write(L, g, glb):
        for (nd, k), (P, N, S, F) in L.items():
            occ = ao(P, N, bvh, D) if k == 'trim' and nd in ('body', 'door') else None; glb.put(nd + '.' + k, (P - np.array(piv.get(nd, (0, 0, 0))), N, S, F), occ)
    lo, hi = Glb(), Glb(); write(HI, G, hi); write(MID, G, lo)
    # far away: the whole car with its wheels, one mesh per material
    far = {}
    for (nd, k), m in G.items():
        if nd in ('body', 'door'):
            P, N, S, F = m
            if k == 'trim':                                                       # nobody sees the cabin from there
                t = INSIDE(P[F].mean(1)) & (P[F].mean(1)[:, 1] > .16); F = F[~t]; lift = 0
            elif k in ('glass', 'lens'): S = np.full(len(P), pal['gloss'] if k == 'glass' else pal['dark']); k = 'trim'
            far.setdefault(k, []).append((P, N, S, F))
        elif nd[:5] == 'wheel':
            e = .002
            while True:
                q = simplify(m, e, wn=.08)
                if len(q[3]) <= 330 or e > .05: break
                e *= 1.4
            if len(q[3]) > 420:
                d = np.zeros(q[3].size, np.uint32); n = mo.simplify_sloppy(d, q[3].astype(np.uint32).ravel().copy(), q[0].astype(np.float32).copy(order='C'), target_index_count=360 * 3, target_error=.2); u, inv = np.unique(d[:n], return_inverse=True); q = (q[0][u], q[1][u], q[2][u], inv.reshape(-1, 3))
            w = np.array(at['wF' if nd[-1] == 'F' else 'wR'])
            for s in (1, -1): far.setdefault('wheel', []).append((q[0] * [s, 1, s] + w * [s, 1, 1], q[1] * [s, 1, s], q[2], q[3]))
    W = cat(far.pop('wheel')); out = {}
    for k, L in far.items():
        m = weld(*cat(L), soft=.4 if k != 'paint' else 6)
        if k in ('head', 'tail'): out[k] = cat([lamp(solid[('body', k)], 70, .002)] + lamps('far')[('body', k)]); continue
        m = split(big(m, .13)) if k == 'trim' else [m]
        b = {'paint': 2100, 'trim': 1500, 'head': 60, 'tail': 90}[k]; e = .002
        while True:
            q = thin(m, e, .10)
            if len(q[3]) <= b or e > .06: break
            e *= 1.3
        out[k] = q
    out['trim'] = cat([out['trim'], W])
    for k, m in out.items(): lo.put('far.' + k, m)
    A = os.path.join(ROOT, '../assets/cars/'); n1, n2 = lo.save(A + name + '.glb'), hi.save(A + name + '_hi.glb'); fit, size = outline(MID, at); fit.update(at.get('fit', {})); I = json.load(open(IDX)); r3 = lambda v: [round(float(x), 3) for x in v]
    e = {'size': size, 'fit': fit, 'wF': r3(at['wF']), 'wR': r3(at['wR']), 'steer': r3(at['steer']), 'eye': r3(at['eye']), 'door': r3(at['door']), 'plateF': r3(at['plateF']), 'plateR': r3(at['plateR']), **{k: at[k] for k in ('sit', 'swing', 'pipes', 'screen') if k in at}}; I[name] = e
    open(IDX, 'w').write('{\n' + ',\n'.join(json.dumps(k) + ': ' + json.dumps(v, separators=(',', ':')) for k, v in I.items()) + '\n}\n')
    tot = lambda g: sum(v for k, v in g.tris.items() if not k.startswith('far')); print(name, f'{n1 // 1024}KB + {n2 // 1024}KB', 'mid', tot(lo), 'far', sum(v for k, v in lo.tris.items() if k.startswith('far')), 'hi', tot(hi), 'err', round(em, 4)); print('  ', lo.tris); print('  ', hi.tris); print('  ', {k: v for k, v in fit.items() if k != 'top'}, size)
if __name__ == '__main__':
    for n in [a for a in sys.argv[1:] if a[0] != '-']: run(n)
