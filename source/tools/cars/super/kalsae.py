"""칼새 (swift): a flat, sharp wedge. One line runs from the nose over the windscreen to the roof; two upright tail blades; doors that swing up."""
import numpy as np
from kit import *
from car import *
import cabin_parts as CP

ZF, ZR, RF, RR = 1.36, -1.36, .335, .352
PAINT = (.42, .13, .035)
DOOR = [(.90, .80), (.80, .50), (.70, .235), (-.42, .235), (-.60, .47), (-.655, .80), (-.52, 1.035), (-.22, 1.07), (.08, 1.045), (.40, .945), (.70, .845)]

def make(full=True):
    c = Car('kalsae'); c.at = dict(wF=[.832, RF, ZF], wR=[.825, RR, ZR], eye=[.36, .99, -.14])
    plan = [(0, 2.27), (.30, 2.245), (.62, 2.15), (.84, 1.93), (.935, 1.62), (.962, 1.3), (.945, .9), (.925, .4), (.93, -.1), (.955, -.6), (.99, -1.1), (.995, -1.45), (.975, -1.85), (.93, -2.1), (.72, -2.17), (.35, -2.2), (0, -2.21)]
    sh = curve([(2.3, .50), (2.0, .592), (1.7, .69), (1.36, .775), (1.0, .795), (.5, .79), (0, .80), (-.5, .84), (-1.0, .90), (-1.36, .925), (-1.8, .925), (-2.3, .905)], .07)
    bot = curve([(2.3, .20), (1.9, .155), (1.0, .13), (-1.0, .13), (-1.8, .20), (-2.3, .30)], .08); ys, yb = (lambda x, z: sh(z)), (lambda x, z: bot(z))
    crease = curve([(2.3, .33), (1.3, .365), (.7, .40), (0, .475), (-.7, .565), (-1.36, .64), (-2.2, .68)], .1)          # the slash along the side
    def flare(z, y):
        q = 0
        for zc, r, k in ((ZF, RF, .026), (ZR, RR, .034)): d = np.hypot(z - zc, y - r); q = q + k * np.exp(-((d - (r + .05)) / .075) ** 2) * ss(.10, .32, y)
        return q
    def side_(z, y, t, x, s):
        front, back = ss(1.75, 2.15, z), ss(-1.95, -2.15, z); fl = 1 - front - back; d = y - crease(z); k = smax(d, 0, .012); l = smax(-d, 0, .012)
        o = fl * (-.20 * k - .24 * l - .055 * ss(1.0, -.5, z) * ss(-1.2, -.8, z) * ss(.0, -.16, d) * ss(-.40, -.2, d) - .010) + flare(z, y)
        o = o + front * (-.13 * ss(1.0, .62, t) + .075 * ss(.40, .0, t)); return o + back * (-.05 * ss(.80, .30, t) - .13 * ss(.35, .0, t))
    spine = curve([(2.3, .485), (2.0, .56), (1.6, .635), (1.2, .70), (.9, .745), (0, .80), (-.6, .86), (-1.2, .905), (-1.7, .905), (-2.3, .885)], .06)
    fold = lambda z: .20 + .30 * ss(2.25, .85, z)
    def bumps(x, z):
        d = x - fold(z); w = .020 * g(x - .78, .15) * g(z - 1.30, .5) + .030 * g(x - .80, .16) * g(z + 1.42, .6)
        return w + (.030 * np.exp(-np.maximum(0, sabs(d, .008)) / .09)) * ss(2.2, 1.8, z) * ss(.75, 1.0, z) + .022 * np.exp(-sabs(x - .60, .008) / .08) * ss(-.9, -1.4, z)
    B = body(plan, ys, yb, side_, spine, bumps, crown=2.0, soft=(.004, 5), plansmooth=.02); c.layer('body', B)
    top = curve([(1.16, .70), (.8, .858), (.45, 1.0), (.12, 1.112), (-.12, 1.142), (-.45, 1.137), (-.9, 1.085), (-1.4, .995), (-1.9, .905), (-2.05, .875)], .05); base = lambda z: spine(z) - .06
    G = Glasshouse((1.14, -2.02), base, lambda z: top(z) - base(z), curve([(1.16, .66), (.85, .745), (.5, .80), (0, .80), (-.5, .775), (-1.0, .69), (-1.6, .54), (-2.1, .42)], .12), curve([(1.1, .20), (.3, .30), (-.4, .33), (-1.2, .32), (-2, .28)], .1), curve([(1.1, 2.6), (.8, 3.6), (.4, 5.5), (-.4, 6), (-1.2, 5), (-2, 4)], .1), curve([(1.1, .30), (.5, .24), (0, .10), (-.4, 0), (-2, 0)], .1))
    K = G.mesh(nt=100, nz=340); c.layer('cab', K); c.B, c.K, c.G = B, K, G; seat_glass(c, B, K, G)
    # ---------------- doors, bonnet, engine lid
    dr = poly(DOOR, .035); got = c.cut(lim(side(dr), ('x', '>', .42)), gap=.0055, depth=.022, lipmat='black', both=True)
    for p in got: c.skin.append(dict(p, node='door'))
    hood = poly([(0, 2.02), (.36, 1.97), (.60, 1.70), (.60, 1.05), (.40, .98), (0, 1.0), (-.4, .98), (-.6, 1.05), (-.6, 1.7), (-.36, 1.97)], .03)
    for p in c.cut(lambda m: np.where(m.A['v'] > 1, topv(hood)(m), 1), gap=.0045, depth=.015, lipmat='black', src='body', both=True, where=lambda p: p['node'] == 'body'): c.skin.append(p)
    # ---------------- glass
    swin = poly([(.70, .800), (.43, .905), (.12, 1.012), (-.18, 1.044), (-.45, 1.018), (-.60, .845), (-.60, .80)], .025); ws = poly([(-.2, 1.4), (.98, 1.4), (.90, .82), (.76, .62), (.605, .235), (.30, .265), (-.2, .275)], .03)
    isdoor, notdoor = (lambda p: p['node'] == 'door'), (lambda p: p['node'] == 'body')
    for p in c.cut(side(swin), src='cab', where=isdoor, depth=.006, lipmat='black'): c.put('glass', p['m'].out(-.003), 'door')
    for p in c.cut(topv(ws), src='cab', where=notdoor, depth=.006, lipmat='black'): c.put('glass', p['m'].out(-.003), 'body')
    lou = poly([(.47, -.80), (.43, -1.25), (.31, -1.86), (.15, -1.86), (.20, -1.2), (.24, -.80)], .02); L = c.cut(topv(lou), src='cab', depth=.035, lipmat='black'); recess(c, L, .045)
    deck = lambda x, z: float(np.interp(z, K.P[::-1][:0, 2], []) if 0 else 0)
    for i in range(9):                                                                                                    # louvres over the engine
        z = -.86 - i * .112; t = (z + .8) / -1.06; x0, x1 = .24 - .085 * t, .47 - .16 * t; y = float(top(z)) - .018; c.add('gloss', rbox(x1 - x0 + .02, .007, .085, .003, ((x0 + x1) / 2, y, z), rx=-.05, rz=-.05), sym=True)
    lining = [dict(p) for p in c.skin if p['src'] == 'cab']
    roof = poly([(-.3, .235), (.34, .215), (.44, -.1), (.42, -.7), (.24, -.76), (.185, -1.2), (.135, -1.9), (.12, -2.2), (-.3, -2.2)], .012)
    for p in c.cut(lambda m: np.where(m.N[:, 1] > .5, topv(roof)(m), 1), gap=.003, src='cab', where=notdoor, depth=.004, lipmat='black'): c.put('paint', p['m'], 'body')
    for p in list(c.skin):
        if p['src'] == 'cab': p['mat'] = 'gloss'
    # ---------------- wheels and openings
    for w, r in (('F', RF), ('R', RR)): x, y, z = c.at['w' + w]; c.cut(lim(arch(z, y, r + .048), ('x', '>', .74)), src='body', depth=0, edge=np.array([-.05, 0, 0]))
    wells(c, (RF + .05, RR + .05), (.68, .64), .93)
    low = lambda m: m.P[:, 1] - (.205 + .10 * ss(-1.7, -2.2, m.P[:, 2]) - .02 * ss(1.6, 2.1, m.P[:, 2]))
    fr = poly([(.16, .215), (.74, .225), (.80, .30), (.66, .375), (.20, .355)], .02); I = c.cut(lim(frontv(fr), ('z', '>', 1.6)), src='body', depth=0, edge=np.array([0, 0, -.16]), lipmat='gloss'); recess(c, I, 0, back=-.15)
    for i in range(3): c.add('gloss', rbox(.52, .007, .10, .003, (.46, .255 + i * .034, 2.05 - .03 * i), ry=.22), sym=True)
    for x in (.33, .50, .65): c.add('gloss', rbox(.006, .15, .10, .002, (x, .29, 2.06 - x * .06)), sym=True)
    # the slit under the edge of the nose: three square lamps and a line of light
    sl = poly([(.24, .425), (.80, .492), (.865, .60), (.80, .565), (.24, .475)], .008); S = c.cut(lim(frontv(sl), ('z', '>', 1.55)), src='body', depth=.055, lipmat='gloss')
    for p in S: c.add('lens', p['m'].out(-.001), sym=True); c.add('gloss', p['m'].out(-.05), sym=True)
    skin = lambda x, y: surf(B, x, y)
    for x in (.42, .53, .64):
        q, n = skin(x, .447 + (x - .24) * .118); a = np.arctan2(n[0], n[2]); c.add('dark', rbox(.078, .034, .05, .006).rot('y', a).move(q - n * .036), sym=True); c.add('head', rbox(.060, .020, .02, .005).rot('y', a).move(q - n * .012), sym=True)
    ln = [skin(x, .462 + (x - .24) * .125)[0] - skin(x, .462 + (x - .24) * .125)[1] * .010 for x in np.linspace(.27, .80, 12)]; strip(c, 'head', ln, .012, .006)
    si = poly([(-.725, .75), (-.70, .43), (-.84, .30), (-.905, .38), (-.93, .55), (-.86, .72)], .02); I = c.cut(lim(side(si), ('x', '>', .5)), src='body', depth=0, edge=np.array([-.17, 0, -.02]), lipmat='gloss'); recess(c, [dict(p, m=p['m'].move((-.16, 0, -.02))) for p in I], 0)
    for k in range(3): c.add('gloss', rbox(.10, .006, .20, .002, (.86, .42 + k * .09, -.83), rz=.12), sym=True)
    # ---------------- the tail
    rp = poly([(-.1, .47), (.70, .49), (.80, .60), (.86, .80), (.80, .845), (-.1, .845)], .02); I = c.cut(lim(frontv(rp), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .07]), lipmat='gloss'); recess(c, I, 0, back=.065)
    for i in range(7): y = .53 + i * .038; c.add('black', rbox(1.42 + .025 * i, .006, .045, .002, (0, y, -2.135)))
    tl = [(x, .815, -2.205 + .10 * ss(.55, .95, x)) for x in np.linspace(0, .80, 14)]; strip(c, 'tail', tl, .020, .014); strip(c, 'gloss', [(p[0], p[1], p[2] + .02) for p in tl], .02, .03)
    low_ = c.cut(low, src='body'); [c.put('carbon', p['m'], p['node']) for p in low_]
    df = poly([(-.1, .10), (.80, .10), (.66, .40), (-.1, .42)], .03); I = c.cut(lim(frontv(df), ('z', '<', -1.9)), src='body', depth=0, edge=np.array([0, 0, .05]), lipmat='carbon')
    ramp = gridmesh(np.array([[(x, y, z) for x in np.linspace(0, .74, 8)] for y, z in ((.40, -2.19), (.36, -2.05), (.26, -1.85), (.17, -1.65), (.135, -1.5))]), (0, 2, -1.9)).flip(); c.add('matt', ramp, sym=True)
    for x in (.10, .28, .46, .62): c.add('carbon', plate([(-1.66, .165), (-2.02, .185), (-2.225, .235), (-2.225, .33), (-2.17, .395), (-1.9, .28)], .010, 'x', x), sym=True)
    for x in (.085, .20):
        c.add('ti', lathe([[-.13, .050], [.015, .054], [.018, .050], [.012, .046], [-.13, .044]], 32).rot('y', np.pi / 2).move((x, .455, -2.20)), sym=True); c.add('black', cyl(.045, .004, 24, (x, .455, -2.10), 'z'), sym=True)
    c.add('gloss', rbox(.52, .135, .05, .02, (0, .455, -2.145)))
    finx = lambda y, z: .885 + (y - .9) * .12 + .055 * ss(-1.05, -1.7, z) - .05 * ss(-1.8, -2.25, z)
    for s in (1,):                                                                                                       # the blades
        F = [(-1.05, .885), (-1.45, .955), (-1.90, 1.012), (-2.235, 1.030), (-2.225, .93), (-2.19, .80), (-1.7, .84), (-1.3, .86)]; m = plate(F, .020, 'x', 0, .008); m.P[:, 0] += finx(m.P[:, 1], m.P[:, 2]); c.add('paint', m, sym=True)
        strip(c, 'tail', [(float(finx(y, z)), y, z - .004) for y, z in ((.875, -2.212), (.95, -2.228), (1.018, -2.236))], .012, .012)
    # ---------------- splitter, sills, floor, mirrors, plates
    q, h = skirt_line(B); k = q[:, 1] > 1.72; o = q[k]; o = np.stack([o[:, 0] * 1.03, o[:, 1] + .035 * np.clip(1 - o[:, 0], 0, 1)], 1)[::12]; P = np.vstack([o, [[.70, 1.72]], (o * [-1, 1])[::-1][:-1] if 0 else np.vstack([[[-.70, 1.72]], (o * [-1, 1])[::-1]])]); c.add('carbon', plate(P[:-1], .014, 'y', .150, .004))
    c.add('carbon', plate([(.93, .135), (.90, .155), (-.90, .155), (-.94, .185), (-.90, .20), (.88, .165)], .05, 'x', .955, .006), sym=True)
    floorpan(c, B); mirror_arm(c, (.86, .81, .60), (.985, .90, .55))
    z = nose_z(B, .26); c.add('black', rbox(.54, .13, .03, .006, (0, .265, z + .012))); c.at['plateF'] = [0, .265, z + .018]; c.at['plateR'] = [0, .64, -2.165]; c.add('black', rbox(.54, .13, .04, .006, (0, .64, -2.145)))
    c.at['door'] = [.90, .74, .86]; c.at['swing'] = [['x', 1.05], ['z', -.22]]; c.at['sit'] = [0.36, 0.13, -0.3]; c.at['pipes'] = [[x, .455, -2.20] for x in (.085, .20, -.085, -.20)]; c.at['open'] = swing(c.at['door'], [('x', 1.05), ('z', -.22)], 1)
    # ---------------- wheels: five split blades
    def spokes(R, W, ri):
        o = [('dark', cyl(.062, .03, 28, (W / 2 - .045, 0, 0), bev=.006)), ('copper', cyl(.026, .012, 6, (W / 2 - .026, 0, 0), bev=.003))]
        for i in range(5):
            a = i / 5 * 2 * np.pi
            for s in (-1, 1): o.append(('dark', blade(.045, ri - .006, .030, .042, W / 2 - .040, W / 2 - .014, .030, a + s * .10, s * .20)))
            o.append(('alu', cyl(.007, .012, 6, (W / 2 - .030, np.cos(a + .63) * .045, np.sin(a + .63) * .045))))
        return o
    c.wheel('wheelF', RF, .245, .252, spokes, 'dark', 'alu', cal='orange', calnode='hubF'); c.wheel('wheelR', RR, .325, .264, spokes, 'dark', 'alu', cal='orange', calnode='hubR', front=False)
    # ---------------- inside
    floor = .165; hub = (.36, .705, .335); bow = .26; belt = curve([(.95, .775), (0, .79), (-.7, .85)], .1); half = lambda z, y: .795 - .05 * ss(.45, .16, y) - .05 * ss(.5, .95, z) - .02
    n0 = len(c.parts); CP.lining(c, floor, -.63, .93, half, belt, [(-.76, floor), (.76, floor), (.76, .80), (.60, 1.03), (.44, 1.085), (-.44, 1.085), (-.60, 1.03), (-.76, .80)], doorz=(-.56, .70), inlay='orange')
    CP.dash(c, 0, hub, .92, .765, .755, floor, low='suede', accent='copper', bow=bow); CP.wheel(c, hub, tilt=.38, mark='orange'); CP.console(c, floor, -.56, .60, .40, .60)
    for s in (-1, 1): CP.seat(c, s * .36, .20, -.22, inlay='orange')
    CP.pedals(c, .36, floor, .74)
    tidy(c, n0)
    for p in lining: c.put('suede', p['m'].out(-.016).flip(), p['node'])
    c.finish(); return c

if __name__ == '__main__': import render; render.main(make, PAINT)
