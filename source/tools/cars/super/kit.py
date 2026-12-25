"""Shapes for our own supercars. Everything is plain numpy: a skin is a fine grid of points on a smooth surface, and panels, lamps,
windows and intakes are cut out of it along the zero line of a distance function, so every edge is clean and every normal exact.
Car space as in the game: +z is the nose, +x the driver's (left) side, y up, metres, z = 0 half way between the axles."""
import numpy as np
from scipy.interpolate import PchipInterpolator, CubicSpline
from scipy.ndimage import gaussian_filter1d

# ---------------------------------------------------------------- small maths
def ss(a, b, v): t = np.clip((np.asarray(v, float) - a) / (b - a), 0, 1); return t * t * t * (t * (6 * t - 15) + 10)
def g(v, w): return np.exp(-(np.asarray(v, float) / w) ** 2)                     # a round hump
def sabs(v, r): return np.sqrt(np.asarray(v, float) ** 2 + r * r) - r             # |v| with the kink rounded: a character line
def smax(a, b, r): d = a - b; return (a + b + np.sqrt(d * d + r * r)) / 2
def smin(a, b, r): d = a - b; return (a + b - np.sqrt(d * d + r * r)) / 2
def curve(pts, smooth=0):                                                         # y(z) through points, no overshoot; smooth: metres
    p = np.array(sorted(pts), float); f = PchipInterpolator(p[:, 0], p[:, 1], extrapolate=True)
    if not smooth: return lambda z: f(np.clip(z, p[0, 0], p[-1, 0]))
    x = np.linspace(p[0, 0] - 3 * smooth, p[-1, 0] + 3 * smooth, 1600); y = gaussian_filter1d(f(np.clip(x, p[0, 0], p[-1, 0])), smooth / (x[1] - x[0]), mode='nearest')
    return lambda z: np.interp(z, x, y)
def path(pts, n=400, closed=False, k=.5):                                         # centripetal Catmull-Rom through points
    p = np.array(pts, float); q = np.vstack([p[-1:], p, p[:2]]) if closed else np.vstack([2 * p[0] - p[1], p, 2 * p[-1] - p[-2]])
    out = []
    for i in range(1, len(q) - 2):
        a, b, c, d = q[i - 1:i + 3]; t0 = 0; t1 = t0 + max(np.linalg.norm(b - a), 1e-6) ** k; t2 = t1 + max(np.linalg.norm(c - b), 1e-6) ** k; t3 = t2 + max(np.linalg.norm(d - c), 1e-6) ** k
        t = np.linspace(t1, t2, 48, endpoint=False)[:, None]
        A1 = (t1 - t) / (t1 - t0) * a + (t - t0) / (t1 - t0) * b; A2 = (t2 - t) / (t2 - t1) * b + (t - t1) / (t2 - t1) * c; A3 = (t3 - t) / (t3 - t2) * c + (t - t2) / (t3 - t2) * d
        B1 = (t2 - t) / (t2 - t0) * A1 + (t - t0) / (t2 - t0) * A2; B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3
        out.append((t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2)
    out = np.vstack(out + [q[-2:-1]]); return resample(out, n)
def resample(p, n):
    s = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))]); t = np.linspace(0, s[-1], n)
    return np.stack([np.interp(t, s, p[:, k]) for k in range(p.shape[1])], 1)
def unit(v): return v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-12)

# ---------------------------------------------------------------- distance functions in 2D (negative inside)
def poly(pts, r=0, smooth=False):
    """distance to a closed outline; r rounds the corners by that radius; smooth draws a curve through the points"""
    p = np.array(pts, float)
    if smooth: p = path(p, 160, closed=True)[:-1]
    if r: p = offset(p, -r)
    a, b = p, np.roll(p, -1, 0); e = b - a; L = (e * e).sum(1) + 1e-12
    def f(u, v):
        q = np.stack([np.asarray(u, float).ravel(), np.asarray(v, float).ravel()], 1); best = np.full(len(q), 1e9); inside = np.zeros(len(q), bool)
        for i in range(len(a)):
            w = q - a[i]; t = np.clip(w @ e[i] / L[i], 0, 1); d = w - t[:, None] * e[i]; best = np.minimum(best, (d * d).sum(1))
            c = (a[i, 1] > q[:, 1]) != (b[i, 1] > q[:, 1])
            if c.any(): inside ^= c & (q[:, 0] < (b[i, 0] - a[i, 0]) * (q[:, 1] - a[i, 1]) / (b[i, 1] - a[i, 1] + 1e-15) + a[i, 0])
        d = np.sqrt(best); return (np.where(inside, -d, d) - r).reshape(np.shape(u))
    return f
