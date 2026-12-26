import {animalFinish} from "./fauna-finish.js?v=blend135";
const {PI,sin,cos,tan,min,max,abs,atan2,hypot}=Math;
const tau=2*PI,cx=1.6,cz=14.86,step=PI/3;

// Six cedar bays face the path and the clearing. The entrances are arched
// openings with recessed reveals and dark backing, not painted circles.
function dovecote(T,materials,textures){
  const pos=[],uv=[],paint=[],index=[];
  let angle=0;
  const V=(x,y,z)=>[x*cos(angle)+z*sin(angle),y,z*cos(angle)-x*sin(angle)];
  const color=new T.Color(),wood=0xb57a4c,edge=0x694027,slate=0x384e4b,brass=0xbf9150;
  function quad(a,b,c,d,tint,grain=false){
    const start=pos.length/3;
    color.set(tint);
    for(const v of [a,b,c,d]){
      pos.push(...v);paint.push(color.r,color.g,color.b);
      uv.push(grain?(v[0]+v[2]*.49)*3:0,grain?v[1]*.86:0);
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
    quad(V(-b,y+h,top),V(b,y+h,top),V(0,y+h,0),V(0,y+h,0),tint);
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
  const N=128,pixels=new Uint8Array(N*N*4);
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const a=tau*x/N,b=tau*y/N;
    const u=a+.058*sin(b+.47*sin(a*3))+.021*sin(b*2+a*5);
    const v=225+7*sin(6*u)+11*cos(21*u+.61*sin(9*u))+9*sin(39*u+sin(4*b+u));
    pixels.set([v,v,v,255],4*(y*N+x));
  }
  const grain=new T.DataTexture(pixels,N,N);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;
  grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
  textures.push(grain);
  const g=new T.BufferGeometry();
  for(const [key,values,size] of [["position",pos,3],["color",paint,3],["uv",uv,2]])g.setAttribute(key,new T.Float32BufferAttribute(values,size));
  g.setIndex(index);g.computeVertexNormals();
  const m=new T.MeshStandardMaterial({map:grain,vertexColors:true,roughness:.78,side:T.DoubleSide});
  const house=new T.Mesh(g,m);materials.push(m);
  house.name="garden-dovecote";house.position.set(cx,0,cz);
  return house;
}

// A single indexed mesh per bird, in pigeon metres, with five shared
// deformation channels. The hands fan out from the coverts, the fingers
// rotate below them, and the toes tuck up against the belly in flight.
function birdShape(T,kind){
  const brown=kind==="sparrow",raptor=kind==="eagle";
  const colors=[],positions=[],uv=[],indices=[],change=Array.from({length:5},()=>[]);
  const dark=raptor?0x30251d:brown?0x3c291f:0x303641;
  const breast=raptor?0x744c2e:brown?0xd9bc99:0xb1b5bf;
  const head=raptor?0xb58b56:brown?0x8e5130:0x525764;
  const wing=raptor?0x624533:brown?0x936141:0x858c9b;
  const foot=raptor?0xbe8932:brown?0x87563a:0xb85851;
  const paint=new T.Color();
  function vertex(x,y,z,c,part,shade=1,open){
    const id=positions.length/3;
    positions.push(x,y,z);paint.set(c).multiplyScalar(shade);colors.push(paint.r,paint.g,paint.b);
    const v=open||[x,y,z],leg=part==="leg";
    // Keep the feather field attached as the folded primaries spread.
    if(part==="wing"||part==="tail")uv.push((v[0]+v[2]*.34)*3,v[2]*3.9);
    else if(part==="chest"||part==="neck")uv.push(x*5,(z+y*.58)*3.65);
    else uv.push(0,0);
    const lift=leg?max(0,1-y/.092):0;
    change[0].push(v[0]-x,v[1]-y+.066*lift,v[2]-z-.082*lift);
    const span=open?max(0,abs(v[0])-.037):0;
    change[1].push(0,span*(.62+span*.79),-.09*span);
    change[2].push(-Math.sign(v[0])*span*.324,0,.035*span);
    const tilt=part==="face"?1:part==="neck"?max(0,min(1,(y-.14)*13)):part==="chest"?.23:0;
    const a=1.414*tilt,h=y-.118,d=z-.017;
    change[3].push(0,h*(cos(a)-1)-d*sin(a),d*(cos(a)-1)+h*sin(a));
    change[4].push(0,0,Math.sign(x)*lift*.032);
    return id;
  }
  function sections(rows,part,n=10){
    for(const [j,[z,y,w,h,color]] of rows.entries()){
      for(let i=0;i<n;i++){
        const a=tau*i/n,d=sin(a);
        const c=typeof color==="function"?color(cos(a),d):color;
        const k=vertex(cos(a)*w,y+h*d,z,c,part,.89+.11*d);
        if(j){
          const b=i===n-1?k-n+1:k+1;
          indices.push(k-n,b-n,k,b-n,b,k);
        }
      }
    }
  }
  function oval(x,y,z,w,h,d,c,part){
    for(let j=0;j<5;j++)for(let i=0;i<7;i++){
      const b=PI*j/4,a=tau*i/7;
      const k=vertex(x+w*cos(a)*sin(b),y+h*sin(a)*sin(b),z-d*cos(b),c,part);
      if(j){const l=i===6?k-6:k+1;indices.push(k-7,l-7,k,l-7,l,k);}
    }
  }
  const top=(x,y)=>y>.35?wing:breast;
  sections([[-.131,.133,.001,.001,dark],[-.069,.117,.038,.036,top],
    [-.016,.113,.051,.052,top],[.035,.116,.054,.057,top],[.078,.127,.041,.049,breast],[.099,.148,0,0,breast]],"chest",14);
  const collar=raptor?0x805a36:brown?0xe4d2ae:0x285854;
  sections([[.022,.136,.037,.041,breast],[.034,.162,.045,.044,collar],
    [.064,.176,.042,.045,brown?0x452e20:raptor?0x96734d:0x50394d],[.081,.183,.031,.04,collar],
    [.091,.184,.022,.013,dark]],"neck",12);
  const cheek=(x,y)=>brown && y<.16?0xe8cea7:head;
  sections([[.025,.192,.001,.001,head],[.05,.204,.034,.033,cheek],
    [.078,.207,.038,.038,cheek],[.101,.204,.029,.029,head],[.117,.201,.009,.012,dark]],"face",12);
  const bill=raptor?0xe3b543:dark;
  sections([[.097,.197,.012,.010,bill],[.116,.199,.012,.011,bill],
    [.136,.196,.006,.006,raptor?dark:bill],[.145,raptor?.182:.194,0,0,dark]],"face",7);
  if(!brown&&!raptor)oval(0,.211,.116,.011,.006,.012,0xdfd2bd,"face");
  for(const s of [-1,1]){
    if(brown)oval(.036*s,.20,.067,.003,.012,.012,dark,"face");
    oval(.033*s,.214,.09,.005,.009,.009,brown?0x352717:0xcb8c36,"face");
    oval(.036*s,.214,.09,.004,.006,.006,0x131211,"face");
    oval(.039*s,.216,.092,.0014,.0016,.0015,0xeee6d3,"face");
    const leg=(x,y,z,w,h,d)=>oval(s*x,y,z,w,h,d,foot,"leg");
    leg(.023,.039,.001,.004,.041,.005);
    leg(.023,.005,.007,.004,.004,.025);
    leg(.031,.005,.011,.003,.004,.017);
    // Fanned primaries, dark terminal bands and shorter overlapping
    // coverts. Shoulder and wrist keep their distinct folded outlines.
    for(let row=0;row<3;row++)for(let i=0;i<12;i++){
      const u=i/11,l=[1,.68,.405][row],a=.036+.045*u;
      const long=(raptor?.383:.329)*(1-.43*u*u)*l;
      const sweep=.043-.188*u-(raptor?.024:.044)*(1-u);
      const tipX=.034+long,tipZ=sweep*l+.032*(1-l);
      const w=(.022+.012*u)*(raptor?.79:1);
      let last;
      for(const q of [0,.42,.72,.88,1]){
        const breadth=w*(q===1?.05:q===.88?.78:1);
        const col=q===1?dark:row===0?(raptor||q>.42?dark:wing):
          (brown?((i+row)%3===0?dark:wing):raptor?wing:q>.72&&i>4?dark:wing);
        const pair=[];
        for(const side of [-1,1]){
          const x=.041+.016*sin(PI*q)-.019*q*q+.003*row-.006*u;
          const y=.158-.077*u+.006*row-.016*q;
          const z=a-.052*u-(.206-.063*u)*l*q+side*breadth*.13;
          const open=[s*(.039+(tipX-.039)*q+side*breadth*u),.161+.017*sin(PI*q)+.004*row,.043+(tipZ-.043)*q-side*breadth];
          pair.push(vertex(s*x,y+side*breadth*.259,z,col,"wing",.84+.16*sin(13*i+row)+.12*row,open));
        }
        if(last)indices.push(last[0],last[1],pair[0],pair[0],last[1],pair[1]);
        last=pair;
      }
    }
    for(let i=0;i<5;i++){
      const u=i*.25,b=positions.length/3;
      for(const q of [0,.74,1])for(const e of [-1,1]){
        const x=(u*.028*q+e*.009)*s,z=-.065-q*(.139-.016*u);
        vertex(x,.123+.018*q-.004*u,z,q>.75?dark:wing,"tail",1,[x*(1+q*1.65),.119-.017*q,z]);
      }
      for(let j=b;j<b+4;j+=2)indices.push(j,j+1,j+2,j+2,j+1,j+3);
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
  g.setAttribute("color",new T.Float32BufferAttribute(colors,3));g.setIndex(indices);
  g.computeVertexNormals();g.morphTargetsRelative=true;
  g.morphAttributes.position=change.map(a=>new T.Float32BufferAttribute(a,3));
  return g;
}

export function gardenFlock(T,root,{materials,textures,barriers,barrier,daylight,lightField,invalidate}){
  const V=(...v)=>new T.Vector3(...v);
  const {smoothstep,clamp}=T.MathUtils;
  const group=new T.Group();group.name="garden-flock";root.add(group);
  const house=dovecote(T,materials,textures);
  group.add(house);lightField?.receive(house.material,false);lightField?.castMoving(house);
  if(barrier)barrier(cx,cz,.69,.69,2.91);
  else barriers?.push({x:cx,z:cz,width:.69,depth:.69,height:2.91});
  const shapes=new Map(),coats=new Map();
  const finish=animalFinish(T,textures,invalidate);
  function bird(kind,tone,scale){
    if(!shapes.has(kind))shapes.set(kind,birdShape(T,kind));
    if(!coats.has(tone)){
      const m=new T.MeshStandardMaterial({color:tone,vertexColors:true,roughness:.84,side:T.DoubleSide});
      finish?.surface(m,"down",.017);
      materials.push(m);coats.set(tone,m);lightField?.receive(m,false);
    }
    const mesh=new T.Mesh(shapes.get(kind),coats.get(tone));
    mesh.name="garden-"+kind;
    mesh.scale.setScalar(scale);group.add(mesh);
    return mesh;
  }
  const eagle=bird("eagle",0xffffff,2.79);
  eagle.userData.behavior="soar";
  const flock=[],small=[];
  const eye=V(),tangent=V(),next=V();
  function add(i,x,z,sparrow){
    const size=sparrow ? .45+.026*sin(i) : .974+.083*cos(3*i);
    const tones=[0xc7c3bd,0xfffffa,0xb9aba2,0xeee5db,0x939599,0xd3ced2];
    const mesh=bird(sparrow?"sparrow":"pigeon",tones[i],size);
    small.push(mesh);
    const angle=(i%3-1)*step+(sparrow?PI:0);
    const landing=V(cx+.571*sin(angle),i<3?1.493:1.946,cz+.571*cos(angle));
    const feeding=V(x,-.001,z);
    const weights=mesh.morphTargetInfluences,offset=i*2.419+(sparrow?3.71:0);
    const side=i%3===0?-1:1;
    let perched=!sparrow && i%2===0,travel,progress=0;
    let rest=2.5+i*3.43,phase=offset;
    const p=mesh.position;
    p.copy(perched?landing:feeding);mesh.rotation.y=perched?angle:offset;
    lightField?.castMoving(mesh);
    function depart(){
      const rise=3.6+1.75*sin(offset)**2;
      const apron=V(x+.57*side,1.34+.43*cos(offset),z+.41);
      const pass=V(cx+3.28*side,rise,cz+2.08+.37*i);
      const approach=V(cx+1.71*sin(angle),landing.y+.08,cz+1.71*cos(angle));
      const arc=V(cx+2.36*sin(angle),rise*.83,cz+2.6*cos(angle));
      // Pass around the roof rather than through it on the way to a
      // rear sparrow bay. Keep the last approach nearly level.
      const path=[feeding,apron,pass];
      if(sparrow)path.push(V(cx+3.7*side,rise-.27,cz-1.35));
      path.push(arc,approach,landing);
      if(perched)path.reverse();
      path[0]=p.clone();
      travel=new T.CatmullRomCurve3(path);
      travel.arcLengthDivisions=55;
      progress=0;
      mesh.userData.behavior="flight";
    }
    flock.push((t,dt,night,still,cats)=>{
      const near=u=>hypot(eye.x-u.x,eye.z-u.z)<(sparrow?1.36:1.73) && eye.y<3 ||
        cats?.children.some(cat=>cat.userData.companion && hypot(cat.position.x-u.x,cat.position.z-u.z)<1.46);
      if(!still){
        rest-=dt;
        if(!travel && (perched ? rest<=0 && !night && !near(feeding) : night || near(p) || rest<=0))depart();
      }
      const turn=a=>{
        const d=a-mesh.rotation.y;
        mesh.rotation.y+=clamp(atan2(sin(d),cos(d)),-dt*5,dt*5);
      };
      const at=t+offset;
      if(travel){
        progress=min(1,progress+dt*(sparrow?4.3:3.69)/travel.getLength());
        const u=progress;
        const f=u*u*(3-2*u);
        travel.getPointAt(f,p);travel.getTangentAt(f,tangent);
        travel.getTangentAt(min(1,f+.044),next);
        const flight=smoothstep(u,0,.107)*(1-smoothstep(u,.878,1));
        const bank=clamp(tangent.x*next.z-tangent.z*next.x,-.51,.51);
        turn(atan2(tangent.x,tangent.z));
        mesh.rotation.order="YXZ";
        mesh.rotation.x=flight*(-.47*tangent.y-.55*smoothstep(u,.74,.92));
        mesh.rotation.z=bank*flight;
        const beat=sin(at*(sparrow?63:30)+sin(4*at))*flight;
        weights[0]=flight;weights[1]=beat;weights[2]=beat*beat;
        weights[3]=weights[4]=0;
        if(u===1){
          perched=!perched;travel=null;rest=(perched?7:10)+i*1.4+2.21*sin(t);
        }
      }else{
        mesh.userData.behavior=perched?"perch":"forage";
        const pace=perched||still?0:smoothstep(cos(1.42*at),.18,.72);
        phase+=dt*pace*(sparrow?26:15);
        const angleTo=perched?angle+.39*sin(.91*at):offset+.39*at+.53*sin(1.51*at);
        turn(angleTo);
        const move=dt*pace*(sparrow?.124:.185);
        p.x+=move*sin(mesh.rotation.y);p.z+=move*cos(mesh.rotation.y);
        const radius=hypot(p.x-feeding.x,p.z-feeding.z);
        if(!perched && radius>.317){
          p.x=feeding.x+(p.x-feeding.x)*.317/radius;
          p.z=feeding.z+(p.z-feeding.z)*.317/radius;
        }
        p.y=(perched?landing:feeding).y+pace*size*(sparrow?.034:.006)*abs(sin(phase));
        weights[4]=pace*sin(phase);
        weights[3]=perched?.12+.08*sin(2.8*at):(1-pace)*smoothstep(sin(8.9*at),-.4,.90);
      }
    });
  }
  for(const [i,[x,z]] of [[.44,17.04],[1.32,16.82],[1.89,17.58],[2.71,17.02],[3.43,17.91],[4.16,16.98]].entries())add(i,x,z,false);
  for(const [i,[x,z]] of [[-.48,17.64],[-.76,16.82],[-1.89,16.38],[-2.36,15.88],[-2.9,16.21]].entries())add(i,x,z,true);
  group.traverse(o=>{o.userData.decorative=true;o.raycast=()=>{};});
  let last,time=0,cats;
  return function frame(position,now,reduced){
    const dt=reduced?0:clamp((now-(last??now))*.001,0,.09);
    last=now;time+=dt;
    eye.copy(position).sub(root.position);
    const night=(daylight?.uniforms.gardenNight.value??0)>.63;
    const far=hypot(eye.x-cx,eye.z-cz)>38 && eye.y<8;
    house.visible=!far;
    cats??=root.getObjectByName("garden-wildlife");
    if(!far)for(const update of flock)update(time,dt,night,reduced,cats);
    for(const bird of small)bird.visible=!far;
    // Thermal soaring with a wide banking turn and intermittent power strokes.
    const a=.31*time+.8;
    eagle.visible=!night;
    eagle.position.set(22*sin(a),18.3+2.4*sin(a*2.2),7+14*cos(a));
    eagle.rotation.set(.067*sin(a),atan2(22*cos(a),-14*sin(a)),-.24-.15*cos(a*2),"YXZ");
    const beat=.12+.84*sin(13*time)*smoothstep(cos(.67*time),.54,.94);
    eagle.morphTargetInfluences[0]=1;
    eagle.morphTargetInfluences[1]=beat;
    eagle.morphTargetInfluences[2]=beat*beat;
    return !reduced && (!night || !far);
  };
}
