// Play through the public sports entrance. Read only the rendered target
// and the scoreboard. All serves, returns and resets use normal inputs.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1146,height:726}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.clock.install({time:new Date("2026-12-25T02:40:00Z")});
  await page.addInitScript(async base=>{
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(!r.domElement.closest(".sport-play"))return;
      const {x,y,width,height}=r.domElement.getBoundingClientRect();
      const project=o=>{
        const p=o.position.clone().project(c);
        return [x+(1+p.x)*width/2,y+(1-p.y)*height/2];
      };
      const target=s.getObjectByName("return-target");
      window.rally={scene:s.id,aim:target.visible&&project(target),ball:project(s.getObjectByName("rally-ball")),
        score:document.querySelector(".sport-play output").textContent.match(/\d+/g).map(Number)};
    };
  },base);
  await page.goto(base+"?entry=grounds&view=sports&v=pick134",{waitUntil:"domcontentloaded"});
  await page.waitForSelector(".sport-directory [data-game]");
  await page.clock.pauseAt(new Date("2026-12-25T02:42:00Z"));
  const hit=(x,y)=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  async function click(selector){
    const button=await page.locator(selector).boundingBox();
    await hit(button.x+button.width/2,button.y+button.height/2);
  }
  async function start(selector){
    const old=await page.evaluate(()=>window.rally?.scene);
    await click(selector);
    await page.waitForFunction(id=>window.rally?.scene!==id,old,{polling:25,timeout:10000});
    assert.deepEqual(await page.evaluate(()=>window.rally.score),[0,0,0]);
  }
  for(const [game,powerFrame] of [["table",12],["badminton",16],["pickle",14]]){
    await start('[data-game="'+game+'"]');
    const {width,height}=page.viewportSize();
    if(phone)await hit(width*.5,height*.65);
    else await page.keyboard.press("Space");
    // Miss the first point, queue the next serve during the result and
    // track each return by following the projected cue with the pointer.
    let count=0,points=0,returns=0;
    for(let i=0;i<1450&&points<6;i++){
      await page.clock.fastForward(70);
      const {aim,ball,score:[us,them,hits]}=await page.evaluate(()=>window.rally);
      assert(ball[0]>0&&ball[0]<width&&ball[1]>40&&ball[1]<height-28,"ball out of view");
      if(us+them>points){
        assert.equal(them,1);points=us+them;
        if(us<5)await hit(width*.5,height*.65);
      }
      if(!aim&&count&&hits>2)returns++;
      count=aim?count+1:0;
      if(!points)continue;
      if(count===4)await (phone?hit(...aim):page.mouse.move(...aim));
      if(count===powerFrame)await (phone?hit(...aim):page.keyboard.press("Space"));
    }
    assert.equal(points,6);assert(returns>=5);
    assert.equal(await page.locator(".sport-done").count(),1);
    await start("[data-reset]");await click("[data-rooms]");
    console.log(game,"5:1",returns,"returns, reset passed");
  }
  assert.deepEqual(errors,[]);console.log("PASS",engine);
}finally{await browser.close();}
