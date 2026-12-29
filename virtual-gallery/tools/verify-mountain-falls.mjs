// Run with node tools/verify-mountain-falls.mjs. No WebGL context needed.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";

const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {mountainHeight:height}=await import("../mountain-land.js");
const {mountainFalls}=await import("../mountain-falls.js");
hooks.deregister();

const root=new T.Group(),materials=[],textures=[];
const update=mountainFalls(T,root,{height,materials,textures,daylight:{uniforms:{}}});
const cascade=root.getObjectByName("mountain-cascade");
const mesh=name=>cascade.getObjectByName(name);
const triangles=cascade.children.reduce((n,obj)=>n+obj.geometry.index.count/3,0);
const bytes=cascade.children.reduce((n,{geometry:g})=>n+g.index.array.byteLength+
  Object.values(g.attributes).reduce((m,a)=>m+a.array.byteLength,0),0);
assert.equal(cascade.children.length,5);
assert.equal(materials.length,5);
assert.equal(textures.length,1);
assert.equal(textures[0].image.data.byteLength,128*128*4);
assert(triangles<=56110,"impact waves exceeded previous triangle budget");
assert(bytes<=1679444,"waterfall buffer size regression");

// Each channel falls under gravity and ends in the turbulent part of the pool.
const {position:p,data:d}=mesh("falling-rivulets").geometry.attributes;
let landings=0;
for(let i=0;i<p.count;i++){
  const t=d.getY(i);
  if(t<=0)continue;
  const launch=p.getY(i)+4.905*t*t;
  assert(Math.abs(launch-43.46)<.18);
  if(Math.abs(p.getY(i)-10)<.001 && d.getX(i)===0){
    landings++;
    assert(Math.abs(p.getX(i)+67)<1 && Math.abs(p.getZ(i)+67)<3);
  }
}
assert.equal(landings,12);

// Tessellating only one sector must not open holes or double up triangles.
const pool=mesh("plunge-pool-and-brook").geometry;
const {position:v,data:water}=pool.attributes;
let area=0,raised=0;
for(let i=0;i<v.count;i++){
  if(water.getZ(i)>=0)continue;
  raised++;
  assert(Math.abs(v.getX(i)+67)<3 && Math.abs(v.getZ(i)+67)<4.5);
  assert(water.getZ(i)>=-1 && v.getY(i)===10);
}
assert(raised>100);
for(let i=0;i<pool.index.count;i+=3){
  const [a,b,c]=pool.index.array.subarray(i,i+3);
  if(water.getX(a)||water.getX(b)||water.getX(c))continue;
  const cross=(v.getZ(b)-v.getZ(a))*(v.getX(c)-v.getX(a))-
              (v.getX(b)-v.getX(a))*(v.getZ(c)-v.getZ(a));
  assert(cross>0,"fold or degenerate triangle in plunge pool");
  area+=cross/2;
}
assert(Math.abs(area-Math.PI*7.6*5.8)<1);
const {data:rgba}=textures[0].image;
const contact=(x,z)=>rgba[4*(Math.floor(4*(z+82))*128+Math.floor(4*(x+72)))+3];
assert(contact(-62,-67)<8,"shore shadow leaked to centre");
assert(rgba.filter((v,i)=>i%4===3 && v>220).length>80,"missing shoreline shadows");

const {seconds,nearDetail}=materials[0].uniforms;
const eye=new T.Vector3(-64,19,-67);
update(eye,0,false);
update(eye,2000,false);
assert.equal(seconds.value,.1);
update(eye,3000,true);
assert.equal(seconds.value,.1);
assert.equal(nearDetail.value,1);
eye.x+=75;
update(eye,3100,false);
assert(nearDetail.value>0 && nearDetail.value<1);
eye.x+=6;
update(eye,3200,false);
assert(cascade.visible && !mesh("plume-and-droplets").visible && !mesh("cliff-ferns-and-sedges").visible);
console.log("PASS", {triangles,bytes,landings,raised,poolArea:area,draws:materials.length});
