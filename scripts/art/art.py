import numpy as np, math
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G

def fbm(h,w,base,oct=5,seed=0,an=(1,1)):
    r=np.random.default_rng(seed); out=np.zeros((h,w),np.float32); amp=1; tot=0
    for o in range(oct):
        sh=max(2,int(h/base*an[0]*2**o)); sw=max(2,int(w/base*an[1]*2**o))
        n=r.random((sh,sw)).astype(np.float32)
        im=Image.fromarray((n*255).astype(np.uint8)).resize((w,h),Image.BICUBIC)
        out+=np.asarray(im,np.float32)/255*amp; tot+=amp; amp*=.5
    o=out/tot; return (o-o.min())/(o.max()-o.min()+1e-6)

def feather(d,px,py,ang,L,wd,curl=0.12,jag=0.0,rng=None,fill=255):
    a=math.radians(ang); dx,dy=math.sin(a),-math.cos(a); nx,ny=-dy,dx
    ts=np.linspace(0,1,28); left=[];right=[]
    for t in ts:
        cx=px+dx*L*t+nx*curl*L*t*t; cy=py+dy*L*t+ny*curl*L*t*t
        hw=wd*(math.sin(math.pi*min(t*1.04,1))**0.75)*(1-0.25*t)
        if jag and rng is not None: hw*=1+jag*(rng.random()-.5)
        left.append((cx+nx*hw,cy+ny*hw)); right.append((cx-nx*hw,cy-ny*hw))
    d.polygon(left+right[::-1],fill=fill)

def wing(d,px,py,a0,a1,n,L0,L1,wd,curl,jag=0,rng=None,layers=2):
    for lay in range(layers):
        k=1-lay*0.38
        for i in range(n):
            t=i/(n-1); ang=a0+(a1-a0)*t; L=(L0+(L1-L0)*math.sin(math.pi*t))*k
            feather(d,px,py,ang,L,wd*k,curl*(1 if a0<0 else -1),jag,rng)

def sh(a,dx,dy=0):
    return np.roll(np.roll(a,dx,axis=1),dy,axis=0)
def sstep(x,a,b):
    t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def finish(col,grain,seed,bands=.02):
    r=np.random.default_rng(seed); H,W,_=col.shape
    g=r.normal(0,grain,(H,W,1)).astype(np.float32)
    rowj=r.normal(0,bands,(H,1,1)).astype(np.float32)
    col=col+g+rowj
    yy,xx=np.mgrid[0:H,0:W]; v=((xx/W-.5)**2*1.1+(yy/H-.5)**2*.9)
    col*= (1-.55*v)[...,None]
    return np.clip(col,0,1)
def save(col,path,q=80):
    Image.fromarray((np.clip(col,0,1)*255).astype(np.uint8)).save(path,quality=q,optimize=True)

def mask_from(W,H,fn,ss=2):
    im=Image.new('L',(W*ss,H*ss),0); d=ImageDraw.Draw(im); fn(d,ss)
    return np.asarray(im.resize((W,H),Image.LANCZOS),np.float32)/255

