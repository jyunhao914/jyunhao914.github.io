// Run with the public gallery base URL and chromium or webkit. Advance
// the live animal rigs deterministically against the rendered meadow.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1140,height:720}});
  await page.route("**/ridge-life.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("=ridgeHerds(T,habitat,materials,surface);",
      "$&window.ridgeSample={T,land,habitat,garden,update,surface};").replace("update(still?0:dt,time);","");
    await route.fulfill({response,body});
  });
  await page.goto(base+"?modules=source&entry=grounds",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.ridgeSample);
  const stats=await page.evaluate(()=>{
    const {T,land,habitat,garden,update,surface}=window.ridgeSample;
    const pair=land[0].family.animals;
    const crowns=habitat.children.filter(o=>o.name.startsWith("cycad-browse-"));
    const rows=crowns.map(mesh=>{
      const a=pair[Number(mesh.name.split("-")[2])],head=a.root.children[0],jaw=head.children[0];
      const point=new T.Vector3(),outer=point.clone(),lower=point.clone(),previous=point.clone(),prev=point.clone();
      const d={samples:0,maxSlip:0,maxFollow:0,maxJaw:0,release:0,deep:0,small:Infinity,peak:0,jump:0};
      // After 37 trunk sections of 14 vertices, the first new frond
      // has twelve vertices per node. Average the two margins of its tip.
      const tip=37*14+(a.index?14:18)*12;
      return {mesh,a,head,jaw,d,tip,point,outer,lower,previous,prev};
    });
    for(let i=1;i<=87*30;i++){
      update(1/30,i/30);
      for(const {mesh,a,head,jaw,d,tip,point,outer,lower,previous,prev} of rows){
        mesh.getVertexPosition(tip,point);
        mesh.getVertexPosition(tip+1,outer);
        point.lerp(outer,.5);
        lower.set(.985,-.093,0).applyQuaternion(jaw.quaternion).add(jaw.position);
        outer.set(1.23,-.361,0).lerp(lower,.49).applyQuaternion(head.quaternion).add(head.position)
          .multiply(a.root.scale).applyQuaternion(a.root.quaternion).add(a.root.position).sub(mesh.position);
        const distance=outer.distanceTo(point);
        if(i>1){
          d.maxFollow=Math.max(d.maxFollow,previous.distanceTo(point));
          d.jump=Math.max(d.jump,prev.distanceTo(outer)/a.scale);
        }
        prev.copy(outer);
        previous.copy(point);
        d.deep=Math.max(d.deep,-point.y);
        d.peak=Math.max(d.peak,a.motion.feed);
        if(a.motion.feed>.936&&outer.length()<6&&jaw.rotation.z>-.057){
          d.samples++;
          d.maxSlip=Math.max(d.maxSlip,distance);
          d.small=Math.min(d.small,distance);
          d.maxJaw=Math.max(d.maxJaw,-jaw.rotation.z);
        }
        if(a.motion.walk>.8&&i>30)d.release=Math.max(d.release,Math.abs(point.y));
      }
    }
    return rows.map(({d})=>d);
  });
  console.log(engine,stats);
  assert.equal(stats.length,4);
  for(const d of stats){
    assert.ok(d.samples>=5,"no sustained closure on a frond");
    assert.ok(d.maxSlip<.002,"closed jaws lose the frond");
    assert.ok(d.maxFollow<.24,"frond jumps between frames");
    assert.ok(d.release<.002,"frond follows animal after release");
    assert.ok(d.jump<.45,"neck jumps during approach");
  }
}finally{await browser.close();}
