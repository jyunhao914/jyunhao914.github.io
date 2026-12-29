// node tools/verify-nearby-artworks.mjs  (Node 22.15+)
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {nearbyArtworks}=await import("../art-detail.js");
hooks.deregister();

// Dimensions and centres from the two adjacent scans on calligraphy wall 3.
// Use a fixed copy of the placement so a future hanging cannot break the test.
const entries=[];
function work(x,width,original=true){
  const face=new T.Mesh(new T.PlaneGeometry(width,2.1));
  face.position.x=x;
  face.updateMatrixWorld();
  const entry={face,a:original?{loadOriginal(){}}:{}};
  entries.push(entry);
  return entry;
}
const left=work(1.2408,1.099),right=work(3.60848,1.75),preview=work(4.99,.65,false);
const faces=entries.map(e=>e.face);
for(const [aspect,fov] of [[16/9,64],[390/844,78]]){
  const camera=new T.PerspectiveCamera(fov,aspect,.06,80);
  const focus=nearbyArtworks(ray=>{
    const hit=ray.intersectObjects(faces,false)[0];
    return hit && entries.find(e=>e.face===hit.object);
  });
  let time=0,active;
  function observe(x,expected,z=1.6,yaw=0){
    camera.position.set(x,0,z);
    camera.rotation.y=yaw;
    camera.updateMatrixWorld();
    active=focus.sample(camera,active,time);
    assert.equal(active===expected,true,`aspect ${aspect}, x ${x}, z ${z}, t ${time}`);
    time+=175;
  }
  observe(left.face.position.x,left);
  // On desktop, either side of this 4 cm step sees a different scan first.
  // On a portrait phone, both rays can miss while a sliver remains visible.
  for(let i=0;i<6;i++)observe(i%2?2.38:2.42,left);
  assert(!focus.pending);
  observe(2.85,left);
  assert(focus.pending);
  observe(1.65,left);
  assert(!focus.pending);
  observe(3.6,left);
  observe(3.6,left);
  observe(3.6,right);
  assert(!focus.pending);
  // The preview-only work has no high-resolution asset to promote.
  for(let i=0;i<5;i++)observe(preview.face.position.x,right);
  assert(!focus.pending);
  observe(3.6,right,2.7);
  assert(focus.pending);
  observe(3.6,right,1.6);
  assert(!focus.pending);
  // Turning in place must permit release and reacquisition, even without
  // any additional steps once the 500 ms miss timer has started.
  for(let i=0;i<3;i++)observe(3.6,right,1.6,Math.PI);
  observe(3.6,undefined,1.6,Math.PI);
  observe(3.6,right);
  observe(1.3,right);
  assert(focus.pending);
  focus.reset();
  assert(!focus.pending);
  observe(1.3,right);
  observe(1.3,right);
  observe(1.3,left);
}
console.log("PASS desktop and portrait artwork selection, stable handoff, release and rotation");
