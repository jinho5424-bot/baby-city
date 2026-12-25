"""What is inside: bucket seats, dashboard with a hooded cluster and a centre screen, wheel, console, pedals, door cards, lining."""
import numpy as np
from kit import *

def seat(c, x, y, z, main='leather', inlay='suede', trim='carbon', lean=.42, w=.50):
    """x, y, z: where the hips rest. One sheet from the knees over the cushion up to the headrest, with the sides raised to hold the driver"""
    k = np.tan(lean); P = path([(z + .36, y + .085), (z + .30, y + .10), (z + .12, y + .055), (z - .02, y + .02), (z - .10, y + .05), (z - .16, y + .16), (z - .16 - .20 * k, y + .36), (z - .16 - .40 * k, y + .56), (z - .155 - .53 * k, y + .69), (z - .15 - .66 * k, y + .82), (z - .17 - .68 * k, y + .845)], 90)
    v = np.linspace(0, 1, 90); u = np.linspace(-1, 1, 41); T = unit(np.gradient(P, axis=0)); n = np.stack([T[:, 1], -T[:, 0]], 1); n = -n if n[5, 1] < 0 else n        # (z, y) normal: up from the cushion, forwards from the back
    hw = np.interp(v, [0, .06, .3, .45, .6, .74, .80, .88, .97, 1], np.array([.36, .42, .46, .47, .54, .50, .30, .27, .22, .15]) * w / .5 / 1.02 * 1.0) * .5 * 1.06
    bol = np.interp(v, [0, .1, .3, .42, .58, .72, .8, 1], [.02, .055, .06, .05, .085, .05, .012, .0]); U, V = np.meshgrid(u, v); a = np.abs(U); dep = bol[:, None] * ss(.52, .95, a) - .012 * g(a - .5, .06) - .05 * ss(.93, 1, a) * 1.0
    X = np.stack([x + hw[:, None] * U, P[:, 1:2] + n[:, 1:2] * dep, P[:, 0:1] + n[:, 0:1] * dep], -1); mid = (x, y + .5, z + .4)
    M = gridmesh(X, None, u=U, v=V); 
    if (M.N * (np.array(mid) - M.P)).sum() < 0: M = M.flip()
    f = np.maximum(np.abs(M.A['u']) - .50, np.maximum(.05 - M.A['v'], M.A['v'] - .735)); inn, out, s1, s2 = clip(M, f * .2); c.add(inlay, inn.out(-.004)); c.add(main, out); c.add(main, lip(out, s2, .006))
    # the shell behind it
    B = np.stack([x + hw[:, None] * U * 1.03, P[:, 1:2] - n[:, 1:2] * (.05 + .015 * (1 - a ** 2)) + n[:, 1:2] * dep * .6, P[:, 0:1] - n[:, 0:1] * (.05 + .015 * (1 - a ** 2)) + n[:, 0:1] * dep * .6], -1); S = gridmesh(B)
    if (S.N * (np.array(mid) - S.P)).sum() > 0: S = S.flip()
    c.add(trim, S)
    for i in (0, -1): c.add(trim, crispgrid(np.stack([X[:, i], B[:, i]], 1), (x, y + .4, z)))
    for i in (0, -1): c.add(trim, crispgrid(np.stack([X[i], B[i]], 1), (x, y + .4, z)))
    for s in (-1, 1): c.add('black', rbox(.05, .02, .012, .005, (x + s * .075, y + .665, z - .115 - .53 * k), rx=-lean))                # harness slots
def crispgrid(X, out): return gridmesh(X, out)

