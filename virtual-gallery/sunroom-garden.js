// Plants occupy a narrow courtyard beyond the glazing. Their branch junctions
// and frond bases stay in the same place as a viewer walks along the window.
export function sunroomGarden(T,scene,{texture,x,z,span,height,side,roofX,roofZ,roofWidth,roofDepth}){
  const {sin,cos,PI,min,max}=Math,turn=2.39996323;
  const v=(...p)=>new T.Vector3(...p),up=v(0,1,0);
  let seed=0x264221;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const delta=()=>rnd()-.5;
  const group=new T.Group();
  group.name="sunroom-garden";
  const batch=()=>({points:[],colors:[],uv:[],index:[]});
  const wood=batch(),crown=batch(),fronds=batch();
  let overhead=false;
  function point(b,p,c,gain,u=0,t=0){
    if(overhead)b.points.push(p.x,max(p.y,height+.67),p.z);
    else b.points.push(x+side*max(.42,min(3.1,side*(p.x-x))),p.y,p.z);
    b.colors.push(c.r*gain,c.g*gain,c.b*gain);
    b.uv.push(u,t);
  }
  function shoot(p,a,r,h){
    return v(p.x+cos(a)*r,p.y+h,p.z+sin(a)*r);
  }
  // Transport each cross section along a tapered curved stem.
  function stem(path,r,tip,tone=0x55432f){
    const n=r>.035?9:5,c=new T.Color(tone);
    let radial=v(.22,.095,.97);
    for(let i=0;i<path.length;i++){
      const p=path[i],axis=path[min(i+1,path.length-1)].clone().sub(path[max(0,i-1)]).normalize();
      const normal=axis.clone().cross(radial).normalize();
      radial=normal.clone().cross(axis);
      const radius=T.MathUtils.lerp(r,tip,i/(path.length-1)),start=wood.points.length/3;
      for(let j=0;j<n;j++){
        const a=2*PI*j/n;
        const q=p.clone().addScaledVector(radial,cos(a)*radius).addScaledVector(normal,sin(a)*radius);
        point(wood,q,c,(.77+.28*sin(3*a)+.19*rnd())*min(1,p.y+.34));
        const k=start+j,b=start+(j+1)%n;
        if(i)wood.index.push(k-n,b-n,k,k,b-n,b);
      }
    }
  }
  // The frond sheets are linear pigment and opacity scans. Bend the blade
  // around its central rib, then rotate the rib along the length of the leaf.
  function spray(b,start,a,reach,rise,arch,width,tile,c){
    const big=b===fronds,rows=big?8:3,n=big?4:3,base=b.points.length/3;
    const curl=delta()*.65,twist=delta()*1.99,flip=delta()<0?-1:1;
    for(let j=0;j<=rows;j++){
      const t=j/rows,bearing=a+t*curl;
      const center=shoot(start,bearing,t*reach,t*(rise+4*arch*(1-t)));
      const axis=v(reach*cos(bearing),rise+4*arch*(1-2*t),reach*sin(bearing)).normalize();
      const across=axis.clone().cross(up).normalize().applyAxisAngle(axis,twist*(.43+t));
      const face=across.clone().cross(axis);
      for(let k=-1;k<=1;k++){
        const p=center.clone().addScaledVector(across,k*width*.5)
          .addScaledVector(face,-k*k*width*(.09+.12*sin(t*PI)));
        const u=(tile%n+.5+.493*k*flip)/n;
        const uvY=big?.008+.984*t:(1-Math.floor(tile/n)+.01+.98*t)*.5;
        point(b,p,c,(.29+.70*t+.14*sin(PI*t))*(k===0?1.08:.95),u,uvY);
        const i=base+j*3+k+1;
        if(j&&k<1)b.index.push(i-3,i-2,i,i,i-2,i+1);
      }
    }
  }
  function fan(p,scale,tile,hue){
    const color=new T.Color(hue),angle=rnd()*6.28;
    for(let j=0;j<11;j++){
      const a=angle+j*turn+delta()*.48,t=(j+rnd())/11;
      const s=scale*(.66+.56*rnd());
      const bud=shoot(p,a,s*(.15-.12*t),s*(.042+.22*t));
      stem([p,bud],s*.008,.0026,0x697639);
      const tint=color.clone().lerp(new T.Color(0xb3bd56),t*t*rnd()*.38);
      spray(fronds,bud,a,s*(.70-.55*t),s*(t*.77+.04),s*(.21-.18*t+.07*rnd()),
        s*(tile<2?.31:.24),tile,tint);
    }
  }
  function bough(origin,bearing,length,rise,hue){
    const bend=delta()*.78;
    const joint=shoot(origin,bearing-bend,length*.47,rise*.59);
    const tip=shoot(origin,bearing,length,rise);
    stem([origin,joint,tip],.017*length+.006,.0024);
    for(let j=0;j<6;j++){
      const t=(j+.5)/6;
      const p=t<.5?origin.clone().lerp(joint,2*t):joint.clone().lerp(tip,2*t-1);
      const az=bearing+((j%2?1:-1)*(.76+.56*rnd()))*(1-.68*t);
      const s=(.46+.49*rnd())*min(1,.4+length);
      const end=shoot(p,az,s*.28,.06+.09*rnd());
      stem([p,end],.005,.0017);
      const c=hue.clone().lerp(new T.Color(0xd1c951),.28*rnd()**2);
      c.multiplyScalar(.72+.43*rnd());
      spray(crown,end,az,s*.86,s*(.04+.77*rnd()),s*.08,s,
        j===5||overhead&&j%2?2:Math.floor(4*rnd()),c);
    }
  }

  if(span>0){
    const trees=min(7,max(2,Math.ceil(span/2.85)));
    const hues=[0x49753b,0x689047,0x426c56];
    for(let i=0;i<trees;i++){
      const placement=(i+.27+.46*rnd())/trees-.5;
      const root=v(x+side*(2.22+delta()*.34),0,z+placement*(span+1));
      const leader=min(4.85,max(2.45,height*(.54+.38*rnd()))),lean=delta()*1.56;
      const path=[root];
      for(let k=1;k<=7;k++){
        const t=k/7;
        path.push(v(root.x+side*(.27*sin(5*t+i)-.43*t),leader*t,root.z+lean*t+.16*sin(7*t+i)));
      }
      stem(path,.057+leader*.01,.013);
      const hue=new T.Color(hues[i%3]);
      for(let j=0;j<10;j++){
        const node=1+(j>>1);
        const bearing=(j%2?.5:-.5)*PI+delta()*1.88;
        const bud=path[node].clone().lerp(path[node+1],rnd());
        bough(bud,bearing,.48+.67*rnd(),.12+.77*rnd(),hue);
        if(j===2||j===7){
          const fork=shoot(bud,bearing-.48,.43+.25*rnd(),.42+.26*rnd());
          stem([bud,fork],.026,.014);
          bough(fork,bearing+.84,.77,.34+rnd()*.71,hue);
          bough(fork,bearing-.18,.55,.55+.32*rnd(),hue);
        }
      }
      bough(path[7],i*turn,.26,.71,hue);
    }
    // Irregular clumps of glossy broad leaves flank a lower central stand
    // of ferns, preserving a sight line through the middle of the room.
    const back=min(16,Math.ceil(span*1.14)+2);
    for(let i=0;i<back;i++){
      const root=v(x+side*2.61,0,z+((i+.5)/back-.5)*(span+1.3));
      const hue=new T.Color(0x426538);
      for(let j=0;j<2;j++)bough(root,side>0?PI+delta()*2:delta()*2,.32+.45*rnd(),.16+.61*rnd(),hue);
    }
    const count=min(31,Math.ceil(span*2.85)+3);
    for(let i=0;i<count;i++){
      const u=(i+.25+.5*rnd())/count-.5;
      const large=i%3===0||Math.abs(u)>.32;
      const root=v(x+side*(large?1.48+.41*rnd():.92+.35*rnd()),0,z+u*(span+1.4));
      fan(root,large?.89+.52*rnd()+Math.abs(u)*1.04:.48+.45*rnd(),
        (large?2:0)+i%2,large?0x316342:0x628d45);
    }
  }
  if(roofWidth>0&&roofDepth>0){
    overhead=true;
    seed=0xb1348;
    const direction=side===1?1:-1;
    const length=min(roofWidth*.59,2.9),depth=min(roofDepth,8);
    const count=max(1,Math.ceil(depth/3.35));
    for(let j=0;j<count;j++){
      const edge=roofX+direction*roofWidth*.5;
      const a=roofZ+depth*((j+.45)/count-.5),lean=j%2?-1:1;
      const path=[v(edge+direction*2.1,height+.8,a-1.6*lean)];
      for(let k=1;k<=7;k++){
        const t=k/7;
        path.push(v(edge+direction*(2.1-t*(2.1+length*(j===1?.51:.82))+.12*sin(8*t)),
          height+.79+t*.78+.094*sin(t*6),a+lean*(-1.6+t*(j===1?1.68:2.36)+.22*sin(7*t+j))));
      }
      stem(path,.092,.007);
      const hue=new T.Color(j===1?0x628b43:0x7fa74b);
      for(let k=2;k<=7;k++){
        bough(path[k],(k%2?.5:-.5)*PI+delta()*.99,.55+rnd()*.48,.09+.22*rnd(),hue);
      }
    }
  }

  const beam={value:v(.4,.72,.34)},solar={value:new T.Color(0xfff0d9)},sky={value:1};
  function finish(batch,name,file,roughness){
    if(!batch.index.length)return;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(batch.points,3));
    geometry.setAttribute("uv",new T.Float32BufferAttribute(batch.uv,2));
    geometry.setAttribute("color",new T.Float32BufferAttribute(batch.colors,3));
    geometry.setIndex(batch.index);
    geometry.computeVertexNormals();
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,side:T.DoubleSide});
    if(file){mat.map=texture(file);mat.alphaTest=.37;}
    // Exterior leaves see sky on both sides. Warm light through the backs
    // of the blades varies with the angle of the sun, even from indoors.
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{courtBeam:beam,courtSolar:solar,courtSky:sky});
      shader.fragmentShader=`uniform vec3 courtBeam,courtSolar; uniform float courtSky;\n`+shader.fragmentShader
        .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
          vec3 gardenNormal=inverseTransformDirection(normal,viewMatrix);
          float angle=dot(gardenNormal,courtBeam);
          vec3 flux=courtSolar*(1.92*max(0.,angle)+${file?"vec3(1.13,1.5,.49)*max(0.,-angle)":"vec3(0.)"});
          reflectedLight.indirectDiffuse*=.22+.46*courtSky;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*(flux+courtSky*(.65+.41*gardenNormal.y));
          reflectedLight.directSpecular*=.12+.71*courtSky;
          reflectedLight.indirectSpecular*=.08+.64*courtSky;
        `);
    };
    mat.customProgramCacheKey=()=>"sunroom-"+name;
    const mesh=new T.Mesh(geometry,mat);
    mesh.name="sunroom-"+name;
    mesh.raycast=()=>{};
    mesh.userData.decorative=true;
    group.add(mesh);
  }
  finish(wood,"branches",null,.88);
  finish(crown,"canopy","flora-canopy.webp",.63);
  finish(fronds,"fronds","flora-fronds.webp",.39);
  if(group.children.length)scene.add(group);
  return light=>{
    beam.value.fromArray(light.direction);
    solar.value.setHex(light.sun).multiplyScalar(light.sunPower*(1-light.night));
    sky.value=.93*light.ambientPower*(1-.8*light.night);
  };
}
