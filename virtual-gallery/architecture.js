import {buildSunroom,sunroomLight} from "./sunroom.js?v=sun181";
import {studyAperture,studySection,wellOpening,courtVisibility} from "./west-aperture.js?v=court154";
import {roomGlass} from "./gallery-glass.js?v=light142";
import {endWallRuns,passageHeight,passageWidth} from "./gallery-passage.js?v=walk120";
import {buildVestibule,lightCourt} from "./gallery-vestibule.js?v=pass190";
import {roomClimate} from "./room-climate.js?v=light187";
import {roomJoinery,aisleLights,architecturalTrim,roomFinish,mineralCoat,archLight,satinFloor} from "./gallery-finish.js?v=real199";
import {roomBounce} from "./gallery-bounce.js?v=light187";
import * as T from "./vendor/three.module.js";
import {benchSupport} from "./space-scene.js?v=light187";

// Small versions of the actual registered scans arrive together on a cold visit.
const scanNames=["plaster-color.webp", "plaster-normal.webp", "wood-color.webp", "wood-normal.webp", "wood-rough.webp", "boards-color.webp", "boards-normal.webp", "boards-rough.webp", "stone-color.webp", "stone-normal.webp", "stone-rough.webp", "daylight.webp", "woodland.webp"];
// These 64px swatches come from the same scans, with the garden and its light mask in row four.
// Row five carries the actual stone and ash colour and relief pairs.
// Deliver them with the room geometry so a slow texture GET cannot hold the visitor in the foyer.
const arrivalSheet=new Image();
arrivalSheet.src="data:image/webp;base64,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";
const arrivalScans=arrivalSheet.decode().then(()=>arrivalSheet,()=>null);
let previewSheet;
function loadScanPreview(){
  if(!previewSheet){
    const image=new Image();
    image.fetchPriority="high";
    image.src=new URL("./materials/room-scan-preview.webp",import.meta.url).href;
    previewSheet=image.decode().then(()=>image).catch(()=>{previewSheet=null;return null;});
  }
  return previewSheet;
}

