// node tools/verify-progressive-park.mjs http://127.0.0.1:19167/virtual-gallery/ [chromium|webkit]
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1240,height:800}});
page.setDefaultTimeout(40000);
const errors=[];
page.on("pageerror",err=>errors.push(err.message));
page.on("console",e=>{if(/shader error|gl_invalid|webgl: invalid|framebuffer incomplete/i.test(e.text()))errors.push(e.text().slice(0,160));});
let release,waiting=0;
const full=new Promise(resolve=>release=resolve);
try{
  await page.route(/\/(garden-canopy|sky-cloud-atlas|garden-sky-mask)\.webp/,async r=>{
    waiting++;
    await full;
    await r.continue();
  });
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      draw.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage")return;
      if(!camera.isPerspectiveCamera || renderer.info.render.calls<3)return;
      window.gaze=camera.rotation.y;
      const glazing=this.getObjectByName("museum-reflective-glazing");
      window.canopy=glazing?.material?.uniforms?.environs?.value?.image?.width;
    };
    if(location.search.includes("interrupt")){
      const add=T.Scene.prototype.add;
      T.Scene.prototype.add=function(...items){
        const result=add.apply(this,items);
        if(items[0]?.name==="museum-grounds")queueMicrotask(()=>{location.hash="calligraphy";});
        return result;
      };
    }
  },base);
  await page.goto(base+"?entry=grounds",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>Number.isFinite(window.gaze)&&document.getElementById("lobbyMessage").hidden);
  assert(waiting>=2,"the large textures must still be in flight");
  const from=await page.evaluate(()=>window.gaze);
  await page.keyboard.down("ArrowLeft");
  await page.waitForFunction(start=>Math.abs(window.gaze-start)>.22,from);
  await page.keyboard.up("ArrowLeft");
  assert.equal(await page.evaluate(()=>window.canopy),512);
  release();
  await page.waitForFunction(()=>window.canopy>2000);
  await page.goto(base+"?entry=grounds&interrupt",{waitUntil:"domcontentloaded"});
  await page.waitForSelector("#visit:not([inert]) #stage canvas");
  await page.waitForTimeout(400);
  assert.equal(await page.locator("#lobbyStage canvas").count(),0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"turn before distant textures arrive, full detail restored, mid-load switch to calligraphy");
}finally{release();await browser.close();}
