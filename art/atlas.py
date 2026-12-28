import numpy as np, cv2, math, json
import plate
from plate import spruce, forest, leaves, poly
from wc import *
P = dict(sp1='#5c7a58', sp2='#33543f', sp3='#182b22', hill='#5a7078', far='#5d7466', warm='#b56c28', gold='#dd9f2e', red='#b23a1c', bank='#a8823a', bank2='#645028', rock='#8a8788', dark='#1e221d', cloud='#8590a0')
plate.PALD[0] = P['dark']
AT = np.zeros((2048, 4096, 4), np.uint8); META = {}
def put(name, S, x, y, base=None, A=None):
    A = S.A if A is None else A; A = np.clip(A, 0, 1)
    D = S.D/np.maximum(A, .22)[..., None]*np.where(A > .985, 1, 1)[..., None]           # full-strength colour right to the edge, no pale halo
    im = np.clip(rgb('#f6f0e2')*np.exp(-np.where(A[..., None] < .985, D, S.D)), 0, 1)
    h, w = A.shape; AT[y:y+h, x:x+w, :3] = (im[..., ::-1]*255+.5).astype(np.uint8); AT[y:y+h, x:x+w, 3] = (A*255+.5).astype(np.uint8)
    b = (h-6 if base is None else base)
    META[name] = [round((x+1)/4096, 5), round((y+1)/2048, 5), round((x+w-1)/4096, 5), round((y+b)/2048, 5), round(w/b, 4)]
C = [P['sp1'], P['sp2'], P['sp3'], P['hill']]
def tree(name, x, seed, hw, k=1.):
    S = Sheet(1000, 440, seed); r = np.random.default_rng(seed)
    S.wash(S.mask(lambda c: [blob(c, 220+r.uniform(-18, 18), 985-930*f, 930*hw*(1.05-f)*.62, 90, r) for f in (.12, .28, .45, .62, .8)]), '#33503f', .8, wob=14, edge=.25, er=6, var=.7, soft=4, tint=('#46614f',))
    forest(S, r, [(220, 990, 945, hw)], C, k, wob=3); put(name, S, x, 0)
tree('spruceA', 0, 4, .155); tree('spruceB', 444, 17, .125); tree('spruceC', 888, 31, .185, .9)
def pine():   # a white pine, flagged by the west wind
    S = Sheet(1000, 640, 52); r = np.random.default_rng(52); T = [(250, 990), (262, 640), (285, 300), (300, 40)]
    tr = S.mask(lambda c: [dab(c, *T[i], *T[i+1], 30-i*8, 22-i*8, .01) for i in range(3)])
    S.wash(tr, '#6b5040', .9, wob=3, edge=.6); S.wash(S.mask(lambda c: [dab(c, T[i][0]+8, T[i][1], T[i+1][0]+6, T[i+1][1], 12-i*3, 8-i*2, .01) for i in range(3)]), P['dark'], .8, wob=3)
    B = []
    for i in range(17):
        f = i/16; y = 70+f*600+r.uniform(-14, 14); cx = np.interp(y, [40, 300, 640, 990], [300, 285, 262, 250]); s = 1 if r.random() < .72 else -1
        L = (95+230*f**.7)*(1 if s > 0 else .52)*r.uniform(.7, 1.1); B.append((cx, y, cx+s*L, y-L*r.uniform(-.02, .24)))
    S.wash(S.mask(lambda c: [dab(c, *b, 11, 3, .06) for b in B]), '#4a3a2e', .9, wob=2)
    def tuft(p, q, oy):
        def f(c):
            for x0, y0, x1, y1 in B:
                n = int(6+abs(x1-x0)/13)
                for j in range(n):
                    if r.random() > p: continue
                    t = r.uniform(.22, 1.04); px, py = x0+(x1-x0)*t, y0+(y1-y0)*t+oy+r.uniform(-9, 5); l = r.uniform(26, 56)*q
                    dab(c, px-l*.6, py+r.uniform(0, 8), px+l*.6, py-r.uniform(2, 16), r.uniform(10, 24)*q, 3, r.uniform(-.25, -.05))
        return S.mask(f)
    S.wash(tuft(1, 1.25, 0), P['sp1'], .85, wob=4, edge=.6, er=4, var=.8, tint=(P['hill'],)); S.wash(tuft(.85, 1, 5), P['sp2'], .8, wob=3, edge=.6, er=3, var=.7); S.wash(tuft(.6, .72, 11), P['sp3'], .85, wob=2, edge=.4, er=2)
    put('pine', S, 1332, 0)
