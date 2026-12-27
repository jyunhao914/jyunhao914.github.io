// Check the surfaces actually sent to the GPU and the lobby's depth mirror.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1216,height:752}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",e=>{if(/shader error|webgl: invalid|gl_invalid|failed to compile/i.test(e.text()))errors.push(e.text().slice(0,300));});
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    window.mirrors=0;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.domElement.parentElement?.id!=="lobbyStage")return;
      const target=r.getRenderTarget();
      if(target?.texture.name==="reception-stone-reflection"&&target.depthTexture?.isDepthTexture)window.mirrors++;
      if(target||!c.isPerspectiveCamera)return;
      const floor=s.getObjectByName("lobby-reflective-black-stone");
      if(floor)window.atrium={r,s,c,m:floor.material};
    };
    window.polish=()=>{
      const {r,s,m}=window.atrium;
      const atlas=document.createElement("canvas"),ctx=atlas.getContext("2d",{willReadFrequently:true});
      const maps=[m.map,m.normalMap,m.roughnessMap].map(({image})=>{
        const w=atlas.width=image.width,h=atlas.height=image.height;
        ctx.drawImage(image,0,0);
        // Every strip must vary, not just the overall colour of the atlas.
        const deviation=Array.from({length:6},(_,k)=>{
          const data=ctx.getImageData(0,k*h/6,w,h/6).data;
          let sum=0,sq=0;
          for(let i=1;i<data.length;i+=4){sum+=data[i];sq+=data[i]**2;}
          const n=data.length/4;
          return Math.sqrt(sq/n-(sum/n)**2);
        });
        return {w,h,min:Math.min(...deviation)};
      });
      const lights=[];
      for(const name of ["museum-lobby-bench","atrium-window-seat"]){
        const group=s.getObjectByName(name);
        group.traverse(o=>{
          if(!o.isMesh||!(o.material.emissive?.r>.5))return;
          o.geometry.computeBoundingBox();
          const box=o.geometry.boundingBox;
          lights.push({depth:box.max.z-box.min.z,w:box.max.x-box.min.x,y:box.min.y});
        });
      }
      return {maps,lights,mirrors:window.mirrors,gl:r.getContext().getError()};
    };
  },base);
  await page.goto(base+"?v=atrium162&entry=lobby",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.mirrors&&window.atrium&&["map","normalMap","roughnessMap"]
    .every(k=>window.atrium.m[k]?.image?.width===768));
  await page.waitForFunction(()=>{
    const fins=window.atrium.s.getObjectByName("atrium-walnut-screen");
    return fins?.children.some(o=>["map","normalMap","roughnessMap"]
      .every(k=>o.material[k]?.image?.width));
  });
  const joinery=await page.evaluate(async base=>{
    const T=await import(new URL("vendor/three.module.js",base));
    const {seatCushion,seatPiping}=await import(new URL("seat-cushion.js?v=sight151",base));
    const group=window.atrium.s.getObjectByName("atrium-walnut-screen");
    const fins=group.children.filter(o=>o.material.roughnessMap);
    let upright=0;
    for(const o of fins){
      const {position:p,uv}=o.geometry.attributes;
      for(let i=1;i<p.count;i++){
        if(p.getY(i)-p.getY(i-1)>2.8&&p.getX(i)===p.getX(i-1)&&p.getZ(i)===p.getZ(i-1)
          &&uv.getX(i)===uv.getX(i-1)&&uv.getY(i)>uv.getY(i-1))upright++;
      }
    }
    const cords=[];
    for(const dims of [[1.077,.088,.594,false],[1.065,.114,.31,true],[.796,.054,.519,false]]){
      const pad=seatCushion(T,0,0,...dims),trim=seatPiping(T,pad);
      const {position:p,normal:n}=trim.attributes;
      let gap=0;
      for(let i=0;i<6;i++)for(const k of ["getX","getY","getZ"])
        gap=Math.max(gap,Math.abs(p[k](i)-p[k](p.count-6+i)));
      cords.push({vertices:p.count,gap,valid:p.array.every(Number.isFinite)&&n.array.every(Number.isFinite)});
      pad.dispose();trim.dispose();
    }
    return {upright,cords};
  },base);
  assert(joinery.upright>=55*16);
  assert(joinery.cords.every(c=>c.vertices>250&&c.valid&&c.gap<1e-6));
  console.log(engine,JSON.stringify(joinery));
  const state=await page.evaluate(()=>window.polish());
  console.log(engine,JSON.stringify(state));
  assert.equal(state.gl,0);
  assert.ok(state.maps.every(m=>m.w===768&&m.h===864&&m.min>.4));
  assert.equal(state.lights.length,2);
  assert.ok(state.lights.every(l=>l.depth<.03&&l.w>2&&l.y>.24&&l.y<.32));
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
