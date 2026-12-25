import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium",key]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,250));});
  await page.clock.setFixedTime(new Date("2026-12-25T02:40:00Z"));
  await page.addInitScript(()=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
  });
  const click=q=>phone?page.locator(q).tap():page.locator(q).click();
  const shot=async id=>key&&page.screenshot({path:"../../"+key+"-"+id+".jpg",scale:"css",quality:91});
  page.setDefaultTimeout(20000);
  await page.goto(base+"?entry=grounds&view=sports&v=herds133",{waitUntil:"domcontentloaded"});
  await page.waitForSelector("#lobbyStage:not(.garden-opening) .garden-go");
  await click(".garden-go");
  await page.waitForSelector(".sport-directory");
  await shot("directory");
  for(const game of ["basketball","table","pickle","badminton","pool","bowling"]){
    await click('[data-game="'+game+'"]');
    const canvas=page.locator(".sport-play canvas");
    await canvas.waitFor();await page.waitForTimeout(160);
    const box=await canvas.boundingBox();
    assert(box.width>300 && box.height>320);
    const hint=()=>page.textContent(".sport-hint");
    const before=await hint();
    assert(!before.includes("失敗"),before);
    await shot(game);
    const x=box.x+box.width*.5,y=box.y+box.height*(game==="basketball"?.44:.6);
    if(phone)await page.touchscreen.tap(x,y);
    else {
      await page.mouse.move(x,y);await page.mouse.down();
      await page.mouse.move(x,y-3,{steps:3});await page.mouse.up();
    }
    await page.waitForTimeout(230);
    console.log(game,before,"→",await hint());
    assert.notEqual(before,await hint());
    await click("[data-reset]");
    assert.equal(await hint(),before);
    await click("[data-rooms]");
  }
  await click(".sport-directory [data-back]");
  assert.equal(await page.locator(".sport-house").count(),0);
  await click('[data-garden="exit"]');
  await click(".garden-sports");
  assert.equal(await page.inputValue(".garden-focus"),"運動中心");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine);
}finally{await browser.close();}