def offset(p, d):                                                                 # moves every side of a convex-ish outline by d (negative: inwards)
    p = np.array(p, float); area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); sg = 1 if area > 0 else -1
    e = np.roll(p, -1, 0) - p; n = unit(np.stack([e[:, 1], -e[:, 0]], 1)) * sg; m = np.roll(n, 1, 0); b = n + m; k = d / np.maximum((b * n).sum(1), .35)
    return p + b * k[:, None]
def line(a, b, w):                                                                # a stripe of half width w along an open path
    pts = np.array([a, b], float) if b is not None else np.array(a, float); f = None
    A, B = pts[:-1], pts[1:]
    def f(u, v):
        q = np.stack([np.ravel(u), np.ravel(v)], 1); best = np.full(len(q), 1e9)
        for a, b in zip(A, B):
            e = b - a; t = np.clip((q - a) @ e / (e @ e + 1e-12), 0, 1); d = q - a - t[:, None] * e; best = np.minimum(best, (d * d).sum(1))
        return (np.sqrt(best) - w).reshape(np.shape(u))
    return f

# ---------------------------------------------------------------- meshes
class Mesh:
    bar = False                                                                   # part of a bar of light, which has simpler twins for further away
    def __init__(s, P, F, N=None, **A):
        s.P = np.asarray(P, float); s.F = np.asarray(F, int).reshape(-1, 3); s.A = {k: np.asarray(v, float) for k, v in A.items()}
        s.N = normals(s.P, s.F) if N is None else np.asarray(N, float)
    def compact(s):
        u, inv = np.unique(s.F, return_inverse=True); return Mesh(s.P[u], inv.reshape(-1, 3), s.N[u], **{k: v[u] for k, v in s.A.items()})
    def copy(s): return Mesh(s.P.copy(), s.F.copy(), s.N.copy(), **{k: v.copy() for k, v in s.A.items()})
    def move(s, d): m = s.copy(); m.P = m.P + np.asarray(d, float); return m
    def out(s, d): m = s.copy(); m.P = m.P + m.N * np.asarray(d, float).reshape(-1, 1) if np.ndim(d) else m.P + m.N * d; return m
    def flip(s): m = s.copy(); m.F = m.F[:, ::-1]; m.N = -m.N; return m
    def mirror(s): m = s.copy(); m.P = m.P * [-1, 1, 1]; m.N = m.N * [-1, 1, 1]; m.F = m.F[:, ::-1]; m.bar = s.bar; return m
    def rot(s, ax, a, at=(0, 0, 0)):
        c, q = np.cos(a), np.sin(a); R = {'x': [[1, 0, 0], [0, c, -q], [0, q, c]], 'y': [[c, 0, q], [0, 1, 0], [-q, 0, c]], 'z': [[c, -q, 0], [q, c, 0], [0, 0, 1]]}[ax]; R = np.array(R)
        m = s.copy(); m.P = (m.P - at) @ R.T + at; m.N = m.N @ R.T; return m
    def scale(s, k): k = np.broadcast_to(np.asarray(k, float), 3); m = s.copy(); m.P = m.P * k; m.N = unit(m.N / k); m.F = m.F[:, ::-1] if np.prod(k) < 0 else m.F; return m
    @property
    def n(s): return len(s.F)
def normals(P, F, angle=None):
    f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); N = np.zeros_like(P)
    for k in range(3): np.add.at(N, F[:, k], f)
    return unit(N)
def join(ms):
    ms = [m for m in ms if m is not None and m.n]; P, N, F, o = [], [], [], 0
    keys = set.intersection(*[set(m.A) for m in ms]) if ms else set()
    for m in ms: P.append(m.P); N.append(m.N); F.append(m.F + o); o += len(m.P)
    if not ms: return Mesh(np.zeros((0, 3)), np.zeros((0, 3), int), np.zeros((0, 3)))
    return Mesh(np.vstack(P), np.vstack(F), np.vstack(N), **{k: np.concatenate([m.A[k] for m in ms]) for k in keys})
