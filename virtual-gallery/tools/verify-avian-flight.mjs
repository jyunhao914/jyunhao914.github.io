// Real visitor camera, then a fixed-clock sample of soaring over four laps.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|gl_invalid|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,300));});
  await p.clock.setFixedTime(new Date("2026-05-22T05:50:00Z"));
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage"||!c.isPerspectiveCamera)return;
      const eagle=s.getObjectByName("garden-eagle");
      if(!eagle?.visible||!document.querySelector(".garden-focus")||document.querySelector(".garden-opening"))return;
      const point=new T.Vector3();
      let extent=0;
      for(let i=0;i<eagle.geometry.attributes.position.count;i+=5){
        eagle.getVertexPosition(i,point).applyMatrix4(eagle.matrixWorld).project(c);
        extent=Math.max(extent,Math.abs(point.x),Math.abs(point.y));
      }
      window.extents??=[];
      if(extents.length<32)extents.push(extent);
    };
  },base);
  await p.goto(new URL("?v=atrium162&entry=grounds&view=eagle",base).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.extents?.length===32,null,{timeout:90000});
  const extent=await p.evaluate(()=>Math.max(...extents.slice(3)));
  console.log(engine,"peak screen fraction",extent);
  assert.ok(extent>.18&&extent<.99);
  assert.deepEqual(errors,[]);
  const url=new URL("avian-run",base).href;
  await p.route(url,r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await p.goto(url);
  const stats=await p.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenFlock}=await import(base+"garden-flock.js?v=sky161");
    const root=new T.Group(),eye=new T.Vector3(),night={value:0},casters=[];
    const frame=gardenFlock(T,root,{materials:[],textures:[],daylight:{uniforms:{gardenNight:night}},
      lightField:{castMoving:o=>casters.push(o),receive(){}}});
    const bird=root.getObjectByName("garden-eagle"),w=bird.morphTargetInfluences;
    const prev=eye.clone(),v=eye.clone(),forward=eye.clone();
    const stats={caster:casters.includes(bird),minSpeed:100,maxSpeed:0,badAngle:0,wrongBank:0,minY:100,maxY:0,stroke:0,glide:0};
    let yaw=0;
    for(let i=0;i<=1800;i++){
      frame(eye,i*1000/30,false);
      if(i){
        v.subVectors(bird.position,prev).multiplyScalar(30);
        const speed=v.length(),turn=bird.rotation.y-yaw;
        stats.minSpeed=Math.min(stats.minSpeed,speed);
        stats.maxSpeed=Math.max(stats.maxSpeed,speed);
        stats.maxY=Math.max(stats.maxY,bird.position.y);
        stats.minY=Math.min(stats.minY,bird.position.y);
        forward.set(0,0,1).applyQuaternion(bird.quaternion);
        stats.badAngle=Math.max(stats.badAngle,v.angleTo(forward));
        if(Math.sin(turn)*bird.rotation.z>0)stats.wrongBank++;
        if(Math.abs(w[1])>.42)stats.stroke++;
        if(Math.abs(w[1])<.13)stats.glide++;
      }
      yaw=bird.rotation.y;prev.copy(bird.position);
    }
    const before=JSON.stringify([w,bird.rotation,bird.position]);
    frame(eye,61000,true);
    stats.still=JSON.stringify([w,bird.rotation,bird.position])===before;
    night.value=1;frame(eye,62000,false);stats.hidden=!bird.visible;
    return stats;
  },base);
  console.log(stats);
  assert.ok(stats.still&&stats.hidden&&stats.caster&&stats.badAngle<.065&&!stats.wrongBank);
  assert.ok(stats.minSpeed>4&&stats.maxSpeed<11&&stats.minY>15&&stats.maxY>21);
  assert.ok(stats.stroke>65&&stats.glide>360);
}finally{await browser.close();}
