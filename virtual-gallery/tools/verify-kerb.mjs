// Sample the real forepaw controller independently of the mesh. Vary the
// phase of the edge relative to the stride, including a sharp 89 mm drop.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("kerb-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
  await page.goto(url);
  const data=await page.evaluate(async()=>{
    const {catGait}=await import("./cat-gait.js?v=landing154");
    const results=[];
    for(const surface of ["kerb","riser","grade","gravel"])for(const fps of [15,30,60]){
      let count=0,peak=0,sum=0,contact=0;
      for(const speed of [.39,.54,.69,.84,.99,1.14,1.29,1.44])for(let line=0;line<10;line++){
        const root={position:{x:0,y:0,z:0},rotation:{y:0}};
        const edge=1.3+line*.025;
        const floor=(x,z)=>{
          const u=z-edge+.27*x;
          if(surface==="riser")return u>0?-.09:-.001;
          if(surface==="grade")return -.001-.089*Math.max(0,Math.min(1,u/.45));
          if(surface==="gravel")return u>0?(u>.09?-.09:-.057+Math.sin(z*169+3*x)*.007):-.001;
          return z>edge?(z>1.39+line*.025?-.09:-.055):-.001;
        };
        const gait=catGait(root);
        gait.step(0,true,floor);
        const prev=gait.feet.map(f=>f.y);
        let maxDrop=0,landed=0;
        const last=Math.ceil(2.1*fps/speed);
        for(let i=1;i<=last+fps;i++){
          if(i<=last)root.position.z=i*speed/fps;
          gait.step(i/fps,false,floor);
          if(!gait.feet[0].planted&&!gait.feet[1].planted)throw Error("Lost both front supports");
          for(let k=0;k<2;k++){
            const f=gait.feet[k],d=(prev[k]-f.y)*1000;
            if(f.landing!=null&&(f.planted||f.lift<=0||f.y<=f.landing))throw Error("Loaded before contact");
            if(root.position.z>edge-.30&&root.position.z<edge+.36){
              maxDrop=Math.max(maxDrop,d);
              if(f.planted)landed=Math.max(landed,d);
            }
            prev[k]=f.y;
          }
        }
        if(!gait.feet.every(f=>f.planted&&f.lift===0))throw Error("Unsettled stance");
        count++;peak=Math.max(peak,maxDrop);sum+=maxDrop;contact+=landed;
      }
      results.push({surface,fps,count,peak,mean:sum/count,landing:contact/count});
    }
    return results;
  });
  console.log(JSON.stringify({engine,data}));
  for(const row of data){
    assert.equal(row.count,80);
    assert(row.peak>0&&row.peak*row.fps<2100,"A single forepaw drop exceeded 2.1 m/s");
    if(row.fps===60)assert(row.landing<14&&row.mean<26,"High-rate touchdown");
  }
}finally{await browser.close();}
