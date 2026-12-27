// node tools/verify-lobby-assembly.mjs <gallery URL> [chromium|webkit]
// Cancel the visitor entrance at every task boundary, then build the same
// room with both loaders. No network or GPU timing assumptions.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const url=new URL("lobby-stages-test",base);
  await page.route(url.href,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>展廳導覽"}));
  await page.goto(url.href);
  const results=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {buildLobby,buildLobbyInStages}=await import("./lobby-interior.js");
    const scene=new T.Scene(),doors=[{title:"書法展廳"},{title:"光的形跡"}];
    const options={daylight:{uniforms:{}}};
    const maps=new Set(),images=new Set();
    T.TextureLoader.prototype.load=function(){
      const image={close(){images.delete(image);}},map=new T.Texture(image);
      maps.add(map);images.add(image);
      map.addEventListener("dispose",()=>maps.delete(map));
      return map;
    };
    function release(cancel){
      const pending=new Set(),signature=[];
      scene.traverse(o=>{
        if(!o.isMesh)return;
        pending.add(o.geometry);
        for(const m of [].concat(o.material))pending.add(m);
        signature.push([o.name,o.geometry.attributes.position.count,o.geometry.index?.count]);
      });
      for(const item of pending)item.addEventListener("dispose",()=>pending.delete(item));
      cancel();
      if(scene.children.length||pending.size||maps.size||images.size)
        throw Error("Unreleased resources "+JSON.stringify([scene.children.length,pending.size,maps.size,images.size,
          ...[...pending].map(x=>[x.type,x.name])]));
      return signature;
    }
    let staged;
    const times=[];
    for(let stop=1;stop<=24;stop++){
      const steps=buildLobbyInStages(T,scene,doors,options);
      let step;
      times.length=0;
      for(let n=0;n<stop;n++){
        const t=performance.now();step=steps.next();
        times.push(Math.round(performance.now()-t));
        if(step.done)break;
      }
      if(step.done){
        staged=release(()=>step.value.dispose());
        break;
      }
      release(()=>steps.return());
    }
    const room=buildLobby(T,scene,doors,options),preview=release(()=>room.dispose());
    if(!staged||JSON.stringify(staged)!==JSON.stringify(preview))throw Error("Preview and entrance differ");
    return {times,meshes:staged.length};
  });
  assert(results.times.length>1&&results.meshes>0);
  console.log(engine,results);
}finally{await browser.close();}
