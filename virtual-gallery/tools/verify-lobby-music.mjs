// Usage: node tools/verify-lobby-music.mjs http://127.0.0.1:19005/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:750}});
  const errors=[],requests=[];
  page.on("pageerror",e=>errors.push(e.message));
  // Exercise the site's frame lifecycle without depending on third-party cookies or live ads.
  await page.route("https://www.youtube.com/**",route=>{
    requests.push(route.request().url());
    return route.fulfill({body:"",contentType:"text/html"});
  });
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url),"utf8"));
  const lobby=shows.find(s=>s.id==="lobby");
  const mp3=await readFile(new URL("../media/ambient.mp3",import.meta.url),"base64");
  Object.assign(lobby,{works:[],playlist:["data:audio/mpeg;base64,"+mp3,"media/ambient.mp3"],playlistTitles:["庭院的小夜曲"]});
  await page.route("**/exhibitions.json*",route=>route.fulfill({json:shows}));
  const q=s=>page.locator(s);
  const frame=q("#lobbyMedia iframe"),panel=q("#lobbyMusicPanel");
  const choose=async s=>mobile?q(s).tap():q(s).click();
  const checkBounds=async()=>{
    const video=await frame.boundingBox();
    assert(video.width>=200 && video.height>=200);
    const box=await panel.boundingBox();
    assert(box.x>=0 && box.y>=0 && box.x+box.width<=page.viewportSize().width+.5 &&
      box.y+box.height<=page.viewportSize().height+.5);
    for(const s of ["#lobbyDirectory","#lobbyStage .walk-stick"]){
      const item=await q(s).boundingBox();
      if(!item)continue;
      assert(box.x+box.width<=item.x || box.y+box.height<=item.y ||
        item.x+item.width<=box.x || item.y+item.height<=box.y);
    }
  };
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await q("#lobbyStage .walk-stick").waitFor();
  await q("#lobbyTrack option").filter({hasText:"庭院的小夜曲"}).waitFor({state:"attached"});
  assert.equal(requests.length,0);
  assert.equal(await frame.count(),0);
  await choose("#lobbyMusic");
  await checkBounds();
  assert.match(await frame.getAttribute("src"),/\/embed\/pO609FvLvtc\?playsinline=1$/);
  await choose("#lobbyNext");
  for(const s of [await frame.getAttribute("src"),await q("#lobbyWatch").getAttribute("href")]){
    assert(s.includes("gStD9yTDxgE"));
    assert.equal(new URL(s).searchParams.get("list"),"PLFPTWyLuntz8LvYUZKJIKxPkjIg8dlQR2");
  }
  await choose("#lobbyNext");
  assert.match(await frame.getAttribute("src"),/\/embed\/-MEjaHzrcuU\?playsinline=1$/);
  const ids=["1prweT95Mo0","ERw-7ethThU","2WfaotSK3mI"];
  for(const id of ids){
    await choose("#lobbyNext");
    assert((await frame.getAttribute("src")).includes("/embed/"+id+"?"));
  }
  await choose("#lobbyNext");
  assert.equal(await frame.count(),0);
  assert(await q("#lobbyWatch").isHidden());
  const audio=q("#lobbyMedia audio");
  assert.equal(await audio.getAttribute("aria-label"),"庭院的小夜曲");
  assert(await audio.evaluate(a=>a.paused && !a.autoplay && a.controls));
  await audio.evaluate(async a=>{window.firstTrack=a;await a.play();});
  await page.waitForFunction(()=>window.firstTrack.currentTime>0);
  await choose("#lobbyNext");
  assert(await page.evaluate(()=>window.firstTrack.paused && !window.firstTrack.hasAttribute("src")));
  assert.equal(await audio.getAttribute("aria-label"),"大廳音軌 2");
  await choose("#lobbyNext");
  assert.equal(await audio.count(),0);
  assert.match(await frame.getAttribute("src"),/pO609FvLvtc/);
  await choose("#lobbyMusicClose");
  assert(await panel.isHidden());
  assert.equal(await frame.count(),0);
  await choose("#lobbyMusic");
  await choose("#lobbyDirectory");
  assert(await panel.isHidden());
  assert.equal(await frame.count(),0);
  await choose('#lobbyDirectoryClose');
  await choose("#lobbyMusic");
  await page.evaluate(()=>{location.hash="calligraphy";});
  await q("#visit:not([inert]) #stage .walk-stick").waitFor();
  assert(await panel.isHidden());
  assert.equal(await frame.count(),0);
  // The publication component runs on fixture data only. No sign-in or writes.
  await page.route("**/music-qa.html",r=>r.fulfill({body:"<main></main>",contentType:"text/html"}));
  await page.goto(base+"music-qa.html");
  const ui=await page.evaluate(async()=>{
    const {createPublicationControls}=await import("./admin/publication-ui.js");
    const host=document.querySelector("main"),show={id:"lobby",title:"大廳",ids:[],playlist:["media/ambient.mp3"]};
    let sent=0;
    const controls=createPublicationControls({host,show,onConfirm:()=>sent++});
    const publish=host.querySelector("[data-act=publish]");
    controls.update({state:"draft",canPublish:true});
    const allowed=!publish.hidden && !publish.disabled && host.querySelector("[data-publication-count]").textContent.includes("1 首音樂");
    await publish.onclick();
    controls.update({state:"changed",canPublish:true,sourceAtCheck:{works:[{id:"existing"}]}});
    let warned=false;
    window.confirm=text=>{warned=text.includes("撤下 1 件作品");return false;};
    await publish.onclick();
    show.id="other";
    controls.update({state:"draft",canPublish:false});
    const blocked=publish.hidden && publish.disabled;
    controls.dispose();
    return {allowed,sent,warned,blocked};
  });
  assert.deepEqual(ui,{allowed:true,sent:1,warned:true,blocked:true});
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS lobby-only music, six videos, album link, native audio, teardown, room entry, music-only publication UI");
}finally{await browser.close();}
