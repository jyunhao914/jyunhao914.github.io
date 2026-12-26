// Usage: node tools/verify-cat-watch.mjs http://127.0.0.1:19005/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1230,height:748}});
  page.setDefaultTimeout(45000);
  await page.clock.setFixedTime(new Date("2026-05-22T09:12:00+08:00"));
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error"&&/shader|webgl/i.test(e.text()))errors.push(e.text().slice(0,450));});
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage")return;
      window.gardenScene=scene;window.cam=camera;window.renderError=renderer.getContext().getError();
      const {x,y,z}=camera.position,stage=document.getElementById("lobbyStage");
      window.outside={x,y,z,mode:stage.dataset.tour,zone:stage.parentElement.dataset.zone,frame:(window.outside?.frame||0)+1};
    };
  },base);
  const pose=()=>page.evaluate(()=>window.outside);

  const key=name=>page.locator('[data-garden="'+name+'"]');
  async function click(target){
    const btn=typeof target==="string"?key(target):target;
    if(mobile)await btn.tap();else await btn.click();
    await page.waitForFunction(f=>window.outside.frame>f,(await pose()).frame);
  }
  await page.goto(base+"?entry=grounds&view=tabby&v=lens149",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.outside?.mode==="air" && !document.querySelector(".garden-opening"));
  const choice=page.locator(".garden-focus"),land=page.locator(".garden-go");
  async function check(coat){
    const sample=()=>page.evaluate(async({base,coat})=>{
      const {Vector3}=await import(new URL("vendor/three.module.js",base));
      const pet=gardenScene.getObjectByName("garden-tabby-"+coat);
      const v=pet.getWorldPosition(new Vector3());
      v.y+=.235;
      const separation=v.distanceTo(cam.position);
      const mode=pet.userData.companion.mode;
      const d=v.project(cam);
      return {visible:pet.visible,mode,x:d.x,y:d.y,distance:separation,gl:window.renderError};
    },{base,coat});
    await page.waitForTimeout(850);
    const first=await sample();
    assert(first.visible && first.mode==="patrol" && !first.gl,JSON.stringify(first));
    assert(Math.abs(first.x)<.38 && Math.abs(first.y)<.22,JSON.stringify(first));
    if(process.env.SNAP)await page.screenshot({path:process.env.SNAP+"-"+engine+"-"+coat+".jpg",quality:94});
    await click("near");
    await page.waitForTimeout(200);
    const near=await sample();
    assert(near.distance<first.distance && Math.abs(near.x)<.43,JSON.stringify(near));
    await click("far");await click("next");
    if(coat==="silver"){
      for(let i=0;i<8;i++){
        assert(Math.abs((await pose()).x-18)<1.10,"camera behind bridge rail");
        await click("next");
      }
    }
    assert(await land.isVisible());
    console.log(coat,first,near);
  }
  assert.equal(await choice.inputValue(),"前庭橘貓");
  await check("ginger");
  await choice.selectOption({label:"木橋灰貓"});
  await check("silver");
  await click(land);
  await page.waitForFunction(()=>!outside.mode && gardenScene.getObjectByName("garden-tabby-silver").userData.companion.mode==="follow");
  const onFoot=await pose();
  assert(onFoot.y>1 && onFoot.x>14 && !await choice.isVisible());
  // Touching the animal itself should make the same transition.
  await click("air");
  await choice.selectOption({label:"前庭橘貓"});
  await page.waitForFunction(()=>outside.mode==="air"&&outside.y<1);
  await page.waitForTimeout(450);
  const rect=await page.locator("#lobbyStage canvas").first().boundingBox();
  const centre=[rect.x+rect.width/2,rect.y+rect.height/2];
  if(mobile)await page.touchscreen.tap(...centre);else await page.mouse.click(...centre);
  await page.waitForFunction(()=>!outside.mode && outside.y>1 && Math.abs(outside.x)<6);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"watch both cats and return to walking");
}finally{await browser.close();}
