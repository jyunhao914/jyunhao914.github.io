import * as T from "./vendor/three.module.js";
import {mountRenderer,disposeMount} from "./mount-render.js?v=touch100";
import {artworkSource} from "./art-surface.js?v=studio112";
import {makeLabel,placeLabels,refreshLabel} from "./wall-label.js?v=paper96";
import {wallByName,wallPoint} from "./lobby-walls.js?v=stairs115";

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

export function hangLobby(scene,renderer,works,invalidate,resolveSource){
  const root=new T.Group(),entries=[],byWall=new Map(),textures=[],videos=[],targets=[],updates=[];
  root.name="lobby-exhibition";scene.add(root);
  const mounts=mountRenderer(renderer,invalidate),loader=new T.TextureLoader();
  let disposed=false,focus,voice;
  const withSource=artworkSource(resolveSource,()=>disposed);
  function texture(a){
    let tex;
    const video=a.type==="影片" || (a.type==="動態" && !/^data:image|\.gif$/i.test(a.src));
    if(video){
      const v=document.createElement("video");
      v.muted=v.loop=v.playsInline=true;videos.push(v);
      withSource(a.src,src=>{v.src=src;v.play().catch(()=>{});});
      tex=new T.VideoTexture(v);
    }else if((a.type==="圖片" && a.preview) || (resolveSource && (a.type==="圖片" || a.type==="動態"))){
      tex=new T.Texture();
      if(resolveSource){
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
    const tex=texture(a);
    const face=new T.Mesh(new T.PlaneGeometry(),new T.MeshStandardMaterial({
      map:tex,roughness:.93,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.19
    }));
    face.name="lobby-artwork-face";face.userData.a=a;
    const hit=new T.Mesh(new T.PlaneGeometry(),new T.MeshBasicMaterial());
    hit.visible=false;hit.name="lobby-art-hit";hit.userData.signAction="work:"+entries.length;
    const plaque=makeLabel(a,i+1,font,lines,textures);
    const wires=[-1,1].map(()=>block(rail,"lobby-picture-wire",0,0,.034,.0028,1,.0028));
    const entry={a,g,w,face,hit,plaque,wires,tex};
    makeMount(entry);g.add(face,hit,plaque);targets.push(hit);entries.push(entry);
  }
  function align(entry){
    const {a,g,w,mount,wires}=entry;
    const p=wallPoint(w,a.x,a.y,.07+(a.z||0));
    g.position.set(p.x,p.y,p.z);g.rotation.set(0,w.yaw,0);g.rotateZ(T.MathUtils.degToRad(a.rotate||0));
    const source=new T.Vector3(a.lx??0,Math.min(a.ly??1.4,Math.max(.2,w.top-a.y+.14)),a.lz??1.6);
    mounts.align(mount,a,w.top+.045,source);
    entry.source=source;
    const s=mount.userData.spec,theta=T.MathUtils.degToRad(a.rotate||0);
    const pin=mount.getObjectByName("scroll-suspension");
    wires.forEach((wire,i)=>{
      const u=pin?.visible?0:(s.left+s.right)/2+(i?1:-1)*.27*s.width;
      const v=pin?.visible?pin.getObjectByName("scroll-pin").position.y:s.top-.008;
      const x=a.x+u*Math.cos(theta)-v*Math.sin(theta),top=a.y+u*Math.sin(theta)+v*Math.cos(theta);
      const h=w.top+.045-top;
      wire.visible=h>0 && !(pin?.visible && i);
      wire.position.set(x,top+h/2,.034);wire.scale.y=Math.max(0,h);
    });
  }
  function sync(){
    for(const {list} of byWall.values())list.length=0;
    for(const entry of entries){
      const w=wallByName.get(entry.a.room),{rail,list}=track(w);
      if(entry.w!==w){
        entry.w=w;
        entry.g.userData.wallYaw=w.yaw;
        rail.add(...entry.wires);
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
  // Keep shader count bounded even with a completely filled lobby.
  const lights=entries.slice(0,4).map(()=>{
    const light=new T.SpotLight(0xffffff,1,6,.6,.86);
    root.add(light);return light;
  });
  const look=new T.Vector3(),delta=new T.Vector3();
  function frame(camera){
    camera.getWorldDirection(look);
    for(const entry of entries){
      delta.subVectors(entry.g.position,camera.position);
      entry.score=delta.lengthSq()+(delta.dot(look)<0?600:0);
    }
    const nearest=entries.slice().sort((a,b)=>a.score-b.score);
    lights.forEach((light,i)=>{
      const {a,source,g,face}=nearest[i],k=((a.kelvin??3800)-2500)/4500;
      light.position.copy(source).applyMatrix4(g.matrixWorld);
      light.target=face;light.color.setRGB(1,.72+.26*k,.46+.54*k);
      light.intensity=a.power??17;light.angle=T.MathUtils.degToRad(a.angle??32);
    });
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
    dispose(){
      disposed=true;clearFocus();
      for(const v of videos){v.pause();v.removeAttribute("src");v.load();}
      textures.forEach(tex=>tex.dispose());lights.forEach(l=>l.dispose());
      disposeMount(root);mounts.dispose();
    }};
}
