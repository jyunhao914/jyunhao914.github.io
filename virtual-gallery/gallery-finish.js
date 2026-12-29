import {studySection} from "./west-aperture.js?v=court154";
import {wallBeam} from "./wall-optics.js?v=room158";
import {endWallRuns,passageWidth,passageHeight} from "./gallery-passage.js?v=walk120";

// The perimeter light hides behind a thin return. All runs sit clear of the
// picture rail, suspended track and works, even on a very long exhibition wall.
export function architecturalTrim(T,scene,w,l,h,study,aperture,passage){
  const batches=new Map(),matrix=new T.Matrix4();
  const bronze={color:0xab9272,roughness:.33,metalness:.60};
  const slot={color:0x302d2b,roughness:.7,metalness:.22};
  const lip={color:study?0xc9b79b:0xb3ad9d,roughness:.79,emissive:0xc2b5a1,emissiveIntensity:.12};
  const lamp={color:0xe0d5ba,roughness:.85,emissive:0xffdab0,emissiveIntensity:2.4};
  function block(m,x,y,z,a,b,c){
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push([x,y,z,a,b,c]);
  }
  for(const side of [-1,1])for(const ends of [true,false]){
    const span=ends?w:l,across=ends?l:w;
    function run(m,reach,y,width,height,halfLength,offset=0){
      const d=side*(across-reach);
      if(ends && y<.1)endWallRuns(passage,side,halfLength,(x,length)=>block(m,x,y,d,length,height,width));
      else if(ends)block(m,offset,y,d,halfLength*2,height,width);
      else block(m,d,y,offset,width,height,halfLength*2);
    }
    // A proud cap over the dark plinth and a fine brass fillet below.
    run(bronze,.084,.076,.016,.009,span-.092);
    run(slot,.077,.011,.018,.014,span-.086);
    run(lip,.078,.057,.014,.022,span-.086);
    run(bronze,.083,.045,.010,.005,span-.088);
    // The base light faces down, tucked behind the metal nose.
    run(slot,.084,.041,.006,.004,span-.095);
    // Deep light trough with a shadow joint and a rolled metal trim.
    if(!study || ends){
      const lower=h-(study?.110:.188);
      const end=span-(ends?.27:.086);
      run(slot,.17,h-.071,.214,.021,end);
      run(bronze,.26,(lower+h-.067)*.5,.019,h-.067-lower,end);
      run(lamp,.188,h-.087,.046,.009,end);
      run(lip,.259,lower,.036,.011,end);
    }
    if(!study){
      // Each washer is recessed into a continuous dark aluminium reveal.
      const n=Math.ceil((2*span-.8)/2.46);
      const pitch=(2*span-.8)/n;
      for(let i=0;i<n;i++){
        const at=(i+.5-n/2)*pitch;
        run(slot,.482,h-.066,.068,.012,.089,at);
        run(lamp,.466,h-.074,.018,.005,.059,at);
      }
    }
  }
  if(study){
    const bays=Math.max(1,Math.round(2*l/2.95));
    for(let i=0;i<bays;i++){
      const z=-l+(i+.5)*2*l/bays;
      block(slot,-.46,h-.064,z,.356,.010,.24);
      for(let j=0;j<10;j++)block(lip,-.46,h-.071,z+(j-4.5)*.022,.34,.006,.011);
    }
  } else {
    const steps=Math.ceil(2*l/4.1),pitch=2*l/steps;
    for(const x of [-w*.55,0,w*.55]){
      block(slot,x,h-.076,0,.22,.042,2*l-.60);
      for(const s of [-1,1])block(bronze,x+s*.102,h-.093,0,.016,.020,2*l-.60);
      for(let i=0;i<steps;i++){
        const z=-l+(i+.5)*pitch;
        block(lamp,x,h-.098,z,.115,.006,pitch-.65);
      }
    }
    const {x,z,a,b}=aperture;
    // Pale plaster returns catch daylight around the dark laminated frame.
    for(const s of [-1,1]){
      block(lip,x+s*(a+.078),h-.13,z,.11,.14,2*b+.26);
      block(bronze,x+s*(a+.03),h-.197,z,.018,.012,2*b+.06);
      block(slot,x+s*(a-.014),h+.072,z,.016,.065,2*b);
      block(lip,x,h-.13,z+s*(b+.078),2*a+.043,.14,.11);
      for(const t of [-1,1]){
        // Recessed air return. Leave material between the grille and
        // the end-wall wash to keep both accessible from below.
        const centre=t*(l-.975);
        block(slot,s*w*.28,h-.063,centre,.59,.009,.226);
        for(let i=-4;i<=4;i++)
          block(lip,s*w*.28,h-.070,centre+.023*i,.56,.008,.012);
      }
    }
  }
  // Flush access panel and small, covered sprinkler heads. Share batches
  // with the trim so another ceiling bay does not mean another draw call.
  const accessX=study?.54*w:.375*w,accessZ=.42*l;
  block(slot,accessX,h-.062,accessZ,.558,.005,.558);
  block(lip,accessX,h-.065,accessZ,.55,.005,.55);
  for(const s of [-1,1])block(bronze,accessX+s*.23,h-.068,accessZ+.245,.016,.004,.009);
  const count=Math.ceil(2*l/4.6),stations=study?[w*.09]:[w*.28,-w*.71];
  const heads=new T.InstancedMesh(new T.CylinderGeometry(.038,.045,.014,18),
    new T.MeshStandardMaterial({color:0xbfb7a8,roughness:.44,metalness:.19}),count*stations.length);
  heads.name="exhibition-trim";
  let mark=0;
  for(const x of stations)for(let i=0;i<count;i++){
    const z=(i+.5)*2*l/count-l;
    heads.setMatrixAt(mark++,matrix.makeTranslation(x,h-.066,z));
  }
  heads.computeBoundingSphere();scene.add(heads);
  for(const [finish,parts] of batches){
    const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(finish),parts.length);
    batch.name="exhibition-trim";
    for(const [i,[x,y,z,a,b,c]] of parts.entries())batch.setMatrixAt(i,matrix.makeScale(a,b,c).setPosition(x,y,z));
    batch.computeBoundingSphere();scene.add(batch);
  }
}