pine()
def birch(name, x, y, w, h, seed, stems, cols, n):
    S = Sheet(h, w, seed); r = np.random.default_rng(seed); by = h-8
    for a, b, rx, ry in n: leaves(S, r, a, b, rx, ry, cols, n=70, sz=.13, k=.95)
    m = S.mask(lambda c: [dab(c, *s) for s in stems]); S.lift(m, 1., wob=2); S.A = np.maximum(S.A, cv2.remap(m, S.gx+S.wx*4, S.gy+S.wy*4, cv2.INTER_LINEAR)); S.wash(m, '#c9c5bd', .4, wob=2, edge=.4, er=3, alpha=False)
    S.wash(np.clip(m-np.roll(m, -7, 1)*.95, 0, 1), P['cloud'], 1., wob=2, edge=.2, soft=1.2, alpha=False)
    def bark(c):
        for x0, y0, x1, y1, a, b, _ in stems:
            for i in range(int((y0-y1)/14)):
                f = r.random(); ww = a+(b-a)*f; cx = x0+(x1-x0)*f; q = r.uniform(-.5, .1); yy = y0+(y1-y0)*f; dab(c, cx+q*ww, yy, cx+(q+r.uniform(.2, .6))*ww, yy+r.uniform(-1, 1), r.uniform(1.5, 5), 1)
    S.wash(S.mask(bark)*cv2.dilate(m, np.ones((3, 3))), P['dark'], 1., wob=1, edge=.3, er=2, alpha=False)
    S.wash(S.mask(lambda c: [dab(c, x0+(x1-x0)*f, y0+(y1-y0)*f, x0+(x1-x0)*f+sg*w*.2, y0+(y1-y0)*(f+.13), 5, 1.4, .1*sg) for x0, y0, x1, y1, a, b, _ in stems for f, sg in ((.45, 1), (.55, -1), (.66, 1), (.78, -1))]), '#4b4440', .8, wob=2)
    for a, b, rx, ry in n[::2]: leaves(S, r, a, b+ry*.2, rx*.7, ry*.6, cols, n=22, sz=.13, k=.8)
    put(name, S, x, y)
G = [P['gold'], P['warm'], P['red']]; RD = ['#d9622b', P['red'], '#5a1f18']
birch('birch', 1976, 0, 520, 1000, 71, [(230, 992, 285, 60, 30, 9, .02), (262, 992, 170, 190, 22, 7, -.03)], G, [(280, 180, 150, 130), (180, 300, 130, 120), (340, 340, 140, 130), (230, 460, 160, 110)])
def snag():
    S = Sheet(1000, 300, 83); r = np.random.default_rng(83); st = [(150, 992, 172, 30)]
    def f(c):
        dab(c, 150, 992, 172, 30, 26, 4, .015)
        for i in range(24):
            q = r.uniform(.18, .95); sg = r.choice([-1, 1]); L = 130*(1.1-q)*r.uniform(.5, 1.3); x, y = 150+22*q, 992-962*q; dab(c, x, y, x+sg*L, y-L*r.uniform(-.2, .5), 7*(1.2-q)+1, 1.2, .1*sg)
            if r.random() < .5: dab(c, x+sg*L*.6, y-L*.15, x+sg*L*.8, y-L*.5, 2.4, 1, .1)
    m = S.mask(f); S.wash(m, '#a9a39b', .7, wob=2, edge=.7, er=3); S.wash(np.clip(m-np.roll(m, -6, 1)*.95, 0, 1), '#4d4a4c', .9, wob=2, edge=0, alpha=False); put('snag', S, 2500, 0)
snag()
def tamarack():
    S = Sheet(1000, 380, 91); r = np.random.default_rng(91); U, M, K, t = spruce(r, 190, 990, 930, hw=.15)
    S.wash(S.mask(lambda c: poly(c, U)), '#e0b04a', .45, wob=9, edge=.4, er=5, var=1.); S.wash(S.mask(lambda c: [dab(c, *d) for d in M if r.random() < .8]), '#cf9230', .75, wob=3, edge=.6, er=3, var=.8, tint=('#a86a24',)); S.wash(S.mask(lambda c: [dab(c, *d) for d in K if r.random() < .6]), '#6e4a1e', .75, wob=2, edge=.4, er=2); S.wash(S.mask(lambda c: dab(c, *t[:4], 15, 3, 0)), P['dark'], .8, wob=2)
    put('tamarack', S, 2804, 0)
