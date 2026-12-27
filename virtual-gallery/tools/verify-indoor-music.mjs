// Run with the local gallery base URL and chromium or webkit. The fixture
// substitutes a DOM double before module import. No media is loaded or played.
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  page.setDefaultTimeout(4500);
  const index=await readFile(new URL("../index.html",import.meta.url),"utf8");
  const panel=index.match(/<aside id="lobbyMusicPanel"[\s\S]*?<\/aside>/)[0];
  const body='<meta name="viewport" content="width=device-width, initial-scale=1">'+
    '<button id="walk">walk</button><button id="lobbyMusic">music</button>'+
    '<div id="lobbyStage"></div><div id="music"></div>'+panel;
  const unexpected=[];
  page.on("pageerror",e=>unexpected.push(e.message));
  await page.route("**/*",route=>{
    const url=route.request().url();
    if(url===base+"indoor-qa.html")return route.fulfill({body,contentType:"text/html"});
    if(url===base+"lobby-music.js?v=audio166")return route.continue();
    unexpected.push(url);
    return route.abort();
  });
  async function visit(enable=true,fixedVolume=false){
    await page.goto(base+"indoor-qa.html");
    await page.evaluate(async ({enable,fixedVolume})=>{
      const {lobbyMusic}=await import("./lobby-music.js?v=audio166");
      const a=document.getElementById("music");
      window.events=[];
      Object.assign(a,{
        paused:true,currentTime:0,
        async play(){
          events.push([this.src,this.volume]);
          if(window.blocked)throw new DOMException("blocked","NotAllowedError");
          this.paused=false;this.dispatchEvent(new Event("playing"));
        },
        pause(){this.paused=true;this.dispatchEvent(new Event("pause"));},
        load(){}
      });
      window.media=a;
      if(fixedVolume){
        // Model a phone which accepts the volume setter but ignores it.
        Object.defineProperty(a,"volume",{get:()=>1,set(){}});
        window.AudioContext=class {
          state="running";
          currentTime=0;
          createGain(){
            const gain=window.output={value:0,setTargetAtTime(value){this.value=value;}};
            return {gain,connect(){}};
          }
          createMediaElementSource(){return {connect:node=>node};}
        };
      }
      window.player=lobbyMusic();
      if(enable)player.enableAmbience();
      player.setExhibition({volume:.91});
      window.hide=value=>{
        Object.defineProperty(document,"hidden",{configurable:true,value});
        document.dispatchEvent(new Event("visibilitychange"));
      };
    },{enable,fixedVolume});
  }
  const interact=async(selector="#walk")=>mobile?page.tap(selector):page.click(selector);
  const paused=()=>page.evaluate(()=>media.paused);
  const plays=()=>page.evaluate(()=>events.length);
  await visit();
  await interact();
  assert.equal(await plays(),0,"grounds stay silent");
  await page.evaluate(()=>{window.blocked=true;player.setIndoor(true);});
  assert.equal(await plays(),1);
  assert(await paused());
  await page.evaluate(()=>window.blocked=false);
  await interact();
  assert.deepEqual(await page.evaluate(()=>events[1]),["media/music/traumerei.mp3",.08]);
  assert(!await paused());
  await page.evaluate(()=>{
    media.currentTime=12;
    player.setAvailable(false);player.setRoom({volume:.85},true);
    player.setRoom(null);player.setIndoor(true);
  });
  assert.equal(await plays(),2,"no restart between indoor scenes");
  await page.evaluate(()=>hide(true));
  assert(await paused());
  await interact();
  assert.equal(await plays(),2,"no hidden play");
  await page.evaluate(()=>hide(false));
  assert(!await paused());
  await page.evaluate(()=>player.setRoom({id:"cinema"},false));
  assert(await paused());
  await interact();
  assert.equal(await plays(),3,"no music over films");
  await page.evaluate(()=>player.setRoom({id:"gallery"},true));
  assert.equal(await page.evaluate(()=>media.currentTime),12);
  await page.evaluate(()=>{player.setRoom(null);player.setAvailable(true);});
  await page.waitForFunction(()=>media.volume===.08);
  await interact("#lobbyMusic");
  await page.selectOption("#lobbyTrack","1");
  await page.evaluate(()=>{
    const slider=document.getElementById("vol");
    slider.value=23;slider.dispatchEvent(new Event("input"));
    player.setIndoor(false);
  });
  assert(await paused());
  await page.evaluate(()=>player.setIndoor(true));
  assert.deepEqual(await page.evaluate(()=>events.at(-1)),["media/music/nocturne.mp3",.23]);
  // A walk across the room changes actual gain smoothly while the dial
  // and the selected music stay put. Entering a gallery leaves a soft bed.
  const atStart=await plays();
  const immediate=await page.evaluate(()=>{player.setDistance(21);return media.volume;});
  assert.equal(immediate,.23);
  await page.waitForFunction(()=>media.volume<.062 && media.volume>.043);
  assert.equal(await page.locator("#vol").inputValue(),"23");
  await page.evaluate(()=>player.setDistance(.6));
  await page.waitForFunction(()=>media.volume>.222);
  await page.evaluate(()=>player.setDistance(.6,true));
  await page.waitForFunction(()=>Math.abs(media.volume-.23*.34)<.003);
  assert.equal(await page.locator("#vol").inputValue(),"23");
  await page.evaluate(()=>player.setDistance(.6,false));
  await page.waitForFunction(()=>media.volume>.222);
  await page.evaluate(()=>{player.setRoom({id:"calligraphy"},true);player.setDistance(100);});
  await page.waitForFunction(()=>Math.abs(media.volume-.23*.42)<.001);
  await page.evaluate(()=>{player.setRoom(null);player.setIndoor(true);});
  await page.waitForFunction(()=>media.volume>.222);
  assert.equal(await plays(),atStart);
  // Cross the door, turn around before the fade completes, then walk
  // well into the park. Only the complete departure may pause playback.
  const exit=()=>page.evaluate(()=>{
    player.setIndoor(false,true);
    player.setDistance(6,false,.40);
  });
  const reenter=()=>page.evaluate(()=>{
    player.setIndoor(true,true);
    player.setDistance(5,false,.5);
  });
  await exit();
  await page.waitForFunction(()=>media.volume<.09 && media.volume>.025);
  assert(!await paused());
  await reenter();
  await page.waitForFunction(()=>Math.abs(media.volume-.066)<.003);
  assert.equal(await plays(),atStart,"threshold reversal must not restart music");
  await exit();
  await page.evaluate(()=>player.setDistance(0,false,0));
  assert(!await paused(),"not an abrupt stop");
  await page.waitForFunction(()=>media.paused && media.volume===0);
  assert.equal(await page.locator("#vol").inputValue(),"23");
  assert.equal(await page.evaluate(()=>localStorage.getItem("museum.music.paused")),null);
  await reenter();
  assert.deepEqual(await page.evaluate(()=>events.at(-1)),["media/music/nocturne.mp3",0]);
  assert.equal(await page.evaluate(()=>media.currentTime),12);
  await page.waitForFunction(()=>media.volume>.05);
  await exit();
  await page.evaluate(()=>hide(true));
  assert(await paused(),"a hidden tab silences the doorway tail immediately");
  await page.evaluate(()=>hide(false));
  assert(await paused(),"the park cannot resume indoor music");
  await reenter();
  await page.evaluate(()=>player.setDistance(.6));
  await page.waitForFunction(()=>media.volume>.222);
  await interact("#lobbyMusic");
  await interact("#lobbyPlay");
  assert(await paused());
  await page.evaluate(()=>{player.setIndoor(false);player.setIndoor(true);hide(true);hide(false);});
  await interact();
  assert(await paused(),"explicit pause survives transitions");
  await visit();
  await page.evaluate(()=>player.setIndoor(true));
  await page.keyboard.press("ArrowUp");
  assert.equal(await plays(),0,"explicit pause persists");
  await interact("#lobbyMusic");
  await interact("#lobbyPlay");
  assert.equal(await page.evaluate(()=>media.volume),.23);
  await interact("#musicMute");
  await visit();
  await page.evaluate(()=>player.setIndoor(true));
  await interact();
  assert.equal(await plays(),0,"saved mute suppresses automatic playback");
  await page.evaluate(()=>localStorage.clear());
  await visit(false);
  await page.evaluate(()=>player.setIndoor(true));
  await interact();
  assert.equal(await plays(),0,"no default music in previews");
  await visit();
  await page.evaluate(()=>player.setRoom({id:"gallery"},true));
  assert.equal(await plays(),0,"no playback before interaction");
  await page.keyboard.press("w");
  assert.equal(await plays(),1,"direct entry via keyboard");
  assert.equal(await page.evaluate(()=>media.volume),.08*.42,"gallery diffuse level");
  await visit(true,true);
  await interact();
  await reenter();
  await page.waitForFunction(()=>window.output?.value>.015);
  await exit();
  await page.evaluate(()=>player.setDistance(0,false,0));
  await page.waitForFunction(()=>media.paused && output.value===0);
  await interact("#lobbyMusic");
  await interact("#lobbyPlay");
  assert(await page.evaluate(()=>!media.paused && output.value>0),"explicit menu playback remains available outside");
  assert.deepEqual(unexpected,[]);
  console.log(engine,"PASS indoor music intent, visibility, volume, pause and gesture retry");
}finally{await browser.close();}
