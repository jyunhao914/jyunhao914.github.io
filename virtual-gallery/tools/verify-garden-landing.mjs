// Run with Node 22.15+ from virtual-gallery. Test the actual perspective
// projection, terrain and water boundaries without a browser or downloads.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {onPavement}=await import("../south-gate.js");
const {landingAt}=await import("../garden-landing.js");
const {openPark,lakeRadius}=await import("../garden-districts.js?v=estate174");
const {ground,inStream,stream,lawnGeometry}=await import("../perimeter-garden.js?v=estate174");
const {gardenPlaces,walkingViews,isGardenView}=await import("../garden-stops.js");
hooks.deregister();

// The museum grounds end at the old orchard windbreak. No hot spot,
// menu item or bird's-eye landing should lead into the former extension.
assert(openPark(80,-27) && !openPark(82,-27));
assert(!isGardenView("estate") && !walkingViews.has("manor"));
assert(!gardenPlaces.some(([id])=>["estate","manor","putting","spa","pool"].includes(id)));

const front=5.9,center={x:0,y:0};
const shell=[{x:0,z:-8,width:12,depth:15,height:5},
  {x:-1,z:-43,width:21,depth:12,height:8}];
const barriers=[...shell,{x:-7.27,z:8.62,width:3.66,depth:10.67},{x:11.05,z:8.85,width:.52,depth:.52}];
const grounds={shell,heightAt:(x,wz)=>Math.max(0,ground(x,wz-front)),canWalk(x,wz,r){
  const z=wz-front;
  return (z>=26?onPavement(x,z,r):openPark(x,z)) && !inStream(x,z,r) && lakeRadius(x,z)>1.07+r*.16 &&
    !barriers.some(b=>Math.abs(x-b.x)<b.width/2+r && Math.abs(z-b.z)<b.depth/2+r);
}};
const camera=new T.PerspectiveCamera(56,1,.06,3240);
function tap(x,z,y=0){
  camera.position.set(x+.2,32,z+front+5);
  camera.lookAt(x,y,z+front);
  return landingAt(T,camera,center,grounds,front);
}
function safe(hit){
  assert(hit && grounds.canWalk(hit.eye[0],hit.eye[2]+front,.16));
  assert.equal(hit.eye[1],1.6);
  assert(hit.target.every(Number.isFinite));
}
for(const aspect of [.48,1.8]){
  camera.aspect=aspect;
  camera.updateProjectionMatrix();
  camera.position.set(1,15,front+29);
  camera.lookAt(0,1,front+4);
  camera.updateMatrixWorld();
  const ndc=new T.Vector3(2,0,front+10).project(camera);
  const hit=landingAt(T,camera,ndc,grounds,front);
  safe(hit);
  assert(Math.hypot(hit.eye[0]-2,hit.eye[2]-10)<.01,"wrong coordinate frame");
  assert.equal(hit.destination,undefined);
}
for(const [x,z,id] of [[0,1,"lobby"],[0,-43,"lobby"],[-39,-7,"sports"],[-36,-36,"glasshouse"]]){
  const hit=tap(x,z,4);
  safe(hit);
  assert.equal(hit.destination,id);
}
for(const [x,z] of [[-7.27,8.62],[11.05,8.85],[40,-2],[14,-27],[23,stream(23)[0]]]){
  const hit=tap(x,z,grounds.heightAt(x,z+front));
  safe(hit);
  assert(Math.hypot(x-hit.eye[0],z-hit.eye[2])<6.5,"landing should stay nearby");
}
// Check the rendered terrain itself at each cross section. The eastern
// garden used to be levelled after cutting the channel, hiding the water.
const terrain=lawnGeometry(T),soil=new T.Mesh(terrain,new T.MeshBasicMaterial({side:T.DoubleSide}));
const down=new T.Raycaster(),waterLine=-.278;
down.ray.direction.set(0,-1,0);
for(let x=10;x<=26;x+=.25){
  const [axis,r]=stream(x);
  down.ray.origin.set(x,1,axis);
  const y=down.intersectObject(soil,false)[0]?.point.y;
  assert(y<waterLine-.18,`stream bed too high at ${x} m`);
  for(const side of [-1,1])assert(ground(x,axis+side*(r+.75))>waterLine,"submerged bank");
  if(Math.abs(x-18)>1.21)assert(inStream(x,axis,.16),"unprotected water");
}
terrain.dispose();soil.material.dispose();
assert(Math.abs(tap(18,-27).eye[0]-18)<.01,"footbridge remains accessible");
const gate=tap(-2.37,30.5,4.5);
safe(gate);
assert.equal(gate.id,"gate");
for(const x of [-50,2,72]){
  const street=tap(x,45);
  safe(street);
  assert(street.eye[2]>34 && street.eye[2]<39 && Math.abs(street.eye[0]-x)<.01);
  assert(street.target[2]>39 && !onPavement(x,40));
}
assert.equal(tap(100,20),null);
assert.equal(tap(118,-23),null);
camera.position.set(0,14,front+20);
camera.lookAt(0,22,front);
assert.equal(landingAt(T,camera,center,grounds,front),null);
camera.lookAt(0,0,front+10);
assert.equal(landingAt(T,camera,center,{...grounds,canWalk:()=>false},front),null);
console.log("PASS aerial landings on paths, bridge, pond banks, trees, buildings, gate and roadside, including sky and park limits");
