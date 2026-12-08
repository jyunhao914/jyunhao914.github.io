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
  function fit(w,h){return Math.max((w*cos+h*sin)/aspect,h*cos+w*sin)/aperture;}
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
  const fullDepth=Math.max(.55,fit(spec.width,spec.height)*1.12);
  const wide=roll ? Math.min(fullDepth*1.2,Math.max(3,Math.min(8,spec.h*4/aperture))) : fullDepth*1.19+.30;
  const edge=Math.min(.46,wide*aperture*aspect*.39/spec.w);
  const eyeHeight=clamp(1.60+.24*(mountCenter.y-1.60),.8,2.15);
  function context(exit){
    const side=exit?sideOut:sideIn;
    const atRightEnd=exit ? roll<0 : roll>0;
    const target=roll ? point(atRightEnd ? 1-edge : edge,.5) : mountCenter.clone();
    if(exit && nextCenter && !roll)target.addScaledVector(along,side*Math.min(.35,spec.width*.12));
    return pose(target,wide,side*Math.min(wide*.27,Math.max(.64,spec.width*.50)),eyeHeight);
  }
  return {entry,normal,aspect,aperture,arrival:context(false),departure:context(true),
    detail(u,v,fieldHeight){return pose(point(u,v),Math.max(.224,fieldHeight/aperture));},
    whole:pose(center,Math.max(.30,fit(spec.w,spec.h)*1.11)),w:spec.w,h:spec.h};
}

// Each move has a deliberate destination and a separate time to look at it.
// A reading pass travels parallel to the paper at a constant viewing distance.
export function artworkSequence(frame,reduced,makePath){
  const {w,h,aspect,entry}=frame,study=readingPlan(entry);
  const legs=[];let from=frame.arrival,total=0;
  function add(to,motion,hold,kind){
    if(reduced && kind==="bridge")return;
    const duration=reduced?0:motion;
    const dwell=reduced?Math.max(hold,kind==="departure"?1.1:2.4):hold;
    const path=duration ? makePath(from.eye,to.eye) : null;
    legs.push({from,to,start:total,move:duration,end:total+duration+dwell,kind,path});
    total+=duration+dwell;from=to;
  }
  if(study.kind==="writing"){
    const field=Math.max(.224*frame.aperture,Math.min(h*.39,w*.82/aspect));
    const marginX=Math.min(.39,.72*field*aspect/(2*w)),marginY=Math.min(.35,.88*field/(2*h));
    const paper=(u,v)=>frame.detail(clamp(u,marginX,1-marginX),clamp(v,marginY,1-marginY),field);
    let last;
    for(const line of study.lines){
      if(last){
        // Closely spaced lines already share one reading view. Keep the leftmost line in view.
        if(line!==study.lines.at(-1) && (last.u-line.u)*w<field*aspect*.34)continue;
        // Pull back enough to see the space between lines before returning to the top.
        add(frame.detail((line.u+last.u)/2,.50,Math.max(field*2,h*.67)),1.6,0,"bridge");
      }
      add(paper(line.u,line.top),last?1.85:2.65,1.1,"read-start");
      const length=(line.bottom-line.top)*h;
      add(paper(line.u,line.bottom),clamp(length/(field*.63),3.8,7.2),1.10,"read-down");
      last=line;
    }
  }else if(study.kind==="image"){
    const field=Math.max(.224*frame.aperture,Math.min(h*.56,w*.68/aspect));
    let last;
    for(const [u,v] of study.points){
      const length=last?Math.hypot((u-last[0])*w,(v-last[1])*h):0;
      const duration=last?clamp(length/(field*.39),3.2,6.3):2.8;
      add(frame.detail(u,v,field),duration,last?1.25:1.05,last?"study":"read-start");
      last=[u,v];
    }
  }else{
    const mediaDuration=entry.previewTexture.image?.duration;
    add(frame.whole,2.1,Number.isFinite(mediaDuration)?clamp(mediaDuration,6,18):7,"whole");
  }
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
