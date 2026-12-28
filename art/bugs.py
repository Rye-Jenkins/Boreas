import numpy as np, cv2, math, json
from wc import *
W, H = 420, 320; r = np.random.default_rng(7); DK = '#1d1a17'
def new(s): return Sheet(H, W, s)
def out(S):
    D = S.D/np.maximum(np.clip(S.A, 0, 1), .25)[..., None]; A = np.clip(S.A, 0, 1); im = np.clip(rgb('#f6f0e2')*np.exp(-np.where(A[..., None] < .985, D, S.D)), 0, 1); return np.dstack([(im[..., ::-1]*255).astype(np.uint8), (A*255).astype(np.uint8)])
def segs(S, pts, w, col, dark, n):   # a tapering, ringed body along a curve
    P = np.array(pts, float); t = np.linspace(0, 1, 40); C = [((1-u)**2*P[0]+2*u*(1-u)*P[1]+u*u*P[2]) for u in t]; wd = np.interp(t, np.linspace(0, 1, len(w)), w)
    def body(c):
        for i in range(39): dab(c, *C[i], *C[i+1], wd[i], wd[i+1])
    m = S.mask(body); S.wash(m, col, .95, wob=2, edge=.6, er=4, var=.6); S.wash(np.clip(m-np.roll(m, (-int(max(w)*.25)), 0)*.98, 0, 1), dark, .7, wob=2, edge=.1, soft=2, alpha=False)
    def ring(c):
        for k in range(1, n):
            i = int(k/n*38); d = C[i+1]-C[i]; d = d/np.hypot(*d); q = wd[i]*.5; dab(c, C[i][0]-d[1]*q, C[i][1]+d[0]*q, C[i][0]+d[1]*q, C[i][1]-d[0]*q, 2.6, 2.6, .12)
    S.wash(S.mask(ring), dark, .75, wob=1, alpha=False); return C, wd
def legs(S, L, col, w=6): S.wash(S.mask(lambda c: [(dab(c, a, b, x, y, w, w*.7, .06), dab(c, x, y, x2, y2, w*.65, 1.6, .06)) for a, b, x, y, x2, y2 in L]), col, .95, wob=1, edge=.4, er=2)
def tails(S, T, col, w=3.4): S.wash(S.mask(lambda c: [dab(c, *t, w, 1, .05) for t in T]), col, .9, wob=1)
def eye(S, x, y, R): m = S.mask(lambda c: (c.arc(x, y, R, 0, 7), c.fill())); S.wash(m, DK, 1.3, wob=0); S.lift(S.mask(lambda c: (c.arc(x-R*.3, y-R*.3, R*.3, 0, 7), c.fill())), .9, wob=0)
B = {}
def nymph(name, s, col, dk, th, ntail, flat, stripe=False, gill=False):
    S = new(s); tails(S, [(300, 158, 402, 158+(k-(ntail-1)/2)*(38 if ntail == 3 else 62)) for k in range(ntail)], dk)
    legs(S, [(a, 158+sg*th*.45, a+dx, 158+sg*(th*.5+40), a+dx*1.7, 158+sg*(th*.5+76)) for a, dx in ((118, -34), (142, 8), (166, 36)) for sg in (-1, 1)], dk, 9 if flat else 6)
    if gill: S.wash(S.mask(lambda c: [dab(c, x, 158, x+12, 158+sg*(th*.55+13), 11, 3, .1) for x in range(196, 296, 15) for sg in (-1, 1)]), '#8f7f6a', .7, wob=2, edge=.5, er=2)
    segs(S, [(172, 158), (240, 155), (306, 158)], [th*.86, th*.72, th*.5, th*.24], col, dk, 9)
    m = S.mask(lambda c: blob(c, 138, 158, 50, th*.62, r, 9, .06)); S.wash(m, col, 1., wob=2, edge=.6, er=5, var=.7); S.wash(S.mask(lambda c: [dab(c, 132, 158+sg*th*.18, 186, 158+sg*th*.34, th*.32, th*.2, .1*sg) for sg in (-1, 1)]), dk, .85, wob=1, edge=.4, er=2)
    m = S.mask(lambda c: blob(c, 84, 158, 26 if not flat else 30, th*(.42 if not flat else .62), r, 9, .05)); S.wash(m, col, 1.05, wob=2, edge=.6, er=4); [eye(S, 78, 158+sg*th*.3, 7) for sg in (-1, 1)]; tails(S, [(64, 150, 26, 128), (64, 166, 26, 188)], dk, 3)
    if stripe: S.lift(S.mask(lambda c: dab(c, 70, 158, 300, 158, 5, 3)), .9, wob=1)
    B[name] = out(S)
