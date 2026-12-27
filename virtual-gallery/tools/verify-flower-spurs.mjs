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
  for(const [name,id,z] of [["櫻花步道","cherry",6],["黃花風鈴木步道","trumpet",-46],["梅花園","plum",-33]]){
    await page.selectOption(".garden-focus",{label:name});
    await page.waitForFunction(z=>Math.abs(bloomView.c.position.z-bloomView.s.getObjectByName("museum-grounds").position.z-z)<.2,z);
    await page.waitForFunction(id=>bloomView.s.getObjectByName(id+"-spur-blossoms")?.visible,id);
    const sample=await page.evaluate(id=>{
      const {r,s}=bloomView;
      const sprig=s.getObjectByName(id+"-spur-blossoms");
      const g=sprig.geometry;
      const {position:p,bend:b,normal,color}=g.attributes;
      const trunk=s.getObjectByName(id+"-branches").geometry.attributes.position;
      // The first ring of each spur must be anchored to a living branch,
      // and the tip weights must never be copied to the branch attachment.
      let roots=0,free=0;
      for(let i=0;i<p.count;i++)if(b.getX(i)===0){
        roots++;
        const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
        let j=0;
        for(;j<trunk.count;j++){
          const dx=trunk.getX(j)-x;
          if(Math.abs(dx)>.1)continue;
          if(dx*dx+(trunk.getY(j)-y)**2+(trunk.getZ(j)-z)**2<.01)break;
        }
        if(j===trunk.count)free++;
      }
      // Match the three actual path widths and the cross-walks between
      // them. The slab top is 2 mm below grade. Do not count the
      // stems and calyx tips over the walk as ground vegetation.
      const plum=id==="plum",half=plum?1.1:1.6,z=plum?-33:id==="cherry"?6:-46;
      const prefix=id==="cherry"?"":id+"-";
      const litter=s.getObjectByName(prefix+"fallen-corollas").geometry.attributes.position;
      const drifts=s.getObjectByName(prefix+"settled-petals").geometry.attributes.position;
      let bad=0,margin=0,verge=0;
      for(const layer of [litter,drifts])for(let i=0;i<layer.count;i++){
        const x=layer.getX(i),y=layer.getY(i),d=Math.abs(layer.getZ(i)-z);
        if(x<(plum?31.2:19.4)||x>(plum?49.8:70.2)||d>half||y<=-.002||y>.007)bad++;
        if(d>half*.5)margin++;
      }
      for(let i=0;i<p.count;i++){
        if(p.getY(i)>.42)continue;
        verge++;
        if(Math.abs(p.getZ(i)-z)<half||[30,51,69].some(x=>Math.abs(x-p.getX(i))<1.2))bad++;
      }
      return {
        visible:sprig.visible,
        sun:bloomDepth.children.some(d=>d.geometry===g),
        roots,free,
        tips:b.array.some(t=>t>.13)&&b.array.every(t=>t>=0&&t<.15),
        valid:g.index.array.every(index=>index<p.count)&&[p,b,normal,color].every(
          a=>a.count===p.count&&a.array.every(Number.isFinite)),
        triangles:g.index.count/3,
        litter:litter.count>0&&drifts.count>0&&bad===0&&margin>.6*(litter.count+drifts.count),
        verge,
        gl:r.getContext().getError()
      };
    },id);
    assert.ok(sample.visible&&sample.sun&&sample.roots>0&&sample.free===0&&sample.tips&&sample.valid
      &&sample.triangles>0&&sample.litter&&sample.verge>0&&sample.gl===0,name+" "+JSON.stringify(sample));
    console.log(engine,id,sample.triangles,"triangles,",sample.roots,"anchored vertices");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"anchored flowering spurs, wind, geometry, sun, path margins and sedges");
}finally{await browser.close();}
