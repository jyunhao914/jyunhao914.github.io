"""Blender hemispherical contact bake on the actual public architecture.
blender -b -t 4 --python-exit-code 1 -P tools/blender/architecture.py -- /tmp/site/campus materials
"""
import os,sys,math,base64,subprocess
from pathlib import Path
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
sys.path.insert(0,str(Path(__file__).parent))
from survey_io import Survey
source,output=sys.argv[sys.argv.index('--')+1:]
data=Survey(source)
# Exclude everything that moves, including temporary exhibits. A warm
# directional key is still provided by the live sun and gallery lighting.
verts=[];tris=[];surfaces={};charts=[]
for node in data.nodes:
    n=node['name'];mat=data.material(node)
    if node['bake']:
        raw=data.array(node,'pos');p=data.world(node)
        # Tiny changes in a portal or wall layout must invalidate only this batch.
        signature=0
        for v in raw.reshape(-1):
            signature=(signature*31+math.floor(float(v)*1000+.5))&0xffffffff
        key=f"{node['bake']}-{len(raw)}-{signature}"
        uv=np.zeros((len(raw),2),dtype='<u2')
        surfaces[key]=uv
        f=data.faces(node)
        for a,b in zip(f[::2],f[1::2]):
            idx=sorted(set(a)|set(b))
            if len(idx)!=4 or idx[-1]-idx[0]!=3:continue
            q,r,s,t=p[idx]
            if np.linalg.norm(q+t-r-s)>.0002:continue
            U=r-q;V=s-q;w,h=np.linalg.norm(U),np.linalg.norm(V)
            if min(w,h)<.024 or max(w,h)<.12 or max(w,h)>99:continue
            normal=np.cross(p[a[1]]-p[a[0]],p[a[2]]-p[a[0]])
            if np.linalg.norm(normal)<1e-7:continue
            # Interior walls have more texels per metre than distant roofs.
            d=10 if node['bake']=='atrium' else 6
            width,height=[max(3,min(180,math.ceil(x*d)+1)) for x in (w,h)]
            charts.append((width,height,uv,idx,Vector(q),Vector(U),Vector(V),Vector(normal).normalized()))
    if not n.startswith(('museum-grounds','lobby-interior','exhibition-arcade')):continue
    if len(node['instances'])!=1 or mat['alpha']<.91 or mat['cutout'] or 'glass' in n:continue
    if any(k in n for k in ['pier-metal','garden-','orchard','ridge','bird','forest','woodland','herd','canopy','artwork','butterfly','wildlife','light-ray','insect','sky','graphic','pond']):continue
    if not node['bake'] and len(data.array(node,'pos'))>16000:continue
    tris.extend((data.faces(node)+len(verts)).tolist());verts.extend(data.world(node).tolist())
tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
print('Static triangles',len(tris),'charts',len(charts),'probes',sum(a*b for a,b,*_ in charts),flush=True)
# All samples are non-directional, so the map works at every time of day.
samples=28
dirs=[]
for i in range(samples):
    v=(i+.5)/samples
    dirs.append((math.sqrt(v)*math.cos(i*2.39996),math.sqrt(v)*math.sin(i*2.39996),math.sqrt(1-v)))
side=2048
atlas=np.ones((side,side),np.float32)
x=8;y=8;row=0
for count,(w,h,uv,idx,o,u,v,n) in enumerate(sorted(charts,key=lambda q:-q[1])):
    if x+w+5>=side:
        x=8;y+=row+5;row=0
    if y+h+3>=side:raise ValueError("atlas overflow")
    row=max(row,h)
    tangent=u.normalized();bitangent=n.cross(tangent)
    rays=[tangent*i+bitangent*j+n*k for i,j,k in dirs]
    a=min(.07,.009/u.length);b=min(.07,.009/v.length)
    du=u*((1-2*a)/(w-1));dv=v*((1-2*b)/(h-1))
    start=o+n*.006+u*a+v*b
    patch=np.empty((h,w),np.float32)
    for j in range(h):
        p=start+j*dv
        for i in range(w):
            loss=0
            for direction in rays:
                distance=tree.ray_cast(p,direction,1.6)[3]
                if distance is not None:loss+=(1-distance/1.6)**2/(1+distance*1.6)
            patch[j,i]=max(.12,1-1.13*loss/samples)
            p=p+du
    atlas[y-2:y+h+2,x-2:x+w+2]=np.pad(patch,2,mode='edge')
    uv[idx]=np.round((np.array([[x,y],[x+w-1,y],[x,y+h-1],[x+w-1,y+h-1]])+.5)*65535/side)
    x+=w+5
# Store non-colour data as bytes to avoid a display transform.
import tempfile,json
with tempfile.TemporaryDirectory() as td:
    ppm=Path(td)/'ao.ppm'
    pix=np.rint(atlas*255).astype('uint8')
    ppm.write_bytes(f'P6\n{side} {side}\n255\n'.encode()+pix.repeat(3).tobytes())
    subprocess.run(['cwebp','-quiet','-q','92','-m','6',str(ppm),'-o',str(Path(output)/'pavilion-ao.webp')],check=True)
dictuv={key:base64.b64encode(uv.tobytes()).decode() for key,uv in surfaces.items() if uv.any()}
(Path(output)/'pavilion-uv.json').write_text(json.dumps(dictuv,separators=(',',':')))
print('Baked',len(dictuv),'receivers, atlas fill',y+row,flush=True)
