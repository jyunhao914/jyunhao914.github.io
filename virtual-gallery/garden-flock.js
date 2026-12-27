import {roost,feedingGround} from "./dovecote-site.js?v=roost176";
import {animalFinish} from "./fauna-finish.js?v=fibre153b";
const {PI,sin,cos,tan,min,max,abs,atan2,hypot}=Math;
const tau=2*PI,step=PI/3;
const {x:cx,z:cz}=roost;

// Six cedar bays face the path and the clearing. The entrances are arched
// openings with recessed reveals and dark backing, not painted circles.
function dovecote(T,materials,textures,invalidate,sharedTexture){
  const pos=[],uv=[],paint=[],index=[];
  let angle=0;
  const V=(x,y,z)=>[x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)];
  const color=new T.Color(),wood=0x986e50,edge=0x694027,slate=0x384e4b,brass=0xbf9150;
  function quad(a,b,c,d,tint,grain=false){
    const start=pos.length/3;
    color.set(tint);
    for(const v of [a,b,c,d]){
      pos.push(...v);paint.push(color.r,color.g,color.b);
      // Run the grain along the upright boards and across each shelf.
      const x=v[0]*cos(angle)-v[2]*sin(angle),z=v[0]*sin(angle)+v[2]*cos(angle);
      const upright=grain && c[1]!==a[1] && Math.abs(c[1]-a[1])>.046;
      uv.push(grain?(upright?v[1]:x)*.84:0,grain?(upright?x+.45*z:z+.26*v[1])*4.6:0);
    }
    index.push(start,start+1,start+2,start,start+2,start+3);
  }
  function bar(x,y,z,w,h,d,tint,tilt=0,grain=true){
    const p=(a,b,c)=>V(x+a*w*.5,y+b*h*.5+c*tilt*.5,z+c*d*.5);
    for(const s of [-1,1]){
      quad(p(-s,-1,s),p(s,-1,s),p(s,1,s),p(-s,1,s),tint,grain);
      quad(p(s,-1,s),p(s,-1,-s),p(s,1,-s),p(s,1,s),tint,grain);
      quad(p(-1,s,s),p(1,s,s),p(1,s,-s),p(-1,s,-s),tint,grain);
    }
  }
  function band(y,h,base,top,tint,grain=false){
    const a=base*tan(step/2),b=top*tan(step/2);
    quad(V(-a,y,base),V(a,y,base),V(b,y+h,top),V(-b,y+h,top),tint,grain);
    quad(V(-a,y,base),V(0,y,0),V(0,y,0),V(a,y,base),tint);
    quad(V(-b,y+h,top),V(b,y+h,top),V(0,y+h,0),V(0,y+h,0),tint,grain);
  }
  for(let i=0;i<6;i++){
    angle=step*i;
    band(-.17,.25,.319,.302,0x68615a);
    band(.08,.045,.319,.315,0xa59783);
    band(.125,.041,.20,.169,0x424140);
    band(.166,1.28,.109,.105,edge,true);
    bar(0,.77,.11,.081,1.12,.007,wood);
    for(const y of [.19,1.04,1.11])band(y,.026,.123,.123,0x725c3d);
    bar(0,1.19,.306,.077,.093,.416,edge,.419);
    band(1.378,.062,.563,.571,edge,true);
    band(1.44,.018,.602,.602,brass);
    for(const y of [1.458,1.911]){
      const front=.395,back=.338,r=.094,mid=y+.198;
      band(y,.034,.661,.661,wood,true);
      band(y+.034,.408,.315,.315,0x20180f);
      for(const s of [-1,1]){
        bar(.16*s,y+.238,.366,.132,.408,.058,wood);
        bar(.212*s,y+.239,.398,.023,.414,.028,edge);
        bar(.103*s,y+.117,.402,.018,.167,.022,edge);
        bar(.126*s,y-.057,.487,.025,.038,.224,edge,.097);
      }
      for(let k=0;k<14;k++){
        const x=(j,radius)=>-cos(j*PI/14)*radius;
        const arc=(j,z,rad=r)=>V(x(j,rad),mid+sin(j*PI/14)*rad,z);
        const a=k,b=k+1;
        quad(arc(a,front),arc(b,front),V(x(b,r),y+.447,front),V(x(a,r),y+.447,front),wood,true);
        quad(arc(b,front),arc(a,front),arc(a,back),arc(b,back),edge);
        quad(arc(a,.400),arc(b,.400),arc(b,.400,r+.019),arc(a,.400,r+.019),edge);
      }
      band(y+.428,.025,.439,.449,edge);
    }
    band(2.364,.054,.498,.525,edge,true);
    band(2.418,.032,.733,.741,0x253732);
    band(2.45,.012,.742,.732,brass);
    // Overlapping metal roof courses catch separate highlights.
    for(let row=0;row<7;row++){
      const y=2.462+.063*row,r=.739-.092*row;
      band(y,.069,r,r-.105,row%2?0x435650:slate);
      band(y,.006,r+.002,r+.002,0x263932);
    }
    band(2.903,.042,.12,.098,brass);
    band(2.945,.105,.079,.023,slate);
    band(3.05,.042,.03,.001,brass);
  }
  const grain=sharedTexture?sharedTexture("mount/ash-color.webp",true):typeof document!=="undefined" ? new T.TextureLoader().load(
    new URL("./materials/mount/ash-color.webp",import.meta.url).href,()=>invalidate?.()
  ) : new T.Texture();
  grain.colorSpace=T.SRGBColorSpace;grain.anisotropy=4;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  if(!sharedTexture)textures.push(grain);
  const g=new T.BufferGeometry();
  for(const [key,values,size] of [["position",pos,3],["color",paint,3],["uv",uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(index);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.78,side:T.DoubleSide});
  const house=new T.Mesh(g,m);materials.push(m);
  house.name="garden-dovecote";house.position.set(cx,0,cz);
  return house;
}

