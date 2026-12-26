"""One supercar as a list of parts: (mesh, material, node). The skins are the left half; every cut is made there and mirrored at the end."""
import numpy as np
from kit import *

# name: (linear r, g, b, metal, rough) of the shared trim material; paint, glass, lens, head and tail are materials of their own
SW = {
    'black': (.012, .012, .013, 0, .5), 'gloss': (.012, .012, .014, 0, .1), 'matt': (.02, .02, .021, 0, .85), 'carbon': (.03, .031, .034, .3, .28), 'rubber': (.014, .014, .014, 0, .86),
    'steel': (.5, .51, .52, 1, .35), 'alu': (.67, .67, .68, .9, .25), 'dark': (.07, .072, .078, 1, .32), 'disc': (.3, .29, .28, 1, .4), 'ti': (.36, .31, .3, 1, .3), 'chrome': (.8, .8, .8, 1, .08),
    'leather': (.025, .025, .027, 0, .55), 'suede': (.03, .03, .033, 0, .9), 'cream': (.52, .42, .3, 0, .6), 'tan': (.3, .13, .05, 0, .6), 'red': (.5, .012, .01, 0, .3), 'copper': (.72, .27, .1, 1, .28), 'teal': (.0, .2, .23, .1, .35),
    'white': (.8, .8, .78, 0, .25), 'orange': (.8, .16, .01, 0, .3), 'mirror': (.9, .9, .9, 1, .04), 'dkred': (.12, .004, .004, 0, .2), 'amber': (.7, .22, .01, 0, .2),
    'brass': (.60, .36, .13, 1, .24), 'pearl': (.62, .80, .78, .35, .14), 'plum': (.09, .016, .035, 0, .6),
}
SPECIAL = ('paint', 'glass', 'lens', 'head', 'tail')

