"""Cycles diffuse transfer (centre lantern, flanking lanterns, wall wash).
Run from virtual-gallery: blender -b -t 6 -P tools/blender/lantern.py -- materials
The camera samples the floor from above. Screens, furniture and the canopy
remain visible to every bounce. No specific sun angle baked into the map.
"""
import bpy, subprocess, sys, tempfile
from pathlib import Path
from math import sin, cos, pi
from mathutils import Vector
import numpy as np

folder=Path(sys.argv[sys.argv.index('--')+1]).resolve()
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=192
s.cycles.use_adaptive_sampling=False
s.cycles.max_bounces=4
s.cycles.diffuse_bounces=4
s.cycles.use_denoising=True
s.view_settings.view_transform='Raw'
# Model the second floor in metres, from its finished floor level.
def xyz(x,y,z):
    return (x,-z-38.55,y)
mats={}
def box(name,x,y,z,w,h,d,rho,visible=False):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(x,y,z))
    item=bpy.context.object
    item.name=name
    item.scale=(w,d,h)
    item.visible_camera=visible
    if rho not in mats:
        mat=bpy.data.materials.new(name)
        mat.use_nodes=True
        t=mat.node_tree
        t.nodes.clear()
        diffuse=t.nodes.new("ShaderNodeBsdfDiffuse")
        diffuse.inputs[0].default_value=(rho,rho,rho,1)
        t.links.new(diffuse.outputs[0],t.nodes.new("ShaderNodeOutputMaterial").inputs[0])
        mats[rho]=mat
    item.data.materials.append(mats[rho])
    return item

def light(name,x,y,z,width,length,color,strength,aim=None):
    data=bpy.data.lights.new(name,'AREA')
    data.shape='RECTANGLE'
    data.size=width
    data.size_y=length
    data.energy=strength
    data.color=color
    item=bpy.data.objects.new(name,data)
    s.collection.objects.link(item)
    item.location=xyz(x,y,z)
    if aim:
        item.rotation_euler=(Vector(xyz(*aim))-item.location).to_track_quat('-Z','Y').to_euler()
    return item

box('ground',-.805,-.1,-38.55,17.84,.2,8.21,.66,True)
box('soffit',-.805,3.69,-38.55,17.9,.10,8.3,.73)
box('north',-.805,1.82,-42.70,17.84,3.64,.10,.71)
for start,end in [(-9.72,1.64),(4.04,8.11)]:
    box('south',(start+end)/2,1.82,-34.40,end-start,3.64,.10,.71)
for x in (-9.77,8.16):
    box('return',x,1.82,-38.55,.1,3.64,8.2,.71)
for x in (-4.72,4.96):
    box('divider',x,1.445,-38.55,.24,2.69,4.28,.35)
    box('foot',x,.05,-38.55,.20,.10,4.21,.08)
    box('cap',x,2.823,-38.55,.48,.055,4.38,.16)
    for side in (-1,1):
        light('slot',x+.195*side,2.788,-38.55,.032,4.14,(0,0,1),1.5)
for x,z,w,d,h in [(.35,-39.24,1.07,.94,.69),(-7.22,-38.20,.86,.86,.89)]:
    box('recess',x,.034,z,w-.12,.068,d-.12,.06)
    box('base',x,(h+.067)/2,z,w,h-.067,d,.46)
    box('object',x,h+.31,z,.38,.62,.34,.27)
for sign in (-1,1):
    box('support',-2.42+.79*sign,.17,-37.28,.18,.34,.46,.17)
box('bench',-2.42,.42,-37.28,2.16,.16,.58,.23)
for x,z,k in [(-8.97,-35.19,.94),(7.61,-42.17,.69),(-3.98,-42.19,.78),(4.38,-35.16,.72)]:
    bpy.ops.mesh.primitive_cone_add(vertices=24,radius1=.173*k,radius2=.23*k,depth=.44*k,location=xyz(x,.22*k,z))
    p=bpy.context.object
    p.data.materials.append(mats[.46])
    p.visible_camera=False
for x,w in [(-7.22,2.22),(.44,6.74),(6.47,1.02)]:
    light('silk glass',x,3.45,-38.55,w,4.14,(1,0,0) if x==.44 else (0,1,0),w*4.14*1.65)
for sign in (-1,1):
    for i in range(-4,5):
        x=-.805+i*1.9
        light('wash',x,3.46,-38.55+sign*3.16,.15,.13,(0,0,1),2.6,(x,1.6,-38.55+4.1*sign))
        if abs(i)<=2:
            z=-38.55+i*1.8
            light('wash',-.805+sign*7.975,3.46,z,.13,.15,(0,0,1),2.6,(-.805+sign*8.915,1.6,z))
bpy.ops.object.camera_add(location=xyz(-.805,3.39,-38.55))
s.camera=bpy.context.object
s.camera.data.type='ORTHO'
s.camera.data.ortho_scale=17.83
s.render.resolution_x=896
s.render.resolution_y=412
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGB'
s.render.image_settings.color_depth='16'
with tempfile.TemporaryDirectory() as td:
    s.render.filepath=str(Path(td)/'floor.png')
    bpy.ops.render.render(write_still=True)
    img=bpy.data.images.load(s.render.filepath)
    img.colorspace_settings.name='Non-Color'
    a=np.array(img.pixels[:],dtype='f').reshape(img.size[1],img.size[0],4)[::-1,:,:3]
    # Store linear transport in three independent channels. Lossless packing
    # avoids colour subsampling at the footprints of the two screen bases.
    peak=np.max(a,axis=(0,1))
    print('PEAK',peak,'RANGE',np.percentile(a,[5,50,95],axis=(0,1)))
    assert np.all((peak>.04)&(peak<.997))
    raw=Path(td)/'floor.ppm'
    raw.write_bytes(b'P6\n896 412\n255\n'+np.round(255*np.sqrt(a)).astype('uint8').tobytes())
    subprocess.run(['cwebp','-quiet','-lossless',str(raw),'-o',str(folder/'lantern-transfer.webp')],check=True)
