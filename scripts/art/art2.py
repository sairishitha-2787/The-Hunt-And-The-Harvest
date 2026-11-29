import numpy as np, math
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G
from art import fbm, feather, sh, sstep, finish, save, mask_from

def feather2(d,px,py,ang,L,wd,curl=0.1,jag=0.0,rng=None,fill=255,rnd=True):
    a=math.radians(ang); dx,dy=math.sin(a),-math.cos(a); nx,ny=-dy,dx
    ts=np.linspace(0,1,30); left=[];right=[]
    for t in ts:
        cx=px+dx*L*t+nx*curl*L*t*t; cy=py+dy*L*t+ny*curl*L*t*t
        hw=wd*math.sqrt(max(0,1-t**4))*(1-.25*t) if rnd else wd*(math.sin(math.pi*min(t*1.04,1))**0.75)
        if jag and rng is not None: hw*=1+jag*(rng.random()-.5)
        left.append((cx+nx*hw,cy+ny*hw)); right.append((cx-nx*hw,cy-ny*hw))
    d.polygon(left+right[::-1],fill=fill)

def capsule(d,p,q,w,ss,cx,cy,s):
    x0,y0=(cx+p[0]*s)*ss,(cy+p[1]*s)*ss; x1,y1=(cx+q[0]*s)*ss,(cy+q[1]*s)*ss; r=w*s*ss/2
    d.line([(x0,y0),(x1,y1)],fill=255,width=int(2*r))
    d.ellipse([x0-r,y0-r,x0+r,y0+r],fill=255); d.ellipse([x1-r,y1-r,x1+r,y1+r],fill=255)

def chaikin(pts,it=3):
    for _ in range(it):
        n=[]
        for i in range(len(pts)):
            a=np.array(pts[i]);b=np.array(pts[(i+1)%len(pts)])
            n+= [tuple(.75*a+.25*b),tuple(.25*a+.75*b)]
        pts=n
    return pts

def wing_arm(d,sx,sy,arm_ang,arm_len,fa0,fa1,n,L0,L1,wd,rows=2,rng=None,jag=0.0,curl=0.08,p=1.0,rnd=False):
    a=math.radians(arm_ang); dx,dy=math.sin(a),-math.cos(a)
    for row in range(rows):
        k=1-row*.40
        for i in range(n):
            t=i/(n-1)
            ox=sx+dx*arm_len*t*(1-row*.08); oy=sy+dy*arm_len*t*(1-row*.08)
            fang=fa0+(fa1-fa0)*t
            L=(L0+(L1-L0)*t**p)*k
            feather2(d,ox,oy,fang,L,wd*k,curl*(1 if fa0<0 else -1),jag,rng,rnd=rnd)

def body_profile(d,ss,cx,cy,s,prof,smooth=14):
    ys=np.arange(prof[0][0],prof[-1][0]+1)
    ws=np.interp(ys,[p[0] for p in prof],[p[1] for p in prof])
    ws=G(ws,smooth)
    L=[((cx-w*s)*ss,(cy+y*s)*ss) for y,w in zip(ys,ws)]
    R=[((cx+w*s)*ss,(cy+y*s)*ss) for y,w in zip(ys,ws)]
    d.polygon(L+R[::-1],fill=255)

def fringe(out,px=6):
    lum=out.max(axis=2)
    out=out.copy()
    out+=sh(lum,px)[...,None]*np.array([.0,.35,.55],np.float32)*.5
    out+=sh(lum,-px)[...,None]*np.array([.05,.12,.5],np.float32)*.5
    return np.clip(out,0,1)

PROF=[(-700,0),(-692,26),(-660,42),(-620,36),(-596,18),(-585,16),(-560,60),(-540,66),(-480,52),(-400,40),(-330,58),(-250,70),(-120,100),(0,150)]

