"""Editable snapshots. blender -b -P tools/blender/campus.py -- survey_dir Campus.blend"""
from pathlib import Path
import bpy, sys, json, math
import numpy as np
from mathutils import Matrix, Vector
sys.path.insert(0, str(Path(__file__).parent))
sys.dont_write_bytecode=True
from survey_io import Survey

root, target = [Path(s).resolve() for s in sys.argv[sys.argv.index('--')+1:]]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
initial=bpy.context.scene
up=Matrix.Rotation(math.pi/2,4,'X')
def world(a):
    return up @ Matrix(np.asarray(a).reshape(4,4).T.tolist())

def mesh_for(node,record):
    mesh=bpy.data.meshes.new(node['name'].split('/')[-1] or '結構')
    p=record.array(node,'pos')
    f=record.faces(node)
    assert f.min()>=0 and f.max()<len(p)
    mesh.vertices.add(len(p))
    mesh.vertices.foreach_set('co',p.ravel())
    mesh.loops.add(f.size)
    mesh.loops.foreach_set('vertex_index',f.ravel())
    mesh.polygons.add(len(f))
    mesh.polygons.foreach_set('loop_start',np.arange(0,f.size,3,dtype=np.int32))
    mesh.update(calc_edges=True)
    uv=record.array(node,'uv')
    if uv is not None:
        layer=mesh.uv_layers.new(name="UVMap",do_init=False)
        layer.uv.foreach_set("vector",uv[f.ravel(),:2].ravel())
    color=record.array(node,'color')
    if color is not None:
        rgba=np.ones((len(p),4),dtype=np.float32)
        rgba[:,:color.shape[1]]=color
        attr=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
        attr.data.foreach_set("color",rgba.ravel())
    normal=record.array(node,'normal')
    if normal is not None:
        mesh.polygons.foreach_set('use_smooth',np.ones(len(f),dtype=np.bool_))
        if node['name'].endswith(('upper-bronze-fold','upper-celadon')):
            # Retain welded shading across the open UV seam.
            mesh.normals_split_custom_set_from_vertices(normal.tolist())
    return mesh

