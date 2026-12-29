import {mountainPeaks} from "./mountain-peaks.js?v=peak172";
import {weatherOverTerrain} from "./highlands.js?v=sky161";
// Keep the wooded slope, trunks and individual leaf clusters in the same
// air. Otherwise a dark, clear crown over a sunlit misty forest floor can
// look disconnected even where its roots are buried in the exact triangle.
export const forestAir=`
  vec4 woodlandAir(float depth,vec3 point,vec4 weather,vec3 sky,float night){
    float range=max(0.,depth-18.);
    float hollow=1.-smoothstep(11.,46.,point.y);
    // Moist air collects in the folds beyond the exposed meadow.
    float flank=mix(39.,point.x<0.?54.:82.,smoothstep(-74.,-51.,point.z));
    float inland=max(abs(point.x)-flank,max(-point.z-103.,point.z-32.));
    float distanceFog=mix(.33,1.,smoothstep(-3.,22.,inland));
    float mist=smoothstep(47.,130.,depth)*hollow;
    float density=distanceFog*(range*(.00137+range*.0000025)+mist*(.072+.38*weather.y));
    float haze=1.-exp(-density);
    vec3 air=mix(sky,vec3(.58,.68,.74),.19*(1.-night));
    return vec4(air*vec3(.42,.57,.73),haze*.94);
  }
`;
// Local metres relative to the garden entrance. The water surface, trail,
// walkable floor and terrain use one profile so adjacent pieces meet.
const {abs,min,max,sin,cos,hypot}=Math;
const clamp=t=>min(1,max(0,t));
const smooth=t=>(t=clamp(t),t*t*(3-2*t));
const mix=(a,b,t)=>a+(b-a)*t;
export function creek(t){
  return [-58+13*t,10-4.5*t*t,-67+14*t+1.35*sin(2*Math.PI*t)];
}
const channel=Array.from({length:41},(_,i)=>creek(i/40));