def aura(W,H,cx,cy,s,seed=1):
    rng=np.random.default_rng(seed)
    wy=int(cy)
    col=np.zeros((H,W,3),np.float32)+np.array([.012,.02,.03],np.float32)
    sm=fbm(H,W,420*s,5,seed); sm2=fbm(H,W,260*s,4,seed+3)
    col+=(sm**2.2)[...,None]*np.array([.08,.21,.26],np.float32)
    col+=(sm2**3)[...,None]*np.array([.09,.07,.12],np.float32)
    def fig(d,ss):
        for sgn in ():
            sx,sy=cx+sgn*34*s,cy-500*s
            wing_arm(d,sx*ss,sy*ss,sgn*30,260*s*ss,sgn*10,sgn*82,8,110*s*ss,230*s*ss,16*s*ss,rows=2,rng=rng,jag=.25,curl=.10,p=1.0,rnd=True)
        pass
    def figbody(d,ss):
        body_profile(d,ss,cx,cy,s,PROF)
        # hair
        d.polygon([((cx-40*s)*ss,(cy-690*s)*ss),((cx+40*s)*ss,(cy-690*s)*ss),((cx+52*s)*ss,(cy-470*s)*ss),((cx-52*s)*ss,(cy-470*s)*ss)],fill=255)
    Mw=mask_from(W,H,fig); Mb=mask_from(W,H,figbody)
    M=np.clip(Mb+Mw*0.62,0,1)
    def sleeves(d,ss):
        for sgn in (-1,1):
            pts=[(cx+sgn*66*s,cy-545*s),(cx+sgn*190*s,cy-420*s),(cx+sgn*260*s,cy-170*s),(cx+sgn*215*s,cy-110*s),(cx+sgn*120*s,cy-300*s),(cx+sgn*70*s,cy-470*s)]
            d.polygon([(x*ss,y*ss) for x,y in chaikin(pts,3)],fill=255)
    S=G(mask_from(W,H,sleeves),3*s)*.5
    shape=np.clip(M+S,0,1)
    yy,xx=np.mgrid[0:H,0:W]
    core=G(shape,5*s); g1=G(shape,16*s); g2=G(shape,44*s); g3=G(shape,120*s)
    chest=np.exp(-(((xx-cx)/(150*s))**2+((yy-(cy-420*s))/(320*s))**2))
    L=(core+chest*1.5)[...,None]*np.array([1,1,1],np.float32)
    L+=(g1*.6)[...,None]*np.array([.75,.95,1],np.float32)+(g2*.7)[...,None]*np.array([.4,.8,1],np.float32)+(g3*.9)[...,None]*np.array([.15,.45,.75],np.float32)
    rip=fbm(H,W,60*s,4,seed+9,an=(1,.06)); water=(yy>wy).astype(np.float32); wd=np.clip((yy-wy)/(H-wy+1e-6),0,1)
    col+=(water*(rip**3)*(1-wd*.6))[...,None]*np.array([.18,.42,.52],np.float32)
    refl=np.zeros_like(L)
    for y in range(wy,H):
        yr=int(2*wy-y)
        if yr<0: break
        shf=int(7*math.sin(y*.11)*s+rng.normal(0,2)); refl[y]=np.roll(L[yr],shf,axis=0)*max(0,.55*(1-(y-wy)/(H-wy+1e-6))**1.3)
    refl=G(refl,(3,10,0)); L=L*(~(yy>wy))[...,None]+refl
    ri=Image.new('L',(W,H),0); dd=ImageDraw.Draw(ri)
    dd.ellipse([cx-62*s,cy-745*s,cx+62*s,cy-715*s],outline=255,width=max(2,int(3*s)))
    for k,(rx,ry) in enumerate([(150,26),(230,42),(320,60),(410,78)]):
        dd.ellipse([cx-rx*s,wy+40*s-ry*s,cx+rx*s,wy+40*s+ry*s],outline=int(255*(.9-k*.18)),width=max(1,int(2*s)))
    ring=G(np.asarray(ri,np.float32)/255,1.4*s)
    L+=ring[...,None]*np.array([.4,.8,.9],np.float32)*.7
    out=np.clip(col+L,0,1)
    out=fringe(out,5)
    return finish(out,.045,seed,.02)

