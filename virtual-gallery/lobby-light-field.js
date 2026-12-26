import {atriumReturn} from "./sun-return.js?v=clear153";
// Two different time scales. The static transfer field is integrated against
// the built mesh offline. The directional depth pass uses today's actual sun
// and the installed exhibition. Neither is recomputed for a mirror camera.
export function lobbyLightField(T,texture,daylight,rim){
  const indirect=atriumReturn(T,rim);
  const atlas=texture("lobby-field.webp?v=glide123",false,false);
  atlas.flipY=false;atlas.minFilter=T.LinearFilter;atlas.generateMipmaps=false;
  const size=matchMedia("(pointer:coarse), (max-width:700px)").matches?768:1536;
  const depth=new T.DepthTexture(size,size,T.UnsignedIntType);
  const shadow=new T.WebGLRenderTarget(size,size,{depthTexture:depth,stencilBuffer:false});
  shadow.texture.name="atrium-solar-depth";
  const uniforms={
    roomTransfer:{value:atlas},fieldActive:{value:0},leafOffset:{value:0},
    solarMap:{value:null},solarProjection:{value:new T.Matrix4()},solarWeight:{value:0}
  };
  atlas.addEventListener("load",()=>{uniforms.fieldActive.value=1;});
  const casters=new T.Scene(),proxy=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false});
  const sun=new T.OrthographicCamera(-10.6,10.6,10.6,-10.6,.1,47);
  sun.name="atrium-sun";sun.up.set(0,0,-1);
  const previous=new T.Vector3(),focus=new T.Vector3(0,2,-2);
  let rebuild=true;
  function refresh(){
    rebuild=true;
  }
  function render(renderer,world,door,active){
    uniforms.leafOffset.value=door.slide;
    const {gardenRay,gardenSunPower,gardenNight,gardenWeather}=daylight.uniforms;
    const dir=gardenRay.value;
    uniforms.solarWeight.value=active?T.MathUtils.smoothstep(dir.y,.06,.23)*
      (1-gardenNight.value)*(1-T.MathUtils.smoothstep(gardenWeather.value.x,.44,.97))*T.MathUtils.smoothstep(gardenSunPower.value,.025,.24):0;
    if(!uniforms.solarWeight.value)return;
    if(!rebuild && previous.distanceToSquared(dir)<1e-9)return;
    if(rebuild){
      casters.clear();indirect.reset();
      for(const name of ["lobby-interior","lobby-exhibition"]){
        const hall=world.getObjectByName(name);
        if(!hall)continue;
        hall.updateWorldMatrix(true,true);
        hall.traverseVisible(m=>{
          if(!m.isMesh||m.isInstancedMesh||!m.material.visible||m.material.transparent||
            m.material.isShaderMaterial||m.userData.decorative||!m.material.depthWrite)return;
          for(let p=m.parent;p;p=p.parent)if(p.name==="lobby-corridor-door")return;
          const bb=new T.Box3().setFromObject(m);
          if(bb.max.z< -10.3||bb.min.z>6.15||bb.max.y<.01||bb.min.y>6.65)return;
          const shape=new T.Mesh(m.geometry,proxy);
          shape.matrixAutoUpdate=false;shape.matrix.copy(m.matrixWorld);casters.add(shape);
          indirect.add(shape,bb,m.material);
        });
      }
      rebuild=false;
    }
    sun.position.copy(focus).addScaledVector(dir,23);sun.lookAt(focus);sun.updateMatrixWorld(true);
    uniforms.solarProjection.value.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse);
    const prior=renderer.getRenderTarget();
    try{
      renderer.setRenderTarget(shadow);renderer.clear();renderer.render(casters,sun);
      uniforms.solarMap.value=depth;
      indirect.project(dir);
      previous.copy(dir);
    }finally{renderer.setRenderTarget(prior);}
  }
  function solar(shader){
    indirect.bind(shader);
    for(const k of ["solarMap","solarProjection","solarWeight"])shader.uniforms[k]=uniforms[k];
    shader.fragmentShader=`
      uniform highp sampler2D solarMap;
      uniform mat4 solarProjection;
      uniform float solarWeight;
      float sunVisibility(vec3 p,vec3 n,float cosine){
        if(solarWeight<.001||p.z< -9.92||cosine<.025)return 1.;
        vec3 q=(solarProjection*vec4(p+n*(.009+.022*(1.-cosine)),1.)).xyz*.5+.5;
        if(max(abs(q.x-.5),abs(q.y-.5))>.494)return 1.;
        // Orthographic depth is linear. Estimate the blocker distance
        // in metres, then project the solar disc onto the receiver. The
        // fixed light-space taps keep both the view and its mirror stable.
        const float texel=1./${size}.;
        const float metre=21.2*texel;
        const vec2 axis=vec2(.966,.259);
        vec2 dx=axis*texel*1.25,dy=vec2(-dx.y,dx.x);
        float z=q.z-.00012;
        vec4 blockers=vec4(texture2D(solarMap,q.xy+dx).r,texture2D(solarMap,q.xy-dx).r,
          texture2D(solarMap,q.xy+dy).r,texture2D(solarMap,q.xy-dy).r);
        vec4 gaps=max(vec4(0.),(z-blockers)*46.9);
        vec4 weights=smoothstep(vec4(.04),vec4(.11),gaps);
        float separation=dot(weights,gaps)/max(1.,dot(weights,vec4(1.)));
        float radius=clamp(.00465*separation/metre,.85,3.65);
        float shadow=0.;
        for(int i=0;i<9;i++){
          float a=2.399963*float(i);
          vec2 delta=vec2(cos(a),sin(a))*sqrt(float(i)/8.)*radius*texel;
          float d=texture2D(solarMap,q.xy+delta).r;
          shadow+=smoothstep(.0,.00076,z-d);
        }
        return 1.-.956*solarWeight*shadow/9.;
      }
    `+shader.fragmentShader;
  }
  function receive(mat,point,floor=false){
    const compile=mat.onBeforeCompile;
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      for(const k of ["roomTransfer","fieldActive","leafOffset"])shader.uniforms[k]=uniforms[k];
      shader.fragmentShader=transfer+`\n`+shader.fragmentShader.replace("#include <tonemapping_fragment>",`
        gl_FragColor.rgb=roomLight(gl_FragColor.rgb,${point},${floor?"true":"false"});
        #include <tonemapping_fragment>`);
    };
  }
  return {solar,receive,render,refresh,dispose(){shadow.dispose();proxy.dispose();casters.clear();indirect.reset();}};
}

