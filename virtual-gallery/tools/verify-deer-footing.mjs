// node tools/verify-deer-footing.mjs http://127.0.0.1:19063/virtual-gallery/ [webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:766}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{if(msg.type()==="error"&&/WebGL|shader|INVALID/i.test(msg.text()))errors.push(msg.text().slice(0,300));});
  await page.route(base+"deer-foot-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"deer-foot-test");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenDeer}=await import(base+"garden-deer.js?v=estate174");
    // Share the exact turf module instance imported by the herd. The
    // pressure map belongs to its module-scoped WeakMap.
    const lawn=performance.getEntriesByType("resource").find(entry=>entry.name.startsWith(base+"living-lawn.js"));
    const {pressureField,turfPressure}=await import(lawn.name);
    const root=new T.Group(),eye=new T.Vector3(37,1,-7),textures=[];
    const ground=()=>0,mark=pressureField(T,root,textures);
    const step=gardenDeer(T,root,{ground,materials:[],textures});
    const herd=root.getObjectByName("garden-deer").children;
    const image=textures.find(t=>t.name==="turf-pressure").image;
    const sample=(x,z,channel=0)=>{
      const at=v=>(Math.floor(v*image.width/16)%image.width+image.width)%image.width;
      return image.data[2*(at(x)+at(z)*image.width)+channel];
    };
    const feet=herd.flatMap(animal=>{
      const p=animal.getObjectByName("sika-legs").geometry.attributes.position;
      let first=0;
      return [.340,.434,-.375,-.473].map((rest,i)=>{
        const toe=first+(i<2?17:18)*14;
        first=toe+162;
        return {animal,p,rest,toe,v:new T.Vector3(),last:new T.Vector3(),speed:0};
      });
    });
    let vertical=0,reach=0,change=0,contacts=0,tipMin=Infinity;
    // Track the actual animated toe, including roll about the fetlock.
    // The visitor approaches in a curve so each outside leg must reach.
    for(let n=0;n<1100;n++){
      const t=n/60;
      if(n>440)eye.set(38+2.8*Math.sin(.94*t),1.42,-14+2.7*Math.cos(.78*t));
      mark.frame(38,-14,t*1000,false,true);
      step(eye,t*1000,false);
      root.updateMatrixWorld(true);
      for(const f of feet){
        const {animal,p,v,last,rest,toe}=f;
        v.fromBufferAttribute(p,toe+50).applyMatrix4(animal.matrixWorld);
        reach=Math.max(reach,Math.abs(p.getX(toe+50)-rest),Math.abs(p.getZ(toe+50)));
        for(const offset of [0,81])for(let k=20;k<60;k++)
          tipMin=Math.min(tipMin,p.getY(toe+offset+k));
        if(n&&v.y>.002){
          const speed=v.distanceTo(last)*60;
          change=Math.max(change,Math.abs(speed-f.speed)*60);
          vertical=Math.max(vertical,Math.abs(v.y-last.y)*60);
          f.speed=speed;
        }else f.speed=0;
        if(v.y<.00001&&sample(v.x,v.z)>225)contacts++;
        last.copy(v);
      }
    }
    // Straddle the texture seam, then retreat. The transient darkening
    // vanishes immediately while the bent grass recovers gradually.
    mark.frame(0,0,19000,false,true);
    turfPressure(root)(0,0,0,.1,.09,1);
    const full=sample(-.001,.001),dark=sample(.001,-.001,1);
    mark.frame(0,0,19100,false,true);
    const bent=sample(-.001,.001),clear=sample(.001,-.001,1);
    mark.frame(0,0,20300,false,true);
    return {vertical,reach,change,contacts,tipMin,full,dark,bent,clear,rest:sample(-.001,.001)};
  },base);
  console.log(engine,stats);
  assert(stats.vertical<1.5&&stats.change<140&&stats.reach<.375);
  assert(stats.tipMin>=-.0001&&stats.contacts>6000);
  assert(stats.full===255&&stats.dark>215&&stats.clear===0);
  assert(stats.bent>90&&stats.bent<185&&stats.rest===0);
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    const {Scene}=await import(base+"vendor/three.module.js");
    const end=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      end.apply(this,arguments);
      if(!r.getRenderTarget()&&c.isPerspectiveCamera&&s.getObjectByName("sika-pasture"))window.test={r,s};
    };
  },base);
  await page.goto(base+"?v=fauna163&entry=grounds&view=deer",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.test&&!document.querySelector(".garden-opening"),null,{timeout:80000});
  const live=await page.evaluate(()=>{
    const {r,s}=window.test;
    const plots=s.getObjectByName("nearby-grasses");
    const maps=new Set();
    plots.traverse(o=>{
      if(!o.material)return;
      const map=r.properties.get(o.material).uniforms?.turfMarks?.value;
      if(map?.name==="turf-pressure")maps.add(o.material);
    });
    const hoof=s.getObjectByName("sika-legs");
    return {passes:maps.size,horn:r.properties.get(hoof.material).currentProgram!=null,gl:r.getContext().getError()};
  });
  console.log(engine,live);
  assert.equal(live.gl,0);
  assert(live.horn&&live.passes===2);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
