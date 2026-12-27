// Exercise the built exhibition mesh, not a box-room approximation.
// node tools/verify-solar-return.mjs http://127.0.0.1:19018/virtual-gallery/ [chromium|webkit]
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage({...engine==="webkit"?devices["iPhone 13"]:{viewport:{width:1248,height:768}},
    timezoneId:"Asia/Taipei"});
  p.setDefaultTimeout(80000);
  await p.clock.setFixedTime(new Date("2026-05-22T08:21:00+08:00"));
  await p.addInitScript(()=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
  });
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|uniforms do not match|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,250));});
  await p.route("**/lobby-light-field.js*",async route=>{
    const response=await route.fetch();
    const body=(await response.text()).replace("previous.copy(dir);",`previous.copy(dir);
      window.inspectDay=()=>{
        const sheet={uniforms:{},fragmentShader:""};
        indirect.bind(sheet);
        const {patchOrigin,patchAxis,patchAlbedo}=sheet.uniforms;
        const pick=()=>patchOrigin.value.map((v,i)=>[...v,...patchAxis.value[i],...patchAlbedo.value[i]]);
        const saved=dir.clone(),cloud=gardenWeather.value.x,night=gardenNight.value;
        function sample(x,y,z,weather=0,dark=0){
          dir.set(x,y,z).normalize();gardenNight.value=dark;gardenWeather.value.x=weather;
          render(renderer,world,door,true);
          return {weight:uniforms.solarWeight.value,patch:pick()};
        }
        try {
          refresh();
          const am=sample(.672,.588,.451),noon=sample(-.013,.933,.361),pm=sample(-.855,.401,.328);
          const repeat=sample(-.855,.401,.328),cloudy=sample(-.855,.401,.328,1),night=sample(0,.8,.6,0,1);
          refresh();
          const restored=sample(.672,.588,.451);
          return {am,noon,pm,repeat,cloudy,night,restored,gl:renderer.getContext().getError()};
        }finally{
          dir.copy(saved);gardenWeather.value.x=cloud;gardenNight.value=night;
          render(renderer,world,door,true);
        }
      };`);
    await route.fulfill({response,body});
  });
  await p.goto(new URL("?modules=source&entry=lobby",base).href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.inspectDay&&!document.querySelector(".garden-opening"));
  const {am,noon,pm,repeat,cloudy,night,restored,gl}=await p.evaluate(()=>window.inspectDay());
  assert.deepEqual(errors,[]);assert.equal(gl,0);
  assert.equal(cloudy.weight,0);assert.equal(night.weight,0);
  assert.deepEqual(pm,repeat);assert.deepEqual(am,restored);
  const centers=[];
  for(const scene of [am,noon,pm]){
    assert.ok(scene.weight>.95);
    let total=0,weighted=0;
    for(const row of scene.patch){
      assert.ok(row.every(Number.isFinite));
      const [x,y,z,power,nx,ny,nz,area,...colour]=row;
      if(!power)continue;
      assert.ok(power>0 && area>=power-1e-6);
      assert.ok(Math.abs(x)<6 && y>=-.05 && y<=5.2 && z>=-5.95 && z<6);
      assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.0001);
      assert.ok(colour.every(v=>v>0&&v<=.761));
      total+=power;weighted+=x*power;
    }
    assert.ok(total>0 && total<4.36*4.18);
    centers.push(weighted/total);
  }
  assert.ok(centers[0]<-1 && Math.abs(centers[1])<1.5 && centers[2]>1);
  console.log(JSON.stringify({engine,centers,gl}));
}finally{await browser.close();}