def dash(c, x0, hub, zfront, ytop, half, floor, main='leather', low='suede', accent='alu', depth=.0, style=0, cowl=.055, bow=.2):
    """hub: steering wheel centre (x, y, z). zfront: the foot of the windscreen; ytop: height of the pad there. half: half the cabin's width"""
    hx, hy, hz = hub; zf = hz + .20                                                                                                      # the face towards the people
    xs = np.linspace(-half, half, 121); fz = lambda x: zfront - bow * (x / half) ** 2; prof = lambda x: path([(fz(x), ytop), (fz(x) - .10, ytop + .012), ((fz(x) + zf) / 2, max(ytop, hy + .10) + .01), (zf + .05, hy + .115 + cowl * g(x - hx, .17) * 1.0), (zf - .012, hy + .10 + cowl * g(x - hx, .17)), (zf - .015, hy + .06), (zf + .03, hy + .015), (zf + .035, hy - .06), (zf + .01, hy - .13), (zf + .06, hy - .19), (zf + .18, hy - .24)], 70)
    X = np.array([np.column_stack([np.full(70, x), prof(x)[:, 1], prof(x)[:, 0] + .05 * (abs(x) / half) ** 3 - .02 * g(x, .16)]) for x in xs]); M = gridmesh(X, (0, hy - .1, zfront + .3)); v = np.tile(np.linspace(0, 1, 70), 121); M.A['v'] = v
    f = M.P[:, 1] - (hy + .012); a, b, _, _ = clip(M, f); c.add(low, a); c.add(main, b)
    # cluster: a panel facing the driver under the hood, behind the wheel
    c.add('black', rbox(.30, .135, .03, .012, (hx, hy + .105, zf - .012 + .012), rx=.18)); c.add('gloss', rbox(.275, .112, .012, .005, (hx, hy + .107, zf - .022), rx=.18))
    c.add(main, rbox(.34, .022, .12, .010, (hx, hy + .183, zf - .02), rx=-.05))
    for s in (-1, 1): c.add(main, rbox(.02, .12, .10, .009, (hx + s * .162, hy + .118, zf - .008)))
    # centre screen, vents, switches
    c.at['screen'] = [0, round(hy + .004, 3), round(zf - .036, 3)]
    c.add('black', rbox(.235, .15, .03, .012, (0, hy + .012, zf + .0), rx=.10)); c.add('gloss', rbox(.215, .13, .012, .005, (0, hy + .012, zf - .014), rx=.10))
    for s in (-1, 1):
        for xx in ((.155,) if s > 0 else (.155,)): vent(c, s * (half - .13), hy + .045, zf + .03, accent)
    for s in (-1, 1): vent(c, s * .165, hy + .03, zf + .008, accent, .062)
    c.add(accent, rbox(half * 1.86, .006, .010, .003, (0, hy - .035, zf + .024)))
    for i in range(7): c.add('steel', cyl(.0055, .02, 10, (-.075 + i * .025, hy - .088, zf + .002), 'z')); 
    c.add('black', rbox(.21, .035, .02, .006, (0, hy - .088, zf + .018)))
def vent(c, x, y, z, accent, w=.085):
    c.add(accent, crisp(ringbox(w, .05, .012, .006).move((x, y, z - .012)))); c.add('black', rbox(w - .006, .044, .02, .004, (x, y, z)))
    for i in range(4): c.add('black', rbox(w - .012, .003, .016, .001, (x, y - .015 + i * .010, z - .012), rx=.5))
def ringbox(w, h, t, d):
    def bar(sx, sy, at):
        P = np.array([[x, y, z] for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)]) * (sx, sy, d) + (*at, 0); return Mesh(P, [[0, 1, 3], [0, 3, 2], [4, 6, 7], [4, 7, 5], [0, 4, 5], [0, 5, 1], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 5, 7], [1, 7, 3]])
    return join([bar(w, t * .45, (0, s * h / 2)) for s in (-1, 1)] + [bar(t * .45, h, (s * w / 2, 0)) for s in (-1, 1)])