// The atlas contains diffuse interreflection from the garden window and roof apertures.
// UV sets are independent: scanned textures tile in metres, irradiance spans the whole room.
export function architecture(scene, box, renderer, theme = "", halfWidth = 6, halfDepth = 7, roomHeight, invalidate, design, passage, sun, uploads) {
  // The door interrupts the wall. Use distance to the nearest actual jamb
  // for the slab contact, not distance to an imaginary skirting across it.
  function openThreshold(point,depth){
    if(!passage)return "";
    return `
      {
        float intoRoom=${depth.toFixed(4)} - ${point}.z * ${passage.side.toFixed(1)};
        float gap=${(passageWidth/2).toFixed(4)} - abs(${point}.x - ${passage.x.toFixed(4)});
        if(intoRoom<${depth.toFixed(4)}){
          float entrance=1.-smoothstep(1.,${depth.toFixed(4)},intoRoom);
          edge.y=mix(edge.y,length(vec2(intoRoom,max(0.,gap))),entrance);
          // Spill from the two strips inside the walnut soffit. The reveal
          // increasingly softens their cutoff across the visitor's path.
          float blur=.028+.26*intoRoom;
          float gate=smoothstep(-blur,blur,gap);
          vec3 spill=vec3(1.,.826,.62)*.36*gate*entrance/(1.+intoRoom*(1.83+intoRoom));
          reflectedLight.indirectDiffuse+=spill*diffuseColor.rgb;
        }
      }`;
  }
  const palettes = {
    calligraphy: [0xbab4a7, 0xbcb4a6, 0xbcb6aa, 0xb5aea1],
    ink: [0x70776a, 0x8e8978, 0x74786e, 0x8b8375],
  };
  const colors = palettes[theme];
  const dark = Boolean(colors);
  // Share uniforms across the plaster, stone and glazing so moving the sun never recompiles materials.
  const daylight = {
    sunDir:{value:new T.Vector3(-.6,.75,.28)}, sunRGB:{value:new T.Color(0xffeed2)},
    windowRGB:{value:new T.Color(0xf0f6ff)}, sunLevel:{value:1}, skyLevel:{value:1},
  };
  const uniformHeader="uniform vec3 sunDir, sunRGB, windowRGB; uniform float sunLevel, skyLevel;\n";
  // Project the same aperture on recessed paper and projecting rails. Use
  // real depth, so a sun stripe shifts at the lip of a frame. Incoming light
  // is attenuated on the print to keep white paper and ink legible.
  function mountLight(aperture,extra={}){
    if(!aperture)return;
    const installed=new WeakSet();
    const header=uniformHeader+"varying vec3 hangingPoint;\n"+
      (extra.trackStart?"uniform vec4 trackStart,trackEnd;\n":"")+
      (extra.studyLeafMask?"uniform sampler2D studyLeafMask; uniform vec4 outdoorWind;\n":"");
    return function illuminate(mat,paper=false){
      if(!mat?.isMeshStandardMaterial || mat.transparent || installed.has(mat))return;
      installed.add(mat);
      const prior=mat.onBeforeCompile,key=mat.customProgramCacheKey();
      mat.customProgramCacheKey=()=>key+"-sunlit-"+(paper?"print":"mount");
      mat.onBeforeCompile=function(shader,renderer){
        prior.call(this,shader,renderer);
        Object.assign(shader.uniforms,daylight,extra);
        shader.vertexShader="varying vec3 hangingPoint;\n"+shader.vertexShader.replace(
          "#include <project_vertex>","#include <project_vertex>\nhangingPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
        shader.fragmentShader=header+shader.fragmentShader.replace("#include <aomap_fragment>",`
          {
            vec3 roomPoint=hangingPoint;
            vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
            ${aperture}
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*daylightTerm*${paper?".34":".78"};
          }
          #include <aomap_fragment>`);
      };
    };
  }
  // daylightTerm already includes aperture visibility, PCF, the surface
  // cosine and Lambert's 1/PI. Recover irradiance for the dielectric lobe.
  // Widen the reflected sun under translucent glass. The same board relief
  // and polish used for the room reflection steer this moving highlight.
  function solarSheen(diffuser){
    return `
      if(daylightTerm.r>0.){
        PhysicalMaterial finish=material;
        finish.roughness=sqrt(min(1.,pow2(finish.roughness)+${diffuser?".084":".019"}));
        vec3 source=mat3(viewMatrix)*sunDir;
        reflectedLight.directSpecular+=PI*daylightTerm*BRDF_GGX(source,geometryViewDir,normal,finish);
      }
    `;
  }
  const climate=roomClimate(T,invalidate);
  daylight.outdoorWind=climate.wind;
  const glazing=[], outside=[], baked=[];
  function updateEnvironment(light) {
    climate.update(light);
    daylight.sunDir.value.fromArray(light.direction);
    daylight.sunRGB.value.setHex(light.sun);
    daylight.windowRGB.value.setHex(light.window);
    daylight.sunLevel.value=light.sunPower*(1-light.night);
    daylight.skyLevel.value=light.ambientPower;
    for(const mat of outside) {
      mat.color.setHex(light.window).multiplyScalar(.055+.98*light.ambientPower*(1-.78*light.night));
    }
    for(const pane of glazing) {
      pane.emissive.setHex(light.window);
      pane.emissiveIntensity=.055+light.ambientPower*(1-.8*light.night)*1.2;
      pane.color.setHex(light.sky).multiplyScalar(.20+.46*light.ambientPower);
    }
    for(const material of baked) {
      material.lightMapIntensity=material.userData.dayMap*(.14+.86*light.ambientPower);
    }
  }

  const textures = [],
    loads = [];
  const arrivals=[];
  const sheet=loadScanPreview();
  // Repeated identical surfaces (e.g. ash trim inside and outside the
  // vestibule) need just one preview crop and GPU upload per detail level.
  const surfaceMaps=new Map();
  function texture(file, color = false, x = 1, y = 1, previewFile) {
    const key=JSON.stringify([file,color,x,y,previewFile]);
    if(surfaceMaps.has(key))return surfaceMaps.get(key);
    const tex=new T.Texture();
    surfaceMaps.set(key,tex);
    let currentLevel=0;
    function upload(image,level){
      if(level<=currentLevel)return;
      currentLevel=level;
      // WebGL storage already allocated for a preview cannot grow in place.
      if(tex.image && (tex.image.width!==image.width || tex.image.height!==image.height))tex.dispose();
      tex.image=image;
      tex.needsUpdate=true;
    }
    if(previewFile){
      const preview=new Image();
      preview.crossOrigin="anonymous";
      preview.fetchPriority="high";
      preview.onload=()=>upload(preview,2);
      preview.src=new URL("./materials/"+previewFile,import.meta.url).href;
    }
    // Decode away from render() so a burst of large scans cannot force
    // synchronous image decoding when the visitor turns towards a window.
    const foliage=file.startsWith("flora-");
    if(uploads && !foliage){
      loads.push(uploads.surface(file,tex,()=>{currentLevel=3;}));
    }else{
      // Match the planter atlas URL and request mode to share one download.
      const scan=new Image();
      if(!foliage)scan.crossOrigin="anonymous";
      scan.decoding="async";
      scan.src=new URL("./materials/"+file+(foliage?"?v=alive137":""),import.meta.url).href;
      loads.push(scan.decode().then(()=>upload(scan,3),()=>{}));
    }
    const index=scanNames.indexOf(file==="pavilion-lime.webp"?"plaster-normal.webp":file);
    const ash=file.startsWith("mount/veneer/ash_veneer_");
    const stone=/^(limestone|vein-cut|reception-granite)-/.test(file);
    const arrivalSlot=file==="study-garden-detail.webp" ? 13 : file==="canopy-light.webp" ? 14 :
      ash ? (color?18:19) : file.startsWith("vein-cut-") ? (color?16:17) :
      stone ? scanNames.indexOf(color?"stone-color.webp":"stone-normal.webp") :
      file.startsWith("mount/walnut-") ? scanNames.indexOf(color?"wood-color.webp":"wood-normal.webp") : index;
    function applySwatch(image,slot,level){
      if(!image || slot<0 || level<=currentLevel)return;
      const tile=document.createElement("canvas");
      const edge=image.naturalWidth/4;
      tile.width=tile.height=edge;
      tile.getContext("2d").drawImage(image,slot%4*edge,Math.floor(slot/4)*edge,edge,edge,0,0,edge,edge);
      upload(tile,level);
    }
    arrivals.push(arrivalScans.then(image=>applySwatch(image,arrivalSlot,1)));
    sheet.then(image=>applySwatch(image,index,2));
    if (color) tex.colorSpace = T.SRGBColorSpace;
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.repeat.set(x, y);
    tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    textures.push(tex);
    return tex;
  }
  function surface(type, x, y) {
    const props = {
      map: texture(type + "-color.webp", true, x, y),
      normalMap: texture(type==="plaster"?"pavilion-lime.webp":type + "-normal.webp", false, x, y),
    };
    if (type !== "plaster")
      props.roughnessMap = texture(type + "-rough.webp", false, x, y);
    return props;
  }
  function oiledAsh(){
    return {
      map:texture("mount/veneer/ash_veneer_Diffuse.webp",true),
      normalMap:texture("mount/veneer/ash_veneer_nor_gl.webp"),
      normalScale:new T.Vector2(.29,.29),
    };
  }
  const vestibule=passage ? buildVestibule(scene,passage,texture,textures) : null;
  function endWalls(w,l,height,palette,finish,install){
    for(const side of [-1,1]){
      // One continuous reveal instead of butting the return faces of
      // three boxes together. The internal faces left a dotted occlusion
      // seam at lintel height, especially when viewed across the study.
      let geometry;
      const half=height/2;
      if(passage?.side===side){
        const left=passage.x-passageWidth/2,right=passage.x+passageWidth/2;
        const top=passageHeight-half;
        const outline=new T.Shape();
        outline.moveTo(-w,-half);outline.lineTo(-w,half);
        outline.lineTo(w,half);outline.lineTo(w,-half);
        outline.lineTo(right,-half);outline.lineTo(right,top);
        outline.lineTo(left,top);outline.lineTo(left,-half);
        outline.closePath();
        geometry=new T.ExtrudeGeometry(outline,{depth:.12,bevelEnabled:false});
        geometry.translate(0,0,-.06);
        // Match the opposite wall's box UVs in the baked vault. Flat
        // galleries use metric coordinates applied later by facing().
        const {position,normal,uv}=geometry.attributes;
        for(let i=0;i<position.count;i++){
          const z=position.getZ(i);
          const u=Math.abs(normal.getX(i))>.5?z:-side*position.getX(i);
          const v=Math.abs(normal.getY(i))>.5?z:position.getY(i);
          uv.setXY(i,.5+u/(2*w),.5+v/height);
        }
      }else geometry=new T.BoxGeometry(2*w,height,.12);
      const material=new T.MeshStandardMaterial({color:palette?.[side>0?1:0]??0xfffcf0,...finish});
      const mesh=new T.Mesh(geometry,material);
      mesh.position.set(0,half,side*l);mesh.receiveShadow=true;
      scene.add(mesh);install(mesh,side);
    }
  }
  if(passage?.court)lightCourt(scene,passage,texture,daylight);
  if (["calligraphy", "projection", "main","panorama"].includes(theme)) {
    const study = theme === "calligraphy";
    const theater = theme === "projection";
    const main=theme==="main" && !design;
    const roofGallery=main || (theme==="panorama" && !design);
    const fitted=study || roofGallery;
    const height = roomHeight ?? (study ? 3.9 : theater ? 3.35 : 5.8);
    const w = halfWidth, l = halfDepth;
    const tones = design ? Array(4).fill(design.tint) : colors || (theater ? [0x3d414b, 0x3c343f, 0x34413e, 0x3d414a] :
      main?[0xaca99f,0xa7a39a,0xa4a399,0xafada5]:[0x928f7f, 0x989384, 0x868676, 0x8a897b]);
    const gardenDetail=study && !passage ? texture("study-garden-detail.webp",true,1,1,"study-garden-preview.webp") : null;
    const finish=({"木飾面":"wood","石材":"stone"})[design?.wall] || "plaster";
    const plaster = {...surface(finish, 1, 1), roughness: design ? design.rough/100 : .79, normalScale: new T.Vector2(.13,.13)};
    const wood = study?oiledAsh():{};
    // Keep the scan continuous above and beside the passage. Local UV origins
    // would slice the finish into different phases at every lintel and jamb.
    function facing(mesh, period) {
      const {position, normal, uv} = mesh.geometry.attributes;
      for (let i = 0; i < uv.count; i++) {
        const nx = Math.abs(normal.getX(i)), ny = Math.abs(normal.getY(i));
        const {x,y,z}=mesh.position;
        uv.setXY(i, (nx > .5 ? position.getZ(i)+z : position.getX(i)+x)/period,
          (ny > .5 ? position.getZ(i)+z : position.getY(i)+y)/period);
      }
      return mesh;
    }
    const floorSkin=main?{
      map:texture("vein-cut-color.webp",true),normalMap:texture("vein-cut-surface.webp")
    }:surface(study || design?.floor==="木地板" ? "boards" : "stone", 1, 1);
    const floor = facing(box(scene, w*2, .14, l*2, sun && design.floor==="木地板" ? 0xeab989 : study ? 0xbcbab6 : theater ? 0x7e8083 : roofGallery ? 0x9fb7d5 : 0xb9b6b0, 0, -.07, 0,
      {...floorSkin, roughness: design? .89-design.reflection*.005 : study ? .54 : .56,
        normalScale: new T.Vector2(.15,.15)}), sun ? 2.27 : study ? 1.96 : roofGallery ? 4.2 : 1.5);
    const lightBays=Math.max(1,Math.round(l*2/2.95));
    const bayPitch=l*2/lightBays;
    const openingWidth=Math.min(2.30,bayPitch-.32);
    const walls=[];
    for(const side of [-1,1]){
      if(study && side===-1)continue;
      const panel=(y0,y1,z0,z1)=>walls.push(box(scene,.12,y1-y0,z1-z0,tones[side<0?2:3],
        side*w,(y0+y1)/2,(z0+z1)/2,plaster));
      if(sun?.span && side===sun.side){
        const a=sun.z-sun.span/2,b=sun.z+sun.span/2;
        panel(0,height,-l,a);panel(0,height,b,l);
        panel(0,.102,a,b);panel(sun.head,height,a,b);
      }else panel(0,height,-l,l);
    }
    endWalls(w,l,height,tones,plaster,mesh=>walls.push(mesh));
    walls.forEach(wall => facing(wall,design?.period||1.08));
    if (study) {
      walls.push(studyWindows(scene, texture, gardenDetail, plaster, wood, tones[2], w, l, height, lightBays, bayPitch, openingWidth,daylight,uniformHeader,outside,climate));
    }
    const ceilings=[];
    const roof = (x0,x1,z0,z1) => {
      ceilings.push(facing(box(scene,x1-x0,.12,z1-z0,sun ? 0xfff8e9 : study ? 0xaca99f : theater ? 0x494b50 : main ? 0xaca799 : 0x87847d,
        (x0+x1)/2,height,(z0+z1)/2,plaster),1.08));
    };
    // The projection room borrows diffuse light through a small frosted rear transom.
    // The main and long-scroll galleries have a recessed rooflight between the lighting tracks.
    const apertureX=sun ? sun.roofX : theater ? -w*.68 : -w*.28;
    const apertureZ=sun ? sun.roofZ : theater ? l*.64 : 0;
    const halfPaneX=sun ? sun.roofWidth/2 : theater ? .23 : Math.min(.62,.09*w);
    const halfPaneZ=sun ? sun.roofDepth/2 : theater ? Math.min(.82,l*.19) : Math.min(7,l*.67);
    if(study || (design && design.ceiling!=="天窗")) roof(-w,w,-l,l);
    else {
      const x0=apertureX-halfPaneX,x1=apertureX+halfPaneX;
      const z0=apertureZ-halfPaneZ,z1=apertureZ+halfPaneZ;
      roof(-w,x0,-l,l);roof(x1,w,-l,l);roof(x0,x1,-l,z0);roof(x0,x1,z1,l);
      if(!sun){
        for(const x of [x0,x1])box(scene,.044,.20,z1-z0+.042,0x524e47,x,height+.04,apertureZ,{roughness:.57});
        for(const z of [z0,z1])box(scene,x1-x0,.20,.044,0x524e47,apertureX,height+.04,z,{roughness:.57});
        const pane=box(scene,x1-x0,.02,z1-z0,0xc4cdce,apertureX,height+.12,apertureZ,
          {emissive:0xdeebf0,roughness:.36,metalness:.08});
        pane.name=theater ? "booth-diffusing-transom" : "gallery-rooflight";
        glazing.push(pane.material);
        const panes=Math.ceil((z1-z0)/1.6);
        climate.glass(pane.material,true,theater || !!passage,x1-x0,z1-z0,roofGallery?panes:0);
        for(let i=1;i<panes;i++)
          box(scene,x1-x0,.043,.031,0x646460,apertureX,height+.068,z0+i*(z1-z0)/panes,{roughness:.52});
      }
    }
    // A recessed dark skirting gives the floor a consistent junction with the
    // walls while leaving the artwork planes and circulation clear.
    const trimTone=study ? 0x38312a : theater ? 0x24252b : 0x3e3d39;
    const skirting={roughness:.68,metalness:.18};
    for(const side of [-1,1]){
      box(scene,.022,.074,l*2-.16,trimTone,side*(w-.071),.039,0,skirting);
      box(scene,.018,.020,l*2-.16,0x1d1c1a,side*(w-.069),.086,0);
      endWallRuns(passage,side,w-.08,(x,width)=>{
        box(scene,width,.074,.022,trimTone,x,.039,side*(l-.071),skirting);
        box(scene,width,.020,.018,0x1d1c1a,x,.086,side*(l-.069));
      });
    }
    const lampPitch=l*2/Math.max(1,Math.ceil(l*2/4.1));
    if(fitted)architecturalTrim(T,scene,w,l,height,study,{x:apertureX,z:apertureZ,a:halfPaneX,b:halfPaneZ},passage);
    const aisle=design?null:aisleLights(T,scene,w,l,study,theater);
    const layout={study,w,l,height,apertureX,halfPaneX,halfPaneZ,bayPitch,openingWidth};
    if(!theater && !sun)roomJoinery(T,scene,{...layout,bays:lightBays,passage,custom:!!design},
      wood.map||texture("mount/veneer/ash_veneer_Diffuse.webp",true));
    const diffuseField=roomBounce(T,{...layout,apertureZ,fitted,passage,
      skyOpening:!design||design.ceiling==="天窗",gain:fitted ? 1 : theater ? .29 : .53});
    if(diffuseField)textures.push(diffuseField.map);
    // A track only exists if something is hung on that wall. Keep its
    // projected shade in sync with moves and removals in the studio.
    const trackStart={value:new T.Vector4()},trackEnd={value:new T.Vector4()};
    function updateTracks(ranges,entries){
      diffuseField.relight(entries);
      trackStart.value.setScalar(1);trackEnd.value.setScalar(-1);
      for(const [wall,{lo,hi}] of ranges){
        trackStart.value.setComponent(wall,lo);
        trackEnd.value.setComponent(wall,hi);
      }
    }
    const leafMask=sun || (study && !passage?.court) ? texture("canopy-light.webp") : null;
    const aperture=sun ? sunroomLight(sun) : study ? studyAperture(layout,passage?.court) : theater ? "" : `
      vec2 roofHit=roomPoint.xz+sunDir.xz*(${(height+.10).toFixed(3)}-roomPoint.y)/max(.09,sunDir.y);
      vec2 localPane=roofHit-vec2(${apertureX.toFixed(3)},${apertureZ.toFixed(3)});
      vec2 inside=vec2(${halfPaneX.toFixed(3)},${halfPaneZ.toFixed(3)})-abs(localPane);
      // A translucent interlayer scatters the sun over an increasing
      // footprint with distance. Integrate the two edges independently
      // so narrow panes lose energy as the projected penumbra broadens.
      float throwLength=max(.01,${height.toFixed(3)}+.10-roomPoint.y)/max(.1,sunDir.y);
      float penumbra=.009+.008*throwLength+.5*fwidth(min(inside.x,inside.y));
      float blur=penumbra+.087*throwLength;
      vec2 soft=smoothstep(vec2(-blur),vec2(blur),inside)
        -smoothstep(vec2(-blur),vec2(blur),-inside-2.*abs(localPane));
      float opening=mix(soft.x*soft.y,smoothstep(-penumbra,penumbra,min(inside.x,inside.y)),.21);
      float panePitch=${(2*halfPaneZ/Math.ceil(2*halfPaneZ/1.6)).toFixed(4)};
      float rail=abs(mod(localPane.y+${halfPaneZ.toFixed(3)}+panePitch*.5,panePitch)-panePitch*.5);
      opening*=1.-min(1.,.018/blur)*(1.-smoothstep(.012,penumbra+.02,rail));
      ${roofGallery?`
        vec2 atTrack=roomPoint.xz+sunDir.xz*(3.79-roomPoint.y)/max(.09,sunDir.y);
        vec4 railDelta=abs(vec4(atTrack.yx,-atTrack.yx)+vec2(${(l-2.13).toFixed(4)},${(w-2.13).toFixed(4)}).xyxy);
        vec4 trackU=vec4(atTrack.x,-atTrack.y,-atTrack.x,atTrack.y);
        vec4 ends=step(trackStart,trackU)*step(trackU,trackEnd);
        float trackShade=min(1.,dot(ends,1.-smoothstep(.014,.115,railDelta)));
        opening*=1.-.37*trackShade*(1.-smoothstep(3.72,3.81,roomPoint.y));`:""}
      vec3 daylightTerm=sunRGB*sunLevel*opening*max(0.,dot(worldNormal,sunDir))*${roofGallery?"2.61":"3.94"};
    `;
    const illuminate=mountLight(aperture,{trackStart,trackEnd,
      ...(leafMask?{studyLeafMask:{value:leafMask}}:{})});
    const sunroom=sun && buildSunroom(T,scene,sun,texture,climate,outside,illuminate);
    // Broad reflected window light and occlusion at perpendicular surface joins.
    for (const mesh of [floor, ...ceilings, ...walls]) {
      const horizontal=mesh===floor || ceilings.includes(mesh);
      mesh.material.onBeforeCompile = (shader) => {
        Object.assign(shader.uniforms,daylight);
        Object.assign(shader.uniforms,{trackStart,trackEnd});
        if(leafMask)shader.uniforms.studyLeafMask={value:leafMask};
        shader.vertexShader = "varying vec3 roomPoint;\n" + shader.vertexShader.replace(
          "#include <worldpos_vertex>", "#include <worldpos_vertex>\nroomPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
        shader.fragmentShader = uniformHeader + (leafMask ? "uniform sampler2D studyLeafMask; uniform vec4 outdoorWind;\n" : "")+"uniform vec4 trackStart,trackEnd; varying vec3 roomPoint;\n"+shader.fragmentShader.replace(
          "#include <lights_fragment_end>", `#include <lights_fragment_end>
          vec2 edge=max(vec2(0.),vec2(${w.toFixed(3)},${l.toFixed(3)})-abs(roomPoint.xz));
          vec3 worldNormal=inverseTransformDirection(normal,viewMatrix);
          ${mesh===floor?openThreshold("roomPoint",l):""}
          float join=${horizontal ? "min(edge.x,edge.y)" : "min(roomPoint.y,"+height.toFixed(3)+"-roomPoint.y)"};
          float corner=${horizontal ? "max(edge.x,edge.y)" : "abs(worldNormal.x)>.5?edge.y:edge.x"};
          reflectedLight.indirectDiffuse *= (.60 + .40*smoothstep(0.,.49,join)) *
            (.79+.21*smoothstep(0.,.63,corner));
          float bounce=exp(-max(0.,roomPoint.y)*1.14)*(1.-abs(worldNormal.y));
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.96,.76,.54)*(.115*bounce+.025);
          ${mesh===floor && design?.floor==="地磚" ? `
            vec2 jointMargin=abs(fract(roomPoint.xz/.88+.5)-.5)*.88;
            float jointDist=min(jointMargin.x,jointMargin.y);
            float aaJoint=max(.0001,fwidth(jointDist));
            float grout=(1.-smoothstep(.001,.003+aaJoint,jointDist))*min(1.,.004/aaJoint);
            reflectedLight.indirectDiffuse*=1.-grout*.45;
            reflectedLight.directDiffuse*=1.-grout*.40;` : ""}
          reflectedLight.indirectSpecular*=.53+.47*smoothstep(0.,.60,join);
          ${study ? `float windowBounce=0.;
            for(int bay=0;bay<${lightBays};bay++){
              vec3 ray=vec3(-${(w+.06).toFixed(3)},2.04,${(-l+bayPitch/2).toFixed(4)}+${bayPitch.toFixed(4)}*float(bay))-roomPoint;
              float r=max(length(ray),.18);
              windowBounce+=max(0.,dot(worldNormal,ray/r))*max(0.,-ray.x/r)/(1.+r*r*.24);
            }
            // Project the west aperture onto receivers with a broad penumbra,
            // softened further by the trees between the sun and the gallery.
            ${aperture}
            float lampOffset=(${height.toFixed(3)}-roomPoint.y-.53)/1.22;
            float grazing=max(0.,-worldNormal.x)*exp(-lampOffset*lampOffset)*
              smoothstep(0.,1.2,edge.y);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*(mix(windowRGB,vec3(.66,.83,1.),.46)*skyLevel*windowBounce*.78+
              vec3(1.,.87,.74)*grazing*.16);
            float vertical=1.-abs(worldNormal.y);
            float reveal=max(0.,${(height-.11).toFixed(4)}-roomPoint.y);
            float edgeLight=exp(-reveal*6.7)*smoothstep(.01,.13,reveal)*abs(worldNormal.x);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.76,.51)*edgeLight*.82;
            reflectedLight.indirectDiffuse*=1.-.21*vertical*exp(-roomPoint.y*4.2);
            float bounceLine=exp(-max(0.,roomPoint.y-.10)*1.65);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.97,.72,.46)*bounceLine*.23*vertical;
            ${ceilings.includes(mesh) ? `
              vec2 seams=abs(fract((roomPoint.xz+vec2(.90,1.50))/vec2(1.8,3.)+.5)-.5)*vec2(1.8,3.);
              float seam=min(seams.x,seams.y);
              float aa=max(.001,fwidth(seam));
              float joint=(1.-smoothstep(.0,.002+aa,seam))*.002/aa;
              reflectedLight.indirectDiffuse*=1.-min(.37,joint*.47);
              reflectedLight.indirectDiffuse+=diffuseColor.rgb*.22;` : ""}
          ` : theater ? `
            float guidance=max(0.,worldNormal.y)*exp(-edge.x*2.7);
            float reflectedFill=max(0.,1.-abs(worldNormal.y))*smoothstep(.14,2.4,roomPoint.y);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(.88,.91,1.)*reflectedFill*.16+
              vec3(1.,.76,.48)*guidance*.12+windowRGB*skyLevel*.18*exp(-length(roomPoint.xz-vec2(${apertureX.toFixed(3)},${apertureZ.toFixed(3)}))*.64));
          ` : `
            float bayOffset=mod(roomPoint.z+${l.toFixed(3)},${lampPitch.toFixed(4)})-${(lampPitch*.5).toFixed(4)};
            float lampZ=roomPoint.z-bayOffset+clamp(bayOffset,-${((lampPitch-.54)*.5).toFixed(4)},${((lampPitch-.54)*.5).toFixed(4)});
            float wash=0.;
            for(int rail=-1;rail<=1;rail++){
              vec3 toLamp=vec3(float(rail)*${(w*.55).toFixed(3)},${(height-.119).toFixed(3)},lampZ)-roomPoint;
              float dist2=max(.12,dot(toLamp,toLamp));
              vec3 ray=toLamp*inversesqrt(dist2);
              wash+=max(0.,dot(worldNormal,ray))*max(0.,ray.y)/(1.+dist2*.27);
            }
            ${aperture}
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(1.,.93,.87)*wash*${design?(design.wash/150).toFixed(3):".44"}+
              ${fitted?"vec3(0.)":"daylightTerm"});
          `}
          ${mesh===floor && aisle?aisle("roomPoint"):""}
          ${diffuseField?.glsl||""}
          ${fitted?roomFinish({...layout,wall:!horizontal,ceiling:ceilings.includes(mesh)}):""}
          ${fitted && !ceilings.includes(mesh)?`
            // Openings light the plaster directly. The dimming of the
            // diffuse return at the cornice does not intercept that ray.
            reflectedLight.directDiffuse+=diffuseColor.rgb*daylightTerm;
            ${mesh===floor?solarSheen(!study):""}
          `:""}
          `);
        diffuseField?.install(shader);
        if(mesh===floor && (fitted||design?.floor==="木地板"))
          satinFloor(shader,study||design?.floor==="木地板",main,fitted);
        if(mesh!==floor && finish==="plaster")
          mineralCoat(T,shader,!horizontal,!!design);
        else if(mesh!==floor)
          shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
            "#include <map_fragment>\n diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*.71,"+(fitted?".31":".50")+");");
        // The editor can change the height, span and finish independently.
        // Follow the actual junctions without assuming a fitted light trough.
        if(!fitted && !horizontal)
          shader.fragmentShader=shader.fragmentShader.replace("#include <aomap_fragment>",`
            #include <aomap_fragment>
            float jambAO=1.-.54*exp(-max(0.,corner-.06)*5.6);
            float trimAO=1.-.68*exp(-max(0.,join-.061)*13.);
            reflectedLight.indirectDiffuse*=jambAO*trimAO;
            reflectedLight.directDiffuse*=.37+.63*jambAO*trimAO;
          `);
      };
      // All walls in this room use the same shader and spatial uniforms.
      // Each material still owns its individual paint colour and map.
      const role=mesh===floor?"slab":horizontal?"soffit":"wall";
      mesh.material.customProgramCacheKey=()=>theme+"-"+floor.id+"-"+role;
    }
    const diffuser = {emissive: 0xffe2ad, emissiveIntensity: .7, roughness: .95};
    if (study) {
      // Recess the perimeter cove behind the finished ceiling. The outer
      // shadow gap and the picture channel are separate from the lamp track.
      for(const side of [-1,1]){
        box(scene,.18,.032,l*2-.12,0x48433b,side*(w-.159),height-.077,0,skirting);
        // The brass lip projects 2 mm past the cove. A flush strip
        // shares a 20 m face with it and shimmers at oblique angles.
        box(scene,.018,.028,l*2-.16,0x99856b,side*(w-.242),height-.104,0,skirting);
        box(scene,.024,.008,l*2-.25,0xffe8ca,side*(w-.204),height-.094,0,diffuser);
        box(scene,.038,.019,l*2-.15,0x544f49,side*(w-.083),height-.114,0,skirting);
      }
    } else if (theater) {
      const aisleLight={emissive:0xc6a587,emissiveIntensity:.46,roughness:.88};
      for (const side of [-1,1]){
        box(scene,.047,.038,l*2-.4,0x242328,side*(w-.054),.154,0,skirting);
        box(scene,.023,.012,l*2-.46,0x947b63,side*(w-.071),.154,0,aisleLight);
      }
    } else if(design && (design.ceiling==="軌道" || (!sun && design.ceiling==="天窗"))){
      for (const x of [-w*.55,0,w*.55]){
        box(scene,.32,.048,l*2-.44,0x393632,x,height-.080,0,skirting);
        for(let z=-l+lampPitch/2;z<l;z+=lampPitch)
          box(scene,.18,.019,lampPitch-.54,0xe1d9ca,x,height-.109,z,diffuser);
      }
    }
    const warmth=design ? new T.Color(0xffc086).lerp(new T.Color(0xddecff),(design.kelvin-2500)/4500) : 0xf0efe8;
    scene.add(new T.HemisphereLight(warmth,0xb5a998,design?design.ambient*.009:theater ? 1.04 : study ? .92 : .85));
    const key = new T.DirectionalLight(0xffeed9,study ? .38 : .92);
    key.position.set(-w+.22, height-.32, l*.45);
    // The overhead fill represents reflected room light. A directional
    // shadow map here would project the ceiling tracks across the art walls.
    scene.add(key);
    function updateDaylight(light) {
      updateEnvironment(light);
      diffuseField.daylight(daylight.sunDir.value);
      sunroom?.update(light);
      if(design){
        daylight.sunLevel.value*=(sun || design.ceiling==="天窗")?design.daylight/100:0;
        daylight.skyLevel.value*=design.daylight/100;
      }
      key.color.setHex(light.ambient).lerp(new T.Color(0xffeed9),theater ? .90 : .69);
      key.intensity=study ? .21+.20*light.ambientPower : theater ? .75+.16*light.ambientPower : .57+.39*light.ambientPower;
      if(design){
        key.color.lerp(warmth,.55);
        key.intensity=(.48*design.ambient+.38*design.daylight*light.ambientPower)/100;
      }
      // Through the end of the day a closed screening room retains its neutral wall wash.
    }
    const westWindow=study ? {
      plane:-w-.206,halfLength:l,pitch:bayPitch,openingWidth,
      tint:daylight.windowRGB,level:daylight.skyLevel
    } : null;
    return {loungeMeshes:sunroom?.solids,solarRay:daylight.sunDir, illuminate,receivers:[floor,...walls,...(sunroom?.rug?[sunroom.rug]:[])].map(m=>m.material),vestibule,floor, height, wood, textures, westWindow, updateTracks, updateDaylight, animateClimate:climate.animate, dispose:climate.dispose, previewReady: Promise.all(arrivals), ready: Promise.all(loads)};
  }
  const illumination = texture("daylight.webp");
  illumination.channel = 1;
  illumination.flipY = false;
  illumination.wrapS = illumination.wrapT = T.ClampToEdgeWrapping;
  const aisle=aisleLights(T,scene,6,7,false,false);
  const aperture=`
      vec2 roofHit=roomPoint.xz+sunDir.xz*(5.28-roomPoint.y)/max(.09,sunDir.y);
      float skylight=min(.27-abs(abs(roofHit.x)-3.),6.92-abs(roofHit.y));
      float edgeWidth=.009+.005*max(0.,5.28-roomPoint.y)/max(.1,sunDir.y)+.5*fwidth(skylight);
      // Diffusing glass spreads the solar disk as the distance
      // from the vault grows, while a clear fraction keeps the mullions.
      float softEdge=edgeWidth+.049*max(0.,5.28-roomPoint.y)/max(.19,sunDir.y);
      float field=smoothstep(-softEdge,softEdge,skylight)
                 -smoothstep(-softEdge,softEdge,-skylight-.54);
      float roof=mix(field,smoothstep(-edgeWidth,edgeWidth,skylight),.32);
      float rail=abs(mod(roofHit.y+5.+1.75,3.5)-1.75);
      roof*=.62+.38*smoothstep(.02,.02+edgeWidth,rail);
      vec2 winHit=roomPoint.yz+sunDir.yz*(roomPoint.x+6.13)/max(.07,-sunDir.x);
      float jamb=min(2.005-abs(winHit.y+4.5),1.53-abs(winHit.x-1.98));
      float windowEdge=.009+.005*max(0.,roomPoint.x+6.13)/max(.1,-sunDir.x)+.5*fwidth(jamb);
      float west=smoothstep(-windowEdge,windowEdge,jamb)*smoothstep(.06,.28,-sunDir.x);
      ${passage?.court?wellOpening(6,2.46,-4.5)+"west*=wellSun;":""}
      float mullion=min(abs(winHit.y+5.18),abs(winHit.y+3.82));
      west*=1.-min(.93,.022/windowEdge)*(1.-smoothstep(.01,.018+windowEdge,mullion));
      vec3 daylightTerm=sunRGB*sunLevel*max(0.,dot(worldNormal,sunDir))*max(roof,west)*4.25;
  `;
  const illuminate=mountLight(aperture);
  const receivers=[];
  function bake(mesh, face) {
    if(mesh===floor || face>0 && face<5)receivers.push(mesh.material);
    mesh.material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms,daylight);
      shader.vertexShader="varying vec3 galleryPoint;\n"+shader.vertexShader.replace(
        "#include <worldpos_vertex>", "#include <worldpos_vertex>\ngalleryPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader=uniformHeader+"varying vec3 galleryPoint;\n"+shader.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        vec2 edge=max(vec2(0.),vec2(6.,7.)-abs(galleryPoint.xz));
        ${mesh===floor?openThreshold("galleryPoint",7):""}
        ${mesh===floor?aisle("galleryPoint"):""}
        float contact=${face === 0 || face > 4 ? "min(edge.x,edge.y)" : "min(galleryPoint.y,5.26-galleryPoint.y)"};
        reflectedLight.indirectDiffuse*=.67+.33*smoothstep(0.,.46,contact);
        // Project the two continuous skylights and west window onto each receiving surface.
        vec3 worldN=inverseTransformDirection(normal,viewMatrix);
        vec3 roomPoint=galleryPoint,worldNormal=worldN;
        ${aperture}
        ${mesh===floor?`
        ${solarSheen(true)}
        // Cool diffuse fill from both long roof slots and the garden.
        // Leave the direct solar term warm and in the real shadow map.
        float across=abs(galleryPoint.x)-3.;
        vec2 garden=vec2(galleryPoint.x+6.,max(0.,abs(galleryPoint.z+4.5)-1.98));
        float viewSky=.44/(1.+.46*across*across)+.98/(1.+.35*dot(garden,garden));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRGB*skyLevel*viewSky;
        `:""}
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*daylightTerm;
        `);
      if(face!==0){
        mineralCoat(T,shader,face<5);
        shader.fragmentShader=shader.fragmentShader.replace("#include <aomap_fragment>",
          archLight(face<5)+"\n#include <aomap_fragment>");
      }else if(mesh===floor){
        shader.fragmentShader=shader.fragmentShader.replace("#include <tonemapping_fragment>",`
          gl_FragColor.rgb*=.22+.78*smoothstep(.08,.53,contact);
          // The mirror and the diffuse floor share the same steel foot
          // contacts. A cast shadow alone disappears after sunset.
          vec2 underSeat=max(vec2(0.),abs(galleryPoint.xz-vec2(0.,-1.2))-vec2(1.22,.21));
          vec2 atLeg=max(vec2(0.),abs(vec2(abs(galleryPoint.x)-.98,galleryPoint.z+1.2))-vec2(.042,.22));
          gl_FragColor.rgb*=1.-.34*exp(-dot(underSeat,underSeat)*7.)-.47*exp(-length(atLeg)*15.);
          #include <tonemapping_fragment>
        `);
      }else{
        shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`
          #include <map_fragment>
          vec3 grain=sampledDiffuseColor.rgb;
          if(grain.r<.015)grain=vec3(.48,.34,.23);
          // Three edge-joined boards, with end grain where the cut
          // crosses the fibres at the radius of the seat.
          float plank=clamp(floor((galleryPoint.z+1.52)/.21333),0.,2.);
          float along=min(abs(galleryPoint.z+1.09333),abs(galleryPoint.z+1.30667));
          float seam=(1.-smoothstep(.0005,.0019+fwidth(along),along))*min(1.,.002/max(.0005,fwidth(along)));
          float arc=length(vec2((galleryPoint.z+1.27)*.52,galleryPoint.y-.24));
          float growth=sin(arc*249.+grain.g*11.)*(1.-smoothstep(.006,.023,fwidth(arc)));
          float endGrain=smoothstep(1.38,1.414,abs(galleryPoint.x));
          vec3 ash=clamp(grain*1.92-vec3(.44,.308,.21),.10,.85);
          diffuseColor.rgb=diffuse*ash*(.72+.071*plank-.31*seam+endGrain*(.12*growth-.15));
        `);
      }
    };
    const role=face>4?"arch":face>0?"wall":mesh===floor?"slab":"seat";
    mesh.material.customProgramCacheKey=()=>`vault-irradiance-${role}-${mesh===floor&&passage?passage.side+"-"+passage.x:""}`;
    mesh.material.lightMap = illumination;
    mesh.material.lightMapIntensity = mesh.material.userData.dayMap = 15;
    baked.push(mesh.material);
    mesh.updateMatrixWorld(true);
    const pos = mesh.geometry.attributes.position,
      uv = [],
      pt = new T.Vector3();
    for (let i = 0; i < pos.count; i++) {
      pt.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld);
      let u, v;
      if (face === 0) {
        u = (pt.x + 6) / 12;
        v = (pt.z + 7) / 14;
      } else if (face < 3) {
        u = (pt.x + 6) / 12;
        v = pt.y / 5.25;
      } else if (face < 5) {
        u = (pt.z + 7) / 14;
        v = pt.y / 5.25;
      } else {
        u = (pt.x + (face === 5 ? 6 : 0)) / 6;
        v = (pt.z + 7) / 14;
      }
      uv.push(
        ((face % 4) + (T.MathUtils.clamp(u, 0, 1) * 255 + 0.5) / 256) / 4,
        (Math.floor(face / 4) +
          (T.MathUtils.clamp(v, 0, 1) * 255 + 0.5) / 256) /
          2,
      );
    }
    mesh.geometry.setAttribute("uv1", new T.Float32BufferAttribute(uv, 2));
    return mesh;
  }
  const stone = surface("stone", 5, 6),
    wood = oiledAsh();
  const floor = new T.Mesh(
    new T.PlaneGeometry(12, 14),
    new T.MeshStandardMaterial({
      ...stone,
      color: dark ? 0x75879c : 0xa2c0da,
      roughness: 0.54,
      normalScale: new T.Vector2(0.13, 0.13),
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  bake(floor, 0);
  const cream = {
    ...surface("plaster", 11, 4.9),
    normalScale: new T.Vector2(0.14, 0.14),
    roughness: 0.79,
  };
  function wall(x, y, z, w, h, d, face) {
    return bake(box(scene, w, h, d, colors?.[face - 1] ?? 0xfffcf0, x, y, z, cream), face);
  }
  endWalls(6,7,5.26,colors,cream,(mesh,side)=>bake(mesh,side>0?2:1));
  wall(6, 2.63, 0, 0.12, 5.26, 14, 4);
  // A real wall opening with a deep reveal and exterior parapet.
  const start = -6.55,
    end = -2.45,
    mid = (start + end) / 2;
  wall(-6, 2.63, (start - 7) / 2, 0.12, 5.26, start + 7, 3);
  wall(-6, 2.63, (7 + end) / 2, 0.12, 5.26, 7 - end, 3);
  wall(-6, 0.21, mid, 0.44, 0.42, end - start, 3);
  wall(-6, (5.26 + 3.54) / 2, mid, 0.44, 5.26 - 3.54, end - start, 3);
  for (const z of [start, -5.18, -3.82, end])
    box(scene, 0.15, 3.14, 0.042, 0x463e35, -6.13, 1.98, z, {
      metalness: 0.6,
      roughness: 0.37,
    });
  for (const y of [0.42, 3.54])
    box(scene, 0.23, 0.045, 4.13, 0x514c42, -6.09, y, mid);
  box(scene, 0.62, 0.065, 4.24, 0xad9e89, -6.02, 0.41, mid);
  if(!passage){
    const garden = texture("woodland.webp", true);
    const exterior = new T.Mesh(
      new T.SphereGeometry(58, 64, 32),
      new T.MeshBasicMaterial({
        map: garden,
        side: T.BackSide,
        color: 0xfff9e8,
        toneMapped: false,
      }),
    );
    exterior.geometry.scale(-1, 1, 1);
    exterior.material.side = T.FrontSide;
    exterior.rotation.y = -.24;
    exterior.position.y=1.65;
    woodlandDetail(exterior.material,texture("study-garden-detail.webp",true,1,1,"study-garden-preview.webp"));
    scene.add(exterior);
    outside.push(exterior.material);
    climate.landscape(exterior.material);
  }
  const windowPane=new T.Mesh(new T.PlaneGeometry(end-start-.05,3.06),new T.MeshStandardMaterial({
    color:0xe0eae5,metalness:.60,roughness:.12,transparent:true,opacity:.057,depthWrite:false,
  }));
  windowPane.position.set(-6.15,1.98,mid);
  windowPane.rotation.y=Math.PI/2;
  windowPane.name="ink-garden-glazing";
  roomGlass(windowPane.material,halfWidth,halfDepth,5.26);
  climate.glass(windowPane.material,false,false,end-start-.05,3.06);
  scene.add(windowPane);
  if(!passage){
    box(scene, 5, 0.16, 9, 0xafa38b, -8.6, -0.11, mid);
    box(scene, 0.4, 0.62, 9, 0x827c69, -10.4, 0.21, mid);
    box(scene, 0.52, 0.08, 9.08, 0xb3aa96, -10.4, 0.56, mid);
    // Offset stone fins beyond the reveal give the garden opening parallax when walking past.
    for (const z of [-6.48, -2.53]) {
      const pier = box(scene, 0.45, 3.18, 0.18, 0xb1a490, -7.35, 1.59, z, {
        roughness: 0.92,
      });
      pier.receiveShadow = true;
    }
  }
  // Two continuously curved, limewashed vaults are separated from the walls by a shadow reveal.
  const vaultFinish = {
    ...surface("plaster", 4, 10),
    color: dark ? 0x7b8281 : 0xf2e7d7,
    roughness: 0.96,
    normalScale: new T.Vector2(0.12, 0.12),
    side: T.DoubleSide,
  };
  for (const [center, face] of [
    [-3, 5],
    [3, 6],
  ]) {
    for (const [low, high] of [
      [-3, -0.29],
      [0.29, 3],
    ]) {
      const geom = new T.PlaneGeometry(high - low, 14, 40, 1),
        pos = geom.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i) + (low + high) / 2,
          z = pos.getY(i);
        pos.setXYZ(i, center + x, 5.18 - 1.33 * (x / 3) ** 2, z);
      }
      geom.computeVertexNormals();
      const roof = new T.Mesh(geom, new T.MeshStandardMaterial(vaultFinish));
      scene.add(roof);
      bake(roof, face);
    }
    const pane=box(scene, 0.65, 0.025, 14, 0xf7f7ef, center, 5.29, 0, {
      emissive: 0xfff5dc,
      emissiveIntensity: 1.1,
    });
    glazing.push(pane.material);
    climate.glass(pane.material,true,!!passage,.65,14);
    for (const delta of [-0.29, 0.29])
      box(scene, 0.045, 0.16, 14, 0x897f70, center + delta, 5.22, 0);
    for (const z of [-5, -1.5, 2, 5.5])
      box(scene, 0.58, 0.05, 0.035, 0x969184, center, 5.22, z);
  }
  const skirting={roughness:.75,metalness:.18};
  for (const side of [-1, 1]) {
    endWallRuns(passage,side,5.92,(x,width)=>{
      box(scene,width,.074,.024,0x393934,x,.038,side*6.930,skirting);
      box(scene,width,.013,.018,0x242421,x,.082,side*6.928);
    });
    box(scene, .024, .074, 13.84, 0x393934, side * 5.930, .038, 0,skirting);
    box(scene,.018,.013,13.84,0x242421,side*5.928,.082,0);
  }
  roomJoinery(T,scene,{w:6,l:7,height:5.26,passage,vault:true},wood.map);
  const seat = new T.Shape();
  seat.moveTo(-1.33, -0.31);
  seat.lineTo(1.33, -0.31);
  seat.quadraticCurveTo(1.41, -0.31, 1.41, -0.23);
  seat.lineTo(1.41, 0.23);
  seat.quadraticCurveTo(1.41, 0.31, 1.33, 0.31);
  seat.lineTo(-1.33, 0.31);
  seat.quadraticCurveTo(-1.41, 0.31, -1.41, 0.23);
  seat.lineTo(-1.41, -0.23);
  seat.quadraticCurveTo(-1.41, -0.31, -1.33, -0.31);
  const top = new T.Mesh(
    new T.ExtrudeGeometry(seat, {
      depth: 0.073,
      bevelEnabled: true,
      bevelSegments: 3,
      bevelSize: 0.012,
      bevelThickness: 0.012,
    }),
    new T.MeshStandardMaterial({ ...wood, color: 0xbaad9a, roughness: 0.48 }),
  );
  const seatUV=top.geometry.attributes.uv,seatPoint=top.geometry.attributes.position;
  const seatNormal=top.geometry.attributes.normal;
  for(let i=0;i<seatUV.count;i++){
    const x=seatPoint.getX(i),y=seatPoint.getY(i),z=seatPoint.getZ(i);
    const cap=Math.abs(seatNormal.getZ(i))>.5,end=Math.abs(seatNormal.getX(i))>.5;
    seatUV.setXY(i,(cap || !end?x:y)*.64,(cap?y:z+.31)*1.6);
  }
  top.rotation.x = -Math.PI / 2;
  top.position.set(0, 0.405, -1.2);
  top.castShadow = top.receiveShadow = true;
  scene.add(top);
  bake(top, 0);
  top.material.lightMapIntensity = top.material.userData.dayMap = 10;
  const bench=[top];
  for (const x of [-0.98, 0.98]) {
    const leg=new T.Mesh(benchSupport(.084,.44,.393),new T.MeshStandardMaterial({
      vertexColors:true,metalness:.34,roughness:.39,
      // Reuse local skylight irradiance under the solid ash seat.
      lightMap:illumination,lightMapIntensity:2.3,
    }));
    leg.position.set(x,0,-1.2);
    leg.castShadow=leg.receiveShadow=true;
    scene.add(leg);
    const foot=leg.geometry.attributes.position;
    const uv=new T.BufferAttribute(new Float32Array(2*foot.count),2);
    for(let i=0;i<foot.count;i++){
      uv.setXY(i,(.5+(x+foot.getX(i))/12)/4,(.5+(foot.getZ(i)-1.2)/14)/2);
    }
    leg.geometry.setAttribute("uv1",uv);
    leg.material.userData.dayMap=leg.material.lightMapIntensity;
    baked.push(leg.material);
    bench.push(leg);
  }
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const ctx = c.getContext("2d"),
    grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 64);
  grad.addColorStop(0, "rgba(28,22,14,.54)");
  grad.addColorStop(0.54, "rgba(28,22,14,.28)");
  grad.addColorStop(1, "rgba(28,22,14,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const ao = new T.CanvasTexture(c);
  textures.push(ao);
  for (const [x, w, d] of [
    [0, 3.8, 1.45],
    [-0.98, 0.49, 0.74],
    [0.98, 0.49, 0.74],
  ]) {
    const contact = new T.Mesh(
      new T.PlaneGeometry(w, d),
      new T.MeshBasicMaterial({
        map: ao,
        transparent: true,
        depthWrite: false,
      }),
    );
    contact.rotation.x = -Math.PI / 2;
    contact.position.set(x, 0.006, -1.2);
    scene.add(contact);
  }
  const key = new T.DirectionalLight(0xffecd6, 0.46);
  key.position.set(-7, 5, -5);
  key.target.position.set(1, 0, -1);
  scene.add(key, key.target);
  function updateDaylight(light) {
    updateEnvironment(light);
    key.color.setHex(light.sun);
    key.intensity=.035+.44*light.sunPower*(1-light.night);
  }
  return { solarRay:daylight.sunDir, illuminate, shadowKey:key, receivers, vestibule, floor, bench, height:5.26, textures, wood, updateDaylight, animateClimate:climate.animate, dispose:climate.dispose, previewReady: Promise.all(arrivals), ready: Promise.all(loads) };
}

// The west wall of the calligraphy study overlooks one continuous planted court.
// Batch the solid profiles by finish so adding a bay doesn't add draw calls.
function studyWindows(scene, texture, detail, plaster, wood, wallTone, halfWidth, halfDepth, height, count, pitch, width, daylight, uniformHeader, outside, climate) {
  const {sill,head,glass:recess,bead,meeting:post,rail:bar,frame,vent,apron,lintel,liner}=studySection;
  const wallX=-halfWidth,glassX=wallX-recess;
  const reveals=[], lining=[], bronze=[], seals=[], paleStone=[], courtStone=[], paving=[];
  const centres=Array.from({length:count},(_,i)=>-halfDepth+(i+.5)*pitch);
  function block(batch,x0,x1,y0,y1,z0,z1) {
    batch.push([x0,x1,y0,y1,z0,z1]);
  }
  const unit=new T.BoxGeometry(1,1,1);
  function mesh(batch,name,finish,period=1) {
    const pos=[],norm=[],uv=[],indices=[];
    const {position:p,normal:n}=unit.attributes;
    for(const [x0,x1,y0,y1,z0,z1] of batch) {
      const offset=pos.length/3;
      for(let i=0;i<p.count;i++) {
        const x=x0+(p.getX(i)+.5)*(x1-x0);
        const y=y0+(p.getY(i)+.5)*(y1-y0);
        const z=z0+(p.getZ(i)+.5)*(z1-z0);
        const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
        pos.push(x,y,z);norm.push(nx,ny,nz);
        const along=Math.abs(nx)>.5 ? z : x, across=Math.abs(ny)>.5 ? z : y;
        if(batch===lining && y1-y0>z1-z0)uv.push(y/period,(x+z)/period);
        else if(batch===lining)uv.push(z/period,(x+y)/period);
        else uv.push(along/period,across/period);
      }
      for(const id of unit.index.array)indices.push(offset+id);
    }
    const g=new T.BufferGeometry();
    g.setIndex(indices);
    for(const [key,data,size] of [["position",pos,3],["normal",norm,3],["uv",uv,2]])
      g.setAttribute(key,new T.Float32BufferAttribute(data,size));
    const object=new T.Mesh(g,new T.MeshStandardMaterial(finish));
    if(batch!==reveals && batch!==seals){
      // Sky entering from the court lifts the outside edge of the millwork.
      // The liner, sill and floor meet without a painted-on window surround.
      object.material.onBeforeCompile=shader=>{
        Object.assign(shader.uniforms,daylight);
        shader.vertexShader="varying vec3 studyDetail;\n"+shader.vertexShader.replace(
          "#include <worldpos_vertex>","#include <worldpos_vertex>\nstudyDetail=position;");
        if(batch===lining)shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",
          `#include <map_fragment>
           float grain=dot(sampledDiffuseColor.rgb,vec3(.26,.62,.12));
           diffuseColor.rgb=diffuse*clamp(.40+1.94*(grain-.34),.13,.72);
           // The jamb and head liner meet with a fine shadow line.
           float shoulder=abs(studyDetail.y-${(head-lintel).toFixed(4)});
           float endJoint=1.-smoothstep(.0004,.0012+fwidth(shoulder),shoulder);
           diffuseColor.rgb*=1.-endJoint*min(.29,.001/max(.0007,fwidth(shoulder)));`);
        if(batch===bronze)shader.fragmentShader=shader.fragmentShader.replace("#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
           float grainAxis=studyDetail.y+studyDetail.z;
           float brushing=sin(grainAxis*1320.)*sin(grainAxis*491.);
           roughnessFactor+=.072*brushing*(1.-smoothstep(.00085,.0036,fwidth(grainAxis)));`);
        const lit=!detail&&(batch===lining||batch===paleStone);
        if(lit)shader.fragmentShader=shader.fragmentShader.replace(
          "#include <lights_fragment_begin>",courtVisibility(T.ShaderChunk.lights_fragment_begin));
        shader.fragmentShader=uniformHeader+"varying vec3 studyDetail;\n"+shader.fragmentShader.replace(
          "#include <lights_fragment_end>",`#include <lights_fragment_end>
          vec3 nStudy=inverseTransformDirection(normal,viewMatrix);
          float exposure=1.-smoothstep(${(wallX-.21).toFixed(4)},${(wallX+.127).toFixed(4)},studyDetail.x);
          float faceLight=.22+.72*max(0.,nStudy.y)+.27*abs(nStudy.z)+.22*max(0.,-nStudy.x);
          float local=abs(mod(studyDetail.z+${halfDepth.toFixed(4)},${pitch.toFixed(4)})-${(pitch/2).toFixed(4)});
          float corner=smoothstep(0.,.13,${(width/2).toFixed(4)}-local);
          float revealAO=.70+.30*corner;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRGB*(.08+.92*skyLevel)*faceLight*(.54+1.12*exposure)*revealAO;
          ${lit?`{
            vec3 roomPoint=studyDetail,worldNormal=nStudy;
            ${studyAperture({w:halfWidth,l:halfDepth,bayPitch:pitch,openingWidth:width},true,true)}
            // On the garden side of the sash the exposed stone sees the
            // well directly. The room side receives the transmitted beam.
            float outside=smoothstep(.009,.045,${glassX.toFixed(5)}-studyDetail.x);
            vec3 exposed=sunRGB*sunLevel*wellSun*max(0.,dot(nStudy,sunDir))*5.1;
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*wellVisibility*mix(daylightTerm,exposed,outside);
          }`:""}`);
      };
      object.material.customProgramCacheKey=()=>["study-facing",name,halfWidth,halfDepth,pitch,width,!!detail].join("-");
    }
    object.name="calligraphy-window-"+name;
    object.receiveShadow=true;scene.add(object);
    return object;
  }
  // Same interior plane as the continuous walls. The 36 cm masonry section is
  // continuous around all four sides and remains visible from oblique views.
  const inner=wallX+.06, outer=wallX-.30;
  block(reveals,outer,inner,0,sill,-halfDepth,halfDepth);
  block(reveals,outer,inner,head,height,-halfDepth,halfDepth);
  let endsAt=-halfDepth;
  const panes=[];
  for(const z of centres){
    const left=z-width/2,right=z+width/2,meeting=left+width*.35;
    block(reveals,outer,inner,sill,head,endsAt,left);
    endsAt=right;
    // Oiled wood lining ends at the dark rebate. A honed sill extends 52 mm
    // into the room with its own thinner drip lip on the landscape side.
    for(const edge of [left,right-liner])
      block(lining,glassX+.018,inner-.006,sill,head,edge,edge+liner);
    block(lining,glassX+.018,inner-.006,head-lintel,head,left+liner,right-liner);
    block(paleStone,outer-.065,inner+.052,sill,sill+apron,left-.018,right+.018);
    for(const edge of [left+liner,right-frame])
      block(bronze,glassX-.038,glassX+.040,sill+apron,head-lintel,edge,edge+.042);
    for(const y of [sill+apron,head-lintel-.042])
      block(bronze,glassX-.038,glassX+.040,y,y+.042,left+frame,right-frame);
    block(bronze,glassX-.042,glassX+.038,sill+apron+.042,head-lintel-.042,meeting-post,meeting+post);

    // The narrow ventilator has its own recessed top light; the wide fixed
    // pane gives the viewer an uninterrupted view across the court.
    const rail=head-vent;
    block(bronze,glassX-.026,glassX+.027,rail-bar,rail+bar,left+frame,meeting-post);
    // A small bronze espagnolette closes the vent against its weather seal.
    // The keeper and the return lie on the room side, clear of the daylight.
    const latch=(meeting+left+.053)*.5;
    block(bronze,glassX+.027,glassX+.037,rail-.021,rail+.024,latch-.031,latch+.031);
    block(bronze,glassX+.037,glassX+.068,rail-.011,rail+.011,latch-.013,latch+.013);
    block(bronze,glassX+.067,glassX+.082,rail-.008,rail+.008,latch-.012,latch+.106);
    for(const edge of [left+.116,meeting-.139]){
      block(bronze,glassX+.04,glassX+.056,head-.074,head-.046,edge,edge+.084);
      block(seals,glassX+.055,glassX+.057,head-.061,head-.059,edge,edge+.084);
    }
    const bays=[
      [left+frame,meeting-post,sill+apron+.042,rail-bar],
      [left+frame,meeting-post,rail+bar,head-lintel-.042],
      [meeting+post,right-frame,sill+apron+.042,head-lintel-.042],
    ];
    for(const [a,b,bottom,top] of bays){
      for(const edge of [a,b-bead])block(seals,glassX-.009,glassX+.008,bottom,top,edge,edge+bead);
      for(const y of [bottom,top-bead])block(seals,glassX-.009,glassX+.008,y,y+bead,a+bead,b-bead);
      panes.push([a+bead,b-bead,bottom+bead,top-bead]);
    }
  }
  block(reveals,outer,inner,sill,head,endsAt,halfDepth);
  const wall=mesh(reveals,"reveals",{...plaster,color:wallTone},1.08);
  mesh(lining,"ash-liners",{...wood,color:0xa48261,roughness:.48},1.4);
  mesh(bronze,"bronze-sashes",{color:0x857763,metalness:.57,roughness:.37});
  mesh(seals,"glazing-beads",{color:0x302d29,roughness:.78});
  mesh(paleStone,"stone-sills",{...plaster,color:0xbcad94,roughness:.61},.65);

  if(detail){
    const outerLength=halfDepth+11, gardenEdge=wallX-4.3;
    block(paving,gardenEdge,outer,-.22,-.06,-outerLength,outerLength);
    block(courtStone,gardenEdge-.23,gardenEdge,-.16,.39,-outerLength,outerLength);
    block(courtStone,gardenEdge-.27,gardenEdge+.035,.39,.441,-outerLength,outerLength);
    mesh(courtStone,"garden-coping",{...plaster,color:0xb9ad94,roughness:.84},1.18);
    mesh(paving,"terrace",{...plaster,color:0x968f7e,roughness:.92},1.1);

    // The photographed trees are beyond the real sill and terraced garden wall.
    // A finite panorama shares the same horizon across bays and allows parallax.
    const garden=new T.Mesh(new T.SphereGeometry(1,64,32),new T.MeshBasicMaterial({
      map:texture("woodland.webp",true),color:0xf8f7eb,side:T.BackSide,toneMapped:false,
    }));
    woodlandDetail(garden.material,detail);
    const radius=Math.max(16,halfDepth+8);
    garden.scale.setScalar(radius);garden.rotation.y=2.38;
    garden.position.set(wallX-1.5,1.65,0);
    outside.push(garden.material);
    climate.landscape(garden.material);
    garden.name="calligraphy-window-garden";scene.add(garden);
  }
  unit.dispose();

  const glass=new T.MeshStandardMaterial({metalness:1,roughness:.095,color:0xffffff,transparent:true,depthWrite:false});
  roomGlass(glass,halfWidth,halfDepth,height);
  climate.glass(glass,false);
  const glazing=new T.InstancedMesh(new T.PlaneGeometry(1,1),glass,panes.length);
  const transform=new T.Object3D();
  transform.rotation.y=Math.PI/2;
  for(const [i,[a,b,bottom,top]] of panes.entries()){
    transform.position.set(glassX,(bottom+top)/2,(a+b)/2);
    transform.scale.set(b-a,top-bottom,1);transform.updateMatrix();glazing.setMatrixAt(i,transform.matrix);
  }
  glazing.name="calligraphy-window-glass";glazing.computeBoundingSphere();scene.add(glazing);
  return wall;
}

// Shared high-resolution sector faces the glazed opening in each room.
function woodlandDetail(material,detail){
  detail.wrapS=detail.wrapT=T.ClampToEdgeWrapping;
  material.onBeforeCompile=shader=>{
    shader.uniforms.studyGardenDetail={value:detail};
    shader.fragmentShader="uniform sampler2D studyGardenDetail;\n"+shader.fragmentShader.replace(
      "#include <map_fragment>",`#include <map_fragment>
        vec2 inside=(vMapUv-vec2(2688./8192.,1.-2816./4096.))/vec2(4736./8192.,1760./4096.);
        vec2 margin=min(inside,1.-inside);
        float detailWeight=smoothstep(0.,.028,min(margin.x,margin.y));
        if(textureSize(studyGardenDetail,0).x>1)
          diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*texture2D(studyGardenDetail,inside).rgb,detailWeight);`);
  };
}
