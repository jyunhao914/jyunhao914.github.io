// Use the normal visitor entry, its camera and the actual moving water.
// Render the same instant with sun, sky only and one later spray sample.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(m.type()==="error" || /gl_invalid|shader error|framebuffer incomplete|webgl: invalid/i.test(m.text()))
      errors.push(m.text().slice(0,400));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T06:59:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage" && c.isPerspectiveCamera)
        window.basin={r,s,c,T,frames:(window.basin?.frames||0)+1};
    };
  },base);
  await page.goto(base+"?v=water155&entry=grounds&view=fountain",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.basin?.frames>3&&!document.querySelector(".garden-opening"),null,{timeout:55000});
  await page.waitForFunction(()=>document.querySelector(".garden-focus")?.selectedOptions[0]?.text==="噴泉池畔");
  const stats=await page.evaluate(()=>{
    const {r,s,c,T}=window.basin;
    const root=s.getObjectByName("museum-grounds");
    const pool=root.getObjectByName("garden-reflecting-pool").material.uniforms;
    const jets=root.getObjectByName("garden-water-jets");
    const water=new T.Scene();
    const rig=new T.Group();
    rig.position.copy(root.position);
    water.add(rig);
    const shared=[];
    for(const name of ["garden-water-jets","garden-spray","garden-impact-rings","garden-cascade"]){
      const obj=root.getObjectByName(name),shader={vertexShader:"",uniforms:{}};
      obj.material.onBeforeCompile(shader);
      shared.push(!!pool.estateDepth && shader.uniforms.estateDepth===pool.estateDepth &&
        shader.uniforms.estateSun===pool.estateSun && obj.material.uniforms.parkWind===pool.parkWind);
      if(name!=="garden-cascade")rig.add(obj.clone());
    }
    const {position,streamUV}=jets.geometry.attributes;
    const streams=pool.jets.value.map(()=>new Set());
    let maxLift=0,miss=0;
    for(let i=0;i<position.count;i++){
      const k=Math.floor(streamUV.getZ(i)),jet=Math.floor(k/18);
      const nozzle=pool.jets.value[jet];
      streams[jet].add(k);
      if(streamUV.getX(i)===0){
        maxLift=Math.max(maxLift,Math.abs(streamUV.getW(i)));
        const lip=Math.hypot(position.getX(i)-nozzle.x,position.getZ(i)-nozzle.y);
        if(lip>.049||position.getY(i)>.047)miss++;
      }
    }
    const oldTarget=r.getRenderTarget(),power=pool.gardenSunPower.value,t=pool.parkWind.value.w;
    const size=160,rt=new T.WebGLRenderTarget(size,size);
    water.background=new T.Color(0);
    function take(light,time){
      pool.gardenSunPower.value=light;
      pool.parkWind.value.w=time;
      r.setRenderTarget(rt);
      r.clear();r.render(water,c);
      const pixels=new Uint8Array(size*size*4);
      r.readRenderTargetPixels(rt,0,0,size,size,pixels);
      return pixels;
    }
    try{
      const lit=take(1,t),sky=take(0,t),moved=take(1,t+.16);
      let visible=0,highlight=0,change=0;
      for(let i=1;i<lit.length;i+=4){
        if(lit[i]>5)visible++;
        if(lit[i]>sky[i]+3)highlight++;
        if(Math.abs(lit[i]-moved[i])>6)change++;
      }
      return {shared,streams:streams.map(set=>set.size),maxLift,miss,visible,highlight,change,
        reflected:pool.waterWeight.value,gl:r.getContext().getError()};
    }finally{
      r.setRenderTarget(oldTarget);rt.dispose();
      pool.gardenSunPower.value=power;pool.parkWind.value.w=t;
    }
  });
  console.log(engine,stats);
  assert.deepEqual(stats.streams,[18,18,18]);
  assert.equal(stats.maxLift+stats.miss,0);
  assert.ok(stats.shared.every(Boolean));
  assert.ok(stats.reflected>.95);
  assert.ok(stats.visible>90 && stats.highlight>15 && stats.change>30);
  assert.equal(stats.gl,0);
  assert.deepEqual(errors,[]);
  await page.getByRole("button",{name:"從這裡散步"}).click();
  await page.locator(".garden-focus").waitFor({state:"hidden"});
  console.log("PASS",engine);
}finally{await browser.close();}
