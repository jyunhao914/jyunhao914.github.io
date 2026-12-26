import {localDaylight} from "./museum-daylight.js?v=daylight71";
import {createFloorReflection} from "./lobby-floor-reflection.js?v=atrium147";

// The play camera can cross the near wall. Keep the light field tied to
// the court, never the view direction. Dimensions are metres from the game
// origin to a side wall, the far wall, the slab and the ceiling respectively.
const bounds={
  basketball:[7.85,2.95,0,8.08],
  badminton:[7.925,10.535,-.012,9.23],
  pickle:[7.925,10.535,-.012,9.23],
  table:[2.267,2.465,-.76,2.64],
  bowling:[6.59,20.15,0,3.8],
  pool:[3,3,-.744,3.1]
};

// Low-frequency interreflection and contact falloff around the perimeter,
// plus light from the five rows of roof lights on the sports building.
function finish(material,room,sky){
  const tag=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>tag+"-sports-bounce-"+room;
  material.onBeforeCompile=program=>{
    program.uniforms.sportsLight=sky;
    program.fragmentShader="uniform vec4 sportsLight;\n"+program.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 pSport=(vec4(-vViewPosition,0.)*viewMatrix).xyz+cameraPosition;
      const vec4 dimSport=vec4(${bounds[room].map(v=>v.toFixed(4)).join(",")});
      float hSport=pSport.y-dimSport.z;
      float xSport=dimSport.x-abs(pSport.x);
      float zSport=dimSport.y+pSport.z;
      float sideSport=min(xSport,zSport);
      float gapSport=min(abs(sideSport),min(abs(hSport),abs(dimSport.w-pSport.y)));
      vec3 nSport=inverseTransformDirection(normal,viewMatrix);
      float wallSport=1.-abs(nSport.y);
      float aoSport=mix(max(.0,sideSport),max(.0,hSport),wallSport);
      float kSport=${room==="table"?"2.5":"1."};
      float occlusionSport=1.-.48*exp(-aoSport*9.*kSport)-.28*exp(-aoSport*1.2*kSport);
      float returnSport=smoothstep(.05,.82,(abs(xSport)+abs(zSport))*kSport);
      vec3 lightSport=vec3(.91,.90,.90)*(.69+.31*returnSport);
      ${room==="pool"?`
        vec2 edgeSport=vec2(.635,1.27)-abs(pSport.xz);
        float distSport=min(edgeSport.x,edgeSport.y);
        float lipSport=exp(-max(distSport,0.)*66.)*step(0.,distSport);
        float underTable=1.-smoothstep(-.27,.19,distSport);
        lightSport*=mix(.13+.60*underTable,1.,smoothstep(-.31,-.08,hSport-.744));
        lightSport*=1.-lipSport*.78*(1.-smoothstep(.0,.028,pSport.y));
      `:room==="bowling"?`
        float laneSport=.755-abs(mod(pSport.x+.755,1.51)-.755);
        float wallWash=exp(-abs(hSport-1.25)*3.5)*exp(-max(0.,xSport)*3.);
        lightSport*=.60+.31*exp(-.17*pSport.x*pSport.x)+.36*smoothstep(15.,19.,-pSport.z);
        lightSport+=vec3(1.,.54,.16)*wallWash*2.4;
        lightSport+=vec3(.43,.73,1.)*(.5+.5*cos((pSport.z-1.65)*1.598))*.19;
        lightSport*=1.-.23*exp(-abs(laneSport-.22)*24.)*exp(-abs(hSport)*12.);
      `:`
        float beamSport=mod((pSport.z+2.5)*kSport+max(0.,dimSport.w-pSport.y)*sportsLight.w,5.)-2.5;
        float apertureSport=1.-smoothstep(.46,1.94,abs(beamSport));
        float skySport=(.10+apertureSport*.55)*max(.15,1.-.57*wallSport);
        lightSport+=sportsLight.rgb*skySport;
        float railSport=abs(hSport-${room==="basketball"?"2.8":room==="table"?"1.18":"1.48"});
        lightSport+=vec3(1.,.63,.29)*exp(-railSport*3.4*kSport-max(.0,sideSport)*2.*kSport);
        ${room==="basketball"?`
          float woodGap=abs(mod(pSport.x+1.08,2.16)-1.08);
          float uplightSport=exp(-woodGap*4.1)*exp(-zSport*1.8)*smoothstep(2.2,3.2,hSport);
          lightSport+=vec3(1.,.58,.23)*uplightSport*1.1;
          lightSport*=1.-.46*exp(-max(0.,5.25-abs(pSport.x))*3.)*exp(-abs(hSport)*4.);
          lightSport*=1.-.76*exp(-5.*max(0.,length(pSport.xz-vec2(0.,-1.53))-.24))*exp(-abs(hSport)*4.);
        `:room==="table"?`
          float underTable=min(.76-abs(pSport.x),1.37-abs(pSport.z));
          lightSport*=1.-.83*smoothstep(-.38,.17,underTable)*(1.-smoothstep(.0,.62,hSport));
        `:""}
      `}
      outgoingLight*=lightSport*mix(occlusionSport,1.,smoothstep(.02,.45,gapSport*kSport));
      #include <opaque_fragment>
    `);
  };
}

export function sportsLight(T,id,scene,renderer){
  const alley=id==="bowling",pool=id==="pool",table=id==="table",hoops=id==="basketball";
  const mobile=matchMedia("(pointer: coarse)").matches;
  const key=scene.children.find(o=>o.isDirectionalLight);
  const fill=scene.children.find(o=>o.isHemisphereLight);
  const sky={value:new T.Vector4()};
  const garden=new Set();
  scene.traverse(o=>{if(o.material?.name==="court-garden")garden.add(o.material);});
  let minute=-1;
  function climate(){
    const now=Math.floor(Date.now()/60000);
    if(now===minute)return;
    minute=now;
    const day=localDaylight();
    const open=alley||pool?0:day.ambientPower*(1-day.night);
    const sun=open*day.sunPower;
    for(const m of garden)m.color.setHex(day.window).multiplyScalar(.32+1.24*open);
    sky.value.set(1.03*sun,1.03*sun,sun,day.direction[2]*.38);
    key.color.setHex(0xfff4e1).lerp(new T.Color(day.sun),.41*sun);
    key.intensity=alley?1.19:pool?1.47:1.37+sun*.43;
    fill.color.setHex(alley?0xb0cee9:0xfff5ed).lerp(new T.Color(day.ambient),.77*open);
    fill.groundColor.setHex(0xa2876c);
    fill.intensity=alley?1.06:pool?1.18:1.22+.21*open;
  }
  climate();

  // One orthographic map covers the play volume. The mirror and main
  // camera share its depth instead of asking the GPU to light it twice.
  const radius=pool?1.67:table?2.52:hoops?6.6:alley?12:10.8;
  const z=alley?-9:hoops?1:0;
  key.position.set(-.36*radius,2.03*radius,z+.59*radius);
  key.target.position.z=z;
  scene.add(key.target);
  key.castShadow=true;
  const shadow=key.shadow;
  const resolution=mobile?768:1280;
  shadow.mapSize.set(resolution,resolution);
  Object.assign(shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:radius*3.8});
  shadow.camera.updateProjectionMatrix();
  shadow.bias=-.00024;
  shadow.normalBias=radius*.0017;
  shadow.radius=mobile?2.1:3.6;
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const fixture=(x,y,z,power,distance,color)=>{
    const light=new T.PointLight(color,power,distance,2);
    light.position.set(x,y,z);scene.add(light);
  };
  if(pool){
    for(const sign of [-1,1])fixture(0,1.25,.69*sign,1.87,3.06,0xfff7e6);
  }else if(alley){
    fixture(0,2.55,-18.52,18,5,0xfffaeb);
    fixture(0,3,-.14,8,5.6,0xe3f8ff);
  }else{
    const u=table?.286:1;
    for(const s of [-1,1])fixture(s*3.3*u,5.24*u,(hoops?-.96:-1.4)*u,20*u*u,10*u,0xffeed2);
  }
  const finished=new Set(),hidden=[],casters=new Set();
  let floor;
  scene.traverse(o=>{
    if(o.name==="court-guide")hidden.push(o);
    if(!o.isMesh)return;
    const m=o.material;
    if(!m.depthTest||m.name==="court-guide")hidden.push(o);
    if(!m.isMeshStandardMaterial)return;
    o.receiveShadow=true;
    o.castShadow=m.name==="court-solid"||(!o.isInstancedMesh&&!m.transparent&&
      ["SphereGeometry","LatheGeometry","CylinderGeometry","TorusGeometry"].includes(o.geometry.type));
    if(o.castShadow){
      for(let node=o;node!==scene;node=node.parent)casters.add(node);
    }
    if(o.name==="court-floor")floor=o;
    if(!finished.has(m)){
      finished.add(m);
      finish(m,id,sky);
    }
  });
  const reflection=createFloorReflection(T,renderer,scene,floor,null,{
    name:"sports-parquet",maxSize:mobile?320:544,strength:alley?1.4:1.28
  });
  // Aiming and waiting for a serve should cost no extra passes. Track
  // parents as well as meshes (the ball spin and paddle grip use groups).
  const track=o=>({
    object:o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone(),visible:o.visible
  });
  const previous=Array.from(casters,track);
  const changed=item=>{
    const o=item.object;
    if(item.p.equals(o.position)&&item.q.equals(o.quaternion)&&item.s.equals(o.scale)&&item.visible===o.visible)return false;
    item.p.copy(o.position);item.q.copy(o.quaternion);item.s.copy(o.scale);item.visible=o.visible;
    return true;
  };
  let eye,pending=true,loaded=false;
  const visible=[],projection=new T.Matrix4();
  const canvas=renderer.domElement;
  let width=0,height=0;
  return {
    render(camera,now){
      const time=minute;
      climate();
      let moved=!shadow.map;
      for(const item of previous)if(changed(item))moved=true;
      renderer.shadowMap.needsUpdate=moved;
      if(!reflection)return;
      eye??=track(camera);
      const shifted=changed(eye);
      const ready=!garden.size||Boolean(garden.values().next().value.map.image?.width);
      if(moved||shifted||minute!==time||ready!==loaded||width!==canvas.width||height!==canvas.height||
        !projection.equals(camera.projectionMatrix)){
        pending=true;loaded=ready;
        projection.copy(camera.projectionMatrix);width=canvas.width;height=canvas.height;
      }
      if(!pending)return;
      visible.length=0;
      for(const item of hidden)if(item.visible){visible.push(item);item.visible=false;}
      try{pending=!reflection.render(camera,true,now);}
      finally{for(const item of visible)item.visible=true;}
    },
    dispose(){
      reflection?.dispose();shadow.dispose();
    }
  };
}
