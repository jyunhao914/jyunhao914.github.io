// Usage: node tools/verify-mountain-views.mjs <gallery URL> [chromium|webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const {mountainTrail:trail,mountainFloor:floor,mountainHeight:height}=await import("../mountain-land.js");
const {outsidePath}=await import("../entrance-walk.js");
const {Vector3}=await import("../vendor/three.module.js");
hooks.deregister();
assert.equal(height(-74,-67),43);
assert(height(-62,-67)<10);
const step=([x,y,z])=>new Vector3(x,y,z+6);
const clear=(x,z)=>floor(x,z-6,.16)!==null;
for(const [a,b] of [[trail[0],trail.at(-1)],[trail.at(-1),trail[0]]]){
  const route=outsidePath(step(a),step(b),6,clear,trail);
  assert(route?.length>=6);
  let last=step(a),y=a[1];
  for(const next of route){
    const n=Math.ceil(last.distanceTo(next)/.09);
    for(let k=1;k<=n;k++){
      const p=last.clone().lerp(next,k/n);
      const h=floor(p.x,p.z-6,.16);
      assert(h!==null && Math.abs(h-y)<.1,"disconnected stair");
      assert(height(p.x,p.z-6)<h,"rock above treads");
      y=h;
    }
    last=next;
  }
  assert.equal(y,b[1]);
}

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1240,height:760}});
  const errors=[];
  p.setDefaultTimeout(42000);
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match/i.test(m.text()))errors.push(m.text().slice(0,160));});
  await p.route("**/media/music/**",r=>r.abort());
  await p.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    // Count only draws to the visitor view, not reflections or shadow maps.
    const before=T.Mesh.prototype.onBeforeRender;
    T.Mesh.prototype.onBeforeRender=function(renderer){
      before.apply(this,arguments);
      if(this.name==="falling-rivulets" && !renderer.getRenderTarget())
        window.cascadeTime=this.material.uniforms.seconds.value;
    };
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
      window.project=(x,y,z)=>{
        const v=new T.Vector3(x,y,z+garden.position.z).project(camera);
        const r=renderer.domElement.getBoundingClientRect();
        return [r.left+(1+v.x)*r.width/2,r.top+(1-v.y)*r.height/2];
      };
    };
  },base);
  const tap=async selector=>phone?p.locator(selector).tap():p.locator(selector).click();
  const bar=async id=>{
    await tap('[data-mountain="'+id+'"]');
    await p.waitForFunction(id=>new URL(location.href).searchParams.get("view")===id,id);
  };
  // The west ridge is visible above the roof, even when the trail is too far
  // away for its detailed model. In portrait the waterfall can be just offscreen.
  await p.goto(new URL("?entry=grounds",base).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.pose && document.getElementById("lobbyMessage").hidden);
  if(phone){
    for(let n=0;n<10;n++)await p.keyboard.press("ArrowLeft");
    await p.waitForFunction(()=>project(-70,38,-67)[0]>0 && project(-70,38,-67)[0]<innerWidth);
  }
  await p.waitForFunction(()=>Number.isFinite(window.cascadeTime));
  const start=await p.evaluate(()=>cascadeTime);
  await p.waitForFunction(start=>cascadeTime>start+.12,start);
  assert(await p.evaluate(()=>pose.y<3 && shown("mountain-cascade") && !shown("mountain-walk")));
  console.log(engine,"PASS moving waterfall seen from forecourt");
  await p.goto(new URL("?entry=grounds&view=summit",base).href,{waitUntil:"domcontentloaded"});
  await p.locator(".mountain-bar:visible").waitFor();
  await p.waitForFunction(()=>window.pose?.y>55 && pose.dx>.5 && pose.dz>.4);
  assert(await p.evaluate(()=>shown("mountain-cedar") && shown("mountain-divide")));
  await p.keyboard.down("w");await p.waitForTimeout(710);await p.keyboard.up("w");
  assert(await p.evaluate(()=>pose.x<=-77.9 && pose.z<=-74.87 && pose.y>55),"walked through the rail");
  await bar("cloudsea");
  await p.waitForFunction(()=>pose.dz<-.95 && shown("山谷雲海"));
  await bar("highway");
  await p.waitForFunction(()=>pose.dx<-.6 && pose.dz<-.4 && shown("mountain-road"));
  const old=await p.evaluate(()=>pose.dx);
  await p.mouse.move(120,290);await p.mouse.down();await p.mouse.move(265,290,{steps:5});await p.mouse.up();
  await p.waitForFunction(old=>Math.abs(pose.dx-old)>.04,old);
  await bar("falls");
  await p.waitForFunction(()=>pose.y>13 && pose.y<15 && shown("mountain-cascade") && !shown("mountain-road"));
  await bar("creek");
  await p.waitForFunction(()=>pose.y>12 && pose.y<13);
  await bar("trail");
  await p.waitForFunction(()=>pose.y<2);
  const [x,y]=await p.evaluate(()=>project(-26,.6,-46.7));
  if(phone)await p.touchscreen.tap(x,y);else await p.mouse.click(x,y);
  await p.waitForFunction(()=>pose.x< -23 && pose.y>1.87);
  await tap("#lobbyDirectory");
  await tap('#lobbyDirectoryPanel [data-tab="park"]');
  await tap('#lobbyDirectoryPanel .menu-jumps button:has-text("後山")');
  await tap('#lobbyDirectoryPanel [data-place-id="summit"]');
  await p.waitForFunction(()=>pose.y>55);
  await bar("falls");
  await bar("summit");
  await p.waitForFunction(()=>pose.y>55);
  await tap('[data-garden="air"]');
  await p.locator(".garden-focus").selectOption({label:"後山全景"});
  await p.waitForFunction(()=>pose.y>60);
  await tap('.park-pins [data-place="falls"]');
  await p.waitForFunction(()=>pose.x< -51 && pose.y<15);
  await bar("summit");
  await p.waitForFunction(()=>pose.y>55);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS mountain ascent and descent, plateau rail, panorama, cascades, trail tap and park menu");
}finally{await browser.close();}
