import {animalFinish} from "./fauna-finish.js?v=grain139";
// Sika deer. Metres, +X from tail to nose, +Y toward the withers.
const {sin,cos,PI,max,min,hypot,atan2,abs,sqrt}=Math,tau=2*PI;
function ramp(v){v=max(0,min(1,v));return v*v*(3-2*v);}

// Paint in continuous hide coordinates. Warp the lines of spots around
// the croup, break up the edges with strokes swept toward the rump.
function coat(T,textures,plain=false){
  const w=plain?256:768,h=256;
  const bytes=new Uint8ClampedArray(w*h*4);
  let seed=421;
  const rand=()=>(seed=seed*16807%2147483647)/2147483647;
  const spots=[];
  if(!plain)for(let j=0;j<6;j++)for(let i=0;i<16;i++){
    if(rand()<.21)continue;
    const x=.056+.033*(i+rand()*.61+(j%2)*.5);
    const y=.372+.095*j+.042*sin(x*9.1+j*.18)+.074*rand();
    const rad=(.0052+.006*rand())*(1-.42*ramp((x-.4)*5));
    spots.push([x,y,rad,rad*(2.44+rand())]);
  }
  for(let i=0;i<w*h;i++){
    const x=(i%w)/w,y=Math.floor(i/w)/h;
    const grain=.897+.14*rand()+.018*cos(161*x+7*y)+.027*sin(9*x+12*y);
    const tint=255*grain;
    bytes.set([tint,tint,tint,255],i*4);
  }
  // Rasterise only the small patch occupied by each spot.
  for(const [x,y,rx,ry] of spots){
    const tint=.54+.4*rand();
    for(let k=Math.floor((y-1.26*ry)*h);k<=min(h-1,(y+1.26*ry)*h);k++)
      for(let j=Math.floor((x-1.26*rx)*w);j<=(x+1.26*rx)*w;j++){
        const d=((j/w-x)/rx)**2+((k/h-y)/ry)**2;
        const f=tint*ramp(1.24-d+.15*sin(1.7*j+k)+.25*rand());
        const n=4*(k*w+j);
        bytes[n+3]=min(bytes[n+3],255*(1-f));
      }
  }
  // The ivory pattern modulates the base pigment of both halves of the hide.
  if(!plain)for(let i=0;i<w*h;i++){
    const n=i*4,g=bytes[n]/255,s=1-bytes[n+3]/255;
    bytes.set([g*(171+57*s),g*(95+111*s),g*(50+123*s),255],n);
  }
  for(let j=0;j<w*h*.29;j++){
    const x=16+Math.floor((w-17)*rand()),y=8+Math.floor((h-16)*rand());
    const dl=4+rand()*11, slope=(y/h-.84)*.34+.17*sin(.031*x)+.18*rand();
    const gain=plain?.8+.39*rand():.71+.55*rand();
    for(let k=1;k<dl;k++){
      const t=(1-k/dl)*.81;
      const idx=4*(x-k+Math.round(y+slope*k)*w);
      for(let c=0;c<3;c++)bytes[idx+c]=(1-t)*bytes[idx+c]+t*gain*bytes[4*(x+w*y)+c];
    }
  }
  const map=new T.DataTexture(bytes,w,h);textures.push(map);
  map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=true;
  if(plain)map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;map.needsUpdate=true;
  return map;
}

