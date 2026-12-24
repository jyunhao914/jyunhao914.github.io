// Run with a gallery base URL and chromium or webkit. Record real rendered
// poses only. No camera or application state is injected into the route.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const [base,engine="chromium",mode="walk"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:800}});
const errors=[];
page.on("pageerror",e=>{errors.push(e.message);console.log(e.stack);});
page.on('console',m=>{if(m.type()==='error' && /shader|webgl|TypeError|ReferenceError/i.test(m.text())){
  errors.push(m.text().slice(0,280));console.log(errors.at(-1));
}});
page.setDefaultTimeout(25000);
const shot=async tag=>{if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+engine+"-"+tag+".png",scale:"css"});};
await page.addInitScript(async base=>{
  localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,keyboard:3,controlsDelay:0,landmarks:false}));
  const {Scene,Vector3,Raycaster}=await import(new URL("vendor/three.module.js",base));
  const original=Scene.prototype.onAfterRender;
  window.trace=[];
  window.inDoor=[];
  Scene.prototype.onAfterRender=function(renderer,scene,camera){
    original.apply(this,arguments);
    const canvas=renderer.domElement,host=canvas.parentElement?.id;
    if(renderer.getRenderTarget() || !["stage","lobbyStage"].includes(host) || !camera.isPerspectiveCamera)return;
    const {x,y,z}=camera.position,yaw=camera.rotation.y;
    const r=canvas.getBoundingClientRect();
    window.project=(x,y,z)=>{
      const a=new Vector3(x,y,z).project(camera);
      return [r.left+(a.x+1)*r.width/2,r.top+(1-a.y)*r.height/2];
    };
    if(host==="lobbyStage" && z< -7 && z> -11){
      if(z<=-9.54 && z>=-9.9)window.inDoor.push(x);
      const mat=scene.getObjectByName("lobby-reflective-black-stone").material;
      const leaf=renderer.properties.get(mat).uniforms?.leafOffset;
      window.maxSlide=Math.max(window.maxSlide||0,leaf?.value||0);
    }
    if(host==="lobbyStage" && window.measureArcade){
      const floor=scene.getObjectByName("arcade-floor");
      const ids=new Set(scene.getObjectsByProperty("name","arcade-threshold")
        .map(m=>m.userData.signAction).filter(id=>id.startsWith("arcade:")));
      if(floor)window.arcade={length:floor.geometry.parameters.height,count:ids.size};
    }
    // Check the rendered meshes from both sides of the passage, including
    // while the camera is too far away to trigger a proximity sensor.
    window.apertures=()=>{
      const arcade=scene.getObjectByName("exhibition-arcade");
      const passage=scene.getObjectByName("gallery-passage");
      const entry=scene.getObjectByName("gallery-return-door");
      const floor=arcade.getObjectByName("arcade-floor");
      const openings=arcade.getObjectsByProperty("name","arcade-threshold")
        .filter(m=>m.geometry.parameters.height>2 && m.userData.signAction.startsWith("arcade:"));
      const blocked=[];
      const test=(parent,x,y,z,side)=>{
        // The open sill needs exactly one walking surface. Two at the
        // same level flicker at shallow viewing angles.
        const above=parent.localToWorld(new Vector3(x+.102*side,y+.25,z+.32));
        const down=new Vector3(0,-1,0).transformDirection(parent.matrixWorld);
        const surfaces=new Raycaster(above,down,.24,.26).intersectObject(parent,true)
          .filter(({object:m})=>m.visible && m.material.visible);
        if(surfaces.length!==1)blocked.push("threshold surfaces: "+surfaces.length);
        for(const dy of [.41,1.41,2.16])for(const dz of [-.74,0,.74]){
          const origin=parent.localToWorld(new Vector3(x-.58*side,y+dy,z+dz));
          const dir=new Vector3(side,0,0).transformDirection(parent.matrixWorld);
          const ray=new Raycaster(origin,dir,0,1.89);
          const hit=ray.intersectObject(parent,true).find(({object:m})=>m.visible && m.material.visible);
          if(hit)blocked.push(hit.object.name||hit.object.type);
        }
      };
      for(const {position:p} of openings)test(arcade,p.x,0,p.z,Math.sign(p.x-floor.position.x));
      if(entry){
        if(!arcade.parent.visible)blocked.push("hidden reverse view");
        // Look out through the sound lock in passage-local coordinates.
        for(const x of [-.74,0,.74]){
          const start=passage.localToWorld(new Vector3(x,1.56,0));
          const dir=new Vector3(0,0,-1).transformDirection(passage.matrixWorld);
          const hit=new Raycaster(start,dir,0,2.1).intersectObject(passage,true)
            .find(({object:m})=>m.visible && m.material.visible);
          if(hit)blocked.push(hit.object.name||hit.object.type);
        }
      }
      return {count:openings.length,blocked,exit:!!entry};
    };
    const last=window.pose,t=performance.now();
    window.pose={host,x,y,z,yaw,moved:last && last.yaw===yaw && last.x===x && last.z===z?last.moved:t};
    if(host==="lobbyStage" && x<0 && z< -11)window.trace.push({x,y,z});
  };
},base);
const pose=()=>page.evaluate(()=>window.pose);
const {width,height}=page.viewportSize();
async function turn(yaw){
  for(let i=0;i<10;i++){
    const d=yaw-(await pose()).yaw;
    const delta=Math.atan2(Math.sin(d),Math.cos(d));
    if(Math.abs(delta)<.012)return;
    const dx=Math.sign(-delta)*Math.min(.61*width,Math.abs(delta)/.0034);
    const x=(width-dx)/2;
    await page.mouse.move(x,height*.53);
    await page.mouse.down();await page.mouse.move(x+dx,height*.53,{steps:4});await page.mouse.up();
    await page.waitForTimeout(155);
  }
  throw Error("Cannot rotate");
}
async function walk(key,complete){
  await page.keyboard.down(key);
  try{await page.waitForFunction(complete);}
  finally{await page.keyboard.up(key);}
}
async function tap(x,y,z){
  const pt=await page.evaluate(p=>window.project(...p),[x,y,z]);
  assert(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches("canvas"),pt),"tap outside canvas "+pt);
  if(mobile)await page.touchscreen.tap(...pt);else await page.mouse.click(...pt);
}
async function start(query=""){
  await page.goto(base+"?entry=lobby&v=open128"+query,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.pose?.host==="lobbyStage" && document.querySelector("#hallList a"));
  await page.waitForTimeout(620);
}
const back=()=>page.waitForFunction(()=>pose.host==="lobbyStage" && !location.hash && pose.y< -4);
async function enter(name){
  await page.locator("#visit:not([inert]) #stage canvas").waitFor();
  await page.waitForFunction(()=>pose.host==="stage");
  await page.waitForTimeout(550);
  const p=await pose();
  assert.deepEqual(await page.evaluate(()=>window.apertures()),{count:3,blocked:[],exit:true});
  console.log(engine,"entered",name,locationInfo(p));
  await shot(name);
  assert(Math.abs(p.x)<.14 && Math.abs(p.z)>3.55,"arrive on the threshold");
  await walk("w",()=>Math.abs(pose.z)<3.14);
  await shot(name+"-inside");
  await walk("s",()=>!location.hash);
  await back();
  console.log(engine,"returned",name,locationInfo(await pose()));
}
function locationInfo({x,y,z,yaw}){return [x,y,z,yaw].map(x=>x.toFixed(2)).join(" ");}
try{
  if(mode==="jamb"){
    await start();await turn(0);
    await walk("d",()=>pose.x>1.84);
    const near=await pose();
    await walk("w",()=>pose.z< -10.20);
    const end=await pose(),crossing=await page.evaluate(()=>window.inDoor);
    console.log(engine,"start, crossing, finish",near.x,crossing,end.x,"yaw change",end.yaw-near.yaw);
    assert(near.x<2.19 && crossing.length>0 && crossing.every(x=>x>=2.19-1e-6 && x<2.64),
      "approach to the left of the clear path, pass within the opening");
    assert(Math.abs(end.yaw-near.yaw)<.001,"preserve heading");
  }else if(mode==="cinema"){
    await start("&view=arcade&fromShow=cinema&fromRoom="+encodeURIComponent("影音館"));
    await page.waitForFunction(()=>pose.x< -25.5);
    await turn(Math.PI/2);
    await shot("film-seat");
    await tap(-33.51,-4.10,-38.81);
    await page.locator("#visit:not([inert]) .cinema-room").waitFor();
    await page.goBack();
    await page.waitForFunction(()=>pose.host==="lobbyStage" && pose.x< -25.5 && pose.yaw< -1.55 && document.activeElement.matches("#lobbyStage canvas"));
    await tap(-22.17,-3.64,-38.81);
    await page.waitForFunction(()=>pose.x> -19.5);
    await page.locator("#lobbyGrounds").click();
    await page.waitForFunction(()=>pose.z>6);
  }else if(mode==="growth"){
    // Simulate changes in the public feed only within this browser page.
    await page.addInitScript(()=>{window.measureArcade=true;});
    const original=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url)));
    const first=original.find(s=>s.id==="permanent");
    const extra=Array.from({length:12},(_,i)=>({...first,id:"new-"+i,title:"特展 "+i,
      works:first.works.map(w=>({...w,id:i+"-"+w.id}))}));
    let catalogue=original;
    await page.route("**/exhibitions.json*",r=>r.fulfill({json:catalogue}));
    await start("&view=arcade");
    const read=()=>page.evaluate(()=>window.arcade);
    const initial=await read();
    assert.equal(initial.count,4);
    assert.deepEqual(await page.evaluate(()=>window.apertures()),{count:4,blocked:[],exit:false});
    async function refresh(data,count){
      catalogue=data;
      await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
      await page.waitForFunction(n=>window.arcade?.count===n,count);
      console.log("arcade",await read());
    }
    await refresh([...original,...extra],28);
    const grown=await read();
    assert(grown.length>initial.length);
    assert.deepEqual(await page.evaluate(()=>window.apertures()),{count:28,blocked:[],exit:false});
    await refresh([...original,...extra.map((s,i)=>i<1?s:{...s,unlisted:true})],6);
    assert(await page.locator("#hallList a[data-show^='new-']").count()===1);
    await refresh(original,4);
    assert.deepEqual(await read(),initial);
    await refresh(original.map(s=>({...s,unlisted:true})),0);
    await refresh(original,4);
    assert.deepEqual(await read(),initial);
  }else if(mode==="walk"){
    await start();
    await turn(0);
    await walk("d",()=>pose.x>2.74);
    await walk("w",()=>pose.z< -7);
    await shot("glass");
    await walk("w",()=>pose.z< -13.31);
    assert(await page.evaluate(()=>window.maxSlide>.80),"glass door shadow did not follow the opening");
    await turn(Math.PI/2);
    await shot("descent");console.log("down",await pose());
    await walk("w",()=>pose.x< -17.7);
    const trace=await page.evaluate(()=>window.trace);
    assert(trace.length>10 && trace.every((p,i)=>!i || (p.y<=trace[i-1].y+.01 && p.y>trace[i-1].y-.21)));
    console.log("landing",await pose());
    assert.deepEqual(await page.evaluate(()=>window.apertures()),{count:4,blocked:[],exit:false});
    await shot("landing");
    await walk("w",()=>location.hash==="#permanent");
    await enter("main");
    await turn(0);
    await walk("w",()=>pose.z< -20.9);
    await turn(-Math.PI/2);
    await walk("w",()=>location.hash==="#permanent");
    await enter("projection");
    await turn(0);
    await walk("w",()=>pose.z< -25.77);
    await turn(Math.PI/2);await shot("study-door");
    await walk("w",()=>location.hash==="#calligraphy");
    await enter("study");
    await turn(0);
    await walk("w",()=>pose.z< -38.68);
    await turn(Math.PI/2);
    await walk("w",()=>pose.x< -25.7);
    await shot("auditorium");
    await walk("w",()=>location.hash==="#cinema");
    await page.locator("#visit:not([inert]) .cinema-room").waitFor();
    await page.locator("#menuButton").click();
    await page.locator("#backToArcade").click();
    await back();
    await page.waitForFunction(()=>pose.yaw< -1.55 && pose.x< -25.5 && document.activeElement.matches("#lobbyStage canvas"));
    await walk("w",()=>pose.x> -19.26);
    await turn(Math.PI);
    await walk("w",()=>pose.z> -13.74);
    await turn(-Math.PI/2);
    await shot("return");
    await walk("w",()=>pose.x>2.68);
    assert(Math.abs((await pose()).y-1.6)<.01);
    console.log("back upstairs",await pose());
    await turn(Math.PI);await walk("w",()=>pose.z> -5.32);
  } else{
    await start();
    await turn(0);await walk("d",()=>pose.x>2.73);await walk("w",()=>pose.z< -6.75);
    await shot("sign");await tap(2.30,2.57,-12.19);
    await page.waitForFunction(()=>pose.x< -17.19);await page.waitForTimeout(380);await shot("tap-landing");
    await tap(-21.86,-4.81,-13.5);await enter("tap-main");
    await turn(.5);
    await tap(-21.86,-4.87,-15.404);
    await page.waitForFunction(()=>pose.z< -17.52);
    await turn(-.645);
    await tap(-16.57,-4.9,-21.1);await enter("tap-projection");
  }
  assert.deepEqual(errors,[]);
  console.log(engine,mode,"PASS");
}catch(e){await shot("error-"+mode);console.log(page.url(),await pose());throw e;}
finally{await browser.close();}
