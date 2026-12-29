// Compare the optimized draws to complete buffers, in one animation
// tick. Only the test page intercepts the renderer, never the public UI.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:736}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,250));
  });
  await p.clock.setFixedTime(new Date("2026-05-22T15:57:00+08:00"));
  await p.addInitScript(()=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
  });
  function probe(renderer,draw,previous,Three){
    const render=renderer.render;
    window.measureTicks=0;
    renderer.render=function(scene,camera){
      const target=this.getRenderTarget(),pass=target?camera.name:"display";
      if(!target)window.measureTicks++;
      if(!window.audit?.includes(pass))return render.apply(this,arguments);
      window.audit.splice(window.audit.indexOf(pass),1);
      const gl=this.getContext();
      const w=target?.width||gl.drawingBufferWidth,h=target?.height||gl.drawingBufferHeight;
      const pixels=()=>{
        // Use the attachment's native range, including highlights above
        // white in the floating point floor reflection. Keep the tolerance
        // in units of one linear 8-bit step for either attachment type.
        if(target?.texture.type===Three.HalfFloatType){
          const raw=new Uint16Array(w*h*4);
          this.readRenderTargetPixels(target,0,0,w,h,raw);
          return Float32Array.from(raw,value=>Three.DataUtils.fromHalfFloat(value)*255);
        }
        const buffer=new Uint8Array(w*h*4);
        if(target)this.readRenderTargetPixels(target,0,0,w,h,buffer);
        else gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
        return buffer;
      };
      this.renderBufferDirect=previous;
      render.apply(this,arguments);
      const before=this.info.render.triangles,a=pixels();
      this.renderBufferDirect=draw;
      render.apply(this,arguments);
      const after=this.info.render.triangles,b=pixels();
      // Subpixel ridges in the dry garden can shimmer even when the same
      // geometry is drawn twice. Replay the unchanged camera and uniforms
      // before the next animation tick to catch unstable texture sampling.
      const repeats=[];
      if(!target && window.checkGravel){
        for(let i=0;i<3;i++){
          render.apply(this,arguments);
          repeats.push(pixels());
        }
      }
      let drift=0;
      let changed=0,peak=0,samples=0,invalid=0;
      const crop=camera.userData.floorAperture?.elements;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        // Pixels outside this window cannot be sampled by the floor.
        if(crop&&(Math.abs(((x+.5)*2/w-1)*crop[0]+crop[12])>=1 ||
                  Math.abs(((y+.5)*2/h-1)*crop[5]+crop[13])>=1))continue;
        const i=4*(y*w+x);
        const diff=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));
        // NaN > 2 is false. Non-finite mirror samples contaminate the
        // following mip levels even if *both* draws give the same NaN.
        if(!Number.isFinite(diff))invalid++;
        else if(diff>2)changed++;
        for(const replay of repeats)
          drift=Math.max(drift,Math.abs(b[i]-replay[i]),Math.abs(b[i+1]-replay[i+1]),Math.abs(b[i+2]-replay[i+2]));
        peak=Math.max(peak,diff);samples++;
      }
      window.readings.push({pass,samples,changed,invalid,peak,drift,before,after,gl:gl.getError()});
    };
  }
  await p.route("**/media/music/**",route=>route.abort());
  await p.route("**/garden-sightlines.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("renderer.renderBufferDirect=draw;",x=>x+"("+probe+")(renderer,draw,previous,T);");
    await route.fulfill({response,body});
  });
  p.setDefaultTimeout(65000);
  let mirror=false;
  for(const view of ["front","lobby","tabby","forecourt","fountain","karesansui","ridge"]){
    const route=view==="lobby"?"lobby":view==="front"?"grounds":"grounds&view="+view;
    await p.goto(base+"?modules=source&entry="+route,{waitUntil:"domcontentloaded"});
    await p.waitForFunction(()=>window.measureTicks>=12&&!document.querySelector(".garden-opening"));
    if(view==="ridge")await p.selectOption(".garden-focus",{label:"暴龍"});
    await p.evaluate(()=>{window.measureTicks=0;});
    await p.waitForFunction(()=>window.measureTicks>24);
    await p.evaluate(gravel=>{
      window.checkGravel=gravel;
      window.readings=[];window.measureTicks=0;
      window.audit=["display","reception-stone-reflection-camera"];
    },view==="karesansui");
    await p.waitForFunction(()=>window.measureTicks>6);
    const readings=await p.evaluate(()=>window.readings);
    console.log(engine,view,JSON.stringify(readings));
    assert(readings.some(r=>r.pass==="display"&&r.after<r.before),"no savings in "+view);
    for(const t of readings){
      if(t.pass!=="display")mirror=true;
      assert(t.samples>0&&t.gl===0&&t.after<=t.before);
      assert.equal(t.invalid,0,"non-finite values in "+view+" "+t.pass);
      assert(t.drift<=2,"unstable redraw in "+view+" "+t.pass);
      assert.equal(t.changed,0,"visible surface missing in "+view+" "+t.pass);
    }
  }
  if(!mobile)assert(mirror,"missing forecourt reflection");
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
