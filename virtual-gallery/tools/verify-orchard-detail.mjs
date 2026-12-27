// node tools/verify-orchard-detail.mjs <gallery URL> [chromium|webkit]
// Keep the distant survey, live picks and queued row refinements in sync.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const url=new URL("orchard-detail-test",base);
  await page.route(url.href,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(url.href);
  await page.clock.setFixedTime(new Date("2026-12-25T10:40:00+08:00"));
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gardenOrchard}=await import("./garden-orchard.js");
    const root=new T.Group();
    root.position.z=5.9;
    const kit={barriers:[],ground:()=>0,materials:[],textures:[],daylight:{uniforms:{}}};
    const now=Date.now(),id="orchard-grape-0";
    sessionStorage.setItem("virtual-gallery.harvest.v1",JSON.stringify({count:1,times:{[id]:now}}));
    const begin=performance.now();
    const {frame,harvest}=gardenOrchard(T,root,kit);
    const elapsed=Math.round(performance.now()-begin);
    const rows=root.getObjectByName("garden-orchard").children;
    const blockers=JSON.stringify(kit.barriers);
    const snapshot=()=>rows.flatMap(row=>row.userData.fruits.map(f=>[f.id,...f.anchor.toArray()]));
    const survey=snapshot();
    const meshes=rows.map(row=>row.geometry);
    const sizes=()=>rows.map(row=>row.geometry.index.count/3);
    const total=()=>sizes().reduce((a,b)=>a+b,0);
    const initial=total();
    frame(new T.Vector3(0,15,0),0,false);
    if(total()!==initial)throw Error("Distant view built close-up fruit");
    // Exercise an arbitrary visit order. Stepping between neighbouring beds
    // should neither refresh the rest of the orchard nor create extra meshes.
    for(const k of [8,0,2,4,1,6,9,7,3,5]){
      const prev=sizes(),row=rows[k];
      frame(row.getWorldPosition(new T.Vector3()),0,false);
      if(sizes().some((n,i)=>i===k?n<=prev[i]:n!==prev[i]))
        throw Error("Wrong row changed at "+row.name);
      const {geometry:g,userData:{fruits}}=row;
      if(g!==meshes[k])throw Error("Lost shared shadow geometry");
      const p=g.attributes.position;
      if(g.index.array.some(i=>i>=p.count) || Object.values(g.attributes).some(a=>
        a.count!==p.count||!a.array.every(Number.isFinite)))throw Error("Invalid buffer "+row.name);
      if(fruits.some(f=>f.first<0||f.end<=f.first||f.end>p.count||f.box.isEmpty()))
        throw Error("Missing picking range in "+row.name);
      if(k===8){
        const f=harvest.last;
        if(f!==fruits[0]||f.size!==0||f.base.length!==3*(f.end-f.first))throw Error("Lost growing bunch");
        const point=new T.Vector3();
        for(let i=f.first;i<f.end;i++){
          if(point.fromBufferAttribute(p,i).distanceTo(f.anchor)>.00001)throw Error("Picked fruit reappeared");
        }
        const ripe=f.base;
        harvest.update(now+30000);
        if(f.size!==1||ripe.some((v,i)=>v!==p.array[3*f.first+i]))throw Error("Regrowth changed shape");
      }
    }
    const detailed=total();
    const banana=rows[0].userData.fruits[0];
    harvest.collect(banana.id,new T.PerspectiveCamera());
    for(let i=0;i<rows.length;i++){
      const prev=sizes();
      frame(new T.Vector3(0,15,0));
      if(sizes().filter((n,k)=>n<prev[k]).length!==1)throw Error("Expected a single row to retire");
    }
    if(total()!==initial||banana.size!==0)throw Error("Failed to retire distant rows or preserve a pick");
    frame(rows[0].getWorldPosition(new T.Vector3()));
    if(banana.size!==0||banana.base.length!==3*(banana.end-banana.first))throw Error("Lost pick on return");
    if(JSON.stringify(survey)!==JSON.stringify(snapshot())||JSON.stringify(kit.barriers)!==blockers)
      throw Error("Changed plant layout or barriers");
    return {elapsed,initial,detailed,fruits:survey.length,barriers:kit.barriers.length};
  });
  assert.equal(result.fruits,859);
  assert.equal(result.barriers,59);
  assert(result.initial*3<result.detailed);
  console.log(engine,result);
}finally{await browser.close();}
