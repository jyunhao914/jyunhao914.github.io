import {segments} from "./space-model.js?v=museum98";
import {localDaylight} from "./museum-daylight.js?v=daylight71";

// Five atlas strips, in metres. Projected wall coordinates follow each
// hanging's local X direction. Store ambient visibility separately from the
// irradiance solution so moving a work doesn't require solving the room again.
function ambientVisibility(T,size,fixtures,compact){
  const {width:w,depth:l,height:h}=size;
  const span=2*Math.max(w,l),total=2*l+4*h;
  const density=Math.min(compact?36:55,(compact?1024:1792)/Math.max(span,total));
  const width=Math.ceil(span*density),height=Math.ceil(total*density);
  const data=new Uint8Array(width*height);
  // One texture lookup for visibility (A) and reflected track light (RGB).
  // Both change with the hanging, but never with the viewer's position.
  const pixels=new Uint8Array(data.length*4);
  const map=new T.DataTexture(pixels,width,height,T.RGBAFormat);
  map.name="gallery-ambient-visibility";
  map.magFilter=map.minFilter=T.LinearFilter;
  map.unpackAlignment=1;
  // Approximate the blocked projected solid angle with two finite radii.
  // Near the edge of a raised frame the visible hemisphere opens up quickly.
  function stamp(id,x,y,a,b,r,spread,opacity){
    const c=Math.cos(r),s=Math.sin(r);
    const off=id<0?0:2*l+id*h, limit=off+(id<0?2*l:h);
    const ex=(a*Math.abs(c)+b*Math.abs(s))/2+spread*3;
    const ey=(a*Math.abs(s)+b*Math.abs(c))/2+spread*3;
    const u=x+span/2,v=off+y,px=width/span,py=height/total;
    const left=Math.max(0,Math.floor((u-ex)*px)),right=Math.min(width,Math.ceil((u+ex)*px));
    const bottom=Math.ceil(Math.max(off,v-ey)*py),top=Math.floor(Math.min(limit,v+ey)*py);
    for(let j=bottom;j<top;j++){
      const dy=(j+.5)/py-v;
      for(let i=left;i<right;i++){
        const dx=(i+.5)/px-u;
        const du=Math.max(0,Math.abs(c*dx+s*dy)-a/2);
        const dv=Math.max(0,Math.abs(c*dy-s*dx)-b/2);
        const q=(du*du+dv*dv)/(spread*spread);
        const blocked=(.72/(1+q*5)+.28/(1+q))*(1-Math.min(q/9,1));
        data[j*width+i]=Math.round(data[j*width+i]*(1-opacity*blocked));
      }
    }
  }
  // Approximate a lit picture and its surrounding plaster by a diffuse
  // rectangular emitter. Integrate the projected solid angle over the floor
  // in the local wall basis. Clamp the footprint to bound work in long rooms.
  function bounce(a,spec,light,c,s){
    if(!light || !(light.intensity>0))return;
    const wall=a.wall||0,side=wall%2,sign=wall<2?1:-1;
    const p=light.position, range=Math.max(.3,p.length());
    const incidence=Math.max(0,p.z/range);
    const radius=Math.min(2.6,range*Math.tan(Math.min(1.3,light.angle))*.54);
    const power=Math.min(6,light.intensity*incidence/(range*range));
    const face=Math.max(.24,a.y);
    const wide=Math.abs(c)*spec.width+Math.abs(s)*spec.height;
    const half=Math.min(radius,wide*.5),r2=radius*radius;
    const depth=side?w:l;
    const reach=Math.min(5,1.5+radius*2),along=reach+half;
    const centerX=side?-sign*(depth-reach/2):sign*a.x;
    const centerZ=side?-sign*a.x:-sign*(depth-reach/2);
    const X=side?reach/2:along,Z=side?along:reach/2;
    const dx=span/width,dz=total/height;
    const left=Math.max(0,Math.floor((centerX-X+span/2)/dx));
    const right=Math.min(width,Math.ceil((centerX+X+span/2)/dx));
    const bottom=Math.max(0,Math.floor((centerZ-Z+l)/dz));
    const top=Math.min(Math.floor(2*l/dz),Math.ceil((centerZ+Z+l)/dz));
    const color=light.color;
    for(let j=bottom;j<top;j++){
      const z=(j+.5)*dz-l;
      for(let i=left;i<right;i++){
        const x=(i+.5)*dx-span/2;
        const v=depth+sign*(side?x:z);
        const u=Math.max(0,Math.abs(sign*(side?-z:x)-a.x)-half);
        const d2=u*u+v*v;
        if(v<=0 || d2>=reach*reach)continue;
        const den=d2+face*face+.45*r2;
        const energy=power*face*v*r2/(den*den)*(1-d2/(reach*reach))**2;
        const k=4*(j*width+i);
        pixels[k]=Math.min(255,pixels[k]+energy*color.r*184);
        pixels[k+1]=Math.min(255,pixels[k+1]+energy*color.g*180);
        pixels[k+2]=Math.min(255,pixels[k+2]+energy*color.b*173);
      }
    }
  }
  function bake(entries){
    data.fill(255);
    pixels.fill(0);
    for(const f of fixtures.flatMap(segments)){
      const tall=f.h||.68;
      stamp(-1,f.x,f.z+l,f.w,f.d,-f.r,Math.min(.88,.13+tall*.35),.44);
      for(let i=0;i<4;i++){
        const angle=i*Math.PI/2,cos=Math.cos(angle),sin=Math.sin(angle);
        const u=f.x*cos-f.z*sin,depth=f.x*sin+f.z*cos+(i%2?w:l);
        const a=Math.abs(Math.cos(f.r-angle)),b=Math.abs(Math.sin(f.r-angle));
        const extent=(a*f.d+b*f.w)/2, gap=Math.max(0,depth-extent);
        if(gap<1.4)stamp(i,u,tall/2,a*f.w+b*f.d,tall,0,.24+gap*.48,.47/(1+4*gap*gap));
      }
    }
    for(const {a,mount,light} of entries){
      const spec=mount.userData.spec,angle=(a.rotate||0)*Math.PI/180;
      const c=Math.cos(angle),s=Math.sin(angle);
      bounce(a,spec,light,c,s);
      const dx=(spec.left+spec.right)/2,dy=(spec.top+spec.bottom)/2;
      const gap=Math.max(.03,.07+(a.z||0)+spec.frontZ);
      const scale=Math.min(.65,.105+gap*.91);
      stamp(a.wall||0,a.x+c*dx-s*dy,a.y+s*dx+c*dy,spec.width,spec.height,
        angle,scale,.44/(1+gap*2.8));
    }
    for(let i=0;i<data.length;i++)pixels[i*4+3]=data[i];
    map.needsUpdate=true;
  }
  const f=n=>n.toFixed(5);
  return {bake,map,fragment:`
    vec3 roomAxis=inverseTransformDirection(normal,viewMatrix);
    vec2 aoStrip;
    if(abs(roomAxis.y)>.5){
      aoStrip=vec2(ambientPoint.x,clamp(ambientPoint.z+${f(l)},.06,${f(2*l-.06)}));
    }else{
      float wallNo=abs(roomAxis.z)>.5 ? (roomAxis.z>0.?0.:2.) : (roomAxis.x>0.?1.:3.);
      float u=abs(roomAxis.z)>.5 ? ambientPoint.x*sign(roomAxis.z) : -ambientPoint.z*sign(roomAxis.x);
      aoStrip=vec2(u,${f(2*l)}+wallNo*${f(h)}+clamp(ambientPoint.y,.06,${f(h-.06)}));
    }
    vec4 localTransfer=texture2D(ambientVisibility,aoStrip/vec2(${f(span)},${f(total)})+vec2(.5,0.));
    float vis=localTransfer.a;
    reflectedLight.indirectDiffuse+=localTransfer.rgb*diffuseColor.rgb*max(0.,roomAxis.y)*1.38;
    float facingKey=max(0.,dot(roomAxis,gallerySun));
    float galleryDarkening=(1.-galleryShadow)*(.27*facingKey);
    // Fill falls off below the track and toward the floor-wall junction.
    float skirting=(1.-abs(roomAxis.y))*exp(-max(0.,ambientPoint.y)*2.25);
    reflectedLight.indirectDiffuse*=vis*(1.-galleryDarkening)*(1.-.28*skirting);
    reflectedLight.indirectSpecular*=mix(1.,vis,.66);
    reflectedLight.directDiffuse*=mix(1.,vis,.32);
  `};
}

