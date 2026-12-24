import {treeBuilder} from "./grove.js?v=habitat131";
import {ground} from "./perimeter-garden.js?v=glow129";

// Three older trees overhang the forecourt. Their planting positions match
// the ground shadow and the fixed collision footprint of the root collars.
export function parkTrees(T,root,materials,daylight,parkShadows,barrier){
  const front=treeBuilder(T,root,materials,daylight,parkShadows,true);
  for(const [x,z,h,r,scale,kind] of [[11.05,8.85,8.04,4,1.04,"oak"],
    [-11.42,9.36,7.86,4,.98,"oak"],[-10.15,15.64,5.8,2.65,.71,"willow"]]){
    front.plant(x,ground(x,z),z,h,r,kind,0);
    barrier(x,z,.95*scale,.95*scale);
  }
  front.finish();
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
