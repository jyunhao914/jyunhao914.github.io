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
    const {gallery}=await import("./gallery.js?v=atrium162");
    const a={...(await (await fetch("./exhibitions.json")).json())[0].works[0],
      room:"主展廳",wall:0,x:0,y:1.78,width:18,height:1.2,rotate:0,power:16};
    let scene,renderer,frames=0;
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(!r.getRenderTarget()&&c.isPerspectiveCamera){scene=s;renderer=r;frames++;}
    };
    const view=gallery(document.querySelector("main"),[a],()=>{},()=>{});
    // Check the independent per-source wall bounce. It must follow a moved
    // work, turn off with its spotlight and leave the daylight basis intact.
    const {roomBounce}=await import("./gallery-bounce.js?v=lens149");
    const field=roomBounce(T,{w:4,l:6,height:4,study:true,bayPitch:3,openingWidth:2});
    const data=field.map.image.data;
    const staticLight=data.slice(0,data.length/2),bounce=data.subarray(data.length/2);
    const source=new T.SpotLight(0xff6622,14,12,.62,.82);
    const entries=[{a:{wall:0},lamps:[source]}];
    source.position.set(-2,3.1,-4);source.target.position.set(-2,1.75,-5.9);
    field.relight(entries);
    const warm=bounce.slice(),sum=(image,c)=>image.reduce((s,v,i)=>s+(i%4===c?v:0),0);
    if(sum(warm,0)<=sum(warm,2)||sum(warm,2)===0)throw Error("missing warm indirect light");
    source.position.x=source.target.position.x=2;
    field.relight(entries);
    if(warm.every((v,i)=>v===bounce[i]))throw Error("unchanged light after move");
    source.intensity=0;field.relight(entries);
    if(bounce.some(Boolean)||staticLight.some((v,i)=>v!==data[i]))throw Error("residual indirect light");
    field.map.dispose();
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
      const reflector=scene.getObjectByName("gallery-light-reflector"),hood=scene.getObjectByName("gallery-light-head");
      if(reflector.count!==count||hood.count!==count)throw Error("missing reflector or housing");
      const point=new T.Vector3(),matrix=new T.Matrix4();
      let gap=0;
      spots.forEach((spot,i)=>{
        const centre=spot.getWorldPosition(new T.Vector3());
        const ray=spot.target.getWorldPosition(new T.Vector3()).sub(centre).normalize();
        lens.getMatrixAt(i,matrix);
        point.setFromMatrixPosition(matrix).applyMatrix4(lens.matrixWorld);
        gap=Math.max(gap,point.distanceTo(centre.addScaledVector(ray,.070)));
        const expected=spot.color.clone().multiplyScalar(Math.min(1.5,spot.intensity/9));
        for(const surface of [lens,reflector]){
          const rgb=new T.Color();
          surface.getColorAt(i,rgb);
          if(rgb.toArray().some((x,k)=>Math.abs(x-expected.toArray()[k])>.00001))
            throw Error("lamp did not follow power or temperature");
        }
        // Looking back into each aperture, no plug may obstruct the lens.
        const sight=new T.Raycaster(point.clone().addScaledVector(ray,.18),ray.clone().negate(),0,.19);
        const hit=sight.intersectObjects([lens,reflector,hood],false)[0];
        if(hit?.object!==lens||hit.instanceId!==i)throw Error("occluded optical axis");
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
