import {layFeedingGround} from "./dovecote-site.js?v=path178";
import {mountainPark,mountainHeight,mountainFloor} from "./mountain-land.js?v=real199";
import {mountainFalls} from "./mountain-falls.js?v=real199";
import {mountainRoad} from "./mountain-road.js?v=peak172";
import {mountainClouds} from "./mountain-clouds.js?v=peak172";
import {lookout} from "./garden-stops.js?v=forest186";
import {finishMap} from "./arrival-mips.js?v=motion194";
import {rakeCourt} from "./raked-court.js?v=stone193";
import {facadeStone} from "./facade-stone.js?v=real199";
import {gardenSightlines} from "./garden-sightlines.js?v=court196";
import {pathFoundation} from "./path-foundation.js?v=feet188";
import {mountMuseumName} from "./pier-lettering.js?v=pass190";
import {gardenOrchard} from "./garden-orchard.js?v=nature200";
import {gardenFlock} from "./garden-flock.js?v=motion194";
import {gardenDeer} from "./garden-deer.js?v=nature200";
import {gardenInsects} from "./garden-insects.js?v=feet188";
import {blossomTrees} from "./garden-blossom.js?v=nature200";
import {southGate,onPavement} from "./south-gate.js?v=hall180";
import {boulevard} from "./boulevard.js?v=court189";
import {openPark,lakeRadius} from "./garden-districts.js?v=ground183";
import {buildWings} from "./garden-wings.js?v=nature200";
import {ridgeStages,ridgeShade} from "./ridge-life.js?v=pass190";
import {wildlifeStages} from "./garden-wildlife.js?v=nature200";
import {waterResponse} from "./water-response.js?v=nature200";
import {gardenOcclusion} from "./garden-occlusion.js?v=nature200";
import {buildEnvelope} from "./pavilion-envelope.js?v=light187";
import {gardenCourts} from "./garden-courts.js?v=real199";
import {runningWater} from "./water-features.js?v=nature200";
import {gardenWalk,gardenShade,ground,inStream,lawnGeometry} from "./perimeter-garden.js?v=nature200";
import {buildGroveStages,woodlandYear} from "./grove.js?v=nature200";
import {meadow,groundCover,lawnSurface} from "./living-lawn.js?v=nature200";
import {buildSculptures} from "./sculpture-garden.js?v=nature200";
import {gardenDoors} from "./entrance-doors.js?v=fold150";
import {parkTreeStages,parkBirds} from "./park-life.js?v=nature200";
import {plantBanks} from "./forecourt.js?v=nature200";
import {gardenWeather} from "./garden-weather.js?v=nature200";
import {gardenShader,gardenUniformGLSL} from "./garden-lighting.js?v=retry185";
import {waterMaterial,waterMirror} from "./museum-water.js?v=nature200";
import {buildFacade,canopyReflection,pavilionProfile} from "./museum-glazing.js?v=real199";

// The two rows of recessed lamps share their coordinates with the light
// calculation. Keep the bay symmetric about the entrance and the middle
// of the canopy. The paired strip lights sit in the timber slots.
const downlights=[1.2,3.6],rows=[1.12,2.88],slots=[-4.53,-2.88,2.65,4.63];
const porticoLighting=`
  // A recessed reflector with a soft cutoff. The shroud blocks grazing
  // rays. Both the beam angle and the receiving surface affect irradiance.
  float downlight(vec3 L,vec3 N){
    float r2=dot(L,L);
    float inv=inversesqrt(max(r2,.0064));
    float axial=max(0.,L.y*inv);
    float cos2=axial*axial;
    float beam=cos2*cos2;
    return smoothstep(.64,.84,axial)*beam*beam*cos2*max(0.,dot(N,L)*inv)/(r2+.22);
  }
  float canopySpots(vec3 point,vec3 N){
    float height=3.604-point.y;
    if(height<=0.)return 0.;
    vec2 nearX=vec2(${downlights.join(",")})-abs(point.x);
    vec2 dz=vec2(${rows.join(",")})-point.z;
    N.x*=point.x<0.?-1.:1.;
    float irradiance=downlight(vec3(nearX.x,height,dz.x),N)+downlight(vec3(nearX.x,height,dz.y),N)
        +downlight(vec3(nearX.y,height,dz.x),N)+downlight(vec3(nearX.y,height,dz.y),N);
    // The inner pair on the opposite side reaches across the centre line.
    if(abs(point.x)<height*1.21-${downlights[0]}){
      float farX=-${downlights[0]}-abs(point.x);
      irradiance+=downlight(vec3(farX,height,dz.x),N)+downlight(vec3(farX,height,dz.y),N);
    }
    return irradiance;
  }
  float slotLine(vec3 p){
    vec4 distances=abs(vec4(p.x)-vec4(${slots.join(",")}));
    vec2 nearest=min(distances.xy,distances.zw);
    return min(nearest.x,nearest.y);
  }`;

