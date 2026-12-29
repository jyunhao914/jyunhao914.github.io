// Check the final GPU allocation, not just the decoded image on the CPU.
// Each sample spans every source row, including boundaries between uploads.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=await (phone?webkit.launch():chromium.launch({channel:"chrome"}));
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route(base+"strip-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"strip-test");
  const results=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {primeFinishes,finishQueue,finishMap}=await import(base+"arrival-mips.js");
    await primeFinishes();
    const renderer=new T.WebGLRenderer(),loader=new T.TextureLoader();
    const stage=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,0,2);
    const quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial());
    stage.add(quad);camera.position.z=1;
    const read=(texture,h)=>{
      const target=new T.WebGLRenderTarget(83,h),out=new Uint8Array(83*h*4);
      quad.material.map=texture;
      renderer.setRenderTarget(target);renderer.render(stage,camera);
      renderer.readRenderTargetPixels(target,0,0,83,h,out);
      renderer.setRenderTarget(null);target.dispose();
      return out;
    };
    const delta=(a,b)=>a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i])),0);
    const next=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const stats=[];
    // Deliberately interrupt the second upload of the same opaque stone.
    // The queue should use the decoded buffer without exposing strip one.
    const rock="outcrop-normal.webp";
    const copy=renderer.copyTextureToTexture.bind(renderer);
    for(const [file,srgb,fail=false] of [["mount/veneer/white_oak_veneer_Diffuse.webp",true],[rock,false],[rock,false,true]]){
      const url=base+"materials/"+file;
      const queue=finishQueue(renderer);
      let tex,rows=0,strips=0,maxBytes=0;
      renderer.copyTextureToTexture=(src,dst,box,offset)=>{
        if(rows!==offset.y)throw Error("gap between adjacent strips");
        rows+=src.image.height;
        maxBytes=Math.max(maxBytes,src.image.data.byteLength);
        strips++;
        if(fail && strips===2)throw Error("blocked copy");
        return copy(src,dst,box,offset);
      };
      const done=new Promise((resolve,reject)=>{
        tex=finishMap(T,loader,file,url,queue,resolve,reject);
      });
      if(srgb)tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=4;
      const preview=tex.image,first=read(tex,64);
      queue.start();
      while(!strips && tex.image===preview)await next();
      if(!strips)throw Error("expected a worker transfer");
      queue.pause();
      const count=strips;
      await next();await next();
      if(strips!==count || delta(first,read(tex,64))!==0)throw Error("partial image became visible");
      queue.start();await done;
      const ref=await loader.loadAsync(url);
      ref.colorSpace=tex.colorSpace;ref.wrapS=ref.wrapT=T.RepeatWrapping;ref.anisotropy=4;
      const h=ref.image.height;
      const mip=delta(read(ref,64),read(tex,64));
      for(const t of [tex,ref]){
        // Inspect an 83-pixel-wide crop at 1:1 rather than filtering
        // the entire width into that strip. Keep sampler state identical.
        t.repeat.x=83/t.image.width;t.offset.x=.375;
      }
      // The first pass checks the shared allocation with its mip chain.
      // Also exercise a full re-upload (e.g. after restoring the context).
      const full=delta(read(ref,h),read(tex,h));
      tex.dispose();tex.needsUpdate=true;
      const restored=delta(read(ref,h),read(tex,h));
      stats.push({file,fail,strips,rows,h,maxBytes,mip,full,restored,gl:renderer.getContext().getError()});
      tex.dispose();ref.dispose();queue.dispose();
    }
    quad.geometry.dispose();quad.material.dispose();renderer.dispose();
    return stats;
  },base);
  console.log(engine,results);
  assert.deepEqual(errors,[]);
  for(const s of results){
    assert.equal(s.gl,0);
    assert(s.strips>1 && (s.fail?s.strips===2:s.rows===s.h) && s.maxBytes<=1024*1024);
    assert(Math.max(s.mip,s.full,s.restored)<=3);
  }
}finally{await browser.close()}
