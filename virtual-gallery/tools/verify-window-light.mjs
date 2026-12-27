// node tools/verify-window-light.mjs http://127.0.0.1:19008/virtual-gallery/ [chromium|webkit]
import {chromium,devices,webkit} from "playwright";
import assert from "node:assert/strict";

const [base,engine="chromium"]=process.argv.slice(2),mobile=engine==="webkit";
const browser=mobile?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const page=await browser.newPage(mobile?devices["iPhone 13"]:{viewport:{width:1230,height:805}});
  const errors=[];
  let moduleURL;
  page.on("response",res=>{
    if(res.ok() && new URL(res.url()).pathname.endsWith("/gallery-glass.js"))moduleURL=res.url();
  });
  page.on("pageerror",e=>errors.push(e.message));
  page.on("console",msg=>{
    if(/shader error|webgl: invalid|GL_INVALID|framebuffer incomplete|uniforms do not match|feedback loop/i.test(msg.text()))
      errors.push(msg.text().slice(0,320));
  });
  await page.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"夏季"}));
    localStorage.setItem("virtual-gallery.visitor-controls",JSON.stringify({welcomed:true,controlsDelay:0,landmarks:false}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const after=T.Scene.prototype.onAfterRender;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      after.apply(this,arguments);
      if(r.getRenderTarget() || r.domElement.parentElement?.id!=="stage" || !c.isPerspectiveCamera)return;
      const pane=s.getObjectByName("calligraphy-window-glass");
      if(pane){
        window.stageView={T,r,s,pane};
        T.Scene.prototype.onAfterRender=after;
      }
    };
  },base);
  await page.goto(base+"?modules=source#calligraphy",{waitUntil:"domcontentloaded"});
  await page.waitForFunction(()=>window.stageView && !document.querySelector(".garden-opening"));
  assert(moduleURL,"the gallery must load its window module");
  const qa=await page.evaluate(async ({moduleURL,mobile})=>{
    // Use the exact import URL so galleryMirror sees the live material's WeakMap entry.
    const {roomGlass,galleryMirror}=await import(moduleURL);
    const {T,r,s,pane}=window.stageView;
    const box=new T.Box3().setFromObject(pane),size=box.getSize(new T.Vector3());
    const centre=box.getCenter(new T.Vector3()),plane=centre.x;
    const camera=new T.PerspectiveCamera(64,1,.05,100);
    const prior=r.getRenderTarget();
    const output=new T.WebGLRenderTarget(512,512,{colorSpace:T.SRGBColorSpace});
    const after=T.Scene.prototype.onAfterRender;
    const passes=[];
    // The visitor may start facing away from the pane. Read the uniform
    // bindings without depending on its shader having been drawn yet.
    function bindings(material){
      const shader={uniforms:{},vertexShader:"",fragmentShader:""};
      material.onBeforeCompile(shader,r);
      return shader.uniforms;
    }
    const live=bindings(pane.material);
    const saved={eye:live.westEye.value.clone(),box:live.westBox.value.clone(),
      view:live.westView.value,strength:live.westStrength.value,visible:pane.visible};
    const scene=new T.Scene();
    scene.background=new T.Color(0);
    const glass=new T.MeshStandardMaterial({transparent:true,metalness:1,roughness:.095,depthWrite:false});
    const room=live.westRoom.value;
    roomGlass(glass,room.x,room.z,room.y);
    const testPane=new T.InstancedMesh(new T.PlaneGeometry(size.z,size.y),glass,1);
    testPane.name=pane.name;
    testPane.setMatrixAt(0,new T.Matrix4().makeRotationY(Math.PI/2).setPosition(centre));
    // The marker is behind the viewer. Only its reflection can reach the test camera.
    const marker=new T.Mesh(new T.PlaneGeometry(.36,.36),new T.MeshBasicMaterial({
      color:0xff00ff,side:T.DoubleSide,toneMapped:false
    }));
    marker.rotation.y=Math.PI/2;
    marker.position.set(plane+3.8,centre.y+.12,centre.z+.41);
    scene.add(testPane,marker);
    const read=(target,x,y)=>{
      const bytes=new Uint8Array(4);
      r.readRenderTargetPixels(target,Math.floor(x),Math.floor(y),1,1,bytes);
      return [...bytes];
    };
    // The rectangular marker has an axis-aligned footprint in the mirror.
    // Use pixel centres to distinguish a genuine match from a near hit.
    function centroidError(target,x,y){
      const {width,height}=target;
      const image=new Uint8Array(4*width*height);
      r.readRenderTargetPixels(target,0,0,width,height,image);
      let n=0,u=0,v=0;
      for(let i=0;i<image.length;i+=4){
        if(image[i]<200 || image[i+1]>45 || image[i+2]<200)continue;
        n++;u+=i/4%width+.5;v+=Math.floor(i/4/width)+.5;
      }
      return n?Math.hypot(u/n-x,v/n-y):1e6;
    }
    const probe=[];
    let real,test,spread,behind,oblique,outside,grazing;
    T.Scene.prototype.onAfterRender=function(renderer,scene,cam){
      after.apply(this,arguments);
      if(renderer===r && cam.name==="west-glass-camera")
        passes.push({scene,target:r.getRenderTarget(),hidden:!scene.getObjectByName(pane.name).visible});
    };
    try{
      r.setRenderTarget(output);
      camera.position.set(plane+3,centre.y,centre.z);
      camera.lookAt(centre);
      real=galleryMirror(r,s,mobile);
      if(!real?.render(camera,true,0) || passes.length!==1 || passes[0].scene!==s ||
         live.westView.value!==passes[0].target.texture || live.westStrength.value!==1)
        throw Error("The calligraphy pane did not receive the gallery reflection");
      const target=passes[0].target;
      const row=new Uint8Array(4*target.width);
      r.readRenderTargetPixels(target,0,Math.floor(target.height*.5),target.width,1,row);
      const luma=[];
      for(let i=0;i<row.length;i+=4)luma.push((row[i]+2*row[i+1]+row[i+2])/4);
      spread=Math.max(...luma)-Math.min(...luma);
      test=galleryMirror(r,scene,mobile);
      const u=bindings(glass);
      for(const [gap,y,z] of [[2,-.29,-1.1],[2.8,.26,1.1]]){
        camera.position.set(plane+gap,centre.y+y,centre.z+z);
        camera.lookAt(centre);
        if(!test.render(camera,false,1000*gap) || test.render(camera,false,1000*gap+1))
          throw Error("Expected exactly one update for a new viewpoint");
        const pass=passes.at(-1);
        if(pass.scene!==scene || u.westView.value!==pass.target.texture ||
           !testPane.visible || r.getRenderTarget()!==output)throw Error("Mirror state was not restored");
        // Independently intersect the eye-to-virtual-marker ray with the glass.
        const virtual=marker.position.clone();
        virtual.x=2*plane-virtual.x;
        const hit=camera.position.clone().lerp(virtual,gap/(gap+marker.position.x-plane));
        const {width,height}=pass.target;
        const x=(hit.z-box.min.z)*width/size.z,v=(hit.y-box.min.y)*height/size.y;
        const errorPx=centroidError(pass.target,x,v);
        const centrePixel=read(pass.target,x,v);
        const sidePixel=read(pass.target,x+.28*width/size.z,v);
        // Also sample the final glass material. Mirrored UVs can be wrong
        // even when the camera rendered a correct off-axis texture.
        r.render(scene,camera);
        const screen=point=>{
          const q=point.project(camera);
          return read(output,(1+q.x)*output.width/2,(1+q.y)*output.height/2);
        };
        probe.push({x,v,errorPx,centrePixel,sidePixel,onGlass:screen(hit.clone()),beside:screen(hit.clone().setZ(hit.z+.28))});
      }
      // A long pane can intersect every frustum half-space separately
      // despite being entirely behind a camera pointed 19° off the normal.
      camera.lookAt(plane+6,centre.y,centre.z);
      oblique=!test.render(camera,true,4000) && u.westStrength.value===0;
      camera.lookAt(plane+6,camera.position.y,camera.position.z);
      behind=!test.render(camera,true,4100) && u.westStrength.value===0;
      // Conversely the centre ray can face slightly east while the left
      // field of view still catches the west wall. Keep that reflection.
      camera.lookAt(camera.position.x+.5,centre.y,centre.z-6);
      grazing=test.render(camera,true,4200) && u.westStrength.value===1;
      camera.position.set(plane-.51,centre.y,centre.z);camera.lookAt(centre);
      outside=!test.render(camera,true,5000) && u.westStrength.value===0;
    }finally{
      T.Scene.prototype.onAfterRender=after;
      r.setRenderTarget(prior);
      test?.dispose();real?.dispose();
      live.westEye.value.copy(saved.eye);live.westBox.value.copy(saved.box);
      live.westView.value=saved.view;live.westStrength.value=saved.strength;
      pane.visible=saved.visible;
      output.dispose();marker.geometry.dispose();marker.material.dispose();
      testPane.dispose();testPane.geometry.dispose();glass.dispose();
    }
    return {spread,probe,oblique,behind,grazing,outside,count:passes.length,hidden:passes.every(p=>p.hidden),gl:r.getContext().getError()};
  },{moduleURL,mobile});
  console.log(JSON.stringify(qa));
  assert.equal(qa.gl,0);
  assert(qa.oblique && qa.behind,"skip both oblique and directly rear-facing views");
  assert(qa.grazing,"retain a window visible at the edge of a grazing view");
  assert(qa.hidden && qa.outside,"skip the pane itself and viewpoints outside the window");
  assert.equal(qa.count,4);
  assert(qa.spread>8,"the real gallery image must have contrast");
  assert(Math.abs(qa.probe[0].x-qa.probe[1].x)>10 && Math.abs(qa.probe[0].v-qa.probe[1].v)>5);
  for(const {errorPx,centrePixel,sidePixel,onGlass,beside} of qa.probe){
    const magenta=([r,g,b])=>r>200 && b>200 && g<45;
    const reflected=([r,g,b])=>Math.min(r,b)>g+18;
    assert(errorPx<1,"reflection centred within one pixel of the geometric intersection");
    assert(magenta(centrePixel) && !magenta(sidePixel),"marker in mirror texture");
    assert(reflected(onGlass) && !reflected(beside),"marker on projected glass");
  }
  assert.deepEqual(errors,[]);
  console.log("PASS",engine,"calligraphy window reflection, parallax and culling");
}finally{await browser.close();}
