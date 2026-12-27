// node tools/verify-first-visit.mjs https://…/virtual-gallery/ [chromium|webkit] [slow]
// Use a compressed HTTP server for a representative cold bandwidth test.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [url,engine="chromium",profile]=process.argv.slice(2);
const mobile=engine==="webkit";
if(mobile && profile==="slow")throw Error("Network throttling needs Chromium");
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1440,height:896},deviceScaleFactor:2});
  page.setDefaultTimeout(75000);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.route("**/media/music/**",r=>r.abort());
  if(profile==="slow"){
    const cdp=await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions",{
      offline:false,latency:140,downloadThroughput:250000,uploadThroughput:125000
    });
    await cdp.send("Emulation.setCPUThrottlingRate",{rate:3});
  }
  // No saved preferences, early import or wait for network idle. Include
  // the first-time hint and all work until the first controllable frame.
  await page.goto(url,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>document.querySelector("#lobbyStage:not(.garden-opening) canvas") &&
    !document.getElementById("lobbyMessage").getClientRects().length);
  assert.equal(await page.locator("#welcomeBar, #welcomeHint, #visitorGuide[open]").count(),0);
  const readyMs=await page.evaluate(async()=>{
    const t=Math.round(performance.now());
    const T=await import(new URL("./vendor/three.module.js",location.href));
    const prev=T.Scene.prototype.onAfterRender;
    window.draws=[];
    T.Scene.prototype.onAfterRender=function(r,s,c){
      prev.apply(this,arguments);
      if(!r.getRenderTarget() && c.isPerspectiveCamera && r.domElement.parentElement?.id==="lobbyStage")
        draws.push([performance.now(),c.rotation.y]);
    };
    return t;
  });
  await page.waitForFunction(()=>draws.length);
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(()=>Math.abs(draws.at(-1)[1]-draws[0][1])>.01);
  await page.waitForTimeout(3000);
  await page.keyboard.up("ArrowLeft");
  const metrics=await page.evaluate(()=>{
    const turn=draws.findIndex(d=>Math.abs(d[1]-draws[0][1])>.01);
    const ms=draws.at(-1)[0]-draws[turn][0];
    return {firstTurnMs:Math.round(draws[turn][0]),fps:Math.round((draws.length-turn-1)*1000/ms),
      maxGapMs:Math.round(Math.max(...draws.slice(turn+1).map((d,i)=>d[0]-draws[turn+i][0])))};
  });
  assert.deepEqual(errors,[]);
  assert(metrics.fps>0,"camera must keep moving");
  console.log(engine,profile||"normal",{readyMs,...metrics});
}finally{await browser.close();}
