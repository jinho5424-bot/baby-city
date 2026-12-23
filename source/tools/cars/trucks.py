"""Ambulance and fire engine, step 1: CARLA's Unreal source assets (CC-BY 4.0) -> raw triangles and one texture atlas per vehicle.
   python3 tools/cars/trucks.py <download dir> <raw dir> <font.ttf>      (run in source/; needs numpy and Pillow; font: Black Han Sans, OFL)
   Downloads: https://bitbucket.org/carla-simulator/carla-content, Static/Truck/<Ambulance|Firetruck>/, saved flat as <folder>_<file>.uasset
Then: node tools/cars/trucks.mjs <raw dir>
The American lettering and maker badges are painted out; the Korean 119 livery is baked into the body texture."""
import sys, json
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import unreal
from unreal import texture, rig, static, islands

SRC, OUT, FONT = sys.argv[1:4]
unreal.SRC = SRC
TEX, T, PX = '../assets/cars', 1024, 200  # atlas tile in pixels, livery pixels per metre
SPOT = {'rubber': (.99, .985), 'dark': (.99, .95)}  # plain spots in the last tile
# groups: material number -> what it becomes
TRUCKS = {
    'ambulance': dict(mesh='Ambulance_SM_AmbulanceParked', rig='Ambulance_SK_Ambulance', scale=1, body=1, tile={1: 0, 9: 1, 0: 2}, glass=[3], lamps=[11], siren=[7], plate=5, base=(236, 237, 236),
                      tex=['Ambulance_T_Bodywork_Ambulance_d', 'Ambulance_T_Details01_Ambulance_d', 'Ambulance_T_Details02_Ambulance_d'], orm=[None, 'Ambulance_T_Details01_Ambulance_ORM', 'Ambulance_T_Details02_Ambulance_ORM'],
                      badges={1: [(325, 742, 372, 826)], 2: [(660, 418, 726, 462)]}),
    'firetruck': dict(mesh='Firetruck_SM_FiretruckParked', rig='Firetruck_SK_Firetruck', scale=.93, body=7, tile={7: 0, 5: 1, 4: 2}, glass=[2], lamps=[8], siren=[9], plate=0, base=(176, 14, 12),
                      tex=['Firetruck_T_Bodywork_Firetruck_d', 'Firetruck_T_Details1_Firetruck_d', 'Firetruck_T_Details2_Firetruck_d'], orm=[None, 'Firetruck_T_Details1_Firetruck_ORM', 'Firetruck_T_Details2_Firetruck_ORM'], badges={}),
}


def livery(name, view, w, h):  # what is printed on one side, seen from outside: x from the viewer's left, metres from the ground up
    im = Image.new('RGBA', (int(w * PX), int(h * PX)), (0, 0, 0, 0)); d = ImageDraw.Draw(im); y = lambda m: im.height - m * PX
    def text(s, x, m, size, col):
        d.text((x * PX, y(m)), s, font=ImageFont.truetype(FONT, int(size * PX)), fill=col, anchor='mm')
    RED, LIME, WHITE, YELLOW = (196, 18, 22, 255), (190, 222, 30, 255), (244, 244, 242, 255), (240, 190, 20, 255)
    side = view in ('left', 'right')
    if name == 'ambulance':
        if side:
            d.rectangle((0, y(1.12), im.width, y(.86)), fill=RED); d.rectangle((0, y(.84), im.width, y(.74)), fill=LIME)
            box = (lambda z: w / 2 - z) if view == 'left' else (lambda z: w / 2 + z)  # metres along the car -> picture
            text('119 구급대', box(-1.85), 1.62, .42, RED); text('응애소방서', box(-1.85), .99, .2, WHITE)
        elif view == 'rear':
            d.rectangle((0, y(1.12), im.width, y(.86)), fill=RED); d.rectangle((0, y(.84), im.width, y(.74)), fill=LIME); text('119', w / 2, .99, .22, WHITE)
    else:
        if side:
            box = (lambda z: w / 2 - z) if view == 'left' else (lambda z: w / 2 + z)
            text('119 응애소방서', box(-1.7), 2.78, .3, WHITE)
            x = box(2.08); d.rectangle((x * PX - 40, y(1.75), x * PX + 40, y(1.54)), fill=(176, 14, 12, 255)); text('119', x, 1.645, .17, YELLOW)  # over the American number
        elif view == 'rear': d.rectangle(((w / 2 - 1.3) * PX, y(.95), (w / 2 - .8) * PX, y(.7)), fill=(176, 14, 12, 255)); text('119', w / 2 - 1.04, .82, .19, YELLOW)
    return np.asarray(im).astype(float)


