# Step 1 of building assets/cars: reads the source .blend files (pip install bpy) and writes raw triangles per part.
#   python3 extract.py <blend dir> <out dir> [name ...]
# Source: https://github.com/vevalabs/openx-assets (src/vehicles/*, MPL-2.0 AND CC-BY-4.0), authors in assets/CREDITS.md
import bpy, sys, os, json, re
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

SRC, OUT = sys.argv[1], sys.argv[2]
CARS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cars.json')))
names = sys.argv[3:] or list(CARS)

# car space of the game: metres, y up, +z forward, x = left
def conv(a): return np.stack([a[:, 1], a[:, 2], a[:, 0]], 1)

def mat_info(m):
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m and m.node_tree else None
    if not b: return (.1, .1, .1), 0, .6
    i = b.inputs
    return tuple(i['Base Color'].default_value[:3]), i['Metallic'].default_value, i['Roughness'].default_value

def klass(mat, obj):
    if mat == 'Wheel_Badge' or re.match(r'License_Plate', obj): return None                      # drawn by the game (Korean plates)
    if mat == 'Body': return 'paint'
    if re.search(r'^(Body_Glass|Glass)$', mat): return 'glass'
    if re.search(r'^Lens_(Clear|Smoked)$', mat): return 'lens'
    if mat == 'Lamp_White' and re.search(r'Light_(Low|High|Day|Position)', obj): return 'head'
    if mat in ('Lamp_Red', 'Lens_Red', 'Reflector_Red', 'Lamp_Red_Dark'): return 'tail'
    return 'trim'

