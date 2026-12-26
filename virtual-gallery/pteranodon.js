// One animal, in metres. +X is flight direction, +Y dorsal, ±Z the two wings.
// The flight controller owns the trajectory and bank. Posing articulates the wings,
// neck, feet and jaw, so the pose can be sampled at any time, including a still.
export function makePteranodon(T,materials){
  const root=new T.Group();
  root.name="pteranodon";
  root.userData.decorative=true;
  const {PI,sin,cos,max,min}=Math;
  const material=new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,roughness:.83,metalness:0,fog:true
  });
  materials.push(material);
  const xyz=[],rgb=[],index=[],tint=new T.Color();
  function point(x,y,z,hex,shade=1){
    tint.setHex(hex);
    rgb.push(tint.r*shade,tint.g*shade,tint.b*shade);
    xyz.push(x,y,z);
    return xyz.length/3-1;
  }
  function panel(a,b,c,d,invert=false){
    if(invert)index.push(a,c,b,b,c,d);
    else index.push(a,b,c,b,d,c);
  }
  function build(name){
    const geometry=new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
    geometry.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    const surface=name==="pteranodon-wings"?material.clone():material;
    if(surface!==material){surface.name="patagium";surface.defines.HAS_PATAGIUM=1;materials.push(surface);}
    const mesh=new T.Mesh(geometry,surface);
    mesh.name=name;
    mesh.raycast=()=>{};
    mesh.userData.decorative=true;
    root.add(mesh);
    xyz.length=rgb.length=index.length=0;
    return geometry;
  }
  // Cross sections run from tail to nose, including the keel of the chest,
  // the S-shaped cervical column, the bill and its swept occipital crest.
  function loft(rows,n=12,crest=false){
    if(rows.length>=10){
      const smooth=[];
      for(let j=1;j<rows.length;j++){
        const b=rows[j-1],c=rows[j],a=rows[j-2]??b,d=rows[j+1]??c;
        const mid=b.slice(0,5).map((x,i)=>(9*(x+c[i])-a[i]-d[i])/16);
        smooth.push(b,[...mid,...b.slice(5)]);
      }
      rows=[...smooth,rows.at(-1)];
    }
    const offset=xyz.length/3;
    for(const [j,[x,y,z,h,w,top,lower=top]] of rows.entries()){
      for(let i=0;i<n;i++){
        const a=2*PI*i/n,up=cos(a),side=sin(a);
        const grain=1+.055*sin(17*j+4*i)+.04*cos(7*i+3*j);
        let col=up<-.24?lower:top;
        let shade=(1+.17*up)*grain;
        if(crest){
          if(x<.62)col=up>.63?0xe2b570:up<-.53?0x5c342b:0xa74320;
          else if(x<.9)col=up<-.22?0xd9b074:up>.49?0xb76229:0x573932;
          else col=up>.66?0xb67b41:up<-.48?0x422e21:0x7a5133;
          shade*=x<.62?.92+.24*cos(38*x+3.4*up):.98+.08*cos(47*x);
        }
        if(top===0x100e0a&&j===3&&i===1)col=0xf5e4ba;
        const k=point(x,y+h*up,z+w*side,col,shade);
        if(j){
          const b=offset+j*n+(i+1)%n;
          panel(k-n,b-n,k,b);
        }
      }
    }
  }
  const hide=0x65402e,keel=0xb69268,neck=0x906645,dark=0x35261f,keratin=0x513931;
  loft([
    [-.82,.03,0,.003,.003,dark],[-.6,.025,0,.066,.067,hide,keel],
    [-.39,.012,0,.128,.125,hide,keel],[-.08,-.012,0,.194,.162,hide,keel],
    [.14,-.018,0,.224,.186,hide,keel],[.29,.003,0,.189,.151,hide,keel],
    [.39,.059,0,.146,.121,neck,keel],[.50,.157,0,.116,.084,neck,keel],
    [.56,.249,0,.106,.076,hide,keel],[.63,.319,0,.096,.071,hide,keel],
    [.72,.348,0,.083,.067,hide,keel],[.80,.362,0,.016,.02,hide]
  ],16);
  loft([
    [-.177,.822,0,.004,.002,dark],[.032,.785,0,.057,.012,keratin],
    [.205,.693,0,.092,.019,0x714435],[.445,.547,0,.099,.029,0x92533a],
    [.644,.435,0,.115,.062,0x976347],[.746,.407,0,.118,.091,0x935337,keel],
    [.824,.391,0,.098,.078,0xb67a42,keel],[.892,.374,0,.076,.067,0x9b6539],
    [1.07,.346,0,.056,.051,keratin],[1.38,.318,0,.033,.031,0x704830],
    [1.74,.326,0,.016,.009,0x835639],[1.91,.353,0,.002,.001,dark]
  ],12,true);
  const mandible=xyz.length/3;
  loft([
    [.695,.313,0,.014,.035,hide],[.79,.292,0,.047,.072,keel],
    [.92,.278,0,.023,.065,0x997044],[1.21,.277,0,.017,.039,keratin],
    [1.48,.291,0,.012,.024,keratin],[1.86,.337,0,.001,.001,dark]
  ]);
  const jawEnd=xyz.length/3,eyeRanges=[],hind=[];
  for(const side of [-1,1]){
    const first=xyz.length/3;
    for(const [x,y,z,h,w,col] of [[.776,.419,.084,.033,.009,dark],[.78,.42,.092,.022,.006,0xd99745],
      [.785,.422,.097,.014,.004,0x100e0a],[.94,.392,.058,.012,.005,dark]]){
      loft([-.999,-.72,0,.72,.999].map(f=>{
        const r=Math.sqrt(1-f*f);
        return [x+1.16*h*f,y,side*z,r*h,r*w,col];
      }),8);
    }
    eyeRanges.push([first,xyz.length/3-40]);
    const hip=xyz.length/3;
    // Narrow legs stream aft, with splayed toes and an inner cruropatagium.
    const leg=(x,y,z,r,h=r)=>[x,y,z*side,r,h,hide,neck];
    loft([leg(-1.03,-.048,.359,.014),leg(-.925,-.046,.392,.029),
      leg(-.692,.014,.424,.042),leg(-.619,.026,.402,.052),
      leg(-.43,.002,.226,.078),leg(-.321,0,.104,.097)],8);
    for(let i=-1;i<=1;i++){
      loft([leg(-1.116,-.077,.346+i*.041,.001),leg(-1.04,-.058,.362+i*.019,.011),
        leg(-.97,-.05,.369+i*.009,.012)],5);
    }
    const a=point(-.4,0,.08*side,hide),b=point(-.75,.03,0,hide),
      c=point(-.77,-.016,.226*side,neck),d=point(-.94,-.05,.39*side,hide),
      e=point(-.63,.026,.394*side,hide);
    index.push(a,b,c,a,c,d,a,d,e);
    hind.push([hip,xyz.length/3]);
  }
  // Bank the torso without pinning the gaze to the bank. Keep the bill,
  // crest and eye sockets on the same pivot as the flexible upper neck.
  const body=build("pteranodon-body");
  const points=body.attributes.position;
  const ease=T.MathUtils.smoothstep;
  const aim=[0,1,2,3,4,5,6].map(()=>new T.BufferAttribute(new Float32Array(points.count*3),3));
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const neck=T.MathUtils.smoothstep(x, .36, .72);
    const w=Math.max(neck,T.MathUtils.smoothstep(y,.18,.46));
    aim[0].setXYZ(i,-z*w,0,(x-.53)*w);
    aim[1].setXYZ(i,-(y-.22)*w,(x-.53)*w,0);
    aim[2].setXYZ(i,0,-z*w,(y-.31)*w);
  }
  for(let i=mandible;i<jawEnd;i++)
    aim[3].setXYZ(i,points.getY(i)-.315,-(points.getX(i)-.706),0);
  for(const [first,end] of eyeRanges)for(let i=first;i<end;i++)
    aim[4].setXYZ(i,0,.42-points.getY(i),-.009*Math.sign(points.getZ(i)));
  // Rotate the splayed tarsus underneath the hip. The heel, then
  // the front of the toes, come to rest on the same horizontal plane.
  for(const [hip,end] of hind)for(let i=hip;i<end;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const drop=ease(-x,.39,.943),toes=ease(-x,.85,1.03);
    const h=-(.45*drop+.037*toes)+y*.57;
    aim[5].setXYZ(i,drop*(.398-.87*(x+1)),h-y,-.42*z*drop);
    aim[6].setXYZ(i,0,.126*drop,0);
  }
  body.morphTargetsRelative=true;body.morphAttributes.position=aim;
  const torso=root.children[0];
  torso.updateMorphTargets();
  const gaze=torso.morphTargetInfluences;

  // The leading edge runs aft to the elbow and forward again to the wrist.
  // Thin cambered membrane joins the long fourth digit to the ankle.
  // Span, leading edge, trailing edge, height, bone radius.
  const sections=[
    [.036,.29,-.39,.04,.095],[.223,.26,-.548,.086,.088],
    [.397,.15,-.921,.115,.061],[.505,.054,-.786,.144,.061],
    [.621,.042,-.691,.147,.055],[.81,.184,-.594,.139,.046],
    [1.08,.385,-.525,.116,.039],[1.31,.507,-.488,.095,.045],
    [1.46,.526,-.478,.095,.04],[1.72,.493,-.48,.101,.029],
    [1.99,.438,-.498,.105,.024],[2.31,.339,-.529,.106,.021],
    [2.56,.24,-.564,.099,.017],[2.83,.13,-.61,.086,.015],
    [3.09,-.018,-.661,.069,.013],[3.32,-.168,-.719,.042,.011],
    [3.57,-.363,-.775,.018,.009],[3.81,-.589,-.827,-.024,.007],
    [3.943,-.761,-.849,-.058,.005],[4,-.862,-.864,-.08,.001]
  ];
  const chord=[0,.04,.085,.115,.178,.239,.315,.38,.46,.55,.637,.70,.772,.827,.87,.918,.952,.974,1];
  const ranges=[],uv=[];
  for(const side of [-1,1]){
    let previous;
    for(const [j,[z,front,back,y,r]] of sections.entries()){
      const start=xyz.length/3,span=z/4;
      for(const [k,u] of chord.entries()){
        const arch=(front-back)*(.101*sin(PI*u)+.022*sin(2*PI*u));
        const fold=(.012*cos(9*j+3*u)+.007*sin(7*j-2*u))*sin(PI*u)*(1-span);
        const scallop=.015*(1-span)*sin(3.7*j)*u**4;
        const ankle=T.MathUtils.smoothstep(-front-(back-front)*u,.48,.91)*(1-T.MathUtils.smoothstep(z,.45,.69));
        const veins=.93+.135*cos(2.63*j+u)+.10*sin(6*u+j*.93)+.09*cos(1.51*j+5*u);
        const edge=span>.78+.072*sin(u*5);
        const saddle=span>.61+.05*sin(u*7)&&span<.74+.044*sin(u*7);
        const col=edge?0x493128:k<2||u>.963?0x573329:u>.85?0x734534:saddle?0xc5a370:0x9f6544;
        uv.push(span,u,1);
        const a=point(front+(back-front)*u+scallop,y+arch+fold-.04*u*(1-span)-.123*ankle,z*side,col,veins*(.76+.31*span));
        if(j&&k)panel(previous+k-1,previous+k,a-1,a,side<0);
      }
      for(let i=0;i<8;i++){
        const theta=i*PI/4;
        uv.push(span,0,0);
        const a=point(front+r*cos(theta),y+r*sin(theta),z*side,hide,.81+.12*sin(theta));
        if(j){
          const b=start+chord.length+(i+1)%8;
          panel(previous+chord.length+i,previous+chord.length+(i+1)%8,a,b,side<0);
        }
      }
      ranges.push({start,end:xyz.length/3,z,front,side,y,j});
      previous=start;
    }
    // Three small free digits curl in front of the load-bearing wing finger.
    for(let i=-1;i<=1;i++){
      const z=1.378+i*.037,front=.515,start=xyz.length/3;
      const a=point(.508,.105,side*(z-.013),hide),b=point(.508,.077,side*(z+.013),hide),
        c=point(.619,.093,side*(z+i*.017),dark),d=point(.567,.122,side*(z+i*.014),keratin),
        e=point(.643,.068,side*(z+i*.023),dark);
      index.push(a,b,d,b,c,d,b,c,e);
      for(let k=0;k<5;k++)uv.push(z/4,0,0);
      ranges.push({start,end:xyz.length/3,z,front,side,y:.095,j:-1});
    }
  }
  const geometry=build("pteranodon-wings");
  const pos=geometry.attributes.position,rest=pos.array.slice();
  geometry.setAttribute("wingRest",new T.BufferAttribute(rest,3));
  geometry.setAttribute("membrane",new T.Float32BufferAttribute(uv,3));
  pos.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),4.65);
  // Store the lengths of the humerus, forearm and long wing finger.
  // Articulate from the previous joint, never from the rest shoulder.
  for(const r of ranges){
    if(r.j<=0)continue;
    const [z,x,,y]=sections[r.j-1];
    r.length=Math.hypot(r.z-z,r.front-x,r.y-y);
    r.sweep=Math.atan2(r.front-x,r.z-z);
    r.pitch=Math.asin((r.y-y)/r.length);
  }
  const shoulder=new T.Vector3(.29,.04,.036),wrist=new T.Vector3();
  const elbow=new T.Vector3(),forearm=new T.Vector3();
  const upperLength=ranges.slice(1,5).reduce((sum,r)=>sum+r.length,0);
  const lowerLength=ranges.slice(5,9).reduce((sum,r)=>sum+r.length,0);
  function pose(t,effort=0,fold=0,load=0,call=0,flare=0,beat=2*PI*.73*t){
    const power=min(1,max(0,effort))*(1-fold);
    const upstroke=max(0,cos(beat-.41))*power;
    const bank=root.rotation.x,glide=1-power;
    const glance=sin(.71*t+.41*sin(t*1.49));
    gaze[0]=(.098+.118*fold)*glance*glide+.31*bank+.156*call;
    gaze[1]=-.096+.049*cos(1.38*t)+.047*fold+.084*call-.59*root.rotation.z;
    gaze[2]=-.72*bank;
    gaze[3]=.013+.18*call*(.78+.22*sin(8*t))+.019*power;
    gaze[4]=ease(sin(1.23*t+.28*cos(2.7*t)),.994,.9999);
    gaze[5]=max(fold,flare);
    gaze[6]=load;
    torso.position.y=-.074*power*sin(beat-.21)-.126*load;
    root.children[1].position.y=torso.position.y;
    const flutter=.018*sin(t*1.38)+.013*sin(t*1.91+.62);
    let armPitch=0,armYaw=0,forePitch=0,foreYaw=0;
    if(fold){
      // Withdrawing the shoulder during load must leave the wrist fixed.
      // Intersect the two spheres of possible elbow positions.
      wrist.set(.541,-.445+.126*load,.45).sub(shoulder);
      const d=wrist.length();
      const along=(d*d+upperLength*upperLength-lowerLength*lowerLength)/(2*d);
      const radial=Math.sqrt(max(0,upperLength*upperLength-along*along));
      elbow.set(-.57,.05,.28);
      elbow.addScaledVector(wrist,-elbow.dot(wrist)/(d*d)).setLength(radial).addScaledVector(wrist,along/d);
      forearm.copy(wrist).sub(elbow);
      armPitch=Math.asin(elbow.y/upperLength);
      armYaw=Math.atan2(elbow.x,elbow.z);
      forePitch=Math.asin(forearm.y/lowerLength);
      foreYaw=Math.atan2(forearm.x,forearm.z);
    }
    let X,Y,Z,wristX,wristY,wristZ;
    for(const r of ranges){
      const {start,end,z,front,side,y,j}=r;
      const finger=max(0,z-1.46),digit=j<0;
      if(j===0){X=front;Y=y;Z=z;}
      if(j>0){
        const shoulder=j<=4,arm=j<=8;
        // Pronate the wrist during recovery. A flexion wave travels
        // down the finger rather than moving the whole span like a fan.
        const lag=shoulder?0:arm?.27:.47+.25*finger;
        const flight=r.pitch+.038+.016*sin(1.1*t-z*.22)+side*(flutter-.069*bank)
          +(shoulder?.56:arm?.67:.71)*power*sin(beat-lag)
          +.25*flare-(arm?0:.37*upstroke);
        const sweep=r.sweep-(arm?-.065:.214)*upstroke+.036*power*cos(beat-lag);
        // The wrist braces the body during launch. The wing finger
        // swings back alongside the flank, clear of the folded hindfeet.
        const tucked=shoulder?armPitch:arm?forePitch:.76-.206*finger;
        const azimuth=shoulder?armYaw:arm?foreYaw:-1.49-.092*finger;
        const pitch=flight+(tucked-flight)*fold;
        const yaw=sweep+(azimuth-sweep)*fold;
        const d=r.length*cos(pitch);
        X+=d*sin(yaw);Y+=r.length*sin(pitch);Z+=d*cos(yaw);
        if(j===8){wristX=X;wristY=Y;wristZ=Z;}
      }
      const wash=(.024*sin(t*1.47)+.24*power*cos(beat-.62)+.082*bank*side-.19*flare)*z*.25;
      const pressure=.035*glide*sin(t*2.2-.91*z)+.075*power*sin(beat-.79-.24*z);
      for(let i=start;i<end;i++){
        const x=rest[i*3],h=rest[i*3+1],radius=rest[i*3+2]*side;
        if(digit){
          const dx=x-front,dy=h-y;
          pos.setXYZ(i,wristX+dx*(1-.59*fold)+dy*fold,
            wristY+dy*(1-.59*fold)-dx*.59*fold,side*(wristZ+radius-1.46+.08*fold));
          continue;
        }
        const skin=i-start<chord.length;
        if(!skin){
          pos.setXYZ(i,X+x-front,Y+h-y,Z*side);
          continue;
        }
        const u=chord[i-start],trail=front-x;
        const ankle=(1-ease(z,.397,.72))*ease(-x,.33,.88);
        const attach=1-ankle;
        const wave=.014*sin(6*z+8*u-5*t)*u*u*(1-fold);
        const bow=pressure*trail+.12*upstroke*trail*(1-trail)+wave-wash*trail;
        const loose=x+(X-front)*attach;
        const lift=h+(Y-y+bow)*attach;
        // Gather the membrane between the arm and the extended hand.
        // The inner trailing corner remains attached to the ankle.
        const pleat=sin(PI*u)*cos(22*u+z)*.024;
        const tuckX=X-trail*(j<5?.64:.46);
        const tuckY=Y+(j<5?-.31:j<9?.26:-min(.34,.095+.34*finger))*trail+pleat;
        const edge=max(fold,flare);
        const heel=ankle*edge;
        const px=loose+(tuckX-loose)*fold;
        const py=lift+(tuckY-lift)*fold;
        const pz=radius+(Z-z)*attach+fold*(pleat-.061*u);
        pos.setXYZ(i,px+(-.574-px)*heel,py+(-.475+.126*load-py)*heel,side*(pz+(.226-pz)*heel));
      }
    }
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  pose(0,0);
  return {root,pose};
}

