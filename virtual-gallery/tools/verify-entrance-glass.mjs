// Probe both orientations of the shared lobby glass capture, then render
// the actual upper panes against black to isolate their optical response.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1140,height:760}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|gl_invalid|webgl: invalid|framebuffer incomplete/i.test(e.text()))errors.push(e.text().slice(0,320));});
  await page.clock.setFixedTime(new Date("2026-05-22T15:49:00+08:00"));
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    window.relay=[];
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.domElement.parentElement?.id!=="lobbyStage")return;
      if(c.name==="entrance-glass-camera"||c.name==="foyer-glass-camera")
        relay.push({name:c.name,target:r.getRenderTarget()});
      if(!r.getRenderTarget()&&c.isPerspectiveCamera)window.hall={s,c,T,r};
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=grounds&view=highlands",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.hall&&!document.querySelector(".garden-opening"),null,{timeout:80000});
  const audit=await page.evaluate(async ({base,phone})=>{
    const {canopyReflection}=await import(new URL("museum-glazing.js?v=atrium162",base));
    const {T,r,s}=hall;
    const facade=s.getObjectByName("museum-facade"),band=facade.getObjectByName("museum-lifted-glass-gallery");
    const u=facade.getObjectByName("museum-reflective-glazing").material.uniforms;
    const port=canopyReflection(T,r,s,facade,phone),span=u.porticoSize.value,view=new T.Frustum();
    const marker=new T.Mesh(new T.PlaneGeometry(.36,.36),new T.MeshBasicMaterial({
      color:0xff00ff,toneMapped:false,fog:false,side:T.DoubleSide
    }));
    marker.position.set(1.2,1.6,span.z-7);
    s.add(marker);
    const start=relay.length,prior=r.getRenderTarget(),captures=[],eye=new T.Vector3(0,1.6,span.z-5);
    const gallery=new T.Scene(),patch=new T.WebGLRenderTarget(128,128);
    const surface=new T.Mesh(band.geometry,band.material);
    surface.applyMatrix4(band.matrixWorld);gallery.add(surface);
    const camera=new T.PerspectiveCamera(28,1,.12,120);
    const a=surface.material.uniforms,weather=a.gardenWeather.value,initial=weather.y;
    let rain,tilt=0,panes=0;
    try{
      for(const x of [-1.9,1.9]){
        eye.x=x;
        port.render(eye,false,x*1000+3000);
        port.render(eye,false,x*1000+3001);
        const rec=relay.at(-1),t=rec.target;
        const xGlass=x+(marker.position.x-x)*5/12;
        const sample=dx=>{
          const pixel=new Uint8Array(4);
          r.readRenderTargetPixels(t,Math.floor(t.width*(.5+(xGlass+dx)/(2*span.x))),
            Math.floor(t.height*(marker.position.y+span.w)/span.y),1,1,pixel);
          return [...pixel];
        };
        captures.push({room:u.foyerWeight.value,garden:u.porticoWeight.value,
          depth:u.porticoDepth.value===t.depthTexture&&!!t.depthTexture,
          centre:sample(0),edge:sample(.6),name:rec.name});
      }
      // Jump to the other side within a single 60 Hz refresh interval.
      eye.set(0,1.6,17);
      port.render(eye,view,4903);
      const swap=relay.at(-1).name==="entrance-glass-camera"&&u.porticoWeight.value===1&&u.foyerWeight.value===0;
      const reused=relay.slice(start).every(o=>o.target===relay[start].target);
      const {position:p,normal:n}=band.geometry.attributes;
      for(let i=0;i<p.count;i+=4)if(n.getZ(i)>.90){
        tilt=Math.max(tilt,Math.abs(n.getX(i)/n.getZ(i)+.34));panes++;
      }
      camera.position.copy(eye);camera.lookAt(-2,6.5,6);
      function sampleRoof(wet){
        weather.y=wet;r.setRenderTarget(patch);r.render(gallery,camera);
        const pixels=new Uint8Array(128*128*4);
        r.readRenderTargetPixels(patch,0,0,128,128,pixels);return pixels;
      }
      const dry=sampleRoof(0),wet=sampleRoof(.88);
      rain=dry.reduce((sum,b,i)=>sum+(i%4===3?0:Math.abs(b-wet[i])),0)/(3*128*128);
      return {captures,swap,reused,passes:relay.length-start,tilt,panes,rain,gl:r.getContext().getError()};
    }finally{
      weather.y=initial;r.setRenderTarget(prior);s.remove(marker);
      patch.dispose();port.dispose();marker.geometry.dispose();marker.material.dispose();
    }
  },{phone,base});
  console.log(engine,JSON.stringify(audit));
  assert(audit.swap&&audit.reused&&audit.passes===3);
  assert.equal(audit.gl,0);
  const pink=([r,g,b])=>r>198&&g<54&&b>198;
  for(const a of audit.captures){
    assert(a.room===1&&a.garden===0&&a.depth&&a.name==="foyer-glass-camera");
    assert(pink(a.centre)&&!pink(a.edge));
  }
  assert(audit.panes===13&&audit.tilt<.00001&&audit.rain>.12);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
