import {manorPlaces} from "./manor-plan.js?v=estate174";
import {gateViews} from "./garden-stops.js?v=estate174";
import {axis,portal} from "./south-gate.js?v=gate173";
import {openPark} from "./garden-districts.js?v=estate174";
import {pavilionProfile} from "./museum-glazing.js?v=fast167";

// The walk controller accepts garden-local z but tests collisions in world z.
// Bring the visitor to the clear side of a door, never to a point on its roof.
const arrivals={
  lobby:[0,5.25,0,-1],
  sports:[-25,-7,-1,0],
  glasshouse:[-26.64,-36,-1,0]
};

// Intersect the same solid volumes used by the pedestrian barriers. The
// cantilever, porches and conservatory roof have no ground-level barrier.
function buildingAt(T,ray,shell){
  const box=new T.Box3(),point=new T.Vector3();
  let distance=Infinity,destination;
  function test(id,x0,x1,y0,y1,z0,z1){
    box.min.set(x0,y0,z0);box.max.set(x1,y1,z1);
    if(!ray.intersectBox(box,point))return;
    const d=point.distanceToSquared(ray.origin);
    if(d<distance){distance=d;destination=id;}
  }
  for(const {x,z,width,depth,height} of shell)
    test("lobby",x-width/2,x+width/2,0,height,z-depth/2,z+depth/2);
  test("lobby",-5.7,5.7,0,4,-.65,.18);
  test("lobby",-5.62,5.62,3.62,3.94,0,3.62);
  const gallery=pavilionProfile(5.7);
  // Split the sloping gallery into narrow bays. A single axis-aligned
  // footprint would swallow much of the garden under its angled front.
  const bay=(gallery.right-gallery.left)/24;
  for(let i=0;i<24;i++){
    const x=gallery.left+i*bay,z=gallery.face(x+bay*.5);
    test("lobby",x,x+bay,gallery.base(),gallery.top(x+bay*.5),z-gallery.depth,z);
  }
  test("gate",axis-7.8,axis+7.8,3.99,4.55,portal-2.2,portal+2.2);
  for(const side of [-1,1]){
    const x=axis+side*5.33;
    test("gate",x-2.31,x+2.31,0,4,portal-1.65,portal+1.65);
  }
  // Roof taps in the manor lead to the open side of the nearest room.
  for(const [id,x] of [["library",105.5],["parlour",118],["dining",130.5]])
    test(id,x-6.25,x+6.25,3.9,7.8,-48,-30);
  test("onsen",136,151,2.75,5.4,-26,-18);
  test("sports",-51.1,-27.7,0,8.32,-21,7);
  test("sports",-28,-23.7,3.8,4.55,-11.9,-2.1);
  test("glasshouse",-47,-26,0,4.6,-44,-28);
  for(let i=0;i<8;i++){
    const z=-44+2*i;
    test("glasshouse",-47,-26,4.6,7.6-.375*Math.abs(z+37),z,z+2);
  }
  return destination;
}

// Only called for a completed tap. Do not traverse the scene or raycast
// through hundreds of thousands of leaves to find the path below them.
export function landingAt(T,camera,ndc,grounds,front){
  if(!Number.isFinite(ndc.x)||!Number.isFinite(ndc.y)||Math.abs(ndc.x)>1||Math.abs(ndc.y)>1)return null;
  camera.updateMatrixWorld();
  const ray=new T.Raycaster();
  ray.setFromCamera(ndc,camera);
  // A raised timber flight can be tens of metres above the lawn.
  // Raycast only its compact picking strip (not the surrounding woods).
  const trail=grounds.floors?.find(m=>m.name==="mountain-path");
  if(trail){
    const hit=ray.intersectObject(trail,false)[0]?.point;
    if(hit && grounds.canWalk(hit.x,hit.z,.16)){
      const {x,y}=hit,z=hit.z-front;
      const {x:dx,z:dz}=ray.ray.direction;
      return {eye:[x,1.6,z],target:[x+dx*4,y+1.55,z+dz*4]};
    }
  }
  const {origin,direction}=ray.ray;
  origin.z-=front;
  if(direction.y>=-.001 || origin.y<=0)return null;
  const destination=buildingAt(T,ray.ray,grounds.shell??[]);
  if(manorPlaces.has(destination))return manorPlaces.get(destination);
  if(destination==="gate"){
    const gate=gateViews.get("gate"),[x,,z]=gate.eye;
    return grounds.canWalk(x,z+front,.24)?gate:null;
  }
  let x,z,dx,dz;
  if(destination){
    [x,z,dx,dz]=arrivals[destination];
  }else{
    const point=new T.Vector3();
    // Resolve raised turf as well as the flat stone paths. Never snap
    // a distant hillside or the horizon onto the edge of the park.
    let y=0;
    for(let i=0;i<5;i++){
      ray.ray.at((y-origin.y)/direction.y,point);
      // A street tap leaves the visitor on the museum side, looking
      // along the nearest lane, even if the vehicle has already moved.
      if(point.z>=38.5 && point.z<=53.4 && Math.abs(point.x)<76){
        const x=T.MathUtils.clamp(point.x,-75,75);
        if(!grounds.canWalk(x,front+36.8,.24))return null;
        return {eye:[x,1.6,36.8],target:[x+(x< -53?9:-9),1.5,46.2]};
      }
      if(!openPark(point.x,point.z) && !(point.z>27 && point.z<39 && Math.abs(point.x)<77))return null;
      const h=grounds.heightAt(point.x,point.z+front);
      if(Math.abs(y-h)<.002)break;
      y=h;
    }
    x=point.x;z=point.z;
    const span=Math.hypot(direction.x,direction.z);
    dx=span>.001?direction.x/span:0;
    dz=span>.001?direction.z/span:-1;
  }
  const clear=(a,b)=>!(Math.abs(a)<=5.7 && b<=.4 && b>=-11.8) && grounds.canWalk(a,b+front,.24);
  if(!clear(x,z)){
    // On water, stones or a trunk, prefer a bank on the visitor's side
    // at the shortest available radius. Face back towards the tapped spot.
    const from=Math.atan2(-dx,-dz);
    let found=false;
    for(let r=.32;r<=6.5 && !found;r+=.32){
      for(let i=0;i<24;i++){
        const angle=from+Math.ceil(i/2)*(i%2?-1:1)*Math.PI/12;
        const a=x+r*Math.sin(angle),b=z+r*Math.cos(angle);
        if(!clear(a,b))continue;
        if(!destination && r>1){dx=(x-a)/r;dz=(z-b)/r;}
        x=a;z=b;found=true;break;
      }
    }
    if(!found)return null;
  }
  const height=grounds.heightAt(x,z+front);
  const result={eye:[x,1.6,z],target:[x+dx*4,height+1.55,z+dz*4]};
  if(destination)result.destination=destination;
  return result;
}