tamarack()
def maple(name, x, y, w, h, seed, cols):
    S = Sheet(h, w, seed); r = np.random.default_rng(seed)
    S.wash(S.mask(lambda c: [dab(c, w*.5+r.uniform(-8, 8), h-6, w*(.5+dx), h*dy, 24, 5, .06) for dx, dy in ((-.2, .4), (.02, .25), (.22, .42), (-.05, .5))]), '#3d3026', 1., wob=3, edge=.4)
    leaves(S, r, w*.5, h*.42, w*.33, h*.30, cols, n=230, sz=.10); leaves(S, r, w*.36, h*.55, w*.22, h*.17, cols, n=90, sz=.13); leaves(S, r, w*.66, h*.52, w*.21, h*.17, cols, n=90, sz=.13); put(name, S, x, y)
maple('mapleR', 3188, 0, 640, 720, 101, RD); maple('mapleG', 2808, 1004, 600, 660, 113, G)
def clump(name, x, seed, hard):
    S = Sheet(660, 1400, seed); r = np.random.default_rng(seed); tr = []
    for i in range(30): q = r.uniform(60, 1340); tr.append((q, 654-r.uniform(0, 14), r.uniform(330, 600)*(1-.45*(abs(q-700)/700)**3), r.uniform(.12, .18)))
    S.wash(S.mask(lambda c: poly(c, [(20, 656), (50, 500), (260, 390), (520, 420), (760, 350), (1010, 410), (1260, 400), (1360, 520), (1385, 656)])), '#3a5442', .95, wob=30, edge=.2, er=8, var=.6, soft=5, tint=('#4d6a58',))
    forest(S, r, tr[:16], [P['far'], P['sp1'], P['sp2'], P['hill']], .8, wob=3)
    for q in hard: leaves(S, r, q, 440, 105, 120, G if q % 2 else RD, n=80, sz=.15)
    forest(S, r, tr[16:], C, .95, wob=3); put(name, S, x, 1004)
clump('clumpA', 0, 121, []); clump('clumpB', 1404, 137, [241, 700, 1061])
def bush(name, x, y, w, h, seed, a, b, d, n):
    S = Sheet(h, w, seed); r = np.random.default_rng(seed)
    S.wash(S.mask(lambda c: [dab(c, w*.5+r.uniform(-.24, .24)*w, h-4, w*.5+r.uniform(-.42, .42)*w, h*r.uniform(.15, .6), 7, 1.5, r.uniform(-.1, .1)) for _ in range(26)]), '#4a3a2c', .85, wob=2)
    for q, col, k, dy in ((1.3, a, .85, 0), (1., b, .75, .05), (.7, d, .75, .12)):
        def f(c):
            for i in range(int(n*q)): u = r.normal()*.21; v = r.uniform(.12, .92)+abs(u)*.5; dab(c, w*(.5+u), h*min(.93, v+dy), w*(.5+u)+r.uniform(-22, 22), h*min(.95, v+dy)-r.uniform(4, 26), r.uniform(12, 24)*q, 4, .1)
        S.wash(S.mask(f), col, k, wob=4, edge=.6, er=3, var=.8, tint=(b,))
    put(name, S, x, y)
bush('alder', 3412, 1004, 680, 400, 141, '#7f8a48', '#5d6a34', '#2c3a24', 150); 
def grass(name, x, y, w, h, seed, cols, n):
    S = Sheet(h, w, seed); r = np.random.default_rng(seed)
    for i, col in enumerate(cols):
        def f(c):
            for _ in range(n): u = r.normal()*.2; b = w*(.5+u); L = h*r.uniform(.35, .95)*(1-abs(u)*1.2); dab(c, b, h-3, b+r.uniform(-.35, .35)*L+u*w*.3, h-L, r.uniform(4, 9), 1, r.uniform(-.14, .14))
        S.wash(S.mask(f), col, .8, wob=2, edge=.6, er=2, var=.7)
    put(name, S, x, y)
