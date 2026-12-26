// node tools/verify-contact.mjs http://localhost:19008/virtual-gallery/ [chromium|webkit]
// Isolate contact shading from baked light, textures, shadows and weather.
// Use the real default framebuffer and multisampling, as on the visitor site.
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2);
const mobile=engine==="webkit";
const browser=mobile ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try {
  const page=await browser.newPage(mobile ? devices["iPhone 13"] : {});
  const errors=[];
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",m=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match/i.test(m.text()))
      errors.push(m.text().slice(0,450));
  });
  const url=new URL("contact-test.html",base).href;
  await page.route(url,route=>route.fulfill({contentType:"text/html",body:'<!doctype html><body></body>'}));
  await page.goto(url);
  for(const logarithmic of [false,true]){
    const result=await page.evaluate(async ({logarithmic,compact})=>{
      const T=await import("./vendor/three.module.js");
      const {contactLight}=await import("./contact-light.js");
      const renderer=new T.WebGLRenderer({antialias:true,stencil:true,logarithmicDepthBuffer:logarithmic});
      const canvas=renderer.domElement,gl=renderer.getContext();
      document.body.append(canvas);
      const pass=contactLight(T,renderer,compact,logarithmic);
      function check(ok,message){if(!ok)throw Error(message);}
      check(pass,"No contact pass. Depth/stencil bits: "+gl.getParameter(gl.DEPTH_BITS)+"/"+gl.getParameter(gl.STENCIL_BITS));
      function checkGL(label){
        const error=gl.getError();
        check(error===gl.NO_ERROR,label+" GL error 0x"+error.toString(16));
      }
      const scene=new T.Scene(),camera=new T.PerspectiveCamera(49,1,.04,460);
      camera.position.set(0,1.6,3.6);
      camera.lookAt(0,.45,0);
      const material=new T.MeshBasicMaterial({color:0xcccccc});
      const cube=new T.BoxGeometry();
      function box(x,y,z,w,h,d){
        const mesh=new T.Mesh(cube,material);
        mesh.position.set(x,y,z);
        mesh.scale.set(w,h,d);
        scene.add(mesh);
      }
      box(0,-.1,0,10,.2,10);
      box(0,2,-1.1,10,4,.2);
      box(0,.52,0,.7,1.04,.7);
      const samples=[];
      function test(width,height,autoClear){
        renderer.setSize(width,height);
        renderer.autoClear=autoClear;
        renderer.info.autoReset=autoClear;
        camera.aspect=width/height;camera.updateProjectionMatrix();
        function pixels(){
          const data=new Uint8Array(width*height*4);
          gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,data);
          checkGL("readPixels");
          return data;
        }
        function draw(mode){
          const info=renderer.info;
          const count=info.render.calls;
          pass.draw(camera,!logarithmic,mode);
          checkGL(mode);
          check(renderer.autoClear===autoClear && info.autoReset===autoClear,"changed autoClear or info.autoReset");
          check(!renderer.getRenderTarget() && !gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING) &&
            !gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),"leaked render target");
          check(gl.getParameter(gl.VIEWPORT).join()===`0,0,${width},${height}`,"changed viewport");
          if(mode==="流暢")check(info.render.calls===count,"bypass rendered an extra pass");
          else check(info.render.calls>=count,"reset the main scene's draw statistics");
          return pixels();
        }
        renderer.clear();renderer.render(scene,camera);
        const clean=pixels(),bypass=draw("流暢");
        check(bypass.every((v,i)=>v===clean[i]),"流暢 modified colour buffer");
        const shaded=draw("極致");
        // Project probes onto the physical floor at the pedestal, at the
        // wall junction and in open space. readPixels starts bottom left.
        function darkness(x,z){
          const p=new T.Vector3(x,0,z).project(camera);
          const col=Math.floor((p.x+1)*width/2),row=Math.floor((p.y+1)*height/2);
          let total=0;
          for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
            const k=4*((row+j)*width+col+i);
            check(clean[k]>190 && clean[k]<220,"probe not on unlit floor");
            total+=clean[k]-shaded[k];
          }
          return Math.round(total/25*10)/10;
        }
        const foot=darkness(0,.385),corner=darkness(.81,-.965),open=darkness(.82,.9);
        samples.push({width,height,foot,corner,open});
        check(foot>open+4 && corner>open+4 && open<=2,"no localized contact "+JSON.stringify(samples.at(-1)));
        check(shaded.every((v,i)=>i%4===3 ? v===clean[i] : v<=clean[i]+1),"changed alpha or brightened pixels");
        renderer.clear();renderer.render(scene,camera);
        check(draw("流暢").every((v,i)=>v===clean[i]),"contact leaked into next frame");
      }
      test(480,320,true);
      test(313,443,false);
      const offscreen=new T.WebGLRenderTarget(32,32);
      renderer.setRenderTarget(offscreen);
      renderer.render(scene,camera);
      const calls=renderer.info.render.calls;
      pass.draw(camera);
      check(renderer.getRenderTarget()===offscreen && renderer.info.render.calls===calls,"offscreen pass was modified");
      renderer.setRenderTarget(null);offscreen.dispose();checkGL("offscreen");
      const ext=gl.getExtension("WEBGL_lose_context");
      if(ext){
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error("context restore timed out")),8000);
          canvas.addEventListener("webglcontextlost",e=>{
            e.preventDefault();
            // Release only the test scene's own GPU resources before
            // Three.js replaces the renderer internals. The contact pass
            // must release its own resources and remain usable afterwards.
            cube.dispose();material.dispose();
            pass.draw(camera);
            setTimeout(()=>ext.restoreContext(),100);
          },{once:true});
          canvas.addEventListener("webglcontextrestored",()=>{clearTimeout(timeout);resolve();},{once:true});
          ext.loseContext();
        });
        test(313,443,true);
        for(const key of ["foot","corner","open"])
          check(Math.abs(samples[2][key]-samples[1][key])<2,"contact changed after context restore");
      }
      pass.dispose();checkGL("pass.dispose");
      cube.dispose();material.dispose();checkGL("dispose");
      renderer.dispose();canvas.remove();
      return {logarithmic,samples,contextRestored:!!ext};
    },{logarithmic,compact:mobile});
    console.log(engine,result);
  }
  assert.deepEqual(errors,[]);
  console.log(engine,"PASS contact shading, bypass, resizing, depth modes and renderer state");
}finally{await browser.close();}