def flat(m):                                                                      # hard edges everywhere
    P = m.P[m.F].reshape(-1, 3); F = np.arange(len(P)).reshape(-1, 3); f = unit(np.cross(P[1::3] - P[0::3], P[2::3] - P[0::3])); return Mesh(P, F, np.repeat(f, 3, 0))
def crisp(m, deg=32):                                                             # smooth normals, but not across edges sharper than deg
    P, F = m.P, m.F; f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); fn = unit(f); key = np.round(P * 2e4).astype(np.int64)
    _, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); at = {}; 
    for t in range(len(F)):
        for v in F[t]: at.setdefault(inv[v], []).append(t)
    c = np.cos(np.radians(deg)); Q = P[F].reshape(-1, 3); N = np.zeros_like(Q)
    for t in range(len(F)):
        for k in range(3): L = np.array(at[inv[F[t, k]]]); L = L[fn[L] @ fn[t] > c]; N[t * 3 + k] = f[L].sum(0)
    return Mesh(Q, np.arange(len(Q)).reshape(-1, 3), unit(N))

def gridmesh(X, out=None, wrap=None, **A):
    """X[i, j] points of a surface; normals from the grid itself. out: a point inside, used to turn the normals outwards"""
    n, m = X.shape[:2]; du, dv = np.gradient(X, axis=0), np.gradient(X, axis=1); N = unit(np.cross(du, dv))
    bad = np.linalg.norm(np.cross(du, dv), axis=-1) < 1e-12
    if bad.any():
        from scipy.ndimage import distance_transform_edt as edt
        i = edt(bad, return_distances=False, return_indices=True); N = N[tuple(i)]
    i = np.arange(n * m).reshape(n, m); a, b, c, d = i[:-1, :-1].ravel(), i[1:, :-1].ravel(), i[1:, 1:].ravel(), i[:-1, 1:].ravel()
    F = np.concatenate([np.stack([a, b, c], 1), np.stack([a, c, d], 1)]); M = Mesh(X.reshape(-1, 3), F, N.reshape(-1, 3), **{k: np.broadcast_to(v, (n, m)).ravel() for k, v in A.items()})
    if out is not None:
        s = ((M.P - np.asarray(out, float)) * M.N).sum(1).mean()
        if s < 0: M = M.flip()
    p = M.P[M.F]; ar = np.linalg.norm(np.cross(p[:, 1] - p[:, 0], p[:, 2] - p[:, 0]), axis=1); M.F = M.F[ar > 1e-10]; return M

def clip(m, f):
    """cuts m along f = 0. Returns (part with f < 0, part with f > 0, seam of the first, seam of the second); a seam is [[i, j, k]]: edge and the corner behind it"""
    f = np.where(np.abs(f) < 1e-7, 1e-7, f); s = f < 0; t = s[m.F]; c = t.sum(1); Fi, Fo = [m.F[c == 3]], [m.F[c == 0]]; mix = m.F[(c == 1) | (c == 2)]
    if not len(mix):
        A, B = Mesh(m.P, Fi[0], m.N, **m.A), Mesh(m.P, Fo[0], m.N, **m.A); return A.compact(), B.compact(), np.zeros((0, 3), int), np.zeros((0, 3), int)
    one = s[mix].sum(1) == 1; lone = np.where(one, np.argmax(s[mix], 1), np.argmin(s[mix], 1)); r = np.arange(len(mix))
    a, b, d = mix[r, lone], mix[r, (lone + 1) % 3], mix[r, (lone + 2) % 3]
    E = np.concatenate([np.stack([a, b], 1), np.stack([a, d], 1)]); Es = np.sort(E, 1); u, inv = np.unique(Es, axis=0, return_inverse=True); inv = inv.ravel()
    t = (f[u[:, 0]] / (f[u[:, 0]] - f[u[:, 1]]))[:, None]; mixv = lambda q: q[u[:, 0]] * (1 - (t if q.ndim > 1 else t[:, 0])) + q[u[:, 1]] * (t if q.ndim > 1 else t[:, 0])
    n0 = len(m.P); P = np.vstack([m.P, mixv(m.P)]); N = np.vstack([m.N, unit(mixv(m.N))]); A = {k: np.concatenate([v, mixv(v)]) for k, v in m.A.items()}
    p, q = n0 + inv[:len(mix)], n0 + inv[len(mix):]
    tip = np.stack([a, p, q], 1); quad = np.concatenate([np.stack([p, b, d], 1), np.stack([p, d, q], 1)]); two = np.concatenate([one, one])
    Fi = np.concatenate([Fi[0], tip[one], quad[~two]]); Fo = np.concatenate([Fo[0], tip[~one], quad[two]])
    st, sq = np.stack([p, q, a], 1), np.stack([q, p, b], 1); si = np.concatenate([st[one], sq[~one]]); so = np.concatenate([st[~one], sq[one]])
    def pack(F, S):
        U, iv = np.unique(np.concatenate([F.ravel(), S.ravel()]), return_inverse=True); iv = iv.ravel(); k = F.size
        return Mesh(P[U], iv[:k].reshape(-1, 3), N[U], **{q: v[U] for q, v in A.items()}), iv[k:].reshape(-1, 3)
    A1, S1 = pack(Fi, si); B1, S2 = pack(Fo, so); return A1, B1, S1, S2
