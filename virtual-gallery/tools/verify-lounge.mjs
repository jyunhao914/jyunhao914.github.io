// Measure support at the actual installed cushions, in both light and visitor views.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1232,height:760}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|gl_invalid|webgl: invalid|failed to compile/i.test(e.text()))errors.push(e.text().slice(0,350));});
  await page.clock.setFixedTime(new Date("2026-05-22T07:49:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(c.name==="atrium-sun")window.solar=s;
      if(r.domElement.parentElement?.id!=="lobbyStage"||r.getRenderTarget()||!c.isPerspectiveCamera)return;
      window.lounge={T,r,s,c,i:(window.lounge?.i||0)+1};
    };
  },base);
  await page.goto(new URL("?v=atrium162&entry=lobby",base).href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.solar&&window.lounge?.i>3&&lounge.s.getObjectByName("atrium-window-seat"));
  for(const [p,q] of [[[-1.9,.88,-2.62],[-3.2,.41,-3.78]],[[4.30,1.1,1.82],[5,.4,1.72]]]){
    const frame=await page.evaluate(([p,q])=>{
      const {c,i}=lounge;c.position.set(...p);c.lookAt(...q);c.updateMatrixWorld(true);return i;
    },[p,q]);
    await page.waitForFunction(i=>lounge.i>i+2,frame);
  }
  const parts=await page.evaluate(()=>{
    const {T,r,s}=lounge;
    const seat=s.getObjectByName("atrium-window-seat"),bench=s.getObjectByName("museum-lobby-bench");
    const find=(o,name)=>o.children.find(m=>m.material?.name===name);
    const linen=find(seat,"window-seat-linen"),rail=find(seat,"reading-room-walnut"),lip=find(seat,"reading-room-brass");
    const wool=find(bench,"reading-room-wool"),ash=find(bench,"reading-room-ash"),cover=find(bench,"reading-room-letterpress");
    const point=(o,x,y,z)=>o.localToWorld(new T.Vector3(x,y,z));
    const hit=(o,start,dir)=>{
      const ray=new T.Raycaster(start,dir);
      const result=ray.intersectObject(o,false)[0];
      if(!result)throw Error("No contact on "+o.material.name);
      return result.point;
    };
    const up=new T.Vector3(0,1,0),down=new T.Vector3(0,-1,0),axial=new T.Vector3(0,0,1);
    const gaps=[],profiles=[];
    for(const [parent,cloth,deck,centres] of [[seat,linen,lip,[-1.094,0,1.094]],[bench,wool,ash,[-.817,0]]]){
      for(const x of centres){
        for(const d of [-.21,0,.21]){
          const lower=hit(cloth,point(parent,x+d,.25,0),up),upper=hit(deck,point(parent,x+d,.6,0),down);
          gaps.push(lower.y-upper.y);
        }
        profiles.push(hit(cloth,point(parent,x+.18,1,0),down).y);
        if(cloth!==linen)continue;
        for(const y of [.52,.60,.68]){
          const back=hit(cloth,point(parent,x,y,-.52),axial);
          const walnut=hit(rail,point(parent,x,y,.10),axial.clone().negate());
          const brass=hit(lip,point(parent,x,y,.10),axial.clone().negate());
          gaps.push((brass.z-walnut.z)*Math.cos(.115)-.002,back.z-brass.z);
        }
      }
    }
    const geometry=[linen,rail,lip,wool,ash,cover].every(m=>solar.children.some(d=>d.geometry===m.geometry));
    const sheets=s.getObjectsByProperty("name","furniture-contact");
    const noHit=sheets.every(o=>!new T.Raycaster(o.getWorldPosition(new T.Vector3()).add(up),down).intersectObject(o).length);
    return {maxGap:Math.max(...gaps.map(Math.abs)),checks:gaps.length,profiles,geometry,
      sheets:sheets.length,noHit,relief:cover.material.normalMap?.image?.width,gl:r.getContext().getError()};
  });
  console.log(engine,parts);
  assert.equal(parts.checks,33);
  assert(parts.maxGap<.0001&&parts.geometry);
  assert(parts.sheets>=7&&parts.noHit&&parts.relief>0);
  assert(new Set(parts.profiles.map(p=>p.toFixed(4))).size>=4);
  assert.equal(parts.gl,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
