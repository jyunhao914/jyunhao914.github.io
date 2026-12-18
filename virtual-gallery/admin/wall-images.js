import {inlinePhoto,rememberWallImage,wallImage,rememberWallThumbnail,wallThumbnail,readingImage,rememberReadingImage} from "../visitor-catalogue.js?v=speed105";

const longEdge=1600,readingEdge=4096;
const mediaRoot=new URL("../media/",import.meta.url);
function uint32(bytes,i){
  return bytes[i]*0x1000000+(bytes[i+1]<<16)+(bytes[i+2]<<8)+bytes[i+3];
}
function readHeader(uri,prefix,start,n){
  const lead=start%3,p=prefix+4*Math.floor(start/3);
  const raw=atob(uri.slice(p,p+4*Math.ceil((lead+n)/3)));
  return Uint8Array.from(raw.slice(lead,lead+n),c=>c.charCodeAt(0));
}
function staticRaster(work,media){
  const read=(start,n)=>readHeader(work.src,media.prefix,start,n);
  if(media.mime==="image/png"){
    const hdr=read(0,24);
    if(hdr.length<24 || uint32(hdr,0)!==0x89504e47 || uint32(hdr,4)!==0x0d0a1a0a ||
        String.fromCharCode(...hdr.slice(12,16))!=="IHDR")return null;
    // APNG declares animation before the first IDAT. Read chunk headers only;
    // transparent or colour-profiled static PNGs retain their normal treatment.
    for(let offset=8,step=0;offset<media.size*.75 && step<2048;step++){
      const next=read(offset,8);
      if(next.length!==8)return null;
      const name=String.fromCharCode(...next.slice(4));
      if(name==="acTL")return null;
      if(name==="IDAT")return {width:uint32(hdr,16),height:uint32(hdr,20)};
      offset+=uint32(next,0)+12;
    }
    return null;
  }
  if(media.mime==="image/webp"){
    const hdr=read(0,22);
    const encoding=String.fromCharCode(...hdr.slice(12,16));
    if(String.fromCharCode(...hdr.slice(0,4))!=="RIFF" || String.fromCharCode(...hdr.slice(8,12))!=="WEBP" ||
       !["VP8 ","VP8L","VP8X"].includes(encoding) || (encoding==="VP8X" && (hdr[20]&2)))return null;
  }else if(media.mime==="image/jpeg"){
    const hdr=read(0,3);
    if(hdr[0]!==0xff || hdr[1]!==0xd8 || hdr[2]!==0xff)return null;
  }
  return {};
}

function renderSize(canvas,image,w,h,sizes,limit,quality){
  const context=canvas.getContext("2d");
  let encoding="image/webp";
  for(const edge of sizes){
    const scale=Math.min(1,edge/Math.max(w,h));
    canvas.width=Math.max(1,Math.round(w*scale));
    canvas.height=Math.max(1,Math.round(h*scale));
    context.imageSmoothingEnabled=true;context.imageSmoothingQuality="high";
    context.drawImage(image,0,0,canvas.width,canvas.height);
    let src=canvas.toDataURL(encoding,quality);
    if(src.startsWith("data:image/png;") && src.length>limit && encoding==="image/webp"){
      // WebKit may encode PNG for a requested WebP. Preserve real alpha,
      // and use JPEG only if every pixel in the displayed image is opaque.
      const pixels=context.getImageData(0,0,canvas.width,canvas.height).data;
      let opaque=true;
      for(let i=3;i<pixels.length;i+=4)if(pixels[i]!==255){opaque=false;break;}
      encoding=opaque?"image/jpeg":"image/png";
      if(opaque)src=canvas.toDataURL(encoding,quality);
    }
    if(src.startsWith("data:image/") && src.length<=limit)return src;
  }
}

async function makeImages(work,media,thumbnailURL){
  const raster=thumbnailURL?{}:staticRaster(work,media);
  if(!raster)return;
  let image,bitmap;
  const canvas=document.createElement("canvas");
  try {
    if(typeof createImageBitmap==="function" && raster.width && raster.height){
      // Decode large PNGs once at the largest needed viewing size.
      const blob=await (await fetch(work.src)).blob();
      const edge=readingImage(work)?longEdge:readingEdge;
      const sizing=raster.width>=raster.height?{resizeWidth:Math.min(edge,raster.width)}:{resizeHeight:Math.min(edge,raster.height)};
      try { bitmap=await createImageBitmap(blob,{...sizing,resizeQuality:"high"}); }
      catch { /* The DOM decoder remains available on older WebKit. */ }
    }
    if(bitmap)image=bitmap;
    else {
      image=new Image();
      image.src=thumbnailURL || work.src;
      await image.decode();
    }
    const w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
    if(!w||!h)return;
    if(!work.preview && !wallThumbnail(work))
      rememberWallThumbnail(work,renderSize(canvas,image,w,h,[448,360,280,192],14*1024,.78));
    if(thumbnailURL)return;
    if(!wallImage(work))
      rememberWallImage(work,renderSize(canvas,image,w,h,[longEdge,1280,960,640,448],320*1024,.85));
    if(wallImage(work) && !readingImage(work) && Math.max(w,h)>=2400){
      const near=renderSize(canvas,image,w,h,[readingEdge,3584,3072,2560],800*1024,.80);
      if(near && near.length<media.size*.80)rememberReadingImage(work,near);
    }
  } finally {
    bitmap?.close();
    if(image instanceof HTMLImageElement)image.removeAttribute("src");
    canvas.width=canvas.height=1;
  }
}

// Only works already in the public projection reach this point. Reusing a
// preview requires the exact same original, including after private edits.
export async function prepareWallImages(shows,previous=[]){
  const oldShows=new Map(previous.map(show=>[show.id,show]));
  for(const show of shows){
    const previousShow=oldShows.get(show.id);
    if(show===previousShow)continue;
    const oldWorks=new Map(previousShow?.works.map(work=>[work.id,work])||[]);
    for(const work of show.works){
      if(wallImage(work) && readingImage(work))continue;
      const media=inlinePhoto(work);
      if(!media)continue;
      const prior=oldWorks.get(work.id);
      if(prior?.src===work.src){
        rememberWallImage(work,wallImage(prior));
        rememberReadingImage(work,readingImage(prior));
      }
      if(wallImage(work) && readingImage(work))continue;
      try { await makeImages(work,media); }
      catch { /* Missing codecs do not prevent publication of the original. */ }
    }
    if(!show.works.some(work=>wallImage(work) || work.galleryOriginal))continue;
    let budget=144*1024;
    for(const work of show.works){
      if(budget<14*1024 || work.type!=="圖片" || work.preview || typeof work.src!=="string")continue;
      let source;
      if(work.src.startsWith("media/")){
        const url=new URL("../"+work.src,import.meta.url);
        if(url.href.startsWith(mediaRoot.href) && /\.(png|webp|jpe?g)$/i.test(url.pathname))source=url.href;
      }else if(work.galleryOriginal && /^data:image\/(webp|png|jpeg);base64,/.test(work.src))source=work.src;
      if(!source)continue;
      const prior=oldWorks.get(work.id);
      if(prior?.src===work.src)rememberWallThumbnail(work,wallThumbnail(prior));
      if(!wallThumbnail(work)){
        try { await makeImages(work,null,source); }
        catch { /* The public URL still renders if the thumbnail is unavailable. */ }
      }
      budget-=wallThumbnail(work)?.length||0;
    }
  }
}
