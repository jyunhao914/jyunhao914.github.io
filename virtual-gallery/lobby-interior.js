import {finishMap} from "./arrival-mips.js?v=motion194";
import {skyRadius} from "./highlands.js?v=sky161";
import {lobbyGranite,stripLighting,benchLight} from "./atrium-stone.js?v=light187";
import {roofLighting,lampGLSL} from "./roof-lantern.js?v=lantern143";
import {lobbyLightField} from "./lobby-light-field.js?v=clear153";
import {lowerStairs,buildLowerStairs} from "./lower-stairs.js?v=zen179";
import {indoorPlan,planter} from "./interior-planting.js?v=motion194";
import {upperDisplays,installDisplays} from "./upper-displays.js?v=pass190";
import {atriumLight,cutTravertine} from "./atrium-finish.js?v=glide123";
import {gardenShader,gardenUniformGLSL} from "./garden-lighting.js?v=retry185";
import {buildSkylight} from "./lobby-skylight.js?v=retry185";
import {mountPierLetters} from "./pier-lettering.js?v=pass190";
import {buildSeating,furnitureObstacles} from "./lobby-reception.js?v=pass190";
import {corridor,corridorObstacles,buildCorridorDoor} from "./lobby-corridor.js?v=light187";
import {stairs,buildStairGallery} from "./lobby-stairs.js?v=light187";
import {floorContacts} from "./lobby-contact.js?v=glide123";
import {westWindow} from "./pavilion-envelope.js?v=light187";

// Use the same solid envelope for a walking visitor and a planned route.
function walkingPlan(w,d,obstacles){
  const blocks=obstacles.map(o=>{
    const c=Math.cos(o.yaw||0),s=Math.sin(o.yaw||0),radius=o.radius??0;
    return {...o,c,s,coreX:o.width/2-radius,coreZ:o.depth/2-radius,reach:Math.hypot(o.width,o.depth)/2+.20,safeRadius:radius+.18};
  });
  function clearance(b,x,z){
    const dx=x-b.x,dz=z-b.z,lx=dx*b.c-dz*b.s,lz=dx*b.s+dz*b.c;
    const qx=Math.abs(lx)-b.coreX,qz=Math.abs(lz)-b.coreZ,hx=Math.max(qx,0),hz=Math.max(qz,0),outside=Math.hypot(hx,hz);
    const gap=outside+Math.min(0,Math.max(qx,qz))-b.safeRadius;
    if(gap>=0)return null;
    const localX=Math.sign(lx||1)*(outside>.000001?hx/outside:Number(qx>=qz));
    const localZ=Math.sign(lz||1)*(outside>.000001?hz/outside:Number(qz>qx));
    return {gap,nx:b.c*localX+b.s*localZ,nz:-b.s*localX+b.c*localZ};
  }
  function constrainLobbyStep(fromX,fromZ,toX,toZ){
    const dx=toX-fromX,dz=toZ-fromZ;
    const steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.13));
    let x=fromX,z=fromZ;
    for(let n=0;n<steps;n++){
      let movedX=x+dx/steps,movedZ=z+dz/steps;
      for(const ob of blocks){
        if(Math.abs(movedX-ob.x)>ob.reach||Math.abs(movedZ-ob.z)>ob.reach)continue;
        const contact=clearance(ob,movedX,movedZ);
        if(contact){movedX+=contact.nx*(-contact.gap+.0002);movedZ+=contact.nz*(-contact.gap+.0002);}
      }
      x=movedZ<stairs.top ? movedX : Math.max(-w+.16,Math.min(w-.16,movedX));z=movedZ;
    }
    return {x,z};
  }
  function clearPath(a,b){
    const dx=b.x-a.x,dz=b.z-a.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09));
    for(let i=0;i<=steps;i++){
      const x=a.x+i/steps*dx,z=a.z+i/steps*dz;
      for(const ob of blocks){
        if(Math.abs(x-ob.x)<=ob.reach&&Math.abs(z-ob.z)<=ob.reach&&clearance(ob,x,z)?.gap<-.001)return false;
      }
    }
    return true;
  }
  const guides=[];
  for(const ob of blocks)for(const dx of [-1,1])for(const dz of [-1,1]){
    const lx=dx*(ob.width/2+.24),lz=dz*(ob.depth/2+.24),x=ob.x+lx*ob.c+lz*ob.s,z=ob.z-lx*ob.s+lz*ob.c;
    if(x>(z<stairs.top?stairs.upperLeft:-w)+.20 && x<(z<stairs.top?stairs.upperRight:w)-.20 && z>stairs.upperBack+.28 && z<d-.18 && clearPath({x,z},{x,z}))guides.push({x,z});
  }
  for(const z of [corridor.doorZ,corridor.firstTurn.z,corridor.secondTurn.z])
    for(const offset of [-.65,.65])guides.push({x:corridor.doorX,z:z+offset});
  for(const z of [corridor.vestibuleBack,stairs.lowerWall,stairs.top])
    for(const offset of [-.62,.62])guides.push({x:stairs.centre,z:z+offset});
  // Centre the route through the opening to the west gallery.
  const bay=corridor.rearPortal;
  for(const x of [-.34,1.43])guides.push({x,z:(bay.front+bay.back)/2});
  // Only automatic travel needs waypoints. Test each straight segment against the
  // same inflated masonry and choose the shortest clear route.
  function lobbyRoute(start,end){
    if(clearPath(start,end))return [];
    const nodes=[start,end,...guides],distance=nodes.map(()=>Infinity),prev=nodes.map(()=>-1),done=new Set();
    distance[0]=0;
    while(true){
      let i=-1,short=Infinity;
      for(let j=0;j<nodes.length;j++)if(!done.has(j)&&distance[j]<short){short=distance[j];i=j;}
      if(i<0||i===1)break;
      done.add(i);
      for(let j=1;j<nodes.length;j++){
        if(j===i||done.has(j))continue;
        const cost=short+Math.hypot(nodes[i].x-nodes[j].x,nodes[i].z-nodes[j].z);
        if(cost<distance[j]&&clearPath(nodes[i],nodes[j])){distance[j]=cost;prev[j]=i;}
      }
    }
    if(!Number.isFinite(distance[1]))return null;
    const route=[];
    for(let i=prev[1];i>0;i=prev[i])route.unshift(nodes[i]);
    return route;
  }
  return {constrainLobbyStep,lobbyRoute};
}

// Synchronous previews use the same stages as the visitor entrance.
export function buildLobby(...args){
  const steps=buildLobbyInStages(...args);
  let step;
  do{step=steps.next();}while(!step.done);
  return step.value;
}

// A cancelled entrance closes the delegated iterator before the caller owns
// the lobby. Release partial batches, maps and the light field on that path.
export function* buildLobbyInStages(T,scene,initialDoors,options){
  let release;
  try{
    const lobby=yield* assembleInterior(T,scene,initialDoors,options,dispose=>{release=dispose;});
    release=null;
    return lobby;
  }finally{release?.();}
}

