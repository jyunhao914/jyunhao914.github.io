// node tools/verify-planting-clearance.mjs
// Check both tessellations of the actual whorls, including the two default
// gallery corners, without a GPU. Only image loading is stubbed out.
import assert from "node:assert/strict";
import {registerHooks} from "node:module";
const hooks=registerHooks({load(url,context,next){
  if(url.startsWith("file:")&&new URL(url).pathname.endsWith(".js")){
    if(new URL(url).pathname.endsWith("/flora-atlas.js"))
      return {source:"export function planterAtlas(){return null}",format:"module",shortCircuit:true};
    return next(url,{...context,format:"module"});
  }
  return next(url,context);
}});
const T=await import("../vendor/three.module.js");
const {planter,indoorPlan}=await import("../interior-planting.js");
hooks.deregister();

const ray=new T.Ray(),hit=new T.Vector3();
function pierces(a,b,triangle){
  ray.origin.copy(a);
  const length=ray.direction.subVectors(b,a).length();
  if(length<1e-10)return false;
  ray.direction.multiplyScalar(1/length);
  return ray.intersectTriangle(...triangle,false,hit)&&hit.distanceToSquared(a)<length*length;
}
function crosses(a,b){
  if(!a.box.intersectsBox(b.box))return false;
  for(const f of a.faces){
    if(!f.box.intersectsBox(b.box))continue;
    for(const g of b.faces){
      if(!f.box.intersectsBox(g.box))continue;
      for(let i=0;i<3;i++){
        if(pierces(f[i],f[(i+1)%3],g)||pierces(g[i],g[(i+1)%3],f))return true;
      }
    }
  }
  return false;
}
function part(){return {box:new T.Box3(),faces:[]};}
for(const coarse of [false,true]){
  globalThis.matchMedia=()=>({matches:coarse});
  let tested=0,blooms=0;
  const placements=indoorPlan.map(([x,z,k,tall],i)=>[x,z,91+i*1589,k,tall]);
  placements.push([-5.3,-6.3,17,.91,true],[5.3,6.3,19,.78,false]);
  for(const [x,z,seed,scale,tall] of placements){
    const {mesh,materials}=planter(T,new T.Group(),x,0,z,seed,scale,tall);
    const g=mesh.geometry,{position,surface}=g.attributes,leaves=[],flowers=part();
    let start=-1;
    for(let i=0;i<g.index.count;i+=3){
      const j=g.index.getX(i),kind=Math.floor(surface.getZ(j));
      if(kind<3)continue;
      // Each broad blade starts a new vertex run after its own petiole.
      if(kind===3&&surface.getY(j)===0&&Math.floor(surface.getZ(j-1))!==3&&j!==start){
        leaves.push(part());start=j;
      }
      const organ=kind===3?leaves.at(-1):flowers;
      const triangle=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(position,g.index.getX(i+k)));
      triangle.box=new T.Box3().setFromPoints(triangle);
      organ.faces.push(triangle);
      organ.box.union(triangle.box);
    }
    assert.equal(leaves.length,tall?28:56);
    tested+=leaves.length;
    if(flowers.faces.length)blooms++;
    for(const [i,leaf] of leaves.entries()){
      assert(!crosses(leaf,flowers),"blade enters flower on planter "+seed);
      for(let j=i+1;j<leaves.length;j++)
        assert(!crosses(leaf,leaves[j]),"intersecting broad leaves on planter "+seed+" at "+i+" and "+j);
    }
    g.dispose();
    for(const m of materials)m.dispose();
  }
  assert.equal(blooms,3);
  console.log("PASS",coarse?"phone":"desktop",{tested,blooms,planters:placements.length});
}
