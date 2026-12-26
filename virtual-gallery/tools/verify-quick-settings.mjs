// Run against the public visitor page. Tests use the rendered control targets.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base="http://127.0.0.1:19019/virtual-gallery/",engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1280,height:760}});
  p.setDefaultTimeout(48000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  const key="virtual-gallery.visitor-controls";
  await p.addInitScript(key=>{
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({welcomed:true,dialSize:"medium",pace:4,turnSpeed:1.2,controlsDelay:5,layout:"compact",naturalWalk:true}));
    localStorage.setItem("museum.music.paused","1");
  },key);
  const el=s=>p.locator(s);
  const click=s=>phone?el(s).tap():el(s).click();
  const panel=el("#quickPanel");
  async function checkOpened(){
    await panel.waitFor();
    assert(!await el("#quickPanel details").evaluate(e=>e.open),"tap fell through into settings");
  }
  const stick=".walk-stick:visible";
  const prefs=()=>p.evaluate(key=>JSON.parse(localStorage.getItem(key)),key);
  const shot=async name=>{
    if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+engine+'-'+name+'.jpg',quality:85,scale:'css'});
  };
  async function pageLayout(name){
    assert.equal(await panel.getAttribute("data-page"),name);
    const metrics=await panel.evaluate(el=>[el.clientWidth,el.scrollWidth,el.clientHeight,el.scrollHeight]);
    console.log(engine,name,metrics);
    assert(metrics[1]<=metrics[0]+1,"panel has horizontal overflow");
    await shot(name);
  }
  await p.goto(base+"?v=touch157#calligraphy",{waitUntil:"domcontentloaded"});
  await el("#roomWait").waitFor({state:"hidden"});
  await el(stick).waitFor();
  await click(stick);
  await checkOpened();
  const tabY=(await el('[data-setting="view"]').boundingBox()).y;
  await pageLayout("speed");
  await click('[data-setting="view"]');
  await pageLayout("view");
  await click("#stepToggle");
  await click("#lowerEye");
  await click("#eyeReset");
  assert.equal(await el("#eyeHeight").inputValue(),"160");
  await click("#pitchDown");await click("#quickLevel");
  assert.equal(await el("#eyePitch").inputValue(),"0");
  await click('[data-setting="dial"]');
  await pageLayout("dial");
  assert(Math.abs((await el('[data-setting="view"]').boundingBox()).y-tabY)<1,"tabs jumped");
  await click('[data-setting="speed"]');
  await click('#easyWalk');
  await click('#quickClose');
  const easy=await prefs();
  assert(easy.controlsDelay===0 && easy.dialSize==="large" && easy.layout==="dial" && easy.turnSpeed===.7 && easy.pace===1 && !easy.naturalWalk);
  await p.waitForTimeout(3300);
  assert(await el(stick).isVisible() && await el("#menuButton").isVisible());
  await shot("easy");
  await p.reload({waitUntil:"domcontentloaded"});
  await el("#roomWait").waitFor({state:"hidden"});
  await el(stick).waitFor();
  if(!phone)await el(stick).press("Enter");else await click(stick);
  await checkOpened();
  assert.equal(await el("#easyWalk").getAttribute("aria-pressed"),"true");
  assert.equal(await el("#walkMotion").inputValue(),"steady");
  assert.equal(await el("#turnSpeed").inputValue(),"70");
  await click("#easyWalk");
  const old=await prefs();
  assert(old.controlsDelay===5 && old.dialSize==="medium" && old.layout==="compact" && old.turnSpeed===1.2 && old.pace===4 && old.naturalWalk);
  await click("#quickClose");
  if(!phone){
    await p.mouse.move(251,120);
    await p.waitForTimeout(3000);
    assert(await el("#menuButton").isVisible(),"desktop header hid before configured 5 s");
    await el("#menuButton").waitFor({state:"hidden",timeout:4400});
    await p.mouse.move(280,160);
    await el("#menuButton").waitFor();
  }
  await p.goto(base+"?v=touch157&entry=grounds&view=fountain",{waitUntil:"domcontentloaded"});
  await el("#lobbyStage:not(.garden-opening)[data-walkable] .walk-stick").waitFor();
  await click(stick);
  await checkOpened();
  await shot("fountain");
  await click("#quickClose");
  if(phone){
    await p.setViewportSize({width:320,height:568});
    await click(stick);
    await checkOpened();
    for(const name of ["speed","view","dial"]){
      await click('[data-setting="'+name+'"]');
      await pageLayout(name);
    }
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS centre tap, height, tilt, comfort, restore, timed visibility, garden");
}finally{await browser.close();}
