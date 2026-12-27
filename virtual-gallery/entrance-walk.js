import * as T from "./vendor/three.module.js";

const eye=1.60;
const {smoothstep,lerp,clamp}=T.MathUtils;
const point=(x,z)=>new T.Vector3(x,eye,z);

// Align the reception counter, stone directory and the passage on three planes.
// The narrower phone lens gets a viewpoint farther around the counter's flank.
export function receptionView(aspect,doorZ) {
  const portrait=1-smoothstep(aspect,.62,1.18);
  const x=lerp(-1.20,-2.80,portrait),z=doorZ-lerp(2.36,4.50,portrait);
  const aimX=lerp(.19,-.67,portrait),aimZ=-3.08;
  return {x,z,aimX,aimZ,yaw:Math.atan2(x-aimX,z-aimZ),pitch:lerp(.033,.015,portrait)};
}

// Validate curved and straight portions against the same ground plan used for walking.
function clearSegment(a,b,canStand) {
  const count=Math.max(1,Math.ceil(a.distanceTo(b)/.12));
  for(let i=1;i<=count;i++){
    const f=i/count;
    if(!canStand(lerp(a.x,b.x,f),lerp(a.z,b.z,f)))return false;
  }
  return true;
}
import {manorRoute} from "./manor-plan.js?v=estate174";
export function outsidePath(start,end,doorZ,canStand,trail=[]){
  if(clearSegment(start,end,canStand))return [end];
  // Connect the apron to both long walks, the four rounded corners and the
  // bridge approaches. Every shortcut still uses pedestrian clearance.
  const points=[start,end];
  if(Math.max(start.x,end.x)>70){
    for(const [x,z] of manorRoute)if(canStand(x,doorZ+z))points.push(point(x,doorZ+z));
  }
  // The pedestrian opening connects the park to the long street frontage.
  if(Math.max(start.z,end.z)-doorZ>26){
    for(const z of [22.5,28.1,33.5,36.38])points.push(point(-2.37,doorZ+z));
    for(const side of [-1,1])for(const x of [14,16,41,43,68,70])points.push(point(side*x,doorZ+36.4));
  }
  // Pass through the flat landings so the automatic walk cannot cut
  // across the ravine on a diagonal between two flights.
  for(const [x,,z] of trail)if(canStand(x,doorZ+z))points.push(point(x,doorZ+z));
  for(const z of [.38,3.18,5.0])for(const x of [-2.13,.15,3.02,4.83,8.22,10.50,12.60]){
    if(canStand(x,doorZ+z))points.push(point(x,doorZ+z));
  }
  for(const side of [-1,1]){
    for(const z of [14.5,5.5,-14,-21,-33,-42,-52])
      if(canStand(side*18,doorZ+z))points.push(point(side*18,doorZ+z));
    for(const z of [-55,17.5])for(const x of [15,4])
      if(canStand(side*x,doorZ+z))points.push(point(side*x,doorZ+z));
  }
  for(const [x,z] of [[-4.8,5],[-4.8,15.1],[-10.4,15.1],[-15,5],[12,5.5],[-5,-24],[-5,-35],[8,-34],[8,-20]])
    if(canStand(x,doorZ+z))points.push(point(x,doorZ+z));
  const distance=points.map(()=>Infinity),parent=points.map(()=>-1),visited=new Set();
  distance[0]=0;
  while(true){
    let next=-1,min=Infinity;
    for(let i=0;i<points.length;i++)if(!visited.has(i)&&distance[i]<min){next=i;min=distance[i];}
    if(next<0)return null;
    if(next===1)break;
    visited.add(next);
    for(let j=1;j<points.length;j++){
      if(visited.has(j))continue;
      const length=min+points[next].distanceTo(points[j]);
      if(length<distance[j]&&clearSegment(points[next],points[j],canStand)){parent[j]=next;distance[j]=length;}
    }
  }
  const route=[];
  for(let i=1;i!==0;i=parent[i])route.unshift(points[i]);
  return route;
}
function roundedWalk(points,canStand){
  const path=new T.CurvePath();
  let from=points[0];
  for(let i=1;i<points.length-1;i++){
    const a=points[i-1],b=points[i],c=points[i+1];
    const ab=a.distanceTo(b),bc=b.distanceTo(c),r=Math.min(2.45,ab*.45,bc*.45);
    if(r<.025)continue;
    const before=b.clone().lerp(a,r/ab),after=b.clone().lerp(c,r/bc);
    const curve=new T.QuadraticBezierCurve3(before,b,after);
    const safe=curve.getPoints(Math.ceil(2*r/.10)).every(p=>canStand(p.x,p.z));
    if(safe){
      path.add(new T.LineCurve3(from,before));path.add(curve);from=after;
    }else{
      path.add(new T.LineCurve3(from,b));from=b;
    }
  }
  path.add(new T.LineCurve3(from,points.at(-1)));
  return path;
}

