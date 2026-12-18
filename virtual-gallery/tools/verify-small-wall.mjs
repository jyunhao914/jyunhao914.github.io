// node tools/verify-small-wall.mjs http://localhost:8000/virtual-gallery/ chromium
// Run the actual editor against an isolated in-memory draft. No network writes.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit",url=new URL("admin/?layout=lobby&panel=available",base);
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...mobile?devices["iPhone 13"]:{viewport:{width:1340,height:880}},serviceWorkers:"block"});
  const original={id:"trial",title:"試掛",artist:"測試",type:"圖片",src:"media/art1.webp",libraryState:"collected",
    room:"主展廳",wall:0,x:0,y:1.55,z:0,width:2.35,height:1.65,frame:"木框",frameWidth:.07,mat:.09,depth:.06,
    rotate:0,kelvin:3800,power:18,angle:34,lx:0,ly:1.65,lz:2};
  let draft={rev:1,arts:[original],shows:[{id:"lobby",title:"大廳",layout:{},ids:[],playlist:[],start:"",end:""}]};
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("dialog",async d=>{errors.push(d.message());await d.dismiss();});
  await page.route("**/*",route=>{
    const req=route.request(),u=new URL(req.url());
    const reply=json=>route.fulfill({json,headers:{"Access-Control-Allow-Origin":"*"}});
    if(req.method()==="GET" && u.origin===url.origin)
      return u.pathname.endsWith("exhibitions.json")?reply([]):route.continue();
    if(u.hostname==="script.google.com" && req.method()==="POST"){
      const body=req.postDataJSON();
      if(body.op==="me")return reply({ok:true,user:{owner:false,library:true,layout:true}});
      if(body.op==="read")return reply({ok:true,data:body.rev===draft.rev?null:draft});
      if(body.op==="save"){
        draft=body.data;
        return reply({ok:true,rev:draft.rev});
      }
    }
    return route.abort();
  });
  await page.addInitScript(()=>sessionStorage.setItem("vg.google.session","mock-only"));
  const q=s=>page.locator(s),click=s=>mobile?q(s).tap():q(s).click();
  const scale=q("#display-scale"),reset='[data-act="actualSize"]';
  const narrow="入口東端柱",small="導覽牌側牆",wide="二樓・端景牆";
  const close=(a,b)=>assert(Math.abs(a-b)<.00002,a+" v. "+b);
  async function save(action){
    const rev=draft.rev;
    await action();
    const limit=Date.now()+12000;
    while(draft.rev===rev && !errors.length && Date.now()<limit)await page.waitForTimeout(100);
    assert.deepEqual(errors,[]);
    assert(draft.rev>rev,"no new draft");
  }
  async function inspect(room,percentage){
    await scale.waitFor();
    const {work,issues,box,wall}=await page.evaluate(async db=>{
      const {exhibition}=await import("./storage.js");
      const {exhibitionCheck}=await import("./exhibition-check.js");
      const {bounds}=await import("./wall-tools.js");
      const {wallByName}=await import("../lobby-walls.js");
      const show=db.shows.find(s=>s.id==="lobby");
      const [work]=exhibition(db,show).works;
      return {work,issues:exhibitionCheck(db,show).issues,box:bounds(work),wall:wallByName.get(work.room)};
    },draft);
    assert.deepEqual(issues,[]);
    assert.equal(work.room,room);
    assert.equal(await q("#lobby-wall").inputValue(),room);
    assert(box.left>=-wall.width/2-.0001 && box.right<=wall.width/2+.0001);
    assert(box.bottom>=wall.bottom-.0001 && box.top<=wall.top+.0001);
    const ratio=work.width/original.width;
    close(work.height/original.height,ratio);
    close(Number(await scale.inputValue())/100,ratio);
    if(percentage)close(percentage/100,ratio);
    else assert(ratio>0 && ratio<1);
    if(ratio<=1){
      close(work.frameWidth/original.frameWidth,ratio);
      close(work.mat/original.mat,ratio);
    }
    for(const key of ["width","height","frameWidth","mat","room","x","y"])
      assert.equal(draft.arts[0][key],original[key]);
    assert(!("fitMount" in work));
  }
  const resize=percent=>save(async()=>{await scale.fill(String(percent));await scale.press("Enter");});
  const transfer=room=>save(()=>q("#move-room").selectOption(room));
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await q("#lobby-wall").selectOption(narrow);
  await q("#stage canvas").waitFor();
  await save(()=>click("#available-list button"));
  await inspect(narrow);
  await resize(5);
  await page.reload();
  await inspect(narrow,5);
  await click(reset);
  await inspect(narrow,5);
  await click('[data-act="2D"]');
  await transfer(wide);
  await save(()=>click(reset));
  await inspect(wide,100);
  await resize(110);
  await inspect(wide,110);
  await transfer(small);
  await inspect(small);
  await page.reload();
  await q("#stage canvas").waitFor();
  await inspect(small);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"mounted fit, resize, restore, transfer, reload, publication checks");
}finally{await browser.close();}
