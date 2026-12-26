// Check a deep link on initial load and a change of subject in the same scene.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(engine==="webkit"?devices["iPhone 13"]:{viewport:{width:1220,height:800}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match/i.test(m.text()))errors.push(m.text().slice(0,160));});
  p.setDefaultTimeout(85000);
  await p.addInitScript(()=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
  });
  await p.goto(new URL("?entry=grounds&view=tyrannosaurus",base).href,{waitUntil:"domcontentloaded"});
  const choice=p.locator(".garden-focus");
  await choice.waitFor({state:"visible"});
  assert.equal(await choice.inputValue(),"暴龍");
  for(const label of ["腕龍","無齒翼龍","前庭橘貓","落羽松水池","暴龍"]){
    await choice.selectOption({label});
    await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))));
    assert.equal(await choice.inputValue(),label);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS");
}finally{await browser.close();}
