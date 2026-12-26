import {wallByName,lobbyWalls} from "../lobby-walls.js?v=lantern143";
import {bounds,envelope} from "./wall-tools.js?v=stairs115";

// The four retired runs exist only in older private drafts. Preserve each
// group and use a real rail with the original orientation when available.
// Never move a work already mounted on a surviving wall.
export function restoreLobbyWalls(show,arts,resolveMount){
  const retired=name=>/^弧形隔牆・(內側|外側)[左右]段$/.test(name);
  const library=new Map(arts.map(a=>[a.id,a]));
  if(!show.ids.some(id=>retired(show.layout[id]?.room ?? library.get(id)?.room)))return;
  const works=show.ids.map(id=>resolveMount({...library.get(id),...show.layout[id]}));
  for(const work of works){
    if(!retired(work.room))continue;
    const group=works.filter(a=>a.room===work.room);
    const room=work.wall===2?"迎賓背牆":"後廊北牆";
    const target={...work,room};
    const fit=lobbyPosition(target,works,group,true,.02);
    // If every rail is full, show the draft on the intended wall. The
    // ordinary bounds and overlap checks will still prevent publication.
    const {x,y}=work;
    for(const a of group){
      const next=fit?{room:fit.room,wall:fit.wall,x:fit.x+(a.x-x),y:fit.y+(a.y-y)}
        :{room,wall:wallByName.get(room).wall};
      show.layout[a.id]={...show.layout[a.id],...next};
      Object.assign(a,next);
    }
  }
}

export function lobbyIssues(works){
  const issues=[],boxes=[];
  for(const work of works){
    const wall=wallByName.get(work.room),b=bounds(work);
    const warn=message=>issues.push({kind:"position",workId:work.id,text:"《"+work.title+"》"+message});
    if(!wall || work.wall!==wall.wall || ![work.x,work.y,work.width,work.height,...Object.values(b)].every(Number.isFinite) ||
        work.width<=0 || work.height<=0 || (work.z||0)<0 || (work.z||0)>.12 ||
        Math.max(-wall.width/2-b.left,b.right-wall.width/2,wall.bottom-b.bottom,b.top-wall.top)>.0001)
      warn("超出大廳可掛範圍，請調整掛位或改選牆面。");
    const clash=boxes.find(o=>o.room===work.room && b.left<o.right-.0001 && b.right>o.left+.0001 &&
      b.bottom<o.top-.0001 && b.top>o.bottom+.0001);
    if(clash)warn("與《"+clash.title+"》重疊，請移開後再上架。");
    boxes.push({...b,room:work.room,title:work.title});
  }
  return issues;
}

// Find the closest legal centre to eye height. Include the full mount and
// keep existing works exactly where the curator put them.
export function lobbyPosition(work,others,group=[work],auto=false,margin=0){
  const box=envelope(group.map(a=>({...a,x:a.x-work.x,y:a.y-work.y})));
  const selected=wallByName.get(work.room);
  const candidates=auto?[selected,...lobbyWalls.filter(w=>w!==selected)]:[selected];
  for(const w of candidates){
    if(!w)continue;
    const min=-w.width/2-box.left+margin,max=w.width/2-box.right-margin;
    const floor=w.bottom-box.bottom+margin,ceiling=w.top-box.top-margin;
    if(min>max || floor>ceiling)continue;
    const occupied=others.filter(o=>o.room===w.name).map(bounds);
    const centre=-(box.left+box.right)/2,level=1.56-(box.top+box.bottom)/2;
    const xs=[Math.min(max,Math.max(min,centre)),min,max];
    const ys=[Math.min(ceiling,Math.max(floor,level)),floor,ceiling];
    for(const b of occupied){
      xs.push(b.left-.12-box.right,b.right+.12-box.left);
      ys.push(b.bottom-.12-box.top,b.top+.12-box.bottom);
    }
    for(const y of ys.sort((a,b)=>Math.abs(a-level)-Math.abs(b-level))){
      if(y<floor || y>ceiling)continue;
      for(const x of xs.sort((a,b)=>Math.abs(a-centre)-Math.abs(b-centre))){
        if(x<min || x>max)continue;
        if(occupied.some(b=>x+box.right>b.left-.1199 && x+box.left<b.right+.1199 &&
           y+box.top>b.bottom-.1199 && y+box.bottom<b.top+.1199))continue;
        return {room:w.name,wall:w.wall,x:+x.toFixed(5),y:+y.toFixed(5)};
      }
    }
  }
  return null;
}
