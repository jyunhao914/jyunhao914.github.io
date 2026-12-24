import {units,envelope} from "./wall-tools.js?v=stairs115";
import {roomSize} from "../room-size.js?v=touch100";
import {wallByName} from "../lobby-walls.js?v=lighting121";
import {surfaces} from "./wall-transfer.js?v=lighting121";

const round=x=>+x.toFixed(5);

// Compute the whole row before applying a single change. A group occupies
// one interval. Its original spacing and any deliberate vertical offsets stay intact.
export function arrangeWall(works,anchor,lobby,mode="both",level=1.55){
  const room=works.filter(w=>w.room===anchor.room);
  const row=units(room.filter(w=>w.wall===anchor.wall));
  if(!row.length)return [];
  const size=roomSize(room);
  if(size.theme==="calligraphy"){
    const count=Math.max(1,Math.round(size.depth*2/2.95)),pitch=size.depth*2/count;
    size.westWindow={halfLength:size.depth,pitch,openingWidth:Math.min(2.30,pitch-.32)};
  }
  const wall=lobby?wallByName.get(anchor.room):surfaces(anchor.room,size)[anchor.wall];
  const boxes=row.map(envelope),total=boxes.reduce((v,b)=>v+b.right-b.left,0);
  const tallest=Math.max(...boxes.map(b=>b.top-b.bottom));
  const bottom=wall.bottom+(lobby?0:.10),top=wall.top-(lobby?0:.15);
  if(tallest>top-bottom+.00001)throw Error("裝裱後高度超過牆面，請先調整尺寸。");
  const center=Math.min(top-tallest/2,Math.max(level,bottom+tallest/2));
  const offsets=boxes.map(b=>mode==="horizontal"?0:center-(b.top+b.bottom)/2);
  // Exclude only glazing crossing the occupied vertical band.
  const pad=lobby?0:.12,half=wall.width/2-pad;
  let runs=[[-half,half]];
  for(const win of wall.windows||[]){
    if(!boxes.some((b,i)=>b.top+offsets[i]>win.bottom && b.bottom+offsets[i]<win.top))continue;
    runs=runs.flatMap(([l,r])=>[[l,Math.min(r,win.left-.05)],[Math.max(l,win.right+.05),r]]).filter(([l,r])=>l<r);
  }
  const run=runs.sort(([l,r],[a,b])=>(b-a)-(r-l))[0];
  const gap=run?(run[1]-run[0]-total)/(row.length+1):-1;
  if(mode!=="vertical" && gap<-.00001)throw Error("實牆寬度不足，請把部分作品移到另一面牆。");
  let left=run?.[0]+gap;
  const result=[];
  for(const [i,group] of row.entries()){
    const b=boxes[i],dx=mode==="vertical"?0:left-b.left,dy=offsets[i];
    if(!runs.some(([l,r])=>b.left+dx>=l-.00001 && b.right+dx<=r+.00001) ||
      b.bottom+dy<wall.bottom-.00001 || b.top+dy>wall.top+.00001)
      throw Error("目前掛位超出可掛範圍，請改用整牆自動排列。");
    if(mode==="vertical" && i && boxes[i-1].right>b.left+.00001)throw Error("上下對齊後會重疊，請改用整牆自動排列。");
    for(const a of group)result.push({id:a.id,x:round(a.x+dx),y:round(a.y+dy),reviewed:false});
    left+=b.right-b.left+gap;
  }
  return result;
}
