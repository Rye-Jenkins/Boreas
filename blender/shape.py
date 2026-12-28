# Anatomy of a brook trout. Lengths are fractions of the fish: nose at s=0, tail root at s=1. x = side, y = up.
import numpy as np
def pchip(xk, yk):
    xk = np.asarray(xk, float); yk = np.asarray(yk, float); h = np.diff(xk); d = np.diff(yk) / h; m = np.zeros_like(xk)
    for i in range(1, len(xk) - 1):
        if d[i-1] * d[i] > 0: w1 = 2*h[i] + h[i-1]; w2 = h[i] + 2*h[i-1]; m[i] = (w1 + w2) / (w1 / d[i-1] + w2 / d[i])
    m[0] = d[0]; m[-1] = d[-1]
    def f(x):
        x = np.clip(x, xk[0], xk[-1]); i = np.clip(np.searchsorted(xk, x, 'right') - 1, 0, len(h) - 1); t = (x - xk[i]) / h[i]
        return (2*t**3 - 3*t**2 + 1)*yk[i] + (t**3 - 2*t**2 + t)*h[i]*m[i] + (3*t**2 - 2*t**3)*yk[i+1] + (t**3 - t**2)*h[i]*m[i+1]
    return f
sm = lambda a, b, x: (lambda t: t*t*(3 - 2*t))(np.clip((x - a) / (b - a), 0, 1))
gs = lambda x, w: np.exp(-(x / w)**2)
SEND = 1.006
K = np.array([ # s, top, bottom, half width
 [0, .001, .001, .001], [.004, .0125, .0125, .0125], [.012, .0205, .0195, .0195], [.03, .0315, .0290, .0280], [.055, .0430, .0400, .0365], [.09, .0560, .0530, .0455],
 [.14, .0725, .0710, .0545], [.20, .0890, .0880, .0615], [.26, .1010, .1010, .0655], [.34, .1115, .1150, .0680], [.42, .1165, .1225, .0680], [.50, .1155, .1210, .0655],
 [.60, .1055, .1080, .0585], [.70, .0880, .0870, .0480], [.80, .0670, .0650, .0355], [.88, .0535, .0520, .0245], [.94, .0490, .0485, .0165], [.985, .0500, .0500, .0085], [SEND, .0500, .0500, .0030]])
q = np.sqrt(K[:, 0]); _t, _b, _w = pchip(q, K[:, 1]), pchip(q, K[:, 2]), pchip(q, K[:, 3])
top = lambda s: _t(np.sqrt(np.maximum(s, 0))); bot = lambda s: _b(np.sqrt(np.maximum(s, 0))); wid = lambda s: _w(np.sqrt(np.maximum(s, 0)))
SC, TM = .108, .56                       # where the mouth ends, and which column of the mesh follows it
ymouth = lambda s: -.0035 - .021 * np.clip(s / SC, 0, 1.6)**1.5
EYE = (.0745, .0185, .0148)              # s, height, radius
_nt = pchip([0, .1, .25, .5, 1], [2.05, 2.35, 2.15, 1.95, 2.0]); _nb = pchip([0, .1, .25, .45, .8, 1], [2.0, 1.85, 2.1, 2.3, 2.05, 2.0])

def theta(s, t): # t: 0 along the back, 1 along the belly. bent near the head so one column runs along the lips
    ym = ymouth(s); b = np.maximum(bot(s), 1e-5); c = np.clip(-ym / b, 0, .97); thm = np.pi/2 + np.arcsin(c**(_nb(s) / 2)); k = sm(.24, .115, s); thm = thm*k + TM*np.pi*(1 - k)
    return np.where(t < TM, t / TM * thm, thm + (t - TM) / (1 - TM) * (np.pi - thm))
def base(s, t):
    th = theta(s, t); c = np.cos(th); sn = np.abs(np.sin(th)); up = c > 0; n = np.where(up, _nt(s), _nb(s)); e = 2 / n
    return wid(s) * sn**e, np.where(up, top(s), -bot(s)) * np.abs(c)**e
gill = lambda y: .236 - np.where(y > -.008, 13.5, 11.) * (y + .008)**2
preop = lambda y: .176 - np.where(y > -.02, 7., 12.) * (y + .02)**2
lateral = lambda s: .012 + .030 * np.clip((.5 - s) / .26, 0, 1)**1.6 - .012*sm(.6, 1, s)

def relief(s, y, x, soft=0): # bones and plates under the skin, as height along the normal
    u = s - gill(y); yf = sm(.070, .045, y) * sm(-.100, -.080, y)
    d = np.where(soft, .0044*sm(-.075, -.014, u)*sm(.014, -.012, u) - .0022*gs(u - .013, .013), .0050 * sm(-.075, -.012, u) * (u <= 0) + (u > 0) * (.0050 - .0088 * sm(0, .0045, u) + .0038 * sm(.004, .040, u))) * yf * (s > .1)
    p = s - preop(y); d = d + (-.0014 * gs(p, .0035) + .0010 * gs(p + .010, .008)) * sm(.045, .02, y) * sm(-.075, -.055, y) * (s < .25)
    m = y - ymouth(s); mx = sm(.020, .040, s) * sm(.126, .116, s); w = .0095 * sm(.02, .07, s) + .003; d = d + .0030 * mx * sm(-.0008, .0010, m) * sm(w + .0016, w - .0016, m)     # upper jaw plate
    d = d - .0016 * gs(m + .0016, .0016) * sm(.13, .11, s) + .0010 * gs(m + .0075, .005) * sm(.12, .09, s)                                                                     # lips
    r = np.hypot(s - EYE[0], y - EYE[1]); d = d + .0013 * gs(r - .0190, .0036) - .0030 * sm(.0165, .0125, r) + .0004 * gs((y - EYE[1] - .020), .006) * gs(s - EYE[0], .028)                # eye socket, brow
    d = d - .0022 * sm(.0036, .0014, np.hypot(s - .036, (y - .0205) * 1.2)) + .0009 * gs(np.hypot(s - .036, y - .0205) - .0042, .0012)                                              # nostril
    d = d - .0005 * gs(y - lateral(s), .0024) * sm(.25, .28, s) * sm(1.0, .95, s)
    return d * sm(.003, .02, x + .004)
