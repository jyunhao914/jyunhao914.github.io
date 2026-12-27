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
    const point=new T.Vector3(),other=new T.Vector3();
    let wrong=0,edges=0,seam=0,low=Infinity,high=0,samples=0;
    const grazers=[],sockets=[];
    for(const animal of land){
      const {root,id}=animal;
      if(!animal.reach||id==="parasaurolophus")continue;
      if(id!=="brachiosaurus")grazers.push(root.getObjectByName(id+"-jaw"));
      const torso=root.children.find(o=>o.userData.spineGrid);
      for(const leg of root.children)for(const joint of leg.userData.skinJoints||[]){
        sockets.push({leg,torso,joint});
        if(animal.index)continue;
        // Every edge where the original leg meets the shoulder must
        // be traversed once per direction. Merge duplicate UV endpoints.
        const {base,cut,pitch,sides}=joint,start=base+cut*pitch;
        const idx=leg.geometry.index.array;
        const counts=new Int16Array(sides),balance=new Int16Array(sides);
        for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
          const u=idx[i+j]-start,v=idx[i+(j+1)%3]-start;
          if(u<0||v<0||u>=pitch||v>=pitch)continue;
          const forward=(u+1)%sides===v%sides,k=(forward?u:v)%sides;
          counts[k]++;balance[k]+=forward?1:-1;
        }
        for(let k=0;k<sides;k++){
          edges++;
          if(counts[k]!==2||balance[k]!==0)wrong++;
        }
      }
    }
    for(let i=1;i<=2100;i++){
      update(1/30,i/30);
      if(i%3)continue;
      habitat.updateWorldMatrix(true,true);
      for(const jaw of grazers){
        const p=jaw.geometry.attributes.position;
        let gap=Infinity;
        for(let j=0;j<p.count;j++){
          point.fromBufferAttribute(p,j).applyMatrix4(jaw.matrixWorld);
          gap=Math.min(gap,point.y-surface(point.x,point.z-garden.position.z));
        }
        low=Math.min(low,gap);high=Math.max(high,gap);samples++;
      }
      if(i%30===0)for(const {leg,torso,joint} of sockets){
        for(let j=0;j<joint.rim.length;j++){
          leg.getVertexPosition(joint.start+j,point).applyMatrix4(leg.matrixWorld);
          torso.getVertexPosition(joint.rim[j],other).applyMatrix4(torso.matrixWorld);
          seam=Math.max(seam,point.distanceTo(other));
        }
      }
    }
    return {edges,wrong,seam,low,high,samples};
  });
  console.log(engine,stats);
  assert.ok(stats.edges>0&&stats.wrong===0,"twisted shoulder seam");
  assert.ok(stats.seam<.0001,"posed shoulder gap");
  assert.ok(stats.samples===4900&&stats.low>=0&&stats.low<.1&&stats.high>1,"muzzle clearance");
}finally{await browser.close();}
