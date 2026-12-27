// In profile the original horizontal wave quad covers no pixels. Verify the
// splash rises from it, falls back and disappears, using the real shader.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("test-jet-impact",base).href;
  await page.route(url,r=>r.fulfill({body:"<!doctype html>",contentType:"text/html"}));
  await page.goto(url);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {runningWater}=await import("./water-features.js");
    const scene=new T.Scene(),root=new T.Group(),wind=new T.Vector4(.8,-.6,.35,0);
    const uniforms={gardenRay:{value:new T.Vector3(.8,.6,0)},parkWind:{value:wind},
      gardenNight:{value:0},gardenSunPower:{value:.7},gardenAmbient:{value:1},
      gardenSun:{value:new T.Color(1,1,1)}};
    runningWater(T,root,{daylight:{uniforms},materials:[]});
    const rings=root.getObjectByName("garden-impact-rings");
    scene.add(rings);
    const r=new T.WebGLRenderer(),width=320,height=100;
    const rt=new T.WebGLRenderTarget(width,height);
    const pixels=new Uint8Array(width*height*4);
    const cam=new T.OrthographicCamera(-.16,.16,.08,-.02,.1,5);
    const {impact,arc}=rings.geometry.attributes;
    const main=Array.from({length:impact.count},(_,i)=>i).filter(i=>impact.getX(i)<0);
    const records=[];
    try{
      r.setRenderTarget(rt);
      rings.geometry.instanceCount=1;
      for(const z of [5.95,8.62,11.29]){
        const i=main.find(i=>Math.abs(impact.getZ(i)-z)<.55 && arc.getW(i)>3.35);
        for(const attr of [impact,arc]){
          attr.copyAt(0,attr,i);
          attr.needsUpdate=true;
        }
        const t=(3-arc.getX(0))*arc.getY(0);
        cam.position.set(impact.getX(0),impact.getY(0),impact.getZ(0)+1);
        const heights=[];
        for(const delta of [-.02,.01,.064,.102,.19]){
          wind.w=t+delta;
          r.render(scene,cam);
          if(r.info.render.calls!==1)throw Error("Extra draw calls");
          r.readRenderTargetPixels(rt,0,0,width,height,pixels);
          let top=0;
          for(let j=0;j<width*height;j++)if(pixels[j*4]>3)top=Math.max(top,Math.floor(j/width)-20);
          heights.push(top);
        }
        records.push(heights);
      }
      return {records,gl:r.getContext().getError()};
    }finally{rt.dispose();r.dispose();}
  });
  console.log(engine,result);
  for(const [before,start,peak,fall,end] of result.records){
    assert.equal(before+end,0);
    assert.ok(start>0 && start<peak && peak>13 && peak<=40 && fall<peak && fall>0);
  }
  assert.equal(result.gl,0);
}finally{await browser.close();}
