"""Bake the park's animated animals from their original metre-scale lofts.
Run blender -b -t 4 -P tools/blender/dino-bake.py -- /path/to/Dinosaurs.blend
Requires Node on PATH.  No third-party artwork or Python packages needed.
The two mesh resolutions share the same surface tiles. Contact shading data is
indexed by mesh name and vertex order so the web morph targets remain intact.
"""
from pathlib import Path
import json
import math
import struct
import subprocess
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "materials"
DEST = Path(sys.argv[sys.argv.index('--') + 1]).resolve()
CAPTURE = r'''
import * as T from "./three.module.mjs";
import {connectSkin} from "./dino-skin.mjs";
import {makeBrachiosaurus} from "./brachiosaurus.mjs";
import {makePteranodon} from "./pteranodon.mjs";
import {ridgeBiped} from "./ridge-bipeds.mjs";
import {armoredHerbivore} from "./armored-herbivores.mjs";
globalThis.matchMedia=()=>({matches:process.argv.includes("--mobile")});
const zoo=[];
for(const [build,group] of [[makeBrachiosaurus,["brachiosaurus"]],[ridgeBiped,["tyrannosaurus","dilophosaurus","parasaurolophus","deinonychus"]],[armoredHerbivore,["stegosaurus","ankylosaurus","triceratops"]],[makePteranodon,["pteranodon"]]]){
  for(const kind of group){
    const {root,pose}=build(T,[],kind);
    connectSkin(T,root,pose);
    root.updateMatrixWorld(true);
    const meshes=[];
    root.traverse(o=>{
      if(!o.isMesh)return;
      const g=o.geometry,p=new T.Vector3(),xyz=[];
      for(let i=0;i<g.attributes.position.count;i++){
        o.getVertexPosition(i,p).applyMatrix4(o.matrixWorld);
        xyz.push(p.x,p.y,p.z);
      }
      meshes.push({name:o.name,xyz,col:Array.from(g.attributes.color.array),idx:Array.from(g.index.array)});
    });
    zoo.push({kind,meshes});
  }
}
console.log(JSON.stringify(zoo));
'''


def subjects(compact):
    # Isolate ESM modules from any parent CommonJS project.
    with tempfile.TemporaryDirectory() as tmp:
        folder = Path(tmp)
        for name in ("dino-skin", "brachiosaurus", "pteranodon", "ridge-bipeds", "armored-herbivores",
                     "vendor/three.core", "vendor/three.module"):
            js = (ROOT / (name + ".js")).read_text().replace("three.core.js", "three.core.mjs")
            (folder / (Path(name).name + ".mjs")).write_text(js)
        (folder / "source.mjs").write_text(CAPTURE)
        cmd = ["node", "source.mjs"] + (["--mobile"] if compact else [])
        return json.loads(subprocess.check_output(cmd, cwd=folder))


def hemisphere(samples):
    # Cosine-weighted spiral in the tangent frame for each vertex.
    for k in range(samples):
        a = k * 2.39996323
        radius = math.sqrt((k + .5) / samples)
        yield Vector((radius * math.cos(a), radius * math.sin(a), math.sqrt(1-radius*radius)))


rays = tuple(hemisphere(24))


def occlusion(mesh, tree, scale):
    result = np.ones(len(mesh.vertices), dtype=np.float32)
    distance = scale * .72
    for v in mesh.vertices:
        n = v.normal
        if n.length < .7:
            continue
        p = v.co + n * (.005 * scale)
        turn = n.to_track_quat('Z', 'Y')
        shade = 0
        for ray in rays:
            hit = tree.ray_cast(p, turn @ ray, distance)[3]
            if hit is not None:
                shade += (1. - hit/distance)**2
        result[v.index] = 1. - .82 * shade/len(rays)
    # Denoise across immediately connected triangles only. Thin wing and
    # elbow membranes must not exchange light with nearby disconnected claws.
    pairs = np.empty(len(mesh.edges)*2, dtype=np.int32)
    mesh.edges.foreach_get("vertices", pairs)
    a,b = pairs.reshape(-1,2).T
    ids = np.r_[a,b]
    count = np.maximum(np.bincount(ids, minlength=len(result)), 1)
    local = np.bincount(ids, result[np.r_[b,a]], minlength=len(result))/count
    return np.clip(.6*result+.4*local,.29,1.)


