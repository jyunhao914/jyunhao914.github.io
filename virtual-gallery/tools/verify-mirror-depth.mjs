// Recreate the shared side wall at the calligraphy gallery. The cinema
// beyond that opaque wall must not change any interior wall pixels in the
// reflected view, even when the camera is just above the floor.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:800}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,480));});
  const url=new URL("mirror-depth-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
  await page.goto(url);
  const tests=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {buildAuditorium}=await import("./auditorium.js?v=court154");
    const {createFloorReflection}=await import("./lobby-floor-reflection.js?v=atrium162");
    const renderer=new T.WebGLRenderer({logarithmicDepthBuffer:true});
    renderer.setSize(720,405);
    const s=new T.Scene(),camera=new T.PerspectiveCamera(64,16/9,.04,200);
    const slab=new T.Mesh(new T.BoxGeometry(6.2,.14,20.2),new T.MeshStandardMaterial());
    const wall=new T.Mesh(new T.BoxGeometry(.36,4.2,20.2),new T.MeshBasicMaterial({color:0x00ffff}));
    slab.position.y=-.07;wall.position.set(-3.22,2.1,0);s.add(slab,wall);
    const cinema=buildAuditorium(T,s,{x:-7.34,z:-5.8});
    const room=s.getObjectByName("cinema-aisle");
    const reflection=createFloorReflection(T,renderer,s,slab);
    let pixels,now=500;
    s.onAfterRender=r=>{
      const t=r.getRenderTarget();
      pixels=new Uint8Array(t.width*t.height*4);
      r.readRenderTargetPixels(t,0,0,t.width,t.height,pixels);
    };
    function sample(visible){
      room.visible=visible;camera.updateMatrixWorld();
      reflection.render(camera,true,now+=100);
      return pixels;
    }
    const results=[];
    for(const y of [.42,.63,1.12,1.6]){
      camera.position.set(-.49,y,2.43);camera.lookAt(-2.15,.04,-.12);
      const empty=sample(false),occupied=sample(true);
      let tested=0,leaks=0;
      for(let i=0;i<empty.length;i+=4){
        if(empty[i]!==0||empty[i+1]!==255||empty[i+2]!==255)continue;
        tested++;
        if(occupied[i]||occupied[i+1]!==255||occupied[i+2]!==255)leaks++;
      }
      results.push({y,tested,leaks});
    }
    reflection.dispose();cinema.dispose();
    for(const m of [slab,wall]){m.geometry.dispose();m.material.dispose();}
    renderer.dispose();
    return results;
  });
  console.log(engine,tests);
  assert.deepEqual(errors,[]);
  for(const t of tests){assert(t.tested>1200);assert.equal(t.leaks,0);}
}finally{await browser.close();}
