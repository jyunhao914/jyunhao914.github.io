"""Build the animal material studies and groomed showcase, CPU only.

blender -b --factory-startup -t 4 -P tools/blender/fauna.py -- /path/to/Fauna.blend
Node 22+ reads the real Three.js rigs. No Blender add-ons or network needed.
"""
from pathlib import Path
import math,random,sys,os,json,subprocess,shutil,struct,tempfile
from math import sin,cos,pi,tau
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
import numpy as np

gallery=Path(__file__).resolve().parents[2]
destination=gallery/'materials'
archive=Path(sys.argv[sys.argv.index('--')+1]).resolve() if '--' in sys.argv else Path.cwd()/'Fauna.blend'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
bpy.context.preferences.filepaths.save_version=0
def obj(name,data,coll=None):
    ob=bpy.data.objects.new(name,data)
    (coll if coll is not None else scene.collection).objects.link(ob)
    return ob

def vertex_material(name,emission=False):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    pigment=nodes.new('ShaderNodeVertexColor')
    pigment.layer_name='Pigment'
    pigment.location=(-520,210)
    bs=nodes.get('Principled BSDF')
    if emission:
        nodes.remove(bs)
        bs=nodes.new('ShaderNodeEmission')
        links.new(bs.outputs[0],nodes.get('Material Output').inputs['Surface'])
    else:
        bs.inputs['Roughness'].default_value=.83
        bs.inputs['Sheen Weight'].default_value=.16
    links.new(pigment.outputs['Color'],bs.inputs[0])
    return m

def color_mesh(mesh,colors):
    vc=mesh.color_attributes.new(name='Pigment',type='FLOAT_COLOR',domain='POINT')
    a=np.asarray(colors,dtype='f')
    if a.ndim==1:a=np.repeat(a[:,None],3,axis=1)
    vc.data.foreach_set('color',np.column_stack((a,np.ones(len(a),dtype='f'))).ravel())

def groom():
    """Comb curved clumps into an overlapping field, then render the relief and
    cavity values orthographically. Repeated edge strands keep the tile seamless."""
    global scene
    studio=scene
    scene=bpy.data.scenes.new("Groom profiles · orthographic bakes")
    scene.render.engine='CYCLES'
    scene.cycles.samples=6
    scene.cycles.use_denoising=False
    scene.cycles.max_bounces=0
    scene.view_settings.view_transform='Raw'
    scene.render.resolution_x=scene.render.resolution_y=512
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.quality=92
    cam=obj('Relief camera',bpy.data.cameras.new('Ortho'),scene.collection)
    cam.data.type='ORTHO'
    cam.data.ortho_scale=1
    cam.data.clip_start=.01
    scene.camera=cam
    surface=vertex_material('Strand cross section · root to tip',True)
    scene.world=bpy.data.worlds.new('Neutral substrate')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.17,.17,.17,1)
    rng=random.Random(3755)
    r=rng.random
    for panel in range(2):
        pts=[];colors=[];faces=[]
        def ribbon(x,y,z,dx,dy,w,strength,bend,barb=False):
            n=4
            for sx in ([0,-1] if x+abs(dx)+w+abs(bend)>1 else [0,1] if x-abs(dx)-w-abs(bend)<0 else [0]):
                for sy in ([0,-1] if y+abs(dy)+w>1 else [0,1] if y-abs(dy)-w<0 else [0]):
                    start=len(pts)
                    for i in range(n+1):
                        t=i/n
                        X=x+dx*t+sx+bend*sin(pi*t)
                        Y=y+dy*t+sy
                        W=w*(.36+.68*sin(t*2.7))*(1-.95*t**3)
                        Z=z+.0015*t+.001*sin(t*pi)
                        val=strength*(.35+.65*sin(t*2.41))
                        for side,fac in [(-1,.64),(0,1),(1,.47)]:
                            pts.append((X+side*W,Y-side*W*dx/dy,Z+(1-abs(side))*.00018))
                            colors.append(fac*val)
                            k=len(pts)-1
                            if side!=-1 and i:faces.append((k-4,k-3,k,k-1))
        if not panel:
            for i in range(8500):
                x,y=r(),r()
                length=.044+.136*r()
                drift=.217*sin(tau*(x*2+y))+.17*cos(tau*(x-y*2))+.09*sin(tau*(x*6+y*3))
                ribbon(x,y,i*.0000015,length*(drift+r()*.21-.105),length,
                    .0011+r()*.003,.67+.33*r(),.0023*sin(9*x)+r()*.0044-.0022)
        else:
            for j in range(6):
                for k in range(7):
                    x=(k+.51*(j%2)+.07*r())/7
                    y=(j+.12*r())/6
                    z=(5-j)*.009+r()*.006
                    lean=.033*r()-.016
                    for a in range(36):
                        t=a/36
                        for sign in [-1,1]:
                            spread=.113*(.47+.53*sin(2.7*t))*(1-t**5)
                            ribbon(x+t*lean,y+.269*t,z+a*.0001,sign*spread,-.065-.024*sin(pi*t),
                                .0049,.79+.21*r(),sign*.012)
                    ribbon(x,y-.062,z+.004,lean,.324,.0031,.94,.002)
        mesh=bpy.data.meshes.new('Covert relief' if panel else 'Combed fur relief')
        mesh.from_pydata(pts,[],faces);mesh.update()
        color_mesh(mesh,colors)
        swatch=obj(mesh.name,mesh)
        mesh.materials.append(surface)
        swatch.location.x=panel*2
        cam.location=(.5+panel*2,.5,2)
        scene.render.filepath=str(destination/('fauna-down.webp' if panel else 'fauna-fur.webp'))
        bpy.ops.render.render(scene=scene.name,write_still=True)
    scene=studio

