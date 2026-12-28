"""Small watercolour engine: pigment is stored as optical density and glazed onto paper."""
import numpy as np, cv2, cairocffi as cairo, math

def fbm(h, w, scale, seed, octaves=5, ax=1.0, ay=1.0, gain=.5):
    """0..1 smooth noise. scale = feature size in px; ax/ay stretch it."""
    r = np.random.default_rng(seed); out = np.zeros((h, w), np.float32); amp = 1; tot = 0
    for o in range(octaves):
        sx, sy = scale*ax/2**o, scale*ay/2**o
        if min(sx, sy) < 1.2: break
        gw, gh = int(w/sx)+4, int(h/sy)+4
        g = r.random((gh, gw), np.float32)
        M = np.float32([[1/sx, 0, 1+r.random()], [0, 1/sy, 1+r.random()]])
        n = cv2.warpAffine(g, M, (w, h), flags=cv2.INTER_CUBIC | cv2.WARP_INVERSE_MAP, borderMode=cv2.BORDER_REFLECT)
        out += n*amp; tot += amp; amp *= gain
    out = (out/tot).astype(np.float32)
    lo, hi = np.percentile(out[::7, ::7], [1, 99])
    return np.clip((out-lo)/(hi-lo+1e-6), 0, 1).astype(np.float32)

def paper(h, w, seed=5):
    a = fbm(h, w, 5, seed, 2); b = fbm(h, w, 2.2, seed+1, 1); c = fbm(h, w, 40, seed+2, 4)
    return np.clip((a*.5+b*.3+c*.2-.5)*.62+.5, 0, 1)

def ss(a, b, x):
    t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)

def rgb(h): return np.array([int(h[i:i+2], 16) for i in (1, 3, 5)], np.float32)/255

class Sheet:
    def __init__(s, h, w, seed=1):
        s.h, s.w = h, w; s.D = np.zeros((h, w, 3), np.float32); s.A = np.zeros((h, w), np.float32)
        s.P = paper(h, w, seed); s.seed = seed*1000
        s.wx = (fbm(h, w, 34, seed+11, 4)-np.float32(.5)); s.wy = (fbm(h, w, 34, seed+12, 4)-np.float32(.5))
        s.tex = fbm(h, w, 90, seed+13, 6); s.tex2 = fbm(h, w, 260, seed+14, 6)
        s.gx, s.gy = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    def mask(s, draw, box=None):
        """draw(ctx) with white on an A8 surface -> float mask"""
        sf = cairo.ImageSurface(cairo.FORMAT_A8, s.w, s.h); c = cairo.Context(sf); c.set_source_rgba(1, 1, 1, 1)
        c.set_line_cap(cairo.LINE_CAP_ROUND); c.set_line_join(cairo.LINE_JOIN_ROUND)
        draw(c); sf.flush()
        return np.frombuffer(sf.get_data(), np.uint8).reshape(s.h, sf.get_stride())[:, :s.w].astype(np.float32)/255
    def bbox(s, m, pad):
        ys = np.where(m.max(1) > .004)[0]; xs = np.where(m.max(0) > .004)[0]
        if len(ys) == 0: return None
        return slice(max(0, ys[0]-pad), min(s.h, ys[-1]+pad)), slice(max(0, xs[0]-pad), min(s.w, xs[-1]+pad))
    def wash(s, m, col, k=1., wob=6., edge=.6, er=5, gran=.3, var=.5, soft=0., dry=0., tint=None, alpha=True):
        m = np.asarray(m, np.float32)
        """one wash. wob: edge wander px; edge: pigment pooled at rim; soft: wet-in-wet blur px; dry: dry brush 0..1"""
        if soft: m = cv2.GaussianBlur(m, (0, 0), soft)
        bb = s.bbox(m, int(wob*2+er*4+4))
        if bb is None: return m
        M = m[bb]
        if wob:
            M = cv2.remap(m, s.gx[bb]+s.wx[bb]*np.float32(wob*2), s.gy[bb]+s.wy[bb]*np.float32(wob*2), cv2.INTER_LINEAR)
        if dry: M = M*ss(dry-.25, dry+.2, s.P[bb]*.55+s.tex[bb]*.45+(M-1)*.0)
        d = M*(1+var*(s.tex[bb]*.6+s.tex2[bb]*.4-.5)*2)
        if edge:
            rim = np.clip(M-cv2.GaussianBlur(M, (0, 0), er), 0, 1)*2
            d = d*(1-edge*.25)+edge*rim*M
        d = d*(1+gran*(.5-s.P[bb])*2)
        K = -np.log(np.clip(rgb(col) if isinstance(col, str) else col, .012, .995))
        if tint is not None:   # second colour bleeding through the wash
            K2 = -np.log(np.clip(rgb(tint[0]), .012, .995)); t = ss(.35, .75, s.tex2[bb] if len(tint) < 2 else tint[1][bb])[..., None]
            s.D[bb] += np.maximum(d, 0)[..., None]*k*(K*(1-t)+K2*t)
        else: s.D[bb] += np.maximum(d, 0)[..., None]*k*K
        if alpha: s.A[bb] = np.maximum(s.A[bb], np.clip(M*1.6, 0, 1))
        return m
    def lift(s, m, a=.8, wob=3., soft=0., rough=.0):
        m = np.asarray(m, np.float32)
        """sponge or scrape pigment back toward paper"""
        if soft: m = cv2.GaussianBlur(m, (0, 0), soft)
        if wob: m = cv2.remap(m, s.gx+s.wx*np.float32(wob*2), s.gy+s.wy*np.float32(wob*2), cv2.INTER_LINEAR)
        if rough: m = m*ss(rough-.2, rough+.2, s.P*.6+s.tex*.4)
        s.D *= (1-np.clip(m*a, 0, 1))[..., None]
    def rgbimg(s, base='#f6f0e2'):
        return np.clip(rgb(base)*np.exp(-s.D), 0, 1)
    def save(s, path, alpha=None, q=90):
        im = (s.rgbimg()*255+.5).astype(np.uint8)
        if alpha is not None:
            im = np.dstack([im, (np.clip(alpha, 0, 1)*255+.5).astype(np.uint8)]); im = cv2.cvtColor(im, cv2.COLOR_RGBA2BGRA)
        else: im = cv2.cvtColor(im, cv2.COLOR_RGB2BGR)
        cv2.imwrite(path, im, [cv2.IMWRITE_WEBP_QUALITY, q])

