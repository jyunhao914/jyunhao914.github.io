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
    const rex=land.find(a=>a.id==="tyrannosaurus");
    const hide=rex.root.children[0],p=hide.geometry.attributes.position;
    const v=new T.Vector3(),w=new T.Vector3();
    const landmark=(x,y,z)=>{
      const at=new T.Vector3(x,y,z);
      let key=-1,best=Infinity;
      for(let i=0;i<p.count;i++){
        const d=v.fromBufferAttribute(p,i).distanceTo(at);
        if(d<best){best=d;key=i;}
      }
      return key;
    };
    // A point on the snout, two sides of the orbital arch, the chin
    // and the back of the mandible. Measure in the actual morph mesh,
    // independent of the animal's translation on the meadow.
    const nose=landmark(4.93,3.99,.079),left=landmark(3.58,4.13,-.42);
    const right=landmark(3.58,4.13,.42),tip=landmark(4.87,3.503,.11);
    const hinge=landmark(3.539,3.274,.351);
    const pairs=[[nose,left],[nose,right],[left,right],[tip,hinge]].map(([a,b])=>{
      const length=v.fromBufferAttribute(p,a).distanceTo(w.fromBufferAttribute(p,b));
      if(length<.45)throw Error("missing skull landmarks");
      return {a,b,length};
    });
    const paused=()=>[...hide.morphTargetInfluences];
    const result={skull:0,jaw:0,gape:0,rest:Infinity,turn:0,lean:0,swaps:0,lag:0};
    let side=0;
    for(let k=1;k<=1500;k++){
      const t=k/30;
      if([74,214,433,727,893,1053,1319].includes(k))rex.called=t;
      update(1/30,t);
      for(const {a,b,length} of pairs){
        hide.getVertexPosition(a,v);hide.getVertexPosition(b,w);
        const key=a===tip?"jaw":"skull";
        result[key]=Math.max(result[key],Math.abs(v.distanceTo(w)-length));
      }
      hide.getVertexPosition(nose,v);hide.getVertexPosition(tip,w);
      result.gape=Math.max(result.gape,v.distanceTo(w));
      result.rest=Math.min(result.rest,v.distanceTo(w));
      const m=rex.motion;
      result.turn=Math.max(result.turn,Math.abs(m.curve));
      result.lean=Math.max(result.lean,Math.abs(hide.position.z));
      result.lag=Math.max(result.lag,Math.abs(m.tail-m.tip));
      const planted=Math.sign(m.balance);
      if(planted!==side){side=planted;result.swaps++;}
    }
    const pose=paused();
    update(0,50);
    result.still=paused().every((v,i)=>Math.abs(v-pose[i])<1e-6);
    return result;
  });
  console.log(engine,stats);
  assert.ok(stats.skull<.0001&&stats.jaw<.0001,"skull stretched while turning");
  assert.ok(stats.gape-stats.rest>.46,"jaw did not open on cue");
  assert.ok(stats.turn>.6&&stats.lean>.18&&stats.swaps>10&&stats.lag>.09&&stats.still);
}finally{await browser.close();}
