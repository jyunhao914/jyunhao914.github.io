// The stone sees the same room as the visitor. Mirror only views from inside
// the hall and clip at the real floor, keeping objects below the slab out.
export function createFloorReflection(T,renderer,scene,floor,invalidate,{
  strength=1,name="reception-stone-reflection",maxSize=590,edgeFade=0,extensions=[]
}={}){
  if(!floor)return null;
  const granite=floor.material.name==="lobby-polished-black-stone";
  // The garden and recessed lamps can be several stops brighter than
  // the room. Prefilter in linear light before applying the eye exposure.
  const hdr=granite&&renderer.extensions.has("EXT_color_buffer_float");
  const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,depthBuffer:true,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
  });
  if(granite){
    const gl=renderer.getContext();
    // Resolve subpixel strips (under-seat lamps, bronze reveals) before
    // building the mip chain so their light cannot flicker between texels.
    const supported=format=>gl.getInternalformatParameter(gl.RENDERBUFFER,format,gl.SAMPLES)||[];
    const samples=supported(hdr?gl.RGBA16F:gl.RGBA8);
    const depthSamples=supported(gl.DEPTH_COMPONENT24);
    target.samples=samples.find(x=>x<=4&&depthSamples.includes(x))||0;
  }
  // Reuse the mirror pass' depth attachment. WebGL2 can sample it without
  // rendering a second depth pass or keeping a separate depth renderbuffer.
  const depth=new T.DepthTexture(1,1,T.UnsignedIntType);
  depth.name=name+"-depth";
  depth.minFilter=depth.magFilter=T.NearestFilter;
  target.depthTexture=depth;
  target.texture.name=name;
  mirror.name=name+"-camera";
  const textureMatrix=new T.Matrix4(),size=new T.Vector2(),pixel=new T.Vector2(),look=new T.Vector3(),up=new T.Vector3();
  const plane=new T.Plane(),normal=new T.Vector3(0,1,0),point=new T.Vector3(0,.006,0);
  const clip=new T.Vector4(),q=new T.Vector4(),enabled={value:0},level={value:0};
  const bounds=new T.Box3().setFromObject(floor);
  const focal={value:1};
  // Adjacent coplanar finishes see the same reflected rays. Fit their
  // response separately while sharing the camera, colour and depth pass.
  const receivers=[],seen=new Set();
  function install(floor,bounds,strength,edgeFade){
    if(seen.has(floor.material))return;
    seen.add(floor.material);
    const edgeBounds=new T.Vector4(bounds.min.x,bounds.min.z,bounds.max.x,bounds.max.z);
    const material=floor.material,compile=material.onBeforeCompile,originalKey=material.customProgramCacheKey;
    const granite=material.name==="lobby-polished-black-stone";
    const key=originalKey.call(material);
    material.customProgramCacheKey=()=>key+(granite?"-polished-granite162":"-polished-stone-depth42");
    material.onBeforeCompile=function(shader,r){
      compile.call(this,shader,r);
      Object.assign(shader.uniforms,{floorMirror:{value:target.texture},floorProjection:{value:textureMatrix},
        floorMirrorDepth:{value:depth},floorInverseProjection:{value:mirror.projectionMatrixInverse},
        floorFocalPixels:focal,reflectionPixel:{value:pixel},mirrorLevel:level,reflectionEnabled:enabled,reflectionStrength:{value:strength},
        floorEdgeBounds:{value:edgeBounds},floorEdgeFade:{value:edgeFade}});
      shader.vertexShader="uniform mat4 floorProjection; varying vec4 floorImage; varying vec3 floorPoint;\n"+shader.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\nvec4 reflectiveWorldPoint=modelMatrix*vec4(transformed,1.);\nfloorImage=floorProjection*reflectiveWorldPoint;\nfloorPoint=reflectiveWorldPoint.xyz;");
      shader.fragmentShader=`
        uniform highp sampler2D floorMirrorDepth;
        uniform highp mat4 floorInverseProjection;
        ${granite?"uniform mat4 floorProjection;":""}
        uniform float floorFocalPixels;
        uniform sampler2D floorMirror;
        uniform vec2 reflectionPixel;
        uniform float mirrorLevel,reflectionEnabled,reflectionStrength,floorEdgeFade;
        uniform vec4 floorEdgeBounds;
        varying vec4 floorImage;
        varying vec3 floorPoint;
      `+
        shader.fragmentShader.replace("#include <opaque_fragment>",`
          vec2 projected=floorImage.xy/max(.0001,floorImage.w);
          if(reflectionEnabled>.5 && abs(floorPoint.y-mirrorLevel)<.05 && floorImage.w>0. && all(greaterThan(projected,vec2(0.))) && all(lessThan(projected,vec2(1.)))){
            float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
            // Ray cone starts on the stone, not at the mirror camera. Contact
            // points remain sharp. Penumbra grows with the reflected path
            // length and is projected back to texture pixels at the hit depth.
            vec2 depthUV=(floor(projected/reflectionPixel)+.5)*reflectionPixel;
            float zMirror=textureLod(floorMirrorDepth,depthUV,0.).r;
            #ifdef USE_LOGARITHMIC_DEPTH_BUFFER
              // The long gallery stores log2(1 + clip.w) instead of NDC z.
              float zHit=exp2(2.*zMirror/logDepthBufFC)-1.;
            #else
              // In the lobby the near plane is oblique. Use the texel centre
              // and the actual inverse, not a perspective near/far shortcut.
              vec4 hit=floorInverseProjection*vec4(depthUV*2.-1.,2.*zMirror-1.,1.);
              float zHit=-hit.z/max(hit.w,1.e-6);
            #endif
            float pathFraction=zMirror>=1. ? 1. : clamp(1.-floorImage.w/max(zHit,.001),0.,1.);
            float cone=roughnessFactor*roughnessFactor*(.58+.32*facing);
            float radius=floorFocalPixels*cone*pathFraction;
            float lod=clamp(.5*log2(1.+radius*radius),0.,4.65);
            vec2 blur=reflectionPixel*exp2(lod)*vec2(.52,.93);
            vec3 nWorldFloor=inverseTransformDirection(normal,viewMatrix);
            ${granite?`
            // The incident ray at the stone and the straight ray from the
            // mirrored eye coincide after reflecting off a level surface.
            // Trace the difference to the hit, then do the perspective divide.
            // Normals belong to the building, even as the visitor turns.
            vec3 incident=normalize(floorPoint-cameraPosition);
            vec3 levelRay=reflect(incident,vec3(0.,1.,0.));
            vec3 deviation=reflect(incident,nWorldFloor)-levelRay;
            vec4 shift=floorProjection*vec4(deviation*pathFraction,0.);
            float depth=(floorProjection*vec4(levelRay,0.)).w;
            projected+=clamp((shift.xy-projected*shift.w)/max(.12,depth+shift.w),vec2(-.012),vec2(.012));
            `:`
            projected+=clamp(nWorldFloor.xz,vec2(-.16),vec2(.16))*blur*3.6;
            `}
            ${granite?`
            // A circular cone about the facet normal projects to an
            // ellipse about the reflected ray. The short axis contracts at
            // grazing angles. Follow camera roll instead of smearing the
            // reflection along a fixed screen diagonal.
            vec2 axis=normal.xy;
            axis*=inversesqrt(max(.00001,dot(axis,axis)));
            float minor=mix(.41,1.,facing);
            float narrowLod=clamp(.5*log2(1.+radius*radius*minor*minor),0.,4.65);
            vec2 reach=axis*reflectionPixel*(.68*radius)*sqrt(max(0.,1.-minor*minor));
            vec3 field=textureLod(floorMirror,projected,narrowLod).rgb*.46;
            field+=(textureLod(floorMirror,projected+reach,narrowLod).rgb+
                    textureLod(floorMirror,projected-reach,narrowLod).rgb)*.27;
            // Dielectric Fresnel for silicate stone, IOR 1.54. Suppress
            // coherent reflection at matte joints and retain a broad lobe
            // on the less polished grains.
            const float indexStone=1.54;
            float trans=sqrt(indexStone*indexStone-1.+facing*facing);
            float rs=(facing-trans)/(facing+trans);
            float rp=(indexStone*indexStone*facing-trans)/(indexStone*indexStone*facing+trans);
            float fresnel=.5*(rs*rs+rp*rp)*reflectionStrength;
            fresnel*=1.-.62*roughnessFactor;
            fresnel*=1.-.83*smoothstep(.30,.68,roughnessFactor);
            `:`
            vec3 field=textureLod(floorMirror,projected,lod).rgb*.5;
            field+=(textureLod(floorMirror,projected+blur*vec2(.32,1.),lod).rgb+
                    textureLod(floorMirror,projected-blur*vec2(.32,1.),lod).rgb)*.25;
            // Slightly stronger grazing response at the foot of furniture.
            float fresnel=(.05+.49*pow(1.-facing,4.))*(1.-.78*roughnessFactor)*reflectionStrength;
            fresnel*=1.+.48*(1.-smoothstep(.0,.16,pathFraction));
            `}
            vec2 edge=min(floorPoint.xz-floorEdgeBounds.xy,floorEdgeBounds.zw-floorPoint.xz);
            float contact=floorEdgeFade>0. ? smoothstep(.035,floorEdgeFade,min(edge.x,edge.y)) : 1.;
            outgoingLight=mix(outgoingLight,field,min(.76,fresnel*contact));
          }
          #include <opaque_fragment>`);
    };
    material.needsUpdate=true;
    receivers.push({material,compile,originalKey});
  }
  install(floor,bounds,strength,edgeFade);
  for(const {surface,strength:gain=1,edgeFade:fade=0} of extensions){
    if(!surface)continue;
    surface.updateWorldMatrix(true,false);
    install(surface,new T.Box3().setFromObject(surface),gain,fade);
  }
  // Far outside the entrance the actual floor subtends only a narrow
  // strip of the reflection buffer. Bound it in clip space, including
  // the rough stone's distortion, blur taps and coarsest mip footprint.
  // A wet forecourt can borrow the lobby image without a second render.
  // Unbind the sampler inside this mirror pass, including when scissoring.
  const pavement={rainImage:{value:null},rainProjection:{value:textureMatrix},rainWeight:{value:0}};
  const aperture=new T.Matrix4(),corner=new T.Vector4();
  function reflectedArea(w,h,height){
    mirror.userData.floorAperture=null;
    let x0=1,x1=-1,y0=1,y1=-1;
    for(const x of [bounds.min.x,bounds.max.x])for(const z of [bounds.min.z,bounds.max.z]){
      corner.set(x,height,z,1).applyMatrix4(mirror.matrixWorldInverse).applyMatrix4(mirror.projectionMatrix);
      // A plane crossing the eye can wrap around the viewport.
      if(corner.w<=.1)return;
      const u=corner.x/corner.w,v=corner.y/corner.w;
      x0=Math.min(x0,u);x1=Math.max(x1,u);y0=Math.min(y0,v);y1=Math.max(y1,v);
    }
    const dx=.03+128/w,dy=.03+128/h;
    x0=Math.max(-1,x0-dx);x1=Math.min(1,x1+dx);
    y0=Math.max(-1,y0-dy);y1=Math.min(1,y1+dy);
    if(x1<=x0||y1<=y0||(x1-x0)*(y1-y0)>3.8)return;
    mirror.userData.floorAperture=aperture.set(
      2/(x1-x0),0,0,-(x1+x0)/(x1-x0),
      0,2/(y1-y0),0,-(y1+y0)/(y1-y0), 0,0,1,0, 0,0,0,1);
  }
  let last=-Infinity,pending=0,forceNext=false,disposed=false;
  function render(camera,inside,now,height=0,interval=28){
    if(disposed)return false;
    enabled.value=Number(inside);
    pavement.rainWeight.value=inside && !height && pavement.rainImage.value ? 1 : 0;
    if(!inside){clearTimeout(pending);pending=0;forceNext=false;return false;}
    // Texture loads, the last step of a walk and the final card transition may
    // arrive inside the rate limit. Always capture their settled state once.
    if(!forceNext && level.value===height && now-last<interval){
      if(invalidate && !pending)pending=setTimeout(()=>{pending=0;forceNext=true;invalidate();},Math.ceil(interval+1-(now-last)));
      return false;
    }
    clearTimeout(pending);pending=0;forceNext=false;last=now;
    renderer.getSize(size);
    const scale=Math.min(granite?.64:.46,maxSize/Math.max(size.x,size.y)),w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale));
    if(target.width!==w||target.height!==h)target.setSize(w,h);
    pixel.set(1/w,1/h);
    // Only the visible landing needs a reflection buffer.
    level.value=height;point.y=height+.006;
    mirror.position.copy(camera.position);mirror.position.y=2*height-mirror.position.y;
    camera.getWorldDirection(look);look.y=-look.y;look.add(mirror.position);
    up.set(0,1,0).applyQuaternion(camera.quaternion);up.y=-up.y;
    mirror.layers.mask=camera.layers.mask;
    mirror.up.copy(up);mirror.lookAt(look);mirror.updateMatrixWorld();
    mirror.far=camera.far;mirror.near=camera.near;mirror.projectionMatrix.copy(camera.projectionMatrix);
    textureMatrix.set(.5,0,0,.5,0,.5,0,.5,0,0,.5,.5,0,0,0,1)
      .multiply(mirror.projectionMatrix).multiply(mirror.matrixWorldInverse);
    plane.setFromNormalAndCoplanarPoint(normal,point).applyMatrix4(mirror.matrixWorldInverse);
    clip.set(plane.normal.x,plane.normal.y,plane.normal.z,plane.constant);
    const m=mirror.projectionMatrix.elements;
    q.set((Math.sign(clip.x)+m[8])/m[0],(Math.sign(clip.y)+m[9])/m[5],-1,(1+m[10])/m[14]);
    clip.multiplyScalar(2/clip.dot(q));m[2]=clip.x;m[6]=clip.y;m[10]=clip.z+1-.001;m[14]=clip.w;
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    if(granite)reflectedArea(w,h,height);
    focal.value=.5*h*Math.abs(m[5]);
    // Other landings may share the polished material. Hide all its users
    // while the bound colour and depth attachments are being written.
    const original=renderer.getRenderTarget();
    for(const slot of receivers){
      slot.visible=slot.material.visible;
      slot.material.visible=false;
    }
    pavement.rainImage.value=null;
    pavement.rainWeight.value=0;
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);}
    finally{
      renderer.setRenderTarget(original);
      for(const slot of receivers)slot.material.visible=slot.visible;
    }
    pavement.rainImage.value=target.texture;
    pavement.rainWeight.value=height?0:1;
    return true;
  }
  return {render,pavement,withoutMirror(draw){
    const state=enabled.value;
    enabled.value=0;
    try{return draw();}
    finally{enabled.value=state;}
  },dispose(){
    if(disposed)return;
    disposed=true;clearTimeout(pending);
    enabled.value=0;
    // Three releases the depth texture owned by this target on resize and
    // disposal. Release the material's references as well if it is reused.
    pavement.rainImage.value=null;pavement.rainWeight.value=0;
    target.dispose();
    for(const {material,compile,originalKey} of receivers){
      material.onBeforeCompile=compile;
      material.customProgramCacheKey=originalKey;
      // The renderer caches onBeforeCompile uniforms by material AND shader
      // key. Clear that cache before the same floor receives a new mirror,
      // otherwise it can re-upload the previous target's depth attachment.
      material.dispose();
      material.needsUpdate=true;
    }
  }};
}
