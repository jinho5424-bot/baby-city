"""해태 (the stone guardian): engine in front, long bonnet, cabin far back, wide shoulders. Scales in its mouth, heavy brows, tail lamps like its curled mane."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.42, -1.42, .352, .366
PAINT = (.17, .36, .30)
DOOR = [(.70, .86), (.76, .62), (.72, .30), (.66, .245), (-.55, .245), (-.72, .42), (-.80, .70), (-.80, .88), (-.70, 1.06), (-.50, 1.175), (-.30, 1.19), (0, 1.15), (.35, 1.01)]

def make():
    c = Car('haetae'); c.at = dict(wF=[.825, RF, ZF], wR=[.822, RR, ZR], eye=[.37, 1.10, -.62])
    plan = [(0, 2.30), (.35, 2.285), (.66, 2.215), (.86, 2.03), (.945, 1.75), (.972, 1.42), (.95, 1.0), (.918, .5), (.915, 0), (.93, -.5), (.97, -1.0), (1.0, -1.42), (.985, -1.8), (.93, -2.12), (.83, -2.30), (.55, -2.375), (0, -2.40)]
    sh = curve([(2.3, .70), (2.05, .765), (1.75, .835), (1.42, .875), (1.0, .868), (.4, .858), (-.2, .862), (-.7, .895), (-1.1, .955), (-1.42, .985), (-1.8, .970), (-2.4, .955)], .09)
    bot = curve([(2.3, .19), (1.9, .155), (1.0, .14), (-1.0, .14), (-1.9, .20), (-2.4, .30)], .08); ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    l1 = curve([(1.42, .56), (.9, .60), (0, .655), (-.9, .74), (-1.42, .80), (-2.4, .80)], .1); l2 = curve([(1.42, .30), (.8, .31), (0, .36), (-.7, .46), (-1.42, .55), (-2.4, .5)], .1)
    def flare(z, y):
        q = 0
        for zc, r, k in ((ZF, RF, .026), (ZR, RR, .034)): d = np.hypot(z - zc, y - r); q = q + k * (ss(r + .185, r + .10, d)) * ss(.10, .30, y)                                  # squared-off wheel arches: a flat lip with a step
        return q
    def side_(z, y, t, x, s):
        front, back = ss(1.80, 2.12, z), ss(-2.05, -2.28, z); fl = 1 - front - back; u, w = y - l1(z), y - l2(z)
        o = fl * (-.20 * smax(u, 0, .010) - .16 * smax(-u, 0, .010) + .42 * smax(-w, 0, .02) * ss(.16, .28, y) - .22 * smax(.24 - y, 0, .02) - .008) + flare(z, y) * (1 - back) * (1 - front * .6)
        o = o + front * (.012 * ss(1, .80, t) - .055 * ss(.80, .30, t) + .035 * ss(.30, .05, t)); return o + back * (.030 * ss(1.0, .90, t) - .05 * ss(.92, .55, t) - .13 * ss(.40, .0, t))
    spine = curve([(2.3, .715), (2.0, .800), (1.6, .858), (1.1, .895), (.6, .912), (0, .92), (-1.0, .95), (-1.6, .965), (-2.0, .965), (-2.25, .985), (-2.4, .992)], .06)
    def bumps(x, z):
        b = x - (.30 + .05 * (z - .8)); w = .022 * ss(.03, -.03, b) * ss(2.0, 1.5, z) * ss(.35, .7, z)                                                         # the raised middle of the bonnet
        return w + .040 * g(x - .76, .14) * g(z - 1.42, .50) + .035 * g(x - .78, .16) * g(z + 1.45, .6)
    B = body(plan, ys, yb, side_, spine, bumps, crown=2.6, soft=(.006, 7), plansmooth=.025); c.layer('body', B)
    top = curve([(.72, .865), (.45, .985), (.10, 1.135), (-.20, 1.235), (-.50, 1.270), (-.85, 1.255), (-1.25, 1.18), (-1.65, 1.065), (-1.95, .965), (-2.1, .91)], .07); base = lambda z: spine(z) - .07
    G = Glasshouse((.70, -2.05), base, lambda z: top(z) - base(z), curve([(.72, .70), (.45, .765), (0, .795), (-.5, .785), (-1.0, .73), (-1.5, .64), (-2.1, .55)], .12), curve([(.7, .20), (0, .26), (-.5, .28), (-2, .24)], .1), curve([(.7, 2.8), (.3, 3.8), (-.5, 4.6), (-1.3, 4.0), (-2, 3.0)], .1), curve([(.7, .34), (.2, .26), (-.3, .06), (-.6, 0), (-2, 0)], .1))
    K = G.mesh(nt=100, nz=340); c.layer('cab', K); c.B, c.K = B, K; seat_glass(c, B, K, G)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    # ---------------- doors and bonnet
    dr = poly(DOOR, .03); got = c.cut(lim(side(dr), ('x', '>', .45)), gap=.007, depth=.022, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    hood = poly([(0, 2.06), (.50, 2.02), (.70, 1.86), (.735, 1.42), (.70, .82), (.58, .66), (0, .72), (-.58, .66), (-.70, .82), (-.735, 1.42), (-.70, 1.86), (-.50, 2.02)], .04)
    # bonnet vents: three gills each side of the bulge
    for k in range(3):
        z = 1.40 - k * .115; v = poly([(.40, z + .035), (.60, z + .015), (.60, z - .030), (.40, z - .010)], .012)
        for p in c.cut(lambda m: np.where(m.A['v'] > 1, topv(v)(m), 1), src='body', where=notdoor, depth=.03, lipmat='gloss'): c.put('matt', p['m'].out(-.028), 'body')
    c.skin += c.cut(lambda m: np.where(m.A['v'] > 1, topv(hood)(m), 1), gap=.0045, depth=.015, lipmat='black', src='body', both=True, where=notdoor)
    # ---------------- glass
    swin = poly([(.42, .935), (.10, 1.075), (-.22, 1.150), (-.45, 1.150), (-.62, 1.085), (-.725, .955), (-.725, .915), (.42, .895)], .02); ws = poly([(-.3, 1.0), (.98, 1.0), (.90, .42), (.70, .10), (.585, -.165), (.30, -.21), (-.3, -.215)], .03)
    qw = poly([(-.86, 1.02), (-.80, 1.085), (-.90, 1.10), (-1.18, 1.045), (-1.30, .995), (-.90, .985)], .012)
    for q, where, node in ((side(swin), isdoor, 'door'), (topv(ws), notdoor, 'body'), (lim(side(qw), ('x', '>', .4)), notdoor, 'body')):
        for p in c.cut(lambda m: q(m) - .014, src='cab', where=where, depth=.002, lipmat='black'): a, b, s1, s2 = clip(p['m'], q(p['m'])); c.put('gloss', b, node); c.put('glass', a.out(-.002), node)
    rg = poly([(-.4, -1.02), (.42, -1.02), (.50, -1.30), (.46, -1.78), (.36, -1.88), (-.4, -1.90)], .05)
    for p in c.cut(lambda m: np.where(m.N[:, 1] > .3, topv(rg)(m) - .02, 1), src='cab', where=notdoor, depth=.012, lipmat='black'): a, b, s1, s2 = clip(p['m'], topv(rg)(p['m'])); c.put('gloss', b, 'body'); c.put('glass', a.out(-.002), 'body')
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    # ---------------- wheels and openings
    for w, r in (('F', RF), ('R', RR)): x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, r + .050), ('x', '>', .76)), src='body', depth=0, edge=np.array([-.05, 0, 0]))
    wells(c, (RF + .052, RR + .052), (.68, .62), .94)
    # the mouth: a wide arch full of scales
    mp = [(-.655, .30), (-.625, .44), (-.55, .545), (-.42, .575), (-.20, .555), (0, .490), (.20, .555), (.42, .575), (.55, .545), (.625, .44), (.655, .30), (.60, .245), (0, .24), (-.60, .245)]; mo = poly(mp, .02); I = c.cut(lim(frontv(mo), ('z', '>', 1.7)), src='body', depth=0, edge=np.array([0, 0, -.09]), lipmat='gloss'); recess(c, I, 0, back=-.085)
    zz = lambda x, y: surf(B, abs(x), y)[0][2]; rim = path([(p[0] * 1.012, .42 + (p[1] - .42) * 1.03) for p in mp], 90, closed=True); strip(c, 'copper', [(x, y, zz(x, y) - .006) for x, y in rim[::2]], .010, .012, sym=False, k=140)
    sc = np.array([(np.sin(t) * .040, -np.cos(t) * .034 if abs(t) < np.pi / 2 else .020) for t in np.linspace(-np.pi / 2, np.pi / 2, 9)] + [(.040, .022), (-.040, .022)])
    for j in range(8):
        y = .580 - j * .044
        for i in range(-9, 10):
            x = (i + (.5 if j % 2 else 0)) * .080
            if float(mo(np.array([abs(x)]), np.array([y - .012]))[0]) > -.034: continue
            m = plate(sc, .006, 'z', 0, .002).rot('x', .22); q = surf(B, abs(x), y)[0]; c.add('dark', m.move((x, y, q[2] - .050)))
    for s in (-1, 1): F = np.array([(.300, .60), (.385, .60), (.372, .46), (.350, .335), (.338, .335), (.318, .46)]); m = plate(F, .05, 'z', 0, .012); m.P[:, 2] += zz(.34, .42) - .035 + .10 * (m.P[:, 1] - .42) ** 2; c.add('paint', m if s > 0 else m.mirror())       # two fangs
    # brows and eyes
    ey = poly([(.545, .635), (.62, .600), (.905, .655), (.985, .725), (.90, .742), (.62, .690)], .012); S = c.cut(lim(frontv(ey), ('z', '>', 1.86)), src='body', depth=.05, lipmat='gloss')
    for p in S: c.add('lens', p['m'].out(-.001), sym=True); c.add('gloss', p['m'].out(-.047), sym=True)
    skin = lambda x, y, d: (lambda q, n: q - n * d)(*surf(B, x, y))
    strip(c, 'head', [skin(x, .682 + (x - .62) * .155, .012) for x in np.linspace(.60, .855, 9)], .012, .009); strip(c, 'head', [skin(x, .632 + (x - .62) * .165, .012) for x in np.linspace(.625, .72, 4)], .012, .016); strip(c, 'head', [skin(x, .632 + (x - .62) * .165, .012) for x in np.linspace(.745, .84, 4)], .012, .016)
    lo = poly([(.66, .275), (.82, .295), (.85, .44), (.70, .43)], .02); I = c.cut(lim(frontv(lo), ('z', '>', 1.6)), src='body', depth=0, edge=np.array([0, 0, -.12]), lipmat='gloss'); recess(c, I, 0, back=-.115)
    for k in range(3): c.add('gloss', rbox(.17, .006, .08, .002, (.76, .315 + k * .038, 2.02), ry=.5), sym=True)
    # gills behind the front wheel
    for k in range(3):
        z = .955 - k * .075; f = poly([(z + .022, .42), (z + .034, .56), (z + .012, .66), (z - .020, .66), (z - .004, .56), (z - .016, .42)], .008)
        for p in c.cut(lim(side(f), ('x', '>', .5)), src='body', where=notdoor, depth=.04, lipmat='gloss'): c.put('matt', p['m'].out(-.038), 'body')
    # ---------------- the tail
    rp = poly([(-.2, .66), (.70, .67), (.90, .70), (.915, .84), (.84, .885), (-.2, .885)], .02); I = c.cut(lim(frontv(rp), ('z', '<', -1.85)), src='body', depth=.035, lipmat='gloss')
    for p in I: c.put('gloss', p['m'].out(-.033), 'body')
    back = lambda x, y, d=.016: (lambda q, n: q - n * d)(*surf(B, x, y, False))
    th = np.linspace(np.pi / 2, np.pi / 2 - 2 * np.pi * 1.45, 70); rr = np.linspace(.080, .022, 70); cu = np.vstack([[(x, .853) for x in np.linspace(.40, .745, 10)], np.stack([.772 + rr * np.cos(th), .773 + rr * np.sin(th)], 1)]); strip(c, 'tail', [back(x, y) for x, y in cu[::2]], .014, .013, k=110); strip(c, 'tail', [back(x, .853) for x in np.linspace(0, .39, 6)], .010, .006)
    for q in (0, 1): t2 = np.linspace(2.5, 3.9, 14); strip(c, 'tail', [back(.772 + (.125 + .038 * q) * np.cos(t), .773 + (.105 + .03 * q) * np.sin(t)) for t in t2], .010 - .002 * q, .007)       # two more hairs of the mane
    low_ = c.cut(lambda m: m.P[:, 1] - (.205 + .10 * ss(-1.8, -2.3, m.P[:, 2])), src='body'); [c.put('carbon', p['m'], p['node']) for p in low_]
    df = poly([(-.2, .10), (.62, .10), (.56, .37), (.48, .41), (-.2, .41)], .03); I = c.cut(lim(frontv(df), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .06]), lipmat='carbon')
    c.add('matt', gridmesh(np.array([[(x, y, z) for x in np.linspace(0, .62, 8)] for y, z in ((.42, -2.36), (.37, -2.2), (.27, -2.0), (.18, -1.8), (.145, -1.6))]), (0, 2, -1.9)).flip(), sym=True)
    for x in (.10, .27, .44): c.add('carbon', plate([(-1.80, .165), (-2.15, .185), (-2.36, .24), (-2.36, .33), (-2.32, .395), (-2.05, .29)], .010, 'x', x), sym=True)
    ex = poly([(.60, .30), (.86, .30), (.88, .42), (.60, .42)], .05); I = c.cut(lim(frontv(ex), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .10]), lipmat='gloss'); recess(c, I, 0, back=.095)
    for x in (.675, .795): c.add('ti', lathe([[-.14, .044], [.018, .050], [.021, .046], [.014, .041], [-.14, .039]], 32).rot('y', np.pi / 2).move((x, .36, back(x, .37, 0)[2] - .002)), sym=True); c.add('black', cyl(.040, .004, 24, (x, .36, -2.18), 'z'), sym=True)
    # ---------------- splitter, sills, floor, mirrors, plates
    q, h = skirt_line(B); o = q[q[:, 1] > 1.78]; o = np.stack([o[:, 0] * 1.02, o[:, 1] + .03 * np.clip(1 - o[:, 0], 0, 1)], 1)[::12]; c.add('carbon', plate(np.vstack([o, (o * [-1, 1])[::-1][:-1]]), .014, 'y', .160, .004))
    c.add('carbon', plate([(.98, .142), (.95, .160), (-.93, .160), (-.98, .190), (-.93, .204), (.92, .170)], .05, 'x', .945, .006), sym=True)
    floorpan(c, B); mirror_arm(c, (.845, .885, .36), (.985, .985, .30), (.18, .10, .11))
    z = nose_z(B, .33); c.at['plateF'] = [0, .300, z + .010]; c.add('black', rbox(.54, .125, .06, .008, (0, .300, z - .024))); z = nose_z(B, .55, False); c.at['plateR'] = [0, .545, z - .020]; c.add('black', rbox(.54, .125, .05, .008, (0, .545, z + .006)))
    c.at['door'] = [.90, .55, .72]; c.at['sit'] = [0.37, 0.24, -0.77]; c.at['pipes'] = [[x, .36, -2.38] for x in (.675, .795, -.675, -.795)]; c.at['open'] = swing(c.at['door'], [('y', -1.1)], 1)
    # ---------------- wheels: seven broad, chiselled spokes in bronze
    def spokes(R, W, ri):
        o = [('copper', cyl(.066, .034, 28, (W / 2 - .042, 0, 0), bev=.008)), ('gloss', cyl(.030, .010, 24, (W / 2 - .022, 0, 0), bev=.003))]
        for i in range(7):
            a = i / 7 * 2 * np.pi; o += [('copper', blade(.045, ri - .006, .040, .078, W / 2 - .038, W / 2 - .012, .030, a, 0, crown=.010)), ('gloss', blade(.13, ri - .012, .010, .030, W / 2 - .0215, W / 2 + .000, .006, a, 0, crown=0))]
        return o
    c.wheel('wheelF', RF, .255, .264, spokes, 'dark', 'copper', cal='copper', calnode='hubF'); c.wheel('wheelR', RR, .305, .276, spokes, 'dark', 'copper', cal='copper', calnode='hubR', front=False)
    # ---------------- inside
    floor = .185; hub = (.37, .815, -.115); belt = curve([(.95, .86), (0, .865), (-.9, .90)], .1); half = lambda z, y: .785 - .05 * ss(.45, .16, y) - .06 * ss(0, .5, z)
    n0 = len(c.parts); CP.lining(c, floor, -1.16, .46, half, belt, [(-.74, floor), (.74, floor), (.74, .86), (.62, .90), (-.62, .90), (-.74, .86)], doorz=(-.68, .56), card='tan', inlay='leather', accent='copper')
    CP.dash(c, 0, hub, .50, .885, .765, floor, main='leather', low='tan', accent='copper', bow=.25); CP.wheel(c, hub, tilt=.40, mark='copper', grip='leather', spoke='dark'); CP.console(c, floor, -1.10, .18, .52, .69, w=.17, main='leather', accent='copper')
    for s in (-1, 1): CP.seat(c, s * .37, .30, -.74, main='tan', inlay='leather')
    CP.pedals(c, .37, floor, .28); c.add('leather', rbox(1.40, .02, .85, .008, (0, .885, -1.58)))
    tidy(c, n0); CP.pillar(c, [(.452, .46), (.452, .33), (.452, .20), (.478, .07), (.505, -.03), (.527, -.13), (.543, -.22), (.558, -.32), (.572, -.44)], .020, inn=.005)
    for p in lining: c.put('suede', p['m'].out(-.016).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