def static(W,H,cx,cy,s,seed=2):
    rng=np.random.default_rng(seed)
    col=np.zeros((H,W,3),np.float32)+np.array([.012,.018,.06],np.float32)
    col+=(fbm(H,W,380*s,5,seed)**2.5)[...,None]*np.array([.05,.09,.26],np.float32)
    def fig(d,ss):
        sx,sy=cx-26*s,cy-440*s
        wing_arm(d,sx*ss,sy*ss,-40,215*s*ss,-8,-66,9,140*s*ss,270*s*ss,13*s*ss,rows=3,rng=rng,jag=.4,curl=.12,p=1.0)
        sx2,sy2=cx+26*s,cy-440*s
        wing_arm(d,sx2*ss,sy2*ss,38,170*s*ss,8,58,7,110*s*ss,215*s*ss,12*s*ss,rows=3,rng=rng,jag=.4,curl=.12,p=1.0)
        body_profile(d,ss,cx,cy,s,PROF)
    M=mask_from(W,H,fig)
    tex=0.8+0.2*fbm(H,W,26*s,3,seed+4)
    white=(M*tex)[...,None]*np.array([.96,.97,1.0],np.float32)
    g1=G(M,10*s);g2=G(M,32*s);g3=G(M,95*s)
    halo=(g1*.8)[...,None]*np.array([.55,.7,1],np.float32)+(g2*.9)[...,None]*np.array([.3,.45,1],np.float32)+(g3*.9)[...,None]*np.array([.12,.2,.8],np.float32)
    img=col+white+halo
    fy=int(cy+20*s); floor=np.zeros_like(img)
    seg=img[int(cy-300*s):fy]; mir=G(seg[::-1],(8*s,60*s,0))*np.array([.5,.65,1],np.float32)
    n=min(mir.shape[0],H-fy); fade=np.linspace(.8,0,n)[:,None,None]; floor[fy:fy+n]=mir[:n]*fade
    img=np.clip(img+floor,0,1.2)
    out=img.copy(); y=0
    while y<H:
        hh=int(rng.integers(2,16))
        if rng.random()<.22:
            dx=int(rng.integers(-46,46)); out[y:y+hh]=np.roll(img[y:y+hh],dx,axis=1)
        y+=hh+int(rng.integers(2,26))
    out=np.clip(out,0,1); out=fringe(out,7)
    sl=np.where(np.arange(H)%3==0,.68,1.0).astype(np.float32)[:,None,None]
    return finish(out*sl,.07,seed,.03)

