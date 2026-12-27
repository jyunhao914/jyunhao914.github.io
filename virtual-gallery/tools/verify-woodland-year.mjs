// Public gallery, real menu events, shadow proxies, and transfer to walking.
// Run with the base gallery URL followed by chromium or webkit.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:760}});
  page.setDefaultTimeout(80000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|computed radius is nan|framebuffer incomplete/i.test(m.text()))
      errors.push(m.text().slice(0,260));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T07:57:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const {Scene,Vector3,Raycaster,Mesh}=await import(new URL("vendor/three.module.js",base));
    window.V=Vector3;window.cast=(o,r,out)=>Mesh.prototype.raycast.call(o,r,out);window.Ray=Raycaster;
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun"){window.sun=s;window.sunFrames=(window.sunFrames||0)+1;}
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.walks={r,s,c,frame:(window.walks?.frame||0)+1};
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=grounds&view=scops",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.walks&&window.sun&&!document.querySelector(".garden-opening"));
  assert.equal(await page.locator(".garden-focus").evaluate(e=>e.selectedOptions[0].textContent),"林間貓頭鷹");
  const view=await page.evaluate(()=>{
    const {s,c}=walks;
    const owl=s.getObjectByName("領角鴞").getWorldPosition(new V());
    window.crowns=s.getObjectByName("museum-grounds").children.map(o=>o.geometry).filter(g=>g?.userData.leafCounts);
    const branch=s.getObjectByName("museum-grounds").children.filter(o=>o.name==="woodland-branches");
    const contacts=[];
    // Compare the actual bark surface to the toe pads on both feet.
    for(const x of [-.0312,.0312]){
      const from=s.getObjectByName("領角鴞").localToWorld(new V(x,.02,0));
      const ray=new Ray(from,new V(0,-1,0),0,.05),hits=[];
      for(const stem of branch)cast(stem,ray,hits);
      contacts.push(Math.min(...hits.map(h=>h.distance)));
    }
    return {contacts,eye:c.position.toArray(),feet:owl.clone().project(c).toArray(),
      head:owl.clone().add(new V(0,.33,0)).project(c).toArray(),
      batches:crowns.map(g=>{
        const counts=g.userData.leafCounts;
        return {shadow:sun.children.some(o=>o.geometry===g),
          valid:counts.length===101&&counts[100]===g.index.count&&counts.every((a,i)=>a%3===0&&(!i||a>=counts[i-1]))&&
            g.index.array.every(id=>id<g.attributes.position.count)};
      })};
  });
  console.log(engine,view);
  assert.ok(view.contacts.every(d=>Math.abs(d-.02)<.001));
  for(const p of [view.feet,view.head])assert.ok(Math.abs(p[0])<.85&&Math.abs(p[1])<.85&&Math.abs(p[2])<1);
  assert.ok(view.batches.length&&view.batches.every(b=>b.valid&&b.shadow));
  const go=page.locator(".garden-go");
  if(phone)await go.tap();else await go.click();
  await page.locator(".garden-focus").waitFor({state:"hidden"});
  const eye=await page.evaluate(()=>walks.c.position.toArray());
  assert.ok(Math.hypot(eye[0]-view.eye[0],eye[2]-view.eye[2])<.5);
  await page.keyboard.down("s");
  await page.waitForFunction(p=>walks.c.position.distanceTo(new V(...p))>.12,eye,{timeout:8000});
  await page.keyboard.up("s");
  const count=()=>page.evaluate(()=>crowns.reduce((n,g)=>n+Math.min(g.index.count,g.drawRange.count)-g.userData.leafCounts[0],0));
  const full=await count();
  assert.ok(full>0);
  for(const [season,cover] of [["冬季",9],["春季",78],["秋季",88],["夏季",100]]){
    const prev=await page.evaluate(()=>sunFrames);
    await page.selectOption("[data-museum-season]",{value:season},{force:true});
    await page.waitForFunction(([before,density])=>sunFrames>before&&crowns.every(g=>g.drawRange.count===g.userData.leafCounts[density]),[prev,cover],{timeout:10000});
    const fraction=await count()/full;
    console.log(season,fraction);
    assert.ok(Math.abs(fraction-cover/100)<.035);
  }
  assert.equal(await count(),full);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
