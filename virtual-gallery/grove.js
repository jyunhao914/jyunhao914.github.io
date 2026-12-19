// Four types of branchlet, with clear gaps between alternating pairs of leaves.
// This small shared cutout describes only the last spray of foliage. The limbs
// carrying it are built in 3D and never turn with the camera.
function sprays(T,rand){
  const canvas=document.createElement("canvas"),size=320;
  canvas.width=canvas.height=size*2;
  const ctx=canvas.getContext("2d");
  for(let tile=0;tile<4;tile++){
    ctx.setTransform(1,0,0,1,(tile%2)*size,(tile>>1)*size);
    ctx.save();ctx.beginPath();ctx.rect(4,4,size-8,size-8);ctx.clip();
    const cedar=tile===3;
    function stem(x,y,u,v,w){
      ctx.strokeStyle="#72593d";ctx.lineWidth=w;
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
    }
    const lean=(rand()-.5)*42;
    stem(160,317,160+lean,33,3);
    for(let j=0;j<19;j++){
      const t=(j+rand()*.7)/19,sign=j%2?1:-1;
      const x=160+lean*t,y=313-268*t;
      const u=x+sign*(.65+.35*rand())*(36+86*Math.sin(Math.PI*t)**.6);
      const v=Math.max(18,y-(24+rand()*48));
      stem(x,y,u,v,1.5);
      for(let k=0;k<8;k++){
        const s=(k+rand())/8,a=x+s*(u-x),b=y+s*(v-y);
        const tx=a+sign*(rand()*37-7),ty=b+(k%2?1:-1)*(12+rand()*31);
        stem(a,b,tx,ty,.82);
        const light=96+rand()*82+56*t;
        for(let n=0;n<12;n++){
          const f=n/12,c=a+f*(tx-a),d=b+f*(ty-b);
          const angle=Math.atan2(ty-b,tx-a)+(n%2?1:-1)*(.51+rand()*.94);
          const len=(cedar?22:12+tile*2)*(.53+rand()*.74);
          const dx=len*Math.cos(angle),dy=len*Math.sin(angle),w=cedar?.095:.20+rand()*.16;
          const l=Math.round(light*(.56+rand()*.54));
          ctx.fillStyle="rgb("+l+","+l+","+Math.round(l*.91)+")";
          ctx.beginPath();ctx.moveTo(c,d);
          ctx.quadraticCurveTo(c+dx*.46+dy*w,d+dy*.46-dx*w,c+dx,d+dy);
          ctx.quadraticCurveTo(c+dx*.46-dy*w,d+dy*.46+dx*w,c,d);
          ctx.fill();
        }
      }
    }
    ctx.restore();
  }
  // The atlas is linear intensity, multiplied by the seasonal crown colour.
  const tex=new T.CanvasTexture(canvas);
  tex.anisotropy=2;
  return tex;
}