def haze(W,H,cx,cy,s,seed=3):
    rng=np.random.default_rng(seed)
    n=fbm(H,W,300*s,6,seed)*.6+fbm(H,W,130*s,5,seed+2)*.4
    n=(n-n.min())/(n.max()-n.min()); n=np.clip((n-.5)*1.7+.5,0,1)
    yy,xx=np.mgrid[0:H,0:W]
    glow=np.exp(-(((xx-(cx+40*s))/(520*s))**2+((yy-(cy-300*s))/(480*s))**2))
    t=np.clip(n*.5+glow*.75,0,1)
    stops=[(0,(.01,.02,.07)),(.35,(.03,.08,.28)),(.65,(.10,.28,.78)),(1,(.55,.74,1.0))]
    col=np.zeros((H,W,3),np.float32)
    for (a,ca),(b,cb) in zip(stops[:-1],stops[1:]):
        m=((t>=a)&(t<=b)); u=((t-a)/(b-a))[...,None]
        col=np.where(m[...,None],np.array(ca)*(1-u)+np.array(cb)*u,col)
    fy=cy+10*s
    fog=sstep(yy,fy-170*s,fy+70*s)*(0.72+0.28*fbm(H,W,160*s,4,seed+5))
    col=col*(1-fog[...,None]*.9)+fog[...,None]*np.array([.86,.93,1.0],np.float32)
    def wings(d,ss):
        wing_arm(d,(cx+10*s)*ss,(cy-170*s)*ss,-38,520*s*ss,-14,-40,12,320*s*ss,210*s*ss,17*s*ss,rows=3,rng=rng,jag=.1,curl=.06,p=1.0,rnd=True)
    def wing2(d,ss):
        wing_arm(d,(cx+70*s)*ss,(cy-165*s)*ss,22,320*s*ss,10,34,9,330*s*ss,190*s*ss,16*s*ss,rows=2,rng=rng,jag=.08,curl=.05,p=1.0,rnd=True)
    Wl=G(mask_from(W,H,wings),1.0); Wr=G(mask_from(W,H,wing2),1.0)
    def ell(d,ss,c,rx,ry,rot):
        pts=[]
        for k in range(48):
            t=2*math.pi*k/48; x=rx*math.cos(t); y=ry*math.sin(t); r=math.radians(rot)
            pts.append(((cx+(c[0]+x*math.cos(r)-y*math.sin(r))*s)*ss,(cy+(c[1]+x*math.sin(r)+y*math.cos(r))*s)*ss))
        d.polygon(pts,fill=255)
    def body(d,ss):
        ell(d,ss,(195,-34),78,46,0)       # hips
        ell(d,ss,(80,-24),125,28,-2)      # thigh
        ell(d,ss,(-105,-8),105,17,0)      # shin
        ell(d,ss,(150,-120),40,102,14)    # torso
        ell(d,ss,(112,-232),37,40,0)      # head bowed
        ell(d,ss,(150,-196),30,62,10)     # hair
        ell(d,ss,(118,-70),15,74,-4)      # arm to floor
    Bm=np.zeros((H,W),np.float32)
    rimL=np.clip(Wl-G(Wl,3.5*s),0,1); rimL/=rimL.max()+1e-6
    rimR=np.clip(Wr-G(Wr,3*s),0,1); rimR/=rimR.max()+1e-6
    rimB=np.clip(Bm-G(Bm,3*s),0,1)*(xx<cx+130*s); rimB/=rimB.max()+1e-6
    col=col*(1-Wl[...,None]*.8)
    veil=0.35+0.45*fbm(H,W,40*s,3,seed+8)
    col=col*(1-Wr[...,None]*.25)+(Wr*veil)[...,None]*np.array([.75,.88,1],np.float32)*.8
    col=col*(1-Bm[...,None]*.97)
    rim=np.maximum(np.maximum(rimL,rimR*.8),rimB*.6)
    lg=G(rim,5*s)*1.4+G(rim,18*s)+G(rim,52*s)*.8
    col=np.clip(col+lg[...,None]*np.array([.62,.82,1],np.float32)+rim[...,None],0,1)
    ring=Image.new('L',(W,H),0); dr=ImageDraw.Draw(ring)
    dr.ellipse([cx-70*s,cy-420*s-16*s,cx+70*s,cy-420*s+16*s],outline=255,width=max(2,int(3*s)))
    rg=np.asarray(ring,np.float32)/255; rl=G(rg,3*s)*1.6+G(rg,14*s)*1.2
    col=np.clip(col+rl[...,None]*np.array([.7,.85,1],np.float32)+rg[...,None],0,1)
    leak=np.exp(-((W-xx)/(110*s))**2)*(0.35+0.65*fbm(H,W,300*s,3,seed+11))
    col=np.clip(col+leak[...,None]*np.array([.55,.7,.95],np.float32)*.5,0,1)
    out=finish(col,.06,seed,.01)
    dust=(rng.random((H,W))>0.99998).astype(np.float32); dust=G(dust,1.1)*14
    return np.clip(out+dust[...,None]*np.array([.7,.8,1],np.float32),0,1)

def make_all():
    PW,PH=900,1250
    save(aura(PW,PH,PW//2,int(PH*.70),1.0),'aura-p.jpg',78)
    save(static(PW,PH,PW//2,int(PH*.68),1.0),'static-p.jpg',78)
    save(haze(PW,PH,int(PW*.5),int(PH*.78),1.0),'haze-p.jpg',78)
    WW,WH=2000,1250
    save(aura(WW,WH,int(WW*.68),int(WH*.70),1.0),'aura-w.jpg',78)
    save(static(WW,WH,int(WW*.68),int(WH*.68),1.0),'static-w.jpg',78)
    save(haze(WW,WH,int(WW*.66),int(WH*.78),1.0),'haze-w.jpg',78)
if __name__=='__main__':
    make_all(); raise SystemExit
    PW,PH=900,1250
    save(aura(PW,PH,PW//2,int(PH*.70),1.0),'aura-p.jpg')
    save(static(PW,PH,PW//2,int(PH*.68),1.0),'static-p.jpg')
    save(haze(PW,PH,int(PW*.5),int(PH*.78),1.0),'haze-p.jpg')
    print('ok')
