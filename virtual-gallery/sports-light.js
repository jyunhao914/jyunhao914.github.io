import {localDaylight} from "./museum-daylight.js?v=daylight71";
import {createFloorReflection} from "./lobby-floor-reflection.js?v=nature200";

// The play camera can cross the near wall. Keep the light field tied to
// the court, never the view direction. Dimensions are metres from the game
// origin to a side wall, the far wall, the slab and the ceiling respectively.
const bounds={
  basketball:[7.85,2.95,0,8.08],
  badminton:[7.925,10.535,-.012,9.23],
  pickle:[7.925,10.535,-.012,9.23],
  table:[2.267,3.4,-.76,2.64],
  bowling:[6.59,20.15,0,3.8],
  pool:[3,3,-.744,3.1]
};

// Low-frequency interreflection and contact falloff around the perimeter,
// plus light from the five rows of roof lights on the sports building.
// Intersect the reflected ray with the actual rows of luminaires.
// A wide lobe sees a softer, dimmer strip. Evaluate only the nearest
// repeat. The broad diffuse component comes from the fixture lights.
function lamps(room){
  if(room==="pool")return `
    vec2 gap=abs(atLamp)-vec2(.072,.28);
    gap.y=abs(abs(atLamp.y)-.69)-.28;
    vec2 size=vec2(.072,.28);`;
  if(room==="bowling")return `
    vec2 size=vec2(.0445,1.4);
    vec2 gap=abs(mod(atLamp-vec2(0.,1.65)+vec2(.755,1.965),vec2(1.51,3.93))-vec2(.755,1.965))-size;
    gap=max(gap,abs(atLamp-vec2(0.,-8.175))-vec2(6.12,11.225));`;
  if(room==="basketball")return `
    vec2 size=vec2(6.5,.135);
    vec2 gap=vec2(abs(atLamp.x),abs(mod(atLamp.y+3.2,2.4)-1.2))-size;
    gap.y=max(gap.y,abs(atLamp.y-5.2)-7.335);`;
  return `
    vec2 size=vec2(2.115,.085);
    vec2 gap=vec2(abs(abs(atLamp.x)-3.62),abs(mod(atLamp.y+1.43,2.86)-1.43))-size;
    gap.y=max(gap.y,abs(atLamp.y)-8.665);`;
}
const lampHeight={basketball:7.97,pickle:8.67,badminton:8.67,table:8.67,pool:1.25,bowling:3.522};

