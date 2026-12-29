// Test the public scene, plus a short-lived colour probe in the courtyard.
// No test hooks or debug camera are installed in the visitor application.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1230,height:805}});
  page.setDefaultTimeout(80000);
  await page.route("**/media/music/**",r=>r.abort());
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match/i.test(msg.text()))errors.push(msg.text().slice(0,260));
  });
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const original=T.Scene.prototype.onAfterRender;
    window.passes=0;window.traces=[];
    T.Scene.prototype.onAfterRender=function(r,s,c){
      original.apply(this,arguments);
      if(r.domElement.parentElement?.id!=="lobbyStage")return;
      if(c.name==="entrance-glass-camera"){window.passes++;window.mirror=r.getRenderTarget();}
      if(r.getRenderTarget() || !c.isPerspectiveCamera)return;
      const leaf=s.getObjectByName("automatic-entry-glass");
      if(!leaf)return;
      window.survey={T,r,s,c};
      window.traces.push({z:c.position.z-s.getObjectByName("museum-grounds").position.z,gap:Math.abs(leaf.position.x)-.6});
    };
  },base);
  const url=new URL(base);
  url.searchParams.set("entry","grounds");
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.survey && !document.querySelector(".garden-opening"));
  // The public entrance now starts above the court. Land on the path
  // before testing the on-foot door shortcut and the passage sensor.
  if(await page.locator("#lobbyStage[data-overview]").count()){
    await page.locator(".garden-go").click();
    await page.waitForFunction(()=>!document.querySelector("#lobbyStage[data-overview]")&&survey.c.position.y<2);
  }
  await page.waitForFunction(()=>window.passes>0);
  const qa=await page.evaluate(async ({base,mobile})=>{
    const {canopyReflection,pavilionProfile}=await import(new URL("museum-glazing.js?v=atrium162",base));
    const {gardenDoors}=await import(new URL("entrance-doors.js?v=fold150",base));
    const {r,s,T}=window.survey;
    const facade=s.getObjectByName("museum-facade"),doors=s.getObjectByName("portico-sliding-doors");
    const pane=facade.getObjectByName("museum-reflective-glazing"),u=pane.material.uniforms;
    const upper=facade.getObjectByName("museum-lifted-glass-gallery").material.uniforms;
    // The new hanging is behind the glass and above the sill. Also
    // check its clearance from the sloped roof along the entire length.
    const bay=pavilionProfile(5.7);
    const P=facade.getObjectByName("clerestory-folded-brass").geometry.attributes.position;
    const clearances=[Infinity,Infinity,Infinity,Infinity];
    for(let i=0;i<P.count;i++){
      const x=P.getX(i),y=P.getY(i),z=P.getZ(i),d=bay.face(x)-z;
      const gaps=[y-5.04,bay.top(x)-y,d,2.62-d];
      for(let j=0;j<4;j++)clearances[j]=Math.min(clearances[j],gaps[j]);
    }
    const leaves=doors.children.filter(o=>o.name==="automatic-entry-glass");
    const rails=leaves.map(o=>{
      const g=o.getObjectByName("portico-seals").geometry;
      g.computeBoundingBox();
      return [o.position.z,g.boundingBox.min.y];
    });
    const stored=[u.porticoView.value,u.porticoEye.value.clone(),u.porticoWeight.value,upper.frontView.value,upper.frontWeight.value];
    const span=u.porticoSize.value;
    const marker=new T.Mesh(new T.PlaneGeometry(.32,.32),new T.MeshBasicMaterial({
      color:0xff00ff,side:T.DoubleSide,toneMapped:false,fog:false
    }));
    marker.position.set(1.1,1.6,span.z+3.);
    const reflection=canopyReflection(T,r,s,facade,mobile),probe=[];
    const visible=new T.Frustum(),eye=new T.Vector3(0,1.6,span.z+5);
    const sample=(x,y)=>{
      const {width,height}=window.mirror;
      const rgba=new Uint8Array(4);
      r.readRenderTargetPixels(window.mirror,Math.floor(x*width),Math.floor(y*height),1,1,rgba);
      return [...rgba];
    };
    const first=window.passes;
    let disabled=false;
    s.add(marker);
    try{
      for(const x of [-2,2]){
        eye.x=x;
        reflection.render(eye,visible,x*1000+3000);
        reflection.render(eye,visible,x*1000+3001);
        // Intersect the ray to a virtual marker 3 m behind the glazing.
        const u=.5-(x+(marker.position.x-x)*5/8)/(2*span.x),v=(marker.position.y+span.w)/span.y;
        probe.push({x,u,rgba:sample(u,v),other:sample(u+.04,v)});
      }
      eye.z=span.z-1;
      reflection.render(eye,visible,6000);
      disabled=u.porticoWeight.value===0 && !r.getRenderTarget() && pane.visible && doors.visible;
    }finally{
      s.remove(marker);marker.geometry.dispose();marker.material.dispose();
      reflection.dispose();
      [u.porticoView.value,,u.porticoWeight.value,upper.frontView.value,upper.frontWeight.value]=stored;
      u.porticoEye.value.copy(stored[1]);
    }
    const sensor=[];
    for(const fps of [12,30,60]){
      const mock=new T.Group(),mats=[],entry=gardenDoors(T,mock,mats,pane.material,{uniforms:{}});
      const visitor=new T.Vector3(0,1.61,9);
      let time=0,minimum=1;
      function advance(z,frames=1){
        visitor.z=z;
        for(let n=0;n<frames;n++)entry.frame(visitor,0,time+=1000/fps,false);
        if(Math.abs(z-.12)<.8)minimum=Math.min(minimum,entry.opening);
        return entry.opening;
      }
      const rest=advance(9);
      for(let i=0;i<=fps*2;i++)advance(9-i*8/fps);
      const dwell=advance(-7,Math.floor(.35*fps));
      const closing=advance(-7,Math.ceil(fps));
      const reverse=advance(-3.95,fps*2);
      const closed=advance(-9,fps*4);
      sensor.push({fps,rest,minimum,dwell,closing,reverse,closed});
      mock.traverse(o=>o.geometry?.dispose());
      for(const m of mats)m.dispose();
    }
    return {clearances,rails,count:window.passes-first,disabled,probe,sensor,gl:r.getContext().getError()};
  },{base,mobile});
  console.log(JSON.stringify(qa));
  assert.equal(qa.gl,0);
  assert(qa.clearances.every(gap=>gap>.12),"brass must clear both glass and lining");
  assert.equal(qa.rails.length,4);
  for(const [z,y] of qa.rails){
    assert(Math.min(Math.abs(z-.098),Math.abs(z-.154))<.0001,"track centre");
    assert(y>.006 && y<.01,"leaf guide runs in its groove");
  }
  assert.equal(qa.count,2,"hold the same reflection when the eye is stationary");
  assert(qa.disabled,"restore render state and suppress the mirror from inside");
  for(const {rgba,other} of qa.probe){
    const pink=([r,g,b])=>r>200 && g<45 && b>200;
    assert(pink(rgba) && !pink(other),"the reflection must track the known marker and eye");
  }
  for(const {rest,minimum,dwell,closing,reverse,closed} of qa.sensor)
    assert(rest===0 && minimum===1 && dwell===1 && closing>0 && closing<1 && reverse===1 && closed===0);
  await page.locator("#lobbyEnterDoor").click();
  await page.waitForFunction(()=>window.traces.at(-1).z<-.15 && !document.querySelector(".portal-walking"));
  const crossing=await page.evaluate(()=>window.traces.filter(f=>Math.abs(f.z-.12)<.8));
  assert(crossing.length && crossing.every(f=>f.gap>2.35),"visitor passes the open doors");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"entrance optics, sliding door, reversal, visitor crossing");
}finally{await browser.close();}
