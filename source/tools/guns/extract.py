# The downloaded guns -> one glTF each in gun space: +z muzzle, +y up, +x the gun's left side, metres, the right hand round (0, -.045, -.05).
#   pip install bpy pillow numpy;  python extract.py <folder with <page name>/... unpacked> <out folder> [gun ...]
# guns.json: from = file; fwd = where the muzzle points in it; len = length in the game; tilt = degrees the muzzle has to come down; move = added after scaling;
# skip = objects left out, drop = boxes of loose shells left out; parts = what gunplay.js moves, picked by object name, by vertex group, or by loose shells
# inside a box (big: only shells at least that long). Boxes are before "move". tex: see textures.py; build.mjs then packs everything.
import bpy, bmesh, json, math, os, re, sys
from mathutils import Matrix, Vector

src, out, *only = sys.argv[1:]
LIST = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'guns.json')))
DIR = {'+x': (1, 0, 0), '-x': (-1, 0, 0), '+y': (0, 1, 0), '-y': (0, -1, 0)}

def load(f):
	bpy.ops.wm.read_factory_settings(use_empty=True)
	if f.lower().endswith('.blend'): bpy.ops.wm.open_mainfile(filepath=f, use_scripts=False)
	elif f.lower().endswith('.fbx'): bpy.ops.import_scene.fbx(filepath=f)
	else: bpy.ops.wm.obj_import(filepath=f)
	for o in bpy.data.objects:
		if o.type == 'ARMATURE': o.data.pose_position = 'REST'
	bpy.context.view_layer.update()

def shells(bm):
	par = {}
	def top(k):
		while par[k] != k: par[k] = par[par[k]]; k = par[k]
		return k
	key = {v: tuple(round(c, 5) for c in v.co) for v in bm.verts}
	for k in key.values(): par[k] = k
	for f in bm.faces:
		for v in f.verts[1:]: par[top(key[v])] = top(key[f.verts[0]])
	res = {}
	for f in bm.faces: res.setdefault(top(key[f.verts[0]]), []).append(f)
	return res.values()

for name in only or LIST:
	c = LIST[name]; load(os.path.join(src, c['from'])); os.makedirs(os.path.join(out, name), exist_ok=True)
	for im in bpy.data.images: # pictures that sit inside the .blend
		if im.packed_file and any('@' + im.name in s.values() for s in c.get('tex', {}).get('set', [])):
			open(os.path.join(out, name, im.name.replace('.png', '') + '.png'), 'wb').write(im.packed_file.data)
	fw, up = Vector(DIR[c['fwd']]), Vector((0, 0, 1)); left = up.cross(fw); turn = Matrix((left, up, fw)).to_4x4(); dg = bpy.context.evaluated_depsgraph_get(); objs = []
	for o in list(bpy.data.objects):
		if o.type != 'MESH' or c.get('skip') and re.search(c['skip'], o.name): continue
		m = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); m.transform(turn @ o.matrix_world)
		if (o.matrix_world.determinant() < 0): m.flip_normals()
		objs.append((o, m))
	zs = [v.co.z for _, m in objs for v in m.vertices]; s = c['len'] / (max(zs) - min(zs)); after = Matrix.Translation(Vector(c['move'])) @ Matrix.Rotation(math.radians(c.get('tilt', 0)), 4, 'X')
	scene = bpy.data.scenes.new('gun'); done = {}
	for o, m in objs:
		m.transform(Matrix.Scale(s, 4)); bm = bmesh.new(); bm.from_mesh(m); bmesh.ops.triangulate(bm, faces=bm.faces); bm.faces.ensure_lookup_table(); dl = bm.verts.layers.deform.active; groups = [g.name for g in o.vertex_groups]; kind = {}
		for sh in shells(bm):
			vs = [v for f in sh for v in f.verts]; lo = [min(v.co[i] for v in vs) for i in range(3)]; hi = [max(v.co[i] for v in vs) for i in range(3)]; long = max(b - a for a, b in zip(lo, hi))
			inside = lambda b: all(lo[i] >= b[i] and hi[i] <= b[i + 3] for i in range(3))
			if any(inside(b) for b in c.get('drop', [])): part = None
			else:
				part = 'body'; g = max(vs[0][dl].items(), key=lambda k: k[1])[0] if dl and vs[0][dl].items() else -1
				for p, r in c['parts'].items():
					if 'name' in r and re.search(r['name'], o.name) or 'group' in r and 0 <= g < len(groups) and re.search(r['group'], groups[g]) or any(inside(b) for b in r.get('in', [])) and long >= r.get('big', 0): part = p; break
			for f in sh: kind[f.index] = part
		bm.free(); m2 = m
		for part in sorted({k for k in kind.values() if k}):
			q = m2.copy(); bm = bmesh.new(); bm.from_mesh(m2); bmesh.ops.triangulate(bm, faces=bm.faces); bm.faces.ensure_lookup_table()
			bmesh.ops.delete(bm, geom=[f for f in bm.faces if kind.get(f.index) != part], context='FACES'); bm.to_mesh(q); bm.free(); q.transform(after)
			if c.get('mirror'): q.transform(Matrix.Scale(-1, 4, (1, 0, 0))); q.flip_normals()
			for i, l in enumerate(list(q.uv_layers)[1:]): q.uv_layers.remove(q.uv_layers[-1])
			if q.uv_layers: q.uv_layers[0].name = 'uv'
			scene.collection.objects.link(bpy.data.objects.new(part, q)); done[part] = done.get(part, 0) + len(q.polygons)
	bpy.context.window.scene = scene
	for part in done: # one object per part
		obs = [o for o in scene.objects if o.name.split('.')[0] == part]
		with bpy.context.temp_override(active_object=obs[0], object=obs[0], selected_editable_objects=obs, selected_objects=obs): bpy.ops.object.join()
		obs[0].name = part
	bpy.ops.export_scene.gltf(filepath=os.path.join(out, name, 'm.glb'), use_active_scene=True, export_yup=False, export_animations=False, export_materials='EXPORT', export_image_format='NONE', export_skins=False, export_morph=False, export_attributes=False)
	print('GUN', name, done)