for name in names:
    cfg = CARS[name]
    bpy.ops.wm.open_mainfile(filepath=os.path.join(SRC, cfg['src'] + '.blend'), use_scripts=False)
    dg = bpy.context.evaluated_depsgraph_get()
    door = 'Door_Left_0' if cfg.get('door', 'L') == 'L' else 'Door_Right_0'
    pal, chunks = [], {}
    tris_all = []
    def loc(n):
        o = bpy.data.objects.get(n); return None if o is None else conv(np.array([o.matrix_world.translation[:]]))[0].tolist()
    objs = [o for o in bpy.data.objects if o.type == 'MESH' and not o.hide_render]
    skip = re.compile(cfg['skip']) if cfg.get('skip') else None
    for o in objs:
        e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles()
        n = len(me.loop_triangles)
        if not n or (skip and skip.search(o.name)): continue
        M = np.array(o.matrix_world); N3 = np.linalg.inv(M[:3, :3]).T
        vi = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('vertices', vi)
        li = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', li)
        mi = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', mi)
        co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co)
        cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn)
        P = (co.reshape(-1, 3)[vi] @ M[:3, :3].T) + M[:3, 3]
        N = cn.reshape(-1, 3)[li] @ N3.T; N /= np.linalg.norm(N, axis=1, keepdims=True) + 1e-9
        P, N = conv(P).reshape(n, 3, 3), conv(N).reshape(n, 3, 3)
        if np.linalg.det(M[:3, :3]) < 0: P, N = P[:, ::-1], N[:, ::-1]
        w = re.match(r'Wheel_(\d)_(\d)$', o.name)
        if w: node = 'wheel' + ('F' if w[1] == '0' else 'R') if w[2] == '1' else None
        elif o.name == 'Steering_Wheel': node = 'steer'
        else:
            p, node = o, 'body'
            while p:
                if p.name in (door, 'Grp_' + door): node = 'door'
                if p.name == 'Grp_Interior': node = 'cabin'
                p = p.parent
        if node is None: continue
        for s in range(max(1, len(o.material_slots))):
            sel = mi == s
            if not sel.any(): continue
            m = o.material_slots[s].material if len(o.material_slots) else None
            mn = re.sub(r'\.\d+$', '', m.name) if m else 'none'
            k = klass(mn, o.name)
            if k is None: continue
            if node == 'steer' and mn == 'Chrome_Satin': continue            # maker's emblem on the horn pad
            if node in ('wheelF', 'wheelR', 'steer', 'cabin'): k = 'trim'
            col, met, rou = mat_info(m)
            key = [mn, *[round(c, 3) for c in col], round(met, 2), round(rou, 2)]
            if key not in pal: pal.append(key)
            chunks.setdefault((node, k), []).append((P[sel], N[sel], np.full(int(sel.sum()), pal.index(key), np.int32)))
        e.to_mesh_clear()
    # merge, drop badges
    head = {'name': name, 'palette': pal, 'parts': [], 'removed': []}
    data = {}
    for (node, k), L in chunks.items():
        data[node, k] = [np.concatenate([c[i] for c in L]) for i in range(3)]
    for key, (P, N, I) in list(data.items()):
        if key[1] in cfg.get('flip', []): data[key] = [P[:, ::-1], -N[:, ::-1], I]                 # modelled inside out
    for (node, k), (P, N, I) in list(data.items()):  # only the outer skin of the windows, so the view from the driver's seat stays clear
        if k == 'glass':
            c = P.mean(1); c[:, 2] *= .55; c[:, 1] -= .75; keep = (N.mean(1) * c).sum(1) > 0; data[node, k] = [P[keep], N[keep], I[keep]]
    ext = np.concatenate([d[0].reshape(-1, 3) for (nd, _), d in data.items() if nd in ('body', 'door')])
    zmin, zmax = ext[:, 2].min(), ext[:, 2].max()
    def islands(P):
        q = np.round(P.reshape(-1, 3) * 5000).astype(np.int64)
        _, inv = np.unique(q, axis=0, return_inverse=True); inv = inv.reshape(-1, 3)
        par = np.arange(inv.max() + 1)
        def f(a):
            while par[a] != a: par[a] = par[par[a]]; a = par[a]
            return a
        for a, b, c in inv:
            a, b, c = f(a), f(b), f(c); par[b] = a; par[f(c)] = a
        return np.array([f(a) for a in inv[:, 0]])
    for key, (P, N, I) in list(data.items()):
        if key[0] not in ('body', 'door') or key[1] not in ('trim', 'paint'): continue
        c3, name_of = P.mean(1), np.array([q[0] for q in pal])[I]       # lettering that is welded to its surroundings
        cut = np.zeros(len(P), bool)
        for *bx, mats in cfg.get('cut', []): cut |= np.all([(c3[:, a] >= lo) & (c3[:, a] <= hi) for a, (lo, hi) in enumerate(bx)], 0) & np.isin(name_of, mats)
        P, N, I = P[~cut], N[~cut], I[~cut]
        isl = islands(P); keep = np.ones(len(P), bool)
        for r in np.unique(isl):
            s = isl == r; b0, b1 = P[s].reshape(-1, 3).min(0), P[s].reshape(-1, 3).max(0); c, d = (b0 + b1) / 2, b1 - b0
            mn = {pal[i][0] for i in np.unique(I[s])}
            hit = any(all(lo <= c[a] <= hi for a, (lo, hi) in enumerate(bx[:3])) and max(d) < bx[3] for bx in cfg.get('badges', [])) or any(re.match('Badge|Logo|White_Matte', m) for m in mn)
            # maker's emblems and lettering: small bright pieces on the centre line at either end
            hit = hit or (key[1] == 'trim' and abs(c[0]) < .135 and max(d) < .21 and c[1] > .45 and (c[2] > zmax - .4 or c[2] < zmin + .4)
                and any(m in ('Chrome', 'Chrome_Satin', 'Metal', 'Steel', 'Aluminium') for m in mn))
            if hit: keep[s] = False
            if hit or (max(d) < .3 and key[1] == 'trim' and (c[2] > zmax - .5 or c[2] < zmin + .5) and any(m in ('Chrome', 'Chrome_Satin', 'Metal', 'Black_Gloss', 'Aluminium', 'Steel') for m in mn)):
                head['removed'].append([bool(hit), key[1], sorted(mn), int(s.sum()), c.round(2).tolist(), d.round(3).tolist()])
        data[key] = [P[keep], N[keep], I[keep]]
    for bx, by, bz, z in cfg.get('flat', []):  # embossed lettering: pressed flat to the height z
        P, N, I = data['body', 'paint']; hit = np.all([(P[..., a] >= lo) & (P[..., a] <= hi) for a, (lo, hi) in enumerate((bx, by, bz))], 0)
        P[hit, 2] = z; N[hit] = [0, 0, np.sign(z)]
    for x, y, z, r in cfg.get('disc', []):  # plain cap where an emblem left a hole
        t = np.linspace(0, 2 * np.pi, 25); q = np.stack([x + r * np.cos(t), y + r * np.sin(t), np.full(25, z)], 1)
        T = np.stack([np.broadcast_to([x, y, z], (24, 3)), q[:-1], q[1:]], 1).astype(np.float32); P, N, I = data['body', 'trim']
        c = next(i for i, m in enumerate(pal) if m[0] == 'Black_Plastic')
        data['body', 'trim'] = [np.concatenate([P, T]), np.concatenate([N, np.broadcast_to(np.float32([0, 0, 1]), T.shape)]), np.concatenate([I, np.full(24, c, I.dtype)])]
    for hw, y, z, h in cfg.get('bars', []):  # plain grille bars where an emblem took them along
        X, Y, Zz = (-hw, hw), (y - h, y + h), (z - .06, z); T, M = [], []
        for q, n in (([(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)], (0, 0, 1)), ([(0, 1, 1), (1, 1, 1), (1, 1, 0), (0, 1, 0)], (0, 1, 0)), ([(0, 0, 0), (1, 0, 0), (1, 0, 1), (0, 0, 1)], (0, -1, 0))):
            c = [(X[i], Y[j], Zz[k]) for i, j, k in q]; T += [[c[0], c[1], c[2]], [c[0], c[2], c[3]]]; M += [[n] * 3] * 2
        c = next(i for i, m in enumerate(pal) if m[0] == 'Metal'); P, N, I = data['body', 'trim']
        data['body', 'trim'] = [np.concatenate([P, np.float32(T)]), np.concatenate([N, np.float32(M)]), np.concatenate([I, np.full(len(T), c, I.dtype)])]
    def extra(key, P, N, I):
        if key in data: P, N, I = [np.concatenate([a, b]) for a, b in zip(data[key], (P, N, I))]
        data[key] = [P, N, I]
    if cfg.get('line'):  # the source has no inside of the roof and pillars: the bodywork again, seen from within
        dark = ['Lining', .03, .031, .034, 0, .85]; pal.append(dark); zf, zr = loc('Grp_Wheel_0_1')[2], loc('Grp_Wheel_1_1')[2]
        for nd in ('body', 'door'):
            P, N, I = data[nd, 'paint']
            if cfg.get('black_roof') and (nd, 'trim') in data:                 # pillars and roof are not painted on this one
                Q = data[nd, 'trim']; k = (Q[0].mean(1)[:, 1] > .95) & ((N3 := Q[1].mean(1))[:, 1] * .8 + np.abs(N3[:, 0]) * .6 > .3); P, N, I = [np.concatenate([a, b[k]]) for a, b in zip((P, N, I), Q)]
            c = P.mean(1); k = (c[:, 2] < zf - cfg['line']) & (c[:, 2] > zr - .75) & (c[:, 1] > .28)
            extra(('cabin' if nd == 'body' else nd, 'trim'), (P[k] - N[k] * .014)[:, ::-1].astype(np.float32), -N[k][:, ::-1], np.full(int(k.sum()), len(pal) - 1, I.dtype))
    if cfg.get('tubs'):  # the rear wheels would show in the cabin: a box over each
        x, y, z = loc('Grp_Wheel_1_1'); X, Y, Z = (x - .17, x + .02), (.12, y * 2 + .06), (z - y - .06, z + y + .06); T, M = [], []
        for q, n in (([(0, 0, 0), (0, 0, 1), (0, 1, 1), (0, 1, 0)], (-1, 0, 0)), ([(0, 1, 0), (0, 1, 1), (1, 1, 1), (1, 1, 0)], (0, 1, 0)), ([(0, 0, 1), (1, 0, 1), (1, 1, 1), (0, 1, 1)], (0, 0, 1))):
            c = [(X[i], Y[j], Z[k]) for i, j, k in q]
            for t in ([c[0], c[1], c[2]], [c[0], c[2], c[3]]): T += [t, t[::-1]]; M += [[n] * 3, [tuple(-v for v in n)] * 3]
        T, M = np.float32(T), np.float32(M); m = np.float32([-1, 1, 1])
        extra(('cabin', 'trim'), np.concatenate([T, T[:, ::-1] * m]), np.concatenate([M, M[:, ::-1] * m]), np.full(len(T) * 2, len(pal) - 1, np.int32))
    if cfg.get('borrow'):  # dashboard and steering wheel of another car of ours, put in front of this driver
        b = cfg['borrow']; H = json.load(open(os.path.join(OUT, b['from'] + '.json'))); mv = np.float32(loc('Grp_Eyepoint_0')) - np.float32(H['at']['eye']) * [np.sign(b['x']), 1, 1] + np.float32(b.get('move', [0, 0, 0]))
        for nd in b['parts']:
            n = next(p['tris'] for p in H['parts'] if p['node'] == nd and p['mat'] == 'trim'); raw = np.fromfile(os.path.join(OUT, f"{b['from']}.{nd}.trim.bin"), '<f4')
            P, N, I = raw[:n * 9].reshape(-1, 3, 3).copy(), raw[n * 9:n * 18].reshape(-1, 3, 3).copy(), raw[n * 18:n * 19].astype(np.int32)
            k = P.mean(1)[:, 2] > (b.get('from_z', -9) if nd == 'cabin' else -9); P, N, I = P[k], N[k], I[k]
            if b['x'] < 0: P, N = P[:, ::-1] * np.float32([-1, 1, 1]), N[:, ::-1] * np.float32([-1, 1, 1])
            if nd == 'cabin': P[..., 0] *= abs(b['x']); P[..., 1:] += mv[1:]
            else: P += mv
            at = {i: len(pal) + j for j, i in enumerate(np.unique(I))}; pal += [H['palette'][i] for i in at]
            extra((nd, 'trim'), P.astype(np.float32), N.astype(np.float32), np.array([at[i] for i in I], np.int32))
        head['steer'] = (np.float32(H['at']['steer']) * [np.sign(b['x']), 1, 1] + mv).tolist()
    # ambient occlusion for the parts that share the trim palette (cabin, wheel wells, underside, grille)
    occ = np.concatenate([d[0] for (nd, k), d in data.items() if nd in ('body', 'door', 'cabin') and k in ('trim', 'paint')])
    bvh = BVHTree.FromPolygons(occ.reshape(-1, 3).tolist(), np.arange(len(occ) * 3).reshape(-1, 3).tolist())
    rng = np.random.default_rng(1); D = rng.normal(size=(28, 3)); D /= np.linalg.norm(D, axis=1, keepdims=True)
    for (node, k), (P, N, I) in data.items():
        ao = np.ones((len(P), 3), np.float32)
        if k == 'trim' and node in ('body', 'door', 'cabin'):
            v, nn = P.reshape(-1, 3), N.reshape(-1, 3)
            q, first, inv = np.unique(np.round(np.concatenate([v * 500, nn * 4], 1)).astype(np.int64), axis=0, return_index=True, return_inverse=True)
            a = np.empty(len(first), np.float32)
            for i, f in enumerate(first):
                n = Vector(nn[f].tolist()); o = Vector(v[f].tolist()) + n * .006; h = t = 0
                for d in D:
                    w = float(d @ nn[f]); s = 1 if w > 0 else -1
                    t += abs(w)
                    if bvh.ray_cast(o, Vector((d * s).tolist()), 1.2)[0] is None: h += abs(w)
                a[i] = h / t
            ao = np.clip(.25 + .75 * a[inv.ravel()] ** .8, 0, 1).reshape(-1, 3)
        head['parts'].append({'node': node, 'mat': k, 'tris': len(P)})
        with open(os.path.join(OUT, f'{name}.{node}.{k}.bin'), 'wb') as fh:
            for arr in (P.astype('<f4'), N.astype('<f4'), I.astype('<f4'), ao.astype('<f4')): fh.write(arr.tobytes())
    # outline of the bodywork, measured with rays: body kits, the light bar and the seats are fitted to these numbers
    pts, kind = [], []
    for (nd, k), d in data.items():
        if nd in ('body', 'door', 'cabin') and k != 'lens': pts.append(d[0]); kind += [k] * len(d[0])
    al = np.concatenate(pts); bv = BVHTree.FromPolygons(al.reshape(-1, 3).tolist(), np.arange(len(al) * 3).reshape(-1, 3).tolist())
    def ray(o, d, a):
        h = bv.ray_cast(Vector(o), Vector(d), 20); return (None, None, None) if h[0] is None else (h[0][a], kind[h[2]], abs(h[1][1]))
    f = lambda v: None if v is None else round(float(v), 3)
    wF, wR = (loc('Grp_Wheel_0_1'), loc('Grp_Wheel_1_1')); r = wF[1]
    Z = [round(float(zmin) + .02 + i * .05, 3) for i in range(int((zmax - zmin - .04) / .05) + 1)]
    top = [ray((0, 6, z), (0, -1, 0), 1) for z in Z]
    m = {'z0': f(Z[0]), 'top': [f(t[0]) for t in top]}
    first = next((i for i in range(len(Z) - 1, 0, -1) if top[i][1] == 'glass'), None)   # foot of the windscreen
    if first and Z[first] < zmax - .45:
        zb = Z[first] + .1; hb = ray((0, 6, zb), (0, -1, 0), 1)[0]
        za = max(z for z, t in zip(Z, top) if t[0] is not None and z > zb and t[0] > hb - .3 and t[2] > .75)
        hw = abs(wF[0]) * .8
        m['hood'] = {'z': [f(zb), f(za - .06)], 'w': f(hw), 'y': [[f(ray((hw * (j / 4 - 1), 6, zb + (za - .06 - zb) * i / 8), (0, -1, 0), 1)[0]) for j in range(9)] for i in range(9)]}
    side = lambda y, z: ray((5, y, z), (-1, 0, 0), 0)[0]
    m['side'] = f(side(r + .12, (wF[2] + wR[2]) / 2)); sx = side(.4, 0) or m['side']
    m['sill'] = f(ray((m['side'] - .12, -1, (wF[2] + wR[2]) / 2 + .1), (0, 1, 0), 1)[0])
    m['arch'] = [f(max(filter(None, (side(r + rr, w[2]) for rr in (r + .05, r + .09, r + .13))), default=0)) for w in (wF, wR)]
    m['front'] = [f(ray((x, y, 9), (0, 0, -1), 2)[0]) for y in (.22, .3, .4) for x in (.0, .55)]
    m['rear'] = [f(ray((x, y, -9), (0, 0, 1), 2)[0]) for y in (.3, .4, .5) for x in (.0, .5)]
    m['bottom'] = [f(ray((.1, -1, z), (0, 1, 0), 1)[0]) for z in (zmax - .15, zmin + .15)]
    m['roof'] = f(ray((0, 6, (loc('Grp_Eyepoint_0') or [0, 0, 0])[2] - .15), (0, -1, 0), 1)[0])
    m['width'] = f(max(filter(None, (side(y, z) for y in (.6, .7, .8, .9) for z in (-.9, -.4, 0, .3)))) * 2)
    head['fit'] = m
    head['size'] = [ext.min(0).tolist(), ext.max(0).tolist()]
    head['at'] = {k: loc(n) for k, n in dict(wF='Grp_Wheel_0_1', wF2='Grp_Wheel_0_0', wR='Grp_Wheel_1_1', wR2='Grp_Wheel_1_0', steer='Grp_Steering_Wheel', eye='Grp_Eyepoint_0', door='Grp_' + door, plateF='Grp_License_Plate_0', plateR='Grp_License_Plate_1', seat='Grp_Seat_0_1' if cfg.get('door', 'L') == 'L' else 'Grp_Seat_0_0', headL='Grp_Light_Low_Beam_Left_0', tailL='Grp_Light_Tail_Left_0').items()}
    if 'steer' in head: head['at']['steer'] = head.pop('steer')
    head['at'].update(cfg.get('at', {}))    # points that are missing or wrong in the source
    json.dump(head, open(os.path.join(OUT, name + '.json'), 'w'))
    print(name, {f"{p['node']}.{p['mat']}": p['tris'] for p in head['parts']}, 'size', (ext.max(0) - ext.min(0)).round(2), 'z', zmin.round(2), zmax.round(2))
    print('  fit', {k: v for k, v in m.items() if k not in ('top', 'hood')}, 'hood', m.get('hood', {}).get('z'), 'roof', m['roof'])
    print('  at', {k: v and [round(x, 2) for x in v] for k, v in head['at'].items()})
    for r in head['removed']: print('   ', *r)
