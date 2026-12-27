// Run with the public gallery base URL and chromium or webkit. Advance
// the live animal rigs deterministically against the rendered meadow.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1140,height:720}});
  page.setDefaultTimeout(60000);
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
    const point=new T.Vector3(),group=land.filter(a=>a.stance<.6);
    const data=group.map(a=>{
      const feet=Array.from({length:2},(_,i)=>{
        const leg=a.root.children[i+1];
        const attr=leg.geometry.attributes.position,pads=[];
        for(let k=0;k<attr.count;k++){
          if(attr.getY(k)<.024*a.stride/a.scale){
            pads.push({k,p:point.clone(),h:Infinity});
          }
        }
        return {leg,pads};
      });
      return {a,feet,metrics:{kind:a.id,index:a.index,stretch:0,travel:0,slide:0,depth:0,minSupport:4,contacts:0}};
    });
    for(let i=1;i<=87*30;i++){
      update(1/30,i/30);
      for(const {a,feet,metrics:d} of data){
        a.root.updateWorldMatrix(true,true);
        let support=0;
        for(const {leg,pads} of feet){
          // Each bone should rotate without changing length. A missed
          // step on the outside of a turn stretches the short juvenile
          // legs even when both the feet and shoulder seams look fine.
          const w=leg.morphTargetInfluences;
          for(const j of [0,2,4]){
            const extension=Math.hypot(1+w[j],w[j+1])-1;
            d.stretch=Math.max(d.stretch,Math.abs(extension));
          }
          let low=Infinity;
          for(const q of pads){
            // Follow each vertex independently, after all morphs and
            // transforms. Measure horizontal drift at the ground only.
            leg.getVertexPosition(q.k,point).applyMatrix4(leg.matrixWorld);
            const h=point.y-surface(point.x,point.z-garden.position.z);
            low=Math.min(low,h);
            const step=Math.hypot(point.x-q.p.x,point.z-q.p.z);
            if(q.h<Infinity)d.travel=Math.max(d.travel,step);
            if(Math.max(h,q.h)<.006){
              d.slide=Math.max(d.slide,step);
              d.contacts++;
            }
            q.h=h;q.p.copy(point);
          }
          d.depth=Math.max(d.depth,-low);
          if(low<.004)support++;
        }
        d.minSupport=Math.min(d.minSupport,support);
      }
    }
    return data.map(({metrics})=>metrics);
  });
  console.log(engine,stats);
  assert.equal(stats.length,9);
  for(const m of stats){
    assert.ok(m.stretch<.0001,"biped leg extended beyond reach");
    assert.ok(m.contacts>10000);
    assert.ok(m.slide<.002,"toe slips while in contact");
    assert.ok(m.depth<.003,"foot intersects terrain");
    assert.ok(m.travel<.3,"foot jumps during swing");
    assert.ok(m.minSupport>=1,"not enough grounded feet");
  }
}finally{await browser.close();}
