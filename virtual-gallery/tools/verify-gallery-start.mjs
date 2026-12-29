// node tools/verify-gallery-start.mjs http://127.0.0.1:19167/virtual-gallery/ [chromium|webkit]
// Keep a real wall scan pending across the first turn. The entry view must
// not wait for it, nor switch the whole room to new shaders when it arrives.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  for(const hall of ["calligraphy","ink-hall"]){
    const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1320,height:810}});
    page.setDefaultTimeout(16000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{
      if(/shader error|GL_INVALID|framebuffer incomplete|feedback loop/i.test(m.text()))errors.push(m.text().slice(0,180));
    });
    let release,requested=false;
    const held=new Promise(resolve=>{release=resolve;});
    await page.route("**/materials/pavilion-lime.webp",async route=>{
      requested=true;
      await held;
      await route.continue();
    });
    await page.addInitScript(async base=>{
      localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
      localStorage.setItem("museum.music.paused","1");
      sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"春季"}));
      const {Scene}=await import(new URL("vendor/three.module.js",base));
      const after=Scene.prototype.onAfterRender;
      let first,faces=0;
      Scene.prototype.onAfterRender=function(renderer,scene,camera){
        after.apply(this,arguments);
        if(camera.parent?.type==="CubeCamera" && renderer.domElement.parentElement?.id==="stage")faces++;
        if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="stage" ||
          !camera.isPerspectiveCamera || renderer.info.render.calls<3)return;
        const programs=renderer.info.programs.length;
        if(!window.startup){
          first=scene.environment;
          window.startup={warm:Boolean(first?.isPMREMTexture),initial:programs,yaw:camera.rotation.y,
            parallel:renderer.extensions.has("KHR_parallel_shader_compile"),burst:0,faces:0,ramp:[]};
        }
        const run=window.startup;
        run.burst=Math.max(run.burst,faces);
        run.faces+=faces;
        faces=0;
        run.turned=Math.abs(camera.rotation.y-run.yaw);
        run.refreshed=Boolean(scene.environment?.isPMREMTexture && scene.environment!==first);
        if(run.refreshed && run.ramp.at(-1)!==scene.environmentIntensity)run.ramp.push(scene.environmentIntensity);
        run.programs=programs;
      };
    },base);
    try{
      await page.goto(base+"#"+hall,{waitUntil:"domcontentloaded"});
      await page.waitForFunction(()=>window.startup && !document.getElementById("roomWait")?.getClientRects().length);
      assert(requested,"hold the wall scan before entry");
      await page.keyboard.down("ArrowLeft");
      await page.waitForFunction(()=>startup.turned>.10);
      release();
      await page.waitForFunction(()=>performance.getEntriesByType("resource").some(r=>r.name.endsWith("/pavilion-lime.webp")&&r.responseEnd>0));
      const moving=await page.evaluate(()=>startup);
      assert(moving.warm,"the first presented frame must already use the final room lighting format");
      assert(!moving.refreshed,"don't capture all six faces during the first turn");
      await page.keyboard.up("ArrowLeft");
      await page.waitForFunction(()=>startup.refreshed && startup.ramp.at(-1)>=.21);
      const {programs,initial,parallel,burst,faces,ramp}=await page.evaluate(()=>startup);
      assert.equal(burst,1,"spread the six environment faces across display frames");
      assert(faces>=6 && ramp.length>=6 && ramp[0]<.02,"complete the cube before easing in indirect light");
      assert(ramp.every((n,i)=>!i || Math.abs(n-ramp[i-1])<.06),"no single-frame brightness jump");
      if(parallel)assert(programs<1.5*initial,"avoid rebuilding all materials when full scans arrive");
      assert.deepEqual(errors,[]);
      console.log("PASS",engine,hall,{initial,programs});
    }finally{
      release();
      await page.close();
    }
  }
}finally{await browser.close();}
