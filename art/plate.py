import sys, numpy as np, cv2, math
from wc import *
W, H, TOP = 4096, 1536, .80
F = W/math.radians(150)
EYE = 1.5
SH = [(-75, 9), (-52, 13), (-36, 30), (-22, 120), (-8, 105), (4, 58), (20, 44), (38, 36), (55, 21), (75, 11)]
def shore_t(deg):
    if deg <= SH[0][0]: return -EYE/SH[0][1]
    for (a, da), (b, db) in zip(SH, SH[1:]):
        if deg <= b:
            u = (deg-a)/(b-a); u = u*u*(3-2*u); return -EYE/da*(1-u)-EYE/db*u
    return -EYE/SH[-1][1]
X = lambda d: (d+75)/150*W
Yt = lambda t: (TOP-t)*F
deg_of = lambda x: x/W*150-75
sy = np.array([Yt(shore_t(deg_of(x))) for x in range(W)], np.float32)
Dm = np.array([-EYE/shore_t(deg_of(x)) for x in range(W)], np.float32)
def shy(x): return float(sy[int(np.clip(x, 0, W-1))])
def ppm(x): return F/float(Dm[int(np.clip(x, 0, W-1))])

PAL = dict(
 evening=dict(seed=3, sky=['#5f86a6', '#8fa9b8'], glow='#f0bd72', rose='#d98f78', cloud='#77808f', mtn='#53698c', mtn2='#7b6f95', hill='#4b6470', far='#4d6257',
   sp1='#4a6350', sp2='#2c4438', sp3='#16241f', warm='#a5642a', gold='#d8982f', red='#a8401f', bank='#9a7434', bank2='#5a4526', rock='#7d7a7c', dark='#1c211e', haze=.42, birch=1),
 morning=dict(seed=9, sky=['#a9bcc4', '#c9d0cd'], glow='#f3dfb4', rose='#dcc3b4', cloud='#a7b0b6', mtn='#8ba0b4', mtn2='#98a4b8', hill='#8198a0', far='#7f9792',
   sp1='#7c968a', sp2='#4d6a62', sp3='#26403c', warm='#b58a52', gold='#d9b45c', red='#b5694a', bank='#a89a62', bank2='#6a6a48', rock='#8d9295', dark='#2c3836', haze=.85, birch=1),
 noon=dict(seed=21, sky=['#2f78b4', '#6aa6cf'], glow='#f3e3c0', rose='#c9d3d6', cloud='#8593a2', mtn='#3f6a9c', mtn2='#5a78a6', hill='#3f6b6b', far='#4c7350',
   sp1='#4f7a4c', sp2='#2c5439', sp3='#142c22', warm='#c06a22', gold='#e9ab25', red='#c2451b', bank='#b98f36', bank2='#6a5426', rock='#83868c', dark='#18241f', haze=.18, birch=1),
)

def spruce(r, x, by, h, lean=0., hw=.15, gap=.16):
    U, M, K = [], [], []
    big = h > 520
    n = int(max(8, min(64 if big else 26, h/(17 if big else 12)))); topx = x+lean*h
    sb = r.uniform(.7, 1.35); L = [(topx, by-h)]; R = [(topx, by-h)]
    ph = r.uniform(0, 6)
    for i in range(1, n+1):
        f = np.clip((i+r.uniform(-.55, .55))/n, .02, 1); y = by-h+h*f*.96; cx = topx+(x-topx)*f
        w = hw*h*(f**.72)*r.uniform(.4, 1.25)*(.8+.3*math.sin(f*9+ph))
        if r.random() < gap: w *= .35
        th = h/n*r.uniform(.7, 1.5)
        for sgn, side in ((-1, L), (1, R)):
            ww = w*(sb if sgn < 0 else 1/sb)*r.uniform(.55, 1.2); dr = r.uniform(-.25, 1.0)*th+ww*r.uniform(.02, .28)
            side.append((cx+sgn*ww*r.uniform(.5, .85), y+dr*.6))
            if r.random() < .5: side.append((cx+sgn*ww*r.uniform(.15, .4), y+dr*.6+th*.2))
            if not big:
                M.append((cx, y-th*.25, cx+sgn*ww, y+dr, th*r.uniform(.6, 1.1), th*.18, sgn*r.uniform(-.04, .14)))
                if r.random() < .6: K.append((cx-sgn*th*.1, y+th*.05, cx+sgn*ww*r.uniform(.3, .8), y+dr*.8+th*.2, th*r.uniform(.35, .75), th*.1, sgn*.08))
            else:
                M.append((cx, y, cx+sgn*ww, y+dr, 7, 2, sgn*.08))
                m = int(3+ww/26)
                for j in range(m):
                    q = r.uniform(.12, 1.05); px, py = cx+sgn*ww*q, y+dr*q+r.uniform(-4, 5); l = r.uniform(18, 52)*(1.15-.35*q)
                    d = (px, py, px+sgn*l*r.uniform(.1, .95), py+l*r.uniform(.15, .8), r.uniform(9, 24), r.uniform(1, 6), sgn*r.uniform(-.1, .2))
                    M.append(d)
                    if r.random() < .5: K.append((px-sgn*4, py+6, px+sgn*l*r.uniform(0, .6), py+l*r.uniform(.3, .8), r.uniform(6, 15), 2, sgn*.1))
    return L+[(x+hw*h*.2, by), (x-hw*h*.2, by)]+R[::-1], M, K, (x, by+2, topx, by-h-h*.02, max(2, h*.012), 1., 0)

