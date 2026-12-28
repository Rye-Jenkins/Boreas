# The coat, painted in the skin's own coordinates so every spot stays round on the fish.
import numpy as np, cv2, sys
from shape import *
rng = np.random.default_rng(7); C = lambda *a: np.array(a, float) / 255
Wd, Ht = ATLAS['body'][2:]; img = np.zeros((TEX, TEX, 4), np.float32); nrm = np.zeros((TEX, TEX, 3), np.float32); nrm[...] = (.5, .5, .5)
def noise(h, w, sc, seed, oct=3):
    r = np.random.default_rng(seed); o = np.zeros((h, w), np.float32); a = 1
    for k in range(oct): g = cv2.resize(r.standard_normal((max(3, int(h / sc) + 3), max(3, int(w / sc) + 3))).astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC); o += a*g; a *= .5; sc = max(1.5, sc / 2.1)
    return o / o.std()
mix = lambda a, b, k: a + (b - a) * k[..., None]
# ---------- skin
u = (np.arange(Wd) + 0.) / (Wd - 1); vv = (np.arange(Ht) + 0.) / (Ht - 1); s = s_of(u)[None, :] * np.ones((Ht, 1)); f = (vv*2 - 1)[:, None] * np.ones((1, Wd)); t = np.abs(f); sd = np.where(f < 0, -1., 1.)
x0, y0 = surf(s, t); 
arc = np.cumsum(np.hypot(np.diff(x0*sd, axis=0, prepend=(x0*sd)[:1]), np.diff(y0, axis=0, prepend=y0[:1])), axis=0); arc -= arc[Ht // 2]  # distance round the body from the top of the back
def samp(tex, sc): # look up a tileable-ish field at true skin distances
    h, w = tex.shape; return cv2.remap(tex, (s*sc % w).astype(np.float32), ((arc*sc) % h).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
F = 1000 # field pixels per body length
def field(sig, seed, ax=1.): n = np.random.default_rng(seed).standard_normal((1024, 1024)).astype(np.float32); a = cv2.GaussianBlur(n, (0, 0), sig*ax, sigmaY=sig, borderType=cv2.BORDER_REFLECT); b = cv2.GaussianBlur(n, (0, 0), sig*ax*1.7, sigmaY=sig*1.7); d = a - b; return d / d.std()
worm = samp(field(2.7, 3, 1.5), F) + .30*samp(field(5.5, 9), F); big = noise(Ht, Wd, 150, 5, 4); fineN = noise(Ht, Wd, 26, 6, 3); wash = noise(Ht, Wd, 330, 8, 3)
hh = np.where(y0 > 0, y0 / np.maximum(top(s), 1e-4), y0 / np.maximum(bot(s), 1e-4)); hw = hh + big*.045
body = sm(.20, .27, s)
back, upper, flank, low, red, belly = C(48, 54, 36), C(84, 84, 50), C(136, 120, 78), C(186, 128, 66), C(205, 86, 34), C(232, 214, 184)
c = np.ones((Ht, Wd, 3)) * back; c = mix(c, np.ones_like(c)*upper, sm(.80, .48, hw)); c = mix(c, np.ones_like(c)*flank, sm(.42, .02, hw)); c = mix(c, np.ones_like(c)*low, sm(-.12, -.42, hw))
rk = sm(-.36, -.62, hw + .10*sm(.75, .45, s)) * sm(.22, .36, s) * sm(1.0, .90, s); c = mix(c, np.ones_like(c)*red, rk*.92)
c = mix(c, np.ones_like(c)*belly, sm(-.84, -.965, hw)); smud = sm(-.74, -.86, hw)*sm(-.985, -.92, hw)*sm(.24, .40, s)*sm(.80, .55, s); c = mix(c, np.ones_like(c)*C(66, 52, 44), smud*(.45 + .25*np.tanh(big)))
c = mix(c, np.ones_like(c)*C(150, 126, 142), .20*gs(hw - .05, .20)*body)                              # a faint violet bloom along the side
# worm tracks over the back, breaking into spots lower down
pale = C(164, 154, 92); wk = sm(.05, .95, worm + .12*fineN)*sm(.22, .58, hw)*(.25 + .75*sm(.14, .27, s)); c = mix(c, np.ones_like(c)*pale, wk*(.60 + .14*np.tanh(big))); c *= (1 - .20*sm(.0, -.6, worm)*sm(.25, .5, hw))[..., None]
def spots(n_try, gap, lo, hi, rad, seed, s0=.25, s1=.97):
    r = np.random.default_rng(seed); out = []
    for _ in range(n_try):
        a = r.uniform(s0, s1); T = r.uniform(.12, .85); side = r.choice([-1, 1]); X, Y = surf(a, T); X = float(X); Y = float(Y); h = Y / (top(a) if Y > 0 else bot(a))
        if not lo < h < hi: continue
        p = np.array([X*side, Y, a]); 
        if all(np.sum((p - q[0])**2) > gap**2 for q in out): out.append((p, r.uniform(*rad), a, T, side))
    return out
P3 = np.stack([x0*sd, y0, s], -1)
def dab(sp, col, k=1., soft=.25, grow=0., wob=.42):
    p, r, a, T, side = sp; r = r + grow; j = int(U_of(a)*(Wd - 1)); i = int((side*T + 1) / 2*(Ht - 1)); e = int(r*Wd*1.9) + 6; sl = np.s_[max(0, i - e*2):i + e*2, max(0, j - e):j + e]; d = np.linalg.norm(P3[sl] - p, axis=-1) / r; d = d + fineN[sl]*wob*.5
    c[sl] = mix(c[sl], np.ones_like(c[sl])*col, sm(1 + soft, 1 - soft, d)*k)
reds = spots(5000, .046, -.42, .42, (.0034, .0054), 11, .27, .93); yel = [q for q in spots(9000, .0150, -.46, .42, (.0022, .0066), 12) if all(np.linalg.norm(q[0] - r[0]) > .0165 for r in reds)]
jr = np.random.default_rng(5)
for q in yel: dab(q, C(198, 176, 112), jr.uniform(.35, .68), jr.uniform(.35, .7))
for q in reds: dab(q, C(122, 138, 146), jr.uniform(.48, .66), .55, .0044); dab(q, C(188, 50, 32), jr.uniform(.80, .95), .34)
# head: slate crown, bronze cheek, pale jaw, orange throat
hd = 1 - sm(-.004, .004, s - gill(y0)); hd = hd*(s < .3); cr = sm(-.10, .55, hw); hc = mix(np.ones_like(c)*C(176, 134, 74), np.ones_like(c)*C(52, 56, 42), cr); hc = mix(hc, np.ones_like(c)*C(206, 112, 52), sm(-.25, -.70, hw)*sm(.04, .14, s)*.8); hc = mix(hc, np.ones_like(c)*C(226, 210, 182), sm(-.62, -.92, hw)*.9)
hc = mix(hc, np.ones_like(c)*C(214, 176, 108), .55*gs(s - .195, .030)*gs(y0 + .010, .034)); hc = mix(hc, np.ones_like(c)*C(120, 140, 128), .35*gs(s - .150, .022)*gs(y0 - .012, .026))
hw2 = sm(.35, .95, samp(field(3.4, 21), F)); hc = mix(hc, np.ones_like(c)*C(44, 44, 34), hw2*.55*sm(-.35, .1, hw)*sm(.03, .09, s)); c = mix(c, hc, hd)
m = y0 - ymouth(s); mz = sm(.128, .112, s); c = mix(c, np.ones_like(c)*C(40, 30, 26), gs(m, .0020)*mz*.92); jaw = sm(-.001, -.004, m)*sm(-.016, -.007, m)*mz; c = mix(c, np.ones_like(c)*C(232, 218, 192), jaw*.75)
mxl = mz*sm(.018, .04, s)*sm(.001, .003, m)*sm(.012, .009, m); c = mix(c, np.ones_like(c)*C(120, 92, 56), mxl*.55)
gu = s - gill(y0); gy = sm(.075, .05, y0)*sm(-.105, -.085, y0); c = mix(c, np.ones_like(c)*C(38, 30, 26), sm(-.0012, .0012, gu)*sm(.0080, .0008, gu)*gy*.72); c = mix(c, np.ones_like(c)*C(232, 206, 150), gs(gu + .0045, .0024)*gy*.45)
pr = s - preop(y0); c = mix(c, np.ones_like(c)*C(70, 56, 38), gs(pr, .0022)*sm(.045, .02, y0)*sm(-.075, -.055, y0)*.42)
er = np.hypot(s - EYE[0], y0 - EYE[1]); c = mix(c, np.ones_like(c)*C(34, 30, 24), sm(.0225, .0175, er)*.88); c = mix(c, np.ones_like(c)*C(30, 26, 22), sm(.0034, .0018, np.hypot(s - .036, y0 - .0205))*.9)
c = mix(c, np.ones_like(c)*C(96, 88, 56), gs(y0 - lateral(s), .0014)*sm(.26, .30, s)*sm(1, .94, s)*.30)
tl = sm(.90, .985, s); troot = mix(np.ones_like(c)*C(92, 84, 48), np.ones_like(c)*C(184, 92, 44), sm(.05, -.95, hh)); c = mix(c, troot, tl)
# watercolour: washes pool and thin, pigment settles
c *= (1 + .085*np.tanh(wash) + .055*np.tanh(big) + .035*fineN)[..., None]
lum = c.mean(-1).astype(np.float32); edge = cv2.GaussianBlur(lum, (0, 0), 3.2) - lum; c *= (1 - np.clip(edge, -.02, .12)*1.1)[..., None]
img[:Ht, :Wd, :3] = np.clip(c, 0, 1); 
rag = .992 - .026*(.5 + .5*np.cos(hh*30 + np.tanh(fineN)*.8)) - .012*np.tanh(big); img[:Ht, :Wd, 3] = sm(rag + .003, rag - .003, s)   # skin runs out over the tail in ragged points
# ---------- relief: scales, bones, muscle, straight from the sculpted surface
sc = .0052; a = s / sc; b = arc / (sc*.62); row = np.floor(b); a2 = a + (row % 2)*.5; fa = a2 - np.floor(a2) - .5; fb = b - row - .5; scale = np.clip(1 - np.sqrt((fa*1.0 + .22)**2 + (fb*.95)**2)*1.25, 0, 1)
hgt = .00030*scale*sm(.245, .285, s)*sm(1.0, .96, s) + .00007*fineN*hd*sm(.02, .06, s) + .00018*np.sin((s*46 - np.abs(np.abs(arc - 0) - .10)*38)*np.pi*2)*sm(.27, .36, s)*sm(.95, .85, s)*sm(-.8, -.3, hh)*.55
hgt += .00006*noise(Ht, Wd, 9, 31, 2)*sm(.02, .06, s)
nx = np.gradient(y0, axis=0); X = x0*sd; du = np.stack([np.gradient(X, axis=1), np.gradient(y0, axis=1), np.gradient(s, axis=1)], -1); dv = np.stack([np.gradient(X, axis=0), np.gradient(y0, axis=0), np.gradient(s, axis=0)], -1)
def unit(n): return n / (np.linalg.norm(n, axis=-1, keepdims=True) + 1e-12)
N = unit(np.cross(du, dv)); rad = np.stack([X, y0, np.zeros_like(X)], -1); N *= np.where((N*rad).sum(-1, keepdims=True) < 0, -1, 1); Q = P3 + N*hgt[..., None]
du, dv = np.gradient(Q, axis=1), np.gradient(Q, axis=0); N = unit(np.cross(du, dv)); N *= np.where((N*rad).sum(-1, keepdims=True) < 0, -1, 1); N[:, :3] = N[:, 3:4]; N[..., 2] = -N[..., 2]   # third axis points out of the nose
nrm[:Ht, :Wd] = N*.5 + .5
# ---------- fins
white, blk, orange = C(240, 232, 214), C(36, 28, 24), C(204, 78, 34)
def dofin(name, rays, seed):
    x, y, w, h = ATLAS[name]; U, V = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); r = np.random.default_rng(seed); n1 = noise(h, w, 70, seed, 3); n2 = noise(h, w, 16, seed + 1, 2)
    jit = np.interp(U, np.linspace(0, 1, rays + 1), np.linspace(0, 1, rays + 1) + r.normal(0, .10 / rays, rays + 1)); ph = jit*rays; ray = np.abs(np.cos(np.pi*ph)); br = np.abs(np.cos(np.pi*ph*2)); k = sm(.42, .60, V + n1*.03); ridge = ray**3*(1 - k*.55) + br**3*k*.75
    if name == 'adipose': ridge = ridge*0
    a = .80 - .18*V + .16*ridge
    if name in ('pect', 'pelvic', 'anal'):
        c = mix(np.ones((h, w, 3))*C(178, 74, 38), np.ones((h, w, 3))*C(222, 116, 52), sm(.2, 1., V + n1*.12)); c = mix(c, np.ones_like(c)*C(150, 58, 34), sm(.35, 0, V)*.6); e = .085 + .030*n1*.3; c = mix(c, np.ones_like(c)*blk, sm(e + .115, e + .055, U)*.88); c = mix(c, np.ones_like(c)*white, sm(e + .012, e - .012, U)); a = np.where(U < e + .1, .97, a)
    elif name == 'dorsal':
        c = mix(np.ones((h, w, 3))*C(96, 90, 50), np.ones((h, w, 3))*C(176, 150, 84), sm(.1, .9, V)); bars = np.sin((V*4.6 + U*1.5 + .28*np.sin(U*17 + 1) + n1*.13)*np.pi*2); c = mix(c, np.ones_like(c)*C(38, 36, 26), sm(.05, .55, bars)*.84); a = a + .10*sm(.05, .55, bars)
    elif name == 'tail':
        A = np.abs(U*2 - 1); c = mix(np.ones((h, w, 3))*C(96, 86, 50), np.ones((h, w, 3))*C(146, 116, 68), sm(.1, .9, V)); bars = np.sin((V*3.6 - A*.55 + .20*np.sin(A*13) + n1*.13)*np.pi*2); c = mix(c, np.ones_like(c)*C(44, 40, 28), sm(.15, .65, bars)*.62*sm(.32, .5, V)); lo = sm(.62, .95, U); c = mix(c, np.ones_like(c)*C(204, 92, 42), lo*.72); c = mix(c, np.ones_like(c)*blk, sm(.945, .96, U)*.7); c = mix(c, np.ones_like(c)*white, sm(.972, .982, U)*.95); c = mix(c, np.ones_like(c)*C(120, 74, 44), sm(.90, 1, V)*.45)
        c = mix(c, mix(np.ones_like(c)*C(92, 84, 48), np.ones_like(c)*C(184, 92, 44), sm(.47, .98, U)), sm(.58, .26, V)); a = np.maximum(.94 - .10*V, sm(.60, .35, V))
    else: c = mix(np.ones((h, w, 3))*C(88, 84, 50), np.ones((h, w, 3))*C(150, 120, 66), sm(0, 1, V)); c = mix(c, np.ones_like(c)*C(52, 46, 32), (n2 > .8)*.6); c = mix(c, np.ones_like(c)*C(186, 86, 40), sm(.84, .97, np.maximum(V, U*.9))*.7); a = np.ones_like(U)*.98
    c *= (1 + .10*(ridge - .5) + .06*np.tanh(n1) + .03*n2)[..., None]; c = mix(c, c*.72, sm(.10, 0, V)*.6)
    cut = 1 - .010*(1 - br)*(name != 'adipose') - .014*np.abs(n1); nk = r.uniform(.15, .95, 2 if name in ('tail', 'dorsal') else 1)
    for q in nk: cut -= .075*np.clip(1 - np.abs(U - q)*rays*1.5, 0, 1)*(name != 'adipose')                           # a nick or two: wild fins aren't perfect
    a = a*sm(cut + .008, cut - .008, V)*sm(0, .012, U)*sm(1, .988, U); img[y:y+h, x:x+w, :3] = np.clip(c, 0, 1); img[y:y+h, x:x+w, 3] = np.clip(a, 0, 1)
    if name in ('pect', 'pelvic'): A_, B_, C_ = paired(name, U, V, 1); G = np.stack([C_, B_, A_], -1)
    else: A_, B_, C_ = fin(name, U, V); G = np.stack([C_, B_, A_], -1)
    n = unit(np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0))); n *= np.where(n[..., :1] < 0, -1, 1); G = G + n*(ridge*.0011*sm(1.05, .6, V))[..., None]; n = unit(np.cross(np.gradient(G, axis=1), np.gradient(G, axis=0))); n *= np.where(n[..., :1] < 0, -1, 1); n[..., 2] *= -1; nrm[y:y+h, x:x+w] = n*.5 + .5
