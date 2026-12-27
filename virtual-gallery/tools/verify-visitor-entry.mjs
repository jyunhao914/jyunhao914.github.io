// node tools/verify-visitor-entry.mjs http://127.0.0.1:20284/virtual-gallery/ [webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [url,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  for(const failure of ["catalogue","lobby","app"]){
    const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1360,height:790}});
    p.setDefaultTimeout(45000);
    const scripts=new Set(),errors=[];
    let documents=0,interruptions=0;
    p.on("pageerror",e=>errors.push(e.message));
    p.on("request",r=>{
      if(r.isNavigationRequest() && r.frame()===p.mainFrame())documents++;
      const path=new URL(r.url()).pathname;
      if(path.endsWith(".js"))scripts.add(path.split("/").at(-1));
    });
    await p.route("**/media/music/**",r=>r.abort());
    let offline=failure==="catalogue";
    if(offline){
      await p.route("**/exhibitions.json*",r=>{
        if(!offline)return r.continue();
        interruptions++;
        return r.fulfill({status:503,body:"offline"});
      });
    }else{
      await p.route("**/visit-"+failure+".min.js?*",r=>{interruptions++;return r.abort();});
    }
    await p.goto(url+"?check=entry#entrance",{waitUntil:"commit"});
    await p.waitForFunction(()=>document.querySelector("#lobbyStage:not(.garden-opening) canvas") &&
      document.getElementById("lobbyMessage")?.hidden);
    assert(interruptions>0);
    assert.equal(new URL(p.url()).searchParams.get("check"),"entry");
    assert.equal(documents,offline?1:2);
    if(offline){
      assert(scripts.has("visit-lobby.min.js"));
      assert(!scripts.has("visit-gallery.min.js") && !scripts.has("lobby.js"));
      assert(scripts.size<=18,[...scripts].join(", "));
      await p.waitForFunction(()=>!document.getElementById("reloadDirectory").hidden);
      offline=false;
      await p.evaluate(()=>{
        window.originalCanvas=document.querySelector("#lobbyStage canvas");
        document.getElementById("reloadDirectory").click();
      });
    }else{
      assert.equal(new URL(p.url()).searchParams.get("modules"),"source");
      assert(scripts.has("lobby.js"));
    }
    await p.waitForFunction(()=>document.querySelector("#hallList [data-show]") &&
      document.getElementById("reloadDirectory").hidden);
    if(failure==="catalogue")assert(await p.evaluate(()=>window.originalCanvas===document.querySelector("#lobbyStage canvas")));
    assert.deepEqual(errors,[]);
    console.log(engine,failure,{documents,interruptions,scripts:scripts.size});
    await p.close();
  }
}finally{await browser.close()}