// Each ring joins dorsal and ventral landmarks. The brisket, withers and
// throat all belong to the same skin, including in the feeding pose.
const saddle=[
  [-.626,.79,-.626,.79,.002],[-.601,.856,-.591,.638,.09],
  [-.549,.921,-.492,.572,.156],[-.445,.966,-.409,.551,.191],
  [-.342,.96,-.322,.553,.19],[-.256,.932,-.245,.564,.167],
  [-.16,.913,-.156,.551,.165],[-.034,.913,-.033,.514,.189],
  [.089,.925,.091,.493,.196],[.171,.947,.193,.488,.19],
  [.239,.976,.298,.489,.178],[.289,.992,.38,.504,.176]
];
const poll=[
  [.328,1.01,.464,.529,.165],[.377,1.057,.524,.604,.153],
  [.419,1.123,.561,.728,.137],[.468,1.211,.591,.849,.111],
  [.52,1.273,.635,.968,.093],[.58,1.301,.698,1.09,.085],
  [.635,1.31,.739,1.159,.076],[.68,1.263,.714,1.19,.043],
  [.695,1.233,.695,1.233,.001]
];
const lowered=[
  [.36,.988,.453,.495],[.446,.944,.509,.486],
  [.547,.851,.559,.479],[.642,.739,.595,.452],
  [.73,.599,.636,.40],[.806,.485,.675,.342],
  [.842,.367,.711,.286],[.821,.311,.758,.272],
  [.792,.29,.792,.29]
];
const reaching=[
  [.35,1.003,.464,.525],[.424,1.017,.523,.574],
  [.498,1.025,.578,.644],[.598,1.029,.64,.71],
  [.723,1.021,.718,.767],[.833,1.009,.812,.795],
  [.909,.988,.895,.81],[.949,.953,.938,.85],
  [.957,.917,.957,.917]
];

// Build three-dimensional key shapes on the final subdivided surface,
// including every strand. Interpolate the guides with the same UV used
// to plant the coat, so the hair roots never detach from the shoulder.
function bendNeck(T,g){
  const {position:p,uv,normal:n}=g.attributes;
  const offsets=[],normals=[];
  for(const shape of [reaching,lowered,null]){
    const xyz=new Float32Array(p.count*3),norm=new Float32Array(p.count*3);
    for(let i=0;i<p.count;i++){
      const t=uv.getX(i)*(saddle.length+poll.length-1)-saddle.length;
      if(t<=-1)continue;
      const f=max(0,min(t,poll.length-1)),a=Math.floor(f),b=min(poll.length-1,a+1);
      const v=uv.getY(i),weight=min(t+1,1),idx=i*3;
      if(!shape){
        xyz[idx+2]=.132*ramp((t+1)/7);
        continue;
      }
      for(let axis=0;axis<2;axis++){
        const delta=j=>v*(shape[j][axis]-poll[j][axis])+(1-v)*(shape[j][axis+2]-poll[j][axis+2]);
        xyz[idx+axis]=weight*(delta(a)*(1-f+a)+delta(b)*(f-a));
      }
      const angle=(shape===lowered?-1.81:-.92)*ramp((t+.8)/5);
      norm[idx]=(cos(angle)-1)*n.getX(i)-sin(angle)*n.getY(i);
      norm[idx+1]=sin(angle)*n.getX(i)+(cos(angle)-1)*n.getY(i);
    }
    offsets.push(new T.BufferAttribute(xyz,3));normals.push(new T.BufferAttribute(norm,3));
  }
  g.morphTargetsRelative=true;
  g.morphAttributes.position=offsets;g.morphAttributes.normal=normals;
}

