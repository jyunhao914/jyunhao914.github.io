import {DataTexture,Source} from "./vendor/three.module.js";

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
// Never bind an incomplete texture when the visitor beats the atlas to
// the doorway. These 4x4 tiles also carry normal, AO and illumination data.
const firstRGB="nJthmJhjkZNwp6yQnaKDsLSbmpx6naCDi4xdc3U+e35DeHpJhohPiIZYZ2UzU1AoWlkrTk0lVlYrZ2tEdXtZen5mg4h1hYl0bm9IZWY2cnA8eXU/fnlHd3RCh4dUmJpllJNOkJBLi49OfoNWeH5Xg4losbixzdbbv8i1usK4u76ZiIpMd3g4cHE3g4RJhohcgIBaXl82iYpfl5l8i49xsrasqK2ej5V+bnNGcXQ7eXo8dnc9goJDjYxMhoZLi41JpKRhl5ldj5NYh4xXl5yDxMvF3ebt3N6w0NGZyMiMwL9oqatYoaJViIo/fX9Bg4RIcnNBhYNcioRMs6x/vbymsK6KoJxinJhVkZBijI9fgYJId3hBhYRKnJtQjItSo6FlpaZznp9sm55wmp5v6evp7fL25ezx4OXT2NaJysR0s69amZhIkJFFlpdNgoM/kZFnfHxecW1BjohOtLGJpqFusKdWrqZoqJ9Ws65nkZRnjJFjpah6Z2Y+l5VcpKFur698ycukxcacyMqp0tfI8/X28/b55+mr1deIw8OCwb9uuLRonppTkY9Mo6FccXAxcHAzeHlDcG9AcnE6fn9Gk49OjII/oJhWrqZqm5Vhrq2Os7OOpqVplZJ0srCIyMegxcao8vLp9vbt3eC58/Xv9/n78vTw4OKnzc+aq65ven1Jg4NkkpFrrax6k5FZbWwxXl0pVFQsZmU5UFAyXF46W1s5XFs1X1ktXlkzZWQ7mpl/jI5alZZgkI1zzMys7+/f8fDl+Pn39vbx4eLW1dbK7O3swsaYpalma3E7VlstaW07YmQ6qqtnhoRJlJBXaWc6QD8lTkw1YFw+Q0MxPkAtNzoqTU4wdXNIenk/hodpX2JQXmFObW5Rmpdz2tm9+fn1/v797u/jycaum5h7enthgYZyW2M8SVApLjUbLjEYWFYwT00peHZEgH9IioddVVAzMjEcTEkxXVk4JyYYJygeLi4fSUgoYWE3ZmU3U1MtJigaMDQiTUs3jYtnu7if8PHm+/v33NvAxcSinJ14bXFMYmpBWGIyPkUiKi4WPUAiYFc4V0wtem9Bf3ZGpp90raV1fHNQhHtUenFUJyUYIyIWKCUZMy4bODMcOjMdJyMSHhwRKywdR0QwcG1ViYpw3t/F6+vW5uWy4uKk1teTztF8ub5kpKpVlptMh41CgIY+jY1CsK1TxsBl0clu2c9439V+4teIzb92p5VTinQ/aVUvVUUlTj8iRjkdQTYdQzwhRT4jS0gqU04yiYRcsq925+Wy6+m+09CM0M2IysaCxsVwwsNkvsFiuLtctrhat7tfuLlfsbBZvrpgwbxkxL1mxr1lzsVxy8Bsua1eiXc/fG05f3I7bGAyY1ctbF4wYVgtWlIrWlIvSkEnn5hgzcWHy8eJ082RurNwubNuurVssaxhr6lYq6xVra5Sq6tWpaZSpKVRqqtTqaZRrKlWsKtWtK1XtatdtqpYsKJTqZ1Sm5JMbWM3WE4nXVMrVEknUkYmVEonZFsxi4NIraFlq55jsapqvbR5pJtWqKNWoZxUp51WoZlNm5tKqapSnZxIkpVGoKBQl5JJqqVSoJlMrqdZqZ5VrKBXpZxSrKFWraNWraRZpppQpptSopdSnJBQmItMmo1NlYVJopRPn5RVpJhcnJFVqZ1gk4tEm5VMl5RKnplRmZRJlJJJkpFJn5tOnJVHkItEn5lOpJ9RpZ1QtKpVsKhVraJMqZ5SpZRFraVOsqhUo5xVsKlRmI9Iqp1Oq5tRqJlXlIZNoZRZn5VVn5NUqp9fo5hZk4pGnJRPqaVRnphOpKFOmJlDk5JFrKZZpZpPkYlFoZVMpaFamZRKo5tQsKhWn5xKko5Kk5FHop5RoZpOn5ZQhnw/gHk+oZdUu7FnwrxunpNXlopSpJlYmJBXmpBamY1LkIlHnpxZqaVUmpFGlIxGqKRZs69csatStbJVlpFIhIBBl5BPoJpXnpdUoJZbnJZahIFHmo1WvbNlvLNZr6lOj4tBnZNKo5tNqKFQpqFXn5ZWpp9UmZFLmpJOnJFglY1U1dXU2tva2trZ2tvcg4P4goP6goP5goP3yMGxycGvycGwycGyf3/zf4Xxf4PzfHzxc3N0UFBPZmZlpqOigWJCgGFCf19AfmBEgYD5gID8gID8gX/638yt4Mys4M2s4c6t1tbW29vb2dnZ2NjagYH6gYH8goL9goP6yMCxycGxysKxycK0foL4iHX2gHj2fof0T1BSQ0NDsbGxmJiXgGFCgGBCf2BBf2BEgX/8gH//gH//gX/938uu38ur38ur4Mys4ODg3Nzc3d3d3d3fgoP7gYL8gYL8goL7ycKzy8O0x8GwyMCyfoT0fYH4f4L4hHDzaWprb29vj4+PW1tbgWJEf2BBgGBBf2BEgX/9gH//gH//gX/93Mms3cmp3cqq3cmp2dna2dnZ3d3d3d3fgYH5goL7gYH5goL4ycK1ycGzx8Cyy8O4fXbwfHv1fnv3gID0U1RViYmJmpqadnV1gWJHfl5Cf2BEfmBGgYD7gH/9gH/9gX/74c6y4M2w4c2v4s6xgH+FgH+Ff36CgH9/T09QT09RTU1QTU5SgX/7gID8gID8gID5h4aLiIiKiIiKiIiJ1NTU29vb3Nzc09PVgIH5gYD8gYD8gID5ZGRpYmJkYmJkY2Nnf4D2f3/4gID6gH/5f3+EgH6HgH6Kf36LUFFRTU5OTk5OTk9SgID8gID+gID9gID8h4eJiIiIioqKiYmJ2tra4ODg4ODg2trbf4L8gH/+gID/gIH8YWFjYGBgYGBgYWFjf3/4f3/6gID7f3/6gH+Qf36Tf3+HgH6JTU9PT09PT09PTU1PgID7gID+gID+gID9iIeJiIiIiIiIiYmJ2dnZ4ODg4ODg2trcf4H7gID+gID+gID8YWFjYGBgYGBgYWFifn/5f3/7f3/6f3/6gn6CgX6Egn6FgX6BUFBRTU5OT09PTk1QgIH4gID7gYD6gYD6iYmKiYmIiYmIiIiH09PU3Nvc3Nvc1NPWf4H7f4H8f4H8gIH6ZGRmYWFhYWFhZGRmf3/4f3/6f3/6f3/60hIRwgogwAQYuhoxLxBCLRJNRBgrOBIy2bsj4Mco1sFUp5xiqauJlZddjYxihohTGzhMQxxFUhFELCRNdKzfeLDgpsrrk7/l3N7d3d3d3d3d3d3ff3/4f3/6f3/6f3/64jorxhspygU2mAgSUiBBPxc7PhIwKQkt7OA03800urI5AAABxcetfX1JYV44oaCEFUJKShQ4VQ02JiZFkbbUlrnWiZecOkhM3t7e3t7e3t7e3t7gf3/4f3/6f3/6f3/63RdNwA4zwAoMdgcWVBJMUBJNRRM+Hgcv582X89+opJBpAQAArKxqqaRbcGY3hH5XEz1EQRMzYg46JSZCl4t8pp6PfHVqenJo3t7e3t7e3t7e3t7gf3/4f3/6f3/6f3/6rg8jnA8ndAsKZggWMxFFLxJFHAw+HQs5z7Z20r52xq13zLWLoJlPoJtQoplQn5VXGzdKRBxFThFCLCRLiYZ+iYd+MTIyPj483t7g3t7g3t7g3t7if3/2f3/4f3/4f3/4imlQiWpRi2lRimlRk5OSk5OUlJSVkZGTgYD5f4D7gID8f3/64OHg4ODf3+Df4uHgkXpkkntkkXljkXpkv768vr69vb29v7/Bfn/6fn/7f4D7gID6Z19JamFKaWBJaWFJimpRimpQimpRimpRjY2MkpKSlZWVj4+RgID8gH//f37+f3/809TV0tLS0tLS1NTTj3pjkHlij3hgjXhiu7y7vr6+u7u7ubm7fn/8fn/9fn/8gID6aGBHamBHaGBGamFHimpRimpQimpQimpRjY2Mk5OTlZWVj4+RgID9gH//f37+f3781NTW0tLS0tLS1NTUj3pkkHlij3lhkHpkubm4ubm5t7e3uLi6fn/8f37+f379gID6amBIaGBGaWBHbGJJiWpQiWlRiWlQiWpRmpmYmZiYmZmYlpWXgH/8gH/+f37+f3784eHj4ODg39/f4eHgj3pljnlij3plkHtlurq7u7u8ubm6vb7Bfn/6f378f378gH/6aWBIaWBGaWBHaWBHmIRalYdXlohWl4lWYEsuVkUsV0UvVEU0fX73dXnzeXn1gH72u7y9jIyMrKyswsHASUE2QzctRjswRT4zg4PjiIXng4HqhYvjOTMvOzQuOTIsOzUvJyYkJSYlJiYlJyYmm4NbmYRZkINTlYZXYEwuW0kwXUsxXUwyfn/1fYH0e4DzfoD2sLCycXFxj4+Pvr28RTwyRzwwQTYqSkE1g4TkgYXngoLxhYLlOzMuPDUsPDUsPDUtJiYlJiYmJiYmJiYmmIBcl39bmoRaloVYQzciRDclQDUhRzwpZma0ZGWzZmazZ2i0bW1uYWFhfX19WVdXPzQqRzksQTIlPjAkgo3weo3vh4rujYjuODMsOTMrOTIqOzQrJiYmJiYmJiYmJiYml35emYBgmoFfmYNeAQACAAACAAACAAACNjY2NjY2NjY2NjY2AAACAAACAAACAQACRDszRjsxQTMqPzMsgYbqgITrgnzzhH7wNzItODIsOzQuPTYuJiYoJiYoJiYoJiYooQJhowJfqwJjtQJmvgFpwAFtxAJxwgJ4pQKClQKJnQOPoQWVpQaZeAmYPQqYKwuZDAyVNA6KXg6Klw+PoA2OkQqLhgmFhQWBZAV6JQR2AgJ3AQF5AQJ5BwR2ZwVulwhncRNrkCdnqgVmjQdKmQg/mAhJbQJWYQFddgFdxgFw4QV3yQRzagh0GBCNHRiYDCCaJSSsxybJqCvexCrl1CXd2iLHwSGyehqkexSSOwyRCgaVBgOGAgGDDAKOTgKLZhF8bguNkBpuYAVOcQs4gQY9vgNOiwNQpANUrwNXVQJYIAFsHQZ9ERCCCB6QBDGhBEfKBEDbID31k0b1pE7uplnUwEvF2jSjzCeCyhyDxxZ5uhFhvBpOsByBNQK2AQekAQWZPSl8RRZUVR4yQDIuOUwuaG83gTQ2vgc33AI7ZgJCDA9XESRrEWV5DHKMC72bEZTCBpvYBHP3anPnyITWkZrRVYnUKkDIjUSwmTqhqCOGniVcpxVTpxh3bwOWCSHABSSwAgFnAwVAAwwyAxVEBBVTKBpLUAkqfQMVXQIOTQQMHRUcIzM5OlNeG4x1GJyFFdmUDtyzB/XILtesNrm2EIXbDIDyGpfyIIbiJnvOHTCxEB6mC1SUC017AgGVAQHnAQG8AQFrAQJVAQNTBAxUAgVXKQRLoRE3vgs0dAUoGBYaH0QQW10cuHVBg19TLnBjGrR2GPuMRcW7CIrQNKfiaK/5LYX7HFb8JJL3JXbtOzDTUyjGZRG5GgWdAQGUCAHUOwKnZQRwWg98MBBfJhBWPANMQwVAPw1NLQNflw9+MSNpFThHLVQ/JXBWNdBlKdVdct9oIfSPX+rfHtX1WLXrSnHxLmj3OGzsGF7lQ5DfhIW7d1S7WinMOT66GhKqZAmWLgdxU1B0PHJ2SYtlTodjgZlilYxctWZrqmaAWDeQPnSAX655Lct9aN+DU/lzQ/BpNvl1N/t0XvmESPWTS/abcuuqiNK3YquuTtakacCjZFWnPx2ieTiRjHSGmT15hDhqdXlscAQEcAQDeAQCgQQCiQUChQQCiwQChgQDbAQCZAUCdgcBfwoCgAsBWw0CLA8CHREBCRMBIRQCOxQCaRQCbxMCWxICUBACTQ4DMgwCCwsCAQgCAQYCAQcBAgcCNwYDagYEMg0DQRcDUgYBQQgCSQgCUQkCPQQCNwMCSwIBmwMBzAYCtgkCcA4DQRUBTRwCSSQBVyoCyy4DsTIDujIDwC4BuSoCqigDZyAEaxoDMhMCCQ0CBAgBAAQAAwMBMAMBNQoCQQkDUhEDLwsDOBACQQsDZwUDTAQDbQMEgQIDOgICGgEBHwYBJhABNR4BSDACW0ICa0MCfUcCu08DplQCk1gBsU8Dyz4BnDEBfSUBcRsBaRQBfhUDbREEGwICAQMAAQQBHBcEHhYCKxsEHCMDFC0DSEIGYiAFoAUDwgECXwIDFAoCIRQCNTcCSj4CY3gEinMEjXkDj2kB1nQB7oMDu4YDl3kEgE0CvUMCoTUDmiADhRsCgQwCYgwCQAICBBADAhMCAgkAAxIBARkBAR0BBh0CMBwBWg4BgwQDcwEBZgEBPwcBUhgCeykEdkoEi1MDoHUCrZ8Es9AEx9EDy7EDvI4Dq3oCnnwEi2cEfFIEYCMDPhABISUCECICAgEBAAAAAQIAAQsBAREBARQBARoCAxYBJRQCgBMDnQsDbAICKgMBMw4CaBcDuCkEsS0Di0QCk0UCoYIDyLUEq5YBvp8Dw5QDrH0ElV8BgGQCakwDaR4BaA4DYgIDIAECAwAABAAAJQUCKB0DIiMCDikCESoDGCkCGicCGiQCFxgBTg4DHQwCEAsDKgsCOwsDVyEEYTkEl1EFiJAErJwDn5gDs10GikEEej0EeVEDWkoBWTMDZyEEVw0DPAUCIQoCCgcCJwwCERgCBy8CBD8BBUcCCU0CFk0CFEMBITADJSUDFx0CEBcCFhMCFRECNRYDRS8DTEgCZUkDdm4EiF8Ek1QFjkMJihcGehoEayADVUcEShcCNQIBHQMBIg8DGxEDGAwDDxMCCSQE";
let sheet,small;
function split(image,scale,target){
  function crop(file,x,y,w,h){
    const c=document.createElement("canvas");
    c.width=w*scale;c.height=h*scale;
    c.getContext("2d").drawImage(image,x*scale,y*scale,c.width,c.height,0,0,c.width,c.height);
    target.set(file+".webp",c);
  }
  crop("garden-canopy",0,0,512,256);
  crop("sky-cloud-atlas",0,576,512,256);
  tiles.forEach((name,i)=>crop(name,i%8*64,256+Math.floor(i/8)*64,64,64));
}
function sample(file){
  if(samples.size)return samples.get(file);
  if(!small){
    small=new Map();
    const canvas=document.createElement("canvas"),rgb=atob(firstRGB);
    canvas.width=32;canvas.height=52;
    const ctx=canvas.getContext("2d"),pixels=ctx.createImageData(32,52);
    for(let i=0,j=0;i<rgb.length;i+=3,j+=4){
      pixels.data[j]=rgb.charCodeAt(i);pixels.data[j+1]=rgb.charCodeAt(i+1);
      pixels.data[j+2]=rgb.charCodeAt(i+2);pixels.data[j+3]=255;
    }
    ctx.putImageData(pixels,0,0);
    split(canvas,1/16,small);
  }
  return small.get(file);
}
export function primeFinishes(){
  if(sheet)return sheet;
  const img=new Image();
  img.crossOrigin="anonymous";
  img.fetchPriority="high";
  img.src=new URL("./materials/arrival-mips.webp?v=fast167",import.meta.url).href;
  sheet=img.decode().then(()=>{
    const ready=new Map();
    split(img,1,ready);
    for(const [file,image] of ready)samples.set(file,image);
    small=null;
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

// Some mobile connections drop a response after the headers have arrived.
// Keep the preview and share the retry as well as the initial transfer.
async function scanTransfer(url,signal){
  for(let attempt=0;;attempt++){
    let response;
    try{
      response=await fetch(url,{priority:"low",signal});
      if(response.ok)return await response.blob();
      throw new Error("Material request failed ("+response.status+")");
    }catch(error){
      const permanent=response && !response.ok && response.status<500;
      if(signal.aborted || permanent || attempt>=2)throw error;
      await new Promise(resolve=>{
        const done=()=>{
          clearTimeout(timer);
          signal.removeEventListener("abort",done);
          resolve();
        };
        const timer=setTimeout(done,500*3**attempt);
        signal.addEventListener("abort",done,{once:true});
      });
      if(signal.aborted)throw error;
    }
  }
}

// Apply at most one large scan per animation frame. A burst of cached
// responses must not force a synchronous upload of the entire estate.
export function finishQueue(renderer){
  const requests=new Map();
  // A full 2048² bitmap can block the first turn while the driver
  // reads it back. For opaque, bottom-up surface scans hand WebGL
  // transferable RGBA pixels, as for the high-resolution gallery art.
  let worker,nextId=0,idleTimer,enabled=typeof Worker==="function" && typeof OffscreenCanvas==="function";
  const decoders=new Map();
  function stopWorker(){
    clearTimeout(idleTimer);
    worker?.terminate();worker=null;
    for(const finish of decoders.values())finish();
    decoders.clear();
  }
  function fallback(){
    enabled=false;stopWorker();
  }
  function pixels(blob){
    return new Promise(resolve=>{
      clearTimeout(idleTimer);
      try{
        if(!worker){
          worker=new Worker(new URL("./artwork-upload-worker.js?v=pass190",import.meta.url));
          worker.onerror=worker.onmessageerror=fallback;
          worker.onmessage=({data:{id,image}})=>{
            decoders.get(id)?.(image);
            decoders.delete(id);
            if(!decoders.size)idleTimer=setTimeout(stopWorker,650);
          };
        }
        const id=++nextId,timer=setTimeout(fallback,5000);
        decoders.set(id,image=>{clearTimeout(timer);resolve(image);});
        worker.postMessage({id,blob,limit:renderer.capabilities.maxTextureSize});
      }catch{
        fallback();resolve();
      }
    });
  }
  let controller=new AbortController(),suspended,resume;
  let pending=[],frame=0,active=false,paused=false,closed=false;
  // Prevent dozens of concurrent full scans from starving one another.
  // The lawn and the shared panorama are visible throughout the grounds.
  const waiting=[];
  let inFlight=0;
  // WebKit can reject both network and blob: URLs during navigation.
  // Stop before it tears down this document. A back/forward cache restore
  // keeps uploaded textures and only repeats interrupted work.
  function interrupt(){
    if(closed || suspended)return;
    suspended=new Promise(resolve=>{resume=resolve;});
    cancelAnimationFrame(frame);frame=0;
    controller.abort();
    stopWorker();
    for(const item of waiting.splice(0))item.reject(controller.signal.reason);
    requests.clear();
  }
  function restore(){
    if(!suspended || closed)return;
    controller=new AbortController();
    suspended=null;
    resume();resume=null;
    schedule();
  }
  window.addEventListener("beforeunload",interrupt);
  window.addEventListener("pagehide",interrupt);
  window.addEventListener("pageshow",restore);
  // Finish responses already in flight, but never drain the outdoor
  // download queue behind a gallery. Bound the decoded backlog as well.
  function pump(){
    while(!paused && !closed && !suspended && inFlight<4 && pending.length+decoders.size<5 && waiting.length)
      waiting.shift().start();
  }
  function transfer(url,signal){
    if(!paused && /\/(?:garden-grass|garden-canopy)\.webp(?:\?|$)/.test(url))return scanTransfer(url,signal);
    return new Promise((resolve,reject)=>{
      const start=()=>{
        inFlight++;
        scanTransfer(url,signal).then(resolve,reject).finally(()=>{
          inFlight--;
          pump();
        });
      };
      waiting.push({start,reject});
      pump();
    });
  }
  let lost=false;
  function lose(){
    lost=true;
    cancelAnimationFrame(frame);frame=0;
    // After a context reset a staging texture has no previously
    // uploaded rows. The preview remains valid until a complete retry.
    for(const entry of pending)if(entry.stage){
      entry.stage.dispose();entry.stage=null;
    }
  }
  function resumeGPU(){lost=false;schedule();}
  renderer.domElement.addEventListener("webglcontextlost",lose);
  renderer.domElement.addEventListener("webglcontextrestored",resumeGPU);
  function schedule(){
    if(active && !closed && !lost && !suspended && pending.length && !frame)frame=requestAnimationFrame(flush);
  }
  // Populate a separate allocation in horizontal strips. Until the last
  // row arrives, even a reflection or an abrupt turn sees a complete mip.
  function advance(entry){
    const {image,texture}=entry;
    const {width,height,data}=image;
    if(!entry.stage){
      const stage=entry.stage=texture.clone();
      stage.source=new Source(image);
      stage.source.dataReady=false;
      stage.flipY=false;
      stage.needsUpdate=true;
      renderer.initTexture(stage);
      entry.y=0;
    }
    const y=entry.y,rows=Math.min(height-y,Math.max(1,Math.floor(245760/width)));
    const bytes=new Uint8Array(data.buffer,data.byteOffset+y*width*4,rows*width*4);
    const strip=new DataTexture(bytes,width,rows);
    // This flag is part of Three's allocation key. Only suppress
    // regeneration during the copy, after allocating with the final key.
    entry.stage.mipmapsAutoUpdate=false;
    try{renderer.copyTextureToTexture(strip,entry.stage,null,{x:0,y});}
    finally{entry.stage.mipmapsAutoUpdate=texture.mipmapsAutoUpdate;}
    entry.y+=rows;
    if(entry.y<height)return false;
    // Same source and sampling parameters share Three's GPU storage.
    // Generate the mip chain once, then retain CPU pixels for restoration.
    texture.dispose();
    texture.source=entry.stage.source;
    texture.flipY=false;
    texture.needsUpdate=true;
    renderer.initTexture(texture);
    texture.source.dataReady=true;
    entry.stage.dispose();
    return true;
  }
  function flush(){
    frame=0;
    const end=performance.now()+3;
    let count=0;
    do{
      const entry=pending[0],{texture,image,loaded}=entry;
      if(image instanceof ImageData){
        try{
          if(!advance(entry))break;
        }catch{
          // WebGL implementations without a working strip copy must
          // still replace the preview, using the already decoded pixels.
          entry.stage?.dispose();
          texture.dispose();
          texture.source=new Source(image);
          texture.flipY=false;
          texture.needsUpdate=true;
          renderer.initTexture(texture);
        }
      }else{
        texture.dispose();
        texture.image=image;
        texture.needsUpdate=true;
        renderer.initTexture(texture);
      }
      pending.shift();
      count+=image.width*image.height;
      loaded?.(texture);
    }while(pending.length && count<600000 && performance.now()<end);
    pump();schedule();
  }
  return {
    followPreview(texture,file){
      if(samples.size || closed)return;
      const initial=texture.image;
      primeFinishes().then(()=>{
        const image=samples.get(file);
        // A small complete scan can win the race with the preview.
        if(closed || !image || texture.image!==initial)return;
        texture.dispose();
        texture.image=image;
        texture.needsUpdate=true;
      });
    },
    async load(texture,url,loaded,failed){
      while(!closed){
        if(suspended){await suspended;continue;}
        const {signal}=controller;
        // Share bytes, never the per-texture orientation or bitmap lifetime.
        if(!requests.has(url)){
          const request=transfer(url,signal).finally(()=>{
            if(requests.get(url)===request)requests.delete(url);
          });
          requests.set(url,request);
        }
        let image;
        try{
          const blob=await requests.get(url);
          if(signal.aborted)continue;
          if(enabled && texture.flipY && blob.size>96*1024){
            image=await pixels(blob);
            if(signal.aborted)continue;
          }
          if(!image)image=await scanPixels(blob,texture,signal);
        }catch(error){
          if(signal.aborted)continue;
          failed?.(error);
          return;
        }
        if(closed){image.close?.();return;}
        pending.push({texture,image,loaded});
        schedule();
        return;
      }
    },
    start(){active=true;paused=false;pump();schedule();},
    pause(){active=false;paused=true;cancelAnimationFrame(frame);frame=0;},
    dispose(){
      renderer.domElement.removeEventListener("webglcontextlost",lose);
      renderer.domElement.removeEventListener("webglcontextrestored",resumeGPU);
      window.removeEventListener("beforeunload",interrupt);
      window.removeEventListener("pagehide",interrupt);
      window.removeEventListener("pageshow",restore);
      interrupt();
      closed=true;resume?.();
      for(const entry of pending){entry.stage?.dispose();entry.image.close?.();}
      pending.length=0;
    }
  };
}

export function finishMap(T,loader,file,url,queue,loaded,failed){
  const key=file.split("?")[0],mip=queue && sample(key);
  if(!mip || !queue)return loader.load(url,loaded,undefined,failed);
  const texture=new T.Texture(mip);
  texture.needsUpdate=true;
  queue.followPreview(texture,key);
  queue.load(texture,url,loaded,failed);
  return texture;
}


// Preserve the same cloud formations from first light to full resolution.
// Lighting analysis keeps its own original atlas, so the provisional pixels
// cannot be mistaken for the final sun transmission sample.
export function previewClouds(T,daylight){
  const source=daylight.uniforms;
  if(source.msLoaded.value)return;
  const key="sky-cloud-atlas.webp",preview=sample(key);
  const atlas=new T.CanvasTexture(preview);
  atlas.flipY=false;atlas.wrapS=T.RepeatWrapping;
  const slot={value:atlas};
  daylight.uniforms={...source,msAtlas:slot,msLoaded:{value:1}};
  function release(){
    if(slot.value===atlas){slot.value=source.msAtlas.value;atlas.dispose();}
  }
  return {update(){
    if(slot.value!==atlas)return;
    if(source.msLoaded.value){release();return;}
    const image=samples.get(key);
    if(image && atlas.image!==image){
      atlas.dispose();atlas.image=image;atlas.needsUpdate=true;
    }
  },dispose:release};
}
