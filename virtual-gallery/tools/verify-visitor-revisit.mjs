// node tools/verify-visitor-revisit.mjs <gallery URL> [chromium|webkit]
// Exercise the actual menu with a delayed exhibition, then interrupt and
// recover a live, parked and active canvas. Use the shipped public fixture.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
const bytes=await readFile(new URL("../exhibitions.json",import.meta.url));
const shows=JSON.parse(bytes),row=shows[0]._galleryDirectory;
const offset=id=>row.slice(0,row.findIndex(s=>s.id===id)).reduce((n,s,i)=>n+s.bytes+2-(i===0?1:0),bytes.indexOf(10)+2);
const expected=shows.find(s=>s.id==="calligraphy").works.length;
let resume;
const gate=new Promise(r=>{resume=r;});
try{
  const page=await browser.newPage({...(phone?devices["iPhone 13"]:{viewport:{width:1280,height:800}}),
    timezoneId:"Asia/Taipei",reducedMotion:"reduce"});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/GL_INVALID|WebGL: INVALID|shader error|framebuffer incomplete/i.test(m.text()))errors.push(m.text().slice(0,120));});
  await page.addInitScript(async url=>{
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",url)),draw=T.Scene.prototype.onAfterRender;
    window.framesByStage={};
    window.lobbyImages=[];
    const getContext=HTMLCanvasElement.prototype.getContext;
    const seen=new WeakSet();
    window.surfaces=0;
    HTMLCanvasElement.prototype.getContext=function(kind,...args){
      const gl=getContext.call(this,kind,...args);
      if(kind==="webgl2" && gl && !seen.has(gl)){
        seen.add(gl);
        window.surfaces++;
        if(window.surfaces===1)setTimeout(()=>{
          // Change the desired stop twice during construction. Neither
          // request should need another renderer or overwrite the last URL.
          for(const dest of ["?entry=grounds&view=grove","?entry=lobby"]){
            history.pushState(null,"",dest);
            dispatchEvent(new PopStateEvent("popstate"));
          }
        },10);
      }
      return gl;
    };
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      const id=r.domElement.parentElement?.id;
      if(!["stage","lobbyStage"].includes(id)||r.getRenderTarget()||!c.isPerspectiveCamera)return;
      if(id==="lobbyStage" && !window.lobbyReady){
        const exhibition=s.getObjectByName("lobby-exhibition");
        const images=[];
        exhibition?.traverse(o=>{if(o.name==="lobby-artwork-face")images.push(o.material.map.image?.width||0);});
        window.lobbyImages=images;
      }
      const n=(framesByStage[id]?.n??0)+1;
      framesByStage[id]={n,scene:s.id,x:c.position.x,z:c.position.z,t:performance.now(),calls:r.info.render.calls};
    };
  },base);
  let loads=0;
  await page.route(/\/exhibitions\.json(?:\?.*)?$/,async route=>{
    const range=/bytes=(\d+)-(\d+)/.exec(route.request().headers().range??"");
    const start=range?+range[1]:0,end=range?Math.min(bytes.length-1,+range[2]):bytes.length-1;
    if(start===offset("calligraphy")){loads++;await gate;}
    const headers={ETag:'"gallery-revisit"',"Content-Type":"application/json"};
    if(range)headers["Content-Range"]="bytes "+start+"-"+end+"/"+bytes.length;
    await route.fulfill({status:range?206:200,headers,body:bytes.subarray(start,end+1)});
  });
  const get=s=>page.locator(s);
  const hit=async el=>phone?el.tap():el.click();
  async function choose(){
    await hit(get("#lobbyDirectory"));
    const menu=get("#lobbyDirectoryPanel");
    await menu.locator('input[type="search"]').fill("書法展廳");
    await hit(menu.locator(".menu-hits button:visible").filter({hasText:"書法展廳"}).filter({hasNotText:"作品清單"}).first());
  }
  const pose=id=>page.evaluate(key=>framesByStage[key],id);
  async function ready(id,after=0){
    await page.waitForFunction(({id,after})=>{
      const f=window.framesByStage?.[id];
      if(!f||f.t<=after||f.calls<10)return false;
      return id==="stage"? !visit.hidden&&!visit.inert&&hallEntrance.hidden&&roomWait.hidden:
        !hallEntrance.hidden&&visit.hidden&&lobbyMessage.hidden&&portalWait.hidden;
    },{id,after});
    return pose(id);
  }
  async function lose(id,restore){
    return page.evaluate(({id,restore})=>{
      const canvas=document.querySelector("#"+id+" canvas");
      const ext=canvas.getContext("webgl2").getExtension("WEBGL_lose_context");
      if(!ext)return false;
      if(restore)canvas.addEventListener("webglcontextlost",()=>setTimeout(()=>ext.restoreContext(),120),{once:true});
      ext.loseContext();
      return true;
    },{id,restore});
  }
  const now=()=>page.evaluate(()=>performance.now());
  await page.goto(base+"?entry=grounds",{waitUntil:"domcontentloaded"});
  const lobby=await ready("lobbyStage");
  assert.equal(new URL(page.url()).search,"?entry=lobby");
  assert.equal(await get("#hallEntrance").getAttribute("data-zone"),"lobby");
  assert.equal(await page.evaluate(()=>window.surfaces),1,"a destination change restarted construction");
  assert.ok(Math.abs(lobby.z)<6,"land in the lobby");
  await page.waitForFunction(()=>document.querySelectorAll("#lobbyStage canvas").length>0);
  await page.waitForFunction(()=>document.querySelector("[data-show=calligraphy]"));
  await page.waitForFunction(n=>lobbyImages.length===n && lobbyImages.every(w=>w>400),shows.find(s=>s.id==="lobby").works.length);
  await page.evaluate(()=>window.lobbyReady=true);
  await choose();
  await get("#portalWait").waitFor();
  assert.match(page.url(),/#calligraphy$/);
  assert.match(await get("#portalWait").innerText(),/書法展廳/);
  await hit(get("#portalBack"));
  await get("#portalWait").waitFor({state:"hidden"});
  assert.equal(new URL(page.url()).hash,"");
  await choose();
  await get("#portalWait").waitFor();
  resume();
  const first=await ready("stage");
  assert.equal(await get("#tour option").count(),expected+1);
  const paused=await pose("lobbyStage");
  await page.waitForTimeout(350);
  assert.equal((await pose("lobbyStage")).n,paused.n);
  const at=await now();
  await page.goBack();
  const back=await ready("lobbyStage",at);
  assert.equal(back.scene,lobby.scene);
  const stopped=await pose("stage");
  await page.waitForTimeout(240);
  assert.equal((await pose("stage")).n,stopped.n);
  const via=await now();
  await page.goForward();
  const second=await ready("stage",via);
  assert.equal(second.scene,first.scene);
  assert.equal(loads,1);
  console.log(engine,"lobby and exhibition retained; one wall response; back and forward ms",Math.round(back.t-at),Math.round(second.t-via));
  if(await lose("stage",true)){
    await page.waitForFunction(id=>framesByStage.stage.scene!==id,second.scene);
    const recovered=await ready("stage");
    assert.equal(await get("#tour option").count(),expected+1);
    assert.equal(await get(".gallery-fallback").count(),0);
    const t=await now();
    await page.goBack();
    await ready("lobbyStage",t);
    await lose("stage",true);
    await get("#stage canvas").waitFor({state:"detached"});
    const ticket=await now();
    await page.goForward();
    const rebuilt=await ready("stage",ticket);
    assert.notEqual(rebuilt.scene,recovered.scene);
    console.log(engine,"lost foreground and suspended exhibition recovered");
  }
  const stamp=await now();
  await page.goBack();
  const lobbyAgain=await ready("lobbyStage",stamp);
  if(await lose("lobbyStage",false)){
    await page.waitForFunction(id=>framesByStage.lobbyStage.scene!==id,lobbyAgain.scene);
    await ready("lobbyStage",stamp);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS interrupted requests, room visibility, suspended frames and GPU recovery");
}finally{resume();await browser.close();}
