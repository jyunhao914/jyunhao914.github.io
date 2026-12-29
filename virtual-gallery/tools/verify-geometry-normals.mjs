// node tools/verify-geometry-normals.mjs  (Node 22.15+)
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
import {performance} from "node:perf_hooks";
const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:") && new URL(url).pathname.endsWith(".js"))
    return next(url,{...context,format:"module"});
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {computeNormals}=await import("../geometry-normals.js");
const {lawnGeometry}=await import("../perimeter-garden.js");
hooks.deregister();

let checked=0;
function compare(g,fallback=false){
  const original=g.attributes.normal;
  const reuse=original && original.count===g.attributes.position.count;
  const version=reuse?original.version:0;
  const expected=g.clone();
  expected.computeVertexNormals();
  let used=false;
  g.computeVertexNormals=function(){
    used=true;
    T.BufferGeometry.prototype.computeVertexNormals.call(this);
  };
  computeNormals(g);
  delete g.computeVertexNormals;
  assert.equal(used,fallback);
  if(reuse)assert.equal(g.attributes.normal,original);
  assert.equal(g.attributes.normal.version,version+1);
  assert.deepEqual(g.attributes.normal.array,expected.attributes.normal.array);
  checked+=g.attributes.normal.count;
}

const lawn=lawnGeometry(T);
compare(lawn);
// Shared vertices, opposite winding, a degenerate face and one unused point.
const patch=new T.BufferGeometry();
patch.setAttribute("position",new T.Float32BufferAttribute(
  [0,0,0,1,0,0,0,1,0,1,.31,.5,-1,1,-4,0,0,0],3));
patch.setIndex([0,1,2,1,2,3,0,2,1,3,3,4]);
compare(patch);
patch.attributes.position.setY(2,1.042);
compare(patch);
patch.setAttribute("normal",new T.BufferAttribute(new Float32Array(3),3));
compare(patch);
const large=new T.PlaneGeometry(17,25,299,250);
for(let i=0;i<large.attributes.position.count;i++)
  large.attributes.position.setZ(i,Math.sin(i*.12)*Math.cos(i*.005));
assert(large.index.array instanceof Uint32Array);
compare(large);

// Three must handle the layouts with decoding or special strides.
compare(patch.toNonIndexed(),true);
patch.setAttribute("normal",new T.Int16BufferAttribute(new Int16Array(18),3,true));
compare(patch,true);
const interleaved=new T.InterleavedBuffer(new Float32Array([0,0,0,9,1,0,0,9,0,1,0,9]),4);
const triangle=new T.BufferGeometry();
triangle.setAttribute("position",new T.InterleavedBufferAttribute(interleaved,3,0));
triangle.setIndex([0,1,2]);
compare(triangle,true);

function elapsed(fn){
  const start=performance.now();
  for(let i=0;i<5;i++){fn(lawn);fn(large);}
  return performance.now()-start;
}
const native=g=>g.computeVertexNormals();
const median=times=>times.sort((a,b)=>a-b)[Math.floor(times.length/2)].toFixed(2);
const reference=[],packed=[];
for(let i=0;i<7;i++){
  if(i%2)reference.push(elapsed(native));
  packed.push(elapsed(computeNormals));
  if(!(i%2))reference.push(elapsed(native));
}
console.log("PASS",checked,"vertex normals and fallback paths. Median ms for 5 pairs of surfaces",
  {three:median(reference),packed:median(packed)});