nymph('olive', 11, '#8b8f4e', '#4a4a26', 40, 3, False, gill=True); nymph('drake', 12, '#6a4a3c', '#2b1c1a', 50, 3, False, stripe=True, gill=True); nymph('stone', 13, '#d09a3c', '#5b3a1c', 66, 2, True)
def rockworm():
    S = new(14); segs(S, [(110, 170), (220, 120), (340, 178)], [34, 50, 50, 44, 28], '#7fa04a', '#3f5a26', 11); legs(S, [(120+k*20, 176, 108+k*20, 206, 98+k*20, 222) for k in range(3)], '#4a3a20', 6); S.wash(S.mask(lambda c: blob(c, 92, 172, 26, 19, r, 8, .06)), '#7a5626', 1.1, wob=1, edge=.6); eye(S, 84, 168, 5); tails(S, [(338, 178, 362, 196), (338, 174, 366, 178)], '#4a3a20', 6); B['caddis'] = out(S)
rockworm()
def cased():
    S = new(15); m = S.mask(lambda c: (dab(c, 130, 162, 372, 146, 84, 44, .03))); S.wash(m, '#8a7656', .9, wob=5, edge=.6, er=5, var=.9, tint=('#5d5a50',))
    for col, n in (('#b59a6a', 70), ('#5a4a34', 70), ('#7d7f78', 60)): S.wash(S.mask(lambda c: [blob(c, 135+q*230, 161-q*14+r.uniform(-1, 1)*(38-q*18), r.uniform(6, 14), r.uniform(4, 9), r, 6, .3) for q in r.random(n)])*cv2.dilate(m, np.ones((7, 7))), col, .6, wob=1, edge=.8, er=2)
    segs(S, [(134, 160), (110, 158), (82, 162)], [44, 40, 30], '#e0923c', '#7a4418', 4); legs(S, [(112-k*12, 174, 88-k*16, 206, 62-k*14, 214+k*4) for k in range(3)], '#4a2c14', 6); S.wash(S.mask(lambda c: blob(c, 72, 160, 20, 18, r, 8, .05)), '#5a3414', 1.1, wob=1); eye(S, 66, 155, 4); B['october'] = out(S)
cased()
def midge(): S = new(16); segs(S, [(130, 176), (210, 130), (300, 184)], [20, 24, 22, 14], '#8e3a2c', '#4a1c18', 13); S.wash(S.mask(lambda c: blob(c, 120, 178, 15, 12, r, 8, .05)), '#2c1a18', 1.1, wob=1); tails(S, [(300, 184, 318, 170), (300, 184, 322, 190)], '#4a1c18', 3); B['midge'] = out(S)
midge()
# ---- the flies
def hook(S, x0=112, x1=292, y=190, g=44):
    m = S.mask(lambda c: (c.set_line_width(6), c.arc(x0-9, y-2, 8, 0, 7), c.stroke(), c.move_to(x0, y), c.line_to(x1, y), c.curve_to(x1+g*1.05, y, x1+g*1.05, y+g*1.7, x1, y+g*1.72), c.curve_to(x1-g*.5, y+g*1.7, x1-g*.5, y+g*1.35, x1-g*.42, y+g*1.1), c.stroke())); S.wash(m, '#2b2a2c', 1.1, wob=0, edge=.2, er=2)
