// A regulation-height hoop. The aim point sets the plane of the throw and
// how deep it travels. Preview and collisions use the same ballistic arc.
export function basketball(T,scene,camera,canvas,hud,listen){
  const {sin,cos,PI,hypot}=Math,clamp=T.MathUtils.clamp;
  const V=T.Vector3;
  scene.background=new T.Color(0x1b292b);
  scene.add(new T.HemisphereLight(0xfff9f0,0xf7dec6,1.75));
  const key=new T.DirectionalLight(0xffeedb,2.1);
  key.position.set(-4,8,4);scene.add(key);
  const mat=(color,opts={})=>new T.MeshStandardMaterial({color,...opts});
  const white=mat(0xfff7dc),steel=mat(0x263c42,{metalness:.4}),rust=mat(0xd64f24);
  const warm=mat(0xa26841),dark=mat(0x112e35),paint=mat(0x35565c);
  const glow=new T.MeshBasicMaterial({color:0xfff8de});
  function add(g,m,x=0,y=0,z=0,parent=scene){
    const mesh=new T.Mesh(g,m);mesh.position.set(x,y,z);parent.add(mesh);return mesh;
  }
  const box=(x,y,z,w,h,d,m)=>add(new T.BoxGeometry(w,h,d),m,x,y,z);
  function ring(x,y,z,r,t,m,arc=PI*2){
    const hoop=add(new T.TorusGeometry(r,t,8,80,arc),m,x,y,z);
    hoop.rotation.x=PI/2;return hoop;
  }
  const floor=document.createElement("canvas");floor.width=floor.height=1024;
  const ctx=floor.getContext("2d");
  for(let i=0;i<128;i++){
    const y=i*8;
    for(let j=-1;j<8;j++){
      const x=j*152+((i*95)%151);
      ctx.fillStyle="hsl("+ (31+3*cos(i)) +" 51% "+(57+5*sin(7*i+j))+"%)";
      ctx.fillRect(x,y,152,8);
      for(let k=0;k<6;k++){
        ctx.fillStyle="rgba(89,46,19,.1)";ctx.fillRect(x+22*k,y+3.6+3*sin(j+i*k),40,.65);
      }
    }
  }
  ctx.fillStyle="#1c5058";ctx.fillRect(355,78,314,366);
  ctx.lineWidth=4;ctx.strokeStyle="#fff5d9";ctx.strokeRect(355,78,314,366);
  ctx.beginPath();ctx.arc(512,444,114,0,PI*2);ctx.stroke();
  ctx.beginPath();ctx.arc(512,180,425,0,PI);ctx.stroke();
  ctx.beginPath();ctx.arc(512,180,80,0,PI);ctx.stroke();
  ctx.fillRect(0,74,1024,4);ctx.fillRect(85,78,4,103);ctx.fillRect(935,78,4,103);
  const map=new T.CanvasTexture(floor);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  box(0,-.06,5.2,16,.12,16,mat(0xffffff,{map,roughness:.41}));
  box(0,4,-3.1,18,9,.3,dark);box(0,2.8,-2.92,16,.07,.15,glow);
  for(let i=-23;i<=23;i++){
    box(i*.36,5.64,-2.87,.176,5.35,.22,warm);
    if(i%6===0)box(i*.36,5.43,-2.73,.037,4.93,.056,glow);
  }
  for(const side of [-1,1]){
    box(8*side,4,5,.3,8.6,17,dark);
    for(let i=0;i<5;i++){
      box(7.7*side,5,-1+i*3,1,4,.13,steel);
      box(7.8*side,5,.5+i*3,.05,3.5,2.4,glow);
    }
    for(let j=0;j<4;j++)box((5.6+j*.68)*side,.21+j*.43,4,.68,.43,13,j%2?paint:warm);
  }
  box(0,8.2,5,18,.24,18,steel);
  for(let i=0;i<7;i++)box(0,8,-2+i*2.4,13,.06,.27,glow);
  const rim=3.05,hoop=.229,r=.119,g=9.81;
  box(0,1.84,-1.53,.2,3.68,.22,steel);
  box(0,1.1,-1.53,.45,2.2,.51,paint);
  box(0,3.44,-.91,.2,.13,1.27,steel);
  box(0,3.46,-.407,1.83,1.07,.047,mat(0xc3e0d8,{transparent:true,opacity:.62,depthWrite:false}));
  for(const [w,h,y] of [[1.86,1.1,3.46],[.59,.45,3.3]]){
    for(const s of [-1,1]){
      box(s*w*.5,y,-.366,.044,h,.036,white);
      box(0,y+s*h*.5,-.366,w,.044,.036,white);
    }
  }
  box(0,3,-.299,.17,.09,.17,rust);
  const rimMesh=ring(0,rim,0,hoop,.0125,rust);
  rimMesh.name="basket-rim";
  const net=new T.Group();scene.add(net);net.position.y=rim;
  for(let i=0;i<12;i++)for(const side of [-1,1]){
    const pts=[];
    for(let k=0;k<6;k++){
      const a=(i+side*k*.51)*PI/6,R=.224-.084*sin(PI*k/7);
      pts.push(new V(R*cos(a),-k*.086,R*sin(a)));
    }
    add(new T.TubeGeometry(new T.CatmullRomCurve3(pts),10,.004,4,false),white,0,0,0,net);
  }
  const ball=new T.Group();ball.name="basket-ball";scene.add(ball);
  const surface=document.createElement("canvas");surface.width=512;surface.height=256;
  const b=surface.getContext("2d");b.fillStyle="#db6a28";b.fillRect(0,0,512,256);
  for(let y=0;y<256;y+=4)for(let x=0;x<512;x+=4){
    b.fillStyle="#b94d18";b.beginPath();b.arc(x+y%8/2,y,1.34,0,2*PI);b.fill();
  }
  b.strokeStyle="#271c18";b.lineWidth=4;
  for(const side of [-1,1]){
    b.beginPath();
    for(let i=0;i<=512;i++)b.lineTo(i,128+side*(53+29*cos(i*PI/128)));
    b.stroke();
  }
  b.fillStyle="#271c18";b.fillRect(0,126,512,4);
  for(let i=0;i<4;i++)b.fillRect(i*128,0,4,256);
  const leather=new T.CanvasTexture(surface);leather.colorSpace=T.SRGBColorSpace;
  add(new T.SphereGeometry(r,48,32),mat(0xffffff,{map:leather,roughness:.77,bumpMap:leather,bumpScale:.003}),0,0,0,ball);
  const shadow=add(new T.CircleGeometry(.16,32),new T.MeshBasicMaterial({color:0x160b05,transparent:true,opacity:.27}));
  shadow.rotation.x=-PI/2;
  const hint=new T.Group(),marker=new T.MeshBasicMaterial({color:0xffedaf,transparent:true,opacity:.86});
  scene.add(hint);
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
  let active=false,id=null,shots=0,points=0,time=0,scored=false,screen=0,sway=0;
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
    camera.position.set(start.x*1.39,2.51,start.z+3.21);
    camera.lookAt(start.x*.31,2.74,1.3);camera.updateMatrixWorld();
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
  function step(dt){
    const y=p.y;
    time+=dt;p.addScaledVector(v,dt);p.y-=.5*g*dt*dt;v.y-=dt*g;ball.rotation.x+=dt*7.4;
    const radial=hypot(p.x,p.z);
    if(y>rim&&p.y<=rim&&radial<hoop-r+.01&&!scored){
      scored=true;points+=2;sway=1;
      v.x*=.18;v.z*=.18;hud(tally(),"好球！ ＋2");
    }
    if(!scored&&Math.abs(p.y-rim)<.15){
      const ang=Math.atan2(p.z,p.x);
      normal.set(p.x-hoop*cos(ang),p.y-rim,p.z-hoop*sin(ang));
      const d=normal.length();normal.normalize();
      if(d<r+.012&&v.dot(normal)<0){
        p.addScaledVector(normal,r+.012-d);v.addScaledVector(normal,-1.63*v.dot(normal));
      }
    }
    if(p.z<-.24&&p.z>-.38&&v.z<0&&p.y>2.81&&p.y<4.12&&Math.abs(p.x)<1.04){
      v.z*=-.66;p.z=-.24;
    }
    if(p.y<=r&&v.y<0){
      p.y=r;v.y*=-.56;v.x*=.8;v.z*=.8;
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
    sway*=Math.exp(-4*dt);
    while(dt>0&&active){const t=Math.min(dt,1/180);step(t);dt-=t;}
    net.rotation.x=sway*.21*sin(time*17);net.scale.y=1+sway*.14;
    shadow.position.set(p.x,.008,p.z);shadow.material.opacity=.32/(1+p.y);
  };
}
