// Usage: node tools/verify-lobby-floor.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
// Project known points on the built surfaces. All movement uses actual pointer events.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1320,height:810}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(15000);
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url)));
  shows.find(s=>s.id==="lobby").works=[];
  await page.route("**/exhibitions.json*",r=>r.fulfill({json:shows}));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    window.trace=[];
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || canvas.parentElement?.id!=="lobbyStage" || !camera.isPerspectiveCamera)return;
      const {x,y,z}=camera.position,yaw=camera.rotation.y,pitch=camera.rotation.x,last=window.pose;
      const steady=last && last.x===x && last.y===y && last.z===z && last.yaw===yaw && last.pitch===pitch;
      window.pose={x,y,z,yaw,pitch,moved:steady?last.moved:performance.now()};
      window.trace.push({x,y,z});
      window.project=target=>{
        const p=new Vector3(...target).project(camera),r=canvas.getBoundingClientRect();
        return [Math.round(r.left+r.width*(1+p.x)/2),Math.round(r.top+r.height*(1-p.y)/2)];
      };
    };
  },base);
  const {width,height}=page.viewportSize();
  const pose=()=>page.evaluate(()=>window.pose);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  async function open(zone){
    await page.goto(base+"?entry="+zone,{waitUntil:"domcontentloaded"});
    await page.locator('#hallEntrance[data-zone="'+zone+'"] #lobbyStage canvas').waitFor();
    await page.waitForFunction(()=>window.pose && !document.querySelector(".garden-opening") && performance.now()-window.pose.moved>150);
  }
  async function aim(target){
    for(let i=0;i<7;i++){
      const {x,y,z,pitch,yaw}=await pose();
      const turn=Math.atan2(x-target[0],z-target[2])-yaw;
      const tilt=Math.atan2(target[1]-y,Math.hypot(x-target[0],z-target[2]))-pitch;
      const drag=(angle,span)=>Math.max(-span*.65,Math.min(span*.65,-angle/.0034));
      const dx=drag(Math.atan2(Math.sin(turn),Math.cos(turn)),width),dy=drag(tilt,height);
      if(Math.hypot(dx,dy)<8)return;
      const a=(width-dx)/2,b=(height-dy)/2;
      await page.mouse.move(a,b);await page.mouse.down();
      await page.mouse.move(a+dx,b+dy,{steps:4});await page.mouse.up();
      // Project from the completed drag, not an intermediate frame on slower renderers.
      await page.waitForFunction(([yaw,pitch])=>(window.pose.yaw!==yaw || window.pose.pitch!==pitch)
        && performance.now()-window.pose.moved>100,[yaw,pitch]);
    }
    assert.fail("could not aim at "+target);
  }
  async function tap(target){
    await aim(target);
    const [px,py]=await page.evaluate(p=>{window.trace=[];return window.project(p);},target);
    const occlusion=await page.evaluate(([x,y])=>{const el=document.elementFromPoint(x,y);return el?.matches("#lobbyStage canvas")?null:el?.outerHTML.slice(0,100)||"outside";},[px,py]);
    assert.equal(occlusion,null,"canvas at "+target+" px "+[px,py]+" "+occlusion);
    if(mobile)await page.touchscreen.tap(px,py);
    else await page.mouse.click(px,py);
  }
  async function reach(name,target,eye){
    const [x,,z]=target;
    await tap(target);
    try{
      await page.waitForFunction(([x,z])=>Math.hypot(window.pose.x-x,window.pose.z-z)<.085 &&
        performance.now()-window.pose.moved>150,[x,z],{timeout:6000});
    }catch(error){
      console.error(engine,name,"wanted",target,"actual",await pose(),errors);
      throw error;
    }
    const end=await pose();
    assert(Math.abs(end.y-eye)<.06,name+" eye height "+end.y);
    const trace=await page.evaluate(()=>window.trace);
    assert(trace.length>1 && trace.every(p=>p.y>=1.59 && p.y<=5.21),"walk at local eye height");
    for(const p of trace)if(p.z< -25.74 && p.z> -34.45)
      assert(p.x>1.64 && p.x<4.04,"stay inside the stairwell");
    console.log(engine,name,dist(end,{x,z}).toFixed(3)+" m");
  }
  async function wall(target){
    const start=await pose();
    await tap(target);
    await page.waitForTimeout(650);
    assert(dist(start,await pose())<.005,"solid wall occludes the ground behind it");
  }
  await open("grounds");
  await reach("park walk",[-1.57,-.001,18.95],1.60);
  await open("lobby");
  await reach("lobby",[2.82,0,-.27],1.60);
  await reach("passage",[2.94,0,-6.21],1.60);
  await tap([2.94,1.47,-9.68]);
  await page.waitForFunction(()=>window.pose.z< -10 && performance.now()-window.pose.moved>150);
  await reach("behind door",[2.84,0,-15.40],1.60);
  await wall([.90,.67,-15.91]);
  await reach("foyer",[2.84,0,-23.4],1.60);
  const riser=3.6/22;
  await reach("fifth tread",[2.84,riser*5,-26.05-.31*4.5],1.60+riser*4.5);
  await reach("landing",[2.84,1.80,-30.2],3.4);
  await reach("eighteenth tread",[2.84,18*riser,-31.04-.31*6.5],1.60+17.5*riser);
  await reach("upstairs",[2.84,3.60,-37.12],5.2);
  // The sculpture plinth now sits on the original test point.
  await wall([-.16,3.60,-39.54]);
  await reach("upper gallery",[-.8,3.60,-38.26],5.2);
  await wall([-4.82,4.38,-40.21]);
  await reach("west return",[-3.76,3.60,-41.57],5.2);
  await reach("west gallery",[-7.45,3.60,-41.57],5.2);
  await reach("north aisle",[-1.25,3.60,-41.57],5.2);
  await reach("east gallery",[6.6,3.60,-41.57],5.2);
  await reach("east return",[6.6,3.60,-35.45],5.2);
  await reach("upper landing",[2.84,3.60,-35.45],5.2);
  await tap([6.075,5.2,-34.478]);
  await page.waitForFunction(()=>window.pose.z> -24 && performance.now()-window.pose.moved>150);
  assert(Math.abs((await pose()).y-1.6)<.01);
  await tap([2.84,2.91,-25.712]);
  await page.waitForFunction(()=>window.pose.z< -36 && performance.now()-window.pose.moved>150);
  assert(Math.abs((await pose()).y-5.2)<.01);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"ground and upper floor taps, stair targets, direction signs, opaque walls");
}finally{await browser.close();}
