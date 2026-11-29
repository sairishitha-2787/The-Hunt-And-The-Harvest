import numpy as np, math
from PIL import Image, ImageDraw
from scipy.ndimage import gaussian_filter as G
from art import fbm, sh, sstep, finish, save
from art2 import fringe

def ring_mask(W,H,cx,cy,rx,ry,w,rot=0):
    im=Image.new('L',(W*2,H*2),0); d=ImageDraw.Draw(im)
    pts=[]
    for k in range(240):
        t=2*math.pi*k/240; x=rx*math.cos(t); y=ry*math.sin(t); r=math.radians(rot)
        pts.append(((cx+x*math.cos(r)-y*math.sin(r))*2,(cy+x*math.sin(r)+y*math.cos(r))*2))
    d.line(pts+[pts[0]],fill=255,width=max(2,int(w*2)),joint='curve')
    return np.asarray(im.resize((W,H),Image.LANCZOS),np.float32)/255
def star_mask(W,H,cx,cy,R,w,rot=0):
    im=Image.new('L',(W*2,H*2),0); d=ImageDraw.Draw(im)
    pts=[]
    for k in range(5):
        a=math.radians(rot-90+k*144); pts.append(((cx+R*math.cos(a))*2,(cy+R*math.sin(a))*2))
    d.line(pts+[pts[0]],fill=255,width=max(2,int(w*2)),joint='curve')
    return np.asarray(im.resize((W,H),Image.LANCZOS),np.float32)/255
def glow(m,tint,ws=((4,1.4),(16,1.0),(50,.8))):
    out=np.zeros(m.shape+(3,),np.float32)
    for sg,wt in ws: out+=(G(m,sg)*wt)[...,None]*np.array(tint,np.float32)
    return out

def aura3(W,H,cx,cy,s,seed=1):
    rng=np.random.default_rng(seed); wy=int(cy)
    col=np.zeros((H,W,3),np.float32)+np.array([.012,.02,.03],np.float32)
    col+=(fbm(H,W,420*s,5,seed)**2.2)[...,None]*np.array([.08,.21,.26],np.float32)
    col+=(fbm(H,W,260*s,4,seed+3)**3)[...,None]*np.array([.09,.07,.12],np.float32)
    yy,xx=np.mgrid[0:H,0:W]
    hy=cy-430*s
    rm=ring_mask(W,H,cx,hy,200*s,40*s,3*s,-4)
    L=glow(rm,(.85,.97,1),((3,1.6),(14,1.1),(46,1.0),(120,.9)))+rm[...,None]
    shaft=np.exp(-((xx-cx)/(70*s))**2)*np.clip((yy-hy)/(wy-hy),0,1)*(yy<wy)*.22
    L+=shaft[...,None]*np.array([.4,.8,1],np.float32)
    L+=(np.exp(-(((xx-cx)/(260*s))**2+((yy-hy)/(120*s))**2))*.35)[...,None]*np.array([.4,.8,1],np.float32)
    rip=fbm(H,W,60*s,4,seed+9,an=(1,.06)); water=(yy>wy).astype(np.float32); wd=np.clip((yy-wy)/(H-wy+1e-6),0,1)
    col+=(water*(rip**3)*(1-wd*.6))[...,None]*np.array([.18,.42,.52],np.float32)
    refl=np.zeros_like(L)
    for y in range(wy,H):
        yr=int(2*wy-y)
        if yr<0: break
        shf=int(8*math.sin(y*.11)*s+rng.normal(0,2)); refl[y]=np.roll(L[yr],shf,axis=0)*max(0,.6*(1-(y-wy)/(H-wy+1e-6))**1.2)
    refl=G(refl,(3,10,0)); L=L*(~(yy>wy))[...,None]+refl
    ri=Image.new('L',(W,H),0); dd=ImageDraw.Draw(ri)
    for k,(rx,ry) in enumerate([(120,20),(200,34),(290,52),(390,72),(500,94)]):
        dd.ellipse([cx-rx*s,wy+46*s-ry*s,cx+rx*s,wy+46*s+ry*s],outline=int(255*(.9-k*.14)),width=max(1,int(2*s)))
    L+=G(np.asarray(ri,np.float32)/255,1.3*s)[...,None]*np.array([.4,.8,.9],np.float32)*.75
    out=fringe(np.clip(col+L,0,1),5)
    return finish(out,.05,seed,.025)

