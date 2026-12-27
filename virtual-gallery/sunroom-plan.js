import {mountSpec} from "./mount-spec.js?v=touch100";
import {segments,workPoint,circulation} from "./space-model.js?v=museum98";

// Deduct projected frame extents and label clearance, including asymmetric
// mounts. End walls remain continuous for the entrance and gallery passage.
function windowBay(works,w,l){
  let bay={side:-1,span:0,z:0};
  for(const side of [-1,1]){
    const ranges=[];
    for(const a of works){
      if(a.wall!==(side<0?1:3))continue;
      const theta=(a.rotate||0)*Math.PI/180,c=Math.cos(theta),s=Math.sin(theta);
      for(const r of mountSpec(a).rects){
        const mid=side*((a.x||0)+r.x*c-r.y*s);
        const radius=(Math.abs(c)*r.w+Math.abs(s)*r.h)/2+.68;
        ranges.push([mid-radius,mid+radius]);
      }
    }
    const end=l-.49;
    ranges.push([end,end]);
    let start=-end;
    for(const [lo,hi] of ranges.sort((a,b)=>a[0]-b[0])){
      const span=Math.min(7.4,lo-start);
      if(span>=1.55 && span>bay.span){
        const z=Math.max(start+span/2,Math.min(lo-span/2,0));
        bay={side,z,span};
      }
      start=Math.max(start,hi);
    }
  }
  return {...bay,x:bay.side*w,panes:Math.max(2,Math.round(bay.span/1.32))};
}

// Only offer a lounge if it leaves the central aisle, viewing positions,
// entrance and existing partitions clear. It is never saved as a user item.
function seating(works,size,design,bay){
  if(design.lounge===false)return;
  const {width:w,depth:l}=size;
  const items=design.items||[],segmentsInRoom=items.flatMap(segments);
  const candidates=works.map(a=>[a.guide?.view||workPoint(a,size,1.6),workPoint(a,size,.4)]);
  const side=bay.side;
  for(const scale of [1,.88,.78])for(const parallel of [false,true]){
    const angle=parallel?-side*90:0;
    const width=3.56*scale,depth=2.70*scale;
    const dx=(parallel?depth:width)/2,dz=(parallel?width:depth)/2;
    const inset=bay.span>2*dz+.38?.62:1.19;
    const x=side*(w-inset-dx),limit=l-1.45-dz;
    if(Math.abs(x)-dx<.78 || w-Math.abs(x)<dx+.55 || limit<0)continue;
    for(const target of [bay.z-.36,-limit,limit]){
      const z=Math.max(-limit,Math.min(limit,target));
      if(segmentsInRoom.some(b=>{
        const c=Math.abs(Math.cos(b.r)),s=Math.abs(Math.sin(b.r));
        return Math.abs(b.x-x)<dx+(c*b.w+s*b.d)/2+.86 &&
               Math.abs(b.z-z)<dz+(s*b.w+c*b.d)/2+.86;
      }))continue;
      const fixture={kind:"長椅",x,z,w:width,d:depth,h:.97*scale,angle};
      const path=circulation(size,[fixture],.38);
      if(design.entry && !path.inside(design.entry.x,design.entry.z))continue;
      if(candidates.some(([eye,work])=>!path.clear(eye,work)))continue;
      return {x,z,scale,angle:angle*Math.PI/180,fixture};
    }
  }
}

export function sunroomPlan(works,size,design){
  if(design?.sunroom!==true)return null;
  const {width:w,depth:l,height}=size;
  const bay=windowBay(works,w,l);
  const lounge=seating(works,size,design,bay);
  const roof=design.ceiling==="天窗";
  const roofWidth=roof?Math.min(5.35,w*1.2):0,roofDepth=roof?Math.min(6.1,l*1.23):0;
  const fit=(p,limit)=>Math.max(-limit,Math.min(limit,p));
  const roofX=fit(lounge?.x??bay.side*w*.27,w-roofWidth/2-.57);
  const roofZ=fit(lounge?.z??bay.z,l-roofDepth/2-.57);
  return {...bay,w,l,height,head:Math.min(4.3,height-.42),lounge,
    roofX,roofZ,roofWidth,roofDepth,rows:Math.max(2,Math.round(roofDepth/1.5))};
}
