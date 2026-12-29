import {waterExposure} from "./water-response.js?v=nature200";
// Reuse the same bending functions in the visible and depth passes. Both
// atlases are cut out with the plant's own opacity threshold.
export const treeSway=`
  float t=parkWind.w,u=dot(position.xz,parkWind.xy);
  float gust=sin(1.97*t-.74*u)+.43*sin(2.8*t+.56*u+position.y*.9);
  transformed.xz+=parkWind.xy*parkWind.z*bend*(.074*gust+.015*sin(5.1*t+position.z));
  transformed.y+=parkWind.z*bend*.026*gust;`;
export const shrubSway=`
  float t=parkWind.w,u=dot(position.xz,parkWind.xy);
  float gust=.46+.61*sin(1.23*u-2.08*t)+.24*cos(4.12*t-1.88*u);
  transformed.xz+=parkWind.xy*(bend*gust*parkWind.z);`;

// Height above the garden increases towards the overhead camera. Bake
// hemispherical sky loss at grade by integrating the horizons of the
// actual roofs, tree crowns, planted beds and sculptures in eight sectors.
// The intermediate depth map can be discarded immediately after baking.
// Include the orchard and both ends of the sports courts at the same
// sample spacing as the central forecourt. Only the stationary bake grows.
const skyWidth=144,skyDepth=104;
function bakeSky(T,renderer,casters,centre,target){
  const {width,height}=target;
  const top=new T.WebGLRenderTarget(width,height,{format:T.RedFormat,depthTexture:new T.DepthTexture(width,height,T.UnsignedIntType)});
  const view=new T.OrthographicCamera(-skyWidth/2,skyWidth/2,skyDepth/2,-skyDepth/2,1,41);
  view.name="garden-sky-occlusion";
  view.position.copy(centre);view.position.y=21;view.up.set(0,0,-1);view.lookAt(centre);
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:{overhead:{value:top.depthTexture}},depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D overhead;
      varying vec2 coord;
      float horizon(vec2 axis,float radius){
        float h=20.-40.*texture2D(overhead,coord+axis*radius/vec2(${skyWidth}.,${skyDepth}.)).r;
        // Near the receiver, even a short timber curb blocks low sky.
        return max(0.,h-mix(.045,.14,smoothstep(.31,.74,radius)))/radius;
      }
      void main(){
        float loss=0.;
        vec2 axis=vec2(1.,0.);
        for(int i=0;i<8;i++){
          float rise=max(max(horizon(axis,.32),horizon(axis,.73)),
                         max(horizon(axis,1.67),max(horizon(axis,3.5),horizon(axis,7.))));
          loss+=rise*rise/(1.+rise*rise);
          axis=mat2(.707107,.707107,-.707107,.707107)*axis;
        }
        gl_FragColor=vec4(loss*.125,0.,0.,1.);
      }`
  }));
  quad.frustumCulled=false;
  try{
    renderer.setRenderTarget(top);renderer.clear();renderer.render(casters,view);
    renderer.setRenderTarget(target);renderer.render(quad,view);
  }finally{quad.geometry.dispose();quad.material.dispose();top.dispose();}
}

// The outdoor pass has its own depth budget. It never renders the lobby,
// reflection probes, sky, transparent glass, precipitation or picking planes.
export function gardenOcclusion(T,renderer,root,daylight,grass){
  if(!renderer?.isWebGLRenderer)return null;
  const mobile=matchMedia("(pointer:coarse)").matches;
  const size=mobile?1024:1792,aoSize=mobile?384:640;
  const casters=new T.Scene(),centre=new T.Vector3(0,0,root.position.z-18);
  const skyCentre=centre.clone();skyCentre.x=12;
  const atlas=new T.WebGLRenderTarget(Math.ceil(aoSize*skyWidth/skyDepth),aoSize,{format:T.RedFormat,depthBuffer:false});
  // Keep the moving high-resolution map underfoot. A second, low-frequency
  // exposure of the static architecture and crowns covers the next district.
  // Both share the depth materials, geometry and world-space sun direction.
  function sunlightMap(width,name){
    const depth=new T.DepthTexture(width,width,T.UnsignedIntType);
    depth.compareFunction=T.LessEqualCompare;
    depth.minFilter=depth.magFilter=T.LinearFilter;
    const map=new T.WebGLRenderTarget(width,width,{format:T.RedFormat,depthTexture:depth});
    const view=new T.OrthographicCamera(-52,52,52,-52,1,161);
    view.name=name;
    return {view,map,matrix:new T.Matrix4(),focus:new T.Vector3(Infinity,0,0),ray:new T.Vector3()};
  }
  const near=sunlightMap(size,"garden-sun");
  const farSpan=120,farSize=mobile?768:1280;
  const far=sunlightMap(farSize,"garden-distant-sun");
  // Centre the shadow frustum in the visitor's district. Bind the
  // horizontal axes to world-space texels, so panning doesn't shift a
  // stationary leaf's shadow across the paving.
  const anchor=new T.Vector3(),farAnchor=new T.Vector3();
  const lightOrigin=new T.Vector3();
  const pitch={value:104/size};
  function frameSun(layer,anchor,ray,span,north,eye){
    const {view:sunView,map,matrix}=layer;
    sunView.left=sunView.bottom=-span/2;
    sunView.right=sunView.top=span/2;
    sunView.updateProjectionMatrix();
    sunView.position.copy(anchor).addScaledVector(ray,81);
    sunView.lookAt(anchor);
    sunView.updateMatrixWorld();
    lightOrigin.set(0,0,0).applyMatrix4(sunView.matrixWorldInverse);
    const step=span/map.width;
    sunView.translateX(lightOrigin.x-Math.round(lightOrigin.x/step)*step);
    sunView.translateY(lightOrigin.y-Math.round(lightOrigin.y/step)*step);
    sunView.updateMatrixWorld();
    matrix.multiplyMatrices(sunView.projectionMatrix,sunView.matrixWorldInverse);
    layer.focus.copy(anchor);
    layer.ray.copy(ray);
    updateCasters(layer===far,north,eye);
    renderer.setRenderTarget(map);renderer.clear();renderer.render(casters,sunView);
  }
  const {parkWind,gardenRay,gardenBeam}=daylight.uniforms;
  const cells={estatePitch:pitch,estateRay:gardenRay,estateSun:{value:near.matrix},estateDepth:{value:near.map.depthTexture},estateAO:{value:atlas.texture},
    distantSun:{value:far.matrix},distantDepth:{value:near.map.depthTexture},distantWeight:{value:0},
    estateStrength:{value:0},estateBeam:gardenBeam,estateCentre:{value:skyCentre}};
  const surfaces=new Set(),depths=new Map(),beds=[];
  const sharedDepth=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false});
  function casterMaterial(object){
    if(!object.geometry.attributes.bend)return sharedDepth;
    const m=object.material;
    if(depths.has(m))return depths.get(m);
    const sway=object.name==="garden-understory"?shrubSway:treeSway;
    const material=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false,map:m.map,alphaTest:m.alphaTest});
    material.onBeforeCompile=s=>{
      s.uniforms.parkWind=parkWind;
      s.vertexShader="attribute float bend; uniform vec4 parkWind;\n"+s.vertexShader.replace(
        "#include <begin_vertex>","#include <begin_vertex>\n"+sway);
    };
    material.customProgramCacheKey=()=>"garden-depth-"+m.uuid;
    depths.set(m,material);return material;
  }
  const uniforms=`
    uniform mat4 estateSun;uniform vec3 estateRay;uniform float estatePitch;
    uniform highp sampler2DShadow estateDepth,distantDepth;
    uniform mat4 distantSun;
    uniform float distantWeight;
    uniform sampler2D estateAO;
    uniform vec3 estateCentre;
    uniform float estateStrength,estateBeam;
    float estateSky(vec3 p){
      vec2 uv=.5+(p.xz-estateCentre.xz)*vec2(1.,-1.)/vec2(${skyWidth}.,${skyDepth}.);
      float edge=1.-smoothstep(.465,.50,max(abs(uv.x-.5),abs(uv.y-.5)));
      return texture2D(estateAO,uv).r*edge*(1.-smoothstep(.25,3.,p.y));
    }
    float distantShade(vec3 p,vec3 n,float facing){
      const float pitch=${farSpan/farSize};
      vec3 uv=.5+.5*(distantSun*vec4(p+n*pitch*(.36+1.13*(1.-facing)),1.)).xyz;
      float limit=max(abs(uv.x-.5),abs(uv.y-.5));
      if(limit>=.498 || uv.z<=0. || uv.z>=1.)return 0.;
      uv.z-=pitch*(.14+.39*(1.-facing))/160.;
      float falloff=1.-smoothstep(.36,.498,limit);
      // Bilinear depth comparison is already a four-tap filter. Widen
      // the footprint over the exposed ground between the trees.
      #ifdef ESTATE_GROUND
        vec2 o=vec2(.62,.26)/${farSize}.;
        float sun=.25*(texture(distantDepth,uv+vec3(o,0.))+texture(distantDepth,uv-vec3(o,0.))
                    +texture(distantDepth,uv+vec3(o.y,-o.x,0.))+texture(distantDepth,uv-vec3(o.y,-o.x,0.)));
      #else
        float sun=texture(distantDepth,uv);
      #endif
      return (1.-sun)*falloff*distantWeight;
    }
    float estateShade(vec3 p,vec3 n){
      if(estateStrength<=0.)return 0.;
      float facing=clamp(dot(n,estateRay),0.,1.);
      // Slope bias in metres. A fixed bias at the old 104 m scale was
      // enough to lift feet and roots several centimetres off the floor.
      vec3 q=.5+.5*(estateSun*vec4(p+n*estatePitch*(.31+1.36*(1.-facing)),1.)).xyz;
      float edge=1.-smoothstep(.345,.498,max(abs(q.x-.5),abs(q.y-.5)));
      if(q.z<.0 || q.z>1.)edge=0.;
      float distant=0.;
      if(edge<1. && distantWeight>0.)distant=distantShade(p,n,facing);
      if(edge<=0.)return distant*estateStrength;
      q.z-=(.0012+estatePitch*(.11+.52*(1.-facing)))/160.;
      #ifdef STONE_SUN
        // Probe comparative depth at two separations in metres. A remote
        // crown has a much larger solar penumbra than a projecting jamb.
        // Test both sides of a silhouette to soften its illuminated side too.
        const float texel=1./${size}.;
        vec2 seek=vec2(.059,.031)*texel/estatePitch;
        float upper=1.-.5*(texture(estateDepth,q+vec3(seek,-7./160.))+
                            texture(estateDepth,q+vec3(-seek,-7./160.)));
        vec2 lateral=vec2(seek.y,-seek.x)*.52;
        float lower=1.-.5*(texture(estateDepth,q+vec3(lateral,-1.65/160.))+
                            texture(estateDepth,q+vec3(-lateral,-1.65/160.)));
        float reach=1.5+4.2*lower+9.5*upper;
        float radius=clamp(.00465*reach/estatePitch,.68,${mobile?"2.1":"3.75"});
        // Bias each tap to the receiver plane instead of displacing
        // everything far enough to clear the largest possible footprint.
        vec2 slope=vec2(dot(n,vec3(estateSun[0].x,estateSun[1].x,estateSun[2].x)),
                        dot(n,vec3(estateSun[0].y,estateSun[1].y,estateSun[2].y)));
        slope*=estatePitch*estatePitch*${size}./(320.*max(.19,facing));
        vec2 disk=vec2(.821,.571);
        float sun=0.;
        const int samples=${mobile?5:11};
        for(int i=0;i<samples;i++){
          vec2 off=disk*(radius*sqrt((float(i)+.48)/float(samples)));
          sun+=texture(estateDepth,q+vec3(off*texel,dot(off,slope)));
          disk=mat2(-.737369,.67549,-.67549,-.737369)*disk;
        }
        sun/=float(samples);
      #else
      vec2 o=vec2(.65,.29)/${size}.;
      float sun=${mobile?"texture(estateDepth,q)":
        `.25*(texture(estateDepth,q+vec3(o,0.))+texture(estateDepth,q-vec3(o,0.))
              +texture(estateDepth,q+vec3(o.y,-o.x,0.))+texture(estateDepth,q-vec3(o.y,-o.x,0.)))`};
      #endif
      return mix(distant,1.-sun,edge)*estateStrength;
    }`;
  function receive(material,leaves){
    if(surfaces.has(material))return;
    surfaces.add(material);
    const compile=material.onBeforeCompile;
    const key=material.customProgramCacheKey();
    if(material.userData.softSun)material.defines={...material.defines,STONE_SUN:1};
    if(material===grass.material||material.userData.softSun)material.defines={...material.defines,ESTATE_GROUND:1};
    material.customProgramCacheKey=()=>key+"-estate-"+(leaves?"leaf":"solid");
    material.onBeforeCompile=function(s,r){
      compile.call(this,s,r);Object.assign(s.uniforms,cells);
      // Assess light on each spray before rasterisation to avoid sampling
      // through every layer of the cutout foliage.
      if(leaves){
        s.vertexShader=uniforms+s.vertexShader.replace("#include <project_vertex>",`
          vec3 tipWorld=(modelMatrix*vec4(transformed,1.)).xyz;
          vColor.rgb*=1.-.48*estateShade(tipWorld,vec3(0.,1.,0.))-.18*estateSky(tipWorld);
          #include <project_vertex>`);
        return;
      }
      s.vertexShader="varying vec3 estatePoint;\n"+s.vertexShader.replace("#include <project_vertex>",`
        vec4 castPoint=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          castPoint=instanceMatrix*castPoint;
        #endif
        estatePoint=(modelMatrix*castPoint).xyz;
        #include <project_vertex>`);
      s.fragmentShader=uniforms+"varying vec3 estatePoint;\n"+s.fragmentShader.replace("#include <lights_fragment_end>",`
        #include <lights_fragment_end>
        #ifdef STONE_SUN
          vec3 planeNormal=normalize(cross(dFdx(estatePoint),dFdy(estatePoint)));
          float directLoss=estateShade(estatePoint,planeNormal);
        #else
          float directLoss=estateShade(estatePoint,inverseTransformDirection(normal,viewMatrix));
        #endif
        float skyLoss=estateSky(estatePoint);
        // Strong direct sun and cool hemispherical fill. Retain the
        // underlying albedo in penumbra and on overcast days.
        float clearSun=estateStrength*(1.-directLoss);
        // A passing cloud cuts the sunlit side of a shadow boundary. Preserve
        // the sky fill on the other side and light from the path fixtures.
        float exposed=clearSun*(1.-estateBeam);
        reflectedLight.directDiffuse*=(1.-.98*directLoss)*(1.+1.34*clearSun)*(1.-.87*exposed);
        reflectedLight.directSpecular*=(1.-.98*directLoss)*(1.+.53*clearSun)*(1.-exposed);
        vec3 facingSky=inverseTransformDirection(normal,viewMatrix);
        float upward=max(facingSky.y,0.);
        // A sunlit lawn supplies a low warm secondary source to the lower
        // faces of rails, eaves and animals. In open shade the sky dominates.
        float fieldBounce=(1.-upward)*estateStrength*estateBeam*(1.-skyLoss)*exp(-abs(estatePoint.y)*.22);
        reflectedLight.indirectDiffuse=reflectedLight.indirectDiffuse*
          (1.-.49*skyLoss-.04*directLoss)*mix(vec3(1.),vec3(.73,.87,1.14),directLoss)
          +diffuseColor.rgb*vec3(.117,.103,.057)*fieldBounce;
        reflectedLight.indirectSpecular*=1.-.30*skyLoss;`);
    };
  }
  function registerMesh(o){
    if(o.name==="garden-reflecting-pool" || o.name==="garden-rill" || o.name==="cypress-pond"){
      // Attenuate the light at the bed and the highlights, leaving the
      // reflected sky exposed. The water plane itself must not cast a shadow.
      Object.assign(o.material.uniforms,cells);
      o.material.fragmentShader=o.material.fragmentShader.replace(waterExposure,uniforms+`
        vec2 waterExposure(vec3 p){
          return vec2(1.-estateShade(p,vec3(0.,1.,0.)),1.-.54*estateSky(p));
        }`);
      return;
    }
    if(!o.isMesh||o.material.transparent||!o.material.visible)return;
    const leaf=o.name==="woodland-canopy"||o.name==="garden-understory"||o.name==="glasshouse-palm-and-fern"||o.name.endsWith("-blossoms");
    if(!leaf&&!o.material.isMeshStandardMaterial&&o.name!=="woodland-branches")return;
    receive(o.material,leaf);
    // Both levels receive shade. Use the folded flower heads as a single
    // stable silhouette in the light maps, independent of camera distance.
    if(o.name==="garden-flower-beds"||o===grass||o.geometry.isInstancedBufferGeometry||o.name==="brook-koi")return;
    const proxy=o.isInstancedMesh?o.clone(false):new T.Mesh(o.geometry,casterMaterial(o));
    if(o.isInstancedMesh)proxy.material=casterMaterial(o);
    proxy.matrixAutoUpdate=false;proxy.matrix.copy(o.matrixWorld);
    if(o.name==="garden-understory")beds.push(proxy);
    casters.add(proxy);
  }
  // Moving meshes share their source geometry. Exclude them from the static
  // sky bake and refresh joint transforms only when drawing the sun map.
  const movingGroups=[];
  function castMoving(group,ridge=false){
    const parts=[];
    group.traverse(o=>{
      if(!o.isMesh || o.material.transparent || !o.material.isMeshStandardMaterial)return;
      const proxy=new T.Mesh(o.geometry,sharedDepth);
      proxy.matrixAutoUpdate=false;
      if(o.morphTargetInfluences)proxy.morphTargetInfluences=o.morphTargetInfluences;
      proxy.visible=false;
      casters.add(proxy);
      parts.push({source:o,proxy});
    });
    movingGroups.push({group,parts,ridge});
  }
  // Copy just the patch under close animals before drawing their silhouettes.
  // Between wind updates restore that depth (including leaves, rails and any
  // distant casters) and redraw the moving joints in the original projection.
  // The scratch target is allocated on first use. No extra receiver sampler.
  const local=new T.Scene(),localView=near.view.clone(),actors=[];
  // The portrait tour backs up to keep the full herd in view.
  const width=size/2,range=mobile?11:8;
  const saved=new T.WebGLRenderTarget(width,width,{format:T.RedFormat,depthTexture:new T.DepthTexture(width,width,T.UnsignedIntType)});
  const patch=new T.Box2(),candidate=new T.Box2(),sourceRect=new T.Box2(new T.Vector2(),new T.Vector2());
  const zero=new T.Vector2(),limit=new T.Vector2(size,size),corner=new T.Vector2();
  const point=new T.Vector3(),prior=new T.Vector3(),sight=new T.Vector3(),sphere=new T.Sphere();
  let lastPose=-Infinity;
  function reserve(parts,eye){
    // Keep the complete animal together, including a head or hoof just
    // outside the distance cutoff. Allow for travel until the next wind pass.
    // Keep two metres behind the eye for shadows crossing the path.
    if(!parts.some(({source})=>source.visible&&
      point.setFromMatrixPosition(source.matrixWorld).sub(eye).lengthSq()<range*range&&point.dot(sight)>-2))return false;
    candidate.copy(patch);
    for(const {source} of parts){
      const g=source.geometry;
      if(!g.boundingSphere)g.computeBoundingSphere();
      sphere.copy(g.boundingSphere).applyMatrix4(source.matrixWorld);
      const p=sphere.center.applyMatrix4(near.matrix);
      const x=(1+p.x)*size/2,y=(1+p.y)*size/2,r=(sphere.radius+1.5)/pitch.value;
      candidate.min.min(corner.set(x-r,y-r));
      candidate.max.max(corner.set(x+r,y+r));
    }
    candidate.min.floor().max(zero);candidate.max.ceil().min(limit);
    candidate.getSize(corner);
    if(corner.x<=0||corner.y<=0||corner.x>width||corner.y>width)return false;
    patch.copy(candidate);return true;
  }
  function sync(parts,visible,scene){
    for(const {source,proxy} of parts){
      if(proxy.parent!==scene)scene.add(proxy);
      proxy.visible=visible&&source.visible;
      if(proxy.visible)proxy.matrix.copy(source.matrixWorld);
    }
  }
  function updateCasters(baking,north,eye){
    if(!baking){actors.length=0;patch.makeEmpty();}
    for(const actor of movingGroups){
      const {group,parts,ridge}=actor;
      if(baking){
        for(const {proxy} of parts)if(proxy.parent===casters)proxy.visible=false;
        continue;
      }
      const visible=group.visible&&(!ridge||north);
      if(visible)group.updateWorldMatrix(true,true);
      const close=visible&&eye&&!ridge&&reserve(parts,eye);
      if(close)actors.push(actor);
      sync(parts,visible,close?local:casters);
    }
  }
  function changedPose(){
    let moved=false;
    // Measure drift on the ground plane. A raised head travels farther
    // across the grass in late sunlight than under the midday sun.
    const step=mobile?.055:.042;
    for(const {group,parts} of actors){
      if(group.visible)group.updateWorldMatrix(true,true);
      if(moved)continue;
      for(const {source,proxy} of parts){
        if(proxy.visible!==(group.visible&&source.visible)){moved=true;break;}
        if(!proxy.visible)continue;
        const centre=source.geometry.boundingSphere.center;
        point.copy(centre).applyMatrix4(source.matrixWorld);
        prior.copy(centre).applyMatrix4(proxy.matrix);
        point.sub(prior);
        point.addScaledVector(near.ray,-point.y/near.ray.y);
        if(point.lengthSq()>step*step){moved=true;break;}
      }
    }
    return moved;
  }
  function drawAnimals(now,save){
    const map=near.map;
    if(save){
      localView.copy(near.view);localView.name="garden-animal-sun";
      renderer.initRenderTarget(saved);
      patch.getSize(sourceRect.max);
      renderer.copyTextureToTexture(map.depthTexture,saved.depthTexture,patch);
    }else{
      for(const {group,parts} of actors)sync(parts,group.visible,local);
      renderer.setRenderTarget(map);
      renderer.copyTextureToTexture(saved.depthTexture,map.depthTexture,sourceRect,patch.min);
    }
    const clear=renderer.autoClear;
    try{
      renderer.autoClear=false;
      map.scissor.set(patch.min.x,patch.min.y,sourceRect.max.x,sourceRect.max.y);
      map.scissorTest=true;
      renderer.setRenderTarget(map);renderer.render(local,localView);
      lastPose=now;
    }finally{renderer.autoClear=clear;map.scissorTest=false;}
  }
  // Reuse the existing sun target over the forest when the visitor
  // changes viewpoints. The baked sky atlas stays fixed over the museum.
  const forest=new T.Vector3(0,6,root.position.z-80);
  let baked=false,last=-Infinity,previousCentre;
  function reset(){
    baked=false;last=-Infinity;far.focus.x=Infinity;
    cells.distantDepth.value=near.map.depthTexture;
  }
  // Fixed structures such as the dovecote can arrive after the first
  // terrain pass. Include their world transforms and invalidate all maps.
  function register(group){
    group.updateWorldMatrix(true,true);
    group.traverse(registerMesh);
    reset();
  }
  register(root);
  renderer.domElement.addEventListener("webglcontextrestored",reset);
  return {
    receive,castMoving,register,
    frame(position,now,still,north=false,canopyChanged=false,yaw){
      const target=north?forest:centre;
      if(!root.visible||position.y<-.2)return false;
      const ray=gardenRay.value;
      // Cloud transmission changes radiance, not the position of blockers.
      const power=daylight.solarPower;
      const sun=power>.07&&ray.y>.02;
      // Animals can leave a sunlit spot while the light is off, even
      // under reduced motion with an unchanged camera and sun direction.
      if(!sun)last=-Infinity;
      cells.estateStrength.value=sun?T.MathUtils.smoothstep(power,.07,.67):0;
      // Behind the entrance glass and on high aerial passes, the eye resolves
      // considerably less foliage motion. Never throttle a new sun angle.
      const throughGlass=Math.abs(position.x)<5.5&&Math.abs(position.z)<root.position.z;
      const interval=north?(mobile?185:85):(mobile?260:115)*(throughGlass||position.y>8?3:1);
      const moving=!still&&(parkWind.value.z>.01||movingGroups.some(({group,ridge})=>group.visible && (!ridge||north)))&&now-last>=interval;
      // Aerial views need the full site. At eye height use the same
      // depth allocation for the nearby 34 m, including the far orchard.
      const elevation=Math.max(0,position.y-(north?6:0));
      const span=elevation>34?146:elevation>16?102:elevation>7?65:north?51:34;
      anchor.copy(position);
      anchor.y=north?6:0;
      // Centre the long-range cache on the walker, independent of gaze.
      // Turning in place should only move the high-detail footprint.
      farAnchor.copy(anchor);
      // Keep the entrance and the visitor inside the same shadow footprint.
      // At the start of the path the building is behind the previous map edge.
      if(!north && elevation<7){
        const front=position.z-root.position.z;
        const bias=T.MathUtils.smoothstep(front,5,20)*
          (1-T.MathUtils.smoothstep(front,22,32))*(1-T.MathUtils.smoothstep(Math.abs(position.x),9,17));
        anchor.z-=10.5*bias;
        anchor.x-=.42*position.x*bias;
        // Spend more of the fine map in front of a walking visitor.
        // Keep at least eight metres behind them for long shadows from
        // the rear and don't pan the map while looking down from above.
        if(Number.isFinite(yaw)&&!throughGlass){
          const advance=8.6*(1-bias)*(1-T.MathUtils.smoothstep(elevation,3.5,7));
          anchor.x-=advance*Math.sin(yaw);
          anchor.z-=advance*Math.cos(yaw);
        }
      }
      if(elevation>16)anchor.lerp(target,.35);
      const shifted=near.focus.distanceToSquared(anchor)>1 || Math.abs(pitch.value*size-span)>.5;
      const refresh=sun&&(canopyChanged||shifted||previousCentre!==target||last===-Infinity||near.ray.distanceToSquared(ray)>.000001||moving);
      const close=sun&&!still&&!north&&!throughGlass&&elevation<5&&power*gardenBeam.value>.24;
      const redraw=close&&!refresh&&actors.length&&now-lastPose>=30&&changedPose();
      // No second pass for a high aerial view: the primary footprint
      // already covers the site. Cache wind and exclude mobile silhouettes
      // so a passing animal cannot leave an old shadow across the walk.
      if(canopyChanged)far.focus.x=Infinity;
      const useFar=sun&&span<100&&!throughGlass;
      const expose=useFar&&(far.focus.distanceToSquared(farAnchor)>144||far.ray.distanceToSquared(ray)>.00000625);
      cells.distantWeight.value=useFar ? .85 : 0;
      // The reduction in canopy also exposes sky at the foot of the tree.
      // Refresh the stationary sky once when a change has settled.
      if(canopyChanged)baked=false;
      if(baked&&!refresh&&!expose&&!redraw)return false;
      const previous=renderer.getRenderTarget();
      try{
        if(!baked){
          for(const b of beds)b.visible=true;
          updateCasters(true);
          bakeSky(T,renderer,casters,skyCentre,atlas);
          if(mobile)for(const b of beds)b.visible=false;
          if(!sun){renderer.setRenderTarget(near.map);renderer.clear();}
          baked=true;
        }
        if(expose){
          frameSun(far,farAnchor,ray,farSpan);
          cells.distantDepth.value=far.map.depthTexture;
        }
        if(refresh){
          previousCentre=target;
          pitch.value=span/size;
          if(Number.isFinite(yaw))sight.set(-Math.sin(yaw),0,-Math.cos(yaw));
          else sight.set(0,0,0);
          frameSun(near,anchor,ray,span,north,close&&position);
          if(actors.length)drawAnimals(now,true);
          last=now;
        }else if(redraw)drawAnimals(now,false);
      }finally{renderer.setRenderTarget(previous);}
      return true;
    },
    dispose(){
      renderer.domElement.removeEventListener("webglcontextrestored",reset);
      atlas.dispose();near.map.dispose();far.map.dispose();saved.dispose();sharedDepth.dispose();
      for(const m of depths.values())m.dispose();
      for(const mesh of casters.children)if(mesh.isInstancedMesh)mesh.dispose();
      casters.clear();local.clear();
    }
  };
}
