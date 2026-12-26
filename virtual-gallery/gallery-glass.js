import * as T from "./vendor/three.module.js";

const windows=new WeakMap();

// One west-facing image for all lights of a window. Keep the weather layer
// outside the reflection so beads, seals and the reveal stay on the pane.
export function roomGlass(material,width,depth,height){
  const uniforms={
    westView:{value:null},westBox:{value:new T.Vector4()},westEye:{value:new T.Vector3()},
    westRoom:{value:new T.Vector3(width,height,depth)},westStrength:{value:0},
  };
  windows.set(material,uniforms);
  material.customProgramCacheKey=()=>"garden-laminate";
  material.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms);
    shader.vertexShader="varying vec3 windowPoint;\n"+shader.vertexShader.replace(
      "#include <project_vertex>",`#include <project_vertex>
        vec4 panePoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          panePoint=instanceMatrix*panePoint;
        #endif
        windowPoint=(modelMatrix*panePoint).xyz;`);
    shader.fragmentShader=`varying vec3 windowPoint;
      uniform vec3 westRoom,westEye;
      uniform vec4 westBox;
      uniform float westStrength;
      uniform sampler2D westView;
    `+shader.fragmentShader.replace("#include <opaque_fragment>",`
      vec3 sight=normalize(windowPoint-cameraPosition);
      vec3 ray=reflect(sight,vec3(1.,0.,0.));
      vec3 direction=mix(vec3(-1.),vec3(1.),step(vec3(0.),ray))*max(abs(ray),vec3(.0001));
      vec3 farFace=mix(vec3(windowPoint.x,0.,-westRoom.z),westRoom,step(vec3(0.),direction));
      vec3 dist=(farFace-windowPoint)/direction;
      vec3 hit=windowPoint+ray*max(0.,min(dist.x,min(dist.y,dist.z)));
      vec3 roomReflection=vec3(.055,.064,.069);
      #ifdef ENVMAP_TYPE_PMREM
        vec3 corrected=normalize(hit-vec3(0.,1.7,0.));
        roomReflection=textureLod(envMap,envMapRotation*corrected,roughnessToMip(.095)).rgb;
      #endif
      // Reproject the previous frame via the wall behind the artwork. The
      // image stays registered between updates, even when walking obliquely.
      vec3 delta=hit-westEye;
      vec2 glassAt=westEye.zy+delta.zy*(windowPoint.x-westEye.x)/max(.001,delta.x);
      vec2 uv=(glassAt-westBox.xy)*westBox.zw;
      vec2 edge=min(uv,1.-uv);
      float valid=westStrength*smoothstep(0.,.009,min(edge.x,edge.y));
      vec3 silver=texture2D(westView,uv,.26).rgb;
      float grazing=pow(1.-clamp(abs(sight.x),0.,1.),5.);
      roomReflection=mix(roomReflection,silver,valid);
      diffuseColor.a=.145+.095*valid+.70*grazing;
      outgoingLight=roomReflection*vec3(1.22,1.28,1.31)+vec3(.006,.014,.015);
      #include <opaque_fragment>`);
  };
}

export function galleryMirror(renderer,scene,compact){
  const pane=scene.getObjectByName("calligraphy-window-glass")||scene.getObjectByName("ink-garden-glazing");
  const u=windows.get(pane?.material);
  if(!u)return null;
  const box=new T.Box3().setFromObject(pane),{min,max}=box;
  const length=max.z-min.z,rise=max.y-min.y,plane=(max.x+min.x)*.5;
  u.westBox.value.set(min.z,min.y,1/length,1/rise);
  const mirror=new T.PerspectiveCamera(),frustum=new T.Frustum(),vp=new T.Matrix4();
  mirror.name="west-glass-camera";
  mirror.rotation.y=-Math.PI/2;
  const lastEye=new T.Vector3();
  let target,last=-Infinity,dirty=true;
  function render(camera,changed,now){
    dirty ||= changed;
    const eye=camera.position,gap=eye.x-plane;
    camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    // A long wall can straddle all six clipping planes without intersecting
    // the view. Reject it if even the westernmost far corner misses the glass.
    const m=camera.matrixWorld.elements,p=camera.projectionMatrix.elements;
    const x=m[0]/p[0],y=m[4]/p[5];
    const west=-m[8]+x*p[8]+y*p[9]-Math.abs(x)-Math.abs(y);
    if(gap<.05 || !pane.visible || west*camera.far>=-gap || !frustum.intersectsBox(box)){
      u.westStrength.value=0;
      return false;
    }
    const moved=eye.distanceToSquared(lastEye);
    u.westStrength.value=target?1:0;
    if(target && !dirty && (moved<.000025 || (moved<.09 && now-last<(compact?92:40))))return false;
    if(!target){
      const width=Math.min(compact?896:1792,Math.ceil(length*(compact?131:218)));
      const height=Math.max(128,Math.ceil(width*rise/length));
      target=new T.WebGLRenderTarget(width,height,{stencilBuffer:false,generateMipmaps:true,
        minFilter:T.LinearMipMapLinearFilter,colorSpace:T.SRGBColorSpace});
      target.texture.name="west-gallery-view";
    }
    // The near plane is the pane itself. Geometry in the light well is
    // clipped, and positive world Z runs to the right in this camera.
    mirror.position.set(plane-gap,eye.y,eye.z);
    mirror.updateMatrixWorld();
    mirror.near=gap;mirror.far=camera.far;
    mirror.projectionMatrix.makePerspective(min.z-eye.z,max.z-eye.z,max.y-eye.y,min.y-eye.y,gap,camera.far);
    mirror.projectionMatrixInverse.copy(mirror.projectionMatrix).invert();
    const prior=renderer.getRenderTarget();
    pane.visible=false;
    try{
      renderer.setRenderTarget(target);
      renderer.clear();renderer.render(scene,mirror);
      u.westView.value=target.texture;
      u.westEye.value.copy(mirror.position);
      u.westStrength.value=1;
      lastEye.copy(eye);last=now;dirty=false;
    }finally{
      renderer.setRenderTarget(prior);pane.visible=true;
    }
    return true;
  }
  return {render,dispose(){
    if(target && u.westView.value===target.texture){u.westView.value=null;u.westStrength.value=0;}
    target?.dispose();
  }};
}
