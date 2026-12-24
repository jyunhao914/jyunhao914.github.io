// Usage: node tools/verify-corners.mjs http://127.0.0.1:19000/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1200,height:760}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(!renderer.getRenderTarget() && renderer.domElement.parentElement?.id==="stage" && camera.isPerspectiveCamera)
        window.direction=camera.getWorldDirection(new Vector3()).toArray();
    };
  },base);
  await page.goto(base+"?v=arrival106&work=74e6ca26-d6f3-4a85-815e-b2b3612158ef#calligraphy",{waitUntil:"domcontentloaded"});
  await page.locator("#stage .walk-stick").waitFor();
  assert.equal(await page.locator("a[href*='studio.zip']").count(),0);
  assert.equal(await page.locator(".museum-office a").count(),3);
  const q=id=>page.locator("#"+id);
  const press=id=>phone?q(id).tap():q(id).click();
  const check=async (title,axis)=>{
    await page.waitForFunction(title=>document.getElementById("focusTitle").textContent===title,title,{timeout:3000});
    await page.waitForFunction(axis=>window.direction?.[axis]>.999,axis,{timeout:1800});
  };
  await page.waitForTimeout(3100);
  await check("Calligraphy-R4-8000px",0);
  assert.match(await q("workRight").getAttribute("aria-label"),/轉角/);
  await press("workRight");
  await check("李白句",2);
  assert(await q("workRight").isHidden(),"do not cross an empty wall");
  await press("workLeft");
  await check("Calligraphy-R4-8000px",0);
  const {width,height}=page.viewportSize();
  await page.mouse.move(width/2,height/2);
  await page.mouse.down();
  await page.mouse.move(width/2-80,height/2,{steps:7});
  await page.mouse.up();
  await check("李白句",2);
  await press("workLeft");
  await check("Calligraphy-R4-8000px",0);
  await press("workLeft");
  assert.equal(await q("focusTitle").textContent(),"東坡浣溪紗");
  // Leave through the real exit so the viewer cancels the final original
  // before WebKit replaces this document with the synthetic four-wall room.
  await press("homeView");
  await q("visit").waitFor({state:"hidden"});
  await q("lobbyStage").locator(".walk-stick").waitFor();
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS calligraphy corner, return, swipe, empty wall, same wall and lobby exit");
  const url=new URL("test-corners",base).href;
  await page.route(url,route=>route.fulfill({contentType:"text/html",body:'<!doctype html><style>main{width:800px;height:520px}</style><main></main>'}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {gallery}=await import("./gallery.js?v=threshold130");
    const a=(await (await fetch("./exhibitions.json")).json())[0].works[0];
    const walls=[0,3,2,1];
    // Interleave the catalogue order, so a list offset cannot pass this test.
    const works=walls.flatMap(wall=>[1,-1].map(x=>({...a,id:wall+"-"+x,x,y:1.6,wall,width:1,height:1,src:"./media/ink/wind-bamboo.webp"})));
    const view=gallery(document.querySelector("main"),works,()=>{});
    await view.ready;
    for(let n=0;n<4;n++){
      const right=n*2,left=((n+1)%4)*2+1;
      if(view.neighbours(right).right!==left || view.neighbours(left).left!==right ||
         view.neighbours(right).left!==right+1 || view.neighbours(right+1).right!==right)
        throw Error("Incorrect neighbours at wall "+walls[n]);
    }
    view.dispose();
  });
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS all four corners in both directions");
}finally{await browser.close();}