groom()

# Read the actual neutral-pose rigs from the client. A temporary ESM package
# avoids changing module settings in the site. No browser or live service.
bridge=r"""
import * as T from "./vendor/three.module.js";
import {makeCat} from "./garden-cat.js";
import {makeOwl} from "./garden-owl.js";
import {gardenDeer} from "./garden-deer.js";
const group=new T.Group(),cfg=()=>({materials:[],textures:[],ground:()=>0});
gardenDeer(T,group,cfg());
const [stag,doe]=group.getObjectByName("garden-deer").children;
const animals=[stag,doe,makeCat(T,{...cfg(),coat:'ginger'}).root,
  makeCat(T,{...cfg(),coat:'silver'}).root,makeOwl(T,cfg()).root];
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).toString('base64');
const result=animals.map(animal=>{
  const parts=[],paints=[];
  animal.rotation.set(0,0,0);animal.position.set(0,0,0);animal.scale.setScalar(1);
  animal.updateMatrixWorld(true);
  const maps=new Map();
  animal.traverse(m=>{
    if(!m.isMesh)return;
    const g=m.geometry,map=m.material.map;
    if(map&&!maps.has(map)){
      const {data,width,height}=map.image;
      maps.set(map,paints.length);
      paints.push({width,height,data:bytes(data),srgb:map.colorSpace===T.SRGBColorSpace});
    }
    const name=m.name||["breast","head","bill","eyes","catchlight","talons"][parts.length];
    parts.push({name,matrix:m.matrixWorld.elements,paint:maps.get(map),index:bytes(new Uint32Array(g.index.array)),
      position:bytes(g.attributes.position.array),normal:bytes(g.attributes.normal.array),
      color:bytes(g.attributes.color.array),uv:bytes(g.attributes.uv.array)});
  });
  return {name:animal.name,paints,parts};
});
process.stdout.write(JSON.stringify(result));
"""

import base64
def rigs():
    with tempfile.TemporaryDirectory() as tmp:
        tmp=Path(tmp)
        (tmp/'package.json').write_text('{"type":"module"}')
        for f in ('garden-deer.js','garden-cat.js','cat-gait.js','garden-owl.js','fauna-finish.js'):
            (tmp/f).write_text((gallery/f).read_text().replace("?v=light138",""))
        (tmp/'vendor').mkdir()
        for f in ('three.module.js','three.core.js'):
            shutil.copy(gallery/'vendor'/f,tmp/'vendor'/f)
        return json.loads(subprocess.check_output(['node','--input-type=module','-e',bridge],cwd=tmp))

def array(code,dtype='<f4',n=3):
    return np.frombuffer(base64.b64decode(code),dtype=dtype).reshape((-1,n))

