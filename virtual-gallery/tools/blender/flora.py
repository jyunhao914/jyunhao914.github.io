"""Botanical spray studies and premultiplied-coverage material sources.

Run Blender -b -t 4 -P tools/blender/flora.py -- /path/to/Flora.blend
Append --bough to bake just the more open woodland branches.
Without options the camera renders three transparent Cycles plates. cwebp is used only for
asset encoding. The source meshes stay editable, without linked files.
"""
from pathlib import Path
from math import sin, cos, pi, exp
from mathutils import Vector
from random import Random
from tempfile import TemporaryDirectory
import bpy, sys, subprocess, shutil
out = Path(sys.argv[sys.argv.index('--')+1]).resolve()
out.parent.mkdir(exist_ok=True, parents=True)
materials = Path(__file__).resolve().parents[2] / 'materials'
webp = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"
rng = Random(302081)
rnd = rng.uniform
V = Vector
Z = V((0,0,1))
def d(a,z=0): return V((cos(a),sin(a),z))

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.render.engine="CYCLES"
scene.cycles.samples=8
scene.cycles.max_bounces=1
scene.cycles.use_denoising=False
bpy.context.preferences.filepaths.save_version=0
scene.render.film_transparent=True
scene.render.image_settings.file_format="PNG"
scene.render.image_settings.color_mode="RGBA"
scene.render.resolution_percentage=100
scene.view_settings.view_transform="Standard"
scene.world=bpy.data.worlds.new("Overcast sky")
scene.world.color=(.74,.77,.81)
bpy.ops.object.light_add(type='SUN',location=(-2,4,6))
sun=bpy.context.object
sun.rotation_euler=(.48,-.5,.15)
sun.data.energy=2.35
sun.data.angle=.48
sun.data.color=(1,.96,.82)

mat=bpy.data.materials.new("Leaf pigment • tip growth and veins")
mat.use_nodes=True
nodes=mat.node_tree.nodes
sh=nodes.get("Principled BSDF")
sh.inputs["Roughness"].default_value=.74
sh.inputs["Specular IOR Level"].default_value=.14
colour=nodes.new("ShaderNodeVertexColor")
colour.layer_name="Pigment"
colour.location=(-650,210)
mat.node_tree.links.new(colour.outputs[0],sh.inputs["Base Color"])

class Plant:
    def __init__(self,name,offset):
        self.name=name
        self.offset=offset
        self.vertices=[]
        self.faces=[]
        self.colours=[]
    def v(self,p,tone):
        self.vertices.append(tuple(p))
        self.colours.extend([*tone,1])
        return len(self.vertices)-1
    def finish(self):
        mesh=bpy.data.meshes.new(self.name)
        mesh.from_pydata(self.vertices,[],self.faces)
        mesh.color_attributes.new(name="Pigment",type='FLOAT_COLOR',domain='POINT').data.foreach_set("color",self.colours)
        mesh.materials.append(mat)
        obj=bpy.data.objects.new(self.name,mesh)
        scene.collection.objects.link(obj)
        obj.location=self.offset
        return obj
    def branch(self,p,q,r,R,pigment=(.18,.135,.08),n=5):
        axis=(q-p).normalized()
        left=axis.cross(Z).normalized()
        right=axis.cross(left)
        for center,radius in ((p,r),(q,R)):
            start=len(self.vertices)
            for j in range(n):
                a=j*2*pi/n
                self.v(center+(left*cos(a)+right*sin(a))*radius,pigment)
        for j in range(n):
            i=start+j;k=start+(j+1)%n
            self.faces.append((i-n,k-n,k,i))
    def leaf(self,p,a,l,w,tone,steps=6,fold=.31,saw=.035,curl=.12,tip=0):
        # A bent midrib, two separately rolled blades, variegated margins
        # and uneven side veins. Pale values retain the host tree's hue.
        f=d(a,rnd(-.37,.37))
        side=d(a+pi/2,rnd(-.68,.68))
        skew,phase=rnd(-.19,.19),rnd(0,2*pi)
        for j in range(steps+1):
            t=j/steps
            center=p+f*(l*t)+Z*(l*curl*sin(pi*t)-tip*t*t)+side*(skew*w*t*t)
            width=w*max(.008,sin(pi*t))**.74*(.93+.17*t)
            cols=(-1,0,1)
            for i,u in enumerate(cols):
                x=u*width*(1+(j%2)*saw+.041*sin(t*14+phase+u))
                y=-fold*abs(x)+x*.12*sin(t*8+phase)
                v=center+side*x+Z*y
                warm=(.96+.02*cos(phase))*tone
                variation=(.71+.34*t)*(.87+.13*cos(t*7+phase))*(1.33 if u==0 else .98+.08*u)
                k=self.v(v,(warm*variation,tone*variation,(.75+.13*t)*tone*variation))
                if i and j:
                    n=len(cols)
                    self.faces.append((k-n-1,k-1,k,k-n))
