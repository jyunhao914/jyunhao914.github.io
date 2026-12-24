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
  const errors=[];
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
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const group=s.getObjectByName("garden-wildlife");
      if(!group)return;
      window.gardenCamera=c;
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
    await page.goto(base+"?entry=grounds&v=grove126"+view,{waitUntil:"domcontentloaded"});
    await page.waitForFunction(()=>window.gardenActors?.length===4&&!document.querySelector(".garden-opening"));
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
    await page.waitForFunction(i=>window.gardenActors[i].dist<1.92&&window.gardenEye[3]<-.32,i);
    await page.waitForTimeout(350);
    const target=(await read())[i],{width,height}=page.viewportSize();
    assert(target.dist>1.18 && target.dist<1.95);
    assert(Math.abs(target.x/width-.5)<.23&&Math.abs(target.y/height-.5)<.18);
    assert.equal(await page.evaluate(()=>window.gardenGL),0);
  };
  await visit();
  const before=await read();
  assert.deepEqual(before.map(a=>a.name),["garden-tabby-ginger","garden-tabby-silver","臺灣獼猴","臺灣獼猴幼猴"]);
  await page.waitForFunction(old=>Math.abs(window.gardenActors[0].xyz[2]-old)>.08,before[0].xyz[2]);
  const moved=await read();
  for(const i of [2,3])assert.notDeepEqual(moved[i].joints,before[i].joints);
  await shot("entrance");
  await tap(0);
  await shot("ginger");
  await visit("&view=grove");
  const family=(await read()).slice(2);
  for(const {xyz:[x,y,z],dist} of family){
    assert(x>9 && x<10 && z>25.7 && z<26.4 && y<.25 && dist<3 && dist>2);
  }
  await page.waitForFunction(()=>getComputedStyle(document.querySelector("#lobbyStage canvas")).opacity==="1");
  assert.equal(await page.locator("#visitorGuide").isVisible(),false);
  await shot("grove");
  await tap(2);
  await shot("macaques");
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
  await page.emulateMedia({reducedMotion:"reduce"});
  await visit("&view=grove");
  const still=await read();
  await page.waitForTimeout(440);
  assert.deepEqual((await read()).map(a=>a.joints),still.map(a=>a.joints));
  await tap(3);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"animal movement, tap to approach, lobby, reduced motion");
}finally{await browser.close();}
