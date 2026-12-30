import * as T from "./vendor/three.module.js";

// WebKit can repeat fetch() transfers on a room change. Retain only compressed
// public scans in this document. A new catalogue creates new work objects and
// therefore never reads an older edition of the same artwork path.
const editions=new WeakMap(),files=new Map();
let bytes=0;
async function read(src,edition,signal,retry){
  const cached=files.get(src);
  if(cached && cached.edition===edition && cached.expires>Date.now()){
    files.delete(src);
    files.set(src,cached);
    return cached.blob;
  }
  const response=await fetch(new URL(src,import.meta.url),{
    signal,mode:"same-origin",redirect:"error",cache:retry?"reload":"default"
  });
  if(!response.ok)return null;
  const blob=await response.blob();
  const policy=response.headers.get("Cache-Control")||"";
  const age=Number(response.headers.get("Age"))||0;
  const ttl=Math.min(120,Number(policy.match(/\bmax-age=(\d+)/i)?.[1]??60)-age);
  if(!signal.aborted && ttl>0 && !/no-cache|no-store|private/i.test(policy) && blob.size<2*1024*1024){
    bytes-=files.get(src)?.blob.size||0;
    files.delete(src);
    files.set(src,{blob,edition,expires:Date.now()+1000*ttl});
    bytes+=blob.size;
    while(files.size>96 || bytes>12*1024*1024){
      const oldest=files.keys().next().value;
      bytes-=files.get(oldest).blob.size;
      files.delete(oldest);
    }
  }
  return blob;
}

async function ordinary(src,blob,signal){
  const image=new Image();
  let url;
  const cancel=()=>image.removeAttribute("src");
  signal.addEventListener("abort",cancel,{once:true});
  const timer=setTimeout(cancel,20000);
  try {
    if(blob)url=URL.createObjectURL(blob);
    image.crossOrigin="anonymous";
    image.decoding="async";
    image.src=url || new URL(src,import.meta.url).href;
    await image.decode();
    return image;
  }catch{return null;}
  finally{
    clearTimeout(timer);
    signal.removeEventListener("abort",cancel);
    if(url)URL.revokeObjectURL(url);
  }
}

// The transfer buffer is only needed until initTexture returns. Keep a browser
// image backed by the compressed file for context restoration. Replacing the
// CPU source without changing its version avoids a second WebGL upload.
function retainSource(textures,blob,signal){
  const source=textures[0].source;
  const image=new Image();
  let url;
  try{url=URL.createObjectURL(blob);}catch{return;}
  function release(){
    image.onload=image.onerror=null;
    URL.revokeObjectURL(url);
    signal.removeEventListener("abort",release);
  }
  signal.addEventListener("abort",release,{once:true});
  image.onload=()=>{
    if(image.naturalWidth===source.data?.width && image.naturalHeight===source.data?.height){
      source.data=image;
      for(const texture of textures)if(texture.source===source)texture.flipY=true;
    }
    release();
  };
  image.onerror=release;
  image.decoding="async";
  image.src=url;
}

// Commit only after the driver has received the new scan. Keep the previous
// thumbnail or room swatch usable if the GPU is temporarily unavailable.
function transfer(renderer,textures,image){
  const source=new T.Source(image);
  const previous=textures.map(texture=>({texture,source:texture.source,flipY:texture.flipY}));
  const first=textures[0],onUpdate=first.onUpdate;
  let uploaded=false;
  try{
    for(const texture of textures){
      if(texture.image)texture.dispose();
      texture.source=source;
      texture.flipY=!(image instanceof ImageData);
      texture.needsUpdate=true;
    }
    first.onUpdate=()=>{uploaded=true;onUpdate?.(first);};
    for(const texture of textures)renderer.initTexture(texture);
    if(uploaded && !renderer.getContext().isContextLost())return true;
  }catch{
    // A failed upload should not unwind the render loop or block other works.
  }finally{
    first.onUpdate=onUpdate;
  }
  for(const {texture,source,flipY} of previous){
    texture.dispose();
    texture.source=source;
    texture.flipY=flipY;
    if(texture.image)texture.needsUpdate=true;
  }
  return false;
}