function sika(T,stag,fur,hide,ground){
  const V=(...a)=>new T.Vector3(...a),c=new T.Color(),C=x=>new T.Color(x);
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
        uv.push(k/n*3,j/3);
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
    loft(rows,tint,w<.006?6:8);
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
  const rows=[...saddle,...poll],stride=24;
  for(let j=0;j<rows.length;j++){
    const [dx,dy,vx,vy,width]=rows[j];
    for(let i=0;i<stride;i++){
      const a=i*tau/stride,u=cos(a),v=(1+u)/2,h=sin(a);
      const x=v*dx+(1-v)*vx,y=v*dy+(1-v)*vy;
      const haunch=Math.exp(-((x+.4)**2/.009+(y-.68)**2/.016));
      const blade=Math.exp(-((x-.323)**2/.005+(y-.666)**2/.026));
      const z=(width+(stag?.019:0)*ramp((j-10)/3)*ramp((20-j)/5))*(1-.042*u)+.015*haunch+.014*blade;
      positions.push(x,y,z*h);
      const nape=ramp((j-10)/4);
      const back=ramp((v-.87)*9),belly=ramp((.215-v)*6)*ramp((j-1)/3)*ramp((13-j)/4);
      const bib=ramp((.22-v)*5.1)*ramp((j-13)/3.6);
      const shade=(stag?.86:1.09)*(1-.28*back-(stag?.32:.19)*nape-.105*blade+.031*sin(j*4+h));
      colors.push(shade+.12*belly+.11*bib,
        shade*(1+.29*nape)+1.55*belly+1.21*bib,shade*(1+.55*nape)+3.43*belly+3.34*bib);
      uv.push(j/(rows.length-1),v);
      if(j){
        const k=j*stride+i,m=j*stride+(i+1)%stride;
        index.push(k-stride,m-stride,k,m-stride,m,k);
      }
    }
  }
  const skin=finish(body,"flank",fur);
  // Shadow proxies share the initial array, including after the detailed
  // skin and its shape keys arrive from Blender.
  bendNeck(T,skin.geometry);
  skin.updateMorphTargets();
  const tailBase=new T.Group();
  tailBase.position.set(-.55,.886,0);body.add(tailBase);
  loft([[.007,.016,0,.017],[-.044,.009,0,.044,.072],[-.074,-.035,0,.048,.067],
    [-.098,-.089,0,.034,.052],[-.104,-.124,0,.021,.036],[-.102,-.141,0,.003]],
    (u,v)=>u<-.77?0xdfc69f:abs(v)>.83?0x67422e:0x462a1b,16);
  finish(tailBase,"tail");
  const segments=[];
  for(const fore of [true,false])for(const s of [-1,1]){
    const first=count(),rest=(fore?.366:-.445)+s*(fore?.047:-.049);
    const z=s*(fore?.102:.114);
    // Broad shoulders and overlapping thighs taper into the carpus,
    // hock, cannon, fetlock and paired, splayed toes.
    const leg=fore?[
      [.265,.917,.022,.015],[.296,.839,.104,.071],[.319,.745,.132,.091],
      [.31,.648,.116,.087],[.297,.564,.079,.063],[.312,.5,.060,.05],
      [.335,.42,.044,.035],[.351,.347,.032,.031],[.356,.32,.039,.035],
      [.355,.288,.035,.033],[.352,.27,.027,.025],[.35,.166,.022,.021],
      [.348,.122,.024,.023],[.347,.105,.033,.027],[.35,.086,.027,.024],
      [.359,.066,.024,.023],[.373,.044,.024,.023]
    ]:[
      [-.448,.937,.018,.021],[-.425,.888,.122,.081],[-.413,.803,.163,.105],
      [-.408,.694,.161,.105],[-.393,.59,.122,.089],[-.364,.513,.088,.066],
      [-.37,.472,.071,.06],[-.424,.416,.051,.047],[-.492,.35,.034,.036],
      [-.502,.331,.039,.035],[-.496,.307,.035,.035],[-.501,.286,.028,.027],
      [-.48,.214,.025,.022],[-.469,.144,.024,.022],[-.466,.112,.029,.025],
      [-.467,.101,.034,.028],[-.458,.078,.028,.025],[-.442,.046,.026,.024]
    ];
    const joint=leg[fore?8:9][1];
    const x=rest-(fore?.366:-.445);
    const legColor=(u,v,j)=>{
      const [,y]=leg[j];
      const dark=ramp((.32-y)/.25)*.45+.16*ramp((.44-y)*8)*ramp((u+.25)*1.36);
      c.set(stag?0x925834:0xae6c40).lerp(C(0x472e24),dark)
        .lerp(C(0xe7bd8b),.23*ramp((.41-y)*7)*ramp((-s*v-.23)*2.1))
        .lerp(C(0x673720),.31*Math.exp(-(((y-.31)/.05)**2)))
        .lerp(C(0x492a1c),.48*ramp((.123-y)*21));
      return c;
    };
    loft(leg.map(([X,y,w,d])=>[X+x*ramp((.57-y)/.45),y,z-s*.066*ramp((y-.496)/.242),w,d]),
      legColor,14,V(0,-1,0));
    for(const k of [-1,1]){
      loft([[rest-.001,.068,z+.01*k,.012,.01],[rest+.004,.053,z+.012*k,.027,.013],
        [rest+.015,.024,z+.015*k,.038,.016],[rest+.021,.012,z+.016*k,.041,.016],
        [rest+.021,.003,z+.016*k,.039,.015],[rest+.021,0,z+.016*k,0]],
        (u,v,j)=>j<2?0x4a3528:u>.44?0x463b34:0x251f1b,10,V(0,-1,0));
      loft([[rest-.038,.098,z+.013*k,.005],[rest-.05,.086,z+.013*k,.009],
        [rest-.051,.075,z+.011*k,0]],0x4c3c30,7);
    }
    // Preserve the cannon length from this leg's own carpus (or hock)
    // to the fetlock, including its individual stagger in the stance.
    const ankle=leg[fore?13:15],knee=leg[fore?8:9];
    const axisX=row=>row[0]+x*ramp((.57-row[1])/.45);
    const boneX=axisX(knee)-axisX(ankle),boneY=joint-ankle[1];
    segments.push({first,end:count(),fore,offset:(s<0?.5:0)+(fore?.75:0),joint,rest,s,stance:z,
      ankleX:axisX(ankle)-rest-.021,ankleY:ankle[1],boneX,boneY,length2:boneX*boneX+boneY*boneY});
  }
  const legs=finish(animal,"legs");
  const g=legs.geometry,attr=g.attributes.position,raw=attr.array.slice();
  attr.setUsage(T.DynamicDrawUsage);
  g.boundingSphere=new T.Sphere(V(0,.5,0),1.2);
  const jointWeights=new Float32Array(raw.length);
  for(const {first,end,joint} of segments)for(let i=first;i<end;i++){
    const y=raw[i*3+1],k=i*3;
    jointWeights[k]=ramp((.54-y)/(.54-joint));
    jointWeights[k+1]=ramp((joint-y)/(joint-.109));
    jointWeights[k+2]=ramp((.81-y)/.26);
  }
  // Separate cheek, nasal bridge, brow line and soft jaw landmarks. The
  // orbit shadow is part of the hide, without a raised white eye disk.
  const skull=[
    [-.118,.003,0,0],[-.094,.018,.057,.062],[-.062,.019,.089,.09],
    [-.015,.009,.103,.098],[.036,-.002,.105,.092],[.073,-.002,.099,.081],
    [.107,-.016,.082,.067],[.137,-.03,.066,.058],[.168,-.042,.059,.048],
    [.188,-.054,.058,.046],[.217,-.065,.056,.051],[.242,-.069,.043,.046],[.267,-.064,0,0]
  ];
  loft(skull.map(([x,y,w,d])=>[x,y,0,w,d]),(u,v,j)=>{
    const [x,y,h]=skull[j],Y=y+h*u;
    const orbit=Math.exp(-(((x-.086)/.045)**2+((Y-.026)/.035)**2));
    const brow=Math.exp(-(((x-.063)/.046)**2+((Y-.056)/.016)**2));
    const cheek=ramp((-u-.16)*1.55);
    const blaze=ramp((x-.089)*19)*ramp((.258-x)*16)*ramp((u+.17)*1.62);
    const mask=ramp((x-.144)*14)*ramp((.27-x)*21)*ramp((.46-u)*3.8);
    return C(stag?0x965e39:0xb77649).lerp(C(0x492d22),.49*ramp(u*1.8)+.38*blaze)
      .lerp(C(0xdbb98c),mask*.71)
      .lerp(C(0xe1caa7),cheek*.76+.43*brow)
      .lerp(C(0x382418),min(1,.69*orbit))
      .lerp(C(0x65452d),ramp((x-.197)*19));
  },20,V(1,0,0));
  // Damp, two-lobed rhinarium. Upper lip curls over a pale lower jaw.
  loft([[.216,-.059,0,.014,.023],[.235,-.06,0,.029,.045],[.254,-.059,0,.031,.046],
    [.269,-.061,0,.027,.036],[.278,-.063,0,.017,.02],[.281,-.064,0,0,0]],
    (u,v)=>u>.64?0x433837:u<-.54?0x312321:0x1b1615,16,V(1,0,0));
  loft([[.08,-.068,0,.006,.028],[.113,-.077,0,.028,.045],[.156,-.086,0,.027,.043],
    [.209,-.098,0,.021,.04],[.229,-.103,0,.014,.032],[.247,-.098,0,0]],
    (u,v)=>u>.34?0x51392b:0xc8a984,12,V(1,0,0));
  for(const s of [-1,1]){
    oval(.266,-.054,s*.031,.011,.008,.008,0x090708);
    oval(.259,-.035,s*.017,.006,.002,.005,0x4f4b45);
    loft([[.133,-.077,s*.042,.0005],[.169,-.087,s*.039,.0024],
      [.199,-.094,s*.041,.0025],[.225,-.098,s*.038,.0027],
      [.247,-.095,s*.024,.0015],[.257,-.09,s*.006,.0004]],0x382822,6);
    // Recessed eyelids taper towards the tear duct, with a horizontal
    // pupil, hazel limbus, small skylight and pinpoint reflections.
    oval(.076,.025,s*.072,.029,.017,.013,0x241713);
    oval(.078,.024,s*.079,.021,.014,.011,0x492f1a);
    oval(.081,.025,s*.084,.017,.01,.01,0x100f0e);
    oval(.081,.03,s*.092,.011,.0045,.002,0x393839);
    oval(.091,.032,s*.092,.0035,.0032,.003,0xdcd9cc);
    oval(.085,.033,s*.093,.0017,.0016,.0016,0xb7bcc5);
    loft([[.05,.023,s*.08,.001],[.062,.038,s*.08,.0045],
      [.079,.043,s*.08,.005],[.094,.037,s*.075,.0036],
      [.108,.02,s*.066,.003],[.122,.009,s*.057,0]],0x281910,7);
    // Broader, cupped pinnae with a dusk border and pale inner lining.
    loft([[-.038,.053,s*.049,.021,.017],[-.071,.098,s*.095,.041,.026],
      [-.111,.13,s*.144,.049,.028],[-.144,.153,s*.182,.036,.019],
      [-.167,.166,s*.203,.019,.013],[-.184,.177,s*.216,.001]],
      (u,v)=>u<-.62?0x382820:0x704633,12);
    loft([[-.025,.077,s*.071,.009],[-.05,.1,s*.094,.026,.016],
      [-.083,.139,s*.148,.036,.019],[-.129,.158,s*.182,.024,.015],
      [-.149,.171,s*.201,.009,.007],[-.174,.175,s*.212,0]],
      (u,v,j)=>j>=4?0x714f34:u<-.48?0xc1a07c:v>.64?0xc0996c:0x7f553e,12);
    if(!stag)continue;
    const tine=rows=>loft(rows.map(([x,y,z,r])=>[x,y,s*z,r]),(u,v,j)=>C(0x60422d).lerp(C(0xd9c7a1),ramp(j/(rows.length-1))*.84+.1*u),8);
    tine([[0,.067,.04,.031],[.017,.179,.088,.025],[-.061,.285,.163,.019],[-.168,.383,.197,.018],[-.196,.54,.162,0]]);
    tine([[.014,.131,.072,.016],[.078,.18,.087,.012],[.119,.244,.078,0]]);
    tine([[-.071,.29,.166,.016],[-.02,.369,.191,.011],[-.01,.445,.181,0]]);
    tine([[-.15,.366,.19,.014],[-.111,.429,.212,.008],[-.087,.496,.215,0]]);
  }
  const head=finish(body,"head");
  head.position.set(.695,1.233,0);
  // Cast shadows use the same weight arrays before and after the bake.
  head.morphTargetInfluences=[0,0,0];
  animal.traverse(o=>{o.raycast=()=>{};o.userData.decorative=true;});

  // Hooves keep their position AND heading in garden space. A foot only
  // acquires a new anchor after completing a step, even when braking,
  // pivoting on the spot, or widening the stance to reach the grass.
  const previous=V(),p=animal.position;
  let priorAngle=0,priorTime=-1,beat=0,effort=0,turning=0,progression=0;
  const angle=x=>atan2(sin(x),cos(x));
  function plant(f,size){
    f.airborne=false;f.lift=f.roll=0;
    f.y=ground(f.x,f.z);
    // Sample the turf once at contact under both toes and the heel.
    // This plane stays fixed with the cloven hoof until the next step.
    const r=.036*size;
    f.gradeX=(ground(f.x+r,f.z)-ground(f.x-r,f.z))/(2*r);
    f.gradeZ=(ground(f.x,f.z+r)-ground(f.x,f.z-r))/(2*r);
  }
  function pose(t,grazing,look){
    const size=animal.scale.x,yaw=animal.rotation.y,c=cos(yaw),d=sin(yaw);
    const dx=p.x-previous.x,dz=p.z-previous.z,turn=angle(yaw-priorAngle);
    const elapsed=t-priorTime;
    const distance=hypot(dx/size,dz/size,.47*turn);
    const reset=priorTime<0 || elapsed<0 || elapsed>.36 || distance>.48;
    const dt=reset?0:elapsed,speed=dt>0?distance/dt:0;
    const pivot=!reset && distance>1e-7?.47*abs(turn)/distance:0;
    const stride=(.43+.18*ramp(speed/1.1))*(1-.55*pivot);
    const cycles=reset?0:distance/stride;
    const steps=max(1,Math.ceil(cycles/.035),Math.ceil(dt/.021));
    effort+=(ramp(speed/.26)-effort)*(reset?1:1-Math.exp(-14*dt));
    for(let step=1;step<=steps;step++){
      const rem=1-step/steps,x=p.x-dx*rem,z=p.z-dz*rem,a=yaw-turn*rem;
      const C=cos(a),D=sin(a);
      // Smaller integration intervals keep contact timing at distance,
      // where the visible mesh updates less often.
      beat=(beat+cycles/steps)%1;
      let settling=segments.some(f=>f.airborne);
      for(let i=0;i<segments.length;i++){
        const f=segments[i],pair=segments[i^1];
        const hx=f.rest+.021+(f.fore?f.s*.096:.02)*grazing,hz=f.stance+f.s*.022*pivot;
        const X=x+size*(C*hx+D*hz),Z=z+size*(C*hz-D*hx);
        if(reset){
          f.x=X;f.z=Z;f.yaw=a;f.stepped=false;plant(f,size);continue;
        }
        const u=(beat+f.offset)%1;
        const separation=hypot(X-f.x,Z-f.z)/size;
        const lateral=abs((X-f.x)*D+(Z-f.z)*C)/size;
        const drift=abs(angle(a-f.yaw));
        if(!f.airborne){
          const trailing=(X-f.x)*(dx+turn*(Z-z))+(Z-f.z)*(dz-turn*(X-x))>0;
          const starter=!f.stepped && f.s===(f.fore?1:-1);
          const late=trailing && (separation>(starter?.04:.164) || lateral>(starter?.025:.078) || drift>.21);
          const due=trailing && u>=.64 && u<.64+cycles/steps;
          const adjust=speed<.045 && !settling && (separation>.071 || drift>.17);
          if(pair.airborne || !(late || due || adjust))continue;
          f.airborne=true;f.stepped=true;f.progress=0;f.settle=adjust;settling=true;
          f.startX=f.x;f.startZ=f.z;f.startY=f.y;f.startYaw=f.yaw;
          f.height=adjust?.032:.048+.05*ramp(speed/1.23);
        }
        const waiting=hypot((pair.x-x)/size-C*pair.rest-D*pair.stance,
          (pair.z-z)/size+D*pair.rest-C*pair.stance);
        const rate=max(dt/(f.settle?.225:.34),cycles/.36)*(1+.66*ramp((waiting-.135)/.09));
        f.progress=min(1,f.progress+rate/steps);
        const r=f.progress,k=ramp(r);
        const advance=distance>1e-7?ramp(speed/.21)*stride*.279/distance:0;
        const yawLead=T.MathUtils.clamp(turn*advance,-.14,.14);
        const az=angle(a+yawLead-f.startYaw);
        const cx=cos(a+yawLead),sx=sin(a+yawLead);
        // Smooth changes in predicted foot placement after a sudden
        // obstacle or change of direction, without moving a planted toe.
        const leadX=dx*advance+size*((cx-C)*hx+(sx-D)*hz);
        const leadZ=dz*advance+size*((cx-C)*hz-(sx-D)*hx);
        const blend=r<.19?1:1-Math.exp(-dt*16/steps);
        f.leadX=(f.leadX??0)*(1-blend)+blend*leadX;
        f.leadZ=(f.leadZ??0)*(1-blend)+blend*leadZ;
        const tx=X+f.leadX,tz=Z+f.leadZ;
        f.x=f.startX+k*(tx-f.startX);f.z=f.startZ+k*(tz-f.startZ);
        f.yaw=f.startYaw+k*az;
        f.lift=f.height*sin(PI*r)**2;
        f.roll=sin(tau*r)*.46*ramp(f.lift/.03);
        f.y=max(ground(f.x,f.z),f.startY+(ground(tx,tz)-f.startY)*k);
        if(r===1)plant(f,size);
      }
    }
    previous.copy(p);priorAngle=yaw;priorTime=t;
    // A pivot needs many short steps. Do not bob the head and torso
    // at the same amplitude as a full forward stride on every shuffle.
    const follow=reset?1:1-Math.exp(-10*dt);
    turning+=((dt?T.MathUtils.clamp(turn/dt/1.75,-1,1):0)-turning)*follow;
    progression+=((dt?ramp(hypot(dx,dz)/(size*dt*.68)):0)-progression)*follow;
    const walking=effort,phase=beat,drive=walking*(.16+.84*progression);
    const sway=.015*drive*sin(tau*phase)-.014*turning;
    const bob=.008*drive*sin(2*tau*phase-.74)+.0028*sin(t*2.2);
    // Blend the actual planes under the planted toes. A rising hoof
    // transfers its load to the other feet. This avoids inferring a
    // cross-slope from fore/hind feet staggered along the travel axis.
    let total=0,gx=0,gz=0,rise=0,pressure=0;
    for(const f of segments){
      const w=1-ramp(f.lift/.045);
      gx+=w*f.gradeX;gz+=w*f.gradeZ;total+=w;
      rise+=w*(f.y-p.y-f.gradeX*(f.x-p.x)-f.gradeZ*(f.z-p.z));
      pressure+=w*f.s*(f.fore?.63:.37);
    }
    rise/=total*size;
    const pitch=T.MathUtils.clamp(atan2(c*gx-d*gz,total),-.19,.19);
    const bank=T.MathUtils.clamp(-atan2(d*gx+c*gz,total),-.12,.12);
    // Turn around the rib cage, not a point on the ground. Lower the
    // shoulders and shift the weight towards the supporting foreleg to feed.
    const bow=.012*grazing*grazing;
    body.rotation.set(bank,0,pitch-bow);
    const pivotY=.73;
    body.position.set(.032*grazing+pivotY*sin(pitch-bow),
      bob-.013*grazing+rise+pivotY*(1-cos(pitch-bow)*cos(bank)),
      sway+.014*pressure-pivotY*sin(bank)*cos(pitch-bow));
    body.updateMatrix();
    const m=body.matrix.elements;
    tailBase.rotation.z=.049*sin(2*t)+.32*sin(19*t)*ramp(1-abs(t%7.1-.57)/.46);
    tailBase.rotation.x=.11*sin(4*t)+.13*walking*sin(phase*tau);
    for(const f of segments){
      const {first,end,fore,rest,stance,lift,roll}=f;
      const ox=(f.x-p.x)/size,oz=(f.z-p.z)/size;
      const reach=c*ox-d*oz-rest-.021,side=d*ox+c*oz-stance;
      const support=(f.y-p.y)/size;
      const turnCos=cos(f.yaw-yaw)-1,turnSin=sin(f.yaw-yaw);
      const soleX=(f.gradeX*cos(f.yaw)-f.gradeZ*sin(f.yaw))*(1-ramp(lift/.03));
      const soleZ=(f.gradeX*sin(f.yaw)+f.gradeZ*cos(f.yaw))*(1-ramp(lift/.03));
      const tuck=lift*(fore?.91:-.74);
      const shoulder=.24*reach;
      const joint=reach*.59+tuck;
      const ankleHeight=lift+support+f.ankleX*soleX;
      const spanX=f.boneX+joint-reach-turnCos*f.ankleX;
      const spanZ=-side*.43+turnSin*f.ankleX;
      const jointHeight=ankleHeight+sqrt(max(.004,f.length2-spanX*spanX-spanZ*spanZ))-f.boneY;
      const flex=sin(roll),fold=cos(roll)-1;
      for(let i=first;i<end;i++){
        const k=3*i,x=raw[k],y=raw[k+1],z=raw[k+2];
        const elbow=jointWeights[k],foot=jointWeights[k+1],lower=jointWeights[k+2];
        const toeX=x-rest-.021,toeZ=z-stance;
        const dx=shoulder*(1-elbow)+joint*(elbow-foot)+reach*foot;
        const dy=jointHeight*(elbow-foot)+(lift+support)*foot;
        const rx=toeX-f.ankleX,ry=y-f.ankleY;
        const curl=ry*flex+rx*fold;
        const bx=(m[0]-1)*x+m[4]*y+m[8]*z+m[12];
        const by=m[1]*x+(m[5]-1)*y+m[9]*z+m[13];
        const bz=m[2]*x+m[6]*y+(m[10]-1)*z+m[14];
        attr.array[k]=x+dx+bx*(1-lower)+(curl+turnCos*(toeX+curl)+turnSin*toeZ)*foot;
        attr.array[k+1]=y+dy+by*(1-lower)+foot*(toeX*soleX+toeZ*soleZ-rx*flex+ry*fold);
        attr.array[k+2]=z+bz*(1-lower)+side*(.57*elbow+.43*foot)+
          (turnCos*toeZ-turnSin*(toeX+curl))*foot+f.s*lift*.075;
      }
    }
    attr.needsUpdate=true;g.computeVertexNormals();
    const [left,right,blink]=[t%5.49,(t+1.91)%6.21,(t+.47+.29*sin(t*.8))%4.57];
    head.morphTargetInfluences[0]=ramp(1-abs(left-.6)/.3);
    head.morphTargetInfluences[1]=ramp(1-abs(right-.6)/.28);
    head.morphTargetInfluences[2]=ramp(1-abs(blink-.32)/.116);
    const bite=.48+.52*sin(5.3*t+.4*sin(2*t));
    const f=grazing*(1-.015*bite);
    const down=f*f,mid=2*f*(1-f),rest=(1-f)*(1-f);
    skin.morphTargetInfluences[0]=mid;skin.morphTargetInfluences[1]=down;
    look=T.MathUtils.clamp(look-.35*turning*(1-grazing),-1,1);
    skin.morphTargetInfluences[2]=look;
    head.position.set(.695*rest+.957*mid+.792*down,1.233*rest+.917*mid+.29*down,.132*look);
    head.rotation.set(.031*sin(1.29*t),-look*.66,-.084-.687*f+
      .016*cos(3.1*t)+.029*sin(.87*t)*(1-grazing)+.03*drive*cos(tau*2*phase),"YXZ");
  }
  return {animal,pose};
}