// Reuse the directional PCF sample for the light entering the actual glazing.
// Leave the pigment, paper, tiled originals and self-lit films untouched.
export function galleryLighting(T,scene,renderer,building,size,fixtures,compact,signal,invalidate){
  const ao=ambientVisibility(T,size,fixtures,compact);
  const sun={value:new T.Vector3()};
  const light=building.shadowKey||new T.DirectionalLight(0xfff9f1,.046);
  light.name="gallery-shadow-key";
  if(!building.shadowKey)scene.add(light,light.target);
  light.castShadow=true;
  const shadow=light.shadow,camera=shadow.camera;
  const resolution=Math.min(renderer.capabilities.maxTextureSize,compact?1024:1536);
  shadow.mapSize.set(resolution,resolution);
  shadow.radius=compact?1.45:2;
  shadow.bias=-.00013;
  shadow.normalBias=.009;
  const {width:w,depth:l,height:h}=size;
  // Include the planted light well when there is one. Extending the camera
  // near/far bounds also keeps its foliage from clipping in low light.
  const court=scene.getObjectByName("gallery-light-court")?3.65:0;
  const diagonal=Math.hypot(w+.5+court,l+2,h/2);
  light.target.position.set(0,h/2,0);
  function orient(){
    const dir=sun.value;
    light.position.copy(light.target.position).addScaledVector(dir,diagonal+2);
    // Fit the projected bounds, including the recessed doorway, not an
    // oversized square enclosing the entire diagonal of a long scroll hall.
    const u=new T.Vector3(dir.z,0,-dir.x).normalize(),v=new T.Vector3().crossVectors(dir,u);
    const extent=b=>Math.abs(b.x)*(w+court)+Math.abs(b.y)*(court?Math.max(h/2,5.68-h/2):h/2)+Math.abs(b.z)*(l+1.7)+.16;
    const x=extent(u),y=extent(v);
    Object.assign(camera,{left:-x,right:x,top:y,bottom:-y,near:.1,far:2*diagonal+4});
    camera.updateProjectionMatrix();
    renderer.shadowMap.needsUpdate=true;
    invalidate();
  }
  const begin=T.ShaderChunk.lights_fragment_begin.replace(
    /directLight\.color \*= ([^;]+getShadow\( directionalShadowMap[^;]+);/,
    "directLight.color *= (galleryShadow = $1);");
  for(const mat of building.receivers){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+"-gallery-shadow";
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.ambientVisibility={value:ao.map};
      shader.uniforms.gallerySun=sun;
      shader.vertexShader="varying vec3 ambientPoint;\n"+shader.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\nambientPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader="varying vec3 ambientPoint;uniform sampler2D ambientVisibility;uniform vec3 gallerySun;\n"+shader.fragmentShader
        .replace("#include <lights_fragment_begin>","float galleryShadow=1.;\n"+begin)
        .replaceAll("sunRGB*sunLevel","sunRGB*sunLevel*galleryShadow")
        .replace("#include <aomap_fragment>","#include <aomap_fragment>\n"+ao.fragment);
    };
  }
  const from=new T.Vector3(),to=new T.Vector3();
  let moving=false,tick=0,baked=false,timer,frames=[];
  function updateCasters(){
    // A frame backed by an opaque wall cannot block a ray from behind
    // that wall. Keep its all-day local spot and ambient contact instead.
    for(const {a,parts} of frames){
      const r=(a.wall||0)*Math.PI/2;
      const incoming=sun.value.x*Math.sin(r)+sun.value.z*Math.cos(r);
      for(const mesh of parts)mesh.castShadow=incoming>-.035 || a.z>.32;
    }
  }
  function daylight(light){
    const now=new Date();
    from.fromArray(light.direction);
    to.fromArray(localDaylight(new Date(now.getTime()+60000),light).direction);
    moving=light.night<.94;
    shadow.intensity=.53+.46*Math.min(1,light.sunPower*(1-light.night));
    if(!moving)from.set(-.31,.88,.32).normalize();
    update(true);
  }
  function update(force=false){
    const now=Date.now(),stamp=Math.floor(now/(compact?10000:5000));
    if(!force && (!moving || stamp===tick))return;
    tick=stamp;
    sun.value.copy(from).lerp(to,moving?(now%60000)/60000:0).normalize();
    // Keep the shaft through the opening and the PCF occluders on the same ray.
    if(moving && building.solarRay)building.solarRay.value.copy(sun.value);
    updateCasters();
    orient();
  }
  signal.addEventListener("abort",()=>{clearTimeout(timer);ao.map.dispose();},{once:true});
  const supports=new WeakSet();
  return {daylight,update,layout(entries){
    frames=entries.map(({a,mount})=>{
      const parts=[];
      mount.traverse(mesh=>{
        if(mesh.isMesh)building.illuminate?.(mesh.material);
        if(mesh.isMesh && (mesh.castShadow||supports.has(mesh))){
          supports.add(mesh);parts.push(mesh);
        }
      });
      return {a,parts};
    });
    updateCasters();
    const refresh=()=>{ao.bake(entries);baked=true;invalidate();};
    clearTimeout(timer);
    if(!baked)refresh();else timer=setTimeout(refresh,90);
  }};
}