// Per live visitor room. Keep previews immediate, and admit one high-resolution
// scan per frame. Stop the entire pipeline while a room is parked. Each job may
// update several texture transforms that share the same set of physical pixels.
export function galleryUploads(renderer,signal,compact,work,wake){
  if(work && !editions.has(work))editions.set(work,Symbol());
  const edition=editions.get(work);
  const waiting=[],downloaded=[],finished=[],decoding=new Map(),active=new Set(),surfaces=new Map();
  const delayed=new Map();
  const limit=Math.min(4096,renderer.capabilities.maxTextureSize);
  const canDecode=typeof Worker==="function" && typeof OffscreenCanvas==="function";
  let paused=false,sequence=0,slots=0,worker,controller=new AbortController(),idleTimer;
  function stop(){
    clearTimeout(idleTimer);
    idleTimer=null;
    worker?.terminate();
    worker=undefined;
    for(const resume of decoding.values())resume();
    decoding.clear();
  }
  function failed(event){
    event?.preventDefault();
    stop();
    worker=null;
  }
  function unpack(blob){
    return new Promise(resolve=>{
      if(!worker){
        worker=new Worker(new URL("./artwork-upload-worker.js?v=pass190",import.meta.url));
        worker.onerror=worker.onmessageerror=failed;
        worker.onmessage=({data:{id,image}})=>{
          decoding.get(id)?.(image);
          decoding.delete(id);
        };
      }
      const id=++sequence;
      worker.postMessage({id,blob,limit});
      // If the worker script stalls, unblock the frame queue using the same blob.
      const timer=setTimeout(failed,5000);
      decoding.set(id,image=>{clearTimeout(timer);resolve(image);});
    });
  }
  async function download(job,run){
    let blob;
    const request=new AbortController(),cancel=()=>request.abort();
    const timeout=setTimeout(cancel,job.attempt?22000:10000);
    run.addEventListener("abort",cancel,{once:true});
    try{blob=await read(job.src,job.surface?null:edition,request.signal,job.attempt);}
    catch{ /* A transient failure gets a fresh request outside the active slots. */ }
    finally{clearTimeout(timeout);run.removeEventListener("abort",cancel);}
    if(run.aborted)return;
    downloaded.push({job,blob});
    pump();
  }
  async function decode({job,blob},run){
    let image;
    if(blob && !job.native && canDecode && worker!==null){
      try{image=await unpack(blob);}
      catch{failed();}
    }
    if(!image && !run.aborted && (blob || (job.attempt===2 && blob===undefined)))
      image=await ordinary(job.src,blob,run);
    if(!run.aborted){finished.push({job,image,blob});wake?.();}
  }
  function pump(){
    if(paused || signal.aborted)return;
    // Allow the next downloads to overlap decoding, but never accumulate a
    // queue of full-resolution pixel buffers while the camera is moving.
    while(waiting.length && active.size<(compact?6:9)){
      clearTimeout(idleTimer);
      idleTimer=null;
      const job=waiting.shift();
      active.add(job);
      download(job,controller.signal);
    }
    while(downloaded.length && slots<(compact?2:3)){
      slots++;
      decode(downloaded.shift(),controller.signal);
    }
    if(worker && !active.size && !idleTimer)idleTimer=setTimeout(stop,550);
  }
  const backoff=[450,1800,6500,18000];
  function retry(job){
    // Release the first-frame gate after two short retries. Keep recovering
    // the wall in the background even when the browser never reports offline.
    // The scroll scheduler will retry only sections still in view.
    if(job.attempt===2){
      job.complete(null);
      if(!job.surface && !job.group)return;
    }
    if(job.attempt===backoff.length){
      delayed.set(job,null);
      return;
    }
    job.attempt=(job.attempt||0)+1;
    const timer=setTimeout(()=>{
      delayed.delete(job);
      waiting.push(job);
      pump();
    },backoff[job.attempt-1]);
    delayed.set(job,timer);
  }
  function reconnect(){
    for(const [job,timer] of delayed){
      clearTimeout(timer);
      job.attempt=0;
      waiting.push(job);
    }
    delayed.clear();
    pump();
  }
  window.addEventListener("online",reconnect,{signal});
  function suspend(){
    controller.abort();
    for(const timer of delayed.values())clearTimeout(timer);
    stop();
    waiting.unshift(...active);
    active.clear();
    slots=downloaded.length=finished.length=0;
  }
  let parked=false,leaving=false;
  function pause(value){
    value=leaving || value;
    if(paused===value)return;
    paused=value;
    if(paused)suspend();
    else {
      controller=new AbortController();
      reconnect();
    }
  }
  // WebKit can reject newly started requests after beforeunload, while
  // a last animation frame still advances the room. Suspend on departure,
  // and resume only the active room on a back/forward cache restore.
  function depart(){leaving=true;pause(true);}
  window.addEventListener("beforeunload",depart,{signal});
  window.addEventListener("pagehide",depart,{signal});
  window.addEventListener("pageshow",()=>{
    if(!leaving)return;
    leaving=false;
    pause(parked || renderer.getContext().isContextLost());
  },{signal});
  const canvas=renderer.domElement;
  canvas.addEventListener("webglcontextlost",()=>pause(true),{signal});
  canvas.addEventListener("webglcontextrestored",()=>pause(parked),{signal});
  signal.addEventListener("abort",()=>{
    suspend();
    waiting.length=0;
    delayed.clear();
    surfaces.clear();
  },{once:true});
  return {
    pause(value){parked=value;pause(value || renderer.getContext().isContextLost());},
    queue(src,group,texture,complete){
      if(!/^media\/(?:[\w-]+\/)*[\w-]+\.(?:webp|png|jpe?g)$/i.test(src))return false;
      const job={src,group,textures:[texture],complete};
      if(group)waiting.push(job);
      else waiting.unshift(job);
      return true;
    },
    surface(file,texture,loaded){
      let job=surfaces.get(file);
      if(!job){
        job={src:"materials/"+file,surface:true,textures:[],listeners:[],complete(image){
          surfaces.delete(file);
          for(const notify of this.listeners)notify(image);
        }};
        surfaces.set(file,job);
        waiting.push(job);
      }
      job.textures.push(texture);
      return new Promise(resolve=>job.listeners.push(image=>{
        if(image)loaded?.();
        resolve();
      }));
    },
    start(camera){
      for(const job of waiting){
        const p=job.group?.position.clone().project(camera);
        // Start the principal wall and a visible painting in parallel.
        if(job.surface)job.order=job.src==="materials/pavilion-lime.webp"?-1:3;
        else job.order=!p||p.z<0||p.z>1 ? 2 : Math.min(2,Math.max(Math.abs(p.x),Math.abs(p.y)));
      }
      waiting.sort((a,b)=>a.order-b.order);
      pump();
    },
    get awaitingFrame(){return !paused && finished.length>0;},
    present(now,moving){
      if(paused || renderer.getContext().isContextLost())return;
      if(finished.length){
        // Give the first turn precedence over large veneer/stone refinements.
        // Keep advancing smaller images and avoid starving a continuous tour.
        const heavy=item=>item.job.surface && item.image?.width*item.image?.height>2e6;
        let next=0;
        if(moving && heavy(finished[0])){
          finished[0].deadline??=now+240;
          if(now<finished[0].deadline){
            next=finished.findIndex(item=>!heavy(item));
            if(next<0)return;
          }
        }
        const [{job,image,blob}]=finished.splice(next,1);
        active.delete(job);
        slots--;
        if(image && transfer(renderer,job.textures,image)){
          job.complete(image);
          if(image instanceof ImageData)retainSource(job.textures,blob,signal);
        }else{
          if(image)job.native=true;
          else if(blob && files.get(job.src)?.blob===blob){
            // Never serve another decoder the same incomplete response.
            files.delete(job.src);
            bytes-=blob.size;
          }
          retry(job);
        }
      }
      pump();
    },
  };
}
