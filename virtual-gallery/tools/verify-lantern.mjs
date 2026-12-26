// node tools/verify-lantern.mjs http://127.0.0.1:19009/virtual-gallery/ chromium|webkit
import {chromium,webkit,devices} from 'playwright';
import assert from 'node:assert/strict';
const [base,engine='chromium']=process.argv.slice(2);
const mobile=engine==='webkit',browser=mobile?await webkit.launch():await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({...mobile?devices['iPhone 13']:{viewport:{width:1410,height:862}},timezoneId:'Asia/Taipei'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(/shader error|GL_INVALID|framebuffer incomplete|failed to compile/i.test(e.text()))errors.push(e.text().slice(0,340));});
  await page.clock.setFixedTime(new Date('2026-05-22T15:57:00+08:00'));
  await page.addInitScript(async base=>{
    localStorage.setItem('virtual-gallery.visitor-controls',JSON.stringify({welcomed:true,controlsDelay:3,landmarks:false}));
    localStorage.setItem('museum.music.paused','1');
    const T=await import(new URL('vendor/three.module.js',base));
    const previous=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      previous.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=='lobbyStage'||!c.isPerspectiveCamera)return;
      const {x,y,z}=c.position;
      window.lanternQuiet=window.lastLanternPosition?.equals(c.position)?window.lanternQuiet:performance.now();
      window.lastLanternPosition=c.position.clone();
      window.hall={r,c,s,T,x,y,z};
    };
  },base);
  await page.goto(base+'?entry=lobby&view=upper',{waitUntil:'domcontentloaded'});
  await page.waitForFunction(()=>Math.abs(window.hall?.y-5.2)<.025&&hall.z< -34.45&&!document.querySelector('.garden-opening'));
  const state=await page.evaluate(()=>{
    const {s,r,T}=window.hall;
    const pad=s.getObjectsByProperty('name','upper-linen');
    const chips=s.getObjectByName('arrival-bed').geometry.attributes.position;
    // Probe every side reveal. Its bottom must close the soil gap on both edges.
    let full=0;
    for(let i=0;i<chips.count;i++)if(chips.getY(i)<-.17&&chips.getZ(i)>3.66)full++;
    const surface=s.getObjectByName('upper-bronze-fold').geometry;
    const n=surface.attributes.normal;
    let seam=0;
    const at=i=>new T.Vector3().fromBufferAttribute(n,i);
    for(let i=0;i<=112;i++)seam=Math.max(seam,at(i*25).distanceTo(at(i*25+24)));
    return {full,seam,seats:pad.length,plates:s.getObjectsByProperty('name','upper-label').length,gl:r.getContext().getError()};
  });
  assert.ok(state.full>=120 && state.seam<1e-5);
  assert.deepEqual([state.seats,state.plates,state.gl],[2,2,0]);
  // Find an actual visible point on the cast, not its empty centre.
  const tap=async(name)=>{
    const q=await page.evaluate(name=>{
      const {s,c,T,r}=hall,o=s.getObjectByName(name);
      const a=o.geometry.attributes.position,box=r.domElement.getBoundingClientRect();
      const point=new T.Vector3();
      let coords,min=Infinity;
      for(let i=0;i<a.count;i++){
        point.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).project(c);
        if(Math.abs(point.x)>.89||Math.abs(point.y)>.88||point.z>1)continue;
        // The outer right shoulder is visible from the landing.
        const score=Math.abs(point.y-.04)+.24*Math.abs(point.x);
        if(score<min){min=score;coords=[box.x+box.width*(point.x+1)/2,box.y+box.height*(1-point.y)/2];}
      }
      return coords;
    },name);
    assert.ok(q,'visible exhibit');
    if(mobile)await page.touchscreen.tap(...q);else await page.mouse.click(...q);
  };
  await tap('upper-bronze-fold');
  await page.waitForFunction(()=>window.hall.x<1.65&&performance.now()-window.lanternQuiet>300,null,{timeout:9000});
  const pose=await page.evaluate(()=>{
    const {s,c,T,x,y,z}=window.hall;
    const p=new T.Vector3(),extent=s.getObjectByName('upper-bronze-fold');
    const vertices=extent.geometry.attributes.position;
    let margin=0;
    for(let i=0;i<vertices.count;i++){
      p.fromBufferAttribute(vertices,i).applyMatrix4(extent.matrixWorld).project(c);
      margin=Math.max(margin,Math.abs(p.x),Math.abs(p.y));
    }
    return {x,y,z,margin};
  });
  assert.ok(pose.margin<.96&&pose.z< -35.5&&pose.z> -38);
  // Return to normal walking height when leaving. Test actual key
  // presses, then use the caption to approach again from farther away.
  await page.keyboard.down('KeyS');
  try{
    await page.waitForFunction(()=>hall.z> -36.39,null,{timeout:5000});
  }finally{await page.keyboard.up('KeyS');}
  await page.waitForFunction(()=>performance.now()-window.lanternQuiet>200);
  const standing=await page.evaluate(()=>hall.y);
  assert.ok(Math.abs(standing-5.2)<.005,'walking eye height restored');
  const [px,py]=await page.evaluate(()=>{
    const {s,c,T,r}=hall,o=s.getObjectsByProperty('name','upper-label')
      .find(m=>m.userData.signAction==='sculpture:0');
    const p=o.getWorldPosition(new T.Vector3()).project(c);
    const b=r.domElement.getBoundingClientRect();
    return [b.x+b.width*(1+p.x)*.5,b.y+b.height*(1-p.y)*.5];
  });
  if(mobile)await page.touchscreen.tap(px,py);else await page.mouse.click(px,py);
  await page.waitForFunction(p=>Math.hypot(hall.x-p.x,hall.y-p.y,hall.z-p.z)<.003,pose,{timeout:7000});
  assert.equal(await page.evaluate(()=>hall.r.getContext().getError()),0);
  assert.deepEqual(errors,[]);
  console.log('PASS',engine,state,pose);
}finally{await browser.close();}
