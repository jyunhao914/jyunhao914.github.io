// Walk from the garden into the lobby and back with both sound systems active.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({
    ...(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:740}}),
    timezoneId:"Asia/Taipei"
  });
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.setDefaultTimeout(24000);
  await page.clock.setFixedTime(new Date("2026-07-12T10:20:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.volume","40");
    window.transport=[];
    document.addEventListener("DOMContentLoaded",()=>{
      const music=document.getElementById("music");
      for(const event of ["play","pause"])music.addEventListener(event,()=>{
        transport.push({event,volume:music.volume,z:window.pose?.z});
      });
    });
    // Trace the actual outdoor loops to the output. Avoid confusing the
    // entrance filter with the existing low-pass on the footstep reverb.
    const downstream=new WeakMap(),loops=[];
    const connect=AudioNode.prototype.connect,start=AudioBufferSourceNode.prototype.start;
    AudioNode.prototype.connect=function(node,...args){
      downstream.set(this,node);
      return connect.call(this,node,...args);
    };
    AudioBufferSourceNode.prototype.start=function(...args){
      if(this.loop){
        const path=[];
        for(let node=downstream.get(this);node&&!path.includes(node);node=downstream.get(node))path.push(node);
        const track={path,live:true};
        loops.push(track);
        this.addEventListener("ended",()=>{track.live=false;});
      }
      return start.apply(this,args);
    };
    const frequencies=new Float32Array([200,6000]),mag=new Float32Array(2),phase=new Float32Array(2);
    window.samples=[];
    window.read=()=>{
      let gain=0,high=0,live=0;
      for(const loop of loops){
        if(!loop.live)continue;
        live++;
        let level=1,transmission=1;
        for(const node of loop.path){
          if(node instanceof GainNode)level*=node.gain.value;
          if(node instanceof BiquadFilterNode && node.type==="lowpass"){
            node.getFrequencyResponse(frequencies,mag,phase);
            transmission*=mag[1]/mag[0];
          }
        }
        gain+=level;high+=level*transmission;
      }
      const music=document.getElementById("music");
      return {z:window.pose?.z,live,started:loops.length,gain,treble:gain?high/gain:0,
        music:music.paused?0:music.volume,paused:music.paused,position:music.currentTime};
    };
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(renderer,s,camera){
      after.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage" || !camera.isPerspectiveCamera)return;
      window.pose=camera.position;
      if(loops.length)window.samples.push(read());
    };
  },base);
  const click=id=>mobile?page.tap(id):page.click(id);
  const settle=async()=>{
    await page.waitForTimeout(1400);
    return page.evaluate(()=>read());
  };
  await page.goto(base+"?entry=grounds&threshold",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.pose && !document.querySelector(".garden-opening"));
  await click("#lobbyDirectory");
  await click("#lobbyDirectoryClose");
  await page.waitForFunction(()=>read().gain>0);
  await click("#lobbyEnterDoor");
  await page.waitForFunction(()=>pose.z<5.7 && !document.querySelector(".portal-walking"));
  const reception=await settle();
  assert(!reception.paused && reception.position>0,"indoor track is playing during the crossing");
  if(mobile){
    // The phone starts farther in and faces the directory pier.
    for(let i=0;i<40 && await page.evaluate(()=>pose.z> -2.7);i++)await click("#stepForward");
    assert(await page.evaluate(()=>pose.z<= -2.7),"touch controls reach the rear lobby");
  }else{
    await page.keyboard.down("w");
    try{await page.waitForFunction(()=>pose.z< -3.3);}
    finally{await page.keyboard.up("w");}
  }
  const deep=await settle();
  await click("#lobbyGrounds");
  await page.waitForFunction(()=>pose.z>10 && !document.querySelector(".portal-walking"));
  const outside=await settle();
  const trace=await page.evaluate(()=>samples);
  const entering=trace.find(s=>s.z<5.9),leaving=trace.findLast(s=>s.z<5.9);
  console.log(engine,{entering,reception,deep,leaving,outside});
  assert(entering && leaving && entering!==leaving);
  assert(trace.every(s=>s.live>0),"a garden loop should remain live across the lobby");
  assert(outside.started===entering.started,"the door must not restart the outdoor loops");
  assert(trace.some(s=>s.z<5.9 && s.z>3.6 && s.gain>entering.gain*.45 && s.gain<entering.gain*.85),
    "the change should span the walk beyond the sill");
  assert(entering.gain>reception.gain && reception.gain>deep.gain && deep.gain>0,"gradual attenuation inside");
  assert(entering.treble>deep.treble*3 && deep.treble<.3,"walls muffle 6 kHz relative to 200 Hz");
  assert(leaving.gain>deep.gain && outside.gain>deep.gain*3 && outside.treble>.75,"ambience returns on exit");
  const departure=trace.slice(trace.findIndex(row=>row.z<0));
  const near=departure.find(row=>row.z>6);
  const far=departure.find(row=>row.z>8.4);
  assert(near && far && !near.paused && near.music>far.music && far.music>0,"music fades across the open door");
  assert(outside.paused && outside.position>deep.position,"only suspend after leaving the speaker range");
  const events=await page.evaluate(()=>transport);
  assert.deepEqual(events.map(e=>e.event),["play","pause"]);
  assert(events[0].volume<.04 && events[1].volume===0,"no full-volume attack or audible cutoff");
  assert.equal(await page.inputValue("#vol"),"40");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"garden, threshold, rear lobby and return, low-pass and continuous outdoor loops");
}finally{await browser.close();}
