# an all-around sky with the High Peaks along the horizon, stored as two half-turns stacked
import sys, numpy as np, cv2, math
from wc import *
from plate import PAL
OV = 384; W = 8192+OV; H = 1024; F = 8192/(2*math.pi); TOP = .745     # px per radian
Yt = lambda t: (TOP-t)*F
az = lambda deg: ((deg+180) % 360)/360*8192
def paint(n):
    p = PAL[n]; S = Sheet(H, W, p['seed']); r = np.random.default_rng(p['seed']); G = lambda a, b: ss(Yt(a), Yt(b), S.gy)
    west = .5+.5*np.cos((S.gx/8192*2*np.pi-np.pi)-math.radians(-18))          # light gathers downstream
    west = west**1.4 if n != 'noon' else .5+.5*west
    big = fbm(H, W, 620, p['seed']+50, 6, ax=2.4, ay=.7); big2 = fbm(H, W, 330, p['seed']+51, 6, ax=3, ay=.55); up = 1-G(.70, .05)
    S.wash(up*(.55+.45*big), p['sky'][0], .95, wob=0, edge=0, gran=.4, var=.35)
    S.wash(ss(.35, .92, 1-up)*(.25+.75*west), p['glow'], .8, wob=0, edge=0, gran=.2, var=.35)
    S.wash(ss(.45, .95, 1-up)*(1-west), p['sky'][1], .55, wob=0, edge=0, gran=.3, var=.4)
    S.wash(np.exp(-((S.gy-Yt(.24))/150)**2)*(.3+.7*big2)*(.3+.7*west), p['rose'], .55, wob=0, edge=0, gran=.3, var=.4)
    S.lift(ss(.50, .70, big)*(.35+.65*ss(Yt(.745), Yt(.5), S.gy))*ss(Yt(.08), Yt(.22), S.gy), .8, wob=16)
    S.wash(ss(.52, .74, big)*ss(.42, .7, big2)*ss(Yt(.08), Yt(.2), S.gy), p['cloud'], .55, wob=22, edge=.5, er=9, gran=.4, var=.6, tint=(p['rose'],))
    S.wash(ss(.60, .76, fbm(H, W, 220, p['seed']+52, 5, ax=5, ay=.2))*np.exp(-((S.gy-Yt(.17))/70)**2), p['cloud'], .5, wob=9, edge=.7, er=5)
    x = np.arange(W)
    def ridge(P, seed, rough, base):
        y = np.full(W, base, np.float32)
        for c, h, w, k in P:
            u = ((x-az(c)+4096) % 8192-4096)/(w/360*8192); u = np.where(u < 0, u*k, u/k); y = np.maximum(y, h/(1+np.abs(u)**1.9*1.15))
        return y+(fbm(4, W, 230, seed, 7)[1]-.5)*rough
    def mtn(y, foot, col, k, tint):
        yy = Yt(y)[None, :]; m = np.clip(S.gy-yy, 0, 1)*(1-ss(Yt(foot[0]), Yt(foot[1]), S.gy)*p['haze']).clip(0, 1)
        S.wash(m, col, k, wob=2, edge=.35, er=7, gran=.6, var=.5, tint=(tint,)); return yy
    y1 = ridge([(-36, .13, 14, 1.2), (-20, .20, 13, .75), (-7, .155, 9, 1.3), (6, .135, 14, 1), (48, .10, 20, 1), (95, .12, 18, .8), (140, .085, 24, 1), (-75, .10, 20, 1), (-120, .115, 17, 1.2), (-160, .09, 20, 1)], p['seed']+60, .04, .03); yy = mtn(y1, (.08, .0), p['mtn'], .8, p['mtn2'])
    def rav(c):
        for i in range(520):
            q = r.uniform(0, W); yt = float(yy[0, int(q)]); hh = Yt(.04)-yt
            if hh < 40: continue
            a = r.uniform(.02, .45); L = r.uniform(.15, .5)*hh; s = r.choice([-1, 1]); dab(c, q, yt+a*hh, q+s*L*r.uniform(.3, .9), yt+a*hh+L, r.uniform(4, 13), 2, r.uniform(-.1, .1))
    S.wash(S.mask(rav)*np.clip(S.gy-yy-3, 0, 1)*(1-ss(Yt(.10), Yt(.02), S.gy)*p['haze']), p['mtn'], .5, wob=8, edge=.55, er=4, gran=.7, soft=1.2)
    y2 = ridge([(c, r.uniform(.045, .085), r.uniform(12, 22), 1) for c in range(-170, 180, 24)], p['seed']+61, .025, .03); y2y = mtn(y2, (.03, -.03), p['hill'], .8, p['sp1'])
    def tr(c):
        for i in range(3600): q = r.uniform(0, W-1); h = r.uniform(6, 17); yb = float(y2y[0, int(q)])+r.uniform(0, 1)**1.5*70; dab(c, q, yb+h*.7, q+r.uniform(-1, 1), yb-h*.45, h*.42, 1)
    S.wash(S.mask(tr), p['hill'], .55, wob=2, edge=.5, er=2, gran=.5)
    S.lift(np.exp(-((S.gy-Yt(.012))/(18+22*p['haze']))**2)*(.35+.65*big2), .5*p['haze']+.12, wob=0)
    D = S.D; a = np.linspace(0, 1, OV, dtype=np.float32)[None, :, None]; D[:, :OV] = D[:, 8192:]*(1-a)+D[:, :OV]*a; im = np.clip(rgb('#f6f0e2')*np.exp(-D[:, :8192]), 0, 1); im = (im[..., ::-1]*255+.5).astype(np.uint8)
    cv2.imwrite(f'img/sky_{n}.webp', np.vstack([im[:, :4096], im[:, 4096:]]), [cv2.IMWRITE_WEBP_QUALITY, 84]); return im
I = [cv2.resize(paint(n), (2048, 256), interpolation=cv2.INTER_AREA) for n in ('morning', 'noon', 'evening')]; cv2.imwrite('art/z1.jpg', np.vstack(I))
