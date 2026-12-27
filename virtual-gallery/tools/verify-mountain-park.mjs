// Aerial links, tree cover, parterre LOD transitions and shared shadows.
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
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    window.V=Vector3;
    const draw=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="garden-sun"){window.sun=s;window.sunFrames=(window.sunFrames||0)+1;}
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.walks={r,s,c,frame:(window.walks?.frame||0)+1};
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=grounds&view=campus",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.walks&&window.sun&&walks.s.getObjectByName("highland-treeline")&&!document.querySelector(".garden-opening"));
  const menu=page.locator(".garden-focus");
  assert.equal(await menu.evaluate(e=>e.selectedOptions[0].textContent),"全園");
  const cover=await page.evaluate(()=>{
    const {s,c}=walks,root=s.getObjectByName("museum-grounds");
    const woods=root.children.filter(o=>o.name==="lower-montane-forest");
    const crest=root.getObjectByName("highland-treeline").geometry;
    const ridges=crest.attributes.position.count;
    let trees=0;
    for(const o of woods){
      const p=o.geometry.attributes.position;
      for(let i=0;i<p.count;i+=4){
        const x=(p.getX(i)+p.getX(i+2))/2,z=(p.getZ(i)+p.getZ(i+2))/2;
        if(!Number.isFinite(x+z)||Math.abs(x)<36&&z<30&&z>-114||
          x>-55&&x< -28&&z<13&&z> -52||x>24&&x<83&&z<14&&z> -53)
          throw Error("Tree inside visitor area at "+[x,z]);
        trees++;
      }
    }
    window.plots=[];
    root.traverse(o=>{if(o.name==="parterre")plots.push(o);});
    const beds=plots.map(o=>{
      const [near,far]=o.levels.map(l=>l.object);
      const cast=mesh=>sun.children.filter(p=>p.geometry===mesh.geometry);
      // Flowers sway in the outdoor plot. Soil and timber stay fixed.
      // The indoor greenhouse shouldn't inherit the outdoor wind field.
      for(const mesh of [near,far]){
        const {position,bend}=mesh.geometry.attributes;
        if(o.position.x<0){if(bend)throw Error("Wind in the greenhouse");continue;}
        if(bend?.count!==position.count)throw Error("Missing outdoor wind field");
        let tips=0;
        for(let i=0;i<position.count;i++){
          const v=bend.getX(i);
          if(!Number.isFinite(v)||v<0||position.getY(i)<.15&&v!==0)throw Error("Unanchored bed");
          if(v>0)tips++;
        }
        if(!tips)throw Error("Missing moving plants");
      }
      const shadow=cast(far);
      const same=shadow.length===1&&shadow[0].matrix.equals(far.matrixWorld);
      const initial=far.visible&&!near.visible;
      // Check both directions around the threshold. A slight movement
      // back across the boundary must not toggle the flowers every frame.
      const eye=c.clone(),centre=o.getWorldPosition(new V());
      const trace=[40,48,50,48,44,41,45].map(m=>{
        eye.position.copy(centre);eye.position.y+=m;eye.updateMatrixWorld();
        o.update(eye);
        if(near.visible===far.visible)throw Error("Ambiguous flower bed");
        return Number(far.visible);
      });
      o.update(c);
      return {initial,same,duplicates:cast(near).length,trace,near:near.geometry.index.count/3,far:far.geometry.index.count/3};
    });
    return {sectors:woods.length,trees,ridges:ridges/4,
      horizons:["ridgeEast","ridgeWest"].every(k=>crest.attributes[k].count===ridges),
      beds,gl:walks.r.getContext().getError()};
  });
  console.log(engine,JSON.stringify(cover));
  assert.equal(cover.gl,0);
  assert.equal(cover.sectors,8);
  assert(cover.trees>1500&&cover.ridges>1000&&cover.horizons);
  assert.equal(cover.beds.length,2);
  for(const b of cover.beds){
    assert(b.initial&&b.same&&b.duplicates===0);
    assert(b.far>0&&b.far*3<b.near);
    assert.deepEqual(b.trace,[0,0,1,1,1,0,0]);
  }
  for(const [label,sign] of [["戶外花園",1],["室內花園",-1],["運動中心與溫室",1],["全園",0]]){
    const frame=await page.evaluate(()=>walks.frame);
    await menu.selectOption({label});
    await page.waitForFunction(n=>walks.frame>n+2,frame);
    const state=await page.evaluate(sign=>{
      const targets=plots.filter(o=>!sign||o.position.x*sign>0);
      return targets.map(o=>o.levels.map(l=>l.object.visible));
    },sign);
    const distant=label==="運動中心與溫室"||label==="全園";
    assert.deepEqual(state,Array(sign?1:2).fill([!distant,distant]));
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"mountain park");
}finally{await browser.close();}