// One surface and one draw per bird. Wings retain their folded outline,
// overlap and feather grain throughout the transition to a fully spread fan.
// The foot offsets are independent, so an advancing bird can plant one foot
// in world space while swinging the other through.
const OPEN=0,STROKE=1,FOLD=2,WRIST=3,PECK=4,LOOK=5,REACH=6,PADS=7,SQUAT=13,TUCK=14,DIP=15,BLINK=16,TOES=17,WRIST_WIDTH=21,LOAD=22,TAIL=23;
function birdShape(T,kind){
  const brown=kind==="sparrow",raptor=kind==="eagle";
  const colors=[],positions=[],uv=[],indices=[],plume=[],vane=[],change=Array.from({length:TAIL+1},()=>[]);
  const dark=raptor?0x2b211d:brown?0x3b281f:0x28303b;
  const breast=brown?0xe1c9a6:0xa6adba;
  const wing=brown?0x583824:0x56606e;
  const foot=raptor?0xc3914b:brown?0x996a4d:0xa95450;
  const {smoothstep}=T.MathUtils,paint=new T.Color();
  function vertex(x,y,z,c,part,shade=1,open,barbs){
    const id=positions.length/3;
    const leg=part==="leg",side=Math.sign(x);
    if(raptor && (part==="face"||part==="eye")){
      y-=.071;z+=.049;
    }
    const v=open||[x,y,z],feather=part==="wing"||part==="tail";
    const neck=part==="neck"||part==="body";
    const eye=part==="eye",face=part==="face"||eye,tilt=face?1:neck?smoothstep(y,.12,.178):0;
    const reach=face?1:part==="mantle"?smoothstep(z,.066,.116):neck?smoothstep(y,.123,.19):0;
    const gloss=part==="neck"&&!brown&&!raptor?1:0;
    const wingSide=part==="wing"?side:0;
    plume.push(wingSide*(1+abs(v[0])),tilt,gloss);
    if(barbs)vane.push(...barbs);
    else vane.push(0,0,neck?-1:0);
    positions.push(x,y,z);
    paint.set(c).multiplyScalar(shade);colors.push(paint.r,paint.g,paint.b);
    if(feather)uv.push((v[2]+.21*abs(v[0]))*3.2,abs(v[0])*6.2);
    else if(neck||part==="mantle")uv.push((x+.7*z)*19.4+sin(78*y)*.06,(y-.27*z)*18.6);
    else uv.push(0,0);
    const pad=(leg&&!raptor)?1-smoothstep(y,.018,.089):0;
    const flightPitch=!raptor&&(neck||face)?reach:0;
    change[OPEN].push(v[0]-x,v[1]-y-.036*flightPitch,v[2]-z+.049*flightPitch);
    // Feet stay flat through the launch crouch and extend before the wings
    // fold. Bend the toes back with the legs only while aloft.
    change[TUCK].push(0,(.063-.24*z)*pad,-.084*pad);
    const span=wingSide?max(0,abs(v[0])-.04):0;
    const wrist=max(span-.121,0);
    change[STROKE].push(0,span,-.054*span);
    change[FOLD].push(-side*span,0,-span*.075);
    change[WRIST].push(0,-wrist,.054*wrist);
    change[WRIST_WIDTH].push(-side*wrist,0,-.075*wrist);
    // Keep a curved breast when the bill dips. Its tip is at floor height
    // at full extension. The tail tips counterbalance the neck.
    const a=1.58*tilt,h=y-.115,d=z-.031;
    const counter=feather?max(0,-z)*.155:0;
    if(raptor){
      // Head compensation keeps the eyeline nearly level in a bank.
      change[PECK].push((y-.129)*reach,-x*reach,0);
    }else change[PECK].push(0,h*(cos(a)-1)-d*sin(a)+counter,d*(cos(a)-1)+h*sin(a)+.031*reach);
    // A linear interpolation cuts through the throat halfway down.
    // The half-angle correction carries the skull through a circular arc.
    const dy=cos(.5*a)-.5*(1+cos(a)),dz=sin(.5*a)-.5*sin(a);
    if(raptor)change[DIP].push(0,-(z-.097)*reach,(y-.127)*reach);
    else change[DIP].push(0,h*dy-d*dz,d*dy+h*dz);
    change[BLINK].push(eye?-side*.002:0,eye?((raptor?.133:.204)-y)*.93:0,0);
    change[LOOK].push((z-(raptor?.097:.053))*reach,0,-x*reach);
    change[REACH].push(0,0,reach*.023);
    for(const s of [-1,1]){
      const w=side===s?pad:0,k=PADS+(s===1?3:0);
      change[k].push(w,0,0);
      change[k+1].push(0,w,0);
      change[k+2].push(0,0,w);
      // Two coefficients per foot keep the toes oriented in world
      // space during a pivot while the hip turns above the planted leg.
      const j=TOES+(s===1?2:0),dx=x-.020*s;
      change[j].push(z*w,0,-dx*w);
      change[j+1].push(dx*w,0,z*w);
    }
    change[SQUAT].push(0,(pad-1)*.023,(1-pad)*.007);
    // Roll the crop over the loaded leg, attenuating the roll from the
    // nape upwards. The eyes stabilise while the torso passes beneath.
    const balance=(1-pad)*(1-.9*reach);
    change[LOAD].push(balance*(.008+.046*(y-.11)),.058*x*balance,0);
    // The fan swivels about the rump independently of the flight feathers.
    const fan=part==="tail"?max(0,-z-.065):0;
    change[TAIL].push(x*fan*4.1,fan*.27,fan*.016);
    return id;
  }
  function ring(k,i,n){
    const next=i===n-1?k-n+1:k+1;
    indices.push(k-n,k,next-n,next-n,k,next);
  }
  // Cross-sections through belly, crop, nape and skull. The two species
  // share the articulation but the sparrow has a shorter, fuller throat.
  const profile=[
    [.050,-.010,.001,.002],[.055,-.012,.026,.053],
    [.068,-.014,.044,.087],[.085,-.013,.056,.111],
    [.101,-.010,.060,.122],[.119,-.004,.058,.116],
    [.134,.004,.054,.103],[.144,.020,.050,.082],
    [.152,.034,.045,.061],[.161,.049,.039,.046],
    [.172,.059,.034,.038],[.181,.065,.032,.037],
    [.191,.070,.033,.038],[.201,.073,.033,.038],
    [.211,.073,.031,.035],[.221,.072,.025,.028],
    [.227,.071,.016,.018],[.230,.070,.001,.001]
  ];
  if(brown){
    profile.splice(6,6,[.134,.008,.056,.107],[.145,.021,.050,.087],
      [.155,.039,.045,.067],[.165,.051,.041,.053],
      [.175,.061,.038,.045],[.183,.067,.036,.042]);
    profile[15]=[.221,.071,.027,.029];
    profile[16]=[.229,.070,.018,.018];
    profile[17]=[.232,.069,.001,.001];
  }
  const tint=new T.Color(),ink=new T.Color();
  const rows=brown?
    [0xb29776,0xba9c7c,0xc7ae92,0xd5bda2,0xe5cfb5,0xeddcc3,0xf1e0c5,0xe9d4b5,
      0xebe0cc,0xf5e8cf,0xfcecd3,0xf4e7d3,0xf0e4d0,0xe4d2b7,0xaa6442,0x954e2a,0x9b5935,0xb56e44]:
    [0x6a707c,0x737887,0x848a95,0x969da9,0xa5aab6,0xadb3bf,0x9fa8b8,0x82889c,
      0x56586b,0x453c58,0x324843,0x36434d,0x424959,0x505766,0x586171,0x646d79,0x707683,0x717784];
  function coat(j,a,dist=0,shade=1,barbs){
    const t=Math.floor(j),f=j-t,u=cos(a),front=sin(a);
    const A=profile[max(0,t-1)],B=profile[t],C=profile[min(17,t+1)],D=profile[min(17,t+2)];
    const at=i=>B[i]+.5*f*(C[i]-A[i]+f*(2*A[i]-5*B[i]+4*C[i]-D[i]+f*(3*(B[i]-C[i])+D[i]-A[i])));
    const y=at(0),z=at(1),w=at(2),d=at(3);
    tint.set(rows[t]).lerp(ink.set(rows[min(17,t+1)]),f);
    if(brown){
      const bib=smoothstep(j,7.6,8.4)*(1-smoothstep(j,13.1,13.9))*smoothstep(front,.47+.11*cos(j),.78);
      const mask=smoothstep(j,11.6+.88*(1-front),12.9+.68*(1-front))*(1-smoothstep(j,13.9,14.8))*smoothstep(front,-.56,.25);
      // The cheek spot follows the cheek surface, as the head turns.
      const spot=hypot((y-.190)/.0068,(z+d*front-.059)/.0091);
      tint.lerp(ink.set(0x261e1c),max(mask,bib,1-smoothstep(spot,.52,1.47)));
      tint.lerp(ink.set(0x94623c),(1-smoothstep(j,7,10))*smoothstep(-front,.09,.78));
    }else if(j>6&&j<13)tint.lerp(ink.set(0x49556a),smoothstep(-front,.22,.94));
    // Carry the rump up towards the tail. Project the lower breast
    // forward on a continuous curve, keeping the throat slightly hollow.
    const rump=smoothstep(-front,.08,1)*(1-smoothstep(j,1.4,5.8));
    const crop=smoothstep(front,0,1)*(1-smoothstep(j,5,9));
    const x=(w+dist)*u,h=y+.028*rump+dist*.35*min(0,(j-4)*.34);
    const depth=z+(d+dist)*front+.003*rump+.006*crop;
    const ambient=.71+.29*smoothstep(h,.049,.113);
    return vertex(x,h,depth,tint,j>7&&j<12?"neck":"body",ambient*shade,undefined,
      barbs||[Math.acos(front)*6.45+.33*sin(36*y),y*93-.24*depth*93,-1]);
  }
  const segments=32;
  // A soaring bird carries its head in line with its keel. Loft sections
  // along the spine, including the broad scapular saddle and tapered rump.
  // Coordinates are metres in the same unscaled frame as the eye and bill.
  function mantle(){
    const sections=[
      [-.153,.108,.005,.006],[-.125,.108,.027,.017],[-.094,.107,.037,.025],
      [-.064,.105,.044,.037],[-.021,.103,.052,.046],[.018,.102,.056,.054],
      [.044,.103,.052,.052],[.074,.106,.042,.042],[.097,.116,.032,.032],
      [.116,.127,.032,.031],[.132,.128,.031,.029],[.148,.126,.024,.022],
      [.157,.124,.015,.014],[.160,.123,.003,.003]
    ];
    function point(j,a,offset=0){
      const i=Math.floor(j),t=j-i;
      const l=sections[max(0,i-1)],p=sections[i],r=sections[min(i+1,13)],f=sections[min(i+2,13)];
      const value=k=>p[k]+t*.5*(r[k]-l[k]+t*(2*l[k]-5*p[k]+4*r[k]-f[k]+t*(3*(p[k]-r[k])+f[k]-l[k])));
      return [cos(a)*(value(2)+offset),value(1)-sin(a)*(value(3)+offset),value(0)];
    }
    function skinned(j,a,d,h,barbs){
      const [x,y,z]=point(j,a,d);
      const sun=-sin(a),nape=smoothstep(j,6.3,9.9);
      tint.set(0x684732).lerp(ink.set(0x433127),smoothstep(sun,-.63,.32));
      tint.lerp(ink.set(0xb7864b),nape*(.66+.34*sin(2*a+.7)**2));
      tint.lerp(ink.set(0x3a241d),smoothstep(z,.114,.132)*(1-smoothstep(abs(y-.133),.008,.017)));
      return vertex(x,y,z,tint,"mantle",h,undefined,barbs||[a*5.6,z*79,-1]);
    }
    for(let line=0;line<=39;line++)for(let k=0;k<segments;k++){
      const id=skinned(line/3,tau*k/segments,0,1);
      if(line)ring(id,k,segments);
    }
    // Pointed tawny hackles give way to broader overlapping mantle feathers.
    for(let j=0;j<14;j++){
      const count=j>9?27:20;
      for(let i=0;i<count;i++){
        const seed=i*39.29+j*87.64,a=tau*(i+.49*j+.14*cos(seed))/count;
        const start=2.14+j*.662+.17*sin(seed),length=1.48+.13*sin(seed*.91);
        const buff=j>8?1.35:1.15;
        const base=positions.length/3;
        for(const t of [0,.63,.94,1]){
          const width=(1-.963*t**5)*3.48/count;
          for(const s of [-1,1]){
            skinned(start-length*t,a+width*s+.07*t*sin(seed),-.0015+.0039*t,
              (.77+.29*t)*buff*(1+.27*cos(seed)),[s,t,-2]);
          }
          const m=positions.length/3;
          if(m>base+2)indices.push(m-4,m-3,m-2,m-2,m-3,m-1);
        }
      }
    }
  }
  if(raptor)mantle();
  else for(let line=0;line<=33;line++)for(let i=0;i<segments;i++){
    const k=coat(line?(line+1)*.5:0,tau*i/segments);
    if(line)ring(k,i,segments);
  }
  // Stagger short lifted fringes around the breast and nape. The root
  // sinks into the contour, the tapered vane turns towards the tail.
  // Use the same deformation as the skin to follow head and crop motion.
  const roots=[];
  if(!raptor){
    for(let row=0;row<13;row++){
      const n=row<7?30:22;
      for(let i=0;i<n;i++){
        const seed=i*91.37+row*12.63;
        const a=(i+.43*row+.18*sin(seed))*tau/n;
        if(row<7&&sin(a)<-.02)continue;
        if(row>9&&sin(a)>.23)continue;
        const j=2.25+.84*row+.23*cos(seed*4);
        const extent=.92+.12*sin(seed*3.9);
        const lift=.00094+.00036*sin(seed*2.6);
        const shade=1.012+.042*cos(seed*1.5);
        const fringe=(e,v,height)=>{
          const angle=a+e*2.54/n-v*.13*cos(a);
          roots.push([positions.length/3,j-v*extent,angle]);
          return coat(j-v*extent,angle,height,shade*(.95+.08*v),[e,v,-2]);
        };
        const k=fringe(-.94,0,-.0018);
        fringe(.94,0,-.0018);fringe(-.87,.65,lift*.58);fringe(.87,.62,lift*.6);
        fringe(.21*sin(seed),1,lift);
        indices.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4);
      }
    }
  }
  // Ellipsoids, oriented tapered toes and articulated tarsi.
  function oval(x,y,z,w,h,d,c,part="eye",n=12){
    for(let j=0;j<=6;j++)for(let i=0;i<n;i++){
      const b=PI*j/6,a=tau*i/n;
      const k=vertex(x+w*cos(a)*sin(b),y+h*sin(a)*sin(b),z-d*cos(b),c,part,.93+.07*sin(a));
      if(j)ring(k,i,n);
    }
  }
  // The lower lid sits in the orbital skin. The iris, limbus and
  // bulging cornea share a shallow dome tilted towards the bill.
  function eye(s){
    const n=24;
    const iris=raptor?0xa06628:brown?0x63422b:0xc47729;
    const rings=[
      [.0100,-.0026,brown?0x513321:0x454954],[.0081,.0002,brown?0x78543e:0x6d615c],
      [.0075,.0010,brown?0xb68d60:0xa58670],[.0069,.0009,brown?0x34201a:0x745345],
      [.00645,.0005,0x231919],[.0061,.0011,0x231717],[.00575,.0014,iris],
      [.0047,.00195,brown?0x795135:0xefaf50],[brown?.0043:.00355,.00232,iris],
      [brown?.004:.0033,.00246,0x090808],[.0018,.00272,0x08090b],[.00005,.00281,0x08090b]
    ];
    for(const [j,[r,d,c]] of rings.entries())for(let i=0;i<n;i++){
      const a=tau*i/n,z=cos(a)*r,y=sin(a)*r*(j<5?.87:.96);
      const lid=j<5,shade=(lid?.88:.99)+.12*sin(39*a+j*.34);
      const k=vertex(s*((raptor?.0294:.0307)+.919*d-.36*z-.1*y),.204+y+.1*d,.086+.932*z+.36*d,
        c,lid?"face":"eye",shade,undefined,lid?undefined:[z*160,y*160,-3]);
      if(j)ring(k,i,n);
    }
  }
  // Separate maxilla and mandible meet at the curved gape. The cutting
  // edges darken, the upper bill turns down slightly at the point.
  function bill(){
    const sections=brown?[
      [.096,.193,.013,.012,.010],[.108,.193,.0126,.0116,.0096],
      [.116,.1925,.0108,.0102,.0081],[.126,.1915,.008,.007,.006],
      [.138,.189,.0037,.0037,.0026],[.145,.187,.00014,.00031,.00017]
    ]:[
      [.094,.193,.012,.010,.009],[.107,.193,.0112,.009,.0085],
      [.119,.192,.0087,.007,.0064],[.129,.1915,.0071,.0061,.0045],
      [.137,.191,.0049,.0045,.0032],[.142,.189,.00265,.003,.0018],
      [.145,.187,.00016,.00027,.0001]
    ];
    const n=16;
    for(const upper of [true,false]){
      for(const [j,[z,y,w,h,l]] of sections.entries())for(let i=0;i<n;i++){
        const a=tau*i/n,t=sin(a),edge=abs(t)<.05;
        const dy=upper?max(-.00021,t*h):min(.00018,t*l);
        const base=brown?(upper?0x413932:0x8b6b52):(upper?0x45414a:0x494149);
        const shade=(edge?.52:.96)*(1+.12*cos(a*4));
        const k=vertex(w*cos(a)*(upper?1:.96),y+dy,z,edge?0x171415:base,"face",shade);
        if(j)ring(k,i,n);
      }
    }
    for(const s of [-1,1]){
      if(brown){
        oval(.0107*s,.198,.110,.0016,.0012,.0027,0x221710,"face");
        oval(.0122*s,.193,.104,.0018,.0012,.006,0xcc9153,"face");
      }else{
        const cere=[[.099,.200,.009,.004],[.108,.200,.0067,.0054],[.114,.1995,.0053,.0046],
          [.118,.198,.0047,.004],[.122,.197,.0035,.0028],[.124,.197,.00055,.0004]];
        for(const [j,[z,y,w,h]] of cere.entries())for(let i=0;i<12;i++){
          const a=tau*i/12;
          const k=vertex(s*.0049+w*cos(a),y+h*sin(a),z,0xdfd5c5,"face",.91+.11*sin(a)+.046*cos(3*i+5*j));
          if(j)ring(k,i,12);
        }
        oval(.0094*s,.1989,.115,.00096,.0013,.0039,0x5d514a,"face");
      }
    }
  }
  function limb(s,rows){
    const n=8;
    for(const [j,[x,y,z,r,c=foot]] of rows.entries()){
      const prev=rows[max(0,j-1)],next=rows[min(rows.length-1,j+1)];
      const angle=atan2(next[2]-prev[2],next[1]-prev[1]);
      const bend=atan2(s*(next[0]-prev[0]),hypot(next[1]-prev[1],next[2]-prev[2]));
      for(let i=0;i<n;i++){
        const a=tau*i/n,across=r*sin(a),along=-sin(bend)*cos(a)*r;
        const depth=z+cos(angle)*across+sin(angle)*along;
        const height=y-sin(angle)*across+cos(angle)*along;
        const k=vertex(s*x+cos(a)*cos(bend)*r,max(.00016,height),depth,c,"leg",.94+.12*sin(a),
          undefined,[y*530+z*137,cos(a),-4]);
        if(j)ring(k,i,n);
      }
    }
  }
  function leg(s){
    const pad=brown?0x9a7052:0xc47668;
    limb(s,[[.020,.089,.005,.014,breast],[.020,.062,-.014,.012,breast],
      [.020,.051,-.018,.008,breast],[.020,.046,-.018,.005,0x786358],
      [.020,.042,-.0165,.0046],[.020,.040,-.015,.0049,pad],
      [.020,.036,-.013,.0034],[.020,.019,-.004,.0029],[.020,.008,.001,.0035],
      [.020,.005,.003,.0043,pad],[.020,.0028,.004,.0037],[.020,.001,.005,.001]]);
    for(const k of [-1,0,1,2]){
      const length=k===2?-.022:k===0?.037:.025;
      const dx=k===2?-.002:.015*k;
      const toe=(t,y,r,c)=>[.020+dx*t,y,.003+t*length,r,c];
      limb(s,[toe(0,.004,.0029),toe(.22,.003,.0027,pad),toe(.31,.0026,.0025),
        toe(.47,.0021,.002),toe(.56,.0023,.0024,pad),toe(.66,.002,.00194),
        toe(.76,.0024,.00225),toe(.82,.0023,.002,pad),toe(.84,.0025,.0015,0x53453b),
        toe(.91,.00235,.00112,0x403730),toe(.97,.00125,.00061,0x342e2a),
        toe(1,.00034,.00017,0x251f1d)]);
    }
  }
  // Shoulder to wrist is a thick, rounded aerofoil. The fingers splay
  // beyond the leading edge, while the secondaries grow progressively
  // shorter towards the back. Feather order is mirrored on the left.
  function soaringWing(s){
    function strip(b,flip){
      const [a,c]=flip?[b+1,b]:[b,b+1];
      indices.push(a,c,a+2,a+2,c,c+2);
    }
    const leading=x=>.077+.012*sin(19*x)-.021*smoothstep(x,.137,.252);
    const upper=(x,z)=>.149+.009*sin(11*x)-.007*smoothstep(x,.14,.28)-.15*(leading(x)-z);
    // Open primaries have emarginated tips. Their shafts splay in plan
    // and flex independently above the flat trailing margin.
    const fingers=[[.338,.083],[.382,.064],[.407,.038],[.415,.004],[.408,-.027],[.394,-.055],
      [.369,-.079],[.345,-.092],[.321,-.105],[.297,-.111]];
    let serial=0;
    function feather(x0,z0,x1,z1,radius,row,slot,spread,tail=false){
      const dx=x1-x0,dz=z1-z0,len=hypot(dx,dz),id=++serial;
      const seed=9.81*id+.71*s,accent=.91+.15*sin(seed);
      for(const t of [0,.24,.53,.69,.78,.86,.923,.967,.99,1]){
        // Narrow the outer vane before the tip, leaving an air slot.
        const notch=1-spread*.56*smoothstep(t,.52,.81);
        const width=radius*notch*Math.sqrt(max(.001,1-smoothstep(t,.86,1)**2));
        const arc=.0032*sin(PI*t)*cos(seed);
        for(const side of [-1,1]){
          const off=side*width+arc;
          const x=x0+t*dx-off*dz/len,z=z0+t*dz+off*dx/len;
          const y=tail?.112-.009*t-.012*slot*t+.00037*side:
            upper(x,z)+.00043*slot+.0023*row+.0021*sin(PI*t)+.00048*side+
            spread*(.017+.009*sin(seed))*t**4;
          const pale=tail?.24:row?.38:.21;
          tint.set(tail?0x48352e:row?0x655044:0x413834);
          tint.lerp(ink.set(0xb79878),(.1+.27*smoothstep(t,.88,1))*pale*2);
          tint.multiplyScalar(accent*(.55+.48*smoothstep(t,.19,.74))*(1-.28*smoothstep(t,.88,1)));
          vertex(s*x,y,z,tint,tail?"tail":"wing",1,undefined,[side,t,id]);
        }
        if(t)strip(positions.length/3-4,s===-1);
      }
    }
    for(let i=0;i<6;i++){
      const u=i/5;
      feather(.009*u,-.079,.053*u,-.223+.022*u*u,.011,0,u,0,true);
    }
    for(const [i,[x,z]] of fingers.entries())
      feather(.179+.024*(1-i/9),.055-.047*i/9,x,z,.021,0,i/4,1-smoothstep(i,3,7));
    for(let i=0;i<14;i++){
      const u=i/13;
      feather(.179-.161*u,.035,.268-.222*u,-.114-.017*sin(u*PI)+.046*u**6,.017,0,1.8+u,0);
    }
    for(let row=1;row<=3;row++){
      for(let i=0;i<18;i++){
        const u=i/17,x=.204-.185*u;
        const end=x+(.122-.026*row)*(1-u)**1.23+.013;
        const z=leading(x)-.008;
        const edge=-.139+.04*row+(.082-.008*row)*(1-u)**5+.016*u**4;
        feather(x,z,end,edge+.0024*cos(i*9.3+row),.014,row,u+1.8,0);
      }
    }
    // A continuous section joins the mantle to the projecting wing.
    for(let j=0;j<=20;j++){
      const t=j/20,x=.016+.235*t;
      const tip=1-smoothstep(t,.65,1),thick=.017*tip+.001;
      for(let k=0;k<16;k++){
        const a=tau*k/16,z=leading(x)-(.048*tip+.015)*(1-cos(a));
        const y=upper(x,z)-thick*(.34+sin(a))-.009*(1-smoothstep(x,.017,.061));
        const id=vertex(s*x,y,z,0x624c3e,"wing",.89+.13*cos(5*a),undefined,[x*75+z*13,z*69,-5]);
        if(j){
          const l=k===15?id-15:id+1;
          if(s<0)indices.push(id-16,id,l-16,l-16,id,l);
          else indices.push(id-16,l-16,id,l-16,l,id);
        }
      }
    }
  }
  if(!raptor)bill();
  else{
    const amber=0xd59e3a;
    for(const s of [-1,1]){
      oval(.022*s,.213,.086,.009,.0038,.011,0x9e7048,"face");
      oval(.011*s,.196,.115,.0018,.0026,.0043,0x52371e,"face");
    }
    const beak=[
      [.094,.192,.014,.013,amber],[.112,.194,.012,.011,amber],[.126,.194,.009,.009,amber],
      [.135,.191,.007,.006,0xbf8533],[.141,.186,.005,.004,0x61422c],
      [.144,.179,.0038,.003,0x37281f],[.143,.172,.002,.002,dark],[.138,.166,.0002,.0002,dark]
    ];
    for(const [j,[z,y,w,h,c]] of beak.entries()){
      const prev=beak[max(0,j-1)],next=beak[min(beak.length-1,j+1)];
      const pitch=atan2(prev[1]-next[1],next[0]-prev[0]);
      for(let i=0;i<10;i++){
        const a=tau*i/10;
        const k=vertex(cos(a)*w,y+h*sin(a)*cos(pitch),z+h*sin(a)*sin(pitch),c,"face",sin(a)<0?.64:1);
        if(j){const l=i===9?k-9:k+1;indices.push(k-10,l-10,k,l-10,l,k);}
      }
    }
  }
  for(const s of [-1,1]){
    eye(s);
    if(raptor){
      soaringWing(s);
      // Talons fold backwards into the lower breast feathers.
      limb(s,[[.021,.077,-.029,.011,0x684123],[.021,.059,-.054,.007,0x70492d],
        [.022,.067,-.082,.004],[.022,.072,-.091,.005]]);
      for(let i=-1;i<=1;i++){
        limb(s,[[.022,.072,-.091,.003],[.022+.004*i,.074,-.103,.003],
          [.022+.006*i,.077,-.106,.0018,0x4e3924],[.022+.005*i,.082,-.103,.0002,dark]]);
      }
      continue;
    }
    leg(s);
    // Long primary tips, secondaries, then three overlapping tracts
    // of coverts. Seat the roots inside the shoulder. The thumb side
    // narrows first, giving each folded vane a slightly asymmetric tip.
    const counts=[12,11,10,9,8];
    for(const [row,count] of counts.entries()){
      for(let i=0;i<count;i++){
        const u=i/(count-1),seed=13.91*i+8.31*row;
        const extent=[1,.789,.594,.445,.33][row]*(1+.029*sin(seed));
        const span=.323*(1-.723*u**1.53-.066*(1-u)**15);
        const tipZ=.092-.222*(1-(1-u)**2.3)+.014*u**6;
        let last;
        for(const q of [0,.24,.51,.73,.823,.889,.94,.978,1]){
          const v=extent*q,curve=sin(PI*q);
          const cap=smoothstep(q,row?.76:.847,1);
          const width=Math.sqrt(max(.004,1-cap*cap));
          const band=q>.765&&q<.98&&row>0&&row<3;
          const shade=(1+.077*sin(seed)+.045*cos(i*9))*(q>.98?.92:1);
          let col;
          if(brown)col=(
            row===0?0x47312b:row===1?0x73503a:
            q>.94&&row<4?0xe8cfa7:band?0x412923:i%3===0?0x975f36:0xbd8551);
          else col=row===0&&v>.43?0x353c4b:row===1&&v>.69?0x485163:
            band?0x242938:q>.97&&row===2?0x737c90:0x959eae;
          const pair=[];
          for(const side of [-1,1]){
            const m=u+side*.7*width/(count-1);
            const camber=sin(PI*m),arc=.51-m;
            // Use a common convex folded surface at equal distances
            // from the joint. Each shorter set sits on top of the last.
            const sweep=sin(PI*v);
            const x=.043+.020*camber-.038*v*v-.041*(1-v)**16+.0024*row+
              .00026*i+.004*sweep+.00028*side*width;
            const y=.118+arc*(.077-.043*v)-.025*v*v+.016*v*v*m*m+
              .006*sweep-.0016*side*width+.0008*row+.00058*sin(seed)*curve;
            const z=.068-.115*arc*arc-v*(.254-.097*m*m-.027*(1-u)**9)+.0018*side*width;
            const sep=.026*width*side;
            const open=[s*(.031+v*span-sep*u),.136+.022*curve+.004*row-.013*u+.0013*i,
              .059+v*(tipZ-.059)-sep*(1-u*.69)+.009*curve];
            const id=1+i+row*19+(brown?110:0);
            pair.push(vertex(s*x,y,z,col,"wing",shade*(.91+.094*side),open,[side,q,id]));
          }
          if(last)indices.push(last[0],last[1],pair[0],pair[0],last[1],pair[1]);
          last=pair;
        }
      }
    }
    for(let i=0;i<5;i++){
      const u=i*.25,b=positions.length/3;
      for(const q of [0,.38,.75,.94,1])for(const e of [-1,1]){
        const x=(u*.027*q+e*.009*(1-.43*q**11))*s,z=-.065-q*(.143-.017*u);
        vertex(x,.119-.030*q-.005*u-.0013*e,z,q>.8?dark:wing,"tail",1,[x*(1+q*1.68),.104-.019*q,z],[e,q,1+i]);
      }
      for(let j=b;j<b+8;j+=2)indices.push(j,j+1,j+2,j+2,j+1,j+3);
    }
  }
  const g=new T.BufferGeometry();
  for(const [key,data,size] of [["position",positions,3],["uv",uv,2],["color",colors,3],["plume",plume,3],["vane",vane,3]])
    g.setAttribute(key,new T.Float32BufferAttribute(data,size));
  g.setIndex(indices);g.computeVertexNormals();g.morphTargetsRelative=true;
  // Blend the barbs with the surface beneath to avoid hard triangular facets.
  const normals=g.attributes.normal,n=new T.Vector3(),base=new T.Vector3();
  for(const [id,j,a] of roots){
    const row=Math.round(2*j-1),col=Math.round(a*segments/tau);
    base.fromBufferAttribute(normals,row*segments+(col+segments)%segments);
    n.fromBufferAttribute(normals,id).lerp(base,.78).normalize();
    normals.setXYZ(id,n.x,n.y,n.z);
  }
  g.morphAttributes.position=change.map(a=>new T.Float32BufferAttribute(a,3));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.123,0),.48);
  return g;
}

