// Check the public garden scene on desktop and phone. No fixture scene.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";

const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1200,height:780}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|framebuffer incomplete/i.test(m.text()))
      errors.push(m.text().slice(0,260));
  });
  await page.clock.setFixedTime(new Date("2026-05-22T10:19:00Z"));
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true}));
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&r.domElement.parentElement?.id==="lobbyStage"&&c.isPerspectiveCamera)
        window.woods={r,s,T,frame:(window.woods?.frame||0)+1};
    };
  },base);
  await page.goto(base+"?entry=grounds&view=deer",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.woods?.frame>2&&!document.querySelector(".garden-opening"));
  const result=await page.evaluate(()=>{
    const {s,T,r}=woods;
    const hill=s.getObjectByName("woodland-foothills");
    const batches=hill.parent.children.filter(o=>o.name==="distant-timber");
    let crowns=0,rootError=0,samples=0;
    const down=new T.Vector3(0,-1,0),target=new T.Vector3(),edge=new T.Vector3();
    for(const mesh of batches){
      const {position:p,uv,hillside,color}=mesh.geometry.attributes;
      if(p.count!==uv.count||p.count!==color.count||p.count!==hillside.count||p.count%4)throw Error("tree attributes");
      crowns+=p.count/4;
      // For sampled supports recover the root between the buried and top
      // vertices and intersect the mesh from above. Test near and far bands.
      for(const f of [.009,.31,.64,.977]){
        const i=4*Math.floor(p.count*f/4);
        target.fromBufferAttribute(p,i).lerp(edge.fromBufferAttribute(p,i+2),.5);
        target.y+=(p.getY(i+1)-p.getY(i))*.48/1.42;
        mesh.localToWorld(target);
        const y=target.y;
        target.y=350;
        const ray=new T.Raycaster(target,down),hits=[];
        T.Mesh.prototype.raycast.call(hill,ray,hits);
        if(!hits.length)throw Error("crown outside terrain");
        rootError=Math.max(rootError,Math.abs(y-hits[0].point.y));
        samples++;
      }
    }
    return {crowns,rootError,samples,batches:batches.length,gl:r.getContext().getError()};
  });
  assert.equal(result.batches,8);
  assert.equal(result.samples,32);
  assert(result.crowns>22000&&result.crowns<42000);
  assert(result.rootError<.001,"hillside contacts "+JSON.stringify(result));
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,JSON.stringify(result));
}finally{await browser.close();}
