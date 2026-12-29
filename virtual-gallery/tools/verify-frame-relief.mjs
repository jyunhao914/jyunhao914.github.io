// Run on the served gallery. Render the real mount shaders with a movable lamp.
// The red card in the opening is an independent, depth-tested coverage witness.
import {chromium,webkit} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium",shots]=process.argv.slice(2);
const browser=engine==="webkit"?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage({viewport:{width:760,height:480}});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(m.type()==="error")errors.push(m.text().slice(0,600));});
  const url=new URL("frame-test",base).href;
  await p.route(url,r=>r.fulfill({contentType:"text/html",body:"<!doctype html><title>Frame test</title>"}));
  await p.goto(url);
  await p.evaluate(async()=>{
    const T=await import("./vendor/three.module.js");
    const {mountRenderer,disposeMount}=await import("./mount-render.js");
    const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,logarithmicDepthBuffer:true});
    renderer.setSize(760,480);
    document.body.replaceChildren(renderer.domElement); document.body.style.margin="0";
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(37,760/480,.01,8);
    const lamp=new T.DirectionalLight(0xffe9d2,2.4);
    scene.add(lamp,new T.HemisphereLight(0xfff6ec,0xded3bd,1.48));
    const card=new T.Mesh(new T.PlaneGeometry(.52,.74),new T.MeshBasicMaterial({color:0xaf473c}));
    card.renderOrder=-1;
    scene.background=new T.Color(0x969383);
    scene.add(card);
    const factory=mountRenderer(renderer);
    let mount,work;
    window.place=(profile,frame,props)=>{
      if(mount)disposeMount(mount);
      work={width:.52,height:.74,mount:"畫框",frame,profile,y:1.6,depth:.047,frameWidth:.043,
        matRight:.049,matTop:.071,matLeft:.06,matBottom:.092,matMaterial:"棉紙",linerWidth:.007,
        linerColor:"#8e7e6e",surfaceSheen:.62,...props};
      mount=factory.build(work);
      scene.add(mount);
      const s=mount.userData.spec;
      card.position.z=s.faceZ;
      const rail=mount.getObjectByName("frame-rail"),geo=rail.geometry;
      const box=new T.Box3().setFromObject(rail).getSize(new T.Vector3());
      const normal=geo.attributes.normal;
      let smooth=0;
      for(let i=0;i<normal.count;i+=3){
        if(Math.abs(normal.getZ(i)-normal.getZ(i+1))>.0001 || Math.abs(normal.getZ(i)-normal.getZ(i+2))>.0001)smooth++;
      }
      return {smooth,clear:mount.userData.clearedFaces,width:box.x-s.width,height:box.y-s.height,
         depth:box.z-s.depth*(profile==="內凹框"?.965:1),triangles:normal.count/3};
    };
    window.linenSample=()=>{
      // Orthographic eye on the wide right margin, clear of both the
      // opening and the rail shadow. Resolve individual threads while
      // measuring coarse variations separately in 6 mm squares.
      lamp.position.set(-1.2,1.8,1.6);
      factory.align(mount,work,4,lamp.position);
      const eye=new T.OrthographicCamera(-.152,.152,.096,-.096,.01,2);
      eye.position.set(.52,0,.6);
      renderer.render(scene,eye);
      const gl=renderer.getContext(),pixels=new Uint8Array(720*450*4);
      gl.readPixels(20,15,720,450,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      let sum=0,squares=0,difference=0;
      for(let y=0;y<450;y+=15)for(let x=0;x<720;x+=15){
        let value=0;
        for(let j=0;j<15;j++)for(let i=0;i<15;i++){
          const idx=4*((y+j)*720+x+i)+1;
          value+=pixels[idx];
          if(i)difference+=Math.abs(pixels[idx]-pixels[idx-4]);
        }
        value/=225;
        sum+=value;squares+=value*value;
      }
      return {error:gl.getError(),blocks:Math.sqrt(squares/1440-(sum/1440)**2),
        fibres:difference/(1440*15*14)};
    };
    window.expose=(x,y)=>{
      lamp.position.set(x,y,1.6);
      factory.align(mount,work,4,lamp.position);
      const at=new T.Vector3(.302,.42,-.02);
      camera.position.copy(at).add(new T.Vector3(-.105,-.05,.222));
      camera.lookAt(at);
      renderer.render(scene,camera);
      const gl=renderer.getContext();
      const pixels=new Uint8Array(760*480*4);
      gl.readPixels(0,0,760,480,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const red=(x,y)=>pixels[4*((479-y)*760+x)];
      let lost=0,near=0;
      for(let i=3;i<190;i++)for(let j=401;j<474;j++)if(red(i,j)!==0xaf)lost++;
      for(let i=317;i<332;i++)for(let j=115;j<335;j++)near+=red(j,i);
      return {error:gl.getError(),lost,near};
    };
  });
  for(const [profile,frame] of [["平框","木框"],["圓弧框","金屬框"],["立體盒框","木框"],["階梯框","木框"],["內凹框","金屬框"],["斜面框","木框"],["浮框","木框"]]){
    const info=await p.evaluate(([profile,frame])=>place(profile,frame),[profile,frame]);
    await p.waitForLoadState("networkidle");
    const brightness=[];
    for(const x of [1.4,-1.4]){
      const sample=await p.evaluate(x=>expose(x,1.8),x);
      assert.equal(sample.error,0);
      assert.equal(sample.lost,0,profile+" support leaked through the picture");
      brightness.push(sample.near);
      if(shots && x>0)await p.screenshot({path:shots+"-"+profile+".png"});
    }
    if(profile==="立體盒框")assert(brightness[1]>brightness[0]*1.04,"lamp should clear the right-hand recess");
    assert(info.smooth>0,profile+" has a faceted profile");
    assert.equal(info.clear,0);
    assert(Math.max(Math.abs(info.width),Math.abs(info.height),Math.abs(info.depth))<.000001);
    console.log(engine,profile,"continuous faces",info.smooth,"of",info.triangles,"coverage intact");
  }
  await p.evaluate(()=>place("立體盒框","木框",{matMaterial:"亞麻",matRight:.60}));
  await p.waitForLoadState("networkidle");
  const sample=await p.evaluate(()=>linenSample());
  console.log(engine,"linen",sample);
  assert.equal(sample.error,0);
  // In 8-bit green levels: suppress the broad repeated check without
  // replacing the weave with a uniform colour or an unready swatch.
  assert(sample.blocks<1.7,"repeated blocks in the linen scan");
  assert(sample.fibres>.15,"unresolved fibres on the linen backing");
  assert.deepEqual(errors,[]);
}finally{await browser.close();}