def poly(c, P):
    c.move_to(*P[0]); [c.line_to(*p) for p in P[1:]]; c.close_path(); c.fill()

def forest(S, r, trees, cols, k=1., wob=2.4, soft=0., snags=True):
    """three glazes: pale silhouette, middle strokes, dark accents"""
    T = [spruce(r, *t[:3], lean=r.uniform(-.02, .02), hw=t[3] if len(t) > 3 else r.uniform(.12, .19)) for t in trees]
    S.wash(S.mask(lambda c: [poly(c, t[0]) for t in T]), cols[0], .8*k, wob=wob*2, edge=.7, er=4, var=.6, soft=soft, tint=(cols[3],))
    def strokes(i, p):
        def f(c):
            for t in T:
                for d in t[i]:
                    if r.random() < p: dab(c, *d)
        return f
    S.wash(S.mask(strokes(1, .9)), cols[1], .75*k, wob=wob, edge=.8, er=3, var=.7, soft=soft*.6)
    S.wash(S.mask(strokes(2, .8)), cols[2], .8*k, wob=wob*.8, edge=.5, er=2, var=.6, soft=soft*.4)
    S.wash(S.mask(lambda c: [dab(c, *t[3]) for t in T]), cols[2], .7*k, wob=1, edge=.2, soft=soft*.3)

def leaves(S, r, x, y, rx, ry, cols, n=60, k=.9, sz=.16):
    """a hardwood: a few uneven lobes, broken with sky and shadow, no outline"""
    lobes = [(x+r.uniform(-.55, .55)*rx, y+r.uniform(-.8, .7)*ry, rx*r.uniform(.35, .7), ry*r.uniform(.25, .5)) for _ in range(5)]
    pts = []
    for i in range(int(n*3.4)):
        lx, ly, a, b = lobes[r.integers(5)]; pts.append((lx+r.normal()*a*.62, ly+r.normal()*b*.62))
    s1 = max(3.2, rx*sz*.52)
    def ds(P, q, dx=0, dy=0):
        def f(c):
            for px, py in P:
                a = r.uniform(-.9, .5); l = s1*q*r.uniform(.7, 2.1); dab(c, px+dx, py+dy, px+dx+math.cos(a)*l, py+dy+math.sin(a)*l, s1*q*r.uniform(.7, 1.3), s1*q*.35, r.uniform(-.2, .2))
        return S.mask(f)
    body = ds(pts, 1.5)
    S.lift(cv2.GaussianBlur(body, (0, 0), s1*.35), .74, wob=2)
    S.wash(body, cols[0], k*.8, wob=3, edge=.45, er=3, var=.9, tint=(cols[1],))
    S.wash(ds(pts[::2], 1.0), cols[1], k*.55, wob=2, edge=.5, er=2, var=.8)
    lo = [q for q in pts if (q[1]-y)/ry+(q[0]-x)/rx*.5 > r.uniform(-.5, .6)]
    S.wash(ds(lo, 1.1, s1*.4, s1*.6), cols[2], k*.55, wob=2, edge=.4, er=2, var=.8)
    S.wash(ds(lo[::4], .8, s1*.5, s1), PALD[0], k*.6, wob=2, edge=.3, er=2)

