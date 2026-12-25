// node tools/verify-lanes.mjs http://127.0.0.1:19005/virtual-gallery/ chromium|webkit
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}});
  page.setDefaultTimeout(20000);
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,250));});
  await page.addInitScript(()=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
  });
  // Supply a deterministic clock at the existing update(dt) boundary. Load
  // the actual game unchanged. All shots go through real pointer events.
  await page.route("**/sports-lanes.js?v=*",route=>route.fulfill({
    contentType:"text/javascript",
    body:`
      import {lanesGame as start} from "./sports-lanes.js?manual-clock";
      export function lanesGame(T,kind,scene,camera,canvas,...args){
        const update=start(T,kind,scene,camera,canvas,...args);
        window.lanes={kind,scene,camera,canvas,advance(seconds){
          for(let i=0;i<seconds*60;i++)update(1/60);
        }};
        return ()=>update(0);
      }`
  }));
  const click=q=>phone?page.locator(q).tap():page.locator(q).click();
  const tap=([x,y])=>phone?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const read=async(seconds=0)=>page.evaluate(seconds=>{
    window.lanes.advance(seconds);
    const stage=document.querySelector(".sport-play");
    return {score:stage.querySelector("output").textContent,hint:stage.querySelector(".sport-hint").textContent,
      done:stage.classList.contains("sport-done")};
  },seconds);
  async function open(kind,reset=false){
    await page.evaluate(()=>delete window.lanes);
    await click(reset?"[data-reset]":'[data-game="'+kind+'"]');
    await page.waitForFunction(kind=>window.lanes?.kind===kind&&window.lanes.canvas.matches(":focus"),kind);
    assert.equal((await read()).done,false);
  }
  await page.goto(base+"?entry=grounds&view=sports&v=pick134",{waitUntil:"domcontentloaded"});
  await open("pool");
  // Project the white ball and the six actual pockets, on either table
  // orientation. Try a different pocket when a line is blocked.
  const table=()=>page.evaluate(()=>{
    const {scene,camera,canvas}=window.lanes;
    const rect=canvas.getBoundingClientRect();
    const pixel=o=>{
      const v=o.position.clone().project(camera);
      return [rect.left+(1+v.x)*rect.width/2,rect.top+(1-v.y)*rect.height/2];
    };
    const live=scene.children.filter(o=>o.geometry?.type==="SphereGeometry"&&o.visible);
    const holes=scene.children.filter(o=>o.geometry?.type==="TorusGeometry")
      .sort((a,b)=>a.position.x-b.position.x||Math.abs(a.position.z)-Math.abs(b.position.z)||a.position.z-b.position.z);
    return {cue:pixel(live[0]),count:live.length-1,holes:holes.map(pixel)};
  });
  let shots=0;
  while(shots<40){
    const {cue,holes,count}=await table();
    assert.equal(holes.length,6);
    if(!shots)assert.equal(count,15);
    let fired=false;
    if(shots)for(const hole of holes){
      await tap(hole);
      const {hint}=await read();
      if(hint==="已出桿"){fired=true;break;}
      assert.match(hint,/路線受阻/);
    }
    if(!fired)await tap(cue);
    assert.equal((await read()).hint,"已出桿");
    if(!shots)await tap(cue); // No extra stroke while the cue is in motion.
    shots++;
    const result=await read(10);
    const left=(await table()).count;
    assert.equal(result.score,`進球 ${15-left} / 15　·　${shots} 桿`);
    assert(left<=count);
    if(result.done){assert.equal(left,0);break;}
  }
  assert.equal((await read()).hint,"清桌完成");
  console.log("PASS",engine,"cleared 15 balls in",shots,"strokes");
  await open("pool",true);
  assert.equal((await table()).count,15);
  await page.keyboard.press("ArrowUp");
  assert.match((await read()).hint,/力道/);
  await page.keyboard.press("Space");
  assert.match((await read(10)).score,/1 桿/);
  await click("[data-rooms]");

  const gutter=.59,strike=.06;
  const cases=[
    ["perfect",Array(12).fill(strike),300],
    ["gutters",Array(20).fill(gutter),0],
    ["spares",[...Array(10).fill([gutter,strike]).flat(),strike],110],
    ["mixed",[strike,strike,gutter,strike,gutter,gutter,strike,...Array(10).fill(gutter)],60]
  ];
  for(const [i,[name,rolls,points]] of cases.entries()){
    await open("bowling",i>0);
    assert.match((await read()).score,/第 1 局.*第 1 球.*\s0 分/);
    // The map is the overlay plane in the upper left. Aim at a real
    // offset in lane metres, using the same touch surface as a visitor.
    const map=await page.evaluate(()=>{
      const {scene,camera,canvas}=window.lanes;
      const plane=scene.children.find(o=>o.geometry?.type==="PlaneGeometry"&&!o.material.depthTest);
      const a=plane.position.clone().project(camera);
      const b=plane.localToWorld(a.clone().set(.5,0,0)).project(camera);
      const box=canvas.getBoundingClientRect();
      return {x:box.left+(1+a.x)*box.width/2,y:box.top+(1-a.y)*box.height/2,width:(b.x-a.x)*box.width};
    });
    for(const [j,offset] of rolls.entries()){
      const target=[map.x+map.width*offset/1.28,map.y];
      await tap(target);
      assert.equal((await read()).hint,"投球中");
      if(!j)await tap(target);
      const result=await read(5);
      assert.equal(result.done,j===rolls.length-1,name+" roll "+(j+1));
      if(offset===gutter)assert.match(result.hint,/洗溝/);
      if(name==="spares"&&j%2===1)assert.match(result.hint,/補中/);
      if(name==="perfect")assert.match(result.hint,/全倒/);
    }
    const result=await read();
    assert.match(result.hint,/十局結束/);
    assert.equal(Number(result.score.match(/(\d+) 分/)[1]),points);
    console.log("PASS",engine,name,result.score);
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
