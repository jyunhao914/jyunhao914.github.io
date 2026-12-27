// Exercise the step integrator at different refresh rates, then check
// the rendered visitor camera, input release and saved accessibility setting.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1100,height:720}});
  const errors=[];
  p.setDefaultTimeout(60000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(async base=>{
    const key="virtual-gallery.visitor-controls";
    if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({welcomed:true,controlsDelay:0,pace:1,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const end=T.Scene.prototype.onAfterRender;
    window.samples=[];
    T.Scene.prototype.onAfterRender=function(r,s,c){
      end.apply(this,arguments);
      if(r.getRenderTarget() || !c.isPerspectiveCamera || !["lobbyStage","stage"].includes(r.domElement.parentElement?.id))return;
      window.cam=c;
      window.samples.push([...c.position.toArray(),c.rotation.x,c.rotation.z]);
    };
  },base);
  const open=async route=>{
    await p.goto(base+route,{waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>window.samples?.length>3&&!document.querySelector(".garden-opening"));
    await p.waitForTimeout(460);
  };
  await open("?entry=grounds&v=atrium162");
  const measurements=await p.evaluate(async base=>{
    const {walkingRhythm,floorSeconds,floorProgress,supportedHeight}=await import(new URL("walking-rhythm.js?v=atrium162",base));
    const {stairs,floorAt}=await import(new URL("lobby-stairs.js?v=touch157",base));
    const {lowerStairs,lowerFloor}=await import(new URL("lower-stairs.js?v=walk120",base));
    // Sample the two real staircases every mm, including every transition.
    for(const [profile,level] of [[stairs,floorAt],[lowerStairs,lowerFloor]]){
      const {tread,count,landing,flights=2,rise,floor,start}=profile;
      const run=tread*count,total=rise??floor,end=flights*run+(flights-1)*landing;
      const height=d=>supportedHeight(d,profile);
      const grade=total/(run*flights);
      let prev=0,slope=0;
      for(let n=-300;n<=Math.round(end*1000)+300;n++){
        const d=n/1000,h=height(d),next=(h-prev)*1000;
        if(!Number.isFinite(h)||Math.abs(h-level(start-d))>.017)throw Error("eye left the stair profile");
        if(next/grade< -1e-7 || next/grade>1.0000001 || Math.abs(next-slope)>.0031)throw Error("discontinuous stair motion");
        prev=h;slope=next;
      }
      if(height(-1)!==0 || height(end+1)!==total)throw Error("incorrect finished floor");
      for(let i=1;i<flights;i++){
        const mid=i*(run+landing)-landing/2;
        if(height(mid+.5)!==height(mid-.5))throw Error("sloping landing");
      }
    }
    for(const distance of [.1,1,3.5,6.9,43]){
      let previous=Infinity;
      for(const pace of [.5,1,2.5,4,12]){
        const seconds=floorSeconds(distance,1.45*pace);
        if(seconds>previous || seconds<.4 || seconds>2.35)throw Error("invalid duration");
        previous=seconds;
        let position=0;
        for(let n=0;n<=120;n++){
          const next=floorProgress(n/120,seconds);
          if(!Number.isFinite(next) || next<position || next>1 || (!n&&next!==0))throw Error("route reversal");
          position=next;
        }
        if(position!==1)throw Error("incomplete route");
      }
    }
    const camera=window.cam.clone(),anchor=camera.position.clone(),result=[];
    for(const fps of [15,30,60,120])for(const [speed,grade,natural] of [[1.45,0,true],[1.45,0,false],[.64,.53,true],[17.4,0,true]]){
      const g=walkingRhythm();
      let last=0,contacts=0,peak=0,roll=0;
      for(let frame=0;frame<fps*8;frame++){
        if(frame<fps*7)g.travel(speed/fps,0,grade*speed/fps);
        const state=g.frame(1/fps,true,natural);
        if(state.beat){
          if(frame>=fps*7||state.beat.side===last)throw Error("footfall while still or on same foot");
          last=state.beat.side;contacts++;
        }
        g.apply(camera);
        peak=Math.max(peak,anchor.distanceTo(camera.position));roll=Math.max(roll,Math.abs(camera.rotation.z));
        g.restore(camera);
        if(!anchor.equals(camera.position))throw Error("navigation drift");
      }
      if(g.frame(.016,true,true).active)throw Error("unsettled");
      g.travel(6,0);
      if(g.frame(.016,true,true).beat)throw Error("jump");
      result.push({fps,speed,grade,natural,contacts,peak,roll});
    }
    return result;
  },base);
  for(const t of measurements){
    assert(t.contacts===(t.speed>10?18:t.grade?15:14),JSON.stringify(t));
    assert(t.natural?t.peak>0&&t.peak<.011:t.peak===0);
    assert(t.roll<1e-6);
  }
  console.log(engine,"cadence",measurements.slice(0,4));
  async function walk(natural){
    const anchor=await p.evaluate(()=>{window.samples=[];return window.cam.position.toArray();});
    await p.keyboard.down("w");await p.waitForTimeout(860);await p.keyboard.up("w");
    await p.waitForTimeout(520);
    const result=await p.evaluate(([x,y,z])=>{
      const v=window.cam.position;
      return {range:Math.hypot(v.x-x,v.z-z),frames:window.samples.length,delta:v.y-y,
        lift:Math.max(...window.samples.map(s=>Math.abs(s[1]-y))),roll:Math.max(...window.samples.map(s=>Math.abs(s[4])))};
    },anchor);
    console.log(engine,p.url().slice(-32),natural,result);
    assert(result.range>.25&&result.frames>=5);
    assert(Math.abs(result.delta)<1e-6&&result.roll<1e-6);
    assert(natural?result.lift>.001&&result.lift<.009:result.lift<1e-6);
  }
  await walk(true);
  await p.locator("#walkMotion").evaluate(el=>{el.value="steady";el.dispatchEvent(new Event("change"));});
  await open("?entry=lobby&v=atrium162");
  assert.equal(await p.locator("#walkMotion").inputValue(),"steady");
  await walk(false);
  await p.locator("#walkMotion").evaluate(el=>{el.value="natural";el.dispatchEvent(new Event("change"));});
  await open("?v=atrium162#calligraphy");
  await walk(true);
  await p.emulateMedia({reducedMotion:"reduce"});
  await p.waitForFunction(()=>document.querySelector("#walkMotion").disabled);
  assert.equal(await p.locator("#walkMotion").inputValue(),"steady");
  await walk(false);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
