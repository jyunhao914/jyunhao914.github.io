// Run with Playwright against an HTTP server. All designs are ephemeral.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:"chrome"});
try{
  const page=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1040,height:680}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error" && /shader|webgl|gl_invalid/i.test(m.text()))errors.push(m.text().slice(0,320));});
  const url=new URL("space-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:'<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}main,canvas{display:block;width:100vw;height:100vh}</style><main></main>'}));
  await page.goto(url);
  const results=await page.evaluate(async()=>{
    const {scheme,presets,objects,circulation,spaceWarnings}=await import("./space-model.js?v=museum98");
    const {roomSize}=await import("./room-size.js?v=touch100");
    const {gallery}=await import("./gallery.js?v=threshold130");
    const test=(v,name)=>{if(!v)throw Error(name);};
    const entry={x:0,z:4,yaw:0},goal={x:0,z:-3};
    const a={...(await (await fetch("./exhibitions.json")).json())[0].works[0],
      x:0,y:1.6,wall:0,room:"空間測試",width:1,height:1.4,src:"./media/ink/wind-bamboo.webp"};
    const size={width:5,depth:7,height:4};
    const obstacle={x:0,z:0,kind:"隔牆",w:3,d:.16,h:2.55,angle:15};
    const space={...scheme("現代白盒子展廳"),entry,width:10,depth:14,height:4,items:[obstacle]};
    test(roomSize([{...a,space,x:12}]).width>12,"wall must grow");
    test(spaceWarnings(size,space,[a]).length===0,"valid room rejected");
    test(spaceWarnings(size,space,[{...a,guide:{view:entry}}]).length,"obstructed view");
    test(spaceWarnings(size,space,[{...a,guide:{view:goal}}]).length===0,"clear view rejected");
    test(spaceWarnings(size,space,[{...a,guide:{view:{x:0,z:0}}}]).length,"station inside wall");
    test(!circulation(size,[{...obstacle,angle:0,w:10}]).route(entry,goal),"disconnected halves");
    let paths=0;
    for(const [kind,[w,d,h]] of Object.entries(objects))for(const angle of [0,15,45,90,-35]){
      const nav=circulation(size,[{kind,w,d,h,x:0,z:0,angle}]);
      const path=nav.route(entry,goal);
      test(path,kind+angle+" disconnected");
      let prev=entry;
      for(const next of path){
        for(let j=0;j<=100;j++){
          const t=j/100;
          test(nav.inside(next.x*t+prev.x*(1-t),next.z*t+prev.z*(1-t)),kind+" hit at "+angle);
        }
        prev=next;
      }
      paths++;
    }
    const host=document.querySelector("main"),sleep=ms=>new Promise(ok=>setTimeout(ok,ms));
    // Opening, toggling captions and closing a roll must not cause an
    // undelivered ResizeObserver notification, even when the image is cached.
    const {openReader}=await import("./reading-room.js?v=museum99");
    const css=document.createElement("link");css.rel="stylesheet";css.href="./museum.css?v=museum98";
    await new Promise((resolve,reject)=>{css.onload=resolve;css.onerror=reject;document.head.append(css);});
    const roll={...a,width:12,height:1,mount:"手卷",src:"./media/handscroll/overview.webp"};
    const lifetime=new AbortController();
    for(let n=0;n<2;n++){
      const reader=openReader(host,[roll],roll,lifetime.signal);
      await reader.querySelector("img").decode();
      await sleep(170);
      const play=reader.querySelector(".roll-tools button");
      test(play.offsetWidth && !play.disabled,"missing scroll controls");
      play.click();reader.querySelector("[data-tool=text]").click();
      await sleep(180);
      test(play.textContent==="暫停","interrupted scroll");
      reader.close();await sleep(75);
    }
    lifetime.abort();
    const fixture=part=>gallery(host,[{...a,space:part}],()=>{});
    for(const name of Object.keys(presets)){
      const c=fixture({...space,...scheme(name)});
      await c.ready;await sleep(80);c.dispose();
    }
    const ctrl=fixture(space);
    await ctrl.ready;
    const origin=ctrl.pose(),nav=circulation(size,[obstacle]);
    test(Math.abs(origin.z-4)<.001,"entry");
    test(!ctrl.walkTo({x:0,z:0}),"click inside partition");
    // Hold the next render callback through a simulated texture stall.
    // Leave the page and the sampling loop responsive during the delay.
    const requestFrame=window.requestAnimationFrame;
    const held=[];
    window.requestAnimationFrame=cb=>held.push(cb);
    await new Promise(resolve=>requestFrame.call(window,resolve));
    window.requestAnimationFrame=requestFrame;
    test(ctrl.walkTo(goal),"walk");
    setTimeout(()=>held.forEach(cb=>requestAnimationFrame(cb)),1050);
    let max=0;
    function sample(){
      const eye=ctrl.pose();
      test(!nav.blocked(eye.x,eye.z),"crossed partition");
      max=Math.max(max,Math.abs(eye.x));
    }
    const start=performance.now();
    while(ctrl.pose().z>goal.z+.01 && performance.now()-start<8500){
      await new Promise(requestAnimationFrame);sample();
    }
    test(max>1.4 && Math.abs(ctrl.pose().z-goal.z)<.02,"detour");
    test(ctrl.back() && Math.abs(ctrl.pose().z-origin.z)<.001,"return");
    const canvas=host.querySelector("canvas");
    for(let i=0;i<14;i++){
      canvas.dispatchEvent(new WheelEvent("wheel",{deltaY:-350,clientX:innerWidth/2,clientY:innerHeight/2,cancelable:true}));
      await sleep(100);sample();
    }
    await sleep(400);sample();
    const zoom=ctrl.pose().z;
    test(zoom>.3 && zoom<2,"zoom passed through wall or stalled "+zoom);
    test(ctrl.back() && Math.abs(ctrl.pose().z-origin.z)<.001,"zoom return");
    ctrl.startTour();
    const until=performance.now()+5600;
    while(performance.now()<until){await new Promise(requestAnimationFrame);sample();}
    test(ctrl.touring && ctrl.pose().z<0,"tour detour");
    ctrl.dispose();
    const blocked=fixture({...space,items:[{...obstacle,w:10,angle:0}]});
    await blocked.ready;blocked.startTour();
    test(!blocked.touring && blocked.pose().z>0,"disconnected tour");
    blocked.dispose();
    return {paths,styles:Object.keys(presets).length,zoom,max};
  });
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS",results);
}finally{await browser.close();}
