// Run with Playwright against a local or deployed gallery, e.g.
// node tools/verify-controls.mjs http://localhost:19000/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone ? devices["iPhone 13"] : {viewport:{width:1280,height:760}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const key="virtual-gallery.visitor-controls";
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({welcomed:true}));
  });
  const get=q=>page.locator(q);
  const click=q=>phone ? get(q).tap() : get(q).click();
  const wait=t=>page.waitForTimeout(t);
  const bar="#quickControls>#directNavigation .step-controls";
  const opacity=()=>get(bar).evaluate(el=>Number(getComputedStyle(el).opacity));
  await page.goto(base+"?v=dial101#calligraphy",{waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  async function checkDial(side,split=false){
    const hits=await page.locator("#stage .walk-stick, #lobbyStage .walk-stick, "+bar+" button").evaluateAll(nodes=>nodes.flatMap(el=>{
      const {x,y,width,height}=el.getBoundingClientRect();
      if(!width||!height)return [];
      const cx=x+width/2,cy=y+height/2;
      return [{id:el.id||"stick",x:cx,y:cy,hit:el.contains(document.elementFromPoint(cx,cy))}];
    }));
    assert.equal(hits.length,9);
    const stick=hits.find(h=>h.id==="stick");
    assert.equal(stick.x<page.viewportSize().width/2,side==="left");
    for(const h of hits){
      assert(h.hit,h.id+" not reachable");
      const radius=Math.hypot(h.x-stick.x,h.y-stick.y);
      if(split && /pitch|Eye/.test(h.id))assert(radius>150);
      else if(h!==stick)assert(radius>=36 && radius<=42,h.id+" outside dial");
    }
  }
  await checkDial("left");
  assert.equal(await get("#quickToggle").count(),0);
  await page.mouse.move(120,240);
  assert.equal(await opacity(),1);
  await wait(7000);
  const midway=await opacity();
  assert(midway<1 && midway>.2);
  await wait(7300);
  assert(await get(bar).isVisible() && await opacity()>0);
  await wait(1100);
  assert(await get(bar).isHidden() && await get("#stage .walk-pad").isHidden());
  if(phone)assert(await get("#menuButton").isVisible());
  await page.keyboard.press("Shift");
  await get(bar).waitFor();
  assert.equal(await opacity(),1);
  async function settings(menu){
    if(!phone)await page.mouse.move(326,175);
    await click(menu);
    await click("[data-view-settings]:visible");
    await get("#quickPanel").waitFor();
  }
  await settings("#menuButton");
  assert.equal(await get("#controlsDelay").inputValue(),"15");
  await get("#controlsDelay").selectOption("custom");
  await get("#customDelay").fill("3");
  await click("#quickClose");
  await page.reload({waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  const r=await get("#turnWest").boundingBox();
  await page.mouse.move(r.x+15,r.y+18);
  await page.mouse.down();
  await wait(3600);
  assert.equal(await opacity(),1);
  await page.mouse.up();
  await wait(3550);
  assert(await get(bar).isHidden());
  if(phone)await page.touchscreen.tap(55,175);
  else await page.mouse.wheel(0,-10);
  await get(bar).waitFor();
  assert.equal(await opacity(),1);
  await page.goto(base+"?v=dial101",{waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  assert.equal(await get("#lobbyDirectory").getAttribute("aria-label"),"選單");
  await settings("#lobbyDirectory");
  assert.equal(await get("#customDelay").inputValue(),"3");
  await get("#controlsDelay").selectOption("0");
  await get("#controlLayout").selectOption("split");
  await click("#quickPanel summary");
  await click("#hand");
  await click("#quickClose");
  await checkDial("right",true);
  await click("#lobbyEnterDoor");
  await get('#hallEntrance[data-zone="lobby"]').waitFor();
  await wait(4100);
  await checkDial("right",true);
  assert.equal(await opacity(),1);
  await settings("#lobbyDirectory");
  assert.equal(await get("#controlsDelay").inputValue(),"0");
  await click("#quickClose");
  await click("#raiseEye");
  await get("#pitchFeedback").filter({hasText:"cm"}).waitFor();
  await click("#pitchDown");
  await get("#pitchFeedback").filter({hasText:"°"}).waitFor();
  await page.reload({waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  await checkDial("right",true);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS 15s fade, wake, persisted custom delay, hold, never hide, grounds, lobby and room");
}finally{await browser.close();}
