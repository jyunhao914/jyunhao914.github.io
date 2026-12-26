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
    const {makeCat}=await import(base+"garden-cat.js?v=surface146");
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
      let bend=0,lean=0,accelerate=0,brake=0;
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
        if(time>2.3&&time<2.9){
          lean=Math.max(lean,gait.bank);
          bend=Math.max(bend,gait.arc);
        }
        if(time>6&&time<7)accelerate=Math.max(accelerate,gait.transfer);
        if(time>=9)brake=Math.min(brake,gait.transfer);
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
      results.push({fps,peak,grounded,drift,bob,swing,reach,unsupported,lean,bend,accelerate,brake,
        settled:Math.max(Math.abs(gait.bank),Math.abs(gait.arc),Math.abs(gait.transfer)),
        rest:gait.feet.every(f=>f.planted)});
    }
    // Traverse the forecourt lip in both directions and on a diagonal.
    // Scan the actual toe meshes: a centre-point height test misses a
    // dangling heel or a leading claw that clips the edge of the paving.
    const steps=[],rise=.089;
    let slope=0;
    const floor=(x,z)=>Math.abs(z+x*slope)<.54?0:-rise;
    const {root,pose,gait}=makeCat(T,{materials:[],textures:[],coat:"ginger",floor});
    const feet=[],v=new T.Vector3();
    root.traverse(o=>{if(o.name.endsWith(" paw"))feet.push(o);});
    const routes=[[15,.39,0],[30,.69,.74],[60,1.31,-.40],[30,1.84,.17]];
    for(let i=0;i<24;i++)routes.push([[15,30,60][i%3],.38+.36*(i%5),-.91+i*.081]);
    for(const [fps,speed,angle] of routes){
      slope=angle;
      root.position.set(0,-rise,-1.06);
      pose(0,0,0,0,true);
      let depth=0,hover=0,jump=0,pitch=0,slip=0;
      const anchors=[];
      for(let j=1;j<=Math.ceil(2.22*fps/speed);j++){
        const t=j/fps,last=root.position.y;
        root.position.z=-1.06+t*speed;
        pose(t,t*speed,speed,0,false);
        root.updateMatrixWorld(true);
        jump=Math.max(jump,Math.abs(root.position.y-last));
        pitch=Math.max(pitch,Math.abs(gait.pitch));
        for(const [i,o] of feet.entries()){
          const attr=o.geometry.attributes.position;
          let low=Infinity;
          for(let k=0;k<attr.count;k++){
            v.fromBufferAttribute(attr,k).applyMatrix4(o.matrixWorld);
            if(v.y<.12)low=Math.min(low,v.y-floor(v.x,v.z));
          }
          depth=Math.max(depth,-low);
          if(gait.feet[i].planted){
            hover=Math.max(hover,low);
            v.fromBufferAttribute(attr,attr.count-5).applyMatrix4(o.matrixWorld);
            if(anchors[i])slip=Math.max(slip,anchors[i].distanceTo(v));
            anchors[i]=v.clone();
          }else anchors[i]=null;
        }
      }
      steps.push({fps,speed,angle,depth,hover,jump,pitch,slip});
    }
    return {results,steps};
  },base);
  console.log(engine,checks);
  for(const result of checks.results){
    assert.ok(result.grounded>result.fps*13 && result.swing>result.fps*2);
    assert.ok(result.drift<.1 && result.bob<1.8 && result.reach<185);
    assert.ok(result.rest && result.settled<.001);
    assert.ok(result.bend>.4 && result.lean>.27,"bend and lean into moving turn");
    assert.ok(result.accelerate>.32 && result.brake<-.35,"weight shifts at start and stop");
    assert.equal(result.unsupported,0);
  }
  for(const test of checks.steps){
    assert(test.jump<.026 && test.pitch>.035 && test.pitch<.25,"weight transfer on an 89 mm step");
    assert(test.slip<.0001,"planted paws stay fixed on either side of the step");
    assert(test.depth<.003 && test.hover<.003,"sole clears the vertical edge");
  }
}finally{await browser.close();}
