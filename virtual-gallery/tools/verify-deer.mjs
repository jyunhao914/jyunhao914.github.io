// Test the actual cloven hoof and grazing geometry across near, throttled
// and reduced-motion updates, using the same surface pack as the site.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}});
  await page.route(base+"sika-test",route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(base+"sika-test");
  const stats=await page.evaluate(async base=>{
    const T=await import(base+"vendor/three.module.js");
    const {gardenDeer}=await import(base+"garden-deer.js?v=estate174");
    const {gardenStops}=await import(base+"garden-stops.js");
    const [ex,,ez]=gardenStops.find(([id])=>id==="doves")[2];
    const root=new T.Group(),eye=new T.Vector3(),v=new T.Vector3();
    const ground=(x,z)=>-.06+.05*Math.sin(x*1.15-z*.65)+.022*Math.cos(z*2);
    const step=gardenDeer(T,root,{ground,materials:[],textures:[]});
    const herd=root.getObjectByName("garden-deer").children;
    const heads=herd.map(o=>o.getObjectByName("sika-head"));
    for(let i=0;i<200&&heads.some(h=>!h.userData.blenderSurface);i++)
      await new Promise(resolve=>setTimeout(resolve,40));
    if(heads.some(h=>!h.userData.blenderSurface))throw Error("Missing sika surface data");
    eye.set(36.4,1.35,-9.12);step(eye,0,false);
    const feet=herd.map(o=>{
      const p=o.getObjectByName("sika-legs").geometry.attributes.position;
      let start=0;
      return [17,17,18,18].map(n=>{
        // The two tapered sole centres are the final row of each
        // toe. A side dewclaw separates consecutive toes.
        const first=start+n*14+50;
        start+=n*14+162;
        return {p,first,last:null};
      });
    });
    const mouths=heads.map(h=>{
      const p=h.geometry.attributes.position,indices=[];
      for(let k=0;k<p.count;k++)if(p.getX(k)>.17&&p.getY(k)<-.039)indices.push(k);
      return indices;
    });
    let lowest=1,minSpacing=10,maxStep=0,slip=0,rests=0,eating=0,alert=0,frames=0,far=0;
    const position=herd.map(o=>o.position.clone());
    let viewGap=Infinity,bodyGap=Infinity,fawnRange=0;
    // Cover rump, chest and the moving muzzle with discs in the
    // horizontal plane. Check both separation and the angle subtended
    // by those discs at the dovecote during the opening grazing cycle.
    const landmarks=herd.map(()=>[new T.Vector3(),new T.Vector3(),new T.Vector3()]);
    let ms=0;
    for(const [fps,seconds] of [[30,12],[15,9],[60,5],[30,7]]){
      for(let n=0;n<fps*seconds;n++){
        const t=ms*.001;
        if(t>9&&t<=20)eye.set(38+2.8*Math.sin(.94*t),1.42,-14+2.7*Math.cos(.78*t));
        if(t>20)eye.set(38,1.35,t<27?-2:5);
        ms+=1000/fps;step(eye,ms,false);root.updateMatrixWorld(true);
        frames++;
        for(const [i,o] of herd.entries()){
          const h=heads[i];
          const [rump,chest,nose]=landmarks[i];
          rump.set(-.42,.74,0).applyMatrix4(o.matrixWorld);
          chest.set(.28,.74,0).applyMatrix4(o.matrixWorld);
          nose.set(.195,-.07,0).applyMatrix4(h.matrixWorld);
          for(let k=0;k<i;k++)for(const a of landmarks[i])for(const b of landmarks[k]){
            const r=.21*o.scale.x,s=.21*herd[k].scale.x;
            bodyGap=Math.min(bodyGap,Math.hypot(a.x-b.x,a.z-b.z)-r-s);
            if(t>8)continue;
            const da=Math.atan2(a.z-ez,a.x-ex),db=Math.atan2(b.z-ez,b.x-ex);
            viewGap=Math.min(viewGap,Math.abs(da-db)
              -Math.asin(r/Math.hypot(a.x-ex,a.z-ez))-Math.asin(s/Math.hypot(b.x-ex,b.z-ez)));
          }
          if(i===2)fawnRange=Math.max(fawnRange,o.position.distanceTo(herd[1].position));
          if(t>20)far++;
          alert=Math.max(alert,h.morphTargetInfluences[4],h.morphTargetInfluences[5]);
          for(let k=0;k<i;k++)minSpacing=Math.min(minSpacing,o.position.distanceTo(herd[k].position));
          maxStep=Math.max(maxStep,position[i].distanceTo(o.position));position[i].copy(o.position);
          if(h.position.y<.46){
            let gap=Infinity;
            for(const j of mouths[i]){
              h.getVertexPosition(j,v).applyMatrix4(h.matrixWorld);
              gap=Math.min(gap,v.y-ground(v.x,v.z));
            }
            lowest=Math.min(lowest,gap);
            if(gap<.062)eating++;
          }
          for(const f of feet[i]){
            const a=v.fromBufferAttribute(f.p,f.first).applyMatrix4(o.matrixWorld);
            const x=a.x,y=a.y,z=a.z;
            const low=Math.abs(y-ground(x,z))<.00008;
            const b=v.fromBufferAttribute(f.p,f.first+81).applyMatrix4(o.matrixWorld);
            if(!low||Math.abs(b.y-ground(b.x,b.z))>.00008){f.last=null;continue;}
            if(f.last){
              rests++;
              slip=Math.max(slip,f.last.distanceTo(b));
            }
            f.last=b.clone();
          }
        }
      }
    }
    const frozen=()=>herd.flatMap((o,i)=>[...o.position,...o.quaternion,...heads[i].morphTargetInfluences]);
    const pose=frozen();
    step(eye,ms+900,true);
    return {viewGap,bodyGap,fawnRange,frames,far,rests,eating,lowest,minSpacing,maxStep,slip,alert,still:frozen().every((v,i)=>v===pose[i])};
  },base);
  console.log(engine,stats);
  assert(stats.still&&stats.far>0&&stats.rests>3000&&stats.eating>40);
  assert(stats.lowest>0&&stats.lowest<.03&&stats.alert>.55);
  assert(stats.minSpacing>=1.24&&stats.maxStep<.16);
  assert(stats.slip<.001);
  assert(stats.viewGap>0&&stats.bodyGap>.04&&stats.fawnRange<5);
}finally{await browser.close();}
