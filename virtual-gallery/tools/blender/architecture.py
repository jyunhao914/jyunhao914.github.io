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
            # The walk and portico use stone cut to the bend. Its top
            # vertices run around the outline, with triangles sharing
            # the 0--2 diagonal. Map the same two triangles as WebGL.
            q,r,s,t=p[idx]
            correction=None
            if np.linalg.norm(q+t-r-s)>.0002:
                if not (node['bake']=='grounds' and abs(q[0])<5.1 and 5.85<q[2]<10.):
                    continue
                if max(abs(v[1]+.001) for v in (q,r,s,t))>.0002:continue
                if (set(a)&set(b))!={idx[0],idx[2]}:continue
                idx[2],idx[3]=idx[3],idx[2]
                s,t=t,s
                correction=Vector(q+t-r-s)
            U=r-q;V=s-q;w,h=np.linalg.norm(U),np.linalg.norm(V)
            if min(w,h)<.024 or max(w,h)<.12 or max(w,h)>99:continue
            normal=np.cross(p[a[1]]-p[a[0]],p[a[2]]-p[a[0]])
            if np.linalg.norm(normal)<1e-7:continue
            # Interior walls have more texels per metre than distant roofs.
            d=10 if node['bake']=='atrium' else 6
            # Denser charts resolve the daylight falloff inside the entrance fins.
            cx,cy,cz=(q+t)*.5
            porch=node['bake']=='grounds' and abs(cx)<6.4 and -.15<cy<4.12 and 5.75<cz<10.
            if porch:d=12
            width,height=[max(3,min(180,math.ceil(x*d)+1)) for x in (w,h)]
            charts.append((width,height,uv,idx,Vector(q),Vector(U),Vector(V),Vector(normal).normalized(),porch,correction))
    if not n.startswith(('museum-grounds','lobby-interior','exhibition-arcade')):continue
    if len(node['instances'])!=1 or mat['alpha']<.91 or mat['cutout'] or 'glass' in n or 'glazing' in n:continue
    if any(k in n for k in ['pier-metal','garden-','orchard','ridge','bird','forest','woodland','herd','canopy','artwork','butterfly','wildlife','light-ray','insect','sky','graphic','pond']):continue
    if not node['bake'] and len(data.array(node,'pos'))>16000:continue
    tris.extend((data.faces(node)+len(verts)).tolist());verts.extend(data.world(node).tolist())
tree=BVHTree.FromPolygons(verts,tris,all_triangles=True)
print('Static triangles',len(tris),'charts',len(charts),'probes',sum(a*b for a,b,*_ in charts),flush=True)
# Cosine-weighted hemisphere, independent of the sun direction.
def hemisphere(samples):
    for i in range(samples):
        v=(i+.5)/samples
        yield math.sqrt(v)*math.cos(i*2.39996),math.sqrt(v)*math.sin(i*2.39996),math.sqrt(1-v)
coarse=list(hemisphere(28))
detailed=list(hemisphere(84))
side=2048
# R remains ordinary AO. Inverse G and B store cosine-weighted fractions
# of the visible sky and illuminated paving. White means no extra light,
# including uncharted surfaces and the placeholder used before loading.
atlas=np.ones((side,side,3),np.float32)
# The runtime samples level zero only, with bilinear filtering. One
# duplicated edge texel on each side isolates adjacent charts. Check
# capacity before tracing millions of rays, including the entrance gate.
gap=1
def pack():
    x=8;y=8;row=0
    for chart in sorted(charts,key=lambda q:-q[1]):
        w,h=chart[:2]
        if x+w+gap>=side:
            x=8;y+=row+gap*2;row=0
        if y+h+gap>=side:raise ValueError("atlas overflow")
        row=max(row,h)
        yield x,y,chart
        x+=w+gap*2
packed=list(pack())
height=max(y+q[1] for _,y,q in packed)
print('Atlas height',height,flush=True)
for x,y,(w,h,uv,idx,o,u,v,n,porch,correction) in packed:
    tangent=u.normalized();bitangent=n.cross(tangent)
    dirs=detailed if porch else coarse
    samples=len(dirs)
    rays=[tangent*i+bitangent*j+n*k for i,j,k in dirs]
    a=min(.07,.009/u.length);b=min(.07,.009/v.length)
    du=u*((1-2*a)/(w-1));dv=v*((1-2*b)/(h-1))
    start=o+n*.006+u*a+v*b
    patch=np.ones((h,w,3),np.float32)
    for j in range(h):
        p=start+j*dv
        for i in range(w):
            origin=p
            if correction is not None:
                # Piecewise affine, not bilinear, just like the mesh UVs.
                weight=min(a+i*(1-2*a)/(w-1),b+j*(1-2*b)/(h-1))
                origin=p+correction*weight
            loss=sky=apron=0
            for direction in rays:
                hit,normal,_,distance=tree.ray_cast(origin,direction,12. if porch else 1.6)
                if distance is not None and distance<1.6:
                    loss+=(1-distance/1.6)**2/(1+distance*1.6)
                if not porch:continue
                if hit is None:
                    if direction.y>0:sky+=1
                elif abs(hit.y)<.08 and normal.y>.86 and hit.z>6. and abs(hit.x)<5.12:
                    # The light flagstones outside the shade line carry most
                    # of the reflected sun. Keep the undercroft contribution.
                    apron+=.29+.71*min(1,max(0,(hit.z-8.55)/1.75))
            patch[j,i]=(max(.12,1-1.13*loss/samples),1-sky/samples,1-apron/samples)
            p=p+du
    atlas[y-gap:y+h+gap,x-gap:x+w+gap]=np.pad(patch,((gap,gap),(gap,gap),(0,0)),mode='edge')
    uv[idx]=np.round((np.array([[x,y],[x+w-1,y],[x,y+h-1],[x+w-1,y+h-1]])+.5)*65535/side)
# Store non-colour data as bytes to avoid a display transform.
import tempfile,json
with tempfile.TemporaryDirectory() as td:
    ppm=Path(td)/'ao.ppm'
    # Preserve channel separation and tiny charts without chroma subsampling.
    pix=np.rint(np.rint(atlas*63)*(255/63)).astype('uint8')
    ppm.write_bytes(f'P6\n{side} {side}\n255\n'.encode()+pix.tobytes())
    subprocess.run(['cwebp','-quiet','-lossless','-m','6',str(ppm),'-o',str(Path(output)/'pavilion-ao.webp')],check=True)
dictuv={key:base64.b64encode(uv.tobytes()).decode() for key,uv in surfaces.items() if uv.any()}
(Path(output)/'pavilion-uv.json').write_text(json.dumps(dictuv,separators=(',',':')))
print('Baked',len(dictuv),'receivers, atlas fill',height,flush=True)
