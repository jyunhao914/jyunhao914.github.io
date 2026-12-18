// node tools/verify-login.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
// Fresh contexts and synthetic records only. Never contact a real identity or file service.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";

const [base,engine="chromium"]=process.argv.slice(2);
const home=new URL("admin/",base);
assert(["localhost","127.0.0.1","[::1]"].includes(home.hostname),"Use the local gallery server");
const mobile=engine==="webkit";
const browser=mobile ? await webkit.launch() : await chromium.launch({channel:"chrome"});
const user={owner:false,library:true,layout:true};
const pointer=Buffer.from(JSON.stringify({format:"virtual-gallery/drive-1"})).toString("base64");
const denied="測試工作階段已到期";

async function exercise(kind){
  const page=await browser.newPage({...mobile?devices["iPhone 13"]:{viewport:{width:1280,height:760}},serviceWorkers:"block"});
  page.setDefaultTimeout(10000);
  const errors=[],calls=[],blocked=[],loginImages=[];
  page.on("request",request=>{
    if(request.resourceType()==="image")loginImages.push(request.url());
  });
  page.on("pageerror",error=>errors.push(error.message));
  const get=s=>page.locator(s);
  const owner=kind==="owner", desk=kind==="desk", music=kind==="music";
  // Use different tiny originals so a content cache cannot bypass the test.
  const images=await page.evaluate(()=>Array.from({length:5},(_,i)=>{
    const canvas=document.createElement("canvas");
    canvas.width=canvas.height=4;
    const ctx=canvas.getContext("2d");
    ctx.fillStyle="rgb(0, "+(i*40)+", 50)";ctx.fillRect(0,0,4,4);
    return canvas.toDataURL().split(",")[1];
  }));
  const arts=images.map((bytes,i)=>({
    id:String(160290+i),title:"測試作品 "+(i+1),artist:"虛構畫家",category:"書法",type:"圖片",
    width:.5,height:1,x:i-2,y:1.55,wall:0,room:"書法展廳",
    src:{$drive:"image-"+i,type:"image/png",sha:createHash("sha256").update(bytes,"base64").digest("hex")}
  }));
  const draft={rev:12,arts,shows:desk?[{
    id:"calligraphy",title:"測試書法展",ids:arts.map(a=>a.id),layout:{},playlist:[]
  }]:[]};
  let unblock;
  const gate=new Promise(resolve=>{unblock=resolve;});
  await page.route("**/*",async route=>{
    const request=route.request(),url=new URL(request.url());
    const reply=json=>route.fulfill({json,headers:{"Access-Control-Allow-Origin":"*"}});
    if(url.origin===home.origin && request.method()==="GET"){
      if(url.pathname.endsWith("/exhibitions.json"))return reply([]);
      if(url.pathname===home.pathname || /\.(js|css|svg|png|jpe?g|webp|woff2?)$/i.test(url.pathname))
        return route.continue();
    }
    // The 3D preview can request daylight conditions after the desk opens.
    if(desk && url.hostname==="mesonet.agron.iastate.edu" && url.pathname==="/api/1/currents.json")return reply({data:[]});
    if(url.hostname==="api.github.com" && owner && request.method()==="GET"){
      if(url.pathname==="/user")return reply({login:"jyunhao914"});
      if(url.pathname.endsWith("/contents/studio.json"))return reply({content:pointer,encoding:"base64",sha:"mock"});
      if(/^\/repos\/[^/]+\/[^/]+$/.test(url.pathname))return reply({private:true,permissions:{push:true}});
    }
    if(url.hostname==="script.google.com"){
      if(request.method()==="GET" && owner)return reply({ready:true,service:"gallery-drive-1"});
      const body=request.postDataJSON();
      calls.push(body.op);
      switch(body.op){
        case "me":return reply(kind==="expired"?{ok:false,status:401,error:denied}:{ok:true,user});
        case "resume":return reply({ok:true,token:"test-only",accessUntil:Date.now()+600000});
        case "owner":return reply({ok:true,key:"test-owner"});
        case "read":return reply({ok:true,data:body.rev===draft.rev?null:draft});
        case "media":{
          const original=images[Number(body.id.slice(6))];
          if(!original)break;
          await gate;
          return reply({ok:true,base64:original});
        }
        case "logout":return reply({ok:true});
      }
    }
    blocked.push(request.method()+" "+url.hostname+url.pathname);
    return route.abort();
  });
  if(kind!=="fresh")await page.addInitScript(key=>sessionStorage.setItem(key,"mock-session"),
    owner?"virtual-gallery.oauth.session":"vg.google.session");
  try{
    const start=performance.now();
    await page.goto(home.href+(music?"?show=lobby":desk?"?layout=calligraphy&work=160290":""),{waitUntil:"domcontentloaded"});
    assert.equal(await get("#login img, #login picture, #login figure").count(),0);
    if(kind==="fresh" || kind==="expired"){
      assert.deepEqual(loginImages,[],"Signed-out screen fetched an image");
      await get("#account:enabled").waitFor();
      await get("#google-account:enabled").waitFor();
      if(kind==="expired")await page.getByText(denied,{exact:false}).first().waitFor();
      assert(await get("#logout").isHidden());
      assert(!calls.includes("read"));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"Login overflows viewport");
    }else{
      // Keep every media request pending until navigation is genuinely usable.
      await get("#logout:not([hidden]), #account:enabled").first().waitFor();
      assert(await get("#logout").isVisible(),await get("#open-note").textContent());
      assert(await get("#login").isHidden());
      assert(calls.includes("read"));
      assert(calls.includes(owner?"resume":"me"));
      assert.equal(await get("#team").isVisible(),owner);
      if(music){
        await get(".show-mode button").filter({hasText:"音樂"}).click();
        const preview=get('[data-act="preview"]');
        assert(await preview.isDisabled());
        await get("#tracks").setInputFiles(["松風","月夜"].map(name=>({
          name:name+".mp3",mimeType:"audio/mpeg",buffer:Buffer.from("test "+name)
        })));
        const names=get("#tracksList input");
        await names.nth(1).waitFor();
        assert.equal(await names.first().inputValue(),"松風");
        await names.nth(1).fill("晚風");
        await get("#tracksList button").first().click();
        assert.equal(await names.first().inputValue(),"晚風");
        assert(await preview.isEnabled());
        await get("#tracksList button").first().click();
        assert(await preview.isDisabled());
      }else if(desk){
        await get("#sel").waitFor();
        assert.equal(await get("#sel").inputValue(),"160290");
        assert.equal(await get("#sel option").count(),5);
      }else{
        await get("#query").fill("測試作品 3");
        await get("#art-list button").filter({hasText:"測試作品 3"}).waitFor();
        assert.equal(await get("#art-list button").count(),1);
      }
    }
    console.log(engine,kind,Math.round(performance.now()-start)+" ms",calls.join(","));
    assert.deepEqual(blocked,[]);
    assert.deepEqual(errors,[]);
  }finally{
    unblock();
    await page.close();
  }
}
try{
  for(const kind of ["fresh","expired","guest","owner","desk","music"])await exercise(kind);
  console.log(engine,"PASS login UI, session recovery and access before originals");
}finally{await browser.close();}
