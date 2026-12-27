// Inspect the production garden with the public upper gallery camera.
// Usage: node tools/verify-roofscape.mjs <base URL> chromium|webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...(phone?devices["iPhone 13"]:{viewport:{width:1280,height:780}}),timezoneId:"Asia/Taipei"});
  const errors=[];
  page.setDefaultTimeout(60000);
  page.on("pageerror",m=>errors.push(m.message));
  page.on("console",m=>{if(/shader error|gl_invalid|invalid operation|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,240));});
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base)),draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun")window.sun=s;
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera){
        window.roof={s,r,c};
        if(!window.measure)return;
        const glass=s.getObjectByName("pavilion-courtyard-glass"),gl=r.getContext();
        // Sample the projected glass surface in the live colour buffer.
        // Do it before the canvas is cleared on the next frame.
        const pixels=new Uint8Array(gl.drawingBufferWidth*gl.drawingBufferHeight*4);
        gl.readPixels(0,0,gl.drawingBufferWidth,gl.drawingBufferHeight,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
        const values=[];let warmth=0;
        for(let j=0;j<3;j++)for(let i=0;i<6;i++)for(const v of [.18,.5,.82])for(const u of [.18,.5,.82]){
          const p=new T.Vector3(-2.93+(i+u)*6.74/6,8.2735,-40.62+(j+v)*1.38).project(c);
          if(Math.max(Math.abs(p.x),Math.abs(p.y))>.99)continue;
          const x=Math.floor((p.x+1)*.5*gl.drawingBufferWidth),y=Math.floor((p.y+1)*.5*gl.drawingBufferHeight);
          const k=(y*gl.drawingBufferWidth+x)*4;
          warmth+=pixels[k]-pixels[k+2];
          values.push(pixels[k]*.21+pixels[k+1]*.72+pixels[k+2]*.07);
        }
        window.probe={warmth:warmth/values.length,min:Math.min(...values),max:Math.max(...values),values:values.length,gl:gl.getError(),
          avg:values.reduce((a,b)=>a+b,0)/values.length,sun:glass.material.uniforms.gardenSunPower.value};
        window.measure=false;
      }
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=grounds&view=highlands",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.roof&&window.sun&&!document.querySelector(".garden-opening"));
  await page.selectOption(".garden-focus",{label:"二樓天窗"});
  await page.waitForTimeout(1350);
  const check=await page.evaluate(()=>{
    const {s}=window.roof,park=s.getObjectByName("museum-grounds");
    const materials=["roof-rosette-mat","roof-gravel","folded-zinc"];
    const beds=park.children.filter(o=>materials.includes(o.material?.name));
    const green=park.getObjectByName("pavilion-roof-planting");
    const pos=green.geometry.attributes.position;
    const roof=park.getObjectByName("pavilion-courtyard-glass").geometry.attributes;
    let lights=0;
    for(let i=0;i<roof.position.count;i+=4)if(roof.normal.getY(i)>.99&&Math.abs(roof.position.getY(i)-8.2735)<.001)lights++;
    return {lights,count:pos.count/3,beds:beds.length,finite:pos.array.every(Number.isFinite),
      casters:[...beds,green].every(a=>sun.children.some(o=>o.geometry===a.geometry))};
  });
  console.log(engine,check);
  assert.equal(check.lights,30);
  assert.equal(check.beds,3);
  assert.ok(check.finite&&check.casters&&check.count>5000&&check.count<(phone?26000:58000));
  async function measure(){
    await page.evaluate(()=>window.measure=true);
    await page.waitForFunction(()=>!window.measure);
    return page.evaluate(()=>window.probe);
  }
  const day=await measure();
  console.log(engine,day);
  assert.ok(day.values>90&&day.max-day.min>12&&day.avg>40&&day.gl===0);
  await page.clock.setFixedTime(new Date("2026-05-22T14:04:00Z"));
  await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  await page.waitForFunction(()=>window.roof.s.getObjectByName("pavilion-courtyard-glass").material.uniforms.gardenNight.value>.8,null,{timeout:9000});
  const night=await measure();
  console.log(engine,night);
  assert.ok(night.warmth>day.warmth+12&&night.gl===0&&night.sun<.1*day.sun);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