class Car:
    def __init__(s, name): s.name, s.parts, s.skin, s.at, s.low = name, [], [], {}, []
    def add(s, mat, *ms, node='body', sym=False):
        for m in ms:
            if m is None or not m.n: continue
            if node == 'door' and sym: s.parts += [(m, mat, 'door'), (m.mirror(), mat, 'body')]                       # the driver's door moves, its twin on the other side is part of the body
            else: s.parts += [(m, mat, node)] + ([(m.mirror(), mat, node)] if sym else [])
    # ---- cutting
    def layer(s, src, mesh): s.skin.append(dict(src=src, m=mesh, node='body'))
    def cut(s, f, gap=0, depth=.02, lipmat='paint', edge=None, src=None, where=None, both=False):
        """takes the region f < 0 out of the skin and hands it back as [(mesh, node, src)]; the edge that is left is folded inwards by depth"""
        got, keep = [], []
        for p in s.skin:
            if (src and p['src'] != src) or (where and not where(p)): keep.append(p); continue
            v = f(p['m']); 
            if v.min() > gap: keep.append(p); continue
            _, out, _, seam = clip(p['m'], v - gap / 2); inn, _, seam2, _ = clip(p['m'], v + gap / 2)
            if out.n: keep.append(dict(p, m=out)); s.put(lipmat, lip(out, seam, depth if edge is None else edge), p['node'])
            if inn.n:
                got.append(dict(p, m=inn))
                if both: s.put(lipmat, lip(inn, seam2, depth if edge is None else edge), p['node'])
        s.skin = keep; return got
    def put(s, mat, m, node): s.add(mat, m, node=node, sym=True)
    def split(s, mesh, f): a, b, sa, sb = clip(mesh, f); return a, b, sa, sb
    def finish(s, mat='paint'):
        for p in s.skin: s.put(p.get('mat', mat), p['m'], p['node'])
        s.skin = []
    # ---- wheels: hub at the origin, outer face towards +x
    def wheel(s, node, R, W, rim, spokes, mat='dark', lipm='alu', tread=True, disc=.72, cal='red', calnode=None, front=True):
        h = W / 2; ri = rim; b = .028
        s.add('rubber', lathe([[-h + .012, ri - .004], [-h - .004, ri + .02], [-h - .006, (ri + R) / 2], [-h + b * .8, R - .012], [-h + b * 1.7, R - .001], [-h * .3, R], [h * .3, R], [h - b * 1.7, R - .001], [h - b * .8, R - .012], [h + .006, (ri + R) / 2], [h + .004, ri + .02], [h - .012, ri - .004]], 56), node=node)
        for x in ((-.3, 0, .3) if tread else ()): s.add('black', lathe([[x * W * .95 - .005, R + .0006], [x * W * .95 + .005, R + .0006]], 48), node=node)
        s.add(lipm, lathe([[h - .02, ri - .016], [h - .006, ri - .012], [h - .002, ri - .002], [h - .012, ri + .002]], 56), node=node)       # rim flange
        s.add(mat, lathe([[-h + .02, ri - .012], [h - .02, ri - .014]], 48).flip(), node=node)                                             # barrel, seen from outside through the spokes
        s.add('matt', lathe([[-h + .03, .05], [-h + .031, ri - .013]], 36), node=node); s.add('matt', lathe([[-h + .024, .05], [-h + .0241, ri - .013]], 36).flip(), node=node)
        for m, me in spokes(R, W, ri): s.add(m, me, node=node)
        # disc brake: behind the spokes. The calliper sits on the hub, which steers but does not turn
        rd = ri * disc / .72 * .84; x0 = h - .105; s.add('disc', cyl(rd, .026, 48, at=(x0, 0, 0), bev=.002), node=node); s.add('dark', cyl(rd * .5, .03, 28, at=(x0 + .004, 0, 0)), node=node)
        for k in range(20): a = k / 20 * 2 * np.pi; s.add('black', cyl(.0055, .0275, 6, at=(x0, np.cos(a + .1) * rd * .7, np.sin(a + .1) * rd * .7)), node=node); s.add('black', cyl(.0055, .0275, 6, at=(x0, np.cos(a) * rd * .86, np.sin(a) * rd * .86)), node=node)
        a0 = (.45 if front else np.pi - .45) - .42; arc = lambda r0, r1, w, d=0: lathe([[-w / 2, r0], [-w / 2, r1], [w / 2, r1], [w / 2, r0], [-w / 2, r0]], 12, np.pi / 2 - a0 - .84 - d, np.pi / 2 - a0 + d)
        hub = calnode; C = arc(rd * .62, rd * 1.045, .088).move((x0, 0, 0)); s.add(cal, crisp(C, 40), node=hub)
        for e in (np.pi / 2 - a0 - .84, np.pi / 2 - a0): s.add(cal, plate([[rd * .62 * np.sin(e) - .001, rd * .62 * np.cos(e)], [rd * 1.045 * np.sin(e) - .001, rd * 1.045 * np.cos(e)], [rd * 1.045 * np.sin(e) + .001, rd * 1.045 * np.cos(e)], [rd * .62 * np.sin(e) + .001, rd * .62 * np.cos(e)]], .088, 'x', x0, 0), node=hub)

def blade(r0, r1, w0, w1, x0, x1, th, a=0, sweep=0, n=8, crown=.004):
    """one spoke: from radius r0 to r1, w0 to w1 wide, its face from x0 to x1, th deep; a: where on the wheel; sweep: how far the outer end lies ahead"""
    r = np.linspace(r0, r1, n); t = (r - r0) / (r1 - r0); c = a + sweep * t ** 1.5; w = w0 + (w1 - w0) * t; x = x0 + (x1 - x0) * t ** 1.4; u = np.linspace(-1, 1, 7); prof = [(-1, -1)] + [(q, 0) for q in u] + [(1, -1)]
    X = []
    for q, d in prof: X.append(np.stack([x + (crown * (1 - q * q) if d == 0 else -th), r * np.cos(c) - q * w / 2 * np.sin(c), r * np.sin(c) + q * w / 2 * np.cos(c)], 1))
    X = np.array(X); m = gridmesh(X, (-.1, np.cos(a) * (r0 + r1) / 2, np.sin(a) * (r0 + r1) / 2)); return crisp(m, 40)

