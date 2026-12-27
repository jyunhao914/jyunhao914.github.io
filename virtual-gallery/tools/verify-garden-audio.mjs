// Run with a public gallery base URL and chromium or webkit. The listener
// and controls use the real modules and MP3s, independent of GPU frame rate.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1100,height:700}});
  const errors=[],requests=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("request",r=>{if(r.url().includes("/sounds/"))requests.push(r.url().split("/").at(-1));});
  p.setDefaultTimeout(15000);
  await p.route("**/garden-sound-check*",r=>r.fulfill({contentType:"text/html",body:`
    <meta name="viewport" content="width=device-width,initial-scale=1">
    <style>button,label{display:block;min-width:80px;min-height:48px;padding:6px}input{width:36px;height:36px}</style>
    <button id="first">入園</button><label><input id="ambience" type="checkbox">環境音</label>
    <label><input type="range" id="ambientVolume" min="0" max="100"></label>
    <div id="visit"></div><div id="hallEntrance"></div><button id="showPanels"></button><button id="hidePanels"></button>
    <input id="quality"><input id="hand"><label><input id="rememberVisit"></label><button id="resumeVisit"></button>
    <div id="lobbyDirectory"></div><button id="closeMap"></button><div id="stage"></div>
    <script type="module">
      import {experience} from "./experience.js?v=call186";
      import * as audio from "./soundscape.js?v=call186";
      window.audio=audio;
      window.tracks=[];
      // Observe the gain and pan immediately downstream of each source.
      const connect=AudioNode.prototype.connect,next=new WeakMap();
      AudioNode.prototype.connect=function(to,...rest){
        next.set(this,to);
        return connect.call(this,to,...rest);
      };
      const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...args){
        const amp=next.get(this),pan=next.get(amp);
        if(pan instanceof StereoPannerNode){
          const track={src:this,amp,pan,live:true};
          tracks.push(track);
          this.addEventListener("ended",()=>{track.live=false;});
        }
        return start.apply(this,args);
      };
      experience(()=>null,()=>[],()=>{},()=>{},location.search.includes("preview"));
      const actors=[{x:14,y:1,z:26.5},{x:18,y:.3,z:-21.1},{x:9.8,y:1.8,z:26.3}];
      window.frame=(x,z,night=0,chosen=-1,yaw=0)=>{
        const eye={x,y:1.6,z:z+5.9};
        audio.footsteps(eye,"grounds",5.9,yaw);
        audio.wildlifeSound(eye,yaw,night,actors,chosen);
      };
      frame(11,21.6);
      window.ready=true;
    </script>`}));
  const click=q=>mobile?p.tap(q):p.click(q);
  const open=async(q="")=>{
    await p.goto(base+"garden-sound-check"+q);
    await p.waitForFunction(()=>window.ready);
  };
  await open();
  assert(await p.isChecked("#ambience"));
  assert.deepEqual(requests,[]);
  await click("#first");
  // Walk from beyond the reach of the fountain to the museum steps
  // and finally the bridge. This introduces one recording at each stop.
  async function sample(count){
    await p.waitForFunction(n=>tracks.length===n,count);
    await p.waitForTimeout(850);
    return p.evaluate(()=>tracks.map(t=>t.amp.gain.value));
  }
  const grove=await sample(1);
  await p.waitForFunction(()=>tracks[0].src.context.sinkId?.type!=="none");
  assert.equal(await p.evaluate(()=>tracks[0].src.context.sinkId??""),"","default audio output");
  await p.evaluate(()=>frame(0,1));
  const steps=await sample(2);
  await p.evaluate(()=>frame(18,-27,1));
  const bridge=await sample(3);
  assert(grove[0]>2*steps[0] && bridge[1]>3*steps[1] && bridge[2]>bridge[0]);
  await p.evaluate(()=>frame(9.7,20.6,0,0));
  await p.waitForFunction(()=>audio.wildlifeLevel(0)>.02);
  const gains=await p.evaluate(async()=>{
    const track=tracks.find(t=>!t.src.loop);
    audio.leaveRidge(); // A late exit must not fade this cat or the garden.
    const read=async()=>{
      await new Promise(r=>setTimeout(r,150));
      return [track.amp.gain.value,track.pan.pan.value];
    };
    const far=await read();
    frame(13,20.6,0,0,Math.PI);
    return [far,await read(),tracks.length];
  });
  assert(gains[0][1]>.4 && gains[1][1]<-.25 && gains[1][0]>gains[0][0]*1.6 && gains[2]===4);
  for(const i of [2,1]){
    await p.evaluate(i=>i===2?frame(9.7,20.6,0,i):frame(18,-27,0,i),i);
    await p.waitForFunction(i=>audio.wildlifeLevel(i)>.02,i);
  }
  await p.evaluate(()=>audio.footsteps({x:0,y:2,z:4},"lobby",5.9));
  await p.waitForTimeout(220);
  assert(await p.evaluate(()=>tracks.some(t=>t.live && t.src.loop)),"foyer retains the outdoor sound field");
  await p.evaluate(()=>audio.footsteps({x:0,y:1.6,z:1},"gallery"));
  await p.waitForFunction(()=>tracks.every(t=>!t.live));
  await p.evaluate(()=>audio.ridgeCall("giant"));
  await p.waitForFunction(()=>tracks.at(-1).live && tracks.at(-1).amp.gain.value>.6);
  const ridgeCount=await p.evaluate(()=>{
    audio.leaveRidge();
    return tracks.length;
  });
  // The call is 3.35 seconds long. Check that it decays rather than playing
  // out to the end, and that the source is then disconnected.
  await p.waitForFunction(()=>tracks.at(-1).live && tracks.at(-1).amp.gain.value<.15,null,{timeout:1500});
  await p.waitForFunction(()=>!tracks.at(-1).live,null,{timeout:1500});
  await p.evaluate(async()=>{
    // A cached recording still starts through a promise. Exit in the same
    // task to exercise cancellation before its completion callback runs.
    audio.ridgeCall("giant");
    audio.leaveRidge();
    await Promise.resolve();
  });
  assert.equal(await p.evaluate(()=>tracks.length),ridgeCount,"a pending call must not start after exiting");
  // Even a brief mute while a cached sound is pending must invalidate it.
  await p.evaluate(async()=>{
    audio.ridgeCall("giant");
    audio.ambientVolume(0);
    audio.ambientVolume(50);
    await new Promise(done=>setTimeout(done,60));
  });
  assert.equal(await p.evaluate(()=>tracks.length),ridgeCount,"muting cancels a pending call");
  assert.equal(requests.filter(name=>name==="ridge-giant.mp3").length,1);
  await p.fill("#ambientVolume","24");
  await p.evaluate(()=>frame(18,-27,1));
  await p.waitForFunction(()=>tracks.some(t=>t.live));
  await p.evaluate(()=>{
    Object.defineProperty(document,"hidden",{value:true,configurable:true});
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForFunction(()=>tracks[0].src.context.state==="suspended" && tracks.every(t=>!t.live));
  await p.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event("visibilitychange"));});
  await p.waitForFunction(()=>tracks.some(t=>t.live));
  // A phone call can interrupt an otherwise enabled audio context.
  const count=await p.evaluate(async()=>{
    await tracks[0].src.context.suspend();
    return tracks.length;
  });
  await click("#first");
  await p.waitForFunction(()=>tracks[0].src.context.state==="running");
  assert.equal(await p.evaluate(()=>tracks.length),count,"resume without duplicate loops");
  await click("#ambience");
  await p.waitForFunction(()=>tracks[0].src.context.state==="suspended");
  const before=requests.length;
  await open();await click("#first");
  assert(!await p.isChecked("#ambience"));
  assert.equal(await p.inputValue("#ambientVolume"),"24");
  assert.equal(requests.length,before);
  await click("#ambience");
  await p.waitForFunction(()=>tracks.length===1);
  // An embedded visitor page may allow silent context construction but
  // disallow changing the output. It must still play on the default device.
  if(await p.evaluate(()=>Boolean(AudioContext.prototype.setSinkId))){
    await open("?blocked");
    await p.evaluate(()=>{
      window.routes=[];
      AudioContext.prototype.setSinkId=async function(id){
        routes.push(id);
        throw new DOMException("Blocked by host","NotAllowedError");
      };
    });
    await click("#first");
    await p.waitForFunction(()=>tracks.some(t=>t.live && t.src.context.state==="running" &&
      t.src.context.sinkId?.type!=="none"));
    assert(await p.evaluate(()=>routes.every(id=>id==="") && routes.length<=1));
  }
  await open("?preview");await click("#first");
  assert.equal(await p.evaluate(()=>tracks.length),0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"distance, day/night, turn, calls, ridge exit, indoors, hidden, saved opt-out and preview",steps,grove,bridge,gains);
}finally{await browser.close();}
