// Exercise actual pointer/touch throws against the projected moving hoop.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium",key]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(async base=>{
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(!canvas.closest(".sport-play"))return;
      const {x,y,width,height}=canvas.getBoundingClientRect();
      function project(name){
        const p=scene.getObjectByName(name).position.clone().project(camera);
        return [x+(p.x+1)*width/2,y+(1-p.y)*height/2];
      }
      window.court={rim:project("basket-rim"),ball:project("basket-ball"),width,height};
    };
  },base);
  page.setDefaultTimeout(25000);
  const hit=(x,y)=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const shot=async label=>key&&page.screenshot({path:"../../"+key+"-"+label+".jpg",scale:"css",quality:91});
  await page.goto(base+"?entry=grounds&view=sports&v=pick134",{waitUntil:"domcontentloaded"});
  await page.click('[data-game="basketball"]');
  await page.waitForFunction(()=>window.court);
  for(let i=0;i<10;i++){
    if(i===4){
      const width=phone?844:820,height=phone?390:460;
      await page.setViewportSize({width,height});
      await page.waitForFunction(w=>Math.abs(window.court.width-w)<1,width);
    }
    const {rim,ball,width,height}=await page.evaluate(()=>window.court);
    const tip=await page.locator(".sport-hint").boundingBox();
    assert(ball[1]+.047*height<tip.y,"ball obscured by instructions "+JSON.stringify([ball,tip]));
    assert(rim[0]>25&&rim[0]<width-25&&rim[1]>60&&rim[1]<ball[1]-30);
    if(i===0||i===4)await shot("ready"+i);
    if(i===1&&!phone){
      await page.mouse.move(...ball);await page.mouse.down();
      await page.mouse.move(...rim,{steps:5});await shot("aim");
      await page.mouse.up();
    }else if(i===2&&!phone){
      for(let n=0;n<8;n++)await page.keyboard.press("ArrowUp");
      await page.keyboard.press("Space");
    }else if(i===9)await hit(width*.1,height*.7);
    else await hit(...rim);
    await page.waitForFunction(()=>document.querySelector(".sport-hint")?.textContent.includes("點籃框")
      ||document.querySelector(".sport-play.sport-done"),null,{timeout:8500});
    const score=await page.textContent(".sport-play output");
    console.log(i+1,score);
    assert.equal(score,Math.min(9,i+1)*2+" 分  ·  "+(i+1)+" / 10 球");
  }
  await shot("done");
  await page.click("[data-reset]");
  await page.waitForFunction(()=>document.querySelector(".sport-play output")?.textContent.startsWith("0 分"));
  assert.deepEqual(errors,[]);
  console.log("PASS",engine);
}finally{await browser.close();}
