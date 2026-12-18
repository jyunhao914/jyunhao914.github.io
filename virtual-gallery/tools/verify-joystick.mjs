// Exercise real pointer capture and camera travel in the public gallery.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const touch=engine==="chromium";
const browser=touch?await chromium.launch({channel:"chrome"}):await webkit.launch();
try{
  const page=await browser.newPage(touch ? {...devices["Pixel 5"],deviceScaleFactor:1} : {viewport:{width:1100,height:720}});
  await page.addInitScript(async url=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const {Scene}=await import(new URL("vendor/three.module.js",url));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(!renderer.getRenderTarget() && renderer.domElement.parentElement?.id==="stage" && camera.isPerspectiveCamera)
        window.testCamera=camera;
    };
  },base);
  await page.goto(base+"?v=dial101#calligraphy",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.testCamera);
  const stick=page.locator("#stage .walk-stick");
  const box=await stick.boundingBox();
  const x=box.x+box.width/2+7, y=box.y+box.height/2;
  const session=touch?await page.context().newCDPSession(page):null;
  const send=(type,dx=0,dy=0)=>session.send("Input.dispatchTouchEvent",{type,touchPoints:type==="touchEnd"?[]:[{x:x+dx,y:y+dy}]});
  async function start(){
    if(touch)await send("touchStart");
    else {await page.mouse.move(x,y);await page.mouse.down();}
  }
  const move=(dx,dy=0)=>touch?send("touchMove",dx,dy):page.mouse.move(x+dx,y+dy);
  const end=()=>touch?send("touchEnd"):page.mouse.up();
  const pose=()=>page.evaluate(()=>testCamera.position.toArray());
  const distance=(a,b)=>Math.hypot(...a.map((n,i)=>n-b[i]));
  const thrust=()=>stick.evaluate(el=>parseFloat(el.parentElement.style.getPropertyValue("--throttle"))||0);
  const wait=t=>page.waitForTimeout(t);
  await wait(900);
  const rest=await pose();
  await start();await wait(120);await move(4);await wait(240);
  assert.equal(await thrust(),0);
  assert.deepEqual(await pose(),rest,"off-centre press or jitter moved camera");
  const samples=[];
  for(const dx of [14,30,48,61,105]){
    await move(dx);
    const a=await pose();await wait(520);
    const d=distance(await pose(),a);
    const t=await thrust();
    samples.push([dx,t,Math.round(d*1000)]);
  }
  console.log(engine,"[drag px, throttle %, travel mm]",samples);
  for(const i of [0,1,2,3]){
    assert(samples[i][1]>(samples[i-1]?.[1]||0));
    assert(samples[i][2]>0);
  }
  assert(samples[0][1]<10 && samples[1][1]<30 && samples[2][1]<80);
  assert(samples[2][2]>samples[1][2] && samples[1][2]>samples[0][2]);
  assert.equal(samples[3][1],100);
  assert.equal(samples[4][1],100);
  await move(18,24);
  await page.waitForFunction(()=>document.querySelector("#stage .walk-pad").style.getPropertyValue("--throttle")!=="100%");
  assert.equal(await thrust(),samples[1][1],"diagonal speed");
  await move(0);
  await page.waitForFunction(()=>document.querySelector("#stage .walk-pad").style.getPropertyValue("--throttle")==="0%");
  const neutral=await pose();await wait(200);assert.deepEqual(await pose(),neutral);
  await move(-40);await wait(250);
  await end();
  assert.equal(await thrust(),0);
  const stopped=await pose();await wait(250);assert.deepEqual(await pose(),stopped);
  assert(distance(stopped,neutral)>0);
  console.log(engine,"PASS dead zone, progressive movement, diagonal, cap, neutral, release");
}finally{await browser.close();}
