// Run with Node 22.15+ from virtual-gallery, without a server or browser.
// Build the actual room geometry and collision grid. Only skip rasterising
// the labels, wall art and contact shadows onto their material canvases.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {buildManor}=await import("../manor.js");
const {manorPlaces}=await import("../manor-plan.js");
const {outsidePath}=await import("../entrance-walk.js");
hooks.deregister();

const gradient=()=>({addColorStop(){}});
globalThis.document={createElement(tag){
  assert.equal(tag,"canvas");
  return {getContext:()=>({
    createLinearGradient:gradient,createRadialGradient:gradient,
    fillRect(){},strokeRect(){},fillText(){},beginPath(){},lineTo(){},moveTo(){},
    closePath(){},arc(){},fill(){},save(){},restore(){},scale(){},translate(){}
  })};
}};
globalThis.matchMedia=()=>({matches:false});
const root=new T.Group();
const texture=new T.Texture();
const manor=buildManor(T,root,{daylight:{uniforms:{}},materials:[],textures:[],invalidate(){},
  lawn:texture,grain:texture,stone:texture,surroundings:texture});
for(const name of ["manor-house","manor-court","manor-east-spa","putting-green"])
  assert(root.getObjectByName(name),"missing geometry for "+name);
// Match the entrance sill offset and lobby walking radius. Use a larger
// footprint at viewpoints so visitors can step away from furniture.
const front=5.9,r=.16;
function canStand(x,worldZ){
  const z=worldZ-front;
  return x>78 && x<=155.5-r && z>=-49+r && z<=10-r && manor.clear(x,z,r);
}
const point=([x,y,z])=>new T.Vector3(x,y,z+front);
const approach=point([80,1.6,6]);
let paths=0;
function verify(start,end,label){
  const route=outsidePath(start,end,front,canStand);
  assert(route?.length && route.at(-1).equals(end),label+" unreachable");
  // Sample more finely than the walking solver, including each bend.
  for(const next of route){
    const count=Math.ceil(next.distanceTo(start)/.03);
    for(let j=0;j<count;j++){
      const p=start.clone().lerp(next,j/count);
      assert(canStand(p.x,p.z),label+" blocked at x="+p.x+" z="+(p.z-front));
    }
    start=next;
  }
  paths++;
}
for(const [id,{eye,target,seat}] of manorPlaces){
  const dest=point(eye);
  assert(eye.every(Number.isFinite) && canStand(dest.x,dest.z),id+" invalid eye");
  assert(manor.clear(eye[0],eye[2],.25),id+" too close to furniture");
  assert(target.every(Number.isFinite) && point(target).distanceTo(dest)>.25,id+" invalid target");
  verify(approach,dest,"walk to "+id);
  verify(dest,approach,"return from "+id);
  if(seat)assert(manorPlaces.has(seat),id+" missing seat exit "+seat);
  for(const [to,other] of manorPlaces){
    if(id!==to)verify(dest,point(other.eye),id+" to "+to);
  }
}
for(const [x,z,w,d] of [[118,-6,5.5,16.5],[118,-22.1,5.5,6.8],[144,-4,9.5,15],[143,-22.83,5.9,3.6]])
  for(const i of [-.5,0,.5])for(const j of [-.5,0,.5])
    assert(!manor.clear(x+i*w,z+j*d,r),"walkable water at "+[x+i*w,z+j*d]);
for(const z of [-27.5,-16.5,4.5])
  for(let i=0;i<=260;i++)assert(manor.clear(105+i*.1,z,r),"blocked cross walk at "+[105+i*.1,z]);
for(const x of [106.5,113.65,122.35,129.5])
  for(let i=0;i<=320;i++)assert(manor.clear(x,4.5-i*.1,r),"blocked garden path at "+[x,4.5-i*.1]);
console.log("PASS",manorPlaces.size,"manor views,",paths,"paths incl. rose walk, seats, water and garden walks");
