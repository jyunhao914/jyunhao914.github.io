import {galleryUploads} from "./gallery-uploads.js?v=plant201";
import {sunroomPlan} from "./sunroom-plan.js?v=sun181";
import {walkingRhythm,floorSeconds,floorProgress} from "./walking-rhythm.js?v=atrium162";
import {galleryMirror} from "./gallery-glass.js?v=light142";
import {contactLight} from "./contact-light.js?v=light138";
import {assistedStep,turnKey,turnTap,turnRate} from "./walking-assist.js?v=walk156";
import {galleryLighting} from "./gallery-lighting.js?v=light191";
import {galleryPassage,passageLength,passageWidth,passageHeight} from "./gallery-passage.js?v=walk120";
import {drawingRatio,indoorResolution} from "./rendering.js?v=pace195";
import {roomPlanting} from "./interior-planting.js?v=plant201";
import {footsteps} from "./soundscape.js?v=call186";
import {circulation} from "./space-model.js?v=museum98";
import {furnishing} from "./space-scene.js?v=light187";
import {rollSurface,artworkSource,paperFinish} from "./art-surface.js?v=pass190";
import {hangingSystem} from "./gallery-hanging.js?v=room198";
import {makeLabel,refreshLabel,placeLabels} from "./wall-label.js?v=room198";
import {tourFraming,artworkSequence,playArtworkSequence,glide} from "./tour-camera.js?v=estate119";
import {exhibitionOrder,stillArtwork} from "./tour-composition.js?v=tour80";
import {artworkDetails,nearbyArtworks} from "./art-detail.js?v=read192";
import {mountFields} from "./mount-fields.js?v=touch100";
import {mobileControls} from "./mobile-controls.js?v=touch157";
import {dragRate,elevationKeys,keyboardPace,preferences,walkMetres} from "./visitor-controls.js?v=entry175";
import {floorWaypoints} from "./viewing-points.js?v=control79";
import {roomSize} from "./room-size.js?v=touch100";
import * as T from "./vendor/three.module.js";
import {mountRenderer, disposeMount, mountCorner} from "./mount-render.js?v=room198";
import { architecture } from "./architecture.js?v=real199";
import { createFloorReflection } from "./lobby-floor-reflection.js?v=nature200";
import { subscribeDaylight } from "./museum-daylight.js?v=daylight71";
import { publicRenderer } from "./public-renderer.js?v=return66";
export function gallery(host, works, onPick, onMove, onRead = () => {}, tools, portalEntry = false, reuseCanvas = false, connection = null) {
  // A long roll can open a 74 m gallery. Keep a 1 mm print distinct from
  // the wall even at the opposite end without clipping close reading views.
  const options={antialias:true,stencil:true,logarithmicDepthBuffer:true};
  const lease=reuseCanvas ? publicRenderer(T,host,options) : null;
  const renderer=lease?.renderer ?? new T.WebGLRenderer(options);
  const events=new AbortController();
  function release(discard=false) {
    events.abort();
    if(lease)lease.release(discard);
    else {
      renderer.dispose();
      if(!renderer.getContext().isContextLost())renderer.forceContextLoss();
    }
  }
  try {
    return buildGallery(host,works,{onPick,onMove,onRead,tools,portalEntry,connection,renderer,publicVisit:!!lease && !onMove && !tools,signal:events.signal,release});
  } catch(error) {
    release(true);
    throw error;
  }
}