// Shallow ash joinery. The runners sit behind the hanging wire plane,
// and terminate at the same jambs as the plaster. A long scroll gallery
// gets more bays, never a new material or a draw call per piece of timber.
export function roomJoinery(T,scene,{w,l,height:h,passage,study,vault,custom,openingWidth,bayPitch,bays},map){
  const stock=[],diffusers=[],halfTurn=Math.PI/2;
  // Local X always follows the tree fibres. Tilt the stock around Z for
  // uprights and for the ribs following the two parabolic vaults.
  function rail(x,y,z,length,width,depth,shade=1,side=false,tilt=0){
    if(length>.001)stock.push([x,y,z,length,width,depth,shade,side,tilt]);
  }
  const high=vault?3.77:h-(study?.16:.22);
  const panel=study?.127:vault?.18:.31;
  for(const sign of [-1,1])for(const side of [false,true]){
    const end=(side?l:w)-.112,wall=side?w:l;
    function run(at,y,inset,a,b,c,tone,tilt){
      const face=sign*(wall-inset);
      rail(side?face:at,y,side?at:face,a,b,c,tone,side,tilt);
    }
    // Low, flush skirt above the recessed path lights. A dark shadow
    // joint separates the solid cap from the wider board beneath it.
    function skirt(mid,len){
      run(mid,.155,.069,len,.123,.017,.83);
      run(mid,.222,.066,len,.012,.011,.27);
      run(mid,.24,.076,len,.024,.033,1.12);
    }
    if(side)skirt(0,end*2);else endWallRuns(passage,sign,end,skirt);
    if(custom){
      run(0,h-.11,.074,end*2,.082,.026,.95);
      continue;
    }
    // Ranma. A deeper central mullion divides each six-light panel.
    const panels=Math.max(2,Math.round(2*end/1.82)),pitch=2*end/panels;
    // Recess a continuous opal sheet behind each six-light transom. The
    // plaster face is 60 mm from the wall axis, the lattice starts at 66 mm.
    // Leave the vaulted room's original unlit oak moulding alone.
    if(!vault)for(let i=0;i<panels;i++){
      const u=-end+(i+.5)*pitch,v=sign*(wall-.063);
      diffusers.push([side?v:u,high-panel/2,side?u:v,side?-sign*halfTurn:sign>0?Math.PI:0,pitch]);
    }
    run(0,high,.075,end*2,.05,.027,1.14);
    run(0,high-panel,.077,end*2,.042,.032,1.06);
    run(0,high-panel-.031,.068,end*2,.015,.015,.48);
    if(!study)run(0,high-.59*panel,.07,end*2,.011,.015,.75);
    for(let i=0;i<panels;i++){
      const a=-end+i*pitch;
      if(i)run(a,high-panel/2,.075,panel-.046,.042,.025,1,halfTurn);
      for(let j=1;j<6;j++)
        run(a+j*pitch/6,high-panel/2,.073,panel-.046,.016,.014,.83,halfTurn);
    }
  }
  for(const x of [-1,1])for(const z of [-1,1])
    rail(x*(w-.086),high/2,z*(l-.086),high,.066,.066,.98,false,halfTurn);
  if(passage){
    const y=passageHeight,half=passageWidth/2,z=passage.side*(l-.095);
    for(const dir of [-1,1])rail(passage.x+dir*(half+.048),y/2,z,y,.096,.076,.95,false,halfTurn);
    rail(passage.x,y+.063,z,passageWidth+.33,.126,.084,1.12);
  }
  if(study){
    // Timber shoji tracks and an open lattice across the small ventilator.
    // Keep each large fixed pane unobstructed for a continuous garden view.
    for(let i=0;i<bays;i++){
      const z=-l+(i+.5)*bayPitch,edge=z-openingWidth/2,span=.35*openingWidth;
      for(const y of [1.151,3.02])rail(-w+.092,y,z,openingWidth+.154,.076,.062,1.06,true);
      for(const at of [edge-.033,edge+openingWidth+.033])
        rail(-w+.083,2.085,at,1.794,.066,.044,1,true,halfTurn);
      for(let k=0;k<5;k++)
        rail(-w-.021,2.1,edge+.05+k*(span-.10)/4,1.682,.017,.027,1.1,true,halfTurn);
      for(let k=0;k<6;k++)rail(-w-.036,1.26+k*.336,edge+span/2,span,.016,.021,.94,true);
    }
    for(let i=1;i<2*bays;i++)
      rail(0,h-.086,-l+i*bayPitch/2,2*w-.49,.054,.068,.92);
    for(const x of [-1,1])rail(x*w*.58,h-.082,0,2*l-.55,.041,.064,.91,true);
  }else if(vault){
    // Each bowed rib follows the actual lime vault and stops at its
    // skylight reveal. No crossbar cuts the shaft of sunlight.
    for(const c of [-3,3])for(const s of [-1,1]){
      rail(c+s*.31,5.129,0,13.86,.087,.068,1.05,true);
      const arch=r=>5.154-1.33*r*r/9;
      for(const z of [-6.86,-3.25,.25,3.75,6.86]){
        for(let j=0;j<12;j++){
          const a=.34+j*.22,b=a+.22,dy=arch(b)-arch(a);
          rail(c+s*(a+b)*.5,(arch(a)+arch(b))*.5,z,Math.hypot(.22,dy)+.002,.059,.082,
            1,false,Math.atan2(s*dy,.22));
        }
      }
    }
    rail(0,3.845,0,13.86,.119,.128,1.2,true);
    for(const y of [.367,3.595])rail(-5.76,y,-4.5,4.31,.091,.064,1.22,true);
    for(const dir of [-1,1]){
      const at=-4.5+dir*1.686;
      for(let k=-2;k<=2;k++)rail(-5.972,1.98,at+k*.145,3.08,.024,.034,1.3,true,halfTurn);
      for(let k=0;k<10;k++)rail(-5.994,.445+k*.34,at,.69,.022,.018,1.17,true);
    }
  }else if(!custom){
    // Line the principal light troughs. Leave the skylight and access
    // grilles clear, including when a long room changes the bay count.
    for(const x of [-w*.55,0,w*.55])for(const side of [-1,1])
      rail(x+side*.14,h-.113,0,2*l-.58,.114,.06,1.1,true);
  }
  if(diffusers.length){
    const opal=new T.MeshBasicMaterial({color:0xffdfb8});
    opal.onBeforeCompile=shader=>{
      shader.vertexShader="varying vec2 panelUV;\n"+shader.vertexShader.replace(
        "#include <begin_vertex>", "#include <begin_vertex>\n panelUV=uv;");
      shader.fragmentShader="varying vec2 panelUV;\n"+shader.fragmentShader.replace("#include <color_fragment>",`
        #include <color_fragment>
        // The edge channels and clips behind the lattice attenuate the
        // diffuser, and the LED tape feeds it from the upper rail.
        float rebate=min(panelUV.x,1.-panelUV.x);
        float aperture=min(panelUV.y,1.-panelUV.y);
        float clip=abs(fract(6.*panelUV.x+.5)-.5);
        float openArea=(1.-.46*exp(-rebate*38.))*(1.-.25*exp(-clip*14.));
        diffuseColor.rgb*=openArea*(.58+.74*panelUV.y)*smoothstep(.012,.29,aperture);
      `);
    };
    const sheet=new T.InstancedMesh(new T.PlaneGeometry(1,1),opal,diffusers.length);
    const matrix=new T.Matrix4(),scale=new T.Vector3();
    for(const [i,[x,y,z,yaw,pitch]] of diffusers.entries())
      sheet.setMatrixAt(i,matrix.makeRotationY(yaw).scale(scale.set(pitch,panel,1)).setPosition(x,y,z));
    sheet.name="exhibition-trim";
    sheet.computeBoundingSphere();
    scene.add(sheet);
  }
  const finish=new T.MeshStandardMaterial({map,roughness:.59});
  finish.customProgramCacheKey=()=>"ash-joinery";
  finish.onBeforeCompile=shader=>{
    const timberBasis="varying vec4 ashPoint; varying vec3 ashHalf,ashAxis,ashUp;\n";
    shader.vertexShader=timberBasis+shader.vertexShader.replace("#include <uv_vertex>",`
      #include <uv_vertex>
      vec3 scaleMetres=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
      vec3 localWood=position*scaleMetres;
      vec2 offsetWood=fract(instanceMatrix[3].xz*.79+instanceMatrix[3].y*.41);
      vMapUv=vec2(localWood.x*.49,(localWood.y+localWood.z)*1.14)+offsetWood;
      ashPoint=vec4(localWood,(instanceMatrix*vec4(position,1.)).y);
      ashHalf=.5*scaleMetres;
      ashAxis=normalize(mat3(modelViewMatrix)*instanceMatrix[0].xyz);
      ashUp=normalize(mat3(modelViewMatrix)*instanceMatrix[1].xyz);
    `);
    shader.fragmentShader=timberBasis+shader.fragmentShader.replace("#include <map_fragment>",`
      #include <map_fragment>
      float ashGrain=dot(sampledDiffuseColor.rgb,vec3(.26,.62,.12));
      // End cuts and the narrow junction with the floor see less light.
      vec3 margin=max(vec3(0.),ashHalf-abs(ashPoint.xyz));
      float openWood=1.-.42*smoothstep(.15,.34,ashHalf.x)*(1.-smoothstep(0.,.062,margin.x));
      openWood*=.42+.58*smoothstep(.03,.41,ashPoint.w);
      diffuseColor.rgb=vec3(.62,.41,.244)*clamp(.79+3.46*(ashGrain-.34),.32,1.25)*openWood;
    `).replace("#include <normal_fragment_maps>",`
      // Eased edges catch window light on the ash trim. Filter only the
      // narrow transverse profile, keeping the face normal at long range.
      vec3 footprint=max(vec3(.00005),fwidth(ashPoint.xyz));
      float radius=min(.0038,.23*min(ashHalf.y,ashHalf.z));
      vec3 edgeProfile=sign(ashPoint.xyz)*max(vec3(0.),radius-margin)/max(vec3(radius),footprint);
      vec3 jointNormal=mat3(ashAxis,ashUp,cross(ashAxis,ashUp))*edgeProfile;
      normal=normalize(jointNormal+.0001*normal);
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      // Reflected light from the cream ceiling illuminates the underside.
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(.135,.122,.102);
    `);
  };
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),finish,stock.length);
  mesh.name="exhibition-trim";
  mesh.castShadow=true;
  const matrix=new T.Matrix4(),rotation=new T.Euler(),tint=new T.Color(),scale=new T.Vector3();
  for(const [i,[x,y,z,a,b,c,t,side,tilt]] of stock.entries()){
    matrix.makeRotationFromEuler(rotation.set(0,side?-halfTurn:0,tilt));
    matrix.scale(scale.set(a,b,c)).setPosition(x,y,z);
    mesh.setMatrixAt(i,matrix);
    mesh.setColorAt(i,tint.setScalar(t*(.96+.08*((i*.618)%1))));
  }
  mesh.computeBoundingSphere();
  scene.add(mesh);
}