def bake(name, B, tex, P, N, uv):  # repaints the body texture: every texel knows which point of the car it covers
    a = np.asarray(tex).astype(float); hi, lo = a.max(2), a.min(2); sat = (hi - lo) / np.maximum(hi, 1); base = np.array(B['base'], float)
    if name == 'ambulance': out = np.where((sat > .18)[..., None], base, np.clip(a * 1.1, 0, 238))  # coloured stripes and letters away, grey fittings stay
    else:
        yellow = (a[..., 0] > 120) & (a[..., 2] < 90) & (sat > .5); out = np.where(yellow[..., None], a, base)
    W, H = 2.6, 3.9; pics = {v: livery(name, v, 9.2 if v in ('left', 'right') else W, H) for v in ('left', 'right', 'front', 'rear')}
    n = N.mean(1); face = np.full(len(P), '', object)
    face[n[:, 0] > .6] = 'left'; face[n[:, 0] < -.6] = 'right'; face[(n[:, 2] > .55) & (face == '')] = 'front'; face[(n[:, 2] < -.6) & (face == '')] = 'rear'
    for t in np.flatnonzero(face != ''):
        q, p, pic = uv[t] * T - .5, P[t], pics[face[t]]
        x0, y0 = np.maximum(np.floor(q.min(0)).astype(int) - 1, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int) + 1, T - 1)
        e1, e2 = q[1] - q[0], q[2] - q[0]; det = e1[0] * e2[1] - e1[1] * e2[0]
        if abs(det) < 1e-9 or x1 < x0 or y1 < y0: continue
        Y, X = np.mgrid[y0:y1 + 1, x0:x1 + 1]; dx, dy = X - q[0, 0], Y - q[0, 1]
        b = (dx * e2[1] - dy * e2[0]) / det; c = (e1[0] * dy - e1[1] * dx) / det; m = 1.2 / max(np.sqrt(abs(det)), 1.2)
        s = (b > -m) & (c > -m) & (b + c < 1 + m)
        if not s.any(): continue
        w = p[0] + b[s][:, None] * (p[1] - p[0]) + c[s][:, None] * (p[2] - p[0])
        k = {'left': 4.6 - w[:, 2], 'right': 4.6 + w[:, 2], 'front': W / 2 + w[:, 0], 'rear': W / 2 - w[:, 0]}[face[t]]
        i, j = np.clip((pic.shape[0] - w[:, 1] * PX).astype(int), 0, pic.shape[0] - 1), np.clip((k * PX).astype(int), 0, pic.shape[1] - 1)
        ink = pic[i, j]; al = ink[:, 3:] / 255; out[Y[s], X[s]] = out[Y[s], X[s]] * (1 - al) + ink[:, :3] * al
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8))


