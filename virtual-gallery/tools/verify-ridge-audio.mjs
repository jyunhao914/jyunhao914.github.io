// Pass a gallery base URL and chromium or webkit. Exercise the visitor bundle
// through real taps, controlling only the timing of the ridge recordings.
import assert from "node:assert/strict";
import {setTimeout as delay} from "node:timers/promises";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1146,height:726}});
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(24000);
  let release;
  const held=new Promise(resolve=>{release=resolve;});
  await page.route("**/sounds/ridge-*.mp3",async route=>{
    const id=route.request().url().match(/ridge-(\w+)\.mp3/)[1];
    const fail=id==="hunter" && !requests.includes(id);
    requests.push(id);
    if(fail)return route.fulfill({status:503,body:"Unavailable"});
    if(id==="giant")await delay(5450);
    if(id==="grazer")await held;
    await route.continue();
  });
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"多雲",season:"冬季"}));
    window.calls=[];
    window.decoded=0;
    const decode=AudioContext.prototype.decodeAudioData,start=AudioBufferSourceNode.prototype.start;
    AudioContext.prototype.decodeAudioData=async function(...args){
      const buffer=await decode.apply(this,args);
      window.decoded++;
      return buffer;
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      start.apply(this,args);
      if(!this.loop && this.buffer)calls.push(document.querySelector(".garden-focus").value);
    };
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const ridge=s.getObjectByName("prehistoric-ridge");
      if(!ridge?.visible)return;
      window.rendered=document.querySelector(".garden-focus")?.value;
      window.point=(name,h)=>{
        const rect=r.domElement.getBoundingClientRect();
        const p=new T.Vector3(0,h,0).applyMatrix4(ridge.getObjectByName(name).matrixWorld).project(c);
        return [rect.left+(1+p.x)*rect.width/2,rect.top+(1-p.y)*rect.height/2];
      };
    };
  },base);
  await page.goto(base+"?entry=grounds&view=ridge",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.point && !document.querySelector(".garden-opening"));
  assert(!new URL(page.url()).searchParams.has("modules"),"visitor bundle must load");
  async function choose(label){
    await page.selectOption(".garden-focus",{label});
    await page.waitForFunction(label=>window.rendered===label,label);
  }
  async function tap(label,name,h){
    const [x,y]=await page.evaluate(([name,h])=>point(name,h),[name,h]);
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.waitForFunction(label=>document.querySelector(".ridge-hint:not([hidden])")?.textContent===label,label);
  }
  assert.deepEqual(requests,[]);
  await tap("腕龍","brachiosaurus",4.5);
  await page.waitForFunction(()=>calls.length===1,null,{timeout:12000});
  assert.deepEqual(await page.evaluate(()=>calls),["腕龍"]);
  await choose("暴龍");
  await tap("暴龍","tyrannosaurus",2.5);
  await page.waitForFunction(()=>calls.length===2);
  assert.deepEqual(await page.evaluate(()=>calls),["腕龍","暴龍"]);
  await choose("三角龍");
  await Promise.all([page.waitForRequest("**/sounds/ridge-grazer.mp3"),tap("三角龍","triceratops",1.9)]);
  await choose("劍龍"); // Same recording, different animal. Choosing a view is silent.
  release();
  await page.waitForFunction(()=>decoded===3);
  assert.deepEqual(await page.evaluate(()=>calls),["腕龍","暴龍"]);
  assert.deepEqual(requests,["giant","hunter","hunter","grazer"]);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"slow first call, single retry and stale selection");
}finally{await browser.close();}