def static3(W,H,cx,cy,s,seed=2):
    rng=np.random.default_rng(seed)
    col=np.zeros((H,W,3),np.float32)+np.array([.012,.018,.06],np.float32)
    col+=(fbm(H,W,380*s,5,seed)**2.5)[...,None]*np.array([.05,.09,.26],np.float32)
    yy,xx=np.mgrid[0:H,0:W]; sy=cy-360*s
    r2=((xx-cx)**2+(yy-sy)**2)
    core=np.exp(-r2/(34*s)**2)*2.2
    hs=np.exp(-(((xx-cx)/(300*s))**2+((yy-sy)/(5*s))**2))*1.2
    vs=np.exp(-(((xx-cx)/(5*s))**2+((yy-sy)/(300*s))**2))*1.2
    dg=(np.exp(-(((xx-cx)+(yy-sy))/(520*s))**2*0+0)*0)
    d1=np.exp(-((((xx-cx)-(yy-sy))/(1.414*5*s))**2+(((xx-cx)+(yy-sy))/(1.414*130*s))**2))*.5
    d2=np.exp(-((((xx-cx)+(yy-sy))/(1.414*5*s))**2+(((xx-cx)-(yy-sy))/(1.414*130*s))**2))*.5
    halo=np.exp(-r2/(170*s)**2)*.9
    L=(core+hs+vs+d1+d2)[...,None]*np.array([.96,.98,1],np.float32)+halo[...,None]*np.array([.2,.4,1],np.float32)
    col2=col+L
    fy=int(cy+10*s); floor=np.zeros_like(col2)
    seg=col2[int(sy-120*s):fy]; mir=G(seg[::-1],(8*s,40*s,0))*np.array([.5,.65,1],np.float32)
    n=min(mir.shape[0],H-fy); floor[fy:fy+n]=mir[:n]*np.linspace(.8,0,n)[:,None,None]
    img=np.clip(col2+floor,0,1.2); out=img.copy(); y=0
    while y<H:
        hh=int(rng.integers(2,16))
        if rng.random()<.22:
            dx=int(rng.integers(-60,60)); out[y:y+hh]=np.roll(img[y:y+hh],dx,axis=1)
        y+=hh+int(rng.integers(2,26))
    out=fringe(np.clip(out,0,1),7)
    sl=np.where(np.arange(H)%3==0,.68,1.0).astype(np.float32)[:,None,None]
    return finish(out*sl,.07,seed,.03)

def haze3(W,H,cx,cy,s,seed=3):
    rng=np.random.default_rng(seed)
    n=fbm(H,W,300*s,6,seed)*.6+fbm(H,W,130*s,5,seed+2)*.4
    n=(n-n.min())/(n.max()-n.min()); n=np.clip((n-.5)*1.7+.5,0,1)
    yy,xx=np.mgrid[0:H,0:W]
    glw=np.exp(-(((xx-(cx+40*s))/(520*s))**2+((yy-(cy-300*s))/(480*s))**2))
    t=np.clip(n*.5+glw*.75,0,1)
    stops=[(0,(.01,.02,.07)),(.35,(.03,.08,.28)),(.65,(.10,.28,.78)),(1,(.55,.74,1.0))]
    col=np.zeros((H,W,3),np.float32)
    for (a,ca),(b,cb) in zip(stops[:-1],stops[1:]):
        m=((t>=a)&(t<=b)); u=((t-a)/(b-a))[...,None]
        col=np.where(m[...,None],np.array(ca)*(1-u)+np.array(cb)*u,col)
    fy=cy+10*s
    fog=sstep(yy,fy-170*s,fy+70*s)*(0.72+0.28*fbm(H,W,160*s,4,seed+5))
    col=col*(1-fog[...,None]*.9)+fog[...,None]*np.array([.86,.93,1.0],np.float32)
    rm=ring_mask(W,H,cx,cy-470*s,150*s,32*s,3*s,-6)
    sm=star_mask(W,H,cx+90*s,cy-250*s,95*s,2.2*s,8)
    for m,k in ((rm,1),(sm,.9)):
        col=np.clip(col+glow(m,(.7,.85,1),((3,1.6),(12,1.0),(40,.7)))*k+m[...,None]*k,0,1)
    leak=np.exp(-((W-xx)/(110*s))**2)*(0.35+0.65*fbm(H,W,300*s,3,seed+11))
    col=np.clip(col+leak[...,None]*np.array([.55,.7,.95],np.float32)*.5,0,1)
    out=finish(col,.06,seed,.01)
    dust=(rng.random((H,W))>0.99998).astype(np.float32); dust=G(dust,1.1)*14
    return np.clip(out+dust[...,None]*np.array([.7,.8,1],np.float32),0,1)

def make_all():
    PW,PH=900,1250; WW,WH=2000,1250
    save(aura3(PW,PH,PW//2,int(PH*.72),1.0),'aura3-p.jpg',78)
    save(static3(PW,PH,PW//2,int(PH*.68),1.0),'static3-p.jpg',78)
    save(haze3(PW,PH,PW//2,int(PH*.78),1.0),'haze3-p.jpg',78)
    save(aura3(WW,WH,int(WW*.68),int(WH*.72),1.0),'aura3-w.jpg',78)
    save(static3(WW,WH,int(WW*.68),int(WH*.68),1.0),'static3-w.jpg',78)
    save(haze3(WW,WH,int(WW*.66),int(WH*.78),1.0),'haze3-w.jpg',78)
if __name__=='__main__':
    make_all(); print('ok')
