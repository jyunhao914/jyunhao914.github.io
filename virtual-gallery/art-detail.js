import {readingSurface} from "./art-surface.js?v=estate119";
import * as T from "./vendor/three.module.js";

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
    item.url=null;item.controller?.abort();item.worker?.terminate();item.worker=null;
    if(item.overview&&item.entry.face.material.map===item.overview)useMap(item,item.reading||item.entry.previewTexture);
    item.overview?.dispose();item.overview=null;
    item.region?.dispose();item.region=null;item.requested=null;
  }
  function release(item){
    if(item.entry.face.material.map===item.reading&&item.reading)useMap(item,item.entry.previewTexture);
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
    if(current?.state==="loading")clear();
  }
  window.addEventListener("beforeunload",stopTransfer,{signal});
  window.addEventListener("pagehide",stopTransfer,{signal});
  function fail(item){
    if(current!==item||item.state==="error")return;
    releaseOriginal(item);state(item,"error");
  }
  function textureOf(data,name){
    const tex=new T.DataTexture(data.rgba,data.width,data.height,T.RGBAFormat);
    // Scanlines arrive top first. A negative UV scale registers them to the preview.
    tex.repeat.y=-1;tex.offset.y=1;
    tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;
    tex.generateMipmaps=true;tex.anisotropy=Math.min(renderer.capabilities.getMaxAnisotropy(),6);
    tex.name=name;tex.needsUpdate=true;return tex;
  }
  function receive(item,data){
    if(current!==item||item.controller.signal.aborted)return;
    const {face}=item.entry;
    if(data.type==="error"){fail(item);return;}
    if(data.type==="region-error")return;
    if(data.type==="overview"){
      item.original=data.original;item.overview=textureOf(data,"artwork-original-overview");
      useMap(item,item.overview);releaseReading(item);state(item,"ready");return;
    }
    if(data.type!=="region")return;
    item.region?.dispose();
    item.region=readingSurface(face,textureOf(data,"artwork-original-region"),data.rect,item.original);
    invalidate();
  }
  async function loadReading(item){
    const buffered=pending?.work===item.entry.a?pending:null;
    if(buffered)pending=null;
    const controller=buffered?.controller||new AbortController();item.readingController=controller;
    const image=new Image();image.decoding="async";image.crossOrigin="anonymous";
    controller.signal.addEventListener("abort",()=>image.removeAttribute("src"),{once:true});
    try{
      const url=await (buffered?.url || item.entry.a.loadReading(controller.signal));
      if(!url)return;
      if(controller.signal.aborted)return;
      image.src=url;await image.decode();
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
      useMap(item,item.reading);item.entry.face.userData.readingReady=true;
      host.dispatchEvent(new CustomEvent("galleryreading",{detail:{id:item.entry.a.id}}));
      state(item,item.state);
    }catch{controller.abort();}
  }
  async function choose(entry,manual=true){
    if(typeof entry?.a?.loadOriginal!=="function"){clear();return;}
    if(current?.entry===entry && (current.state!=="error"||!manual))return;
    if(current?.entry!==entry)clear();
    const item=current??{entry};current=item;
    const controller=new AbortController();item.controller=controller;state(item,"loading");
    try{
      if(entry.a.loadReading && !item.reading && (!item.readingController||item.readingController.signal.aborted)){
        // Give a small reading image the first transfer slot. If it stalls, the
        // original still starts and can replace the wall preview independently.
        let timer;
        await Promise.race([loadReading(item),new Promise(resolve=>{timer=setTimeout(resolve,1800);})]);
        clearTimeout(timer);
      }
      if(current!==item || controller.signal.aborted)return;
      const url=await entry.a.loadOriginal(controller.signal,(loaded,total)=>{
        if(current===item && !controller.signal.aborted)
          state(item,"loading",typeof loaded==="object"?loaded.loaded:loaded,typeof loaded==="object"?loaded.total:total);
      });
      if(current!==item || controller.signal.aborted)return;
      item.url=url;state(item,"decoding");
      const worker=new Worker(new URL("./art-detail-worker.js?v=focus75",import.meta.url),{type:"module"});
      item.worker=worker;worker.onmessage=e=>receive(item,e.data);worker.onerror=()=>fail(item);
      worker.postMessage({type:"open",url,limit});
    }catch{if(current===item&&!controller.signal.aborted)fail(item);}
  }
  function update(camera){
    const item=current;if(!item?.overview || item.state!=="ready")return;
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
    const px=renderer.getPixelRatio(),cv=renderer.domElement;
    // Ink strokes benefit from oversampling before one overview texel spans a whole screen pixel.
    const hasMore=W>item.overview.image.width || H>item.overview.image.height;
    if(!hasMore || Math.max(cv.clientWidth*px/(item.overview.image.width*spanX),cv.clientHeight*px/(item.overview.image.height*spanY))<.59){
      item.region?.show(false);
      return;
    }
    const x=Math.max(0,x0)*W,y=Math.max(0,y0)*H,endX=Math.min(1,x1)*W,endY=Math.min(1,y1)*H;
    const covers=rect=>rect && rect.x<=x+.5 && rect.y<=y+.5 && rect.x+rect.w>=endX-.5 && rect.y+rect.h>=endY-.5 &&
      Math.min(1,limit.region/Math.max(rect.w,rect.h))>=.80*Math.min(1,cv.clientWidth*px/(spanX*W),cv.clientHeight*px/(spanY*H));
    if(covers(item.region?.rect)){item.region.show(true);return;}
    if(covers(item.requested))return;
    const pad=.18,left=Math.max(0,Math.floor(x-(endX-x)*pad)),top=Math.max(0,Math.floor(y-(endY-y)*pad));
    const rect={x:left,y:top,w:Math.min(W,Math.ceil(endX+(endX-x)*pad))-left,h:Math.min(H,Math.ceil(endY+(endY-y)*pad))-top};
    if(item.requested && ['x','y','w','h'].every(k=>item.requested[k]===rect[k]))return;
    item.requested=rect;item.worker.postMessage({type:"region",rect});
  }
  return {choose,clear,update,prepare,original:a=>current?.entry.a===a?current.url:null,get active(){return current?.entry;}};
}