PALD = ['#1c211e']
def paint(name):
    p = PAL[name]; PALD[0] = p['dark']; r = np.random.default_rng(p['seed']); S = Sheet(H, W, p['seed'])
    G = lambda a, b: ss(Yt(a), Yt(b), S.gy)          # 0 at tan a -> 1 at tan b (downward)
    hz = .10
    # ---- sky: graded wet wash, warm light low, soft cloud, blooms
    big = fbm(H, W, 520, p['seed']+50, 6, ax=2.6, ay=.8); big2 = fbm(H, W, 300, p['seed']+51, 6, ax=3.2, ay=.6)
    up = 1-G(.75, .06)
    S.wash(up*(.55+.45*big), p['sky'][0], .95, wob=0, edge=0, gran=.45, var=.35, alpha=False)
    S.wash(ss(.35, .9, 1-up)*.9, p['glow'], .75, wob=0, edge=0, gran=.2, var=.35, alpha=False)
    S.wash(np.exp(-((S.gy-Yt(.27))/150)**2)*(.4+.6*big2), p['rose'], .55, wob=0, edge=0, gran=.3, var=.4, alpha=False)
    cl = ss(.50, .72, big)*(.35+.65*ss(Yt(.8), Yt(.55), S.gy))*ss(Yt(.10), Yt(.24), S.gy)
    S.lift(cl, .78, wob=16)
    und = ss(.52, .74, big)*ss(.42, .7, big2)*ss(Yt(.10), Yt(.22), S.gy)
    S.wash(und, p['cloud'], .55, wob=22, edge=.55, er=9, gran=.5, var=.6, tint=(p['rose'],), alpha=False)
    str_ = ss(.62, .78, fbm(H, W, 210, p['seed']+52, 5, ax=5, ay=.22))*np.exp(-((S.gy-Yt(.20))/85)**2)
    S.wash(str_, p['cloud'], .5, wob=10, edge=.7, er=5, alpha=False)
    # ---- mountains: crisp crest, dissolving foot
    def ridge(peaks, seed, rough):
        x = np.arange(W); y = np.full(W, 0.0, np.float32)
        for c, hgt, wd, sk in peaks:
            u = (x-X(c))/(wd/150*W); u = np.where(u < 0, u*sk, u/sk); y = np.maximum(y, hgt*(1/(1+np.abs(u)**1.9*1.15)))
        n = fbm(4, W, 190, seed, 7)[1]-.5
        return y+n*rough
    def mtn(peaks, seed, rough, foot, col, k, tint, soft=0):
        y = ridge(peaks, seed, rough); yy = Yt(y)[None, :]
        m = np.clip(S.gy-yy, 0, 1)*(1-ss(Yt(foot[0]), Yt(foot[1]), S.gy)*p['haze']*1.1).clip(0, 1)*(S.gy < sy[None, :]+4)
        S.wash(m, col, k, wob=2, edge=.35, er=7, gran=.75, var=.5, tint=(tint,), soft=soft, alpha=False)
        return y, yy, m
    y, yy, m = mtn([(-37, .15, 15, 1.2), (-23, .172, 11, 1.1), (-13, .212, 15, .72), (-2, .162, 10, 1.3), (9, .148, 17, .9), (28, .125, 20, 1), (-60, .12, 14, 1)], p['seed']+60, .05, (.10, .0), p['mtn'], .8, p['mtn2'])
    # ravines: slanting dark strokes, plus the pale slides the High Peaks carry
    def rav(c):
        for i in range(120):
            x = r.uniform(X(-46), X(26)); yt = float(Yt(ridge_y[int(x)]))
            hh = (Yt(.05)-yt); a = r.uniform(.02, .45); L = r.uniform(.15, .5)*hh; s = r.choice([-1, 1])
            dab(c, x, yt+a*hh, x+s*L*r.uniform(.3, .9), yt+a*hh+L, r.uniform(5, 16), 2, r.uniform(-.1, .1))
    ridge_y = y
    S.wash(S.mask(rav)*np.clip(S.gy-yy-3, 0, 1)*(1-ss(Yt(.13), Yt(.03), S.gy)*p['haze']), p['mtn'], .5, wob=9, edge=.55, er=4, gran=.8, soft=1.4, alpha=False)
    y2, yy2, _ = mtn([(-28, .085, 16, 1), (-6, .078, 11, 1), (12, .092, 14, 1.1), (34, .10, 18, 1), (-50, .1, 12, 1)], p['seed']+61, .03, (.05, -.01), p['hill'], .75, p['sp1'])
    def hillt(c):
        for i in range(700):
            x = r.uniform(X(-46), X(50)); yt = float(yy2[0, int(np.clip(x, 0, W-1))]); h = r.uniform(7, 19)
            yb = yt+r.uniform(-1, 1)**2*0+r.uniform(0, 60); dab(c, x, yb+h*.7, x+r.uniform(-1, 1), yb-h*.4, h*.42, 1)
    S.wash(S.mask(hillt), p['hill'], .5, wob=2, edge=.5, er=2, gran=.6, alpha=False)
    # drifting mist over the valley
    mist = np.exp(-((S.gy-Yt(.022))/(26+30*p['haze']))**2)*(.35+.65*fbm(H, W, 330, p['seed']+53, 4, ax=3, ay=.5))
    S.lift(mist, .55*p['haze']+.2, wob=0)
    # ---- far bank, receding upstream
    cf = [p['far'], p['sp1'], p['sp2'], p['mtn']]
    tr = []
    for d in np.arange(-37, 6, .34):
        x = X(d+r.uniform(-.15, .15)); tr.append((x, shy(x)+1, r.uniform(5, 9.5)*ppm(x)*r.choice([1, 1, 1.25]), r.uniform(.13, .22)))
    forest(S, r, tr, cf, .72, wob=1.6, soft=.5+.9*p['haze'])
    # mid bank spruces, varied heights, a few gaps for hardwoods
    cs = [p['sp1'], p['sp2'], p['sp3'], p['hill']]
    tr = []
    for d in np.arange(1, 52, .78):
        x = X(d+r.uniform(-.4, .4)); g = .62+.38*math.sin(d*.55+1.2)*math.sin(d*.21)
        if r.random() < .16: continue
        tr.append((x, shy(x)-r.uniform(4, 12), r.uniform(6, 11.5)*g*ppm(x), r.uniform(.12, .2)))
    r.shuffle(tr); forest(S, r, tr[:len(tr)//2], [p['sp1'], p['far'], p['sp2'], p['hill']], .62, soft=.6*p['haze'])
    forest(S, r, tr[len(tr)//2:], cs, .95)
    for d, s, w in [(8, .8, 1), (10.5, .55, 0), (27, 1.3, 0), (31, .85, 1), (45, 1.0, 1), (-14, .6, 0), (-28, .62, 1), (-31, .8, 0)]:
        x = X(d); q = ppm(x)*s; col = [p['gold'], p['warm'], p['red']] if w == 0 else [p['warm'], p['red'], p['dark']]
        leaves(S, r, x, shy(x)-3.0*q, 1.8*q, 2.5*q, col, n=60, sz=.2)
        S.wash(S.mask(lambda c: [dab(c, x+r.uniform(-.2, .2)*q, shy(x), x+r.uniform(-.9, .9)*q, shy(x)-r.uniform(2, 4)*q, .13*q, .03*q, .05) for _ in range(4)]), p['dark'], .7, wob=1, edge=.3)
    # dead tamaracks: pale scraped spars
    def snag(c, x, by, h, lean):
        tx = x+lean*h; dab(c, x, by, tx, by-h, max(3, h*.022), 1.2, .02)
        for i in range(11):
            f = r.uniform(.25, .95); s = r.choice([-1, 1]); L = h*.12*(1.15-f)*r.uniform(.6, 1.7)
            bx, yy_ = x+(tx-x)*f, by-h*f; dab(c, bx, yy_, bx+s*L, yy_-L*r.uniform(-.25, .45), max(1.6, h*.008), .7, .08)
    sn = [(-5.5, 8, .05), (17.5, 11.5, -.07), (19, 8, .1), (35, 10, .06), (-30.5, 10, .09)]
    st = r.bit_generator.state
    M = S.mask(lambda c: [snag(c, X(d), shy(X(d))-4, h*ppm(X(d)), l) for d, h, l in sn]); S.lift(M, .86, wob=1)
    S.wash(M, p['rock'], .35, wob=1, edge=.8, er=2)
    # ---- bank: ochre grass, undercut, stones
    bh = lambda x: .75*ppm(x)
    def bank(c):
        pts = [(x, shy(x)-bh(x)*(.7+.5*math.sin(x*.021)+.3*math.sin(x*.067))) for x in range(0, W+1, 14)]
        poly(c, pts+[(W, H), (0, H)])
    mb = S.mask(bank); S.lift(mb, .72, wob=4)
    S.wash(mb, p['bank'], .75, wob=6, edge=.6, var=.8, tint=(p['sp1'],))
    def grass(c, n, hh):
        for i in range(n):
            x = r.uniform(0, W); q = ppm(x); y0 = shy(x)-r.uniform(.05, .8)*bh(x); dab(c, x, y0, x+r.uniform(-.25, .25)*q, y0-r.uniform(.2, hh)*q, max(1.6, .055*q), .8, r.uniform(-.1, .1))
    S.wash(S.mask(lambda c: grass(c, 1500, .75)), p['bank2'], .6, wob=1.5, edge=.6, er=2)
    S.wash(S.mask(lambda c: grass(c, 420, .9)), p['warm'], .7, wob=1.5, edge=.5, er=2)
    S.lift(S.mask(lambda c: grass(c, 420, .8)), .55, wob=1)
    # ---- near wings: dark, big brush, closing the picture
    def wing(d0, d1, n, sgn):
        cw = [p['sp2'], p['sp2'], p['sp3'], p['hill']]
        tr = []
        for i in range(n):
            d = r.uniform(d0, d1); x = X(d); tr.append((x, shy(x)-6, r.uniform(7, 14)*ppm(x), r.uniform(.15, .23)))
        S.wash(S.mask(lambda c: [blob(c, x_+r.uniform(-.3, .3)*w_*h_, y_-h_*f_, w_*h_*(1.05-f_)*.62, h_*.12, r) for x_, y_, h_, w_ in tr for f_ in (.1, .25, .42, .6, .76)]), p['sp2'], .5, wob=20, edge=.15, er=8, var=1., soft=14, tint=(p['mtn'],))
        forest(S, r, tr, cw, .8, wob=4)
        def mass(c):
            for i in range(170):
                d = r.uniform(d0, d1); x = X(d); q = ppm(x); y0 = shy(x)-r.uniform(.1, 3.2)*q
                blob(c, x, y0, r.uniform(.3, .8)*q, r.uniform(.2, .5)*q, r)
        S.wash(S.mask(mass), p['sp2'], .75, wob=9, edge=.7, er=6, var=.9, tint=(p['warm'],))
    wing(-78, -47, 9, -1); wing(55, 78, 7, 1)
    for d, s, w in [(-46, .8, 0), (-59, .75, 1), (51, .8, 0), (62, .7, 1)]:
        x = X(d); q = ppm(x)*s; col = [p['gold'], p['warm'], p['red']] if w == 0 else [p['warm'], p['red'], p['dark']]
        leaves(S, r, x, shy(x)-2.6*q, 1.5*q, 1.9*q, col, n=110, sz=.13)
    # birches: the paper itself
    B = [(-49.5, 9, .06, .13), (-52, 10, -.03, .16), (56, 9, -.08, .14), (-62, 9, .05, .15)]
    def birch(c, only=None):
        for d, h, l, w in B:
            x = X(d); q = ppm(x); by = shy(x)-4; dab(c, x, by, x+l*h*q, by-h*q, w*q, w*q*.45, .015)
            for f, s in ((.5, 1), (.62, -1), (.75, 1), (.86, -1)): dab(c, x+l*h*q*f, by-h*q*f, x+l*h*q*f+s*q*1.1, by-h*q*(f+.13), w*q*.35, 1.5, .1*s)
    mB = S.mask(birch); S.lift(mB, .97, wob=2)
    S.wash(np.clip(mB-np.roll(mB, -9, 1)*.95, 0, 1), p['cloud'], .9, wob=2, edge=.2, soft=1.5)
    def bark(c):
        for d, h, l, w in B:
            x = X(d); q = ppm(x); by = shy(x)-4
            for i in range(46):
                f = r.uniform(0, .95); ww = w*q*(1-.55*f); cx = x+l*h*q*f; yy_ = by-h*q*f; a = r.uniform(-.5, .1)
                dab(c, cx+a*ww, yy_, cx+(a+r.uniform(.2, .6))*ww, yy_+r.uniform(-2, 2), r.uniform(2, 7), 1)
    S.wash(S.mask(bark)*cv2.dilate(mB, np.ones((3, 3))), p['dark'], 1., wob=1, edge=.3, er=2)
    # stones along the water, in clusters
    rocks = []
    for d in np.linspace(-75, 75, 92):
        if math.sin(d*.9)+math.sin(d*.37+2)*.8 < r.uniform(-.9, .9): continue
        d += r.uniform(-1.5, 1.5); x = X(d); q = ppm(x); s = .16+.55*r.random()**2.2*(1 if abs(d) > 25 else 1.4)
        rocks.append((x, shy(x)+.02*q, s*q*r.uniform(1.1, 1.9), s*q*r.uniform(.6, .95)))
    R0 = np.random.default_rng(5)
    mr = S.mask(lambda c: [blob(c, x, y, a, b, R0, 7, .22) for x, y, a, b in rocks]); S.lift(mr, .88, wob=2)
    S.wash(mr, p['rock'], .6, wob=2, edge=.6, er=4, gran=.8, var=.9, tint=(p['hill'],))
    shd = np.zeros_like(mr)
    for x, y, a, b in rocks:
        x0, x1, y0, y1 = int(max(0, x-a*1.4)), int(min(W, x+a*1.4)), int(max(0, y-b*1.4)), int(min(H, y+b*1.4))
        gy, gx = np.mgrid[y0:y1, x0:x1]; shd[y0:y1, x0:x1] = np.maximum(shd[y0:y1, x0:x1], ss(-.28, .5, ((gy-y)/b+(gx-x)/a*.55)+(S.tex[y0:y1, x0:x1]-.5)*.9))
    S.wash(shd*mr, p['dark'], .85, wob=2, edge=.35, er=3, var=.7, tint=(p['bank2'],))
    S.wash(mr*ss(.62, .7, S.tex)*(1-shd), p['bank'], .5, wob=2, edge=.7, er=2)
    # wet line where land meets water
    wl = np.exp(-((S.gy-sy[None, :]+2)/np.maximum(3, .10*F/Dm[None, :]))**2)*(.5+.5*S.tex)
    S.wash(wl, p['dark'], .9, wob=2, edge=.2, alpha=False)
    # alpha: land above, water below, torn a little
    n = (fbm(H, W, 26, 77, 4, ax=2.2)-.5)*np.maximum(5, .28*F/Dm)[None, :]
    A = np.clip((sy[None, :]+n+2-S.gy)/1.6+.5, 0, 1)
    A = np.maximum(A, ss(.3, .7, cv2.remap(mr, S.gx+S.wx*4, S.gy+S.wy*4, cv2.INTER_LINEAR))*(S.gy < sy[None, :]+.3*F/Dm[None, :]))
    return S, A

if __name__ == '__main__':
    for n in sys.argv[1:]:
        S, A = paint(n); im = S.rgbimg()
        cv2.imwrite(f'art/{n}.png', cv2.cvtColor((im*255).astype(np.uint8), cv2.COLOR_RGB2BGR)); np.save(f'art/{n}_a.npy', (A*255).astype(np.uint8))
        prev = im*A[..., None]+np.array([.25, .27, .26])*(1-A[..., None])
        cv2.imwrite(f'art/{n}_prev.jpg', cv2.resize(cv2.cvtColor((prev*255).astype(np.uint8), cv2.COLOR_RGB2BGR), (2048, 768), interpolation=cv2.INTER_AREA))
