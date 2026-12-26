// Singles practice. X runs along the baseline. Y=0 is the playing surface
// (the floor, or the top of the table), and the player faces -Z.
export function racketGame(T,kind,scene,camera,canvas,hud,listen){
  const {PI,sin,cos,abs,min,max,hypot,exp,atan2,tan}=Math;
  const {clamp}=T.MathUtils,table=kind==="table",shuttle=kind==="badminton";
  const W=table?.7625:shuttle?2.59:3.05,L=table?1.37:6.705;
  const net=table?.1525:shuttle?1.55:.91,R=table?.028:shuttle?.063:.087;
  const hand=table?.242:shuttle?1.54:.95,baseline=L*(table?1.04:shuttle?.83:.89);
  const floor=table?-.76:-.012,line=table?.02:.047,reach=W*(shuttle?.238:table?.244:.216);
  const unit=table?.286:1,V=T.Vector3;
  const mat=(color,roughness=.62,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map});
  const light=color=>new T.MeshBasicMaterial({color});
  function texture(w,h,paint){
    const c=document.createElement("canvas");c.width=w;c.height=h;paint(c.getContext("2d"),w,h);
    const m=new T.CanvasTexture(c);m.colorSpace=T.SRGBColorSpace;m.anisotropy=4;return m;
  }
  function mesh(g,m,x,y,z,parent=scene){
    const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
  }
  const blocks=new Map(),cube=new T.BoxGeometry();
  function box(m,x,y,z,w,h,d){
    if(!blocks.has(m))blocks.set(m,[]);
    blocks.get(m).push(new T.Matrix4().makeScale(w,h,d).setPosition(x,y,z));
  }
  function disk(m,x,y,z,a,b,h,parent=scene,n=24){
    return mesh(new T.CylinderGeometry(a,b,h,n),m,x,y,z,parent);
  }
  function shadow(size){
    const m=mesh(new T.PlaneGeometry(size,size),shadowMaterial,0,.004,0);
    m.rotation.x=-PI/2;return m;
  }
  const shade=texture(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,"#000a");g.addColorStop(.38,"#0006");g.addColorStop(1,"#0000");
    c.fillStyle=g;c.fillRect(0,0,64,64);
  });
  const shadowMaterial=new T.MeshBasicMaterial({map:shade,transparent:true,opacity:.34,depthWrite:false});
  // Stitched vinyl panels, stretched over foam bolsters. Fine grain is
  // milled into the fabric rather than being repeated in screen space.
  let seed=375;
  const random=()=>(seed=Math.imul(seed,16807)>>>0)/4294967296;
  const bolster=texture(128,192,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,w,0);
    for(const [x,color] of [[0,"#5d6969"],[.031,"#fffafa"],[.17,"#e9e6e3"],[.94,"#d0d5d8"],[1,"#778185"]])g.addColorStop(x,color);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle="#05203820";
    for(let i=0;i<15800;i++)c.fillRect(w*random(),h*random(),1,.8);
    c.strokeStyle="#fff8e3bb";c.setLineDash([2,2]);c.strokeRect(3,3,w-6,h-6);
  });
  const dark=mat(0x1e252a),navy=mat(0x213337),metal=mat(0x738284,.4,.33),white=mat(0xfffae1);
  const padding=mat(table?0x355477:shuttle?0x285552:0x315465,.8,0,bolster);
  const hardware=mat(0x3a4749,.45,.3);
  const leather=mat(0x436163,.5,0,bolster);
  const ash=mat(0x9f7454);
  hardware.name=leather.name=ash.name="court-solid";
  const accent=mat(table?0xf15547:shuttle?0x66c4bf:0xffc269),strip=light(0xffedc7),wood=mat(0x9e7150);
  const surface=texture(384,768,(c,w,h)=>{
    const g=c.createRadialGradient(w*.46,h*.44,16,w*.5,h*.5,h*.59);
    g.addColorStop(0,"#ffffff");g.addColorStop(1,"#b9c4c5");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    for(let i=0;i<23500;i++){
      c.fillStyle=i%2?"#12222611":"#faf2d918";c.fillRect(i*123.61%w,h*(.5+.5*sin(i*75.31)),1,1);
    }
  });
  const base=mat(table?0x39495e:shuttle?0x176855:0x217773,.68,0,surface),lines=mat(0xfffaed),wall=mat(0x6c7983);
  scene.background=new T.Color(0x222e3a);
  const sun=new T.DirectionalLight(0xfff4e1,2.15);sun.position.set(-4,9,3);
  scene.add(sun,new T.HemisphereLight(0xe1f5ff,0xc7af9e,1.55));

  // Laminated floor, acoustic slats, roof trusses and a painted relief
  // behind the far end. The table sits in a tighter, padded enclosure.
  const grain=texture(512,512,(c,w,h)=>{
    c.fillStyle=table?"#833d40":shuttle?"#ac774d":"#9e6742";c.fillRect(0,0,w,h);
    for(let i=0;i<24;i++){
      const x=i*w/24;
      for(let j=-i*43%263;j<h;j+=263){
        c.fillStyle="rgba(255,229,186,"+(.057+.12*(.5+.5*cos(i*13+j)))+")";
        c.fillRect(x+.6,j+.8,w/24-.9,262);
        for(let k=0;k<13;k++){
          c.fillStyle="#5d301c11";c.fillRect(x+1+1.52*k,j+21*cos(k*.5),.6,128+103*sin(i+k));
        }
      }
    }
  });
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(6,6);

  wood.map=texture(128,512,(c,w,h)=>{
    c.fillStyle="#efd6c6";c.fillRect(0,0,w,h);
    for(let k=0;k<1150;k++){
      c.fillStyle=k%2?"#ffffff50":"#51341322";c.fillRect(w*random(),(h+180)*random()-180,.8,180*random());
    }
  });
  const boards=mat(0xffffff,.335,0,grain),span=8*unit,depth=L+3.9*unit,top=9.3*unit;
  box(boards,0,floor-.066,0,span*2.6,.132,depth*2.2);
  box(wall,0,top*.5,-depth,2*span,top-2*floor,.14*unit);
  box(dark,0,top,0,2*span,.14*unit,2*depth);
  const mural=texture(1024,320,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    g.addColorStop(0,"#172938");g.addColorStop(1,table?"#924855":shuttle?"#368275":"#4d7990");
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.fillStyle="#ffd698";c.beginPath();c.arc(w*.73,h*.35,h*.17,0,2*PI);c.fill();
    for(let i=0;i<4;i++){
      c.beginPath();c.moveTo(0,h);
      for(let x=0;x<=w;x+=4){
        const y=h*(.4+.15*i+.084*cos(.016*x+.35*i)+.061*sin(.024*x+i)+.02*sin(x*.08+2*i));
        c.lineTo(x,y);
      }
      c.lineTo(w,h);c.fillStyle=["#406366","#2e5158","#23434b","#172e39"][i];c.fill();
    }
  });
  mesh(new T.PlaneGeometry(12*unit,3.75*unit),mat(0xfffbf5,.75,0,mural),0,3.44*unit,-depth+.085*unit);
  for(const side of [-1,1]){
    box(navy,side*span,top*.5,0,.15*unit,top-2*floor,2*depth);
    const baseHeight=1.42*unit-floor;
    for(let i=0;i<19;i++){
      const dz=depth*2/19;
      box(padding,side*(span-.172*unit),floor+baseHeight/2,-depth+dz*(i+.5),.163*unit,baseHeight,dz-.011*unit);
    }
    box(dark,side*(span-.25*unit),floor+.043*unit,0,.09*unit,.086*unit,2*depth);
    box(wood,side*(span-.15*unit),1.462*unit,0,.211*unit,.086*unit,2*depth);
    for(let i=0;i<31;i++)box(wood,side*(span-.12*unit),4.33*unit,-depth+i*depth/15,.15*unit,5.59*unit,.24*unit);
    for(let i=0;i<11;i++)box(wood,side*(6.1+.17*i)*unit,3.7*unit,-depth+.1*unit,.11*unit,5.8*unit,.13*unit);
    box(strip,side*(span-.196*unit),1.526*unit,0,.04*unit,.022*unit,2*depth);
    for(let i=0;i<7;i++){
      const z=(i-3)*2.86*unit;
      if(side===1)box(dark,0,top-.32*unit,z,2*span,.44*unit,.21*unit);
      box(strip,side*3.62*unit,top-.59*unit,z,4.23*unit,.08*unit,.17*unit);
    }
  }
  for(let i=-7;i<=7;i++)box(padding,i*1.038*unit,(floor+1.44*unit)/2,-depth+.21*unit,
    1.015*unit,1.44*unit-floor,.23*unit);
  box(strip,0,1.455*unit,-depth+.33*unit,15.56*unit,.029*unit,.04*unit);

  box(dark,0,floor+.043*unit,-depth+.306*unit,2*span,.086*unit,.09*unit);
  // Leave the marked run-off clear. Place the seats, drinks and towels
  // against the side wall beyond the sidelines, including in doubles play.
  const cloth=mat(0xe4d7bc,.88,0,bolster);
  for(const side of [-1,1]){
    const x=side*(span-(table?.41:.86)),z=table?-1.44:-4.6;
    const length=table?1.19:3.18,d=table?.34:.46;
    for(const sign of [-1,1]){
      box(hardware,x,floor+.201,z+sign*length*.366,d*.84,.405,.06);
      box(hardware,x,floor+.014,z+sign*length*.366,d*.98,.028,.107);
      box(ash,x+sign*d*.25,floor+.429,z,.474*d,.057,length);
    }
    box(hardware,x,floor+.31,z,.06,.086,length*.79);
    if(side===-1){
      box(cloth,x,floor+.47,z-.19,d+.035,.028,.255);
      box(cloth,x-side*(d*.5+.009),floor+.393,z-.19,.023,.173,.255);
    }
    disk(metal,x,floor+.568,z-side*.24,.038,.041,.22);
    disk(dark,x,floor+.688,z-side*.24,.03,.032,.021);
    const contact=shadow(1);
    contact.position.set(x,floor+.003,z);contact.scale.set(1.5*d,length*1.23,1);
  }
  if(!table){
    // Courtside umpire stand with two ladder rails, individual
    // rungs, armrests and a removable padded seat.
    const x=-4.56,z=0;
    for(const s of [-1,1]){
      for(const end of [-1,1]){
        box(hardware,x+s*.32,floor+.765,end*.33,.052,1.53,.052);
        box(dark,x+s*.32,floor+.047,end*.33,.076,.094,.076);
      }
      box(hardware,x+s*.32,floor+.174,z,.048,.048,.65);
      box(hardware,x+s*.32,floor+1.48,z,.06,.085,.71);
      box(hardware,x-.22,floor+1.76,s*.262,.042,.56,.042);
      box(hardware,x,floor+1.805,s*.262,.47,.039,.039);
      box(hardware,x+.21,floor+1.668,s*.262,.038,.26,.038);
    }
    for(let i=1;i<=5;i++)box(ash,x,floor+.254*i,z+.33,.58,.042,.107);
    box(leather,x,floor+1.58,z,.541,.113,.55);
    box(leather,x-.243,floor+1.859,z,.082,.488,.56);
    const contact=shadow(1.35);contact.position.set(x,floor+.003,0);
  }
  const floorShade=shadow(1);
  floorShade.position.y=floor+.001;floorShade.scale.set(3.26*W,2.74*L,1);
  if(table){
    box(base,0,-.042,0,2*W,.078,2*L);
    box(mat(0x1b65a7,.52,0,surface),0,-.008,0,2*W,.015,2*L);
    for(const s of [-1,1]){
      box(white,0,-.025,L*s,2*W,.012,.003);
      box(metal,s*.59,-.51,0,.034,.034,2.15);
      for(const e of [-1,1]){
        box(hardware,s*.59,-.405,e*1.07,.049,.71,.048);
        disk(dark,s*.59,-.744,e*1.07,.046,.046,.032);
        box(hardware,s*.74,-.074,e*.315,.022,.067,.432);
        box(accent,s*.59,-.64,e*1.07,.051,.035,.05);
      }
    }
    box(lines,0,.0005,0,.005,.001,2*L);
  }else{
    box(base,0,-.008,0,W*2+.97,.015,L*2+1.52);
    const zone=shuttle?1.98:2.135;
    if(!shuttle)box(mat(0x215b91),0,0,0,2*W,.001,2*zone);
    for(const s of [-1,1]){
      box(lines,0,.002,s*zone,W*2,.002,line);
      box(lines,0,.002,s*(zone+L)*.5,line,.002,L-zone);
      if(shuttle){
        box(lines,s*(W+.42),.002,0,line,.002,2*L);
        box(lines,0,.002,s*(L-.76),2*W+.84,.002,line);
      }
    }
  }
  const post=W+(shuttle?.43:table?.092:.22);
  for(const s of [-1,1]){
    box(lines,s*(W-line/2),.002,0,line,.002,2*L);
    box(lines,0,.002,s*(L-line/2),2*W+(shuttle?.88:0),.002,line);
    disk(dark,s*post,net*.5,0,.026*unit,.044*unit,net*1.055);
    disk(accent,s*post,net*1.035,0,.03*unit,.03*unit,.057*unit);
    box(metal,s*(post+W)*.5,-.012,0,post-W+.096*unit,.062*unit,.12*unit);
  }
  const netBottom=shuttle?.78:.014*unit;
  if(!table){
    for(const side of [-1,1]){
      const x=side*post;
      box(hardware,x+side*.168,.053,0,.435,.104,.286);
      box(dark,x+side*.168,.118,0,.388,.029,.247);
      box(metal,x+side*.168,.153,0,.104,.046,.097);
      disk(hardware,x,net*.214,0,.067,.072,.446*net);
      const foot=shadow(.79);foot.position.set(x+side*.154,.005,0);
    }
  }
  const grid=texture(64,64,c=>{c.fillStyle="#061624";c.fillRect(0,0,64,6);c.fillRect(0,0,6,64);});
  grid.wrapS=grid.wrapT=T.RepeatWrapping;grid.repeat.set(80,80*(net-netBottom)/(2*post));
  const netMat=new T.MeshBasicMaterial({map:grid,transparent:true,opacity:.79,side:T.DoubleSide,depthWrite:false});
  // The centre is the collision height used below. Raise the bindings at
  // the posts, keeping the net clear of the table and the floor.
  const sag=table?.002:shuttle?.022:.042;
  function lace(g,bottom){
    const p=g.attributes.position;
    for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)+sag*(p.getX(i)/post)**2*(bottom?Number(p.getY(i)>0):1));
    g.computeVertexNormals();
    return g;
  }
  mesh(lace(new T.PlaneGeometry(2*post,net-netBottom,32),true),netMat,0,(net+netBottom)*.5,0);
  const tape=mat(0xfff7e2);
  tape.name="court-solid";
  mesh(lace(new T.BoxGeometry(2*post,.038*unit,.022*unit,32),false),tape,0,net,0);
  box(dark,0,netBottom,0,2*post,.013*unit,.011*unit);
  for(const [m,matrices] of blocks){
    const instances=new T.InstancedMesh(cube,m,matrices.length);
    matrices.forEach((q,i)=>instances.setMatrixAt(i,q));scene.add(instances);
  }

  function paddle(own){
    const group=new T.Group(),face=mat(own?0xdf493d:0x276bb7,.42);
    const radius=table?.095:shuttle?.206:.227;
    const grip=radius*(shuttle?2.62:2.04);
    disk(wood,0,-grip*.68,0,.136*radius,.173*radius,.64*grip,group);
    disk(dark,0,-grip*.91,0,.163*radius,.176*radius,.56*grip,group);
    for(let j=0;j<6;j++)disk(metal,0,(-1.145+j*.087)*grip,0,(.181-.002*j)*radius,
      (.181-.002*j)*radius,.016*grip,group,12);
    disk(accent,0,-grip*1.19,0,.19*radius,.19*radius,.067*grip,group);
    if(shuttle){
      const strings=texture(256,256,c=>{
        c.fillStyle="#f9efe0";
        for(let i=0;i<256;i+=18){c.fillRect(i,0,3,256);c.fillRect(0,i,256,3);}
      });
      const lace=new T.MeshBasicMaterial({map:strings,transparent:true,side:T.DoubleSide,depthWrite:false});
      const head=mesh(new T.CircleGeometry(radius,40),lace,0,0,0,group);
      head.scale.y=1.29;
      disk(metal,0,-1.68*radius,0,.054*radius,.066*radius,1.07*radius,group);
    }else{
      const pad=disk(face,0,0,0,radius,radius,.17*radius,group,40);
      pad.rotation.x=PI/2;pad.scale.z=table?1.1:1.26;
      if(!table){
        const stripe=mesh(new T.BoxGeometry(radius*1.46,.115*radius,.184*radius),accent,0,.58*radius,0,group);
        stripe.rotation.z=-.19;
      }
    }
    const rim=mesh(new T.TorusGeometry(radius,.059*radius,8,44),shuttle?face:dark,0,0,0,group);
    rim.scale.y=shuttle?1.29:table?1.1:1.26;
    scene.add(group);
    group.name=own?"player-racket":"opponent-racket";
    return {group,shadow:shadow(radius*2.91),x:0,want:0,velocity:0,swing:0,stretch:0,side:own?1:-1};
  }
  const player=paddle(true),cpu=paddle(false),ball=new T.Group();
  ball.name="rally-ball";scene.add(ball);
  const ballShade=shadow(R*4.9);
  // Keep the cue in the plane of the strings so it always lines up with
  // the player's input, including the paddle hanging over the table edge.
  const strikeZ=baseline+R*1.13,marker=new T.Group();
  marker.name="return-target";marker.visible=false;
  scene.add(marker);
  const ring=light(0xffdb72);
  mesh(new T.RingGeometry(reach*.82,reach,56),ring,0,0,0,marker);
  mesh(new T.RingGeometry(reach*.78,reach*1.05,56),light(0x1c3030),0,0,-.003*unit,marker);
  const pulse=mesh(new T.RingGeometry(reach*1.03,reach*1.092,56),ring,0,0,0,marker);
  const cue=mesh(new T.CircleGeometry(.044*W,24),ring,0,0,0,marker);
  marker.position.set(0,hand,strikeZ-.07*unit);
  marker.scale.setScalar(table?.78:.68);
  if(shuttle){
    mesh(new T.SphereGeometry(.064,20,14),white,0,.107,0,ball);
    disk(dark,0,.064,0,.061,.061,.027,ball);
    const quill=new T.ConeGeometry(.033,.212,5),feather=light(0xfffaee);
    for(let i=0;i<13;i++){
      const a=i*PI*2/13,plume=mesh(quill,feather,.092*cos(a),-.041,.092*sin(a),ball);
      plume.quaternion.setFromUnitVectors(new V(0,1,0),new V(-.37*cos(a),1,-.37*sin(a)).normalize());
    }
    disk(white,0,-.047,0,.091,.096,.012,ball);
  }else{
    mesh(new T.SphereGeometry(R,26,16),mat(table?0xffa33b:0xe6fa28,.34),0,0,0,ball);
    if(!table){
      const spot=new T.CircleGeometry(.011,10),up=new V(0,0,1);
      for(let j=0;j<28;j++){
        const y=1-(2*j+1)/28,s=Math.sqrt(1-y*y),v=new V(s*cos(j*2.4),y,s*sin(j*2.4));
        mesh(spot,dark,R*v.x,R*v.y,R*v.z,ball).quaternion.setFromUnitVectors(up,v);
      }
    }
  }

  // Keep a short tapered trace behind the ball. It stays in court space
  // so that the table, strings and net can occlude it normally.
  const traceGeo=new T.BufferGeometry(),tracePositions=new T.BufferAttribute(new Float32Array(30),3);
  const traceColors=[],traceIndices=[],trail=Array.from({length:5},()=>new V());
  const cross=new V(),lineOfSight=new V();
  for(let i=0;i<trail.length;i++){
    const alpha=.46*(1-i/4)**1.6;
    for(let j=0;j<2;j++)traceColors.push(1,table?.52:.96,shuttle?.91:.23,alpha);
    if(i){const k=i*2;traceIndices.push(k-2,k-1,k,k,k-1,k+1);}
  }
  traceGeo.setAttribute("position",tracePositions);
  traceGeo.setAttribute("color",new T.Float32BufferAttribute(traceColors,4));
  traceGeo.setIndex(traceIndices);
  const trace=mesh(traceGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,transparent:true,
    depthWrite:false}),0,0,0);
  trace.frustumCulled=false;trace.material.forceSinglePass=true;
  function traceBall(dt){
    trace.visible=Boolean(shot);
    if(!shot)return;
    trail[0].copy(ball.position);
    lineOfSight.subVectors(camera.position,ball.position);
    for(let i=1;i<trail.length;i++){
      const point=trail[i],prev=trail[i-1];
      point.lerp(prev,dt/(.025+dt));
      cross.subVectors(point,prev).cross(lineOfSight).setLength(R*(1-i/5));
      if(i===1){
        tracePositions.setXYZ(0,prev.x+cross.x,prev.y+cross.y,prev.z+cross.z);
        tracePositions.setXYZ(1,prev.x-cross.x,prev.y-cross.y,prev.z-cross.z);
      }
      tracePositions.setXYZ(i*2,point.x+cross.x,point.y+cross.y,point.z+cross.z);
      tracePositions.setXYZ(i*2+1,point.x-cross.x,point.y-cross.y,point.z-cross.z);
    }
    tracePositions.needsUpdate=true;
  }
  const axisY=new V(0,1,0);
  let width=0,height=0,extent=.7;
  function frameCourt(){
    if(width===canvas.clientWidth&&height===canvas.clientHeight)return;
    width=canvas.clientWidth;height=canvas.clientHeight;
    const aspect=max(.18,width/max(1,height)),portrait=clamp((1.13-aspect)*1.5,0,1);
    // In portrait, look down the length of the court from higher up. Fit
    // both ends of play, including a high clear, the grip and the target.
    const y=W*((shuttle?2.31:1.92)+portrait*1.24),eye=L+W*(1.51+portrait*1.24);
    const bottom=max(atan2(y,eye-L-.06*unit),
      atan2(y-hand+.71*unit,eye-strikeZ-.19*unit));
    const top=min(atan2(y-hand-.58*unit,eye+baseline),
      atan2(y-(shuttle?4.43:table?.43:2.33),eye-.33*baseline));
    const pitch=(bottom+top)/2;
    const margin=clamp(1-143/max(1,height),.5,.86);
    const vertical=tan(bottom-pitch)/margin;
    const depth=(eye-strikeZ)*cos(pitch)+(y-hand)*sin(pitch);
    const horizontal=(W+reach*1.06)/(aspect*depth);
    camera.aspect=aspect;
    camera.fov=360/PI*Math.atan(max(vertical,horizontal));
    camera.position.set(0,y,eye);
    camera.lookAt(0,y-sin(pitch),eye-cos(pitch));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    marker.quaternion.copy(camera.quaternion);
    const compact=1-T.MathUtils.smoothstep(min(width,height),325,660);
    ball.scale.setScalar(1+compact*(shuttle?.28:.45));
    player.group.scale.setScalar(1+compact*.14);
    cpu.group.scale.copy(player.group.scale);
    extent=abs(new V(W,hand,strikeZ).project(camera).x);
  }

  const touch=matchMedia("(pointer: coarse)").matches;
  const ready=touch?"點一下發球，左右滑動接球，先得 5 分":"點擊或空白鍵發球，滑鼠或 ← → 移動，先得 5 分";
  const points=[0,0],keys=new Set(),direction=new V();
  const score=()=>`你 ${points[0]}　對手 ${points[1]}　·　${rally} 拍`;
  let rally=0,shot=null,cooldown=0,finished=false,preparing=0,queued=false;
  const say=(text,done=false)=>hud(score(),text,done);
  const duration=shuttle?1.54:table?1.19:1.39;
  const swingTime=.32;
  const gap=(p,goal)=>abs(goal-p.x);
  function launch(hitter){
    const serve=!shot,from=serve?hitter.x:shot.to;
    const offset=(from-hitter.x)/reach,own=hitter===player;
    const power=own&&Boolean(shot?.power);
    let to;
    if(own){
      // Move the racket across the ball, or use one side of the strings
      // to find an angle. Timing a press near impact adds pace and width.
      const aim=(serve?-.64:-.83)*from/W+.58*offset+.106*hitter.velocity/W;
      to=W*clamp(power?aim*1.22+(aim<0?-.23:.23):aim,-.92,.92);
      cpu.want=cpu.x;
    }else{
      // Start with an easy retrieval. Later returns vary between a
      // change of direction and a second shot to the same corner.
      const last=player.x<0?-1:1;
      const side=rally<3?(Math.random()<.5?-1:1):last*(Math.random()<.7?-1:1);
      to=side*W*(.34+Math.random()*.19+min(.29,rally*.036));
    }
    hitter.stretch=from-hitter.x;
    hitter.swing=1;
    for(const point of trail)point.set(from,hand,hitter.side*baseline);
    const pace=1-min(.22,.024*rally);
    // The opponent has to physically reach the contact point. Fatigue and
    // reaction time create openings without random misses on easy shots.
    const delay=.17+.082*Math.random()+min(.13,.011*rally)+(power?.081:0);
    const speed=max(.45,1.41-.10*rally)*1.23/duration;
    shot={sign:-hitter.side,from,to,serve,power:false,time:0,delay,speed,
      duration:duration*pace*(power?.78:1),
      loft:shuttle?(power?1.58:serve?2.27:2.61):table?(power?.136:.171):(power?.88:1.04)};
    rally++;
    marker.visible=!own;
    marker.position.x=to;
    if(!own){
      cue.visible=true;ring.color.setHex(0xffd14c);
      pulse.scale.setScalar(1.38);
    }
    if(own)say(power?"強擊！準備接下一球":"移動紅拍對準金圈，變綠自動回擊");
    else say(touch?"對準金圈，球到時點一下強擊":"對準金圈，球到時點擊或按空白鍵強擊");
  }
  function miss(){
    const won=shot.sign<0;
    points[won?0:1]++;finished=max(...points)>=5;
    shot=null;cooldown=.78;marker.visible=false;
    const message=won?"你得分":"對手得分";
    say(finished?(won?"你贏了！":"對手獲勝"):`${message}，點一下再發球`,finished);
  }
  function arc(t,a,b,h){
    return a+(b-a)*t+4*t*(1-t)*h;
  }
  function trajectory(s,u){
    // A modest drag term brings the shuttle down onto the strings.
    // A table serve bounces once on each half. Other balls bounce once.
    const drag=.84,decay=exp(-drag*u),normal=1-exp(-drag);
    const f=shuttle?(1-decay)/normal:u;
    const p=ball.position;
    p.x=s.from+(s.to-s.from)*f;p.z=s.sign*baseline*(2*f-1);
    if(shuttle){
      p.y=arc(u,hand,hand,s.loft);
      direction.set(s.to-s.from,4*s.loft*(1-2*u)*normal/(drag*decay),s.sign*2*baseline).normalize();
      ball.quaternion.setFromUnitVectors(axisY,direction);
    }else{
      const contact=R*ball.scale.x;
      if(table&&s.serve){
        if(u<.18)p.y=arc(u/.18,hand,contact,.011);
        else if(u<.79)p.y=arc((u-.18)/.61,contact,contact,.263);
        else p.y=arc((u-.79)/.21,contact,hand,.034);
      }else{
        const bounce=table?.783:.759;
        p.y=u<bounce?arc(u/bounce,hand,contact,s.loft):arc((u-bounce)/(1-bounce),contact,hand,table?.035:.168);
      }
      ball.rotation.x=2*baseline*s.sign*f/R;
    }
    if(s.sign>0){
      const aligned=gap(player,s.to)<=reach;
      pulse.scale.setScalar(1+.38*(1-u));
      cue.visible=!aligned;
      ring.color.setHex(!aligned?0xffd14c:s.power?0x9df5ff:0x69ffad);
    }
  }
  function move(p,dt){
    const limit=dt*W*(p===player?3.66:shot?.sign<0?shot.speed:1.02);
    const dx=clamp(p.want-p.x,-limit,limit);
    p.velocity+=(dx/max(dt,.001)-p.velocity)*(1-exp(-dt*18));
    p.x+=dx;p.swing=max(0,p.swing-dt/swingTime);
  }
  function display(p){
    const sweep=sin(p.swing*PI),side=p.side;
    const returning=shot?.sign===side;
    const ready=returning ? T.MathUtils.smoothstep(shot.time/shot.duration,.84,1) : 0;
    // Show the short wrist extension that closes the gap at the edge of
    // the playable area, leaving the racket centred over its control point.
    const stretch=returning?(shot.to-p.x)*ready*(1-T.MathUtils.smoothstep(gap(p,shot.to),reach,1.28*reach)):p.stretch*p.swing;
    const x=p.x+stretch;
    p.group.position.set(x,hand+.27*unit*sweep,(strikeZ-.37*unit*sweep)*side);
    p.group.rotation.set(.18*side-.75*sweep*side,-.21*p.x/W,-side*(.41-.82*sweep)+.077*p.velocity/W);
    p.shadow.position.set(x,.005,side*min(baseline,L-.16*unit));
  }
  function prepare(){
    queued=false;preparing=.19;
    rally=0;say("發球中，先得 5 分獲勝");
  }
  function update(dt){
    frameCourt();
    if(finished)return;
    dt=clamp(dt,0,.085);
    if(keys.size){
      const right=keys.has("ArrowRight")||keys.has("KeyD"),left=keys.has("ArrowLeft")||keys.has("KeyA");
      player.want=clamp(player.want+dt*2.48*W*(Number(right)-Number(left)),-W,W);
    }
    if(shot?.sign<0&&shot.time>shot.delay)cpu.want=shot.to;
    else if(!shot||shot.sign>0)cpu.want=0;
    move(player,dt);move(cpu,dt);
    if(shot){
      shot.time+=dt;
      const u=min(1,shot.time/shot.duration);
      trajectory(shot,u);
      if(u===1){
        const receiver=shot.sign>0?player:cpu;
        if(gap(receiver,shot.to)>reach)miss();
        else launch(receiver);
      }
    }else if(cooldown>0){
      cooldown=max(0,cooldown-dt);
      ball.position.y=max(R*ball.scale.x,ball.position.y-dt*(1.1-cooldown)*unit*9);
      if(!cooldown){
        if(queued)prepare();
        else{rally=0;say(ready);}
      }
    }else{
      if(preparing>0){
        preparing=max(0,preparing-dt);
        if(!preparing)launch(player);
      }
      const toss=shot?0:preparing?preparing/.19:1;
      ball.position.set(player.x,hand+unit*(.28*toss+.09*sin(toss*PI)),baseline-.235*unit*toss);
      if(shuttle)ball.quaternion.identity();
    }
    display(player);display(cpu);
    traceBall(dt);
    ballShade.position.set(ball.position.x,.006,clamp(ball.position.z,-L+.1*unit,L-.1*unit));
    ballShade.scale.setScalar(.8+.24*ball.position.y/unit);
  }
  function steer(e){
    const b=canvas.getBoundingClientRect();
    if(!b.width||finished)return;
    player.want=W*clamp((2*(e.clientX-b.left)/b.width-1)/max(.01,extent),-1,1);
  }
  function action(){
    if(finished||preparing)return;
    if(!shot){
      if(!cooldown)prepare();
      else if(!queued){queued=true;say("準備下一球");}
    }else if(shot.sign>0&&!shot.power){
      if(shot.duration-shot.time<=.47){
        shot.power=true;say("已蓄力，保持對準");
      }else say("再等一下，球靠近紅拍時強擊");
    }
  }
  listen(canvas,"pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.focus({preventScroll:true});
    canvas.setPointerCapture(e.pointerId);steer(e);action();
  });
  listen(canvas,"pointermove",e=>{if(e.isPrimary)steer(e);});
  listen(window,"keydown",e=>{
    if(e.target?.matches("button,select,input,textarea")||e.ctrlKey||e.metaKey||e.altKey)return;
    if(["ArrowRight","ArrowLeft","KeyA","KeyD"].includes(e.code)){
      e.preventDefault();
      if(!keys.has(e.code)){
        const sign=e.code==="ArrowRight"||e.code==="KeyD"?1:-1;
        player.want=clamp(player.want+sign*.069*W,-W,W);
        keys.add(e.code);
      }
    }
    if((e.code==="Space"||e.code==="Enter")&&!e.repeat){e.preventDefault();action();}
  });
  listen(window,"keyup",e=>keys.delete(e.code));
  listen(window,"blur",()=>keys.clear());
  say(ready);update(0);
  return update;
}
