// Build a small linear-colour atlas from individual twigs, leaf pairs and their
// midribs. Each spray has open forks and a broken outline, even in its mipmaps.
function generator(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
}

function sprays(T){
  const canvas=document.createElement("canvas"),size=448,rand=generator(40919);
  canvas.width=size*3;canvas.height=size*2;
  const ctx=canvas.getContext("2d");
  function stem(x,y,u,v,w){
    ctx.strokeStyle="#65503a";ctx.lineWidth=w;
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(u,v);ctx.stroke();
  }
  function leaf(x,y,a,len,ratio,value){
    const dx=Math.cos(a)*len,dy=Math.sin(a)*len,w=ratio*(.65+.52*rand());
    const l=Math.min(252,Math.round(value*(.58+.67*rand()))),r=Math.round(l*(.84+rand()*.27)),b=Math.round(l*(.74+rand()*.36));
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.bezierCurveTo(x+dx*.13+dy*w,y+dy*.13-dx*w,x+dx*.64+dy*w,y+dy*.64-dx*w,x+dx,y+dy);
    ctx.quadraticCurveTo(x+dx*.47-dy*w,y+dy*.47+dx*w,x,y);
    ctx.fillStyle='rgb('+r+','+l+','+b+')';ctx.fill();
    ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+dx*.79,y+dy*.79);
    ctx.strokeStyle="rgba(255,238,178,.37)";ctx.lineWidth=.85;ctx.stroke();
  }
  for(let tile=0;tile<4;tile++){
    ctx.setTransform(1,0,0,1,(tile%2)*size,(tile>>1)*size);
    const point=tile===3,mid=size*.5,lean=(rand()-.5)*90;
    let px=mid,py=size-3;
    for(let j=0;j<15;j++){
      const t=(j+rand()*.65)/15,sign=j%2?1:-1;
      const x=mid+lean*t+17*Math.sin(t*5),y=size-20-(size-88)*t;
      stem(px,py,x,y,5-4*t);px=x;py=y;
      const span=(.61+.39*rand())*(55+114*Math.sin(Math.PI*t)**.68);
      const u=x+sign*(Math.min(span,mid-58-Math.abs(x-mid))),v=Math.max(60,y-40-63*rand());
      stem(x,y,u,v,1.9);
      const value=(100+76*t)*(.76+.46*rand());
      for(let k=0;k<7;k++){
        const s=(k+.2+rand()*.72)/7,bx=x+s*(u-x),by=y+s*(v-y);
        const tx=bx+sign*(7+rand()*24),ty=Math.max(32,Math.min(size-37,by+(k%2?1:-1)*(19+rand()*39)));
        stem(bx,by,tx,ty,1);
        const n=point?14:7+Math.round(rand()*4);
        for(let i=0;i<n;i++){
          const f=(i+rand()*.4)/n,c=bx+f*(tx-bx),d=by+f*(ty-by);
          const a=Math.atan2(ty-by,tx-bx)+(i%2?1:-1)*(.45+rand()*.92);
          const len=(point?33:18+tile*6)*(.58+.6*rand());
          leaf(c,d,a,len,point?.098:.37-tile*.046,value*(.71+.61*f));
        }
      }
    }
  }
  // Two open sprays of palmate maple leaves. The small lateral lobes are
  // distinct from the broader centre vein even when seen from under a tree.
  for(let tile=0;tile<2;tile++){
    ctx.setTransform(1,0,0,1,2*size,tile*size);
    ctx.save();ctx.beginPath();ctx.rect(3,3,size-6,size-6);ctx.clip();
    let px=224,py=size-4;
    for(let j=0;j<12;j++){
      const x=224+20*Math.sin(j*.71+tile),y=404-30*j;
      stem(px,py,x,y,5-.32*j);px=x;py=y;
      const dir=j%2===0?-1:1;
      const end=x+dir*(90+90*rand()),top=y-34-rand()*35;
      stem(x,y,end,top,2);
      for(let m=0;m<14;m++){
        const t=rand(),u=x+(end-x)*t,v=y+(top-y)*t;
        const a=Math.atan2(top-y,end-x)+(m%2?1:-1)*(.33+rand()*1.13);
        const len=12+42*rand(),X=u+len*Math.cos(a),Y=v+len*Math.sin(a);
        stem(u,v,X,Y,.94);
        ctx.save();ctx.translate(X,Y);ctx.rotate(a);
        const r=(tile?24:31)*(.71+.49*rand()),l=Math.round(112+rand()*139);
        ctx.fillStyle='rgb('+l+','+Math.round(l*(.55+rand()*.6))+','+Math.round(l*.73)+')';
        for(let i=-3;i<=3;i++){
          const side=i*.49,k=r*(1-.067*i*i);
          ctx.save();ctx.rotate(side);
          ctx.beginPath();ctx.moveTo(0,0);
          ctx.lineTo(.31*k,-k*.158);ctx.lineTo(.54*k,-k*.171);
          ctx.lineTo(.49*k,-k*.118);ctx.lineTo(.7*k,-k*.098);
          ctx.lineTo(k,0);ctx.lineTo(.58*k,.157*k);
          ctx.lineTo(.48*k,.13*k);ctx.lineTo(.32*k,.19*k);ctx.closePath();ctx.fill();
          ctx.strokeStyle="rgba(255,201,123,.41)";ctx.lineWidth=.73;
          ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(.86*k,0);ctx.stroke();ctx.restore();
        }
        ctx.restore();
      }
    }
    ctx.restore();
  }
  const tex=new T.CanvasTexture(canvas);
  // Filter coverage and radiance together. Transparent edges must not acquire
  // a black fringe when the visitor sees the crowns from above.
  tex.premultiplyAlpha=true;tex.anisotropy=2;
  return tex;
}

