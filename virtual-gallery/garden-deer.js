import {animalFinish} from "./fauna-finish.js?v=alive137";
// Sika deer, in metres. The coat map follows each flank from the white
// rump to the shoulder. Keep stationary hoof tips on the meadow plane.
const {sin,cos,PI,max,min,hypot,atan2,abs}=Math,tau=2*PI;
function coat(T,textures){
  const w=512,h=256,bytes=new Uint8Array(w*h*4);
  let seed=421;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const spots=[];
  for(let j=0;j<6;j++)for(let i=0;i<14;i++){
    if(rand()<.24)continue;
    const x=(i+rand()*.5+.2+(j%2)*.39)/14;
    spots.push([x,.303+.106*j+.127*sin(x*3.1)+.073*rand(),.012+.009*rand()]);
  }
  for(let i=0;i<w*h;i++){
    const x=(i%w)/w,y=Math.floor(i/w)/h;
    let fill=0;
    for(const [u,v,r] of spots){
      const d=((x-u)**2+(.42*(y-v))**2)/(r*r) + .16*sin(238*x+61*y) + .18*rand();
      fill=max(fill,min(1,1.45-d));
    }
    const grain=(.85+.15*rand())*(.89+.11*sin(y*PI)+.055*sin(42*y+.9*sin(x*12))+.051*cos(y*7+x*10));
    // Pale ventral surface and irregular saddle transition.
    fill=max(fill,.9*T.MathUtils.smoothstep(.31+.042*sin(7*x)-y,.02,.3));
    bytes.set([grain*(186+69*fill),grain*(103+132*fill),grain*(52+159*fill),255],i*4);
  }
  // Brush the boundary of the pale spots back in the coat direction.
  for (let j=0;j<32000;j++){
    const x=12+Math.floor((w-13)*rand()),y=7+Math.floor((h-14)*rand());
    const dl=4+rand()*8, slope=(y/h-.84)*.39+.12*sin(.031*x)+.18*rand();
    const gain=.74+.47*rand();
    for(let k=1;k<dl;k++){
      const t=(1-k/dl)*.66;
      const idx=4*(x-k+Math.round(y+slope*k)*w);
      for(let c=0;c<3;c++)bytes[idx+c]=min(255,(1-t)*bytes[idx+c]+t*gain*bytes[4*(x+w*y)+c]);
    }
  }
  const map=new T.DataTexture(bytes,w,h);textures.push(map);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

function sika(T,stag,fur,hide){
  const V=(...a)=>new T.Vector3(...a),c=new T.Color();
  const chestnut=stag?0x9f603d:0xc58251,pale=0xe1c5a0,deep=0x674031;
  const animal=new T.Group();
  animal.name=stag?"sika-stag":"sika-doe";
  let positions=[],colors=[],uv=[],index=[];
  const count=()=>positions.length/3;
  function loft(rows,paint,n=12,axis){
    const line=rows.map(a=>V(...a));
    for(let j=0;j<rows.length;j++){
      const [x,y,z,w,h]=rows[j];
      const dir=axis||line[min(j+1,line.length-1)].clone().sub(line[max(0,j-1)]).normalize();
      const cross=abs(dir.z)>.88?V(0,1,0):V(0,0,1);
      const a=cross.cross(dir).normalize(),b=dir.clone().cross(a);
      for(let k=0;k<n;k++){
        const t=k*tau/n,u=cos(t),v=sin(t),id=count();
        const p=V(x,y,z).addScaledVector(a,w*u).addScaledVector(b,(h??w)*v);
        const color=typeof paint==="function"?paint(u,v,j):paint;
        c.set(color).multiplyScalar(.895+.082*u+.032*sin(14.1*x+11*y));
        positions.push(p.x,p.y,p.z);colors.push(c.r,c.g,c.b);
        uv.push((x+.658)/1.247,(u+1)*.5);
        if(j){
          const m=k===n-1?id-n+1:id+1;
          index.push(id-n,m-n,id,m-n,m,id);
        }
      }
    }
  }
  function oval(x,y,z,w,h,d,tint){
    const rows=[];
    for(let j=0;j<6;j++){
      const a=j*PI/5;
      rows.push([x-w*cos(a),y,z,h*sin(a),d*sin(a)]);
    }
    loft(rows,tint,8);
  }
  function finish(parent,name,mat=hide){
    const g=new T.BufferGeometry();
    for(const [k,a,n] of [["position",positions,3],["color",colors,3],["uv",uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,n));
    g.setIndex(index);g.computeVertexNormals();
    const mesh=new T.Mesh(g,mat);mesh.name="sika-"+name;parent.add(mesh);
    positions=[];colors=[];uv=[];index=[];
    return mesh;
  }
  const body=new T.Group();animal.add(body);
  loft([[-.63,.754,0,.002],[-.594,.766,0,.12,.114],[-.532,.779,0,.176,.157],[-.413,.761,0,.203,.189],
    [-.249,.737,0,.199,.177],[-.12,.719,0,.211,.198],[.017,.703,0,.231,.214],[.168,.711,0,.24,.208],
    [.327,.737,0,.235,.186],[.432,.722,0,.207,.151],[.536,.738,0,.137,.108],[.576,.779,0,0]],
    (u,v,j)=>u>.93?0x90705e:u<-.64?0xffe7d5:j<2?0xc6bbaa:stag?0xe3d4cd:0xffffff,24,V(1,0,0));
  finish(body,"flank",fur);
  oval(-.572,.788,0,.075,.121,.112,0xf2e3c9);
  loft([[-.566,.889,0,.034],[-.642,.855,0,.054],[-.688,.78,0,.041],[-.69,.748,0,0]],deep);
  const segments=[];
  for(const fore of [true,false])for(const s of [-1,1]){
    const x=fore?.372:-.42,z=s*(fore?.115:.123);
    const first=count();
    const rows=fore?[[0,.897,0],[-.024,.78,.093],[-.032,.642,.099],[-.044,.531,.061],[-.019,.45,.032],
      [.004,.326,.026],[.01,.307,.032],[.008,.273,.022],[.004,.121,.017],[.002,.086,.023],[.029,.046,.017]]:
      [[0,.944,0],[-.011,.844,.112],[.041,.714,.124],[.065,.578,.093],[.024,.488,.064],[-.081,.342,.032],
      [-.091,.316,.025],[-.072,.277,.022],[-.033,.115,.016],[-.032,.082,.023],[-.005,.043,.018]];
    const offset=s*(fore?.036:-.049);
    const X=x+offset+(fore?.036:0);
    // Tuck the shoulder blade and haunch into the rib cage. The distal
    // leg retains its own stance during the weight transfer.
    loft(rows.map(([dx,y,r])=>[x+dx+offset*(1-y),y,
      z-s*.043*T.MathUtils.smoothstep(y,.52,.77),r,r*.819]),
      (u,v,j)=>j>7?0x885031:j<4?(stag?0x905033:0xaf6134):chestnut,10,V(0,-1,0));
    for(const k of [-1,1])loft([[X,.075,z+.01*k,.007],[X,.052,z+.011*k,.024,.013],
      [X+.019,.009,z+.013*k,.041,.015],[X+.019,.001,z+.013*k,.038,.014],[X+.019,0,z+.013*k,0]],0x3e302b,8,V(0,-1,0));
    segments.push({first,end:count(),fore,offset:(s<0?.5:0)+(fore?.75:0)});
  }
  const legs=finish(animal,"legs");
  const g=legs.geometry;
  const moves=[];
  for(const {fore,first,end} of segments){
    const dx=new Float32Array(g.attributes.position.count*3),dy=dx.slice();
    for(let i=first;i<end;i++){
      const y=g.attributes.position.getY(i);
      const reach=T.MathUtils.clamp((.7-y)/.58,0,1);
      dx[3*i]=reach;
      dy[3*i]=(fore?-1:1)*.92*sin(PI*reach);
      dy[3*i+1]=reach;
    }
    moves.push(dx,dy);
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=moves.map(v=>new T.BufferAttribute(v,3));legs.updateMorphTargets();
  loft([[-.115,-.004,0,.026],[0,0,0,.167,.128],[.12,.122,0,.139,.11],[.19,.219,0,.113,.089],
    [.276,.327,0,.084,.077],[.35,.409,0,.071,.067],[.4,.418,0,0]],(u,v)=>u>.72?deep:u<-.76?pale:chestnut,16);
  const neck=finish(body,"neck");neck.position.set(.377,.76,0);
  loft([[-.097,0,0,0],[-.061,.003,0,.075,.076],[.004,.013,0,.105,.084],
    [.064,0,0,.093,.083],[.124,-.022,0,.067,.057],[.205,-.058,0,.049,.046],[.256,-.073,0,.042,.042],[.284,-.08,0,0]],
    (u,v,j)=>u<-.44?pale:j>5?0x5b382a:chestnut,16,V(1,0,0));
  oval(.257,-.069,0,.035,.026,.044,0x342b29);
  oval(.20,-.095,0,.064,.017,.035,0xebd7b8);
  for(const s of [-1,1]){
    // Split upper lip, muzzle, tear duct, nostrils and reflected skylight.
    oval(.278,-.061,s*.029,.012,.007,.008,0x110e0d);
    oval(.274,-.053,s*.017,.007,.004,.008,0x897463);
    loft([[.166,-.079,.042*s,.0004],[.20,-.088,.041*s,.0025],
      [.242,-.09,.038*s,.002],[.272,-.089,.023*s,.0001]],0x503e32,7);
    oval(.11,.012,s*.066,.018,.008,.008,0x4b3325);
  }
  for(const s of [-1,1]){
    oval(.076,.025,s*.069,.034,.025,.015,pale);
    oval(.079,.027,s*.074,.026,.019,.014,0x53361e);
    oval(.082,.025,s*.077,.021,.015,.013,0x341e10);
    oval(.083,.025,s*.086,.017,.009,.005,0x090a0a);
    oval(.09,.031,s*.09,.005,.0045,.004,0xfffdf6);
    oval(.083,.032,s*.091,.002,.002,.002,0xcfd7de);
    loft([[-.03,.059,s*.056,.011],[-.072,.101,s*.106,.04,.024],[-.122,.141,s*.145,.039,.022],
      [-.162,.178,s*.171,.021,.01],[-.182,.19,s*.182,0]],(u,v)=>u<-.35?pale:deep,12);
    loft([[-.029,.082,s*.073,.003],[-.049,.109,s*.103,.023,.014],[-.095,.149,s*.142,.029,.016],
      [-.154,.177,s*.17,.009,.005],[-.174,.187,s*.178,0]],(u,v)=>v<-.52?0x87533d:0xd9b595,12);
    if(!stag)continue;
    const tine=rows=>loft(rows.map(([x,y,z,r])=>[x,y,s*z,r]),(u,v,j)=>j>2?0xe5cf9e:0x916a44,8);
    tine([[0,.067,.04,.031],[.017,.179,.088,.025],[-.061,.285,.163,.019],[-.168,.383,.197,.014],[-.196,.54,.162,0]]);
    tine([[.014,.131,.072,.016],[.078,.18,.087,.012],[.119,.244,.078,0]]);
    tine([[-.071,.29,.166,.016],[-.02,.369,.191,.011],[-.01,.445,.181,0]]);
    tine([[-.15,.366,.19,.014],[-.111,.429,.212,.008],[-.087,.496,.215,0]]);
  }
  const head=finish(neck,"head");head.position.set(.35,.409,0);
  // castMoving shares this array with the shadow pass. Create it before
  // the asynchronous Blender subdivision and keep its identity stable.
  head.morphTargetInfluences=[0,0,0];
  animal.traverse(o=>{o.raycast=()=>{};o.userData.decorative=true;});
  function pose(t,phase,walking,grazing,look){
    let k=0;
    const weights=legs.morphTargetInfluences;
    for(const {offset} of segments){
      const u=(phase+offset)%1,r=max(0,(u-.64)/.36);
      weights[k++]=walking*(.32-u+r*r*(3-2*r));
      weights[k++]=walking*.098*sin(PI*r)**2;
    }
    // Unsynchronised ear flicks and brief eyelid closure, on the
    // subdivided head. The original head remains usable during loading.
    if(head.morphTargetInfluences){
      const [left,right,blink]=[t%5.49,(t+1.91)%6.21,(t+.47+.29*sin(t*.8))%4.57];
      head.morphTargetInfluences[0]=T.MathUtils.smoothstep(1-abs(left-.6)/.3,0,1);
      head.morphTargetInfluences[1]=T.MathUtils.smoothstep(1-abs(right-.6)/.28,0,1);
      head.morphTargetInfluences[2]=T.MathUtils.smoothstep(1-abs(blink-.32)/.116,0,1);
    }
    body.position.y=.012*walking*sin(tau*2*phase)+.004*sin(t*2);
    neck.rotation.set(0,-look*.32,.031*sin(1.94*t)-1.824*grazing,"YXZ");
    head.rotation.set(.053*sin(1.29*t),-look*.53,.91*grazing+(.016+.041*grazing)*cos(t*5.1)+.055*sin(.87*t)*(1-grazing),"YXZ");
  }
  return {animal,pose};
}

export function gardenDeer(T,root,{materials,textures,ground,barriers=[],lightField,invalidate}){
  const group=new T.Group();group.name="garden-deer";root.add(group);
  const fur=new T.MeshStandardMaterial({vertexColors:true,map:coat(T,textures),roughness:.96});
  const hide=new T.MeshStandardMaterial({vertexColors:true,roughness:.91});
  materials.push(fur,hide);lightField?.receive(fur,false);lightField?.receive(hide,false);
  const finish=animalFinish(T,textures,invalidate);
  finish?.surface(fur,"flank",.042);
  const herd=[];
  const {clamp,smoothstep}=T.MathUtils;
  function add(x,z,size,angle,stag=false){
    const {animal,pose}=sika(T,stag,fur,hide);
    group.add(animal);
    finish?.sculpt(animal);
    const p=animal.position;
    p.set(x,ground(x,z),z);
    animal.scale.setScalar(size);
    const index=herd.length,delay=index*3.12;
    let heading=angle,phase=0,speed=0,feed=index===1?1:0,look=0;
    const tick=(eye,t,dt)=>{
      const a=t+delay,dx=eye.x-p.x,dz=eye.z-root.position.z-p.z;
      const range=hypot(dx,dz,eye.y-1);
      const alarm=1-smoothstep(range,1.44,3.56);
      const walk=smoothstep(sin(.46*a)+.26*cos(.93*a),.31,.82);
      const calm=1-smoothstep(walk,.03,.32);
      const graze=calm*(1-alarm)*smoothstep(cos(.51*a+1),-.69,-.06);
      feed+=(graze-feed)*(1-Math.exp(-2.62*dt));
      const X=x+1.41*cos(.259*a+angle),Z=z+1.16*sin(.392*a+angle);
      const desired=alarm>.2?atan2(-dz,-dx):atan2(Z-p.z,X-p.x);
      const error=desired-heading;
      heading+=clamp(atan2(sin(error),cos(error)),-1.75*dt,1.75*dt)*max(alarm,walk);
      const pace=max(walk*.43*smoothstep(hypot(X-p.x,Z-p.z),.14,.77),alarm*1.26);
      speed+=(pace-speed)*(1-Math.exp(-4.9*dt));
      const move=dt*speed*smoothstep(cos(desired-heading),.22,.92)*(1-feed);
      const u=p.x+move*cos(heading),v=p.z+move*sin(heading);
      const safe=u>32.8&&u<45.14&&v< -10.82&&v> -18.21 &&
        !barriers.some(b=>abs(u-b.x)<.37+b.width/2&&abs(v-b.z)<.37+b.depth/2) &&
        !herd.some(other=>other.p!==p&&hypot(other.p.x-u,other.p.z-v)<1.25);
      if(safe){
        p.set(u,ground(u,v),v);
        phase=(phase+move/size)%1;
      }
      const aim=atan2(dz,dx)-heading,glance=(1-smoothstep(range,3,7))*(1-feed);
      look+=(clamp(sin(aim)*glance+.19*sin(.85*a),-1,1)-look)*(1-Math.exp(-3*dt));
      animal.rotation.y=-heading;
      pose(a,phase,safe?smoothstep(speed,.015,.34):0,feed,look);
    };
    herd.push({p,tick});
  }
  add(36.74,-13.92,1.09,.44,true);
  add(39.44,-13.61,.93,2.75);
  add(38.22,-15.75,.72,1.06);
  lightField?.castMoving(group);
  let previous,time=0;
  return function frame(position,now,reduced){
    const dt=reduced?0:clamp((now-(previous??now))*.001,0,.095);
    previous=now;
    group.visible=hypot(position.x-38,position.z-root.position.z+14)<49;
    if(!group.visible)return false;
    time+=dt;
    for(const deer of herd)deer.tick(position,time,dt);
    return !reduced;
  };
}
