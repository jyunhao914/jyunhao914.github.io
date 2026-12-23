import * as T from "./vendor/three.module.js";
import {readingPlan} from "./tour-composition.js?v=tour80";

const clamp=T.MathUtils.clamp;

// A short acceleration at either end leaves a steady reading speed through the middle.
export function glide(t){
  t=clamp(t,0,1);
  const ramp=.16;
  if(t<ramp)return t*t/(2*ramp*(1-ramp));
  if(t>1-ramp)return 1-glide(1-t);
  return (t-ramp/2)/(1-ramp);
}

export function tourFraming(entry,camera,nextCenter,roll,confine){
  const {a,face,g,mount}=entry,spec=mount.userData.spec;
  face.updateWorldMatrix(true,false);
  const normal=face.getWorldDirection(new T.Vector3()),along=new T.Vector3(normal.z,0,-normal.x);
  const center=face.getWorldPosition(new T.Vector3());
  const aperture=2*Math.tan(T.MathUtils.degToRad(camera.fov)/2);
  const aspect=Math.max(.2,camera.aspect),angle=T.MathUtils.degToRad(a.rotate||0);
  const cos=Math.abs(Math.cos(angle)),sin=Math.abs(Math.sin(angle));
  const width=spec.width*cos+spec.height*sin,height=spec.height*cos+spec.width*sin;
  const fill=clamp(.56+.10*aspect,.58,.68);
  const studyDepth=Math.max(1.4,Math.max(width/aspect,height)/(fill*aperture));
  const mountCenter=g.localToWorld(new T.Vector3((spec.left+spec.right)/2,(spec.top+spec.bottom)/2,spec.faceZ));
  const sideIn=Math.sign(camera.position.clone().sub(center).dot(along))||1;
  const sideOut=nextCenter ? Math.sign(nextCenter.clone().sub(center).dot(along))||-sideIn : -sideIn;

  function point(u,v){return face.localToWorld(new T.Vector3((u-.5)*spec.w,(.5-v)*spec.h,0));}
  function pose(aim,depth,offset=0,eyeHeight){
    const eye=aim.clone().addScaledVector(normal,depth).addScaledVector(along,offset);
    if(eyeHeight!=null)eye.y=eyeHeight;
    confine(eye);
    return {eye,aim,depth:Math.max(.18,eye.clone().sub(center).dot(normal))};
  }
  // Reserve the outer edges of the screen for the exhibition wall throughout a reading pass.
  const fieldHeight=studyDepth*aperture;
  const slackX=Math.max(0,(fieldHeight*aspect*.88-width)/2);
  const slackY=Math.max(0,(fieldHeight*.88-height)/2);
  function study(u,v){
    const delta=point(u,v).sub(mountCenter);
    const x=delta.dot(along)*Math.min(.65,2*slackX/width);
    const y=delta.y*Math.min(.65,2*slackY/height);
    const aim=mountCenter.clone().addScaledVector(along,clamp(x,-slackX,slackX));
    aim.y+=clamp(y,-slackY,slackY);
    return pose(aim,studyDepth);
  }
  // A handscroll spans the wall. On narrow screens also fit a useful length of the roll.
  const rollFieldHeight=Math.max(spec.height/.65,spec.h*1.65,Math.min(spec.w,spec.h*1.4)/aspect);
  const wide=roll ? Math.min(studyDepth*1.25,Math.max(4.6,rollFieldHeight*2.45/aperture)) : studyDepth*1.25;
  const edge=Math.min(.5,wide*aperture*aspect*.43/spec.w);
  const eyeHeight=clamp(1.60+.24*(mountCenter.y-1.60),.8,2.15);
  function context(exit){
    const side=exit?sideOut:sideIn;
    const atRightEnd=exit ? roll<0 : roll>0;
    const target=roll ? point(atRightEnd ? 1-edge : edge,.5) : mountCenter.clone();
    if(exit && nextCenter && !roll)target.addScaledVector(along,side*Math.min(.35,spec.width*.12));
    return pose(target,wide,side*Math.min(wide*.27,Math.max(.64,spec.width*.50)),eyeHeight);
  }
  const whole=pose(mountCenter,studyDepth),view=a.guide?.view;
  if(view){
    whole.eye.set(view.x,1.6,view.z);confine(whole.eye);
    whole.depth=Math.max(.18,whole.eye.clone().sub(center).dot(normal));
  }
  // Track parallel to the wall before settling in front of the work.
  // Keep the entire mount in view even on a portrait phone.
  const drift=pose(mountCenter,wide,sideIn*Math.min(.32,.10*wide),eyeHeight);
  function detail(u,v){return pose(point(u,v),Math.max(.85,studyDepth*.83));}
  return {entry,drift,arrival:context(false),departure:context(true),study,detail,rollFieldHeight,whole};
}

