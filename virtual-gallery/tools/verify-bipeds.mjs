// With the public gallery URL and chromium or webkit, follow a minute
// of walking, turning and feeding on the real meadow and its riverbanks.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1140,height:720}});
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  page.on("console",m=>{
    if(/GL_INVALID|WebGL: INVALID|Shader Error|framebuffer incomplete/i.test(m.text()))
      errors.push(m.text().slice(0,360));
  });
  await page.route("**/ridge-life.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("=ridgeHerds(T,habitat,materials,surface);",
      "$&window.sample={T,land,habitat,garden,update,surface};").replace("update(still?0:dt,time);","");
    await route.fulfill({response,body});
  });
  await page.goto(base+"?modules=source&entry=grounds&view=ridge",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.sample&&!document.querySelector(".garden-opening"));
  const stats=await page.evaluate(()=>{
    const {T,land,habitat,garden,update,surface}=window.sample;
    const probe=new T.Vector3(),other=new T.Vector3(),feet=[],byKind={};
    const gap=p=>p.y-surface(p.x,p.z-garden.position.z);
    for(const a of land){
      if(!["tyrannosaurus","dilophosaurus","parasaurolophus","deinonychus"].includes(a.id))continue;
      const stats=byKind[a.id]??={planted:0,seam:0,depth:0,air:0,slip:0,recovery:0,fold:0,stretch:0};
      for(const [i,leg] of a.root.children.slice(1).entries()){
        // Pick both ends of the loaded sole by their bind coordinates.
        const p=leg.geometry.attributes.position,pads=[];
        for(let j=0;j<p.count;j++)if(p.getY(j)<a.stride/a.scale*.022)pads.push(j);
        const tip=pads.reduce((j,k)=>p.getX(j)>p.getX(k)?j:k);
        const ball=pads.reduce((j,k)=>p.getX(j)<p.getX(k)?j:k);
        feet.push({a,leg,stats,pads,tip,ball,bias:i*.5});
      }
    }
    for(let k=1;k<=1800;k++){
      update(1/30,k/30);
      if(k%3)continue;
      habitat.updateWorldMatrix(true,true);
      for(const f of feet){
        const {a,leg,bias,pads,tip,ball,stats:s}=f;
        const phase=(a.motion.phase+bias)%1;
        if(k%30===0){
          const joint=leg.userData.skinJoints[0];
          for(const [i,idx] of joint.rim.entries()){
            leg.getVertexPosition(joint.start+i,probe).applyMatrix4(leg.matrixWorld);
            a.root.children[0].getVertexPosition(idx,other).applyMatrix4(a.root.children[0].matrixWorld);
            s.seam=Math.max(s.seam,probe.distanceTo(other));
          }
        }
        // The three link pairs encode cos(angle)-1 and sin(angle).
        // A non-unit vector means the limb changed length to reach a step.
        const w=leg.morphTargetInfluences;
        for(const j of [0,2,4])s.stretch=Math.max(s.stretch,Math.abs(Math.hypot(1+w[j],w[j+1])-1));
        let clearance=Infinity;
        for(const i of pads){
          leg.getVertexPosition(i,probe).applyMatrix4(leg.matrixWorld);
          clearance=Math.min(clearance,gap(probe));
        }
        s.depth=Math.max(s.depth,-clearance);
        leg.getVertexPosition(tip,probe).applyMatrix4(leg.matrixWorld);
        if(phase<=a.stance){
          s.planted++;
          s.air=Math.max(s.air,clearance);
          if(f.last!==undefined&&phase>f.last)s.slip=Math.max(s.slip,probe.distanceTo(f.point));
          f.point??=new T.Vector3();
          f.point.copy(probe);
          f.last=phase;
        }else{
          f.last=undefined;
          if(a.motion.walk>.95&&phase>=.67&&phase<.78){
            leg.getVertexPosition(ball,other).applyMatrix4(leg.matrixWorld);
            s.recovery++;
            s.fold+=(gap(other)-gap(probe))/a.stride;
          }
        }
      }
    }
    for(const s of Object.values(byKind))s.fold/=s.recovery;
    return byKind;
  });
  console.log(engine,stats);
  assert.deepEqual(errors,[]);
  assert.equal(Object.keys(stats).length,4);
  for(const [name,s] of Object.entries(stats)){
    assert.ok(s.planted>0&&s.recovery>0,name+" gait sample");
    assert.ok(s.seam<.0001&&s.stretch<.0001,name+" hip and bone lengths");
    assert.ok(s.depth<.003&&s.air<.001&&s.slip<.002,name+" planted toes");
    assert.ok(s.fold>.07&&s.fold<.18,name+" toe flexion during recovery");
  }
}finally{await browser.close();}
