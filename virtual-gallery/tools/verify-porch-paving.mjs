// node tools/verify-porch-paving.mjs <gallery URL> [chromium|webkit]
// Probe the public portico mesh and its real compiled lighting material.
// A rectangular backing plate can hide overlap in a top-down image.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage({...(mobile?devices["iPhone 13"]:{viewport:{width:1220,height:758}}),timezoneId:"Asia/Taipei"});
  await page.route("**/media/music/**",r=>r.abort());
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|gl_invalid|failed to compile/i.test(m.text()))errors.push(m.text().slice(0,400));
  });
  await page.clock.setFixedTime(new Date("2026-05-14T21:15:00+08:00"));
  await page.addInitScript(async base=>{
    localStorage.setItem("museum.music.paused","1");
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      if(r.getRenderTarget()||r.domElement.parentElement?.id!=="lobbyStage")return;
      const root=s.getObjectByName("museum-grounds");
      const floor=root?.children.find(o=>o.geometry?.attributes.jointWidth && o.userData.pavilionBatch==="grounds");
      if(floor?.material.aoMap?.image?.width===2048)window.porch={root,r,T,floor};
    };
  },base);
  const url=new URL(base);
  url.searchParams.set("entry","grounds");
  url.searchParams.set("view","forecourt");
  await page.goto(url.href,{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.porch&&!document.querySelector(".garden-opening"),null,{timeout:80000});
  const result=await page.evaluate(()=>{
    const {root,r,T,floor}=porch;
    const {position,uv,uv1,jointWidth}=floor.geometry.attributes;
    // Every flagstone is one top and four returns. Test both vertices at
    // every fold, including the oblique outer edge of the bend.
    let folds=0,broken=0;
    for(let i=0;i<position.count;i++){
      if(Math.abs(jointWidth.getY(i)-.004)>.00001)continue;
      for(let edge=0;edge<4;edge++){
        folds++;
        for(let end=0;end<2;end++){
          const top=i+(edge+end)%4,side=i+4+4*edge+end;
          if(position.getX(top)!==position.getX(side)||position.getZ(top)!==position.getZ(side)||
            uv.getX(top)!==uv.getX(side)||uv.getY(top)!==uv.getY(side)||
            jointWidth.getX(side)!==jointWidth.getX(top))broken++;
        }
      }
      i+=19;
    }
    const probe=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0),0,2);
    const tiles=new Set();
    let sites=0,overlap=0,missing=0,offLevel=0,uncharted=0;
    // Follow the two shoulders, across the join and out to the pillar.
    // Offset the samples to avoid casting along a triangle edge.
    for(let i=0;i<43;i++)for(const side of [-1,1])for(let j=0;j<146;j++){
      const x=side*(1.923+j*.021),z=.023+i*.0861;
      probe.ray.origin.set(x,1,z+root.position.z);
      const hits=probe.intersectObject(floor,false).filter(hit=>hit.face.normal.y>.99&&hit.point.y>-.02);
      sites++;
      if(!hits.length)missing++;
      if(hits.length>1)overlap++;
      for(const hit of hits){
        if(Math.abs(hit.point.y+.001)>.00002)offLevel++;
        const {a,b,c}=hit.face;
        tiles.add(hit.faceIndex);
        if([a,b,c].some(v=>!uv1.getX(v)||!uv1.getY(v)))uncharted++;
      }
    }
    // Isolate just the flagstones, so moving foliage or the cat cannot
    // change this probe. Read linear light from the actual eight fixtures.
    const scene=new T.Scene(),copy=new T.Mesh(floor.geometry,floor.material);
    copy.matrixAutoUpdate=false;copy.matrix.copy(floor.matrixWorld);scene.add(copy);
    const cam=new T.OrthographicCamera(-5,5,4,-4,.05,4);
    cam.up.set(0,0,-1);cam.position.set(0,2,root.position.z+4);cam.lookAt(0,0,root.position.z+4);
    const rt=new T.WebGLRenderTarget(400,320),pixels=new Uint8Array(400*320*4);
    const saved=r.getRenderTarget();
    try{
      r.setRenderTarget(rt);r.render(scene,cam);r.readRenderTargetPixels(rt,0,0,400,320,pixels);
    }finally{r.setRenderTarget(saved);rt.dispose()}
    const sample=(x,z)=>{
      let luma=0;
      for(let i=-4;i<=4;i++)for(let j=-4;j<=4;j++){
        const k=4*(Math.round(200+40*x)+i+400*(Math.round(320-40*z)+j));
        luma+=.21*pixels[k]+.72*pixels[k+1]+.07*pixels[k+2];
      }
      return luma/81;
    };
    const pools=[-3.6,-1.2,1.2,3.6].flatMap(x=>[1.12,2.88].map(z=>sample(x,z)));
    return {sites,missing,overlap,offLevel,uncharted,triangles:tiles.size,pools,walk:sample(-.96,6.72),folds,broken,gl:r.getContext().getError()};
  });
  // Isolate daylight across the last baked course. No direct lights in
  // this scene, so a large drop comes from losing sky fill at the atlas edge.
  await page.clock.setFixedTime(new Date("2026-05-15T14:10:00+08:00"));
  const light=await page.evaluate(()=>{
    window.dispatchEvent(new Event("pageshow"));
    const {root,r,T,floor}=porch;
    const scene=new T.Scene(),copy=new T.Mesh(floor.geometry,floor.material);
    copy.matrixAutoUpdate=false;copy.matrix.copy(floor.matrixWorld);scene.add(copy);
    const cam=new T.OrthographicCamera(-1.3,1.3,.16,-.16,.05,4);
    cam.up.set(0,0,-1);cam.position.set(-.24,2,root.position.z+4.578);cam.lookAt(-.24,0,root.position.z+4.578);
    const rt=new T.WebGLRenderTarget(520,64),pixels=new Uint8Array(520*64*4),saved=r.getRenderTarget();
    try{
      r.setRenderTarget(rt);r.render(scene,cam);r.readRenderTargetPixels(rt,0,0,520,64,pixels);
    }finally{r.setRenderTarget(saved);rt.dispose()}
    const strip=y=>{
      let sum=0;
      for(let j=y;j<y+14;j++)for(let x=0;x<520;x++)sum+=pixels[4*(520*j+x)+1];
      return sum/(520*14);
    };
    return [strip(9),strip(41)];
  });
  console.log(engine,"sky fill at last chart",light);
  console.log(engine,result);
  assert(light.every(l=>l>10)&&Math.abs(light[0]-light[1])<5);
  assert(result.folds>=160 && result.broken===0);
  assert.equal(result.gl,0);
  for(const name of ["missing","overlap","offLevel","uncharted"])assert.equal(result[name],0,name);
  assert(result.triangles>=12);
  assert(result.pools.every(y=>y>result.walk+12));
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
