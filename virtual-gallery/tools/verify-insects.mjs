// Run against the served gallery so the ground profile and installation
// transforms come from the site. Only expose the rig to the test page.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  await p.route("**/garden-insects.js*",async r=>{
    const response=await r.fetch();
    const body=(await response.text())
      .replace("const entries=[];","const entries=[];window.ic={T,entries,root};")
      .replace("return function frame(","return window.ic.frame=function frame(");
    await r.fulfill({response,body});
  });
  await p.goto(base+"?modules=source&entry=grounds",{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.ic?.frame);
  const stats=await p.evaluate(()=>{
    const {entries,root,T,frame}=window.ic;
    root.updateWorldMatrix(true,true);
    const pos=new T.Vector3(),ray=new T.Raycaster(),down=new T.Vector3(0,-1,0);
    let contacts=0,rests=0,gap=0,peakBank=0,phase=0,slip=0,stance=0,paused=0,hover=0;
    for(const a of entries){
      const {o,plant}=a;
      const walking=o.name.endsWith("beetle");
      const foot=Array.from({length:6},()=>new T.Vector3());
      const support=Array(6).fill(false),last=o.position.clone();
      for(let k=0;k<=360;k++){
        a.move(k/30);
        o.updateWorldMatrix(true,true);
        if(walking){
          const legs=o.children[2],w=legs.morphTargetInfluences;
          if(k&&last.equals(o.position)){
            paused++;
            hover=Math.max(hover,w[1],w[3]);
          }
          last.copy(o.position);
          for(let j=0;j<6;j++){
            const slot=(j<3?-1:1)*(j%3===1?-1:1)>0?1:3;
            const fixed=w[slot]<1e-7;
            if(fixed){
              legs.getVertexPosition(j*100+56,pos).applyMatrix4(legs.matrixWorld);
              if(support[j]){
                slip=Math.max(slip,pos.distanceTo(foot[j]));
                stance++;
              }
              foot[j].copy(pos);
            }
            support[j]=fixed;
          }
        }else{
          peakBank=Math.max(peakBank,Math.abs(o.rotation.x));
          phase=Math.max(phase,Math.abs(o.children[1].rotation.x-o.children[2].rotation.x));
          if(!plant||Math.abs(o.position.y-plant.position.y-.01)>1e-7)continue;
          const body=o.children[0],probe=new T.Mesh(plant.geometry,plant.material);
          probe.matrixWorld.copy(plant.matrixWorld);
          for(const {tip} of body.geometry.userData.tarsi){
            body.getVertexPosition(tip,pos).applyMatrix4(body.matrixWorld);
            const y=pos.y;pos.y+=.016;
            ray.set(pos,down);
            const hit=ray.intersectObject(probe,false)[0];
            if(hit){contacts++;gap=Math.max(gap,Math.abs(hit.point.y-y));}
          }
          rests++;
          break;
        }
      }
    }
    const at=entries.find(a=>a.plant);
    frame(at.bounds.center,1500,true);
    const ref=at.o.position.clone();
    frame(at.bounds.center,3000,true);
    return {paused,hover,contacts,rests,gap,peakBank,phase,slip,stance,reduced:at.o.position.equals(ref)};
  });
  console.log(engine,stats);
  assert.equal(stats.rests,4);
  assert.equal(stats.contacts,24);
  assert.ok(stats.gap<.0001);
  assert.ok(stats.peakBank>.1&&stats.phase>.3);
  assert.ok(stats.stance>3000&&stats.slip<1e-6);
  assert.ok(stats.paused>50&&stats.hover<1e-6);
  assert.ok(stats.reduced);
}finally{await browser.close();}
