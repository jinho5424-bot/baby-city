"""윤슬 (sunlight glittering on water): nothing on it is straight. Round wings, a drop-shaped cabin, the engine under glass, and lamps that look like glints on ripples."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.31, -1.31, .345, .360
PAINT = (.012, .135, .24)
DOOR = [(.80, .76), (.83, .52), (.74, .28), (.55, .225), (-.30, .235), (-.52, .36), (-.62, .60), (-.60, .84), (-.44, 1.02), (-.18, 1.082), (.10, 1.065), (.40, .965), (.64, .845)]

def glints(f, rows, mat, c, w=.010, h=.007, sym=True):                             # short bars of light of different lengths along lines in space
    for y, bars in rows:
        for a, b in bars: strip(c, mat, [f(t, y) for t in np.linspace(a, b, 4)], w, h, sym=sym, k=5)

def make():
    c = Car('yunseul'); c.at = dict(wF=[.815, RF, ZF], wR=[.812, RR, ZR], eye=[.36, 1.0, -.12])
    plan = [(0, 2.19), (.28, 2.165), (.55, 2.075), (.77, 1.88), (.90, 1.60), (.95, 1.28), (.935, .85), (.895, .35), (.90, -.15), (.945, -.65), (.985, -1.1), (.99, -1.45), (.955, -1.78), (.85, -2.02), (.62, -2.13), (.3, -2.165), (0, -2.17)]
    sh = curve([(2.2, .47), (1.95, .585), (1.65, .725), (1.31, .80), (.9, .775), (.4, .745), (0, .765), (-.5, .835), (-1.0, .915), (-1.31, .94), (-1.7, .905), (-2.0, .87), (-2.2, .865)], .12)
    bot = curve([(2.2, .20), (1.8, .155), (1.0, .135), (-1.0, .135), (-1.8, .20), (-2.2, .30)], .1); ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    wave = curve([(1.3, .70), (.85, .60), (.45, .47), (.05, .385), (-.3, .39), (-.6, .52), (-.85, .70), (-1.31, .82), (-2.2, .78)], .12)       # one long wave: down along the door, up over the rear wing
    def flare(z, y):
        q = 0
        for zc, r, k in ((ZF, RF, .022), (ZR, RR, .030)): d = np.hypot(z - zc, y - r); q = q + k * np.exp(-((d - (r + .06)) / .10) ** 2) * ss(.10, .32, y)
        return q
    def side_(z, y, t, x, s):
        front, back = ss(1.62, 2.05, z), ss(-1.85, -2.08, z); fl = 1 - front - back; d = y - wave(z); on = ss(1.05, .55, z)
        o = fl * (-.055 * ss(.55, 1, t) ** 1.0 - .085 * ss(.42, .0, t) - .045 * ss(.03, -.10, d) * ss(-.42, -.12, d) * on * ss(-1.0, -.7, z) - .010) + flare(z, y) * fl
        o = o + front * (.045 * np.sin(np.pi * np.clip(t, 0, 1)) - .05 * ss(.35, 0, t) - .03 * ss(.7, 1, t)); return o + back * (.05 * np.sin(np.pi * np.clip(t * .9, 0, 1)) - .16 * ss(.42, .0, t) - .0 * t)
    spine = curve([(2.2, .465), (1.9, .555), (1.5, .625), (1.2, .665), (.95, .705), (0, .76), (-.6, .83), (-1.2, .865), (-1.7, .855), (-1.95, .865), (-2.17, .895)], .09)
    def bumps(x, z): return .062 * g(x - .70, .17) * g(z - 1.33, .46) + .060 * g(x - .74, .19) * g(z + 1.30, .60) + .012 * g(x - .25, .10) * g(z - 1.35, .5)
    B = body(plan, ys, yb, side_, spine, bumps, crown=2.4, soft=(.07, 60), plansmooth=.05); c.layer('body', B)
    top = curve([(1.12, .68), (.85, .815), (.5, .985), (.15, 1.115), (-.12, 1.165), (-.45, 1.155), (-.9, 1.09), (-1.4, .985), (-1.8, .895), (-1.98, .85)], .10); base = lambda z: spine(z) - .06
    G = Glasshouse((1.10, -1.95), base, lambda z: top(z) - base(z), curve([(1.12, .64), (.8, .735), (.4, .775), (0, .765), (-.5, .72), (-1.0, .62), (-1.6, .46), (-2.0, .36)], .15), curve([(1.1, .22), (.3, .30), (-.4, .32), (-2, .26)], .1), curve([(1.1, 2.4), (.5, 2.9), (-.4, 3.1), (-1.2, 2.8), (-2, 2.4)], .1), curve([(1.1, .42), (.5, .30), (0, .12), (-.4, 0), (-2, 0)], .1))
    K = G.mesh(nt=100, nz=340); c.layer('cab', K); c.B, c.K, c.G = B, K, G; seat_glass(c, B, K, G)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    # ---------------- doors, bonnet, engine lid
    dr = poly(DOOR, 0, smooth=True); got = c.cut(lim(side(dr), ('x', '>', .42)), gap=.007, depth=.022, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    hood = poly([(0, 1.86), (.30, 1.82), (.47, 1.60), (.52, 1.25), (.50, .98), (0, .90), (-.5, .98), (-.52, 1.25), (-.47, 1.6), (-.30, 1.82)], 0, smooth=True)
    c.skin += c.cut(lambda m: np.where(m.A['v'] > 1, topv(hood)(m), 1), gap=.004, depth=.015, lipmat='black', src='body', both=True, where=notdoor)
    # ---------------- glass
    swin = poly([(.62, .815), (.36, .925), (.10, 1.015), (-.18, 1.052), (-.40, 1.02), (-.545, .915), (-.56, .85), (-.40, .81), (.1, .775)], 0, smooth=True); ws = poly([(-.3, 1.4), (.98, 1.4), (.86, .80), (.70, .52), (.565, .245), (.30, .215), (-.3, .215)], .05)
    for q, where, node in ((side(swin), isdoor, 'door'), (topv(ws), notdoor, 'body')):
        for p in c.cut(lambda m: q(m) - .016, src='cab', where=where, depth=.002, lipmat='black'):
            a, b, s1, s2 = clip(p['m'], q(p['m'])); c.put('gloss', b, node); c.put('glass', a.out(-.002), node)
    rg = poly([(-.4, -.70), (.30, -.70), (.415, -.78), (.40, -1.15), (.285, -1.60), (.17, -1.80), (-.4, -1.84)], .09)
    for p in c.cut(lambda m: topv(rg)(m) - .02, src='cab', where=notdoor, depth=.012, lipmat='black'):
        a, b, s1, s2 = clip(p['m'], topv(rg)(p['m'])); c.put('gloss', b, 'body'); c.put('glass', a.out(-.002), 'body'); c.put('gloss', lip(b, s2, .012), 'body')
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    for i in range(3): z = -1.02 - i * .24; x1 = .36 - .085 * i; pts = [(x, float(top(z)) - .010 - .10 * abs(x / .5) ** 2.4, z - .05 * abs(x)) for x in np.linspace(-x1, x1, 9)]; strip(c, 'gloss', pts, .018, .012, sym=False)        # ribs over the glass
    # ---------------- wheels and openings
    for w, r in (('F', RF), ('R', RR)): x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, r + .046), ('x', '>', .74)), src='body', depth=0, edge=np.array([-.05, 0, 0]))
    wells(c, (RF + .048, RR + .048), (.70, .64), .93)
    # nose: two drop-shaped mouths, low and wide
    mo = poly([(.20, .285), (.38, .325), (.60, .345), (.745, .335), (.79, .29), (.72, .245), (.52, .225), (.30, .235)], 0, smooth=True); I = c.cut(lim(frontv(mo), ('z', '>', 1.45)), src='body', depth=0, edge=np.array([0, 0, -.16]), lipmat='gloss'); recess(c, I, 0, back=-.15)
    for i in range(2): c.add('gloss', rbox(.56, .006, .09, .003, (.50, .27 + i * .036, 1.93 - .02 * i), ry=.30), sym=True)
    # lamps: a drop lying on each wing
    dl = poly([(.60, 2.02), (.745, 1.90), (.845, 1.70), (.875, 1.50), (.835, 1.43), (.76, 1.50), (.68, 1.68), (.60, 1.88)], 0, smooth=True); S = c.cut(lambda m: np.where((m.A['v'] > .55) & (m.P[:, 2] > 1), topv(dl)(m), 1), src='body', depth=.05, lipmat='gloss')
    for p in S: c.add('lens', p['m'].out(-.001), sym=True); c.add('gloss', p['m'].out(-.048), sym=True)
    from scipy.interpolate import LinearNDInterpolator
    k = (B.P[:, 2] > 1) & (B.A['v'] > .5); LY, LN = LinearNDInterpolator(B.P[k][:, [0, 2]], B.P[k][:, 1]), LinearNDInterpolator(B.P[k][:, [0, 2]], B.N[k])
    def on(x, z, d=.012): n = unit(LN(x, z)); return np.array([x, float(LY(x, z)), z]) - n * d
    ax = path([(.628, 1.955), (.72, 1.80), (.80, 1.62), (.842, 1.475)], 50)                                                  # the drop's long axis
    def rip(t, o): i = int(np.clip(t, 0, 1) * 49); d = unit(ax[min(49, i + 1)] - ax[max(0, i - 1)]); q = ax[i] + np.array([d[1], -d[0]]) * -o; return on(q[0], q[1])
    glints(rip, [(.034, [(.10, .16), (.20, .38), (.42, .50), (.55, .78), (.82, .90)]), (-.036, [(.12, .30), (.35, .42), (.47, .72), (.77, .84)])], 'head', c, .009, .006)
    for t in (.36, .62): i = int(t * 49); q, n = on(*ax[i], .03), unit(LN(*ax[i])); c.add('dark', cyl(.030, .03, 28, (0, 0, 0), 'z', bev=.004).rot('x', -.25).move(q - np.array([0, .004, .0])), sym=True); c.add('head', cyl(.021, .034, 24, (0, 0, 0), 'z', bev=.004).rot('x', -.25).move(q), sym=True)
    # the mouth in the rear wing, under the wave
    si = poly([(-.60, .565), (-.69, .69), (-.82, .765), (-.93, .775), (-.86, .69), (-.805, .60), (-.775, .50), (-.70, .47)], 0, smooth=True); I = c.cut(lim(side(si), ('x', '>', .5)), src='body', where=notdoor, depth=0, edge=np.array([-.15, 0, -.03]), lipmat='gloss'); recess(c, [dict(p, m=p['m'].move((-.14, 0, -.03))) for p in I], 0)
    # ---------------- the tail
    tp = lambda x, y: surf(B, x, y, False); rp = poly([(-.2, .60), (.45, .615), (.72, .66), (.835, .735), (.76, .775), (.45, .775), (-.2, .77)], .015); I = c.cut(lim(frontv(rp), ('z', '<', -1.6)), src='body', depth=.03, lipmat='gloss')
    for p in I: c.put('gloss', p['m'].out(-.028), 'body'); c.put('lens', p['m'].out(-.001), 'body')
    def back(x, y): q, n = tp(x, y); return q - n * .012
    W1 = lambda x: .690 + .022 * np.sin(x * 9.0 + .6) * (.4 + x); rows = []
    rng = np.random.default_rng(5)
    for off, seed in ((.036, 0), (.012, 1), (-.012, 2), (-.034, 3)):
        x, L = .03 + .03 * (seed % 2), []
        while x < .76 - .10 * abs(off) / .036 * (off < 0): l = float(rng.choice([.012, .03, .055, .09])); L.append((x, min(x + l, .775))); x += l + float(rng.choice([.012, .02, .035]))
        rows.append((off, L))
    glints(lambda x, o: back(x, float(W1(x) + o * (1 - .35 * ss(.5, .8, x)) + .035 * ss(.5, .8, x))), rows, 'tail', c, .010, .008)
    low_ = c.cut(lambda m: m.P[:, 1] - (.195 + .15 * ss(-1.6, -2.15, m.P[:, 2]) - .012 * ss(1.5, 2.1, m.P[:, 2])), src='body'); [c.put('carbon', p['m'], p['node']) for p in low_]
    df = poly([(-.2, .10), (.74, .10), (.70, .33), (.55, .415), (-.2, .43)], .04); I = c.cut(lim(frontv(df), ('z', '<', -1.75)), src='body', depth=0, edge=np.array([0, 0, .06]), lipmat='carbon')
    c.add('matt', gridmesh(np.array([[(x, y, z) for x in np.linspace(0, .72, 8)] for y, z in ((.42, -2.12), (.37, -1.98), (.27, -1.80), (.18, -1.62), (.14, -1.45))]), (0, 2, -1.9)).flip(), sym=True)
    for x in (.12, .30, .47): c.add('carbon', plate([(-1.62, .165), (-1.95, .19), (-2.13, .25), (-2.13, .34), (-2.08, .40), (-1.85, .29)], .009, 'x', x), sym=True)
    ov = path([(.0, .034), (.045, .030), (.066, 0), (.045, -.030), (0, -.034), (-.045, -.030), (-.066, 0), (-.045, .030)], 49, closed=True)
    X = np.array([[(.595 + p[0] * k, .355 + p[1] * k, z) for p in ov] for z, k in ((-1.95, .80), (-2.13, .90), (-2.135, 1), (-2.0, 1.02))]); c.add('ti', crisp(gridmesh(X[:2], (.595, .355, -2.0)).flip(), 40), crisp(gridmesh(X[1:3], (.595, .355, -1.0)), 40), crisp(gridmesh(X[2:], (.595, .355, -2.05)), 40), sym=True); c.add('black', plate([(.595 + p[0] * .85, .355 + p[1] * .85) for p in ov[:-1]], .006, 'z', -1.98, 0), sym=True)
    # ---------------- lip, sills, floor, mirrors, plates
    q, h = skirt_line(B); k = q[:, 1] > 1.62; o = q[k]; o = np.stack([o[:, 0] * 1.02, o[:, 1] + .028 * np.clip(1 - o[:, 0], 0, 1)], 1)[::12]; c.add('carbon', plate(np.vstack([o, [[-.66, 1.62]], (o * [-1, 1])[::-1][:-1]])[:-1] if 0 else np.vstack([o, (o * [-1, 1])[::-1][:-1]]), .013, 'y', .152, .004))
    c.add('carbon', plate([(.86, .137), (.84, .152), (-.82, .152), (-.88, .172), (-.84, .182), (.80, .160)], .05, 'x', .925, .005), sym=True)
    floorpan(c, B); mirror_arm(c, (.84, .80, .56), (.965, .905, .50), (.165, .088, .11))
    z = nose_z(B, .30); c.at['plateF'] = [0, .285, z + .016]; c.add('black', rbox(.54, .125, .04, .008, (0, .285, z - .006))); z = nose_z(B, .50, False); c.at['plateR'] = [0, .515, z - .022]; c.add('black', rbox(.54, .125, .05, .008, (0, .515, z + .004)))
    c.at['door'] = [.87, .55, .80]; c.at['sit'] = [0.36, 0.1, -0.26]; c.at['pipes'] = [[.595, .355, -2.13], [-.595, .355, -2.13]]; c.at['open'] = swing(c.at['door'], [('y', -1.1)], 1)
    # ---------------- the engine, on show
    def engine():
        zc = -1.12; c.add('matt', plate([(-.60, -.62), (.60, -.62), (.52, -1.72), (-.52, -1.72)], .01, 'y', .50, 0)); c.add('dark', rbox(.34, .20, .56, .03, (0, .60, zc)))
        for s in (1,):
            m = rbox(.17, .085, .58, .022, (0, 0, 0)); c.add('teal', m.rot('z', -.55).move((.205, .735, zc)), sym=True)
            for i in range(9): c.add('alu', rbox(.12, .012, .010, .004, (0, .046, -.23 + i * .0575)).rot('z', -.55).move((.205, .735, zc)), sym=True)
            for i in range(6): c.add('steel', cyl(.007, .012, 6, (.075 * (1 if i % 2 else -1), .042, -.26 + i * .104), 'y').rot('z', -.55).move((.205, .735, zc)), sym=True)
            for i in range(4):
                z = zc - .195 + i * .13; c.add('chrome', lathe([[0, .026], [.10, .027], [.125, .034], [.135, .046], [.131, .046], [.120, .032], [.10, .024], [0, .023]], 24).rot('z', np.pi / 2).move((.062, .715, z)), sym=True); c.add('black', cyl(.024, .004, 20, (.062, .73, z), 'y'), sym=True)
                c.add('ti', tube([(.29, .68, z), (.36, .66, z - .01), (.385, .58, z - .03), (.36, .50, z - .05)], .020, 10, 16), sym=True)
        c.add('alu', rbox(.24, .018, .60, .006, (0, .722, zc))); c.add('steel', tube([(0, .77, zc - .24), (0, .77, zc + .24)], .012, 10)); 
        for s in (-1, 1): c.add('carbon', tube([(s * .44, .80, -.68), (s * .12, .795, -1.42)], .016, 10)); c.add('dark', cyl(.05, .09, 24, (s * .16, .66, zc + .36), 'z', bev=.006))
        c.add('black', plate([(-.62, .40), (.62, .40), (.56, .86), (.40, .97), (-.40, .97), (-.56, .86)], .012, 'z', -.645, 0))
        wall = np.array([[(x, y, z) for y in (.50, .82)] for x, z in ((.60, -.64), (.55, -1.1), (.42, -1.6), (.20, -1.85), (0, -1.88))]); m = gridmesh(wall); m = m.flip() if (m.N * (np.array([0, .6, -1.1]) - m.P)).sum() < 0 else m; c.add('black', m, sym=True)
    engine()
    # ---------------- wheels: twelve thin vanes that turn like a whirlpool
    def spokes(R, W, ri):
        o = [('alu', cyl(.058, .03, 28, (W / 2 - .040, 0, 0), bev=.006)), ('teal', cyl(.024, .012, 24, (W / 2 - .022, 0, 0), bev=.003))]
        for i in range(12): o.append(('alu', blade(.045, ri - .006, .022, .020, W / 2 - .036, W / 2 - .012, .022, i / 12 * 2 * np.pi, .55, n=10)))
        return o
    c.wheel('wheelF', RF, .245, .262, spokes, 'dark', 'alu', cal='teal', calnode='hubF'); c.wheel('wheelR', RR, .305, .272, spokes, 'dark', 'alu', cal='teal', calnode='hubR', front=False)
    # ---------------- inside
    floor = .165; hub = (.36, .715, .355); belt = curve([(.95, .755), (0, .755), (-.7, .83)], .1); half = lambda z, y: .765 - .05 * ss(.45, .16, y) - .06 * ss(.45, .95, z)
    n0 = len(c.parts); CP.lining(c, floor, -.60, .90, half, belt, [(-.74, floor), (.74, floor), (.74, .78), (.58, 1.0), (.40, 1.085), (-.40, 1.085), (-.58, 1.0), (-.74, .78)], doorz=(-.50, .66), card='cream', inlay='leather')
    CP.dash(c, 0, hub, .90, .755, .73, floor, main='leather', low='cream', accent='alu', bow=.30); CP.wheel(c, hub, tilt=.38, mark='teal', grip='leather', spoke='alu'); CP.console(c, floor, -.55, .62, .40, .60, main='cream')
    for s in (-1, 1): CP.seat(c, s * .36, .205, -.20, main='cream', inlay='leather')
    CP.pedals(c, .36, floor, .74)
    tidy(c, n0)
    for p in lining: c.put('suede', p['m'].out(-.016).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
