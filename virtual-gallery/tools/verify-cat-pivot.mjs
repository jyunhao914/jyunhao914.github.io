// A pivot after a short walk used to plant both hind feet in the same
// footprint. Drive the actual rig through turns in both directions.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"cat-pivot",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"cat-pivot");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {makeCat}=await import(base+"garden-cat.js");
    const {root,gait,pose}=makeCat(T,{materials:[],textures:[],coat:"ginger"});
    const body=root.getObjectByName("coat").parent;
    const results=[];
    for(const fps of [15,30,60]){
      let minFront=1,minHind=1,turn=0,crouch=0,planted=0;
      for(const side of [-1,1]){
        root.rotation.y=0;root.position.set(0,0,0);
        pose(0,0,0,0,true);
        for(let n=1;n<=fps*6;n++){
          const time=n/fps;
          const speed=time<1?.45:time>2&&time<3?.79:0;
          const yaw=time<1?.51:time<1.91?-3.18:time<3?0:time<4?3.56:0;
          root.rotation.y+=side*yaw/fps;
          root.position.x+=speed*Math.sin(root.rotation.y)/fps;
          root.position.z+=speed*Math.cos(root.rotation.y)/fps;
          pose(time,0,speed,0,false);
          if(!speed&&yaw){
            turn=Math.max(turn,Math.abs(body.rotation.y));
            crouch=Math.max(crouch,-body.position.y);
          }
          for(const i of [0,2]){
            const a=gait.feet[i],b=gait.feet[i+1];
            if(!a.planted||!b.planted)continue;
            const gap=Math.hypot(a.x-b.x,a.z-b.z);
            if(i)minHind=Math.min(minHind,gap);
            else minFront=Math.min(minFront,gap);
            planted++;
          }
        }
      }
      results.push({fps,minFront,minHind,turn,crouch,planted,rest:gait.feet.every(f=>f.planted)});
    }
    return results;
  },base);
  console.log(engine,stats);
  for(const s of stats){
    assert(s.planted>2*s.fps&&s.rest,"The paws should settle at the end of the turn");
    assert(s.minFront>.045&&s.minHind>.045,"Opposite planted pads should not overlap");
    assert(s.turn>.025&&s.crouch>8,"Shift and lower the trunk over the supporting pads");
  }
}finally{await browser.close();}
