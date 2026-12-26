"""Create tileable lime plaster for one physical metre of exhibition wall.
blender -b --factory-startup --python-exit-code 1 -P tools/blender/plaster.py -- materials
"""
import bpy, sys, tempfile, subprocess
from mathutils import noise
from pathlib import Path
import numpy as np

root=Path(sys.argv[sys.argv.index('--')+1])
N=768
rng=np.random.default_rng(8031)
# Blend opposite sides of a Perlin field with matching derivatives at edges.
def field(u,v,seed):
    def layer(dx,dy):
        return np.fromiter((noise.noise((x+dx,y+dy,seed),noise_basis='PERLIN_NEW')
                            for x,y in zip(u.flat,v.flat)), np.float32, N*N).reshape(N,N)
    def curve(t):return t*t*(3-2*t)
    a,b=curve(X),curve(Y)
    return ((1-a)*layer(0,0)+a*layer(-span[0],0))*(1-b)+((1-a)*layer(0,-span[1])+a*layer(-span[0],-span[1]))*b
Y,X=np.mgrid[0:N,0:N]/N
span=(6,7)
drag=field(X*6,Y*7,5.32)
span=(13,31)
trowel=field(X*13+drag,Y*31+1.9*drag,2.8)
span=(53,72)
slip=field(X*53+drag*2,Y*72+trowel,9.1)
span=(161,152)
grit=field(X*161,Y*152,7.5)
# A few shallow pinholes in the mineral binder. Roll instead of clamping
# so the slopes are continuous across all four sides of the tile.
def soften(h):
    for axis in (0,1):h=(np.roll(h,1,axis)+2*h+np.roll(h,-1,axis))*.25
    return h
holes=np.where(rng.random((N,N))<.004,rng.uniform(.3,1,(N,N)),0)
pores=soften(holes)*2+soften(soften(holes))*5
sand=soften(rng.normal(size=(N,N)))
height=.40*drag+.23*trowel+.14*slip+.082*grit+.047*sand-.27*pores
# Retain the fine relief of the original scan. Blue stores patina, not Z.
im=bpy.data.images.load(str((root/'plaster-normal.webp').resolve()))
im.colorspace_settings.name='Non-Color'
im.scale(N,N)
scan=np.empty(N*N*4,dtype='f')
im.pixels.foreach_get(scan)
scan=scan.reshape(N,N,4)[::-1,:,:2]*255
def slope(axis):return (np.roll(height,1,axis)-np.roll(height,-1,axis))*.5
xy=np.stack([slope(1),-slope(0)],axis=-1)
xy=xy/np.std(xy)*4.1+(scan-scan.mean(axis=(0,1)))*.76
patina=drag*22+trowel*29+slip*15+grit*10-52*pores
out=np.dstack([129.5+xy,216+patina])
with tempfile.TemporaryDirectory() as td:
    tile=Path(td)/'plaster.ppm'
    tile.write_bytes(f'P6\n{N} {N}\n255\n'.encode()+np.clip(out,0,255).round().astype('uint8').tobytes())
    subprocess.run(['cwebp','-quiet','-sharp_yuv','-q','93','-m','6',str(tile),'-o',str(root/'pavilion-lime.webp')],check=True)
