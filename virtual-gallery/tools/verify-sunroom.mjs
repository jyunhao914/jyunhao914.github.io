// node tools/verify-sunroom.mjs http://127.0.0.1:20281/virtual-gallery/ [chromium|webkit]
// Exercise the real editor with an in-memory exhibition. Never open or write a live draft.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
assert.ok(phone||engine==="chromium","Expected chromium or webkit");
const browser=await (phone?webkit:chromium).launch(phone?{}:{channel:"chrome"});
try{
  const page=await browser.newPage(phone?{...devices["iPhone 13"],deviceScaleFactor:1}:{viewport:{width:1040,height:680}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(5000);
  const url=new URL("sunroom-test",base).href;
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:
    '<!doctype html><meta name="viewport" content="width=device-width"><link rel="stylesheet" href="./admin/design-editor.css">'}));
  await page.goto(url);
  const styles=await page.evaluate(async()=>{
    const {editSpace}=await import("./admin/design-editor.js");
    const {scheme,presets}=await import("./space-model.js");
    window.openEditor=fixture=>{
      window.fixture=fixture;
      window.applied=0;
      editSpace(fixture.show,fixture.works,fixture.works[0],()=>window.applied++);
    };
    return Object.fromEntries(Object.keys(presets).map(name=>[name,scheme(name)]));
  });
  const sun="日光花房",normal="現代白盒子展廳";
  assert.equal(styles[sun].sunroom,true);
  assert.equal(styles[sun].floor,"木地板");
  assert.equal(styles[sun].ceiling,"天窗");
  for(const [name,style] of Object.entries(styles)){
    if(name!==sun)assert.ok(!("sunroom" in style || "lounge" in style),name);
  }

  await page.evaluate(async style=>{
    const {sunroomPlan}=await import("./sunroom-plan.js");
    const {circulation}=await import("./space-model.js");
    const check=(ok,why)=>{if(!ok)throw Error(why);};
    const size={width:5.5,depth:5,height:3.7},design={...style,items:[]};
    const work={wall:1,x:0,y:1.6,width:1.2,height:1.7,rotate:26};
    check(!sunroomPlan([work],size,{}),"unexpected default");
    const right=sunroomPlan([work],size,design);
    check(right.side===1 && right.span>4,"window covered a rotated work");
    const seat=right.lounge.fixture,path=circulation(size,[seat]);
    check(!path.inside(seat.x,seat.z) && path.clear({x:0,z:-4},{x:0,z:4}),"lounge circulation");
    const disabled=sunroomPlan([work],size,{...design,lounge:false});
    check(!disabled.lounge && disabled.roofWidth>0,"disabled lounge lost glazing");
    const narrow=sunroomPlan([work,{...work,wall:3}],{width:2,depth:2,height:2.8},design);
    check(!narrow.lounge && !narrow.span && narrow.roofWidth>0,"crowded walls");
    const moved=sunroomPlan([work],size,{...design,entry:{x:seat.x,z:seat.z,yaw:90}});
    check(!moved.lounge || circulation(size,[moved.lounge.fixture]).inside(seat.x,seat.z),"entrance covered");
    check(!design.items.length,"automatic furniture persisted as manual objects");
  },styles[sun]);
  const room="測試展間",guide={include:true,seconds:4,speed:1,order:2,points:[{u:.25,v:.7,text:"印記"}]};
  const works=[{id:"art",title:"松影",room,x:1.5,y:1.6,wall:0,width:1,height:1.4,guide}];
  const plan={width:12.5,depth:16,height:5,entry:{x:1,z:4,yaw:15},
    items:[{kind:"長椅",x:-2,z:-1,w:1.9,d:.55,h:.44,angle:30}]};
  const draft=style=>({works,show:{layout:{art:{x:1.5,wall:0,guide}},spaces:{
    [room]:{...plan,...style},別館:{...styles["深色典藏展廳"],width:8,depth:10,height:4,items:[]}
  }}});
  const dialog=page.getByRole("dialog",{name:"空間設計"});
  const picker=dialog.getByRole("combobox",{name:"套用風格"});
  const lounge=dialog.getByRole("checkbox",{name:"藤編休憩區"});
  const choose=label=>picker.selectOption({label});
  // Each reopening starts from the previously applied, serialized draft.
  async function open(data,name,checked){
    await page.evaluate(value=>window.openEditor(value),data);
    assert.equal(await picker.locator("option:checked").textContent(),name);
    if(checked===undefined)assert.equal(await lounge.count(),0);
    else assert.equal(await lounge.isChecked(),checked);
  }
  async function finish(expected,cancel=false){
    await dialog.getByRole("button",{name:cancel?"取消":"套用至草稿",exact:true}).click();
    if(await dialog.count())assert.fail(await dialog.getByRole("status").innerText()||"Dialog still open");
    const {fixture,applied}=await page.evaluate(()=>({fixture:window.fixture,applied:window.applied}));
    assert.equal(applied,cancel?0:1);
    assert.deepEqual(fixture,expected);
    return fixture;
  }
  const initial=draft(styles[normal]);
  await open(initial,normal);
  await choose(sun);
  assert.equal(await lounge.isChecked(),true);
  const preview=dialog.getByRole("img",{name:"日光花房風格示意"});
  assert.ok(await preview.evaluate(async img=>{await img.decode();return img.naturalWidth>=700;}));
  await finish(initial,true);
  await open(initial,normal);
  await choose(sun);
  let saved=await finish(draft(styles[sun]));
  await open(saved,sun,true);
  for(const enabled of [false,true]){
    await lounge.setChecked(enabled);
    saved=await finish(draft({...styles[sun],lounge:enabled}));
    await open(saved,sun,enabled);
  }
  // Another skylight preset must not inherit the sunroom or its seating.
  await choose(normal);
  assert.equal(await lounge.count(),0);
  saved=await finish(initial);
  await open(saved,normal);
  await finish(initial,true);
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS",Object.keys(styles).length,"presets, cancel, apply, reopen, lounge off/on, switch back");
}finally{await browser.close();}
