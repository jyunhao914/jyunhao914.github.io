// Open the visitor link, compare the shared support sampler with independent
// vertical intersections on the drawn bed, then step out onto the path.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=await (phone?webkit.launch():chromium.launch({channel:"chrome"}));
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1280,height:760}});
  page.setDefaultTimeout(75000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|invalid_operation|framebuffer incomplete/i.test(e.text()))errors.push(e.text().slice(-380));});
  await page.clock.setFixedTime(new Date('2026-05-22T14:58:00+08:00'));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget() || r.domElement.parentElement?.id!=="lobbyStage"||!c.isPerspectiveCamera)return;
      window.survey={s,c,r,T};
    };
  },base);
  const url=new URL(base);
  url.searchParams.set("entry","grounds");
  url.searchParams.set("view","karesansui");
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.survey && !document.querySelector(".garden-opening"));
  assert.equal(await page.locator(".garden-focus").inputValue(),"枯山水石庭");
  const stats=await page.evaluate(()=>{
    const {s,c,r,T}=survey,bed=s.getObjectByName("raked-court"),g=bed.geometry;
    const {position:p,normal:n,uv}=g.attributes;
    if(![p,n,uv,g.attributes.color].every(attr=>attr.array.every(Number.isFinite)) ||
      g.index.array.some(i=>i>=p.count))throw Error("invalid ground vertex");
    // Use an independent copy of the picking function. The decorative sand
    // itself must not intercept a visitor tap on the underlying lawn.
    const check=new T.Mesh(g,bed.material),ray=new T.Raycaster();
    ray.ray.direction.set(0,-1,0);
    let maxError=0,hits=0,moss=0,high=-1,low=1;
    for(let j=0;j<9;j++)for(let i=0;i<14;i++){
      const x=3.43+.294*i,z=6.59+.7*j;
      ray.ray.origin.set(x,1,z);
      const hit=ray.intersectObject(check,false)[0];
      if(!hit||hit.point.y<-.09)continue;
      const y=bed.support(x,z,-.09);
      maxError=Math.max(maxError,Math.abs(y-hit.point.y));
      hits++;if(hit.uv.y<0)moss++;
    }
    let crests=0,prev=-1,last=-1;
    for(let i=0;i<300;i++){
      const x=3.24+.003*i,h=bed.support(x,9.36,-.09);
      high=Math.max(high,h);low=Math.min(low,h);
      if(i>1 && h<last && last>=prev)crests++;
      prev=last;last=h;
    }
    // Check both sides of the two main stone groups. Only the court
    // uses baked inter-stone occlusion; the other scans line the stream.
    const stone=s.getObjectByName("garden-outcrops").geometry.attributes;
    let feet=0,sky=0,footLight=0,skyLight=0;
    for(let i=0;i<stone.position.count;i++){
      const y=stone.position.getY(i),z=stone.position.getZ(i),light=stone.color.getX(i);
      if(!Number.isFinite(light)||light<=0)throw Error("invalid rock shading");
      if(z<0)continue;
      if(y>0 && y<.085 && stone.normal.getY(i)<0){feet++;footLight+=light;}
      if(y>.22 && stone.normal.getY(i)>.35){sky++;skyLight+=light;}
    }
    return {hits,moss,maxError,rise:high-low,crests,feet,sky,
      underside:footLight/feet,shoulder:skyLight/sky,
      minNormal:n.array.reduce((a,v,i)=>i%3===1?Math.min(a,v):a,1),
      triangles:g.index.count/3,eye:c.position.toArray(),gl:r.getContext().getError()};
  });
  console.log(engine,stats);
  assert(stats.feet>10&&stats.sky>10&&stats.underside<.7*stats.shoulder);
  assert(stats.triangles<(phone?41000:82000)&&stats.minNormal>0);
  assert(stats.hits>60&&stats.moss>5&&stats.maxError<.0001);
  assert(stats.crests>=7&&stats.crests<=14&&stats.rise>.008&&stats.rise<.023);
  assert.equal(stats.gl,0);
  const go=page.locator(".garden-go");
  if(phone)await go.tap();else await go.click();
  await page.waitForFunction(()=>!document.querySelector("#lobbyStage").dataset.tour);
  // A visitor keeps the low garden sightline until they actually walk.
  const eye=await page.evaluate(()=>survey.c.position.toArray());
  assert(Math.hypot(eye[0]-stats.eye[0],eye[2]-stats.eye[2])<.05);
  assert(Math.abs(eye[1]-stats.eye[1])<.01);
  if(phone)await page.locator("#stepForward").tap();else await page.keyboard.press("w");
  await page.waitForFunction(x=>survey.c.position.x>x+.035,eye[0],{timeout:6000});
  await page.keyboard.down("w");
  await page.waitForFunction(()=>Math.abs(survey.c.position.y-1.6)<.012,null,{timeout:6000});
  await page.keyboard.up("w");
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
