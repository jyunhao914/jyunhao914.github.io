// node tools/verify-glasshouse.mjs <gallery URL> [chromium|webkit] [source]
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium",mode]=process.argv.slice(2),phone=engine==="webkit";
const b=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await b.newPage(phone?devices["iPhone 13"]:{viewport:{width:1300,height:810}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|gl_invalid|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,150));});
  await page.route("**/media/music/**",r=>r.abort());
  await page.clock.setFixedTime(new Date("2026-05-14T14:00:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(c.name==="garden-sun")window.sunMap=s;
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage" && c.isPerspectiveCamera)
        window.estate={T,r,s};
    };
  },base);
  const url=new URL("?entry=grounds&view=glasshouse",base);
  if(mode==="source")url.searchParams.set("modules","source");
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.sunMap && window.estate && !document.querySelector(".garden-opening"));
  const results=await page.evaluate(()=>{
    const {s,r,T}=estate,park=s.getObjectByName("museum-grounds");
    const stems=park.getObjectByName("glasshouse-branches-and-blooms");
    const leaves=park.getObjectByName("glasshouse-palm-and-fern");
    const beds=park.children.find(m=>m.isLOD && m.name==="parterre" && m.position.x<0);
    const surfaces=[stems,leaves,...beds.levels.map(({object})=>object)];
    const map=mesh=>sunMap.children.find(m=>m.geometry===mesh.geometry);
    const cast=map(leaves);
    if(!cast || !map(stems) || !cast.material.alphaTest || cast.material.alphaTest!==leaves.material.alphaTest ||
        cast.material.map!==leaves.material.map)throw Error("Glasshouse shadow geometry differs from foliage");
    for(const m of surfaces){
      const g=m.geometry,{position:p,spill}=g.attributes;
      if(!spill.normalized || !spill.array.some(x=>x>12) || !spill.array.some(x=>x===0))
        throw Error("Missing lamp falloff in "+m.name);
      if(g.index.array.some(k=>k>=p.count) || Object.values(g.attributes).some(a=>a.count!==p.count||!a.array.every(Number.isFinite)))
        throw Error("Invalid geometry in "+m.name);
    }
    const bends=leaves.geometry.attributes.bend.array;
    if(!bends.includes(0)||!bends.some(x=>x>.08)||bends.some(x=>x>.16))throw Error("Detached leaf bases");
    // The root edge of each independent pinna must straddle the axis
    // of the most recent rachis station and follow its wind deflection.
    const {position,uv}=leaves.geometry.attributes;
    const midpoint=(i,v)=>v.fromBufferAttribute(position,i)
      .add(new T.Vector3().fromBufferAttribute(position,i+1)).multiplyScalar(.5);
    const station=new T.Vector3(),root=new T.Vector3();
    let pinnae=0,stations=0,maxGap=0,w=-1;
    for(let i=0;i<uv.count-1;i++){
      const u=uv.getX(i);
      if(Math.abs(u-.869)<1e-5 && Math.abs(uv.getX(i+1)-.881)<1e-5){
        midpoint(i,station);w=bends[i];
        if(w>0)stations++;
      }else if(Math.abs(u-.827)<1e-5 && Math.abs(uv.getY(i)-.24)<1e-5){
        if(w<=0 || bends[i]!==w || bends[i+1]!==w)throw Error("Palm attachment wind mismatch");
        maxGap=Math.max(maxGap,midpoint(i,root).distanceTo(station));pinnae++;
      }
    }
    if(pinnae!==2*stations||pinnae<1500||maxGap>.00001)throw Error("Detached pinnae "+[pinnae,stations,maxGap]);
    // Sample only the bed and stems from the aisle, with and without the
    // existing lanterns. No change of environment, viewpoint or exposure.
    const windowLight=park.getObjectByName("glasshouse-glazing").material.uniforms.gardenNight;
    const saved=windowLight.value,scene=new T.Scene(),camera=new T.PerspectiveCamera(50,1,.05,40);
    for(const m of surfaces.slice(0,3)){
      const proxy=new T.Mesh(m.geometry,m.material);
      proxy.position.copy(park.position);scene.add(proxy);
    }
    camera.position.set(-32.38,1.38,-37.75+park.position.z);camera.lookAt(-34.7,.5,-39.33+park.position.z);
    const dest=r.getRenderTarget(),rt=new T.WebGLRenderTarget(144,144);
    function sample(power){
      windowLight.value=power;
      const pixels=new Uint8Array(144*144*4);
      r.setRenderTarget(rt);r.render(scene,camera);r.readRenderTargetPixels(rt,0,0,144,144,pixels);
      return pixels;
    }
    let warm=0;
    try{
      const off=sample(0),lit=sample(1);
      for(let i=0;i<off.length;i+=4)if(lit[i]-off[i]>4 && lit[i]-off[i]>lit[i+2]-off[i+2])warm++;
    }finally{windowLight.value=saved;r.setRenderTarget(dest);rt.dispose();}
    return {warm,pinnae,maxGap,stems:stems.geometry.index.count/3,leaves:leaves.geometry.index.count/3,gl:r.getContext().getError()};
  });
  console.log(engine,results);
  assert.deepEqual(errors,[]);
  assert(results.warm>60 && results.stems>1000 && results.leaves>1000);
  assert.equal(results.gl,0);
}finally{await b.close();}
