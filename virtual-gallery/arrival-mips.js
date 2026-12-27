// The first mip of each finish fits in one small request. Full resolution
// images replace the tiles in place without changing shader variants.
// Keep this order in sync with tools/build-arrival-mips.mjs.
export const tiles=[
  "plaster-color","plaster-normal","limestone-color","limestone-normal",
  "canopy-light","boards-color","boards-normal","vein-cut-color",
  "vein-cut-surface","directory-granite-color","directory-granite-normal","directory-granite-rough",
  "mount/walnut-color","mount/walnut-normal","mount/walnut-rough","mount/brush-normal",
  "atrium-light","atrium-return","lobby-field","pier-daylight",
  "lantern-transfer","atrium-interior-reflection","mount/linen-color","mount/linen-normal",
  "mount/veneer/walnut_veneer_Diffuse","mount/veneer/walnut_veneer_Rough","mount/veneer/walnut_veneer_nor_gl","mount/ash-color",
  "mount/veneer/white_oak_veneer_Diffuse","mount/veneer/white_oak_veneer_Rough","mount/veneer/white_oak_veneer_nor_gl","garden-grass",
  "woodland-floor","outcrop-color","outcrop-normal","outcrop-ao",
  "lichen-color","lichen-normal","shale-color","reception-granite-color"
];
const samples=new Map();
let sheet;
export function primeFinishes(){
  if(sheet)return sheet;
  const img=new Image();
  img.crossOrigin="anonymous";
  img.fetchPriority="high";
  img.src=new URL("./materials/arrival-mips.webp?v=fast167",import.meta.url).href;
  sheet=img.decode().then(()=>{
    const crop=(file,x,y,w,h)=>{
      const c=document.createElement("canvas");
      c.width=w;c.height=h;
      c.getContext("2d").drawImage(img,x,y,w,h,0,0,w,h);
      samples.set(file+".webp",c);
    };
    crop("garden-canopy",0,0,512,256);
    crop("sky-cloud-atlas",0,576,512,256);
    tiles.forEach((name,i)=>crop(name,i%8*64,256+Math.floor(i/8)*64,64,64));
  }).catch(()=>{}); // Always allow the full images to load if the preview fails.
  return sheet;
}

// Hand compressed bytes to the decoder. Converting an already decoded
// <img> to a bitmap can synchronously copy and flip a full scan on the
// main thread, even when the eventual GPU upload is queued.
async function scanPixels(blob,texture,signal){
  if(typeof createImageBitmap==="function"){
    try{
      // ImageBitmap doesn't respect UNPACK_FLIP_Y_WEBGL. Read the final
      // material setting here, after its caller set up the texture.
      return await createImageBitmap(blob,{imageOrientation:texture.flipY?"flipY":"from-image",
        premultiplyAlpha:"none",colorSpaceConversion:"none"});
    }catch(error){
      if(signal.aborted)throw error;
    }
  }
  // Some WebKit versions can't decode this format with bitmap options.
  // Reuse the same response and let WebGL orient the HTML image instead.
  const url=URL.createObjectURL(blob),image=new Image();
  const cancel=()=>image.removeAttribute("src");
  signal.addEventListener("abort",cancel,{once:true});
  try{
    image.decoding="async";image.src=url;
    await image.decode();
    return image;
  }finally{
    signal.removeEventListener("abort",cancel);
    URL.revokeObjectURL(url);
  }
}

// Apply at most one large scan per animation frame. A burst of cached
// responses must not force a synchronous upload of the entire estate.
export function finishQueue(renderer){
  const requests=new Map(),controller=new AbortController();
  const {signal}=controller;
  let pending=[],frame=0,active=false,closed=false;
  function schedule(){
    if(active && !closed && pending.length && !frame)frame=requestAnimationFrame(flush);
  }
  function flush(){
    frame=0;
    const end=performance.now()+3;
    let pixels=0;
    do{
      const {texture,image,loaded}=pending.shift();
      texture.dispose();
      texture.image=image;
      texture.needsUpdate=true;
      pixels+=image.width*image.height;
      renderer.initTexture(texture);
      loaded?.(texture);
    }while(pending.length && pixels<600000 && performance.now()<end);
    schedule();
  }
  return {
    async load(texture,url,loaded,failed){
      if(closed)return;
      // Concurrent uses of a surface can have different flip settings and
      // lifetimes. Share only the transfer, not the resulting bitmaps.
      if(!requests.has(url)){
        const request=fetch(url,{priority:"low",signal}).then(response=>{
          if(!response.ok)throw new Error("Material request failed ("+response.status+")");
          return response.blob();
        }).finally(()=>requests.delete(url));
        requests.set(url,request);
      }
      let image;
      try{
        const blob=await requests.get(url);
        if(closed)return;
        image=await scanPixels(blob,texture,signal);
      }catch(error){
        if(!closed)failed?.(error);
        return;
      }
      if(closed){image.close?.();return;}
      pending.push({texture,image,loaded});
      schedule();
    },
    start(){active=true;schedule();},
    dispose(){
      closed=true;cancelAnimationFrame(frame);controller.abort();
      for(const entry of pending)entry.image.close?.();
      pending.length=0;
    }
  };
}

export function finishMap(T,loader,file,url,queue,loaded,failed){
  const mip=samples.get(file.split("?")[0]);
  if(!mip || !queue)return loader.load(url,loaded,undefined,failed);
  const texture=new T.Texture(mip);
  texture.needsUpdate=true;
  queue.load(texture,url,loaded,failed);
  return texture;
}


// Preserve the same cloud formations from first light to full resolution.
// Lighting analysis keeps its own original atlas, so the provisional pixels
// cannot be mistaken for the final sun transmission sample.
export function previewClouds(T,daylight){
  const source=daylight.uniforms,preview=samples.get("sky-cloud-atlas.webp");
  if(!preview || source.msLoaded.value)return;
  const atlas=new T.CanvasTexture(preview);
  atlas.flipY=false;atlas.wrapS=T.RepeatWrapping;
  const slot={value:atlas};
  daylight.uniforms={...source,msAtlas:slot,msLoaded:{value:1}};
  function release(){
    if(slot.value===atlas){slot.value=source.msAtlas.value;atlas.dispose();}
  }
  return {update(){if(source.msLoaded.value)release();},dispose:release};
}
