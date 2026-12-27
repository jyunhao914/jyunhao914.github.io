// Exercise the public route. Check real meshes in the rendered camera,
// including the gate roof that used to obscure the path in portrait.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1360,height:810}});
  const errors=[];
  page.setDefaultTimeout(60000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|failed to compile/i.test(m.text()))errors.push(m.text().slice(0,250));
  });
  await page.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      draw.apply(this,arguments);
      if(!renderer.getRenderTarget() && camera.isPerspectiveCamera && renderer.domElement.parentElement?.id==="lobbyStage")
        window.entryView={T,scene,camera,renderer};
    };
  },base);
  await page.goto(base,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.entryView && !document.querySelector(".garden-opening") &&
    !document.querySelector("#lobbyMessage").getClientRects().length);
  const before=await page.evaluate(()=>{
    const {T,scene,camera,renderer}=entryView;
    // Original gate roof is batched with the paving and walls.
    // Bound the fascia, copper edge and coping from the inside sign.
    const sign=scene.getObjectByName("museum-gate-inside");
    const centre=sign.getWorldPosition(new T.Vector3());
    centre.z+=1.626;
    centre.y=4.27;
    const ceiling=new T.Box3().setFromCenterAndSize(centre,new T.Vector3(15.58,.55,4.38));
    const ray=new T.Raycaster();
    let blocked=0;
    for(let i=-8;i<=8;i++)for(let j=0;j<6;j++){
      ray.setFromCamera({x:i/9,y:-.98+j*.1},camera);
      if(ray.ray.intersectsBox(ceiling))blocked++;
    }
    return {blocked,gl:renderer.getContext().getError()};
  });
  assert.deepEqual(before,{blocked:0,gl:0});
  const door=page.locator('[data-place="lobby"]');
  if(mobile)await door.tap();else await door.click();
  await page.waitForFunction(()=>document.body.dataset.zone==="lobby" && !document.querySelector(".garden-opening"));
  // Restored reception inside the original envelope. Check what the visitor
  // actually sees after landing, not only the module versions.
  const after=await page.evaluate(()=>{
    const {scene,renderer}=entryView;
    const find=name=>scene.getObjectByName(name);
    const panel=find("lobby-guide-panel");
    return {enamel:panel?.material.color.getHex(),
      seating:!!find("atrium-window-seat") && !!find("museum-lobby-bench"),
      walnut:!!find("atrium-walnut-screen"),
      floor:find("lobby-reflective-black-stone")?.material.name,
      clear:!find("lobby-tsuboniwa") && !find("lobby-kasumi-ranma"),
      gl:renderer.getContext().getError()};
  });
  assert.deepEqual(after,{enamel:0x263331,seating:true,walnut:true,
    floor:"lobby-polished-black-stone",clear:true,gl:0});
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS gate sightline, lobby landing, original stone floor, seating, screen and directory");
}finally{await browser.close();}
