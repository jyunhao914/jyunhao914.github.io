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
  await page.goto(base+"?entry=grounds&v=fauna163",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().active>0);
  const state=await page.evaluate(()=>window.inspectBake());
  console.log(engine,state);
  assert.ok(state.active>=40);
  assert.equal(state.missing,0);
  assert.equal(state.atlasWidth,2048);
  assert.equal(state.gl,0);
  // Inspect chart samples at the actual oak members. A grayscale export, a
  // mismatched vertex signature or an accidental UV flip must fail this test.
  const aperture=await page.evaluate(()=>{
    const roots=window.pavilion.s.getObjectByName("museum-grounds");
    let samples=0,sky=0,ground=0,contrast=0;
    for(const o of roots.children){
      // ImageBitmap has no src. Identify the actual veneer on both the
      // low resolution plate and the full resolution upload.
      if(o.material?.map?.name!=="mount/veneer/white_oak_veneer_Diffuse.webp"||!o.material.aoMap)continue;
      const {uv1,position}=o.geometry.attributes;
      const image=o.material.aoMap.image;
      const canvas=document.createElement("canvas");
      canvas.width=image.width;canvas.height=image.height;
      const ctx=canvas.getContext("2d");
      ctx.drawImage(image,0,0);
      const pixels=ctx.getImageData(0,0,image.width,image.height).data;
      for(let i=0;i<position.count;i++){
        if(position.getZ(i)<.25||position.getZ(i)>3.62||position.getY(i)>3.7||!uv1.getX(i))continue;
        const x=Math.floor(uv1.getX(i)*image.width),y=Math.floor(uv1.getY(i)*image.height);
        const j=(y*image.width+x)*4;
        if(pixels[j+1]<250)sky++;
        if(pixels[j+2]<250)ground++;
        if(Math.abs(pixels[j+2]-pixels[j+1])>20)contrast++;
        samples++;
      }
    }
    return {samples,sky,ground,contrast};
  });
  console.log(engine,"Oak entrance",aperture);
  assert.ok(aperture.samples>300&&aperture.sky>24&&aperture.ground>24&&aperture.contrast>30);
  for(const asset of ["flora-grass.webp","flora-bough.webp","flora-fronds.webp","fauna-surfaces.bin","fauna-down.webp","fauna-fur.webp"]){
    for(let n=0;n<60&&!resources.has(asset);n++)await page.waitForTimeout(100);
    assert.ok(resources.has(asset),asset);
  }
  await page.goto(base+"?v=fauna163#calligraphy",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().lime>0);
  assert.equal((await page.evaluate(()=>window.inspectBake())).gl,0);
  await page.route("**/materials/pavilion-uv.json*",r=>r.abort());
  await page.goto(base+"?entry=lobby&v=fauna163",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.inspectBake?.().neutral>0);
  const fallback=await page.evaluate(()=>window.inspectBake());
  assert.equal(fallback.active,0);assert.equal(fallback.missing,0);
  assert.equal(fallback.gl,0);assert.equal(fallback.atlasWidth,1);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS architecture, foliage, fauna, plaster and neutral fallback");
}finally{await browser.close();}
