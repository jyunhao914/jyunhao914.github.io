// Render the visitor camera only, with no HTML, menus or help text.
// node tools/build-arrival-views.mjs http://127.0.0.1:20284/virtual-gallery/
import {chromium} from "playwright";
import {writeFile} from "node:fs/promises";
import assert from "node:assert/strict";
const [base]=process.argv.slice(2);
assert(["127.0.0.1","localhost"].includes(new URL(base).hostname));
const phases=[["night","22:00"],["dawn","06:15"],["morning","09:00"],["afternoon","14:00"],["late","16:30"],["dusk","18:00"]];
const browser=await chromium.launch({channel:"chrome"});
try{
  for(const portrait of [false,true]){
    const format=portrait?"portrait":"wide";
    const page=await browser.newPage({
      viewport:portrait?{width:390,height:844}:{width:996,height:596},
      hasTouch:portrait,isMobile:portrait,deviceScaleFactor:portrait?2:1,
      timezoneId:"Asia/Taipei",reducedMotion:"reduce"
    });
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    page.on("console",m=>{if(/gl_invalid|webgl: invalid|shader error/i.test(m.text()))console.warn(m.text().slice(0,220));});
    await page.addInitScript(()=>{
      sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
      localStorage.setItem("museum.music.paused","1");
      const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(name,opts,...rest){
        if(name==="webgl2")opts={...opts,preserveDrawingBuffer:true};
        return original.call(this,name,opts,...rest);
      };
    });
    const time=t=>page.clock.setFixedTime(new Date("2026-05-14T"+t+":00+08:00"));
    await time("14:00");
    await page.goto(base,{waitUntil:"domcontentloaded"});
    await page.waitForSelector("#lobbyStage:not(.garden-opening) canvas",{timeout:45000});
    await page.waitForLoadState("networkidle");
    await page.waitForTimeout(2200);
    for(const gray of [false,true])for(const [phase,clock] of phases){
      const weather=gray?"陰天":"晴朗";
      await time(clock);
      await page.evaluate(async weather=>{
        const {chooseEnvironment}=await import("./museum-environment.js?v=daylight71");
        chooseEnvironment("weather",weather);
      },weather);
      await page.waitForTimeout(520);
      const {src,width,height,gl,at}=await page.evaluate(()=>{
        const c=document.querySelector("#lobbyStage canvas");
        return {src:c.toDataURL("image/webp",.60),width:c.width,height:c.height,
          gl:c.getContext("webgl2").getError(),at:document.querySelector(".garden-focus")?.value};
      });
      assert.equal(at,"前庭上空");
      assert.deepEqual(errors,[]);
      assert.equal(gl,0);
      assert(src.startsWith("data:image/webp;base64,"));
      const data=Buffer.from(src.split(",")[1],"base64");
      assert(data.length>5000);
      const asset=(gray?"overcast-":"")+(!gray&&phase==="morning"?"":phase+"-")+format;
      await writeFile(new URL("../materials/arrival-"+asset+".webp",import.meta.url),data);
      console.log(asset,width,height,data.length);
    }
    await page.close();
  }
}finally{await browser.close()}
