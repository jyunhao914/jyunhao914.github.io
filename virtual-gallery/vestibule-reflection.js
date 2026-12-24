// A plane mirror seen from either side of the gallery doors. The off-axis
// frustum covers just the opening, so rotating the eye does not invalidate
// the reflection. The near plane cuts away all geometry behind the glass.
export function vestibuleReflection(T,renderer,scene,door,compact){
  const {assembly,glass}=door;
  const u=glass.uniforms;
  const camera=new T.PerspectiveCamera(),lastEye=new T.Vector3();
  const {width,height}=door.hit.geometry.parameters;
  const w=compact?288:512,h=Math.round(w*height/width);
  const target=new T.WebGLRenderTarget(w,h,{stencilBuffer:false});
  target.texture.name="vestibule-glass-reflection";
  camera.name="vestibule-glass-camera";
  let last=-Infinity;
  function render(eye,visible,now){
    const gap=eye.z-assembly.position.z,d=Math.abs(gap);
    u.mirrorBlend.value=visible ? T.MathUtils.smoothstep(d,.46,1.12)*(1-T.MathUtils.smoothstep(d,5.5,8.6)) : 0;
    if(!u.mirrorBlend.value)return;
    const sign=Math.sign(gap);
    const moved=eye.distanceToSquared(lastEye)>.00001;
    if(now-last<(moved?(compact?80:42):540) && gap*(lastEye.z-assembly.position.z)>0)return;
    camera.position.set(eye.x,eye.y,eye.z-2*gap);
    camera.rotation.y=sign>0?Math.PI:0;
    camera.updateMatrixWorld();
    const x=(eye.x-assembly.position.x)*sign;
    camera.near=d;camera.far=d+36;
    camera.projectionMatrix.makePerspective(x-width/2,x+width/2,height-eye.y,-eye.y,d,d+36);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const prior=renderer.getRenderTarget(),shown=assembly.visible;
    assembly.visible=false;
    try{
      renderer.setRenderTarget(target);renderer.clear();renderer.render(scene,camera);
      u.glassImage.value=target.texture;
      u.glassProjection.value.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
      last=now;lastEye.copy(eye);
    }finally{renderer.setRenderTarget(prior);assembly.visible=shown;}
  }
  return {render,dispose(){target.dispose();}};
}
