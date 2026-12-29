// Render only the rain into a short frustum. Real walls would conceal
// droplets placed behind them and make a shelter regression hard to spot.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1200,height:800}});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(/shader error|webgl: invalid|gl_invalid|failed to compile/i.test(m.text()))errors.push(m.text().slice(0,480));});
  await page.goto(new URL("exhibitions.json",base).href);
  const results=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {gardenWeather}=await import("./garden-weather.js");
    const s=new T.Scene(),root=new T.Group(),cam=new T.PerspectiveCamera(58,2,.12,18);
    root.position.z=5.9;s.add(root);
    const r=new T.WebGLRenderer(),image=new T.WebGLRenderTarget(512,256);
    const weather=gardenWeather(T,root,{value:new T.Vector4(.6,-.8,1.1,0)});
    const pixels=new Uint8Array(512*256*4);
    function draw(x,y,z,far,seconds){
      cam.position.set(x,y,z+root.position.z);
      cam.lookAt(x+1,y,z+root.position.z);
      cam.far=far;cam.updateProjectionMatrix();
      weather.frame(seconds*1000);
      r.setRenderTarget(image);r.render(s,cam);
      r.readRenderTargetPixels(image,0,0,512,256,pixels);
      let n=0;
      for(let i=0;i<pixels.length;i+=4)if(pixels[i]>4)n++;
      return n;
    }
    weather.update({rain:0});
    const dryObjects=root.children.length;
    weather.update({rain:.75});
    const open=[draw(1,1.5,10,15,3),draw(-20,1.5,-55,15,3),draw(-67,39,-73,15,3)];
    const calls=r.info.render.calls;
    const held=pixels.slice();draw(-67,39,-73,15,3);
    const stable=pixels.every((p,i)=>p===held[i]);
    draw(-67,39,-73,15,3.05);
    const change=pixels.some((p,i)=>p!==held[i]);
    let leak=0;
    for(let i=0;i<15;i++){
      for(const [x,z] of [[-1,1.44],[-1,-4],[-38,-36],[-42,-7],[-3,30.5]]){
        // The 2:1 gate probe has a 1.41 m half width at 1.27 m.
        // Keep the entire frustum inside its 1.8 m deep roof overhang.
        leak+=draw(x,1.52,z,z===30.5?1.27:z===1.44?1.69:2.18,i*.11);
      }
    }
    weather.update({snow:.8,sky:0xc4cddd});
    const snow=draw(-3,1.6,13,20,12);
    weather.update({rain:.75});
    const again=draw(1,1.5,10,15,3),objects=root.children.length;
    weather.update({rain:0,snow:0});
    const dry=draw(1,1.5,10,15,3);
    weather.dispose();
    const released=root.children.length,gl=r.getContext().getError();
    image.dispose();r.dispose();
    return {dryObjects,open,calls,stable,change,leak,snow,again,objects,dry,released,gl};
  });
  console.log(engine,results);
  assert.deepEqual(errors,[]);
  assert.ok(results.open.every(n=>n>80));
  assert.equal(results.calls,1);
  assert.ok(results.stable&&results.change);
  assert.equal(results.leak,0);
  assert.ok(results.snow>0);
  assert.equal(results.again,results.open[0]);
  assert.equal(results.objects,2);
  for(const key of ["dryObjects","dry","released","gl"])assert.equal(results[key],0,key);
}finally{await browser.close();}
