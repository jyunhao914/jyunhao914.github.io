// From a scratch directory with Playwright and Chrome installed, serve the
// gallery locally and use the absolute paths to these two tools:
//   node /path/to/export.mjs http://127.0.0.1:8080/virtual-gallery/ > tri.dat
//   c++ -O3 -std=c++17 -pthread /path/to/bake.cpp -o bake
//   ./bake < tri.dat > field.ppm
//   cwebp -m 6 -q 96 field.ppm -o /path/to/virtual-gallery/materials/lobby-field.webp
// Keep the UV transforms in lobby-light-field.js in sync with the patch table.
import {chromium} from "playwright";
const [base]=process.argv.slice(2);
if(!base?.endsWith("/"))throw Error("Specify the gallery base URL ending in /");
const browser=await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({viewport:{width:1270,height:765},timezoneId:"Asia/Taipei"});
  await page.clock.setFixedTime(new Date("2026-06-06T14:20:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,landmarks:false}));
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(!r.getRenderTarget() && r.domElement.parentElement?.id==="lobbyStage")
        window.hall={root:s.getObjectByName("lobby-interior"),T};
    };
  },base);
  await page.goto(base+"?entry=lobby",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.hall?.root && !document.querySelector(".garden-opening"));
  const data=await page.evaluate(()=>{
    const {root,T}=window.hall,out=[],v=new T.Vector3();
    root.updateMatrixWorld(true);
    root.traverseVisible(m=>{
      if(!m.isMesh||m.material.transparent||!m.material.visible||m.material.isShaderMaterial||m.isInstancedMesh)return;
      for(let p=m;p;p=p.parent)if(p.name==="lobby-corridor-door")return;
      const g=m.geometry,pos=g.attributes.position,idx=g.index,count=idx?idx.count:pos.count;
      const box=new T.Box3().setFromObject(m);
      if(box.min.z>6.3||box.max.z<-43||box.max.x<-10||box.min.x>8.5||box.min.y>7.4||box.max.y<-.3)return;
      if(count>220000 || /park-sky|garden|glass|canopy|pane-|glass-door/.test(m.name))return;
      for(let i=0;i<count;i+=3){
        const triangle=[];
        for(let j=i;j<i+3;j++){
          v.fromBufferAttribute(pos,idx?idx.getX(j):j).applyMatrix4(m.matrixWorld);
          triangle.push(...v.toArray());
        }
        out.push(triangle.map(n=>n.toFixed(5)).join(" "));
      }
    });
    return out.join("\n");
  });
  if(!data)throw Error("Empty lobby");
  process.stdout.write(data);
}finally{await browser.close();}
