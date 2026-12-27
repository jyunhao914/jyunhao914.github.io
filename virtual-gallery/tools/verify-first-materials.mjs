// The park may be interactive before even the 95 KB preview atlas arrives.
// Exercise an arbitrary arrival order instead of waiting for network idle.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit",browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
let releaseAtlas,releaseFull;
const atlas=new Promise(r=>releaseAtlas=r),full=new Promise(r=>releaseFull=r);
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:760}});
  page.setDefaultTimeout(55000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/webgl: invalid|gl_invalid|shader error/i.test(m.text()))errors.push(m.text().slice(0,120));});
  await page.route("**/media/music/**",r=>r.abort());
  const dropped=new Set();
  await page.route(/\/materials\/.*\.webp/,async r=>{
    const file=new URL(r.request().url()).pathname;
    if(file.endsWith("arrival-mips.webp"))await atlas;
    else if(!file.includes("/arrival-")&&!file.endsWith("garden-grass.webp"))await full;
    // Drop the first fetch and first HTML image. A new request for each must
    // restore the full scans without recreating the park or losing its previews.
    if(/\/(garden-canopy|sky-cloud-atlas)\.webp$/.test(file) && !dropped.has(file)){
      dropped.add(file);
      return r.abort("connectionreset");
    }
    await r.continue();
  });
  await page.addInitScript(async url=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",url));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      draw.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage" || window.maps)return;
      const ridge=this.getObjectByName("mountain-west-ridge");
      if(!ridge)return;
      const maps=window.maps={};
      this.traverse(o=>{
        const t=o.material?.map;
        if(t?.name)maps[t.name]=t;
      });
      maps.stone=ridge.material.map;
      const glass=this.getObjectByName("museum-reflective-glazing").material.uniforms;
      maps.panorama=glass.environs.value;
      maps.clouds=glass.msAtlas;
    };
  },base);
  await page.goto(new URL("?entry=grounds",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.maps && document.getElementById("lobbyMessage").hidden);
  const snapshot=()=>page.evaluate(()=>[maps.stone,maps.panorama,maps["garden-grass.webp"]].map(t=>t?.image?.width));
  await page.waitForFunction(()=>maps["garden-grass.webp"]?.image?.width>64);
  const first=await snapshot();
  assert.deepEqual(first.slice(0,2),[4,32]);
  releaseAtlas();
  await page.waitForFunction(()=>maps.panorama.image.width===512);
  assert.deepEqual(await snapshot(),[64,512,first[2]]);
  releaseFull();
  await page.waitForFunction(()=>maps.stone.image.width>64 && maps.panorama.image.width>512 && maps.clouds.value.image?.width===2048);
  assert.equal(dropped.size,2);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS first materials, late preview and recovery after two interrupted transfers",first,await snapshot());
}finally{releaseAtlas();releaseFull();await browser.close()}
