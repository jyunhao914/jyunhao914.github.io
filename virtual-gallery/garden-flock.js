import {animalFinish} from "./fauna-finish.js?v=grain139";
const {PI,sin,cos,tan,min,max,abs,atan2,hypot}=Math;
const tau=2*PI,cx=1.6,cz=14.86,step=PI/3;

// Six cedar bays face the path and the clearing. The entrances are arched
// openings with recessed reveals and dark backing, not painted circles.
function dovecote(T,materials,textures,invalidate){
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
  const grain=typeof document!=="undefined" ? new T.TextureLoader().load(
    new URL("./materials/mount/ash-color.webp",import.meta.url).href,()=>invalidate?.()
  ) : new T.Texture();
  grain.colorSpace=T.SRGBColorSpace;grain.anisotropy=4;
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  textures.push(grain);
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
  const breast=raptor?0x765137:brown?0xe1c9a6:0xa6adba;
  const head=raptor?0xb48a54:brown?0x874a2e:0x4f5667;
  const wing=raptor?0x624533:brown?0xa16d42:0x828b9d;
  const foot=raptor?0xc3914b:brown?0x996a4d:0xa95450;
  const {smoothstep}=T.MathUtils,paint=new T.Color();
  function vertex(x,y,z,c,part,shade=1,open,barbs){
    const id=positions.length/3;
    const leg=part==="leg",side=Math.sign(x);
    const v=open||[x,y,z],feather=part==="wing"||part==="tail";
    const neck=part==="neck"||part==="body";
    const eye=part==="eye",face=part==="face"||eye,tilt=face?1:neck?smoothstep(y,.12,.178):0;
    const reach=face?1:neck?smoothstep(y,.123,.19):0;
    const gloss=part==="neck"&&!brown&&!raptor?1:0;
    const wingSide=part==="wing"?side:0;
    plume.push(wingSide*(1+abs(v[0])),tilt,gloss);
    if(barbs)vane.push(...barbs);
    else vane.push(0,0,neck?-1:0);
    positions.push(x,y,z);
    paint.set(c).multiplyScalar(shade);colors.push(paint.r,paint.g,paint.b);
    if(feather)uv.push((v[2]+.21*abs(v[0]))*3.2,abs(v[0])*6.2);
    else if(neck)uv.push((x+.7*z)*19.4+sin(78*y)*.06,(y-.27*z)*18.6);
    else uv.push(0,0);
    const pad=leg?1-smoothstep(y,.018,.089):0;
    const flightPitch=neck||face?reach:0;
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
    change[PECK].push(0,h*(cos(a)-1)-d*sin(a)+counter,d*(cos(a)-1)+h*sin(a)+.031*reach);
    // A linear interpolation cuts through the throat halfway down.
    // The half-angle correction carries the skull through a circular arc.
    const dy=cos(.5*a)-.5*(1+cos(a)),dz=sin(.5*a)-.5*sin(a);
    change[DIP].push(0,h*dy-d*dz,d*dy+h*dz);
    change[BLINK].push(eye?-side*.002:0,eye?(.204-y)*.93:0,0);
    change[LOOK].push((z-.053)*reach,0,-x*reach);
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
  // Join the crop to the neck and crown in a single profile. The contrasting
  // throat, chin patch and sparrow bib follow the moving rings.
  const profile=[
    [.048,-.004,.003,.005,breast],[.054,-.006,.025,.050,breast],
    [.067,-.010,.044,.081,breast],[.083,-.016,.054,.104,breast],
    [.102,-.012,.059,.112,breast],[.119,-.005,.058,.109,breast],
    [.132,.005,.053,.098,breast],[.140,.022,.049,.079,wing],
    [.148,.035,.043,.060,0x5d6373],[.157,.047,.039,.049,0x455262],
    [.167,.057,.035,.044,0x384e47],[.178,.065,.032,.037,0x48405c],
    [.188,.069,.032,.037,head],[.198,.072,.033,.038,head],
    [.209,.073,.031,.036,head],[.219,.072,.026,.030,head],
    [.227,.071,.016,.019,head],[.230,.070,.001,.001,head]
  ];
  for(const [j,[y,z,w,d,tint]] of profile.entries()){
    const n=32;
    for(let i=0;i<n;i++){
      const a=tau*i/n,u=cos(a),front=sin(a);
      let color=tint;
      if(raptor)color=j>10?head:j>8?0x8f633b:j>6?wing:breast;
      else if(brown){
        color=j<9?breast:j===9?0xf1e1c7:j<14?0xf0deb9:head;
        if(j>7&&j<14&&front>.62+.18*cos(1.3*j))color=dark;
        if(j>=13&&j<=14&&front>-.28)color=0x493124;
      }else if(j>7&&j<12)color=front<-.53?0x485260:tint;
      const val=(.74+.26*smoothstep(y,.048,.127))*(1+.027*sin(j*5+i*9));
      // Taper the rump under the tail and fill out the crop.
      const taper=smoothstep(-front,.1,1)*(1-smoothstep(y,.069,.124));
      const k=vertex(w*u,y+.019*taper,z+d*front+.013*taper+.011*max(0,front)*(1-smoothstep(y,.106,.16)),color,j>7&&j<12?"neck":"body",val);
      // Across and down the feather tracts, anchored to the resting
      // surface so pecks and neck stretches carry the pattern with them.
      vane[3*k]=Math.acos(front)*5.4+.19*sin(y*32);
      vane[3*k+1]=(y-.14*d*front)*84;
      if(j)ring(k,i,n);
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
  function limb(s,rows){
    const n=6;
    for(const [j,[x,y,z,r,c=foot]] of rows.entries()){
      const prev=rows[max(0,j-1)],next=rows[min(rows.length-1,j+1)];
      const angle=atan2(next[2]-prev[2],next[1]-prev[1]);
      for(let i=0;i<n;i++){
        const a=tau*i/n,across=r*sin(a);
        const k=vertex(s*x+cos(a)*r,y-sin(angle)*across,z+cos(angle)*across,c,"leg",.85+.15*cos(a));
        if(j)ring(k,i,n);
      }
    }
  }
  const bill=raptor?0xe7ba52:brown?0x4a362b:dark;
  const beak=raptor?[
    [.094,.192,.014,.013,bill],[.112,.194,.012,.011,bill],[.126,.194,.009,.009,bill],
    [.135,.191,.007,.006,0xbf8533],[.141,.186,.005,.004,0x61422c],
    [.144,.179,.0038,.003,0x37281f],[.143,.172,.002,.002,dark],[.138,.166,.0002,.0002,dark]
  ]:[[.095,.193,.012,.011,bill],[.109,.193,.012,.009,bill],
    [.12,.192,.009,.007,bill],[.133,.191,.005,.005,dark],[.145,.187,.0004,.0005,dark]];
  for(const [j,[z,y,w,h,c]] of beak.entries()){
    const prev=beak[max(0,j-1)],next=beak[min(beak.length-1,j+1)];
    const pitch=atan2(prev[1]-next[1],next[0]-prev[0]);
    for(let i=0;i<10;i++){
      const a=tau*i/10;
      const k=vertex(cos(a)*w,y+h*sin(a)*cos(pitch),z+h*sin(a)*sin(pitch),c,"face",sin(a)<0?.64:1);
      if(j){const l=i===9?k-9:k+1;indices.push(k-10,l-10,k,l-10,l,k);}
    }
  }
  for(const s of [-1,1]){
    if(!brown&&!raptor)oval(.0039*s,.200,.113,.005,.0038,.009,0xe3dacc,"face");
    if(brown)oval(.032*s,.191,.066,.0018,.007,.008,dark,"face");
    oval(.028*s,.204,.087,.004,.0073,.0074,brown?0x927453:0x795844);
    oval(.030*s,.204,.087,.0031,.0056,.0056,brown?0x271d18:0xd49950);
    oval(.0317*s,.204,.087,.0023,.0038,.0038,0x100e0f);
    oval(.0336*s,.2055,.088,.00076,.00085,.00085,0xffffff);
    limb(s,[[.020,.089,.005,.013,breast],[.020,.057,-.017,.010,breast],
      [.020,.043,-.016,.0046],[.020,.036,-.013,.0035],[.020,.007,.002,.0033],
      [.020,.003,.004,.0041]]);
    for(const k of [-1,0,1,2]){
      const z=k===2?-.018:k===0?.031:.022,tip=.02+(k===2?-.002:.013*k);
      limb(s,[[.020,.004,.003,.0028],[(tip+.02)*.5,.0021,z*.6,.0021],
        [tip,.0017,z,.0017],[tip,.001,z*1.13,.0007,dark]]);
    }
    // The closed wing is a teardrop wrapped onto the flank. The same
    // overlapping vanes spread from a rounded shoulder into a cambered fan.
    for(let row=0;row<3;row++){
      const count=(raptor?[16,13,10]:[12,10,8])[row];
      for(let i=0;i<count;i++){
        const u=i/(count-1),length=[1,.761,.531][row]*(1+.012*sin(i*1.78+row));
        // Hand primaries are long and splayed. The shorter secondaries
        // form a much rounder, overlapping trailing edge under the arm.
        const finger=raptor&&row===0&&i<5;
        const span=(raptor?.385:.323)*(1-.723*u**1.53-.066*(1-u)**15);
        const tipZ=.092-(raptor?.256:.222)*(1-(1-u)**2.3)+.014*u**6;
        let last;
        for(const q of [0,.21,.45,.68,.84,.94,.985,1]){
          const v=length*q,curve=sin(PI*q);
          const cap=max(0,(q-(finger?.78:.88))/(finger?.22:.12));
          const width=Math.sqrt(max(.004,1-cap*cap));
          const band=!brown&&!raptor&&row>0&&q>.83&&i>2;
          const shade=(.98+.076*sin(i*15+row)+.052*cos(i*9))*(q>.98?.90:1);
          const col=brown?(q>.94?(row===1?0xe1c9a5:0xb5865f):row===0?0x573c2c:i%3===0?0x835c3e:wing):
            row===0?(v>.53?(raptor?0x382619:0x38404d):wing):band?0x394150:wing;
          const pair=[];
          for(const side of [-1,1]){
            // Both vane edges lie on the same convex flank, not on flat
            // strips. Taper the outline separately from the rounded tips.
            const m=u+side*.644*width/(count-1);
            const profile=sin(PI*m);
            const x=.044+.022*profile-.042*v*v-.024*(1-v)**13+.0021*row+.00042*i;
            const y=.118+(.5-m)*(.078-.045*v)-.026*v*v+.034*v*v*u*u+.008*curve-.0032*side*width+.0022*row;
            const z=.064-.07*(m-.5)**2-v*(.239-.123*u*u-.027*(1-u)**10)+.001*side*width;
            const sep=(finger?.022*(1-.68*smoothstep(q,.69,1)):.026)*width*side;
            const open=[s*(.031+v*span-sep*u),.136+.022*curve+.005*row-.013*u+.0013*i+
              (finger?.017*q**4*(1-.11*i):0),
              .059+v*(tipZ-.059)-sep*(1-u*.69)+.009*curve];
            pair.push(vertex(s*x,y,z,col,"wing",shade*(.94+.054*side),open,[side,q,1+i+row*19]));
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
  g.morphAttributes.position=change.map(a=>new T.Float32BufferAttribute(a,3));
  g.boundingSphere=new T.Sphere(new T.Vector3(0,.123,0),.48);
  return g;
}

// Use the same baked Blender down relief on folded and open wings. Blend
// the feather normals towards their new span and rotate the neck sheen.
function featherFinish(material){
  material.onBeforeCompile=s=>{
    s.vertexShader="attribute vec3 plume,vane;\nvarying vec3 pennon;\nvarying float gorget;\n"+s.vertexShader.replace(
      "#include <beginnormal_vertex>",`#include <beginnormal_vertex>
       gorget=plume.z;pennon=vane;
       float arc=morphTargetInfluences[4]*plume.y*1.58;
       objectNormal.yz=mat2(cos(arc),sin(arc),-sin(arc),cos(arc))*objectNormal.yz;
       if(abs(plume.x)>.5){
         float distal=smoothstep(.117,.217,abs(plume.x)-1.);
         float wave=morphTargetInfluences[1]-distal*morphTargetInfluences[3];
         vec3 extended=normalize(vec3(-wave*sign(plume.x),1.-morphTargetInfluences[2]-distal*morphTargetInfluences[21],.12))*sign(plume.x);
         objectNormal=mix(objectNormal,extended,morphTargetInfluences[0]);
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
       if(pennon.z<-.5){
         // Stagger soft down tips, with a different length in each row.
         float row=floor(along),cell=pennon.x+.5*row;
         float seed=fract(sin(dot(vec2(floor(cell),row),vec2(34.4,17.8)))*2483.28);
         float arc=fract(along)-.32*pow(abs(fract(cell)-.5)*2.,2.)-.23*seed;
         float tip=smoothstep(-.21,.12,arc)*(1.-smoothstep(.13,.44,arc));
         diffuseColor.rgb*=1.+scale*((.5-seed)*.069+.11*(tip-.29));
       }
       if(pennon.z>.5){
         float shaft=1.-smoothstep(.008,.062,across);
         float rim=smoothstep(.76,.99,across);
         float overlap=smoothstep(.84,.99,along);
         diffuseColor.rgb*=1.+detail*(.28*shaft-.24*rim+.14*overlap-.09*across)
                              +fine*.083*sin(6.283*filament);
       }
       float sheen=abs(dot(normal,normalize(vViewPosition)));
       diffuseColor.rgb+=gorget*mix(vec3(.094,.009,.097),vec3(.008,.092,.073),smoothstep(.28,.89,sheen));`);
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

export function gardenFlock(T,root,{materials,textures,barriers,barrier,daylight,lightField,invalidate}){
  const V=(...v)=>new T.Vector3(...v);
  const {smoothstep,clamp}=T.MathUtils;
  const group=new T.Group();group.name="garden-flock";root.add(group);
  const house=dovecote(T,materials,textures,invalidate);
  group.add(house);lightField?.receive(house.material,false);lightField?.castMoving(house);
  if(barrier)barrier(cx,cz,.69,.69,2.91);
  else barriers?.push({x:cx,z:cz,width:.69,depth:.69,height:2.91});
  const shapes=new Map(),coats=new Map();
  const finish=animalFinish(T,textures,invalidate);
  function bird(kind,tone,scale){
    if(!shapes.has(kind))shapes.set(kind,birdShape(T,kind));
    if(!coats.has(tone)){
      const m=new T.MeshStandardMaterial({color:tone,vertexColors:true,roughness:.84,side:T.DoubleSide});
      finish?.surface(m,"down",.013);featherFinish(m);
      materials.push(m);coats.set(tone,m);lightField?.receive(m,false);
    }
    const mesh=new T.Mesh(shapes.get(kind),coats.get(tone));
    mesh.name="garden-"+kind;
    mesh.scale.setScalar(scale);group.add(mesh);
    return mesh;
  }
  const eagle=bird("eagle",0xffffff,2.79);
  eagle.userData.behavior="soar";
  const flock=[],small=[],routes=new Map();
  let localTime=0;
  const eye=V(),tangent=V(),next=V();
  const shade=contactShadows(T,group,materials,textures);
  let alarm=-Infinity;
  function add(i,x,z,sparrow){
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
      const scanning=.14*sin(2.3*at);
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
  for(const [i,[x,z]] of [[.44,17.04],[1.32,16.82],[1.89,17.58],[2.71,17.02],[3.43,17.91],[4.16,16.98]].entries())add(i,x,z,false);
  for(const [i,[x,z]] of [[-.48,17.64],[-.76,16.82],[-1.89,16.38],[-2.36,15.88],[-2.9,16.21]].entries())add(i,x,z,true);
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
    // Thermal soaring with a wide banking turn and intermittent power strokes.
    const a=.31*time+.8;
    eagle.visible=!night;
    eagle.position.set(22*sin(a),18.3+2.4*sin(a*2.2),7+14*cos(a));
    eagle.rotation.set(.067*sin(a),atan2(22*cos(a),-14*sin(a)),-.24-.15*cos(a*2),"YXZ");
    const lift=smoothstep(cos(.67*time),.54,.94);
    const beat=.12+.78*sin(13*time)*lift;
    const w=eagle.morphTargetInfluences;
    w[OPEN]=w[TUCK]=1;
    flap(w,beat,max(0,cos(13*time))*lift*.61,1);
    w[LOOK]=.21*cos(time*.86);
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