// Each move has a deliberate destination and a separate time to look at it.
// A reading pass travels parallel to the paper at a constant viewing distance.
export function artworkSequence(frame,reduced,makePath){
  const {entry}=frame,plan=readingPlan(entry);
  const legs=[];let from=frame.arrival,total=0;
  function add(to,motion,hold,kind){
    const duration=reduced?0:motion;
    const dwell=reduced?Math.max(hold,kind==="departure"?1.1:2.4):hold;
    const path=duration ? makePath(from.eye,to.eye) : null;
    legs.push({from,to,start:total,move:duration,end:total+duration+dwell,kind,path});
    total+=duration+dwell;from=to;
  }
  const guide=entry.a.guide,points=guide?.points || [],dir=guide?.direction;
  if(!reduced && dir!=="只看全幅" && frame.arrival.eye.distanceTo(frame.drift.eye)>.27)
    add(frame.drift,1.85,.45,"wall");
  add(frame.whole,2.3,guide?.seconds||3,"whole");
  if(dir==="只看全幅" || reduced){
    // Respect a fixed full view and the system reduced-motion preference.
  }else if(points.length){
    for(const pt of points)add(frame.detail(pt.u,pt.v),2.6,2,"study");
  }else if(dir && dir!=="自動"){
    const x=dir==="從右向左"?.78:.22,vertical=dir==="由上而下";
    add(frame.study(vertical?.5:x,vertical?.18:.5),2,1,"read-start");
    add(frame.study(vertical?.5:1-x,vertical?.82:.5),4.8,1.6,"study");
  }else if(plan.kind==="writing"){
    const lines=plan.lines.length>1 ? [plan.lines[0],plan.lines.at(-1)] : plan.lines;
    for(const line of lines){
      add(frame.study(line.u,line.top),2.7,1.25,"read-start");
      add(frame.study(line.u,line.bottom),4.2,1.35,"read-down");
    }
  }else if(plan.kind==="image"){
    for(const [index,[u,v]] of plan.points.entries()){
      add(frame.study(u,v),index?3.8:2.7,1.55,index?"study":"read-start");
    }
  }else{
    const mediaDuration=entry.previewTexture.image?.duration;
    add(frame.whole,2.1,Number.isFinite(mediaDuration)?clamp(mediaDuration,6,18):7,"whole");
  }
  if(from!==frame.whole)add(frame.whole,1.9,1.5,"whole");
  add(frame.departure,2.35,.75,"departure");
  return {legs,total};
}

const aim=new T.Vector3();
export function playArtworkSequence(camera,sequence,time){
  const leg=sequence.legs.find(step=>time<step.end) || sequence.legs.at(-1);
  const t=leg.move?clamp((time-leg.start)/leg.move,0,1):1;
  const speed=(leg.kind==="read-down" || leg.kind==="study")?glide(t):T.MathUtils.smootherstep(t,0,1);
  const ratio=leg.to.depth/leg.from.depth;
  const fraction=Math.abs(ratio-1)<.015 ? speed : (Math.pow(ratio,speed)-1)/(ratio-1);
  if(leg.path)leg.path.getPoint(fraction,camera.position);
  else camera.position.lerpVectors(leg.from.eye,leg.to.eye,fraction);
  camera.lookAt(aim.lerpVectors(leg.from.aim,leg.to.aim,fraction));
}
