import bpy, numpy as np, sys, math
from shape import *
bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene
kinds = dict(body=0, jaw=1, median=2, pectR=3, pectL=4, pelvR=5, pelvL=6, eye=7)
def make(name, NS, H, fd):
    V, Kd, Wt, Fc, Uv = [], [], [], [], []
    def vert(x, y, s, k=0, w=0.): V.append((float(x), float(s), float(y))); Kd.append(k); Wt.append(float(w)); return len(V) - 1
    def face(ids, uvs):
        if len(set(ids)) < 3: return
        i2, u2 = [], []
        for i, q in zip(ids, uvs):
            if i in i2: continue
            i2.append(i); u2.append(q)
        Fc.append(i2); Uv.append(u2)
    # rings: tight round the nose and head, looser behind. one lands exactly at the corner of the mouth
    g = np.linspace(0, 1, 2001); dens = 1 + 2.4*np.exp(-(s_of(g) / .016)**2) + .9*(s_of(g) < .25); cu = np.cumsum(dens); cu = (cu - cu[0]) / (cu[-1] - cu[0]); ss = s_of(np.interp(np.linspace(0, 1, NS), cu, g)); ss[0] = 0; ic = int(np.argmin(abs(ss - SC))); ss[ic] = SC
    jm = round(H*TM); ts = np.concatenate([np.linspace(0, TM, jm + 1), np.linspace(TM, 1, H - jm + 1)[1:]]); up = {}; lo = {}
    jw = lambda s: float(1 - sm(.095, .150, s))
    for i, s in enumerate(ss):
        x, y = surf(s, ts, 1)
        for j in range(H + 1):
            for sd in (1, -1):
                key = (i, j*sd)
                if i == 0: up[key] = up.get((0, 0)) if (0, 0) in up else vert(0, 0, 0); continue
                if j in (0, H) and sd < 0: (up if j == 0 else lo)[(i, -H if j else 0)] = (up if j == 0 else lo)[(i, H if j else 0)]; continue
                if j < jm: up[key] = vert(x[j]*sd, y[j], s)
                elif j == jm: up[key] = vert(x[j]*sd, y[j], s); lo[key] = vert(x[j]*sd, y[j] - .0002, s, 1, 1.) if i < ic else up[key]
                else: lo[key] = vert(x[j]*sd, y[j], s, 1, jw(s))
    n0 = vert(0, -.0002, 0, 1, 1.)
    for sd in (1, -1):
        for j in range(H + 1): lo[(0, j*sd)] = n0
    for i in range(NS - 1):
        for sd in (1, -1):
            for j in range(H):
                G = up if j < jm else lo; q = [(i, j), (i, j+1), (i+1, j+1), (i+1, j)]; ids = [G[(a, b*sd)] for a, b in q]; lip = lambda a, b: ts[b] + (0 if b != jm or a >= ic else -.007 if j < jm else .007); uvs = [uv('body', U_of(ss[a]), (sd*lip(a, b) + 1)/2) for a, b in q]
                face(ids[::sd], uvs[::sd])
    # inside of the mouth
    M = 6; roof, floor_ = {}, {}
    for i in range(1, ic + 1):
        xm, ym = surf(ss[i], TM, 1); xm = float(xm); ym = float(ym)
        for m in range(M + 1):
            a = np.pi*m/M; k = np.sin(a); X = xm*np.cos(a)*.98
            roof[(i, m)] = up[(i, jm)] if m == 0 else up[(i, -jm)] if m == M else vert(X, ym + .42*top(ss[i])*k, ss[i]); floor_[(i, m)] = lo[(i, jm)] if m == 0 else lo[(i, -jm)] if m == M else vert(X, ym - .30*bot(ss[i])*k, ss[i], 1, jw(ss[i]))
    for i in range(1, ic):
        for m in range(M):
            for G, fl in ((roof, 1), (floor_, -1)): q = [(i, m), (i+1, m), (i+1, m+1), (i, m+1)]; face([G[a] for a in q][::fl], [uv('mouth', a/ic, b/M) for a, b in q][::fl])
    for m in range(M): face([roof[(ic, m)], floor_[(ic, m)], floor_[(ic, m+1)], roof[(ic, m+1)]], [uv('mouth', .99, .5)]*4)
    # fins
    def sheet(nm, nu, nv, kd, fn):
        ids = {}; us = np.linspace(0, 1, nu + 1); us = us if nm == 'tail' or nm == 'adipose' else us**1.25; vs = np.linspace(0, 1, nv + 1)
        for a in range(nu + 1):
            for b in range(nv + 1): s, y, x = fn(us[a], vs[b]); ids[(a, b)] = vert(x, y, s, kd, vs[b])
        for a in range(nu):
            for b in range(nv): q = [(a, b), (a+1, b), (a+1, b+1), (a, b+1)]; face([ids[z] for z in q], [uv(nm, us[c], vs[d]) for c, d in q])
    r = lambda n: max(2, round(n*fd))
    sheet('tail', r(12), r(6), 2, lambda u, v: fin('tail', u, v)); sheet('dorsal', r(9), r(5), 2, lambda u, v: fin('dorsal', u, v)); sheet('anal', r(7), r(5), 2, lambda u, v: fin('anal', u, v)); sheet('adipose', 3, 2, 2, lambda u, v: fin('adipose', u, v))
    for k, sd in ((3, 1), (4, -1)): sheet('pect', r(6), r(5), k, lambda u, v: paired('pect', u, v, sd))
    for k, sd in ((5, 1), (6, -1)): sheet('pelvic', r(5), r(4), k, lambda u, v: paired('pelvic', u, v, sd))
    # eyes
    er = EYE[2]; T3 = eye_axes(); o3 = eye_centre(); A, R = (18, 5) if fd >= 1 else (8, 2); cap = math.radians(80); flat = .72; o3 = o3 + T3[0]*(.0022 - er*flat)
    for sd in (1, -1):
        def ev(a, p): q = o3 + T3[0]*er*flat*math.cos(a) + (T3[1]*math.sin(6.28319*p/A) + T3[2]*math.cos(6.28319*p/A))*er*math.sin(a); return vert(sd*q[0], q[1], q[2], 7)
        c = ev(0, 0); rings = [[c]*A] + [[ev(cap*q/R, p) for p in range(A)] for q in range(1, R + 1)]
        eu = lambda q, p: uv('eye', .5 + .5*(q/R)*math.cos(6.28319*p/A)*.985, .5 - .5*(q/R)*math.sin(6.28319*p/A)*.985)
        for q in range(R):
            for p in range(A): p2 = p + 1; f = [(q, p), (q+1, p), (q+1, p2), (q, p2)]; face([rings[a][b % A] for a, b in f][::sd], [eu(a, b) for a, b in f][::sd])
    me = bpy.data.meshes.new(name); me.from_pydata(V, [], Fc); me.update(); ul = me.uv_layers.new(name='skin'); k = 0
    for f in Uv:
        for (a, b) in f: ul.data[k].uv = (float(a), 1 - float(b)); k += 1
    me.attributes.new('part', 'INT', 'POINT').data.foreach_set('value', Kd); me.attributes.new('move', 'FLOAT', 'POINT').data.foreach_set('value', Wt)
    for p in me.polygons: p.use_smooth = True
    ob = bpy.data.objects.new(name, me); sc.collection.objects.link(ob); print(name, len(V), 'verts', sum(len(f) - 2 for f in Fc), 'tris'); return ob