for i, (nm, r) in enumerate([('tail', 19), ('dorsal', 12), ('anal', 10), ('pect', 12), ('pelvic', 8), ('adipose', 4)]): dofin(nm, r, 40 + i*5)
x, y, w, h = ATLAS['mouth']; U, V = np.meshgrid(np.linspace(0, 1, w), np.linspace(0, 1, h)); c = mix(np.ones((h, w, 3))*C(196, 146, 128), np.ones((h, w, 3))*C(48, 26, 24), sm(.05, .85, U)); img[y:y+h, x:x+w, :3] = c; img[y:y+h, x:x+w, 3] = 1; nrm[y:y+h, x:x+w] = (.5, .5, 1)
# the eye: gold iris, black pupil drawn forward to a point, one spark of bare paper
x, y, w, h = ATLAS['eye']; g = (np.arange(w) - (w - 1)/2) / (w/2 - 2); X, Y = np.meshgrid(g, g); r = np.hypot(X, Y); an = np.arctan2(Y, X); n1 = noise(h, w, 30, 77, 3)
c = mix(np.ones((h, w, 3))*C(182, 140, 66), np.ones((h, w, 3))*C(88, 66, 36), sm(.62, .9, r + n1*.05)); c *= (1 + .10*np.sin(an*23 + n1*2)*sm(.4, .6, r) + .06*n1)[..., None]; c = mix(c, np.ones_like(c)*C(226, 190, 104), gs(r - .62, .05)*.75)
pu = np.hypot(X + .05, Y*1.05) - .06*np.clip(-X, 0, 1); c = mix(c, np.ones_like(c)*C(14, 13, 14), sm(.57, .52, pu)); c = mix(c, np.ones_like(c)*C(26, 22, 18), sm(.82, .95, r)); c = mix(c, np.ones_like(c)*C(120, 132, 140), sm(.40, .1, np.hypot(X + .02, Y + .20))*.20); c = mix(c, np.ones_like(c)*C(250, 246, 236), sm(.095, .065, np.hypot(X + .22, (Y + .28)*1.15))*.85)
img[y:y+h, x:x+w, :3] = np.clip(c, 0, 1); img[y:y+h, x:x+w, 3] = 1; z = np.sqrt(np.clip(1 - (r*.93)**2, 0, 1)); T3 = eye_axes(); lo_ = np.stack([z, -Y*.93, X*.93], -1)@T3; lo_[..., 2] *= -1; nrm[y:y+h, x:x+w] = lo_*.5 + .5
# let colour run past the edges so nothing dark creeps in when it's seen small
known = (img[..., 3] > 0.02).astype(np.uint8); known[:Ht] = 1; o8 = (np.clip(img[..., :3], 0, 1)*255 + .5).astype(np.uint8)
for nm, (x, y, w, h) in ATLAS.items():
    if nm in ('body', 'eye', 'mouth'): continue
    sub = o8[y:y+h, x:x+w]; k = known[y:y+h, x:x+w]
    acc = cv2.GaussianBlur(sub.astype(np.float32)*k[..., None], (0, 0), 14); wt = cv2.GaussianBlur(k.astype(np.float32), (0, 0), 14)[..., None]; sub[:] = np.where(k[..., None] > 0, sub, np.clip(acc / np.maximum(wt, 1e-3), 0, 255)).astype(np.uint8)
A8 = (np.clip(img[..., 3], 0, 1)*255 + .5).astype(np.uint8)
cv2.imwrite('color.png', np.dstack([o8[..., ::-1], A8])); cv2.imwrite('normal.png', (np.clip(nrm, 0, 1)*255 + .5).astype(np.uint8)[..., ::-1])
print('reds', len(reds), 'yellows', len(yel))
