// A single, movable seating island. Coordinates stay local to the rug so
// contact shadows, woodgrain and fabric move with the furniture.
export function sunroomLounge(T,scene,{texture,x=0,z=0,angle=0,scale=1}){
  const root=new T.Group();
  root.name="sunroom-lounge";
  root.position.set(x,0,z);root.rotation.y=angle;root.scale.setScalar(scale);
  scene.add(root);

  const {sin,cos,PI,abs,max,min,exp}=Math;
  const vec=(...p)=>new T.Vector3(...p);
  const material=opts=>new T.MeshStandardMaterial({vertexColors:true,...opts});
  const linen=texture("mount/linen-color.webp",true);
  const relief=texture("mount/linen-normal.webp");
  const cloth=material({map:linen,normalMap:relief,normalScale:new T.Vector2(.58,.58),roughness:.95});
  const matting=material({map:linen,normalMap:relief,normalScale:new T.Vector2(1.2,1.2),roughness:.99});
  const oak=material({map:texture("mount/oak-color.webp",true),roughness:.47});
  const pottery=material({roughness:.32});
  const foliage=material({side:T.DoubleSide,roughness:.65});
  const cane=material({side:T.DoubleSide,roughness:.76});
  // All small pieces share one draw call per finish, including curved cane
  // rails and the differently dyed scatter cushions.
  const batches=new Map();
  function add(g,m,tone,px,py,pz,turn=0,shade){
    if(!batches.has(m))batches.set(m,{position:[],normal:[],uv:[],color:[],indices:[]});
    const b=batches.get(m),offset=b.position.length/3,c=new T.Color(tone);
    if(typeof turn==="number")g.rotateY(turn);
    else g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...turn,"YXZ")));
    g.translate(px,py,pz);
    const {position:p,normal:n,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const light=shade?shade(i,p,n):1;
      b.position.push(p.getX(i),p.getY(i),p.getZ(i));
      b.normal.push(n.getX(i),n.getY(i),n.getZ(i));
      b.uv.push(uv.getX(i),uv.getY(i));b.color.push(c.r*light,c.g*light,c.b*light);
    }
    if(g.index)for(const i of g.index.array)b.indices.push(offset+i);
    else for(let i=0;i<p.count;i++)b.indices.push(offset+i);
    g.dispose();
  }
  function rod(a,b,r1,r2,tone){
    const d=b.clone().sub(a),g=new T.CylinderGeometry(r2,r1,d.length(),10);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0,1,0),d.normalize()));
    const mid=a.clone().lerp(b,.5);
    add(g,oak,tone,mid.x,mid.y,mid.z);
  }
  function tube(points,r,tone,closed=false){
    const g=new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),points.length*2,r,8,closed);
    add(g,oak,tone,0,0,0);
  }
  // Sample each cover more densely at the rolled corners. Bulge falls off
  // towards the seams, with shallow irregular gathers under compression.
  function block(m,color,cx,cy,cz,w,h,d,r,rotation=0,loft=0){
    const soft=m===cloth, a=w/2,b=h/2,c=d/2;
    const g=soft?new T.BoxGeometry(2,2,2,10,8,6):new T.BoxGeometry(2,2,2,6,4,4);
    const {position:p,normal:n,uv}=g.attributes,clamp=T.MathUtils.clamp;
    const seed=cx*13+cy*7;
    for(let i=0;i<p.count;i++){
      const u=sin(p.getX(i)*PI/2),v=sin(p.getY(i)*PI/2),s=sin(p.getZ(i)*PI/2);
      const x=u*a,y=v*b,z=s*c;
      const dx=x-clamp(x,r-a,a-r),dy=y-clamp(y,r-b,b-r),dz=z-clamp(z,r-c,c-r);
      const amount=1-r/Math.hypot(dx,dy,dz);
      const tuck=loft*.085*cos(50*x+seed+4*v)*sin(29*y+u)*v*v;
      p.setXYZ(i,x-dx*amount+u*loft*.16*(1-v*v)*(1-s*s),
        y-dy*amount+v*loft*.36*(1-u*u)*(1-s*s),
        z-dz*amount+s*(loft*(1-u*u)*(1-v*v)+tuck));
      const side=abs(n.getX(i))>.5,top=abs(n.getY(i))>.5;
      uv.setXY(i,(side?z:x)/(soft?.205:1.35)+cx,(top?z:y)/(soft?.205:.295)+cy);
    }
    g.computeVertexNormals();
    add(g,m,color,cx,cy,cz,rotation,(i,pos,norm)=>{
      const height=pos.getY(i);
      return (.68+.32*min(1,height/.42))*(.9+.10*norm.getY(i));
    });
  }
  const feet=[];
  function foot(a,b,r1,r2,tone){
    feet.push(a);
    rod(a,b,r1,r2,tone);
  }
  const cream=0xfff5e2, timber=0xb68050, honey=0xd7a365;
  const sides=[-1,1];
  for(const side of sides)for(const end of sides){
    const x=-.34+side*1.17,z=-.85+end*.334;
    foot(vec(x,.014,z),vec(x,.176,z),.03,.041,0x74482d);
  }
  block(oak,0x754429,-.34,.143,-.85,2.55,.053,.807,.013);
  block(cloth,0xede1cc,-.34,.227,-.85,2.656,.172,.892,.054);
  block(cloth,0xe7dbc6,-.34,.55,-1.232,2.60,.62,.137,.056);
  for(const side of sides){
    block(cloth,cream,-.34+side*1.236,.427,-.85,.205,.49,.902,.075,0,.014);
  }
  for(let i=-1;i<=1;i++){
    const x=-.34+i*.751;
    block(cloth,cream,x,.388,-.783,.749,.173,.79,.06,0,.026);
    block(cloth,cream,x,.692,-1.06,.747,.511,.202,.089,[-.159,.007*i,0],.053);
  }
  block(cloth,0xe1c399,-1.18,.641,-.821,.444,.434,.139,.062,[-.31,.33,-.14],.076);
  block(cloth,0x849ba5,.493,.652,-.826,.467,.452,.138,.061,[-.29,-.21,.18],.078);
  block(cloth,0xf1e2cc,.727,.577,-.663,.353,.282,.122,.053,[-.39,-.41,-.14],.061);

  // Mortised table, inset rails and a lower slatted shelf.
  const tx=-.38,tz=.42;
  for(const s of sides){
    for(const end of sides){
      const x=tx+s*.515,z=tz+end*.265;
      foot(vec(x,.014,z),vec(x,.355,z),.029,.035,timber);
    }
    block(oak,timber,tx,.295,tz+s*.265,1.02,.072,.039,.006);
    block(oak,timber,tx+s*.515,.122,tz,.038,.044,.532,.005);
    block(oak,timber,tx+s*.515,.295,tz,.04,.072,.532,.006);
  }
  for(let j=-3;j<=3;j++)block(oak,0xa17047,tx,.148,tz+j*.07,1.047,.022,.059,.004);
  block(oak,0xca935b,tx,.36,tz,1.17,.051,.68,.012);
  for(let j=0;j<2;j++){
    const x=tx-.228+.01*j,y=.388+.031*j,angle=-.09+.16*j;
    block(pottery,j?0xccbfaa:0x515d5b,x,y+.015,tz+.04,.291,.030,.211,.002,angle);
    block(pottery,0xecdfc5,x,y+.015,tz+.042,.289,.022,.213,.002,angle);
  }
  function vessel(x,z,y,profile,tone){
    const g=new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),32);
    add(g,pottery,tone,x,y,z);
  }
  vessel(tx+.024,tz+.104,.386,[[0,0],[.049,0],[.061,.01],[.093,.053],[.09,.056],[.059,.021],[0,.012]],0x67695e);
  const px=tx+.299,pz=tz-.062;
  vessel(px,pz,.386,[[0,0],[.074,0],[.084,.024],[.099,.106],[.093,.148],[.088,.151],[.084,.147],[.079,.095],[0,.081]],0xe9d5b2);
  add(new T.CylinderGeometry(.084,.075,.01,24),pottery,0x3f3024,px,.522,pz);
  // The central fold catches the sky on one half of each leaf.
  for(let i=0;i<26;i++){
    const a=i*2.39996,reach=.076+.09*(i%7)/6,height=.10+.114*(i%11)/10;
    const g=new T.PlaneGeometry(1,1,2,6),p=g.attributes.position;
    for(let j=0;j<p.count;j++){
      const u=.5-p.getY(j),v=p.getX(j)*2,r=u*reach;
      const side=v*.032*sin(PI*u)+.013*sin(5*u+i);
      p.setXYZ(j,r*cos(a)+side*sin(a),u*height+.045*sin(PI*u)+abs(v)*.01*sin(PI*u),r*sin(a)-side*cos(a));
    }
    g.computeVertexNormals();
    add(g,foliage,[0x5c772c,0x829e46,0x45622d,0x58763b][i%4],px,.521,pz);
  }

  // Steam-bent open tub chair. The cane skin flares out separately at
  // the armrests and the back, while the seat remains horizontal.
  const yaw=-1.34;
  function chair(x,y,z){
    return vec(1.21+x*cos(yaw)+z*sin(yaw),y,.48+z*cos(yaw)-x*sin(yaw));
  }
  for(const s of sides)for(const t of sides)
    foot(chair(.239*s,.014,.235*t),chair(.212*s,.32,.211*t),.022,.032,timber);
  add(new T.CylinderGeometry(.391,.367,.075,36),oak,timber,1.21,.319,.48);
  const angles=48;
  function rim(t,v){
    const a=(t-.5)*4.54,r=.383+.04*v;
    return chair(r*sin(a),.317+v*(.36+.271*(.5+.5*cos(1.36*a))),-r*cos(a));
  }
  const skin=new T.PlaneGeometry(1,1,angles,7);
  for(let i=0;i<skin.attributes.position.count;i++){
    const {uv,position}=skin.attributes,t=uv.getX(i),v=uv.getY(i);
    const p=rim(t,v);
    position.setXYZ(i,p.x,p.y,p.z);
    uv.setXY(i,t*85,(p.y-.317)*72);
  }
  skin.computeVertexNormals();
  // Alternating over/under strips with distance filtering on both axes.
  cane.onBeforeCompile=shader=>{
    shader.vertexShader="varying vec2 caneUV;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      "#include <begin_vertex>\n caneUV=uv;");
    shader.fragmentShader="varying vec2 caneUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
      #include <color_fragment>
      vec2 wave=cos(caneUV*6.2831853);
      float reveal=1.-smoothstep(.18,.6,max(fwidth(caneUV.x),fwidth(caneUV.y)));
      float height=mix(wave.x,wave.y,.5+.5*cos(caneUV.x*3.141593)*cos(caneUV.y*3.141593));
      diffuseColor.rgb*=.79+reveal*(.34*height+.12*wave.x+.08*wave.y);
    `);
  };
  add(skin,cane,0xd4a46f,0,0,0);
  for(const v of [0,.91,1])tube(Array.from({length:angles+1},(_,i)=>rim(i/angles,v)),v===.91?.009:.021,honey);
  for(let i=0;i<=10;i++)rod(rim(i/10,0),rim(i/10,1),.014,.015,honey);
  const chairSeat=chair(0,.423,.006);
  const pad=new T.CylinderGeometry(.358,.357,.133,36,4);
  const pc=pad.attributes.position;
  for(let i=0;i<pc.count;i++){
    const bulge=.028*cos(pc.getY(i)*PI/.133),x=pc.getX(i),z=pc.getZ(i);
    pc.setXYZ(i,x*(1+bulge),pc.getY(i),z*(1+bulge));
    pad.attributes.uv.setXY(i,x/.205,(z+pc.getY(i))/.205);
  }
  pad.computeVertexNormals();
  add(pad,cloth,cream,chairSeat.x,chairSeat.y,chairSeat.z,yaw);
  const back=chair(0,.669,-.178);
  block(cloth,0xffefd9,back.x,back.y,back.z,.518,.429,.168,.078,[-.234,yaw,.092],.064);

  // Low, bound jute rug. Precompute contact darkening in rug space so
  // the rug needs neither a separate shadow pass nor a transparent decal.
  const rw=4.05,rd=2.98;
  // Bundled rushes run across the rug, finishing in two narrow bound
  // bands. Fade the twist as the projected warp falls below a pixel.
  matting.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      vec2 metres=vMapUv*vec2(.58,.38);
      vec2 threads=metres*vec2(92.,63.);
      vec2 visibleThread=1.-smoothstep(vec2(.15),vec2(.95),fwidth(threads));
      vec2 fibre=cos(6.2831853*threads);
      float braid=cos(3.14159265*threads.y+sin(6.2831853*threads.x));
      vec2 edge=vec2(2.025,1.49)-abs(metres);
      float band=min(edge.x,edge.y);
      float border=1.-smoothstep(.0025,.0025+max(.001,fwidth(band)),abs(abs(band-.079)-.022));
      diffuseColor.rgb*=(1.-.29*border)*(.91+dot(fibre*visibleThread,vec2(.116,.158))
        +.135*visibleThread.x*visibleThread.y*braid);
    `);
  };
  const rug=new T.PlaneGeometry(rw,rd,96,72);
  rug.rotateX(-PI/2);
  const {position:p,uv}=rug.attributes;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i);
    const edge=min(rw*.5-abs(x),rd*.5-abs(z));
    p.setY(i,.014-.008*max(0,1-edge/.03));
    uv.setXY(i,x/.58,z/.38);
  }
  rug.computeVertexNormals();
  add(rug,matting,0xe8cfa9,0,0,0,0,i=>{
    const x=p.getX(i),z=p.getZ(i);
    const border=min(rw*.5-abs(x),rd*.5-abs(z));
    const dx=max(0,abs(x+.34)-1.24),dz=max(0,abs(z+.85)-.352);
    const u=max(0,abs(x-tx)-.447),v=max(0,abs(z-tz)-.221);
    let light=border<.032?.60:border>.063&&border<.102?.76:1;
    light*=1-.78*exp(-58*(dx*dx+dz*dz));
    light*=1-.49*exp(-25*(u*u+v*v));
    light*=1-.72*exp(-6.6*((x-1.21)**2+(z-.48)**2));
    for(const f of feet)light*=1-.76*exp(-350*((x-f.x)**2+(z-f.z)**2));
    return light;
  });
  const solids=[];
  for(const [m,batch] of batches){
    const g=new T.BufferGeometry();
    for(const k of ["position","normal","color","uv"])g.setAttribute(k,new T.Float32BufferAttribute(batch[k],k==="uv"?2:3));
    g.setIndex(batch.indices);g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m);
    mesh.name=m===matting?"sunroom-jute":m===cane?"sunroom-rattan":"sunroom-furniture";
    mesh.receiveShadow=true;
    if(m===matting)mesh.raycast=()=>{};
    else{mesh.castShadow=true;solids.push(mesh);}
    root.add(mesh);
  }
  return solids;
}
