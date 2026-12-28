# From the .blend to the game: whatever shape and paint is in the file is what swims.
import bpy, numpy as np, base64, sys, os, cv2, tempfile
src = sys.argv[1] if len(sys.argv) > 1 else 'brook-trout.blend'; out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); bpy.ops.wm.open_mainfile(filepath=os.path.abspath(src)); R = 1.2; mods = []
for name in ('Trout', 'Trout_far'):
    me = bpy.data.objects[name].data; me.calc_loop_triangles(); n = len(me.vertices); co = np.empty(n*3); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3); part = np.empty(n, int); me.attributes['part'].data.foreach_get('value', part); mv = np.empty(n); me.attributes['move'].data.foreach_get('value', mv)
    uv = np.empty(len(me.loops)*2); me.uv_layers[0].data.foreach_get('uv', uv); uv = uv.reshape(-1, 2); lv = np.empty(len(me.loops), int); me.loops.foreach_get('vertex_index', lv); T = np.array([t.loops[:] for t in me.loop_triangles])
    seen, vs, ix = {}, [], []
    fin = (part[lv[T[:, 0]]] >= 2) & (part[lv[T[:, 0]]] <= 6); T = np.concatenate([T[~fin], T[fin]]); nb = int((~fin).sum())*3
    for l in T.ravel():
        k = (lv[l], round(uv[l, 0]*4096), round(uv[l, 1]*4096))
        if k not in seen: seen[k] = len(vs); vs.append(l)
        ix.append(seen[k])
    vs = np.array(vs); v = lv[vs]; rec = np.zeros(len(vs), dtype=[('p', '<i2', 3), ('m', 'u1', 2), ('u', '<u2', 2)]); rec['p'] = np.round(np.stack([co[v, 0], co[v, 2], co[v, 1]], -1)/R*32767); rec['m'][:, 0] = part[v]; rec['m'][:, 1] = np.round(np.clip(mv[v], 0, 1)*255); rec['u'] = np.round(np.stack([uv[vs, 0], 1 - uv[vs, 1]], -1)*65535)
    assert rec.dtype.itemsize == 12 and len(vs) < 65536; mods.append(f"{{ nb: {nb}, n: {len(ix)}, v: '{base64.b64encode(rec.tobytes()).decode()}', i: '{base64.b64encode(np.array(ix, '<u2').tobytes()).decode()}' }}"); print(name, len(vs), len(ix)//3)
open(out + '/troutmesh.js', 'w').write('// The trout, sculpted in Blender. Vertices: x, height, distance from the nose (16 bit), part, how freely it moves, texture place.\nexport const SPAN = 1.2, MESH = [' + ',\n'.join(mods) + '];\n')
d = tempfile.mkdtemp()
def img(nm):
    im = [i for i in bpy.data.images if i.name.startswith(nm)][0]; p = os.path.join(d, nm + '.png'); open(p, 'wb').write(im.packed_file.data) if im.packed_file else im.save_render(p); return cv2.imread(p, cv2.IMREAD_UNCHANGED)
c, n, a = img('color.png'), img('normal.png'), img('Shade'); a = a if a.ndim == 2 else a[..., 0]; a = a.copy(); al = cv2.resize(c[..., 3], a.shape[::-1]); a[al < 250] = np.maximum(a[al < 250], 225); a[:, 960:] = np.maximum(a[:, 960:], 235); a = cv2.resize(cv2.GaussianBlur(a, (0, 0), 1.2), c.shape[1::-1], interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
c[1720:, 900:1106] = c[1720:, 900:1106]; k = np.where(np.arange(2048)[:, None] < 1284, .42 + .58*np.clip(a*1.08, 0, 1), 1.)[..., None]; rgb = np.clip(c[..., :3]*k, 0, 255).astype(np.uint8)
cv2.imwrite(out + '/img/troutskin.webp', np.dstack([rgb, c[..., 3]]), [cv2.IMWRITE_WEBP_QUALITY, 86]); cv2.imwrite(out + '/img/troutrelief.webp', cv2.resize(n[..., :3], (1536, 1536), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 88])