def lip(m, seam, d, bend=0):
    """the edge of a panel folded over: a strip from the seam along d (one vector, one per vertex, or a depth along the inward normal), facing the gap"""
    if not len(seam): return None
    D = -m.N * d if np.isscalar(d) else np.broadcast_to(np.asarray(d, float), m.P.shape)
    i, j, k = seam.T; a, b = m.P[i], m.P[j]; keep = np.linalg.norm(b - a, axis=1) > 1e-7; i, j, k, a, b = i[keep], j[keep], k[keep], a[keep], b[keep]
    n = np.cross(b - a, D[i] + D[j]); s = np.sign((n * (a - m.P[k])).sum(1)); n = n * s[:, None]; V = np.zeros_like(m.P); np.add.at(V, i, n); np.add.at(V, j, n); V = unit(V)
    u, inv = np.unique(np.concatenate([i, j]), return_inverse=True); inv = inv.ravel(); I, J = inv[:len(i)], inv[len(i):]; o = len(u)
    P = np.vstack([m.P[u], m.P[u] + D[u]]); N = np.vstack([V[u], V[u]]); F = np.concatenate([np.stack([I, J, J + o], 1), np.stack([I, J + o, I + o], 1)])
    fn = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]); w = (fn * N[F[:, 0]]).sum(1) < 0; F[w] = F[w][:, ::-1]
    return Mesh(P, F, N)

def finer(m, size):                                                                # splits triangles until no edge is longer than size
    while True:
        P, F = m.P, m.F; e = np.stack([np.linalg.norm(P[F[:, k]] - P[F[:, (k + 1) % 3]], axis=1) for k in range(3)], 1); big = e.max(1) > size
        if not big.any(): return m
        k = e.argmax(1)[big]; T = F[big]; r = np.arange(len(T)); a, b, c = T[r, k], T[r, (k + 1) % 3], T[r, (k + 2) % 3]; n = len(P); mix = lambda q: (q[a] + q[b]) / 2; i = n + r
        m = Mesh(np.vstack([P, mix(P)]), np.vstack([F[~big], np.stack([a, i, c], 1), np.stack([i, b, c], 1)]), np.vstack([m.N, unit(mix(m.N))]), **{q: np.concatenate([v, mix(v)]) for q, v in m.A.items()})

# ---------------------------------------------------------------- simple solids
def rbox(w, h, d, r=.01, at=(0, 0, 0), rx=0, ry=0, rz=0, k=2):
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4); q = np.array([w, h, d]) / 2 - r; ms = []; e = np.linspace(-1, 1, 2 * k); e = np.concatenate([-1 + 0 * e[:0], e])
    t = np.concatenate([np.linspace(-1, -.0001, k + 1), np.linspace(.0001, 1, k + 1)])
    for ax in range(3):
        for s in (-1, 1):
            U, V = np.meshgrid(t, t, indexing='ij'); D = np.zeros(U.shape + (3,)); D[..., ax] = s; D[..., (ax + 1) % 3] = np.tan(U * np.pi / 4); D[..., (ax + 2) % 3] = np.tan(V * np.pi / 4)
            n = unit(D); c = np.stack([np.sign(D[..., i]) * q[i] for i in range(3)], -1); P = c + n * r; M = gridmesh(P, (0, 0, 0)); M.N = n.reshape(-1, 3); ms.append(M)
    m = join(ms)
    if rx: m = m.rot('x', rx)
    if rz: m = m.rot('z', rz)
    if ry: m = m.rot('y', ry)
    return m.move(at)
