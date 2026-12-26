// Unroll the cylindrical coordinate of a 20 cm trunk across a chart.
// This keeps the lighting fixed across the angular seam and the damp heel.
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const url=new URL("bark-test",base).href;
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(-300))});
  await page.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html>"}));
  await page.goto(url);
  const report=await page.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {treeBuilder}=await import("./grove.js");
    const materials=[],scene=new T.Scene(),rain=new T.Vector4();
    const uniforms={gardenSky:{value:new T.Color(0xaad8fc)},gardenWeather:{value:rain},
      parkWind:{value:new T.Vector4()},gardenNight:{value:0}};
    const kit=treeBuilder(T,scene,materials,{uniforms},{value:null});
    const {frame}=kit.section(0,0);
    kit.limb(frame,[[new T.Vector3(0,0,0),.1,0],[new T.Vector3(0,1,0),.1,0]],12,new T.Color(0x786550));
    kit.finish();
    const mesh=scene.getObjectByName("woodland-branches");
    mesh.geometry.dispose();
    const w=512,h=512;
    const geo=mesh.geometry=new T.PlaneGeometry(.6,.6,160,1);
    const coords=geo.getAttribute("position"),axis=[],color=[];
    geo.translate(0,.3,0);
    for(let i=0;i<coords.count;i++){
      const t=coords.getX(i)*10+Math.PI;
      axis.push(.10*Math.cos(t),coords.getY(i)+2.1,.10*Math.sin(t));
      color.push(.19,.16,.12);
    }
    geo.setAttribute("color",new T.Float32BufferAttribute(color,3));
    geo.setAttribute("bend",new T.Float32BufferAttribute(new Float32Array(coords.count),1));
    geo.setAttribute("woodAxis",new T.Float32BufferAttribute(axis,3));
    const sun=new T.DirectionalLight(0xffffff,1.7);
    sun.position.set(1,1,2);scene.add(sun,new T.AmbientLight(0xffffff,.9));
    const r=new T.WebGLRenderer(),target=new T.WebGLRenderTarget(w,h);
    const eye=new T.OrthographicCamera(-.3,.3,.3,-.3,.01,10);
    eye.position.set(0,.3,2);
    function read(wet){
      rain.y=wet;
      const pixels=new Uint8Array(4*w*h);
      r.setRenderTarget(target);
      r.render(scene,eye);
      r.readRenderTargetPixels(target,0,0,w,h,pixels);
      return Float32Array.from({length:w*h},(_,i)=>pixels[4*i]*.21+pixels[4*i+1]*.72+pixels[4*i+2]*.07);
    }
    const dry=read(0),wet=read(1);
    let seam=0,across=0,along=0,top=0,heel=0,damp=0;
    for(let j=1;j<h;j++){
      const row=w*j;
      seam+=Math.abs(dry[row+w/2]-dry[row+w/2-1])/(h-1);
      for(let i=1;i<w;i++){
        const k=i+row,p=dry[k];
        across+=Math.abs(p-dry[k-1])/((w-1)*(h-1));
        along+=Math.abs(p-dry[k-w])/((w-1)*(h-1));
        if(j<65)heel+=p/((w-1)*64);
        if(j>=h-64){top+=p/((w-1)*64);damp+=wet[k]/((w-1)*64)}
      }
    }
    const gl=r.getContext().getError(),calls=r.info.render.calls;
    for(const m of materials)m.dispose();
    geo.dispose();target.dispose();r.dispose();
    return {gl,calls,seam,across,along,top,heel,damp};
  });
  console.log(engine,report);
  assert.deepEqual(errors,[]);
  assert.equal(report.gl,0);
  assert.equal(report.calls,1);
  assert(report.top>10 && report.heel<.94*report.top && report.damp<.9*report.top);
  assert(report.across>1 && report.along>1 && report.seam<2.5*report.across);
}finally{await browser.close()}
