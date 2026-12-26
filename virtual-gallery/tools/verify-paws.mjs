// Measure the actual support vertices, not just the footfall controller.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"paw-test",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"paw-test");
  const checks=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {makeCat}=await import(base+"garden-cat.js?v=light138");
    const results=[];
    for(const [fps,peak] of [[15,1.62],[30,1.62],[60,1.62],[15,2.15],[60,2.15]]){
      const floor=(x,z)=>.018*Math.sin(1.6*x+z*.71);
      const {root,gait,pose}=makeCat(T,{materials:[],textures:[],coat:fps===30?"silver":"ginger",floor});
      const pads=[];
      root.traverse(o=>{
        if(!o.name.endsWith(" paw"))return;
        const attr=o.geometry.attributes.position;
        let vertex=0;
        for(let j=1;j<attr.count;j++)if(attr.getY(j)<attr.getY(vertex))vertex=j;
        pads.push({o,vertex,attr});
      });
      let drift=0,bob=0,grounded=0,reach=0,swing=0,travel=0,unsupported=0;
      const dt=1/fps;
      for(let frame=0;frame<=fps*11;frame++){
        const time=frame*dt;
        const speed=time<1?time*.46:time<3?.46:time<4?0:time<6?.18:time<7?peak*(time-6):time<9?peak:0;
        root.rotation.y+=dt*(time<2?0:time<3?.85:time<4?3.5:time<7?-.36:0);
        const p=root.position;
        p.x+=dt*speed*Math.sin(root.rotation.y);
        p.z+=dt*speed*Math.cos(root.rotation.y);
        p.y=floor(p.x,p.z);
        travel+=speed*dt;
        pose(time,travel,speed,0,false);
        root.updateMatrixWorld(true);
        for(const side of [0,2])if(!gait.feet[side].planted&&!gait.feet[side+1].planted)unsupported++;
        for(const [i,pad] of pads.entries()){
          const f=gait.feet[i];
          const pt=new T.Vector3().fromBufferAttribute(pad.attr,pad.vertex).applyMatrix4(pad.o.matrixWorld);
          reach=Math.max(reach,Math.hypot(f.reach,f.sideShift));
          if(f.planted&&pad.last){
            const slip=Math.hypot(pt.x-pad.last.x,pt.z-pad.last.z)*1000;
            drift=Math.max(drift,slip);
            bob=Math.max(bob,Math.abs(pt.y-floor(pt.x,pt.z))*1000);
            grounded++;
          }
          if(!f.planted&&pt.y-floor(pt.x,pt.z)>.016)swing++;
          pad.last=f.planted?pt:null;
        }
      }
      results.push({fps,peak,grounded,drift,bob,swing,reach,unsupported,rest:gait.feet.every(f=>f.planted)});
    }
    return results;
  },base);
  console.log(engine,checks);
  for(const result of checks){
    assert.ok(result.grounded>result.fps*13 && result.swing>result.fps*2);
    assert.ok(result.drift<.1 && result.bob<1.8 && result.reach<185);
    assert.ok(result.rest);
    assert.equal(result.unsupported,0);
  }
}finally{await browser.close();}
