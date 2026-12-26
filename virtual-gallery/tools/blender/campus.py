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
# Keep the previous editable file if a later survey reuses an export path.
bpy.context.preferences.filepaths.save_version=1
initial=bpy.context.scene
up=Matrix.Rotation(math.pi/2,4,'X')
def world(a):
    return up @ Matrix(np.asarray(a).reshape(4,4).T.tolist())

def granite_mesh(mesh,p,turn):
    """Convert the batched, axis-aligned floor boxes to editable cut stones.
    The same stagger, transition at the corridor and six scans as atrium-stone.js.
    Preserve the supporting slab at the bed of a 3 mm filled joint.
    """
    verts,faces,tex=[],[],[]
    door,left=turn
    def quad(points,uv):
        n=len(verts)
        verts.extend(points)
        tex.extend(uv)
        faces.append((n,n+1,n+2,n+3))
    def tile(u0,u1,v0,v1,h,rot):
        # Clip the first and last courses at the real wall or passage.
        for j in range(math.floor(v0/1.05),math.ceil(v1/1.05)):
            t=j*1.05
            c,d=max(v0,t+.0015),min(v1,t+1.05-.0015)
            shift=(j%2)*.5
            for i in range(math.floor(u0/1.85+shift),math.ceil(u1/1.85+shift)):
                x=(i-shift)*1.85
                a,b=max(u0,x+.0015),min(u1,x+1.85-.0015)
                if b<=a or d<=c:continue
                seed=(i*31+j*57+i*j*13)%251
                scan=math.floor(((seed+17)*(seed+71)%251)*6/251)
                offset=((seed+37)*(seed+3)%251)/251
                corners=[(a,c),(a,d),(b,d),(b,c)]
                if rot:corners.reverse()
                def slab_face(y):
                    return [(v+left,y,u+door) if rot else (u,y,v) for u,v in corners]
                uv=[(.018+.65*offset+(u-x)*.306/1.85,(scan+.5)/6-.0755+(v-t)*.151/1.05) for u,v in corners]
                top=slab_face(h)
                lower=slab_face(h-.0016)
                quad(top,uv)
                for k in range(4):
                    l=(k+1)%4
                    quad([top[l],top[k],lower[k],lower[l]],[uv[l],uv[k],uv[k],uv[l]])
    for box in p.reshape(-1,24,3):
        x0,y0,z0=map(float,box.min(axis=0))
        x1,y,z1=map(float,box.max(axis=0))
        if z1>door:tile(x0,x1,max(door,z0),z1,y,False)
        if z0<door:tile(z0-door,min(z1,door)-door,x0-left,x1-left,y,True)
        top=[(x0,y-.0016,z0),(x0,y-.0016,z1),(x1,y-.0016,z1),(x1,y-.0016,z0)]
        bottom=[(x,y0,z) for x,_,z in top]
        uv=[(.1,.03),(.1,.128),(.4,.128),(.4,.03)]
        quad(top,uv)
        quad(bottom[::-1],uv)
        for k in range(4):
            quad([top[k-1],bottom[k-1],bottom[k],top[k]],uv)
    mesh.from_pydata(verts,[],faces)
    layer=mesh.uv_layers.new(name="UVMap",do_init=False)
    layer.uv.foreach_set("vector",np.asarray(tex,dtype=np.float32).ravel())
    mesh.update()
    return mesh

