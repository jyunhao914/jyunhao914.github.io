// Usage: node tools/verify-cascade.mjs http://127.0.0.1:19010/virtual-gallery/ webkit
// Inspect the public garden after its normal visitor camera has drawn the brook.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  page.setDefaultTimeout(45000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(m.type()==="error" || /gl_invalid|shader error|framebuffer incomplete|webgl: invalid/i.test(m.text()))
      errors.push(m.text().slice(0,450));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget() || r.domElement.parentElement?.id!=="lobbyStage" || !c.isPerspectiveCamera)return;
      window.garden={r,s,frames:(window.garden?.frames||0)+1};
    };
  },base);
  await page.goto(base+"?view=air",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.garden?.frames>2&&!document.querySelector(".garden-opening"));
  await page.selectOption(".garden-focus",{label:"溪橋茶亭"});
  await page.waitForFunction(f=>garden.frames>f+3,await page.evaluate(()=>garden.frames));
  const report=await page.evaluate(()=>{
    const {s,r}=garden;
    const falls=s.getObjectByName("garden-cascade"),stream=s.getObjectByName("garden-rill");
    const {position:p,streamUV:uv}=falls.geometry.attributes;
    const {position:sources,speed}=s.getObjectByName("garden-spray").geometry.attributes;
    const uniforms=falls.material.uniforms;
    const landing=[[],[]],lip=[.808,.218],levels=[.218,stream.position.y];
    let error=0,drops=0,first=Infinity,end=-Infinity;
    for(let j=0;j<p.count;j++){
      const tier=uv.getW(j)-1,age=uv.getX(j),fall=uv.getZ(j);
      const expected=lip[tier]-4.905*Math.max(0,age)**2;
      error=Math.max(error,Math.abs(p.getY(j)-expected));
      if(tier===1 && age<=0){
        first=Math.min(first,p.getX(j));
        end=Math.max(end,p.getX(j));
      }
      if(fall===1){
        error=Math.max(error,Math.abs(p.getY(j)-levels[tier]));
        landing[tier].push(p.getX(j));
      }
    }
    // Include splash and falling droplets, excluding the forecourt jets.
    for(let j=0;j<sources.count;j++){
      if(sources.getX(j)<0)continue;
      const t=speed.getW(j),y=sources.getY(j)+speed.getY(j)*t-4.905*t*t;
      error=Math.max(error,Math.min(...levels.map(level=>Math.abs(level-y))));
      drops++;
    }
    return {drops,lanes:landing.map(row=>row.length-1),maxError:error,
      overlap:Math.min(Math.min(...landing[0])-first,end-Math.max(...landing[0])),
      sharedSun:!!uniforms.estateDepth&&uniforms.estateDepth===stream.material.uniforms.estateDepth,
      depth:falls.material.depthWrite,gl:r.getContext().getError()};
  });
  assert(report.lanes.every(n=>n>0));
  assert(report.drops>0 && report.maxError<1e-5);
  assert(report.overlap>0,"upper fall misses the receiving shelf");
  assert(report.sharedSun && report.depth);
  assert.equal(report.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,JSON.stringify(report));
}finally{await browser.close();}
