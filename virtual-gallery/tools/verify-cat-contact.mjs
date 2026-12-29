// Run against a served base URL and chromium or webkit. Inspect the
// visible toes just *before* contact, including frames when the planner
// still marks the foot as airborne.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(engine==="webkit"?devices["iPhone 13"]:{});
  await page.goto(new URL("exhibitions.json",base).href);
  const rows=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {makeCat}=await import("./garden-cat.js");
    const rows=[],v=new T.Vector3();
    for(const coat of ["ginger","silver"]){
      const {root,pose,gait}=makeCat(T,{textures:[],materials:[],coat});
      const body=root.getObjectByName("coat").parent;
      const paws=[];
      root.traverse(m=>{if(m.name.endsWith(" paw"))paws.push(m);});
      for(const fps of [15,30,60])for(const speed of [.3,.53,1.2]){
        let slide=0,clearance=0,support=4,under=0,events=0,samples=0;
        const previous=paws.map(m=>new Float64Array(m.geometry.attributes.position.count*3));
        const planted=[true,true,true,true];
        // At patrol speed the hind and front paw on one side touch
        // down in sequence. Diagonal lockstep can pass a slip test.
        const patrol=speed===.53;
        let tripod=0,frames=0,interval=Infinity,last=-1,beats=0;
        let lowPitch=Infinity,highPitch=-Infinity;
        for(let n=0;n<fps*(patrol?4:2);n++){
          const time=n/fps;
          root.position.set(0,0,time*speed);
          pose(time,time*speed,speed,0,n===0);
          root.updateMatrixWorld(true);
          let down=0;
          for(const [k,leg] of paws.entries()){
            const p=leg.geometry.attributes.position,prev=previous[k];
            const f=gait.feet[k];
            let low=Infinity;
            for(let i=0;i<p.count;i++){
              v.fromBufferAttribute(p,i).applyMatrix4(leg.matrixWorld).multiplyScalar(1000);
              const {x,y,z}=v,j=3*i;
              if(n&&y<1.5&&prev[j+1]<1.5){
                samples++;
                slide=Math.max(slide,Math.hypot(x-prev[j],z-prev[j+2]));
              }
              low=Math.min(low,y);
              v.toArray(prev,j);
            }
            if(!planted[k]&&f.planted){
              events++;
              if(patrol&&time>=1.5){
                if(last>=0)interval=Math.min(interval,time-last);
                last=time;beats++;
              }
            }
            planted[k]=f.planted;
            if(low<1.5)down++;
            under=Math.max(under,-low);
            clearance=Math.max(clearance,low);
          }
          support=Math.min(support,down);
          if(patrol&&time>=1.5){
            frames++;
            if(down===3)tripod++;
            // Rise of shoulders relative to pelvis in the back's
            // coordinate system, in mm, outside the terrain solver.
            const pitch=264*Math.sin(body.rotation.x);
            lowPitch=Math.min(lowPitch,pitch);
            highPitch=Math.max(highPitch,pitch);
          }
        }
        rows.push({coat,fps,speed,slide,clearance,support,under,events,samples,
          walk:patrol?{beats,interval,tripod:tripod/frames,rock:highPitch-lowPitch}:null});
      }
    }
    return rows;
  });
  console.log(JSON.stringify({engine,rows}));
  for(const r of rows){
    assert.ok(r.events>=5&&r.samples>100&&r.clearance>24,"Expected real steps and contact samples");
    assert.ok(r.support>=2&&r.under<.5,"Lost support or clipped the path");
    if(r.walk){
      assert.ok(r.walk.beats>=12&&r.walk.interval>.04,"Walking cadence collapsed into diagonal pairs");
      assert.ok(r.walk.tripod>.5,"Too little three-paw support during patrol");
      assert.ok(r.walk.rock>4&&r.walk.rock<24,"Weight did not pass between shoulders and hips");
    }
    assert.ok(r.slide<.03,"Paw drift during landing or lift-off");
  }
}finally{
  await browser.close();
}
