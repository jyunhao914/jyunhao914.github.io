// node tools/verify-visit-speed.mjs http://127.0.0.1:19025/virtual-gallery/ [chromium|webkit]
// Compare runs on the same hardware. Measure the presented camera, not RAF
// requests, shadow maps, floor reflections, or a loading overlay.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
import {readFile} from "node:fs/promises";

const source=await readFile(new URL("../rendering.js",import.meta.url));
const {motionBudget}=await import("data:text/javascript;base64,"+source.toString("base64"));

const budget=motionBudget();
function step(ms,n,moved=true){
  let last;
  for(let i=0;i<n;i++)last=budget.sample(moved,ms);
  return last;
}
assert.equal(step(80,100,false),1.4);
assert.equal(step(500,1),1.4);
assert.equal(step(16,50),1.4,"an isolated pause must not lower the cap");
const low=step(32,90);
assert(low>=.78 && low<1);
assert.equal(step(16,5),low,"do not resize on a short burst of fast frames");
assert(step(16,150)>low);
budget.reset();
assert.equal(step(16,1),1.4);

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  for(const route of ["?entry=grounds","?entry=lobby","#calligraphy","#ink-hall"]){
    const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1440,height:896},deviceScaleFactor:2});
    page.setDefaultTimeout(60000);
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    await page.addInitScript(async base=>{
      localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
      localStorage.setItem("museum.music.paused","1");
      sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"春季"}));
      const {Scene}=await import(new URL("vendor/three.module.js",base));
      const after=Scene.prototype.onAfterRender;
      window.framesDrawn=[];
      Scene.prototype.onAfterRender=function(renderer,scene,camera){
        after.apply(this,arguments);
        if(renderer.getRenderTarget()||!camera.isPerspectiveCamera||renderer.info.render.calls<3)return;
        if(!["stage","lobbyStage"].includes(renderer.domElement.parentElement?.id))return;
        framesDrawn.push([performance.now(),camera.rotation.y]);
      };
    },base);
    const start=Date.now();
    await page.goto(new URL(route,base).href,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.framesDrawn?.length && !document.querySelector(".garden-opening") &&
      !["lobbyMessage","roomWait"].some(id=>document.getElementById(id)?.getClientRects().length));
    const ready=Date.now()-start;
    await page.waitForTimeout(1300);
    await page.evaluate(()=>{framesDrawn.length=0;window.turnStart=performance.now();});
    await page.keyboard.down("ArrowLeft");
    await page.waitForTimeout(3800);
    await page.keyboard.up("ArrowLeft");
    const {frames,ms}=await page.evaluate(()=>({frames:framesDrawn,ms:performance.now()-turnStart}));
    assert.deepEqual(errors,[]);
    assert(frames.length>1 && frames.some(f=>Math.abs(f[1]-frames[0][1])>.1),route+" did not turn");
    const gaps=frames.slice(1).map((f,i)=>f[0]-frames[i][0]).sort((a,b)=>a-b);
    console.log(engine,route,{readyMs:ready,fps:Math.round(frames.length*1000/ms),
      p95Ms:Math.round(gaps[Math.floor(gaps.length*.95)]),maxGapMs:Math.round(gaps.at(-1))});
    await page.close();
  }
}finally{await browser.close();}
