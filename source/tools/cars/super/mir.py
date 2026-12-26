"""미르 (the old word for dragon): the big one. Black-plum lacquer inlaid with mother-of-pearl like an old jewel box, brass, whiskers of light over the front
wings, scales for air intakes, a mouth of door lattice, and lines that curl up at the end like the eaves of a palace."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.41, -1.41, .356, .374
PAINT = (.075, .010, .030)
DOOR = [(.90, .80), (.92, .52), (.80, .27), (.62, .225), (-.40, .235), (-.58, .36), (-.66, .62), (-.66, .88), (-.52, 1.07), (-.24, 1.135), (.08, 1.112), (.42, 1.00), (.70, .885)]

def make():
    c = Car('mir'); c.at = dict(wF=[.850, RF, ZF], wR=[.845, RR, ZR], eye=[.37, 1.045, -.13])
    plan = [(0, 2.36), (.34, 2.335), (.64, 2.245), (.86, 2.06), (.965, 1.78), (1.0, 1.41), (.985, .95), (.945, .40), (.945, -.15), (.985, -.70), (1.025, -1.15), (1.035, -1.50), (1.0, -1.90), (.91, -2.22), (.70, -2.38), (.35, -2.44), (0, -2.45)]
    sh = curve([(2.36, .585), (2.1, .685), (1.75, .800), (1.41, .860), (1.0, .842), (.4, .806), (-.2, .818), (-.7, .880), (-1.1, .960), (-1.45, .995), (-1.9, .965), (-2.45, .915)], .11)
    bot = curve([(2.36, .19), (1.9, .150), (1.0, .135), (-1.0, .135), (-1.9, .20), (-2.45, .31)], .1); ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    eave = curve([(1.41, .635), (.95, .570), (.45, .535), (-.05, .545), (-.50, .610), (-.90, .735), (-1.41, .860), (-2.45, .90)], .12)                                                       # the side's line, curling up like a roof's edge
    def flare(z, y):
        q = 0
        for zc, r, k in ((ZF, RF, .024), (ZR, RR, .034)): d = np.hypot(z - zc, y - r); q = q + k * np.exp(-((d - (r + .07)) / .105) ** 2) * ss(.10, .32, y)
        return q
    def side_(z, y, t, x, s):
        front, back = ss(1.80, 2.14, z), ss(-2.02, -2.28, z); fl = 1 - front - back; u = y - eave(z); on = ss(1.25, .75, z) * ss(-1.25, -.85, z)
        o = fl * (-.17 * smax(u, 0, .035) - .060 * ss(.015, -.055, u) * on * ss(.18, .42, y) - .07 * ss(.36, .0, t) - .012) + flare(z, y) * fl
        o = o + front * (.030 * np.sin(np.pi * np.clip(t, 0, 1)) - .045 * ss(.35, 0, t) - .03 * ss(.75, 1, t)); return o + back * (.045 * np.sin(np.pi * np.clip(t * .95, 0, 1)) - .15 * ss(.42, .0, t))
    spine = curve([(2.36, .590), (2.1, .665), (1.7, .735), (1.35, .775), (1.0, .800), (0, .820), (-.6, .880), (-1.2, .915), (-1.7, .920), (-2.05, .925), (-2.28, .960), (-2.45, .985)], .07)
    def bumps(x, z): return .070 * g(x - .73, .17) * g(z - 1.40, .50) + .062 * g(x - .77, .19) * g(z + 1.42, .62) + .016 * g(x - .30, .07) * ss(.95, 1.25, z) * ss(2.25, 1.85, z) + .045 * ss(-2.08, -2.42, z) * ss(.35, .85, x)
    B = body(plan, ys, yb, side_, spine, bumps, crown=2.5, soft=(.05, 40), plansmooth=.045); c.layer('body', B)
    top = curve([(1.24, .765), (.95, .880), (.60, 1.035), (.22, 1.160), (-.12, 1.215), (-.45, 1.212), (-.95, 1.150), (-1.45, 1.050), (-1.9, .960), (-2.12, .905)], .10); base = lambda z: spine(z) - .06
    G = Glasshouse((1.22, -2.08), base, lambda z: top(z) - base(z), curve([(1.24, .66), (.85, .765), (.4, .805), (0, .795), (-.5, .745), (-1.0, .65), (-1.6, .50), (-2.1, .40)], .15), curve([(1.2, .22), (.3, .29), (-.4, .31), (-2.1, .26)], .1), curve([(1.2, 2.5), (.5, 3.1), (-.4, 3.4), (-1.2, 3.0), (-2.1, 2.5)], .1), curve([(1.2, .42), (.5, .30), (0, .12), (-.4, 0), (-2.1, 0)], .1))
    K = G.mesh(nt=100, nz=340); c.layer('cab', K); c.B, c.K, c.G = B, K, G; seat_glass(c, B, K, G)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    # ---------------- doors and bonnet
    dr = poly(DOOR, .03, smooth=True); got = c.cut(lim(side(dr), ('x', '>', .42)), gap=.007, depth=.022, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    hood = poly([(0, 2.02), (.36, 1.96), (.55, 1.70), (.56, 1.36), (.50, 1.06), (0, .99), (-.5, 1.06), (-.56, 1.36), (-.55, 1.7), (-.36, 1.96)], 0, smooth=True)
    c.skin += c.cut(lambda m: np.where(m.A['v'] > 1, topv(hood)(m), 1), gap=.005, depth=.015, lipmat='black', src='body', both=True, where=notdoor)
    # ---------------- glass
    swin = poly([(.68, .868), (.38, .985), (.08, 1.075), (-.22, 1.100), (-.46, 1.055), (-.60, .945), (-.60, .885), (-.42, .858), (.1, .828)], 0, smooth=True); ws = poly([(-.3, 1.5), (.98, 1.5), (.88, .88), (.72, .58), (.585, .275), (.30, .235), (-.3, .235)], .05)
    for q, where, node in ((side(swin), isdoor, 'door'), (topv(ws), notdoor, 'body')):
        for p in c.cut(lambda m: q(m) - .016, src='cab', where=where, depth=.002, lipmat='black'):
            a, b, s1, s2 = clip(p['m'], q(p['m'])); c.put('gloss', b, node); c.put('glass', a.out(-.002), node)
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    # the engine breathes through rows of scales; between them the mother-of-pearl, small chips first, larger towards the tail
    for r in range(4):
        for i in range(2):
            k_ = 1 - r * .13; z, x, w = -.99 - r * .215 - (.07 if i else 0), (.115 + i * .20) * k_, .088 * k_; f = poly([(x - w, z + .030), (x, z + .075), (x + w, z + .030), (x + w, z - .012), (x, z + .028), (x - w, z - .012)], .008)
            for p in c.cut(lambda m: np.where(m.N[:, 1] > .3, topv(f)(m), 1), src='cab', where=notdoor, depth=.030, lipmat='gloss'): c.put('matt', p['m'].out(-.029), 'body')
    rng = np.random.default_rng(3)
    def inlay(x, z, l, w, a, src):                                                                                       # one chip of shell, flush with the lacquer
        u, v = np.array([np.sin(a), np.cos(a)]), np.array([np.cos(a), -np.sin(a)]); q = [np.array([x, z]) + u * p * l + v * o * w for p, o in ((1, 0), (.15, .9), (-1, .1), (.05, -1))]; f = poly([tuple(k) for k in q], .001)
        for p in c.cut(lambda m: np.where(m.N[:, 1] > .25, topv(f)(m), 1), src=src, where=notdoor, depth=.0008, lipmat='brass'): c.put('pearl', p['m'], 'body')
    for i in range(11): t = i / 10; inlay(.60 + .11 * np.sin(t * 5.2) + .10 * t, -1.10 - 1.08 * t, .046 + .040 * t, .017 + .016 * t, .3 * np.cos(t * 5.2) + .10 + rng.normal() * .12, 'body')
    for i in range(7): t = i / 6; inlay(.665 + .055 * np.sin(t * 4.4), 1.86 - .62 * t, .058 - .020 * t, .020 - .007 * t, .25 * np.cos(t * 4.4) + rng.normal() * .1, 'body')
    # ---------------- wheels and openings
    for w, r in (('F', RF), ('R', RR)): x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, r + .046), ('x', '>', .76)), src='body', depth=0, edge=np.array([-.05, 0, 0]))
    wells(c, (RF + .048, RR + .048), (.72, .66), .96)
    # the mouth: wide, its corners drawn up, filled with the lattice of a paper door
    mp = [(-.80, .505), (-.70, .425), (-.50, .385), (0, .370), (.50, .385), (.70, .425), (.80, .505), (.785, .395), (.70, .285), (.52, .232), (0, .222), (-.52, .232), (-.70, .285), (-.785, .395)]
    mo = poly(mp, .012); I = c.cut(lim(frontv(mo), ('z', '>', 1.55)), src='body', depth=0, edge=np.array([0, 0, -.10]), lipmat='brass'); recess(c, I, 0, back=-.095)
    zz = lambda x, y: surf(B, min(abs(x), .80), y)[0][2]
    def bar(a, b, w=.007):                                                                                              # one rod of the lattice, cut off at the mouth's edge
        P = np.array([[a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] for t in np.linspace(0, 1, 40)]); P = P[np.array([float(mo(np.array([q[0]]), np.array([q[1]]))[0]) < -.006 for q in P])]
        if len(P) > 2: strip(c, 'brass', [(x, y, zz(x, y) - .045) for x, y in P[[0, len(P) // 2, -1]]], w, .010, sym=False, k=8)
    for i in range(-9, 10): bar((i * .082, .21), (i * .082, .52)); 
    for y in (.268, .318, .36): bar((-.8, y), (.8, y), .005)
    # lamps: five scales in a row on each side, and a long whisker of light that runs back over the wing
    ey = poly([(.565, .555), (.66, .535), (.925, .625), (.975, .700), (.90, .690), (.66, .612)], .012); S = c.cut(lim(frontv(ey), ('z', '>', 1.80)), src='body', depth=.05, lipmat='gloss')
    for p in S: c.add('lens', p['m'].out(-.001), sym=True); c.add('gloss', p['m'].out(-.047), sym=True)
    for i in range(5):
        x = .645 + i * .058; y = .566 + (x - .62) * .300; q, n = surf(B, x, y); a = np.arctan2(n[0], n[2]); c.add('brass', plate([(np.cos(k * np.pi / 3) * .025, np.sin(k * np.pi / 3) * .021) for k in range(6)], .020, 'z', 0, .002).rot('y', a).move(q - n * .036), sym=True); c.add('head', plate([(np.cos(k * np.pi / 3) * .019, np.sin(k * np.pi / 3) * .0155) for k in range(6)], .022, 'z', 0, .002).rot('y', a).move(q - n * .030), sym=True)
    from scipy.interpolate import LinearNDInterpolator
    k = (B.P[:, 2] > .9) & (B.A['v'] > .5); LY, LN = LinearNDInterpolator(B.P[k][:, [0, 2]], B.P[k][:, 1]), LinearNDInterpolator(B.P[k][:, [0, 2]], B.N[k])
    wh = path([(.60, 2.10), (.70, 1.97), (.775, 1.80), (.815, 1.58), (.82, 1.36), (.79, 1.16), (.725, 1.02)], 40); groove = poly([tuple(p) for p in np.vstack([wh + [.009, 0], (wh - [.009, 0])[::-1]])], 0)
    for p in c.cut(lambda m: np.where((m.A['v'] > .5) & (m.P[:, 2] > .9), topv(groove)(m), 1), src='body', where=notdoor, depth=.012, lipmat='gloss'): c.put('gloss', p['m'].out(-.011), 'body')
    strip(c, 'head', [np.array([x, float(LY(x, z)), z]) - unit(LN(x, z)) * -.001 for x, z in wh[::3]], .013, .009, k=60)
    # three scales behind the door take the air in
    for k in range(3):
        z, y, s = -.735 - k * .098, .440 + k * .108, 1 - k * .06; f = poly([(z + .072 * s, y - .070 * s), (z + .055 * s, y + .055 * s), (z - .010, y + .098 * s), (z - .062 * s, y + .060 * s), (z - .012, y + .040 * s), (z + .022 * s, y - .02)], 0, smooth=True)
        I = c.cut(lim(side(f), ('x', '>', .5)), src='body', where=notdoor, depth=0, edge=np.array([-.09, 0, -.02]), lipmat='brass' if k == 9 else 'gloss'); recess(c, [dict(p, m=p['m'].move((-.085, 0, -.02))) for p in I], 0)
    # ---------------- the tail: two eaves of light over a dark hollow
    ev = lambda x, o=0: .690 + o + .135 * np.clip(x / .88, 0, 1) ** 3.2
    xs = np.linspace(-.25, .90, 14); rp = poly([(x, ev(abs(x), -.070 + .02 * abs(x))) for x in xs] + [(x, ev(abs(x), .068 - .015 * abs(x))) for x in xs[::-1]], .004); I = c.cut(lim(frontv(rp), ('z', '<', -1.9)), src='body', depth=.035, lipmat='gloss')
    for p in I: c.put('gloss', p['m'].out(-.033), 'body')
    back = lambda x, y, d=.014: (lambda q, n: q - n * d)(*surf(B, x, y, False))
    strip(c, 'tail', [back(x, ev(x, .030 - .008 * x)) for x in np.linspace(.13, .855, 18)], .013, .012, k=70); strip(c, 'tail', [back(x, ev(x, -.026)) for x in np.linspace(.20, .83, 16)], .008, .008, k=60)
    c.add('pearl', plate([(np.cos(k * np.pi / 3) * .040, .700 + np.sin(k * np.pi / 3) * .034) for k in range(6)], .010, 'z', back(0, .70)[2] - .004, .003))
    low_ = c.cut(lambda m: m.P[:, 1] - (.200 + .15 * ss(-1.75, -2.35, m.P[:, 2])), src='body'); [c.put('carbon', p['m'], p['node']) for p in low_]
    df = poly([(-.2, .10), (.80, .10), (.77, .33), (.60, .425), (-.2, .44)], .04); I = c.cut(lim(frontv(df), ('z', '<', -2.0)), src='body', depth=0, edge=np.array([0, 0, .06]), lipmat='brass')
    c.add('matt', gridmesh(np.array([[(x, y, z) for x in np.linspace(0, .78, 8)] for y, z in ((.43, -2.40), (.38, -2.24), (.28, -2.05), (.18, -1.85), (.14, -1.66))]), (0, 2, -2.1)).flip(), sym=True)
    for x in (.09, .24, .39): c.add('carbon', plate([(-1.84, .165), (-2.18, .19), (-2.39, .25), (-2.39, .34), (-2.34, .41), (-2.10, .29)], .010, 'x', x), sym=True)
    ov = path([(.0, .036), (.085, .034), (.112, 0), (.080, -.034), (0, -.036), (-.080, -.034), (-.112, 0), (-.085, .034)], 49, closed=True); X = np.array([[(.585 + p[0] * k, .365 + p[1] * k, z) for p in ov] for z, k in ((-2.18, .82), (-2.40, .90), (-2.405, 1), (-2.24, 1.02))])
    c.add('brass', crisp(gridmesh(X[:2], (.585, .365, -2.26)).flip(), 40), crisp(gridmesh(X[1:3], (.585, .365, -1.0)), 40), crisp(gridmesh(X[2:], (.585, .365, -2.3)), 40), sym=True); c.add('black', plate([(.585 + p[0] * .85, .365 + p[1] * .85) for p in ov[:-1]], .006, 'z', -2.21, 0), sym=True)
    # ---------------- splitter, sills, floor, mirrors, plates
    q, h = skirt_line(B); o = q[q[:, 1] > 1.80]; o = np.stack([o[:, 0] * 1.015, o[:, 1] + .026 * np.clip(1 - o[:, 0], 0, 1)], 1)[::12]; c.add('carbon', plate(np.vstack([o, (o * [-1, 1])[::-1][:-1]]), .013, 'y', .152, .004))
    c.add('carbon', plate([(.96, .137), (.94, .153), (-.92, .153), (-.98, .180), (-.93, .192), (.90, .163)], .05, 'x', .965, .005), sym=True); c.add('brass', plate([(.90, .164), (.90, .170), (-.90, .188), (-.90, .182)], .006, 'x', .992, 0), sym=True)
    floorpan(c, B); mirror_arm(c, (.865, .845, .60), (.995, .945, .54), (.175, .092, .11))
    z = nose_z(B, .30); c.at['plateF'] = [0, .285, z + .016]; c.add('black', rbox(.54, .125, .04, .008, (0, .285, z - .006))); z = nose_z(B, .52, False); c.at['plateR'] = [0, .535, z - .022]; c.add('black', rbox(.54, .125, .05, .008, (0, .535, z + .004)))
    c.at['door'] = [.90, .58, .90]; c.at['sit'] = [.37, .15, -.28]; c.at['pipes'] = [[.585, .365, -2.40], [-.585, .365, -2.40]]; c.at['open'] = swing(c.at['door'], [('y', -1.1)], 1)
    # ---------------- wheels: nine pairs of brass claws round a pearl
    def spokes(R, W, ri):
        o = [('brass', cyl(.062, .034, 30, (W / 2 - .040, 0, 0), bev=.007)), ('pearl', cyl(.030, .012, 6, (W / 2 - .020, 0, 0), bev=.003))]
        for i in range(9):
            a = i / 9 * 2 * np.pi
            for s in (-1, 1): o.append(('brass', blade(.045, ri - .006, .020, .016, W / 2 - .038, W / 2 - .012, .026, a + s * .05, s * .20, n=9)))
        return o
    c.wheel('wheelF', RF, .262, .272, spokes, 'dark', 'brass', cal='plum', calnode='hubF'); c.wheel('wheelR', RR, .325, .286, spokes, 'dark', 'brass', cal='plum', calnode='hubR', front=False)
    # ---------------- inside
    floor = .175; hub = (.37, .765, .345); belt = curve([(.95, .805), (0, .805), (-.7, .88)], .1); half = lambda z, y: .795 - .05 * ss(.45, .16, y) - .06 * ss(.45, .95, z)
    n0 = len(c.parts); CP.lining(c, floor, -.66, .95, half, belt, [(-.76, floor), (.76, floor), (.76, .83), (.60, 1.05), (.42, 1.135), (-.42, 1.135), (-.60, 1.05), (-.76, .83)], doorz=(-.54, .74), card='plum', inlay='cream', accent='brass')
    CP.dash(c, 0, hub, .92, .805, .76, floor, main='leather', low='plum', accent='brass', bow=.30); CP.wheel(c, hub, tilt=.38, mark='pearl', grip='leather', spoke='brass'); CP.console(c, floor, -.60, .62, .43, .64, main='plum', accent='brass')
    for s in (-1, 1): CP.seat(c, s * .37, .25, -.21, main='plum', inlay='cream')
    CP.pedals(c, .37, floor, .76)
    tidy(c, n0)
    for p in lining: c.put('suede', p['m'].out(-.016).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
