import {readingSurface} from "./art-surface.js?v=pass190";
import * as T from "./vendor/three.module.js";

// Passive inspection has one high-resolution slot. A side ray can find a
// narrow scroll, but grazing another picture must not evict a visible scan.
export function nearbyArtworks(hit){
  const ray=new T.Raycaster(),aim=new T.Vector2();
  const bounds=new T.Box3(),view=new T.Frustum(),vp=new T.Matrix4();
  ray.far=1.9;
  let pending;
  function reset(){pending=undefined;}
  function sample(camera,active,now){
    let next,centered=false;
    for(const x of [0,-.34,.34]){
      ray.setFromCamera(aim.set(x,0),camera);
      const entry=hit(ray);
      if(typeof entry?.a?.loadOriginal==="function"){
        next=entry;centered=x===0;break;
      }
    }
    if(active && !centered && bounds.setFromObject(active.face).distanceToPoint(camera.position)<2.35){
      view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
      if(view.intersectsBox(bounds))next=active;
    }
    // First arrival is immediate. Across a seam, require a stable new aim
    // before switching, and give a missed work longer before releasing it.
    if(active && active!==next){
      if(pending?.from!==active || pending.to!==next)pending={from:active,to:next,since:now};
      if(now-pending.since<(next?300:500))return active;
    }
    reset();
    return next;
  }
  return {sample,reset,get pending(){return !!pending;}};
}