def fib(S, P, col, n, w=2.4, k=.75, j=8):   # hackle, tail and wing fibres
    def f(c):
        for x0, y0, x1, y1, sp in P:
            for _ in range(n): a = r.normal()*sp; dab(c, x0+r.uniform(-4, 4), y0, x1+a+r.uniform(-j, j), y1+r.uniform(-j, j)+abs(a)*.12, w, .9, r.uniform(-.08, .08))
    S.wash(S.mask(f), col, k, wob=1, edge=.5, er=2, var=.6)
def body(S, x0, x1, w0, w1, col, dk, y=190, rib=None):
    m = S.mask(lambda c: dab(c, x0, y, x1, y, w0, w1, .0)); S.lift(m, 1, wob=1); S.wash(m, col, 1., wob=2, edge=.6, er=4, var=.6); S.wash(np.clip(m-np.roll(m, -int(w0*.3), 0)*.98, 0, 1), dk, .6, wob=1, soft=1.5, alpha=False)
    if rib: S.lift(S.mask(lambda c: [dab(c, x, y-w0*.5, x+9, y+w0*.5, 3.4, 3.4) for x in np.arange(x0+10, x1, 19)])*m, .9, wob=0); S.wash(S.mask(lambda c: [dab(c, x, y-w0*.5, x+9, y+w0*.5, 3.4, 3.4) for x in np.arange(x0+10, x1, 19)])*m, rib, .9, wob=0)