def painted(name,tex,bump):
    m=vertex_material(name)
    nodes=m.node_tree.nodes
    links=m.node_tree.links
    bs=nodes.get('Principled BSDF')
    grain=nodes.new('ShaderNodeTexImage')
    grain.image=bump
    grain.location=(-750,-180)
    normal=nodes.new('ShaderNodeBump')
    normal.location=(-220,-180)
    normal.inputs['Strength'].default_value=.3
    normal.inputs['Distance'].default_value=.0012
    links.new(grain.outputs['Color'],normal.inputs['Height'])
    links.new(normal.outputs[0],bs.inputs['Normal'])
    src=array(tex['data'],'u1',4).astype('f')/255
    if tex['srgb']:src[:,:3]**=2.2
    image=bpy.data.images.new(name,width=tex['width'],height=tex['height'],alpha=True)
    image.pixels.foreach_set(src.ravel())
    image.pack()
    ink=nodes.new('ShaderNodeTexImage')
    ink.image=image
    ink.location=(-780,610)
    color=next(n for n in nodes if n.type=='VERTEX_COLOR')
    tint=nodes.new('ShaderNodeMixRGB')
    tint.location=(-290,260)
    tint.blend_type='MULTIPLY'
    tint.inputs[0].default_value=1
    links.new(color.outputs[0],tint.inputs[1])
    links.new(ink.outputs[0],tint.inputs[2])
    links.new(tint.outputs[0],bs.inputs['Base Color'])
    return m

def refine(part,collection):
    p=array(part['position'])
    tri=array(part['index'],'<u4')
    uv=array(part['uv'],n=2)
    rgb=array(part['color'])
    sub=part['name'] in ('sika-head','sika-flank','sika-neck')
    mesh=bpy.data.meshes.new(part['name'])
    if sub:
        # Restore the true rings before smoothing. Avoid the diagonal crease
        # one gets when applying subdivision to triangles.
        quads=tri.reshape((-1,6))
        assert np.all(quads[:,1]==quads[:,3]) and np.all(quads[:,2]==quads[:,5])
        mesh.from_pydata(p.tolist(),[],quads[:,[0,1,4,2]].tolist())
    else:mesh.from_pydata(p.tolist(),[],tri.tolist())
    mesh.update()
    color_mesh(mesh,rgb)
    loops=np.empty(len(mesh.loops),dtype='i')
    mesh.loops.foreach_get('vertex_index',loops)
    mesh.uv_layers.new().data.foreach_set('uv',uv[loops].ravel())
    ob=obj(part['name'],mesh,collection)
    if sub:
        modifier=ob.modifiers.new('Anatomical transition','SUBSURF')
        modifier.levels=1
        modifier.render_levels=1
        bpy.context.view_layer.objects.active=ob
        bpy.ops.object.modifier_apply(modifier=modifier.name)
        mesh=ob.data
        p=np.empty((len(mesh.vertices),3),dtype='f')
        mesh.vertices.foreach_get('co',p.ravel())
        rgb=np.empty((len(p),4),dtype='f')
        mesh.color_attributes['Pigment'].data.foreach_get('color',rgb.ravel())
        rgb=rgb[:,:3]
        loops=np.empty(len(mesh.loops),dtype='i')
        mesh.loops.foreach_get('vertex_index',loops)
        tc=np.empty((len(loops),2),dtype='f')
        mesh.uv_layers.active.data.foreach_get('uv',tc.ravel())
        uv=np.empty((len(p),2),dtype='f')
        uv[loops]=tc
        mesh.calc_loop_triangles()
        tri=np.empty((len(mesh.loop_triangles),3),dtype='i')
        mesh.loop_triangles.foreach_get('vertices',tri.ravel())
        ns=np.empty_like(p)
        mesh.vertices.foreach_get('normal',ns.ravel())
    else:ns=array(part['normal'])
    mesh.polygons.foreach_set('use_smooth',np.ones(len(mesh.polygons),dtype='?'))
    if not sub:mesh.normals_split_custom_set_from_vertices(ns.tolist())
    return ob,p,tri,rgb,uv,ns,sub

