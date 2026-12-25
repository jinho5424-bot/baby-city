"""Pictures of a car straight from its parts, with Blender's path tracer.  render.shoot(parts, 'front', 'out.png', paint=(r,g,b))"""
import bpy, math, numpy as np
from mathutils import Vector
from car import SW
VIEW = {  # camera (car space: x left, y up, z ahead), aim, lens
    'front': ((-3.9, 1.35, 5.4), (0, .5, .1), 58), 'side': ((8.4, .85, 0), (0, .55, 0), 60), 'rear': ((3.9, 1.45, -5.4), (0, .52, -.1), 58), 'top': ((.01, 9, 0), (0, 0, 0), 60), 'nose': ((0, .8, 7), (0, .5, 0), 75), 'tail': ((0, .9, -7), (0, .55, 0), 75),
    'high': ((-4.3, 3.4, 4.6), (0, .4, 0), 56), 'rhigh': ((3.4, 3, -4.4), (0, .45, -.2), 60), 'low': ((-2.6, .45, 4.6), (0, .5, .5), 50), 'close': ((-2.2, .9, 3.3), (-.5, .5, 1.6), 60), 'rclose': ((2, 1, -3.4), (.4, .6, -1.7), 60), 'cowl': ((1.9, 1.9, 2.4), (.5, .8, .8), 70), 'wheel': ((3.2, .55, 1.9), (.8, .36, 1.35), 80), 'drv': None}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def mat(name, col=(.5, .5, .5), metal=0, rough=.5, coat=0, trans=0, emit=0, alpha=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes.get('Principled BSDF'); I = b.inputs
    I['Base Color'].default_value = (*col, 1); I['Metallic'].default_value = metal; I['Roughness'].default_value = rough; I['Coat Weight'].default_value = coat; I['Coat Roughness'].default_value = .03; I['Transmission Weight'].default_value = trans; I['Alpha'].default_value = alpha
    if emit: I['Emission Color'].default_value = (*col, 1); I['Emission Strength'].default_value = emit
    return m
def load(parts, paint=(.5, .1, .05), night=False, hide=(), door=0, at=None):
    M = {'paint': mat('paint', paint, .55, .32, 1), 'glass': mat('glass', (.012, .018, .022), 0, .02, 1, 0, 0, .55), 'lens': mat('lens', (.85, .9, .92), 0, .03, 0, 0, 0, .15),
         'head': mat('head', (1, .97, .9), 0, .1, 0, 0, 9 if night else .8), 'tail': mat('tail', (.75, .012, .008), 0, .15, 1, 0, 5 if night else .25)}
    for k, v in SW.items(): M[k] = mat(k, v[:3], v[3], v[4])
    by = {}
    for m, k, node in parts:
        if k in hide or node in hide: continue
        by.setdefault(k, []).append((m, node))
    obs = []
    for k, L in by.items():
        P, N, F, o = [], [], [], 0
        for m, node in L:
            Q, NN = m.P, m.N; 
            for q, n in placed(Q, NN, node, at, door): P.append(q); N.append(n); F.append((m.F if (q[:, 0].sum() - Q[:, 0].sum()) == 0 or node[:5] != 'wheel' else m.F) + o); o += len(q)
        P, N, F = np.vstack(P), np.vstack(N), np.vstack(F); me = bpy.data.meshes.new(k); conv = lambda a: np.stack([a[:, 0], -a[:, 2], a[:, 1]], 1)
        me.from_pydata(conv(P).tolist(), [], F.tolist()); me.polygons.foreach_set('use_smooth', [True] * len(F)); me.normals_split_custom_set_from_vertices(conv(N).tolist()); ob = bpy.data.objects.new(k, me); bpy.context.scene.collection.objects.link(ob); me.materials.append(M[k]); obs.append(ob)
    return obs
def placed(P, N, node, at, door):
    if node in ('wheelF', 'wheelR', 'hubF', 'hubR') and at:
        c = np.array(at['wF' if node[-1] == 'F' else 'wR']); return [(P + c, N), (P * [-1, 1, -1] + c * [-1, 1, 1], N * [-1, 1, -1])]
    if node in ('steer',) and at: return [(P, N)]
    if node == 'door' and door and at and 'open' in at: return [at['open'](P, N, door)]
    return [(P, N)]
def stage(night=False, W=1280, H=720, spp=48, sun=(38, 140)):
    S = bpy.context.scene; S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = spp; S.cycles.use_denoising = True; S.cycles.max_bounces = 6; S.cycles.transparent_max_bounces = 12; S.render.resolution_x, S.render.resolution_y = W, H; S.view_settings.view_transform = 'AgX'; S.render.threads_mode = 'AUTO'
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; nt = w.node_tree; bg = nt.nodes['Background']
    # a soft studio sky: bright above, a horizon band, dark ground, so that highlights show the shape of the panels
    tc, sep, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB'); mp = nt.nodes.new('ShaderNodeMapRange'); mp.inputs[1].default_value = -1; mp.inputs[2].default_value = 1
    nt.links.new(tc.outputs['Generated'], sep.inputs[0]); nt.links.new(sep.outputs[2], mp.inputs[0]); nt.links.new(mp.outputs[0], ramp.inputs[0]); nt.links.new(ramp.outputs[0], bg.inputs[0]); e = ramp.color_ramp
    k = .015 if night else 1; st = [(0, (.05, .05, .055)), (.49, (.09, .09, .1)), (.505, (.75, .72, .68)), (.56, (.5, .58, .7)), (.72, (.3, .42, .65)), (.86, (.9, .92, .95)), (1, (.95, .97, 1))]
    e.elements[0].position, e.elements[0].color = st[0][0], (*[c * k for c in st[0][1]], 1); e.elements[1].position, e.elements[1].color = st[-1][0], (*[c * k for c in st[-1][1]], 1)
    for p, c in st[1:-1]: x = e.elements.new(p); x.color = (*[q * k for q in c], 1)
    if not night: l = bpy.data.lights.new('sun', 'SUN'); l.energy = 3; l.angle = .02; o = bpy.data.objects.new('sun', l); S.collection.objects.link(o); o.rotation_euler = (math.radians(sun[0]), 0, math.radians(sun[1]))
    else:
        for x, y in ((-6, 3), (7, -5)): l = bpy.data.lights.new('p', 'AREA'); l.energy = 260; l.size = 1.5; l.color = (1, .8, .55); o = bpy.data.objects.new('p', l); S.collection.objects.link(o); o.location = (x, y, 6); o.rotation_euler = (Vector((x, y, 6))).to_track_quat('Z', 'Y').to_euler()
    me = bpy.data.meshes.new('gr'); me.from_pydata([(-60, -60, 0), (60, -60, 0), (60, 60, 0), (-60, 60, 0)], [], [(0, 1, 2, 3)]); g = bpy.data.objects.new('gr', me); S.collection.objects.link(g); me.materials.append(mat('gr', (.09, .09, .095), 0, .55))
def shot(view, out, eye=None):
    S = bpy.context.scene
    if eye is not None: c, a, lens = eye
    else: c, a, lens = VIEW[view]
    conv = lambda p: Vector((p[0], -p[2], p[1])); cam = bpy.data.cameras.new('c'); cam.lens = lens; cam.clip_start = .02; o = bpy.data.objects.new('c', cam); S.collection.objects.link(o); o.location = conv(c); o.rotation_euler = (conv(a) - conv(c)).to_track_quat('-Z', 'Z' if view == 'top' and False else 'Y').to_euler(); S.camera = o; S.render.filepath = out; bpy.ops.render.render(write_still=True)
def sheet(files, out, cols=2):
    from PIL import Image
    I = [Image.open(f) for f in files]; w, h = I[0].size; r = -(-len(I) // cols); S = Image.new('RGB', (w * cols, h * r))
    for i, m in enumerate(I): S.paste(m, (i % cols * w, i // cols * h))
    S.save(out, quality=90)

def main(make, paint):
    import sys, os
    v = sys.argv[1].split(','); night, c = 'night' in sys.argv, make(); reset(); load(c.parts, paint, at=c.at, night=night, door=1 if 'open' in sys.argv else 0); stage(spp=14, W=960, H=540, night=night)
    e = c.at['eye']; VIEW['drv'] = ((e[0], e[1], e[2] - .06), (e[0] - .12, e[1] - .16, e[2] + 1), 17); VIEW['cab'] = ((.1, 1.02, -.5), (.15, .62, .5), 18); VIEW['door'] = ((3.9, 1.6, 2.2), (.4, .6, -.1), 58); VIEW['eng'] = ((1.3, 2.3, -3.1), (0, .8, -1.1), 70)
    for x in v: shot(x, f'/home/user/sc/{c.name}_{x}.png')