# ---------------- 1: AURA (water angel) ----------------
def aura(W,H,cx,cy,s,seed=1):
    rng=np.random.default_rng(seed)
    wy=int(cy+0.0*s)  # waterline = hem
    base=np.array([.012,.02,.03],np.float32)
    sm=fbm(H,W,420*s,5,seed); sm2=fbm(H,W,260*s,4,seed+3)
    col=np.zeros((H,W,3),np.float32)+base
    col+=(sm**2.4)[...,None]*np.array([.07,.19,.24],np.float32)
    col+=(sm2**3)[...,None]*np.array([.10,.06,.13],np.float32)
    def fig(d,ss):
        P=lambda x,y:(x*ss,y*ss)
        # wings
        for sgn in (-1,1):
            px,py=cx+sgn*30*s,cy-470*s
            for lay in range(2):
                k=1-lay*.35
                for i in range(9):
                    t=i/8; ang=sgn*(100-(100-38)*t)
                    L=(300+110*math.sin(math.pi*t))*s*k*1.0
                    feather(d,px*ss,py*ss,ang,L*ss,34*s*ss*k,0.10*sgn*-1,0.25,rng)
        # head
        d.ellipse([ (cx-46*s)*ss,(cy-650*s)*ss,(cx+46*s)*ss,(cy-540*s)*ss ],fill=255)
        # body/gown
        d.polygon([P(cx-60*s,cy-540*s),P(cx+60*s,cy-540*s),P(cx+95*s,cy-420*s),P(cx+62*s,cy-300*s),P(cx+110*s,cy),P(cx-110*s,cy),P(cx-62*s,cy-300*s),P(cx-95*s,cy-420*s)],fill=255)
    M=mask_from(W,H,fig)
    # sheer sleeves
    def sleeves(d,ss):
        for sgn in (-1,1):
            d.polygon([((cx+sgn*85*s)*ss,(cy-440*s)*ss),((cx+sgn*210*s)*ss,(cy-300*s)*ss),((cx+sgn*250*s)*ss,(cy-120*s)*ss),((cx+sgn*150*s)*ss,(cy-150*s)*ss),((cx+sgn*100*s)*ss,(cy-330*s)*ss)],fill=255)
    S=mask_from(W,H,sleeves)*.45
    shape=np.clip(M+S,0,1)
    # light
    core=G(shape,4*s); g1=G(shape,14*s); g2=G(shape,40*s); g3=G(shape,110*s)
    yy,xx=np.mgrid[0:H,0:W]
    chest=np.exp(-(((xx-cx)/(150*s))**2+((yy-(cy-420*s))/(330*s))**2))
    L=np.zeros_like(col)
    L+= (core*1.0+chest*1.6)[...,None]*np.array([1,1,1],np.float32)
    L+= (g1*0.9)[...,None]*np.array([.75,.95,1],np.float32)
    L+= (g2*0.8)[...,None]*np.array([.4,.8,1],np.float32)
    L+= (g3*0.9)[...,None]*np.array([.15,.45,.75],np.float32)
    L+= (shape*0.35)[...,None]
    # water: ripples and reflection
    rip=fbm(H,W,60*s,4,seed+9,an=(1,.06))
    water=(yy>wy).astype(np.float32)
    wd=np.clip((yy-wy)/(H-wy+1e-6),0,1)
    col+=(water*(rip**3)*(1-wd*.6))[...,None]*np.array([.20,.45,.55],np.float32)*.9
    refl=np.zeros_like(L)
    for y in range(wy,H):
        yr=int(2*wy-y)
        if yr<0: break
        shift=int(7*math.sin(y*.11+rng.random()*.3)*s+rng.normal(0,2))
        refl[y]=np.roll(L[yr],shift,axis=0)*max(0,.55*(1-(y-wy)/(H-wy+1e-6))**1.3)
    refl=G(refl,(3,10,0))
    L=L*(~(yy>wy))[...,None]+refl
    # rings
    ring=np.zeros((H,W),np.float32)
    ri=Image.new('L',(W,H),0); d=ImageDraw.Draw(ri)
    for k,(rx,ry) in enumerate([(150,26),(230,42),(320,60),(410,78)]):
        d.ellipse([cx-rx*s,wy+40*s-ry*s,cx+rx*s,wy+40*s+ry*s],outline=int(255*(.9-k*.18)),width=max(1,int(2*s)))
    ring=G(np.asarray(ri,np.float32)/255,1.4*s)
    L+=ring[...,None]*np.array([.4,.8,.9],np.float32)*.8
    out=col+L
    out=np.clip(out,0,None); out=out/(1+0.0*out)
    out=np.clip(out,0,1)
    # chromatic fringe
    out[...,0]=sh(out[...,0],-3); out[...,2]=sh(out[...,2],3)
    return finish(out,.045,seed,.02)