// Coordinates are metres. Exhibit destinations are placed by the navigation controller.
function* assembleInterior(T, scene, initialDoors, {halfWidth,halfDepth,invalidate,finishesQueue,daylight:period,directoryState="loading"}={},onAllocate) {
  const w=halfWidth ?? 5.7, d=halfDepth ?? 5.9, H=4.10;
  const root=new T.Group(), textures=[], materials=[], batches=new Map();
  root.name="lobby-interior";
  scene.add(root);
  let disposed=false,field,releaseDirectory;
  const loading=new T.TextureLoader();
  const world={x:0,z:0,yaw:0};
  const arcRadius=.62,wallNorth=corridor.wallNorth,westStart=-d+1.00,westEnd=d-.34;
  const pitchStart=-5.39,northRoof=6.42;
  function roofHeight(z){
    return H+(northRoof-H)*Math.min(1,Math.max(0,(pitchStart-z)/(pitchStart-wallNorth)));
  }
  const mouth={x:2.70,north:-5.25,south:-.24};
  const rim={x:2.18,north:-4.90,south:-.72,y:5.20};
  // The foyer outlives its garden and every rebuild of the arcade. Keep one
  // copy of each static finish per visit, never share dynamic or artwork maps.
  const finishes=new Map();
  function dispose(){
    if(disposed)return;
    disposed=true;
    batches.clear();finishes.clear();field?.dispose();releaseDirectory?.();
    root.removeFromParent();
    root.traverse(node=>node.geometry?.dispose());
    materials.forEach(mat=>mat.dispose());textures.forEach(tex=>{tex.dispose();tex.image?.close?.();});
  }
  onAllocate(dispose);
  function texture(file,color=true,repeat=true) {
    const key=file+"|"+color+"|"+repeat;
    if(finishes.has(key))return finishes.get(key);
    const tex=finishMap(T,loading,file,new URL("./materials/"+file,import.meta.url).href,finishesQueue,()=>{
      if(disposed)return;
      tex.dispatchEvent({type:"load"});
      invalidate?.();
    },()=>{tex.userData.loadFailed=true;if(!disposed)invalidate?.();});
    if(color)tex.colorSpace=T.SRGBColorSpace;
    if(repeat)tex.wrapS=tex.wrapT=T.RepeatWrapping;
    finishes.set(key,tex);
    textures.push(tex);
    return tex;
  }
  function sharedTexture(file,color){
    const tex=texture(file,color);
    // Keep the sharper filtering used at grazing angles outside.
    tex.anisotropy=Math.max(tex.anisotropy,4);
    return tex;
  }
  function material(type,properties) {
    const mat=new type(properties);
    materials.push(mat);
    return mat;
  }
  const standard=props=>material(T.MeshStandardMaterial,props);
  const plasterMap=texture("plaster-color.webp"),plasterNormal=texture("plaster-normal.webp",false);
  const stoneMap=texture("limestone-color.webp"),stoneNormal=texture("limestone-normal.webp",false);
  const canopy=texture("canopy-light.webp",false);
  const oakMap=texture("boards-color.webp"),oakNormal=texture("boards-normal.webp",false);
  const oak=standard({color:0xe3caab,map:oakMap,normalMap:oakNormal,normalScale:new T.Vector2(.16,.16),roughness:.65});
  const shell=atriumLight(T,texture);
  field=lobbyLightField(T,texture,period,rim);
  const vein=texture("vein-cut-color.webp"),surface=texture("vein-cut-surface.webp",false);
  vein.anisotropy=surface.anisotropy=4;
  const cutStone=(color,roughness)=>standard({color,map:vein,normalMap:surface,normalScale:new T.Vector2(.77,.77),
    roughness,side:T.DoubleSide});
  const wallStone=cutStone(0x908c87,.665);
  const slabMap=texture("directory-granite-color.webp"),slabNormals=texture("directory-granite-normal.webp",false);
  const stone=standard({map:slabMap,normalMap:slabNormals,roughnessMap:texture("directory-granite-rough.webp",false),
    color:0xffffff,metalness:0,roughness:.20});
  slabMap.anisotropy=slabNormals.anisotropy=stone.roughnessMap.anisotropy=4;
  const limestone=cutStone(0x706b64,.60);
  const soffit=standard({map:plasterMap,normalMap:plasterNormal,normalScale:new T.Vector2(.12,.12),color:0x888881,roughness:.91});
  const splay=standard({map:plasterMap,normalMap:plasterNormal,normalScale:new T.Vector2(.085,.085),color:0xb3a48e,roughness:.88,side:T.DoubleSide});
  // Reuse the reading-room walnut scan. The floorboard atlas contains
  // transverse joints, which should never run across a single milled panel.
  const veneer=part=>texture("mount/veneer/walnut_veneer_"+part+".webp",part==="Diffuse");
  const joinery=(name,color)=>{
    const mat=standard({color,map:veneer("Diffuse"),normalMap:veneer("nor_gl"),roughnessMap:veneer("Rough"),
      normalScale:new T.Vector2(.50,.50),roughness:.95});
    mat.name=name;
    return mat;
  };
  const timberVeneer=joinery("reading-niche-veneer",0x837d76);
  const pierStone=standard({map:stoneMap,normalMap:stoneNormal,normalScale:new T.Vector2(.13,.13),color:0xb9b5a5,roughness:.68});
  stone.name="lobby-polished-black-stone";
  const portalStone=cutStone(0x8c8983,.60);
  const innerStone=cutStone(0x96928b,.69);
  const galleryDeck=standard({map:plasterMap,color:0xb1aa9a,roughness:.82});
  const walnut=texture("mount/walnut-color.webp");
  const darkVeneer=joinery("smoked-walnut-veneer",0xa39b95);
  const ribVeneer=joinery("lobby-panel-veneer",0x827972);
  const panelDepth=.082,westPanelX=-w+.035+panelDepth,westSill=3.13;
  const warmCut=standard({color:0xe5b57b,emissive:0xffbc74,emissiveIntensity:1.16,roughness:.70});
  const bronze=standard({color:0x8d7862,metalness:.44,roughness:.47});
  const metal=standard({color:0x706653,metalness:.32,roughness:.57});
  const recess=standard({color:0x403e39,roughness:.92,side:T.DoubleSide});
  const entryZ=-3.08,midZ=(entryZ+wallNorth)/2+.09,entryDepth=.64,head=3.29;
  const rear=corridor.rearPortal,rearMid=(rear.front+rear.back)/2,rearSpan=rear.front-rear.back;
  const returnEnd=wallNorth+.385;
  const galleryLeft=1.10,galleryRight=4.98;
  // Solid plan dimensions drive the section, pedestrian radius and direct-light occlusion.
  const piece=(name,x,z,width,depth,height)=>({name,x,z,width,depth,height,radius:0});
  const piers=[
    piece("lobby-gallery-left-pier",.10,entryZ-entryDepth/2,2.0,entryDepth,head),
    piece("lobby-gallery-right-pier",(galleryRight+w)/2,entryZ-entryDepth/2,w-galleryRight,entryDepth,head),
    piece("lobby-gallery-inner-left",.75,midZ,.64,.69,3.23),
    piece("lobby-gallery-inner-right",5.23,midZ,.81,.69,3.23),
    piece("lobby-gallery-side-wall",.28,(rear.front+entryZ-entryDepth)/2,.28,entryZ-entryDepth-rear.front,3.44),
    piece("lobby-gallery-side-wall",.28,(wallNorth+rear.back)/2,.28,rear.back-wallNorth,3.44),
    piece("lobby-reception-back-wall",(-w+.20)/2,-4.64,w+.20,.21,3.02)
  ];
  const recesses=[{side:-1,start:-2.93,end:1.85,push:.55,top:3.01},
    {side:1,start:-.52,end:2.65,push:.53,top:2.63}];
  const cheeks=recesses.flatMap(b=>[b.start-.085,b.end+.085].map(z=>({x:b.side*(w-b.push/2),z,
    width:b.push+.07,depth:.17,radius:0})));
  const galleryLeaves=[
    piece("lobby-gallery-near-return",.48,entryZ-1.42,.13,1.57,3.15),
    piece("lobby-gallery-mid-return",(w+5.40)/2,midZ-.80,w-5.40,1.84,3.15),
    piece("lobby-gallery-far-return",.51,(rear.back+returnEnd)/2,.13,rear.back-returnEnd,3.15)
  ];
  const {doorLeft,doorRight,doorHead,doorZ,doorX}=corridor;
  const doorSpan=doorRight-doorLeft;
  stone.userData.courseTurn=[doorZ,doorLeft];
  // Metres. The recessed stones and the masonry opening share one datum.
  const directorySlab=piece("lobby-directory-facing",.10,entryZ-.037,1.60,.028,1.85);
  const jambs=[galleryLeft+.026,galleryRight-.026].map(x=>piece("jamb",x,entryZ-.365,.052,.31,head));
  const walls=[...piers,...cheeks,...galleryLeaves,...corridorObstacles(w),...jambs];
  const partitions=walls.slice();
  const pots=[];
  for(const [i,[x,z,scale,tall]] of indoorPlan.entries()){
    const pot=planter(T,root,x,z<stairs.top?stairs.rise:0,z,91+i*1589,scale,tall);
    materials.push(...pot.materials);
    const r=.237*scale;
    pots.push({x,z,width:r*2,depth:r*2,radius:r});
    if((i+1)%3===0)yield;
  }
  walls.push(...pots,...upperDisplays);
  const walk=walkingPlan(w,d,[...walls,directorySlab,...furnitureObstacles]),gardenBays=[];
  // Cut the stair opening out of the west wall's ground contact, too.
  const contacts=walls.filter(o=>!pots.includes(o)).flatMap(o=>{
    if(o===upperDisplays[3]){
      // Navigation stops at the seat edge but the floor continues under it.
      return [-1,1].map(sign=>({x:o.x+sign*.79,z:o.z,width:.18,depth:.46}));
    }
    if(o===upperDisplays[2]||o===upperDisplays[4])return {...o,width:o.width-.12,depth:o.depth-.12};
    if(o.depth<=10 || Math.abs(o.x+o.width*.5-doorLeft)>.001)return o;
    return [[o.z+o.depth*.5,lowerStairs.front],[lowerStairs.back,o.z-o.depth*.5]]
      .map(([front,back])=>({...o,z:(front+back)/2,depth:front-back}));
  });
  const upperLight=roofLighting(texture);
  const clearanceMap=floorContacts(T,w,d,wallNorth,stairs,contacts);
  textures.push(clearanceMap.texture);
  const openingLeft=-w+.81,openingRight=w-.82,northSill=3.19,northHead=5.97;
  const slotDepth=wallNorth-corridor.exterior,outerSill=3.30,outerHead=5.90;
  const pierOcclusion=`float pierVisibility(vec3 o,vec3 r,float limit){
    float light=1.;
    ${[...piers,
       {x:.28,z:rearMid,width:.28,depth:rearSpan,low:rear.head,height:3.44},
       {x:(w-.90)/2,z:entryZ-entryDepth/2,width:w+.90,depth:entryDepth,low:head,height:H+.02},
       {x:(w+.42)/2,z:(wallNorth+entryZ-entryDepth)/2,width:w-.42,depth:entryZ-entryDepth-wallNorth,low:3.23,height:3.54}
      ].map(p=>`{
      vec3 lo=vec3(${(p.x-p.width/2).toFixed(4)},${(p.low??.012).toFixed(4)},${(p.z-p.depth/2).toFixed(4)})-o;
      vec3 hi=vec3(${(p.x+p.width/2).toFixed(4)},${p.height.toFixed(4)},${(p.z+p.depth/2).toFixed(4)})-o;
      vec3 inverseRay=1./(r+mix(vec3(-.00002),vec3(.00002),step(vec3(0.),r)));
      vec3 a=lo*inverseRay,b=hi*inverseRay,t0=min(a,b),t1=max(a,b);
      float entry=max(.032,max(max(t0.x,t0.y),t0.z)),exitT=min(limit,min(min(t1.x,t1.y),t1.z));
      light*=1.-smoothstep(.003,.042,exitT-entry);}`).join("\n")}
    return light;}
    float warmSpot(vec3 p,vec3 n,vec3 fixture,vec3 aim){
      vec3 diff=fixture-p;float d2=max(.03,dot(diff,diff));
      vec3 l=diff*inversesqrt(d2);float cone=dot(-l,normalize(aim-fixture));
      return smoothstep(.70,.94,cone)*max(0.,dot(n,l))/(.55+.32*d2);
    }`;
  const skylightSun=buildSkylight(T,root,{rim,mouth,soffitY:H,halfWidth:w,northWall:wallNorth,
    southWall:d,texture,material,daylight:period});

  // The animated door and its moving shadow share the same travel fraction.
  const frontOpening={value:0};
  function daylight(mat) {
    const patch=mat===stone?shell.floor:mat===soffit?shell.ceiling:mat===galleryDeck?shell.passage:
      mat.map===vein?shell.masonry:[timberVeneer,darkVeneer,ribVeneer].includes(mat)?shell.niches:null;
    mat.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,period.uniforms);
      shader.uniforms.treeShadow={value:canopy};
      shader.uniforms.frontOpening=frontOpening;
      shader.fragmentShader="uniform float frontOpening;\n"+shader.fragmentShader;
      const sideGlass=gardenBays.map(({low,high,sill,head})=>`{
        vec3 source=vec3(${(-w-.23).toFixed(3)},${((sill+head)/2).toFixed(3)},${((low+high)/2).toFixed(3)})-p;
        float dist2=max(.06,dot(source,source)),area=${((high-low)*(head-sill)).toFixed(3)};
        vec3 unit=source*inversesqrt(dist2);
        westSky+=area/(area+dist2)*max(0.,dot(nWorld,unit))*max(0.,-unit.x);
        if(sunTilt.x<-.001){
          float t=(${(-w-.23).toFixed(3)}-p.x)/sunTilt.x;
          vec2 aperture=p.yz+vec2(1.,sunTilt.y)*t;
          float margin=min(min(aperture.x-${sill.toFixed(3)},${head.toFixed(3)}-aperture.x),min(aperture.y-(${low.toFixed(3)}),${high.toFixed(3)}-aperture.y));
          windowLight=max(windowLight,step(.001,t)*smoothstep(-.07,.07,margin));
        }}`).join("\n");
      shader.vertexShader="varying vec3 lobbyPoint;\n"+shader.vertexShader.replace("#include <worldpos_vertex>",
        "#include <worldpos_vertex>\nlobbyPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader=gardenUniformGLSL+(mat===stone?lampGLSL:"")+"varying vec3 lobbyPoint;uniform sampler2D treeShadow;\n"+pierOcclusion+"\n"+skylightSun+"\n"+shader.fragmentShader;
      field.solar(shader);
      const upperBounce=mat===stone?upperLight(shader):"";
      if(patch)shell.install(shader,patch);
      if(mat.map===vein){
        cutTravertine(shader,stoneNormal,stoneMap);
      } else if(mat===stone){
        // Shade after the planar reflection, including at the upper landing.
        shader.uniforms.wallClearance={value:clearanceMap.texture};
        shader.uniforms.clearanceUv={value:clearanceMap.uv};
        shader.fragmentShader="uniform sampler2D wallClearance;uniform vec4 clearanceUv;\n"+shader.fragmentShader.replace(
          "#include <tonemapping_fragment>",`
            vec2 groundUv=(clearanceUv.xy+vec2(lobbyPoint.x,-lobbyPoint.z))*clearanceUv.zw;
            float gapToWall=texture2D(wallClearance,groundUv).r;
            float seal=.32+.68*smoothstep(0.,.072,gapToWall);
            // The shell already applies diffuse occlusion. Keep the
            // skirting contact short so it does not erase the stone grain.
            float contactShadow=.77+.23*smoothstep(0.,.44,gapToWall);
            gl_FragColor.rgb*=seal*contactShadow;
            #include <tonemapping_fragment>`);
        shader.fragmentShader=stripLighting+shader.fragmentShader;
        lobbyGranite(shader,doorZ,doorLeft);
      }else if(mat===oak || mat===timberVeneer || mat===ribVeneer || mat===darkVeneer){
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
          float woodValue=dot(diffuseColor.rgb,vec3(.26,.63,.11));
          diffuseColor.rgb=mix(diffuseColor.rgb,woodValue*vec3(1.28,.98,.76),.63)*1.14;`);
        if(mat===ribVeneer){
          // On the upper west panels the static atlas carries a detached
          // shadow band across empty wall. Use the physical cornice and
          // the soffit above it for the contact term on this face instead.
          const westFace=westPanelX.toFixed(4);
          shader.vertexShader=shader.vertexShader.replace("#include <uv_vertex>",`#include <uv_vertex>
            #ifdef USE_AOMAP
              if(normal.x>.99 && abs(position.x-(${westFace}))<.001 && position.y>${(westSill-.01).toFixed(3)})
                vAoMapUv=vec2(0.);
            #endif`);
          shader.fragmentShader=shader.fragmentShader.replace("#include <aomap_fragment>",`
            #include <aomap_fragment>
            if(abs(lobbyPoint.x-(${westFace}))<.001 && lobbyPoint.y>${(westSill-.01).toFixed(3)}){
              float ledge=max(.0,lobbyPoint.y-${(westSill+.015).toFixed(3)});
              float sideGap=max(.0,lobbyPoint.z+4.51);
              float reveal=(1.-.37*exp(-13.*ledge))*(1.-.28*exp(-8.*sideGap));
              reflectedLight.indirectDiffuse*=reveal;
              reflectedLight.indirectSpecular*=reveal;
            }`);
        }
      }else if(mat===soffit || mat===splay){
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
          "#include <map_fragment>\ndiffuseColor.rgb=mix(diffuse,diffuseColor.rgb,.34);");
      }
      shader.fragmentShader=shader.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 p=lobbyPoint,nWorld=inverseTransformDirection(normal,viewMatrix);
        vec2 sunTilt=gardenRay.xz/max(.15,gardenRay.y);
        float westSky=0.,windowLight=0.;
        ${sideGlass}
        vec2 upperCenter=vec2(0.,${((rim.north+rim.south)/2).toFixed(4)});
        vec2 lowerCenter=vec2(0.,${((mouth.north+mouth.south)/2).toFixed(4)});
        vec2 upperHalf=vec2(${rim.x.toFixed(4)},${((rim.south-rim.north)/2).toFixed(4)});
        vec2 lowerHalf=vec2(${mouth.x.toFixed(4)},${((mouth.south-mouth.north)/2).toFixed(4)});
        vec2 hi=p.xz+sunTilt*(${rim.y.toFixed(4)}-p.y);
        vec2 lo=p.xz+sunTilt*(${H.toFixed(4)}-p.y);
        vec2 freeRay=min(upperHalf-abs(hi-upperCenter),lowerHalf-abs(lo-lowerCenter));
        float pn=.009+.00465*max(0.,${rim.y.toFixed(4)}-p.y)/max(.15,gardenRay.y)
          +.5*fwidth(min(freeRay.x,freeRay.y));
        float beam=smoothstep(-pn,pn,min(freeRay.x,freeRay.y))*step(p.y,${H.toFixed(4)}+.002);
        // Soft branch shadows from the measured park canopy, projected along the same ray as the roof.
        float leaves=texture2D(treeShadow,(hi-upperCenter-movingShade(hi))*vec2(.116,.139)+vec2(.37,.64)).r;
        float dapple=mix(.39,1.,smoothstep(.14,.83,leaves));
        float sunFacing=max(0.,dot(nWorld,normalize(vec3(sunTilt.x,1.,sunTilt.y))));
        vec3 toSky=vec3(upperCenter.x,${rim.y.toFixed(4)},upperCenter.y)-p;
        float sky2=max(.05,dot(toSky,toSky));vec3 skyDir=toSky*inversesqrt(sky2);
        vec2 skyAtMouth=mix(p.xz,upperCenter,clamp((${H.toFixed(4)}-p.y)/max(.08,toSky.y),0.,1.));
        vec2 skyBounds=lowerHalf-abs(skyAtMouth-lowerCenter);
        float skyVisible=smoothstep(-.76,.63,min(skyBounds.x,skyBounds.y));
        float sky=18.22/(sky2+18.22)*skyVisible*max(0.,dot(nWorld,skyDir))*max(0.,skyDir.y);
        vec3 toFloor=vec3(-.85,.04,-1.40)-p;
        float floor2=max(.04,dot(toFloor,toFloor));
        float bounce=max(0.,dot(nWorld,toFloor*inversesqrt(floor2)))/(1.+.12*floor2);
        vec3 toGarden=vec3(${((openingLeft+openingRight)/2).toFixed(3)},${((northSill+northHead)/2).toFixed(3)},${wallNorth.toFixed(3)})-p;
        float garden2=max(.05,dot(toGarden,toGarden));vec3 gardenDir=toGarden*inversesqrt(garden2);
        float gardenFactor=${((openingRight-openingLeft)*(northHead-northSill)).toFixed(3)}/(${((openingRight-openingLeft)*(northHead-northSill)).toFixed(3)}+garden2)*max(0.,dot(nWorld,gardenDir))*max(0.,-gardenDir.z);
        // Test both ends of the rising north reveal, then the lowest point of
        // the opaque pitched roof between a receiver and the slot.
        float northTilt=max(.001,-sunTilt.y);
        float northSun=max(0.,(p.z-(${wallNorth.toFixed(3)}))/northTilt);
        float insideY=p.y+northSun,outsideY=insideY+${slotDepth.toFixed(3)}/northTilt;
        float insideX=p.x+sunTilt.x*northSun,outsideX=insideX+sunTilt.x*${slotDepth.toFixed(3)}/northTilt;
        vec2 slotClear=min(vec2(min(insideX,outsideX)-(${openingLeft.toFixed(3)}),${openingRight.toFixed(3)}-max(insideX,outsideX)),
          vec2(50.));
        float slotMargin=min(min(slotClear.x,slotClear.y),min(min(insideY-${northSill.toFixed(3)},${northHead.toFixed(3)}-insideY),
          min(outsideY-${outerSill.toFixed(3)},${outerHead.toFixed(3)}-outsideY)));
        float lowRoof=p.z<=${pitchStart.toFixed(3)}?1.:1.-smoothstep(${(H-.04).toFixed(3)},${H.toFixed(3)},p.y+(p.z-(${pitchStart.toFixed(3)}))/northTilt);
        windowLight=max(windowLight,step(.001,-sunTilt.y)*smoothstep(-.055,.055,slotMargin)*lowRoof);
        if(sunTilt.y>.001){
          float t=(${d.toFixed(3)}-p.z)/sunTilt.y;
          vec2 entry=p.xy+vec2(sunTilt.x,1.)*t;
          // Trace the ray through the actual portico and both sliding pairs.
          // The low sun enters under the overhang. At noon it shades the glass.
          float distToEave=(3.62-entry.y)*sunTilt.y;
          float pen=.012+.009*max(0.,t);
          float edge=min(3.58-abs(entry.x),min(entry.y,3.36-entry.y));
          float direct=smoothstep(3.48,3.74,distToEave)*smoothstep(-pen,pen,edge);
          float x=abs(entry.x);
          vec2 stile=abs(vec2(x)-mix(vec2(.60,1.80),vec2(3.01),frontOpening));
          float frame=min(abs(stile.x-.593),abs(stile.y-.593));
          float bars=1.-min(1.,.016/pen)*(1.-smoothstep(.006,.008+pen,frame));
          float glazing=mix(.76,1.,smoothstep(-pen,pen,2.40*frontOpening-x));
          windowLight=max(windowLight,step(.001,t)*direct*bars*glazing);
        }
        if(windowLight+beam>.001){
          float passing=pierVisibility(p,vec3(sunTilt.x,1.,sunTilt.y),max(.1,6.5-p.y));
          passing*=sunVisibility(p,nWorld,sunFacing);
          // Diffuse sky remains, while the sharp solar patch disappears under cloud.
          float directSky=1.-.94*smoothstep(.42,.95,gardenWeather.x);
          windowLight*=passing*directSky;
          beam*=passing*directSky*skylightTransmission(p,sunTilt);
        }
        if(p.z<${(-d+1.6).toFixed(3)}){
          sky*=mix(.34,1.,pierVisibility(p,skyDir,sqrt(sky2)));
          gardenFactor*=mix(.25,1.,pierVisibility(p,gardenDir,sqrt(garden2)));
        }
        float wallEdge=min(${w.toFixed(4)}-abs(p.x),min(p.z-(${wallNorth.toFixed(3)}),${d.toFixed(4)}-p.z));
        float actualHead=${H.toFixed(4)}+2.32*clamp((${pitchStart.toFixed(3)}-p.z)/${(pitchStart-wallNorth).toFixed(3)},0.,1.);
        float contact=abs(nWorld.y)>.55 ? wallEdge : min(p.y,actualHead-p.y);
        float ao=mix(.46,1.,smoothstep(-.015,.46,contact));
        vec4 exposureMap=${patch?"shellExposure(p)":"vec4(1.,0.,0.,0.)"};
        // Integrate the visible solid angle of the apertures. The atlas contains
        // no fixed time of day or directional shadows. Preserve the analytic
        // model on moving parts, curved surfaces and during loading.
        float openArea=smoothstep(.08,1.,exposureMap.r);
        float occlusion=mix(1.,.22+.78*exposureMap.r*exposureMap.r,exposureMap.a);
        float openSky=mix(1.,openArea,exposureMap.a);
        sky=mix(sky,1.86*exposureMap.g,exposureMap.a);
        float reflectedSky=(1.48*westSky+gardenFactor*1.57);
        reflectedSky=mix(reflectedSky,exposureMap.b*2.54,exposureMap.a);
        float throughRoof=clamp(windowLight+beam*dapple,0.,1.);
        reflectedLight.directDiffuse*=.27+.19*windowLight+.41*beam*dapple;
        if(p.z> -9.9)
          reflectedLight.directDiffuse*=mix(1.,.54+.46*throughRoof,solarWeight*(1.-smoothstep(3.80,4.46,p.y)));
        // The outdoor sun is also a light in this scene. Its specular lobe
        // must not shine through the ceiling of either enclosed gallery.
        reflectedLight.directSpecular*=p.z<${doorZ.toFixed(3)} ? .0 :
          ${mat===stone?"throughRoof":".15+.85*throughRoof"};
        reflectedLight.indirectDiffuse*=mix(ao*(.55+.17*skyVisible),.31+.23*openArea,exposureMap.a);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(gardenWindow*gardenAmbient*vec3(.76,.91,1.18)*(reflectedSky+sky*3.56)+
          gardenWindow*vec3(1.,.82,.64)*gardenAmbient*bounce*(.56-.32*solarWeight)*openSky+
          gardenSun*gardenSunPower*8.23*atriumBounce(p,nWorld)*occlusion+
          gardenSun*gardenSunPower*sunFacing*(5.42*windowLight+8.23*beam*dapple));
        // The bright limestone apron is a broad, cool secondary source.
        // Its projected solid angle diminishes inside the entrance.
        float setback=${d.toFixed(3)}-p.z;
        vec3 portal=vec3(-.64*p.x,1.56-p.y,setback+1.0);
        float entryFill=max(0.,dot(nWorld,normalize(portal)))*12./(12.+dot(portal,portal))
          *(1.-smoothstep(7.,10.,setback))*smoothstep(-.2,.12,setback);
        vec3 daylightFill=gardenWindow*vec3(.69,.90,1.23)*gardenAmbient*entryFill;
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*daylightFill*(1.36+.29*frontOpening);
        float shelter=(1.-smoothstep(0.,.8,throughRoof))*(1.-gardenNight)*gardenAmbient;
        reflectedLight.indirectDiffuse*=mix(vec3(1.),vec3(.65,.72,.83),shelter);
        // Low warm light from the reading bay and its concealed cove takes over after dusk.
        float bayFalloff=1./(1.+.21*dot(p.xz-vec2(-2.3,-3.),p.xz-vec2(-2.3,-3.)));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.74,.52)*gardenNight*(.18+.62*bayFalloff);
        ${mat===stone?benchLight:""}
        bool inGallery=p.x>.42 && p.z<${(entryZ-entryDepth+.045).toFixed(4)} && p.y<3.54;
        if(inGallery && p.z>=${doorZ.toFixed(3)}){

          // This gallery has its own low ceiling, recessed luminaires and end-wall wash.
          // Its slit view above the ceiling does not act as a light source below it.
          float spots=warmSpot(p,nWorld,vec3(2.15,3.27,-4.35),vec3(1.40,.18,-5.63))+
            warmSpot(p,nWorld,vec3(3.11,3.27,${(midZ-.58).toFixed(3)}),vec3(3.25,.10,${(midZ-1.40).toFixed(3)}))+
            1.25*warmSpot(p,nWorld,vec3(2.77,3.17,${(wallNorth+.77).toFixed(3)}),vec3(2.75,1.38,${wallNorth.toFixed(3)}));
          reflectedLight.directDiffuse*=.41;
          reflectedLight.indirectDiffuse*=.70;
          float footing=smoothstep(.0,.72,p.y);
          float soffitEdge=smoothstep(.0,.45,3.23-p.y);
          float returned=mix(.49,.98,footing*soffitEdge);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.85,.68)*(.30*returned+spots*3.32);
          float wallWash=warmSpot(p,nWorld,vec3(2.72,3.23,-4.35),vec3(5.58,1.42,-5.03))+
            warmSpot(p,nWorld,vec3(2.72,3.23,${(midZ-.58).toFixed(3)}),vec3(.57,1.36,-7.19));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.88,.74)*wallWash*6.4*returned;
        }
        // The black stone continues beneath the glazing. Keep artificial
        // pools in the passage distinct from the near lobby's skylight wash.
        ${mat===stone?`if(p.z<${doorZ.toFixed(3)}){
          float depth=${doorZ.toFixed(3)}-p.z;
          float luminous=smoothstep(.42,8.6,depth);
          float footing=.77+.23*smoothstep(0.,.8,texture2D(wallClearance,(clearanceUv.xy+vec2(p.x,-p.z))*clearanceUv.zw).r);
          reflectedLight.directDiffuse*=2.30*footing;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.06,.89,.68)*(.068+.36*luminous)*footing;
        }
        ${upperBounce}`:""}
        float leftStrip=1.-smoothstep(.10,.69,abs(p.z+4.48));
        float westStrip=1.-smoothstep(.10,.62,abs(p.x+${(w-.064).toFixed(3)}));
        float vertical=smoothstep(2.93,3.08,p.y)*(1.-smoothstep(3.12,4.23,p.y));
        float cove=vertical*max(leftStrip*step(p.x,.34),westStrip*step(-4.62,p.z)*step(p.z,1.96));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.77,.52)*cove*(1.63+1.1*gardenNight);
        // Warm side light from the ceiling slots is strongest on vertical
        // surfaces. Keep the skylight cooler, including its reflected fill.
        ${[wallStone,portalStone,innerStone,timberVeneer,darkVeneer,ribVeneer,limestone].includes(mat)?`
          float baseOcclusion=.54+.46*smoothstep(.0,.24,p.y);
          float corner=mix(${w.toFixed(3)}-abs(p.x),min(abs(p.z+3.08),abs(p.z-5.90)),
            smoothstep(.32,.92,abs(nWorld.x)));
          float localAO=baseOcclusion*(.54+.46*smoothstep(0.,.44,corner))*(.62+.38*smoothstep(.0,.48,actualHead-p.y));
          if(abs(p.x)>5.20 && abs(nWorld.x)>.7){
            vec3 niche=p.x>0. ? vec3(-.52,2.65,2.57) : vec3(-2.93,1.85,2.96);
            float inside=min(min(p.z-niche.x,niche.y-p.z),niche.z-p.y);
            if(inside>-.01){
              float under=exp(-max(0.,niche.z-p.y)*4.2);
              localAO*=.43+.57*smoothstep(.0,.34,inside);
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.76,.5)*under*3.6;
            }
          }
          if(p.z>-3.09){
            float side=sign(p.x);
            float pool=warmSpot(p,nWorld,vec3(side*4.12,4.04,-1.66),vec3(side*5.68,1.36,-1.67))
                      +warmSpot(p,nWorld,vec3(side*4.12,4.04,1.17),vec3(side*5.68,1.43,1.13))
                      +warmSpot(p,nWorld,vec3(side*4.12,4.04,3.77),vec3(side*5.68,1.57,3.87));
            float sideLight=pool*abs(nWorld.x);
            float crownLight=exp(-abs(3.92-p.y)*3.55)*exp(-abs(${w.toFixed(3)}-abs(p.x))*3.);
            float archLight=warmSpot(p,nWorld,vec3(.15,3.92,-1.87),vec3(.04,1.47,-3.1));
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.86,.72)*
              (sideLight*2.64+crownLight*1.53+archLight*1.65);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.50,.64,.82)*gardenAmbient*.37;
          }
          localAO=mix(localAO,1.,exposureMap.a);
          reflectedLight.directDiffuse*=localAO;
          reflectedLight.indirectDiffuse*=localAO;
        `:""}
        ${mat===soffit?`vec2 fromCourt=max(vec2(0.),abs(p.xz-lowerCenter)-lowerHalf);
          float returnGlow=exp(-length(fromCourt)*.65);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.72,.67,.55)*(.06+.46*returnGlow)*gardenAmbient;
          float beamOffset=min(min(abs(p.x+4.53),abs(p.x+2.88)),min(abs(p.x-2.65),abs(p.x-4.63)));
          float downShade=.42+.58*smoothstep(.17,.64,beamOffset);
          reflectedLight.indirectDiffuse*=mix(downShade,1.,exposureMap.a);
          reflectedLight.indirectDiffuse+=vec3(.56,.38,.23)*exp(-abs(abs(p.x)-${(w-.15).toFixed(3)})*4.2);`:""}
        ${patch?`
          // Reconstruct indirect skylight from the static path integrals.
          // Daylight is spectrally cooler than the reflected walnut cove.
          vec3 secondLight=gardenWindow*gardenAmbient*(vec3(.91,.98,1.09)*shellReturn.r+
            vec3(1.36,.87,.57)*shellReturn.g);
          vec3 coveBounce=vec3(1.,.75,.51)*shellReturn.b;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*(secondLight*2.85+coveBounce*(1.19+2.1*gardenNight));
          // Retain diffuse interreflection at corners, with warmer floor bounce
          // below the walnut cladding. Direct light still reaches exposed edges.
          vec3 fillTint=mix(vec3(1.,.84,.71),vec3(1.),smoothstep(.0,2.35,p.y));
          reflectedLight.indirectDiffuse*=mix(fillTint,vec3(1.),occlusion)*occlusion;
          reflectedLight.directDiffuse*=mix(occlusion,1.,.27);
          reflectedLight.indirectSpecular*=occlusion;
          reflectedLight.directSpecular*=.4+.6*occlusion;
        `:""}
        ${mat===splay?`float exposure=smoothstep(${H.toFixed(4)},${rim.y.toFixed(4)},p.y);
          float rimShade=.61+.39*smoothstep(.0,.23,${rim.y.toFixed(4)}-p.y);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.66,.72,.79)*(.29+.71*exposure)*gardenAmbient;
          reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(.62,.49,.33)*sunFacing*(.34+.66*exposure)*gardenSunPower;
          reflectedLight.indirectDiffuse*=rimShade;
          reflectedLight.directDiffuse*=rimShade;`:""}`);
    };
    mat.customProgramCacheKey=()=>"central-court-"+mat.uuid;
  }
  for(const mat of [wallStone,stone,limestone,soffit,splay,oak,pierStone,timberVeneer,portalStone,innerStone,galleryDeck,darkVeneer,ribVeneer])daylight(mat);
  // Unwrap each member in its own frame before batching. Carry the
  // figure across the arrises; leave the seam on the hidden return.
  function layVeneer(geo,width,height,depth,x,y,z,upright=false){
    const {position,normal,uv}=geo.attributes;
    const lengths=[width,height,depth];
    const axis=upright?1:lengths.indexOf(Math.max(...lengths));
    const cross=axis===1?(width>depth?0:2):1,face=3-cross-axis;
    const a=lengths[cross]/2,b=lengths[face]/2;
    const facing=[x,y,z][face]>0?-1:1;
    const seed=x*5.57+y*7.19+z*9.83;
    const offsetU=seed*.61803399%1,offsetV=seed*.38117%1;
    for(let i=0;i<position.count;i++){
      const u=position.getComponent(i,cross),v=facing*position.getComponent(i,face);
      const n=normal.getComponent(i,cross),end=normal.getComponent(i,axis);
      let across=u;
      if(n)across=n*(a+b-v);
      else if(facing*normal.getComponent(i,face)<0)across=2*(a+b)-u;
      const along=end?v:position.getComponent(i,axis);
      uv.setXY(i,offsetU+across/1.24,offsetV+along/(end ? .93 : 2.38));
    }
  }
  function box(wall,mat,width,height,depth,x,y,z,name="") {
    if(Math.min(width,height,depth)<=0)return;
    const key=name||mat;
    let batch=batches.get(key);
    if(!batch){batch={mat,name,pos:[],normal:[],uv:[],index:[]};batches.set(key,batch);}
    const geo=new T.BoxGeometry(width,height,depth);
    const isJoinery=mat===darkVeneer||mat===ribVeneer||mat===timberVeneer;
    if(isJoinery)layVeneer(geo,width,height,depth,x,y,z);
    const {position,normal,uv}=geo.attributes;
    const c=Math.cos(wall.yaw),s=Math.sin(wall.yaw),first=batch.pos.length/3;
    for(let i=0;i<position.count;i++) {
      const u=position.getX(i)+x,v=position.getY(i)+y,n=position.getZ(i)+z;
      const X=wall.x+u*c+n*s,Z=wall.z-u*s+n*c;
      const nx=normal.getX(i),ny=normal.getY(i),nz=normal.getZ(i);
      batch.pos.push(X,v,Z);batch.normal.push(nx*c+nz*s,ny,-nx*s+nz*c);
      const across=Math.abs(nx*c+nz*s)>.5 ? Z : X;
      const metreUv=mat.map===vein,cutStone=mat.map===stoneMap;
      if(mat===stone)batch.uv.push(X/1.20,Z/1.20);
      else if(isJoinery)batch.uv.push(uv.getX(i),uv.getY(i));
      else if(mat===oak)batch.uv.push((Math.abs(ny)>.5 ? Z : v)*.64,X*.26);
      else batch.uv.push(across/(metreUv ? 1 : cutStone ? .86 : 1.96),(Math.abs(ny)>.5 ? Z : v)/(metreUv ? 1 : cutStone ? .64 : 1.96));
    }
    for(const index of geo.index.array) batch.index.push(first+index);
    geo.dispose();
  }
  box(world,stone,2*w+.08,.16,d+.12-wallNorth,0,-.08,(d+.04+wallNorth-.08)/2,"lobby-reflective-black-stone");
  // The level soffit turns up into the stone light well beneath the rooflight.
  const courtMid=(mouth.north+mouth.south)/2,courtDepth=mouth.south-mouth.north;
  const leftSpan=w+.04-mouth.x;
  for(const side of [-1,1])box(world,soffit,leftSpan,.13,courtDepth,side*(mouth.x+leftSpan/2),H+.065,courtMid);
  const northDepth=mouth.north-pitchStart,southDepth=d+.08-mouth.south;
  box(world,soffit,2*w+.08,.13,northDepth,0,H+.065,mouth.north-northDepth/2);
  box(world,soffit,2*w+.08,.13,southDepth,0,H+.065,mouth.south+southDepth/2);

  // At the northern gallery the roof rises towards the high light scoop.
  // The underside, edge and top are independent surfaces of a solid pitched slab.
  const roofLength=pitchStart-wallNorth+.12,roofRise=northRoof-H;
  const pitch=Math.atan2(roofRise,roofLength),slopeLength=Math.hypot(roofLength,roofRise);
  const annexRoof=new T.Mesh(new T.BoxGeometry(2*w+.18,.20,slopeLength+.05),soffit);
  annexRoof.rotation.x=pitch;
  annexRoof.position.set(0,(northRoof+H)/2+.098,(wallNorth+pitchStart)/2-.04);
  annexRoof.name="atrium-pitched-roof";root.add(annexRoof);

  // Solid glulam members run towards the garden and follow the rising soffit. The grain
  // runs along each beam. Both members and their shadows end at the light court.
  const timberPos=[],timberUv=[];
  function timberRun(x,zA,zB,width,depth,tone){
    if(zB-zA<.025)return;
    const bottomA=roofHeight(zA)-depth,bottomB=roofHeight(zB)-depth;
    const shape=[[-width/2,depth],[width/2,depth],[width/2,.012],[width/2-.012,0],[-width/2+.012,0],[-width/2,.012]];
    const front=shape.map(([dx,h])=>[x+dx,bottomA+h+.006,zA]);
    const back=shape.map(([dx,h])=>[x+dx,bottomB+h+.006,zB]);
    function quad(points,vertical){
      for(const j of [0,1,2,0,2,3]){
        const p=points[j];timberPos.push(...p);
        const head=roofHeight(p[2]);
        timberUv.push(tone+(vertical ? head-p[1] : p[0]-x)*.67,.26*p[2]+.09*tone);
      }
    }
    for(let i=0;i<shape.length;i++){
      const j=(i+1)%shape.length;quad([front[i],back[i],back[j],front[j]],i===1 || i===5);
    }
    for(let j=1;j<shape.length-1;j++){
      for(const face of [[front[0],front[j],front[j+1]],[back[0],back[j+1],back[j]]]){
        for(const p of face){timberPos.push(...p);timberUv.push(.12+p[0]-x,roofHeight(p[2])-p[1]);}
      }
    }
  }
  // Four primary timber lines leave a broad, quiet centre. The east pair bears on
  // the stone piers and makes a continuous porch beside the reading bay.
  for(const [i,centre] of [-4.53,-2.88,2.65,4.63].entries()){
    for(const offset of [-.112,.112]){
      const x=centre+offset;
      timberRun(x,wallNorth-.05,pitchStart,.159,.305,.44*i+offset);
      timberRun(x,pitchStart,d+.04,.159,.260,.44*i+offset);
    }
  }
  const beamGeom=new T.BufferGeometry();
  beamGeom.setAttribute("position",new T.Float32BufferAttribute(timberPos,3));beamGeom.setAttribute("uv",new T.Float32BufferAttribute(timberUv,2));beamGeom.computeVertexNormals();
  const beams=new T.Mesh(beamGeom,oak);beams.name="atrium-laminated-oak-beams";root.add(beams);
  // The paired beams bear on a continuous head above the sliding entrance.
  // A shadow gap separates the metal soffit from the glazing channel.
  box(world,darkVeneer,2*w,.365,.21,0,H-.178,d-.09);
  box(world,bronze,2*w,.018,.236,0,H-.358,d-.10);
  box(world,recess,2*w,.085,.19,0,H-.407,d-.085);
  for(const x of [-4.53,-2.88,2.65,4.63]){
    box(world,bronze,.436,.051,.268,x,H-.279,d-.24);
    box(world,metal,.032,.18,.084,x,H-.138,d-.229);
  }
  // Wall-wash light slots and small recessed fittings share the room batches.
  // Their centres match the photometric pools evaluated on the walls above.
  const trackStart=entryZ+.03,trackEnd=d-.22;
  for(const side of [-1,1]){
    const length=trackEnd-trackStart,centre=(trackEnd+trackStart)/2;
    const x=side*(w-.158);
    box(world,recess,.21,.032,length,x,H-.015,centre);
    box(world,bronze,.016,.098,length,side*(w-.258),H-.048,centre);
    box(world,warmCut,.028,.017,length-.04,x,H-.039,centre);
    box(world,metal,.043,.012,length,side*(w-.258),H-.094,centre);
    for(const z of [-1.66,1.17,3.77]){
      box(world,recess,.103,.024,.216,side*4.12,H-.01,z);
      box(world,bronze,.079,.012,.177,side*4.12,H-.026,z);
      box(world,warmCut,.048,.009,.125,side*4.12,H-.035,z);
    }
  }
  // The concave arris is cast in three small bevels, allowing its angled sides to
  // pick up skylight. Above it, the outside of the solid curb meets the roof flashing.
  function ring(width,north,south,h){
    return [[-width,h,south],[-width,h,north],[width,h,north],[width,h,south]];
  }
  const bottom=ring(mouth.x,mouth.north,mouth.south,H);
  const lip=ring(mouth.x-.037,mouth.north+.031,mouth.south-.032,H+.014);
  const bevel=ring(mouth.x-.063,mouth.north+.052,mouth.south-.055,H+.044);
  const crown=ring(rim.x,rim.north,rim.south,rim.y-.045);
  const cap=ring(rim.x+.006,rim.north+.006,rim.south-.006,rim.y);
  const exteriorTop=ring(rim.x+.14,rim.north-.14,rim.south+.14,rim.y);
  const flashing=ring(mouth.x+.14,mouth.north-.14,mouth.south+.14,4.34);
  const wellPos=[],wellUv=[];
  for(const [a,b] of [[bottom,lip],[lip,bevel],[bevel,crown],[crown,cap],[cap,exteriorTop],[exteriorTop,flashing]]){
    for(let i=0;i<4;i++){
      const j=(i+1)%4;
      for(const point of [a[i],a[j],b[j],a[i],b[j],b[i]]){
        wellPos.push(...point);wellUv.push((point[0]+point[2])*.58,point[1]*.58);
      }
    }
  }
  const wellGeometry=new T.BufferGeometry();
  wellGeometry.setAttribute("position",new T.Float32BufferAttribute(wellPos,3));wellGeometry.setAttribute("uv",new T.Float32BufferAttribute(wellUv,2));wellGeometry.computeVertexNormals();
  const lightCourt=new T.Mesh(wellGeometry,splay);lightCourt.name="atrium-open-sky-court";root.add(lightCourt);
  // Two continuous dark stone returns enclose the annex. The large gap between
  // them on the north wall frames an off-axis clerestory.
  const cornerZ=wallNorth+arcRadius;
  const eastPath=[[w,d+.06],[w,pitchStart],[w,cornerZ]];
  for(let j=1;j<=16;j++){
    const t=Math.PI*j/32;eastPath.push([w-arcRadius+arcRadius*Math.cos(t),cornerZ-arcRadius*Math.sin(t)]);
  }
  eastPath.push([openingRight,wallNorth]);
  const westPath=[[openingLeft,wallNorth],[-w+arcRadius,wallNorth]];
  for(let j=1;j<=16;j++){
    const t=Math.PI*j/32;westPath.push([-w+arcRadius-arcRadius*Math.sin(t),cornerZ-arcRadius*Math.cos(t)]);
  }
  westPath.push([-w,pitchStart],[-w,westStart]);
  function stoneReturn(path){
    const offsets=[0],tangents=[];
    for(let i=1;i<path.length;i++){
      const dx=path[i][0]-path[i-1][0],dz=path[i][1]-path[i-1][1],len=Math.hypot(dx,dz);
      offsets.push(offsets[i-1]+len);tangents.push([dx/len,dz/len]);
    }
    const northVertex=path.findIndex(q=>Math.abs(q[1]-wallNorth)<.0001);
    const panelOrigin=path[northVertex][0]+offsets[northVertex];
    function band(mat,low,high,name){
      const pos=[],norm=[],uv=[],indices=[];
      for(let i=0;i<path.length;i++){
        const a=tangents[Math.max(0,i-1)],b=tangents[Math.min(i,tangents.length-1)];
        const len=Math.hypot(a[0]+b[0],a[1]+b[1]),nx=(a[1]+b[1])/len,nz=-(a[0]+b[0])/len;
        const top=roofHeight(path[i][1]);const botY=typeof low==="number"?low:low(top),topY=typeof high==="number"?high:high(top);
        for(const h of [botY,topY]){
          pos.push(path[i][0],h,path[i][1]);norm.push(nx,0,nz);uv.push(panelOrigin-offsets[i],h);
        }
        if(i){const k=i*2;indices.push(k-2,k-1,k+1,k-2,k+1,k);}
      }
      const geo=new T.BufferGeometry();geo.setAttribute("position",new T.Float32BufferAttribute(pos,3));
      geo.setAttribute("normal",new T.Float32BufferAttribute(norm,3));geo.setAttribute("uv",new T.Float32BufferAttribute(uv,2));geo.setIndex(indices);
      const mesh=new T.Mesh(geo,mat);mesh.name=name;root.add(mesh);
    }
    band(limestone,-.016,.118,"atrium-mineral-base");
    band(recess,.118,.135,"atrium-wall-reveal");
    band(wallStone,.135,top=>top-.026,"atrium-curved-mineral-wall");
    band(recess,top=>top-.026,top=>top+.010,"atrium-soffit-reveal");
  }
  stoneReturn(eastPath);stoneReturn(westPath);
  const northWall={x:0,z:wallNorth,yaw:0},frontage=openingRight-openingLeft,windowX=(openingRight+openingLeft)/2;
  // The upper clerestory stays independent of the door opening below. Its
  // half-metre reveal lets light into the high roof above the gallery ceiling.
  const exterior=wallNorth-slotDepth,frontZ=wallNorth;
  // Both jambs, the sloping sill and the rising soffit are actual opaque solids.
  // Indoor and outdoor faces have different sill heights, leaving an open light shaft.
  const slotP=[],slotUV=[];
  function slotQuad(a,b,c,e){
    for(const v of [a,b,c,a,c,e]){slotP.push(...v);slotUV.push(v[0],v[1]+.31*v[2]);}
  }
  function cross(z,low,high,left=openingLeft,right=openingRight){
    slotQuad([left,low,z],[right,low,z],[right,high,z],[left,high,z]);
  }
  for(const [z,sill,head] of [[frontZ,northSill,northHead],[exterior,outerSill,outerHead]]){
    cross(z,0,doorHead,openingLeft,doorLeft);
    if(doorRight<openingRight)cross(z,0,doorHead,doorRight,openingRight);
    cross(z,doorHead,sill);
    cross(z,head,northRoof+.02);
  }
  // The passage side walls already form both jambs through this opening.
  slotQuad([doorLeft,doorHead,frontZ],[doorRight,doorHead,frontZ],
    [doorRight,doorHead,exterior],[doorLeft,doorHead,exterior]);
  for(const [low,high] of [[northSill,outerSill],[northHead,outerHead]]){
    slotQuad([openingLeft,low,frontZ],[openingRight,low,frontZ],[openingRight,high,exterior],[openingLeft,high,exterior]);
  }
  for(const x of [openingLeft,openingRight]){
    slotQuad([x,northSill,frontZ],[x,northHead,frontZ],[x,outerHead,exterior],[x,outerSill,exterior]);
  }
  const slotGeometry=new T.BufferGeometry();slotGeometry.setAttribute("position",new T.Float32BufferAttribute(slotP,3));
  slotGeometry.setAttribute("uv",new T.Float32BufferAttribute(slotUV,2));slotGeometry.computeVertexNormals();
  const endWall=new T.Mesh(slotGeometry,wallStone);endWall.name="atrium-north-wall-and-reveal";root.add(endWall);
  // The north clerestory is above the occupied zone. At this height the
  // chamfered sill and external shades intercept direct sun but admit diffuse sky.
  box(northWall,limestone,frontage+.055,.11,.69,windowX,northSill-.043,-.23);
  box(northWall,bronze,frontage,.028,.13,windowX,northSill-.104,.027);
  for(let i=0;i<=5;i++){
    const x=openingLeft+(openingRight-openingLeft)*i/5;
    box(northWall,metal,.047,outerHead-outerSill,.087,x,(outerSill+outerHead)/2,-slotDepth+.019);
  }
  for(const y of [5.22,5.62,5.91])box(northWall,metal,frontage-.06,.032,.25,windowX,y,-slotDepth-.065);
  const glassFinish=material(T.MeshBasicMaterial,{transparent:true,color:0x97a8a1,opacity:.10,side:T.DoubleSide,depthWrite:false});
  const glass=new T.Mesh(new T.PlaneGeometry(frontage-.02,outerHead-outerSill),glassFinish);
  glass.position.set(windowX,(outerHead+outerSill)/2,exterior);glass.name="atrium-north-clerestory-glass";root.add(glass);

  // A trabeated opening bears on two broad masonry walls. The contrasting, deep
  // reveal continues into a genuinely walkable secondary bay at the north end.
  const signY=1.57,pocketDepth=.085,perimeterJoint=.014;
  for(const b of piers){
    if(b===piers[0]){
      const openingW=directorySlab.width+2*perimeterJoint;
      const openingH=directorySlab.height+2*perimeterJoint;
      const shoulder=(b.width-openingW)/2,lipZ=entryZ-pocketDepth/2;
      box(world,portalStone,b.width,b.height,b.depth-pocketDepth,b.x,b.height/2,b.z-pocketDepth/2,b.name);
      for(const side of [-1,1])
        box(world,portalStone,shoulder,b.height,pocketDepth,b.x+side*(openingW+shoulder)/2,b.height/2,lipZ);
      const sill=signY-openingH/2,lintel=signY+openingH/2;
      box(world,portalStone,openingW,sill,pocketDepth,b.x,sill/2,lipZ);
      box(world,portalStone,openingW,b.height-lintel,pocketDepth,b.x,(b.height+lintel)/2,lipZ);
      box(world,recess,openingW,openingH,.003,b.x,signY,entryZ-pocketDepth+.0015);
      continue;
    }
    const mat=b.name.includes("reception")?darkVeneer:b.name.includes("inner")?innerStone:portalStone;
    box(world,mat,b.width,b.height,b.depth,b.x,b.height/2,b.z,b.name);
  }
  const beamWidth=w+.90,beamMid=(w-.90)/2;
  box(world,portalStone,beamWidth,H-head+.015,entryDepth,beamMid,(H+head)/2,entryZ-entryDepth/2,"lobby-gallery-stone-lintel");
  const headerHeight=.355,joint=.009;
  const headerY=signY+(directorySlab.height-headerHeight)/2;
  // Brushed bronze surround, recessed dark backing and raised inlaid glyphs.
  const s=directorySlab;
  const metalCase=standard({color:0xa78956,roughness:.37,metalness:.51});
  const enamel=standard({color:0x263331,roughness:.54,metalness:.22});
  box(world,metalCase,s.width,s.height,s.depth,s.x,signY,s.z-.005,"lobby-guide-surround");
  box(world,enamel,s.width-.027,s.height-.027,.009,s.x,signY,s.z+.009,"lobby-guide-panel");
  box(world,metalCase,s.width-.19,.006,.002,s.x,headerY-headerHeight/2,s.z+.014);
  const portalFrame=standard({color:0x433d37,metalness:.28,roughness:.44});
  // Flush lintel and folded bronze reveals connect the rear hanging bay
  // without interrupting the stone floor or blocking the door with joinery.
  box(world,portalStone,.28,3.44-rear.head,rearSpan,.28,(3.44+rear.head)/2,rearMid,"lobby-gallery-side-wall");
  box(world,portalFrame,.302,.032,rearSpan,.28,rear.head-.016,rearMid);
  box(world,warmCut,.021,.004,rearSpan-.18,.29,rear.head-.034,rearMid);
  for(const [z,side] of [[rear.front,-1],[rear.back,1]]){
    box(world,portalFrame,.302,rear.head-.032,.022,.28,(rear.head-.032)/2,z+side*.011);
    box(world,bronze,.014,rear.head-.032,.008,.29,(rear.head-.032)/2,z+side*.026);
  }
  for(const b of piers.slice(0,2)){
    box(world,recess,b.width,.072,.017,b.x,.036,entryZ+.003);
    box(world,bronze,b.width,.008,.022,b.x,.074,entryZ+.003);
    const innerX=b.x<1 ? galleryLeft : galleryRight;
    box(world,recess,.015,.072,entryDepth,innerX,.036,entryZ-entryDepth/2);
    box(world,bronze,.021,.008,entryDepth,innerX,.074,entryZ-entryDepth/2);
  }
  for(const x of [galleryLeft+.026,galleryRight-.026]){
    box(world,portalFrame,.052,head,.31,x,head/2,entryZ-.365);
  }
  box(world,portalFrame,galleryRight-galleryLeft,.050,.31,(galleryRight+galleryLeft)/2,head-.022,entryZ-.365);
  for(const side of [-1,1]){
    const x=side<0?galleryLeft:galleryRight;
    box(world,bronze,.014,head-.07,.022,x-side*.045,(head-.07)/2,entryZ-.203);
  }
  box(world,bronze,galleryRight-galleryLeft-.066,.013,.024,(galleryRight+galleryLeft)/2,head-.045,entryZ-.203);
  // Slabs stop at the recessed service channel. Light sources and their shields
  // are modelled inside the recess instead of drawing bright marks onto the ceiling.
  const start=entryZ-entryDepth+.006,run=start-wallNorth,mid=(start+wallNorth)/2;
  const slotX=2.72,slotWidth=.175;
  for(const [left,right,name] of [[.41,slotX-slotWidth/2,"lobby-gallery-ceiling"],[slotX+slotWidth/2,w+.015,"lobby-gallery-ceiling-east"]]){
    box(world,galleryDeck,right-left,.19,run,(left+right)/2,3.325,mid,name);
  }
  // The high window starts at 3.19 m, below the 3.23 m underside of
  // the gallery ceiling. Close the joint on the gallery side only, leaving
  // the daylight path to the upper room clear behind the ceiling.
  const upstand=3.23-northSill+.038;
  box(world,innerStone,openingRight-.42,upstand,.025,(openingRight+.42)/2,northSill+upstand/2-.012,wallNorth+.014,"lobby-gallery-closure");
  const channel=standard({color:0x292724,metalness:.33,roughness:.51});
  box(world,channel,slotWidth+.015,.031,run,slotX,3.395,mid,"gallery-track-liner");
  for(const side of [-1,1]){
    const x=slotX+side*slotWidth/2;
    box(world,channel,.007,.156,run,x,3.308,mid,"gallery-track-liner");
    box(world,channel,.019,.006,run,x,3.228,mid,"gallery-track-liner");
    box(world,bronze,.004,.003,run,x-side*.006,3.224,mid,"gallery-track-edge");
  }
  for(const z of [start-.009,wallNorth+.009])
    box(world,channel,slotWidth,.158,.018,slotX,3.307,z,"gallery-track-liner");
  box(world,innerStone,4.03,.151,.36,2.97,3.1555,midZ,"lobby-gallery-secondary-header");
  const lampPositions=[-4.35,midZ-.58,wallNorth+.77];
  const downGeometry=new T.CylinderGeometry(.045,.045,.006,24);
  for(const [i,z] of lampPositions.entries()){
    // Shroud the warm lens with the lip of the lamp can. A grazing view
    // sees the dark sleeve; a visitor directly below sees the full emitter.
    const can=new T.Mesh(new T.LatheGeometry([
      new T.Vector2(.043,0),new T.Vector2(.056,0),new T.Vector2(.06,.004),
      new T.Vector2(.06,.096),new T.Vector2(.045,.096),new T.Vector2(.045,.008),
      new T.Vector2(.043,0)
    ],24),channel);
    can.position.set(slotX,3.245,z);can.name="gallery-track-baffle";root.add(can);
    box(world,channel,.052,.055,.072,slotX,3.357,z,"gallery-track-liner");
    const lamp=new T.Mesh(i===0?downGeometry:downGeometry.clone(),warmCut);
    lamp.position.set(slotX,3.255,z);lamp.name="lobby-gallery-downlight";root.add(lamp);
  }
  // Finite projecting wall leaves catch the light down the corridor and produce
  // occluding edges that a visitor passes in sequence over one continuous floor.
  for(const [i,leaf] of galleryLeaves.entries()){
    const finish=[innerStone,darkVeneer,ribVeneer][i],edgeX=leaf.x+(leaf.x<2 ? 1 : -1)*(leaf.width/2-.011);
    box(world,finish,leaf.width,leaf.height,leaf.depth,leaf.x,leaf.height/2,leaf.z,leaf.name);
    box(world,bronze,.022,3.12,.028,edgeX,1.57,leaf.z+(leaf.depth-.028)/2);
  }
  // The passage beyond the glazing narrows at a deep stone reveal, then
  // changes axis again before turning out of sight. All reveals have returns.
  const {firstTurn,secondTurn,vestibuleBack,nearHead,farHead,farLeft,farRight}=corridor;
  const vestibuleWalls=standard({map:plasterMap,normalMap:plasterNormal,
    normalScale:new T.Vector2(.16,.16),color:0xbcb4a4,roughness:.88});
  const passageStone=standard({map:stoneMap,normalMap:stoneNormal,
    normalScale:new T.Vector2(.15,.15),color:0xaaa08d,roughness:.72});
  const ceilingFinish=standard({map:plasterMap,normalMap:plasterNormal,
    normalScale:new T.Vector2(.09,.09),color:0x989082,roughness:.86});
  const jambFinish=standard({color:0x34312d,metalness:.41,roughness:.43});
  const pullFinish=standard({color:0xb6a188,metalness:.59,roughness:.33});
  const lightLens=standard({color:0xdec9aa,emissive:0xffdda6,
    emissiveIntensity:1.18,roughness:.58});
  const floorName="lobby-reflective-black-stone";
  const floorStart=wallNorth-.08;
  box(world,stone,doorSpan+.16,.16,floorStart-secondTurn.z,doorX,-.08,(floorStart+secondTurn.z)/2,floorName);
  box(world,stone,farRight-farLeft+.16,.16,secondTurn.z-vestibuleBack,(farLeft+farRight)/2,-.08,
    (secondTurn.z+vestibuleBack)/2,floorName);

  function wallRun(left,right,front,back,height,mat){
    for(const side of [-1,1]){
      const x=side<0?left:right;
      const runs=side<0 && left===doorLeft ? [[front,lowerStairs.front],[lowerStairs.back,back]] : [[front,back]];
      for(const [a,b] of runs){
        const length=a-b,mid=(a+b)/2;
        box(world,mat,.17,height,length,x+side*.085,height/2,mid,"lobby-glass-vestibule-side");
        box(world,jambFinish,.022,.065,length,x-side*.005,.032,mid);
        // Timber cornice and narrow shadow line carried around each turn.
        box(world,ribVeneer,.064,.09,length,x-side*.027,height-.047,mid,"lobby-cypress-reveals");
        box(world,ribVeneer,.019,.04,length,x-side*.008,.085,mid,"lobby-cypress-reveals");
      }
    }
  }
  buildLowerStairs(T,root,{box:box.bind(null,world),standard,material,textures,vein,surface,stoneMap,stoneNormal,
    walnut:oakMap,walnutNormal:oakNormal,jambFinish,lightLens});
  wallRun(doorLeft,doorRight,doorZ,secondTurn.z-.10,nearHead,vestibuleWalls);
  // The foyer reveal already closes the last 16 cm of both walls.
  wallRun(farLeft,farRight,secondTurn.z-.10,vestibuleBack+.16,farHead,passageStone);

  function reveal({z,left,right,head,depth},outerLeft,outerRight,ceiling,name){
    for(const [a,b] of [[outerLeft,left],[right,outerRight]])
      box(world,passageStone,b-a,head,depth,(a+b)/2,head/2,z,name);
    box(world,passageStone,outerRight-outerLeft,ceiling-head,depth,
      (outerRight+outerLeft)/2,(head+ceiling)/2,z,name);
    for(const x of [left,right]){
      box(world,jambFinish,.017,head-.016,.042,x,head/2,z+depth/2+.005);
      box(world,ribVeneer,.067,head,.034,x+(x===left?-.05:.05),head/2,z+depth/2+.012,"lobby-cypress-reveals");
    }
  }
  reveal(firstTurn,doorLeft,doorRight,nearHead,"lobby-vestibule-first-reveal");
  reveal(secondTurn,doorLeft,farRight,farHead,"lobby-vestibule-second-reveal");
  yield;
  const upperWall=buildStairGallery(T,root,corridor,{box:box.bind(null,world),standard,stone,floorName,plasterMap,plasterNormal,
    stoneMap,stoneNormal,jambFinish,lightLens,darkVeneer,oakMap,bronze,material,textures,period});

  const sculptures=installDisplays(T,root,{box:box.bind(null,world),standard,stoneMap,stoneNormal,walnut,bronze,metal,warmCut,
    recess,texture,rise:stairs.rise,period,textures});
  function ceilingBay(left,right,front,back,height,trackX){
    const length=front-back,mid=(front+back)/2,halfSlot=.067;
    for(const [a,b] of [[left,trackX-halfSlot],[trackX+halfSlot,right]])
      box(world,ceilingFinish,b-a,.15,length,(a+b)/2,height+.075,mid,"lobby-glass-vestibule-ceiling");
    box(world,jambFinish,2*halfSlot,.027,length,trackX,height+.076,mid);
    for(const x of [trackX-halfSlot,trackX+halfSlot])
      box(world,jambFinish,.011,.073,length,x,height+.036,mid);
    for(const z of [front-.016,back+.016])
      box(world,jambFinish,2*halfSlot,.07,.032,trackX,height+.035,z);
  }
  ceilingBay(doorLeft,doorRight,doorZ,firstTurn.z+.22,nearHead,doorX-.33);
  ceilingBay(doorLeft,doorRight,firstTurn.z+.22,secondTurn.z+.25,nearHead,doorX+.18);
  ceilingBay(farLeft,farRight,secondTurn.z+.25,vestibuleBack,farHead,3.82);
  box(world,ceilingFinish,.136,.15,.16,3.82,farHead+.075,vestibuleBack+.08);
  const backlight=standard({color:0xd5ac7a,emissive:0xeec896,emissiveIntensity:1.1,roughness:.6});
  for(const [z,x] of [[firstTurn.z,firstTurn.left],[secondTurn.z,secondTurn.left]])
    box(world,backlight,.018,2.45,.065,x+.007,1.31,z-.09,"passage-reveal-light");
  const lensGeometry=new T.CylinderGeometry(.038,.038,.009,20);
  const canGeometry=new T.CylinderGeometry(.053,.050,.052,18);
  // Coherent patches of luminance under real recessed fixtures guide the eye
  // along the stone, across each opening, and towards the lateral turn.
  const fixtures=[
    {x:doorX-.33,z:exterior-1.30,h:nearHead,power:19,aim:[doorLeft+.85,.02,-2.14]},
    {x:doorX-.33,z:exterior-4.03,h:nearHead,power:27,aim:[doorRight-.49,.82,-4.62]},
    {x:doorX-.33,z:exterior-6.00,h:nearHead,power:23,aim:[doorLeft+.92,.03,-6.68]},
    {x:doorX+.18,z:exterior-8.10,h:nearHead,power:31,aim:[doorX+.37,.13,-8.85]},
    {x:3.82,z:exterior-10.43,h:farHead,power:49,aim:[4.63,.25,-11.57]}
  ];
  for(const [i,f] of fixtures.entries()){
    const housing=new T.Mesh(i===0?canGeometry:canGeometry.clone(),jambFinish);
    housing.position.set(f.x,f.h+.039,f.z);root.add(housing);
    const lens=new T.Mesh(i===0?lensGeometry:lensGeometry.clone(),lightLens);
    lens.position.set(f.x,f.h+.010,f.z);root.add(lens);
    const pool=new T.SpotLight(0xffe6c4,f.power,5.25,.73,.86,2);
    pool.name="aisle-optic";
    pool.position.set(f.x,f.h-.018,f.z);
    pool.target.position.set(f.aim[0],f.aim[1],exterior+f.aim[2]);
    root.add(pool,pool.target);
  }

  // The low-iron glass shows the space beyond through nearly clear normal
  // incidence. At a slant it picks up the real corridor's ceiling light axis.
  const glassMat=material(T.ShaderMaterial,{
    transparent:true,depthWrite:false,side:T.DoubleSide,
    uniforms:{glassImage:{value:null},glassProjection:{value:new T.Matrix4()},mirrorBlend:{value:0},
      corridorNear:{value:start},corridorFar:{value:doorZ},lightAxis:{value:slotX}},
    vertexShader:`varying vec3 doorPoint;
      void main(){vec4 point=modelMatrix*vec4(position,1.);doorPoint=point.xyz;
        gl_Position=projectionMatrix*viewMatrix*point;}`,
    fragmentShader:`varying vec3 doorPoint;
      uniform float corridorNear, corridorFar, lightAxis, mirrorBlend;
      uniform sampler2D glassImage;
      uniform mat4 glassProjection;
      void main(){
        vec3 sight=normalize(cameraPosition-doorPoint);
        float fresnel=.04+.96*pow(1.-abs(sight.z),5.);
        vec3 reflected=reflect(-sight,vec3(0.,0.,1.));
        float ceilingT=(3.29-doorPoint.y)/max(.002,reflected.y);
        vec3 ceilingHit=doorPoint+reflected*ceilingT;
        float highlight=smoothstep(.005,.08,reflected.y)*
          (1.-smoothstep(.015,.13,abs(ceilingHit.x-lightAxis)))*
          step(corridorFar,ceilingHit.z)*step(ceilingHit.z,corridorNear);
        vec3 coolGlass=mix(vec3(.065,.11,.098),vec3(.29,.35,.34),smoothstep(-.12,.63,reflected.y));
        vec3 colour=mix(coolGlass,vec3(.95,.80,.58),highlight*.85);
        // Two air/glass interfaces. Retain a small fallback for distant
        // glazing and a soft highlight on the fine polished edges.
        float opacity=.035+.71*fresnel+highlight*.24;
        if(mirrorBlend>.001){
          vec4 q=glassProjection*vec4(doorPoint,1.);
          vec2 st=.5+.5*q.xy/max(.001,q.w);
          vec2 edge=min(st,1.-st);
          float blend=mirrorBlend*smoothstep(.0,.022,min(edge.x,edge.y));
          vec3 view=texture2D(glassImage,st).rgb;
          colour=mix(colour,view*vec3(.94,.99,.98)+.042*coolGlass,blend);
          opacity=mix(opacity,min(.77,2.*fresnel/(1.+fresnel)+.031),blend);
        }
        gl_FragColor=vec4(colour,opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  // The far ceiling track and the near one are deliberately offset.
  // Finish the 25 cm drop with a single lintel over the sliding rail.
  const fasciaLow=doorHead+.008,fasciaTop=3.231;
  box(world,innerStone,doorSpan+.024,fasciaTop-fasciaLow,.078,
    doorX,(fasciaTop+fasciaLow)/2,doorZ+.039,"vestibule-track-fascia");
  box(world,jambFinish,doorSpan+.038,.023,.088,doorX,fasciaLow+.008,doorZ+.042);
  box(world,bronze,doorSpan+.024,.006,.009,doorX,fasciaLow+.024,doorZ+.079);
  box(world,jambFinish,doorSpan,.085,.25,doorX,doorHead-.031,doorZ-.057);
  box(world,jambFinish,doorSpan,.012,.24,doorX,.006,doorZ-.057);
  const corridorDoor=buildCorridorDoor(T,root,{
    glass:glassMat,metal:jambFinish,pull:pullFinish,
    vestibuleWalls,passageStone,ceilingFinish,box:box.bind(null,world),lightLens,
    frit:material(T.MeshBasicMaterial,{color:0xe5e0d6,transparent:true,opacity:.55,side:T.DoubleSide,depthWrite:false}),
    sensor:material(T.MeshBasicMaterial,{visible:false})
  });

  field.receive(stone,"lobbyPoint",true);
  field.receive(upperWall,"bayPos");
  field.receive(vestibuleWalls,"passagePoint");

  // The open bay carries the timber rhythm of the entrance above the seat.
  const warmPiers=(length,place)=>{
    const pitch=.32,margin=.014;let pos=0;
    while(pos<length-.04){
      const span=Math.min(pitch,length-pos);
      place(pos+span/2,span-margin,panelDepth,ribVeneer);
      pos+=span;
    }
  };
  const upperHeight=H-3.02,upperMid=(H+3.02)/2;
  box(world,darkVeneer,w+.19,upperHeight,.10,(-w+.19)/2,upperMid,-4.65);
  warmPiers(w+.17,(offset,span,deep,mat)=>box(world,mat,span,upperHeight-.045,deep,-w+offset,upperMid,-4.59+deep/2));
  box(world,bronze,w+.17,.10,.26,(-w+.17)/2,3.015,-4.49);
  box(world,warmCut,w+.05,.014,.024,(-w+.17)/2,3.045,-4.48);
  warmPiers(6.48,(offset,span,deep,mat)=>box(world,mat,deep,H-westSill,span,westPanelX-deep/2,(H+westSill)/2,-4.57+offset));
  box(world,bronze,.22,.081,6.5,-w+.094,3.105,-1.34);
  box(world,warmCut,.023,.014,6.32,-w+.115,3.136,-1.34);
  // Cabinet-height side niches leave a service route in front of the joinery.
  // The full-depth cheeks and the overhead return are continuous with the side walls.
  for(const b of recesses){
    const span=b.end-b.start,mid=(b.start+b.end)/2,faceX=b.side*(w-.054);
    const label=b.side<0?"lobby-reception-recess":"lobby-reading-recess";
    const skin=new T.BoxGeometry(.10,b.top-.13,span);
    layVeneer(skin,.10,b.top-.13,span,faceX,(b.top+.13)/2,mid,true);
    const back=new T.Mesh(skin,b.side<0?darkVeneer:timberVeneer);back.position.set(faceX,(b.top+.13)/2,mid);back.name=label;root.add(back);
    const panels=Math.max(2,Math.round(span/.72));
    for(let i=1;i<panels;i++)box(world,bronze,.018,b.top-.21,.009,faceX-b.side*.056,(b.top+.14)/2,b.start+span*i/panels);
    const innerX=b.side*(w-b.push/2);
    for(const z of [b.start-.085,b.end+.085]){
      box(world,wallStone,b.push+.07,b.top,.17,innerX,b.top/2,z);
      box(world,bronze,.019,b.top-.10,.055,b.side*(w-b.push-.028),(b.top-.10)/2+.05,z);
    }
    box(world,timberVeneer,b.push+.09,.125,span+.34,innerX,b.top+.010,mid);
    box(world,recess,.114,.016,span-.04,innerX,b.top-.055,mid);
    box(world,warmCut,.022,.008,span-.11,innerX,b.top-.065,mid);
    box(world,bronze,.025,.045,span+.32,b.side*(w-b.push-.030),b.top+.073,mid);
  }

  const westWall={x:-w,z:0,yaw:Math.PI/2},southWall={x:0,z:d,yaw:Math.PI};
  function windowBand(wall,left,right,lower,upper,numBays){
    const wide=right-left,mid=(left+right)/2;
    box(wall,limestone,wide+.04,.058,.32,mid,lower-.015,-.12);
    box(wall,metal,wide,.026,.061,mid,lower+.008,-.20);
    box(wall,metal,wide,.035,.068,mid,upper-.016,-.20);
    for(let k=0;k<=numBays;k++){
      const post=left+wide*k/numBays;
      box(wall,metal,.031,upper-lower,.066,post,(upper+lower)/2,-.20);
    }
  }
  function westPanel(start,end,low,high,thickness=.28){
    box(westWall,wallStone,end-start,high-low,thickness,-(start+end)/2,(low+high)/2,-thickness/2);
  }
  // High, deeply set west lights admit a grazing band without turning the hall
  // into a second glazed room. The changing sill depth is evident when walking.
  // The north end now backs onto the solid side wing. Only the garden end
  // has sky exposure. Its glazing and actual cladding share the same aperture.
  const westLights=[[d+westWindow.start,d+westWindow.end,westWindow.sill,westWindow.head]];
  let previous=westStart;
  for(const [start,end,sillHeight,gardenHead] of westLights){
    westPanel(previous,start,0,H+.015,.45);
    const wide=end-start,mid=(start+end)/2;
    westPanel(start,end,0,sillHeight,.52);
    westPanel(start,end,gardenHead,H+.015,.52);
    windowBand(westWall,-end,-start,sillHeight,gardenHead,2);
    const pane=new T.Mesh(new T.PlaneGeometry(wide,gardenHead-sillHeight),glassFinish);
    pane.name="lobby-west-window";
    pane.rotation.y=Math.PI/2;
    pane.position.set(-w-.216,(sillHeight+gardenHead)/2,mid);
    root.add(pane);
    box(westWall,limestone,wide+.025,.045,.57,-mid,sillHeight-.008,-.255);
    for(const side of [-1,1])box(westWall,limestone,.042,gardenHead-sillHeight,.51,-mid+side*(wide/2-.013),(gardenHead+sillHeight)/2,-.25);
    gardenBays.push({low:start,high:end,step:wide/2,sill:sillHeight,head:gardenHead});
    previous=end;
  }
  westPanel(previous,d+.07,0,H+.015,.45);

  // The garden canopy opens into the hall across a flush, 4.8 m wide stone walk.
  // The two glazed side lights meet the same structural fascia. Nothing is built
  // around the telescoping leaves built on the garden side of the sill.
  const openHalf=2.40,glassOuter=w-.36,sill=.10,gardenHeadHeight=3.64,southPlate=H+.045;
  box(southWall,wallStone,2*w,southPlate-gardenHeadHeight,.30,0,(southPlate+gardenHeadHeight)/2,-.15);
  for(const side of [-1,1]){
    const width=glassOuter-openHalf,mid=side*(glassOuter+openHalf)/2;
    box(southWall,limestone,width,sill,.31,mid,sill/2,-.155);
    box(southWall,wallStone,w-glassOuter,gardenHeadHeight,.30,side*(w+glassOuter)/2,gardenHeadHeight/2,-.15);
    windowBand(southWall,mid-width/2,mid+width/2,sill,gardenHeadHeight,Math.max(1,Math.round(width/1.65)));
  }
  let reflectionFloor;
  for(const batch of batches.values()) {
    const geo=new T.BufferGeometry();
    geo.setAttribute("position",new T.Float32BufferAttribute(batch.pos,3));
    geo.setAttribute("normal",new T.Float32BufferAttribute(batch.normal,3));
    geo.setAttribute("uv",new T.Float32BufferAttribute(batch.uv,2));
    geo.setIndex(batch.index);
    const mesh=new T.Mesh(geo,batch.mat);mesh.name=batch.name;root.add(mesh);
    if(batch.mat.isMeshStandardMaterial && !batch.mat.transparent && !batch.mat.emissive.getHex())
      mesh.userData.pavilionBatch="atrium";
    if(batch.mat===stone)reflectionFloor=mesh;
  }
  batches.clear();
  const radius=skyRadius;
  const panorama=texture("garden-canopy.webp",true,false);
  // Tree crowns now have real depth. The sky moves with the observer so
  // walking beyond the rear facade or flying over it can never cross the dome.
  const backdrop=material(T.MeshBasicMaterial,{side:T.BackSide,fog:false,depthWrite:false});
  backdrop.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,period.uniforms);
    shader.vertexShader="varying vec3 vGardenWorld;\n"+shader.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       vGardenWorld=(modelMatrix*vec4(position,1.0)).xyz;`);
    shader.fragmentShader=gardenShader+"varying vec3 vGardenWorld;\n"+shader.fragmentShader.replace("#include <colorspace_fragment>",`
      gl_FragColor.rgb=museumSky(normalize(vGardenWorld-cameraPosition));
      #include <colorspace_fragment>`);
  };
  const garden=new T.Mesh(new T.SphereGeometry(radius,40,20),backdrop);
  garden.name="park-sky-and-canopy";
  garden.rotation.y=-1.99;root.add(garden);
  const sky=new T.HemisphereLight(0xf5f7ff,0xc6b496,1.40);root.add(sky);
  const sun=new T.DirectionalLight(0xffedcc,1.32);sun.position.set(1.7,10,-2.84);root.add(sun);
  const bounce=new T.DirectionalLight(0xdbe6eb,.52);bounce.position.set(1,3,d);root.add(bounce);
  // The plaques sit on the public face of the left stone pier. Their dimensions
  // and air gap are in metres, so they retain their scale as the visitor approaches.
  const pier=directorySlab,plaqueFront=pier.z+pier.depth/2;
  const signHits=[],signRows=[],signMaterials=[],signTextures=[];
  const signGroup=new T.Group();
  root.add(signGroup);
  let signKey;
  const hitMat=material(T.MeshBasicMaterial,{visible:false});
  const reflectedDaylight=texture("pier-daylight.webp",true,false);
  reflectedDaylight.mapping=T.EquirectangularReflectionMapping;
  const brushed=texture("mount/brush-normal.webp",false);
  brushed.repeat.set(2.5,.8);
  const letterEdge=standard({envMapIntensity:.46,color:0x88796a,metalness:.38,roughness:.35,side:T.DoubleSide});
  // Do not sample uninitialised textures: the guide has a readable, lit stone
  // face even on its first frame, before the large architectural scans arrive.
  function bindWhenReady(mat,slot,tex){
    if(tex.image){mat[slot]=tex;return;}
    const apply=()=>{
      tex.removeEventListener("load",apply);
      mat.removeEventListener("dispose",cancel);
      mat[slot]=tex;mat.needsUpdate=true;
    };
    const cancel=()=>tex.removeEventListener("load",apply);
    tex.addEventListener("load",apply);
    mat.addEventListener("dispose",cancel);
  }
  bindWhenReady(letterEdge,"envMap",reflectedDaylight);
  const lamp=new T.SpotLight(0xffecd7,3.1,4.1,.94,.64);
  lamp.position.set(pier.x-.76,2.98,plaqueFront+1.39);
  lamp.target.position.set(pier.x,1.43,plaqueFront);
  root.add(lamp,lamp.target);
  function clearDirectory(){
    signGroup.traverse(node=>node.geometry?.dispose());
    signGroup.clear();
    signMaterials.splice(0).forEach(mat=>mat.dispose());
    signTextures.splice(0).forEach(tex=>tex.dispose());
    signRows.length=signHits.length=0;
  }
  function mountDirectory(doors,state){
    const plaqueRows=doors.slice(0,5).map((door,i)=>({
      title:door.title||door.room||"展廳",action:"sign:"+i
    }));
    if(doors.length>plaqueRows.length)plaqueRows.push({title:"全部展廳",action:"directory"});
    const hasDoors=Boolean(plaqueRows.length);
    if(!hasDoors){
      const title=state==="ready"?"目前休展":state==="error"?"暫時無法讀取":"讀取中…";
      plaqueRows.push({title,action:state==="error"?"directory":null});
    }
    const key=JSON.stringify(plaqueRows);
    if(key===signKey)return false;
    signKey=key;
    clearDirectory();
    const rowPitch=(pier.height-headerHeight)/plaqueRows.length;
    const plaqueHeight=rowPitch-joint;
    const rowY=i=>headerY-headerHeight/2-(i+.5)*rowPitch;
    const font=getComputedStyle(document.documentElement).getPropertyValue("--gallery-font-family").trim()||"sans-serif";
    const signs=[{title:"展廳導覽",action:"directory"},...plaqueRows];
    signs.forEach(({title,action},n)=>{
      const isHeader=n===0,i=n-1,y=isHeader?headerY:rowY(i);
      const face=new T.MeshStandardMaterial({color:isHeader?0xe7c486:0xf6eddb,emissive:isHeader?0x392812:0x363531,normalScale:new T.Vector2(.09,.09),
        roughness:.63,metalness:.31,envMapIntensity:.24});
      signMaterials.push(face);
      bindWhenReady(face,"normalMap",brushed);bindWhenReady(face,"envMap",reflectedDaylight);
      const height=isHeader?headerHeight*.92:Math.min(.31,plaqueHeight*.96);
      mountPierLetters(T,signGroup,{title,isHeader,arrow:!!action&&!isHeader,width:pier.width-.15,height,x:pier.x,y,z:plaqueFront,
        family:font,face,edge:letterEdge,materials:signMaterials,textures:signTextures});
      if(!action)return;
      // Keep the joint inert when a touch browser rounds a projected point to CSS pixels.
      const hitHeight=(isHeader?headerHeight:rowPitch)-joint-.025;
      const hit=new T.Mesh(new T.PlaneGeometry(pier.width,hitHeight),hitMat);
      hit.name=isHeader?"lobby-wayfinding-header-hit":"lobby-pier-sign-"+i;hit.userData.signAction=action;
      hit.position.set(pier.x,y,plaqueFront+.005);signGroup.add(hit);signHits.push(hit);
      signRows.push({action,face,base:face.emissive.getHex()});
    });
    return true;
  }
  yield;
  releaseDirectory=clearDirectory;
  mountDirectory(initialDoors,directoryState);
  yield;
  function highlightSign(action){
    for(const row of signRows)row.face.emissive.setHex(row.action===action?0xa57947:row.base);
  }
  const {adjustSeating,stereo}=buildSeating(T,root,{texture,materials,textures,stoneMap,stoneNormal,shell,field,period});
  function setDaylight(sample){
    adjustSeating(sample.night);
    lamp.intensity=3.35+3.1*sample.night;
    sky.color.setHex(sample.ambient);
    sky.groundColor.setHex(0xbfb098);
    sky.intensity=.18+1.46*sample.ambientPower+.34*sample.night;
    sun.color.setHex(sample.sun);
    sun.intensity=1.52*sample.sunPower;
    sun.position.fromArray(sample.direction).multiplyScalar(12);
    bounce.color.setHex(sample.window);
    bounce.intensity=.46*sample.ambientPower;
  }
  root.updateMatrixWorld(true);
  return {field,partitions,frontOpening,stereo,sculptures,corridorDoor,signGroup,signHits,mountDirectory,highlightSign,setDaylight,reflectionFloor,floorMaterial:stone,panorama,garden,sharedTexture,constrainLobbyStep:walk.constrainLobbyStep,lobbyRoute:walk.lobbyRoute,dispose};
}