export function artworkDetails(host,renderer,invalidate,signal) {
  let current=null,pending=null;
  // Only one small preview is speculative. Transfer its request and object URL
  // to the new work on arrival, and release it if the route changes.
  function prepare(work){
    if(pending?.work===work)return;
    pending?.controller.abort();pending=null;
    if(!work?.loadReading || navigator.connection?.saveData)return;
    const controller=new AbortController();
    pending={work,controller,url:Promise.resolve().then(()=>work.loadReading(controller.signal)).catch(()=>null)};
  }
  signal.addEventListener("abort",()=>prepare(null),{once:true});
  const ray=new T.Raycaster(),normal=new T.Vector3(),hit=new T.Vector3(),plane=new T.Plane();
  const small=matchMedia("(pointer:coarse), (max-width:700px)").matches;
  const initialRatio=renderer.getPixelRatio();
  const max=renderer.capabilities.maxTextureSize;
  const limit={overview:Math.min(max,small?3072:4096),region:Math.min(max,small?1536:2048)};
  function state(item,name,loaded,total){
    item.state=name;item.entry.face.userData.detailState=name;
    host.dispatchEvent(new CustomEvent("gallerydetail",{detail:{id:item.entry.a.id,state:name,loaded,total,readingReady:Boolean(item.entry.face.userData.readingReady)}}));
  }
  function useMap(item,map){
    const material=item.entry.face.material;
    material.map=material.emissiveMap=map;
    if(map)material.color.setHex(0xffffff);
    material.needsUpdate=true;invalidate();
  }
  function releaseReading(item){
    item.readingController?.abort();
    item.reading?.dispose();item.reading=null;
    item.entry.face.userData.readingReady=false;
  }
  function releaseOriginal(item){
    clearTimeout(item.retryTimer);
    clearTimeout(item.watchdog);
    item.url=null;item.controller?.abort();item.worker?.terminate();item.worker=null;
    if(item.overview&&item.entry.face.material.map===item.overview)useMap(item,item.reading||wallMap(item));
    item.overview?.dispose();item.overview=null;
    item.region?.dispose();item.region=null;item.requested=null;
  }
  function wallMap(item){
    const preview=item.entry.previewTexture;
    return preview?.image ? preview : item.wall;
  }
  function release(item){
    if(item.entry.face.material.map===item.reading&&item.reading)useMap(item,wallMap(item));
    releaseOriginal(item);releaseReading(item);
  }
  function clear(){
    if(!current)return;
    const prev=current;current=null;release(prev);state(prev,"idle");
  }
  signal.addEventListener("abort",clear,{once:true});
  // WebKit cancels preview images at beforeunload. While waiting for
  // the next document, the 1800 ms fallback could still start the entire
  // original. Stop both stages before releasing this document.
  function stopTransfer(){
    prepare(null);
    if(current?.state==="loading" || current?.state==="preview")clear();
  }
  window.addEventListener("beforeunload",stopTransfer,{signal});
  window.addEventListener("pagehide",stopTransfer,{signal});
  function fail(item,retry=false){
    if(current!==item||item.state==="error")return;
    // The overview and most recent crop are valid on their own even if the
    // worker dies while servicing a later request.
    if(item.overview){
      item.worker?.terminate();item.worker=null;
      return;
    }
    releaseOriginal(item);state(item,"error");
    if(retry && !item.retried){
      item.retried=true;
      item.retryTimer=setTimeout(()=>{if(current===item && item.state==="error")choose(item.entry);},1400);
    }
  }
  // A large work can take minutes to download. Only interrupted progress,
  // not the total elapsed time, is a reason to abandon the request.
  function watch(item){
    clearTimeout(item.watchdog);
    item.watchdog=setTimeout(()=>fail(item,item.state==="loading"),45000);
  }
  function reconnect(){
    if(current?.state!=="error")return;
    choose(current.entry,!current.passive);
  }
  window.addEventListener("online",reconnect,{signal});
  renderer.domElement.addEventListener("webglcontextrestored",reconnect,{signal});
  function uploaded(texture){
    let done=false;
    texture.onUpdate=()=>{done=true;};
    try{
      renderer.initTexture(texture);
      if(done && !renderer.getContext().isContextLost())return true;
    }catch{/* Retain the last working surface. */}
    finally{texture.onUpdate=null;}
    texture.dispose();
    return false;
  }
  function textureOf(data,name){
    const tex=new T.DataTexture(data.rgba,data.width,data.height,T.RGBAFormat);
    // Scanlines arrive top first. A negative UV scale registers them to the preview.
    tex.repeat.y=-1;tex.offset.y=1;
    tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
    tex.name=name;tex.needsUpdate=true;return tex;
  }
  function receive(item,data,retried=false){
    if(current!==item||item.controller.signal.aborted)return;
    const {face}=item.entry;
    if(data.type==="error"){fail(item);return;}
    if(data.type==="region-error"){
      item.requested=null;
      item.cooldown=performance.now()+1600;
      return;
    }
    if(data.type==="overview"){
      clearTimeout(item.watchdog);
      const map=textureOf(data,"artwork-original-overview");
      if(!uploaded(map)){
        // Retry the transferred buffer, not a multi-megabyte download.
        if(retried)fail(item);
        else item.retryTimer=setTimeout(()=>receive(item,data,true),400);
        return;
      }
      item.original=data.original;item.overview=map;
      useMap(item,item.overview);releaseReading(item);state(item,"ready");return;
    }
    if(data.type!=="region")return;
    item.requested=null;
    const crop=textureOf(data,"artwork-original-region");
    if(!uploaded(crop)){item.cooldown=performance.now()+1600;return;}
    item.region?.dispose();
    item.region=readingSurface(face,crop,data.rect,item.original);
    invalidate();
  }
  async function loadReading(item){
    const buffered=pending?.work===item.entry.a?pending:null;
    if(buffered)pending=null;
    const controller=buffered?.controller||new AbortController();item.readingController=controller;
    const image=new Image();image.decoding="async";image.crossOrigin="anonymous";
    // Removing src does not guarantee that every decoder settles its
    // promise. Unblock both waits on cancellation, including a route change.
    const cancelled=new Promise(resolve=>{
      controller.signal.addEventListener("abort",()=>{
        image.removeAttribute("src");
        resolve(null);
      },{once:true});
    });
    // Allow one early recovery for a stalled passive preview. Keep the
    // longer allowance for deliberate selections and the retry on slow links.
    const timer=setTimeout(()=>controller.abort(),item.passive && !item.retriedReading?8000:20000);
    try{
      const url=await Promise.race([buffered?.url || item.entry.a.loadReading(controller.signal),cancelled]);
      if(!url){controller.abort();return;}
      if(controller.signal.aborted)return;
      image.src=url;
      await Promise.race([image.decode(),cancelled]);
      if(current!==item || controller.signal.aborted || item.overview)return;
      let pixels=image;
      const scale=Math.min(1,limit.overview/Math.max(image.naturalWidth,image.naturalHeight));
      if(scale<1){
        pixels=document.createElement("canvas");
        pixels.width=Math.max(1,Math.round(image.naturalWidth*scale));pixels.height=Math.max(1,Math.round(image.naturalHeight*scale));
        const ctx=pixels.getContext("2d");ctx.imageSmoothingQuality="high";ctx.drawImage(image,0,0,pixels.width,pixels.height);
      }
      item.reading=new T.Texture(pixels);item.reading.name="artwork-reading-overview";
      item.reading.colorSpace=T.SRGBColorSpace;item.reading.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);item.reading.needsUpdate=true;
      if(!uploaded(item.reading)){item.reading=null;controller.abort();return;}
      useMap(item,item.reading);item.entry.face.userData.readingReady=true;
      host.dispatchEvent(new CustomEvent("galleryreading",{detail:{id:item.entry.a.id}}));
      state(item,item.passive?"reading":item.state);
    }catch{controller.abort();}
    finally{clearTimeout(timer);}
  }
  async function choose(entry,manual=true){
    if(typeof entry?.a?.loadOriginal!=="function"){clear();return;}
    if(current?.entry===entry){
      const upgrade=current.passive && manual;
      const retry=current.state==="error" && (manual || current.passive);
      if(!upgrade && !retry)return;
    }
    if(current?.entry!==entry)clear();
    const item=current??{entry,wall:entry.face.material.map};current=item;
    clearTimeout(item.retryTimer);
    // Merely walking past a large work should not trigger a multi-part
    // original download. A deliberate selection can adopt the same in-flight
    // reading image without dropping back to the wall thumbnail.
    item.passive=!manual && !!entry.a.loadReading;
    if(entry.a.loadReading && !item.reading && !item.readingPromise){
      item.readingPromise=loadReading(item).finally(()=>{item.readingPromise=null;});
    }
    if(item.passive){
      state(item,"preview");
      await item.readingPromise;
      if(current===item && item.passive && !item.reading){
        state(item,"error");
        if(!item.retriedReading){
          item.retriedReading=true;
          item.retryTimer=setTimeout(()=>{
            if(current===item && item.passive && item.state==="error")choose(entry,false);
          },1400);
        }
      }
      return;
    }
    const controller=new AbortController();item.controller=controller;state(item,"loading");
    try{
      if(item.readingPromise){
        // Give a small reading image the first transfer slot. If it stalls, the
        // original still starts and can replace the wall preview independently.
        let timer;
        await Promise.race([item.readingPromise,new Promise(resolve=>{timer=setTimeout(resolve,1800);})]);
        clearTimeout(timer);
      }
      if(current!==item || controller.signal.aborted)return;
      watch(item);
      const url=await entry.a.loadOriginal(controller.signal,(loaded,total)=>{
        if(current===item && !controller.signal.aborted){
          watch(item);
          state(item,"loading",typeof loaded==="object"?loaded.loaded:loaded,typeof loaded==="object"?loaded.total:total);
        }
      });
      if(current!==item || controller.signal.aborted)return;
      watch(item);
      item.url=url;state(item,"decoding");
      const worker=new Worker(new URL("./art-detail-worker.js?v=focus75",import.meta.url),{type:"module"});
      item.worker=worker;
      worker.onmessage=e=>{if(item.worker===worker)receive(item,e.data);};
      worker.onerror=worker.onmessageerror=()=>{if(item.worker===worker)fail(item);};
      worker.postMessage({type:"open",url,limit});
    }catch{if(current===item&&!controller.signal.aborted)fail(item,item.state==="loading");}
  }
  function update(camera){
    const item=current;
    if(!item?.overview || !item.worker || item.state!=="ready" || item.requested || item.cooldown>performance.now())return;
    const {face}=item.entry,W=item.original.width,H=item.original.height,fw=face.geometry.parameters.width,fh=face.geometry.parameters.height;
    face.getWorldDirection(normal);face.getWorldPosition(hit);plane.setFromNormalAndCoplanarPoint(normal,hit);
    const bounds={x0:Infinity,x1:-Infinity,y0:Infinity,y1:-Infinity};
    for(const x of [-1,1])for(const y of [-1,1]){
      ray.setFromCamera({x,y},camera);
      if(!ray.ray.intersectPlane(plane,hit))return;
      face.worldToLocal(hit);
      const u=hit.x/fw+.5,v=.5-hit.y/fh;
      bounds.x0=Math.min(bounds.x0,u);bounds.x1=Math.max(bounds.x1,u);
      bounds.y0=Math.min(bounds.y0,v);bounds.y1=Math.max(bounds.y1,v);
    }
    const {x0,x1,y0,y1}=bounds,spanX=x1-x0,spanY=y1-y0;
    if(x1<=0||y1<=0||x0>=1||y0>=1)return;
    // The renderer may temporarily lower its pixel ratio to keep navigation
    // smooth. Do not swap out a valid detail crop every time that happens.
    const px=Math.max(initialRatio,renderer.getPixelRatio()),cv=renderer.domElement;
    // Ink strokes benefit from oversampling before one overview texel spans a whole screen pixel.
    const hasMore=W>item.overview.image.width || H>item.overview.image.height;
    if(!hasMore || Math.max(cv.clientWidth*px/(item.overview.image.width*spanX),cv.clientHeight*px/(item.overview.image.height*spanY))<.59)return;
    const x=Math.max(0,x0)*W,y=Math.max(0,y0)*H,endX=Math.min(1,x1)*W,endY=Math.min(1,y1)*H;
    const pad=.18,left=Math.max(0,Math.floor(x-(endX-x)*pad)),top=Math.max(0,Math.floor(y-(endY-y)*pad));
    const rect={x:left,y:top,w:Math.min(W,Math.ceil(endX+(endX-x)*pad))-left,h:Math.min(H,Math.ceil(endY+(endY-y)*pad))-top};
    // A wide crop in a smaller texture can actually have fewer source pixels
    // per metre than the full overview. Never replace detail with that crop.
    const density=r=>Math.min(1,limit.region/Math.max(r.w,r.h));
    const best=density(rect),previous=item.region?.rect;
    if(best<=Math.min(item.overview.image.width/W,item.overview.image.height/H))return;
    if(previous && previous.x<=x+.5 && previous.y<=y+.5 && previous.x+previous.w>=endX-.5 && previous.y+previous.h>=endY-.5 &&
       density(previous)>=.80*Math.min(best,cv.clientWidth*px/(spanX*W),cv.clientHeight*px/(spanY*H)))return;
    item.requested=rect;item.worker.postMessage({type:"region",rect});
  }
  return {choose,clear,update,prepare,original:a=>current?.entry.a===a?current.url:null,get active(){return current?.entry;}};
}
