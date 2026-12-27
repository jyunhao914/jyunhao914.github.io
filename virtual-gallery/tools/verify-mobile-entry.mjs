// Usage: node tools/verify-mobile-entry.mjs http://127.0.0.1:19000/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const ios=engine==="webkit";
const browser=ios?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(ios?devices["iPhone 13"]:devices["Pixel 5"]);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  const q=s=>page.locator(s);
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await q("#welcomeBar #welcomeHint").waitFor();
  assert.equal(await q(".guide-steps, #visitorGuide #guideSettings").count(),0);
  assert.equal(await q("dialog[open]").count(),0);
  // The welcome hint describes the on-foot corridor. Check the independent
  // tap shortcut on the directory itself, where it is actually offered.
  assert.equal(await q("#welcomeHint").innerText(),"沿走廊左轉下樓");
  assert.equal(await q("#welcomeBar button, #lobbyDirectoryPanel [data-visitor-guide], #lobbyGuide").count(),0);
  assert.equal(await q("#welcomeBar").evaluate(el=>getComputedStyle(el).pointerEvents),"none");
  assert.deepEqual(await q(".museum-office a[href*='admin/']").allTextContents(),Array(3).fill("進入策展後臺"));
  await q("#lobbyStage .walk-stick").waitFor();
  await q("#lobbyDirectory").tap();
  assert(await q("#welcomeBar").isHidden());
  const room=q('#hallList [data-show="calligraphy"]');
  await room.waitFor();
  assert.match(await room.innerText(),/書法/);
  await page.evaluate(()=>{
    const wait=document.getElementById("portalWait"),v=document.getElementById("visit");
    const timings=window.timings={};
    document.querySelector('[data-show="calligraphy"]').addEventListener("click",()=>timings.start=performance.now(),true);
    const watch=new MutationObserver(()=>{
      if(!wait.hidden && !timings.message){
        timings.message=performance.now();
        timings.label=wait.innerText;
      }
      if(!v.hidden&&!v.inert && v.querySelector("canvas")){
        timings.ready=performance.now();watch.disconnect();
      }
    });
    watch.observe(document.body,{attributes:true,childList:true,subtree:true});
  });
  await room.tap();
  await q("#visit:not([inert]) #stage .walk-stick").waitFor();
  const {start,message,label,ready}=await page.evaluate(()=>window.timings);
  assert.match(label,/載入中/);
  assert(message>=start && message<ready && message-start<400);
  assert(await q("#portalWait").isHidden());
  console.log(engine,"click to loading state",Math.round(message-start),"ms, interactive",Math.round(ready-start),"ms");
  assert.equal(await q("#editLayout").textContent(),"進入策展後臺");
  const editUrl=new URL(await q("#editLayout").getAttribute("href"),base);
  assert.equal(editUrl.searchParams.get("layout"),"calligraphy");
  assert(editUrl.searchParams.get("work"));
  await q("#menuButton").tap();
  await q("#visitMore > summary").tap();
  await q("#visitMore [data-visitor-guide]").tap();
  await q("#visitorGuide[open] .guide-steps").waitFor();
  assert.equal(await q("#guideStep").innerText(),"走到作品面前");
  assert(await q("#welcomeHint").isHidden() && await q("#guideSettings").isVisible());
  await q("#guideDone").tap();
  // Delay the renderer to verify that a direct URL also shows feedback.
  await page.route("**/gallery.js?*",async route=>{
    await new Promise(resolve=>setTimeout(resolve,900));
    await route.continue();
  });
  await page.goto(base+"#ink-hall",{waitUntil:"commit"});
  await q("#roomWait:visible").filter({hasText:"載入中"}).waitFor();
  await q("#stage .walk-stick").waitFor();
  await q("#roomWait").waitFor({state:"hidden"});
  assert(await q("#visitorGuide").isHidden());
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS welcome, room feedback and direct visit");
}finally{await browser.close()}
