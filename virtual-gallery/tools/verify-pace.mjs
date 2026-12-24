// node tools/verify-pace.mjs http://localhost:19005/virtual-gallery/ [chromium|webkit]
// Measure the public camera after acceleration, outside the wall slowdown zone.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base="http://127.0.0.1:19005/virtual-gallery/",engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1100,height:720}});
  const errors=[];
  page.setDefaultTimeout(25000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(async base=>{
    const key="virtual-gallery.visitor-controls";
    if(!localStorage.getItem(key))
      localStorage.setItem(key,JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||!c.isPerspectiveCamera)return;
      const host=r.domElement.parentElement?.id;
      if(host!=="stage" && host!=="lobbyStage")return;
      const {x,z}=c.position;
      window.pose={host,x,z,t:document.timeline.currentTime};
      window.samples?.push(window.pose);
    };
  },base);
  const click=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  const slider=page.locator("#walkSpeed");
  async function setPace(room,current,next){
    await page.mouse.move(226,115);
    await click(room?"#menuButton":"#lobbyDirectory");
    await click("[data-view-settings]:visible");
    await slider.waitFor();
    assert.equal(Number(await slider.inputValue()),current);
    assert.equal(await page.locator("#keyboardSpeed,#joystickSpeed").count(),0);
    if(next===1)await click('[data-pace="1"]');
    else{
      await slider.press("Home");
      for(let speed=.5;speed<next;speed+=.5)await slider.press("ArrowRight");
    }
    assert.equal(Number(await slider.inputValue()),next);
    await click("#quickClose");
  }
  async function travel(host,input){
    await page.keyboard.press("r");
    await page.waitForTimeout(170);
    const key=input==="w" || input==="ArrowUp";
    if(key)await page.keyboard.down(input);
    else{
      const target=input==="step" ? "#stepForward span" : "#"+host+" .walk-stick";
      const box=await page.locator(target).boundingBox();
      const x=box.x+box.width/2,y=box.y+box.height/2;
      await page.mouse.move(x,y);
      await page.mouse.down();
      if(input!=="step")await page.mouse.move(x,y-input);
    }
    try{
      // The public renderer caps long frames at 45 ms to avoid skipping
      // collisions. Use the same elapsed time on busy, slower WebKit runs.
      await page.waitForTimeout(typeof input==="number"?130:740);
      await page.evaluate(()=>{window.samples=[];});
      await page.waitForFunction(()=>samples.length>=6 && samples.at(-1).t-samples[0].t>=235);
      const samples=await page.evaluate(()=>{const data=samples;window.samples=null;return data;});
      const rates=[];
      for(let i=1;i<samples.length;i++){
        const a=samples[i-1],b=samples[i];
        const dt=Math.min(45,b.t-a.t);
        if(dt>0)rates.push(1000*Math.hypot(b.x-a.x,b.z-a.z)/dt);
      }
      rates.sort((a,b)=>a-b);
      return rates[Math.floor(rates.length/2)];
    }finally{
      if(key)await page.keyboard.up(input);else await page.mouse.up();
    }
  }
  let saved=2.5;
  for(const route of ["lobby","calligraphy","grounds"]){
    const room=route==="calligraphy";
    const host=room?"stage":"lobbyStage";
    const url=base+"?v=glide123"+(room?"#calligraphy":"&entry="+route);
    await page.goto(url,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(host=>window.pose?.host===host,host);
    await page.waitForTimeout(700);
    for(const pace of [1,2]){
      await setPace(room,saved,pace);
      saved=pace;
      const w=await travel(host,"w"),arrow=await travel(host,"ArrowUp");
      const full=await travel(host,75),fine=await travel(host,16);
      const step=await travel(host,"step");
      console.log(engine,route,pace,"× m/s",{w,arrow,full,fine,step});
      for(const v of [w,arrow,full,step])assert(Math.abs(v/(pace*1.45)-1)<.07,"incorrect walking speed "+v);
      assert(fine>0 && fine<full*.25,"short drag should stay precise");
    }
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS shared walking speed, keyboard, arrows, held button, stick and fine movement");
}finally{await browser.close();}
