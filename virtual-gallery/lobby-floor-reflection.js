// The stone sees the same room as the visitor. Mirror only views from inside
// the hall and clip at the real floor, keeping objects below the slab out.
export function createFloorReflection(T,renderer,scene,floor,invalidate,{
  strength=1,name="reception-stone-reflection",maxSize=590,edgeFade=0
}={}){
  if(!floor)return null;
  const mirror=new T.PerspectiveCamera(),target=new T.WebGLRenderTarget(1,1,{
    depthBuffer:true,stencilBuffer:false,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter
  });
  target.texture.name=name;
  mirror.name=name+"-camera";
  const textureMatrix=new T.Matrix4(),size=new T.Vector2(),pixel=new T.Vector2(),look=new T.Vector3(),up=new T.Vector3();
  const plane=new T.Plane(),normal=new T.Vector3(0,1,0),point=new T.Vector3(0,.006,0);
  const clip=new T.Vector4(),q=new T.Vector4(),enabled={value:0},level={value:0};
  const bounds=new T.Box3().setFromObject(floor);
  const edgeBounds=new T.Vector4(bounds.min.x,bounds.min.z,bounds.max.x,bounds.max.z);
  const material=floor.material,compile=material.onBeforeCompile,originalKey=material.customProgramCacheKey.bind(material);
  const key=originalKey();
  material.customProgramCacheKey=()=>key+"-polished-stone41";
  material.onBeforeCompile=function(shader,r){
    compile.call(this,shader,r);
    Object.assign(shader.uniforms,{floorMirror:{value:target.texture},floorProjection:{value:textureMatrix},
      reflectionPixel:{value:pixel},mirrorLevel:level,reflectionEnabled:enabled,reflectionStrength:{value:strength},
      floorEdgeBounds:{value:edgeBounds},floorEdgeFade:{value:edgeFade}});
    shader.vertexShader="uniform mat4 floorProjection; varying vec4 floorImage; varying vec3 floorPoint;\n"+shader.vertexShader.replace("#include <project_vertex>",
      "#include <project_vertex>\nvec4 reflectiveWorldPoint=modelMatrix*vec4(transformed,1.);\nfloorImage=floorProjection*reflectiveWorldPoint;\nfloorPoint=reflectiveWorldPoint.xyz;");
    shader.fragmentShader="uniform sampler2D floorMirror; uniform vec2 reflectionPixel; uniform float mirrorLevel,reflectionEnabled,reflectionStrength,floorEdgeFade; uniform vec4 floorEdgeBounds; varying vec4 floorImage; varying vec3 floorPoint;\n"+
      shader.fragmentShader.replace("#include <opaque_fragment>",`
        vec2 projected=floorImage.xy/max(.0001,floorImage.w);
        if(reflectionEnabled>.5 && abs(floorPoint.y-mirrorLevel)<.05 && floorImage.w>0. && all(greaterThan(projected,vec2(0.))) && all(lessThan(projected,vec2(1.)))){
          float facing=clamp(dot(normal,normalize(vViewPosition)),0.,1.);
          // Combine prefiltered reflection levels instead of ghosting five
          // sharp duplicates of the directory, lettering and spotlights.
          float lod=clamp(.05+roughnessFactor*4.85+facing*.26+min(.69,floorImage.w*.044),.75,4.3);
          vec2 blur=reflectionPixel*exp2(lod)*vec2(.52,.93);
          vec3 nWorldFloor=inverseTransformDirection(normal,viewMatrix);
          projected+=clamp(nWorldFloor.xz,vec2(-.16),vec2(.16))*blur*3.6;
          vec3 field=textureLod(floorMirror,projected,lod).rgb*.5;
          field+=(textureLod(floorMirror,projected+blur*vec2(.32,1.),lod).rgb+
                  textureLod(floorMirror,projected-blur*vec2(.32,1.),lod).rgb)*.25;
          float fresnel=(.05+.49*pow(1.-facing,4.))*(1.-.78*roughnessFactor)*reflectionStrength;
          vec2 edge=min(floorPoint.xz-floorEdgeBounds.xy,floorEdgeBounds.zw-floorPoint.xz);
          float contact=floorEdgeFade>0. ? smoothstep(.035,floorEdgeFade,min(edge.x,edge.y)) : 1.;
          outgoingLight=mix(outgoingLight,field,min(.76,fresnel*contact));
        }
        #include <opaque_fragment>`);
  };
  material.needsUpdate=true;
  let last=-Infinity,pending=0,forceNext=false;
  function render(camera,inside,now,height=0){
    enabled.value=Number(inside);
    if(!inside){clearTimeout(pending);pending=0;forceNext=false;return false;}
    // Texture loads, the last step of a walk and the final card transition may
    // arrive inside the rate limit. Always capture their settled state once.
    if(!forceNext && level.value===height && now-last<28){
      if(invalidate && !pending)pending=setTimeout(()=>{pending=0;forceNext=true;invalidate();},Math.ceil(29-(now-last)));
      return false;
    }
    clearTimeout(pending);pending=0;forceNext=false;last=now;
    renderer.getSize(size);
    const scale=Math.min(.46,maxSize/Math.max(size.x,size.y)),w=Math.max(2,Math.round(size.x*scale)),h=Math.max(2,Math.round(size.y*scale));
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
    const original=renderer.getRenderTarget(),visible=floor.visible;
    floor.visible=false;
    try{renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,mirror);}
    finally{renderer.setRenderTarget(original);floor.visible=visible;}
    return true;
  }
  return {render,dispose(){clearTimeout(pending);target.dispose();}};
}
