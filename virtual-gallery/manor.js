import {manorHouse} from "./manor-house.js?v=estate174";
import {manorCourt} from "./manor-court.js?v=estate174";
import {manorSpa} from "./manor-spa.js?v=estate174";
import {manorPark} from "./manor-park.js?v=meadow177";
import {puttingGreen} from "./manor-green.js?v=estate174";

// Limit the pedestrian lookup to nearby walls and furniture. Tapping a
// distant floor can ask for thousands of collision checks along a route.
function furniture(){
  const cells=new Map();
  const index=(x,z)=>Math.floor(x/4)+Math.floor(z/4)*64;
  function barrier(x,z,width,depth,height){
    const box={x,z,w:width/2,d:depth/2,height};
    for(let i=Math.floor((x-box.w-1)/4);i<=Math.floor((x+box.w+1)/4);i++)
      for(let j=Math.floor((z-box.d-1)/4);j<=Math.floor((z+box.d+1)/4);j++){
        const key=index(4*i,4*j);
        if(!cells.has(key))cells.set(key,[]);
        cells.get(key).push(box);
      }
  }
  function clear(x,z,r){
    const nearby=cells.get(index(x,z));
    if(!nearby)return true;
    for(const b of nearby){
      const dx=Math.max(0,Math.abs(x-b.x)-b.w);
      const dz=Math.max(0,Math.abs(z-b.z)-b.d);
      if(dx*dx+dz*dz<r*r)return false;
    }
    return true;
  }
  return {barrier,clear};
}

export function buildManor(T,root,env){
  const {barrier,clear}=furniture(),kit={...env,barrier};
  const mat=new T.MeshBasicMaterial({visible:false,side:T.DoubleSide});
  env.materials.push(mat);
  const walk=new T.Mesh(new T.PlaneGeometry(85.5,59),mat);
  walk.name="manor-paving";
  walk.position.set(112.75,0,-19.5);walk.rotation.x=-Math.PI/2;
  root.add(walk);
  const house=manorHouse(T,root,kit),court=manorCourt(T,root,kit),spa=manorSpa(T,root,kit);
  const green=puttingGreen(T,root,kit);
  manorPark(T,root,kit);
  let show=false;
  return {walk,clear,green,get show(){return show;},toggle(){
    show=!show;court.setShow(show);env.invalidate();
  },frame(eye,now,reduced,frustum){
    house.frame(eye,now,reduced,frustum);
    spa.frame(eye,now,reduced,frustum);
    court.frame(eye,now,reduced,frustum);
    return green.frame(now,reduced) || !reduced;
  }};
}