function buildGallery(host,works,{onPick,onMove,onRead,tools,portalEntry,connection,renderer,publicVisit,signal,release}) {
  const family=getComputedStyle(host).getPropertyValue("--gallery-font-family").trim() || "sans-serif";
  const canvasFont=(px,weight)=>weight+" "+px+"px "+family;
  const scene = new T.Scene(),
    cam = new T.PerspectiveCamera(
      64,
      1,
      0.06,
      80,
    );
  const compact=matchMedia("(any-pointer:coarse), (max-width:700px)").matches;
  const contactPass=contactLight(T,renderer,compact,true);
  // Preserve a useful horizontal view on portrait phones without forcing
  // the start position through the wall behind the visitor.
  function visitorFov(aspect) {
    return !onMove && compact ? 64+14*(1-T.MathUtils.smoothstep(aspect,.48,1.14)) : 64;
  }
  cam.fov=visitorFov(host.clientWidth/Math.max(1,host.clientHeight));
  renderer.setPixelRatio(onMove?Math.min(devicePixelRatio,1.75):
    drawingRatio("自動",compact,host.clientWidth,host.clientHeight));
  renderer.outputColorSpace = T.SRGBColorSpace;
  host.replaceChildren(renderer.domElement);
  const canvas = renderer.domElement;
  scene.background = new T.Color(0xe5e8e8);
  const ambientFill = new T.HemisphereLight(0xeef2fa, 0xc4ae91, 0.5);
  scene.add(ambientFill);
  function box(parent, w, h, d, color, x, y, z, props = {}) {
    let m = new T.Mesh(
      new T.BoxGeometry(w, h, d),
      new T.MeshStandardMaterial({ color, ...props }),
    );
    m.position.set(x, y, z);
    m.receiveShadow = true;
    m.castShadow = parent !== scene;
    parent.add(m);
    return m;
  }
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  const passage=!onMove && connection?.exit ? galleryPassage(works) : null;
  const size=passage?.size||roomSize(works),design=works[0]?.space;
  if(passage)passage.arcade=connection;
  const {theme,width:halfWidth,depth:halfDepth,height:roomHeight}=size;
  let reflectionDirty=true;
  const invalidateReflection=()=>{reflectionDirty=true;};
  const details=artworkDetails(host,renderer,invalidateReflection,signal);
  const hasBench = theme === "ink" || !theme;
  cam.far = Math.max(80,4*(halfWidth+halfDepth));
  cam.rotation.order = "YXZ";
  const station=new T.Vector3(0,1.65,2), entranceLook=new T.Vector3(0,1.65,-5);
  let queueProbe, lastAtmosphere, skyIntensity=0, probeMix=0;
  const sun=sunroomPlan(works,size,design);
  const uploads=publicVisit ? galleryUploads(renderer,signal,compact,works[0]) : null;
  const building = architecture(scene, box, renderer, theme, halfWidth, halfDepth, roomHeight,()=>{
    invalidateReflection();
    queueProbe?.();
  },design,passage,sun,uploads);
  const gate=building.vestibule;
  if(gate)signal.addEventListener("abort",gate.dispose,{once:true});
  const jamb=passageWidth/2-.28,sill=passageLength-.21;
  const approachZ=p=>passage ? passage.side*p.z-halfDepth : -Infinity;
  const inOpening=x=>passage && Math.abs(x-passage.x)<=jamb+1e-6;
  const inPassage=p=>approachZ(p)>-.39999 && inOpening(p.x);
  function clearance(p){
    if(!passage || Math.abs(p.x-passage.x)>jamb+.2)return building.height-.18;
    return T.MathUtils.lerp(building.height-.18,passageHeight-.31,T.MathUtils.smoothstep(approachZ(p),-1.35,-.4));
  }
  let returning=false;
  function returnToArcade(){
    if(returning || disposed)return;
    returning=true;
    queueMicrotask(()=>{if(!disposed)connection.exit();});
  }
  const foliage=[];
  const fixtures=sun?.lounge ? [...design.items,sun.lounge.fixture] : design?.items||roomPlanting(T,scene,works,size,design,foliage,passage);
  furnishing(scene,box,design,roomHeight,halfWidth,halfDepth);
  // The built-in bench also belongs to the route graph when the room has
  // custom partitions. Its padded bounds match the keyboard walking limits.
  const walkFixtures=hasBench ? [...fixtures,{kind:"長椅",x:0,z:-1.2,w:2.8,d:.62,angle:0}] : fixtures;
  const walking=circulation(size,walkFixtures);
  const obstacles=scene.children.filter(o=>o.name.startsWith("fixture-"))
    .flatMap(group=>group.children.filter(m=>m.isMesh && m.position.y>.005));
  obstacles.push(...foliage);
  if(building.loungeMeshes)obstacles.push(...building.loungeMeshes);
  if(gate)obstacles.push(...gate.barriers);
  if(building.bench)obstacles.push(...building.bench);
  function visibleHit(objects,caster=ray){
    const target=caster.intersectObjects(objects,false)[0];
    if(target && obstacles.length && caster.intersectObjects(obstacles,false)[0]?.distance<target.distance)return;
    return target;
  }
  signal.addEventListener("abort",()=>building.dispose?.(),{once:true});
  const roomExtents=new T.Vector3(halfWidth,building.height,halfDepth);
  const mounts=mountRenderer(renderer,()=>{
    invalidateReflection();
    if(uploads)queueProbe?.();
  },building.westWindow,roomExtents,uploads);
  const mounted=new Map();
  for(const plant of foliage)plant.castShadow=plant.receiveShadow=true;
  const lighting=galleryLighting(T,scene,renderer,building,{...size,floor:design?.floor},walkFixtures,compact,signal,invalidateReflection);
  const stopDaylight = subscribeDaylight(light => {
    host.dataset.daylightPhase=light.phase;
    if(light.season)host.dataset.season=light.season;
    if(light.weather)host.dataset.weather=light.weather;
    scene.background.setHex(light.sky);
    ambientFill.color.setHex(light.ambient).lerp(new T.Color(0xfffaf3), .69);
    ambientFill.intensity=(.34 + .31*light.ambientPower)*(design?design.ambient/100:1);
    building.updateDaylight(light);
    lighting.daylight(light);
    const atmosphere=[light.phase,light.season,light.weather].join("/");
    if(lastAtmosphere && atmosphere!==lastAtmosphere)queueProbe?.();
    lastAtmosphere=atmosphere;
    skyIntensity=.22 + .08*light.ambientPower;
    scene.environmentIntensity=skyIntensity*T.MathUtils.smoothstep(probeMix,0,1);
    renderer.shadowMap.needsUpdate=true;
    invalidateReflection();
  });
  signal.addEventListener("abort",stopDaylight,{once:true});
  const floorFinish=theme==="calligraphy" ? 1.16 : theme==="projection" ? 1.39 : theme==="main"?1.22:1.55;
  const glassReflection=galleryMirror(renderer,scene,compact);
  const floorReflection=createFloorReflection(T,renderer,scene,building.floor,undefined,{
    strength:design?design.reflection*.018:floorFinish,name:"gallery-floor-reflection",maxSize:520,
    extensions:gate ? [
      {surface:gate.floor,strength:.98,edgeFade:.085},
      {surface:scene.getObjectByName("arcade-floor"),strength:1.22,edgeFade:.16}
    ] : [],
    // In the vaulted gallery the mirror also sees a garden sphere just
    // beyond the slab. Suppress that colour bleed beside the skirting.
    edgeFade:theme==="ink" || !theme ? 1.17 : .27,
  });
  // The mirror pass clips the slab away. Its blurred pixels beyond the wall
  // should pick up the dark skirting rather than sky leaking under the room.
  const skirtingBackdrop=new T.Color(0x211e1b);
  function renderReflectiveFloor(now){
    const sky=scene.background;
    if(theme==="main" || theme==="calligraphy" || theme==="panorama")scene.background=skirtingBackdrop;
    try{return floorReflection.render(cam,true,now);}
    finally{scene.background=sky;}
  }
  const reflectedPosition=new T.Vector3(Infinity,Infinity,Infinity),reflectedRotation=new T.Quaternion();
  let lastReflection=-Infinity;
  canvas.addEventListener("webglcontextrestored",()=>{
    // The lost context has already destroyed the old cube and its framebuffers.
    // Never dispose those GPU handles in the replacement context.
    reflection=null;
    capture=null;
    probeLit=false;
    probeMix=scene.environmentIntensity=0;
    renderer.shadowMap.needsUpdate=true;
    invalidateReflection();
    probeQueued=true;
  },{signal});
  let markDrawn,surfaceReady=false;
  const ready=new Promise(resolve=>{markDrawn=resolve;});
  // Present the architecture as soon as it draws. Artwork resolves independently.
  const surfaces=Promise.race([building.previewReady,building.ready]);
  let reflection,capture,probeLit=false,disposed=false;
  signal.addEventListener("abort",()=>{disposed=true;},{once:true});
  surfaces.then(()=>{if(!disposed){surfaceReady=true;invalidateReflection();}});
  let probeTimer,probeQueued=false;
  // Compile both the viewer and the reflection cameras with the final
  // lighting format from the outset. A black, prefiltered cube contributes
  // no light to the first probe, just like an absent environment. Unlike
  // null it shares the shader variants used by subsequent floor passes.
  function prepareProbe() {
    const cube=new T.WebGLCubeRenderTarget(compact?64:128,{type:T.HalfFloatType});
    const pmrem=new T.PMREMGenerator(renderer);
    const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha();
    const previous=renderer.getRenderTarget();
    try{
      renderer.setClearColor(0,1);
      cube.clear(renderer);
      reflection=pmrem.fromCubemap(cube.texture);
      scene.environment=reflection.texture;
      // Precompile the screen and linear offscreen variants as one batch.
      // Waiting for the full scans here would compile all the wall, frame
      // and lighting programs a second time during the visitor's first turn.
      if(renderer.extensions.has("KHR_parallel_shader_compile")){
        renderer.compile(scene,cam);
        renderer.setRenderTarget(cube);
        renderer.compile(scene,cam);
      }
    }catch(error){
      console.warn("展廳環境預載失敗",error);
    }finally{
      renderer.setRenderTarget(previous);
      renderer.setClearColor(color,alpha);
      cube.dispose();
      pmrem.dispose();
    }
  }
  // A single six-direction capture used to block the first pause in a
  // walk. Keep the previous lighting live until all six faces are ready.
  function captureEnvironment() {
    const target=renderer.getRenderTarget(),face=renderer.getActiveCubeFace();
    const level=renderer.getActiveMipmapLevel(),xr=renderer.xr.enabled;
    let pmrem;
    try {
      if(!capture){
        probeQueued=false;
        const cube=new T.WebGLCubeRenderTarget(compact?64:128,{type:T.HalfFloatType,generateMipmaps:false});
        const probe=new T.CubeCamera(.08,cam.far,cube);
        capture={cube,probe,index:0};
        probe.position.set(0,1.7,0);
        probe.updateMatrixWorld();
        probe.coordinateSystem=renderer.coordinateSystem;
        probe.updateCoordinateSystem();
      }
      const {cube,probe,index}=capture;
      renderer.xr.enabled=false;
      if(index<6){
        renderer.setRenderTarget(cube,index);
        floorReflection.withoutMirror(()=>renderer.render(scene,probe.children[index]));
        capture.index++;
        return;
      }
      pmrem=new T.PMREMGenerator(renderer);
      const next=pmrem.fromCubemap(cube.texture);
      scene.environment=next.texture;
      reflection?.dispose();
      reflection=next;
      probeLit=true;
      cube.dispose();
      capture=null;
      invalidateReflection();
    } catch(error) {
      capture?.cube.dispose();
      capture=null;
      console.warn("展廳環境反射無法載入",error);
    } finally {
      renderer.setRenderTarget(target,face,level);
      renderer.xr.enabled=xr;
      pmrem?.dispose();
    }
  }
  building.ready.then(()=>{
    if(disposed)return;
    invalidateReflection();
    probeQueued=true;
    queueProbe=()=>{
      clearTimeout(probeTimer);
      probeQueued=false;
      // Artwork arrives in bursts. A refresh renders six more views, so
      // retain the current probe during a walk and update once at rest.
      probeTimer=setTimeout(()=>{probeQueued=true;},180);
    };
  });
  signal.addEventListener("abort",()=>clearTimeout(probeTimer),{once:true});
  let groups = [],
    targets = [],
    videos = [],
    textures = [],
    animated = [];
  // Keep the underlying image handles so returning during a slow load can
  // detach unfinished stills and roll tiles along with the playback elements.
  const pendingStills=new Set();
  const withSource=artworkSource(tools?.resolveSource,()=>disposed);
  const rolls=[];
  let nextRollCheck=0;
  // Compile the mapped paper shader just once, even if the wall photos are slow.
  const paper=publicVisit ? new T.DataTexture(new Uint8Array([255,255,255,255]),1,1) : null;
  if(paper){
    paper.colorSpace=T.SRGBColorSpace;
    paper.needsUpdate=true;
    textures.push(paper);
  }
  let playbackPaused=false;
  function artworkTexture(src,onLoad,onError,preview,onPreview,group) {
    const texture=new T.Texture();
    function request(url,loaded,failed) {
      const image=new Image();
      image.crossOrigin="anonymous";
      pendingStills.add(image);
      image.decoding="async";
      image.onload=async()=>{
        try{await image.decode();}catch{
          if(!image.naturalWidth){image.onerror?.();return;}
        }
        pendingStills.delete(image);
        image.onload=image.onerror=null;
        if(!disposed)loaded(image);
      };
      image.onerror=()=>{
        pendingStills.delete(image);
        image.onload=image.onerror=null;
        if(!disposed)failed?.();
      };
      withSource(url,src=>{image.src=src;},()=>image.onerror?.());
    }
    function upload(image) {
      if(texture.image && (texture.image.width!==image.width || texture.image.height!==image.height))
        texture.dispose();
      texture.image=image;
      texture.flipY=!(image instanceof ImageData);
      texture.needsUpdate=true;
      invalidateReflection();
      if(group || !uploads)queueProbe?.();
    }
    if(preview)request(preview,image=>{
      if(texture.image)return;
      upload(image);
      onPreview?.();
    });
    texture.colorSpace=T.SRGBColorSpace;
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    const queued=uploads?.queue(src,group,texture,image=>{
      if(!image){onError?.();return;}
      invalidateReflection();
      if(group)queueProbe?.();
      onLoad?.(image);
    });
    if(!queued)request(src,image=>{
      upload(image);
      onLoad?.(image);
    },onError);
    return texture;
  }
  const walls = [0, Math.PI / 2, Math.PI, -Math.PI / 2];
  function layout(g, a) {
    invalidateReflection();
    renderer.shadowMap.needsUpdate = true;
    let ang = walls[a.wall || 0];
    g.rotation.set(0, ang, 0);
    g.rotateZ(((a.rotate || 0) * Math.PI) / 180);
    let depth = ((a.wall % 2 ? halfWidth : halfDepth) - .13) - (a.z || 0);
    g.position.set(
      Math.cos(ang) * a.x - Math.sin(ang) * depth,
      a.y,
      -Math.sin(ang) * a.x - Math.cos(ang) * depth,
    );
  }
  // Keep the original glyph proportions. Long titles and credits wrap to the panel's physical width.
  function drawLines(ctx,value,x,y,width,leading,limit) {
    const lines=[];
    let line="",overflow=false;
    for(const char of String(value ?? "").replace(/\r\n?/g,"\n")) {
      if(char==="\n" || (line && ctx.measureText(line+char).width>width)) {
        lines.push(line);
        if(lines.length===limit){overflow=true;break;}
        line=char==="\n" ? "" : char;
      } else line+=char;
    }
    if(!overflow && line)lines.push(line);
    if(overflow) {
      const chars=Array.from(lines[limit-1]);
      while(chars.length && ctx.measureText(chars.join("")+"…").width>width)chars.pop();
      lines[limit-1]=chars.join("")+"…";
    }
    for(const text of lines){ctx.fillText(text,x,y);y+=leading;}
    return y;
  }
  function labelTexture(a) {
    let c = document.createElement("canvas");
    c.width = 768;
    c.height = 512;
    let ctx = c.getContext("2d");
    ctx.fillStyle = "#eae8e0";
    ctx.fillRect(0, 0, 768, 512);
    ctx.fillStyle = "#16334b";
    ctx.font = canvasFont(30,700);
    const afterTitle=drawLines(ctx,a.title,36,76,696,40,2);
    ctx.font = canvasFont(30,400);
    const bodyY=afterTitle+14;
    drawLines(ctx,a.description,36,bodyY,696,40,Math.floor((480-bodyY)/40)+1);
    return new T.CanvasTexture(c);
  }
  function mountedSurfaceTarget(g,a,spec) {
    if(onMove && !tools?.wallTransfer && !spec.isHandscroll && !spec.isAlbum)return null;
    // The silk above a hanging scroll and the mat around a frame belong to the work.
    const width=spec.isScroll ? spec.scrollWidth : spec.width;
    const strip=new T.Mesh(new T.PlaneGeometry(width,spec.height),new T.MeshBasicMaterial());
    strip.name=spec.isHandscroll ? "handscroll-hit" : spec.isAlbum ? "album-hit" : "mount-hit";
    strip.visible=false;
    strip.userData={a,mountSurface:true};
    strip.position.set((spec.left+spec.right)/2,(spec.top+spec.bottom)/2,spec.faceZ-.0024);
    g.add(strip); targets.push(strip);
    return strip;
  }
  const hangingOrder=works.length?exhibitionOrder(works,-1):[];
  works.forEach((a,artIndex) => {
    let g = new T.Group();
    scene.add(g);
    groups.push(g);
    layout(g, a);
    const mount=mounts.build(a), spec=mount.userData.spec;
    g.add(mount);
    const {w,h}=spec;
    const gif=a.src.startsWith("data:image/gif") || (tools?.resolveSource && /\.gif$/i.test(a.src));
    const isStill=a.type==="圖片" && !gif;
    let tex,artworkReady,roll,overviewDone=false;
    if (
      a.type === "影片" ||
      (a.type === "動態" &&
        !a.src.startsWith("data:image") &&
        !/\.gif$/i.test(a.src))
    ) {
      let v = document.createElement("video");
      v.loop = v.muted = v.playsInline = true;
      withSource(a.src,src=>{
        v.src=src;
        if(!playbackPaused)v.play().catch(()=>{});
      });
      videos.push(v);
      tex = new T.VideoTexture(v);
    } else if (a.type === "動態" || gif) {
      let img = new Image(),
        c = document.createElement("canvas");
      c.width = 512;
      c.height = 512;
      withSource(a.src,src=>{img.src=src;});
      tex = new T.CanvasTexture(c);
      animated.push({ img, ctx: c.getContext("2d"), tex });
    } else if (a.type === "圖片") {
      let markArtwork;
      artworkReady=new Promise(resolve=>{markArtwork=resolve;});
      function showArtwork() {
        if(face.userData.detailState==="ready" || face.userData.readingReady){markArtwork();return;}
        face.material.color.setHex(0xffffff);
        if(!face.material.map)face.material.needsUpdate=true;
        face.material.map=face.material.emissiveMap=tex;
        roll?.refresh();
        markArtwork();
      }
      function loadedImage(image) {
        overviewDone=true;
        showArtwork();
        if(disposed || a.loadOriginal || a.tiles?.length || (!spec.isHandscroll && w < 4*h) || image.width<=4096) return;
        const count=Math.ceil(image.width/2048);
        for(let i=0;i<count;i++){
          const left=Math.round(image.width*i/count), right=Math.round(image.width*(i+1)/count);
          const scale=Math.min(1,2048/image.height);
          const crop=document.createElement("canvas");
          crop.width=Math.max(1,Math.round((right-left)*scale));
          crop.height=Math.max(1,Math.round(image.height*scale));
          crop.getContext("2d").drawImage(image,left,0,right-left,image.height,0,0,crop.width,crop.height);
          addSection(new T.CanvasTexture(crop),i,count);
        }
      }
      tex=artworkTexture(a.src,loadedImage,()=>{overviewDone=true;markArtwork();},a.preview,showArtwork,g);
    }
    else tex = labelTexture(a);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    tex.colorSpace = T.SRGBColorSpace;
    textures.push(tex);
    let face = new T.Mesh(
      new T.PlaneGeometry(w, h),
      new T.MeshStandardMaterial({
        color: isStill ? 0xc8bcaa : 0xffffff,
        map: isStill ? paper : tex,
        roughness: 0.92,
        emissive: 0xffffff,
        emissiveMap: isStill ? paper : tex,
        emissiveIntensity: 0.045,
      }),
    );
    if(isStill){
      paperFinish(face.material,a);
      building.illuminate?.(face.material,true);
    }
    face.name="artwork-face";
    face.position.z=spec.faceZ;
    face.userData.a = a;
    face.userData.picture = true;
    g.add(face);
    targets.push(face);
    function addSection(tile,index,count,replace) {
      tile.colorSpace=T.SRGBColorSpace;
      tile.anisotropy=tex.anisotropy;
      textures.push(tile);
      roll??=rollSurface(face,count);
      roll.fill(tile,index,replace);
    }
    if (!a.loadOriginal && Array.isArray(a.tiles) && a.tiles.length) {
      const count=a.tiles.length;
      if(uploads && isStill){
        // The room-scale overview covers the whole scroll. Only decode sections
        // once their projected resolution needs it, nearest the gaze first.
        const loaded=new Map(),failed=new Map(),point=new T.Vector3();
        const limit=compact?6:9,margin=.75*Math.hypot(w/count,h);
        let pending=false;
        window.addEventListener("online",()=>failed.clear(),{signal});
        function visibleSections(){
          const wanted=[];
          face.updateWorldMatrix(true,false);
          // Rank in CSS pixels, independent of a temporary reduction in render
          // resolution while moving. Prefer a sharp resident tile at a tie.
          const focal=.5*canvas.clientHeight*cam.projectionMatrix.elements[5];
          const px=drawingRatio(quality,compact,canvas.clientWidth,canvas.clientHeight);
          for(let i=0;i<count;i++){
            point.set(((i+.5)/count-.5)*w,0,0).applyMatrix4(face.matrixWorld).applyMatrix4(cam.matrixWorldInverse);
            if(point.z>=0)continue;
            const scale=focal/-point.z;
            if(tex.image && scale*h*px<tex.image.height*.9)continue;
            if(Math.abs(point.x)>canvas.clientWidth/(2*scale)+margin || Math.abs(point.y)>canvas.clientHeight/(2*scale)+margin)continue;
            const bias=loaded.has(i) ? .25*w/count : 0;
            wanted.push({i,range:scale*(Math.hypot(point.x,point.y)-bias)});
          }
          return wanted.sort((a,b)=>a.range-b.range).slice(0,limit).map(t=>t.i);
        }
        rolls.push(()=>{
          if(!overviewDone || pending)return;
          const now=performance.now();
          const index=visibleSections().find(i=>!loaded.has(i) && !(failed.get(i)?.until>now));
          if(index===undefined)return;
          pending=true;
          const tile=artworkTexture(a.tiles[index],()=>{
            pending=false;
            failed.delete(index);
            let replace;
            if(loaded.size>=limit){
              // A late response from a previous seek must never evict the
              // section currently being read.
              const visible=visibleSections();
              if(!visible.includes(index)){tile.dispose();return;}
              replace=[...loaded.keys()].find(i=>!visible.includes(i));
              const old=loaded.get(replace);
              loaded.delete(replace);
              textures.splice(textures.indexOf(old),1);
              old.dispose();
            }
            loaded.set(index,tile);
            addSection(tile,index,count,replace);
          },()=>{
            pending=false;
            const attempts=(failed.get(index)?.attempts||0)+1;
            failed.set(index,{attempts,until:attempts>=3?Infinity:performance.now()+attempts*6500});
          });
        });
      }else a.tiles.forEach((url,index)=>{
        const tile=artworkTexture(url,()=>addSection(tile,index,count));
      });
    }
    const plaque=makeLabel(a,hangingOrder.indexOf(artIndex)+1,canvasFont,drawLines,textures);
    plaque.raycast=function(ray,hits){if(this.visible)T.Mesh.prototype.raycast.call(this,ray,hits);};
    if(a.loadOriginal)face.userData.detailState="idle";
    const entry={mount,face,plaque,g,a,artworkReady,previewTexture:tex,strip:mountedSurfaceTarget(g,a,spec)};
    mounted.set(a.id,entry);
    if(!tools?.mountPreview){g.add(plaque);targets.push(plaque);}
    const light=new T.SpotLight(0xffffff, a.power, 12, a.angle*Math.PI/180, .85);
    entry.light=light;
    setLight(light,a);
    g.add(light);
    light.target = face;
  });
  const rigging=hangingSystem(scene,theme,halfWidth,halfDepth,roomHeight,Array.from(mounted.values()));
  function syncHanging(reorder=false) {
    const entries=Array.from(mounted.values());
    placeLabels(entries,halfWidth,halfDepth,roomHeight);
    const order=reorder && works.length?exhibitionOrder(works,-1):hangingOrder;
    entries.forEach(({plaque,a},i)=>{
      const light=entries[i].light;
      const theta=(a.rotate||0)*Math.PI/180,sin=Math.sin(theta),cos=Math.cos(theta);
      const above=sin*a.lx+cos*a.ly;
      const trim=Math.max(0,a.y+above-rigging.trackY+.16);
      light.position.set(a.lx-trim*sin,a.ly-trim*cos,a.lz);
      const no=order.indexOf(i)+1;
      if(reorder && no!==plaque.userData.number)refreshLabel(plaque,a,no,canvasFont,drawLines);
    });
    rigging.update(mounts.align);
    building.updateTracks?.(rigging.ranges,entries);
    lighting.layout(entries);
  }
  syncHanging();
  function setLight(light,art) {
    invalidateReflection();
    // White balance around D65. Interpolate linear intensities, preserving
    // the cool end of the studio's adjustment range as well as tungsten.
    const t=Math.max(0,Math.min(1,(art.kelvin-2500)/4000));
    const cool=Math.max(0,Math.min(1,(art.kelvin-6500)/500));
    light.color.setRGB(1-.08*cool,.54+.46*t-.045*cool,.26+.45*t+.29*t*t);
    light.intensity=art.power;
    light.angle=art.angle*Math.PI/180;
    light.position.set(art.lx,art.ly,art.lz);
  }
  const rulers = onMove && tools?.makeRulers(T,host,works,groups,cam);
  function updatePlacement(list=drag.members) {
    for (const art of list) layout(groups[works.indexOf(art)],art);
    syncHanging(true);
    rulers?.dirty();
  }
  function framingCenter(g,spec) {
    return spec.isHandscroll || spec.isAlbum || spec.frameX || spec.frameY
      ? g.localToWorld(new T.Vector3((spec.left+spec.right)/2,(spec.top+spec.bottom)/2,spec.faceZ))
      : g.position.clone();
  }
  function followsWall(a) { return a.mount==="手卷" || (a.mount!=="冊頁" && a.width>=4*a.height); }
  function wallBounds(art,along) {
    const {g,mount}=mounted.get(art.id),spec=mount.userData.spec;
    const bounds=new T.Box2();
    g.updateMatrixWorld(true);
    for (const x of [spec.left,spec.right]) for (const y of [spec.bottom,spec.top]) {
      const point=g.localToWorld(new T.Vector3(x,y,spec.faceZ));
      bounds.expandByPoint(new T.Vector2(point.dot(along),point.y));
    }
    return bounds;
  }
  function publicEntrance() {
    if (!works.length) {
      station.set(0,1.60,halfDepth*.65);
      entranceLook.set(0,1.60,-halfDepth);
      return;
    }
    const first=works[0],wall=first.wall||0,angle=walls[wall];
    const along=new T.Vector3(Math.cos(angle),0,-Math.sin(angle));
    const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
    const sideWall=wall%2,wallDepth=sideWall ? halfWidth : halfDepth;
    const wallSpan=sideWall ? halfDepth : halfWidth;
    const aspect=Math.max(.22,host.clientWidth/Math.max(1,host.clientHeight));
    const vertical=2*Math.tan(T.MathUtils.degToRad(cam.fov/2)),horizontal=vertical*aspect;
    const artBox=wallBounds(first,along);
    const faceDepth=groups[0].position.dot(normal);
    const clearance=Math.max(.5,wallDepth-.52-faceDepth);
    const phone=compact && !onMove;
    const maxOverview=Math.min(clearance,theme==="ink" ? 9.6 : 8.4);
    const minimumDistance=theme==="calligraphy" ? 4.8 : 4.2;
    let distance=Math.min(maxOverview,Math.max(minimumDistance,wallDepth*1.08));
    if(phone)distance=Math.min(clearance,distance*1.14);
    if (!followsWall(first)) {
      const neighbours=works.slice(1).filter(art=>(art.wall||0)===wall)
        .sort((a,b)=>Math.abs(a.x-first.x)-Math.abs(b.x-first.x));
      for (const art of neighbours) {
        const joined=artBox.clone().union(wallBounds(art,along));
        if (joined.max.x-joined.min.x>maxOverview*horizontal*(phone ? .72:.82)) break;
        artBox.copy(joined);
      }
      const neededWidth=(artBox.max.x-artBox.min.x)/(horizontal*(phone ? .70:.83));
      const neededHeight=(artBox.max.y-artBox.min.y)/(vertical*(phone ? .40:.66));
      distance=Math.min(clearance,Math.max(distance,neededWidth,neededHeight));
    } else if (phone) {
      // Open a scroll at room scale. Its close-reading track stays at tap distance.
      distance=Math.min(clearance,(artBox.max.x-artBox.min.x)/(horizontal*.88));
    } else if (aspect>=1.25) {
      const fullWidth=(artBox.max.x-artBox.min.x)/(horizontal*.88);
      distance=Math.min(clearance,Math.max(distance,Math.min(12,fullWidth)));
    }
    const center=T.MathUtils.clamp((artBox.min.x+artBox.max.x)/2,-wallSpan+.48,wallSpan-.48);
    entranceLook.copy(normal).multiplyScalar(faceDepth).addScaledVector(along,center);
    station.copy(entranceLook).addScaledVector(normal,distance);
    // In the ink hall, stay on the aisle side of the freestanding bench.
    if (hasBench && Math.abs(station.x)<1.67 && station.z> -1.78 && station.z<-.62) {
      if (!sideWall) station.z=wall===0 ? -.52 : -1.88;
      else station.x=wall===3 ? -1.77 : 1.77;
    }
    station.y=1.60;
    entranceLook.y=T.MathUtils.clamp((artBox.min.y+artBox.max.y)/2,1.53,1.74);
  }
  function setEntrance() {
    if (!onMove || !groups.length) {
      publicEntrance();
      if(design?.entry){
        const {x,z,yaw}=design.entry,rad=yaw*Math.PI/180;
        station.set(x,1.60,z);walking.free(station);
        entranceLook.copy(station).add(new T.Vector3(-Math.sin(rad),0,-Math.cos(rad)));
      }else if(fixtures.length)walking.free(station);
      return;
    }
    const a=works[0], g=groups[0], aspect=host.clientWidth/Math.max(1,host.clientHeight);
    const spec=mounted.get(a.id).mount.userData.spec;
    entranceLook.copy(framingCenter(g,spec));
    const retreat=Math.max(3.3,spec.width*.61/(Math.tan(T.MathUtils.degToRad(cam.fov/2))*aspect));
    station.copy(entranceLook).addScaledVector(new T.Vector3(0,0,1).applyQuaternion(g.quaternion),retreat);
    station.x=T.MathUtils.clamp(station.x,-halfWidth+.4,halfWidth-.4);
    station.z=T.MathUtils.clamp(station.z,-halfDepth+.4,halfDepth-.4);
  }
  const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
  setEntrance();
  cam.position.copy(station);
  cam.lookAt(entranceLook);
  if(passage && connection.walking && !reducedMotion.matches){
    cam.position.set(passage.x,1.6,passage.side*(halfDepth+passageLength-.39));
    cam.lookAt(passage.x,1.55,0);
  }
  cam.aspect=Math.max(.22,host.clientWidth/Math.max(1,host.clientHeight));
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  uploads?.start(cam);
  let arrivalArtworkReady=true,artworkTimer;
  // A direct link may draw the paper backing one frame before its
  // thumbnail decodes. Give the first visible preview a short head start
  // without waiting for every wall, a reading image or an original.
  if (portalEntry || publicVisit) {
    const visibleArtwork=Array.from(mounted.values()).filter(({g,artworkReady})=>{
      if(!artworkReady)return false;
      const projected=g.position.clone().project(cam);
      return projected.z<1&&projected.z>0&&Math.abs(projected.x)<1&&Math.abs(projected.y)<1;
    }).slice(0,2);
    if(visibleArtwork.length) {
      arrivalArtworkReady=false;
      const revealArtwork=()=>{arrivalArtworkReady=true;clearTimeout(artworkTimer);};
      artworkTimer=setTimeout(revealArtwork,portalEntry?500:180);
      Promise.race(visibleArtwork.map(entry=>entry.artworkReady)).then(revealArtwork);
    }
  }
  let keys = new Map(),
    ray = new T.Raycaster(),
    drag,
    guide = -1;
  let reading = null, tour=null, detailBookmark=null;
  function mountedBounds(a,index){
    const wall=a.wall || 0, angle=walls[wall];
    const bounds=wallBounds(a,new T.Vector3(Math.cos(angle),0,-Math.sin(angle)));
    return {index,wall,bounds,center:bounds.getCenter(new T.Vector2())};
  }
  const hanging=onMove ? [] : works.map(mountedBounds);
  const gaze=new T.Vector3();
  function facingWork(){
    cam.getWorldDirection(gaze);
    if(guide>=0){
      const angle=walls[works[guide].wall || 0];
      if(travel || gaze.x*Math.sin(angle)+gaze.z*Math.cos(angle)<-.18)return guide;
    }
    let wall=-1,range=Infinity,along=0;
    walls.forEach((angle,i)=>{
      const s=Math.sin(angle),c=Math.cos(angle),dot=gaze.x*s+gaze.z*c;
      if(dot>=-.001)return;
      const distance=(-(i%2 ? halfWidth : halfDepth)-cam.position.x*s-cam.position.z*c)/dot;
      if(distance>=0 && distance<range){
        wall=i;range=distance;
        along=(cam.position.x+distance*gaze.x)*c-(cam.position.z+distance*gaze.z)*s;
      }
    });
    let nearest=-1,score=Infinity;
    const level=cam.position.y+gaze.y*range;
    for(const spot of hanging){
      if(spot.wall!==wall)continue;
      const d=Math.hypot(spot.center.x-along,spot.center.y-level);
      if(d<score){nearest=spot.index;score=d;}
    }
    return nearest;
  }
  function neighbours(index=facingWork()){
    const base=hanging[index];
    if(!base)return {left:-1,right:-1};
    if(base.neighbours)return base.neighbours;
    const result={left:-1,right:-1}, scores={left:Infinity,right:Infinity},rows={left:false,right:false};
    const corners={left:null,right:null};
    for(const spot of hanging){
      // Local x increases to the viewer's right on each wall. Walking
      // right follows 0 -> 3 -> 2 -> 1 -> 0 and enters at the low-x end.
      if(spot.wall!==base.wall){
        const turn=(spot.wall-base.wall+4)%4;
        if(turn!==1 && turn!==3)continue;
        const side=turn===1 ? "left" : "right", best=corners[side];
        const distance=side==="right" ? spot.center.x : -spot.center.x;
        const offset=Math.abs(spot.center.y-base.center.y);
        if(!best || distance<best.distance-.01 || (Math.abs(distance-best.distance)<.01 && offset<best.offset))
          corners[side]={index:spot.index,distance,offset};
        continue;
      }
      const dx=spot.center.x-base.center.x;
      if(Math.abs(dx)<.01)continue;
      const side=dx<0 ? "left" : "right";
      const sameRow=spot.bounds.min.y<=base.bounds.max.y && base.bounds.min.y<=spot.bounds.max.y;
      const score=Math.hypot(dx,1.5*(spot.center.y-base.center.y));
      if((sameRow && !rows[side]) || (sameRow===rows[side] && score<scores[side])){
        result[side]=spot.index;scores[side]=score;rows[side]=sameRow;
      }
    }
    for(const side of ["left","right"]){
      if(result[side]<0 && corners[side]){
        result[side]=corners[side].index;
        result[side+"Corner"]=true;
      }
    }
    base.neighbours=result;
    return result;
  }
  function visitNeighbour(side,index){
    const links=neighbours(index), next=links[side];
    if(!Number.isInteger(next) || next<0)return;
    endTour();
    switchWork(next);
    if(travel?.look && links[side+"Corner"]){
      // Rotate steadily through the corner while following the collision-safe
      // path. A moving look-at point otherwise whips around near the new wall.
      travel.savedRotation=new T.Quaternion().setFromRotationMatrix(
        new T.Matrix4().lookAt(travel.end,travel.look,cam.up));
      travel.duration=Math.min(650,travel.duration);
    }
  }
  const waypoints=onMove || !works.length ? null : floorWaypoints(T,scene,works,groups,mounted,walls,halfWidth,halfDepth,hasBench);
  const benchForPoints=new T.Box3(new T.Vector3(-1.67,0,-1.78),new T.Vector3(1.67,.59,-.62));
  const occlusionPoint=new T.Vector3();
  let hintStart=-Infinity, explicitHints=false;
  const hintDuration=2300;
  function showWaypoints(explicit=false){
    if(!waypoints || (tour && !(explicit && tour.state==="paused")) || (!explicit && !preferences.landmarks))return;
    hintStart=performance.now();explicitHints=explicit;
  }
  function hideWaypoints(){
    hintStart=-Infinity;
    if(waypoints)waypoints.marks.visible=false;
  }
  function paintWaypoints(now){
    if(!waypoints)return;
    const age=now-hintStart, holding=drag?.stop!=null && drag.dist<=5;
    const visible=(!tour || (explicitHints && tour.state==="paused")) && (preferences.landmarks || explicitHints) && (age<hintDuration || holding);
    waypoints.marks.visible=visible;
    if(visible){
      const fade=reducedMotion.matches || holding ? 1 : Math.max(0,Math.min(1,age/120,(hintDuration-age)/340));
      waypoints.marks.material.opacity=.38*fade;
    }
  }
  const hintMatrix=new T.Matrix4(),hintPosition=new T.Vector3(),hintRay=new T.Ray();
  function waypointHit(e){
    if(!waypoints || !waypoints.marks.visible || waypoints.marks.material.opacity<.03)return;
    const hit=visibleHit([waypoints.marks]);
    if(hit && (!hasBench || !ray.ray.intersectBox(benchForPoints,occlusionPoint) ||
       occlusionPoint.distanceTo(ray.ray.origin)>hit.distance))return hit.instanceId;
    if(e.pointerType!=="touch")return;
    const rect=canvas.getBoundingClientRect();
    let nearest,limit=24*24;
    for(let i=0;i<waypoints.marks.count;i++){
      waypoints.marks.getMatrixAt(i,hintMatrix);
      hintPosition.setFromMatrixPosition(hintMatrix);
      hintRay.origin.copy(cam.position);
      hintRay.direction.subVectors(hintPosition,cam.position).normalize();
      if(hasBench && hintRay.intersectBox(benchForPoints,occlusionPoint) &&
        occlusionPoint.distanceToSquared(cam.position)<hintPosition.distanceToSquared(cam.position))continue;
      if(fixtures.length && !walking.clear(cam.position,hintPosition))continue;
      hintPosition.project(cam);
      if(hintPosition.z< -1 || hintPosition.z>1 || Math.abs(hintPosition.x)>1 || Math.abs(hintPosition.y)>1)continue;
      const dx=rect.left+(1+hintPosition.x)*rect.width/2-e.clientX,dy=rect.top+(1-hintPosition.y)*rect.height/2-e.clientY;
      const distance=dx*dx+dy*dy;
      if(distance<limit){nearest=i;limit=distance;}
    }
    return nearest;
  }
  function hit(e) {
    let r = canvas.getBoundingClientRect();
    ray.setFromCamera(
      new T.Vector2(
        ((e.clientX - r.left) / r.width) * 2 - 1,
        1 - ((e.clientY - r.top) / r.height) * 2,
      ),
      cam,
    );
    return visibleHit(targets)?.object;
  }
  const fingers=new Map();
  let pinch=null, wheelZoom=null, multiTouch=false, zoomed=false, editorSelection=0;
  const roomBounds=new T.Box3(new T.Vector3(-halfWidth,0,-halfDepth),new T.Vector3(halfWidth,building.height,halfDepth));
  const benchBounds=new T.Box3(new T.Vector3(-1.67,-1,-1.78),new T.Vector3(1.67,building.height,-.62));
  const transfer=tools?.wallTransfer?.({
    host,canvas,camera:cam,works,canMove:tools.canMove,
    size:{width:halfWidth,depth:halfDepth,height:roomHeight,theme,westWindow:building.westWindow},
    cast(e){screenRay({x:e.clientX,y:e.clientY},canvas.getBoundingClientRect());return ray.ray;},
    selected:()=>editorSelection,select(i){editorSelection=i;rulers.select(i);},
    refresh:updatePlacement,commit:onMove
  });
  function cancelDrag() {
    if(drag?.transfer){transfer.cancel();rulers.select(editorSelection);}
    else if(drag?.move){drag.move(0,0);updatePlacement();rulers.select(editorSelection);}
    drag=null;
  }
  function fingerPair() {
    const [a,b]=fingers.values();
    return {span:Math.hypot(a.x-b.x,a.y-b.y),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  function screenRay(point,rect) {
    ray.setFromCamera(new T.Vector2(2*(point.x-rect.left)/rect.width-1,1-2*(point.y-rect.top)/rect.height),cam);
  }
  function zoomAnchor(point,rect) {
    cancelProximity();
    detailBookmark=null;
    if(reading && travel)takeOverApproach();
    travel=null;
    cam.updateMatrixWorld();
    screenRay(point,rect);
    const forward=cam.getWorldDirection(new T.Vector3());
    const aimed=visibleHit(targets);
    const entry=reading&&guide>=0?mounted.get(works[guide].id):mounted.get(aimed?.object.userData.a?.id);
    let anchor;
    if(reading) {
      const plane=new T.Plane().setFromNormalAndCoplanarPoint(reading.normal,reading.faceCenter);
      anchor=ray.ray.intersectPlane(plane,new T.Vector3());
    }
    anchor ??= aimed?.point
      ?? ray.ray.intersectBox(roomBounds,new T.Vector3())
      ?? ray.ray.at(2,new T.Vector3());
    const depth=anchor.clone().sub(cam.position).dot(forward);
    return {rect,anchor,forward,entry,depth:Math.max(.18,depth)};
  }
  function beginPinch() {
    cancelDrag();
    const pair=fingerPair(),rect=canvas.getBoundingClientRect();
    if(pair.span<4 || !rect.width || !rect.height){pinch=null;return;}
    pinch={...zoomAnchor(pair,rect),span:pair.span};
  }
  function updatePinch() {
    if(fingers.size!==2)return;
    if(!pinch){beginPinch();return;}
    const pair=fingerPair();
    if(!pinch.detailRequested && pinch.entry && pair.span>pinch.span*1.04){
      pinch.detailRequested=true;details.choose(pinch.entry);
    }
    if(pair.span>=4)placeZoom(pinch,pair,pinch.depth*pinch.span/pair.span);
  }
  function fractionInside(start,end,low,high) {
    if(end>high && end>start)return Math.max(0,(high-start)/(end-start));
    if(end<low && end<start)return Math.max(0,(low-start)/(end-start));
    return 1;
  }
  const sightline=new T.Ray(),sightEnd=new T.Vector3();
  function constrainSightline(eye,destination) {
    // Stop on the line of sight at a wall, floor or ceiling. Sliding sideways
    // along a boundary would shift the detail away from the cursor.
    const fraction=Math.min(fractionInside(eye.x,destination.x,-halfWidth+.25,halfWidth-.25),
      fractionInside(eye.y,destination.y,.18,building.height-.18),
      fractionInside(eye.z,destination.z,-halfDepth+.25,halfDepth-.25));
    destination.lerpVectors(eye,destination,fraction);
    if(inPassage(eye)){
      // Pinching is for detail, never for passing through the side lining.
      destination.lerpVectors(eye,destination,Math.min(
        fractionInside(eye.x,destination.x,passage.x-jamb,passage.x+jamb),
        fractionInside(eye.y,destination.y,.18,passageHeight-.31)));
    }
    if(fixtures.length && !walking.clear(eye,destination)){
      let lo=0,hi=1;
      for(let i=0;i<16;i++){
        const t=(lo+hi)/2;
        if(walking.clear(eye,sightEnd.lerpVectors(eye,destination,t)))lo=t;else hi=t;
      }
      destination.lerpVectors(eye,destination,lo);
    }
    if(hasBench && !blocked(eye.x,eye.z)) {
      const length=destination.distanceTo(eye);
      if(length>0) {
        sightline.origin.copy(eye);
        sightline.direction.subVectors(destination,eye).normalize();
        if(sightline.intersectBox(benchBounds,sightEnd) && sightEnd.distanceTo(eye)<=length)
          sightline.at(Math.max(0,sightEnd.distanceTo(eye)-.01),destination);
      }
    }
  }
  function placeZoom(view,point,distance) {
    screenRay(point,view.rect);
    // The anchor remains on the same screen ray while the eye moves in 3D.
    const depth=T.MathUtils.clamp(distance,.18,cam.far*.8);
    const destination=ray.ray.direction.clone().multiplyScalar(-depth/ray.ray.direction.dot(view.forward)).add(view.anchor);
    if(!zoomed)remember();
    constrainSightline(cam.position,destination);
    zoomed=true;
    cam.position.copy(destination);
    if(reading)syncReadingTrack(destination);
    cam.updateMatrixWorld();
  }
  const rhythm=walkingRhythm();
  function handleWheel(e) {
    if(e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || drag || fingers.size)return;
    const mode=e.deltaMode;
    if(!e.deltaY || Math.abs(e.deltaX)>Math.abs(e.deltaY))return;
    const rect=canvas.getBoundingClientRect();
    if(!rect.width || !rect.height)return;
    endTour();
    hideWaypoints();
    e.preventDefault();
    const point={x:e.clientX,y:e.clientY};
    const view=zoomAnchor(point,rect);
    const unit=mode===1 ? 16 : mode===2 ? rect.height : 1;
    const step=T.MathUtils.clamp(e.deltaY*unit,-240,240)*.00135;
    if(step<0 && view.entry)details.choose(view.entry);
    // Carry unfinished notches forward only while aiming at the same detail.
    const previous=wheelZoom;
    const continueZoom=previous && previous.point.x===point.x && previous.point.y===point.y &&
      Math.sign(previous.end-previous.view.depth)===Math.sign(step);
    const base=continueZoom ? previous.end : view.depth;
    const end=T.MathUtils.clamp(base*Math.exp(step),.18,cam.far*.8);
    if(reducedMotion.matches) {
      wheelZoom=null;
      placeZoom(view,point,end);
    } else {
      wheelZoom={view,point,end,start:performance.now()};
    }
  }
  canvas.addEventListener("wheel",handleWheel,{passive:false,signal});
  function advanceWheel(now) {
    const {view,point,end,start}=wheelZoom;
    const t=T.MathUtils.clamp((now-start)/96,0,1);
    const eased=1-(1-t)**3;
    placeZoom(view,point,view.depth*(end/view.depth)**eased);
    if(t===1)wheelZoom=null;
  }
  function endTouch(e) {
    if(!fingers.delete(e.pointerId) || !multiTouch)return false;
    pinch=null;
    if(fingers.size===2)beginPinch();
    // Never turn the finger left on the glass into a tap, swipe or hanging operation.
    if(!fingers.size)multiTouch=false;
    return true;
  }
  canvas.addEventListener("pointerdown",e=>{
    if(e.button!==0)return;
    wheelZoom=null;
    if(e.pointerType==="touch") {
      if(drag && !fingers.has(drag.pointer))return;
      fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(fingers.size>1 || multiTouch) {
        endTour();
        hideWaypoints();
        canvas.setPointerCapture(e.pointerId);
        if(!multiTouch)host.dispatchEvent(new Event("gallerypinchstart"));
        multiTouch=true;
        if(fingers.size===2)beginPinch();
        return;
      }
    }
    if (drag || multiTouch) return;
    canvas.setPointerCapture(e.pointerId);
    if (guide < 0 || onMove) travel = null;
    canvas.focus({ preventScroll: true });
    const steering=!onMove && !!(mobile?.held || dialTick);
    let obj = transfer?.aiming || steering ? null : hit(e);
    const stop=obj || steering ? undefined : waypointHit(e);
    const index = obj ? works.indexOf(obj.userData.a) : -1;
    let gesture = "look";
    const onArt=obj?.userData.picture || obj?.userData.mountSurface;
    // Until a work is selected, the entire room is a surface for looking
    // around. Reserve swiping and close reading for the selected work.
    if (!onMove && onArt && index === guide) {
      if (reading) gesture = "pan";
      else if (!followsWall(works[index])) gesture = "switch";
    }
    drag = {
      pointer: e.pointerId,
      started: e.timeStamp,
      startX: e.clientX,
      startY: e.clientY,
      gesture, index,stop,axis:null,steering,
      heightPerPixel:onArt ? 2*Math.tan(T.MathUtils.degToRad(cam.fov/2))*
        Math.max(.18,groups[index].position.clone().sub(cam.position).dot(cam.getWorldDirection(new T.Vector3())))/Math.max(1,canvas.clientHeight) : 0,
      u: onArt ? obj.parent.worldToLocal(ray.intersectObject(obj)[0].point.clone()).x/works[index].width+.5 : undefined,
      x: e.clientX,
      y: e.clientY,
      dist: 0,
      obj: onMove && tools?.canMove?.()!==false && obj,
      click: obj,
    };
    if (drag.obj) {
      let center = obj.getWorldPosition(new T.Vector3()),
        normal = new T.Vector3(0, 0, 1).applyQuaternion(obj.parent.quaternion);
      drag.plane = new T.Plane().setFromNormalAndCoplanarPoint(normal, center);
      drag.grab = ray.ray.intersectPlane(drag.plane, new T.Vector3());
      if(transfer){
        rulers.select(index);
        transfer.begin(index,drag.grab);
        drag.transfer=true;
      }else if (tools) {
        const art=works[index];
        rulers.select(index);
        drag.members=tools.members(works,art);
        drag.move=tools.movement(drag.members,art.wall%2 ? halfDepth : halfWidth,roomHeight);
      }
      drag.origin = { x: obj.userData.a.x, y: obj.userData.a.y };
    }
  },{signal});
  canvas.addEventListener("pointermove",e=>{
    const finger=fingers.get(e.pointerId);
    if(finger) {
      finger.x=e.clientX;finger.y=e.clientY;
      if(multiTouch){updatePinch();return;}
    }
    if (!drag || e.pointerId !== drag.pointer) return;
    let dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    // A resting finger can move back and forth without leaving the tap radius.
    if(onMove)drag.dist+=Math.abs(dx)+Math.abs(dy);
    else drag.dist=Math.max(drag.dist,Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY));
    drag.x = e.clientX;
    drag.y = e.clientY;
    if(!onMove && (mobile?.held || dialTick) && !reading){
      drag.gesture="look";drag.steering=true;drag.axis=null;
    }
    if(drag.dist>5)hideWaypoints();
    if(tour){
      if(drag.dist<=5)return;
      endTour();
    }
    if((drag.gesture==="pan" || drag.gesture==="switch") && !drag.axis){
      const totalX=e.clientX-drag.startX,totalY=e.clientY-drag.startY;
      if(Math.max(Math.abs(totalX),Math.abs(totalY))<6)return;
      drag.axis=drag.index===guide && Math.abs(totalY)>Math.abs(totalX)*1.25 ? "vertical" : "horizontal";
      dx=totalX;dy=totalY;
    }
    if(drag.transfer){
      if(drag.dist>=6)transfer.move(e);
      return;
    }
    if (drag.obj) {
      let a = drag.obj.userData.a;
      hit(e);
      let point = ray.ray.intersectPlane(drag.plane, new T.Vector3());
      if (point && drag.grab) {
        let diff = point.sub(drag.grab),
          angle = walls[a.wall || 0],
          half = (a.wall % 2 ? halfDepth : halfWidth) - a.width / 2;
        if (drag.move) {
          drag.move(diff.x*Math.cos(angle)-diff.z*Math.sin(angle),diff.y);
          updatePlacement();
          return;
        }
        a.x = T.MathUtils.clamp(
          drag.origin.x + diff.x * Math.cos(angle) - diff.z * Math.sin(angle),
          -half,
          half,
        );
        a.y = T.MathUtils.clamp(
          drag.origin.y + diff.y,
          a.height / 2,
          4.5 - a.height / 2,
        );
        layout(drag.obj.parent, a);
        syncHanging(true);
      }
    } else if(drag.axis==="vertical"){
      setEyeLevel(cam.position.y+dy*drag.heightPerPixel);
    } else if (drag.gesture === "pan" && reading) {
      if (drag.dist > 3) takeOverApproach();
      // Move 35% of the drag distance on screen. During an interrupted
      // approach, use the close-reading scale to avoid a large sideways jump.
      const panWidth = Math.min(reading.fieldWidth, reading.closeFieldWidth);
      panTo(reading.x - 0.35 * dx * panWidth / canvas.clientWidth);
    } else if (drag.gesture === "look") {
      if (drag.dist > 5) { travel=null; stopInspection(); }
      else return;
      if(!drag.looking){
        drag.looking=true;
        dx=e.clientX-drag.startX;dy=e.clientY-drag.startY;
      }
      const sensitivity=onMove ? .003 : dragRate(e.pointerType,canvas.clientWidth);
      turn(-dx*sensitivity,-dy*sensitivity*.90);
    }
  },{signal});
  canvas.tabIndex = 0;
  const controlsHint=onMove ? "，拖作品到其他牆面，或按點牆移掛" : "，輕點空牆或按 Tab 顯示控制";
  canvas.setAttribute("aria-label", "展廳視角，可拖曳環視、雙指縮放或點地板前往"+controlsHint);
  canvas.setAttribute("aria-keyshortcuts","ArrowUp ArrowDown ArrowLeft ArrowRight W A S D E Q PageUp PageDown R");
  canvas.addEventListener("pointerup",e=>{
    if(endTouch(e))return;
    if (e.defaultPrevented) { cancelDrag(); return; }
    if (!drag || drag.pointer !== e.pointerId) return;
    if(drag.steering || (!onMove && mobile?.held)){drag=null;return;}
    if(drag.transfer && drag.dist>=6){
      drag=null;transfer.finish(e);return;
    }
    if(drag.transfer)transfer.cancel();
    if(transfer?.aiming && drag.dist<=5){
      drag=null;transfer.tap(e);return;
    }
    if(drag.obj)editorSelection=drag.index;
    const dx = e.clientX - drag.startX,
      dy = e.clientY - drag.startY;
    const isTap=onMove ? drag.dist<9 : drag.dist<=5 && Math.hypot(dx,dy)<=5;
    if(tour && isTap && drag.stop==null){
      drag=null;
      host.dispatchEvent(new Event("galleryblanktap",{cancelable:true}));
      return;
    }
    if (
      drag.gesture === "switch" && drag.axis!=="vertical" &&
      Math.abs(dx) > 42 &&
      Math.abs(dx) > Math.abs(dy) * 1.3
    )
      visitNeighbour(dx<0 ? "right" : "left",drag.index);
    else if(isTap && drag.stop!=null) {
      hit(e);
      if(waypointHit(e)===drag.stop){endTour();changeWork(drag.stop);}
    } else if (isTap && drag.click) {
      endTour();
      const work = drag.click.userData.a;
      if (onMove) {
        editorSelection=drag.index;
        rulers?.select(drag.index);
        if(drag.move){ drag.move(0,0); updatePlacement(); }
        onPick(work);
      }
      else if (drag.click.name==="museum-label") inspectLabel(drag.index);
      else if (!toggleDetail(drag)) {
        if (drag.gesture !== "pan") switchWork(drag.index, drag.u);
        else details.choose(mounted.get(work.id));
      }
    } else if (drag.obj) onMove(drag.obj.userData.a,drag.members ?? [drag.obj.userData.a]);
    else if (isTap && !onMove && !hit(e)) {
      const floorHit = visibleHit(gate ? [building.floor,gate.floor,...gate.screens] : [building.floor]);
      if (floorHit && !tour) {
        remember();stopInspection();hideWaypoints();
        if(gate && gate.screens.includes(floorHit.object))walkOut();
        else navigate(floorHit.point);
      } else if(e.button===0 && e.timeStamp-drag.started<600) {
        host.dispatchEvent(new Event("galleryblanktap",{cancelable:true}));
      }
    }
    drag = null;
  },{signal});
  function pointerCancelled(e) {
    if(!endTouch(e) && drag?.pointer===e.pointerId)cancelDrag();
  }
  canvas.addEventListener("pointercancel",pointerCancelled,{signal});
  canvas.addEventListener("lostpointercapture",pointerCancelled,{signal});
  let travel = null;
  function adjustCamera() {
    detailBookmark=null;
    if(tour){pauseTour(true);tour.reframe=true;}
    hideWaypoints();
    wheelZoom=null;
    if(travel && reading)syncReadingTrack(cam.position);
    travel=null;
    zoomed=true;
    inspectDue=true;
  }
  function setEyeLevel(value) {
    if(!Number.isFinite(value))return;
    adjustCamera();
    cam.position.y=T.MathUtils.clamp(value,.18,clearance(cam.position));
    if(reading)reading.origin.y=cam.position.y-reading.axis.y*reading.x;
    cam.updateMatrixWorld();
  }
  function setViewAngles(pitch,yawStep=0) {
    if(!Number.isFinite(pitch) || !Number.isFinite(yawStep))return;
    adjustCamera();
    cam.rotation.x=T.MathUtils.clamp(T.MathUtils.degToRad(pitch),-1.2,1.2);
    cam.rotation.y+=T.MathUtils.degToRad(yawStep);
    if(reading)reading.orientation.copy(cam.quaternion);
    cam.updateMatrixWorld();
  }
  function stepView(distance) {
    if(!Number.isFinite(distance) || !distance)return;
    if(guide<0){
      operate(distance>0 ? "前進" : "後退",Math.abs(distance)/walkMetres);
      return;
    }
    adjustCamera();
    const rect=canvas.getBoundingClientRect();
    const point={x:rect.left+rect.width/2,y:rect.top+rect.height/2};
    const view=zoomAnchor(point,rect);
    placeZoom(view,point,view.depth-distance*Math.min(1,view.depth));
  }
  function walkAxes(side,forward){
    const yaw=cam.rotation.y;
    const x=side*Math.cos(yaw)-forward*Math.sin(yaw);
    const z=-(side*Math.sin(yaw)+forward*Math.cos(yaw));
    const length=Math.hypot(x,z);
    if(!length)return;
    const steps=Math.ceil(length/.09),dx=x/steps,dz=z/steps;
    inspectDue=true;
    for(let i=0;i<steps && !disposed && !returning;i++){
      const p=cam.position;
      const next=onMove ? resolveStep(p,p.x+dx,p.z+dz)
        : assistedStep(p,dx,dz,resolveStep,forward>0 && Math.abs(side)<forward*.3);
      rhythm.travel(next.x-p.x,next.z-p.z);
      p.x=next.x;p.z=next.z;
      if(approachZ(p)>=sill-.0001)returnToArcade();
    }
  }
  function operate(action,dt,speed=1,rotationRate=.48) {
    hideWaypoints();
    wheelZoom=null;
    if(action==="升高" || action==="降低"){
      setEyeLevel(cam.position.y+(action==="升高"?1:-1)*dt*.52);
      return;
    }
    if (reading && (action==="左移" || action==="右移")) {
      if(travel)takeOverApproach();
      panTo(reading.x+(action==="左移"?-1:1)*reading.fieldWidth*.35*dt);
      return;
    }
    stopInspection();
    travel=null;
    const forward=Number(action==="前進")-Number(action==="後退");
    const side=Number(action==="右移")-Number(action==="左移");
    if (forward || side) {
      const distance=dt*walkMetres*speed;
      walkAxes(side*distance,forward*distance);
    } else {
      turn((Number(action==="左轉")-Number(action==="右轉"))*dt*rotationRate,
        (Number(action==="抬頭")-Number(action==="低頭"))*dt*.40);
    }
  }
  let spaceHeld=false;
  function turn(yaw,pitch) {
    if(yaw || pitch)inspectDue=true;
    cam.rotation.y+=yaw;
    cam.rotation.x=T.MathUtils.clamp(cam.rotation.x+pitch,-1.2,1.2);
  }
  const mobile = (!onMove || tools) && !tools?.mountPreview
    ? mobileControls(host,turn,()=>Boolean(travel || guide>=0 || drag || multiTouch || wheelZoom),
      {},()=>spaceHeld ? "轉動視角" : reading ? "左右閱覽" : preferences.pace) : null;
  const shortcuts={KeyW:"前進",KeyS:"後退",KeyA:"左移",KeyD:"右移",
    KeyE:"升高",PageUp:"升高",KeyQ:"降低",PageDown:"降低",
    ArrowUp:"前進",ArrowDown:"後退",ArrowLeft:"左轉",ArrowRight:"右轉"};
  const turning={ArrowUp:"抬頭",ArrowDown:"低頭",ArrowLeft:"左轉",ArrowRight:"右轉"};
  const actionFor=code=>(spaceHeld && turning[code]) || shortcuts[code];
  function blocked(x, z) {
    return walking.blocked(x,z);
  }
  let inspectDue=false,nextDetailCheck=0;
  const deferredWorks=works.some(a=>typeof a.loadOriginal==="function");
  const proximity=nearbyArtworks(caster=>{
    const data=visibleHit(targets,caster)?.object.userData;
    if(data?.picture)return mounted.get(data.a.id);
  });
  function cancelProximity(){
    inspectDue=false;
    proximity.reset();
  }
  function resolveStep(pos,x,z) {
    x=T.MathUtils.clamp(x,-halfWidth+.4,halfWidth-.4);
    if(inPassage(pos))x=T.MathUtils.clamp(x,passage.x-jamb,passage.x+jamb);
    z=inOpening(x)
      ? passage.side*T.MathUtils.clamp(z*passage.side,-halfDepth+.4,halfDepth+sill)
      : T.MathUtils.clamp(z,-halfDepth+.4,halfDepth-.4);
    // Project against the actual face of a rotated display, not the world
    // axes. This also handles the short segments of a curved partition.
    for(const b of walking.boxes){
      const u=(x-b.x)*b.c-(z-b.z)*b.s,v=(x-b.x)*b.s+(z-b.z)*b.c;
      if(Math.abs(u)>=b.u || Math.abs(v)>=b.v)continue;
      const prev=(pos.x-b.x)*b.c-(pos.z-b.z)*b.s;
      if(Math.abs(prev)>=b.u-1e-6){
        const correction=Math.sign(prev)*(b.u+.00001)-u;
        x+=correction*b.c;z-=correction*b.s;
      }else{
        const correction=Math.sign(v||1)*(b.v+.00001)-v;
        x+=correction*b.s;z+=correction*b.c;
      }
    }
    if(Math.abs(x)>halfWidth-.4+1e-6 || (Math.abs(z)>halfDepth-.4+1e-6 && !inPassage({x,z})) ||
       blocked(x,z) || (!blocked(pos.x,pos.z) && !walking.clear(pos,{x,z})))return {x:pos.x,z:pos.z};
    return {x,z};
  }
  const marker = new T.Mesh(
    new T.RingGeometry(0.12, 0.17, 40),
    new T.MeshBasicMaterial({
      color: 0xffedc8,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    }),
  );
  marker.name="gallery-floor-waypoint";
  marker.rotation.x = -Math.PI / 2;
  marker.visible = false;
  scene.add(marker);
  function keepTourEyeInside(eye) {
    eye.x=T.MathUtils.clamp(eye.x,-halfWidth+.4,halfWidth-.4);
    eye.y=T.MathUtils.clamp(eye.y,.18,building.height-.18);
    eye.z=T.MathUtils.clamp(eye.z,-halfDepth+.4,halfDepth-.4);
    if(!blocked(eye.x,eye.z))return;
    if(fixtures.length){walking.free(eye);return;}
    const dx=1.79-Math.abs(eye.x),back=eye.z+1.91,front=-.49-eye.z;
    if(dx<Math.min(front,back))eye.x=eye.x<0 ? -1.79 : 1.79;
    else eye.z=front<back ? -.49 : -1.91;
  }
  function walkingDetour(start,end) {
    // A visible point in the next space still requires both jambs to be
    // cleared. Hand over to the ordinary fixture graph just inside the room.
    const from=inPassage(start),to=inPassage(end);
    if(from && to)return null;
    if((from || to) && inOpening(start.x) && inOpening(end.x) && walking.clear(start,end))return null;
    const threshold=from||to ? {x:passage.x,z:passage.side*(halfDepth-.48)} : null;
    const path=walking.route(from?threshold:start,to?threshold:end);
    if(!path)return false;
    if(from)path.unshift(threshold);
    if(to)path.push(end);
    if(path.length===1)return null;
    // Use one path for built-in seating and curator-added fixtures, and
    // interpolate eye level over the actual length rather than at each bend.
    const curve=new T.CurvePath();
    const span=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
    const length=path.reduce((sum,p,i)=>sum+span(path[i-1]||start,p),0);
    let previous=start,covered=0;
    for(const p of path){
      covered+=span(previous,p);
      const next=p===end ? end : new T.Vector3(p.x,T.MathUtils.lerp(start.y,end.y,covered/length),p.z);
      if(!previous.equals(next))curve.add(new T.LineCurve3(previous,next));
      previous=next;
    }
    return curve;
  }
  function routeBlocked(){
    travel=null;marker.visible=false;
    if(tour)endTour();
    stopInspection();
    host.dispatchEvent(new Event("routeblocked"));
  }
  function walkOut(){
    const end=new T.Vector3(passage.x,1.60,passage.side*(halfDepth+sill));
    navigate(end,new T.Vector3(end.x,1.60,end.z+passage.side));
    if(travel){
      travel.returning=true;
      travel.duration=reducedMotion.matches?1:T.MathUtils.clamp(230+travel.curve.getLength()*160,350,1750);
    }
  }
  function navigate(point, look = null, savedRotation = null) {
    // A bookmark is an already visited pose. Zoom can reach 25 cm from a wall.
    const end = savedRotation ? point.clone() : new T.Vector3(
      T.MathUtils.clamp(point.x, -halfWidth + .4, halfWidth - .4),
      look ? point.y : cam.position.y,
      T.MathUtils.clamp(point.z, -halfDepth + .4, halfDepth - .4),
    );
    if(passage && approachZ(point)>-.4 && Math.abs(point.x-passage.x)<=passageWidth/2){
      end.x=T.MathUtils.clamp(point.x,passage.x-jamb,passage.x+jamb);
      end.z=passage.side*(halfDepth+Math.min(sill,approachZ(point)));
    }
    // A visible patch of floor may be too close to a bench or partition
    // for the visitor's clearance. Choose the nearest safe spot on that side.
    if(blocked(end.x,end.z) && !walking.free(end))return routeBlocked();
    const start=cam.position.clone(),path=walkingDetour(start,end);
    if(path===false)return routeBlocked();
    marker.position.set(end.x, 0.014, end.z);
    marker.visible = !look;
    const curve=path || new T.CurvePath();
    if(!path && start.distanceToSquared(end)>1e-6)curve.add(new T.LineCurve3(start,end));
    // At the viewing position a second click may only need to turn the camera.
    const distance=curve.curves.length ? curve.getLength() : 0;
    travel = {
      curve,
      end,
      look,
      returning:!savedRotation && approachZ(end)>=sill-.0001,
      started: performance.now(),
      duration: look
        ? Math.min(2800, Math.max(750, distance*250))
        : reducedMotion.matches ? 1 : 1000*floorSeconds(distance,walkMetres*preferences.pace),
      rotation: cam.quaternion.clone(),savedRotation,
    };
  }
  function resetView() {
    rhythm.reset();
    remember();
    hideWaypoints();
    endTour();
    cancelProximity();details.clear();
    blur();
    zoomed=false;
    travel=null;
    marker.visible=false;
    stopInspection();
    setEntrance();
    cam.position.copy(station);
    cam.lookAt(entranceLook);
    cam.updateMatrixWorld();
    canvas.focus({preventScroll:true});
    host.dispatchEvent(new Event("viewreset"));
  }
  let wholeWall;
  if (onMove) {
    const reset=document.createElement("button");
    reset.type="button";
    reset.textContent="對準作品";
    reset.setAttribute("aria-keyshortcuts","R");
    reset.style.cssText="position:absolute;right:8px;top:8px;z-index:2";
    reset.onclick=()=>focus(editorSelection);
    if(transfer){
      const angles=document.createElement("div"),wide=document.createElement("button");
      angles.className="wall-angles";reset.removeAttribute("style");
      wide.type="button";wide.textContent="看整牆";
      wide.onclick=wholeWall=()=>{
        const a=works[editorSelection],side=a.wall%2,angle=walls[a.wall];
        const span=side?halfDepth:halfWidth,depth=side?halfWidth:halfDepth;
        const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
        const distance=Math.min(2*depth-.9,Math.max(roomHeight*.9,span*1.5/cam.aspect));
        travel=null;wheelZoom=null;zoomed=false;
        cam.position.copy(normal).multiplyScalar(distance-depth+.2);
        cam.position.y=Math.min(roomHeight*.5,2.35);
        cam.lookAt(-normal.x*depth,cam.position.y,-normal.z*depth);
        const extent=Math.max(roomHeight*.54,span*1.22/cam.aspect);
        cam.fov=T.MathUtils.clamp(T.MathUtils.radToDeg(2*Math.atan(extent/distance)),58,116);
        cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
      };
      angles.append(wide,reset);host.append(angles);
    }else host.append(reset);
  }
  const arrowStep=.14/walkMetres;
  function key(e) {
    if(playbackPaused || host.closest("[inert]"))return;
    if(e.type==="keydown" && e.target.closest?.("#quickPanel"))return;
    if(e.key==="Escape" && (drag?.transfer || transfer?.aiming)){
      cancelDrag();transfer.cancel();return;
    }
    const code=e.code || (e.key.length===1 ? "Key"+e.key.toUpperCase() : e.key);
    if(!shortcuts[code] && code!=="KeyR" && code!=="Space") return;
    if(e.type==="keyup") {
      if(code==="Space") spaceHeld=false;
      const motion=keys.get(code);
      if(motion && !motion.mixed){
        // Match the lobby tap even when both key events land between frames.
        // Never leave a queued step running after release.
        const turn=turnKey(code);
        const minimum=turn ? turnTap*preferences.turnSpeed : elevationKeys[code] ? .04/.52 :
          (reading && (code==="KeyA" || code==="KeyD")) ? .065 : arrowStep;
        const remaining=minimum-motion.applied;
        if(remaining>0)operate(motion.action,remaining,keyboardPace(),turn ? 1 : .48);
      }
      keys.delete(code);
      return;
    }
    if(e.altKey || e.metaKey || e.ctrlKey || document.querySelector("dialog[open]")) return;
    const field=e.target.closest?.("input,textarea,select,[contenteditable=true]");
    if(field && field.getClientRects().length &&
       !(field.type==="range" && code.startsWith("Key") && !elevationKeys[code])) return;
    if(host.getBoundingClientRect().bottom<40 || host.getBoundingClientRect().top>innerHeight) return;
    if(code==="Space" && e.target.closest?.("button,a,summary") && !e.target.closest(".walk-stick")) return;
    e.preventDefault();
    endTour();
    if(!e.repeat && !onMove)host.dispatchEvent(new Event("gallerynavigate"));
    if(code==="Space") { spaceHeld=true; return; }
    if(keys.has(code) || (code==="KeyR" && e.repeat)) return;
    if(code==="KeyR"){if(onMove)focus(editorSelection);else resetView();return;}
    keys.set(code,{start:performance.now(),applied:0,action:actionFor(code),mixed:false});
  }
  window.addEventListener("keydown", key, {signal});
  window.addEventListener("keyup", key, {signal});
  let blur = () => {
    if(travel && !travel.look)travel=null;
    cancelDrag();
    fingers.clear();multiTouch=false;pinch=null;wheelZoom=null;
    keys.clear();
    mobile?.release();
    spaceHeld=false;
  };
  window.addEventListener("blur", blur, {signal});
  function syncSize(){
    if(disposed)return;
    wheelZoom=null;
    let w = host.clientWidth,
      h = host.clientHeight;
    if(!w || !h)return;
    if(onMove){
      // Keep the studio sharp while stationary, even on a slow renderer.
      // Bound the drawing buffer independently of the source texture size.
      const budget=matchMedia("(pointer:coarse)").matches ? 2600000 : 4800000;
      const ratio=Math.min(Math.max(1.5,devicePixelRatio),3,Math.sqrt(budget/(w*h)));
      if(renderer.getPixelRatio()!==ratio)renderer.setPixelRatio(ratio);
    }
    const previous=renderer.getSize(new T.Vector2());
    if(previous.x!==w || previous.y!==h)renderer.setSize(w,h,false);
    invalidateReflection();
    const previousAspect=cam.aspect;
    cam.aspect = w / h;
    if(!onMove && compact && Math.abs(previousAspect-cam.aspect)>.01)cam.fov=visitorFov(cam.aspect);
    cam.updateProjectionMatrix();
    if(tour){
      if(Math.abs(previousAspect-cam.aspect)>.01){
        if(reading && tour.phase==="roll" && !travel){
          const progress=tour.rollClock??0;
          const fraction=reading.limit ? reading.x/reading.limit : 0;
          tour.frame=makeTourFrame();
          startTourRoll(0,false);
          if(!tour)return;
          panTo(fraction*reading.limit);
          if(!tour)return;
          tour.elapsed=1.1+progress*rollDuration();tour.last=null;
        }else if(tour.state==="paused")tour.reframe=true;
        else visitTourStop(tour.stop);
      }
      return;
    }
    if(tools?.mountPreview && !zoomed)focus(0);
    if(zoomed) {
      if(reading)syncReadingTrack(cam.position);
      if(fingers.size===2)beginPinch();
    } else if(reading)startReading(reading.x,false);
    else if(guide>=0 && !onMove)focus(guide,false);
    else if(!onMove && cam.position.distanceToSquared(station)<1e-8) {
      const toward=entranceLook.clone().sub(station).normalize();
      if(cam.getWorldDirection(new T.Vector3()).dot(toward)>.99999) {
        setEntrance();
        cam.position.copy(station);
        cam.lookAt(entranceLook);
      }
    }
  }
  const ro=new ResizeObserver(syncSize);
  ro.observe(host);
  const frameMeter=document.getElementById("frameMeter");
  let elapsed=0,frames=0;
  let quality="自動",lastAdjust=-Infinity,stillSince=0;
  // Measure the continuous gesture itself. Idle frames and pauses spent
  // loading a new texture are a poor predictor of a phone's fill rate.
  const governor=indoorResolution();
  function movementRatio(now,ms){
    const moved=!cam.position.equals(lastPose)||!cam.quaternion.equals(lastRotation);
    if(moved){
      stillSince=now;lastPose.copy(cam.position);lastRotation.copy(cam.quaternion);
    }
    const ratio=governor.sample(quality,compact,canvas.clientWidth,canvas.clientHeight,
      moved && now-lastAdjust>=95,ms);
    if(now-lastAdjust>650 && Math.abs(ratio-renderer.getPixelRatio())>.065){
      renderer.setPixelRatio(ratio);lastAdjust=now;invalidateReflection();
    }
  }
  const lastPose=new T.Vector3(),lastRotation=new T.Quaternion();
  let last = performance.now(),dialTick=null;
  function renderFrame(now) {
    if(disposed || playbackPaused || renderer.getContext().isContextLost())return;
    try{drawFrame(now);}
    catch(error){
      // An animation callback is outside the promise that opened this
      // room. Notify its owner instead of leaving a loading veil forever.
      if(canvas.dispatchEvent(new CustomEvent("galleryrendererror",{cancelable:true,detail:error})))throw error;
      console.warn("重新建立展廳畫面",error);
    }
  }
  function drawFrame(now) {
    let dt = Math.min(onMove ? .045 : .09, Math.max(0, (now - last) / 1000));
    dialTick?.(now,dt);
    const ms=now-last;
    last = now;
    if (ms>0 && ms<300 && !document.hidden) {
      elapsed+=ms; frames++;
      if(elapsed>=1500) {
        if(frameMeter)frameMeter.textContent=Math.round(1000*frames/elapsed)+" FPS";
        elapsed=frames=0;
      }
    } else {elapsed=frames=0;}
    let lateral=0,longitudinal=0,cap=0;
    if(mobile && mobile.vector.lengthSq()>0) {
      endTour();
      const {x,y}=mobile.vector;
      if (spaceHeld) {
        if(x) operate(x>0?"右轉":"左轉",dt*Math.abs(x));
        if(y) operate(y>0?"低頭":"抬頭",dt*Math.abs(y));
      } else if (reading) {
        const axis=mobile.readingAxis;
        if (axis) {
          takeOverApproach();
          panTo(reading.x + axis * Math.min(reading.fieldWidth,reading.closeFieldWidth) * .20 * dt);
        }
      }
      else {
        cap=mobile.walkScale(preferences.pace);
        lateral=x*cap;longitudinal=-y*cap;
      }
    }
    for(const [code,motion] of keys) {
      const action=actionFor(code);
      const held=Math.min(dt,Math.max(0,(now-motion.start)/1000));
      const side=Number(action==="右移")-Number(action==="左移");
      const forward=Number(action==="前進")-Number(action==="後退");
      if(turnKey(code)){
        const angle=held*turnRate(now-motion.start)*preferences.turnSpeed;
        operate(action,angle,1,1);
        motion.applied+=angle;
      }else if((side || forward) && !(side && reading)){
        const pace=keyboardPace(now-motion.start);
        cap=Math.max(cap,pace);
        const fraction=dt>0 ? held/dt : 0;
        lateral+=side*pace*fraction;longitudinal+=forward*pace*fraction;
        motion.applied+=held;
      }else{
        const ramp=Math.max(0,Math.min(1,(now-motion.start)/180));
        const amount=held*(.3+.7*ramp*ramp*(3-2*ramp))*(code.startsWith("Arrow") ? .2 : 1);
        operate(action,amount);
        motion.applied+=amount;
      }
      if(action!==motion.action) motion.mixed=true;
    }
    // Combine directions before collision testing. Diagonals, duplicate keys
    // and simultaneous stick + key input cannot outrun the selected pace.
    const length=Math.hypot(lateral,longitudinal);
    if(length){
      hideWaypoints();wheelZoom=null;stopInspection();travel=null;
      const amount=walkMetres*dt*Math.min(1,cap/length);
      walkAxes(lateral*amount,longitudinal*amount);
    }
    if (travel && tour?.state!=="paused") {
      if(!travel.look){
        inspectDue=true;
        // Limit the ground covered after a missed frame, on straight
        // routes as well as bends. Compiling a new finish may otherwise
        // skip a full stride. Reduced-motion hops stay instantaneous.
        if(travel.duration>1){
          const gap=Math.min(ms,now-travel.started);
          travel.started+=Math.max(0,gap-110);
        }
      }
      const t = T.MathUtils.clamp(
          (now - travel.started) / travel.duration,
          0,
          1,
        ),
        ease = travel.look ? t*t*(3-2*t) : floorProgress(t,travel.duration/1000);
      // Equal ratios of viewing distance feel like equal changes in magnification.
      const ratio = travel.readDistanceRatio ?? 1;
      const pathFraction = Math.abs(1-ratio)>.02 ? (ratio - Math.pow(ratio,1-ease))/(ratio-1) : ease;
      const {x:startX,z:startZ}=cam.position;
      if (travel.curve.curves.length)
        cam.position.copy(travel.curve.getPoint(pathFraction));
      else cam.position.copy(travel.end);
      if((!travel.look||travel.returning)&&travel.duration>1)
        rhythm.travel(cam.position.x-startX,cam.position.z-startZ);
      if (travel.look) {
        const final = travel.savedRotation || new T.Quaternion().setFromRotationMatrix(
          new T.Matrix4().lookAt(cam.position, travel.look, cam.up),
        );
        cam.quaternion.slerpQuaternions(travel.rotation, final, ease);
      }
      if (reading && travel.readStart !== undefined)
        cam.position.addScaledVector(reading.axis,(reading.x-travel.readStart)*ease);
      if (t === 1) {
        if(travel.returning)returnToArcade();
        const manualArrival=travel.look && guide>=0 && !tour && !onMove;
        travel = null;
        if (reading) placeOnTrack();
        if(manualArrival)host.dispatchEvent(new Event("gallerymanualfocus"));
      }
    }
    advanceTour(now);
    // Navigation hints live in the visitor's view, outside the cached floor reflection.
    if(waypoints)waypoints.marks.visible=false;
    for (let { img, ctx, tex } of animated) {
      if (img.complete && img.naturalWidth) {
        ctx.drawImage(img, 0, 0, 512, 512);
        tex.needsUpdate = true;
      }
    }
    building.animateClimate(now,reducedMotion.matches);
    lighting.update();
    if(wheelZoom)advanceWheel(now);
    if(gate){
      cam.position.y=Math.min(cam.position.y,clearance(cam.position));
    }
    if (!travel) marker.visible = false;
    if(deferredWorks && !onMove){
      // A deliberate selection or zoom owns the detail slot. Only recheck
      // free navigation once the final camera position has been reached.
      const automatic=guide<0 && !travel && !tour && !wheelZoom && !pinch;
      if(!automatic)cancelProximity();
      if(now>=nextDetailCheck && (inspectDue || details.active || proximity.pending)){
        nextDetailCheck=now+175;
        cam.updateMatrixWorld();
        if(automatic && (inspectDue || proximity.pending)){
          inspectDue=false;
          const active=details.active;
          const nearby=proximity.sample(cam,active,now);
          if(nearby!==active)details.choose(nearby,false);
        }
        details.update(cam);
      }
    }
    const stride=rhythm.frame(ms/1000,!onMove&&!tour&&!reading&&
      (!travel||!travel.look||travel.returning),preferences.naturalWalk&&!reducedMotion.matches);
    rhythm.apply(cam);
    try{
      if(!onMove)movementRatio(now,ms);
      if(rolls.length && now>=nextRollCheck){
        cam.updateMatrixWorld();
        nextRollCheck=now+70;
        for(const check of rolls)check();
      }
      uploads?.present(now,now===stillSince);
      if((probeQueued || capture) && (onMove || now-stillSince>430))captureEnvironment();
      if(probeLit && probeMix<1){
        probeMix=Math.min(1,probeMix+Math.min(.04,dt)/.56);
        scene.environmentIntensity=skyIntensity*T.MathUtils.smoothstep(probeMix,0,1);
        invalidateReflection();
      }
      const cameraChanged=!cam.position.equals(reflectedPosition)||!cam.quaternion.equals(reflectedRotation);
      const movingArtwork=animated.length || videos.some(video=>video.readyState>=2&&!video.paused);
      if(surfaceReady)glassReflection?.render(cam,reflectionDirty || (movingArtwork && now-lastReflection>=42),now);
      if (surfaceReady && (reflectionDirty || cameraChanged || (movingArtwork && now-lastReflection>=42))
        && renderReflectiveFloor(now)) {
        reflectedPosition.copy(cam.position);
        reflectedRotation.copy(cam.quaternion);
        lastReflection=now;
        reflectionDirty=false;
      }
      if(!onMove)footsteps(cam.position,"gallery",0,cam.rotation.y,theme==="calligraphy" || design?.floor==="木地板" ? "wood":"stone",stride.beat);
      paintWaypoints(now);
      renderer.render(scene, cam);
      contactPass?.draw(cam,false,quality);
    }finally{rhythm.restore(cam);}
    if(surfaceReady && arrivalArtworkReady && markDrawn && !renderer.getContext().isContextLost()) {
      markDrawn();
      markDrawn=null;
    }
    rulers?.draw();
  }
  function walkIn(){
    if(passage && connection.walking && !reducedMotion.matches){
      navigate(new T.Vector3(passage.x,1.6,passage.side*(halfDepth-.68)));
      if(travel)travel.duration=950;
    }
  }
  if(!onMove)syncSize();
  walkIn();
  prepareProbe();
  renderer.setAnimationLoop(renderFrame);
  // Measure the projected mounted envelope, including a rotated frame or an
  // asymmetric scroll. A single fill ratio works for both portrait and landscape.
  function viewingFrame(i) {
    const {bounds,wall,center}=hanging[i] ?? mountedBounds(works[i],i),angle=walls[wall];
    const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
    const {face,g}=mounted.get(works[i].id);
    const at=new T.Vector3(center.x*Math.cos(angle),center.y,-center.x*Math.sin(angle))
      .addScaledVector(normal,g.position.dot(normal)+face.position.z);
    const size=bounds.getSize(new T.Vector2());
    const fit=Math.max(size.x/Math.max(.1,cam.aspect),size.y)/(2*Math.tan(cam.fov*Math.PI/360));
    const distance=cam.position.clone().sub(at).dot(normal);
    return {at,normal,fit,fill:fit/Math.max(.01,distance)};
  }
  function switchWork(i,u) {
    return changeWork(i,u);
  }
  function viewingDepthRatio(i,end) {
    const {at,normal}=viewingFrame(i);
    const depth=eye=>Math.max(.01,eye.clone().sub(at).dot(normal));
    return depth(cam.position)/depth(end);
  }
  function toggleDetail(tap) {
    if(travel || tap.u==null || (!zoomed && !detailBookmark && !reading))return false;
    const i=tap.index;
    // Only react on the work itself. Include the visible sides when the
    // actual edge has disappeared beyond the screen during magnification.
    const rect=canvas.getBoundingClientRect(), x=(tap.startX-rect.left)/rect.width;
    const side=x<.1 ? -1 : x>.9 ? 1 : tap.u<.15 ? -1 : tap.u>.85 ? 1 : 0;
    if(!side)return false;
    if(detailBookmark?.index===i && detailBookmark.side===side) {
      const saved=detailBookmark;
      const ratio=viewingDepthRatio(i,saved.eye);
      selectWork(i,true);
      zoomed=true;reading=saved.track;
      if(reading)onRead(reading.limit ? (reading.x+reading.limit)/(2*reading.limit) : .5);
      if(reducedMotion.matches){
        cam.position.copy(saved.eye);cam.quaternion.copy(saved.rotation);
        cam.updateMatrixWorld();
      }else{
        navigate(saved.eye,saved.aim,saved.rotation);
        if(!travel)return false;
        travel.readDistanceRatio=ratio;
        travel.duration=ratio>4 ? 870 : 620;
      }
    }else{
      if((!zoomed && !reading) || (reading && i!==guide) || viewingFrame(i).fill<.84)return false;
      const eye=cam.position.clone(),rotation=cam.quaternion.clone();
      const aim=eye.clone().add(cam.getWorldDirection(new T.Vector3()));
      const track=reading;
      changeWork(i,undefined,true);
      if(travel){
        travel.readDistanceRatio=viewingDepthRatio(i,travel.end);
        travel.duration=Math.min(travel.duration,870);
      }
      if(followsWall(works[i]))onPick(null);
      detailBookmark={index:i,side,eye,rotation,aim,track};
      return true;
    }
    host.dispatchEvent(new Event("gallerymanualfocus"));
    return true;
  }
  function viewingFill(){
    if(!compact)return .71;
    const h=Math.max(1,host.clientHeight);
    const clearance=host.clientWidth<520 ? 118 : 80;
    return T.MathUtils.clamp(1-2*clearance/h,.36,.60);
  }
  function focus(i, animate = false) {
    const g = groups[i];
    if (!g) return;
    wheelZoom=null;zoomed=false;
    if(onMove)editorSelection=i;
    rulers?.select(i);
    if(tools && onMove) {
      if(transfer){transfer.cancel();cam.fov=64;cam.updateProjectionMatrix();}
      const art=works[i], box=tools.envelope(tools.members(works,art));
      const angle=walls[art.wall], mid=(box.left+box.right)/2, center=g.position.clone();
      center.x+=(mid-art.x)*Math.cos(angle);
      center.z-=(mid-art.x)*Math.sin(angle);
      center.y=tools.mountPreview ? (box.top+box.bottom)/2 : box.top/2;
      const tan=Math.tan(T.MathUtils.degToRad(cam.fov/2));
      const aspect=host.clientWidth/Math.max(1,host.clientHeight);
      const fit=tools.mountPreview
        ? Math.max((box.right-box.left)/Math.max(.1,aspect),box.top-box.bottom)/(1.74*tan)+.08
        : Math.max((box.right-box.left+.85)/Math.max(.1,aspect),box.top+.65)/(2*tan);
      const available=2*(art.wall%2 ? halfWidth : halfDepth)-.55-(art.z || 0);
      cam.position.copy(center).addScaledVector(new T.Vector3(Math.sin(angle),0,Math.cos(angle)),Math.min(available,Math.max(tools.mountPreview ? .18 :2.4,fit)));
      // Old drafts could carry a long wall's horizontal coordinate onto a short wall.
      // Even in those drafts the editor's eye must stay inside the gallery.
      cam.position.clamp(new T.Vector3(-halfWidth+.25,.18,-halfDepth+.25),
        new T.Vector3(halfWidth-.25,roomHeight-.18,halfDepth-.25));
      cam.lookAt(center);cam.updateMatrixWorld(true); travel=null;
      return;
    }
    const {at:center,normal,fit}=viewingFrame(i);
    const distance=Math.min(cam.far*.8,Math.max(.4,fit/viewingFill()));
    const dest=center.clone().addScaledVector(normal,distance);
    const custom=works[i].guide?.view;
    if(custom && walking.inside(custom.x,custom.z)){
      const eye=new T.Vector3(custom.x,1.60,custom.z);
      if(!compact || eye.clone().sub(center).dot(normal)>=distance)dest.copy(eye);
    }
    keepTourEyeInside(dest);
    if(fixtures.length && !walking.route(cam.position,dest))return routeBlocked();
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches)
      navigate(dest,center);
    else {
      travel = null;
      cam.position.copy(dest);
      cam.lookAt(center);
    }
  }
  function stopInspection() {
    detailBookmark=null;
    if (guide >= 0 && !onMove) {
      reading = null;
      guide = -1;
      onPick(null);
    }
  }
  function startReading(x, animate, margin) {
    wheelZoom=null;zoomed=false;
    const g=groups[guide], a=works[guide];
    const angle=walls[a.wall || 0];
    const normal=new T.Vector3(Math.sin(angle),0,Math.cos(angle));
    const {mount,face}=mounted.get(a.id),spec=mount.userData.spec;
    const axis=new T.Vector3(1,0,0);
    if(spec.isHandscroll)axis.applyQuaternion(g.quaternion);
    else axis.set(Math.cos(angle),0,-Math.sin(angle));
    const centerOffset=spec.isHandscroll ? (spec.left+spec.right)/2 : 0;
    const rollWidth=spec.isHandscroll ? spec.width : a.width;
    // Keep the mounting visible on tap. A guided tour has its own framing.
    margin??=Math.max(spec.height/(a.height*viewingFill()),Math.min(rollWidth/a.height,1.3)/cam.aspect);
    const faceCenter=g.position.clone().addScaledVector(normal,face.position.z).addScaledVector(axis,centerOffset);
    const halfAngle=T.MathUtils.degToRad(cam.fov/2);
    const closest=margin>1 ? .30 : 0;
    const distance=Math.max(closest,a.height*margin/(2*Math.tan(halfAngle)));
    const fieldWidth=2*distance*Math.tan(halfAngle)*cam.aspect;
    const limit=Math.max(0,(rollWidth-fieldWidth)/2);
    x=T.MathUtils.clamp(x,-limit,limit);
    const origin=faceCenter.clone().addScaledVector(normal,distance);
    const at=faceCenter.clone().addScaledVector(axis,x);
    const dest=origin.clone().addScaledVector(axis,x);
    const orientation=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(dest,at,cam.up));
    if(fixtures.length && !walking.route(cam.position,dest))return routeBlocked();
    reading={x,axis,normal,faceCenter,origin,orientation,fieldWidth,closeFieldWidth:fieldWidth,limit,rollWidth,centerOffset};
    if (animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      navigate(dest,at);
      if(!travel)return;
      travel.readStart=x;
      travel.readDistanceRatio=cam.position.distanceTo(at)/distance;
    } else {
      travel=null;
      cam.position.copy(dest);
      cam.lookAt(at);
    }
    onRead(limit ? (x+limit)/(2*limit) : .5);
  }
  function syncReadingTrack(position) {
    const relative=position.clone().sub(reading.faceCenter);
    const distance=Math.max(.18,relative.dot(reading.normal));
    reading.origin.copy(reading.faceCenter).addScaledVector(reading.normal,distance);
    reading.origin.y=position.y-relative.dot(reading.axis)*reading.axis.y;
    reading.fieldWidth=2*distance*Math.tan(T.MathUtils.degToRad(cam.fov/2))*cam.aspect;
    // At the roll ends, the cursor can be over the last character. Keep that
    // character anchored even when pulling back reveals a little bare wall.
    reading.x=relative.dot(reading.axis);
    reading.limit=Math.max(Math.abs(reading.x),(reading.rollWidth-reading.fieldWidth)/2);
    cam.position.copy(reading.origin).addScaledVector(reading.axis,reading.x);
    onRead(reading.limit ? (reading.x+reading.limit)/(2*reading.limit) : .5);
  }
  function placeOnTrack() {
    cam.position.copy(reading.origin).addScaledVector(reading.axis,reading.x);
    cam.quaternion.copy(reading.orientation);
  }
  function takeOverApproach() {
    if (!travel) return;
    const relative=cam.position.clone().sub(reading.faceCenter);
    const distance=Math.max(cam.near*2,relative.dot(reading.normal));
    reading.origin.copy(reading.faceCenter).addScaledVector(reading.normal,distance);
    reading.fieldWidth=2*distance*Math.tan(T.MathUtils.degToRad(cam.fov/2))*cam.aspect;
    reading.limit=Math.max(0,(reading.rollWidth-reading.fieldWidth)/2);
    reading.x=T.MathUtils.clamp(relative.dot(reading.axis),-reading.limit,reading.limit);
    travel=null;
  }
  function panTo(value) {
    if (!reading) return;
    const {limit}=reading;
    const art=works[guide], halfWall=art.wall%2 ? halfDepth : halfWidth;
    const angle=walls[art.wall || 0];
    const projection=reading.axis.x*Math.cos(angle)-reading.axis.z*Math.sin(angle);
    const center=art.x+reading.centerOffset*projection;
    let min=-limit,max=limit;
    if(Math.abs(projection)>1e-5) {
      const a=(-halfWall+.25-center)/projection,b=(halfWall-.25-center)/projection;
      min=Math.max(min,Math.min(a,b)); max=Math.min(max,Math.max(a,b));
    }
    const next=T.MathUtils.clamp(value,min,max);
    if(fixtures.length && !walking.clear(travel?.end||cam.position,reading.origin.clone().addScaledVector(reading.axis,next)))
      return routeBlocked();
    reading.x=next;
    if (!travel) placeOnTrack();
    onRead(limit ? (reading.x+limit)/(2*limit) : .5);
  }
  function selectWork(i,loadDetail) {
    detailBookmark=null;
    hideWaypoints();
    reading=null;
    const next=(i+works.length)%works.length;
    if(!loadDetail && next!==guide)details.clear();
    guide=next;
    const a=works[guide];
    if(loadDetail)details.choose(mounted.get(a.id));
    if(!onMove)onPick(a);
    return a;
  }
  const history=[];
  function pose(){
    return {x:cam.position.x,y:cam.position.y,z:cam.position.z,yaw:T.MathUtils.radToDeg(cam.rotation.y),
      rotation:cam.quaternion.toArray(),fov:cam.fov,work:works[guide]?.id,
      tour:tour?{first:works[tour.order[0]]?.id,stop:tour.stop}:undefined};
  }
  function remember(){
    if(!onMove&&!tour){history.push(pose());if(history.length>30)history.shift();}
  }
  function restore(p){
    if(!p||![p.x,p.y,p.z,p.fov,...(p.rotation||[])].every(Number.isFinite) || p.rotation?.length!==4 ||
        Math.abs(p.x)>halfWidth-.10 || (Math.abs(p.z)>halfDepth-.10 &&
          (!inPassage(p) || approachZ(p)>sill)) || blocked(p.x,p.z))return false;
    endTour();blur();wheelZoom=travel=null;zoomed=false;stopInspection();details.clear();
    cam.position.set(p.x,T.MathUtils.clamp(p.y,.18,roomHeight-.18),p.z);
    cam.quaternion.fromArray(p.rotation).normalize();cam.fov=T.MathUtils.clamp(p.fov,15,100);
    cam.updateProjectionMatrix();cam.updateMatrixWorld(true);
    const index=works.findIndex(a=>a.id===p.work);
    if(index>=0)selectWork(index,true);
    else inspectDue=true;
    return true;
  }
  function inspectLabel(i) {
    remember();
    const {plaque}=mounted.get(works[i].id);
    const point=plaque.getWorldPosition(new T.Vector3());
    const normal=plaque.getWorldDirection(new T.Vector3());
    // Tap a second time to step back to the complete work. Stay in the room,
    // without bringing up a dialog or requesting a high-resolution original.
    const distance=Math.max(.426,plaque.geometry.parameters.width/(1.57*Math.tan(cam.fov*Math.PI/360)*cam.aspect));
    const dest=point.clone().addScaledVector(normal,distance);
    if(cam.position.distanceTo(dest)<.10 && guide===i)return changeWork(i);
    wheelZoom=null;reading=null;zoomed=false;
    selectWork(i,false);
    if(fixtures.length && !walking.route(cam.position,dest))return routeBlocked();
    if(reducedMotion.matches){
      travel=null;cam.position.copy(dest);cam.lookAt(point);
    }else navigate(dest,point);
    host.dispatchEvent(new Event("gallerymanualfocus"));
  }
  function changeWork(i,u,whole=false,animate=true) {
    if (!works.length) return;
    remember();
    const a=selectWork(i,true);
    if (!onMove && !whole && followsWall(a)) {
      const spec=mounted.get(a.id).mount.userData.spec;
      const midpoint=spec.isHandscroll ? (spec.left+spec.right)/2 : 0;
      const start=u!=null ? (u-.5)*a.width-midpoint : (spec.isHandscroll ? spec.width : a.width)/2;
      startReading(start,animate);
    }
    else focus(guide,animate);
    if(!onMove && !tour)host.dispatchEvent(new Event("gallerymanualfocus"));
    return a;
  }
  function reportTour(state,position=tour?.stop,count=tour?.order.length??works.length) {
    host.dispatchEvent(new CustomEvent("gallerytour",{detail:{state,index:guide,position,count}}));
  }
  function endTour(completed=false) {
    if(!tour)return;
    const position=tour.stop,count=tour.order.length;
    tour=null;details.prepare(null);
    if(travel && reading)syncReadingTrack(cam.position);
    travel=null;
    reportTour(completed ? "finished" : "off",position,count);
  }
  function makeTourFrame(){
    const next=groups[tour.order[tour.stop+1]];
    return tourFraming(mounted.get(works[guide].id),cam,next?.position,tour.roll,keepTourEyeInside);
  }
  function reachTourPose(pose){
    wheelZoom=null;
    if(fixtures.length && !walking.route(cam.position,pose.eye))return routeBlocked();
    if(!reducedMotion.matches && tour.state==="playing")navigate(pose.eye,pose.aim);
    else {travel=null;cam.position.copy(pose.eye);cam.lookAt(pose.aim);}
  }
  function visitTourStop(position) {
    if(position>=tour.order.length){endTour(true);return;}
    tour.stop=position;tour.elapsed=0;tour.last=null;tour.sequence=null;tour.phase="arrival";
    tour.rollClock=0;tour.reframe=false;
    const art=selectWork(tour.order[position],false);
    tour.roll=0;
    if(followsWall(art) && stillArtwork(art) && art.guide?.direction!=="只看全幅"){
      const traditional=/手卷|長卷|書法|水墨|書畫/.test([art.mount,art.category,art.room].join(" "));
      tour.roll=art.guide?.direction==="從右向左"?1:art.guide?.direction==="從左向右"?-1:traditional ? 1 : -1;
    }
    tour.frame=makeTourFrame();
    reachTourPose(tour.frame.arrival);
    if(tour)reportTour(tour.state);
  }
  function startTour(firstWork,resumeAt) {
    if(onMove || !works.length)return;
    blur();
    const start=firstWork==null ? guide : works.findIndex(a=>a.id===firstWork);
    remember();
    const rank=i=>works[i].guide?.order||Infinity;
    const order=exhibitionOrder(works,start).filter(i=>works[i].guide?.include!==false).sort((a,b)=>rank(a)-rank(b));
    if(!order.length){reportTour("finished",0,0);return;}
    tour={state:"playing",order};
    const resumeIndex=resumeAt==null ? 0 : order.findIndex(i=>works[i].id===resumeAt);
    visitTourStop(Math.max(0,resumeIndex));
  }
  function pauseTour(paused) {
    if(!tour || paused===(tour.state==="paused"))return;
    if(!paused && tour.reframe){
      tour.state="playing";visitTourStop(tour.stop);return;
    }
    if(paused)tour.pausedAt=performance.now();
    else if(travel)travel.started+=performance.now()-tour.pausedAt;
    tour.state=paused ? "paused" : "playing";
    tour.last=null;
    reportTour(tour.state);
  }
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pauseTour(true);},{signal});
  reducedMotion.addEventListener("change",()=>{
    if(!tour)return;
    if(tour.state==="paused")tour.reframe=true;
    else visitTourStop(tour.stop);
  },{signal});
  function startTourRoll(x,animate){
    startReading(x,animate,tour.frame.rollFieldHeight/works[guide].height);
  }
  function rollDuration(){
    const speed=Math.max(.01,Math.min(.26*reading.fieldWidth,.60*works[guide].height));
    return reducedMotion.matches?5.8:Math.max(5,2*reading.limit/speed);
  }
  function advanceTour(now) {
    if(!tour || tour.state!=="playing" || travel || document.hidden)return;
    const config=works[guide]?.guide;
    const lastLeg=tour.sequence?.legs.find(leg=>tour.elapsed<leg.end);
    const moving=tour.phase==="roll" || (lastLeg && tour.elapsed<lastLeg.start+lastLeg.move);
    if(tour.last!=null)tour.elapsed+=Math.min(.25,Math.max(0,(now-tour.last)/1000))*(moving?(config?.speed||1):1);
    tour.last=now;
    if(tour.phase==="arrival"){
      if(tour.elapsed<(tour.roll?(config?.seconds||3):1.65))return;
      const entry=mounted.get(works[guide].id);
      details.choose(entry);
      details.prepare(works[tour.order[tour.stop+1]]);
      tour.elapsed=0;tour.last=null;
      if(tour.roll){
        tour.phase="roll";
        startTourRoll(tour.roll*Infinity,!reducedMotion.matches);
      }else{
        tour.phase="view";
        tour.sequence=artworkSequence(tour.frame,reducedMotion.matches,walkingDetour);
        if(tour.sequence.legs.some(leg=>leg.path===false))return routeBlocked();
      }
      return;
    }
    const t=tour.elapsed;
    if(tour.phase==="view"){
      playArtworkSequence(cam,tour.sequence,t);
      if(t>=tour.sequence.total)visitTourStop(tour.stop+1);
    }else if(tour.phase==="roll"){
      const duration=rollDuration();
      const clock=T.MathUtils.clamp((t-1.1)/duration,0,1);
      tour.rollClock=clock;
      const progress=reducedMotion.matches?Math.floor(clock*2)/2:glide(clock);
      panTo(tour.roll*reading.limit*(1-2*progress));
      if(!tour)return;
      if(t>=1.1+duration+(reducedMotion.matches?2.5:1.4)){
        tour.phase="departure";tour.elapsed=0;tour.last=null;reading=null;
        reachTourPose(tour.frame.departure);
      }
    }else if(t>=.80)visitTourStop(tour.stop+1);
  }
  const entryLook=e=>turn(-e.detail.dx*.0034*preferences.turnSpeed,-e.detail.dy*.00306*preferences.turnSpeed);
  host.addEventListener("entrylook",entryLook,{signal});
  host.dispatchEvent(new CustomEvent("viewerready",{detail: input =>
    input.type==="entrylook" ? entryLook({detail:input}) : key({ ...input, target:canvas, preventDefault() {} })
  }));
  return {
    ready,
    get touring(){return Boolean(tour);},
    get inspecting(){return guide>=0;},
    neighbours,visitNeighbour,stepView,
    setDialTick(fn){dialTick=fn;},
    dragDial(e,x,y){return !disposed && mobile?.takeDrag(e,x,y);},
    size,pose,facingWork,original:details.original,fixtures:walkFixtures,
    get canBack(){return history.length>0;},
    back(){return restore(history.pop());},
    resume(p){remember();return restore(p);},
    walkTo(p){
      if(!(walking.inside(p.x,p.z) || (inPassage(p)&&approachZ(p)<=passageLength)) ||
        blocked(p.x,p.z) || !walking.route(cam.position,p))return false;
      endTour();remember();stopInspection();navigate(new T.Vector3(p.x,cam.position.y,p.z));return true;
    },
    freeWalk(){endTour();stopInspection();wheelZoom=travel=null;cancelProximity();details.clear();canvas.focus({preventScroll:true});},
    setQuality(mode){
      if(mode!==quality)governor.reset();
      quality=mode;lastAdjust=-Infinity;
    },
    get eyeLevel(){return {value:cam.position.y,min:.18,max:clearance(cam.position),pitch:T.MathUtils.radToDeg(cam.rotation.x),pitchLimit:69};},
    setEyeLevel,setViewAngles,startTour,pauseTour,endTour,showWaypoints,hideWaypoints,
    nextTourStop(){if(tour)visitTourStop(tour.stop+1);},
    seek(fraction) { endTour();wheelZoom=null; if (reading) panTo((fraction*2-1)*reading.limit); },
    overview() {
      endTour();
      const i=guide;
      if(i>=0){ stopInspection(); focus(i,true); }
    },
    next(offset = 1) {
      endTour();
      return switchWork(
        guide < 0 ? (offset > 0 ? 0 : works.length - 1) : guide + offset,
      );
    },
    select(i) {
      endTour();
      return switchWork(i);
    },
    inspectMountEdge(id,instant=false) {
      const entry=mounted.get(id);
      if(!onMove || !entry)return;
      const {g,mount}=entry, spec=mount.userData.spec;
      wheelZoom=null;
      zoomed=false;
      g.updateWorldMatrix(true,false);
      // Inspect the physical edge from the side with the most space inside the room.
      const candidates=[-1,1].map(sign=>{
        const x=sign*spec.w/2;
        const at=g.localToWorld(new T.Vector3(x,0,spec.faceZ));
        const eye=g.localToWorld(new T.Vector3(x+sign*.42,0,spec.faceZ+.27));
        const space=Math.min(halfWidth-Math.abs(eye.x),halfDepth-Math.abs(eye.z),eye.y,roomHeight-eye.y);
        return {at,eye,space};
      });
      cam.fov=64;cam.updateProjectionMatrix();
      const {eye,at}=spec.isBoard ?
        (candidates[0].space>candidates[1].space ? candidates[0] : candidates[1]) :
        mountCorner(g,spec,cam.aspect);
      eye.x=T.MathUtils.clamp(eye.x,-halfWidth+.12,halfWidth-.12);
      eye.z=T.MathUtils.clamp(eye.z,-halfDepth+.12,halfDepth-.12);
      eye.y=T.MathUtils.clamp(eye.y,.15,roomHeight-.15);
      if(instant || reducedMotion.matches || eye.distanceTo(cam.position)<.005) {
        travel=null;
        cam.position.copy(eye);
        cam.lookAt(at);
      } else {
        navigate(eye,at);
        if(travel)travel.duration=Math.min(travel.duration,650);
      }
    },
    updateMount(id,next) {
      const entry=mounted.get(id);
      if(!onMove || disposed || !entry || !next)return;
      const {a,g,face,plaque}=entry;
      // The editor sends a merged artwork. Missing custom fields restore their original finish.
      for(const key of mountFields)a[key]=next[key];
      if(next.width!=null)a.width=next.width;
      if(next.height!=null)a.height=next.height;
      const replacement=mounts.build(a), spec=replacement.userData.spec;
      invalidateReflection();
      disposeMount(entry.mount);
      entry.mount=replacement;
      g.add(replacement);
      if(entry.strip) {
        targets.splice(targets.indexOf(entry.strip),1);
        entry.strip.removeFromParent();entry.strip.geometry.dispose();entry.strip.material.dispose();
      }
      entry.strip=mountedSurfaceTarget(g,a,spec);
      face.position.z=spec.faceZ;
      face.scale.set(spec.w/face.geometry.parameters.width,spec.h/face.geometry.parameters.height,1);
      refreshLabel(plaque,a,plaque.userData.number,canvasFont,drawLines);
      syncHanging(true);
      renderer.shadowMap.needsUpdate=true;
      rulers?.dirty();
    },
    updateLight(id,next) {
      const entry=mounted.get(id);
      if(!onMove || disposed || !entry)return;
      for(const key of ["lx","ly","lz","power","kelvin","angle"])entry.a[key]=next[key];
      setLight(entry.light,entry.a);
      syncHanging(true);
      renderer.shadowMap.needsUpdate=true;
    },
    updatePlacements(changes) {
      if(!onMove)return;
      const byId=new Map(changes.map(work=>[work.id,work]));
      works.forEach((work,index)=>{
        const next=byId.get(work.id);
        if(!next)return;
        Object.assign(work,{room:next.room,wall:next.wall,x:next.x,y:next.y,z:next.z,rotate:next.rotate,groupId:next.groupId});
        layout(groups[index],work);
      });
      syncHanging(true);
      rulers?.dirty();
    },
    usable(){return !disposed && !markDrawn && !renderer.getContext().isContextLost();},
    park(){
      if(!this.usable())return false;
      this.setPaused(true);
      endTour();
      hideWaypoints();
      details.clear();
      stopInspection();
      return true;
    },
    reenter(next){
      connection=next;
      if(passage)passage.arcade=next;
      returning=false;
      syncSize();
      resetView();
      history.length=0;
      if(passage && connection?.walking && !reducedMotion.matches){
        cam.position.set(passage.x,1.6,passage.side*(halfDepth+passageLength-.39));
        cam.lookAt(passage.x,1.55,0);
        cam.updateMatrixWorld();
      }
      // A suspended canvas can be blank after a resize or tab switch.
      // Wait for a real new frame before fading away the lobby.
      this.ready=new Promise(resolve=>{markDrawn=resolve;});
      this.setPaused(false);
      // Resuming clears stale input, including any unfinished floor walk.
      // Start this visit's doorway walk only after that reset.
      walkIn();
    },
    setPaused(paused) {
      if(disposed)return;
      blur();
      last=performance.now();
      playbackPaused=paused;
      uploads?.pause(paused);
      renderer.setAnimationLoop(paused ? null : renderFrame);
      for(const video of videos) {
        if(paused)video.pause();
        else if(video.hasAttribute("src"))video.play().catch(()=>{});
      }
    },
    wholeWall,cancelTransfer:()=>transfer?.cancel(),
    home:resetView,
    focus(i,animate=false){if(!onMove)details.choose(mounted.get(works[i]?.id));focus(i,animate);},
    dispose() {
      if(disposed)return;
      transfer?.cancel();
      disposed=true;
      details.clear();
      clearTimeout(artworkTimer);
      markDrawn?.();
      waypoints?.dispose();
      scene.traverse(o=>{if(o.parent?.name.startsWith("fixture-"))o.material?.map?.dispose();});
      rigging.dispose();
      mounts.dispose();
      building.textures.forEach((t) => t.dispose());
      scene.traverse((o) => o.shadow?.dispose());
      mobile?.dispose();
      for(const image of pendingStills) {
        image.onload=image.onerror=null;
        image.removeAttribute("src");
      }
      pendingStills.clear();
      for(const {img} of animated)img.removeAttribute("src");
      contactPass?.dispose();
      glassReflection?.dispose();
      floorReflection.dispose();
      capture?.cube.dispose();
      reflection?.dispose();
      renderer.setAnimationLoop(null);
      ro.disconnect();
      videos.forEach((v) => {
        v.pause();
        v.removeAttribute("src");
        v.load();
      });
      textures.forEach((t) => t.dispose());
      scene.traverse((o) => {
        if(o.name==="study-slot-returns" || o.name==="exhibition-trim" || (sun && o.isInstancedMesh))o.dispose();
        o.geometry?.dispose();
        o.material?.dispose();
      });
      release();
      host.replaceChildren();
    },
  };
}
