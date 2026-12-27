// Check real planter geometry and render paired offscreen leaf-light passes.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1280,height:720}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(m.type()==="error"||/gl_invalid|shader error/i.test(m.text()))errors.push(m.text().slice(0,450));
  });
  await p.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&["lobbyStage","stage"].includes(r.domElement.parentElement?.id)&&c.isPerspectiveCamera)
        window.survey={T,r,s,c};
    };
  },base);
  await p.clock.setFixedTime(new Date("2026-05-22T07:50:00Z"));
  await p.goto(base+"?v=atrium162&entry=lobby",{waitUntil:"domcontentloaded"});
  await p.waitForFunction(()=>window.survey&&!document.querySelector(".garden-opening"),null,{timeout:80000});
  const stats=await p.evaluate(()=>{
    const {T,r,s,c}=survey,pots=[];
    s.traverse(o=>{if(o.name==="ceramic-and-foliage")pots.push(o);});
    let closed=0;
    for(const o of pots){
      const {position,normal,surface,aperture}=o.geometry.attributes;
      const v=(a,i)=>new T.Vector3().fromBufferAttribute(a,i);
      const shadow=o.parent.children.find(m=>m!==o);
      if(Math.abs(shadow.position.y-.003)>.0001||shadow.material.depthWrite||
        !shadow.material.transparent)throw Error("Missing floor contact");
      const direction=shadow.material.uniforms.openSide.value;
      if(Math.abs(direction.length()-1)>.001||direction.x*o.parent.position.x>=0)throw Error("Wall direction");
      let rim=0,dim=0,bright=0,foot=Infinity;
      for(let i=0;i<surface.count;i++){
        const kind=surface.getZ(i);
        if(kind===1){
          foot=Math.min(foot,position.getY(i));
          rim=Math.max(rim,position.getY(i));
          if(surface.getX(i)!==0)continue;
          let j=i+1;
          while(surface.getX(j)<1)j++;
          if(v(position,i).distanceTo(v(position,j))>1e-6||v(normal,i).dot(v(normal,j))<.999)
            throw Error("Wheel seam");
          closed++;
        }
        if(kind>=2&&kind<4){
          if(aperture.getX(i)<.43)dim++;
          if(aperture.getX(i)>.8)bright++;
        }
      }
      if(foot!==0||rim<.435||rim>.44||!dim||!bright)throw Error("Foot, rim or aperture "+[foot,rim,dim,bright]);
    }
    // Only render to a private target. The measured difference must be
    // produced by the leaf aperture, not camera motion or a changed sky.
    const plant=pots.find(o=>o.parent.position.x>0&&o.parent.position.z> -4);
    const eye=c.clone(),size=192;
    eye.position.copy(plant.localToWorld(new T.Vector3(-.91,1.1,1.22)));
    eye.lookAt(plant.localToWorld(new T.Vector3(0,.56,0)));
    eye.fov=49;eye.aspect=1;eye.updateProjectionMatrix();
    const target=new T.WebGLRenderTarget(size,size),old=r.getRenderTarget();
    const a=plant.geometry.attributes.aperture,original=a.array.slice();
    function draw(){
      const pixels=new Uint8Array(size*size*4);
      r.setRenderTarget(target);r.clear();r.render(s,eye);
      r.readRenderTargetPixels(target,0,0,size,size,pixels);return pixels;
    }
    let changed=0;
    try{
      const shaded=draw();
      a.array.fill(255);a.needsUpdate=true;
      const clear=draw();
      for(let i=1;i<clear.length;i+=4)if(clear[i]-shaded[i]>1)changed++;
    }finally{
      a.array.set(original);a.needsUpdate=true;
      r.setRenderTarget(old);target.dispose();
    }
    return {pots:pots.length,closed,changed,gl:r.getContext().getError()};
  });
  console.log(engine,stats);
  assert.equal(stats.gl,0);
  assert.equal(stats.pots,9);
  assert(stats.closed>=stats.pots*20&&stats.changed>140);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"botanical detail");
}finally{await browser.close();}
