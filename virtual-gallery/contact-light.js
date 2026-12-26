// World-scale contact for moving or newly installed objects. Reuse the
// presentation buffer's depth so foliage, cutouts and skinned surfaces do
// not require another traversal of the entire museum and garden.
export function contactLight(T,renderer,compact,logarithmic=false){
  const gl=renderer.getContext();
  if(!gl.getContextAttributes()?.stencil || gl.getParameter(gl.DEPTH_BITS)!==24 ||
     gl.getParameter(gl.STENCIL_BITS)!==8)return null;
  const depth=new T.DepthTexture(1,1,T.UnsignedInt248Type,undefined,undefined,undefined,
    T.NearestFilter,T.NearestFilter,undefined,T.DepthStencilFormat);
  depth.name="museum-visible-depth";
  const field=new T.WebGLRenderTarget(1,1,{depthBuffer:false,stencilBuffer:false,
    minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  field.texture.name="contact-visibility";
  const view=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const geometry=new T.BufferGeometry();
  geometry.setAttribute("position",new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));
  const uniforms={zBuffer:{value:depth},projection:{value:new T.Vector4()},
    pixel:{value:new T.Vector2()},lowPixel:{value:new T.Vector2()},reach:{value:.45}};
  const vertexShader=`
    varying vec2 vScreen;
    void main(){gl_Position=vec4(position.xy,0.,1.);vScreen=.5+.5*position.xy;}`;
  const header=`
    varying vec2 vScreen;
    uniform highp sampler2D zBuffer;
    uniform vec4 projection;
    uniform vec2 pixel,lowPixel;
    uniform float reach;
    float eyeDepth(vec2 uv){
      float d=texture2D(zBuffer,uv).x;
      return ${logarithmic?'exp2(d*projection.w)-1.':'projection.z/(1.-d*projection.w)'};
    }
    vec3 surface(vec2 uv){
      return eyeDepth(uv)*vec3((2.*uv-1.)*projection.xy,-1.);
    }
    // Use the shallower difference across silhouettes. Reconstruct the
    // normal in view space without evaluating derivatives across gaps.
    vec3 grad(vec3 p, vec2 uv, vec2 d){
      vec3 a=surface(uv+d)-p,b=p-surface(uv-d);
      return abs(a.z)<abs(b.z)?a:b;
    }
    vec2 packZ(float z){
      vec2 q=fract(min(.99999,z*.0078125)*vec2(1.,255.));
      return q-vec2(q.y/255.,0.);
    }
  `;
  const samples=compact?6:8;
  const gather=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
    uniforms,vertexShader,fragmentShader:header+`
    float horizon(vec3 p,vec3 n,vec2 sampleUV,float invRadius2){
      vec3 delta=surface((floor(sampleUV/pixel)+.5)*pixel)-p;
      float d2=max(1.e-7,dot(delta,delta));
      float cosine=max(0.,dot(n,delta)*inversesqrt(d2)-.095);
      return cosine*max(0.,1.-d2*invRadius2);
    }
    void main(){
      vec2 uv=(floor(vScreen/pixel)+.5)*pixel;
      vec3 p=surface(uv);
      float z=-p.z;
      if(z>78.){gl_FragColor=vec4(0.,packZ(z),1.);return;}
      vec3 n=normalize(cross(grad(p,uv,vec2(pixel.x,0.)),grad(p,uv,vec2(0.,pixel.y))));
      float radius=clamp(reach+.013*z,.17,1.1);
      float invRadius2=1./(radius*radius);
      float range=clamp(radius/(z*projection.y*2.*pixel.y),3.,112.);
      float phase=.35*mod(gl_FragCoord.x,2.)+.73*mod(gl_FragCoord.y,2.);
      vec2 dir=vec2(cos(phase),sin(phase));
      const float turn=6.28318530718/${samples}.;
      mat2 spin=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
      float amount=0.;
      for(int i=0;i<${samples};i++){
        vec2 stepDir=dir*pixel;
        float a=horizon(p,n,uv+stepDir*max(1.6,range*.066),invRadius2);
        float b=horizon(p,n,uv+stepDir*max(2.6,range*.238),invRadius2);
        float c=horizon(p,n,uv+stepDir*max(3.6,range*.639),invRadius2);
        amount+=max(max(a,b),c);
        dir=spin*dir;
      }
      float ao=min(.78,amount*(1.85/${samples}.))*(1.-smoothstep(37.,78.,z));
      gl_FragColor=vec4(ao,packZ(z),1.);
    }`});
  const integrate=new T.ShaderMaterial({transparent:true,depthTest:false,depthWrite:false,
    toneMapped:false,blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    uniforms:{...uniforms,visibility:{value:field.texture}},vertexShader,
    fragmentShader:header+`
    uniform sampler2D visibility;
    void main(){
      float z=eyeDepth(vScreen);
      if(z>78.){gl_FragColor=vec4(1.);return;}
      vec2 coord=vScreen/lowPixel;
      vec2 base=floor(coord)+.5;
      float occlusion=0.,weight=0.;
      for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
        vec2 cell=base+vec2(float(i),float(j)),delta=coord-cell;
        vec3 sampleAO=texture2D(visibility,cell*lowPixel).rgb;
        float dz=abs(z-dot(sampleAO.gb,vec2(128.,128./255.)));
        float w=max(0.,1.-.412*dot(delta,delta))*(1.-smoothstep(.005,.018+.009*z,dz));
        occlusion+=sampleAO.r*w;weight+=w;
      }
      // Multiply in display space with the approximate 1/2.2 response.
      float shade=occlusion/max(.4,weight);
      gl_FragColor=vec4(vec3(1.)-shade*vec3(.55,.524,.49),1.);
    }`});
  const quad=new T.Mesh(geometry,gather);
  quad.frustumCulled=false;
  let target=null,usable=true;
  function drop(){
    if(target)gl.deleteFramebuffer(target);
    target=null;depth.dispose();
  }
  function restore(){target=null;usable=true;}
  // Release resources while their dispose listeners still point at the
  // original WebGL context. Three will upload them again on the next draw.
  function release(){
    drop();field.dispose();gather.dispose();integrate.dispose();geometry.dispose();
  }
  renderer.domElement.addEventListener("webglcontextlost",release);
  renderer.domElement.addEventListener("webglcontextrestored",restore);
  return {draw(camera,exterior=false,mode){
    if(!usable||mode==="流暢"||gl.isContextLost()||renderer.getRenderTarget())return;
    const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
    if(w<4||h<4)return;
    if(!target||depth.image.width!==w||depth.image.height!==h){
      drop();
      depth.image.width=w;depth.image.height=h;depth.needsUpdate=true;
      renderer.initTexture(depth);
      const storage=renderer.properties.get(depth).__webglTexture;
      if(!storage){usable=false;return;}
      target=gl.createFramebuffer();
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target);
      gl.framebufferTexture2D(gl.DRAW_FRAMEBUFFER,gl.DEPTH_STENCIL_ATTACHMENT,gl.TEXTURE_2D,storage,0);
      gl.drawBuffers([gl.NONE]);
      usable=gl.checkFramebufferStatus(gl.DRAW_FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
      if(!usable)return;
      const ratio=Math.min(compact?.48:.64,Math.sqrt((compact?255000:730000)/(w*h)));
      field.setSize(Math.ceil(w*ratio),Math.ceil(h*ratio));
      uniforms.pixel.value.set(1/w,1/h);
      uniforms.lowPixel.value.set(1/field.width,1/field.height);
    }
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,target);
    gl.blitFramebuffer(0,0,w,h,0,0,w,h,gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,null);
    const m=camera.projectionMatrix.elements;
    uniforms.projection.value.set(1/m[0],1/m[5],camera.near,
      logarithmic?Math.log2(camera.far+1):1-camera.near/camera.far);
    uniforms.reach.value=exterior?.57:.26;
    const clear=renderer.autoClear,reset=renderer.info.autoReset;
    try{
      renderer.info.autoReset=false;
      renderer.autoClear=false;
      renderer.setRenderTarget(field);quad.material=gather;renderer.render(quad,view);
      renderer.setRenderTarget(null);quad.material=integrate;renderer.render(quad,view);
    }finally{
      renderer.autoClear=clear;
      renderer.info.autoReset=reset;
      if(renderer.getRenderTarget())renderer.setRenderTarget(null);
    }
  },dispose(){
    renderer.domElement.removeEventListener("webglcontextlost",release);
    renderer.domElement.removeEventListener("webglcontextrestored",restore);
    release();
  }};
}