hk = lambda S, x, col, h=70, n=46, y=190: fib(S, [(x, y, x, y-h, 26), (x, y, x, y+h*.86, 26)], col, n, 2.6, .8)
F = {}
S = new(31); fib(S, [(284, 186, 366, 170, 3)], '#8d8f94', 9, j=9); hook(S, 122, 280, 190, 34); body(S, 168, 284, 22, 14, '#8d9150', '#4c4e26'); fib(S, [(160, 184, 150, 74, 15), (166, 184, 178, 78, 15)], '#8d95a0', 60, 3, .5); hk(S, 158, '#7e848c', 62); F['olive'] = out(S)
S = new(32); fib(S, [(290, 186, 386, 160, 3)], '#4b4340', 9, j=9); hook(S); body(S, 168, 292, 28, 17, '#6d4436', '#2c1a18', rib='#c9a25a'); fib(S, [(156, 184, 138, 48, 16), (164, 184, 176, 52, 16)], '#5a5f6c', 70, 3, .6); hk(S, 156, '#4a3a34', 82, 60); F['drake'] = out(S)
S = new(33); hook(S); body(S, 150, 292, 34, 24, '#dd8430', '#8a4416', rib='#b88a3a'); fib(S, [(x, 188, x+22, 138, 7) for x in range(170, 290, 16)], '#8a4e20', 12, 2.4, .8); fib(S, [(166, 172, 354, 118, 7), (166, 176, 350, 140, 6)], '#c49a5a', 80, 3.4, .5, 10); fib(S, [(162, 172, 128, 138, 7)], '#a8763a', 30, 3); hk(S, 154, '#7a4420', 62, 40); F['october'] = out(S)
S = new(34); hook(S, 150, 256, 184, 28); body(S, 160, 258, 24, 18, '#5d6a4a', '#23281c', 184); fib(S, [(x, 184, x+6, 138, 8) for x in range(162, 262, 11)]+[(x, 184, x+6, 226, 8) for x in range(162, 262, 11)], '#9a958c', 13, 2, .6); fib(S, [(x, 184, x+4, 148, 7) for x in range(162, 262, 14)], '#2a2724', 5, 2, .9); F['midge'] = out(S)
S = new(35); fib(S, [(288, 186, 376, 150, 4)], '#9a6a3c', 26, 3, j=9); hook(S); body(S, 176, 292, 40, 26, '#d08a5c', '#7a4428'); S.wash(S.mask(lambda c: [dab(c, 164+sg*7, 176, 164+sg*26, 52, 24, 40, .05*sg) for sg in (-1, 1)]), '#cfc6b8', .55, wob=4, edge=.7, er=4, var=.6); fib(S, [(160, 176, 134, 46, 13), (168, 176, 196, 48, 13)], '#a49a8c', 40, 2.6, .5); hk(S, 162, '#8a4a22', 84, 66); fib(S, [(166, 190, 166, 112, 26), (166, 190, 166, 262, 24)], '#5b5148', 26, 2.4, .8); S.wash(S.mask(lambda c: dab(c, 122, 190, 146, 190, 14, 20)), '#e0641e', 1.2, wob=0); F['wulff'] = out(S)
S = new(36); fib(S, [(284, 188, 344, 180, 3)], '#6b3a1e', 8, 3.4, .9, 7); hook(S, 122, 280, 190, 34); body(S, 190, 286, 28, 12, '#8a4c26', '#3c1e10', rib='#c98a4a'); body(S, 128, 192, 40, 42, '#4f7050', '#1c2c20'); S.wash(S.mask(lambda c: dab(c, 128, 172, 194, 170, 14, 22)), '#6b3a1e', 1., wob=1, edge=.5); fib(S, [(146, 200, 186, 240, 6)], '#6b3a1e', 9, 3, .9); F['ptail'] = out(S)
S = new(37); fib(S, [(292, 188, 366, 158, 2), (292, 192, 366, 216, 2)], '#5b3a1c', 4, 5, .9, 3); hook(S, 98, 296); body(S, 196, 296, 42, 20, '#d6a040', '#7a5220', rib='#5b3a1c'); body(S, 108, 200, 52, 56, '#c08a36', '#5b3a1c'); S.wash(S.mask(lambda c: [dab(c, 120+k*36, 172, 158+k*36, 166, 34, 24) for k in range(2)]), '#5b3a1c', .9, wob=2, edge=.6); fib(S, [(130+k*24, 208, 122+k*42, 262, 4) for k in range(3)], '#6b4a24', 7, 4.4, .9, 4); S.lift(S.mask(lambda c: (c.arc(100, 190, 15, 0, 7), c.fill())), 1, wob=0); S.wash(S.mask(lambda c: (c.arc(100, 190, 15, 0, 7), c.fill())), '#c99a3a', 1., wob=0, edge=.8, er=4); F['stone'] = out(S)
S = new(38); hook(S, 122, 262, 190, 42); segs(S, [(140, 190), (230, 178), (300, 224)], [30, 36, 34, 20], '#86a83e', '#42601f', 9); fib(S, [(148, 200, 160, 236, 8)], '#3a2c1c', 16, 2.6, .9); S.wash(S.mask(lambda c: blob(c, 132, 190, 18, 17, r, 8, .05)), '#2c2018', 1.1, wob=1); F['caddis'] = out(S)
S = new(39); hook(S); body(S, 158, 292, 34, 26, '#ecc65a', '#a87a20', rib='#cfcfd0'); fib(S, [(290, 186, 374, 168, 4)], '#c4281c', 14, 4, .9, 7); fib(S, [(290, 188, 370, 188, 4)], '#d8d2c4', 12, 4, .5, 7); S.wash(S.mask(lambda c: dab(c, 152, 176, 348, 112, 26, 46, -.1)), '#d9d3c6', .5, wob=3, edge=.7, er=4); S.wash(S.mask(lambda c: dab(c, 156, 172, 340, 116, 10, 18, -.1)), '#c4281c', 1., wob=2, edge=.5, er=3); fib(S, [(150, 194, 200, 262, 12)], '#c4281c', 26, 3, .9); fib(S, [(150, 194, 190, 256, 14)], '#ddd6c8', 16, 3, .5); S.wash(S.mask(lambda c: dab(c, 122, 190, 146, 190, 14, 22)), DK, 1.2, wob=0); F['belle'] = out(S)