def surf(s, t, soft=0):
    s, t = np.broadcast_arrays(np.asarray(s, float), np.asarray(t, float)); x, y = base(s, t); d = relief(s, y, x, soft)
    e = 1e-4; xa, ya = base(s, np.clip(t - e, 0, 1)); xb, yb = base(s, np.clip(t + e, 0, 1)); tx, ty = xb - xa, yb - ya; l = np.hypot(tx, ty) + 1e-12; nx, ny = -ty / l, tx / l
    return x + nx * d, y + ny * d
# even spacing of the skin texture, with extra room for the head
_ss = np.linspace(0, SEND, 4001); _den = 1 + 1.25 * sm(.30, .20, _ss) + 2.2*gs(_ss, .012); _cu = np.concatenate([[0], np.cumsum((_den[1:] + _den[:-1]) / 2)]); _cu /= _cu[-1]
U_of = lambda s: np.interp(s, _ss, _cu); s_of = lambda u: np.interp(u, _cu, _ss)

# ---- fins: base point (s, y), then rays. u runs front to back (top to bottom for the tail), v from root to tip
def fin(name, u, v):
    u, v = np.broadcast_arrays(np.asarray(u, float), np.asarray(v, float))
    if name == 'tail':
        a = 1 - 2*u; bs = .945; by = .0465*a; es = 1.099 + .024*np.abs(a)**1.8 - .012*np.abs(a)**14; ey = .1150*np.sign(a)*np.abs(a)**.94
        vv = v; S = bs + (es - bs)*vv; k = np.clip((S - .984)/(es - .984), 0, 1); return S, by + (ey - by)*(k**.96 + .07*np.abs(a)**3*np.sin(np.pi*k)), np.zeros_like(u)
    P = dict(dorsal=(.440, .600, 1, .118, .060, 60, 40, .16), anal=(.712, .806, -1, .108, .046, 58, 34, .16), adipose=(.836, .866, 1, .060, .036, 44, 24, .5), pect=(0, .030, 0, .152, .060, 33, 4, .20), pelvic=(0, .026, 0, .108, .052, 36, 8, .20))[name]
    s0, s1, sg, l0, l1, a0, a1, r = P; ang = np.radians(a0 + (a1 - a0) * u**.8); L = (l0 + (l1 - l0) * u**.85) * (.42 + .58*np.sqrt(np.clip((u + .01) / r, 0, 1))) * (1 - .10*sm(.85, 1, u)); L = np.where(u > r, (l0 + (l1 - l0) * u**.85) * (1 - .10*sm(.85, 1, u)), L)
    bend = .16 * v**2 * L # rays sweep back toward the tip
    S = s0 + (s1 - s0)*u; X = np.cos(ang)*L*v + bend*np.sin(ang); Y = np.sin(ang)*L*v - bend*np.cos(ang)
    if sg: root = (top(S) if sg > 0 else bot(S)) - .010; return S + X, sg*(root + Y), .03*Y*np.sin(np.pi*u)*0
    return S + X, Y, .10 * L * v**2                                   # paired fins: back, out, camber
HINGE = dict(pect=(.206, -.0660, .0330), pelvic=(.536, -.1095, .0250))   # s, y, x
OPEN = dict(pect=.86, pelvic=.62)
def paired(name, u, v, sd):
    a, b, c = fin(name, u, v); s0, y0, x0 = HINGE[name]; o = OPEN[name]; ox, oy = np.sin(o), -np.cos(o); nx, ny = np.cos(o), np.sin(o)
    return s0 + a, y0 - a*(.10 if name == 'pect' else .02) + oy*b + ny*c, sd*(x0 + ox*b + nx*c)
ATLAS = dict(body=(0, 0, 2048, 1280), tail=(4, 1292, 672, 480), dorsal=(690, 1292, 556, 420), anal=(1260, 1292, 376, 380), pect=(1652, 1292, 388, 420), pelvic=(1652, 1724, 356, 316), adipose=(690, 1724, 200, 160), mouth=(904, 1724, 200, 160), eye=(1118, 1724, 256, 256))
TEX = 2048
def uv(name, u, v): x, y, w, h = ATLAS[name]; return (x + .5 + np.asarray(u)*(w - 1)) / TEX, (y + .5 + np.asarray(v)*(h - 1)) / TEX

def eye_axes(): # out of the head, up, and back: the eye lies flush with the skull, which narrows toward the nose
    s, y, r = EYE; tt = np.linspace(.15, .56, 800); f = lambda q, h: (lambda X, Y: float(np.interp(-h, -Y, X)))(*base(q, tt)); e = .012; dxds = (f(s + e, y) - f(s - e, y))/(2*e); dxdy = (f(s, y + e) - f(s, y - e))/(2*e); n = np.array([1, -dxdy, -dxds]); n /= np.linalg.norm(n); b = np.array([0, 0, 1.]) - n*n[2]; b /= np.linalg.norm(b); u = np.cross(b, n); u *= np.sign(u[1]); return np.stack([n, u, b])
def eye_centre(): s, y, r = EYE; tt = np.linspace(.15, .56, 800); X, Y = base(s, tt); return np.array([float(np.interp(-y, -Y, X)), y, s])
