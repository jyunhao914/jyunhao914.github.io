// node tools/verify-park-navigation.mjs http://127.0.0.1:19169/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1360,height:790}});
  const errors=[];
  page.setDefaultTimeout(45000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.route("**/media/music/**",r=>r.abort());
  await page.addInitScript(async url=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",url));
    const original=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      original.apply(this,arguments);
      const stage=renderer.domElement.parentElement;
      if(renderer.getRenderTarget()||stage?.id!=="lobbyStage")return;
      const {x,y,z}=camera.position;
      window.pose={x,y,z,air:stage.hasAttribute("data-overview"),zone:stage.parentElement.dataset.zone};
      window.project=xyz=>{
        const p=new T.Vector3(...xyz).project(camera);
        const r=renderer.domElement.getBoundingClientRect();
        return [r.left+(1+p.x)*r.width/2,r.top+(1-p.y)*r.height/2];
      };
    };
  },base);
  const pose=()=>page.evaluate(()=>window.pose);
  const cmd=name=>'[data-garden="'+name+'"]';
  const pin=name=>'.park-pins [data-place="'+name+'"]';
  const pick=async selector=>{
    const b=page.locator(selector);
    if(mobile)await b.tap();else await b.click();
  };
  const overhead=()=>page.waitForFunction(()=>window.pose?.air && !document.querySelector(".garden-opening"));
  const ground=()=>page.waitForFunction(()=>!pose.air && pose.y<2.5 && pose.zone==="grounds");
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const tap=async xyz=>{
    const [x,y]=await page.evaluate(v=>project(v),xyz);
    assert(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches("#lobbyStage canvas"),[x,y]),"projected point blocked: "+xyz);
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
  };
  const layout=async()=>{
    for(const [a,b] of [[".garden-transport",".garden-go"],[".garden-modes",".lobby-tools"]]){
      const A=await page.locator(a).boundingBox(),B=await page.locator(b).boundingBox();
      for(const box of [A,B])assert(box.x>=0 && box.x+box.width<=page.viewportSize().width,"off screen: "+JSON.stringify(box));
      assert(A.x+A.width<=B.x || A.y+A.height<=B.y || B.y+B.height<=A.y,"overlap: "+JSON.stringify([a,A,b,B]));
    }
  };
  await page.goto(base,{waitUntil:"domcontentloaded"});
  await overhead();
  const start=await pose();
  assert(start.y>6 && start.y<16 && start.z>24);
  assert.equal(await page.locator(".garden-focus").inputValue(),"前庭上空");
  assert(!await page.locator(cmd("exit")).isVisible());
  assert(await page.locator(pin("lobby")).isVisible());
  await layout();
  const {width,height}=page.viewportSize();
  const label=await page.locator(pin("lobby")).boundingBox();
  await page.mouse.move(label.x+label.width/2,label.y+label.height/2);
  await page.mouse.down();
  await page.mouse.move(width*.39,height*.60,{steps:5});
  await page.mouse.up();
  const orbit=await pose();
  assert(orbit.air && dist(orbit,start)>1,"orbit from a label without following it");
  await pick(cmd("pins"));await page.locator(".park-pins").waitFor({state:"hidden"});
  await pick(cmd("near"));
  await page.waitForFunction(z=>pose.z<z-1,orbit.z);
  await pick(cmd("air"));
  await page.waitForFunction(()=>pose.air && pose.y>26);
  await pick(cmd("air"));
  await page.waitForFunction(()=>pose.air && pose.y<16);
  await pick(".garden-go");await ground();
  assert.equal(new URL(page.url()).searchParams.get("entry"),"grounds");
  const home=await pose();
  assert(Math.abs(home.z-19.1)<.1);
  await pick(cmd("air"));await overhead();await layout();
  assert(await page.locator(cmd("exit")).isVisible());
  await pick(cmd("next"));
  await page.waitForFunction(()=>pose.x>6);
  const projected=await pose();
  await pick(cmd("exit"));await ground();
  assert(dist(home,await pose())<.05);
  await pick(cmd("air"));await overhead();
  assert(dist(projected,await pose())<.05,"preserve last angle when reopening");
  await pick(cmd("prev"));
  await page.waitForFunction(()=>pose.x<0);
  await tap([0,0,14.9]);await ground();
  assert(dist({x:0,y:1.6,z:14.9},await pose())<.35,"walk to projected path");
  await pick(cmd("air"));await overhead();await pick(cmd("pins"));
  await page.locator(pin("fountain")).waitFor({state:"visible",timeout:3500});
  await pick(pin("fountain"));await ground();
  assert(dist({x:-4.74,y:1.6,z:16.29},await pose())<.35);
  await pick(cmd("air"));await overhead();
  await page.keyboard.press("Enter");await ground();
  await pick(cmd("air"));await overhead();await pick(cmd("pins"));
  await tap([0,3,5.8]);
  await page.waitForFunction(()=>!pose.air && pose.zone==="lobby");
  assert.equal(new URL(page.url()).searchParams.get("entry"),"lobby");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS opening, layout, drag, zoom, full park, descent, return, path tap, pin, Enter and museum");
}finally{await browser.close()}
