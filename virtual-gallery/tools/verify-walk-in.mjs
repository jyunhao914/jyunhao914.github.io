// Replay real simultaneous contact points on Chromium and a pointer/keyboard
// handoff on WebKit. Observe the camera after the visitor renderer draws.
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
const [base,engine="chromium"]=process.argv.slice(2);
const touch=engine==="chromium";
const browser=touch?await chromium.launch({channel:"chrome"}):await webkit.launch();
try{
  const page=await browser.newPage({...devices[touch?"Pixel 5":"iPhone 13"],deviceScaleFactor:1});
  const errors=[];
  page.setDefaultTimeout(45000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(async base=>{
    if(!localStorage.getItem("virtual-gallery.visitor-controls"))
      localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,pace:1}));
    localStorage.setItem("museum.music.paused","1");
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      const id=r.domElement.parentElement?.id;
      if(!r.getRenderTarget() && ["lobbyStage","stage"].includes(id) && c.isPerspectiveCamera)
        window.pose={id,x:c.position.x,z:c.position.z,yaw:c.rotation.y,pitch:c.rotation.x};
    };
  },base);
  const get=s=>page.locator(s);
  const shot=async name=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+"/"+engine+"-"+name+".jpg",type:"jpeg",quality:90});
  }
  const read=()=>page.evaluate(()=>pose);
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  const enter=async route=>{
    await page.goto(base+"?v=atrium162"+route,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.pose && !document.querySelector(".garden-opening"));
    await get("#stepForward:visible").waitFor();
    await page.waitForTimeout(320);
  };
  const water="&entry=grounds&view=fountain";
  await enter(water);
  await get("#lobbyStage[data-walkable]").waitFor();
  await shot("start");
  const initial=await read();
  await page.keyboard.press("w");
  await page.waitForFunction(p=>!document.querySelector("#lobbyStage[data-tour]") &&
    Math.hypot(pose.x-p.x,pose.z-p.z)>.04,initial);
  const after=await read();
  console.log(engine,"W at fountain",initial,after);
  assert(distance(initial,after)>.04 && distance(initial,after)<.3);
  assert(Math.abs(after.pitch-initial.pitch)<.002 && Math.abs(after.yaw-initial.yaw)<.002);
  await page.keyboard.down("w");
  await page.waitForTimeout(1000);
  await page.keyboard.up("w");
  const along=await read();
  assert(along.x>=-5.291 && along.z<after.z-.2,"path should slide along pool rim");
  await shot("water");
  const session=touch?await page.context().newCDPSession(page):null;
  const send=(type,...touchPoints)=>session.send("Input.dispatchTouchEvent",{type,touchPoints});
  const look={x:300,y:350,id:2};
  for(const route of [water,"&entry=lobby","#calligraphy"]){
    await enter(route);
    const id=(await read()).id;
    const b=await get("#"+id+" .walk-stick").boundingBox();
    const stick={x:b.x+b.width/2,y:b.y+b.height/2,id:1};
    const pushed={...stick,y:stick.y+(route===water?49:-49)};
    const start=await read();
    if(touch){
      await send("touchStart",stick);
      await send("touchMove",pushed);
    }else{
      await page.mouse.move(stick.x,stick.y);await page.mouse.down();
      await page.mouse.move(pushed.x,pushed.y);
    }
    await page.waitForFunction(s=>Math.hypot(pose.x-s.x,pose.z-s.z)>.05,start);
    if(touch){
      await send("touchStart",pushed,look);
      for(let j=1;j<=5;j++)await send("touchMove",pushed,{...look,x:look.x-18*j});
    }else await page.keyboard.down("ArrowLeft");
    await page.waitForFunction(s=>pose.yaw>s.yaw+.12,start,{timeout:5000});
    await shot(route===water?"turn":id);
    if(touch)await send("touchEnd");
    else {await page.keyboard.up("ArrowLeft");await page.mouse.up();}
    await page.waitForTimeout(210);
    const stop=await read();
    await page.waitForTimeout(360);
    const still=await read();
    console.log(engine,route,"walk & look",distance(start,stop),stop.yaw-start.yaw,"drift",distance(stop,still));
    assert(distance(stop,still)<.003 && Math.abs(stop.yaw-still.yaw)<.002);
    assert.equal(await get(".walk-pad.steering").count(),0);
  }
  await enter(water);
  const edge=await get("#stepForward span").boundingBox();
  const contact={x:edge.x+edge.width/2,y:edge.y+edge.height/2,id:1};
  const sideways={...contact,x:contact.x+48};
  if(touch){
    await send("touchStart",contact);
    await send("touchMove",sideways);
  }else{
    await page.mouse.move(contact.x,contact.y);await page.mouse.down();
    await page.mouse.move(sideways.x,sideways.y);
  }
  await get(".walk-pad.steering .stick-feedback").filter({hasText:"右移"}).waitFor({timeout:5000});
  await shot("edge");
  if(touch)await send("touchEnd");else await page.mouse.up();
  await get(".walk-pad.steering").waitFor({state:"detached"});
  await get("#lobbyDirectory").click();
  await get("[data-view-settings]:visible").click();
  await get("#turnSpeed").press("Home");
  assert.equal(await get("#turnSpeed").inputValue(),"50");
  await shot("setting");
  await get("#quickClose").click();
  await enter(water);
  assert.equal(await get("#turnSpeed").inputValue(),"50");
  const before=await read();
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(s=>pose.yaw>s.yaw+.02,before);
  const turn=await read();
  assert(Math.abs(turn.yaw-before.yaw-.036)<.009);
  assert(distance(before,turn)<.002);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS manual handoff, no water crossing, walk & look, release, turn preference");
}finally{await browser.close();}