export const mountainTrail=[
  [-18,0,-46.7],[-48,2.5,-46.7],[-48,10.7,-63],[-48,12.5,-71.7],
  [-48,20,-88],[-65,28,-88],[-65,36,-105],[-83,44,-105],[-83,54,-84]
];
const width=1.28;
const decks=mountainTrail.map(([x,y,z])=>({x,y,z,w:width,d:width}));
decks[2]={x:-48.8,y:10.7,z:-63,w:2.08,d:width};
decks[3]={x:-49.5,y:12.5,z:-71.7,w:2.78,d:width};
decks[8]={x:-83,y:54,z:-80,w:5.25,d:5.28};
const runs=mountainTrail.slice(1).map(([x,y,z],i)=>{
  const [a,b,c]=mountainTrail[i],len=hypot(x-a,z-c),u=(x-a)/len,v=(z-c)/len;
  return {a,b,c,u,v,rise:y-b,len};
});
export function mountainFloor(x,z,r=0){
  if(x> -16-r || x< -89+r || z> -45-r || z< -107+r)return null;
  for(const p of decks)if(abs(x-p.x)<=p.w-r && abs(z-p.z)<=p.d-r)return p.y;
  for(const {a,b,c,u,v,rise,len} of runs){
    const s=(x-a)*u+(z-c)*v;
    if(s>=0 && s<=len && abs((z-c)*u-(x-a)*v)<=width-r)
      return b+rise*clamp((s-width)/(len-width*2));
  }
  return null;
}
// Coherent outcrops, split by cross cuts. Evaluate the same field
// for trail footings, tree roots and the visible height grid.
function grainAt(i,j){
  let h=Math.imul(i,1597334677)^Math.imul(j,3812015801);
  h=Math.imul(h^h>>>15,2246822519);
  return ((h^h>>>13)>>>0)/4294967296;
}
function fold(x,z){
  const i=Math.floor(x),j=Math.floor(z),u=smooth(x-i),v=smooth(z-j);
  return mix(mix(grainAt(i,j),grainAt(i+1,j),u),mix(grainAt(i,j+1),grainAt(i+1,j+1),u),v);
}
function escarpmentRelief(w,n){
  const warp=fold(w*.091,n*.081)*3.15;
  const a=w+.34*n+warp,b=n-.23*w-.6*warp;
  const spur=abs(2*fold(a*.17,b*.062)-1);
  const gully=abs(2*fold(b*.23,a*.086)-1);
  const crack=fold(.65*a,.31*b);
  return 3.3*spur-2.75*gully+1.4*crack-.91;
}
export function mountainHeight(x,z){
  const w=-x,n=-z;
  if(w<33 || n<44 || n>131 || w>128)return -5;
  const ridge=sin(x*.28+z*.19)+.73*cos(x*.13-z*.53)+.38*sin(z*.83+x*.62);
  const crag=.42*sin(x*1.38+z*.93)*cos(z*1.72)+.23*cos(x*2.19-z*.8);
  const fault=sin(z*.49+x*.3)+.6*cos(x*.74-z*.36);
  const spine=sin((n-72)*.103)*4;
  const peak=54-abs(n-80)*.52-max(0,w-88+spine)*1.23;
  const shelf=12+.42*(n-67)+.24*(w-56)+ridge*1.2+fault;
  let h=mix(shelf,peak+ridge*1.7,smooth((w-69+spine)/12))+crag;
  h=min(h,peak+ridge*1.7+crag,(w-37)*1.42+ridge,(n-45)*2.35+ridge,(131-n)*1.67+ridge);
  // Keep the watercourses and the stair cuttings at their original
  // levels. The larger spurs wrap around the south and west faces.
  if(h>3){
    const strength=smooth((h-3)/13)*(1.-smooth((w-113)/12));
    const cut=escarpmentRelief(w,n);
    const shoulder=smooth((w-76)/15)*smooth((84-n)/14);
    h+=strength*(cut*(1.21+.72*shoulder)+shoulder*(6.3*fold(w*.086,n*.073)-3.7));
  }
  // The old north cutoff exposed a 2:1 straight diagonal across the
  // valley. Carve short spurs before cutting the trail. The final outer
  // limit still joins the buried skirt with no gap below the trees.
  if(n>106 && n<127 && w<89){
    const edge=smooth((n-106)/6)*smooth((127-n)/6)*smooth((89-w)/11);
    const spur=fold(w*.19+.014*n,n*.095);
    const gully=fold(w*.48-n*.13,n*.16);
    h=min(h,(131-n)*2-4-edge*(1.08+5.3*spur+1.68*gully));
    h-=edge*(.37+1.49*gully);
  }
  // Clear the sight line over the pool between the short lookout
  // spur and the foot of the falls.
  if(x> -60 && x< -49 && z> -75 && z< -63){
    const rim=max(0,-z-71.85,z+65);
    h=min(h,10.64+rim*1.45+.52*ridge);
  }
  const cross=abs(z+67);
  const lip=43+max(0,w-76)*.72+max(0,cross-2)*.85;
  if(w>66 && cross<14){
    const cliff=mix(9.1+ridge*.5,13+ridge,max(0,min(1,(w-68)/3)))+
      (lip-13-ridge)*smooth((w-71+min(1,cross*.11)*crag)/3);
    h=mix(h,cliff+crag*smooth((cross-2)/3),smooth((w-66)/2)*smooth((14-cross)/9)*smooth((85-w)/8));
  }
  const radius=hypot((x+62)/7.6,(z+67)/5.8);
  if(radius<1.5)h=mix(8.6+1.82*smooth((radius-.93)/.12),h,smooth((radius-1.06)/.44));
  if(w<62 && w>41 && n>49 && n<71){
    let best=20,water=0;
    for(const [cx,y,cz] of channel){
      const d=(x-cx)**2+(z-cz)**2;
      if(d<best){best=d;water=y;}
    }
    const dist=Math.sqrt(best);
    const bank=water-.48+.9*smooth((dist-.69)/.71);
    h=mix(h,radius<1?min(h,bank):bank,smooth((3.6-dist)/2));
  }
  // Cut the hillside around the stair flights. Bridge the ravines rather
  // than filling them in. Stop the surrounding forest short of the deck.
  for(const {a,b,c,u,v,rise,len} of runs){
    const s=clamp(((x-a)*u+(z-c)*v)/len)*len;
    const d2=(x-a-u*s)**2+(z-c-v*s)**2;
    if(d2<36){
      const y=b+rise*clamp((s-width)/(len-2*width))-.55;
      h=min(h,y+max(0,Math.sqrt(d2)-1.65)*2);
    }
  }
  for(const i of [2,3,8]){
    const p=decks[i],edge=max(abs(x-p.x)-p.w,abs(z-p.z)-p.d);
    if(edge<6)h=min(h,p.y-.85+max(0,edge)*1.3);
  }
  return min(h,(128-w)*1.8-4,(n-44)*2.5-4,(w-33)*1.2-4,(131-n)*2-4);
}

