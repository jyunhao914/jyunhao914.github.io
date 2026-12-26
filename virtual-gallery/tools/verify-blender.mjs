// Run on a local or published visitor base URL, chromium or webkit.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1260,height:772}});
  const errors=[],resources=new Set();
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|webgl: invalid|GL_INVALID|failed to compile/i.test(e.text()))errors.push(e.text().slice(0,390));});
  page.on("response",r=>{if(r.ok())resources.add(new URL(r.url()).pathname.split("/").pop());});
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&["lobbyStage","stage"].includes(r.domElement.parentElement?.id)&&c.isPerspectiveCamera)
        window.pavilion={s,r};
    };
    window.inspectBake=()=>{
      let active=0,neutral=0,missing=0,lime=0,atlasWidth=0;
      if(!window.pavilion)return {};
      const {s,r}=window.pavilion;
      s.traverse(o=>{
        const mat=o.material;
        if(mat?.normalMap?.image?.src?.includes("pavilion-lime.webp"))lime++;
        if(mat?.aoMap?.name!=="Pavilion diffuse occlusion")return;
        const coords=o.geometry.attributes.uv1;
        atlasWidth=mat.aoMap.image?.width;
        if(!coords?.normalized||coords.count!==o.geometry.attributes.position.count)missing++;
        else if(coords.array.some(x=>x!==0))active++;
        else neutral++;
      });
      return {active,neutral,missing,lime,atlasWidth,gl:r.getContext().getError()};
    };
  },base);
  await page.goto(base+"?entry=grounds&v=hills140",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().active>0);
  const state=await page.evaluate(()=>window.inspectBake());
  console.log(engine,state);
  assert.ok(state.active>=40);
  assert.equal(state.missing,0);
  assert.equal(state.atlasWidth,2048);
  assert.equal(state.gl,0);
  for(const asset of ["flora-grass.webp","flora-canopy.webp","flora-fronds.webp","fauna-surfaces.bin","fauna-down.webp","fauna-fur.webp"]){
    for(let n=0;n<60&&!resources.has(asset);n++)await page.waitForTimeout(100);
    assert.ok(resources.has(asset),asset);
  }
  await page.goto(base+"?v=hills140#calligraphy",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().lime>0);
  assert.equal((await page.evaluate(()=>window.inspectBake())).gl,0);
  await page.route("**/materials/pavilion-uv.json*",r=>r.abort());
  await page.goto(base+"?entry=lobby&v=hills140",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().neutral>0);
  const fallback=await page.evaluate(()=>window.inspectBake());
  assert.equal(fallback.active,0);assert.equal(fallback.missing,0);
  assert.equal(fallback.gl,0);assert.equal(fallback.atlasWidth,1);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS architecture, foliage, fauna, plaster and neutral fallback");
}finally{await browser.close();}
