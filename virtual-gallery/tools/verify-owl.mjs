// Run with the served virtual-gallery/ URL and chromium or webkit.
// View the production owl alone so adjacent leaves can't mask a blink.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|gl_invalid|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,420));
  });
  const url=new URL("owl-test",base).href;
  await page.route(url,route=>route.fulfill({contentType:"text/html",body:"<body></body>"}));
  await page.goto(url);
  const data=await page.evaluate(async()=>{
    const [T,{makeOwl},{animalFinish}]=await Promise.all([
      import("./vendor/three.module.js"),import("./garden-owl.js"),import("./fauna-finish.js")
    ]);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(14,1,.01,3);
    const renderer=new T.WebGLRenderer({antialias:true});
    renderer.setSize(400,400);
    const sky=new T.HemisphereLight(0xf5f7ff,0xc6b496,1.4);
    const textures=[],{root,pose}=makeOwl(T,{textures,materials:[]});
    const finish=animalFinish(T,textures,()=>{});
    finish.sculpt(root);
    const meshes=[];
    root.traverse(o=>{if(o.isMesh&&!o.userData.overcoat)meshes.push(o);});
    const start=performance.now();
    while(meshes.some(m=>!m.userData.blenderSurface)&&performance.now()-start<5000)
      await new Promise(resolve=>setTimeout(resolve,30));
    const eyes=root.getObjectByName("眼睛"),lids=root.getObjectByName("眼瞼");
    const head=eyes.parent,feet=root.children[0].children[1];
    scene.add(root,sky);
    const forward=new T.Vector3(0,0,-1);
    // Rays at both pupil centres and along their edges. A shut lid
    // must cover the unchanged eye and catchlight at every sample.
    function exposed(t,voice=0,still=false){
      pose(t,0,0,.16,still,.12,voice);
      scene.updateMatrixWorld();
      camera.position.set(0,.26,.74);
      camera.lookAt(0,.26,0);
      renderer.render(scene,camera);
      let count=0;
      for(const s of [-1,1])for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
        const p=eyes.localToWorld(new T.Vector3(2.66*s+.17*i,.17*j,3));
        const ray=new T.Raycaster(p,forward.clone().transformDirection(eyes.matrixWorld));
        const first=ray.intersectObject(eyes)[0];
        if(!first)throw Error("missing cornea");
        if(first.object!==lids)count++;
      }
      return count;
    }
    const open=exposed(.38),eyeSize=eyes.scale.clone(),perch=feet.matrixWorld.clone();
    const closed=exposed(2.27);
    const round=eyes.scale.equals(eyeSize);
    const crest=head.morphTargetInfluences[0];
    sky.intensity=.21;
    const reopened=exposed(2.55,1);
    const contrast=crest-head.morphTargetInfluences[0];
    const vocalPose=head.matrixWorld.clone();
    exposed(2.55);
    const call=!head.matrixWorld.equals(vocalPose);
    const gripped=feet.matrixWorld.equals(perch);
    exposed(2.27,1,true);
    const still=head.matrixWorld.clone();
    const atRest=exposed(6.23,0,true);
    return {open,closed,reopened,atRest,round,gripped,call,contrast,
      motionless:head.matrixWorld.equals(still),
      baked:meshes.filter(m=>m.userData.blenderSurface).length,
      gl:renderer.getContext().getError()};
  });
  assert.deepEqual(errors,[]);
  assert.equal(data.baked,6);
  assert.equal(data.open,98);
  assert.equal(data.closed,0);
  assert.equal(data.reopened,98);
  assert.equal(data.atRest,98);
  assert(data.round&&data.gripped&&data.call&&data.motionless&&data.contrast>.05);
  assert.equal(data.gl,0);
  console.log("PASS",engine,"perched owl",data);
}finally{await browser.close();}
