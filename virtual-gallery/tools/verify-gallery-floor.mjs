// Usage: node tools/verify-gallery-floor.mjs http://127.0.0.1:19005/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1320,height:810}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.setDefaultTimeout(20000);
  await page.addInitScript(async base=>{
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    const {Scene,Vector3,Raycaster,Plane}=await import(new URL("vendor/three.module.js",base));
    const after=Scene.prototype.onAfterRender;
    window.trace=[];
    Scene.prototype.onAfterRender=function(renderer,scene,camera){
      after.apply(this,arguments);
      const canvas=renderer.domElement;
      if(renderer.getRenderTarget() || canvas.parentElement?.id!=="stage" || !camera.isPerspectiveCamera)return;
      const {x,y,z}=camera.position,yaw=camera.rotation.y,pitch=camera.rotation.x;
      const last=window.pose;
      const moved=last && last.x===x && last.y===y && last.z===z && last.yaw===yaw && last.pitch===pitch?last.moved:performance.now();
      window.pose={x,y,z,yaw,pitch,moved};
      window.trace.push({x,z});
      const r=canvas.getBoundingClientRect();
      // Compute the intended world position independently of the gallery hit test.
      window.floor=(u,v)=>{
        const px=Math.round(r.left+r.width*u),py=Math.round(r.top+r.height*v);
        const ray=new Raycaster();
        ray.setFromCamera({x:2*(px-r.left)/r.width-1,y:1-2*(py-r.top)/r.height},camera);
        const point=ray.ray.intersectPlane(new Plane(new Vector3(0,1,0),0),new Vector3());
        return {px,py,point};
      };
      window.bench=()=>{
        const {x,y}=new Vector3(0,.48,-1.2).project(camera);
        return {px:r.left+(1+x)*r.width/2,py:r.top+(1-y)*r.height/2};
      };
      window.art=()=>{
        let best;
        scene.traverse(m=>{
          if(m.name!=="artwork-face")return;
          const {x,y,z}=m.getWorldPosition(new Vector3()).project(camera);
          if(Math.abs(x)<(best?.offset??.8) && Math.abs(y)<.8 && Math.abs(z)<1)
            best={px:r.left+(1+x)*r.width/2,py:r.top+(1-y)*r.height/2,offset:Math.abs(x)};
        });
        return best;
      };
    };
  },base);
  const pose=()=>page.evaluate(()=>window.pose);
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  async function tap({px,py}){
    assert(await page.evaluate(([x,y])=>document.elementFromPoint(x,y)?.matches("#stage canvas"),[px,py]),"tap reaches scene");
    if(mobile)await page.touchscreen.tap(px,py);
    else await page.mouse.click(px,py);
  }
  for(const room of ["calligraphy","permanent","ink-hall","handscroll"]){
    await page.goto(base+"?v=test-floor-"+room+"#"+room,{waitUntil:"domcontentloaded"});
    await page.locator("#stage .walk-stick").waitFor();
    await page.waitForFunction(()=>window.pose && performance.now()-window.pose.moved>180);
    const start=await pose();
    if(room==="calligraphy"){
      const target=await page.evaluate(()=>window.floor(.65,.85));
      await tap(target);
      await page.waitForFunction(x=>window.pose.x>x+.08,start.x,{timeout:2500});
      if(mobile)await tap(await page.evaluate(()=>window.floor(.5,.22))); // Second tap on the wall
      else {
        await page.keyboard.press("Escape"); // Return to the previous position.
        await page.waitForFunction(x=>Math.abs(window.pose.x-x)<.02,start.x);
      }
      const stopped=await pose();
      await page.waitForTimeout(900);
      assert(dist(stopped,await pose())<.05 && dist(stopped,target.point)>.2,"cancel movement before the destination");
      await page.keyboard.press("r");
      await page.waitForFunction(x=>Math.abs(window.pose.x-x)<.02,start.x);
    }
    const ink=room==="ink-hall";
    if(ink && mobile){
      await tap(await page.evaluate(()=>window.bench()));
      await page.waitForTimeout(450);
      assert(dist(start,await pose())<.01,"do not walk to the floor hidden by a bench");
    }
    const target=await page.evaluate(ink=>{
      window.trace=[];
      return ink?window.floor(.51,.703):window.floor(.39,.90);
    },ink);
    await tap(target);
    await page.waitForFunction(p=>Math.hypot(window.pose.x-p.x,window.pose.z-p.z)<.035 &&
      performance.now()-window.pose.moved>120,target.point,{timeout:2800});
    const end=await pose();
    assert(Math.abs(end.y-start.y)<.001 && Math.abs(end.yaw-start.yaw)<.001 && Math.abs(end.pitch-start.pitch)<.001,
      "preserve eye height and direction");
    if(ink)assert(await page.evaluate(()=>window.trace.every(p=>Math.abs(p.x)>=1.67 || p.z<=-1.78 || p.z>=-.62)),
      "detour around the bench");
    if(room==="calligraphy"){
      await page.keyboard.press("r");
      await page.waitForFunction(x=>Math.abs(window.pose.x-x)<.02,start.x);
      await tap(await page.evaluate(()=>window.art()));
      await page.waitForFunction(x=>window.pose.x>x+1 && performance.now()-window.pose.moved>150,start.x,{timeout:4500});
      assert((await page.evaluate(()=>window.art())).offset<.06,"tap still frames the artwork");
    }
    assert.equal(new URL(page.url()).hash,"#"+room);
    console.log(engine,room,"PASS tap to walk",dist(start,end).toFixed(2)+"m");
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
