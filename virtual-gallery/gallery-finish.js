// The perimeter light hides behind a thin return. All runs sit clear of the
// picture rail, suspended track and works, even on a very long exhibition wall.
export function architecturalTrim(T,scene,w,l,h,study,aperture){
  const batches=new Map(),matrix=new T.Matrix4();
  const bronze={color:0x827059,roughness:.39,metalness:.56};
  const slot={color:0x302d2b,roughness:.7,metalness:.22};
  const lip={color:study?0xae9e85:0x9c9589,roughness:.79};
  const lamp={color:0xe0d5ba,roughness:.85,emissive:0xffdab0,emissiveIntensity:1.57};
  function block(m,x,y,z,a,b,c){
    if(!batches.has(m))batches.set(m,[]);
    batches.get(m).push([x,y,z,a,b,c]);
  }
  for(const side of [-1,1])for(const ends of [true,false]){
    const span=ends?w:l,across=ends?l:w;
    function run(m,reach,y,width,height,halfLength,offset=0){
      const d=side*(across-reach);
      if(ends)block(m,offset,y,d,halfLength*2,height,width);
      else block(m,d,y,offset,width,height,halfLength*2);
    }
    // A proud cap over the dark plinth and a fine brass fillet below.
    run(bronze,.080,.076,.012,.006,span-.086);
    run(slot,.078,.011,.018,.014,span-.086);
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
  if(!study){
    const {x,z,a,b}=aperture;
    // Pale plaster returns catch daylight around the dark laminated frame.
    for(const s of [-1,1]){
      block(lip,x+s*(a+.078),h-.13,z,.11,.14,2*b+.26);
      block(bronze,x+s*(a+.03),h-.197,z,.018,.012,2*b+.06);
      block(lip,x,h-.13,z+s*(b+.078),2*a+.043,.14,.11);
      for(const t of [-1,1])for(let i=0;i<9;i++){
        block(slot,s*w*.28,h-.062,t*(l-.86)+.023*i,.56,.005,.012);
      }
    }
  }
  for(const [finish,parts] of batches){
    const batch=new T.InstancedMesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial(finish),parts.length);
    batch.name="exhibition-trim";
    for(const [i,[x,y,z,a,b,c]] of parts.entries())batch.setMatrixAt(i,matrix.makeScale(a,b,c).setPosition(x,y,z));
    batch.computeBoundingSphere();scene.add(batch);
  }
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
    vec3 warmLED=vec3(1.,.792,.57);
    ${wall?`
      float atCorner=max(0.,corner-.061);
      float contact=1.-.54*exp(-footing*24.)-.46*exp(-footing*3.25);
      float slotAO=1.-.81*exp(-soffit*9.5);
      float cornerAO=1.-.29*exp(-atCorner*8.1)-.24*exp(-atCorner*1.47);
      float valance=exp(-soffit*3.7)*smoothstep(.022,.138,soffit);
      vec3 wallLight=warmLED*(valance*${study?"1.8":"2.4"}+.076*exp(-footing*1.7));
      ${study?`
        if(worldNormal.x>.6){
          vec2 paneDelta=vec2(abs(mod(roomPoint.z+${f(l)},${f(bayPitch)})-${f(bayPitch/2)})-${f(openingWidth/2)},
                              abs(roomPoint.y-2.085)-.895);
          float paneDist=length(max(paneDelta,vec2(0.)));
          float jamb=1.-smoothstep(-.14,.11,paneDelta.x);
          float belowSill=max(0.,1.19-roomPoint.y);
          float sillOcclusion=1.-.74*jamb*step(roomPoint.y,1.19)*exp(-belowSill*16.);
          float windowWash=(.26+.78*exp(-paneDist*4.7))*(1.-.52*jamb*step(roomPoint.y,1.19)*exp(-belowSill*3.3));
          wallLight+=windowRGB*skyLevel*windowWash;
          reflectedLight.indirectDiffuse*=sillOcclusion;
          wallLight*=sillOcclusion;
        }else{
          float rebate=max(0.,roomPoint.x+${f(w)});
          float paneBounce=exp(-rebate*.44)*exp(-abs(roomPoint.y-2.29)*.84);
          wallLight+=windowRGB*skyLevel*(.033+.82*paneBounce);
          reflectedLight.indirectDiffuse*=.76;
        }
      `:`
        float along=abs(worldNormal.x)>.5?roomPoint.z:roomPoint.x;
        float span=abs(worldNormal.x)>.5?${f(l)}:${f(w)};
        float pitch=(2.*span-.8)/ceil((2.*span-.8)/2.46);
        float strip=mod(along+span-.4,pitch)-pitch*.5;
        float cone=.13+.66*soffit;
        float pool=exp(-1.36*strip*strip/(cone*cone))*smoothstep(.23,1.06,soffit)/(1.+.31*soffit*soffit);
        wallLight+=vec3(1.,.91,.83)*(.92*pool+.035);
        vec2 skylight=vec2(${f(apertureX)}-roomPoint.x,clamp(roomPoint.z,-${f(halfPaneZ)},${f(halfPaneZ)})-roomPoint.z);
        vec3 skylightRay=vec3(skylight.x,soffit+.19,skylight.y);
        float skyProjection=max(0.,dot(worldNormal,normalize(skylightRay)));
        wallLight+=windowRGB*skyLevel*(.047+skyProjection*1.44/(1.+.113*dot(skylightRay,skylightRay)));
      `}
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*wallLight;
      float roomAO=(.37+.63*contact)*slotAO*cornerAO;
      reflectedLight.indirectDiffuse*=roomAO;
      reflectedLight.directDiffuse*=roomAO;
    `:ceiling?`
      float halo=exp(-inward*2.5)*(1.-exp(-inward*15.));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmLED*halo*.69;
      ${study?`
        vec4 toRail=abs(vec4(roomPoint.zx,-roomPoint.zx)+vec2(${f(l-2.13)},${f(w-2.13)}).xyxy);
        float shade=min(1.,dot(activeTracks,exp(-toRail*10.7)));
        float bayCenter=mod(roomPoint.z+${f(l)},${f(bayPitch)})-${f(bayPitch/2)};
        float fromGlass=max(0.,roomPoint.x+${f(w)});
        float bounceMask=exp(-fromGlass*.91)*(1.-smoothstep(.5,1.82,abs(bayCenter))*.58);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRGB*skyLevel*bounceMask*.74;
        reflectedLight.indirectDiffuse*=1.-shade*.54;
      `:`
        vec2 lightWell=max(vec2(0.),abs(roomPoint.xz-vec2(${f(apertureX)},0.))-vec2(${f(halfPaneX)},${f(halfPaneZ)}));
        float edgeDistance=length(lightWell);
        vec3 roofBounce=windowRGB*skyLevel*(1.12*exp(-edgeDistance*1.1)+.16);
        vec2 seamPosition=abs(fract(roomPoint.xz/vec2(1.6,2.1)+.5)-.5)*vec2(1.6,2.1);
        float seam=min(seamPosition.x,seamPosition.y);
        float filterWidth=max(.002,fwidth(seam));
        float joint=(1.-smoothstep(0.,.002+filterWidth,seam))*min(.42,.0012/filterWidth);
        reflectedLight.indirectDiffuse+=diffuseColor.rgb*(roofBounce+vec3(.15,.13,.109));
        reflectedLight.indirectDiffuse*=1.-joint;
      `}
    `:`
      float seamAO=.31+.69*smoothstep(.012,.38,inward);
      reflectedLight.indirectDiffuse*=seamAO;
      reflectedLight.directDiffuse*=seamAO;
      reflectedLight.indirectSpecular*=seamAO;
      reflectedLight.directSpecular*=seamAO;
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
    float grit=clamp(1.62*sand+.93*lime,-.21,.18);
    diffuseColor.rgb=diffuse*(${wall?".808+grit":".76+.48*grit"});
  `;
  const relief=`
    vec2 coatSlope=texture2D(normalMap,vNormalMapUv).xy-vec2(.5078);
    vec2 baseSlope=texture2D(normalMap,undercoatUV).xy-vec2(.5078);
    vec2 slopes=coatSlope*3.28+baseSlope*coatTurn*2.11;
    normal=normalize(tbn*vec3(slopes,1.0));
    // Preserve the full roughness range selected in the studio.
    roughnessFactor=clamp(roughnessFactor+.49*lime-.29*sand${custom?",.05,1.":"-.065,.62,.94"});
  `;
  shader.fragmentShader=shader.fragmentShader
    .replace("#include <map_fragment>",aggregate)
    .replace("#include <normal_fragment_maps>",relief);
  if(!wall)return;

  // Use the actual track heads, colour, aim and decay supplied by Three.
  // The larger optical skirt is the spill around each beam on plaster.
  // Use the existing light loop so changing a work never needs another pass.
  const beams=T.ShaderChunk.lights_pars_begin.replace(
    /float spotAttenuation = getSpotAttenuation\([^;]+;/,
    `float radiusSquared=max(0.,1.-angleCos)/max(.001,1.-spotLight.coneCos);
     float spotAttenuation=(2.13*exp(-2.27*radiusSquared)+.26*exp(-.777*radiusSquared))
       *smoothstep(.0,.58,angleCos);`);
  shader.fragmentShader=shader.fragmentShader
    .replace("#include <lights_pars_begin>",beams)
    .replace("#include <aomap_fragment>",`
      #include <aomap_fragment>
      float graze=1.-saturate(dot(normal,normalize(vViewPosition)));
      // Eggshell paint has a soft specular tail at grazing angles.
      vec3 sheen=(reflectedLight.indirectDiffuse+reflectedLight.directDiffuse)*(.42*graze*graze);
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
      float rim=throughGlass*exp(-toVault*.68);
      float apron=exp(-fromBase*1.65);
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*(vec3(1.,.83,.63)*(.09+.088*apron)
          +windowRGB*skyLevel*(.067+.69*rim));
      reflectedLight.indirectDiffuse*=vaultAO;
      reflectedLight.directDiffuse*=vaultAO;
    `:`
      float vaultAO=(1.-.44*exp(-max(0.,edge.y-.062)*5.))*(1.-.33*exp(-max(0.,edge.x-.062)*4.));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*windowRGB*skyLevel*(.065+.77*throughGlass);
      reflectedLight.indirectDiffuse*=vaultAO;
    `}
  `;
}
