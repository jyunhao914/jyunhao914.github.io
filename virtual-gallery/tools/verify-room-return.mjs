// node tools/verify-room-return.mjs <served gallery URL> [chromium|webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...phone?devices["iPhone 13"]:{},timezoneId:"Asia/Taipei"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete/i.test(m.text()))errors.push(m.text());
  });
  await page.goto(new URL("exhibitions.json",base).href);
  const study=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {roomBounce}=await import("./gallery-bounce.js");
    const config={w:3.22,l:10.3,height:3.9,study:true,fitted:true,passage:{side:-1,x:0,court:true},
      bayPitch:20.6/7,openingWidth:2.3,apertureX:-1,halfPaneX:.5,halfPaneZ:5};
    const field=roomBounce(T,config);
    const bytes=field.map.image.data,initial=bytes.slice();
    const sample=(f,x,y,z)=>{
      f.daylight(new T.Vector3(x,y,z).normalize());
      const {data,width}=f.map.image;
      let floor=0,wall=0,moment=0;
      for(let i=0;i<data.length/2;i+=4){
        floor+=data[i+2]**2;
        wall+=data[i+3]**2;
        moment+=(data[i+2]**2+data[i+3]**2)*(i/4%width);
      }
      return {floor,wall,moment,version:f.map.version};
    };
    const afternoon=sample(field,-.5,.84,.1);
    const unchanged=sample(field,-.5,.84,.1);
    const untouched=bytes.every((n,i)=>n===initial[i]||(i<bytes.length/2&&i%4>=2));
    const east=sample(field,.5,.84,.1),low=sample(field,-1,.1,0);
    const well=roomBounce(T,{...config,study:false,apertureX:0,halfPaneX:1.1});
    const left=sample(well,1,1,0),right=sample(well,-1,1,0);
    const noon=sample(well,0,1,0),night=sample(well,0,-1,0);
    const closed=roomBounce(T,{...config,study:false,skyOpening:false});
    const unlit=sample(closed,0,1,0);
    for(const f of [field,well,closed])f.map.dispose();
    return {afternoon,unchanged,untouched,east,low,left,right,noon,night,unlit};
  });
  console.log(engine,study);
  assert.ok(study.afternoon.floor>0 && study.untouched);
  assert.deepEqual(study.afternoon,study.unchanged);
  assert.ok(study.left.wall>0 && study.right.wall>0 && study.left.moment!==study.right.moment);
  assert.ok(study.noon.floor>0 && study.noon.wall===0);
  for(const f of [study.east,study.low,study.night,study.unlit])assert.equal(f.floor+f.wall,0);

  // Render the same real gallery twice within one frame. Removing only BA
  // must dim pixels. This catches stale bundles and missing uniform bindings.
  await page.clock.setFixedTime(new Date("2026-05-14T14:30:00+08:00"));
  await page.addInitScript(async url=>{
    if(!location.protocol.startsWith("http"))return;
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",url)),draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&c.isPerspectiveCamera&&r.domElement.parentElement?.id==="stage")
        window.qaRenderedGallery={T,r,s,c};
    };
  },base);
  await page.goto(new URL("#permanent",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.qaRenderedGallery?.s.getObjectByName("gallery-rooflight"),null,{timeout:45000});
  const result=await page.evaluate(()=>{
    const {T,r,s,c}=window.qaRenderedGallery;
    let map;
    s.traverse(m=>{
      if(map||!m.material?.isMeshStandardMaterial||m.position.y>=0)return;
      const shader={uniforms:{},vertexShader:"",fragmentShader:""};
      m.material.onBeforeCompile(shader,r);
      map=shader.uniforms.diffuseTransfer?.value;
    });
    if(!map)throw Error("Missing transfer atlas on gallery floor");
    const data=map.image.data,keep=data.slice(),old=r.getRenderTarget();
    const cam=c.clone();
    cam.position.set(3.39,1.66,2);
    cam.lookAt(-4,1.85,-4);
    cam.aspect=1.5;
    cam.updateProjectionMatrix();
    const target=new T.WebGLRenderTarget(360,240,{colorSpace:T.SRGBColorSpace});
    function render(){
      const out=new Uint8Array(360*240*4);
      r.setRenderTarget(target);
      r.render(s,cam);
      r.readRenderTargetPixels(target,0,0,360,240,out);
      return out;
    }
    try{
      const lit=render();
      for(let i=2;i<data.length/2;i+=4)data[i]=data[i+1]=0;
      map.needsUpdate=true;
      const dim=render();
      let brighter=0,darker=0,total=0;
      for(let i=0;i<lit.length;i+=4){
        const d=lit[i]+lit[i+1]+lit[i+2]-dim[i]-dim[i+1]-dim[i+2];
        if(d>0)brighter++;
        if(d<0)darker++;
        total+=d;
      }
      return {brighter,darker,total,gl:r.getContext().getError()};
    }finally{
      data.set(keep);
      map.needsUpdate=true;
      r.setRenderTarget(old);
      target.dispose();
    }
  });
  console.log(engine,result);
  assert.deepEqual(errors,[]);
  assert.equal(result.gl,0);
  assert.ok(result.brighter>200 && result.brighter>result.darker && result.total>0);
}finally{
  await browser.close();
}
