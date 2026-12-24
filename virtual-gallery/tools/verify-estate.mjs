// Run with a gallery base URL, then chromium or webkit. No draft access.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1270,height:765}});
  const errors=[];
  page.setDefaultTimeout(24000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error" && /shader|webgl/i.test(m.text()))errors.push(m.text().slice(0,300));});
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget() || !["stage","lobbyStage"].includes(r.domElement.parentElement?.id))return;
      const {x,y,z}=c.position;
      window.lastView={x,y,z,ratio:r.getPixelRatio(),count:(window.lastView?.count||0)+1};
    };
  },base);
  const visit=async q=>{
    await page.goto(base+"?v=threshold130"+q,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.lastView&&!document.querySelector(".garden-opening"));
  };
  const click=q=>mobile?page.locator(q).tap():page.locator(q).click();
  await visit("&view=air");
  for(const name of ["全園","前庭水景","溪橋茶亭","二樓天窗"]){
    const n=await page.evaluate(()=>lastView.count);
    await page.selectOption(".garden-focus",{label:name});
    await page.waitForFunction(n=>lastView.count>n+2,n);
    const p=await page.evaluate(()=>window.lastView);
    assert(p.y>=12.99 && p.y<105,"height above trees");
    if(name==="二樓天窗")assert(p.z< -41);
    if(process.env.SHOTS){
      await page.waitForTimeout(790);
      await page.screenshot({path:process.env.SHOTS+name+engine+".jpg",quality:95,scale:"css"});
    }
  }
  await click('[data-garden="exit"]');
  await click("#lobbyDirectory");
  await click("#upperGallery");
  const upper=async()=>page.waitForFunction(()=>Math.abs(lastView.y-5.2)<.025 && lastView.z< -34.45 &&
    document.querySelector("#hallEntrance").dataset.zone==="lobby");
  await upper();
  await visit("&entry=lobby&view=upper");await upper();
  await click("#lobbyDirectory");await click("#lobbyDirectoryPanel [data-view-settings]");
  await click("#quickPanel details summary");
  assert(await page.isChecked("#ambience"));
  await click("#ambience");assert(!await page.isChecked("#ambience"));
  await click("#ambience");assert(await page.isChecked("#ambience"));
  await page.selectOption("#quality","流暢");await page.waitForFunction(()=>lastView.ratio<=1.01);
  await page.selectOption("#quality","極致");await page.waitForFunction(()=>lastView.ratio>=1.8);
  await click("#hidePanels");
  assert(!await page.isVisible(".lobby-head"));
  await click("#showPanels");assert(await page.isVisible(".lobby-head"));
  console.log("PASS",engine,"aerial presets, both upper entrances, ambience, drawing ratios, quiet mode");
  await visit("#calligraphy");
  await page.waitForSelector("#roomWait",{state:"hidden"});
  await page.waitForFunction(()=>lastView.ratio>1.7);
  await page.keyboard.press("Tab");await click("#menuButton");
  await click("#startRoomTour");await click("#tourNext");
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem("museum.visit.v1")).last?.pose.tour?.stop===1);
  await visit("&entry=lobby");await click("#lobbyDirectory");
  await click("#resumeVisit");
  await page.waitForFunction(()=>document.querySelector("#visit").classList.contains("tour-playing")
    && document.querySelector("#tourCount").textContent.startsWith("2 /"));
  await click("#tourStop");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"resumed tour at second work, no script or shader errors");
}finally{await browser.close();}
