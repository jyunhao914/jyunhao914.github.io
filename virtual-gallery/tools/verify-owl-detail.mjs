// node tools/verify-owl-detail.mjs http://localhost:19038/virtual-gallery/ [webkit]
// Render the production bird against a controlled sky. Rotate the camera
// with the perch so only the reflection should change, not the head pose.
import {chromium,webkit,devices} from "playwright";
import assert from "node:assert/strict";
const [base,engine="chromium"]=process.argv.slice(2);
const phone=engine==="webkit";
const browser=phone ? await webkit.launch() : await chromium.launch({channel:"chrome"});
try{
  const p=await browser.newPage(phone?devices["iPhone 13"]:{});
  const errors=[];
  p.on("pageerror",e=>errors.push(e.message));
  p.on("console",m=>{if(/shader error|gl_invalid|webgl: invalid/i.test(m.text()))errors.push(m.text().slice(0,500));});
  const url=new URL("owl-detail",base).href;
  await p.route(url,r=>r.fulfill({contentType:"text/html",body:"<body></body>"}));
  await p.goto(url);
  const data=await p.evaluate(async()=>{
    const [T,{makeOwl},{animalFinish}]=await Promise.all([
      import("./vendor/three.module.js"),import("./garden-owl.js?v=fauna163"),import("./fauna-finish.js")
    ]);
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(11,1.6,.01,12);
    const renderer=new T.WebGLRenderer({antialias:true});
    const w=512,h=320;
    renderer.setSize(w,h);
    const sky=new T.HemisphereLight(0xf5f7ff,0xc6b496,1.4);
    const textures=[],{root,pose}=makeOwl(T,{textures,materials:[]});
    const finish=animalFinish(T,textures,()=>{});
    finish.sculpt(root);
    const eyes=root.getObjectByName("眼睛"),jaw=root.getObjectByName("下喙");
    const bill=root.getObjectByName("上喙"),breast=root.getObjectByName("胸羽與翼覆羽");
    const start=performance.now();
    while(!jaw.userData.blenderSurface&&performance.now()-start<8000)await new Promise(r=>setTimeout(r,30));
    if(!jaw.userData.blenderSurface)throw Error("owl bake not applied");
    finish.surface(breast.material,"down",.048);
    scene.add(root,sky);
    // Each triangular feather has two base vertices. Check the midpoint
    // against the original body triangles, independently of the generator.
    const body=breast.parent.geometry,pos=body.attributes.position;
    const feathers=breast.geometry.attributes.position;
    const point=new T.Vector3(),other=new T.Vector3(),tri=new T.Triangle();
    let maxGap=0,samples=0;
    for(let i=0;i<feathers.count;i+=3*31){
      point.fromBufferAttribute(feathers,i).lerp(other.fromBufferAttribute(feathers,i+1),.5);
      let gap=Infinity;
      for(let j=0;j<body.index.count&&gap>2e-6;j+=3){
        tri.setFromAttributeAndIndices(pos,body.index.getX(j),body.index.getX(j+1),body.index.getX(j+2));
        tri.closestPointToPoint(point,other);
        gap=Math.min(gap,point.distanceTo(other));
      }
      maxGap=Math.max(maxGap,gap);samples++;
    }
    const gl=renderer.getContext(),pixels=new Uint8Array(w*h*4);
    const up=new T.Vector3(0,1,0);
    function exposure(yaw,light,range=.47){
      root.rotation.y=yaw;sky.intensity=light;
      camera.position.set(0,.264,range).applyAxisAngle(up,yaw);
      camera.lookAt(0,.264,0);
      renderer.render(scene,camera);
      gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
      const centre=eyes.localToWorld(new T.Vector3(2.66,0,.92)).project(camera);
      const cx=(centre.x+1)*w*.5,cy=(centre.y+1)*h*.5;
      let shine=0,total=0,peak=0;
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        if((x-cx)**2+(y-cy)**2>29*29)continue;
        const k=4*(x+w*y),l=Math.min(pixels[k],pixels[k+1],pixels[k+2]);
        const intensity=Math.max(0,l-80);
        total+=intensity;shine+=intensity*(x-cx);peak=Math.max(peak,l);
      }
      return {centre:shine/Math.max(total,1),total,peak};
    }
    pose(.1,0,0,0,true);
    const left=exposure(-.28,1.4),right=exposure(.27,1.4),night=exposure(-.28,.05);
    exposure(0,1,6);
    const distant=breast.geometry.drawRange.count;
    exposure(0,1);
    const restored=breast.geometry.drawRange.count>0;
    // Measure the gape at the opposed edges, inside the overhanging
    // hook. Its very tip points down past the closed lower mandible.
    function edge(mesh,x,y,z){
      const pos=mesh.geometry.attributes.position,goal=new T.Vector3(x,y,z);
      const nearest=new T.Vector3(),candidate=new T.Vector3();
      let best=Infinity;
      for(let i=0;i<pos.count;i++){
        candidate.fromBufferAttribute(pos,i);
        const distance=candidate.distanceToSquared(goal);
        if(distance<best){nearest.copy(candidate);best=distance;}
      }
      return nearest;
    }
    const lip=edge(bill,0,.59,7.99),mandible=edge(jaw,0,-.12,1.19);
    // A held pose must not reset sharply when the scan cycle wraps.
    // Check the complete moving silhouette over two watches at 60 Hz.
    const head=eyes.parent,rotation=new T.Quaternion();
    let speed=0,low=Infinity,high=-Infinity,excursion=0;
    for(let n=0;n<=26*60;n++){
      pose(n/60,0,0,0,false);
      if(n)speed=Math.max(speed,rotation.angleTo(head.quaternion)*60);
      rotation.copy(head.quaternion);
      low=Math.min(low,head.rotation.y);high=Math.max(high,head.rotation.y);
      excursion=Math.max(excursion,Math.abs(head.position.x));
    }
    const gapAt=(vocal,still=false)=>{
      pose(.1,0,0,.18,still,0,vocal);
      root.updateMatrixWorld();
      const upper=bill.localToWorld(lip.clone());
      const lower=jaw.localToWorld(mandible.clone());
      // Remove the shared, nonuniform breathing scale before comparing
      // rest poses at different times. Rig coordinates are centimetres.
      return bill.parent.worldToLocal(upper).distanceTo(jaw.parent.worldToLocal(lower))*.01;
    };
    const separation=[gapAt(0),gapAt(.5),gapAt(1),gapAt(0),gapAt(1,true)];
    return {samples,maxGap,left,right,night,distant,restored,separation,speed,low,high,excursion,gl:gl.getError()};
  });
  console.log(engine,data);
  assert.deepEqual(errors,[]);
  assert.equal(data.gl,0);
  assert(data.samples>150&&data.maxGap<.00001,"secure each patch of close-up plumage");
  assert(data.left.total>500&&data.right.total>500&&data.night.total<data.left.total*.2);
  assert(Math.abs(data.left.centre-data.right.centre)>7,"the clearing must travel across the cornea");
  assert.equal(data.distant,0);
  assert(data.restored);
  assert(data.low<-.7&&data.high>.6&&data.excursion>.7,"scan both ways and lean to inspect");
  assert(data.speed<8,"no discontinuity when resuming a scan");
  const [silent,soft,loud,released,still]=data.separation;
  assert(soft>silent&&loud>soft&&loud>silent+.002);
  assert(Math.abs(released-silent)<1e-7&&Math.abs(still-silent)<1e-7);
}finally{await browser.close();}
