// See real framebuffers in the game, including their mirror passes, then
// cross a daylight change without restarting the game. No game loop mocks.
import assert from "node:assert/strict";
import {chromium,devices,webkit} from "playwright";
const [base,engine="chromium",key]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({
    ...(phone?devices["iPhone 13"]:{viewport:{width:1146,height:726}}),timezoneId:"Asia/Taipei"
  });
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,250));});
  await page.clock.setFixedTime(new Date("2026-06-26T12:00:00+08:00"));
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const previous=T.Scene.prototype.onAfterRender;
    const allocated=new WeakSet();
    let mirror=0,last="";
    window.buffers={attached:0,disposed:0};
    function track(target){
      if(!target||allocated.has(target))return;
      allocated.add(target);
      window.buffers.attached++;
      target.addEventListener("dispose",()=>window.buffers.disposed++);
    }
    T.Scene.prototype.onAfterRender=function(renderer,scene,camera){
      previous.apply(this,arguments);
      const stage=renderer.domElement.closest(".sport-play");
      if(!stage)return;
      const target=renderer.getRenderTarget();
      if(target){
        if(target.texture.name==="sports-parquet"){
          track(target);
          mirror=scene.id;
          if(scene.getObjectByName("court-floor")?.material.visible)throw Error("floor feedback");
          if(scene.getObjectByName("court-guide")?.visible)throw Error("reflected aiming HUD");
        }
        return;
      }
      const id=stage.dataset.room,hour=new Date().getHours();
      if(last===scene.id+"-"+hour)return;
      const tree=scene.children.find(o=>o.material?.name==="court-garden");
      if(tree&&!tree.material.map.image?.width)return;
      last=scene.id+"-"+hour;
      const lamp=scene.children.find(o=>o.isDirectionalLight);
      track(lamp.shadow.map);
      let cast=0,receive=0;
      scene.traverse(o=>{
        if(o.isMesh&&o.visible){
          if(o.castShadow)cast++;
          if(o.receiveShadow)receive++;
        }
      });
      const gl=renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight;
      const buffer=new Uint8Array(4*w*h);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,buffer);
      let sum=0,n=0;
      for(let i=0;i<buffer.length;i+=4*47){
        sum+=buffer[i+1];n++;
      }
      window.courtFrame={id,hour,cast,receive,mirrored:mirror===scene.id,lum:sum/n,
        map:lamp.shadow.map?.width,error:gl.getError()};
    };
  },base);
  await page.goto(base+"?entry=grounds&view=sports&v=court143",{waitUntil:"domcontentloaded"});
  const click=q=>phone?page.tap(q):page.click(q);
  const frame=async(id,hour)=>{
    await page.waitForFunction(([id,hour])=>window.courtFrame?.id===id&&window.courtFrame.hour===hour,[id,hour]);
    const result=await page.evaluate(()=>window.courtFrame);
    console.log(result.id,result.hour,result);
    assert.equal(result.error,0);
    assert(result.map>=512&&result.cast>0&&result.receive>0);
    assert.equal(result.mirrored,id==="basketball"||id==="bowling");
    assert(result.lum>15&&result.lum<220);
    if(key)await page.screenshot({path:"../../"+key+"-"+id+"-"+hour+".jpg",scale:"css",quality:94});
    return result.lum;
  };
  for(const id of ["bowling","table","badminton","pickle","pool","basketball"]){
    await click('[data-game="'+id+'"]');
    const day=await frame(id,12);
    if(id==="basketball"){
      await page.clock.setFixedTime(new Date("2026-06-26T22:00:00+08:00"));
      const night=await frame(id,22);
      assert(day>night+4,"the tree canopy and play area must respond to daylight");
    }
    await click("[data-rooms]");
    const {attached,disposed}=await page.evaluate(()=>window.buffers);
    assert.equal(attached,disposed,"release court shadows and reflection buffers");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine);
}finally{
  await browser.close();
}