grass('grass', 3412, 1408, 680, 236, 151, ['#cfa14a', '#a8792f', '#6b5528', '#5d6a34'], 70)
def log():
    S = Sheet(300, 1000, 161); r = np.random.default_rng(161); f = lambda c: (dab(c, 120, 215, 960, 120, 74, 26, .02), [dab(c, 125, 215, 125+math.cos(a)*l, 215+math.sin(a)*l, 22, 3, .1) for a, l in ((2.4, 110), (2.9, 118), (3.5, 115), (4.1, 130), (4.6, 120), (1.9, 70))], [dab(c, x, y, x+dx, y-dy, 11, 2, .05) for x, y, dx, dy in ((420, 170, 40, 110), (560, 155, -20, 90), (700, 140, 60, 100), (830, 130, 30, 70), (610, 165, 40, 66))])
    m = S.mask(f); S.wash(m, '#a49a8c', .7, wob=4, edge=.6, er=5, gran=.6, var=.9, tint=('#8a6f52',)); S.wash(np.clip(m-np.roll(m, -20, 0)*.98, 0, 1), '#2f2a28', .9, wob=4, edge=.2, soft=2, alpha=False); S.lift(np.clip(m-np.roll(m, 9, 0), 0, 1), .6, wob=3, rough=.4); put('log', S, 0, 1700, 262)
log()
def canoe():  # the blue boat, seen from the side, drawn up at the bank
    S = Sheet(330, 1100, 171); T = lambda x: 78+118*(1-((x-550)/500.)**2)**1. if abs(x-550) < 500 else 78
    top = [(x, 60+112*(1-abs((x-550)/500)**2.4)) for x in range(50, 1051, 25)]; bot = [(x, 292-160*abs((x-550)/500)**5-40*abs((x-550)/500)**14) for x in range(1050, 49, -25)]
    hull = S.mask(lambda c: poly(c, top+bot)); S.wash(hull, '#3f78a8', 1., wob=3, edge=.6, er=7, var=.8, tint=('#5a8fae',))
    S.wash(hull*ss(.25, 1., (S.gy-150)/140), '#16283c', .95, wob=4, edge=.2, var=.6, alpha=False); S.lift(hull*np.exp(-((S.gy-(60+112*(1-np.abs((S.gx-550)/500)**2.4)+30))/9)**2), .55, wob=4, rough=.42)
    ins = S.mask(lambda c: poly(c, top[4:-4]+[(x, 60+112*(1-abs((x-550)/500)**2.4)-26*(1-((x-550)/420)**2)) for x in range(930, 169, -25)])); S.wash(ins, '#b5793a', 1., wob=2, edge=.5, var=.7, tint=('#7d4a20',)); S.wash(ins*.8, '#4a2c16', .5, wob=5)
    rail = S.mask(lambda c: [dab(c, *top[i], *top[i+1], 9, 9) for i in range(len(top)-1)]); S.lift(rail, .9, wob=1); S.wash(rail, '#c98f4a', .8, wob=1, edge=.5, er=2)
    put('canoe', S, 1010, 1700, 285)
canoe()
rk = cv2.imread('img/rocks.webp', cv2.IMREAD_UNCHANGED)
for i in range(3):
    s = cv2.resize(rk[i*512+8:i*512+508], (512, 250), interpolation=cv2.INTER_AREA); x = 2120+i*520; AT[1700:1950, x:x+512] = s; META[f'rock{i}'] = [round((x+3)/4096, 5), round(1701/2048, 5), round((x+509)/4096, 5), round(1946/2048, 5), round(512/246, 3)]
grass('fern', 3684, 1700, 408, 230, 191, ['#8f9a4a', '#6d7d3c', '#b07a34'], 40)
cv2.imwrite('img/trees.webp', AT, [cv2.IMWRITE_WEBP_QUALITY, 88])
open('atlas.js', 'w').write('// where each painted thing sits in img/trees.webp: u0, v0, u1, v1, width / height\nexport const ATLAS = '+json.dumps(META).replace('], ', '],\n  ')+';\n')
a = AT[..., 3:].astype(np.float32)/255; pv = AT[..., :3]*a+np.array([205, 215, 210])*(1-a); cv2.imwrite('art/z.jpg', cv2.resize(pv.astype(np.uint8), (2048, 1024), interpolation=cv2.INTER_AREA))
