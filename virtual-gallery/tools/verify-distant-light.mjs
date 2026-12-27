// node tools/verify-distant-light.mjs http://127.0.0.1:20277/virtual-gallery/ [chromium|webkit]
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
    const r=new T.WebGLRenderer(),target=new T.WebGLRenderTarget(96,320);
    const world=new T.Scene(),root=new T.Group(),eye=new T.Vector3(0,1.6,-2);
    // Observe the same ground pixels from above while the visitor crosses
    // the site. The suspended slabs cast 2 m to either side at 45 degrees.
    const camera=new T.OrthographicCamera(-6,6,20,-20,.1,12);
    camera.up.set(0,0,-1);camera.position.set(0,8,-16);camera.lookAt(0,0,-16);
    const stone=new T.MeshStandardMaterial({color:0xababab,roughness:1});
    const orchardX=69;
    const ground=new T.Mesh(new T.PlaneGeometry(12+orchardX,40),stone);
    ground.rotation.x=-Math.PI/2;ground.position.set(orchardX/2,0,-16);
    const slab=new T.BoxGeometry(1.5,.1,1.5);
    function block(x,z){
      const m=new T.Mesh(slab,stone);
      m.position.set(x,2,z);return m;
    }
    root.add(ground,block(0,-2),block(0,-31));
    const sun=new T.DirectionalLight(0xffffff,2.5),wind=new T.Vector4(1,0,0,0);
    sun.position.set(1,1,0).normalize();
    const sky=new T.HemisphereLight(0xffffff,0xffffff,.68);
    world.add(root,sun,sky);
    const light={solarPower:1,uniforms:{gardenRay:{value:sun.position},gardenBeam:{value:1},parkWind:{value:wind}}};
    const field=gardenOcclusion(T,r,root,light,ground);
    const moving=block(4,-31);
    root.add(moving);field.castMoving(moving);
    const passes={near:0,far:0,sky:0},draw=r.render.bind(r);
    r.render=(s,c)=>{
      if(c.name==="garden-sun")passes.near++;
      if(c.name==="garden-distant-sun")passes.far++;
      if(c.name==="garden-sky-occlusion"&&s.isScene)passes.sky++;
      draw(s,c);
    };
    const pixel=new Uint8Array(4);
    function red(x,z){
      r.readRenderTargetPixels(target,8*(6+x),8*(4-z),1,1,pixel);
      return pixel[0];
    }
    let now=0;
    r.setRenderTarget(target);
    function tick(still=true,yaw){
      now+=50;wind.w=now/1000;
      field.frame(eye,now,still,false,false,yaw);
      if(r.getRenderTarget()!==target)throw Error("Sun pass changed the active render target");
    }
    function sample(){
      tick();r.render(world,camera);
      return {near:red(-2,-2),west:red(-2,-31),east:red(2,-31),lit:red(-4,-31)};
    }
    // Start in a biased, forward-looking camera pose. A full turn must
    // not move the centre of the distant map while the eye stays put.
    tick(true,0);
    const facing={...passes};
    for(let i=1;i<=8;i++)tick(true,i*Math.PI/4);
    if(passes.far!==facing.far||passes.near<=facing.near)throw Error("Unexpected sun passes while turning");
    passes.near=0;
    const first=sample(),initial={...passes};
    moving.visible=false;wind.z=.8;
    for(let i=0;i<20;i++)tick(false);
    const windPasses={...passes};
    moving.visible=true;
    let brightest=0;
    for(let i=1;i<=58;i++){
      eye.z=-2-i*.5;
      tick(false);
      if(i%4===0){r.render(world,camera);brightest=Math.max(brightest,red(-2,-31));}
    }
    const close=sample(),walkPasses={...passes};
    // With animation paused, the sun can return to exactly the same
    // direction after dusk. A departed animal should leave no silhouette.
    light.solarPower=0;sample();
    moving.visible=false;light.solarPower=1;
    const morning=sample();
    eye.z=-2;
    const back=sample(),backPasses={...passes};
    sun.position.x*=-1;
    const reversed=sample(),anglePasses={...passes};
    // Keep the comparison light fixed when disabling shadows. This
    // reveals stale attenuation that an entirely black sky would hide.
    light.solarPower=0;
    const dusk=sample();
    light.solarPower=1;sun.position.x*=-1;
    const restored=sample(),dayPasses={...passes};
    eye.y=40;
    const aerial=sample(),highPasses={...passes};
    eye.y=1.6;
    const landed=sample();
    // Warm both sun maps over bare orchard ground. Registering a group
    // after this point must invalidate them even with no camera movement.
    camera.position.x=eye.x=orchardX;
    function orchardSample(){
      const day=sample();
      // Isolate sky fill on the sunny side, just outside each footprint.
      // Increase the fill for this readback to resolve it in 8-bit colour.
      sun.intensity=0;sky.intensity=4;
      r.render(world,camera);
      const fill={near:red(.875,-2),far:red(.875,-31),open:red(4,-31)};
      sun.intensity=2.5;sky.intensity=.68;
      return {day,fill,passes:{...passes}};
    }
    const bare=orchardSample();
    const structures=new T.Group();
    structures.position.x=orchardX;
    for(const z of [-2,-31]){
      const post=block(0,z);
      post.position.y=1;post.scale.y=20;
      structures.add(post);
    }
    root.add(structures);field.register(structures);
    const shaded=orchardSample();
    for(let i=0;i<12;i++)tick();
    const settled=orchardSample();
    const gl=r.getContext().getError();
    field.dispose();target.dispose();ground.geometry.dispose();slab.dispose();stone.dispose();r.dispose();
    return {first,initial,windPasses,brightest,close,walkPasses,morning,back,backPasses,reversed,anglePasses,
      dusk,restored,dayPasses,aerial,highPasses,landed,bare,shaded,settled,gl};
  });
  console.log(engine,result);
  const {first,initial,windPasses,brightest,close,walkPasses,morning,back,backPasses,reversed,anglePasses,
    dusk,restored,dayPasses,aerial,highPasses,landed,bare,shaded,settled,gl}=result;
  assert.deepEqual(errors,[]);assert.equal(gl,0);
  assert.deepEqual(initial,{near:1,far:1,sky:1});
  assert.ok(windPasses.near>initial.near&&windPasses.near<12&&windPasses.far===initial.far);
  assert.ok(walkPasses.far>windPasses.far&&walkPasses.far<=4&&walkPasses.sky===1);
  assert.ok(brightest<first.lit-35,"Lost the shadow between depth maps");
  // The moving slab casts locally only. It must never remain in the
  // distant map when the visitor walks back across the site.
  assert.ok(close.east+35<first.east&&close.west<close.lit-35&&close.near<close.lit-35);
  assert.ok(morning.east>morning.lit-6&&morning.west<morning.lit-35,"Stale moving shadow after dusk");
  for(const sample of [first,back,restored,aerial,landed]){
    assert.ok(sample.near<sample.lit-35&&sample.west<sample.lit-35&&sample.east>sample.lit-6);
  }
  assert.ok(reversed.east<reversed.lit-35&&reversed.west>reversed.lit-6);
  assert.equal(anglePasses.far,backPasses.far+1);
  assert.ok(Math.abs(dusk.east-dusk.west)<5&&Math.abs(dusk.near-dusk.west)<5);
  assert.equal(highPasses.near,dayPasses.near+1);
  assert.equal(highPasses.far,dayPasses.far);assert.equal(highPasses.sky,1);
  for(const layer of ["near","far","sky"])assert.equal(shaded.passes[layer],bare.passes[layer]+1,layer);
  for(const key of ["near","west"])assert.ok(shaded.day[key]<bare.day[key]-35,"Orchard sun shadow missing: "+key);
  for(const key of ["near","far"])assert.ok(shaded.fill[key]<bare.fill[key]-5,"Orchard sky contact missing: "+key);
  assert.ok(Math.abs(shaded.fill.open-bare.fill.open)<3,"Open sky changed away from the structures");
  assert.deepEqual(settled,shaded,"Static orchard rebaked or changed while idle");
}finally{await browser.close();}