// Analytic shadow of the two narrow sliding stiles and the pulls, cast by
// the lamps on opposite sides of the glass. Sample the plane at the real
// intersection with each light ray. The steel is opaque, the glass is not.
const transfer=`
  uniform sampler2D roomTransfer;
  uniform float fieldActive,leafOffset;
  float stileLight(vec3 p){
    float gap=p.z+9.68;
    if(abs(gap)>2.75||abs(p.x-2.94)>2.25)return 1.;
    vec3 source=gap>0.?vec3(2.61,2.96,-11.59):vec3(2.77,3.17,-9.13);
    float t=gap/(p.z-source.z);
    vec2 a=mix(p.xy,source.xy,t);
    float x=abs(a.x-2.94);
    float u=x-leafOffset;
    float pen=.009+.043*t;
    float edge=min(abs(u-.008),abs(u-.972));
    float fixedBar=min(abs(x-.98),abs(x-2.02));
    float frame=1.-smoothstep(.006,.009+pen,min(edge,fixedBar*.55));
    float grip=1.-smoothstep(.008,.016+pen,max(abs(u-.115),abs(a.y-1.09)-.213));
    float glass=smoothstep(-.005,.005,u)*(1.-smoothstep(.98,1.,u));
    return 1.-(.052*glass+max(frame,grip)*.48)*exp(-1.4*abs(gap));
  }
  vec3 roomLight(vec3 col,vec3 p,bool floorPanel){
    vec2 at=vec2(-1.);
    if(floorPanel){
      if(abs(p.y)<.01 && abs(p.x)<5.71 && p.z>=-9.9 && p.z<=5.91)
        at=vec2(3.)+24.*(p.xz+vec2(5.7,9.9));
      if(abs(p.y)<.01 && p.z< -9.9 && p.z>=-26.05 && p.x>=-.6)
        at=vec2(287.,3.)+24.*(p.xz+vec2(.6,26.05));
      if(abs(p.y-3.6)<.01 && p.z<=-34.45)
        at=vec2(3.,393.)+24.*(p.xz+vec2(9.72,42.65));
    }else if(p.z>=-17.31 && p.z<=-9.68 && p.y<2.98){
      if(abs(p.x-.9)<.005 || abs(p.x-4.98)<.005)
        at=vec2(447.,p.x<2.?3.:81.)+24.*(p.zy+vec2(17.31,0.));
    }else if(p.y>=3.6 && p.y<=7.24 && p.z<=-34.449){
      if(abs(p.z+42.65)<.003 || abs(p.z+34.45)<.003)
        at=vec2(3.,p.z< -38.?599.:693.)+24.*(p.xy+vec2(9.72,-3.6));
      if(abs(p.x+9.72)<.003 || abs(p.x-8.11)<.003)
        at=vec2(438.,p.x<0.?599.:693.)+24.*(p.zy+vec2(42.65,-3.6));
    }
    if(at.x<0.)return col;
    vec3 a=texture2D(roomTransfer,at/vec2(640.,788.)).rgb;
    a*=a;
    float vis=(.25+.75*a.r)*(.56+.44*a.g);
    vec3 reflected=vec3(1.,.806,.64)*a.b;
    vec3 fill=vec3(1.04)+.46*reflected;
    vec3 value=col*vis*fill+reflected*vis*(floorPanel?.019:.035);
    return mix(col,value,fieldActive)*stileLight(p);
  }
`;