def occlude(positions,normals,triangles,range_,bias):
    # Short-range rest-pose AO. Ignore distant surfaces across moving joints.
    bvh=BVHTree.FromPolygons(positions.tolist(),triangles.tolist(),all_triangles=True)
    rays=[Vector((np.sqrt(1-z*z)*cos(i*2.39996),np.sqrt(1-z*z)*sin(i*2.39996),z))
        for i,z in enumerate(np.linspace(-.975,.975,26))]
    shades=np.ones(len(positions),dtype='f')
    for j,(x,n) in enumerate(zip(positions.tolist(),normals.tolist())):
        n=Vector(n).normalized()
        if n.length<.7:continue
        src=Vector(x)+bias*n
        weight=0
        for ray in rays:
            d=n.dot(ray)
            if d<.07:continue
            distance=bvh.ray_cast(src,ray,range_)[3]
            if distance is not None:weight+=d*(1-distance/range_)
        shades[j]=max(.54,1-.071*weight)
    return shades

def brushed_coat(ob,p,tri,rgb,uv,shade):
    """Plant tapered locks on the final Subsurf limit surface with density
    proportional to triangle area. Keep shading continuous across their roots."""
    rng=np.random.default_rng(6314)
    count=5550
    normal=np.empty_like(p)
    ob.data.vertices.foreach_get('normal',normal.ravel())
    def unit(v):
        return v/np.maximum(np.linalg.norm(v,axis=1,keepdims=True),1e-6)
    def noise():
        return rng.random((count,1))
    abc=p[tri]
    prob=np.linalg.norm(np.cross(abc[:,1]-abc[:,0],abc[:,2]-abc[:,0]),axis=1)
    prob=prob.astype('f8')
    ids=tri[rng.choice(len(tri),count,p=prob/prob.sum())]
    r=np.sqrt(noise());v=r*noise()
    weights=np.stack((1-r,r-v,v),axis=1)
    def interpolate(arr):
        return (arr[ids]*weights).sum(axis=1)
    root=interpolate(p)
    n=unit(interpolate(normal))
    mane=np.clip((interpolate(uv)[:,0:1]-.46)*5.,0.,1.)
    direction=np.hstack((-1.+.96*mane,-.49-.58*mane,np.zeros((count,1))))
    tangent=unit(direction-n*(n*direction).sum(axis=1,keepdims=True))
    across=unit(np.cross(tangent,n))
    length=.011+noise()*.012+.013*mane
    tip=root+length*(tangent+(.27+.31*noise())*n+(.27*noise()-.135)*across)
    width=across*(.0013+.0014*noise())
    base=root-.00035*n
    pos=np.stack((base-width,base+width,tip),axis=1).reshape((-1,3))
    normals=n.repeat(3,axis=0)
    color=interpolate(rgb*shade[:,None])*(.79+.37*noise())
    colors=color.repeat(3,axis=0)*np.tile([.72,.78,1.19],count)[:,None]
    tex=interpolate(uv).repeat(3,axis=0)
    mesh=bpy.data.meshes.new('Guard hair')
    mesh.from_pydata(pos.tolist(),[],np.arange(count*3).reshape((-1,3)).tolist())
    mesh.update()
    mesh.polygons.foreach_set('use_smooth',np.ones(count,dtype='?'))
    mesh.normals_split_custom_set_from_vertices(normals.tolist())
    color_mesh(mesh,colors)
    mesh.uv_layers.new().data.foreach_set('uv',tex.astype('f').ravel())
    mesh.materials.append(ob.data.materials[0])
    lock=obj('Saddle and nape fringe',mesh,ob.users_collection[0])
    lock.parent=ob
    return b''.join((np.rint(pos*10000).astype('<i2').tobytes(),
        np.rint(normals*127).astype('i1').tobytes(),
        np.clip(np.sqrt(colors)*127.5,0,255).astype('u1').tobytes(),
        np.clip(np.rint(tex*255),0,255).astype('u1').tobytes()))

