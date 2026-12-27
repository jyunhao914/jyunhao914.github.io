// Check a deep link on initial load and a change of subject in the same scene.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(engine==="webkit"?devices["iPhone 13"]:{viewport:{width:1220,height:800}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match/i.test(m.text()))errors.push(m.text().slice(0,160));});
  p.setDefaultTimeout(85000);
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      draw.apply(this,arguments);
      if(!renderer.getRenderTarget()&&camera.isPerspectiveCamera&&renderer.domElement.parentElement?.id==="lobbyStage"){
        const sign=this.getObjectByName("north-lookout-sign");
        if(!sign)return;
        const ndc=sign.getWorldPosition(new T.Vector3()).project(camera);
        const bounds=renderer.domElement.getBoundingClientRect();
        window.lookoutTest={x:bounds.left+(1+ndc.x)*bounds.width/2,y:bounds.top+(1-ndc.y)*bounds.height/2,
          z:camera.position.z-sign.parent.position.z};
      }
    };
  },base);
  await p.goto(new URL("?entry=grounds&view=tyrannosaurus",base).href,{waitUntil:"domcontentloaded"});
  const choice=p.locator(".garden-focus");
  await choice.waitFor({state:"visible"});
  assert.equal(await choice.inputValue(),"暴龍");
  const tap=async selector=>engine==="webkit"?p.locator(selector).tap():p.locator(selector).click();
  const view=()=>new URL(p.url()).searchParams.get("view");
  assert.equal(await choice.locator("option").count(),10);
  for(const label of ["腕龍","無齒翼龍"]){
    await choice.selectOption({label});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    assert.equal(await choice.inputValue(),label);
  }
  await tap('[data-garden="air"]');
  assert.equal(view(),"campus");
  assert.equal(await choice.inputValue(),"全園");
  assert.equal(await choice.locator('option[data-view=tyrannosaurus]').count(),0);
  for(const label of ["前庭橘貓","落羽松水池","恐龍區"]){
    await choice.selectOption({label});
  }
  assert.equal(view(),"ridge");
  await tap(".garden-go");
  assert.equal(view(),"lookout");
  await choice.waitFor({state:"hidden"});
  await p.waitForFunction(()=>window.lookoutTest?.z < -56.3 && lookoutTest.z> -60);
  const {x,y}=await p.evaluate(()=>lookoutTest);
  assert(await p.locator("#lobbyEnterDoor").isHidden(),"lobby shortcut obscures the lookout");
  if(engine==="webkit")await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  await p.locator("#lobbyStage[data-reserve]").waitFor();
  assert.equal(view(),"ridge");
  await tap(".garden-go");
  await p.waitForFunction(()=>lookoutTest.z < -56.3 && lookoutTest.z> -60);
  await p.keyboard.down("w");
  await p.waitForFunction(()=>lookoutTest.z< -60.2);
  await p.waitForTimeout(600);
  await p.keyboard.up("w");
  assert((await p.evaluate(()=>lookoutTest.z))> -60.97,"visitor crossed the rail");
  await tap('[data-garden="air"]');
  assert.notEqual(await choice.inputValue(),"史前山林");
  await tap('[data-garden="exit"]');
  await choice.waitFor({state:"hidden"});
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS reserve routes, separated pickers, sign tap, rail collision and return");
}finally{await browser.close();}
