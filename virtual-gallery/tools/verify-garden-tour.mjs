// Usage: node tools/verify-garden-tour.mjs http://127.0.0.1:19005/virtual-gallery/ webkit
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
  await page.goto(base+"?view=air&v=flora117",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.outside?.mode==="air" && !document.querySelector(".garden-opening"));
  const start=await pose();
  assert(start.y>20);
  assert.equal(await page.evaluate(()=>gardenScene.getObjectByName("nearby-grasses")?.visible),false);
  assert(!await page.locator("#lobbyEnterDoor").isVisible());
  await click("next");
  assert(distance(start,await pose())>16);
  await click("near");
  assert((await pose()).y<start.y);
  await click("far");
  await click("prev");
  assert(distance(start,await pose())<.01);
  const {width,height}=page.viewportSize();
  await page.mouse.move(width*.64,height*.55);
  await page.mouse.down();
  await page.mouse.move(width*.38,height*.77,{steps:5});
  await page.mouse.up();
  await page.waitForFunction(y=>window.outside.y>y+1,start.y);
  await click("pause");
  const auto=await pose();
  await page.waitForFunction(p=>Math.abs(p.x-window.outside.x)+Math.abs(p.z-window.outside.z)>.36,auto);
  await click("exit");
  const ground=await pose();
  assert(Math.abs(ground.y-1.60)<.01 && ground.zone==="grounds");
  assert(await page.evaluate(()=>{
    const grass=gardenScene.getObjectByName("nearby-grasses");
    return grass.visible && grass.children.some(plot=>plot.visible && plot.geometry.instanceCount>0)
      && grass.children.every(plot=>plot.userData.decorative);
  }),"ground cover restored after orbit");
  await click("air");
  await page.keyboard.press("Escape");
  await page.waitForFunction(()=>!window.outside.mode);
  assert(distance(ground,await pose())<.01);
  console.log("PASS",engine,"bird's-eye link, orbit, zoom, auto, restore");
  await click("ring");
  await click("pause");
  const stops=[];
  for(let i=0;i<10;i++){
    await click("next");
    const p=await pose();stops.push(p);
    assert(p.mode==="ring" && p.zone==="grounds" && Math.abs(p.y-1.64)<.02);
  }
  assert(stops.some(p=>p.z<-48) && stops.some(p=>p.x<-17) && stops.some(p=>p.x>17) && stops.some(p=>p.z>23));
  for(let i=0;i<10 && (await pose()).z>-48;i++)await click("next");
  await click("exit");
  assert((await pose()).z<-48);
  await click(page.locator("#lobbyEnterDoor"));
  await page.waitForFunction(()=>window.outside.zone==="lobby" && !document.querySelector(".portal-walking"));
  const reception=await pose();
  assert(Math.abs(reception.x)<3 && reception.z<5.9 && reception.z>0);
  // Check through both panes from inside. An opaque cladding sheet used to
  // fill the opening completely whenever the garden was also being drawn.
  assert(await page.evaluate(async base=>{
    const {Raycaster,Vector3}=await import(new URL("vendor/three.module.js",base));
    const from=new Vector3(-2.3,1.6,2);
    return [2.99,4.13].every(z=>{
      const dir=new Vector3(-5.7,3.12,z).sub(from).normalize();
      const through=new Raycaster(from,dir,0,4.96).intersectObjects(gardenScene.children)
        .filter(h=>h.object.visible && h.object.material.visible);
      return through.some(h=>h.object.name==="lobby-west-window") &&
        through.every(h=>h.object.material.transparent);
    });
  },base),"west clerestory opens onto the grounds");
  assert(!await key("air").isVisible());
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"ten stops, walk from rear garden to lobby");
}finally{await browser.close();}
