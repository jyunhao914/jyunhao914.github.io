import {segments} from "./space-model.js?v=museum98";
import {localDaylight} from "./museum-daylight.js?v=daylight71";

// Sample only the decoded still already in memory. No request for the full
// original, readback of the 3D canvas, or per-frame work for films.
const averages=new WeakMap();
function reflectance(image){
  if(!image?.naturalWidth || !image.complete)return null;
  if(averages.has(image))return averages.get(image);
  const tile=document.createElement("canvas");
  tile.width=tile.height=16;
  const ctx=tile.getContext("2d",{willReadFrequently:true});
  let result=null;
  try{
    ctx.fillStyle="#e5ded2";
    ctx.fillRect(0,0,16,16);
    ctx.imageSmoothingQuality="high";
    ctx.drawImage(image,0,0,16,16);
    const buf=ctx.getImageData(0,0,16,16).data;
    result=new Float32Array(12);
    for(let y=0;y<16;y++)for(let x=0;x<16;x++){
      const i=4*(16*y+x),k=3*((y>>3)*2+(x>>3));
      for(let c=0;c<3;c++){
        const v=buf[i+c]/255;
        result[k+c]+=(v<.04045?v/12.92:((v+.055)/1.055)**2.4)/64;
      }
    }
  }catch{ /* An unreadable swatch retains the neutral paper estimate. */ }
  averages.set(image,result);
  return result;
}