# ---- wets to swing
S = new(40); hook(S); body(S, 160, 290, 24, 20, '#e07a24', '#8a3f10', rib='#e8c25a'); body(S, 138, 166, 26, 28, '#6b4a2c', '#2f1d10'); fib(S, [(140, 186, 214, 118, 20), (140, 194, 214, 258, 20)], '#8a7050', 34, 2.4, .8, 9); fib(S, [(140, 186, 206, 124, 18), (140, 194, 206, 250, 18)], '#3c2c1c', 12, 2, .8, 9); F['partridge'] = out(S)
S = new(41); hook(S); fib(S, [(290, 188, 342, 176, 4)], '#7a4a26', 10, 3, .9, 5); body(S, 152, 290, 40, 32, '#3f5a44', '#17251c', rib='#8a6a3a'); fib(S, [(148, 196, 196, 254, 12)], '#6b3a1e', 26, 3, .9); S.wash(S.mask(lambda c: dab(c, 146, 174, 350, 122, 22, 42, -.08)), '#5a5c66', .8, wob=3, edge=.7, er=4, var=.6); fib(S, [(152, 172, 346, 124, 5)], '#3a3c46', 26, 2, .5, 8); S.wash(S.mask(lambda c: dab(c, 120, 190, 144, 190, 14, 22)), DK, 1.2, wob=0); F['leadwing'] = out(S)
# ---- streamers to strip
S = new(42); hook(S, 78, 306, 176, 34); body(S, 118, 306, 24, 18, '#d8d6cf', '#8d8f94', 176, rib='#c9c7c0'); fib(S, [(114, 186, 392, 214, 7)], '#e9e2d0', 60, 3.4, .55, 7); fib(S, [(114, 176, 398, 188, 6)], '#211d1c', 46, 3.4, .9, 6); fib(S, [(114, 166, 390, 158, 7)], '#8a5a30', 60, 3.4, .8, 7); fib(S, [(306, 176, 334, 170, 3)], '#c4281c', 8, 4, .9, 4); S.wash(S.mask(lambda c: dab(c, 86, 176, 120, 176, 16, 28)), DK, 1.2, wob=0); F['dace'] = out(S)
S = new(43); hook(S, 78, 306, 176, 34); body(S, 118, 306, 24, 18, '#d8d6cf', '#8d8f94', 176, rib='#c9c7c0'); fib(S, [(114, 188, 390, 206, 7)], '#f0c22e', 60, 3.6, .9, 7); fib(S, [(114, 176, 396, 182, 6)], '#d02a18', 60, 3.6, .9, 6); fib(S, [(114, 166, 388, 156, 7)], '#f0c22e', 70, 3.6, .9, 7); S.wash(S.mask(lambda c: dab(c, 86, 176, 120, 176, 16, 28)), DK, 1.2, wob=0); F['finn'] = out(S)
S = new(44); fib(S, [(250, 180, 398, 172, 14)], '#23261e', 70, 4, .8, 12); fib(S, [(250, 180, 402, 190, 12)], '#3f4a30', 34, 4, .7, 12); hook(S, 78, 262, 184, 38); body(S, 104, 262, 40, 30, '#3d4a2c', '#141a10', 184); fib(S, [(x, 184, x+12, 128, 10) for x in range(112, 262, 13)]+[(x, 184, x+12, 240, 10) for x in range(112, 262, 13)], '#1d1a17', 13, 2.6, .8, 8); S.lift(S.mask(lambda c: (c.arc(92, 184, 14, 0, 7), c.fill())), 1, wob=0); S.wash(S.mask(lambda c: (c.arc(92, 184, 14, 0, 7), c.fill())), '#b98a3a', 1., wob=0, edge=.8, er=4); F['bugger'] = out(S)
# sheet: 4 across, insects then flies
N = [('b_'+k, v) for k, v in B.items()]+[('f_'+k, v) for k, v in F.items()]; at = np.zeros((5*H, 4*W, 4), np.uint8); M = {}
for i, (k, v) in enumerate(N): at[i//4*H:(i//4+1)*H, i % 4*W:(i % 4+1)*W] = v; M[k] = [i % 4, i//4]
cv2.imwrite('img/flies.webp', at, [cv2.IMWRITE_WEBP_QUALITY, 90]); print(json.dumps(M), at.shape)
# ---- the underside of a stone, wet and dark
S = Sheet(760, 1100, 41); m = S.mask(lambda c: blob(c, 550, 385, 500, 330, np.random.default_rng(3), 9, .10)); m = cv2.remap(m, S.gx+S.wx*22, S.gy+S.wy*22, cv2.INTER_LINEAR)
S.wash(m, '#8b8478', .8, wob=0, edge=.7, er=9, gran=.9, var=.9, tint=('#6d6a5a',)); S.wash(m*ss(.45, .62, S.tex2), '#5f5a46', .6, wob=6, edge=.7, er=5); S.wash(m*ss(.55, .62, fbm(760, 1100, 120, 77, 6)), '#6f7440', .45, wob=4, edge=.8, er=4); q = np.hypot((S.gx-520)/500, (S.gy-350)/330); S.wash(m*ss(.55, 1.05, q+(S.tex-.5)*.3), '#22211f', .85, wob=6, edge=.3)
rr = np.random.default_rng(9); S.wash(S.mask(lambda c: [blob(c, rr.uniform(120, 980), rr.uniform(90, 680), rr.uniform(5, 22), rr.uniform(4, 15), rr, 7, .3) for _ in range(110)])*m, '#4a4438', .5, wob=2, edge=.8, er=3); S.lift(m*ss(.70, .78, fbm(760, 1100, 60, 78, 4, ax=2.4))*ss(.9, .3, q), .5, wob=3, rough=.45)
S.save('img/stone.webp', m); 
# ---- fly box: worn tin, cork lined
S = Sheet(800, 1200, 45); rr_ = lambda c, x, y, w, h, R: (c.new_sub_path(), c.arc(x+w-R, y+R, R, -1.5708, 0), c.arc(x+w-R, y+h-R, R, 0, 1.5708), c.arc(x+R, y+h-R, R, 1.5708, 3.1416), c.arc(x+R, y+R, R, 3.1416, 4.7124), c.close_path(), c.fill())
o = S.mask(lambda c: rr_(c, 18, 18, 1164, 764, 46)); i = S.mask(lambda c: rr_(c, 62, 62, 1076, 676, 24)); S.wash(o, '#5c6468', .95, wob=3, edge=.7, er=8, var=.8, tint=('#7a6a4c',)); S.lift((o-i)*ss(.6, .7, S.tex), .45, wob=2, rough=.4); S.lift(i, 1., wob=3); S.wash(i, '#c49a62', .75, wob=3, edge=.7, er=10, gran=.8, var=.8, tint=('#a87c46',))
S.wash(S.mask(lambda c: [blob(c, rr.uniform(70, 1130), rr.uniform(70, 730), rr.uniform(2, 9), rr.uniform(1.5, 5), rr, 6, .3) for _ in range(900)])*i, '#6b4524', .55, wob=1, edge=.4, er=2)
for k in (1, 2):
    for a, b in ((S.mask(lambda c: (dab(c, 62+1076*k/3, 66, 62+1076*k/3, 734, 13, 13), dab(c, 66, 400, 1134, 400, 13, 13))), '#6d7276'),): S.lift(a, .9, wob=2); S.wash(a, b, .8, wob=2, edge=.6, er=3); S.wash(np.clip(np.roll(a, (9, 7), (0, 1))-a, 0, 1), '#3a2412', .6, wob=3, soft=3)
S.wash(i*(1-cv2.GaussianBlur(np.roll(i, (14, 12), (0, 1)), (0, 0), 16)), '#2a180c', .9, wob=0, edge=0); S.save('img/flybox.webp', o)
a = at[..., 3:]/255.; pv = (at[..., :3]*a+np.array([215, 235, 243])*(1-a)).astype(np.uint8); cv2.imwrite('art/z2.jpg', pv[3*H:])
b = cv2.imread('img/flybox.webp', cv2.IMREAD_UNCHANGED); al = b[..., 3:]/255.; cv2.imwrite('art/z3.jpg', (b[..., :3]*al+240*(1-al)).astype(np.uint8))
