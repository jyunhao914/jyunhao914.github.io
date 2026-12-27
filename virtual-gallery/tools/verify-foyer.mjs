// Inspect the installed ceiling. Then use a calibrated light panel in a
// separate scene to measure highlight retention and the byte fallback.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:752}});
  const errors=[];
  page.setDefaultTimeout(75000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{
    if(/shader error|webgl: invalid|gl_invalid|framebuffer incomplete|compilation failed/i.test(e.text()))
      errors.push(e.text().slice(-250));
  });
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.domElement.parentElement?.id!=="lobbyStage")return;
      const t=r.getRenderTarget();
      if(t?.texture.name==="reception-stone-reflection")window.mirror=t;
      if(!t&&c.isPerspectiveCamera&&s.getObjectByName("gallery-track-liner"))window.room={s,r,T};
    };
  },base);
  await page.goto(base+"?entry=lobby&v=atrium162",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.room&&window.mirror&&!document.querySelector(".garden-opening"));
  const details=await page.evaluate(()=>{
    const {T,r,s}=room;
    const tray=s.getObjectByName("gallery-track-liner");
    const cap=s.getObjectByName("lobby-gallery-closure");
    const fascia=s.getObjectByName("vestibule-track-fascia");
    const lights=s.getObjectsByProperty("name","lobby-gallery-downlight");
    const sleeves=s.getObjectsByProperty("name","gallery-track-baffle");
    const point=new T.Vector3(),ray=new T.Raycaster();
    function blocked(x,y,z,mesh){
      const origin=new T.Vector3(2.72,1.6,-5.71);
      ray.set(origin,point.set(x,y,z).sub(origin).normalize());
      return ray.intersectObject(mesh,false)[0]?.point.z> -9.901;
    }
    let leaks=0;
    for(let i=-8;i<=8;i++){
      const x=2.72+i*.01;
      for(const h of [3.194,3.21,3.225])
        if(!blocked(x,h,-9.9,cap))leaks++;
      for(const h of [3.24,3.27,3.32,3.37])
        if(!blocked(x,h,-9.9,tray))leaks++;
    }
    for(let i=0;i<39;i++)
      if(!blocked(1.04+.1*i,3.01,-9.68,fascia))leaks++;
    const seated=lights.every(o=>sleeves.some(k=>new T.Box3().setFromObject(k).containsPoint(o.position)));
    return {leaks,lights:lights.length,sleeves:sleeves.length,seated,depth:mirror.depthTexture.isDepthTexture,
      linear:mirror.texture.type===T.HalfFloatType,support:r.extensions.has("EXT_color_buffer_float"),
      gl:r.getContext().getError()};
  });
  console.log(engine,details);
  assert.equal(details.leaks,0);
  assert(details.lights===3&&details.sleeves===3&&details.seated&&details.depth);
  assert.equal(details.support,details.linear);
  assert.equal(details.gl,0);

  const url=new URL("foyer-optics-test",base).href;
  await page.route(url,route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(url);
  const samples=await page.evaluate(async base=>{
    const T=await import(new URL("vendor/three.module.js",base));
    const {createFloorReflection}=await import(new URL("lobby-floor-reflection.js?v=atrium162",base));
    const r=new T.WebGLRenderer(),gl=r.getContext();
    r.setSize(480,320);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(53,1.5,.024,50);
    camera.position.set(0,1.6,3.8);camera.lookAt(0,.01,0);camera.updateMatrixWorld();
    const stone=new T.Mesh(new T.BoxGeometry(20,.2,20),new T.MeshStandardMaterial());
    stone.material.name="lobby-polished-black-stone";
    stone.position.y=-.1;
    const panel=new T.Mesh(new T.PlaneGeometry(4,3),
      new T.MeshBasicMaterial({color:new T.Color(3.5,.5,.1)}));
    panel.position.set(0,1.5,-2);
    scene.add(stone,panel);
    const has=r.extensions.has.bind(r.extensions),output=[];
    for(const supported of [true,false]){
      r.extensions.has=k=>k==="EXT_color_buffer_float"&&!supported?false:has(k);
      const reflection=createFloorReflection(T,r,scene,stone);
      const render=r.render;
      r.render=function(...args){
        render.apply(this,args);
        const renderer=this;
        const t=renderer.getRenderTarget();
        if(!t)return;
        const hdr=t.texture.type===T.HalfFloatType;
        const data=hdr?new Uint16Array(4):new Uint8Array(4);
        renderer.readRenderTargetPixels(t,t.width>>1,t.height>>1,1,1,data);
        const decode=x=>hdr?T.DataUtils.fromHalfFloat(x):x/255;
        output.push({hdr,samples:t.samples,red:decode(data[0]),green:decode(data[1]),expected:supported&&has("EXT_color_buffer_float"),gl:gl.getError()});
      };
      reflection.render(camera,true,600);
      r.render=render;
      r.render(scene,camera);
      reflection.dispose();
    }
    for(const o of [stone,panel]){o.geometry.dispose();o.material.dispose();}
    r.dispose();
    return output;
  },base);
  console.log(engine,samples);
  assert.equal(samples.length,2);
  for(const s of samples){
    assert.equal(s.hdr,s.expected);
    assert.equal(s.gl,0);
    assert(Math.abs(s.red-(s.hdr?3.5:1))<.01&&Math.abs(s.green-.5)<.01);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
