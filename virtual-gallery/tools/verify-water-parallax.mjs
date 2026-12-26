// Use an analytical target at several heights, but the production off-axis
// mirror, shader and hardware depth buffer. The coordinate read back through
// the water must match the intersection of the reflected ray with the target.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(mobile?devices["iPhone 13"]:{});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,500));});
  const url=new URL("shore-depth-test",base).href;
  await p.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html><body></body>"}));
  await p.goto(url);
  const result=await p.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {waterMirror}=await import("./museum-water.js");
    const {waterView,waterOptics}=await import("./water-response.js");
    const r=new T.WebGLRenderer();
    const s=new T.Scene(),probe=new T.Scene();
    const u={...waterView(T),ray:{value:new T.Vector3()},point:{value:new T.Vector3()}};
    const pool=new T.Mesh(new T.PlaneGeometry(6,6),new T.ShaderMaterial({uniforms:u}));
    pool.name="garden-reflecting-pool";pool.rotation.x=-Math.PI/2;
    s.add(pool);
    const marker=new T.Mesh(new T.PlaneGeometry(60,60),new T.ShaderMaterial({
      side:T.DoubleSide,
      vertexShader:`varying vec2 locationXZ;
        void main(){
          vec4 w=modelMatrix*vec4(position,1.);
          locationXZ=w.xz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:`varying vec2 locationXZ;
        void main(){gl_FragColor=vec4(.5+.25*locationXZ,0.,1.);
          #include <colorspace_fragment>
        }`
    }));
    marker.rotation.x=Math.PI/2;s.add(marker);
    const surface=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:u,
      vertexShader:"void main(){gl_Position=vec4(position,1.);}",
      fragmentShader:waterOptics+"uniform vec3 ray,point;void main(){gl_FragColor=shoreView(point,ray);}"
    }));
    surface.frustumCulled=false;probe.add(surface);
    const mirror=waterMirror(T,r,s,s,{render(){},dispose(){}});
    const view=new T.OrthographicCamera(),target=new T.WebGLRenderTarget(1,1);
    const pixels=new Uint8Array(4);
    let calls=0,worst=0,samples=0,restored=true;
    marker.onBeforeRender=()=>calls++;
    const heights=[.02,.24,1.4,4.25];
    r.setRenderTarget(target);
    for(const [i,y] of heights.entries()){
      marker.position.y=y;
      const eye=new T.Vector3(.29,1.38,-.17);
      const visible={intersectsBox:()=>true};
      mirror.render(eye,visible,1000*i);
      // A small step should reuse this capture, without moving the bank.
      eye.x+=.13;
      mirror.render(eye,visible,1000*i+25);
      restored&&=pool.visible && r.getRenderTarget()===target;
      // Include one flat point, then two small inclinations of a ripple.
      for(const [px,pz,slope] of [[.27,-.13,0],[.51,-.37,.018],[.06,.18,-.03]]){
        u.point.value.set(px,0,pz);
        const n=new T.Vector3(slope,1,.61*slope).normalize();
        const ray=u.ray.value.subVectors(u.point.value,eye).normalize().reflect(n);
        const x=ray.x/ray.y,z=ray.z/ray.y;
        r.render(probe,view);
        r.readRenderTargetPixels(target,0,0,1,1,pixels);
        if(pixels[3]<250)throw Error("reflection faded in centre of pond");
        worst=Math.max(worst,Math.hypot(4*(pixels[0]/255-.5)-x*y-px,4*(pixels[1]/255-.5)-z*y-pz));
        samples++;
      }
    }
    const size=u.waterDepth.value.image.width;
    mirror.dispose();
    const released=u.waterImage.value===null && u.waterDepth.value===null && !u.waterWeight.value;
    const gl=r.getContext().getError();
    r.setRenderTarget(null);target.dispose();r.dispose();
    return {worst,samples,size,calls,restored,released,gl};
  });
  console.log(engine,result);
  assert.equal(result.calls,4);
  assert.equal(result.samples,12);
  assert.ok(result.size<=(mobile?256:448));
  assert.ok(result.worst<.04 && result.restored && result.released);
  assert.equal(result.gl,0);
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
