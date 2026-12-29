// node tools/verify-frame-cadence.mjs <gallery URL> [chromium|webkit]. Simulate a fixed 30 Hz browser, not GPU load.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
import {readFile} from "node:fs/promises";

// On uncapped displays, genuine 30 fps overload should still adapt.
// On capped displays a missed tick still costs time, including indoors.
const source=await readFile(new URL("../rendering.js",import.meta.url));
const {motionBudget,indoorResolution}=await import("data:text/javascript;base64,"+source.toString("base64"));
globalThis.window={devicePixelRatio:2};
const outdoors=motionBudget(),indoors=indoorResolution();
function simulate(ms){
  outdoors.reset();indoors.reset();
  let outside,inside;
  for(let i=0;i<185;i++){
    outside=outdoors.sample(true,ms);
    inside=indoors.sample("自動",false,1240,760,true,ms);
  }
  return [outside,inside];
}
const tick=1000/30;
assert.deepEqual(simulate(tick),[.78,1]);
globalThis.museumPaced30=true;
assert.deepEqual(simulate(tick),[1.4,1.8]);
assert.deepEqual(simulate(2*tick),[.78,1]);
assert.deepEqual(simulate(tick/2),[1.4,1.8]);
assert.deepEqual(simulate(tick),[.78,1],"cancel the exemption when the display speeds up");
delete globalThis.museumPaced30;
delete globalThis.window;
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1240,height:760},deviceScaleFactor:2});
  page.setDefaultTimeout(45000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|GL_INVALID|framebuffer incomplete|feedback loop/i.test(m.text()))errors.push(m.text().slice(-200));});
  await page.route(/\/media\/music\/|\.(mp3|ogg|m4a|wav)([?#]|$)/i,r=>r.abort());
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,pace:3,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    // Run each generation of callbacks together, on alternate native ticks.
    // Keep performance.now() on this same timeline for keyboard and loading timers.
    const native=requestAnimationFrame.bind(window),now=performance.now.bind(performance);
    const pending=new Map(),step=1000/30,start=now();
    let id=0,tick=0,stamp=start,real=start;
    window.requestAnimationFrame=callback=>{pending.set(++id,callback);return id;};
    window.cancelAnimationFrame=i=>pending.delete(i);
    performance.now=()=>stamp+Math.min(step-.001,now()-real);
    function frame(){
      native(()=>native(frame));
      real=now();stamp=start+(++tick)*step;
      for(const key of [...pending.keys()]){
        const cb=pending.get(key);
        if(!cb)continue;
        pending.delete(key);
        try{cb.call(window,stamp);}catch(e){console.error(e);setTimeout(()=>{throw e;});}
      }
    }
    native(()=>native(frame));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    const log=window.cadence={rows:[],count:0};
    addEventListener("keydown",e=>{if(e.code==="ArrowRight")log.active=true;},true);
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      const el=r.domElement;
      if(el.parentElement?.id!=="stage"||!c.isPerspectiveCamera||r.getRenderTarget())return;
      if(log.last===tick)return;
      log.last=tick;log.count++;
      if(log.active&&log.rows.length<169)log.rows.push({tick,stamp,w:el.width,h:el.height,
        cw:el.clientWidth,ch:el.clientHeight,x:c.position.x,z:c.position.z,yaw:c.rotation.y});
    };
  },base);
  const url=new URL(base);url.hash="calligraphy";
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.cadence?.count>20&&!document.querySelector("#roomWait")?.getClientRects().length);
  await page.keyboard.down("ArrowRight");await page.keyboard.down("w");
  await page.waitForFunction(()=>cadence.rows.length===169);
  await page.keyboard.up("w");await page.keyboard.up("ArrowRight");
  const rows=await page.evaluate(()=>cadence.rows),first=rows[0],last=rows.at(-1);
  const sizes=rows.filter((r,i)=>!i||r.w!==rows[i-1].w||r.h!==rows[i-1].h)
    .map(({stamp,w,h,cw,ch})=>({rafMs:+stamp.toFixed(3),ms:+(stamp-first.stamp).toFixed(3),w,h,cw,ch,ratio:+(w/cw).toFixed(3)}));
  const oneX=rows.some(t=>t.w<=t.cw+1&&t.h<=t.ch+1);
  const moved=rows.filter((r,i)=>i&&r.yaw!==rows[i-1].yaw).length;
  const travel=Math.max(...rows.map(r=>Math.hypot(r.x-first.x,r.z-first.z)));
  console.log(engine,JSON.stringify({sizes,frames:rows.length,duration:last.stamp-first.stamp,turns:moved,travel,oneX}));
  assert.deepEqual(errors,[]);
  assert(rows.every((r,i)=>Math.abs(r.stamp-first.stamp-i*1000/30)<.001),"continuous 30 Hz presentation");
  assert(moved>155 && travel>.3,"camera moves during the test");
  assert.equal(sizes.length,1,"stable cadence must preserve the initial drawing buffer");
  assert(!oneX,"30 Hz cadence alone reduced the drawing buffer to CSS pixels");
}finally{await browser.close();}