def wheel(c, hub, tilt=.36, R=.172, grip='suede', mark='red', spoke='carbon'):
    """a flat-bottomed wheel; tilt: how far it leans back"""
    a = np.linspace(0, 2 * np.pi, 121); r = np.where(np.cos(a) < -.80, R * .80 / np.maximum(.5, -np.cos(a)), R); r = gaussian_filter1d(r, 2.5, mode='wrap'); P = np.stack([r * np.sin(a), r * np.cos(a), 0 * a], 1)
    t = unit(np.gradient(P, axis=0)); t[0] = t[-1] = unit(t[0] + t[-1]); n = np.cross(t, [0, 0, 1.]); th = np.linspace(0, 2 * np.pi, 13); fat = .0155 + .0025 * (g(np.abs(np.sin(a)) - .95, .18))[:, None]
    D = n[:, None] * np.cos(th)[None, :, None] + np.array([0, 0, 1.]) * np.sin(th)[None, :, None] * .85; X = P[:, None] + D * fat[:, :, None]; m = gridmesh(X); m.N = unit(D).reshape(-1, 3)
    f = np.cross(m.P[m.F[:, 1]] - m.P[m.F[:, 0]], m.P[m.F[:, 2]] - m.P[m.F[:, 0]])
    if (f * m.N[m.F[:, 0]]).sum() < 0: m.F = m.F[:, ::-1]
    parts = [(grip, m)]
    parts.append((mark, rbox(.018, .034, .0275, .008, (0, R, 0))))
    for s in (-1, 1):
        parts.append((spoke, plate([(s * .03, .03), (s * .16, .022), (s * .162, -.012), (s * .045, -.045)], .012, 'z', 0, .003))); parts.append(('alu', plate([(s * .055, .045), (s * .13, .075), (s * .135, -.02), (s * .06, -.035)], .004, 'z', .022, .001)))      # paddles
        for k in range(3): parts.append((('red', 'alu', 'teal')[k], cyl(.0055, .006, 12, (s * (.072 + k * .022), .006, -.008), 'z')))
    parts.append((spoke, plate([(-.014, -.02), (.014, -.02), (.010, -.135), (-.010, -.135)], .010, 'z', 0, .002))); parts.append(('leather', rbox(.10, .075, .035, .016, (0, 0, -.006)))); parts.append(('steel', cyl(.012, .004, 20, (0, 0, -.025), 'z')))
    for mat, q in parts: q = q.copy(); c.add(mat, q.rot('x', tilt).move(hub), node='steer')
    d = np.array([0, np.sin(tilt) * -1, np.cos(tilt)]); c.add('black', tube([np.array(hub) + d * .02, np.array(hub) + d * .22], .028, 12)); c.at['steer'] = list(hub)
    for s in (-1, 1): c.add('black', rbox(.11, .012, .016, .005, np.array(hub) + d * .055 + np.array([s * .085, .012, 0])))                 # stalks

def console(c, y0, z0, z1, h0, h1, w=.13, main='leather', accent='alu', lever=True):
    zc = np.linspace(z0, z1, 30); prof = [(-w / 2 - .012, 0), (-w / 2, .7), (-w / 2 + .012, .96), (-w / 2 + .03, 1), (0, 1.0), (w / 2 - .03, 1), (w / 2 - .012, .96), (w / 2, .7), (w / 2 + .012, 0)]
    X = np.array([[(x, y0 + (h0 + (h1 - h0) * ss(z0 + .25, z1, z) - y0) * q, z) for x, q in prof] for z in zc]); c.add(main, crisp(gridmesh(X, (0, y0, (z0 + z1) / 2)), 50)); c.add(main, plate([(x, y0 + (h0 - y0) * q) for x, q in prof], .004, 'z', z0, 0))
    at = lambda z: h0 + (h1 - h0) * float(ss(z0 + .25, z1, z)); zl = z0 + (z1 - z0) * .55
    c.add('carbon', rbox(w - .045, .006, (z1 - z0) * .5, .002, (0, at(zl) + .002, zl), rx=0)); c.add(accent, rbox(.045, .010, .10, .004, (0, at(zl) + .008, zl)))
    if lever: c.add('alu', cyl(.022, .022, 24, (0, at(zl + .12) + .016, zl + .12), 'y', bev=.003)); c.add('red', cyl(.012, .026, 20, (0, at(zl + .12) + .017, zl + .12), 'y', bev=.002))
    for s in (-1, 1): c.add('steel', rbox(.014, .02, .035, .003, (s * .02, at(zl - .02) + .014, zl - .02), rx=.3))
    c.add(main, rbox(w - .01, .05, .24, .02, (0, h0 + .02, z0 + .13)))
