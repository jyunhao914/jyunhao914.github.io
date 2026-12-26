// Exercise the studio directly with a transient copy of a public image.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{viewport:{width:1100,height:720}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/GL_INVALID|shader error|WebGL: INVALID/i.test(m.text()))errors.push(m.text().slice(0,400));});
  await page.route(base+"lens-test",r=>r.fulfill({contentType:"text/html",body:
    '<!doctype html><meta name="viewport" content="width=device-width"><style>body{margin:0}main{width:100vw;height:100vh}</style><main></main>'}));
  await page.goto(base+"lens-test");
  const checks=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gallery}=await import("./gallery.js?v=studio145");
    const a={...(await (await fetch("./exhibitions.json")).json())[0].works[0],
      room:"主展廳",wall:0,x:0,y:1.78,width:18,height:1.2,rotate:0,power:16};
    let scene,renderer,frames=0;
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&c.isPerspectiveCamera){scene=s;renderer=r;frames++;}
    };
    const view=gallery(document.querySelector("main"),[a],()=>{},()=>{});
    const results=[];
    async function check(count,power){
      const start=performance.now(),previous=frames;
      while(frames<=previous && performance.now()-start<5000)await new Promise(requestAnimationFrame);
      if(frames<=previous)throw Error("stalled preview");
      const mask=scene.getObjectByName("mount-cast").material;
      const lens=scene.getObjectByName("gallery-light-lens"),spots=[];
      scene.traverse(o=>{if(o.name==="gallery-optic")spots.push(o);});
      if(lens.count!==count||spots.length!==count||(mask.defines.MULTI_LENS||1)!==count)
        throw Error("head, lens, shadow and target counts differ");
      const point=new T.Vector3(),matrix=new T.Matrix4();
      let gap=0;
      spots.forEach((spot,i)=>{
        const centre=spot.getWorldPosition(new T.Vector3());
        const ray=spot.target.getWorldPosition(new T.Vector3()).sub(centre).normalize();
        lens.getMatrixAt(i,matrix);
        point.setFromMatrixPosition(matrix).applyMatrix4(lens.matrixWorld);
        gap=Math.max(gap,point.distanceTo(centre.addScaledVector(ray,.070)));
        if(spot.target.parent!==spot.parent || (power>0)!==(spot.intensity>0) || spot.intensity>power)
          throw Error("misplaced target or invalid intensity");
      });
      results.push({count,gap,power,error:renderer.getContext().getError()});
    }
    await view.ready;
    await check(9,16);
    view.updateMount(a.id,{...a,width:1.2});
    await check(1,16);
    view.updateMount(a.id,{...a,width:3.4});
    await check(2,16);
    view.updatePlacements([{...a,wall:3,y:2.14,x:-1.23,rotate:5}]);
    await check(2,16);
    view.updateLight(a.id,{...a,power:0,kelvin:4100,lx:.23,ly:2,lz:1.7});
    await check(2,0);
    view.updateLight(a.id,{...a,power:13});
    view.updateMount(a.id,{...a,width:1.6});
    await check(1,13);
    view.dispose();
    return results;
  });
  console.log(engine,checks);
  assert.deepEqual(errors,[]);
  assert(checks.every(c=>c.gap<.00001&&!c.error));
}finally{await browser.close();}
