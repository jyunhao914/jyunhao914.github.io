// R / G are baked tangent slopes, B is local pigment + cavity shade.
// Project in bind space so a turning body or flapping wing carries the relief.
export function dinoRelief(T,surfaces,textures,invalidate){
  const neutral=new T.DataTexture(new Uint8Array([128,128,186,255]),1,1);
  neutral.needsUpdate=true;
  textures.push(neutral);
  let disposed=false,started=false;
  neutral.addEventListener("dispose",()=>{disposed=true;});
  const maps={hide:{value:neutral},membrane:{value:neutral},plumage:{value:neutral}};
  const url=name=>new URL("./materials/dino-"+name+"?v=field141",import.meta.url);
  function load(){
    if(started||disposed)return;
    started=true;
    const loader=new T.TextureLoader();
    for(const kind of Object.keys(maps)){
      const texture=loader.load(url(kind+".webp").href,t=>{
        if(disposed)return;
        maps[kind].value=t;
        invalidate?.();
      },undefined,()=>{}); // Offline: retain the animal's base pigmentation.
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      textures.push(texture);
    }
    const tier=globalThis.matchMedia?.("(pointer:coarse)").matches?"lite":"full";
    fetch(url("occlusion-"+tier+".bin")).then(r=>r.ok?r.arrayBuffer():null).then(buffer=>{
      if(disposed||!buffer)return;
      const n=new DataView(buffer).getUint32(0,true);
      const index=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,n)));
      const ao=new Uint8Array(buffer,4+n);
      for(const [geometry,name] of surfaces){
        const colors=geometry.attributes.color;
        const [offset,count]=index[name]||[];
        if(!colors||colors.count!==count||offset+count>ao.length)continue;
        for(let i=0;i<count;i++){
          const light=ao[offset+i]/255;
          colors.setXYZ(i,light*colors.getX(i),light*colors.getY(i),light*colors.getZ(i));
        }
        colors.needsUpdate=true;
      }
      invalidate?.();
    }).catch(()=>{}); // Bakes are optional and never block movement or sound.
  }
  function apply(shader,species,wing){
    const feather=species==="deinonychus";
    shader.uniforms.dinoMap=wing?maps.membrane:feather?maps.plumage:maps.hide;
    shader.uniforms.dinoScale={value:feather?3.14:wing?.8:species==="brachiosaurus"?1.86:2.34};
    shader.uniforms.dinoWing={value:wing?1:0};
    const varyings="varying vec3 dinoRest,dinoBlend;varying float dinoYoung;\n";
    shader.vertexShader=varyings+`
      #ifdef HAS_PATAGIUM
        attribute vec3 wingRest;
      #endif
    `+shader.vertexShader.replace("#include <begin_vertex>",`
      #include <begin_vertex>
      #ifdef HAS_PATAGIUM
        dinoRest=wingRest;
      #else
        dinoRest=position;
      #endif
      // Individual size is constant through articulation. Offset the
      // pigment pattern of smaller animals so siblings do not match.
      dinoYoung=clamp(1.-length(modelMatrix[0].xyz),0.,.6);
      vec3 weights=normal*normal;
      dinoBlend=weights*weights;
    `);
    shader.fragmentShader=varyings+`
      uniform sampler2D dinoMap;
      uniform float dinoScale,dinoWing;
    `+shader.fragmentShader.replace("#include <normal_fragment_maps>",`
      #include <normal_fragment_maps>
      vec3 blendD=dinoBlend/max(.0001,dot(dinoBlend,vec3(1.)));
      vec3 posD=dinoRest*dinoScale;
      vec3 sX=texture2D(dinoMap,posD.zy).rgb;
      vec3 sY=texture2D(dinoMap,posD.xz).rgb;
      vec3 sZ=texture2D(dinoMap,posD.xy).rgb;
      float cavityD=dot(vec3(sX.b,sY.b,sZ.b),blendD);
      // A broad, low contrast wash breaks the repeat of the fine scales.
      // Keep its larger pigment patches aligned to the underlying muscles.
      vec2 pigmentUV=posD.xy+vec2(.73,-.6)*posD.z;
      float patchD=texture2D(dinoMap,pigmentUV*.105+vec2(.7,.46)*dinoYoung).b-.69;
      float bandD=texture2D(dinoMap,pigmentUV*.037+vec2(.1,1.3)*dinoYoung).b-.69;
      diffuseColor.rgb*=vec3(1.)+vec3(.29,.079,-.14)*dinoYoung;
      diffuseColor.rgb*=clamp(1.+(.57+.61*dinoYoung)*bandD,.65,1.32);
      float toneD=dot(diffuseColor.rgb,vec3(.3,.58,.12));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(toneD),.155);
      diffuseColor.rgb*=clamp(.94+.94*(cavityD-.70)+.53*patchD,.32,1.29);
      roughnessFactor=clamp(roughnessFactor-.115+.34*(.70-cavityD),.5,.96);
      // Pull the bind-space slope through the live pose's screen derivatives.
      vec3 slopeD=blendD.x*vec3(0.,sX.g-.5,sX.r-.5)
                 +blendD.y*vec3(sY.r-.5,0.,sY.g-.5)
                 +blendD.z*vec3(sZ.r-.5,sZ.g-.5,0.);
      // Coarser overlapping scutes and skin folds on leathery hides.
      // Pull both scales through the same bind-space projection, so
      // neither shifts as the shoulder moves. No extra texture or draw.
      if(dinoScale>1.5&&dinoScale<2.6){
        vec3 coarseD=posD*vec3(.185,.251,.207)+.026*bandD;
        vec3 gX=texture2D(dinoMap,coarseD.zy).rgb;
        vec3 gY=texture2D(dinoMap,coarseD.xz).rgb;
        vec3 gZ=texture2D(dinoMap,coarseD.xy).rgb;
        float foldD=dot(vec3(gX.b,gY.b,gZ.b),blendD)-.71;
        float wearD=smoothstep(.04,.23,foldD+patchD*.61);
        diffuseColor.rgb*=clamp(.953+1.13*foldD+.27*bandD,.52,1.29);
        diffuseColor.rgb+=vec3(.026,.022,.015)*wearD*smoothstep(.015,.09,toneD);
        slopeD+=.54*(blendD.x*vec3(0.,gX.g-.5,gX.r-.5)
                    +blendD.y*vec3(gY.r-.5,0.,gY.g-.5)
                    +blendD.z*vec3(gZ.r-.5,gZ.g-.5,0.));
      }
      vec3 dxD=dFdx(-vViewPosition),dyD=dFdy(-vViewPosition);
      vec3 duD=cross(dyD,normal),dvD=cross(normal,dxD);
      float detD=dot(dxD,duD);
      vec3 nD=duD*dot(dFdx(dinoRest),slopeD)+dvD*dot(dFdy(dinoRest),slopeD);
      normal=normalize(normal+1.09*sign(detD)*nD/max(abs(detD),1e-9));
    `).replace("#include <lights_fragment_end>",`
      #include <lights_fragment_end>
      reflectedLight.indirectDiffuse+=dinoWing*gardenAmbient*diffuseColor.rgb*
        vec3(.38,.18,.09)*(1.-.7*abs(dot(normal,normalize(vViewPosition))));
    `);
  }
  return {load,apply};
}
