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
      float contact=1.-exp(-footing*18.);
      float slotAO=.55+.45*smoothstep(.008,.147,soffit);
      float cornerAO=.60+.28*smoothstep(0.,.43,atCorner)+.12*smoothstep(0.,1.57,atCorner);
      float valance=exp(-soffit*2.02)*smoothstep(.037,.23,soffit);
      vec3 wallLight=warmLED*(valance*${study?"1.33":"2.62"}+.12*exp(-footing*1.7));
      ${study?`
        if(worldNormal.x>.6){
          float paneDist=max(0.,max(abs(roomPoint.y-2.085)-.895,
            abs(mod(roomPoint.z+${f(l)},${f(bayPitch)})-${f(bayPitch/2)})-${f(openingWidth/2)}));
          wallLight+=windowRGB*skyLevel*(.28+.63*exp(-paneDist*3.6));
          wallLight*=1.-.52*exp(-max(0.,1.19-roomPoint.y)*13.)*step(roomPoint.y,1.19);
        }
      `:`
        float along=abs(worldNormal.x)>.5?roomPoint.z:roomPoint.x;
        float span=abs(worldNormal.x)>.5?${f(l)}:${f(w)};
        float pitch=(2.*span-.8)/ceil((2.*span-.8)/2.46);
        float strip=mod(along+span-.4,pitch)-pitch*.5;
        float cone=.16+.51*soffit;
        float pool=exp(-1.65*strip*strip/(cone*cone))*smoothstep(.09,.9,soffit)/(1.+.31*soffit*soffit);
        wallLight+=vec3(1.,.89,.74)*pool*1.37;
        wallLight+=windowRGB*skyLevel*.19*exp(-abs(roomPoint.x-(${f(apertureX)}))*.22);
      `}
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*wallLight;
      float roomAO=(.46+.54*contact)*slotAO*cornerAO;
      reflectedLight.indirectDiffuse*=roomAO;
      reflectedLight.directDiffuse*=roomAO;
    `:ceiling?`
      float halo=exp(-inward*2.5)*(1.-exp(-inward*15.));
      reflectedLight.indirectDiffuse+=diffuseColor.rgb*warmLED*halo*1.38;
      ${study?"":`
        vec2 lightWell=max(vec2(0.),abs(roomPoint.xz-vec2(${f(apertureX)},0.))-vec2(${f(halfPaneX)},${f(halfPaneZ)}));
        float edgeDistance=length(lightWell);
        vec3 roofBounce=windowRGB*skyLevel*(.81*exp(-edgeDistance*1.4)+.23);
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