export function museumPassage(start,entering,doorZ,reception,grounds,interior){
  const outside=(x,z)=>grounds.canWalk(x,z,.17);
  const canStand=(x,z)=>{
    if(entering && (Math.abs(x)>5.7 || z<doorZ-11.8))return outside(x,z);
    if(z>doorZ+.32)return outside(x,z);
    if(Math.abs(z-doorZ)<=.32)return Math.abs(x)<2.21;
    const p=interior.constrainLobbyStep(x,z,x,z);
    return Math.hypot(p.x-x,p.z-z)<.002;
  };
  const outsideDepth=start.z-doorZ,points=[start.clone()];
  const doorX=entering && outsideDepth<2.7 && Math.abs(start.x)<2.1 ?
    lerp(clamp(start.x,-1.92,1.92),-1.18,smoothstep(outsideDepth,0,2.7)) : -1.18;
  const gardenPortal=point(doorX,doorZ+.56),insidePortal=point(doorX-.02,doorZ-.55);
  if(entering){
    const waypoints=[];
    // Clear the projecting glass bead before turning along the façade.
    if(outsideDepth<.46 && outsideDepth>=0 && Math.abs(start.x)>2.20 && Math.abs(start.x)<5)waypoints.push(point(start.x,doorZ+.52));
    if(outsideDepth>12)waypoints.push(point(-.86,doorZ+7.85));
    if(outsideDepth<0 || outsideDepth>5.5 || Math.abs(start.x)>2.20)waypoints.push(point(-.88,doorZ+3.75));
    if(outsideDepth<0 || outsideDepth>.65 || Math.abs(start.x)>2.20)waypoints.push(gardenPortal);
    for(const next of waypoints){
      const segment=outsidePath(points.at(-1),next,doorZ,outside);
      if(!segment)return null;
      points.push(...segment);
    }
    points.push(insidePortal);
    if(reception.x<-1.8)points.push(point(reception.x+.15,doorZ-2.62));
    points.push(point(reception.x,reception.z));
  }else{
    const route=interior.lobbyRoute(start,insidePortal);
    if(!route)return null;
    for(const p of route)points.push(point(p.x,p.z));
    points.push(insidePortal,gardenPortal,point(-.65,doorZ+3.78),point(1.10,doorZ+7.20),point(4.60,doorZ+10.8));
  }
  const compact=points.filter((p,i)=>i===0||p.distanceTo(points[i-1])>.015);
  const route=roundedWalk(compact,canStand);
  return {route,finish:compact.at(-1),seconds:clamp(.70+.68*Math.sqrt(route.getLength()),.78,4.55)};
}

// A curved dolly crosses the actual sill; the eye stays level and the gaze travels
// ahead of the camera from the portico soffit down to the reception sightline.
export function passageGaze(pos,doorZ,reception,entering){
  const outside=pos.z-doorZ;
  let aimX,aimY,aimZ;
  if(entering){
    const reveal=1-smoothstep(outside,-1.45,4.0);
    aimX=lerp(-.60,reception.aimX,reveal);
    aimZ=lerp(doorZ-.83,reception.aimZ,reveal);
    const far=smoothstep(outside,2.1,16.5);
    aimY=lerp(2.00+1.20*far,eye+Math.hypot(reception.x-reception.aimX,reception.z-reception.aimZ)*Math.tan(reception.pitch),reveal);
  }else{
    const reveal=smoothstep(outside,-.3,7.7);
    aimX=lerp(reception.aimX,-.64,reveal);
    aimZ=lerp(reception.aimZ,doorZ-.08,reveal);
    aimY=lerp(1.84,3.66,reveal);
  }
  const dx=pos.x-aimX,dz=pos.z-aimZ;
  return {yaw:Math.atan2(dx,dz),pitch:Math.atan2(aimY-eye,Math.hypot(dx,dz))};
}
