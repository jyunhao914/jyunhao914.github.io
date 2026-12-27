// Usage: node tools/verify-meadow-view.mjs http://127.0.0.1:20277/virtual-gallery/ webkit
import assert from "node:assert/strict";
import {chromium,webkit,devices} from "playwright";
const [base,engine="chromium"]=process.argv.slice(2),phone=engine==="webkit";
const browser=phone?await webkit.launch():await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage({...(phone?devices["iPhone 13"]:{viewport:{width:1360,height:810}}),timezoneId:"Asia/Taipei"});
  p.setDefaultTimeout(50000);
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{
    if(/webgl: invalid|GL_INVALID|shader error|webgl.*context lost/i.test(m.text()))errors.push(m.text().slice(0,400));
  });
  await p.clock.setFixedTime(new Date("2026-12-27T05:32:00Z"));
  await p.addInitScript(async base=>{
    sessionStorage.setItem("museum.environment.v1",JSON.stringify({weather:"晴朗",season:"秋季"}));
    localStorage.setItem("museum.music.paused","1");
    const T=await import(new URL("vendor/three.module.js",base));
    const draw=T.Scene.prototype.onAfterRender;
    let world,camera,renderer;
    T.Scene.prototype.onAfterRender=function(r,s,c){
      draw.apply(this,arguments);
      const stage=r.domElement.parentElement;
      if(r.getRenderTarget()||!c.isPerspectiveCamera||stage?.id!=="lobbyStage")return;
      world=s;camera=c;renderer=r;
      const {x,y,z}=c.position;
      window.pose={x,y,z,mode:stage.dataset.tour,zone:stage.parentElement.dataset.zone};
    };
    window.inspectWalks=()=>{
      const grounds=world.getObjectByName("museum-grounds");
      const walk=grounds.children.find(o=>o.geometry?.attributes.jointWidth);
      const ray=new T.Raycaster();
      const down=new T.Vector3(0,-1,0);
      let tests=0;
      function check(x,z){
        ray.set(new T.Vector3(x,1,z).applyMatrix4(grounds.matrixWorld),down);
        const hits=ray.intersectObject(walk,false);
        if(!hits.length||Math.abs(hits[0].distance-1)>.004)throw Error("Paving gap at "+x+","+z);
        tests++;
      }
      // Shoot through the joints on both walks flanking the clearing,
      // 1 mm either side of each cut to avoid triangle edge ambiguity.
      for(const delta of [-.001,.001]){
        for(let i=7;i<=13;i++)check(18.03,-23.4+i*37.9/28+delta);
        for(let i=21;i<=26;i++)check(30.03,-44.4+i*48.8/33+delta);
      }
      return tests;
    };
    window.inspectView=(subject)=>{
      const grounds=world.getObjectByName("museum-grounds");
      const point=new T.Vector3(),bounds=[];
      // Check the actual silhouettes, including the fawn, at the opening
      // pose. The buried portion of the stone footing is not visible.
      if(subject)grounds.traverseVisible(mesh=>{
        if(mesh.name!==subject)return;
        const box=new T.Box3();
        for(let i=0;i<mesh.geometry.attributes.position.count;i++){
          mesh.getVertexPosition(i,point).applyMatrix4(mesh.matrixWorld);
          if(subject==="garden-dovecote"&&point.y<0)continue;
          box.expandByPoint(point.project(camera));
        }
        bounds.push([...box.min.toArray(),...box.max.toArray()]);
      });
      // Trunks, decorative garden objects and wildlife can opt out of
      // picking. Test opaque triangles directly in front of the lens.
      const hits=[],rays=[-.2,0,.2].map(x=>{
        const ray=new T.Raycaster();
        ray.far=2.2;
        ray.setFromCamera({x,y:0},camera);
        return ray;
      });
      grounds.traverseVisible(mesh=>{
        if(!mesh.isMesh||!mesh.material.visible||mesh.material.transparent||mesh.geometry.isInstancedBufferGeometry)return;
        const proto=mesh.isInstancedMesh?T.InstancedMesh.prototype:T.Mesh.prototype;
        for(const ray of rays)proto.raycast.call(mesh,ray,hits);
      });
      const gl=renderer.getContext();
      return {at:window.pose,bounds,blocker:hits.length?[hits[0].object.name,hits[0].distance]:null,
        glError:gl.getError(),lost:gl.isContextLost()};
    };
  },base);
  const tap=async selector=>phone?p.locator(selector).tap():p.locator(selector).click();
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
  for(const id of ["doves","deer"]){
    await p.goto(new URL("?entry=grounds&view="+id,base).href,{waitUntil:"domcontentloaded"});
    await p.locator("#lobbyMessage").waitFor({state:"hidden"});
    await p.waitForFunction(id=>window.pose?.mode==="air"&&!document.querySelector(".garden-opening")&&
      document.querySelector(".garden-focus")?.selectedOptions[0]?.dataset.view===id,id);
    if(id==="doves")assert.equal(await p.evaluate(()=>window.inspectWalks()),26);
    const points=[];
    for(let i=0;i<=8;i++){
      if(i){
        await tap("[data-garden=next]");
        await p.waitForFunction(a=>Math.hypot(pose.x-a.x,pose.z-a.z)>1,points.at(-1));
      }
      const subject=i?null:id==="doves"?"garden-dovecote":"sika-flank";
      const {at,bounds,blocker,glError,lost}=await p.evaluate(name=>window.inspectView(name),subject);
      assert.ok(!lost&&!glError,engine+" WebGL error "+glError);
      assert.equal(blocker,null,id+" view "+i+" obstruction");
      if(!i){
        assert.equal(bounds.length,id==="doves"?1:3,"Missing subject "+id);
        for(const box of bounds){
          assert.ok(box.every(v=>Math.abs(v)<1),id+" outside screen "+JSON.stringify(box));
          assert.ok(box[3]>box[0]&&box[4]>box[1],"Empty bounds");
        }
      }
      if(i<8)assert.ok(points.every(v=>dist(v,at)>1),"Repeated orbit position");
      else assert.ok(dist(points[0],at)<.01,"Incomplete orbit");
      points.push(at);
    }
    assert.equal(await p.locator(".garden-go").textContent(),"從這裡散步");
    await tap(".garden-go");
    await p.waitForFunction(()=>!pose.mode&&pose.zone==="grounds");
    const start=await p.evaluate(()=>window.pose);
    assert.ok(dist(start,points[0])<2.2,"Landed away from "+id);
    await p.keyboard.down("w");
    try{await p.waitForFunction(a=>Math.hypot(pose.x-a.x,pose.z-a.z)>.1,start,{timeout:5000});}
    finally{await p.keyboard.up("w");}
    const walk=await p.evaluate(()=>window.inspectView());
    assert.ok(!walk.lost&&!walk.glError,engine+" walk WebGL error "+walk.glError);
    assert.deepEqual(errors,[]);
    console.log("PASS",engine,id,"framing, eight clear angles and walk");
  }
}finally{await browser.close();}