def lathe(prof, seg=48, a0=0, a1=2 * np.pi, hard=True):                            # profile of (x, r) turned round the x axis
    p = np.array(prof, float); t = np.linspace(a0, a1, seg + 1); ms = []; runs = []
    if hard:                                                                       # split where the profile bends sharply
        d = unit(np.diff(p, axis=0)); cut = [0] + [i + 1 for i in range(len(d) - 1) if d[i] @ d[i + 1] < .82] + [len(p) - 1]; runs = [p[a:b + 1] for a, b in zip(cut, cut[1:])]
    else: runs = [p]
    for q in runs:
        dq = unit(np.gradient(q, axis=0)) if len(q) > 1 else q; X = np.stack([np.repeat(q[:, :1], seg + 1, 1), q[:, 1:] * np.cos(t), q[:, 1:] * np.sin(t)], -1)
        N = np.stack([np.repeat(-dq[:, 1:], seg + 1, 1), dq[:, :1] * np.cos(t), dq[:, :1] * np.sin(t)], -1); M = gridmesh(X); f = np.cross(M.P[M.F[:, 1]] - M.P[M.F[:, 0]], M.P[M.F[:, 2]] - M.P[M.F[:, 0]])
        M.N = N.reshape(-1, 3)
        if (f * M.N[M.F[:, 0]]).sum() < 0: M.F = M.F[:, ::-1]
        ms.append(M)
    return join(ms)                                                               # profile listed with increasing x: normals point away from the axis
def cyl(r, w, seg=32, at=(0, 0, 0), ax='x', r2=None, bev=0):
    r2 = r if r2 is None else r2; b = bev; m = lathe([[-w / 2, 1e-4], [-w / 2, r - b], [-w / 2 + b, r], [w / 2 - b, r2], [w / 2, r2 - b], [w / 2, 1e-4]] if b else [[-w / 2, 1e-4], [-w / 2, r], [w / 2, r2], [w / 2, 1e-4]], seg)
    if ax == 'z': m = m.rot('y', -np.pi / 2)
    if ax == 'y': m = m.rot('z', np.pi / 2)
    return m.move(at)
def ring(R, r, seg=48, k=10, ax='x', at=(0, 0, 0)):
    a, b = np.linspace(0, 2 * np.pi, seg + 1), np.linspace(0, 2 * np.pi, k + 1); A, B = np.meshgrid(a, b, indexing='ij'); X = np.stack([r * np.sin(B), (R + r * np.cos(B)) * np.cos(A), (R + r * np.cos(B)) * np.sin(A)], -1)
    n = np.stack([np.sin(B), np.cos(B) * np.cos(A), np.cos(B) * np.sin(A)], -1); m = gridmesh(X); f = np.cross(m.P[m.F[:, 1]] - m.P[m.F[:, 0]], m.P[m.F[:, 2]] - m.P[m.F[:, 0]]); m.N = n.reshape(-1, 3)
    if (f * m.N[m.F[:, 0]]).sum() < 0: m.F = m.F[:, ::-1]
    if ax == 'z': m = m.rot('y', -np.pi / 2)
    if ax == 'y': m = m.rot('z', np.pi / 2)
    return m.move(at)
