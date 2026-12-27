// Verify both glazing tiers and the transfer back to a walkable location.
// node tools/verify-curtain.mjs http://127.0.0.1:19009/virtual-gallery/ chromium|webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1260,height:772}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|webgl: invalid|GL_INVALID|failed to compile/i.test(e.text()))errors.push(e.text().slice(0,390));});
  await page.clock.setFixedTime(new Date("2026-05-22T15:57:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    const captures=new Map();
    let draws=0,peak=0;
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      const target=r.getRenderTarget();
      if(c.name==="courtyard-mirror"){
        peak=Math.max(peak,++draws);
        captures.set(target.texture,{target,z:c.position.z,x:c.position.x,near:c.near});
      }
      if(target||r.domElement.parentElement?.id!=="lobbyStage"||!c.isPerspectiveCamera)return;
      draws=0;
      const glass=s.getObjectByName("pavilion-courtyard-glass"),u=glass.material.uniforms;
      const banks=[];
      for(const i of [0,1]){
        const mix=u["courtyardMix"+i].value;
        if(!mix)continue;
        const {target,x,z,near}=captures.get(u["courtyardMap"+i].value);
        const [nx,,nz,w]=u["courtyardPlane"+i].value.toArray();
        banks.push({nx,nz,mix,width:target.width,error:Math.abs(nx*x+nz*z-w+near)});
      }
      const stage=r.domElement.parentElement;
      window.wing={frame:(window.wing?.frame||0)+1,peak,banks,mode:stage.dataset.tour,
        count:captures.size,x:c.position.x,z:c.position.z,glass:glass.visible};
      if(!window.baked){
        const outer=[];
        s.traverse(o=>{if(o.userData.pavilionBatch==="outer")outer.push(o);});
        // Stone and oak remain separate. Gate posts have their own
        // chart so a change to them cannot invalidate the museum fins.
        window.baked=outer.length===3&&outer.every(o=>o.geometry.attributes.uv1.array.some(x=>x!==0));
      }
      window.measure=()=>{
        const ranges=[];
        for(const {target} of captures.values()){
          const data=new Uint8Array(4*target.width*target.height);
          r.readRenderTargetPixels(target,0,0,target.width,target.height,data);
          let lo=255,hi=0;
          for(let i=1;i<data.length;i+=28){lo=Math.min(lo,data[i]);hi=Math.max(hi,data[i]);}
          ranges.push(hi-lo);
        }
        const receivers=[];
        s.traverse(o=>{
          if(o.userData.pavilionBatch==="outer")
            receivers.push([o.material.name,o.geometry.attributes.uv1.array.some(x=>x!==0)]);
        });
        return {ranges,receivers,gl:r.getContext().getError()};
      };
    };
  },base);
  await page.goto(base+"?entry=grounds&view=courtyard&v=court144",{waitUntil:"domcontentloaded"});
  const pose=()=>page.evaluate(()=>window.wing);
  await page.waitForFunction(()=>window.wing?.mode==="air"&&!document.querySelector(".garden-opening"));
  await page.waitForFunction(()=>wing.banks.filter(b=>b.nz===-1&&b.mix>.8).length===2);
  await page.waitForFunction(()=>window.baked);
  const first=await pose(),pixels=await page.evaluate(()=>measure());
  console.log(engine,first,pixels);
  assert.ok(first.z< -50&&first.glass);
  assert.deepEqual(pixels.receivers.sort(),[
    ["courtyard-limestone",true],["oiled-oak-fins",true],["south-gate-oak",true]
  ]);
  assert.equal(pixels.gl,0);
  assert.ok(pixels.ranges.every(r=>r>26));
  for(const b of first.banks){
    assert.equal(b.width,phone?480:864);
    assert.ok(b.error<.00001);
  }
  const tap=async selector=>{
    if(phone)await page.locator(selector).tap();else await page.locator(selector).click();
  };
  await tap('[data-garden="near"]');
  await page.waitForFunction(z=>wing.z>z+.7,first.z);
  await page.selectOption(".garden-focus",{label:"運動中心"});
  await page.waitForFunction(()=>wing.x< -16&&wing.banks.some(b=>b.nx===1&&b.mix>.8));
  await page.selectOption(".garden-focus",{label:"西側格柵"});
  await page.waitForFunction(()=>wing.x< -16&&wing.banks.some(b=>b.nx===-1&&b.mix>.8));
  const side=await pose();
  assert.equal(side.peak,1);
  assert.equal(side.count,2);
  await tap(".garden-go");
  await page.waitForFunction(()=>!wing.mode&&wing.x< -16);
  const landed=await pose();
  await page.keyboard.down("KeyW");
  await page.waitForFunction(x=>wing.x>x+.08,landed.x);
  await page.keyboard.up("KeyW");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS two north planes, off-axis reflection, west landing and walking");
}finally{await browser.close();}
