import {treeBuilder,groveBudget} from "./grove.js?v=plant201";
import {ground} from "./perimeter-garden.js?v=nature200";

// Extend selected living branches of the three specimen trees. Attach the
// new growth to the actual twigs, not to a second ellipsoid around the tree.
// All joints use the parent branch's wind weight in both colour and depth.
function crownEdges(T,front,trees){
  const V=T.Vector3,compact=matchMedia("(pointer:coarse)").matches;
  const {frame,crown,blades}=front.section(0,0);
  let seed=6832;
  const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
  const radial=a=>new V(Math.cos(a),0,Math.sin(a));
  const wood=new T.Color(0x615744);
  // Each pendant willow shoot has a continuous rachis and alternating
  // twisted blades. Pale silver undersides catch the light by the water.
  function pendant(bud,flex,length,phase){
    const v=radial(phase),light=.7+.62*rand();
    const joints=[[bud,.004,flex]];
    for(let k=1;k<=3;k++){
      const t=k/3,tip=bud.clone().addScaledVector(v,.15*t+.11*Math.sin(3*t));
      tip.y-=length*t;
      joints.push([tip,.004-.003*t,flex+(1-flex)*t]);
    }
    front.limb(frame,joints,3,wood);
    const count=compact?8:12;
    for(let i=0;i<count;i++){
      const t=(i+.8)/count,k=Math.floor(t*3),f=t*3-k;
      const p=joints[k][0].clone().lerp(joints[k+1][0],f);
      const a=phase+2.4*i+t*.52;
      const dir=radial(a).multiplyScalar(.062+rand()*.07);
      dir.y=-.083-rand()*.105;
      const across=radial(a+Math.PI/2);
      const n=across.clone().cross(dir).normalize();
      const half=.007+rand()*.008,tint=light*(.74+.53*rand())*(1.-.25*t);
      const index=blades.bend.length;
      // Curve the blade along its length; the raised, lighter midrib
      // separates two subtly different under-surfaces in grazing light.
      for(const u of [0,.32,.67,1]){
        const section=Math.sin(Math.PI*u);
        for(const w of (u===0||u===1?[0]:[-1,0,1])){
          const q=p.clone().addScaledVector(dir,u).addScaledVector(across,section*half*(w+.33*u));
          q.y+=section*(.019-.32*half*Math.abs(w));
          const l=(.58+.55*u)*(w?.87+w*.123:1.29);
          blades.p.push(q.x,q.y,q.z);
          blades.n.push(n.x+.21*w*across.x,n.y+section*.16,n.z+.21*w*across.z);
          blades.rgb.push(.203*tint*l,.31*tint*l,.102*tint*l);
          blades.bend.push(flex+(1-flex)*t+u*.064);
          blades.uv.push((.5+.48*w*section)/3,.506+.488*u);
        }
      }
      for(const j of [0,1,2,0,2,3,1,4,2,4,5,2,2,5,3,5,6,3,4,7,5,5,7,6])
        blades.idx.push(index+j);
    }
  }
  // The shaded undersides reflect the sky. Apply the cooler colour to
  // neighbouring leaves together so they read as individual branches.
  for(const g of [crown,blades])for(let k=0;k<g.bend.length;k++){
    const i=k*3,x=g.p[i],y=g.p[i+1],z=g.p[i+2];
    const inner=Math.min(1,Math.max(0,.84-.62*g.n[i+1]));
    const patch=.5+.29*Math.sin(x*1.71+.73*y)+.21*Math.cos(z*2.2+.41*y);
    g.rgb[i]*=.92+.39*patch+.23*inner;
    g.rgb[i+1]*=.86+.29*patch+.21*inner;
    g.rgb[i+2]*=1.05+.28*patch+.84*inner;
  }
  for(const {x,y,z,h,r,kind,start,end} of trees){
    const willow=kind==="willow",center=new V(x,y+.67*h,z),occupied=new Set();
    const cells=compact?.94:.68;
    // Sample outer wood only once in each small volume. Leave windows
    // into the crown, especially on the underside above the footpath.
    for(let i=start;i<end;i++){
      const flex=frame.bend[i];
      if(flex<.29 || flex>.71)continue;
      const node=new V().fromArray(frame.p,i*3);
      const dx=node.x-x,dz=node.z-z,level=(node.y-y)/h;
      const radius=Math.hypot(dx,dz);
      if(radius<r*.49 || level>.95 || level<.28)continue;
      const key=[dx,node.y,dz].map(n=>Math.round(n/cells)).join(",");
      if(occupied.has(key))continue;
      occupied.add(key);
      if(rand()<(willow?.07:.19))continue;
      const phase=Math.atan2(dz,dx)+(rand()-.5)*1.48;
      const out=radial(phase);
      const reach=Math.min((.12+rand()*.14)*r,Math.max(.08,1-radius/r)*r);
      const tip=node.clone().addScaledVector(out,reach);
      tip.y+=willow?-.08-rand()*.28:reach*(rand()*.66-.38);
      const elbow=node.clone().lerp(tip,.53).addScaledVector(radial(phase+1.57),.17*(rand()-.5));
      elbow.y+=.09;
      const nextFlex=flex+.52*(1-flex);
      front.limb(frame,[[node,.013,flex],[elbow,.007,(flex+nextFlex)*.5],[tip,.002,nextFlex]],3,wood);
      if(willow){
        // Let the outer whips carry their own long, narrow blades. The
        // broadleaf atlas puts lobed leaves between the hanging strands.
        const n=1+Number(rand()<(compact?.24:.64));
        for(let k=0;k<n;k++){
          const anchor=k?elbow:tip;
          pendant(anchor,k?(flex+nextFlex)*.5:nextFlex,Math.min(anchor.y-.51,.92+1.12*rand()),phase+3.41*k);
        }
        continue;
      }
      const flush=x<0?0x8f9e51:0x769352;
      const tint=new T.Color(x<0?0x6c8547:0x526e44).lerp(new T.Color(flush),rand()**2);
      const count=compact?2:3;
      for(let k=0;k<count;k++){
        const u=k/(count-1),a=phase+(k%2?1:-1)*(1.55-1.22*u+.66*(rand()-.5));
        const from=elbow.clone().lerp(tip,u),span=.33+rand()*.47;
        const leaf=from.clone().addScaledVector(radial(a),span);
        leaf.y+=span*(rand()-.58);
        const fit=span*(.75+.26*rand());
        front.spray(crown,from,leaf,fit,(rand()-.5)*2.67,k%3,tint,.72+.65*rand(),center,flex+(nextFlex-flex)*(.5+.5*u),true);
      }
    }
  }
}