# ---------------- 2: STATIC HALO (VHS) ----------------
def static(W,H,cx,cy,s,seed=2):
    rng=np.random.default_rng(seed)
    col=np.zeros((H,W,3),np.float32)+np.array([.012,.018,.06],np.float32)
    col+=(fbm(H,W,380*s,5,seed)**2.5)[...,None]*np.array([.05,.09,.26],np.float32)
    def fig(d,ss):
        for sgn,(a0,a1,L0,L1,wd,n) in ((-1,(-84,-14,460,340,48,10)),(1,(18,78,330,250,40,8))):
            px,py=cx+sgn*20*s,cy-300*s
            wing(d,px*ss,py*ss,sgn*abs(a0) if sgn<0 else a0,sgn*abs(a1) if sgn<0 else a1,n,L0*s*ss,L1*s*ss,wd*s*ss,0.18,0.55,rng,layers=3)
        d.ellipse([(cx-34*s)*ss,(cy-470*s)*ss,(cx+34*s)*ss,(cy-390*s)*ss],fill=255)
        d.polygon([((cx-70*s)*ss,(cy-400*s)*ss),((cx+70*s)*ss,(cy-400*s)*ss),((cx+55*s)*ss,(cy-150*s)*ss),((cx+90*s)*ss,cy*ss),((cx-90*s)*ss,cy*ss),((cx-55*s)*ss,(cy-150*s)*ss)],fill=255)
    M=mask_from(W,H,fig)
    tex=0.82+0.18*fbm(H,W,26*s,3,seed+4)
    white=(M*tex)[...,None]*np.array([.96,.97,1.0],np.float32)
    g1=G(M,10*s);g2=G(M,32*s);g3=G(M,95*s)
    halo=(g1*.8)[...,None]*np.array([.55,.7,1],np.float32)+(g2*.9)[...,None]*np.array([.3,.45,1],np.float32)+(g3*.9)[...,None]*np.array([.12,.2,.8],np.float32)
    img=col+white+halo
    # floor smear: horizontal motion blur of lower part, tinted
    fy=int(cy+20*s); floor=np.zeros_like(img)
    seg=img[int(cy-260*s):fy]; mir=seg[::-1]
    mir=G(mir,(8*s,60*s,0))*np.array([.5,.65,1],np.float32)
    n=min(mir.shape[0],H-fy); 
    fade=np.linspace(.8,0,n)[:,None,None]
    floor[fy:fy+n]=mir[:n]*fade
    img=img+floor
    img=np.clip(img,0,1.2)
    # tear bands
    out=img.copy(); y=0
    while y<H:
        hh=int(rng.integers(2,16)); 
        if rng.random()<.22:
            dx=int(rng.integers(-46,46)); out[y:y+hh]=np.roll(img[y:y+hh],dx,axis=1)
        y+=hh+int(rng.integers(2,26))
    out=np.clip(out,0,1)
    out[...,0]=sh(out[...,0],-7); out[...,2]=sh(out[...,2],7)
    rows=np.arange(H); sl=np.where(rows%3==0,.68,1.0).astype(np.float32)[:,None,None]
    out*=sl
    return finish(out,.07,seed,.03)

