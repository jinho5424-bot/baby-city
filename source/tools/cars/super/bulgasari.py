"""불가사리 (the beast of the old tale that ate iron and could not be killed): a truck folded out of steel plates. Every face is flat, every seam is welded or
bolted; small thick windows, plates hung on the flanks, a snout with tusks in front, bristles of steel along the roof."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP
from hyeonmu import hexes

ZF, ZR, RF, RR = 1.78, -1.78, .56, .56
PAINT = (.105, .085, .052)
# the shell as half cross-sections from nose to tail, each the same row of corners: middle of the belly, belly, lower edge, waist, shoulder, roof edge, middle of the roof
ST = [(2.92, [(0, .80), (.62, .80), (.80, .90), (.86, 1.12), (.80, 1.40), (.66, 1.46), (0, 1.47)]),
      (2.62, [(0, .66), (.68, .66), (.96, .80), (1.06, 1.14), (.98, 1.52), (.78, 1.60), (0, 1.62)]),
      (1.12, [(0, .64), (.72, .64), (1.02, .78), (1.15, 1.16), (1.09, 1.66), (.86, 1.755), (0, 1.775)]),
      (.44, [(0, .64), (.72, .64), (1.02, .78), (1.15, 1.16), (1.09, 1.68), (.80, 2.40), (0, 2.42)]),
      (.30, [(0, .64), (.72, .64), (1.02, .78), (1.15, 1.16), (1.09, 1.68), (.80, 2.46), (0, 2.49)]),
      (-2.36, [(0, .64), (.72, .64), (1.02, .78), (1.15, 1.16), (1.09, 1.68), (.80, 2.44), (0, 2.47)]),
      (-2.62, [(0, .70), (.72, .70), (1.00, .84), (1.12, 1.16), (1.06, 1.68), (.77, 2.32), (0, 2.35)]),
      (-2.86, [(0, .86), (.70, .86), (.94, .95), (1.04, 1.18), (.97, 1.66), (.72, 2.12), (0, 2.14)])]
DOOR = [(.98, 1.50), (.98, 1.02), (.88, .86), (-.02, .86), (-.12, .98), (-.12, 2.24), (-.04, 2.34), (.26, 2.34), (.40, 2.24), (.92, 1.72)]
DOOR2 = [(-.18, .98), (-.28, .86), (-1.00, .86), (-1.10, 1.02), (-1.10, 2.24), (-1.02, 2.34), (-.26, 2.34), (-.18, 2.24)]

def quad(a, b, c, d, n, m):                                                         # a flat plate as a fine grid, so that it can be cut
    u, v = np.linspace(0, 1, n)[:, None, None], np.linspace(0, 1, m)[None, :, None]; return (np.array(a) * (1 - u) + np.array(b) * u) * (1 - v) + (np.array(d) * (1 - u) + np.array(c) * u) * v
def shell(c, size=.028):
    """the plates between the sections; row 0 is the belly, 1 and 2 the lower flank, 3 the upper flank, 4 the side with the windows, 5 bonnet, windscreen, roof"""
    S = [[np.array([x, y, z]) for x, y in q] for z, q in ST]
    for i in range(len(S) - 1):
        for j in range(6):
            a, b, d, e = S[i][j], S[i + 1][j], S[i + 1][j + 1], S[i][j + 1]
            if np.linalg.norm(np.cross(b - a, e - a)) < 1e-6: continue
            n = max(2, int(max(np.linalg.norm(b - a), np.linalg.norm(d - e)) / size) + 1); m = max(2, int(max(np.linalg.norm(e - a), np.linalg.norm(d - b)) / size) + 1); X = quad(a, b, d, e, n, m); X = X.reshape(n, m, 3)
            M = gridmesh(X, (0, 1.3, X[..., 2].mean()), v=np.full((n, m), float(j)), w=np.full((n, m), float(i))); c.layer('body', M)
    for k, s in ((0, 1), (-1, -1)):                                                  # the flat ends
        q = S[k]
        for j in range(6):
            mid = np.array([0, q[j][1], q[j][2]]), np.array([0, q[j + 1][1], q[j + 1][2]])
            if abs(q[j + 1][1] - q[j][1]) < 1e-3: continue
            X = quad(mid[0], q[j], q[j + 1], mid[1], max(2, int(q[j][0] / size) + 1) if q[j][0] > .01 else 2, max(2, int((q[j + 1][1] - q[j][1]) / size) + 1)); M = gridmesh(X, (0, 1.2, 0), v=np.full(X.shape[:2], 9.), w=np.full(X.shape[:2], 0. if s > 0 else 9.)); c.layer('body', M)

class Inside:                                                                       # stands in for the glasshouse of the other cars when the cabin is trimmed: negative inside the shell
    def at(s, P):
        z = np.clip(P[:, 2], ST[-1][0], ST[0][0]); zs = np.array([q[0] for q in ST][::-1]); C = np.array([q[1] for q in ST][::-1]); out = np.full(len(P), -9.); x = np.abs(P[:, 0]); y = P[:, 1]
        for j in range(6):
            a = np.stack([np.interp(z, zs, C[:, j, k]) for k in (0, 1)], 1); b = np.stack([np.interp(z, zs, C[:, j + 1, k]) for k in (0, 1)], 1); e = unit(b - a); out = np.maximum(out, e[:, 1] * (x - a[:, 0]) - e[:, 0] * (y - a[:, 1]))
        return out

def lug(c, node, R, W, ri, front):                                                  # a truck tyre with deep blocks, a solid disc bolted over the rim
    h = W / 2
    c.wheel(node, R, W, ri, lambda R, W, ri: [], 'dark', 'dark', tread=False, cal='dark', calnode='hub' + node[-1], front=front)
    for i in range(26):
        a = i / 26 * 2 * np.pi
        for s in (-1, 1): c.add('rubber', rbox(W * .44, .040, .062, .006, k=1).rot('y', s * .42).move((s * W * .25, R + .006, 0)).rot('x', a + (np.pi / 26 if s > 0 else 0)), node=node); c.add('rubber', rbox(.020, .075, .050, .005, (s * (h + .002), R - .050, 0), k=1).rot('x', a + (np.pi / 26 if s > 0 else 0)), node=node)
    P = [[h - .085, 1e-3], [h - .085, .11], [h - .030, .17], [h - .018, ri - .03], [h + .004, ri - .012], [h + .006, ri + .022], [h - .006, ri + .030]]; m = lathe(P, 48); m = m if m.N[:, 0].mean() > 0 else m.flip(); c.add('paint', m, node=node)
    for i in range(18): a = i / 18 * 2 * np.pi; c.add('steel', cyl(.012, .014, 6, (h + .010, np.cos(a) * (ri + .004), np.sin(a) * (ri + .004)), bev=.003), node=node)
    for i in range(10): a = i / 10 * 2 * np.pi; c.add('steel', cyl(.017, .034, 6, (h - .058, np.cos(a) * .125, np.sin(a) * .125), bev=.004), node=node)
    for i in range(6): a = (i + .5) / 6 * 2 * np.pi; c.add('black', cyl(.026, .010, 16, (h - .0255, np.cos(a) * .225, np.sin(a) * .225)), node=node)
    c.add('dark', cyl(.082, .085, 32, (h - .050, 0, 0), bev=.012), node=node); c.add('steel', cyl(.040, .02, 6, (h - .003, 0, 0), bev=.004), node=node)

def make():
    c = Car('bulgasari'); c.hi, c.mid = 44000, 14000; c.at = dict(wF=[.955, RF, ZF], wR=[.955, RR, ZR], eye=[.46, 1.98, -.08])
    shell(c); c.G = Inside(); c.deck = lambda P: 0 * P[:, 0] + 9
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    row = lambda *r: (lambda m: np.isin(np.round(m.A['v']), r)); V = lambda m, k: np.abs(m.A['v'] - k) < .5
    # ---------------- doors, bonnet, rear doors
    got = c.cut(lim(side(poly(DOOR, .02)), ('x', '>', .55)), gap=.012, depth=.045, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    got = c.cut(lim(side(poly(DOOR2, .02)), ('x', '>', .55)), gap=.012, depth=.045, lipmat='black', both=True, where=notdoor); c.skin += got
    hood = poly([(-.3, 2.56), (.62, 2.56), (.70, 2.46), (.755, 1.24), (.70, 1.16), (-.3, 1.16)], .02); got = c.cut(lambda m: np.where(V(m, 5) & (m.P[:, 2] > 1.13), topv(hood)(m), 1), gap=.010, depth=.03, lipmat='black', both=True, where=notdoor); c.skin += got
    back = lambda m: (m.N[:, 2] < -.35) & (m.P[:, 2] < -2.5)
    gate = poly([(.012, .98), (.80, .98), (.84, 1.04), (.84, 1.70), (.62, 2.06), (.56, 2.10), (.012, 2.10)], .01); got = c.cut(lambda m: np.where(back(m), frontv(gate)(m), 1), gap=.010, depth=.03, lipmat='black', both=True, where=notdoor); c.skin += got
    # ---------------- windows: small panes sunk in thick frames, bolts all round
    def bolts(mat, m, q, d, step, node, r=.011):
        k = np.abs(q(m) - d) < .009; P, N = m.P[k], m.N[k]; left = list(range(len(P)))
        while left:
            i = left.pop(0); left = [j for j in left if np.linalg.norm(P[j] - P[i]) > step]; u = unit(N[i]); c.add(mat, cyl(r, .012, 6, bev=.003).rot('z', np.arcsin(np.clip(u[1], -1, 1))).rot('y', -np.arctan2(u[2], u[0])).move(P[i] + u * (.026 if mat == 'steel' else .004)), node=node, sym=True)
    def pane(q, sel, where, node, frame=.05, depth=.05, raise_=.020):
        for p in c.cut(lambda m: np.where(sel(m), q(m), 1) - frame, src='body', where=where, depth=.004, lipmat='black'):
            a, b, s1, s2 = clip(p['m'], q(p['m'])); b2 = b.out(raise_); c.put('dark', b2, node); c.put('dark', lip(b2, s2, depth + raise_), node); c.put('glass', a.out(-depth + .008), node)
            f = q(p['m']) - frame + .0015; o, _, s3, _ = clip(p['m'], f); c.put('dark', lip(o.out(raise_), s3, raise_ + .004), node); bolts('steel', p['m'], q, frame * .52, .125, node)
    side4 = lambda m: V(m, 4) & (m.P[:, 0] > .4)
    w1 = poly([(.60, 1.845), (.30, 2.175), (.0, 2.175), (.0, 1.845)], .02); w2 = poly([(-.30, 1.845), (-.98, 1.845), (-.98, 2.175), (-.30, 2.175)], .02)
    pane(side(w1), side4, isdoor, 'door'); pane(side(w2), side4, notdoor, 'body')
    for z0 in (-1.36, -1.86): pane(side(poly([(z0, 1.87), (z0 - .34, 1.87), (z0 - .34, 2.13), (z0, 2.13)], .02)), side4, notdoor, 'body')
    wsf = lambda m: V(m, 5) & (m.P[:, 2] < 1.11) & (m.P[:, 2] > .45)
    ws = poly([(.075, .98), (.735, .98), (.700, .56), (.075, .56)], .02); pane(topv(ws), wsf, notdoor, 'body')
    pane(frontv(poly([(.13, 1.74), (.50, 1.74), (.47, 2.00), (.13, 2.00)], .02)), back, notdoor, 'body', .045)
    lining = [dict(p) for p in c.skin if p['m'].P[:, 1].max() > 1.7 and p['m'].P[:, 2].min() < 1.1]
    # ---------------- wheel arches: cut square, with a welded brow
    def arch6(zc): return poly([(zc - .74, .30), (zc - .74, .82), (zc - .47, 1.20), (zc + .47, 1.20), (zc + .74, .82), (zc + .74, .30)], .01)
    for zc in (ZF, ZR):
        c.cut(lim(side(arch6(zc)), ('x', '>', .60)), src='body', depth=0, edge=np.array([-.05, 0, 0])); L = [(zc - .77, .80), (zc - .485, 1.225), (zc + .485, 1.225), (zc + .77, .80)]
        for a, b in zip(L, L[1:]):
            z, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2; l = np.hypot(b[0] - a[0], b[1] - a[1]) + .02; c.add('dark', rbox(.24, .030, l, .006).rot('x', -np.arctan2(b[1] - a[1], b[0] - a[0])).move((1.115, y, z)), sym=True)
        I = [(zc - .74, .52), (zc - .74, .82), (zc - .47, 1.20), (zc + .47, 1.20), (zc + .74, .82), (zc + .74, .52)]; X = np.array([[(x, y, z) for x in (.56, 1.10)] for z, y in I]); m = gridmesh(X); m = m if ((m.P - [.8, .7, zc]) * m.N).sum() < 0 else m.flip(); c.add('matt', crisp(m), sym=True); w = plate(I, .01, 'x', .565, 0); c.add('matt', w, sym=True)
        for z in (zc - .80,): c.add('rubber', rbox(.34, .40, .014, .004, (.965, .50, z), rx=.10), sym=True)
        c.add('dark', cyl(.055, 1.7, 16, (0, RF, zc)), rbox(.30, .26, .30, .05, (0, RF, zc)))
        for s in (-.17, .17): c.add('red', tube([(.60, RF + .05, zc + s), (.55, 1.08, zc + s * .6)], .034, 12), sym=True); c.add('steel', *[ring(.046, .009, 16, 6, 'y', (.60 - .05 * t, RF + .05 + (1.03 - RF) * t, zc + s * (1 - .4 * t))) for t in np.linspace(.2, .8, 6)], sym=True)
    # ---------------- plates hung on the flanks, with weld seams and bolts
    def slab(poly_, x0, th, node='body', lean=None, mat='paint', n=None):            # an extra plate a finger's width off the side; its face follows the lean of the flank
        m = plate(poly_, th, 'x', 0, .008); y = m.P[:, 1]; m.P[:, 0] += lean(y); q = m.copy(); q.P[:, 0] += x0; c.add(mat, q, node=node, sym=True); P = np.array(poly_); C = P.mean(0)
        for p in P: z_, y_ = p + (C - p) / np.linalg.norm(C - p) * .055; c.add('steel', cyl(.014, .014, 6, (lean(y_) + x0 + th / 2 + .005, y_, z_), bev=.003), node=node, sym=True)
    up = lambda y: np.interp(y, [1.16, 1.68], [1.15, 1.09]); lo = lambda y: np.interp(y, [.78, 1.16], [1.02, 1.15])
    slab([(.88, 1.22), (.88, 1.46), (.78, 1.60), (.10, 1.60), (.10, 1.22)], .030, .034, 'door', up); slab([(-.04, .90), (-.08, 1.11), (.86, 1.11), (.86, .98), (.78, .90)], .030, .034, 'door', lo)
    slab([(-.30, 1.22), (-.30, 1.60), (-1.00, 1.60), (-1.00, 1.22)], .030, .034, 'body', up); slab([(-.32, .90), (-.26, 1.11), (-1.02, 1.11), (-.98, .90)], .030, .034, 'body', lo)
    slab([(-1.20, 1.30), (-1.20, 1.60), (-2.30, 1.60), (-2.40, 1.50), (-2.40, 1.30)], .030, .034, 'body', up)
    for z, node in ((-.045, 'door'), (-1.165, 'body')): c.add('dark', rbox(.024, .036, .19, .010, (up(1.40) + .035, 1.40, z + (.0 if node == 'door' else .02))), rbox(.05, .05, .03, .008, (up(1.40) + .012, 1.40, z - .06)), rbox(.05, .05, .03, .008, (up(1.40) + .012, 1.40, z + .08)), node=node, sym=True)
    for z in (1.010, -.150):
        for y in (1.02, 1.36): c.add('dark', cyl(.027, .16, 18, (float(up(y) if y > 1.16 else lo(y)) + .020, y, z), 'y', bev=.005), sym=True)
    for z, y in ((.30, 1.725), (-.64, 1.725), (-1.53, 1.745), (-2.03, 1.745)):
        node = 'door' if z > -.1 else 'body'; x = float(np.interp(y, [1.68, 2.45], [1.09, .80])); t = np.arctan2(.29, .77)
        for m, k in ((cyl(.052, .030, 24, bev=.006), 'dark'), (cyl(.030, .040, 18, bev=.004), 'steel'), (cyl(.012, .044, 12), 'black')): c.add(k, m.rot('z', t).move((x + .008, y, z)), node=node, sym=True)
    # ---------------- the snout: a grille of thick louvres, tusks, lamps in caves, a winch and a ram
    gm = lambda m: (m.N[:, 2] > .8) & (m.P[:, 2] > 2.8); mo = poly([(-.2, .96), (.48, .96), (.56, 1.04), (.56, 1.30), (.48, 1.38), (-.2, 1.38)], .01)
    for p in c.cut(lambda m: np.where(gm(m), frontv(mo)(m), 1), src='body', depth=0, edge=np.array([0, 0, -.16]), lipmat='dark'): c.put('matt', p['m'].move((0, 0, -.155)), 'body')
    for k in range(6): c.add('dark', rbox(1.12, .014, .10, .004, (0, .995 + k * .070, 2.870), rx=-.55))
    for x in (0, .28): c.add('dark', rbox(.03, .43, .06, .006, (x, 1.17, 2.885)), sym=x > 0)
    for q in ([(.02, .945), (.60, .945), (.60, .915), (.02, .915)], [(.02, 1.425), (.52, 1.425), (.52, 1.395), (.02, 1.395)]): c.add('dark', plate(q, .03, 'z', 2.925, .006), sym=True)
    c.add('brass', plate([(np.cos(k * np.pi / 3) * .062, 1.17 + np.sin(k * np.pi / 3) * .062) for k in range(6)], .03, 'z', 2.935, .006)); c.add('gloss', plate([(np.cos(k * np.pi / 3) * .040, 1.17 + np.sin(k * np.pi / 3) * .040) for k in range(6)], .036, 'z', 2.936, .004))
    # lamps sit on the slanted cheeks
    n = unit(np.cross(np.array([1.06, 1.14, 2.62]) - [.86, 1.12, 2.92], np.array([.80, 1.40, 2.92]) - [.86, 1.12, 2.92])); n = n if n[0] > 0 else -n; yaw = np.arctan2(n[0], n[2]); at = np.array([.915, 1.245, 2.765]); put = lambda mat, m, d: c.add(mat, m.rot('x', -np.arcsin(n[1])).rot('y', yaw).move(at + n * d), sym=True)
    put('dark', rbox(.30, .24, .10, .014), -.010); put('gloss', rbox(.262, .202, .02, .008), .036)
    for x in (-.066, .066): put('chrome', cyl(.053, .030, 28, (x, .022, 0), 'z', bev=.006), .046); put('head', cyl(.042, .032, 24, (x, .022, 0), 'z', bev=.006), .050)
    put('head', rbox(.230, .020, .02, .005, (0, -.066, 0)), .044)
    for y in (-.045, .022, .085): put('dark', cyl(.0075, .29, 8, (0, y, .035)), .056)
    for x in (-.135, 0, .135): put('dark', cyl(.0075, .23, 8, (x, 0, .035), 'y'), .056)
    # bumper and ram
    bz = 3.02; c.add('dark', plate([(0, bz + .06), (.74, bz + .06), (1.13, bz - .30), (1.13, bz - .42), (.78, bz - .14), (0, bz - .14)], .24, 'y', .74, .014), sym=True)
    for x in (.60, .86): c.add('steel', cyl(.017, .03, 6, (x, .80, bz + (.065 if x < .74 else -.055)), 'z', bev=.004), sym=True)
    c.add('black', rbox(.52, .13, .05, .012, (0, .75, bz + .055))); c.add('steel', cyl(.045, .44, 20, (0, .75, bz + .065)), *[ring(.046, .006, 18, 6, 'x', (-.20 + i * .0165, .75, bz + .065)) for i in range(25)]); c.add('red', ring(.040, .012, 20, 8, 'x', (0, .70, bz + .135)))
    for x in (.42,): c.add('red', ring(.055, .017, 24, 8, 'x', (x, .72, bz + .10)), sym=True); c.add('dark', rbox(.06, .10, .10, .012, (x, .75, bz + .07)), sym=True)
    T = path([(.60, .74, bz + .02), (.64, .86, bz + .15), (.655, 1.10, bz + .17), (.63, 1.36, bz + .06), (.60, 1.50, bz - .10)], 40); c.add('dark', tube(T[::4], .040, 14, 40), sym=True); c.add('dark', tube([(-.655, 1.06, bz + .165), (0, 1.06, bz + .185), (.655, 1.06, bz + .165)], .030, 12, 20))
    for x in (.56,): t = np.linspace(0, 1, 26); P = np.stack([x + .30 * t ** 1.3, .80 - .13 * np.sin(np.pi * t * .7) + .34 * t ** 2, bz + .05 + .33 * np.sin(t * 1.9)], 1); r = .048 * (1 - t) ** .75 + .003; c.add('steel', tube([tuple(p) for p in P], np.interp(np.linspace(0, 1, 40), t, r), 14, 40), sym=True); c.add('brass', cyl(.058, .035, 20, (x, .80, bz + .055), 'z', bev=.006), sym=True)
    # bonnet: louvres and hooks
    for k in range(5):
        z = 2.20 - k * .12; y = np.interp(z, [1.12, 2.62], [1.772, 1.618])
        for x in (.40,): c.add('dark', rbox(.40, .016, .085, .005, (x, y + .022, z), rx=.35), sym=True)
    for z in (2.36, 1.34): c.add('steel', rbox(.03, .05, .09, .008, (.80, np.interp(z, [1.12, 2.62], [1.755, 1.60]) - .005, z)), sym=True)
    # ---------------- the tail: lamps in cages, spare wheel, ladder, hitch, two stacks
    for x in (.90,):
        c.add('dark', rbox(.17, .40, .10, .014, (x, 1.36, -2.845)), sym=True)
        for k, mat in enumerate(('tail', 'tail', 'amber', 'white')): c.add(mat, cyl(.043, .03, 24, (x, 1.495 - k * .092, -2.895), 'z', bev=.006), sym=True)
        for dx in (-.045, .045): c.add('dark', cyl(.006, .40, 8, (x + dx, 1.36, -2.930), 'y'), sym=True)
        for y in (1.17, 1.36, 1.55): c.add('dark', cyl(.006, .16, 8, (x, y, -2.930)), sym=True)
    strip(c, 'tail', [(.10, 2.135, -2.875), (.66, 2.120, -2.875)], .016, .018)
    sp = lathe([[-.13, .25], [-.14, .30], [-.14, .46], [-.10, .50], [.10, .50], [.14, .46], [.14, .30], [.13, .25]], 48).rot('y', np.pi / 2).move((-.40, 1.36, -3.03)); c.add('rubber', sp); c.add('dark', cyl(.26, .10, 36, (-.40, 1.36, -3.10), 'z', bev=.015)); c.add('paint', cyl(.17, .05, 6, (-.40, 1.36, -3.155), 'z', bev=.01)); c.add('dark', rbox(.12, .5, .10, .01, (-.40, 1.36, -2.90)))
    for i in range(8): a = i / 8 * 2 * np.pi; c.add('steel', cyl(.015, .03, 6, (-.40 + .215 * np.cos(a), 1.36 + .215 * np.sin(a), -3.158), 'z', bev=.003))
    for i in range(28): a = i / 28 * 2 * np.pi; m = rbox(.24, .03, .05, .005, k=1).rot('y', np.pi / 2).move((0, .505, 0)).rot('z', a).move((-.40, 1.36, -3.03)); c.add('rubber', m)
    for x in (.30, .60): c.add('dark', tube([(x, .92, -2.92), (x, 2.05, -2.92), (x, 2.30, -2.78)], .014, 8, 24))
    for k in range(5): c.add('steel', cyl(.012, .30, 10, (.45, 1.04 + k * .235, -2.92)))
    c.add('dark', plate([(0, -2.98), (1.06, -2.98), (1.10, -2.90), (1.10, -2.76), (0, -2.76)], .18, 'y', .78, .012), sym=True); c.add('dark', rbox(.10, .10, .20, .012, (0, .72, -3.02))); c.add('steel', cyl(.032, .07, 20, (0, .80, -3.09), 'y', bev=.01)); c.add('red', ring(.050, .015, 22, 8, 'x', (.70, .72, -3.03)), sym=True)
    for k in (0,):
        c.add('ti', tube([(.98, 1.22, 1.06), (1.17, 1.24, 1.06), (1.18, 1.40, 1.06), (1.10, 2.30, 1.02)], .045, 14, 40)); c.add('dark', cyl(.066, .62, 24, (1.155, 1.78, 1.045), 'y', bev=.01)); c.add('ti', tube([(1.10, 2.28, 1.02), (1.10, 2.36, 1.01), (1.12, 2.43, .95)], .046, 14, 20)); c.add('black', cyl(.040, .005, 20, (1.123, 2.44, .945), 'y'))
        c.add('dark', cyl(.090, .50, 26, (-1.165, 1.72, 1.045), 'y', bev=.02), cyl(.115, .10, 26, (-1.165, 2.02, 1.045), 'y', bev=.02), tube([(-1.165, 1.50, 1.045), (-1.10, 1.42, 1.045), (-.98, 1.42, 1.045)], .06, 12, 20)); [c.add('steel', rbox(.014, .07, .010, .002, (-1.165 + .118 * np.cos(a), 2.02, 1.045 + .118 * np.sin(a)), k=1)) for a in np.linspace(0, 2 * np.pi, 18, endpoint=False)]
    # ---------------- roof: a hatch with a ring, bristles of steel, lamps, aerials, a box
    c.add('dark', cyl(.36, .05, 48, (0, 2.500, -.86), 'y', bev=.012)); c.add('paint', cyl(.295, .06, 8, (0, 2.525, -.86), 'y', bev=.014)); c.add('steel', tube([(-.10, 2.55, -.80), (-.09, 2.60, -.80), (.09, 2.60, -.80), (.10, 2.55, -.80)], .012, 8, 24))
    for i in range(16): a = i / 16 * 2 * np.pi; c.add('steel', cyl(.012, .014, 6, (.332 * np.cos(a), 2.530, -.86 + .332 * np.sin(a)), 'y', bev=.003))
    for i in range(11):
        z = .16 - i * .245; h = .115 + .035 * np.sin(np.pi * i / 10); c.add('steel', lathe([[0, .026], [h * .75, .013], [h, .001]], 10).rot('z', np.pi / 2).rot('x', -.45).move((.735, 2.455, z)), sym=True); c.add('dark', cyl(.036, .03, 12, (.735, 2.462, z), 'y', bev=.006), sym=True)
    c.add('black', rbox(1.10, .10, .11, .016, (0, 2.555, .235)))
    for i in range(6): c.add('chrome', cyl(.042, .02, 24, (-.45 + i * .18, 2.555, .292), 'z', bev=.005)); c.add('head', cyl(.034, .024, 20, (-.45 + i * .18, 2.555, .295), 'z', bev=.005))
    for x, h in ((-.55, .95), (.55, .70)): c.add('black', cyl(.024, .07, 14, (x, 2.49, -2.18), 'y')); c.add('black', tube([(x, 2.52, -2.18), (x, 2.52 + h, -2.32)], .005, 6))
    c.add('dark', rbox(.86, .16, .56, .02, (0, 2.545, -1.78))); [c.add('black', rbox(.05, .17, .57, .006, (x, 2.547, -1.78))) for x in (-.27, .27)]
    # ---------------- steps, belly, mirrors, wipers, plates
    for y, x in ((.66, 1.09),):
        c.add('dark', rbox(.24, .035, 1.90, .010, (x, y, .02)), sym=True); [c.add('steel', rbox(.18, .008, .016, .002, (x, y + .020, -.86 + i * .11), k=1), sym=True) for i in range(17)]
        for z in (.80, .02, -.76): c.add('dark', rbox(.30, .05, .05, .006, (.92, y + .01, z)), sym=True)
    c.add('matt', plate([(-2.5, .66), (-1.0, .52), (1.0, .52), (2.6, .66)], 1.10, 'x', 0, .01))
    for z in (.55, -.55): c.add('dark', cyl(.17, .62, 28, (.80, .60, z), 'z', bev=.02), sym=True)
    c.add('dark', tube([(1.10, 1.62, .98), (1.30, 1.70, 1.00), (1.32, 1.86, 1.00)], .016, 10, 24), tube([(1.08, 2.00, .70), (1.30, 2.06, .92), (1.32, 1.98, 1.00)], .012, 8, 20), node='door', sym=True)
    c.add('dark', rbox(.23, .34, .075, .024, (1.33, 1.88, 1.00), ry=-.10), node='door', sym=True); c.add('mirror', rbox(.195, .30, .006, .002, (1.327, 1.88, .960), ry=-.10), node='door', sym=True)
    f = lambda x, z: np.interp(z, [.44, 1.12], [2.415, 1.77])
    for x in (.22, .60): c.add('black', tube([(x, f(x, 1.05) + .03, 1.05), (x - .06, f(x, .88) + .045, .88), (x - .10, f(x, .70) + .035, .70)], .008, 6, 16), sym=True)
    c.at['plateF'] = [0, .905, bz + .012]; c.add('black', rbox(.54, .13, .10, .008, (0, .905, bz - .04))); c.at['plateR'] = [.0, .80, -3.0]; c.at['plateR'] = [.45, .80, -2.996]; c.add('black', rbox(.54, .13, .012, .004, (.45, .80, -2.984)))
    c.at['door'] = [1.06, 1.30, .98]; c.at['sit'] = [.46, 1.10, -.23]; c.at['pipes'] = [[1.125, 2.44, .94]]; c.at['open'] = swing(c.at['door'], [('y', -1.1)], 1)
    c.at['fit'] = {'front': [3.05, 3.02] * 3, 'rear': [-2.98, -2.98] * 3, 'bottom': [.64, .66]}              # its bumpers sit higher than where they are measured
    lug(c, 'wheelF', RF, .40, .315, True); lug(c, 'wheelR', RR, .40, .315, False)
    # ---------------- inside
    floor = .92; hub = (.46, 1.600, .400); belt = curve([(1.2, 1.72), (-2.4, 1.74)], 0); half = lambda z, y: .985 - .06 * ss(1.15, .92, y) - .02 * ss(1.5, 1.75, y)
    n0 = len(c.parts); CP.lining(c, floor, -2.40, 1.02, half, belt, [(-.90, floor), (.90, floor), (.96, 1.68), (-.96, 1.68)], doorz=(-.10, .90), card='dark', inlay='leather', accent='steel')
    CP.dash(c, 0, hub, .98, 1.715, .97, floor, main='leather', low='dark', accent='steel', bow=.0); CP.wheel(c, hub, tilt=.42, R=.205, mark='brass', grip='rubber', spoke='dark'); CP.console(c, floor, -.90, .55, 1.26, 1.44, w=.26, main='dark', accent='steel')
    for z in (-.16, -1.02, -1.86):
        for s in (-1, 1): CP.seat(c, s * .46, 1.20, z, main='leather', inlay='tan', trim='dark', lean=.26, w=.56)
    CP.pedals(c, .46, floor, .78)
    tidy(c, n0, .05)
    for p in lining: c.put('dark', p['m'].out(-.062).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