# The two rows match the broadleaf, willow, conifer and maple UVs.
def crown(tile,origin):
    g=Plant(["Elm","Laurel","Weeping willow","Cypress","Maple A","Maple B"][tile],origin)
    maple=tile>=4
    last=V((0,.012,0))
    n=13 if maple else 19
    lean=rnd(-.071,.071)
    for j in range(n):
        f=(j+rnd(.13,.88))/n
        p=V((lean*f+.022*sin(f*5),.045+.796*f,.018*sin(f*7)))
        g.branch(last,p,.007-.004*f,.006-.004*f)
        last=p
        sign=(-1)**j
        span=(.16+.226*sin(f*pi)**.7)*rnd(.82,1.06)-max(0,sign*p.x)
        rise=rnd(.018,.206)*(.49+.51*sin(f*pi))
        q=p+V((sign*span,rise,rnd(-.07,.09)))
        prev=p
        shoots=4 if maple else 7
        for k in range(shoots):
            t=(k+rnd(.32,1.02))/shoots
            node=p.lerp(q,t)+Z*(.028*sin(t*pi))
            node.y-=.031*sin(t*pi)
            g.branch(prev,node,.0036-.002*t,.003-.002*t)
            prev=node
            inclination=rnd(.37,1.99)*(-1)**k
            angle=(0 if sign==1 else pi)+inclination+.57*sin(f*11+t*7)
            end=node+d(angle,rnd(-.4,.4))*rnd(.025,.082)
            end.x=max(-.385,min(.385,end.x));end.y=max(.103,min(.89,end.y))
            g.branch(node,end,.002,.00096)
            if maple:
                for b in range(-3,4):
                    size=(1-.069*b*b)*rnd(.062,.098)
                    g.leaf(end,angle+b*.535,size,.171*size,rnd(.18,.76),8,.42,.31)
                continue
            pairs=8 if tile==3 else 5
            pigment=rnd(.19,.6)*(.69+.36*f)
            for i in range(pairs):
                s=(i+.87)/pairs
                at=node.lerp(end,s)
                a=angle+(-1)**i*rnd(.44,1.27)
                length=rnd(.72,1.21)*[.057,.084,.095,.068][tile]
                width=length*[.305,.244,.126,.085][tile]
                g.leaf(at,a,length,width,pigment*rnd(.68,1.22),5,.39,.11,.17,.016 if tile==2 else 0)
    # Fit the entire cluster in one cell with a mip-safe border.
    lim=max(abs(x[0]) for x in g.vertices)
    bottom=min(x[1] for x in g.vertices)
    top=max(x[1] for x in g.vertices)
    g.vertices=[(x*.474/lim,.012+.964*(y-bottom)/(top-bottom),z) for x,y,z in g.vertices]
    g.finish()

