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
    const point=new T.Vector3(),pair=land[0].family.animals;
    const plants=habitat.children.filter(o=>o.name.startsWith("cycad-browse-"));
    const bends=plants.map(()=>0);
    const data=pair.map(a=>{
      const feet=Array.from({length:4},(_,i)=>{
        const leg=a.root.getObjectByName("brachiosaurus-leg-"+i);
        const attr=leg.geometry.attributes.position,pads=[];
        for(let k=0;k<attr.count;k++){
          if(attr.getY(k)<.07)pads.push({k,p:point.clone(),h:Infinity});
        }
        return {leg,pads};
      });
      return {a,feet,metrics:{travel:0,slide:0,depth:0,minSupport:4,contacts:0}};
    });
    for(let i=1;i<=87*30;i++){
      update(1/30,i/30);
      plants.forEach((o,j)=>bends[j]=Math.max(bends[j],o.morphTargetInfluences[0]));
      for(const {a,feet,metrics:d} of data){
        a.root.updateWorldMatrix(true,true);
        let support=0;
        for(const {leg,pads} of feet){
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
    return {pair:data.map(({metrics})=>metrics),bends};
  });
  console.log(engine,stats);
  assert.equal(stats.pair.length,2);
  for(const m of stats.pair){
    assert.ok(m.contacts>10000);
    assert.ok(m.slide<.005,"toe slips while in contact");
    assert.ok(m.depth<.003,"foot intersects terrain");
    assert.ok(m.travel<.25,"foot jumps during swing");
    assert.ok(m.minSupport>=2,"not enough grounded feet");
  }
  assert.equal(stats.bends.length,4);
  assert.ok(stats.bends.every(w=>w>.2),"each browsing stop must bend its frond");
}finally{await browser.close();}
