// node tools/verify-gallery-aperture.mjs <gallery URL> [chromium|webkit]
// A tracking rail can intercept the sun patch but cannot project a dark
// stripe across a sealed room lit solely by the lamps and diffuse return.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
// A fragment-only change can leave the outgoing floor alive for the
// duration of a gallery transition. Probe each in its own document.
async function verify(room){
  const page=await browser.newPage({...mobile?devices["iPhone 13"]:{},timezoneId:"Asia/Taipei"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,500));
  });
  await page.clock.setFixedTime(new Date("2026-05-14T14:36:00+08:00"));
  await page.addInitScript(async url=>{
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",url)),draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.getRenderTarget()||!c.isPerspectiveCamera||r.domElement.parentElement?.id!=="stage")return;
      if(window.studyFloor)return;
      s.traverse(m=>{
        if(!m.material?.isMeshStandardMaterial || m.position.y>=0)return;
        const u=r.properties.get(m.material).uniforms;
        if(u?.ambientVisibility && u.floorProjection && u.sunLevel)
          window.studyFloor={T,r,s,c,slab:m,u};
      });
    };
  },base);
  try{
    const url=new URL(base);url.hash=room;
    await page.goto(url.href,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.studyFloor&&roomWait.hidden,null,{timeout:30000});
    const check=await page.evaluate(()=>{
      const {T,r,s,c,slab,u}=studyFloor;
      const target=new T.WebGLRenderTarget(320,240,{colorSpace:T.SRGBColorSpace});
      const old=r.getRenderTarget(),sun=u.sunLevel.value;
      const cam=c.clone();
      cam.position.set(0,3.1,0);cam.up.set(0,0,-1);cam.lookAt(0,0,0);
      cam.fov=82;cam.aspect=4/3;cam.updateProjectionMatrix();
      // Keep the actual floor, lights, probe, frame buffer and materials.
      // Isolate a single shutter above the floor, without its own pixels.
      const hidden=[];
      s.traverse(o=>{if(o.isMesh && o!==slab && o.visible){hidden.push(o);o.visible=false;}});
      const shutter=new T.Mesh(new T.BoxGeometry(16,.04,16),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
      shutter.position.y=1.5;shutter.castShadow=true;s.add(shutter);
      function render(open,beam){
        shutter.visible=!open;u.sunLevel.value=beam;
        const out=new Uint8Array(320*240*4);
        r.shadowMap.needsUpdate=true;
        r.setRenderTarget(target);r.render(s,cam);
        r.readRenderTargetPixels(target,0,0,320,240,out);
        return out;
      }
      try{
        const indirect=render(true,0),closed=render(false,0);
        const clear=render(true,sun),shade=render(false,sun);
        let outside=0,inside=0,maxError=0;
        for(let i=0;i<clear.length;i+=4){
          const beam=clear[i]-indirect[i];
          if(beam>12 && clear[i]-shade[i]>8)inside++;
          if(Math.abs(beam)<=1)outside++;
          for(let j=i;j<i+3;j++)
            maxError=Math.max(maxError,Math.abs(indirect[j]-closed[j]));
        }
        return {outside,inside,maxError,gl:r.getContext().getError()};
      }finally{
        s.remove(shutter);shutter.material.dispose();shutter.geometry.dispose();
        for(const o of hidden)o.visible=true;
        u.sunLevel.value=sun;r.shadowMap.needsUpdate=true;
        r.setRenderTarget(old);target.dispose();
      }
    });
    console.log(engine,room,check);
    assert.deepEqual(errors,[]);assert.equal(check.gl,0);
    assert.ok(check.inside>140,"shutter must block real solar illumination");
    assert.ok(check.outside>10000,"aperture must limit the beam footprint");
    assert.ok(check.maxError<=1,"sun shadow leaked into indirect light");
  }finally{await page.close();}
}
try{
  for(const room of ["calligraphy","permanent"])await verify(room);
}finally{await browser.close();}
