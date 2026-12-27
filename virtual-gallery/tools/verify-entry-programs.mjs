// node tools/verify-entry-programs.mjs http://127.0.0.1:20284/virtual-gallery/ [webkit]
// Account for the real GL programs used by an opening, including mirrors.
// Hold the public catalogue past the first frame to exercise late exhibits.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
let release;
const delayed=new Promise(resolve=>release=resolve);
try{
  const p=await browser.newPage({...(mobile?devices["iPhone 13"]:{viewport:{width:1440,height:896},deviceScaleFactor:2}),timezoneId:"Asia/Taipei"});
  const errors=[];
  p.setDefaultTimeout(60000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/GL_INVALID|WebGL: INVALID|shader error|context lost/i.test(m.text()))errors.push(m.text().slice(0,250));});
  await p.clock.setFixedTime(new Date("2026-05-14T14:36:00+08:00"));
  await p.route("**/exhibitions.json*",async r=>{await delayed;await r.continue();});
  await p.route("**/media/music/**",r=>r.abort());
  await p.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const drawn=T.Scene.prototype.onAfterRender;
    const use=WebGL2RenderingContext.prototype.useProgram;
    const active=new WeakMap(),unused=new WeakMap();
    const drop=WebGL2RenderingContext.prototype.deleteProgram;
    WebGL2RenderingContext.prototype.deleteProgram=function(program){
      // An unpresented placeholder disposed during linking used to provoke
      // INVALID_VALUE in Chromium. Observe lifetime without polling the GPU.
      if(program&&!active.get(this)?.has(program))unused.set(this,(unused.get(this)||0)+1);
      return drop.apply(this,arguments);
    };
    WebGL2RenderingContext.prototype.useProgram=function(program){
      if(program){
        if(!active.has(this))active.set(this,new Set());
        active.get(this).add(program);
      }
      return use.apply(this,arguments);
    };
    const frames=window.openingFrames=[];
    T.Scene.prototype.onAfterRender=function(r,s,c){
      drawn.apply(this,arguments);
      const stage=r.domElement.parentElement;
      if(stage?.id!=="lobbyStage"||r.getRenderTarget()||!c.isPerspectiveCamera)return;
      const gl=r.getContext();
      if(!frames.length){
        window.info={parallel:r.extensions.has("KHR_parallel_shader_compile"),gl:gl.getError()};
        window.check=()=>({lost:gl.isContextLost(),error:gl.getError(),unused:unused.get(gl)||0});
      }
      frames.push({ms:Math.round(performance.now()),programs:r.info.programs.length,used:active.get(gl)?.size,
        art:!!s.children.find(o=>o.name==="lobby-exhibition"),x:c.position.x,y:c.position.y,z:c.position.z,
        yaw:c.rotation.y,air:stage.hasAttribute("data-overview"),zone:stage.parentElement.dataset.zone});
    };
  },base);
  await p.goto(base,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.openingFrames?.length&&!document.querySelector(".garden-opening"));
  const initial=await p.evaluate(()=>openingFrames[0]);
  assert(initial.air && !initial.art && initial.zone==="grounds");
  release();
  await p.keyboard.down("ArrowLeft");
  try{
    await p.waitForFunction(()=>openingFrames.at(-1).art && Math.abs(openingFrames.at(-1).yaw-openingFrames[0].yaw)>.5);
  }finally{await p.keyboard.up("ArrowLeft");}
  const tap=selector=>mobile?p.locator(selector).tap():p.locator(selector).click();
  await tap(".garden-go");
  await p.waitForFunction(()=>!openingFrames.at(-1).air && openingFrames.at(-1).y<2);
  await tap("#lobbyEnterDoor");
  await p.waitForFunction(()=>openingFrames.at(-1).zone==="lobby");
  const data=await p.evaluate(()=>{
    const times=openingFrames.slice(1).map((v,i)=>v.ms-openingFrames[i].ms).sort((a,b)=>a-b);
    return {initial:openingFrames[0],art:openingFrames.find(v=>v.art),landing:openingFrames.find(v=>!v.air),
      lobby:openingFrames.at(-1),p95:times[Math.floor(.95*times.length)],max:times.at(-1),...info,...check()};
  });
  console.log(engine,{initial:data.initial.programs,used:data.initial.used,landing:data.landing.programs,
    lobby:data.lobby.programs,p95:data.p95,max:data.max,unusedDeletions:data.unused});
  assert.deepEqual(errors,[]);
  assert.equal(data.gl,0);
  assert.equal(data.error,0);
  assert.equal(data.unused,0,"discarded a program before its first draw");
  assert(!data.lost && data.art.art && data.landing.zone==="grounds" && data.lobby.art);
  assert(data.initial.used>100);
  if(data.parallel)assert(data.initial.programs-data.initial.used<145,"too many unused programs before the first frame");
  console.log("PASS entry programs + delayed catalogue");
}finally{release();await browser.close();}
