// Measure the actual three forecourt specimens, including the overhanging
// willow shoots. Independent of the camera distance or shader draw order.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=await (mobile?webkit.launch():chromium.launch({channel:"chrome"}));
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("entry-canopy",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(url);
  const report=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {parkTrees}=await import("./park-life.js");
    const root=new T.Group(),materials=[],trees=[];
    parkTrees(T,root,materials,{uniforms:{}},null,(x,z)=>trees.push([x,z]));
    const crown=root.getObjectByName("woodland-canopy").geometry;
    const {position:p,bend,normal,uv}=crown.attributes;
    const axes=new Map(),tips=[],lengths=[];
    // Each pair of sheets shares a stem. Scan the central vertex of
    // its first and last row by looking for the next atlas boundary.
    for(let i=1;i<p.count;){
      let j=i+3;
      while(j+3<p.count && uv.getY(j+3)-uv.getY(j)>.15)j+=3;
      const a=new T.Vector3().fromBufferAttribute(p,i);
      const b=new T.Vector3().fromBufferAttribute(p,j);
      if(a.y>4.6)lengths.push(a.distanceTo(b));
      if(bend.getX(j)<.999)tips.push(j);
      const key=a.toArray().join(",");
      if(!axes.has(key))axes.set(key,[]);
      axes.get(key).push(i);
      i=j+3;
    }
    let forks=0;
    for(const j of tips){
      const point=new T.Vector3().fromBufferAttribute(p,j);
      const children=axes.get(point.toArray().join(",")) || [];
      if(children.length<2)throw Error("unattached distal fork");
      for(const i of children)
        if(bend.getX(i)!==bend.getX(j))throw Error("wind can separate the fork");
      if(point.y>4.6)forks++;
    }
    for(let i=0;i<p.count;i++){
      const len=new T.Vector3().fromBufferAttribute(normal,i).length();
      if(!(Math.abs(1-len)<.01))throw Error("invalid cluster normal");
    }
    lengths.sort((a,b)=>a-b);
    const p90=lengths[Math.floor(lengths.length*.9)],p99=lengths[Math.floor(lengths.length*.99)];
    for(const m of materials)m.dispose();
    root.traverse(o=>o.geometry?.dispose());
    return {trees,batches:root.children.length,high:lengths.length,forks,p90,p99};
  });
  console.log(engine,report);
  assert.deepEqual(report.trees,[[11.05,8.85],[-11.42,9.36],[-10.15,15.64]]);
  assert.equal(report.batches,3);
  assert(report.forks>500);
  assert(report.p90<.6 && report.p99<.85);
}finally{await browser.close();}