def mesh_for(node,record):
    mesh=bpy.data.meshes.new(node['name'].split('/')[-1] or '結構')
    p=record.array(node,'pos')
    if 'courseTurn' in record.material(node):
        return granite_mesh(mesh,p,record.material(node)['courseTurn'])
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
    if a['name']=='woodland-foothills':rgba=[.021,.047,.022,1.]
    if 'courseTurn' in a:rgba=[.264,.278,.286,1.]
    mat.diffuse_color=rgba
    bs.inputs['Base Color'].default_value=rgba
    bs.inputs['Roughness'].default_value=a.get('rough',.74)
    bs.inputs['Metallic'].default_value=a.get('metal',0)
    bs.inputs['Alpha'].default_value=a.get('alpha',1)
    if a["name"] in ("gallery-light-lens","gallery-light-reflector"):
        source=nodes.new('ShaderNodeObjectInfo')
        source.location=(-380,-310)
        link(source.outputs['Color'],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=5.5 if a["name"]=="gallery-light-lens" else .84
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
                       'museum-reflective-glazing','museum-lifted-glass-gallery','lobby-skylight-laminated-panes')
            or (a['name']=='lobby-corridor-door' and 'rough' not in a and a['alpha']==1)):
        bs.inputs['Base Color'].default_value=(.9,.94,.91,1)
        bs.inputs['Alpha'].default_value=1
        bs.inputs['Metallic'].default_value=1
        bs.inputs['Roughness'].default_value=.073
        glass=new('ShaderNodeBsdfTransparent',-360,425)
        glass.inputs[0].default_value=(.955,.985,.976,1.)
        fresnel=new('ShaderNodeFresnel',-360,660)
        # Air on both sides of this thin sheet. Cycles inverts eta for
        # back faces, which otherwise makes the roof mirror the whole room.
        geom=new('ShaderNodeNewGeometry',-965,760)
        ior=new('ShaderNodeMath',-648,760)
        ior.operation='MULTIPLY_ADD'
        link(geom.outputs['Backfacing'],ior.inputs[0])
        ior.inputs[1].default_value=1./1.52-1.52
        ior.inputs[2].default_value=1.52
        link(ior.outputs[0],fresnel.inputs['IOR'])
        blend=new('ShaderNodeMixShader',280,420)
        link(fresnel.outputs[0],blend.inputs[0])
        link(glass.outputs[0],blend.inputs[1])
        link(bs.outputs[0],blend.inputs[2])
        output=nodes.get('Material Output')
        output.location=(580,420)
        link(blend.outputs[0],output.inputs['Surface'])
        return mat
    foliage=a['name'] in ('woodland-canopy','court-canopy','court-understory','distant-timber')
    src=None
    if a.get('file') and a['name'] not in ('central-highlands','woodland-foothills'):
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
        if 'courseTurn' in a:
            base=new('ShaderNodeMixRGB',-150,395)
            base.blend_type='ADD'
            base.inputs[0].default_value=1.
            base.inputs[2].default_value=(.022,.022,.022,1.)
            link(pigment,base.inputs[1])
            pigment=base.outputs[0]
            for key,y in (('relief',-780),('polish',-375)):
                if not a.get(key):continue
                scan=new('ShaderNodeTexImage',-845,y)
                img=bpy.data.images.load(str(record.root/a[key]),check_existing=True)
                img.colorspace_settings.name='Non-Color'
                if not img.packed_file:img.pack()
                scan.image=img
                if key=='relief':
                    norm=new('ShaderNodeNormalMap',-372,y)
                    norm.inputs['Strength'].default_value=.128
                    link(scan.outputs[0],norm.inputs['Color'])
                    link(norm.outputs[0],bs.inputs['Normal'])
                else:
                    wear=new('ShaderNodeMath',-372,y)
                    wear.operation='MULTIPLY_ADD'
                    wear.inputs[1].default_value=.33
                    wear.inputs[2].default_value=.023
                    link(scan.outputs[0],wear.inputs[0])
                    link(wear.outputs[0],bs.inputs['Roughness'])
        link(pigment,bs.inputs['Base Color'])
        if a['name']=='upper-label':
            link(pigment,bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value=.26
        if foliage:
            # Represent the wrap light of thin backlit leaflets.
            link(pigment,bs.inputs['Emission Color'])
            bs.inputs['Emission Strength'].default_value=.46
            bs.inputs['Specular IOR Level'].default_value=.07
    if a['name'] in ('woodland-foothills','central-highlands','pavilion-standing-seam'):
        # Foliage on the slope and subtle surface roll on the roof use
        # object-space distances, never the bounds of the complete scene.
        zinc=a['name']=='pavilion-standing-seam'
        coord=new('ShaderNodeTexCoord',-1540,-320)
        noise=new('ShaderNodeTexNoise',-1300,-320)
        link(coord.outputs['Object'],noise.inputs['Vector'])
        noise.inputs['Scale'].default_value=3.0 if zinc else .34
        noise.inputs['Detail'].default_value=4.5
        noise.inputs['Roughness'].default_value=.63
        bump=new('ShaderNodeBump',-734,-320)
        bump.inputs['Strength'].default_value=.21 if zinc else .44
        bump.inputs['Distance'].default_value=.0036 if zinc else .48
        link(noise.outputs['Fac'],bump.inputs['Height'])
        link(bump.outputs[0],bs.inputs['Normal'])
        if zinc:
            link(noise.outputs['Fac'],bs.inputs['Roughness'])
            bs.inputs['Metallic'].default_value=.41
        else:
            bs.inputs['Roughness'].default_value=.92
            bs.inputs['Specular IOR Level'].default_value=.04
            tint=new('ShaderNodeMixRGB',-962,-362)
            tint.inputs[1].default_value=(.13,.18,.21,1.)
            tint.inputs[2].default_value=(1.12,1.31,1.05,1.)
            link(noise.outputs['Fac'],tint.inputs[0])
            base=bs.inputs['Base Color']
            pigment=multiply(-459,tint.outputs[0],base.links[0].from_socket if base.is_linked else None)
            link(pigment,base)
    if a['name'] in ('central-highlands','woodland-foothills','distant-timber'):
        # Fade into scattered skylight by actual path length. Keep the
        # transparent parts of leaf cards clear, including in reflections.
        ray=new('ShaderNodeLightPath',-980,950)
        depth=new('ShaderNodeMath',-692,950)
        depth.operation='MULTIPLY'
        depth.inputs[1].default_value=-.00113
        link(ray.outputs['Ray Length'],depth.inputs[0])
        reach=new('ShaderNodeMath',-452,950)
        reach.operation='EXPONENT'
        link(depth.outputs[0],reach.inputs[0])
        mist=new('ShaderNodeMixRGB',-193,935)
        link(reach.outputs[0],mist.inputs[0])
        mist.inputs[1].default_value=(.22,.33,.465,1.)
        mist.inputs[2].default_value=(0,0,0,1.)
        link(mist.outputs[0],bs.inputs['Emission Color'])
        bs.inputs['Emission Strength'].default_value=1.
        base=bs.inputs['Base Color']
        color=new('ShaderNodeMixRGB',-167,646)
        link(reach.outputs[0],color.inputs[0])
        color.inputs[1].default_value=(0,0,0,1.)
        if base.is_linked:link(base.links[0].from_socket,color.inputs[2])
        else:color.inputs[2].default_value=rgba
        link(color.outputs[0],base)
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
        # Six overlapping asymmetric washes behind the brass installation.
        # Keep the emitters under the rake of the south roof.
        for i in range(6):
            x=-13.95+(4.5+i)*21.7/13
            y=7.46+1.36*(4.5+i)/13
            z=5.90+.34*x+.64
            light('南窗背牆洗光','AREA',21,(x,2.39-z,y-.14),(.055,.29,-1),.31,(1,.76,.52))
            fill=light('南窗黃銅反光','AREA',22,(x,.54-z,y-.19),(0,.65,-1),1.20,(1,.86,.71))
            fill.shape='RECTANGLE'
            fill.size_y=.07
        light('大廳天光','AREA',468,(0,.6,3.56),(0,0,-1),5,(1,.94,.88))
        for x,z,aim in ((2.72,4.35,(2.86,.68,-1.81)),(2.72,6.98,(-2.15,.21,-1.87)),
                        (2.77,9.13,(0,1.1,-2.42))):
            wash=light('入口展牆','AREA',85,(x,z,3.14),aim,.62,(1,.84,.64))
            wash.shape='DISK'
        for x,z,h,w,d in ((4.77,.94,.315,.024,2.316),(-3.23,-3.57,.252,3.062,.022)):
            cove=light('椅下燈槽','AREA',1.9,(x,-z,h),(0,0,-1),w,(1,.62,.31))
            cove.shape='RECTANGLE'
            cove.size_y=d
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
    has_tracks=any(not lamp.get('aisle') for lamp in info.get('optics',[]))
    for lamp in info.get('optics',[]):
        origin=up.to_3x3()@Vector(lamp['origin'])
        ray=up.to_3x3()@Vector(lamp['aim'])-origin
        # Place the source just beyond the modelled baffle. The surveyed
        # hinge sits inside the black housing and cannot emit through it.
        aisle=lamp.get('aisle')
        spot=light('通廊照明' if aisle else '展牆軌道燈','SPOT',lamp['power']*(2.5 if aisle else 21),
                   origin if aisle else origin+ray.normalized()*.113,ray,0,lamp['color'])
        spot.shadow_soft_size=.019
        spot.spot_size=min(math.pi,2*lamp['halfAngle'])
        spot.spot_blend=lamp['penumbra']
    for n in record.nodes:
        if not n['instances']:continue
        # Cycles already shades the floor under each plant. The anonymous
        # four-vertex browser shadow plane has no opacity map in the survey.
        if n['name'].endswith('indoor-garden') and len(record.array(n,'pos'))==4:continue
        # Screen-space pools and soft label shadows have no physical
        # backing. In Cycles these are cast by the lamps and labels.
        a=record.material(n)
        if a['name']=='lobby-wall-spill' or (a['name']=='museum-label' and 'rough' not in a and not a.get('file')):continue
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
        for i,instance in enumerate(n['instances']):
            obj=bpy.data.objects.new(name,meshes[key])
            place(obj,group)
            obj.matrix_world=world(instance)
            if 'radiance' in n:obj.color=(*n['radiance'][i],1.)
            if name.endswith('artwork-face') and not has_tracks:
                axis=obj.matrix_world.to_3x3().col[2].normalized()
                aim=axis*1.25+Vector((0,0,1.16))
                light('作品柔光','AREA',96,obj.matrix_world.translation+aim,-aim,.71,(1,.81,.61))
    def camera(name,matrix,angle):
        data=bpy.data.cameras.new(name)
        data.sensor_fit='VERTICAL'
        data.angle_y=math.radians(angle)
        data.clip_start=.035
        data.clip_end=3500.
        obj=bpy.data.objects.new(name,data)
        place(obj,'鏡位')
        obj.matrix_world=matrix
        return obj
    scene.camera=camera(title,world(record.camera),info['fov'])
    if scene==initial:
        vista=Matrix.Translation((22,-38,31)) @ Vector((-22,47,-30)).to_track_quat('-Z','Y').to_matrix().to_4x4()
        scene.camera=camera('綠廊與前庭',vista,44)
        eye=up.to_3x3()@Vector((-3.54,3.58,15.5))
        axis=up.to_3x3()@Vector((-2.24,5.89,5.45))-eye
        camera('南側展窗',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),58)
        eye=up.to_3x3()@Vector((-3.18,1.32,-2.14))
        axis=up.to_3x3()@Vector((-5,1,-3.48))-eye
        camera('大廳綠意',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),55)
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
        for label,pos,aim,fov in [('山林與展館',(1,14,40.9),(0,7.75,-18.1),49),
                                  ('大廳石材',(.22,1.58,4.58),(-.7,1.5,-4.11),61),
                                  ('閱讀角',(3.83,1.09,2.42),(5.17,.5,1.71),45)]:
            eye=up.to_3x3()@Vector(pos)
            axis=up.to_3x3()@Vector(aim)-eye
            camera(label,Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),fov)
    elif folder=='calligraphy':
        eye=up.to_3x3()@Vector((2.63,3.26,-.30))
        axis=up.to_3x3()@Vector((2.98,3.29,-.82))-eye
        camera('掛軸與織錦',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),52)
        eye=up.to_3x3()@Vector((2.12,1.65,4.54))
        axis=up.to_3x3()@Vector((1.88,2.60,1.05))-eye
        camera('燈下觀書',Matrix.Translation(eye)@axis.to_track_quat('-Z','Y').to_matrix().to_4x4(),54)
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
        space.clip_end=3500
        view=space.region_3d
        view.view_perspective='CAMERA'
        view.view_camera_zoom=9
        view.view_distance=59
        view.view_rotation=initial.camera.matrix_world.to_quaternion()
        view.view_location=(0,10,0)
target.parent.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True,relative_remap=True)