# ---------------------------------------------------------------- what every car needs
def arch(zc, yc, r):                                                              # the opening round a wheel, straight down below the axle
    def f(m): z, y = m.P[:, 2] - zc, m.P[:, 1] - yc; return np.where(y > 0, np.hypot(z, y), np.abs(z)) - r
    return f
def side(f): return lambda m: f(m.P[:, 2], m.P[:, 1])
def topv(f): return lambda m: f(np.abs(m.P[:, 0]), m.P[:, 2])
def frontv(f): return lambda m: f(np.abs(m.P[:, 0]), m.P[:, 1])
def lim(f, *q):                                                                   # keeps a cut to one side of planes: ('z', '>', 1.8)
    def h(m):
        v = f(m)
        for ax, op, k in q: a = m.P[:, 'xyz'.index(ax)]; v = np.maximum(v, (k - a) if op == '>' else (a - k))
        return v
    return h

class Glasshouse:
    """the same shape as kit.canopy, but as a function: negative inside. Used to open the body under it and to trim its foot"""
    def __init__(s, zs, base, height, width, tumble, power, bow): s.zs, s.base, s.height, s.width, s.tumble, s.power, s.bow = zs, base, height, width, tumble, power if callable(power) else (lambda z: power + 0 * z), bow
    def mesh(s, **k): return canopy(s.zs, s.base, s.height, s.width, s.tumble, s.power, s.bow, **k)
    def at(s, P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; z0 = z.copy()
        for _ in range(12): z0 = z + s.bow(z0) * np.clip(x / np.maximum(s.width(z0), .05), 0, 1.1) ** 2
        lo, hi = sorted(s.zs); w, h, b, p = s.width(z0), np.maximum(s.height(z0), 1e-3), s.base(z0), s.power(z0); v = np.clip((y - b) / h, 0, 3); X = x / np.maximum(w * (1 - s.tumble(z0) * np.minimum(v, 1)), .03)
        q = (np.clip(X, 0, 3) ** p + v ** p) ** (1 / p) - 1; return np.maximum(q * .45, np.maximum(lo - z0, z0 - hi))
def seat_glass(c, B, K, G, tuck=.02, seal='black'):
    """opens the body under the glasshouse and cuts the glasshouse off where it meets the body"""
    from scipy.interpolate import LinearNDInterpolator
    top = B.A['v'] >= .985; f = LinearNDInterpolator(B.P[top][:, [0, 2]], B.P[top][:, 1]); f2 = lambda P: np.nan_to_num(f(np.abs(P[:, 0]), P[:, 2]), nan=-9)
    n = len(c.parts); c.cut(lambda m: np.where(m.A['v'] > .97, G.at(m.P) + tuck, 1), src='body', depth=.03, lipmat=seal)
    for m, mat, _ in c.parts[n::2]: m.A = {k: 0 * m.P[:, 0] for k in ('v', 'along', 'h', 't')}; c.skin.append(dict(src='seal', m=m, node='body', mat=seal))      # the rubber round the glass opens with the door
    del c.parts[n:]; got = c.cut(lambda m: m.P[:, 1] - f2(m.P) + .004, src='cab', depth=.001, lipmat=seal); c.deck, c.G = f2, G; return got
def tidy(c, n, gap=.014):
    """parts of the cabin (from the nth on) that would stick out through the glass or the bodywork are trimmed off just inside it"""
    out = []
    for m, mat, node in c.parts[n:]:
        if node == 'steer': out.append((m, mat, node)); continue
        f = np.minimum(c.G.at(m.P) + gap, m.P[:, 1] - c.deck(m.P) + gap)
        if f.max() <= 0: out.append((m, mat, node)); continue
        m = finer(m, .05); f = np.minimum(c.G.at(m.P) + gap, m.P[:, 1] - c.deck(m.P) + gap); a = clip(m, f)[0]
        if a.n: out.append((a, mat, node))
    c.parts[n:] = out
def recess(c, pieces, depth, wall='black', floor='matt', back=None):              # what is behind an opening: the same skin pushed in
    for p in pieces: m = p['m'].move((0, 0, back)) if back is not None else p['m'].out(-depth); c.put(floor, m, p['node'])
def skirt_line(B, v=0.0):                                                         # the bottom edge of the skin: (x, z) from nose to tail
    k = np.abs(B.A['v'] - v) < 1e-9; o = np.argsort(B.A['along'][k]); return B.P[k][o][:, [0, 2]], B.P[k][o][:, 1]
def nose_z(B, y, front=True):
    k = (B.A['along'] == (0 if front else 1)) & (B.A['v'] <= 1); P = B.P[k]; o = np.argsort(P[:, 1]); return float(np.interp(y, P[o, 1], P[o, 2]))
def floorpan(c, B, y=None, mat='matt', tuck=.02):
    q, h = skirt_line(B); X = np.stack([np.stack([q[:, 0] * k, h + .004, q[:, 1]], 1) for k in np.linspace(1, 0, 8)], 1); m = gridmesh(X); m = m.flip() if m.N[:, 1].mean() > 0 else m; c.add(mat, m, sym=True)
def wells(c, r, x0=(.56, .56), x1=.95):
    X0 = x0
    for w in ('F', 'R'):
        x0 = X0[w == 'R']; x, y, z = c.at['w' + w]; rr = r[0 if w == 'F' else 1]; t = np.linspace(-np.pi / 2 - .5, np.pi / 2 + .5, 33); X = np.array([[(xx, y + rr * np.cos(a), z + rr * np.sin(a)) for xx in (x0, x1)] for a in t]); m = gridmesh(X); N = np.stack([0 * m.P[:, 0], y - m.P[:, 1], z - m.P[:, 2]], 1)
        if (N * m.N).sum() < 0: m = m.flip()
        c.add('matt', m, sym=True); P = np.vstack([[(x0, y, z)], [(x0, y + rr * np.cos(a), z + rr * np.sin(a)) for a in t]]); F = np.array([[0, i, i + 1] for i in range(1, len(t))]); d = Mesh(P, F); d = d if d.N[0, 0] > 0 else d.flip(); c.add('matt', d, sym=True)
def strip(c, mat, pts, w, h, node='body', sym=True, k=None):                      # a bar of light or trim along a line in space
    p = path(pts, k or max(8, 6 * len(pts))) if len(pts) > 2 else np.array(pts, float); t = unit(np.gradient(p, axis=0)); up = np.array([0, 1, 0.]); b = unit(np.cross(t, up)); u = np.cross(b, t); r = min(w, h) * .35
    prof = [(-w / 2, -h / 2 + r), (-w / 2 + r, -h / 2), (w / 2 - r, -h / 2), (w / 2, -h / 2 + r), (w / 2, h / 2 - r), (w / 2 - r, h / 2), (-w / 2 + r, h / 2), (-w / 2, h / 2 - r), (-w / 2, -h / 2 + r)]
    X = np.stack([p + b * x + u * y for x, y in prof], 1); m = gridmesh(X); cen = p.repeat(len(prof), 0)
    if ((m.P - cen) * m.N).sum() < 0: m = m.flip()
    ends = []
    for i, s in ((0, -1), (-1, 1)): q = X[i][:-1]; F = np.array([[0, j, j + 1] for j in range(1, len(q) - 1)]); e = Mesh(q, F); ends.append(e if (e.N[0] @ t[i]) * s > 0 else e.flip())
    ms = [crisp(m, 50), *ends]
    if mat in ('head', 'tail'):
        for q in ms: q.bar = True
        for lvl, seg, fat in (('mid', 14, 1.35), ('far', 6, 2.6)):                # simpler and thicker, so that the line still reads from there
            n = 2 if len(pts) < 5 else min(len(p), seg); i = np.linspace(0, len(p) - 1, n).round().astype(int); W, H = w * fat / 2, max(h, w * .8) * fat / 2
            X = np.stack([p[i] + b[i] * x + u[i] * y for x, y in ((-W, -H), (W, -H), (W, H), (-W, H), (-W, -H))], 1); g = crisp(gridmesh(X), 50)
            if ((g.P - p[i].mean(0)) * g.N).sum() < 0 and n == 2 or n > 2 and ((gridmesh(X).P - p[i].repeat(5, 0)) * gridmesh(X).N).sum() < 0: g = g.flip()
            c.low += [(lvl, g, mat, node)] + ([(lvl, g.mirror(), mat, node)] if sym else [])
    c.add(mat, *ms, node=node, sym=sym)
def mirror_arm(c, foot, head, size=(.17, .085, .10), node='door', paintmat='paint', yaw=.12):
    f, h = np.array(foot, float), np.array(head, float); c.add('gloss', crisp(plateloft(f, h), 60), node=node, sym=True); w, hh, d = size
    sh = pod(w, hh, d); a, b, s1, s2 = clip(sh, -(sh.P[:, 2] + d * .36)); M = lambda m: m.rot('y', yaw).move(h); c.add(paintmat, M(a), node=node, sym=True); c.add('black', M(lip(a, s1, np.array([0, 0, .012]))), node=node, sym=True)
    q = pod(w * .93, hh * .90, d); a, b, s1, s2 = clip(q, q.P[:, 2] + d * .30); e = a.copy(); e.P[:, 2] = -d * .30; c.add('mirror', M(Mesh(e.P, e.F, np.repeat([[0, 0, -1.]], len(e.P), 0))), node=node, sym=True)
def pod(w, h, d):                                                                 # a smooth shell for a door mirror, blunt behind, pointed ahead
    a, b = np.meshgrid(np.linspace(0, 2 * np.pi, 41), np.linspace(0, np.pi, 25), indexing='ij'); s, z = np.sin(b) ** .55, np.cos(b); ex = .72
    x, y = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** ex, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** ex; return gridmesh(np.stack([x * s * w / 2, y * s * h / 2, z * d * np.where(z > 0, .9, .5)], -1), (0, 0, 0))
def plateloft(a, b, w=.055, t=.012):                                              # the flat arm of a mirror
    d = unit(b - a); f = np.array([0, 0, 1.]); f = unit(f - d * (f @ d)); u = np.cross(d, f); prof = [(-1, 0), (-.5, .8), (.3, 1), (1, 0), (.3, -1), (-.5, -.8), (-1, 0)]; X = np.array([[a + (b - a) * k + f * p * w / 2 * (1 - .3 * k) + u * q * t / 2 for p, q in prof] for k in np.linspace(0, 1, 6)]); return gridmesh(X, (a + b) / 2)
def swing(hinge, ax, amount):                                                     # for pictures: how the door opens. ax: list of (axis, angle)
    def f(P, N, k):
        for a, q in ax:
            m = Mesh(P, np.array([[0, 1, 2]]), N).rot(a, q * k, hinge); P, N = m.P, m.N
        return P, N
    return f

def surf(B, x, y, front=True):
    """the point of the skin seen from ahead (or behind) at (x, y), and its normal"""
    k = (B.P[:, 2] > 0 if front else B.P[:, 2] < 0) & (B.A['v'] <= 1.02) & (np.abs(B.P[:, 0] - x) < .10) & (np.abs(B.P[:, 1] - y) < .07); P, N = B.P[k], B.N[k]; d = np.hypot(P[:, 0] - x, P[:, 1] - y); i = np.argsort(d)[:40]; P, N, d = P[i], N[i], d[i]
    w = np.exp(-(d / .014) ** 2) + 1e-4; u, v = P[:, 0] - x, P[:, 1] - y; A = np.stack([np.ones_like(u), u, v, u * u, u * v, v * v], 1) * w[:, None]; q = np.linalg.lstsq(A, P[:, 2] * w, rcond=None)[0]     # a smooth patch through the nearest points
    return np.array([x, y, q[0]]), unit((N * w[:, None]).sum(0))
def sidex(B, y, z):                                                               # how far out the side of the skin is at height y
    k = (B.A['v'] <= 1) & (np.abs(B.P[:, 2] - z) < .03) & (np.abs(B.P[:, 1] - y) < .03) & (B.P[:, 0] > .5); return B.P[k][:, 0].mean()
