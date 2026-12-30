// node tools/verify-gallery-uploads.mjs http://127.0.0.1:20300/virtual-gallery/ [chromium|webkit]
// Exercise the real gallery scene, including a forced non-worker browser.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...phone?devices["iPhone 13"]:{viewport:{width:1250,height:800}},reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,150));
  });
  const url=new URL("gallery-upload-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}main,canvas{display:block;width:100vw;height:100vh}</style><main></main>'}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {gallery}=await import("./gallery.js");
    const T=await import("./vendor/three.module.js");
    const shows=await (await fetch("exhibitions.json")).json();
    const host=document.querySelector("main");
    const upload=WebGL2RenderingContext.prototype.texSubImage2D;
    WebGL2RenderingContext.prototype.texSubImage2D=function(...args){
      const image=args.at(-1);
      if(image instanceof ImageData && image.width>3000 && image.height<300){
        window.overview=image;
        window.flipped=this.getParameter(this.UNPACK_FLIP_Y_WEBGL);
      }
      return upload.apply(this,args);
    };
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(!r.getRenderTarget() && c.isPerspectiveCamera && r.domElement.parentElement===host){
        window.face=s.getObjectByName("artwork-face");
        window.renderer=r;
        window.widths=()=>s.getObjectsByProperty("name","artwork-face").map(f=>f.material.map?.image?.width||0);
        if(window.blocked && face.material.map?.image?.width>1 && face.material.map.image.width<500)window.keptPreview=true;
        window.lastGL=r.getContext().getError();
      }
    };
    const source=window.fetch;
    window.calls=[];window.aborted=0;window.workers=0;
    window.fetch=(url,opt)=>{
      const path=new URL(url,location.href).pathname;
      if(path.includes("/media/")){
        calls.push(path);
        if(window.hold)return new Promise((resolve,reject)=>{
          opt.signal.addEventListener("abort",()=>{window.aborted++;reject(opt.signal.reason);},{once:true});
        });
      }
      return source(url,opt);
    };
    window.Worker=class extends Worker {
      constructor(...args){super(...args);window.workers++;}
      terminate(){window.workers--;super.terminate();}
    };
    window.openGallery=async (id,copy=false,privateScene=false)=>{
      window.viewer?.dispose();
      window.face=null;
      const list=shows.find(s=>s.id===id).works;
      const works=copy?structuredClone(list):list;
      const tools=privateScene?{resolveSource:url=>url}:undefined;
      window.viewer=gallery(host,works,()=>{},undefined,undefined,tools,false,!privateScene);
      await viewer.ready;
    };
    window.indices=()=>face.children.filter(o=>o.name==="artwork-tile").map(o=>o.userData.tile.index);
    window.sections=()=>indices().length+(face.getObjectByName("artwork-preview")?.geometry.attributes.position.count||0)/4;
  });

  await page.evaluate(()=>openGallery("handscroll"));
  await page.waitForFunction(()=>face?.material.map?.image?.width>3000 && workers===0);
  assert.equal(await page.evaluate(()=>calls.length),1,"entry should fetch the overview only");
  const pixels=await page.evaluate(async()=>{
    const image=window.overview;
    if(!(image instanceof ImageData)||window.flipped)throw Error("Missing worker scan");
    if(!(face.material.map.image instanceof HTMLImageElement))throw Error("Retained uncompressed scan");
    const c=document.createElement("canvas"),ctx=c.getContext("2d");
    const ref=new Image();ref.src=face.userData.a.src;await ref.decode();
    c.width=ref.width;c.height=ref.height;
    ctx.drawImage(ref,0,0);
    const expected=ctx.getImageData(0,0,c.width,c.height).data;
    let delta=0,n=0;
    for(let y=0;y<c.height;y+=5)for(let x=0;x<c.width;x+=37){
      const i=(y*c.width+x)*4,j=((c.height-1-y)*c.width+x)*4;
      for(let k=0;k<3;k++){delta+=Math.abs(image.data[j+k]-expected[i+k]);n++;}
    }
    return delta/n;
  });
  assert.ok(pixels<1,"wall orientation, colour and resolution must match the source");
  await page.evaluate(()=>viewer.select(0));
  for(const [position,tile] of [[1,15],[0,0],[.5,8],[.75,12],[.25,4],[1,15]]){
    await page.evaluate(value=>viewer.seek(value),position);
    await page.waitForFunction(i=>indices().includes(i),tile);
    const {coverage,count}=await page.evaluate(()=>({coverage:sections(),count:indices().length}));
    assert.equal(coverage,16,"no gaps during eviction");
    assert.ok(count<=(phone?6:9),"bound the active section count");
  }
  await page.evaluate(()=>{window.hold=true;return openGallery("ink-hall");});
  await page.waitForFunction(()=>calls.some(s=>s.includes("/ink/")));
  // A page departure can precede the last frame. Do not let the pump
  // advance between beforeunload and pagehide, or revive a parked room.
  const held=await page.evaluate(()=>{
    dispatchEvent(new Event("beforeunload"));
    dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
    return {calls:calls.length,aborted,workers};
  });
  assert.ok(held.aborted>0 && held.workers===0);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
  assert.equal(await page.evaluate(()=>calls.length),held.calls);
  await page.evaluate(()=>dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true})));
  await page.waitForFunction(previous=>calls.length>previous,held.calls);
  assert.ok(await page.evaluate(previous=>viewer.park() && workers===0 && aborted>previous,held.aborted));
  assert.equal(await page.evaluate(()=>{
    const parked=calls.length;
    dispatchEvent(new PageTransitionEvent("pagehide",{persisted:true}));
    dispatchEvent(new PageTransitionEvent("pageshow",{persisted:true}));
    return calls.length-parked;
  }),0);
  await page.evaluate(()=>{window.hold=false;viewer.reenter(null);});
  await page.waitForFunction(()=>face?.material.map?.image?.height>2000);
  const count=await page.evaluate(()=>calls.length);
  await page.evaluate(()=>openGallery("ink-hall"));
  await page.waitForFunction(()=>face?.material.map?.image?.height>2000);
  assert.equal(await page.evaluate(()=>calls.length),count,"return reuses the same edition");
  // One 503, a corrupt 200 and a longer outage. Also drop the first GPU
  // upload, independently of the failed network response.
  await page.evaluate(async()=>{
    const original=window.fetch;
    window.tried={};
    window.fetch=(url,opt)=>{
      const file=new URL(url,location.href).pathname.split("/").at(-1);
      const n=tried[file]=(tried[file]||0)+1;
      if(file==="wind-bamboo.webp" && n===1)return new Response(null,{status:503});
      if(file==="qingbian.webp" && n===1)return new Response("incomplete",{headers:{"Content-Type":"image/webp"}});
      if(file==="river-fan.webp" && n===1)return Promise.reject(new TypeError("interrupted"));
      if(file==="river-fan.webp" && n<=3)return new Response(null,{status:503});
      return original(url,opt);
    };
    await openGallery("ink-hall",true);
    const init=renderer.initTexture;
    renderer.initTexture=function(texture){
      if(!window.blocked && texture.image?.width===1589){window.blocked=true;return;}
      return init.call(this,texture);
    };
  });
  await page.waitForFunction(()=>window.blocked && tried["river-fan.webp"]>=3 && widths()[0]===1589 && widths()[1]===889);
  await page.waitForFunction(()=>window.keptPreview && workers===0);
  assert.ok(await page.evaluate(()=>widths()[2]===570));
  await page.evaluate(()=>dispatchEvent(new Event("online")));
  await page.waitForFunction(()=>widths()[2]===2200);
  assert.ok(await page.evaluate(()=>tried["wind-bamboo.webp"]===2 && tried["qingbian.webp"]===2));
  // Use a very wide, low-memory source to exercise the real original worker
  // without fetching or exposing a visitor's published original.
  await page.evaluate(async()=>{
    viewer.setPaused(true);
    const T=await import("./vendor/three.module.js");
    const {artworkDetails}=await import("./art-detail.js");
    const canvas=document.createElement("canvas");
    canvas.width=5010;canvas.height=128;
    const source=canvas.toDataURL("image/png");
    const wall=face.material.map;
    window.detailLife=new AbortController();
    window.reader=artworkDetails(document.querySelector("main"),renderer,()=>{},detailLife.signal);
    window.reads=window.originals=0;
    window.item={face:new T.Mesh(new T.PlaneGeometry(8,.25),new T.MeshStandardMaterial({map:wall})),previewTexture:wall,a:{
      id:"test-print",
      async loadReading(){
        window.reads++;
        if(reads===2)await new Promise(resolve=>{window.finishReading=resolve;});
        return face.userData.a.preview;
      },
      async loadOriginal(){
        if(++window.originals===1)throw Error("interrupted");
        return source;
      }
    }};
    window.checkDetail=()=>[reads,originals,item.face.userData.detailState,item.face.material.map.name];
    await reader.choose(item,false);
    await reader.choose(item,false);
  });
  assert.deepEqual(await page.evaluate(()=>checkDetail()),[1,0,"reading","artwork-reading-overview"]);
  await page.evaluate(()=>reader.choose(item));
  assert.deepEqual(await page.evaluate(()=>checkDetail()),[1,1,"error","artwork-reading-overview"]);
  await page.waitForFunction(()=>item.face.userData.detailState==="ready");
  assert.deepEqual(await page.evaluate(()=>checkDetail()),[1,2,"ready","artwork-original-overview"]);
  await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    window.camera=new T.PerspectiveCamera(45,1,.001,100);
    camera.position.z=.4;camera.updateMatrixWorld();
    reader.update(camera);
  });
  await page.waitForFunction(()=>item.face.getObjectByName("artwork-original-region")?.visible);
  assert.ok(await page.evaluate(()=>{
    const get=renderer.getPixelRatio;
    renderer.getPixelRatio=()=>.05;
    reader.update(camera);
    renderer.getPixelRatio=get;
    return item.face.getObjectByName("artwork-original-region").visible;
  }),"motion budget changes cannot hide the reading detail");
  await page.evaluate(async()=>{
    reader.clear();
    const init=renderer.initTexture;
    renderer.initTexture=function(texture){
      if(!window.originalBlocked && texture.name==="artwork-original-overview"){
        window.originalBlocked=true;
        return;
      }
      return init.call(this,texture);
    };
    const passive=reader.choose(item,false),manual=reader.choose(item);
    finishReading();
    await Promise.all([passive,manual]);
  });
  await page.waitForFunction(()=>item.face.userData.detailState==="ready");
  assert.ok(await page.evaluate(()=>window.originalBlocked));
  assert.deepEqual(await page.evaluate(()=>checkDetail()),[2,3,"ready","artwork-original-overview"]);
  // Some decoders leave their promise unsettled even after src is removed.
  // The reading slot must recover without a tap or a full original request.
  await page.evaluate(()=>{
    reader.clear();
    const decode=HTMLImageElement.prototype.decode;
    window.tries=0;
    window.fullBefore=originals;
    item.a.loadReading=async()=>{
      tries++;
      if(tries===1)HTMLImageElement.prototype.decode=function(){
        HTMLImageElement.prototype.decode=decode;
        return new Promise(()=>{});
      };
      return face.userData.a.preview;
    };
    reader.choose(item,false);
  });
  await page.waitForFunction(()=>item.face.userData.detailState==="reading",null,{timeout:13000});
  assert.deepEqual(await page.evaluate(()=>[tries,originals-fullBefore,item.face.material.map.name]),
    [2,0,"artwork-reading-overview"]);
  await page.evaluate(()=>{detailLife.abort();item.face.geometry.dispose();item.face.material.dispose();});
  await page.evaluate(()=>{window.Worker=undefined;return openGallery("ink-hall",true);});
  await page.waitForFunction(()=>face?.material.map?.image?.height>2000);
  assert.ok(await page.evaluate(()=>face.material.map.image instanceof HTMLImageElement && calls.length>0));
  const fresh=await page.evaluate(()=>calls.length);
  assert.ok(fresh>count,"refresh after publication");
  await page.evaluate(()=>openGallery("ink-hall",false,true));
  await page.waitForFunction(()=>face?.material.map?.image?.height>2000);
  assert.equal(await page.evaluate(()=>calls.length),fresh,"private preview bypasses the public scan queue");
  assert.equal(await page.evaluate(()=>{viewer.dispose();return lastGL;}),0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"colour difference",pixels,"roll coverage, pause/resume, cache, interrupted transfers, GPU retry, passive reading, detail retention, fallback, private preview");
}finally{await browser.close();}
