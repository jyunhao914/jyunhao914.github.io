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
    // Read the bindings of the actual park materials. Terrain and crowns
    // should see the same horizon and the same moving sun.
    function bindings(mesh){
      const shader={uniforms:{},vertexShader:"",fragmentShader:""};
      mesh.material.onBeforeCompile(shader,r);
      return shader.uniforms;
    }
    const env=bindings(batches[0]),map=env.woodlandTop.value;
    if(map!==bindings(hill).woodlandTop.value||map.format!==T.RedFormat||
       map.image.width!==256||map.image.height!==256)throw Error("relief map");
    let grounded=0;
    let crowns=0,rootError=0,samples=0;
    const down=new T.Vector3(0,-1,0),target=new T.Vector3(),edge=new T.Vector3();
    for(const mesh of batches){
      const {position:p,uv,hillside,color,crossAxis}=mesh.geometry.attributes;
      if(p.count!==uv.count||p.count!==color.count||p.count!==hillside.count||p.count%4)throw Error("tree attributes");
      if(crossAxis.count!==p.count||!crossAxis.normalized)throw Error("crown orientation");
      crowns+=p.count/4;
      for(let i=0;i<p.count;i+=4){
        target.fromBufferAttribute(p,i);
        edge.fromBufferAttribute(p,i+2).sub(target);
        target.addScaledVector(edge,.5);
        const along=edge.x*crossAxis.getX(i)+edge.z*crossAxis.getY(i);
        const sign=Math.sign(uv.getX(i+2)-uv.getX(i));
        if(sign*along/Math.hypot(edge.x,edge.z)<.994)throw Error("mirrored sun");
        const h=(p.getY(i+1)-p.getY(i))/1.42;
        const crest=target.y+(.48+.73)*h;
        const cell=Math.floor(target.x/3+128)+256*Math.floor((target.z+18.55)/3+128);
        if(map.image.data[cell]>=Math.min(255,Math.round(24+2*crest))-1)grounded++;
      }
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
    // Test direct light separately from the weather and atmospheric haze.
    // Render the real slope twice, then remove only the occluder field.
    const test=new T.Scene(),camera=new T.PerspectiveCamera(47,2,.1,1600);
    camera.position.set(0,42,-83);camera.lookAt(0,25,-196);
    test.add(hill.clone(false),...batches.map(layer=>layer.clone(false)));
    const buf=new T.WebGLRenderTarget(240,120),original=r.getRenderTarget();
    const {gardenRay,gardenSunPower,gardenNight}=env;
    const ray=gardenRay.value.clone(),power=gardenSunPower.value,night=gardenNight.value;
    const top=map.image.data.slice();
    function render(side){
      gardenRay.value.set(side,.21,0).normalize();
      const pixels=new Uint8Array(buf.width*buf.height*4);
      r.setRenderTarget(buf);r.render(test,camera);
      r.readRenderTargetPixels(buf,0,0,buf.width,buf.height,pixels);
      return pixels;
    }
    let turned=0,shaded=0;
    try{
      gardenSunPower.value=1;gardenNight.value=0;
      const east=render(1),west=render(-1);
      map.image.data.fill(0);map.needsUpdate=true;
      const bare=render(-1);
      for(let i=1;i<west.length;i+=4){
        if(Math.abs(west[i]-east[i])>1)turned++;
        if(bare[i]>west[i]+1)shaded++;
      }
    }finally{
      map.image.data.set(top);map.needsUpdate=true;
      gardenRay.value.copy(ray);gardenSunPower.value=power;gardenNight.value=night;
      r.setRenderTarget(original);buf.dispose();
    }
    return {crowns,grounded,turned,shaded,rootError,samples,batches:batches.length,gl:r.getContext().getError()};
  });
  assert.equal(result.batches,8);
  assert.equal(result.samples,32);
  assert(result.crowns>22000&&result.crowns<42000);
  // Single-precision positions at cell boundaries can round either way.
  assert(result.grounded>=result.crowns-2,JSON.stringify(result));
  assert(result.turned>1000&&result.shaded>200,"direct sunlight "+JSON.stringify(result));
  assert(result.rootError<.001,"hillside contacts "+JSON.stringify(result));
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,JSON.stringify(result));
}finally{await browser.close();}
