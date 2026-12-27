"""현무 (the black tortoise that guards the north): an armoured car as long as a room. Its lower flanks, grille and bonnet carry the pattern of a tortoise's
shell; thick windows in bolted steel frames, firing ports under them, run-flat tyres on bead-locked rims, a steel ram in front."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.62, -1.62, .425, .425
PAINT = (.014, .032, .034)
DOOR = [(1.02, 1.10), (1.02, .56), (.94, .45), (-.12, .45), (-.20, .53), (-.20, 1.72), (-.12, 1.80), (.40, 1.80), (.52, 1.735), (.97, 1.25)]
DOOR2 = [(-.235, .53), (-.30, .45), (-1.00, .45), (-1.10, .62), (-1.23, .97), (-1.25, 1.10), (-1.25, 1.72), (-1.17, 1.80), (-.31, 1.80), (-.235, 1.72)]

def hexes(r):                                                                     # distance to the nearest edge of a honeycomb of cells with inner radius r
    a = np.array([[1, 0], [.5, 3 ** .5 / 2], [-.5, 3 ** .5 / 2]]); s = np.array([2 * r, 2 * r * 3 ** .5])
    def f(u, v):
        q = np.stack([np.ravel(u), np.ravel(v)], 1); c1 = np.round(q / s) * s; c2 = (np.round(q / s - .5) + .5) * s; d = np.where(((q - c1) ** 2).sum(1)[:, None] < ((q - c2) ** 2).sum(1)[:, None], q - c1, q - c2)
        return (r - np.abs(d @ a.T).max(1)).reshape(np.shape(u))
    return f

def lugwheel(c, node, R, W, ri, spokes, front):                                    # a wheel of car.py with blocks of tread and a bolted ring that holds the bead
    c.wheel(node, R, W, ri, spokes, 'dark', 'dark', tread=False, cal='brass', calnode='hub' + node[-1], front=front)
    for i in range(40):
        a = i / 40 * 2 * np.pi
        for s in (-1, 1): c.add('rubber', rbox(W * .36, .020, .040, .004, k=1).rot('y', s * .32).move((s * W * .29, R + .002, 0)).rot('x', a + s * .04), node=node)
        c.add('rubber', rbox(W * .16, .018, .030, .004, (0, R + .001, 0), k=1).rot('x', a + .08), node=node)
    for i in range(24): a = i / 24 * 2 * np.pi; c.add('steel', cyl(.0085, .010, 6, (W / 2 + .003, np.cos(a) * (ri + .004), np.sin(a) * (ri + .004)), bev=.002), node=node)
    c.add('dark', lathe([[W / 2 - .02, ri - .014], [W / 2 + .001, ri - .012], [W / 2 + .002, ri + .020], [W / 2 - .008, ri + .026]], 48), node=node)

def make():
    c = Car('hyeonmu'); c.hi, c.mid = 42000, 13000; c.at = dict(wF=[.840, RF, ZF], wR=[.840, RR, ZR], eye=[.43, 1.50, -.02])
    plan = [(0, 2.60), (.45, 2.590), (.76, 2.53), (.92, 2.36), (.985, 2.06), (1.0, 1.62), (1.0, .8), (1.0, -1.62), (.992, -2.2), (.955, -2.46), (.84, -2.585), (.45, -2.63), (0, -2.64)]
    sh = curve([(2.6, 1.035), (2.3, 1.105), (1.7, 1.150), (.9, 1.165), (-1, 1.175), (-2.64, 1.175)], .08); bot = curve([(2.6, .43), (2.2, .40), (1, .385), (-1, .385), (-2.2, .42), (-2.64, .48)], .08)
    ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    def flare(z, y):                                                               # square-cut arches
        q = 0
        for zc in (ZF, ZR): d = np.maximum(np.abs(z - zc) * .80 + np.maximum(y - RF, 0) * .62, np.maximum(np.abs(z - zc), y - RF)); q = q + .042 * ss(RF + .165, RF + .125, d)
        return q
    def side_(z, y, t, x, s):
        front, back = ss(2.02, 2.36, z), ss(-2.25, -2.50, z); fl = 1 - front - back; u, w = y - .905, y - .50
        o = fl * (-.16 * smax(u, 0, .008) + .020 * ss(.93, .915, y) * ss(.45, .47, y) - .35 * smax(-w, 0, .012) - .020) + flare(z, y) * fl
        o = o + front * (.015 * ss(1, .80, t) - .02 * ss(.75, .40, t) - .03 * ss(.30, .0, t)); return o + back * (.012 * ss(1.0, .92, t) - .05 * ss(.40, .0, t))
    spine = curve([(2.6, 1.050), (2.3, 1.150), (1.7, 1.215), (1.1, 1.245), (.6, 1.245), (-2.64, 1.24)], .06)
    def bumps(x, z): b = np.abs(x) - (.40 + .04 * (z - 1)); return .028 * ss(.02, -.02, b) * ss(2.42, 2.25, z) * ss(.6, 1.0, z) + .022 * g(x - .80, .14) * g(z - 1.62, .6)
    B = body(plan, ys, yb, side_, spine, bumps, crown=3.2, n=(820, 128, 64), soft=(.010, 8), plansmooth=.022); c.layer('body', B)
    top = curve([(1.22, 1.13), (1.05, 1.235), (.80, 1.435), (.55, 1.640), (.36, 1.785), (.22, 1.850), (0, 1.885), (-1.0, 1.905), (-2.0, 1.890), (-2.30, 1.868), (-2.41, 1.780), (-2.50, 1.50), (-2.58, 1.12)], .035); base = lambda z: spine(z) - .10
    G = Glasshouse((1.20, -2.57), base, lambda z: top(z) - base(z), curve([(1.2, .86), (.6, .915), (0, .930), (-1.8, .925), (-2.6, .90)], .1), curve([(1.2, .08), (.5, .145), (0, .165), (-2.6, .165)], .1), curve([(1.2, 7), (.2, 9), (-2, 9), (-2.6, 8)], .1), curve([(1.2, .16), (.3, .10), (0, .02), (-2.0, 0), (-2.3, -.02), (-2.6, -.10)], .1))
    K = G.mesh(nt=110, nz=420); c.layer('cab', K); c.B, c.K = B, K; seat_glass(c, B, K, G)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    # ---------------- doors, bonnet, tailgate
    got = c.cut(lim(side(poly(DOOR, .025)), ('x', '>', .55)), gap=.009, depth=.030, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    got = c.cut(lim(side(poly(DOOR2, .025)), ('x', '>', .55)), gap=.009, depth=.030, lipmat='black', both=True, where=notdoor); c.skin += got
    hood = poly([(-.2, 2.44), (.60, 2.41), (.755, 2.28), (.80, 1.70), (.775, 1.20), (.70, 1.12), (-.2, 1.16)], .04)
    louv = [poly([(.47, z + .030), (.69, z + .014), (.69, z - .022), (.47, z - .006)], .008) for z in (1.92, 1.83, 1.74, 1.65)]
    for q in louv:
        for p in c.cut(lambda m: np.where(m.A['v'] > 1, topv(q)(m), 1), src='body', where=notdoor, depth=.03, lipmat='gloss'): c.put('matt', p['m'].out(-.028), 'body')
    got = c.cut(lambda m: np.where(m.A['v'] > 1, topv(hood)(m), 1), gap=.007, depth=.02, lipmat='black', src='body', both=True, where=notdoor); c.skin += got
    gate = poly([(-.2, .62), (.76, .62), (.80, .70), (.80, 1.40), (.70, 1.80), (-.2, 1.82)], .03); got = c.cut(lim(frontv(gate), ('z', '<', -2.36)), gap=.008, depth=.02, lipmat='black', both=True, where=notdoor); c.skin += got
    # ---------------- windows: each pane sits deep in a steel frame with bolts all round
    def pane(q, sel, where, node, frame, bolt, depth=.024):
        f = lambda m: np.where(sel(m), q(m), 1)
        for p in c.cut(lambda m: f(m) - frame, src='cab', where=where, depth=.004, lipmat='black'):
            a, b, s1, s2 = clip(p['m'], q(p['m'])); c.put('dark', b.out(.007), node); c.put('dark', lip(b.out(.007), s2, depth), node); c.put('glass', a.out(-depth + .006), node)
            for P, N in ring_(p['m'], q, frame * .52, bolt): u = unit(N); a1 = np.arctan2(u[2], u[0]); c.add('steel', cyl(.0075, .008, 6, bev=.002).rot('z', np.arcsin(np.clip(u[1], -1, 1))).rot('y', -a1).move(P + u * .010), node=node, sym=True)
    def ring_(m, q, d, step):                                                       # evenly spaced spots along the middle of a frame
        v = np.abs(q(m) - d); i = np.where((v < .006) & (m.P[:, 0] > -.001))[0]; out = []; left = list(i)
        while left: k = left.pop(0); out.append((m.P[k], m.N[k])); left = [j for j in left if np.linalg.norm(m.P[j] - m.P[k]) > step]
        return out
    w1 = poly([(.80, 1.315), (.44, 1.675), (.38, 1.715), (-.115, 1.715), (-.115, 1.315)], .025); w2 = poly([(-.32, 1.315), (-1.16, 1.315), (-1.16, 1.715), (-.32, 1.715)], .025); w3 = poly([(-1.40, 1.315), (-2.18, 1.315), (-2.10, 1.715), (-1.40, 1.715)], .025)
    S = lambda m: (m.P[:, 0] > .5) & (m.N[:, 0] > .4)
    pane(side(w1), S, isdoor, 'door', .036, .115); pane(side(w2), S, notdoor, 'body', .036, .115); pane(side(w3), S, notdoor, 'body', .036, .115)
    ws = poly([(-.9, .98), (.70, .955), (.735, .90), (.665, .42), (.60, .385), (-.9, .345)], .02); pane(topv(ws), lambda m: (m.N[:, 2] > .3) & (m.P[:, 2] > .1), notdoor, 'body', .040, .13)
    rw = poly([(-.9, 1.36), (.60, 1.36), (.555, 1.69), (-.9, 1.70)], .03); pane(frontv(rw), lambda m: (m.N[:, 2] < -.5) & (m.P[:, 2] < -2.3), notdoor, 'body', .036, .13)
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    # ---------------- wheel openings
    for w in 'FR': x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, RF + .062), ('x', '>', .62)), src='body', depth=0, edge=np.array([-.06, 0, 0]))
    n = len(c.parts); wells(c, (RF + .064, RR + .064), (.56, .56), .97); c.parts[n:] = [(clip(m, .37 - m.P[:, 1])[0], a, b) for m, a, b in c.parts[n:]]
    for z in (ZF - .515, ZR - .515): c.add('rubber', rbox(.29, .30, .012, .004, (.835, .285, z), rx=.10), sym=True); c.add('steel', rbox(.27, .022, .018, .003, (.835, .40, z + .008)), sym=True)
    # ---------------- the shell: a honeycomb cut into the lower flanks, and a few cells of it on the bonnet
    H = hexes(.072); fl = poly([(1.00, .50), (1.00, .84), (.93, .885), (-.93, .885), (-1.00, .84), (-1.00, .50)], .01)
    def shell(m): z, y = m.P[:, 2], m.P[:, 1]; return np.maximum(np.maximum(H(y - .70, z) - .0055, fl(z, y)), .7 - m.P[:, 0])
    for p in c.cut(shell, src='body', depth=.009, lipmat='gloss'): c.put('gloss', p['m'].out(-.0085), p['node'])
    Hb = hexes(.060); hb = poly([(-.9, 2.30), (.16, 2.30), (.30, 2.10), (.18, 1.75), (.10, 1.42), (-.9, 1.40)], .0)
    for p in c.cut(lambda m: np.where(m.A['v'] > 1, np.maximum(Hb(m.P[:, 0], m.P[:, 2] - 1.8) - .0035, topv(hb)(m)), 1), src='body', where=notdoor, depth=.006, lipmat='gloss'): c.put('gloss', p['m'].out(-.0055), 'body')
    # ---------------- the face
    zz = lambda x, y: surf(B, min(abs(x), .90), y)[0][2]
    mo = poly([(-.60, .985), (.60, .985), (.655, .93), (.60, .70), (.56, .665), (-.56, .665), (-.60, .70), (-.655, .93)], .012); I = c.cut(lim(frontv(mo), ('z', '>', 2.0)), src='body', depth=0, edge=np.array([0, 0, -.12]), lipmat='dark'); recess(c, I, 0, back=-.118)
    Hg = hexes(.040)
    for p in I:                                                                    # the grille is a honeycomb of steel, deep enough to stop a bullet
        a, b, s1, s2 = clip(p['m'], Hg(p['m'].P[:, 0], p['m'].P[:, 1] - .825) - .0075); q = a.move((0, 0, -.022)); c.put('dark', q, 'body'); c.put('dark', lip(q, s1, np.array([0, 0, -.045])), 'body')
    rim = path([(-.60, .985), (-.3, .985), (.3, .985), (.60, .985), (.655, .93), (.60, .70), (.56, .665), (-.56, .665), (-.60, .70), (-.655, .93)], 120, closed=True, k=.9); strip(c, 'brass', [(x, y, zz(x, y) + .000) for x, y in rim[::2]], .012, .014, sym=False, k=150)
    # lamps: a flat box with three six-sided eyes behind a guard of steel bars
    ey = poly([(.690, .945), (.925, .945), (.955, .915), (.955, .815), (.700, .815)], .012); L = c.cut(lim(frontv(ey), ('z', '>', 2.0)), src='body', depth=.07, lipmat='gloss')
    for p in L: c.add('lens', p['m'].out(-.010), sym=True); c.add('gloss', p['m'].out(-.068), sym=True)
    hx = lambda r: [(np.cos(k * np.pi / 3) * r, np.sin(k * np.pi / 3) * r) for k in range(6)]
    for x in (.742, .815, .888): q, n = surf(B, x, .885); a = np.arctan2(n[0], n[2]) * .6; c.add('chrome', plate(hx(.031), .03, 'z', 0, .004).rot('y', a).move(q - n * .052), sym=True); c.add('head', plate(hx(.024), .03, 'z', 0, .003).rot('y', a).move(q - n * .044), sym=True)
    lampline = lambda y, d: [(lambda q, n: q - n * d)(*surf(B, x, y)) for x in np.linspace(.712, .935, 8)]
    strip(c, 'head', lampline(.832, .020), .012, .010)
    for y in (.862, .912): strip(c, 'dark', lampline(y, -.012), .010, .008)
    # the ram: a steel beam on two horns, tow hooks, two round fog lamps
    q, h = skirt_line(B)
    X = np.linspace(0, .93, 16); beam = [(x, .575, zz(x, .575) + .060 - .02 * (x / .93) ** 6) for x in X]
    strip(c, 'dark', beam, .085, .150, k=70)
    for y in (.535, .615): strip(c, 'black', [(x, y, z + .044) for x, _, z in beam[:-1]], .006, .012, k=60)
    for x in (.34, .50, .66, .82): c.add('steel', cyl(.012, .012, 6, (x, .575, zz(x, .575) + .107), 'z', bev=.003), sym=True)
    c.add('dark', tube([(.30, .64, zz(.30, .64) + .055), (.30, .90, zz(.3, .9) + .075), (.24, 1.00, zz(.3, .97) + .070), (0, 1.015, zz(.05, .97) + .070)], .024, 12, 40), sym=True); c.add('dark', tube([(.30, .80, zz(.3, .8) + .075), (0, .80, zz(0, .8) + .075)], .018, 10, 8), sym=True)
    c.add('red', ring(.034, .011, 24, 8, 'x', (.44, .475, zz(.44, .50) + .062)), sym=True)
    c.add('dark', plate([(0, .50), (.62, .50), (.52, .40), (0, .385)], .02, 'z', zz(.2, .50) - .015, .004).rot('x', 0), sym=True)
    c.add('chrome', cyl(.050, .03, 28, (.80, .475, zz(.80, .48) - .01), 'z', bev=.006), sym=True); c.add('head', cyl(.038, .034, 24, (.80, .475, zz(.80, .48) - .008), 'z', bev=.006), sym=True)
    # ---------------- flanks: ports, handles, hinges, steps, fuel flap
    sx = lambda y, z: sidex(B, y, z)
    for z, node in ((.12, 'door'), (-.74, 'body'), (-1.70, 'body')):
        x = sx(1.08, z); c.add('dark', cyl(.052, .014, 28, (x + .004, 1.085, z), bev=.004), node=node, sym=True); c.add('steel', cyl(.034, .014, 24, (x + .012, 1.085, z), bev=.003), node=node, sym=True); c.add('black', rbox(.006, .008, .05, .002, (x + .020, 1.085, z)), node=node, sym=True)
        for k in range(6): a = k * np.pi / 3; c.add('steel', cyl(.005, .008, 6, (x + .012, 1.085 + .044 * np.sin(a), z + .044 * np.cos(a))), node=node, sym=True)
    for z, node in ((-.075, 'door'), (-1.125, 'body')): x = sx(1.0, z); c.add('black', rbox(.012, .058, .175, .005, (x + .001, 1.0, z)), node=node, sym=True); c.add('dark', rbox(.022, .026, .160, .009, (x + .022, 1.005, z)), node=node, sym=True)
    for z in (1.035, -.218):
        for y in (.60, 1.00): x = sx(y, z); c.add('dark', cyl(.017, .085, 16, (x + .010, y, z), 'y', bev=.004), sym=True)
    c.add('dark', plate([(1.05, .345), (1.02, .385), (-1.02, .385), (-1.05, .345)], .19, 'x', .985, .008), sym=True)
    for i in range(26): c.add('steel', rbox(.13, .006, .012, .002, (1.0, .388, -.96 + i * .077), k=1), sym=True)
    for z in (.7, -.7): c.add('black', rbox(.30, .04, .05, .006, (.80, .365, z)), sym=True)
    x = sx(1.075, -2.06); c.add('dark', cyl(.062, .012, 32, (x + .002, 1.075, -2.06), bev=.003)); c.add('steel', cyl(.010, .012, 6, (x + .007, 1.075, -2.025)))
    # ---------------- the tail: two slabs of light, vents, four pipes in the bumper, a step
    zb = lambda x, y: surf(B, min(abs(x), .93), y, False)[0][2]
    tl = poly([(.835, .74), (.955, .74), (.965, 1.12), (.835, 1.12)], .012); L = c.cut(lim(frontv(tl), ('z', '<', -2.44)), src='body', where=notdoor, depth=.045, lipmat='gloss')
    for p in L: c.add('gloss', p['m'].out(-.043), sym=True)
    for k in range(5): y = .785 + k * .072; q, n = surf(B, .895, y, False); a = np.arctan2(n[0], n[2]); c.add('tail', plate([(np.cos(t) * .037, np.sin(t) * .031) for t in np.arange(6) * np.pi / 3], .02, 'z', 0, .003).rot('y', a + np.pi).move(q - n * .024), sym=True)
    strip(c, 'tail', [(x, 1.135, zb(x, 1.12) - .004) for x in np.linspace(0, .80, 12)], .012, .014, k=40)
    c.add('brass', plate(hx(.052), .014, 'z', (0, 1.02, zb(0, 1.02) - .006), .004)); c.add('gloss', plate(hx(.038), .014, 'z', (0, 1.02, zb(0, 1.02) - .011), .003))
    beam = [(x, .54, zb(x, .56) - .055 + .03 * (x / .93) ** 6) for x in X]; strip(c, 'dark', beam, .10, .15, k=70)
    for i in range(14): c.add('steel', rbox(.05, .006, .012, .002, (.05 + i * .06, .618, zb(.05 + i * .06, .56) - .055), k=1), sym=True)
    for x in (.62, .73): c.add('ti', lathe([[-.14, .036], [.020, .040], [.023, .037], [.016, .033], [-.14, .032]], 28).rot('y', np.pi / 2).move((x, .435, -2.58)), sym=True); c.add('black', cyl(.032, .004, 20, (x, .435, -2.50), 'z'), sym=True)
    c.add('dark', plate([(0, .49), (.86, .49), (.80, .39), (0, .37)], .02, 'z', -2.50, .004), sym=True)
    # ---------------- roof: a hatch, rails, aerials, a bar of lamps
    c.add('dark', cyl(.27, .030, 48, (0, 1.912, -.95), 'y', bev=.008)); c.add('black', cyl(.225, .034, 48, (0, 1.914, -.95), 'y', bev=.006)); c.add('steel', tube([(-.08, 1.93, -.95), (-.07, 1.965, -.95), (.07, 1.965, -.95), (.08, 1.93, -.95)], .009, 8, 24))
    for k in range(12): a = k * np.pi / 6; c.add('steel', cyl(.007, .010, 6, (.248 * np.cos(a), 1.929, -.95 + .248 * np.sin(a)), 'y'))
    for z in (-1.26, -1.22): c.add('dark', cyl(.018, .09, 14, (.07, 1.915, z)), sym=True)
    c.add('dark', tube([(.70, 1.875, .05), (.70, 1.925, -.03), (.70, 1.940, -1.0), (.70, 1.930, -2.05), (.70, 1.875, -2.15)], .014, 10, 40), sym=True)
    for z in (-.55, -1.5): c.add('dark', rbox(.03, .06, .06, .008, (.70, 1.905, z)), sym=True)
    c.add('black', rbox(1.06, .052, .07, .012, (0, 1.892, .115))); [c.add('head', rbox(.105, .030, .02, .005, (-.45 + i * .15, 1.893, .146))) for i in range(7)]
    for x, h_ in ((-.42, .62), (.42, .42)): c.add('black', cyl(.016, .04, 14, (x, 1.905, -2.02), 'y')); c.add('black', tube([(x, 1.92, -2.02), (x, 1.92 + h_, -2.10)], .0035, 6))
    # ---------------- floor, mirrors, plates
    floorpan(c, B); mirror_arm(c, (.905, 1.24, .74), (1.085, 1.33, .70), (.20, .20, .13))
    z = zz(0, .47); c.at['plateF'] = [0, .575, zz(0, .575) + .116]; c.add('black', rbox(.54, .125, .02, .006, (0, .575, zz(0, .575) + .100))); z = zb(0, .86); c.at['plateR'] = [0, .86, z - .022]; c.add('black', rbox(.56, .145, .03, .008, (0, .86, z - .004)))
    c.at['door'] = [.975, .80, 1.02]; c.at['sit'] = [.43, .62, -.17]; c.at['pipes'] = [[x, .435, -2.60] for x in (.62, .73, -.62, -.73)]; c.at['open'] = swing(c.at['door'], [('y', -1.1)], 1)
    # ---------------- wheels: six thick blades like the seams of a shell
    def spokes(R, W, ri):
        o = [('dark', cyl(.075, .05, 6, (W / 2 - .040, 0, 0), bev=.008)), ('brass', cyl(.040, .012, 6, (W / 2 - .012, 0, 0), bev=.003))]
        for i in range(6): a = i * np.pi / 3; o += [('dark', blade(.055, ri - .008, .085, .125, W / 2 - .032, W / 2 - .010, .040, a, 0, crown=.006)), ('gloss', blade(.12, ri - .05, .018, .034, W / 2 - .012, W / 2 - .002, .006, a, 0, crown=0))]
        return o
    lugwheel(c, 'wheelF', RF, .285, .280, spokes, True); lugwheel(c, 'wheelR', RR, .285, .280, spokes, False)
    # ---------------- inside
    floor = .47; hub = (.43, 1.120, .455); belt = curve([(1.2, 1.205), (-2.4, 1.215)], 0); half = lambda z, y: .865 - .03 * ss(.75, .50, y) - .05 * ss(.6, 1.1, z)
    n0 = len(c.parts); CP.lining(c, floor, -2.20, 1.08, half, belt, [(-.82, floor), (.82, floor), (.82, 1.20), (-.82, 1.20)], doorz=(-.17, .93), card='leather', inlay='tan', accent='brass')
    CP.dash(c, 0, hub, 1.02, 1.215, .85, floor, main='leather', low='tan', accent='brass', bow=.12); CP.wheel(c, hub, tilt=.36, R=.185, mark='brass', grip='leather', spoke='dark'); CP.console(c, floor, -1.15, .62, .80, 1.0, w=.24, main='leather', accent='brass')
    for z in (-.10, -1.12):
        for s in (-1, 1): CP.seat(c, s * .43, .72, z, main='tan', inlay='leather', trim='black', lean=.36, w=.56)
    CP.pedals(c, .43, floor, .88)
    tidy(c, n0)
    for p in lining: c.put('suede', p['m'].out(-.028).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
