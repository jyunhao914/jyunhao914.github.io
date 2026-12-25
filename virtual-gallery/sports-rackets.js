// Singles practice. X runs along the baseline. Y=0 is the playing surface
// (the floor, or the top of the table), and the player faces -Z.
export function racketGame(T,kind,scene,camera,canvas,hud,listen){
  const {PI,sin,cos,abs,min,max,hypot,exp,atan2,tan}=Math;
  const {clamp}=T.MathUtils,table=kind==="table",shuttle=kind==="badminton";
  const W=table?.7625:shuttle?2.59:3.05,L=table?1.37:6.705;
  const net=table?.1525:shuttle?1.55:.91,R=table?.028:shuttle?.063:.087;
  const hand=table?.242:shuttle?1.54:.95,baseline=L*(table?1.04:shuttle?.83:.89);
  const floor=table?-.76:-.012,line=table?.02:.047,reach=W*(shuttle?.246:.216);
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
  const shadowMaterial=new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false});
  const dark=mat(0x192333),navy=mat(0x193d57),metal=mat(0x495260,.4,.49),white=mat(0xfffae1);
  const accent=mat(table?0xf15547:shuttle?0x66c4bf:0xffc269),strip=light(0xffedc7),wood=mat(0x965432);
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
  const boards=mat(0xffffff,.46,0,grain),span=8*unit,depth=L+3.9*unit,top=9.3*unit;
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
  mesh(new T.PlaneGeometry(12*unit,3.75*unit),new T.MeshBasicMaterial({map:mural}),0,3.44*unit,-depth+.085*unit);
  for(const side of [-1,1]){
    box(navy,side*span,top*.5,0,.15*unit,top-2*floor,2*depth);
    for(let i=0;i<31;i++)box(wood,side*(span-.12*unit),4.12*unit,-depth+i*depth/15,.15*unit,5.86*unit,.14*unit);
    for(let i=0;i<11;i++)box(wood,side*(6.1+.17*i)*unit,3.7*unit,-depth+.1*unit,.11*unit,5.8*unit,.13*unit);
    box(strip,side*(span-.19*unit),1.52*unit,0,.04*unit,.034*unit,2*depth);
    for(let i=0;i<7;i++){
      const z=(i-3)*2.86*unit;
      if(side===1)box(dark,0,top-.32*unit,z,2*span,.44*unit,.21*unit);
      box(strip,side*3.62*unit,top-.59*unit,z,4.23*unit,.08*unit,.17*unit);
    }
  }
  for(let i=-7;i<=7;i++)box(navy,i*1.038*unit,(floor+1.44*unit)/2,-depth+.21*unit,
    1.015*unit,1.44*unit-floor,.23*unit);
  box(strip,0,1.455*unit,-depth+.33*unit,15.56*unit,.029*unit,.04*unit);

  const floorShade=shadow(1);
  floorShade.position.y=floor+.001;floorShade.scale.set(3.26*W,2.74*L,1);
  if(table){
    box(base,0,-.042,0,2*W,.078,2*L);
    box(mat(0x1b65a7,.52,0,surface),0,-.008,0,2*W,.015,2*L);
    for(const s of [-1,1]){
      box(white,0,-.025,L*s,2*W,.012,.003);
      box(metal,s*.59,-.51,0,.034,.034,2.15);
      for(const e of [-1,1]){
        box(dark,s*.59,-.405,e*1.07,.049,.71,.048);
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
  const grid=texture(64,64,c=>{c.fillStyle="#061624";c.fillRect(0,0,64,6);c.fillRect(0,0,6,64);});
  grid.wrapS=grid.wrapT=T.RepeatWrapping;grid.repeat.set(80,80*(net-netBottom)/(2*post));
  const netMat=new T.MeshBasicMaterial({map:grid,transparent:true,opacity:.72,side:T.DoubleSide,depthWrite:false});
  mesh(new T.PlaneGeometry(2*post,net-netBottom),netMat,0,(net+netBottom)*.5,0);
  box(lines,0,net,0,2*post,.038*unit,.022*unit);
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
    return {group,shadow:shadow(radius*2.91),x:0,want:0,velocity:0,swing:0,side:own?1:-1};
  }
  const player=paddle(true),cpu=paddle(false),ball=new T.Group();
  scene.add(ball);
  const ballShade=shadow(R*4.9),marker=mesh(new T.RingGeometry(W*.104,W*.122,40),light(0xffdf78),0,.007,0);
  marker.rotation.x=-PI/2;marker.visible=false;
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

  let width=0,height=0,extent=.7;
  function frameCourt(){
    if(width===canvas.clientWidth&&height===canvas.clientHeight)return;
    width=canvas.clientWidth;height=canvas.clientHeight;
    const aspect=width/max(1,height),narrow=clamp(1-aspect,0,.7);
    const y=W*(1.96+1.72*narrow),eye=L+W*(1.78+1.91*narrow);
    const bottom=atan2(y,eye-L-.15*unit);
    const top=min(atan2(y-hand*1.68,eye+baseline),atan2(y-(shuttle?4.69:table?.41:1.8),eye));
    const pitch=(bottom+top)/2,margin=max(.46,1-150/height);
    const horizontal=W*1.14/(aspect*hypot(y,eye-L)*cos(bottom-pitch));
    camera.fov=360/PI*Math.atan(max(tan(bottom-pitch)/margin,horizontal));
    camera.position.set(0,y,eye);
    camera.lookAt(0,y-sin(pitch),eye-cos(pitch));
    camera.updateProjectionMatrix();camera.updateMatrixWorld();
    extent=abs(new V(W,hand,baseline).project(camera).x);
  }
  const hint="點一下發球，左右移動接球，先得 5 分";
  const points=[0,0],keys=new Set(),direction=new V();
  const score=()=>`你 ${points[0]}　對手 ${points[1]}　·　${rally} 拍`;
  let rally=0,shot=null,cooldown=0,finished=false;
  const duration=shuttle?1.74:table?1.14:1.61;
  function launch(hitter){
    const serve=!shot,from=serve?hitter.x:shot.to;
    const offset=(from-hitter.x)/reach;
    let to;
    if(hitter===player){
      // Brushing across the ball or catching it off centre steers the shot.
      to=W*clamp(-.67*from/W+.66*offset+.15*hitter.velocity/W,-.89,.89);
      cpu.want=cpu.x;
    }else{
      const side=(rally%4===1?-1:1)*(Math.random()<.76?1:-1);
      to=side*W*(.29+.51*Math.random());
    }
    rally++;
    hitter.swing=1;
    shot={sign:-hitter.side,from,to,serve,time:0,duration:duration*max(.61,1.03-rally*.031),
      aiError:W*(Math.random()-.5)*min(.94,.17+.064*rally)};
    marker.visible=hitter===cpu;
    marker.position.set(to,.008,baseline-.106*unit);
    if(marker.visible)marker.material.color.setHex(0xffdf78);
    hud(score(),marker.visible?"移到金色圓圈接球":"左右移動球拍，揮拍可改變回球方向");
  }
  function miss(){
    const won=shot.sign<0;
    points[won?0:1]++;finished=max(...points)>=5;
    shot=null;cooldown=1.07;marker.visible=false;
    hud(score(),finished?(won?"你贏了！":"對手獲勝"):won?"對手沒接到，你得分":"沒接到，對手得分",finished);
  }
  function arc(t,a,b,h){
    return a+(b-a)*t+4*t*(1-t)*h;
  }
  // The shuttle decelerates in flight. For balls, split the path into
  // arcs at the bounce points. A table serve bounces on both sides.
  function trajectory(s,u){
    const f=shuttle?(1-exp(-1.43*u))/(1-exp(-1.43)):u;
    const p=ball.position;
    p.x=s.from+(s.to-s.from)*f;p.z=s.sign*baseline*(2*f-1);
    if(shuttle){
      p.y=arc(u,hand,hand,2.88);
      direction.set(s.to-s.from,4*2.88*(1-2*u)*(1-exp(-1.43))/(1.43*exp(-1.43*u)),s.sign*2*baseline).normalize();
      ball.quaternion.setFromUnitVectors(axisY,direction);
    }else{
      if(table&&s.serve){
        if(u<.18)p.y=arc(u/.18,hand,R,.011);
        else if(u<.79)p.y=arc((u-.18)/.61,R,R,.263);
        else p.y=arc((u-.79)/.21,R,hand,.034);
      }else{
        const bounce=table?.783:.759;
        p.y=u<bounce?arc(u/bounce,hand,R,table?.171:1.04):arc((u-bounce)/(1-bounce),R,hand,table?.035:.168);
      }
      ball.rotation.x=2*baseline*s.sign*f/R;
    }
    if(s.serve){
      const toss=max(0,1-u*7);
      p.y+=.28*unit*toss;
      p.z-=.235*unit*toss;
    }
    if(s.sign>0){
      marker.scale.setScalar(.72+.57*(1-f));
      marker.material.color.setHex(abs(s.to-player.x)<=reach?0x8effbf:0xffda68);
    }
  }
  const axisY=new V(0,1,0);
  function move(p,dt){
    const dx=clamp(p.want-p.x,-dt*W*(p===player?4.5:.99),dt*W*(p===player?4.5:.99));
    p.velocity+=(dx/max(dt,.001)-p.velocity)*(1-exp(-dt*18));
    p.x+=dx;p.swing=max(0,p.swing-3.12*dt);
    const sweep=sin(p.swing*PI),side=p.side;
    p.group.position.set(p.x,hand+.31*unit*sweep,(baseline+.11*unit-.46*unit*sweep)*side);
    p.group.rotation.set(.18*side-.75*sweep*side,-.21*p.x/W,-side*(.41-.82*sweep)+.077*p.velocity/W);
    p.shadow.position.set(p.x,.005,side*min(baseline,L-.16*unit));
  }
  function update(dt){
    frameCourt();
    if(finished)return;
    dt=clamp(dt,0,.085);
    if(keys.size)player.want=clamp(player.want+dt*2.32*W*(Number(keys.has("ArrowRight"))-Number(keys.has("ArrowLeft"))),-W,W);
    if(shot?.sign<0&&shot.time>.26)cpu.want=shot.to+shot.aiError;
    else if(!shot||shot.sign>0)cpu.want=0;
    move(player,dt);move(cpu,dt);
    if(shot){
      shot.time+=dt;
      const u=min(1,shot.time/shot.duration);
      trajectory(shot,u);
      if(u===1){
        const receiver=shot.sign>0?player:cpu;
        if(abs(receiver.x-shot.to)>reach)miss();
        else launch(receiver);
      }
    }else if(cooldown>0){
      cooldown=max(0,cooldown-dt);
      ball.position.y=max(R,ball.position.y-dt*(1.38-cooldown)*unit*9);
      if(!cooldown){rally=0;hud(score(),hint);}
    }else{
      ball.position.set(player.x,hand+.28*unit,baseline-.235*unit);
      if(shuttle)ball.quaternion.identity();
    }
    ballShade.position.set(ball.position.x,.006,clamp(ball.position.z,-L+.1*unit,L-.1*unit));
    ballShade.scale.setScalar(.8+.24*ball.position.y/unit);
  }
  function steer(e){
    const b=canvas.getBoundingClientRect();
    player.want=W*clamp((2*(e.clientX-b.left)/b.width-1)/max(.24,extent),-1,1);
  }
  function serve(){
    if(!shot&&!finished&&cooldown===0)launch(player);
  }
  listen(canvas,"pointerdown",e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);steer(e);serve();
  });
  listen(canvas,"pointermove",e=>{if(e.isPrimary)steer(e);});
  listen(window,"keydown",e=>{
    if(e.target?.matches("button,select,input,textarea")||e.ctrlKey||e.metaKey||e.altKey)return;
    if(e.key==="ArrowLeft"||e.key==="ArrowRight"){e.preventDefault();keys.add(e.key);}
    if(e.code==="Space"&&!e.repeat){e.preventDefault();serve();}
  });
  listen(window,"keyup",e=>keys.delete(e.key));
  listen(window,"blur",()=>keys.clear());
  hud(score(),hint);update(0);
  return update;
}
