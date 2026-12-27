// node tools/verify-fronds.mjs <gallery base URL> [chromium|webkit]
// Inspect real leaf/shaft junctions in the visitor geometry. A gust must
// not detach opposing leaflets, even when the frond arches downwards.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  await page.goto(new URL("exhibitions.json",base).href);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {plantBanks}=await import("./forecourt.js");
    const root=new T.Group(),textures=[],materials=[];
    const start=performance.now();
    const roots=plantBanks(T,root,materials,{},()=>0,[],{},textures,[]);
    const build=Math.round(performance.now()-start);
    let pairs=0,runs=0,faces=0,gap=0,windGap=0,smallest=1,largest=0,up=0,down=0;
    const centre=new T.Vector3(),joint=new T.Vector3(),tip=new T.Vector3(),normal=new T.Vector3();
    for(const mesh of root.children){
      const {geometry}=mesh;
      faces+=geometry.index.count/3;
      const {position:p,uv,bend,normal:n}=geometry.attributes;
      const rib=i=>Math.abs(uv.getX(i)-.5)<1e-6 && Math.abs(uv.getY(i)-.88)<1e-6;
      for(let i=0;i+15<p.count;i++){
        // Two edges of the central axis followed by the opposing pinnae.
        if(!rib(i)||!rib(i+1)||rib(i+2))continue;
        if(i>=2&&rib(i-2))runs++;
        centre.fromBufferAttribute(p,i).lerp(joint.fromBufferAttribute(p,i+1),.5);
        for(const base of [i+2,i+9]){
          joint.fromBufferAttribute(p,base);
          tip.fromBufferAttribute(p,base+6);
          gap=Math.max(gap,centre.distanceTo(joint));
          windGap=Math.max(windGap,Math.abs(bend.getX(base)-bend.getX(i)),Math.abs(bend.getX(base)-bend.getX(i+1)));
          if(bend.getX(base)>=bend.getX(base+6))throw Error("Rigid tip");
          const d=tip.distanceTo(joint);
          smallest=Math.min(smallest,d);largest=Math.max(largest,d);
          if(tip.y>joint.y+.004)up++;
          if(tip.y<joint.y-.004)down++;
          for(let k=base;k<base+7;k++){
            const length=normal.fromBufferAttribute(n,k).length();
            if(!(Math.abs(1-length)<.0001))throw Error("Invalid pinna normal");
          }
        }
        pairs++;i+=15;
      }
      mesh.geometry.dispose();
    }
    for(const resource of [...materials,...textures])resource.dispose();
    return {build,roots:roots.length,faces,runs,pairs,smallest,largest,gap,windGap,up,down};
  });
  console.log(engine,result);
  assert(result.runs>100 && result.pairs>1000 && result.up>300 && result.down>300);
  assert(result.smallest>.002 && result.largest<.35);
  assert(result.gap<.000002 && result.windGap===0);
}finally{await browser.close();}
