import {arrangeWall} from "./arrange-wall.js?v=lighting121";
import {wallByName} from "../lobby-walls.js?v=lighting121";
import {lobbyId,lobbyWalls} from "../lobby-walls.js?v=lighting121";
import {lobbyPosition} from "./lobby-placement.js?v=lighting121";
import {roomSize} from "../room-size.js?v=touch100";
import {bounds,members as panels,envelope} from "./wall-tools.js?v=stairs115";
import {wing,sectionName,relatedSections} from "../sections.js?v=studio85";
import {resolveMount} from "./auto-mount.js?v=stairs115";
import {shrinkToFit,sizeChanges} from "./display-fit.js?v=stairs115";
import {cinemaId,cinemaRoom,addFilm} from "./cinema-program.js?v=stairs115";

const perSection=10, corner=.36, spacing=.56;
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

// Work in the mounted envelope, including frame, batten, roller and rotation.
// A label and a small gap must fit too. Never move an earlier placement.
function wallPosition(work,roomWorks,size,mount) {
  const half=(work.wall%2 ? size.depth : size.width)-corner;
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

const namedRooms=new Map([["calligraphy","書法展廳"],["ink-hall","水墨畫展廳"],["handscroll","長卷展廳"]]);
const standardRooms=["主展廳","書法展廳","水墨畫展廳","映像廳","長卷展廳"];
export function defaultRoom(show,works,fallback="主展廳") {
  if(show.id===cinemaId)return cinemaRoom;
  if(show.id===lobbyId)return lobbyWalls[0].name;
  const named=namedRooms.get(show.id) || standardRooms.find(name=>name===show.title);
  const counts=new Map();
  for(const a of works)if(a.room)counts.set(a.room,(counts.get(a.room)||0)+1);
  return named || [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0] || fallback;
}

export function roomChoices(show,works) {
  if(show.id===cinemaId)return [cinemaRoom];
  if(show.id===lobbyId)return lobbyWalls.map(w=>w.name);
  const rooms=new Set([defaultRoom(show,works),...works.map(a=>a.room)].filter(Boolean));
  // Do not offer an unused main room in the calligraphy exhibition.
  for(const room of standardRooms)if(room!=="主展廳" || !rooms.has("書法展廳"))rooms.add(room);
  return [...rooms];
}

// Prefer the occupied hanging run in the chosen room, irrespective of medium.
function targetWall(works,room,fallback) {
  const counts=new Map();
  for(const a of works)if(a.room===room)counts.set(a.wall,(counts.get(a.wall)||0)+1);
  return [...counts].sort((a,b)=>b[1]-a[1])[0]?.[0] ?? fallback ?? 0;
}

function locate(work,works,group,exact,spaces) {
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
  const choices=new Set(exact ? [work.room] : [work.room,...byNumber,sectionName(work.room,next)]);
  const local=group.map(w=>({...w,x:w.x-work.x,y:w.y-work.y}));
  const artBox=envelope(local);
  const monumental=artBox.right-artBox.left>=10;
  for(const room of choices) {
    const members=sections.get(room)||[];
    if(members.length+group.length>perSection || (members.length && monumental))continue;
    if(members.some(a=>a.width>=10))continue;
    // Use the west wall only where it is solid. Keep window openings clear.
    const base=roomSize([{...work,room,x:0},...members]);
    const solid=base.theme==="main" || base.theme==="projection" || base.theme==="panorama";
    const order=new Set([work.wall,3,0,2,1]);
    for(const wall of order) {
      if(wall===1&&!solid)continue;
      const candidate={...work,room,wall};
      const design=spaces?.[room];
      const size=design?{width:design.width/2,depth:design.depth/2,height:design.height,theme:"main"}:
        roomSize([...local.map(w=>({...w,room,wall,y:w.y+work.y,space:null})),...members]);
      if(members.length && (size.theme==="panorama")!==(roomSize(members).theme==="panorama"))continue;
      const placement=wallPosition(candidate,members,size,artBox);
      if(placement)return {room,wall,...placement};
    }
  }
  return null;
}

function fitPlacement(show,work,others,group,exact,auto=false){
  const lobby=show.id===lobbyId;
  const test=(items,anchor,margin=0)=>{
    const candidate={...anchor,room:work.room,wall:work.wall};
    return lobby ? lobbyPosition(candidate,others,items,auto,margin) :
      locate(candidate,others,items,exact,show.spaces);
  };
  const placed=test(group,work);
  if(placed)return {items:group,target:placed};
  const anchor=group.find(a=>a.id===work.id);
  const fit=shrinkToFit(group,anchor,(items,a)=>test(items,a,.012));
  if(!fit)throw Error("縮小後仍沒有可用的掛位，請換一面牆或先移開其他作品。");
  return fit;
}

export function moveToRoom(show,works,id,room) {
  const work=works.find(w=>w.id===id);
  if(!work || !room?.trim())throw Error("請選擇作品和展間。");
  room=room.trim();
  if(work.room===room)return false;
  const group=panels(works,work);
  const others=works.filter(w=>!group.includes(w));
  const target={...work,room,wall:targetWall(others,room,work.wall)};
  const {items,target:placed}=fitPlacement(show,target,others,group,true);
  show.layout??={};
  for(const [i,item] of items.entries()) {
    const placement={...placed,...sizeChanges(group[i],item),x:+(placed.x+item.x-work.x).toFixed(5),y:+(placed.y+item.y-work.y).toFixed(5),reviewed:false};
    show.layout[item.id]={...show.layout[item.id],...placement};
  }
  return true;
}

// An equal-spaced row may fit another piece even if no individual gap is wide
// enough. Check the mounted envelopes before looking for a different wall.
function rowSlot(work,works,lobby) {
  const wall=lobby ? wallByName.get(work.room)?.wall : work.wall;
  const current=works.filter(w=>w.room===work.room);
  if(!current.some(w=>w.wall===wall) || (!lobby && (current.length>=perSection ||
    work.width>=10 || current.some(w=>w.width>=10))))return null;
  const item={...work,wall,x:0,y:1.55,groupId:null};
  if(!lobby && roomSize(current).theme!==roomSize([...current,item]).theme)return null;
  try {
    const {x,y}=arrangeWall([...current,item],item,lobby).find(a=>a.id===item.id);
    return {room:item.room,wall,x,y,groupId:null,...(lobby?{z:0}:{})};
  } catch {return null;} // Preserve normal placement and capacity checks when the row cannot fit.
}

export function addToExhibition(show,art,works,anchor,requestedRoom,autoArrange=false) {
  if(art.libraryState==="editing")throw Error("請先完成入藏。");
  if(show.id===cinemaId)return addFilm(show,art);
  if(show.ids.includes(art.id))return false;
  const layout=show.layout??={};
  const previous=Object.hasOwn(layout,art.id) ? layout[art.id] : null;
  // Re-checking a removed work in exhibition management restores its saved hanging.
  if(show.id!==lobbyId && previous?.room && !requestedRoom && (previous.room!=="主展廳" || defaultRoom(show,works)!=="書法展廳")) {
    show.ids.push(art.id);
    return true;
  }
  const room=requestedRoom || anchor?.room || defaultRoom(show,works,art.room || "主展廳");
  const wall=anchor?.room===room ? anchor.wall : targetWall(works,room,art.wall);
  const work=resolveMount({...art,...previous,room,wall:wall??0,
    x:previous?.x??art.x??0,y:previous?.y??art.y??1.7});
  const slot=autoArrange && rowSlot(work,works,show.id===lobbyId);
  let placement=slot;
  if(!slot){
    const {items,target}=fitPlacement(show,work,works,[work],!!show.spaces?.[room],!requestedRoom);
    placement={...target,...sizeChanges(work,items[0]),...(show.id===lobbyId?{z:0,groupId:null}:{})};
  }
  const override={...previous,...placement};
  if(art.reviewed || previous?.reviewed)override.reviewed=false;
  if(previous?.groupId && (previous.room!==placement.room || previous.wall!==placement.wall))override.groupId=null;
  // Keep explicit room choices independent of subsequent library edits.
  if(show.id!==lobbyId)for(const key of Object.keys(placement))if((key!=="room" || !requestedRoom) && override[key]===art[key])delete override[key];
  if(Object.keys(override).length || previous)
    Object.defineProperty(layout,art.id,{value:override,enumerable:true,writable:true,configurable:true});
  show.ids.push(art.id);
  return true;
}