// Low-frequency bounce from the cove, light troughs and glazed roof. This is
// evaluated only on architectural surfaces. Artwork colours and lights stay
// independent of the surrounding plaster.
export function roomFinish({study,w,l,height,wall,ceiling,apertureX,halfPaneX,halfPaneZ,bayPitch,openingWidth}){
  const f=n=>n.toFixed(4);
  return `
    float inward=max(0.,min(edge.x,edge.y)-.065);
    float soffit=max(0.,${f(height-.06)}-roomPoint.y);
    float footing=max(0.,roomPoint.y-.08);
    vec3 warmLED=vec3(1.,.79,.56);
    ${wall?`
      // The ceiling and the floor both screen part of the diffuse
      // hemisphere. A vertical surface sees the cool upper half through
      // the glazing, while low under the rail the warm floor dominates.
      float floorView=exp(-footing*1.85);
      float upperView=exp(-soffit*1.49);
      float diffuseAccess=1.-.24*floorView-.31*upperView;
      vec3 whitePoint=mix(vec3(.84,.91,1.),vec3(1.,.84,.68),floorView);
      reflectedLight.indirectDiffuse*=diffuseAccess*mix(vec3(1.),whitePoint,skyLevel*.75)*.66;
      float atCorner=max(0.,corner-.061);
      float contact=1.-.55*exp(-footing*23.)-.31*exp(-footing*3.25);
      float slotAO=1.-.81*exp(-soffit*9.5);
      float cornerAO=1.-.29*exp(-atCorner*8.1)-.24*exp(-atCorner*1.47);
      float valance=exp(-soffit*3.7)*smoothstep(.022,.138,soffit);
      vec3 wallLight=warmLED*(valance*${study?"1.22":"1.35"}+.127*exp(-footing*1.7));
      // Grazing from a continuous emitter, integrated between its two ends.
      // The rolled return shields the recess. Relief shows up most clearly
      // just below it, fading as the throw goes up.
      {
        float reach=abs(worldNormal.x)>.5?${f(l)}:${f(w)};
        float alongCove=abs(worldNormal.x)>.5?roomPoint.z:roomPoint.x;
        vec2 ends=max(vec2(0.),vec2(reach-.21)+vec2(alongCove,-alongCove));
        float setback=${study?".144":".128"};
        float drop=max(.0,soffit-.036);
        float dist2=setback*setback+drop*drop;
        vec2 extent=ends*inversesqrt(ends*ends+dist2);
        float apertureCosine=max(0.,setback+drop*worldNormal.y);
        float wash=.5*(extent.x+extent.y)*drop*apertureCosine/(dist2*sqrt(dist2));
        wallLight+=vec3(1.,.869,.723)*wash*.18*smoothstep(.066,.168,soffit);
      }
      ${study?`
        if(worldNormal.x>.6){
          vec2 paneDelta=vec2(abs(mod(roomPoint.z+${f(l)},${f(bayPitch)})-${f(bayPitch/2)})-${f(openingWidth/2)},
                              abs(roomPoint.y-2.085)-.895);
          float paneDist=length(max(paneDelta,vec2(0.)));
          float jamb=1.-smoothstep(-.14,.11,paneDelta.x);
          float belowSill=max(0.,1.19-roomPoint.y);
          // Baked corner loss under the projecting timber. The stool and
          // cap stand 63 mm proud of the wall, jambs only 45 mm. Measure
          // from their actual outer arrises, not the clear glass opening.
          vec2 recess=max(vec2(0.),paneDelta-vec2(.066,.076));
          float roundEdge=length(recess);
          float stool=jamb*step(roomPoint.y,1.19);
          float sillOcclusion=(1.-.55*stool*exp(-max(0.,belowSill-.076)*11.))
            *(1.-.58*exp(-roundEdge*34.)-.18*exp(-roundEdge*9.));
          float windowWash=(.26+.78*exp(-paneDist*4.7))*(1.-.52*jamb*step(roomPoint.y,1.19)*exp(-belowSill*3.3));
          wallLight+=windowRGB*skyLevel*windowWash;
          reflectedLight.indirectDiffuse*=sillOcclusion;
          wallLight*=sillOcclusion;
        }else{
          float rebate=max(0.,roomPoint.x+${f(w)});
          float paneBounce=exp(-rebate*.44)*exp(-abs(roomPoint.y-2.29)*.84);
          wallLight+=windowRGB*skyLevel*(.033+1.52*paneBounce);
          reflectedLight.indirectDiffuse*=.79;
        }
      `:`
        float along=abs(worldNormal.x)>.5?roomPoint.z:roomPoint.x;
        float span=abs(worldNormal.x)>.5?${f(l)}:${f(w)};
        float pitch=(2.*span-.8)/ceil((2.*span-.8)/2.46);
        float strip=mod(along+span-.4,pitch)-pitch*.5;
        float cone=.34+.62*soffit;
        float pool=exp(-1.36*strip*strip/(cone*cone))*smoothstep(.13,.9,soffit)/(1.+.29*soffit*soffit);
        // Adjacent optics overlap. Include their skirts to avoid a hard
        // vertical transition at the midpoint between neighbouring cones.
        float neighbor=abs(strip)-pitch;
        pool+=exp(-1.36*neighbor*neighbor/(cone*cone))*smoothstep(.13,.90,soffit)/(1.+.29*soffit*soffit);
        wallLight+=vec3(1.,.893,.759)*(.59*pool+.016);
        vec2 skylight=vec2(${f(apertureX)}-roomPoint.x,clamp(roomPoint.z,-${f(halfPaneZ)},${f(halfPaneZ)})-roomPoint.z);
        vec3 skylightRay=vec3(skylight.x,soffit+.19,skylight.y);
        float skyProjection=max(0.,dot(worldNormal,normalize(skylightRay)));
        wallLight+=windowRGB*skyLevel*(.047+skyProjection*2.03/(1.+.113*dot(skylightRay,skylightRay)));
      `}
      // Wall washers leave a darker reveal at the base. Daylight reaches
      // the upper wall first, while the last bounce comes off the floor.
      float lower=exp(-footing*1.56);
      float cornerFade=exp(-atCorner*.82);
      reflectedLight.indirectDiffuse*=1.-.21*lower-.17*cornerFade;
      wallLight+=vec3(.12,.082,.045)*lower*(1.-cornerFade);
      // The lower rail shades the wall just below the diffuser, then a
      // longer, lower energy shoulder from light scattered off the cove.
      float coveDistance=abs(soffit-${f(study?.16:.315)});
      wallLight+=vec3(1.,.76,.48)*(2.08*exp(-coveDistance*6.)+.30*exp(-coveDistance*1.55));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*wallLight;
      float woodJoint=min(abs(footing-.172),abs(soffit-${f(study?.265:.508)}));
      float roomAO=(.37+.63*contact)*slotAO*cornerAO*(1.-.46*exp(-woodJoint*39.));
      reflectedLight.indirectDiffuse*=roomAO;
      reflectedLight.directDiffuse*=roomAO;
    `:ceiling?`
      float halo=exp(-inward*2.5)*(1.-exp(-inward*15.));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmLED*halo*.69;
      // Track suspension sockets meet the ceiling at the same pitch as the
      // rods in hangingSystem. Empty walls have no sockets or contact shade.
      {
        vec4 toRail=abs(vec4(roomPoint.zx,-roomPoint.zx)+vec2(${f(l-2.13)},${f(w-2.13)}).xyxy);
        vec4 trackAx=vec4(roomPoint.x,-roomPoint.z,-roomPoint.x,roomPoint.z);
        vec4 excess=max(vec4(0.),max(trackStart-trackAx,trackAx-trackEnd));
        vec4 runLength=max(vec4(.001),trackEnd-trackStart-.24);
        vec4 count=max(vec4(1.),ceil((trackEnd-trackStart)/2.68));
        vec4 interval=runLength/count;
        vec4 fromFirst=trackAx-trackStart-.12;
        vec4 fromSeat=fromFirst-clamp(floor(fromFirst/interval+.5),vec4(0.),count)*interval;
        vec4 contactDistance=sqrt(toRail*toRail+fromSeat*fromSeat);
        vec4 activeRail=step(trackStart+.24,trackEnd);
        float socketShade=dot(activeRail,exp(-max(vec4(0.),contactDistance-.035)*37.));
        reflectedLight.indirectDiffuse*=1.-.61*min(1.,socketShade);
        ${study?`
        float shade=min(1.,dot(activeRail,exp(-sqrt(toRail*toRail+excess*excess)*10.7)));
        float rafter=abs(mod(roomPoint.z+${f(l+bayPitch/4)},${f(bayPitch/2)})-${f(bayPitch/4)});
        float batten=abs(abs(roomPoint.x)-${f(w*.58)});
        reflectedLight.indirectDiffuse*=1.-.51*exp(-max(0.,min(rafter,batten)-.03)*31.);
        float bayCenter=mod(roomPoint.z+${f(l)},${f(bayPitch)})-${f(bayPitch/2)};
        float fromGlass=max(0.,roomPoint.x+${f(w)});
        float bounceMask=exp(-fromGlass*.91)*(1.-smoothstep(.5,1.82,abs(bayCenter))*.58);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRGB*skyLevel*bounceMask*.74;
        reflectedLight.indirectDiffuse*=1.-shade*.54;
        `:""}
      }
      ${study?"":`
        vec2 lightWell=max(vec2(0.),abs(roomPoint.xz-vec2(${f(apertureX)},0.))-vec2(${f(halfPaneX)},${f(halfPaneZ)}));
        float edgeDistance=length(lightWell);
        vec3 roofBounce=windowRGB*skyLevel*(1.12*exp(-edgeDistance*1.1)+.16);
        vec2 seamPosition=abs(fract(roomPoint.xz/vec2(1.6,2.1)+.5)-.5)*vec2(1.6,2.1);
        float seam=min(seamPosition.x,seamPosition.y);
        float filterWidth=max(.002,fwidth(seam));
        float joint=(1.-smoothstep(0.,.002+filterWidth,seam))*min(.42,.0012/filterWidth);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(roofBounce+vec3(.15,.13,.109));
        // The three pairs of ash trims terminate short of the end
        // walls. Fade their occlusion round the ends and under the
        // raised reveal of the glazed opening.
        float toRun=min(abs(roomPoint.x),abs(abs(roomPoint.x)-${f(w*.55)}));
        float toTrim=length(max(vec2(0.),vec2(abs(toRun-.14)-.03,abs(roomPoint.z)-${f(l-.29)})));
        float soffitShade=.53*exp(-toTrim*13.5)+.37*exp(-edgeDistance*10.);
        reflectedLight.indirectDiffuse*=(1.-joint)*(1.-min(.72,soffitShade));
      `}
    `:`
      // The floor receives the hemisphere through the ceiling. Reserve
      // the distinct light reflected by the lamps and open windows.
      reflectedLight.indirectDiffuse*=.69;
      float seamAO=.48+.52*smoothstep(.012,.24,inward);
      float pathLight=exp(-inward*8.7)*smoothstep(.012,.052,inward);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmLED*pathLight*3.35;
      reflectedLight.indirectDiffuse*=seamAO;
      reflectedLight.directDiffuse*=seamAO;
      reflectedLight.indirectSpecular*=seamAO;
      reflectedLight.directSpecular*=seamAO;
      ${study?`
        // The floor mirror is LDR. Retain the scene image in that pass,
        // but integrate the bright west opening over the varnish lobe
        // here, before tone mapping, in linear light. Use the same span
        // and sill as the glazing. Rough joints scatter the reflection.
        vec3 toEye=normalize(cameraPosition-roomPoint);
        vec3 woodRay=reflect(-toEye,normalize(mix(vec3(0.,1.,0.),worldNormal,.38)));
        if(woodRay.x<-.036 && woodRay.y>0.){
          float range=(roomPoint.x+${f(w+studySection.glass)})/-woodRay.x;
          vec2 intercept=roomPoint.zy+woodRay.zy*range;
          float blur=clamp(range*roughnessFactor*roughnessFactor*.94,.07,1.25);
          vec2 cone=vec2(min(${f(bayPitch*.54)},blur/max(.49,-woodRay.x)),blur*1.28);
          float repeatZ=mod(intercept.x+${f(l)},${f(bayPitch)})-${f(bayPitch/2)};
          // Blur the vent side of each light with its own aperture,
          // including the neighbouring bay at a period boundary.
          float other=repeatZ-(repeatZ<0.?-1.:1.)*${f(bayPitch)};
          vec2 u=vec2(repeatZ,other);
          vec2 vent=smoothstep(vec2(-cone.x),vec2(cone.x),-u-${f(openingWidth*.15)});
          vec2 pane=smoothstep(vec2(-cone.x),vec2(cone.x),${f(openingWidth*.5-studySection.frame-studySection.bead)}-abs(u));
          float aperture=dot(pane,1.-.18*vent);
          aperture*=smoothstep(-cone.y,cone.y,${f((studySection.head-studySection.lintel-studySection.sill-studySection.apron)/2-.042-studySection.bead)}
            -abs(intercept.y-${f((studySection.sill+studySection.apron+studySection.head-studySection.lintel)/2)}));
          aperture*=smoothstep(-cone.x,cone.x,${f(l)}-abs(intercept.x));
          float gloss=.045+.52*pow(1.-clamp(toEye.y,.0,1.),5.);
          float visibility=smoothstep(.036,.28,-woodRay.x)*(1.-smoothstep(.32,.60,roughnessFactor));
          vec3 tint=mix(vec3(.71,.75,.65),vec3(.91,.98,1.04),smoothstep(1.37,2.76,intercept.y));
          reflectedLight.indirectSpecular+=windowRGB*skyLevel*tint*
            (1.43*visibility*aperture*gloss*seamAO);
        }
      `:""}
    `}
  `;
}

