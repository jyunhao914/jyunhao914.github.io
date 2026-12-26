// Measure planted metre lengths and branch angles directly, independent
// of camera position, mip level, season and the current wind field.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=await (mobile?webkit.launch():chromium.launch({channel:"chrome"}));
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("canopy-forks",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(url);
  const report=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {treeBuilder}=await import("./grove.js");
    const root=new T.Group(),materials=[];
    const kit=treeBuilder(T,root,materials,{uniforms:{}},null);
    for(let i=1;i<=5;i++)kit.plant(i*7,0,9,8,3.8,"oak",3);
    kit.finish();
    const g=root.getObjectByName("woodland-canopy").geometry;
    const {position,bend,normal}=g.attributes;
    const shoots=new Map(),lengths=[];
    let forks=0;
    // A six-vertex spray starts and ends on its central stem. Lateral
    // pairs must agree at their attachment even after wind animation.
    for(let i=1;i<position.count;i+=6){
      const origin=new T.Vector3().fromBufferAttribute(position,i);
      const direction=new T.Vector3().fromBufferAttribute(position,i+3).sub(origin);
      const key=origin.toArray().join(",");
      const weight=bend.getX(i);
      lengths.push(direction.length());
      direction.normalize();
      const older=shoots.get(key);
      if(older){
        if(older.weight!==weight)throw Error("gust can separate fork");
        if(older.direction.dot(direction)<.86)forks++;
      }else shoots.set(key,{direction,weight});
    }
    let min=1,max=1;
    for(let i=0;i<normal.count;i++){
      const d=Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i));
      min=Math.min(min,d);max=Math.max(max,d);
    }
    lengths.sort((a,b)=>a-b);
    for(const m of materials)m.dispose();
    root.traverse(o=>o.geometry?.dispose());
    return {forks,sprays:lengths.length,p90:lengths[Math.floor(lengths.length*.9)],min,max};
  });
  console.log(engine,report);
  assert(report.forks>300 && report.p90<1.45);
  assert(report.min>.99 && report.max<1.01);
}finally{await browser.close();}