def dab(c, x0, y0, x1, y1, w0, w1, bend=0.):
    """tapered brush mark"""
    dx, dy = x1-x0, y1-y0; L = math.hypot(dx, dy)+1e-6; nx, ny = -dy/L, dx/L
    mx, my = (x0+x1)/2+nx*bend*L, (y0+y1)/2+ny*bend*L; wm = (w0+w1)*.62
    c.move_to(x0+nx*w0/2, y0+ny*w0/2)
    c.curve_to(mx+nx*wm/2, my+ny*wm/2, mx+nx*wm/2, my+ny*wm/2, x1+nx*w1/2, y1+ny*w1/2)
    c.line_to(x1-nx*w1/2, y1-ny*w1/2)
    c.curve_to(mx-nx*wm/2, my-ny*wm/2, mx-nx*wm/2, my-ny*wm/2, x0-nx*w0/2, y0-ny*w0/2)
    c.close_path(); c.fill()

def blob(c, x, y, rx, ry, r, n=9, j=.35):
    pts = []
    for i in range(n):
        a = i/n*2*math.pi; q = 1+(r.random()-.5)*2*j
        pts.append((x+math.cos(a)*rx*q, y+math.sin(a)*ry*q))
    c.move_to((pts[0][0]+pts[-1][0])/2, (pts[0][1]+pts[-1][1])/2)
    for i in range(n):
        p, q = pts[i], pts[(i+1) % n]; m = ((p[0]+q[0])/2, (p[1]+q[1])/2)
        a = c.get_current_point()
        c.curve_to(a[0]+(p[0]-a[0])*.66, a[1]+(p[1]-a[1])*.66, m[0]+(p[0]-m[0])*.66, m[1]+(p[1]-m[1])*.66, *m)
    c.close_path(); c.fill()