def surface(a,record,has_color):
    mat=bpy.data.materials.new(a['name'] or '陶土')
    mat.use_nodes=True
    nodes=mat.node_tree.nodes
    link=mat.node_tree.links.new
    bs=nodes.get('Principled BSDF')
    rgba=[*a['color'],1]
    # Distant hill colours came from a procedural shader in the visitor app.
    if a['name']=='woodland-foothills':rgba=[.12,.175,.14,1.]
    mat.diffuse_color=rgba
    bs.inputs['Base Color'].default_value=rgba
    bs.inputs['Roughness'].default_value=a.get('rough',.74)
    bs.inputs['Metallic'].default_value=a.get('metal',0)
    bs.inputs['Alpha'].default_value=a.get('alpha',1)
    if a["name"]=="pavilion-courtyard-glass":
        bs.inputs['Base Color'].default_value=(.145,.236,.249,1.)
        bs.inputs['Roughness'].default_value=.024
        bs.inputs['Coat Roughness'].default_value=.028
        bs.inputs['Metallic'].default_value=.83
        bs.inputs['Coat Weight'].default_value=.68
    if 'emission' in a and max(a['emission'])>0:
        bs.inputs['Emission Color'].default_value=[*a['emission'],1]
        bs.inputs['Emission Strength'].default_value=1
    def new(kind,x,y):
        n=nodes.new(kind)
        n.location=(x,y)
        return n
    # These are single planes. Mix the clear path with a Fresnel reflection
    # so the air behind each one does not behave like a solid glass block.
    if (a['name'] in ('calligraphy-window-glass','ink-garden-glazing','frame-glazing',
                       'museum-reflective-glazing','museum-lifted-glass-gallery')
            or (a['name']=='lobby-corridor-door' and 'rough' not in a and a['alpha']==1)):
        bs.inputs['Base Color'].default_value=(.9,.94,.91,1)
        bs.inputs['Alpha'].default_value=1
        bs.inputs['Metallic'].default_value=1
        bs.inputs['Roughness'].default_value=.073
        glass=new('ShaderNodeBsdfTransparent',-360,425)
        glass.inputs[0].default_value=(.955,.985,.976,1.)
        fresnel=new('ShaderNodeFresnel',-360,660)
        fresnel.inputs['IOR'].default_value=1.52
        blend=new('ShaderNodeMixShader',280,420)
        link(fresnel.outputs[0],blend.inputs[0])
        link(glass.outputs[0],blend.inputs[1])
        link(bs.outputs[0],blend.inputs[2])
        output=nodes.get('Material Output')
        output.location=(580,420)
        link(blend.outputs[0],output.inputs['Surface'])
        return mat
    foliage=a['name'] in ('woodland-canopy','court-canopy','court-understory')
    src=None
    if a.get('file'):
        tex=new('ShaderNodeTexImage',-905,174)
        img=bpy.data.images.load(str(record.root/a['file']),check_existing=True)
        if foliage:
            img.colorspace_settings.name='Non-Color'
        if not img.packed_file:
            img.pack()
        tex.image=img
        nodes.active=tex
        src=tex.outputs['Color']
        u,v=a.get('repeat',[1,1])
        if u!=1 or v!=1:
            uv=new('ShaderNodeTexCoord',-1460,170)
            mapping=new('ShaderNodeVectorMath',-1205,170)
            mapping.operation='MULTIPLY'
            mapping.inputs[1].default_value=(u,v,1)
            link(uv.outputs['UV'],mapping.inputs[0])
            link(mapping.outputs[0],tex.inputs[0])
        alpha=new('ShaderNodeMath',-535,-225)
        threshold=a.get('cutout',0)
        alpha.operation='GREATER_THAN' if threshold else 'MULTIPLY'
        alpha.inputs[1].default_value=threshold or a.get('alpha',1)
        link(tex.outputs['Alpha'],alpha.inputs[0])
        link(alpha.outputs[0],bs.inputs['Alpha'])
    def multiply(x,src,other=None):
        n=new('ShaderNodeMixRGB',x,240)
        n.blend_type='MULTIPLY'
        n.inputs[0].default_value=1.
        link(src,n.inputs[1])
        if other is None:n.inputs[2].default_value=rgba
        else:link(other,n.inputs[2])
        return n.outputs[0]
    if a.get('vertex') and has_color:
        attr=new('ShaderNodeVertexColor',-905,441)
        attr.layer_name='Tint'
        src=multiply(-584,src,attr.outputs[0]) if src else attr.outputs[0]
    if src:
        pigment=multiply(-344,src)
        link(pigment,bs.inputs['Base Color'])
        if a['name']=='upper-label':
            link(pigment,bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value=.26
        if foliage:
            # Represent the wrap light of thin backlit leaflets.
            link(pigment,bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value=.46
            bs.inputs['Specular IOR Level'].default_value=.07
    return mat

def build(folder,title,scene):
    print('Processing',folder,flush=True)
    record=Survey(root/folder)
    scene.name=title
    scene.unit_settings.system='METRIC'
    scene.unit_settings.length_unit='METERS'
    scene.render.engine='CYCLES'
    scene.cycles.samples=28
    scene.cycles.use_denoising=True
    scene.cycles.transparent_max_bounces=20
    scene.render.resolution_x=1260
    scene.render.resolution_y=772
    scene.world=bpy.data.worlds.new(title+'・環境')
    scene.world.color=(.63,.77,.93) if scene==initial else (.34,.43,.52)
    if scene==initial:
        # Diffuse, view-dependent skylight in the shade of the north eave.
        # Omit the solar disc: the sun lamp already supplies the direct beam.
        scene.world.use_nodes=True
        sky=scene.world.node_tree.nodes.new('ShaderNodeTexSky')
        sky.sun_disc=False
        sky.sun_rotation=math.atan2(.55,-.72)
        sky.sun_elevation=math.atan2(1,math.hypot(.55,.72))
        sky.altitude=270
        bg=scene.world.node_tree.nodes.get('Background')
        sky.location=(bg.location.x-430,bg.location.y)
        scene.world.node_tree.links.new(sky.outputs[0],bg.inputs['Color'])
        bg.inputs['Strength'].default_value=.24
    groups={}
    def place(obj,group):
        if group not in groups:
            c=bpy.data.collections.new(group)
            scene.collection.children.link(c)
            groups[group]=c
        groups[group].objects.link(obj)
    def light(name,kind,energy,location,direction,size,color):
        data=bpy.data.lights.new(name,kind)
        data.color=color
        data.energy=energy
        if kind=='AREA':data.size=size
        if kind=='SUN':data.angle=size
        obj=bpy.data.objects.new(name,data)
        place(obj,'光源')
        # Broad fill lights represent indirect light, not luminous panels.
        # Only the actual fittings and the room should be visible in glass.
        if kind=='AREA':
            obj.visible_glossy=False
        obj.location=location
        obj.rotation_euler=Vector(direction).to_track_quat('-Z','Y').to_euler()
        return data
    light('午後陽光','SUN',3.8 if scene==initial else 1.1,(0,0,16),(-.55,.72,-1),.08,(1,.91,.75))
    if scene==initial:
        light('大廳天光','AREA',690,(0,.6,3.56),(0,0,-1),5,(1,.86,.69))
        for x,w in ((-7.22,2.22),(.44,6.74),(6.47,1.02)):
            pane=light('二樓柔光天窗','AREA',w*74,(x,38.55,7.04),(0,0,-1),w,(1,.97,.91))
            pane.shape='RECTANGLE'
            pane.size_y=4.14
    else:
        for d in ((-8,-4,0,4,8) if folder=='calligraphy' else (-4,0,4)):
            light('展廳漫射光','AREA',152,(0,d,3.4),(0,0,-1),3.6,(1,.84,.68))
            if folder=='calligraphy':
                light('光庭天光','AREA',235,(-4.92,d,5.48),(0,0,-1),2.85,(1.,.97,.91))
        if folder=='calligraphy':
            light('門廊洗牆燈','AREA',74,(0,10.2,3.07),(0,1,-1),1.48,(1,.8,.56))
    cache={}
    meshes={}
    info=json.loads((record.root/'scene.json').read_text())
    for lamp in info.get('optics',[]):
        origin=up.to_3x3()@Vector(lamp['origin'])
        ray=up.to_3x3()@Vector(lamp['aim'])-origin
        # Place the source just beyond the modelled baffle. The surveyed
        # hinge sits inside the black housing and cannot emit through it.
        spot=light('展牆軌道燈','SPOT',lamp['power']*21,origin+ray.normalized()*.113,
                   ray,0,lamp['color'])
        spot.shadow_soft_size=.019
        spot.spot_size=min(math.pi,2*lamp['halfAngle'])
        spot.spot_blend=lamp['penumbra']
    for n in record.nodes:
        if not n['instances']:continue
        # Cycles already shades the floor under each plant. The anonymous
        # four-vertex browser shadow plane has no opacity map in the survey.
        if n['name'].endswith('indoor-garden') and len(record.array(n,'pos'))==4:continue
        key=(n['mesh'],n['mat'])
        name=n['name'].split('/')[-1] or record.material(n)['name'] or '結構'
        if key not in meshes:
            mesh=mesh_for(n,record)
            mk=(n['mat'],bool(mesh.color_attributes))
            if mk not in cache:cache[mk]=surface(record.material(n),record,mk[1])
            mesh.materials.append(cache[mk])
            meshes[key]=mesh
        path=n['name'].split('/')
        group=path[0] if len(path)>1 else '建築與陳設'
        if group=='museum-grounds':
            group='園區・'+path[1] if len(path)>2 else '園區・景觀'
        if name.startswith(('picture-','museum-label','artwork-')):group='作品與吊掛'
        for instance in n['instances']:
            obj=bpy.data.objects.new(name,meshes[key])
            place(obj,group)
            obj.matrix_world=world(instance)
            if name.endswith('artwork-face') and not info.get('optics'):
                axis=obj.matrix_world.to_3x3().col[2].normalized()
                aim=axis*1.25+Vector((0,0,1.16))
                light('作品柔光','AREA',96,obj.matrix_world.translation+aim,-aim,.71,(1,.81,.61))
    def camera(name,matrix,angle):
        data=bpy.data.cameras.new(name)
        data.sensor_fit='VERTICAL'
        data.angle_y=math.radians(angle)
        data.clip_start=.035
        data.clip_end=950.
        obj=bpy.data.objects.new(name,data)
        place(obj,'鏡位')
        obj.matrix_world=matrix
        return obj
    scene.camera=camera(title,world(record.camera),info['fov'])
    if scene==initial:
        vista=Matrix.Translation((22,-38,31)) @ Vector((-22,47,-30)).to_track_quat('-Z','Y').to_matrix().to_4x4()
        scene.camera=camera('綠廊與前庭',vista,44)
        camera('入口前庭',up@Matrix.Translation((0,1.6,14)),55)
        camera('大廳入口',up@Matrix.Translation((0,1.6,3)),61)
        eye=up.to_3x3()@Vector((2.8,5.24,-35))
        axis=up.to_3x3()@Vector((-1.18,5.4,-38))-eye
        camera('二樓光廊',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),65)
        eye=up.to_3x3()@Vector((-3,1.56,-52.8))
        axis=up.to_3x3()@Vector((-1,3,-43))-eye
        camera('北側庭院',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),65)
        eye=up.to_3x3()@Vector((6.52,1.6,13.2))
        axis=up.to_3x3()@Vector((3.69,2.65,7.13))-eye
        camera('迎賓門廊',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),52)
    elif folder=='calligraphy':
        # Track in Blender's Z-up world, after converting both endpoints.
        eye=up.to_3x3()@Vector((-1.8,1.64,3.8))
        axis=up.to_3x3()@Vector((-3.5,1.78,2.3))-eye
        camera('西窗與光庭',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),58)
        eye=up.to_3x3()@Vector((-.60,1.63,6.98))
        axis=up.to_3x3()@Vector((2.67,1.86,3.44))-eye
        camera('書法展牆',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),57)
    print(title,len(scene.objects),len(meshes),len(cache),flush=True)

for i,(folder,name) in enumerate([('campus','01 園區與大廳'),('calligraphy','02 書法展廳'),('permanent','03 光的形跡')]):
    build(folder,name,initial if not i else bpy.data.scenes.new(name))
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type!='VIEW_3D':continue
        space=area.spaces.active
        space.overlay.show_overlays=False
        space.shading.color_type='TEXTURE'
        space.clip_end=1000
        view=space.region_3d
        view.view_perspective='CAMERA'
        view.view_camera_zoom=9
        view.view_distance=59
        view.view_rotation=initial.camera.matrix_world.to_quaternion()
        view.view_location=(0,10,0)
target.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True,relative_remap=True)
