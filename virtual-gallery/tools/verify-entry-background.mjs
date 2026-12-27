// Hold the park download open. A first-time visitor still gets the correct
// local daylight and orientation without a help dialog or a duplicate fetch.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [url,engine="chromium"]=process.argv.slice(2);
const portrait=engine==="webkit";
const browser=portrait?await webkit.launch():await chromium.launch({channel:"chrome"});
const phases=[["night","22:00"],["dawn","06:15"],["morning","09:00"],["afternoon","14:00"],["late","16:30"],["dusk","18:00"]];
let release;
const held=new Promise(r=>release=r);
try{
  const p=await browser.newPage({...(portrait?devices["iPhone 13"]:{viewport:{width:1300,height:760}}),timezoneId:"Asia/Taipei"});
  const errors=[],images=[],responses=new Map();
  p.setDefaultTimeout(20000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{
    const file=new URL(r.url()).pathname.split("/").at(-1);
    if(/^arrival-(?!mips).*\.webp$/.test(file))images.push(file);
  });
  p.on("response",r=>{
    const file=new URL(r.url()).pathname.split("/").at(-1);
    if(images.includes(file))responses.set(file,r);
  });
  await p.route("**/visit-lobby.min.js?*",async r=>{await held;await r.continue();});
  await p.route("**/media/music/**",r=>r.abort());
  await p.addInitScript(()=>sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"})));
  const time=t=>p.clock.setFixedTime(new Date("2026-05-14T"+t+":00+08:00"));
  await time("22:00");
  await p.goto(url,{waitUntil:"commit"});
  await p.waitForFunction(()=>document.querySelector("#lobbyStage")?.dataset.daylightPhase);
  for(const overcast of [false,true])for(const [name,at] of phases){
    await time(at);
    const expected="arrival-"+(overcast?"overcast-":"")+(!overcast&&name==="morning"?"":name+"-")+(portrait?"portrait":"wide")+".webp";
    await p.evaluate(async cloudy=>{
      const {chooseEnvironment}=await import("./museum-environment.js?v=daylight71");
      chooseEnvironment("weather",cloudy?"陰天":"晴朗");
    },overcast);
    await p.waitForFunction(file=>getComputedStyle(document.getElementById("lobbyStage"),"::before").backgroundImage.includes(file),expected);
    const response=responses.get(expected) || await p.waitForResponse(r=>r.url().includes(expected));
    assert(response.ok() && (await response.body()).length>5000,expected);
  }
  assert.equal(images.length,12,images.join(" "));
  assert.equal(new Set(images).size,12);
  assert.equal(await p.locator("#lobbyStage canvas, dialog[open]").count(),0);
  release();
  await p.waitForFunction(()=>document.querySelector("#lobbyStage:not(.garden-opening) canvas"));
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"12 distinct arrival views before the park, then interactive");
}finally{release();await browser.close()}
