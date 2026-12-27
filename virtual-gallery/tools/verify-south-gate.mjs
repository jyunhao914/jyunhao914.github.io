// Usage: node tools/verify-south-gate.mjs <gallery URL> [chromium|webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1240,height:760}});
  const errors=[];
  p.setDefaultTimeout(30000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match/i.test(m.text()))errors.push(m.text().slice(0,160));});
  await p.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(renderer.getRenderTarget()||renderer.domElement.parentElement?.id!=="lobbyStage")return;
      const garden=this.getObjectByName("museum-grounds");
      if(!garden)return;
      const {x,y,z}=camera.position;
      const f=camera.getWorldDirection(new T.Vector3());
      window.pose={x,y,z:z-garden.position.z,dx:f.x,dz:f.z};
      window.shown=name=>Boolean(garden.getObjectByName(name)?.visible);
      window.cars=()=>{
        const fleet=garden.getObjectByName("traffic-road-light");
        return Array.from({length:fleet.count},(_,i)=>{
          const a=fleet.instanceMatrix.array;
          return {x:a[i*16+12],z:a[i*16+14]};
        });
      };
      window.project=(x,y,z)=>{
        const v=new T.Vector3(x,y,z+garden.position.z).project(camera);
        const r=renderer.domElement.getBoundingClientRect();
        return [r.left+(1+v.x)*r.width/2,r.top+(1-v.y)*r.height/2];
      };
    };
  },base);
  const tap=selector=>phone?p.locator(selector).tap():p.locator(selector).click();
  const tapWorld=async point=>{
    const [x,y]=await p.evaluate(point=>project(...point),point);
    if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  };
  const bar=id=>tap('[data-mountain="'+id+'"]');
  const menu=async id=>{
    await tap("#lobbyDirectory");
    await tap('#lobbyDirectoryPanel [data-tab="park"]');
    await tap('#lobbyDirectoryPanel .menu-places [data-place-id="'+id+'"]');
  };
  const atGate=()=>p.waitForFunction(()=>window.pose?.z>38 && pose.z<38.5 && pose.y<2 && pose.dz<-.9 && shown("museum-south-gate"));
  await p.goto(new URL("?entry=grounds&view=gate",base).href,{waitUntil:"domcontentloaded"});
  await atGate();
  await p.keyboard.down("s");
  await p.waitForFunction(()=>pose.z>38.36);
  await p.waitForTimeout(420);
  await p.keyboard.up("s");
  assert(await p.evaluate(()=>pose.z<38.8),"crossed the curb");
  await bar("enter");
  await p.waitForFunction(()=>pose.z<22.6 && pose.dz<-.9);
  await menu("street");
  await p.waitForFunction(()=>pose.dz>.4 && shown("traffic-bus") && shown("avenue-cafe") && shown("museum-boulevard"));
  const before=await p.evaluate(()=>cars());
  assert(before.length>35 && before.every(v=>v.z>39 && v.z<53.4));
  await p.waitForFunction(x=>Math.abs(cars()[0].x-x)>1,before[0].x);
  const after=await p.evaluate(()=>cars());
  assert(after.every((v,i)=>Math.abs(v.x-before[i].x)>100 || (v.x-before[i].x)*(v.z-46.2)>0),"wrong direction");
  await bar("boulevard");
  await p.waitForFunction(()=>pose.y>12 && pose.z>46);
  await tap(".garden-go");
  await atGate();
  await tapWorld([-2.37,0,28.1]);
  await p.waitForFunction(()=>pose.z<28.45);
  await menu("gate");
  await atGate();
  await bar("street");
  await p.waitForFunction(()=>pose.dz>.4);
  await bar("gate");
  await atGate();
  await bar("boulevard");
  await p.waitForFunction(()=>pose.y>12 && pose.z>46);
  await tapWorld([-1,0,43]);
  await p.waitForFunction(()=>Math.abs(pose.z-36.8)<.05 && pose.dz>0);
  await bar("boulevard");
  await p.waitForFunction(()=>pose.y>12 && pose.z>46);
  await tapWorld([1.5,4.52,30.5]);
  await atGate();
  await p.goto(new URL("?entry=grounds&view=boulevard&light=night",base).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.pose?.y>12 && shown("traffic-road-light"));
  await tap('.park-pins [data-place="gate"]');
  await atGate();
  assert.equal(new URL(p.url()).searchParams.get("light"),"night");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS gate, curb, entry walk, street menu, "+after.length+" vehicles, both directions, descent, pavement tap and night");
}finally{await browser.close();}
