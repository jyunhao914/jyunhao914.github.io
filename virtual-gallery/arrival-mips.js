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

// Apply at most one large scan per animation frame. A burst of cached
// responses must not force a synchronous upload of the entire estate.
export function finishQueue(renderer){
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
    add(texture,image,loaded){
      if(closed){image.close?.();return;}
      pending.push({texture,image,loaded});
      schedule();
    },
    start(){active=true;schedule();},
    dispose(){
      closed=true;cancelAnimationFrame(frame);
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
  const image=new Image();
  image.crossOrigin="anonymous";
  image.decoding="async";
  image.fetchPriority="low";
  image.src=url;
  image.decode().then(async()=>{
    // flipY is set by the caller (e.g. the baked field is top-down).
    // ImageBitmap needs the flip when decoding, not at WebGL upload.
    let pixels=image;
    if(typeof createImageBitmap==="function"){
      try{
        pixels=await createImageBitmap(image,{imageOrientation:texture.flipY?"flipY":"from-image",
          premultiplyAlpha:"none",colorSpaceConversion:"none"});
      }catch{} // Older WebKit: use the decoded HTML image.
    }
    queue.add(texture,pixels,loaded);
  },error=>failed?.(error));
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