def grass(i,origin):
    g=Plant("Meadow %02d"%i,origin)
    seed=i%4==1
    base=rnd(.65,1.19)
    lean=rnd(-.18,.18)
    # Irregular narrow blades with skylight between them. Keep the seeded
    # draws stable across the plates, regardless of the thinning ratio.
    for j in range(int(65*base)):
        x=rnd(-.429,.429)
        p=V((x,.019,rnd(-.13,.13)))
        length=rnd(.27,.947)*(1-.17*abs(x))*(.89 if seed else 1)
        tip=max(-.453,min(.453,x+x*.05+lean+rnd(-.175,.175)))
        tone=rnd(.36,.87)
        bend=rnd(-.13,.19);arch=rnd(.55,1.18)
        if j%7 in (1,2,4,5):continue
        for k in range(7):
            s=k/6
            width=.0087*base*(1-s**1.47)
            center=p+V(((tip-x)*s**1.78+.5*bend*sin(s*pi),s*length+arch*.146*sin(pi*s),bend*s*s))
            for n in [-1,0,1]:
                b=tone*(.51+.49*s)*(.73 if n<0 else 1.23 if not n else 1)
                m=g.v(center+V((n*width,0,-abs(n)*width*.65)),(b*(.86+.17*s),b,b*.76))
                if n>-1 and k:g.faces.append((m-4,m-1,m,m-3))
    if seed:
        for j in range(4):
            p=V((rnd(-.2,.2),.01,.12));q=p+V((rnd(-.11,.11),rnd(.6,.89),.02))
            g.branch(p,q,.003,.001,(.44,.39,.25),4)
            for k in range(9):
                g.leaf(q.lerp(p,k*.014),pi*.5+(-1)**k*rnd(.21,.53),.044,.009,.84,4)
    g.finish()

def lamina(g,large):
    # Sculpt a v-shaped lamina. Veins are carried by the folded surface
    # rather than floating line segments. Slight ripples run into each edge.
    n,m=288,28
    for j in range(n+1):
        t=j/n
        for k in range(-m,m+1):
            x=k/m;u=abs(x)
            phase=(t-.068*u-.007*sin(8*t+2*x)+.013*x)*pi*(74 if large else 41)
            wrinkle=sin(phase)
            side=1 if x>=0 else -1
            rib=exp(-min(40,(x*57)**2))
            crease=(.5+.5*cos(phase))**7
            variegation=.027*sin(x*36+t*50)*cos(x*24-t*30)+.037*sin(18*t+6*x)
            w=(.432 if large else .389)*max(.004,sin(pi*t))**(.56 if large else .74)
            w*=1+.019*sin(t*31+side)+.016*x*wrinkle
            y=.029+1.887*t+.018*u*sin(t*pi)
            z=.047*sin(pi*t)-.119*u+.028*x*sin(12*t)+.013*wrinkle*u*u
            z+=.012*rib+.00125*crease+variegation*.076
            tone=.708+.21*t-.14*u+.46*rib+.105*crease+.179*variegation+.06*rnd(-1,1)
            b=g.v(V((-x*w+.011*sin(t*8),y,z)),(.96*tone,tone,.78*tone))
            if j and k>-m:
                a=b-2*m-1
                g.faces.append((a-1,b-1,b,a))
    g.branch(V((0,.013,.002)),V((0,.14,.012)),.009,.006,(.71,.72,.47),5)


def tropical(i,origin):
    g=Plant(["Palm","Fern","Heliconia","Ficus"][i],origin)
    if i<2:
        n=37 if i==0 else 30
        last=V((0,.014,0))
        for j in range(n):
            t=(j+.35)/n
            mid=V((.01*sin(t*7),.048+t*1.829,.011*sin(t*11)))
            g.branch(last,mid,.012-.008*t,.0115-.008*t,(.69,.65,.39))
            last=mid
            for sign in [-1,1]:
                length=(.108+.365*sin(t*pi)**.83)*rnd(.88,1.03)
                angle=(.5 if i==0 else .33)+rnd(-.1,.1)
                g.leaf(mid,angle if sign==1 else pi-angle,length,(.017 if i==0 else .029)*rnd(.73,1.14),rnd(.49,1.03),12,.47,.22 if i else .02,.14)
    else:
        lamina(g,i==2)
    g.finish()

