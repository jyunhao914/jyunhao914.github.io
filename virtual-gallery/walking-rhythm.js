// Metres, seconds. Accumulate only the ground actually covered after
// collision resolution. Looking around, zooms, tours and editor cameras
// do not contribute. One phase drives both the feet and the supported eye.
const clamp=(v,l,h)=>Math.min(h,Math.max(l,v));
const tau=Math.PI*2;
// Tap-to-walk uses the same speed limit as the other inputs on normal
// routes. Bound very long trips, e.g. a tap across the entire garden.
export function floorSeconds(distance,metresPerSecond,maximum=2.35){
  return clamp(.18+distance/metresPerSecond,.4,maximum);
}
// Integrate a short smooth speed ramp at either end, leaving a steady
// middle section. A smoothstep over the entire journey peaks at 1.5x.
export function floorProgress(fraction,seconds){
  const t=clamp(fraction,0,1),ramp=Math.min(.45,.18/seconds);
  const edge=Math.min(t,1-t);
  const u=edge/ramp;
  const covered=(u<1 ? ramp*u*u*u*(1-.5*u) : edge-.5*ramp)/(1-ramp);
  return t<.5 ? covered : 1-covered;
}
// Integrate the grade over one tread at each landing. This rounds
// the change in eye velocity without lag, even when walking backwards.
// Leave the actual risers, rail heights and collision planes untouched.
export function supportedHeight(distance,{count,tread,landing,flights=2,rise,floor}){
  const run=count*tread,half=tread*.5,total=rise??floor;
  if(distance<=-half)return 0;
  if(distance>=flights*run+(flights-1)*landing+half)return total;
  let climbed=0;
  for(let i=0;i<flights;i++){
    const d=distance-i*(run+landing);
    if(d<=-half)break;
    if(d>=run+half){climbed++;continue;}
    const nearTop=d>run*.5,edge=nearTop?run-d:d;
    const u=(edge+half)/tread;
    const length=edge>=half?edge:half*u*u*u*(2-u);
    climbed+=nearTop?1-length/run:length/run;
  }
  return climbed*(total/flights);
}
export function walkingRhythm(){
  let run=0,rise=0,phase=.46,side=1,rest=1,strength=0,up=0,across=0;
  let previousX=0,previousY=0,previousZ=0,shifted=false;
  const state={active:false,changed:false,beat:null};
  function travel(dx,dz,dy=0){
    run+=Math.hypot(dx,dz);
    rise+=Math.abs(dy);
  }
  function reset(){
    run=rise=strength=up=across=0;rest=1;phase=.46;side=1;
    state.active=false;state.beat=null;
  }
  function frame(dt,walking,natural){
    const moving=run>1e-6;
    const hadOffset=state.active;
    state.beat=null;
    // Input and route solvers limit their own travel on slow frames.
    // A long frame with real movement still counts towards the next
    // footfall. Never replay missed audio in a burst on resuming a tab.
    if(!walking || !Number.isFinite(dt) || (!moving && dt>.25) || run>2.4){
      reset();state.changed=hadOffset;return state;
    }
    // Do not turn a fast preset into a high frequency head shake.
    // On flights the treads set the spacing until cadence reaches its cap.
    dt=clamp(dt,1/240,.12);
    const speed=run/dt,grade=moving?clamp(rise/run*2.05,0,1):0;
    if(moving){
      rest=0;
      const length=.33+.26*Math.min(1.85,speed);
      const span=length+(.305-length)*grade;
      phase+=Math.min(run/span,dt*2.58);
      if(phase>=1){
        phase-=1;side=-side;
        state.beat={side,pace:clamp(speed/1.45,.22,1.45),grade};
      }
    }else{
      rest+=dt;
      if(rest>.34)phase=.46;
    }
    // At a walking pace the head reaches its low point just after heel
    // strike. The weight transfers to the other leg only once per step.
    const load=Math.min(1,speed/1.18)*Math.min(1,3.1/Math.max(speed,.1));
    strength+=(load-strength)*(-Math.expm1(-dt/(moving ? .094 : .055)));
    const target=natural&&rest<.25 ? strength : 0;
    const follow=-Math.expm1(-dt/.032);
    const lift=-Math.cos(tau*(phase-.055))*(.006+.002*grade);
    up+=(target*lift-up)*follow;
    across+=(target*side*.0068*Math.sin(Math.PI*phase)-across)*follow;
    if(!natural||rest>.32)up=across=0;
    state.active=up!==0||across!==0;
    state.changed=state.active||hadOffset;
    run=rise=0;
    return state;
  }
  // Apply only for presentation. Routing, picking, camera presets and
  // saved height retain the exact logical position, even on a staircase.
  function apply(camera){
    if(!state.active)return;
    const p=camera.position,yaw=camera.rotation.y;
    previousX=p.x;previousY=p.y;previousZ=p.z;
    p.x+=across*Math.cos(yaw);p.y+=up;p.z-=across*Math.sin(yaw);
    shifted=true;
    camera.updateMatrixWorld();
  }
  function restore(camera){
    if(!shifted)return;
    camera.position.set(previousX,previousY,previousZ);
    camera.updateMatrixWorld();shifted=false;
  }
  return {travel,frame,apply,restore,reset};
}
