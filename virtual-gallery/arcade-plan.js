// Metres in the lobby coordinate system. Door positions are computed from
// installed room dimensions, including off-centre openings and planted courts.
import {galleryPassage,passageLength} from "./gallery-passage.js?v=walk120";
import {wing} from "./sections.js?v=studio85";

export const auditorium={depth:12,width:10.8,aisle:1.9,frontRow:8.15,backRow:4.45};
export function roomSpans(show,names){
  if(show.id==="lobby" || !Array.isArray(show.works))return;
  return names.map(([room])=>{
    if(show.id==="cinema")return [auditorium.width/2,auditorium.width/2,auditorium.depth];
    const works=show.works.filter(w=>w.room===room);
    if(!works.length || works.some(w=>!(w.width>0 && w.height>0)))return null;
    if(show.spaces?.[room])works[0]={...works[0],space:show.spaces[room]};
    const {x,side,size,court}=galleryPassage(works);
    const left=size.width+x+court,right=size.width-x;
    // Listed as the two lateral offsets looking into the room, then depth.
    return [side>0?left:right,side>0?right:left,2*size.depth+passageLength];
  });
}

function dimensions(room,count,span,cinema){
  if(Array.isArray(span) && span.length===3 && span.every(v=>Number.isFinite(v)&&v>0))return span;
  if(cinema)return [auditorium.width/2,auditorium.width/2,auditorium.depth];
  // Old directory headers only give work counts. Reserve the standard bay
  // without forcing any full-resolution downloads to enter the lobby.
  const growth=Math.min(3,Math.ceil(Math.max(0,count-4)/2))*.62;
  switch(wing(room)){
    case "主展廳":return [8+growth,8+growth,11+growth*2+passageLength];
    case "映像廳":return [5.2+growth,5.2+growth,8.8+growth*2+passageLength];
    case "書法展廳":return [3.1,6.75,18+growth*2+passageLength];
    default:return [9.65,6,14+passageLength];
  }
}
export function arcadePlan(exhibits) {
  const front=-10.8,left=-21.9,right=-16.5,doors=[];
  // Leave the complete landing and both stringers free on the east side.
  const ends=[Infinity,-15.86];
  let back=front-8;
  for(const entry of exhibits){
    const {show,sections}=entry,cinema=show.id==="cinema";
    const spans=show.bays || roomSpans(show,sections);
    for(const [j,[room,count]] of sections.entries()){
      const [a,b,depth]=dimensions(room,count,spans?.[j],cinema);
      // Mirror local X with the entrance wall. Pack the shallower run first
      // and leave solid returns for jambs and acoustic separation between bays.
      const next=[Math.min(-13.5,ends[0]-a),Math.min(-21.1,ends[1]-b)];
      const i=cinema || next[0]>=next[1]?0:1, side=i===0?-1:1;
      const x=i===0?left:right,z=next[i];
      const north=z-(i===0?b:a),south=z+(i===0?a:b);
      ends[i]=north-.72;
      back=Math.min(back,z-3.1);
      doors.push({x,z,side,room,cinema,showId:show.id,title:entry.title,
        bounds:{left:Math.min(x,x+side*depth),right:Math.max(x,x+side*depth),north,south}});
      if(cinema)break; // One auditorium, with a playlist.
    }
  }
  return {front,back,left,right,y:-6.48,doors};
}
