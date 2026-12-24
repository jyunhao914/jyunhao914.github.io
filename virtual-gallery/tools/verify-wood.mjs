// node tools/verify-wood.mjs http://localhost:19000/virtual-gallery/ chromium
// Exercise the actual controls and WebGL renderer using an in-memory exhibit.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium",screens]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1130,height:810}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,400));});
  const url=new URL("admin/veneer-test",base).href;
  const html=await (await p.request.get(new URL("admin/?v=touch100",base).href)).text();
  await p.route(url,r=>r.fulfill({contentType:"text/html",body:html.split('<header class="studio-header"')[0]+
    '<body class="working"><main id="app" style="display:block;height:100dvh;padding:0">'+
    '<div class="finish-mount" style="height:100%;grid-template-columns:'+(phone?'100%;grid-template-rows:36% 1fr':'1fr 370px')+'">'+
    '<section class="mounted-stage" style="height:100%"><div id="stage"></div></section>'+
    '<div class="mount-options" style="overflow:auto;height:100%"><fieldset id="mount-controls"></fieldset></div></div></main>'}));
  await p.goto(url);
  await p.evaluate(async()=>{
    const {mountEditor,mountShortcut}=await import("./mount-editor.js?v=stairs115");
    const {mountTemplates}=await import("./mount-templates.js?v=stairs115");
    const {mountChoices,validateMount,mountFields}=await import("../mount-fields.js?v=touch100");
    const {gallery}=await import("../gallery.js?v=threshold130");
    const wall=await import("./wall-tools.js?v=stairs115");
    document.addEventListener("keydown",mountShortcut);
    const original={...(await (await fetch("../exhibitions.json")).json())[0].works[0],
      room:"裝裱預覽",id:"frame-test",src:"../media/ink/wind-bamboo.webp",width:.72,height:1.05,
      y:1.6,x:0,z:0,wall:0,rotate:0,frame:"木框",mount:"畫框",frameWidth:.062,depth:.041,
      mat:.074,frameColor:"",woodSpecies:"胡桃木",railTexture:"原材紋理",surfaceCover:"原材",profile:"平框"};
    const viewer=gallery(document.querySelector("#stage"),[structuredClone(original)],()=>{},()=>{},undefined,
      {...wall,mountPreview:true,makeRulers:()=>null,canMove:()=>false});
    const host=document.querySelector("#mount-controls");
    const exhibit={layout:{}},db={};
    window.species=mountChoices.woodSpecies;
    window.reopen=()=>{
      const raw=exhibit.layout=JSON.parse(JSON.stringify(exhibit.layout));
      const art={...original,...raw};
      window.raw=raw;
      const paint=()=>{
        validateMount(raw);
        if(Object.keys(raw).some(k=>!mountFields.includes(k)))throw Error("Untracked property");
        viewer.updateMount(art.id,art);viewer.inspectMountEdge(art.id,true);
      };
      mountEditor(host,art,(delta,unset=[])=>{
        Object.assign(raw,delta);
        for(const k of unset)delete raw[k];
        paint();
      },(container,apply)=>mountTemplates(container,()=>art,apply,db,()=>{}),{exhibit,original,overrides:()=>raw});
      paint();
    };
    window.reopen();
  });
  const tab=name=>p.locator(".finish-nav button",{hasText:name}).click();
  const field=k=>p.locator('[data-mount-field="'+k+'"]');
  const shot=async name=>{
    if(screens)await p.screenshot({path:screens+"-"+engine+"-"+name+".png",scale:"css"});
  };
  const raw=()=>p.evaluate(()=>window.raw);
  await tab("畫框");
  const species=await p.evaluate(()=>window.species);
  assert.equal(species.length,7);
  await p.waitForTimeout(1300);
  for(const name of species){
    await field("woodSpecies").selectOption(name);
    await p.waitForLoadState("networkidle");
    await p.waitForTimeout(150);
    await shot(name);
  }
  await field("woodSpecies").selectOption("胡桃木");
  const values={grainWidth:1.75,grainDensity:2.26,grainStrength:1.55,grainRelief:1.8,railScale:1.4,frameAge:.73};
  for(const [k,v] of Object.entries(values)){
    assert(await field(k).isVisible(),k);
    await field(k).fill(String(Math.round(v*100)));
    assert.equal((await raw())[k],v);
  }
  await shot("aged");
  await p.keyboard.press("Control+z");
  assert.equal((await raw()).frameAge,undefined);
  await p.keyboard.press("Control+y");
  await p.evaluate(()=>window.reopen());
  await tab("畫框");
  for(const [k,v] of Object.entries(values))assert.equal(Number(await field(k).inputValue()),Math.round(100*v));
  await p.getByText("還原紋理與仿舊",{exact:true}).click();
  for(const k of Object.keys(values))assert.equal((await raw())[k],k==="frameAge"?0:1);
  await field("frame").selectOption("金屬框");
  assert(await field("grainWidth").isHidden());
  assert(await field("metalFinish").isVisible());
  await tab("內襯");
  assert(await field("matTop").isVisible() && await field("matColor").isVisible());
  await shot("mat");
  for(const [mount,group,key] of [["掛軸","軸頭","rodColor"],["手卷","裱料","matColor"],["冊頁","封面","albumCoverColor"],
    ["壓克力面裱","表面","acrylicThickness"],["無框板裱","背板","boardThickness"],["鏡片","裱料","silkColor"],["畫框","內襯","matColor"]]){
    await tab("樣式");await field("mount").selectOption(mount);await tab(group);
    assert(await field(key).isVisible(),mount+" "+key);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS seven woods, controls, persistence, undo, reset, mount groups and WebGL");
}finally{await browser.close();}
