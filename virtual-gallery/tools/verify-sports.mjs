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
  const click=q=>phone?page.locator(q).tap():page.locator(q).click();
  const shot=async id=>key&&page.screenshot({path:"../../"+key+"-"+id+".jpg",scale:"css",quality:91});
  const canvas=page.locator(".sport-play canvas");
  const hint=()=>page.textContent(".sport-hint");
  const size=page.viewportSize();
  async function ready(){
    await canvas.waitFor();
    await page.waitForFunction(()=>{
      const c=document.querySelector(".sport-play canvas");
      return c && Math.abs(c.width/c.height-innerWidth/innerHeight)<.01;
    });
    const box=await canvas.boundingBox();
    assert.equal(await canvas.evaluate(c=>getComputedStyle(c).opacity),"1");
    assert(await canvas.evaluate(c=>{
      if(!c.matches(":focus") || c.getContext("webgl2").isContextLost())return false;
      const middle=document.elementFromPoint(innerWidth/2,innerHeight/2);
      if(middle!==c || c.clientWidth!==innerWidth || c.clientHeight!==innerHeight)return false;
      return [".sport-play header",".sport-hint","[data-rooms]","[data-reset]"].every(selector=>{
        const el=document.querySelector(selector);
        const b=el.getBoundingClientRect();
        return b.left>=0 && b.top>=0 && b.bottom<=innerHeight && b.right<=innerWidth &&
          el.scrollWidth<=el.clientWidth+1 && (!el.matches("button") || document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el);
      });
    }),"game canvas and controls reachable at "+box.width+"×"+box.height);
    return box;
  }
  page.setDefaultTimeout(20000);
  await page.goto(base+"?entry=grounds&view=sports&v=speed165",{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".sport-directory [data-game]");
  assert.equal(await page.locator(".sport-rooms button").count(),6);
  assert.equal(await page.locator("#lobbyStage > canvas").count(),0);
  assert.equal(await page.evaluate(()=>performance.getEntriesByType("resource").some(e=>
    /\/(museum-grounds|lobby|visit-lobby\.min)\.js[?]/.test(e.name))),false,"direct game must not fetch the park");
  await shot("directory");
  for(const game of ["basketball","table","pickle","badminton","pool","bowling"]){
    await click('[data-game="'+game+'"]');
    const box=await ready();
    const before=await hint();
    assert(before && !/失敗|重試|載入中/.test(before),before);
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
    await ready();
    assert.equal(await hint(),before);
    await page.setViewportSize({width:667,height:320});
    await ready();await shot(game+"-landscape");
    if(game==="table"){
      await page.keyboard.press("Space");
      assert.notEqual(await hint(),before);
      assert.equal(await page.locator("#lobbyStage > canvas").count(),0,"no park running behind the match");
    }
    await page.setViewportSize(size);
    await ready();
    await click("[data-rooms]");
  }
  await click(".sport-directory [data-back]");
  assert.equal(await page.locator(".sport-house").count(),0);
  await page.waitForSelector("#lobbyStage:not(.garden-opening) .garden-go");
  assert.equal(await page.inputValue(".garden-focus"),"運動中心");
  // A WebKit touch immediately over a game tile must stop on the directory.
  const entrance=page.locator("#lobbyStage > canvas");
  if(phone)await entrance.tap();
  else await entrance.click();
  await page.waitForSelector(".sport-rooms");
  await click(".sport-rooms [data-game=table]");
  await ready();
  await click("[data-rooms]");
  await click(".sport-directory [data-back]");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".sport-rooms");
  await click(".sport-directory [data-back]");
  await click(".garden-go");
  await click('[data-game="pool"]');
  await ready();
  await page.keyboard.press("Escape");
  await page.waitForSelector(".sport-rooms");
  await page.keyboard.press("Escape");
  await page.waitForSelector(".sport-house",{state:"detached"});
  await click('[data-garden="exit"]');
  await click("#lobbyExpand");
  await page.waitForSelector('#lobbyExpand[aria-pressed="true"]');
  await click(".garden-sports");
  await page.waitForSelector(".sport-rooms");
  assert.equal(await page.getAttribute("#lobbyStage","data-tour"),null);
  await click('[data-game="table"]');
  await ready();
  if(await canvas.evaluate(c=>{
    const ext=c.getContext("webgl2").getExtension("WEBGL_lose_context");
    if(!ext)return false;
    ext.loseContext();return true;
  })){
    await page.getByRole("button",{name:"重試",exact:true}).click();
    await ready();
    console.log("Recovered from WebGL context loss");
  }
  await click("[data-rooms]");
  await click(".sport-directory [data-back]");
  await click("#lobbyExpand");
  await page.waitForSelector('#lobbyExpand[aria-pressed="false"]');
  await page.goto(base+"?entry=grounds",{waitUntil:"domcontentloaded"});
  await click(".garden-sports");
  await page.waitForSelector(".sport-rooms");
  assert.equal(await page.getAttribute("#lobbyStage","data-tour"),null);
  await click(".sport-directory [data-back]");
  assert(await page.locator("#lobbyStage > canvas").evaluate(c=>c.matches(":focus")));
  assert.deepEqual(errors,[]);
  console.log("PASS",engine);
}finally{await browser.close();}