export function gardenDeer(T,root,{materials,textures,ground,barriers=[],lightField,invalidate}){
  const group=new T.Group();group.name="garden-deer";root.add(group);
  const fur=new T.MeshStandardMaterial({vertexColors:true,map:coat(T,textures),roughness:.96});
  const hide=new T.MeshStandardMaterial({vertexColors:true,map:coat(T,textures,true),roughness:.91});
  materials.push(fur,hide);lightField?.receive(fur,false);lightField?.receive(hide,false);
  const finish=animalFinish(T,textures,invalidate);
  finish?.surface(fur,"flank",.042);
  const herd=[];
  const {clamp,smoothstep}=T.MathUtils;
  function add(x,z,size,angle,stag=false){
    const {animal,pose}=sika(T,stag,fur,hide,ground);
    group.add(animal);
    finish?.sculpt(animal,g=>bendNeck(T,g));
    const p=animal.position;
    p.set(x,ground(x,z),z);
    animal.scale.setScalar(size);
    const index=herd.length,delay=index*3.12;
    let heading=angle,speed=0,feed=index===1?1:0,look=0,lastPose=-1;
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
      }
      const aim=atan2(dz,dx)-heading,glance=(1-smoothstep(range,3,7))*(1-feed);
      look+=(clamp(sin(aim)*glance+.19*sin(.85*a),-1,1)-look)*(1-Math.exp(-3*dt));
      animal.rotation.y=-heading;
      if(lastPose<0 || (dt>0 && t-lastPose>=(range>17?.10:range>9?.05:0))){
        pose(a,feed,look);
        lastPose=t;
      }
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
