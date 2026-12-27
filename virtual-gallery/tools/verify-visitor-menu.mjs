// node tools/verify-visitor-menu.mjs http://127.0.0.1:19170/virtual-gallery/ [chromium|webkit]
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base="http://127.0.0.1:19170/virtual-gallery/",engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const narrow={width:320,height:568};
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],viewport:narrow}:{viewport:{width:1280,height:780}});
  page.setDefaultTimeout(60000);
  const errors=[];
  page.on("pageerror",error=>errors.push(error.message));
  await page.addInitScript(()=>localStorage.setItem("museum.music.paused","1"));

  const q=selector=>page.locator(selector);
  const choose=target=>mobile?target.tap():target.click();
  const directory=q("#lobbyDirectoryPanel"),visit=q("#visitMenu");
  const room=directory.locator("#hallList [data-show=calligraphy]");
  const search=menu=>menu.locator('input[type="search"]');
  const hits=menu=>menu.locator(".menu-hits :is(button,a):visible");
  const tab=(menu,id)=>menu.locator('[data-tab="'+id+'"]');
  const closed=menu=>menu.waitFor({state:"hidden"});
  async function checkLayout(menu){
    const bounds=await menu.evaluate(el=>{
      const {left,top,right,bottom}=el.getBoundingClientRect();
      return {left,top,right,bottom,width:innerWidth,height:innerHeight,
        overflow:el.scrollWidth-el.clientWidth,pageOverflow:document.documentElement.scrollWidth-innerWidth};
    });
    const {left,top,right,bottom,width,height,overflow,pageOverflow}=bounds;
    assert(left>=-1 && top>=-1 && right<=width+1 && bottom<=height+1 && overflow<=1 && pageOverflow<=1,
      menu+" overflows the viewport: "+JSON.stringify(bounds));
  }
  async function checkReset(menu){
    await search(menu).waitFor();
    assert.equal(await search(menu).inputValue(),"");
    assert.equal(await hits(menu).count(),0,"stale search results");
    for(const name of ["home","exhibits","park","reserve","settings"])await tab(menu,name).waitFor();
    if(menu===directory)await room.waitFor();
    await checkLayout(menu);
  }
  async function openDirectory(){
    await choose(q("#lobbyDirectory"));
    await checkReset(directory);
  }
  async function gardenView(label){
    await closed(directory);
    await q("#lobbyStage:not(.garden-opening) .garden-focus").waitFor();
    await page.waitForFunction(value=>document.querySelector(".garden-focus")?.value===value,label);
  }
  async function chooseResult(text){
    await search(directory).fill(text);
    const target=directory.locator(".menu-hits button:visible").filter({hasText:text}).first();
    await target.waitFor();
    await checkLayout(directory);
    await choose(target);
  }

  await page.goto(base,{waitUntil:"domcontentloaded"});
  await q("#lobbyStage:not(.garden-opening) canvas").waitFor();
  await q("#lobbyMessage").waitFor({state:"hidden"});
  await openDirectory();
  for(const [key,match] of [["籃球","運動中心"],["螢火蟲","溪畔賞螢"],["工作室","進入策展後臺"],["保齡球","運動中心"]]){
    await search(directory).fill(key);
    await hits(directory).filter({hasText:match}).first().waitFor();
  }
  await chooseResult("天氣");
  await directory.locator("[data-museum-weather]").waitFor();
  await choose(tab(directory,"home"));
  await q("#lobbyHome").waitFor();
  await chooseResult("視角高度");
  await choose(q("#landToAdjust"));
  await q("#quickPanel #eyeHeight:enabled").waitFor();
  await choose(q("#quickClose"));
  await openDirectory();
  await chooseResult("果園");
  await gardenView("果園");

  await openDirectory();
  await choose(tab(directory,"park"));
  const campus=directory.locator("[data-place-id=campus]:visible");
  await campus.waitFor();
  await checkLayout(directory);
  const jumps=directory.locator(".menu-jumps");
  await choose(jumps.getByText("動物"));
  assert.equal(await directory.locator("[data-pages=park] [data-place-id=tyrannosaurus]").count(),0);
  await choose(tab(directory,"reserve"));
  const reserve=directory.locator("[data-pages=reserve]");
  await reserve.locator("[data-place-id=tyrannosaurus]").waitFor();
  assert.equal(await reserve.locator(".menu-place-grid button").count(),11);
  await checkLayout(directory);
  await search(directory).fill("恐龍");
  await hits(directory).filter({hasText:"恐龍區全景"}).first().waitFor();
  await choose(tab(directory,"park"));
  await choose(jumps.getByText("總覽"));
  await choose(campus);
  await gardenView("全園");

  await openDirectory();
  await chooseResult("控制盤");
  await closed(directory);
  await q("#quickPanel[data-page=dial]").waitFor();
  await choose(q("#quickClose"));
  await closed(q("#quickPanel"));

  await openDirectory();
  await choose(room);
  await q("#visit:not([inert]) #stage .walk-stick").waitFor();
  if(!mobile)await page.mouse.move(300,180);
  await choose(q("#menuButton"));
  await q("#menuButton span").waitFor();
  await checkReset(visit);
  await search(visit).fill("音量");
  await hits(visit).filter({hasText:/音樂|音量|聲音|音效|靜音/}).first().waitFor();
  await checkLayout(visit);
  await choose(visit.locator(".menu-clear"));
  await checkReset(visit);
  const title=await q("#tour option").nth(1).innerText();
  await search(visit).fill(title);
  await choose(hits(visit).filter({hasText:title}).first());
  await closed(visit);
  assert.equal(await q("#tour").inputValue(),"0");
  if(!mobile)await page.mouse.move(320,160);
  await choose(q("#menuButton"));
  await checkReset(visit);
  await choose(tab(visit,"settings"));
  await checkLayout(visit);
  await choose(tab(visit,"exhibits"));
  const lobby=visit.locator("[data-place-id=lobby]:visible");
  await lobby.waitFor();
  await checkLayout(visit);
  await choose(lobby);
  await closed(visit);
  await q("#hallEntrance[data-zone=lobby] #lobbyStage .walk-stick").waitFor();
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS visitor menus, search, garden views, dial settings, calligraphy and lobby return");
}finally{await browser.close();}