def tube(pts, r, k=10, n=48, caps=True):
    p = path(pts, n) if len(pts) > 2 else np.linspace(pts[0], pts[1], 2); t = unit(np.gradient(p, axis=0)); up = np.array([0, 1, 0.]) if abs(t[0, 1]) < .9 else np.array([1., 0, 0]); R = np.broadcast_to(r, len(p)); N, B = [], []
    for i in range(len(p)): b = unit(np.cross(t[i], up)); q = np.cross(b, t[i]); up = q; N.append(q); B.append(b)
    N, B = np.array(N), np.array(B); a = np.linspace(0, 2 * np.pi, k + 1); D = N[:, None] * np.cos(a)[None, :, None] + B[:, None] * np.sin(a)[None, :, None]; m = gridmesh(p[:, None] + D * R[:, None, None]); f = np.cross(m.P[m.F[:, 1]] - m.P[m.F[:, 0]], m.P[m.F[:, 2]] - m.P[m.F[:, 0]]); m.N = D.reshape(-1, 3)
    if (f * m.N[m.F[:, 0]]).sum() < 0: m.F = m.F[:, ::-1]
    if not caps: return m
    out = [m]
    for i, s in ((0, -1), (-1, 1)):
        q = p[i] + D[i] * R[i]; P = np.vstack([p[i], q]); F = np.array([[0, j, j + 1] for j in range(1, k + 1)]); c = Mesh(P, F, np.repeat((t[i] * s)[None], len(P), 0))
        if (np.cross(P[2] - P[1], P[1] - P[0]) @ (t[i] * s)) > 0: c.F = c.F[:, ::-1]
        fn = np.cross(P[c.F[0, 1]] - P[c.F[0, 0]], P[c.F[0, 2]] - P[c.F[0, 0]])
        if fn @ (t[i] * s) < 0: c.F = c.F[:, ::-1]
        out.append(c)
    return join(out)
def plate(pts, th, ax='x', at=0, bev=.004):
    """a flat outline (2D) with thickness th and small bevels; ax: the direction of the thickness. x: points are (z, y); y: (x, z); z: (x, y)"""
    from mathutils.geometry import tessellate_polygon
    from mathutils import Vector
    p = np.array(pts, float); area = np.sum(p[:, 0] * np.roll(p[:, 1], -1) - np.roll(p[:, 0], -1) * p[:, 1]); p = p if area > 0 else p[::-1]; b = min(bev, th * .45); q = offset(p, -b) if b else p
    tri = np.array(tessellate_polygon([[Vector((x, y, 0)) for x, y in q]])); n = len(p); ms = []
    e = np.roll(p, -1, 0) - p; en = unit(np.stack([e[:, 1], -e[:, 0]], 1))
    def cap(s):
        P = np.column_stack([q, np.full(n, s * th / 2)]); F = tri.copy(); f = np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]])[:, 2] * s < 0; F[f] = F[f][:, ::-1]; return Mesh(P, F, np.repeat([[0, 0, s]], n, 0))
    ms += [cap(1), cap(-1)]
    def band(a, za, c, zc, nz):
        i = np.arange(n); j = (i + 1) % n; P = np.stack([np.column_stack([a, np.full(n, za)])[i], np.column_stack([a, np.full(n, za)])[j], np.column_stack([c, np.full(n, zc)])[j], np.column_stack([c, np.full(n, zc)])[i]], 1).reshape(-1, 3)
        N = np.repeat(unit(np.column_stack([en, np.full(n, nz)])), 4, 0); k = np.arange(n)[:, None] * 4; F = np.concatenate([k + [0, 1, 2], k + [0, 2, 3]]); f = (np.cross(P[F[:, 1]] - P[F[:, 0]], P[F[:, 2]] - P[F[:, 0]]) * N[F[:, 0]]).sum(1) < 0; F[f] = F[f][:, ::-1]; return Mesh(P, F, N)
    ms.append(band(p, -th / 2 + b, p, th / 2 - b, 0))
    if b: ms += [band(p, th / 2 - b, q, th / 2, 1), band(p, -th / 2 + b, q, -th / 2, -1)]
    m = join(ms); u, v, w = m.P.T; nu, nv, nw = m.N.T
    if ax == 'x': m.P, m.N = np.stack([w, v, u], 1), np.stack([nw, nv, nu], 1); m.F = m.F[:, ::-1]
    elif ax == 'y': m.P, m.N = np.stack([u, w, v], 1), np.stack([nu, nw, nv], 1); m.F = m.F[:, ::-1]
    return m.move({'x': (at, 0, 0), 'y': (0, at, 0), 'z': (0, 0, at)}[ax] if np.isscalar(at) else at)