// Local span and chord are fixed to the skin. Transmitted skylight and
// fine struts belong only on the membrane, never the spar or the fingers.
export function wingLight(shader){
  shader.vertexShader="attribute vec3 membrane; varying vec3 wingCoord;\n"+shader.vertexShader
    .replace("#include <begin_vertex>","#include <begin_vertex>\n wingCoord=membrane;");
  shader.fragmentShader="varying vec3 wingCoord;\n"+shader.fragmentShader
    .replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
      float spanW=wingCoord.x, chordW=wingCoord.y;
      float filmW=wingCoord.z*smoothstep(.035,.22,chordW)*(1.-smoothstep(.88,1.,chordW));
      float stemW=spanW+.054*chordW*(.67-spanW)+.0023*sin(25.*spanW+5.*chordW);
      float strandW=41.*stemW+.263*sin(72.*stemW)+.131*sin(141.*stemW+2.*chordW);
      float lineW=abs(fract(strandW)-.5);
      float veinW=(1.-smoothstep(.015,.035+fwidth(strandW),lineW))*(1.-smoothstep(.12,.6,fwidth(strandW)));
      float bandW=smoothstep(.08,.85,sin(24.*spanW+2.*chordW)+.27*cos(77.*spanW-2.*chordW));
      float undersideW=max(0.,-inverseTransformDirection(normal,viewMatrix).y);
      vec3 warmW=vec3(1.13,.61,.31)*(.042+.58*undersideW)*gardenAmbient;
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmW*filmW;
      reflectedLight.indirectDiffuse*=1.-filmW*(.29*veinW+.23*bandW);
      reflectedLight.directDiffuse*=1.-filmW*(.21*veinW+.21*bandW);
    `);
}

// An exposed basalt cap at the head of the backwater. Its upper ring
// is flat beneath all four points of contact. Scatter the broken slabs
// around a common bedding plane and merge them in one stationary draw.
export function roost(T,habitat,materials,f){
  const xyz=[],rgb=[],faces=[],color=new T.Color();
  function shelf(x,z,y,r,phase,cap=false){
    const n=26;
    for(const [h,width] of [[-7.2-y,1.62],[-4,1.31],[-3.4,1.28],[-2.58,1.29],[-2.5,1.08],[-2.44,1.23],[-1.67,1.14],[-1.49,1.06],
      [-1.42,1.135],[-.63,1.06],[-.4,1.073],[-.31,.975],[-.26,1.028],[-.137,.961],[-.064,.883],[0,.82],[0,0]]){
      const start=xyz.length/3;
      for(let k=0;k<n;k++){
        const a=k*2*Math.PI/n+phase;
        const seam=.118*Math.sin(a*4+phase)+.13*Math.sin(a*3+h*.25)+.115*Math.cos(8*a)+.049*Math.sin(12*a+2*h);
        const extent=width*r*(1+seam+.039*Math.sin(k*19+3*h));
        const crown=cap&&h===0;
        const level=h+(crown||!width?0:.087*Math.cos(2*a+phase)+.035*Math.cos(5*a));
        const xx=x+extent*Math.sin(a)-.185*h,zz=z+extent*Math.cos(a)*.89+.083*h;
        xyz.push(xx,y+level,zz);
        const moss=.5+.36*Math.cos(14*xx+8*zz)+.14*Math.cos(26*zz);
        color.setHex(h>=-.11&&moss>.52?0x667040:h===-1.49?0x403f38:0x7c7363);
        color.multiplyScalar((.84+.17*Math.cos(11*a+phase)+.12*Math.cos(4*a))*Math.max(.31,1+.15*h));
        rgb.push(color.r,color.g,color.b);
        if(h!==-7.2-y){
          const b=start+k,c=start+(k+1)%n;
          faces.push(b-n,c-n,b,c-n,c,b);
        }
      }
    }
  }
  shelf(0,0,0,1.48,.52,true);
  shelf(1.12,-.84,-.81,1.12,1.8);
  shelf(-1.13,-.58,-1.41,1.06,3.1);
  shelf(.22,1.26,-2.25,.784,.53);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute("color",new T.Float32BufferAttribute(rgb,3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  shelfMark();
  function shelfMark(){
    // The centre is a single planar cap, so merge the normals of the
    // coincident points at the centre of the fan.
    const n=geometry.attributes.normal,p=geometry.attributes.position;
    for(let i=0;i<p.count;i++)if(p.getY(i)===0)n.setXYZ(i,0,1,0);
  }
  const stone=new T.MeshStandardMaterial({vertexColors:true,roughness:.94});
  // Tight ambient occlusion at the wrists and toes supplements the
  // moving sun shadow even when the rock is under overcast sky.
  const footprint=f.footprint={value:0};
  stone.onBeforeCompile=shader=>{
    shader.uniforms.loadW=footprint;
    shader.vertexShader="varying vec3 shelfW;\n"+shader.vertexShader
      .replace("#include <begin_vertex>","#include <begin_vertex>\n shelfW=position;");
    shader.fragmentShader=`uniform float loadW; varying vec3 shelfW;
      float stoneHash(vec3 p) {
        vec3 q=fract(p*vec3(.1231,.1743,.1831));
        q+=dot(q,q.zxy+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float chipW(vec3 p){
        vec3 q=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        vec4 x=mix(vec4(stoneHash(q),stoneHash(q+vec3(0,1,0)),stoneHash(q+vec3(0,0,1)),stoneHash(q+vec3(0,1,1))),
                   vec4(stoneHash(q+vec3(1,0,0)),stoneHash(q+vec3(1,1,0)),stoneHash(q+vec3(1,0,1)),stoneHash(q+vec3(1))),f.x);
        return mix(mix(x.x,x.y,f.y),mix(x.z,x.w,f.y),f.z)-.5;
      }
    `+shader.fragmentShader
      .replace("#include <color_fragment>",`#include <color_fragment>
        vec2 a=vec2(shelfW.x,abs(shelfW.z));
        float wrist=length(a-vec2(.51,.397)),toe=length(a-vec2(-.566,.191));
        float smallW=1.-smoothstep(.016,.138,min(wrist,toe));
        float underW=1.-smoothstep(.108,.79,length(a*vec2(.6,1.1)));
        float cracksW=shelfW.y*27.+sin(dot(shelfW,vec3(3.,1.7,4.)))+.64*sin(13.*shelfW.x+7.*shelfW.z);
        float stoneW=.64*sin(cracksW)+.3*sin(2.61*cracksW)+.17*sin(3.32*cracksW+18.*shelfW.x);
        // Fade grains smaller than a pixel on mobile and in wide views.
        float pixelW=max(length(dFdx(shelfW)),length(dFdy(shelfW)));
        float grainW=chipW(shelfW*163.)*(1.-smoothstep(.0025,.008,pixelW));
        float roughW=chipW(shelfW*47.)*(1.-smoothstep(.008,.024,pixelW))+.71*grainW;
        float mixW=chipW(shelfW*9.5)*(1.-smoothstep(.035,.107,pixelW))+.39*roughW;
        float seamW=abs(.48*mixW+.93*chipW(shelfW*3.+mixW*.147)+.095*stoneW);
        float fissureW=(1.-smoothstep(.003,.016+fwidth(seamW),seamW))*(1.-smoothstep(.016,.059,pixelW));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.166,.146),.65);
        diffuseColor.rgb*=.87+.33*mixW+.57*roughW+.17*stoneW-.25*fissureW;
        float lichenW=smoothstep(.27,.5,mixW+.32*roughW+.26*grainW)*smoothstep(-1.,0.,shelfW.y);
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.119,.138,.044)*(.81+.33*grainW),.77*lichenW);
        diffuseColor.rgb*=(1.-loadW*(.56*smallW+.36*underW)*smoothstep(-.26,-.04,shelfW.y));
      `);
  };
  materials.push(stone);
  const outcrop=new T.Mesh(geometry,stone);
  outcrop.name="basalt-roost";
  outcrop.position.set(f.cx,f.perch,f.cz+f.b);
  outcrop.raycast=()=>{};
  habitat.add(outcrop);
}

// Smoothly brake into a four-point perch and launch on every second
// circuit. Position and orientation are functions of the same clock.
// Sampling a still or resuming after culling does not reset the stroke.
export function soar(f,t,reaction){
  const {a,b,cx,cz,height,speed,phase,pose,root,perch}=f;
  const {sin,cos,hypot,PI,atan2,max,min,abs}=Math;
  const smooth=x=>(x=max(0,min(1,x)),x*x*(3-2*x));
  let u=t*speed+phase,w=speed,level=1,dy=0,load=0,fold=0,flare=0,launch=0;
  let beat=2*PI*.748*(t+2*phase)+.157*sin(.88*t+phase);
  if(perch!==undefined){
    const brake=1.48,stop=2.8,period=4*PI/speed+brake+stop;
    const time=(t+period/2-6.4)%period-period/2;
    const sign=Math.sign(time),r=max(0,abs(time)-stop/2);
    const travel=r<brake?r*r/(2*brake):r-brake*.5;
    u=speed*sign*travel;
    w=speed*min(1,r/brake);
    const q=min(1,r/4.93);
    level=smooth(q);dy=sign*6*q*(1-q)/4.93;
    launch=smooth(r/.69)*(1-smooth((r-2.61)/2.82));
    fold=1-smooth(r/.81);
    f.footprint.value=1-smooth(r/.40);
    flare=1-smooth((r-.6)/1.11);
    const rest=stop/2-abs(time);
    // Elbows and knees bend after touchdown and just before push-off.
    load=smooth(rest/.19)*(1-smooth((rest-.18)/.33));
    beat=2*PI*Math.round(.748*period)/period*(time-1.4)-2.28;
  }
  const theta=u-.087*sin(2*u),turn=w*(1-.174*cos(2*u));
  const s=sin(theta),c=cos(theta),scale=hypot(a*c,b*s);
  const velocity=turn*scale;
  // Climb before passing the sauropods on the far bank. A downstroke
  // can bring a wingtip almost three metres below the shoulder.
  const thermal=perch===undefined?1.94:0;
  const lift=height+thermal*(1-c)+.86*sin(2*theta+.3)+.57*sin(.69*t+phase);
  const ground=perch===undefined?0:perch+.531*f.scale;
  const y=ground+(lift-ground)*level;
  const vy=(thermal*s*turn+1.72*turn*cos(2*theta+.3)+.3933*cos(.69*t+phase))*level+dy*(lift-ground);
  const bank=-atan2(a*b*turn*turn/scale,9.81);
  // A responding animal opens its bill and powers the next downbeat.
  // Let the climb follow the call instead of teleporting the body.
  const alert=level*reaction;
  const effort=max(.82*smooth((sin(1.48*u+phase)-.13)/.77),.91*alert,.92*launch);
  const pitch=atan2(vy,max(1.1,velocity))*smooth(velocity/5)+.29*flare*(1-fold);
  root.position.set(cx+a*s,y+.22*alert,cz+b*c);
  root.rotation.set(bank,atan2(b*s,a*c),pitch,"YZX");
  pose(t+phase*2,effort,fold,load,reaction,flare,beat);
}
