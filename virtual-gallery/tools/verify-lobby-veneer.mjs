// node tools/verify-lobby-veneer.mjs http://127.0.0.1:20295/virtual-gallery/ [webkit]
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage({...(mobile?devices["iPhone 13"]:{viewport:{width:1300,height:810}}),timezoneId:"Asia/Taipei"});
  const errors=[],url=new URL(base);
  url.searchParams.set("entry","lobby");
  p.setDefaultTimeout(45000);
  p.on("pageerror",e=>errors.push(e.message));
  await p.route("**/media/music/**",r=>r.abort());
  await p.clock.setFixedTime(new Date("2026-05-14T14:00:00+08:00"));
  await p.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("./vendor/three.module.js",base));
    const prev=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      prev.apply(this,arguments);
      if(r.getRenderTarget()||!c.isPerspectiveCamera||r.domElement.parentElement?.id!=="lobbyStage")return;
      const hall=this.getObjectByName("lobby-interior");
      const panels=hall?.children.find(m=>m.material?.name==="lobby-panel-veneer");
      if(panels?.material.aoMap?.image?.width===2048 && panels.material.map.image.width===2048){
        window.joinery={hall,c,r,T};
      }
    };
  },base);
  await p.goto(url.href,{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.joinery!==undefined);
  const result=await p.evaluate(()=>{
    const {hall,c,r,T}=window.joinery;
    const names=new Set(),maps=new Set();
    let faces=0,minArea=1,rails=0;
    for(const mesh of hall.children){
      const m=mesh.material;
      if(!m?.name.endsWith("-veneer"))continue;
      names.add(m.name);maps.add(m.map);
      const {uv,position}=mesh.geometry.attributes;
      for(let i=0;i<uv.count;i+=4){
        const a=new T.Vector2().fromBufferAttribute(uv,i);
        const b=new T.Vector2().fromBufferAttribute(uv,i+1).sub(a);
        const d=new T.Vector2().fromBufferAttribute(uv,i+2).sub(a);
        minArea=Math.min(minArea,Math.abs(b.cross(d)));faces++;
        if(m.name==="reading-niche-veneer" && position.getY(i)>2.5 && Math.abs(position.getZ(i)-position.getZ(i+1))>3){
          if(Math.abs(b.x)>1e-5||Math.abs(b.y)<1)throw Error("grain across the reading bay rail");
          rails++;
        }
      }
    }
    // Sample mid-board along the same grain, above and below the detached
    // occlusion band that used to run across the west panels.
    const camera=c.clone();
    camera.position.set(-3.2,3.68,.53);camera.lookAt(-5.583,3.68,.53);
    camera.fov=42;camera.updateProjectionMatrix();camera.updateMatrixWorld();
    r.render(hall.parent,camera);
    const gl=r.getContext(),pixels=new Uint8Array(4*3*3);
    function brightness(y,z){
      const p=new T.Vector3(-5.583,y,z).project(camera);
      gl.readPixels(Math.floor((1+p.x)*gl.drawingBufferWidth/2)-1,Math.floor((1+p.y)*gl.drawingBufferHeight/2)-1,
        3,3,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let sum=0;
      for(let i=0;i<pixels.length;i+=4)sum+=pixels[i]+pixels[i+1]+pixels[i+2];
      return sum/27;
    }
    const levels=[.39,.71].map(z=>[3.54,3.70,3.82].map(y=>brightness(y,z)));
    return {finishes:names.size,maps:maps.size,faces,minArea,rails,levels,error:gl.getError()};
  });
  console.log(engine,result);
  assert.equal(result.finishes,3);assert.equal(result.maps,1);
  assert(result.faces>200 && result.minArea>0 && result.rails>=2);
  for(const [below,mid,above] of result.levels)assert(mid>15 && mid>.8*Math.min(below,above),"detached band on the west trim");
  assert.equal(result.error,0);assert.deepEqual(errors,[]);
}finally{await browser.close();}
