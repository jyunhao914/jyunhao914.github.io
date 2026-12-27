// node tools/verify-gallery-stability.mjs http://127.0.0.1:20300/virtual-gallery/ [chromium|webkit]
// Use ?modules=source on the base URL to exercise the unbundled visitor.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1240,height:760},deviceScaleFactor:2});
  const errors=[],originals=[];
  page.on("request",r=>{
    if(/\/media\/published\/[0-9a-f]{64}-\d+\.bin/.test(r.url()))originals.push(r.url());
  });
  page.setDefaultTimeout(20000);
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",message=>{
    if(/shader error|GL_INVALID|framebuffer incomplete|feedback loop/i.test(message.text()))
      errors.push(message.text().slice(0,200));
  });
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,pace:3,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    // The screen-space contact pass copies the displayed frame's depth after
    // the scene has rendered. Associate that copy with the preceding frame.
    const blit=WebGL2RenderingContext.prototype.blitFramebuffer;
    let copies=0,lastCopies=0,mirrors=0;
    WebGL2RenderingContext.prototype.blitFramebuffer=function(...args){
      if(args[8]===this.DEPTH_BUFFER_BIT)copies++;
      return blit.apply(this,args);
    };
    const after=Scene.prototype.onAfterRender;
    const hardware=/^(exhibition-trim|gallery-picture-rail|gallery-light-head|gallery-light-track|picture-wire|museum-label|calligraphy-window-.*)$/;
    const log=window.survey={frames:[],target:null};
    const p=new Vector3(),right=new Vector3(),forward=new Vector3();
    let work;
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(canvas.parentElement?.id!=="stage" || !camera.isPerspectiveCamera)return;
      if(camera.name==="gallery-floor-reflection-camera")mirrors++;
      if(renderer.getRenderTarget())return;
      const parts=[];
      scene.traverseVisible(o=>{
        if(o.isMesh && hardware.test(o.name) && o.material.visible)parts.push(o.id,o.count??1);
      });
      const eye=camera.position;
      right.setFromMatrixColumn(camera.matrixWorld,0);
      camera.getWorldDirection(forward);
      // Select the closest readable work on the facing wall. Do not depend
      // on the catalogue order, title or the image's pixel dimensions.
      if(!work){
        let best=Infinity;
        for(const face of scene.getObjectsByProperty("name","artwork-face")){
          if(!face.userData.a.loadReading || face.getWorldDirection(p).dot(forward)>-.96)continue;
          face.getWorldPosition(p).sub(eye);
          const offset=Math.abs(p.dot(right));
          if(offset<best && p.dot(forward)>0){best=offset;work=face;}
        }
      }
      if(work){
        work.getWorldPosition(p).sub(eye);
        log.target={side:p.dot(right),distance:p.dot(forward),state:work.userData.detailState,
          width:work.material.map?.image?.width};
      }
      log.frames.push({x:eye.x,y:eye.y,z:eye.z,width:canvas.width,height:canvas.height,
        contact:copies!==lastCopies,mirrors,parts:parts.join(","),detail:log.target?.state,scan:log.target?.width});
      lastCopies=copies;
    };
  },base);
  const url=new URL(base);
  url.hash="calligraphy";
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.survey?.frames.length>18 && !document.querySelector("#roomWait")?.getClientRects().length);
  await page.waitForTimeout(850);
  await page.evaluate(()=>{survey.frames.length=0;});
  for(const key of ["w","q","e","s"]){
    await page.keyboard.down(key);
    await page.waitForTimeout(1100);
    await page.keyboard.up(key);
    await page.waitForTimeout(850);
  }
  const summary=await page.evaluate(()=>{
    const frames=survey.frames;
    const span=k=>Math.max(...frames.map(f=>f[k]))-Math.min(...frames.map(f=>f[k]));
    const sizes=[];
    for(const {width,height} of frames){
      const pixels=width*height;
      if(sizes.at(-1)!==pixels)sizes.push(pixels);
    }
    return {frames:frames.length,sizes,hardware:frames[0].parts.length>0,
      stable:frames.every(f=>f.parts===frames[0].parts),
      contacts:frames.filter(f=>f.contact).length,mirrors:frames.at(-1).mirrors-frames[0].mirrors,
      travel:Math.hypot(span("x"),span("z")),height:span("y")};
  });
  console.log(engine,"walk",summary);
  assert(summary.travel>1 && summary.height>.25,"both walking and eye level changed");
  assert(summary.hardware && summary.stable,"labels, wires and architectural details stay in the scene");
  assert(summary.mirrors>1,"the floor mirror follows the visitor");
  assert(summary.contacts===0 || summary.contacts===summary.frames,"the contact pass cannot blink on and off");
  // A slow device may reduce resolution. Brief pauses must not make it
  // jump back up and repeat that cycle on every start and stop.
  assert(summary.sizes.every((pixels,i)=>!i || pixels<summary.sizes[i-1]),"no resolution pumping at rest");

  await page.keyboard.press("r");
  await page.waitForTimeout(250);
  const target=()=>page.evaluate(()=>survey.target);
  const start=await target();
  assert(start,"expected a published original on the facing wall");
  // A tap advances 14 cm, regardless of the configured top speed. Stand
  // square to the work, then step across the 1.90 m inspection threshold.
  async function move(key,met){
    for(let i=0;i<55;i++){
      const {t,n}=await page.evaluate(()=>({t:survey.target,n:survey.frames.length}));
      if(met(t))return;
      await page.keyboard.press(key);
      await page.waitForFunction(n=>survey.frames.length>n+1,n);
    }
    throw Error("Could not reach the work "+JSON.stringify(await target()));
  }
  await move(start.side>0?"d":"a",t=>Math.abs(t.side)<.13);
  await move("w",t=>t.distance<1.73);
  await page.waitForFunction(()=>survey.target.state==="reading");
  const ready=await target();
  await page.evaluate(()=>{survey.frames.length=0;});
  for(const key of ["s","w","s","w"]){
    await move(key,t=>key==="s"?t.distance>2:t.distance<1.73);
    await page.waitForTimeout(850);
  }
  const detail=await page.evaluate(()=>({frames:survey.frames.length,states:[...new Set(survey.frames.map(f=>f.detail))],
    widths:[...new Set(survey.frames.map(f=>f.scan))]}));
  console.log(engine,"inspection",detail);
  assert.deepEqual(detail.states,["reading"],"retain the reading image through small steps");
  assert.deepEqual(detail.widths,[ready.width],"do not replace a visible scan with the wall thumbnail");
  await move("s",t=>t.distance>2.7);
  await page.waitForFunction(()=>survey.target.state==="idle");
  assert.equal(originals.length,0,"walking alone must not start a multi-part original");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"stable gallery, readable scan, release after leaving");
}finally{await browser.close();}