// Use the same baked Blender down relief on folded and open wings. Blend
// the feather normals towards their new span and rotate the neck sheen.
function featherFinish(material,raptor){
  if(raptor)material.defines={...material.defines,RAPTOR_FLIGHT:1};
  material.onBeforeCompile=s=>{
    s.vertexShader="attribute vec3 plume,vane;\nvarying vec3 pennon;\nvarying float gorget;\n"+s.vertexShader.replace(
      "#include <beginnormal_vertex>",`#include <beginnormal_vertex>
       gorget=plume.z;pennon=vane;
       float arc=${raptor?"morphTargetInfluences[15]*plume.y":"morphTargetInfluences[4]*plume.y*1.58"};
       objectNormal.yz=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*objectNormal.yz;
       if(abs(plume.x)>.5){
         float distal=smoothstep(.117,.217,abs(plume.x)-1.);
         float wave=morphTargetInfluences[1]-distal*morphTargetInfluences[3];
         float sweep=1.-morphTargetInfluences[2]-distal*morphTargetInfluences[21];
         ${raptor?`
         vec2 turn=normalize(vec2(sweep,wave*sign(plume.x)));
         objectNormal.xy=mat2(turn.x,turn.y,-turn.y,turn.x)*objectNormal.xy;`:`
         // Folded birds build each vane from the tip side toward the
         // body. Positive X exposes the back face to the sky.
         vec3 extended=normalize(vec3(-wave*sign(plume.x),sweep,.12))*(-sign(plume.x));
         objectNormal=mix(objectNormal,extended,morphTargetInfluences[0]);`}
       }`);
    s.fragmentShader="varying vec3 pennon;\nvarying float gorget;\n"+s.fragmentShader.replace(
      "#include <normal_fragment_maps>",`#include <normal_fragment_maps>
       #ifdef USE_BUMPMAP
         float barb=texture2D(bumpMap,vBumpMapUv).r;
         diffuseColor.rgb*=.87+.253*barb;
       #endif
       // A pale shaft, fine inclined barbs and a narrow shaded overlap.
       // Derivatives suppress the high frequencies in distant views.
       float across=abs(pennon.x-.08),along=pennon.y;
       float filament=along*91.-across*3.5+pennon.z*.67;
       float fine=1.-smoothstep(.24,.62,fwidth(filament));
       float detail=1.-smoothstep(.025,.37,fwidth(across));
       float scale=1.-smoothstep(.07,.47,fwidth(pennon.x)+fwidth(pennon.y));
       if(pennon.z< -4.5){
         // Lesser covert rows lie across a convex leading edge. Offset
         // each row and taper its dark seam to a narrow rounded tip.
         float u=pennon.x+.094*sin(pennon.x*3.19);
         float v=pennon.y+.15*sin(u*1.43)+.056*sin(u*5.41);
         float row=floor(v),cell=u+.45*row;
         float id=fract(sin(dot(vec2(floor(cell),row),vec2(11.8,5.33)))*3874.61);
         float x=abs(2.*fract(cell)-1.);
         float d=fract(v)-.41*x*x;
         float rim=1.-smoothstep(.023,.135,abs(d));
         float flute=1.-smoothstep(.01,.15,x);
         float grain=sin(48.*v+19.*x+id*4.71);
         diffuseColor.rgb*=1.+scale*(.55*(id-.5)-.37*rim+.18*flute+.09*grain+.32*(.47-fract(v)));
       }else if(pennon.z< -3.5){
         float scute=fract(pennon.x-.32*pennon.y*pennon.y);
         diffuseColor.rgb*=1.+scale*(.23*smoothstep(.57,.88,scute)-.21*(1.-smoothstep(0.,.19,scute)));
       }else if(pennon.z< -2.55){
         float a=atan(pennon.y,pennon.x+.0001);
         float r=length(pennon.xy);
         float fleck=sin(a*57.+r*4.+1.8*cos(a*19.));
         diffuseColor.rgb*=1.+scale*(.17*fleck+.13*sin(a*16.+r*8.));
         roughnessFactor=.30;
       }else if(pennon.z< -.5){
         float grain=sin(49.*pennon.x+2.5*along+1.6*sin(24.*pennon.x-3.*along));
         float fibre=sin(104.*pennon.x+5.2*along-.98*grain);
         if(pennon.z< -1.5){
           float shaft=1.-smoothstep(.01,.14,across);
           diffuseColor.rgb*=1.+detail*(.11*shaft+.085*grain+.068*fibre-.07*across);
         }else{
           float row=floor(along),cell=pennon.x+.46*row;
           float seed=fract(sin(dot(vec2(floor(cell),row),vec2(34.4,17.8)))*2483.28);
           float arc=fract(along)-.27*pow(abs(fract(cell)-.5)*2.,2.)-.21*seed;
           float tip=smoothstep(-.21,.12,arc)*(1.-smoothstep(.13,.44,arc));
           diffuseColor.rgb*=1.+scale*((.5-seed)*.11+.15*(tip-.29)+.075*grain+.074*fibre);
         }
       }
       if(pennon.z>.5){
         float shaft=1.-smoothstep(.008,.084,across);
         float rim=smoothstep(.65,.98,across);
         float overlap=smoothstep(.91,.99,along);
         float buff=step(110.,pennon.z);
         float marks=.066*sin(6.283*filament)+.053*sin(13.9*filament+.4);
         diffuseColor.rgb*=1.+detail*(.59*shaft-.23*rim+.22*overlap-.07*across)+fine*marks;
         diffuseColor.rgb+=vec3(.46,.28,.154)*buff*detail*(rim*.53+overlap*.26);
       }
       float sheen=abs(dot(normal,normalize(vViewPosition)));
       diffuseColor.rgb+=gorget*mix(vec3(.094,.009,.097),vec3(.008,.092,.073),smoothstep(.28,.89,sheen));`).replace("#include <opaque_fragment>",`
       if(abs(pennon.z+3.)<.43){
         vec3 gaze=reflect(-normalize(vViewPosition),normal);
         float sky=1.;
         #if NUM_HEMI_LIGHTS > 0
           sky=clamp(length(hemisphereLights[0].skyColor),.05,1.);
         #endif
         vec2 delta=pennon.xy-vec2(.31-.13*gaze.x,.34);
         float catchlight=1.-smoothstep(.066,.15,length(delta));
         float glint=1.-smoothstep(.02,.08,length(delta+vec2(.16,.05)));
         float glass=smoothstep(.03,.91,pennon.y+.13*gaze.y);
         outgoingLight+=sky*(vec3(.098,.136,.17)*glass+vec3(catchlight+.43*glint));
       }
       #include <opaque_fragment>`);
  };
}
// The same acceleration and flare drive both the visible flight and the
// short, time-stamped forecasts. Only construct one forecast per launch.
function alongFlight(t,duration){
  const left=duration-t;
  return (t<.23?.5*t*t/.23:left<.43?duration-.33-.5*left*left/.43:t-.115)/(duration-.33);
}
function departureSlot(curve,duration,bird,start,routes,point){
  // Predict overlapping corridors, including the start and finish of a
  // neighbour's trip. Wait on solid ground rather than nudging a moving
  // bird off its arc, which could send it through the roof on approach.
  const tick=.04,steps=Math.ceil(duration/tick),lane=new Float32Array((steps+1)*4);
  const size=bird.scale.x;
  for(let i=0;i<=steps;i++){
    const t=min(duration,i*tick);
    curve.getPointAt(alongFlight(t,duration),point);
    lane[4*i]=point.x;lane[4*i+1]=point.y+size*.12;lane[4*i+2]=point.z;
    lane[4*i+3]=size*(.155+.20*min(1,t/.19,(duration-t)/.21));
  }
  let wait=0,best=-1;
  for(let lag=0;lag<=18;lag++){
    let score=1;
    for(const other of routes.values()){
      const shift=(start-other.start)/tick+lag*2;
      const offset=Math.floor(shift),mix=shift-offset,path=other.lane;
      // Interpolate the other bird at the same instant instead of assuming
      // that frame rate or individual reaction times are identical.
      for(let j=0;j<=steps;j++){
        const at=offset+j,k=4*max(0,min(other.steps,at));
        const l=at>=0&&at<other.steps?k+4:k;
        const r=lane[4*j+3]+path[k+3]+.035;
        const dx=lane[4*j]-path[k]-mix*(path[l]-path[k]);
        if(abs(dx)>r)continue;
        const dz=lane[4*j+2]-path[k+2]-mix*(path[l+2]-path[k+2]);
        const dy=lane[4*j+1]-path[k+1]-mix*(path[l+1]-path[k+1]);
        score=min(score,(dx*dx+dy*dy+dz*dz)/(r*r));
        if(score<=best)break;
      }
      if(score<=best)break;
    }
    if(score>best){best=score;wait=lag*2*tick;}
    if(score>=1)break;
  }
  routes.set(bird,{start:start+wait,steps,lane});
  return wait;
}