for name, B in TRUCKS.items():
    P, N, uv, g, _ = static(B['mesh']); RP, _, _, _, bone = rig(B['rig'])
    axes = lambda a: a[..., [1, 2, 0]] * np.float32([-1, 1, 1])  # Unreal: x forward, y right, z up
    # wheels: the parked model has them joined to the body; the driving one says which triangles they are
    key = lambda a: [tuple(v) for v in np.round(a.mean(1) * 5).astype(int)]
    of = {k: b for k, b in zip(key(RP), bone) if 'Wheel' in b}
    node = np.array(['wheel' + (b.split('_')[1][0] + b.split('_')[2][0]) if (b := of.get(k)) else 'body' for k in key(P)], object)
    P, N, uv = axes(P) / 100 * B['scale'], axes(N), uv.copy()
    c = P.mean(1); wheels = {}
    for w in ('wheelF', 'wheelR'):  # both sides of an axle share one wheel, the left one
        L = node == w + 'L'; q = P[L]; at = (q.min((0, 1)) + q.max((0, 1))) / 2; R = float(np.ptp(q[..., 1]) / 2)
        s = (node == 'body') & (g == {'ambulance': 9, 'firetruck': 4}[name]) & (np.hypot(c[:, 1] - at[1], c[:, 2] - at[2]) < R) & (np.abs(np.abs(c[:, 0]) - abs(at[0])) < np.ptp(q[..., 0]) / 2)
        node[s & (c[:, 0] > 0)] = w + 'L'; node[s & (c[:, 0] < 0)] = w + 'R'  # the few triangles whose centre was rounded differently
        node[node == w + 'L'] = w; node[node == w + 'R'] = 'drop'; wheels[w] = dict(at=[float(v) for v in at], R=R)
    mat = np.full(len(P), 'drop', object)
    for k in B['tile']: mat[g == k] = 'trim'
    for k in B['glass']: mat[g == k] = 'glass'
    for k in B['lamps']: mat[(g == k) & (c[:, 2] > 0)] = 'head'; mat[(g == k) & (c[:, 2] < 0)] = 'tail'
    for k in B['siren']: mat[(g == k) & (c[:, 0] > 0)] = 'sr'; mat[(g == k) & (c[:, 0] <= 0)] = 'sb'
    mat[node == 'drop'] = 'drop'
    if name == 'firetruck':  # the maker's star on the grille
        s = (g == 5) & (c[:, 2] > 3.3) & (np.abs(c[:, 0]) < .3) & (c[:, 1] > 1.1) & (c[:, 1] < 1.75); isl = np.full(len(P), -1); isl[s] = islands(P[s])
        for i in np.unique(isl[s]):
            q = P[isl == i]
            if q[..., 2].min() > 3.59 and np.abs(q[..., 0]).max() < .2: mat[isl == i] = 'drop'
    hub = {'ambulance': [.476, 1.319, 1.409], 'firetruck': [.68, 2.141, 2.951]}[name]  # and the badge on the steering wheel
    s = (np.abs(c - hub) < [.06, .045, .055]).all(1) & (mat == 'trim'); isl = np.full(len(P), -1); isl[s] = islands(P[s])
    for i in np.unique(isl[s]):
        q = P[isl == i].reshape(-1, 3); lo, hi = q.min(0), q.max(0); size = hi - lo
        if .055 < size[0] < .1 and size[1] < .06 and np.abs((lo + hi) / 2 - hub).max() < .004: mat[isl == i] = 'drop'
    q = P[g == B['plate']]; pf, pr = (q[q.mean(1)[:, 2] > 0], q[q.mean(1)[:, 2] < 0]); mid = lambda a: [float(v) for v in (a.min((0, 1)) + a.max((0, 1))) / 2]
    atlas, orm = Image.new('RGB', (2 * T, 2 * T), (20, 20, 21)), Image.new('RGB', (T, T), (255, 90, 0))
    uv = np.nan_to_num(uv); uv = np.where((uv < 0) | (uv > 1), uv % 1, uv); body = g == B['body']
    for i, (col, o) in enumerate(zip(B['tex'], B['orm'])):
        im = texture(col, T)
        for b in B['badges'].get(i, []): ImageDraw.Draw(im).rectangle(b, fill=im.getpixel((b[0] - 3, b[1] - 3)))
        if i == 0: im = bake(name, B, im, P[body], N[body], uv[body])
        atlas.paste(im, (i % 2 * T, i // 2 * T))
        if o: orm.paste(texture(o, T // 2), (i % 2 * T // 2, i // 2 * T // 2))
    ImageDraw.Draw(atlas).rectangle([2 * T - 48, 2 * T - 48, 2 * T, 2 * T], fill=(17, 17, 18)); ImageDraw.Draw(orm).rectangle([T - 24, T - 24, T, T], fill=(255, 215, 0))
    for k, t in B['tile'].items(): s = g == k; uv[s] = (np.clip(uv[s], .001, .999) + [t % 2, t // 2]) / 2
    atlas.save(f'{TEX}/{name}.webp', quality=82, method=6); orm.save(f'{TEX}/{name}_orm.webp', quality=80, method=6)
    parts = []
    for nd in ('body', 'wheelF', 'wheelR'):
        for m in ('trim', 'glass', 'head', 'tail', 'sr', 'sb'):
            s = (node == nd) & (mat == m)
            if not s.any(): continue
            parts.append(dict(node=nd, mat=m, tris=int(s.sum())))
            with open(f'{OUT}/{name}.{nd}.{m}.bin', 'wb') as fh:
                for arr in (P[s], N[s], uv[s]): fh.write(arr.astype('<f4').tobytes())
    use = mat != 'drop'; seat = np.isin(g, B['glass'])
    head = dict(parts=parts, dark=list(SPOT['rubber']), size=[P[use].min((0, 1)).tolist(), P[use].max((0, 1)).tolist()], plateF=mid(pf), plateR=mid(pr), glass=[P[seat].min((0, 1)).tolist(), P[seat].max((0, 1)).tolist()], **wheels)
    json.dump(head, open(f'{OUT}/{name}.json', 'w')); print(name, {f"{p['node']}.{p['mat']}": p['tris'] for p in parts}, {k: head[k] for k in head if k not in ('parts',)})
