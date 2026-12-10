"""Generate the original spherical star and dust backdrop for Pulse Gates."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

rng = np.random.default_rng(1601)
w, h = 1600, 800
lat = np.linspace(np.pi/2, -np.pi/2, h, dtype=np.float32)[:, None]
lon = np.linspace(-np.pi, np.pi, w, endpoint=False, dtype=np.float32)[None, :]
x = np.cos(lat)*np.cos(lon)
y = np.sin(lat)+np.zeros_like(x)
z = np.cos(lat)*np.sin(lon)
grid = rng.random((48,48,48), dtype=np.float32)


def cloud(f, offset=0):
    axes=[component*f+17+offset for component in (x,y,z)]
    j=[np.floor(a).astype(np.int32) for a in axes]
    s=[(a-i).astype(np.float32) for a,i in zip(axes,j)]
    s=[t*t*(3-2*t) for t in s]
    noise=np.zeros_like(x)
    for u in (0,1):
        for v in (0,1):
            for t in (0,1):
                value=grid[(j[0]+u)%48,(j[1]+v)%48,(j[2]+t)%48]
                noise+=value*(s[0] if u else 1-s[0])*(s[1] if v else 1-s[1])*(s[2] if t else 1-s[2])
    return noise


large=cloud(4)
filament=sum(weight*cloud(scale, i*3.2) for i,(weight,scale) in enumerate([(0.48,8),(.27,17),(.14,38),(.075,89),(.035,210)]))
axis=.81*y+.46*x-.31*z+(large-.50)*.34
band=np.exp(-(axis/.24)**2)
wisps=band*np.maximum(0,(filament-.25)*1.65)**1.35
dust=np.exp(-((axis+(filament-.5)*.23)/.054)**2)*(.40+large*.32)
halo=wisps*(1-dust)
image=np.zeros((h,w,3),dtype=np.float32)+[4,6,15]
image+=halo[:,:,None]*np.array([56,61,96])
image+=np.maximum(0,large-.41)[:,:,None]*halo[:,:,None]*np.array([156,54,20])
image+=np.maximum(0,.52-large)[:,:,None]*halo[:,:,None]*np.array([0,82,133])
photo=Image.fromarray(np.clip(image,0,255).astype('uint8'))
points=ImageDraw.Draw(photo)
for i in range(13800):
    px=int(rng.integers(w))
    py=int(rng.integers(h))
    if rng.random()>.25+.74*band[py,px]: continue
    b=int(rng.uniform(26,123))
    warm=rng.random()<.17
    points.point((px,py),fill=(b+12,b,b-7) if warm else (b,b+8,b+25))
large_stars=Image.new('RGB',(w,h))
stars=ImageDraw.Draw(large_stars)
for i in range(160):
    px,py=int(rng.integers(w)),int(rng.integers(h))
    stars.ellipse((px-1,py-1,px+1,py+1),fill=(129,161,201))
    points.point((px,py),fill=(212,218,238))
glow=np.asarray(large_stars.filter(ImageFilter.GaussianBlur(1.8)),dtype=np.float32)
final=Image.fromarray(np.minimum(255,np.asarray(photo,dtype=np.float32)+glow).astype('uint8'))
final.save(Path(__file__).resolve().parents[1]/'public/art/pulse-nebula.webp',quality=91)
