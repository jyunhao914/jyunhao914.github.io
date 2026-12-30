// Public rendering only. Run with a gallery URL and chromium or webkit.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1240,height:740}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|webgl: invalid|gl_invalid|framebuffer incomplete/i.test(m.text()))
    errors.push(m.text().slice(0,260));});
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun")window.bloomDepth=s;
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"){
        window.bloomView={r,s,c,frame:(window.bloomView?.frame||0)+1};
      }
    };
  },base);
  await page.goto(base+"?entry=grounds&view=cherry",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.bloomView&&window.bloomDepth&&!document.querySelector(".garden-opening"));
  for(const [name,id,z,half] of [["櫻花步道","cherry",6,1.6],["黃花風鈴木步道","trumpet",-46,1.6],["梅花園","plum",-33,1.1]]){
    await page.selectOption(".garden-focus",{label:name});
    await page.waitForFunction(z=>Math.abs(bloomView.c.position.z-bloomView.s.getObjectByName("museum-grounds").position.z-z)<.2,z);
    const result=await page.evaluate(({id,z,half})=>{
      const {r,s}=bloomView;
      const canopy=s.getObjectByName(id+"-blossoms"),petals=s.getObjectByName(id+"-petals");
      const depth=bloomDepth.children.find(o=>o.geometry===canopy.geometry);
      const crown=canopy.geometry.attributes,flowers=petals.geometry.attributes;
      let bad=0;
      for(let i=0;i<flowers.position.count;i++){
        const y=flowers.position.getY(i),height=flowers.release.getY(i);
        if(!(height>2.4&&y>=0&&y<.01&&Math.abs(flowers.position.getZ(i)-z)<half))bad++;
      }
      const trees=s.getObjectByName("museum-grounds").children.filter(o=>o.name==="woodland-canopy");
      return {
        depth:depth?.material.map===canopy.material.map&&depth?.material.alphaTest===canopy.material.alphaTest,
        foliage:trees.length>=4&&trees.every(o=>o.material.map&&o.material.alphaTest>0),
        rooted:crown.bend.count===crown.position.count&&crown.bend.getX(1)===0&&
          crown.bend.getX(4)>0&&crown.bend.getX(4)<.5&&crown.bend.getX(7)>.5,
        valid:bad===0&&flowers.position.count>0&&flowers.position.count===flowers.release.count,
        gl:r.getContext().getError()
      };
    },{id,z,half});
    assert.deepEqual(result,{depth:true,foliage:true,rooted:true,valid:true,gl:0},name+" "+JSON.stringify(result));
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"three flowering walks, matched sun cutouts, root and tip weights, petal heights, specimen leaves");
}finally{await browser.close();}