// Paper backed by close-set battens. A room shares a single small sheet,
// lit through by the garden or (in the alley) by the recess lights.
function paperLight(T){
  const sheet=document.createElement("canvas");
  sheet.width=sheet.height=192;
  const c=sheet.getContext("2d");
  const glow=c.createRadialGradient(94,78,8,96,96,133);
  glow.addColorStop(0,"#fffaed");glow.addColorStop(.74,"#f5ecd9");glow.addColorStop(1,"#dfcfb4");
  c.fillStyle=glow;c.fillRect(0,0,192,192);
  let seed=428;
  const rand=()=>(seed=Math.imul(seed,48271)>>>0)/4294967296;
  for(let j=0;j<3900;j++){
    const x=192*rand(),y=192*rand();
    c.strokeStyle=j%2?"#ffecc655":"#55350914";
    c.beginPath();c.moveTo(x,y);c.lineTo(x+rand()*7-3,y+rand()*3-1.5);c.stroke();
  }
  const map=new T.CanvasTexture(sheet);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

function finish(material,room,sky,sunRay){
  const court=room==="pickle"||room==="badminton"||room==="table";
  const scale=room==="table"?".286":"1.";
  const lustre=material.roughness<.63||material.metalness>.1;
  const previous=material.onBeforeCompile;
  const tag=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>tag+"-court164-"+room+lustre;
  material.onBeforeCompile=function(program,renderer){
    previous.call(this,program,renderer);
    program.uniforms.sportsSun=sunRay;
    program.uniforms.sportsLight=sky;
    program.fragmentShader="uniform vec4 sportsLight; uniform vec3 sportsSun;\n"+program.fragmentShader.replace("#include <opaque_fragment>",`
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
      float kSport=1./${scale};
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
        // Project into the sports roof, including the real end of the
        // clerestory. The bands move with the sun, never with the camera.
        vec2 roofSport=(pSport.xz+max(0.,dimSport.w-pSport.y)*sportsSun.xz/max(.18,sportsSun.y))*kSport;
        float beamSport=mod(roofSport.y+2.5,5.)-2.5;
        float apertureSport=1.-smoothstep(.46,1.94,abs(beamSport));
        float skySport=(.16+apertureSport*.49*(1.-smoothstep(7.,8.2,abs(roofSport.x)))*
          (1.-smoothstep(10.,12.,abs(roofSport.y))))*max(.15,1.-.57*wallSport);
        lightSport+=sportsLight.rgb*skySport;
        float railSport=abs(pSport.y-${room==="basketball"?"2.8":room==="table"?".416":"1.48"});
        lightSport+=vec3(1.,.63,.29)*exp(-railSport*3.4*kSport-max(.0,sideSport)*2.*kSport);
        ${court?`
          // Each side bay runs from -9 to +7. Sky wash comes from
          // both sides, hard shafts only from the sun-facing side.
          vec3 bay=pSport*kSport;
          float sill=${room==="table"?".07":"1.88"};
          float wallD=max(0.,7.90-abs(bay.x));
          float nearBay=1.-smoothstep(6.8,9.7,abs(bay.z+1.));
          float wash=exp(-.54*wallD)*nearBay;
          lightSport+=sportsLight.w*vec3(.38,.54,.71)*wash;
          float travel=max(0.,7.9-sign(sportsSun.x)*bay.x)/max(.075,abs(sportsSun.x));
          vec2 pane=bay.zy+travel*sportsSun.zy;
          float frameZ=abs(mod(pane.x+9.,1.6)-.8);
          float edgeBay=min(8.-abs(pane.x+1.),min(pane.y-sill,5.27-pane.y));
          float pen=.018+travel*.019;
          float beam=smoothstep(-pen,pen,edgeBay)*(.28+.72*smoothstep(-pen,pen,.746-frameZ));
          beam*=.3+.7*smoothstep(-pen,pen,abs(pane.y-4.55)-.031);
          beam*=.19+.81*smoothstep(.94-pen,.94+pen,pane.y-sill);
          beam*=max(0.,dot(sportsSun,nSport))*smoothstep(.09,.35,abs(sportsSun.x));
          lightSport+=sportsLight.rgb*vec3(1.,.92,.76)*beam*1.24;
          // Contact and bounce in the recess under both benches.
          vec2 seatDelta=abs(vec2(abs(pSport.x)-${room==="table"?"1.878":"7.14"},pSport.z+${room==="table"?"1.19":"4.6"}));
          vec2 seatEdge=seatDelta-vec2(${room==="table"?".17,.595":".23,1.59"});
          float seatClear=length(max(seatEdge,vec2(0.)));
          lightSport*=1.-.38*exp(-seatClear*6.)*(1.-smoothstep(.0,.38,hSport));
          float creaseSport=abs(abs(seatDelta.y)-${room==="table"?".436":"1.164"});
          lightSport*=1.-.59*exp(-26.*max(0.,creaseSport-.035)-36.*max(0.,seatEdge.x)-22.*max(0.,hSport));
        `:""}
        ${room==="basketball"?`
          float woodGap=abs(mod(pSport.x+1.08,2.16)-1.08);
          float uplightSport=exp(-woodGap*4.1)*exp(-zSport*1.8)*smoothstep(2.2,3.2,hSport);
          lightSport+=vec3(1.,.58,.23)*uplightSport*1.1;
          lightSport*=1.-.46*exp(-max(0.,5.25-abs(pSport.x))*3.)*exp(-abs(hSport)*4.);
          lightSport*=1.-.76*exp(-5.*max(0.,length(pSport.xz-vec2(0.,-2.05))-.24))*exp(-abs(hSport)*4.);
        `:room==="table"?`
          float underTable=min(.76-abs(pSport.x),1.37-abs(pSport.z));
          lightSport*=1.-.83*smoothstep(-.38,.17,underTable)*(1.-smoothstep(.0,.62,hSport));
        `:""}
      `}
      outgoingLight*=lightSport*mix(occlusionSport,1.,smoothstep(.02,.45,gapSport*kSport));
      ${lustre?`
      // World-space softbox and strip reflections on metal, varnish,
      // lacquered balls and glass. The support stays fixed as a ball spins.
      vec3 eyeSport=normalize(cameraPosition-pSport);
      vec3 raySport=reflect(-eyeSport,nSport);
      float runLamp=(${lampHeight[room]}-pSport.y/${scale})/max(raySport.y,.04);
      vec2 atLamp=pSport.xz/${scale}+raySport.xz*runLamp;
      ${lamps(room)}
      float lobeSport=.012+roughnessFactor*roughnessFactor*.44;
      vec2 widthSport=max(vec2(.009),abs(runLamp)*lobeSport+.36*min(fwidth(atLamp),vec2(.33)));
      vec2 stripSport=(1.-smoothstep(-widthSport,widthSport,gap))*min(vec2(1.),size/widthSport);
      float grazingSport=pow(1.-clamp(dot(nSport,eyeSport),0.,1.),5.);
      vec3 fSport=mix(vec3(.04),diffuseColor.rgb,metalnessFactor);
      vec3 filmSport=fSport+(1.-fSport)*grazingSport;
      float bandSport=stripSport.x*stripSport.y*step(0.,runLamp)*smoothstep(.04,.26,raySport.y);
      float envelopeSport=.07+.18*smoothstep(-.16,.13,raySport.y);
      outgoingLight+=filmSport*(envelopeSport+bandSport*vec3(4.9,4.56,4.01))*
        (1.-smoothstep(.25,.73,roughnessFactor));
      `:""}
      #include <opaque_fragment>
    `);
  };
}

export function sportsLight(T,id,scene,renderer){
  const alley=id==="bowling",pool=id==="pool",table=id==="table",hoops=id==="basketball";
  const mobile=matchMedia("(pointer: coarse)").matches;
  const key=scene.children.find(o=>o.isDirectionalLight);
  const fill=scene.children.find(o=>o.isHemisphereLight);
  const sky={value:new T.Vector4()},sunRay={value:new T.Vector3()};
  const garden=new Set(),screens=new Set();
  let paper;
  scene.traverse(o=>{
    if(o.material?.name==="court-garden")garden.add(o.material);
    if(o.material?.name==="court-washi"){
      o.material.map=paper??=paperLight(T);
      screens.add(o.material);
    }
  });
  let minute=-1;
  function climate(){
    const now=Math.floor(Date.now()/60000);
    if(now===minute)return;
    minute=now;
    const day=localDaylight();
    const open=alley||pool?0:day.ambientPower*(1-day.night);
    const sun=open*day.sunPower;
    for(const m of garden)m.color.setHex(day.window).multiplyScalar(.32+1.24*open);
    for(const m of screens)m.color.setHex(alley?0xf7ce95:0xffead2).multiplyScalar(alley?.59:.35+.53*open);
    sunRay.value.fromArray(day.direction);
    sky.value.set(1.03*sun,1.03*sun,sun,open);
    key.color.setHex(0xfff4e1).lerp(new T.Color(day.sun),.41*sun);
    key.intensity=alley?1.19:pool?1.47:1.37+sun*.43;
    fill.color.setHex(alley?0xf4e9dc:0xfff5ed).lerp(new T.Color(day.ambient),.77*open);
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
    if(o.name==="court-guide"||o.name==="return-target"||o.isLine)hidden.push(o);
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
      finish(m,id,sky,sunRay);
    }
  });
  const reflection=createFloorReflection(T,renderer,scene,floor,null,{
    name:"sports-parquet",maxSize:mobile?320:544,strength:alley?1.4:hoops?1.28:1.62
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
      let ready=true;
      for(const m of garden)if(!m.map.image?.width)ready=false;
      if(moved||shifted||minute!==time||ready!==loaded||width!==canvas.width||height!==canvas.height||
        !projection.equals(camera.projectionMatrix)){
        pending=true;loaded=ready;
        projection.copy(camera.projectionMatrix);width=canvas.width;height=canvas.height;
      }
      if(!pending)return;
      visible.length=0;
      for(const item of hidden)if(item.visible){visible.push(item);item.visible=false;}
      try{pending=!reflection.render(camera,true,now,bounds[id][2]);}
      finally{for(const item of visible)item.visible=true;}
      // A rate-limited mirror needs one last frame after play stops.
      return pending;
    },
    dispose(){
      reflection?.dispose();shadow.dispose();
    }
  };
}
