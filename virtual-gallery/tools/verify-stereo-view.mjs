// Usage: node tools/verify-stereo-view.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1320,height:810}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  // Read the last rendered pose. Only the browser sends input, including on
  // phones where tapping a key must unlock audio in the original gesture.
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    document.addEventListener("pointerup",()=>{window.tappedAt=performance.now();},true);
    const {Scene,Vector3}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || canvas.parentElement?.id!=="lobbyStage" || !camera.isPerspectiveCamera)return;
      const cabinet=scene.getObjectByName("lobby-stereo");
      if(!cabinet)return;
      const rect=canvas.getBoundingClientRect();
      // Local centres of the visible decals and grilles, independent of the
      // collision boxes used for picking in lobby-stereo.js.
      function point(x,y,z){
        const p=new Vector3(x,y,z).applyMatrix4(cabinet.matrixWorld).project(camera);
        return [rect.left+rect.width*(1+p.x)/2,rect.top+rect.height*(1-p.y)/2];
      }
      const pose=[...camera.position.toArray(),...camera.getWorldDirection(new Vector3()).toArray(),camera.fov];
      const prev=window.stereoView;
      const movedAt=prev && pose.every((v,i)=>v===prev.pose[i])?prev.movedAt:performance.now();
      const left=point(-.436,1.069,.165),right=point(.436,1.069,.165);
      window.stereoView={pose,movedAt,left,right,fill:(right[0]-left[0])/rect.width,
        frontFloor:point(0,.005,1.02),sideFloor:point(1.2,.005,1.5),
        display:point(0,1.105,.1865),speakers:[-.278,.278].map(x=>point(x,1.069,.194)),
        keys:[-2,-1,0,1,2].map(i=>point(i*.062,.999,.1924))};
    };
  },base);
  const q=s=>page.locator(s);
  const press=s=>mobile?q(s).tap():q(s).click();
  const hit=([x,y])=>mobile?page.touchscreen.tap(x,y):page.mouse.click(x,y);
  const panel=q("#lobbyMusicPanel"),audio=q("#music"),back=q("#stereoBack");
  const volume=()=>q("#vol").evaluate(s=>s.valueAsNumber);
  const playing=(index,from=0)=>page.waitForFunction(({index,from})=>{
    const a=document.getElementById("music");
    return document.getElementById("lobbyTrack").selectedIndex===index && !a.paused && !a.error && a.currentTime>from+.1;
  },{index,from},{timeout:10000});
  const approach=async point=>{
    await hit(point);
    await Promise.all([
      back.waitFor({timeout:2500}),
      page.waitForFunction(()=>window.stereoView.fill>.55 && performance.now()-window.stereoView.movedAt>120,null,{timeout:2500})
    ]);
    assert(await panel.isHidden(),"approach without a floating panel");
    return page.evaluate(()=>window.stereoView);
  };
  const returned=async pose=>{
    await back.waitFor({state:"hidden",timeout:2500});
    // The lens update in fitView rounds differences below .005 degrees.
    await page.waitForFunction(pose=>pose.every((v,i)=>Math.abs(v-window.stereoView.pose[i])<(i===6?.005:.001)),pose,{timeout:2500});
  };

  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await q("#lobbyStage .walk-stick").waitFor();
  await page.waitForFunction(()=>window.stereoView && !document.getElementById("lobbyMusic").hidden);
  const start=await page.evaluate(()=>window.stereoView);
  assert(start.fill<.3 && await back.isHidden());
  // The aisle now moves the visitor to the tapped spot. Only the cabinet and
  // the short strip directly in front of it should activate the stereo view.
  assert(await audio.evaluate(a=>a.paused),"wait for the first interaction");
  await hit(start.sideFloor);
  await page.waitForFunction(([x,,z])=>{
    const {pose,movedAt}=window.stereoView;
    return Math.hypot(pose[0]-x,pose[2]-z)>.45 && performance.now()-movedAt>140;
  },start.pose,{timeout:3500});
  assert(await back.isHidden() && await panel.isHidden());
  await page.keyboard.press("r");
  await returned(start.pose);
  const fromFloor=await approach(start.frontFloor);
  await playing(0);
  assert.equal(await volume(),8);
  await page.waitForFunction(()=>document.getElementById("music").volume>.07);
  const near=await audio.evaluate(a=>a.volume);

  await press("#stereoBack");
  await returned(start.pose);

  await page.waitForFunction(near=>document.getElementById("music").volume<near*.8,near);
  const far=await audio.evaluate(a=>a.volume);
  assert.equal(await volume(),8,"walking away never changes the slider");
  console.log(engine,"lobby amplitude near, far",near,far);
  // Even a distant click precisely on the play symbol should only approach.
  const view=await approach(start.keys[2]);
  assert(fromFloor.pose.every((v,i)=>Math.abs(v-view.pose[i])<.005),"the floor and cabinet lead to the same pose");
  const elapsed=await page.evaluate(()=>Math.round(window.stereoView.movedAt-window.tappedAt));
  const {width,height}=page.viewportSize();
  assert(view.left[0]>0 && view.right[0]<width && Math.abs(view.display[0]-width/2)<width*.04,"centre the whole stereo");
  assert(Math.abs(view.left[1]-view.right[1])<2 && Math.abs(view.pose[3])<.03,"face the cabinet squarely");
  assert(view.display[1]>height*.2 && view.keys[2][1]<height*.8,"keep controls away from the edges");
  await playing(0);
  await page.waitForFunction(()=>document.getElementById("music").volume>.07);
  assert.equal(await volume(),8);
  for(const speaker of view.speakers){
    await hit(speaker);
    assert(await panel.isHidden() && await back.isVisible(),"grille taps stay in the close-up");
  }
  const [softer,previous,play,next,louder]=view.keys;
  await hit(play);
  await page.waitForFunction(()=>document.getElementById("music").paused);
  await hit(play);
  await playing(0);
  const first=await audio.evaluate(a=>a.currentSrc);
  const initialVolume=await volume();
  await hit(softer);
  assert.equal(await volume(),initialVolume-5);
  await hit(louder);
  assert.equal(await volume(),initialVolume);
  await hit(next);
  await playing(1);
  assert.notEqual(await audio.evaluate(a=>a.currentSrc),first);
  await hit(previous);
  await playing(0);
  assert.equal(await audio.evaluate(a=>a.currentSrc),first);
  await hit(play);
  await page.waitForFunction(()=>document.getElementById("music").paused);
  assert(await panel.isHidden(),"using the five keys never opens the picker");
  const pausedAt=await audio.evaluate(a=>a.currentTime);
  await hit(play);
  await playing(0,pausedAt);
  const resumedAt=await audio.evaluate(a=>{
    window.interruptions=[];
    for(const event of ["pause","emptied","loadstart"])a.addEventListener(event,()=>window.interruptions.push(event));
    return a.currentTime;
  });
  await hit(view.display);
  await panel.waitFor();
  await press("#lobbyMusicClose");
  await back.waitFor();
  await press("#stereoBack");
  await returned(start.pose);

  // Repeat from the grille. Escape closes the picker first, then leaves the stereo.
  const again=await approach(start.speakers[0]);
  assert(Math.abs(again.fill-view.fill)<.001,"repeated visits should have the same framing");
  await hit(again.display);
  await panel.waitFor();
  await page.keyboard.press("Escape");
  await panel.waitFor({state:"hidden",timeout:2000});
  assert(await back.isVisible());
  await page.keyboard.press("Escape");
  await returned(start.pose);

  await press("#lobbyDirectory");
  await press("#lobbyDirectoryPanel [data-music-open]");
  await q("#lobbyDirectoryPanel #lobbyMusicPanel").waitFor();
  await press("#lobbyMusicClose");
  await press('#lobbyDirectoryPanel [data-show="calligraphy"]');
  await q("#visit:not([inert]) #stage .walk-stick").waitFor();
  assert(await panel.isHidden() && await back.isHidden());
  if(!mobile)await page.mouse.move(326,175);
  await press("#menuButton");
  await press("#visitMenu [data-music-open]");
  await q("#visitMenu #lobbyMusicPanel").waitFor();
  await playing(0,resumedAt);
  assert.equal(await audio.evaluate(a=>a.currentSrc),first);
  assert.deepEqual(await page.evaluate(()=>window.interruptions),[],"music continues across menus and rooms");
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS front floor, free aisle, stereo approach ("+elapsed+" ms, "+Math.round(view.fill*100)+"% width), five keys, display, return, re-entry, Escape, both menus and uninterrupted playback");
}finally{await browser.close();}
