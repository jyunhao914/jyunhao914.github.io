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
    const {geometry:crown,material}=root.getObjectByName("woodland-canopy");
    // Loading the distant boughs after the first frame must not swap
    // out the short shoots on the entrance trees.
    const canvas=material.map.image,ctx=canvas.getContext("2d");
    const w=canvas.width/3,h=canvas.height/2;
    const tipsData=()=>ctx.getImageData(w,0,w,h).data;
    const first=tipsData(),old=ctx.getImageData(0,0,w,h).data;
    const {paintFlora}=await import("./flora-atlas.js");
    await new Promise((resolve,reject)=>{
      const limit=setTimeout(()=>reject(Error("missing scanned foliage")),7000);
      paintFlora(material.map,"bough",()=>{clearTimeout(limit);resolve();});
    });
    const next=tipsData(),scan=ctx.getImageData(0,0,w,h).data;
    // Canvas backing stores may round RGB by a level on readback.
    // Alpha carries the cutout for both the shadow and colour passes.
    for(let i=3;i<next.length;i+=4)
      if(next[i]!==first[i])throw Error("oak tip silhouette changed during scan");
    if(scan.every((v,i)=>v===old[i]))throw Error("missing mature boughs");
    const cover=[0,0],sprays=[0,0];
    for(let i=3;i<next.length;i+=4)if(next[i]>=255*material.alphaTest)
      cover[Number(((i>>2)%w)>=w/2)]+=2/(w*h);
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
      const u=uv.getX(i)*3;
      if(u>1 && u<2){
        if(uv.getY(i)<.5)throw Error("broadleaf shoot uses cypress needles");
        const cell=Math.floor(u*2);
        for(let m=i-1;m<=j+1;m++){
          if(Math.floor(uv.getX(m)*6)!==cell)throw Error("open shoots cross atlas gutter");
        }
        sprays[cell-2]++;
      }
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
    return {trees,sprays,cover,batches:root.children.length,high:lengths.length,forks,p90,p99};
  });
  console.log(engine,report);
  assert.deepEqual(report.trees,[[11.05,8.85],[-11.42,9.36],[-10.15,15.64]]);
  assert.equal(report.batches,3);
  assert(report.sprays.every(n=>n>500));
  assert(report.cover.every(c=>c>.17 && c<.46));
  assert(report.forks>500);
  assert(report.p90<.6 && report.p99<.85);
}finally{await browser.close();}
