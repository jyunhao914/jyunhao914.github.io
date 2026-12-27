// Pass the public gallery URL and chromium or webkit. Check the built site,
// including a tap to walk into the same space used by the optical test.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1230,height:748}});
  const errors=[];
  page.setDefaultTimeout(70000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|gl_invalid|webgl: invalid/i.test(e.text()))errors.push(e.text().slice(0,240));});
  await page.clock.setFixedTime(new Date("2026-05-22T15:49:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const prev=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      prev.apply(this,arguments);
      if(c.name==="garden-sun")window.shadows=s;
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.wing={T,r,s,c};
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=grounds&view=glasshouse",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.wing&&window.shadows&&!document.querySelector(".garden-opening"));
  const audit=await page.evaluate(()=>{
    const {T,r,s}=wing;
    const root=s.getObjectByName("museum-grounds");
    const sheets=root.getObjectByName("glasshouse-glazing"),bars=root.getObjectByName("glasshouse-ridge");
    const zinc=root.getObjectByName("sports-zinc-roof");
    const cast=o=>shadows.children.some(c=>c.geometry===o.geometry);
    function hits(o,x,y,z,dx,dy,dz,far=25){
      const point=root.localToWorld(new T.Vector3(x,y,z));
      const ray=new T.Raycaster(point,new T.Vector3(dx,dy,dz),0,far);
      return ray.intersectObject(o,false);
    }
    const p=sheets.geometry.attributes.position,n=sheets.geometry.attributes.normal;
    let plates=0,roofError=0;
    for(let i=0;i<p.count;i+=4)if(n.getY(i)>.5){
      plates++;
      for(let k=i;k<i+4;k++)roofError=Math.max(roofError,Math.abs(p.getY(k)+.375*Math.abs(p.getZ(k)+36)-7.6));
    }
    const elevation=x=>hits(zinc,x,11,-4.22,0,-1,0)[0].point.y;
    const roof=[-50,-43,-40,-35,-29].map(elevation);
    const portal=hits(sheets,-22,1.6,-36,-1,0,0,8).length;
    const wall=hits(sheets,-22,1.6,-39,-1,0,0,8).length;
    // Read the actual clear pane over black from two directions. Changing
    // rain should also change its reflection without altering geometry.
    const scene=new T.Scene(),mesh=new T.Mesh(sheets.geometry,sheets.material);
    scene.add(mesh);
    const eye=new T.PerspectiveCamera(43,1,.05,80),rt=new T.WebGLRenderTarget(112,112);
    const target=r.getRenderTarget(),weather=mesh.material.uniforms.gardenWeather.value;
    const saved=weather.y;
    function pixels(x,rain){
      weather.y=rain;
      eye.position.set(x,17,-21);
      eye.lookAt(-36.5,5.3,-36);
      r.setRenderTarget(rt);r.render(scene,eye);
      const out=new Uint8Array(112*112*4);
      r.readRenderTargetPixels(rt,0,0,112,112,out);return out;
    }
    const difference=(a,b)=>a.reduce((sum,v,i)=>sum+(i%4===3?0:Math.abs(v-b[i])),0)/(112*112*3);
    let view,rain;
    try{
      const dry=pixels(-26,0);
      view=difference(dry,pixels(-44,0));
      rain=difference(dry,pixels(-26,.86));
    }finally{
      weather.y=saved;
      r.setRenderTarget(target);rt.dispose();
    }
    return {view,rain,roof,portal,wall,plates,roofError,casters:[cast(zinc),cast(bars),cast(sheets)],
      gl:r.getContext().getError()};
  });
  console.log(engine,audit);
  assert.deepEqual(audit.casters,[true,true,false]);
  assert.equal(audit.plates,80);
  assert.ok(audit.roofError<.0001&&audit.portal===0&&audit.wall===1);
  const [a,b,c,d,e]=audit.roof;
  assert.ok(a<b&&b<c&&c>d&&d>e);
  assert.ok(audit.view>1&&audit.rain>.2);
  assert.equal(audit.gl,0);
  const go=page.locator(".garden-go");
  if(phone)await go.tap();else await go.click();
  await page.waitForSelector("#lobbyStage:not([data-tour])");
  await page.keyboard.down("w");
  await page.waitForFunction(()=>wing.c.position.x< -27,null,{timeout:12000});
  await page.keyboard.up("w");
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