def bough(tile,origin):
    """Wind-pruned laterals with an open window between each year's flush."""
    g=Plant(["Small leaved elm","Laurel","Willow oak"][tile],origin)
    last=V((0,-.005,0))
    drift=rnd(-.075,.075)
    # Each twig spans about a metre at inspection distance. Place the
    # leaves on alternate nodes and keep the axes visible through the gaps.
    routes=([.09,.15,.22,.33,.42,.50,.54,.63,.69,.77,.84,.90],
            [.07,.14,.23,.29,.37,.44,.49,.61,.67,.72,.79,.84,.9],
            [.06,.17,.24,.33,.41,.47,.55,.62,.70,.73,.80,.86,.92])
    for j,f in enumerate(routes[tile]):
        p=V((drift*f+.021*sin(f*7.1+tile),f*.94,.037*sin(f*6)))
        g.branch(last,p,.010-.007*f,.0085-.0062*f)
        last=p
        sign=(-1)**(j+tile)
        width=(.11+.24*sin(pi*(f-.034))**.79)*rnd(.78,1.16)-sign*p.x*.75
        lift=rnd(.042,.247)*(1-.52*f)
        q=p+V((sign*width,lift,rnd(-.09,.11)))
        bend=rnd(-.045,.058)
        prev=p
        count=round(4+8*width+rnd(-1,1))
        # Uneven flush, broadest at the outer bud. Offset smaller
        # shoots from the spine and give each its own sun exposure.
        for k in range(count):
            t=(k+rnd(.67,1))/count
            base=p.lerp(q,t)+V((.009*sin(t*6),bend*sin(t*pi),.06*sin(t*pi)))
            g.branch(prev,base,.0048-.0032*t,.0036-.0027*t)
            prev=base
            inclination=rnd(.52,1.51)*(-1)**k
            angle=(0 if sign==1 else pi)+sign*(inclination+.43*sin(f*11+t*7)+.44)
            end=base+d(angle,rnd(-.7,.7))*rnd(.023,.081)
            end.x=max(-.363,min(.363,end.x))
            end.y=max(.119,min(.87,end.y))
            g.branch(base,end,.0025,.0013)
            pigment=rnd(.245,.76)*(.72+.27*f+.15*t)
            n=rng.randint(3,5)
            for i in range(n):
                start=base.lerp(end,(i+.92)/n)
                a=angle+(-1)**i*rnd(.46,1.27)*(1-.58*i/n)
                length=rnd(.74,1.21)*[.079,.091,.097][tile]
                w=length*[.339,.246,.179][tile]
                tip=.009 if tile==2 else 0
                g.leaf(start,a,length,w,pigment*rnd(.72,1.26),8,.41,.079,.15,tip)
    lim=max(abs(x[0]) for x in g.vertices)
    top=max(x[1] for x in g.vertices)
    g.vertices=[(x*.484/lim,.005+.97*y/top,z) for x,y,z in g.vertices]
    g.finish()

if "--bough" in sys.argv:
    for i in range(3):
        bough(i,((i%2)-1,-(i//2),0))
    plates=[("bough",(0,0,5),1536,1024,3)]
else:
    for j in range(2):
        for i in range(3):crown(4+j if i==2 else j*2+i,(i-1,.0-j,0))
    for j in range(4):
        for i in range(4):grass(i+4*j,(5+i-1.5,1-j,0))
    for i in range(4):tropical(i,(10+i-1.5,0,0))

    plates=[("canopy",(0,0,5),1536,1024,3),("grass",(5,0,5),768,768,4),("fronds",(10,1,5),1536,768,4)]
cameras=[]
for name,position,w,h,width in plates:
    bpy.ops.object.camera_add(location=position)
    cam=bpy.context.object
    cam.name=name;cam.data.type='ORTHO';cam.data.ortho_scale=width
    cameras.append(cam)
scene.camera=cameras[0]
scene.render.resolution_x=1536;scene.render.resolution_y=1024
scene.render.filepath="//flora-"+plates[0][0]+".png"
scene.render.image_settings.color_mode="RGBA"
bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
with TemporaryDirectory() as scratch:
    for (name,_,w,h,_),camera in zip(plates,cameras):
        if "--grass" in sys.argv and name!="grass":continue
        scene.camera=camera
        scene.render.resolution_x=w;scene.render.resolution_y=h
        src=Path(scratch)/(name+".png")
        scene.render.filepath=str(src)
        bpy.ops.render.render(write_still=True)
        dst=materials/("flora-"+name+".webp")
        for quality in [87,77,69,54,43]:
            subprocess.run([webp,"-quiet","-m","5","-q",str(quality),"-alpha_q","69",str(src),"-o",str(dst)],check=True)
            if dst.stat().st_size<495000:break
        print("Plate",name,dst.stat().st_size)
