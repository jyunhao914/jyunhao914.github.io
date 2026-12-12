import {roomSize} from "../room-size.js?v=studio85";
import {bounds} from "./wall-tools.js?v=mount83";
import {wing,sectionName,relatedSections} from "../sections.js?v=studio85";
import {resolveMount} from "./auto-mount.js?v=studio85";

const perSection=10, corner=.36, spacing=.56;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Work in the mounted envelope, including frame, batten, roller and rotation.
// A label and a small gap must fit too. Never move an earlier placement.
function wallPosition(work,roomWorks,size) {
  const half=(work.wall%2 ? size.depth : size.width)-corner;
  const mount=bounds({...work,x:0,y:0});
  const top=(!size.theme || size.theme==="ink")?3.54:size.height-.31;
  const minY=.15-mount.bottom,maxY=top-mount.top;
  if(maxY<minY)return null;
  const y=clamp(work.y,minY,maxY);
  const occupied=roomWorks.filter(o=>(o.wall??0)===work.wall)
    .map(o=>bounds({...o,x:o.x??0,y:o.y??1.7}))
    .filter(box=>box.top+.15>y+mount.bottom && box.bottom-.15<y+mount.top)
    .sort((a,b)=>a.left-b.left);
  let left=-half,nearest;
  function gap(right) {
    const min=left-mount.left,max=right-mount.right;
    if(min>max)return;
    const x=clamp(work.x,min,max);
    if(nearest===undefined || Math.abs(x-work.x)<Math.abs(nearest-work.x))nearest=x;
  }
  for(const box of occupied) {
    gap(Math.min(box.left-spacing,half));
    left=Math.max(left,box.right+spacing);
  }
  gap(half);
  return nearest===undefined?null:{x:+nearest.toFixed(5),y:+y.toFixed(5)};
}

function locate(work,works) {
  const sections=new Map();
  for(const other of works) {
    const name=other.room||"主展廳";
    if(wing(name)!==wing(work.room))continue;
    if(!sections.has(name))sections.set(name,[]);
    sections.get(name).push(other);
  }
  const byNumber=relatedSections(sections.keys(),work.room);
  let next=1;
  while(sections.has(sectionName(work.room,next)))next++;
  const choices=new Set([work.room,...byNumber,sectionName(work.room,next)]);
  const artBox=bounds({...work,x:0,y:0});
  const monumental=artBox.right-artBox.left>=10;
  for(const room of choices) {
    const members=sections.get(room)||[];
    if(members.length>=perSection || (members.length && monumental))continue;
    if(members.some(a=>a.width>=10))continue;
    // Use the west wall only where it is solid. Keep window openings clear.
    const base=roomSize([{...work,room,x:0},...members]);
    const solid=base.theme==="main" || base.theme==="projection" || base.theme==="panorama";
    const order=new Set([work.wall,3,0,2,1]);
    for(const wall of order) {
      if(wall===1&&!solid)continue;
      const candidate={...work,room,wall};
      const size=roomSize([{...candidate,x:0},...members]);
      if(members.length && (size.theme==="panorama")!==(roomSize(members).theme==="panorama"))continue;
      const placement=wallPosition(candidate,members,size);
      if(placement)return {room,wall,...placement};
    }
  }
  throw Error("這件作品的裝裱超出可用展牆，請確認作品尺寸。");
}

export function addToExhibition(show,art,works,anchor) {
  if(show.ids.includes(art.id))return false;
  const layout=show.layout??={};
  if(!Object.hasOwn(layout,art.id)) {
    const work=resolveMount({...art,room:anchor?.room || art.room || "主展廳",wall:anchor?.wall??art.wall??0,
      x:art.x??0,y:art.y??1.7});
    const placement=locate(work,works);
    if(art.reviewed)placement.reviewed=false;
    const override=Object.fromEntries(Object.entries(placement).filter(([key,value])=>value!==art[key]));
    if(Object.keys(override).length)Object.defineProperty(layout,art.id,{value:override,enumerable:true,writable:true,configurable:true});
  }
  show.ids.push(art.id);
  return true;
}