// The plaster scans cover one square metre. Keep their physical relief, but
// subtract broad colour changes baked into the photograph. A second pass at
// another pitch breaks up repeated trowel marks. Mip filtering is important
// here: a fixed, sharp value-noise grain would shimmer when walking.
export function mineralCoat(T,shader,wall,custom=false){
  const aggregate=`
    #include <map_fragment>
    mat2 coatTurn=mat2(.8,.6,-.6,.8);
    vec2 undercoatUV=coatTurn*vMapUv*.576+vec2(.312,.576);
    float sand=sampledDiffuseColor.r-texture2D(map,vMapUv,1.67).r;
    float lime=texture2D(map,undercoatUV).r-texture2D(map,undercoatUV,1.48).r;
    float strokes=texture2D(map,undercoatUV*.59).g-texture2D(map,undercoatUV*.59,3.8).g;
    // The Blender lime tile stores trowel colour and pore depth in blue.
    // Band-limit it so flat normal-map previews have no effect on exposure.
    vec3 mineral=texture2D(normalMap,vNormalMapUv).rgb;
    vec3 binder=texture2D(normalMap,undercoatUV).rgb;
    float patina=mineral.b-texture2D(normalMap,vNormalMapUv,3.9).b;
    float fleck=binder.b-texture2D(normalMap,undercoatUV,4.8).b;
    // Light limewash over a porous ground. Pigment settles in successive
    // passes of the float, rather than tracing every pore in the substrate.
    float sweep=texture2D(map,coatTurn*undercoatUV*.26+vec2(.12,.07),2.25).r;
    float glaze=clamp(sweep-texture2D(map,coatTurn*undercoatUV*.26+vec2(.12,.07),6.).r,-.11,.11);
    float grit=clamp(.98*sand+.77*lime+.66*strokes+.44*patina+.32*fleck+.81*glaze,-.18,.18);
    // A skim coat fills the deep pores. Retain the broad float marks
    // and high frequency relief without turning the walls into granite.
    diffuseColor.rgb=diffuse*(${wall?".888+.53*grit+.25*glaze":".76+.48*grit"});
  `;
  const relief=`
    vec2 coatSlope=mineral.xy-vec2(.5078);
    vec2 baseSlope=binder.xy-vec2(.5078);
    vec2 slopes=coatSlope*1.76+baseSlope*coatTurn*1.14;
    // At distances where individual lime grains disappear the surface still
    // scatters light. Transfer unresolved slope detail to roughness.
    float footprint=max(length(dFdx(vMapUv)),length(dFdy(vMapUv)));
    float microScatter=.057*smoothstep(.00074,.006,footprint);
    normal=normalize(tbn*vec3(slopes,1.0));
    // Preserve the full roughness range selected in the studio.
    roughnessFactor=clamp(roughnessFactor+microScatter-.36*patina+.49*lime-.29*sand+.33*strokes${custom?",.05,1.":"-.065,.62,.94"});
  `;
  shader.fragmentShader=shader.fragmentShader
    .replace("#include <map_fragment>",aggregate)
    .replace("#include <normal_fragment_maps>",relief);
  if(!wall)return;

  // Use the actual track heads, colour, aim and decay supplied by Three.
  // The larger optical skirt is the spill around each beam on plaster.
  // Use the existing light loop so changing a work never needs another pass.
  const beams=wallBeam+T.ShaderChunk.lights_pars_begin.replace(
    /float spotAttenuation = getSpotAttenuation\([^;]+;/,
    "float spotAttenuation=wallBeam(angleCos,spotLight.coneCos);");
  shader.fragmentShader=shader.fragmentShader
    .replace("#include <lights_pars_begin>",beams)
    .replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      float graze=1.-saturate(dot(normal,normalize(vViewPosition)));
      // Separate the cool plaster in shade from the warm pool of each track lamp.
      reflectedLight.indirectDiffuse*=vec3(.69,.737,.82);
      // Eggshell paint has a soft specular tail at grazing angles.
      vec3 sheen=(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)*(.27*graze*graze);
      reflectedLight.indirectSpecular+=sheen;
      reflectedLight.directSpecular*=.91;
    `);
}

// The ink gallery has two parabolic vaults. Occlusion follows the soffit,
// rather than darkening the wall along an imaginary horizontal ceiling.
export function archLight(wall){
  return `
    float archAxis=abs(galleryPoint.x)-3.;
    float toVault=max(0.,5.18-1.33*archAxis*archAxis/9.-galleryPoint.y);
    float throughGlass=exp(-abs(archAxis)*1.63);
    ${wall?`
      float toCorner=max(0.,(abs(worldN.x)>.5?edge.y:edge.x)-.061);
      float fromBase=max(0.,galleryPoint.y-.083);
      float vaultAO=(1.-.46*exp(-toVault*5.9))*(1.-.45*exp(-toCorner*3.8))*
          (1.-.71*exp(-fromBase*18.));
      float rim=exp(-abs(archAxis)*.84-toVault*.63);
      float apron=exp(-fromBase*1.65);
      vec3 toWest=vec3(-6.12,1.98,-4.5)-galleryPoint;
      float gardenLight=max(0.,dot(worldN,toWest))/pow(1.+dot(toWest,toWest)*.28,1.5);
      float wallGrazing=exp(-max(0.,toVault-.28)*1.08);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(1.,.83,.63)*(.24+.119*apron+.31*wallGrazing)
          +windowRGB*skyLevel*(.14+1.84*rim+1.31*gardenLight));
      float woodJoint=min(abs(galleryPoint.y-.252),abs(galleryPoint.y-3.55));
      vaultAO*=1.-.41*exp(-woodJoint*38.);
      reflectedLight.indirectDiffuse*=vaultAO;
      reflectedLight.directDiffuse*=vaultAO;
    `:`
      float vaultAO=(1.-.44*exp(-max(0.,edge.y-.062)*5.))*(1.-.33*exp(-max(0.,edge.x-.062)*4.));
      float rib=min(abs(abs(galleryPoint.z)-6.86),abs(mod(galleryPoint.z+1.5,3.5)-1.75));
      vaultAO*=1.-.48*exp(-max(0.,rib-.038)*19.);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(windowRGB*skyLevel*(.091+1.22*throughGlass)
          +vec3(.083,.076,.068));
      reflectedLight.indirectDiffuse*=vaultAO;
    `}
  `;
}

// Continuous stone grain is cut and turned per slab in metre coordinates.
// A derivative-filtered arris varies the specular lobe as well as the colour.
// Use the same satin wear model on the study's scanned hardwood boards.
export function satinFloor(shader,wood,main,fitted=true){
  // The scanned stock contains nine staves, each with one end joint. Unwrap
  // each *between* its two cuts, then lay it in staggered courses. Derive
  // gradients from the uninterrupted metric surface, including at a cut.
  const oak=`
    vec2 plan=roomPoint.xz;
    float row=floor(plan.x/.172);
    float offset=fract(row*.427+.098*sin(row*4.2));
    vec2 plankSize=vec2(.172,1.55+.53*fract(.735*row+.235));
    vec2 course=plan/plankSize+vec2(0.,offset);
    vec2 faceCoord=fract(course)-.5;
    vec2 cell=floor(course);
    vec3 hash3=fract(vec3(cell.xyx)*vec3(.1231,.1527,.1437));
    hash3+=dot(hash3,hash3.yzx+33.33);
    vec3 lot=fract((hash3.xxy+hash3.yzz)*hash3.zyx);
    float stave=floor(9.*lot.x);
    float start=stave<3.?(stave<1.?935.:stave<2.?722.:379.):
                stave<6.?(stave<4.?938.:stave<5.?709.:381.):
                         (stave<7.?138.:stave<8.?988.:404.);
    vec2 flip=step(.5,lot.yz)*2.-1.;
    vec2 extent=vec2(.919/9.,-.976)*flip;
    vec2 woodUV=vec2((stave+.5)/9.,.5-start/1024.)+faceCoord*extent;
    vec2 gradU=dFdx(plan)*extent/plankSize,gradV=dFdy(plan)*extent/plankSize;
    vec3 timber=textureGrad(map,woodUV,gradU,gradV).rgb;
    vec2 relief=textureGrad(normalMap,woodUV,gradU,gradV).rg-.5;
    float satin=textureGrad(roughnessMap,woodUV,gradU,gradV).g;
    vec2 dist=(.5-abs(faceCoord))*plankSize;
    vec2 aa=max(.5*fwidth(plan),vec2(.00015));
    vec2 kerf=vec2(.00057,.0008);
    vec2 cut=max(vec2(0.),min(dist+aa,kerf)-max(dist-aa,-kerf))/(2.*aa);
    float joint=max(cut.x,cut.y);
    vec2 ease=sign(faceCoord)*(1.-smoothstep(kerf-aa,kerf+aa+.0019,dist))
      *(1.-cut)*min(vec2(1.),.0017/aa);
    // Flat sawn faces differ a little in colour, along-grain scattering
    // and pitch. Smooth the variation away below the projected board width.
    float tone=(lot.z-.5)*(1.-smoothstep(.025,.12,aa.x));
    diffuseColor.rgb*=timber*(vec3(1.14,1.49,1.87)+tone*vec3(.47,.59,.63))*(1.-.68*joint);
  `;
  const marble=`
    vec2 slabSize=vec2(1.45,.91);
    vec2 cut=roomPoint.xz/slabSize+vec2(.5,.17);
    vec2 slab=floor(cut);
    vec2 f=fract(cut)-.5;
    vec2 seed=fract(mat2(.296,.602,.783,.212)*slab+vec2(.31,.25));
    vec2 signUV=step(.5,seed)*2.-1.;
    vec2 metric=signUV*vec2(.428,.553);
    vec2 cutUV=roomPoint.xz*metric+seed;
    vec2 cutX=dFdx(roomPoint.xz)*metric,cutY=dFdy(roomPoint.xz)*metric;
    vec3 stone=textureGrad(map,cutUV,cutX,cutY).rgb;
    vec3 polish=textureGrad(normalMap,cutUV,cutX,cutY).rgb;
    if(stone.r<.025)stone=vec3(.60);
    if(polish.b<.008)polish=vec3(.5);
    vec2 dist=(.5-abs(f))*slabSize;
    vec2 aa=max(.53*fwidth(roomPoint.xz),vec2(.00035));
    vec2 gap=max(vec2(0.),min(dist+aa,vec2(.00145))-max(dist-aa,vec2(-.00145)))/(2.*aa);
    float joint=max(gap.x,gap.y);
    vec2 bevel=sign(f)*(1.-smoothstep(.00145-aa,.0045+aa,dist))*(1.-gap)*min(vec2(1.),.003/aa);
    float vein=dot(stone,vec3(.24,.56,.20))-.584;
    float fleck=polish.b-.5;
    float shade=clamp(1.+1.81*vein+.23*(seed.x-.5)+.17*fleck,.67,1.45);
    diffuseColor.rgb=vec3(.071,.080,.092)*shade*(1.-.74*joint);
  `;
  const wear=`
    // Soft traces of buffing in the moving highlight, faded out as a
    // pixel covers more than one fine stroke. Nothing is drawn over the art.
    vec2 buff=roomPoint.xz*2.97;
    vec2 sector=floor(buff);
    vec2 salt=fract(mat2(.724,.412,.284,.855)*sector);
    vec2 nearHub=fract(buff)-.5;
    vec2 arc=nearHub+.77*vec2(1.,salt.x-.5);
    float grain=length(arc);
    float swathe=1.-smoothstep(.16,.5,length(nearHub));
    float arcs=sin(grain*83.+salt.y*21.)*sin(grain*37.+salt.x*17.);
    float wear=arcs*swathe*(1.-smoothstep(.012,.036,fwidth(grain)));
  `;
  shader.fragmentShader=shader.fragmentShader
    .replace("#include <map_fragment>",wood?oak:(main?marble:"#include <map_fragment>")+wear)
    .replace("#include <roughnessmap_fragment>",wood?`
      float roughnessFactor=clamp(.31+.6*(roughness-.54)+.37*(satin-.5)+.078*tone
        +.36*joint+.047*abs(faceCoord.x),.17,.78);
    `:main?`
      float roughnessFactor=clamp(.245+.14*fleck+.090*seed.y+.36*joint+.055*wear,.18,.65);
    `:`
      #include <roughnessmap_fragment>
      float pore=sampledDiffuseColor.g-texture2D(map,vMapUv,1.3).g;
      roughnessFactor=clamp(roughnessFactor+.06*wear-.50*pore,.16,.62);
    `)
    .replace("#include <normal_fragment_maps>",wood?`
      vec2 slope=relief*flip*vec2(.29,-.19)+ease*.22;
      slope.x+=.0038*faceCoord.x+.004*(lot.y-.5);
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y));
    `:main?`
      vec2 slope=signUV*(polish.rg-.5)*.14+bevel*.34;
      normal=normalize(tbn*vec3(slope,1.));
    `:"#include <normal_fragment_maps>")
    .replace("#include <tonemapping_fragment>",`
      // Keep the floor mirror in the same shadow as its host surface.
      gl_FragColor.rgb*=.38+.62*smoothstep(.059,.38,${fitted?"inward":"join"});
      #include <tonemapping_fragment>
    `);
}

// Small shielded luminaires in the skirting, below even the lowest mount.
// The chamfer, recessed diffuser and shading lip project about 25 mm beyond
// the skirting. Keep all three in instance batches regardless of room length.
export function aisleLights(T,scene,w,l,study,theater){
  const count=study?Math.max(1,Math.round(2*l/2.95)):Math.ceil(2*l/3.75);
  const pitch=2*l/count,metal=[],dark=[],emitters=[];
  for(const side of [-1,1])for(let i=0;i<count;i++){
    const z=(i+.5)*pitch-l;
    const part=(list,d,y,a,b,c,r=0)=>list.push([side*(w-d),y,z,a,b,c,r*side]);
    part(dark,.087,.049,.013,.072,.206);
    part(metal,.095,.062,.006,.039,.194);
    part(metal,.101,.046,.012,.007,.194,-.29);
    part(emitters,.095,.036,.006,.012,.164);
    part(metal,.095,.020,.006,.007,.194);
  }
  const transform=new T.Object3D();
  function fit(parts,finish){
    const group=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(finish),parts.length);
    for(const [i,[x,y,z,a,b,c,r]] of parts.entries()){
      transform.position.set(x,y,z);
      transform.scale.set(a,b,c);
      transform.rotation.z=r;
      transform.updateMatrix();
      group.setMatrixAt(i,transform.matrix);
    }
    group.name="aisle-light";
    group.computeBoundingSphere();scene.add(group);
  }
  fit(metal,{color:0x886d4e,roughness:.38,metalness:.56});
  fit(dark,{color:0x261f18,roughness:.72});
  fit(emitters,{color:0xffe6ba,emissive:0xffdaa3,emissiveIntensity:theater?.76:1.68,roughness:.64});
  // Local throw of the nearest lamp. The beam fans out from the actual
  // 164 mm aperture. The louvre keeps it off the art and out of the eye.
  return point=>`
    float fromWall=max(0.,${(w-.098).toFixed(4)}-abs(${point}.x));
    float offAxis=abs(mod(${point}.z+${l.toFixed(4)},${pitch.toFixed(5)})-${(pitch*.5).toFixed(5)});
    float spread=.070+.74*fromWall;
    float fan=exp(-1.12*offAxis*offAxis/(spread*spread))/(1.+13.*fromWall*fromWall);
    float cutoffFan=smoothstep(.001,.064,fromWall)*(1.-smoothstep(.58,.98,fromWall));
    reflectedLight.indirectDiffuse+=diffuseColor.rgb*vec3(1.,.66,.33)*fan*cutoffFan*${theater?".72":"2.55"};
  `;
}
