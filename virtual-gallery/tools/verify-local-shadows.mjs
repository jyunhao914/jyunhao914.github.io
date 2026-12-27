// node tools/verify-local-shadows.mjs http://127.0.0.1:20283/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|framebuffer incomplete/i.test(m.text()))errors.push(m.text());});
  await page.goto(new URL("exhibitions.json",base).href);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gardenOcclusion}=await import("./garden-occlusion.js");
    const {gardenDeer}=await import("./garden-deer.js");
    const r=new T.WebGLRenderer(),scene=new T.Scene(),root=new T.Group(),eye=new T.Vector3(0,1.4,3);
    const sun=new T.DirectionalLight(0xffffff,2.5),ray=sun.position.set(1,1,0).normalize();
    const light={solarPower:1,uniforms:{gardenRay:{value:ray},gardenBeam:{value:1},parkWind:{value:new T.Vector4(1,0,.6,0)}}};
    scene.add(root,sun,new T.HemisphereLight(0xffffff,0xffffff,.68));
    const mat=new T.MeshStandardMaterial({color:0xababab}),ground=new T.Mesh(new T.PlaneGeometry(120,90),mat);
    ground.rotation.x=-Math.PI/2;root.add(ground);
    const cover=new T.Mesh(new T.BoxGeometry(.42,.06,.42),mat);
    cover.position.y=1;root.add(cover);
    const field=gardenOcclusion(T,r,root,light,ground);
    const mover=new T.Mesh(cover.geometry.clone(),mat);
    mover.position.y=1;
    mover.position.z=-.6;root.add(mover);field.castMoving(mover);
    const target=new T.WebGLRenderTarget(100,100),camera=new T.OrthographicCamera(-2,2,2,-2,.1,12);
    camera.up.set(0,0,-1);camera.position.set(0,8,0);camera.lookAt(0,0,0);
    r.setRenderTarget(target);
    const draw=r.render.bind(r),counts={near:0,far:0,sky:0,local:0};
    let heads=[],largest=0,yaw=-.32;
    r.render=(s,c)=>{
      draw(s,c);
      if(c.name==="garden-sun")counts.near++;
      if(c.name==="garden-distant-sun")counts.far++;
      if(c.name==="garden-sky-occlusion"&&s.isScene)counts.sky++;
      if(c.name==="garden-animal-sun"){
        counts.local++;
        const map=r.getRenderTarget();
        if(!map.scissorTest||s.children.some(p=>p.geometry===cover.geometry||p.geometry===ground.geometry))
          throw Error("Unbounded local shadow pass");
        largest=Math.max(largest,map.scissor.z*map.scissor.w/map.width/map.height);
      }
      for(const {mesh,stamp} of heads){
        const part=s.children.find(p=>p.visible&&p.geometry===mesh.geometry);
        if(part)stamp.copy(part.matrix);
      }
    };
    function tick(now,still=false){
      field.frame(eye,now,still,false,false,yaw);
      if(!r.autoClear||r.getRenderTarget()!==target)throw Error("Shadow pass leaked renderer state");
    }
    // Three ground pixels under a fixed middle slab and one moving slab.
    // Check the exposed ground and the cached shadow after each restore.
    const pixel=new Uint8Array(4);
    function sample(now){
      tick(now);r.render(scene,camera);
      return [65,50,35].map(y=>{
        r.readRenderTargetPixels(target,25,y,1,1,pixel);
        return pixel[0];
      });
    }
    const first=sample(0);
    tick(32);
    mover.position.z=.6;
    const moved=sample(66);
    mover.visible=false;
    const gone=sample(100),populated={...counts};
    mover.visible=true;
    tick(600,true);
    if(counts.local!==populated.local||counts.near!==populated.near)throw Error("Idle patch refreshed");
    // Dim light, high views, distant and rear animals retain wind cadence.
    let time=600;
    for(const [height,z,beam] of [[1.4,3,.1],[10,3,1],[1.4,15,1],[1.4,-4,1]]){
      eye.set(0,height,z);light.uniforms.gardenBeam.value=beam;
      time+=1000;tick(time);
      mover.position.z*=-1;tick(time+34);
    }
    const quiet=counts.local;
    mover.visible=false;light.uniforms.gardenBeam.value=1;
    // A fixed visitor can watch a grazing deer turn and lift its head.
    // Compare actual rendered joint transforms to the current lip position,
    // projected onto the lawn along the sun ray, at 30 frames per second.
    // Portrait framing moves back and to the side of the clearing.
    if(matchMedia("(pointer:coarse)").matches){
      eye.set(30.62,1.838,-9.18);yaw=-.99;
    }else eye.set(36.25,1.4,-9.38);
    ray.set(1,1,.5).normalize();
    const pose=gardenDeer(T,root,{materials:[],textures:[],ground:()=>0,lightField:field});
    heads=root.getObjectByName("garden-deer").children.map(o=>({mesh:o.getObjectByName("sika-head"),stamp:new T.Matrix4()}));
    for(let i=0;i<200&&heads.some(h=>!h.mesh.userData.blenderSurface);i++)await new Promise(resolve=>setTimeout(resolve,40));
    if(heads.length!==3||heads.some(h=>!h.mesh.userData.blenderSurface))throw Error("Missing sika surface");
    for(const key in counts)counts[key]=0;
    const a=new T.Vector3(),b=new T.Vector3();
    let maxLag=0;
    pose(eye,20000,false);
    for(let i=1;i<=900;i++){
      const now=20000+i*1000/30;
      pose(eye,now,false);tick(now);root.updateMatrixWorld(true);
      for(const {mesh,stamp} of heads){
        a.set(.25,-.1,0);b.copy(a);
        a.applyMatrix4(mesh.matrixWorld);b.applyMatrix4(stamp);
        a.addScaledVector(ray,-a.y/ray.y);b.addScaledVector(ray,-b.y/ray.y);
        maxLag=Math.max(maxLag,a.distanceTo(b));
      }
    }
    const gl=r.getContext().getError();
    field.dispose();target.dispose();r.dispose();
    return {first,moved,gone,populated,quiet,counts,maxLag,largest,gl};
  });
  console.log(engine,result);
  const {first,moved,gone,populated,quiet,counts,maxLag,largest,gl}=result;
  assert.deepEqual(errors,[]);assert.equal(gl,0);
  assert.deepEqual(populated,{near:1,far:1,sky:1,local:3});
  assert.equal(quiet,populated.local);
  assert.ok(first[2]>first[0]+50&&moved[0]>moved[2]+50&&gone[2]>moved[2]+50);
  for(const row of [first,moved,gone])assert.ok(row[1]<first[2]-50,"Lost static depth under the moving slab");
  assert.ok(maxLag<.1,"Muzzle shadow more than 10 cm out of step");
  assert.ok(counts.local>counts.near&&counts.local<650&&largest<=.25);
  assert.equal(counts.near,mobile?113:225);assert.equal(counts.far,1);assert.equal(counts.sky,0);
}finally{await browser.close();}