function escarpment(T,root,materials,stone,textures,daylight){
  const p=[],uv=[],colour=[],index=[],n=184,m=169;
  const moss=new T.Color(0x70895a),shale=new T.Color(0xb6b7b1),tone=new T.Color();
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const x=-128+95*i/n+.09*sin(i*23+j*71),z=-131+87*j/m+.09*cos(i*11-j*43);
    const y=mountainHeight(x,z),k=i+(n+1)*j;
    p.push(x,y,z);
    uv.push((x-.43*z)*.17,(z+.38*x-.73*y)*.17);
    if(i && j)index.push(k-n-2,k-1,k,k,k-n-1,k-n-2);
  }
  // Exposed ledges can be vertical or overhang the slope. Root each
  // broken slab in an actual triangle vertex, not an interpolated height
  // above the surface. Keep the stair cut and the whole fall line open.
  const groundCount=p.length/3;
  let seed=71921;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<1380;i++){
    const k=Math.floor(rand()*groundCount)*3;
    const x=p[k],y=p[k+1],z=p[k+2];
    if(y<6 || x< -103 || z< -100 || x> -54 || mountainFloor(x,z,-3.3)!==null ||
       (x> -78 && x< -63 && abs(z+67)<5.4) || (x> -71 && z< -52 && z> -77 && y<15))continue;
    const split=fold(x*.204+.075*y,z*.207);
    if(split<.29)continue;
    const size=.67+1.46*rand(),angle=.31+.46*fold(.09*x,.11*z);
    const depth=size*(.67+.32*rand()),height=.29+size*(.46+.43*split);
    const tilt=.28*rand()-.08,slant=.11+.37*rand();
    const start=p.length/3;
    const corners=6;
    for(let c=0;c<corners;c++){
      const a=2*Math.PI*(c+.31*rand())/corners;
      const u=size*cos(a),v=depth*sin(a),dx=u*cos(angle)-v*sin(angle),dz=v*cos(angle)+u*sin(angle);
      const top=height-.21*dz+.29*dx+.22*(rand()-.5);
      for(let j=0;j<3;j++){
        const f=(j===0?.79:j===1?1:.62)+.21*(rand()-.5);
        const h=j===0?-height*1.09:j===1?top-slant*height:top;
        p.push(x+dx*f+h*tilt,y+h,z+dz*f-.18*h);
        uv.push((x+dx)*.24,(z+dz+h)*.24);
      }
      const t=start+3*c,l=start+3*((c+1)%corners);
      for(let j=0;j<2;j++)index.push(t+j,t+j+1,l+j,l+j,t+j+1,l+j+1);
      if(c>0 && c<corners-1)index.push(start+2,l+2,t+2,start,t,l);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  const normals=geo.attributes.normal;
  for(let k=0;k<normals.count;k++){
    const x=p[k*3],z=p[k*3+2],y=p[k*3+1];
    // Sample sky occlusion across narrow crevices and broader gullies.
    const i=k%(n+1),j=Math.floor(k/(n+1));
    let cover=0;
    if(k>=groundCount){
      const layer=(k-groundCount)%3;
      cover=layer===0?5.5:layer===1?2.3:.45;
    }else if(i>7 && i<n-7 && j>7 && j<m-7){
      const sy=3*k+1;
      for(const axis of [3,3*(n+1)]){
        for(const span of [2,7]){
          const d=axis*span;
          cover+=clamp((p[sy+d]+p[sy-d]-2*y)*.86/span);
        }
      }
    }
    const shade=(.79+.39*fold(.38*x-.23*z,.16*y+.13*z))*(1-.109*cover);
    const wet=.66+.34*clamp(abs(z+67)*.115+abs(x+71)*.038);
    const plant=smooth((normals.getY(k)+.27*fold(x*.3,z*.38)-.49)/.41);
    tone.copy(shale).lerp(moss,plant).multiplyScalar(shade*wet);
    colour.push(tone.r,tone.g,tone.b);
  }
  geo.setAttribute("color",new T.Float32BufferAttribute(colour,3));
  const rock=new T.MeshStandardMaterial({map:stone,vertexColors:true,roughness:.97});
  // Reuse the garden's shale and lichen. Project in metres on both
  // cliff faces and horizontal ledges without stretching the bedding.
  const shaleMap=textures.find(t=>t.name==="shale-color.webp") || stone;
  const lichenMap=textures.find(t=>t.name==="lichen-color.webp") || stone;
  rock.onBeforeCompile=s=>{
    const {gardenSky,gardenWeather,gardenNight}=daylight.uniforms;
    Object.assign(s.uniforms,{gardenSky,gardenWeather,gardenNight});
    weatherOverTerrain(s,gardenWeather);
    s.fragmentShader=forestAir+"uniform vec3 gardenSky;uniform vec4 gardenWeather;uniform float gardenNight;\n"+
      s.fragmentShader.replace("#include <opaque_fragment>",`
        vec4 ridgeAir=woodlandAir(length(vViewPosition),rockP,gardenWeather,gardenSky,gardenNight);
        outgoingLight=mix(outgoingLight,ridgeAir.rgb,ridgeAir.a);
        #include <opaque_fragment>
      `);
    s.uniforms.mountainShale={value:shaleMap};
    s.uniforms.mountainLichen={value:lichenMap};
    s.vertexShader="varying vec3 rockP,rockN;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nrockP=position;rockN=normal;");
    s.fragmentShader="varying vec3 rockP,rockN;\nuniform sampler2D mountainShale,mountainLichen;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      vec3 w=pow(abs(normalize(rockN)),vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 q=rockP;
      vec3 uvw=vec3(q.x+.12*q.z,q.y+.17*q.x-.08*q.z,q.z-.16*q.x);
      vec2 uv=(q.xz+q.y*vec2(.57,-.32))*.138;
      vec3 crust=texture2D(mountainLichen,uv).rgb;
      vec3 s1=uvw*vec3(.162,.24,.17);
      s1.y+=.108*(crust.g-.12)+.038*sin(.23*q.x+.48*q.z);
      vec3 shale=texture2D(mountainShale,s1.zy).rgb*w.x+
        texture2D(mountainShale,s1.xz).rgb*w.y+texture2D(mountainShale,s1.xy).rgb*w.z;
      float lamina=clamp(shale.g*22.,.08,1.9);
      float mineral=texture2D(map,uv*3.47).g;
      float grain=clamp(crust.g*5.5,.06,1.45);
      float damp=1.-smoothstep(.12,.61,abs(q.z+67.)*.065+abs(q.x+71.)*.036);
      float ledge=smoothstep(.42,.95,rockN.y+.35*grain+.15*lamina);
      float green=ledge*smoothstep(.29,1.1,grain+.23*lamina+.17*damp);
      float deep=1.-smoothstep(.17,.6,lamina);
      vec3 bed=vec3(.29,.318,.34)*(.47+.52*lamina+.25*grain)*(.95-.27*deep);
      vec3 deposits=vec3(.21,.312,.122)*(.58+.67*grain);
      diffuseColor.rgb*=mix(bed,deposits,green)*(.33+1.09*mineral)*(1.-.29*damp);
      float relief=.06*lamina+.031*grain+.021*mineral;
    `).replace("#include <normal_fragment_maps>",`
      // Derive relief in the view-space surface frame. Fade in the
      // distance to prevent sparkling seams when the camera is in motion.
      vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition);
      vec3 dx=cross(py,normal),dy=cross(normal,px);
      float det=dot(px,dx);
      vec3 dh=sign(det)*(dFdx(relief)*dx+dFdy(relief)*dy);
      float strength=1.-smoothstep(20.,108.,length(vViewPosition));
      normal=normalize(normal-strength*dh/max(abs(det),.000001));
    `);
  };
  materials.push(rock);
  const slope=new T.Mesh(geo,rock);
  slope.name="mountain-west-ridge";slope.receiveShadow=true;root.add(slope);
}

function boardwalk(T,group,materials,grain,night){
  // Local x follows a stringer, y its normal, z across the tread. Reuse
  // the same box and two instanced draws for every step, support and rail.
  const wood=[],steel=[],lights=[];
  function beam(list,x,y,z,w,h,d,u=1,v=0,pitch=0,shade=1){
    const c=cos(pitch),s=sin(pitch);
    const mat=new T.Matrix4().set(
      u*c*w,-u*s*h,-v*d,x, s*w,c*h,0,y, v*c*w,-v*s*h,u*d,z, 0,0,0,1);
    list.push([mat,shade]);
  }
  function guard(x,y,z,u,v,len,rise=0){
    const n=Math.ceil(len/1.73),pitch=Math.atan2(rise,len);
    for(let j=0;j<=n;j++){
      const t=j/n;
      beam(steel,x+u*len*t,y+rise*t+.43,z+v*len*t,.062,1.19,.062);
    }
    beam(lights,x+u*len/2,y+rise/2+.945,z+v*len/2,hypot(len,rise),.019,.086,u,v,pitch);
    for(const level of [.28,.6,1])beam(level===1?wood:steel,x+u*len/2,y+rise/2+level,z+v*len/2,
      hypot(len,rise)+.035,level===1?.078:.021,level===1?.108:.021,u,v,pitch);
  }
  for(const {a,b,c,u,v,rise,len} of runs){
    const span=len-2*width,n=Math.max(Math.ceil(rise/.175),Math.ceil(span/.34));
    for(let j=0;j<n;j++){
      const s=width+span*(j+.5)/n;
      beam(wood,a+s*u,b+rise*(j+.5)/n-.095,c+s*v,2*width,.19,span/n-.004,-v,u,0,.9+.12*sin(j*75));
    }
    for(const side of [-1,1]){
      const x=a+width*u-v*side*(width-.055),z=c+width*v+u*side*(width-.055);
      guard(x,b,z,u,v,span,rise);
      beam(steel,x+span*u/2,b+rise/2-.21,z+span*v/2,hypot(span,rise),.25,.125,u,v,Math.atan2(rise,span));
      const num=Math.ceil(span/3.4);
      for(let j=0;j<=num;j++){
        const t=j/num,y=b+rise*t-.24;
        const foot=min(y-.2,mountainHeight(x+u*span*t,z+v*span*t)-1);
        beam(steel,x+u*span*t,(y+foot)/2,z+v*span*t,.18,y-foot,.18);
      }
    }
  }
  for(const [i,{x,y,z,w,d}] of decks.entries()){
    const n=Math.ceil(d*2/.2);
    beam(steel,x,y-.19,z,2*w,.22,2*d);
    for(let j=0;j<n;j++)beam(wood,x,y-.045,z-d+2*d*(j+.5)/n,w*2,.09,2*d/n-.006,1,0,0,.91+.12*sin(j*75));
    if(!i)continue;
    for(const dx of [w-.24,.24-w])for(const dz of [d-.24,.24-d]){
      const foot=min(y-.52,mountainHeight(x+dx,z+dz)-1.5);
      beam(steel,x+dx,(y+foot)/2,z+dz,.26,y-foot,.26);
    }
    // Leave only the incoming and outgoing flights open at each landing.
    for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){
      const length=u?d:w;
      const line=(start,end)=>{
        if(end-start>.05)guard(x+u*(w-.055)+abs(v)*start,y,z+v*(d-.055)+abs(u)*start,abs(v),abs(u),end-start);
      };
      const opening=[runs[i-1],runs[i]].find((run,j)=>run && (run.u*u+run.v*v)===(j?1:-1));
      if(opening){
        const mid=u?opening.c-z:opening.a-x;
        line(-length,mid-width+.055);line(mid+width-.055,length);
      }else line(-length,length);
    }
  }
  const bulbs=new T.MeshBasicMaterial({color:0xffd398});
  const strips=new T.InstancedMesh(new T.BoxGeometry(),bulbs,lights.length);
  strips.name="mountain-handrail-light";
  lights.forEach(([matrix],i)=>strips.setMatrixAt(i,matrix));
  materials.push(bulbs);group.add(strips);
  let treads;
  for(const list of [wood,steel]){
    const m=new T.MeshStandardMaterial(list===wood?{map:grain,color:0xb08e72,roughness:.77}:
      {color:0x343a37,metalness:.31,roughness:.52});
    const rail=new T.InstancedMesh(new T.BoxGeometry(),m,list.length);
    rail.name=list===wood?"mountain-cedar":"mountain-steel";
    list.forEach(([matrix,shade],i)=>{
      rail.setMatrixAt(i,matrix);
      if(list===wood)rail.setColorAt(i,new T.Color().setScalar(shade));
    });
    if(list===wood){
      treads=m;
      m.emissive.set(0xa25d29);
    }
    rail.receiveShadow=true;group.add(rail);materials.push(m);
  }
  return ()=>{
    strips.visible=night.value>.13;
    bulbs.color.set(0xffd398).multiplyScalar(night.value*1.46);
    treads.emissiveIntensity=night.value*.065;
  };
}

export function mountainPark(T,root,{daylight,materials,floors,stone,grain,textures=[]}){
  escarpment(T,root,materials,stone,textures,daylight);
  const p=[],index=[];
  function span(x,y,z,u,v,len,rise,r){
    const k=p.length/3;
    for(const j of [0,1])for(const sign of [-1,1])
      p.push(x+u*len*j-v*r*sign,y+rise*j,z+v*len*j+u*r*sign);
    index.push(k,k+1,k+2,k+2,k+1,k+3);
  }
  for(const {x,y,z,w,d} of decks)span(x-w,y,z,1,0,w*2,0,d);
  for(const {a,b,c,u,v,rise,len} of runs)span(a+width*u,b,c+width*v,u,v,len-width*2,rise,width);
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(p,3));g.setIndex(index);
  const mat=new T.MeshBasicMaterial({side:T.DoubleSide,visible:false});
  const floor=new T.Mesh(g,mat);
  floor.name="mountain-path";root.add(floor);materials.push(mat);floors.push(floor);
  let walk,illuminate,peaks;
  return (eye)=>{
    const z=eye.z-root.position.z;
    const near=eye.x< -10 && z< -27 || eye.y>16 || z< -46 && eye.x<24;
    if(!peaks && eye.y>15 && (eye.x< -32 || z< -46)){
      mountainPeaks(T,root,{daylight,materials,stone});
      peaks=true;
    }
    if(near && !walk){
      walk=new T.Group();walk.name="mountain-walk";root.add(walk);
      illuminate=boardwalk(T,walk,materials,grain,daylight.uniforms.gardenNight);
    }
    if(walk)walk.visible=near;
    if(near)illuminate();
    return near;
  };
}