const shared=new WeakMap();
function treeMaterials(T,root,materials,daylight,parkShadows){
  if(shared.has(root))return shared.get(root);
  const atlas=sprays(T);
  const leaves=new T.MeshBasicMaterial({map:atlas,alphaTest:.36,vertexColors:true,side:T.DoubleSide});
  leaves.addEventListener("dispose",()=>atlas.dispose());
  const bark=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  materials.push(leaves,bark);
  for(const mat of [leaves,bark]){
    mat.onBeforeCompile=s=>{
      Object.assign(s.uniforms,daylight.uniforms);
      s.uniforms.pathLight=parkShadows;
      s.vertexShader=`
        uniform sampler2D pathLight;
        varying float lamp;
        uniform vec4 parkWind,gardenWeather;
        uniform vec3 gardenLeaf,gardenRay,gardenSun,gardenSky;
        uniform float gardenSunPower,gardenAmbient,gardenNight;
        attribute float bend;
      `+s.vertexShader.replace("#include <begin_vertex>",`
        #include <begin_vertex>
        vec2 q=position.xz+vec2(0.,19.);
        float edge=1.-smoothstep(55.,64.,max(abs(q.x),abs(q.y)));
        lamp=texture2D(pathLight,.5+q/128.).b*edge*gardenNight*exp(-.29*max(0.,position.y-.5));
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
          varying float lamp;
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
          vec2 knot=vec2(p.x+.56*p.z,p.y);
          float scale=length(fwidth(p));
          float patches=grain(knot*3.);
          float lichen=grain(vec2(p.z-.47*p.x,p.y)*5.2+patches*1.3);
          vec2 channels=p.xz*61.+3.5*patches+lichen;
          float fibre=grain(vec2(channels.x+.46*channels.y,p.y*7.7));
          float split=grain(vec2(channels.y-.52*channels.x,p.y*6.1));
          float ridges=(.76*fibre+.62*split-.69)*(1.-smoothstep(.009,.055,scale));
          float flecks=grain(channels*2.06+vec2(p.y*94.,-p.y*109.))-.5;
          ridges+=flecks*(1.-smoothstep(.003,.014,scale))*.83;
          float moss=smoothstep(.59,.94,lichen+.31*flecks);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.154,.16,.104),moss*.37);
          diffuseColor.rgb*=.83+.31*patches+.11*lichen+.88*ridges;
        `).replace("#include <opaque_fragment>",`
          outgoingLight+=vec3(.007,.010,.015)*gardenNight;
          outgoingLight+=diffuseColor.rgb*vec3(1.,.65,.37)*lamp*1.84;
          #include <opaque_fragment>
        `);
      }else{
        s.vertexShader=s.vertexShader.replace("#include <color_vertex>",`
          #include <color_vertex>
          vec3 hue=gardenLeaf/max(.04,dot(gardenLeaf,vec3(.21,.72,.07)));
          vec3 pigment=mix(color,hue*dot(color,vec3(.21,.72,.07)),.33);
          float light=clamp(.34+.77*dot(normal,gardenRay),0.,1.);
          float top=.57+.43*normal.y;
          vec3 ambient=mix(vec3(.82,.9,1.),gardenSky,.37)*(.56+.41*top)*gardenAmbient;
          vec3 sun=gardenSun*gardenSunPower*(.13+.91*light);
          pigment=mix(pigment,vec3(.7,.77,.83),gardenWeather.z*top*.66);
          vColor.rgb=pigment*(ambient+sun)*(.83-.33*gardenNight);
          vColor.rgb+=gardenNight*vec3(.024,.043,.059)*(.55+.68*top)*(.67+.55*light);
          vColor.rgb+=pigment*vec3(1.,.72,.46)*lamp*(1.17-.57*normal.y);
        `);
        s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
          vec4 twig=texture2D(map,vMapUv);
          // When grazing a spray, thin out its edge before the mip level
          // averages neighbouring twigs into a single sharp streak.
          vec2 dx=dFdx(vMapUv),dy=dFdy(vMapUv);
          float face=abs(dx.x*dy.y-dx.y*dy.x)/max(.00000001,dot(dx,dx)+dot(dy,dy));
          float openness=smoothstep(.044,.214,face);
          diffuseColor*=vec4(twig.rgb/max(.01,twig.a),twig.a*(.32+.68*openness));
        `);
      }
    };
    mat.customProgramCacheKey=()=>mat===leaves?"grove-foliage":"grove-bark";
  }
  const kit={bark,leaves};shared.set(root,kit);
  return kit;
}

// Build continuous tapered stems, anchored twigs and rolled sprays in local
// metres. A tree's crown and all its limbs agree on each joint's wind weight.
export function treeBuilder(T,root,materials,daylight,parkShadows,forecourt=false){
  const V=T.Vector3,up=new V(0,1,0),east=new V(1,0,0),tau=2*Math.PI,rand=generator(forecourt?329:5021);
  const grain=generator(9371);
  const {bark,leaves}=treeMaterials(T,root,materials,daylight,parkShadows);
  const bank=()=>({p:[],n:[],uv:[],rgb:[],bend:[],idx:[]});
  const sections=new Map();
  function section(x,z){
    const key=forecourt?0:(x<0?0:1)+(z< -18?2:0);
    if(!sections.has(key))sections.set(key,{frame:bank(),crown:bank()});
    return sections.get(key);
  }
  function vertex(g,p,colour,tone,bend){
    g.p.push(p.x,p.y,p.z);
    g.rgb.push(colour.r*tone,colour.g*tone,colour.b*tone);
    g.bend.push(bend);
  }
  function limb(g,joints,sides,wood){
    const phase=grain()*tau;
    let left;
    for(let i=0;i<joints.length;i++){
      const [point,radius,flex]=joints[i],first=g.bend.length;
      const axis=joints[Math.min(joints.length-1,i+1)][0].clone().sub(joints[Math.max(0,i-1)][0]).normalize();
      if(!left)left=axis.clone().cross(Math.abs(axis.y)>.9?east:up).normalize();
      else left.addScaledVector(axis,-left.dot(axis)).normalize();
      const across=left.clone().cross(axis);
      for(let k=0;k<sides;k++){
        const a=tau*k/sides,groove=Math.sin(5*a+phase+.36*i)+.36*Math.sin(9*a-phase);
        const r=radius*(1+.075*groove);
        const p=point.clone().addScaledVector(left,r*Math.cos(a)).addScaledVector(across,r*Math.sin(a));
        vertex(g,p,wood,.82+groove*.094+.12*grain(),flex);
        if(i){
          const x=first+k,y=first+(k+1)%sides;
          g.idx.push(x-sides,x,y-sides,y-sides,x,y);
        }
      }
    }
  }
  function spray(g,base,tip,width,roll,tile,coat,tone,center,flex,fine=false){
    // Short shoots near the trunk carry smaller leaf pairs. Keep the width
    // proportional so the leaflet pattern never smears sideways.
    width=Math.min(width,tip.distanceTo(base)*1.22);
    const axis=tip.clone().sub(base).normalize();
    const side=axis.clone().cross(up).normalize().applyAxisAngle(axis,roll);
    const arch=axis.clone().cross(side).multiplyScalar(width*(.11+rand()*.18));
    const j=g.bend.length,left=tile>3?2:tile%2,bottom=1-(tile>3?tile-4:tile>>1),flip=rand()<.5;
    const rows=fine?2:1;
    for(let row=0;row<=rows;row++)for(let i=-1;i<=1;i++){
      const f=row/rows,mid=rows===2&&row===1;
      const p=base.clone().lerp(tip,f).addScaledVector(side,width*i*(mid?.56:.45));
      if(i)p.addScaledVector(arch,.44+f*.75);
      if(mid)p.y+=width*.085;
      const normal=p.clone().sub(center).multiplyScalar(.5);
      normal.addScaledVector(axis,.28).addScaledVector(side,i*.53);
      normal.y+=.37+(mid?.31:0);normal.normalize();
      const brightness=(.51+.65*f)*(.88+rand()*.22);
      vertex(g,p,coat,tone*brightness,flex+(1-flex)*f);
      g.n.push(normal.x,normal.y,normal.z);
      g.uv.push((left+.5+i*(flip?-.498:.498))/3,(bottom+.003+f*.994)*.5);
      if(i>-1 && row){
        const n=g.bend.length-1;
        g.idx.push(n-4,n-1,n-3,n-3,n-1,n);
      }
    }
  }
  const palette=[0x748b43,0x587547,0x83944e,0x54704a,0x708548,0x847e45,0x647b48,0x5d734c];
  const horizontal=a=>new V(Math.cos(a),0,Math.sin(a));
  function plant(x,y,z,h,r,kind,depth){
    const specimen=forecourt,near=depth<8,far=depth>21,cedar=kind==="cedar",willow=kind==="willow";
    const {frame,crown}=section(x,z);
    const phase=rand()*tau,thick=h*(specimen?.033:.015+rand()*.008);
    const base=new V(x,y,z),foot=new V(x,y-(far?1:.35),z);
    const wood=new T.Color(specimen?0x655746:0x594e41).multiplyScalar(.76+rand()*.36);
    const maple=kind==="maple";
    const coat=new T.Color(maple?0xad2b21:cedar?0x526c4c:willow?0x7a904d:specimen?0x648043:palette[Math.floor(rand()*palette.length)]);
    coat.multiplyScalar(.81+rand()*.37);
    const lean=horizontal(phase),normal=horizontal(phase+Math.PI*.5);
    const crotch=specimen?.265:cedar?.19:.12+.22*rand();
    const fork=base.clone().addScaledVector(lean,h*(.01+rand()*.038));
    fork.y+=h*crotch;
    const center=base.clone().addScaledVector(lean,.063*h);center.y+=h*(cedar?.56:.66);
    const collar=[[foot,thick*(near?1.91:1.29),0]];
    if(near){
      const swell=base.clone().lerp(fork,.17);
      const knot=base.clone().lerp(fork,.51).addScaledVector(normal,.43*thick);
      collar.push([swell,thick*1.18,0],[knot,thick*.98,0]);
      for(let i=0;i<(specimen?8:4);i++){
        const dir=horizontal(phase+i*2.4),span=thick*(2.9+2.32*rand());
        const hip=swell.clone().lerp(fork,.14*rand());
        const mid=base.clone().addScaledVector(dir,.42*span);
        const end=base.clone().addScaledVector(dir,span);end.y-=.11;
        limb(frame,[[hip,thick*.61,0],[mid,thick*.46,0],[end,.027,0]],specimen?7:4,wood);
      }
    }
    const leaders=cedar||far?1:specimen?4:rand()<.6?2:1;
    const skew=.68+.34*rand();
    for(let k=0;k<leaders;k++){
      const angle=phase+k*2.4;
      const tilt=k===0?.12:.42+rand()*.17;
      const arm=horizontal(angle);
      const shoulder=fork.clone().addScaledVector(arm,r*tilt*.48);
      shoulder.y+=h*(.09+.14*rand());
      const leader=center.clone().addScaledVector(arm,r*tilt*(maple?1.19:1));
      leader.y=base.y+h*(k===0?.86:.59+.19*rand());
      const waist=thick*(k===0?1:.68);
      const trunk=k===0?collar:[];
      trunk.push([fork,waist,0]);
      if(near)trunk.push([shoulder,waist*.71,.08]);
      trunk.push([leader,waist*.09,.32]);
      limb(frame,trunk,specimen?(k===0?19:11):near?7:4,wood);
      const branches=specimen?6:far?6:Math.ceil((near?14:9)/leaders);
      for(let i=0;i<branches;i++){
        const t=(i+rand()*.5)/branches;
        const a=angle+i*2.399+rand()*.76;
        const dir=horizontal(a);
        if(k>0)dir.addScaledVector(arm,.79).normalize();
        dir.z*=skew;
        const at=near?shoulder.clone().lerp(leader,t):fork.clone().lerp(leader,.16+.84*t);
        const flex=near?.08+.24*t:.32*(.16+.84*t);
        const width=cedar?1-.73*t:.96+.09*Math.sin(t*Math.PI)-.59*t*t;
        const length=r*width*(k?.67:1)*(.73+rand()*.43);
        const turn=horizontal(a+Math.PI/2);
        const tip=at.clone().addScaledVector(dir,length*.64);
        tip.y+=h*(cedar?-.024:maple?.007+.043*rand():.01+.143*rand())*(1-.63*t);
        const elbow=at.clone().lerp(tip,.51).addScaledVector(turn,(rand()-.5)*length*.24);
        elbow.y+=length*(rand()*.17-.04);
        const radius=waist*(.42-.28*t);
        const bough=near?[[at,radius,flex],[elbow,radius*.55,.38],[tip,.009,.55]]:
          [[at,radius,flex],[tip,.012,.55]];
        limb(frame,bough,specimen?6:near?4:3,wood);
        const level=(tip.y-base.y)/h,light=(.43+.78*level)*(.74+rand()*.49);
        const shoots=specimen?6:near?2:1;
        for(let n=0;n<shoots;n++){
          const u=shoots===1?1:.24+.76*n/(shoots-1);
          const side=(n%2?-1:1)*(.45+rand()*.51);
          const bud=elbow.clone().lerp(tip,u);
          if(shoots>1){
            const fork=bud.clone();
            bud.addScaledVector(turn,r*side*(specimen?.22:.18)).addScaledVector(dir,r*.12);
            bud.y+=r*(rand()*.23-.04);
            limb(frame,[[fork,specimen?.021:.013,.38+.17*u],[bud,.004,.71]],3,wood);
          }
          const fans=specimen?4:near?3:far?3:5;
          for(let m=0;m<fans;m++){
            const az=a+2.4*m+3*side+rand()*.77,reach=horizontal(az);
            const leafSize=(specimen?.33:near?.57:far?.94:.79)*r*(.81+rand()*.38);
            const end=bud.clone().addScaledVector(dir,leafSize*.24).addScaledVector(reach,leafSize*.63);
            end.y+=leafSize*(willow?-.97+rand()*.48:maple?-.41+rand()*.71:cedar?-.67+rand()*.96:-.36+rand()*1.34);
            const tile=cedar?3:willow?2:maple?4+Math.floor(rand()*2):Math.floor(rand()*3);
            spray(crown,bud,end,leafSize*1.18,(rand()-.5)*Math.PI,tile,coat,light*(.78+.38*rand())*(maple?1.39:1),center,shoots===1?.55:.71,specimen);
          }
        }
      }
      const count=specimen?13:cedar?9:6;
      for(let i=0;i<count;i++){
        const f=i/(count-1),az=phase+i*2.4;
        const bud=(near?shoulder:fork).clone().lerp(leader,.58+.42*f);
        const rise=h*(.115+rand()*.083);
        const target=bud.clone().addScaledVector(horizontal(az),r*(.19+.2*rand()));
        target.y+=rise;
        spray(crown,bud,target,r*(cedar?.84:.68),(rand()-.5)*Math.PI,cedar?3:maple?4+i%2:i%3,coat,.81+.35*f,center,.24+.08*f,specimen);
      }
    }
  }
  function finish(){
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
  return {plant,finish,spray,section,palette};
}

export function buildGrove(T,root,{materials,textures,daylight,parkShadows,barrier,ground,trees}){
  const V=T.Vector3,up=new V(0,1,0),tau=Math.PI*2,rand=generator(730741);
  const {plant,finish,spray,section,palette}=treeBuilder(T,root,materials,daylight,parkShadows);
  const occupied=[];
  // Keep the Japanese maples separate from the outer tree belt so that
  // the existing woodland's seeded planting scheme stays intact.
  const garden=treeBuilder(T,root,materials,daylight,parkShadows,true);
  for(const [x,z,height,radius,kind] of [[7.68,10.23,3.23,1.71,"maple"],
      [10.24,-24.51,3.08,1.95,"maple"],[10.33,-29.83,4.36,1.71,"cedar"],
      [23.48,-30.22,4.56,2.41,"willow"],[-8.85,1.87,3.16,1.91,"maple"]]){
    trees.push({x,z,radius,height});
    garden.plant(x,ground(x,z),z,height,radius,kind,0);
    barrier(x,z,.48,.48);
  }
  garden.finish();
  for(const [inner,outer,spacing,count] of [[0,9,5.3,51],[9,22,5.7,120],[22,40,7.6,122]]){
    for(let i=0,n=0;i<count*24 && n<count;i++){
      const x=(rand()*2-1)*(21.7+outer),z=-18.55+(rand()*2-1)*(39.55+outer);
      const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
      if(d<inner || d>outer || (x> -4.9 && x<.1 && z>16 && z<35) ||
        (Math.abs(x)<6 && z> -63 && z< -55) || (x>6 && x<27 && z> -34 && z< -20))continue;
      if(occupied.some(p=>(x-p.x)**2+(z-p.z)**2<spacing**2))continue;
      occupied.push({x,z});n++;
      const cedar=rand()<(inner?.22:.09),slender=rand()<.14;
      const height=(5.7+rand()*6.2)*(inner?1.07:.9)*(cedar?1.24:1);
      const radius=height*(cedar?.2:slender?.27:.34+rand()*.123);
      trees.push({x,z,radius,height});
      if(Math.abs(x)<27 && z>=-64 && z<28)barrier(x,z,height*.056,height*.056);
      plant(x,ground(x,z),z,height,radius,cedar?"cedar":"oak",d);
    }
  }
  // Lower the forest edge in groups between mature trees, out past the
  // walkable verge. The long sightlines between the drifts remain open.
  for(const {x,z} of occupied){
    const d=Math.max(Math.abs(x)-21.7,z-21,-58.1-z);
    if(d<9 || d>23 || rand()<.49)continue;
    for(let k=0;k<3;k++){
      const a=rand()*tau,b=1.6+rand()*2.4,X=x+b*Math.cos(a),Z=z+b*Math.sin(a);
      if(Math.abs(X)<27 && Z>=-64 && Z<28)continue;
      const h=1.8+rand()*2.6;
      plant(X,ground(X,Z),Z,h,h*.53,"sapling",32);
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
  finish();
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
