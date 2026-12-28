import numpy as np, cv2, math
from wc import *
def rock(path, seed, w, h, prof, warm='#8a7a62'):
    r = np.random.default_rng(seed); S = Sheet(h, w, seed+3); base = h*.86
    # silhouette from a lumpy profile
    n = len(prof); pts = [(w*.06+(w*.88)*(.5-.5*math.cos(math.pi*i/(n-1)))*.75+(w*.88)*i/(n-1)*.25, base-(h*.72)*v) for i, v in enumerate(prof)]
    def sil(c):
        c.move_to(w*.03, base+h*.02); c.line_to(*pts[0])
        for i in range(1, n):
            a, b = pts[i-1], pts[i]; c.curve_to(a[0]+(b[0]-a[0])*.25, a[1]+(b[1]-a[1])*.4, a[0]+(b[0]-a[0])*.6, a[1]+(b[1]-a[1])*.85, *b)
        c.line_to(w*.97, base+h*.02)
        for i in range(8): c.line_to(w*(.97-.94*(i+1)/8), base+h*(.03+.03*r.random()))
        c.close_path(); c.fill()
    m = S.mask(sil); m = cv2.remap(m, S.gx+S.wx*14, S.gy+S.wy*14, cv2.INTER_LINEAR)
    top = np.argmax(m > .5, 0).astype(np.float32); top[m.max(0) < .5] = base; top = cv2.GaussianBlur(top[None], (0, 0), w*.02)[0]
    v = np.clip((S.gy-top[None])/np.maximum(base-top[None], 8), 0, 1.3); u = S.gx/w
    S.wash(m, '#a9a7a6', .55, wob=0, edge=.5, er=6, gran=.7, var=.7, tint=(warm,))
    # planes turning from the light (light comes from upper left)
    f = v*.9+(u-.45)*.95+(S.tex2-.5)*.55
    S.wash(m*ss(.30, .36, f), '#6f7682', .75, wob=4, edge=.8, er=5, gran=.9, var=.8, tint=('#7a6a58',))
    f2 = v*.95+(u-.5)*1.1+(S.tex-.5)*.7
    S.wash(m*ss(.62, .68, f2), '#3c4148', .8, wob=5, edge=.7, er=5, gran=.7, var=.8, tint=('#4a3c30',))
    S.wash(m*ss(.80, .98, v), '#23221f', 1., wob=5, edge=.2, var=.4)
    # cracks, lichen, dry brush, scraped lights
    def cr(c):
        for i in range(5):
            x = r.uniform(.15, .85)*w; y = r.uniform(.3, .75)*h; a = r.uniform(.5, 1.5)
            for j in range(4): x2, y2 = x+math.cos(a)*r.uniform(12, 50), y+math.sin(a)*r.uniform(12, 50); dab(c, x, y, x2, y2, r.uniform(2, 5), 1.5, .05); x, y, a = x2, y2, a+r.uniform(-.7, .7)
    S.wash(S.mask(cr)*m, '#2a2826', .55, wob=5, edge=.3, er=2)
    S.wash(m*ss(.76, .82, fbm(h, w, 44, seed+9, 5))*(v < .55), '#9a8f58', .4, wob=2, edge=.8, er=3)
    S.wash(m*ss(.25, .6, v), '#4c4a48', .5, wob=0, edge=0, dry=.56)
    S.lift(m*ss(.10, .02, v)*ss(.75, .35, u), .55, wob=2, rough=.42)
    A = np.clip(m*(1-ss(base-2, base+h*.035, S.gy+(S.tex-.5)*h*.09)), 0, 1)
    S.save(path+'.webp', A); im = S.rgbimg(); cv2.imwrite('art/'+path.split('/')[-1]+'.png', cv2.cvtColor(((im*A[..., None]+np.array([.4, .45, .45])*(1-A[..., None]))*255).astype(np.uint8), cv2.COLOR_RGB2BGR))
rock('img/rock1', 4, 900, 460, [.0, .42, .74, .95, 1., .96, .82, .74, .5, .0])
rock('img/rock2', 15, 900, 330, [.0, .36, .6, .7, .92, 1., .93, .7, .4, .0], '#8c6f55')
rock('img/rock3', 28, 700, 440, [.0, .55, .88, 1., .93, .85, .55, .0], '#7f7f66')

