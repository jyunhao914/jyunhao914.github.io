// node tools/verify-arrival-scans.mjs http://127.0.0.1:20284/virtual-gallery/ [webkit]
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route(base+"scan-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"scan-test");
  const result=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {primeFinishes,finishQueue,finishMap}=await import(base+"arrival-mips.js");
    await primeFinishes();
    const renderer=new T.WebGLRenderer(),loader=new T.TextureLoader();
    const w=32,h=24,target=new T.WebGLRenderTarget(w,h);
    const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());
    camera.position.z=1;scene.add(plane);
    const read=texture=>{
      plane.material.map=texture;
      const data=new Uint8Array(4*w*h);
      renderer.setRenderTarget(target);renderer.render(scene,camera);
      renderer.readRenderTargetPixels(target,0,0,w,h,data);
      renderer.setRenderTarget(null);return data;
    };
    function delta(a,b){
      return a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0);
    }
    const file="garden-grass.webp",url=base+"materials/"+file;
    const fetchScan=window.fetch,bitmap=window.createImageBitmap;
    let requests=0,blob,decodes=0,badSource=0;
    window.fetch=async (...args)=>{
      requests++;
      const response=await fetchScan(...args);
      blob=await response.clone().blob();return response;
    };
    const results=[];
    for(const fallback of [false,true]){
      window.createImageBitmap=async(source,options)=>{
        if(!(source instanceof Blob))badSource++;
        decodes++;
        if(fallback)throw new Error("No bitmap support");
        return bitmap(source,options);
      };
      const queue=finishQueue(renderer),pending=[];
      for(const flip of [false,true]){
        let texture;
        const done=new Promise((resolve,reject)=>{
          texture=finishMap(T,loader,file,url,queue,resolve,reject);
          texture.flipY=flip;
        });
        if(texture.image.width!==64)throw new Error("no preview");
        pending.push(done);
      }
      queue.start();
      const textures=await Promise.all(pending);
      const refURL=URL.createObjectURL(blob);
      const reference=await loader.loadAsync(refURL);
      URL.revokeObjectURL(refURL);
      const samples=textures.map(read);
      const errors=textures.map((t,i)=>{
        if(t.image.width!==reference.image.width)throw new Error("incomplete scan");
        reference.flipY=t.flipY;reference.needsUpdate=true;
        return delta(samples[i],read(reference));
      });
      results.push({errors,flipped:delta(...samples),html:textures[0].image instanceof HTMLImageElement});
      for(const t of [...textures,reference]){t.dispose();t.image.close?.();}
      queue.dispose();
    }
    // Force a route change while the transfer, decode or first upload is pending.
    const cancelled=finishQueue(renderer);
    let signal,callbacks=0,released=0;
    const unexpected=()=>callbacks++;
    window.fetch=async (_,opts)=>{
      signal=opts.signal;
      return new Promise((_,reject)=>signal.addEventListener("abort",()=>reject(signal.reason)));
    };
    const transfer=cancelled.load(null,url,unexpected,unexpected);
    cancelled.dispose();await transfer;
    window.fetch=async()=>new Response(blob);
    for(const late of [false,true]){
      const queue=finishQueue(renderer);
      let resolve;
      const inDecode=new Promise(r=>resolve=r);
      window.createImageBitmap=async()=>{
        resolve();
        if(late)await new Promise(r=>setTimeout(r,10));
        return {close(){released++;}};
      };
      const task=queue.load({flipY:true},url,unexpected,unexpected);
      await inDecode;
      if(!late)await task;
      queue.dispose();await task;
    }
    // Leaving while a shared texture is loading must not kick off any
    // fallback in a dying document. Restore the two maps with one transfer.
    window.createImageBitmap=bitmap;
    const held=finishQueue(renderer);
    let canceled=0,retries=0;
    window.fetch=(_,opts)=>new Promise((resolve,reject)=>{
      opts.signal.addEventListener("abort",()=>{canceled++;reject(opts.signal.reason);});
    });
    const current=[true,false].map(flipY=>held.load({flipY},url,unexpected,unexpected));
    window.dispatchEvent(new Event("beforeunload"));
    window.dispatchEvent(new Event("pagehide"));
    window.fetch=async()=>{retries++;return new Response(blob);};
    await new Promise(resolve=>setTimeout(resolve,30));
    if(canceled!==1 || retries)throw Error("a material request escaped suspension");
    window.dispatchEvent(new Event("pageshow"));
    await Promise.all(current);
    held.dispose();
    if(retries!==1)throw Error("restored two maps without sharing their response");
    const failed=finishQueue(renderer);
    let failures=0,permanent=0;
    window.fetch=async()=>{permanent++;return new Response(null,{status:404})};
    await failed.load({},url,unexpected,()=>failures++);failed.dispose();
    // Saturate the queue and cancel while its first jobs are backing off.
    const burst=finishQueue(renderer);
    let starts=0;
    window.fetch=async()=>{starts++;throw new TypeError("connection lost")};
    const batch=Array.from({length:12},(_,i)=>burst.load({},base+"materials/test-"+i+".webp",unexpected,unexpected));
    await new Promise(r=>setTimeout(r,30));
    burst.dispose();
    await Promise.all(batch);
    await new Promise(r=>setTimeout(r,540));
    window.fetch=fetchScan;window.createImageBitmap=bitmap;
    const gl=renderer.getContext().getError();
    plane.material.dispose();plane.geometry.dispose();target.dispose();renderer.dispose();
    return {starts,permanent,requests,decodes,badSource,aborted:signal.aborted,callbacks,released,failures,gl,results};
  },base);
  console.log(engine,JSON.stringify(result));
  assert.deepEqual(errors,[]);
  assert.equal(result.gl,0);
  assert.equal(result.badSource,0);
  assert.equal(result.requests,2);
  assert.equal(result.decodes,4);
  assert.equal(result.callbacks,0);
  assert.equal(result.released,2);
  assert.equal(result.failures,1);
  assert.equal(result.permanent,1);
  assert.equal(result.starts,4);
  assert(result.aborted);
  assert(result.results[1].html);
  for(const {errors,flipped} of result.results){
    assert(flipped>12,"texture should distinguish top from bottom");
    assert(Math.max(...errors)<=3,"scan differs from the original image");
  }
  console.log("PASS",engine,"arrival material transfer, orientation, fallback and cancellation");
}finally{await browser.close();}
