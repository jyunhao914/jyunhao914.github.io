import {galleryUploads} from "./gallery-uploads.js?v=pass190";
import * as T from "./vendor/three.module.js";
import {cableShader,gripperGeometry} from "./gallery-hanging.js?v=motion194";
import {mountRenderer,disposeMount} from "./mount-render.js?v=motion194";
import {artworkSource,paperFinish} from "./art-surface.js?v=pass190";
import {makeLabel,placeLabels,refreshLabel} from "./wall-label.js?v=estate119";
import {wallByName,wallPoint} from "./lobby-walls.js?v=pass190";

const font=(size,weight)=>weight+" "+size+"px system-ui, sans-serif";
function lines(ctx,text,x,y,width,step,limit){
  let line="";
  for(const c of String(text||"")){
    if(c==="\n" || ctx.measureText(line+c).width>width){
      if(--limit===0){ctx.fillText(line+"…",x,y,width);return;}
      ctx.fillText(line,x,y,width);y+=step;line="";
    }
    if(c!=="\n")line+=c;
  }
  ctx.fillText(line,x,y,width);
}
function inkCard(a){
  const canvas=document.createElement("canvas");canvas.width=960;canvas.height=1280;
  const ctx=canvas.getContext("2d");
  ctx.fillStyle="#e5dcca";ctx.fillRect(0,0,960,1280);ctx.fillStyle="#1c302e";
  ctx.font=font(56,600);lines(ctx,a.title,68,133,820,70,2);
  ctx.font=font(35,400);lines(ctx,a.description||a.artist,68,325,820,57,15);
  return new T.CanvasTexture(canvas);
}
function block(root,name,x,y,z,w,h,d){
  const mesh=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:0x857760,roughness:.43,metalness:.55}));
  mesh.name=name;mesh.position.set(x,y,z);root.add(mesh);return mesh;
}

// Each hanging keeps its own fixed pool of light. Evaluate only its lamp on
// the paper, moulding and label instead of relighting every mesh in the room
// or reallocating a limited number of scene lights as the viewer turns.
const beamGLSL=`
  uniform vec3 lampOrigin, lampAxis, lampFlux;
  uniform vec2 lampCone;
  vec3 lampLight(vec3 delta, vec3 axis){
    float r2=max(.04,dot(delta,delta));
    float alignment=dot(delta,axis)*inversesqrt(r2);
    float aperture=.78*smoothstep(lampCone.x,lampCone.y,alignment)
      +.22*smoothstep(2.*lampCone.x-1.,lampCone.y,alignment);
    float fade=max(0.,1.-r2*r2/1296.); // Soft cut at six metres.
    return lampFlux*(aperture*fade*fade/r2);
  }
`;
function illuminate(group,uniforms){
  const seen=new Set();
  group.traverse(({material:m})=>{
    if(!m?.isMeshStandardMaterial || seen.has(m))return;
    seen.add(m);
    const prepare=m.onBeforeCompile,key=m.customProgramCacheKey();
    m.customProgramCacheKey=()=>key+"-lobby-lamp";
    m.onBeforeCompile=function(shader,renderer){
      prepare.call(this,shader,renderer);
      Object.assign(shader.uniforms,uniforms);
      shader.fragmentShader=beamGLSL+shader.fragmentShader.replace("#include <lights_fragment_begin>",`
        #include <lights_fragment_begin>
        {
          vec3 deltaLamp=(viewMatrix*vec4(lampOrigin,1.)).xyz-geometryPosition;
          IncidentLight lamp;
          lamp.direction=normalize(deltaLamp);
          lamp.color=lampLight(deltaLamp,mat3(viewMatrix)*lampAxis);
          lamp.visible=true;
          // A finite diffuser softens the reflection on gilded frame edges.
          PhysicalMaterial finish=material;
          finish.roughness=min(1.,sqrt(pow2(finish.roughness)+.16));
          #ifdef USE_ANISOTROPY
            finish.alphaT=mix(pow2(finish.roughness),1.,pow2(finish.anisotropy));
          #endif
          #ifdef USE_CLEARCOAT
            finish.clearcoatRoughness=min(1.,sqrt(pow2(finish.clearcoatRoughness)+.16));
          #endif
          RE_Direct(lamp,geometryPosition,geometryNormal,geometryViewDir,
            geometryClearcoatNormal,finish,reflectedLight);
        }
      `);
    };
  });
}
function wallSpill(uniforms){
  // Modulate the wall's own colour, preserving wood grain, joints and shadows.
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      varying vec3 point;
      varying vec2 coord;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        point=p.xyz;coord=uv;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:beamGLSL+`
      varying vec3 point;
      varying vec2 coord;
      void main(){
        vec2 edge=smoothstep(vec2(0.),vec2(.16),min(coord,1.-coord));
        vec3 spill=lampLight(lampOrigin-point,lampAxis);
        gl_FragColor=vec4(.29*edge.x*edge.y*spill/(3.+spill),0.);
      }`});
  const mesh=new T.Mesh(new T.PlaneGeometry(),mat);
  mesh.name="lobby-wall-spill";mesh.raycast=()=>{};mesh.renderOrder=-2;
  return mesh;
}

