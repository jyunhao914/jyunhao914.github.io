// Run with the public gallery base URL followed by chromium or webkit.
// Test two complete circuits plus a second landing on the live animals.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit",browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:700}});
  page.setDefaultTimeout(50000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|GL_INVALID/i.test(m.text()))errors.push(m.text().slice(0,280));});
  await page.route("**/ridge-life.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("let time=0,last,held=false;","$&window.flightTest={T,habitat,land,flights,update,soar};");
    await route.fulfill({response,body});
  });
  await page.goto(base+"?modules=source&entry=grounds&view=ridge",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.flightTest&&!document.querySelector(".garden-opening"));
  await page.selectOption(".garden-focus",{label:"無齒翼龍"});
  const stats=await page.evaluate(()=>{
    const {T,land,flights,habitat,update,soar}=window.flightTest;
    const [front,rear]=flights;
    const giant=land[0].root.getObjectByName("brachiosaurus-atlas");
    const rock=habitat.getObjectByName("basalt-roost");
    const v=()=>new T.Vector3();
    const p=v(),q=v(),a=v(),b=v(),head=v(),cap=v();
    const lengths=[],pads=[],last=[v(),v()];
    const m={landings:0,stillFrames:0,maxStep:0,maxBank:0,boneChange:0,padError:0,
      drift:0,wingDepth:0,closestHead:Infinity,closestPair:Infinity};
    let grounded=false;
    // Centre of each eight-vertex ring on the wing spar. Measuring from
    // the membrane edge would include the folds, not the underlying bone.
    function joint(attr,j,target){
      target.set(0,0,0);
      for(let k=19;k<27;k++)target.add(q.fromBufferAttribute(attr,j*27+k));
      target.multiplyScalar(.125);
    }
    for(let i=0;i<=46*30;i++){
      const t=i/30;
      update(1/30,t);
      for(const [id,f] of flights.entries()){
        soar(f,t,0);
        if(i)m.maxStep=Math.max(m.maxStep,last[id].distanceTo(f.root.position));
        last[id].copy(f.root.position);
        m.maxBank=Math.max(m.maxBank,Math.abs(f.root.rotation.x));
        const attr=f.root.children[1].geometry.attributes.position;
        for(let j=1;j<20;j++){
          joint(attr,j-1,a);joint(attr,j,b);
          const d=a.distanceTo(b);
          lengths[j]??=d;
          m.boneChange=Math.max(m.boneChange,Math.abs(d-lengths[j]));
        }
      }
      habitat.updateWorldMatrix(true,true);
      giant.getWorldPosition(head);rock.getWorldPosition(cap);
      m.closestPair=Math.min(m.closestPair,front.root.position.distanceTo(rear.root.position));
      for(const part of front.root.children){
        for(let k=0;k<part.geometry.attributes.position.count;k+=3){
          part.getVertexPosition(k,p).applyMatrix4(part.matrixWorld);
          m.closestHead=Math.min(m.closestHead,p.distanceTo(head));
        }
      }
      const onCap=rear.footprint.value===1;
      if(onCap&&!grounded)m.landings++;
      grounded=onCap;
      if(rear.footprint.value<=0)continue;
      const low=[Infinity,Infinity,Infinity,Infinity];
      for(const [id,part] of rear.root.children.entries()){
        for(let k=0;k<part.geometry.attributes.position.count;k++){
          part.getVertexPosition(k,p).applyMatrix4(part.matrixWorld).sub(cap);
          if(Math.hypot(p.x,p.z)>1.1)continue;
          m.wingDepth=Math.max(m.wingDepth,-p.y);
          const pad=2*id+(p.z<0?1:0);
          if(onCap&&p.y<low[pad]){
            low[pad]=p.y;
            pads[pad]??=v();pads[pad].copy(p);
          }
        }
      }
      if(onCap){
        m.stillFrames++;
        for(const [id,point] of pads.entries()){
          m.padError=Math.max(m.padError,Math.abs(low[id]));
          point.first??=point.clone();
          m.drift=Math.max(m.drift,point.distanceTo(point.first));
        }
      }
    }
    return m;
  });
  console.log(engine,stats);
  assert.equal(stats.landings,2);
  assert.ok(stats.stillFrames>110);
  assert.ok(stats.maxBank<.66&&stats.maxBank>.19);
  assert.ok(stats.maxStep<.3);
  assert.ok(stats.boneChange<.00001);
  assert.ok(stats.drift<.002);
  assert.ok(stats.padError<.002&&stats.wingDepth<.003);
  assert.ok(stats.closestPair>8&&stats.closestHead>1.55);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