export function buildGrove(T,root,{materials,textures,daylight,rand,barrier,ground,trees}){
  const V=T.Vector3,tau=2*Math.PI;
  const atlas=sprays(T,rand);
  textures.push(atlas);
  const leaves=new T.MeshBasicMaterial({map:atlas,alphaTest:.32,vertexColors:true,side:T.DoubleSide});
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  materials.push(leaves,bark);
  for(const mat of [leaves,bark]){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      // Use the same world-space bend at every shared joint of a branch.
      s.vertexShader=`
        uniform vec4 parkWind,gardenWeather;
        uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
        uniform float gardenSunPower,gardenAmbient,gardenNight;
        attribute float bend;
      `+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        float t=parkWind.w,u=dot(position.xz,parkWind.xy);
        float gust=sin(1.97*t-.74*u)+.43*sin(2.8*t+.56*u+position.y*.9);
        transformed.xz+=parkWind.xy*parkWind.z*bend*(.074*gust+.015*sin(5.1*t+position.z));
        transformed.y+=parkWind.z*bend*.026*gust;
      `);
      if(mat===bark){
        s.vertexShader="varying vec3 grainPoint;\n"+s.vertexShader.replace("#include <begin_vertex>",
          "#include <begin_vertex>\ngrainPoint=position;");
        s.fragmentShader=`
          varying vec3 grainPoint;
          uniform float gardenNight;
          float seedWood(vec2 p){
            vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
            q+=dot(q,q.yzx+33.33);
            return fract((q.x+q.y)*q.z);
          }
          float grain(vec2 p){
            vec2 i=floor(p),f=fract(p);
            f=f*f*(3.-2.*f);
            return mix(mix(seedWood(i),seedWood(i+vec2(1,0)),f.x),
              mix(seedWood(i+vec2(0,1)),seedWood(i+1.),f.x),f.y);
          }
        `+s.fragmentShader.replace("#include <color_fragment>",`
          #include <color_fragment>
          vec3 p=grainPoint;
          float lichen=grain(vec2(p.x+p.z,p.y)*5.2);
          vec2 channels=p.xz*52.+2.6*lichen;
          float longFibre=grain(vec2(channels.x+.73*channels.y,p.y*3.5));
          float split=grain(vec2(channels.y-.82*channels.x,p.y*5.1));
          float ridges=(longFibre+.72*split-.86)*(1.-smoothstep(.014,.075,length(fwidth(p))));
          float flecks=grain(channels*1.75+vec2(p.y*86.,-p.y*71.))-.5;
          ridges+=flecks*(1.-smoothstep(.004,.014,length(fwidth(p))))*.73;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.19,.20,.115),smoothstep(.52,.96,lichen)*.6);
          diffuseColor.rgb*=1.12+.95*ridges;
        `).replace("#include <opaque_fragment>",`
          outgoingLight+=vec3(.007,.010,.015)*gardenNight;
          #include <opaque_fragment>
        `);
      }else s.vertexShader=s.vertexShader.replace("#include <color_vertex>",`
        #include <color_vertex>
        vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
        vec3 pigment=mix(color,hue*dot(color,vec3(.21,.72,.07)),.41);
        float light=clamp(.25+.85*dot(normal,gardenRay),0.,1.);
        float top=.6+.4*normal.y;
        vec3 ambient=mix(vec3(.73,.84,.94),gardenSky,.46)*(.45+.43*top)*gardenAmbient;
        vec3 sun=gardenSun*gardenSunPower*(.16+.98*light);
        pigment=mix(pigment,vec3(.7,.77,.83),gardenWeather.z*top*.66);
        vColor.rgb=pigment*(ambient+sun)*(1.-.5*gardenNight);
        vColor.rgb+=gardenNight*vec3(.017,.031,.048)*(.55+.68*top)*(.67+.55*light);
      `);
    };
    mat.customProgramCacheKey=()=>mat===leaves?"grove-foliage":"grove-bark";
  }
  // Separate the garden edges for frustum culling. Every tree in a section
  // shares one indexed mesh for its wood and one for its foliage.
  const bank=()=>({p:[],n:[],uv:[],rgb:[],bend:[],idx:[]});
  const sections=new Map();
  function vertex(b,p,colour,tone,bend){
    b.p.push(p.x,p.y,p.z);
    b.rgb.push(colour.r*tone,colour.g*tone,colour.b*tone);
    b.bend.push(bend);
  }
  const wood=new T.Color(0x695d4b),up=new V(0,1,0),east=new V(1,0,0);
  function limb(g,a,b,r,R,sides,start,end){
    const axis=b.clone().sub(a).normalize(),left=axis.clone().cross(Math.abs(axis.y)>.9?east:up).normalize();
    const across=left.clone().cross(axis),base=g.bend.length;
    for(let i=0;i<sides;i++){
      const t=tau*i/sides;
      const side=left.clone().multiplyScalar(Math.cos(t)).addScaledVector(across,Math.sin(t));
      const shade=.70+rand()*.30;
      vertex(g,a.clone().addScaledVector(side,r),wood,shade*.93,start);
      vertex(g,b.clone().addScaledVector(side,R),wood,shade,end);
      const x=base+2*i,y=base+2*((i+1)%sides);
      g.idx.push(x,x+1,y,y,x+1,y+1);
    }
  }
  // A spray folds along its midrib. Varying the roll exposes the upper branches
  // from an aerial viewpoint and the sides from the paths below.
  function spray(g,base,tip,width,roll,tile,coat,tone,center,flex,curl=.19,flip=false){
    const axis=tip.clone().sub(base).normalize();
    const side=axis.clone().cross(up).normalize().applyAxisAngle(axis,roll);
    const arch=axis.clone().cross(side).multiplyScalar(width*curl);
    const j=g.bend.length,left=tile%2,bottom=1-(tile>>1);
    for(let i=-1;i<=1;i++){
      const dir=side.clone().multiplyScalar(i*width*.5);
      if(i)dir.add(arch);
      for(let top=0;top<=1;top++){
        const p=dir.clone().add(top?tip:base);
        const normal=p.clone().sub(center);
        normal.y=normal.y*.65+.45;normal.normalize();
        vertex(g,p,coat,tone*(top?1.14:.56),top?1:flex);
        g.n.push(normal.x,normal.y,normal.z);
        g.uv.push((left+.5+i*(flip?-.49:.49))*.5,(bottom+.01+top*.98)*.5);
      }
    }
    g.idx.push(j,j+1,j+2,j+2,j+1,j+3,j+2,j+3,j+4,j+4,j+3,j+5);
  }
  const palette=[0x809547,0x607b43,0x8b9b52,0x517248,0x89a05f,0x9e984c,0x5b7b4d,0x607944];
  function section(x,z){
    const b=(x<0?0:1)+(z< -18?2:0);
    if(!sections.has(b))sections.set(b,{frame:bank(),crown:bank()});
    return sections.get(b);
  }
  function plant(x,z,depth){
    const near=depth<9,far=depth>22;
    const cedar=rand()<(near?.12:.27),slender=cedar || rand()<.19;
    const h=(5.8+rand()*5.9)*(near?.91:1.09)*(cedar?1.25:1);
    const r=h*(cedar?.19:slender?.26:.32+rand()*.105);
    const y=ground(x,z),size=.022*h;
    const {frame,crown}=section(x,z);
    trees.push({x,z,radius:r,height:h});
    if(Math.abs(x)<27 && z>=-64 && z<28)barrier(x,z,size*2.4,size*2.4);
    const phase=rand()*tau,lean=(slender?.035:.091)*h;
    const trunk=new V(x,y,z),stem=trunk.clone().add(new V(Math.cos(phase)*lean,h*.78,Math.sin(phase)*lean));
    const foot=new V(x,y-(far?2:.36),z);
    const twin=!slender && Math.sin(phase)>.05;
    const low=trunk.clone().lerp(stem,twin?.12+.08*Math.cos(phase):.245);
    low.x+=size*.3;low.z-=size*.37;
    const branches=far?6:near?13:9;
    if(near){
      const flare=trunk.clone().lerp(low,.28);
      limb(frame,foot,flare,size*1.89,size*1.17,9,0,0);
      for(let k=0;k<5;k++){
        const a=k*2.4+phase,span=size*(3.6+.78*Math.cos(a*3.41));
        const u=x+span*Math.cos(a),v=z+span*Math.sin(a);
        limb(frame,flare,new V(u,ground(u,v)-.055,v),size*.56,.042,5,0,0);
      }
      limb(frame,flare,low,size*1.2,size,9,0,0);
    }else limb(frame,foot,low,size*1.4,size,5,0,0);
    const split=new V(Math.sin(phase),0,-Math.cos(phase));
    const left=stem.clone().addScaledVector(split,twin?r*.32:0);
    const right=stem.clone().addScaledVector(split,-r*.34);
    right.y-=h*.12;
    limb(frame,low,left,size*(twin?.81:1.04),size*.11,near?7:4,0,.22);
    if(twin)limb(frame,low,right,size*.71,size*.11,near?7:4,0,.22);
    const center=trunk.clone().lerp(stem,.77);
    const tint=new T.Color(cedar?0x55744a:palette[Math.floor(rand()*palette.length)]).multiplyScalar(.8+rand()*.42);
    const flat=.79+rand()*.38;
    for(let i=0;i<branches;i++){
      const f=i/(branches-1),angle=phase+i*2.40+rand()*.61;
      const az=new V(Math.cos(angle),0,Math.sin(angle)*flat);
      const spread=r*(cedar?1-.70*f:.88+.24*Math.sin(f*Math.PI)-.5*f**3);
      const leader=twin && az.dot(split)<0?right:left;
      const joint=twin?.18+.79*f:.09+.87*f;
      const start=low.clone().lerp(leader,joint);
      const elbow=start.clone().addScaledVector(az,spread*.26);
      elbow.y+=h*(cedar?.009:.045+rand()*.07)*(1-.62*f);
      const end=elbow.clone().addScaledVector(az,spread*(.21+rand()*.13));
      end.y+=h*(cedar?-.025:.023+rand()*.063)*(1-.6*f);
      const branch=size*(.45-.28*f),bend=joint*.22;
      if(near){
        limb(frame,start,elbow,branch,branch*.64,5,bend,.34);
        limb(frame,elbow,end,branch*.68,.014,4,.34,.5);
      }else limb(frame,start,end,branch,.015,3,bend,.5);
      const fans=far?3:near?5:4;
      const shade=(.44+f*.62)*(.7+rand()*.48);
      for(let k=0;k<fans;k++){
        const azimuth=angle+k*2.4+rand()*.7;
        const tip=end.clone().addScaledVector(az,spread*(.28+rand()*.23));
        tip.x+=Math.cos(azimuth)*r*.36;
        tip.z+=Math.sin(azimuth)*r*.36;
        tip.y+=h*(cedar?-.064+rand()*.19+.09*f*f:.025+rand()*.215);
        const width=r*(far?1.38:near?.86:1.14)*(.82+.38*rand());
        const tile=cedar?3:Math.floor(rand()*3);
        spray(crown,end,tip,width,(rand()-.5)*Math.PI,tile,tint,shade,center,.5,.11+rand()*.14,rand()<.5);
      }
    }
    // Evergreen leaders bear upright sprays along the trunk between the
    // drooping limbs. Keep a tapered silhouette even when looking up from below.
    if(cedar){
      for(let k=0;k<12;k++){
        const f=k/11,angle=phase+2.4*k,reach=r*(.58-.32*f);
        const bud=low.clone().lerp(stem,.21+.79*f);
        const tip=bud.clone().add(new V(Math.cos(angle)*reach,.22*h,Math.sin(angle)*reach));
        spray(crown,bud,tip,r*(1.05-.45*f),Math.sin(angle)*.6,3,tint,.66+.42*f,center,.22*(.21+.79*f));
      }
    }
  }

  // Scatter woodland in belts beyond the ring path. Leave the approach, north
  // gallery and stream clear. Local thinning opens occasional longer views.
  const occupied=[];
  for(const [inner,outer,spacing,count] of [[0,9,5.6,47],[9,22,5.5,127],[22,40,7.8,117]]){
    for(let i=0,n=0;i<count*24 && n<count;i++){
      const x=(rand()*2-1)*(21.7+outer),z=-18.55+(rand()*2-1)*(39.55+outer);
      const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
      if(d<inner || d>outer || (x> -4.9 && x<.1 && z>16 && z<35) ||
        (Math.abs(x)<6 && z> -63 && z< -55) || (x>6 && x<27 && z> -34 && z< -20))continue;
      if(occupied.some(p=>(x-p.x)**2+(z-p.z)**2<spacing**2))continue;
      occupied.push({x,z});n++;
      plant(x,z,d);
    }
  }
  // Scatter low growth along the first slopes so that a line of crowns,
  // not a hard change of material, meets the detailed stand of trees.
  foothills(T,root,materials,textures,daylight,ground,(base,rnd)=>{
    const {crown}=section(base.x,base.z);
    const coat=new T.Color(palette[Math.floor(rnd()*palette.length)]).lerp(new T.Color(0x74805c),.4);
    const h=3.4+rnd()*3.3,phase=tau*rnd();
    const center=base.clone().addScaledVector(up,.45*h);
    base.y-=h*.48;
    for(let i=0;i<4;i++){
      const a=phase+2.4*i;
      const tip=base.clone().add(new V(Math.sin(a)*h*.66,h*(.88+rnd()*.4),Math.cos(a)*h*.66));
      spray(crown,base,tip,h*1.49,Math.sin(a),i%3,coat,.76+rnd()*.42,center,.02);
    }
  });
  for(const {frame,crown} of sections.values())for(const g of [frame,crown]){
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(g.p,3));
    geo.setAttribute("color",new T.Float32BufferAttribute(g.rgb,3));
    geo.setAttribute("bend",new T.Float32BufferAttribute(g.bend,1));
    geo.setIndex(g.idx);
    if(g===crown){
      geo.setAttribute("normal",new T.Float32BufferAttribute(g.n,3));
      geo.setAttribute("uv",new T.Float32BufferAttribute(g.uv,2));
    }else geo.computeVertexNormals();
    geo.computeBoundingSphere();geo.boundingSphere.radius+=.45;
    const mesh=new T.Mesh(geo,g===crown?leaves:bark);
    mesh.name=g===crown?"woodland-canopy":"woodland-branches";
    mesh.raycast=()=>{};
    root.add(mesh);
  }
}

// The outer foothills are a single continuous surface. A periodic field of
// overlapping crowns stores local slope, openness and pigments in one texture.
// This preserves the scale of trees under the aerial camera without extending
// the individually modelled forest all the way to the horizon.
function crownRelief(T,rand){
  const size=256,n=size*size;
  const heights=new Float32Array(n),pixels=new Uint8Array(n*4);
  const at=(x,z)=>(x&255)+((z&255)<<8);
  function dome(x,z,r,height,pigment){
    for(let u=Math.floor(x-r);u<=x+r;u++)for(let v=Math.floor(z-r);v<=z+r;v++){
      const d=((u-x)**2+(v-z)**2)/(r*r);
      if(d>=1)continue;
      const i=at(u,v),h=height-r*(1-Math.sqrt(1-d));
      if(h>heights[i]){heights[i]=h;pixels[i*4+3]=pigment;}
    }
  }
  for(let i=0;i<390;i++){
    const x=rand()*size,z=rand()*size,r=6+rand()*9,h=r*(.7+.8*rand()),colour=rand()*255;
    dome(x,z,r,h,colour);
    for(let k=0;k<8;k++){
      const a=rand()*Math.PI*2,len=rand()*r;
      dome(x+len*Math.cos(a),z+len*Math.sin(a),r*(.25+.46*rand()),h+.18*r-.4*len,colour);
    }
  }
  for(let z=0;z<size;z++)for(let x=0;x<size;x++){
    const i=at(x,z),j=i*4;
    const dx=heights[at(x-1,z)]-heights[at(x+1,z)],dz=heights[at(x,z-1)]-heights[at(x,z+1)];
    const s=127/Math.sqrt(dx*dx+dz*dz+4);
    pixels[j]=128+s*dx;pixels[j+1]=128+s*dz;
    pixels[j+2]=Math.min(255,heights[i]*11);
  }
  const tex=new T.DataTexture(pixels,size,size);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.generateMipmaps=true;tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.needsUpdate=true;
  return tex;
}

function foothills(T,root,materials,textures,daylight,ground,plant){
  // Keep the distant ridges independent of changes to the paths and trees.
  let state=20364;
  const rand=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
  const geom=new T.BufferGeometry(),positions=[],uv=[],faces=[];
  const relief=crownRelief(T,rand);
  textures.push(relief);
  const rings=[17,22,26,30,34,38,42,46,50,55,60,66,72,80,90,102,115,128,143,158,174,189,206,222,242,263,282,305,335];
  const segments=160,smooth=T.MathUtils.smoothstep;
  for(const [j,d] of rings.entries()){
    for(let i=0;i<segments;i++){
      const a=i/segments*2*Math.PI,c=Math.cos(a),s=Math.sin(a);
      // Ease from the garden's long rectangle to a circular mountain skyline.
      const oval=1/Math.pow((c/(22+d))**6+(s/(40+d))**6,1/6);
      const radius=T.MathUtils.lerp(oval,28+d,smooth(d,50,175));
      const x=c*radius,z=s*radius-18.55;
      const edge=smooth(d+3*Math.sin(x*.27+z*.14)+2*Math.cos(z*.4),26,64);
      const ridge=.47+.25*Math.sin(x*.041+z*.026)+.19*Math.cos(z*.053-x*.017)+.09*Math.sin(13*a);
      const shoulder=2*Math.sin(.16*x+.045*z)+1.4*Math.sin(.17*z-.084*x);
      const rise=smooth(d,74,233)*(13+22*ridge)+smooth(d,32,82)*5;
      const height=ground(x,z)-4+edge*(8+shoulder+4*ridge+rand()*1.8+rise);
      positions.push(x,height,z);
      uv.push(x/48,z/48);
      if(j){
        const from=(j-1)*segments+i,next=(j-1)*segments+(i+1)%segments;
        faces.push(from,next,from+segments,from+segments,next,next+segments);
      }
    }
  }
  for(const row of [5,6,7,8])for(let i=0;i<segments;i++){
    if(rand()>.61)continue;
    const j=row*segments+i;
    const p=new T.Vector3().fromArray(positions,3*j);
    const q=new T.Vector3().fromArray(positions,3*(j+segments));
    plant(p.lerp(q,rand()),rand);
  }
  geom.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  geom.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geom.setIndex(faces);geom.computeVertexNormals();
  const mat=new T.MeshBasicMaterial({map:relief});
  mat.onBeforeCompile=s=>{
    Object.assign(s.uniforms,daylight.uniforms);
    s.vertexShader="varying vec3 hillNormal;varying float airDepth;\n"+s.vertexShader
      .replace("#include <project_vertex>",`#include <project_vertex>
        hillNormal=normal;airDepth=length(mvPosition.xyz);
      `);
    s.fragmentShader=`
      varying vec3 hillNormal;varying float airDepth;
      uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
      uniform float gardenSunPower,gardenAmbient,gardenNight;
      uniform vec4 gardenWeather;
    `+s.fragmentShader.replace("#include <map_fragment>",`
      vec4 detail=texture2D(map,vMapUv*.32);
      vec4 canopy=texture2D(map,vMapUv+.047*detail.rg);
      vec4 leaves=texture2D(map,vMapUv*3.4);
      vec2 slope=canopy.rg*2.-1.;
      vec3 surface=normalize(hillNormal+vec3(slope.x,.14,slope.y)*.79);
      float sun=max(0.,dot(surface,gardenRay));
      vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
      vec3 woods=mix(vec3(.036,.078,.043),vec3(.143,.181,.056),.64*canopy.a+.36*detail.a);
      woods=mix(woods,hue*dot(woods,vec3(.21,.72,.07)),.42);
      woods=mix(woods,vec3(.69,.76,.79),gardenWeather.z*.68);
      vec3 skyLight=mix(vec3(.72,.84,.94),gardenSky,.45)*gardenAmbient;
      vec3 direct=gardenSun*gardenSunPower*(.08+sun);
      float openness=(.14+.87*canopy.b+.13*detail.b)*(.52+.74*leaves.b);
      vec3 forest=woods*openness*(skyLight*.68+direct)*(1.-.58*gardenNight);
      forest+=vec3(.009,.016,.024)*openness*gardenNight;
      float haze=smoothstep(96.,365.,airDepth)*smoothstep(72.,155.,length(vMapUv*48.+vec2(0.,18.55)));
      diffuseColor.rgb=mix(forest,gardenSky*.74,haze*.69);
    `);
  };
  materials.push(mat);
  const mesh=new T.Mesh(geom,mat);
  mesh.name="woodland-foothills";mesh.raycast=()=>{};
  root.add(mesh);
}
