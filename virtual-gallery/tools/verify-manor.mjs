// Usage: node tools/verify-manor.mjs <gallery URL> [chromium|webkit]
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
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match|莊園載入失敗/i.test(m.text()))errors.push(m.text().slice(0,350));});
  await p.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    let garden,estate,water,ball;
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      if(renderer.getRenderTarget() || renderer.domElement.parentElement?.id!=="lobbyStage")return;
      garden??=this.getObjectByName("museum-grounds");
      estate??=garden?.getObjectByName("estate");
      if(!estate)return;
      water??=estate.getObjectByName("manor-jets");
      ball??=estate.getObjectByName("putting-green")?.children.find(m=>m.geometry?.type==="SphereGeometry");
      const {x,y,z}=camera.position;
      window.manorView={x,y,z:z-garden.position.z,show:water?.material.uniforms.showC.value,
        ballX:ball?.position.x,ballVisible:ball?.visible};
    };
  },base);
  const tap=selector=>phone?p.locator(selector).tap():p.locator(selector).click();
  const control=(id,inMap=false)=>tap((inMap?".manor-map ":".manor-guide ")+`[data-manor="${id}"]`);
  const at=(x,z,y=1.6)=>p.waitForFunction(([x,y,z])=>{
    const v=window.manorView;
    return v && Math.hypot(v.x-x,v.y-y,v.z-z)<.16;
  },[x,y,z]);
  const aerial=()=>p.waitForFunction(()=>{
    const v=window.manorView;
    return v?.x>78 && v.y>=14 && v.show<.1 && v.ballVisible;
  });
  async function mapTo(id,x,z){
    await control("map");
    await control(id,true);
    await p.locator(".manor-map").waitFor({state:"hidden"});
    if(id==="estate")await aerial();
    else await at(x,z);
  }

  await p.goto(new URL("?entry=grounds&view=estate",base).href,{waitUntil:"domcontentloaded"});
  await aerial();
  assert.match(await p.locator(".garden-go").innerText(),/漫步莊園/);
  await tap(".garden-go");
  await at(118,4.75);
  await mapTo("parlour",118,-30);
  await control("salonSeat");
  await at(114.1,-39.24,1.08);
  await control("stand");
  await at(114.1,-39.24);
  await mapTo("library",105.5,-35.1);
  await control("reader");
  await at(103,-39.24,1.08);
  await control("stand");
  await at(103,-39.24);

  await mapTo("dining",130.5,-35.1);
  await mapTo("watercourt",118,-16.45);
  await control("show");
  await p.waitForFunction(()=>manorView.show>.8);
  await control("waterside");
  await at(112.55,-8.25,1.16);
  assert.equal(await p.locator("[data-manor=show]").getAttribute("aria-pressed"),"true");
  await control("show");
  await p.waitForFunction(()=>manorView.show<.1);
  await control("stand");
  await at(112.55,-8.25);
  await mapTo("onsen",143,-19.8);
  await mapTo("poolbar",148.75,-14.55);
  await mapTo("pool",137.8,-13.9);
  await control("lounger");
  await at(134.9,-.25,1.06);
  await control("stand");
  await at(134.9,-.25);

  await mapTo("manor",118,4.75);
  await mapTo("roses",80.5,6);
  await mapTo("putting",84.7,-5);
  await control("play");
  const ranges=p.locator(".manor-putt input"),status=p.locator(".manor-putt [role=status]");
  if(phone)assert.equal(await p.locator("#lobbyStage .walk-pad:visible,#quickControls>#directNavigation .step-controls:visible").count(),0);
  await ranges.nth(0).fill("-7");
  await ranges.nth(1).fill("9.9");
  await control("putt");
  await p.waitForFunction(()=>manorView.ballX>87 && manorView.ballVisible);
  await p.waitForFunction(()=>manorView.ballX>96 && !manorView.ballVisible);
  assert.match(await status.innerText(),/進洞！用了 1 次/);
  await control("putt");
  assert.match(await status.innerText(),/第 2 洞/);
  for(const [angle,distance,next] of [["8","9.2",3],["-18","11.7",1]]){
    await ranges.nth(0).fill(angle);
    await ranges.nth(1).fill(distance);
    await control("putt");
    await p.waitForFunction(()=>document.querySelector(".manor-putt [role=status]").textContent.includes("進洞"));
    await control("putt");
    assert((await status.innerText()).includes("第 "+next+" 洞"));
  }
  await control("finish");
  await mapTo("estate");
  await tap(".garden-go");
  await at(118,4.75);
  await control("map");
  await control("gate",true);
  await at(-2.37,38.18);
  await tap("#lobbyDirectory");
  await tap('#lobbyDirectoryPanel .menu-travel [data-place-id="estate"]');
  await aerial();
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS manor aerial, ten map stops, four seats, water show, three holes, gate and menu shortcut");
}finally{await browser.close();}
