// Run with the public base URL and chromium or webkit. SHOTS is an optional file prefix.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...mobile?devices["iPhone 13"]:{viewport:{width:1300,height:800}},timezoneId:"Asia/Taipei"});
  const errors=[];
  page.setDefaultTimeout(30000);
  page.on("pageerror",e=>{errors.push(e.message);console.error(e.stack);});
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match/i.test(m.text())){
      errors.push(m.text().slice(0,400));console.error(errors.at(-1));
    }
  });
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(c.name==="garden-sky-occlusion")window.bakes=(window.bakes||0)+1;
      if(c.name==="garden-sun"){
        window.windPasses=(window.windPasses||0)+1;
        window.gardenSize=r.getRenderTarget().width;
        window.coverage=c.right-c.left;
      }
      if(c.name==="atrium-sun"){
        window.sunMatrix=c.matrixWorld.elements.slice();
        window.casters=s.children.length;
        window.passes=(window.passes||0)+1;
      }
      if(r.getRenderTarget())return;
      const matchedDepth=u=>{
        const d=u?.floorMirrorDepth?.value, image=u?.floorMirror?.value?.image;
        return !!d?.isDepthTexture && image?.width>1 && d.image.width===image.width &&
          d.image.height===image.height && u.floorFocalPixels.value>1;
      };
      if(r.domElement.parentElement?.id==="stage"&&!window.galleryLight){
        s.traverse(mesh=>{
          if(!mesh.isMesh || !mesh.material)return;
          const u=r.properties.get(mesh.material).uniforms;
          if(!u?.ambientVisibility || !matchedDepth(u))return;
          const {data,width,height}=u.ambientVisibility.value.image;
          let reflected=0,occluded=0;
          for(let i=0;i<data.length;i+=4){
            if(data[i]>0)reflected++;
            if(data[i+3]<255)occluded++;
          }
          window.galleryLight={reflected,occluded,rgba:data.length===4*width*height,gl:r.getContext().getError()};
        });
      }
      if(r.domElement.parentElement?.id!=="lobbyStage")return;
      const mat=s.getObjectByName("lobby-reflective-black-stone")?.material;
      if(!mat)return;
      const u=r.properties.get(mat).uniforms;
      if(u?.fieldActive)window.light={
        reflected:matchedDepth(u),enabled:u.fieldActive.value,sun:u.solarWeight.value,depth:u.solarMap.value?.image?.width,
        casters:window.casters,passes:window.passes,matrix:window.sunMatrix,
        gl:r.getContext().getError()
      };
    };
  },base);
  async function at(hour,second=0){
    await page.clock.setFixedTime(new Date(Date.UTC(2026,5,6,hour-8,20,second)));
    await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));
  }
  const capture=async tag=>{
    await page.waitForTimeout(690);
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+engine+"-"+tag+".jpg",scale:"css",quality:94});
    const light=await page.evaluate(()=>window.light);
    const {matrix,...result}=light;
    console.log(tag,result);
    assert.ok(result.reflected);assert.equal(result.gl,0);assert.equal(result.enabled,1);
    return light;
  };
  await at(12);
  await page.goto(base+"?entry=lobby&v=field141",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.light?.enabled && window.sunMatrix && !document.querySelector(".garden-opening"));
  const noon=await capture("noon");
  assert(noon.sun>.5 && noon.casters>5 && noon.depth===(mobile?768:1536));
  await at(12,15);
  await page.waitForFunction(p=>window.passes>p,noon.passes);
  assert.notDeepEqual(noon.matrix,await page.evaluate(()=>window.sunMatrix));
  await at(16);
  await page.waitForFunction(p=>window.passes>p+1,noon.passes);
  const late=await capture("late");
  assert(Math.abs(late.matrix[12]-noon.matrix[12])>4);
  await at(21);
  await page.waitForFunction(()=>window.light.sun===0);
  await capture("night");
  // Start after dusk without a previously allocated solar depth map.
  await page.waitForSelector("#hallList a",{state:"attached"});
  await page.reload({waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.light?.enabled && window.light.sun===0);
  assert.equal(await page.evaluate(()=>window.light.gl),0);
  assert.equal(await page.evaluate(()=>window.passes||0),0);
  await page.waitForSelector("#hallList a",{state:"attached"});
  // The next page starts in the morning. A visibility event on the outgoing
  // document would trigger a catalogue check immediately before unload.
  await page.clock.setFixedTime(new Date(Date.UTC(2026,5,6,2,20)));
  await page.goto(base+"?entry=grounds&v=field141",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.windPasses>3 && !document.querySelector(".garden-opening"));
  if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+engine+"-park.jpg",quality:94,scale:"css"});
  const garden=await page.evaluate(()=>[window.bakes,window.gardenSize,
    document.querySelector("#lobbyStage canvas").getContext("webgl2").getError()]);
  assert.deepEqual(garden,[1,mobile?1024:1792,0]);
  assert.equal(await page.evaluate(()=>window.coverage),34);
  console.log(engine,"garden",garden);
  for(const id of ["permanent","ink-hall","calligraphy"]){
    await page.goto(base+"?v=grain139&lightCheck="+id+"#"+id,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.galleryLight?.rgba);
    const state=await page.evaluate(()=>window.galleryLight);
    console.log(engine,id,state);
    assert.equal(state.gl,0);
    assert.ok(state.reflected>0 && state.occluded>0);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS");
}finally{await browser.close();}
