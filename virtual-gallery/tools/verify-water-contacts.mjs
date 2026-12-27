// Inspect the visitor's real pond, terrain and spray. Run with the public
// gallery base URL followed by chromium or webkit, as in verify-cascade.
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
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage" && c.isPerspectiveCamera)
        window.basin={r,s,frames:(window.basin?.frames||0)+1};
    };
  },base);
  await page.goto(base+"?v=water155&entry=grounds&view=cypress",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.basin?.frames>3&&!document.querySelector(".garden-opening"),null,{timeout:55000});
  const stats=await page.evaluate(async base=>{
    const {s,r}=window.basin;
    const pool=s.getObjectByName("garden-reflecting-pool");
    const pond=s.getObjectByName("cypress-pond"),brook=s.getObjectByName("garden-rill");
    const planes=[pond,brook,pool].map(o=>o.material.uniforms);
    const active=planes.filter(u=>u.waterWeight.value>.001);
    const image=planes[0].waterImage.value;
    // Read the actual meshes rather than the layout list. A mirrored or
    // displaced shelter mask must not shadow open water or the timber deck.
    const {position:leaf,strand}=s.getObjectByName("cypress-water-garden").geometry.attributes;
    const {data:cover,width,height}=planes[0].leafCover.value.image;
    const span=pond.geometry.parameters;
    let pads=0;
    for(let i=0;i<leaf.count;i++){
      if(strand.getY(i)>-3.5)continue;
      const x=leaf.getX(i),z=leaf.getZ(i);
      if(x<34.218&&z<-.20&&z> -3.8)throw Error("pad under deck");
      if(strand.getX(i)!==0 || strand.getY(i)!==-5)continue;
      const u=Math.floor(width*(.5+(x-pond.position.x)/span.width));
      const v=Math.floor(height*(.5-(z-pond.position.z)/span.height));
      if(!(cover[v*width+u]>210))throw Error("missing leaf shelter");
      pads++;
    }
    if(pads<20 || cover[(height>>1)*width+(width>>1)]!==0)throw Error("misplaced leaf mask");
    if(!planes[0].estateDepth?.value || planes[0].estateDepth!==planes[1].estateDepth ||
      !planes[0].estateAO?.value || planes[0].estateAO!==planes[1].estateAO)
      throw Error("pond and brook must receive the same sun and sky maps");
    const {position:p,speed,size,parentFlight}=s.getObjectByName("garden-spray").geometry.attributes;
    const {impact,arc}=s.getObjectByName("garden-impact-rings").geometry.attributes;
    let secondaries=0,maxGap=0,landings=0,streamRings=0;
    const flights=new Map();
    for(let i=0;i<p.count;i++){
      if(parentFlight.getY(i)===0)flights.set(size.getX(i)+"/"+speed.getW(i),i);
    }
    function separation(phase,t,x,y,z){
      const j=flights.get(phase+"/"+t);
      if(j===undefined)throw Error("missing parent trajectory");
      return Math.hypot(x-p.getX(j)-t*speed.getX(j),y-p.getY(j)-t*speed.getY(j)+4.905*t*t,
        z-p.getZ(j)-t*speed.getZ(j));
    }
    for(let i=0;i<p.count;i++){
      const t=parentFlight.getY(i);
      if(t===0)continue;
      secondaries++;
      maxGap=Math.max(maxGap,separation(parentFlight.getX(i),t,p.getX(i),p.getY(i),p.getZ(i)));
    }
    for(let i=0;i<arc.count;i++){
      // The thin ring floats two millimetres clear to avoid z-fighting.
      maxGap=Math.max(maxGap,separation(arc.getX(i),arc.getY(i),impact.getX(i),impact.getY(i)-.002,impact.getZ(i)));
      if(impact.getY(i)<0)streamRings++;
      landings++;
    }
    // Ray depth on the actual terrain grid at texel centres. Check both
    // triangle orientations and the irregular boundary of each water body.
    const {ground}=await import(new URL("perimeter-garden.js?v=sky161",base));
    const banks=[];
    for(const [surface,map,step] of [[pond,planes[0].bedMap.value,1],[brook,planes[1].channel.value,.25]]){
      const {width:w,height:d}=surface.geometry.parameters,{x,y,z}=surface.position;
      const {width,height,data}=map.image;
      let checked=0,maxError=0;
      for(let j=3;j<height;j+=7)for(let i=2;i<width;i+=5){
        const X=x+w*((i+.5)/width-.5),Z=z+d*(.5-(j+.5)/height);
        const a=Math.floor(X/step)*step,b=Math.floor(Z/step)*step,u=(X-a)/step,v=(Z-b)/step;
        const h=u+v<1?ground(a,b)*(1-u-v)+ground(a+step,b)*u+ground(a,b+step)*v:
          ground(a+step,b+step)*(u+v-1)+ground(a+step,b)*(1-v)+ground(a,b+step)*(1-u);
        if(y-h<.005||y-h>.62)continue;
        maxError=Math.max(maxError,Math.abs(y-h-(data[j*width+i]-40)*.003));
        checked++;
      }
      banks.push({checked,maxError,bytes:data.byteLength});
    }
    return {pads,active:active.length,pond:image?.name,size:image?.image.width,secondaries,maxGap,
      landings,streamRings,banks,gl:r.getContext().getError()};
  },base);
  assert.equal(stats.active,1);
  assert.equal(stats.pond,"garden-shore-view");
  assert.ok(stats.size<=(mobile?256:448));
  assert.ok(stats.secondaries>1000 && stats.streamRings>0 && stats.landings>stats.streamRings);
  assert.ok(stats.maxGap<1e-5);
  assert.ok(stats.banks.every(b=>b.checked>100 && b.maxError<.0023));
  assert.equal(stats.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,JSON.stringify(stats));
}finally{await browser.close();}
