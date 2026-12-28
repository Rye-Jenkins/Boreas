from wc import *
h=w=900; S=Sheet(h,w,61); c0=450; r=np.random.default_rng(3)
d=np.hypot(S.gx-c0,S.gy-c0); ang=np.arctan2(S.gy-c0,S.gx-c0); disc=lambda R,a=1.2: np.clip((R-d)/a,0,1)
li=.5+.5*np.cos(ang+2.35)       # light from upper left
S.wash(disc(425)-disc(372),'#6f6a66',.9,wob=3,edge=.7,er=7,var=.6,tint=('#4c5258',)); S.wash((disc(425)-disc(372))*(1-li),'#23242a',.8,wob=3,edge=.2,er=6)
S.wash(disc(372),'#4a4541',.85,wob=3,edge=.7,er=8,gran=.5,var=.7,tint=('#5d4a3a',)); S.wash(disc(372)*ss(.35,1,1-li),'#1f1e22',.7,wob=6,edge=.3,soft=10)
S.lift((disc(420)-disc(408))*ss(.6,.95,li),.8,wob=3,rough=.4)
def ring(R,n,a,b,ph=0):
    return S.mask(lambda c:[(c.save(),c.translate(c0+math.cos(i/n*2*math.pi+ph)*R,c0+math.sin(i/n*2*math.pi+ph)*R),c.arc(0,0,a if i%2 else b,0,7),c.fill(),c.restore()) for i in range(n)])
H=ring(292,18,27,21); S.lift(H,.95,wob=3); S.wash(H,'#d2b25e',.75,wob=3,edge=.7,er=5,var=.8); S.wash(np.clip(H-np.roll(H,(7,7),(0,1)),0,1),'#3a2a18',.9,wob=3,edge=0)
H=ring(196,10,30,30,.3); S.lift(H,.95,wob=3); S.wash(H,'#d2b25e',.75,wob=3,edge=.7,er=5,var=.8); S.wash(np.clip(H-np.roll(H,(8,8),(0,1)),0,1),'#3a2a18',.9,wob=3,edge=0)
S.lift((disc(372)-disc(362)),.45,wob=3,rough=.45)
S.lift(disc(112),1,wob=3); S.wash(disc(112),'#b99552',.9,wob=3,edge=.7,er=6,var=.7,tint=('#8d6a36',)); S.wash(disc(112)*ss(.4,1,1-li),'#5a3d1e',.7,wob=5,soft=6)
S.lift(disc(30),1,wob=2); S.wash(disc(30),'#6f665c',.9,wob=2); S.wash(S.mask(lambda c:dab(c,430,436,470,464,7,7)),'#1c1a1a',1,wob=1)
# handle: a crank with an ebony knob
S.lift(S.mask(lambda c:dab(c,450,520,450,770,40,30)),.95,wob=3); S.wash(S.mask(lambda c:dab(c,450,520,450,770,40,30)),'#a9a29a',.6,wob=3,edge=.8,er=5); S.wash(S.mask(lambda c:dab(c,463,530,460,765,12,8)),'#4a4644',.7,wob=2)
k=lambda R,ox=0,oy=0: S.mask(lambda c:(c.arc(450+ox,760+oy,R,0,7),c.fill()))
S.wash(k(66,10,14)*disc(425),'#15151a',.6,wob=3,soft=8); S.lift(k(60),1,wob=2); S.wash(k(60),'#33251f',1.1,wob=2,edge=.6,er=6,tint=('#5a3524',)); S.wash(k(52,9,10)*k(60),'#120f10',.7,wob=3,soft=4); S.lift(k(13,-22,-24),.85,wob=3,soft=2)
A=np.maximum(disc(425),k(60)); A=cv2.remap(A,S.gx+S.wx*6,S.gy+S.wy*6,cv2.INTER_LINEAR); S.save('./img/reel.webp',A)
im=S.rgbimg(); cv2.imwrite('art/reel.png',cv2.cvtColor(((im*A[...,None]+rgb('#f6f0e2')*(1-A[...,None]))*255).astype(np.uint8),cv2.COLOR_RGB2BGR))
