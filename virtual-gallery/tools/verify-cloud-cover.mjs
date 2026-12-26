// node tools/verify-cloud-cover.mjs http://127.0.0.1:19019/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(phone?devices["iPhone 13"]:{});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|GL_INVALID|webgl: invalid|framebuffer incomplete/i.test(m.text()))errors.push(m.text());});
  await page.goto(new URL("exhibitions.json",base).href);
  const result=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gardenLighting,gardenShader}=await import("./garden-lighting.js");
    const {gardenOcclusion}=await import("./garden-occlusion.js");
    const {localDaylight}=await import("./museum-daylight.js");
    const lighting=gardenLighting(T,()=>{}),u=lighting.uniforms;
    const day=localDaylight(new Date(2026,5,12,11),{
      season:"夏季",latitude:24.15,rain:0,snow:0,mist:.05,cloud:.46
    });
    day.direction=[Math.SQRT1_2,Math.SQRT1_2,0];
    lighting.update(day);
    for(let i=0;i<200&&!lighting.ready;i++)await new Promise(r=>setTimeout(r,25));
    if(!lighting.ready||!u.msLoaded.value)throw Error("Sky atlas did not load");
    // Sweep the real atlas in the wind without moving the sun or the camera.
    function at(travel){
      u.msTravel.value=travel;
      lighting.frame(1000,true);
      return {travel,beam:u.gardenBeam.value};
    }
    const samples=Array.from({length:640},(_,i)=>at(i*.5)).sort((a,b)=>a.beam-b.beam);
    const r=new T.WebGLRenderer(),target=new T.WebGLRenderTarget(96,96);
    const world=new T.Scene(),root=new T.Group(),eye=new T.OrthographicCamera(-3,3,3,-3,.1,10);
    eye.up.set(0,0,-1);eye.position.set(0,4,0);eye.lookAt(0,0,0);
    const stone=new T.MeshStandardMaterial({color:0xababab,roughness:1});
    const paving=new T.Mesh(new T.PlaneGeometry(6,6),stone);
    paving.rotation.x=-Math.PI/2;
    const shade=new T.Mesh(new T.BoxGeometry(1,.1,1),stone);
    shade.position.y=1.5;
    root.add(paving,shade);
    const sun=new T.DirectionalLight(0xffffff,1.52*day.sunPower);
    sun.position.fromArray(day.direction);
    world.add(root,sun,new T.HemisphereLight(0xffffff,0xffffff,.75));
    world.updateMatrixWorld(true);
    const field=gardenOcclusion(T,r,root,lighting,paving);
    // Compare the disc drawn by the actual sky shader with direct light on
    // exposed paving and the patch 1.5 m to the west under the blocker.
    const disc=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:u,vertexShader:"void main(){gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader:gardenShader+"void main(){gl_FragColor=vec4(museumSky(msSunDir)/5.,1.);}"
    }));
    const pixel=new Uint8Array(4);
    function red(x){
      r.readRenderTargetPixels(target,x,48,1,1,pixel);
      return pixel[0];
    }
    function probe(sample){
      at(sample.travel);
      const refresh=field.frame(eye.position,1000,true);
      r.setRenderTarget(target);r.render(world,eye);
      const lit=red(72),shadow=red(24);
      r.render(disc,eye);
      return {...sample,lit,shadow,disc:red(48),power:u.gardenSunPower.value,ambient:u.gardenAmbient.value,refresh};
    }
    const sunlit=probe(samples.at(-1)),cloud=probe(samples[0]);
    lighting.frame(4500,true);
    const still=u.gardenSunPower.value;
    lighting.update({...day,cloud:.94});
    const deck=u.gardenBeam.value;
    lighting.update({...day,night:1});
    const night=u.gardenBeam.value;
    const sameRay=u.gardenRay===u.msSunDir;
    const gl=r.getContext().getError();
    field.dispose();lighting.dispose();target.dispose();stone.dispose();
    for(const mesh of [shade,paving,disc])mesh.geometry.dispose();
    disc.material.dispose();r.dispose();
    return {sunlit,cloud,still,deck,night,sameRay,gl};
  });
  console.log(engine,result);
  const {sunlit,cloud,still,deck,night,sameRay,gl}=result;
  assert.deepEqual(errors,[]);assert.equal(gl,0);assert.ok(sameRay);
  assert.ok(sunlit.disc>cloud.disc+15&&sunlit.power>cloud.power+.18);
  assert.ok(sunlit.lit>cloud.lit+15&&cloud.lit>cloud.shadow);
  assert.ok(Math.abs(sunlit.shadow-cloud.shadow)<=2);
  assert.ok(sunlit.refresh&&!cloud.refresh);
  assert.equal(sunlit.ambient,cloud.ambient);assert.equal(still,cloud.power);
  assert.equal(deck,1);assert.equal(night,1);
}finally{await browser.close();}
