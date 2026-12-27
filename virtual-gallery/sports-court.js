// A regulation-height hoop. The aim point sets the plane of the throw and
// how deep it travels. Preview and collisions use the same ballistic arc.
export function basketball(T,scene,camera,canvas,hud,listen,impact=()=>{},invalidate=()=>{}){
  const {sin,cos,PI,hypot}=Math,clamp=T.MathUtils.clamp;
  const V=T.Vector3;
  scene.background=new T.Color(0x1b292b);
  scene.add(new T.HemisphereLight(0xfff9f0,0xf7dec6,1.75));
  const key=new T.DirectionalLight(0xffeedb,2.1);
  key.position.set(-4,8,4);scene.add(key);
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,...opts});
  const white=mat(0xfffaed,{emissive:0x888478,roughness:.42}),steel=mat(0x4a443a,{metalness:.4,roughness:.36});
  const rust=mat(0xef4711,{emissive:0x891d04,roughness:.28,metalness:.17});
  const dark=mat(0x332f26);
  const timber=document.createElement("canvas");
  timber.width=256;timber.height=512;
  const t=timber.getContext("2d");
  let seed=7187;
  const rand=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296;
  t.fillStyle="#c19a69";t.fillRect(0,0,256,512);
  for(let i=0;i<2250;i++){
    const x=rand()*256,y=rand()*720-220;
    t.strokeStyle=i%2?"#3a1c0a27":"#ffe4ac27";t.lineWidth=.25+rand();
    t.beginPath();t.moveTo(x,y);
    t.bezierCurveTo(x+4,y+41,x-2,y+83,x,y+129);t.stroke();
  }
  const mapWood=new T.CanvasTexture(timber);
  mapWood.colorSpace=T.SRGBColorSpace;
  const warm=mat(0xffffff,{map:mapWood,roughness:.72});
  const paper=new T.MeshBasicMaterial({name:"court-washi"});
  const pad=document.createElement("canvas");
  pad.width=256;pad.height=512;
  const leatherPad=pad.getContext("2d");
  const roll=leatherPad.createLinearGradient(0,0,256,0);
  for(const [x,c] of [[0,"#272d2a"],[.024,"#596454"],[.17,"#495546"],[.91,"#424c40"],[1,"#282f27"]])roll.addColorStop(x,c);
  leatherPad.fillStyle=roll;leatherPad.fillRect(0,0,256,512);
  for(let i=0;i<42000;i++){
    leatherPad.fillStyle=i%2?"#0b132324":"#f6f3e30e";
    leatherPad.fillRect(256*rand(),512*rand(),1.2,1);
  }
  leatherPad.strokeStyle="#ece9cea3";leatherPad.setLineDash([2,3]);leatherPad.lineWidth=.65;
  leatherPad.strokeRect(5,5,246,502);
  const cover=new T.CanvasTexture(pad);cover.colorSpace=T.SRGBColorSpace;
  const cushion=mat(0xffffff,{map:cover,roughness:.74,bumpMap:cover,bumpScale:.0035});
  const seats=mat(0x6b7561,{roughness:.68});
  const rubber=mat(0x20282a);
  const fascia=mat(0x8f9c99,{metalness:.42,roughness:.32});
  const support=mat(0x31545a);
  support.name=seats.name=warm.name=cushion.name="court-solid";
  const glow=new T.MeshBasicMaterial({color:0xfff8de});
  function add(g,m,x=0,y=0,z=0,parent=scene){
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  function box(x,y,z,w,h,d,m){return add(new T.BoxGeometry(w,h,d),m,x,y,z);}
  function ring(x,y,z,r,t,m,arc=PI*2){
    const hoop=add(new T.TorusGeometry(r,t,8,80,arc),m,x,y,z);
    hoop.rotation.x=PI/2;return hoop;
  }
  const floor=document.createElement("canvas");floor.width=floor.height=1536;
  const ctx=floor.getContext("2d");
  ctx.scale(1.5,1.5);
  // Stagger kiln-dried maple strips. Thin stain in the key still lets the
  // boards underneath show through. One drawing unit represents 1/64 m.
  for(let i=0;i<171;i++){
    const y=i*6;
    for(let x=-95*rand();x<1024;){
      const length=55+rand()*83;
      ctx.fillStyle="hsl("+ (34+2.8*rand()) +" 39% "+(61+9*rand())+"%)";
      ctx.fillRect(x,y,length,6);
      ctx.fillStyle="#53260461";ctx.fillRect(x,y,length,.24);ctx.fillRect(x,y,.38,6);
      for(let k=0;k<10;k++){
        ctx.strokeStyle=k%2?"#68290921":"#fffdd035";
        const grain=y+.7+rand()*4.6,offset=x+rand()*length*.6,end=x+length-.45;
        ctx.lineWidth=.24+rand()*.29;
        ctx.beginPath();ctx.moveTo(offset,grain);
        ctx.bezierCurveTo(offset+11,grain-.7,end-18,grain+.76,end,grain);ctx.stroke();
      }
      x+=length;
    }
  }
  ctx.save();
  ctx.translate(512,192);ctx.scale(64,64);
  const base=-1.575,free=base+5.8;
  ctx.fillStyle="#254a41e6";ctx.fillRect(-2.45,base,4.9,5.8);
  ctx.fillStyle="#28473dd9";ctx.fillRect(-8,-3,16,3+base);
  ctx.fillStyle=ctx.strokeStyle="#fff9e8";ctx.lineWidth=.05;
  const arc=(y,r,a,b)=>{ctx.beginPath();ctx.arc(0,y,r,a,b);ctx.stroke();};
  ctx.strokeRect(-2.425,base,4.85,5.775);
  arc(free,1.8,0,PI);
  ctx.setLineDash([.23,.18]);arc(free,1.8,PI,2*PI);ctx.setLineDash([]);
  arc(0,6.75,0,PI);arc(0,1.25,0,PI);
  ctx.fillRect(-8,base-.05,16,.05);
  for(const side of [1,-1]){
    ctx.fillRect(side*1.25-.025,-.375,.05,.38);
    for(const [z,width] of [[1.75,.05],[2.6,.4],[3.85,.05],[4.75,.05]])
      ctx.fillRect(2.45*side,base+z,.13*side,width);
    ctx.fillRect(4.97*side,base-.07,.05*side,.35);
  }
  ctx.restore();
  const map=new T.CanvasTexture(floor);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8;
  box(0,-.06,5,16,.12,16,mat(0xffffff,{map,roughness:.264})).name="court-floor";
  const batches=new Map(),unitBox=new T.BoxGeometry();
  function panel(m,x,y,z,w,h,d){
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  // Keep a solid wall behind the basket and recess the clerestory in
  // the two flanking bays. The tree canopy sits beyond the mullions.
  panel(dark,0,4,-3.1,6.16,9,.3);
  panel(dark,0,1.96,-3.11,18,3.92,.3);
  panel(dark,0,7.62,-3.11,18,1.24,.3);
  const panorama=new T.TextureLoader().load(new URL("./materials/study-garden-preview.webp",import.meta.url).href,invalidate);
  panorama.colorSpace=T.SRGBColorSpace;
  const view=new T.MeshBasicMaterial({map:panorama});
  view.name="court-garden";
  const pane=mat(0xc9e5e8,{roughness:.31,transparent:true,opacity:.22,depthWrite:false});
  add(new T.PlaneGeometry(31,8.1),view,0,5.8,-9.9);
  const sideView=new T.MeshBasicMaterial({map:panorama});
  sideView.name="court-garden";
  // The impact pads sit in front of the riser. A timber rail conceals
  // the LED channel, keeping glare out of the shooter's sight line.
  // A single bent shell for each seat, instanced with the hinge and
  // risers. Leave two places out of every row for the access steps.
  const profile=new T.Shape(),locations=[];
  profile.moveTo(-.21,.121);
  profile.bezierCurveTo(-.13,.147,.073,.028,.13,.103);
  profile.bezierCurveTo(.199,.21,.127,.386,.208,.402);
  profile.lineTo(.22,.39);
  profile.bezierCurveTo(.16,.283,.243,.047,.094,.043);
  profile.lineTo(-.208,.085);profile.closePath();
  const shell=new T.ExtrudeGeometry(profile,{depth:.477,curveSegments:5,bevelSegments:1,bevelSize:.009,bevelThickness:.009});
  shell.translate(0,0,-.2385);
  const tread=mat(0xb59571,{roughness:.46});
  const aisle=new T.MeshBasicMaterial({color:0xfbd593});
  const slat=mat(0x866440,{roughness:.74});
  for(let i=-8;i<=8;i++)panel(cushion,i*.92,1.39,-2.847,.909,2.57,.18);
  panel(rubber,0,.051,-2.84,16,.102,.18);
  panel(warm,0,2.731,-2.807,16,.104,.246);
  panel(glow,0,2.808,-2.864,16,.024,.042);
  panel(fascia,0,2.924,-2.836,16,.058,.21);
  for(let i=-23;i<=23;i++){
    if(Math.abs(i)>21)continue;
    if(Math.abs(i)>8){
      panel(warm,i*.36,3.436,-2.862,.278,.966,.24);
      panel(warm,i*.36,7.55,-2.862,.278,1.1,.24);
      continue;
    }
    panel(warm,i*.36,5.55,-2.862,.266,5.19,.24);
    panel(slat,i*.36-.135,5.52,-2.729,.018,5.15,.044);
    if(i%6===0&&i!==0){
      panel(rubber,i*.36,5.43,-2.727,.093,4.93,.054);
      panel(glow,i*.36,5.43,-2.695,.031,4.81,.017);
    }
  }
  for(const side of [-1,1]){
    // Deep reveals, painted glazing stops and operable vent rails.
    panel(warm,side*5.437,3.924,-2.713,4.84,.085,.39);
    panel(fascia,side*5.437,4.012,-2.76,4.79,.018,.088);
    for(let i=0;i<4;i++){
      const x=side*(3.659+i*1.19);
      // A low shoji screen diffuses direct glare. The treetops remain
      // visible in the upper panes, clear of the shooter's sight line.
      panel(paper,x,4.575,-2.816,1.11,1.12,.019);
      for(const dx of [-.196,.196])panel(slat,x+dx,4.575,-2.788,.028,1.12,.04);
      for(const y of [4.36,4.68,5.])panel(slat,x,y,-2.788,1.11,.028,.04);
      panel(warm,x,5.15,-2.776,1.11,.06,.107);
      panel(steel,x,6.391,-2.824,1.132,.036,.126);
      for(const s of [-1,1]){
        panel(fascia,x+s*.513,6.63,-2.84,.027,.475,.086);
        panel(fascia,x+s*.329,6.88,-2.794,.098,.032,.037);
      }
      panel(fascia,x,6.40,-2.743,.174,.043,.05);
    }
    panel(steel,side*5.437,3.95,-2.84,4.8,.104,.392);
    panel(steel,side*5.437,6.95,-2.84,4.8,.104,.392);
    panel(steel,side*5.437,6.31,-2.88,4.8,.052,.224);
    for(let j=0;j<=4;j++)panel(steel,side*(3.064+j*1.19),5.45,-2.88,.079,3.08,.321);
    box(5.437*side,5.45,-2.985,4.81,3.07,.023,pane);
    panel(dark,8*side,4,5,.3,8.6,17);
    for(let i=0;i<5;i++){
      panel(steel,7.7*side,5,-1+i*3,1,4,.13);
      panel(steel,7.745*side,5,.5+i*3,.148,3.77,.073);
      for(const y of [3.22,5.98,6.78])panel(steel,7.76*side,y,.5+i*3,.143,.071,2.59);
      const plane=add(new T.PlaneGeometry(2.5,3.5),sideView,7.8*side,5,.5+i*3);
      const uv=plane.geometry.attributes.uv;
      for(let j=0;j<uv.count;j++){
        const u=(i+uv.getX(j))*.2;
        uv.setXY(j,side>0?1-u:u,.382+.586*uv.getY(j));
      }
      plane.rotation.y=-side*PI/2;
      panel(pane,7.78*side,5,.5+i*3,.009,3.5,2.5);
    }
    for(let j=0;j<4;j++){
      const x=(5.6+j*.68)*side,y=.43*(j+1);
      panel(dark,x,(y-.084)*.5,4,.68,y-.084,13);
      panel(warm,x,y-.042,4,.68,.084,13);
      panel(fascia,x-side*.344,y-.071,4,.024,.013,13);
      const aisleZ=1.805;
      panel(tread,x-side*.502,y-.324,aisleZ,.316,.211,1.18);
      panel(aisle,x-side*.668,y-.245,aisleZ,.018,.022,.203);
      panel(aisle,x-side*.352,y-.028,aisleZ,.017,.016,.209);
      for(let i=0;i<21;i++){
        if(i===6||i===7)continue;
        const z=-2.16+.61*i;
        locations.push(new T.Matrix4().makeRotationY(side<0?PI:0).setPosition(x-side*.04,y,z));
        panel(rubber,x,y+.031,z,.22,.064,.309);
        for(const edge of [-1,1])panel(fascia,x-side*.025,y+.054,z+edge*.224,.306,.029,.017);
      }
    }
  }
  const chairs=new T.InstancedMesh(shell,seats,locations.length);
  locations.forEach((matrix,i)=>{
    chairs.setMatrixAt(i,matrix);
    chairs.setColorAt(i,new T.Color().setScalar(.79+.27*rand()));
  });
  scene.add(chairs);
  panel(steel,0,8.2,5,18,.24,18);
  for(let i=0;i<7;i++)panel(glow,0,8,-2+i*2.4,13,.06,.27);
  const rim=3.05,hoop=.229,r=.119,g=9.81;
  panel(steel,0,1.84,-2.05,.2,3.68,.22);
  panel(cushion,0,1.1,-2.05,.48,2.2,.56);
  panel(rubber,0,.057,-2.05,.58,.114,.68);
  panel(support,0,2.201,-2.05,.49,.023,.57);
  for(const side of [-1,1]){
    const rod=box(side*.26,3.69,-1.248,.041,.044,1.69,support);
    rod.rotation.y=side*.316;
    panel(support,side*.53,3.696,-.452,.132,.105,.084);
    panel(fascia,side*.81,3.45,-.455,.04,1.074,.042);
    panel(fascia,0,3.45+.48*side,-.453,1.65,.044,.049);
    for(const k of [-1,1]){
      const bolt=add(new T.CylinderGeometry(.014,.014,.03,10),fascia,side*.81,3.45+.48*k,-.379);
      bolt.rotation.x=PI/2;
    }
  }
  panel(steel,0,3.44,-1.244,.18,.129,1.62);
  const brace=box(0,2.996,-1.53,.126,.122,1.37,support);
  brace.rotation.x=-.72;
  const glass=mat(0xb9d6df,{transparent:true,opacity:.35,depthWrite:false,roughness:.11,metalness:.08});
  box(0,3.46,-.407,1.83,1.07,.047,glass);
  for(const [w,h,y] of [[1.86,1.1,3.46],[.59,.45,3.3]]){
    for(const s of [-1,1]){
      panel(white,s*w*.5,y,-.366,.044,h,.036);
      panel(white,0,y+s*h*.5,-.366,w,.044,.036);
    }
  }
  panel(rust,0,3,-.299,.17,.09,.17);
  panel(support,0,2.885,-.403,1.917,.086,.12);
  for(const side of [-1,1])panel(support,side*.916,3.04,-.403,.081,.275,.12);
  for(const [m,instances] of batches){
    const batch=new T.InstancedMesh(unitBox,m,instances.length);
    instances.forEach((matrix,i)=>{
      batch.setMatrixAt(i,matrix);
      if(m===warm)batch.setColorAt(i,new T.Color().setScalar(.82+.25*rand()));
    });
    scene.add(batch);
  }
  const rimMesh=ring(0,rim,0,hoop,.0125,rust);
  rimMesh.name="basket-rim";
  // A single draw for both families of braided cords. The knots share
  // angular stations and all twelve ties stay fixed to the rim.
  const rope=new T.BufferGeometry(),positions=[],normals=[],indices=[];
  for(let i=0;i<12;i++)for(const side of [-1,1]){
    const pts=[];
    for(let k=0;k<=6;k++){
      const a=(i+side*k*.5)*PI/6,R=[hoop,.204,.166,.132,.117,.122,.137][k];
      pts.push(new V(R*cos(a),-.008-k*.071,R*sin(a)));
    }
    const tube=new T.TubeGeometry(new T.CatmullRomCurve3(pts),18,.0049,5,false);
    const offset=positions.length/3;
    positions.push(...tube.attributes.position.array);
    normals.push(...tube.attributes.normal.array);
    for(const n of tube.index.array)indices.push(offset+n);
    tube.dispose();
  }
  const cord=new T.Float32BufferAttribute(positions,3).setUsage(T.DynamicDrawUsage);
  rope.setAttribute("position",cord);
  rope.setAttribute("normal",new T.Float32BufferAttribute(normals,3));
  rope.setIndex(indices);
  const thread=mat(0xfff7e5,{emissive:0x6b6551,roughness:.8});
  thread.name="court-solid";
  const net=add(rope,thread,0,rim,0);
  net.name="basket-net";
  // Bound includes the deformed lower edge during a swish.
  rope.boundingSphere=new T.Sphere(new V(0,-.23,0),.47);
  let netAge=1.2,exitX=0,exitZ=0;
  function settleNet(dt){
    if(netAge>=1.2)return;
    netAge+=dt;
    const response=netAge>=1.2?0:Math.exp(-4.8*netAge);
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2];
      const f=clamp((-y-.025)/.4,0,1),phase=netAge-f*.072;
      const fall=response*f,bulge=1+fall*.24*sin(phase*24);
      const travel=fall*sin(phase*17);
      const cy=y-.106*fall*sin(phase*24);
      let cx=x*bulge+exitX*travel,cz=z*bulge+exitZ*travel;
      // A glancing swish displaces the near strands more than the far
      // ones. Project any compressed knots out of the passing ball.
      const dx=cx-p.x,dz=cz-p.z;
      const clearance=(r+.006)**2-(rim+cy-p.y)**2;
      if(f>0&&clearance>dx*dx+dz*dz){
        const k=Math.sqrt(clearance/Math.max(1e-8,dx*dx+dz*dz));
        cx=p.x+k*dx;cz=p.z+k*dz;
      }
      cord.setXYZ(i/3,cx,cy,cz);
    }
    cord.needsUpdate=true;
    rope.computeVertexNormals();
  }
  const ball=new T.Group();ball.name="basket-ball";scene.add(ball);
  ball.rotation.set(-.25,.29,.46);
  // Deposit leather pebbles at constant physical pitch on each latitude.
  // The dark channels have a recessed shoulder in the height map rather
  // than using the colour itself for relief.
  const surface=document.createElement("canvas"),height=document.createElement("canvas");
  surface.width=height.width=768;surface.height=height.height=384;
  const b=surface.getContext("2d"),relief=height.getContext("2d");
  const ink=b.createImageData(768,384),emboss=relief.createImageData(768,384);
  for(let j=0;j<384;j++){
    const theta=(j+.5)*PI/384,latitude=cos(theta),extent=sin(theta);
    const row=(j+.5)/4.8,band=Math.floor(row),count=Math.max(1,Math.round(146*sin((band+.5)*PI/80)));
    const dy=row-band-.5;
    for(let i=0;i<768;i++){
      const u=(i+.5)/768,x=-extent*cos(u*2*PI);
      const seam=Math.min(Math.abs(latitude),Math.abs(x),Math.abs(Math.abs(latitude)-.308-.618*x*x));
      const dx=(count*u+.5*(band%2))%1-.5;
      const pebble=clamp(1-4.91*(dx*dx+dy*dy),0,1);
      const leather=clamp((seam-.022)*126,0,1),edge=clamp((seam-.028)*43,0,1);
      const value=(.81+.2*pebble+.086*rand())*(.83+.17*edge);
      const n=4*(i+j*768);
      ink.data[n]=value*(30+189*leather);
      ink.data[n+1]=value*(24+69*leather);
      ink.data[n+2]=value*(21+10*leather);
      ink.data[n+3]=emboss.data[n+3]=255;
      emboss.data[n]=emboss.data[n+1]=emboss.data[n+2]=edge*(134+117*pebble);
    }
  }
  b.putImageData(ink,0,0);relief.putImageData(emboss,0,0);
  const leather=new T.CanvasTexture(surface);leather.colorSpace=T.SRGBColorSpace;
  const grain=new T.CanvasTexture(height);
  leather.wrapS=grain.wrapS=T.RepeatWrapping;
  add(new T.SphereGeometry(r,48,32),mat(0xffffff,{map:leather,roughness:.49,bumpMap:grain,bumpScale:.0024}),0,0,0,ball);
  const shade=document.createElement("canvas");shade.width=shade.height=96;
  const shadeCtx=shade.getContext("2d"),fade=shadeCtx.createRadialGradient(48,48,0,48,48,48);
  fade.addColorStop(0,"#1b0c05");fade.addColorStop(.45,"#1b0c0578");fade.addColorStop(1,"#1b0c0500");
  shadeCtx.fillStyle=fade;shadeCtx.fillRect(0,0,96,96);
  const shadow=add(new T.PlaneGeometry(.41,.41),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}));
  shadow.rotation.x=-PI/2;
  const hint=new T.Group(),marker=new T.MeshBasicMaterial({color:0xffedaf,transparent:true,opacity:.86});
  marker.name="court-guide";scene.add(hint);
  const dots=Array.from({length:19},()=>add(new T.SphereGeometry(.018,8,6),marker,0,0,0,hint));
  // Put the reticle on the plane through the hoop. Its apparent radius
  // matches the aim tolerance, including on a short landscape screen.
  const cursor=new T.Group();
  for(const [inner,outer,color] of [[.84,1.06,0x092124],[.9,1,0xffe6a3],[0,.14,0xffffff]]){
    const mark=add(new T.RingGeometry(inner,outer,48),new T.MeshBasicMaterial({
      color,transparent:true,depthTest:false,depthWrite:false}),0,0,0,cursor);
    mark.renderOrder=10+cursor.children.length;
  }
  hint.add(cursor);
  const v=new V(),goal=new V(),p=ball.position,start=new V(),normal=new V();
  let active=false,id=null,shots=0,points=0,time=0,scored=false,screen=0;
  const omega=new V(),axis=new V(),tangent=new V();
  let dx=0,dy=0,radius=0;
  const tally=()=>points+" 分  ·  "+shots+" / 10 球";
  const ready=()=>hud(tally(),"點籃框投籃，或按住拖曳瞄準");
  function setup(){
    const x=[0,-1.2,1.2,0,-1.8,1.8,0,-.9,1.25,0][shots];
    start.set(x,1.87,4.65+(shots%4)*.39);p.copy(start);
    dx=0;dy=2;hint.visible=false;ready();frame();
  }
  function frame(){
    const h=canvas.clientHeight;
    camera.fov=h<460?63:camera.aspect<.92?59:54;camera.updateProjectionMatrix();
    // Reserve space for the top score strip and the instructions below
    // the ball. The camera follows each thrower along the shooting line.
    camera.position.set(start.x*1.39-.57,2.235,start.z+2.35);
    camera.lookAt(start.x*.31,2.62,1.3);camera.updateMatrixWorld();
    goal.copy(rimMesh.position).project(camera);
    radius=clamp(.031*h,16,37);
    screen=camera.aspect;
    if(hint.visible)preview();
  }
  function preview(){
    const accuracy=hypot(dx,dy);
    // Close taps get a little assistance, especially with a fingertip.
    // The same launch vector drives the preview and the actual free throw.
    const gain=.105*(accuracy<=1?.48:.48+(accuracy-1)*.48);
    const tx=clamp(dx*gain,-2.4,2.4),tz=clamp(dy*gain,-1.6,1.6);
    const duration=1.22+.066*(start.z-4.65);
    v.set((tx-start.x)/duration,(rim-start.y)/duration+.5*g*duration,(tz-start.z)/duration);
    for(const [i,dot] of dots.entries()){
      const t=duration*(i+1)/dots.length;
      dot.position.copy(start).addScaledVector(v,t);dot.position.y-=.5*g*t*t;
    }
    const unit=2*radius/canvas.clientHeight;
    cursor.position.set(goal.x+unit*dx/camera.aspect,goal.y-unit*dy,goal.z).unproject(camera);
    cursor.quaternion.copy(camera.quaternion);
    cursor.scale.setScalar(unit*camera.position.distanceTo(rimMesh.position)/camera.projectionMatrix.elements[5]);
    marker.color.setHex(accuracy<=1?0x8affc5:0xffdf96);
    hint.visible=true;
    hud(tally(),accuracy<=1?"已瞄準，放開投籃":"把準星移到籃框中心");
  }
  function aim(e){
    const rect=canvas.getBoundingClientRect();
    dx=(e.clientX-rect.left-(1+goal.x)*rect.width/2)/radius;
    dy=(e.clientY-rect.top-(1-goal.y)*rect.height/2)/radius;
    preview();
  }
  function launch(){
    id=null;hint.visible=false;active=true;shots++;time=0;scored=false;
    omega.set(-v.z,0,v.x).normalize().multiplyScalar(9.9+v.length()*.47);
    impact("throw",p.x,p.y,p.z,clamp(v.length()/10,0,1));
    hud(tally(),"投籃中");
  }
  listen(canvas,"pointerdown",e=>{
    if(e.button!==0||active||id!==null||shots>=10)return;
    id=e.pointerId;canvas.setPointerCapture(id);aim(e);
  });
  listen(canvas,"pointermove",e=>{if(id===e.pointerId)aim(e);});
  listen(canvas,"pointerup",e=>{
    if(id!==e.pointerId)return;
    aim(e);launch();
  });
  listen(canvas,"keydown",e=>{
    if(active||id!==null||shots>=10||e.altKey||e.ctrlKey||e.metaKey)return;
    switch(e.code){
      case "ArrowLeft":dx-=.25;break;
      case "ArrowRight":dx+=.25;break;
      case "ArrowUp":dy-=.25;break;
      case "ArrowDown":dy+=.25;break;
      case "Space":case "Enter":
        e.preventDefault();
        if(!e.repeat){if(hint.visible)launch();else preview();}
        return;
      default:return;
    }
    e.preventDefault();
    dx=clamp(dx,-4,4);dy=clamp(dy,-4,4);preview();
  });
  function cancel(e){
    if(id!==e.pointerId)return;
    id=null;dx=0;dy=2;hint.visible=false;ready();
  }
  listen(canvas,"pointercancel",cancel);listen(canvas,"lostpointercapture",cancel);
  // Coulomb-limited tangential impulse for a thin spherical shell (I=2mr²/3).
  // Backspin responds to the floor, the board and either side of the rim.
  function contact(surface,restitution,friction,depth){
    const speed=-v.dot(normal);
    if(depth>0)p.addScaledVector(normal,depth);
    if(speed<=0)return;
    tangent.crossVectors(omega,normal).multiplyScalar(-r).add(v).addScaledVector(normal,speed);
    const impulse=(1+restitution)*speed;
    const drag=Math.min(.4,friction*impulse/Math.max(1e-5,tangent.length()));
    v.addScaledVector(normal,impulse).addScaledVector(tangent,-drag);
    omega.addScaledVector(axis.crossVectors(normal,tangent),1.5*drag/r);
    if(speed>.22)impact(surface,p.x-r*normal.x,p.y-r*normal.y,p.z-r*normal.z,Math.min(1,speed/7.5));
  }
  function rebound(x,y,z,w,h,d,type,restitution){
    normal.set(p.x-clamp(p.x,x-w,x+w),p.y-clamp(p.y,y-h,y+h),p.z-clamp(p.z,z-d,z+d));
    const gap=normal.length();
    if(gap<r){
      normal.normalize();contact(type,restitution,.31,r-gap);
    }
  }
  function step(dt){
    const y=p.y;
    time+=dt;p.addScaledVector(v,dt);p.y-=.5*g*dt*dt;v.y-=dt*g;
    const spin=omega.length();
    if(spin>.0001)ball.rotateOnWorldAxis(axis.copy(omega).multiplyScalar(1/spin),spin*dt);
    if(!scored&&Math.abs(p.y-rim)<.15){
      const ang=Math.atan2(p.z,p.x);
      normal.set(p.x-hoop*cos(ang),p.y-rim,p.z-hoop*sin(ang));
      const d=normal.length();
      if(d<r+.0125){
        normal.normalize();contact("rim",.63,.28,r+.0125-d);
      }
    }
    if(!scored&&y>rim&&p.y<=rim&&hypot(p.x,p.z)<hoop-r){
      scored=true;points+=2;netAge=0;
      exitX=clamp(p.x+.029*v.x,-.12,.12);exitZ=clamp(p.z+.029*v.z,-.12,.12);
      impact("swish",p.x,rim,p.z,clamp(-v.y/5,.1,1));
      v.x*=.18;v.z*=.18;v.y*=.84;
      hud(tally(),"好球！ ＋2");
    }
    // Pad, backboard and far wall have different hardness. The nearest
    // point on the box provides a curved contact normal around each edge.
    if(p.z<-.2&&p.z>-.58)rebound(0,3.434,-.409,.955,.592,.043,"board",.69);
    if(p.z< -1.59){
      rebound(0,1.105,-2.05,.24,1.105,.28,"dribble",.24);
      rebound(0,2.015,-2.847,7.84,2.015,.09,"dribble",.34);
    }
    if(Math.abs(p.x)>5.10)rebound(Math.sign(p.x)*5.6,.215,4,.34,.215,6.5,"dribble",.38);
    if(p.y<=r&&v.y<0){
      normal.set(0,1,0);contact("dribble",.754,.42,r-p.y);
      if(!scored)hud(tally(),"沒投進，再試一次");
    }
    if(time>2.18){
      active=false;
      if(shots===10){hud(tally(),"投進 "+points/2+" 球",true);ball.visible=false;shadow.visible=false;}
      else setup();
    }
  }
  hint.visible=false;setup();
  return dt=>{
    if(screen!==camera.aspect)frame();
    let netDt=dt;
    while(dt>0&&active){
      const t=Math.min(dt,1/180);
      const wasScored=scored;
      step(t);
      if(!wasScored&&scored)netDt=dt;
      dt-=t;
    }
    settleNet(netDt);
    shadow.position.set(p.x,.002,p.z);
    const gap=Math.max(0,p.y-r);
    shadow.scale.setScalar(1+gap*.69);
    shadow.material.opacity=.61/(1+gap*7.4);
    return active||netAge<1.2;
  };
}