// The arm lifts first. Primaries trail during recovery, then catch
// up on the power stroke. Resolve both segments in angles to preserve
// the actual length of the hand through the direction change.
function flap(w,stroke,lag,weight){
  const alpha=Math.asin(stroke),tip=alpha-lag;
  w[STROKE]=stroke*weight;
  w[FOLD]=(1-cos(alpha))*weight;
  w[WRIST]=(stroke-sin(tip))*weight;
  w[WRIST_WIDTH]=(cos(alpha)-cos(tip))*weight;
}

export function gardenFlock(T,root,{materials,textures,barriers,barrier,daylight,lightField,invalidate,sharedTexture}){
  const V=(...v)=>new T.Vector3(...v);
  const {smoothstep,clamp}=T.MathUtils;
  const group=new T.Group();group.name="garden-flock";root.add(group);
  const house=dovecote(T,materials,textures,invalidate,sharedTexture);
  group.add(house);lightField?.receive(house.material,false);lightField?.castMoving(house);
  // Allow for both ledges at head height, including the hexagon's corners.
  const width=2*.661/cos(step/2),depth=2*.661,height=3.092;
  if(barrier)barrier(cx,cz,width,depth,height);
  else barriers?.push({x:cx,z:cz,width,depth,height});
  const shapes=new Map(),coats=new Map();
  const finish=animalFinish(T,textures,invalidate);
  function bird(kind,tone,scale){
    if(!shapes.has(kind))shapes.set(kind,birdShape(T,kind));
    if(!coats.has(tone)){
      const m=new T.MeshStandardMaterial({color:tone,vertexColors:true,roughness:.84,side:T.DoubleSide});
      finish?.surface(m,"down",.013);featherFinish(m,kind==="eagle");
      materials.push(m);coats.set(tone,m);
      // The eagle stays high above the canopy. It projects its animated
      // silhouette onto the grounds, but must not resample its own older
      // silhouette between updates of the low-frequency ground atlas.
      if(kind!=="eagle")lightField?.receive(m,false);
    }
    const mesh=new T.Mesh(shapes.get(kind),coats.get(tone));
    mesh.name="garden-"+kind;
    mesh.scale.setScalar(scale);group.add(mesh);
    return mesh;
  }
  const eagle=bird("eagle",0xffffff,2.79);
  eagle.userData.behavior="soar";
  lightField?.castMoving(eagle);
  const flock=[],small=[],routes=new Map();
  let localTime=0;
  const eye=V(),tangent=V(),next=V();
  const shade=contactShadows(T,group,materials,textures);
  let alarm=-Infinity;
  function add(i,dx,dz,sparrow){
    const x=cx+dx,z=cz+dz;
    const size=sparrow ? .43+.024*sin(i) : .974+.083*cos(3*i);
    const tones=[0xe7dfd6,0xfafcff,0xb9bfca,0xf2f3f9,0x939599,0xe0d7c7];
    const mesh=bird(sparrow?"sparrow":"pigeon",tones[i],size);
    small.push(mesh);
    const angle=(i%3-1)*step+(sparrow?PI:0);
    const radial=(r,y)=>V(cx+r*sin(angle),y,cz+r*cos(angle));
    const landing=radial(.560,i<3?1.492:1.945),feeding=V(x,-.001,z);
    const w=mesh.morphTargetInfluences,offset=i*2.419+(sparrow?3.71:0);
    const side=sparrow||x<cx?-1:1;
    let perched=!sparrow && i%2===0,travel,progress=0,round=0,duration=0,pending=false;
    let rest=(sparrow?6.7:2.7)+i*2.13,phase=offset,settle=0;
    const p=mesh.position,rot=mesh.rotation;
    p.copy(perched?landing:feeding);rot.set(0,perched?angle:offset,0,"YXZ");
    lightField?.castMoving(mesh);
    const contacts=shade.allocate();
    const feet=[{s:-1},{s:1}];
    let stepping=0,hopHeading=0,pause=.32+.46*sin(3*offset);
    let thrust=0,bankAngle=0;
    const hopTime=.174;
    function target(f,ahead=0){
      const lateral=f.s*.020*size;
      f.goalX=p.x+cos(rot.y)*lateral+sin(rot.y)*ahead;
      f.goalZ=p.z-sin(rot.y)*lateral+cos(rot.y)*ahead;
    }
    function resetFeet(){
      for(const f of feet){
        target(f);f.x=f.goalX;f.z=f.goalZ;f.yaw=rot.y;
      }
    }
    resetFeet();
    function turn(a,amount){
      const d=a-rot.y;
      rot.y+=clamp(atan2(sin(d),cos(d)),-amount,amount);
    }
    function depart(dt){
      // Separate lanes uphill and back to the ledges. The outside birds
      // sweep wider, the smaller flock skirts the roof before lining up.
      const wave=offset+round++*1.93;
      const rise=3.08+.32*i+.62*sin(wave)**2;
      const path=[perched?feeding:p.clone(),V(x+.48*side,.41,z+.5),
        V(x+1.53*side,1.59,z+1.16+.22*cos(wave)),
        V(cx+side*(3.31+.11*i),rise,cz+2.67+.37*i)];
      if(sparrow){
        path.push(V(cx-4.15-.26*cos(wave),rise+.29,cz-1.21-.29*i));
        if(sin(angle)>-.35)path.push(V(cx-1.31,rise,cz-3.79));
      }else if(abs(sin(angle))<.1){
        path.push(V(cx+side*1.81,rise-.19,cz+4.62));
      }
      path.push(radial(3.13,landing.y+.88),radial(1.69,landing.y+.24),
        radial(1.05,landing.y+.098),landing);
      if(perched){
        // Opposing traffic leaves the roost along the high, outer arc.
        // A delay alone cannot separate two birds on a shared centreline.
        for(let j=2;j<path.length-3;j++){
          path[j].x+=side*.71;path[j].y+=.61;
        }
        path.reverse();
      }
      travel=new T.CatmullRomCurve3(path);
      travel.arcLengthDivisions=96;
      duration=travel.getLength()/(sparrow?4.66:4.02)+(sparrow?.028:.055)*i;
      const preload=.224+.032*sin(wave);
      progress=-preload-departureSlot(travel,duration,mesh,localTime+preload-dt,routes,next);
      mesh.userData.behavior="flight";
    }
    // Give the bird a short look ahead. A neighbour in the next step
    // makes it hesitate or turn back towards seed, never slide sideways.
    function clearStep(heading,length){
      const x=p.x+length*sin(heading),z=p.z+length*cos(heading);
      if(!feedingGround(x,z,.918))return false;
      for(const other of small){
        if(other===mesh||other.position.y>.22)continue;
        const dx=x-other.position.x,dz=z-other.position.z;
        const radius=.299*(size+other.scale.x);
        if(dx*dx+dz*dz<radius*radius)return false;
      }
      return true;
    }
    function walk(t,dt){
      const at=t+offset,perchTurn=perched?angle:rot.y;
      const delta=perchTurn-rot.y;
      const rotating=perched && abs(atan2(sin(delta),cos(delta)))>.035;
      const radius=hypot(p.x-x,p.z-z);
      let speed=0,hop=0,progression=0;
      // Short, separate bouts rather than moonwalking against a radius
      // clamp. Sparrows propel both feet from the same point.
      if(!perched){
        const moving=pending?0:smoothstep(cos(1.74*at+sin(.68*at)),.08,.73);
        if(sparrow){
          pause-=dt;
          if(pause<0 && !stepping && !pending){
            let a=radius>.146?atan2(x-p.x,z-p.z):rot.y+.88*cos(2.2*at);
            if(!clearStep(a,.118))a=atan2(x-p.x,z-p.z);
            if(clearStep(a,.118)){
              stepping=.001;hopHeading=a;
              phase=atan2(sin(a-rot.y),cos(a-rot.y));
            }
            pause=.226+(cos(2.61*at)>.01?.14:1.25+.42*sin(at));
          }
          if(stepping){
            const u=min(1,stepping+dt/hopTime),change=u-stepping;
            progression=u;
            hop=4*u*(1-u);
            rot.y+=phase*change;
            const dist=.088*change;
            // Body can yaw in the air, but takeoff determines momentum.
            p.x+=sin(hopHeading)*dist;p.z+=cos(hopHeading)*dist;
            // Ballistic arc between two flat landing points. Feet and
            // tail retract and redeploy without lifting the whole body.
            p.y=feeding.y+.5*9.81*hopTime*hopTime*u*(1-u);
            if(u===1)settle=1;
            stepping=u===1?0:u;
            resetFeet();
          }
        }else{
          const clear=clearStep(rot.y,.094);
          const heading=!clear||radius>.202?atan2(x-p.x,z-p.z):offset+.72*sin(1.41*at);
          turn(heading,dt*3.22*moving);
          speed=(clear?.198:0)*size*moving;
          p.x+=speed*dt*sin(rot.y);p.z+=speed*dt*cos(rot.y);

        }
      }else if(rotating){
        turn(angle,dt*3.34);
      }
      const moving=smoothstep(speed,.008,.148);
      const lean=sparrow?hop:moving;
      // Stagger isolated pecks, press the neck forward and pause to look
      // up between pecks. A short recoil follows the landing.
      settle=max(0,settle-dt*4.35);
      const gather=sparrow&&!perched&&!stepping&&!pending?1-smoothstep(pause,0,.093):0;
      const impact=1-settle;
      const absorb=sin(PI*impact)*(1.38-.94*impact);
      w[SQUAT]=.63*absorb+.57*gather;
      w[TUCK]=sparrow?.49*hop:0;
      w[TAIL]=sparrow?.62*gather+.82*hop*(1-2*progression)-.49*absorb:-.26*absorb;
      w[LOAD]=0;
      w[LOOK]=(.34*sin(1.74*at)+.16*sin(4.17*at))*smoothstep(cos(at*1.27),-.94,.51);
      const peck=smoothstep(cos((sparrow?12.4:8.3)*at+.51*sin(at)),.16,.96);
      w[PECK]=perched?.035+.023*sin(at*2):min(1,.065+.038*sin(3.14*at)+.954*peck*
        (1-lean)*smoothstep(cos(at*1.29),-.61,.19))*(1-settle)*(1-gather);
      // A short eye-led head turn followed by a still fixating interval.
      const alert=(1-w[PECK])*(1-lean);
      const glance=smoothstep(sin(2.18*at+.42*cos(3.6*at)),-.29,.29)-.5;
      w[LOOK]+=.26*alert*glance;
      const breath=sin((sparrow?7.8:4.4)*at);
      w[TAIL]+=.061*breath*alert;
      const scanning=.14*sin(2.3*at)+.047*alert*breath;
      w[REACH]=scanning+.29*hop;
      w[LOOK]*=1-.81*w[PECK];
      if(sparrow&&!perched)return;
      // Stabilise the head during the single-support phase. Advance it
      // as the free foot reaches forward, with a short double-support
      // interval. Timing follows real leg motion including a slow pivot.
      thrust=max(-.61,thrust-speed*dt/(size*.023));
      for(const [i,f] of feet.entries()){
        target(f);
        const reach=hypot(f.goalX-f.x,f.goalZ-f.z);
        if(!pending && !stepping && reach>(speed>.02?.019:.008)*size){
          stepping=i+1;
          f.u=0;f.startX=f.x;f.startZ=f.z;f.startYaw=f.yaw;
        }
        if(stepping===i+1){
          const previous=f.u;
          f.u=min(1,f.u+dt/(rotating?.134:.16));
          if(f.u>.97)f.u=1;
          const thrustPhase=smoothstep(f.u,.31,.95);
          const thrustDelta=thrustPhase-smoothstep(previous,.31,.95);
          thrust+=(.53-thrust)*thrustDelta/max(.0001,1-thrustPhase+thrustDelta);
          const lift=sin(PI*f.u);
          w[LOAD]=-f.s*lift;
          w[SQUAT]+=.22*lift;
          w[TAIL]+=.35*lift;
          const u=smoothstep(f.u,0,1);
          target(f,speed*.116);
          f.x=f.startX+(f.goalX-f.startX)*u;
          f.z=f.startZ+(f.goalZ-f.startZ)*u;
          f.yaw=f.startYaw+(rot.y-f.startYaw)*u;
          // Clear the planted claws as the toes pass the load bearing foot.
          const arc=.005*size*sin(PI*f.u)*f.s;
          f.x+=arc*cos(rot.y);f.z-=arc*sin(rot.y);
          if(f.u===1)stepping=0;
        }
        const twist=f.yaw-rot.y;
        w[TOES+2*i]=sin(twist);w[TOES+2*i+1]=cos(twist)-1;
        const dx=(f.x-p.x)/size,dz=(f.z-p.z)/size,k=PADS+i*3;
        w[k]=cos(rot.y)*dx-sin(rot.y)*dz-f.s*.020;
        w[k+1]=stepping===i+1?.0185*sin(PI*f.u):0;
        w[k+2]=sin(rot.y)*dx+cos(rot.y)*dz;
      }
      w[REACH]=thrust*moving+scanning*(1-moving);
    }
    flock.push((t,dt,night,still,cats)=>{
      const near=u=>hypot(eye.x-u.x,eye.z-u.z)<(sparrow?1.36:1.73) && eye.y<3 ||
        cats?.children.some(cat=>cat.userData.companion && hypot(cat.position.x-u.x,cat.position.z-u.z)<1.46);
      if(!still){
        rest-=dt;
        if(!travel && !perched && near(p) && t-alarm>1.5)alarm=t;
        const warned=t-alarm<1.2 && t-alarm>.139*(1+sin(offset))+abs(x-eye.x)*.086;
        if(!travel && (perched ? rest<=0 && !night && !near(feeding) : night || warned || rest<=0))pending=true;
        // Finish the step or hop before waiting for an open lane.
        if(pending && !stepping){pending=false;depart(dt);}
      }
      if(!travel){
        mesh.userData.behavior=perched?"perch":"forage";
        walk(t,dt);
      }else{
        progress=min(duration,progress+dt);
        if(progress<0){
          // The preload and turn precede the first strong downstroke.
          const weight=smoothstep(progress,-.22,0);
          // Keep the last two footholds until push-off. Aiming into the
          // departure lane is an airborne turn, not a pivot on both feet.
          if(dt>0){
            const lift=Math.exp(-dt*weight*45);
            w[REACH]*=lift;w[LOOK]*=lift;w[PECK]*=lift;
          }
          w[TAIL]=.62*weight;w[LOAD]=0;
          w[SQUAT]=.86*weight;w[OPEN]=.25*weight;w[STROKE]=.23*weight;
        }else{
          const u=progress/duration,toGo=duration-progress;
          // Only brake at the ends. A long smoothstep over the entire
          // arc left birds hanging in the air above the perch.
          const f=alongFlight(progress,duration);
          travel.getPointAt(clamp(f,0,1),p);travel.getTangentAt(clamp(f,0,1),tangent);
          travel.getTangentAt(min(1,f+.031),next);
          const opening=smoothstep(progress,0,.168),brake=smoothstep(toGo,0,.173);
          const air=opening*brake,extend=(.25+.75*opening)*brake;
          const bank=clamp(tangent.x*next.z-tangent.z*next.x,-.65,.65);
          turn(atan2(tangent.x,tangent.z),dt*10);
          const flare=1-smoothstep(toGo,.085,.47);
          rot.x=air*(-.40*tangent.y-.46*flare);
          // Smooth banking into the bends rather than snapping from one
          // curve tangent to the next at the top of the climbing turn.
          bankAngle+=(bank-bankAngle)*(1-Math.exp(-dt*12));
          rot.z=bankAngle*air;
          const glide=smoothstep(u,.23,.34)*(1-smoothstep(u,.51,.66));
          const rate=(sparrow?64:33.6)+1.4*sin(offset);
          const cycle=progress*rate+sin(7*progress+offset)*.38+1.31;
          const power=1-(sparrow?.58:.92)*glide;
          const above=(u<.5)===perched?landing:feeding;
          const reach=clamp((p.y-above.y)*3.7,0,1);
          const wave=sin(cycle)*power;
          const stroke=wave*(wave<0?.72*reach:.89)+.09;
          w[OPEN]=extend;
          const flex=cos(cycle);
          flap(w,stroke,flex*(flex>0?.99:.19)*power*reach,air);
          w[STROKE]+=.23*(1-opening);
          w[SQUAT]=.86*(1-smoothstep(progress,0,.08));
          w[TAIL]=.62*(1-opening)+air*(.56*flare+.22*abs(bankAngle)+.06*wave);
          w[LOAD]=0;
          w[TUCK]=smoothstep(progress,.027,.23)*smoothstep(toGo,.086,.35);
          w[REACH]=w[PECK]=w[LOOK]=0;
          if(dt>0){
            const release=1-smoothstep(progress,0,.12);
            for(let j=PADS;j<SQUAT;j++)w[j]*=release;
            for(let j=TOES;j<TOES+4;j++)w[j]*=release;
          }
          if(u===1){
            routes.delete(mesh);
            perched=!perched;travel=null;rest=(perched?7:10)+i*1.4+2.21*sin(t);
            w.fill(0);stepping=0;thrust=bankAngle=0;resetFeet();settle=1;pause=.53;
          }
        }
      }
      // Limit the dip during a low stance so the bill stays above paving.
      w[PECK]=min(w[PECK],1-.23*w[SQUAT]-.33*w[OPEN]);
      w[TAIL]+=.48*w[PECK];
      w[DIP]=4*w[PECK]*(1-w[PECK]);
      const lid=(t+offset)%(2.7+.49*cos(offset));
      w[BLINK]=1-smoothstep(abs(lid-.73),.012,.079);
      const floor=travel&&progress>duration*.5?!perched:perched;
      contacts(p,rot.y,floor?landing.y:feeding.y,size,w);
    });
  }
  for(const [i,[x,z]] of [[-1.16,2.18],[-.28,1.96],[.29,2.72],[1.11,2.16],[1.83,3.05],[2.56,2.12]].entries())add(i,x,z,false);
  for(const [i,[x,z]] of [[-2.08,2.78],[-2.36,1.96],[-3.49,1.52],[-3.96,1.02],[-4.50,1.35]].entries())add(i,x,z,true);
  shade.update(false);
  group.traverse(o=>{o.userData.decorative=true;o.raycast=()=>{};});
  let last,time=0,cats,posed=false;
  return function frame(position,now,reduced){
    const dt=reduced?0:clamp((now-(last??now))*.001,0,.09);
    last=now;time+=dt;
    eye.copy(position).sub(root.position);
    const night=(daylight?.uniforms.gardenNight.value??0)>.63;
    const far=hypot(eye.x-cx,eye.z-cz)>38 && eye.y<8;
    house.visible=!far;
    cats??=root.getObjectByName("garden-wildlife");
    if(!far && (dt>0 || !posed)){
      posed=true;
      localTime+=dt;
      for(const update of flock)update(localTime,dt,night,reduced,cats);
    }
    shade.update(!far && hypot(eye.x-cx,eye.z-cz)<15);
    for(const bird of small)bird.visible=!far;
    // The glider follows rising air rather than flying an identical circuit.
    // Compute pitch and bank from the analytic velocity and horizontal turn
    // rate. Both remain continuous when a frame is missed.
    const a=.418*time+.8+.084*sin(.53*time),rate=.418+.04452*cos(.53*time);
    const vx=22*rate*cos(a)+.483*cos(.161*time);
    const vz=-14*rate*sin(a)-.34*sin(.17*time);
    const vy=1.32*cos(.6*time)+.154*cos(.14*time);
    const ax=-22*(rate*rate*sin(a)+.0235956*sin(.53*time)*cos(a))-.077763*sin(.161*time);
    const az=-14*(rate*rate*cos(a)-.0235956*sin(.53*time)*sin(a))-.0578*cos(.17*time);
    const speed=hypot(vx,vz),bank=atan2(vx*az-vz*ax,9.81*speed);
    eagle.visible=!night;
    eagle.position.set(22*sin(a)+3*sin(.161*time),18.8+2.2*sin(.6*time)+1.1*sin(.14*time),
      5+14*cos(a)+2*cos(.17*time));
    eagle.rotation.set(-atan2(vy,speed)-.037,atan2(vx,vz),bank,"YXZ");
    const w=eagle.morphTargetInfluences;
    const lift=smoothstep(vy,.58,1.28),cycle=13.3*time+.34*sin(2.15*time);
    const flex=cos(cycle),power=.79*lift;
    w[OPEN]=w[TUCK]=1;
    flap(w,.089+.032*sin(2.72*time)+sin(cycle)*power,
      (flex>0?.68:.12)*flex*power+.047*sin(2.72*time+.62),1);
    w[PECK]=.83*bank;
    w[DIP]=.19+.13*cos(.94*time)+.042*sin(2.11*time)-eagle.rotation.x;
    w[LOOK]=.28*cos(time*.84)+.13*sin(2.32*time);
    w[BLINK]=1-smoothstep(abs(time%4.2-.91),.024,.087);
    w[TAIL]=.83*abs(bank)+.23*lift+.05*sin(cycle);
    return !reduced && (!night || !far);
  };
}

