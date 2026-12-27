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
    // Older versions saved even untouched speed and delay defaults.
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({
      welcomed:true,joystick:1,controlsDelay:15,keyboard:4
    }));
  });
  const get=q=>page.locator(q);
  const click=q=>phone ? get(q).tap() : get(q).click();
  const wait=t=>page.waitForTimeout(t);
  const bar="#quickControls>#directNavigation .step-controls";
  const opacity=()=>get(bar).evaluate(el=>Number(getComputedStyle(el).opacity));
  await page.goto(base+"?v=glide123#calligraphy",{waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  const sizeButton=size=>'[data-dial-size="'+size+'"]';
  async function checkDial(side,layout="dial",size="small"){
    const diameter={small:96,medium:136,large:178}[size];
    const dial=await get(bar+" .move-dial").boundingBox();
    assert.equal(dial.width,diameter);
    assert.equal(dial.height,diameter);
    assert.equal(await get(sizeButton(size)).getAttribute("aria-pressed"),"true");
    assert.equal(await get('[data-dial-size][aria-pressed="true"]').count(),1);
    const hits=await page.locator("#stage .walk-stick, #lobbyStage .walk-stick, "+bar+" button").evaluateAll(nodes=>nodes.flatMap(el=>{
      const label=el.querySelector("b");
      const target=el.querySelector("span:not(.walk-knob)")||el;
      const {x,y,width,height}=target.getBoundingClientRect();
      if(!width||!height)return [];
      const cx=x+width/2,cy=y+height/2;
      // Sample the actual hit area. A pie sector's bounding box includes
      // the joystick and clipped corners that don't accept pointer events.
      const hits=[[0,0],[-21,0],[21,0],[0,-21],[0,21]];
      if(document.body.dataset.controlSize==="small" && el.closest(".move-dial")){
        // Small labels sit closer to the stick than the centre of the
        // extended hit region. Verify both the label and the entire target.
        const box=el.closest(".move-dial").getBoundingClientRect();
        // The centre of each 44px radial target is 44px from the stick.
        const dx=cx-box.left-box.width/2,dy=cy-box.top-box.height/2;
        const shift=44/Math.hypot(dx,dy)-1;
        for(const point of hits){point[0]+=shift*dx;point[1]+=shift*dy;}
        hits.push([0,0]);
      }
      return [{id:el.id||"stick",x:cx,y:cy,label:!!label?.offsetWidth,
        hit:hits.every(([dx,dy])=>el.contains(document.elementFromPoint(cx+dx,cy+dy)))}];
    }));
    assert.equal(hits.length,layout==="split"?9:5);
    const stick=hits.find(h=>h.id==="stick");
    assert.equal(stick.x<page.viewportSize().width/2,side==="left");
    for(const h of hits){
      assert(h.hit,h.id+" not reachable");
      const radius=Math.hypot(h.x-stick.x,h.y-stick.y);
      if(/pitch|Eye/.test(h.id))assert(radius>140);
      else if(h!==stick){
        assert.equal(h.label,layout!=="compact");
        assert(Math.abs(radius-(size==="small"?33:diameter*.335))<1,h.id+" outside dial");
      }
    }
  }
  await get("#roomWait").waitFor({state:"hidden"});
  await checkDial("left");
  assert.equal(await get("#quickToggle").count(),0);
  await page.mouse.move(120,240);
  assert.equal(await opacity(),1);
  await wait(1500);
  const midway=await opacity();
  assert(midway<1 && midway>.2);
  await wait(900);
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
  assert.equal(await get("#controlsDelay").inputValue(),"3");
  assert.equal(await get("#walkSpeed").inputValue(),"4");
  assert.equal(await get("#walkValue").textContent(),"4 倍");
  assert.equal(await get("#keyboardSpeed,#joystickSpeed").count(),0);
  for(const size of ["medium","large"]){
    await click('[data-setting="dial"]');
    await click(sizeButton(size));
    await click("#quickClose");
    await checkDial("left","dial",size);
    await settings("#menuButton");
  }
  await click('[data-pace="12"]');
  assert.equal(await get("#walkSpeed").inputValue(),"12");
  assert.equal(await get('[data-pace="12"]').getAttribute("aria-pressed"),"true");
  await click('[data-setting="view"]');
  await click("#stepToggle");
  for(const [id,slider] of [["pitchUp","eyePitch"],["raiseEye","eyeHeight"]]){
    const before=Number(await get("#"+slider).inputValue());
    await click("#"+id);
    await page.waitForFunction(({slider,before})=>Number(document.getElementById(slider).value)>before,{slider,before});
  }
  await click('[data-setting="dial"]');
  await get("#controlLayout").selectOption("compact");
  await get("#controlsDelay").selectOption("custom");
  await get("#customDelay").fill("4");
  await click("#quickClose");
  await page.reload({waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  await checkDial("left","compact","large");
  assert.equal(await get("#walkSpeed").inputValue(),"12");
  const r=await get("#turnWest span").boundingBox();
  await page.mouse.move(r.x+r.width/2,r.y+r.height/2);
  await page.mouse.down();
  await get("#turnWest.is-pressed").waitFor();
  await get("#movementFeedback").filter({hasText:"左轉"}).waitFor();
  await wait(4600);
  assert.equal(await opacity(),1);
  await page.mouse.up();
  await wait(4550);
  assert(await get("#movementFeedback").isHidden());
  assert.equal(await get(".is-pressed").count(),0);
  assert(await get(bar).isHidden());
  if(phone)await page.touchscreen.tap(55,175);
  else await page.mouse.wheel(0,-10);
  await get(bar).waitFor();
  assert.equal(await opacity(),1);
  await page.goto(base+"?entry=grounds&v=glide123",{waitUntil:"domcontentloaded"});
  await get(bar).waitFor();
  assert.equal(await get("#lobbyDirectory").getAttribute("aria-label"),"選單");
  await settings("#lobbyDirectory");
  assert.equal(await get("#walkSpeed").inputValue(),"12");
  assert.equal(await get("#controlsDelay").inputValue(),"custom");
  assert.equal(await get("#customDelay").inputValue(),"4");
  await click('[data-setting="dial"]');
  await get("#controlsDelay").selectOption("0");
  await get("#controlLayout").selectOption("split");
  await click(sizeButton("medium"));
  await click("#quickPanel summary");
  await click("#hand");
  await click("#quickClose");
  await get("#lobbyStage .walk-stick").waitFor();
  await checkDial("right","split","medium");
  await click("#lobbyEnterDoor");
  await get('#hallEntrance[data-zone="lobby"]').waitFor();
  await wait(4100);
  await checkDial("right","split","medium");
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
  await checkDial("right","split","medium");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS legacy defaults, three sizes, dial, compact, split, 12x, tilt and height, feedback, 3s fade, wake, persisted custom delay, hold, never hide, grounds, lobby and room");
}finally{await browser.close();}