def trout(path):
    h, w = 640, 1600; S = Sheet(h, w, 44); r = np.random.default_rng(8)
    x0, x1 = 90, 1360; cy = 320; s = (S.gx-x0)/(x1-x0); sc = np.clip(s, 0, 1)
    up = np.interp(sc, [0, .03, .08, .16, .28, .42, .58, .75, .88, 1], [20, 46, 66, 92, 116, 124, 108, 76, 52, 50]).astype(np.float32)
    dn = np.interp(sc, [0, .03, .08, .16, .28, .42, .58, .75, .88, 1], [24, 44, 62, 90, 120, 130, 110, 68, 47, 50]).astype(np.float32)
    up, dn = [cv2.GaussianBlur(q, (0, 0), 9) for q in (up, dn)]
    nose = np.sqrt(np.clip(s/.022, 0, 1)); up = up*nose+.5; dn = dn*nose+.5
    v = np.where(S.gy < cy, (S.gy-cy)/up, (S.gy-cy)/dn)     # -1 back .. 1 belly
    body = np.clip((1-np.abs(v))*45+.5, 0, 1)*ss(-.001, .001, s)*ss(1.012, .955, s+np.abs(v)*.02)
    body = body.astype(np.float32)
    tail = S.mask(lambda c: poly_(c, [(1270, 282), (1340, 268), (1410, 240), (1475, 196), (1520, 178), (1512, 250), (1500, 322), (1514, 396), (1522, 466), (1476, 446), (1410, 400), (1340, 372), (1270, 362)]))
    dors = S.mask(lambda c: poly_(c, [(640, 212), (668, 118), (706, 84), (790, 108), (850, 150), (868, 224)]))
    adip = S.mask(lambda c: poly_(c, [(1120, 262), (1150, 214), (1186, 206), (1190, 232), (1178, 270)]))
    pect = S.mask(lambda c: poly_(c, [(372, 408), (440, 420), (560, 486), (590, 520), (540, 530), (450, 500), (390, 450)]))
    pelv = S.mask(lambda c: poly_(c, [(742, 432), (800, 430), (872, 506), (884, 540), (826, 530), (768, 482)]))
    anal = S.mask(lambda c: poly_(c, [(1040, 388), (1118, 370), (1150, 452), (1148, 492), (1096, 474), (1056, 430)]))
    low = np.maximum(np.maximum(pect, pelv), anal)
    # fins
    S.wash(np.maximum(dors, tail), '#8f8a5a', .8, wob=2, edge=.6, er=5, var=.8, tint=('#b5642f',)); S.wash(adip, '#5b5a3a', .9, wob=2)
    def rays(c, list_):
        for a, b, n in list_:
            for i in range(n):
                t = (i+.5)/n; p = [a[0]+(a[2]-a[0])*t, a[1]+(a[3]-a[1])*t, b[0]+(b[2]-b[0])*t, b[1]+(b[3]-b[1])*t]; dab(c, *p, 3.4, 1.4, .02)
    S.wash(S.mask(lambda c: rays(c, [((650, 208, 860, 220), (690, 96, 852, 156), 13), ((1372, 290, 1372, 352), (1512, 188, 1514, 460), 18)])), '#5a4a2e', .5, wob=3, edge=.2)
    def bars(c):
        for i in range(26):
            t = r.uniform(.15, .95); x = 660+200*t; y = 205-r.uniform(.1, .85)*100*(1-.4*t); dab(c, x, y, x+r.uniform(10, 26), y+r.uniform(-3, 5), 7, 3)
        for i in range(34): x = r.uniform(1390, 1505); y = 320+r.uniform(-1, 1)*(40+(x-1390)*.85); dab(c, x, y, x+r.uniform(3, 9), y+r.uniform(-10, 10), 7, 3)
    S.wash(S.mask(bars)*np.maximum(dors, tail), '#2c2a20', .6, wob=5, edge=.3)
    S.wash(low, '#e0632c', 1.0, wob=2, edge=.6, er=5, var=.8, tint=('#c43a1f',))
    # the brook trout's mark: white leading edge, then a black line
    W_ = [((372, 408), (450, 500), (540, 532)), ((742, 432), (775, 488), (830, 534)), ((1040, 388), (1058, 434), (1098, 478))]
    S.lift(S.mask(lambda c: [(dab(c, *a, *b, 15, 14), dab(c, *b, *d, 14, 7)) for a, b, d in W_]), .97, wob=1)
    S.wash(S.mask(lambda c: [(dab(c, a[0]+13, a[1]+1, b[0]+11, b[1]-7, 5, 6), dab(c, b[0]+11, b[1]-7, d[0]+6, d[1]-9, 6, 3)) for a, b, d in W_]), '#26221f', .85, wob=2)
    # body: olive back, blue-grey flank, burning belly
    S.lift(body, 1., wob=0)
    S.wash(body*ss(.55, -.75, v), '#4f5a38', .95, wob=0, edge=.25, er=8, var=.6, tint=('#3f5560',)); S.wash(body*ss(-.35, -.95, v), '#1d2a22', .9, wob=0, edge=.2, var=.6)
    S.wash(body*ss(-.35, .1, v)*ss(.75, .3, v), '#a98d6e', .5, wob=0, edge=0, var=.8, tint=('#8a7f9c',))
    S.wash(body*ss(.18, .62, v)*ss(1.05, .80, v)*ss(.05, .2, s)*(.6+.4*ss(.1, .5, s)), '#e2662a', 1.0, wob=0, edge=.2, er=8, var=.7, tint=('#cf3f22',))
    S.wash(body*ss(.5, .7, v)*ss(.93, .82, v)*ss(.22, .4, s), '#3a3436', .35, wob=6, edge=.3)
    ins = lambda x, y: (abs((y-cy)/(up[320, int(x)] if y < cy else dn[320, int(x)])))
    def verm(c):
        for i in range(300):
            x = r.uniform(300, 1330); y = cy-up[320, int(x)]*r.uniform(.42, .97); a = r.uniform(-.5, .5)+(math.pi if r.random() < .5 else 0)
            for j in range(r.integers(1, 4)):
                x2, y2 = x+math.cos(a)*r.uniform(8, 20), y+math.sin(a)*r.uniform(5, 11)
                if ins(min(x2, 1350), y2) < .97 and y2 < cy: dab(c, x, y, x2, y2, 6, 4.5, r.uniform(-.3, .3))
                x, y, a = x2, y2, a+r.uniform(-.9, .9)
                if x > 1340 or x < 292: break
    S.lift(S.mask(verm), .62, wob=2); 
    sp = [(r.uniform(330, 1310), r.uniform(-.38, .5)) for _ in range(95)]
    S.lift(S.mask(lambda c: [blob(c, x, cy+(up if q < 0 else dn)[320, int(x)]*q, r.uniform(5, 11), r.uniform(4, 9), r, 7, .2) for x, q in sp]), .7, wob=1)
    S.wash(S.mask(lambda c: [blob(c, x, cy+(up if q < 0 else dn)[320, int(x)]*q, 9, 8, r, 7, .2) for x, q in sp]), '#e8c766', .4, wob=1)
    rd = [(x, .12+.24*math.sin(i*2.1)) for i, x in enumerate(np.linspace(400, 1270, 17))]
    S.lift(S.mask(lambda c: [blob(c, x, cy+110*q*.8, 12, 10.5, r, 8, .15) for x, q in rd]), .85, wob=0)
    S.wash(S.mask(lambda c: [blob(c, x, cy+110*q*.8, 12, 10.5, r, 8, .15) for x, q in rd]), '#8fb0cc', .55, wob=2, edge=.2, soft=1.5); S.lift(S.mask(lambda c: [blob(c, x, cy+110*q*.8, 7, 6.5, r, 7, .1) for x, q in rd]), 1, wob=0); S.wash(S.mask(lambda c: [blob(c, x, cy+110*q*.8, 6.5, 6, r, 7, .1) for x, q in rd]), '#d8301f', .95, wob=0, edge=.3)
    # head
    hd = body*ss(.185, .165, s); S.wash(hd, '#5c5a3c', .45, wob=0, edge=.6, er=6, tint=('#9a6a3a',)); 
    S.wash(S.mask(lambda c: (c.set_line_width(4), c.move_to(300, 236), c.curve_to(352, 280, 350, 372, 292, 424), c.stroke()))*body, '#3a2a1e', .6, wob=4, edge=.3)
    S.wash(S.mask(lambda c: (c.set_line_width(3), c.move_to(250, 268), c.curve_to(282, 310, 280, 360, 248, 398), c.stroke()))*body, '#5a4028', .5, wob=3)
    S.wash(S.mask(lambda c: (dab(c, 88, 330, 232, 362, 5, 7, .06))), '#1d1a18', 1.1, wob=1)
    S.lift(S.mask(lambda c: dab(c, 100, 344, 226, 377, 5, 6, .06)), .7, wob=1)
    S.lift(S.mask(lambda c: (c.arc(186, 292, 16, 0, 7), c.fill())), 1, wob=0); S.wash(S.mask(lambda c: (c.arc(186, 292, 16, 0, 7), c.fill())), '#c89a3a', .9, wob=0, edge=.8, er=3); S.wash(S.mask(lambda c: (c.arc(185, 293, 9.5, 0, 7), c.fill())), '#0c0c0e', 1.4, wob=0); S.lift(S.mask(lambda c: (c.arc(181, 288, 3.2, 0, 7), c.fill())), 1, wob=0)
    S.lift(body*ss(-.42, -.30, v)*ss(-.08, -.2, v)*ss(.2, .35, s)*ss(.95, .7, s), .33, wob=8, rough=.5)
    A = np.max([body, *[cv2.remap(q, S.gx+S.wx*4, S.gy+S.wy*4, cv2.INTER_LINEAR) for q in (tail, dors, adip, low)]], 0)
    S.save(path+'.webp', A); im = S.rgbimg(); cv2.imwrite('art/trout.png', cv2.cvtColor(((im*A[..., None]+rgb('#f6f0e2')*(1-A[..., None]))*255).astype(np.uint8), cv2.COLOR_RGB2BGR))
def poly_(c, P):
    n = len(P); c.move_to((P[0][0]+P[-1][0])/2, (P[0][1]+P[-1][1])/2)
    for i in range(n):
        p, q = P[i], P[(i+1) % n]; m = ((p[0]+q[0])/2, (p[1]+q[1])/2); a = c.get_current_point(); k = .8
        c.curve_to(a[0]+(p[0]-a[0])*k, a[1]+(p[1]-a[1])*k, m[0]+(p[0]-m[0])*k, m[1]+(p[1]-m[1])*k, *m)
    c.close_path(); c.fill()
trout('img/minnow')   # the little painted fish on the streamers; the real trout comes from blender/
