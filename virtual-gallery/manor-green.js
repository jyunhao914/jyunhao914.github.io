// The putter faces east. Distance is measured along the line of the putt.
export function puttingGreen(T,root,{materials,lawn,daylight,invalidate}){
  const group=new T.Group();
  group.name="putting-green";root.add(group);
  function mesh(geo,colour,x,y,z,options={}){
    const mat=new T.MeshStandardMaterial({color:colour,roughness:.76,...options});
    materials.push(mat);
    const m=new T.Mesh(geo,mat);
    m.position.set(x,y,z);m.raycast=()=>{};group.add(m);return m;
  }
  // Organic perimeter, three cuts of turf and alternating mowing passes.
  const geo=new T.BufferGeometry(),p=[],uv=[],idx=[],colors=[];
  const n=96,c=new T.Color();
  for(const [j,[scale,tone,h]] of [[0,0x78a252,.024],[.94,0x79a557,.024],[.951,0x6a9147,.023],
    [1,0x598241,.022],[1.012,0x43693d,.02],[1.12,0x405f37,.017],[1.13,0x4d6938,-.081]].entries()){
    for(let i=0;i<n;i++){
      const a=i*2*Math.PI/n,r=scale*(1+.077*Math.sin(a*3+.47)+.04*Math.cos(a*5));
      const x=92.28+9.68*Math.cos(a)*r,z=-6.21+7.32*Math.sin(a)*r;
      p.push(x,h,z);uv.push(x/1.95,z/1.95);
      c.setHex(tone).multiplyScalar(1.78);colors.push(c.r,c.g,c.b);
      if(j){const k=j*n+i,l=j*n+(i+1)%n;idx.push(k-n,l,k,k-n,l-n,l);}
    }
  }
  for(const [attr,array,size] of [["position",p,3],["color",colors,3],["uv",uv,2]])
    geo.setAttribute(attr,new T.Float32BufferAttribute(array,size));
  geo.setIndex(idx);geo.computeVertexNormals();
  const putting=mesh(geo,0xffffff,0,0,0,{map:lawn,vertexColors:true});
  putting.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>",`
      vec3 grass=texture2D(map,vMapUv).rgb;
      float stripe=smoothstep(-.19,.19,sin(5.33*vMapUv.x+2.13*vMapUv.y));
      diffuseColor.rgb*=vec3(.28+dot(grass,vec3(.32,1.72,.18)))*(.94+.065*stripe);
    `);
  };
  const tee=[86.5,-5],holes=[[96.25,-6.21],[95.5,-3.75],[97.55,-8.61]];
  let number=0,active,lastTime,attempt=0;
  const flag=new T.Group();group.add(flag);
  const attach=m=>{flag.add(m);return m;};
  const cup=attach(mesh(new T.CylinderGeometry(.147,.147,.01,24),0x161d14,0,.022,0));
  attach(mesh(new T.CylinderGeometry(.014,.016,1.76,8),0xf1e7c9,0,.91,0));
  const banner=attach(mesh(new T.PlaneGeometry(.56,.36,10,2),0xb53a26,0,1.59,.283,{side:T.DoubleSide,emissive:0x54180a}));
  banner.rotation.y=-Math.PI/2;
  const ball=mesh(new T.SphereGeometry(.055,18,12),0xfffcf4,tee[0],.079,tee[1],{emissive:0x777162});
  const shadow=mesh(new T.CircleGeometry(.079,16),0x0a1207,tee[0],.025,tee[1],{transparent:true,opacity:.49,depthWrite:false});
  shadow.rotation.x=-Math.PI/2;
  const pointer=mesh(new T.PlaneGeometry(.032,1.55),0xfff0bd,0,.029,0,{emissive:0x827657});
  pointer.visible=false;pointer.rotation.order="YXZ";pointer.rotation.x=-Math.PI/2;
  for(const obj of [ball,shadow,flag,pointer])obj.traverse(o=>o.userData.movingPutt=true);
  function reset(){
    flag.position.set(holes[number][0],0,holes[number][1]);
    ball.position.set(tee[0],.079,tee[1]);ball.visible=shadow.visible=true;
    shadow.position.set(tee[0],.025,tee[1]);active=null;
  }
  reset();
  function aim(degrees){
    const a=degrees*Math.PI/180;
    pointer.rotation.y=-a-Math.PI/2;
    pointer.position.set(tee[0]+.975*Math.cos(a),.029,tee[1]+.975*Math.sin(a));
    pointer.visible=!active;invalidate();
  }
  function play(degrees,range,done){
    if(active)return;
    reset();attempt++;
    const a=degrees*Math.PI/180,dx=Math.cos(a),dz=Math.sin(a);
    const u=flag.position.x-tee[0],v=flag.position.z-tee[1];
    const along=u*dx+v*dz,miss=Math.abs(u*dz-v*dx);
    // Only a slowly rolling ball can be caught by the lip.
    const sunk=miss<.144 && range>along-.1 && range<along+.53;
    pointer.visible=false;
    active={dx,dz,dist:sunk?along:range,sunk,duration:Math.sqrt(2*range/4.9),elapsed:0,done};
    invalidate();
  }
  function frame(now,reduced){
    const dt=lastTime==null?0:Math.min(.1,(now-lastTime)*.001);lastTime=now;
    if(!reduced){
      const v=banner.geometry.attributes.position;
      for(let i=0;i<v.count;i++){
        const w=(v.getX(i)+.28)/.56;
        v.setZ(i,w*(.035+.035*daylight.uniforms.parkWind.value.z)*Math.sin(w*7+now*.004));
      }
      v.needsUpdate=true;
    }
    if(!active)return false;
    const a=active;
    a.elapsed+=dt;
    const t=reduced?1:Math.min(1,a.elapsed/a.duration);
    const distance=a.dist*t*(2-t);
    ball.position.set(tee[0]+distance*a.dx,.079,tee[1]+distance*a.dz);
    shadow.position.set(ball.position.x,.025,ball.position.z);
    if(t===1){
      const left=Math.hypot(ball.position.x-flag.position.x,ball.position.z-flag.position.z);
      ball.visible=shadow.visible=!a.sunk;
      active=null;
      const shots=attempt;
      if(a.sunk){number=(number+1)%holes.length;attempt=0;}
      a.done(a.sunk,shots,left);
    }
    return true;
  }
  return {aim,play,frame,get hole(){return number+1;},get range(){return Math.hypot(holes[number][0]-tee[0],holes[number][1]-tee[1]);},
    restart(){reset();invalidate();},leave(){pointer.visible=false;reset();invalidate();}};
}