def material(name):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    graph = mat.node_tree
    bsdf = graph.nodes.get("Principled BSDF")
    attr = graph.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Pigment"
    attr.location = (-450, 370)
    graph.links.new(attr.outputs["Color"],bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = .68
    tex = graph.nodes.new("ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = 63
    tex.inputs["Detail"].default_value = 3
    tex.location = (-650,-75)
    bump = graph.nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = .28
    bump.inputs["Distance"].default_value = .015
    bump.location = (-310,-60)
    graph.links.new(tex.outputs["Fac"],bump.inputs["Height"])
    graph.links.new(bump.outputs["Normal"],bsdf.inputs["Normal"])
    return mat


def bake(compact):
    entries,pixels={},bytearray()
    slots = [(0,10),(3,-1),(13,-9),(-9,-2),(-12,-9),(-13,-16),(-2,-16),(9,-16),(13,5)]
    for animal,(x,y) in zip(subjects(compact),slots):
        species=animal["kind"]
        parts=[]
        verts,polys=[],[]
        for data in animal["meshes"]:
            mesh=bpy.data.meshes.new(data['name'])
            pos=np.asarray(data['xyz']).reshape(-1,3)[:,[0,2,1]]
            pos[:,1]*=-1
            faces=np.asarray(data['idx']).reshape(-1,3)
            mesh.from_pydata(pos.tolist(),[],faces.tolist(),shade_flat=False)
            mesh.update()
            mesh.polygons.foreach_set("use_smooth",np.ones(len(faces),dtype=bool))
            polys.extend((faces+len(verts)).tolist())
            verts.extend(pos.tolist())
            parts.append((mesh,data))
        tree=BVHTree.FromPolygons(verts,polys,all_triangles=True)
        scale=np.ptp(np.asarray(verts)[:,0])*.109
        if not compact:
            mat=material(species)
            collection=bpy.data.collections.new(species)
            bpy.context.scene.collection.children.link(collection)
        # The web splits the continuous skin at rig boundaries. Vertices
        # on those cuts must receive the same light from both sides.
        occ_all=np.concatenate([occlusion(mesh,tree,scale) for mesh,_ in parts])
        _,weld=np.unique(np.round(verts,5),axis=0,return_inverse=True)
        weld=weld.ravel()
        shared=np.bincount(weld,weights=occ_all)/np.bincount(weld)
        cursor=0
        for mesh,data in parts:
            size=len(mesh.vertices)
            occ=shared[weld[cursor:cursor+size]]
            cursor+=size
            entries[data["name"]]=[len(pixels),len(occ)]
            pixels.extend((255*occ+.5).astype('uint8').tobytes())
            if compact:
                bpy.data.meshes.remove(mesh)
                continue
            obj=bpy.data.objects.new(mesh.name,mesh)
            obj.location=(x,y,6 if species=="pteranodon" else 0)
            collection.objects.link(obj)
            mesh.materials.append(mat)
            colors=mesh.color_attributes.new("Pigment","FLOAT_COLOR","POINT")
            rgba=np.ones((len(occ),4),dtype=np.float32)
            rgba[:,:3]=np.asarray(data['col']).reshape(-1,3)*occ[:,None]
            colors.data.foreach_set('color',rgba.ravel())
        print("Baked",species,len(verts),flush=True)
    header=json.dumps(entries,separators=(',',':')).encode("ascii")
    name="dino-occlusion-"+("lite" if compact else "full")+".bin"
    (OUT/name).write_bytes(struct.pack('<I',len(header))+header+pixels)


def tile(name,field,tint):
    # Sculpt a periodic relief on a dense Blender mesh. Export tangent slopes
    # from its evaluated vertex normals and reserve blue for pigment variation.
    n=field.shape[0]
    depth=np.pad(field,1,mode="wrap")
    side=n+2
    idx=np.arange(side*side,dtype=np.int32).reshape(side,side)
    coords=np.stack([idx%side,idx//side,depth],axis=-1).reshape(-1,3).astype('f')
    quads=np.stack([idx[:-1,:-1],idx[:-1,1:],idx[1:,1:],idx[1:,:-1]],axis=-1).reshape(-1,4)
    mesh=bpy.data.meshes.new(name)
    mesh.vertices.add(len(coords))
    mesh.vertices.foreach_set('co',coords.ravel())
    mesh.loops.add(quads.size)
    mesh.loops.foreach_set("vertex_index",quads.ravel())
    mesh.polygons.add(len(quads))
    mesh.polygons.foreach_set("loop_start",np.arange(0,quads.size,4,dtype=np.int32))
    mesh.update(calc_edges=True)
    normals=np.zeros_like(coords)
    mesh.vertices.foreach_get("normal",normals.ravel())
    img=bpy.data.images.new(name,width=n,height=n,alpha=False,float_buffer=True,is_data=True)
    packed=np.ones((n,n,4),dtype='f')
    packed[:,:,:2]=normals.reshape(side,side,3)[1:-1,1:-1,:2]*.5+.5
    packed[:,:,2]=np.clip(tint,.16,.99)
    img.pixels.foreach_set(packed.ravel())
    img.use_fake_user=True
    scene=bpy.context.scene
    scene.view_settings.view_transform="Raw"
    scene.render.image_settings.file_format='WEBP'
    scene.render.image_settings.quality=95
    scene.render.image_settings.color_mode='RGB'
    img.save_render(str(OUT/(name+".webp")),scene=scene)
    img.pack()
    bpy.data.meshes.remove(mesh)


def scales():
    rng=np.random.default_rng(1922)
    n=512
    y,x=np.mgrid[0:n,0:n]/n
    def noise(k):
        # Arbitrary-frequency periodic value noise, with smooth interpolation.
        values=rng.normal(0,1,(k,k))
        u,v=x*k,y*k
        i,j=u.astype(int),v.astype(int)
        def smooth(t):
            return t*t*(3-2*t)
        s,t=smooth(u-i),smooth(v-j)
        return ((1-t)*((1-s)*values[j,i]+s*values[j,(i+1)%k])+
                t*((1-s)*values[(j+1)%k,i]+s*values[(j+1)%k,(i+1)%k]))
    patch=noise(5)*.65+.28*noise(12)+.12*noise(54)
    grain=.6*noise(92)+.4*noise(188)+.35*noise(398)
    u=21*x+.74*noise(4)+.14*noise(17)+.043*noise(42)
    v=27*y+.63*noise(5)+.18*noise(17)+.06*noise(49)
    i,j=np.floor(u).astype(int),np.floor(v).astype(int)
    a,b,w=rng.uniform(.09,.91,(3,27,21))
    d1=d2=np.full_like(x,9)
    variation=np.zeros_like(x)
    for dj in (-1,0,1):
        for di in (-1,0,1):
            key=((j+dj)%27,(i+di)%21)
            d=(a[key]+i+di-u)**2+(b[key]+j+dj-v)**2
            variation=np.where(d<d1,w[key],variation)
            d2=np.minimum(d2,np.maximum(d,d1))
            d1=np.minimum(d1,d)
    edge=np.exp(-8.8*(d2-d1))
    seam=np.exp(-1.81*(np.sin(2*np.pi*(x*3+.159*noise(5)+.037*noise(15)))*3.2)**2)
    raised=np.clip(1-1.6*d1,0,1)
    folds=seam*np.clip(.50+.69*patch,0.,1.1)
    field=1.7*raised+variation+1.48*patch+.17*grain-1.47*edge-.61*folds
    tile("dino-hide",field,.61+.083*patch+.135*variation+.118*raised+.054*grain-.229*edge-.089*folds)
    # Actinofibrils and fine branching blood vessels, loosely parallel
    # near the leading edge and more widely separated towards the tip.
    flow=y+.012*noise(4)+.002*noise(17)
    strands=np.sin(2*np.pi*(100*flow+.21*noise(9)))
    branches=np.exp(-65*np.sin(2*np.pi*(flow*7+.15*noise(6)))**2)
    veins=np.exp(-98*np.sin(2*np.pi*(flow*3+x+.24*noise(5)))**2)
    tile("dino-membrane",.21*strands+1.8*patch+.48*branches+.77*veins+.09*grain,
         .76+.094*patch+.04*strands-.14*veins-.094*branches+.024*grain)
    barb=np.sin(2*np.pi*(59*y+8*x+1.4*noise(5)+.1*noise(17)))
    tile("dino-plumage",.57*barb+.36*grain+2.2*patch,.69+.12*barb+.061*grain+.118*patch)


bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scales()
for small in (False,True):
    bake(small)
DEST.parent.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(DEST),compress=True)
