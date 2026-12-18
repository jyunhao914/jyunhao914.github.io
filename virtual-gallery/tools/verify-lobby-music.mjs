// Usage: node tools/verify-lobby-music.mjs http://127.0.0.1:19005/virtual-gallery/ webkit
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:750}});
  const errors=[],requests=[],remote=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("request",request=>{
    const {hostname,pathname}=new URL(request.url());
    if(/\.(mp3|m4a|wav|ogg)$/i.test(pathname))requests.push(pathname);
    if(/(^|\.)(youtube(-nocookie)?\.com|youtu\.be|googlevideo\.com)$/i.test(hostname))remote.push(request.url());
  });
  // Exercise real MP3 decoding, including an upload. Never load third-party players.
  const shows=JSON.parse(await readFile(new URL("../exhibitions.json",import.meta.url),"utf8"));
  const lobby=shows.find(s=>s.id==="lobby");
  const mp3=await readFile(new URL("../media/ambient.mp3",import.meta.url),"base64");
  Object.assign(lobby,{works:[],playlist:["data:audio/mpeg;base64,"+mp3,"media/ambient.mp3"],playlistTitles:["庭院的小夜曲"]});
  await page.route("**/exhibitions.json*",route=>route.fulfill({json:shows}));
  const q=s=>page.locator(s);
  const panel=q("#lobbyMusicPanel"),audio=q("audio#music"),picker=q("#lobbyTrack");
  const choose=async s=>mobile?q(s).tap():q(s).click();
  const open=async()=>{
    if(await panel.isHidden())await choose("#lobbyMusic");
    await panel.waitFor();
  };
  const close=async()=>{
    if(await panel.isVisible())await choose("#lobbyMusicClose");
    await panel.waitFor({state:"hidden"});
  };
  const stereo=action=>q("#lobbyStage").evaluate((stage,action)=>{
    stage.dispatchEvent(new CustomEvent("lobbystereo",{detail:{action}}));
  },action);
  const waitPlaying=async(from=0)=>page.waitForFunction(from=>{
    const a=document.getElementById("music");
    return !a.paused && !a.error && a.currentTime>from+.1;
  },from,{timeout:15000});
  const volume=()=>q("#vol").evaluate(el=>el.valueAsNumber);
  const checkVolume=async n=>page.waitForFunction(n=>
    Math.abs(window.stereo?.volume*100-n)<.1,n,{timeout:2500});
  const checkBounds=async()=>{
    const box=await panel.boundingBox(),screen=page.viewportSize();
    assert(box && box.x>=-.5 && box.y>=-.5 && box.x+box.width<=screen.width+.5 &&
      box.y+box.height<=screen.height+.5,"music controls stay on screen");
  };
  const ready=async()=>{
    await q("#lobbyStage .walk-stick").waitFor();
    await q("#lobbyTrack option").filter({hasText:"庭院的小夜曲"}).waitFor({state:"attached"});
  };
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await ready();
  assert.equal(await audio.count(),1);
  assert.equal(await q("#lobbyTrack option").count(),8);
  assert(await audio.evaluate(a=>a.paused && !a.autoplay));
  assert.deepEqual(requests,[],"opening the gallery must not fetch a track");
  await page.evaluate(()=>{
    document.getElementById("lobbyStage").addEventListener("stereostate",e=>{window.stereo=e.detail;});
  });
  await open();
  await checkBounds();
  assert.equal(await panel.locator("iframe,video").count(),0);
  await choose("#lobbyPlay");
  await waitPlaying();
  const first=await audio.evaluate(a=>a.currentSrc);
  assert.match(first,/\/media\/music\/[^/]+\.mp3$/i);
  await page.waitForFunction(()=>window.stereo?.playing && window.stereo.title);
  await open();
  await q("#vol").evaluate(el=>{
    el.value="37";
    for(const event of ["input","change"])el.dispatchEvent(new Event(event,{bubbles:true}));
  });
  await checkVolume(37);
  await choose("#musicMute");
  await checkVolume(0);
  await choose("#musicMute");
  await checkVolume(37);
  assert.equal(await volume(),37);
  await choose("#lobbyPlay");
  await page.waitForFunction(()=>document.getElementById("music").paused && !window.stereo.playing);
  const pausedAt=await audio.evaluate(a=>a.currentTime);
  await choose("#lobbyPlay");
  await waitPlaying(pausedAt);
  await open();
  await choose("#lobbyNext");
  await page.waitForFunction(first=>{
    const src=document.getElementById("music").currentSrc;
    return src && src!==first;
  },first);
  await waitPlaying();
  await open();
  await choose("#lobbyPrevious");
  await page.waitForFunction(first=>document.getElementById("music").currentSrc===first,first);
  await waitPlaying();
  await open();
  await picker.selectOption({label:"庭院的小夜曲"});
  await page.waitForFunction(()=>document.getElementById("music").currentSrc.startsWith("data:audio/"));
  await waitPlaying();
  await close();

  // The 3D cabinet and both menus must drive the same transport.
  await stereo("softer");
  const lower=await volume();
  assert(lower<37 && lower>0);
  await checkVolume(lower);
  await stereo("louder");
  await checkVolume(37);
  await stereo("play");
  await page.waitForFunction(()=>document.getElementById("music").paused);
  await stereo("play");
  await waitPlaying();
  await stereo("previous");
  await page.waitForFunction(()=>document.getElementById("music").currentSrc.includes("/media/music/"));
  await waitPlaying();
  await stereo("open");
  await panel.waitFor();
  await close();
  await choose("#lobbyDirectory");
  await choose("#lobbyDirectoryPanel [data-music-open]");
  await q("#lobbyDirectoryPanel #lobbyMusicPanel").waitFor();
  await close();
  await choose("#lobbyDirectoryClose");
  await open();
  await audio.evaluate(a=>{
    window.transport=a;
    window.interruptions=[];
    for(const event of ["pause","loadstart","emptied"])a.addEventListener(event,()=>window.interruptions.push(event));
  });
  const checkContinuous=async from=>{
    await waitPlaying(from);
    assert(await audio.evaluate(a=>a===window.transport));
    assert.deepEqual(await page.evaluate(()=>window.interruptions),[],"closing controls and crossing rooms should never restart playback");
    return audio.evaluate(a=>a.currentTime);
  };
  const time=await audio.evaluate(a=>a.currentTime);
  await close();
  const enterAt=await checkContinuous(time);
  await choose("#lobbyDirectory");
  await choose('[data-show="calligraphy"]');
  await q("#visit:not([inert]) #stage .walk-stick").waitFor();
  assert(await panel.isHidden());
  const roomAt=await checkContinuous(enterAt);
  if(!mobile)await page.mouse.move(326,175);
  await choose("#menuButton");
  const roomMusic="#visitMenu [data-music-open]";
  if(await q(roomMusic).isHidden() && await q("#visitMore [data-music-open]").count())await choose("#visitMore > summary");
  await choose(roomMusic);
  await q("#visitMenu #lobbyMusicPanel").waitFor();
  assert.equal(await volume(),37);
  await close();
  if(await q("#visitMenu").isVisible())await choose("#menuButton");
  if(!mobile)await page.mouse.move(330,165);
  await choose("#homeView");
  await q("#visit").waitFor({state:"hidden"});
  await ready();
  await checkContinuous(roomAt);
  await open();
  await choose("#lobbyPlay");
  await page.reload({waitUntil:"domcontentloaded"});
  await ready();
  await open();
  assert.equal(await volume(),37,"remember visitor volume");
  assert(await audio.evaluate(a=>a.paused),"reload must not start audio");
  assert.equal(await q("iframe").count(),0);
  assert.deepEqual(remote,[]);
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
  console.log(engine,"PASS on-demand music, playback, uploads, cabinet, menus, volume and mute, continuous room transitions and music-only publication UI");
}finally{await browser.close();}
