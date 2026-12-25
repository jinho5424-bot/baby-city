"""솔개 (black kite): built like a long-distance racer. A narrow cockpit between four separate wings, a fin down its back, claw marks for lamps."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.45, -1.45, .345, .360
PAINT = (.72, .73, .74)
DOOR = [(.78, .60), (.72, .42), (.62, .245), (-.48, .245), (-.66, .40), (-.72, .62), (-.60, .92), (-.36, 1.035), (-.05, 1.055), (.25, .985), (.52, .84)]

def make():
    c = Car('solgae'); c.at = dict(wF=[.850, RF, ZF], wR=[.838, RR, ZR], eye=[.31, .95, -.17])
    plan = [(0, 2.34), (.32, 2.335), (.62, 2.30), (.84, 2.20), (.955, 1.98), (.99, 1.70), (.992, 1.45), (.975, 1.15), (.92, .80), (.875, .40), (.87, 0), (.895, -.45), (.955, -.90), (1.0, -1.30), (1.01, -1.55), (.995, -1.95), (.965, -2.25), (.86, -2.36), (.5, -2.39), (0, -2.40)]
    sh = curve([(2.34, .44), (2.1, .60), (1.8, .735), (1.45, .79), (1.15, .755), (.80, .665), (.35, .625), (-.1, .64), (-.5, .69), (-.95, .79), (-1.45, .855), (-1.9, .84), (-2.4, .80)], .1)
    bot = curve([(2.34, .16), (1.9, .135), (1.0, .125), (-1.0, .125), (-1.9, .18), (-2.4, .28)], .08); ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    def flare(z, y):
        q = 0
        for zc, r, k in ((ZF, RF, .018), (ZR, RR, .024)): d = np.hypot(z - zc, y - r); q = q + k * np.exp(-((d - (r + .06)) / .09) ** 2) * ss(.10, .32, y)
        return q
    def side_(z, y, t, x, s):
        front, back = ss(2.05, 2.28, z), ss(-2.15, -2.33, z); fl = 1 - front - back; mid = ss(1.05, .55, z) * ss(-1.05, -.55, z)
        o = fl * (-.030 * ss(.6, 1, t) - .050 * ss(.35, 0, t) - .115 * mid * g(t - .52, .26)) + flare(z, y) * (1 - back) * (1 - front)                              # the flank between the wheels is hollowed out
        o = o + front * (.02 * np.sin(np.pi * t) - .05 * ss(.4, 0, t)); return o + back * (-.03 * ss(.6, .2, t) - .12 * ss(.35, 0, t))
    spine = curve([(2.34, .385), (2.0, .435), (1.6, .475), (1.2, .535), (.9, .59), (.3, .65), (-.5, .70), (-1.2, .735), (-1.8, .73), (-2.4, .72)], .09)
    def bumps(x, z): return .020 * g(x - .74, .12) * g(z - 1.45, .5) + .015 * g(x - .78, .14) * g(z + 1.5, .6) + .012 * g(x, .16) * ss(2.2, 1.7, z)
    B = body(plan, ys, yb, side_, spine, bumps, crown=lambda a: .10 * a + .90 * ss(.20, .58, a), soft=(.045, 30), plansmooth=.04); c.layer('body', B)
    top = curve([(1.10, .56), (.85, .69), (.55, .86), (.25, 1.0), (-.05, 1.085), (-.30, 1.105), (-.65, 1.08), (-1.1, .985), (-1.6, .86), (-2.1, .745), (-2.25, .71)], .09); base = lambda z: spine(z) - .07
    G = Glasshouse((1.08, -2.20), base, lambda z: top(z) - base(z), curve([(1.1, .46), (.7, .60), (.3, .665), (-.1, .67), (-.6, .62), (-1.2, .47), (-1.8, .30), (-2.25, .20)], .15), curve([(1.1, .16), (.3, .24), (-.4, .28), (-2.2, .24)], .1), curve([(1.1, 2.3), (.4, 2.7), (-.4, 2.8), (-2.2, 2.4)], .1), curve([(1.1, .46), (.5, .36), (0, .14), (-.4, 0), (-2.2, 0)], .1))
    K = G.mesh(nt=100, nz=340); c.layer('cab', K); c.B, c.K = B, K; seat_glass(c, B, K, G)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    # ---------------- doors, panels
    dr = poly(DOOR, .04); got = c.cut(lim(side(dr), ('x', '>', .36)), gap=.007, depth=.022, lipmat='black', both=True); c.skin += [dict(p, node='door') for p in got]
    for zz, sg in ((1.98, 1), (-1.02, -1)):                                                                              # seams where the front and rear clamshells meet the middle
        f = (lambda m, z0=(.985 if sg > 0 else -.90): np.where(m.A['v'] > .3, np.abs(m.P[:, 2] - z0 - .10 * np.abs(m.P[:, 0])) - .0022, 1)); c.cut(f, src='body', where=notdoor, depth=.015, lipmat='black')
    # ---------------- glass: one visor from door to door
    swin = poly([(.50, .74), (.24, .895), (-.04, .985), (-.30, .985), (-.52, .885), (-.60, .74), (-.45, .715), (.2, .70)], .03); ws = poly([(-.3, 1.4), (.98, 1.4), (.80, .74), (.62, .42), (.46, .14), (.25, .10), (-.3, .095)], .03)
    for q, where, node in ((side(swin), isdoor, 'door'), (topv(ws), notdoor, 'body')):
        for p in c.cut(lambda m: q(m) - .018, src='cab', where=where, depth=.002, lipmat='black'): a, b, s1, s2 = clip(p['m'], q(p['m'])); c.put('gloss', b, node); c.put('glass', a.out(-.002), node)
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    for k in range(5):                                                                                                   # slots over the engine
        z = -.98 - k * .17; w = .30 - k * .030; f = poly([(.055, z + .05), (w, z + .015), (w, z - .040), (.055, z - .005)], .010)
        for p in c.cut(lambda m: np.where(m.N[:, 1] > .3, topv(f)(m), 1), src='cab', where=notdoor, depth=.03, lipmat='gloss'): c.put('matt', p['m'].out(-.03), 'body')
    # ---------------- wheels and openings
    for w, r in (('F', RF), ('R', RR)): x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, r + .046), ('x', '>', .76)), src='body', depth=0, edge=np.array([-.05, 0, 0]))
    wells(c, (RF + .048, RR + .048), (.70, .64), .95)
    for sg, zc in ((1, ZF), (-1, ZR)):                                                                                   # louvres on top of each wheel let the air out
        for k in range(4):
            z = zc + (.19 - k * .125); f = poly([(.70, z + .03), (.90, z + .03), (.90, z - .03), (.70, z - .03)], .012)
            for p in c.cut(lambda m: np.where(m.A['v'] > .9, topv(f)(m), 1), src='body', where=notdoor, depth=.012, lipmat='gloss'): q = p['m'].copy(); q.P[:, 1] -= .012 + .28 * (z + .03 - q.P[:, 2]) * 1.0; c.put('gloss', q, 'body')
    # nose: a wide low mouth under a flying blade
    mo = poly([(-.4, .20), (.70, .205), (.78, .26), (.70, .335), (-.4, .345)], .025); I = c.cut(lim(frontv(mo), ('z', '>', 1.8)), src='body', depth=0, edge=np.array([0, 0, -.22]), lipmat='gloss'); recess(c, I, 0, back=-.21)
    for x in (.18, .36, .54): c.add('gloss', rbox(.006, .14, .16, .002, (x, .27, 2.20)), sym=True)
    c.add('orange', rbox(1.30, .010, .07, .004, (0, .262, 2.285)))
    # three claw marks on each side
    skin = lambda x, y, d, f=True: (lambda q, n: q - n * d)(*surf(B, x, y, f))
    def claws(front, col, x0, y0, dx, lean, h, w):
        for k in range(3):
            xa, xb = x0 + k * dx, x0 + k * dx + lean; hh = h * (1 - .14 * k); pts = [(xa - w, y0), (xb - w * .4, y0 + hh), (xb + w * .4, y0 + hh), (xa + w, y0)]; f = poly(pts, .004)
            for p in c.cut(lim(frontv(f), ('z', '>', 1.6) if front else ('z', '<', -1.8)), src='body', depth=.03, lipmat='gloss'): c.add('gloss', p['m'].out(-.028), sym=True); c.add('lens', p['m'].out(-.001), sym=True)
            strip(c, col, [skin(xa + (xb - xa) * t, y0 + hh * t, .010, front) for t in np.linspace(.10, .92, 7)], w * 1.1, .008)
    claws(True, 'head', .635, .415, .078, .055, .155, .014); claws(False, 'tail', .610, .52, .070, .045, .165, .013)
    for k, x in enumerate((.55,)): q, n = surf(B, x, .435); c.add('gloss', cyl(.034, .05, 28, (0, 0, 0), 'z', bev=.006).move(q - n * .012), sym=True); c.add('head', cyl(.023, .054, 24, (0, 0, 0), 'z', bev=.004).move(q - n * .012), sym=True)
    # ---------------- the tail is open: mesh, a red bar, one big exhaust
    rp = poly([(-.4, .40), (.50, .40), (.545, .52), (.52, .69), (-.4, .69)], .03); I = c.cut(lim(frontv(rp), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .10]), lipmat='gloss'); recess(c, I, 0, back=.095)
    for i in range(6): c.add('black', rbox(1.04, .005, .03, .002, (0, .44 + i * .042, -2.33)))
    for i in range(-5, 6): c.add('black', rbox(.005, .25, .03, .002, (i * .088, .545, -2.325)))
    c.add('ti', lathe([[-.16, .078], [.05, .086], [.055, .080], [.045, .074], [-.16, .070]], 40).rot('y', np.pi / 2).move((0, .56, -2.40))); c.add('black', cyl(.072, .004, 28, (0, .56, -2.27), 'z')); c.add('gloss', lathe([[-.02, .086], [-.02, .118], [.02, .118], [.02, .086]], 40).rot('y', np.pi / 2).move((0, .56, -2.36)))
    low_ = c.cut(lambda m: m.P[:, 1] - (.190 + .12 * ss(-1.9, -2.35, m.P[:, 2])), src='body'); [c.put('carbon', p['m'], p['node']) for p in low_]
    df = poly([(-.4, .08), (.80, .08), (.76, .36), (-.4, .365)], .02); I = c.cut(lim(frontv(df), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .06]), lipmat='carbon')
    c.add('matt', gridmesh(np.array([[(x, y, z) for x in np.linspace(0, .80, 8)] for y, z in ((.37, -2.37), (.33, -2.2), (.24, -1.95), (.16, -1.75), (.13, -1.55))]), (0, 2, -1.9)).flip(), sym=True)
    for x in (.12, .30, .48, .66): c.add('carbon', plate([(-1.72, .135), (-2.10, .150), (-2.42, .20), (-2.42, .30), (-2.36, .35), (-2.05, .25)], .010, 'x', x), sym=True)
    # ---------------- fin and wing
    fin = [(-.42, 1.085), (-.90, 1.105), (-1.60, 1.110), (-2.30, 1.115), (-2.36, 1.10), (-2.26, .72), (-1.7, .80), (-1.1, .95), (-.62, 1.05)]; c.add('paint', plate(fin, .018, 'x', 0, .006)); c.add('orange', plate([(-1.72, 1.110), (-2.30, 1.115), (-2.36, 1.10), (-2.335, .985), (-1.72, .985)], .022, 'x', 0, .004))
    af = [(0, 0), (.02, .016), (.08, .026), (.17, .024), (.27, .008), (.27, .003), (.16, .004), (.06, -.006), (.015, -.010)]
    xs = np.linspace(-.93, .93, 41); X = np.array([[(x, 1.055 + .012 * (1 - (x / .93) ** 2) - q[1] * 1.0 + .03 * (q[0] / .27), -2.24 - q[0]) for q in af + af[:1]] for x in xs]); m = gridmesh(X); m = m if (m.N[:, 1] * (m.P[:, 1] - 1.06)).mean() > 0 else m.flip(); c.add('carbon', crisp(m, 40))
    c.add('carbon', rbox(1.84, .010, .075, .004, (0, 1.105, -2.515), rx=.35))
    for s in (1,): c.add('paint', plate([(-2.18, 1.03), (-2.20, 1.12), (-2.30, 1.155), (-2.58, 1.165), (-2.58, .93), (-2.40, .92)], .012, 'x', .935, .004), sym=True); c.add('dark', plate([(-2.02, .74), (-2.10, .74), (-2.20, .98), (-2.30, 1.06), (-2.38, 1.07), (-2.44, 1.06), (-2.44, 1.085), (-2.34, 1.10), (-2.24, 1.085), (-2.14, 1.0)], .012, 'x', .30, .003), sym=True)
    # ---------------- splitter, sills, floor, mirrors, plates
    q, h = skirt_line(B); o = q[q[:, 1] > 1.86]; o = np.stack([o[:, 0] * 1.015, o[:, 1] + .055 * np.clip(1.1 - o[:, 0], 0, 1)], 1)[::12]; c.add('carbon', plate(np.vstack([o, (o * [-1, 1])[::-1][:-1]]), .014, 'y', .128, .004)); c.add('orange', plate([(1.88, .135), (2.12, .135), (2.08, .225), (1.88, .24)], .010, 'x', .985, .003), sym=True)
    c.add('carbon', plate([(.96, -.98), (.96, .98), (.70, .98), (.70, -.98)], .014, 'y', .128, .004), sym=True)
    floorpan(c, B); mirror_arm(c, (.84, .735, 1.18), (.90, .885, 1.10), (.17, .085, .10), node='body')
    c.at['plateF'] = [0, .405, nose_z(B, .405) + .004]; c.at['plateF'] = [0, .300, 2.352]; c.add('black', rbox(.54, .125, .02, .006, (0, .300, 2.338))); c.at['plateR'] = [0, .330, -2.440]; c.add('black', rbox(.54, .125, .02, .006, (0, .330, -2.425)))
    c.at['door'] = [.80, .60, .72]; c.at['swing'] = [['x', .95], ['z', -.35]]; c.at['sit'] = [0.31, 0.1, -0.32]; c.at['pipes'] = [[0, .56, -2.40]]; c.at['open'] = swing(c.at['door'], [('x', .95), ('z', -.35)], 1)
    # ---------------- wheels: covered rims with narrow slots, like a turbine
    def spokes(R, W, ri):
        o = [('gloss', cyl(.050, .034, 28, (W / 2 - .034, 0, 0), bev=.008)), ('orange', cyl(.026, .012, 6, (W / 2 - .014, 0, 0), bev=.003))]
        for i in range(10): o.append(('dark', blade(.042, ri - .004, .024, .118, W / 2 - .030, W / 2 - .010, .014, i / 10 * 2 * np.pi, .16, crown=.005)))
        o.append(('orange', lathe([[W / 2 - .0055, ri - .030], [W / 2 - .0050, ri - .022]], 56))); return o
    c.wheel('wheelF', RF, .255, .250, spokes, 'dark', 'dark', cal='orange', calnode='hubF'); c.wheel('wheelR', RR, .315, .262, spokes, 'dark', 'dark', cal='orange', calnode='hubR', front=False)
    # ---------------- inside
    floor = .150; hub = (.31, .690, .29); belt = curve([(.95, .62), (0, .665), (-.8, .72)], .1); half = lambda z, y: .665 - .04 * ss(.40, .15, y) - .10 * ss(.35, .90, z)
    n0 = len(c.parts); CP.lining(c, floor, -.66, .86, half, belt, [(-.62, floor), (.62, floor), (.62, .80), (.45, 1.0), (.25, 1.06), (-.25, 1.06), (-.45, 1.0), (-.62, .80)], doorz=(-.60, .60), wall=.36, card='carbon', inlay='suede', accent='orange')
    CP.dash(c, 0, hub, .84, .665, .615, floor, main='suede', low='carbon', accent='orange', bow=.30, cowl=.045); CP.wheel(c, hub, tilt=.36, R=.158, mark='orange'); CP.console(c, floor, -.58, .54, .36, .54, w=.10, main='carbon', accent='orange')
    for s in (-1, 1): CP.seat(c, s * .31, .175, -.24, inlay='suede', main='leather', w=.46)
    CP.pedals(c, .31, floor, .68)
    for s in (-1, 1): c.add('steel', tube([(s * .56, floor, -.60), (s * .52, .70, -.60), (s * .36, 1.02, -.58), (0, 1.055, -.57)], .018, 10, 30)); c.add('steel', tube([(s * .40, .98, -.58), (s * .47, .84, .10), (s * .50, .66, .52)], .015, 8, 24))       # roll cage
    CP.pillar(c, [(0.362, 0.56), (0.362, 0.35), (0.362, 0.14), (0.362, -0.02)]); tidy(c, n0)
    for p in lining: c.put('suede', p['m'].out(-.014).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
