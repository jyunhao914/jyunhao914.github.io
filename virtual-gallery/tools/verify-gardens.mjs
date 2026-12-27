import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium",key]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,310));});
  await page.clock.setFixedTime(new Date("2026-12-25T02:40:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"冬季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const {ridge,herd}=await import(new URL("ridge-habitat.js?v=light138",base));
    const expected=[ridge,...herd].flatMap(({id,young=[]})=>[id,...young.map((_,i)=>id+"-companion-"+(i+1))]);
    expected.push("pteranodon","pteranodon");
    expected.sort();
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const root=s.getObjectByName("museum-grounds");
      if(!root)return;
      const residents=root.getObjectByName("prehistoric-ridge").children;
      const plants=residents.filter(o=>o.name.startsWith("cycad-browse-")).length;
      const animals=residents.map(o=>o.name).filter(n=>!n.startsWith("cycad-browse-")&&n!=="basalt-roost").sort();
      window.frameData={pos:c.position.toArray(),n:(window.frameData?.n||0)+1,
        gl:r.getContext().getError(),animals,expected,plants,roost:residents.filter(o=>o.name==="basalt-roost").length};
    };
  },base);
  page.setDefaultTimeout(25000);
  const click=q=>phone?page.locator(q).tap():page.locator(q).click();
  const shot=async id=>key&&page.screenshot({path:"../../"+key+"-"+id+".jpg",scale:"css",quality:90});
  await page.goto(base+"?entry=grounds&view=orchard&v=atrium162",{waitUntil:"domcontentloaded"});
  await page.waitForSelector("#lobbyStage:not(.garden-opening) .garden-go");
  await page.waitForFunction(()=>window.frameData?.n>2);
  const data=()=>page.evaluate(()=>window.frameData);
  async function next(){
    await page.waitForFunction(n=>window.frameData.n>n+2,(await data()).n);
    assert.equal((await data()).gl,0);
  }
  const habitat=await data();
  assert.equal(habitat.animals.length,20);
  assert.deepEqual(habitat.animals,habitat.expected);
  assert.equal(habitat.roost,1);
  assert.equal((await data()).plants,4);
  for(const name of ["香蕉","酪梨","柳丁","草莓","椰子","鳳梨","葡萄","蘋果","西瓜","蕃茄"]){
    assert((await page.textContent(".garden-go")).includes(name));
    await next();await shot(name);await click('[data-garden="next"]');
  }
  for(const label of ["黃花風鈴木步道","落羽松水池","梅花鹿","櫻花步道","梅花園","戶外花園","鴿舍與麻雀","蝴蝶","蜻蜓","獨角仙與鍬形蟲","鷹","室內花園"]){
    await page.selectOption(".garden-focus",{label});
    await next();await shot(label);
  }
  await click(".garden-go");
  await page.waitForSelector("#lobbyStage:not([data-tour])");
  const initial=(await data()).pos[0];
  await page.keyboard.down("w");await page.waitForTimeout(1100);await page.keyboard.up("w");
  assert((await data()).pos[0]<initial-.1,"Can walk along the glasshouse aisle");
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"ten crops, gardens, wildlife, glasshouse aisle");
}finally{await browser.close();}