near = make('Trout', 74, 22, 1.); far = make('Trout_far', 26, 9, .5); far.hide_render = True; far.location.x = .6
def load(p, cs):
    im = bpy.data.images.load(p); im.colorspace_settings.name = cs; im.pack(); return im
ci, ni = load('//color.png' if 0 else __import__('os').path.abspath('color.png'), 'sRGB'), load(__import__('os').path.abspath('normal.png'), 'Non-Color')
mat = bpy.data.materials.new('Trout skin'); mat.use_nodes = True; nt = mat.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED'); t = nt.nodes.new('ShaderNodeTexImage'); t.image = ci; t.location = (-500, 200)
nt.links.new(t.outputs['Color'], b.inputs['Base Color']); nt.links.new(t.outputs['Alpha'], b.inputs['Alpha']); b.inputs['Roughness'].default_value = .34
# the relief map is stored in the fish's own axes: red across, green up, blue out of the nose
n = nt.nodes.new('ShaderNodeTexImage'); n.image = ni; n.location = (-900, -200); sep = nt.nodes.new('ShaderNodeSeparateColor'); com = nt.nodes.new('ShaderNodeCombineXYZ'); nt.links.new(n.outputs['Color'], sep.inputs[0])
def ma(op, a, x, y): m = nt.nodes.new('ShaderNodeMath'); m.operation = op; nt.links.new(a, m.inputs[0]); m.inputs[1].default_value = x; m.location = (-500, y); return m.outputs[0]
def dec(o, y, neg=0): q = ma('MULTIPLY', o, -2. if neg else 2., y); return ma('ADD', q, 1. if neg else -1., y - 40)
nt.links.new(dec(sep.outputs[0], -100), com.inputs[0]); nt.links.new(dec(sep.outputs[2], -250, 1), com.inputs[1]); nt.links.new(dec(sep.outputs[1], -400), com.inputs[2])
# fins, eye and mouth keep their own smooth normals here; the skin uses the map
vt = nt.nodes.new('ShaderNodeVectorTransform'); vt.vector_type = 'NORMAL'; vt.convert_from = 'OBJECT'; vt.convert_to = 'WORLD'; nt.links.new(com.outputs[0], vt.inputs[0]); at = nt.nodes.new('ShaderNodeAttribute'); at.attribute_name = 'part'; geo = nt.nodes.new('ShaderNodeNewGeometry'); lt = ma('LESS_THAN', at.outputs['Fac'], 1.5, -600)
mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'VECTOR'; nt.links.new(lt, mx.inputs[0]); nt.links.new(geo.outputs['Normal'], mx.inputs[4]); nt.links.new(vt.outputs[0], mx.inputs[5]); nt.links.new(mx.outputs[1], b.inputs['Normal'])
near.data.materials.append(mat); far.data.materials.append(mat)
w = bpy.data.worlds.new('Sky'); sc.world = w; w.use_nodes = True; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.80, .82, .80, 1); bg.inputs[1].default_value = .75
def light(n, loc, e, sz, col): l = bpy.data.lights.new(n, 'AREA'); l.energy = e; l.size = sz; l.color = col; o = bpy.data.objects.new(n, l); o.location = loc; sc.collection.objects.link(o); import mathutils; o.rotation_euler = (mathutils.Vector((0, .5, 0)) - o.location).to_track_quat('-Z', 'Y').to_euler(); return o
light('Sun', (1.4, -.3, 2.0), 42, .5, (1, .95, .86)); light('Bank light', (1.6, 1.4, .1), 7, 1.2, (.85, .92, 1))
cam = bpy.data.cameras.new('Camera'); co = bpy.data.objects.new('Camera', cam); sc.collection.objects.link(co); sc.camera = co; cam.lens = 85
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.use_denoising = True; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x, sc.render.resolution_y = 1400, 620
def shot(p, loc, at=(0, .55, 0), lens=85):
    import mathutils; co.location = loc; co.rotation_euler = (mathutils.Vector(at) - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.lens = lens; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
import os
if 'shots' in sys.argv:
    shot(os.path.abspath('r_side.png'), (3.1, .55, .12)); shot(os.path.abspath('r_head.png'), (1.0, -.35, .22), (0, .13, -.005), 110); shot(os.path.abspath('r_q.png'), (1.9, -1.3, 1.1), (0, .50, 0), 75); shot(os.path.abspath('r_front.png'), (.35, -1.5, .05), (0, .1, -.01), 130)
# soft shadow in the folds, baked by Cycles
ao = bpy.data.images.new('Shade', 1024, 1024, float_buffer=False); ao.colorspace_settings.name = 'Non-Color'; an = nt.nodes.new('ShaderNodeTexImage'); an.image = ao; an.location = (-900, 500); nt.nodes.active = an; an.select = True
for o in bpy.data.objects: o.select_set(False)
near.select_set(True); bpy.context.view_layer.objects.active = near; w.light_settings.distance = .22; sc.cycles.samples = 48; bpy.ops.object.bake(type='AO', margin=8); ao.filepath_raw = os.path.abspath('ao.png'); ao.file_format = 'PNG'; ao.save(); ao.pack(); nt.nodes.active = t; sc.cycles.samples = 64
co.location = (3.1, .55, .12); import mathutils; co.rotation_euler = (mathutils.Vector((0, .55, 0)) - co.location).to_track_quat('-Z', 'Y').to_euler(); cam.lens = 85
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath('brook-trout.blend'), compress=True)