# ---------------------------------------------------------------- the two big skins of a car (left half; the right one is its mirror image)
def body(plan, ys, yb, side, spine, bumps, crown=2.2, tip=(.28, .28), n=(460, 74, 64), soft=(.012, 10), plansmooth=.03, ends=None):
    """plan: (x, z) from the middle of the nose round the side to the middle of the tail, at shoulder height. ys/yb(x, z): height of the shoulder and
    of the bottom edge. side(z, y, t, x, s): metres outwards. spine(z): the middle line of bonnet and deck. bumps(x, z): wings and creases on top"""
    c = path(plan, 1400); d = np.linalg.norm(c[1] - c[0]); w = plansmooth / d
    e = np.vstack([c[:0:-1] * [-1, 1], c, c[-2::-1] * [-1, 1]]); c = np.stack([gaussian_filter1d(e[:, k], w) for k in (0, 1)], 1)[len(c) - 1:2 * len(c) - 1]; c[0, 0] = c[-1, 0] = 0
    # more points where the plan turns or where the ends are
    c = resample(c, n[0]); x, z = c.T; tg = unit(np.gradient(c, axis=0)); nx, nz = -tg[:, 1], tg[:, 0]; nx, nz = (nx, nz) if nx[len(nx) // 2] > 0 else (-nx, -nz); nx[0] = nx[-1] = 0; nz[0], nz[-1] = 1, -1
    t = np.linspace(0, 1, n[1])[None]; Y0, Y1 = yb(x, z)[:, None], ys(x, z)[:, None]; Y = Y0 + (Y1 - Y0) * t; X_, Z_ = x[:, None], z[:, None]; s = np.linspace(0, 1, n[0])[:, None]
    off = side(np.broadcast_to(Z_, Y.shape), Y, np.broadcast_to(t, Y.shape), np.broadcast_to(X_, Y.shape), np.broadcast_to(s, Y.shape)); B = np.stack([np.maximum(0, X_ + nx[:, None] * off), Y, Z_ + nz[:, None] * off], -1); B[0, :, 0] = B[-1, :, 0] = 0
    a = np.linspace(0, 1, n[2] + 1)[1:][None] ** 1.15; E = B[:, -1]; zF, zR = E[:, 2].max(), E[:, 2].min(); L = zF - zR; cz = zR + tip[1] + (E[:, 2] - zR) * (L - tip[0] - tip[1]) / L
    tx = E[:, :1] * (1 - a); tz = E[:, 2:3] + (cz[:, None] - E[:, 2:3]) * a; m = crown(a) if callable(crown) else 1 - (1 - a) ** crown; ty = E[:, 1:2] * (1 - m) + spine(tz) * m + bumps(tx, tz) * ss(0, .16, a)
    G = np.concatenate([B, np.stack([tx, ty, tz], -1)], 1); j = n[1] - 1; W = max(2, int(soft[0] / .008) + 2)
    for _ in range(soft[1]):
        q = G.copy(); k = np.arange(max(1, j - W), j + W + 1); ww = (1 - np.abs(k - j) / (W + 1))[None, :, None]; G[:, k] = q[:, k] * (1 - ww * .5) + (q[:, k - 1] + q[:, k + 1]) * ww * .25
    M = gridmesh(G, (0, .5, 0), v=np.concatenate([np.linspace(0, 1, n[1]), 1 + a.ravel()])[None], along=s)
    mid = np.abs(M.P[:, 0]) < 1e-6; M.N[mid, 0] = 0; M.N = unit(M.N); return M

def canopy(zs, base, height, width, tumble, power=3.2, bow=lambda z: 0 * z, nt=90, nz=300, lean=lambda z: 0 * z):
    """the glasshouse: at every z a cross-section base(z) + height(z) high and width(z) half wide; power: 2 round, 4 boxy. bow: how far the edges lie behind the middle"""
    Z = np.linspace(zs[0], zs[1], nz); th = np.linspace(0, np.pi / 2, 700); rows = []; H = []
    for z in Z:
        h, w, p = max(1e-4, float(height(z))), max(1e-4, float(width(z))), float(power(z)) if callable(power) else power
        x, y = np.cos(th) ** (2 / p), np.sin(th) ** (2 / p); x = x * (1 - float(tumble(z)) * y); q = resample(np.stack([w * x, h * y], 1), nt)
        rows.append(np.stack([q[:, 0], float(base(z)) + q[:, 1], z - float(bow(z)) * (q[:, 0] / w) ** 2], 1)); H.append(q[:, 1] / h)
    X = np.array(rows); X[:, -1, 0] = 0; M = gridmesh(X, (0, .3, 0), h=np.array(H), t=np.linspace(0, 1, nt)[None]); mid = np.abs(M.P[:, 0]) < 1e-6; M.N[mid, 0] = 0; M.N = unit(M.N); return M