export function hangLobby(scene,renderer,works,invalidate,resolveSource,visit){
  const root=new T.Group(),entries=[],byWall=new Map(),textures=[],videos=[],targets=[],updates=[];
  root.name="lobby-exhibition";scene.add(root);
  // Public walls share the gallery decoder. A single synchronous upload
  // of all six mounts used to block the first turn towards the entrance.
  const loading=visit && !resolveSource ? new AbortController() : null;
  const uploads=loading?galleryUploads(renderer,loading.signal,visit.compact,works[0],invalidate):null;
  const mounts=mountRenderer(renderer,invalidate,undefined,undefined,uploads),loader=new T.TextureLoader();
  let disposed=false,focus,voice;
  const withSource=artworkSource(resolveSource,()=>disposed);
  function texture(a,g){
    let tex;
    const video=a.type==="影片" || (a.type==="動態" && !/^data:image|\.gif$/i.test(a.src));
    if(video){
      const v=document.createElement("video");
      v.muted=v.loop=v.playsInline=true;videos.push(v);
      withSource(a.src,src=>{v.src=src;v.play().catch(()=>{});});
      tex=new T.VideoTexture(v);
    }else if((a.type==="圖片" && (a.preview || (uploads && !/\.gif$/i.test(a.src)))) || (resolveSource && (a.type==="圖片" || a.type==="動態"))){
      tex=new T.Texture();
      if(resolveSource || uploads){
        const paper=document.createElement("canvas");
        paper.width=paper.height=1;
        const ctx=paper.getContext("2d");
        ctx.fillStyle="#c8bcaa";ctx.fillRect(0,0,1,1);
        tex.image=paper;tex.needsUpdate=true;
      }
      let full=false;
      const images=new T.ImageLoader();
      function apply(image){
        if(disposed)return;
        if(tex.image)tex.dispose();
        tex.image=image;tex.needsUpdate=true;invalidate();
      }
      if(a.preview)withSource(a.preview,src=>images.load(src,image=>{if(!full)apply(image);}));
      if(!uploads?.queue(a.src,g,tex,()=>{full=true;invalidate();}))
        withSource(a.src,src=>images.load(src,image=>{full=true;apply(image);}));
      if(resolveSource && (a.type==="動態" || /^data:image\/gif|\.gif$/i.test(a.src)))updates.push(tex);
    }else if(a.type==="圖片" || a.type==="動態"){
      tex=loader.load(a.src,()=>{if(!disposed)invalidate();});
      if(a.type==="動態" || /^data:image\/gif|\.gif$/i.test(a.src))updates.push(tex);
    }else tex=inkCard(a);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),8);
    textures.push(tex);return tex;
  }
  function makeMount(entry){
    const {g,a,face,hit}=entry;
    if(entry.mount){
      disposeMount(entry.mount);
      refreshLabel(entry.plaque,a,entry.plaque.userData.number,font,lines);
    }
    const mount=entry.mount=mounts.build(a),s=mount.userData.spec;
    illuminate(mount,entry.lamp);
    g.add(mount);
    face.scale.set(s.w,s.h,1);face.position.z=s.faceZ;
    hit.scale.set(s.width,s.height,1);
    hit.position.set((s.left+s.right)/2,(s.bottom+s.top)/2,s.frontZ+.001);
  }
  function track(w){
    if(!byWall.has(w)){
      const rail=new T.Group();rail.position.set(w.x,w.floor||0,w.z);rail.rotation.y=w.yaw;root.add(rail);
      block(rail,"lobby-hanging-track",0,w.top+.045,.014,w.width,.023,.026);
      byWall.set(w,{rail,list:[]});
    }
    return byWall.get(w);
  }
  for(const [i,a] of works.entries()){
    const w=wallByName.get(a.room);
    if(!w)continue;
    const {rail}=track(w);
    const g=new T.Group();g.name="lobby-mounted-work";g.userData.wallYaw=w.yaw;root.add(g);
    const tex=texture(a,g);
    const face=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({
      map:tex,roughness:.93,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.19
    }));
    face.name="lobby-artwork-face";face.userData.a=a;
    if(a.type==="圖片" && !/^data:image\/gif|\.gif$/i.test(a.src))paperFinish(face.material,a);
    const hit=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
    hit.visible=false;hit.name="lobby-art-hit";hit.userData.signAction="work:"+entries.length;
    const plaque=makeLabel(a,i+1,font,lines,textures);
    const steel=new T.MeshStandardMaterial({color:0xa3a69e,roughness:.32,metalness:.51});
    const cable=steel.clone();cable.onBeforeCompile=cableShader;
    const wires=[-1,1].map(()=>{
      const wire=new T.Mesh(new T.CylinderGeometry(.0012,.0012,1,14),cable);
      wire.name="lobby-picture-wire";rail.add(wire);return wire;
    });
    const grips=wires.map(()=>{
      const grip=new T.Mesh(gripperGeometry(),steel);
      grip.name="lobby-picture-gripper";grip.scale.set(.014,.027,.014);rail.add(grip);return grip;
    });
    const sliders=wires.map(()=>block(rail,"lobby-track-slider",0,0,0,.026,.028,.015));
    const lamp={lampOrigin:{value:new T.Vector3()},lampAxis:{value:new T.Vector3()},
      lampFlux:{value:new T.Vector3()},lampCone:{value:new T.Vector2()}};
    const spill=wallSpill(lamp);rail.add(spill);
    illuminate(face,lamp);illuminate(plaque,lamp);
    const entry={a,g,w,face,hit,plaque,wires,grips,sliders,tex,lamp,spill};
    makeMount(entry);g.add(face,hit,plaque);targets.push(hit);entries.push(entry);
  }
  function align(entry){
    const {a,g,w,mount,wires,sliders,lamp,spill,face}=entry;
    const p=wallPoint(w,a.x,a.y,.07+(a.z||0));
    g.position.set(p.x,p.y,p.z);g.rotation.set(0,w.yaw,0);g.rotateZ(T.MathUtils.degToRad(a.rotate||0));
    const source=new T.Vector3(a.lx??0,Math.min(a.ly??1.4,Math.max(.2,w.top-a.y+.14)),a.lz??1.6);
    mounts.align(mount,a,w.top+.045,source);
    g.updateWorldMatrix(true,false);
    const origin=lamp.lampOrigin.value.copy(source).applyMatrix4(g.matrixWorld);
    lamp.lampAxis.value.subVectors(origin,face.getWorldPosition(new T.Vector3())).normalize();
    const k=((a.kelvin??3800)-2500)/4500,angle=T.MathUtils.degToRad(a.angle??32);
    lamp.lampFlux.value.set(1,.72+.26*k,.46+.54*k).multiplyScalar(a.power??17);
    lamp.lampCone.value.set(Math.cos(angle*1.12),Math.cos(angle*.25));
    spill.position.set(0,(w.bottom+w.top)/2,.0005);
    spill.scale.set(w.width,w.top-w.bottom,1);
    const s=mount.userData.spec,theta=T.MathUtils.degToRad(a.rotate||0);
    const pin=mount.getObjectByName("scroll-suspension");
    wires.forEach((wire,i)=>{
      const u=pin?.visible?0:(s.left+s.right)/2+(i?1:-1)*.27*s.width;
      const v=pin?.visible?pin.getObjectByName("scroll-pin").position.y:s.top-.008;
      const x=a.x+u*Math.cos(theta)-v*Math.sin(theta),top=a.y+u*Math.sin(theta)+v*Math.cos(theta);
      const h=w.top+.045-top,slider=sliders[i];
      const grip=entry.grips[i];
      wire.visible=slider.visible=grip.visible=h>0 && !(pin?.visible && i);
      if(!wire.visible)return;
      // From the slider socket down to the scroll pin or frame's rear face.
      const z=pin?.visible ? .023 : .07+(a.z||0)+s.backZ+Math.min(.001,(s.faceZ-s.backZ)*.2);
      slider.position.set(x,w.top+.045,.026);
      wire.position.set(x,top+h/2,(z+.026)/2);
      wire.scale.y=Math.hypot(h,.026-z);wire.rotation.x=Math.atan2(.026-z,h);
      grip.rotation.x=wire.rotation.x;
      grip.scale.y=Math.min(.027,wire.scale.y);
      grip.position.set(x,top,z).lerp(wire.position,grip.scale.y/wire.scale.y);
    });
  }
  function sync(){
    for(const {list} of byWall.values())list.length=0;
    for(const entry of entries){
      const w=wallByName.get(entry.a.room),{rail,list}=track(w);
      if(entry.w!==w){
        entry.w=w;
        entry.g.userData.wallYaw=w.yaw;
        rail.add(...entry.wires,...entry.sliders,...entry.grips,entry.spill);
      }
      list.push(entry);
      align(entry);
    }
    for(const [w,{list,rail}] of byWall){
      rail.visible=!!list.length;
      if(list.length)placeLabels(list,w.width/2,w.width/2,w.top);
    }
    root.updateMatrixWorld(true);invalidate();
  }
  sync();
  // An aerial visitor sees each work at thumbnail scale. Start full
  // scans before approaching the glazing and never downgrade on exit.
  // A collection without thumbnails still gets all scans immediately.
  let started=false;
  function startScans(camera){
    started=true;
    camera.updateMatrixWorld();
    uploads.start(camera);
  }
  if(uploads && (!visit.outside || works.some(a=>a.type==="圖片" && !a.preview)))startScans(visit.camera);
  function frame(camera,now,moving,outside){
    if(uploads && !started && (!outside || camera.position.lengthSq()<19*19))startScans(camera);
    if(uploads?.awaitingFrame){
      uploads.present(now,moving);
      if(uploads.awaitingFrame)invalidate();
    }
    updates.forEach(t=>{if(t.image)t.needsUpdate=true;});
  }
  function clearFocus(){
    if(voice){voice.pause();voice.removeAttribute("src");voice=null;}
    if(!focus)return;
    const {controller,entry,tex}=focus;
    controller.abort();
    entry.face.material.map=entry.face.material.emissiveMap=entry.tex;
    entry.face.material.needsUpdate=true;tex?.dispose();focus=null;
  }
  async function detail(entry){
    clearFocus();
    const {a,face}=entry;
    if(a.type==="語音" && a.src){
      const clip=voice=new Audio();
      withSource(a.src,src=>{
        if(voice!==clip)return;
        clip.src=src;clip.play().catch(()=>{});
      });
    }
    if(!a.loadOriginal)return;
    const controller=new AbortController(),signal=controller.signal;
    const current=focus={entry,controller};
    for(const load of [a.loadReading,a.loadOriginal]){
      if(!load || signal.aborted)continue;
      try{
        const url=await load(signal);
        if(signal.aborted)return;
        const tex=await loader.loadAsync(url);
        if(signal.aborted){tex.dispose();return;}
        tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
        current.tex?.dispose();current.tex=tex;
        face.material.map=face.material.emissiveMap=tex;face.material.needsUpdate=true;invalidate();
      }catch{ /* The wall preview stays in place when detail is unavailable. */ }
    }
  }
  return {targets,entries,sync,frame,detail,clearFocus,makeMount,
    pause(value){
      if(started)uploads?.pause(value);
      for(const v of videos){
        if(value)v.pause();
        else if(v.hasAttribute("src"))v.play().catch(()=>{});
      }
    },
    dispose(){
      disposed=true;loading?.abort();clearFocus();
      for(const v of videos){v.pause();v.removeAttribute("src");v.load();}
      textures.forEach(tex=>tex.dispose());
      disposeMount(root);mounts.dispose();
    }};
}
