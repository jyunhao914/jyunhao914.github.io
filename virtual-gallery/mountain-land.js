import {mountainPeaks} from "./mountain-peaks.js?v=peak172";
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

function escarpment(T,root,materials,stone){
  const p=[],uv=[],colour=[],index=[],n=184,m=169;
  const moss=new T.Color(0x6e8451),shale=new T.Color(0xb6b2a7),tone=new T.Color();
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
    const x=-128+95*i/n+.09*sin(i*23+j*71),z=-131+87*j/m+.09*cos(i*11-j*43);
    const y=mountainHeight(x,z),k=i+(n+1)*j;
    p.push(x,y,z);
    uv.push((x-.43*z)*.17,(z+.38*x-.73*y)*.17);
    if(i && j)index.push(k-n-2,k-1,k,k,k-n-1,k-n-2);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(p,3));
  geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);geo.computeVertexNormals();
  const normals=geo.attributes.normal;
  for(let k=0;k<normals.count;k++){
    const x=p[k*3],z=p[k*3+2],y=p[k*3+1];
    const stratum=sin(x*.37+z*.41+y*1.8+sin(z*.31+cos(.75*x)));
    const shade=.77+.15*stratum+.17*cos(.9*x-.36*z)+.12*sin(4*x-8*z);
    const wet=min(1,.72+abs(z+67)*.05+abs(x+71)*.024);
    const plant=smooth((normals.getY(k)+stratum*.09-.42)/.37);
    tone.copy(shale).lerp(moss,plant).multiplyScalar(shade*wet);
    colour.push(tone.r,tone.g,tone.b);
  }
  geo.setAttribute("color",new T.Float32BufferAttribute(colour,3));
  const rock=new T.MeshStandardMaterial({map:stone,vertexColors:true,roughness:.97});
  // Rock joints are measured in world units. Vertical cuts need their
  // own projection to avoid stretching the ground texture down a cliff.
  rock.onBeforeCompile=s=>{
    s.vertexShader="varying vec3 rockP,rockN;\n"+s.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\nrockP=position;rockN=normal;");
    s.fragmentShader="varying vec3 rockP,rockN;\n"+s.fragmentShader.replace("#include <map_fragment>",`
      vec3 w=pow(abs(normalize(rockN)),vec3(4.));
      w/=max(.001,w.x+w.y+w.z);
      vec3 q=rockP*.16;
      q.y+=.09*sin(rockP.x+rockP.z*.42)+.05*sin(rockP.x*1.8-rockP.z);
      vec3 mineral=texture2D(map,q.yz).rgb*w.x+texture2D(map,q.xz).rgb*w.y+texture2D(map,q.xy).rgb*w.z;
      float strata=sin(q.y*54.+8.*mineral.g+.35*q.x+2.*cos(rockP.z*.8+rockP.y*.31));
      float talus=texture2D(map,vec2(q.z+q.x,q.y)*5.32).g;
      float mossField=sin(rockP.z*.82+sin(rockP.x+rockP.y*.7))+.68*cos(rockP.x*.24+rockP.y*.38+talus*2.);
      vec3 exposed=mix(vec3(.51,.57,.60),vec3(.27,.42,.23),smoothstep(.1,1.36,mossField))*(.54+.82*talus+.07*strata);
      diffuseColor.rgb*=mineral*mix(exposed,vec3(.94),w.y);
    `);
  };
  materials.push(rock);
  const slope=new T.Mesh(geo,rock);
  slope.name="mountain-west-ridge";slope.receiveShadow=true;root.add(slope);
  // Until the detailed waterfall loads, fill its recess with a low-cost
  // rock face sampled vertically. A height grid alone spans 30 m with
  // only six rows of vertices here, stretching shadows into stripes.
  const xyz=[],faces=[],tones=[],cols=39,rows=43;
  for(let i=0;i<=cols;i++){
    const z=-79+i*24/cols,edge=abs(z+67);
    const lip=mountainHeight(-74.4,z);
    for(let j=0;j<=rows;j++){
      const t=j/rows,y=mix(8,lip-.15,t),k=xyz.length/3;
      const u=z-y*.13+.37*sin(.74*y+.3*z)+.55*cos(y*.54-.39*z);
      const seam=sin(y*1.83+z*.48+cos(u))+.53*sin(j*13.17+i*35.32);
      const joint=.53*sin(u*1.32)+.44*cos(u*3.27)+.4*sin(z*.4+y*.6);
      const thickness=2.45+joint+seam*.61-5*smooth((edge-9)/3);
      xyz.push(-71-3.45*t+thickness*smooth((1-t)*11),y,z+.13*seam);
      tone.copy(shale).lerp(moss,smooth((joint+seam*.5)*.77)).multiplyScalar(.84+.16*joint+.17*seam);
      tones.push(tone.r,tone.g,tone.b);
      if(i&&j)faces.push(k-rows-2,k-rows-1,k,k,k-1,k-rows-2);
    }
  }
  const relief=new T.BufferGeometry();
  relief.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  relief.setAttribute("color",new T.Float32BufferAttribute(tones,3));
  relief.setIndex(faces);relief.computeVertexNormals();
  const facade=new T.Mesh(relief,rock);
  facade.receiveShadow=true;slope.add(facade);
  return facade;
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

export function mountainPark(T,root,{daylight,materials,floors,stone,grain}){
  const facade=escarpment(T,root,materials,stone);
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
      facade.visible=false;
      walk=new T.Group();walk.name="mountain-walk";root.add(walk);
      illuminate=boardwalk(T,walk,materials,grain,daylight.uniforms.gardenNight);
    }
    if(walk)walk.visible=near;
    if(near)illuminate();
    return near;
  };
}
