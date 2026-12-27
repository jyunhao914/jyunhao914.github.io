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
    const {T,land,garden,update,surface}=window.ridgeSample;
    const point=new T.Vector3();
    const rigs=land.filter(a=>a.id==="brachiosaurus").map(a=>{
      const feet=[];
      a.root.traverse(leg=>{
        if(!leg.name.startsWith("brachiosaurus-leg-"))return;
        const p=leg.geometry.attributes.position,pads=[];
        for(let k=0;k<p.count;k++)if(p.getY(k)<.101)pads.push({k,prev:point.clone(),h:Infinity});
        feet.push({leg,pads});
      });
      return {a,feet,result:{scale:a.scale,legs:feet.length,contacts:0,rest:0,reach:0,drift:0,sink:0,bearing:4}};
    });
    // Group consecutive triangles into boxes, keeping every posed
    // vertex. Disjoint boxes guarantee disjoint geometry. Refine only
    // overlapping pairs, down to individual triangle bounds.
    function bounds(obj,tail=false){
      const p=obj.geometry.attributes.position,idx=obj.geometry.index.array;
      const groups=[],points=Array.from({length:p.count},()=>new T.Vector3());
      const keys=new Set();
      for(let j=0;j<idx.length;j+=3){
        const x=idx[j],y=idx[j+1],z=idx[j+2];
        if(tail&&Math.min(p.getX(x),p.getX(y),p.getX(z))> -3.8)continue;
        keys.add(x);keys.add(y);keys.add(z);
        let g=groups.at(-1);
        if(!g||g.rows.length>=48)groups.push(g={box:new T.Box3(),rows:[]});
        g.rows.push({a:points[x],b:points[y],c:points[z]});
      }
      const box=new T.Box3();
      return {box,groups,pose(){
        box.makeEmpty();
        for(const k of keys)box.expandByPoint(obj.getVertexPosition(k,points[k]).applyMatrix4(obj.matrixWorld));
        for(const g of groups){
          g.box.makeEmpty();
          for(const r of g.rows)g.box.expandByPoint(r.a).expandByPoint(r.b).expandByPoint(r.c);
        }
      }};
    }
    const tail=bounds(rigs[0].a.root.getObjectByName("brachiosaurus-hide"),true);
    const calf=[];
    rigs[1].a.root.traverse(m=>{if(m.isMesh)calf.push(bounds(m));});
    const boxA=new T.Box3(),boxB=new T.Box3();
    function narrow(a,b){
      for(const x of a.rows){
        boxA.makeEmpty().expandByPoint(x.a).expandByPoint(x.b).expandByPoint(x.c);
        if(!boxA.intersectsBox(b.box))continue;
        for(const y of b.rows){
          boxB.makeEmpty().expandByPoint(y.a).expandByPoint(y.b).expandByPoint(y.c);
          if(boxA.intersectsBox(boxB))return true;
        }
      }
      return false;
    }
    function checkTail(i){
      tail.pose();
      for(const part of calf){
        part.pose();
        if(!part.box.intersectsBox(tail.box))continue;
        for(const a of tail.groups){
          if(!a.box.intersectsBox(part.box))continue;
          for(const b of part.groups)if(a.box.intersectsBox(b.box)&&narrow(a,b))throw Error("Adult tail reaches calf at frame "+i);
        }
      }
    }
    // The calf follows the long outside curve. The old ankle drift
    // accumulated over multiple steps and peaked near the second stop.
    // Repeat with coalesced frames as on a busy phone.
    let time=0;
    for(let i=1;i<=4300;i++){
      const dt=i<=3050?1/30:i%6===0?.12:.068+Math.sin(i)*.033;
      time+=dt;
      update(dt,time);
      for(const {a,feet,result:d} of rigs){
        a.root.updateWorldMatrix(true,true);
        let bearing=0;
        for(const {leg,pads} of feet){
          // First three relative morphs take the complete, rigid sole
          // from its neutral offset to the articulated ankle target.
          const w=leg.morphTargetInfluences;
          d.reach=Math.max(d.reach,a.scale*Math.hypot(w[0],w[1],w[2]));
          let low=Infinity;
          for(const p of pads){
            leg.getVertexPosition(p.k,point).applyMatrix4(leg.matrixWorld);
            const h=point.y-surface(point.x,point.z-garden.position.z);
            low=Math.min(low,h);
            if(Math.max(h,p.h)<.005){
              d.contacts++;
              d.drift=Math.max(d.drift,Math.hypot(point.x-p.prev.x,point.z-p.prev.z));
            }
            p.h=h;
            p.prev.copy(point);
          }
          if(low<.005)bearing++;
          d.sink=Math.max(d.sink,-low);
        }
        d.bearing=Math.min(d.bearing,bearing);
        if(!a.motion.walk&&bearing===4)d.rest++;
      }
      // Check every pose around the previous shoulder strike.
      if(i%12===0||Math.abs(i-2431)<=65)checkTail(i);
    }
    return rigs.map(r=>r.result);
  });
  console.log(engine,stats);
  assert.equal(stats.length,2,"missing the adult or its calf");
  for(const d of stats){
    assert.equal(d.legs,4);
    assert.ok(d.contacts>1000 && d.rest>90,"missing pad contacts or feeding stops");
    assert.ok(d.bearing>=2 && d.sink<.003,"floating footfall or buried sole");
    assert.ok(d.drift<.002,"planted toe sliding across the ground");
    assert.ok(d.reach<1.65*d.scale,"ankle left behind on an outside bend");
  }
}finally{await browser.close();}