// Exterior and foyer share metres, the same sun and the same eye height.
// +z runs from the open south door out to the garden walk.
// The editor constructs synchronously. During a public visit yield between
// districts so input, directory changes and network callbacks can run.
export function buildMuseumGrounds(...args){
  const steps=buildGroundsInStages(...args);
  let part;
  do{part=steps.next();}while(!part.done);
  return part.value;
}
export function* buildGroundsInStages(T,scene,{halfWidth:w,halfDepth:d,renderer,pavement,invalidate,panorama,daylight,sharedTexture,finishesQueue,onAllocate,coats,primeLandscape}) {
  const poolX=-7.27,poolZ=8.62,poolW=3.54,poolD=10.55;
  const root=new T.Group(), textures=[], materials=[], batches=new Map();
  root.name="museum-grounds";
  root.position.z=d;
  scene.add(root);
  const precipitation=gardenWeather(T,root,daylight.uniforms.parkWind);
  let disposed=false, seed=1049,reflection,lightField,releaseSightlines;
  function dispose(){
    if(disposed)return;
    disposed=true;
    releaseSightlines?.();reflection?.dispose();lightField?.dispose();precipitation.dispose();
    root.removeFromParent();root.traverse(object=>{object.geometry?.dispose();if(object.isInstancedMesh)object.dispose();});
    for(const m of materials)m.dispose();for(const t of textures){t.dispose();t.image?.close?.();}
  }
  onAllocate?.({dispose});
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const loading=new T.TextureLoader();
  function texture(file,color=false) {
    const t=finishMap(T,loading,file,new URL("./materials/"+file,import.meta.url).href,finishesQueue,()=>{
      if(!disposed)invalidate();
    });
    t.name=file; // Survives the switch from a preview canvas to ImageBitmap.
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.anisotropy=4;
    if(color)t.colorSpace=T.SRGBColorSpace;
    textures.push(t);
    return t;
  }
  function material(properties) {
    const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,...properties});
    materials.push(m);return m;
  }
  // Borrow the foyer's stone and canopy maps without taking ownership.
  const common=sharedTexture??texture;
  const limestone=common("limestone-color.webp",true), limeNormal=common("limestone-normal.webp",false);
  const scan=suffix=>texture("mount/veneer/white_oak_veneer_"+suffix+".webp",suffix==="Diffuse");
  const grain=scan("Diffuse");
  const canopy=common("canopy-light.webp",false), surroundings=panorama || texture("garden-canopy.webp",true);
  const exposed=material({color:0xd3d1c2,map:limestone,normalMap:limeNormal,normalScale:new T.Vector2(.075,.075),roughness:.83});
  const ashlar=material({color:0xe1dfcd,map:limestone,normalMap:limeNormal,normalScale:new T.Vector2(.21,.21)});
  const concrete=material({color:0xbabbb0,map:limestone,roughness:.88});
  for(const mat of [ashlar,exposed])mat.userData.softSun=true;
  const pale=material({color:0xc1c0ac,map:limestone,normalMap:limeNormal,normalScale:new T.Vector2(.14,.14),roughness:.88});
  const timber=material({color:0xd3b89c,map:grain,normalMap:scan("nor_gl"),
    normalScale:new T.Vector2(.48,.48),roughnessMap:scan("Rough"),roughness:.92});
  const bronze=material({color:0x424642,metalness:.32,roughness:.53});
  const fascia=material({color:0x44413a,metalness:.22,roughness:.57});
  const dark=material({color:0x55594d});
  const lawn=material({color:0x94a36a,map:texture("garden-grass.webp",true)});
  const woodland=texture("woodland-floor.webp",true);
  lawn.map.anisotropy=8;
  function batch(m) {
    if(!batches.has(m))batches.set(m,{p:[],n:[],uv:[],color:[],idx:[]});
    return batches.get(m);
  }
  // Metres to all four edges, interpolated over the face. Curved rails
  // and uncoursed sections in a shared batch have no cut edge.
  const bed=common("vein-cut-color.webp",true),relief=common("vein-cut-surface.webp",false);
  for(const mat of [pale,concrete,timber])mat.userData.softSun=true;
  const dressed=new Set([timber,ashlar,exposed,concrete,pale,fascia,bronze]);
  function joint(b,l,bottom,r,top,gapU=0,gapV=0){
    const edge=b.edge??=[];
    while(edge.length<(b.p.length/3-1)*4)edge.push(1,1,1,1);
    edge.push(l,bottom,r,top);
    if(gapU||gapV){
      const gaps=b.mortar??=[];
      while(gaps.length<(b.p.length/3-1)*2)gaps.push(0,0);
      gaps.push(gapU,gapV);
    }
  }
  // Batch all static masonry and joinery by finish; use metre-scaled UVs across blocks.
  function block(m,x,y,z,width,height,depth,tone=1,grainVertical=false,jointAxis=null) {
    const b=batch(m),g=new T.BoxGeometry(width,height,depth),base=b.p.length/3;
    const p=g.attributes.position,n=g.attributes.normal;
    const cut=Math.sin(x*33.9+y*57.27+z*23.43)*45.3;
    const across=cut-Math.floor(cut),along=Math.cos(52.61*cut);
    for(let i=0;i<p.count;i++) {
      const X=x+p.getX(i),Y=y+p.getY(i),Z=z+p.getZ(i);
      const nx=n.getX(i),ny=n.getY(i),nz=n.getZ(i);
      b.p.push(X,Y,Z);b.n.push(nx,ny,nz);b.color.push(tone,tone,tone);
      const horizontal=Math.abs(nx)>.5?Z:X,vertical=Math.abs(ny)>.5?Z:Y;
      if(dressed.has(m)||m.userData.dressed){
        const u=nx?p.getZ(i):p.getX(i),v=ny?p.getZ(i):p.getY(i);
        const hw=(nx?depth:width)*.5,hh=(ny?depth:height)*.5;
        joint(b,u+hw,v+hh,hw-u,hh-v,ny>0&&jointAxis?.includes("x") ? .008 : 0,ny>0&&jointAxis?.includes("z") ? .008 : 0);
      }
      if(m===timber||m.userData.uprightOak){
        // Saw each length from a different strip of the scan. Follow the
        // longest dimension on both the exposed face and its return.
        const upright=(grainVertical||m.userData.uprightOak) && height>=depth;
        const rail=!upright && depth>width;
        const forward=upright?(ny?Z:Y):rail?(nz?X:Z):(nx?Z:X);
        const cross=upright?horizontal:ny?(rail?X:Z):Y;
        if(m.userData.uprightOak||upright){
          const run=nx ? nx*(width*.5+depth*.5-p.getZ(i)) :
            nz<0 ? width+depth-p.getX(i) : p.getX(i);
          b.uv.push(run/(.83+.09*along)+across,forward/(3.17+.22*along)+along);
        }else b.uv.push(cross/(.94+.07*along)+across,forward/(2.83+.21*along)+along);
      }
      else if(m===ashlar||m.userData.cladding){
        // The veining turns the exposed corners of a slab without a jump
        // in scale or phase. Put the single UV cut on the back return.
        const run=nx ? nx*(width*.5+depth*.5-p.getZ(i)) :
          nz<0 ? width+depth-p.getX(i) : p.getX(i);
        b.uv.push(run/(1.87+.25*along)+across,vertical/(1.08+.10*across)+along);
      }
      else if(m===concrete||m===exposed)b.uv.push(horizontal/2.05+across,vertical/1.54+along);
      else if(m===pale && jointAxis)b.uv.push(horizontal/1.88+across,vertical/1.88+along);
      else b.uv.push(horizontal/2.1,vertical/2.1);
    }
    for(const i of g.index.array)b.idx.push(base+i);
    g.dispose();
  }
  // Keep the coarse canopy masks as a fallback for views without a renderer.
  // When the sun map is present they provide only a little diffuse modulation.
  // Surface retention lags the weather sample, including after the last shower.
  const moisture={value:0},parkShadows={value:null};
  let targetMoisture=0,wetTime;
  function softenEdges(s,m){
    if(m===ashlar||m.userData.cladding)facadeStone(s,bed,relief);
    // In the near field, resolve the eased arris in metres. At
    // distance integrate it over a pixel rather than flashing a line.
    const radius=m===timber||m.userData.uprightOak?".0035":m===bronze?".0015":m===fascia?".004":".006";
    // With MSAA, a sliver can cover just one sub-sample of the
    // mirror pixel. Never extrapolate edge distances from a pixel
    // centre beyond the edge and across the perspective horizon.
    s.vertexShader="attribute vec4 edgeRun;centroid varying vec4 cutRun;\n"+
      s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\ncutRun=edgeRun;");
    s.fragmentShader="centroid varying vec4 cutRun;\n"+s.fragmentShader.replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      float radiusCut=${radius};
      vec2 dxRun=dFdx(cutRun.xy),dyRun=dFdy(cutRun.xy);
      vec2 footprintCut=max(abs(dxRun)+abs(dyRun),vec2(.00001));
      vec2 widthCut=radiusCut+.52*footprintCut;
      vec2 roll=(smoothstep(vec2(0.),widthCut,cutRun.xy)-smoothstep(vec2(0.),widthCut,cutRun.zw))*radiusCut/widthCut;
      ${m===pale?"roll*=1.-smoothstep(vec2(.006),vec2(.028),footprintCut);":""}
      vec3 dxP=-dFdx(vViewPosition),dyP=-dFdy(vViewPosition);
      vec3 axisU=dxP*dyRun.y-dyP*dxRun.y;
      vec3 axisV=dyP*dxRun.x-dxP*dyRun.x;
      float sense=sign(dxRun.x*dyRun.y-dyRun.x*dxRun.y);
      vec3 eased=axisU*(roll.x*inversesqrt(max(dot(axisU,axisU),1.e-18)))+
                 axisV*(roll.y*inversesqrt(max(dot(axisV,axisV),1.e-18)));
      normal=normalize(normal+.76*sense*eased);
      float arris=max(abs(roll.x),abs(roll.y));
      diffuseColor.rgb*=1.-.13*arris;
    `);
  }
  function shade(m) {
    m.onBeforeCompile=s=>{
      s.uniforms.gardenSurroundings={value:surroundings};
      Object.assign(s.uniforms,daylight.uniforms);
      s.uniforms.leafLight={value:canopy};
      s.uniforms.parkShadows=parkShadows;
      // The lawn and raked sand use screen derivatives to filter their
      // fine grain. MSAA centroid positions vary with coverage over small
      // ridges, so evaluate this continuous surface at the pixel centre.
      // Keep stone and trim on covered samples at sharp silhouettes.
      const pointDecl=(m===lawn?"":"centroid ")+"varying vec3 groundPoint;\n";
      s.vertexShader=pointDecl+s.vertexShader.replace("#include <worldpos_vertex>",
        "#include <worldpos_vertex>\ngroundPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      if(dressed.has(m)||m.userData.dressed)softenEdges(s,m);
      if(m===timber) {
        s.fragmentShader=s.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          roughnessFactor=.24+.53*roughnessFactor;
          float fibres=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
          // Rough earlywood and tighter latewood in a satin oil finish.
          float latewood=smoothstep(.05,.49,fibres);
          float capillary=texture2D(map,vMapUv*vec2(4.9,1.73)+vec2(.24,.012)).g;
          diffuseColor.rgb*=mix(.91,1.21,latewood)*(.96+.22*capillary);
          roughnessFactor=clamp(roughnessFactor+.074-.13*latewood,.34,.87);
        `);
      }
      if(m===pale || m===ashlar || m===concrete) {
        const albedo=m===pale?"vec3(.38,.345,.297)":m===ashlar?"vec3(.59,.508,.412)":"vec3(.42,.39,.35)";
        s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
          float mineral=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
          vec3 sediment=sampledDiffuseColor.rgb/max(mineral,.05);
          float pore=smoothstep(.12,.54,mineral);
          diffuseColor.rgb=${albedo}*mix(vec3(1.),sediment,.48)*(.41+.65*pore);
          // Retain the individual cut's tint when replacing the raw scan
          // with the calibrated limestone albedo. Colours also contain
          // the dimmer tones of the bedding under the open joints.
          #ifdef USE_COLOR
            diffuseColor.rgb*=clamp(vColor.rgb,vec3(.56),vec3(1.16));
          #endif
          float baseWet=exp(-max(0.,groundPoint.y)*10.)*(1.-abs(normalize(cross(dFdx(groundPoint),dFdy(groundPoint))).y));
          diffuseColor.rgb*=1.-baseWet*(.14+.10*(1.-pore));`);
        s.fragmentShader=s.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+.12-.25*pore-.1*baseWet,.42,.99);`);
      }
      if(m===ashlar){
        // Coursed stone on the long sports hall elevations. Account for pixel
        // coverage of the 9 mm joint, including the oblique view from the roof.
        s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          vec2 pier=vec2(groundPoint.x+51.1,groundPoint.z-${d.toFixed(3)}+7.);
          vec2 plane=vec2(abs(pier.x)<.001?pier.y+14.:pier.x,groundPoint.y-.06);
          vec2 moduleSize=vec2(1.64286,.857);
          vec2 cell=plane/moduleSize;
          vec2 aa=clamp(fwidth(plane),vec2(.0004),vec2(.23));
          vec2 rim=min(fract(cell),1.-fract(cell))*moduleSize;
          vec2 seam=(1.-smoothstep(vec2(.002),.007+.65*aa,rim))*min(vec2(1.),.011/aa);
          if(pier.x<=23.001&&pier.x>=-.001&&abs(pier.y)<=14.001&&groundPoint.y<8.1){
            float tone=fract(52.982*fract(dot(floor(cell),vec2(.06711,.005837))));
            float ledge=smoothstep(0.,.65,8.1-groundPoint.y);
            diffuseColor.rgb*=(1.-.79*max(seam.x,seam.y))*(.86+.15*tone)*(.49+.51*ledge);
            diffuseColor.rgb*=mix(vec3(.23,.22,.21),vec3(1.),smoothstep(.13,.15,groundPoint.y));
          }
        `);
      }
      if(m===pale){
        s.uniforms.pavingBed={value:bed};
        s.vertexShader="attribute vec2 jointWidth;centroid varying vec2 mortarWidth;\n"+
          s.vertexShader.replace("#include <begin_vertex>","#include <begin_vertex>\nmortarWidth=jointWidth;");
        s.fragmentShader="uniform sampler2D pavingBed;centroid varying vec2 mortarWidth;\n"+s.fragmentShader;
        // Cross-cut the portico's limestone. Rotate the fine normal back
        // into the stone tangent frame so pits and highlights stay paired.
        s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          mat2 stoneRotation=mat2(.79,.613,-.613,.79);
          vec2 fineUv=stoneRotation*vMapUv*6.1;
          float flecks=texture2D(map,fineUv).r;
          vec2 chip=(texture2D(normalMap,fineUv).rg*2.-1.)*stoneRotation;
          float inclusion=1.-smoothstep(.07,.5,flecks);
          float bedLight=texture2D(pavingBed,vMapUv*vec2(.89,1.33)).g;
          float stratum=clamp(bedLight-.557,-.25,.19)*smoothstep(.005,.11,bedLight);
          vec2 jointPixel=max(vec2(.0005),mix(fwidth(cutRun.xy),fwidth(cutRun.zw),step(cutRun.zw,cutRun.xy)));
          vec2 jointDistance=min(cutRun.xy,cutRun.zw);
          vec2 patina=exp(-72.*jointDistance)/(1.+43.*jointPixel);
          float worn=max(patina.x,patina.y);
          float spread=.82+.34*flecks-.14*inclusion-.18*worn+1.13*stratum;
          // Box-filter a narrow band around the cut. Its integrated width
          // stays constant even when the pixel footprint crosses both sides.
          vec2 mortar=clamp(.5+(.5*mortarWidth-jointDistance)/jointPixel,
            vec2(0.),min(vec2(1.),mortarWidth/jointPixel));
          float grout=max(mortar.x,mortar.y);
          // Use the laid edge distances at the actual stone folds. The
          // smooth path is only a selector between the outer and inner
          // edges, so the moisture front follows the slant-cut nosing.
          float bank=paving.x-.28+2.65*smoothstep(1.,14.,paving.z);
          float halfRun=2.43-1.115*smoothstep(1.,8.,paving.z);
          float sideCut=mix(cutRun.x,cutRun.z,step(0.,bank));
          float lawnEdge=smoothstep(3.65,3.82,paving.z)*
            (1.-smoothstep(.1,.29,abs(abs(bank)+sideCut-halfRun)));
          float sidewalk=smoothstep(.002,.26,sideCut);
          float salt=clamp(.45+2.7*stratum+.64*(flecks-.46),0.,1.);
          float dampLine=lawnEdge*(1.-smoothstep(.006,.065+.18*salt,sideCut));
          float staining=dampLine*(.41+.51*salt)+lawnEdge*(1.-sidewalk)*.19;
          float polish=(1.-smoothstep(.25,.98,abs(bank)))*(.56+.44*pore);
          // Mineral pores and grains at grazing angles. Blend their
          // relief out together with the scan at subpixel scale.
          vec3 sedimentTint=mix(vec3(.897,.917,.945),vec3(1.044,1.038,1.019),salt);
          float faceWear=1.-.26*polish;
          diffuseColor.rgb*=max(.34,spread)*sedimentTint*(1.-.81*grout)*
            (1.-staining*vec3(.32,.29,.26))*(1.-.11*worn);
          normal=normalize(normal+tbn*vec3((.38+.45*inclusion)*chip*faceWear,0.));
          roughnessFactor=clamp(roughnessFactor+.16*inclusion+.16*worn+.29*grout-.09-.36*stratum
            -.096*polish-.09*dampLine,.32,.996);
        `);
      }
      if(m===ashlar){
        // A finer mineral bed under the main pattern. Reuse the scanned
        // tangent normal so that shallow pits catch light at low angles.
        s.fragmentShader=s.fragmentShader.replace("#include <normal_fragment_maps>",`
          #include <normal_fragment_maps>
          vec2 detailUV=vMapUv*vec2(5.31,4.44)+vec2(.23,.48);
          float fine=dot(texture2D(map,detailUV).rgb,vec3(.2126,.7152,.0722));
          vec2 dents=texture2D(normalMap,detailUV).rg*2.-1.;
          float cavity=1.-smoothstep(.14,.53,fine);
          normal=normalize(normal+tbn*vec3(dents*(.21+.26*cavity),0.));
          float joint=min(min(cutRun.x,cutRun.z),min(cutRun.y,cutRun.w));
          float dust=exp(-joint*78.);
          // Moisture collects in the pores at the foot of each vertical
          // return. Slight iron tones follow the bedding along the stone.
          float upright=1.-abs(normalize(cross(dFdx(groundPoint),dFdy(groundPoint))).y);
          float waterline=.12+.054*mineral+.048*fine;
          float damp=upright*(1.-smoothstep(waterline-.04,waterline+.13,groundPoint.y));
          float tint=cavity*smoothstep(.11,.65,mineral);
          diffuseColor.rgb*=mix(vec3(1.),vec3(.95,.87,.78),tint);
          diffuseColor.rgb*=1.-.19*damp-.08*upright*exp(-cutRun.w*23.);
          roughnessFactor-=.12*damp;
          diffuseColor.rgb*=mix(.82,1.055,smoothstep(.02,.68,fine))*(1.-dust*.05);
          // The honed face exposes bedding, broken pores and small calcite veins.
          vec2 bedUV=vMapUv*vec2(1.14,5.37)+vec2(.15,.034);
          float bed=texture2D(map,bedUV).g;
          vec2 relief=texture2D(normalMap,bedUV).rg*2.-1.;
          diffuseColor.rgb*=mix(vec3(.848,.842,.826),vec3(1.065,1.077,1.091),smoothstep(.09,.69,bed));
          normal=normalize(normal+tbn*vec3(.18*relief,0.));
          roughnessFactor=clamp(roughnessFactor+.12*cavity-.058*(1.-dust),.45,1.);
        `);
      }
      if(m===exposed) {
        s.fragmentShader=s.fragmentShader.replace("#include <map_fragment>", `#include <map_fragment>
          float mineral=dot(sampledDiffuseColor.rgb,vec3(.2126,.7152,.0722));
          vec2 grainUV=vec2(groundPoint.x+.18*groundPoint.z,groundPoint.y);
          float castJoint=abs(fract((grainUV.y+.05)/1.54+.50)-.5)*1.54;
          vec2 pin=(fract(grainUV/vec2(1.34,.77)+vec2(.28,.15))-.5)*vec2(1.34,.77);
          float hole=1.-smoothstep(.007,.020,length(pin));
          float pour=.013*sin(floor(grainUV.y/1.54)*15.8+2.);
          diffuseColor.rgb=vec3(.59,.57,.50)*(.69+.38*smoothstep(.10,.66,mineral)+pour-.34*hole-.13*(1.-smoothstep(.002,.010,castJoint)));`);
      }
      if(m===lawn){
        groundCover(s,woodland,d,courts.footing);
        prehistoric.shade?.(s);
        s.uniforms.ridgeBodies={value:prehistoric.contacts};
        s.defines.RIDGE_COUNT=prehistoric.contacts.length;
        s.fragmentShader="uniform vec4 ridgeBodies[RIDGE_COUNT];\n"+s.fragmentShader;
      }
      const wetStone=m===pale || m===concrete || m===ashlar;
      const porch=m===pale||m===ashlar||m===timber||m===bronze;
      s.fragmentShader=(wetStone?gardenShader+waterResponse:gardenUniformGLSL)+(porch?porticoLighting:"")+pointDecl+"uniform sampler2D leafLight,gardenSurroundings,parkShadows;\n"+s.fragmentShader.replace("#include <lights_fragment_end>",`#include <lights_fragment_end>
        vec3 p=groundPoint-vec3(0.,0.,${d.toFixed(3)});
        vec2 tilt=gardenRay.xz/max(.15,gardenRay.y);
        vec2 atLeaves=p.xz+tilt*max(0.,6.8-p.y);
        vec2 gust=movingShade(atLeaves);
        atLeaves-=gust;
        float crown=texture2D(leafLight,vec2(.067*atLeaves.x+.031*atLeaves.y+.39,.082*atLeaves.y-.021*atLeaves.x+.17)).r;
        float shadeWeight=mix(.40,.90,smoothstep(-1.3,5.9,-p.x+.22*p.z))*(1.-smoothstep(5.3,8.1,p.y));
        float leafShade=mix(1.,mix(.27,1.14,crown),shadeWeight*gardenSunPower);
        ${m===lawn?`
          float roots=length(max(abs(vec2(abs(p.x)-4.23,p.z-4.38))-vec2(1.12,.58),vec2(0.)));
          float west=length(max(abs(p.xz-vec2(-10.12,8.76))-vec2(1.14,5.58),vec2(0.)));
          float east=abs(p.x-5.25-.435*p.z-.35*sin(p.z*1.16));
          float margin=min(min(roots,west),max(east-.56,.0)+max(0.,4.55-p.z));
          float groundAO=mix(.33,1.,smoothstep(0.,.75,margin));
          vec2 eastTree=vec2(11.05,8.85),westTree=vec2(-11.42,9.36);
          float trunk=min(distance(p.xz,eastTree),distance(p.xz,westTree));
          float canopyRadius=min(distance(atLeaves,eastTree),distance(atLeaves,westTree));
          groundAO*=.21+.79*smoothstep(.21,1.87,trunk);
          ${ridgeShade}
          leafShade*=1.-(1.-smoothstep(2.57,4.54,canopyRadius))*(1.-crown*.56)*.62*gardenSunPower;
          // StandardMaterial has already integrated diffuse colour at this point.
          reflectedLight.indirectDiffuse*=mix(.54,1.,groundAO);
          reflectedLight.directDiffuse*=mix(.73,1.,groundAO);
        `:""}
        ${m===lawn||m===pale||m===concrete||m===timber?`
          if(${m===lawn?"true":"p.y<.05"}){
            vec2 shadePos=p.xz+vec2(0.,19.);
            float fade=1.-smoothstep(55.,64.,max(abs(shadePos.x),abs(shadePos.y)));
            vec3 mask=texture2D(parkShadows,.5+shadePos/128.).rgb*fade;
            float shade=mask.g*(1.-.21*crown)*gardenSunPower;
            float penumbra=mask.g*(.96-.27*crown)*${renderer?.isWebGLRenderer?".16":"1."};
            reflectedLight.indirectDiffuse*=1.-.14*penumbra;
            reflectedLight.directDiffuse*=1.-.65*mask.r;
            leafShade=mix(leafShade,1.,.51*smoothstep(0.,5.,max(-p.z,abs(p.x)-14.)))*(1.-shade);
            reflectedLight.indirectDiffuse*=max(.18,(1.-.84*mask.r)*(1.-.25*penumbra));
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*gardenNight*
              (vec3(.073,.115,.17)+vec3(1.,.61,.31)*mask.b*1.31)*(1.-.34*mask.r);
          }
        `:""}
        vec2 shadowUV=p.xz+tilt*max(0.,4.72-p.y);
        float barEdge=.34*shadowUV.x+.64;
        float roof=(1.-smoothstep(barEdge+.10,barEdge+.75,shadowUV.y))*smoothstep(barEdge-5.73,barEdge-5.11,shadowUV.y)
          *smoothstep(-${w.toFixed(3)}-8.52,-${w.toFixed(3)}-8.10,shadowUV.x)*(1.-smoothstep(${w.toFixed(3)}+2.10,${w.toFixed(3)}+2.55,shadowUV.x));
        vec2 canopyHit=p.xz+tilt*max(0.,3.78-p.y);
        float porch=smoothstep(-.40,.01,canopyHit.y)*(1.-smoothstep(5.21,5.68,abs(canopyHit.x)))*(1.-smoothstep(3.34,3.83,canopyHit.y))*step(p.y,3.75);
        roof=max(roof,porch);
        float floorMask=1.-smoothstep(.07,.53,p.y);
        vec2 leftFoot=max(abs(p.xz-vec2(-${w.toFixed(3)}-5.06,(-${w.toFixed(3)}-5.06)*.34-1.76))-vec2(.68,1.91),vec2(0.));
        vec2 rightFoot=max(abs(p.xz-vec2(${w.toFixed(3)}+.97,(${w.toFixed(3)}+.97)*.34-1.76))-vec2(.87,1.91),vec2(0.));
        float contact=mix(.56,1.,smoothstep(0.,.57,min(length(leftFoot),length(rightFoot))));
        float soffitShadow=smoothstep(-.21,.01,p.z)*(1.-smoothstep(5.38,5.87,abs(p.x)))*(1.-smoothstep(2.68,3.94,p.z))*step(p.y,3.7);
        reflectedLight.directDiffuse*=${renderer?.isWebGLRenderer?"mix(1.,leafShade,.12)":"leafShade*(1.-roof*.81*floorMask)*(1.-.59*soffitShadow)"};
        reflectedLight.indirectDiffuse*=1.-.30*soffitShadow;
        ${m===timber ? `
          vec3 grainNormal=inverseTransformDirection(normal,viewMatrix);
          float screen=step(4.91,p.y),outer=abs(grainNormal.z);
          float linearGlow=exp(-2.2*abs(p.y-5.05));
          float top=7.46+1.36*(p.x+${(w+8.25).toFixed(3)})/${(2*w+10.30).toFixed(3)};
          float eave=exp(-3.1*max(0.,top-p.y));
          float wash=mix(.65+exp(-max(0.,3.68-p.y)*1.88),.39+linearGlow*2.3+eave,screen);
          if(abs(p.x)<5.59 && p.z>.0 && p.z<3.64 && p.y<3.71){
            // The unlit returns see only the light scattered through the
            // slats. The underside catches the broad return from the floor.
            float face=smoothstep(.35,.94,outer);
            float recess=smoothstep(.32,.536,p.z);
            float secondary=.18+.28*recess+.37*face;
            float topReturn=.31+.15*recess+.24*recess*face;
            wash*=mix(secondary,topReturn,smoothstep(3.46,3.62,p.y));
          }
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.78,.53)*wash*(.055+1.46*gardenNight)*(.54+.46*outer);
          reflectedLight.directDiffuse*=.73+.27*outer;
        `:""}
        ${dressed.has(m)?`
          vec3 exteriorN=inverseTransformDirection(normal,viewMatrix);
          float toFloor=.5-.5*exteriorN.y;
          float porchLight=exp(-.66*max(0.,3.68-p.z))*soffitShadow;
          float daylightFill=(.038+.088*porchLight)*gardenSunPower;
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*daylightFill*
            mix(vec3(.62,.77,1.),vec3(1.,.84,.63),toFloor);
          #ifdef USE_AOMAP
            // Blender resolves sky and paving separately on each side of the
            // blade. Modulate these form factors with the live sun and weather.
            vec2 aperture=1.-texture2D(aoMap,vAoMapUv).gb;
            ${m===pale?`
              // The last charted paving course ends at z=4.578. Match
              // its sky fill before tapering into the open garden light.
              float openCourt=(1.-smoothstep(4.53,7.45,p.z))*(1.-smoothstep(1.68,2.58,abs(p.x+.25)));
              aperture.x=mix(aperture.x,.55*openCourt,
                smoothstep(3.58,4.51,p.z)*smoothstep(.88,.99,faceNormal.y));
            `:""}
            vec3 skyFill=mix(vec3(.57,.73,.98),vec3(.88,.92,1.),gardenWeather.x)*gardenAmbient;
            vec3 bounceTint=mix(vec3(1.),gardenSun,.52)*vec3(1.,.89,.74);
            vec3 reflectedSun=bounceTint*gardenSunPower*(.49+.83*max(0.,gardenRay.y));
            vec3 returnLight=aperture.x*.71*skyFill+aperture.y*(.31*skyFill+reflectedSun);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*returnLight*(1.-gardenNight);
          #endif
        `:""}
        ${m===timber||m===bronze||m===fascia?`
          // Grazing reflections of the open court on oiled wood and the
          // anodised returns, including the softer vertical grain highlight.
          vec3 look=normalize(cameraPosition-groundPoint);
          vec3 reflectedView=reflect(-look,exteriorN);
          float court=smoothstep(-.26,.27,reflectedView.z)*smoothstep(0.,.36,p.z)*(1.-smoothstep(3.62,3.81,p.z))
            *(1.-smoothstep(5.54,5.66,abs(p.x)))*(1.-smoothstep(3.83,3.96,p.y));
          float graze=pow(1.-clamp(dot(look,exteriorN),0.,1.),4.);
          vec3 outside=mix(vec3(.45,.36,.27),vec3(.64,.8,1.),smoothstep(-.35,.46,reflectedView.y));
          reflectedLight.indirectSpecular+=court*outside*gardenAmbient*(1.-gardenNight)*
            (.027+.24*graze)*(1.-.78*roughnessFactor);
          ${m===timber?`
            // Sky and ground are visible from the exposed tip of each
            // fin. Inside the gap, adjacent blades progressively replace
            // that illumination with a softer amber return.
            if(p.y>5.03){
              float reach=smoothstep(.045,.28,p.z-.34*p.x-.64);
              float toe=exp(-max(0.,p.y-5.11)*10.);
              float under=exp(-max(0.,top-.084-p.y)*6.);
              float opening=.22+.78*max(reach,.86*outer);
              float visibility=opening*(1.-.62*under-.54*toe);
              vec3 reflectedOak=vec3(.25,.119,.041)*gardenAmbient;
              reflectedLight.indirectDiffuse=mix(diffuseColor.rgb*reflectedOak,
                reflectedLight.indirectDiffuse,visibility);
              float polish=pow(max(0.,1.-abs(reflectedView.y)),3.)*(1.-roughnessFactor);
              reflectedLight.indirectSpecular+=outside*gardenAmbient*visibility*
                (.016+.14*graze+.041*polish)*(.53+.47*latewood);
              reflectedLight.directDiffuse*=1.-.25*under-.14*toe;
            }
          `:""}
        `:""}
        ${m===ashlar?`
          // The stone piers lose skylight beneath the soffit. A broad
          // return from the warm court reaches the lower inside reveals.
          if(abs(p.x)<7.6 && p.z>-.02 && p.z<3.32 && p.y<4.73){
            float clearance=abs(p.x)<5.58?3.60:4.72;
            float gap=max(.0,clearance-p.y);
            float overhang=1.-.29*exp(-gap*2.6)-.34*exp(-gap*15.);
            float jambShade=smoothstep(.24,3.36,p.z);
            float sideFacing=max(0.,-sign(p.x)*exteriorN.x);
            float lowBounce=exp(-max(.0,p.y)*1.28)*sideFacing;
            reflectedLight.indirectDiffuse*=overhang*(.84+.16*jambShade);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.83,.64)*
              gardenSunPower*lowBounce*(.09+.34*jambShade);
          }
          // The limestone at the head of the pool faces the sky reflected
          // in the water. Trace the incoming sun via the level surface and
          // clip the moving caustic to the actual opening inside the rim.
          if(p.z>3.24 && p.z<3.31 && p.y<1.01 && p.x<-5.47 && p.x>-13.1){
            vec2 centre=vec2(${poolX},${poolZ});
            vec2 aperture=vec2(${(poolW-.13)/2},${(poolD-.13)/2});
            float height=max(.0,p.y-.047);
            vec2 rayFoot=p.xz-centre+height*tilt;
            vec2 gap=aperture-abs(rayFoot);
            float transfer=smoothstep(-.1,.15,min(gap.x,gap.y))*
              smoothstep(.05,.34,gardenRay.y)*smoothstep(.01,.21,gardenRay.z);
            float wetEdge=1.-smoothstep(.04,.34,abs(p.x-centre.x)-aperture.x);
            float tone=parkWind.w;
            vec2 incident=vec2(p.x-centre.x,height);
            vec2 wave=incident*vec2(11.,17.)+.53*sin(8.*incident.yx+vec2(1.3,-1.72)*tone);
            float crest=sin(wave.x+1.54*sin(wave.y+.85*tone))+
                        cos(wave.y+1.27*sin(wave.x-.95*tone));
            float ripple=exp(-5.5*abs(crest))*(.46+.42*sin(7.*p.x+1.47*tone));
            float face=max(0.,inverseTransformDirection(normal,viewMatrix).z);
            float lamp=1./(1.+.94*incident.x*incident.x+2.7*height*height);
            vec3 lightPool=gardenSun*gardenSunPower*transfer*(.071+.56*ripple)
              +vec3(.092,.152,.174)*gardenAmbient*wetEdge*exp(-2.3*height)
              +vec3(1.,.69,.39)*gardenNight*lamp*(.41+.92*ripple);
            reflectedLight.indirectDiffuse+=diffuseColor.rgb*face*lightPool*smoothstep(.0,.11,height);
            reflectedLight.indirectDiffuse*=1.-.16*exp(-max(0.,.944-p.y)*34.);
          }
          float spill=exp(-2.4*abs(p.y-3.56))*step(-26.,p.x);
          reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.72,.43)*spill*(.14+gardenNight);
        `:""}
        reflectedLight.indirectDiffuse*=mix(.93,1.0,leafShade)*mix(1.,contact*(1.-.08*roof*gardenSunPower),floorMask);
        // Light from the occupied lobby spills through the south opening at night.
        float lampZ=1.8+4.8*clamp(floor((p.z-1.8)/4.8+.5),0.,4.);
        lampZ-=abs(lampZ-16.2)<.01?.36:0.;
        float lampX=.28-2.65*smoothstep(1.,14.,lampZ)-.5*(4.86-2.23*smoothstep(1.,8.,lampZ))-.12;
        vec2 lampDelta=p.xz-vec2(lampX+.18,lampZ);
        float guide=exp(-2.4*dot(lampDelta,lampDelta))*(1.-smoothstep(.11,.52,p.y));
        float pierWash=0.;
        for(int i=0;i<2;i++){
          float px=i==0?- ${w.toFixed(3)}-5.06:${w.toFixed(3)}+.97;
          float pz=.34*px-1.76+1.91;
          float cone=.17+.23*clamp(p.y,0.,4.8);
          float radial=(p.x-px)/cone;
          pierWash+=exp(-radial*radial)*exp(-3.*abs(p.z-pz)-.32*max(0.,p.y));
        }
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.57,.29)*(guide*.85+pierWash*1.12)*gardenNight;
        vec2 toLamp=vec2(abs(p.x)-4.897,p.z-3.414);
        float beamHeight=max(.0,p.y);
        vec2 aim=toLamp-vec2(.17,-.08)*beamHeight;
        vec2 beamSpread=aim/(vec2(.132,.141)+vec2(.212,.29)*beamHeight);
        float uplight=exp(-.82*dot(beamSpread,beamSpread))/(1.+.47*beamHeight*beamHeight);
        uplight+=.18*exp(-length(toLamp)*2.55-.63*beamHeight);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.63,.36)*uplight*gardenNight*2.38;
        ${porch?`
          if(abs(p.x)<5.58 && p.z>.0 && p.z<7.71 && p.y<3.71){
            float ax=abs(p.x);
            float slot=slotLine(p);
            float jamb=exp(-max(.0,5.02-ax)*4.3)*(1.-smoothstep(3.22,3.54,p.z));
            float rail=exp(-max(0.,p.z-.25)*4.2);
            float reveal=smoothstep(3.18,3.60,p.y);
            float soffit=step(3.50,p.y)*max(0.,-exteriorN.y);
            float rebate=(1.-smoothstep(.035,.245,slot))*soffit;
            float lengthwise=smoothstep(.21,.43,p.z)*(1.-smoothstep(3.26,3.52,p.z));
            // Contact where the deep battens shade the ceiling and the
            // louvres terminate against the sill. No new shadow pass.
            float rib=(1.-smoothstep(.58,.83,abs(ax-4.27)))*(1.-smoothstep(.09,.47,abs(p.z-.434)));
            float toe=exp(-max(.0,p.y-.065)*6.2);
            float occlusion=(1.-.27*rail-.24*reveal)*(1.-.27*jamb*soffit)*
              (1.-.36*rebate*lengthwise)*(1.-.47*rib*max(toe,reveal));
            reflectedLight.indirectDiffuse*=occlusion;
            float pool=canopySpots(p,exteriorN);
            float line=lengthwise*exp(-slot*4.4);
            float low=1.-smoothstep(.0,.21,p.y);
            float down=max(0.,exteriorN.y);
            float grazing=pow(max(.0,1.-clamp(dot(normalize(cameraPosition-groundPoint),exteriorN),0.,1.)),3.);
            vec3 lamp=vec3(1.,.683,.405)*(.038+gardenNight);
            // The canopy lights illuminate the paving and the piers from
            // above. Reflections on refinished oak follow the grain.
            float bounce=.16*low*down*line+.27*line*(1.-soffit)+.16*soffit*lengthwise;
            reflectedLight.directDiffuse+=lamp*diffuseColor.rgb*(pool*6.2+bounce)*occlusion;
            reflectedLight.indirectSpecular+=lamp*(.027+.12*grazing)*line*
              (1.-.78*roughnessFactor)*occlusion;
            ${m===pale?`
              // A broad reflection of the nearest recessed fixture breaks
              // up on the coarse grain and fades behind its cutoff.
              vec3 bounced=reflect(normalize(groundPoint-cameraPosition),exteriorN);
              vec2 ceiling=p.xz+bounced.xz*((3.604-p.y)/max(.25,bounced.y));
              vec2 along=abs(vec2(${downlights.join(",")})-abs(ceiling.x));
              vec2 across=abs(vec2(${rows.join(",")})-ceiling.y);
              vec2 delta=vec2(min(along.x,along.y),min(across.x,across.y));
              float shine=1.-roughnessFactor;
              float footprintLight=exp(-dot(delta,delta)/(.11+3.2*roughnessFactor*roughnessFactor));
              float cutoff=smoothstep(.34,.87,bounced.y);
              float reach=(1.-smoothstep(4.8,7.68,p.z))*(1.-smoothstep(4.47,5.55,ax));
              reflectedLight.indirectSpecular+=lamp*down*occlusion*(1.-film)*shine*shine*reach*
                (.041+.73*footprintLight*cutoff);
            `:""}
          }
        `:""}
        float apron=exp(-.13*abs(p.x)*abs(p.x)-.30*abs(p.z-.32));
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.57,.27)*apron*gardenNight*.92;

      `);
      if(wetStone){
        s.uniforms.parkMoisture=moisture;
        const mirror=m===pale && pavement;
        if(mirror){
          Object.assign(s.uniforms,pavement);
          s.fragmentShader="uniform mat4 rainProjection;uniform float rainWeight;uniform sampler2D rainImage;\n"+s.fragmentShader;
        }
        s.fragmentShader="uniform float parkMoisture;\n"+s.fragmentShader;
        s.fragmentShader=s.fragmentShader.replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
          vec3 faceNormal=normalize(cross(dFdx(groundPoint),dFdy(groundPoint)));
          vec3 paving=groundPoint-vec3(0.,0.,${d.toFixed(3)});
          float exposedStone=smoothstep(.68,.97,faceNormal.y)*
            min(1.,smoothstep(3.42,4.28,paving.z)+smoothstep(5.4,6.2,abs(paving.x)))*
            max(max(smoothstep(-.25,.85,paving.z-.34*paving.x),smoothstep(12.,15.,abs(paving.x))),smoothstep(48.,51.,-paving.z));
          // The greenhouse is roofed. The outdoor paving of the same
          // material continues right through its open threshold.
          vec2 house=abs(paving.xz-vec2(-36.5,-36.));
          float outside=max(smoothstep(10.4,11.,house.x),smoothstep(7.9,8.5,house.y));
          float film=parkMoisture*exposedStone*outside;
          roughnessFactor=mix(roughnessFactor,.22,film);
        `);
        s.fragmentShader=s.fragmentShader.replace("#include <opaque_fragment>",`
          vec3 wn=inverseTransformDirection(normal,viewMatrix);
          // Low spots follow the limestone bedding, broken by fine pits
          // and draining towards the saw cuts. The remaining film is thin.
          float basin=.31*sin(p.x*2.1+p.z*.77)+.19*cos(3.6*p.z-p.x)+.11*sin(9.3*p.x-1.45*p.z);
          ${m===pale?"basin+=1.45*stratum+.39*(flecks-.49)-.33*grout-.12*worn;":""}
          float pools=smoothstep(.75-parkMoisture,.94-parkMoisture,basin);
          float wet=film*(.52+.48*pools);
          float footprint=length(fwidth(groundPoint.xz));
          if(wet>.01){
            vec3 impacts=rainWave(p.xz,footprint)*(.34+.66*pools);
            wn=normalize(mix(wn,vec3(0.,1.,0.),wet*(.25+.60*pools))+
              vec3(impacts.x,0.,impacts.y)*.079);
            vec3 eye=normalize(cameraPosition-groundPoint),r=reflect(-eye,wn);
            vec2 l=mat2(-.407,-.913,.913,-.407)*r.xz;
            vec2 uv=vec2(fract(atan(l.y,-l.x)/6.283185),asin(clamp(r.y,-1.,1.))/3.141593+.5);uv=crownRay(uv);
            vec3 reflected=gardenRadiance(texture2D(gardenSurroundings,uv,2.).rgb,r,uv);
            float dz=r.z-.34*r.x;
            if(dz<-.001){
              float t=(.64+.34*p.x-p.z)/dz;vec3 hit=p+r*t;
              if(t>0. && hit.y>4.72 && hit.y<8.6 && hit.x>-${w.toFixed(3)}-8.25 && hit.x<${w.toFixed(3)}+2.05)reflected*=.19;
            }
            ${mirror?`
            // Reproject the level lobby image through the local wave
            // slope. Favour the filtered sky outside the camera aperture.
            if(rainWeight>.5 && abs(p.y)<.01 && p.z>3.42 && p.z<27. && abs(p.x)<5.){
              vec4 pixel=rainProjection*vec4(groundPoint,1.);
              vec2 sampleAt=pixel.xy/max(.01,pixel.w);
              vec3 shift=r-reflect(-eye,vec3(0.,1.,0.));
              vec4 bend=rainProjection*vec4(shift,0.);
              sampleAt+=clamp((bend.xy-sampleAt*bend.w)*.47,vec2(-.027),vec2(.027));
              vec2 edge=min(sampleAt,1.-sampleAt);
              float aperture=smoothstep(.005,.076,min(edge.x,edge.y))*smoothstep(.1,.54,-r.z);
              vec3 mirrorRGB=textureLod(rainImage,sampleAt,3.5-2.35*pools).rgb;
              reflected=mix(reflected,mirrorRGB,aperture);
            }`:""}
            float fresnel=.055+.92*pow(1.-clamp(dot(eye,wn),0.,1.),3.65);
            outgoingLight=mix(outgoingLight*(1.-wet*.48),reflected,wet*fresnel);
            outgoingLight+=impacts.z*wet*gardenAmbient*vec3(.17,.20,.225);
          }
          #include <opaque_fragment>`);
      }
    };
    m.customProgramCacheKey=()=>"garden-daylight-"+d+"-"+m.uuid;
  }
  [pale,ashlar,concrete,exposed,timber,dark,bronze,fascia,lawn].forEach(shade);
  // Two low banks slope away from the path. They meet the stone below its edge
  // and carry the same scanned turf through the tree shade into the clearing.
  const turf=lawnGeometry(T);
  const grass=new T.Mesh(turf,lawn);
  root.add(grass);
  const floors=[grass];

  // The walk follows the lawn before broadening under the lifted gallery.
  const pathCenter=z=>.28-2.65*T.MathUtils.smoothstep(z,1,14);
  const pathWidth=z=>4.86-2.23*T.MathUtils.smoothstep(z,1,8);
  const bollardFootprints=[];
  const lampLens=material({color:0xe0c8a5,emissive:0xffc385,emissiveIntensity:0});
  for(let i=0;i<5;i++){
    const z=1.8+4.8*i-(i===3?.36:0),x=pathCenter(z)-pathWidth(z)*.5-.12;
    bollardFootprints.push({x,z,width:.095,depth:.125});
    // Recessed brass louvers shield the lens at eye level. Keep the
    // foundation below the lowest turf, including along the sloping entry.
    block(concrete,x,-.092,z,.153,.198,.186,.74);
    block(bronze,x,.009,z,.119,.018,.148);
    block(bronze,x,.175,z,.095,.322,.125);
    block(dark,x,.34,z,.087,.011,.117);
    block(bronze,x,.35,z,.112,.013,.141,1.22);
    block(lampLens,x+.048,.239,z,.003,.071,.092);
    for(let k=0;k<4;k++)block(bronze,x+.053,.207+k*.023,z,.015,.006,.099);
  }
  const bedding=material({color:0x9b9182,map:limestone,normalMap:limeNormal,
    normalScale:new T.Vector2(.55,.55),roughness:.91});
  layFeedingGround(batch(bedding),bedding,moisture);
  const underpin=pathFoundation(batch(bedding),pathCenter,pathWidth);
  // A continuous bed closes the reveals between the entrance apron and soil.
  for(const side of [-1,1])block(bedding,side*3.48,-.119,1.83,3.04,.148,3.634);
  function flagstone(z0,z1,u0,u1,tone,wing=0) {
    const data=batch(pale),first=data.p.length/3;
    // Independent quarry cuts from the same bed, laid with aligned grain.
    const stoneU=2.3*Math.sin(z0*12.7+u0*4.3),stoneV=3.1*Math.cos(z0*7.2+u0*5.4);
    const scale=(1+.064*stoneU)/1.88,warm=.0075*stoneV;
    // Two neighbouring blocks share a course but come from different
    // depths of the quarry. No change to the surveyed bake coordinates.
    tone*=.987+.031*stoneU+.010*stoneV;
    const endZ=wing?Math.min(3.66,z1):z1;
    for(const [z,u] of [[z0,u0],[endZ,u0],[endZ,u1],[z0,u1]]) {
      // Slice the side aprons on the exact chord of the laid stone.
      // A rectangular sheet underneath left a tapered gap on one side
      // and intersected the paving on the other.
      const v=(z-z0)/(z1-z0);
      const centre=pathCenter(z0)+(pathCenter(z1)-pathCenter(z0))*v;
      const width=pathWidth(z0)+(pathWidth(z1)-pathWidth(z0))*v;
      const x0=wing<0?-5.02:centre+(wing>0?.5:u0-.5)*width;
      const x1=wing>0?5.02:centre+(wing<0?-.5:u1-.5)*width;
      const x=u===u0?x0:x1;
      data.p.push(x,-.001,z);data.n.push(0,1,0);data.uv.push(x*scale+stoneU,z*scale+stoneV);
      joint(data,x-x0,z-z0,x1-x,endZ-z,.004,.004);
      data.color.push(tone+warm,tone,tone-warm);
    }
    data.idx.push(first,first+1,first+2,first,first+2,first+3);
    // A 45 mm dressed edge makes the raised walk meet the lawn and pond.
    // Preserve the actual curved plan as the path opens at the threshold.
    for(const [a,b] of [[0,1],[1,2],[2,3],[3,0]]){
      const start=(first+a)*3,end=(first+b)*3;
      const ax=data.p[start],az=data.p[start+2],bx=data.p[end],bz=data.p[end+2];
      const ox=az-bz,oz=bx-ax,length=Math.hypot(ox,oz),side=data.p.length/3;
      for(const [x,y,z,u] of [[ax,-.001,az,0],[bx,-.001,bz,length],[bx,-.049,bz,length],[ax,-.049,az,0]]){
        data.p.push(x,y,z);data.n.push(ox/length,0,oz/length);
        // Unfold the riser around the actual oblique edge. This keeps
        // both mineral grain and mortar continuous around the nosing.
        const turn=(-.001-y)/length;
        data.uv.push(stoneU+(x+ox*turn)*scale,stoneV+(z+oz*turn)*scale);
        data.color.push((tone+warm)*.92,tone*.92,(tone-warm)*.92);
        joint(data,u,y+.049,length-u,-.001-y,.004,0);
      }
      data.idx.push(side,side+2,side+1,side,side+3,side+2);
    }
  }
  for(let z=.008,row=0;z<32;row++){
    const depth=[1.34,1.76,1.47,1.56][row%4],split=[.62,.38,.74,.47][row%4];
    const left=.97+.035*rand(),right=.97+.035*rand();
    if(z<27){
      const edge=Math.min(27,z+depth);
      underpin(z,edge);
      flagstone(z,edge,0,split,left);
      flagstone(z,edge,split,1,right);
      if(z<3.66){
        flagstone(z,edge,0,1,left,-1);
        flagstone(z,edge,0,1,right,1);
      }
    }
    z+=depth;
  }
  const bar=pavilionProfile(w),barriers=bollardFootprints;
  function barrier(x,z,width,depth,height=0){barriers.push({x,z,width,depth,height});}
  for(const [x,width] of [[-w-5.06,1.36],[w+.97,1.74]]) {
    const z=bar.face(x)-2.40,h=bar.base(x)+.15;
    block(dark,x,h/2,z,width-.045,h,3.78);
    for(let k=0;k<6;k++)block(ashlar,x,(k+.5)*h/6,z,width,h/6-.011,3.82,.93+.12*rand());
    barrier(x,z,width+.02,3.845,h);
    block(concrete,x,.045,z,width+.02,.09,3.845,.85);
  }
  // Tapered timber screens flank the clear upper gallery. Each blade has a
  // deep return, set clear of the pressure caps to cast a real reveal at an angle.
  const bay=(bar.right-bar.left)/13;
  for(const {x,z,head} of bar.blades()){
    const top=head-.025;
    block(timber,x,(top+5.04)/2,z,.086,top-5.04,.244,.84+rand()*.23,true);
  }
  for(let i=0;i<13;i++){
    const x=bar.left+bay*(i+.5);
    block(bronze,x,(bar.top(x)+5.04)/2,bar.face(x)-.04,.037,bar.top(x)-5.04,.093);
  }
  // A continuous waterproof canopy with an oak underside leads through
  // the open garden porch. The ceiling joints meet the lobby's paired ribs.
  block(fascia,0,3.835,1.792,11.24,.206,3.64);
  block(bronze,0,3.914,3.625,11.26,.027,.043);
  block(bronze,0,3.702,3.559,11.17,.059,.101);
  // Folded edge and recessed drip. Keep the metal nose clear of the timber.
  block(fascia,0,3.681,3.607,11.22,.068,.018);
  block(bronze,0,3.651,3.586,11.21,.011,.028,1.32);
  block(dark,0,3.702,1.776,11.15,.061,3.49);
  for(let i=0;i<20;i++){
    block(timber,0,3.652,.294+i*.164,11.11,.068,.157,.90+rand()*.18);
  }
  for(const center of slots){
    for(const offset of [-.112,.112])
      block(timber,center+offset,3.574,1.866,.159,.119,3.30,.95,true);
    block(bronze,center,3.607,1.864,.061,.036,3.25);
    block(lampLens,center,3.586,1.86,.029,.019,3.19);
    for(const z of [.246,3.484])block(bronze,center,3.574,z,.405,.127,.055,1.08);
  }
  for(const x of [...downlights.map(x=>-x).reverse(),...downlights]){
    for(const z of rows){
      block(bronze,x,3.617,z,.124,.017,.124,1.58);
      block(fascia,x,3.608,z,.093,.005,.093,.53);
      block(lampLens,x,3.604,z,.062,.004,.062);
    }
  }
  for(const side of [-1,1]){
    block(bronze,side*5.04,3.566,1.79,.082,.142,3.5);
    block(bronze,side*4.958,3.476,3.31,.153,.046,.31);
    // Flush asymmetric wall washer. The lens, louvres and trim all land
    // on the flagstone, clear of the shadow gap at the base of the pier.
    const lampX=side*4.897;
    block(bronze,lampX,-.004,3.414,.161,.01,.207,1.46);
    block(fascia,lampX,.001,3.414,.136,.003,.182,.57);
    block(lampLens,lampX,.003,3.414,.109,.002,.157);
    for(let i=-2;i<=2;i++)block(bronze,lampX,.005,3.414+.027*i,.117,.003,.004);
    for(const sx of [-1,1])for(const sz of [-1,1])
      block(bronze,lampX+.072*sx,.001,3.414+.095*sz,.006,.003,.006,2.26);
  }
  // Paired slab walls frame the recess. The porch and threshold are level.
  for(const side of [-1,1]){
    const x=side*5.29;
    // Recess the core behind both faces of the stone and its open joints.
    block(concrete,x,1.85,1.68,.526,3.54,3.19,.64);
    // Set the foot back to leave a shadow gap above a bronze plinth.
    block(bronze,x,.036,1.68,.528,.088,3.192);
    block(bronze,x,.065,1.68,.535,.014,3.202,1.34);
    for(let i=0;i<5;i++)for(let j=0;j<2;j++){
      const toe=i===0?.077:0;
      block(ashlar,x,.36+i*.72+toe/2,.881+j*1.61,.54,.714-toe,1.604,.94+.095*rand());
    }
    barrier(x,1.68,.54,3.22,3.62);
    // Separate shoes anchor each oak blade to the two supporting channels.
    block(bronze,side*4.271,.023,.434,1.243,.056,.15);
    block(bronze,side*4.271,3.596,.434,1.243,.041,.19);
    for(let i=0;i<9;i++){
      const rib=side*(3.695+.144*i);
      block(bronze,rib,.082,.434,.061,.066,.204,1.39);
      block(bronze,rib,3.565,.434,.06,.045,.201,1.19);
      block(timber,rib,1.841,.434,.054,3.493,.196,.9+rand()*.21,true);
    }
    barrier(side*4.28,.434,1.26,.196);
    block(bronze,side*3.57,-.065,3.68,2.90,.113,.04);
    block(lampLens,side*3.57,-.022,3.705,2.88,.011,.01);
  }
  mountMuseumName(T,root,materials,textures,daylight,5.29,.881+1.61+1.604/2);
  // A warmer return folds around the side gallery, beyond the limestone pier.
  for(let k=0;k<17;k++)block(timber,7.48+k*.188,1.837,-.555,.064,3.545,.15,.80+rand()*.27,true);
  block(ashlar,9.05,.157,-.237,3.47,.32,.82);
  // Low mineral garden walls finish the lawn and leave the shadow line beneath the upper volume visible.
  // Return the same courses as the portico across the garden wall. A
  // recessed continuous backing closes the sightline through the joints.
  const endWall=-w-4.45;
  block(dark,endWall,.478,3.12,8.178,.97,.306);
  block(dark,endWall-3.96,.475,.78,.236,.972,4.36);
  block(bronze,endWall,.053,3.12,8.19,.026,.327);
  for(let course=0;course<2;course++){
    const y=.291+course*.44;
    let left=endWall-4.10;
    for(let i=0;i<(course?6:5);i++){
      const width=course&&(i===0||i===5)?.82:1.64;
      block(ashlar,left+width*.5,y,3.12,width-.007,.434,.34,
        .968+.057*Math.sin(2.75*i+course*1.77));
      left+=width;
    }
    for(let i=0;i<3;i++)block(ashlar,endWall-3.96,y,2.22-1.46*i,.27,.434,1.452,
      .986+.041*Math.sin(i*2.5+course));
  }
  // Projecting caps and a recessed drip below them cast separate shadows.
  block(bronze,endWall,.955,3.12,8.19,.02,.33);
  for(let i=0;i<5;i++)block(concrete,endWall+(i-2)*1.644,.986,3.12,1.638,.038,.372);
  for(let i=0;i<3;i++)block(concrete,endWall-3.96,.986,2.202-i*1.46,.292,.038,1.454);
  barrier(-w-4.45,3.12,8.22,.36,1);
  barrier(-w-8.41,.90,.27,4.60,1);
  barrier(w+2.47,-2.61,4.80,3.90);
  barrier(bar.right-1.40,bar.face(bar.right-1.40)-4.19,2.64,2.88);
  const facade=buildFacade(T,root,{width:w,depth:d,panorama:surroundings,timberTexture:grain,stone:limestone,materials,daylight});
  const entrance=gardenDoors(T,root,materials,facade.getObjectByName("museum-reflective-glazing").material,daylight);
  barrier(poolX,poolZ,poolW+.12,poolD+.12);
  // Capped basin with a continuous dark overflow slot inside the coping.
  block(dark,poolX,-.105,poolZ,poolW,.28,poolD);
  for(const side of [-1,1]){
    const x=poolX+side*poolW/2,z=poolZ+side*poolD/2;
    block(dark,x,-.058,poolZ,.119,.249,poolD+.112);
    block(dark,poolX,-.058,z,poolW-.118,.249,.119);
    block(bronze,x-side*.059,.065,poolZ,.009,.027,poolD-.118);
    block(bronze,poolX,.065,z-side*.059,poolW-.118,.027,.009);
    for(const along of [true,false]){
      const n=along?9:3,span=(along?poolD+.124:poolW-.124)/n;
      for(let i=0;i<n;i++){
        const t=(i+.5-n*.5)*span;
        block(concrete,along?x+side*.011:poolX+t,.076,along?poolZ+t:z+side*.011,
          along?.103:span-.006,.028,along?span-.006:.103,.94+.07*Math.cos(i*17.2));
      }
    }
  }
  const waterMat=waterMaterial(T,surroundings,d,w,daylight);
  materials.push(waterMat);
  const water=new T.Mesh(new T.PlaneGeometry(poolW-.13,poolD-.13),waterMat);
  water.name="garden-reflecting-pool";water.rotation.x=-Math.PI/2;water.position.set(poolX,.047,poolZ);root.add(water);
  yield;
  yield* parkTreeStages(T,root,materials,daylight,parkShadows,barrier);
  const birds=parkBirds(T,root,materials,daylight);
  const trees=[{x:11.05,z:8.85,height:8,radius:4},{x:-11.42,z:9.36,height:8,radius:4},{x:-10.15,z:15.64,height:5.8,radius:2.6}];
  const lamps=[];
  const shellStart=barriers.length;
  const envelope=buildEnvelope(T,root,{w,d,block,softenEdges,woodland,texture,turf,barrier,materials,daylight,surroundings,ashlar,concrete,exposed,pale,timber,bronze,dark,fascia,lampLens,rand});
  const shell=barriers.slice(shellStart);
  gardenWalk(T,root,{block,joint,barrier,materials,daylight,textures,surroundings,rand,
    timber,pale,bronze,ashlar,dark,lampLens,d,batch,lamps});
  yield;
  const courts=gardenCourts(T,root,{materials,texture,textures,daylight,limestone,limeNormal,parkShadows,
    block,batch,barrier,ground,lamps,ashlar,bronze,timber,dark,pale,lampLens});
  floors.push(courts.deck);
  runningWater(T,root,{daylight,materials});
  const meadowY=lawnSurface(turf);
  yield;
  const court=rakeCourt(T,meadowY,lawn,!!renderer?.isWebGLRenderer && matchMedia("(pointer:coarse)").matches);
  root.add(court);
  yield;
  const perch=yield* buildGroveStages(T,root,{materials,textures,invalidate,daylight,parkShadows,barrier,ground,trees,soil:meadowY});
  yield;
  const forest=woodlandYear(root);
  const gardenLife=buildSculptures(T,root,{materials,textures,daylight,barrier,ground,trees});
  barrier(perch.x,perch.z,.46,.38);
  const kit={materials,textures,invalidate,ground,barriers,barrier,daylight};
  yield;
  const sports=buildWings(T,root,{...kit,envelope,block,ashlar,pale,timber,dark,bronze,lampLens,material,lamps,surroundings});
  yield;
  const orchard=gardenOrchard(T,root,kit);
  yield;
  const blossoms=blossomTrees(T,root,{...kit,block,pale,timber,bronze});
  yield;
  const beds=plantBanks(T,root,materials,daylight,ground,trees,parkShadows,textures,barriers);
  yield;
  const sidewalk=southGate(T,root,{...kit,block,lamps,ashlar,bronze,concrete,pale,timber,fascia,lampLens});
  const northSign=northLookout(T,root,{block,barrier,timber,bronze,ashlar,textures,materials});
  yield;
  const shadows=gardenShade(T,barriers,trees,lamps,beds);
  parkShadows.value=shadows.tex;textures.push(shadows.tex);
  // Use a single unobstructed plane for timber deck picking. Otherwise the
  // rest of the timber batch would make wooden walls floor destinations.
  const deck=new T.Mesh(new T.PlaneGeometry(2.4,7.22),new T.MeshBasicMaterial({visible:false}));
  deck.name="footbridge-deck";deck.rotation.x=-Math.PI/2;deck.position.set(18,-.001,-27);
  root.add(deck);floors.push(deck);materials.push(deck.material);
  const apron=lookout.deck;
  const terrace=new T.Mesh(new T.PlaneGeometry(apron.width,apron.depth),deck.material);
  terrace.name="north-lookout-deck";terrace.rotation.x=-Math.PI/2;terrace.position.set(0,.041,apron.z);
  root.add(terrace);floors.push(terrace);
  let curtain;
  for(const [m,b] of batches) {
    const g=new T.BufferGeometry();
    for(const [name,data,size] of [["position",b.p,3],["normal",b.n,3],["uv",b.uv,2],["color",b.color,3]])
      g.setAttribute(name,new T.Float32BufferAttribute(data,size));
    if(b.edge){
      while(b.edge.length<b.p.length/3*4)b.edge.push(1,1,1,1);
      g.setAttribute("edgeRun",new T.Float32BufferAttribute(b.edge,4));
    }
    if(b.mortar){
      while(b.mortar.length<b.p.length/3*2)b.mortar.push(0,0);
      g.setAttribute("jointWidth",new T.Float32BufferAttribute(b.mortar,2));
    }
    g.setIndex(b.idx);g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m);root.add(mesh);
    if([exposed,ashlar,concrete,pale,timber,bronze,fascia,dark].includes(m))mesh.userData.pavilionBatch="grounds";
    if(m.userData.cladding||m.userData.uprightOak)mesh.userData.pavilionBatch="outer";
    if(m===envelope.glass){curtain=mesh;mesh.name=m.name;}
    if(m===bedding)mesh.name="arrival-bed";
    if(m===courts.slabs)mesh.name="garden-stepping-stones";
    if(m===courts.boulders)mesh.name="garden-outcrops";
    if(m===courts.river)mesh.name="garden-shingle";
    if(m===pale || m===courts.slabs || m===bedding)floors.push(mesh);
  }
  // Release the temporary JS vertex lists now that the typed GPU buffers
  // own their data. Walking and shade sampling retain the builder closure.
  batches.clear();
  const hitMaterial=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide});materials.push(hitMaterial);
  const hit=new T.Mesh(new T.PlaneGeometry(4.80,3.64),hitMaterial);
  hit.name="museum-entry-hit";hit.position.set(0,1.82,.24);root.add(hit);
  root.updateMatrixWorld(true);

  if(renderer?.isWebGLRenderer){
    const compact=matchMedia("(pointer:coarse)").matches;
    const front=canopyReflection(T,renderer,scene,facade,compact);
    const wings=envelope.views.attach(renderer,scene,curtain,compact);
    reflection=waterMirror(T,renderer,scene,root,{
      render(eye,frustum,now){
        const frame=renderer.info.render.frame;
        front.render(eye,frustum,now);
        wings.update(eye,frustum,now,frame!==renderer.info.render.frame);
      },
      dispose(){front.dispose();wings.dispose();}
    });
  }
  yield;
  lightField=gardenOcclusion(T,renderer,root,daylight,grass);
  const moveMeadow=meadow(T,root,{materials,textures,invalidate,daylight,parkShadows,canopy,trees,beds,
    pathCenter,pathWidth,pathBorder:underpin.border,barriers:[...barriers,apron],turf,lightField,slabs:floors.find(o=>o.material===courts.slabs)?.geometry});
  yield;
  const prehistoric=yield* ridgeStages(T,root,materials,daylight,lightField,meadowY,textures,invalidate);
  yield;
  if(primeLandscape)yield* primeLandscape(root);
  releaseSightlines=gardenSightlines(T,renderer,root,grass);
  yield;
  const insects=gardenInsects(T,root,kit);
  yield;
  const flock=gardenFlock(T,root,{...kit,lightField,sharedTexture});
  yield;
  // Visitors have a level eye path. Paws also need the real depressions
  // in the turf and the tops of the stepping stones below that eye path.
  // Bin just the upward-facing triangles by 25 cm squares. This also
  // covers the aggregate path and stone bevels without a raycast per toe.
  const cells=new Map(),key=(i,j)=>i*8192+j;
  for(const mesh of floors){
    if(mesh===grass||mesh===courts.deck||mesh===deck||mesh===terrace)continue;
    const {index,attributes:{position:v}}=mesh.geometry;
    for(let i=0;i<index.count;i+=3){
      const a=index.getX(i),b=index.getX(i+1),c=index.getX(i+2);
      const x=v.getX(a),z=v.getZ(a),y=v.getY(a);
      if(y>.16 || y<-.2)continue;
      const bx=v.getX(b)-x,bz=v.getZ(b)-z,cx=v.getX(c)-x,cz=v.getZ(c)-z;
      const det=bz*cx-bx*cz;
      if(det<1e-9)continue;
      const tri={x,z,y,bx,bz,cx,cz,det,by:(v.getY(b)-y)/det,cy:(v.getY(c)-y)/det};
      const u=Math.floor(4*(x+Math.max(0,bx,cx))),w=Math.floor(4*(z+Math.max(0,bz,cz)));
      for(let j=Math.floor(4*(x+Math.min(0,bx,cx)));j<=u;j++)
        for(let k=Math.floor(4*(z+Math.min(0,bz,cz)));k<=w;k++){
          const id=key(j,k);
          if(!cells.has(id))cells.set(id,[]);
          cells.get(id).push(tri);
        }
    }
  }
  function pawFloor(x,z){
    if(z>=26)return 0;
    const trail=mountainFloor(x,z);
    if(trail!==null)return trail;
    if(lookout.contains(x,z))return terrace.position.y;
    const platform=courts.deck.position;
    if(Math.abs(x-platform.x)<2.415 && Math.abs(z-platform.z)<1.64)return platform.y;
    if((Math.abs(Math.abs(x)-18)<=1.29 && z>=-52 && z<=14.5) ||
       (Math.abs(x)<=15 && (Math.abs(z+55)<=1.29 || Math.abs(z-17.5)<=1.29)) ||
       (z>0 && z<=32 && Math.abs(x-pathCenter(z))<pathWidth(z)*.5))return -.001;
    const tris=cells.get(key(Math.floor(x*4),Math.floor(z*4)));
    let height=court.support(x,z,meadowY(x,z));
    if(tris)for(const t of tris){
      const dx=x-t.x,dz=z-t.z;
      const u=dz*t.cx-dx*t.cz,v=dx*t.bz-dz*t.bx;
      if(u>=0 && v>=0 && u+v<=t.det)height=Math.max(height,t.y+u*t.by+v*t.cy);
    }
    return height;
  }
  yield;
  floors.push(sidewalk);
  // The opening view faces away from the avenue. Avoid building cars
  // and shop interiors until the visitor can actually see the street.
  // One long bounding box straddles both side planes even when the
  // street is entirely behind the aerial camera. Cull it in short spans.
  const streetBounds=Array.from({length:16},(_,i)=>new T.Box3(
    new T.Vector3((i-8)*14,-.5,d+34),new T.Vector3((i-7)*14,12,d+74)));
  const avenue=new T.Group();
  avenue.name="south-avenue";
  root.add(avenue);
  let street,loadingStreet=false,roadBuilt=false;
  async function loadStreet(){
    loadingStreet=true;
    try{
      const [{boulevardTraffic},{avenueFrontage}]=await Promise.all([
        import("./boulevard-traffic.js?v=court189"),import("./avenue-frontage.js?v=gate173")
      ]);
      if(disposed)return;
      const env={daylight,materials,textures,stone:limestone,grain,surroundings};
      street={traffic:boulevardTraffic(T,avenue,env),frontage:avenueFrontage(T,root,env)};
      invalidate();
    }catch(error){console.warn("街景載入失敗",error);}
  }
  function carAt(eye){
    if(!street || eye.z<d+17 || eye.y>5)return;
    const car=street.traffic.closest(eye.x,eye.z-d);
    if(car)return {x:car.x,y:car.y,z:car.z+d};
  }
  // Standing in the forecourt, the upper cascade is visible above the
  // west wing long before a visitor gets near the trail. Construct that
  // same fall on its first sighting and keep the walkway distance-based.
  const fallsBounds=new T.Box3(new T.Vector3(-78,9,d-73),new T.Vector3(-64,44,d-61));
  const mountainKit={materials,textures,daylight,height:mountainHeight};
  const mountain=mountainPark(T,root,{daylight,materials,floors,stone:limestone,grain,textures});
  const road=mountainRoad(T,root,mountainKit),clouds=mountainClouds(T,root,mountainKit);
  let falls;
  yield;
  const deer=gardenDeer(T,root,{...kit,coats,ground:pawFloor,lightField});
  yield;
  const wildlife=yield* wildlifeStages(T,root,{coats,materials,textures,invalidate,pathCenter,lightField,perch,canWalk,heightAt,pawFloor,lawnAt:meadowY,
    night:daylight.uniforms.gardenNight,ambient:daylight.uniforms.gardenAmbient});
  function canWalk(x,worldZ,radius=.16) {
    const z=worldZ-d;
    if(mountainFloor(x,z,radius)!==null)return true;
    if(mountainFloor(x,z,-.08)!==null && x< -20)return false;
    if(z<apron.north+.12+radius || !(z>=26?onPavement(x,z,radius):openPark(x,z)) || inStream(x,z,radius) ||
      (x>28 && lakeRadius(x,z)<1.07+radius*.16 && !(x<33.88 && Math.abs(z+2)<1.5)))return false;
    return !barriers.some(box=>{
      const dx=Math.max(0,Math.abs(x-box.x)-box.width*.5);
      const dz=Math.max(0,Math.abs(z-box.z)-box.depth*.5);
      return dx*dx+dz*dz<radius*radius;
    });
  }
  function heightAt(x,worldZ) {
    const z=worldZ-d;
    const trail=mountainFloor(x,z);
    if(trail!==null)return trail;
    if(lookout.contains(x,z))return terrace.position.y;
    if(Math.abs(Math.abs(x)-18)<=1.29 && z>=-52 && z<=14.5)return 0;
    if(Math.abs(x)<=15 && (Math.abs(z+55)<=1.29 || Math.abs(z-17.5)<=1.29))return 0;
    if(z>0 && Math.abs(x-pathCenter(z))<pathWidth(z)*.5)return 0;
    return Math.max(0,ground(x,z));
  }
  return {get wet(){return moisture.value>.05;},root,shell,carAt,prehistoric,harvest:orchard.harvest,get opening(){return entrance.opening;},sports,northSign,hits:[hit,northSign,...wildlife.hits,...sports],wildlife,floors,canWalk,heightAt,precipitation,birds,reflection,frame(position,now,reduced,frustum,north,visitorYaw,onFoot,chosenAnimal,focusId,ridgeVisible=true){
    const delta=Math.min(120,Math.max(0,(now-(wetTime??now))/1000));wetTime=now;
    const dry=targetMoisture<moisture.value;
    moisture.value+=(targetMoisture-moisture.value)*(1-Math.exp(-delta/(dry?52:3.2)));
    const moving=gardenLife?.(position,now,reduced);
    moveMeadow(position,now,reduced);
    let flowering=false;
    const shedding=root.visible && forest.frame(now,reduced);
    const streetVisible=root.visible && (!frustum || streetBounds.some(b=>frustum.intersectsBox(b)));
    avenue.visible=streetVisible;
    if(root.visible){
      const nearStreet=onFoot && position.z>d+23;
      if(streetVisible && !roadBuilt){
        boulevard(T,avenue,{daylight,materials,textures,stone:limestone,grain});
        roadBuilt=true;
      }
      if((streetVisible || nearStreet) && !loadingStreet)loadStreet();
      if(streetVisible)street?.frontage(position,now,reduced,frustum);
      if(streetVisible || nearStreet)street?.traffic(position,now,reduced);
      const nearMountain=mountain(position);
      if(!falls && (nearMountain || frustum?.intersectsBox(fallsBounds)))falls=mountainFalls(T,root,mountainKit);
      falls?.(position,now,reduced);
      road(position,now,reduced);
      clouds(position,now,reduced);
      orchard.frame(position,now,reduced);
      flowering=blossoms(position,now,reduced,frustum,focusId);
      insects(position,now,reduced,frustum);
      flock(position,now,reduced,frustum);
      deer(position,now,reduced,frustum);
    }
    wildlife.frame(position,now,reduced,visitorYaw,onFoot,chosenAnimal);
    const onRidge=prehistoric.frame(now,reduced,frustum,ridgeVisible);
    const relit=lightField?.frame(position,now,reduced,north,flowering||shedding,visitorYaw);
    return entrance.frame(position,d,now,reduced) || moving || relit || onRidge || flowering || shedding || (streetVisible && street && !reduced) || (!reduced && position.x< -39 && position.z-d< -49);
  },setDaylight(sample){
    shadows.update(sample.direction);
    targetMoisture=Math.min(1,(sample.rain||0)*1.23);
    if(wetTime==null)moisture.value=targetMoisture;
    blossoms.season(sample.season);
    forest.set(sample.season);
    birds.update(sample);
    lampLens.emissiveIntensity=.48+2.46*sample.night;
    precipitation.update(sample);
  },dispose};
}
// The rear loop meets a flush timber apron. A continuous plinth and handrail
// follow the visitor limit, leaving a clear eye line to the higher meadow.
function northLookout(T,root,{block,barrier,timber,bronze,ashlar,textures,materials}){
  const {x,z,width,depth,north}=lookout.deck;
  const plank=depth/31;
  block(bronze,x,-.089,z,width,.184,depth,.46);
  for(let i=0;i<31;i++){
    const line=z+depth/2-(i+.5)*plank;
    const joint=2.35*Math.sin(i*2.71);
    for(const [a,b] of [[-width/2,joint],[joint,width/2]]){
      block(timber,(a+b)/2,.019,line,b-a-.004,.044,plank-.005,.60+.12*Math.sin(i*1.73+a));
    }
  }
  // Keep the finer stainless cables between the heavier painted stanchions.
  // The deck is clear of the end walls and level with the adjoining path.
  const bay=width/6;
  for(let i=-17;i<=17;i++){
    const X=i*bay,edge=Math.abs(i)===3;
    const Y=Math.max(.04,ground(X,north));
    block(bronze,X,Y+.51,north,.066,1.02,.081,.79);
    block(bronze,X,Y+.143,north,.133,.048,.145,.65);
    if(edge){
      block(ashlar,X,.426,north,.32,1.28,.42,.74);
      block(bronze,X,1.078,north,.348,.055,.448,.69);
    }
    if(i===17)continue;
    const mid=X+bay/2,outer=Math.abs(mid)>width/2;
    block(ashlar,mid,-.114,north,bay-.006,.543,.216,.67+.075*Math.sin(i*4.1));
    if(outer)block(ashlar,mid,.282,north,bay-.006,.247,.216,.73);
    block(bronze,mid,1.048,north,bay,.052,.084);
    block(timber,mid,1.103,north,bay-.004,.073,.122,.76);
    for(let j=outer?2:0;j<7;j++)
      block(bronze,mid,.276+j*.109,north+.025,bay-.058,.012,.012,1.47);
  }
  // The barrier reaches past both walkable ends. Keep the entire strip
  // behind it out of the landing search, even on a near-vertical tap.
  barrier(0,north,55,.24,.85);
  for(const side of [-1,1])barrier(side*width/2,north,.34,.46);
  const face=document.createElement("canvas");
  face.width=1024;face.height=256;
  const c=face.getContext("2d");
  c.fillStyle="#142c28";c.fillRect(0,0,1024,256);
  c.strokeStyle="#d6b77f";c.lineWidth=3;c.strokeRect(10,10,1004,236);
  c.lineCap="round";c.lineJoin="round";c.lineWidth=7;
  c.beginPath();c.moveTo(61,166);c.lineTo(130,87);c.lineTo(173,136);
  c.moveTo(142,173);c.lineTo(206,98);c.lineTo(268,171);c.stroke();
  c.beginPath();c.arc(181,72,12,0,Math.PI*2);c.stroke();
  c.fillStyle="#ffe8ba";c.font="600 34px sans-serif";c.fillText("北 側 觀 景 台",327,91);
  c.fillStyle="#fff9ed";c.font="600 72px sans-serif";c.fillText("進入恐龍區",322,187);
  c.beginPath();c.moveTo(817,129);c.lineTo(940,129);c.moveTo(901,90);c.lineTo(940,129);c.lineTo(901,168);c.stroke();
  const texture=new T.CanvasTexture(face);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;textures.push(texture);
  const sign=new T.Mesh(new T.PlaneGeometry(1.27,.3175),new T.MeshStandardMaterial({
    map:texture,roughness:.73,emissiveMap:texture,emissive:0x747474
  }));
  sign.name="north-lookout-sign";
  sign.position.set(0,.845,north+.138);
  block(bronze,0,.844,north+.108,1.304,.352,.052,.78);
  root.add(sign);materials.push(sign.material);
  return sign;
}
