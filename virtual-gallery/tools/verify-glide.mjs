// node tools/verify-glide.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
// Observe the real lobby and calligraphy cameras. Only browser input moves or turns the visitor.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base="http://127.0.0.1:19005/virtual-gallery/",engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1100,height:720}});
  const errors=[];
  page.setDefaultTimeout(20000);
  page.on("pageerror",e=>errors.push(e.message));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,pace:1,controlsDelay:0,landmarks:false}));
    const {Scene}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    const host=location.hash==="#calligraphy"?"stage":"lobbyStage";
    window.trace=[];
    Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||!c.isPerspectiveCamera||r.domElement.parentElement?.id!==host)return;
      const {x,z}=c.position;
      window.pose={x,z,yaw:c.rotation.y,t:document.timeline.currentTime};
      trace.push(pose);
    };
  },base);
  const pose=()=>page.evaluate(()=>window.pose);
  // The lobby west wall and calligraphy east wall each have a clear run
  // from the entrance, away from doorways, benches and planter returns.
  async function approach(host,route,sign,bound){
    await page.goto(base+"?v=glide123"+route,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.pose && (location.hash || document.querySelector("#hallList a")));
    await page.waitForTimeout(400);
    const facing=await pose();
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(yaw=>pose.yaw>yaw+.06,facing.yaw);
    const turned=await pose();
    assert(Math.hypot(turned.x-facing.x,turned.z-facing.z)<.001,"turn moved the visitor");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(yaw=>pose.yaw<yaw-.06,turned.yaw);
    const after=await pose();
    await page.keyboard.down("ArrowUp");
    await page.keyboard.down("ArrowRight");
    try{
      await page.waitForFunction(p=>pose.yaw<p.yaw-.12 && Math.hypot(pose.x-p.x,pose.z-p.z)>.12,after);
    }finally{
      await page.keyboard.up("ArrowRight");
      await page.keyboard.up("ArrowUp");
    }
    const walk=await pose();
    await page.keyboard.down("a");
    try{await page.waitForFunction(p=>Math.hypot(pose.x-p.x,pose.z-p.z)>.12,walk);}
    finally{await page.keyboard.up("a");}
    assert(Math.abs((await pose()).yaw-walk.yaw)<.001,"strafe should leave heading unchanged");
    await page.keyboard.press("r");
    await page.waitForTimeout(520);
    const {width,height}=page.viewportSize();
    for(let i=0;i<5;i++){
      const yaw=-sign*Math.PI/2-(await pose()).yaw;
      if(Math.abs(yaw)<.005)break;
      const dx=Math.sign(yaw)*Math.min(Math.abs(yaw)/.0034,width*.65);
      const x=(width+dx)/2;
      await page.mouse.move(x,height/2);
      await page.mouse.down();
      await page.mouse.move(x-dx,height/2,{steps:4});
      await page.mouse.up();
      await page.waitForTimeout(150);
    }
    const start=await pose();
    assert(Math.abs(start.yaw+sign*Math.PI/2)<.005,"could not face the wall");
    await page.evaluate(()=>{trace.length=0;});
    await page.keyboard.down("w");
    try{
      await page.waitForFunction(([sign,bound])=>{
        const last=trace.at(-1);
        return sign*last?.x>bound-.5 && trace.some(p=>last.t-p.t>250 && Math.abs(p.x-last.x)<.002);
      },[sign,bound]);
    }finally{await page.keyboard.up("w");}
    const stop=await pose();
    const samples=await page.evaluate(()=>trace);
    const rates=[];
    for(let i=1;i<samples.length;i++){
      const a=samples[i-1],b=samples[i],dt=Math.min(45,b.t-a.t);
      if(dt>0)rates.push({distance:sign*(stop.x-a.x),speed:sign*(b.x-a.x)*1000/dt});
    }
    const median=(min,max)=>{
      const zone=rates.filter(p=>p.distance>=min&&p.distance<=max).map(p=>p.speed).sort((a,b)=>a-b);
      assert(zone.length>=2,"not enough samples near wall");
      return zone[Math.floor(zone.length/2)];
    };
    const clear=median(1.35,2.08),near=median(.035,.25);
    await page.waitForTimeout(320);
    const released=await pose();
    assert(Math.hypot(stop.x-released.x,stop.z-released.z)<.003,"drift after releasing W");
    assert(Math.abs(start.z-stop.z)<.06,"head-on movement steered sideways");
    const box=await page.locator("#"+host+" .walk-stick").boundingBox();
    const x=box.x+box.width/2,y=box.y+box.height/2;
    await page.mouse.move(x,y);
    await page.mouse.down();
    try{
      await page.mouse.move(x+55,y-55);
      await page.waitForFunction(([sign,z])=>sign*(pose.z-z)>.61,[sign,stop.z]);
    }finally{await page.mouse.up();}
    const slide=await pose();
    assert(Math.abs(slide.x-stop.x)<.12,"lost contact while gliding");
    await page.keyboard.down("s");
    try{await page.waitForFunction(([sign,x])=>sign*(x-pose.x)>.64,[sign,slide.x]);}
    finally{await page.keyboard.up("s");}
    const end=await pose();
    const path=await page.evaluate(()=>trace);
    console.log(engine,host,{clear,near,stopX:stop.x,slide:sign*(slide.z-stop.z),reverse:sign*(slide.x-end.x)});
    assert(path.every(p=>sign*p.x<=bound+.001),"crossed wall safety line");
    assert(path.every(p=>Math.abs(p.yaw-start.yaw)<.002),"unexpected camera turn");
    assert(rates.every(p=>p.speed>=-.002),"wall bounce");
    return clear>1.25&&near>0&&near<clear*.9;
  }
  const lobby=await approach("lobbyStage","&entry=lobby",-1,5.37);
  const room=await approach("stage","#calligraphy",1,2.70);
  assert(lobby&&room,"no braking before wall");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS turn, simultaneous walk and turn, strafe, braking, stop, release, diagonal glide and reverse");
}finally{await browser.close();}
