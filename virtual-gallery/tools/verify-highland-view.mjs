// Usage: node tools/verify-highland-view.mjs http://127.0.0.1:19005/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1230,height:748}});
  page.setDefaultTimeout(35000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(e.type()==="error"&&/shader|webgl/i.test(e.text()))errors.push(e.text().slice(0,450));});
  const weather=process.env.SURVEY_WEATHER||"晴朗";
  await page.addInitScript(weather=>sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather,season:"夏季"})),weather);
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage")return;
      window.gardenScene=scene;
      const {x,y,z}=camera.position,stage=document.getElementById("lobbyStage");
      window.outside={x,y,z,mode:stage.dataset.tour,zone:stage.parentElement.dataset.zone,frame:(window.outside?.frame||0)+1};
    };
  },base);
  const pose=()=>page.evaluate(()=>window.outside);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
  const key=name=>page.locator('[data-garden="'+name+'"]');
  async function click(target){
    const btn=typeof target==="string"?key(target):target;
    if(mobile)await btn.tap();else await btn.click();
    await page.waitForFunction(f=>window.outside.frame>f,(await pose()).frame);
  }
  await page.clock.setFixedTime(new Date("2026-05-22T15:57:00+08:00"));
  await page.goto(base+"?v=atrium162&entry=grounds&view=highlands",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.outside?.mode==="air" && gardenScene.getObjectByName("central-highlands")&&!document.querySelector(".garden-opening"));
  const start=await pose();
  assert(start.y>=13 && start.y<=18 && start.z>34);
  const district=page.locator("select.garden-focus");
  assert.equal(await district.locator("option:checked").textContent(),"山林與展館");
  const roof=await page.evaluate(()=>{
    const deck=gardenScene.getObjectByName("museum-roof-deck"),p=deck.geometry.attributes.position;
    let front=0,back=0;
    for(let i=0;i<p.count;i++){
      if(p.getY(i)>=4.1||p.getY(i)<3.94)continue;
      if(p.getZ(i)>3.4)front=p.getY(i);
      if(p.getZ(i)<.05)back=p.getY(i);
    }
    return [front,back,deck.material.name];
  });
  assert(roof[0]>3.938 && roof[1]-roof[0]>.046 && roof[1]<4.02);
  assert.equal(roof[2],"pavilion-standing-seam");
  await page.waitForTimeout(1800);
  const atmosphere=await page.evaluate(()=>({
    type:document.querySelector("#lobbyStage").dataset.weather,
    density:gardenScene.fog.density,
    layers:["central-highlands","woodland-foothills"].map(name=>gardenScene.getObjectByName(name).material.fog)
  }));
  assert.equal(atmosphere.type,weather);
  assert.deepEqual(atmosphere.layers,[true,true]);
  if(weather==="霧天")assert(atmosphere.density>.008);
  if(weather==="雨天")assert(atmosphere.density>.004 && atmosphere.density<.006);
  if(process.env.CAPTURE)await page.screenshot({path:process.env.CAPTURE+engine+".jpg",quality:91,scale:"css"});
  await click("far");
  assert(distance(start,await pose())>1);
  await click("near");
  await click("exit");
  assert.equal((await pose()).zone,"grounds");
  assert(Math.abs((await pose()).y-1.60)<.01);
  const foot=await pose();await page.keyboard.down("w");await page.waitForTimeout(520);await page.keyboard.up("w");
  assert((await pose()).z<foot.z-.04);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,start,roof);
}finally{await browser.close();}
