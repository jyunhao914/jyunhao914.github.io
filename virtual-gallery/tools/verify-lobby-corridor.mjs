// Usage: node tools/verify-lobby-corridor.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1320,height:810}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(m.type()==="error" && /Shader Error|WebGL: INVALID_OPERATION/.test(m.text()) && errors.length<4)errors.push(m.text());
  });
  page.setDefaultTimeout(20000);
  // Only this browser sees the temporary exhibition. No write to the catalogue.
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url)));
  shows.find(s=>s.id==="lobby").works=[{
    id:"corridor-test",title:"測試布展",artist:"測試",type:"圖片",src:"media/art1.webp",
    frame:"木框",frameWidth:.03,mat:.04,depth:.05,rotate:0,power:18,kelvin:3800,angle:34,
    room:"玻璃門後・左牆前段",wall:1,x:0,y:1.55,z:0,width:1,height:.72
  },{
    id:"rear-gallery-test",title:"後廊作品",artist:"測試",type:"圖片",src:"media/art4.webp",
    frame:"木框",frameWidth:.03,mat:.04,depth:.05,rotate:0,power:18,kelvin:3800,angle:34,
    room:"後廊西牆・後段",wall:1,x:0,y:1.56,z:0,width:1.358,height:1.94
  }];
  await page.route("**/exhibitions.json*",route=>route.fulfill({json:shows}));
  // Observe only completed lobby frames, not secondary floor reflection cameras.
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,keyboard:3,controlsDelay:0}));
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    const original=Scene.prototype.onAfterRender;
    window.apertures=[];
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      original.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || canvas.parentElement?.id!=="lobbyStage" || !camera.isPerspectiveCamera)return;
      const faces=scene.getObjectsByProperty("name","lobby-artwork-face");
      const face=faces.find(m=>m.userData.a.id==="corridor-test");
      const rear=faces.find(m=>m.userData.a.id==="rear-gallery-test");
      if(!face?.material.map.image?.width || !rear?.material.map.image?.width)return;
      const work=face.getWorldPosition(new Vector3());
      const project=p=>{
        const {x,y}=p.clone().project(camera),r=canvas.getBoundingClientRect();
        return [r.left+(1+x)*r.width/2,r.top+(1-y)*r.height/2];
      };
      const {x,y,z}=camera.position,yaw=camera.rotation.y,pitch=camera.rotation.x;
      if(window.stairTrace){
        const sample={x,y,z,t:performance.now()};
        window.stairTrace.push(sample);
        // Measure the supported eye again after the render-only stride is removed.
        queueMicrotask(()=>{sample.rest=camera.position.y;});
      }
      const last=window.corridorPose;
      const moved=last && last.x===x && last.y===y && last.z===z && last.yaw===yaw && last.pitch===pitch?last.moved:performance.now();
      const assembly=scene.getObjectByName("lobby-corridor-door");
      const leaves=assembly.children.filter(p=>p.isGroup);
      const gap=leaves[1].position.x-leaves[0].position.x;
      if(Math.abs(z-assembly.position.z)<.4)window.apertures.push(gap);
      const door=project(assembly.position.clone().add(new Vector3(-.2,1.60,0)));
      const centre=rear.getWorldPosition(new Vector3());
      window.blockingScreen=!!scene.getObjectByName("atrium-curved-partition") ||
        !!scene.getObjectByName("atrium-partition-coping");
      window.corridorPose={x,y,z,yaw,pitch,moved,work,art:project(work),door,gap,
        garden:scene.getObjectByName("museum-entry-hit").parent.visible,rear:{point:centre,art:project(centre)}};
    };
  },base);
  const pose=()=>page.evaluate(()=>window.corridorPose);
  const inLobby=async()=>{
    assert(await page.locator('#hallEntrance[data-zone="lobby"] #lobbyStage canvas').isVisible());
    assert.equal(new URL(page.url()).hash,"","glass door must not enter an exhibition");
  };
  async function hit([x,y]){
    assert(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches("#lobbyStage canvas"),[x,y]),"tap must reach the scene");
    if(mobile)await page.touchscreen.tap(x,y);
    else await page.mouse.click(x,y);
  }
  const {width,height}=page.viewportSize();
  async function turnTo(yaw){
    for(let i=0;i<8;i++){
      const current=(await pose()).yaw,diff=yaw-current;
      const delta=Math.atan2(Math.sin(diff),Math.cos(diff));
      if(Math.abs(delta)<.02)return;
      const dx=Math.sign(-delta)*Math.min(.72*width,Math.abs(delta)/.0034);
      const x=(width-dx)/2;
      await page.mouse.move(x,height/2);
      await page.mouse.down();
      await page.mouse.move(x+dx,height/2,{steps:5});
      await page.mouse.up();
      await page.waitForFunction(last=>window.corridorPose.yaw!==last && performance.now()-window.corridorPose.moved>80,current);
    }
    assert.fail("could not turn by dragging the wall");
  }
  async function walk(key,done,timeout=10000){
    await page.keyboard.down(key);
    try{await page.waitForFunction(done,null,{timeout});}
    finally{await page.keyboard.up(key);}
  }
  async function traverseStairs(up,natural){
    // Compare both walks in the same direction, from the lobby to the upper floor.
    await page.evaluate(()=>{window.stairTrace=[];});
    await walk("w",up?()=>window.corridorPose.z< -36.5:()=>window.corridorPose.z> -7,30000);
    const trace=await page.evaluate(()=>{
      const trace=window.stairTrace;
      delete window.stairTrace;
      return trace;
    });
    if(!up)trace.reverse();
    assert(trace.length>2 && trace[0].z> -9.68 && trace.at(-1).z< -36.4,"span both floors");
    assert(Math.abs(trace[0].y-1.60)<.02 && Math.abs(trace.at(-1).y-5.20)<.02,"match both finished floor heights");
    const bob=Math.max(...trace.map(s=>Math.abs(s.y-s.rest)));
    assert(natural?bob>.0005&&bob<=.00801:bob===0,"stride bounded in natural mode and absent in steady mode");
    for(let i=1;i<trace.length;i++){
      const a=trace[i-1],b=trace[i],dz=a.z-b.z,dy=b.rest-a.rest;
      assert(Math.abs(b.y-a.y)<.15,"keep the rendered step continuous "+JSON.stringify({a,b,up,natural}));
      if(b.y>1.61 && b.y<5.19)assert(Math.abs(b.x-2.84)<1.20,"remain inside the stair opening");
      assert(dz>=-.001 && dz<.26,"walk continuously through the door, both flights and the landing "+JSON.stringify({a,b,up,natural}));
      assert(dy>=-.001 && dy<.15,"smooth eye movement without jumps or bouncing");
    }
    const flatRun=y=>{
      const level=trace.filter(p=>Math.abs(p.y-y)<.02);
      return level.length?level[0].z-level.at(-1).z:0;
    };
    assert(flatRun(3.40)>.6,"walk across the intermediate landing");
    assert(flatRun(5.20)>1,"keep walking on level ground upstairs");
    await inLobby();
  }
  await page.goto(base+"?entry=lobby&v=atrium162",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.corridorPose);
  await inLobby();
  // Step out from behind the wayfinding pier before aiming at the glass.
  await turnTo(0);
  await walk("d",()=>window.corridorPose.x>2.8);
  await walk("w",()=>window.corridorPose.z< -6);
  const before=await pose();
  assert(before.z> -7 && before.gap>1.85,"park glass panels before the visitor approaches");
  await hit(before.door);
  await page.waitForFunction(()=>window.corridorPose.z< -9.9 && performance.now()-window.corridorPose.moved>150);
  await inLobby();
  const inside=await pose();
  assert(inside.z> -16,"stay inside the first gallery bay");
  assert(inside.work.z< -10 && inside.work.x>.9 && inside.work.x<1.4,"fixture on west wall beyond the glass");
  await turnTo(Math.atan2(inside.x-inside.work.x,inside.z-inside.work.z));
  await hit((await pose()).art);
  await page.waitForFunction(()=>{
    const {x,z,work,yaw,moved}=window.corridorPose;
    return Math.abs(z-work.z)<.05 && Math.sin(yaw)>.999 && x>work.x+.25 && x<4.9 && performance.now()-moved>150;
  });
  const focused=await pose();
  assert(Math.abs(focused.art[0]-width/2)<width*.05,"the work should be centred after approaching");
  await inLobby();
  // The reverse side of the door takes us back into the lobby.
  await turnTo(Math.atan2(focused.x-2.94,focused.z+9.68));
  assert((await pose()).garden,"the real garden must remain visible when looking back through both doors");
  await hit((await pose()).door);
  await page.waitForFunction(()=>window.corridorPose.z> -9.4 && performance.now()-window.corridorPose.moved>150);
  await inLobby();

  // Traverse both directions manually, without an entry action or a scene switch.
  const outside=await pose();
  if(Math.abs(outside.x-2.94)>.2){
    await turnTo(outside.x>2.94?Math.PI/2:-Math.PI/2);
    await walk("w",()=>Math.abs(window.corridorPose.x-2.94)<.20);
  }
  for(const mode of ["natural","steady"]){
    await page.locator("#walkMotion").evaluate((el,mode)=>{el.value=mode;el.dispatchEvent(new Event("change"));},mode);
    await turnTo(0);
    await traverseStairs(true,mode==="natural");
    await turnTo(Math.PI);
    await traverseStairs(false,mode==="natural");
  }
  assert((await pose()).gap>1.85,"keep the corridor open after returning");
  const openings=await page.evaluate(()=>window.apertures);
  assert(openings.length && openings.every(gap=>gap>1.85),"keep the glass clear of the threshold");
  // Aim past the inner pier and through the new cross-passage. The route
  // must reach the work across the open west bay, then allow walking back.
  await turnTo(0);
  await walk("w",()=>window.corridorPose.z< -7.32);
  const bay=await pose(),target=bay.rear.point;
  assert.equal(await page.evaluate(()=>window.blockingScreen),false,"keep the west sightline open");
  await turnTo(Math.atan2(bay.x-target.x,bay.z-target.z));
  await hit((await pose()).rear.art);
  await page.waitForFunction(()=>{
    const {x,z,yaw,rear,moved}=window.corridorPose;
    return x<0 && Math.abs(z-rear.point.z)<.04 && Math.sin(yaw)>.999 && performance.now()-moved>150;
  });
  const rear=await pose();
  assert(rear.x-target.x>2.25 && Math.abs(rear.z-target.z)<.04,"leave space to see the entire frame");
  assert(Math.abs(rear.rear.art[0]-width/2)<width*.05,"centre the frame within the current viewport");
  // Approach the spot formerly occupied by the stone partition. Cross it
  // in both directions and aim back through the middle of the doorway.
  await turnTo(Math.atan2(rear.x+4.78,rear.z+6.02));
  await walk("w",()=>window.corridorPose.z> -6.26);
  const clear=await pose();
  assert(clear.x< -4,"the old divider must not deflect the visitor");
  await turnTo(Math.atan2(clear.x-.28,clear.z+7.425));
  await walk("w",()=>window.corridorPose.x>1.7);
  await inLobby();
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS glass door, corridor artwork, stair flights, upper floor and rear gallery round trips");
}finally{await browser.close();}