// Three older trees overhang the forecourt. Their planting positions match
// the ground shadow and the fixed collision footprint of the root collars.
export function parkTrees(...args){
  const stages=parkTreeStages(...args);
  while(!stages.next().done){}
}
export function* parkTreeStages(T,root,materials,daylight,parkShadows,barrier){
  const checkpoint=groveBudget();
  const front=treeBuilder(T,root,materials,daylight,parkShadows,true);
  yield* checkpoint();
  const trees=[],frame=front.section(0,0).frame;
  for(const [x,z,h,r,scale,kind] of [[11.05,8.85,8.04,4,1.04,"oak"],
    [-11.42,9.36,7.86,4,.98,"oak"],[-10.15,15.64,5.8,2.65,.71,"willow"]]){
    const y=ground(x,z),start=frame.bend.length;
    front.plant(x,y,z,h,r,kind,0);
    trees.push({x,y,z,h,r,kind,start,end:frame.bend.length});
    barrier(x,z,.95*scale,.95*scale);
    yield* checkpoint();
  }
  crownEdges(T,front,trees);
  yield* checkpoint();
  yield* front.finishStages(checkpoint);
}

// One indexed flock. Body rings, split rectrices and the two rows of swept
// flight feathers share a flight axis (+X) and a rest pose for both wings.
export function parkBirds(T,root,materials,daylight) {
  const {sin,cos,PI}=Math,rest=[],colors=[],triangles=[];
  function point(x,y,z,colour,span=0){
    const c=new T.Color(colour);
    rest.push({x,y,z,span});
    colors.push(c.r,c.g,c.b);
    return rest.length-1;
  }
  function strip(rows){
    for(let i=1;i<rows.length;i++){
      const [a,b]=rows[i-1],[c,d]=rows[i];
      triangles.push(a,b,c,c,b,d);
    }
  }
  const rings=[
    [.119,.007,.0003,.0003],[.102,.006,.008,.009],
    [.094,.009,.015,.016],[.079,.011,.019,.021],[.057,.006,.022,.021],
    [.032,.002,.027,.025],[0,0,.025,.024],[-.048,0,.017,.015],
    [-.077,.004,.012,.013],[-.093,.005,.002,.002]
  ];
  for(const [j,[x,y,h,w]] of rings.entries()){
    for(let i=0;i<10;i++){
      const a=i*PI/5,upper=sin(a)>0;
      const shade=j<2?0x151516:upper?(j===7?0x847973:0x343437):
        j<4?0x958778:sin(a)<-.6?0x625854:0x3c3838;
      const k=point(x,y+h*sin(a),w*cos(a),shade);
      if(j){
        const next=i===9?k-9:k+1;
        triangles.push(k-10,k,next,next,next-10,k-10);
      }
    }
  }
  for(const side of [-1,1]){
    const edge=0x242326,shaft=0x464044;
    const pupil=point(.086,.01,side*.021,0x050505);
    for(let i=0;i<8;i++){
      const eye=a=>point(.086+.004*cos(a),.01+.0034*sin(a),side*(.019-.001*cos(a)),0x080909);
      triangles.push(pupil,eye(i*PI/4),eye((i+1)*PI/4));
    }
    strip([[0,-.106], [.011,-.117],[.027,-.136],[.042,-.157]].map(([width,tip])=>[
      point(-.061,.004,side*width*.28,shaft),point(tip,.0003,side*width,edge)]));
    // Chord tapers behind a high wrist, then sweeps aft to a pointed tip.
    const ribs=[
      [.012,.061,-.031],[.041,.061,-.04],[.079,.07,-.044],[.111,.081,-.041],
      [.149,.086,-.039],[.185,.077,-.05],[.224,.057,-.062],[.255,.025,-.074],
      [.281,-.012,-.081],[.305,-.056,-.091],[.323,-.096,-.104],[.331,-.118,-.118]
    ];
    const section=ribs.map(([z,front,back],i)=>{
      const h=.008+.014*sin(z*9),ridge=front*.47+back*.53;
      const p=(x,y,c)=>point(x,y,side*z,c,z/.331);
      return [p(front,h,0x2d2c2c),p(ridge,h+.009*(front-back)/.12,i<6?0x635b55:shaft),
        p(back,h-.003,i<6?0x4a4645:edge)];
    });
    strip(section);strip(section.map(r=>r.slice(1)));
    for(let i=1;i<ribs.length-2;i++){
      const [z,front,back]=ribs[i];
      const next=ribs[i+1],tipZ=z*.29+next[0]*.71;
      const tip=point(back*.29+next[2]*.71-.0037,.005+.014*sin(tipZ*9),side*tipZ,
        i%2?edge:0x373337,tipZ/.331);
      triangles.push(section[i][2],section[i+1][2],tip);
    }
  }
  const count=rest.length,geo=new T.BufferGeometry();
  const vertices=new T.BufferAttribute(new Float32Array(4*count*3),3);
  geo.setAttribute("position",vertices.setUsage(T.DynamicDrawUsage));
  geo.setAttribute("color",new T.Float32BufferAttribute([...colors,...colors,...colors,...colors],3));
  geo.setIndex([0,1,2,3].flatMap(i=>triangles.map(k=>k+i*count)));
  const mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide});
  const flock=new T.Mesh(geo,mat);
  flock.name="park-swifts";flock.frustumCulled=false;flock.visible=false;
  flock.userData.decorative=true;
  root.add(flock);materials.push(mat);
  function swift(x,y,z,t,heading,pitch,roll,scale,i){
    const beat=t*(33.5+i*1.1)+i*1.49;
    const stroke=1-T.MathUtils.smoothstep(sin(t*1.93+2.26*i),-.24,.47);
    // The hand wing lags the forearm and folds on recovery. During a
    // glide both hinges hold a slight dihedral and the body still banks.
    const shoulder=stroke*.63*sin(beat),wrist=stroke*.82*sin(beat-.73);
    const lift=sin(shoulder),curl=sin(wrist),reach=cos(shoulder),extension=cos(wrist);
    const cr=cos(roll),sr=sin(roll),ch=cos(heading),sh=sin(heading),cp=cos(pitch),sp=sin(pitch);
    for(let j=0;j<count;j++){
      const p=rest[j];
      let a=p.x,b=p.y,c=p.z;
      if(p.span){
        const fore=Math.max(0,Math.abs(c)-.153),arm=Math.abs(c)-fore;
        b+=arm*lift+fore*curl;
        c=Math.sign(c)*(arm*reach+fore*extension);
        a-=.038*stroke*Math.max(0,cos(beat-.6))*p.span*p.span;
      }
      const rise=b*cr-c*sr,side=c*cr+b*sr,forward=a*cp-rise*sp;
      vertices.setXYZ(i*count+j,x+scale*(forward*ch-side*sh),y+scale*(a*sp+rise*cp),z+scale*(side*ch+forward*sh));
    }
  }
  let climate;
  return {update(s){climate=s;},frame(still){
    const t=daylight.uniforms.parkWind.value.w;
    const period=t%133;
    const pass=period<40?0:period<87?1:2;
    const time=period-[0,40,87][pass],sign=pass===1?-1:1;
    const speed=pass===1?6.3:7.55,x=-37+time*speed;
    flock.visible=!still && x<67 && !!climate && climate.night<.5 && climate.rain<.5 && climate.snow<.2 && climate.mist<.6;
    if(!flock.visible)return false;
    const number=pass===1?1:pass===2?4:3;
    for(let i=0;i<number;i++){
      const path=time*.58-.22*i+pass,altitude=.94*time+i*.77;
      const dx=(x-[0,3.4,5.1,9.2][i]+.43*sin(time*.85+i))*sign;
      const height=16.3+[0,.86,-.39,1.1][i]+pass*.57+1.1*sin(altitude);
      const z=-9.6+[0,1.85,-2.4,2.35][i]+6*cos(path)+.55*sin(time+i);
      const heading=Math.atan2(-3.48*sin(path)+.55*cos(time+i),speed*sign);
      const roll=sign*(-.22*cos(path)+.1*sin(t*1.45+i*1.9));
      swift(dx,height,z,t,heading,.14*cos(altitude),roll,.95+.085*sin(i*3.8),i);
    }
    geo.setDrawRange(0,number*triangles.length);vertices.needsUpdate=true;
    return true;
  }};
}
