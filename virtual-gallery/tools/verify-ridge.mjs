// Pass the public gallery base URL and chromium or webkit. Observe rendered
// positions to locate the animals, then use the visitor's controls for input.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
const species=[
  ["腕龍","brachiosaurus",4.5],["暴龍","tyrannosaurus",2.5],["三角龍","triceratops",1.9],
  ["劍龍","stegosaurus",2.1],["副櫛龍","parasaurolophus",2.3],["甲龍","ankylosaurus",1.25],
  ["雙脊龍","dilophosaurus",1.3],["恐爪龍","deinonychus",.72],["無齒翼龍","pteranodon",0]
];
try{
  const page=await browser.newPage({
    ...(mobile?devices["iPhone 13"]:{viewport:{width:1146,height:726}}),timezoneId:"Asia/Taipei"
  });
  const errors=[],requests=[];
  page.setDefaultTimeout(24000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match/i.test(m.text()))
      errors.push(m.text().slice(0,360));
  });
  page.on("request",r=>{
    const path=new URL(r.url()).pathname;
    if(path.includes("/sounds/ridge-"))requests.push(path.split("/").at(-1));
  });
  await page.clock.setFixedTime(new Date("2026-12-25T07:37:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"多雲",season:"冬季"}));
    window.calls=[];
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args){
      if(!this.loop && this.buffer)window.calls.push(this.buffer.duration);
      return start.apply(this,args);
    };
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const ridge=s.getObjectByName("prehistoric-ridge");
      if(!ridge)return;
      const box=r.domElement.getBoundingClientRect();
      window.ridgeFrame={count:(window.ridgeFrame?.count||0)+1,y:c.position.y,
        visible:ridge.visible && ridge.parent.visible,gl:r.getContext().getError(),
        project(name,height){
          const animal=ridge.getObjectByName(name);
          const pos=new T.Vector3(0,height,0).applyMatrix4(animal.matrixWorld).project(c);
          return {x:box.left+(1+pos.x)*box.width/2,y:box.top+(1-pos.y)*box.height/2,
            inFrame:animal.visible && Math.abs(pos.z)<1 && Math.abs(pos.x)<1 && Math.abs(pos.y)<1};
        }};
    };
  },base);
  const click=q=>mobile?page.locator(q).tap():page.locator(q).click();
  const frame=()=>page.evaluate(()=>window.ridgeFrame.count);
  const advance=n=>page.waitForFunction(n=>window.ridgeFrame.count>n+2,n);
  const subject=async ([label,name,h])=>{
    const pt=await page.evaluate(([n,y])=>window.ridgeFrame.project(n,y),[name,h]);
    assert(pt.inFrame,label+" in view");
    return pt;
  };
  const tap=async animal=>{
    const {x,y}=await subject(animal);
    assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName==="CANVAS",{x,y}));
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.waitForFunction(label=>document.querySelector(".ridge-hint:not([hidden])")?.textContent===label,animal[0]);
    assert.equal(await page.inputValue(".garden-focus"),animal[0]);
  };
  await page.goto(base+"?entry=grounds&view=ridge&v=fauna163",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.ridgeFrame?.visible && !document.querySelector(".garden-opening"));
  assert.equal(await page.inputValue(".garden-focus"),"史前山林");
  const options=await page.locator(".garden-focus optgroup[label=史前山林] option").allTextContents();
  assert.deepEqual(options.sort(),species.map(a=>a[0]).sort());
  assert.deepEqual(requests,[]);
  await tap(species[0]);
  await page.waitForFunction(()=>window.calls.some(d=>Math.abs(d-3.35)<.12));
  assert.deepEqual(requests,["ridge-giant.mp3"]);
  for(const animal of species){
    const n=await frame();
    await page.selectOption(".garden-focus",{label:animal[0]});
    await advance(n);
    await subject(animal);
    assert.equal(await page.evaluate(()=>window.ridgeFrame.gl),0);
  }
  assert.deepEqual(requests,["ridge-giant.mp3"],"Changing the view should be silent");
  await click("#lobbyDirectory");
  await page.locator("#lobbyDirectoryPanel [data-pages=reserve]").waitFor();
  await click("#lobbyDirectoryPanel [data-tab=home]");
  await click("#lobbyDirectoryPanel [data-view-settings]");
  await click("#quickPanel details summary");
  assert(await page.isChecked("#ambience"));
  await click("#ambience");
  assert(!await page.isChecked("#ambience"));
  await click("#quickClose");
  const before=await page.evaluate(()=>window.calls.length);
  for(const animal of species){
    const n=await frame();
    await page.selectOption(".garden-focus",{label:animal[0]});
    await advance(n);
    await tap(animal);
  }
  await page.waitForTimeout(400);
  assert.equal(await page.evaluate(()=>window.calls.length),before);
  assert.deepEqual(requests,["ridge-giant.mp3"],"Muted taps must not fetch a call");
  await click('[data-garden="exit"]');
  await page.waitForFunction(()=>window.ridgeFrame.y<3 && document.querySelector(".garden-focus").hidden);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"nine ridge species, animal tap, on-demand sound, mute and ground return");
}finally{await browser.close();}
