// node tools/verify-cinema.mjs http://127.0.0.1:19005/virtual-gallery/ chromium
// Exercise the deployed page with a deterministic programme and a real local MP4.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1360,height:820}});
  page.setDefaultTimeout(18000);
  const errors=[],q=s=>page.locator(s),click=s=>mobile?q(s).tap():q(s).click();
  page.on("pageerror",e=>errors.push(e.message));
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url),"utf8"));
  const cinema=shows.find(show=>show.id==="cinema");
  const movie={...cinema.works[0],title:"播放測試",type:"影片",room:"影音館",src:"media/motion.mp4"};
  cinema.works=[movie,{...movie,id:"another",title:"第二部影片"}];
  await page.route("**/exhibitions.json*",r=>r.fulfill({json:shows}));
  const direct=new URL("?entry=lobby#cinema",base).href;
  const room=q(".cinema-room"),video=q(".cinema-room video");
  const playing=()=>page.waitForFunction(()=>{
    const v=document.querySelector(".cinema-room video");
    return !v.paused && v.currentTime>.15 && v.videoWidth>0;
  });
  const paused=()=>page.waitForFunction(()=>document.querySelector(".cinema-room video").paused);
  const button=name=>'[data-key="'+name+'"]';
  await page.goto(direct,{waitUntil:"domcontentloaded"});
  await room.waitFor();
  await q("#stage").focus();
  await page.keyboard.press("Space");
  await playing();
  await page.keyboard.press("Space");
  await paused();
  await page.keyboard.press("ArrowRight");
  assert(await video.evaluate(v=>v.currentTime>=4.9));
  await page.keyboard.press("m");
  assert(await video.evaluate(v=>v.muted));
  await click(button("sound"));
  assert(await video.evaluate(v=>!v.muted));
  const seek=q(".cinema-timeline input"),pos=await seek.boundingBox();
  const seekTarget={x:pos.width*.33,y:pos.height/2};
  if(mobile)await seek.tap({position:seekTarget});else await seek.click({position:seekTarget});
  assert(await video.evaluate(v=>Math.abs(v.currentTime-2)<.55));
  const volume=q('.cinema-buttons input');
  await volume.focus();await page.keyboard.press("Home");
  assert(await video.evaluate(v=>v.muted || v.volume===0));
  await page.keyboard.press("End");
  assert(await video.evaluate(v=>!v.muted && v.volume>0));
  await click(button("next"));
  assert.equal(await q(".cinema-title strong").textContent(),"第二部影片");
  await click(".cinema-start");await playing();
  await click(button("prev"));await playing();
  assert.equal(await q(".cinema-title strong").textContent(),movie.title);
  await click(button("play"));await paused();
  assert.equal(await video.evaluate(v=>getComputedStyle(v).objectFit),"contain");
  await click(button("full"));
  await page.waitForFunction(()=>document.querySelector(".cinema-expanded") || document.querySelector(".cinema-room video").webkitDisplayingFullscreen);
  if(await q(".cinema-expanded").count())await click(button("full"));
  else await video.evaluate(v=>v.webkitExitFullscreen());
  await click("#menuButton");
  await q("#visitMenu").waitFor();
  for(const s of ["#studyArt","#startRoomTour","#visitMenu [data-music-open]","#quickControls","#nextStop"])
    assert(!await q(s).isVisible(),s);
  for(const s of ["#visitShows","#leave","#visitMore"])assert(await q(s).isVisible(),s);
  await click("#menuButton");
  await click(button("play"));await playing();
  const film=await video.elementHandle();
  await click("#homeView");
  await q("#hallEntrance").waitFor();
  await room.waitFor({state:"detached"});
  assert(await film.evaluate(v=>v.paused && !v.hasAttribute("src")));
  // A draft without films is previewable before the first public release.
  const preview=new URL("cinema-empty",base).href;
  await page.route(preview,r=>r.fulfill({contentType:"text/html",body:'<!DOCTYPE html><link rel="stylesheet" href="./cinema.css"><div id="stage"></div>'}));
  await page.goto(preview);
  await page.evaluate(async()=>{
    const {cinema}=await import("./cinema.js");
    const empty=cinema(document.getElementById("stage"),[]);
    await empty.ready;
  });
  await q(".cinema-slate").waitFor();
  assert(!await q(".cinema-controls").isVisible());
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"cinema entry, keys, native playback, seek, mute, navigation, fullscreen, return, empty programme");
}finally{await browser.close();}
