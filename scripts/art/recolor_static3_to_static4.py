# Recolors the static3 art to the "Aura blues" used in the review mockup (static4).
# Run after art3.make_all(): python3 recolor_static3_to_static4.py
from PIL import Image
import numpy as np
from matplotlib.colors import rgb_to_hsv, hsv_to_rgb
for n in ['static3-p','static3-w']:
    a=np.asarray(Image.open(n+'.jpg').convert('RGB')).astype(float)/255
    h=rgb_to_hsv(a)
    h[...,0]=(h[...,0]-0.045)%1
    h[...,1]=np.clip(h[...,1]*0.92,0,1)
    h[...,2]=np.clip(h[...,2]*0.88,0,1)
    Image.fromarray((hsv_to_rgb(h)*255).astype('uint8')).save(n.replace('static3','static4')+'.jpg',quality=90)