# ---------------- 3: HAZE + RIM LIGHT (cyanotype) ----------------
def haze(W,H,cx,cy,s,seed=3):
    rng=np.random.default_rng(seed)
    n=fbm(H,W,520*s,5,seed)*.75+fbm(H,W,210*s,4,seed+2)*.25
    n=(n-n.min())/(n.max()-n.min())
    yy,xx=np.mgrid[0:H,0:W]
    glow=np.exp(-(((xx-(cx+60*s))/(560*s))**2+((yy-(cy-330*s))/(520*s))**2))
    t=np.clip(n*.55+glow*.75,0,1)
    stops=[(0,(.01,.02,.07)),(.35,(.03,.08,.28)),(.65,(.10,.28,.78)),(1,(.55,.74,1.0))]
    col=np.zeros((H,W,3),np.float32)
    for (a,ca),(b,cb) in zip(stops[:-1],stops[1:]):
        m=((t>=a)&(t<=b)); u=((t-a)/(b-a))[...,None]
        col=np.where(m[...,None],np.array(ca)*(1-u)+np.array(cb)*u,col)
    # fog floor
    fy=cy+10*s
    fog=sstep(yy,fy-180*s,fy+60*s)*(0.75+0.25*fbm(H,W,180*s,4,seed+5))
    col=col*(1-fog[...,None]*.9)+fog[...,None]*np.array([.86,.93,1.0],np.float32)
    # wings
    def wings(d,ss):
        px,py=cx+30*s,cy-190*s
        wing(d,px*ss,py*ss,-74,-24,9,610*s*ss,470*s*ss,52*s*ss,0.10,0.18,rng,layers=1)
    def wing2(d,ss):
        px,py=cx+80*s,cy-170*s
        wing(d,px*ss,py*ss,6,36,7,380*s*ss,300*s*ss,46*s*ss,0.12,0.12,rng,layers=1)
    Wl=mask_from(W,H,wings); Wr=mask_from(W,H,wing2)
    def body(d,ss):
        P=lambda x,y:((cx+x*s)*ss,(cy+y*s)*ss)
        d.polygon([P(-230,0),P(-170,-40),P(-90,-70),P(-20,-140),P(40,-185),P(95,-200),P(150,-170),P(160,-110),P(150,-60),P(210,-40),P(300,-30),P(330,0),P(210,20),P(-60,20)],fill=255)
        d.ellipse([(cx+90*s)*ss,(cy-285*s)*ss,(cx+190*s)*ss,(cy-185*s)*ss],fill=255)
    Bm=mask_from(W,H,body)
    # left wing: dark interior, bright rim
    rimL=np.clip(Wl-G(Wl,3.5*s)*1.0,0,1); rimL=rimL/(rimL.max()+1e-6)
    rimR=np.clip(Wr-G(Wr,3*s),0,1); rimR=rimR/(rimR.max()+1e-6)
    rimB=np.clip(Bm-G(Bm,3*s),0,1)*(xx<cx+120*s)
    rimB=rimB/(rimB.max()+1e-6)
    col=col*(1-Wl[...,None]*.78)
    veil=0.35+0.4*fbm(H,W,40*s,3,seed+8)
    col=col*(1-Wr[...,None]*.25)+ (Wr*veil)[...,None]*np.array([.75,.88,1],np.float32)*.8
    col=col*(1-Bm[...,None]*.97)
    rim=np.maximum(np.maximum(rimL,rimR*.8),rimB*.6)
    lg=G(rim,5*s)*1.4+G(rim,18*s)*1.0+G(rim,52*s)*.8
    col=col+lg[...,None]*np.array([.62,.82,1],np.float32)+ (rim*1.0)[...,None]
    col=np.clip(col,0,1)
    # light leak on right edge
    leak=np.exp(-((W-xx)/(110*s))**2)*(0.35+0.65*fbm(H,W,300*s,3,seed+11))
    col=np.clip(col+leak[...,None]*np.array([.55,.7,.95],np.float32)*.55,0,1)
    out=finish(col,.06,seed,.01)
    # dust specks
    dust=(rng.random((H,W))>0.9993).astype(np.float32); dust=G(dust,.8)*9
    return np.clip(out+dust[...,None]*np.array([.7,.8,1],np.float32),0,1)

if __name__=='__main__':
    import sys
    PW,PH=900,1250
    save(aura(PW,PH,PW//2,int(PH*.70),1.0),'aura-p.jpg')
    save(static(PW,PH,PW//2,int(PH*.68),1.0),'static-p.jpg')
    save(haze(PW,PH,int(PW*.5),int(PH*.78),1.0),'haze-p.jpg')
    print('ok')