// Five atlas strips, in metres. Projected wall coordinates follow each
// hanging's local X direction. Store ambient visibility separately from the
// irradiance solution so moving a work doesn't require solving the room again.
function ambientVisibility(T,size,fixtures,compact){
  const {width:w,depth:l,height:h}=size;
  const wood=size.theme==="calligraphy" || size.floor==="木地板";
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
  // Four small diffuse patches retain the difference between, for example,
  // a pale sky and dark ink below it. Transform them with the actual mount,
  // then integrate the two cosines and distance falloff onto the floor.
  function bounce(a,spec,light,c,s,image){
    if(!light || !(light.intensity>0))return;
    const wall=a.wall||0,side=wall%2,sign=wall<2?1:-1;
    const at=light.userData.bay||0,p=light.position.clone();
    p.x-=at;
    const z=p.z-spec.faceZ;
    if(z<=0)return;
    const range=Math.hypot(p.x,p.y,z),depth=side?w:l;
    const outer=Math.cos(light.angle),inner=Math.cos(light.angle*(1-light.penumbra));
    const radius=Math.min(2.75,range*Math.tan(Math.min(1.3,light.angle)));
    const pigments=reflectance(image);
    // Integrate each section once. Neighbouring cones already overlap in
    // the direct lighting, so repeating the full width here adds energy.
    const halfX=Math.min(radius,(light.userData.panelWidth||spec.width)*.5);
    const halfY=Math.min(radius,spec.height*.5);
    const wide=(Math.abs(at)+halfX)*Math.abs(c)+halfY*Math.abs(s);
    const reach=Math.min(5,2+radius*1.45),along=reach+wide;
    const centerX=side?-sign*(depth-reach/2):sign*a.x;
    const centerZ=side?-sign*a.x:-sign*(depth-reach/2);
    const X=side?reach/2:along,Z=side?along:reach/2;
    const dx=span/width,dz=total/height;
    const left=Math.max(0,Math.floor((centerX-X+span/2)/dx));
    const right=Math.min(width,Math.ceil((centerX+X+span/2)/dx));
    const bottom=Math.max(0,Math.floor((centerZ-Z+l)/dz));
    const top=Math.min(Math.floor(2*l/dz),Math.ceil((centerZ+Z+l)/dz));
    const area=halfX*halfY;
    const gap=Math.max(0,.07+(a.z||0)+spec.faceZ);
    const paper=Math.min(1,spec.w*spec.h/(spec.width*spec.height));
    for(let k=0;k<4;k++){
      const u=(k%2-.5)*halfX,v=(k<2 ? .5:-.5)*halfY;
      const x0=a.x+c*(at+u)-s*v,y0=Math.max(.09,a.y+s*(at+u)+c*v);
      const dist=Math.hypot(p.x-u,p.y-v,z);
      const facing=(range*range-p.x*u-p.y*v)/(range*dist);
      const t=Math.min(1,Math.max(0,(facing-outer)/Math.max(.0001,inner-outer)));
      const flux=Math.min(8,light.intensity*z/(dist**3))*t*t*(3-2*t);
      if(flux<=0)continue;
      // Matte liner occupies the unpainted part of the mount.
      const color=(i,base)=>pigments?base+paper*(pigments[k*3+i]-base):base;
      const R=light.color.r*color(0,.57),G=light.color.g*color(1,.52),B=light.color.b*color(2,.44);
      const source=255*area*flux*y0/Math.PI;
      const rr=reach*reach,near=y0*y0+.31*area;
      for(let j=bottom;j<top;j++){
        const z1=(j+.5)*dz-l;
        for(let i=left;i<right;i++){
          const x1=(i+.5)*dx-span/2;
          const alongWall=sign*(side?-z1:x1)-x0;
          const out=depth+sign*(side?x1:z1)-gap;
          const d2=alongWall*alongWall+out*out;
          if(out<=0 || d2>=rr)continue;
          const energy=source*out*(1-d2/rr)**2/((d2+near)**2);
          const at=4*(j*width+i);
          pixels[at]=Math.min(255,pixels[at]+Math.round(energy*R));
          pixels[at+1]=Math.min(255,pixels[at+1]+Math.round(energy*G));
          pixels[at+2]=Math.min(255,pixels[at+2]+Math.round(energy*B));
        }
      }
    }
  }
  // Integrate nearby floor samples back onto the wall, in the same local
  // basis as the hanging. Never sample the next strip at a room boundary.
  function floorReturn(){
    const px=width/span,py=height/total;
    for(let id=0;id<4;id++){
      const side=id%2,sign=id<2?1:-1,depth=side?w:l,along=side?l:w;
      const offset=2*l+id*h,limit=Math.floor((offset+Math.min(2.8,h))*py);
      for(let j=Math.ceil(offset*py);j<limit;j++){
        const y=(j+.5)/py-offset;
        const radius=Math.min(depth,.45+.61*y);
        const weight=.135*(1-y/2.8)**2;
        for(let i=Math.ceil((span/2-along)*px);i<Math.floor((span/2+along)*px);i++){
          const u=sign*((i+.5)/px-span/2);
          const v=sign*(depth-radius);
          const x=side?-v:u,z=side?-u:-v;
          const read=4*(Math.floor((z+l)*py)*width+Math.floor((x+span/2)*px));
          const write=4*(j*width+i);
          pixels[write]=Math.round(pixels[read]*weight);
          pixels[write+1]=Math.round(pixels[read+1]*weight*(wood ? .61:.97));
          pixels[write+2]=Math.round(pixels[read+2]*weight*(wood ? .33:.94));
        }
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
    for(const {a,mount,light,lamps,previewTexture} of entries){
      const spec=mount.userData.spec,angle=(a.rotate||0)*Math.PI/180;
      const c=Math.cos(angle),s=Math.sin(angle);
      for(const lamp of lamps||[light])bounce(a,spec,lamp,c,s,previewTexture?.image);
      const dx=(spec.left+spec.right)/2,dy=(spec.top+spec.bottom)/2;
      const gap=Math.max(.03,.07+(a.z||0)+spec.frontZ);
      const scale=Math.min(.54,.060+gap*.75);
      stamp(a.wall||0,a.x+c*dx-s*dy,a.y+s*dx+c*dy,spec.width,spec.height,
        angle,scale,.295/(1+gap*2.8));
    }
    floorReturn();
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
    reflectedLight.indirectDiffuse+=localTransfer.rgb*diffuseColor.rgb*smoothstep(-.6,-.1,roomAxis.y)*1.38;
    // Fill falls off below the track and toward the floor-wall junction.
    float skirting=(1.-abs(roomAxis.y))*exp(-max(0.,ambientPoint.y)*2.25);
    reflectedLight.indirectDiffuse*=vis*(1.-.28*skirting);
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
  // The shadow camera covers the entire room and the planted light well.
  // Only rays through the aperture can carry that shadow. A mullion or
  // light track cannot darken the indirect fill behind an opaque ceiling,
  // the reflected lamps, or a sealed room at night.
  const begin=T.ShaderChunk.lights_fragment_begin.replace(
    /directLight\.color \*= ([^;]+getShadow\( directionalShadowMap[^;]+);/,
    "galleryShadow = $1;");
  for(const mat of building.receivers){
    const compile=mat.onBeforeCompile,key=mat.customProgramCacheKey();
    mat.customProgramCacheKey=()=>key+"-gallery-shadow";
    mat.onBeforeCompile=function(shader,renderer){
      compile.call(this,shader,renderer);
      shader.uniforms.ambientVisibility={value:ao.map};
      shader.vertexShader="varying vec3 ambientPoint;\n"+shader.vertexShader.replace("#include <project_vertex>",
        "#include <project_vertex>\nambientPoint=(modelMatrix*vec4(transformed,1.)).xyz;");
      shader.fragmentShader="varying vec3 ambientPoint;uniform sampler2D ambientVisibility;\n"+shader.fragmentShader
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
  const supports=new WeakSet(),observed=new WeakSet();
  let current=[];
  function refresh(){
    if(signal.aborted)return;
    ao.bake(current);baked=true;invalidate();
  }
  function queue(){
    if(signal.aborted)return;
    clearTimeout(timer);
    timer=setTimeout(refresh,110);
  }
  return {daylight,update,layout(entries){
    current=entries;
    for(const entry of entries){
      if(!entry.artworkReady || observed.has(entry))continue;
      observed.add(entry);
      if(!entry.previewTexture?.image)entry.artworkReady.then(queue);
    }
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
    if(!baked)refresh();else queue();
  }};
}