def pedals(c, x, y, z):
    for dx, w, h in ((-.075, .055, .12), (.045, .075, .075), (.0, .001, .001)):
        if w < .01: continue
        c.add('alu', rbox(w, h, .008, .003, (x + dx, y + .11, z), rx=.45)); 
        for k in range(4): c.add('rubber', rbox(w * .75, .006, .006, .002, (x + dx, y + .11 - h * .33 + k * h * .22, z - .008 - (-h * .33 + k * h * .22) * .45), rx=.45))
        c.add('black', tube([(x + dx, y + .11, z + .008), (x + dx, y + .26, z + .10)], .008, 6))
    c.add('alu', rbox(.09, .16, .008, .003, (x + .19 if x > 0 else x - .19, y + .10, z + .0), rx=.6))

def lining(c, floor, zr, zf, half, belt, bulk, col='suede', card='leather', accent='alu', doorz=(-.55, .72), wall=.48, inlay=None):
    """floor, firewall, bulkhead (an outline of (x, y) points at zr), and the inside of the doors. belt(z): height of the window sill; half(z, y): inner width"""
    c.add('matt', rbox(2 * float(half(0, .3)) + .02, .02, zf - zr, .004, (0, floor - .012, (zf + zr) / 2)))
    c.add(col, rbox(2 * float(half(zf, .4)) + .06, wall, .02, .004, (0, floor + wall / 2 - .01, zf + .01))); c.add(col, plate(bulk, .02, 'z', zr - .012, .002))
    def card_(z0, z1, node, arm):
        zz = np.linspace(z0, z1, 60); tt = np.linspace(0, 1, 40); Z, T = np.meshgrid(zz, tt, indexing='ij'); yb = floor - .01; Yt = belt(Z); Y = yb + (Yt - yb) * T; X = half(Z, Y)
        if arm: X = X - .045 * ss(.44, .50, T) * ss(.74, .60, T) * ss(z0 + .10, z0 + .22, Z) * ss(z1 - .12, z1 - .26, Z) - .020 * ss(.80, .97, T) + .012 * ss(.20, .30, T) * ss(.42, .36, T)
        M = gridmesh(np.stack([X, Y, Z], -1), None, T=T, Z=Z); 
        if (M.N[:, 0]).mean() > 0: M = M.flip()
        if arm:
            f = np.maximum(np.maximum(.17 - M.A['T'], M.A['T'] - .42), np.maximum(z0 + .06 - M.A['Z'], M.A['Z'] - z1 + .08) * 2); a, b, s1, s2 = clip(M, f); c.add(inlay or col, a, node=node, sym=True); c.add(card, b, node=node, sym=True)
            zc = (z0 + z1) / 2; xx = float(half(zc, .5)); yy = float(yb + (belt(zc) - yb) * .60); c.add(accent, rbox(.012, .016, .13, .004, (xx - .055, yy + .02, zc + .12)), node=node, sym=True)
            c.add(accent, tube([(xx - .03, yy + .045, zc - .22), (xx - .075, yy + .05, zc - .18), (xx - .075, yy + .05, zc - .05), (xx - .03, yy + .045, zc - .01)], .009, 8, 24), node=node, sym=True)
        else: c.add(card, M, node='body', sym=True)
    card_(doorz[0], doorz[1], 'door', True); card_(zr, doorz[0] - .004, 'body', False); card_(doorz[1] + .004, zf, 'body', False)

def pillar(c, pts, r=.013, col='suede', inn=.016):
    """the lining of the windscreen pillar: a round bar just inside the glasshouse, above the points (x, z)"""
    P = path([(x, 0, z) for x, z in pts], 24); lo, hi = np.full(24, .60), np.full(24, 1.25)
    for _ in range(26): m = (lo + hi) / 2; q = P.copy(); q[:, 1] = m; i = c.G.at(q) < 0; lo, hi = np.where(i, m, lo), np.where(i, hi, m)
    P[:, 1] = lo; e = 1e-3; g_ = np.stack([c.G.at(P + e * d) - c.G.at(P - e * d) for d in np.eye(3)], 1); P = P - unit(g_) * (r + inn)
    c.add(col, tube([tuple(p) for p in P], r, 10, 24), sym=True)
