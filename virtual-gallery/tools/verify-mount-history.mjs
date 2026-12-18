// node tools/verify-mount-history.mjs http://localhost:8000/virtual-gallery/ chromium
// Exercise the real editor in an empty page without accessing a user's draft.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("admin/history-test",base).href;
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:
    '<!doctype html><input id="name"><canvas tabindex="0"></canvas><fieldset id="mount-controls"><legend>裝裱</legend></fieldset>'}));
  await page.goto(url);
  await page.evaluate(async()=>{
    const {mountEditor,mountShortcut}=await import("./mount-editor.js?v=stairs115");
    const {mountTemplates}=await import("./mount-templates.js?v=stairs115");
    const {resolveMount}=await import("./auto-mount.js?v=stairs115");
    document.addEventListener("keydown",mountShortcut);
    const host=document.querySelector("fieldset");
    const original={category:"書法",mount:"掛軸",frame:"無框",width:.5,height:1.6};
    const db={},shows=[{layout:{}},{layout:{}}];
    window.edit=(id="a",i=0)=>{
      const exhibit=shows[i],raw=exhibit.layout[id]??={x:2,power:17,matLeft:null};
      const art=resolveMount({...original,...raw,id});
      window.localMount=raw;
      mountEditor(host,art,(delta,unset=[])=>{
        Object.assign(raw,delta);
        for(const key of unset)delete raw[key];
      },(container,apply)=>mountTemplates(container,()=>art,apply,db,()=>{}),{exhibit,original,overrides:()=>raw});
    };
    window.edit();
  });
  const state=()=>page.evaluate(()=>window.localMount);
  const undo=page.locator("[data-mount-undo]"),redo=page.locator("[data-mount-redo]");
  const keys=combo=>page.keyboard.press(combo);
  const before=await state();
  assert(await undo.isDisabled() && await redo.isDisabled());
  await page.locator('[data-mount-recipe="黑鈦細框"]').click();
  const framed=await state();
  assert.equal(framed.frame,"金屬框");
  await page.locator(".finish-nav button",{hasText:"內襯"}).click();
  const input=page.locator('[data-mount-field="matTop"]');
  await input.fill("");
  await input.pressSequentially("12.3");
  const resized=await state();
  await keys("Meta+z");
  assert.deepEqual(await state(),framed);
  assert.equal(await input.inputValue(),"7");
  await keys("Meta+Shift+z");
  assert.deepEqual(await state(),resized);
  await page.evaluate(()=>{edit("b");});
  assert(await undo.isDisabled());
  await page.evaluate(()=>{edit("a",1);});
  assert(await undo.isDisabled());
  await page.evaluate(()=>{edit();});
  await page.locator("canvas").focus();
  await keys("Control+z");
  assert.deepEqual(await state(),framed);
  await keys("Control+z");
  assert.deepEqual(await state(),before);
  await keys("Control+y");
  assert.deepEqual(await state(),framed);
  await page.locator("#name").fill("樣式名稱");
  await keys("Meta+z");
  assert.deepEqual(await state(),framed);
  await page.locator("canvas").dispatchEvent("keydown",{code:"KeyZ",key:"ㄈ",metaKey:true,isComposing:true});
  assert.deepEqual(await state(),framed);
  await page.locator("canvas").dispatchEvent("keydown",{code:"KeyZ",key:"ㄈ",metaKey:true});
  assert.deepEqual(await state(),before);
  await page.locator('[data-auto-mount="on"]').click();
  assert(await redo.isDisabled());
  await page.locator('[data-mount-recipe="胡桃木窄框"]').click();
  await undo.click();
  assert.equal((await state()).autoMount,true);
  await page.evaluate(()=>{localMount.mat=.45;edit();});
  assert(await undo.isDisabled() && await redo.isDisabled());
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS grouped edits, keyboard, IME, scope, inheritance, automatic mounting and external changes");
}finally{await browser.close();}
