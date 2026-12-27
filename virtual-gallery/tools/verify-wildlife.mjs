// Public garden only. Run with a base URL and chromium or webkit.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({
    ...(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:760}}),
    timezoneId:"Asia/Taipei"
  });
  const errors=[],sounds=new Set();
  page.on("response",r=>{
    if(r.ok() && r.url().includes("/sounds/"))sounds.add(new URL(r.url()).pathname.split("/").pop());
  });
  page.setDefaultTimeout(23000);
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match/i.test(m.text()))
      errors.push(m.text().slice(0,420));
  });
  await page.clock.setFixedTime(new Date("2026-07-12T10:20:00+08:00"));
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    const T=await import(new URL("vendor/three.module.js",base));
    const {wildlifeLevel}=await import(new URL("soundscape.js?v=call186",base));
    window.heard=[0,0,0];
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const group=s.getObjectByName("garden-wildlife");
      if(!group)return;
      const lights=s.getObjectByName("fireflies");
      const {clock,strength}=lights.material.uniforms;
      window.flashes={visible:lights.visible,time:clock.value,strength:strength.value};
      window.gardenCamera=c;
      for(let i=0;i<3;i++)window.heard[i]=Math.max(window.heard[i],wildlifeLevel(i));
      const rect=r.domElement.getBoundingClientRect();
      window.gardenActors=group.children.map(animal=>{
        const pos=new T.Vector3();
        const hit=animal.children.find(o=>o.userData.animal!==undefined);
        hit.getWorldPosition(pos);
        const dist=Math.hypot(pos.x-c.position.x,pos.z-c.position.z);
        const joints=[];
        animal.traverse(m=>{if(m.isMesh)joints.push(...m.matrixWorld.elements);});
        const xyz=pos.toArray();
        pos.project(c);
        return {name:animal.name,xyz,joints,dist,
          x:rect.left+(pos.x+1)*rect.width*.5,y:rect.top+(1-pos.y)*rect.height*.5};
      });
      window.gardenEye=[c.position.x,c.position.y,c.position.z,c.rotation.x,c.rotation.y];
      window.gardenGL=r.getContext().getError();
    };
  },base);
  const visit=async(view="")=>{
    await page.goto(base+"?entry=grounds&modules=source&v=fauna163"+view,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.gardenActors?.length===3&&!document.querySelector(".garden-opening"));
  };
  const read=()=>page.evaluate(()=>window.gardenActors);
  const shot=async tag=>{
    if(process.env.SHOTS)await page.screenshot({path:process.env.SHOTS+engine+"-"+tag+".jpg",quality:95,scale:"css"});
  };
  const tap=async i=>{
    const {x,y,name}= (await read())[i];
    console.log(engine,"select",name,x,y);
    assert(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.tagName==="CANVAS",{x,y}));
    if(mobile)await page.touchscreen.tap(x,y);else await page.mouse.click(x,y);
    await page.waitForFunction(i=>i===2 ? window.gardenActors[i].dist<1.32 && window.gardenEye[3]>0 :
      window.gardenActors[i].dist<1.92 && window.gardenEye[3]<-.32,i);
    await page.waitForTimeout(350);
    const target=(await read())[i],{width,height}=page.viewportSize();
    assert(target.dist>1.18 && target.dist<1.95);
    assert(Math.abs(target.x/width-.5)<.23&&Math.abs(target.y/height-.5)<.18);
    assert.equal(await page.evaluate(()=>window.gardenGL),0);
  };
  await visit();
  const before=await read();
  assert.deepEqual(before.map(a=>a.name),["garden-tabby-ginger","garden-tabby-silver","領角鴞"]);
  await page.waitForFunction(old=>Math.abs(window.gardenActors[0].xyz[2]-old)>.08,before[0].xyz[2]);
  const moved=await read();
  assert.notDeepEqual(moved[2].joints,before[2].joints);
  await shot("entrance");
  await tap(0);
  await shot("ginger");
  await page.waitForFunction(()=>heard[0]>.05);
  assert((await page.evaluate(()=>gardenEye[1]))<1);
  const press=id=>mobile?page.locator(id).tap():page.locator(id).click();
  await press("#lobbyDirectory");
  await press("#nightWalk");
  await page.waitForFunction(()=>gardenEye[0]>22 && flashes.visible && flashes.strength>.92);
  await page.waitForTimeout(750);await shot("river");
  assert(sounds.has("night.mp3") && sounds.has("brook.mp3"));
  await press("#lobbyDirectory");
  await press("#lobbyHome");
  await page.waitForFunction(()=>!flashes.visible && gardenEye[2]>15);
  assert(sounds.has("day.mp3"));
  await visit("&view=grove");
  const {xyz:[ox,oy,oz],dist}=(await read())[2];
  assert(ox>9 && ox<10 && oz>25.7 && oz<26.4 && oy>1.6 && oy<2 && dist<3 && dist>2);
  assert.equal(await page.evaluate(()=>window.flashes.visible),false,"no daytime glow");
  await page.waitForFunction(()=>getComputedStyle(document.querySelector("#lobbyStage canvas")).opacity==="1");
  assert.equal(await page.locator("#visitorGuide").isVisible(),false);
  await shot("grove");
  await tap(2);
  await shot("owl");
  await page.waitForFunction(()=>heard[2]>.05);
  await visit("&view=grove&light=dusk");
  await page.waitForFunction(()=>window.flashes.visible && window.flashes.strength>.8);
  await page.waitForFunction(t=>window.flashes.time>t+.2,await page.evaluate(()=>window.flashes.time));
  await shot("fireflies");
  if(!mobile){
    const yaw=await page.evaluate(()=>window.gardenEye[4]);
    await page.mouse.move(540,340);await page.mouse.down();await page.mouse.move(650,310,{steps:4});await page.mouse.up();
    await page.waitForFunction(a=>Math.abs(window.gardenEye[4]-a)>.13,yaw);
  }
  const enter=page.locator("#lobbyEnterDoor");
  if(mobile)await enter.tap();else await enter.click();
  await page.waitForFunction(()=>document.querySelector("#hallEntrance").dataset.zone==="lobby");
  // Start just inside the bridge and test the visible silver tabby, including
  // the same rail clearance as a manually directed walk.
  await visit();
  await page.evaluate(()=>{
    const camera=window.gardenCamera;
    camera.position.set(18,1.55,-19.35);
    camera.lookAt(17.62,.32,-23.25);
    window.dispatchEvent(new Event("resize"));
  });
  await page.waitForFunction(()=>window.gardenActors[1].dist<5);
  await tap(1);
  const [x,,z]=await page.evaluate(()=>window.gardenEye);
  assert(Math.abs(x-18)<1.05 && Math.abs(z+21.1)<3.55);
  await shot("silver");
  await page.waitForFunction(()=>heard[1]>.05);
  assert(sounds.has("ginger.mp3") && sounds.has("silver.mp3") && sounds.has("owl.mp3"));
  await page.emulateMedia({reducedMotion:"reduce"});
  await visit("&view=grove&light=dusk");
  const still=await read();
  await page.waitForTimeout(440);
  assert.deepEqual((await read()).map(a=>a.joints),still.map(a=>a.joints));
  assert(await page.evaluate(()=>window.flashes.visible && window.flashes.time===0));
  await tap(2);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"cats, perched owl, dusk fireflies, tap to approach, lobby, reduced motion");
}finally{await browser.close();}
