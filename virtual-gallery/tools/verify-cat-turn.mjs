// Approach the ginger tabby from behind, then walk away. This exercises
// the actual companion steering in addition to the individual leg solver.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"turn-test",r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"turn-test");
  const results=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenWildlife}=await import(base+"garden-wildlife.js");
    const out=[];
    for(const fps of [15,30,60]){
      const root=new T.Group(),eye=new T.Vector3(7.5,1.6,20.3);
      const pathCenter=z=>.28-2.65*T.MathUtils.smoothstep(z,1,14);
      const animals=gardenWildlife(T,root,{materials:[],textures:[],night:{value:0},ambient:{value:1},
        pathCenter,perch:new T.Vector3(32,6,5),pawFloor:()=>-.001});
      const cat=root.getObjectByName("garden-tabby-ginger"),state=cat.userData.companion;
      const feet=cat.getObjectByName("paw-contact").material.uniforms.feet.value;
      const paws=[];
      cat.traverse(m=>{
        if(m.name.endsWith(" paw"))paws.push({m,point:new T.Vector3(),prev:new T.Vector3()});
      });
      const lead=280*fps/30;
      for(let i=0;i<=lead;i++)animals.frame(eye,i*1000/fps,false);
      const first=new T.Vector3(),prev=cat.position.clone();
      let prevYaw=cat.rotation.y,peak=0,maxStep=0,miss=0,drift=0,contacts=0,arrival=0;
      let chord=0,angle=0,yaw0=0,start=0;
      for(let n=1;n<=9*fps;n++){
        const t=n/fps;
        if(t>3.47){
          const u=Math.min(1,(t-3.47)/2.84);
          eye.set(-1.32+.14*u,1.57,12.96+2.56*(u-.14*u**6));
        }
        animals.frame(eye,(lead+n)*1000/fps,false,t>3.47?Math.PI:0);
        cat.updateWorldMatrix(true,true);
        if(!arrival&&state.mode==="cuddle")arrival=t;
        peak=Math.max(peak,Math.abs(cat.rotation.y-prevYaw)*fps);
        if(n===Math.round(3.6*fps)){
          first.copy(cat.position);yaw0=cat.rotation.y;start=t;
        }
        if(start&&t<=4.07)maxStep=Math.max(maxStep,prev.distanceTo(cat.position));
        if(n===Math.round(122*fps/30)){
          chord=1000*first.distanceTo(cat.position);
          angle=Math.abs(cat.rotation.y-yaw0)*180/Math.PI;
        }
        let supported=0;
        for(const [i,pad] of paws.entries()){
          const a=pad.m.geometry.attributes.position;
          pad.point.fromBufferAttribute(a,a.count-5).applyMatrix4(pad.m.matrixWorld);
          const down=feet[i].y===0;
          if(down)supported++;
          if(down&&pad.planted){
            drift=Math.max(drift,pad.point.distanceTo(pad.prev)*1000);
            contacts++;
          }
          pad.prev.copy(pad.point);pad.planted=down;
        }
        if(!supported)miss++;
        prev.copy(cat.position);prevYaw=cat.rotation.y;
      }
      // Selecting the animal for a close view must freeze its target.
      animals.observe(0);
      for(let i=1;i<=fps;i++)animals.frame(eye,(lead+9*fps+i)*1000/fps,false,Math.PI,true,0);
      const stopped=prev.distanceTo(cat.position);
      out.push({fps,chord,angle,peak,maxStep,contacts,drift,miss,arrival,stopped});
    }
    return out;
  },base);
  console.log(JSON.stringify({engine,results}));
  for(const r of results){
    assert(r.chord>40&&r.chord<135,"Shoulders should trace a small arc over the hind paws");
    assert(r.angle>30&&r.angle<75&&r.peak<=2.43,"Turn too fast or stalled");
    assert(r.maxStep*r.fps<.39,"Sudden displacement during the pivot");
    assert(r.contacts>10*r.fps&&!r.miss&&r.drift<.001,"Lost paw support");
    assert(r.arrival>6&&r.arrival<7.2&&r.stopped<1e-6,"Late arrival or camera target moved");
  }
}finally{await browser.close();}
