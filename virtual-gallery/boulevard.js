// South frontage in garden-local metres. The carriageway sits 15 cm below
// the two walks. Centrelines and the tunnel mouths match boulevard-traffic.
const median=46.2,halfRoad=7.2,portal=84;

// Ground, fittings and shelter glass each occupy one draw. A sign or a
// lantern is a face in the fittings batch, not a separate scene object.
function batch(T){
  const p=[],rgb=[],kinds=[],uv=[],ix=[],colour=new T.Color();
  function quad(a,b,c,d,tint,kind=0){
    colour.set(tint);
    const i=p.length/3;
    for(const point of [a,b,c,d]){
      p.push(...point);rgb.push(colour.r,colour.g,colour.b);kinds.push(kind);
    }
    uv.push(0,0,1,0,1,1,0,1);ix.push(i,i+1,i+2,i,i+2,i+3);
  }
  function box(x,y,z,w,h,d,tint,kind){
    const a=x-w/2,b=x+w/2,c=y-h/2,e=y+h/2,f=z-d/2,g=z+d/2;
    const low=[[a,c,f],[b,c,f],[b,c,g],[a,c,g]],high=[[a,e,f],[b,e,f],[b,e,g],[a,e,g]];
    quad(...low,tint,kind);quad(...high,tint,kind);
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      quad(low[i],low[j],high[j],high[i],tint,kind);
    }
  }
  function pole(x,z,y0,y1,bottom,top,tint){
    const point=(angle,r,y)=>[x+r*Math.cos(angle),y,z+r*Math.sin(angle)];
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5,b=(i+1)*Math.PI/5;
      quad(point(a,bottom,y0),point(b,bottom,y0),point(b,top,y1),point(a,top,y1),tint);
    }
  }
  function finish(group,name,material){
    const g=new T.BufferGeometry();
    for(const [key,list,n] of [["position",p,3],["tint",rgb,3],["kind",kinds,1],["uv",uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(list,n));
    g.setIndex(ix);
    const item=new T.Mesh(g,material);
    item.name=name;item.raycast=()=>{};group.add(item);
  }
  return {quad,box,pole,finish};
}

function street(ground,parts){
  const {box,pole}=parts;
  for(const [z0,z1,k] of [[34,39,0],[39,53.4,1],[53.4,58,0]]){
    const y=k?-.15:0;
    ground.quad([-106,y,z0],[106,y,z0],[106,y,z1],[-106,y,z1],0xffffff,k);
  }
  // Solid risers where the tile bedding meets the park and shop gardens.
  for(const z of [34.11,57.89])box(0,-.249,z,212,.494,.22,0x9c988d,2);
  for(const side of [-1,1]){
    const curb=median+halfRoad*side;
    box(0,-.095,curb+side*.14,211,.185,.28,0xb3ada2,2);
    for(const x of [-69,-42,-15,15,42,69]){
      const z=curb+.66*side;
      // Tapered poles, access collars and a slender cantilever luminaire.
      box(x,.045,z,.41,.09,.41,0x807f77);
      pole(x,z,.09,.21,.165,.16,0x282f2c);
      pole(x,z,.21,.87,.13,.118,0x33403e);
      pole(x,z,.87,.93,.121,.121,0x968165);
      pole(x,z,.93,7.48,.091,.055,0x313a39);
      box(x,7.47,z-side*.91,.12,.145,2.01,0x313a39);
      box(x,7.435,z-side*2.01,.42,.134,1.02,0x263033);
      box(x,7.355,z-side*2.01,.341,.03,.923,0xffe8bc,1);
    }
    // Cut-and-cover portal. Its deep reveals swallow vehicle endpoints,
    // while the splayed wing walls retain the wooded bank at both ends.
    const x=side*(portal+11);
    box(x,6.51,median,22,1.62,24.32,0x848478,2);
    box(x,7.42,median,22.2,.22,24.66,0x54534b);
    box(x,7.75,median,22.1,.44,24.34,0x5d6544);
    box(side*105.88,2.91,median,.18,6.18,24.31,0x080a0c);
    for(const hand of [-1,1]){
      box(x,2.75,median+hand*11.23,22,5.93,1.84,0x807e70,2);
      box(side*(portal+.16),2.8,median+hand*10.34,.49,5.8,.36,0x555b54);
      box(side*(portal-.085),2.7,median+hand*8.9,.17,5.86,2.49,0x85857b,2);
      for(let i=0;i<8;i++){
        const h=7.85-i*.83;
        box(side*(portal-.69-i*1.32),h*.5-.18,median+hand*(11.98+i*.64),1.4,h,1.12,0x898377,2);
      }
      for(let n=0;n<4;n++){
        box(side*(portal+1+n*4),5.62,median+hand*5.7,1.9,.09,.24,0xfff1ce,1);
      }
      for(let n=0;n<7;n++){
        const y=.34+n*.32;
        box(side*(portal-.21),y,median+hand*7.95,.09,.32,.28,n%2?0x26251e:0xe4b952);
      }
    }
    box(side*(portal-.07),5.67,median,.29,.33,20.65,0x51554f);
    // A continuous haunch under the lintel, with tunnel lights inset
    // behind it. Leave 4.6 m of headroom at the outside edge of the road.
    for(const hand of [-1,1]){
      const bend=(i,depth,outer)=>{
        const angle=i*Math.PI/16,r=outer?1.79:1.56;
        return [side*(portal+depth),3.99+Math.sin(angle)*r,median+hand*(6.13+Math.cos(angle)*r)];
      };
      for(let j=0;j<8;j++){
        const a=bend(j,-.26),b=bend(j+1,-.26);
        parts.quad(a,b,bend(j+1,15),bend(j,15),0x525249,2);
        parts.quad(a,b,bend(j+1,-.26,true),bend(j,-.26,true),0xb1b1a6,2);
        parts.quad(bend(j,-.1),bend(j+1,-.1),[side*(portal-.1),5.68,median+hand*7.7],
          [side*(portal-.1),5.68,median+hand*7.7],0x73776d,2);
      }
      // Lane indicators sit above clear height, facing the oncoming lane.
      for(const lane of [1.8,5.4]){
        const mid=median+hand*lane;
        box(side*(portal-.27),5.96,mid,.19,.54,.62,0x101519);
        const x=side*(portal-.377);
        for(const k of [-1,1]){
          const stripe=(dz,y)=>[x,y,mid+dz*k];
          const c=side===hand?0x2abb74:0xc33520;
          const from=side===hand?0:-.155;
          parts.quad(stripe(from,5.79),stripe(.17,6.04),stripe(.109,6.094),stripe(from,5.895),c,1);
        }
      }
    }
  }
}

function shelter(parts,glass){
  const {box,quad}=parts;
  const frame=0x283635,rim=0x85735a;
  box(7,2.86,56.31,8.06,.21,2.98,frame);
  box(7,2.976,56.31,8.17,.046,3.02,rim);
  box(7,2.749,56.22,7.91,.025,2.72,0xa27851,3);
  for(const x of [3.34,5.78,8.22,10.66]){
    box(x,1.403,57.48,.098,2.79,.142,frame);
    box(x,.069,57.48,.246,.138,.27,frame);
    box(x,2.69,56.31,.071,.084,2.72,frame);
  }
  for(const x of [4.56,7,9.44]){
    box(x,2.71,55.7,1.98,.066,.083,0xffe9bd,1);
    glass.quad([x-1.18,.19,57.48],[x+1.18,.19,57.48],[x+1.18,2.73,57.48],[x-1.18,2.73,57.48],0x456566);
  }
  for(const x of [3.34,10.66]){
    glass.quad([x,.19,55.94],[x,.19,57.42],[x,2.67,57.42],[x,2.67,55.94],0x5c7172);
    box(x,1.42,55.9,.055,2.6,.077,frame);
  }
  for(const x of [5.27,7.43,9.6]){
    box(x,.237,56.86,.125,.472,.43,frame);
    box(x,.055,56.86,.26,.105,.56,frame);
    box(x,.708,57.075,.069,.61,.062,frame);
    box(x,.559,56.86,.054,.043,.53,frame);
  }
  for(let i=0;i<5;i++)box(7.43,.46,56.648+i*.101,4.92,.078,.091,0xaf8056,3);
  for(let i=0;i<3;i++)box(7.43,.729+i*.108,57.02,4.92,.098,.054,0xb7895c,3);
  box(7,2.52,54.935,7.92,.466,.108,frame);
  quad([8.71,2.31,54.877],[5.29,2.31,54.877],[5.29,2.73,54.877],[8.71,2.73,54.877],0xffffff,4);
  // Distant stop diagram behind glass and an illuminated flag at the curb.
  box(4.19,1.57,57.38,1.1,1.82,.076,frame);
  box(4.19,1.57,57.334,1,1.7,.016,0xe3ddc9);
  for(let i=0;i<3;i++){
    const x=3.87+i*.313;
    box(x,1.6,57.321,.033,1.27,.01,[0xc57a34,0x397585,0x638358][i]);
    for(let j=0;j<6;j++)box(x+.08,1.055+j*.21,57.317,.13,.026,.009,0x6b7772);
  }
  parts.pole(2.37,54.42,0,2.912,.054,.044,frame);
  box(2.37,2.57,54.42,.686,.702,.127,frame);
  quad([2.7,2.24,54.351],[2.04,2.24,54.351],[2.04,2.90,54.351],[2.7,2.90,54.351],0xffffff,5);
}

function busSign(T){
  const c=document.createElement("canvas");c.width=1024;c.height=256;
  const g=c.getContext("2d");
  g.fillStyle="#1b3737";g.fillRect(0,0,1024,256);
  g.fillStyle="#fff4d8";g.textBaseline="middle";g.textAlign="center";
  g.font="bold 75px sans-serif";g.fillText("美 術 館",274,66);
  g.font="500 53px sans-serif";g.fillText("ART MUSEUM",728,66);
  g.fillRect(500,32,3,64);
  g.fillStyle="#407c72";g.fillRect(0,128,128,128);
  g.fillStyle="#fff";g.beginPath();g.roundRect(26,145,76,83,12);g.fill();
  g.fillRect(32,225,13,12);g.fillRect(83,225,13,12);
  g.fillStyle="#407c72";g.fillRect(32,161,64,36);g.fillRect(50,150,28,6);
  for(const x of [40,88]){g.beginPath();g.arc(x,212,6,0,2*Math.PI);g.fill();}
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  return map;
}

// Three independent bands of aggregate detail, averaged into mip levels so
// road dust and paint never flicker at a grazing angle.
function aggregate(T){
  const data=new Uint8Array(256*256*4);
  let n=14792;
  for(let i=0;i<data.length;i++){n=(Math.imul(n,1664525)+1013904223)>>>0;data[i]=n>>>24;}
  const map=new T.DataTexture(data,256,256);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

const vertex=`
  #include <fog_pars_vertex>
  attribute vec3 tint;
  attribute float kind;
  varying vec3 place,eye,base;
  varying vec2 tex;
  varying float surface;
  void main(){
    place=position;base=tint;surface=kind;tex=uv;
    vec4 world=modelMatrix*vec4(position,1.);
    eye=cameraPosition-world.xyz;
    vec4 mvPosition=viewMatrix*world;
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
  }
`;

const lighting=`
  #include <fog_pars_fragment>
  varying vec3 place,eye,base;
  varying vec2 tex;
  varying float surface;
  uniform vec3 gardenSun,gardenSky,gardenRay;
  uniform vec4 gardenWeather;
  uniform float gardenSunPower,gardenNight,gardenAmbient;
  uniform sampler2D fines,stopSign,paving,timber;
  const vec3 amber=vec3(1.,.69,.37);
  float boxDistance(vec2 p,vec2 h){
    vec2 d=abs(p)-h;
    return max(d.x,d.y);
  }
  vec3 incident(vec3 n){
    float ambient=(.51+.17*n.y)*gardenAmbient;
    vec3 sky=mix(vec3(.78,.86,.98),gardenSky,.38)*ambient;
    vec3 beam=max(.0,dot(n,gardenRay))*gardenSun*gardenSunPower;
    return (sky+.72*beam)*(1.-.66*gardenNight);
  }
  vec3 lamps(vec2 p){
    float x=mod(abs(p.x)-1.5,27.)-13.5;
    float z=abs(p.y-46.2)-5.85;
    float fall=1.-smoothstep(0.,1.,length(vec2(x*.097,z*.139)));
    float stop=1.-smoothstep(0.,3.4,boxDistance(p-vec2(7.,55.7),vec2(3.7,.68)));
    float gate=1.-smoothstep(2.,10.,length(p-vec2(-2.37,33.2)));
    return gardenNight*amber*(.044+.54*fall*fall+stop*.68+gate*.32);
  }
`;

const finish=`
  rgb*=1.-.98*smoothstep(82.,96.,abs(place.x));
  float depth=length(eye);
  vec3 sky=mix(gardenSky,vec3(.62,.69,.8),.24*(1.-gardenNight));
  rgb=mix(rgb,sky*.56,(1.-exp(-max(0.,depth-26.)*.0016))*(1.-.87*smoothstep(80.,96.,abs(place.x))));
  gl_FragColor=vec4(rgb,opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
`;

// Resolution-independent paint and saw cuts. fwidth integrates subpixel
// markings into the road, particularly on a phone during aerial travel.
const surfaceShader=lighting+`
  float line(float d,float h,float fw){
    fw=max(.0001,fw);
    return max(0.,min(fw,h-d)-max(-fw,-h-d))/(2.*fw);
  }
  void main(){
    vec2 p=place.xz;
    float x=p.x,z=p.y-46.2,b=abs(z);
    vec2 fw=max(vec2(.0002),fwidth(p)*.59);
    float night=gardenNight,rain=gardenWeather.y;
    vec4 grit=texture2D(fines,p*.41);
    vec4 wear=texture2D(fines,p*.036);
    vec3 stone=texture2D(paving,p*.381).rgb;
    float grain=.56+.59*grit.r+.22*wear.g+.07*grit.b;
    float dx=mod(abs(x)-1.5,27.)-13.5;
    float pole=length(vec2(dx,b-7.86));
    float shade=1.-.51*(1.-smoothstep(.08,.59,pole));
    vec3 pigment;
    if(surface>.5){
      // Four lanes with rubber wear, patched seams and a channel next to
      // each stone kerb. Direction arrows follow right-hand traffic.
      float track=abs(mod(b,3.6)-1.8);
      float rut=1.-smoothstep(.08,.48,abs(track-.77));
      float flecks=smoothstep(.67,.96,grit.b)*.021;
      float tone=(.071+flecks+.035*wear.b+.013*stone.g)*grain;
      float gritClose=texture2D(fines,p*1.92).g;
      tone*=.86+.28*gritClose;
      tone*=1.-.18*rut-.21*smoothstep(6.72,7.14,b);
      // A dark longitudinal tar seal and narrow exposed shoulders between
      // paver runs, worn through where the wheel tracks cross the joins.
      float seal=abs(mod(b+.018*wear.r+.026*grit.r+.05,3.6)-.077);
      tone*=1.-.34*line(seal,.022,fw.y);
      pigment=vec3(.92,.96,1.)*tone;
      // A cast-iron hatch sits between the tyre tracks, clear of paint.
      vec2 hub=vec2(mod(x+4.5,27.)-13.5,b-5.4);
      float rim=length(hub);
      if(rim<.48){
        float shell=line(rim-.352,.014,max(fw.x,fw.y));
        float grid=line(mod(hub.x+hub.y,.065)-.0325,.009,fw.x+fw.y);
        grid=max(grid,line(mod(hub.x-hub.y,.065)-.0325,.009,fw.x+fw.y));
        vec3 iron=vec3(.078,.079,.068)*grain*(.64+.43*grid);
        pigment=mix(pigment,iron,line(rim,.354,max(fw.x,fw.y)));
        pigment*=1.-.61*shell;
      }
      float dash=line(mod(x+4.5,9.)-4.5,2.,fw.x);
      float white=max(line(b-3.6,.077,fw.y)*dash,line(b-6.81,.073,fw.y));
      float yellow=line(b-.135,.054,fw.y);
      float local=mod(x*sign(z)+25.+16.*step(3.6,b),50.)-25.;
      float stem=line(local+.36,1.51,fw.x)*line(track,.112,fw.y);
      float head=line(local-1.06,.88,fw.x)*line(track,.372*(1.94-local),fw.y+fw.x*.36);
      float paint=smoothstep(.013,.35,grit.g*.78+wear.g*.22)*(.74+.26*grain);
      pigment=mix(pigment,vec3(.84,.83,.73),paint*max(white,max(stem,head)));
      pigment=mix(pigment,vec3(.91,.53,.038),paint*yellow);
      if(b>6.99){
        pigment=mix(pigment,vec3(.24,.236,.211)*grain,.71);
        float drain=mod(x+5.4,12.)-6.;
        float grate=line(drain,.41,fw.x)*line(b-7.098,.098,fw.y);
        float slots=line(mod(x,.063)-.0315,.018,fw.x);
        pigment=mix(pigment,vec3(.091,.105,.107)*(.92-.85*slots),grate);
      }
      shade*=.59+.41*smoothstep(0.,.21,7.2-b);
    }else{
      // Staggered stone bond, a continuous kerbstone and beveled joints.
      float v=(b-7.2)/.48;
      float u=x/1.08+.5*mod(floor(v),2.);
      if(b<7.49){u=x/1.19;v=.45;}
      vec2 edge=(fract(vec2(u,v)+.5)-.5)*vec2(1.08,.48);
      float variation=fract(dot(floor(vec2(u,v)),vec2(.717,.391)));
      float joint=max(line(edge.x,.004,fw.x),line(edge.y,.004,fw.y));
      float bevel=max(line(edge.x-.007,.004,fw.x),line(edge.y-.007,.004,fw.y));
      pigment=vec3(.497,.459,.404)*(stone.g*.56+.61)*(.85+.19*variation+.106*grit.b);
      pigment*=1.+.13*bevel-.61*joint-.21*line(b-7.49,.012,fw.y);
      if(b<7.49)pigment*=1.2;
      // Ribbed guidance tiles and a tactile junction aligned to the gate.
      float track=b-9.12;
      if(abs(track)<.32 || (z<0.&&track>0.&&abs(x+2.37)<.32)){
        float turn=z<0.?line(x+2.37,.212,fw.x):0.;
        float band=max(line(track,.212,fw.y),turn*step(0.,track));
        vec2 local=vec2(x+2.37,track);
        vec2 groove=mod(local+.042,.084)-.042;
        float ridges=turn>.5?line(groove.x,.016,fw.x):line(groove.y,.016,fw.y);
        if(turn>.5&&abs(track)<.212)ridges=line(length(groove),.024,max(fw.x,fw.y));
        float cut=line(mod((turn>.5?local.y:local.x)+.21,.42)-.21,.005,turn>.5?fw.y:fw.x);
        vec3 guide=vec3(.627,.406,.151)*(.81+.34*ridges-.5*cut)*grain;
        pigment=mix(pigment,guide,band*.84);
      }
      if(z>0.){
        float seat=boxDistance(p-vec2(7.43,56.9),vec2(2.42,.3));
        float back=boxDistance(p-vec2(7.,57.45),vec2(3.74,.045));
        shade*=.59+.41*smoothstep(0.,.43,min(seat,back));
      }
    }
    // The shade of the roof and poles follows the garden sun.
    vec2 projection=gardenRay.xz/max(.2,gardenRay.y);
    vec2 baseToPole=vec2(dx,z-sign(z)*7.86);
    float axis=clamp(-dot(projection,baseToPole)/max(dot(projection,projection),.001),0.,7.48);
    float poleShadow=1.-smoothstep(.072,.143+.019*axis,length(baseToPole+axis*projection));
    float roofShadow=1.-smoothstep(-.13,.17,boxDistance(p+2.92*projection-vec2(7.,56.31),vec2(4.03,1.49)));
    // The concrete roof shadows the pavement at the mouth as well as the
    // distant wall. The sun angle controls how far that apron projects.
    float tunnel=smoothstep(80.,88.,abs(x+5.7*projection.x));
    vec3 light=incident(vec3(0.,1.,0.))*(1.-.91*tunnel)+lamps(p);
    light*=1.-min(.57,gardenSunPower*.5)*max(roofShadow,poleShadow)*(1.-night);
    vec3 rgb=pigment*light*shade;
    float grazing=1.-clamp(normalize(eye).y,.0,1.);
    float sheen=rain*(.14+.61*pow(grazing,4.))*(.78+.32*wear.g);
    rgb=mix(rgb,gardenSky*(.52+.13*grain),sheen);
    float gleam=exp(-abs(dx)*(.34+.32*grit.a)-abs(b-5.88)*.34);
    rgb+=amber*gleam*night*(.027+.14*rain)*grain;
    float opacity=1.;
    ${finish}
  }
`;

const detailShader=lighting+`
  void main(){
    vec3 n=normalize(cross(dFdx(place),dFdy(place)));
    vec3 v=normalize(eye);
    vec3 rgb=base;
    float opacity=1.;
    if(surface>3.5){
      vec2 uv=surface>4.5?tex*vec2(.125,.5):vec2(tex.x,.5+.5*tex.y);
      rgb=texture2D(stopSign,uv).rgb*(1.+gardenNight*.34);
    }else if(surface>.5&&surface<1.5){
      rgb*=.43+gardenNight*3.1;
    }else{
      if(surface>2.5)rgb*=.44+texture2D(timber,place.xy*.46).rgb;
      else if(surface>1.5){
        vec2 pos=abs(n.y)>.6?place.xz:vec2(place.x+place.z,place.y);
        rgb*=.54+.74*texture2D(paving,pos*.39).g;
      }
      rgb*=incident(n)+lamps(place.xz)*.47;
      rgb*=1.-.87*smoothstep(83.96,87.,abs(place.x));
    }
    #ifdef BUS_GLASS
      vec3 ray=reflect(-v,n);
      vec3 ref=mix(vec3(.066,.099,.071)*gardenAmbient,gardenSky,smoothstep(-.12,.2,ray.y));
      rgb=mix(rgb,ref,.7);
      opacity=.24+.4*pow(1.-abs(dot(n,v)),4.);
    #endif
    ${finish}
  }
`;

export function boulevard(T,root,{daylight,materials,textures,stone,grain}){
  const group=new T.Group();
  group.name="museum-boulevard";root.add(group);
  const ground=batch(T),parts=batch(T),glass=batch(T);
  street(ground,parts);
  shelter(parts,glass);
  const fines=aggregate(T),sign=busSign(T);
  textures.push(fines,sign);
  const uniforms={...T.UniformsUtils.clone(T.UniformsLib.fog),...daylight.uniforms,
    fines:{value:fines},stopSign:{value:sign},paving:{value:stone},timber:{value:grain}};
  function apply(mesh,name,shader,clear=false){
    const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:shader,
      defines:clear?{BUS_GLASS:1}:{},fog:true,side:T.DoubleSide,transparent:clear,depthWrite:!clear});
    mat.name=name;mat.forceSinglePass=true;materials.push(mat);mesh.finish(group,name,mat);
  }
  apply(ground,"boulevard-road-and-footpaths",surfaceShader);
  apply(parts,"boulevard-lights-and-shelter",detailShader);
  apply(glass,"boulevard-shelter-glass",detailShader,true);
  // Light, haze and rain uniforms are shared with the park and updated there.
  return ()=>{};
}