def collection():
    fibres=bytearray()
    mesh_data=bytearray()
    directory={}
    surface=vertex_material("Woods · pigment")
    gloss=vertex_material("Cornea · reflection")
    glossy=gloss.node_tree.nodes.get("Principled BSDF")
    glossy.inputs['Roughness'].default_value=.21
    glossy.inputs['Sheen Weight'].default_value=0
    fur=bpy.data.images.load(str(destination/'fauna-fur.webp'))
    down=bpy.data.images.load(str(destination/'fauna-down.webp'))
    conversion=Matrix.Rotation(pi/2,4,'X')
    for i,animal in enumerate(rigs()):
        key=animal['name']
        print('Creating',key,flush=True)
        coll=bpy.data.collections.new(key)
        scene.collection.children.link(coll)
        parent=obj(key,None,coll)
        parent.empty_display_size=.04
        paints=[painted(key+' pigment '+str(j),tex,down if i==4 else fur) for j,tex in enumerate(animal['paints'])]
        items=[]
        total=0
        positions=[];normals=[];triangles=[]
        for j,part in enumerate(animal['parts']):
            ob,p,tri,rgb,uv,n,sub=refine(part,coll)
            ob.data.materials.append(paints[part['paint']] if 'paint' in part else gloss if part['name'] in ('nose','eyes','bill') else surface)
            mat=np.array(part['matrix']).reshape((4,4)).T
            ob.parent=parent
            ob.matrix_world=conversion @ Matrix(mat)
            positions.append(p@mat[:3,:3].T+mat[:3,3])
            normals.append(n@mat[:3,:3].T)
            triangles.append(tri+total)
            items.append((ob,p,tri,rgb,uv,sub,total))
            total+=len(p)
        parent.location=[(-.45,.23,0),(1.28,.32,0),(.43,-.54,0),(-.51,-.54,0),(1.28,-.58,0)][i]
        parent.rotation_euler.z=[-.31,-.44,-.42,.51,-.13][i]
        shade=occlude(np.concatenate(positions),np.concatenate(normals),np.concatenate(triangles),
          .045 if i<2 else .009,.0013 if i<2 else .00068)
        records=[]
        for j,(ob,p,tri,rgb,uv,sub,begin) in enumerate(items):
            factor=shade[begin:begin+len(p)]
            if sub and j==0:
                fibres.extend(brushed_coat(ob,p,tri,rgb,uv,factor))
            if sub:
                mesh_data.extend(np.rint(p*10000).astype('<i2').tobytes())
                if j==0:mesh_data.extend(np.rint(uv*10000).astype('<i2').tobytes())
                mesh_data.extend(np.rint(tri).astype('<u2').tobytes())
                mesh_data.extend(np.clip(np.sqrt(rgb*factor[:,None])*(127.5 if j==0 else 255),0,255).astype('u1').tobytes())
            else:
                mesh_data.extend(np.rint(factor*255).astype('u1').tobytes())
            records.append([len(p),tri.size if sub else 0])
            if len(mesh_data)%2:mesh_data.append(0)
        directory[key]=records
    (destination/'fauna-sika.bin').write_bytes(fibres)
    header=json.dumps(directory).encode()
    if len(header)%2:header+=b' '
    (destination/'fauna-surfaces.bin').write_bytes(struct.pack('<I',len(header))+header+mesh_data)

def studio():
    scene.name='Woodland · wildlife'
    scene.render.engine='CYCLES'
    scene.cycles.samples=24
    scene.view_settings.exposure=-1.2
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1440
    scene.render.resolution_y=810
    scene.render.resolution_percentage=100
    scene.world=bpy.data.worlds.new('Overcast')
    scene.world.use_nodes=True
    scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.35,.42,.51,1)
    target=Vector((.53,0,.73))
    cam=obj('Wildlife camera',bpy.data.cameras.new('Portrait lens'))
    cam.data.lens=58
    cam.location=(.75,-6.5,1.48)
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.camera=cam
    for area,energy,pos,color in [('Daylight',320,(-2,-2.4,3.3),(1,.91,.8)),('Fill',125,(2,-2,2),(.78,.92,1)),('Rim',380,(.3,1.3,2.2),(1,.84,.68))]:
        light=obj(area,bpy.data.lights.new(area,type='AREA'))
        light.location=pos
        light.data.energy=energy
        light.data.color=color
        light.data.size=2
        light.rotation_euler=(target-light.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.mesh.primitive_plane_add(size=100,location=(.3,0,-.004))
    floor=bpy.context.object
    floor.name='Studio floor'
    mat=bpy.data.materials.new('Sage')
    mat.diffuse_color=(.21,.24,.22,1)
    floor.data.materials.append(mat)
    floor.select_set(False)
    for area in bpy.context.screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.overlay.show_overlays=False
            area.spaces.active.region_3d.view_perspective='CAMERA'
            area.spaces.active.shading.color_type='VERTEX'

collection()
studio()
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(archive),compress=True)
