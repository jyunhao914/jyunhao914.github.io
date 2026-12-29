// Exercise the visitor's real hanging positions and the actual timber mesh.
// node tools/verify-hanging.mjs http://127.0.0.1:20308/virtual-gallery/ webkit
import assert from "node:assert/strict";
import {chromium,webkit,devices} from 'playwright';

const [base,engine='chromium']=process.argv.slice(2);
const b=await (engine==='webkit'?webkit.launch():chromium.launch({channel:'chrome'}));
try{
 const page=await b.newPage(engine==='webkit'?devices['iPhone 13']:{viewport:{width:1024,height:704}});
 const errors=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.route("**/media/music/**",r=>r.abort());
 await page.addInitScript(async base=>{
   localStorage.setItem("museum.music.paused","1");
   const T=await import(new URL("vendor/three.module.js",base)),prev=T.Scene.prototype.onAfterRender;
   T.Scene.prototype.onAfterRender=function(r,s,c){
     prev.apply(this,arguments);
     if(r.getRenderTarget()||!c.isPerspectiveCamera||r.domElement.parentElement?.id!=='stage')return;
     window.survey={s,T};
   };
 },base);
 const url=new URL(base);url.hash="calligraphy";
 await page.goto(url.href,{waitUntil:'domcontentloaded'});
 await page.waitForFunction(()=>window.survey&&!document.querySelector('#roomWait')?.getClientRects().length);
 const results=await page.evaluate(()=>{
 const {s:scene,T}=survey,wire=scene.getObjectByName("picture-wire");
 const wood=[];
 scene.traverseVisible(o=>{if(o.isInstancedMesh && o.name==="exhibition-trim" && o.material.customProgramCacheKey()==="ash-joinery")wood.push(o)});
 const mat=new T.Matrix4(),origin=new T.Vector3(),normal=new T.Vector3(),ray=new T.Raycaster();
 let samples=0,hits=0,angles=0;
 for(let i=0;i<wire.count;i++){
  wire.getMatrixAt(i,mat);
  for(const angle of [-.65,0,.65]){
   normal.set(Math.sin(angle),0,Math.cos(angle)).transformDirection(mat);
   angles++;
   for(let k=1;k<=25;k++){
     origin.set(0,k/26-.5,0).applyMatrix4(mat);
     ray.ray.origin.copy(origin).addScaledVector(normal,.18);
     ray.ray.direction.copy(normal).negate();ray.far=.1812;
     samples++;if(ray.intersectObjects(wood,false).length)hits++;
   }
  }
 }
 return {wood:wood.length,count:wire.count,angles,hits,samples};
 });
 console.log(engine,results);
 assert(results.count>0 && results.wood>0);
 assert.equal(results.hits,0,'Hanging cable intersects timber');
 assert.deepEqual(errors,[]);
}finally{await b.close();}
