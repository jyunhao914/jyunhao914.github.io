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
  page.setDefaultTimeout(10000);
  // Only this browser sees the temporary exhibition. No write to the catalogue.
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url)));
  shows.find(s=>s.id==="lobby").works=[{
    id:"corridor-test",title:"測試布展",artist:"測試",type:"圖片",src:"media/art1.webp",
    frame:"木框",frameWidth:.03,mat:.04,depth:.05,rotate:0,power:18,kelvin:3800,angle:34,
    room:"玻璃門後・左牆前段",wall:1,x:0,y:1.55,z:0,width:1,height:.72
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
      const face=scene.getObjectByName("lobby-artwork-face");
      if(!face?.material.map.image?.width)return;
      const work=face.getWorldPosition(new Vector3());
      const project=p=>{
        const {x,y}=p.clone().project(camera),r=canvas.getBoundingClientRect();
        return [r.left+(1+x)*r.width/2,r.top+(1-y)*r.height/2];
      };
      const {x,z}=camera.position,yaw=camera.rotation.y,pitch=camera.rotation.x;
      const last=window.corridorPose;
      const moved=last && last.x===x && last.z===z && last.yaw===yaw && last.pitch===pitch?last.moved:performance.now();
      const assembly=scene.getObjectByName("lobby-corridor-door");
      const leaves=assembly.children.filter(p=>p.isGroup);
      const gap=leaves[1].position.x-leaves[0].position.x;
      if(Math.abs(z-assembly.position.z)<.4)window.apertures.push(gap);
      const door=project(assembly.position.clone().add(new Vector3(-.2,1.60,0)));
      window.corridorPose={x,z,yaw,pitch,moved,work,art:project(work),door,gap};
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
  async function walk(key,done){
    await page.keyboard.down(key);
    try{await page.waitForFunction(done);}
    finally{await page.keyboard.up(key);}
  }
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.corridorPose);
  await inLobby();
  // Step out from behind the wayfinding pier before aiming at the glass.
  await turnTo(0);
  await walk("d",()=>window.corridorPose.x>2.8);
  await walk("w",()=>window.corridorPose.z< -6);
  const before=await pose();
  assert(before.z> -7 && before.gap===0,"the distant glass door starts closed");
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
  await hit((await pose()).door);
  await page.waitForFunction(()=>window.corridorPose.z> -9.4 && performance.now()-window.corridorPose.moved>150);
  await inLobby();

  // Traverse both directions manually, without an entry action or a scene switch.
  const outside=await pose();
  if(Math.abs(outside.x-2.94)>.2){
    await turnTo(outside.x>2.94?Math.PI/2:-Math.PI/2);
    await walk("w",()=>Math.abs(window.corridorPose.x-2.94)<.20);
  }
  await turnTo(0);
  await walk("w",()=>window.corridorPose.z< -20.7);
  assert((await pose()).z> -21.32,"stay in front of the return wall at the far end");
  await turnTo(Math.PI);
  await walk("w",()=>window.corridorPose.z> -7);
  await page.waitForFunction(()=>window.corridorPose.gap===0);
  const openings=await page.evaluate(()=>window.apertures);
  assert(openings.length && openings.every(gap=>gap>1.5),"both glass leaves must slide clear at the threshold");
  await inLobby();
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS glass door, corridor artwork, manual walk and exit");
}finally{await browser.close();}
