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
    const roof=scene.getObjectByName("south-gate-zinc");
    const ceiling=new T.Box3().setFromObject(roof);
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
  await page.waitForFunction(()=>entryView.scene.getObjectByName("lobby-tsuboniwa")?.children.some(m=>m.material.normalMap?.image?.width>64));
  const after=await page.evaluate(()=>{
    const {T,scene,renderer}=entryView;
    const garden=scene.getObjectByName("lobby-tsuboniwa");
    const lintel=scene.getObjectByName("lobby-kasumi-ranma");
    const bed=new T.Box3().setFromObject(garden);
    const frame=new T.Box3().setFromObject(lintel);
    const parts=[...garden.children,...lintel.children];
    const finite=parts.every(m=>m.geometry.attributes.position.array.every(Number.isFinite));
    return {garden:bed.min.x>4.69 && bed.min.y>=-.001 && bed.max.y<.61,
      clearance:frame.min.y>3.29 && frame.max.y<4.1,finite,
      passive:parts.every(m=>m.userData.decorative),gl:renderer.getContext().getError()};
  });
  assert.deepEqual(after,{garden:true,clearance:true,finite:true,passive:true,gl:0});
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS gate sightline, lobby landing, dry garden, transom and display clearance");
}finally{await browser.close();}
