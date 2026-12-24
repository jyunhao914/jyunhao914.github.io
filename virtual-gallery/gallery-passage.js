import {roomSize} from "./room-size.js?v=touch100";
import {mountSpec} from "./mount-spec.js?v=touch100";
import {segments,circulation,workPoint} from "./space-model.js?v=museum98";

// The room and the concourse share this plan in metres. +Z is wall 2,
// whose artwork coordinates run in the opposite direction to world X.
export const passageWidth=2.2, passageHeight=2.55, passageLength=1.6;
export function galleryPassage(works,size=roomSize(works)){
  const half=passageWidth/2, margin=half+.38;
  const design=works[0]?.space,fixtures=(design?.items||[]).flatMap(segments);
  function pick(side){
    const exclusions=[];
    for(const a of works){
      if((a.wall||0)!==(side>0?2:0))continue;
      const spec=mountSpec(a), angle=(a.rotate||0)*Math.PI/180;
      const c=Math.cos(angle),s=Math.sin(angle);
      const centre=-side*((a.x||0)+(spec.left+spec.right)*c/2-(spec.bottom+spec.top)*s/2);
      // Allow for the full rotated mount, the plaque, jamb and shadow gap.
      const r=(Math.abs(spec.width*c)+Math.abs(spec.height*s))/2+half+.66;
      exclusions.push([centre-r,centre+r]);
    }
    for(const {x,z,w,d,r} of fixtures){
      const c=Math.abs(Math.cos(r)),s=Math.abs(Math.sin(r));
      if(size.depth-side*z-(w*s+d*c)/2>1.65)continue;
      const reach=(w*c+d*s)/2+half+.36;
      exclusions.push([x-reach,x+reach]);
    }
    let x=0;
    // Search the nearest free interval on each side of the centre line.
    for(const sign of [-1,1]){
      let at=0;
      for(const [low,high] of exclusions.map(([a,b])=>sign<0?[-b,-a]:[a,b]).sort((a,b)=>a[0]-b[0])){
        if(at<=low)break;
        at=Math.max(at,high);
      }
      if(sign<0||at<Math.abs(x))x=at*sign;
    }
    return {x:x||0,side};
  }
  const choices=[pick(1),pick(-1)].sort((a,b)=>Math.abs(a.x)-Math.abs(b.x));
  // A custom partition may divide the room well beyond the first metre.
  // Enter the connected side with the curator's starting point or first work.
  function connected({x,side}){
    const room={...size,width:Math.max(size.width,Math.abs(x)+margin)};
    const nav=circulation(room,design.items);
    const goal={...(design.entry||works[0].guide?.view||workPoint(works[0],room,1.6))};
    return nav.free(goal) && nav.route({x,z:side*(room.depth-.68)},goal);
  }
  const {x,side}=fixtures.length && choices.find(connected) || choices[0];
  const width=Math.max(size.width,Math.abs(x)+margin);
  // Never cover art in a future fully hung room. Extend only when neither
  // end has a usable opening. The fixed 12m barrel vault cannot stretch.
  const vault=size.theme==="ink"||!size.theme;
  if(width>size.width)size={...size,width,theme:vault?"main":size.theme};
  const court=(size.theme==="calligraphy" || size.theme==="ink" || !size.theme)?3.65:0;
  return {x,side,size,court};
}

// Horizontal plaster, skirting and bronze plinths terminate at the same jambs.
export function endWallRuns(door,side,span,part){
  if(door?.side!==side){part(0,2*span);return;}
  for(const s of [-1,1]){
    const edge=door.x+s*passageWidth/2;
    part((edge+s*span)/2,span-s*edge);
  }
}
