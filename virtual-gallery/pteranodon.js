// One animal, in metres. +X is flight direction, +Y dorsal, ±Z the two wings.
// The flight controller owns the trajectory and bank. Posing only articulates
// the wings, so the pose can be sampled at any time, including a still.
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
  function loft(rows,n=12){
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
        const k=point(x,y+h*up,z+w*side,up<-.24?lower:top,(1+.17*up)*grain);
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
    [-.102,.822,0,.004,.002,dark],[.032,.785,0,.043,.012,keratin],
    [.205,.693,0,.073,.019,0x714435],[.445,.547,0,.099,.029,0x92533a],
    [.644,.435,0,.115,.062,0x976347],[.746,.407,0,.118,.091,0x935337,keel],
    [.824,.391,0,.098,.078,0xb67a42,keel],[.892,.374,0,.076,.067,0x9b6539],
    [1.07,.346,0,.056,.051,keratin],[1.38,.318,0,.033,.031,0x704830],
    [1.74,.326,0,.016,.009,0x835639],[1.91,.353,0,.002,.001,dark]
  ]);
  loft([
    [.695,.313,0,.014,.035,hide],[.79,.292,0,.047,.072,keel],
    [.92,.278,0,.023,.065,0x997044],[1.21,.266,0,.017,.039,keratin],
    [1.48,.269,0,.011,.024,keratin],[1.82,.322,0,.001,.001,dark]
  ]);
  for(const side of [-1,1]){
    for(const [x,y,z,h,w,col] of [[.776,.419,.084,.033,.009,dark],[.78,.42,.092,.021,.006,0xa27840],
      [.785,.422,.097,.015,.004,0x1a1610],[.88,.389,.066,.023,.005,dark]]){
      loft([-.999,-.72,0,.72,.999].map(f=>{
        const r=Math.sqrt(1-f*f);
        return [x+1.16*h*f,y,side*z,r*h,r*w,col];
      }),8);
    }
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
  }
  // Bank the torso without pinning the gaze to the bank. Keep the bill,
  // crest and eye sockets on the same pivot as the flexible upper neck.
  const body=build("pteranodon-body");
  const points=body.attributes.position;
  const aim=[0,1,2].map(()=>new T.BufferAttribute(new Float32Array(points.count*3),3));
  for(let i=0;i<points.count;i++){
    const x=points.getX(i),y=points.getY(i),z=points.getZ(i);
    const neck=T.MathUtils.smoothstep(x, .36, .72);
    const w=Math.max(neck,T.MathUtils.smoothstep(y,.18,.46));
    aim[0].setXYZ(i,-z*w,0,(x-.53)*w);
    aim[1].setXYZ(i,-(y-.22)*w,(x-.53)*w,0);
    aim[2].setXYZ(i,0,-z*w,(y-.31)*w);
  }
  body.morphTargetsRelative=true;body.morphAttributes.position=aim;
  const torso=root.children[0];
  torso.updateMorphTargets();
  const gaze=torso.morphTargetInfluences;

  // The leading edge runs aft to the elbow and forward again to the wrist.
  // Thin cambered membrane joins the long fourth digit to the ankle.
  // Span, leading edge, trailing edge, height, bone radius.
  const sections=[
    [.084,.34,-.39,.062,.086],[.223,.29,-.548,.086,.078],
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
  const ranges=[];
  for(const side of [-1,1]){
    let previous;
    for(const [j,[z,front,back,y,r]] of sections.entries()){
      const start=xyz.length/3,span=z/4;
      for(const [k,u] of chord.entries()){
        const arch=(front-back)*(.101*sin(PI*u)+.022*sin(2*PI*u));
        const fold=(.012*cos(9*j+3*u)+.007*sin(7*j-2*u))*sin(PI*u)*(1-span);
        const scallop=.015*(1-span)*sin(3.7*j)*u**4;
        const ankle=T.MathUtils.smoothstep(-front-(back-front)*u,.48,.91)*(1-T.MathUtils.smoothstep(z,.45,.69));
        const veins=.91+.14*cos(2.63*j+u)+.11*sin(6*u+j*.93);
        const edge=span>.78+.072*sin(u*5);
        const saddle=span>.61+.05*sin(u*7)&&span<.74+.044*sin(u*7);
        const col=edge?0x493128:k<2||u>.963?0x674232:u>.85?0x87522f:saddle?0xc99563:0xb07448;
        const a=point(front+(back-front)*u+scallop,y+arch+fold-.04*u*(1-span)-.123*ankle,z*side,col,veins*(.76+.31*span));
        if(j&&k)panel(previous+k-1,previous+k,a-1,a,side<0);
      }
      for(let i=0;i<8;i++){
        const theta=i*PI/4;
        const a=point(front+r*cos(theta),y+r*sin(theta),z*side,hide,.81+.12*sin(theta));
        if(j){
          const b=start+chord.length+(i+1)%8;
          panel(previous+chord.length+i,previous+chord.length+(i+1)%8,a,b,side<0);
        }
      }
      ranges.push({start,end:xyz.length/3,z,front,side});
      previous=start;
    }
    // Three small free digits curl in front of the load-bearing wing finger.
    for(let i=-1;i<=1;i++){
      const z=1.378+i*.052,front=.515,start=xyz.length/3;
      const a=point(.508,.112,side*(z-.024),hide),b=point(.508,.082,side*(z+.024),hide),
        c=point(.614,.114,side*(z+i*.012),dark),d=point(.57,.146,side*z,keratin),
        e=point(.643,.068,side*(z+i*.012),dark);
      index.push(a,b,d,b,c,d,b,c,e);
      ranges.push({start,end:xyz.length/3,z,front,side});
    }
  }
  const geometry=build("pteranodon-wings");
  const pos=geometry.attributes.position,rest=pos.array.slice();
  geometry.setAttribute("wingRest",new T.BufferAttribute(rest,3));
  pos.setUsage(T.DynamicDrawUsage);
  geometry.boundingSphere=new T.Sphere(new T.Vector3(),4.65);
  function pose(t,effort=0){
    const beat=2*PI*.73*t+.13*sin(t*.9),power=min(1,max(0,effort));
    const roll=.029*sin(t*1.38)+.019*sin(1.91*t+.62);
    const upstroke=max(0,cos(beat-.41))*power;
    const glide=1-power;
    gaze[0]=.135*sin(.71*t+.41*sin(t*1.49))*glide;
    gaze[1]=-.094+.054*cos(1.38*t)+.029*sin(beat-.35)*power;
    gaze[2]=-.59*root.rotation.x;
    // Reaction to the downstroke is carried by the chest and wing roots.
    torso.position.y=-.086*power*sin(beat-.07);
    root.children[1].position.y=torso.position.y;
    for(const {start,end,z,front,side} of ranges){
      const arm=max(0,min(.48,z-.13)),fore=max(0,min(.83,z-.61)),finger=max(0,z-1.44);
      // A shallower recovery stroke folds the hand slightly. The membrane
      // twists aft of the wrist and follows the shoulder with a phase lag.
      const a=.034+roll*side+.018*sin(t*1.1)+.56*power*sin(beat);
      const b=.055+roll*side+.028*sin(t*1.1-.22)+.67*power*sin(beat-.32);
      const c=.046+roll*side+.044*sin(t*1.1-.4)+.74*power*sin(beat-.68-.21*finger);
      const lift=arm*sin(a)+fore*sin(b)+finger*sin(c);
      const reach=arm*(cos(a)-1)+fore*(cos(b)-1)+finger*(cos(c)-1);
      const twist=(.018*sin(t*1.47)+.212*power*cos(beat-.62))*z*.25;
      const sweep=.14*upstroke*finger;
      const pressure=.042*glide*sin(t*2.2-.91*z)+.116*power*sin(beat-.79-.24*z);
      const camber=.037*sin(3.41*z-3.35*t)*glide+.14*upstroke;
      for(let i=start;i<end;i++){
        const x=rest[i*3],y=rest[i*3+1];
        const w=z<.61?T.MathUtils.smoothstep(x,-.88,-.38):1;
        const trailing=max(0,front-x);
        const bow=pressure*trailing*min(z,1.15)+camber*trailing*(1-trailing);
        pos.setXYZ(i,x-sweep,y+(lift+bow)*w+twist*(x-front),rest[i*3+2]+side*reach*w);
      }
    }
    pos.needsUpdate=true;
    geometry.computeVertexNormals();
  }
  pose(0,0);
  return {root,pose};
}