// The directional shadow map covers the whole museum. Add soft contact
// at centimetre scale under resting feet, with a single shared draw.
function contactShadows(T,parent,materials,textures){
  const N=32,data=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const radius=((x+.5)/16-1)**2+((y+.5)/16-1)**2;
    data.set([255,255,255,255*max(0,1-radius)**3],4*(y*N+x));
  }
  const map=new T.DataTexture(data,N,N);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;textures.push(map);
  const g=new T.BufferGeometry(),mat=new T.MeshBasicMaterial({
    // UV row zero lies along +Z. The triangles face up towards the
    // visitor, including when the wing shadow map is outside its range.
    map,transparent:true,depthWrite:false,vertexColors:true,side:T.FrontSide,color:0x170f09,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  });
  materials.push(mat);
  const mesh=new T.Mesh(g,mat);parent.add(mesh);mesh.frustumCulled=false;
  mesh.name="flock-contact";
  const uv=[],idx=[];
  let total=0,points,color;
  function allocate(){
    const first=total;
    for(let i=0;i<3;i++){
      const k=total;
      idx.push(k,k+1,k+2,k+2,k+1,k+3);
      uv.push(0,0,1,0,0,1,1,1);
      total+=4;
    }
    return (p,yaw,y,size,w)=>{
      if(!points)return;
      const c=cos(yaw),s=sin(yaw);
      for(let j=0;j<3;j++){
        const k=PADS+(j-1)*3;
        const h=max(0,p.y-y)+(j?(w[k+1]+w[TUCK]*.063)*size:0);
        const opacity=(j?.78:.42)*(1-T.MathUtils.smoothstep(h,0,(j?.026:.16)*size));
        const twist=TOES+(j-1)*2,sd=j?w[twist]:0,cd=j?1+w[twist+1]:1;
        const cast=j?1+h*16:1+h*3;
        for(let i=0;i<4;i++){
          const id=first+j*4+i;
          // Follow each toe spread during turns, and soften the shadow
          // as its foot lifts. The body lobe follows the centre of mass.
          const du=(i%2?1:-1)*(j?.028:.138)*cast;
          const dv=(i<2?1:-1)*(j?.046:.171)*cast+(j?.007:-.012);
          const x=((j?(j===1?-.02:.02)+w[k]:.008*w[LOAD])+cd*du+sd*dv)*size;
          const z=((j?w[k+2]:0)+cd*dv-sd*du)*size;
          points.setXYZ(id,p.x+x*c+z*s,y+.00055,p.z+z*c-x*s);
          color.setW(id,opacity);
        }
      }
    };
  }
  return {allocate,update(visible){
    if(!points){
      points=new T.BufferAttribute(new Float32Array(total*3),3);
      color=new T.BufferAttribute(new Float32Array(total*4).fill(1),4);
      g.setIndex(idx);g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
      g.setAttribute("position",points);g.setAttribute("color",color);
    }
    mesh.visible=visible;
    if(visible)points.needsUpdate=color.needsUpdate=true;
  }};
}
